import {icon} from './design.js'
import {types} from './core.js'
export const $=s=>document.querySelector(s)
export const esc=s=>String(s??'').replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]))
export const select=(items,current)=>items.map(v=>'<option '+(current===v?'selected':'')+'>'+esc(v)+'</option>').join('')
export const unique=arr=>[...new Set(arr.filter(Boolean))]
export function kindPicker(){
 return '<div class="kindPicker" role="group" aria-label="题型，可多选"><header><span>题型 · 可多选</span><button type="button" data-kind="">全部题型</button></header><div class="kindGrid">'+
   types.map(t=>'<button type="button" data-kind="'+t+'">'+t+'<small></small></button>').join('')+'</div></div>'
}
export function bindKinds(initial,update){
 const picker=$('#popup .kindPicker')
 let selected=initial
 picker.onclick=e=>{
   const button=e.target.closest('[data-kind]')
   if(!button)return
   const t=button.dataset.kind
   selected=!t?[]:selected.includes(t)?selected.filter(v=>v!==t):[...selected,t]
   update(selected)
 }
 return list=>{
   for(const button of picker.querySelectorAll('[data-kind]')){
     const t=button.dataset.kind,active=t?selected.includes(t):!selected.length
     button.setAttribute('aria-pressed',String(active))
     if(!t)continue
     const count=list.filter(q=>q.type===t).length
     button.querySelector('small').textContent=count
     button.disabled=!count&&!active
   }
 }
}
export function btn(label,act,cls='',data='',ic=''){
 const names={menu:'导航菜单',themes:'外观主题',settings:'偏好设置',flag:'标记题目',favorite:'收藏题目',close:'关闭',edit:'编辑题目',star:'收藏',up:'上移',down:'下移',removePart:'移除材料',searchAll:'全局搜索',go:data}
 const hint=names[act]&&cls.includes('iconbtn')?' title="'+esc(names[act])+'" aria-label="'+esc(names[act])+'"':''
 return '<button type="button" class="'+cls+'" data-a="'+act+'" data-v="'+esc(data)+'"'+hint+'>'+(ic?icon(ic,18):'')+label+'</button>'
}
export const dialog=()=>$('#popup')
export function popup(title,html,cls=''){
 let d=dialog()
 if(d.contains($('#toast')))document.body.append($('#toast'))
 d.className=cls
 d.innerHTML='<header><h2>'+esc(title)+'</h2>'+btn(icon('close'),'close','iconbtn')+'</header><div class="dialogbody">'+html+'</div>'
 if(!d.open)d.showModal()
 d.scrollTop=0
}
export const close=()=>dialog().close()
let toastTimer
export function toast(s){
 let t=$('#toast')
 ;(dialog().open?dialog():document.body).append(t)
 t.textContent=s;t.classList.add('show');clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>{t.classList.remove('show');document.body.append(t)},3300)
}
export function download(name,data){
 if(window.exportShiti)return window.exportShiti(data)
 let a=document.createElement('a')
 a.download=name;a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export const field=(title,content)=>'<label><span>'+title+'</span>'+content+'</label>'
export const input=(key,val='',place='',extra='')=>'<input id="'+key+'" value="'+esc(val)+'" placeholder="'+esc(place)+'" '+extra+'>'
export const empty=(s,action='')=>'<div class="empty">'+icon('folder',34)+'<p>'+esc(s)+'</p>'+action+'</div>'
