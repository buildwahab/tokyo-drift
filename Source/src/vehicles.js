import * as T from 'three/webgpu'
import {cubeTexture,reflectVector,normalView,positionViewDirection,vec3,float,positionLocal,normalLocal,texture,mix,vec2,materialOpacity,uniform} from 'three/tsl'
import {cockpitGauges} from './gauges.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {glowMap,halo,V,canvasMap,rng} from './kit.js'

export const models={
 supra:['Toyota','Supra MK4','JZA80   /   2JZ-GTE',1.063,2.21],
 r34:['Nissan','Skyline GT-R','R34   /   RB26DETT',1.085,2.29],
 rx7:['Mazda','RX-7 FD','FD3S   /   13B-REW',1.035,2.08],
 ae86:['Toyota','Sprinter Trueno','AE86   /   4A-GE',1.106,2.11],
 r35:['Nissan','GT-R R35','R35   /   VR38DETT',1.092,2.34]
}
export const ids=Object.keys(models)
export function vehicles(scene,renderer,road,film=false){
 const cache={},loader=new GLTFLoader(),root=new T.Group()
 scene.add(root)
 const glow=glowMap(),day=uniform(1),night=uniform(0)
 // Local, mip-filtered grain prevents sub-pixel sparkle from crawling at speed.
 const seed=rng(5339)
 const grains=new T.DataTexture(Uint8Array.from({length:256*256},()=>seed()*256),256,256,T.RedFormat)
 grains.generateMipmaps=true;grains.wrapS=grains.wrapT=T.RepeatWrapping
 grains.minFilter=T.LinearMipmapLinearFilter;grains.magFilter=T.LinearFilter;grains.needsUpdate=true
 function grain(freq){
  const q=positionLocal.mul(freq),n=normalLocal.abs().pow(4)
  const sample=st=>texture(grains,st).r
  return sample(q.xz).mul(n.y).add(sample(q.xy).mul(n.z)).add(sample(q.zy).mul(n.x))
   .div(n.x.add(n.y).add(n.z).max(.001)).sub(.5)
 }
 const weave=canvasMap(256,256,c=>{
  for(let i=0;i<64;i++)for(let j=0;j<64;j++){
   const warp=(i+j)%4<2
   for(let n=0;n<4;n++){
    const v=(warp?120:75)+[0,28,53,6][n]
    c.fillStyle='rgb('+v+','+(v+4)+','+(v+6)+')'
    c.fillRect(4*i+(warp?n:0),4*j+(warp?0:n),warp?1:4,warp?4:1)
   }
  }
 },true)
 // Use a simple non-recursive floor for the underside of the paint probe.
 const step=new T.Mesh(new T.PlaneGeometry(120,120),new T.MeshBasicMaterial({color:0x242937,side:T.DoubleSide}))
 step.rotation.x=-Math.PI*.5;step.visible=false;scene.add(step)
 const cube=new T.CubeRenderTarget(film?512:256,{type:T.HalfFloatType,minFilter:T.LinearFilter,generateMipmaps:false})
 const probe=new T.CubeCamera(.18,180,cube)
 let last=V(9e4,0,0),face=0,current
 function finish(src,id,rotor=false){
  const name=src.name
  if(!['Paint','Enamel','Carbon','Chrome','Glass','Lens','Rim','Steel','Rubber'].includes(name)){
   if(src.map)src.map.anisotropy=8
   return src
  }
  const glass=name==='Glass',lens=name==='Lens',body=name==='Paint'||name==='Enamel'
  const mat=new T.MeshPhysicalNodeMaterial()
  mat.name=name;mat.color.copy(src.color);mat.map=src.map
  if(mat.map)mat.map.anisotropy=8
  mat.metalness=src.metalness;mat.roughness=src.roughness;mat.side=src.side
  const pearl=id==='r34',flake=body?grain(1.39):null
  if(body){
   mat.clearcoat=.91;mat.clearcoatRoughness=.163;mat.ior=1.49
   mat.clearcoatRoughnessNode=day.mul(.045).add(.157)
   // Lower sills receive less indirect skylight than the beltline.
   mat.aoNode=positionLocal.y.smoothstep(.107,.687).mul(.262).add(.738)
   mat.roughnessNode=flake.mul(pearl?.14:.085).add(day.mul(.053).add(.232))
   mat.metalness=pearl?.5:id==='r35'?.31:.17
   mat.color.multiplyScalar(pearl?1.14:.926)
  }
  if(name==='Rubber'){
   // Fine mould texture. Sidewall rings and relief lettering are actual meshes.
   const tread=grain(2.37)
   mat.colorNode=tread.mul(.019).add(vec3(.022,.023,.025))
   mat.roughnessNode=tread.mul(.22).add(night.mul(-.214)).add(.73)
   mat.emissiveNode=day.mul(vec3(.006,.0065,.007)).add(vec3(.0017,.0019,.0023))
   return mat
  }
  if(glass){mat.transparent=true;mat.opacity=.47;mat.depthWrite=false;mat.color.set(0x10202a);mat.metalness=.075;mat.roughness=.13;mat.side=T.DoubleSide;mat.forceSinglePass=true}
  if(lens){mat.transparent=true;mat.opacity=.26;mat.depthWrite=false;mat.side=T.DoubleSide;mat.forceSinglePass=true}
  if(name==='Carbon'){
   // Object-space twill keeps the fiber pitch constant on unmapped body parts.
   const q=positionLocal.mul(2.65),n=normalLocal.abs().pow(4)
   const rolled=coords=>texture(weave,vec2(coords.x.add(coords.y),coords.x.sub(coords.y))).r
   const t=rolled(q.xz).mul(n.y).add(rolled(q.xy).mul(n.z)).add(rolled(q.zy).mul(n.x)).div(n.x.add(n.y).add(n.z))
   mat.colorNode=vec3(.034,.038,.046).mul(t.mul(1.7).add(.35))
   mat.roughnessNode=t.mul(.17).add(.24)
   mat.clearcoat=.85;mat.clearcoatRoughness=.21
  }
  let spec=cubeTexture(cube.texture,reflectVector).rgb
  // A rough clear coat softens the cubemap before it hits the body.
  if(body||glass){
   const scatter=glass?.0019:.0057
   let filtered=spec.mul(2)
   for(const p of [[1,1,1],[-1,1,-1],[1,-1,-1],[-1,-1,1]]){
    filtered=filtered.add(cubeTexture(cube.texture,reflectVector.add(vec3(...p).mul(scatter))).rgb)
   }
   spec=filtered.div(6)
  }
  spec=spec.clamp(0,5)
  const fresnel=float(1).sub(normalView.dot(positionViewDirection).abs()).clamp().pow(4)
  const factor=glass?.219:body?(pearl?.094:.061):name==='Chrome'?.48:name==='Carbon'?.041:lens?.185:name==='Rim'?.114:.148
  const reflected=spec.mul(fresnel.mul(glass?.82:body?.56:.35).add(factor))
  const tint=body&&pearl?mix(vec3(.74,.81,1.17),vec3(1.08,.67,.96),fresnel):glass?vec3(.81,.96,1):vec3(1)
  mat.emissiveNode=reflected.mul(tint)
  if(body){
   const mica=flake.mul(pearl?.79:.24).mul(day.mul(.6).add(.4)).add(1)
   mat.emissiveNode=mat.emissiveNode.mul(mica)
  }
  if(name==='Steel'||name==='Rim'){
   // A satin metal finish responds to bounced sky light under the wheel arch.
   const bounce=name==='Steel'?vec3(.058,.058,.061):vec3(.022,.022,.023)
   mat.emissiveNode=mat.emissiveNode.add(bounce.mul(night.mul(-.74).add(1)))
   if(name==='Rim'){mat.roughness=.29;mat.color.multiplyScalar(1.34)}
  }
  if(rotor){
   // Circular wear follows the machined friction surface, with spokes and
   // arches reducing the light reaching the steel and its reflected view.
   const radius=positionLocal.zy.length()
   const wear=texture(grains,vec2(radius.mul(1.22),.38)).r
   const exposed=positionLocal.x.abs().smoothstep(.026,.088)
   const cavity=exposed.mul(.61).add(.39)
   mat.aoNode=cavity
   mat.roughnessNode=wear.mul(.21).add(.329)
   mat.emissiveNode=mat.emissiveNode.mul(cavity).mul(wear.mul(.409).add(.795))
  }
  if(glass)mat.opacityNode=fresnel.mul(.31).add(.69).mul(materialOpacity)
  return mat
 }
 async function prepare(id){
  const packed=document.getElementById('packed-'+id)
  let gltf
  if(packed){
   const bytes=Uint8Array.from(atob(packed.textContent),s=>s.charCodeAt(0))
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
   gltf=await loader.parseAsync(await new Response(stream).arrayBuffer(),'')
  }else gltf=await loader.loadAsync('/public/cars/'+id+'.glb')
  const model=gltf.scene
  const materials=new Map(),wheels=[],chassis=new T.Group(),item=new T.Group()
  item.add(chassis);chassis.add(model);model.updateMatrixWorld(true)
  model.traverse(node=>{
   if(!node.isMesh)return
   const src=node.material
   node.castShadow=src.name!=='Glass';node.receiveShadow=true
   const rotor=src.name==='Steel'&&node.parent.name.startsWith('Wheel')
   const key=rotor?'brakeRotor':src
   if(!materials.has(key))materials.set(key,finish(src,id,rotor))
   node.material=materials.get(key)
  })
  const steering=model.getObjectByName('Steering'),gauges=cockpitGauges(model,id,cube.texture)
  const calipers=[]
  for(const a of ['FL','FR','RL','RR']){
   const w=model.getObjectByName('Wheel'+a)
   if(!w)throw new Error('Wheel rig missing '+a)
   item.attach(w);wheels.push(w)
   const carrier=model.getObjectByName('Caliper'+a)
   if(carrier){item.attach(carrier);calipers.push(carrier)}
  }
  const m=[...materials.values()],brake=m.find(v=>v.name==='Brake'),glass=m.find(v=>v.name==='Glass')
  const marker=m.find(v=>v.name==='Marker'),head=m.find(v=>v.name==='Headlight'),ruby=m.find(v=>v.name==='Ruby')
  const haloLights=[]
  for(let s of [-1,1]){
   haloLights.push(halo(chassis,glow,s*.62,id==='ae86'?.625:.735,models[id][4]+.115,1.01,0xff1204,.48))
  }
  return {gauges,item,chassis,wheels,steering,brake,glass,haloLights,calipers,marker,head,ruby}
 }
 let ticket=0
 async function select(id){
  const n=++ticket
  const obj=await (cache[id]??=prepare(id))
  if(ticket!==n)return false
  root.clear();root.add(obj.item);current=obj
  return true
 }
 function update(c,cockpit,dayWeight=0,nightWeight=1){
  const {chassis,wheels,brake,steering,glass,haloLights,item,calipers,marker,head,ruby}=current
  day.value=dayWeight;night.value=nightWeight
  const sunset=1-dayWeight-nightWeight
  step.material.color.setRGB(.014+.121*dayWeight+.091*sunset,.017+.111*dayWeight+.057*sunset,.026+.092*dayWeight+.035*sunset)
  root.position.set(c.x,c.y,c.z);root.rotation.y=c.yaw
  item.rotation.set(c.groundPitch,0,c.groundRoll,'YXZ')
  chassis.position.y=c.heave;chassis.rotation.set(c.bodyPitch,0,c.bodyRoll)
  wheels.forEach((w,i)=>{w.rotation.set(c.wheels[i].spin,c.wheels[i].steer||0,0,'YXZ')})
  calipers.forEach((carrier,i)=>{carrier.rotation.y=c.wheels[i].steer||0})
  current.gauges(c,cockpit)
  if(steering)steering.rotation.z=c.steer*6.6
  const light=nightWeight+.48*sunset
  if(brake)brake.emissiveIntensity=.154+light*1.67+4.9*c.brake
  if(head)head.emissiveIntensity=.37+5.63*light
  if(marker)marker.emissiveIntensity=.056+.794*light
  if(ruby)ruby.emissiveIntensity=.045+.255*light
  if(glass)glass.opacity=cockpit?.061:.521+dayWeight*.117
  for(let m of haloLights)m.material.opacity=.333*light+(.161+.29*light)*c.brake
 }
 function reflect(force){
  const distance=last.distanceTo(root.position)
  if(!force&&distance<(film?.001:.17))return
  root.visible=false;road.visible=false;step.visible=true
  step.position.copy(root.position);step.position.y-=.04
  probe.position.copy(root.position);probe.position.y+=1.06
  if(film||force||distance>26){
   probe.update(renderer,scene)
  }else{
   probe.updateMatrixWorld()
   const old=renderer.getRenderTarget()
   const idx=[0,1,4,5,2,3][face++%6]
   renderer.setRenderTarget(cube,idx)
   renderer.render(scene,probe.children[idx])
   renderer.setRenderTarget(old)
  }
  step.visible=false;road.visible=true;root.visible=true;last.copy(root.position)
 }
 return {root,select,update,reflect}
}
