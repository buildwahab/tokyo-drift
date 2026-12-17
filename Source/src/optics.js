import {canvasMap} from './kit.js'
import {texture,vec2,vec3,vec4,hash,float,uniform,uv,smoothstep,mix,screenCoordinate} from 'three/tsl'
import {Vector3,Vector2} from 'three/webgpu'

// Render the same rising-sun wordmark as the HUD at the end of the film.
function endCard(){
 return canvasMap(1536,640,c=>{
  c.save();c.translate(94,363);c.transform(1,0,-.23,1,0,0)
  c.fillStyle='#ffffff';c.font='900 367px "Arial Black",Arial';c.letterSpacing='-27px'
  const width=c.measureText('TOKY').width
  c.scale(1020/width,1);c.fillText('TOKY',0,0)
  c.restore();c.save()
  c.translate(1271,230);c.transform(1,0,-.23,1,0,0)
  c.fillStyle='#ff3245';c.beginPath();c.ellipse(0,0,149,135,0,0,Math.PI*2);c.fill()
  for(const [y,h] of [[3,9],[42,12],[78,15]])c.clearRect(-160,y,320,h)
  c.restore()
  c.font='900 109px Arial';c.fillStyle='#fff';c.letterSpacing='136px'
  const text='DRIFT'
  c.translate(97,532);c.scale(1296/(c.measureText(text).width-136),1);c.fillText(text,0,0)
 })
}
// A tracking camera keeps the chassis sharp. Reconstruct the street samples in
// car space from Z for shutter displacement and set the focal plane independently.
export function optics(camera,view,glow,shade,film){
 const src=view.getTextureNode('output'),z=view.getViewZNode().negate().max(.08)
 const stop=uniform(0),focus=uniform(6),fade=uniform(1)
 const projection=uniform(new Vector2()),velocity=uniform(new Vector3())
 const car=uniform(new Vector3()),across=uniform(new Vector3()),along=uniform(new Vector3()),up=uniform(new Vector3())
 const wheel=uniform(new Vector3()),travel=uniform(new Vector2())
 const ray=uv().sub(.5).div(projection)
 const local=vec3(ray,-1).mul(z).add(car)
 const hero=vec3(local.dot(across),local.dot(up),local.dot(along)).abs().div(vec3(1.09,.86,2.43))
 const mask=smoothstep(1,1.15,hero.x.max(hero.y).max(hero.z))
 // Angular shutter velocity on the visible sidewalls and wheel spokes.
 const x=local.dot(across),y=local.dot(up).add(.7),fwd=local.dot(along)
 const dy=y.sub(wheel.x),dz=fwd.abs().sub(wheel.y)
 const tire=smoothstep(wheel.x.mul(.81),wheel.x,vec2(dy,dz).length()).oneMinus()
  .mul(smoothstep(.07,.2,x.abs().sub(wheel.z).abs()).oneMinus())
 const speed=mix(travel.x,travel.y,smoothstep(-.3,.3,fwd))
 const rotational=along.mul(dy).sub(up.mul(dz).mul(fwd.sign())).mul(tire).mul(speed)
 const flow=velocity.mul(mask).add(rotational)
 const delta=flow.xy.add(ray.mul(flow.z)).mul(projection).div(z).clamp(-.037,.037)
 const bokeh=float(1).sub(focus.div(z)).abs().sub(mask.oneMinus().mul(.28)).clamp().mul(stop)
 const pos=vec2(projection.x,projection.y.negate()).mul(bokeh)
 const seed=hash(screenCoordinate.x.add(screenCoordinate.y.mul(4319)))
 const taps=film?16:5
 let sum=src.rgb
 for(let i=0;i<taps;i++){
  const k=(i+.5)/taps,radius=Math.sqrt(k),theta=i*2.39996323
  const offset=pos.mul(vec2(Math.cos(theta)*radius,Math.sin(theta)*radius))
  const motion=delta.mul(seed.add((i*7)%taps).div(taps).sub(.5))
  sum=sum.add(src.sample(uv().add(offset).add(motion).clamp(.0001,.9999)).rgb)
 }
 const scene=sum.div(taps+1).mul(shade).add(glow.rgb)
 const vignette=uv().sub(.5).mul(vec2(1.12,1)).length().pow(2.45).mul(.71).oneMinus()
 const mid=scene.dot(vec3(.2126,.7152,.0722))
 const grain=seed.sub(.5).mul(.00165).mul(mid.mul(4).add(.5).clamp(.5,3))
 const grade=mix(vec3(1.005,1.025,1.06),vec3(1.025,1.003,.977),smoothstep(.032,.64,mid))
 const title=uniform(0)
 let color=scene.mul(vignette).mul(grade).add(grain).max(0).mul(fade.pow(2.2))
 if(film){
  const logo=texture(endCard(),uv().flipY().sub(.5).mul(vec2(3.36,4.536)).add(.5))
  color=mix(color.mul(title.mul(.85).oneMinus()),mix(vec3(.92,.002,.019),vec3(2.15),smoothstep(.11,.88,logo.g)),title.mul(logo.a))
 }
 const output=vec4(color,1)
 function update(c,dt,garage,camId){
  const q=camera.quaternion.clone().invert(),yd=1/(2*Math.tan(camera.fov*Math.PI/360))
  projection.value.set(yd/camera.aspect,-yd)
  const cos=Math.cos(c.yaw),sin=Math.sin(c.yaw)
  across.value.set(cos,0,-sin).applyQuaternion(q)
  up.value.set(0,1,0).applyQuaternion(q)
  along.value.set(sin,0,cos).applyQuaternion(q)
  car.value.copy(camera.position).sub(new Vector3(c.x,c.y+.7,c.z)).applyQuaternion(q)
  focus.value=film?(camera.userData.focus??car.value.z):car.value.z
  if(camId===1||camId===2)focus.value=12
  stop.value=film?(camId===1?.0002:focus.value<3?.0049:.0021):garage?.0026:camId===4?.00215:camId===3?.00145:0
  const exposure=film?dt*.48:camId===4?.006:0
  wheel.value.set(c.spec.radius,c.spec.base*.5,c.spec.width*.5)
  travel.value.set((c.wheels[0].angularSpeed+c.wheels[1].angularSpeed)*.5,(c.wheels[2].angularSpeed+c.wheels[3].angularSpeed)*.5).multiplyScalar(exposure)
  velocity.value.set(c.vx,c.groundPitch*c.speed,c.vz).applyQuaternion(q).multiplyScalar(exposure)
 }
 return {output,fade,title,update}
}
