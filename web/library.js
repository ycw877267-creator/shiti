// Nonempty banks are grouped by question.bank. Keep only the metadata of emptied banks.
export function bankNames(state){
 return [...new Set([...state.questions.map(q=>q.bank),...(state.emptyBanks||[]).map(b=>b.name)].filter(Boolean))]
}
export function bankSubject(state,name){
 const subjects=new Set(state.questions.filter(q=>q.bank===name).map(q=>q.subject||''))
 if(!subjects.size)return state.emptyBanks?.find(b=>b.name===name)?.subject||''
 return subjects.size===1?[...subjects][0]:''
}
export function replaceQuestions(state,next){
 const active=new Set(next.map(q=>q.bank))
 const empty=new Map((state.emptyBanks||[]).map(b=>[b.name,b.subject]))
 for(const q of state.questions){
   if(active.has(q.bank))continue
   const subject=q.subject||''
   empty.set(q.bank,empty.has(q.bank)&&empty.get(q.bank)!==subject?'':subject)
 }
 state.questions=next
 state.emptyBanks=Array.from(empty,([name,subject])=>({name,subject})).filter(b=>!active.has(b.name))
}
