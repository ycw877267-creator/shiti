import assert from 'node:assert/strict'
import {parse,display,issue,answerMap,fingerprint} from './web/core.js'
import {readParts,matchKey,sourceLink,mapTable,tableRows} from './web/sources.js'
import {decode} from './web/assist.js'

function inspect(source,expected){
  const qs=parse(source)
  assert.deepEqual(qs.map(q=>[q.type,display(q)]),expected,source)
  return qs
}
const full=inspect('１．【单选题】中国首都？\nＡ．北京Ｂ．上海\n我的答案：Ｂ 正确答案：Ａ',[['单选','A']])[0]
assert.equal(full.mine,'B')
assert.equal(full.opts[0].text,'北京')
for(const label of ['我的答案','您的答案','学生答案','我的作答','考生答案','你提交的答案','个人答案','我选择的答案']){
  const q=inspect('1. 哪个是水果？\nA、苹果 B、土豆\n'+label+'：A',[['单选','']])[0]
  assert.equal(issue(q),'待补答案')
}
inspect('1. 水的化学式？\nA.H₂O B.CO₂\n正确答案：H₂O\n2.（多选题，3分）哪些是质数？\nA.2 B.3 C.4\n答案：2、3',[['单选','A'],['多选','AB']])
inspect('第 1 题【单选题】题干\nA\n苹果\nB\n橙子\n参考答案:B. 橙子',[['单选','B']])
inspect('一、单选题（共2题）\n1. 1+1=？\nA.1 B.2\n2. 2+2=？\nA.5 B.4\n答案：1.B 2.B',[['单选','B'],['单选','B']])
inspect('【判断题】0是正数。\nA.错误 B.正确\n正确答案：A\n【判断题】0是偶数。\n答案：√',[['判断','错误'],['判断','正确']])
inspect('【填空题】水的分子式是___。\n答案：H₂O\n【简答题】请说明\n参考答案：第一行\n第二行',[['填空','H₂O'],['简答','第一行\n第二行']])
assert(parse('1. 单选题 测试\nA. 苹果 C.梨\n答案：A')[0].warn)
assert(parse('1. 单选题 测试\nA. 苹果 B.梨\n答案：A\n正确答案：B')[0].warn)
assert.equal(answerMap('第 1 题：B\n2、A、C\n5．错误').get('5'),'错误')
assert.equal(answerMap('1.A\n1.B').get('1'),null)
assert.notEqual(fingerprint(parse('1. x²的导数是什么？')[0]),fingerprint(parse('1. x2的导数是什么？')[0]))
const across=readParts([{name:'1',text:'1. 单选题 水果？\nA.苹果'},{name:'2',text:'B.土豆\n答案：A\n2. 判断题 雪是白的\n我的答案：正确'}],{})
assert.equal(across[1].origin,'2')
assert.equal(display(across[0]),'A')
const sheet={name:'表1',table:[['样例'],['序号','试题类型','题目内容','选项A','选项B','学生答案','参考答案','章节'],['6','单选题','水果？','苹果','土豆','B','苹果','第一课']]}
mapTable(sheet)
const q=tableRows(sheet,{bank:'生物',source:'第一次'})[0]
assert.equal(display(q),'A')
assert.equal(q.mine,'B')
assert.equal(q.chapter,'第一课')
const other=parse('12. 水果？\nA.土豆 B.苹果',{bank:'生物',source:'第二次'})[0]
q.links=[sourceLink(q,other)]
const result=matchKey([q],{bank:'生物',source:'第二次'},'12','B')
assert.equal(display(result),'A')
assert.equal(matchKey([q],{bank:'生物',source:'第二次'},'6','A'),null)
assert.equal(matchKey([q,q],{bank:'生物',source:'第一次'},'6','A'),null)
const answer=JSON.stringify({questions:[{num:'1',type:'单选',stem:'水果？',options:['苹果','土豆'],answer:'B'}]})
const source='1. 水果？\nA.苹果 B.土豆\n我的答案：B'
assert.equal(display(decode(answer,source)[0]),'')
assert.equal(display(decode(answer,source+'\n正确答案：A')[0]),'A')
const embedded=JSON.stringify({questions:[{num:'1',type:'判断',stem:'测试\n正确答案：错误'}]})
assert.equal(display(decode(embedded,'无正确答案')[0]),'')
assert.throws(()=>decode('broken',source))
console.log('Recognition, assignment mapping and API safeguards passed')
