import {id} from './core.js'
import {seed} from './seed.js'
export const model={state:null,rev:0,uid:null,name:null,status:'连接中',offset:0}
fetch('/cloud-link').then(r=>r.json()).then(info=>{
 if(/^https:\/\/[a-z0-9.-]+\/?$/i.test(info.url))model.cloud=info
}).catch(()=>{})
export const clock=()=>Date.now()+model.offset
export const day=()=>Math.floor((clock()+28800000)/86400000)
export async function api(path,data={}){
 let res=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Quiz':'1'},body:JSON.stringify(data)})
 let result=await res.json()
 if(!res.ok&&res.status!==409)throw Error(result.error||'连接失败')
 if(result.time)model.offset=result.time-Date.now()
 return {...result,conflict:res.status===409}
}
let store=new Promise((ok,no)=>{
 let r=indexedDB.open('shiti',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('queue')
 r.onsuccess=()=>ok(r.result)
 r.onerror=()=>no(r.error)
})
async function cache(op,value){
 const db=await store
 return new Promise((ok,no)=>{
 let table=db.transaction('queue','readwrite').objectStore('queue')
 let r=op==='put'?table.put(value,model.uid):table[op](model.uid)
 r.onsuccess=()=>ok(r.result)
 r.onerror=()=>no(r.error)
 })
}
let pending,busy=false,blocked=null,timer
export async function materialDraft(op,value){
 const db=await store,key='draft'+model.uid
 const old=localStorage[key]
 return new Promise((ok,no)=>{
   const tx=db.transaction('queue',op==='get'?'readonly':'readwrite')
   const s=tx.objectStore('queue')
   const req=op==='put'?s.put(value,key):s[op](key)
   tx.oncomplete=()=>{
     if(op!=='get')localStorage.removeItem(key)
     if(op==='get'&&!req.result&&old){
       try{return ok(JSON.parse(old))}catch{return ok(null)}
     }
     ok(req.result)
   }
   tx.onabort=()=>no(tx.error)
 })
}
function status(s){
 model.status=s
 document.querySelectorAll('.sync').forEach(el=>el.textContent=s)
}
function adopt(data){
 Object.assign(model,{state:data.state||seed(),rev:data.rev,uid:data.uid,name:data.name})
 status(model.name?'已同步':'访客模式')
}
export async function init(data){
 let d=data||await api('load')
 adopt(d)
 pending=await cache('get')
 if(pending){
   if(pending.change===d.change){pending=null;await cache('delete')}
   else {model.state=pending.state;model.rev=pending.rev;flush();return}
 }
 if(!d.state)save()
}
export function save(restore=false){
 pending={rev:model.rev,uid:model.uid,change:id(),state:structuredClone(model.state),restore}
 cache('put',pending).catch(()=>status('离线暂存失败'))
 status('待同步')
 clearTimeout(timer)
 timer=setTimeout(flush,100)
}
export async function flush(){
 if(!pending||busy||blocked)return
 busy=true
 let job=pending,again=false
 try{
   let data=await api('save',job)
   if(data.conflict){
     if(data.change==='timeout'){
       for(let remote of data.state.rounds.filter(r=>r.pendingGrade)){
         let n=model.state.rounds.findIndex(r=>r.id===remote.id)
         if(n>=0)model.state.rounds[n]=remote
         else model.state.rounds.unshift(remote)
       }
       model.rev=data.rev
       save()
       window.dispatchEvent(new Event('remote'))
       return
     }
     blocked=data
     status('版本冲突')
     window.dispatchEvent(new Event('conflict'))
     return
   }
   model.rev=data.rev
   for(let r of data.state.rounds.filter(r=>r.deadline&&!r.end)){
     let local=model.state.rounds.find(t=>t.id===r.id)
     if(local)local.deadline=r.deadline
   }
   if(pending===job){
     pending=null
     await cache('delete')
     if(!pending)status(model.name?'已同步':'访客模式')
   }else{
     pending.rev=model.rev
     pending.state=structuredClone(model.state)
     await cache('put',pending)
     again=true
   }
 }catch(e){status('同步失败');model.error=e.message}
 finally{busy=false;if(again)flush()}
}
export const dirty=()=>!!pending||busy
export function resolveConflict(local){
 let d=blocked
 blocked=null
 if(local){model.rev=d.rev;save()}
 else {pending=null;cache('delete');adopt(d);window.dispatchEvent(new Event('remote'))}
}
export function conflicting(){return blocked}
export async function pull(force=false){
 if(!model.uid||dirty()||blocked)return
 try{
   let check=await api('check')
   if(check.uid!==model.uid){status('账号已切换');return}
   if((force||check.rev!==model.rev)&&!dirty()){
     let data=await api('load')
     if(!dirty()&&data.uid===model.uid&&data.rev>model.rev){adopt(data);window.dispatchEvent(new Event('remote'))}
   }else status(model.name?'已同步':'访客模式')
 }catch{status('连接中断')}
}
setInterval(()=>pending?flush():!document.hidden&&pull(),5500)
addEventListener('online',()=>pending?flush():pull())
addEventListener('focus',()=>pull())
