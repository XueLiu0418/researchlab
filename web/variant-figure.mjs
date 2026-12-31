import {colors,labels,plate,ink,white,muted,light,wash,seg,box,mid,end,glyph,tip,mark,ci,axisRange,axes,trace,area,short,tick,turns} from './clinical-art.mjs?v=fcb0b43d787f82'
import {attachNotes} from './analysis-plate.mjs?v=fcb0b43d787f82'
import {readNote,dec,pct} from './figure-reading.mjs?v=fcb0b43d787f82'
import {showP} from './variant-stats.mjs?v=fcb0b43d787f82'

export const variantRefs=[['STREGA','https://pubmed.ncbi.nlm.nih.gov/19297801/'],['GWAS-SSF','https://www.ebi.ac.uk/gwas/docs/summary-statistics-format/'],['qqman','https://github.com/stephenturner/qqman'],['GWAS Catalog','https://www.ebi.ac.uk/gwas/docs/programmatic-access/rest-api/']]
const points=(values,x,y,col,radius=1.8)=>{
 const cells=new Map(),size=values.length>45000?4:2.65
 for(const a of values){
    const u=x(a),v=y(a),key=Math.floor(u/size)+':'+Math.floor(v/size)
    if(!cells.has(key)||cells.get(key).v>v)cells.set(key,{a,u,v})
 }
 return Array.from(cells.values()).map(({a,u,v})=>mark(u,v,col(a),0,radius,'none',0,.84)).join('')
}
const coords=(r,width)=>{
 const lengths=r.chr.map(x=>Math.max(1,x.end-x.start+1)),sum=lengths.reduce((s,x)=>s+x,0)
 const parts=r.chr.map((a,i)=>({i:a.i,name:a.name,low:a.start,frac:Math.max(.033,lengths[i]/sum)}))
 const full=parts.reduce((s,x)=>s+x.frac,0)
 let t=0
 for(let i=0;i<parts.length;i++){
   const a=parts[i]
   a.start=t;t+=a.frac/full*width;a.width=t-a.start;a.bp=lengths[i]
 }
 return parts
}
export function variantPlate(r,v){
 const t=labels(v),cs=colors(v),q=r.qc,lead=r.lead,top=r.rank[0],n=r.out.length,sim=r.opts.source==='sim',cad=r.opts.source==='cad'
 const source=cad?'GCST90132314':sim?'qqman 0.1.9':r.opts.title||t('汇总结果','Summary results')
 const build=cad?'GRCh38.p14':sim?t('模拟坐标','Synthetic positions'):r.opts.build||t('版本未说明','Build unknown')
 const title=t('变异关联结果','Variant association signals')
 const peak=t(`最小 P 值见 ${top.id}（${top.chr}:${top.pos}，P = ${showP(top.log)}）。`,`The smallest P value was at ${top.id} (${top.chr}:${top.pos}, P = ${showP(top.log)}).`)
 const signal=t(`${n} 条可用记录中，${r.hits} 条达到 P ≤ ${r.opts.cutoff}。按相邻距离 ≤ ${r.opts.gap} bp 串联合并为 ${r.groups.length} 个区间。`,`${r.hits} of ${n} records met P ≤ ${r.opts.cutoff}. Consecutive hits within ${r.opts.gap} bp formed ${r.groups.length} intervals.`)
 const hitLimit=!r.qq?t('本表不能代表全基因组检验分布，未计算 QQ 图和基因组膨胀因子。','These records cannot support a genome-wide null assessment. The QQ plot and genomic inflation estimate were omitted.'):''
 const warn=t('按距离合并不等于连锁不平衡分组。关联与基因注释不能证明致病机制。','Distance grouping is not LD clumping. Associations and mapped genes do not establish causality.')
 const subset=cad?t('数据为 GWAS Catalog 从该研究整理的关联记录，缺少未收录的检验。','GWAS Catalog contains selected associations from this study. Unreported tests are absent.'):sim?t('编号和坐标均为教学用途。','Identifiers and positions are synthetic.'):''
 const thin=t('显示时合并同一小网格内的点并优先保留较小的 P，计数使用全部有效记录。','Within a small display cell the smallest P is drawn. Counts use all valid records.')
 const ceiling=Number(r.opts.top)>0?+r.opts.top:null,high=ceiling||Math.max(1.1,r.cutoff*1.08,top.log*1.15)
 const cap=q=>Math.min(q,high),trunc=r.out.filter(a=>a.log>high)
 const crop=trunc.length?t(`${trunc.length} 条记录高于纵轴上界 ${dec(high)}，在全局图顶端以三角形标出。`,`${trunc.length} records exceed the upper limit ${dec(high)} and are shown at the top as triangles.`):''
 const guide=()=>([subset,hitLimit,warn].filter(Boolean).join(' '))
 const xName=t('染色体','Chromosome'),yName='−log₁₀ P'
 const a={name:t('染色体关联分布','Association signals across chromosomes'),h:310,note:source,
 caption:t('同一染色体内按碱基坐标排列，条带宽度按观测跨度并设置最小宽度。橙色为达到预设阈值的记录，虚线为阈值。','Positions follow base-pair coordinates within chromosome strips. Widths use the observed span with a minimum width. Orange marks meet the dashed threshold.')+' '+crop+' '+thin,
 draw:w=>{
    const L=75,R=w-15,B=254,T=53,parts=coords(r,R-L),cz=new Map(parts.map((v,i)=>[v.i,{...v,slot:i}]))
    const x=p=>{const c=cz.get(p.order);return L+c.start+4+(p.pos-c.low+.5)/c.bp*(c.width-8)}
    const {bg,fg,Y}=axes({L,R,T,B,x:axisRange([0,1],{fixed:[0,1]}),y:axisRange([],{fixed:[0,high],count:5}),yname:yName,noX:true})
    let svg=bg+seg(L,B,R,B,ink)
    for(const [i,c] of parts.entries())svg+=(i%2?box(L+c.start,T,c.width,B-T-1,wash):'')+mid(L+c.start+c.width/2,B+19,c.name,13)
    if(r.cutoff<=high)svg+=seg(L,Y(r.cutoff),R,Y(r.cutoff),cs[1],1.25,'5 4')
    svg+=points(r.out,x,v=>Y(cap(v.log)),v=>v.log>=r.cutoff?cs[1]:cz.get(v.order).slot%2?cs[0]:cs[2],n<1600?2.65:1.65)
    svg+=pointsTriangles(trunc,x,T,cs[1])
    const u=x(top),y=Y(cap(top.log)),side=u>(R+L)/2?-1:1
    svg+=seg(u,y-3,u,y-11,cs[1],1)+glyph(u+4*side,y-13,short(top.id,24),13,side<0?'end':'start',ink,600)
    return svg+mid((L+R)/2,B+43,xName,14)+fg
 }}
 const notes=[readNote('',a.caption,signal,peak,guide(),[['N',n],[t('阈值','Threshold'),r.opts.cutoff],[t('命中','Hits'),r.hits],[t('坐标数','Distinct coordinates'),r.locations]])]
 const focus=t(`围绕 ${lead.id} 上下游各取 ${r.opts.span} bp，当前窗口中有 ${r.near.length} 条记录。`,`The ±${r.opts.span} bp window around ${lead.id} contains ${r.near.length} records.`)
 const nearTop=r.near.reduce((p,z)=>p.log>=z.log?p:z)
 const focusRead=t(`窗口内最小 P 值见 ${nearTop.id}，P = ${showP(nearTop.log)}。`,`${nearTop.id} has the smallest P in the window (${showP(nearTop.log)}).`)
 const b={name:t('局部关联','Regional association'),w:480,h:303,note:short(lead.id,18),caption:t('菱形为选定记录，横轴为该染色体内的位置。局部纵轴独立缩放，虚线为焦点位置。','The diamond identifies the selected record. Position is on a single chromosome. The y axis rescales locally. The dashed guide marks the selected position.'),
 draw:w=>{
   const base=lead.pos,span=r.opts.span,factor=span>=100000?1000000:span>=2000?1000:1
   const lo=Math.max(1,base-span),hi=base+span,yl=Math.max(1,nearTop.log*1.18)
   const {X,Y,bg,fg,T,B}=axes({L:68,R:w-24,T:50,B:243,x:axisRange([],{fixed:[lo,hi],count:4}),y:axisRange([],{fixed:[0,yl],count:4}),grid:true,xname:t('染色体 ','Chr ')+lead.chr+' ('+(factor===1?'bp':factor===1000?'kb':'Mb')+')',yname:yName,fx:z=>dec(z/factor,5)})
   const px=X(base),py=Y(lead.log)
   return bg+seg(px,T,px,B,muted,1,'4 4')+points(r.near,q=>X(q.pos),q=>Y(q.log),()=>cs[0],r.near.length>400?2:3.5)+mark(px,py,cs[1],3,5.5)+glyph(px+(px>w*.62?-8:8),Math.max(40,py-12),short(lead.id,15),13,px>w*.62?'end':'start',ink,600)+fg
 }}
 notes.push(readNote('',b.caption,focus,focusRead,t('该窗口仅按坐标截取，不含连锁不平衡、精细定位或功能注释检验。请核实基因组版本。','The region is defined by distance only. No LD, fine mapping or functional test is included. Check the reference build.'),[['ID',lead.id],['Chr',lead.chr],['bp',lead.pos],['P',lead.p]]))
 let c
 if(r.qq){
   const {points:xy,band,lambda}=r.qq
   const last=xy[0],maxExp=last.x,hiY=Math.max(1,top.log*1.08,band[0]?.hi||0)
   c={name:t('分位图','Quantile comparison'),w:508,h:303,note:lambda!==null?'λGC = '+dec(lambda):'n = '+n,caption:t('横轴为零假设下 P 的理论分位，纵轴为观测分位，均取负常用对数。虚线为恒等线，浅带为独立均匀 P 的逐秩 95% Beta 区间。','Expected and observed P quantiles on the negative log10 scale. Dashed identity line and pointwise 95% beta envelope under independent uniform P values.'),
    draw:w=>{
     const {X,Y,bg,fg}=axes({L:75,R:w-23,T:47,B:243,x:axisRange([],{fixed:[0,maxExp*1.04]}),y:axisRange([],{fixed:[0,hiY*1.06]}),grid:true,xname:t('理论 −log₁₀ P','Expected −log₁₀ P'),yname:t('观测 −log₁₀ P','Observed −log₁₀ P')})
     return bg+area([...band.map(q=>[X(q.x),Y(q.hi)]),...band.slice().reverse().map(q=>[X(q.x),Y(q.lo)])],cs[0],.18)+seg(X(0),Y(0),X(maxExp),Y(maxExp),muted,1.45,'6 3')+points(xy,q=>X(q.x),q=>Y(q.y),q=>q.y>=r.cutoff?cs[1]:cs[0],2.25)+fg
    }}
   notes.push(readNote('',c.caption,t(`最小 P 对应的观测 −log₁₀ P 为 ${dec(last.y)}，理论值为 ${dec(last.x)}。`,`At the smallest P, observed −log₁₀ P was ${dec(last.y)} and the expected value was ${dec(last.x)}.`)+(lambda!==null?' λGC = '+dec(lambda)+'.':''),
     t('最极端点'+(last.y>last.x?'高于':last.y<last.x?'低于':'位于')+'参考线。偏离的原因需结合研究设计核查。','The most extreme point lies '+(last.y>last.x?'above':last.y<last.x?'below':'on')+' the reference. Assess departures in context.'),
     t('区间未考虑连锁相关。λGC 只适用于已确认的一自由度检验，多基因效应和样本量也可能影响该值。','The envelope ignores LD. λGC assumes one degree of freedom when confirmed. Polygenicity and sample size can also affect it.'),[['n',n],['λGC',lambda==null?'—':dec(lambda,6)]]))
 }else if(r.ci.length){
   const e=r.ci
   c={name:t('收录的效应量','Reported effect estimates'),w:508,h:303,note:'OR',caption:t('从同时报告效应等位基因、OR 和区间的记录中，按 P 值升序展示前 '+e.length+' 条。横轴为对数尺度，虚线表示 OR = 1。','Up to seven records with effect alleles, ORs and reported intervals in ascending P order. Log scale with a dashed guide at OR = 1.'),
    draw:w=>{
      const lo=Math.min(.99,...e.map(q=>q.lo)),hi=Math.max(1.01,...e.map(q=>q.hi)),range=Math.log(hi)-Math.log(lo)
      const X=v=>152+172*(Math.log(v)-Math.log(lo))/range
      let y=seg(X(1),41,X(1),250,muted,1,'4 3')+seg(152,250,324,250,ink)+mid(X(lo),270,dec(lo,3),13)+mid(X(hi),270,dec(hi,3),13)+mid(237,290,'OR',14)
      e.forEach((q,i)=>{
       const u=39+205*(i+.5)/e.length
       y+=glyph(6,u+5,short(q.id+' · '+q.ea,18),13)+ci(X(q.lo),X(q.hi),u,cs[0])+mark(X(q.or),u,cs[0],1,4.6)+end(w-4,u+5,dec(q.or,3)+' ['+dec(q.lo,3)+', '+dec(q.hi,3)+']',13)
      })
      return y
    }}
   const p=e[0],under=e.filter(q=>q.hi<1).length,above=e.filter(q=>q.lo>1).length,cross=e.length-under-above
   notes.push(readNote('',c.caption,p.id+' · '+p.ea+'   OR = '+dec(p.or)+' ['+dec(p.lo)+', '+dec(p.hi)+'].',
   t('图示 '+e.length+' 条记录中，'+[under&&under+' 条区间完全低于 1',above&&above+' 条区间完全高于 1',cross&&cross+' 条区间包含 1'].filter(Boolean).join('，')+'。','Among the '+e.length+' displayed records, '+under+' intervals lie below 1, '+above+' above 1 and '+cross+' include 1.'),
   t('各变异的效应等位基因可能不同。选择性收录、群体构成和变异间相关影响解读。未合并效应。','Check allele orientation, selective reporting, population and variant dependence. No pooled effect is estimated.'),e.map(q=>[q.id,q.ea,q.or])))
 }else{
   const topChr=r.chr.slice().sort((x,y)=>y.n-x.n)[0]
   c={name:t('染色体记录数','Records by chromosome'),w:508,h:303,note:'n = '+n,caption:t('柱高为各染色体有效记录数，彩色底段为达到阈值的记录数。','Bar heights show valid records by chromosome. Orange segments show records meeting the threshold.'),
   draw:w=>{
    const {X,Y,bg,fg,B}=axes({L:66,R:w-10,T:45,B:244,x:axisRange([],{fixed:[-.5,r.chr.length-.5],ticks:r.chr.map((x,i)=>i)}),y:axisRange([0,topChr.n],{zero:true,low:0}),xname:xName,yname:t('记录数','Records'),fx:q=>r.chr[q].name})
    const step=Math.min(35,325/r.chr.length)
    return bg+r.chr.map((q,i)=>box(X(i)-step/2,Y(q.n),step,B-Y(q.n),cs[0])+box(X(i)-step/2,Y(q.hits),step,B-Y(q.hits),cs[1])).join('')+fg
   }}
   notes.push(readNote('',c.caption,t('共覆盖 '+r.chr.length+' 条染色体。',r.chr.length+' chromosomes included.'),t('染色体 '+topChr.name+' 记录最多（'+topChr.n+' 条）。','Chromosome '+topChr.name+' has the most records ('+topChr.n+').'),t('没有检验覆盖度和染色体长度校正，不能比较富集程度。','Testing coverage and chromosome lengths were not adjusted. This is not enrichment.')))
 }
 const p=plate({title,v,sim,rows:[[a],[b,c]],caption:[a,b,c].map((q,i)=>'abc'[i]+', '+q.caption).join(' '),subtitle:[short(source,35),build,'n = '+n,'P ≤ '+r.opts.cutoff].join('   '),refs:variantRefs,details:[{name:'regions',data:[['Chr','Start','End','Lead','P'],...r.groups.slice(0,100).map(q=>[q.chr,q.start,q.end,q.lead.id,q.lead.p])]}]})
 return attachNotes(p,v,readNote(title,p.caption,signal+' '+peak,t(`本次可报告 ${r.groups.length} 个按距离定义的候选区间。`,`This screen yielded ${r.groups.length} candidate intervals defined by distance.`),guide(),[['N',n],[t('合并距离','Gap'),r.opts.gap+' bp'],['P',r.opts.cutoff]]),notes,sim)
}
function pointsTriangles(trunc,x,T,c){
 const bins=new Set();let data=''
 for(const q of trunc){const u=Math.round(x(q)/5);if(!bins.has(u)){data+=mark(x(q),T,c,2,3.7,white,.5);bins.add(u)}}
 return data
}
