import * as T from 'three/webgpu'
import {uniform,vec3,float,reflectVector,positionWorld,texture,uv,mix,reflector,screenUV,vec2,cameraPosition} from 'three/tsl'
import {batch,rng,concrete,canvasMap,V,tau,clamp} from './kit.js'
import {townhouseRow} from './riverside.js'
import {routes,project} from './route.js'
import {avenueTrees,geometry,leaflets} from './avenueTrees.js'

// Curtain walls, stone towers, bookshops and apartment galleries. All
// setbacks are measured relative to the sampled edge of the live road.
function glazing(seed,ground){
 const r=rng(seed)
 return canvasMap(1024,ground?256:1024,(ctx,w,h)=>{
  const floors=ground?1:8,rows=h/floors
  ctx.fillStyle='#20252d';ctx.fillRect(0,0,w,h)
  for(let j=0;j<floors;j++){
   const y=j*rows
   const office=r()>.37
   let blind=0
   for(let i=0;i<12;i++){
    const dx=w/12,x=Math.floor(dx*i)
    const g=ctx.createLinearGradient(x,y,x,y+rows)
    const warm=r()<.12
    g.addColorStop(0,warm?'#dbc499':'#466776');g.addColorStop(.34,office?'#1b3545':'#587789');g.addColorStop(1,'#24313c')
    ctx.fillStyle=g;ctx.fillRect(x,y,dx-2,rows-4)
    ctx.fillStyle=office?'#e7f6ffbd':'#0e1a228a';ctx.fillRect(x+14,y+9,53,3)
    if(ground>1){
     const cafe=ground===2,station=ground===3,florist=ground===4
     const fill=(color,dx,y,b,h)=>{ctx.fillStyle=color;ctx.fillRect(x+dx,y,b,h)}
     const light=ctx.createLinearGradient(x+24,14,x+43,208)
     light.addColorStop(0,cafe?'#795640':'#54636a');light.addColorStop(.39,cafe?'#4a3326':'#243139');light.addColorStop(1,'#09121a')
     fill(light,1,12,dx-3,221)
     fill('#191916',3,60,80,86)
     if(station||ground===5){
      fill(station?'#bed9cd':'#836859',9,65,64,69)
      fill(station?'#185975':'#414843',9,65,64,12)
      for(let k=0;k<5;k++)fill('#28353c6e',14,82+k*9,23+30*r(),3)
      fill('#e4f8f7',8,26,67,4)
      fill('#899596',6,144,71,30);fill('#293336',8,153,69,9)
      fill('#445358',0,216,84,12)
     }else if(cafe){
      fill('#584330',1,138,dx-2,55);fill('#ceb08a',1,135,dx-2,4)
      for(let k=0;k<8;k++){
       const top=113+12*r()
       fill('#ac7e54',k*9+4,top,8,133-top)
       fill('#eac495',k*9+4,top,8,2.5)
      }
      fill('#817065',2,92,2,48);fill('#eee7dc',2,92,81,2)
      fill('#c5e8ff28',2,94,81,45)
      fill('#382623',41,13,2,33);fill('#ebbf81',29,42,26,12)
      fill('#fff6ac',30,53,24,4)
      for(let k=2;k<85;k+=6)fill('#211a17',k,144,2,48)
     }else{
      for(let k=0;k<110;k++){
       const px=r()*82,py=66+111*r()
       fill(r()<.2?(r()<.6?'#e5ab9b':'#eac671'):'#475b37',px,py,4+4*r(),6)
      }
      fill('#765043',7,173,71,24);fill('#998479',7,172,71,4)
     }
     fill('#c6d8df13',4,17,24,212);fill('#d6f4ec28',20,15,1,214)
    }else if(ground){
     ctx.fillStyle=i%4<2?'#877162':'#312a26';ctx.fillRect(x+2,54,dx-4,185)
     for(let k=0;k<5;k++){
      let yy=64+34*k
      ctx.fillStyle='#292520';ctx.fillRect(x+2,yy,dx-3,31)
      for(let a=0;a<9;a++){
       ctx.fillStyle=['#ffcf7f','#76685e','#d69574','#c8beb1','#53787a','#e2dcd3'][Math.floor(r()*6)]
       let bh=9+r()*17
       ctx.fillRect(x+4+a*8,yy+31-bh,6,bh)
      }
     }
     ctx.fillStyle='#ffe5af';ctx.fillRect(x+4,43,dx-9,3)
    }else{
     ctx.fillStyle='#091d27a6'
     for(let k=0;k<8;k++){
      const l=4+r()*35
      ctx.fillRect(x+k*10,y+rows-l-5,9,l)
     }
     if(i%3===0||r()<.25)blind=r()>.4?r()*.7:0
     if(blind>0){
      ctx.fillStyle='#99a7a8a9';ctx.fillRect(x+1,y+5,dx-4,rows*blind)
      ctx.fillStyle='#2f3f436f';for(let k=7;k<rows*blind;k+=3)ctx.fillRect(x+2,y+k,dx-6,1)
     }
    }
    ctx.fillStyle='#b0c1cb87';ctx.fillRect(x,y,1.8,rows)
    ctx.fillStyle='#0b1926be';ctx.fillRect(x+dx-4,y,3,rows)
    ctx.fillStyle='#00000022';ctx.fillRect(x+4,y,dx-6,rows*(r()>.56?.46:.79))
   }
   ctx.fillStyle='#192733';ctx.fillRect(0,y+rows-12,w,9)
   ctx.fillStyle='#aabbc267';ctx.fillRect(0,y+rows-3,w,1)
  }
 })
}
function tenants(){
 const shops=[['銀座書房','GINZA BOOKS'],['東京洋菓子店','PATISSERIE'],['月島珈琲','TSUKISHIMA COFFEE'],['みなと銀行','MINATO BANK'],['花と緑','FLOWER MARKET'],['赤羽橋駅','AKABANEBASHI'],['山下写真館','YAMASHITA PHOTO'],['八重洲百貨店','YAESU DEPARTMENT STORE']]
 return canvasMap(1536,1536,(c,w,h)=>{
  for(let i=0;i<8;i++){
   const y=i*192,[jp,en]=shops[i]
   c.fillStyle=['#182734','#e6d3a9','#3a2925','#036887','#3a6043','#172e3e','#313b3d','#ece9e2'][i]
   c.fillRect(0,y,w,192)
   c.fillStyle=i===1||i===7?'#281e1a':'#fff6e6'
   c.font='600 92px "Yu Mincho",serif';c.letterSpacing='12px';c.textAlign='center'
   c.fillText(jp,w*.5,y+103);c.font='bold 37px Arial';c.letterSpacing='9px';c.fillText(en,w*.5,y+164)
   for(let k of [77,w-271])c.fillRect(k,y+91,194,3)
  }
 })
}
function glass(map,state){
 const m=new T.MeshStandardNodeMaterial({roughness:.26,metalness:.16,map})
 const r=reflectVector
 const wave=positionWorld.y.mul(.119).add(positionWorld.x.mul(.76)).sin().mul(.013)
 const refl=r.y.add(wave).mul(1.8).add(.23).clamp()
 const reflection=mix(vec3(.017,.029,.033),vec3(.33,.59,.85),refl)
 m.emissiveNode=reflection.mul(state).add(texture(map,uv()).rgb.mul(state.oneMinus().mul(.64)))
 return m
}
export function wards(world){
 const group=new T.Group();group.name='Avenues';world.add(group)
 const random=rng(4874),pick=a=>a[Math.floor(random()*a.length)]
 const nature=avenueTrees(),cells=new Map(),lights=[],daylight=uniform(1)
 const materials={
  stone:new T.MeshStandardMaterial({map:concrete(),roughness:.74}),
  face:new T.MeshStandardMaterial({roughness:.68}),
  foliage:new T.MeshStandardMaterial({roughness:.84}),
  glow:new T.MeshBasicMaterial(),glass:glass(glazing(401,false),daylight),...Object.fromEntries([1,2,3,4,5].map(i=>['lobby'+i,glass(glazing(406+i,i),daylight)])),
  shrub:new T.MeshBasicMaterial({map:leaflets(false),vertexColors:true,side:T.DoubleSide,alphaTest:.245}),
  sign:new T.MeshBasicMaterial({map:tenants(),side:T.DoubleSide})
 }
 let channel
 const shimmer=uniform(0),reflected=reflector({resolutionScale:.58,bounces:false,generateMipmaps:true})
 reflected.target.position.y=-2.44;reflected.target.rotation.x=-Math.PI/2;group.add(reflected.target)
 const waves=positionWorld.xz
 const small=waves.dot(vec2(8.24,11.32)).add(shimmer.mul(2.2)).sin()
 const broad=waves.dot(vec2(-2.119,4.32)).sub(shimmer.mul(1.8)).cos()
 const fine=waves.dot(vec2(25.4,31.19)).add(broad.mul(3.7)).sub(shimmer).sin()
 reflected.uvNode=screenUV.flipX().add(vec2(small.add(fine).mul(.0012),broad.add(small.mul(.61)).add(fine.mul(.34)).mul(.0042))).clamp(.001,.999)
 reflected.levelNode=float(.66)
 const fresnel=cameraPosition.sub(positionWorld).normalize().y.abs().oneMinus().pow(3.3)
 const clear=new T.MeshStandardNodeMaterial({roughness:.21,color:0x112e2a})
 clear.emissiveNode=reflected.rgb.mul(vec3(.81,.95,1)).mul(fresnel.mul(.61).add(.28))
 function waterView(eye,c,dt){
  shimmer.value=(shimmer.value+dt)%12000
  // The high canal wall hides the river at road level. Spend the second
  // reflection pass only when the camera can actually see down to the water.
  channel.visible=c.z>135&&c.x>59&&(eye.y>c.y+2.55||Math.hypot(eye.x-c.x,eye.z-c.z)>10)
  if(channel.visible)channel.material=clear
 }
 const box=new T.BoxGeometry(),cone=new T.CylinderGeometry(.5,.5,1,8)
 const sprigs=geometry()
 for(let i=0;i<13;i++){
  const t=i*2.394,dist=i%3?.28:.12
  sprigs.card(V(Math.cos(t)*dist,(i%3-.93)*.155,Math.sin(t)*dist),.98,.88,t,(random()-.35)*2.7,0xffffff,.86+random()*.54)
 }
 const hedge=sprigs.finish()
 const cell=(x,z)=>{
  const i=Math.floor(x/85),j=Math.floor(z/85),id=i*100+j
  if(!cells.has(id)){
   const root=new T.Group();root.name='Minato';group.add(root)
   const draws={}
   cells.set(id,{x:(i+.5)*85,z:(j+.5)*85,root,draws,labels:[],
    draw(type,...args){
     let material=materials[type],geo=box
     if(type==='trunk0'||type==='trunk1'){geo=nature.prototypes[+type.at(-1)][0];material=nature.wood}
     if(type==='tree0'||type==='tree1'){geo=nature.prototypes[+type.at(-1)][1];material=nature.leaf[+type.at(-1)]}
     if(type==='shrub')geo=hedge
     if(type==='pipe'){material=materials.face;geo=cone}
     ;(draws[type]??=batch(root,material,geo))(...args)
    }})
  }
  return cells.get(id)
 }
 const used=[],parks=[]
 const at=(q,s,offset,along=0)=>[q.x+q.nx*s*offset+q.nz*along,q.z+q.nz*s*offset-q.nx*along]
 const reserved=(x,z)=>Math.abs(x)<119&&z>=-175&&z<=176||x<0&&x> -83&&z< -288&&z> -390||Math.abs(x)<31&&z< -344
 function tree(x,y,z,kind,s=1){
  const part=cell(x,z),a=random()*tau,h=s*(.88+random()*.25)
  const bend=.36*(Math.sin(a*4)*.45+.08)
  const hue=kind?pick([0xfff3ed,0xfffcfc,0xffdbe6,0xffffff]):pick([0xb6ca77,0xbbdf91,0xb5c68c,0xc6ce87])
  part.draw('trunk'+kind,x,y,z,s,h,s,0xffffff,a,bend)
  part.draw('tree'+kind,x,y,z,s,h,s,hue,a,bend)
 }
 function shrub(x,y,z,a,size,col){
  cell(x,z).draw('shrub',x,y+size*.37,z,size*1.5,size*1.3,size*1.35,col,a+size*5)
 }
 function building(q,s,w,depth,style){
  const office=style===0,flat=style===1,stone=style===2
  const [x,z]=at(q,s,q.w+q.walk+.65+random()*.74)
  const a=q.yaw-s*Math.PI/2,u=Math.cos(a),v=Math.sin(a)
  const transform=(dx,dz)=>[x+dx*u+dz*v,z+dz*u-dx*v]
  const center=transform(0,-depth*.5)
  // Leave sightlines to the tower and keep every plot out of junctions.
  if(reserved(...center))return
  for(let t of [-.5,0,.5])for(let b of [0,-depth]){
   const [cx,cz]=transform(t*w,b)
   if(project(cx,cz).gap<1||reserved(cx,cz))return
  }
  if(used.some(([cx,cz,r])=>(cx-center[0])**2+(cz-center[1])**2<(r+Math.min(depth,w)*.38)**2))return
  used.push([...center,Math.min(depth,w)*.38])
  const chunk=cell(x,z)
  function panel(type,dx,y,dz,width,h,length,tint,yaw=0){
   const [xx,zz]=transform(dx,dz)
   chunk.draw(type,xx,y+q.y,zz,width,h,length,tint,a+yaw)
  }
  const masonry=pick([0xd5d2c2,0xe5dacc,0x989da4,0x798282,0xdedcdc,0xbab5aa,0xe8ded4])
  const frame=pick([0x838b91,0xb6b2a8,0x555e62,0x353f44,0xa29688]),dark=0x303638
  const floors=flat?4+Math.floor(random()*4):office?9+Math.floor(random()*9):6+Math.floor(random()*5)
  const pitch=flat?2.95:3.48,h=4+floors*pitch
  panel('stone',0,-.79,-depth*.5,w,2.15,depth+1.15,0x7d7974)
  const tenant=Math.abs(Math.round(x*7.5+z*1.6))%8
  panel('lobby'+[1,2,2,3,4,3,5,5][tenant],0,2,-depth*.5-.22,w-.13,4.33,depth-.44,0xc8ddd9)
  panel('face',0,3.88,-depth*.5,w+.1,.38,depth+.41,frame)
  panel('glass',0,4+(h-4)/2,-depth*.5,w-.21,h-4,depth-.34,pick([0xbab6ad,0xa0b4bf,0x8fb2c1,0xaec8dc]))
  const count=Math.max(3,Math.round(w/(office?2.36:3.41)))
  for(let i=0;i<=count;i++){
   const p=w*(i/count-.5)
   panel('stone',p,2,-.4,.44,4,.87,masonry)
   panel('face',p,(h+4)/2,-.066,office?.178:.44,h-4,.5,office?frame:masonry)
  }
  for(let j=0;j<floors;j++){
   const y=4+j*pitch,band=flat?1.02:stone?1.04:random()>.5?.31:.52
   panel('face',0,y+.5*band,-depth*.5,w+.19,band,depth+.27,office?frame:masonry)
   if(flat){
    panel('stone',0,y+.094,.46,w+.1,.21,1.2,masonry)
    panel('face',0,y+.85,1.022,w,.38,.098,frame)
    for(let k=-1;k<=1;k++)panel('face',k*w*.43,y+1.56,.53,.133,3.02,.96,masonry)
    if(j%2===0)panel('stone',w*.22,y+.51,.61,1.095,.77,.47,0xf6f4ee)
   }
  }
  for(let i of [-1,1]){
   panel('stone',i*(w/2-.11),h*.5,-depth*.5,.53,h,depth*.65,masonry)
   for(let k of [.028,.945])panel('face',i*w*.5,h*.5,-depth*k,.33,h,.53,frame)
   panel('pipe',i*w*.46,h+2.4,-depth*.85,.075,5.51,.075,dark)
  }
  panel('stone',0,h,-depth*.5,w+.34,.75,depth+.28,masonry)
  panel('face',-w*.21,h+1.41,-depth*.6,w*.38,2.64,depth*.48,frame)
  for(let j=0;j<3;j++)panel('stone',w*.18,h+.9,-depth*.17-2.3*j,1.92,1.28,1.94,0xd0d3ce)
  panel('face',0,3.09,.67,w*.82,.19,1.44,frame)
  for(let k of [-1,1]){
   panel('face',k*.94,1.55,.022,.089,2.94,.112,dark)
   panel('glow',k*w*.19,2.972,.92,w*.186,.033,.087,0xffe9bb)
  }
  const [sx,sz]=transform(0,1.416)
  const signWidth=Math.min(10.4,w*(.57+.18*random()))
  chunk.labels.push({x:sx,y:q.y+3.414,z:sz,w:signWidth,a,n:tenant})
  // Recessed entries, planters, bistro counters, seats and arcade pillars.
  for(const side of [-1,1]){
   panel('face',side*1.2,1.52,.11,.073,2.99,.15,frame)
   panel('face',side*.23,1.17,.17,.048,.71,.069,0xcbc6ac)
   const entry=w*.317*side
   if([1,2].includes(tenant)){
    panel('face',entry,1.025,.454,w*.27,.096,.705,0x956848)
    for(let n=-1;n<=1;n++){
     panel('pipe',entry+n*.71,.35,.91,.082,.74,.082,dark)
     panel('pipe',entry+n*.71,.704,.91,.386,.099,.386,0x88472e)
    }
   }else{
    panel('stone',entry,.33,.496,w*.203,.51,.78,tenant===4?0x915b45:0x81837f)
    for(let n=-1;n<=1;n++)panel('shrub',entry+n*w*.069,.71,.491,w*.111,.71,.93,0x7a9c48,n)
   }
  }
  lights.push({x:sx,y:q.y+2.62,z:sz,color:pick([0xffe1be,0xffbe75,0xb5e1ff])})
 }


 // Foundations, cuttings, park and sloped banks of the waterway. All
 // pieces follow the actual spline and remain visible in both directions.
 function land(){
  const turf=batch(group,new T.MeshStandardMaterial({map:concrete(),roughness:.95}))
  const stone=batch(group,new T.MeshStandardMaterial({map:concrete(),roughness:.88}))
  const railing=batch(group,new T.MeshStandardMaterial({metalness:.41,roughness:.41}))
  const water=batch(group,new T.MeshStandardMaterial({roughness:.21,metalness:.17,color:0x366f74,map:concrete()}))
  for(let x=-155;x<=480;x+=12)for(let z=-505;z<441;z+=12){
   const p=project(x,z)
   if(p.y<-.05&&p.gap<12||p.id===6&&p.d>1100&&p.gap<29)continue
   turf(x,-.74,z,12.13,1.11,12.13,0x819464)
  }
  for(const path of routes){
   if(path[0].id===14)continue
   for(let i=1;i<path.length;i++){
    const q=path[i],prev=path[i-1]
    if(q.y<-.1||q.junction||reserved(q.x,q.z))continue
    const len=Math.hypot(q.x-prev.x,q.z-prev.z)+.48
    for(let s of [-1,1]){
     const b=q.w+q.walk
     function place(f,dx,h,w,H,L,c,offset=0){
      const [x,z]=at(q,s,b+dx,offset)
      f(x,h,z,w,H,L,c,q.yaw)
     }
     if(q.spring&&s===-1&&q.d>1145&&q.d<1603){
      place(stone,1.7,q.y*.5-2,3.82,4+q.y,len+.27,0x586254)
      place(stone,14.95,q.y*.5-2,4,4+q.y,len+.81,0x6d7964)
      for(const edge of [3.16,13.05]){
       place(stone,edge,q.y+.09,.87,.22,len+.39,0xbcaf9c)
       place(railing,edge,q.y+.72,.086,1.27,.088,0x354039)
       for(let j=0;j<3;j++)place(railing,edge,q.y+.39+.42*j,.065,.066,len+.05,0x414942)
      }
      place(water,8.42,-2.5,11,.12,len+1,0xc6ddda)
      if(i%3===0){
       const [x,z]=at(q,s,b+14.91)
       tree(x,q.y,z,1,.87+random()*.36)
      }
      for(let j=0;j<5;j++){
       const [x,z]=at(q,s,b+2.36+random()*.67,-1.25+j*.52)
       shrub(x,q.y,z,q.yaw,.79+random()*.42,pick([0x6e8830,0x556a36,0x8fbb47,0xc7ac4d,0xfc90ac]))
      }
     }else{
      place(turf,7.13,q.y*.5-.83,14.46,1.62+q.y,len+.32,q.spring?0x6e883c:0x828479)
      if(q.spring||q.id===11){
       for(let k=0;k<4;k++){
        const [x,z]=at(q,s,b+1.4+random()*.5,k*.71-1)
        shrub(x,q.y,z,q.yaw,random()*.6+.63,pick([0x96b73e,0xadbe5f,0x76a241,0xd1ce67,0x7b9638]))
       }
      }
     }
    }
   }
  }
  for(let factory of [stone,railing,turf,water]){
   const mesh=factory.finish()
   if(factory===water)channel=mesh
   if(mesh){mesh.receiveShadow=true;mesh.name=factory===water?'Canal water':'Canal and park foundations'}
  }
 }
 land()
 const house=townhouseRow(cell,at,lights),trail=rng(284)
 for(const path of routes){
  if(path[0].id===12){
   for(let side of [-1,1])for(const [i,q] of path.entries()){
    if(i%4===(side<0?0:2)&&!q.junction)house(q,side,false)
   }
  }else if(path[0].id===6){
   let last
   for(const [i,q] of path.entries()){
    if(!q.spring||q.d<1147||q.d>1600||q.junction)continue
    const bank=q.w+q.walk
    const [x,z]=at(q,-1,bank+17.21)
    if(!last||Math.hypot(x-last[0],z-last[1])>9.39){house(q,-1,true);last=[x,z]}
    for(const [e,t] of [[3.49,1],[12.95,-1]]){
     const [u,v]=at(q,-1,bank+e),r=cell(u,v)
     r.draw('stone',u,q.y-1.78,v,.317,3.78,3.23,0x99977f,q.yaw)
     if(i%3===1)r.draw('face',u,q.y-1.55,v,.455,3.47,.29,0x716f60,q.yaw)
     for(let j=0;j<4;j++){
      const [a,b]=at(q,-1,bank+e+t*.051,j*.67-1)
      const droop=.36+trail()**3*1.81
      r.draw('shrub',a,q.y+.45-droop*.29,b,1.07,droop,.94,trail()>.89?0xf09585:trail()<.5?0x5f933e:0x78ac52,q.yaw+trail())
     }
    }
   }
  }
 }
 for(const path of routes){
  const id=path[0].id
  if(id===14)continue
  for(let s of [-1,1]){
   let next=0,plant=0
   for(const [i,q] of path.entries()){
    if(q.cut||q.tunnel||q.walk<.7||q.junction)continue
    const avenue=id===6&&q.d<203
    if(q.d>plant){
     const off=q.w+(q.spring?q.walk+.5:q.walk*.57)
     const [x,z]=at(q,s,off)
     if(!(avenue&&s===-1&&Math.abs(q.d-73)<9)&&project(x,z,0,id).gap>1.35&&!reserved(x,z)&&!(avenue&&q.d>150&&s<0)){
      const flower=(q.spring&&random()>.12)||id===12||id===11||id===7&&q.z>105
      const scale=(q.spring?1.11:avenue?.86:id===12?.57:.74)*(.76+random()*.47)
      tree(x,q.y+(q.spring?.02:.156),z,flower?1:0,scale)
      const chunk=cell(x,z)
      chunk.draw('stone',x,q.y+.184,z,q.walk*.53,.092,2.26,0x41483b,q.yaw)
      for(let k of [-1,1]){
       const [px,pz]=at(q,s,off,k*.69)
       shrub(px,q.y+.18,pz,q.yaw,.71,pick([0x548536,0x82ad54,0x729237]))
      }
      plant=q.d+(q.spring?5.64:avenue?9:13.13)+random()*2.9
     }
    }
    if(q.spring&&i%4===0||id===11&&i%5===0){
     for(let k=0;k<2;k++){
      const dist=(q.spring&&s===-1?20:5)+k*5+random()*3
      const [x,z]=at(q,s,q.w+q.walk+dist,(random()-.5)*7.35)
      if(project(x,z).gap>4.5&&!reserved(x,z))tree(x,q.y-.15,z,0,(.69+random()*.67)*(k>0?1.36:.95))
     }
    }
    if(q.d<next||q.spring||id===11||id===12)continue
    const w=avenue?18+random()*6:12+random()*7
    const mid=path[Math.min(i+Math.floor(w/5),path.length-1)]
    if(mid.junction||mid.cut||mid.spring)continue
    building(mid,s,w,avenue?19:12+random()*5,avenue?(random()<.68?0:2):id===12?1:pick([0,1,1,1,2]))
    next=q.d+w+.67
   }
  }
 }
 for(const {root,draws,labels} of cells.values()){
  for(const [name,draw] of Object.entries(draws)){
   const mesh=draw.finish()
   mesh.name='Avenue '+name;mesh.castShadow=name!=='glow';mesh.receiveShadow=true
  }
  if(labels.length){
   const xyz=[],coords=[],idx=[]
   for(const {x,y,z,w,a,n} of labels){
    const k=xyz.length/3
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     xyz.push(x+Math.cos(a)*u*w*.5,y+v*w*.058,z-Math.sin(a)*u*w*.5)
     coords.push((u+1)*.5,1-(n+.5-.484*v)/8)
    }
    idx.push(k,k+1,k+2,k,k+2,k+3)
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));geo.setIndex(idx);geo.computeVertexNormals()
   const sign=new T.Mesh(geo,materials.sign);sign.name='Tenant fascia';root.add(sign)
  }
 }
 function update(x,z,mode,d,n){
  daylight.value=.015+.37*d+.19*(1-d-n)
  materials.sign.color.setScalar(.94+1.15*n)
  materials.glow.color.setScalar(1.17+3.2*n)
  nature.leaf[1].color.setRGB(.72*d+.86*(1-n-d)+.16*n,.72*d+.57*(1-n-d)+.15*n,.76*d+.45*(1-n-d)+.22*n)
  nature.leaf[0].color.setScalar(.86*d+.47*(1-d-n)+.095*n)
  materials.shrub.color.setScalar(1.04*d+.64*(1-d-n)+.2*n)
  for(const c of cells.values()){
   const r=(x-c.x)**2+(z-c.z)**2
   c.root.visible=r<266**2
   for(const obj of c.root.children){
    const near=/tree|trunk|shrub/.test(obj.name)
    obj.visible=!near||r<(obj.name.includes('shrub')?118:185)**2
    obj.castShadow=r<128**2&&obj.name!=='Avenue glow'
   }
  }
 }
 update(0,-205,'day',1,0)
 return {lights,update,group,waterView}
}

