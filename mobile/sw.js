// Precache the public application shell only. Never store API or login responses.
const version='shiti-shell-__BUILD__'
const assets=__ASSETS__
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const store=await caches.open(version)
 await Promise.all(assets.map(async path=>{
   const url=new URL(path,self.registration.scope)
   const r=await fetch(url,{cache:'reload',redirect:'error'})
   if(!r.ok||r.type!=='basic'||(path!=='./'&&r.headers.get('content-type')?.includes('text/html')))throw Error(path)
   if(path==='./'&&!(await r.clone().text()).includes('id="shell"'))throw Error('login')
   await store.put(url,r)
 }))
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('shiti-shell-')&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||u.origin!==self.location.origin)return
 const path=u.pathname==='/index.html'?'./':'.'+u.pathname
 if(!assets.includes(path))return
 e.respondWith((async()=>{
   const store=await caches.open(version)
   return await store.match(new URL(path,self.registration.scope))||fetch(e.request)
 })())
})
