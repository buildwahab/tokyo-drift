import * as T from 'three/webgpu'
export const tau=Math.PI*2
export const rng=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
export const V=(x,y,z)=>new T.Vector3(x,y,z)
export function canvasMap(w,h,paint,repeat=false){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 const c=canvas.getContext('2d');paint(c,w,h)
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
 return t
}
export function panel(group,map,w,h,x,y,z,yaw=0,light=1,alpha=false){
 const mat=new T.MeshBasicMaterial({map,color:new T.Color(light,light,light),transparent:alpha,depthWrite:!alpha})
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat)
 mesh.position.set(x,y,z);mesh.rotation.y=yaw;group.add(mesh)
 return mesh
}
export function batch(group,material=new T.MeshStandardMaterial({roughness:.8}),geometry=new T.BoxGeometry()){
 const matrices=[],colors=[],q=new T.Quaternion(),m=new T.Matrix4(),e=new T.Euler()
 const push=(x,y,z,w,h,d,color=0xffffff,yaw=0,rx=0,rz=0)=>{
  q.setFromEuler(e.set(rx,yaw,rz,'YXZ'))
  matrices.push(m.compose(V(x,y,z),q,V(w,h,d)).clone())
  colors.push(color)
 }
 push.finish=()=>{
  if(!matrices.length)return
  const mesh=new T.InstancedMesh(geometry,material,matrices.length)
  matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(colors[i]))})
  group.add(mesh);return mesh
 }
 return push
}
export function noise(seed){
 const rand=rng(seed),g=Float32Array.from({length:65536},rand)
 function sample(x,y,n){
  const x0=Math.floor(x),y0=Math.floor(y),a=x-x0,b=y-y0,u=a*a*(3-2*a),v=b*b*(3-2*b)
  const i=x0&(n-1),j=(x0+1)&(n-1),k=(y0&(n-1))*256,l=((y0+1)&(n-1))*256
  return (g[i+k]*(1-u)+g[j+k]*u)*(1-v)+(g[i+l]*(1-u)+g[j+l]*u)*v
 }
 return (u,v,n=8)=>sample(u*n,v*n,n)
}
export function glowMap(){
 return canvasMap(128,128,c=>{
  let g=c.createRadialGradient(64,64,0,64,64,64)
  ;['#fff','#ffffffa2','#ffffff3a','#ffffff12','#ffffff00'].forEach((cl,i)=>g.addColorStop([0,.065,.25,.55,1][i],cl))
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
}
export function halo(group,map,x,y,z,size,col,opacity){
 const mesh=new T.Sprite(new T.SpriteMaterial({map,color:col,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}))
 mesh.position.set(x,y,z);mesh.scale.set(size,size,1);group.add(mesh);return mesh
}
export function concrete(){
 const f=noise(122),rand=rng(2)
 return canvasMap(512,512,(c,w,h)=>{
  const data=c.createImageData(w,h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=x/w,v=y/h
   let a=120+30*f(u,v,8)+24*f(u,v,32)+21*f(u,v,128)+16*f(u,.015,64)+36*rand()
   if(rand()>.997)a*=.42
   data.data.set([a,a,a,255],4*(x+y*w))
  }
  c.putImageData(data,0,0)
  c.strokeStyle='#1917184a';c.lineWidth=2;c.strokeRect(1,1,510,510)
  for(let x=50;x<512;x+=208)for(let y=30;y<512;y+=150){
   c.beginPath();c.arc(x,y,4,0,tau);c.fillStyle='#19191265';c.fill()
  }
 },true)
}
