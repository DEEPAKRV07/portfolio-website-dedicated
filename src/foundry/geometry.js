import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { limestone, oak, cutStone } from "./finishes.js";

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
    masonry: cutStone(),
    paving: new T.MeshStandardMaterial({ map: limestone(), roughness: 0.65 }),
    timber: new T.MeshStandardMaterial({ map: oak(), roughness: 0.58 }),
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
  } else if (place.kind === "lab") {
    a.box([6.5, 0.35, 2.8], [0, 0.6, 0], "ceramic", 0.12);
    for (const x of [-2.6, 2.6]) a.box([0.18, 0.6, 2.3], [x, 0.29, 0], "ink");
    for (let l = 0; l < 4; l++) {
      const x = -2.5 + l * 1.65;
      a.box([0.08, 2.5, 2.25], [x, 2.04, 0], "glass", 0);
      a.box([0.13, 0.09, 2.3], [x, 3.3, 0], "ink");
      for (const z of [-1.12, 1.12])
        a.box([0.14, 2.55, 0.1], [x, 2.02, z], "ink");
      a.box([0.18, 0.07, 2.4], [x, 0.82, 0], "copper");
    }
    // The reusable computational graph is mounted over these sockets at runtime.
    for (let i = 0; i < 12; i++)
      a.box(
        [0.26, 0.015, 0.1],
        [-2.7 + i * 0.49, 0.79, 1.05],
        i % 3 ? "ink" : "copper",
        0.005,
      );
    root.add(a.bake());
    const sign = new T.Mesh(
      new T.PlaneGeometry(2.8, 1.4),
      screenTexture(
        [
          "XOR EXPERIMENT / 2-4-4-1",
          "37 trainable parameters",
          "Worker computation · optional training",
        ],
        { dark: false },
      ),
    );
    sign.position.set(0, 1.6, 1.43);
    root.add(sign);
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
  a.box([24, 0.3, 18], [0, -0.15, 0], "floor", 0.1);
  a.box([24, 0.12, 18], [0, -0.42, 0], "ink", 0.04);
  a.part(new T.PlaneGeometry(23.93, 17.93), "paving", [0, 0.004, 0], [-Math.PI / 2, 0, 0]);
  // A rear clerestory and west colonnade admit daylight into the open aisle.
  // A deep lintel, soffit and stone piers give the library a shaded interior.
  a.box([24, 0.66, 2.25], [0, 4.68, -8.8], "masonry", 0.035);
  a.box([24.2, 0.08, 2.34], [0, 4.35, -8.8], "timber", 0.012);
  for (const x of [-11.76, -6.05, 5.25, 11.76]) {
    a.box([0.42, 4.33, 0.62], [x, 2.16, -8.73], "masonry", 0.02);
  }
  a.box([24, 1.02, 0.34], [0, 0.47, -8.78], "floor");
  a.box([24, 0.13, 0.58], [0, 1, -8.7], "timber");
  for (let bay = 0; bay < 8; bay++) {
    const x = -10.5 + bay * 3;
    const solid = bay === 1 || bay === 6;
    a.box([2.91, 3.06, 0.16], [x, 2.58, -8.8], solid ? "timber" : "glass", 0);
    a.box([0.085, 3.32, 0.24], [x - 1.48, 2.65, -8.7], "ink", 0);
    if (!solid) a.box([2.92, 0.055, 0.22], [x, 3.47, -8.69], "brass", 0);
  }
  a.box([24, 0.36, 0.57], [0, 4.23, -8.63], "timber");
  a.box([23.65, 0.035, 0.065], [0, 4.06, -8.36], "lamp", 0);
  a.box([0.32, 1.02, 13], [-11.76, 0.48, -2.25], "floor");
  // Raised library behind the glazing; recessed shelves give the north
  // elevation real thickness and cast shadows inside each opening.
  a.box([10.6, 4.94, 0.45], [-0.6, 2.48, -9.23], "timber", 0.08);
  a.box([11.4, 0.3, 2.0], [-0.6, 4.98, -8.83], "floor", 0.06);
  a.box([10.8, 0.04, 0.08], [-0.6, 4.8, -7.92], "lamp", 0);
  for (let bay = 0; bay < 4; bay++) {
    const x = -4.65 + 2.7 * bay;
    a.box([2.42, 3.0, 0.08], [x, 2.66, -8.95], "rubber", 0);
    for (let row = 0; row < 3; row++) {
      const y = 1.18 + 0.9 * row;
      a.box([2.42, 0.1, 0.58], [x, y, -8.65], "timber", 0.015);
      a.box([2.27, 0.03, 0.03], [x, y - 0.06, -8.4], "lamp", 0);
      for (let book = 0; book < 6; book++) {
        const height = 0.34 + 0.08 * ((book * 7 + row + bay) % 5);
        a.box([0.14 + 0.025 * (book % 3), height, 0.32], [x - 0.93 + book * 0.23, y + 0.05 + height / 2, -8.55],
          ["ink", "floor", "copper", "ceramic", "rubber"][(book + bay + row) % 5], 0);
      }
    }
  }
  for (const z of [-8.3, -5.25, -2.2, 0.85, 3.9]) {
    a.box([0.36, 4.35, 0.38], [-11.72, 2.16, z], "timber", 0.025);
    a.box([2.3, 0.19, 0.26], [-10.74, 4.23, z], "timber", 0.025);
  }
  for (let i = 0; i < 9; i++)
    a.box([0.12, 0.12, 12.65], [-11.82 + i * 0.27, 4.38, -2.2], "timber", 0);
  for (const [x, z, scale] of [[-10.8, -6.7, 1], [-10.7, 2.8, 0.83], [9.1, -8.5, 0.67]]) {
    a.part(new T.CylinderGeometry(0.48 * scale, 0.36 * scale, 0.74 * scale, 18), "floor", [x, 0.37 * scale, z]);
    a.tube([x, 0.6 * scale, z], [x, 2.02 * scale, z], 0.066 * scale, "timber");
    for (let j = 0; j < 11; j++) {
      const angle = j * 2.4, spread = (0.28 + (j % 4) * 0.13) * scale;
      const tip = [x + Math.cos(angle) * spread, (2.05 + (j % 5) * 0.24) * scale, z + Math.sin(angle) * spread];
      a.tube([x, (1.28 + j % 3 * 0.19) * scale, z], tip, 0.027 * scale, "timber");
      for (let spray = 0; spray < 5; spray++) {
        const phi = angle + spray * 1.26;
        const end = [tip[0] + Math.cos(phi) * 0.38 * scale, tip[1] + (0.12 + spray * 0.045) * scale, tip[2] + Math.sin(phi) * 0.38 * scale];
        a.tube(tip, end, 0.009 * scale, "timber");
        for (let k = 1; k <= 7; k++) {
          const t = k / 8, side = (k % 2 ? 1 : -1) * 0.085 * scale;
          const leaf = new T.OctahedronGeometry(0.12 * scale);
          leaf.scale(1.15, 0.19, 0.5);
          a.part(leaf, (j + k) % 3 ? "foliage" : "canopy",
            [tip[0] * (1-t) + end[0] * t - Math.sin(phi) * side, tip[1] * (1-t) + end[1] * t, tip[2] * (1-t) + end[2] * t + Math.cos(phi) * side],
            [k * 0.25, -phi + side * 7, 0.26]);
        }
      }
    }
  }
  for (const [x, label, detail] of [
    [-7.5, "PROJECT WORKSHOP", "Published projects · live case studies"],
    [7.5, "OPTIONAL NEURAL LAB", "XOR experiment · 2–4–4–1 topology"],
  ]) {
    const sign = new T.Mesh(
      new T.PlaneGeometry(3.4, 1.7),
      screenTexture(
        [
          data.profile?.title || "Deepak R V",
          label,
          detail,
        ],
        { dark: false },
      ),
    );
    sign.position.set(x, 2.6, -8.65);
    a.group.add(sign);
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
  return a.bake();
}
export function makeRover(mats) {
  const a = new Assembly(mats);
  a.box([0.65, 0.18, 0.76], [0, 0.24, 0], "ink", 0.07);
  a.box([0.55, 0.2, 0.62], [0, 0.42, 0], "ceramic", 0.08);
  a.box([0.42, 0.025, 0.42], [0, 0.535, -0.02], "copper", 0.02);
  a.box([0.09, 0.34, 0.1], [0, 0.68, -0.16], "ink", 0.02);
  a.box([0.3, 0.16, 0.2], [0, 0.87, -0.12], "ink", 0.04);
  a.box([0.22, 0.06, 0.012], [0, 0.89, -0.015], "blue", 0.008);
  for (const x of [-0.32, 0.32])
    for (const z of [-0.24, 0.24])
      a.part(
        new T.CylinderGeometry(0.16, 0.16, 0.1, 16),
        "rubber",
        [x, 0.16, z],
        [0, 0, Math.PI / 2],
      );
  for (const x of [-0.15, 0, 0.15])
    a.box([0.06, 0.014, 0.03], [x, 0.42, 0.32], "light", 0);
  const root = a.bake();
  root.name = "data-rover";
  return root;
}
