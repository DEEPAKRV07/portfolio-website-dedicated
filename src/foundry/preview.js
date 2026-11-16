import { element as el, safeLink } from "./dom.js";
export class ProjectPreview {
  constructor(host, record, config, { inWorld = false } = {}) {
    this.host = host;
    this.record = record;
    this.config = config;
    this.inWorld = inWorld;
    host.classList.toggle("screen-preview-host", inWorld);
    this.attempt = 0;
    this.mode = inWorld
      ? innerWidth < 700
        ? "mobile"
        : innerWidth < 1024
          ? "tablet"
          : "desktop"
      : "desktop";
    this.state = "idle";
    this.frame = null;
    this.abort = new AbortController();
    const options = { signal: this.abort.signal };
    this.status = el("p", { role: "status", class: "preview-status" });
    this.retry = el(
      "button",
      { type: "button", onclick: () => this.start() },
      "Try website preview",
    );
    this.caseStudyButton = el("button", {
      type: "button",
      class: "preview-case-toggle",
      onclick: () => this.showCaseStudy(!this.caseStudyVisible),
    }, "Show case study");
    const buttons = el("div", {
      class: "preview-modes",
      role: "group",
      "aria-label": "Preview viewport",
    });
    for (const mode of ["desktop", "tablet", "mobile"])
      buttons.append(
        el(
          "button",
          {
            type: "button",
            "data-mode": mode,
            "aria-pressed": mode === this.mode,
            onclick: () => this.setMode(mode),
          },
          mode[0].toUpperCase() + mode.slice(1),
        ),
      );
    this.viewport = el("div", {
      class: "preview-scroll",
      tabindex: 0,
      role: "region",
      "aria-label":
        "Website preview viewport. Scroll horizontally for wider modes.",
    });
    this.window = el("div", { class: "preview-window" });
    this.viewport.append(this.window);
    const hasImages = (record.media ?? []).some((media) => media.type === "image"),
      hasRepository = (record.links ?? []).some((link) => /(?:github|gitlab)\.com/i.test(link.url));
    const notes = [];
    if (!hasImages) notes.push("No project screenshots were supplied.");
    if (!hasRepository) notes.push("No public source-repository link was supplied.");
    this.fallback = el(
      "div",
      { class: "preview-fallback" },
      el("span", { class: "eyebrow" }, "CASE STUDY ALWAYS AVAILABLE"),
      el("h3", {}, record.title),
      el("p", {}, record.sections?.[0]?.content === record.summary ? record.subtitle : record.summary),
      ...(record.sections ?? []).map((section) => {
        const details = el("section", {}, el("h4", {}, section.heading ?? "Project details"));
        if (section.content) details.append(el("p", {}, section.content));
        if (section.bullets?.length)
          details.append(el("ul", {}, ...section.bullets.map((bullet) => el("li", {}, bullet))));
        return details;
      }),
      notes.length ? el("p", { class: "muted" }, notes.join(" ")) : null,
    );
    this.window.append(this.fallback);
    host.append(buttons, this.status, this.retry, this.caseStudyButton, this.viewport);
    this.setMode(this.mode);
    this.showCaseStudy(true);
    this.setState(navigator.onLine ? "idle" : "offline");
    window.addEventListener(
      "offline",
      () => {
        this.clearFrame();
        this.setState("offline");
      },
      options,
    );
    window.addEventListener("online", () => this.setState("idle"), options);
    window.addEventListener(
      "message",
      (e) => {
        if (!this.frame || !this.config?.protocolVersion) return;
        if (
          e.origin !== this.config.allowedOrigin ||
          e.source !== this.frame.contentWindow ||
          e.data?.nonce !== this.nonce ||
          e.data?.type !== "foundry-preview-ready" ||
          e.data?.version !== this.config.protocolVersion
        )
          return;
        clearTimeout(this.loadTimer);
        this.setState("ready");
        this.showCaseStudy(false);
      },
      options,
    );
  }
  setMode(mode) {
    this.mode = mode;
    const [w, h] = {
      desktop: this.inWorld ? [1080, 640] : [1280, 800],
      tablet: [768, 1024],
      mobile: [390, 844],
    }[mode];
    this.frameWidth = w;
    this.window.style.width = this.frame && !this.caseStudyVisible ? w + "px" : "100%";
    this.window.style.minHeight = "300px";
    this.window.dataset.viewport = `${w}×${h}`;
    if (this.frame) {
      this.frame.width = w;
      this.frame.height = h;
    }
    this.host
      .querySelectorAll("[data-mode]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.mode === mode)),
      );
  }
  setState(state) {
    this.state = state;
    this.host.dataset.previewState = state;
    this.status.textContent = {
      idle: "Case study available.",
      loading:
        "Loading external website. Its availability has not been confirmed.",
      unconfirmed:
        "Website frame loaded, but no trusted ready signal is available. Preview is unconfirmed; use the case study or Open website.",
      timeout:
        "The website frame did not finish loading within eight seconds. Network or browser frame policy may be responsible; this does not establish a remote outage. Retry or use the case study.",
      blocked:
        "This preview destination is not approved for framing. Use the case study or Open website.",
      offline: "You are offline. The loaded case study remains available.",
      ready: "Cooperative preview confirmed for this attempt.",
    }[state];
    this.retry.textContent = ["idle", "offline", "blocked"].includes(state)
      ? "Try website preview"
      : "Retry preview";
    this.retry.disabled =
      state === "loading" || state === "offline" || !this.config;
    if (["timeout", "blocked", "offline"].includes(state)) this.showCaseStudy(true);
  }
  showCaseStudy(show) {
    this.caseStudyVisible = Boolean(show) || !this.frame;
    this.caseStudyButton.hidden = !this.frame;
    this.window.style.width = this.caseStudyVisible ? "100%" : this.frameWidth + "px";
    this.fallback.hidden = this.frame ? !this.caseStudyVisible : false;
    if (this.frame) this.frame.hidden = this.caseStudyVisible;
    this.caseStudyButton.textContent = this.caseStudyVisible
      ? "Show website screen"
      : "Show case study";
    this.host.dataset.caseStudy = String(this.caseStudyVisible);
  }
  start() {
    this.clearFrame();
    if (!navigator.onLine) {
      this.setState("offline");
      return;
    }
    const c = this.config;
    let u;
    try {
      u = new URL(c?.url);
    } catch {
      this.setState("blocked");
      return;
    }
    if (
      (u.protocol !== "https:" && !c.testFixture) ||
      u.origin !== c.allowedOrigin ||
      u.origin === location.origin ||
      c.verification === "blocked"
    ) {
      this.setState("blocked");
      return;
    }
    this.nonce = crypto.randomUUID();
    this.attempt++;
    if (c.protocolVersion) u.searchParams.set("foundryNonce", this.nonce);
    const attempt = this.attempt;
    this.frame = el("iframe", {
      title: `${this.record.title} external website preview`,
      sandbox: "allow-scripts allow-same-origin",
      allow:
        "camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'",
      referrerpolicy: "no-referrer",
      src: u.href,
    });
    // Cross-origin iframe load is advisory: browsers fire it even when embedded
    // content fails, and intentionally suppress iframe error events. Only the
    // nonce- and origin-checked message above may establish readiness.
    this.frame.addEventListener("load", () => {
      if (attempt === this.attempt && this.state === "loading") {
        clearTimeout(this.loadTimer);
        this.loadTimer = null;
        this.setState("unconfirmed");
      }
    });
    this.window.prepend(this.frame);
    this.setMode(this.mode);
    this.setState("loading");
    // Keep the published record visible while a remote iframe is unverified.
    // Visitors opt into the live frame, so a slow or blocked site never leaves
    // the workstation screen blank.
    this.showCaseStudy(true);
    this.loadTimer = setTimeout(() => {
      if (attempt === this.attempt && this.state === "loading")
        this.setState("timeout");
    }, 8000);
  }
  clearFrame() {
    clearTimeout(this.loadTimer);
    this.loadTimer = null;
    this.attempt++;
    this.frame?.remove();
    this.frame = null;
  }
  dispose() {
    this.clearFrame();
    this.abort.abort();
    this.host.replaceChildren();
  }
}
