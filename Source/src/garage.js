import * as T from 'three/webgpu'
import {serviceKit,emergency} from './roads.js'
import {batch,canvasMap,panel,concrete,rng,tau} from './kit.js'

function sign(label,en,bg,text='#f7f8f0'){
 return canvasMap(512,224,(c,w,h)=>{
  c.fillStyle=bg;c.fillRect(0,0,w,h)
  c.fillStyle=text;c.font='bold 114px "Yu Gothic",Arial';c.textAlign='center'
  c.fillText(label,256,127,w-20);c.font='bold 37px Arial';c.fillText(en,256,193,476)
 })
}
export function buildGarage(g){
 const r=rng(1015),equipment=serviceKit(g,'Safety equipment and mobile workshop')
 const hydrant=emergency()
 const status=batch(g,new T.MeshBasicMaterial({color:new T.Color(3.6,.045,.012)}),new T.SphereGeometry(.045,12,8))
 const guide=canvasMap(512,192,c=>{
  c.fillStyle='#0c3837';c.fillRect(0,0,512,192)
  c.fillStyle='#ffffeb';c.font='bold 126px "Yu Gothic",Arial';c.fillText('← 出口',18,128,465)
  c.font='bold 32px Arial';c.fillText('B2       EXIT    /    24h',76,173,415)
 })
 const wallwash=canvasMap(128,256,c=>{
  c.scale(1,2);const light=c.createRadialGradient(64,28,1,64,28,91)
  light.addColorStop(0,'#dcecff93');light.addColorStop(.41,'#bbddff50');light.addColorStop(1,'#7dbaff00')
  c.fillStyle=light;c.fillRect(0,0,128,128)
 })
 const cement=batch(g,new T.MeshStandardMaterial({map:concrete(),roughness:.89}))
 const steel=batch(g,new T.MeshStandardMaterial({roughness:.56,metalness:.16}))
 const pipe=batch(g,new T.MeshStandardMaterial({roughness:.41,metalness:.45}),new T.CylinderGeometry(.5,.5,1,12))
 const lamps=batch(g,new T.MeshBasicMaterial({color:new T.Color(5,6.6,8)}))
 const paint=batch(g,new T.MeshStandardMaterial({roughness:.66,transparent:true,opacity:.71,depthWrite:false}))
 const cones=batch(g,new T.MeshStandardMaterial(),new T.CylinderGeometry(.07,.205,.66,20))
 const out=sign('出口 ↑','EXIT   •   24H','#02604b'),zone=sign('B2','地下駐車場','#23424c'),limit=sign('高さ制限','MAX. 2.1 m','#f2b939','#2d2619')
 const hazard=0xf9ae1e,carbon=0x21252c
 const lights=[]
 for(let i=-3;i<=3;i++){
  let x=i*8
  for(let j=-2;j<=2;j++){
   let z=j*10
   cement(x,4.77,z,7.993,.53,9.991,0xb9b7ac)
   cement(x-4,4.19,z,.64,.64,10,0x949188)
   cement(x,4.32,z-5,8,.43,.74,0x9b9995)
   // The presentation bay uses a longer transfer beam to clear the orbit rail.
   const bay=Math.abs(z-5)===5&&Math.abs(x-4)===4,cx=bay?Math.sign(x-4)*8.22:x-4
   if(bay){
    steel(cx*.5,4.04,z-5,8.22,.59,.25,0x5d676d)
    steel(cx*.5,3.741,z-5,8.22,.05,.51,0x70787c)
   }
   cement(cx,2.06,z-5,.82,4.1,.82,0xb5b5af)
   steel(cx,.15,z-5,.84,.29,.84,carbon)
   steel(cx,1.03,z-5,.838,.075,.838,hazard)
   for(let s of [-1,1])for(let a of [-1,1]){
    steel(cx+s*.381,.84,z-5+a*.381,.11,1.6,.11,hazard)
    for(let k=0;k<4;k++)steel(cx+s*.382,.37+k*.31,z-5+a*.382,.119,.107,.119,carbon)
   }
   if(Math.abs(cx)<16&&Math.abs(z)<=10)for(let s of [-1,1])panel(g,zone,.79,.365,cx,2.45,z-5+s*.414,s===1?0:Math.PI,1)
   if(Math.abs(cx)<17&&Math.abs(z)<=10){
    // Branch conduit, alarm call point and mounting bracket on column faces.
    const face=j===1?-1:1,cz=z-5+face*.492,angle=face===1?0:Math.PI
    pipe(cx-.19*face,2.93,cz-.051*face,.034,1.943,.034,0x8b9698)
    for(const y of [2.08,2.54,3.39])steel(cx-.19*face,y,cz-.043*face,.085,.042,.04,carbon)
    equipment('cabinet',cx,1.386,cz,angle)
    panel(g,hydrant,.496,.165,cx,1.485,cz+.116*face,angle,1.19)
    status(cx-.212*face,1.837,cz+.194*face,1,1,.74)
   }
   for(let s of [-1,1]){
    steel(x,3.55,z+s*2.32,2.79,.102,.42,carbon)
    for(let a of [-1,1]){
     lamps(x,3.484,z+s*2.32+.102*a,2.56,.062,.075)
     pipe(x+1.14*a,3.97,z+s*2.32,.023,.81,.023,0x55585c)
    }
    if(Math.abs(x)<14&&Math.abs(z)<18)lights.push({x,y:3.38,z:z+s*2.32,color:0xc0e7ff})
    for(let k=0;k<2;k++) {
     const px=x+(.46+k)*2.62*s
     paint(px,.009,z,.106,.009,5.36,0xd9d3bc)
     paint(px,.009,z+2.63,.36,.012,.11,0xd9d3bc)
    }
    if(j||i) {
     cement(x+s*2.61,.076,z-1.91,1.58,.154,.26,0xacacad)
     for(const a of [-1,1])steel(x+s*2.61+a*.47,.16,z-1.91,.31,.03,.22,hazard)
    }
   }
   for(let k=0;k<4;k++){
    const px=x-3.01+.25*k,s=k===0?.175:.074
    pipe(px,3.77,z,s,10,s,k===0?0x92332c:0x636b6e,0,Math.PI/2)
    pipe(px,3.77,z-3,s*1.24,.11,s*1.24,carbon,0,Math.PI/2)
   }
   for(const k of [-3,1.75]){
    steel(x-2.6,3.64,z+k,1.4,.055,.08,0x565a61)
    for(const sign of [-1,1])pipe(x-2.6+sign*.654,4.03,z+k,.025,.83,.025,0x989590)
    pipe(x-3.01,3.77,z+k+.32,.231,.055,.231,0x692621,0,Math.PI/2)
   }
   // Recessed returns and slats on the HVAC branch.
   steel(x+2.75,3.624,z,.72,.055,1.43,0x252b30)
   for(let k=-5;k<=5;k++)steel(x+2.75,3.583,z+k*.121,.679,.041,.048,0x93989c,0,.39)
   steel(x+2.75,3.89,z,1,.52,10,0x74777c)
   for(let j=0;j<4;j++)steel(x+2.75,3.9,z-4+j*2.5,1.04,.56,.045,0x484d53)
   paint(x,.006,z+4.91,7.98,.005,.03,0x1e2328)
   paint(x-4,.006,z,.032,.005,10,0x1e2328)
  }
 }
 for(let i=-3;i<=3;i++){
  let x=i*8
  for(let s of [-1,1]){
   cement(x,2.38,s*24.93,8,4.81,.25,0x9d9e99)
   steel(x,1.2,s*24.77,8,.32,.079,0x065b5b)
   steel(x,3.27,s*24.68,8,.18,.19,0x77201f)
   const face=s<0?0:Math.PI
   steel(x,3.717,s*24.6,2.45,.26,.37,carbon)
   lamps(x,3.625,s*24.41,2.191,.117,.057)
   const wash=panel(g,wallwash,7.1,4.5,x,2.33,s*24.77,face,.49,true)
   wash.material.blending=T.AdditiveBlending
   if(i===0||Math.abs(i)===2)panel(g,guide,3.53,1.32,x,2.35,s*24.715,face,.86)
   else{
    for(const k of [-1,1])steel(x+k*.651,1.22,s*24.65,1.29,2.42,.205,0x405254)
    steel(x,2.52,s*24.64,2.74,.16,.26,0x2f3a42)
    steel(x,1.15,s*24.514,2.32,.073,.091,0xc4c6c8)
    for(const k of [-1,1])steel(x+k*.651,1.69,s*24.53,.587,.682,.089,0x1a1f24)
   }
  }
 }
 for(let s of [-1,1]){
  cement(28*s,2.38,0,.4,4.8,50,0xc2c0ba)
  for(let i=-2;i<=2;i++){
   steel(s*27.64,1.86,i*10,.33,3.72,7.5,0x2a3139)
   for(let k=0;k<38;k++)steel(27.43*s,1.86,i*10-3.64+.196*k,.14,3.72,.041,0x52575c)
  }
  const placard=(image,x,y,z,w,h)=>{
   const dir=z>0?-1:1
   steel(x,y,z,w+.066,h+.061,.125,0x222930)
   for(const end of [-1,1])pipe(x+w*.4*end,3.74,z,.039,.947,.039,0x83878c)
   panel(g,image,w,h,x,y,z+.068*dir,dir<0?Math.PI:0)
  }
  placard(out,s*2.19,3.07,-9.18,1.93,.83)
  placard(out,s*7.83,3.13,9.15,2.61,1.14)
  placard(limit,s*8,3.16,-9.18,1.64,.72)
  for(let k=0;k<6;k++){
   let x=(8.67+r()*7)*s,z=(r()<.5?1:-1)*(4+r()*4)
   cones(x,.35,z,1,1,1,0xde4f1a)
   pipe(x,.429,z,.261,.113,.261,0xded8c6)
   steel(x,.035,z,.47,.07,.47,carbon)
  }
  paint(11.5*s,.012,0,.11,.01,46,hazard)
 }
 // A mobile maintenance station at the far edge of the hero bay.
 for(const [x,z,a] of [[-5.14,8.03,2.61],[5.42,-8.22,-.44],[-10.72,-4.52,.41]]){
  equipment('cart',x,0,z,a)
  for(const s of [-1,1]){
   const u=x+s*.541*Math.cos(a),v=z-s*.541*Math.sin(a)
   pipe(u,1.147,v,.064,2.293,.064,hazard)
   for(let k=0;k<3;k++)pipe(u,.218+k*.362,v,.066,.179,.066,carbon)
   pipe(u,.056,v,.28,.089,.28,0x33353a)
  }
  steel(x,2.201,z,1.15,.135,.141,carbon,a)
  lamps(x+Math.sin(a)*.073,2.195,z+Math.cos(a)*.073,1,.075,.041,0xffe8cf,a)
 }
 for(const s of [-1,1])for(let k=-2;k<=2;k++)equipment('grille',s*3.06,0,1.14+k*.742)
 equipment.finish();status.finish()
 for(let n=-3;n<=3;n++){
  const number=canvasMap(512,256,c=>{
   c.fillStyle='#dce3d199';c.font='bold 178px Arial';c.textAlign='center';c.fillText('0'+(36+n),256,182)
   c.globalCompositeOperation='destination-out'
   for(let k=0;k<1350;k++)c.fillRect(r()*512,r()*256,2+r()*4,1+r()*3)
  })
  panel(g,number,1.26,.63,n*2.62,.016,2.9,0,1,true).rotation.x=-Math.PI/2
 }
 const scuffs=canvasMap(1024,1024,c=>{
  for(let i=0;i<51;i++){
   let x=r()*1024,y=r()*1024
   for(let j=0;j<4;j++){
    c.strokeStyle='rgba(7,9,12,'+r()*.096+')';c.lineWidth=2+r()*4
    c.beginPath();c.arc(x,y,310+j*5,.5+i,1.7+i);c.stroke()
   }
  }
 })
 panel(g,scuffs,18,18,0,.012,0,0,1,true).rotation.x=-Math.PI/2
 ;[cement,steel,pipe,lamps,paint,cones].forEach(p=>p.finish())
 return lights
}
