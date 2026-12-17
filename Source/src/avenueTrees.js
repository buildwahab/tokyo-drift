import * as T from 'three/webgpu'
import {texture,smoothstep,normalView,positionViewDirection} from 'three/tsl'
import {canvasMap,rng,V,tau,clamp} from './kit.js'

// Leaves and petals are arranged in branching clusters. The same texture
// coordinates are used on dozens of oriented sprays per tree prototype.
export function leaflets(cherry){
 const rand=rng(cherry?2701:330)
 return canvasMap(512,512,c=>{
  c.lineCap='round'
  function twig(x,y,a,length,k){
   const dx=Math.cos(a),dy=Math.sin(a),ex=x+dx*length,ey=y+dy*length
   c.strokeStyle=cherry?'#5b3f3bb3':'#45442399';c.lineWidth=.45*k
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+length*.65*dx,y+length*.33*dy,ex,ey);c.stroke()
   if(k>1)for(let i=-1;i<2;i++)twig(ex,ey,a+i*(.46+rand()*.56),length*(.43+rand()*.4),k-1)
   if(k>3)return
   const count=cherry?Math.floor(18+rand()*17):Math.floor(9+rand()*12)
   const lush=rand()
   for(let m=0;m<count;m++){
    const radius=18+rand()*48,angle=rand()*tau,px=ex+Math.cos(angle)*radius*rand(),py=ey+Math.sin(angle)*radius*rand()
    const tint=cherry?(lush>.56?['#e0b1bf','#b49a9b','#dbbac6','#dfc0c0']:['#efe4f1','#fff7f7','#f9dfe9','#fcc9db','#fff8f3']):(lush>.42?['#788354','#769253','#4c6542','#536d48']:['#d6de81','#a1aa68','#a0b85f','#d3d86a','#c4d982'])
    c.save();c.translate(px,py);c.rotate(rand()*tau);c.scale(.39,.39)
    c.fillStyle=tint[Math.floor(rand()*tint.length)]
    if(cherry){
     for(let j=0;j<5;j++){
      c.rotate(1.257);c.beginPath();c.ellipse(0,-4,3.2,4.8,0,0,tau);c.fill()
     }
     c.fillStyle='#bd7376';c.fillRect(-1.8,-1.8,3.6,3.6)
    }else{
     c.beginPath();c.moveTo(0,16);c.quadraticCurveTo(18,-2,0,-21);c.quadraticCurveTo(-16,0,0,16);c.fill()
     c.strokeStyle='#25380b44';c.lineWidth=1.6;c.beginPath();c.moveTo(0,13);c.lineTo(0,-15);c.stroke()
    }
    c.restore()
   }
  }
  for(let i=0;i<7;i++)twig(232+rand()*53,230+rand()*42,i*tau/7+rand(),47+rand()*26,4)
  twig(245,252,4.57,27,4)
  c.globalCompositeOperation='destination-in'
  const mask=c.createRadialGradient(256,256,187,256,256,251)
  mask.addColorStop(0,'white');mask.addColorStop(1,'#fff0');c.fillStyle=mask;c.fillRect(0,0,512,512)
 })
}
export function geometry(type='AvenueTriangles'){
 const positions=[],colors=[],tex=[],index=[]
 const color=new T.Color()
 function push(p,c,g,u=0,v=0){
  positions.push(p.x,p.y,p.z);color.set(c);colors.push(color.r*g,color.g*g,color.b*g);tex.push(u,v)
 }
 function branch(a,b,r1,r2,sides=5,col=0x493b34){
  const axis=b.clone().sub(a).normalize(),vx=V(1,0,0).cross(axis).normalize(),vz=vx.clone().cross(axis)
  let k=positions.length/3
  for(let i=0;i<sides;i++){
   const theta=i*tau/sides,v=vx.clone().multiplyScalar(Math.cos(theta)).addScaledVector(vz,Math.sin(theta))
   const gain=1+.24*Math.cos(theta*3)
   push(a.clone().addScaledVector(v,r1),col,gain)
   push(b.clone().addScaledVector(v,r2),col,gain)
   const p=k+2*i,q=k+2*((i+1)%sides)
   index.push(p,p+1,q,q,p+1,q+1)
  }
 }
 function card(p,width,height,angle,tilt,c,g){
  const k=positions.length/3
  const l=V(Math.cos(angle),0,-Math.sin(angle)).multiplyScalar(width*.5)
  const up=V(Math.sin(angle)*Math.sin(tilt),Math.cos(tilt),Math.cos(angle)*Math.sin(tilt)).multiplyScalar(height*.5)
  for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]])
   push(p.clone().addScaledVector(l,s).addScaledVector(up,t),c,g*(1+t*.22),(s+1)*.5,(t+1)*.5)
  index.push(k,k+1,k+2,k,k+2,k+3)
 }
 function finish(){
  const geo=new T.BufferGeometry();geo.type=type
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));geo.setIndex(index);geo.computeVertexNormals()
  return geo
 }
 return {branch,card,finish}
}
function specimen(sakura,seed){
 const r=rng(seed),timber=geometry(),leaves=geometry()
 const spread=sakura?4.54:2.63
 function point(a,dist,y){return V(Math.cos(a)*dist,y,Math.sin(a)*dist)}
 function crown(p,a,young){
  const size=(sakura?1.71:1.78)*(.72+.49*r())
  for(let i=0;i<4;i++){
   const angle=a+1.57*i+r()*.76
   const q=p.clone().add(point(angle,size*(.12+r()*.21),r()*.95-.47))
   const tint=sakura?[0xfff7f4,0xffffff,0xfffeff,0xffdfe6]:[0xc0c88f,0x83ad77,0xd9e979,0x96c471]
   const gain=(sakura?1.22:1.18)*clamp((p.y-1.75)/4.45,.44,1.14)*(.77+r()*.48)
   leaves.card(q,size*1.35,size,angle,(r()-.38)*2.57,tint[Math.floor(4*r())],gain)
  }
 }
 const root=V(0,-.3,0),elbow=V(r()*.33,1.03,-.08),fork=V(r()*.75,1.98+r()*.94,-.32)
 timber.branch(root,elbow,.28,.184,9);timber.branch(elbow,fork,.185,.123,8)
 for(let k=0;k<9;k++){
  const a=k*2.4+r()*1.76,g=k/9
  const P=fork.clone().add(point(a,(.66+r()*.75)*(1-.45*g),.48+1.03*g))
  const Q=point(a,spread*(.91-.77*g),4.11+g*3+r())
  timber.branch(fork,P,.132-g*.053,.067)
  timber.branch(P,Q,.065,.032)
  for(let i=-1;i<=1;i++){
   const t=a+i*(.63+r()*.86)
   const base=i===1?P:Q,tip=base.clone().add(point(t,.43+r()*1.16,.48+r()*1.34))
   timber.branch(base,tip,.036,.011,4)
   for(let s of [-1,1]){
    const bud=tip.clone().add(point(t+s*.9,.36+r()*.63,r()*.78))
    timber.branch(tip,bud,.012,.005,3)
    crown(bud,t,true)
   }
   crown(tip,a,false)
  }
 }
 return [timber.finish(),leaves.finish()]
}
export function avenueTrees(){
 const wood=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide})
 const leaf=[false,true].map(cherry=>{
  const m=new T.MeshBasicNodeMaterial({map:leaflets(cherry),vertexColors:true,side:T.DoubleSide,alphaTest:.39})
  m.opacityNode=texture(m.map).a.mul(smoothstep(.14,.48,normalView.dot(positionViewDirection).abs()))
  return m
 })
 const prototypes=[specimen(false,1433),specimen(true,3966)]
 return {wood,leaf,prototypes}
}
