import {createServer} from 'node:http'
import {createReadStream, statSync} from 'node:fs'
import {extname,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('.',import.meta.url))
export function server(port=4173){
 const app=createServer((req,res)=>{
  let url
  try {url=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html'}
  catch {res.writeHead(400).end();return}
  const path=resolve(root,url)
  if(!path.startsWith(root)||!(/^(src\/|node_modules\/three\/|public\/|index\.html$|style\.css$)/.test(url))||url.includes('..')||url.includes('\\')||!statSync(path,{throwIfNoEntry:false})?.isFile()){
    res.writeHead(404).end(); return
  }
  res.writeHead(200,{'Content-Type':{'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.woff2':'font/woff2'}[extname(path)]||'application/octet-stream','Cache-Control':url.startsWith('node_modules')?'max-age=3600':'no-cache'})
  createReadStream(path).pipe(res)
 })
 return app.listen(port,'127.0.0.1',()=>console.log('TOKYO DRIFT   http://127.0.0.1:'+app.address().port))
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url)) server(Number(process.env.PORT)||4173)

