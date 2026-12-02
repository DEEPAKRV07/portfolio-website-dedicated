import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const directory = import.meta.env.BASE_URL + "coreworld/";

// Original assets use rigid fittings. Batch identical fittings while preserving the
// exported root transform, physical scale and independently animated suspension.
function instanceFittings(scene) {
  const root = scene.children[0];
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(), groups = new Map();
  root.traverse(object => {
    if (!object.isMesh) return;
    const key = object.geometry.uuid + ":" + object.material.uuid;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(object);
  });
  const result = new T.Group();
  result.name = root.name;
  for (const parts of groups.values()) {
    const mesh = new T.InstancedMesh(parts[0].geometry, parts[0].material, parts.length);
    parts.forEach((part, index) => mesh.setMatrixAt(index, new T.Matrix4().multiplyMatrices(inverse, part.matrixWorld)));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    result.add(mesh);
  }
  return result;
}

function release(group) {
  const resources = new Set();
  group.traverse(node => {
    if (node.isInstancedMesh) node.dispose();
    if (node.geometry) resources.add(node.geometry);
    if (node.material) resources.add(node.material);
  });
  for (const resource of resources) resource.dispose();
}

export class HardwareCollection {
  constructor() {
    this.controller = new AbortController();
    this.cache = new Map();
    this.state = {};
  }
  async load(id) {
    if (!this.cache.has(id)) {
      const task = this.read(id).catch(error => {
        if (!this.controller.signal.aborted) this.state[id] = "fallback";
        this.cache.delete(id);
        return null;
      });
      this.cache.set(id, task);
    }
    return this.cache.get(id);
  }
  async read(id) {
    this.state[id] = "loading";
    const response = await fetch(directory + id + ".glb", { signal: this.controller.signal });
    if (!response.ok) throw new Error("Unable to load " + id);
    const parsed = await new GLTFLoader().parseAsync(await response.arrayBuffer(), directory);
    const model = instanceFittings(parsed.scene);
    if (this.controller.signal.aborted) { release(model); return null; }
    this.state[id] = "ready";
    return { model, clips: parsed.animations };
  }
  requestExhibit(id, socket) {
    const sequence = this.exhibitSequence = (this.exhibitSequence || 0) + 1;
    socket.clear();
    if (!id) return;
    this.load(id).then(asset => {
      if (asset && !this.controller.signal.aborted && sequence === this.exhibitSequence) socket.add(asset.model);
    });
  }
  dispose() {
    this.controller.abort();
    this.exhibitSequence++;
    for (const task of this.cache.values()) task.then(asset => {
      if (asset) { asset.model.removeFromParent(); release(asset.model); }
    });
    this.cache.clear();
  }
}
