import {openEditor} from './question-editor.js'
import {bankNames as namesFor,bankSubject,replaceQuestions} from './library.js'
import {columns,header,mapTable,remap,readParts,matchKey,sourceLink} from './sources.js'
import {panel,assist} from './assist.js'
import {parse,id,letters,types,options,issue,setAnswer,display,answerMap,fingerprint,normal,objective} from './core.js'
import {model as m,api,save,materialDraft} from './sync.js'
import {icon} from './design.js'
import {$,esc,field,input,select,unique,btn,popup,close,toast,dialog} from './ui.js'
let batch,tab,parts,preview,focusPart,crop,pending=0,rev
const qs=()=>m.state.questions
const bankNames=()=>namesFor(m.state)
const tabs=['粘贴文本','文件 / 截图','网页收录','补充答案']
const saveMeta=()=>{for(let k of ['bank','source','subject','chapter'])if($('#'+k))batch[k]=$('#'+k).value.trim()}
const meta=()=>'<div class="four">'+field('题库名称',input('bank',batch.bank,'输入或选择题库','list="bankList"')+'<datalist id="bankList">'+select(bankNames())+'</datalist>')+field('来源作业',input('source',batch.source,'如 第一周作业','list="srcList"')+'<datalist id="srcList">'+select(unique(qs().flatMap(q=>[q.source,...q.sources||[]])))+'</datalist>')+field('科目',input('subject',batch.subject,'可选'))+field('章节',input('chapter',batch.chapter,'可选'))+'</div>'
const sample='1.【单选题】地球的天然卫星是？\nA. 月球 B. 金星 C. 火星\n我的答案：B\n正确答案：A\n解析：月球是地球唯一的天然卫星。\n\n2.【判断题】水星离太阳最近。\n答案：正确'

let aiText='',generation=0,assistBusy=false
const steps=n=>'<div class="steps">'+['添加材料','核对题目','完成入库'].map((v,i)=>'<span class="'+(n===i?'here':n>i?'past':'')+'"><b>'+(n>i?icon('check',14):i+1)+'</b>'+v+'</span>').join('<i></i>')+'</div>'
export async function openImport(bank='',step=0,source=''){
 generation++
 batch={bank,source,subject:bankSubject(m.state,bank),chapter:''}
 parts=[];tab=step;preview=[];pending=0;aiText='';assistBusy=false
 const draft=await materialDraft('get')
 if(draft&&confirm('继续上次暂存的材料？')){
   batch=draft.batch;parts=draft.parts;tab=draft.tab
   for(const p of parts)if(p.table&&p.header==null)mapTable(p)
 }
 draw()
}
function draw(){
 let lead=[
  '<div class="pastearea"><textarea id="paste" rows="7" placeholder="在这里粘贴学习通作业、普通题库或带表头的 Excel 行。也可以用 Ctrl + V 粘贴截图。"></textarea><div class="line">'+btn('填入示例','sample','text')+btn('追加一页','append','text','','plus')+'</div></div>',
  '<label class="drop">'+icon('folder',30)+'<b>拖入文件，或点击选择</b><small>可多选文档、表格和截图，也可粘贴图片</small><small>TXT · DOCX · XLSX · CSV · TSV · PDF · JPG · PNG · WebP</small><input id="files" hidden type="file" multiple accept=".txt,.xlsx,.csv,.tsv,.docx,.pdf,image/*"></label><div class="filehint"><a href="/template.xlsx" download>下载 Excel 模板</a><small>默认由拾题服务器本地识别，请先遮盖个人信息。</small></div>',
  '<div class="hint">电脑端可用<a href="/extension.zip" download>网页收录扩展</a>。解压后，在浏览器扩展管理中开启开发者模式，加载已解压的文件夹。打开有权查看的作业，选中题目后点击扩展，手动翻页追加，复制到下方。手机端可使用截图。</div><textarea id="paste" rows="6" placeholder="粘贴已收录的题目"></textarea>'+btn('追加当前页','append','text','','plus'),
  '<div class="hint">选择原题库和来源作业，按原题号匹配。只填写能确定的答案，重复题号和冲突会单独提示。</div><textarea id="paste" rows="5" placeholder="1. B&#10;2. AC&#10;5. 正确"></textarea><label class="keyfile">上传 TXT、CSV 或 Excel 答案表<input type="file" id="keyfile" accept=".txt,.csv,.tsv,.xlsx"></label>'
 ][tab]
 if(m.portable){
   if(tab===0)lead=lead.replace('也可以用 Ctrl + V 粘贴截图。','可用手机相册提取图片文字后粘贴。')
   if(tab===1)lead='<label class="drop">'+icon('folder',30)+'<b>选择文字文件或表格</b><small>TXT · CSV · TSV</small><input id="files" hidden type="file" multiple accept=".txt,.csv,.tsv"></label><p class="muted">文档和截图识别请用电脑版。也可以用手机相册提取文字后粘贴。</p>'
   if(tab===2)lead='<div class="hint">复制有权查看的作业文字，分多次粘贴。每页完成后点「追加当前页」。</div><textarea id="paste" rows="6" placeholder="在此粘贴题目"></textarea>'+btn('追加当前页','append','text','','plus')
   if(tab===3)lead=lead.replace('、CSV 或 Excel',' 或 CSV').replace(',.xlsx','')
 }
 popup('导入题目',steps(0)+meta()+'<div class="tabs">'+tabs.map((t,i)=>btn(icon(['edit','folder','screen','check'][i],17)+t,'tab',tab===i?'active':'',i)).join('')+'</div>'+lead+'<div id="parts"></div>'+(tab===3?'':panel())+'<footer><small id="busy" role="status"></small>'+btn('暂存材料','stash','outline')+btn(tab===3?'匹配答案':'解析并核对','parse','primary','','arrow')+'</footer>','wide intake')
 const picker=$('#files')||$('#keyfile')
 if(picker)picker.onchange=e=>{const files=[...e.target.files];e.target.value='';readFiles(files)}
 $('#bank').oninput=()=>{
   const q=qs().find(q=>q.bank===$('#bank').value)
   if(q&&!$('#subject').value)$('#subject').value=q.subject||''
   const sources=unique(qs().filter(t=>t.bank===$('#bank').value).flatMap(t=>[t.source,...t.sources||[]]))
   $('#srcList').innerHTML=select(sources)
   if(tab===3&&!$('#source').value&&sources.length===1)$('#source').value=sources[0]
 }
 $('#bank').oninput()
 const body=$('.intake .dialogbody')
 if($('#paste'))$('#paste').oninput=materialCount
 dialog().addEventListener('close',()=>{const key=body.querySelector('#apiKey');if(key)key.value=''},{once:true})
 body.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();body.classList.add('dragging')}}
 body.ondragleave=()=>body.classList.remove('dragging')
 body.ondrop=e=>{
   body.classList.remove('dragging')
   if(e.dataTransfer.files.length){e.preventDefault();receive([...e.dataTransfer.files])}
 }
 body.onpaste=e=>{
   const files=[...e.clipboardData.files]
   if(files.length){e.preventDefault();receive(files);return}
   if(e.target.id==='paste'&&tab!==3){
     const text=e.clipboardData.getData('text/plain')
     if(text.includes('\t')&&text.split(/\r?\n/)[0].split('\t').some(s=>header(s)==='题干')){
       e.preventDefault()
       receive([new File([text],'粘贴表格.tsv',{type:'text/tab-separated-values'})])
     }
   }
 }
 partView()
}
function receive(files){
 if(tab!==3&&tab!==1){saveMeta();append();tab=1;draw()}
 return readFiles(files)
}
function append(){
 let v=$('#paste')?.value.trim()
 if(v){parts.push({name:tab===3?'答案表':'粘贴 '+(parts.length+1),text:v,key:tab===3});$('#paste').value=''}
}
async function runAssist(){
 if(assistBusy||pending)return
 saveMeta();append();partView()
 if(!batch.bank)return toast('请先填写题库名称')
 const items=parts.filter(p=>!p.key),source=items.map(p=>p.text).join('\n')
 const serial=generation
 const owner=$('#apiInfo')
 assistBusy=true
 try{
  const response=await assist(source)
  if(!response||generation!==serial||!owner.isConnected||!dialog().open)return
  if(source!==parts.filter(p=>!p.key).map(p=>p.text).join('\n')||$('#paste')?.value.trim())throw Error('材料发生变化，请重新整理')
  aiText=response
  check(true)
 }catch(error){
  if(owner.isConnected)owner.textContent=error instanceof TypeError?'连接失败，请检查跨域支持或使用本地解析。':error.message
 }finally{if(generation===serial)assistBusy=false}
}
function materialCount(){
 const count=parts.filter(p=>!!p.key===(tab===3)).length+Number(!!$('#paste')?.value.trim())
 $('#busy').textContent=pending?'正在处理材料…':count?'已添加 '+count+' 份材料':'等待添加材料'
}
function partView(){
 if(!$('#parts'))return
 $('.intake [data-a="parse"]').disabled=!!pending
 materialCount()
 $('#parts').innerHTML=parts.map((p,i)=>!!p.key!==(tab===3)?'':'<div class="sourcebox"><header><b>'+esc(p.name)+(p.recognizing?' · 识别中…':'')+'</b><div class="line">'+btn('↑','up','iconbtn',i)+btn('↓','down','iconbtn',i)+btn(icon('close',17),'removePart','iconbtn',i)+'</div></header>'+
 (p.img?'<img src="'+p.img+'"><div class="line">'+btn('旋转','rotate','outline',i)+btn('裁剪','crop','outline',i)+btn('重新识别','ocr','outline',i)+'</div>':'')+
 (p.table?'<details '+(!p.mapping.includes('题干')?'open':'')+'><summary>调整列名映射</summary><div class="four">'+p.table[p.header].map((t,j)=>field(esc(t),'<select data-map="'+i+'-'+j+'">'+select(columns,p.mapping[j])+'</select>')).join('')+'</div></details>':'')+
 (p.error?'<p class="danger">'+esc(p.error)+'</p>':'')+'<textarea data-part="'+i+'" rows="5" placeholder="核对或补录文字">'+esc(p.text)+'</textarea></div>').join('')
 document.querySelectorAll('[data-part]').forEach(el=>el.oninput=()=>parts[+el.dataset.part].text=el.value)
 document.querySelectorAll('[data-map]').forEach(el=>el.onchange=()=>{let [i,j]=el.dataset.map.split('-');let p=parts[i];p.mapping[j]=el.value;remap(p);document.querySelector('[data-part="'+i+'"]').value=p.text})
}
const dataURL=f=>new Promise((ok,no)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)})
async function bitmap(src){
 let im=new Image();im.src=src;await im.decode();return im
}
async function convert(src,rotate=false){
 let im=await bitmap(src),c=document.createElement('canvas'),scale=Math.min(1,2400/im.width,30000/im.height,Math.sqrt(32000000/(im.width*im.height)))
 c.width=(rotate?im.height:im.width)*scale;c.height=(rotate?im.width:im.height)*scale
 let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)
 if(rotate){ctx.translate(c.width,0);ctx.rotate(Math.PI/2)}
 ctx.scale(scale,scale);ctx.drawImage(im,0,0)
 return c.toDataURL('image/jpeg',.9)
}

async function ocr(p){
 const serial=generation
 if(p.recognizing)return
 p.recognizing=true
 pending++;partView()
 const before=p.text||''
 try{
  const data=await api('ocr',{data:p.img.split(',')[1]})
  if((p.text||'')===before&&data.text)p.text=data.text
  p.error=data.text?'':'未识别到文字，请裁剪重试或手动填写'
 }catch(e){p.error=e.message}
 finally{
  delete p.recognizing
  if(generation===serial){pending--;partView()}
 }
}
function keyText(page){
 if(!page.table)return page.text
 const first=page.table[0].map(header)
 const n=first.indexOf('题号'),a=first.indexOf('答案')
 if(n<0||a<0){
   if(!page.table.every(r=>r.length===2&&/^\d+$/.test(r[0])))throw Error('答案表需要题号和答案两列')
   return page.table.map(r=>r.join('. ')).join('\n')
 }
 return page.table.slice(1).map(r=>r[n]+'. '+r[a]).join('\n')
}
async function readFiles(files){
 const own=parts, keys=tab===3, serial=generation
 if(!files.length)return
 if(!$('#bank').value.trim()&&!keys&&files.length===1&&!files[0].type.startsWith('image/')){
   $('#bank').value=files[0].name.replace(/\.[^.]+$/,'')
   $('#bank').oninput()
 }
 pending++;partView()
 try{
  for(const f of files){
   if(own!==parts)break
   try{
    if(f.size>34*1024*1024)throw Error('单个文件超过 34 MB，请分批上传')
    const doc=id(), data=m.portable?null:await dataURL(f)
    const pages=m.portable?await m.readFile(f):f.type.startsWith('image/')?[{img:await convert(data)}]:(await api('extract',{name:f.name,data:data.split(',')[1]})).pages
    if(!pages.length)throw Error('未读到有效内容')
    for(let [j,p] of pages.entries()){
     if(own!==parts)break
     p.name=f.name+' · '+(p.name||j+1)
     if(keys){
       if(p.img)throw Error('请用文字或表格补答案')
       p={name:p.name,text:keyText(p),key:true}
     }else{
       if(!f.type.startsWith('image/'))p.doc=doc
       if(p.table)mapTable(p)
     }
     own.push(p)
     if(p.img)await ocr(p)
     partView()
    }
   }catch(e){own.push({name:f.name,text:'',key:keys,error:e.message+'，可改用粘贴'})}
  }
 }finally{
  if(serial===generation){pending--;partView()}
 }
}
async function cropPage(v){
 saveMeta();append();focusPart=parts[v]
 let im=await bitmap(focusPart.img)
 popup('拖动框选保留范围','<canvas class="cropper"></canvas><footer>'+btn('返回','backImport','outline')+btn('应用并识别','useCrop','primary')+'</footer>')
 let c=$('.cropper'),ctx=c.getContext('2d'),start=null
 c.width=im.width;c.height=im.height;ctx.drawImage(im,0,0);crop=null
 function pt(e){let r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]}
 c.onpointerdown=e=>{start=pt(e);c.setPointerCapture(e.pointerId)}
 c.onpointermove=e=>{
  if(!start)return
  let [x,y]=pt(e),[a,b]=start
  crop=[Math.min(a,x),Math.min(b,y),Math.abs(x-a),Math.abs(y-b)]
  ctx.drawImage(im,0,0);ctx.fillStyle='#0007';ctx.fillRect(0,0,c.width,c.height)
  ctx.drawImage(im,...crop,...crop)
 }
 c.onpointerup=()=>start=null
}
async function useCrop(){
 if(!crop||crop[2]<10||crop[3]<10)return toast('请先框选范围')
 let c=document.createElement('canvas');c.width=crop[2];c.height=crop[3]
 c.getContext('2d').drawImage(await bitmap(focusPart.img),...crop,0,0,c.width,c.height)
 focusPart.img=c.toDataURL('image/jpeg',.92);draw();await ocr(focusPart)
}

function editor(q,i){
 return '<div class="two">'+field('题型','<select id="type'+i+'">'+select(types,q.type)+'</select>')+field('原题号',input('num'+i,q.num))+'</div>'+field('题干','<textarea rows="3" id="stem'+i+'">'+esc(q.stem)+'</textarea>')+
 field('选项（每行一个，判断题自动生成）','<textarea rows="3" id="opts'+i+'">'+esc(q.opts.map(o=>o.text).join('\n'))+'</textarea>')+
 field('标准答案',input('ans'+i,display(q)||q.raw,'如 B、AC、正确，留空待补'))+'<div class="choicekeys" id="chips'+i+'"></div>'+field('解析','<textarea id="note'+i+'">'+esc(q.note)+'</textarea>')+
 (q.mine||q.mark?'<small>我的答案 '+esc(q.mine)+'　批改 '+esc(q.mark)+'</small>':'')+
 (q.pic?'<img class="attachment" src="'+esc(q.pic)+'"><label class="check"><input type="checkbox" id="detach'+i+'">移除题图</label>':'')+
 (parts.some(p=>p.img)?field('附加题图（默认不保存原始截图）','<select id="img'+i+'"><option value="">不添加</option>'+parts.map((p,j)=>p.img?'<option value="'+j+'">'+esc(p.name)+'</option>':'').join('')+'</select>'):'')
}
function renderChips(i){
 const type=$('#type'+i).value
 const selected=$('#ans'+i).value.toUpperCase()
 const labels=type==='判断'?['正确','错误']:objective({type})?[...letters.slice(0,$('#opts'+i).value.split('\n').filter(t=>t.trim()).length)]:[]
 $('#chips'+i).innerHTML=labels.map(k=>btn(k,'chooseKey',selected.includes(k)?'active':'',i+'-'+k)).join('')
}
function chooseKey(value){
 const [i,key]=value.split('-')
 const el=$('#ans'+i),multi=$('#type'+i).value==='多选'
 const chosen=multi?new Set(el.value.toUpperCase().match(/[A-Z]/g)||[]):new Set()
 if(chosen.has(key))chosen.delete(key)
 else chosen.add(key)
 el.value=[...chosen].sort().join('')
 el.dispatchEvent(new Event('input',{bubbles:true}))
}
function collect(q,i){
 let val=k=>$('#'+k+i).value.trim(),type=val('type')
 let opts=options(type==='判断'?['正确','错误']:['单选','多选'].includes(type)?val('opts').split('\n'):[],q.opts)
 if(!objective({type})&&val('opts'))opts=options(val('opts').split('\n'),q.opts)
 let updated={...q,type,opts,stem:val('stem'),note:val('note'),num:val('num'),warn:''}
 if($('#detach'+i)?.checked)delete updated.pic
 if($('#img'+i)?.value)updated.pic=parts[$('#img'+i).value].img
 return setAnswer(updated,val('ans'))
}
export function editQuestion(q,bank='',defaults={}){
 const name=q?.bank||bank
 batch={bank:name,chapter:q?.chapter??defaults.chapter??'',source:q?.source??defaults.source??'',subject:q?.subject??defaults.subject??bankSubject(m.state,name)}
 openEditor(q,{type:defaults.type,next:saved=>editQuestion(null,saved.bank,saved)},meta(),async file=>convert(await dataURL(file)))
}
function done(n){
 save();close();window.dispatchEvent(new CustomEvent('navigate',{detail:'我的题库'}));toast('已保存 '+n+' 道题')
}
let reviewFilter='all',reviewQuery='',lastChecked,assisted=false
function check(useAI=false){
 if(pending)return toast('请等待材料处理完成')
 saveMeta();append();partView()
 const key=tab===3
 if(!batch.bank){$('#bank').focus();return toast('请输入题库名称')}
 if(key&&!batch.source){$('#source').focus();return toast('请指定来源作业，防止跨作业误填')}
 const inputs=parts.filter(p=>!!p.key===key),text=inputs.map(p=>p.text||'').join('\n')
 if(!text.trim())return toast('请先添加材料或补录文字')
 if(!key&&inputs.some(p=>p.table&&!p.mapping.includes('题干')&&p.text===p.generated))return toast('请在列名映射中指定题干列')
 rev=m.rev;assisted=useAI;lastChecked=qs()
 const hints=[],seen=new Map(),numbers=new Map()
 for(const q of qs().filter(q=>q.bank===batch.bank))seen.set(fingerprint(q),q)
 for(const p of inputs)if(!p.text?.trim()||p.error)hints.push(p.name+' 请核对材料')
 if(key){
  preview=[]
  for(const [num,ans] of answerMap(text)){
   const q=matchKey(qs(),batch,num,ans)
   if(!q){hints.push('第 '+num+' 题未找到唯一匹配，已跳过');continue}
   if(preview.some(x=>x.id===q.id)){hints.push('第 '+num+' 题指向同一条题目，请分开补录');continue}
   preview.push(q)
  }
 }else{
  preview=useAI?aiText.map(q=>({...batch,...q})):readParts(inputs,batch)
  for(const q of preview){
   const group=q.source||''
   if(!numbers.has(group))numbers.set(group,new Map())
   const nums=numbers.get(group)
   if(/^\d+$/.test(q.num)){
     if(nums.has(+q.num)){
       hints.push('题号 '+q.num+' 重复')
       if(fingerprint(nums.get(+q.num))!==fingerprint(q))q.warn=[q.warn,'同号不同题'].filter(Boolean).join(' · ')
     }
     nums.set(+q.num,q)
   }
   const sig=fingerprint(q),old=seen.get(sig)
   if(old){
    q.duplicate=old.id
    const ans=t=>objective(t)?t.opts.filter(o=>t.answer.includes(o.id)).map(o=>normal(o.text)).sort().join('|'):display(t)
    if(old.answer.length&&q.answer.length&&ans(old)!==ans(q))q.warn='重复题答案冲突'
   }
   seen.set(sig,old||q)
  }
  for(const nums of numbers.values()){
   const sorted=[...nums.keys()].sort((a,b)=>a-b)
   sorted.slice(1).forEach((n,j)=>{if(n-sorted[j]>1)hints.push('可能遗漏第 '+(sorted[j]+1)+(n>sorted[j]+2?'–'+(n-1):'')+' 题')})
  }
 }
 if(!preview.length)return toast(hints.join('，')||'未识别到有效题号，请核对原文')
 reviewFilter='all';reviewQuery=''
 const left=inputs.map((p,j)=>'<article class="rawpage" data-page="'+j+'"><header><b>'+esc(p.name)+'</b></header>'+(p.img?'<a role="button" data-a="zoom" data-v="'+parts.indexOf(p)+'"><img class="attachment" alt="放大原图" src="'+esc(p.img)+'"></a>':'')+'<p>'+esc(p.text)+'</p></article>').join('')
 const right=preview.map((q,i)=>{
  const reason=issue(q)
  const good=!useAI&&!q.duplicate&&!q.warn&&(!reason||reason==='待补答案')
  const reference=q.duplicate?qs().find(t=>t.id===q.duplicate)||preview.find(t=>t.id===q.duplicate):null
  return '<div class="reviewitem" data-row="'+i+'"><div class="line selection"><label class="check"><input type="checkbox" id="include'+i+'" '+(good?'checked':'')+'>第 '+esc(q.num||i+1)+' 题</label><span class="badge" id="reason'+i+'"></span><small id="answer'+i+'"></small></div><details '+(preview.length===1?'open':'')+'><summary>'+esc(q.stem||'未识别到题干')+'</summary>'+
    (q.origin?'<small>'+esc(q.origin)+'</small>':'')+
    (q.warn||q.linkLabel?'<div class="hint">'+esc(q.warn||q.linkLabel)+'</div>':'')+
    (reference?'<div class="hint">原题答案 '+esc(display(reference)||'待补')+' · '+esc(reference.source||'无来源')+'<label class="check"><input type="checkbox" id="merge'+i+'" checked>合并来源，保留原题和原答案</label></div>':'')+
    editor(q,i)+'</details></div>'
 }).join('')
 popup('核对题目',steps(1)+'<div class="reviewhead"><h3>'+esc(batch.bank)+'</h3><small>'+inputs.length+' 份材料 · '+preview.length+' 题</small>'+btn('切换原文','toggleSource','mobile outline')+'</div>'+
 (useAI?'<div class="hint">API 已整理。请与原文对照，逐题勾选。仅保留本地能匹配的标准答案。</div>':'')+
 (hints.length?'<div class="hint caution">'+esc(unique(hints).join(' · '))+'</div>':'')+
 '<div class="split"><div class="raw"><h4>原始材料</h4>'+left+'</div><div class="visible reviewlist"><div class="reviewtools"><div id="reviewTabs"></div>'+input('reviewSearch','','按题号、题干查找','type="search"')+'<div class="line">'+btn('勾选当前可用题','includeVisible','text')+btn('取消当前勾选','clearVisible','text')+'</div></div>'+right+'<p id="noMatch" hidden>没有符合条件的题目</p></div></div><footer><small id="selectedCount" aria-live="polite"></small>'+btn('返回修改','backImport','outline')+btn('确认导入所选','commit','primary')+'</footer>','wide verify')
 $('#reviewSearch').oninput=e=>{reviewQuery=e.target.value.trim().toLowerCase();updateReview()}
 const pages=[...document.querySelectorAll('.rawpage')]
 document.querySelectorAll('.reviewitem').forEach((el,i)=>{
   const page=pages.find((_,j)=>preview[i].origin?.startsWith(inputs[j].name))||pages[0]
   if(el.querySelector('details').open)renderChips(i)
   el.querySelector('details').ontoggle=e=>{
     if(!e.target.open||!page)return
     renderChips(i)
     pages.forEach(p=>p.classList.toggle('highlight',p===page))
     if($('.raw'))$('.raw').scrollTop=page.offsetTop-45
   }
   el.oninput=e=>{
     if(e.target.id!=='include'+i)el.dataset.edited='yes'
     if(!e.target.closest('.selection'))renderChips(i)
     updateReview(i)
   }
 })
 updateReview()
}
function updateReview(changed=-1){
 const counts={all:0,ready:0,missing:0,review:0,duplicate:0}
 let picked=0,visible=0
 for(const el of document.querySelectorAll('.reviewitem')){
   const i=+el.dataset.row,orig=preview[i],box=$('#include'+i)
   if(!el.dataset.status||changed===i){
     const q=collect(orig,i),problem=issue(q)
     const status=orig.duplicate?'duplicate':orig.warn||problem&&problem!=='待补答案'?'review':problem?'missing':'ready'
     el.dataset.status=status
     el.dataset.invalid=problem&&problem!=='待补答案'?'yes':'no'
     el.dataset.search=(q.num+' '+q.stem).toLowerCase()
     $('#answer'+i).textContent=q.type+(q.answer.length?' · '+display(q).slice(0,24):'')
     $('#reason'+i).textContent=orig.duplicate?'疑似重复':problem|| (orig.warn?'请核对':'可入库')
     if(changed===i)el.querySelector('summary').textContent=q.stem||'未识别到题干'
   }
   if(box.checked)picked++
   counts.all++;counts[el.dataset.status]++
   el.hidden=(reviewFilter!=='all'&&reviewFilter!==el.dataset.status||!el.dataset.search.includes(reviewQuery))&&!(changed===i&&el.contains(document.activeElement))
   if(!el.hidden)visible++
 }
 $('#reviewTabs').innerHTML=Object.entries({all:'全部',ready:'可入库',missing:'缺答案',review:'待核对',duplicate:'重复'}).map(([k,t])=>btn(t+' '+counts[k],'reviewTab',reviewFilter===k?'active':'',k)).join('')
 $('#selectedCount').textContent='已选 '+picked+' / '+preview.length+' 题'
 $('#noMatch').hidden=!!visible
}
function bulk(checked){
 for(const el of document.querySelectorAll('.reviewitem:not([hidden])')){
   if(checked&&(assisted||el.dataset.invalid==='yes'||!['ready','missing'].includes(el.dataset.status)))continue
   $('#include'+el.dataset.row).checked=checked
 }
 updateReview()
}
function commit(){
 if(lastChecked!==qs()&&rev!==m.rev)return toast('题库已更新，请返回重新解析')
 let next=qs().slice(),added=[],count=0
 const affected=new Set()
 for(let [i,orig] of preview.entries()){
  if(!$('#include'+i).checked)continue
  let q=collect(orig,i)
  delete q.linkLabel
  if(issue(q)&&issue(q)!=='待补答案'){
   reviewFilter='all';reviewQuery='';$('#reviewSearch').value='';updateReview()
   const el=$('[data-row="'+i+'"] details');el.open=true;el.scrollIntoView({block:'center'})
   return toast('第 '+(q.num||i+1)+' 题：'+issue(q))
  }
  if(tab===3){
   let idx=next.findIndex(t=>t.id===q.id)
   if(idx<0)return toast('原题已不存在，请重新匹配')
   next[idx]=q
   affected.add(q.id)
  }else if(orig.duplicate&&$('#merge'+i)?.checked){
   let old=[...next,...added].find(t=>t.id===orig.duplicate)
   if(!old)return toast('需先勾选重复题的首条记录')
   if(fingerprint(old)!==fingerprint(q))return toast('题干或选项已变化，请取消合并后独立导入')
   const links=[...(old.links||[])]
   if(q.source&&q.num&&(old.source!==q.source||old.num!==q.num)&&!links.some(l=>l.source===q.source&&l.num===q.num))links.push(sourceLink(old,q))
   const merged={...old,links,sources:unique([...(old.sources||[]),q.source])}
   affected.add(old.id)
   if(next.includes(old))next[next.indexOf(old)]=merged
   else added[added.indexOf(old)]=merged
  }else{delete q.duplicate;added.push(q);affected.add(q.id)}
  count++
 }
 if(!count)return toast('没有选中题目，请先核对并勾选')
 const updated=[...added,...next]
 const bytes=new Blob([JSON.stringify({...m.state,questions:updated})]).size
 if(bytes>47*1024*1024)return toast('附件过多，超过同步容量，请减少附图后再导入')
 replaceQuestions(m.state,updated)
 materialDraft('delete').catch(()=>{})
 done(count)
 window.dispatchEvent(new CustomEvent('imported',{detail:{ids:[...affected],bank:batch.bank,skipped:preview.length-count}}))
}
function move(i,j){if(parts[j]){[parts[i],parts[j]]=[parts[j],parts[i]];partView()}}
export const imports={
 sample:()=>{$('#paste').value=sample;materialCount()},append:()=>{append();partView()},parse:()=>check(),commit,backImport:draw,assist:runAssist,chooseKey,
 reviewTab:v=>{reviewFilter=v;updateReview()},includeVisible:()=>bulk(true),clearVisible:()=>bulk(false),
 tab:v=>{saveMeta();append();tab=+v;draw()},up:v=>move(+v,+v-1),down:v=>move(+v,+v+1),removePart:v=>{parts.splice(+v,1);partView()},
 ocr:v=>ocr(parts[v]),crop:cropPage,useCrop,rotate:async v=>{let p=parts[v];p.img=await convert(p.img,true);await ocr(p)},
 toggleSource:(_,el)=>{document.querySelectorAll('.split>div').forEach(d=>d.classList.toggle('visible'));el.textContent=$('.raw.visible')?'返回题目':'切换原文'},
 zoom:(_,el)=>el.classList.toggle('zoomed'),
 stash:async()=>{if(pending)return toast('请等待材料处理完成');saveMeta();append();try{await materialDraft('put',{batch,parts,tab});close();toast(m.offline?'材料已暂存在本机':'材料已暂存在此浏览器')}catch{toast('暂存空间不足，请减少图片后重试')}}
}
