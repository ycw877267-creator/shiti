import assert from 'node:assert/strict'
let stored={},page='',elements={}
globalThis.document={getElementById:id=>elements[id]??={value:'',textContent:''}}
globalThis.chrome={
 storage:{local:{get:async()=>stored,set:data=>stored=data}},
 tabs:{query:async()=>[{id:1}]},
 scripting:{executeScript:async()=>[{result:{selection:page}}]}
}
await import('./extension/popup.js')
page='1. 第一题\nA. 对 B. 错'
await elements.capture.onclick()
page='3. 第三题'
await elements.append.onclick()
assert.equal(stored.material,'1. 第一题\nA. 对 B. 错\n3. 第三题')
assert.match(elements.count.textContent,/遗漏/)
elements.clear.onclick()
assert.equal(stored.material,'')
console.log('Mock page capture, append and missing number checks passed')
