import * as T from 'three/webgpu'
import {cubeTexture,vec3,uniform,uv} from 'three/tsl'
import {batch,canvasMap,clamp,V} from './kit.js'
import {specs} from './physics.js'

const sweep=250*Math.PI/180, start=145*Math.PI/180
const faces={
  supra:['TRD','#ffeecb','#fa5127'],
  r34:['NISMO','#bdefff','#ff4938'],
  rx7:['MAZDA','#ffe8b7','#fb5325'],
  ae86:['TRUENO','#fce6ac','#ff9535'],
  r35:['GT-R','#f0f8ff','#ff3645']
}

// One underlay per car. The hands rotate on their own pivots, so the
// gauge faces and numerals stay resident on the GPU.
function dialMap(id) {
  const [make,white,red]=faces[id]
  return canvasMap(1400,660,c=>{
    c.fillStyle='#08090c'
    c.fillRect(0,0,1400,660)
    const circle=(x,y,r,col)=>{
      c.fillStyle=col
      c.beginPath()
      c.arc(x,y,r,0,2*Math.PI)
      c.fill()
    }
    const text=(s,x,y,size,col=white)=>{
      c.font='bold '+size+'px "Arial Narrow",Arial,sans-serif'
      c.textAlign='center'
      c.textBaseline='middle'
      c.fillStyle=col
      c.fillText(s,x,y)
    }
    for(const dir of [-1,1]){
      const x=700+dir*233,y=357,rpm=dir<0
      c.save()
      c.translate(x,y)
      c.scale(.897,.897)
      c.translate(-x,-y)
      let chrome=c.createLinearGradient(x-251,0,x+251,600)
      for(const [p,col] of [[0,'#101216'],[.24,'#a2aab7'],[.3,'#373944'],[.77,'#161a23'],[1,'#888893']])chrome.addColorStop(p,col)
      let shade=c.createRadialGradient(x,y+140,42,x,y,240)
      shade.addColorStop(0,'#20252d')
      shade.addColorStop(1,'#050609')
      circle(x,y,255,chrome)
      circle(x,y,246,'#080a0c')
      circle(x,y,240,shade)
      const scale=rpm?10:16
      for(let i=0;i<=scale*5;i++){
        const a=start+i*sweep/(scale*5)
        const major=!(i%5),hot=rpm&&i*200>=specs[id].redline
        const length=major?30:14
        const dx=Math.cos(a),dy=Math.sin(a)
        c.strokeStyle=hot?red:white
        c.lineWidth=major?7:3
        c.beginPath()
        c.moveTo(x+230*dx,y+230*dy)
        c.lineTo(x+(230-length)*dx,y+(230-length)*dy)
        c.stroke()
        if(major && (rpm||i%10===0))text(Math.round(i*(rpm ? .2 : 4)),x+164*dx,y+164*dy,rpm?51:44,hot?red:white)
      }
      text(rpm?make:'km/h',x,y+85,rpm?32:30,rpm?red:white)
      if(rpm)text('×1000 r/min',x,y+122,23)
      for(let i=0;i<6;i++){
        const a=start+.44+i*.48
        c.fillStyle=i===0?red:'#454858'
        c.fillRect(x+Math.cos(a)*92-3,y+Math.sin(a)*92-3,6,6)
      }
      c.restore()
    }
    text('OIL',95,428,30,'#acb9c5')
    text('FUEL',1305,428,30,'#acb9c5')
    for(let i=0;i<8;i++){
      for(const x of [56,1266]){
        c.fillStyle=i<4||x>100&&i<6?white:'#22282e'
        c.fillRect(x,370-i*17,78,10)
      }
    }
  })
}

export function cockpitGauges(model,id,probe) {
  const cluster=new T.Group()
  cluster.visible=false
  model.add(cluster)
  const add=(geo,mat,x,y,z,parent=cluster)=>{
    const mesh=new T.Mesh(geo,mat)
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  const basic=(color,map=null)=>new T.MeshBasicMaterial({map,color})
  const matte=new T.MeshStandardMaterial({color:0x25242a,roughness:.88})
  const black=new T.MeshStandardMaterial({color:0x0a0b10,roughness:.61})
  const steel=new T.MeshStandardMaterial({color:0x8a9097,metalness:.31,roughness:.49})
  const face=add(new T.PlaneGeometry(.35,.165),basic(0xffffff,dialMap(id)),.374,.85,-.223)
  const scarlet=basic(0xff351a)
  scarlet.color.multiplyScalar(2.6)
  const hands=[-1,1].map(dir=>{
    const x=dir*.05825,y=-.00675
    const shape=new T.Shape()
    shape.moveTo(-.011,.002)
    shape.lineTo(.050,.00065)
    shape.lineTo(.050,-.00065)
    shape.lineTo(-.011,-.002)
    shape.closePath()
    const hand=add(new T.ShapeGeometry(shape),scarlet,x,y,.003,face)
    add(new T.CircleGeometry(.007,20),steel,x,y,.004,face)
    add(new T.CircleGeometry(.005,20),black,x,y,.005,face)
    return hand
  })
  const shift=add(new T.CircleGeometry(.0038,16),scarlet,0,.042,.003,face)
  const gearDigits=canvasMap(1024,160,c=>{
    c.fillStyle='#121518'
    c.fillRect(0,0,1024,160)
    c.fillStyle=faces[id][1]
    c.textAlign='center'
    c.font='900 113px Consolas,monospace'
    for(let j=0;j<8;j++)c.fillText(j===0?'R':String(j),64+j*128,124)
  })
  gearDigits.repeat.x=.125
  add(new T.PlaneGeometry(.022,.027),basic(0xffffff,gearDigits),0,.028,.004,face)
  shift.position.set(0,.05,.004)
  // Lower glare strip and a finely grained black dash.
  const trim=batch(cluster,matte)
  trim(.374,.763,-.232,.354,.012,.058)
  trim(.374,.94,-.273,.361,.013,.081)
  trim(.19,.85,-.248,.017,.184,.065)
  trim(.558,.85,-.248,.017,.184,.065)
  trim(0,.806,-.54,1.433,.028,.442)
  trim(.003,1.139,-.398,.013,.134,.014,0,-1.11)
  trim(.002,1.163,-.451,.039,.023,.032,0,-.54)
  trim(0,1.105,-.344,.087,.032,.028)
  const cabinWidth=specs[id].width/2
  for(const side of [-1,1]){
    const edge=cabinWidth*(id==='r35'?.74:.775)
    trim(edge*side,.717,-.127,.069,.171,.995)
    trim(edge*side,.782,-.454,.073,.08,.332,0,.138)
  }
  // Molded headliner, windscreen reveal and the padded folds around the
  // A-pillars. Keep these inner shells on the cockpit layer only.
  const top={r34:1.321,r35:1.323,ae86:1.302,rx7:1.247,supra:1.259}[id]
  const span=Math.min(.614,cabinWidth*.66)
  const wire=(points,r,material)=>{
    const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)))
    return add(new T.TubeGeometry(curve,27,r,10,false),material,0,0,0)
  }
  const arch=[-1,-.78,-.5,0,.5,.78,1].map(f=>[f*(span+.032),top-.038*f*f,-.231+.085*f*f])
  wire(arch,.023,black)
  wire(arch.map(([x,y,z])=>[x,y+.029,z]),.036,matte)
  trim(0,top+.056,.22,1.47,.11,.85)
  trim(0,top+.026,-.203,1.198,.074,.095,0,.19)
  trim(.004,(top+1.115)*.5,-.307,.022,top-1.079,.019,0,.47)
  trim(.004,top-.003,-.261,.056,.031,.063,0,.52)
  for(const side of [-1,1]){
   const ridge=[[span-.01,top+.012,.29],[span,top-.003,-.135],
    [span+.011,top-.065,-.268],[span+.098,.991,-.544],[span+.139,.805,-.744]]
   const post=ridge.map(([x,y,z])=>[x*side,y,z])
   wire(post,.051,matte)
   wire(post.map(([x,y,z])=>[x-.036*side,y-.008,z-.019]),.016,black)
   trim(side*(span+.06),top,.081,.15,.13,.5)
   trim(side*(span+.079),.715,-.07,.113,.211,.95)
   trim(side*(span+.051),.824,-.254,.124,.037,.649,0,.034)
  }
  trim.finish()
  const slope=add(new T.SphereGeometry(1,54,20),matte,0,.783,-.514)
  slope.scale.set(.786,.084,.31)
  const join=add(new T.CylinderGeometry(.0021,.0021,.66,8),black,-.175,.796,-.204)
  join.rotation.z=Math.PI/2
  const stitching=batch(cluster,basic(0x5a5252))
  for(let i=0;i<68;i++)stitching(-.516+i*.01,.792,-.202,.005,.00082,.0006)
  stitching.finish()
  const badge=canvasMap(256,64,c=>{
    c.fillStyle='#12151a'
    c.fillRect(0,0,256,64)
    c.strokeStyle='#74757b'
    c.strokeRect(2,2,252,60)
    c.font='italic 900 41px Arial'
    c.fillStyle='#c7c7cb'
    c.textAlign='center'
    c.fillText(faces[id][0],128,47)
    c.fillStyle=faces[id][2]
    c.fillRect(204,47,29,4)
  })
  add(new T.PlaneGeometry(.081,.019),basic(0xffffff,badge),.109,.831,-.208)
  // The driver's view includes the vent faces cut into the dash pad.
  const blades=batch(cluster,new T.MeshStandardMaterial({color:0x4b4948,roughness:.5}))
  for(const x of [-.121,-.004,.633]){
    add(new T.CircleGeometry(.048,32),black,x,.826,-.189)
    add(new T.TorusGeometry(.047,.003,8,32),steel,x,.826,-.187)
    add(new T.TorusGeometry(.042,.003,8,32),matte,x,.826,-.186)
    for(let i=-3;i<=3;i++){
      const yy=i*.011
      blades(x,.826+yy,-.183,2*Math.sqrt(.041*.041-yy*yy),.003,.007,0,.31)
    }
    blades(x,.826,-.179,.018,.007,.004)
  }
  blades.finish()
  const dash=add(new T.SphereGeometry(1,40,14),matte,.374,.82,-.406)
  dash.scale.set(.247,.144,.164)
  const dashGrain=canvasMap(256,256,c=>{
    const data=c.createImageData(256,256)
    let seed=677
    for(let i=0;i<data.data.length;i+=4){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      const n=160+(seed>>>26)
      data.data.set([n,n,n,255],i)
    }
    c.putImageData(data,0,0)
  },true)
  dashGrain.repeat.set(8,3)
  matte.map=dashGrain
  // Center stripe on the actual steering wheel, moving with rack input.
  const steer=model.getObjectByName('Steering')
  const stripe=add(new T.CylinderGeometry(.0181,.0181,.015,20),basic(0xf3b139),0,.149,-.039,steer)
  stripe.rotation.z=Math.PI/2
  const stalks=batch(cluster,black)
  for(const side of [-1,1]){
    stalks(.374+side*.155,.777,-.2,.16,.013,.016,0,0,.14*side)
    stalks(.374+side*.22,.785,-.2,.054,.022,.021,0,0,.14*side)
  }
  stalks.finish()
  const dir=uniform(V(0,0,1)),right=uniform(V(1,0,0))
  if(probe){
    const rear=new T.MeshBasicNodeMaterial()
    const d=dir.add(right.mul(uv().x.sub(.5).mul(1.18))).add(vec3(0,uv().y.sub(.54).mul(.31),0))
    rear.colorNode=cubeTexture(probe,d.normalize()).rgb.mul(vec3(.43,.49,.55))
    add(new T.PlaneGeometry(.186,.043),rear,0,1.095,-.316)
    // A wider angle in the exterior mirror covers the adjacent lane.
    const side=new T.MeshBasicNodeMaterial()
    const ds=dir.add(right.mul(uv().x.sub(.25).mul(1.28))).add(vec3(0,uv().y.sub(.61).mul(.56),0))
    side.colorNode=cubeTexture(probe,ds.normalize()).rgb.mul(vec3(.35,.42,.47))
    const mirror=add(new T.CircleGeometry(1,40),side,cabinWidth-.005,.916,-.421)
    mirror.scale.set(.103,.043,1)
    mirror.rotation.set(0,-.104,.098)
  }
  return (car,inside)=>{
    cluster.visible=inside
    stripe.visible=inside
    if(!inside)return
    gearDigits.offset.x=Math.max(0,car.gear)/8
    hands[0].rotation.z=-start-sweep*clamp(car.rpm/10000,0,1)
    hands[1].rotation.z=-start-sweep*clamp(Math.abs(car.speed)*3.6/320,0,1)
    shift.visible=car.rpm>car.redline*.89
    dir.value.set(Math.sin(car.yaw),-car.groundPitch,Math.cos(car.yaw))
    right.value.set(Math.cos(car.yaw),0,-Math.sin(car.yaw))
  }
}



