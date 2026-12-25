const get=id=>document.getElementById(id)
const area=get('text')
function update(){
 const nums=[...new Set([...area.value.matchAll(/^\s*(?:第\s*)?(\d{1,5})\s*[题.、．)）]/gm)].map(m=>+m[1]))].sort((a,b)=>a-b)
 const gaps=nums.filter((n,i)=>i&&n-nums[i-1]>1)
 get('count').textContent='识别题号 '+nums.length+' 个'+(gaps.length?'，请检查第 '+gaps.join('、')+' 题之前是否有遗漏':'')
 chrome.storage.local.set({material:area.value})
}
chrome.storage.local.get('material').then(d=>{area.value=d.material||'';update()})
area.oninput=update
async function capture(append){
 try{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
  const pages=await chrome.scripting.executeScript({target:{tabId:tab.id,allFrames:true},func:()=>({selection:String(window.getSelection()).trim(),visible:document.body?.innerText?.trim()})})
  const material=pages.map(p=>p.result?.selection).filter(Boolean).join('\n')||pages.map(p=>p.result?.visible).filter(Boolean).join('\n')
  if(!material)throw Error()
  if(!append&&area.value&&!confirm('替换已收录的内容？'))return
  area.value=append?area.value+'\n'+material:material
  update()
  get('msg').textContent='已收录，请核对后复制。'
 }catch{get('msg').textContent='当前页面无法读取，请使用手动复制或截图。'}
}
get('capture').onclick=()=>capture(false)
get('append').onclick=()=>capture(true)
get('copy').onclick=async()=>{await navigator.clipboard.writeText(area.value);get('msg').textContent='请在拾题的网页收录入口粘贴。'}
get('clear').onclick=()=>{area.value='';update()}
