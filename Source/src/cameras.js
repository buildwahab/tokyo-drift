import {MathUtils} from 'three/webgpu'
import {project} from './route.js'
import {models} from './vehicles.js'
import {V,clamp} from './kit.js'

export const angles=['Chase','Cockpit','Hood','Orbit','Cinematic']
export class CameraRig{
 constructor(camera){
  this.camera=camera;this.id=0;this.orbit=-.59;this.distance=5.85;this.elev=.21
  this.intro=true;this.reset=true;this.clock=0;this.showAngle=2.24;this.garageZoom=6.2
 }
 switchTo(index){
  const external=i=>i===0||i===3||i===4
  this.from=external(index%angles.length)&&external(this.id)&&this.id!==index%angles.length?
   {position:this.camera.position.clone(),fov:this.camera.fov}:null
  this.id=index%angles.length;this.intro=false;this.reset=true;this.clock=0
 }
 drag(dx,dy,garage){
  if(garage){this.showAngle-=dx*.007;this.showY=clamp((this.showY??1.26)+dy*.011,.52,3.14)}
  else{
   if(this.id!==3)this.switchTo(3)
   this.orbit-=dx*.008;this.elev=clamp(this.elev+dy*.004,-.024,1.09)
  }
 }
 zoom(delta,garage){
  if(garage)this.garageZoom=clamp(this.garageZoom+delta*.004,4.1,8.5)
  else{if(this.id!==3)this.switchTo(3);this.distance=clamp(this.distance+delta*.006,3.63,10.3)}
 }
 pose(c,h,d,a,targetY,offset=0){
  const x=c.x+Math.sin(a)*d,z=c.z+Math.cos(a)*d
  const y=c.y+h-Math.cos(a-c.yaw)*d*c.groundPitch
  return [V(x,y,z),V(c.x-Math.cos(a)*offset,c.y+targetY,c.z+Math.sin(a)*offset)]
 }
 update(c,dt,showroom,lookBack=false){
  const camera=this.camera,speed=Math.abs(c.speed),fast=clamp(speed/54,0,1),f=1-Math.exp(-dt*5.8)
  this.clock+=dt
  let target,eye,lens=48
  const tall=clamp(1.58/camera.aspect,1,2.55)
  if(this.reset){this.heading=c.yaw;this.blend=this.intro?1:0}
  const lag=MathUtils.euclideanModulo(c.yaw-this.heading+Math.PI,2*Math.PI)-Math.PI
  this.heading+=lag*f
  this.setupLift=(this.setupLift||0)+((showroom&&this.graphics?1:0)-(this.setupLift||0))*(1-Math.exp(-dt*11))
  if(showroom){
   lens=43+this.setupLift*4
   ;[eye,target]=this.pose(c,this.showY??1.23,this.garageZoom,this.showAngle+.055*Math.sin(this.clock*.3),.88-this.setupLift*.71,-.04)
  }else if(lookBack){
   ;[eye,target]=this.pose(c,1.42,6.3,c.yaw+Math.PI,1)
  }else if(this.id===0){
   if(speed>.24||c.throttle>.1)this.intro=false
   this.blend+=(Number(this.intro)-this.blend)*(1-Math.exp(-dt*3.9))
   const b=this.blend,tower=Math.abs(c.x)<4&&c.z< -167&&c.z> -267&&Math.cos(this.heading)>.94
   const a=this.heading-(tower?.118:.455)*b
   lens=53+fast*9-4*b
   ;[eye,target]=this.pose(c,2.03+fast*.39-.52*b,6.55+fast*.98-.34*b,a,1.43+fast*.2+.28*b,.23*b)
   target.x-=Math.sin(this.heading)*(1-b)*1.9;target.z-=Math.cos(this.heading)*(1-b)*1.9
   target.y+=(1-b)*1.9*c.groundPitch+(tower?.6*b:0)
   eye.y+=c.heave*.3
  }else if(this.id===1||this.id===2){
   const inside=this.id===1,h=models[c.id][3]
   lens=(inside?68:57)+fast*6
   const p=inside?V(.367,h,.205):V(0,h-.085,-.965)
   const forward=V(0,-.079,-1)
   const euler=camera.rotation.clone().set(c.pitch,c.yaw,c.roll,'YXZ')
   eye=p.applyEuler(euler).add(V(c.x,c.y+c.heave,c.z));target=forward.applyEuler(euler).add(eye)
  }else if(this.id===3){
   lens=41
   ;[eye,target]=this.pose(c,.62+this.distance*Math.sin(this.elev),this.distance*Math.cos(this.elev),c.yaw+this.orbit,.79)
  }else{
   const t=this.clock%23,tunnel=project(c.x,c.z).tunnel
   // A stabilized gimbal sweeps from behind, pushes into the front wheel
   // and cranes away over the opposite shoulder. Restrict the boom in tunnels.
   const keys=[
    [0,-.47,1.81,7.4,39,.97,0],
    [4,.38,.77,5.9,36,.84,0],
    [7,1.27,.9,4.95,41,.76,0],
    [9.6,1.98,.55,3.63,34,.54,-.85],
    [13,2.73,.82,6.28,36,.82,-.22],
    [15.7,3.46,1.68,7.64,33,.83,-.17],
    [19,4.55,2.55,6.78,40,.83,0],
    [23,Math.PI*2-.47,1.81,7.4,39,.97,0]]
   const idx=keys.findIndex(k=>k[0]>t),a=keys[idx-1],b=keys[idx]
   const u=(t-a[0])/(b[0]-a[0]),v=u*(.65+.35*u*(3-2*u))
   const [,angle,height,radius,fov,y,lead]=a.map((k,i)=>k+(b[i]-k)*v)
   lens=fov
   ;[eye,target]=this.pose(c,tunnel?Math.min(height,1.86):height,radius,this.heading+angle,y)
   target.z+=lead*Math.cos(c.yaw);target.x+=lead*Math.sin(c.yaw)
   target.y+=c.heave*.61
  }
  if(this.from&&!showroom&&this.clock<.5&&!lookBack){
   const t=this.clock*2,q=t*t*(3-2*t),start=this.from.position
   const theta=Math.atan2(start.x-c.x,start.z-c.z),end=Math.atan2(eye.x-c.x,eye.z-c.z)
   const a=theta+Math.atan2(Math.sin(end-theta),Math.cos(end-theta))*q
   const r=Math.max(3.4,(1-q)*Math.hypot(start.x-c.x,start.z-c.z)+q*Math.hypot(eye.x-c.x,eye.z-c.z))
   eye.set(c.x+Math.sin(a)*r,(1-q)*start.y+q*eye.y,c.z+Math.cos(a)*r)
   lens=lens*q+this.from.fov*(1-q)
  }else this.from=null
  if(!showroom&&this.id===4){
   const d=eye.distanceTo(target)
   if(d<3.1)lens+=8*(3.1-d)
  }
  if(!showroom&&this.id!==1&&this.id!==2){
   const p=project(eye.x,eye.z,.19,-1,.5)
   if(p.gap>0){
    eye.x=p.x;eye.z=p.z
   }
   eye.y=Math.max(eye.y,p.y+.32)
  }
  camera.position.copy(eye);camera.lookAt(target)
  if(this.id===1&&!showroom)camera.rotateZ(c.roll*.81)
  if(this.id===4&&!showroom)camera.rotateZ(.012*Math.sin(this.clock*.72)-c.bodyRoll*.41)
  camera.fov=Math.min(105,MathUtils.radToDeg(2*Math.atan(Math.tan(MathUtils.degToRad(lens*.5))*tall)))
  camera.updateProjectionMatrix();this.reset=false
 }
}
