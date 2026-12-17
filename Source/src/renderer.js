import * as T from 'three/webgpu'
import {pass} from 'three/tsl'
import {optics} from './optics.js'
import {ao} from 'three/addons/tsl/display/GTAONode.js'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {blossomFall} from './petals.js'
import {buildGarage} from './garage.js'
import {skyline} from './horizon.js'
import {makeSurface} from './surface.js'
import {roads,urbanRoads} from './roads.js'
import {createCity} from './city.js'
import {vehicles} from './vehicles.js'
import {TireEffects} from './effects.js'
import {project} from './route.js'
import {V,clamp} from './kit.js'

import {wards} from './wards.js'
import {buildLandmarks} from './landmarks.js'
import {atmosphere} from './atmosphere.js'
function linearTriplet(d,g,n){
 return [d,g,n].map(value=>new T.Color(value))
}
const haze=linearTriplet(0xd2e3f3,0xe4a879,0x26344a)
const skylight=linearTriplet(0xc1dafa,0xc3d1f2,0xb8ceff)
const bounced=linearTriplet(0xc5bba7,0xd0a694,0x685768)
const solar=linearTriplet(0xffedcf,0xffa158,0xcdddff)
export async function createRenderer(canvas,progress){
 const params=new URLSearchParams(location.search)
 const film=params.has('cinema')
 const r=new T.WebGPURenderer({canvas,antialias:true,powerPreference:'high-performance',forceWebGL:params.has('webgl')})
 await r.init()
 r.toneMapping=T.ACESFilmicToneMapping
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene(),world=new T.Group(),garage=new T.Group()
 scene.add(world,garage)
 const camera=new T.PerspectiveCamera(48,innerWidth/innerHeight,.055,1000)
 scene.fog=new T.FogExp2(0x192334,.007)
 const road=makeSurface(scene,world,garage,film)
 await progress(21)
 const city=createCity(world),petals=blossomFall(world)
 await progress(44)
 const climate=await atmosphere(),garageLights=buildGarage(garage)
 roads(world);const outer=urbanRoads(world),distant=skyline(world)
 world.traverse(o=>{
  if(o.material?.name==='Marking'){
   o.material.opacityNode=road.ao
   o.receiveShadow=true
  }
 })
 const district=wards(world),landmarks=buildLandmarks(world)
 const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight()
 // A short moving shadow frustum resolves the car, facades and trees at street level.
 sun.castShadow=true
 sun.shadow.mapSize.setScalar(film?3584:2048)
 Object.assign(sun.shadow.camera,{left:-39,right:39,top:39,bottom:-39,near:1,far:211})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.00014;sun.shadow.normalBias=.038;sun.shadow.radius=film?3.5:2.15
 sun.shadow.autoUpdate=false
 const sunlight=V(),shadowCenter=V(0,5,0)
 city.group.traverse(mesh=>{
  if(mesh.isMesh&&!mesh.material.transparent)mesh.castShadow=true
 })
 scene.add(sun.target)
 const pools=Array.from({length:6},()=>new T.PointLight(0xffdcb5,0,16,2))
 const spot=new T.SpotLight(0xe0f1ff,145,43,.59,.66,1.72)
 const rim=new T.PointLight(0xffdad4,16,11,2)
 scene.add(hemi,sun,...pools,spot,spot.target,rim)
 const cars=vehicles(scene,r,road.mat,film),fx=new TireEffects(world)
 await progress(60)
 const pipe=new T.RenderPipeline(r),view=pass(scene,camera,{samples:4}),source=view.getTextureNode('output')
 const glow=bloom(source,.2,.41,.99)
 const occlusion=ao(view.getTextureNode('depth'),null,camera)
 occlusion.resolutionScale=film?.75:.58
 occlusion.radius.value=.78;occlusion.thickness.value=1.4;occlusion.samples.value=film?18:12;occlusion.scale.value=1.27
 const shade=occlusion.getTextureNode().r.mul(.72).add(.28)
 const lens=optics(camera,view,glow,shade,film)
 pipe.outputNode=lens.output
 let rain=0,changing=false,prev='',frame=0,changed=true,lamps=[],quality=params.has('hq')?1.5:1
 function size(){
  r.setPixelRatio(Math.min(devicePixelRatio,1.5)*quality)
  r.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 }
 size();window.addEventListener('resize',size)
 function adjust(scale){
  quality=scale;size()
 }
 const allLights=city.lights.concat(outer.lights,district.lights,landmarks.lights)
 const darkness=new T.Color(0x101417)
 function update(c,dt,mode,inGarage,camId,freeze=false){
  const key=inGarage?'garage':mode,p=project(c.x,c.z)
  const {d:dLight,g,n,direction,transition}=climate.change(mode,dt,film||inGarage||prev==='garage')
  rain=inGarage||p.tunnel?0:n
  const tint=(target,[a,b,c])=>target.setRGB(a.r*dLight+b.r*g+c.r*n,a.g*dLight+b.g*g+c.g*n,a.b*dLight+b.b*g+c.b*n)
  if(key!==prev){
   changed=true;prev=key
   garage.visible=inGarage;world.visible=!inGarage
   scene.backgroundNode=inGarage?null:climate.background
   scene.background=inGarage?darkness:null
  }
  if(inGarage){
   scene.fog.color.set(0x212a31);scene.fog.density=.023
   hemi.color.set(0xb5c3d2);hemi.groundColor.set(0x7e848d);hemi.intensity=.69
   sun.color.set(0xe2eeff);sun.intensity=.44;r.toneMappingExposure=1.02
   sunlight.set(3.3,6.8,-4).normalize().multiplyScalar(101)
   sun.shadow.intensity=.5;glow.strength.value=.145
  }else{
   tint(scene.fog.color,haze);tint(hemi.color,skylight);tint(hemi.groundColor,bounced);tint(sun.color,solar)
   const enclosed=p.tunnel?1:0
   scene.fog.density=(.00291*dLight+.0035*g+.0079*n)*(p.id>=6?.75:1)
   if(enclosed)scene.fog.color.set(0x353b44)
   hemi.intensity=enclosed?1.17:dLight*2.55+g*1.96+n*1.3
   sun.intensity=enclosed?.48:dLight*4.64+g*5.8+n*1.08
   r.toneMappingExposure=dLight*.99+g*1.04+n*.95
   sunlight.copy(direction).multiplyScalar(101)
   sun.shadow.intensity=dLight*.98+g*.96+n*.48
   glow.strength.value=.066*dLight+.102*g+.165*n
   city.update(c.x,c.z,mode,dLight,n);petals(c,dt,mode);distant(dLight,g,n)
   district.update(c.x,c.z,mode,dLight,n);district.waterView(camera.position,c,dt);landmarks.update(c.x,c.z,mode,dLight,n)
  }
  const force=changed||film||frame%2===0
  if(force){
   const sources=inGarage?garageLights:allLights
   lamps=sources.map(o=>[o,(o.x-c.x)**2+(o.z-c.z)**2]).sort((a,b)=>a[1]-b[1])
  }
  pools.forEach((l,i)=>{
   const [a,d]=lamps[i]||[]
   if(!a){l.intensity=0;return}
   l.position.set(a.x,a.y,a.z)
   l.color.set(a.color).lerp(new T.Color(0xffffff),inGarage?.12:.085)
   l.distance=inGarage?13:23
   const fade=clamp(((lamps[pools.length]?.[1]??600)-d)/(inGarage?14:60),0,1)
   l.intensity=(inGarage?36:p.tunnel?54:p.id>=6?110:51)*(a.power??1)*clamp((440-d)/260,0,1)*fade*(inGarage||p.tunnel?1:.018*dLight+.38*g+n)
  })
  rim.position.set(c.x-3.4,c.y+3.2,c.z+2.5);rim.intensity=inGarage?15:p.tunnel?4:10*n+g*4+2*dLight
  rim.color.set(inGarage?0xffd3b3:0xb6dcff)
  spot.position.set(c.x-2.06*Math.sin(c.yaw),c.y+.61,c.z-2.06*Math.cos(c.yaw))
  spot.target.position.set(c.x-19*Math.sin(c.yaw),c.y+19*c.groundPitch-.26,c.z-19*Math.cos(c.yaw))
  spot.intensity=inGarage?36:p.tunnel?155:112*n+19*g+2*dLight
  lens.update(c,dt,inGarage,camId)
  road.update(c,inGarage,mode,p.tunnel,dt,n,g);cars.update(c,camId===1,inGarage||p.tunnel?0:dLight,inGarage||p.tunnel?1:n)
  if(!freeze&&!inGarage)fx.update(c,dt,rain)
  const dirty=changed||changing||transition||Math.abs(c.speed)>.02||Math.abs(c.yawRate)>.01
  cars.reflect(changed||changing&&frame%4===0||changing&&!transition);changed=false;changing=transition
  if(dirty){
   shadowCenter.set(c.x-Math.sin(c.yaw)*8,c.y+6,c.z-Math.cos(c.yaw)*8)
   sun.position.copy(sunlight).add(shadowCenter);sun.target.position.copy(shadowCenter)
   sun.shadow.needsUpdate=true
  }
  pipe.render()
  frame++
 }
 return {r,scene,fade:lens.fade,title:lens.title,camera,update,cars,fx,adjust,road,refresh(){changed=true},get rain(){return rain},get frame(){return frame},get quality(){return quality}}
}
