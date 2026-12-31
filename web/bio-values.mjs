import {t} from './labkit.mjs?v=177c2bbdd63b0f'
import {index,need,uniq,list,mean,sd,range,number,bh,extent,absmax,distinct,grid,guess,blank} from './bio-parse.mjs?v=177c2bbdd63b0f'
import {quantile} from './bio-roc.mjs?v=177c2bbdd63b0f'

export function volcano(d,v){
 distinct([v.id,v.effect,v.p])
 const gi=index(d,v.id),xi=index(d,v.effect),pi=index(d,v.p),li=index(d,v.label,true)
 const alpha=range(v.alpha,1e-300,1,false,'α'),lfc=range(v.lfc,0,1e5,false,'|log2FC|'),k=range(v.labels,0,22,true,'n')
 const size=range(v.pt,.8,5,false,'r'),rows=[]
 for(const [i,row] of d.rows.entries()){
   const id=row[gi],x=number(row[xi]),p=number(row[pi])
   if(!id||x==null||p==null)continue
   need(p>=0&&p<=1&&Math.abs(x)<1e10,'第 '+(i+2)+' 行不符合要求。P 在 0–1 之间，效应为 log2 倍数。','Check row '+(i+2)+'. Use P in [0,1] and log2 fold changes.')
   rows.push({id,name:row[li]||id,x,p})
 }
 need(rows.length>0,'所选列中没有有效的基因、log2FC 与 P 值。','No valid identifiers, log2FC and probabilities in the selected columns.')
 need(uniq(rows.map(r=>r.id)).length===rows.length,'基因编号重复。请使用唯一特征编号，符号可作为标注。','Duplicate feature IDs. Use unique IDs and display gene symbols as labels.')
 const q=v.adjust==='bh'?bh(rows.map(r=>r.p)):rows.map(r=>r.p)
 const floor=q.reduce((m,p)=>p>0?Math.min(p,m):m,1)
 const top=Math.max(2,Math.ceil(-Math.log10(floor))+1,Math.ceil(-Math.log10(alpha))+1)
 let zeros=0,up=0,down=0
 rows.forEach((r,i)=>{
   r.q=q[i];r.y=r.q>0?-Math.log10(r.q):top;if(!r.q)zeros++
   r.dir=r.q<=alpha&&Math.abs(r.x)>=lfc?Math.sign(r.x):0
   if(r.dir>0)up++;if(r.dir<0)down++
 })
 const rank=(a,b)=>a.q-b.q||Math.abs(b.x)-Math.abs(a.x)||a.name.localeCompare(b.name)
 const pin=list(v.pin),pins=new Set(pin)
 const topHits=rows.filter(r=>pins.has(r.id)||pins.has(r.name)).sort(rank)
 const missing=pin.filter(x=>!topHits.some(r=>r.id===x||r.name===x))
 need(topHits.length<=22,'固定标注最多 22 个，重名符号请改用编号。','Pin at most 22 features. Use identifiers for duplicate symbols.')
 const auto=rows.filter(r=>r.dir&&!topHits.includes(r)).sort(rank)
 const selected=[...topHits,...auto.slice(0,Math.max(0,k-topHits.length))]
 const table=[['gene','symbol','log2FC','input_P_or_adjusted','adjusted_P','display_minus_log10','direction','labelled'],...rows.map(r=>[r.id,r.name,r.x,r.p,r.q,r.y,r.dir,+selected.includes(r)])]
 return {kind:'volcano',rows,alpha,lfc,k,size,missing,labels:selected,zeros,up,down,top,adjust:v.adjust,dropped:d.rows.length-rows.length,tables:{tested:table}}
}
export function cluster(x,distance='euclidean'){
 const n=x.length
 if(n<=1)return {order:x.map((_,i)=>i),branches:[],flat:0}
 const original=x.map((a,i)=>({key:i,n:1,order:[i],height:0}))
 const matrix=Array.from({length:2*n},()=>new Float64Array(2*n))
 const norm=x.map(a=>{
   const mu=mean(a),v=a.map(z=>z-mu),s=Math.sqrt(v.reduce((p,x)=>p+x*x,0))
   return s===0?null:v.map(x=>x/s)
 })
 for(let i=0;i<n;i++)for(let j=0;j<i;j++){
   let y
   if(distance==='correlation'){
    const a=norm[i],b=norm[j]
    // Undefined correlation with a flat row is treated as zero similarity and reported.
    y=a&&b?Math.min(2,Math.max(0,1-a.reduce((s,u,k)=>s+u*b[k],0))):1
   }else y=Math.sqrt(x[i].reduce((s,u,k)=>s+(u-x[j][k])**2,0))
   matrix[i][j]=matrix[j][i]=y
 }
 const work=[...original],branches=[]
 while(work.length>1){
   let best=Infinity,ai=-1,bi=-1
   for(let i=0;i<work.length;i++)for(let j=i+1;j<work.length;j++){
     const v=matrix[work[i].key][work[j].key]
     if(v<best){ai=i;bi=j;best=v}
   }
   const a=work[ai],b=work[bi],s=a.n+b.n,k=n+branches.length
   const node={key:k,n:s,height:best,order:[...a.order,...b.order],left:a,right:b}
   for(const c of work)matrix[c.key][k]=matrix[k][c.key]=(matrix[c.key][a.key]*a.n+matrix[c.key][b.key]*b.n)/s
   work.splice(bi,1);work.splice(ai,1,node);branches.push(node)
 }
 return {order:work[0].order,branches,flat:distance==='correlation'?norm.filter(a=>!a).length:0}
}
function requested(keys,s,k,tag){
 const user=list(s)
 const available=new Set(keys)
 const missing=user.filter(x=>!available.has(x))
 need(!missing.length,tag+' 找不到 '+missing.slice(0,5).join('、'),tag+' not found — '+missing.slice(0,5).join(', '))
 need(user.length<=k,tag+' 超出图中数量上限 '+k+'。',tag+' exceeds the selected display limit of '+k+'.')
 return user.length?user:keys.slice(0,k)
}
export function heat(d,v,meta=''){
 const gi=index(d,v.id),ids=d.rows.map(r=>r[gi]),cols=d.cols.filter((_,i)=>i!==gi)
 const maxRows=range(v.maxRows,2,44,true,'Rows'),maxCols=range(v.maxCols,2,48,true,'Columns')
 need(ids.every(Boolean)&&uniq(ids).length===ids.length,'请检查行编号，空值或重复无法对齐。','Row IDs must be nonempty and unique.')
 const genes=requested(ids,v.features,maxRows,t('特征','Feature')),samples=requested(cols,v.samples,maxCols,t('样本','Sample'))
 need(genes.length>=2&&samples.length>=2,'热图至少需要 2 行 × 2 列。','Heatmaps need at least two rows and two columns.')
 const col=samples.map(x=>d.cols.indexOf(x))
 const x=genes.map(g=>col.map(i=>number(d.rows[ids.indexOf(g)][i])))
 need(x.every(r=>r.every(z=>z!==null&&Math.abs(z)<=1e15)),'显示矩阵含缺失或非数值。请指定完整的数值列，分组信息单独上传。','The displayed matrix contains invalid or missing cells. Select complete numeric columns and upload groups separately.')
 if(v.scale==='log')need(x.every(r=>r.every(z=>z>=0)),'log2(x+1) 要求非负数。','Log2(x+1) requires nonnegative data.')
 let flat=0
 const values=x.map(row=>{
    const mu=mean(row),sigma=sd(row)
    if(sigma===0)flat++
    if(v.scale==='row')return row.map(z=>sigma===0?0:(z-mu)/sigma)
    if(v.scale==='log')return row.map(z=>Math.log2(z+1))
    return [...row]
 })
 const groups=new Map()
 if(meta.trim()){
   const q=grid(meta),si=index(q,guess(q.cols,['sample','id','样本','sample_id'],q.cols[0])),gi=index(q,guess(q.cols,['group','condition','组别','分组','class'],q.cols[1]))
   distinct([si,gi])
   for(const row of q.rows){
      const k=row[si],g=row[gi]
      need(k&&g&&!groups.has(k),'分组表需要唯一、完整的样本编号和分组。','A group table requires complete group names and unique sample IDs.')
      groups.set(k,g)
   }
   need(samples.every(k=>groups.has(k)),'分组表中缺少显示的样本，请核对样本名。','The group table must cover all displayed sample names.')
 }
 const groupNames=uniq(samples.map(k=>groups.get(k)).filter(Boolean))
 need(groupNames.length<=10,'样本分组条最多支持 10 组。','Use up to 10 levels for the group strip.')
 const tree=(x,yes)=>yes?cluster(x,v.distance):{order:Array.from(x.keys()),branches:[],flat:0}
 const r=tree(values,['both','rows'].includes(v.cluster)),c=tree(samples.map((_,i)=>values.map(row=>row[i])),['both','columns'].includes(v.cluster))
 const z=['given','row'].includes(v.scale)
 let [lo,hi]=extent(values.flat())
 const cap=z?range(v.cap,.05,100,false,'Z'):Math.max(Math.abs(lo),Math.abs(hi),1e-10)
 const clipped=z?values.flat().filter(x=>Math.abs(x)>cap).length:0
 const divergent=z||lo<0&&hi>0
 if(divergent){lo=-cap;hi=cap}
 else if(lo===hi){lo-=.5;hi+=.5}
 const table=[['feature',...c.order.map(i=>samples[i])],...r.order.map(i=>[genes[i],...c.order.map(j=>values[i][j])])]
 const tables={matrix:table,columns:[['sample','group'],...c.order.map(j=>[samples[j],groups.get(samples[j])||''])]}
 for(const [key,cl] of [['rows',r],['samples',c]])if(cl.branches.length)tables['tree_'+key]=[['node','left','right','height','members'],...cl.branches.map(b=>[b.key,b.left.key,b.right.key,b.height,b.n])]
 if(v.annotate)need(samples.length<=14&&genes.length<=30,'逐格标数最多 30 行、14 列。请缩小范围或关闭标数。','For cell labels use up to 30 rows and 14 columns or turn off cell labels.')
 return {kind:'heat',values,genes,samples,groups,groupNames,flat,r,c,clipped,divergent,lo,hi,n:ids.length,m:cols.length,scale:v.scale,cluster:v.cluster,distance:v.distance,annotate:!!v.annotate,tables}
}
function density(a,lo,hi,mult){
 const n=a.length,median=quantile(a,.5),q1=quantile(a,.25),q3=quantile(a,.75),s=sd(a)
 const start=a[0],end=a[n-1],iqr=q3-q1
 const width=.9*Math.min(s,iqr>0?iqr/1.34:s)*n**(-.2)*mult
 const data=[]
 if(start!==end&&n>=3&&width>0){
   // Trimmed Gaussian KDE, evaluated only within the observed support.
   const steps=Math.max(38,Math.ceil((end-start)/(hi-lo)*94))
   const norm=n*width*Math.sqrt(2*Math.PI)
   for(let j=0;j<=steps;j++){
     const x=start+(end-start)*j/steps
     let l=0
     for(let i=0;i<n;i++){const u=(x-a[i])/width;if(u>=-8&&u<=8)l+=Math.exp(-.5*u*u)}
     data.push([x,l/norm])
   }
 }
 return {n,median,q1,q3,min:start,max:end,width:data.length?width:0,data,peak:absmax(data,z=>z[1]),a}
}
export function violins(d,v){
 const group=index(d,v.group),features=v.features
 need(features.length>=1&&features.length<=7,'每版请选择 1–7 个指标。','Select one to seven features per plate.')
 distinct([v.group,...features])
 const indices=features.map(g=>index(d,g))
 const observed=uniq(d.rows.map(r=>r[group]).filter(Boolean)),order=list(v.order)
 need(observed.length>0&&observed.length<=16,'请提供 1–16 个分组。','Use 1–16 groups.')
 need(!order.length||order.length===observed.length&&order.every(g=>observed.includes(g)),'分组顺序需要恰好包含每个分组一次。','List every group once to specify order.')
 const groups=order.length?order:observed
 const chunks=groups.map(()=>features.map(()=>[])),counts=groups.map(()=>0)
 let dropped=0,missing=0
 for(const row of d.rows){
   const g=groups.indexOf(row[group])
   if(g<0){dropped++;continue}
   counts[g]++
   indices.forEach((ix,j)=>{
     const x=number(row[ix])
     if(x!=null&&Math.abs(x)<1e12)chunks[g][j].push(x);else missing++
   })
 }
 const ranges=features.map((_,j)=>extent(chunks.flatMap(a=>a[j])))
 need(ranges.every(a=>a.every(Number.isFinite)),'所选指标存在全空列。','At least one feature has no numeric values.')
 const [lo,hi]=extent(ranges.flat())
 const mult=range(v.band,.2,4,false,'Bandwidth')
 const panels=features.map((key,j)=>{
    let [l,r]=v.scale==='common'?[lo,hi]:ranges[j]
    if(l===r){l-=.5;r+=.5}
    const rows=chunks.map(a=>{
      const b=a[j].sort((x,y)=>x-y)
      return b.length?density(b,l,r,mult):null
    })
    return {key,rows,lo:l,hi:r,peak:absmax(rows,a=>a?.peak||0)}
 })
 const stats=[['feature','group','n','missing','minimum','Q1','median','Q3','maximum','bandwidth','KDE']]
 const grid=[['feature','group','x','density']]
 for(const p of panels)p.rows.forEach((r,i)=>{
    stats.push([p.key,groups[i],r?.n||0,counts[i]-(r?.n||0),r?.min,r?.q1,r?.median,r?.q3,r?.max,r?.width,r?.data?.length?1:0])
    for(const [x,y] of r?.data||[])grid.push([p.key,groups[i],x,y])
 })
 return {kind:'violin',groups,panels,counts,features,n:d.rows.length-dropped,mult,scale:v.scale,medians:v.medians,dots:v.showDots,equal:v.equal,dropped,missing,tables:{distribution:stats,kde:grid}}
}
