import * as T from 'three/webgpu'
import {batch,rng,tau} from './kit.js'

// Fallen petals gather in irregular swathes at the curbs. Airborne instances
// share one mesh and use a local gust with a brief wake behind the vehicle.
export function blossomFall(world){
 const random=rng(27833),group=new T.Group()
 world.add(group)
 const geo=new T.CircleGeometry(.5,6).rotateX(-Math.PI/2)
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
 const flowers=batch(group,mat,geo),colors=[0xc78785,0xcdaaa7,0xe7bfc1,0xe9d8ce]
 for(let k=0;k<880;k++){
  let s=random()<.5?-1:1,x=-104+s*(3.84-3.4*random()**3),z=277*random()-138
  if(Math.abs(z)<10)continue
  for(let i=0;i<17;i++){
   const size=.014+random()*.023
   flowers(x+random()*.66-.33,.018,z+random()*2,size,1,size*.66,colors[i%4],random()*tau)
  }
 }
 flowers.finish()
 const count=520,obj=new T.Object3D(),particles=new T.InstancedMesh(geo,mat,count)
 particles.frustumCulled=false
 group.add(particles)
 const petals=Array.from({length:count},(_,i)=>{
  particles.setColorAt(i,new T.Color(colors[i%4]))
  return {x:-107+random()*6,z:random()*274-137,y:.15+random()*5,f:random()*tau,size:.026+random()*.022}
 })
 let seconds=0
 return (c,dt,mode)=>{
  group.visible=c.x< -30&&Math.abs(c.z)<198
  if(!group.visible)return
  mat.color.setScalar(mode==='day'?.99:mode==='sunset'?.72:.34)
  seconds+=dt
  for(let i=0;i<count;i++){
   const p=petals[i],k=seconds*1.3+p.f,t=(5.4+p.y-(seconds*(.51+.2*Math.sin(p.f)))%5.4)%5.4
   const wake=Math.exp(-((p.x-c.x)**2+(p.z-c.z)**2)*.14)*Math.min(1,Math.abs(c.speed)*.06)
   obj.position.set(p.x+Math.sin(k)*.46+wake*Math.sin(p.f),t+.54*wake,p.z+.49*Math.sin(.77*k+.21*p.z))
   obj.rotation.set(Math.sin(k*2),p.f+seconds,Math.cos(k*3))
   obj.scale.set(p.size,1,p.size*.63);obj.updateMatrix()
   particles.setMatrixAt(i,obj.matrix)
  }
  particles.instanceMatrix.needsUpdate=true
 }
}
