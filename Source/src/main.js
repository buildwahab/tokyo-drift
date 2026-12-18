import {createRenderer} from './renderer.js'
import {Car} from './physics.js'
import {ids,models} from './vehicles.js'
import {EngineAudio} from './sound.js'
import {CameraRig,angles} from './cameras.js'
import {stops,project} from './route.js'
import {progress,present,setupUI,toast,instruments,frame} from './ui.js'
import {clamp} from './kit.js'
import {Replay} from './motion.js'
const replay=new Replay()

const options=new URLSearchParams(location.search)
const canvas=document.getElementById('street')
const held=new Set(),audio=new EngineAudio(),times=['night','day','sunset']
const game={
 stage:'loading',
 car:new Car(ids.includes(options.get('car'))?options.get('car'):'supra'),
 garage:false,mode:times.includes(options.get('mode'))?options.get('mode'):'day',
 menu:'',mute:false,hide:options.has('clean'),saved:null,district:0,q:options.has('hq')?2:0
}
let view,cam,loading=false,snap=false,previous,drag,clock=0,frames=0,fps=0,trigger=[],samples=[]
const pressed=(...keys)=>keys.some(k=>held.has(k))?1:0
function resume(){
 game.menu='';held.clear();audio.mute(game.mute||document.hidden)
 previous=performance.now();present(game)
}
function menu(name){
 game.menu=name;held.clear();audio.mute(true);present(game)
}
function travel(id){
 replay.clear()
 const [,,x,z,yaw]=stops[id]
 game.garage=false;game.district=id;game.car.reset(x,z,yaw,project);game.hide=false
 cam.switchTo(0);cam.from=null;cam.intro=true
 document.getElementById('toast').style.opacity=0
 view.fx.reset();view.refresh();resume()
}
function garage(){
 replay.clear()
 const c=game.car
 if(!game.garage){
  game.saved={x:c.x,z:c.z,yaw:c.yaw};game.garage=true;c.reset(0,0)
  cam.showAngle=2.28;cam.showY=1.32;cam.garageZoom=6.5
 }else{
  game.garage=false
  const {x,z,yaw}=game.saved;c.reset(x,z,yaw,project)
  cam.switchTo(0);cam.from=null;cam.intro=true
 }
 game.hide=false;view.fx.reset();view.refresh();cam.reset=true;cam.clock=0;resume()
}
async function choose(id){
 if(loading||id===game.car.id)return
 loading=true
 try{
  await view.cars.select(id);game.car=new Car(id)
  view.refresh();present(game)
 }finally{loading=false}
}
function recover(){
 replay.clear()
 const c=game.car,p=project(c.x,c.z)
 let {x,z,yaw}=p
 x=p.cx;z=p.cz
 if(Math.cos(yaw-c.yaw)<0)yaw+=Math.PI
 c.reset(x,z,yaw,project);cam.reset=true;cam.intro=false;view.refresh()
}
function returnToCar(){
 replay.active=false
 document.getElementById('toast').style.opacity=0
 held.clear();cam.reset=true;view.refresh();view.fx.reset()
 present(game)
}
function controls(key,clicked=false){
 if(loading||snap||game.stage==='loading')return
 if(game.stage){
  const left=['ArrowLeft','KeyA'].includes(key),right=['ArrowRight','KeyD'].includes(key)
  if(game.stage==='cars'){
   if(left||right)choose(ids[(ids.indexOf(game.car.id)+(left?-1:1)+ids.length)%ids.length])
   if(key==='Enter'){game.stage='graphics';present(game)}
  }else{
   const order=[1,0,2]
   if(key==='Escape')game.stage='cars'
   else if(left||right||key==='KeyQ')game.q=order[(order.indexOf(game.q)+(left?2:1))%3]
   else if(/^Preset[012]$/.test(key))game.q=Number(key.at(-1))
   else if(key==='Enter'){
    view.adjust([1,.73,1.35][game.q])
    samples=[];frames=clock=0;game.stage=''
    garage();game.hide=options.has('clean')
   }
   present(game)
  }
  return
 }
 const weather=document.getElementById('weather')
 if(key==='Weather'){
  weather.hidden=!weather.hidden
  document.getElementById('time').setAttribute('aria-expanded',String(!weather.hidden));return
 }
 if(!weather.hidden&&key==='Escape'){present(game);return}
 if(key.startsWith('Sky')){game.mode=key.slice(3);present(game);return}
 if(key==='KeyF'){
  if(document.fullscreenElement)document.exitFullscreen()
  else document.documentElement.requestFullscreen().catch(()=>toast('Fullscreen unavailable'))
  return
 }
 if(replay.active){
  if(key==='KeyH'){game.hide=!game.hide;document.getElementById('interface').hidden=game.hide;return}
  if(key==='KeyV'){game.mute=!game.mute;audio.mute(game.mute);return}
  if(key==='KeyL'||key==='Escape'||key==='Enter'){returnToCar();return}
  if(key==='KeyM'||key==='KeyG')returnToCar()
  else return
 }
 if(key==='KeyV'){
  game.mute=!game.mute;audio.mute(game.mute||!!game.menu);present(game);return
 }
 if(key==='KeyQ'){
  game.q=(game.q+1)%3;view.adjust([1,.73,1.35][game.q]);present(game);return
 }
 if(key==='KeyM'){
  if(game.menu==='map'&&!clicked)resume();else menu('map')
  return
 }
 if(key==='Escape'){
  if(game.menu&&!clicked)resume();else menu('help')
  return
 }
 if(key==='KeyG'){
  if(game.garage&&game.menu)resume();else garage()
  return
 }
 if(game.menu){
  const n=Number(key.replace('Digit',''))-1
  if(game.menu==='map'&&stops[n])travel(n)
  if(key==='Enter')resume()
  return
 }
 if(key==='KeyP'){photo();return}
 if(key==='KeyH'){game.hide=!game.hide;present(game);return}
 if(game.garage){
  if(['ArrowLeft','KeyA','ArrowRight','KeyD'].includes(key)){
   const delta=key==='ArrowLeft'||key==='KeyA'?-1:1
   choose(ids[(ids.indexOf(game.car.id)+delta+ids.length)%ids.length])
  }
  if(key==='Enter')garage()
  return
 }
 if(key==='KeyL'){
  if(!replay.begin()){toast('Drive a little further to record a replay');return}
  held.clear();view.refresh();view.fx.reset();drag=null
  document.getElementById('play').hidden=true
  document.querySelector('header').hidden=true
  toast('Replay  /  L to return')
 }
 if(key==='KeyT'){game.mode=times[(times.indexOf(game.mode)+1)%3];present(game)}
 if(key==='KeyC'){cam.switchTo(cam.id+1);toast(angles[cam.id])}
 if(key==='KeyR')recover()
}
function events(){
 addEventListener('keydown',e=>{
  if(game.stage&&e.target.matches('button')&&['Enter','Space'].includes(e.code)){
   if(e.repeat)e.preventDefault()
   return
  }
  if(e.ctrlKey||e.altKey||e.metaKey)return
  if(['Space','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Enter'].includes(e.code))e.preventDefault()
  if(e.repeat)return
  audio.start();held.add(e.code);controls(e.code)
 })
 addEventListener('keyup',e=>held.delete(e.code))
 addEventListener('blur',()=>{held.clear();audio.mute(true);drag=null})
 addEventListener('focus',()=>{previous=performance.now();audio.mute(game.mute||!!game.menu)})
 document.addEventListener('visibilitychange',()=>{previous=performance.now();held.clear();audio.mute(game.mute||document.hidden||!!game.menu)})
 addEventListener('click',e=>{
  const el=e.target.closest('[data-key]')
  if(el){audio.start();controls(el.dataset.key,true);el.blur?.()}
  else if(!document.getElementById('weather').hidden)present(game)
 })
 document.querySelectorAll('[data-hold]').forEach(el=>{
  el.onpointerdown=e=>{audio.start();el.setPointerCapture(e.pointerId);held.add(el.dataset.hold)}
  el.onlostpointercapture=()=>held.delete(el.dataset.hold)
 })
 canvas.ondblclick=()=>{if(game.hide&&!replay.active){game.hide=false;present(game)}}
 canvas.onpointerdown=e=>{audio.start();if(replay.active){if(e.pointerType==='touch')returnToCar();return}if(game.hide&&e.pointerType==='touch'){game.hide=false;present(game);return}drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
  if(drag&&!replay.active){
   cam.drag(e.clientX-drag[0],e.clientY-drag[1],game.garage);drag=[e.clientX,e.clientY]
  }
 }
 canvas.onlostpointercapture=()=>drag=null
 canvas.onwheel=e=>!replay.active&&cam.zoom(e.deltaY,game.garage)
}
function inputs(){
 const pad=navigator.getGamepads?.()[0]
 let axis=pad?.axes[0]||0
 axis=Math.abs(axis)>.12?(Math.abs(axis)-.12)/.88*Math.sign(axis):0
 if(pad)for(const [n,key] of [[2,'KeyL'],[3,'KeyC'],[9,'Escape'],[8,'KeyM'],[0,'Enter'],[4,'ArrowLeft'],[5,'ArrowRight']]){
  const down=pad.buttons[n]?.pressed
  if(down&&!trigger[n])controls(key)
  trigger[n]=down
 }
 return {throttle:Math.max(pressed('ArrowUp','KeyW'),pad?.buttons[7]?.value||0),
 brake:Math.max(pressed('ArrowDown','KeyS'),pad?.buttons[6]?.value||0),
 steer:clamp(pressed('KeyA','ArrowLeft')-pressed('KeyD','ArrowRight')-axis,-1,1),
 handbrake:pressed('Space')||pad?.buttons[1]?.pressed||0}
}
async function photo(){
 snap=true
 const old=view.quality
 try{
  view.adjust(Math.min(3,Math.max(1,2560/(innerWidth*Math.min(1.5,devicePixelRatio)))))
  await frame()
  view.update(game.car,0,game.mode,game.garage,cam.id,true)
  const blob=await new Promise(r=>canvas.toBlob(r))
  if(!blob)throw Error('Could not create photo')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download='Tokyo-'+game.car.id+'-'+Date.now()+'.png';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);toast('Photo saved')
 }finally{view.adjust(old);previous=performance.now();snap=false}
}
function step(t){
 const elapsed=Math.max(0,(t-(previous||t))/1000);previous=t
 if(snap||document.hidden)return
 const dt=Math.min(.08,elapsed),inp=inputs()
 if(game.menu)return
 const c=game.car
 if(replay.active){
  const {car,rate,done}=replay.sample(dt)
  replay.shoot(view.camera,car)
  audio.update(car,dt,project(car.x,car.z).tunnel,false,rate,view.rain)
  view.update(car,dt*rate,game.mode,false,4)
  if(done)returnToCar()
  return
 }
 if(!game.garage){
  inp.rain=view.rain
  c.update(dt,inp,project)
  if(Math.abs(c.speed)>.5||c.drift>.05)replay.record(c,dt)
 }
 const road=project(c.x,c.z)
 if(!game.garage&&!game.hide)instruments(game,road)
 audio.update(c,dt,game.garage||road.tunnel,!game.garage&&cam.id===1,1,view.rain)
 cam.graphics=game.stage==='graphics'
 cam.update(c,dt,game.garage,pressed('KeyB'))
 view.update(c,dt,game.mode,game.garage,game.garage?0:cam.id)
 if(view.frame===3)progress(100).then(()=>{
  game.stage='cars';present(game)
  document.getElementById('interface').inert=false
  window.ready=true
 })
 if(game.stage)return
 clock+=elapsed;frames++
 if(clock>1.2){
  fps=frames/clock;frames=0;clock=0
  samples.push(Math.round(fps));if(samples.length>25)samples.shift()
  if(game.q===0&&samples.length>=3&&!options.has('fixed')){
   const low=samples.slice(-3).every(v=>v<49)
   if(low&&view.quality>.72)view.adjust(Math.max(.72,view.quality-.13))
  }
 }
}
async function start(){
 setupUI();await progress(6)
 view=await createRenderer(canvas,progress)
 cam=new CameraRig(view.camera)
 await progress(77)
 for(const id of [...ids.filter(id=>id!==game.car.id),game.car.id])await view.cars.select(id)
 await progress(89)
 travel(clamp(parseInt(options.get('p'))||0,0,stops.length-1))
 garage()
 if(options.has('a')){
  const angle=Number(options.get('a'))
  if(game.garage)cam.showAngle=angle
  else {cam.switchTo(3);cam.orbit=angle}
 }
 present(game);events()
 console.info('TOKYO DRIFT',view.r.backend.constructor.name)
 window.report=()=>({stage:game.stage,replay:replay.active,backend:view.r.backend.constructor.name,frame:view.frame,samples,fps,quality:view.quality,camera:angles[cam.id],mode:game.mode,garage:game.garage,menu:game.menu,car:game.car.id,x:game.car.x,z:game.car.z,speed:game.car.speed,rpm:game.car.rpm,drift:game.car.drift,details:view.r.info.render})
 view.r.setAnimationLoop(step)
}
start().catch(error=>{
 console.error(error.stack)
 document.querySelector('#load small').textContent='Could not start the renderer. Try Chrome or Edge with graphics acceleration.'
})
