import * as T from 'three/webgpu'
import { normalView, positionViewDirection, smoothstep, texture, diffuseColor, uniform } from 'three/tsl'
import { curtainGlass, upperStories } from './cityTowers.js'
import { streetProps } from './streetProps.js'
import { atlas, litColor } from './cityAtlas.js'

// A block face has a local X along its shopfronts, Y vertical, and Z pointing
// out towards the road. Positions, vertex tints and texture coordinates are
// collected by material into indexed meshes, keeping signs to one draw per face.
class Batch {
  constructor(uv){
    this.uv=uv;this.positions=[];this.colors=[];this.uvs=[];this.indices=[]
    this.c=new T.Color()
  }
  quad(a,b,c,d,col,tex='white',power=1){
    const i=this.positions.length/3
    const [u,v,U,V]=this.uv[tex]
    this.positions.push(...a,...b,...c,...d)
    this.uvs.push(u,v,U,v,U,V,u,V)
    this.indices.push(i,i+1,i+2,i,i+2,i+3)
    this.c.set(col).multiplyScalar(power)
    const {r,g,b:bl}=this.c
    for(let k=0;k<4;k++) this.colors.push(r,g,bl)
  }
  face(x,y,z,w,h,col,tex='white',power=1){
    const L=x-w/2,R=x+w/2,B=y-h/2,A=y+h/2
    this.quad([L,B,z],[R,B,z],[R,A,z],[L,A,z],col,tex,power)
  }
  side(x,y,z,w,h,col,tex='white',power=1){
    const L=z+w/2,R=z-w/2,B=y-h/2,A=y+h/2
    this.quad([x,B,L],[x,B,R],[x,A,R],[x,A,L],col,tex,power)
  }
  lid(x,y,z,w,d,col,tex='white',power=1){
    const L=x-w/2,R=x+w/2,B=z+d/2,A=z-d/2
    this.quad([L,y,B],[R,y,B],[R,y,A],[L,y,A],col,tex,power)
  }
  box(x,y,z,w,h,d,col,back=true){
    this.face(x,y,z+d/2,w,h,col)
    this.side(x-w/2,y,z,-d,h,col)
    this.side(x+w/2,y,z,d,h,col)
    this.lid(x,y+h/2,z,w,d,col)
    if(y>h/2+.15)this.lid(x,y-h/2,z,w,-d,col,'white',.72)
    if(back)this.face(x,y,z-d/2,-w,h,col)
  }
  tube(start,end,r,col,n=6,taper=r,power=1){
    const a=new T.Vector3(...start),b=new T.Vector3(...end)
    const dir=b.clone().sub(a).normalize()
    const u=new T.Vector3(Math.abs(dir.x)>.95?0:1,0,Math.abs(dir.x)>.95?1:0).cross(dir).normalize()
    const v=dir.clone().cross(u)
    let l,rgt
    for(let i=0;i<=n;i++){
      const t=2*Math.PI*i/n
      const q=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t))
      const la=a.clone().addScaledVector(q,r).toArray(),rb=b.clone().addScaledVector(q,taper).toArray()
      if(i) this.quad(l,la,rb,rgt,col,'white',power)
      l=la;rgt=rb
    }
  }
  // Baked Blender bevels and curved surfaces. Keep each prop within its
  // nearest storefront's draw so small fittings can be distance culled.
  fixture(id,x,y,z,size=1){
    const data=streetProps[id],s=size*.0001
    for(let i=0;i<data.length;i+=13){
      const v=j=>[x+data[i+j]*s,y+data[i+j+1]*s,z+data[i+j+2]*s]
      this.quad(v(1),v(4),v(7),v(10),data[i])
    }
  }
  flush(parent,mat,details=false){
    if(!this.positions.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2))
    geo.setIndex(this.indices)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    const mesh=new T.Mesh(geo,mat)
    mesh.name=details?'Street furnishings':'Architecture'
    mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
}

// Multiple independently rotated and tilted blossom sprays. The many tiny
// individual petals are baked into a cutout atlas rather than solid crowns.
function foliageMap(r){
  const c=document.createElement('canvas')
  c.width=1536;c.height=768
  const ctx=c.getContext('2d')
  ctx.scale(1.5,1.5)
  const circle=(x,y,d,color)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,d,0,2*Math.PI);ctx.fill()
  }
  function limb(x,y,angle,depth,len){
    const a=x+Math.cos(angle)*len,b=y+Math.sin(angle)*len
    ctx.strokeStyle='#422c2c';ctx.lineWidth=depth*.946
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()
    if(depth>1)for(let i=-1;i<=1;i++)limb(a,b,angle+.83*i+(r()-.5)*1.3,depth-1,len*(.34+r()*.57))
    const radius=19+r()*38
    const shade=r()<.42
    for(let j=0;j<(depth===1?59:26);j++){
      const t=r()*6.28,m=r()**.65*radius,p=a+m*Math.cos(t),q=b+m*Math.sin(t)
      const pink=(shade?['#bdadb3','#dec7cb','#dfc9cf','#ffe6de','#ac888d']:['#fff4f3','#ecd6df','#f8e3ed','#fffdfb','#f8d1d5'])[Math.floor(r()*5)]
      const k=1.228+r()*2.157
      circle(p,q,k,pink)
      circle(p+k,q-k,k*.68,pink);circle(p-1.2,q-k,k*.803,pink)
      circle(p+1,q-1,1,shade?'#a85856':'#ffd6aa')
    }
  }
  for(let a=0;a<6.28;a+=1.244)limb(256,256,a,4,39+r()*31)
  // Fade leaf density into an irregular perimeter. Even the largest
  // sprays must end before the UV edges at the coarsest mip levels.
  ctx.globalCompositeOperation='destination-in'
  const edge=ctx.createRadialGradient(256,256,133,256,256,246)
  edge.addColorStop(0,'#fff');edge.addColorStop(.61,'#ffffffec');edge.addColorStop(1,'#ffffff00')
  ctx.fillStyle=edge;ctx.fillRect(0,0,512,512)
  ctx.globalCompositeOperation='source-over'
  ctx.translate(512,0)
  ctx.beginPath();ctx.rect(0,0,512,512);ctx.clip()
  // Broadleaf twigs for hedges and spring zelkova crowns. Each cluster has
  // a branching rachis, opposite leaves and tiny serrated points of light.
  const branch=(x,y,theta,len,depth)=>{
    const tx=x+Math.cos(theta)*len,ty=y+Math.sin(theta)*len
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty)
    ctx.strokeStyle=depth>1?'#4d4a3a':'#76714b';ctx.lineWidth=depth*1.25;ctx.stroke()
    if(depth>1){
      for(let j=-1;j<2;j++){
        branch(tx,ty,theta+j*.87+r()*.813-.439,len*(.59+r()*.393),depth-1)
      }
    }else{
      for(let j=0;j<29;j++){
        const m=r()*.812+.126
        const q=theta+(j%2?1:-1)*(.557+r()*1.18)
        const s=r()*19,f=5+r()*13
        const u=x+(tx-x)*m+Math.cos(q)*s,v=y+(ty-y)*m+Math.sin(q)*s
        ctx.save();ctx.translate(u,v);ctx.rotate(q)
        ctx.beginPath();ctx.moveTo(0,0)
        ctx.quadraticCurveTo(f*.31,-f*.441,f,0);ctx.quadraticCurveTo(f*.402,f*.319,0,0)
        ctx.fillStyle=['#adc299','#e9f2bb','#718664','#c9e7bd','#ecf5cc','#eef3a9','#def1cb'][Math.floor(r()*7)]
        ctx.fill();ctx.restore()
      }
    }
  }
  for(let j=0;j<9;j++)branch(256,256,j*.692+r()*.272,57+r()*24,4)
  ctx.globalCompositeOperation='destination-in'
  const fade=ctx.createRadialGradient(256,256,158,256,256,243)
  fade.addColorStop(0,'white');fade.addColorStop(.58,'#ffffffdf');fade.addColorStop(1,'#ffffff00')
  ctx.fillStyle=fade;ctx.fillRect(0,0,512,512)
  const tex=new T.CanvasTexture(c);tex.anisotropy=4
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

export function createCity(scene){
  let seed=3916758
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const int=n=>Math.floor(rand()*n),pick=a=>a[int(a.length)]
  const {uv,tex}=atlas(rand)
  const office=curtainGlass(tex)
  const stone=new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.78,metalness:.08})
  const pane=new T.MeshStandardMaterial({color:0x809cad,metalness:.12,roughness:.085,transparent:true,opacity:.16,depthWrite:false})
  const lamps=new T.MeshBasicMaterial({map:tex,vertexColors:true})
  const glow=new T.MeshBasicMaterial({map:tex,vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide})
  // Interpolate warm transmitted light through the canopy. A diffuse
  // component receives actual cast shadows from the roofs and branches.
  const transmit=uniform(.32)
  const flowers=new T.MeshStandardNodeMaterial({map:foliageMap(rand),vertexColors:true,side:T.DoubleSide,alphaTest:.455,roughness:.965})
  flowers.emissiveNode=diffuseColor.rgb.mul(transmit)
  // Fade sprays near grazing angles before mip filtering makes them
  // appear as solid, thin slivers between branches.
  flowers.opacityNode=texture(flowers.map).a.mul(smoothstep(.18,.535,normalView.dot(positionViewDirection).abs()))
  // Lock plot layout independently of procedural texture revisions.
  seed=1497861770
  const all=new T.Group()
  all.name='Tokyo city blocks'
  scene.add(all)
  const lights=[],chunks=[],adverts=[],signs=[]
  const white=0xffffff,iron=0x283138,steel=0x70777a,black=0x13151d,red=0xab2720
  const shadeLeaves=[0x829d53,0x74923e,0x89a24e,0x82a856,0x608242,0xb6c462,0x73924c]
  let a,e,p,f,g,haze,group,illumination,glass,fixtures,detailSections
  const nearby=[]
  const kit=x=>{
    const id=Math.floor((x+12)/24)
    if(!fixtures.has(id))fixtures.set(id,new Batch(uv))
    return fixtures.get(id)
  }
  function openGroup(x,z,angle,name){
    illumination=[];g=new Batch(uv);glass=new Batch(uv);fixtures=new Map();detailSections=[]
    a=new Batch(uv);e=new Batch(uv);p=new Batch(uv);haze=new Batch(uv);f=new Batch({white:[.001,.001,.499,.999],leaf:[.501,.001,.999,.999]})
    group=new T.Group();group.position.set(x,0,z);group.rotation.y=angle;group.name=name
    all.add(group)
  }
  function lightBounce(batch){
    // Bake muted fill into the geometric details. The dynamically lit
    // nearest few storefronts get additional specular response at runtime.
    const pos=batch.positions,colors=batch.colors
    const residential=group.name==='sakura'
    for(let i=0;i<pos.length;i+=3){
      const x=pos[i],y=pos[i+1],z=pos[i+2]
      const ao=(y<.21&&z<-.83?.59:1)*(y<.17&&z<-.18?.71:1)
      const base=ao*(residential?1.44:.989)
      let r=base,g=base,b=base
      if(y<13.5&&z>-6)for(const lamp of illumination){
        const dx=x-lamp.x
        if(dx>7||dx< -7)continue
        const dy=y-lamp.y,dz=z-lamp.z
        const falloff=lamp.strength/(1.6+dx*dx+dy*dy+dz*dz)
        r+=falloff*lamp.color.r*ao
        g+=falloff*lamp.color.g*ao
        b+=falloff*lamp.color.b*ao
      }
      colors[i]*=r;colors[i+1]*=g;colors[i+2]*=b
    }
  }
  function closeGroup(half){
    for(const details of fixtures.values()){
      lightBounce(details)
      const mesh=details.flush(group,stone,true)
      if(!mesh)continue
      mesh.name='Blender fittings'
      const sphere=mesh.geometry.boundingSphere
      const pos=group.localToWorld(sphere.center.clone())
      nearby.push({mesh,pos,radius:sphere.radius+41})
    }
    const facade=g.flush(group,office.mat)
    if(facade)facade.name='Curtain wall glazing'
    const glazing=glass.flush(group,pane)
    if(glazing)glazing.name='Shopfront glazing'
    lightBounce(a)
    a.flush(group,stone)
    e.flush(group,lamps)
    detailSections.push(p)
    for(const subset of detailSections){
      lightBounce(subset)
      const mesh=subset.flush(group,stone,true)
      if(!mesh)continue
      const sphere=mesh.geometry.boundingSphere
      const pos=group.localToWorld(sphere.center.clone())
      nearby.push({mesh,pos,radius:sphere.radius+52})
    }
    const leaves=f.flush(group,flowers)
    const veil=haze.flush(group,glow)
    chunks.push({group,half,leaves,veil})
  }
  function addLight(x,y,z,color){
    const pos=group.localToWorld(new T.Vector3(x,y,z))
    lights.push({x:pos.x,y,z:pos.z,color})
    illumination.push({x,y,z,color:new T.Color(color),strength:12})
  }
  function plate(x,y,z,w,h,id,intensity=1.3){
    a.box(x,y,z-.11,w+.11,h+.1,.21,iron,false)
    e.face(x,y,z,w,h,white,id,intensity)
  }
  function wrapDisplay(x,y,z,w,h,id,power){
    const [u,v,U,V]=uv[id],n=16
    const point=(t,k,off=0)=>[x+(t-.5)*w,y+k*h,z+.662*Math.sin(Math.PI*t)+off]
    for(let i=0;i<n;i++){
      const l=i/n,r=(i+1)/n
      uv.band=[u+(U-u)*l,v,u+(U-u)*r,V]
      e.quad(point(l,-.5),point(r,-.5),point(r,.5),point(l,.5),white,'band',power)
      for(const side of [-1,1]){
        a.quad(point(l,.5*side,-.78),point(r,.5*side,-.78),point(r,.5*side,.01),point(l,.5*side,.01),iron)
        p.tube(point(l,.505*side),point(r,.505*side),.054,steel,4)
      }
    }
    for(let j of [-1,1])a.side(x+w*.5*j,y,z-.218,.493*j,h,iron)
    a.box(x,y,z-.286,w+.131,h+.106,.491,iron)
  }
  function blade(x,y,z,w,h,id,intensity){
    p.box(x,y-h*.42,z-.22,.09,.09,w+.68,steel)
    p.box(x,y+h*.42,z-.22,.09,.09,w+.68,steel)
    a.box(x,y,z,.23,h+.075,w+.07,iron)
    for(const side of [-1,1])e.side(x+.119*side,y,z,w*side,h,white,id,intensity)
    e.face(x,y,z+w*.5+.039,.14,h-.025,0xf8f5ef,'white',.38)
    if(y<12)illumination.push({x,y,z,color:new T.Color(litColor(Number(id.slice(1)))),strength:5})
  }
  function lantern(x,y,z,scale){
    const s=scale
    p.tube([x,y+s*.32,z],[x,y+.8,z],.012,iron,4)
    p.tube([x,y-s*.37,z],[x,y+s*.37,z],s*.103,black)
    for(let side of [-1,1]){
      e.tube([x,y,z],[x,y+side*.23*s,z],s*.205,0xff582a,8,.19*s,2.25)
      e.tube([x,y+side*.23*s,z],[x,y+side*.314*s,z],s*.19,0xff7a3c,8,.098*s,1.63)
      p.tube([x,y+side*.29*s,z],[x,y+side*.3*s,z],s*.135,black,6,.13*s)
    }
    e.face(x,y,z+.206*s,.181*s,.429*s,white,'lantern',1.77)
    haze.face(x,y,z+.22*s,1.96*s,1.7*s,0xff4615,'flare',.32)
    illumination.push({x,y,z,color:new T.Color(0xff4516),strength:3.25})
  }
  function pavement(length,depth,residential){
    const top=.132
    a.box(0,.02,-depth/2-.12,length,.214,depth+.24,0x67665f,false)
    const n=Math.ceil(length/5.5),size=length/n
    for(let i=0;i<n;i++){
      const x=-length/2+size*(i+.5)
      a.lid(x,top,-depth*.5,size,depth,residential?0xa39b91:0x797778,'paving')
      p.box(x,.079,-.081,size-.012,.13,.164,0x958f84,false)
      p.box(x-size/2+.025,.078,-.1,.025,.130,.18,iron)
      if(!residential&&i%2===0){
        p.lid(x,.135,-.46,.74,.4,0x313738)
        for(let j=-6;j<=6;j++)p.lid(x+j*.05,.137,-.46,.017,.36,0x737578)
      }
    }
    if(!residential){
      p.lid(0,.152,-.96,length,.31,0x9a7633)
      for(let i=-1;i<=1;i++)p.lid(0,.153,-.96+i*.097,length,.026,0xc39f59)
    }
  }
  function shopSpace(x,z,w,id,shop,warm,light){
    const counter=warm&&shop!==10
    const inside=warm?0xa2734a:0xd3d9d6,edge=warm?0x56331f:0x697887
    const size=w-.28
    // The interior has 2.3 m of real depth up to the shelves in the back.
    // Side reveals and layered fixtures show parallax from oblique viewpoints.
    e.face(x,1.664,z-2.127,size,2.981,white,'s'+shop,light*1.66)
    a.lid(x,.183,z-.957,size,2.39,inside,'paving')
    a.lid(x,3.108,z-.957,size,-2.39,edge)
    for(const side of [-1,1]){
      const wall=x+side*size*.5
      a.box(wall,1.68,z-.99,.133,2.938,2.355,edge)
      e.side(wall-side*.071,1.62,z-1.021,-2.21*side,2.71,inside,'tiles',.43)
      e.side(wall-side*.085,1.777,z-.598,-.542*side,.906,white,'poster'+(id%6),.89)
      const bar=x+side*size*.267
      e.lid(bar,3.05,z-1.031,size*.35,-.173,warm?0xffe4ac:0xcffaff,'white',3.7)
    }
    const b=kit(x)
    if(counter){
      const cx=x-size*.133,cz=z-1.203,span=size*.651
      a.box(cx,.719,cz,span,1.064,.57,0x53331f)
      p.box(cx,1.265,cz,span+.16,.091,.724,0xb57845)
      e.face(cx,1.209,cz+.303,span-.059,.024,0xffbd68,'white',1.8)
      for(let i=0;i<Math.floor(span/.77);i++){
        const u=cx-span/2+.413+i*.77
        if(i%2===0)b.fixture('stool',u,.19,z-.459,.987)
        b.tube([u,1.31,cz],[u,1.421,cz],.058,0xfff4e8,7,.114)
        b.lid(u,1.423,cz,.138,.148,black)
        b.tube([u+.227,1.309,cz-.174],[u+.227,1.493,cz-.174],.054,0x3c241b)
        b.tube([u+.227,1.491,cz-.174],[u+.227,1.569,cz-.174],.027,red)
      }
      for(let i=0;i<3;i++){
        const u=cx+(i-1)*span*.327
        p.tube([u,2.396,cz],[u,3.12,cz],.014,black,4)
        p.tube([u,2.304,cz],[u,2.49,cz],.196,0x6f4832,8,.045)
        e.tube([u,2.248,cz],[u,2.309,cz],.103,0xffce7d,8,.153,3.7)
      }
    }else if(shop!==8){
      for(const side of [-1,1]){
        const ux=x+size*.305*side
        const span=size*.275
        a.box(ux,1.148,z-1.068,span,1.858,.672,edge)
        e.face(ux,1.216,z-.725,span-.142,1.551,white,'s'+shop,light*1.65)
        for(let k=0;k<3;k++){
          p.box(ux,.441+k*.751,z-.706,span,.055,.144,edge)
          e.face(ux,.465+k*.751,z-.626,span-.057,.033,0xc9faff,'white',2.32)
        }
        p.box(ux,2.021,z-.701,span+.018,.232,.176,edge)
        e.face(ux,2.038,z-.605,span-.03,.196,white,'h'+id,1.15)
      }
    }
    glass.face(x,1.604,z+.204,size,2.789,white)
    p.box(x,2.431,z+.232,size,.064,.123,edge)
    p.box(x,.386,z+.232,size,.111,.124,edge)
    e.face(x,2.46,z+.301,size,.012,0xb3d6e3,'white',.46)
    illumination.push({x,y:2.32,z:z-.71,color:new T.Color(warm?0xffcd8c:0xb9ebff),strength:21})
  }
  function noren(x,y,z,w,i){
    // Individual pleats and overlapping hems cut from the printed fabric.
    const [u,v,U,V]=uv['noren'+i]
    for(let k=0;k<15;k++){
      const t=k/15,n=(k+1)/15,h=Math.floor(k/3)
      const l=x+w*(t-.5)+(k%3===0?.013:0),r=x+w*(n-.5)-(k%3===2?.013:0)
      const b=y-.88+.053*Math.sin(h*12.3+i)
      const offset=q=>z+.043*Math.sin(q*2.13+i)+.023*Math.cos(h)
      uv.fold=[u+(U-u)*t,v,u+(U-u)*n,V]
      e.quad([l,b,offset(k)],[r,b,offset(k+1)],[r,y,z],[l,y,z],white,'fold',.72+.166*Math.cos(2.13*k+i))
    }
  }
  function commercial(x,w,d,kind,index,corner){
    const big=kind==='shibuya'
    const variation=rand()
    const location=group.localToWorld(new T.Vector3(x,0,0))
    const round=big&&corner&&((group.position.x===95&&location.z<0&&location.z>-60)||(group.position.x===113&&location.z>93&&location.z<145))
    const high=big&&corner&&group.position.x===113&&location.z<0&&location.z>-39
    const style=round?5:high?3:big?pick([1,2,2,3,4]):pick([0,1,2,3,4])
    const stories=high?11:style===5?6+int(2):style===2?(big?9:5)+int(7):(big?4:2)+int(big?6:5)
    const height=4.4+stories*3.22,depth=big?18:12
    const z=-d-(corner?.46:.17+variation*.93)
    const trim=pick([0xb4b3ae,iron,0x595958,0x344750])
    const retail=(distance=0,door=false)=>{
      const mark=location.clone().add(new T.Vector3(distance*Math.cos(group.rotation.y),0,-distance*Math.sin(group.rotation.y)))
      const recent=signs.filter(q=>q.place.distanceToSquared(mark)<713).map(q=>q.id)
      const pool=big&&door?[24,25,26,27,28,29,2,3,7,8,10,11,18]:Array.from({length:big?30:24},(_,i)=>i)
      const options=pool.filter(n=>!recent.includes(n))
      const id=pick(options.length?options:pool)
      signs.push({id,place:mark})
      return id
    }
    const id=retail(0,true)
    const orientation=index===0?-1:1
    upperStories({a,p,e,g,uv,x,z,depth,w:w-.084,height,stories,style,side:orientation,id,big,rand})
    if(style===1||style===4){
      const sx=x-w*.5+.14
      p.tube([sx,.12,z+.32],[sx,height,z+.32],.073,0x535153)
      for(let k=2;k<height;k+=3.2)p.box(sx,k,z+.32,.205,.067,.225,steel)
      if(index%2){
        const tx=x+w*.269
        kit(tx).fixture('ac',tx,4.92,z+.642)
        p.box(tx,4.5,z+.384,1.12,.086,.806,steel)
        p.tube([tx-.523,4.79,z+.587],[tx-.523,6.36,z+.551],.041,0xc3bfb2)
      }
    }
    if(corner&&big&&Math.abs(group.position.x)>89){
      const col=orientation,edge=x+col*(w/2+.025)
      for(let j=0;j<3;j++){
        const zz=z-5.1-4.9*j
        e.side(edge,1.689,zz,col*4.826,2.816,white,'s'+((id+j*7)%12),.981)
        for(let q=-2;q<=2;q++)p.box(edge,1.746,zz+q*1.141,.138,3.247,.067,steel)
        a.box(edge,3.502,zz,.164,1.084,4.92,iron)
        e.side(edge+.094*col,3.519,zz,col*4.85,.966,white,'h'+((id+7*j+11)%30),1.29)
        p.box(edge,2.829,zz,1.188,.119,4.913,steel)
        if(j===0&&!round)blade(x+col*(w*.5-.342),9.877,z+.97,1.22,8.41,'v'+retail(),1.41)
      }
      if(!round)for(let j=0;j<4;j++){
        a.box(edge,4.424+j*2.723,z-4.05,.627,.117,7.416,steel)
      }
    }
    const shopCount=big?Math.max(2,Math.round(w/7)):w>10.2?2:1
    const sw=w/shopCount
    for(let i=0;i<shopCount;i++){
      const sx=x+(i-(shopCount-1)/2)*sw,sid=i?retail(sx-x,true):id
      const market=index%6===2&&!i
      const closed=rand()<.128&&!corner&&!market
      const warm=!market&&[0,1,4,5,8,9,10,12,14,16,19,20,22,23].includes(sid)
      const style=int(4)*3+(warm?int(2):2)
      const shop=market?2:[0,1,2,6,4,3,7,5,1,4,9,7,0,8,3,6,9,8,5,3,0,8,1,10,8,6,7,11,7,2][sid]
      const cl=litColor(sid)
      const color=shop===2?0x24a2ff:shop===6?0xff1748:warm?style%2?0xff5026:0xffa45d:cl
      if(closed){
        a.box(sx,1.64,z-.929,sw-.1,3.15,2.119,black,false)
        a.face(sx,1.58,z+.153,sw-.29,2.83,0x838991,'shutter')
      }else shopSpace(sx,z,sw,sid,shop,warm,(warm?.62:.72)+rand()*.78)
      a.box(sx,.164,z+.22,sw-.2,.115,.49,0x53535a,false)
      for(let j=0;j<4;j++)if(!closed||j===0){
        const fx=sx-sw*.5+.08+j*(sw-.16)/4
        p.box(fx,1.71,z+.232,j===0?.18:.056,3.15,.207,j===0?trim:iron,false)
      }
      if(!closed){
        p.box(sx-.154,1.31,z+.315,.035,.72,.106,steel)
        p.box(sx+.126,1.31,z+.315,.035,.72,.106,steel)
        for(let j of [-1,1]){
          p.box(sx+j*.139,1.318,z+.285,.031,.053,.073,steel)
          const px=sx+sw*.356*j
          if(warm||style%2){
            const id=warm?(style+(j+1)*.5)%4:style%2+4
            e.face(px,1.528+j*.134,z+.251,.483,.713,white,'poster'+id,.72)
          }
        }
      }else{
        p.box(sx+sw*.39,1.281,z+.224,.273,.441,.178,steel)
        e.face(sx+sw*.39,1.315,z+.328,.199,.168,0x9cdacd,'white',.41)
        a.face(sx-sw*.293,1.862,z+.18,.45,.664,white,'poster'+(sid%6))
      }
      if(warm&&!closed&&rand()<.73){
        const c=pick([0x8c2721,0xb63224,0x174348,0x322c35])
        a.quad([sx-sw*.48,2.83,z+1.16],[sx+sw*.48,2.83,z+1.16],[sx+sw*.48,3.27,z+.12],[sx-sw*.48,3.27,z+.12],c)
        a.box(sx,2.78,z+1.138,sw*.961,.19,.068,c)
        const count=2+int(4)
        for(let j=0;j<count;j++)lantern(sx-.37*sw+j*.5,2.29,z+1.04,.79)
        p.box(sx-sw*.377,1.5,z+.48,.37,2.85,.46,0x422b20)
        for(let j=0;j<5;j++)p.box(sx-sw*.377+(j-2)*.07,1.5,z+.729,.034,2.78,.04,0x714830)
      }else{
        a.box(sx,3.023,z+.494,sw-.16,.142,.92,trim)
        e.lid(sx,2.948,z+.818,sw-.62,-.074,0xfffbe9,'white',2.7)
      }
      if(!closed&&warm&&sid!==23){
        const width=Math.min(sw*.526,3.25)
        p.box(sx,2.768,z+.631,width+.205,.039,.038,0x957353)
        const fabric=sid===19||sid===22?3:shop===1?0:shop===4||shop===9?2:1
        noren(sx,2.768,z+.632,width,fabric)
        for(let j=0;j<2;j++)p.box(sx+width*(j-.5),2.768,z+.366,.037,.04,.547,iron)
      }else if(!closed&&(shop===2||shop===6)){
        for(let j of [-1,1]){
          const px=sx+j*sw*.448
          p.box(px,1.50,z+.412,.215,2.72,.366,black)
          for(let k=0;k<13;k++)e.face(px, .26+k*.208,z+.601,.136,.173,color,'white',k%2?4.8:1.62)
          haze.face(px,1.55,z+.63,2.57,4.08,color,'flare',.43)
        }
      }
      if(sid%3===1&&!closed){
        const cx=sx-sw*.479
        p.box(cx,1.615,z+.394,.297,2.917,.387,0x303942)
        for(let k=0;k<4;k++){
          const u=cx+.051
          p.tube([u,.311+k*.572,z+.642],[u,.374+k*.572,z+.642],.067,steel,5)
        }
        p.tube([cx+.051,.156,z+.643],[cx+.051,3.367,z+.643],.046,0x95989c)
        p.box(cx,1.372,z+.706,.287,.556,.217,0xc5c2b8)
        e.face(cx,1.467,z+.819,.16,.083,0x5a848f,'white',.56)
      }
      const fasciaHeight=closed?.807:1.026+(style%3)*.246
      const fasciaZ=.54+(style%4)*.124
      const narrow=!market&&(sid%7===3||sid===19)
      const posterWidth=narrow?sw*.758:sw-.27
      const posterX=narrow?sx-.066*sw:sx
      if(narrow){
        a.box(sx,3.763,z+.251,sw-.068,1.392,.418,trim)
        for(let j=0;j<7;j++)p.face(sx,3.194+j*.184,z+.482,sw-.181,.053,iron)
        plate(sx+sw*.409,3.748,z+.682,sw*.119,1.097,'poster'+sid%6,1.396)
      }
      plate(posterX,3.134+.5*fasciaHeight,z+fasciaZ,posterWidth,fasciaHeight,market?'market':'h'+sid,.88+rand()*1.29)
      if(!closed&&(sid%4===0||sid===19)){
        for(let k=-1;k<=1;k++){
          const led=posterX+posterWidth*k*.316,y=3.231+fasciaHeight
          p.tube([led,y,z+.212],[led,y+.187,z+fasciaZ+.322],.026,iron,5)
          p.tube([led,y+.014,z+fasciaZ+.322],[led,y+.192,z+fasciaZ+.322],.123,iron,7,.063)
          e.lid(led,y+.011,z+fasciaZ+.322,.137,-.132,0xffe4ba,'white',3.24)
        }
      }
      for(let j of [-1,1])p.box(sx+j*sw*.33,3.551,z+fasciaZ*.48,.083,.106,fasciaZ,steel)
      addLight(sx,3.13,z+1.43,color)
      haze.face(sx,3.52,z+fasciaZ+.05,sw*1.65,4.198,color,'flare',.158)
      // Uneven pools of bounce light on stone below each sign
      const tint=new T.Color(color).lerp(new T.Color(warm?0xffd8a9:0xb3d3dc),.57)
      illumination.push({x:sx,y:1.87,z:z+1.17,color:tint,strength:7})
      if(rand()<.32){
        const px=sx+sw*.36
        const vend=rand()
        if(vend<.324||sid===19){
          // Drink crates and a small menu outside narrow food stalls.
          for(let k=0;k<3;k++){
            const u=px-.085*k,q=.321+k*.332
            p.box(u,q,z+.73,.686,.31,.435,k===1?0xe8c76a:0x9f3722)
            p.box(u,q+.139,z+.73,.707,.051,.454,0xb95c36)
            e.face(u,q+.026,z+.953,.421,.114,white,'h'+(warm?23:16),.66)
            for(let j of [-1,1])p.face(u+j*.266,q+.043,z+.954,.062,.056,iron)
          }
          for(let k=0;k<4;k++){
            const u=px-.381+k*.146
            p.tube([u,1.114,z+.771],[u,1.297,z+.771],.059,0x20452e,5,.037)
            p.tube([u,1.281,z+.771],[u,1.383,z+.771],.022,0x243625,5)
          }
          planter(px-.576,z+1.342,.775)
          plate(px-.036,1.994,z+.529,.621,1.044,warm?'menu':'poster'+sid%6,1.123)
        }else{
          const tint=vend>.68?0xbd1c22:[0x1e519f,0x139175,0xa7b4ac][sid%3]
          kit(px).fixture('vendor',px,.139,z+.77)
          a.box(px,1.031,z+.769,1.113,1.77,.78,tint)
          e.face(px,1.067,z+1.185,1.068,1.752,tint,'machine',1.16)
          e.face(px,1.378,z+1.187,1.025,.841,white,'drinks',1.47)
          e.face(px+.267,.768,z+1.21,.146,.056,0x46faac,'white',1.55)
          for(let side of [-1,1])e.side(px+.571*side,1.067,z+.769,.728*side,1.713,tint,'vendSide',.98)
          haze.face(px,1.385,z+1.21,2.056,1.98,0xfff6d4,'flare',.191)
          illumination.push({x:px,y:1.2,z:z+1.4,color:new T.Color(0xffe6c4),strength:6})
        }
      }else if(rand()<.59){
        const px=sx+sw*.23
        a.box(px,.83,-.642,.677,1.351,.38,iron)
        const board=warm?(style%2?'menu':'poster'+style%4):'poster'+(4+style%2)
        e.face(px,.851,-.444,.623,1.203,white,board,1.09)
        for(let j of [-1,1])e.side(px+j*.343,.85,-.642,.32*j,1.19,white,board,.9)
      }
      if(!closed&&warm&&(sid%3===1||sid===4)){
        const cx=sx-sw*.307
        p.box(cx,.758,z+1.356,.583,1.142,.14,0x583c29)
        e.face(cx,.782,z+1.432,.537,.998,white,'menu',.872)
        for(const side of [-1,1]){
          p.tube([cx+.227*side,.14,z+.92],[cx+.227*side,1.289,z+1.335],.039,0x7d5735,4)
        }
        if(sid%2)planter(cx-.672,z+1.139,.575)
      }else if(!closed&&sid%2===1){
        const px=sx-sw*.422
        a.box(px,1.493,z+.573,.642,2.65,.535,trim)
        for(let k=0;k<5;k++){
          const u=.583+.454*k
          e.face(px,u,z+.852,.566,.39,white,'h'+((sid+k*7)%30),.976)
          e.side(px+.326,u,z+.57,.454,.39,white,'h'+((sid+k*7)%30),.82)
          e.side(px-.326,u,z+.57,-.454,.39,white,'h'+((sid+k*7)%30),.82)
        }
      }
    }
    const side=style===5?-orientation:rand()>.5?1:-1
    if(high){
      // A stacked pair of wide LED screens, framed by two service gantries.
      const adW=Math.min(w-.931,14.55),h=adW*.641
      for(let j=0;j<2;j++){
        const base=4.641+(h+.486)*j
        plate(x,base+h*.5,z+.658,adW,h,j?'ad2':'ad4',1.374)
        adverts.push({id:j?2:4,pos:location})
        p.box(x,base+h+.172,z+.636,adW+.013,.146,.938,iron)
        for(let k=-4;k<=4;k++){
          const q=x+adW*k*.111
          p.box(q,base+h+.192,z+.497,.072,.078,1.367,steel)
          p.box(q,base+h+.187,z+1.19,.491,.138,.193,iron)
        }
      }
    }else if(style===5){
      const radius=Math.min((w-.084)*.25,3.71)
      const span=w-radius-.47,sx=x-radius*orientation*.5
      plate(sx,5.91,z+.57,span,2.48,'deal',1.43)
      for(let j=-2;j<=2;j++){
        const tx=sx+span*j*.201
        p.box(tx,7.34,z+.696,.041,.07,.638,0x35383b)
        p.box(tx,7.268,z+.972,.239,.115,.174,0x34383c)
      }
      // Follow the sweep around the corner with red enamel and inset print.
      const [u,v,U,V]=uv[id===18?'h28':'h18']
      const pt=(f,y,d)=>[sx+orientation*(w-radius-.084)*.5+orientation*(radius+d)*Math.sin(f*1.571),y,z-radius+(radius+d)*Math.cos(f*1.571)]
      for(let k=0;k<12;k++){
        const j=orientation>0?k/12:1-k/12,n=j+orientation/12
        uv.wrap=[u+(U-u)*k/12,v,u+(U-u)*(k+1)/12,V]
        for(let y of [4.65,7.13])a.quad(pt(j,y,.459),pt(n,y,.459),pt(n,y+.147,.459),pt(j,y+.147,.459),0xc52014)
        e.quad(pt(j,4.796,.448),pt(n,4.796,.448),pt(n,7.13,.448),pt(j,7.13,.448),white,'wrap',1.23)
        a.quad(pt(j,4.65,.459),pt(n,4.65,.459),pt(n,4.65,-.066),pt(j,4.65,-.066),0x696d70)
      }
    }else if((big&&style!==2&&rand()<.749)||rand()<.31){
      const adW=Math.min(w*.79,12)
      const h=Math.min(adW*.653,8)
      const pos=group.localToWorld(new T.Vector3(x,0,z))
      // Avoid repeating the same campaign around a crossing or on directly
      // neighboring buildings. Prefer the least recently seen nearby panel.
      const distances=new Float32Array(6).fill(48)
      for(const previous of adverts){
        const d=pos.distanceTo(previous.pos)
        if(d<distances[previous.id])distances[previous.id]=d
      }
      let advert=int(6)
      for(let k=0;k<6;k++)if(distances[k]>distances[advert])advert=k
      adverts.push({id:advert,pos})
      const curved=big&&(index%2===0||corner)
      if(curved){
        const span=Math.min(w-.691,16.61)
        wrapDisplay(x,4.77+.302*span+(index%3)*.441,z+.711,span,.604*span,'ad'+advert,1.28)
      }else plate(x,4.67+.5*h+(big?(index%3)*1.24:int(3)*3.19),z+.61,adW,h,'ad'+advert,1.23)
    }else if(rand()<.51)plate(x,5.97,z+.58,w*.71,1.82,'h'+int(24),.88)
    const xx=x+side*(w*.5-.32)
    if(rand()<.85||kind==='shinjuku'){
      let h=3.5+rand()*2.6
      const bottom=3.74+rand()*1.69
      blade(xx,bottom+h*.5,z+1.34,h*.222,h,'v'+retail(),1.45+rand()*.87)
      let top=bottom+h+.21
      if(rand()<.72){
        let num=Math.min(2+int(4),Math.floor((height-top)/1.55))
        for(let k=0;k<num;k++){
          blade(xx,top+.73,z+1.34,1.24,1.38,'h'+retail(),1.18)
          top+=1.53
        }
      }
    }
    if(style!==5&&(rand()<.64||big)){
      const h=4.61+rand()*5.43
      plate(x-side*(w*.5-.8),5.12+h*.5,z+.824,1.19,h,'v'+retail(),1.47)
    }
    if(index%2===1){
      const sx=x-w/2+.57
      p.tube([sx,.14,-.31],[sx,5.32,-.31],.074,iron,8,.048)
      p.box(sx,5.07,-.31,1.42,.078,.09,iron)
      for(let j of [-1,1]){
        const px=sx+j*.541
        p.box(px,5.36,-.31,.354,.093,.355,iron)
        e.tube([px,5.14,-.31],[px,5.32,-.31],.124,0xffebbe,6,.174,3.2)
        p.box(px,5.431,-.31,.198,.073,.182,iron)
        haze.face(px,5.226,-.126,2.105,2.105,0xffe9bf,'flare',.69)
        haze.side(px+.183,5.226,-.31,1.94,1.94,0xffe9bf,'flare',.59)
        haze.side(px-.183,5.226,-.31,1.94,1.94,0xffe9bf,'flare',.59)
      }
    }
    if(big||rand()<.49){
      const sx=x-.31,z0=-.243
      p.tube([sx-w*.32,.852,z0],[sx+w*.32,.852,z0],.036,0x547268)
      p.tube([sx-w*.32,.47,z0],[sx+w*.32,.47,z0],.023,0x547268)
      for(let i=0;i<5;i++){
        const px=sx+(i-2)*w*.16
        p.tube([px,.13,z0],[px,.893,z0],.036,0x547268)
      }
    }
  }
  function planter(x,z,scale){
    const s=scale
    p.box(x,.137+.145*s,z,1.296*s,.29*s,.443*s,0x6a4c3e)
    p.lid(x,.14+.29*s,z,1.159*s,.373*s,0x2b241c)
    for(let k=0;k<9;k++){
      const y=.139+s*(.392+.163*Math.sin(k*5.19)**2)
      const u=x+(k-4)*.121*s,v=z+.089*Math.cos(3.18*k)*s
      const c=[0x587044,0x323f2f,0x455e41,0x476035][k%4]
      f.face(u,y,v,.69*s,.747*s,c,'leaf',1.95)
      f.side(u,y,v,.57*s,.75*s,c,'leaf',1.93)
      f.lid(u,y+.091,v,.65*s,.638*s,c,'leaf',2.31)
    }
  }
  function cone(x,z){
    p.box(x,.153,z,.335,.04,.335,0x29241d)
    p.tube([x,.174,z],[x,.857,z],.148,0xd03517,8,.025)
    for(let j=0;j<2;j++)p.tube([x,.381+j*.184,z],[x,.456+j*.184,z],.115-j*.033,0xffebcc,8,.102-j*.033)
  }
  function house(x,w,d,index){
    const timber=pick([0x463026,0x3d302a,0x513124,0x382b27])
    const stucco=pick([0xd4c9ae,0xbfb8ac,0xaca493,0xdbd5ce,0x967961])
    const z=-d-.89-rand()*.91
    const style=(index*3+Math.round(stucco/5))%5
    const y=5.296+rand()*.911+(style===3?1.137:style===1?-.283:0)
    const ridge=1.307+rand()*.74+(style===2?.428:0)
    const roof=pick([0x323238,0x383f43,0x42464c,0x4d4541])
    const lit=rand()<.56
    a.box(x,y*.5,z-3.98,w-.18,y,7.96,stucco)
    a.box(x,.38,z+.02,w-.147,.76,.27,0x77736b)
    // Sloped kawara roofs, heavy eaves and a raised ridge cap
    const l=x-w*.5,r=x+w*.5
    a.quad([l,y,z+.69],[r,y,z+.69],[r,y+ridge,z-4],[l,y+ridge,z-4],roof)
    a.quad([l,y+ridge,z-4],[r,y+ridge,z-4],[r,y,z-8.61],[l,y,z-8.61],roof)
    a.box(x,y-.07,z+.31,w,.211,1.05,timber)
    p.tube([l,y-.061,z+.819],[r,y-.061,z+.819],.076,0x393d3e,6)
    p.tube([r-.124,.145,z+.776],[r-.124,y-.072,z+.776],.065,0x535252,7)
    for(let h=.612;h<y;h+=1.63)p.box(r-.124,h,z+.652,.177,.056,.372,0x6a6159)
    for(let j=.244;j<w-.2;j+=.433){
      p.box(l+j,y-.204,z+.372,.093,.124,.698,timber)
      if(style!==3)p.box(l+j,2.609,z+.492,.093,.126,1.063,timber)
    }
    a.box(x,y+ridge,z-4,w+.18,.25,.23,roof)
    for(let side of [-1,1]){
      const xx=x+side*(w*.5-.09)
      a.quad([xx,y,z-4+side*4],[xx,y,z-4-side*4],[xx,y+ridge,z-4],[xx,y+ridge,z-4],stucco)
      p.tube([xx,y,z+.69],[xx,y+ridge,z-4],.114,roof,5)
    }
    for(let j=.076;j<w;j+=.268){
      p.tube([l+j,y,z+.69],[l+j,y+ridge,z-4],.069,roof,5)
      p.tube([l+j,y+.02,z+.65],[l+j,y+.003,z+.759],.078,roof,6,.081)
      p.face(l+j,y+.002,z+.761,.083,.083,0x656365)
      if(style!==3)p.tube([l+j,2.845,z+1.139],[l+j,3.149,z+.02],.061,roof,4)
    }
    if(style!==3)a.quad([l,2.833,z+1.143],[r,2.833,z+1.143],[r,3.141,z+.02],[l,3.141,z+.02],roof)
    for(let j=1;j<17;j++)p.tube([l,y+ridge*j/17,z+.69-4.69*j/17],[r,y+ridge*j/17,z+.69-4.69*j/17],.036,roof,4)
    const shojiColor=lit?0xffeed8:0x2a3950
    const count=Math.max(2,Math.round(w/2))
    for(let j=0;j<count;j++){
      const pos=x+(j-(count-1)/2)*(w-.25)/count, width=(w-.25)/count-.13
      if(j!==0){
        e.face(pos,1.68,z+.031,width,1.71,shojiColor,'paper',lit?.38:.63)
        for(let i=0;i<9;i++)p.box(pos+width*(i-4)/9,1.52,z+.097,.053,2.24,.125,timber,false)
      }else{
        a.box(pos,1.55,z+.069,width,2.69,.11,timber,false)
        for(let i=0;i<8;i++)p.box(pos+width*(i-3.5)/8,1.69,z+.142,.055,2.15,.072,0x745441,false)
        p.box(pos+.31,1.15,z+.198,.031,.239,.057,steel,false)
      }
      p.box(pos-width*.5,2.81,z+.093,.137,5.39,.19,timber,false)
      if(rand()<.8){
        const upper=lit&&(!j||j%3)
        e.face(pos,4.174,z+.046,width-.118,1.68,upper?0xffdfbd:0x344256,'paper',upper?.37:.61)
        p.box(pos,4.172,z+.139,.063,1.698,.151,timber)
        p.box(pos,5.061,z+.156,width+.125,.109,.262,timber)
        if(style===2||style===4)for(let k=-1;k<=1;k++){
          const xx=pos+width*(.31+k*.079)
          p.box(xx,4.163,z+.218,width*.069,1.764,.069,timber)
        }
      }else{
        for(let k=0;k<9;k++)p.face(pos+width*(k-4)/9,4.205,z+.021,width/9-.013,1.928,timber)
      }
    }
    a.box(x,3.077,z+.175,w,.196,.37,timber,false)
    a.box(x,2.761,z+.51,w,.142,1.25,roof)
    a.box(x,2.68,z+1.028,w,.158,.132,timber)
    if(style===3){
      a.box(x,3.158,z+.622,w-.354,.192,1.471,0x514e4d)
      p.box(x,4.256,z+1.298,w-.338,.084,.091,iron)
      for(let k=.232;k<w-.17;k+=.163)p.face(l+k,3.691,z+1.287,.045,1.132,iron)
    }else{
      p.box(x,3.96,z+.59,w-.27,.085,.131,timber)
      for(let k=.23;k<w-.21;k+=.178)p.face(l+k,3.571,z+.583,.054,.817,timber)
    }
    if(index%2){
      const xx=x+w*.25
      kit(xx).fixture('ac',xx,1.722,z+.419,.95)
      p.tube([xx,1.71,z+.29],[xx,.27,z+.29],.052,0xacaaa1)
    }
    const garden=group.position.x===-48||group.position.x===-42
    const teahouse=garden&&index%6===(group.position.x===-48?4:1)
    const gate=l+1.35
    if(index%3!==1)kit(gate).fixture('post',gate+1.403,.131,-d+.449)
    const lot=(index+style*3)%10
    p.box(gate-1.051,1.643,-d+.344,.156,.373,.065,0x474444)
    e.face(gate-1.051,1.643,-d+.382,.144,.354,white,'name'+lot,.377)
    p.box(gate+1.366,1.326,-d+.299,.145,.314,.031,0x647474)
    e.face(gate+1.366,1.326,-d+.32,.138,.299,white,'address'+lot,.45)
    a.box(x+1.19,.859,-d+.057,w-2.51,1.451,.251,0x918e82)
    a.face(x+1.19,.871,-d+.19,w-2.52,1.35,0xada89e,'tiles')
    a.box(x+1.19,1.58,-d+.079,w-2.44,.113,.39,roof)
    if(rand()<.5){
      for(let j=2.525;j<w;j+=.15)p.box(l+j,1.346,-d+.214,.123,1.54,.098,timber,false)
      a.box(x+1.19,2.103,-d+.155,w-2.45,.094,.241,timber)
    }
    a.box(gate,2.24,-d+.15,2.48,.203,.79,roof)
    for(let j of [-1,1])a.box(gate+j*1.05,1.16,-d+.184,.216,2.32,.23,timber)
    a.box(gate,.173,-d-.69,2.29,.229,2.55,0x706d66)
    p.box(gate+1.06,1.741,-d+.331,.253,.49,.22,iron)
    e.face(gate+1.06,1.755,-d+.451,.193,.372,0xffd49b,'white',1.08)
    if(teahouse){
      // Hand-planed cedar shopfront under clay roof tiles and indigo noren.
      p.box(gate,2.345,-d+.524,1.94,.639,.133,0x1e1a13)
      e.face(gate,2.345,-d+.595,1.847,.563,white,'tea',.926)
      for(let k=-2;k<=2;k++){
        const u=gate+k*.365
        p.box(u,1.714,-d+.136,.354,.704+(4-k*k)*.008,.032,0x232c41)
        p.face(u,1.418,-d+.156,.354,.013,0xb4ada4)
      }
    }
    if(index%4===0||teahouse){
      addLight(gate+1,1.74,-d+.5,0xffc073)
      lantern(gate+.61,1.69,-d+.31,.78)
    }
    if(garden&&(style===2||style===0)){
      // Limewash over a fieldstone base, capped by a run of kawara.
      const ww=w-2.53,sx=x+1.185
      a.box(sx,1.547,-d+.165,ww,1.238,.272,0xe6dfcc)
      a.box(sx,2.171,-d+.185,ww+.126,.125,.448,timber)
      a.box(sx,2.271,-d+.196,ww+.225,.103,.543,roof)
      for(let j=2.59;j<w;j+=.199)
        p.tube([l+j,2.211,-d+.473],[l+j,2.379,-d-.045],.063,roof,6,.056)
    }
    if(index%5===1||index%5===4){
      const sx=r-1.831
      const crest=y+ridge
      p.tube([sx,crest-.29,z-4],[sx,crest+2.632,z-4],.033,steel,5)
      p.tube([sx-.876,crest+2.438,z-4],[sx+.876,crest+2.438,z-4],.024,iron,5)
      for(let k=-4;k<5;k++){
        const xx=sx+k*.186
        p.tube([xx,crest+2.442,z-4.42+k*.026],[xx,crest+2.442,z-3.58-k*.026],.013,steel,4)
      }
      for(let side of [-1,1])p.tube([sx,crest+1.238,z-4],[sx+side*1.528,crest,z-4],.008,iron,3)
    }
    if(style!==4){
      for(let j=3.198;j<w-.215;j+=1.302)crown(l+j,1.59,-d-.396,.792,style===2?1.254:.694,j)
      if(index%3===0){
        const sx=r-.784
        p.tube([sx,.19,-d-.619],[sx-.152,3.57,-d-.65],.129,0x4b3428,6,.061)
        crown(sx,2.343,-d-.635,1.086,1.818,index)
      }
    }
    if(index%3!==1){
      planter(x+w*.248,-d+.578,1.04)
      planter(x+w*.248-1.3,-d+.55,.81)
    }
    if(index%5===2){
      cone(x+w*.313,-.462)
      cone(x+w*.37,-.462)
    }
  }
  // Branch directions are local to each crown. A spray sits on a real
  // twig, with a non-planar rolled edge so it still reads edge-on in motion.
  function spray(x,y,z,angle,tilt,r,aspect,tint,gain,fold,tex='white'){
    const ca=Math.cos(angle),sa=Math.sin(angle),ct=Math.cos(tilt),st=Math.sin(tilt)
    function pt(u,v){
      const q=fold*u*v
      return [x+r*(ca*u-sa*ct*v*aspect+q*sa*st),y+r*(st*v*aspect+q*ct),z+r*(sa*u+ca*ct*v*aspect-q*ca*st)]
    }
    f.quad(pt(-1,-1),pt(1,-1),pt(1,1),pt(-1,1),tint,tex,gain)
    for(let j=f.colors.length-12;j<f.colors.length-6;j++)f.colors[j]*=.48
  }
  function crown(x,y,z,width,height,seed){
    for(let i=0;i<29;i++){
      const a=i*2.399+seed,b=(i+.5)/29,l=Math.sqrt(1-b)*width*.896
      const r=width*(.526+.173*Math.cos(i*7.35)**2)
      const tint=[0x657845,0x384e43,0x556e42,0x435a40,0x444c35][i%5]
      spray(x+l*Math.cos(a),y+b*height,z+l*Math.sin(a)*.795,a,1.743-i*.39,r,1.075,tint,.791+b*1.7,.111,'leaf')
    }
  }
  // Shared rings swept along a curved limb avoid the unsealed butt ends of
  // intersecting cylinders. A fluted cross-section puts grooves in the bark.
  function limb(batch,A,B,C,radius,taper,bark,sides,steps){
    const axis=new T.Vector3(...C).sub(new T.Vector3(...A)).normalize()
    const u=new T.Vector3(Math.abs(axis.x)>.91?0:1,0,Math.abs(axis.x)>.91?1:0).cross(axis).normalize()
    const v=axis.clone().cross(u)
    let prior=null
    for(let i=0;i<=steps;i++){
      const t=i/steps,s=1-t,ring=[]
      const center=A.map((a,j)=>a*s*s+2*s*t*B[j]+t*t*C[j]+radius*.196*Math.sin(i*2.36+j*4.42))
      const size=(radius*s+t*taper)*(1+.083*Math.cos(i*2.23))
      for(let j=0;j<sides;j++){
        const angle=6.2831853*j/sides+.133*Math.sin(i*.959)
        const q=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle))
        ring.push(q.multiplyScalar(size*(1+.138*Math.sin(j*1.95))).add(new T.Vector3(...center)).toArray())
      }
      if(prior)for(let j=0;j<sides;j++){
        const k=(j+1)%sides
        const [u,v,U,V]=batch.uv.bark
        const s=j/sides,t=(j+1)/sides
        batch.uv.trunk=[u+s*(U-u),v+(i-1)*(V-v)/steps,u+t*(U-u),v+i*(V-v)/steps]
        batch.quad(prior[j],prior[k],ring[k],ring[j],bark,'trunk',1.46+.384*Math.sin(j*2.151+i*.342))
      }
      prior=ring
    }
  }
  function cherry(x,z){
    const original=seed
    const bark=pick([0x654b43,0x644a3f,0x523d33,0x674e44])
    const h=2.76+rand()*1.24,dx=(rand()-.5)*1.314
    const width=1.05+rand()*.609,lean=.265+rand()*.69,theta=rand()*6.28
    const earth=[x,.14,z],split=[x+dx*.36,h*.621,z+.174],heart=[x+dx,h,z+lean]
    p.box(x,.157,z,1.139,.099,.91,0x8d8e85)
    p.lid(x,.219,z,1.05,.809,0x454432)
    for(let k=0;k<6;k++){
      const t=k*1.06+theta
      p.tube([x+.389*Math.cos(t),.207,z+.351*Math.sin(t)],[x+dx*.094,.628,z+.063],.064,bark,4,.119)
    }
    limb(a,earth,[x-.12,h*.232,z-.126],split,.265,.178,bark,12,6)
    limb(a,split,[x+dx*.334,h*.915,z+lean],heart,.192,.137,bark,11,5)
    const peach=pick([0xf1dee2,0xfff8f2,0xfff5fd,0xf7dbdf])
    for(let k=0;k<7;k++){
      const angle=theta+2.4*k+rand()*.506
      const ca=Math.cos(angle),sa=Math.sin(angle),spread=k>4?.69:1.27
      const r=width*spread*(.733+rand()*.761),up=(k>4?1.69:.241)+rand()*.841
      const low=[x+dx,h+up,z+lean],lateral=rand()*.568
      const elbow=[low[0]+ca*r*.56-sa*lateral,low[1]-.204,low[2]+sa*r*.58+ca*lateral]
      const base=[low[0]+ca*r,low[1]+rand()*.48,low[2]+sa*r]
      const anchor=k===2||k===4?split:heart
      limb(a,anchor,[elbow[0]-lateral*.29,elbow[1]+.387,elbow[2]],base,.104,.042,bark,7,5)
      for(let j=0;j<5;j++){
        const t=angle+(rand()-.5)*2.631,l=(.378+rand()*1.031)*width
        const px=base[0]+Math.cos(t)*l,pz=base[2]+Math.sin(t)*l
        const py=base[1]+rand()*1.565-.196+.49*(j===0)
        const knot=[px,py,pz]
        const origin=j===4?anchor.map((v,k)=>v*.25+base[k]*.25+[elbow[0]-lateral*.29,elbow[1]+.387,elbow[2]][k]*.5):base
        limb(p,origin,[px-.21*ca,py-.449,pz-.252*sa],knot,.038,.016,bark,4,2)
        for(let k=0;k<2;k++){
          const az=t+(k===0?-.948:.772)+rand()*.529,d=.231+rand()*.693
          const u=px+Math.cos(az)*d,v=py+rand()*.802-.19,w=pz+Math.sin(az)*d
          p.tube(knot,[u,v,w],.021,bark,3,.004)
          const bright=.422+Math.max(.072,Math.min(.96,(v-h)*.245))
          const tint=rand()<.288?pick([0xffd9dc,0xeddbdb,0xf5dfe8]):peach
          spray(u,v,w,az,(k===0?.951:1.532)+(rand()-.5)*1.06,.824+rand()*.63,.822+rand()*.472,tint,bright,.198)
          if(k===0)spray(px,py,pz,az+1.27,rand()*.772,.812+rand()*.527,.92,tint,bright*.829,.163)
          const b0=[u,v,w]
          for(let m of [-1,1]){
            const angle=az+m*(.43+.59*rand()),reach=.312+rand()*.415
            const tip=[u+Math.cos(angle)*reach,v+rand()*.59-.17,w+Math.sin(angle)*reach]
            p.tube(b0,tip,.0098,bark,3,.0038)
            if(m<0)spray(...tip,angle,1.03+rand()*.63,.652,.986,tint,bright*1.12,.22)
          }
        }
      }
    }
    for(let i=0;i<49;i++){
      const sx=x+(rand()-.5)*4,sz=z+rand()*2.1
      p.lid(sx,sz>0?.021:.168,sz,.017+rand()*.028,.021,0xffe2e7)
    }
    // Layout RNG is intentionally independent of additional leaf detail.
    seed=original
    for(let i=0;i<372;i++)rand()
  }
  function broadleaf(x,z,scale,bed,garden=false){
    const original=seed
    // In a typical tree pit the pavement runs under the lip of the edging.
    // The low shrubs, stone divider and flower clusters stay clear of doors.
    const bark=pick([0x716657,0x645142,0x594b3c,0x594f45])
    const h=(3.286+rand()*.886)*scale,dx=.83*(rand()-.5)
    const angle=rand()*6.283,spread=(1.31+rand()*.669)*scale
    const root=[x,.156,z],fork=[x+dx,h,z],top=[x+dx*.82,h+1.836*scale,z]
    const reach=bed?3.4:1.261
    p.box(x,.182,z,reach,.194,.847,0xb3ada3)
    p.lid(x,.282,z,reach-.14,.699,0x4c4135)
    for(let j=0;j<5;j++){
      const a=j*1.26
      p.tube(root,[x+Math.cos(a)*.334,.296,z+Math.sin(a)*.301],.113,bark,5,.043)
    }
    if(bed){
      for(let j=-5;j<=5;j++){
        const px=x+j*.291
        const color=pick([0x476527,0x457030,0x6f952c,0x8c9c44])
        for(let k=0;k<7;k++){
          const t=k*2.395
          spray(px+Math.cos(t)*.176,.468+j%3*.026,z+Math.sin(t)*.19,t,t*.37,.39,.898,color,1.75,.146,'leaf')
        }
        if(j%2===0)for(let k=0;k<5;k++){
          const t=k*2.39+j*.79
          spray(px+Math.sin(t)*.223,.602+rand()*.08,z+Math.cos(t)*.269,t,t*.81,.147,.788,0xff4979,1.7,.062)
        }
      }
    }
    limb(a,root,[x-dx*.32,h*.52,z-.097],fork,.213*scale,.143*scale,bark,9,5)
    limb(a,fork,[x+dx*1.39,h+scale,z-.101],top,.146*scale,.087*scale,bark,7,3)
    for(let j=0;j<11;j++){
      const t=angle+j*2.399,ratio=(j+.5)/11,rad=spread*(1.52-ratio*.674)
      const sx=Math.cos(t)*rad,sz=Math.sin(t)*rad*.839
      const stem=j<6?fork:top
      const ext=[x+dx+sx,h+scale*(.981+ratio*3.29+rand()*.22),z+sz]
      const mid=[x+dx+sx*.68,ext[1]-1.42*scale,z+sz*.595]
      limb(p,stem,mid,ext,.077*scale,.018,bark,5,3)
      for(let k=0;k<5;k++){
        const theta=t+2.4*k,sz=.63+rand()*.62
        const next=[ext[0]+Math.sin(theta)*sz,ext[1]+rand()*.95-.35,ext[2]+Math.cos(theta)*sz]
        p.tube(ext,next,.022,bark,3,.006)
        const color=pick(garden?[0x35593f,0x35623f,0x769c53,0x426531,0x7e9939,0x5e893f]:shadeLeaves)
        const gain=.614+ratio*.851
        for(let m=0;m<3;m++){
          const q=theta+m*2.314
          spray(next[0]+Math.sin(q)*.326,next[1]+.283*m,next[2]+Math.cos(q)*.326,q,rand()*1.179+.442,(.78+rand()*.519)*scale,.74+rand()*.429,color,gain*(1+m*.35),.18,'leaf')
        }
      }
    }
    seed=original
  }
  function wires(len,z){
    const count=Math.max(1,Math.round(len/24)),space=(len-5)/count
    for(let j=0;j<=count;j++){
      const x=(j-count/2)*space
      a.tube([x,.125,z],[x,9.11,z],.172,0x817d74,7,.116)
      for(let y of [5.9,7.7,8.8]){
        p.box(x,y,z,.105,.105,2.48,iron)
        for(let i=-1;i<=1;i++)p.tube([x,y,z+1.06*i],[x,y+.17,z+1.06*i],.079,0xbfc1bf)
      }
      kit(x).fixture('transformer',x,6.927,z+.525)
      p.box(x,6.446,z+.356,.152,.096,.974,steel)
      for(let k of [-1,1]){
        const u=x+.159*k
        p.tube([u,7.53,z+.525],[u,7.882,z+.628],.019,black,4)
        p.tube([u,7.882,z+.628],[x,7.866,z+(k+1)*.53],.019,black,4)
        p.tube([x,5.257,z],[x,5.884,z+1.095*k],.027,steel,4)
        const span=4.47*k
        if(j>0&&j<count){
          const ends=t=>[x+t*span,5.66-.91*t-1.31*t*(1-t),z-3.451*t]
          for(let i=0;i<6;i++)p.tube(ends(i/6),ends((i+1)/6),.021,black,3)
        }
      }
      p.box(x,3,z+.17,.335,.539,.254,0xa9a89a)
      for(let i=0;i<4;i++)p.tube([x,.4+i*.213,z],[x,.507+i*.213,z],.176,i%2?0x211e1c:0xe09f3d)
      if(j===count)break
      for(let i=0;i<8;i++){
        const height=[6.02,6.08,6.15,7.83,7.86,8.99,8.99,8.99][i]
        const offset=i<3?-.45+(i*.15):i<5?(i-3)*1.05:(i-6)*1.06,sag=.33+rand()*.43
        const pt=t=>[x+space*t,height-sag*4*t*(1-t),z+offset]
        for(let k=0;k<7;k++)p.tube(pt(k/7),pt((k+1)/7),i===0?.034:.013,black,3)
      }
    }
  }
  function frontage(x,z,angle,len,kind){
    const residential=kind==='sakura',depth=residential?1.86:kind==='shibuya'?3.54:2.58
    openGroup(x,z,angle,kind)
    pavement(len,depth,residential)
    // Match the setback of the return wall at each end. Mid-block joins
    // don't have a perpendicular facade and need no corner clearance.
    function setback(end){
      if(angle===0||angle===Math.PI){
        const px=x+Math.cos(angle)*len*.5*end
        if(px===-108||px===-100||px===-48||px===-42)return 3.13
        if(px===-6||px===6)return 3.03
        if(px===95||px===113)return 3.99
        return .11
      }
      const pz=z-Math.sin(angle)*len*.5*end
      if(pz===0)return .11
      if(Math.abs(pz)>150)return .46
      if(x< -95)return 3.13
      return x<0?3.03:3.99
    }
    let start=-len*.5+setback(-1)
    // The rounded department store already fills the first 18 m of the return.
    const cornerDepth=kind==='shibuya'&&angle===0&&z===-9?18:0
    const stop=len*.5-setback(1)-cornerDepth
    let i=0
    while(stop-start>1){
      const width=kind==='shibuya'?11+rand()*10:residential?6.55+rand()*3.43:5.34+rand()*5.39
      const w=stop-start<width+(kind==='shibuya'?8.71:5.57)?stop-start:width
      if(residential){
        house(start+w*.5,w,depth,i)
        if(rand()<.84&&w>5){
          const tx=start+w*.594,tz=-.6-rand()*.41
          if((x===-48||x===-42)&&(i+(x===-42?2:0))%7!==0){
            broadleaf(tx,tz,.96+Math.cos(i*2.429)*.253,false,true)
            // Keep the following lots stable when a tree species changes.
            for(let j=0;j<372;j++)rand()
          }else cherry(tx,tz)
        }
      }else commercial(start+w*.5,w,depth,kind,i,!i||w===stop-start)
      start+=w;i++
      // Split close-up batches every few lots. The crossroad at one end of
      // a 140 m street cannot see individual grilles at the far end.
      if(i%(residential?3:4)===0&&stop-start>13){
        detailSections.push(p);p=new Batch(uv)
      }
    }
    if(residential)wires(len,-.36)
    else if(kind==='shinjuku'){
      // Service lines following the shopfronts, hung from projecting rails.
      const n=Math.ceil(len/20),step=(len-4.8)/n
      for(let i=0;i<=n;i++){
        const left=2.4-len/2+step*i
        p.box(left,7.99,-1.624,.083,.12,3.22,iron)
        p.box(left,7.42,-2.899,.141,1.29,.188,iron)
        if(i===n)break
        for(let k=0;k<4;k++){
          const at=t=>[left+t*step,8.07+k*.115-t*(1-t)*(2.02+k*.33),-.351-k*.114]
          for(let j=0;j<9;j++)p.tube(at(j/9),at((j+1)/9),k===0?.031:.016,black,3)
        }
      }
    }
    if(!residential){
      const big=kind==='shibuya'
      const spacing=big?14.97:22.55
      const count=Math.max(1,Math.floor(len/spacing))
      const treeSeed=seed
      for(let i=0;i<count;i++){
        const x=(i-(count-1)*.5)*(len-1)/count+rand()*1.647-.793
        const pos=group.localToWorld(new T.Vector3(x,0,0))
        if(Math.abs(pos.x)<=6.24&&Math.abs(pos.z-72)<7.43)continue
        if(Math.abs(pos.x)<=6.24&&Math.abs(pos.z-104)<6.25)continue
        broadleaf(x,-.58,big?.863+rand()*.303:.63+rand()*.231,big||i%3===2)
      }
      seed=treeSeed
    }
    closeGroup(len/2)
  }
  const H=Math.PI/2
  const vertical=(x,from,to,side,kind)=>frontage(x,(from+to)*.5,side*H,to-from,kind)
  const horizontal=(z,from,to,side,kind)=>frontage((from+to)*.5,z,side===1?0:Math.PI,to-from,kind)
  // Street faces extend through closed junctions, leaving only road mouths
  // clear. Narrow western blocks gradually transition to the retail district.
  for(let [low,high] of [[-133,-9],[9,135]]){
    vertical(-100,low,high,-1,'sakura')
    vertical(-6,low,high,1,'shinjuku')
    vertical(6,low,high,-1,'shinjuku')
    vertical(95,low,high,1,'shibuya')
  }
  vertical(-108,-147,0,1,'sakura')
  vertical(-108,0,145,1,'sakura')
  vertical(113,-135,-7,-1,'shibuya')
  vertical(113,7,77,-1,'shibuya')
  vertical(113,83,174,-1,'shibuya')
  vertical(-48,-133,-9,1,'sakura')
  vertical(-42,-133,-9,-1,'sakura')
  for(let [z,side] of [[-133,-1],[-9,1],[9,-1],[135,1]]){
    const alley=z===-133||z===-9
    horizontal(z,-100,alley?-48:-52,side,'sakura')
    horizontal(z,alley?-42:-52,-6,side,'shinjuku')
    horizontal(z,6,95,side,'shibuya')
  }
  horizontal(-147,-108,-54,1,'sakura')
  horizontal(-147,-54,-6,1,'shinjuku')
  horizontal(-147,6,113,1,'shibuya')
  horizontal(145,-108,-50,-1,'sakura')
  horizontal(145,-50,22,-1,'shinjuku')
  horizontal(145,22,95,-1,'shibuya')
  vertical(95,145,174,1,'shibuya')
  vertical(-6,-176,-147,1,'shinjuku')
  vertical(6,-176,-147,-1,'shinjuku')

  // Ichibangai arch. Separate incandescent runs follow both sides of
  // the curved red frame, with independent illuminated lettering panels.
  openGroup(0,72,0,'Kabukichō Ichibangai')
  for(let s of [-1,1]){
    const x=6.452*s
    a.box(x,3.74,0,.41,7.48,.43,0x711912)
    a.box(x,.57,0,.619,1.14,.649,iron)
    a.box(x,7.08,0,.716,1.14,.691,red)
    for(let j of [-1,1])e.face(x,4.217,.226*j,.132*j,5.13,0xff3020,'white',1.61)
    for(let j of [-1,1])haze.face(x,4.612,.268*j,2.02,7.577,0xff2409,'flare',.46)
    addLight(x,5.7,0,0xff2722)
  }
  for(let s of [-1,1]){
    const pt=t=>[6.45*t,6.45+.63*s+.91*t**4,0]
    for(let i=0;i<48;i++){
      let low=pt(i/24-1),high=pt((i+1)/24-1)
      a.tube(low,high,.148,red)
      for(let j of [-1,1]){
        e.tube([low[0],low[1],.148*j],[high[0],high[1],.148*j],.037,0xff2718,4,.036,3.63)
        e.box(low[0],low[1],.191*j,.053,.053,.044,0xffb278)
      }
      if(i%2===0)a.box(low[0],low[1]-.624*s,0,.05,1.26,.05,red)
    }
    for(let j of [-1,1])a.tube([s*6.4,5.107,.147*j],[s*4.257,5.99,.147*j],.061,red)
  }
  a.box(0,6.422,0,6.116,1.254,.474,iron)
  for(let j of [-1,1])e.face(0,6.422,.249*j,6.007*j,1.143,white,'gate',1.34)
  for(let j of [-1,1])haze.face(0,6.422,.29*j,14.8,4.1,0xff2a12,'flare',.241)
  closeGroup(7)

  function update(x,z,mode='night',day=mode==='day'?1:0,night=mode==='night'?1:0){
    const gold=Math.max(0,1-day-night)
    office.update(day,night)
    lamps.color.setScalar(.924*day+1.02*gold+1.11*night)
    glow.opacity=.043*day+.49*gold+night
    transmit.value=.605*day+.537*gold+.19*night
    flowers.color.setRGB(1.05*day+1.07*gold+.492*night,1.11*day+.798*gold+.474*night,1.137*day+.685*gold+.586*night)
    for(const {mesh,pos,radius} of nearby)mesh.visible=(x-pos.x)**2+(z-pos.z)**2<radius**2
    for(const {group,half,leaves,veil} of chunks){
      const dx=x-group.position.x,dz=z-group.position.z
      const d=Math.hypot(dx,dz)-half
      group.visible=d<252
      if(veil)veil.visible=d<75
      if(leaves)leaves.visible=d<98
    }
  }
  update(0,105,'night')
  return {update,lights,group:all}
}
