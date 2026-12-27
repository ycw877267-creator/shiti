import {id,types,review,summary,issue,display,objective} from './core.js'
import {model as m,init,api,save,day,clock,dirty,flush,conflicting,resolveConflict} from './sync.js'
import {theme,themes,icon} from './design.js'
import {$,esc,btn,field,input,select,unique,kindPicker,bindKinds,empty,dialog,popup,close,toast,download} from './ui.js'
import {practice,setup,showRound,finishExpired,current,memorizing,startList,openReport} from './practice.js'
import {imports,openImport,editQuestion} from './import.js'
import {bankNames,bankSubject,replaceQuestions} from './library.js'
theme(Number(localStorage.theme??1))
document.body.classList.toggle('plain',localStorage.plain==='yes')
let page='首页',filter='',scope={kinds:[]},query='',cat='',chosen=new Set(),backup
const nav=[['首页','home'],['我的题库','book'],['错题本','wrong'],['我的收藏','star'],['模拟考试','exam'],['练习记录','time']]
const state=()=>m.state
const questions=()=>state().questions
const stats=q=>state().stats[q.id]||{}
const today=()=>questions().filter(q=>stats(q).due<=day()).sort((a,b)=>stats(a).due-stats(b).due)
const wrong=()=>questions().filter(q=>stats(q).wrong)
const fav=()=>questions().filter(q=>stats(q).fav)
const banks=()=>bankNames(state())
function go(p,v=''){
 page=p;filter=v;scope={kinds:[]};cat='';query='';chosen.clear();close();render();scrollTo(0,0)
}
function link(label,key,extra=''){
 return btn(icon(key)+label+extra,'go',page===label?'active':'',label)
}
function render(){
 let s=state()
 for(let r of s.rounds.filter(r=>r.pendingGrade)){
   r.items.forEach(i=>{i.time=r.end;review(s,i,Math.floor((r.end+28800000)/86400000))})
   delete r.pendingGrade
   save()
 }
 if(page==='作答'&&!current())page='首页'
 let date=new Date(clock()).toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'})
 let initial=esc((m.name||'访')[0].toUpperCase())
 $('#shell').innerHTML='<aside><div class="brand"><span><i></i><i></i><i></i></span>拾题</div><nav>'+nav.map(([n,k])=>link(n,k,n==='错题本'&&wrong().length?'<small>'+wrong().length+'</small>':'')).join('')+'</nav><div class="bottom">'+btn('外观主题','themes','', '', 'style')+btn('偏好设置','settings','','','settings')+'</div><button class="profile" data-a="account"><b>'+initial+'</b><span>'+esc(m.name||'本机访客')+'<small>'+(m.portable?'备份与迁移':m.name?'管理账号':'登录 / 注册同步')+'</small></span>'+icon('right',16)+'</button></aside><main><div class="wrap"><header class="top"><div class="line">'+btn(icon('menu'),'menu','iconbtn mobile')+'<h1>'+esc(page==='首页'?'学习首页':page)+'</h1><span class="date">'+date+'</span></div><div class="line">'+btn(icon('cloud',17)+'<span class="sync">'+m.status+'</span>','account','soft status')+btn(icon('style'),'themes','iconbtn palette')+btn('导入题目','import','primary','','plus')+'</div></header><div id="content"></div></div></main><div class="shade" data-a="menu"></div>'
 document.body.classList.toggle('studying',page==='作答')
 document.body.classList.toggle('solving',page==='作答'&&!current()?.end)
 const top=$('.top .line:last-child')
 if(page!=='作答'){
   top.insertAdjacentHTML('afterbegin',btn(icon('search',19)+'<span>搜索</span><kbd>Ctrl K</kbd>','searchAll','finder iconbtn'))
   $('#shell').insertAdjacentHTML('beforeend','<div class="dock">'+[nav[0],nav[1],nav[2],nav[3],nav[5]].map(([label,key],i)=>btn(icon(key,20)+['首页','题库','错题','收藏','记录'][i],'go',label===page?'current':'',label)).join('')+'</div>')
 }else{
   $('.top h1').textContent=memorizing(current())?(current().end?'背题小结':'背题库'):current()?.end?'练习报告':'作答'
   top.insertAdjacentHTML('beforeend',btn('返回首页','go','outline','首页','home'))
 }
 if(page==='首页'){
   home()
   if(m.portable)m.showStatus()
 }
 else if(page==='作答')showRound()
 else if(page==='练习记录')history(s.rounds)
 else if(page==='模拟考试')history(s.rounds.filter(r=>r.mode===page),true)
 else if(page==='我的题库'&&!filter)allBanks()
 else questionList()
}
function ring(n,total,memory){
 let pct=total?Math.round(n/total*100):0
 return '<div class="ring"><svg viewBox="0 0 124 124"><circle cx="62" cy="62" r="54"/><circle cx="62" cy="62" r="54" pathLength="100" stroke-dasharray="'+pct+' 100"/></svg><div><strong>'+pct+'<small>%</small></strong><span>'+(memory?'背题进度':'练习进度')+'</span></div></div>'
}
function home(){
 let s=state(),active=s.rounds.filter(r=>!r.end).sort((a,b)=>(b.touched||b.start)-(a.touched||a.start))[0]
 const memory=memorizing(active)
 let bank=recentNames()[0]
 let list=questions().filter(q=>q.bank===bank),n=active?active.items.filter(i=>memory?i.recall:i.done||active.deadline&&i.value.length).length:0,total=active?.items.length||list.length
 let entries=s.rounds.filter(r=>!memorizing(r)).flatMap(r=>r.items).filter(i=>i.done&&i.value.length&&Math.floor(((i.time||0)+28800000)/86400000)===day())
 let correct=entries.filter(i=>i.ok).length,graded=entries.filter(i=>i.ok!=null).length
 let due=today().length
 let hero='<div class="hero"><div class="intro"><div class="over">'+icon('book',17)+(memory?'上次背题':active?'上次练习':list.length?'推荐练习':'开始学习')+'</div><h2>'+esc(active?.title||bank||'添加第一份题库')+'</h2><p>'+esc(active?.mode||list[0]?.chapter||'导入题目后即可开始')+(active?' · 第 '+(active.pos+1)+' 题':'')+(total?' <em>·</em> 共 '+total+' 题':'')+'</p>'+btn((memory?'继续背题':active?'继续练习':total?'开始练习':'导入题目')+icon('arrow',18),active?'resume':total?'quick':'import','light',active?.id||bank)+'</div>'+ring(n,total,memory)+'</div>'
 let daily='<section class="daily"><header><h3>今日学习</h3>'+btn(icon('settings',17),'settings','iconbtn')+'</header><div class="dailygoal"><strong>'+entries.length+'</strong><span> / '+s.goal+' 题</span><small>正确率 '+(graded?Math.round(correct*100/graded)+'%':'—')+'</small></div><progress value="'+entries.length+'" max="'+s.goal+'"></progress><button data-a="due" class="due">'+icon('calendar',18)+'今日待复习 <b>'+due+' 题</b>'+icon('right',16)+'</button></section>'
 let shortcuts=[['shuffle','随机练习','自由组题','random'],['wrong','错题重练',wrong().length+' 道错题','wrong'],['star','收藏练习',fav().length+' 道收藏','fav'],['exam','模拟考试','限时组卷','exam']]
 $('#content').innerHTML='<div class="heroRow">'+hero+daily+'</div><header class="sectiontitle quickTitle"><h2>快捷练习</h2>'+btn('背题库','memorize','outline','','book')+'</header><div class="shortcuts">'+shortcuts.map(([k,t,d,a],i)=>btn('<b class="tile c'+[2,3,1,4][i]+'">'+icon(k,24)+'</b><span>'+t+'<small>'+d+'</small></span>'+icon('right',16),a,'shortcut')).join('')+'</div><header class="sectiontitle"><h2>最近题库</h2>'+btn('查看全部'+icon('right',16),'go','text','我的题库')+'</header>'+bankRows(recentNames().slice(0,4))
}

function recentNames(){
 const all=banks()
 const currentBank=new Map(questions().map(q=>[q.id,q.bank]))
 const used=state().rounds.slice().sort((a,b)=>(b.touched||b.start)-(a.touched||a.start))
   .map(r=>currentBank.get(r.items.find(i=>currentBank.has(i.q.id))?.q.id))
 return unique([...used,...all])
}
function manageButton(name){
 return '<button class="manageBank" data-a="manageBank" data-v="'+esc(name)+'" aria-label="管理题库 '+esc(name)+'">'+icon('settings',16)+'管理</button>'
}
function manageBank(name){
 const original=questions()
 const oldEmpty=state().emptyBanks||[]
 const group=original.filter(q=>q.bank===name)
 if(!banks().includes(name))return toast('找不到该题库，请重新选择')
 const subjects=new Set(group.map(q=>q.subject||''))
 const mixed=subjects.size>1
 const originalSubject=bankSubject(state(),name)
 const info=group.length+' 道题 · 已练 '+group.filter(q=>stats(q).count).length+' 道 · 收藏 '+group.filter(q=>stats(q).fav).length+' 道'
 const isCurrent=()=>{
   if(original===questions()&&!conflicting())return true
   close()
   if(conflicting())conflict()
   else toast('题库已在另一端更新，请重新打开管理')
   return false
 }
 popup('管理题库','<div class="bankInfo">'+icon('book',18)+esc(info)+'</div>'+
   '<form id="bankForm">'+field('题库名称',input('bankName',name,'输入题库名称','autocomplete="off"'))+
   field('科目',input('bankSubject',originalSubject,mixed?'多个科目，留空保留各题原科目':'可选'))+
   '<small>修改科目会应用到全部 '+group.length+' 道题，章节和来源作业保持不变。</small>'+
   '<div id="bankError" class="danger" role="alert"></div>'+
   '<footer><button type="button" class="text danger" id="removeBank">删除题库</button>'+
   btn('取消','close','outline')+'<button class="primary" type="submit">保存修改</button></footer></form>','bankDialog')
 $('#bankForm').onsubmit=e=>{
   e.preventDefault()
   if(!isCurrent())return
   const dest=$('#bankName').value.trim(),subject=$('#bankSubject').value.trim()
   let error=''
   if(!dest)error='请填写题库名称'
   else if(dest==='*')error='星号用于显示全部题目，请换一个名称'
   else if(banks().some(b=>b!==name&&b.trim()===dest))error='已有同名题库，请换一个名称'
   if(error){
     $('#bankError').textContent=error
     $('#bankName').focus()
     return
   }
   if(dest===name&&subject===originalSubject)return close()
   for(const q of group){
     q.bank=dest
     if(subject!==originalSubject)q.subject=subject
   }
   if(!group.length)state().emptyBanks=oldEmpty.map(b=>b.name===name?{name:dest,subject}:b)
   save()
   go('我的题库',filter===name?dest:'')
   toast('题库修改已保存')
 }
 $('#removeBank').onclick=()=>{
   if(!isCurrent())return
   popup('确认删除题库？','<p>将删除「<strong>'+esc(name)+'</strong>」中的全部 <strong>'+group.length+' 道题</strong>。</p>'+
     '<p class="muted">这些题会从错题本、收藏和复习计划中移除。已完成和进行中的练习仍会保留原题与记录。</p>'+
     '<footer>'+btn('导出备份','export','text')+btn('取消','close','outline')+
     '<button id="confirmRemoveBank" class="primary removeBank">确认删除</button></footer>','bankDialog')
   $('#confirmRemoveBank').onclick=()=>{
     if(!isCurrent())return
     const remaining=original.filter(q=>q.bank!==name)
     state().questions=remaining
     state().emptyBanks=oldEmpty.filter(b=>b.name!==name)
     save()
     go('我的题库')
     $('#content').insertAdjacentHTML('afterbegin','<div class="undoBank" role="status"><span>已删除「'+esc(name)+'」及 '+group.length+' 道题</span><button class="outline" id="undoBank">撤销删除</button></div>')
     // The undo action lives only on this list view and must never replace a newer library.
     $('#undoBank').onclick=()=>{
       if(questions()!==remaining||conflicting())return toast('题库已变更，不能直接撤销')
       state().questions=original
       state().emptyBanks=oldEmpty
       save()
       go('我的题库')
       toast('已恢复题库')
     }
   }
 }
}
function bankRows(names){
 if(!names.length)return empty('没有匹配的题库',btn('导入题目','import','primary'))
 return '<section class="banks">'+names.map((name,i)=>{
   let qs=questions().filter(q=>q.bank===name),head=qs[0]||{subject:bankSubject(state(),name)},n=qs.filter(q=>stats(q).count).length
   const pending=qs.filter(q=>!q.answer.length).length
   let k=/英语/.test(name)?'lang':/数学/.test(name)?'math':/计算机/.test(name)?'screen':'book'
   const badge=pending?btn('待补 '+pending,'pending','pending',name):''
   const manage=page==='我的题库'?manageButton(name):''
   const action=qs.length?btn('去练习'+icon('right',15),'practice','outline',name):btn('新增题目','new','outline',name)
   return '<div class="bank"><button class="banktitle" data-a="bank" data-v="'+esc(name)+'"><b class="tile c'+(i%4+1)+'">'+icon(k,22)+'</b><span>'+esc(name)+'<small>'+esc([head.subject||head.source,head.sample?'示例':'',qs.length+' 题'].filter(Boolean).join(' · '))+'</small></span></button>'+badge+'<div class="bankprog">'+(qs.length?'<span>已练 '+n+' / '+qs.length+'</span><progress value="'+n+'" max="'+qs.length+'"></progress>':'暂无题目')+'</div><div class="bankActions">'+manage+action+'</div></div>'
 }).join('')+'</section>'
}
function allBanks(){
 const pending=questions().filter(q=>!q.answer.length).length
 $('#content').innerHTML='<header class="sectiontitle first"><h3>'+banks().length+' 个题库 · '+questions().length+' 道题</h3><div class="line">'+btn('全部题目','bank','outline','*')+btn('手动录题','new','primary')+'</div></header>'+
 '<div class="shelf"><label class="find">'+icon('search',18)+input('bankQuery','','搜索题库、科目或作业','type="search"')+'</label><select id="order">'+select(['最近导入','最近练习','题量最多','待补答案优先'])+'</select></div>'+
 (pending?'<div class="missingkey"><span>'+icon('edit',17)+' '+pending+' 题待补答案</span>'+btn('集中处理'+icon('right',15),'pending','text','*')+'</div>':'')+'<div id="results"></div>'
 function refresh(){
   const term=$('#bankQuery').value.trim().toLowerCase(),order=$('#order').value
   let names=order==='最近练习'?recentNames():banks()
   const count=new Map()
   for(const b of state().emptyBanks||[]){
     if([b.name,b.subject].join(' ').toLowerCase().includes(term))count.set(b.name,0)
   }
   for(const q of questions()){
     if([q.bank,q.subject,q.source,q.chapter].join(' ').toLowerCase().includes(term))
        count.set(q.bank,(count.get(q.bank)||0)+(order==='待补答案优先'&&q.answer.length?0:1))
   }
   if(['题量最多','待补答案优先'].includes(order))names.sort((a,b)=>(count.get(b)||0)-(count.get(a)||0))
   $('#results').innerHTML=bankRows(names.filter(name=>count.has(name)))
 }
 $('#bankQuery').oninput=refresh;$('#order').onchange=refresh;refresh()
}
function pending(v){
 go('我的题库',v);scope={kinds:[],pending:true};questionList()
}
function searchAll(){
 popup('搜索题库与题目','<label class="find">'+icon('search',18)+input('omni','','输入题库、题干、选项或解析','type="search" autofocus')+'</label><div id="suggest"></div>')
 const results=()=>{
   const term=$('#omni').value.trim().toLowerCase()
   const names=recentNames().filter(t=>t.toLowerCase().includes(term))
   const matches=term?questions().filter(q=>haystack(q).includes(term)):[]
   $('#suggest').innerHTML=(names.length?'<h4>题库</h4>'+names.slice(0,5).map(n=>btn(icon('book',17)+esc(n),'bank','suggestion',n)).join(''):'')+
   (matches.length?'<h4>找到 '+matches.length+' 道题</h4>'+matches.slice(0,12).map(q=>btn('<span>'+esc(q.stem)+'<small>'+esc(q.bank)+' · '+esc(q.type)+'</small></span>'+icon('right',16),'locate','suggestion',q.id)).join(''):'')+
   (!names.length&&!matches.length?'<p class="muted">没找到相关内容，换一个关键词试试。</p>':'')
 }
 $('#omni').oninput=results;$('#omni').focus();results()
}
const haystack=q=>[q.stem,q.note,...q.opts.map(o=>o.text)].join(' ').toLowerCase()
function locate(v){
 const q=questions().find(t=>t.id===v)
 if(!q)return
 go('我的题库',q.bank)
 const row=$('[data-q="'+v+'"]').closest('section')
 row.querySelector('details').open=true
 row.scrollIntoView({block:'center'});row.classList.add('located')
}
function history(list,exam=false){
 $('#content').innerHTML=(exam?'<div class="examcard"><h2>模拟考试</h2><p>按题型设置数量与分值，限时作答，交卷后查看解析。</p>'+btn('创建考试','exam','primary','','plus')+'</div><h2 class="sectiontitle">考试记录</h2>':'')+(list.length?'<section>'+list.map(r=>'<div class="bank"><div class="banktitle"><b class="tile c2">'+icon('time')+'</b><span>'+esc(r.title)+'<small>'+new Date(r.start).toLocaleString('zh-CN')+' · '+esc(r.mode)+'</small></span></div><span class="date">'+(memorizing(r)?'记住 '+r.items.filter(i=>i.recall==='known').length+' / '+r.items.length:r.end?'正确率 '+summary(r).rate:'进行中')+'</span>'+btn(memorizing(r)?(r.end?'背题小结':'继续背题'):r.end?'查看报告':'继续作答',r.end?'report':'resume','outline',r.id)+'</div>').join('')+'</section>':empty('暂时没有记录'))
}
function base(){
 return page==='错题本'?wrong():page==='我的收藏'?fav():questions().filter(q=>q.bank===filter||filter==='*')
}
function matchingList(pending){
 return base().filter(q=>haystack(q).includes(query.toLowerCase())&&(!pending||!q.answer.length)&&(!cat||[q.chapter,q.subject,q.source,...q.sources||[]].includes(cat)))
}
function filtered(){
 return matchingList(scope.pending).filter(q=>!scope.kinds.length||scope.kinds.includes(q.type))
}
function scopeName(){
 const names=types.filter(t=>scope.kinds.includes(t))
 return (scope.pending?'待补答案 · ':'')+(names.length?names.join('、'):'全部题型')
}
function chooseScope(){
 const draft={...scope}
 popup('筛选题目',kindPicker()+'<label class="check"><input id="onlyPending" type="checkbox" '+(draft.pending?'checked':'')+'>只看待补答案的题目</label><footer><small id="scopeCount" role="status"></small><button class="outline" id="resetScope">重置</button><button class="primary" id="applyScope">确定</button></footer>')
 const renderKinds=bindKinds(draft.kinds,kinds=>{draft.kinds=kinds;refresh()})
 function refresh(){
   const list=matchingList(draft.pending)
   renderKinds(list)
   $('#scopeCount').textContent='共 '+list.filter(q=>!draft.kinds.length||draft.kinds.includes(q.type)).length+' 题'
 }
 $('#onlyPending').onchange=e=>{draft.pending=e.target.checked;refresh()}
 $('#resetScope').onclick=()=>{
   $('#onlyPending').checked=draft.pending=false
   $('#popup [data-kind=""]').click()
 }
 $('#applyScope').onclick=()=>{
   scope=draft
   chosen.clear()
   close()
   $('#scope span').textContent=scopeName()
   rows()
 }
 refresh()
}

function questionList(){
 const single=page==='我的题库'&&filter&&filter!=='*'
 const actions=(single&&base().length?btn('补答案','fillKeys','outline'):'')+
   btn('新增题目','new','outline','','plus')+
   (base().length?btn('背题库','memoryFiltered','outline')+btn('练习筛选结果','filtered','primary'):'')
 const categories=unique(base().flatMap(q=>[q.subject,q.chapter,q.source,...q.sources||[]]))
 if(!categories.includes(cat))cat=''
 $('#content').innerHTML='<header class="sectiontitle first qheading"><div class="qtitle">'+
   (filter?btn(icon('back'),'go','iconbtn','我的题库'):'')+'<h3>'+esc(filter==='*'?'全部题目':filter||page)+'</h3>'+
   (single?manageButton(filter):'')+'</div><div class="line">'+actions+'</div></header>'+
   '<div class="filters">'+input('search',query,'搜索题干、选项、解析')+'<select id="category"><option value="">全部科目 / 章节 / 作业</option>'+select(categories,cat)+'</select><button id="scope" aria-haspopup="dialog"><span>'+scopeName()+'</span>⌄</button></div><div id="questionNotice"></div><div id="rows"></div>'
 $('#search').oninput=e=>{query=e.target.value;chosen.clear();rows()}
 $('#category').onchange=e=>{cat=e.target.value;chosen.clear();rows()}
 $('#scope').onclick=chooseScope
 rows()
}
function questionCard(q){
 const title=[q.type,q.chapter||q.source,!q.answer.length?'待补答案':''].filter(Boolean).join(' · ')
 const ops=btn(icon('star',18,stats(q).fav),'star','iconbtn',q.id)+
   btn('编辑','edit','text',q.id,'edit')+btn('删除','removeQuestion','text danger',q.id)
 const meta=[q.bank,q.source,q.num&&'原题号 '+q.num,q.origin,...q.sources||[]].filter(Boolean).join(' · ')
 return '<section class="question libraryQuestion"><header><label class="check"><input type="checkbox" data-q="'+q.id+'" '+(chosen.has(q.id)?'checked':'')+'>'+esc(title)+'</label><div class="qtools">'+ops+'</div></header>'+
   '<p>'+esc(q.stem)+'</p><details><summary>查看详情</summary>'+(q.pic?'<img class="attachment" src="'+esc(q.pic)+'">':'')+
   q.opts.map((o,i)=>'<p>'+String.fromCharCode(65+i)+'. '+esc(o.text)+'</p>').join('')+
   '<p>参考答案　'+esc(display(q)||'待补充')+'</p><p>'+esc(q.note)+'</p><small>'+esc(meta)+'</small></details></section>'
}
function rows(){
 const qs=filtered()
 const visible=new Set(qs.map(q=>q.id))
 for(const key of chosen)if(!visible.has(key))chosen.delete(key)
 const expanded=new Set([...document.querySelectorAll('#rows details[open]')].map(el=>el.closest('section').querySelector('[data-q]').dataset.q))
 const toolbar=qs.length?'<div class="line toolbar">'+btn(chosen.size?'取消选择':'全选 '+qs.length+' 题','all','text')+
   (chosen.size?btn('练习所选 '+chosen.size+' 题','selectedPractice','text')+btn('批量分类','group','text')+btn('删除所选','delete','text danger'):'')+'</div>':''
 $('#rows').innerHTML=toolbar+(qs.length?qs.map(questionCard).join(''):empty(!base().length&&filter&&filter!=='*'?'题库是空的，点击上方「新增题目」开始录入。':'暂无符合条件的题目'))
 for(const el of document.querySelectorAll('#rows [data-q]')){
   if(expanded.has(el.dataset.q))el.closest('section').querySelector('details').open=true
   el.onchange=()=>{el.checked?chosen.add(el.dataset.q):chosen.delete(el.dataset.q);rows()}
 }
}
function removeQuestions(keys){
 const before=questions(),oldEmpty=state().emptyBanks||[]
 const deleting=filtered().filter(q=>keys.has(q.id))
 if(!deleting.length)return toast('请先选择题目')
 const ids=new Set(deleting.map(q=>q.id))
 const preview=deleting.slice(0,3).map(q=>'<div><small>'+esc(q.bank) +' · '+esc(q.type)+'</small><p>'+esc(q.stem)+'</p></div>').join('')
 popup('删除 '+deleting.length+' 道题？','<div class="deletePreview">'+preview+
   (deleting.length>3?'<small>另有 '+(deleting.length-3)+' 道已选题目</small>':'')+'</div>'+
   '<p class="muted">所选题目将从题库、收藏、错题本和复习计划中移除。题库本身和已有练习记录会保留。</p>'+
   '<footer>'+btn('取消','close','outline')+'<button id="confirmQuestionDelete" class="primary removeBank">确认删除</button></footer>','bankDialog')
 $('#confirmQuestionDelete').onclick=()=>{
   close()
   if(before!==questions()||conflicting())return toast('题库已更新，请重新选择要删除的题目')
   const remaining=before.filter(q=>!ids.has(q.id))
   replaceQuestions(state(),remaining)
   const previous={cat,scope,query}
   chosen.clear();save();render()
   $('#questionNotice').innerHTML='<div class="undoBank" role="status"><span>已删除 '+deleting.length+' 道题</span><button class="outline" id="undoQuestions">撤销删除</button></div>'
   $('#undoQuestions').onclick=()=>{
     if(remaining!==questions()||conflicting())return toast('题库已更新，无法直接撤销')
     state().questions=before
     state().emptyBanks=oldEmpty
     cat=previous.cat;scope=previous.scope;query=previous.query
     save();render();toast('已恢复 '+deleting.length+' 道题')
   }
 }
}
addEventListener('questionSaved',e=>{
 const {q,previous}=e.detail
 chosen.clear()
 if(!previous||!base().some(t=>t.id===q.id)){
   page='我的题库';filter=q.bank
 }
 if(!filtered().some(t=>t.id===q.id)){query=cat='';scope={kinds:[]}}
 render()
 const el=$('#rows [data-q="'+q.id+'"]')?.closest('section')
 if(el){el.classList.add('located');el.scrollIntoView({block:'nearest'})}
})
function appearance(){
 popup('外观主题','<p class="muted">选择适合你的阅读配色，保存在当前设备。</p><div class="themegrid">'+themes.map(([t,accent,deep,mid,light,sky,sun,bg],i)=>btn('<div>'+[deep,mid,light,sky].map(c=>'<i style="background:'+c+'"></i>').join('')+'</div>'+t+(+localStorage.theme===i?icon('check',16):''),'theme','swatch '+(+localStorage.theme===i?'picked':''),i)).join('')+'</div>')
 $('.dialogbody').insertAdjacentHTML('beforeend','<label class="check"><input type="checkbox" id="plain" '+(localStorage.plain==='yes'?'checked':'')+'>纯色模式（关闭首页渐变和纹理）</label>')
 $('#plain').onchange=e=>{document.body.classList.toggle('plain',e.target.checked);localStorage.plain=e.target.checked?'yes':'no'}
}
function account(){
 if(conflicting())return conflict()
 if(m.portable){m.account();bindBackup();return}
 popup(m.name?'个人账号':'跨设备同步',m.name?'<h3>'+esc(m.name)+'</h3><p>'+esc(m.status)+' · 在其他设备访问同一服务并登录，即可接续练习。</p>'+btn('退出登录','logout','outline'):'<p>注册后保留当前访客的题库和进度。登录已有账号将切换到该账号的数据，请先备份访客内容。</p>'+field('账号',input('username','','2–32 个字','autocomplete="username"'))+field('密码',input('pwd','','至少 8 位','type="password" autocomplete="current-password"'))+'<footer>'+btn('备份','export','text')+btn('注册并同步','register','outline')+btn('登录','login','primary')+'</footer>')
 const link=m.cloud?'<div class="line wrapline"><a href="'+esc(m.cloud.url)+'" target="_blank" rel="noopener noreferrer">打开云端版</a></div>'+(m.cloud.qr?'<img width="180" height="180" style="display:block;margin:0 auto" src="/cloud.svg" alt="拾题云端版二维码">':''):''
 $('.dialogbody').insertAdjacentHTML('beforeend','<hr><h3>手机独立使用</h3>'+link+'<p class="muted">首次迁移请在这里导出备份，在云端版首页点「同步与迁移」读取备份，确认后上传。此后两端都用云端版。原本机版数据不会自动上传。</p>'+btn('导出迁移备份','export','outline')+'<hr><details><summary>仅在同一 Wi-Fi 内使用</summary><p class="muted">双击 phone.cmd，手机访问窗口显示的地址，登录同一个拾题本地账号。此模式需要电脑保持开机。</p></details>')
}
function settings(){
 let s=state()
 popup('偏好设置',field('每日目标题数',input('goal',s.goal,'','type="number"'))+field('连续答对几次移出错题本',input('mastery',s.mastery,'','type="number"'))+field('复习间隔（天，用逗号分隔）',input('gaps',s.gaps.join(', ')))+'<footer>'+btn('保存设置','prefs','primary')+'</footer><hr><h3>数据管理</h3><p class="muted">备份包含题库、附件和全部练习记录。</p><div class="line wrapline">'+btn('导出备份','export','outline')+btn('恢复备份','restore','outline')+btn('移除示例题','samples','text danger')+'</div><input hidden type="file" id="backup" accept=".json">')
 bindBackup()
}
function bindBackup(){
 $('#backup').onchange=async e=>{
 if(!e.target.files.length)return
 try{
 let b=JSON.parse(await e.target.files[0].text())
 validateBackup(b)
 backup=b
 popup('确认恢复','<p>备份包含 '+b.questions.length+' 道题、'+b.rounds.length+' 轮练习。恢复将替换当前全部数据，不会合并两边的进度。</p><footer>'+btn('先备份当前数据','export','outline')+btn('确认替换','replace','primary')+'</footer>')
 }catch{toast('备份格式无效，原数据已保留')}
 }
}
function validateBackup(b){
 if(b.emptyBanks!==undefined&&(!Array.isArray(b.emptyBanks)||b.emptyBanks.some(t=>!t||typeof t.name!=='string'||typeof t.subject!=='string'||!t.name.trim()||t.name==='*')))throw Error()
 const str=v=>typeof v==='string'
 const key=v=>str(v)&&/^[0-9a-f]{24}$/.test(v)
 const qok=q=>key(q.id)&&str(q.stem)&&str(q.bank)&&types.includes(q.type)&&q.opts.every(o=>key(o.id)&&str(o.text))&&q.answer.every(str)&&(!q.pic||/^data:image\/(jpeg|png|webp);base64,/.test(q.pic))&&(!q.sources||Array.isArray(q.sources))
 if(b.version!==1||!b.questions.every(qok)||!b.rounds.every(r=>key(r.id)&&Number.isFinite(r.start)&&r.items.length&&r.items.every(i=>key(i.id)&&qok(i.q)&&i.value.every(str)&&Number.isFinite(i.points)))||!b.gaps.length||!b.gaps.every(Number.isInteger)||!Number.isInteger(b.goal)||!Number.isInteger(b.mastery)||!b.stats||typeof b.stats!=='object'||JSON.stringify(b).length>45000000)throw Error()
}
function conflict(){
 popup('另一台设备也修改了数据','<p>两份进度已分开保留。选择要继续使用的版本，另一份会自动下载为备份。</p><footer>'+btn('使用此设备','local','outline')+btn('使用服务端','remote','primary')+'</footer>')
}
let latestImport
addEventListener('imported',e=>{
 latestImport=e.detail
 const {ids,bank,skipped}=latestImport
 $('#content').insertAdjacentHTML('afterbegin','<section class="success"><b>'+icon('check',20)+'</b><div><h3>已完成入库</h3><small>'+esc(bank)+' · '+ids.length+' 题'+(skipped?' · 跳过 '+skipped+' 项':'')+'</small></div>'+btn('练习本批','batchStart','primary','','arrow')+'</section>')
})
const actions={
 batchStart:()=>{
   const map=new Map(questions().map(q=>[q.id,q]))
   startList(latestImport.ids.map(key=>map.get(key)).filter(Boolean),latestImport.bank)
 },
 manageBank,searchAll,locate,pending,fillKeys:()=>openImport(filter,3,cat),selectedPractice:()=>setup({list:filtered().filter(q=>chosen.has(q.id)),title:'专项练习'}),
 // The click dispatcher also passes the button. Only bank links supply a filter.
 go:pageName=>go(pageName),menu:()=>document.body.classList.toggle('navopen'),close,account,themes:appearance,theme:v=>{theme(+v);appearance()},settings,
 import:()=>openImport(filter==='*'?'':filter),new:v=>editQuestion(null,v||(filter==='*'?'':filter)),edit:v=>editQuestion(questions().find(q=>q.id===v)),
 bank:v=>go('我的题库',v),quick:v=>startList(questions().filter(q=>q.bank===v),v),practice:v=>setup({bank:v}),
 memorize:()=>setup({memory:true}),
 memoryFiltered:()=>setup({memory:true,list:filtered(),title:filter&&filter!=='*'?filter:page}),
 random:()=>setup({random:true}),exam:()=>setup({exam:true}),wrong:()=>setup({list:wrong(),title:'错题重练'}),fav:()=>setup({list:fav(),title:'收藏练习'}),
 due:()=>today().length?startList(today(),'今日复习'):toast('今天没有到期题目。完成练习后会自动安排复习。'),
 filtered:()=>setup({list:filtered(),title:filter&&filter!=='*'?filter:page}),
 star:v=>{let st=state().stats[v]??={count:0,streak:0,level:-1};st.fav=!st.fav;save();rows()},
 all:()=>{if(chosen.size)chosen.clear();else filtered().forEach(q=>chosen.add(q.id));rows()},
 group:()=>chosen.size?popup('批量分类',field('新题库',input('dest','','留空保留原值'))+field('章节',input('section','','留空保留原值'))+'<footer>'+btn('确认修改','groupSave','primary')+'</footer>'):toast('请先选择题目'),
 groupSave:()=>{
   const bank=$('#dest').value.trim(),chapter=$('#section').value.trim()
   if(bank==='*')return toast('请换一个题库名称')
   replaceQuestions(state(),questions().map(q=>chosen.has(q.id)?{...q,bank:bank||q.bank,chapter:chapter||q.chapter}:q))
   save();go('我的题库')
 },
 removeQuestion:v=>removeQuestions(new Set([v])),
 delete:()=>removeQuestions(chosen),
 prefs:()=>{let s=state(),gaps=$('#gaps').value.split(/[,，]/).map(Number),goal=+$('#goal').value,mastery=+$('#mastery').value
 if(![goal,mastery,...gaps].every(n=>Number.isInteger(n)&&n>0&&n<=10000))return toast('请输入有效的正整数')
 Object.assign(s,{goal,mastery,gaps});save();close();render()},
 export:()=>download('拾题备份-'+Date.now()+'.json',state()),restore:()=>$('#backup').click(),
 replace:()=>{m.state=backup;save(true);go('首页')},
 samples:()=>{if(confirm('移除示例题目？已有练习记录会保留。')){state().questions=questions().filter(q=>!q.sample);save();go('首页')}},
 remote:()=>{download('此设备备份.json',state());close();resolveConflict(false)},
 local:()=>{download('服务端备份.json',conflicting().state);close();resolveConflict(true)},
 ...practice,...imports
}
async function auth(a){
 await flush()
 if(dirty())return toast('请先完成同步后重试')
 if(a==='logout'){await api('logout');location.reload();return}
 let data=await api(a,{name:$('#username').value,pwd:$('#pwd').value})
 await init(data);go('首页');toast('账号已连接')
}
document.addEventListener('click',async e=>{
 let el=e.target.closest('[data-a]')
 if(!el)return
 let {a,v}=el.dataset
 if(a!=='menu')document.body.classList.remove('navopen')
 try{
 if(['login','register','logout'].includes(a))await auth(a)
 else if(actions[a])await actions[a](v,el)
 }catch(err){toast(err.message);console.error(err)}
})
addEventListener('navigate',e=>go(e.detail))
document.addEventListener('keydown',e=>{
 if(!m.state)return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!dialog().open&&page!=='作答'){e.preventDefault();searchAll();return}
 if(page!=='作答'||dialog().open||current()?.end||e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.target.matches('textarea,input,select'))return
 let action=null
 if(/^[a-j]$/i.test(e.key))action=document.querySelectorAll('.option')[e.key.toUpperCase().charCodeAt(0)-65]
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   let pos=current().pos+(e.key==='ArrowRight'?1:-1)
   action=document.querySelector('.numbers [data-v="'+pos+'"]')
 }
 if(e.key==='Enter'&&!e.target.matches('button'))action=$(memorizing(current())?'.answerbar [data-a=reveal]':'.answerbar .primary')
 if(action){e.preventDefault();action.click()}
})
addEventListener('remote',render)
addEventListener('conflict',conflict)
if(m.offline)window.shitiBack=()=>{
 if(dialog().open){close();return true}
 if(document.body.classList.contains('navopen')){document.body.classList.remove('navopen');return true}
 if(page==='首页')return false
 go(page==='我的题库'&&filter?'我的题库':'首页')
 return true
}
try{
 if(await init()!==false){
 render()
 finishExpired()
 setInterval(finishExpired,1000)
 }
}catch(err){
 $('#shell').innerHTML=empty(esc((m.offline?'读取题库失败。请先保留应用数据，关闭并重试。':m.portable?'无法打开本机题库，请允许浏览器保存网站数据，退出隐私模式后重试。':'无法启动，请检查服务并刷新。')+err.message))
 console.error(err)
}
