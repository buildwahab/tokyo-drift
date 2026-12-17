// Shiba avenue. All steelwork, lanterns and carved timber are exported as
// independent editable subassemblies in blender/Landmarks.blend.
import * as T from 'three/webgpu'
import {normalView,positionViewDirection,smoothstep,texture} from 'three/tsl'
import {kit} from './landmarkKit.js'
import {canvasMap,rng,noise,batch,clamp,tau,V} from './kit.js'

const {sin,cos,abs,hypot}=Math
function patina(type){
 const r=rng(2812),f=noise(712)
 return canvasMap(512,512,(c,w,h)=>{
  const map=c.createImageData(w,h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=x/w,v=y/w
   const relief=f(u,v,8)*.5+f(u,v,16)*.25+f(u,v,32)*.125+f(u,v,64)*.125
   let l=0
   if(type==='bark'){
    const knots=f(u*4+relief*.17,v,32)
    l=138+61*relief+57*knots+17*r()-43*(knots<.283)
   }else if(type==='wood'){
    const wave=f(u*2+relief*.12,v*.5,64)
    l=167+53*wave+28*relief+19*r()
   }else{
    l=161+67*relief+18*f(u,v,128)+49*r()-68*(r()>.982)
   }
   const age=type==='stone'?clamp((.43-relief)*3.71,0,.94):0
   const i=(x+y*w)*4
   map.data[i]=l-48*age;map.data[i+1]=l-27*age;map.data[i+2]=l-94*age;map.data[i+3]=255
  }
  c.putImageData(map,0,0)
 },true)
}

function assembly(name,materials){
 // Face-local tangents yield constant grain size on the beams and dressed
 // stonework. Use the actual flat normals of the little polygonal flutes.
 const q=kit[name],parts=[]
 for(const [label,key,colors,scale,n,encoded] of q){
  const data=Uint8Array.from(atob(encoded),v=>v.charCodeAt(0)),dv=new DataView(data.buffer)
  const palette=colors.map(c=>new T.Color(c)),nr=(data.length-n*6)/7
  const points=new Float32Array(9*nr),rgb=new Float32Array(9*nr),ids=[]
  let o=0
  for(let i=n*6;i<data.length;i+=7){
   const color=palette[data[i+6]]
   for(let j=0;j<3;j++){
    const k=6*dv.getUint16(i+2*j,true)
    ids.push(k/6)
    points[o]=dv.getInt16(k,true)/scale
    points[o+1]=dv.getInt16(k+2,true)/scale
    points[o+2]=dv.getInt16(k+4,true)/scale
    color.toArray(rgb,o);o+=3
   }
  }
  const g=new T.BufferGeometry()
  g.type='LandmarkTriangles'
  g.setAttribute('position',new T.BufferAttribute(points,3))
  g.setAttribute('color',new T.BufferAttribute(rgb,3))
  g.computeVertexNormals()
  if(key==='lacquer'||key==='timber'||key==='stone'){
   // Smooth the turned pillars while preserving right-angled joinery.
   const normals=g.attributes.normal.array,adjacency=Array.from({length:n},()=>[])
   for(let i=0;i<ids.length;i++)adjacency[ids[i]].push(3*i)
   const source=normals.slice()
   for(const ring of adjacency)for(const i of ring){
    let x=0,y=0,z=0
    for(const j of ring){
     const dot=source[i]*source[j]+source[i+1]*source[j+1]+source[i+2]*source[j+2]
     if(dot>.77){x+=source[j];y+=source[j+1];z+=source[j+2]}
    }
    const k=1/(hypot(x,y,z)||1)
    normals[i]=x*k;normals[i+1]=y*k;normals[i+2]=z*k
   }
  }
  const mat=materials[key]
  if(mat.map){
   const normal=g.attributes.normal.array,uv=new Float32Array(nr*6)
   for(let i=0,j=0;i<points.length;i+=3){
    const x=abs(normal[i]),y=abs(normal[i+1]),z=abs(normal[i+2])
    uv[j++]=.563*(x>z?points[i+2]:points[i])
    uv[j++]=.511*(y>Math.max(x,z)?points[i+2]:points[i+1])
   }
   g.setAttribute('uv',new T.BufferAttribute(uv,2))
  }
  parts.push({g,mat,label})
 }
 return (group,locations)=>{
  for(const {g,mat,label} of parts){
   // Bake the lantern array so all eight lights carry individual vertex
   // colours when reconstructed by the editable city exporter.
   const geometry=locations.length===1?g:new T.BufferGeometry()
   if(locations.length>1){
    geometry.type='LandmarkTriangles'
    for(const [name,attr] of Object.entries(g.attributes)){
     const uv=attr.array,result=new Float32Array(uv.length*locations.length)
     locations.forEach(([x,y,z,k],i)=>{
      const off=i*uv.length
      if(name!=='position')result.set(uv,off)
      else for(let j=0;j<uv.length;j+=3){
       result[off+j]=x+k*uv[j];result[off+j+1]=y+k*uv[j+1];result[off+j+2]=z+k*uv[j+2]
      }
     })
     geometry.setAttribute(name,new T.BufferAttribute(result,attr.itemSize))
    }
   }
   const mesh=new T.Mesh(geometry,mat)
   if(locations.length===1)mesh.position.set(...locations[0])
   mesh.name=label
   mesh.castShadow=mesh.receiveShadow=!mat.isMeshBasicMaterial
   group.add(mesh)
  }
 }
}
function letter(group,x,y,z,width,height,content,foreground,bg){
 const t=canvasMap(256,768,(c,w,h)=>{
  c.fillStyle=bg;c.fillRect(0,0,w,h)
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=foreground
  const size=Math.floor(Math.min(201,666/content.length))
  c.font='bold '+size+'px "Yu Mincho","MS Mincho",serif'
  Array.from(content).forEach((s,i)=>c.fillText(s,128,385+(i-(content.length-1)/2)*size))
 })
 const mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshStandardMaterial({map:t,roughness:.644}))
 mesh.position.set(x,y,z);mesh.name='Carved shrine nameplate'
 group.add(mesh)
}

function leafCluster(){
 // Paint individual pointed leaves around branchlets rather than a solid
 // alpha disc. A folded substrate gives each twig a varied surface normal.
 const r=rng(8282)
 return canvasMap(512,512,c=>{
  function tuft(x,y,l,t,depth){
   const a=x+l*cos(t),b=y+l*sin(t)
   c.strokeStyle='#413132';c.lineWidth=.72+depth*.63;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
   if(depth){
    for(let j=-1;j<2;j++)tuft(a,b,l*(.43+r()*.262),t+j*.872+(r()-.5)*.47,depth-1)
   }
   for(let k=0;k<(depth?19:49);k++){
    const theta=t+r()*tau
    const dx=a+cos(theta)*r()*42,dy=b+sin(theta)*r()*39
    const size=1.47+r()*3.43
    const tone=Math.round(161+r()*90)
    c.fillStyle='rgb('+tone+','+tone+','+tone+')'
    c.beginPath();c.ellipse(dx,dy,size*.507,size*1.38,theta,0,tau);c.fill()
   }
  }
  for(let j=0;j<7;j++){
   tuft(256,256,38+r()*41,j*tau/7,3)
   tuft(256,256,12+r()*31,j*tau/7+.5,3)
  }
  for(let i=0;i<390;i++){
   const x=randx(),y=randx()
   c.clearRect(x,y,2+r()*4,3+r()*4)
  }
  function randx(){return 45+r()*421}
  c.globalCompositeOperation='destination-in'
  const margin=c.createRadialGradient(256,256,117,256,256,244)
  margin.addColorStop(0,'#fff');margin.addColorStop(1,'#fff0')
  c.fillStyle=margin;c.fillRect(0,0,512,512)
 })
}
function garden(group){
 const random=rng(609617),rand=(a,b)=>a+(b-a)*random()
 const bark=[],colors=[],uv=[],sprays=[],tones=[],leafUV=[]
 const swatch=[0x393321,0x4c3931,0x43302b,0x2e2828].map(q=>new T.Color(q))
 const flowers=[0xf8c7dc,0xedc8d8,0xffeaef,0xffeff4,0xfcd7e6].map(q=>new T.Color(q))
 const leaves=[0x497635,0x729a3a,0x5d8c2e,0x88a942,0x356338,0x739848].map(q=>new T.Color(q))
 const pick=seq=>seq[Math.floor(random()*seq.length)]
 function twig(a,b,r1,r2,shade,sides=6){
  const axis=b.clone().sub(a),up=axis.clone().normalize(),length=axis.length()
  const rn=V(0,0,1).cross(up).normalize(),rt=up.clone().cross(rn)
  let l,h
  for(let i=0;i<=sides;i++){
   const t=i*tau/sides
   const shift=rn.clone().multiplyScalar(cos(t)).addScaledVector(rt,sin(t))
   const x=a.clone().addScaledVector(shift,r1),y=b.clone().addScaledVector(shift,r2)
   if(i){
    const f0=(i-1)/sides,f=i/sides
    for(const p of [l,x,h,h,x,y]){
     bark.push(p.x,p.y,p.z)
     colors.push(shade.r,shade.g,shade.b)
     uv.push(p===l||p===h?f0:f,p===l||p===x?0:length*.45)
    }
   }
   l=x;h=y
  }
 }
 function leaf(at,theta,tilt,w,shade,gain){
  // Two broad folds catch the underlying sun from different angles.
  const right=V(-sin(theta),0,cos(theta)).multiplyScalar(w)
  const run=V(cos(theta)*cos(tilt),sin(tilt),sin(theta)*cos(tilt)).multiplyScalar(w*.747)
  const pts=[at.clone().addScaledVector(right,-1).sub(run),at.clone().add(right).sub(run),at.clone().add(right).add(run),at.clone().sub(right).add(run),at.clone().add(V(0,w*.26,0))]
  for(const i of [0,1,4,1,2,4,2,3,4,3,0,4]){
   const p=pts[i],lum=gain*(i===4?.86:i<2?.59:1.20)
   sprays.push(p.x,p.y,p.z)
   tones.push(shade.r*lum,shade.g*lum,shade.b*lum)
   leafUV.push([0,1,1,0,.5][i],[0,0,1,1,.5][i])
  }
 }
 function tree(x,z,k,bloom){
  const shade=pick(swatch),end=V(x+rand(-.5,.5),3.18*k,z+rand(-.5,.5))
  const foot=V(x,0,z),neck=V(x+rand(-.21,.21),1.4*k,z+rand(-.3,.3))
  for(let j=0;j<7;j++)twig(V(x+.58*k*cos(j*.88),.075,z+.52*k*sin(j*.88)),V(x,.92*k,z),.061*k,.134*k,shade,4)
  twig(foot,neck,.431*k,.329*k,shade,11)
  twig(neck,end,.334*k,.298*k,shade,9)
  for(let i=0;i<9;i++){
   const angle=i*2.4+rand(-.46,.46),a=cos(angle),b=sin(angle)
   const t0=.5+.45*sin(i*2.781)
   const join=neck.clone().lerp(end,t0)
   if(i===8)join.copy(end)
   const c=join.clone().add(V(.85*a,1.512,.85*b).multiplyScalar(k))
   const f=rand(1.23,2.18)
   const tip=c.clone().add(V(a*f,rand(.16,2.65),b*f).multiplyScalar(k))
   const elbow=join.clone().lerp(c,.48).add(V(-.113*a,.077,-.113*b))
   twig(join,elbow,.188*k,.151*k,shade,7);twig(elbow,c,.156*k,.111*k,shade,7)
   const curve=c.clone().lerp(tip,.41).add(V(.068*a,.21,.068*b))
   twig(c,curve,.12*k,.094*k,shade);twig(curve,tip,.103*k,.059*k,shade)
   for(let j=0;j<6;j++){
    const t=angle+Math.sin(j*1.27)*1.45+rand(-.18,.18)
    const base=tip.clone().lerp(c,random()*.56),u=rand(.66,1.91)*k
    const bud=base.clone().add(V(cos(t)*u,rand(.28,1.52)*k,sin(t)*u))
    twig(base,bud,.043*k,.012*k,shade,4)
    const tone=pick(bloom?flowers:leaves),gain=clamp((bud.y/k-2.47)*.217,.354,1.35)
    leaf(bud,t,rand(-.69,1.08),k*rand(1.27,2.45),tone,gain)
    for(let f of [-1,1]){
     const t2=t+.764*f
     const point=bud.clone().add(V(.69*cos(t2),rand(-.39,.65),.69*sin(t2)).multiplyScalar(k))
     twig(bud,point,.021*k,.007*k,shade,3)
     leaf(point,t2,rand(.31,1.56),k*rand(1.14,1.9),pick(bloom?flowers:leaves),gain)
    }
   }
  }
 }
 for(const s of [-1,1]){
  // Cherry trees frame the approach. In the grove behind them the camphor
  // trees rise above the ridge tiles, with smaller boxwood clumps underneath.
  for(const [x,z,size,pink] of [[7.889,-2.98,1.172,1],[14.8,-4,1.354,0],[10.03,-9.55,1.53,0],[6.065,-13,.981,1],[15.96,-15,1.39,1],[16.41,-24.32,1.51,0],[11.74,-35,1.41,0],[5.21,-37.22,1.624,0]]){
   tree(x*s+rand(-.55,.55),z+rand(-.98,.83),size*rand(.92,1.183),pink)
  }
  for(let j=0;j<640;j++){
   const x=rand(4.63,19.63)*s,z=rand(-16,-1.079),w=rand(.3,1.04)
   const v=Math.sin(x*4+z)*.225+.42
   const bud=V(x,.074+w*v,z)
   leaf(bud,rand(0,tau),rand(.04,1.84),w,pick(j%7?leaves:flowers),rand(.38,.82))
  }
 }
 const crown=new T.MeshBasicNodeMaterial({map:leafCluster(),alphaTest:.4,vertexColors:true,side:T.DoubleSide})
 crown.opacityNode=texture(crown.map).a.mul(smoothstep(.16,.49,normalView.dot(positionViewDirection).abs()))
 crown.alphaToCoverage=true
 const trunk=new T.MeshStandardMaterial({map:patina('bark'),vertexColors:true,roughness:.91,side:T.DoubleSide,color:new T.Color(1.84,1.62,1.55)})
 function finish(label,pos,rgb,coords,mat){
  const geometry=new T.BufferGeometry()
  geometry.type='LandmarkTriangles'
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
  geometry.computeVertexNormals()
  const m=new T.Mesh(geometry,mat)
  m.castShadow=true;m.receiveShadow=true;m.name=label;group.add(m)
 }
 finish('Forked cherry and camphor limbs',bark,colors,uv,trunk)
 finish('Layered spring canopy',sprays,tones,leafUV,crown)
 return crown
}
function shrineSite(group,stone,wood){
 const r=rng(36901)
 const paving=batch(group,new T.MeshStandardMaterial({roughness:.86,map:stone}))
 const timber=batch(group,new T.MeshStandardMaterial({roughness:.71,map:wood}))
 paving(0,-.403,-21.25,39.92,.858,46.94,0x545a38)
 paving(0,.047,.682,6.255,.092,1.47,0xacaca1)
 for(let i=0;i<25;i++){
  for(let j=-3;j<=3;j++){
   const c=[0xb5b0a6,0xc1bdaf,0xaca79a,0xbebcb3][Math.floor(r()*4)]
   paving(j*.76,.051,-.369-i*.623,.749,.095,.614,c)
  }
 }
 for(const s of [-1,1]){
  for(let j=0;j<15;j++)paving(s*2.738,.091,-.561-j*1.072,.151,.144,1.067,0x938a7c)
  // A moss-stained plaster and board enclosure with ceramic caps.
  for(let j=0;j<10;j++){
   const x=(5.41+1.534*j)*s
   paving(x,.421,-.719,1.535,.738,.361,j%2?0x706e60:0x817f72)
   paving(x,1.266,-.719,1.535,.96,.273,0xdfd4ba)
   timber(x,1.801,-.719,1.535,.141,.495,0x593b2e)
   timber(x,1.995,-.719,1.535,.213,.81,0x364446)
   timber(x,2.141,-.719,1.535,.111,.394,0x253134)
   timber(x+.74*s,1.252,-.719,.093,1.132,.335,0x473429)
   for(let k=0;k<6;k++)timber(x+(k*.256-.613)*s,2.146,-.719,.101,.117,.872,0x586460)
   for(let k=0;k<4;k++)paving(x+(k*.38-.567)*s,.481,-.921,.375,.466,.052,k%2?0x878676:0x646551)
  }
  paving(s*19.78,.723,-21.73,.373,1.44,42.46,0x9d9882)
  timber(s*19.78,1.52,-21.73,.512,.149,42.46,0x4a534e)
  for(let j=0;j<17;j++)timber(s*19.76,.724,-1.62-j*2.46,.472,1.557,.213,0x513731)
  // Vermilion side railings around the raised courtyard.
  for(let i=0;i<11;i++)timber(s*(4.451+i*.62),1.064,-14.97,.14,2.081,.15,0xc63b20)
  for(let j of [.52,1.57,1.982])timber(s*7.509,j,-14.97,6.374,.167,.194,0x822817)
 }
 timber(0,1.52,-42.85,39,.145,.41,0x4a534e)
 paving(0,.699,-42.85,39,1.429,.351,0x9d9882)
 paving(3.947,1.612,-1.521,.661,3.195,.637,0xaeac9d)
 paving(3.947,.281,-1.521,1.104,.522,1.049,0x979388)
 paving(3.947,3.252,-1.521,.717,.111,.698,0x8b8a7c)
 letter(group,3.947,1.818,-1.197,.466,1.711,'芝桜神社','#17181e','#9d9a8e')
 letter(group,0,5.713,-3.247,.426,.935,'芝桜宮','#f0d48a','#301c18')
 for(const [object,label] of [[paving,'Granite approach, walls and flagstones'],[timber,'Boundary wall and cloister balusters']]){
  const mesh=object.finish();mesh.castShadow=mesh.receiveShadow=true;mesh.name=label
 }
}

export function buildLandmarks(group,{tower=[0,0,-462],shrine=[-12,.088,-325,Math.PI*.5]}={}){
 const pillar=new T.Group(),grove=new T.Group()
 pillar.name='Tokyo Tower';pillar.position.set(...tower.slice(0,3))
 pillar.scale.setScalar(tower[3]??1)
 grove.name='Shiba shrine'
 grove.position.set(...shrine.slice(0,3));grove.rotation.y=shrine[3]||0
 group.add(pillar,grove)
 const stone=patina('stone'),wood=patina('wood')
 const solid=(roughness,metalness,map=null)=>new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,map,side:T.DoubleSide})
 const materials={
  timber:solid(.74,.04,wood),stone:solid(.87,.012,stone),tile:solid(.491,.22),lacquer:solid(.421,.14),
  cladding:solid(.481,.24),tower:solid(.507,.241),glass:solid(.405,.25),
  gallery:new T.MeshBasicMaterial({vertexColors:true}),
  lamp:new T.MeshBasicMaterial({vertexColors:true}),beacon:new T.MeshBasicMaterial({vertexColors:true})
 }
 // A second, thinner atmospheric layer for the skyline landmarks preserves
 // their narrow illuminated structure against the distant sky.
 const high=[materials.tower,materials.cladding,materials.glass,materials.beacon,materials.gallery]
 for(const m of high)m.fog=false
 assembly('tower',materials)(pillar,[[0,0,0]])
 assembly('hall',materials)(grove,[[0,0,-25.8]])
 assembly('torii',materials)(grove,[[0,.094,-3.6]])
 const lamps=[],lights=[]
 for(const s of [-1,1])for(const [a,b,size] of [[3.486,-2.131,.794],[3.28,-6.5,.711],[3.28,-10.18,.711],[3.34,-13.83,.754]]){
  lamps.push([a*s,.036,b,size])
  const loc=V(a*s,.036+size*2.081,b+.395).applyQuaternion(grove.quaternion).add(grove.position)
  lights.push({x:loc.x,y:loc.y,z:loc.z,color:0xffb565,power:.21})
 }
 assembly('lantern',materials)(grove,lamps)
 shrineSite(grove,stone,wood)
 const foliage=garden(grove)
 function update(x,z,mode='day',dayAmount=+(mode==='day'),nightAmount=+(mode==='night')){
  const g=1-dayAmount-nightAmount
  const n=nightAmount
  const dist=hypot(x-grove.position.x,z-grove.position.z)
  grove.visible=dist<238
  const distance=hypot(x-tower[0],z-tower[2]),a=Math.exp(-((distance*(.00139+.00112*n))**2))
  const sky=V(.418*dayAmount+.461*g+.018*n,.563*dayAmount+.263*g+.028*n,.779*dayAmount+.138*g+.052*n)
  pillar.visible=distance<683
  for(const m of high)m.color.setScalar(a)
  materials.lamp.color.setScalar(.836+g*.61+n*1.88)
  materials.beacon.color.setScalar(a*(1.632+g*3.1+n*8.6))
  materials.gallery.color.setScalar(a*(.954+g*.851+n*4.31))
  materials.glass.emissive.setRGB(n*.084+g*.021,n*.057+g*.011,n*.035+g*.026)
  materials.tower.emissive.setRGB(n*1.306+g*.124,n*.161+g*.022,n*.017+g*.009)
  materials.cladding.emissive.setRGB(n*.367,n*.132,n*.037)
  for(const m of [materials.tower,materials.glass,materials.cladding]){
   const e=m.emissive
   e.setRGB(e.r*a+sky.x*(1-a),e.g*a+sky.y*(1-a),e.b*a+sky.z*(1-a))
  }
  foliage.color.setRGB(1.38*dayAmount+1.104*g+.234*n,1.42*dayAmount+.875*g+.243*n,1.463*dayAmount+.742*g+.321*n)
 }
 return {pillar,grove,update,lights}
}

