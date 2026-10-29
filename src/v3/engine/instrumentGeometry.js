import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Shared machined housing: the outer conductor is also the connection surface.
// Recessed layers protect the authored nucleus; details encode section roles.
export function buildInstrumentNode(factory, group, materials, node, rotors, record = {}) {
  materials = {...materials, metal: factory.material('instrument-metal', node.appearance.color, node.appearance.material)};
  const core = node.appearance.geometry === 'neural-core';
  const leaf = node.appearance.geometry === 'neural-chip';
  const cluster = node.appearance.geometry === 'neural-cluster';
  const body = new THREE.Group(); body.name = 'instrument-body'; group.add(body);
  const nucleus = new THREE.Group(); nucleus.name = 'authored-nucleus-slot'; body.add(nucleus);
  factory.mesh(nucleus, factory.geometry('instrument-nucleus', () => new THREE.SphereGeometry(.46, 24, 16)), materials.metal);
  const bevel = factory.geometry('instrument-bevel', () => new RoundedBoxGeometry(1, 1, 1, 2, .12));
  const sector = (inner, outer, arc, depth) => factory.geometry(`sector:${inner}:${outer}:${arc}:${depth}`, () => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outer, 0, arc, false);
    shape.lineTo(Math.cos(arc) * inner, Math.sin(arc) * inner);
    shape.absarc(0, 0, inner, arc, 0, true); shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, steps: 1, bevelEnabled: true, bevelThickness: .018, bevelSize: .015, bevelSegments: 2, curveSegments: 12 });
    geometry.translate(0, 0, -depth / 2); return geometry;
  });
  // The fixed outer conductor is the edge attachment surface. The assembly
  // behind it is angled to expose the separation between its front and rear.
  factory.mesh(group, factory.ring(1.245, .025), materials.metal);
  body.rotation.set(-.16, core ? -.28 : .28, 0);
  factory.mesh(body, factory.ring(1.04, .035), materials.dark, [0, 0, -.42]);
  const segments = core ? 3 : leaf ? 2 : cluster ? 6 : 4, arc = Math.PI * 2 / segments - .16;
  for (let i = 0; i < segments; i++) {
    const angle = i * Math.PI * 2 / segments + .08;
    factory.mesh(body, sector(.82, 1.11, arc, .16), materials.dark, [0, 0, -.23], [1, 1, 1], [0, 0, angle]);
    factory.mesh(body, sector(leaf ? .97 : .86, 1.07, arc, .11), materials.metal, [0, 0, .12], [1, 1, 1], [0, 0, angle]);
    factory.mesh(body, factory.ring(.84, .009, arc * .65), materials.energy, [0, 0, .19], [1, 1, 1], [0, 0, angle]);
  }
  const ticks = new THREE.InstancedMesh(bevel, materials.metal, core ? 32 : 20);
  const transform = new THREE.Object3D();
  for (let i = 0; i < ticks.count; i++) {
    const a = i / ticks.count * Math.PI * 2;
    transform.position.set(Math.sin(a) * 1.17, Math.cos(a) * 1.17, .015);
    transform.rotation.set(0, 0, -a); transform.scale.set(.018, i % 4 ? .045 : .09, .045); transform.updateMatrix(); ticks.setMatrixAt(i, transform.matrix);
  }
  body.add(ticks);
  // Three structural mounts bridge the protective rim and recessed lens.
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + Math.PI / 6;
    factory.mesh(body, bevel, materials.metal, [Math.cos(a) * .72, Math.sin(a) * .72, -.04], [.29, .07, .52], [0, 0, a]);
  }
  factory.mesh(body, factory.geometry('instrument-lens', () => new THREE.SphereGeometry(.65, 28, 20)), materials.glass, [0, 0, .12], [1, 1, .62]);
  const aperture = factory.mesh(body, factory.ring(.69, .022, Math.PI * 1.7), materials.metal, [0, 0, .25], [1, 1, 1], [.13, -.12, .35]);
  if (core) rotors.push({ object: aperture, axis: 'z', speed: .018 });
  const signature = node.contentId || record.type;
  const role = ['skills', 'projects', 'education', 'experience', 'contact'].includes(signature) ? signature : record.type;
  if (role === 'project' || role === 'projects') {
    for (let i = 0; i < 3; i++) factory.mesh(body, bevel, materials.energy, [(i - 1) * .2, -.48, .45], [.11, .065 + i * .045, .035]);
  } else if (role === 'education' || role === 'experience') {
    for (let i = 0; i < 3; i++) factory.mesh(body, bevel, materials.energy, [0, -.33 - i * .1, .45], [.3 + i * .12, .018, .025]);
  } else if (role === 'contact') {
    for (let i = 0; i < 2; i++) factory.mesh(body, factory.ring(.37 + i * .13, .012, Math.PI * .8), materials.energy, [0, 0, .51], [1, 1, 1], [0, 0, Math.PI * 1.1]);
  } else {
    for (let i = 0; i < 3; i++) factory.mesh(body, bevel, materials.energy, [(i - 1) * .21, -.47 + Math.abs(i - 1) * .06, .48], [.035, .13, .025], [0, 0, (i - 1) * .4]);
  }
  // Static casing pieces share one draw call per material. Keep the authored
  // nucleus, calibration instances and moving aperture independently animated.
  const batches = new Map();
  for (const part of [...body.children]) {
    if (!part.isMesh || part.isInstancedMesh || rotors.some(r => r.object === part)) continue;
    part.updateMatrix();
    if (!batches.has(part.material)) batches.set(part.material, []);
    batches.get(part.material).push(part); body.remove(part);
  }
  for (const [material, parts] of batches) {
    const key = parts.map(p => `${p.geometry.uuid}:${p.matrix.elements.join(',')}`).join('|');
    const geometry = factory.geometry(`instrument-batch:${key}`, () => {
      const copies = parts.map(p => {
        const copy = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone();
        return copy.applyMatrix4(p.matrix);
      });
      const merged = mergeGeometries(copies); copies.forEach(g => g.dispose()); return merged;
    });
    factory.mesh(body, geometry, material);
  }
  return { nucleus };
}
