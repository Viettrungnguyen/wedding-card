import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createGallery } from './gallery';
import { wedding } from './config';
import { rosePetalGeometry, botanicalLeafGeometry, glowTexture, stationeryTexture } from './decor';

THREE.Cache.enabled=true;

type Composer = import('three/addons/postprocessing/EffectComposer.js').EffectComposer;
export interface World {
  low: boolean;
  tick: (deltaMs:number)=>void;
  resize: ()=>void;
  setProgress: (value:number)=>void;
  setPointer: (x:number,y:number)=>void;
  setPaused: (paused:boolean)=>void;
  setQuality: (quality:string)=>void;
  openEnvelope: ()=>void;
  dispose: ()=>void;
}
const clamp = THREE.MathUtils.clamp;
const smooth = (a:number,b:number,t:number)=>THREE.MathUtils.smoothstep(t,a,b);
function randomGenerator(seed:number){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const palette=[
  ['#08191f','#203d39','#122b2b',.031],
  ['#1c353b','#708874','#354f47',.037],
  ['#132d32','#527164','#294e45',.03],
  ['#0a1d29','#274542','#172d32',.032],
  ['#10252b','#4f5545','#263c35',.018],
  ['#081423','#192c46','#101e32',.027],
  ['#091b28','#24433e','#10262e',.028],
] as const;
export async function createWorld(canvas:HTMLCanvasElement, quality:string, onProgress:(n:number)=>void, onLost:()=>void):Promise<World>{
  const nav=navigator as Navigator&{deviceMemory?:number};
  const weakHardware=(nav.deviceMemory??8)<=3||(nav.hardwareConcurrency??8)<=4;
  const hardwareLow=(nav.deviceMemory??8)<=4||(nav.hardwareConcurrency??8)<=4||matchMedia('(pointer:coarse)').matches;
  const touchDevice=matchMedia('(pointer:coarse)').matches;
  let low=quality==='low'||(quality==='auto'&&hardwareLow);
  let disposed=false,paused=false,progress=0,targetProgress=0,opening=0,openTarget=0;
  let pointer={x:0,y:0},mouse={x:0,y:0};
  const renderer=new THREE.WebGLRenderer({canvas,antialias:!low,alpha:false,powerPreference:'high-performance',stencil:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio,low?1.5:2));
  renderer.setSize(innerWidth,innerHeight);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.02;
  const scene=new THREE.Scene();
  scene.fog=new THREE.FogExp2('#122b2b',.031);
  const camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,.1,155);
  const mobile=()=>innerWidth<650;
  const centers=[0,-1.1,0,1.25,-1.1,0,0];
  const path=new THREE.CatmullRomCurve3(centers.map((x,i)=>new THREE.Vector3(x,i===0?0:.25,10-i*30)),false,'catmullrom',.3);
  const cameraPosition=new THREE.Vector3(),lookPosition=new THREE.Vector3();
  const skyMaterial=new THREE.ShaderMaterial({
    uniforms:{top:{value:new THREE.Color(palette[0][0])},bottom:{value:new THREE.Color(palette[0][1])},time:{value:0}},
    vertexShader:'varying vec3 vPosition; void main(){vPosition=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec3 top;uniform vec3 bottom;varying vec3 vPosition;void main(){float h=normalize(vPosition).y*.5+.5;vec3 col=mix(bottom,top,smoothstep(.12,.82,h));float glow=pow(max(0.,1.-length(normalize(vPosition).xy-vec2(.1,-.12))),5.);col+=vec3(.13,.11,.055)*glow;gl_FragColor=vec4(col,1.);}`,
    side:THREE.BackSide,depthWrite:false,
  });
  const sky=new THREE.Mesh(new THREE.SphereGeometry(130,24,16),skyMaterial);sky.frustumCulled=false;scene.add(sky);
  const ambient=new THREE.HemisphereLight('#f7ebd1','#2b4b3d',1.65);scene.add(ambient);
  const key=new THREE.DirectionalLight('#fff0cc',2.6);key.position.set(-5,8,10);scene.add(key);
  const rim=new THREE.DirectionalLight('#cde1cf',1.4);rim.position.set(5,2,-5);scene.add(rim);
  const point=new THREE.PointLight('#f1d39a',12,28,1.5);point.position.set(0,3,5);scene.add(point);
  const pmrem=new THREE.PMREMGenerator(renderer);
  const room=new RoomEnvironment();const envMap=pmrem.fromScene(room,.04);scene.environment=envMap.texture;scene.environmentIntensity=.6;room.dispose();pmrem.dispose();
  const ivory=new THREE.MeshStandardMaterial({color:'#ede3d0',roughness:.8});
  const gold=new THREE.MeshStandardMaterial({color:'#d9b873',metalness:1,roughness:.2,envMapIntensity:2.4});
  const leafMaterial=new THREE.MeshStandardMaterial({color:'#3e6553',roughness:.7,side:THREE.DoubleSide});
  const roseMaterial=new THREE.MeshStandardMaterial({color:'#fff9ee',roughness:.63,side:THREE.FrontSide,vertexColors:true});
  const roseCenterMaterial=new THREE.MeshStandardMaterial({color:'#e1bc9e',roughness:.64});
  const stemMaterial=new THREE.LineBasicMaterial({color:'#63735a',transparent:true,opacity:.6});
  const petalGeometry=rosePetalGeometry(low||weakHardware?5:touchDevice?6:8);
  const leafGeometry=botanicalLeafGeometry();
  const dummy=new THREE.Object3D(),color=new THREE.Color();
  const stages:THREE.Group[]=[];const floralObjects:THREE.InstancedMesh[]=[];
  for(let i=0;i<7;i++){const group=new THREE.Group();group.position.set(centers[i],0,-i*30);scene.add(group);stages.push(group);}
  const makeMesh=(geometry:THREE.BufferGeometry,material:THREE.Material,parent:THREE.Object3D,pos:[number,number,number]=[0,0,0])=>{const m=new THREE.Mesh(geometry,material);m.position.set(...pos);parent.add(m);return m;};
  function flowers(parent:THREE.Object3D,points:THREE.Vector3[],seed=1,size=.3){
    const rng=randomGenerator(seed);
    const petals=new THREE.InstancedMesh(petalGeometry,roseMaterial,points.length*24);
    const leaves=new THREE.InstancedMesh(leafGeometry,leafMaterial,points.length*4);
    const centersMesh=new THREE.InstancedMesh(new THREE.SphereGeometry(.09,8,6),roseCenterMaterial,points.length);
    const stemPositions:number[]=[];
    points.forEach((p,i)=>{
      const s=size*(.7+rng()*.7);const rotation=rng()*Math.PI*2;
      const quat=new THREE.Quaternion().setFromEuler(new THREE.Euler(rng()*.6-.3,rng()*.6-.3,rotation));
      for(let j=0;j<24;j++){
        const layer=j<10?0:j<18?1:2;const n=layer===0?10:layer===1?8:6;
        const a=(j-(layer===0?0:layer===1?10:18))/n*Math.PI*2+layer*.37;
        dummy.position.set(Math.cos(a)*s*(layer===0?.2:.08),Math.sin(a)*s*(layer===0?.2:.08),layer*s*.21);
        dummy.position.applyQuaternion(quat).add(p);
        dummy.rotation.set(.1+layer*.49,rng()*.08,a-Math.PI/2+rotation);
        const layerScale=1-layer*.22;dummy.scale.set(s*layerScale,s*layerScale,s*layerScale);
        dummy.updateMatrix();petals.setMatrixAt(i*24+j,dummy.matrix);
        color.set(i%6===0?'#dba69f':i%4===0?'#e9c7b3':i%3===0?'#e9d5ae':'#fff4e7');
        color.multiplyScalar(.92+rng()*.1);petals.setColorAt(i*24+j,color);
      }
      dummy.position.copy(p);dummy.position.z+=.17;dummy.rotation.set(0,0,0);dummy.scale.setScalar(s*.9);dummy.updateMatrix();centersMesh.setMatrixAt(i,dummy.matrix);
      for(let j=0;j<4;j++){
        dummy.position.copy(p).add(new THREE.Vector3((j%2?1:-1)*s*.3,-s*(1+j*.45),-.05));dummy.rotation.set(rng()*.4-.2,rng()*1.5-.75,(j%2?-.85:.85)+rotation*.12);dummy.scale.setScalar(s*(1.1+rng()*.5));dummy.updateMatrix();leaves.setMatrixAt(i*4+j,dummy.matrix);
        color.set(j%2?'#4f7055':'#274b3c');leaves.setColorAt(i*4+j,color);
      }
      stemPositions.push(p.x,p.y,p.z-.03,p.x+Math.sin(rotation)*.15,p.y-s*3.1,p.z-.1);
    });
    parent.add(petals,leaves,centersMesh);floralObjects.push(petals,leaves,centersMesh);
    const stemGeometry=new THREE.BufferGeometry();stemGeometry.setAttribute('position',new THREE.Float32BufferAttribute(stemPositions,3));parent.add(new THREE.LineSegments(stemGeometry,stemMaterial));
    return {petals,leaves,centersMesh};
  }
  function foliage(parent:THREE.Object3D,x:number,y:number,z:number,seed:number,count=45){
    const rng=randomGenerator(seed);const geometry=new THREE.BufferGeometry();const positions:number[]=[];const leaves=new THREE.InstancedMesh(leafGeometry,leafMaterial,count*2);
    for(let i=0;i<count;i++){
      const t=i/count;const px=x+Math.sin(t*4+seed)*.8;const py=y+t*5;const pz=z+Math.cos(t*4)*.4;
      if(i>0)positions.push(px,py,pz,x+Math.sin((t-1/count)*4+seed)*.8,y+(t-1/count)*5,z+Math.cos((t-1/count)*4)*.4);
      for(let side=0;side<2;side++){dummy.position.set(px,py,pz);dummy.rotation.set(0,Math.sin(t*3)*.7,(side?-.9:.9)+(x>0?-.3:.3));dummy.scale.setScalar(.25+rng()*.16);dummy.updateMatrix();leaves.setMatrixAt(i*2+side,dummy.matrix);color.set(i%3?'#355944':'#697859');leaves.setColorAt(i*2+side,color);}
    }
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));parent.add(new THREE.LineSegments(geometry,stemMaterial),leaves);floralObjects.push(leaves);
  }
  function floralBorders(parent:THREE.Object3D,seed:number,dense=false){
    const rng=randomGenerator(seed);const group=new THREE.Group();parent.add(group);group.userData.responsive=true;
    const pts:THREE.Vector3[]=[];const count=dense?68:48;
    for(const sign of [-1,1]){
      for(let i=0;i<count;i++){const t=rng();pts.push(new THREE.Vector3(sign*(3.7+t*3.3),-3.8+rng()*1.8+Math.pow(t,1.3)*2.8,-.8+rng()*1.6));}
      foliage(group,sign*5,-4,-1,seed+sign*7,dense?29:22);
      foliage(group,sign*6.3,-2.8,-1.5,seed+sign*12,20);
    }
    flowers(group,pts,seed,.37);
    return group;
  }
  floralBorders(stages[0],18);
  const glowMap=glowTexture();
  function glow(parent:THREE.Object3D,position:[number,number,number],size:number,opacity:number){
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:'#f6d798',transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false}));
    sprite.position.set(...position);sprite.scale.set(size,size,1);parent.add(sprite);return sprite;
  }
  const letterAura=glow(stages[0],[0,-1.4,-.8],8,.28);
  // Fine jewellery-like linework and droplets frame the opening in three dimensions.
  const jewellery=new THREE.Group();jewellery.userData.responsive=true;stages[0].add(jewellery);
  const jewelleryLines:number[]=[];
  const pearls=new THREE.InstancedMesh(new THREE.SphereGeometry(.027,6,4),gold,92);
  let pearlIndex=0;
  for(const side of [-1,1]){
    for(let j=0;j<3;j++){
      const x=side*(3.6+j*.58),top=5.1;
      const length=1.3+j*.67;
      jewelleryLines.push(x,top,-1.5,x,top-length,-1.5);
      for(let k=0;k<13;k++){
        const t=k/12;
        dummy.position.set(x+Math.sin(t*Math.PI*2)*.08,top-length*t,-1.5);
        dummy.scale.setScalar(k===12?2.3:.7);dummy.rotation.set(0,0,0);dummy.updateMatrix();pearls.setMatrixAt(pearlIndex++,dummy.matrix);
      }
    }
  }
  pearls.count=pearlIndex;jewellery.add(pearls);
  const jewelGeometry=new THREE.BufferGeometry();jewelGeometry.setAttribute('position',new THREE.Float32BufferAttribute(jewelleryLines,3));
  jewellery.add(new THREE.LineSegments(jewelGeometry,new THREE.LineBasicMaterial({color:'#d9b873',transparent:true,opacity:.45})));
  const astralOrbit=new THREE.Group();stages[3].add(astralOrbit);astralOrbit.position.set(2.25,.15,-.3);
  const orbitMaterial=new THREE.LineBasicMaterial({color:'#d9b873',transparent:true,opacity:.25});
  for(let i=0;i<2;i++){
    const pts=Array.from({length:121},(_,j)=>{const a=j/120*Math.PI*2;return new THREE.Vector3(Math.cos(a)*2.15,Math.sin(a)*2.15,0);});
    const circle=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),orbitMaterial);circle.rotation.set(.35+i*.7,.55+i*.6,.2);astralOrbit.add(circle);
  }

  const haloMaterial=new THREE.MeshBasicMaterial({color:'#d9b873',transparent:true,opacity:.12,depthWrite:false});
  const halo=makeMesh(new THREE.TorusGeometry(3.25,.005,4,100),haloMaterial,stages[0],[0,-.25,-1.8]);
  const halo2=makeMesh(new THREE.TorusGeometry(3.39,.002,3,100),haloMaterial,stages[0],[0,-.25,-1.8]);
  halo2.rotation.z=.5;
  const envelope=new THREE.Group();envelope.position.set(0,-1.48,1.1);envelope.rotation.set(.13,-.11,-.1);stages[0].add(envelope);
  const paperTexture=stationeryTexture();
  const paper=new THREE.MeshStandardMaterial({color:'#f6eddb',map:paperTexture,roughness:.82,metalness:.03,side:THREE.DoubleSide});
  makeMesh(new THREE.BoxGeometry(3,1.64,.075),paper,envelope);
  const letter=makeMesh(new THREE.BoxGeometry(2.72,1.42,.025),ivory,envelope,[0,.05,-.03]);
  const cardCanvas=document.createElement('canvas');cardCanvas.width=768;cardCanvas.height=400;
  const ctx=cardCanvas.getContext('2d')!;ctx.fillStyle='#f4ecdd';ctx.fillRect(0,0,768,400);ctx.strokeStyle='#b49b63';ctx.lineWidth=1;ctx.strokeRect(25,25,718,350);ctx.textAlign='center';ctx.fillStyle='#6f654b';ctx.font='italic 36px Georgia';ctx.fillText('Together, forever',384,130);ctx.font='54px Georgia';ctx.fillText(`${wedding.bride} & ${wedding.groom}`,384,220);ctx.font='19px Georgia';ctx.fillText(wedding.dateLabel,384,300);
  const cardTexture=new THREE.CanvasTexture(cardCanvas);
  makeMesh(new THREE.PlaneGeometry(2.68,1.4),new THREE.MeshStandardMaterial({map:cardTexture,roughness:.9}),letter,[0,0,.016]);
  function triangle(points:number[],mat:THREE.Material,parent:THREE.Object3D,z:number){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geometry.setIndex([0,1,2]);geometry.computeVertexNormals();const m=makeMesh(geometry,mat,parent,[0,0,z]);return m;}
  const foldedPaper=new THREE.MeshStandardMaterial({color:'#ded1b7',roughness:.9,side:THREE.DoubleSide});
  triangle([-1.5,-.82,0,-1.5,.82,0,.28,-.3,0],foldedPaper,envelope,.066);
  triangle([1.5,-.82,0,-.28,-.3,0,1.5,.82,0],paper,envelope,.067);
  triangle([-1.5,-.82,0,1.5,-.82,0,0,.13,0],paper,envelope,.073);
  const flap=new THREE.Group();flap.position.set(0,.82,.09);envelope.add(flap);
  triangle([-1.5,0,0,0,-1.04,0,1.5,0,0],new THREE.MeshStandardMaterial({color:'#f1e1c3',roughness:.76,side:THREE.DoubleSide}),flap,0);
  const seal=new THREE.Group();seal.position.set(0,-.19,.16);envelope.add(seal);
  const wax=new THREE.MeshStandardMaterial({color:'#7e1f31',roughness:.33,metalness:.2});
  const sealMesh=makeMesh(new THREE.CylinderGeometry(.27,.265,.065,40),wax,seal);sealMesh.rotation.x=Math.PI/2;
  const sealEdge=makeMesh(new THREE.TorusGeometry(.20,.012,5,28),new THREE.MeshStandardMaterial({color:'#c47761',roughness:.4,metalness:.35}),seal,[0,0,.033]);
  const sealC=document.createElement('canvas');sealC.width=128;sealC.height=128;const sc=sealC.getContext('2d')!;sc.fillStyle='#dcb08a';sc.textAlign='center';sc.font='italic 58px Georgia';sc.fillText(wedding.initials.replaceAll(' ',''),64,82);const sealTexture=new THREE.CanvasTexture(sealC);
  makeMesh(new THREE.PlaneGeometry(.3,.3),new THREE.MeshBasicMaterial({map:sealTexture,transparent:true}),seal,[0,0,.036]);
  const fragments=new THREE.Group();envelope.add(fragments);
  for(let i=0;i<10;i++){const m=makeMesh(new THREE.TetrahedronGeometry(.085,0),wax,fragments,[0,-.19,.2]);m.userData.angle=i*Math.PI*2/10;}fragments.visible=false;
  const borderGeometry=new THREE.EdgesGeometry(new THREE.BoxGeometry(2.94,1.58,.076));envelope.add(new THREE.LineSegments(borderGeometry,new THREE.LineBasicMaterial({color:'#a69470',transparent:true,opacity:.48})));
  const giltLines:number[]=[];
  for(const inset of [.075,.11]){
    const x=1.5-inset,y=.82-inset,z=.13;
    giltLines.push(-x,-y,z,x,-y,z,x,-y,z,x,y,z,x,y,z,-x,y,z,-x,y,z,-x,-y,z);
  }
  const giltGeometry=new THREE.BufferGeometry();giltGeometry.setAttribute('position',new THREE.Float32BufferAttribute(giltLines,3));
  envelope.add(new THREE.LineSegments(giltGeometry,new THREE.LineBasicMaterial({color:'#ae8a4c',transparent:true,opacity:.7})));
  onProgress(22);
  // Dawn: botanical rows, layers of mist and translucent shafts of light.
  floralBorders(stages[1],44,true);
  const rng=randomGenerator(88);
  const gardenTree=new THREE.Group();stages[1].add(gardenTree);
  for(const sign of [-1,1])for(let i=0;i<6;i++){
    const z=-i*3;const x=sign*(4.5+i*.14);
    const trunk=makeMesh(new THREE.CylinderGeometry(.09,.16,8,6),new THREE.MeshStandardMaterial({color:'#4a5945',roughness:1}),gardenTree,[x,0,z]);trunk.rotation.z=sign*-.1;
    foliage(gardenTree,x,-.5,z,44+i*7+(sign+1)*9,18);
    const canopy=makeMesh(new THREE.IcosahedronGeometry(1.7,1),new THREE.MeshStandardMaterial({color:i%2?'#3c594a':'#61715a',roughness:1,flatShading:true}),gardenTree,[x+sign*.3,4,z]);canopy.scale.set(1.3,.8,1);
  }
  const rays=new THREE.Group();stages[1].add(rays);
  for(let i=0;i<6;i++){
    const mat=new THREE.ShaderMaterial({uniforms:{strength:{value:.045}},vertexShader:'varying vec2 uvRay;void main(){uvRay=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float strength;varying vec2 uvRay;void main(){float a=pow(sin(uvRay.x*3.14159265),2.)*sin(uvRay.y*3.14159265)*strength;gl_FragColor=vec4(.95,.82,.59,a);}',transparent:true,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false});
    const ray=makeMesh(new THREE.PlaneGeometry(.5+i*.22,18),mat,rays,[-5+i*2.1,4,-7-i*.5]);ray.rotation.z=-.46;
  }
  const sun=makeMesh(new THREE.SphereGeometry(1.1,20,12),new THREE.MeshBasicMaterial({color:'#ffdfb3'}),stages[1],[-3.4,4,-15]);
  sun.scale.z=.2;glow(stages[1],[-3.4,4,-14.8],11,.37);
  // The arch blossoms as the camera approaches.
  const arch=new THREE.Group();stages[2].add(arch);
  const archCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(-3.8,-5,0),new THREE.Vector3(-3.9,0,0),new THREE.Vector3(-2.7,3,0),new THREE.Vector3(0,4,0),new THREE.Vector3(2.7,3,0),new THREE.Vector3(3.9,0,0),new THREE.Vector3(3.8,-5,0)]);
  const tube=makeMesh(new THREE.TubeGeometry(archCurve,60,.048,5,false),gold,arch);
  const archPoints:THREE.Vector3[]=[];
  for(let i=0;i<156;i++){const p=archCurve.getPoint(i/155);p.add(new THREE.Vector3((rng()-.5)*.8,(rng()-.5)*.5,(rng()-.5)*.65));archPoints.push(p);}
  const blossoms=new THREE.Group();arch.add(blossoms);flowers(blossoms,archPoints,72,.38);
  floralBorders(stages[2],66);
  // Polished, interlocked gold rings, lit by an environment generated locally.
  const rings=new THREE.Group();rings.position.set(2.25,.15,1);stages[3].add(rings);
  const ringGeometry=new THREE.TorusGeometry(1.02,.105,14,72);
  const ring1=makeMesh(ringGeometry,gold,rings,[-.5,.18,0]);ring1.rotation.set(.45,.45,-.45);
  const ring2=makeMesh(ringGeometry,gold,rings,[.55,-.12,.15]);ring2.rotation.set(-.25,-.5,.5);
  const diamondMaterial=new THREE.MeshPhysicalMaterial({color:'#fff8e8',metalness:.15,roughness:.07,transmission:low||touchDevice?0:.5,thickness:.3,ior:2.2,envMapIntensity:2.4});
  const diamond=makeMesh(new THREE.OctahedronGeometry(.23,0),diamondMaterial,ring2,[0,1.1,0]);diamond.rotation.z=.35;
  makeMesh(new THREE.CylinderGeometry(.12,.08,.2,6),gold,ring2,[0,1,0]);
  const ringLight=new THREE.PointLight('#f9de94',45,15,1.5);ringLight.position.set(2,1,3);stages[3].add(ringLight);

  onProgress(50);
  const gallery=createGallery(stages[4],gold,low);
  // Night lanterns: one instanced body mesh and one glow sprite mesh.
  const lanternCount=190;
  const lanternMaterial=new THREE.MeshStandardMaterial({color:'#ffd395',emissive:'#eab36a',emissiveIntensity:1.3,transparent:true,opacity:.55,roughness:.85});
  const lanterns=new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,8),lanternMaterial,lanternCount);stages[5].add(lanterns);
  const lanternData=Array.from({length:lanternCount},()=>({x:(rng()-.5)*27,y:rng()*18-8,z:-rng()*28,s:.07+rng()*.14,speed:.15+rng()*.4}));
  const lanternSpeed=new Float32Array(lanternCount);
  lanternData.forEach((l,i)=>{
    dummy.position.set(l.x,l.y,l.z);dummy.rotation.set(0,0,0);dummy.scale.set(l.s,l.s*1.45,l.s);dummy.updateMatrix();lanterns.setMatrixAt(i,dummy.matrix);lanternSpeed[i]=l.speed;
  });
  lanterns.geometry.setAttribute('aLanternSpeed',new THREE.InstancedBufferAttribute(lanternSpeed,1));
  const lanternTime={value:0};
  lanternMaterial.onBeforeCompile=shader=>{
    shader.uniforms.uLanternTime=lanternTime;
    shader.vertexShader='uniform float uLanternTime;attribute float aLanternSpeed;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
        float baseY=instanceMatrix[3].y;
        transformed.y+=(mod(baseY+uLanternTime*aLanternSpeed+10.0,20.0)-10.0-baseY)/instanceMatrix[1].y;
        transformed.x+=sin(uLanternTime*.2+baseY*3.0)*.3/instanceMatrix[0].x;
      #endif`);
  };
  lanterns.frustumCulled=false;
  const moon=makeMesh(new THREE.SphereGeometry(.55,24,16),new THREE.MeshBasicMaterial({color:'#f9e9bf'}),stages[5],[3.5,4,-12]);moon.scale.z=.3;
  glow(stages[5],[3.5,4,-11.8],5,.22);
  floralBorders(stages[6],208);
  glow(stages[6],[0,1,-4],12,.16);
  // A single shader-driven particle field follows the camera along the whole curve.
  const dustCount=950;
  const dustGeometry=new THREE.BufferGeometry();const dustPositions=new Float32Array(dustCount*3);const dustSizes=new Float32Array(dustCount);const dustSeed=new Float32Array(dustCount);
  for(let i=0;i<dustCount;i++){dustPositions.set([(rng()-.5)*23,(rng()-.5)*15,(rng()-.5)*30],i*3);dustSizes[i]=rng();dustSeed[i]=rng()*6.28;}
  dustGeometry.setAttribute('position',new THREE.BufferAttribute(dustPositions,3));dustGeometry.setAttribute('aSize',new THREE.BufferAttribute(dustSizes,1));dustGeometry.setAttribute('aSeed',new THREE.BufferAttribute(dustSeed,1));
  const dustMaterial=new THREE.ShaderMaterial({
    uniforms:{time:{value:0},ratio:{value:renderer.getPixelRatio()},petal:{value:0},color:{value:new THREE.Color('#dcc38e')}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`uniform float time;uniform float ratio;uniform float petal;attribute float aSize;attribute float aSeed;varying float vOpacity;varying float vSeed;void main(){vec3 p=position;p.x+=sin(time*.16+aSeed+p.y)*.65;p.y=mod(p.y+time*(.035+petal*.12)+8.,16.)-8.;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(28.,(1.5+aSize*(3.+petal*20.))*ratio*10./max(2.,-mv.z));vOpacity=(.15+aSize*.65)*smoothstep(0.,3.,-mv.z);vSeed=aSeed;}`,
    fragmentShader:`uniform vec3 color;uniform float petal;varying float vOpacity;varying float vSeed;void main(){vec2 uv=gl_PointCoord-.5;float d=length(uv);float round=pow(max(0.,1.-d*2.),2.);float shape=smoothstep(.48,.1,length(uv*vec2(1.,1.7)));float a=mix(round,shape,petal*.65)*vOpacity;gl_FragColor=vec4(mix(color,vec3(.96,.75,.67),petal*.65),a);}`,
  });
  const dust=new THREE.Points(dustGeometry,dustMaterial);dust.frustumCulled=false;scene.add(dust);
  // Ballistic fireworks: no per-frame buffers, all motion is calculated on the GPU.
  const fireCount=1500;
  const fireGeometry=new THREE.BufferGeometry();const firePositions=new Float32Array(fireCount*3),directions=new Float32Array(fireCount*3),seeds=new Float32Array(fireCount),fireColors=new Float32Array(fireCount*3);
  const origins=[[-4,2,-1],[3.8,3,-2],[-2,4.3,-4],[5,-.5,-2],[-5,-1,-3]];
  for(let i=0;i<fireCount;i++){const burst=i%5;firePositions.set(origins[burst],i*3);const theta=rng()*Math.PI*2,phi=Math.acos(2*rng()-1),v=1+rng()*2.2;directions.set([Math.sin(phi)*Math.cos(theta)*v,Math.sin(phi)*Math.sin(theta)*v,Math.cos(phi)*v*.45],i*3);seeds[i]=burst*.91;color.set(i%3===0?'#edb8ad':i%3===1?'#ead4a0':'#f7ebcd');fireColors.set([color.r,color.g,color.b],i*3);}
  fireGeometry.setAttribute('position',new THREE.BufferAttribute(firePositions,3));fireGeometry.setAttribute('direction',new THREE.BufferAttribute(directions,3));fireGeometry.setAttribute('seed',new THREE.BufferAttribute(seeds,1));fireGeometry.setAttribute('color',new THREE.BufferAttribute(fireColors,3));
  const fireMaterial=new THREE.ShaderMaterial({uniforms:{time:{value:0},ratio:{value:renderer.getPixelRatio()}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexColors:true,
    vertexShader:`uniform float time;uniform float ratio;attribute vec3 direction;attribute float seed;varying float alpha;varying vec3 vColor;void main(){float age=mod(time*.6+seed,4.5);vec3 p=position+direction*age*.58;p.y-=.18*age*age;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(2.+3.*(1.-age/4.5))*ratio*10./max(3.,-mv.z);alpha=smoothstep(0.,.16,age)*(1.-smoothstep(.6,3.9,age));vColor=color;}`,
    fragmentShader:`varying float alpha;varying vec3 vColor;void main(){float d=length(gl_PointCoord-.5);float a=pow(max(0.,1.-d*2.),1.7)*alpha;gl_FragColor=vec4(vColor,a);}`,
  });
  const fireworks=new THREE.Points(fireGeometry,fireMaterial);fireworks.frustumCulled=false;stages[6].add(fireworks);
  let composer:Composer|null=null;let bloomLoading=false;
  function disposeComposer(){if(!composer)return;composer.passes.forEach(pass=>pass.dispose());composer.dispose();composer=null;}
  async function enableBloom(){
    if(low||touchDevice||composer||disposed||bloomLoading)return;bloomLoading=true;
    const [{EffectComposer},{RenderPass},{UnrealBloomPass},{OutputPass}]=await Promise.all([import('three/addons/postprocessing/EffectComposer.js'),import('three/addons/postprocessing/RenderPass.js'),import('three/addons/postprocessing/UnrealBloomPass.js'),import('three/addons/postprocessing/OutputPass.js')]);
    bloomLoading=false;if(disposed||low)return;
    composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.18,.5,1.4));composer.addPass(new OutputPass());composer.setSize(innerWidth,innerHeight);
  }
  // Postprocessing is a separate lazy chunk, never required by the first frame.
  if(!low)void enableBloom().catch(()=>{/* The base renderer works without postprocessing. */});
  const warmedStages=new Set<number>([0]);let warming=false,warmIdle:number|undefined;
  function warmNextScene(index:number){
    if(disposed||warming||warmedStages.has(index)||index>6||!renderer.extensions.has('KHR_parallel_shader_compile')||!('requestIdleCallback' in window))return;
    warming=true;
    warmIdle=window.requestIdleCallback(()=>{
      warmIdle=undefined;if(disposed){warming=false;return;}
      const visible=stages.map(group=>group.visible);
      const jobs:Promise<unknown>[]=[];
      try {
        stages.forEach((group,i)=>{group.visible=i===index;});
        jobs.push(renderer.compileAsync(scene,camera));
        stages.forEach((group,i)=>{group.visible=i===index||visible[i];});
        jobs.push(renderer.compileAsync(scene,camera));
        warmedStages.add(index);
      } catch {} finally {stages.forEach((group,i)=>{group.visible=visible[i];});}
      void Promise.all(jobs).catch(()=>{}).finally(()=>{warming=false;});
    },{timeout:1000});
  }
  const colorA=new THREE.Color(),colorB=new THREE.Color();
  function colorAt(index:number,field:0|1|2,t:number){return colorA.set(palette[index][field]).lerp(colorB.set(palette[Math.min(6,index+1)][field]),t);}
  let renderWidth=innerWidth;
  function resize(){if(disposed)return;
    if(document.activeElement?.matches('input,textarea,select')&&innerWidth===renderWidth)return;
    renderWidth=innerWidth;camera.aspect=innerWidth/innerHeight;camera.fov=mobile()?49:43;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer?.setSize(innerWidth,innerHeight);
    stages.forEach(group=>{group.children.forEach(child=>{if(child.userData.responsive)child.scale.x=mobile()?.49:1;});});
    arch.scale.set(mobile()?.55:1,mobile()?.85:1,1);
    rings.position.set(mobile()?.55:2.25,mobile()?2.15:.15,1);rings.scale.setScalar(mobile()?.72:1);
    astralOrbit.position.copy(rings.position);astralOrbit.position.z-=1;astralOrbit.scale.setScalar(mobile()?.72:1);
    envelope.scale.setScalar(mobile()?.88:1.07);envelope.position.y=mobile()?-1.62:-1.5;
    halo.scale.setScalar(mobile()?.7:1);halo2.scale.setScalar(mobile()?.7:1);
  }
  resize();
  let elapsed=0,slowFrames=0,frameWindow=0,frameTime=0;
  const viewRotation=new THREE.Quaternion();let viewReady=false;
  function animate(deltaMs:number){
    if(paused||disposed)return;
    const dt=clamp(deltaMs/1000,.001,.064);elapsed+=dt;
    progress=THREE.MathUtils.damp(progress,targetProgress,14,dt);
    mouse.x=THREE.MathUtils.damp(mouse.x,pointer.x,3,dt);mouse.y=THREE.MathUtils.damp(mouse.y,pointer.y,3,dt);
    const stage=progress*6,index=Math.min(5,Math.floor(stage)),blend=smooth(.12,.88,stage-index);
    path.getPoint(progress,cameraPosition);path.getPoint(Math.min(.9999,progress+.012),lookPosition);
    if(progress>.998){lookPosition.copy(cameraPosition);lookPosition.z-=1;}
    camera.position.copy(cameraPosition);camera.position.x+=mouse.x*.11;camera.position.y-=mouse.y*.07;
    camera.lookAt(lookPosition.x+mouse.x*.04,lookPosition.y-mouse.y*.025,lookPosition.z);
    sky.position.copy(camera.position);key.position.z=camera.position.z+8;key.target.position.set(0,0,camera.position.z-10);key.target.updateMatrixWorld();point.position.z=camera.position.z-4;
    skyMaterial.uniforms.top.value.copy(colorAt(index,0,blend));skyMaterial.uniforms.bottom.value.copy(colorAt(index,1,blend));
    (scene.fog as THREE.FogExp2).color.copy(colorAt(index,2,blend));(scene.fog as THREE.FogExp2).density=THREE.MathUtils.lerp(palette[index][3],palette[index+1][3],blend);
    stages.forEach((group,i)=>{group.visible=Math.abs(stage-i)<.88;});
    openTarget=Math.max(openTarget,smooth(.005,.09,progress));opening=THREE.MathUtils.damp(opening,openTarget,3,dt);
    envelope.position.x=Math.sin(elapsed*.45)*.055;envelope.position.y=(mobile()?-1.62:-1.5)+Math.sin(elapsed*.8)*.065;
    envelope.rotation.z=-.1+Math.sin(elapsed*.5)*.025;envelope.rotation.y=-.11+mouse.x*.1;
    flap.rotation.x=-opening*Math.PI*.9;
    letter.position.y=.05+smooth(.25,1,opening)*2.1;letter.position.z=-.03+opening*.18;
    seal.visible=opening<.14;fragments.visible=opening>.08&&opening<.85;
    fragments.children.forEach((f,i)=>{const a=f.userData.angle;f.position.set(Math.cos(a)*opening*2,-.19+Math.sin(a)*opening*2-opening*opening,opening*.7);f.rotation.set(opening*i,opening*i*.6,opening*i*.4);f.scale.setScalar(1-opening);});
    sealEdge.rotation.z=elapsed*.02;letterAura.material.opacity=.24+Math.sin(elapsed*.6)*.035;
    jewellery.rotation.z=Math.sin(elapsed*.2)*.008;astralOrbit.rotation.y=elapsed*.055;
    const bloomScale=.68+.32*smooth(.9,1.9,stage);blossoms.scale.setScalar(bloomScale);tube.scale.setScalar(.99);
    rings.rotation.y=elapsed*.16+mouse.x*.13;rings.rotation.z=Math.sin(elapsed*.3)*.12;ring1.rotation.z=-.45+Math.sin(elapsed*.25)*.1;diamond.rotation.y=elapsed*.3;
    if(stage>3.1&&stage<4)gallery.preload();
    if(stage>=3.55&&stage<5){
      gallery.update(Math.max(0,stage-4),camera,smooth(3.55,4,stage));
      camera.rotateY(-mouse.x*.012);camera.rotateX(-mouse.y*.008);
      sky.position.copy(camera.position);
    }
    stages[4].visible=stage>3.55&&stage<5.05;
    warmNextScene(Math.min(6,Math.floor(stage)+1));
    if(!viewReady){viewRotation.copy(camera.quaternion);viewReady=true;}
    else viewRotation.slerp(camera.quaternion,1-Math.exp(-14*dt));
    camera.quaternion.copy(viewRotation);
    lanternTime.value=elapsed;
    dust.position.z=camera.position.z-10;dustMaterial.uniforms.time.value=elapsed;dustMaterial.uniforms.petal.value=Math.max(0,1-Math.abs(stage-1)*.8);fireMaterial.uniforms.time.value=elapsed;
    composer?.render();if(!composer)renderer.render(scene,camera);
    // Lower quality after a sustained slow window, with no renderer recreation.
    if(quality==='auto'&&!low&&elapsed>3){frameWindow++;frameTime+=dt;if(dt>.028)slowFrames++;if(frameWindow>=180){if(slowFrames>90&&frameTime>5)setQuality('low');frameWindow=0;frameTime=0;slowFrames=0;}}

  }
  function setQuality(value:string){
    low=value==='low'||(value==='auto'&&hardwareLow);quality=value;
    renderer.setPixelRatio(Math.min(devicePixelRatio,low?1.5:2));resize();dust.geometry.setDrawRange(0,low?Math.min(280,dustCount):dustCount);fireGeometry.setDrawRange(0,low?Math.min(400,fireCount):fireCount);lanterns.count=low?Math.min(80,lanternCount):lanternCount;
    if(low){disposeComposer();}else void enableBloom().catch(()=>{});
    dustMaterial.uniforms.ratio.value=renderer.getPixelRatio();fireMaterial.uniforms.ratio.value=renderer.getPixelRatio();
  }
  const lost=(event:Event)=>{event.preventDefault();onLost();};canvas.addEventListener('webglcontextlost',lost);
  window.addEventListener('resize',resize,{passive:true});
  setQuality(quality);onProgress(100);animate(1000/60);
  return {
    get low(){return low;},
    tick:animate,resize,
    setProgress(value){targetProgress=clamp(value,0,1);},
    setPointer(x,y){pointer={x,y};},
    openEnvelope(){openTarget=1;},
    setQuality,
    setPaused(value){paused=value;},
    dispose(){if(disposed)return;disposed=true;if(warmIdle!==undefined)window.cancelIdleCallback(warmIdle);window.removeEventListener('resize',resize);canvas.removeEventListener('webglcontextlost',lost);disposeComposer();
      const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();scene.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.geometry)geometries.add(mesh.geometry);if(mesh.material){(Array.isArray(mesh.material)?mesh.material:[mesh.material]).forEach(m=>{materials.add(m);const map=(m as THREE.MeshStandardMaterial).map;if(map)textures.add(map);});}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());glowMap.dispose();paperTexture.dispose();envMap.dispose();renderer.dispose();
    },
  };
}
