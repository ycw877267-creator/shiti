import {$,popup,toast,esc} from './ui.js'

let promptEvent
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true
const apple=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
addEventListener('beforeinstallprompt',e=>{
 e.preventDefault()
 promptEvent=e
})
addEventListener('appinstalled',()=>{
 promptEvent=null
 $('#installApp')?.remove()
 toast('拾题已安装')
})
export function installButton(){
 if(standalone())return ''
 return '<button type="button" id="installApp">安装到桌面</button>'
}
function installSteps(){
 const ios='<h3>iPhone / iPad</h3><p>用 Safari 打开网址，点「分享」再选「添加到主屏幕」。如果有「作为网页 App 打开」，请将它打开。</p>'
 const android='<h3>安卓</h3><p>在 Chrome 或 Edge 中打开网址，点浏览器菜单，选择「安装应用」或「添加到主屏幕」。</p>'
 popup('安装拾题','<div class="installSteps"><img width="56" height="56" src="/icon192.png" alt=""><div><h3>拾题</h3><small>独立窗口 · 从桌面打开</small></div></div>'+(apple?ios+android:android+ios)+'<p class="muted">微信等内置浏览器可能没有安装选项，请复制网址到系统浏览器。安装后从新图标登录一次。</p><footer><button class="outline" id="copyInstall">复制网址</button></footer>')
 $('#copyInstall').onclick=copyLink
}
async function copyLink(){
 const url=location.origin+'/'
 try{await navigator.clipboard.writeText(url);toast('已复制网址')}
 catch{prompt('请复制以下网址',url)}
}
export function bindInstall(){
 const install=$('#installApp')
 if(install)install.onclick=async()=>{
   if(!promptEvent)return installSteps()
   const event=promptEvent
   promptEvent=null
   try{await event.prompt();await event.userChoice}catch{installSteps()}
 }
 const share=$('#shareApp')
 if(share)share.onclick=async()=>{
   if(!navigator.share)return copyLink()
   try{await navigator.share({title:'拾题 · 随身题库',url:location.origin+'/'})}
   catch(e){if(e.name!=='AbortError')copyLink()}
 }
}
export function landing(message='登录你的账号，在手机和电脑上接着练习。'){
 const root=$('#shell')
 root.innerHTML='<section class="welcome"><div class="introCard"><div class="introArt"><img src="/icon192.png" alt="" width="68" height="68"><span>拾题</span></div><div class="introText"><h1>随身题库</h1><p>'+esc(message)+'</p><a class="primary signIn" href="/signin-with-chatgpt?return_to=%2F" target="_top">使用 ChatGPT 登录</a><div class="introLinks">'+installButton()+'<button id="retry">重试连接</button></div><small>每个账号独立保存题库、错题和练习记录。分享网址不会发送你的题目。</small></div></div></section>'
 $('#retry').onclick=()=>location.reload()
 bindInstall()
}
