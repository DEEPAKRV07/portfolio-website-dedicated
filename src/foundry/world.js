import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { materials, makeRoom, makeStation, makeRover } from "./geometry.js";
import { ROVER_RADIUS } from "./navigation.js";
import { createLabNetwork } from "./lab-geometry.js";

export class WorldRuntime {
  constructor(host, data, { onSelect, onManual, onLabSelect, labels }) {
    this.host = host;
    this.data = data;
    this.labels = labels;
    this.onManual = onManual;
    this.onLabSelect = onLabSelect;
    this.frameTimes = [];
    this.manual = false;
    this.labStage = 0;
    this.motion = true;
    this.mobile = host.clientWidth < 700;
    this.screenActive = false;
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
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.shadowMap.enabled = !this.mobile;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    canvas.tabIndex = 0;
    canvas.setAttribute(
      "aria-label",
      "3D workshop. Select a destination with the buttons. Arrow keys orbit, plus and minus zoom, R resets.",
    );
    host.prepend(canvas);
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0xf2eee6);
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
    const hemi = new T.HemisphereLight(0xffffff, 0x8c93a0, 2.5);
    this.scene.add(hemi);
    const sun = new T.DirectionalLight(0xfff3df, 4.1);
    sun.position.set(-6, 14, 9);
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
    const fill = new T.DirectionalLight(0xd6e1ff, 1.5);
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
    for (const [i, e] of data.relationships.entries()) {
      const p = data.places.find((p) => p.recordId === e.source);
      if (!p) continue;
      const start = new T.Vector3(...p.position).add(new T.Vector3(0, 3.2, 0)),
        end = start
          .clone()
          .add(new T.Vector3(1.7, 0.2 + i * 0.32, -1 + i * 0.4));
      const curve = new T.QuadraticBezierCurve3(
        start,
        start.clone().add(new T.Vector3(0.5, 1, 0)),
        end,
      );
      const line = new T.Mesh(
        new T.TubeGeometry(curve, 24, 0.014, 5, false),
        new T.MeshBasicMaterial({ color: 0xaa5834 }),
      );
      const bead = new T.Mesh(
        new T.BoxGeometry(0.07, 0.07, 0.07),
        new T.MeshBasicMaterial({ color: 0x365bd6 }),
      );
      this.semanticGroup.add(line, bead);
      this.semanticPaths.push({ edge: e, curve, line, bead });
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
      const p = this.raycaster.ray.intersectBox(box, new T.Vector3());
      if (p && p.distanceTo(this.camera.position) < near) {
        near = p.distanceTo(this.camera.position);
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
    if (this.labNetwork)
      this.labNetwork.group.visible = this.targetId === "lab" && Boolean(this.labSnapshot) && !active;
    this.setGestures(this.gestures);
    for (const [id, station] of this.stations)
      if (station.userData.screen)
        station.userData.screen.material.color.set(
          active && id === this.targetId ? 0xb6c8ff : 0xffffff,
        );
  }
  resize() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.mobile = w < 700;
    this.labNetwork?.setMobileStage(this.mobile && this.labStage < 3 ? this.labStage : null);
    this.renderer.shadowMap.enabled = !this.mobile;
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, this.mobile ? 1.25 : 1.5),
    );
    if (!this.manual) this.focus(this.targetId, true);
    else this.controls.update();
  }
  frameFor(id, roverPose) {
    const box = id === "overview"
      ? (this.mobile ? this.contentBounds : this.overviewBounds).clone()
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
      distance =
        Math.max(extentY / fov, extentX / (fov * this.camera.aspect)) * 1.06 +
        depth;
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
  focus(id, instant = false, roverPose) {
    this.targetId = id;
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
    if (!this.manual && nav.status === "travelling")
      this.goal = this.frameFor(nav.destination, nav.pose);
    if (this.goal && !this.manual && !this.screenActive) {
      const t = this.motion ? 1 - Math.exp(-dt * 4) : 1;
      this.camera.position.lerp(this.goal.position, t);
      this.controls.target.lerp(this.goal.center, t);
      this.controls.update();
    }
    for (const p of this.semanticPaths) {
      const active = activeIds.includes(p.edge.id);
      p.line.visible = p.bead.visible = active;
      if (active)
        p.bead.position.copy(
          p.curve.getPoint(this.motion ? (performance.now() / 3000) % 1 : 0.5),
        );
    }
    this.labNetwork?.animate(performance.now(), this.motion);
    this.renderer.render(this.scene, this.camera);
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
    for (const p of this.data.places) {
      const el = this.labels.get(p.id),
        box = this.stationBounds.get(p.id),
        v = box.getCenter(new T.Vector3());
      v.y = box.max.y + 0.3;
      v.project(this.camera);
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
      for (const r of used)
        if (
          Math.abs(x - r.x) < (ew + r.w) / 2 + 6 &&
          Math.abs(y - r.y) < eh + 6
        )
          y = r.y + eh + 8;
      el.hidden = y >= h - eh - 4;
      const left = `${x.toFixed(1)}px`,
        top = `${y.toFixed(1)}px`;
      if (el.style.left !== left) el.style.left = left;
      if (el.style.top !== top) el.style.top = top;
      used.push({ x, y, w: ew });
      el.classList.toggle("hovered", this.hoverId === p.id);
    }
  }
  snapshot() {
    const info = this.renderer.info,
      ts = [...this.frameTimes].sort((a, b) => a - b);
    let textureBytes = 0;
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
      pickPoints: this.pickPoints(),
      renderer: this.renderer
        .getContext()
        .getParameter(this.renderer.getContext().RENDERER),
    };
  }
  pickPoints() {
    return [...this.stationBounds].map(([id, box]) => {
      const point = box.getCenter(new T.Vector3());
      point.y = 0.8;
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
    this.labNetwork?.dispose();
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
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
