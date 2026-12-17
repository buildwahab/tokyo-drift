import * as T from 'three/webgpu'
import {positionLocal,vec3,vec2,uniform,texture,mix,asin,atan,smoothstep,float} from 'three/tsl'
import {clamp,V} from './kit.js'

// R is optical depth integrated through cumulus, G and B are the two
// single-scattering lobes. No color photograph is sampled by the sky.
export async function atmosphere(){
 const embedded=document.getElementById('cloud-field')
 const map=await new T.TextureLoader().loadAsync(embedded?'data:image/png;base64,'+embedded.textContent:'/public/cloud-scattering.png')
 map.flipY=false;map.wrapS=T.RepeatWrapping
 const sun=uniform(V(.2,.8,-.58)),day=uniform(1),night=uniform(0),gold=uniform(0)
 const ray=positionLocal.normalize(),h=ray.y.clamp(0,1)
 const cloud=texture(map,vec2(atan(ray.z,ray.x).div(Math.PI*2).add(.5),asin(h).div(1.16))).rgb
 const air=h.mul(-4.8).exp()
 const mask=smoothstep(.127,.24,h).mul(smoothstep(.87,1,h).oneMinus())
 const dist=ray.sub(sun).length()
 const halo=dist.mul(-4.5).exp().mul(.53).add(dist.mul(-29).exp().mul(2.1))
 const disc=smoothstep(.008,.011,dist).oneMinus().mul(18)
 const back=halo.add(disc).mul(h.mul(12).clamp())
 const clouds=cloud.r.mul(mask)
 const daylight=mix(vec3(.039,.259,.753),vec3(.94,1.31,1.58),air)
  .mul(clouds.oneMinus()).add(vec3(.39,.54,.72).mul(clouds)).add(vec3(1.65,1.61,1.56).mul(cloud.g).mul(mask))
  .add(vec3(1,.92,.78).mul(back).mul(clouds.mul(.78).oneMinus()))
 const evening=mix(vec3(.089,.18,.46),vec3(2.68,1.12,.412),air)
  .mul(clouds.oneMinus()).add(vec3(.35,.23,.29).mul(clouds)).add(vec3(2.23,1.16,.58).mul(cloud.b).mul(mask))
  .add(vec3(2.17,1.14,.411).mul(back).mul(clouds.mul(.77).oneMinus()))
 const midnight=mix(vec3(.0015,.003,.011),vec3(.043,.061,.098),air).mul(clouds.mul(.36).oneMinus())
 const background=daylight.mul(day).add(evening.mul(gold)).add(midnight.mul(night))
 const weights=[1,0,0],origin=[1,0,0],dest=[1,0,0]
 let prev='',t=1
 function change(mode,dt,snap){
  if(mode!==prev){
   weights.forEach((v,i)=>{origin[i]=v;dest[i]=Number(mode===['day','sunset','night'][i])})
   t=snap||!prev?1:0;prev=mode
  }
  t=clamp(t+dt*.64,0,1)
  const u=t*t*(3-2*t)
  weights.forEach((v,i)=>weights[i]=origin[i]*(1-u)+dest[i]*u)
  const [d,g,n]=weights
  day.value=d;gold.value=g;night.value=n
  sun.value.set(.225*d-.23*g+.36*n,.84*d+.205*g+.71*n,-.636*d-.96*g-.65*n).normalize()
  return {d,g,n,direction:sun.value,transition:t<1}
 }
 return {background,change}
}
