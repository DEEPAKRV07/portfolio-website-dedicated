import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { materials, makeRoom, makeStation, makeRover } from "./geometry.js";
import { ROVER_RADIUS } from "./navigation.js";
import { createLabNetwork } from "./lab-geometry.js";
import { courtyardSurround } from "./finishes.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export class WorldRuntime {
  constructor(host, data, { onSelect, onManual, onLabSelect, labels, resolveHosted }) {
    this.host = host;
    this.data = data;
    this.resolveExhibitMedia = resolveHosted;
    this.labels = labels;
    this.onManual = onManual;
    this.onLabSelect = onLabSelect;
    this.frameTimes = [];
    this.manual = false;
    this.labStage = 0;
    this.motion = true;
    this.mobile = host.clientWidth < 700;
    this.screenActive = false;
    this.screenFocused = false;
    this.screenLayer = null;
    this.screenClip = new T.Matrix4();
    this.screenOrigin = new T.Vector4();
    this.screenX = new T.Vector4();
    this.screenY = new T.Vector4();
    this.screenObject = null;
    this.screenDisplay = null;
    this.pendingScreen = null;
    this.gestures = false;
    this.targetId = "overview";
    this.activeRelations = [];
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    if (!context)
      throw Error(
        "3D is unavailable. The same destinations and case study are available in reading mode.",
      );
    this.renderer = new T.WebGLRenderer({ canvas, context, antialias: true });
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, this.mobile ? 1.25 : 1.5),
    );
    this.renderer.setClearColor(0xf2eee6);
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.99;
    this.renderer.shadowMap.enabled = !this.mobile;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    canvas.tabIndex = 0;
    canvas.setAttribute(
      "aria-label",
      "3D workshop. Select a station to travel. Arrow keys change destinations, plus and minus zoom, and R resets the view.",
    );
    host.prepend(canvas);
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0xe4e9e7);
    this.scene.fog = new T.Fog(0xdfe6e6, 55, 115);
    const studioLight = new RoomEnvironment();
    const generator = new T.PMREMGenerator(this.renderer);
    this.lightProbe = generator.fromScene(studioLight, 0.04, 0.1, 100, { size: this.mobile ? 64 : 128 });
    studioLight.dispose();
    generator.dispose();
    this.scene.environment = this.lightProbe.texture;
    this.scene.environmentIntensity = 0.62;
    this.scene.add(courtyardSurround(this.mobile));
    this.camera = new T.PerspectiveCamera(38, 1, 0.1, 180);
    this.camera.position.set(21, 23, 28);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 0, 0);
    this.controls.enableDamping = false;
    this.controls.minPolarAngle = 0.23;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 60;
    this.controls.enableZoom = false;
    this.controls.screenSpacePanning = true;
    this.controls.addEventListener("start", () => {
      this.manual = true;
      this.onManual?.();
    });
    this.controls.addEventListener("change", () => this.clampCamera());
    const hemi = new T.HemisphereLight(0xd8e6fa, 0xae8868, 1.06);
    this.scene.add(hemi);
    const sun = new T.DirectionalLight(0xffddb0, 3.05);
    sun.position.set(-11, 10, -7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      left: -15,
      right: 15,
      top: 15,
      bottom: -15,
      near: 0.1,
      far: 40,
    });
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);
    const fill = new T.DirectionalLight(0xd6e1ff, 0.74);
    fill.position.set(10, 7, -6);
    this.scene.add(fill);
    this.mats = materials();
    const room = makeRoom(this.mats, data);
    this.scene.add(room);
    this.overviewBounds = new T.Box3().setFromObject(room);
    this.stationBounds = new Map();
    this.stations = new Map();
    this.contentBounds = new T.Box3();
    for (const p of data.places) {
      const root = makeStation(
        p,
        this.mats,
        data.records.find((r) => r.id === p.recordId),
      );
      this.scene.add(root);
      const box = new T.Box3().setFromObject(root);
      this.stationBounds.set(p.id, box);
      this.stations.set(p.id, root);
      this.overviewBounds.union(box);
      this.contentBounds.union(box);
    }
    this.labNetwork = createLabNetwork(this.stations.get("lab"));
    this.labNetwork.setMobileStage(this.mobile ? this.labStage : null);
    this.scene.updateMatrixWorld(true);
    this.stationBounds.get("lab").union(
      new T.Box3().setFromObject(this.labNetwork.group),
    );
    this.overviewBounds.union(this.stationBounds.get("lab"));
    this.contentBounds.union(this.stationBounds.get("lab"));
    this.rover = makeRover(this.mats);
    this.scene.add(this.rover);
    this.selection = new T.Mesh(
      new T.RingGeometry(0.63, 0.68, 40).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0x365bd6, side: T.DoubleSide }),
    );
    this.selection.position.y = 0.028;
    this.scene.add(this.selection);
    // Relationship paths are a separate data-derived installation on the workstation.
    this.semanticGroup = new T.Group();
    this.scene.add(this.semanticGroup);
    this.semanticPaths = [];
    const placeByRecord = new Map();
    for (const place of data.places)
      for (const id of [place.recordId, ...(place.recordIds ?? [])])
        if (id) placeByRecord.set(id, place);
    const relationSlots = new Map();
    const worldPoint = (place, x, y, z) =>
      new T.Vector3(...place.position).add(
        new T.Vector3(x, y, z).applyAxisAngle(
          new T.Vector3(0, 1, 0),
          place.yaw,
        ),
      );
    const pathwayMaterial = new T.MeshBasicMaterial({
      color: 0xaa5834,
      transparent: true,
      opacity: 0.62,
    });
    const pulseMaterial = new T.MeshBasicMaterial({ color: 0x365bd6 });
    const markerGeometry = new T.OctahedronGeometry(0.075, 0);
    for (const e of data.relationships) {
      const sourcePlace = placeByRecord.get(e.source),
        targetPlace = placeByRecord.get(e.target),
        anchorPlace = sourcePlace ?? targetPlace;
      // Relationships stay attached to the project screen when both records
      // share a workstation. Records without a dedicated physical station use
      // a deterministic, floor-level endpoint outside that workstation.
      if (!anchorPlace) continue;
      let start, end, control, route;
      if (sourcePlace && targetPlace && sourcePlace.id !== targetPlace.id) {
        route = "overhead";
        // Cross-station content relationships use a high-level routing bus.
        // Ports sit above each assembly so paths never cut through monitors,
        // labels, or the visitor's workstation view.
        start = worldPoint(sourcePlace, 0, 3.3, -0.06);
        end = worldPoint(targetPlace, 0, 3.3, -0.06);
        control = start.clone().lerp(end, 0.5).add(new T.Vector3(0, 1.6, 0));
      } else {
        route = "bezel-to-desk";
        const slot = relationSlots.get(anchorPlace.id) ?? 0;
        relationSlots.set(anchorPlace.id, slot + 1);
        const col = slot % 5,
          row = Math.floor(slot / 5);
        const x = -0.9 + col * 0.45,
          side = x < 0 ? -1 : x > 0 ? 1 : slot % 2 ? 1 : -1;
        // Exit from the corresponding bezel side, then curve below the screen
        // before reaching a relationship pin on the desk. Starting these
        // edges at display center made copper paths visibly cross project text.
        start = worldPoint(anchorPlace, side * 1.28, 2.24, -0.06);
        end = worldPoint(
          anchorPlace,
          x,
          0.14,
          1.12 + row * 0.16,
        );
        control = worldPoint(anchorPlace, side * 1.42, 1.28, 0.46);
      }
      const curve = new T.QuadraticBezierCurve3(
        start,
        control,
        end,
      );
      const line = new T.Mesh(
        new T.TubeGeometry(curve, 24, 0.009, 5, false),
        pathwayMaterial,
      );
      const bead = new T.Mesh(
        new T.BoxGeometry(0.07, 0.07, 0.07),
        pulseMaterial,
      );
      const pin = new T.Mesh(markerGeometry, pulseMaterial);
      pin.position.copy(end);
      this.semanticGroup.add(line, bead, pin);
      this.semanticPaths.push({ edge: e, curve, line, bead, pin, route, placeId: anchorPlace.id });
    }
    this.scene.updateMatrixWorld(true);
    const roverBox = new T.Box3().setFromObject(this.rover);
    this.geometryAudit = {
      roverRadius: ROVER_RADIUS,
      roverGround: roverBox.min.y,
      roverMeasuredRadius: Math.hypot(
        Math.max(Math.abs(roverBox.min.x), Math.abs(roverBox.max.x)),
        Math.max(Math.abs(roverBox.min.z), Math.abs(roverBox.max.z)),
      ),
      stations: [...this.stationBounds].map(([id, b]) => {
        const p = data.places.find((p) => p.id === id);
        return {
          id,
          min: b.min.toArray(),
          max: b.max.toArray(),
          exclusion: p.bounds,
          contained:
            b.min.x >= p.bounds[0] - 0.001 &&
            b.max.x <= p.bounds[1] + 0.001 &&
            b.min.z >= p.bounds[2] - 0.001 &&
            b.max.z <= p.bounds[3] + 0.001,
        };
      }),
    };
    this.labelSizes = new Map();
    this.labelObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const b = entry.borderBoxSize?.[0];
        if (b?.inlineSize && b?.blockSize)
          this.labelSizes.set(entry.target, {
            w: b.inlineSize,
            h: b.blockSize,
          });
      }
    });
    for (const label of labels.values()) this.labelObserver.observe(label);
    this.raycaster = new T.Raycaster();
    this.pointer = new T.Vector2();
    this.down = null;
    this.abort = new AbortController();
    const opts = { signal: this.abort.signal };
    canvas.addEventListener(
      "pointerdown",
      (e) => {
        this.down = { x: e.clientX, y: e.clientY, id: e.pointerId };
      },
      opts,
    );
    canvas.addEventListener(
      "pointerup",
      (e) => {
        if (
          !this.down ||
          this.down.moved ||
          Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 7
        ) {
          this.down = null;
          return;
        }
        this.down = null;
        const unitId = this.pickLabUnit(e);
        if (unitId !== null) {
          this.onLabSelect?.({ unitId });
          return;
        }
        const id = this.pick(e);
        if (id) onSelect(id);
      },
      opts,
    );
    canvas.addEventListener("pointercancel", () => (this.down = null), opts);
    canvas.addEventListener(
      "pointermove",
      (e) => {
        if (
          this.down &&
          Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 7
        )
          this.down.moved = true;
        const unitId = this.pickLabUnit(e);
        if (unitId !== this.hoveredLabUnit) {
          this.hoveredLabUnit = unitId;
          this.labNetwork?.hover(unitId);
        }
        const id = unitId === null ? this.pick(e) : null;
        canvas.style.cursor = id || unitId !== null
          ? "pointer"
          : this.gestures
            ? "grab"
            : "default";
        this.hoverId = id;
      },
      opts,
    );
    canvas.addEventListener("pointerleave", () => {
      this.hoveredLabUnit = null;
      this.labNetwork?.hover(null);
    }, opts);
    canvas.addEventListener(
      "keydown",
      (e) => {
        if (this.screenActive) return;
        const key = e.key;
        if (
          [
            "ArrowLeft",
            "ArrowRight",
            "ArrowUp",
            "ArrowDown",
            "+",
            "=",
            "-",
            "r",
            "R",
          ].includes(key)
        ) {
          e.preventDefault();
          if (key.toLowerCase() === "r") {
            this.focus(this.targetId, true);
            return;
          }
          this.manual = true;
          this.onManual?.();
          const v = this.camera.position.clone().sub(this.controls.target),
            s = new T.Spherical().setFromVector3(v);
          if (key === "ArrowLeft") s.theta -= 0.12;
          if (key === "ArrowRight") s.theta += 0.12;
          if (key === "ArrowUp") s.phi = Math.max(0.25, s.phi - 0.1);
          if (key === "ArrowDown") s.phi = Math.min(1.42, s.phi + 0.1);
          if (["+", "=", "-"].includes(key))
            s.radius *= key === "-" ? 1.1 : 0.9;
          this.camera.position
            .copy(this.controls.target)
            .add(new T.Vector3().setFromSpherical(s));
          this.controls.update();
        }
      },
      opts,
    );
    canvas.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault();
        host.dispatchEvent(new CustomEvent("foundry-context-lost"));
      },
      opts,
    );
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    this.focus("overview", true);
    this.setGestures(false);
  }
  pick(e) {
    if (this.screenActive) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      (-(e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    let hit = null,
      near = Infinity;
    for (const [id, box] of this.stationBounds) {
      if (!this.raycaster.ray.intersectsBox(box)) continue;
      // A foreground desk's empty bounding volume must not intercept a visible monitor behind it.
      const hits = this.raycaster.intersectObject(this.stations.get(id), true);
      const surface = hits.find(({object}) => {
        for (let part = object; part; part = part.parent) if (!part.visible) return false;
        return object.isMesh && object.material?.visible !== false;
      });
      if (surface && surface.distance < near) {
        near = surface.distance;
        hit = id;
      }
    }
    return hit;
  }
  pickLabUnit(e) {
    if (this.targetId !== "lab" || this.screenActive || !this.labNetwork?.group.visible)
      return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      (-(e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObject(this.labNetwork.hitTargets[0], false)[0];
    if (Number.isInteger(hit?.instanceId)) return hit.instanceId;
    // Keep canvas tapping forgiving on small screens: the effective target is
    // 48 CSS pixels even when the rendered neuron is smaller in the perspective view.
    let nearest = null, nearestDistance = 24;
    const hostRect = this.renderer.domElement.getBoundingClientRect(), station = this.stations.get("lab");
    for (const unit of this.labNetwork.units) {
      if (!this.labNetwork.isUnitVisible(unit.id)) continue;
      const point = new T.Vector3(unit.x, unit.y, unit.z);
      station.localToWorld(point);
      point.project(this.camera);
      if (point.z < -1 || point.z > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) continue;
      const x = hostRect.left + (point.x * 0.5 + 0.5) * hostRect.width;
      const y = hostRect.top + (-point.y * 0.5 + 0.5) * hostRect.height;
      const distance = Math.hypot(e.clientX - x, e.clientY - y);
      if (distance < nearestDistance) {
        nearest = unit.id;
        nearestDistance = distance;
      }
    }
    return nearest;
  }
  clampCamera() {
    if (this.screenActive || this.screenFocused) return;
    const t = this.controls.target;
    t.x = T.MathUtils.clamp(t.x, -11, 11);
    t.z = T.MathUtils.clamp(t.z, -8, 8);
    t.y = T.MathUtils.clamp(t.y, 0, 3);
    this.camera.position.y = Math.max(0.7, this.camera.position.y);
    if (this.stationBounds)
      for (const box of this.stationBounds.values())
        if (
          box.clone().expandByScalar(0.25).containsPoint(this.camera.position)
        ) {
          this.camera.position.y = box.max.y + 0.6;
          this.camera.lookAt(t);
        }
  }
  setGestures(on) {
    this.gestures = on;
    this.controls.enabled =
      !this.screenActive && (on || !matchMedia("(pointer: coarse)").matches);
    this.controls.enableZoom = on;
    this.renderer.domElement.style.touchAction = on ? "none" : "pan-y";
  }
  setScreen(active) {
    this.screenActive = active;
    this.setScreenPointerEvents(active);
    if (this.labNetwork)
      this.labNetwork.group.visible = this.targetId === "lab" && Boolean(this.labSnapshot) && !active;
    this.setGestures(this.gestures);
    for (const [id, station] of this.stations)
      for (const display of station.userData.screens ?? [station.userData.screen])
        if (display)
          display.material.color.set(
            active && id === this.targetId ? 0xb6c8ff : 0xffffff,
          );
  }
  setPlaceRecord(id, record) {
    this.stations.get(id)?.userData.setRecord?.(record);
  }
  mountScreen(id, element) {
    this.clearScreen();
    const station = this.stations.get(id);
    const display = station?.userData.screens?.[1] ?? station?.userData.screen;
    if (!station || !display || !element) return false;
    this.pendingScreen = { id, element };
    // Mount the actual screen at its world transform immediately. It travels
    // with the monitor during the camera ease, avoiding a blank/static monitor
    // if a manually adjusted camera prevents the transition callback settling.
    this.attachPendingScreen();
    return true;
  }
  setScreenPointerEvents(active) {
    if (!this.screenLayer) return;
    this.screenLayer.style.pointerEvents = active ? "auto" : "none";
    this.screenLayer.style.touchAction = active ? "none" : "";
  }
  screenControlAt(x, y) {
    if (!this.screenActive || !this.screenObject?.element) return null;
    const controls = this.screenObject.element.querySelectorAll(
      "button:not(:disabled), select:not(:disabled), a[href], input:not(:disabled), summary",
    );
    for (const control of controls) {
      const viewport = control.closest(".screen-reading-content, .preview-scroll");
      if (viewport) {
        const clip = viewport.getBoundingClientRect();
        if (x < clip.left || x > clip.right || y < clip.top || y > clip.bottom) continue;
      }
      const rect = control.getBoundingClientRect();
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom)
        return control;
    }
    return null;
  }
  screenScrollAt(x, y) {
    if (!this.screenActive || !this.screenObject?.element) return null;
    const areas = this.screenObject.element.querySelectorAll(
      ".screen-reading-content, .screen-preview-host .preview-scroll",
    );
    for (const area of areas) {
      const rect = area.getBoundingClientRect();
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom)
        return area;
    }
    return null;
  }
  proxyScreenControl(e) {
    const down = this.screenPointerDown;
    this.screenPointerDown = null;
    if (!down || e.type !== "pointerup" || e.pointerId !== down.pointerId) return;
    if (down.scrolling) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) return;
    const control = this.screenControlAt(e.clientX, e.clientY);
    if (!control || control !== down.control) return;
    const actual = e.target instanceof Element
      ? e.target.closest("button, select, a[href], input, summary")
      : null;
    if (actual && this.screenObject.element.contains(actual)) return;
    // Forward a tap on a projected wrapper to its visible native control.
    e.preventDefault();
    e.stopPropagation();
    if (control instanceof HTMLSelectElement) control.focus({ preventScroll: true });
    control.click();
  }
  attachPendingScreen() {
    if (!this.pendingScreen) return false;
    const { id, element } = this.pendingScreen;
    const station = this.stations.get(id);
    const display = station?.userData.screens?.[1] ?? station?.userData.screen;
    if (!station || !display) return false;
    this.screenLayer ??= (() => {
      const layer = document.createElement("div");
      layer.className = "world-css3d-layer";
      layer.setAttribute("aria-label", "Interactive workstation display");
      this.host.append(layer);
      this.host.addEventListener("pointerdown", (event) => {
        if (!this.screenActive) return;
        this.screenPointerDown = {
          x: event.clientX,
          y: event.clientY,
          lastX: event.clientX,
          lastY: event.clientY,
          pointerId: event.pointerId,
          control: this.screenControlAt(event.clientX, event.clientY),
          scrollTarget: event.target.closest?.("input, textarea, select, video") ? null : this.screenScrollAt(event.clientX, event.clientY),
        };
      }, { capture: true, signal: this.abort.signal });
      this.host.addEventListener("pointermove", (event) => {
        const down = this.screenPointerDown;
        if (!this.screenActive || !down || event.pointerId !== down.pointerId || !down.scrollTarget)
          return;
        if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 5)
          down.scrolling = true;
        if (!down.scrolling) return;
        event.preventDefault();
        down.scrollTarget.scrollLeft += down.lastX - event.clientX;
        down.scrollTarget.scrollTop += down.lastY - event.clientY;
        down.lastX = event.clientX;
        down.lastY = event.clientY;
      }, { capture: true, passive: false, signal: this.abort.signal });
      this.host.addEventListener("pointerup", (event) => this.proxyScreenControl(event), {
        capture: true,
        signal: this.abort.signal,
      });
      this.host.addEventListener("wheel", (event) => {
        const target = this.screenScrollAt(event.clientX, event.clientY);
        if (!target) return;
        event.preventDefault();
        target.scrollLeft += event.deltaX;
        target.scrollTop += event.deltaY;
      }, { capture: true, passive: false, signal: this.abort.signal });
      this.host.addEventListener("pointercancel", () => { this.screenPointerDown = null; }, {
        capture: true,
        signal: this.abort.signal,
      });
      return layer;
    })();
    const object = new T.Object3D();
    object.element = element;
    this.screenLayer.append(element);
    object.quaternion.copy(display.quaternion);
    object.userData.screenDisplay = true;
    station.add(object);
    display.visible = false;
    this.screenObject = object;
    this.screenDisplay = display;
    this.screenBezel = new T.Mesh(new T.BoxGeometry(), this.mats.ink);
    station.add(this.screenBezel);
    this.syncMountedScreenResolution();
    this.pendingScreen = null;
    this.setScreenPointerEvents(this.screenActive);
    this.projectScreen();
    return true;
  }
  screenCssWidth() {
    return this.mobile ? 360 : this.host.clientWidth < 1000 ? 660 : 1160;
  }
  displayFrame(display) {
    const { width, height } = display.geometry.parameters;
    const aspect = this.camera.aspect;
    const portraitHeight = aspect < 0.86 ? width * Math.min(1.55, 0.7 / aspect) : height;
    const fittedHeight = Math.max(height, portraitHeight);
    return { width, height: fittedHeight, lift: (fittedHeight - height) / 2 };
  }
  syncMountedScreenResolution() {
    if (!this.screenObject || !this.screenDisplay) return;
    const { width, height, lift } = this.displayFrame(this.screenDisplay);
    const cssWidth = this.screenCssWidth(), unit = width / cssWidth;
    const screen = this.screenObject;
    this.screenSize = {width:cssWidth, height:height / unit};
    screen.element.style.width = cssWidth + "px";
    screen.element.style.height = height / unit + "px";
    screen.scale.set(unit, unit, 1);
    screen.position.copy(this.screenDisplay.position);
    screen.position.y += lift;
    this.screenBezel.visible = lift > 0;
    this.screenBezel.position.copy(screen.position);
    this.screenBezel.position.z -= width * 0.016;
    this.screenBezel.scale.set(width * 1.035, height + width * 0.035, width * 0.025);
  }
  projectScreen() {
    const screen = this.screenObject;
    if (!screen) return;
    // Project DOM pixels through the same camera and physical monitor plane as
    // WebGL. A single transformation also keeps WebKit's pointer bounds aligned.
    screen.updateWorldMatrix(true, false);
    const matrix = this.screenClip.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)
      .multiply(screen.matrixWorld);
    const {width, height} = this.screenSize;
    const origin = this.screenOrigin.set(-width / 2, height / 2, 0, 1).applyMatrix4(matrix);
    const dx = this.screenX.set(1, 0, 0, 0).applyMatrix4(matrix);
    const dy = this.screenY.set(0, -1, 0, 0).applyMatrix4(matrix);
    const nearest = origin.w + Math.min(0, dx.w * width) + Math.min(0, dy.w * height);
    screen.element.style.visibility = nearest > this.camera.near ? "visible" : "hidden";
    if (nearest <= this.camera.near) return;
    const sx = this.renderer.domElement.clientWidth / (2 * origin.w);
    const sy = this.renderer.domElement.clientHeight / (2 * origin.w);
    const a = (dx.x + dx.w) * sx, b = (dx.w - dx.y) * sy;
    const c = (dy.x + dy.w) * sx, d = (dy.w - dy.y) * sy;
    const x = (origin.x + origin.w) * sx, y = (origin.w - origin.y) * sy;
    const transform = `matrix3d(${a},${b},0,${dx.w/origin.w},${c},${d},0,${dy.w/origin.w},0,0,1,0,${x},${y},0,1)`;
    if (this.lastScreenTransform !== transform) {
      screen.element.style.transform = transform;
      this.lastScreenTransform = transform;
    }
  }
  clearScreen() {
    this.lastScreenTransform = null;
    if (this.screenBezel) {
      this.screenBezel.removeFromParent();
      this.screenBezel.geometry.dispose();
      this.screenBezel = null;
    }
    if (this.screenObject?.parent) this.screenObject.parent.remove(this.screenObject);
    this.screenObject?.element?.remove();
    this.screenObject = null;
    this.pendingScreen?.element?.remove();
    this.pendingScreen = null;
    if (this.screenDisplay) this.screenDisplay.visible = true;
    this.screenDisplay = null;
  }
  resize() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.mobile = w < 700;
    this.syncMountedScreenResolution();
    this.labNetwork?.setMobileStage(this.mobile && this.labStage < 3 ? this.labStage : null);
    this.renderer.shadowMap.enabled = !this.mobile;
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, this.mobile ? 1.25 : 1.5),
    );
    if (!this.manual) {
      if (this.screenFocused) this.focusScreen(this.targetId, true);
      else this.focus(this.targetId, true);
    }
    else this.controls.update();
  }
  frameFor(id, roverPose) {
    const box = id === "overview"
      ? this.contentBounds.clone()
      : id === "lab" && this.labNetwork
        ? this.mobile && this.labStage < 3
          ? this.labStageBounds(this.labStage)
          : new T.Box3().setFromObject(this.labNetwork.group).expandByScalar(0.62)
        : this.stationBounds.get(id).clone();
    if (id !== "overview" && id !== "lab") {
      const dock = this.data.docks.find((d) => d.placeId === id),
        p = this.data.waypoints.find((p) => p.id === dock.waypointId);
      box.expandByPoint(new T.Vector3(p.x, 1, p.z));
      box.expandByScalar(0.8);
    }
    const poseToFrame = roverPose ?? (
      id === "lab" &&
      !(this.mobile && this.labStage < 3) &&
      this.currentNavigation?.destination === id &&
      this.currentNavigation.status === "docked"
        ? this.currentNavigation.pose
        : null
    );
    if (poseToFrame && id === "lab" && !(this.mobile && this.labStage < 3)) {
      const radius = ROVER_RADIUS + 0.04;
      box.union(new T.Box3(
        new T.Vector3(poseToFrame.x - radius, 0, poseToFrame.z - radius),
        new T.Vector3(poseToFrame.x + radius, 0.95, poseToFrame.z + radius),
      ));
    } else if (poseToFrame) {
      box.expandByPoint(new T.Vector3(poseToFrame.x, 1, poseToFrame.z));
    }
    const center = box.getCenter(new T.Vector3()),
      size = box.getSize(new T.Vector3());
    const direction =
      id === "overview" && this.mobile
        ? new T.Vector3(0.12, 1.8, 1.1).normalize()
        : id === "overview"
          ? new T.Vector3(0.70, 0.56, 1.78).normalize()
        : id === "kaatchi"
          ? new T.Vector3(1.4, 1.1, 1.65).normalize()
          : id === "lab"
            ? new T.Vector3(0.18, 1.25, 1.8).normalize()
            : new T.Vector3(1.1, 1.15, 1.65).normalize();
    const right = new T.Vector3()
        .crossVectors(new T.Vector3(0, 1, 0), direction)
        .normalize(),
      up = new T.Vector3().crossVectors(direction, right).normalize();
    let extentX = 0,
      extentY = 0,
      depth = 0;
    for (const x of [-0.5, 0.5])
      for (const y of [-0.5, 0.5])
        for (const z of [-0.5, 0.5]) {
          const v = new T.Vector3(size.x * x, size.y * y, size.z * z);
          extentX = Math.max(extentX, Math.abs(v.dot(right)));
          extentY = Math.max(extentY, Math.abs(v.dot(up)));
          depth = Math.max(depth, Math.abs(v.dot(direction)));
        }
    const fov = Math.tan(T.MathUtils.degToRad(this.camera.fov / 2)),
      reserveInspector = id === "lab" && !this.mobile && this.host.clientWidth >= 900,
      fitAspect = this.camera.aspect * (reserveInspector ? 0.88 : 1),
      distance =
        Math.max(extentY / fov, extentX / (fov * fitAspect)) * 1.06 +
        depth;
    if (id === "overview" && !this.mobile) {
      // Fit the eight projected corners, including their individual depth.
      // The visitor can see the full floor without distant bounds shrinking the exhibits.
      let fit = 0;
      for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) {
        const corner = new T.Vector3(size.x*x, size.y*y, size.z*z);
        const visible = Math.max(Math.abs(corner.dot(right)) / (fov * fitAspect * 0.89),
          Math.abs(corner.dot(up)) / (fov * 0.74));
        fit = Math.max(fit, visible + corner.dot(direction));
      }
      return { center, position: center.clone().addScaledVector(direction, fit) };
    }
    // The lab's right-side reading controls cover part of the canvas on desktop.
    // Shift its computed frame into the remaining visible stage instead of letting
    // the output layer sit behind the inspector.
    if (reserveInspector)
      center.addScaledVector(right, distance * fov * this.camera.aspect * 0.16);
    return {
      center,
      position: center.clone().addScaledVector(direction, distance),
    };
  }
  labStageBounds(stage) {
    const bounds = new T.Box3();
    const unitIds = [
      ...this.labNetwork.layers[stage],
      ...this.labNetwork.layers[stage + 1],
    ];
    const station = this.stations.get("lab");
    for (const id of unitIds) {
      const unit = this.labNetwork.units[id];
      bounds.expandByPoint(station.localToWorld(new T.Vector3(unit.x, unit.y, unit.z)));
    }
    return bounds.expandByScalar(0.52);
  }
  setLabStage(stage) {
    if (!Number.isInteger(stage) || stage < 0 || stage > 3) return;
    this.labStage = stage;
    this.labNetwork?.setMobileStage(this.mobile && stage < 3 ? stage : null);
    if (this.targetId === "lab" && this.mobile) this.focus("lab", !this.motion);
  }
  async selectExhibit(id) {
    const place = this.data.places.find(p => p.id === id);
    if (!place?.exhibit) { this.exhibit?.clear(); return; }
    const { StationExhibit } = await import("./exhibit.js");
    if (this.abort.signal.aborted || this.targetId !== id) return;
    this.exhibit ??= new StationExhibit(this.stations, this.resolveExhibitMedia ?? (url => url));
    this.exhibit.show(place, this.mobile);
  }
  focus(id, instant = false, roverPose) {
    this.targetId = id;
    this.selectExhibit(id);
    this.screenFocused = false;
    this.screenTransition = false;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    if (this.labNetwork)
      this.labNetwork.group.visible = id === "lab" && Boolean(this.labSnapshot) && !this.screenActive;
    this.manual = false;
    this.controls.minDistance =
      id === "overview"
        ? 8
        : this.stationBounds.get(id).getSize(new T.Vector3()).length() / 2 + 1;
    const overview = this.frameFor("overview");
    this.controls.maxDistance =
      overview.position.distanceTo(overview.center) * 1.6;
    this.goal = this.frameFor(id, roverPose);
    if (instant || !this.motion) {
      this.camera.position.copy(this.goal.position);
      this.controls.target.copy(this.goal.center);
      this.controls.update();
    }
  }
  focusScreen(id, instant = false) {
    const station = this.stations.get(id);
    const display = station?.userData.screens?.[1] ?? station?.userData.screen;
    if (!display) return false;
    this.scene.updateMatrixWorld(true);
    const center = display.getWorldPosition(new T.Vector3());
    const normal = display.getWorldDirection(new T.Vector3()).normalize();
    const { width, height, lift } = this.displayFrame(display);
    center.y += lift;
    const tangent = Math.tan(T.MathUtils.degToRad(this.camera.fov / 2));
    const tallViewport = this.camera.aspect < 1.15,
      // Portrait screens give the in-world monitor most of the viewport;
      // its compact control rail sits below the display instead of beside it.
      screenFraction = this.mobile ? 0.92 : tallViewport ? 0.86 : 0.77;
    const distance = Math.max(
      width / (2 * tangent * this.camera.aspect * screenFraction),
      height / (2 * tangent * screenFraction),
      0.34,
    );
    // The project content lives on the monitor itself, so center that screen
    // across the immersive stage instead of reserving room for a duplicate
    // side inspector. Portrait layouts keep a little headroom for the controls.
    const target = center.clone();
    if (tallViewport) target.y += height * 0.095;
    else target.y -= 0.12;
    const position = target
      .clone()
      .addScaledVector(normal, distance)
      .add(new T.Vector3(0, 0.03, 0));
    this.targetId = id;
    this.selectExhibit(id);
    this.screenFocused = true;
    this.manual = false;
    // The monitor faces horizontally; the overview orbit limit stopped the
    // camera 5.4° above its surface normal and left the screen visibly offset.
    this.controls.maxPolarAngle = Math.PI * 0.58;
    this.screenTransition = !instant && this.motion;
    this.goal = { center: target, position };
    this.screenMinDistance = Math.max(0.6, distance * 0.72);
    this.screenMaxDistance = Math.max(distance * 1.4, this.controls.maxDistance);
    // OrbitControls clamps the camera-target radius. During the eased flight,
    // the interpolated camera and target can briefly approach more closely
    // than the final screen zoom, leaving the camera stranded off-frame.
    // Temporarily open its radius limits, then restore the deliberate range
    // after the transition snaps to the monitor framing.
    this.controls.minDistance = this.screenTransition ? 0.1 : this.screenMinDistance;
    this.controls.maxDistance = this.screenTransition ? 100 : this.screenMaxDistance;
    if (!this.screenTransition) {
      this.camera.position.copy(position);
      this.controls.target.copy(target);
    }
    this.controls.update();
    return true;
  }
  setLabSnapshot(snapshot) {
    this.labSnapshot = snapshot;
    this.labNetwork?.update(snapshot, this.motion);
    if (this.labNetwork)
      this.labNetwork.group.visible = this.targetId === "lab" && Boolean(snapshot) && !this.screenActive;
  }
  setLabSelection(selection) {
    this.labNetwork?.select(selection);
  }
  zoom(factor) {
    this.manual = true;
    this.onManual?.();
    const v = this.camera.position
      .clone()
      .sub(this.controls.target)
      .multiplyScalar(factor);
    v.clampLength(this.controls.minDistance, this.controls.maxDistance);
    this.camera.position.copy(this.controls.target).add(v);
    this.controls.update();
  }
  update(dt, nav, activeIds, elapsed = dt) {
    const began = performance.now();
    this.currentNavigation = nav;
    this.rover.position.set(nav.pose.x, 0, nav.pose.z);
    this.rover.rotation.y = nav.pose.yaw;
    this.selection.position.set(nav.pose.x, 0.028, nav.pose.z);
    const developerStation = this.stations.get("developer");
    const developerActive = this.motion && this.targetId === "developer" && nav.status === "docked" && !this.screenActive;
    for (const arm of developerStation?.userData.armPivots ?? [])
      arm.pivot.rotation.z = developerActive
        ? Math.sin(performance.now() / 520 + arm.phase) * 0.11
        : 0;
    if (!this.manual && nav.status === "travelling")
      this.goal = this.frameFor(nav.destination, nav.pose);
    if (this.goal && !this.manual && (!this.screenActive || this.screenTransition)) {
      const t = this.motion ? 1 - Math.exp(-dt * 4) : 1;
      this.camera.position.lerp(this.goal.position, t);
      this.controls.target.lerp(this.goal.center, t);
      this.controls.update();
      if (this.screenTransition && this.camera.position.distanceTo(this.goal.position) < 0.025) {
        this.camera.position.copy(this.goal.position);
        this.controls.target.copy(this.goal.center);
        this.screenTransition = false;
        this.controls.minDistance = this.screenMinDistance;
        this.controls.maxDistance = this.screenMaxDistance;
        this.attachPendingScreen();
      }
    }
    for (const p of this.semanticPaths) {
      const active = activeIds.includes(p.edge.id) && !this.screenActive;
      p.line.visible = p.bead.visible = p.pin.visible = active;
      if (active)
        p.bead.position.copy(
          p.curve.getPoint(this.motion ? (performance.now() / 3000) % 1 : 0.5),
        );
    }
    if (this.motion && !this.screenActive) this.exhibit?.mixer?.update(dt);
    this.labNetwork?.animate(performance.now(), this.motion);
    this.renderer.render(this.scene, this.camera);
    this.projectScreen();
    this.projectLabels();
    this.lastRender = performance.now() - began;
    if (elapsed > 0) {
      this.frameTimes.push(elapsed * 1000);
      if (this.frameTimes.length > 600) this.frameTimes.shift();
      // Reduce resolution only after sustained pressure; avoid quality oscillation.
      this.qualityFrames = (this.qualityFrames ?? 0) + 1;
      if (this.qualityFrames % 120 === 0 && this.renderer.getPixelRatio() > 1) {
        const recent = this.frameTimes.slice(-90).sort((a, b) => a - b);
        if (recent[Math.floor(recent.length * 0.9)] > (this.mobile ? 33.3 : 20))
          this.renderer.setPixelRatio(
            Math.max(1, this.renderer.getPixelRatio() - 0.25),
          );
      }
    }
  }
  projectLabels() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight,
      used = [];
    // Place higher projections first so a rear station never borrows a foreground label.
    const anchors = this.data.places.map(place => {
      const box = this.stationBounds.get(place.id);
      const point = box.getCenter(new T.Vector3());
      point.y = box.max.y + 0.24;
      return { place, projection: point.project(this.camera) };
    }).sort((a, b) => b.projection.y - a.projection.y);
    const screens = this.pickPoints();
    for (const { place: p, projection: v } of anchors) {
      const el = this.labels.get(p.id);
      if (
        (this.targetId === "lab" && p.id === "lab") ||
        (this.targetId !== "overview" && p.id !== this.targetId) ||
        Math.abs(v.x) > 1 ||
        Math.abs(v.y) > 1 ||
        v.z >= 1
      ) {
        el.hidden = true;
        continue;
      }
      let x = (v.x * 0.5 + 0.5) * w,
        y = (-v.y * 0.5 + 0.5) * h;
      const size = this.labelSizes.get(el),
        ew = size?.w ?? 152,
        eh = size?.h ?? 48;
      x = T.MathUtils.clamp(x, ew / 2 + 8, w - ew / 2 - 8);
      y = T.MathUtils.clamp(y - eh - 8, 44, h - eh - 12);
      // Try nearby callout positions and reserve the physical monitor centres
      // for ray picking. World labels and geometry must both remain usable.
      const gap = 8, dx = ew * .64 + gap, dy = eh + gap;
      const offsets = [[0,0],[-dx,0],[dx,0],[0,-dy],[-dx,-dy],[dx,-dy],
        [-dx,dy],[dx,dy],[0,dy],[-2*dx,0],[2*dx,0],[0,-2*dy]];
      let placed = false;
      for (const [ox,oy] of offsets) {
        const cx = x + ox, top = y + oy;
        if (cx-ew/2<4 || cx+ew/2>w-4 || top<40 || top+eh>h-4) continue;
        if (used.some(r => Math.abs(cx-r.x)<(ew+r.w)/2+5 && top<r.y+r.h+5 && top+eh>r.y-5)) continue;
        if (screens.some(s => Math.abs(cx-s.x)<ew/2+10 && s.y>top-10 && s.y<top+eh+10)) continue;
        x = cx; y = top; placed = true; break;
      }
      el.hidden = !placed;
      if (!placed) continue;
      const left = `${x.toFixed(1)}px`,
        top = `${y.toFixed(1)}px`;
      if (el.style.left !== left) el.style.left = left;
      if (el.style.top !== top) el.style.top = top;
      used.push({ x, y, w: ew, h: eh });
      el.classList.toggle("hovered", this.hoverId === p.id);
    }
  }
  snapshot() {
    const info = this.renderer.info,
      ts = [...this.frameTimes].sort((a, b) => a - b);
    let textureBytes = this.lightProbe.width * this.lightProbe.height * 8;
    const textures = new Set();
    this.scene.traverse((o) => {
      if (o.material) {
        for (const m of Array.isArray(o.material) ? o.material : [o.material])
          if (m.map) textures.add(m.map);
      }
    });
    for (const t of textures)
      textureBytes +=
        ((t.image?.width ?? 0) * (t.image?.height ?? 0) * 4 * 4) / 3;
    return {
      geometryAudit: this.geometryAudit,
      pixelRatio: this.renderer.getPixelRatio(),
      camera: this.camera.position.toArray(),
      target: this.controls.target.toArray(),
      goal: this.goal
        ? {
            center: this.goal.center.toArray(),
            position: this.goal.position.toArray(),
          }
        : null,
      manualCamera: this.manual,
      cameraError: this.goal
        ? this.camera.position.distanceTo(this.goal.position)
        : 0,
      screenActive: this.screenActive,
      screenFocused: this.screenFocused,
      exhibit: this.exhibit?.group ? { station: this.targetId, model: this.exhibit.model.name || "Exhibit" } : null,
      screenTransition: this.screenTransition,
      labRevision: this.labNetwork?.revision ?? -1,
      labVisible: Boolean(this.labNetwork?.group.visible),
      labUnitCount: this.labNetwork?.units.length ?? 0,
      labConnectionCount: this.labNetwork?.edges.length ?? 0,
      labVisibleConnectionCount: this.labNetwork?.visibleEdgeCount ?? 0,
      labStage: this.labStage,
      labStageFocus: this.mobile && this.targetId === "lab" && this.labStage < 3,
      labSelectedUnit: this.labNetwork?.selectedUnit ?? null,
      labHoveredUnit: this.labNetwork?.hoveredUnit ?? null,
      labPickPoints: this.labPickPoints(),
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      textureBytes:
        Math.ceil(textureBytes) +
        (this.renderer.shadowMap.enabled ? 1024 * 1024 * 8 : 0),
      p95FrameMs: ts[Math.floor(ts.length * 0.95)] ?? 0,
      frameSamples: ts.length,
      lastRenderMs: this.lastRender,
      stations: [...this.stationBounds].map(([id, b]) => ({
        id,
        min: b.min.toArray(),
        max: b.max.toArray(),
      })),
      relationshipPaths: this.semanticPaths.map(({ edge, curve, route, placeId }) => {
        const station = this.stations.get(placeId);
        return {
          id: edge.id,
          route,
          placeId,
          localSamples: Array.from({ length: 17 }, (_, index) => {
            const point = curve.getPoint(index / 16);
            station?.worldToLocal(point);
            return point.toArray();
          }),
        };
      }),
      pickPoints: this.pickPoints(),
      renderer: this.renderer
        .getContext()
        .getParameter(this.renderer.getContext().RENDERER),
    };
  }
  pickPoints() {
    return [...this.stationBounds].map(([id, box]) => {
      const screen = this.stations.get(id)?.userData.screen;
      const point = screen ? screen.getWorldPosition(new T.Vector3()) : box.getCenter(new T.Vector3());
      point.project(this.camera);
      return {
        id,
        x: (point.x * 0.5 + 0.5) * this.host.clientWidth,
        y: (-0.5 * point.y + 0.5) * this.host.clientHeight,
      };
    });
  }
  labPickPoints() {
    if (!this.labNetwork) return [];
    return this.labNetwork.units.map((unit) => {
      const point = new T.Vector3(unit.x, unit.y, unit.z);
      this.stations.get("lab").localToWorld(point);
      point.project(this.camera);
      return {
        id: unit.id,
        x: (point.x * 0.5 + 0.5) * this.host.clientWidth,
        y: (-point.y * 0.5 + 0.5) * this.host.clientHeight,
        depth: point.z,
      };
    });
  }
  dispose() {
    this.exhibit?.clear();
    this.labNetwork?.dispose();
    this.clearScreen();
    this.resizeObserver.disconnect();
    this.labelObserver.disconnect();
    this.abort.abort();
    this.controls.dispose();
    const geometries = new Set(),
      mats = new Set(),
      textures = new Set();
    this.scene.traverse((o) => {
      if (o.geometry) geometries.add(o.geometry);
      if (o.material)
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          mats.add(m);
          if (m.map) textures.add(m.map);
        }
    });
    geometries.forEach((g) => g.dispose());
    textures.forEach((t) => t.dispose());
    mats.forEach((m) => m.dispose());
    this.lightProbe.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.screenLayer?.remove();
  }
}
