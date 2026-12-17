// Live and offline cameras sample the same rigid body transforms.
import {project} from './route.js'
import {V,clamp} from './kit.js'
export function pose(c,dx,h,dz){
 const cos=Math.cos(c.yaw),sin=Math.sin(c.yaw)
 return V(c.x+cos*dx+sin*dz,c.y+h-dz*c.groundPitch+dx*c.groundRoll,c.z+cos*dz-sin*dx)
}
export function lens(camera,eye,focus,fov,bank=0){
 camera.userData.focus=eye.distanceTo(focus)
 camera.position.copy(eye);camera.lookAt(focus);camera.rotateZ(bank)
 camera.fov=fov;camera.updateProjectionMatrix()
}
export function snapshot(c){return {...c,wheels:c.wheels?.map(w=>({...w}))}}
export function interpolate(a,b,t,out={}){
 for(const k of Object.keys(a))out[k]=typeof a[k]==='number'&&k!=='gear'?a[k]+(b[k]-a[k])*t:a[k]
 if(a.wheels)out.wheels=a.wheels.map((w,i)=>interpolate(w,b.wheels[i],t))
 return out
}
export class Replay{
 constructor(){this.clear()}
 clear(){this.tape=[];this.active=false;this.at=0;this.clock=0;this.peak=null}
 record(car,dt){
  if(dt<=0||this.active)return
  this.clock+=dt
  if(this.tape.length&&this.clock-this.tape.at(-1).time<1/95)return
  this.tape.push({...snapshot(car),time:this.clock})
  while(this.tape[0].time<this.clock-9)this.tape.shift()
 }
 begin(){
  if(this.tape.length<8)return false
  const recent=this.tape.filter(f=>this.clock-f.time<7.5)
  this.peak=recent.reduce((a,b)=>b.drift>a.drift||b.drift===a.drift?b:a)
  if(this.peak.drift<.22)this.peak=recent[Math.floor(recent.length*.64)]
  this.time=Math.max(this.tape[0].time,this.peak.time-2.3)
  this.end=Math.min(this.clock,this.peak.time+2.3)
  this.at=0;this.active=true;return true
 }
 sample(dt){
  const rate=.32+.62*clamp((Math.abs(this.time-this.peak.time)-.42)*1.7,0,1)
  this.time=Math.min(this.end,this.time+dt*rate)
  while(this.at+2<this.tape.length&&this.tape[this.at+1].time<this.time)this.at++
  const a=this.tape[this.at],b=this.tape[this.at+1]
  const c=interpolate(a,b,clamp((this.time-a.time)/(b.time-a.time),0,1))
  return {car:c,rate,done:this.time>=this.end}
 }
 shoot(camera,c){
  const side=this.peak.yawRate>0?-1:1,t=this.time-this.peak.time
  const theta=c.yaw+side*(.65+.41*t),radius=6.65+.47*Math.sin(t*.83)
  const {x,z,y}=project(c.x+Math.sin(theta)*radius,c.z+Math.cos(theta)*radius,.34)
  const eye=V(x,y+.78+.48*(t-.4)**2,z)
  lens(camera,eye,pose(c,0,.86,.09),clamp((39+Math.max(-t,0)*2.3)*1.7/camera.aspect,36,86),side*.02*Math.cos(t))
 }
}
