import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";


export const COLORS = {
  paper: 0xf2eee6,
  ceramic: 0xfcfaf6,
  ink: 0x182238,
  blue: 0x365bd6,
  copper: 0xaa5834,
  slate: 0x788596,
};
export function materials() {
  return {
    ceramic: new T.MeshStandardMaterial({
      color: COLORS.ceramic,
      roughness: 0.62,
      metalness: 0.08,
    }),
    floor: new T.MeshStandardMaterial({ color: 0xe5e0d6, roughness: 0.86 }),
    timber: new T.MeshStandardMaterial({ color: 0x867565, metalness: .48, roughness: .44 }),
    brass: new T.MeshStandardMaterial({ color: 0xc79560, roughness: 0.32, metalness: 0.68 }),
    foliage: new T.MeshStandardMaterial({ color: 0x697447, roughness: 0.93, flatShading: true }),
    canopy: new T.MeshStandardMaterial({ color: 0x939351, roughness: 0.95, flatShading: true }),
    lamp: new T.MeshStandardMaterial({ color: 0xffdda7, emissive: 0xffcb82, emissiveIntensity: 1.1 }),
    ink: new T.MeshStandardMaterial({
      color: COLORS.ink,
      roughness: 0.44,
      metalness: 0.48,
    }),
    blue: new T.MeshStandardMaterial({
      color: COLORS.blue,
      roughness: 0.38,
      metalness: 0.28,
    }),
    copper: new T.MeshStandardMaterial({
      color: COLORS.copper,
      roughness: 0.38,
      metalness: 0.64,
    }),
    glass: new T.MeshStandardMaterial({
      color: 0xaacbd8,
      transparent: true,
      opacity: 0.22,
      roughness: 0.18,
      metalness: 0.12,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    light: new T.MeshStandardMaterial({
      color: 0xeaf1ff,
      emissive: 0xc9d5ff,
      emissiveIntensity: 0.3,
    }),
    rubber: new T.MeshStandardMaterial({ color: 0x344258, roughness: 0.94 }),
  };
}
/** Static assembly is batched by material after modelling, preserving low draw counts. */
export class Assembly {
  constructor(mats) {
    this.mats = mats;
    this.group = new T.Group();
  }
  part(geometry, mat, position = [0, 0, 0], rotation = [0, 0, 0]) {
    const mesh = new T.Mesh(geometry, this.mats[mat]);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.castShadow = mat !== "glass";
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }
  box(size, pos, mat = "ceramic", bevel = 0.04, rot = [0, 0, 0]) {
    return this.part(
      bevel
        ? new RoundedBoxGeometry(
            ...size,
            2,
            Math.min(bevel, ...size.map((s) => s / 4)),
          )
        : new T.BoxGeometry(...size),
      mat,
      pos,
      rot,
    );
  }
  tube(a, b, r = 0.02, mat = "copper") {
    const va = new T.Vector3(...a),
      vb = new T.Vector3(...b),
      mesh = this.part(
        new T.CylinderGeometry(r, r, va.distanceTo(vb), 8),
        mat,
        va.clone().add(vb).multiplyScalar(0.5).toArray(),
      );
    mesh.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      vb.sub(va).normalize(),
    );
    return mesh;
  }
  bake() {
    this.group.updateMatrixWorld(true);
    const batches = new Map();
    for (const mesh of this.group.children) {
      let g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      if (g.index) {
        const indexed = g;
        g = g.toNonIndexed();
        indexed.dispose();
      }
      const key = mesh.material;
      const list = batches.get(key) ?? [];
      list.push(g);
      batches.set(key, list);
    }
    const result = new T.Group();
    for (const [mat, geoms] of batches) {
      const merged = mergeGeometries(geoms);
      const m = new T.Mesh(merged, mat);
      m.castShadow = !mat.transparent;
      m.receiveShadow = true;
      result.add(m);
      geoms.forEach((g) => g.dispose());
    }
    this.group.children.forEach((m) => m.geometry.dispose());
    return result;
  }
}
function screenTexture(lines, { dark = true, aspect = 2 } = {}) {
  const c = document.createElement("canvas");
  c.width = window.innerWidth < 700 ? 512 : 896;
  c.height = Math.round(c.width / aspect);
  const ctx = c.getContext("2d");
  ctx.scale(c.width / 768, c.width / 768);
  ctx.fillStyle = dark ? "#182238" : "#f2eee6";
  ctx.fillRect(0, 0, 768, 768 / aspect);
  ctx.fillStyle = dark ? "#a8bcff" : "#365bd6";
  ctx.fillRect(44, 42, 42, 5);
  lines.forEach((line, i) => {
    ctx.fillStyle =
      i === 1 ? (dark ? "#fcfaf6" : "#182238") : dark ? "#bdc8df" : "#4e596b";
    ctx.font = `${i === 1 ? "500 42" : "21"}px Arial`;
    ctx.fillText(line, 44, 102 + i * 64, 680);
  });
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const mat = new T.MeshBasicMaterial({ map: texture, toneMapped: false });
  return mat;
}
export function makeStation(place, mats, record) {
  const a = new Assembly(mats),
    surface = place.style === "copper" ? "copper" : "ceramic",
    root = new T.Group();
  if (place.kind === "workstation") {
    a.box([3.6, 0.18, 1.65], [0, 1.23, 0], surface, 0.06);
    a.box([3.48, 0.055, 1.58], [0, 1.115, 0], "timber", 0.013);
    for (const x of [-1.35, 1.35]) {
      a.box([0.16, 1.17, 1.3], [x, 0.6, 0], "ink");
      a.box([0.7, 0.06, 1.45], [x, 0.06, 0], "ink");
    }
    a.box([2.5, 1.52, 0.15], [0, 2.3, -0.18], "ink", 0.06);
    a.box([0.16, 0.48, 0.14], [0, 1.55, -0.21], "ink");
    a.box([0.8, 0.045, 0.45], [0, 1.34, -0.12], "ink");
    a.box([1.24, 0.035, 0.4], [0, 1.35, 0.5], "ink", 0.01);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 13; j++)
        a.box(
          [0.065, 0.015, 0.06],
          [-0.53 + j * 0.087, 1.377, 0.37 + i * 0.087],
          "ceramic",
          0,
        );
    a.box([0.18, 0.055, 0.28], [0.96, 1.37, 0.48], "blue");
    a.box([0.55, 0.92, 0.78], [1.3, 0.55, -0.12], "ink");
    for (let i = 0; i < 8; i++)
      a.box([0.31, 0.015, 0.02], [1.3, 0.35 + i * 0.055, 0.28], "copper", 0);
    a.tube([0.1, 1.5, -0.25], [0.8, 0.5, -0.5], 0.025, "rubber");
    root.add(a.bake());
    const screen = new T.Mesh(
      new T.PlaneGeometry(2.32, 1.34),
      screenTexture([
        `${place.category ?? "PROJECT"} / PORTFOLIO STATION`,
        record?.title ?? place.title,
        (record?.tags ?? []).slice(0, 3).join(" · ") || "Case study · selected work",
      ]),
    );
    screen.position.set(0, 2.3, -0.095);
    root.add(screen);
    root.userData.screen = screen;
    root.userData.setRecord = (nextRecord) => {
      const nextMaterial = screenTexture([
        `${place.category ?? "PROJECT"} / PORTFOLIO STATION`,
        nextRecord?.title ?? place.title,
        (nextRecord?.tags ?? []).slice(0, 3).join(" · ") || "Case study · selected work",
      ]);
      screen.material.map?.dispose();
      screen.material.dispose();
      screen.material = nextMaterial;
    };
  } else if (place.kind === "developer") {
    a.box([4.55, 0.18, 1.8], [0, 1.08, 0], "ink", 0.08);
    a.box([4.3, 0.1, 1.62], [0, 1.2, 0], "ceramic", 0.045);
    a.box([4.25, 0.05, 0.08], [0, 1.27, 0.78], "copper", 0.015);
    const screens = [];
    const armPivots = [];
    for (const x of [-1.38, 0, 1.38]) {
      a.box([0.95, 0.76, 0.12], [x, 2.0, -0.72], "ink", 0.055);
      a.box([0.82, 0.62, 0.018], [x, 2.0, -0.647], "blue", 0.012);
      a.box([0.9, 0.045, 0.68], [x, 0.76, 1.06], "ink", 0.08);
      for (const dx of [-0.32, 0.32])
        a.tube([x + dx, 0.75, 1.06], [x + dx, 0.08, 1.06], 0.025, "ink");
      a.part(new T.CapsuleGeometry(0.19, 0.42, 4, 10), "ceramic", [x, 1.48, 1.08]);
      a.part(new T.SphereGeometry(0.17, 16, 12), "ceramic", [x, 1.95, 1.08]);
      for (const side of [-1, 1]) {
        const pivot = new T.Group();
        pivot.position.set(x + side * 0.16, 1.62, 1.0);
        const arm = new T.Mesh(
          new T.CapsuleGeometry(0.055, 0.24, 3, 8),
          mats.ceramic,
        );
        arm.position.set(side * 0.07, -0.13, -0.11);
        arm.rotation.set(0.62, 0, side * -0.42);
        arm.castShadow = true;
        pivot.add(arm);
        root.add(pivot);
        armPivots.push({ pivot, phase: (x + side) * 0.7 });
      }
      const lines = x < 0
        ? ["SIMULATED WORKFLOW", "Select a scenario", "Pause · reset · step"]
        : x > 0
          ? ["PROJECT CONTEXT", "Documented facts", "No invented results"]
          : ["DEVELOPER BENCH", "Inspect · diagnose", "No live code execution"];
      const display = new T.Mesh(
        new T.PlaneGeometry(0.82, 0.62),
        screenTexture(lines),
      );
      display.position.set(x, 2.0, -0.632);
      root.add(display);
      screens.push(display);
    }
    root.add(a.bake());
    root.userData.screen = screens[1];
    root.userData.screens = screens;
    root.userData.armPivots = armPivots;
  } else if (place.kind === "archive") {
    for (const x of [-1.6, 1.6]) {
      a.box([0.28, 0.7, 1.13], [x, 0.35, 0], "timber", 0.045);
      a.box([0.38, 0.055, 1.22], [x, 0.035, 0], "brass", 0.014);
    }
    a.box([4.2, 0.14, 1.45], [0, 0.78, 0], "ink", 0.08);
    a.box([4.05, 0.075, 1.3], [0, 0.89, 0], "ceramic", 0.04);
    a.box([3.92, 0.045, 0.07], [0, 0.96, 0.63], "copper");
    for (let i = 0; i < Math.min(6, place.recordIds?.length ?? 0); i++) {
      const x = -1.45 + i * 0.58,
        height = 0.34 + (i % 3) * 0.1;
      a.box([0.31, height, 0.24], [x, 1.0 + height / 2, 0.08], i % 3 ? "blue" : "copper", 0.025);
      a.box([0.23, 0.03, 0.02], [x, 1.0 + height * 0.56, 0.21], "ceramic", 0);
    }
    for (const x of [-1.95, 1.95])
      a.box([0.06, 0.98, 0.08], [x, 1.36, -0.37], "ink", 0.025);
    a.box([4.0, 0.08, 0.08], [0, 1.82, -0.37], "ink", 0.025);
    a.box([3.2, 1.67, 0.16], [0, 2.09, -0.33], "ink", 0.055);
    root.add(a.bake());
    const sign = new T.Mesh(
      new T.PlaneGeometry(3.04, 1.51),
      screenTexture(
        [
          `PORTFOLIO ARCHIVE / ${place.title.toUpperCase()}`,
          record?.title ?? place.title,
          `${place.recordIds?.length ?? 0} published record${place.recordIds?.length === 1 ? "" : "s"}`,
        ],
        { dark: true },
      ),
    );
    sign.position.set(0, 2.09, -0.243);
    root.add(sign);
    root.userData.screen = sign;
  } else if (place.kind === "arrival") {
    a.box([3.8, 0.18, 1.2], [0, 0.12, 0], "ink", 0.06);
    a.box([3.5, 0.9, 0.26], [0, 0.62, 0.3], "ceramic", 0.06);
    a.box([0.12, 0.9, 0.3], [-1.8, 0.62, 0.3], "copper");
    a.box([3.48, 2.05, 0.14], [0, 2, 0.36], "ink", 0.045);
    a.box([2.95, 0.12, 0.34], [0, 1.02, 0.27], "timber");
    root.add(a.bake());
    const screen = new T.Mesh(
      new T.PlaneGeometry(3.3, 1.9),
      screenTexture([record?.title || "Deepak R V", record?.subtitle || "AI / ML Engineer", "Professional profile"], {
        dark: false,
        aspect: 3.3 / 1.9,
      }),
    );
    screen.position.set(0, 2.0, 0.445);
    root.add(screen);
    root.userData.screen = screen;
    root.userData.setRecord = (nextRecord) => {
      const nextMaterial = screenTexture([
        nextRecord?.title ?? "DEEPAK R V",
        nextRecord?.subtitle ?? "AI / ML Engineer",
        (nextRecord?.tags ?? []).slice(0, 3).join(" · ") || nextRecord?.summary || "AI / ML · Software",
      ], { dark: false });
      screen.material.map?.dispose();
      screen.material.dispose();
      screen.material = nextMaterial;
    };
  } else {
    a.box([3.8, 0.18, 1.2], [0, 0.12, 0], "ink", 0.06);
    a.box([3.5, 0.9, 0.26], [0, 0.62, 0.3], "ceramic", 0.06);
    a.box([0.12, 0.9, 0.3], [-1.8, 0.62, 0.3], "copper");
    root.add(a.bake());
  }
  root.position.set(...place.position);
  root.rotation.y = place.yaw;
  root.updateMatrixWorld(true);
  root.userData.placeId = place.id;
  return root;
}
export function makeRoom(mats, data) {
  const a = new Assembly(mats);
  // Lightweight floor remains navigable while the authored carrier is fetched.
  const floor = new T.Mesh(new T.BoxGeometry(25.5, .28, 19.1), mats.slate ?? mats.ink);
  floor.position.y = -.17;
  for (const place of data.places) {
    const [x0,x1,z0,z1] = place.bounds;
    const x=(x0+x1)/2, z=(z0+z1)/2, w=x1-x0+.30, d=z1-z0+.30;
    a.box([w,.12,d],[x,.04,z],"ink",.05);
    a.box([w-.05,.026,d-.05],[x,.11,z],"brass",.02);
    a.box([w-.11,.028,d-.11],[x,.135,z],"ceramic",.02);
    for(let i=0;i<7;i++) for(const side of [-1,1])
      a.box([.105,.044,.18],[x+w*(i-3)/8,.035,z+side*d*.5],"brass",0);
  }
  for (const edge of data.walkways) {
    if (edge.enabled === false) continue;
    const p = data.waypoints.find((w) => w.id === edge.from),
      q = data.waypoints.find((w) => w.id === edge.to);
    a.tube([p.x, 0.008, p.z], [q.x, 0.008, q.z], 0.018, "copper");
  }
  for (const d of data.docks) {
    const p = data.waypoints.find((w) => w.id === d.waypointId);
    a.box([1.15, 0.02, 1.15], [p.x, 0.003, p.z], "ink", 0.08);
    a.box([0.8, 0.02, 0.8], [p.x, 0.006, p.z], "floor", 0.04);
  }
  const room = a.bake();
  room.add(floor);
  room.userData.fallbackFloor = floor;
  return room;
}
export function makeRover(mats) {
  const a = new Assembly(mats);
  a.box([.70,.16,.66],[0,.27,0],"ink",.05);
  a.box([.65,.045,.62],[0,.38,0],"copper",.02);
  a.box([.38,.055,.36],[0,.43,0],"blue",.035);
  const chassis = a.bake();
  // Keep the procedural fallback's wheel/contact plane at the navigation floor.
  // The imported rover is attached to a separate parent and keeps its own origin.
  chassis.position.y -= 0.19;
  const root = new T.Group();
  root.add(chassis);
  root.name = "processor-probe";
  return root;
}
