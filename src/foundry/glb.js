const LIMIT = 20 * 1024 * 1024;
const uint = Number.isSafeInteger;
const allowedExtensions = new Set(["KHR_materials_unlit", "KHR_texture_transform", "KHR_materials_emissive_strength"]);

function imageSize(bytes, mime) {
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if (mime === "image/png" && bytes.length >= 24 && view.getUint32(0) === 0x89504e47)
    return [view.getUint32(16),view.getUint32(20)];
  if (mime === "image/jpeg" && bytes.length > 10 && view.getUint16(0) === 0xffd8) {
    let i=2;
    while (i+8 < bytes.length && bytes[i] === 255) {
      while (bytes[i] === 255) i++;
      const marker=bytes[i++], len=view.getUint16(i);
      if (len<2 || i+len>bytes.length) break;
      if ([192,193,194].includes(marker)) return [view.getUint16(i+5),view.getUint16(i+3)];
      if (marker===218 || marker===217) break;
      i+=len;
    }
  }
  throw Error("Use embedded PNG or JPEG model textures.");
}

export function inspectGlb(buffer) {
  if (buffer.byteLength < 32 || buffer.byteLength > LIMIT) throw Error("Choose a binary GLB under 20 MB.");
  const v = new DataView(buffer);
  if (v.getUint32(0,true)!==0x46546c67 || v.getUint32(4,true)!==2 || v.getUint32(8,true)!==buffer.byteLength || v.getUint32(16,true)!==0x4e4f534a)
    throw Error("Invalid GLB 2.0 container.");
  const jsonLength=v.getUint32(12,true), bin=20+jsonLength;
  if (jsonLength>3*1024*1024 || bin+8>buffer.byteLength || v.getUint32(bin+4,true)!==0x004e4942 || bin+8+v.getUint32(bin,true)!==buffer.byteLength) throw Error("Invalid embedded binary chunk.");
  const spec=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLength)));
  if (spec.asset?.version!=="2.0" || spec.buffers?.length!==1 || spec.buffers[0].uri || spec.buffers[0].byteLength>v.getUint32(bin,true)) throw Error("External buffers are unsupported.");
  if ((spec.extensionsUsed??[]).some(ext=>!allowedExtensions.has(ext))) throw Error("This extension needs an unsupported decoder or material.");
  const views=spec.bufferViews??[];
  for (const b of views) {
    const offset=b.byteOffset??0;
    if (b.buffer!==0 || !uint(offset) || offset<0 || !uint(b.byteLength) || b.byteLength<1 || offset+b.byteLength>spec.buffers[0].byteLength) throw Error("Invalid model buffer range.");
  }
  const accessors=spec.accessors??[];
  for (const a of accessors)
    if (!views[a.bufferView] || a.sparse || !uint(a.count) || a.count<1 || a.count>300000) throw Error("Invalid or unsupported model accessor.");
  let textureBytes=0;
  for (const image of spec.images??[]) {
    if (image.uri || !views[image.bufferView]) throw Error("Model textures must be embedded.");
    const b=views[image.bufferView], [w,h]=imageSize(new Uint8Array(buffer,bin+8+(b.byteOffset??0),b.byteLength),image.mimeType);
    if (!w || !h || Math.max(w,h)>2048) throw Error("Model textures must fit within 2048 pixels.");
    textureBytes+=Math.ceil(w*h*4*4/3);
  }
  if(textureBytes>16*1024*1024) throw Error("Model textures exceed the exhibit budget.");
  const nodes=spec.nodes??[], visited=new Set();
  if(nodes.length>256 || (spec.animations?.length??0)>16) throw Error("Simplify the model hierarchy or clips.");
  let triangles=0, draws=0;
  function visit(i) {
    const n=nodes[i];
    if(!n || visited.has(i)) throw Error("Invalid model hierarchy.");
    visited.add(i);
    if(n.mesh!=null) {
      const mesh=spec.meshes?.[n.mesh];
      if(!mesh) throw Error("Missing mesh.");
      for(const prim of mesh.primitives) {
        const count=accessors[prim.indices??prim.attributes.POSITION]?.count;
        if((prim.mode??4)!==4 || !count || count%3) throw Error("Exhibits require triangle geometry.");
        triangles+=count/3; draws++;
      }
    }
    for(const child of n.children??[]) visit(child);
  }
  for(const root of spec.scenes?.[spec.scene??0]?.nodes??[]) visit(root);
  if(!triangles || triangles>60000 || draws>32) throw Error("Exhibits support up to 60,000 triangles and 32 draws.");
  return {triangles,textureBytes,draws,phone:triangles<=20000 && draws<=16 && textureBytes<=6*1024*1024};
}

export function releaseModel(group) {
  const resources=new Set();
  group?.traverse(node=>{
    if(node.geometry) resources.add(node.geometry);
    if(node.skeleton) resources.add(node.skeleton);
    for(const mat of [node.material].flat().filter(Boolean)) {
      resources.add(mat);
      for(const value of Object.values(mat)) if(value?.isTexture) resources.add(value);
    }
  });
  for(const resource of resources) { resource.dispose(); if(resource.isTexture) resource.image?.close?.(); }
}

export async function parseExhibit(buffer) {
  const info=inspectGlb(buffer);
  const [{GLTFLoader},T]=await Promise.all([import("three/addons/loaders/GLTFLoader.js"),import("three")]);
  const manager = new T.LoadingManager();
  manager.setURLModifier(url => { if (!url.startsWith("blob:")) throw Error("Exhibits must be self-contained."); return url; });
  const gltf=await new GLTFLoader(manager).parseAsync(buffer,"");
  const bounds=new T.Box3().setFromObject(gltf.scene,true), size=bounds.getSize(new T.Vector3());
  if (bounds.isEmpty() || !Number.isFinite(size.length()) || !size.length()) { releaseModel(gltf.scene); throw Error("Model dimensions are invalid."); }
  return {info,model:gltf.scene,bounds,clips:gltf.animations};
}
