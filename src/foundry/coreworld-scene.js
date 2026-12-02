import * as T from 'three';
import layout from './coreworld-layout.json' with { type:'json' };

export function moduleBounds(place) {
  const asset=layout.assets[place.coreModule];
  return new T.Box3(new T.Vector3(...asset.min),new T.Vector3(...asset.max))
    .translate(new T.Vector3(...place.position));
}
export function makeCoreBoard(hardware) {
  const group=new T.Group();
  const fallback=new T.Mesh(new T.BoxGeometry(19.2,.6,21.4),new T.MeshStandardMaterial({color:0x243e4b,roughness:.43,metalness:.34}));
  fallback.position.set(0,-.26,1);group.add(fallback);
  hardware.load('layout-board').then(asset=>{
    if(!asset)return;
    group.add(asset.model);group.remove(fallback);fallback.geometry.dispose();fallback.material.dispose();
  });
  return group;
}
export function makeCoreStation(place,record,hardware) {
  const root=new T.Group();root.position.set(...place.position);root.rotation.y=place.yaw;
  root.userData.placeId=place.id;
  const screen=new T.Mesh(new T.PlaneGeometry(2.42,1.332));
  screen.position.set(0,1.15,1.164);
  root.add(screen);root.userData.screen=screen;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=564;
  const context=canvas.getContext('2d');
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  screen.material=new T.MeshBasicMaterial({map:texture,toneMapped:false});
  function draw(next) {
    context.fillStyle='#112d3a';context.fillRect(0,0,1024,564);
    context.fillStyle=place.color;context.fillRect(42,48,48,5);
    context.font='500 23px sans-serif';context.fillText('RVD / '+place.title.toUpperCase(),42,103);
    context.fillStyle='#ecf4ef';context.font='500 44px sans-serif';
    const words=(next?.title ?? place.title).split(' ');let line='',y=190;
    for(const word of words) {
      if(context.measureText(line+word).width>930) {context.fillText(line,42,y);line='';y+=55;}
      line+=word+' ';
    }
    context.fillText(line,42,y);
    context.fillStyle='#a9c6cb';context.font='23px sans-serif';
    context.fillText((next?.tags?.slice(0,3).join(' · ') || 'Explore the work').slice(0,70),42,Math.min(405,y+67));
    context.strokeStyle=place.color;context.beginPath();context.moveTo(42,470);context.lineTo(982,470);context.stroke();
    context.fillStyle=place.color;context.fillText('OPEN STATION  →',42,516);
    texture.needsUpdate=true;
  }
  root.userData.setRecord=draw;draw(record);
  hardware.load('layout-'+place.coreModule).then(asset=>{if(asset)root.add(asset.model.clone());});
  return root;
}
