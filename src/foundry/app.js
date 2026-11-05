import { element as el, safeLink } from "./dom.js";
import { WorldEvents, RoverNavigation } from "./navigation.js";
import { ProjectPreview } from "./preview.js";
import { NeuralLabController } from "./lab-controller.js";
import { mountNeuralLab } from "./lab-panel.js";
import "./style.css";

export function mountFoundry(data) {
  const root = document.querySelector("#foundry"),
    events = new WorldEvents(),
    nav = new RoverNavigation(data, events),
    labels = new Map();
  let world = null,
    preview = null,
    labController = null,
    labPanel = null,
    reading = false,
    screen = false,
    activeIds = [],
    generation = 0,
    historyDepth = 0,
    raf = 0,
    previous = performance.now(),
    destroyed = false,
    started = performance.now(),
    readyAt = null,
    lastRelationshipPlace = null,
    labStage = 0;
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  nav.motion = !media.matches;
  root.innerHTML = `<a class="skip-link" href="#content">Skip to workshop</a><header class="foundry-header"><a class="wordmark" href="#/overview" aria-label="Neural Foundry overview"><span class="brand-mark" aria-hidden="true">N/F</span><span>DEEPAK R V<small>NEURAL FOUNDRY</small></span></a><p>AI / ML ENGINEER<br><span>SOFTWARE DEVELOPER</span></p><span class="phase-badge">PHASE 1 · LOCAL PREVIEW</span></header><main id="content"><div class="intro-row"><div><span class="eyebrow">AN OPEN COMPUTATIONAL WORKSHOP</span><h1>Step inside the work.</h1></div><p>Follow the rover. Open a workstation.<br>Explore the ideas behind the projects.</p></div><nav class="destinations" aria-label="Workshop destinations"></nav><div class="workspace"><section class="scene-column" aria-label="Interactive workshop"><div class="scene-stage"><div class="scene-labels"></div><div class="scene-caption"><span class="status-dot"></span><span>Workshop overview</span></div><div class="scene-loading">Preparing the workshop…</div></div><div class="scene-tools" role="group" aria-label="View controls"></div><div class="travel-bar"><p role="status" id="travel-status"></p><button type="button" id="skip-travel">Skip travel</button></div><div class="pathways"><span class="eyebrow">PORTFOLIO PATHWAYS / CONTENT RELATIONSHIPS</span><div class="pathway-list"></div><p class="pathway-note">Choose a project to see its documented connections.</p></div></section><aside class="inspector" aria-label="Destination information"><div class="inspector-top"><span class="eyebrow" id="place-number"></span><button type="button" class="text-button" id="back">Back</button></div><div id="place-content"></div></aside></div><footer class="foundry-footer"><span>CONTROLLED EXPLORATION / REAL PROJECT CONTENT</span><p>Numerical experiment: Phase 2. Developer workspace: Phase 3.<br>Dedicated Experience and separate Education views: Phase 4.</p></footer></main>`;
  root.querySelector(".phase-badge").textContent = "PHASE 2 · LOCAL PREVIEW";
  root.querySelector(".foundry-footer p").textContent =
    "Developer workspace: Phase 3.\nDedicated Experience and separate Education views: Phase 4.";
  const stage = root.querySelector(".scene-stage"),
    labelLayer = root.querySelector(".scene-labels"),
    content = root.querySelector("#place-content"),
    destinations = root.querySelector(".destinations"),
    tools = root.querySelector(".scene-tools"),
    status = root.querySelector("#travel-status"),
    skip = root.querySelector("#skip-travel"),
    back = root.querySelector("#back");
  const action = (label, fn, attrs = {}) =>
    el("button", { type: "button", onclick: fn, ...attrs }, label);
  const places = new Map(data.places.map((p) => [p.id, p]));
  for (const p of data.places) {
    destinations.append(
      action(p.id === "overview" ? "Overview" : p.title, () => navigate(p.id), {
        "data-destination": p.id,
        "aria-pressed": p.id === "overview",
      }),
    );
    const b = action(p.title, () => navigate(p.id), {
      class: "world-label",
      "data-place": p.id,
      "aria-label": `Visit ${p.title}`,
    });
    labels.set(p.id, b);
    labelLayer.append(b);
  }
  const reset = action("Reset view", () => {
    world?.focus(nav.destination, true);
    caption("View reset");
  });
  const zoomIn = action("+", () => world?.zoom(0.85), {
      "aria-label": "Zoom in",
    }),
    zoomOut = action("−", () => world?.zoom(1.18), {
      "aria-label": "Zoom out",
    });
  const gesture = action(
    "Explore camera",
    () => {
      const on = !world?.gestures;
      world?.setGestures(on);
      gesture.setAttribute("aria-pressed", String(on));
      gesture.textContent = on ? "Exit camera mode" : "Explore camera";
      caption(
        on
          ? "Drag to orbit · right drag to pan · scroll / pinch to zoom"
          : "Select a destination · scroll to read",
      );
    },
    { "aria-pressed": "false" },
  );
  const motion = action(
    nav.motion ? "Pause motion" : "Enable motion",
    () => setMotion(!nav.motion),
    { "aria-pressed": !nav.motion },
  );
  const readingButton = action("Reading mode", () => setReading(!reading), {
    "aria-pressed": "false",
  });
  tools.append(reset, zoomOut, zoomIn, gesture, motion, readingButton);
  function caption(text) {
    root.querySelector(".scene-caption span:last-child").textContent = text;
  }
  function setMotion(on) {
    nav.motion = on;
    labController?.setMotion(on);
    if (world) {
      world.motion = on;
      if (!on) world.focus(nav.destination, true);
    }
    if (!on) nav.skip();
    motion.textContent = on ? "Pause motion" : "Enable motion";
    motion.setAttribute("aria-pressed", String(!on));
  }
  const onMotionChange = (e) => setMotion(!e.matches);
  media.addEventListener("change", onMotionChange);
  function activePlace() {
    return places.get(nav.destination) || data.places[0];
  }
  function setRelationships(id) {
    if (lastRelationshipPlace === id) return;
    lastRelationshipPlace = id;
    const p = places.get(id);
    activeIds = data.relationships
      .filter((e) => e.source === p?.recordId || e.target === p?.recordId)
      .map((e) => e.id);
    const list = root.querySelector(".pathway-list");
    list.replaceChildren();
    for (const e of data.relationships.filter((e) =>
      activeIds.includes(e.id),
    )) {
      const target = data.records.find(
        (r) => r.id === (e.source === p.recordId ? e.target : e.source),
      );
      list.append(
        el(
          "span",
          { class: "relation", "data-relationship": e.id },
          `${p.title} → ${target.title}`,
          el("small", {}, e.type),
        ),
      );
    }
    root.querySelector(".pathway-note").textContent =
      id === "lab"
        ? "Portfolio pathways are documented content relationships. The 2–4–4–1 numerical connections and calculations are a separate model."
        : activeIds.length
          ? "Selection highlights supplied content relationships. These are not numerical model values."
          : "Choose a project to see its documented connections.";
    events.emit("portfolio-pathways-changed", {
      placeId: id,
      relationshipIds: [...activeIds],
      journeyId: nav.journeyId,
    });
  }
  function navigate(
    id,
    { replace = false, fromHistory = false, activate = false } = {},
  ) {
    if (!places.has(id)) id = "overview";
    const p = places.get(id);
    preview?.dispose();
    preview = null;
    screen = activate;
    root.classList.toggle("screen-active", screen);
    world?.setScreen(screen);
    world?.focus(id, !nav.motion);
    if (!fromHistory) {
      const hash = p.route + (activate ? "/screen" : "");
      if (location.hash !== hash) {
        history[replace ? "replaceState" : "pushState"](
          { foundry: true },
          "",
          hash,
        );
        if (!replace) historyDepth++;
      }
    }
    destinations
      .querySelectorAll("button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.destination === id)),
      );
    for (const [k, b] of labels) b.classList.toggle("selected", k === id);
    const changed = nav.go(id, { instant: reading || !nav.motion });
    if (!changed) {
      setRelationships(id);
      renderPanel();
    } else if (nav.status === "travelling") renderPanel();
    caption(
      id === "overview" ? "Workshop overview" : `Destination / ${p.title}`,
    );
    updateStatus();
  }
  function readLocation() {
    const path = location.hash || "#/overview",
      activate = path.endsWith("/screen"),
      base = activate ? path.slice(0, -7) : path,
      p = data.places.find((p) => p.route === base);
    navigate(p?.id ?? "overview", { fromHistory: true, activate });
  }
  function goBack() {
    if (screen) {
      navigate(nav.destination);
      return;
    }
    if (historyDepth > 0) {
      historyDepth--;
      history.back();
    } else navigate("overview");
  }
  back.addEventListener("click", goBack);
  skip.addEventListener("click", () => {
    nav.skip();
    content.querySelector("h2")?.focus({ preventScroll: true });
  });
  root.querySelector(".wordmark").addEventListener("click", (e) => {
    e.preventDefault();
    navigate("overview");
  });
  const onPop = () => readLocation();
  window.addEventListener("popstate", onPop);
  window.addEventListener("hashchange", onPop);
  const onKey = (e) => {
    if (e.key !== "Escape") return;
    if (screen) {
      navigate(nav.destination);
      content.querySelector("[data-activate]")?.focus({ preventScroll: true });
    } else if (nav.destination !== "overview") {
      navigate("overview");
      destinations
        .querySelector('[data-destination="overview"]')
        .focus({ preventScroll: true });
    } else if (world?.gestures) {
      world.setGestures(false);
      gesture.setAttribute("aria-pressed", "false");
      gesture.textContent = "Explore camera";
    }
  };
  document.addEventListener("keydown", onKey);
  const onVisibility = () => {
    nav.visible = !document.hidden;
    labController?.setVisible(!document.hidden);
    previous = performance.now();
  };
  const onBlur = () => {
    nav.visible = false;
    labController?.setVisible(false);
    previous = performance.now();
  };
  const onFocus = () => {
    nav.visible = !document.hidden;
    labController?.setVisible(!document.hidden);
    previous = performance.now();
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("blur", onBlur);
  window.addEventListener("focus", onFocus);
  events.on((e) => {
    if (e.type === "destination-selected") {
      setRelationships(e.placeId);
    }
    if (e.type === "station-arrived") {
      // Skip/direct arrival can happen between render frames. Reframe from the
      // final dock pose once; keep a visitor-owned orbit untouched.
      if (!world?.manual) world?.focus(e.placeId, !nav.motion, nav.pose);
      renderPanel();
      updateStatus();
      events.emit("station-activated", {
        placeId: e.placeId,
        journeyId: e.journeyId,
      });
    }
    if (e.type === "route-failed") {
      renderPanel();
      updateStatus();
    }
  });
  function updateStatus() {
    const p = activePlace();
    status.textContent =
      nav.status === "travelling"
        ? `Rover travelling to ${p.title}.`
        : nav.status === "error"
          ? `${nav.error}. Read the destination directly.`
          : `Docked / ${p.title}`;
    skip.hidden = nav.status !== "travelling";
    root.dataset.navigation = nav.status;
    root.dataset.destination = p.id;
  }
  function recordBody(record) {
    const body = el("div", { class: "case-study" });
    for (const s of record.sections ?? []) {
      const section = el("section", {}, el("h3", {}, s.heading));
      if (s.content) section.append(el("p", {}, s.content));
      if (s.bullets?.length)
        section.append(el("ul", {}, ...s.bullets.map((b) => el("li", {}, b))));
      body.append(section);
    }
    return body;
  }
  function renderPanel() {
    preview?.dispose();
    preview = null;
    labPanel?.dispose();
    labPanel = null;
    const p = activePlace();
    labController?.setActive(p.id === "lab" && nav.status !== "travelling");
    root.querySelector("#place-number").textContent = p.eyebrow;
    content.replaceChildren();
    const title = el(
      "h2",
      { tabindex: -1 },
      p.id === "overview" ? "Deepak R V" : p.title,
    );
    content.append(title);
    if (nav.status === "travelling" && p.id !== "overview") {
      content.append(
        el("p", { class: "panel-lead" }, "The rover is on its way."),
        el(
          "p",
          {},
          "The station opens when it docks. You can choose another destination or skip the journey.",
        ),
        action("Arrive now", () => nav.skip(), { class: "primary" }),
      );
      return;
    }
    if (p.action === "overview") {
      content.append(
        el("p", { class: "panel-lead" }, data.profile.subtitle),
        el("p", {}, data.profile.summary),
        action("Explore Kaatchi Media", () => navigate("kaatchi"), {
          class: "primary",
        }),
        el(
          "div",
          { class: "arrival-note" },
          el("span", { class: "eyebrow" }, "YOUR GUIDE / DATA ROVER"),
          el(
            "p",
            {},
            "Choose a destination. The rover travels along the copper floor paths and opens the station on arrival.",
          ),
          el(
            "p",
            { class: "muted" },
            "Prefer a direct route? Use Skip travel or Reading mode.",
          ),
        ),
      );
      return;
    }
    if (p.action === "openLab") {
      content.append(
        el("p", { class: "panel-lead" }, "A transparent educational XOR experiment. Portfolio pathways remain separate from this numerical model."),
      );
      if (!labController)
        labController = new NeuralLabController({
          active: true,
          motion: nav.motion,
          onSnapshot: (snapshot) => world?.setLabSnapshot(snapshot),
          onError: (error) => labPanel?.showError(error.message),
        });
      labController.setActive(true);
      labPanel = mountNeuralLab(content, labController, {
        onSelection: (selection) => world?.setLabSelection(selection),
        onStageChange: (stage) => {
          labStage = stage;
          world?.setLabStage(stage);
        },
      });
      world?.setLabSnapshot(labController.snapshot());
      return;
    }
    const record = data.records.find((r) => r.id === p.recordId);
    content.append(
      el("p", { class: "panel-lead" }, record.subtitle ?? record.summary),
      el(
        "div",
        { class: "tags" },
        ...(record.tags ?? []).map((tag) => el("span", {}, tag)),
      ),
    );
    const actions = el("div", { class: "project-actions" });
    const website = record.links?.find((l) => safeLink(l.url));
    if (website)
      actions.append(
        el(
          "a",
          {
            href: safeLink(website.url),
            target: "_blank",
            rel: "noopener noreferrer",
            class: "primary",
          },
          "Open website ↗",
        ),
      );
    actions.append(
      action(
        screen ? "Exit screen" : "Activate screen",
        () => {
          navigate(p.id, { activate: !screen });
          content
            .querySelector(screen ? "[data-mode]" : "[data-activate]")
            ?.focus({ preventScroll: true });
        },
        { "data-activate": "", class: "secondary" },
      ),
    );
    content.append(actions);
    if (screen) {
      const shell = el("section", {
        class: "preview-shell",
        "aria-label": "Project preview",
      });
      content.append(shell);
      preview = new ProjectPreview(
        shell,
        record,
        data.previews.find((c) => c.projectId === record.id),
      );
      world?.setScreen(true);
    }
    content.append(recordBody(record));
    if (!screen)
      content.append(
        el(
          "p",
          { class: "media-note" },
          "Walkthrough and screenshots not supplied. Source-repository link not supplied.",
        ),
      );
  }
  async function startWorld() {
    const token = ++generation;
    reading = false;
    root.classList.remove("reading");
    labelLayer.hidden = false;
    root.querySelector(".scene-loading").hidden = false;
    try {
      const { WorldRuntime } = await import("./world.js");
      if (token !== generation || destroyed) return;
      world = new WorldRuntime(stage, data, {
        labels,
        onSelect: (id) => navigate(id),
        onLabSelect: ({ unitId }) => labPanel?.selectUnit(unitId, { from3d: true }),
        onManual: () =>
          caption("Camera released · rover continues to its destination"),
      });
      world.motion = nav.motion;
      world.setLabStage(labStage);
      world.setLabSnapshot(labController?.snapshot());
      world.focus(nav.destination, true);
      world.setScreen(screen);
      readyAt = performance.now() - started;
      root.dataset.render = "webgl";
      root.querySelector(".scene-loading").hidden = true;
      stage.querySelector(".fallback-message")?.remove();
    } catch (error) {
      if (token !== generation) return;
      setReading(true, error.message);
    }
  }
  function setReading(on, message) {
    reading = on;
    readingButton.textContent = on ? "Show 3D" : "Reading mode";
    readingButton.setAttribute("aria-pressed", String(on));
    for (const b of [reset, zoomIn, zoomOut, gesture]) b.disabled = on;
    if (on) {
      generation++;
      world?.dispose();
      world = null;
      nav.skip();
      root.classList.add("reading");
      root.dataset.render = "reading";
      labelLayer.hidden = true;
      root.querySelector(".scene-loading").hidden = true;
      stage.querySelector(".fallback-message")?.remove();
      stage.append(
        el(
          "div",
          { class: "fallback-message" },
          el("span", { class: "eyebrow" }, "READING MODE"),
          el("h2", {}, "The work is still here."),
          el(
            "p",
            {},
            message ??
              "Select a destination above to read the same project information without 3D navigation.",
          ),
        ),
      );
      renderPanel();
    } else startWorld();
  }
  stage.addEventListener("foundry-context-lost", () =>
    setReading(
      true,
      "The graphics context was interrupted. Continue with the same content in reading mode.",
    ),
  );
  function loop(now) {
    if (destroyed) return;
    const elapsed = (now - previous) / 1000,
      dt = Math.min(0.05, elapsed);
    previous = now;
    if (!document.hidden && nav.visible) {
      const before = nav.status;
      nav.update(dt);
      world?.update(dt, nav, activeIds, elapsed);
      if (before !== nav.status) updateStatus();
    }
    raf = requestAnimationFrame(loop);
  }
  // Read-only diagnostics exercise the actual live controllers, never mocked interactions.
  window.__foundry = {
    snapshot: () => ({
      navigation: nav.snapshot(),
      relationships: [...activeIds],
      lab: labController?.snapshot() ?? null,
      events: structuredClone(events.log),
      screen,
      reading,
      readyMs: readyAt,
      preview: preview
        ? { state: preview.state, mode: preview.mode, attempt: preview.attempt }
        : null,
      world: world?.snapshot() ?? null,
    }),
    dispose: () => {
      destroyed = true;
      media.removeEventListener("change", onMotionChange);
      cancelAnimationFrame(raf);
      world?.dispose();
      preview?.dispose();
      labPanel?.dispose();
      labController?.dispose();
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("hashchange", onPop);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
  renderPanel();
  setRelationships("overview");
  readLocation();
  startWorld();
  raf = requestAnimationFrame(loop);
  return window.__foundry;
}
