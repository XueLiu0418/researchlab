import {jStat} from './vendor/research.mjs'
import {range,number,need,uniq,grid,guess,blank,mean,sd,extent,distinct,total,index} from './bio-parse.mjs?v=ec74853b0a8b68'
import {quantile} from './bio-roc.mjs?v=ec74853b0a8b68'
import {t} from './labkit.mjs?v=ec74853b0a8b68'
import {publicData} from './cf-public.mjs?v=ec74853b0a8b68'
export const captions={
 bar:['柱图与原始点','Bars and observations'],horizontal:['横向区间条形图','Horizontal intervals'],lines:['折线与误差线','Lines with intervals'],scatter:['分组散点回归','Grouped scatter'],
 box:['分组箱线图','Box and whiskers'],violin:['小提琴与散点','Violin and dots'],hist:['频数直方图','Histogram'],heat:['数值热图','Numeric heatmap'],half:['纵向半小提琴','Vertical half violin'],ridge:['分群山脊图','Grouped ridgelines']}
export const keys=Object.keys(captions)
export const title=(k,L=t)=>L(...captions[k])
export const isDistribution=k=>['bar','box','violin','half','ridge'].includes(k)
export const isDensity=k=>['violin','half','ridge'].includes(k)
export function sample(k){
 const e=publicData[k]||publicData.violin
 return {...e,demo:true}
}
export function parseCF(text){
 const s=String(text).replace(/^\ufeff/,'').trim()
 if(!/[,;\t]/.test(s)&&s.includes('\n')){
   const values=s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
   need(values.length>=2&&values.length<=300001,'单列文件需要标题和数据。','Include a header and data for a single column.')
   return {cols:[values.shift()],rows:values.map(x=>[x])}
 }
 return grid(text)
}
export function defaultCF(k,d){
 const c=d.cols,g=(a,n)=>guess(c,a,c[n]||'')
 const v={group:c[0],x:c[1]||c[0],y:c[1]||c[0],err:'',cols:[],error:'sem',factor:1,
  primary:'',secondary:'',tone:'auto',layout:'journal',language:'auto',zoom:'100',title:'',xlabel:'',ylabel:'',order:'',raw:true,trend:true,fitCI:true,whiskers:'range',bins:16,logx:false,logy:false,stepLabels:true}
 v.group=g(['group','species','condition','分组','组别','类别','cluster','diet','cohort'],0)
 if(k==='scatter'||k==='lines'){
   if(c.length===2){v.group='';v.x=c[0];v.y=c[1]}
   else{const cols=c.filter(q=>q!==v.group);v.x=cols[0];v.y=cols[1]}
   v.logx=k==='scatter'&&/^log10:/i.test(v.x);v.logy=k==='scatter'&&/^log10:/i.test(v.y)
   if(k==='lines')v.err=c[3]||''
 }else if(k==='horizontal'){v.group=c[0];v.err=c[2]||'';v.color=c[3]||''}
 else if(k==='hist'){v.x=c[0];v.y=c[1]||'';v.freq=!!c[1]}
 else if(k==='heat'){v.group=c[0];v.x='';v.y=c[1];v.split=true}
 else{
   if(c.length===1)v.group=''
   v.y=c.find(a=>a!==v.group)
   v.cols=c.filter(x=>x!==v.group&&!/^(?:p[ _.-]?[0-9]|p\s+|p$|pvalue|id$|subject|sample)/i.test(x)&&d.rows.slice(0,200).some(r=>number(r[c.indexOf(x)])!=null)).slice(0,3)
   if(!v.cols.length)v.cols=[v.y]
 }
 return v
}
const maxAbs=1e12
function num(x,row,allow=false){
 if(blank(x)&&allow)return null
 const a=number(x)
 need(a!=null&&Math.abs(a)<maxAbs,'第 '+row+' 行有非数值、空值或越界值。','Check numeric data at row '+row+'.')
 return a
}
const sorted=a=>a.slice().sort((x,y)=>x-y)
function describe(z){
 const a=sorted(z),n=a.length,m=mean(a),s=n>1?sd(a):null,se=n>1?s/Math.sqrt(n):null
 const [q1,median,q3]=[.25,.5,.75].map(p=>quantile(a,p)),d=(q3-q1)*1.5
 const lo=a.find(x=>x>=q1-d),hi=a.findLast(x=>x<=q3+d)
 return {a,n,mean:m,sd:s,sem:se,ci:se==null?null:se*jStat.studentt.inv(.975,n-1),min:a[0],q1,median,q3,max:a[n-1],lo,hi}
}
export function kernel(s,factor=1){
 const {a,sd,n,min,max,q1,q3}=s
 if(n<3||!(sd>0)||!(max>min))return null
 const bandwidth=.9*Math.min(sd,(q3-q1)/1.34||sd)*n**(-.2)*factor
 if(!(bandwidth>1e-14))return null
 let peak=0
 const density=Array.from({length:101},(_,i)=>{
   const x=min+(max-min)*i/100
   let c=0
   for(let j=0;j<a.length;j++){const d=(a[j]-x)/bandwidth;if(Math.abs(d)<9)c+=Math.exp(-d*d/2)}
   const y=c/(n*bandwidth*Math.sqrt(2*Math.PI))
   peak=Math.max(peak,y)
   return [x,y]
 })
 return {bandwidth,density,peak}
}
const ordering=(groups,v)=>{
 const order=String(v.order||'').split(/\r?\n/).map(z=>z.trim()).filter(Boolean)
 need(!order.length||(order.length===groups.length&&uniq(order).length===order.length&&groups.every(q=>order.includes(q))),'排序须逐行列出每个分组一次。','For a custom order, enter each group once on its own line.')
 return order.length?order:groups
}
const check=(groups,n=16)=>need(groups.length&&groups.length<=n,'请保留 1–'+n+' 个组，必要时调整分组列。','Select between 1 and '+n+' groups. Check the grouping column.')
function distributions(r,d,v){
 const gi=index(d,v.group,true),xs=r.k==='bar'?v.cols:[v.y]
 need(Array.isArray(xs)&&xs.length>=1&&xs.length<=6,'请选 1–6 个数值列。','Select 1–6 value columns.')
 distinct([...(gi<0?[]:[v.group]),...xs])
 const js=xs.map(a=>index(d,a)),key=z=>gi<0?'All':z[gi]
 const groups=ordering(uniq(d.rows.map(key).filter(Boolean)),v)
 check(groups);need(groups.length*xs.length<=42,'同一图内最多 42 个组合。','Use up to 42 combinations per figure.')
 const lookup=new Map(groups.map((a,i)=>[a,i]))
 const raw=groups.map(()=>xs.map(()=>[]))
 let totalN=0
 for(let j=0;j<d.rows.length;j++){
  const row=d.rows[j],g=lookup.get(key(row))
  if(g==null){r.dropped++;continue}
  js.forEach((ix,i)=>{const x=num(row[ix],j+2,true);if(x!=null){totalN++;raw[g][i].push(x)}else r.missing++})
 }
 const factor=range(v.factor,.2,4,false,'KDE')
 need(['sem','sd','ci','none'].includes(v.error),'请选择误差类型。','Choose an interval type.')
 const results=[]
 raw.forEach((arr,g)=>arr.forEach((z,i)=>{
   if(!z.length){r.empty++;return}
   const s=describe(z),smooth=isDensity(r.k)?kernel(s,factor):null
   results.push({...s,name:groups[g],series:xs[i],g,i,smooth,err:v.error==='none'?null:s[v.error]})
 }))
 need(totalN>0,'没有可用数值。','No numeric observations.')
 r.table=[['group','variable','n','mean','sd','sem','t95_halfwidth','min','q1','median','q3','max','Tukey_low','Tukey_high','bandwidth'],...results.map(a=>[a.name,a.series,a.n,a.mean,a.sd,a.sem,a.ci,a.min,a.q1,a.median,a.q3,a.max,a.lo,a.hi,a.smooth?.bandwidth])]
 r.groups=groups;r.series=xs;r.total=totalN;r.marks=results;r.xlab=v.xlabel||v.group;r.ylab=v.ylabel||(xs.length===1?xs[0]:units(xs))
 r.thin=results.some(s=>s.n>1400)
 r.sparse=results.filter(q=>isDensity(r.k)&&!q.smooth).length
 return r
}
function units(xs){let w=uniq(xs.map(x=>/\([^()]+\)$/.exec(x)?.[0]||''));return w.length===1?w[0].slice(1,-1):''}
export function regression(a){
 const n=a.length
 if(n<3)return null
 const mx=mean(a.map(q=>q.x)),my=mean(a.map(q=>q.y))
 let xx=0,yy=0,xy=0
 for(const z of a){xx+=(z.x-mx)**2;yy+=(z.y-my)**2;xy+=(z.x-mx)*(z.y-my)}
 if(!(xx>0&&yy>0))return null
 const slope=xy/xx,intercept=my-mx*slope
 const error=Math.sqrt(total(a.map(z=>(z.y-my-slope*(z.x-mx))**2))/(n-2)),q=jStat.studentt.inv(.975,n-2)
 return {n,mx,my,xx,slope,intercept,error,q,lo:slope-q*error/Math.sqrt(xx),hi:slope+q*error/Math.sqrt(xx),r:Math.min(1,Math.max(-1,xy/Math.sqrt(xx*yy)))}
}
function pairs(r,d,v){
 const line=r.k==='lines',xi=index(d,v.x),yi=index(d,v.y),gi=index(d,v.group,true),ei=line?index(d,v.err,true):-1
 distinct([v.x,v.y,...(gi<0?[]:[v.group]),...(ei<0?[]:[v.err])])
 const pairs=[]
 d.rows.forEach((a,i)=>{
  let x=num(a[xi],i+2,true),y=num(a[yi],i+2,true),name=gi<0?'All':a[gi]
  const e=ei<0?0:num(a[ei],i+2)
  need(e>=0,'误差半宽不能为负。','Error half-widths must be nonnegative.')
  if(!name||x==null||y==null){r.dropped++;return}
  if(!line)for(const col of ['logx','logy'])if(v[col])need((col==='logx'?x:y)>0,'对数轴需要正数。请检查第 '+(i+2)+' 行。','Log axes require positive values. Check row '+(i+2)+'.')
  pairs.push({x:!line&&v.logx?Math.log10(x):x,y:!line&&v.logy?Math.log10(y):y,name,e})
 })
 const groups=ordering(uniq(pairs.map(q=>q.name)),v)
 check(groups,10)
 const tracks=groups.map((name,i)=>{
   const dots=pairs.filter(x=>x.name===name).sort((a,b)=>a.x-b.x)
   if(line)need(uniq(dots.map(x=>x.x)).length===dots.length,'同组有重复横坐标。先按时点汇总，或改用散点图。','Repeated x in a group. Summarize each time point or use a scatter plot.')
   const fit=line?null:regression(dots)
   return {name,i,dots,n:dots.length,fit}
 })
 if(line)need(pairs.length<=2500,'折线图请先按组汇总至 2,500 个点以内。','Summarize to at most 2,500 points.')
 r.thin=!line&&tracks.some(s=>s.n>3500)
 r.table=line?[['group',v.x,v.y,v.err||'error'],...pairs.map(p=>[p.name,p.x,p.y,p.e])]:[['group','n','pearson_r','slope','intercept','slope_low95','slope_high95','residual_sd'],...tracks.map(s=>[s.name,s.n,s.fit?.r,s.fit?.slope,s.fit?.intercept,s.fit?.lo,s.fit?.hi,s.fit?.error])]
 const axis=(s,log)=>log&&!line?'log₁₀ '+s.replace(/^log10:\s*/i,''):s
 return Object.assign(r,{total:pairs.length,groups,tracks,xlab:v.xlabel||axis(v.x,v.logx),ylab:v.ylabel||axis(v.y,v.logy)})
}

function intervalBars(r,d,v){
 const gi=index(d,v.group),yi=index(d,v.y),ei=index(d,v.err,true),ci=index(d,v.color,true)
 distinct([v.group,v.y,ei<0?null:v.err,ci<0?null:v.color].filter(Boolean))
 const a=d.rows.map((q,i)=>({name:q[gi],x:num(q[yi],i+2),e:ei<0?0:num(q[ei],i+2),g:ci<0?'All':q[ci]}))
 need(a.every(o=>o.name&&o.g&&o.e>=0)&&uniq(a.map(o=>o.name)).length===a.length,'类别必须唯一，色组不能为空，误差半宽须非负。','Use distinct category labels, nonblank colour groups and nonnegative half-widths.')
 const groups=ordering(a.map(o=>o.name),v),cs=uniq(a.map(o=>o.g));check(groups,24);check(cs,12)
 const data=groups.map(q=>a.find(o=>o.name===q))
 r.table=[['item','value','halfwidth','group'],...data.map(q=>[q.name,q.x,q.e,q.g])]
 return Object.assign(r,{groups,cs,data,total:a.length,xlab:v.xlabel||v.y,ylab:v.ylabel||v.group})
}
function histogram(r,d,v){
 const xi=index(d,v.x),freq=v.freq,yi=freq?index(d,v.y):-1,marks=[]
 need(xi!==yi,'分箱中心和频数不能使用同一列。','Select different centre and count columns.')
 let bw
 if(freq){
   d.rows.forEach((a,i)=>{
     const x=num(a[xi],i+2),n=num(a[yi],i+2)
     need(Number.isSafeInteger(n)&&n>=0,'频数需要非负整数。','Use nonnegative integer counts.')
     marks.push({x,n})
   })
   need(marks.length>=2&&marks.length<=220,'预分箱表支持 2 至 220 个等宽区间。','Use 2–220 equally spaced bins.')
   bw=marks[1].x-marks[0].x
   need(bw>0&&marks.every((a,i)=>!i||Math.abs(a.x-marks[i-1].x-bw)<Math.max(bw*.002,1e-9)),'分箱中心必须等距递增。','Bin centres must increase at equal intervals.')
 }else{
   const vals=d.rows.map((a,i)=>num(a[xi],i+2,true)).filter(q=>q!=null)
   r.dropped=d.rows.length-vals.length
   const [lo,hi]=extent(vals),m=range(v.bins,3,150,true,'Bins')
   need(hi>lo,'原始值至少有两个不同取值。','Include at least two distinct values.')
   bw=(hi-lo)/m
   for(let i=0;i<m;i++)marks.push({x:lo+bw*(i+.5),n:0})
   vals.forEach(x=>marks[Math.min(m-1,Math.max(0,Math.floor((x-lo)/bw)))].n++)
 }
 const n=total(marks.map(p=>p.n))
 need(n>0,'频数总和应大于零。','Total frequency must be positive.')
 r.table=[['left','centre','right','n','fraction'],...marks.map(q=>[q.x-bw/2,q.x,q.x+bw/2,q.n,q.n/n])]
 return Object.assign(r,{groups:marks.map(o=>String(o.x)),data:marks,bw,total:n,xlab:v.xlabel||v.x,ylab:v.ylabel||(v.freq?v.y:'n')})
}
function tiles(r,d,v){
 const gi=index(d,v.group),yi=index(d,v.y),ci=v.split?-1:index(d,v.x)
 distinct([v.group,v.y,...(ci<0?[]:[v.x])])
 const a=[],seen=new Set()
 d.rows.forEach((z,i)=>{
   const keys=ci<0?z[gi].split(/\s+\/\s+|\s*\/\s*/):[z[gi],z[ci]]
   need(keys.length===2&&keys.every(q=>q),'第 '+(i+2)+' 行需要“行 / 列”，或者选择两列标签。','Use Row / Column or choose separate labels for row '+(i+2)+'.')
   const [row,col]=keys,key=JSON.stringify(keys)
   need(!seen.has(key),'热图存在重复单元格，请先汇总。','Duplicate heatmap tile. Aggregate first.')
   seen.add(key)
   const value=num(z[yi],i+2,true)
   if(value==null)r.missing++
   a.push({row,col,value})
 })
 const rows=ordering(uniq(a.map(o=>o.row)),v),cols=uniq(a.map(o=>o.col))
 check(rows,24);check(cols,20)
 const present=a.filter(q=>q.value!=null)
 need(present.length,'热图至少需要一个数值。','The heatmap needs a numeric value.')
 const [lo,hi]=extent(present,q=>q.value)
 const pc=/%/.test(v.y)
 need(!pc||(lo>=0&&hi<=100),'百分数列请使用 0–100 的数值。','For percentages use numbers in [0, 100].')
 r.table=[['row','column','value'],...a.map(q=>[q.row,q.col,q.value])]
 return Object.assign(r,{data:a,groups:rows,cols,lo,hi,pc,total:present.length,empty:rows.length*cols.length-a.length,xlab:v.xlabel,ylab:v.ylabel||v.y})
}
export function computeCF(k,input,over={},d=null){
 need(keys.includes(k),'未知图表。','Unknown chart.')
 d=d||parseCF(input.text)
 const v={...defaultCF(k,d),...over}
 const r={k,n:d.rows.length,missing:0,empty:0,dropped:0,thin:false,sparse:0}
 if(isDistribution(k))distributions(r,d,v)
 else if(k==='lines'||k==='scatter')pairs(r,d,v)
 else if(k==='horizontal')intervalBars(r,d,v)
 else if(k==='hist')histogram(r,d,v)
 else tiles(r,d,v)
 return {kind:k,input,data:d,v,model:r}
}

