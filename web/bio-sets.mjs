import {t} from './labkit.mjs?v=e0e05098b7eaa4'
import {index,need,distinct,uniq,total,range,number} from './bio-parse.mjs?v=e0e05098b7eaa4'

// Ellipse parameters and count anchors indexed by exclusive membership mask.
// Areas are intentionally schematic. Counts and exported member lists are exact.
export const shapes={
 2:{ovals:[[-.49,0,0,.82,.82],[.49,0,0,.82,.82]],anchors:[[-.82,0],[.82,0],[0,0]]},
 3:{ovals:[[-.46,-.21,0,.8,.8],[.46,-.21,0,.8,.8],[0,.51,0,.8,.8]],anchors:[[-.86,-.4],[.86,-.4],[0,-.53],[0,.84],[-.46,.33],[.46,.33],[0,.02]]},
 4:{ovals:[[-.37,0,32,1,.42],[-.077,-.24,34,1,.42],[.077,-.24,-34,1,.42],[.37,0,-32,1,.42]],
    anchors:[[-.9,-.158],[-.534,-.726],[-.621,-.436],[.534,-.726],[-.57,.092],[0,-.472],[-.288,-.252],[.9,-.158],[0,.458],[.57,.092],[.281,.277],[.621,-.436],[-.281,.277],[.288,-.252],[0,.056]]}
}
export function membership(d,v){
 const all=new Map()
 let duplicates=0,omitted=0
 const add=(k,x)=>{
   if(!k||!x){omitted++;return}
   if(!all.has(k))all.set(k,new Set())
   const id=v.upper?x.toUpperCase():x
   const a=all.get(k)
   if(a.has(id))duplicates++;a.add(id)
 }
 if(v.format==='wide'){
   for(const row of d.rows)row.forEach((x,j)=>{if(x)add(d.cols[j],x)})
 }else{
   distinct([v.group,v.item])
   const a=index(d,v.group),b=index(d,v.item)
   for(const row of d.rows)add(row[a],row[b])
 }
 const sets=v.sets?.length?uniq(v.sets):[...all.keys()]
 need(sets.length>=2&&sets.length<=12&&sets.every(k=>all.has(k)),'请指定 2–12 个有成员的集合。','Select 2–12 sets with members.')
 const ids=new Map(),n=sets.length
 sets.forEach((k,i)=>{for(const x of all.get(k))ids.set(x,(ids.get(x)||0)|(1<<i))})
 const groups=new Map(),names=mask=>sets.filter((_,i)=>mask&(1<<i))
 const half=2**n-1
 if(n<=4)for(let mask=1;mask<=half;mask++)groups.set(mask,[])
 for(const [x,mask] of ids){
   if(!groups.has(mask))groups.set(mask,[])
   groups.get(mask).push(x)
 }
 const count=ids.size,shared=groups.get(half)?.length||0
 const bins=[...groups].map(([mask,items])=>({mask,count:items.length,names:names(mask),items:items.sort()}))
 const limit=range(v.limit,4,24,true,'Top')
 const style=n>4||v.style==='upset'?'upset':'venn'
 const shown=style==='upset'?bins.filter(b=>b.count>0).sort((a,b)=>b.count-a.count||a.mask-b.mask).slice(0,limit):bins
 const sizes=sets.map(k=>all.get(k).size)
 const tables={intersections:[['mask','exclusive','n','percent_of_union','shown'],...bins.map(b=>[b.mask,b.names.join(' & '),b.count,b.count/count*100,+shown.includes(b)])],
   membership:[['member','mask',...sets],...[...ids].map(([x,m])=>[x,m,...sets.map((_,j)=>+(!!(m&(1<<j))) )])],
   sets:[['set','unique'],...sets.map((k,j)=>[k,sizes[j]])]}
 return {kind:'venn',sets,sizes,shared,count,style,limit,duplicates,omitted,percent:!!v.percent,upper:!!v.upper,all:[...all.keys()],bins,shown,tables}
}
function strengths(edges,role){
 const q=new Map()
 for(const e of edges)q.set(e[role],(q.get(e[role])||0)+e.value)
 return [...q].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
}
export function chord(d,v){
 distinct([v.left,v.right,...(v.weight?[v.weight]:[])])
 const li=index(d,v.left),ri=index(d,v.right),wi=index(d,v.weight,true)
 const l=range(v.maxLeft,1,30,true,'Left'),r=range(v.maxRight,1,12,true,'Right'),cut=range(v.minWeight,0,1e12,false,'Weight')
 const grouped=new Map()
 let zero=0,dups=0
 for(const [i,row] of d.rows.entries()){
   const a=row[li],b=row[ri],weight=wi<0?1:number(row[wi])
   need(a&&b&&weight!=null&&weight>=0&&weight<=1e12,'请检查第 '+(i+2)+' 行的起止标签与非负权重。','Check labels and nonnegative weight at row '+(i+2)+'.')
   if(!weight){zero++;continue}
   const k=JSON.stringify([a,b])
   if(grouped.has(k)){grouped.get(k).value+=weight;dups++}
   else grouped.set(k,{a,b,value:weight})
 }
 const all=[...grouped.values()],eligible=all.filter(e=>e.value>=cut)
 need(eligible.length>0,'权重阈值下没有可展示的连接。','No links at this weight threshold.')
 const target=strengths(eligible,'b').slice(0,r).map(([k])=>k)
 const within=eligible.filter(e=>target.includes(e.b))
 const source=strengths(within,'a').slice(0,l).map(([k])=>k)
 const shown=within.filter(e=>source.includes(e.a))
 const right=strengths(shown,'b').sort((a,b)=>target.indexOf(a[0])-target.indexOf(b[0]))
 const left=strengths(shown,'a')
 const meanOrder=([key,weight])=>shown.reduce((acc,e)=>acc+(e.a===key?e.value*target.indexOf(e.b):0),0)/weight
 left.sort((a,b)=>meanOrder(a)-meanOrder(b))
 const focus=v.focus||''
 need(!focus||right.some(([key])=>key===focus),'高亮条目已不在当前范围内，请取消高亮或增加显示数量。','The highlighted term is outside the selection. Clear it or increase the limits.')
 const weight=total(shown.map(e=>e.value)),full=total(all.map(e=>e.value))
 need(Number.isFinite(full)&&weight>=1e-24,'请检查权重数量级。','Check weight magnitude.')
 const visible=new Set(shown)
 const tables={links:[['source','target','weight','shown'],...all.map(e=>[e.a,e.b,e.value,+visible.has(e)])],
   arcs:[['side','label','visible_weight','fraction'],...[['source',left],['target',right]].flatMap(([side,a])=>a.map(([k,n])=>[side,k,n,n/weight]))]}
 return {kind:'chord',all,shown,left,right,weight,full,cut,focus,zero,dups,tables}
}
