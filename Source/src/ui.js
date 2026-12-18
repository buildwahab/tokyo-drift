import {stops,routes,district} from './route.js'
import {ids,models} from './vehicles.js'
const $=s=>document.querySelector(s)
const icon=path=>'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
const modes={
 night:[icon('M20.7 14a8.9 8.9 0 0 1-10.9-11A9.2 9.2 0 1 0 20.7 14Z'),'00:00'],
 day:[icon('M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2'),'15:00'],
 sunset:[icon('M2 17h20M5 21h14M6 14a6 6 0 0 1 12 0M12 2v3M2 6l2 2m16 0 2-2'),'18:30']
}
const pad=i=>String(i).padStart(2,'0')
export const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const loadStart=performance.now()
export async function progress(n){
 const label=n<21?'Starting engine':n<44?'Building Tokyo':n<77?'Lighting streets':n<89?'Loading cars':n<100?'Opening garage':'Ready'
 $('#load small').textContent=label+'   /   '+n+'%'
 $('#load .bar i').style.width=n+'%'
 await frame()
 if(n===100){
  await new Promise(resolve=>setTimeout(resolve,Math.max(300,2200-(performance.now()-loadStart))))
  $('#load').style.pointerEvents='none';$('#load').style.opacity=0
  setTimeout(()=>$('#load').hidden=true,520)
 }
}
let timer
export function toast(text){
 const el=$('#toast');el.textContent=text;el.style.opacity=1
 clearTimeout(timer);timer=setTimeout(()=>el.style.opacity=0,1750)
}
function dial(){
 const svg=$('#rev'),red='#ff4050',white='#f9fafb'
 let paths=''
 const coord=(f,r)=>{
  const angle=(f*212-196)*Math.PI/180
  return [117+Math.cos(angle)*r,127+Math.sin(angle)*r]
 }
 for(let i=0;i<=45;i++){
  let f=i/45,a=coord(f,106),b=coord(f,i%5?99:92),color=i>=38?red:white
  paths+='<path d="M'+a+'L'+b+'" stroke="'+color+'" opacity="'+(i%5?.65:1)+'" stroke-width="'+(i%5?1.6:3)+'"/>'
  if(!(i%5)){
   const [x,y]=coord(f,80)
   paths+='<text x="'+x+'" y="'+(y+4)+'" fill="'+color+'" font-size="13" text-anchor="middle">'+i/5+'</text>'
  }
 }
 let track='M'+coord(0,113)+'A113 113 0 1 1 '+coord(1,113)
 svg.innerHTML=paths+'<path stroke="#ffffff36" d="'+track+'" fill="none" stroke-width="5"/><path id="tach" stroke="white" d="'+track+'" fill="none" stroke-width="5" pathLength="1" stroke-dasharray="1 1"/>'
}
export function setupUI(){
 dial()
 let path='M-104 -140H104V140H-104Z M0 -140V140M-104 0H104'
 for(const route of routes)path+=' M'+route.map(p=>p.x.toFixed(1)+','+p.z.toFixed(1)).join('L')
 const svg=$('#map')
 svg.innerHTML='<path d="'+path+'" stroke="#aab5c5" fill="none" stroke-width="10" stroke-linejoin="round"/><path id="here" d="M0 -16L12 13L0 8L-12 13Z" fill="#fff" stroke="#ee2642" stroke-width="3"/>'
 stops.forEach(([name,jp,x,z],i)=>{
  const button=document.createElement('button')
  button.dataset.key='Digit'+(i+1);button.innerHTML='<b>'+pad(i+1)+'</b>'+name+' <small>'+jp+'</small>'
  $('#destinations').append(button)
  svg.insertAdjacentHTML('beforeend','<g data-key="Digit'+(i+1)+'" transform="translate('+x+' '+z+')"><circle r="23" fill="#c41e39" stroke="#ffffff98" stroke-width="2"/><text>'+ (i+1)+'</text></g>')
 })
}
export function present(game){
 const {menu,garage,car,mode,mute,hide,q}=game
 $('#interface').hidden=hide&&!menu
 const graphics=game.stage==='graphics',setup=!!game.stage
 $('#steps').hidden=!setup
 $('#steps').classList.toggle('second',graphics)
 $('nav').hidden=setup
 $('#play').hidden=!!menu||garage;$('#showroom').hidden=!!menu||!garage||graphics
 $('#showroom .accent').textContent=setup?'Next  →':'Drive  ↵'
 $('#graphics').hidden=!graphics
 if(graphics){
  $('#selection').textContent=models[car.id].slice(0,2).join(' ')
  for(const button of document.querySelectorAll('#presets button'))button.setAttribute('aria-pressed',String(button.dataset.key==='Preset'+q))
 }
 $('header').hidden=!!menu
 $('#location span').textContent=garage?'Garage B2':stops[game.district||0][0]
 $('#weather').hidden=true;$('#time').setAttribute('aria-expanded','false')
 for(const b of document.querySelectorAll('#weather button'))b.setAttribute('aria-pressed',String(b.dataset.key==='Sky'+mode))
 $('#time').hidden=garage;$('#time').innerHTML=modes[mode].join('')
 $('#audio').innerHTML=icon('M3 9h4l5-5v16l-5-5H3Z '+(mute?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8M19 5q7 7 0 14'))
 $('#menu').hidden=!menu;$('#help').hidden=menu!=='help';$('#mapPage').hidden=menu!=='map'
 $('#quality').textContent=['Balanced','Performance','High'][q]
 for(const tab of document.querySelectorAll('.tabs [data-key]'))tab.classList.toggle('selected',tab.dataset.key===(menu==='map'?'KeyM':'Escape'))
 if(menu==='map'){
  const pos=garage?game.saved:car
  $('#here').setAttribute('transform','translate('+pos.x+' '+pos.z+') rotate('+(-pos.yaw*180/Math.PI)+')')
  $('#map').append($('#here'))
 }
 if(garage){
  const [make,name,code]=models[car.id]
  $('#sequence').textContent=pad(ids.indexOf(car.id)+1)+' / 05'
  $('#manufacturer').textContent=make;$('#carName').textContent=name
  $('#model').textContent=code+'　 •　 '+car.spec.hp+' HP　 •　 '+car.spec.drive
 }
}
export function instruments(game,p){
 const c=game.car,id=district(p,c.x,c.z)
 if(game.district!==id){game.district=id;$('#location span').textContent=stops[id][0]}
 const rpm=c.rpm/9000
 $('#speed').textContent=Math.round(Math.abs(c.speed)*3.6)
 $('#gear').textContent=c.gear<0?'R':c.gear
 $('#tach').style.strokeDashoffset=1-rpm
 $('#tach').style.stroke=c.rpm>c.redline*.88?'#ff3545':'#fff'
}

