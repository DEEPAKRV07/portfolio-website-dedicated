import { Group, Vector3, AnimationMixer } from "three";
import { parseExhibit, releaseModel } from "./glb.js";
import { readLocalMedia } from "../content/localMedia.js";

export class StationExhibit {
  constructor(stations, resolveMedia) { this.stations=stations; this.resolveMedia=resolveMedia; this.sequence=0; }
  clear() {
    this.sequence++; this.abort?.abort(); this.abort=null;
    if(this.group) {
      this.mixer?.stopAllAction(); this.mixer?.uncacheRoot(this.model);
      this.group.removeFromParent(); releaseModel(this.model);
    }
    this.group=null; this.model=null; this.mixer=null; this.key=null; this.error=null;
  }
  async show(place, compact) {
    const asset=place?.exhibit;
    const key=asset ? place.id+":"+asset.url+":"+compact : null;
    if(key===this.key) return;
    this.clear();
    if(!asset || (compact && !asset.phone)) return;
    this.key=key;
    const ticket=this.sequence;
    const abort=new AbortController(); this.abort=abort;
    try {
      let bytes;
      if(asset.url.startsWith("local-media:")) bytes=await (await readLocalMedia(asset.url)).arrayBuffer();
      else {
        const url=await this.resolveMedia(asset.url);
        const response=await fetch(url,{signal:abort.signal,credentials:"omit"});
        if(!response.ok || Number(response.headers.get("content-length"))>20971520) throw Error("Exhibit unavailable.");
        bytes=await response.arrayBuffer();
      }
      if(ticket!==this.sequence) return;
      const { model, bounds, info, clips }=await parseExhibit(bytes);
      if(ticket!==this.sequence || (compact && !info.phone)) { releaseModel(model); return; }
      const size=bounds.getSize(new Vector3()), center=bounds.getCenter(new Vector3());
      const pivot=new Group(), scale=asset.size/Math.max(size.x,size.y,size.z);
      pivot.scale.setScalar(scale); pivot.rotation.y=asset.yaw;
      model.position.sub(new Vector3(center.x,bounds.min.y,center.z));
      pivot.add(model);
      const stand=place.kind==="workstation" ? [-1.14,1.34,.07] : [1.48,.94,.08];
      pivot.position.set(...stand);
      this.stations.get(place.id).add(pivot);
      this.group=pivot; this.model=model;
      const clip=clips.find(c=>c.name===asset.clip);
      if(clip) { this.mixer=new AnimationMixer(model); this.mixer.clipAction(clip).play(); }
    } catch(error) {
      if(ticket===this.sequence && error.name!=="AbortError") this.error=String(error.message);
    }
  }
}
