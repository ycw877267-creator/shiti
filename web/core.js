export const types=['单选','多选','判断','填空','简答','案例']
export const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('')
export const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
export const objective=q=>types.slice(0,3).includes(q.type)
// Normalize typography without changing exponents, subscripts or mathematical symbols.
const narrow=s=>String(s).replace(/[０-９Ａ-Ｚａ-ｚ]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248))
export const normal=t=>narrow(t).normalize('NFC').replace(/\s+/g,' ').trim()
export const match=(a,b)=>a.length===b.length&&a.every(i=>b.includes(i))
export const fingerprint=q=>JSON.stringify([q.type,normal(q.stem),q.opts.map(o=>normal(o.text)).sort(),q.pic||''])
export function options(lines,old=[]){
  const used=new Set()
  return lines.filter(t=>t.trim()).map(t=>{
    const text=t.trim()
    const origin=old.find(o=>!used.has(o.id)&&o.text===text)
    const key=origin?.id||id()
    used.add(key)
    return {id:key,text}
  })
}
const trueValue=/^(正确|对|是|√|✓|✔|T|true|A)$/i
const falseValue=/^(错误|错|否|×|✗|✘|F|false|B|X)$/i
const symbols=s=>narrow(s).trim().replace(/^[（(【[]|[）)】\]。；;]+$/g,'').trim()
function answerIds(q,s){
  const matchText=t=>q.opts.filter(o=>normal(o.text)===normal(t))
  const byText=matchText(s)
  if(byText.length===1&&!/^[a-z]$/i.test(s))return [byText[0].id]
  const parts=s.split(/[、,，;；|]+/).map(t=>t.trim())
  if(parts.length>1&&parts.every(t=>matchText(t).length===1&&!/^[a-z]$/i.test(t)))return parts.map(t=>matchText(t)[0].id)
  const values=[...new Set(s.toUpperCase().replace(/[\s、,，;；|.。()（）]/g,''))]
  if(values.length&&values.every(c=>q.opts[letters.indexOf(c)]))return values.map(c=>q.opts[letters.indexOf(c)].id)
  const tagged=s.match(/^([a-z])\s*[.、:：．]\s*(.+)$/i)
  if(tagged){
    const o=q.opts[letters.indexOf(tagged[1].toUpperCase())]
    if(o&&normal(o.text)===normal(tagged[2]))return [o.id]
  }
  return []
}
export function setAnswer(q,raw){
  q.raw=String(raw??'').trim()
  q.answer=[]
  if(!q.raw)return q
  const s=symbols(q.raw)
  if(!objective(q))q.answer=[q.raw]
  else if(q.type==='判断'){
    let idx=trueValue.test(s)?0:falseValue.test(s)?1:-1
    if(q.opts[idx])q.answer=[q.opts[idx].id]
  }else{
    q.answer=[...new Set(answerIds(q,s))]
    if(q.type==='单选'&&q.answer.length>1)q.answer=[]
  }
  return q
}
export function display(q,a=q.answer){
  if(!objective(q))return a.join('')
  return q.opts.map((o,i)=>a.includes(o.id)?q.type==='判断'?o.text:letters[i]:'').join('')
}
export function issue(q){
  if(!q.stem.trim())return '缺少题干'
  if(objective(q)&&q.opts.length<2)return '选项不完整'
  if(q.opts.length>letters.length)return '选项过多'
  if(new Set(q.opts.map(o=>normal(o.text))).size<q.opts.length)return '选项重复'
  if(!q.answer.length)return q.raw?'答案与选项不符':'待补答案'
  return ''
}
export function answerMap(text){
  const map=new Map()
  const clean=narrow(text).replace(/[：．，；）]/g,s=>':.,;)'['：．，；）'.indexOf(s)])
  for(const m of clean.matchAll(/(?:^|[\s,;、])(?:第[ \t]*)?(\d{1,5})[ \t]*(?:题[ \t]*)?[.、:)]?[ \t]*([A-Z](?:[ \t、,]*[A-Z])*|正确|错误|对|错|√|×|✓|✔|✘)(?=\s|[,;、。]|$)/gim)){
    const key=String(+m[1])
    map.set(key,map.has(key)?null:m[2])
  }
  return map
}

const kinds='单项选择|多项选择|不定项选择|单选|多选|判断|是非|填空|简答|论述|案例分析|案例'
const typePattern=new RegExp(String.raw`^(?:[【(（\[]\s*)?(${kinds})(?:题|(?=\s*[】)）\]:：]))(?:[，,\s]+[\d.]+\s*分)?\s*[】)）\]:：]?`,'u')
const sectionPattern=new RegExp(String.raw`^[一二三四五六七八九十]+[、.．]\s*(${kinds})题(?:[（(\s].*)?$`)
function kindOf(s){
  return ({单项选择:'单选',多项选择:'多选',不定项选择:'多选',是非:'判断',论述:'简答',案例分析:'案例'})[s]||s
}
const numberPattern=/^(?:第\s*(\d{1,5})\s*题[.、：:]?|[（(](\d{1,5})[）)]|(\d{1,5})(?:[ \t]*[.．](?!\d)|[ \t]*[、，,）)﹑:：]|(?=\s*[【[(（](?:单|多|判|填|简|案))))\s*/
const personal='我的答案|我的选择答案|我选择的答案|您选择的答案|你提交的答案|您提交的答案|您的答案|你的答案|学生答案|本人答案|用户答案|所选答案|考生答案|作答答案|我的作答|我的选择|我的回答|个人答案|您选的答案|作答结果'
const keys=personal+'|正确答案|标准答案|参考答案|正确选项|参考选项|答案解析|试题解析|本题解析|解析|解答|批改结果|得分|答案'
const labels=new RegExp(String.raw`(?:[【\[]\s*(${keys})\s*[】\]]\s*[:：]?|(${keys})[ \t]*[:：]|^(${keys})[ \t]*$)`,'gm')
function splitFields(text){
  const markers=[...text.matchAll(labels)]
  const result={body:text.slice(0,markers[0]?.index).trim(),mine:'',mark:'',note:'',answers:[]}
  for(let i=0;i<markers.length;i++){
    const m=markers[i],label=m[1]||m[2]||m[3]
    let value=text.slice(m.index+m[0].length,markers[i+1]?.index).trim()
    if(!/解析|解答/.test(label))value=value.replace(/\n\s*\d+(?:\.\d+)?\s*分\s*$/,'').trim().replace(/[；;]$/,'')
    if(!value)continue
    if(personal.split('|').includes(label))result.mine=value
    else if(/解析|解答/.test(label))result.note=[result.note,value].filter(Boolean).join('\n')
    else if(['批改结果','得分'].includes(label))result.mark=value
    else if(label!=='答案'||!/[的答选交填写生]$/.test(text.slice(0,m.index)))result.answers.push(value)
  }
  return result
}
function splitChoices(body,kind){
  if(['简答','填空','案例'].includes(kind))return {stem:body,lines:[],warning:''}
  const labels=/(?:^|(?<=[\s：:？?。；;）)\u3400-\u9fff\d]))(?:[（(]([A-Ja-j])[）)]|([A-Ja-j])[ \t]*[.．、，:：)）]|^([A-J])(?:[ \t]+(?=\S)|[ \t]*\n(?=\S)))/gm
  const hits=[...body.matchAll(labels)]
  const first=hits.findIndex(m=>(m[1]||m[2]||m[3]).toUpperCase()==='A')
  if(first<0||first===hits.length-1&&!kind)return {stem:body,lines:[],warning:''}
  const marks=hits.slice(first)
  let warning=''
  const lines=marks.map((m,i)=>{
    const value=body.slice(m.index+m[0].length,marks[i+1]?.index).trim().replace(/\n+/g,' ').replace(/[;；]$/,'')
    if((m[1]||m[2]||m[3]).toUpperCase()!==letters[i]||!value)warning='选项编号不连续，请核对原文'
    return value
  })
  return {stem:body.slice(0,marks[0].index).trim(),lines,warning}
}
export function parse(text,meta={}){
  const clean=narrow(text).replace(/\r\n?/g,'\n').replace(/[\u200b\ufeff]/g,'').replace(/\u3000/g,' ')
    .replace(/^[ \t]*(?:第\s*\d+\s*页(?:\s*[\/共]\s*\d+\s*页?)?|返回顶部|上一题|下一题|查看解析|收起解析)[ \t]*$/gm,'')
  const tailMarker=/^(?:[ \t]*)(?:参考答案|标准答案|答案汇总|答案表|答案)[ \t]*[:：]?\s*(?=(?:第\s*)?\d+\s*[题.．、:：)）]?\s*(?:[A-J]|正确|错误|对|错|√|×|✓)(?:[A-J、，, \t;；\n]|$))/mi.exec(clean)
  const tail=answerMap(tailMarker?clean.slice(tailMarker.index+tailMarker[0].length):'')
  const rows=clean.slice(0,tailMarker?.index).split('\n')
  const blocks=[]
  let section='',cur,offset=0
  function begin(num,kind,at){
    cur={num,kind,at,lines:[]}
    blocks.push(cur)
  }
  for(const rawLine of rows){
    const pos=offset
    offset+=rawLine.length+1
    let line=rawLine.trim()
    if(!line)continue
    const heading=line.match(sectionPattern)
    if(heading){section=kindOf(heading[1]);cur=null;continue}
    const num=line.match(numberPattern)
    if(num)line=line.slice(num[0].length)
    const explicit=line.match(typePattern)
    if(num||explicit&&(!cur||cur.lines.length)){
      begin(num?String(+(num[1]||num[2]||num[3])):'',section,pos)
    }
    if(!cur)begin('',section,pos)
    if(explicit){cur.kind=kindOf(explicit[1]);line=line.slice(explicit[0].length).trim()}
    if(line)cur.lines.push(line)
  }
  return blocks.map(({num,kind,lines,at},index)=>{
    const f=splitFields(lines.join('\n'))
    let {stem,lines:choices,warning}=splitChoices(f.body,kind)
    const warnings=warning?[warning]:[]
    if(!num&&!kind&&!choices.length&&!f.answers.length&&blocks.length>1)warnings.push('未发现题号，可能是页眉或残缺片段')
    if(tail.has(num)){
      if(tail.get(num))f.answers.push(tail.get(num))
      else warnings.push('答案表中题号重复')
    }
    let raw=f.answers[0]||''
    if(!kind&&choices.length===2&&trueValue.test(choices[0])&&falseValue.test(choices[1]))kind='判断'
    if(!kind)kind=choices.length?'单选':/^(正确|错误|对|错|√|×|✓|✔|✘)$/.test(raw)?'判断':/_{2,}/.test(stem)?'填空':'简答'
    if(kind==='判断'){
      if(choices.length===2&&falseValue.test(choices[0])&&trueValue.test(choices[1])){
        f.answers=f.answers.map(a=>/^a$/i.test(a)?'错误':/^b$/i.test(a)?'正确':a)
        raw=f.answers[0]||''
      }else if(choices.length&&!(choices.length===2&&trueValue.test(choices[0])&&falseValue.test(choices[1])))warnings.push('判断选项不明确')
      choices=['正确','错误']
    }
    const q={...meta,id:id(),num,stem,type:kind,opts:options(choices),mine:f.mine,note:f.note,mark:f.mark}
    if(kind==='单选'&&!blocks[index].kind&&answerIds(q,symbols(raw)).length>1)q.type='多选'
    setAnswer(q,raw)
    if(f.answers.some(a=>display(setAnswer({...q},a))!==display(q)))warnings.push('标准答案冲突：'+f.answers.join(' / '))
    q.warn=warnings.join(' · ')
    Object.defineProperty(q,'offset',{value:at})
    return q
  }).filter(q=>q.stem||q.num||q.opts.length||q.raw)
}
export function shuffle(list){
  let a=list.slice()
  for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a
}
export function itemFor(question,mix,points=1){
  let q=structuredClone(question)
  if(mix&&['单选','多选'].includes(q.type)&&!q.opts.some(o=>/以上|上述|以下|前[两三]|[A-Z][、和与][A-Z]/.test(o.text)))q.opts=shuffle(q.opts)
  return {id:id(),q,points,value:[],done:false,ok:null}
}
export function review(state,item,day){
  if(item.applied||item.ok==null)return
  item.applied=true
  let s=state.stats[item.q.id]??={streak:0,level:-1,count:0}
  s.count++
  if(!item.ok){s.wrong=true;s.streak=0;s.level=0;s.due=day+1}
  else{
    s.streak++
    if(s.streak>=state.mastery)s.wrong=false
    if(s.last!==day){s.level=Math.min(state.gaps.length-1,s.level+1);s.due=day+state.gaps[s.level]}
  }
  s.last=day
}
export function summary(r){
  let right=r.items.filter(i=>i.ok===true).length,wrong=r.items.filter(i=>i.ok===false&&i.value.length).length
  let skipped=r.items.filter(i=>!i.value.length).length
  return {right,wrong,skipped,pending:r.items.length-right-wrong-skipped,rate:right+wrong?Math.round(right*100/(right+wrong))+'%':'暂无数据',score:r.items.reduce((n,i)=>n+(i.ok?i.points:0),0)}
}
