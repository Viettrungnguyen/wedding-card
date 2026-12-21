import * as THREE from 'three';
import { wedding } from './config';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** A walk-through exhibition: photographs are mounted on actual gallery walls. */
export function createGallery(room: THREE.Group, gold: THREE.Material, low: boolean) {
  const count = wedding.photos.length;
  const spacing = 24 / Math.max(1, count - 1);
  const wall = 4.5, floor = -2.5, ceiling = 4.6;
  const stone = new THREE.MeshStandardMaterial({color:'#344846',roughness:.72,metalness:.08});
  const panelMaterial = new THREE.MeshStandardMaterial({color:'#122d2c',roughness:.88});
  const dark = new THREE.MeshStandardMaterial({color:'#081c20',roughness:.68});
  const matte = new THREE.MeshStandardMaterial({color:'#e6d9bf',roughness:.9});
  const glowMaterial = new THREE.MeshBasicMaterial({color:'#f5d297'});
  const box = (w:number,h:number,d:number,material:THREE.Material,x:number,y:number,z:number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);room.add(mesh);return mesh;
  };
  box(9.4,.15,42,stone,0,floor, -11);
  box(.16,7.1,42,panelMaterial,-wall,1.05,-11);box(.16,7.1,42,panelMaterial,wall,1.05,-11);
  box(9.4,.13,42,dark,0,ceiling,-11);
  for(const side of [-1,1]){
    box(.045,.035,42,gold,side*(wall-.13),floor+.27,-11);
    box(.045,.035,42,gold,side*(wall-.13),3.73,-11);
    box(.055,.027,42,glowMaterial,side*(wall-.18),floor+.04,-11);
    for(let z=7;z>=-30;z-=3){box(.04,6.1,.05,gold,side*(wall-.1),.8,z);}
  }
  // Repeating ceiling ribs establish a legible perspective and a sense of scale.
  for(let z=7;z>=-30;z-=3){
    box(8.9,.075,.075,gold,0,ceiling-.09,z);
    box(2.3,.02,.035,glowMaterial,0,ceiling-.18,z-.09);
    box(.013,.012,42,gold,-2.4,floor+.09,-11);box(.013,.012,42,gold,2.4,floor+.09,-11);
  }
  const lightPool=Array.from({length:low?1:2},()=>{const light=new THREE.PointLight('#f9e3bf',low?4:6,7,2);room.add(light);return light;});
  const placeholderTexture=new THREE.DataTexture(new Uint8Array([135,145,129,255]),1,1);placeholderTexture.colorSpace=THREE.SRGBColorSpace;placeholderTexture.needsUpdate=true;
  const photoGroups:THREE.Group[]=[];
  const placeholders:THREE.Mesh[]=[];
  const targetPoints:THREE.Vector3[]=[];
  const mounted:THREE.Mesh[]=[];
  for(let i=0;i<count;i++){
    const side=i%2===0?-1:1,z=-i*spacing;
    const group = new THREE.Group();group.position.set(side*(wall-.14),.75,z);group.rotation.y=side<0?Math.PI/2:-Math.PI/2;room.add(group);photoGroups.push(group);
    const add=(geometry:THREE.BufferGeometry,material:THREE.Material,pz:number)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.z=pz;group.add(mesh);return mesh;};
    // A deep shadow gap, double gold frame and an ivory museum mount.
    add(new THREE.BoxGeometry(2.65,3.63,.1),dark,0);
    add(new THREE.BoxGeometry(2.5,3.48,.08),gold,.07);
    add(new THREE.BoxGeometry(2.39,3.37,.055),dark,.12);
    add(new THREE.PlaneGeometry(2.33,3.31),matte,.155);
    const placeholder=add(new THREE.PlaneGeometry(2.11,3.03),new THREE.MeshStandardMaterial({map:placeholderTexture,roughness:.7,emissive:'#ffffff',emissiveMap:placeholderTexture,emissiveIntensity:.19}),.165);placeholders.push(placeholder);mounted.push(placeholder);
    const plaque=add(new THREE.PlaneGeometry(.76,.25),gold,.03);plaque.position.y=-2.02;
    const number=document.createElement('canvas');number.width=256;number.height=80;const ctx=number.getContext('2d')!;ctx.fillStyle='#c8ae78';ctx.fillRect(0,0,256,80);ctx.fillStyle='#18302b';ctx.textAlign='center';ctx.font='26px Georgia';ctx.fillText(`${String(i+1).padStart(2,'0')}  /  ${wedding.initials}`,128,50);
    const plaqueTexture=new THREE.CanvasTexture(number);plaqueTexture.colorSpace=THREE.SRGBColorSpace;
    const plaqueFront=add(new THREE.PlaneGeometry(.73,.22),new THREE.MeshBasicMaterial({map:plaqueTexture}),.04);plaqueFront.position.y=-2.02;
    const hood=add(new THREE.BoxGeometry(1.2,.065,.22),gold,.22);hood.position.y=1.94;
    const strip=add(new THREE.PlaneGeometry(1.08,.035),glowMaterial,.34);strip.position.y=1.91;

    targetPoints.push(new THREE.Vector3(side*(wall-.14),.75,z));
  }
  // Batch the architecture into one draw call per finish, including all frames.
  room.updateWorldMatrix(true,true);
  const inverse=new THREE.Matrix4().copy(room.matrixWorld).invert();
  const batches=new Map<THREE.Material,THREE.BufferGeometry[]>();
  const remove:THREE.Mesh[]=[];
  room.traverse(object=>{
    const mesh=object as THREE.Mesh;
    if(!mesh.isMesh||Array.isArray(mesh.material)||![gold,stone,panelMaterial,dark,matte,glowMaterial].includes(mesh.material))return;
    const transform=new THREE.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
    const geometry=mesh.geometry.clone().applyMatrix4(transform);
    if(!batches.has(mesh.material))batches.set(mesh.material,[]);batches.get(mesh.material)!.push(geometry);remove.push(mesh);
  });
  remove.forEach(mesh=>{mesh.removeFromParent();mesh.geometry.dispose();});
  batches.forEach((geometries,material)=>{const merged=mergeGeometries(geometries,false);if(merged)room.add(new THREE.Mesh(merged,material));geometries.forEach(g=>g.dispose());});
  const loader=new THREE.TextureLoader();const requested=new Set<number>();
  function load(index:number){
    if(requested.has(index)||index<0||index>=count)return;requested.add(index);
    loader.load(wedding.photos[index],texture=>{
      texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=2;
      const aspect=texture.image.width/texture.image.height;const slot=2.11/3.03;
      if(aspect>slot){texture.repeat.x=slot/aspect;texture.offset.x=(1-texture.repeat.x)/2;}else{texture.repeat.y=aspect/slot;texture.offset.y=(1-texture.repeat.y)/2;}
      const material=placeholders[index].material as THREE.MeshStandardMaterial;
      material.map=texture;material.emissiveMap=texture;
    },undefined,()=>{requested.delete(index);});
  }
  const cameraPositions=targetPoints.map((target,i)=>new THREE.Vector3(i%2===0?.18:-.18,.35,target.z+5.5));
  const path=new THREE.CatmullRomCurve3(cameraPositions,false,'catmullrom',.2);
  const look=new THREE.Vector3();
  const endpoint=new THREE.Vector3(),worldPosition=new THREE.Vector3();
  const exitPosition=new THREE.Vector3(-room.position.x,.25,-20),exitLook=new THREE.Vector3(-room.position.x,.25,-29);
  const entryRotation=new THREE.Quaternion(),galleryRotation=new THREE.Quaternion();
  let loadedAround=-1;
  function update(value:number,camera:THREE.PerspectiveCamera,blend=1){
    const p=THREE.MathUtils.clamp(value/.87,0,1);
    const raw=p*(count-1),i=Math.min(count-2,Math.floor(raw));
    const local=raw-i;
    // Linger at every picture, then cross the room with a gentle, continuous turn.
    const eased=local;
    const travel=(i+eased)/(count-1);
    path.getPoint(travel,endpoint);look.copy(targetPoints[i]).lerp(targetPoints[i+1],eased);
    const exit=THREE.MathUtils.smoothstep(value,.89,1);
    endpoint.lerp(exitPosition,exit);look.lerp(exitLook,exit);
    worldPosition.copy(endpoint).add(room.position);
    entryRotation.copy(camera.quaternion);
    camera.position.lerp(worldPosition,blend);
    camera.lookAt(look.add(room.position));
    galleryRotation.copy(camera.quaternion);camera.quaternion.slerpQuaternions(entryRotation,galleryRotation,blend);
    const active=Math.min(count-1,Math.round(raw));
    if(active!==loadedAround){loadedAround=active;load(active);load(active+1);load(active+2);load(active-1);}
    lightPool.forEach((light,j)=>{
      const point=targetPoints[Math.min(count-1,active+j)],side=point.x<0?-1:1;
      light.position.set(point.x-side*1.2,2.5,point.z+1);
    });
    return active;
  }
  return { update,preload(){load(0);load(1);load(2);},mounted };
}
