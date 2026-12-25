import {letters,normal,parse,options,id,types,setAnswer,display,objective,issue} from './core.js'
export const columns=['忽略','题号','题型','题干',...letters.slice(0,10),'答案','解析','我的答案','章节','科目','来源作业']
const aliases={
  序号:'题号',编号:'题号',id:'题号',类型:'题型',试题类型:'题型',type:'题型',
  题目:'题干',题目内容:'题干',标题:'题干',内容:'题干',问题:'题干',试题内容:'题干',question:'题干',stem:'题干',
  正确选项:'答案',正确答案:'答案',标准答案:'答案',参考答案:'答案',answer:'答案',key:'答案',
  您的答案:'我的答案',学生答案:'我的答案',考生答案:'我的答案',我的作答:'我的答案',
  答案解析:'解析',试题解析:'解析',题目解析:'解析',explanation:'解析',解题思路:'解析',作业:'来源作业',学科:'科目'
}
export function header(t){
  const s=normal(t).replace(/\s+|[（(](必填|选填)[)）]|[：:*]/g,'')
  const opt=s.match(/^(?:选项|答案选项|选项内容|option)?([a-j]|[1-9])(?:选项)?$/i)
  if(opt)return Number(opt[1])?letters[+opt[1]-1]:opt[1].toUpperCase()
  return aliases[s.toLowerCase()]|| (columns.includes(s)?s:'忽略')
}
export function mapTable(p){
  const idx=p.table.findIndex(row=>row.some(s=>header(s)==='题干'))
  p.header=idx<0?0:idx
  p.mapping=p.table[p.header].map(header)
  remap(p)
}
export function tableRows(p,batch={}){
  const result=[]
  for(let j=p.header+1;j<p.table.length;j++){
    const row=p.table[j]
    const val=k=>String(row[p.mapping.indexOf(k)]??'').trim()
    if(!row.some(t=>String(t).trim()))continue
    const opts=[],problems=[]
    for(const ch of letters.slice(0,10)){
      if(!val(ch))continue
      if(ch!==letters[opts.length])problems.push('表格选项不连续')
      opts.push(val(ch).replace(new RegExp('^'+ch+'[、．.]\\s*','i'),''))
    }
    let kind=val('题型').replace(/题$/,'').replace('项选择','选').replace('是非','判断').replace('案例分析','案例')
    if(!types.includes(kind)){
      if(kind)problems.push('请核对题型')
      kind=opts.length?'多选':/^(正确|错误|√|×|对|错)$/.test(val('答案'))?'判断':'简答'
    }
    let raw=val('答案')
    if(kind==='判断'&&/^(错误|错|×)$/.test(opts[0]))raw=/^A$/i.test(raw)?'错误':/^B$/i.test(raw)?'正确':raw
    const num=val('题号')||String(j-p.header)
    const q=setAnswer({...batch,num,id:id(),stem:val('题干'),type:kind,opts:options(kind==='判断'?['正确','错误']:opts),
      note:val('解析'),mine:val('我的答案'),mark:'',origin:p.name+' · 第 '+(j+1)+' 行',
      chapter:val('章节')||batch.chapter,subject:val('科目')||batch.subject,source:val('来源作业')||batch.source},raw)
    if(!val('题型')&&kind==='多选'&&q.answer.length<=1)q.type='单选'
    if(p.mapping.some((k,i)=>k!=='忽略'&&p.mapping.indexOf(k)!==i))problems.push('表格列映射重复')
    q.warn=[...new Set(problems)].join(' · ')
    result.push(q)
  }
  return result
}
export function remap(p){
  p.generated=tableRows(p).map(q=>[q.num+'. 【'+q.type+'题】'+q.stem,...q.opts.map((o,j)=>letters[j]+'. '+o.text),
    '我的答案：'+q.mine,'正确答案：'+(display(q)||q.raw),'解析：'+q.note].join('\n')).join('\n\n')
  p.text=p.generated
}
export function readParts(inputs,batch){
  const result=[]
  let group=[],doc
  function finish(){
    if(!group.length)return
    let text='',positions=[]
    for(const part of group){
      positions.push({offset:text.length,part})
      text+=part.text+'\n'
    }
    for(let q of parse(text,batch)){
      const pos=positions.findLast(o=>o.offset<=q.offset)
      q.origin=pos?.part.name
      result.push(q)
    }
    group=[]
  }
  for(const part of inputs){
    if(part.table&&part.generated===part.text){
      finish()
      result.push(...tableRows(part,batch))
      continue
    }
    if(!part.text?.trim())continue
    if(part.doc!==doc){finish();doc=part.doc}
    group.push(part)
  }
  finish()
  return result
}

// When the same question is reused, an assignment may have a different number and option order.
export function sourceLink(original,incoming){
  const order=incoming.opts.map(o=>original.opts.find(x=>normal(x.text)===normal(o.text))?.id)
  return {source:incoming.source,num:incoming.num,order}
}
export function matchKey(questions,batch,num,raw){
  const candidates=[]
  for(const q of questions){
    if(q.bank!==batch.bank)continue
    const direct=q.source===batch.source&&q.num===num
    if(direct)candidates.push({q})
    for(const link of q.links||[]){
      if(link.source===batch.source&&link.num===num)candidates.push({q,link})
    }
  }
  if(candidates.length!==1||!raw)return null
  const {q:old,link}=candidates[0]
  const q=structuredClone(old)
  if(link&&objective(q)){
    const opts=link.order.map(k=>q.opts.find(o=>o.id===k))
    if(opts.length!==q.opts.length||!opts.every(Boolean))return null
    const mapped=setAnswer({...q,opts},raw)
    if(!mapped.answer.length)return null
    raw=display(q,mapped.answer)
  }
  setAnswer(q,raw)
  if(old.answer.length&&display(old)!==display(q))q.warn='原答案为 '+display(old)+'，确认覆盖后再勾选'
  if(link)q.linkLabel='来源题号 '+num+'，已按选项内容换算'
  return q
}
