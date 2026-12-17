import {streetscape} from './pavement.js'
import * as T from 'three/webgpu'
import {batch,canvasMap,panel,rng,concrete,tau} from './kit.js'
import {boulevard,xs,zs,widthsX,widthsZ} from './route.js'

import {fixtures} from './bayKit.js'

// Each fixture is baked from the evaluated Blender geometry in bay.py. Merge
// repeated props per district, so the browser submits one draw per material.
export function serviceKit(parent,name){
 const vertices=[],colors=[],tint=new T.Color()
 function add(key,x,y,z,a=0){
  const data=fixtures[key],c=Math.cos(a),s=Math.sin(a)
  for(let i=0;i<data.length;){
   tint.setHex(data[i++])
   for(let n=0;n<3;n++){
    const dx=data[i++]*.0001,dy=data[i++]*.0001,dz=data[i++]*.0001
    vertices.push(x+dx*c+dz*s,y+dy,z-dx*s+dz*c)
    colors.push(tint.r,tint.g,tint.b)
   }
  }
 }
 add.finish=()=>{
  const geo=new T.BufferGeometry()
  geo.type='ServiceGeometry'
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const object=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,metalness:.29,roughness:.42}))
  object.receiveShadow=true;object.name=name
  parent.add(object)
 }
 return add
}
export function emergency(){
 return canvasMap(384,128,c=>{
  c.fillStyle='#bf241f';c.fillRect(0,0,384,128)
  c.font='bold 81px "Yu Gothic",sans-serif';c.textAlign='center';c.fillStyle='#fff'
  c.fillText('消 火 栓',192,84);c.font='bold 22px Arial';c.fillText('FIRE HYDRANT',192,115)
 })
}
function direction(title,subtitle,index){
 return canvasMap(768,256,(c,w,h)=>{
  c.fillStyle='#104984';c.fillRect(0,0,w,h)
  c.strokeStyle='#f0fff5';c.lineWidth=6;c.strokeRect(8,8,w-16,h-16)
  c.fillStyle='#f0fff5';c.textAlign='center'
  c.font='bold 90px "Yu Gothic",sans-serif';c.fillText(title,438,117,449)
  c.font='bold 49px Arial';c.fillText(subtitle,438,178)
  c.lineWidth=4;c.beginPath();c.arc(110,86,54,0,tau);c.stroke()
  c.font='bold 59px Arial';c.fillText(index,110,107)
  c.font='bold 31px Arial';c.fillText('都 道',110,206)
  c.font='bold 88px Arial';c.fillText('↑',693,139)
  c.fillRect(248,209,374,5)
 })
}
function stripeMat(){
 const r=rng(15152),map=canvasMap(128,256,(c,w,h)=>{
  const d=c.createImageData(w,h)
  for(let i=0;i<w*h;i++){
   const a=(r()<.065?.02:.38+r()*.62)*(i%w<3||i%w>125?.48:1)
   d.data.set([255,255,255,Math.round(a*230)],i*4)
  }
  c.putImageData(d,0,0)
 })
 const paint=new T.MeshStandardNodeMaterial({map,transparent:true,depthWrite:false,roughness:.63})
 paint.name='Marking';return paint
}
export function roads(world){
 const drains=serviceKit(world,'Galvanized storm grates')
 const marks=batch(world,stripeMat(),new T.PlaneGeometry().rotateX(-Math.PI/2))
 const post=batch(world),poles=batch(world,new T.MeshStandardMaterial(),new T.CylinderGeometry(.5,.5,1,10))
 const lamps=batch(world,new T.MeshBasicMaterial({color:new T.Color(3,3,3)}),new T.CylinderGeometry(.5,.5,1,16))
 const steel=0x747978,white=0xe6e5d9,yellow=0xf39528
 function straight(along,u,v1,v2,w){
  const sign=along?1:-1
  function mark(a,b,width,length,col=white,angle=0){
   marks(along?u+a:b,.011,along?b:u+a,width,1,length,col,along?angle:angle+Math.PI/2)
  }
  for(const side of [-1,1]){
   for(let d=v1;d<v2;d+=6)mark((w-.49)*side,Math.min(d+3,(d+v2)/2),.128,Math.min(v2-d,6))
   if(w>=8)for(let v=v1+4;v<v2-4;v+=8) mark(w*.5*side,v,.12,3.75)
   if(w>=7){
    const dist=side===1?v2-9:v1+9, x=side*sign*(w>=8?2.15:2.9)
    mark(x,dist,.18,3.4)
    for(const j of [-1,1])mark(x+.24*j,dist+1.2*side,.22,1.22,white,-j*side*.43)
   }
  }
  if(w>6) for(let v=v1;v<v2;v+=5)mark(0,Math.min(v+2.5,(v+v2)/2),.14,Math.min(v2-v,5),yellow)
  if(w===6)for(let v=v1+2;v<=v2-2;v+=7)mark(0,v,.1,2.35)
 }
 for(let i=0;i<3;i++){
  for(let j=0;j<2;j++){
   straight(true,xs[i],zs[j]+widthsZ[j]+4,zs[j+1]-widthsZ[j+1]-4,widthsX[i])
   straight(false,zs[i],xs[j]+widthsX[j]+4,xs[j+1]-widthsX[j+1]-4,widthsZ[i])
  }
 }
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
  let x=xs[i],z=zs[j],wx=widthsX[i],wz=widthsZ[j]
  const cross=(u,v,ox,oz,amount,angle=0,width=3.1)=>{
   for(let k=-amount;k<=amount;k+=.86) marks(u+k*ox,.015,v+k*oz,.45,1,width,white,angle)
  }
  if(i>0||j===1)for(let side of [-1,1]){
   let sx=x+(wx+.3)*side,sz=z+(wz+.45)*side
   if((j+side>=0&&j+side<3)||(j===0&&i===1)||(j===2&&i===2)){
    cross(x,z+(wz+1.9)*side,1,0,wx-.85)
    marks(x-wx*.5*side,.015,z+(wz+4.85)*side,wx-.32,1,.33,white)
   }
   if((i+side>=0&&i+side<3)||(i===2&&j<2)){
    cross(x+(wx+1.9)*side,z,0,1,wz-.8,Math.PI/2)
    marks(x+(wx+4.85)*side,.015,z+wz*.5*side,.33,1,wz-.32,white)
   }
   poles(sx,3.05,sz,.19,6.1,.19,steel)
   post(sx-2.1*side,5.55,sz,4.4,.114,.13,steel)
   post(sx-3.24*side,5.16,sz,1.55,.55,.22,0x292f33)
   for(let k=-1;k<=1;k++){
    let tx=sx-3.24*side+k*.47
    lamps(tx,5.16,sz+.12*side,.35,.09,.35,k===-side?0x08e4ab:0x0e1112,0,1.57)
    post(tx,5.38,sz+.22*side,.42,.05,.28,0x171d21)
   }
   if(wx>=6){
    post(sx,5.65,sz-1.9*side,.12,.12,4.1,steel)
    post(sx,5.15,sz-3.22*side,.25,.55,1.56,0x292f33)
    for(let k=-1;k<=1;k++){
     let tz=sz-3.22*side+k*.47
     lamps(sx+.13*side,5.15,tz,.35,.09,.35,k===-side?0xff170b:0x100e0d,0,0,1.57)
     post(sx+.22*side,5.37,tz,.28,.05,.42,0x171d21)
    }
   }
  }
 }
 // Double diagonal scramble crossing in the retail district.
 for(let s of [-1,1]) for(let j=-11;j<=11;j++){
  marks(104+j*.66,.014,j*.66*s,.44,1,3.35,white,-s*Math.PI/4)
 }
 const cover=canvasMap(256,256,c=>{
  c.fillStyle='#17191a';c.beginPath();c.arc(128,128,126,0,tau);c.fill();c.clip()
  for(let x=0;x<256;x+=17)for(let y=0;y<256;y+=17){
   c.fillStyle='#606361';c.fillRect(x,y,10,6);c.fillStyle='#484845';c.fillRect(x,y+1,10,7)
  }
  for(let a of [40,49,110,118,124]){
   c.strokeStyle='#353738';c.lineWidth=5;c.beginPath();c.arc(128,128,a,0,tau);c.stroke()
  }
  c.fillStyle='#ddd';c.textAlign='center';c.font='bold 30px sans-serif';c.fillText('東京',128,139)
 })
 const manholes=batch(world,new T.MeshStandardMaterial({map:cover,alphaTest:.35,roughness:.41,metalness:.41}),new T.PlaneGeometry().rotateX(-Math.PI/2))
 for(let i=0;i<3;i++)for(let z=-126;z<140;z+=21){
  manholes(xs[i]+2.1,.008,z,.73,1,.73)
  if(Math.abs(z)>widthsZ[1]+3&&z<129)for(let side of [-1,1]){
   const x=xs[i]+(widthsX[i]-.23)*side
   drains('grille',x,0,z)
  }
 }
 for(const [i,z] of zs.entries())for(const side of [-1,1]){
  for(let x=-87;x<97;x+=18)if(Math.abs(x)>11)drains('grille',x,0,z+side*(widthsZ[i]-.23),Math.PI*.5)
 }
 drains.finish()
 marks.finish();lamps.finish();post.finish();poles.finish();manholes.finish()
}
export function urbanRoads(world){
 const group=new T.Group();world.add(group)
 const fixtures=serviceKit(group,'Emergency cabinets and ventilation')
 const hydrant=emergency()
 const go=canvasMap(768,128,(c,w,h)=>{
  c.fillStyle='#046753';c.fillRect(0,0,w,h);c.fillStyle='#f6fff6'
  c.strokeStyle=c.fillStyle;c.lineWidth=4;c.strokeRect(6,6,w-12,h-12)
  c.textAlign='center';c.font='bold 77px "Yu Gothic",sans-serif';c.fillText('←   非 常 口   →',384,86,695)
  c.font='bold 23px Arial';c.fillText('EMERGENCY  EXIT',384,116)
 })
 const tiles=canvasMap(512,512,c=>{
  const r=rng(172)
  c.fillStyle='#706957';c.fillRect(0,0,512,512)
  for(let j=0;j<16;j++)for(let i=0;i<8;i++){
   const m=161+Math.round(41*r())+Math.min(42,(15-j)*7)
   c.fillStyle='rgb('+m+','+(m-2)+','+(m-10)+')'
   c.fillRect(i*64,j*32,62,30)
   c.fillStyle='#ffffff55';c.fillRect(i*64,j*32,62,2)
  }
  for(let i=0;i<89;i++){c.fillStyle='rgba(44,44,39,'+(r()*.048)+')';c.fillRect(r()*512,r()*172,1+12*r(),384*r()+20)}
  const g=c.createLinearGradient(0,0,0,512);g.addColorStop(0,'#241a0e76');g.addColorStop(.35,'#2b211500');g.addColorStop(1,'#352d24ad')
  c.fillStyle=g;c.fillRect(0,0,512,512)
 },true)
 const lining=batch(group,new T.MeshStandardMaterial({map:tiles,roughness:.43,metalness:.14}))
 const cable=batch(group,new T.MeshStandardMaterial({roughness:.5,metalness:.27}),new T.CylinderGeometry(.5,.5,1,10))
 const beams=batch(group),cast=batch(group,new T.MeshStandardMaterial({map:concrete()}))
 const white=batch(group,new T.MeshBasicMaterial({color:new T.Color(3.9,3.55,2.83)}))
 const amber=batch(group,new T.MeshBasicMaterial({color:new T.Color(5.6,2.35,.72)}))

 const steel=0x74767b
 const lights=[]
 streetscape(group,lights,stripeMat,direction)
 // The Azabu underpass sits below grade. Retaining walls grow continuously
 // from kerbstone height to the soffit of the tiled portal.
 for(let i=1;i<boulevard.length;i++){
  const a=boulevard[i-1],b=boulevard[i];if(!a.cut)continue
  const x=(a.x+b.x)*.5,y=(a.y+b.y)*.5,z=(a.z+b.z)*.5,w=a.w
  const len=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z),yaw=Math.atan2(a.x-b.x,a.z-b.z)
  let nx=Math.cos(yaw),nz=-Math.sin(yaw),pitch=Math.asin((b.y-a.y)/len)
  for(let s of [-1,1]){
   const off=(f,h,u,v,d,m,c)=>f(x+nx*s*m,y+h,z+nz*s*m,u,v,d,c,yaw,pitch)
   off(cast,.35,.43,.77,len+.20,w+.04,0xb2b0aa)
   off(beams,.15,.08,.14,len+.16,w-.19,0x514f4c)
   off(beams,.75,.34,.088,len+.16,w,steel)
   if(i%3===0)off(white,.58,.06,.102,.23,w-.196,0xe6a048)
   if(a.tunnel){
    off(cast,4.22,.50,8.72,len+.18,w+.08,0xc8bca9)
    off(lining,2.7,.105,3.48,len+.02,w-.189,0xfff7ed)
    off(beams,2.12,.067,.235,len+.15,w-.259,0x027763)
    off(beams,2.334,.039,.058,len+.15,w-.255,0x317967)
    off(beams,1.13,.058,.17,len+.14,w-.26,0x534f4c)
    for(let k=0;k<3;k++){
     const m=w-.375-.105*k
     cable(x+nx*s*m,y+4.12,z+nz*s*m,.077,len+.17,.077,k===1?0xa13826:0x37383a,yaw,Math.PI*.5+pitch)
    }
    off(beams,4.046,.53,.047,.096,w-.466,0x696761)
    off(beams,3.97,.045,.194,.048,w-.677,0x6a6864)
    off(beams,2.69,.064,3.37,.046,w-.238,0x807562)
    if(i%12===(s===1?7:1)){
     const at=(depth,height)=>[x+nx*s*(w-depth),y+height,z+nz*s*(w-depth)]
     fixtures('cabinet',...at(.34,1.722),yaw-s*Math.PI*.5)
     panel(group,hydrant,.53,.178,...at(.455,1.824),yaw-s*Math.PI*.5,1.32)
     off(beams,2.975,.125,.615,2,w-.319,0x293638)
     panel(group,go,1.95,.55,...at(.395,2.975),yaw-s*Math.PI*.5,1.53)
    }
    off(beams,5.31,.92,1.73,len+.17,w-.39,0x514f49)
    off(beams,4.585,.467,.247,len-.048,w-.918,0x46423a)
    off(white,4.476,.38,.105,len-.203,w-.96,0xffe9ca)
    if(i%3===0){
     off(beams,2.744,.142,.354,.915,w-.301,0x363632)
     off(amber,2.744,.065,.21,.792,w-.404,0xe79244)
    }
    if(i%4===0)lights.push({x:x+nx*s*3.9,y:y+4,z:z+nz*s*3.9,color:0xffd39b})
   }else{
    const h=1-y
    // Pour seams, crash reflectors and alternating amber guide lamps.
    const at=(margin,height)=>[x+nx*s*(w-margin),y+height,z+nz*s*(w-margin)]
    beams(...at(.218,h*.5),.094,h+.21,.061,0x797d79,yaw)
    beams(...at(.217,1.014),.117,.109,len+.189,0x696a66,yaw,pitch)
    if(h>3.25&&i%3===0){
     beams(...at(.306,2.18),.127,.54,.87,0x525854,yaw)
     amber(...at(.384,2.18),.05,.33,.67,0xe78737,yaw)
     for(const j of [-1,1])beams(...at(.416,2.18+j*.097),.041,.069,.373,0x473831,yaw,.49*j)
    }
    if(i%7===2){
     cable(...at(.11,h+1.46),.099,2.92,.099,0x626c73,yaw)
     beams(...at(.67,h+2.91),1.34,.121,.21,0x626c73,yaw)
     white(...at(1.13,h+2.809),.544,.079,.331,0xfff7de,yaw)
    }
    for(const height of [1.63,2.10])beams(...at(-.096,height-y),.065,.056,len+.208,0x566159,yaw)
    cable(...at(-.096,1.64-y),.102,1.022,.102,0x566159,yaw)
    cast(x+nx*s*(w+.08),y+h*.5,z+nz*s*(w+.08),.48,h+.31,len+.33,0xa5a49e,yaw)
    beams(x+nx*s*(w+.08),1.23,z+nz*s*(w+.08),.55,.18,len+.22,0xaab6bb,yaw)
    beams(x+nx*s*(w-.17),.64,z+nz*s*(w-.17),.066,.14,len+.21,0x27594d,yaw)
   }
  }
  if(a.tunnel){
   cast(x,y+6.22,z,w*2+.8,.48,len+.15,0xa9a59f,yaw,pitch)
   for(let s=-2;s<=2;s++)beams(x+s*nx*1.7,y+5.9,z+s*nz*1.7,.19,.2,len+.12,0x403a33,yaw,pitch)
   if(i%19===1)for(let s of [-1,1])fixtures('blow',x+s*nx*2.13,y+5.24,z+s*nz*2.13,yaw)
   if(i%4===0)beams(x,y+5.76,z,10.35,.098,.105,0x474746,yaw)
  }
  if(a.tunnel!==b.tunnel){
   const sign=a.tunnel?-1:1
   const tx=b.x,tz=b.z,ty=b.y
   cast(tx,ty+7.48,tz,2*w+2.85,3.02,1.32,0xcecbbd,b.yaw)
   for(const side of [-1,1]){
    cast(tx+b.nx*side*(w+.52),ty+4.46,tz+b.nz*side*(w+.52),1.21,9.12,1.55,0xa8a7a2,b.yaw)
    white(tx+b.nx*side*2.76,ty+5.93,tz+b.nz*side*2.76,1.84,.113,.37,0xffedca,b.yaw)
   }
   for(const side of [-1,1]){
    for(let j=0;j<10;j++){
     const u=tx+b.nx*side*(w+.378)-b.nz*sign*.794
     const v=tz+b.nz*side*(w+.378)+b.nx*sign*.794
     beams(u,ty+1.1+j*.29,v,.687,.283,.031,j%2?0x242527:0xe0a218,b.yaw)
    }
   }
   beams(tx,ty+9.05,tz,2*w+3.09,.192,1.37,0x454e53,b.yaw)
   panel(group,direction('麻布隧道','Azabu Tunnel','3'),4.88,1.63,tx-b.nz*sign*.68,ty+7.27,tz+b.nx*sign*.68,b.yaw+(sign<0?Math.PI:0),1.07)
  }
 }
 fixtures.finish();lining.finish();cable.finish()
 beams.finish();white.finish();cast.finish().castShadow=true;amber.finish()
 return {group,lights}
}
