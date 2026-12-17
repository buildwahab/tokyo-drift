import * as T from 'three/webgpu'
import {canvasMap,noise,rng,batch,clamp,tau} from './kit.js'
import {project} from './route.js'
export function sky(mode){
 const night=mode==='night',day=mode==='day',f=noise(412)
 const map=canvasMap(2048,768,(ctx,w,h)=>{
  // Equirectangular cloud deck sampled with periodic horizontal noise.
  let raw=ctx.createImageData(w,h),p=raw.data
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=x/w,v=y/h,e=.5-v,a=Math.exp(-Math.max(0,e)*12)
   const cloud=f(u,v*4,8)*.33+f(u,v*6,16)*.25+f(u,v*6,32)*.2+f(u,v*8,64)*.13+f(u,v*7,128)*.06+f(u,v*8,256)*.03
   const density=clamp((cloud-.38)*3.55,0,1)
   const sun=Math.hypot((u-(day?.36:.464))*2,e-(day?.24:.082)),glow=night?0:Math.exp(-sun*9)*1.22+(sun<.009?1.6:0)
   const top=night?[6,11,24]:day?[65,130,195]:[31,59,112]
   const low=night?[60,74,103]:day?[204,221,230]:[255,162,79]
   const over=night?[12,18,32]:day?[235,237,239]:[111+131*a,85+54*a,110+9*a]
   for(let k=0;k<3;k++){
    const tint=top[k]+(low[k]-top[k])*a
    p[(x+y*w)*4+k]=tint+(over[k]-tint)*density*.89+glow*[225,188,105][k]*(1-density*.59)
   }
   p[(x+y*w)*4+3]=255
  }
  ctx.putImageData(raw,0,0)
 })
 map.mapping=T.EquirectangularReflectionMapping
 return map
}
function windows(seed){
 const r=rng(seed),band=seed%3
 return canvasMap(512,1024,(c,w,h)=>{
  const sky=c.createLinearGradient(0,0,0,h)
  sky.addColorStop(0,['#40546b','#273347','#3f4650'][band])
  sky.addColorStop(1,'#0d141d');c.fillStyle=sky;c.fillRect(0,0,w,h)
  for(let i=0;i<32;i++){
   c.fillStyle=['#1c2431','#0b1019','#394150'][band];c.fillRect(0,i*32,w,band===2?10:6)
   c.fillStyle='#96a0ad5e';c.fillRect(0,i*32,w,1)
   if(band===1&&i%8===0){c.fillStyle='#ffdea47a';c.fillRect(0,i*32+4,w,1)}
   let powered=r()>.22
   for(let j=0;j<24;j++){
    let l=r(),x=j*21.33,y=i*32+9,on=powered&&r()>.58
    c.fillStyle=on?['#ffdea0','#d7ecff','#e8edf1','#fffff7','#c8f1ff'][Math.floor(r()*5)]:'#273140'
    c.globalAlpha=on?.3+l*.68:.2+l*.42;c.fillRect(x,y,18,18)
    c.globalAlpha=1
    c.fillStyle='#0d1119a8';c.fillRect(x,y+12,18,6);c.fillRect(x+r()*10,y+8,4,10)
    if(r()>.72)c.fillRect(x,y+2,18,3)
    if(j%6===0&&band!==0){c.fillStyle='#9da0a561';c.fillRect(x-4,i*32,4,32)}
    if(on){c.fillStyle='#ffffefa5';c.fillRect(x+1,y+1,15,2)}
   }
  }
 })
}
export function skyline(world){
 const detail=rng(21),r=rng(231),lower=batch(world),lights=batch(world,new T.MeshBasicMaterial({color:new T.Color(5,.13,.035)}))
 const finishes=Array.from({length:3},(_,i)=>new T.MeshBasicMaterial({map:windows(900+i)}))
 const facades=finishes.map(m=>batch(world,m))
 const ground=new T.Mesh(new T.PlaneGeometry(2200,2100),new T.MeshStandardMaterial({color:0x212734,roughness:.44}))
 ground.rotation.x=-Math.PI/2;ground.position.y=-10.5;world.add(ground)
 for(let ix=-17;ix<=20;ix++)for(let iz=-19;iz<=19;iz++){
  const x=ix*35+r()*14,z=iz*35+r()*14
  if(Math.abs(x)<145&&Math.abs(z)<190) continue
  const p=project(x,z)
  if(p.gap<40||Math.abs(x)<65&&z< -223&&z> -532||x< -9&&x> -90&&z> -400&&z< -265)continue
  let h=19+r()**2*(p.gap<90?23:111),w=15+r()*15,d=13+r()*15
  if(p.gap<45)h*=.44
  const group=facades[Math.floor(r()*3)]
  group(x,h*.5-3,z,w,h,d,[0xfcf4f1,0xdedeee,0xb8c9d0,0xffe4ca,0xaaaeb1][ix*ix%5])
  lower(x,h-2.7,z,w+.1,.6,d+.1,0x424853)
  lower(x,h-.4,z,w*.7,4.5,d*.58,0x353a40)
  if(h>48&&p.gap<195){
   const kind=Math.floor(detail()*4)
   if(kind===0){
    group(x+w*.095,h+4,z,w*.72,14,d*.67,0x738498)
    lower(x+w*.095,h+11.2,z,w*.74,.86,d*.69,0x242c37)
    lower(x+w*.095,h+13.1,z,w*.49,3,d*.28,0x4f5866)
   }else if(kind===1){
    const tint=0x535c6b
    for(let j=-1;j<=1;j+=2){
     for(let k=-1;k<=1;k++){
      lower(x+w*j*.495,h*.5,z+k*d*.477,1.1,h+3,d*.075,tint)
      lower(x+k*w*.295,h*.5,z+d*j*.495,.66,h+2,1,tint)
     }
    }
    lower(x,h+1.5,z,w+.4,.69,d+.4,tint)
   }else if(kind===2){
    for(let j=1;j<4;j++)lower(x,h*.25*j,z,w+.27,.85,d+.27,0x424956)
   }else{
    for(let j=-1;j<2;j++){
     lower(x+w*j*.27,h+.2,z-d*.19,2,5.4,2,0x44404b)
     lower(x+w*j*.27,h+6.2,z-d*.19,.24,12,.24,0x303644)
    }
   }
  }
  if(h>77){
   lower(x,h+4,z,.32,11,.32,0x2c3134)
   for(const side of [-1,1]) lights(x+w*.48*side,h-2,z+d*.47*side,.68,.7,.68)
   lights(x,h+9.5,z,.67,.75,.67)
  }
 }
 facades.forEach(x=>x.finish());lower.finish();lights.finish()
 return (day,gold,night)=>{
  const power=day*.94+gold*.67+night*.044
  for(const m of finishes){
   m.color.setRGB(.82*night+2.56*power,.88*night+2.98*power,.98*night+3.3*power)
  }
 }
}
