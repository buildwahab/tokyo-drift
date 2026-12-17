// Assemble the single-file copy for offline play. The editable version uses
// the same entry point with separate mesh files served by serve.js.
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {resolve} from 'node:path'
const {outputFiles:[script]}=await build({
 entryPoints:['src/main.js'],bundle:true,write:false,format:'esm',target:'es2022',
 minifyWhitespace:true,minifySyntax:true,legalComments:'inline',plugins:[{
  name:'webgpu',setup(b){b.onResolve({filter:/^three$/},()=>({path:resolve('node_modules/three/build/three.webgpu.js')}))}
 }]
})
const atmosphere=await readFile('public/cloud-scattering.png')
let embedded='<script type="application/octet-stream" id="cloud-field">'+atmosphere.toString('base64')+'</script>'
for(const id of ['supra','r34','rx7','ae86','r35']){
 const glb=await readFile('public/cars/'+id+'.glb')
 const data=gzipSync(glb,{level:9}).toString('base64')
 embedded+='<script type="application/octet-stream" id="packed-'+id+'">'+data+'</script>\n'
}
const css=await readFile('style.css','utf8')
const license=await readFile('node_modules/three/LICENSE','utf8')
const code=script.text.replaceAll(/<\/script/gi,'<\\/script')
const html=(await readFile('index.html','utf8'))
 .replace(/<link rel="stylesheet".*?<script type="importmap">.*?<\/script>/s,()=>'<style>'+css+'</style>')
 .replace('<script type="module" src="src/main.js"></script>',()=>embedded+'<!--\n'+license+'\n-->\n<script type="module">'+code+'</script>')
await writeFile('../index.html',html)
console.log('Standalone HTML ready, '+(Buffer.byteLength(html)/1048576).toFixed(1)+' MiB')
