import {mkdirSync,readFileSync,readdirSync,writeFileSync,copyFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
const mime={js:'text/javascript; charset=utf-8',html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',svg:'image/svg+xml',webmanifest:'application/manifest+json',zip:'application/zip'}
const assets={}
function add(name,bytes){
 const type=mime[name.split('.').pop()]
 if(!type)throw Error('Unexpected asset '+name)
 assets['/'+name]=[type,bytes.toString('base64')]
}
for(const f of readdirSync('src').sort())if(f!=='sw.js')add(f,readFileSync('src/'+f))
const list=Object.keys(assets).map(k=>k==='/index.html'?'./':'.'+k).filter(k=>!k.endsWith('.zip'))
const stamp=createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0,16)
const sw=readFileSync('src/sw.js','utf8').replace('__BUILD__',stamp).replace('__ASSETS__',JSON.stringify(list))
add('sw.js',Buffer.from(sw))
mkdirSync('dist/server',{recursive:true})
mkdirSync('dist/.openai',{recursive:true})
if(existsSync('.openai/hosting.json'))copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+'\n'+readFileSync('worker.mjs','utf8'))
console.log('Built',Object.keys(assets).length,'assets',stamp)
