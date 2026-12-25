import {installButton,bindInstall,landing} from './install.js'
import {id} from './core.js'
import {seed} from './seed.js'
import {btn,$,popup,toast} from './ui.js'
import {icon} from './design.js'
import {readFile} from './text-file.js'

export const model={portable:true,readFile,account,showStatus,state:null,name:'随身题库',status:'读取中'}
export const clock=()=>Date.now()
export const day=()=>Math.floor((clock()+28800000)/86400000)
export function api(){throw Error('此功能需要电脑版')}
let db,version=0,queue=Promise.resolve(),error=false,conflict=null,copy
let base='',user='',change='',busy=false,timer,failed=false
let shell=navigator.serviceWorker?'准备离线资源…':'请联网打开'
function update(){
 const summary=model.status+' · '+(shell==='离线就绪'&&localStorage.offlineUser!==user?'仅联网访问':shell)
 document.querySelectorAll('.deviceInfo').forEach(el=>el.textContent=summary)
 document.querySelectorAll('.sync').forEach(el=>el.textContent=model.status)
}
function status(label){model.status=label;update()}
async function prepareOffline(){
 if(!navigator.serviceWorker)return
 try{
   if(!navigator.serviceWorker.controller)await navigator.serviceWorker.register('./sw.js')
   else navigator.serviceWorker.register('./sw.js').catch(()=>{})
   await navigator.serviceWorker.ready
   shell='离线就绪'
 }catch{shell='未缓存，请联网重试'}
 update()
}
function lock(){
 if(!model.state)return
 document.body.hidden=true
 location.reload()
}
addEventListener('storage',e=>{
 if(e.key==='sessionOwner'&&user&&e.newValue!==user)lock()
})
export function showStatus(){
 $('#content').insertAdjacentHTML('afterbegin','<div class="deviceActions"><button class="deviceLine" data-a="account">'+icon('cloud',17)+'<span class="deviceInfo"></span><b>同步与迁移</b></button>'+installButton()+'<button id="shareApp">分享</button></div>')
 bindInstall()
 update()
}
export function account(){
 popup('同步与迁移','<p class="deviceInfo"></p><p>在手机和电脑打开同一网址，用自己的 ChatGPT 账号登录。联网后自动同步，切换设备前请等到显示「已同步」。</p>'+
 '<div class="line wrapline"><button class="outline" id="syncNow">立即同步</button><a target="_top" href="/signin-with-chatgpt?return_to=%2F">重新登录</a></div>'+
 '<hr><h3>从原电脑版迁移</h3><p>在原电脑版「偏好设置」中导出备份。用电脑打开此网址，读取 JSON 文件并确认替换。只需导入一次，手机会自动收到。</p><div class="line wrapline">'+btn('读取备份','restore','primary')+btn('导出备份','export','outline')+'</div><input hidden type="file" id="backup">'+
 '<p class="muted">确认替换会同步至你的其他设备，不会更改原电脑本地版。题库和练习会保存在你的账号和此设备。使用公用设备时请勿开启离线访问。</p>'+
 '<hr><label class="check"><input type="checkbox" id="remember" '+(localStorage.offlineUser===user?'checked':'')+'>允许此设备断网后打开我的题库</label><p class="muted">仅在本人设备开启。断网时，使用这台设备的人也能打开缓存的题库。</p><a id="signOut" href="/signout-with-chatgpt?return_to=%2F" target="_top">退出此账号</a><hr><h3>添加到主屏幕</h3><p>iPhone 用 Safari 的分享菜单，安卓用浏览器菜单，选择「添加到主屏幕」或「安装应用」。从新图标联网打开一次，等首页显示「离线就绪」再断网。</p>')
 update()
 $('#syncNow').onclick=()=>{ $('#popup').close();sync() }
 $('#remember').onchange=e=>{
   if(e.target.checked){localStorage.offlineUser=user;navigator.storage?.persist?.().catch(()=>{})}
   else localStorage.removeItem('offlineUser')
   update()
 }
 $('#signOut').onclick=e=>{
   if(dirty()||conflict||busy){e.preventDefault();toast('请等进度同步完成后再退出');return}
   localStorage.removeItem('offlineUser');localStorage.removeItem('sessionOwner')
   document.body.hidden=true
 }
}
// Read and compare the revision in the same transaction as the write.
function transaction(key,op='get',value){
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('records',op==='get'?'readonly':'readwrite')
   const store=tx.objectStore('records')
   let result
   if(op==='commit'){
     const req=store.get(key)
     req.onsuccess=()=>{
       if((req.result?.version||0)!==version){result={conflict:req.result};return}
       result={version:version+1}
       store.put({...result,...value},key)
     }
   }else{
     const req=op==='put'?store.put(value,key):store[op](key)
     req.onsuccess=()=>result=req.result
   }
   tx.oncomplete=()=>resolve(result)
   tx.onabort=()=>reject(tx.error||Error('未保存'))
 })
}
export const materialDraft=(op,value)=>transaction('draft:'+user,op,value)

const library=()=>'library:'+user
async function request(path,headers={},body){
 const res=await fetch('/'+path,{method:'POST',cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(20000),
   headers:{'x-quiz':'1','content-type':'application/json','x-account':user,'x-base':base,...headers},body})
 if(res.status===401||res.status===403||res.type==='opaqueredirect'||res.headers.get('content-type')?.includes('text/html'))throw Object.assign(Error('请重新登录'),{auth:true})
 if(!res.ok&&res.status!==409)throw Error(res.status===413?'数据过大，请导出备份':'服务暂不可用')
 return res
}
async function read(){
 const res=await request('read')
 const rev=res.headers.get('x-revision')
 const data=await res.json()
 if(!rev){
   if(data.same||data.empty)return data
   throw Error('读取异常')
 }
 if(data.version!==1||!Array.isArray(data.questions)||!Array.isArray(data.rounds))throw Error('云端数据异常')
 return {state:data,base:rev,change:res.headers.get('x-change')}
}
function block(remote){
 conflict=remote
 status('版本冲突')
 window.dispatchEvent(new Event('conflict'))
}
function persist(){
 const entry={state:model.state,base,change}
 copy=entry
 queue=queue.then(async()=>{
   if(conflict)return
   const result=await transaction(library(),'commit',entry)
   if(result.conflict)return block({...result.conflict,localTab:true})
   version=result.version
   if(copy===entry){copy=null;error=false}
 }).catch(()=>{
   error=true
   status('保存失败，请导出备份')
   toast('本机写入失败，请先导出备份再检查可用空间')
 })
 return queue
}
export async function init(){
 prepareOffline()
 db=await new Promise((resolve,reject)=>{
   const r=indexedDB.open('shiti-pocket',1)
   r.onupgradeneeded=()=>r.result.createObjectStore('records')
   r.onsuccess=()=>resolve(r.result)
   r.onerror=()=>reject(r.error)
 })
 try{
   user=(await request('identity').then(r=>r.json())).user
   if(!user)throw Object.assign(Error('请重新登录'),{auth:true})
   if(localStorage.offlineUser!==user)localStorage.removeItem('offlineUser')
   localStorage.sessionOwner=user
 }catch(e){
   if(e.auth){
     localStorage.removeItem('offlineUser')
     localStorage.removeItem('sessionOwner')
   }
   if(e.auth||navigator.onLine||!localStorage.offlineUser||localStorage.sessionOwner!==localStorage.offlineUser){
     landing(e.auth?undefined:'请联网登录。若想离线练习，可在登录后进入「同步与迁移」开启离线访问。')
     return false
   }
   user=localStorage.offlineUser
 }
 const saved=await transaction(library())
 if(saved){
   version=saved.version;base=saved.base;change=saved.change;model.state=saved.state
   status(change?'本机待同步':'正在同步')
   setTimeout(sync,0)
 }else{
   let remote
   try{remote=await read()}catch(e){landing('未能读取云端题库，请检查连接后重试。');return false}
   base=remote.base||''
   model.state=remote.state||seed()
   await persist()
   if(!error&&!conflict)status(remote.state?'已同步':'已连接云端')
 }
 setInterval(()=>{if(!document.hidden)sync()},8000)
 addEventListener('focus',recheck)
 addEventListener('pageshow',e=>{if(e.persisted)recheck()})
 addEventListener('online',sync)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)recheck();else if(change)sync()})
}
async function recheck(){
 if(user!==localStorage.sessionOwner)return lock()
 if(navigator.onLine){
   try{if((await request('identity').then(r=>r.json())).user!==user)return lock()}
   catch(e){if(e.auth)return lock()}
 }
 sync()
}
export function save(){
 change=id()
 status(conflict?'版本冲突':'本机待同步')
 persist()
 clearTimeout(timer)
 timer=setTimeout(sync,400)
}
async function sync(){
 if(busy||conflict||!model.state||error||(!change&&$('dialog[open]')))return
 busy=true
 const sending=change
 let retry=false
 try{
   await queue
   if(conflict||error||copy||change!==sending)return
   if(!navigator.onLine)throw Error('offline')
   if(sending){
     const r=await request('write',{'x-change':sending},JSON.stringify(model.state))
     if(r.status!==409){
       const ack=await r.json()
       if(!ack.rev||ack.change!==sending)throw Error('同步响应异常')
       base=ack.rev
       if(change===sending)change=''
       await persist()
       retry=!!change
       return
     }
   }
   const remote=await read()
   if(conflict||change!==sending||(!sending&&$('dialog[open]')))return
   if(remote.state){
     if(change&&remote.change!==change)return block(remote)
     base=remote.base;change=''
     model.state=remote.state
     await persist()
     if(!conflict)window.dispatchEvent(new Event('remote'))
   }else if(remote.empty&&base)throw Error('云端暂无记录，请先备份')
   else if(change)throw Error('暂未同步')
 }catch(e){
   failed=true
   if(e.auth){lock();return}
   const detail=['TypeError','TimeoutError','AbortError'].includes(e.name)||e.message==='offline'?'离线':e.message
   if(!conflict&&!error)status((change?'待同步 · ':'')+detail)
   return
 }finally{
   busy=false
   if(!failed&&!conflict&&!error)status(change?'本机待同步':base?'已同步':'已连接云端')
   failed=false
   if(retry||change&&change!==sending)setTimeout(sync,50)
 }
}
export const flush=sync
export const pull=sync
export const dirty=()=>!!copy||error||!!change
export const conflicting=()=>conflict
export function resolveConflict(local){
 if(!conflict)return
 const other=conflict
 conflict=null
 base=other.base
 if(other.localTab)version=other.version
 if(local)save()
 else{
   change=other.localTab?other.change:''
   model.state=other.state
   status(change?'本机待同步':'已同步')
   persist().then(sync)
   window.dispatchEvent(new Event('remote'))
 }
}
addEventListener('beforeunload',e=>{if(copy||error){e.preventDefault();e.returnValue=true}})
