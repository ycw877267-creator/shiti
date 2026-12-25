export async function readFile(file){
 const ext=file.name.split('.').pop().toLowerCase()
 if(!['txt','csv','tsv'].includes(ext))throw Error('手机版支持 TXT、CSV 和 TSV')
 const buf=await file.arrayBuffer()
 let text
 try{text=new TextDecoder('utf-8',{fatal:true}).decode(buf)}
 catch{text=new TextDecoder('gb18030').decode(buf)}
 if(ext==='txt')return text.trim()?[{text}]:[]
 const sep=ext==='csv'?',':'\t',table=[]
 let row=[],cell='',quoted=false
 for(let i=0;i<text.length;i++){
   const c=text[i]
   if(c==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++}
   else if(c==='"'&&(quoted||!cell))quoted=!quoted
   else if(!quoted&&c===sep){row.push(cell.trim());cell=''}
   else if(!quoted&&(c==='\n'||c==='\r')){
     row.push(cell.trim());if(row.some(Boolean))table.push(row)
     row=[];cell=''
     if(c==='\r'&&text[i+1]==='\n')i++
   }else cell+=c
 }
 if(quoted)throw Error('表格引号没有闭合')
 row.push(cell.trim());if(row.some(Boolean))table.push(row)
 return table.length?[{table}]:[]
}
