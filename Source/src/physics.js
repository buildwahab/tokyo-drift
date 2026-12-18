// SI units. Body axes are forward (-Z), left (-X) and up (+Y).
// Modified street tunes. Dimensions match the generated Blender models.
function tune(mass,hp,redline,base,front,radius,grip,awd,gears,finalDrive,length,width) {
  return {mass,hp,redline,base,front,radius,grip,awd,gears,finalDrive,length,width,drive:awd?'AWD':'RWD'}
}
export const specs = {
  supra: tune(1520,485,7600,2.55,.53,.332,1.02,0,[3.83,2.36,1.68,1.31,1,.79],3.48,4.52,1.912),
  r34:   tune(1560,460,8050,2.665,.56,.334,1.04,.29,[3.83,2.36,1.68,1.31,1,.79],3.9,4.6,1.85),
  rx7:   tune(1260,420,8500,2.425,.50,.324,1.03,0,[3.48,2.02,1.39,1,.76],4.3,4.29,1.934),
  ae86:  tune(970,190,8300,2.4,.52,.302,.95,0,[3.59,2.02,1.38,1,.86],4.78,4.2,1.672),
  r35:   tune(1760,625,7200,2.78,.54,.353,1.08,.36,[4.06,2.30,1.60,1.25,1,.80],3.7,4.78,2.074)
}
const {sin,cos,abs,atan2,exp,max,min,hypot,tanh,sign} = Math
const limit = (x,hi=1,lo=-hi) => max(lo,min(hi,x))
const unit = x => limit(x,1,0)
const approach = (x,b,k,t) => x+(b-x)*(1-exp(-t*k))
const g = 9.81, h=1/120
const flat=(x,z)=>({x,z,y:0})

// Per-car suspension frequencies (Hz), damping, CG height, torque-bias
// limits and the onset of positive manifold pressure as a fraction of redline.
// These are the in-game tunes, not measured vehicle specifications.
const setups={
  supra:[1.88,2.10,.67,.49,2.7,.26],
  r34:  [2.01,2.24,.72,.51,2.5,.30],
  rx7:  [2.14,2.35,.67,.44,3.1,.23],
  ae86: [1.71,1.92,.62,.47,2.1,1],
  r35:  [2.21,2.42,.77,.48,3.4,.20]
}
for(const id in specs){
  const S=specs[id]
  const [pitchHz,rollHz,damping,cg,bias,spool]=setups[id]
  Object.assign(S,{track:S.width-.242,cg,bias,spool,damping,
    pitchHz,rollHz,shiftTime:id==='r35'?.098:id==='ae86'?.219:.168})
}

function wheel(S,i){
  const front=i<2,side=i%2?-1:1
  const rest=S.mass*g*(front?S.front:1-S.front)*.5
  return {front,side,rest,load:rest,
    // Wheel stations relative to the center of mass, forward and left.
    x:S.base*((front?1:0)-S.front),y:side*S.track*.5,
    spin:0,steer:0,slip:0,slipAngle:0,slipRatio:0,compression:0,
    capacity:rest*S.grip,temperature:34,fx:0,fy:0,spinOut:0,angularSpeed:0}
}

// Horizontal envelope of each rendered body including mirrors, splitter and wing.
// Values are half-width, front reach and rear reach in metres.
const bounds={supra:[1.084,2.444,2.338],r34:[1.053,2.443,2.418],
 rx7:[1.095,2.33,2.208],ae86:[.964,2.223,2.238],r35:[1.165,2.573,2.478]}
export class Car {
  constructor(id='supra') {
    this.id=id
    this.spec=specs[id]
    this.redline=this.spec.redline
    this.reset(0,0,0)
  }
  reset(x,z,yaw=0,project=flat) {
    const p=project(x,z,this.spec.width/2)
    Object.assign(this,{
      x:p.x,y:p.y,z:p.z,yaw,pitch:0,roll:0,groundPitch:0,groundRoll:0,heave:0,
      speed:0,vx:0,vz:0,yawRate:0,ax:0,ay:0,rpm:950,gear:1,steer:0,
      frontSpin:0,rearSpin:0,slip:0,drift:0,brake:0,handbrake:0,throttle:0,
      impact:0,shift:0,boost:0,backfire:0,tireSlip:0,shiftLock:0,excess:0,
      steerInput:0,slide:0,pitchV:0,rollV:0,springV:0,bodyPitch:0,bodyRoll:0,clock:0,
      wheels:Array.from({length:4},(_,i)=>wheel(this.spec,i)),clutch:1,engineLoad:0,
      flutter:0,lastPedal:0,shiftDirection:0,distance:0,drive:0,braking:0,
      rain:0,verticalAccel:0
    })
    this.contacts(project)
    this.surface(project,1)
    this.pitch=this.groundPitch
    this.roll=this.groundRoll
    return this
  }
  update(dt,input={},project=flat) {
    this.clock+=limit(dt,.15,0)
    while(this.clock+1e-10>=h) {
      this.step(input,project)
      this.clock-=h
    }
    return this
  }
  // Fit a local ground plane to the four contact heights. Opposite
  // wheel pairs provide the grade and cross slope used by the chassis.
  surface(project,t) {
    const s=sin(this.yaw),c=cos(this.yaw),S=this.spec
    let sum=0,pitch=0,roll=0
    for(const w of this.wheels){
      const station=(w.front?.5:-.5)*S.base
      const y=project(this.x-s*station-c*w.y,this.z-c*station+s*w.y,0).y
      sum+=y
      pitch+=w.front?y:-y
      roll-=w.side*y
    }
    const previous=this.groundPitch
    this.groundPitch=approach(this.groundPitch,atan2(pitch,2*S.base),42,t)
    this.groundRoll=approach(this.groundRoll,atan2(roll,2*S.track),42,t)
    // Normal acceleration v * d(pitch)/dt unloads the contact patches on
    // a crest and loads them on the approach to a grade. Filter triangle seams.
    const vz=this.speed*(this.groundPitch-previous)/t
    this.verticalAccel=approach(this.verticalAccel,limit(vz,3.6),12,t)
    this.y=sum*.25
  }
  transmission(u,input) {
    const S=this.spec,gas=unit(input.throttle||0),stop=unit(input.brake||0)
    if(this.gear>0 && stop>.1 && !gas && u<.28)this.gear=-1
    else if(this.gear<0 && gas>.1 && u>-.28)this.gear=1
    const rev=this.gear<0
    this.handbrake=approach(this.handbrake,unit(+input.handbrake||0),22,h)
    const pedal=rev?stop:gas
    this.braking=rev?gas:stop
    this.brake=max(this.braking,this.handbrake)
    this.flutter*=exp(-10*h)
    if(this.lastPedal-pedal>.38 && this.boost>.24)this.flutter=max(this.flutter,this.boost)
    this.lastPedal=pedal
    this.throttle=approach(this.throttle,pedal,pedal>this.throttle?13:21,h)
    this.shift=max(0,this.shift-h/S.shiftTime)
    this.shiftLock=max(0,this.shiftLock-h)
    this.impact*=exp(-8*h)
    this.backfire=max(0,this.backfire-h*9)
    const shaft=abs(u)*S.finalDrive*30/(Math.PI*S.radius)
    let ratio=rev?3.65:S.gears[this.gear-1]
    if(!rev && !this.shiftLock && this.handbrake<.18){
      const upAt=.68+.265*this.throttle
      if(shaft*ratio>this.redline*upAt && this.gear<S.gears.length && !this.braking){
        this.gear++
        this.shift=1
        this.shiftDirection=1
        this.shiftLock=.46
        this.flutter=max(this.flutter,this.boost)
        if(this.throttle>.65 && S.spool<1)this.backfire=1
      }else if(this.gear>1 && shaft*S.gears[this.gear-2]<this.redline*(.49+.28*this.throttle)){
        this.gear--
        this.shift=1
        this.shiftDirection=-1
        this.shiftLock=.29
      }
      ratio=S.gears[this.gear-1]
    }
    // Torque cuts on the shift, then returns through a smooth clutch ramp.
    const engagement=unit((.86-this.shift)*1.35)
    this.clutch=engagement*engagement*(3-2*engagement)
    const blip=this.shiftDirection<0?this.shift*(1-this.shift)*1.7:0
    this.engineLoad=max(blip,this.throttle*this.clutch)
    const launch=930+this.throttle*2120
    const wheelRpm=shaft*ratio+this.excess*1450*unit((.95-shaft*ratio/this.redline)*3)
    const target=max(launch,wheelRpm+blip*840)
    this.rpm=approach(this.rpm,min(target,this.redline),blip?23:13,h)
    const range=this.rpm/this.redline
    this.boost=approach(this.boost,unit((range-S.spool)*3)*this.engineLoad,5.6,h)
    const torque=S.hp*745.7/(this.redline*.87*Math.PI/30)*(1-.88*(range-.68)**2)
    const supply=S.spool===1?1:.78+this.boost*.22
    const drive=torque*supply*ratio*S.finalDrive*.87/S.radius*this.throttle*this.clutch
    this.drive=(range>.997 || (rev && u<-12))?0:rev?-drive*.6:drive
  }
  loads(){
    const S=this.spec
    const weight=S.mass*(g*cos(this.groundPitch)*cos(this.groundRoll)+this.verticalAccel)
    const front=limit(S.front-this.ax*S.cg/(S.base*g),.81,.22)
    const transfer=this.ay*S.mass*S.cg/S.track
    for(const w of this.wheels){
      const axle=weight*(w.front?front:1-front)
      const rollShare=w.front?S.front+.035:1-S.front-.035
      const delta=limit(transfer*rollShare,.45*axle)
      w.load=axle*.5-w.side*delta
      // Tire load sensitivity and a broad temperature window. Wet
      // contact patches lose more grip as the drainage demand rises.
      const thermal=1-.000013*(w.temperature-63)**2
      const grip=1-this.rain*(.075+.089*unit(abs(this.speed)/35))
      // Street tire tune with a small rear grip bias to resist power oversteer.
      w.capacity=S.grip*(w.front?1.09:1.13)*grip*w.load*thermal*(w.rest/w.load)**.095
    }
  }
  tire(w,u,v,r,share,brake){
    const S=this.spec,hb=w.front?0:this.handbrake
    const cs=cos(w.steer),sn=sin(w.steer)
    const ux=u-r*w.y,uy=v+r*w.x
    const vx=ux*cs+uy*sn,vy=uy*cs-ux*sn
    const speed=abs(vx),normal=w.capacity
    // Relaxation length delays the buildup of side force as a new part
    // of the contact patch is deformed. Short time constants near zero
    // prevent numerical chatter during parking and reverse maneuvers.
    const raw=atan2(vy,max(3.7,speed))
    w.slipAngle=approach(w.slipAngle,raw,65+speed/.39,h)
    const demand=this.drive*share*(1-hb)
    const braking=(brake*w.load+hb*normal)*limit(vx*2)
    const limitX=w.front?.94:.89+.08*hb
    const longitudinal=limit(demand-braking,normal*limitX)
    const sweep=w.slipAngle*(w.front?10:10.6)
    const lateral=-normal*tanh(sweep)*(1-.15*unit((abs(w.slipAngle)-.14)*2.4))
    const remaining=Math.sqrt(max(0,1-(longitudinal/normal)**2))
    const sideways=lateral*remaining*(w.front?1:1-.67*this.slide)
    w.fx=longitudinal*cs-sideways*sn
    w.fy=longitudinal*sn+sideways*cs
    // Tire spin evolves continuously even under a torque cut. At the
    // contact speed the loaded radius exactly matches the Blender tire.
    // After launch a soft traction limiter shortens wheelspin on a straight.
    // Leave the rear axle free to spin when the driver sets up a drift.
    const release=max(unit((abs(w.slipAngle)-.045)*6),this.slide,unit(1-speed/10))
    const excess=unit(abs(demand)/normal-1)*(.12+.88*release)
    w.spinOut=approach(w.spinOut,excess,excess>w.spinOut?8:12,h)
    const tread=(vx+sign(demand)*w.spinOut*min(7.5,2.4+speed*.39)+longitudinal/normal*min(1.5,speed*.04))*(1-hb)
    w.angularSpeed=-tread/S.radius
    w.spin+=w.angularSpeed*h
    w.slipRatio=(tread-vx)/max(3,speed)
    w.slip=unit(max(abs(w.slipAngle)*4.8-.35,hb,w.spinOut*.72))*unit(hypot(vx,vy)/5)
    const frictionPower=abs(longitudinal*(tread-vx))+abs(sideways*vy)
    w.temperature=limit(w.temperature+h*(frictionPower/4900-(w.temperature-23)*(.012+speed*.00068)),136,23)
  }
  step(input,project) {
    const S=this.spec,M=S.mass,s=sin(this.yaw),c=cos(this.yaw)
    const u=-s*this.vx-c*this.vz,v=-c*this.vx+s*this.vz,r=this.yawRate
    this.transmission(u,input)
    this.rain=approach(this.rain,unit(input.rain||0),2.8,h)
    const speed=abs(u),beta=atan2(v,max(speed,2))
    this.steerInput=approach(this.steerInput,limit(input.steer||0),19,h)
    this.slide=max(this.handbrake,this.slide*exp(-2.3*h))
    // Speed-weighted self alignment follows the front axle through a slide.
    const assist=unit((hypot(u,v)-1.5)/5)*unit((u+1)*.5)
    const frontFlow=atan2(v+S.base*(1-S.front)*r,max(3,speed))
    const lock=.625/(1+.005*(u*u+v*v))+.053
    const correction=(frontFlow-.125*r)*assist*unit((abs(beta)+.2*abs(r))*5)
    this.steer=approach(this.steer,limit(lock*this.steerInput+correction,.69),28,h)
    // Reserve lateral grip under power on bends. Let the handbrake
    // release that reserve for deliberate slides.
    const corner=unit(abs(this.steerInput)*1.6)*unit((speed-3)/7)*(1-unit(this.slide*3))
    this.drive*=1-.49*corner
    this.loads()
    const [fl,fr,rl,rr]=this.wheels
    // Ackermann geometry varies the two front angles. The limited slip
    // differential distributes torque up to a model-specific bias ratio.
    const turn=Math.tan(this.steer)
    fl.steer=atan2(turn,1-fl.y*turn/S.base)
    fr.steer=atan2(turn,1-fr.y*turn/S.base)
    const left=limit(rl.capacity/(rl.capacity+rr.capacity),S.bias/(1+S.bias),1/(1+S.bias))
    const brake=this.braking*1.15
    this.tire(fl,u,v,r,S.awd*.5,brake*.97)
    this.tire(fr,u,v,r,S.awd*.5,brake*.97)
    this.tire(rl,u,v,r,(1-S.awd)*left,brake*1.03)
    this.tire(rr,u,v,r,(1-S.awd)*(1-left),brake*1.03)
    this.excess=(rl.spinOut+rr.spinOut)*.5
    this.frontSpin=(fl.spin+fr.spin)*.5
    this.rearSpin=(rl.spin+rr.spin)*.5
    const drag=.43*u*speed+M*(.16+(.25+.58*this.rpm/this.redline)*(1-this.throttle))*limit(u*2)
    const fx=(fl.fx+fr.fx+rl.fx+rr.fx-drag)/M-g*sin(this.groundPitch)
    const fy=(fl.fy+fr.fy+rl.fy+rr.fy)/M+g*sin(this.groundRoll)
    this.ax=approach(this.ax,fx,10,h)
    this.ay=approach(this.ay,fy,10,h)
    let moment=0
    for(const w of this.wheels)moment+=w.x*w.fy-w.y*w.fx
    let angular=moment/(M*S.base*S.base*.236)
    // A stability assist damps overshoot from digital steering inputs.
    const desired=limit(this.steerInput*(10.9/max(6,speed)+this.slide*.42),1.65)
    angular+=assist*((desired-r)*(2.1+1.6*this.slide)+7*beta+13*sign(beta)*max(0,abs(beta)-.38))
    this.yawRate=limit(r+angular*h,2.1)
    this.vx-=h*(s*fx+c*fy)
    this.vz+=h*(-c*fx+s*fy)
    if(hypot(this.vx,this.vz)<.12 && (this.throttle<.04||this.handbrake>.8)) {
      this.vx=this.vz=0
      this.yawRate*=exp(-24*h)
    }
    this.x+=this.vx*h
    this.z+=this.vz*h
    this.yaw+=this.yawRate*h
    this.contacts(project)
    this.surface(project,h)
    const along=-(this.vx*sin(this.yaw)+this.vz*cos(this.yaw))
    this.speed=hypot(this.vx,this.vz)*(along<0?-1:1)
    this.distance+=this.speed*h
    this.suspension()
    this.slip=beta
    this.drift=unit((abs(beta)-.085)*3.35)*unit((u-3)*.22)
    this.tireSlip=max(rl.slip,rr.slip,this.drift)
  }
  contacts(project) {
    const S=this.spec, s=sin(this.yaw), c=cos(this.yaw)
    const [width,front,rear]=bounds[this.id]
    // Resolve end centres first for square impacts, then the corners and
    // sides. Probe the real ledge on cuttings without shrinking junctions.
    for(let i=0;i<8;i++){
      const k=i>=6?0:i%2?-rear:front
      const side=i<2?0:i<4||i===6?width:-width
      const rx=-s*k+c*side,rz=-c*k-s*side
      const x=this.x+rx,z=this.z+rz,p=project(x,z,.075,-1,.48)
      const dx=p.x-x,dz=p.z-z,len=hypot(dx,dz)
      if(len<1e-6) continue
      const nx=dx/len,nz=dz/len, lever=rz*nx-rx*nz
      this.x+=dx
      this.z+=dz
      const vn=this.vx*nx+this.vz*nz+lever*this.yawRate
      if(vn>=0) continue
      const inertia=S.base**2*.236
      const impulse=-vn*(vn<-2?1.14:1)/(1+lever**2/inertia)
      const scrape=limit((this.vx*nz-this.vz*nx),impulse*.22)
      this.vx+=impulse*nx-scrape*nz
      this.vz+=impulse*nz+scrape*nx
      this.yawRate=limit(this.yawRate+impulse*lever/inertia,1.8)
      this.impact=max(this.impact,unit(-vn/12))
      this.springV+=min(impulse*.024,.24)
    }
  }
  suspension(){
    const S=this.spec,wp=S.pitchHz*2*Math.PI,wr=S.rollHz*2*Math.PI
    // Separate pitch, roll and heave modes, keeping tires on the road while
    // the body rotates. Suspension travel is relative to the static ride.
    const pitch=limit(this.ax*S.cg*.69/(wp*wp),.034)
    const roll=limit(-this.ay*S.cg*1.52/(wr*wr),.052)
    this.pitchV+=h*(wp*wp*(pitch-this.bodyPitch)-2*S.damping*wp*this.pitchV)
    this.rollV+=h*(wr*wr*(roll-this.bodyRoll)-2*S.damping*wr*this.rollV)
    const d=this.distance
    const surface=(.0024*sin(d*1.09)+.0011*sin(d*3.78))*unit(abs(this.speed)/10)
    const settle=-.002*this.brake-.004*unit(this.speed**2/2200)-limit(this.verticalAccel*.0027,.009)
    this.springV+=h*(236*(surface+settle-this.heave)-20*this.springV)
    this.bodyPitch+=this.pitchV*h
    this.bodyRoll+=this.rollV*h
    this.heave+=this.springV*h
    // Enter the bump rubbers before the fender reaches the tire. Preserve
    // the ratio of dive to roll while compressing the final 6 mm of travel.
    const excursion=abs(this.bodyRoll)*S.track*.5+abs(this.bodyPitch)*S.base*.5
    const springLimit=max(.006,.027+this.heave)
    if(excursion>springLimit-.006){
      const extra=excursion-springLimit+.006
      const ratio=(springLimit-.006*exp(-extra/.006))/excursion
      this.bodyPitch*=ratio
      this.bodyRoll*=ratio
    }
    this.pitch=this.groundPitch+this.bodyPitch
    this.roll=this.groundRoll+this.bodyRoll
    for(const w of this.wheels){
      w.compression=-this.heave+w.y*this.bodyRoll-(w.front?.5:-.5)*S.base*this.bodyPitch
    }
  }
}
