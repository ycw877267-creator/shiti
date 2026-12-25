export const themes=[
 ['松烟青','#176656','#103f3c','#498b77','#a5c8a8','#f9d4a0','#ffaf70','#f5f7f4','#192f2e','#ffffff'],
 ['靛青暮色','#465695','#243264','#7685bc','#c1c6ed','#f6dbcd','#ffa889','#f5f6fb','#222b49','#ffffff'],
 ['陶土玫瑰','#994f45','#592f33','#b57564','#d7af91','#ffe4bf','#ffc078','#faf6f2','#422d2a','#fffefd'],
 ['茶褐橄榄','#666733','#383f2c','#8e925b','#c1bd83','#ffe1a3','#ffb664','#f7f6ef','#313725','#fffefa'],
 ['深海夜航','#74d6c1','#123649','#387589','#75b4bc','#abcbd4','#f8ca84','#101b24','#e4eef2','#192932'],
 ['黑莓夜色','#c3afff','#312b53','#63578c','#b288ac','#f1c4bd','#ffb17c','#191722','#f4f0ff','#262333']
]
export function theme(index){
 let [,accent,deep,mid,light,sky,sun,bg,ink,card]=themes[index]||themes[0]
 let style=document.documentElement.style
 for(let [k,v] of Object.entries({accent,deep,mid,light,sky,sun,bg,ink,card,on:index>=4?'#14232b':'white'}))style.setProperty('--'+k,v)
 style.colorScheme=index>=4?'dark':'light'
 localStorage.theme=index
}
const paths={
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5',
 pause:'M8 5v14m8-14v14',
 list:'M4 5h2m3 0h11M4 12h2m3 0h11M4 19h2m3 0h11',
 upload:'M4 16v4h16v-4M12 15V3m-5 5 5-5 5 5',
 home:'M3 10 12 3l9 7v10H3z M9 20v-7h6v7',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 wrong:'M6 3H18V8M6 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7M8 8h6M8 12h3M15 14l6 6m0-6-6 6',
 star:'m12 2 3.1 6.4 7 .9-5 5 .99 7L12 18l-6.1 3.3 1-7-5-5 7-.9z',
 exam:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 12h8M8 16h5',
 time:'M4 7a9 9 0 1 1-1 8M3 3v5h5m4-1v6l4 2',
 plus:'M5 12h14M12 5v14',arrow:'M4 12h16m-6-6 6 6-6 6',right:'m9 6 6 6-6 6',back:'m14 6-6 6 6 6',close:'M6 6l12 12M6 18 18 6',
 check:'m4 12 5 5 11-11',cloud:'M6 18a5 5 0 0 1 0-10 7 7 0 0 1 13 2 4 4 0 0 1-1 8H6m3-6 2 2 4-4',
 style:'M12 3a9 9 0 1 0 0 18c5 0-1-5 4-5h2c6 0 4-13-6-13ZM7 11h.4m2-4h.4m4.2 0h.4m2.6 4h.4',
 settings:'M3 6h5m4 0h9M3 18h9m4 0h5M8 4h4v4H8zM12 16h4v4h-4z',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0',
 shuffle:'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3q3 0 4-3M14 9q1-3 4-3h3m-3-3 3 3-3 3',
 calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5h2m4 0h2',
 folder:'M3 5h7l2 3h9v12H3z',flag:'M5 22V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0',screen:'M3 4h18v13H3zM12 17v4M8 21h8',
 lang:'M2 5h13M8 2v3M5 8q2 6 8 8M12 5Q10 15 3 17m10 4 5-12 5 12m-8-4h6',
 math:'M19 5H6l7 7-7 7h13',edit:'M4 15 16 3l5 5L9 20l-6 1zM13 6l5 5',refresh:'M20 9A8 8 0 1 0 20 15M20 4v6h-6',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5', menu:'M3 6h18M3 12h18M3 18h18'
}
export function icon(key,size=20,fill=false){
 return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[key]||paths.book)+'"/></svg>'
}
