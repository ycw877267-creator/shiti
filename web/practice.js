import {types,id,issue,summary,display,review,itemFor,match,objective,shuffle,letters} from './core.js'
import {icon} from './design.js'
import {model as m,save,clock,day,flush,pull} from './sync.js'
import {$,esc,field,input,select,unique,kindPicker,bindKinds,btn,popup,toast,empty,dialog} from './ui.js'
let rid,config
export const current=()=>m.state.rounds.find(r=>r.id===rid)
const exam=r=>r.mode==='模拟考试'
export const memorizing=r=>r?.mode==='背题库'
const canRecall=q=>!q.warn&&!issue(q)&&!!display(q).trim()
const nav=p=>window.dispatchEvent(new CustomEvent('navigate',{detail:p}))
const active=()=>current().items[current().pos]
const available=q=>objective(q)&&!issue(q)&&!q.warn
function pool(){
 const bank=$('#bankSel').value,chapter=$('#chSel').value
 return config.list.filter(q=>(!bank||q.bank===bank)&&(!chapter||[q.chapter,q.source,...q.sources||[]].includes(chapter)))
}
function selection(){
 const list=pool()
 if(config.exam)return {qs:list.filter(available)}
 const eligible=config.memory?list.filter(canRecall):list
 const qs=config.kinds.length?eligible.filter(q=>config.kinds.includes(q.type)):eligible
 return {qs,eligible,skipped:list.length-eligible.length}
}
function updateCounts(){
 const {qs,eligible,skipped}=selection()
 $('#pool').textContent=qs.length?'可选 '+qs.length+' 题':'暂无符合条件的题目'
 const start=$('#popup [data-a="begin"]')
 start.disabled=!qs.length
 if(!config.exam){
   config.renderKinds(eligible)
   for(const b of document.querySelectorAll('.studyModes button'))b.setAttribute('aria-pressed',String((b.dataset.mode==='memory')===config.memory))
   start.textContent=config.memory?'开始背题':'开始练习'
   $('#memoryHint').hidden=!config.memory
   $('#memoryHint').textContent=skipped?'已跳过 '+skipped+' 道缺答案或待核对的题。':'先回想，再看答案。背题不计入正确率。'
   $('#mix').closest('label').hidden=config.memory
   const size=$('#size')
   size.max=qs.length
   size.value=Math.min(config.limit??qs.length,qs.length)
   size.disabled=!qs.length
   return
 }
 types.slice(0,3).forEach((t,i)=>{
 let count=qs.filter(q=>q.type===t).length
 $('#avail'+i).textContent=t+'（'+count+'）'
 $('#size'+i).value=Math.min(count,5)
 })
}
export function setup(opts={}){
 config={list:m.state.questions,kinds:[],memory:false,...opts}
 if(!config.list.length)return popup(config.title||'练习',empty('这里还没有题目',btn('返回','close','outline')))
 let qs=config.list
 const modes='<div class="studyModes" role="group" aria-label="学习方式"><button data-mode="practice">做题练习</button><button data-mode="memory">'+icon('book',16)+'背题库</button></div>'
 popup(config.exam?'创建模拟考试':'练习设置',(config.exam?'':modes)+field('选择题库','<select id="bankSel"><option value="">全部题库</option>'+select(unique(qs.map(q=>q.bank)),config.bank)+'</select>')+field('章节或作业','<select id="chSel"><option value="">全部章节和作业</option>'+select(unique(qs.flatMap(q=>[q.chapter,q.source,...q.sources||[]])) )+'</select>')+
 (config.exam?'<p class="muted">只抽取有标准答案且可自动判分的客观题。</p><div class="matrix"><span>题型（可选）</span><span>数量</span><span>每题分值</span>'+types.slice(0,3).map((t,i)=>'<span id="avail'+i+'"></span>'+input('size'+i,0,'','type="number" min="0"')+input('pts'+i,1,'','type="number" min="1"')).join('')+'</div>'+field('时长（分钟）',input('minutes',30,'','type="number" min="1" max="600"')):
 kindPicker()+'<small id="memoryHint"></small>'+field('练习题量',input('size',qs.length,'','type="number" min="1"'))+'<div class="practiceOptions"><label class="check"><input id="random" type="checkbox" '+(opts.random?'checked':'')+'>随机出题</label>')+
 '<label class="check"><input type="checkbox" id="mix">打乱选项顺序</label>'+(config.exam?'':'</div>')+'<footer><small id="pool" role="status"></small>'+btn(config.exam?'开始考试':'开始练习','begin','primary')+'</footer>',config.exam?'':'practiceSetup')
 for(const s of ['#bankSel','#chSel'])$(s).onchange=updateCounts
 if(!config.exam){
   $('.studyModes').onclick=e=>{
     const b=e.target.closest('[data-mode]')
     if(b){config.memory=b.dataset.mode==='memory';updateCounts()}
   }
   config.renderKinds=bindKinds(config.kinds,kinds=>{config.kinds=kinds;updateCounts()})
   $('#size').oninput=e=>{
     const n=e.target.valueAsNumber
     config.limit=Number.isInteger(n)&&n>0?n:null
   }
 }
 updateCounts()
}
function begin(){
 const {qs}=selection()
 let items=[],title=config.title||$('#bankSel').value||(config.memory?'综合背题':'综合练习'),minutes=0,mix=!config.memory&&$('#mix').checked
 let mode='顺序练习'
 if(config.exam){
  mode='模拟考试'
  minutes=+$('#minutes').value
  if(!Number.isInteger(minutes)||minutes<1||minutes>600)return toast('请输入 1–600 分钟')
  for(let i=0;i<3;i++){
   let size=+$('#size'+i).value,pts=+$('#pts'+i).value,part=qs.filter(q=>q.type===types[i])
   if(!Number.isInteger(size)||size<0||size>part.length||!Number.isInteger(pts)||pts<1)return toast(types[i]+'题数量或分值有误')
   items.push(...shuffle(part).slice(0,size).map(q=>itemFor(q,mix,pts)))
  }
  items=shuffle(items)
 }else{
  let size=+$('#size').value,random=$('#random').checked
  if(!Number.isInteger(size)||size<1||size>qs.length)return toast('题量应在 1 到 '+qs.length+' 之间')
  if(config.memory)mode='背题库'
  else if(random)mode='随机练习'
  items=(random?shuffle(qs):qs).slice(0,size).map(q=>itemFor(q,mix))
 }
 create(items,title,mode,minutes)
}
function create(items,title,mode,minutes){
 if(!items.length)return toast('没有符合条件的题目')
 rid=id()
 let r={id:rid,title,mode,items,start:clock(),pos:0,minutes}
 if(minutes)r.deadline=r.start+minutes*60000
 m.state.rounds.unshift(r)
 save();flush();nav('作答')
}
export function startList(list,title){create(list.map(q=>itemFor(q,false)),title,'顺序练习',0)}
function duration(ms){
 let sec=Math.max(0,Math.ceil(ms/1000))
 return [Math.floor(sec/60),sec%60].map(v=>String(v).padStart(2,'0')).join(':')
}
function answerBlock(i){
 let q=i.q,correct=display(q)
 return '<div class="feedback '+(i.ok===false?'bad':'')+'"><h3>'+(i.ok===true?'回答正确':i.ok===false?(i.value.length?'回答错误':'未作答'):'请对照答案自评')+'</h3><p>你的答案　'+esc(display(q,i.value)||'未答')+'</p><p>参考答案　'+esc(correct||'待补充')+'</p>'+(q.note?'<p>解析　'+esc(q.note)+'</p>':'')+
 (i.ok==null&&i.value.length?'<div class="line">'+btn('答错了','judge','outline',i.id+'-0')+btn('答对了','judge','primary',i.id+'-1')+'</div>':'')+'</div>'
}

function reference(q){
 const answer=display(q).trim()
 const warn=!answer?'这道题还没有参考答案，请在「我的题库」中编辑补充。':''
 return '<div class="reference" role="region" aria-label="参考答案"><strong>参考答案</strong><p>'+esc(answer||warn)+'</p>'+
   (q.note?'<div class="referenceNote"><strong>解析</strong><p>'+esc(q.note)+'</p></div>':'')+'</div>'
}
function writtenView(i,isExam){
 const peek=!isExam&&!i.done&&['填空','简答'].includes(i.q.type)
 return (peek?'<div class="peekRow"><label for="written">我的答案</label><button data-a="reveal" class="soft" aria-expanded="false">看答案</button></div>':'')+
   '<textarea id="written" rows="5" placeholder="输入你的答案" '+(i.done?'disabled':'')+'>'+esc(i.value[0])+'</textarea>'
}
function memoryControls(r,shown){
 if(shown)return btn('收起答案','reveal','text')+btn('没记住','recall','outline','again')+btn('记住了','recall','primary','known')
 const skip=r.items.length>1?btn('跳过','pos','text',(r.pos+1)%r.items.length):''
 return (r.pos?btn('上一题','pos','outline',r.pos-1):'')+btn('看答案','reveal','primary')+skip
}
function reveal(){
 const r=current(),i=active(),memory=memorizing(r)
 if(exam(r)||r.end||i.done||(!memory&&!['填空','简答'].includes(i.q.type)))return
 const panel=$('.paper .reference')
 if(panel)panel.remove()
 else $('.answerChoices').insertAdjacentHTML('afterend',reference(i.q))
 if(memory){
   $('.answerbar').innerHTML=memoryControls(r,!panel)
   document.querySelectorAll('.paper .option').forEach((b,n)=>b.classList.toggle('right',!panel&&i.q.answer.includes(i.q.opts[n].id)))
 }else{
   const button=$('.peekRow button')
   button.setAttribute('aria-expanded',String(!panel))
   button.textContent=panel?'看答案':'收起答案'
 }
 if(!panel)requestAnimationFrame(()=>{
   const ref=$('.paper .reference')
   if(!ref)return
   const bar=$('.answerbar').getBoundingClientRect().top
   const {height,bottom}=ref.getBoundingClientRect()
   if(bottom>bar-8)ref.scrollIntoView({block:height>bar-20?'start':'nearest'})
 })
 else if(memory)scrollTo(0,0)
 else $('#written').scrollIntoView({block:'nearest'})
}
function recall(value){
 const r=current()
 if(!memorizing(r)||r.end||!$('.paper .reference')||!['known','again'].includes(value))return
 active().recall=value
 if(r.items.every(t=>t.recall))return finish()
 findNext(t=>!t.recall)
}
function optionView(q,i,o,j,memory){
 if(memory)return '<div class="option memoryOption"><b>'+letters[j]+'</b><span>'+esc(o.text)+'</span></div>'
 const chosen=i.value.includes(o.id)
 const graded=i.done&&available(q)
 const correct=graded&&q.answer.includes(o.id)
 const wrong=graded&&chosen&&!correct
 const mark=correct?icon('check',18)+'正确':wrong?icon('close',18)+'错选':chosen?icon('check',18):''
 return '<button class="option '+(chosen?'selected ':'')+(correct?'right ':'')+(wrong?'incorrect':'')+'" data-a="pick" data-v="'+o.id+'" aria-pressed="'+chosen+'" '+(i.done?'disabled':'')+'><b>'+letters[j]+'</b><span>'+esc(o.text)+'</span><small>'+mark+'</small></button>'
}
function answered(r,t){return memorizing(r)?!!t.recall:exam(r)?!!t.value.length:t.done}
function answerSheet(r){
 const memory=memorizing(r)
 const count=r.items.filter(t=>!answered(r,t)).length
 const nums=r.items.map((t,j)=>{
   const cls=[t.flag?'flagged':'',j===r.pos?'here':'',t.recall==='again'||(t.done&&t.ok===false)?'miss':answered(r,t)?'filled':t.value.length?'draft':''].join(' ')
   return btn(j+1,'pos',cls,j)
 }).join('')
 return '<header><h3>'+(memory?'背题进度':'答题卡')+'</h3><small>'+r.items.filter(t=>t.flag).length+' 题已标记</small></header><div class="numbers">'+nums+'</div>'+
 '<div class="legend">'+(memory?'<span>未背</span><span>记住了</span><span>没记住</span>':'<span>未答</span><span>已答</span>'+(exam(r)?'':'<span>答错</span>'))+'<span class="flagkey">标记</span></div>'+
 (count?btn((memory?'定位未背题':'定位未答题')+'（'+count+'）','unanswered','outline'):'')+
 (r.items.some(t=>t.flag)?btn('下一道标记题','nextFlag','text'):'')
}
function position(v){
 const r=current()
 r.pos=+v
 r.touched=clock()
 if(dialog().open)dialog().close()
 save();showRound();scrollTo(0,0)
}
function findNext(test){
 const r=current()
 for(let n=1;n<=r.items.length;n++){
   const pos=(r.pos+n)%r.items.length
   if(test(r.items[pos]))return position(pos)
 }
 toast('已全部完成')
}
// Fit ungraded content to the space above the actual footer, including any safe inset.
// Screen coordinates depend on how far the reader has scrolled, so compare document offsets.
function fitQuestion(){
 const paper=$('.solving .paper')
 if(!paper)return
 const last=paper.querySelector('.option:last-of-type')||paper.querySelector('#written')||paper.querySelector('.questionImage')
 const image=paper.querySelector('.questionImage')
 paper.classList.remove('compact','paired')
 paper.style.removeProperty('--pictureHeight')
 if(!last||!matchMedia('(max-width:760px)').matches)return
 const bar=paper.querySelector('.answerbar').getBoundingClientRect().top
 const overflow=()=>last.getBoundingClientRect().bottom+window.scrollY+12-bar
 if(overflow()>0)paper.classList.add('compact')
 const options=paper.querySelectorAll('.option')
 if(options.length>=4&&overflow()>0){
   // Only use two columns when every answer fits on one line. Keep DOM order A, B, C, D.
   paper.classList.add('paired')
   if([...options].some(button=>{
     const label=button.querySelector('span')
     return label.offsetHeight>parseFloat(getComputedStyle(label).lineHeight)+1
   }))paper.classList.remove('paired')
 }
 if(image&&image.naturalWidth&&overflow()>0){
   const height=Math.max(96,Math.floor(image.getBoundingClientRect().height-overflow()))
   paper.style.setProperty('--pictureHeight',height+'px')
 }
}
let resizeRequest
addEventListener('resize',()=>{
 cancelAnimationFrame(resizeRequest)
 resizeRequest=requestAnimationFrame(fitQuestion)
})
function zoomQuestion(){
 const q=active().q
 if(!q.pic)return
 popup('题目配图','<button class="zoomImage" aria-label="切换图片大小"><img alt="题目配图" src="'+esc(q.pic)+'"></button>','figureDialog')
 $('.zoomImage').onclick=e=>e.currentTarget.classList.toggle('actualSize')
}
export function showRound(){
 const r=current()
 if(!r)return nav('首页')
 document.body.classList.toggle('solving',!r.end)
 const memory=memorizing(r)
 if(r.end)return memory?memoryReport(r):report(r)
 const i=active(),q=i.q,isExam=exam(r),idx=r.pos,stat=m.state.stats[q.id]
 const choices=objective(q)&&q.opts.length?q.opts.map((o,j)=>optionView(q,i,o,j,memory)).join(''):memory?'':writtenView(i,isExam)
 const done=r.items.filter(t=>answered(r,t)).length,remaining=r.items.length-done
 const instant=localStorage.instant==='1'
 const controls=memory?memoryControls(r,false):(idx?btn('上一题','pos','outline',idx-1):'')+
   (!isExam&&!i.done?btn('提交答案','submit','primary'):'')+
   (idx<r.items.length-1?btn(!isExam&&!i.done?'跳过':'下一题','pos',!isExam&&!i.done?'text':'primary',idx+1):
     remaining>(answered(r,i)?0:1)?btn('回到未答','unanswered',i.done||isExam?'primary':'text'):
     i.done||isExam?btn(isExam?'交卷':'查看报告','finish','primary'):'')
 const head='<header class="roundhead">'+btn(icon('back',22),'go','iconbtn roundBack','首页')+'<div class="roundInfo"><h2>'+esc(r.title)+'</h2><small>'+esc(r.mode)+' · <span id="answeredCount">'+(memory?'已背 ':'已作答 ')+done+' / '+r.items.length+'</span></small></div><div class="line">'+
   (isExam?'<strong id="watch">'+duration(r.deadline-clock())+'</strong>':'')+btn(icon('list',18)+(memory?'进度':'答题卡'),'sheet','outline mobile')+btn(memory?'结束背题':isExam?'交卷':'结束练习','finish','outline')+'</div></header>'
 const meta='<header><div class="line"><b class="badge">'+esc(q.type)+'</b><small>第 '+(idx+1)+' / '+r.items.length+' 题'+(isExam?' · '+i.points+' 分':memory?(i.recall==='known'?' · 记住了':i.recall==='again'?' · 没记住':''):q.type==='多选'?' · 可多选':'')+'</small></div><div class="line">'+btn(icon('flag',19,i.flag),'flag','iconbtn')+btn(icon('star',20,stat?.fav),'favorite','iconbtn')+'</div></header>'
 const extras=isExam||memory||!objective(q)?'':'<div class="speed"><label class="check"><input type="checkbox" id="instant" '+(instant?'checked':'')+'>单选、判断点选即提交</label><small>多选和文字题仍需手动提交</small></div>'
 const picture=q.pic?'<button class="viewPicture" data-a="zoomQuestion" aria-label="放大题目配图"><img class="attachment questionImage" alt="题目配图" src="'+esc(q.pic)+'"><small>放大</small></button>':''
 $('#content').innerHTML=head+'<progress class="roundprogress" max="'+r.items.length+'" value="'+done+'"></progress><div class="workspace"><section class="paper'+(memory?' memoryPaper':'')+'">'+meta+'<h3 class="stem">'+esc(q.stem)+'</h3>'+picture+'<div class="answerChoices">'+choices+'</div>'+
   (i.done?answerBlock(i):'')+'<footer class="answerbar">'+controls+'</footer></section>'+
   '<section class="sheet '+(isExam||memory?'examSheet':'')+'"><div class="fullSheet">'+answerSheet(r)+'</div>'+extras+'<p class="muted keys">'+(memory?'<kbd>Enter</kbd> 看答案':'<kbd>A–J</kbd> 选择')+'　<kbd>← →</kbd> 切题</p></section></div>'
 const image=$('.questionImage')
 if(image&&!image.complete)image.onload=fitQuestion
 fitQuestion()
 if($('#instant'))$('#instant').onchange=e=>localStorage.instant=e.target.checked?'1':'0'
 if($('#written')){
   const written=$('#written')
   const resize=()=>{
     if(!$('.peekRow')||!matchMedia('(max-width:760px)').matches)return
     written.rows=q.type==='填空'?2:3
     if(written.scrollHeight>written.clientHeight+1)written.rows=5
   }
   resize()
   written.oninput=()=>{resize();i.value=written.value.trim()?[written.value]:[];r.touched=clock();save()}
 }
}
function refreshMarks(){
 const open=!!$('.paper .reference')
 save();showRound()
 if(open)reveal()
}
function submit(){
 let r=current(),i=active()
 if(exam(r)||memorizing(r)||i.done)return
 if(!i.value.length)return toast('请先作答')
 i.done=true;i.time=clock();r.touched=i.time
 if(available(i.q))i.ok=match(i.value,i.q.answer)
 review(m.state,i,day());save();showRound()
 requestAnimationFrame(()=>$('.feedback')?.scrollIntoView({block:'nearest'}))
}
function finish(){
 let r=current()
 if(!r||r.end)return
 const count=r.items.filter(i=>!answered(r,i)).length
 if(memorizing(r)){
   if(count&&!confirm('还有 '+count+' 道未背。确认结束？返回首页可以保留进度。'))return
   r.end=clock()
   save();flush();nav('作答')
   return
 }
 if((exam(r)||count)&&!confirm((count?'还有 '+count+' 道未提交。':'')+(exam(r)?'确认交卷？':'确认结束本轮练习？')))return
 for(let i of r.items){
  if(exam(r)){
   i.done=true;i.time=clock();i.ok=!!i.value.length&&match(i.value,i.q.answer);review(m.state,i,day())
  }else if(!i.done)i.value=[]
 }
 r.end=clock()
 save();flush();showRound();scrollTo(0,0)
}
let polling=false
export async function finishExpired(){
 let r=current()
 if(r?.deadline&&$('#watch'))$('#watch').textContent=duration(r.deadline-clock())
 if(m.portable){
   const expired=m.state.rounds.filter(t=>t.deadline&&!t.end&&t.deadline<=clock())
   if(!expired.length)return
   for(const t of expired){
     t.end=t.deadline
     t.pendingGrade=true
     for(const i of t.items){
       i.done=true
       i.ok=!!i.value.length&&match(i.value,i.q.answer)
     }
   }
   window.dispatchEvent(new Event('remote'))
   return
 }
 if(!polling&&m.state.rounds.some(r=>r.deadline&&!r.end&&r.deadline<=clock())){
  polling=true
  try{await flush();await pull(true)}finally{polling=false}
 }
}
function memoryReport(r){
 const known=r.items.filter(i=>i.recall==='known').length
 const again=r.items.filter(i=>i.recall==='again').length
 const left=r.items.length-known-again
 const review=r.items.map((i,n)=>{
   const q=i.q,status=i.recall==='known'?'记住了':i.recall==='again'?'没记住':'未背'
   return '<section class="question"><details><summary><b class="badge">'+status+'</b> '+(n+1)+'. '+esc(q.stem)+'</summary>'+
     (q.pic?'<img class="attachment" src="'+esc(q.pic)+'" alt="题目配图">':'')+
     q.opts.map((o,j)=>'<p>'+letters[j]+'. '+esc(o.text)+'</p>').join('')+reference(q)+'</details></section>'
 }).join('')
 $('#content').innerHTML='<section class="report memoryReport"><h2>'+esc(r.title)+'</h2><p>本轮背题用时 '+duration(r.end-r.start)+' · 不计入答题统计</p>'+
   '<div class="totals">'+[[known,'记住了'],[again,'没记住'],[left,'未背']].map(([n,t])=>'<div><strong>'+n+'</strong><small>'+t+'</small></div>').join('')+'</div>'+
   '<div class="line wrapline">'+(again+left?btn((left?'再背剩余 ':'再背没记住的 ')+(again+left)+' 题','repeatMemory','primary','remaining'):'')+
   btn('全部再背','repeatMemory',again+left?'outline':'primary','all')+btn('返回首页','go','text','首页')+'</div></section>'+
   '<h2 class="sectiontitle">逐题回顾</h2>'+review
}
function report(r){
 let s=summary(r)
 $('#content').innerHTML='<section class="report"><h2>'+esc(r.title)+' · 练习报告</h2><p>'+esc(r.mode)+'　用时 '+duration(r.end-r.start)+'</p><div class="totals">'+[[exam(r)?s.score+' / '+r.items.reduce((n,i)=>n+i.points,0):s.rate,exam(r)?'得分':'正确率'],[s.right,'答对'],[s.wrong,'答错'],[s.skipped,'未答'],[s.pending,'待评']].map(([n,t])=>'<div><strong>'+n+'</strong><small>'+t+'</small></div>').join('')+'</div><div class="line wrapline">'+btn('再练一轮','again','primary')+(r.items.some(i=>i.ok===false)?btn('重练错题','mistakes','outline'):'')+(s.skipped?btn('补练未答','skipped','outline'):'')+btn('返回首页','go','text','首页')+'</div></section><h2 class="sectiontitle">逐题回顾</h2>'+r.items.map((i,j)=>'<section class="question"><details><summary>'+(j+1)+'. '+esc(i.q.stem)+'</summary>'+(i.q.pic?'<img class="attachment" src="'+esc(i.q.pic)+'">':'')+i.q.opts.map((o,n)=>'<p>'+letters[n]+'. '+esc(o.text)+'</p>').join('')+answerBlock(i)+'</details></section>').join('')
}
export function openReport(v){rid=v;nav('作答')}
export const practice={
 begin,resume:openReport,report:openReport,submit,finish,zoomQuestion,reveal,recall,
 repeatMemory:v=>{
   const r=current()
   if(!memorizing(r)||!r.end)return
   const items=r.items.filter(i=>v==='all'||i.recall!=='known').map(i=>itemFor(i.q,false))
   create(items,r.title,r.mode,0)
 },
 pick:v=>{let i=active();if(i.done||memorizing(current()))return
 i.value=i.q.type==='多选'?(i.value.includes(v)?i.value.filter(a=>a!==v):[...i.value,v]):[v]
 current().touched=clock()
 if(!exam(current())&&localStorage.instant==='1'&&['单选','判断'].includes(i.q.type))return submit()
 save();showRound()},
 pos:position,unanswered:()=>findNext(t=>!answered(current(),t)),nextFlag:()=>findNext(t=>t.flag),
 sheet:()=>popup(current().title,answerSheet(current()),'sheetdialog'),
 flag:()=>{active().flag=!active().flag;refreshMarks()},
 favorite:()=>{let s=m.state.stats[active().q.id]??={count:0,streak:0,level:-1};s.fav=!s.fav;refreshMarks()},
 judge:v=>{let [key,result]=v.split('-'),i=current().items.find(t=>t.id===key)
 if(i.ok!=null)return;i.ok=result==='1';review(m.state,i,day());save();showRound()},
 again:()=>startList(current().items.map(i=>i.q),current().title),
 skipped:()=>startList(current().items.filter(i=>!i.value.length).map(i=>i.q),'未答题补练'),
 mistakes:()=>startList(current().items.filter(i=>i.ok===false).map(i=>i.q),'本轮错题')
}
