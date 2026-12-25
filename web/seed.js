import {parse} from './core.js'
const examples=[
['计算机基础','信息技术','基础知识',[
['计算机中，负责执行算术运算和逻辑运算的部件是？','控制器|运算器|存储器|输入设备','B','运算器负责算术和逻辑运算，控制器负责协调各部件。'],
['下列哪些属于输入设备？','键盘|显示器|鼠标|音箱','AC','键盘和鼠标向计算机输入信息。'],
['一个字节包含 8 个二进制位。','','正确','1 Byte = 8 bits。'],
['二进制数 1010 转换为十进制是多少？','8|9|10|12','C','8 + 2 = 10。'],
['下列哪种存储器断电后通常会丢失数据？','固态硬盘|内存 RAM|光盘|闪存盘','B','普通 RAM 是易失性存储器。'],
['下列属于操作系统的有？','Windows|Linux|Python|macOS','ABD','Python 是编程语言。'],
['下列哪种文件格式常用于存储无损压缩图片？','TXT|MP3|PNG|CSV','C','PNG 支持无损压缩和透明度。'],
['CPU 的主频是衡量计算机整体性能的唯一指标。','','错误','性能也受架构、内存等因素影响。'],
['一个十六进制数位可以表示多少种不同的值？','2|8|10|16','D','0–9 和 A–F 共 16 种。'],
['在浏览器中，常用来定义页面结构的语言是？','CSS|HTML|SQL|Java','B','HTML 描述页面结构。'],
['下面哪些属于常用的数据结构？','栈|队列|树|链表','ABCD','四者均为常见数据结构。'],
['在先进先出的队列中，最先入队的元素最先出队。','','正确','先进先出简称 FIFO。']]],
['大学英语词汇','英语','常用词汇',[
['Which word means “坚持不懈的”？','persistent|casual|remote|ordinary','A','Persistent 表示坚持不懈的。'],
['Choose a synonym for “rapid”.','slow|fast|quiet|soft','B','Rapid 与 fast 都表示快速的。'],
['“Accurate” 可以表示“准确的”。','','正确','例如 an accurate answer。'],
['Which words refer to feelings?','joy|chair|fear|road','AC','Joy 表示喜悦，fear 表示恐惧。'],
['Choose the correct phrase.','depend at|depend on|depend to|depend in','B','Depend on 表示依赖。'],
['Which word is a noun?','quickly|carefully|happiness|slowly','C','Happiness 是名词，意为幸福。']]],
['高等数学','数学','函数与极限',[
['函数 f(x) = x² 的导数是？','x|2x|2|x³','B','使用幂函数求导法则。'],
['下列哪些是偶函数？','x²|sin x|cos x|x³','AC','偶函数满足 f(−x) = f(x)。'],
['可导函数一定连续。','','正确','在某点可导蕴含在该点连续。'],
['当 x 趋于 0 时，sin(x) / x 的极限是？','0|1|2|不存在','B','这是基本三角极限，角度使用弧度。'],
['常数函数的导数为零。','','正确','常数函数的变化率为零。'],
['自然对数 ln(1) 等于？','0|1|e|−1','A','e 的零次方等于 1。']]]
]
export function seed(){
 let questions=examples.flatMap(([bank,subject,chapter,data])=>parse(data.map(([stem,s,a,n],i)=>(i+1)+'.【'+(!s?'判断':a.length>1?'多选':'单选')+'题】'+stem+'\n'+(s?s.split('|').map((v,j)=>'ABCDEFG'[j]+'. '+v).join('\n'):'')+'\n正确答案：'+a+'\n解析：'+n).join('\n'),{bank,subject,chapter,source:'示例题库',sample:true}))
 return {version:1,questions,stats:{},rounds:[],gaps:[1,3,7,14,30],mastery:2,goal:20}
}
