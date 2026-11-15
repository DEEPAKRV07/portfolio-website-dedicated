import * as T from "three";
import meadowUrl from "./assets/meadow.webp";
import stoneUrl from "./assets/travertine.webp";
import phoneHillsUrl from "./assets/kloofendal-phone.webp";
import hillsUrl from "./assets/kloofendal.webp";

// Repeatable small textures keep the workshop independent of asset servers.
function tileTexture(size, paint, repeat) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  let seed = 2701;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  paint(ctx, size, random);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(...repeat);
  texture.anisotropy = 4;
  return texture;
}

export function limestone() {
  return tileTexture(512, (ctx, size, random) => {
    ctx.fillStyle = "#d8c9b5";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = i % 3 ? "rgba(105,83,63,.13)" : "rgba(255,249,225,.48)";
      ctx.fillRect(random() * size, random() * size, 1 + random() * 4, 1 + random() * 1.6);
    }
    ctx.fillStyle = "#b2a38e";
    ctx.fillRect(0, 0, size, 2);
    ctx.fillRect(0, size / 2, size, 2);
    ctx.fillRect(0, 0, 2, size / 2);
    ctx.fillRect(size / 2, size / 2, 2, size / 2);
  }, [9, 6.75]);
}

export function oak() {
  return tileTexture(256, (ctx, size, random) => {
    ctx.fillStyle = "#ad7950";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 650; i++) {
      const y = random() * size, bend = random() * 5;
      ctx.strokeStyle = i % 3 ? "rgba(75,41,23,.18)" : "rgba(241,197,144,.28)";
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + bend, 171, y - bend, size, y);
      ctx.stroke();
    }
  }, [1, 1]);
}

function repeatingPhoto(url, x, y) {
  const map = new T.TextureLoader().load(url);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(x, y);
  map.anisotropy = 4;
  return map;
}

export function cutStone() {
  return new T.MeshStandardMaterial({ map: repeatingPhoto(stoneUrl, 3, 1), color: 0xe6d6bf, roughness: 0.84 });
}

function borderPlanting(compact) {
  const group = new T.Group();
  // Each spray is a textured cutout of fine lanceolate leaves, instanced around
  // timber limbs. Depth-tested cutouts keep the canopy open between branches.
  const leafMap = tileTexture(128, (ctx, size, random) => {
    ctx.strokeStyle = "#5e5037";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(64,128); ctx.quadraticCurveTo(57,77,67,5); ctx.stroke();
    for (let i=0; i<22; i++) {
      const side = i%2 ? -1 : 1, y = 12 + i*4.4;
      const x = 65 + side * 5;
      const span = (14 + Math.sin(i/22*Math.PI)*22) * (.75 + random()*.25);
      ctx.fillStyle = ["#66764d", "#839062", "#9b9c6d", "#596c4a"][i%4];
      ctx.beginPath(); ctx.moveTo(x,y);
      ctx.quadraticCurveTo(x + side*span*.8,y+1,x + side*span,y-19);
      ctx.quadraticCurveTo(x + side*span*.44,y-17,x,y); ctx.fill();
    }
  }, [1,1]);
  const leafMaterial = new T.MeshStandardMaterial({ map: leafMap, alphaTest:.42, roughness:1, side:T.DoubleSide });
  const coords = [[-14,-6,4.6],[-16,4,4.1],[13,-12,5.2],[18,-4,4.9],[-11,-17,5.9],
    [-3,-20,6.2],[5,-18,5.1],[-19,-12,5.1],[21,-18,6.2]];
  const branches = new T.InstancedMesh(new T.CylinderGeometry(1,1.25,1,7), new T.MeshStandardMaterial({ color:0x6c5b45, roughness:1 }),coords.length*10);
  const spraysPerBranch = compact ? 8 : 15;
  const foliage = new T.InstancedMesh(new T.PlaneGeometry(1,1), leafMaterial, coords.length*9*spraysPerBranch);
  const dummy = new T.Object3D(), up = new T.Vector3(0,1,0);
  let b=0, f=0;
  function limb(start,end,radius) {
    const delta = end.clone().sub(start);
    dummy.position.copy(start).lerp(end,.5);
    dummy.quaternion.setFromUnitVectors(up,delta.clone().normalize());
    dummy.scale.set(radius,delta.length(),radius); dummy.updateMatrix();
    branches.setMatrixAt(b++,dummy.matrix);
  }
  for (const [x,z,h] of coords) {
    const foot = new T.Vector3(x,-.55,z), fork = foot.clone().add(new T.Vector3(.18,h*.53,0));
    limb(foot,fork,h*.029);
    for(let j=0;j<9;j++) {
      const a=j*2.4+x, spread=h*(.21+.07*(j%3));
      const end=new T.Vector3(fork.x+Math.cos(a)*spread,h*(.55+(j%4)*.085),z+Math.sin(a)*spread);
      limb(fork,end,h*.012);
      for(let k=0;k<spraysPerBranch;k++) {
        const phi=k*2.4+j, radius=h*.19*Math.sqrt(k/spraysPerBranch);
        dummy.position.set(end.x+Math.cos(phi)*radius,end.y+.5*Math.sin(phi*1.6),end.z+Math.sin(phi)*radius);
        dummy.rotation.set(.28+Math.sin(phi)*.45,phi,j%2*.38-.19);
        dummy.scale.set(h*.34,h*.29,1); dummy.updateMatrix();
        foliage.setMatrixAt(f++,dummy.matrix);
      }
    }
  }
  branches.castShadow = true;
  foliage.castShadow = !compact;
  group.add(branches,foliage);
  return group;
}

export function courtyardSurround(compact) {
  const surround = new T.Group();
  const panorama = new T.TextureLoader().load(compact ? phoneHillsUrl : hillsUrl);
  panorama.colorSpace = T.SRGBColorSpace;
  const sky = new T.Mesh(new T.SphereGeometry(105, 64, 32), new T.MeshBasicMaterial({
    map: panorama, side: T.FrontSide, toneMapped: false, fog: false, depthWrite: false,
  }));
  sky.geometry.scale(-1, 1, 1);
  sky.renderOrder = -2;
  sky.rotation.y = 1.2;
  surround.add(sky);

  const terrain = new T.PlaneGeometry(165, 165, 76, 76).rotateX(-Math.PI / 2);
  const position = terrain.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    const outside = T.MathUtils.smoothstep(Math.max(Math.abs(x) - 15, Math.abs(z) - 12), 0, 26);
    const hills = 1.35 * Math.sin(x / 8) + 1.68 * Math.cos(z / 9) + 0.65 * Math.sin((x + z) / 4.5);
    position.setY(i, -0.58 + hills * outside);
  }
  terrain.computeVertexNormals();
  const meadow = new T.Mesh(terrain, new T.MeshStandardMaterial({
    map: repeatingPhoto(meadowUrl, 32, 32), roughness: 1, color: 0xc0bb95,
  }));
  meadow.receiveShadow = true;
  surround.add(meadow);

  const stone = cutStone();
  for (const [w,h,d,y] of [[28, 0.2, 22, -0.48], [26.6, 0.16, 20.6, -0.3], [25.2, 0.14, 19.2, -0.15]]) {
    const step = new T.Mesh(new T.BoxGeometry(w,h,d), stone);
    step.position.y = y;
    step.castShadow = step.receiveShadow = true;
    surround.add(step);
  }
  surround.add(borderPlanting(compact));
  return surround;
}
