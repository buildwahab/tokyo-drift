import {CatmullRomCurve3,Vector3} from 'three/webgpu'
export const xs=[-104,0,104], zs=[-140,0,140], widthsX=[4,6,9], widthsZ=[7,9,5]
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const smooth=(x,lo,hi)=>{let t=clamp((x-lo)/(hi-lo),0,1);return t*t*(3-2*t)}

// A drivable street is specified by its survey points and half width.
// Datum at every intersection is shared. Curves use arc-length samples.
function street(id,width,walk,points){
 const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)))
 curve.arcLengthDivisions=points.length*110
 const length=curve.getLength(),n=Math.ceil(length/2.5)
 return curve.getSpacedPoints(n).map(({x,z},i)=>{
  const d=length*i/n,t=curve.getTangentAt(i/n)
  const yaw=Math.atan2(-t.x,-t.z),nx=-t.z,nz=t.x
  let y=0,w=width,sw=walk,tunnel=false,cut=false,spring=false,plaza=false
  if(id===6){
   const distance=length-d,open=smooth(d,36,68)
   w=6+1.8*open-1.9*smooth(d,195,245)+3.1*smooth(distance,94,41)
   sw=(2.4+open-1.05*smooth(d,195,245))*smooth(d,36,44)*smooth(distance,34,43)
   spring=x>96&&z>154&&distance>53
   if(x>300&&z>=-338&&z<=135){
    const grade=smooth(z,-338,-203)*smooth(z,135,6)
    y=-8.4*grade;cut=grade>.001;tunnel=grade>.96
    sw*=1-smooth(grade,0,.16)
   }
   if(d>180&&d<345)y=3.4*Math.sin((d-180)*Math.PI/165)**2
   if(distance>57&&distance<202)y=3.8*Math.sin((distance-57)*Math.PI/145)**2
  }
  if(id===7){
   y=4.7*smooth(z,-133,-73)*smooth(z,-7,-60)
  }
  if(id===11){
   plaza=x>242&&x<335
   w=5+10.5*smooth(x,239,258)*smooth(x,342,323)
  }
  if(id===12){
   const a=x<215?117:228,b=x<215?202:307
   if(x>a&&x<b)y=2.2*Math.sin((x-a)*Math.PI/(b-a))**2
  }
  if(id===13){y=3.6*smooth(z,-239,-191)*smooth(z,-145,-191)}
  return {id,x,y,z,d,yaw,nx,nz,w,walk:sw,tunnel,cut,spring,plaza,junction:false}
 })
}
export const boulevard=street(6,6,2.5,[[0,-140],[0,-188],[0,-252],[0,-308],[0,-335],[20,-380],[80,-400],[155,-400],[215,-400],[266,-400],[330,-377],[383,-310],[398,-218],[375,-104],[407,2],[408,86],[395,162],[377,222],[318,294],[263,339],[215,350],[161,337],[111,283],[104,225],[104,184],[104,140]])
export const total=boulevard.at(-1).d
export const routes=[boulevard,
 street(7,5.6,2.55,[[215,-400],[215,-326],[215,-252],[215,-192],[215,-140],[215,-113],[229,-70],[215,-28],[215,0],[215,80],[215,169],[215,237],[215,310],[215,350]]),
 street(8,5,2.3,[[0,-252],[108,-252],[215,-252],[320,-252]]),
 street(9,5,2.4,[[104,-140],[215,-140],[320,-140]]),
 street(10,7,2.6,[[104,0],[215,0],[320,0]]),
 street(11,5,2.1,[[215,169],[303,169],[395,162]]),
 street(12,3,1.25,[[104,80],[165,80],[215,80],[320,80]]),
 street(13,3.75,1.7,[[320,-252],[320,-140],[320,0],[320,80],[320,169]]),
 street(14,3,0,[[-45,-140],[-45,0]])]
export const stops=[
 ['Shinjuku','新宿',-.7,105,0],
 ['Shibuya','渋谷',101,46,0],
 ['Sakura Lane','桜通り',-105,61,0],
 ['Tokyo Tower','東京タワー',-1.65,-192,0],
 ['Azabu Tunnel','麻布トンネル',...pointOn(boulevard.find(p=>p.tunnel&&p.z>-177))],
 ['Canal Walk','桜の運河',...pointOn(boulevard.find(p=>p.spring&&p.z>185))],
 ['Yanaka','谷中',-45,-17,0],
 ['Minato Park','港区',281,167,-Math.PI/2]]
function pointOn(p){return [p.x-p.nx*1.6,p.z-p.nz*1.6,p.yaw]}
const segments=[]
function segment(a,b,w,id){
 const dx=b.x-a.x,dz=b.z-a.z
 segments.push({a,b,w,dx,dz,len:dx*dx+dz*dz,id})
}
for(let i=0;i<3;i++){
 segment({x:xs[i],z:-140,y:0},{x:xs[i],z:140,y:0},widthsX[i],i)
 segment({x:-104,z:zs[i],y:0},{x:104,z:zs[i],y:0},widthsZ[i],i+3)
}
for(const route of routes)for(let i=1;i<route.length;i++)segment(route[i-1],route[i],route[i-1].w,route[i].id)
const bins=new Map(),key=(x,z)=>Math.floor(x/24)*1000+Math.floor(z/24)
for(const s of segments){
 const {a,b}=s
 for(let i=Math.floor((Math.min(a.x,b.x)-26)/24);i<=Math.floor((Math.max(a.x,b.x)+26)/24);i++)
 for(let j=Math.floor((Math.min(a.z,b.z)-26)/24);j<=Math.floor((Math.max(a.z,b.z)+26)/24);j++){
  let k=i*1000+j
  if(!bins.has(k))bins.set(k,[])
  bins.get(k).push(s)
 }
}
export function project(x,z,radius=0,ignore=-1,wallClearance=0){
 let min=1e9,px=x,pz=z,y=0,yaw=0,d=0,id=0,tunnel=false,cx=x,cz=z
 for(const s of bins.get(key(x,z))||segments){
  if(s.id===ignore)continue
  const {a,b,dx,dz,len}=s,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/len,0,1)
  const ox=x-a.x-dx*t,oz=z-a.z-dz*t,dist=Math.sqrt(ox*ox+oz*oz)
  // The raised curb, rail and emergency cabinets sit inside the surveyed width.
  const inset=a.cut||b.cut?wallClearance:0
  const gap=dist-(s.w+((b.w??s.w)-s.w)*t)+radius+inset
  if(gap>=min)continue
  min=gap;y=a.y+(b.y-a.y)*t;d=a.d||0;id=s.id;tunnel=!!a.tunnel
  yaw=a.yaw??(dx===0?0:-Math.PI/2)
  cx=x-ox;cz=z-oz
  const factor=Math.max(0,gap)/(dist||1)
  px=x-ox*factor;pz=z-oz*factor
 }
 if(id<6){
  const left=-108+radius,right=113-radius
  const top=-147+radius,bottom=145-radius
  px=clamp(px,left,right);pz=clamp(pz,top,bottom)
  min=Math.max(min,left-x,x-right,top-z,z-bottom)
 }
 return {x:px,z:pz,cx,cz,y,yaw,d,id,tunnel,gap:min}
}
for(const route of routes)for(const q of route)q.junction=project(q.x,q.z,0,q.id).gap<5
export function district(p,x,z){
 if(p.tunnel)return 4
 if(p.id===14)return 6
 if(p.id===11)return 7
 if(p.id>=6)return z<-160?3:z>180?5:x>180?7:1
 return x< -48?2:x>52?1:0
}
