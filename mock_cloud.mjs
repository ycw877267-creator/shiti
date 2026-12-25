// Local test double for the object store and the Sites identity gateway. Only loopback.
import worker from './cloud/dist/server/index.js'
import http from 'node:http'
import assert from 'node:assert/strict'
const objects=new Map()
const env={BUCKET:{
 async head(key){return objects.get(key)},
 async get(key){return objects.get(key)},
 async put(key,bytes,{onlyIf,customMetadata}){
   const body=await new Response(bytes).arrayBuffer()
   const current=objects.get(key)
   if(onlyIf.get('if-none-match')==='*'?!!current:onlyIf.get('if-match')!=='"'+current?.etag+'"')return null
   const next={body,etag:crypto.randomUUID(),customMetadata}
   objects.set(key,next)
   return next
 }
}}
const post=(path,headers)=>worker.fetch(new Request('http://localhost/'+path,{method:'POST',headers:{'x-quiz':'1',...headers}}),env)
assert.equal((await post('identity',{})).status,401)
assert.equal((await post('read',{'oai-authenticated-user-id':'test','x-account':'wrong'})).status,403)
const server=http.createServer(async(req,res)=>{
 const headers={...req.headers,'oai-authenticated-user-id':req.headers['x-mock-user']||'test'}
 if(headers['oai-authenticated-user-id']==='anonymous')delete headers['oai-authenticated-user-id']
 let body
 if(req.method==='POST'){
  const parts=[]
  for await(const b of req)parts.push(b)
  body=Buffer.concat(parts)
 }
 const r=await worker.fetch(new Request('http://'+headers.host+req.url,{method:req.method,headers,body}),env)
 res.writeHead(r.status,Object.fromEntries(r.headers))
 res.end(Buffer.from(await r.arrayBuffer()))
})
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port))
process.stdin.resume()
process.stdin.on('end',()=>process.exit())
