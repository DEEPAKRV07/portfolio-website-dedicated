import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { XOR_CONNECTIONS, XOR_TOPOLOGY, XOR_UNITS } from "./xor-model.js";

const LAYER_X = [-2.5, -0.85, 0.8, 2.45];
const LAYER_Y = [
  [1.5, 2.6],
  [1.03, 1.7, 2.37, 3.04],
  [1.03, 1.7, 2.37, 3.04],
  [2.04],
];
const LAYER_NODES = XOR_TOPOLOGY.map((count, layer) => {
  const start = XOR_UNITS.find((unit) => unit.layer === layer).id;
  return Array.from({ length: count }, (_, index) => start + index);
});
const NODE_POSITIONS = XOR_UNITS.map((unit) => ({
  ...unit,
  x: LAYER_X[unit.layer],
  y: LAYER_Y[unit.layer][unit.index],
  z: 1.4,
}));
const EDGE_DEFINITIONS = XOR_CONNECTIONS.map((edge) => ({
  ...edge,
  from: LAYER_NODES[edge.layer][edge.source],
  to: LAYER_NODES[edge.layer + 1][edge.target],
}));

const SEGMENTS = 12;
const VERTICES_PER_EDGE = SEGMENTS * 6;
const colorForSignal = (value, strength) => {
  const base = value < 0 ? new T.Color(0xaa5834) : new T.Color(0x365bd6);
  return base.lerp(new T.Color(value < 0 ? 0xf4d6c4 : 0xdbe4ff), 0.12 + 0.12 * (1 - strength));
};

function curveFor(edge, positions) {
  const start = positions[edge.from], end = positions[edge.to];
  const dx = end.x - start.x, dy = end.y - start.y;
  const offset = ((edge.source + edge.target) % 2 ? 1 : -1) * Math.min(0.16, Math.abs(dy) * 0.05);
  const edgeZ = 1.505 + edge.layer * 0.002;
  const sourceRadius = 0.32 * (start.layer === 0 ? 0.92 : 1);
  const targetRadius = 0.32 * (end.layer === 3 ? 1.16 : 1);
  const a = new T.Vector3(start.x + Math.sign(dx) * sourceRadius, start.y, edgeZ);
  const b = new T.Vector3(end.x - Math.sign(dx) * targetRadius, end.y, edgeZ);
  const c = new T.Vector3((a.x + b.x) / 2, (a.y + b.y) / 2 + offset, edgeZ);
  return new T.QuadraticBezierCurve3(a, c, b);
}

export function createLabNetwork(station) {
  const group = new T.Group();
  group.name = "xor-neural-topology-2-4-4-1";
  group.visible = false;
  const geometry = new T.BufferGeometry();
  const maxVertices = EDGE_DEFINITIONS.length * VERTICES_PER_EDGE;
  const positions = new Float32Array(maxVertices * 3);
  const colors = new Float32Array(maxVertices * 3);
  geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  geometry.setDrawRange(0, 0);
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    toneMapped: false,
  });
  const wires = new T.Mesh(geometry, material);
  wires.name = "28-computed-signed-weight-connections";
  wires.renderOrder = 2;
  group.add(wires);

  const shellGeometry = new RoundedBoxGeometry(0.74, 0.56, 0.23, 3, 0.07);
  const shellMaterial = new T.MeshStandardMaterial({
    color: 0x182238,
    roughness: 0.38,
    metalness: 0.48,
  });
  const shells = new T.InstancedMesh(shellGeometry, shellMaterial, NODE_POSITIONS.length);
  shells.name = "11-ink-neuron-housings";
  shells.castShadow = true;
  shells.receiveShadow = true;
  group.add(shells);

  const bodyGeometry = new RoundedBoxGeometry(0.64, 0.46, 0.18, 3, 0.06);
  const bodyMaterial = new T.MeshStandardMaterial({
    color: 0xfcfaf6,
    roughness: 0.48,
    metalness: 0.14,
  });
  const bodies = new T.InstancedMesh(bodyGeometry, bodyMaterial, NODE_POSITIONS.length);
  bodies.name = "11-layered-ceramic-neurons";
  bodies.castShadow = true;
  bodies.receiveShadow = true;
  group.add(bodies);

  const coreGeometry = new T.CylinderGeometry(0.12, 0.12, 0.052, 32, 1, false);
  const coreMaterial = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.14,
    emissive: 0x365bd6,
    emissiveIntensity: 0.22,
  });
  const cores = new T.InstancedMesh(coreGeometry, coreMaterial, NODE_POSITIONS.length);
  cores.name = "computed-neuron-activations";
  cores.castShadow = true;
  group.add(cores);

  const ringGeometry = new T.RingGeometry(0.18, 0.22, 32);
  const ringMaterial = new T.MeshBasicMaterial({
    color: 0xffffff,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const rings = new T.InstancedMesh(ringGeometry, ringMaterial, NODE_POSITIONS.length);
  rings.name = "selected-neuron-indicators";
  rings.renderOrder = 3;
  group.add(rings);

  const pulseGeometry = new T.SphereGeometry(0.045, 12, 8);
  const pulseMaterial = new T.MeshBasicMaterial({ color: 0xffffff });
  const pulses = new T.InstancedMesh(pulseGeometry, pulseMaterial, EDGE_DEFINITIONS.length);
  pulses.name = "computed-forward-backward-pulses";
  pulses.visible = false;
  pulses.renderOrder = 4;
  group.add(pulses);

  const temp = new T.Object3D();
  const unitMap = NODE_POSITIONS;
  let mobileStage = null;
  const unitInMobileView = (id) =>
    mobileStage === null ||
    NODE_POSITIONS[id].layer === mobileStage ||
    NODE_POSITIONS[id].layer === mobileStage + 1;
  function syncStaticUnitInstances() {
    NODE_POSITIONS.forEach((position, id) => {
      const visible = unitInMobileView(id);
    const unitScale = position.layer === 0 ? 0.92 : position.layer === 3 ? 1.16 : 1;
    temp.position.set(position.x, position.y, position.z - 0.035);
      temp.scale.setScalar(visible ? unitScale : 0);
    temp.rotation.set(0, 0, 0);
    temp.updateMatrix();
    shells.setMatrixAt(id, temp.matrix);
    temp.position.set(position.x, position.y, position.z);
      temp.scale.setScalar(visible ? unitScale : 0);
    temp.rotation.set(0, 0, 0);
    temp.updateMatrix();
    bodies.setMatrixAt(id, temp.matrix);
    temp.position.z += 0.105;
    temp.rotation.x = Math.PI / 2;
      temp.scale.setScalar(visible ? 0.55 : 0);
    temp.updateMatrix();
    cores.setMatrixAt(id, temp.matrix);
    temp.position.z += 0.035;
    temp.rotation.set(0, 0, 0);
      temp.scale.setScalar(visible ? 0.72 : 0);
    temp.updateMatrix();
    rings.setMatrixAt(id, temp.matrix);
    });
  }
  syncStaticUnitInstances();
  bodies.instanceMatrix.needsUpdate = true;
  shells.instanceMatrix.needsUpdate = true;
  cores.instanceMatrix.needsUpdate = true;
  rings.instanceMatrix.needsUpdate = true;

  const hitTargets = [bodies];
  bodies.userData.labUnitHitTarget = true;
  bodies.userData.labUnitByInstance = NODE_POSITIONS.map((p) => p.id);

  let snapshot = null;
  let inspector = { unitId: 0, edgeId: "" };
  let hoveredUnit = null;
  let playbackStarted = performance.now();
  let motionEnabled = true;
  let disposed = false;

  function edgeGradient(edge, s) {
    const y = s?.trace?.activations?.[edge.layer]?.[edge.source] ?? 0;
    const delta = s?.sampleGradients?.deltas?.[edge.layer]?.[edge.target] ?? 0;
    const weight = s?.weights?.[edge.layer]?.[edge.target]?.[edge.source] ?? 0;
    if (s?.playback === "backward" || s?.backwardProgress)
      return weight * delta;
    return weight * y;
  }

  function rebuildWires() {
    if (!snapshot) return;
    const attrPos = geometry.attributes.position;
    const attrColor = geometry.attributes.color;
    const selected = inspector.edgeId;
    const vector = (t, curve) => curve.getPoint(t);
    const writeVertex = (offset, v, c) => {
      attrPos.setXYZ(offset, v.x, v.y, v.z);
      attrColor.setXYZ(offset, c.r, c.g, c.b);
    };
    let vertex = 0;
    for (const edge of EDGE_DEFINITIONS) {
      if (mobileStage !== null && edge.layer !== mobileStage) continue;
      const curve = curveFor(edge, unitMap);
      const signal = edgeGradient(edge, snapshot);
      const strength = Math.min(1, Math.abs(signal) * 2);
      const color = colorForSignal(
        snapshot.weights[edge.layer][edge.target][edge.source],
        strength,
      );
      const isSelected = selected === edge.id;
      const width = (0.018 + strength * 0.018) * (isSelected ? 1.8 : 1);
      const sign = snapshot.weights[edge.layer][edge.target][edge.source];
      for (let segment = 0; segment < SEGMENTS; segment++) {
        const dashedOut = sign < 0 && segment % 2 === 1;
        if (dashedOut) continue;
        const a = vector(segment / SEGMENTS, curve);
        const b = vector((segment + 1) / SEGMENTS, curve);
        const dx = b.x - a.x, dy = b.y - a.y;
        const length = Math.hypot(dx, dy) || 1;
        const ox = (-dy / length) * width, oy = (dx / length) * width;
        const a1 = new T.Vector3(a.x + ox, a.y + oy, a.z),
          a2 = new T.Vector3(a.x - ox, a.y - oy, a.z),
          b1 = new T.Vector3(b.x + ox, b.y + oy, b.z),
          b2 = new T.Vector3(b.x - ox, b.y - oy, b.z);
        writeVertex(vertex++, a1, color);
        writeVertex(vertex++, a2, color);
        writeVertex(vertex++, b1, color);
        writeVertex(vertex++, a2, color);
        writeVertex(vertex++, b2, color);
        writeVertex(vertex++, b1, color);
      }
    }
    attrPos.needsUpdate = true;
    attrColor.needsUpdate = true;
    geometry.setDrawRange(0, vertex);
    geometry.computeBoundingSphere();
  }

  function update(snapshotValue, motion = true) {
    if (disposed) return;
    motionEnabled = motion;
    snapshot = snapshotValue;
    if (!snapshot) {
      group.visible = false;
      return;
    }
    if (snapshot.playback) playbackStarted = performance.now();
    rebuildWires();
    const activation = snapshot.trace.activations;
    for (let id = 0; id < NODE_POSITIONS.length; id++) {
      if (!unitInMobileView(id)) {
        temp.position.set(NODE_POSITIONS[id].x, NODE_POSITIONS[id].y, NODE_POSITIONS[id].z);
        temp.scale.setScalar(0);
        temp.updateMatrix();
        cores.setMatrixAt(id, temp.matrix);
        rings.setMatrixAt(id, temp.matrix);
        continue;
      }
      const layer = LAYER_NODES.findIndex((nodes) => nodes.includes(id));
      const index = LAYER_NODES[layer].indexOf(id);
      const value = activation[layer]?.[index] ?? 0;
      let strength = Math.min(1, Math.abs(value));
      const reversing = snapshot.playback === "backward" || snapshot.backwardProgress > 0;
      const visibleActivation = reversing
        ? layer === 3 || snapshot.backwardProgress >= 3 - layer
        : layer === 0 || snapshot.forwardProgress >= layer;
      if (!visibleActivation && layer > 0) strength *= 0.14;
      const signColor = value < 0 && layer > 0 ? 0xaa5834 : 0x365bd6;
      cores.setColorAt(id, new T.Color(signColor).lerp(new T.Color(0xe1e3e5), 1 - strength));
      temp.position.set(NODE_POSITIONS[id].x, NODE_POSITIONS[id].y, NODE_POSITIONS[id].z + 0.105);
      temp.rotation.set(Math.PI / 2, 0, 0);
      temp.scale.setScalar(0.48 + strength * 0.52);
      temp.updateMatrix();
      cores.setMatrixAt(id, temp.matrix);
      const selected = inspector.unitId === id;
      const hovered = hoveredUnit === id && !selected;
      rings.setColorAt(id, new T.Color(selected ? 0x365bd6 : hovered ? 0xaa5834 : layer === 0 ? 0xaa5834 : 0xc8c5bf));
      temp.position.set(NODE_POSITIONS[id].x, NODE_POSITIONS[id].y, NODE_POSITIONS[id].z + 0.105);
      temp.rotation.set(0, 0, 0);
      temp.scale.setScalar(selected ? 0.92 : hovered ? 0.84 : 0.72);
      temp.updateMatrix();
      rings.setMatrixAt(id, temp.matrix);
    }
    cores.instanceColor.needsUpdate = true;
    cores.instanceMatrix.needsUpdate = true;
    rings.instanceColor.needsUpdate = true;
    rings.instanceMatrix.needsUpdate = true;
    pulses.visible = Boolean(snapshot.playback && motion);
    animate(performance.now(), motion);
  }

  function animate(now, motion) {
    if (!snapshot || disposed || !motion) {
      pulses.visible = false;
      return;
    }
    const direction = snapshot.playback;
    if (!direction) {
      pulses.visible = false;
      return;
    }
    pulses.visible = true;
    const stepProgress = Math.min(1, (now - playbackStarted) / 360);
    const layer = direction === "forward"
      ? Math.min(2, Math.max(0, snapshot.forwardProgress))
      : Math.max(0, 2 - snapshot.backwardProgress);
    for (let i = 0; i < EDGE_DEFINITIONS.length; i++) {
      const edge = EDGE_DEFINITIONS[i];
      if (
        edge.layer !== layer ||
        (mobileStage !== null && edge.layer !== mobileStage)
      ) {
        temp.position.set(0, -100, 0);
        temp.scale.setScalar(0);
      } else {
        const curve = curveFor(edge, unitMap);
        const t = direction === "forward" ? stepProgress : 1 - stepProgress;
        temp.position.copy(curve.getPoint(t));
        const signal = edgeGradient(edge, snapshot);
        pulses.setColorAt(i, colorForSignal(signal, Math.min(1, Math.abs(signal) * 2)));
        temp.scale.setScalar(0.72 + Math.min(1, Math.abs(signal)) * 0.45);
      }
      temp.updateMatrix();
      pulses.setMatrixAt(i, temp.matrix);
    }
    if (pulses.instanceColor) pulses.instanceColor.needsUpdate = true;
    pulses.instanceMatrix.needsUpdate = true;
  }

  function select({ unitId, edgeId } = {}) {
    inspector = {
      unitId: Number.isInteger(unitId) && unitId >= 0 && unitId < NODE_POSITIONS.length
        ? unitId
        : inspector.unitId,
      edgeId: EDGE_DEFINITIONS.some((edge) => edge.id === edgeId) ? edgeId : "",
    };
    if (snapshot) update(snapshot);
  }

  function hover(unitId) {
    hoveredUnit = Number.isInteger(unitId) && unitId >= 0 && unitId < NODE_POSITIONS.length
      ? unitId
      : null;
    if (snapshot) update(snapshot);
  }

  function setMobileStage(stage) {
    mobileStage = Number.isInteger(stage) && stage >= 0 && stage <= 2
      ? stage
      : null;
    syncStaticUnitInstances();
    if (snapshot) update(snapshot, motionEnabled);
  }

  station.add(group);
  return {
    group,
    hitTargets,
    units: NODE_POSITIONS,
    layers: LAYER_NODES,
    edges: EDGE_DEFINITIONS,
    update,
    animate,
    select,
    hover,
    setMobileStage,
    get selectedUnit() {
      return inspector.unitId;
    },
    get hoveredUnit() {
      return hoveredUnit;
    },
    get revision() {
      return snapshot?.parameterRevision ?? -1;
    },
    get visibleEdgeCount() {
      return mobileStage === null
        ? EDGE_DEFINITIONS.length
        : EDGE_DEFINITIONS.filter((edge) => edge.layer === mobileStage).length;
    },
    isUnitVisible(id) {
      return Number.isInteger(id) && id >= 0 && id < NODE_POSITIONS.length && unitInMobileView(id);
    },
    get snapshot() {
      return snapshot;
    },
    dispose() {
      disposed = true;
      group.removeFromParent();
      for (const mesh of [wires, shells, bodies, cores, rings, pulses]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      shellGeometry.dispose();
      shellMaterial.dispose();
      bodyGeometry.dispose();
      bodyMaterial.dispose();
      coreGeometry.dispose();
      coreMaterial.dispose();
      ringGeometry.dispose();
      ringMaterial.dispose();
      pulseGeometry.dispose();
      pulseMaterial.dispose();
    },
  };
}
