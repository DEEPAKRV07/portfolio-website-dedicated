import { element as el, safeLink } from "./dom.js";
import { WorldEvents, RoverNavigation } from "./navigation.js";
import { mediaGallery } from "../content/media.js";
import { ProjectPreview } from "./preview.js";
import { mountPortfolioMenu } from "./portfolio-menu.js";
import { createDirectory } from "./directory.js";
import { projectInstrument } from "./project-instruments.js";
import { portfolioConsole } from "./console.js";
import { mountProbeDrive } from "./probe-drive.js";
import "./style.css";
import "./coreworld.css";

export function mountFoundry(data, { editorHref = null, draftPreview = false, resolveHosted, onExitDraft } = {}) {
  let probeDrive;
  const root = document.querySelector("#foundry"),
    events = new WorldEvents(),
    nav = new RoverNavigation(data, events),
    labels = new Map();
  const resumeSession = {};
  const commandHistory = [];
  let closeResume, resumeGeneration = 0;
  let world = null,
    preview = null,
    reading = false,
    screen = false,
    activeIds = [],
    screenContent = null,
    generation = 0,
    historyDepth = 0,
    raf = 0,
    previous = performance.now(),
    destroyed = false,
    started = performance.now(),
    readyAt = null,
    lastRelationshipPlace = null,
    sectionView = null,
    skillCategory = null,
    activeSkillId = data.records.find((r) => r.type === "skill")?.id ?? null,
    activeProjectId = data.places.find((p) => p.kind === "workstation")?.recordIds?.[0]
      ?? data.records.find((r) => r.type === "project")?.id
      ?? null,
    activeDeveloperScenario = data.developerScenarios?.[0]?.id ?? null,
    developerStep = 0,
    developerTimer = null,
    developerRunRequested = false;
  const media = matchMedia("(prefers-reduced-motion: reduce)"),
    firstStationRecordId = data.places.find((p) => p.kind === "workstation")?.recordIds?.[0],
    firstProject = data.records.find((r) => r.id === firstStationRecordId)
      ?? data.records.find((r) => r.type === "project");
  nav.motion = !media.matches;
  root.innerHTML = `
    <a class="skip-link" href="#content">Skip to workshop</a>
    <button class="menu-toggle" type="button" aria-expanded="true" aria-controls="portfolio-masthead"><span class="menu-icon" aria-hidden="true"></span>Menu</button>
    <div id="portfolio-masthead">
    <header class="foundry-header">
      <a class="wordmark" href="#/overview"><span class="brand-mark" aria-hidden="true">RVD</span><span><strong class="brand-name"></strong><small class="brand-title"></small></span></a>
      ${draftPreview || import.meta.env.DEV ? '<span class="phase-badge">' + (draftPreview ? 'Draft preview' : 'LOCAL PREVIEW') + '</span>' : ''}
    </header>
    <nav class="section-navigation" aria-label="Portfolio and workshop navigation">
      <a href="#/overview" data-section="overview" data-destination="overview">Home</a>
      <a href="#/about" data-section="about">About</a>
      <a href="#/archive/experience" data-section="experience" data-destination="experience">Experience</a>
      <a href="${firstProject ? "#/projects/" + firstProject.slug + "/screen" : "#/projects"}" data-section="projects" data-destination="kaatchi">Projects</a>
      <a href="#/skills" data-section="skills">Skills</a>
      <a href="#/archive/education" data-section="education" data-destination="education">Education</a>
      <a href="#/developer" data-section="workspace" data-destination="developer">Workspace</a>
      <a href="#/contact" data-section="contact">Contact</a>
      ${editorHref ? `<a class="studio-link" href="${editorHref}" target="_blank" rel="noopener noreferrer">Content Studio ↗</a>` : ""}
    </nav>
    </div>
    <main id="content" tabindex="-1">
      <div class="intro-row"><div><p class="intro-author"></p><h1>Engineering <br>in <em>motion.</em></h1><p class="arrival-specialty"></p></div><div class="intro-links"><a class="enter-projects">Explore projects <span aria-hidden="true">↗</span></a><button type="button" data-world-index>Portfolio index</button></div></div>
      <div class="workspace">
        <section class="scene-column" aria-label="Interactive workshop">
          <div class="scene-stage"><div class="scene-labels"></div><div class="scene-caption"><span class="status-dot"></span><span>Workshop overview</span></div><div class="scene-loading">Preparing the workshop…</div></div>
          <details class="scene-tools" aria-label="View controls"><summary>View controls</summary><div class="scene-tool-actions" role="group" aria-label="View controls"></div></details>
          <div class="travel-bar"><p role="status" id="travel-status"></p><button type="button" id="skip-travel">Skip travel</button></div>
          <details class="pathways" aria-label="Portfolio content relationships"><summary class="eyebrow">PORTFOLIO PATHWAYS / CONTENT RELATIONSHIPS</summary><div class="pathway-list" role="group" aria-label="Related portfolio records"></div><p class="pathway-note">Choose a project to see its documented connections.</p></details>
        </section>
        <aside class="inspector" aria-label="Destination information" tabindex="0"><div class="inspector-top"><span class="eyebrow" id="place-number"></span><button type="button" class="text-button" id="back">Back</button></div><div id="place-content"></div></aside>
      </div>
      <footer class="foundry-footer"><span>CONTROLLED EXPLORATION / REAL PROJECT CONTENT</span><p>Portfolio content, routes and world stations share one data source.</p></footer>
    </main>`;
  if (onExitDraft) root.querySelector(".phase-badge").replaceWith(el("button", { type:"button", class:"phase-badge", onclick:onExitDraft }, "Return to Studio"));
  const name = data.profile?.title || "Deepak R V";
  const headline = data.profile?.subtitle || "AI / ML Engineer · Software Developer";
  root.querySelector(".brand-name").textContent = name;
  root.querySelector(".brand-title").textContent = headline;
  root.querySelector(".wordmark").setAttribute("aria-label", name + " · Home");
  document.title = name + " · " + headline;
  root.classList.add("immersive-mode","coreworld");
  root.querySelector(".intro-author").textContent = name;
  root.querySelector(".arrival-specialty").textContent = headline;
  const enterProjects = root.querySelector(".enter-projects");
  if (firstProject) enterProjects.href = "#/projects/" + firstProject.slug + "/screen";
  else enterProjects.hidden = true;
  const stage = root.querySelector(".scene-stage"),
    labelLayer = root.querySelector(".scene-labels"),
    content = root.querySelector("#place-content"),
    sectionNav = root.querySelector(".section-navigation"),
    controlsPanel = root.querySelector(".scene-tools"),
    tools = root.querySelector(".scene-tool-actions"),
    status = root.querySelector("#travel-status"),
    skip = root.querySelector("#skip-travel"),
    back = root.querySelector("#back");
  const compactControls = matchMedia("(max-width: 900px)"),
    onControlsWidthChange = (event) => { controlsPanel.open = !event.matches; };
  const menu = mountPortfolioMenu(root);
  root.querySelector(".skip-link").addEventListener("click", event => {
    event.preventDefault();
    root.querySelector("main").focus({ preventScroll: true });
  });
  controlsPanel.open = !compactControls.matches;
  compactControls.addEventListener("change", onControlsWidthChange);
  const action = (label, fn, attrs = {}) =>
    el("button", { type: "button", onclick: fn, ...attrs }, label);
  const places = new Map(data.places.map((p) => [p.id, p]));
  const recordById = new Map(data.records.map((r) => [r.id, r]));
  // Stable portfolio links stay first. Additional destinations supplied by a
  // data-only station extension join the same navigation bar before Studio.
  const representedDestinations = new Set(
    [...sectionNav.querySelectorAll("a[data-destination]")].map((link) => link.dataset.destination),
  );
  for (const [section, destination] of [["about", "overview"], ["skills", "skills"], ["contact", "contact"]])
    if (sectionNav.querySelector(`[data-section="${section}"]`)) representedDestinations.add(destination);
  const studioLink = sectionNav.querySelector(".studio-link");
  for (const place of data.places) {
    if (representedDestinations.has(place.id)) continue;
    const customLink = el("a", {
      href: place.route,
      "data-section": `station-${place.id}`,
      "data-destination": place.id,
      "aria-label": place.title,
    }, place.title);
    sectionNav.insertBefore(customLink, studioLink);
    representedDestinations.add(place.id);
  }
  const projectPlaceByRecord = new Map(
    data.places.filter(p => p.kind === "workstation").flatMap((p) => (p.recordIds ?? []).map((id) => [id, p.id])),
  );
  for (const [id, key] of Object.entries({
    overview: "Alt+0",
    about: "Alt+1",
    projects: "Alt+2",
    skills: "Alt+3",
    experience: "Alt+4",
    education: "Alt+5",
    contact: "Alt+6",
    workspace: "Alt+7",
  })) {
    const link = sectionNav.querySelector('[data-section="' + id + '"]');
    link?.setAttribute("aria-keyshortcuts", key);
    if (link) link.title = key;
  }
  for (const p of data.places) {
    const sectionName = { workstation: "Projects", archive: p.id === "education" ? "Education" : "Experience", developer: "Workspace" };
    const label = p.customLabel ? p.title : sectionName[p.kind] ?? p.title;
    const b = action(p.coreModule ? p.title : label, () => navigate(p.id), {
      class: "world-label",
      "data-place": p.id,
      "aria-label": `Visit ${p.title}`,
    });
    labels.set(p.id, b);
    labelLayer.append(b);
  }
  const reset = action("Reset view", () => {
    if ((screen && nav.status === "docked") || atSectionDisplay())
      world?.focusScreen(nav.destination, true);
    else world?.focus(nav.destination, true);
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
  const keyboardGuide = el("details", { class: "keyboard-guide" },
    el("summary", {}, "Keys"),
    el("div", { class: "keyboard-guide-panel" },
      ...["Alt+0 Home", "Alt+1 About", "Alt+2 Projects", "Alt+3 Skills", "Alt+4 Experience", "Alt+5 Education", "Alt+6 Contact", "Alt+7 Workspace", "Arrow keys travel / browse"].map((label) => el("span", {}, label)),
    ),
  );
  tools.append(reset, zoomOut, zoomIn, gesture, motion, readingButton, keyboardGuide);
  function caption(text) {
    root.querySelector(".scene-caption span:last-child").textContent = text;
  }
  function setMotion(on) {
    nav.motion = on;
    root.classList.toggle("motion-paused", !on);
    if (!on) setDeveloperRunning(false);
    if (world) {
      world.motion = on;
      if (!on) {
        if ((screen && nav.status === "docked") || (nav.destination === "overview" && (["about", "contact", "resume"].includes(sectionView))))
          world.focusScreen(nav.destination, true);
        else world.focus(nav.destination, true);
      }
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
  function syncSectionNav() {
    const section = sectionView ?? (
      nav.destination === "kaatchi"
        ? "projects"
        : nav.destination === "experience" || nav.destination === "education"
          ? nav.destination
        : nav.destination === "overview"
          ? "overview"
        : nav.destination === "developer"
          ? "workspace"
        : places.has(nav.destination)
          ? `station-${nav.destination}`
          : null
    );
    let currentLink = null;
    sectionNav.querySelectorAll("a[data-section]").forEach((link) => {
      if (link.dataset.section === section) {
        link.setAttribute("aria-current", "page");
        currentLink = link;
      } else link.removeAttribute("aria-current");
    });
    if (currentLink) {
      const navBounds = sectionNav.getBoundingClientRect(),
        linkBounds = currentLink.getBoundingClientRect();
      sectionNav.scrollLeft = Math.max(
        0,
        Math.min(
          sectionNav.scrollWidth - sectionNav.clientWidth,
          sectionNav.scrollLeft + linkBounds.left - navBounds.left - 80,
        ),
      );
    } else sectionNav.scrollLeft = 0;
  }
  function atSectionDisplay() {
    if (reading || nav.status !== "docked") return false;
    return places.get(nav.destination)?.kind === "archive" || ["about", "contact", "skills", "resume"].includes(sectionView);
  }
  function syncFocusMode() {
    const workstationScreenActive = screen && !reading && nav.status === "docked" && places.get(nav.destination)?.kind === "workstation";
    root.classList.toggle("focus-mode", nav.destination !== "overview" || sectionView !== null);
    root.classList.toggle("screen-active", workstationScreenActive);
    root.classList.toggle(
      "screen-focused",
      nav.status === "docked" && (
        workstationScreenActive ||
        atSectionDisplay()
      ),
    );
    root.querySelector(".inspector")?.setAttribute(
      "aria-label",
      workstationScreenActive ? "Workstation screen controls" : "Destination information",
    );
    back.textContent = workstationScreenActive ? "Exit screen" : "Back";
    back.setAttribute("aria-label", workstationScreenActive ? "Exit screen" : "Back");
  }
  function setRelationships(id, explicitRecordIds) {
    const p = places.get(id);
    const recordIds = explicitRecordIds ?? (
      sectionView === "about"
        ? ["profile"]
        : sectionView === "skills" && activeSkillId
          ? [activeSkillId]
          : sectionView === "contact"
            ? data.records.filter((r) => r.type === "contact").map((r) => r.id)
            : p?.kind === "archive"
              ? [...(p.recordIds ?? [])]
              : p?.recordIds?.includes(activeProjectId)
                ? [activeProjectId]
                : p?.recordId
                  ? [p.recordId]
                  : []
    );
    const recordSet = new Set(recordIds);
    const relationshipKey = `${id}:${[...recordSet].sort().join(",")}`;
    if (lastRelationshipPlace === relationshipKey) return;
    lastRelationshipPlace = relationshipKey;
    activeIds = data.relationships
      .filter((e) => recordSet.has(e.source) || recordSet.has(e.target))
      .map((e) => e.id);
    const list = root.querySelector(".pathways .pathway-list");
    const pathwayPanel = root.querySelector(".pathways");
    pathwayPanel.hidden = activeIds.length === 0;
    pathwayPanel.open = false;
    list.replaceChildren();
    for (const e of data.relationships.filter((e) => activeIds.includes(e.id))) {
      const source = recordById.get(e.source),
        target = recordById.get(e.target);
      list.append(
        el(
          "span",
          { class: "relation", "data-relationship": e.id },
          `${source.title} → ${target.title}`,
          el("small", {}, e.type),
        ),
      );
    }
    root.querySelector(".pathways .pathway-note").textContent =
      activeIds.length
          ? "Selection highlights supplied content relationships. These are not numerical model values."
          : "Choose a project to see its documented connections.";
    events.emit("portfolio-pathways-changed", {
      placeId: id,
      recordId: recordIds.length === 1 ? recordIds[0] : null,
      recordIds: [...recordSet],
      relationshipIds: [...activeIds],
      journeyId: nav.journeyId,
    });
  }
  function destinationHash(place, recordId = activeProjectId, activate = false) {
    if (["about", "contact", "resume"].includes(sectionView))
      return `#/${sectionView}`;
    if (sectionView === "skills") {
      const skill = recordById.get(activeSkillId);
      return skill ? `#/skills/${skill.slug}` : "#/skills";
    }
    const record = place.kind === "workstation" && place.recordIds?.includes(recordId) ? recordById.get(recordId) : null;
    const base = record ? `#/projects/${record.slug}` : place.route;
    return base + (activate ? "/screen" : "");
  }
  function arrivalScreenRecord() {
    if (sectionView === "contact")
      return data.records
        .filter((record) => record.type === "contact")
        .sort((a, b) => a.order - b.order)[0] ?? data.profile;
    return data.profile;
  }
  function navigate(
    id,
    { replace = false, fromHistory = false, direct = false, activate = false, recordId, view = null, skillId } = {},
  ) {
    probeDrive?.stop();
    root.classList.remove("manual-piloting");
    if (compactControls.matches) controlsPanel.open = false;
    if (!places.has(id)) id = "overview";
    view ??= id === "contact" ? "contact" : id === "skills" ? "skills" : null;
    sectionView = view;
    if (view === "skills") {
      if (skillId && recordById.get(skillId)?.type === "skill") activeSkillId = skillId;
      if (!activeSkillId || recordById.get(activeSkillId)?.type !== "skill")
        activeSkillId = data.records.find((r) => r.type === "skill")?.id ?? null;
    }
    if (nav.destination === "developer" && id !== "developer") setDeveloperRunning(false);
    const p = places.get(id);
    if (p.kind === "workstation" && p.recordIds?.length) {
      activeProjectId = p.recordIds.includes(recordId)
        ? recordId
        : p.recordIds.includes(activeProjectId)
          ? activeProjectId
          : p.recordIds[0];
    }
    preview?.dispose();
    preview = null;
    world?.clearScreen();
    screenContent = null;
    screen = activate;
    root.classList.remove("screen-active");
    world?.setScreen(false);
    world?.focus(id, !nav.motion);
    if (p.kind === "workstation")
      world?.setPlaceRecord(id, recordById.get(activeProjectId));
    if (p.kind === "arrival") world?.setPlaceRecord(id, arrivalScreenRecord());
    if (!fromHistory) {
      const hash = destinationHash(p, activeProjectId, activate);
      if (location.hash !== hash) {
        history[replace ? "replaceState" : "pushState"](
          { foundry: true },
          "",
          hash,
        );
        if (!replace) historyDepth++;
      }
    }
    for (const [k, b] of labels) b.classList.toggle("selected", k === id);
    const changed = nav.go(id, { instant: fromHistory || direct || reading || !nav.motion });
    if ((direct || fromHistory) && nav.status === "travelling") nav.skip();
    const screenReady = screen && p.kind === "workstation" && nav.status === "docked";
    root.classList.toggle("screen-active", screenReady);
    world?.setScreen(screenReady || atSectionDisplay());
    if (screenReady) world?.focusScreen(id, !nav.motion);
    if (!changed) {
      if (atSectionDisplay()) world?.focusScreen(id, !nav.motion);
      setRelationships(id);
      renderPanel();
    } else if (nav.status === "travelling") renderPanel();
    caption(
      id === "overview" ? "Workshop overview" : `Destination / ${p.title}`,
    );
    syncSectionNav();
    syncFocusMode();
    updateStatus();
  }
  function selectProject(recordId, { fromHistory = false, replace = false, activate = screen } = {}) {
    const placeId = projectPlaceByRecord.get(recordId);
    if (!placeId) return;
    const place = places.get(placeId);
    activeProjectId = recordId;
    sectionView = null;
    if (nav.destination !== placeId) {
      navigate(placeId, { recordId, fromHistory, replace, activate });
      return;
    }
    preview?.dispose();
    preview = null;
    world?.clearScreen();
    screenContent = null;
    screen = activate;
    world?.focus(placeId, !nav.motion);
    if (screen) world?.focusScreen(placeId, !nav.motion);
    root.classList.toggle("screen-active", screen);
    world?.setScreen(screen);
    world?.setPlaceRecord(placeId, recordById.get(recordId));
    if (!fromHistory) {
      const hash = destinationHash(place, recordId, screen);
      if (location.hash !== hash) {
        history[replace ? "replaceState" : "pushState"]({ foundry: true }, "", hash);
        if (!replace) historyDepth++;
      }
    }
    setRelationships(placeId);
    renderPanel();
    syncSectionNav();
    syncFocusMode();
    updateStatus();
  }
  function readLocation(path = location.hash || "#/overview") {
    if (path === "#/projects" || path === "#/projects/") {
      navigate("kaatchi", { fromHistory:true });
      return;
    }
    const skillMatch = path.match(/^#\/skills(?:\/([^/]+))?$/);
    if (skillMatch) {
      const skill = data.records.find(
        (r) => r.type === "skill" && skillSlug(r) === decodeURIComponent(skillMatch[1] ?? ""),
      );
      navigate(places.has("skills") ? "skills" : "developer", { fromHistory: true, view: "skills", skillId: skill?.id });
      return;
    }
    const sectionMatch = path.match(/^#\/(about|contact|resume)$/);
    if (sectionMatch) {
      navigate(sectionMatch[1] === "contact" && places.has("contact") ? "contact" : "overview", { fromHistory: true, view: sectionMatch[1] });
      return;
    }
    const projectMatch = path.match(/^#\/projects\/([^/]+)(\/screen)?$/);
    if (projectMatch) {
      const project = data.records.find(
        (r) => r.type === "project" && r.slug === decodeURIComponent(projectMatch[1]),
      );
      const placeId = projectPlaceByRecord.get(project?.id);
      if (project && placeId) {
        navigate(placeId, {
          fromHistory: true,
          activate: Boolean(projectMatch[2]),
          recordId: project.id,
        });
        return;
      }
    }
    const activate = path.endsWith("/screen"),
      base = activate ? path.slice(0, -7) : path,
      p = data.places.find((p) => p.route === base);
    navigate(p?.id ?? "overview", { fromHistory: true, activate });
  }
  sectionNav.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-section]");
    if (!link) return;
    event.preventDefault();
    const path = link.getAttribute("href");
    if (location.hash !== path) {
      history.pushState({ foundry: true }, "", path);
      historyDepth++;
    }
    readLocation(path);
    if (event.detail > 0) menu.close();
  });
  function goBack() {
    if (screen) {
      navigate(nav.destination);
      return;
    }
    if (nav.destination === "overview" && ["about", "contact", "resume"].includes(sectionView)) {
      navigate("overview");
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
  function openRoute(path) {
    if(location.hash !== path){ history.pushState({foundry:true}, "", path); historyDepth++; }
    readLocation(path);
    menu.close();
  }
  const directory = createDirectory(data, sectionNav.querySelectorAll("a[data-section]"), {openRoute, travel:id=>navigate(id)});
  root.append(directory.dialog);
  probeDrive = mountProbeDrive(root, nav, {
    enabled: () => Boolean(world) && !reading && !screen && !atSectionDisplay(),
    begin: () => {
      root.classList.add("manual-piloting");
      root.classList.remove("focus-mode");
      world.focus("overview");
      menu.close();
    },
    inspect: id => id && navigate(id, {direct:true, activate:places.get(id)?.kind==="workstation",view:id==="overview"?"about":null}),
  });
  root.querySelector("[data-world-index]").addEventListener("click",()=>directory.open());
  tools.prepend(action("Index",()=>directory.open()));
  const onPop = () => readLocation();
  window.addEventListener("popstate", onPop);
  window.addEventListener("hashchange", onPop);
  const onKey = (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (directory.dialog.open) return;
    if (e.key === "/" && !e.ctrlKey && !e.altKey && !e.metaKey && !target?.closest("input,textarea,select,[contenteditable=true]")){
      e.preventDefault();directory.open();return;
    }
    if (e.key === "Escape" && menu.dismissFrom(target)) {
      e.preventDefault();
      return;
    }
    const typing = target?.closest("input, textarea, select, [contenteditable='true'], iframe");
    if (typing) return;
    if (probeDrive.keydown(e)) return;
    if (e.altKey && !e.ctrlKey && !e.metaKey && /^[0-7]$/.test(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      const shortcuts = {
        0: () => navigate("overview"),
        1: () => navigate("overview", { view: "about" }),
        2: () => navigate("kaatchi"),
        3: () => navigate("developer", { view: "skills" }),
        4: () => navigate("experience"),
        5: () => navigate("education"),
        6: () => navigate("overview", { view: "contact" }),
        7: () => navigate("developer"),
      };
      shortcuts[e.key]();
      return;
    }
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      const group = target?.closest(".station-projects, .overview-projects, .skill-list, .scenario-list");
      if (group && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        const items = [...group.querySelectorAll("button")];
        const index = items.indexOf(target.closest("button"));
        if (index >= 0 && items.length > 1) {
          e.preventDefault();
          e.stopPropagation();
          const next = items[(index + (e.key === "ArrowRight" ? 1 : -1) + items.length) % items.length];
          next.click();
          requestAnimationFrame(() => root.querySelector(`[${group.classList.contains("skill-list") ? "data-skill" : group.classList.contains("scenario-list") ? "data-scenario" : group.classList.contains("station-projects") ? "data-station-project" : "data-project-link"}="${CSS.escape(next.dataset.skill ?? next.dataset.scenario ?? next.dataset.stationProject ?? next.dataset.projectLink)}"]`)?.focus({ preventScroll: true }));
          return;
        }
      }
      const timelineEntry = target?.closest(".timeline-entry");
      if (timelineEntry && !target.closest("a, button, input, select, textarea")) {
        const entries = [...timelineEntry.parentElement.querySelectorAll(".timeline-entry")];
        const index = entries.indexOf(timelineEntry);
        const delta = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 1;
        const next = entries[Math.max(0, Math.min(entries.length - 1, index + delta))];
        if (next && next !== timelineEntry) {
          e.preventDefault();
          e.stopPropagation();
          next.focus({ preventScroll: true });
          next.scrollIntoView({ behavior: nav.motion ? "smooth" : "auto", block: "nearest" });
          return;
        }
      }
      if (target?.closest(".section-navigation")) {
        const links = [...sectionNav.querySelectorAll("a[data-section]")];
        const index = links.indexOf(target.closest("a[data-section]"));
        const next = links[index + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1)];
        if (next) {
          e.preventDefault();
          e.stopPropagation();
          next.click();
          next.focus({ preventScroll: true });
          return;
        }
      }
      if (target?.matches("canvas") || target?.closest(".scene-labels")) {
        const ordered = data.places;
        const current = ordered.findIndex((place) => place.id === nav.destination);
        const delta = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
        const next = ordered[(current + delta + ordered.length) % ordered.length];
        e.preventDefault();
        e.stopPropagation();
        if (next) navigate(next.id);
        return;
      }
    }
    if (e.key !== "Escape") return;
    if (screen) {
      navigate(nav.destination);
      content.querySelector("[data-activate]")?.focus({ preventScroll: true });
    } else if (nav.destination !== "overview" || sectionView !== null) {
      navigate("overview");
      const homeControl = root.classList.contains("menu-folded")
        ? root.querySelector(".menu-toggle")
        : sectionNav.querySelector('[data-destination="overview"]');
      homeControl.focus({ preventScroll: true });
    } else if (world?.gestures) {
      world.setGestures(false);
      gesture.setAttribute("aria-pressed", "false");
      gesture.textContent = "Explore camera";
    }
  };
  document.addEventListener("keydown", onKey, true);
  const onVisibility = () => {
    nav.visible = !document.hidden;
    if (!document.hidden && !reading && !raf) raf = requestAnimationFrame(loop);
    if (document.hidden) suspendDeveloperTimer();
    else if (developerRunRequested) setDeveloperRunning(true);
    previous = performance.now();
  };
  const onBlur = () => {
    nav.visible = false;
    suspendDeveloperTimer();
    previous = performance.now();
  };
  const onFocus = () => {
    nav.visible = !document.hidden;
    if (!document.hidden && developerRunRequested) setDeveloperRunning(true);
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
      if (!world?.manual && screen && e.placeId === nav.destination && places.get(e.placeId)?.kind === "workstation") {
        world?.setScreen(true);
        root.classList.add("screen-active");
        world?.focusScreen(e.placeId, !nav.motion);
      }
      if (atSectionDisplay()) {
        world?.setScreen(true);
        world?.focusScreen(e.placeId, !nav.motion);
      }
      renderPanel();
      syncFocusMode();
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
        ? `Probe travelling to ${p.title}.`
        : nav.status === "error"
          ? `${nav.error}. Read the destination directly.`
          : `Docked / ${p.title}`;
    skip.hidden = nav.status !== "travelling";
    root.dataset.navigation = nav.status;
    root.dataset.destination = p.id;
  }
  const openGalleries = new Set();
  function addMedia(host, record) {
    if (!record.media?.some(item => item.visible !== false)) return;
    const gallery = mediaGallery(record.media, resolveHosted);
    openGalleries.add(gallery);
    host.append(gallery);
  }
  function releaseMedia() {
    for (const gallery of openGalleries) gallery.disposeMedia();
    openGalleries.clear();
  }
  function recordBody(record) {
    const body = el("div", { class: "case-study" });
    const demo = record.type === "project" && projectInstrument(record);
    if (demo) body.append(demo);
    for (const s of record.sections ?? []) {
      const section = el("section", {}, el("h3", {}, s.heading));
      if (s.content) section.append(el("p", {}, s.content));
      if (s.bullets?.length)
        section.append(el("ul", {}, ...s.bullets.map((b) => el("li", {}, b))));
      body.append(section);
    }
    addMedia(body, record);
    return body;
  }
  function makeScreenView(record, place) {
    const shell = el("div", {
      class: "foundry-screen-view",
      role: "region",
      "aria-label": record.title + " workstation screen",
    });
    shell.append(
      el("div", { class: "screen-topline" },
        el("span", {}, "Project workstation"),
        el("span", {}, "DOCUMENTED PROJECT"),
      ),
    );
    const controls = el("div", {
      class: "screen-controls",
      role: "group",
      "aria-label": "Project workstation controls",
    });
    const projectIds = data.records.filter(item => item.type === "project").map(item => item.id);
    if (projectIds.length > 1) {
      const selector = el("select", {
        class: "screen-project-select",
        "aria-label": "Choose a project to show on the monitor",
        onchange: (event) => selectProject(event.currentTarget.value),
      });
      for (const id of projectIds) {
        const item = recordById.get(id);
        if (item) selector.append(el("option", {
          value: id,
          selected: id === activeProjectId,
        }, item.title));
      }
      controls.append(
        el("label", { class: "screen-project-picker" },
          el("span", {}, "PROJECT"),
          selector,
        ),
      );
    }
    controls.append(action("Exit screen", () => {
      navigate(place.id);
      content.querySelector("[data-activate]")?.focus({ preventScroll: true });
    }, {
      class: "screen-exit",
    }));
    shell.append(controls);
    const previewConfig = data.previews.find((config) => config.projectId === record.id);
    if (previewConfig) {
      const href = safeLink(previewConfig.url);
      if (href) shell.querySelector(".screen-topline").append(
        el("a", {
          class: "screen-open-link",
          href,
          target: "_blank",
          rel: "noopener noreferrer",
        }, "Open website ↗"),
      );
      const host = el("section", {
        class: "preview-shell screen-preview-host",
        "aria-label": record.title + " live website preview",
      });
      shell.append(host);
      preview = new ProjectPreview(host, record, previewConfig, { inWorld: true });
      addMedia(preview.fallback, record);
      return shell;
    }
    const body = el("div", { class: "screen-reading-content", tabindex: 0 });
    body.append(
      el("span", { class: "eyebrow" }, "CASE STUDY / PUBLISHED PROJECT RECORD"),
      el("h2", {}, record.title),
      el("p", { class: "screen-summary" }, record.sections?.[0]?.content === record.summary ? record.subtitle : record.summary),
    );
    if (record.tags?.length)
      body.append(el("div", { class: "tags" }, ...record.tags.map((tag) => el("span", {}, tag))));
    body.append(recordBody(record));
    for (const site of (record.links ?? []).filter(link => safeLink(link.url)))
      body.append(el("a", {
        href: safeLink(site.url),
        target: "_blank",
        rel: "noopener noreferrer",
        class: "screen-open-link",
      }, (site.label ?? "Open project") + " ↗"));
    body.append(el("p", { class: "screen-note" },
      record.media?.length
        ? "Project media is included with the case study."
        : "No approved embedded preview or project screenshots are supplied for this project. This screen presents its published case study."));
    shell.append(body);
    return shell;
  }
  function makeSectionScreen(view) {
    const shell = el("div", {
      class: "foundry-screen-view",
      role: "region",
      "aria-label": view === "about" ? "About workstation screen" : "Contact workstation screen",
    });
    shell.append(
      el("div", { class: "screen-topline" },
        el("span", {}, "Arrival console"),
        el("span", {}, view === "about" ? "PROFILE" : "CONTACT"),
      ),
    );
    const body = el("div", { class: "screen-reading-content", tabindex: 0 });
    if (view === "about") {
      const profile = data.profile;
      body.append(
        el("span", { class: "eyebrow" }, "ABOUT / PROFESSIONAL PROFILE"),
        el("h2", {}, profile.title),
        el("p", { class: "screen-summary" }, profile.subtitle),
        el("p", {}, profile.summary),
        recordBody(profile),
      );
      body.append(el("a", { class:"screen-open-link", href:"#/resume" }, "Review a resume"));
      for (const link of profile.links ?? []) {
        const href = safeLink(link.url);
        if (href) body.append(el("a", {
          href,
          target: href.startsWith("http") ? "_blank" : undefined,
          rel: href.startsWith("http") ? "noopener noreferrer" : undefined,
          class: "screen-open-link",
        }, (link.label ?? "Open profile link") + " ↗"));
      }
    } else {
      body.append(
        el("span", { class: "eyebrow" }, "CONTACT / CONNECT"),
        el("h2", {}, "Let’s connect"),
        el("p", { class: "screen-summary" }, "Choose a published contact route or open the latest resume."),
      );
      const records = data.records
        .filter((record) => record.type === "contact")
        .sort((a, b) => a.order - b.order);
      const grid = el("div", { class: "screen-contact-grid" });
      for (const record of records) {
        const card = el("article", { class: "screen-contact-card" },
          el("strong", {}, record.title),
          el("span", {}, record.subtitle ?? record.summary),
        );
        for (const link of record.links ?? []) {
          const href = safeLink(link.url);
          if (href) card.append(el("a", {
            href,
            target: href.startsWith("http") ? "_blank" : undefined,
            rel: href.startsWith("http") ? "noopener noreferrer" : undefined,
          }, (link.label ?? "Open") + " ↗"));
        }
        grid.append(card);
      }
      body.append(grid);
    }
    shell.append(body);
    return shell;
  }
  const skillSlug = (record) => record.slug || record.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  function selectSkill(id, { replace = false, fromHistory = false } = {}) {
    const skill = recordById.get(id);
    if (!skill || skill.type !== "skill") return;
    sectionView = "skills";
    activeSkillId = skill.id;
    skillCategory = skill.category;
    const path = `#/skills/${skillSlug(skill)}`;
    if (!fromHistory && location.hash !== path) {
      history[replace ? "replaceState" : "pushState"]({ foundry: true }, "", path);
      if (!replace) historyDepth++;
    }
    setRelationships("developer", [skill.id]);
    renderPanel();
    syncSectionNav();
  }
  function renderAboutPanel() {
    content.append(el("a", { class:"secondary", href:"#/resume" }, "Review a resume"));
    const profile = data.profile;
    content.append(
      el("p", { class: "panel-lead" }, profile.subtitle),
      el("p", {}, profile.summary),
      recordBody(profile),
    );
    const resume = profile.links?.find((link) => safeLink(link.url));
    if (resume) content.append(el("a", {
      href: safeLink(resume.url),
      class: "primary",
      target: "_blank",
      rel: "noopener noreferrer",
    }, `${resume.label ?? "Read resume"} ↗`));
  }
  function renderContactPanel() {
    content.append(
      el("p", { class: "panel-lead" }, "Use a published contact route to reach Deepak or open the latest resume."),
    );
    const items = data.records.filter((record) => record.type === "contact").sort((a, b) => a.order - b.order);
    const grid = el("div", { class: "contact-list" });
    for (const item of items) {
      const title = item.id === "github" ? "GitHub" : item.id === "linkedin" ? "LinkedIn" : item.title;
      const card = el("article", { class: "contact-card" }, el("h3", {}, title), el("p", {}, item.subtitle ?? item.summary));
      for (const link of item.links ?? []) {
        const href = safeLink(link.url);
        if (href) card.append(el("a", {
          href,
          target: href.startsWith("http") ? "_blank" : undefined,
          rel: href.startsWith("http") ? "noopener noreferrer" : undefined,
          class: item.id === "resume" ? "primary" : "secondary",
        }, `${link.label} ↗`));
      }
      grid.append(card);
    }
    content.append(grid);
  }
  function renderSkillsPanel() {
    const categories = data.records
      .filter((record) => record.type === "category")
      .filter((category) => data.records.some((record) => record.type === "skill" && record.category === category.id))
      .sort((a, b) => a.order - b.order);
    if (!categories.length) {
      content.append(el("p", {}, "No published skill records are available."));
      return;
    }
    if (!categories.some((category) => category.id === skillCategory))
      skillCategory = categories[0].id;
    const currentSkills = data.records
      .filter((record) => record.type === "skill" && record.category === skillCategory)
      .sort((a, b) => a.order - b.order);
    if (!currentSkills.some((skill) => skill.id === activeSkillId))
      activeSkillId = currentSkills[0]?.id ?? null;
    const selected = recordById.get(activeSkillId);
    content.append(
      el("p", { class: "panel-lead" }, "Browse technologies with their documented project and experience context."),
    );
    const categoryNav = el("div", { class: "skill-categories", role: "group", "aria-label": "Skill categories" });
    for (const category of categories)
      categoryNav.append(action(category.title, () => {
        skillCategory = category.id;
        const next = data.records.find((record) => record.type === "skill" && record.category === category.id);
        if (next) selectSkill(next.id, { replace: true });
      }, { "aria-pressed": category.id === skillCategory }));
    const skillNav = el("div", { class: "skill-list", role: "group", "aria-label": "Skills" });
    for (const skill of currentSkills)
      skillNav.append(action(skill.title, () => selectSkill(skill.id), {
        "aria-pressed": skill.id === activeSkillId,
        "data-skill": skill.id,
      }));
    content.append(categoryNav, skillNav);
    if (!selected) return;
    content.append(
      el("h3", { class: "record-title" }, selected.title),
      el("p", { class: "panel-lead" }, selected.subtitle ?? selected.summary),
      el("div", { class: "tags" }, ...(selected.tags ?? []).map((tag) => el("span", {}, tag))),
      recordBody(selected),
    );
    const related = (selected.relatedIds ?? []).map((id) => recordById.get(id)).filter(Boolean);
    if (related.length) {
      const group = el("div", { class: "related-work" }, el("h4", {}, "Documented connections"));
      for (const item of related)
        if (item.type === "project") group.append(action(`Open ${item.title}`, () => selectProject(item.id), { class: "secondary" }));
        else group.append(el("span", { class: "related-record" }, `${item.title} · ${item.type}`));
      content.append(group);
    }
  }
  function mountRecordDisplay(place) {
    if (!atSectionDisplay()) return;
    const title = content.querySelector("h2")?.textContent || place.title;
    const body = el("div", { class: "screen-reading-content station-records", tabindex: 0 });
    body.append(...Array.from(content.childNodes));
    if (activeIds.length) {
      const links = root.querySelector(".pathways").cloneNode(true);
      links.className = "screen-relations";
      links.removeAttribute("hidden");
      body.append(links);
    }
    screenContent = el("div", { class: "foundry-screen-view", role: "region", "aria-label": title + " display" },
      el("div", { class: "screen-topline" }, el("span", {}, name), el("span", {}, title)),
      body);
    world?.mountScreen(place.id, screenContent);
  }
  function renderArchivePanel(id) {
    const archive = places.get(id);
    const records = archive.recordIds.map(key => recordById.get(key)).filter(Boolean).sort((a,b) => a.order - b.order);
    if (!records.length) content.append(el("p", {}, "This collection has no published records yet."));
    if (id === "experience") content.append(el("p", { class:"panel-lead" }, "Professional roles and collaborations."));
    if (id === "education") content.append(el("p", { class:"panel-lead" }, "Education, specialization and related activities."));
    const timeline = el("div", { class: "timeline-list" });
    const datePart = (value) => {
      if (!value) return "";
      const match = value.match(/^(\d{4})-(\d{2})$/);
      return match
        ? `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(match[2]) - 1]} ${match[1]}`
        : value;
    };
    for (const record of records) {
      const dates = record.year ?? (
        record.startDate
          ? `${datePart(record.startDate)}${record.endDate ? ` – ${datePart(record.endDate)}` : record.current ? " – Present" : ""}`
          : ""
      );
      const entry = el("article", { class: "timeline-entry", "data-record": record.id, tabindex: 0, "aria-label": record.title },
        el("p", { class: "timeline-meta" }, [record.organization ?? record.institution, dates].filter(Boolean).join(" · ")),
        el("h3", {}, record.title),
        el("p", { class: "panel-lead" }, record.subtitle ?? record.summary),
        el("p", {}, record.summary),
        recordBody(record),
        el("div", { class: "tags" }, ...(record.tags ?? []).map((tag) => el("span", {}, tag))),
      );
      const relatedProjects = (record.relatedIds ?? []).map((id) => recordById.get(id)).filter((item) => item?.type === "project");
      for (const project of relatedProjects)
        entry.append(action(`Open ${project.title}`, () => selectProject(project.id), { class: "secondary" }));
      timeline.append(entry);
    }
    content.append(timeline);
  }
  function currentDeveloperScenario() {
    return data.developerScenarios?.find((s) => s.id === activeDeveloperScenario) ?? null;
  }
  function updateDeveloperProgress() {
    const scenario = currentDeveloperScenario();
    if (!scenario) return;
    const steps = [scenario.task, scenario.diagnosis, scenario.fix, scenario.simulatedCheck];
    const stage = content.querySelector("[data-developer-stage]");
    const status = content.querySelector("[data-developer-status]");
    const run = content.querySelector("[data-developer-run]");
    if (stage) stage.textContent = developerStep
      ? `${developerStep} / ${steps.length} · ${["Task", "Diagnosis", "Fix", "Simulated check"][developerStep - 1]}`
      : "Ready · choose Step or Run simulation";
    if (status) status.textContent = developerStep
      ? steps[Math.min(developerStep, steps.length) - 1]
      : "This guided example is illustrative. It does not execute code or claim a real historical defect.";
    if (run) {
      run.textContent = developerRunRequested ? "Pause simulation" : developerStep >= steps.length ? "Replay simulation" : "Run simulation";
      run.disabled = !nav.motion;
      run.title = nav.motion ? "Play the guided simulation" : "Use Step to explore with motion disabled";
    }
    content.querySelectorAll("[data-developer-step]").forEach((node) => {
      node.setAttribute("aria-current", Number(node.dataset.developerStep) === developerStep ? "step" : "false");
    });
  }
  function setDeveloperRunning(on) {
    clearInterval(developerTimer);
    developerTimer = null;
    developerRunRequested = on;
    if (on && nav.motion && nav.visible && !document.hidden && nav.destination === "developer") {
      if (developerStep >= 4) developerStep = 0;
      developerTimer = setInterval(() => {
        developerStep = Math.min(4, developerStep + 1);
        updateDeveloperProgress();
        if (developerStep >= 4) setDeveloperRunning(false);
      }, 850);
    }
    updateDeveloperProgress();
  }
  function suspendDeveloperTimer() {
    clearInterval(developerTimer);
    developerTimer = null;
  }
  function renderDeveloperPanel() {
    content.append(portfolioConsole(data, {
      route:openRoute,
      diagnostics:()=>{
        const s=world?.snapshot();
        return s ? `Scene render p95: ${s.p95RenderMs.toFixed(1)} ms · frame interval p95: ${s.p95FrameIntervalMs.toFixed(1)} ms · ${s.drawCalls} draw calls · ${s.triangles} triangles · DPR ${s.pixelRatio}` : "Reading mode · graphics inactive.";
      },
    },commandHistory));
    const scenarios = data.developerScenarios ?? [];
    const scenario = currentDeveloperScenario();
    if (!scenario) {
      content.append(el("p", {}, "No developer workflow is available."));
      return;
    }
    content.append(
      el("p", { class: "panel-lead" }, "A small, interactive developer workspace with clearly labelled simulations."),
      el("p", { class: "simulation-notice" }, "These are representative walkthroughs, not records of real bugs. No code is executed, no CI is triggered, and no project success is fabricated."),
    );
    const scenarioNav = el("div", { class: "scenario-list", role: "group", "aria-label": "Developer scenarios" });
    for (const item of scenarios)
      scenarioNav.append(action(item.title, () => {
        setDeveloperRunning(false);
        activeDeveloperScenario = item.id;
        developerStep = 0;
        renderPanel();
      }, {
        "data-scenario": item.id,
        "aria-pressed": item.id === scenario.id,
      }));
    content.append(scenarioNav, el("h3", { class: "scenario-title" }, scenario.title));
    const related = recordById.get(scenario.projectId);
    const workflow = el("ol", { class: "developer-workflow" });
    for (const [index, [label, value]] of [
      ["Task", scenario.task],
      ["Diagnosis", scenario.diagnosis],
      ["Fix", scenario.fix],
      ["Simulated check", scenario.simulatedCheck],
    ].entries())
      workflow.append(el("li", { "data-developer-step": index + 1 }, el("strong", {}, label), el("p", {}, value)));
    const progress = el("p", { class: "developer-progress", "data-developer-stage": "", role: "status" });
    const statusText = el("p", { class: "developer-status", "data-developer-status": "" });
    content.append(workflow, progress, statusText);
    const controls = el("div", { class: "developer-controls", role: "group", "aria-label": "Simulation controls" });
    controls.append(
      action("Step", () => {
        setDeveloperRunning(false);
        developerStep = developerStep >= 4 ? 1 : developerStep + 1;
        updateDeveloperProgress();
      }, { "data-developer-next": "" }),
      action("Run simulation", () => setDeveloperRunning(!developerRunRequested), { "data-developer-run": "", class: "primary" }),
      action("Reset", () => {
        setDeveloperRunning(false);
        developerStep = 0;
        updateDeveloperProgress();
      }, { "data-developer-reset": "" }),
    );
    if (related)
      controls.append(action(`Open ${related.title}`, () => selectProject(related.id), { class: "secondary" }));
    content.append(controls, el("p", { class: "muted" }, scenario.provenance));
    updateDeveloperProgress();
  }
  function renderPanel() {
    const resumeToken = ++resumeGeneration;
    closeResume?.(); closeResume = null;
    releaseMedia();
    const inspector = root.querySelector(".inspector");
    inspector.classList.remove("panel-enter");
    if (nav.motion && !media.matches) {
      void inspector.offsetWidth;
      inspector.classList.add("panel-enter");
      setTimeout(() => inspector.classList.remove("panel-enter"), 300);
    }
    preview?.dispose();
    preview = null;
    world?.clearScreen();
    screenContent = null;
    const p = activePlace();
    root.querySelector("#place-number").textContent = p.eyebrow;
    content.replaceChildren();
    const panelTitle = screen && p.kind === "workstation"
      ? "Workstation controls"
      : sectionView === "about"
      ? "About"
      : sectionView === "contact"
        ? "Contact"
        : sectionView === "skills"
          ? "Skills"
          : p.id === "experience"
            ? "Experience"
            : p.id === "education"
              ? "Education"
              : p.id === "overview"
                ? "Deepak R V"
                : p.title;
    const title = el(
      "h2",
      { tabindex: -1 },
      panelTitle,
    );
    const contentLivesOnArrival = sectionView === "resume" || (!reading && p.kind === "arrival" && ["about", "contact"].includes(sectionView));
    if (!(screen && !reading && p.kind === "workstation") && !contentLivesOnArrival) content.append(title);
    if (nav.status === "travelling") {
      content.append(
        el("p", { class: "panel-lead" }, "The probe is travelling."),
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
      if (sectionView === "resume") {
        content.append(el("h2", {}, "Resume review"));
        const host = el("section", { class:"resume-review" });
        content.append(host);
        mountRecordDisplay(p);
        import("./resume-review.js").then(({ resumeReview }) => {
          if (!destroyed && resumeToken === resumeGeneration) closeResume = resumeReview(host, resumeSession);
        }).catch(() => { host.textContent = "The document reader could not load. Reopen Resume review to try again."; });
        return;
      }
      if (sectionView === "about") {
        if (reading) {
          renderAboutPanel();
          return;
        }
        screenContent = makeSectionScreen("about");
        world?.mountScreen(p.id, screenContent);
        return;
      }
      if (sectionView === "contact") {
        if (reading) {
          renderContactPanel();
          return;
        }
        screenContent = makeSectionScreen("contact");
        world?.mountScreen(p.id, screenContent);
        return;
      }
      const projectIndex = el("nav", { class: "overview-projects", "aria-label": "All portfolio projects" });
      for (const project of data.records.filter((r) => r.type === "project"))
        projectIndex.append(action(project.title, () => selectProject(project.id), { "data-project-link": project.id }));
      const shortcuts = el("div", { class: "profile-shortcuts", role: "group", "aria-label": "Explore Deepak’s portfolio" },
        action("About", () => navigate("overview", { view: "about" })),
        action("Experience", () => navigate("experience")),
        action("Education", () => navigate("education")),
        action("Contact", () => navigate("overview", { view: "contact" })),
      );
      const career = el("div", { class: "career-highlights" });
      const experience = data.records.find((r) => r.type === "experience"),
        education = data.records.find((r) => r.type === "education");
      for (const [label, record, placeId] of [
        ["EXPERIENCE", experience, "experience"],
        ["EDUCATION", education, "education"],
      ]) {
        if (!record) continue;
        career.append(el("button", {
          type: "button",
          class: "career-highlight",
          onclick: () => navigate(placeId),
          "aria-label": `Open ${label.toLowerCase()}: ${record.title}`,
        },
          el("span", { class: "eyebrow" }, label),
          el("strong", {}, record.title),
          el("span", {}, record.organization ?? record.institution ?? record.subtitle ?? record.summary),
        ));
      }
      const index = el("details", { class: "arrival-index" }, el("summary", {}, "Portfolio index"));
      index.open = reading;
      content.append(index);
      index.append(
        el("p", { class: "panel-lead" }, data.profile.subtitle),
        el("p", {}, data.profile.summary),
        shortcuts,
        career,
        action("Explore the projects", () => navigate("kaatchi"), {
          class: "primary",
        }),
        el("details", { class: "overview-projects-disclosure" },
          el("summary", {}, `Projects in the workshop · ${data.records.filter((r) => r.type === "project").length}`),
          projectIndex,
        ),
        el(
          "div",
          { class: "arrival-note" },
          el("span", { class: "eyebrow" }, "Explore the board"),
          el(
            "p",
            {},
            "Open any section from the menu, or follow the processor probe by choosing a station on the map.",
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
    if (p.action === "openDeveloper") {
      if (sectionView === "skills") {
        renderSkillsPanel();
        mountRecordDisplay(p);
        return;
      }
      renderDeveloperPanel();
      return;
    }
    if (p.action === "openSection") {
      renderArchivePanel(p.id);
      mountRecordDisplay(p);
      return;
    }
    const record = recordById.get(p.recordIds?.includes(activeProjectId) ? activeProjectId : p.recordId);
    if (!record) {
      content.append(el("p", {}, "This destination has no published portfolio record yet."));
      return;
    }
    if (screen && !reading) {
      screenContent = makeScreenView(record, p);
      world?.mountScreen(p.id, screenContent);
      world?.setScreen(true);
      return;
    }
    if (p.recordIds?.length > 1) {
      const projectNav = el("nav", { class: "station-projects", "aria-label": `${p.title} projects` });
      for (const id of p.recordIds) {
        const item = recordById.get(id);
        if (item) projectNav.append(action(item.title, () => selectProject(id), {
          "data-station-project": id,
          "aria-pressed": id === activeProjectId,
        }));
      }
      content.append(projectNav);
    }
    content.append(
      el("h3", { class: "record-title" }, record.title),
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
            `${website.label || "Open project link"} ↗`,
        ),
      );
    actions.append(
      action(
        screen ? "Exit screen" : "Activate screen",
        () => {
          navigate(p.id, { activate: !screen });
          content
            .querySelector("[data-activate]")
            ?.focus({ preventScroll: true });
        },
        { "data-activate": "", class: "secondary" },
      ),
    );
    content.append(actions);
    if (screen && reading) {
      content.append(recordBody(record));
      return;
    }
    content.append(recordBody(record));
    if (!screen)
      content.append(
        el(
          "p",
          { class: "media-note" },
          record.media?.length
            ? "Only the listed project media is shown; no additional walkthrough is implied."
            : "No project screenshots or walkthrough were supplied.",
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
        labels, resolveHosted,
        onSelect: (id) => navigate(id, {direct:true, activate:places.get(id)?.kind==="workstation"}),
        onManual: () =>
          caption("Camera released · probe continues to its destination"),
      });
      world.motion = nav.motion;
      if (nav.destination === "overview") world.setPlaceRecord("overview", arrivalScreenRecord());
      if (activePlace().kind === "workstation") world.setPlaceRecord(nav.destination, recordById.get(activeProjectId));
      const screenReady = screen && nav.status === "docked";
      if (screenReady || atSectionDisplay())
        world.focusScreen(nav.destination, true);
      else world.focus(nav.destination, true);
      world.setScreen(screenReady || atSectionDisplay());
      if (screenContent) world.mountScreen(nav.destination, screenContent);
      readyAt = performance.now() - started;
      root.dataset.render = "webgl";
      menu.enable();
      root.querySelector(".scene-loading").hidden = true;
      stage.querySelector(".fallback-message")?.remove();
    } catch (error) {
      if (token !== generation) return;
      setReading(true, error.message);
    }
  }
  function setReading(on, message) {
    reading = on;
    syncFocusMode();
    readingButton.textContent = on ? "Show 3D" : "Reading mode";
    readingButton.setAttribute("aria-pressed", String(on));
    for (const b of [reset, zoomIn, zoomOut, gesture]) b.disabled = on;
    if (on) {
      generation++;
      world?.dispose();
      world = null;
      nav.skip();
      root.classList.add("reading");
      menu.disable();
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
    } else { renderPanel(); startWorld(); if (!raf) raf = requestAnimationFrame(loop); }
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
      probeDrive?.update(dt);
      nav.update(dt);
      world?.update(dt, nav, activeIds, elapsed);
      if (before !== nav.status) updateStatus();
    }
    if (!document.hidden && !reading) raf = requestAnimationFrame(loop);
    else raf = 0;
  }
  // Read-only diagnostics exercise the actual live controllers, never mocked interactions.
  window.__foundry = {
    snapshot: () => ({
      navigation: nav.snapshot(),
      relationships: [...activeIds],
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
      closeResume?.();
      menu.dispose();
      probeDrive?.dispose();
      releaseMedia();
      media.removeEventListener("change", onMotionChange);
      compactControls.removeEventListener("change", onControlsWidthChange);
      cancelAnimationFrame(raf);
      world?.dispose();
      preview?.dispose();
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("hashchange", onPop);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("keydown", onKey, true);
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
