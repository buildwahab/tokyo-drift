import {rng} from './kit.js'
import {project} from './route.js'

// Narrow timber row houses. All measurements are relative to the street
// tangent. A single row can be walked up a grade without intersecting curbs.
export function townhouseRow(cell,at,lights){
 const rand=rng(9818),pick=list=>list[Math.floor(rand()*list.length)]
 return function home(q,side,water){
  const eave=water?17.37:1.13+rand()*.7
  const [x,z]=at(q,side,q.w+q.walk+eave)
  const yaw=q.yaw-side*Math.PI/2,C=Math.cos(yaw),S=Math.sin(yaw)
  const orient=(u,v)=>[x+C*u+S*v,z-S*u+C*v]
  const w=(water?7.76:6.41)+rand()*1.17,d=6.53+rand()*1.32
  for(const edge of [-w/2,w/2])for(const k of [0,-d]){
   const [xx,zz]=orient(edge,k)
   if(project(xx,zz).gap<1.21||xx<119&&Math.abs(zz)<163)return
  }
  const root=cell(x,z)
  function box(u,h,v,width,height,depth,c,type='face',pitch=0){
   const [a,b]=orient(u,v)
   root.draw(type,a,h+q.y,b,width,height,depth,c,yaw,pitch)
  }
  const plaster=pick([0xebdfc7,0xcac1ac,0xd2d2c9,0xaea696,0x9c866d])
  const beam=pick([0x432820,0x3c3026,0x4d2f24,0x5c4937,0x281f18])
  const roof=pick([0x48494f,0x4c525a,0x3e3d3d,0x38373c])
  const tile=pick([0x697079,0x63636a,0x5a605e])
  const height=rand()>.84?7.02:5.39+rand()*.55
  const shop=rand()>.42||water,illuminated=rand()>.32
  box(0,-.41,-d/2,w+.21,1.54,d+.67,0x867d71,'stone')
  box(0,(height+.32)/2,-d/2,w,height-.32,d,plaster)
  box(0,1.5,0,w,2.34,.093,beam)
  for(let k of [-1,1]){
   box(k*(w/2-.12),height/2,.03,.18,height,.22,beam)
   box(k*(w/2+.062),1.34,-d*.51,.17,2.11,d*.98,beam)
   for(let j=0;j<3;j++)box(k*.32*w,1.07+.32*j,.08,w*.27,.016,.1,0x302119)
  }
  // Glazed shoji screens, lattice rails and inset cedar posts.
  for(const floor of [0,1]){
   const y=floor===1?3.64:1.41,glass=illuminated&&(!floor||shop)
   for(let b=-1;b<=1;b++){
    const u=b*w*.304,pw=w*.264
    box(u,y,.062,pw+.15,1.63,.137,beam)
    box(u,y,.142,pw,1.48,.043,glass?(b===1?0x9a6a46:floor?0x64492d:0x8e5d34):0x30353b,glass?'glow':'face')
    for(let j=-2;j<=2;j++)box(u+j*pw*.174,y,.185,j===0?.083:.039,1.51,.05,beam)
    for(let j of [-1,1])box(u,y+.26*j,.189,pw,.037,.054,beam)
    box(u,y-.816,.24,pw+.14,.073,.35,beam)
    if(!floor&&b===0)box(u,.425,.082,pw,.24,.162,beam)
   }
  }
  if(!shop){
   for(let j=-9;j<=9;j++)box(j*w*.047,1.31,.29,.107,1.97,.072,beam)
  }else{
   for(let j=-3;j<=3;j++){
    const color=pick([0x814230,0x372f2e,0x293439])
    box(j*.31,2.07,.42,.294,.44,.033,j===0?color:0x273741)
    box(j*.31,1.905,.44,.287,.019,.017,0xd5b680)
   }
  }
  // Different front and rear pitches under a capped ceramic ridge.
  const pitch=.366+rand()*.123,peak=height+Math.tan(pitch)*d*.5
  const z0=-d*.5
  for(let j=0;j<10;j++){
   const dh=(peak-height)/10
   box(0,height+dh*(j+.46),z0,w-.094,dh+.043,d*(1-(j+.45)*.1),plaster)
  }
  for(const k of [-1,1]){
   box(k*(w*.5+.012),3,-d*.5,.11,.163,d,beam)
   for(let t=1;t<4;t++){
    box(k*(w*.5+.038),height*.52,-d*t*.25,.092,height,.094,beam)
    box(k*(w*.5+.04),3.97,-d*(t-.5)*.25,.073,1.03,.87,0x343537)
    box(k*(w*.5+.122),3.45,-d*(t-.5)*.25,.28,.085,1.11,beam)
   }
   for(let t of [-1,1])box(k*(w*.5-.024),.5*(height+peak)-.066,z0+t*d*.25,.146,.21,d*.54/Math.cos(pitch),beam,'face',t*pitch)
  }
  for(let k of [-1,1]){
   const reach=d*.5+.61
   box(0,peak-Math.tan(pitch)*reach*.5,z0+k*reach*.5,w+.68,.21,reach/Math.cos(pitch),roof,'face',pitch*k)
   if(k>0)for(let j=0;j<10;j++){
    const v=reach*(j+.68)*.1
    box(0,peak-Math.tan(pitch)*v+.105,z0+v,w+.74,.05,.141,tile,'face',pitch)
   }
  }
  box(0,peak+.098,z0,w+.92,.28,.32,tile)
  box(0,height-.32,.62,w+.75,.12,.17,beam)
  box(0,2.62,.491,w+.26,.131,1.24,roof,'face',.213)
  box(0,2.48,1.04,w+.39,.108,.147,tile)
  for(let j=-5;j<=5;j++)box(j*w*.091,2.46,.52,.11,.11,1.1,beam,'face',.145)
  const lamp=pick([-1,1])*w*.395
  box(lamp,1.917,.618,.285,.52,.283,shop?0xe99649:0xffc58f,'pipe')
  box(lamp,1.917,.644,.221,.446,.319,shop?0xdb601c:0xffe5a1,'glow')
  for(let h of [1.671,2.162])box(lamp,h,.625,.29,.075,.329,beam)
  if(illuminated){
   const [a,b]=orient(lamp,1)
   lights.push({x:a,y:q.y+1.89,z:b,color:0xffc782})
  }
  for(let s of [-1,1]){
   box(w*.294*s,.25,.84,1.38,.53,.59,0x665443,'stone')
   for(let j=0;j<3;j++){
    const t=.56+.62*rand()
    box(w*.294*s+j*.39-.4,.66,.846,t,t,.98,pick([0x64752b,0x80944c,0x445729]),'shrub')
   }
  }
 }
}

