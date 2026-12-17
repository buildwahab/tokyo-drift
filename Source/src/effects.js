import * as T from 'three/webgpu'
import {canvasMap,noise,rng,glowMap} from './kit.js'

// One draw each for tire mist, rubber, wheel spray and rain.
const {sin,cos,max,min,hypot,abs}=Math
function quadBatch(group,count,map,useVertexAlpha=true) {
  const geom=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(count*12),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(count*16),4).setUsage(T.DynamicDrawUsage)
  const uv=[],index=[]
  for(let i=0;i<count;i++){
    const j=i*4
    uv.push(0,0,1,0,1,1,0,1)
    index.push(j,j+1,j+2,j+2,j+3,j)
  }
  geom.setAttribute('position',positions)
  geom.setAttribute('color',colors)
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geom.setIndex(index)
  const mat=new T.MeshBasicMaterial({map,transparent:true,vertexColors:useVertexAlpha,side:T.DoubleSide,depthWrite:false})
  mat.forceSinglePass=true
  const mesh=new T.Mesh(geom,mat)
  mesh.frustumCulled=false
  mesh.visible=false
  group.add(mesh)
  return {mesh,positions,colors}
}
function smokeTexture(){
  const fb=noise(835)
  return canvasMap(128,128,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h)
    for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
      const x=i/w,y=j/h
      const rim=max(0,1-2*hypot(x-.5,y-.5))
      const u=x+.19*fb(x,y,8),v=y+.16*fb(x,y,4)
      const cloud=.39*fb(u,v,4)+.34*fb(u,v,8)+.18*fb(u,v,16)+.09*fb(u,v,32)
      img.data.set([255,255,255,Math.round(min(255,255*rim**.87*max(0,2.67*cloud-.66)))],4*(j*w+i))
    }
    ctx.putImageData(img,0,0)
  })
}
function rubberTexture(){
  const rand=rng(463)
  return canvasMap(96,128,(ctx,w,h)=>{
    for(let x=0;x<w;x++){
      const line=(x+5)%22<3?.24:.7+rand()*.3
      for(let y=0;y<h;y++){
        ctx.fillStyle='rgba(0,0,0,'+line*(.55+rand()*.45)*min(1,x/10,(w-x)/10)+')'
        ctx.fillRect(x,y,1,1)
      }
    }
  })
}
// In Blender +Y is forward. In the driving view +Z points aft.
const outlets={
  supra:[2.28,-.564],r34:[2.374,-.565],rx7:[2.15,.564],
  ae86:[2.187,-.535],r35:[2.414,-.608,.608,-.461,.461]
}
const CAP=1750, PUFFS=158, DROPS=240
const unit=x=>min(1,max(0,x))
// A wrapped volume in world space keeps distant streaks stationary relative
// to the road while the car moves. Existing scene depth occludes each streak.
function rainField(group){
  const count=2450,rand=rng(1059),geom=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(count*6),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(count*8),4).setUsage(T.DynamicDrawUsage)
  geom.setAttribute('position',positions)
  geom.setAttribute('color',colors)
  const mat=new T.LineBasicMaterial({transparent:true,vertexColors:true,blending:T.AdditiveBlending,depthWrite:false})
  const mesh=new T.LineSegments(geom,mat)
  mesh.frustumCulled=false
  mesh.renderOrder=5
  group.add(mesh)
  const seeds=Float32Array.from({length:count*4},rand)
  const wrap=(d,size)=>d-size*Math.floor(d/size+.5)
  return {mesh,update(car,t,rain,s,c){
    mesh.visible=rain>.01
    if(!mesh.visible)return
    const {x,y,z}=car
    let k=0
    for(let i=0;i<seeds.length;i+=4){
      const r=seeds[i+3],v=6.5+r*3.7
      const dx=wrap(seeds[i]*36-x+t*(.91+.23*r),36)
      const dz=wrap(seeds[i+1]*36-z-t*.47,36)
      const distance2=dx*dx+dz*dz
      if(distance2>324)continue
      const height=wrap(seeds[i+2]*11-t*v-y,11)+5.5
      const side=abs(dx*c-dz*s),aft=dx*s+dz*c
      if(height<1.7&&side<1.17&&abs(aft)<2.47)continue
      const cone=unit((3.4+abs(aft)*.17-side)*.66)*unit((2.7-height)*.57)
      const glare=aft>2?cone*unit((6-aft)*.32):0
      const strength=rain*unit((324-distance2)/172)*unit(11-height)*(.007+.046*r*r)
      const blue=1+.9*cone-1.28*glare
      positions.setXYZ(k,x+dx,y+height,z+dz)
      positions.setXYZ(k+1,x+dx-.017,y+height+v*.016,z+dz+.008)
      colors.setXYZW(k,.61+2.1*glare,.81*blue,blue,strength)
      colors.setXYZW(k+1,.61,.81,1,strength*.1)
      k+=2
    }
    geom.setDrawRange(0,k)
    positions.needsUpdate=colors.needsUpdate=true
  }}
}
function jetKit(group){
  const map=glowMap(),sprites=[]
  for(let i=0;i<4;i++){
    const setup={map,transparent:true,blending:T.AdditiveBlending,depthWrite:false}
    const plume=Array.from({length:3},(_,n)=>{
      const mat=new T.SpriteMaterial({...setup,color:[0x9acbff,0xc9dfff,0xff953c][n]})
      mat.color.multiplyScalar([4.3,3.5,1.96][n])
      return new T.Sprite(mat)
    })
    const spill=new T.Mesh(new T.PlaneGeometry(1.19,1.92),new T.MeshBasicMaterial({...setup,color:0xff832f}))
    plume.push(spill);sprites.push(plume);group.add(...plume)
  }
  return sprites
}
export class TireEffects {
  constructor(scene) {
    this.group=new T.Group()
    scene.add(this.group)
    this.tracks=quadBatch(this.group,CAP,rubberTexture())
    this.smoke=quadBatch(this.group,PUFFS*2,smokeTexture())
    this.droplets=quadBatch(this.group,DROPS,glowMap())
    this.tracks.mesh.renderOrder=1
    this.smoke.mesh.renderOrder=3
    this.droplets.mesh.renderOrder=4
    this.droplets.mesh.material.blending=T.AdditiveBlending
    this.clouds=[]
    this.drops=[]
    this.rain=rainField(this.group)
    this.jets=jetKit(this.group)
    this.reset()
  }
  reset(){
    this.last=[null,null,null,null]
    this.seed=rng(9268)
    this.age=this.next=this.markCount=0
    this.elapsed=0
    this.rain.mesh.visible=false
    this.clouds.length=this.drops.length=0
    this.tracks.mesh.visible=this.smoke.mesh.visible=this.droplets.mesh.visible=false
    this.jets.forEach(set=>set.forEach(j=>j.visible=false))
  }
  afterfire(car,s,c){
    const {x,y,z,pitch,roll,heave,groundPitch,groundRoll,backfire}=car
    const [tail,...pipes]=outlets[car.id]
    this.jets.forEach((set,i)=>{
      const off=pipes[i],hot=backfire>.01&&off!=null
      for(let n=0;n<set.length;n++){
        const jet=set[n]
        jet.visible=hot
        if(!hot)continue
        const spill=n===3,flicker=.84+this.seed()*.28
        const dz=tail+(spill?.33:n*n*.044*backfire)*flicker
        const h=spill?.022-dz*sin(groundPitch)+off*sin(groundRoll)
          :.218+heave-dz*sin(pitch)+off*sin(roll)
        jet.position.set(x+s*dz+c*off,y+h,z+c*dz-s*off)
        if(spill)jet.rotation.set(groundPitch-Math.PI/2,car.yaw,groundRoll,'YXZ')
        else jet.scale.setScalar((n===0?.28:n===1?.22:.57)*flicker*backfire)
        jet.material.opacity=(spill?.89:n===2?.74:1.17)*backfire
      }
    })
  }
  mark(i,px,py,pz,width,slip,load,s,c,wet){
    // Offset the ribbon perpendicular to the actual contact trajectory,
    // including a broadside slide where tire heading and velocity diverge.
    if(slip<.22){this.last[i]=null;return}
    const prev=this.last[i],dx=prev?prev.px-px:s,dz=prev?prev.pz-pz:c
    const dist=hypot(dx,dz)
    if(dist<.096)return
    const wx=width*dz/dist,wz=-width*dx/dist
    const left=[px-wx,py,pz-wz],right=[px+wx,py,pz+wz]
    const alpha=unit((slip-.17)*1.33)*(.57+.36*load)*(i<2?.63:1)*(1-.51*wet)
    if(prev&&dist<5){
      const {mesh,positions,colors}=this.tracks
      const k=this.next*4
      this.next=(this.next+1)%CAP
      positions.set(prev.left,3*k)
      positions.set(prev.right,3*k+3)
      positions.set(right,3*k+6)
      positions.set(left,3*k+9)
      for(let j=0;j<4;j++)colors.setXYZW(k+j,1,1,1,j<2?prev.alpha:alpha)
      positions.needsUpdate=colors.needsUpdate=true
      this.markCount=min(CAP,this.markCount+1)
      mesh.geometry.setDrawRange(0,this.markCount*6)
      mesh.visible=true
    }
    this.last[i]={left,right,px,pz,alpha}
  }
  update(car,dt,rain=0){
    const {x,y,z,yaw,spec,groundPitch,groundRoll,tireSlip,drift}=car
    const s=sin(yaw),c=cos(yaw),rear=spec.base*.5,random=this.seed
    this.afterfire(car,s,c)
    const wet=unit(rain)
    this.elapsed+=dt
    this.rain.update(car,this.elapsed,wet,s,c)
    const spray=wet*unit((abs(car.speed)-6)/22)
    const spacing=1/(18+30*max(drift,tireSlip)+15*spray)
    this.age+=dt
    const count=min(5,Math.floor(this.age/spacing))
    if(count)this.age%=spacing
    for(let i=0;i<4;i++){
      const w=car.wheels[i],side=i%2?1:-1,front=i<2
      const load=unit(w.load*3.5/(spec.mass*9.81))
      const slip=front?w.slip:max(w.slip,drift*.93)
      const off=side*spec.track*.5,station=front?-rear:rear
      const px=x+s*station+c*off,py=y+.021-station*sin(groundPitch)+off*sin(groundRoll),pz=z+c*station-s*off
      const width=car.id==='ae86'?.092:.127
      this.mark(i,px,py,pz,width,slip,load,s,c,wet)
      const smoke=unit((slip-.17)/.72)*(1-.66*wet)*unit(load*2)
      if(front||(!spray&&!smoke))continue
      for(let k=0;k<count;k++){
        // Interpolate emission points between physical updates. Narrow water
        // jets fan outward from the tread, smoke entrains the moving air.
        const lag=this.age+k*spacing
        const sx=px-car.vx*lag,sz=pz-car.vz*lag
        if(this.clouds.length<PUFFS){
          const haze=smoke>.11
          const spread=side*(.51+random()*1.36)
          this.clouds.push({
            x:sx,y:py,z:sz,angle:random()*Math.PI,
            vx:car.vx*.13+c*spread+(random()-.5)*1.41,
            vz:car.vz*.13-s*spread+(random()-.5)*1.41,
            age:0,extent:.79+random()*.63,life:haze?.88+random()*.55:.34+random()*.17,
            opacity:max(smoke*(.21+.14*load),spray*.094),
            rise:(.57+.32*random())*(haze?1:.47),hot:car.brake,swirl:random()*3-1.5
          })
        }
        for(let j=0;j<Math.ceil(spray*6);j++){
          if(this.drops.length>=DROPS)break
          const across=side*(.15+random()*2.47),speed=1+random()*2.7
          this.drops.push({
            x:sx,y:py+.041,z:sz,vx:car.vx*.092+c*across+s*speed,
            vy:(.41+random()*2.41)*(.51+.49*spray),vz:car.vz*.092-s*across+c*speed,
            alpha:spray*(.16+.41*random()),dx:c*.018,dz:-s*.018,age:0
          })
        }
      }
    }
    this.animateClouds(dt)
    this.animateDrops(dt)
  }
  animateDrops(dt){
    const {positions,colors,mesh}=this.droplets
    let total=0
    for(const p of this.drops){
      p.age+=dt
      p.vy-=dt*9.81
      if(p.age>.33||p.vy<-1.1)continue
      const k=4*total
      this.drops[total++]=p
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
      const x=p.x+p.vx*.016,y=p.y+p.vy*.016,z=p.z+p.vz*.016
      positions.setXYZ(k,p.x-p.dx,p.y,p.z-p.dz)
      positions.setXYZ(k+1,p.x+p.dx,p.y,p.z+p.dz)
      positions.setXYZ(k+2,x+p.dx,y,z+p.dz)
      positions.setXYZ(k+3,x-p.dx,y,z-p.dz)
      for(let j=0;j<4;j++)colors.setXYZW(k+j,.71,.81,.96,p.alpha*(1-p.age/.33))
    }
    this.drops.length=total
    mesh.visible=total>0
    mesh.geometry.setDrawRange(0,total*6)
    if(total)positions.needsUpdate=colors.needsUpdate=true
  }
  animateClouds(dt){
    const {positions,colors,mesh}=this.smoke
    let total=0
    for(const p of this.clouds){
      p.age+=dt
      if(p.age>=p.life)continue
      this.clouds[total]=p
      p.x+=p.vx*dt;p.z+=p.vz*dt
      const ratio=p.age/p.life
      const size=p.extent*(.33+p.age*1.39)
      const y=p.y+.19*p.age**2,h=size*p.rise*1.67
      // Crossed turbulent sheets retain volume from both the driving
      // camera and the reflection probe, independent of render order.
      const opacity=p.opacity*(1-ratio)**1.38
      const warm=.36*p.hot*(1-ratio)**4
      for(let layer=0;layer<2;layer++){
        const angle=p.angle+layer*Math.PI*.5+p.age*p.swirl
        const cs=cos(angle)*size,sn=sin(angle)*size
        const k=total*8+layer*4
        positions.setXYZ(k,p.x-cs,y,p.z+sn)
        positions.setXYZ(k+1,p.x+cs,y,p.z-sn)
        positions.setXYZ(k+2,p.x+cs,y+h,p.z-sn)
        positions.setXYZ(k+3,p.x-cs,y+h,p.z+sn)
        for(let j=0;j<4;j++)colors.setXYZW(k+j,.45+warm,.49,.56,opacity)
      }
      total++
    }
    this.clouds.length=total
    mesh.visible=total>0
    mesh.geometry.setDrawRange(0,total*12)
    if(total)positions.needsUpdate=colors.needsUpdate=true
  }
}
