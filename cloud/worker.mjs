// Only deploy behind the Sites gateway. It supplies the authenticated account ID.
const json=(value,status=200)=>Response.json(value,{status,headers:{'cache-control':'no-store'}})
async function sync(request,env,path){
 const h=request.headers
 const user=h.get('oai-authenticated-user-id')
 if(!user)return json({error:'请先登录'},401)
 if(request.method!=='POST'||h.get('x-quiz')!=='1'||(h.get('origin')&&h.get('origin')!==new URL(request.url).origin))return json({},403)
 if(path==='/identity')return json({user})
 if(h.get('x-account')!==user)return json({error:'登录账号已切换，请重新打开页面'},403)
 const key='library/'+encodeURIComponent(user)+'.json'
 const base=h.get('x-base')||''
 if(path==='/write'){
   const change=h.get('x-change')
   if(!/^[0-9a-f]{24}$/.test(change||'')||!request.body||!h.get('content-type')?.startsWith('application/json'))return json({},400)
   const length=Number(h.get('content-length'))
   if(length>48*1024*1024)return json({error:'备份超过 48 MB，请减少附件'},413)
   // An atomic conditional write prevents stale or concurrently created libraries replacing each other.
   const condition=new Headers(base?{'if-match':'"'+base+'"'}:{'if-none-match':'*'})
   const saved=await env.BUCKET.put(key,request.body,{onlyIf:condition,customMetadata:{change}})
   if(saved)return json({rev:saved.etag,change})
   const previous=await env.BUCKET.head(key)
   if(previous?.customMetadata?.change===change)return json({rev:previous.etag,change})
   return json({conflict:true},409)
 }
 if(path!=='/read')return json({},404)
 const current=await env.BUCKET.head(key)
 if(!current)return json({empty:true})
 if(current.etag===base)return json({same:true})
 const data=await env.BUCKET.get(key)
 return new Response(data.body,{headers:{'cache-control':'no-store','content-type':'application/json','x-revision':data.etag,'x-change':data.customMetadata.change}})
}
export default {
 async fetch(request,env){
   const path=new URL(request.url).pathname
   if(path==='/identity'||path==='/read'||path==='/write'){
     try{return await sync(request,env,path)}
     catch{return json({error:'暂时无法连接云端'},503)}
   }
   const item=assets[path==='/'?'/index.html':path]
   if(!item||!['GET','HEAD'].includes(request.method))return new Response('Not found',{status:404})
   const [type,encoded]=item
   return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),{headers:{
     'content-type':type,'cache-control':'private, no-cache','x-content-type-options':'nosniff',
     'content-security-policy':"default-src 'self'; connect-src 'self' https:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'",
     'referrer-policy':'no-referrer'
   }})
 }
}
