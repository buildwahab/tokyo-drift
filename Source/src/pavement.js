// Secondary street engineering. All paving, tactile bands, retaining edges
// and gutter profiles share the exact survey stations used by the tire model.
import * as T from 'three/webgpu'
import {batch,canvasMap,rng,tau} from './kit.js'
import {routes,project} from './route.js'

function pavingTexture(){
 const rand=rng(709)
 return canvasMap(1536,512,(c,width,height)=>{
  // One atlas so all the courses, including vertical risers, draw together.
  for(let k=0;k<6;k++){
   c.save();c.translate(k*256,0)
   c.beginPath();c.rect(0,0,256,512);c.clip()
   const [base,col,cols,rows]=[
    ['#72706c','#c1bfba',4,8],['#7e8385','#d6d3cb',1,3],
    ['#74654b','#dfad4d',1,5],['#454849','#999999',1,4],
    ['#4b4945','#8e8c83',3,3],['#685951','#c09583',6,10]
   ][k]
   c.fillStyle=base;c.fillRect(0,0,256,512)
   const w=256/cols,h=512/rows
   for(let i=0;i<rows;i++)for(let j=-1;j<cols;j++){
    const x=j*w+((k===0||k===5)&&i%2===0?w*.5:0),y=i*h
    c.fillStyle=col;c.fillRect(x+1,y+1,w-2,h-2)
    c.fillStyle='rgba(40,42,44,'+(rand()*.135)+')';c.fillRect(x,y,w,h)
    c.fillStyle='#ffffff52';c.fillRect(x+1,y+1,w-2,1.7);c.fillRect(x+1,y+1,1.7,h-2)
    if(k===2){
     for(let f=0;f<6;f++){
      c.fillStyle='#ae782b';c.fillRect(x+15+f*39,y+6,22,h-13)
      c.fillStyle='#efc057';c.fillRect(x+15+f*39,y+5,18,h-14)
      c.fillStyle='#ffe99d';c.fillRect(x+15+f*39,y+5,3,h-14)
     }
    }
    if(k===3){
     c.fillStyle='#00000029';c.fillRect(208,y,42,h)
     c.fillStyle='#00000030';c.fillRect(234,y,16,h)
    }
   }
   for(let i=0;i<400;i++){
    c.fillStyle='rgba(25,23,20,'+rand()*.07+')'
    c.beginPath();c.ellipse(rand()*256,rand()*512,rand()*7,rand()*19,1.2,0,tau);c.fill()
   }
   c.restore()
  }
  const raw=c.getImageData(0,0,width,height)
  for(let i=0;i<raw.data.length;i+=4){
   const n=(rand()-.5)*55-(rand()<.006?73:0)
   for(let j=0;j<3;j++)raw.data[i+j]+=n
  }
  c.putImageData(raw,0,0)
 },true)
}

// Assembles a draw for a complete run of street, preserving exact bends.
class Ribbon {
 constructor(){
  this.pos=[];this.tc=[];this.col=[];this.tint=new T.Color()
 }
 quad(a,b,c,d,color,style,u,v,reversed){
  const p=this.pos,tex=this.tc,tint=this.tint.setHex(color)
  const l=(style+.008)/6,r=(style+.992)/6
  const points=[a,b,c,d],coords=[[l,u],[r,u],[r,v],[l,v]]
  for(const i of reversed?[0,2,1,0,3,2]:[0,1,2,0,2,3]){
   p.push(...points[i]);tex.push(...coords[i]);this.col.push(tint.r,tint.g,tint.b)
  }
 }
 finish(parent,name,material){
  if(!this.pos.length)return
  const g=new T.BufferGeometry()
  g.type='PavingGeometry'
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.col,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.tc,2))
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,material)
  mesh.name=name;mesh.receiveShadow=true
  parent.add(mesh)
 }
}
const white=0xf8f6ed,yellow=0xf7a03e
const point=(p,s,m,h)=>[p.x+s*m*p.nx,p.y+h,p.z+s*m*p.nz]
const xyz=(p,s,d,y=0,forward=0)=>[p.x+s*d*p.nx+p.nz*forward,p.y+y,p.z+s*d*p.nz-p.nx*forward]
const openCorner=(q,s,allowance=0)=>{
 const [x,,z]=point(q,s,q.w+Math.min(q.walk,1.1),0)
 return project(x,z,allowance,q.id).gap<=0
}

export function streetscape(group,lights,stripeMat,direction){
 const stone=new T.MeshStandardMaterial({vertexColors:true,map:pavingTexture(),roughness:.81})
 const lines=stripeMat();lines.vertexColors=true
 const bulbs=new T.MeshBasicMaterial({color:new T.Color(2.25,1.97,1.48)})
 const metal=new T.MeshStandardMaterial({roughness:.57,metalness:.39})
 const signal=new T.MeshBasicMaterial({color:new T.Color(1.21,1.17,1.13)})
 const pole=new T.CylinderGeometry(.5,.5,1,10)
 const plane=new T.PlaneGeometry().rotateX(-Math.PI/2)
 const fixture=batch(group,metal),upright=batch(group,metal,pole),lamp=batch(group,bulbs),optic=batch(group,signal,pole)
 const thermal=batch(group,stripeMat(),plane)
 const bronze=0x433b35,grey=0x747574,iron=0x45494a
 function lantern(q,s){
  const m=q.w+Math.min(.66,q.walk*.51),a=q.yaw
  const at=(h,dist=0)=>point(q,s,m+dist,h)
  if(q.id===6&&q.d<210){
   // The tower approach is lined with cast bronze, fluted bases and
   // amber-glass street lanterns like the old business district.
   upright(...at(2.15),.104,4.14,.104,bronze)
   upright(...at(.53),.225,.79,.225,bronze)
   for(const y of [.24,.87,1,3.88,4.06])upright(...at(y),.226,.07,.226,bronze)
   fixture(...at(4.18),.47,.103,.47,bronze,a)
   lamp(...at(4.525),.41,.59,.41,0xffda98,a)
   for(const sx of [-1,1])for(const sz of [-1,1]){
    fixture(...xyz(q,s,m+sx*.207,4.525,.207*sz),.027,.625,.027,bronze,a)
   }
   fixture(...at(4.872),.535,.077,.535,bronze,a)
   fixture(...at(4.953),.39,.095,.39,bronze,a)
   fixture(...at(5.03),.237,.079,.237,bronze,a)
   upright(...at(5.126),.073,.16,.073,bronze)
   lights.push({x:q.x+q.nx*s*(m-.24),y:q.y+4.36,z:q.z+q.nz*s*(m-.24),color:0xffba70})
  }else{
   const h=q.id===12||q.id===13?5.34:6.98
   upright(...at(h*.5),.145,h,.145,grey)
   upright(...at(.58),.22,.85,.22,grey)
   for(const y of [.36,.56,.76])upright(...at(y),.228,.087,.228,0xeab349)
   fixture(...at(h-.064,-.78),1.77,.093,.117,grey,a)
   fixture(...at(h-.215,-1.52),1.168,.218,.445,grey,a)
   lamp(...at(h-.36,-1.52),1.056,.079,.36,white,a)
   lights.push({x:q.x+q.nx*s*(m-1.7),y:q.y+h-.54,z:q.z+q.nz*s*(m-1.7),color:q.spring?0xffdaa6:0xf5fbff})
  }
 }
 function signalArm(q,s){
  const m=q.w+.465,at=(h,d,f=0)=>xyz(q,s,m-d,h,f)
  upright(...at(2.91,0),.165,5.75,.165,grey)
  fixture(...at(5.48,1.69),3.75,.11,.142,grey,q.yaw)
  fixture(...at(5.25,2.91),.119,.54,.11,grey,q.yaw)
  fixture(...at(4.971,2.91),1.493,.51,.235,iron,q.yaw)
  for(const j of [-1,0,1]){
   const d=2.91+j*.46
   optic(...at(4.966,d,.124*s),.32,.073,.32,j===s?0x13c498:0x141918,q.yaw,Math.PI/2)
   fixture(...at(5.147,d,.24*s),.375,.046,.3,0x202422,q.yaw)
  }
 }
 function crossing(q){
  for(let n=-q.w+.633;n<q.w-.33;n+=.84){
   thermal(...point(q,1,n,.025),.463,1,2.85,white,q.yaw)
  }
  const side=project(q.x+q.nz*4,q.z-q.nx*4,0,q.id).gap<project(q.x-q.nz*4,q.z+q.nx*4,0,q.id).gap?1:-1
  thermal(...xyz(q,-side,q.w*.5,.025,-2.17*side),q.w-.55,1,.353,white,q.yaw)
  const s=side
  if(!openCorner(q,s,1.9))signalArm(q,s)
 }
 // Parking equipment stays on the kerb, clear of the maneuvering area.
 const lotZ=169
 for(const sign of [-1,1]){
  for(let x=261;x<=311;x+=2.52){
   thermal(x,.015,lotZ+sign*10.73,.103,1,5.23,white)
   thermal(x+1.18,.015,lotZ+sign*13.32,2.45,1,.107,white)
   thermal(x+1.17,.015,lotZ+sign*8.13,.95,1,.106,white)
  }
  const x=264.17,z=lotZ+sign*16.14
  fixture(x,1.29,z,1.13,2.277,.65,0x24503e)
  fixture(x,1.36,z-.356*sign,.889,1.38,.108,0xc0c1bc)
  fixture(x,1.71,z-.419*sign,.605,.306,.072,0x19252a)
  lamp(x,2.159,z-.393*sign,.75,.17,.096,0xd4f5ed)
  fixture(x,2.524,z,1.39,.151,.87,0xefbb40)
 }
 const cartographic=direction('東京タワー','Tokyo Tower','1')
 const park=direction('桜の運河','Canal Walk','2')
 const arrow=new T.PlaneGeometry(3.81,1.27)
 const directionMaps=[cartographic,park].map(map=>new T.MeshBasicMaterial({map}))
 for(const q of [routes[0].find(p=>p.d>73),routes[6].find(p=>p.x>137)]){
  const m=q.w+.66
  upright(...point(q,-1,m,2.95),.159,5.9,.159,grey)
  for(const y of [4.76,5.48])fixture(...point(q,-1,m-1.57,y),3.62,.093,.133,grey,q.yaw)
  fixture(...point(q,-1,m-1.7,5.11),3.836,1.3,.108,0x777d83,q.yaw)
  const face=new T.Mesh(arrow,directionMaps[q.id===6?0:1])
  face.name='District sign'
  face.position.set(...xyz(q,-1,m-1.7,5.11,-.065));face.rotation.y=q.yaw
  group.add(face)
 }

 for(const route of routes){
  const id=route[0].id
  let pave=new Ribbon(),paint=new Ribbon()
  const flush=()=>{
   pave.finish(group,'Kerbs and stone paving',stone)
   paint.finish(group,'Thermoplastic markings',lines)
   pave=new Ribbon();paint=new Ribbon()
  }
  let lastCross=-200
  for(let i=1;i<route.length;i++){
   const a=route[i-1],b=route[i]
   const {w,d}=a
   if(id===6&&(d<7||d>route.at(-1).d-5))continue
   if(id>6&&id<14&&a.x<113&&Math.abs(a.z)<=140)continue
   const dark=a.spring||id===12
   const narrow=w<5
   const crossingNear=project(a.x,a.z,0,id).gap
   if(crossingNear>2.85&&crossingNear<5.4&&d-lastCross>9&&w>=5&&!a.plaza&&!a.cut){
    crossing(a);lastCross=d
   }
   if(crossingNear>6.45&&!narrow){
    const continuous=a.spring||a.cut||id===6&&d>68
    if(continuous||i%3===0){
     const h=.019
     paint.quad(point(a,1,-.071,h),point(a,1,.071,h),point(b,1,.071,h),point(b,1,-.071,h),continuous&&!a.spring?yellow:white,1,0,1,false)
    }
   }
   for(const s of [-1,1]){
    const profile=(m,y,n,z,k,tint=0xffffff,pitch=3.15)=>{
     pave.quad(point(a,s,w+m,y),point(a,s,w+n,z),point(b,s,b.w+n,z),point(b,s,b.w+m,y),tint,k,a.d/pitch,b.d/pitch,s<0)
    }
    function mark(l,r,ink=white){
     paint.quad(point(a,s,l,.016),point(a,s,r,.016),point(b,s,r-w+b.w,.016),point(b,s,l-w+b.w,.016),ink,1,0,1,s<0)
    }
    const opening=openCorner(a,s,1.32)||openCorner(b,s,1.32)
    if(!opening&&!a.plaza){
     mark(w-.584,w-.463)
     if(a.spring&&i%2===0)mark(w-1.075,w-.69)
     if(w>=7&&!a.spring&&i%3===1&&crossingNear>5.6)mark(w*.51-.06,w*.51+.06)
    }
    if(opening||a.walk<.05||a.cut||!b.walk)continue
    const walk=Math.min(a.walk,b.walk)
    const base=walk>.78?.167:.097
    const surface=dark?5:0
    profile(-.364,.008,0,.008,3,0xffffff,2.5)
    profile(-.02,-.12,-.02,base,1,0xb1b0a8)
    profile(-.02,base,.206,base,1)
    if(walk>.32){
     profile(.206,base-.009,walk,base-.009,surface,white,3.27)
     if(!narrow&&!a.spring&&walk>1.76)profile(.94,base,1.247,base,2,white,1.53)
     // Small skirt under raised sidewalks closes gaps along the grades.
     const lower=(p,offset)=>point(p,s,p.w+offset,-Math.max(1.4,p.y+1))
     pave.quad(point(a,s,w+walk,base),lower(a,walk),lower(b,walk),point(b,s,b.w+walk,base),0xaeafaa,4,a.d/3,b.d/3,s<0)
    }
    if(i%(id===6&&d<206?7:13)===(s<0?1:5)&&walk>1.02&&!openCorner(a,s,2.3)&&crossingNear>7.45)lantern(a,s)
    if(a.spring&&s===-1&&walk>1.1){
     // Outer pedestrian guard rail, above the canal.
     const m=w+.294
     const len=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
     const yaw=Math.atan2(a.x-b.x,a.z-b.z),pitch=Math.asin((b.y-a.y)/len)
     const f=point(a,s,m,0),g=point(b,s,b.w+.294,0)
     const l=Math.hypot(f[0]-g[0],f[1]-g[1],f[2]-g[2])
     upright(...point(a,s,m,.54),.076,.774,.076,iron)
     for(const h of [.478,.917])fixture((f[0]+g[0])/2,(f[1]+g[1])/2+h,(f[2]+g[2])/2,.061,.071,l+.04,iron,yaw,pitch)
    }
   }
   if(i%99===0)flush()
  }
  flush()
 }
 streetSigns(group,fixture,upright,lamp)
 for(const q of [fixture,upright]){const mesh=q.finish();mesh.castShadow=true;mesh.receiveShadow=true}
 for(const q of [lamp,thermal,optic])q.finish()
}


// Street signs and parking wayfinding are generated in a single print pass.
// Unit rectangles are merged with their jambs and frames in world space.
function streetSigns(group,fixture,upright,lamp){
 const row=160,rows=8
 const atlas=canvasMap(2048,row*rows,(c,width,height)=>{
  const center=(str,x,y,size,color,max=480)=>{
   c.fillStyle=color;c.font='bold '+size+'px "Yu Gothic",Meiryo,Arial';c.textAlign='center'
   c.fillText(str,x,y,max)
  }
  // Painted numbers on both sides of the short-stay car park.
  for(let i=0;i<40;i++){
   const x=(i%10+.5)*width/10,y=(Math.floor(i/10)+.84)*row
   center(String(i+1).padStart(2,'0'),x,y,133,'#e9e7dacc',178)
  }
  c.save();c.translate(0,row*4)
  c.fillStyle='#15282b';c.fillRect(0,0,512,row*2)
  c.fillStyle='#11489c';c.fillRect(5,5,294,310)
  center('P',150,217,237,'#f6ffff')
  center('24 HOURS',150,284,43,'#d3f3ff')
  center('空',405,188,150,'#65fd9e')
  center('OPEN',405,257,49,'#c6fadb')
  c.fillStyle='#24523c';c.fillRect(512,0,512,row*2)
  c.fillStyle='#fff7df';c.fillRect(518,91,500,221)
  center('港区 駐車場',768,68,68,'#fff')
  center('30分  200円',768,183,84,'#a62913')
  center('最大料金  1,500円',768,269,54,'#1c3236')
  c.fillStyle='#f4f3e5';c.fillRect(1024,0,1024,row*2)
  for(let j=0;j<5;j++){
   const x=1048+j*198
   c.fillStyle='#d83418';c.beginPath();c.moveTo(x,0);c.lineTo(x+115,0);c.lineTo(x+179,160)
   c.lineTo(x+115,320);c.lineTo(x,320);c.lineTo(x+65,160);c.closePath();c.fill()
  }
  c.restore()
  for(let i=0;i<4;i++){
   const x=512*i,y=row*6
   c.fillStyle='#103f75';c.fillRect(x,y,512,320)
   c.lineWidth=5;c.strokeStyle='#f6fdfd';c.strokeRect(x+9,y+9,494,302)
   center(['麻布方面','渋谷駅','芝公園','都心方面'][i],x+256,y+116,83,'#f2fafc')
   center(['Azabu','Shibuya Sta.','Shiba Park','Central Tokyo'][i],x+256,y+190,55,'#f1f8fd')
   center(['↑','←','→','↑'][i],x+256,y+285,91,'#f1f8fd')
  }
 })
 const print=new T.MeshBasicMaterial({map:atlas,alphaTest:.39})
 const ink=new Ribbon()
 function patch(p,w,h,a,x0,x1,y0,y1,flat=false){
  const axisX=Math.cos(a),axisZ=-Math.sin(a)
  function local(x,y){
   const d=x*w*.5,t=y*h*.5
   return flat?[p[0]+d*axisX+t*axisZ,p[1],p[2]+d*axisZ-t*axisX]:[p[0]+d*axisX,p[1]+t,p[2]+d*axisZ]
  }
  const pts=[local(-1,-1),local(1,-1),local(1,1),local(-1,1)]
  const uv=[[x0,y1],[x1,y1],[x1,y0],[x0,y0]]
  for(const k of [0,1,2,0,2,3]){
   const [u,v]=uv[k]
   ink.pos.push(...pts[k]);ink.col.push(1,1,1);ink.tc.push(u,1-v)
  }
 }
 const steel=0x90999e,iron=0x525654
 for(let j=0;j<40;j++){
  const x=262.26+(j%20)*2.52,s=j<20?-1:1,z=169+s*8.85
  const u=j%10*.1,v=Math.floor(j/10)/rows
  patch([x,.023,z],.83,.695,s<0?0:Math.PI,u+.002,u+.098,v+.002,v+1/rows-.002,true)
 }
 for(const s of [-1,1]){
  const z=169+s*16.05
  for(let i=0;i<21;i++){
   const x=260.89+i*2.52
   if(i===2||i===1)continue
   upright(x,.612,z,.085,.935,.085,0x37634e)
   if(!i||i===3)continue
   for(let k=0;k<3;k++)fixture(x-1.26,.44+.29*k,z,2.514,.053,.053,0x305448)
  }
  for(const x of [260.94,310.75]){
   // Two-sided status boxes, with visible LED status and physical returns.
   upright(x,2.24,z,.171,4.26,.171,iron)
   for(let k=0;k<7;k++)upright(x,.36+k*.124,z,.193,.121,.193,k%2?0xe9bd32:iron)
   fixture(x,3.86,z,.175,1.42,2.25,iron)
   for(const side of [-1,1])patch([x+.092*side,3.86,z],2.22,1.39,side*Math.PI*.5,.001,.249,.501,.749)
  }
  const xx=265.83
  for(const v of [-1,1])upright(xx+.73*v,1.5,z,.059,2.79,.059,steel)
  fixture(xx,2.24,z,2.012,1.265,.13,iron)
  patch([xx,2.24,z-s*.072],1.98,1.24,s<0?0:Math.PI,.251,.499,.501,.749)
  // Steel cantilever shelters over ticket machines and selected spaces.
  const ax=s<0?282.42:297.54
  for(let i=-2;i<=2;i++){
   const x=ax+i*5.04
   fixture(x,1.99,z,.2,3.74,.22,steel)
   fixture(x,3.78,z-s*2.13,.136,.29,4.98,iron,0,s*.066)
   fixture(x,3.09,z-s*.921,.144,.15,2.32,steel,0,s*.583)
   lamp(x,3.584,z-s*2.665,.212,.11,1.48,0xd4e9fd)
  }
  fixture(ax,3.99,z-s*2.18,20.67,.142,5.22,0x8b9aa4,0,s*.066)
  fixture(ax,4.127,z-s*4.77,20.77,.219,.088,0x37544d)
  for(let k=-13;k<=13;k++)fixture(ax+k*.753,4.1,z-s*2.18,.053,.064,5.21,iron,0,s*.066)
 }
 // Retroreflective turn markers at the tightest bends, beyond the curb.
 for(let i=0;i<2;i++){
  const x=i?320:324.13,z=i?-257.44:-252,a=i?0:-Math.PI*.5
  const ux=Math.cos(a),uz=-Math.sin(a)
  for(let k of [-1,1])upright(x+ux*k*1.161,.802,z+uz*k*1.161,.088,1.431,.088,steel)
  fixture(x,1.275,z,3.15,.974,.095,iron,a)
  const p=[x+.05*Math.sin(a),1.275,z+.05*Math.cos(a)]
  patch(p,3.106,.931,a,i?.999:.501,i?.501:.999,.501,.749)
 }
 for(const [route,station,label,s] of [[8,123,0,-1],[13,228,1,1],[11,123,2,-1],[7,627,3,1]]){
  const q=routes[route-6].find(p=>p.d>=station),a=q.yaw+(s>0?Math.PI:0),m=q.w+.584
  upright(...point(q,s,m,2.984),.141,5.888,.141,steel)
  fixture(...point(q,s,m-.918,5.481),2.31,.125,.106,steel,q.yaw)
  const center=point(q,s,m-1.235,5.193)
  fixture(...center,2.689,1.695,.164,iron,q.yaw)
  const front=[center[0]+.091*Math.sin(a),center[1],center[2]+.091*Math.cos(a)]
  patch(front,2.65,1.658,a,label*.25+.001,label*.25+.249,.751,.999)
 }
 ink.finish(group,'Parking and direction signs',print)
}

