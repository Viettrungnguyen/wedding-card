import * as THREE from 'three';

/** A curled, cupped surface instead of the usual low-poly sphere petals. */
export function rosePetalGeometry(segments = 8) {
  // A closed, gently cupped petal catches light on both its face and its edge.
  const geometry = new THREE.SphereGeometry(1,segments+2,segments);
  geometry.scale(.56,.77,.135);geometry.translate(0,.42,0);
  const positions=geometry.attributes.position;
  const colors:number[]=[];
  const base=new THREE.Color('#ddbdac'),tip=new THREE.Color('#fff7eb');
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    positions.setZ(i,z+.24*y*y+.12*x*x);
    const c=base.clone().lerp(tip,THREE.MathUtils.clamp((y+.35)/1.55,.2,1));colors.push(c.r,c.g,c.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();return geometry;
}

export function botanicalLeafGeometry() {
  const shape = new THREE.Shape();shape.moveTo(0, 0);
  shape.bezierCurveTo(-.3, .43, -.34, 1.04, 0, 1.65);
  shape.bezierCurveTo(.34, 1.04, .3, .43, 0, 0);
  const geometry = new THREE.ShapeGeometry(shape, 8);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i);
    positions.setZ(i, Math.sin(y * 1.8) * .12 + Math.abs(x) * .35);
  }
  geometry.computeVertexNormals();return geometry;
}

export function glowTexture() {
  const canvas = document.createElement('canvas');canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,240,206,.9)');gradient.addColorStop(.12, 'rgba(255,224,169,.55)');
  gradient.addColorStop(.4, 'rgba(221,174,94,.16)');gradient.addColorStop(1, 'rgba(180,135,65,0)');
  ctx.fillStyle = gradient;ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function stationeryTexture() {
  const canvas = document.createElement('canvas');canvas.width = 768;canvas.height = 432;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ede3cf';ctx.fillRect(0, 0, 768, 432);
  let seed = 41;
  for (let i = 0; i < 9000; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const x = (seed >>> 0) % 768;
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    ctx.fillStyle = i % 2 ? 'rgba(108,84,48,.035)' : 'rgba(255,255,255,.18)';
    ctx.fillRect(x, (seed >>> 0) % 432, 1.4, 1);
  }
  ctx.strokeStyle = '#bb9a5c';ctx.lineWidth = 1.1;
  ctx.strokeRect(18, 18, 732, 396);ctx.strokeStyle = '#cfb57f';ctx.strokeRect(24, 24, 720, 384);
  for (const [x, y, sx, sy] of [[38,38,1,1],[730,38,-1,1],[38,394,1,-1],[730,394,-1,-1]]) {
    ctx.save();ctx.translate(x,y);ctx.scale(sx,sy);ctx.strokeStyle='#ad8950';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(0,55);ctx.bezierCurveTo(0,18,18,0,55,0);ctx.stroke();
    for(let j=0;j<4;j++){ctx.beginPath();ctx.ellipse(8+j*7,32-j*7,3,9,-.65,0,Math.PI*2);ctx.stroke();}ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);texture.colorSpace = THREE.SRGBColorSpace;return texture;
}
