import * as T from 'three/webgpu'
import {reflector,screenUV,texture,uniform,vec2,vec3,float,positionWorld as pos,cameraPosition as eye,smoothstep,mix} from 'three/tsl'
import {noise,rng,clamp,canvasMap} from './kit.js'
import {routes} from './route.js'

// R/G store gravel slopes. B is the height of broad depressions, A the dry diffuse response.
function bitumen(){
 const n=1024,f=noise(16),random=rng(4321),pixels=new Uint8Array(n*n*4)
 const tile=new Float32Array(n*n)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let u=x/n,v=y/n,macro=f(u,v,8)*.5+f(u,v,16)*.24+f(u,v,32)*.17+f(u,v,64)*.09
  let a=random(),b=f(u,v,256)
  let i=x+y*n
  tile[i]=a*.56+b*.32+f(u,v,128)*.12
  pixels[4*i+2]=255*macro
  pixels[4*i+3]=clamp(32+70*b+120*a+130*macro-44+45*(a>.91),0,255)
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let i=x+y*n
  pixels[4*i]=128+122*(tile[i]-tile[(x+1)%n+y*n])
  pixels[4*i+1]=128+122*(tile[i]-tile[x+(y+1)%n*n])
 }
 const t=new T.DataTexture(pixels,n,n)
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;t.needsUpdate=true
 return t
}
export function makeSurface(scene,world,garage,film=false){
 const asphalt=bitumen()
 const cracks=canvasMap(1024,1024,c=>{
  const r=rng(336)
  c.fillStyle='#fff';c.fillRect(0,0,1024,1024)
  for(let i=0;i<26;i++){
   let x=r()*1024,y=r()*1024,theta=r()*6
   for(let j=0;j<r()*60+4;j++){
    c.beginPath();c.moveTo(x,y);theta+=r()-.5
    x+=Math.cos(theta)*8+r()*5-2;y+=Math.sin(theta)*8+r()*5-2
    c.lineTo(x,y)
    c.strokeStyle='#413e3c44';c.lineWidth=1+r()*1.5;c.stroke()
   }
  }
  for(let i=0;i<25;i++){
   const x=r()*1024,y=r()*1024,w=19+r()*109,h=20+r()*155
   c.fillStyle='rgba(30,23,15,'+r()*.161+')';c.fillRect(x,y,w,h)
   c.strokeStyle='#161b253b';c.lineWidth=1+r()*1.4;c.strokeRect(x,y,w,h)
  }
  for(let i=0;i<9000;i++){
   const size=.2+r()*1.8
   c.fillStyle='rgba(50,45,40,'+r()*.31+')';c.fillRect(r()*1024,r()*1024,size,size)
  }
 },true)
 const mirror=reflector({resolutionScale:film?.73:.56,bounces:false,generateMipmaps:true})
 mirror.target.rotation.x=-Math.PI/2;scene.add(mirror.target)
 const car=uniform(new T.Vector2()),axis=uniform(new T.Vector2()),garageU=uniform(0),brakes=uniform(0),night=uniform(1)
 const clock=uniform(0),rain=uniform(1),extents=uniform(new T.Vector2())
 const uv=pos.xz
 const micro=texture(asphalt,uv.mul(.13)),macro=texture(asphalt,uv.mul(.039))
 const diffuse=texture(cracks,uv.mul(.047)).r
 const depressions=texture(asphalt,vec2(uv.x.add(uv.y.mul(.44)),uv.y.sub(uv.x.mul(.52))).mul(.015))
 const height=macro.b.mul(.52).add(micro.b.mul(.16)).add(depressions.b.mul(.32))
 const wet=smoothstep(.444,.61,height).mul(rain)
 const puddle=smoothstep(float(.684).sub(rain.mul(.148)),float(.726).sub(rain.mul(.142)),height.add(grainBias(micro))).mul(rain.mul(.58).add(.42)).mul(garageU.oneMinus())
 function grainBias(m){return m.r.sub(.5).mul(.027)}
 const gravel=micro.a.mul(.82).add(macro.a.mul(.36))
 const grain=micro.rg.sub(.5).add(macro.rg.sub(.5).mul(.6))
 const d=pos.sub(eye).length()
 // Delayed drips, a damped train of rings expanding in metres.
 const cells=uv.mul(1.55),tile=cells.floor()
 const phase=tile.dot(vec2(48.34,19.03)).sin().mul(32837.98).fract()
 const ring=clock.mul(.76).add(phase).fract()
 const center=cells.fract().sub(.5).add(vec2(phase.sub(.5),phase.mul(57).fract().sub(.5)).mul(.36))
 const radius=center.length(),a=radius.sub(ring.mul(.51))
 const pulse=a.mul(142).sin().mul(smoothstep(.005,.074,a.abs()).oneMinus()).mul(smoothstep(.13,.53,ring).oneMinus())
 const rings=center.div(radius.add(.01)).mul(pulse).mul(puddle).mul(.026).mul(smoothstep(5,18,d).oneMinus())
 const ripples=grain.add(vec2(micro.b.sub(.5),macro.b.sub(.5)).mul(.105)).mul(mix(1,.44,wet)).mul(mix(1,.19,puddle)).mul(mix(1,.36,garageU)).add(rings)
 const uvOffset=ripples.mul(vec2(.041,.217)).mul(float(1).div(d.mul(.033).add(.78)))
 mirror.uvNode=screenUV.flipX().add(uvOffset).clamp(.001,.999)
 mirror.levelNode=mix(mix(2.92,1.38,wet),float(.17),puddle).add(garageU.mul(.22))
 const facing=eye.sub(pos).normalize().y.abs().oneMinus().pow(4.15)
 const offset=uv.sub(car),cx=offset.dot(axis).abs(),cz=offset.dot(vec2(axis.y.negate(),axis.x))
 const footprint=smoothstep(.74,1.31,cx.div(extents.x.add(.26)).pow(4).add(cz.abs().div(2.33).pow(4)).pow(.25))
 const tire=smoothstep(.09,.37,vec2(cx.sub(extents.x),cz.abs().sub(extents.y)).length())
 const ao=footprint.mul(.91).add(.09).mul(tire.mul(.98).add(.02))
 const fresnel=mix(.046,.89,facing)
 const lacquer=mix(.074,.255,facing)
 const fogged=mix(mix(.104,.295,wet).mul(facing.add(.47)).mul(rain.mul(.946).add(.054)).add(fresnel.mul(puddle).mul(.68)),lacquer,garageU)
 const red=smoothstep(197,202,pos.z).max(smoothstep(329,338,pos.x).mul(smoothstep(177,183,pos.z)))
 const mat=new T.MeshStandardNodeMaterial({metalness:.038})
 mat.colorNode=mix(mix(vec3(.112,.112,.117),vec3(.055,.06,.072),rain).mul(mix(vec3(1),vec3(3.16,.92,.78),red)),vec3(.24,.265,.27),garageU).mul(gravel.pow(1.55)).mul(diffuse).mul(ao).mul(mix(1,.74,wet)).mul(mix(1,.46,puddle))
 mat.roughnessNode=mix(mix(.79,.53,wet),.35,puddle).add(micro.b.sub(.5).mul(.08))
 const tail=cx.sub(.64).abs().div(.47).pow(2).add(cz.sub(2.58).abs().div(1.28).pow(2)).negate().exp()
 const beam=smoothstep(1.9,3.8,cz.negate()).mul(smoothstep(3.4,21,cz.negate()).oneMinus()).mul(smoothstep(.25,1.2,cx.sub(.65).abs().div(cz.abs().mul(.19).add(.72))).oneMinus())
 mat.emissiveNode=mirror.rgb.clamp(0,6).mul(fogged).mul(gravel).mul(ao).mul(diffuse)
  .add(vec3(1,.012,.002).mul(tail).mul(brakes.mul(.77).add(.145)).mul(gravel).mul(night))
  .add(vec3(.107,.14,.182).mul(beam).mul(gravel).mul(night))
 const street=new T.Mesh(new T.PlaneGeometry(233,300).rotateX(-Math.PI/2),mat)
 world.add(street)
 const floor=new T.Mesh(new T.PlaneGeometry(60,56).rotateX(-Math.PI/2),mat);garage.add(floor)
 const pts=[],indices=[]
 for(const route of routes.filter(line=>line[0].id!==14))route.forEach(({x,y,z,w,nx,nz,id},i)=>{
  const k=pts.length/3
  for(let s of [-1,1])pts.push(x+nx*s*w,y-.001-(id-6)*.00045,z+nz*s*w)
  if(i)indices.push(k-2,k-1,k,k,k-1,k+1)
 })
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(indices);geo.computeVertexNormals()
 const fly=new T.Mesh(geo,mat);world.add(fly)
 street.receiveShadow=fly.receiveShadow=floor.receiveShadow=true
 return {mat,mirror,ao,update(c,showroom,mode,tunnel,dt=0,n=0,g=0){
  if(!tunnel&&!showroom)clock.value=(clock.value+dt)%125
  extents.value.set(c.spec.track*.5,c.spec.base*.5)
  rain.value=showroom?0:tunnel?.18:.022+.148*g+.978*n
  garageU.value=showroom?1:0;night.value=(showroom||tunnel)?1:.024+.976*n+.29*g
  car.value.set(c.x,c.z);axis.value.set(Math.cos(c.yaw),-Math.sin(c.yaw));brakes.value=c.brake||0
  mirror.target.position.y=c.y-.006
  mirror.target.rotation.set(c.groundPitch||0,c.yaw,0,'YXZ')
  mirror.target.rotateX(-Math.PI/2);mirror.target.position.x=c.x;mirror.target.position.z=c.z
  mirror.target.updateMatrixWorld()
 }}
}
