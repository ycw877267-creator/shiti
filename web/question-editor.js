import {id,types,letters,issue,objective,display,setAnswer,options} from './core.js'
import {model as m,save,conflicting} from './sync.js'
import {bankSubject,replaceQuestions} from './library.js'
import {icon} from './design.js'
import {$,btn,field,input,select,esc,popup,dialog,close,toast} from './ui.js'

const isChoice=type=>type==='单选'||type==='多选'

// Editing is isolated from both the saved question and any ongoing exercise.
export function openEditor(original,defaults,meta,makePicture){
 const existing=m.state.questions
 const editing=!!original
 const draft=original||{id:id(),type:defaults.type||'单选',stem:'',opts:[],answer:[]}
 const rows=draft.opts.length&&draft.type!=='判断'?
   draft.opts.map(o=>({text:o.text,correct:draft.answer.includes(o.id)})):
   Array.from({length:4},()=>({text:'',correct:false}))
 let kind=draft.type
 const answers={[kind]:display(draft)||draft.raw||''}
 const previousImage=draft.pic?'<img class="attachment" src="'+esc(draft.pic)+'" alt="当前题图"><label class="check"><input type="checkbox" id="removePicture">移除当前图片</label>':''
 popup(editing?'编辑题目':'新增题目',
  meta+'<div class="two">'+field('题型','<select id="type0">'+select(types,kind)+'</select>')+field('原题号',input('num0',draft.num,'可选'))+'</div>'+
  field('题干','<textarea id="stem0" rows="3" placeholder="在这里输入题目">'+esc(draft.stem)+'</textarea>')+
  '<div id="answerEditor"></div>'+field('解析','<textarea id="note0" rows="2" placeholder="可选，提交答案后展示">'+esc(draft.note)+'</textarea>')+
  '<details class="pictureEdit" '+(draft.pic?'open':'')+'><summary>'+(draft.pic?'更换或移除题图':'添加题图')+'</summary>'+previousImage+'<input id="picfile" type="file" accept="image/*"></details>'+
  '<footer>'+btn('取消','close','outline')+(!editing?'<button id="saveMore" class="outline">保存并继续</button>':'')+
  '<button id="saveQuestion" class="primary">保存题目</button></footer>','wide singleEditor')
 const root=$('.singleEditor .dialogbody')
 const owner=$('#answerEditor')
 function renderAnswers(){
   const multi=kind==='多选'
   if(isChoice(kind)){
     owner.innerHTML='<header><b>选项与答案</b><small>点击字母选择正确答案'+(multi?'，可多选':'')+'</small></header>'+
       rows.map((r,i)=>'<div class="editOption"><button type="button" data-pick="'+i+'" aria-label="正确选项 '+letters[i]+'" aria-pressed="'+r.correct+'">'+letters[i]+'</button>'+
        '<input data-option="'+i+'" placeholder="选项 '+letters[i]+'" aria-label="选项 '+letters[i]+'" value="'+esc(r.text)+'">'+
        '<button type="button" class="iconbtn" data-remove="'+i+'" aria-label="删除选项 '+letters[i]+'" '+(rows.length<=2?'disabled':'')+'>'+icon('close',17)+'</button></div>').join('')+
       '<div class="optionTools"><button type="button" class="text" id="addOption" '+(rows.length>=letters.length?'disabled':'')+'>'+icon('plus',16)+'添加选项</button><small id="keyHint"></small></div>'
     keyHint()
   }else if(kind==='判断'){
     owner.innerHTML='<header><b>标准答案</b><small>再点一次可取消选择</small></header><div class="judgeOptions">'+
       ['正确','错误'].map(v=>'<button data-judge="'+v+'" aria-pressed="'+(answers[kind]===v)+'">'+v+'</button>').join('')+'</div>'
   }else{
     owner.innerHTML=field('参考答案','<textarea rows="3" id="ans0" placeholder="留空可稍后补充">'+esc(answers[kind])+'</textarea>')
   }
 }
 function keyHint(){
   const answer=rows.map((r,i)=>r.correct?letters[i]:'').filter(Boolean).join('、')
   $('#keyHint').textContent=answer?'答案　'+answer:'未选择，按待补答案保存'
 }
 owner.oninput=e=>{
   if(e.target.hasAttribute('data-option'))rows[+e.target.dataset.option].text=e.target.value
   if(e.target.id==='ans0')answers[kind]=e.target.value
 }
 owner.onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   if(b.hasAttribute('data-pick')){
     const n=+b.dataset.pick
     rows.forEach((r,i)=>{
       r.correct=i===n?!r.correct:kind==='多选'&&r.correct
       owner.querySelector('[data-pick="'+i+'"]').setAttribute('aria-pressed',r.correct)
     })
     keyHint()
   }else if(b.hasAttribute('data-judge')){
     const v=b.dataset.judge
     answers[kind]=answers[kind]===v?'':v
     renderAnswers()
   }else if(b.hasAttribute('data-remove')&&rows.length>2){
     rows.splice(+b.dataset.remove,1)
     renderAnswers()
   }else if(b.id==='addOption'&&rows.length<letters.length){
     rows.push({text:'',correct:false})
     renderAnswers()
     owner.querySelector('[data-option="'+(rows.length-1)+'"]').focus()
   }
 }
 $('#type0').onchange=e=>{
   kind=e.target.value
   if(kind==='单选'&&rows.filter(r=>r.correct).length>1)rows.forEach(r=>r.correct=false)
   renderAnswers()
 }
 renderAnswers()
 $('#bank').onchange=()=>{
   if(!$('#subject').value.trim())$('#subject').value=bankSubject(m.state,$('#bank').value.trim())
 }
 async function persist(more){
   if(root.inert)return
   const read=k=>root.querySelector('#'+k).value.trim()
   const bank=read('bank')
   if(!bank||bank==='*')return toast('请输入有效的题库名称')
   if(!read('stem0')){$('#stem0').focus();return toast('请填写题干')}
   const q={...draft,bank,subject:read('subject'),chapter:read('chapter'),source:read('source'),num:read('num0'),
            stem:read('stem0'),note:read('note0'),type:kind,warn:'',sample:false}
   if(isChoice(kind)){
     const end=rows.findLastIndex(r=>r.text.trim()||r.correct)
     const used=rows.slice(0,end+1)
     const gap=used.findIndex(r=>!r.text.trim())
     if(gap>=0){
       owner.querySelector('[data-option="'+gap+'"]').focus()
       return toast('请填写或删除空选项 '+letters[gap])
     }
     q.opts=options(used.map(r=>r.text),draft.opts)
     q.answer=q.opts.filter((o,i)=>used[i].correct).map(o=>o.id)
     q.raw=display(q)
   }else{
     q.opts=kind==='判断'?options(['正确','错误'],draft.opts):objective(draft)?[]:draft.opts
     setAnswer(q,answers[kind]||'')
   }
   const error=issue(q)
   if(error&&error!=='待补答案')return toast(error)
   const file=$('#picfile').files[0]
   if($('#removePicture')?.checked)delete q.pic
   try{
     root.inert=true
     if(file)q.pic=await makePicture(file)
     if(!dialog().open||!root.isConnected)return
     if(existing!==m.state.questions||conflicting())return toast('题库已更新，请重新打开题目再操作')
     const next=editing?existing.map(t=>t.id===q.id?q:t):[q,...existing]
     if(new Blob([JSON.stringify({...m.state,questions:next})]).size>47*1024*1024)return toast('数据过大，请减小题图或清理附件')
     replaceQuestions(m.state,next)
     save()
     close()
     window.dispatchEvent(new CustomEvent('questionSaved',{detail:{q,previous:original}}))
     if(more)defaults.next(q)
     toast(editing?'题目已修改':more?'已保存，可以继续录入':'题目已添加')
   }catch(error){toast(error.message||'保存失败，请重试')}
   finally{root.inert=false}
 }
 $('#saveQuestion').onclick=()=>persist(false)
 if(!editing)$('#saveMore').onclick=()=>persist(true)
}
