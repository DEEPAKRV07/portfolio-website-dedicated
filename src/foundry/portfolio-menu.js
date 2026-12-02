export function mountPortfolioMenu(root) {
  const panel = root.querySelector("#portfolio-masthead");
  const toggle = root.querySelector(".menu-toggle");
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let enabled = false;
  let manuallyToggled = false;
  let timer;

  function show(open) {
    clearTimeout(timer);
    if (!open && panel.contains(document.activeElement)) toggle.focus({ preventScroll: true });
    panel.inert = !open;
    root.classList.toggle("menu-folded", !open);
    toggle.setAttribute("aria-expanded", String(open));
  }
  function close() {
    if (enabled) show(false);
  }
  function schedule(delay) {
    clearTimeout(timer);
    // Touch menus remain open until a destination is chosen or the toggle is
    // tapped again; hover-based auto-dismiss is unreliable on touch screens.
    if (matchMedia("(max-width: 900px)").matches) return;
    if (!enabled || panel.inert) return;
    timer = setTimeout(() => {
      if (!panel.matches(":hover, :focus-within") && document.activeElement !== toggle) close();
    }, delay);
  }
  toggle.addEventListener("click", () => {
    manuallyToggled = true;
    show(panel.inert);
  }, options);
  panel.addEventListener("pointerenter", () => clearTimeout(timer), options);
  panel.addEventListener("pointerleave", () => schedule(1200), options);
  panel.addEventListener("focusout", () => schedule(1200), options);
  toggle.addEventListener("blur", () => schedule(1200), options);
  root.addEventListener("pointermove", event => {
    if (enabled && panel.inert && event.pointerType === "mouse" && !event.buttons &&
        event.clientY < 12 && !toggle.contains(event.target)) {
      show(true);
      schedule(3500);
    }
  }, options);
  const stage = root.querySelector(".scene-stage");
  stage.addEventListener("pointerdown", close, { ...options, capture: true, passive: true });
  root.querySelector("main").addEventListener("wheel", close, { ...options, passive: true });
  stage.addEventListener("keydown", event => {
    if (event.key.startsWith("Arrow")) close();
  }, options);
  return {
    close,
    enable() {
      enabled = true;
      toggle.hidden = false;
      if (matchMedia("(max-width: 900px)").matches) {
        if (!manuallyToggled) show(false);
      } else if (!manuallyToggled) schedule(5000);
    },
    disable() {
      enabled = false;
      show(true);
      toggle.hidden = true;
    },
    dismissFrom(target) {
      if (!enabled || panel.inert || !(panel.contains(target) || toggle.contains(target))) return false;
      close();
      return true;
    },
    dispose() {
      clearTimeout(timer);
      listeners.abort();
      root.classList.remove("menu-folded", "motion-paused");
    },
  };
}
