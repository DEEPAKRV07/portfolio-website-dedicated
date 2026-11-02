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
function screenTexture(lines, { dark = true } = {}) {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 384;
  const ctx = c.getContext("2d");
  ctx.fillStyle = dark ? "#182238" : "#f2eee6";
  ctx.fillRect(0, 0, c.width, c.height);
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
  const mat = new T.MeshBasicMaterial({ map: texture });
  return mat;
}
export function makeStation(place, mats, record) {
  const a = new Assembly(mats),
    surface = place.style === "copper" ? "copper" : "ceramic",
    root = new T.Group();
  if (place.kind === "workstation") {
    a.box([3.6, 0.18, 1.65], [0, 1.23, 0], surface, 0.06);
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
        "PROJECT / WORKSTATION",
        record?.title ?? place.title,
        "Case study · selected work",
      ]),
    );
    screen.position.set(0, 2.3, -0.095);
    root.add(screen);
    root.userData.screen = screen;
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
    // Structural sockets only; numerical units/connections are intentionally not implemented.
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
          "NEURAL LAB / ARCHITECTURE",
          "A place for computation",
          "Numerical experiment · Phase 2",
        ],
        { dark: false },
      ),
    );
    sign.position.set(0, 1.6, 1.43);
    root.add(sign);
  } else {
    a.box([3.8, 0.18, 1.2], [0, 0.12, 0], "ink", 0.06);
    a.box([3.5, 0.9, 0.26], [0, 0.62, 0.3], "ceramic", 0.06);
    a.box([0.12, 0.9, 0.3], [-1.8, 0.62, 0.3], "copper");
    root.add(a.bake());
    const sign = new T.Mesh(
      new T.PlaneGeometry(3.3, 0.65),
      screenTexture(["DEEPAK R V", "NEURAL FOUNDRY", "AI / ML · Software"], {
        dark: false,
      }),
    );
    sign.position.set(0, 0.65, 0.445);
    root.add(sign);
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
  // Grounded north wall, recessed shelving and overhead structural members.
  a.box([24, 3.8, 0.22], [0, 1.75, -8.8], "ceramic");
  a.box([0.2, 3.8, 13], [-11.8, 1.75, -2.2], "ceramic");
  for (const x of [-10.9, -6, 6, 10.9]) {
    a.box([0.13, 4.5, 0.15], [x, 2.2, -8.5], "ink");
    a.box([0.2, 0.18, 8], [x, 4.4, -4.65], "ceramic");
  }
  a.box([22, 0.15, 0.18], [0, 4.4, -8.5], "ink");
  for (const x of [-7.5, -3.5, 0.5, 4.5, 8.1]) {
    a.box([3.2, 0.12, 0.75], [x, 0.75, -8], "ink");
    for (let i = 0; i < 5; i++)
      a.box(
        [0.3, 0.7, 0.35],
        [x - 1 + i * 0.43, 1.17, -8],
        i % 2 ? "ceramic" : "copper",
        0.01,
      );
  }
  for (const [x, label] of [
    [-5.8, "Experience"],
    [1, "Education"],
    [7.5, "Developer workspace"],
  ]) {
    const sign = new T.Mesh(
      new T.PlaneGeometry(3.4, 1.7),
      screenTexture(
        [
          "PLANNED / LATER PHASE",
          label,
          label === "Developer workspace" ? "Phase 3" : "Phase 4",
        ],
        { dark: false },
      ),
    );
    sign.position.set(x, 2.6, -8.64);
    a.group.add(sign);
  }
  // Grid seams are physical inset floor details, not a decorative neural graph.
  for (let x = -10; x <= 10; x += 2)
    a.box([0.012, 0.003, 17], [x, 0.003, 0], "ceramic", 0);
  for (let z = -8; z <= 8; z += 2)
    a.box([23, 0.003, 0.012], [0, 0.003, z], "ceramic", 0);
  for (const edge of data.walkways) {
    const p = data.waypoints.find((w) => w.id === edge.from),
      q = data.waypoints.find((w) => w.id === edge.to);
    a.tube([p.x, 0.008, p.z], [q.x, 0.008, q.z], 0.018, "copper");
  }
  for (const d of data.docks) {
    const p = data.waypoints.find((w) => w.id === d.waypointId);
    a.box([1.15, 0.02, 1.15], [p.x, -0.009, p.z], "ink", 0.08);
    a.box([0.8, 0.02, 0.8], [p.x, -0.008, p.z], "floor", 0.04);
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
