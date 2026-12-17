import * as T from 'three/webgpu'
import {mix,texture,uniform,reflectVector,normalView,positionViewDirection,positionWorld,vec3,vec2,float,smoothstep} from 'three/tsl'

// The foreground glazing is a separate pass from the solid floor slabs.
// Approximate the opposite street wall by intersecting a reflected ray with
// a line of procedurally lit offices, then fall through to a bright sky.
export function curtainGlass(tex){
 const daylight=uniform(1),dark=uniform(0)
 const mat=new T.MeshBasicNodeMaterial({map:tex,vertexColors:true})
 const interior=texture(tex).rgb
 const f=float(1).sub(normalView.dot(positionViewDirection).abs()).clamp().pow(3.2)
 const r=reflectVector
 const projection=positionWorld.add(r.mul(23).div(r.xz.length().max(.26)))
 const u=projection.x.add(projection.z)
 const plot=u.mul(.061).floor()
 const bay=plot.mul(71.9).sin().mul(611.46).fract()
 const story=projection.y.div(3.22)
 const built=smoothstep(1.6,1.72,story.mul(.23).sub(bay.mul(1.76))).oneMinus()
 const sill=smoothstep(.135,.173,story.fract()).mul(smoothstep(.82,.85,story.fract()).oneMinus())
 const post=smoothstep(.07,.11,u.mul(.339).fract())
 const glass=mix(vec3(.52,.61,.72),vec3(.112,.21,.273),post.mul(sill))
 const cloud=mix(vec3(1.2,1.34,1.45),vec3(.249,.57,.961),smoothstep(.014,.71,r.y))
 const tint=mix(vec3(1.54,.76,.51),vec3(1),daylight)
 const volume=mix(cloud,glass.mul(bay.mul(.45).add(.61)),built).mul(tint)
 const strength=interior.g.mul(1.82).add(.49).clamp().mul(f.mul(.54).add(.421))
 mat.colorNode=interior.mul(dark.mul(.63).add(.614)).add(volume.mul(strength).mul(dark.mul(.955).oneMinus()))
 return {mat,update(day,night){daylight.value=day;dark.value=night}}
}

const white=0xffffff,steel=0xa4acb0,slate=0x48545c,cream=0xdcd6c9,graphite=0x282f32
const colors=[0xd6d1c3,0xbeb6ae,0xc8c9c7,0xb99883,0x778998,0x948f7f,0xe4d8c3,0xa4a9ac]
const frames=[0x7d8c91,0x485965,0x5b6164,0x604a3d,0xd5dbdc,0x9b968b]
const shades=[0xf0f8fa,0xc9f1f6,0xe3f4ff,0xbbbebf,0xfde8c7,0xc6d7d2]
export function upperStories({a,p,e,g,uv,x,z,depth,w,height,stories,style,side,id,big,rand}){
 const next=arr=>arr[Math.floor(rand()*arr.length)]
 const wall=next(colors),metal=next(frames),tint=next(shades)
 const left=x-w/2,right=x+w/2
 const tower=style===2,retail=style===3,rails=style===4,rounded=style===5,regular=style===0
 const radius=rounded?Math.min(3.71,w*.25):0
 const panel=tower?next([0x587684,0x415763,0x939490]):rounded?0xc7c5c9:wall
 const line=tower?next([cream,steel,metal]):rounded?0x646976:metal
 // A curved wrap continues from the outside shop corner around the return.
 // Angular segments share the same material and never need a scaled backdrop.
 function band(batch,y,h,offset,col,key='white',gain=1){
   const bend=radius+.01+offset
   const sx=x+side*(w*.5-radius)
   const points=[]
   for(let i=0;i<=11;i++){
     const angle=(i/11)*Math.PI/2
     points.push([sx+side*Math.sin(angle)*bend,z-radius+Math.cos(angle)*bend])
   }
   if(side<0)points.reverse()
   const [u,v,U,V]=uv[key]
   for(let j=0;j<11;j++){
     const [x0,z0]=points[j],[x1,z1]=points[j+1]
     uv.roll=[u+(U-u)*j/11,v,u+(U-u)*(j+1)/11,V]
     batch.quad([x0,y-h/2,z0],[x1,y-h/2,z1],[x1,y+h/2,z1],[x0,y+h/2,z0],col,'roll',gain)
   }
 }
 const sx=x-side*radius*.5,wd=w-radius
 const cut=Math.max(radius,2.212)
 a.box(x,height*.5,z-(depth+cut)*.5,w,height,depth-cut,panel)
 // Full-height window returns on both party walls, where adjacent buildings
 // step down or the plot opens onto an intersection.
 const setback=tower?.148:retail?.073:.027
 a.box(sx,height*.5+1.564,z-cut*.5,wd,height-3.128,cut,panel)
 a.box(x,height,z-(depth+radius)*.5,w,.214,depth-radius+.15,line)
 if(rounded){
   // Move the return behind the tangent. The ground-floor fascia projects
   // in front of the rounded second-floor cladding.
   band(a,(4.09+height)/2,height-4.09,0,panel)
   band(a,4.2,.39,.145,0xab1020)
   band(a,height+.292,.698,.122,0xc42c25)
   band(a,height-.196,.124,.153,steel)
   band(a,height+.593,.11,.146,cream)
 }
 const lanes=Math.max(2,Math.round((wd-.49)/(tower?2.84:retail?3.45:4.15)))
 const step=(wd-.43)/lanes
 for(let i=0;i<stories;i++){
   const y=4.25+3.22*i
   const light=.73+rand()*.29
   const winH=tower?2.931:rounded?1.934:regular?1.825:retail?2.671:2.275
   const center=y+(rounded?1.697:regular?1.582:1.653)
   if(!tower)a.face(sx,y+1.619,z+.011,wd,3.222,panel,'tiles')
   for(let j=0;j<lanes;j++){
     const u=sx+(j-(lanes-1)/2)*step
     const opening=step-(regular?.298:retail?.109:.056)
     const stone=regular?metal:line
     g.face(u,center,z+.037,opening,winH,tint,'office'+Math.floor(rand()*8),light)
     if(retail&&i<3&&rand()<.4){
       const key='h'+Math.floor(rand()*30)
       e.face(u,center-.4,z+.084,opening-.143,.678,white,key,.76)
     }
     if(regular){
       a.face(u,center-.503*winH,z+.124,opening+.126,.139,stone)
       p.box(u,center+.503*winH,z+.172,opening+.126,.083,.341,stone,false)
     }
   }
   // Load-bearing spandrels, drip rail, bronze or aluminium sun fins.
   const belt=tower?.138:rounded?.768:retail?.224:rails?.207:.334
   a.box(sx,y+.199,z+setback,wd-.012,belt,.19+setback,line,false)
   if(rounded){
     band(g,center,winH,.047,tint===0xfde8c7?white:tint,'office'+Math.floor(rand()*8),light)
     band(a,y+.209,.751,.07,panel)
     band(a,y+.615,.112,.098,metal)
     a.box(sx,y+.17,z+.067,wd+.045,.848,.213,panel,false)
     a.box(sx,y+.619,z+.115,wd,.083,.221,metal,false)
   }
   if(rails||style===1&&i%3===1){
     a.box(x,y+.23,z+.443,w-.213,.146,1.02,line)
     p.box(x,y+1.278,z+.894,w-.283,.054,.076,graphite)
     a.face(x,y+.78,z+.891,w-.337,.84,0x7f9192,'tiles',.861)
     for(let n=.17;n<w-.11;n+=.767)p.box(left+n,y+.743,z+.916,.046,1.045,.064,metal)
     if(i<5){
       const unit=left+.621+rand()*(w-1.317)
       p.box(unit,y+.683,z+.483,.827,.728,.476,0xbbbcac)
       for(let m=0;m<5;m++)p.face(unit,y+.446+m*.096,z+.73,.648,.061,0x434a49)
     }
   }
   if(big||i>1){
     for(const d of [-1,1]){
       const len=depth-(d===side?radius:0)
       const origin=d===side?radius:0
       const pieces=Math.max(2,Math.round(len/4.68))
       const cx=x+(w*.5+.019)*d
       const bay=len/pieces
       for(let j=0;j<pieces;j++){
         g.side(cx,center,z-origin-(j+.5)*bay,(bay-.217)*d,winH,tint,'office'+Math.floor(rand()*8),light*.877)
       }
       a.side(cx+.039*d,y+.188,z-origin-len*.5,len*d,belt,line)
     }
   }
 }
 for(let j=0;j<=lanes;j++){
   const u=sx+(j-lanes*.5)*step
   const span=tower?.321:regular?.121:.189
   const gauge=tower?.105:regular?.167:.061
   a.box(u,(height+4.31)*.5,z+span*.5,gauge,height-4.298,span+.1,line,false)
   if(tower){
     p.face(u,(height+4.31)*.5,z+span+.052,gauge*.66,height-4.36,0xd3d8dc)
     if(j>0)for(let n=1;n<=2;n++)a.box(u-n*step/3,(height+4.28)*.5,z+.137,.049,height-4.272,.231,line,false)
   }
 }
 // Newer department stores have branded parapets with exposed support frames.
 const roof=height+.143
 if(big||rand()>.51){
   const hw=w*.324,span=2+rand()*3
   const xx=x+next([-1,1])*w*.068,zr=z-depth*.51
   a.box(xx,roof+span/2,zr,hw*2,span,depth*.38,next([steel,wall,slate,cream]))
   p.box(xx,roof+span,zr,hw*2+.22,.118,depth*.38+.2,line)
   for(let n=0;n<5;n++)p.face(xx,roof+span*.689+n*.098,zr+depth*.19+.015,hw*1.156,.063,graphite)
   const start=xx-hw*.66
   p.tube([start,roof+span,zr],[start,roof+span+2.7,zr],.049,slate,5,.027)
   for(let n=0;n<4;n++)p.box(start,roof+span+1.51+n*.319,zr,1.05+.229*n,.041,.041,slate)
   e.box(start,roof+span+2.697,zr,.113,.113,.122,0xf12613)
 }
 if((retail||rounded||big&&rand()>.39)&&!rails){
   const width=w*.877,h=Math.max(2.174,width*.239)
   const floor=height+.48,rim=z-1.01
   a.box(x,floor+h/2,rim-.111,width+.097,h+.103,.243,slate)
   e.face(x,floor+h/2,rim+.032,width,h,white,'h'+(rounded?27:id),1.01)
   for(let k=-2;k<=2;k++){
     const px=x+k*.235*width
     a.box(px,floor+h*.47,rim-.262,.065,h+.783,.092,graphite)
     a.tube([px,floor+h*.88,rim-.265],[px,height,rim-h*.76],.055,steel,4)
     if(k%2===0){
       p.box(px,floor-.22,rim+.441,.053,.051,.93,slate)
       p.box(px,floor-.107,rim+.837,.458,.149,.224,graphite)
     }
   }
 }else{
   for(const s of [-1,1]){
     const edge=x+s*w*.468
     a.box(edge,roof+.415,z-depth*.531,.043,.049,depth*.8,metal)
     for(let k=1;k<5;k++)p.box(edge,roof+.193,z-depth*k*.212,.063,.481,.061,metal)
   }
 }
}
