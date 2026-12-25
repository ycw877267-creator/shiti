import {seed} from './seed.js'
import {$,popup,btn,toast} from './ui.js'
import {readFile} from './text-file.js'
import {icon} from './design.js'

export const model={portable:true,offline:true,readFile,state:null,name:'本机题库',status:'读取中',showStatus,account}
export const clock=()=>Date.now()
export const day=()=>Math.floor((clock()+28800000)/86400000)
export function api(){throw Error('离线版请使用文字或表格导入')}
export const conflicting=()=>null
export function resolveConflict(){}
export async function pull(){}
let tail=Promise.resolve(),revision=0,stored=0
export const dirty=()=>stored!==revision
export const flush=()=>tail
function status(s){
 model.status=s
 document.querySelectorAll('.sync,.saveState').forEach(el=>el.textContent=s)
}
function showStatus(){
 $('#content').insertAdjacentHTML('afterbegin','<button class="deviceLine" data-a="account">'+icon('book',18)+'<span class="saveState"></span><b>备份与恢复</b></button>')
 status(model.status)
}
function account(){
 popup('本机题库','<p>已收录 '+model.state.questions.length+' 道题，保存了 '+model.state.rounds.length+' 轮练习。</p><p>题库、错题和学习记录仅保存在这台设备。换手机或卸载之前，请先导出备份。</p><div class="line wrapline">'+btn('导出备份','export','primary')+btn('恢复备份','restore','outline')+'</div><input hidden type="file" id="backup" accept=".json,application/json"><p class="muted">备份包含题目、图片和学习记录。恢复会替换当前数据。分享安装包不会带上备份。</p>')
}
// Native hosts expose only fixed records, never arbitrary file paths.
async function native(op,key,data=''){
 if(window.Shiti){
   const value=window.Shiti.record(op,key,data)
   if(value==null)throw Error('无法访问应用存储')
   return value
 }
 return window.webkit.messageHandlers.shiti.postMessage({op,key,data})
}
export async function init(){
 const raw=await native('read','library')
 model.state=raw?JSON.parse(raw):seed()
 if(!model.state.questions||!model.state.rounds)throw Error('题库格式错误，原文件已保留')
 window.exportShiti=async data=>{
   try{await native('export','library',JSON.stringify(data))}
   catch{toast('导出失败，请检查存储空间')}
 }
 if(!raw){save();await flush()}else status('已存本机')
}
export function save(){
 const n=++revision
 status('保存中')
 tail=tail.then(async()=>{
   if(n!==revision)return
   await native('write','library',JSON.stringify(model.state))
   stored=n
   if(n===revision)status('已存本机')
 }).catch(()=>{
   status('保存失败')
   toast('未能写入手机，请先导出备份，检查存储空间')
 })
}
export async function materialDraft(op,value){
 if(op==='get'){
   const raw=await native('read','draft')
   return raw?JSON.parse(raw):null
 }
 return native('write','draft',op==='delete'?'':JSON.stringify(value))
}
