import {plate,labels,seq,pigments,ink,axis,muted,white,light,mark,tip,glyph,box,end,mid,seg,trace,ci,axes,axisRange,width,label,shorten,dash,tick,fmt,shortnum,prob,count,frac,mix,ramp,dashed,lin,turns,placeLabels} from './bio-draw.mjs?v=fcb0b43d787f82'
import {extent,mean} from './bio-parse.mjs?v=fcb0b43d787f82'
import {attachNotes} from './analysis-plate.mjs?v=fcb0b43d787f82'
import {title,studyRefs,tissueName,atlasName} from './gt-core.mjs?v=fcb0b43d787f82'
const panel=(name,h,note,caption,draw,w=0)=>({name,h,note,caption,draw,w})
const detail=(read,conclusion,limit)=>({read,conclusion,limit})
const tag=(L,key)=>key==='sex'?L('性别编码 1 对 0','Sex code 1 vs 0'):L('每增加 1 岁','Per year of age')
const topRule=w=>seg(4,34,w-6,34,light,.95)
const pText=z=>z===0?'0*':prob(z)
const fmtInterval=q=>fmt(q.beta,3)+' ['+fmt(q.lo,3)+', '+fmt(q.hi,3)+']'
const missing=(w,h,L)=>mid(w/2,h/2,L('本组织无可显示的记录','No eligible records in this tissue'),14,muted)
function effect({v,r},L,C){
 const q=r.focus,who=q.feature,feature=r.symbol,loc=tissueName(q.tissue,L),method=(v.fit==='crude'?L('未调整','Crude'):L('协变量调整','Adjusted'))+' · '+v.se.toUpperCase()
 const focusTitle=L('组织内关联','Within-tissue associations')
 const sex=q.source.exposure||'sex',estimand=tag(L,sex)
 const limit=r.local?L('模型基于导入数据及指定编码。输入需要先完成标准化和质量控制。','The fit uses the supplied coding and requires normalized, quality-controlled input.'):L('缺少精确年龄和缺血时间。此分析与论文的联合调整模型不同。','Exact age and ischemic time are unavailable. The published joint adjustment was not reproduced.')
 const group=r.sets.filter(a=>a.feature)
 const sum=who?L(loc+' 的 '+feature+' 系数为 ','The coefficient for '+feature+' in '+loc+' is ')+fmtInterval(who)+' · q = '+pText(who.q)+'.':L('所选组织未达到展示条件，请核对测量与筛选情况。','No eligible fit for the selected tissue. Check measurement and selection.')
 const top=group.slice().sort((a,b)=>Math.abs(b.feature.beta)-Math.abs(a.feature.beta))[0]
 const interp=who?who.hit?L('在该组织的检验家族内达到预设 FDR 条件。','The prespecified FDR criterion is met in this tissue.'):L('在该组织的检验家族内未达到预设 FDR 条件，无法排除较小的关联。','The prespecified FDR cutoff is not met. Smaller associations remain possible.'):L('当前不能报告该估计。','No estimate is reported.')
 const featureCaption=L('按蛋白实际观测值拟合线性回归。点为回归系数，横线为双侧 95% t 置信区间。','Linear models use observed values for each protein. Points show coefficients with two-sided 95% t intervals.')
 const a=panel(L('蛋白效应与区间','Coefficients and intervals'),r.local?193:329,shorten(feature,124)+'   ·   '+method,featureCaption,w=>{
   const X1=199,R=w-317,T=77,B=r.local?133:268
   const ext=group.flatMap(z=>[z.feature.lo,z.feature.hi]);ext.push(0)
   const xr=axisRange(ext,{count:6,zero:true})
   const x=axes({L:X1,R,T,B,x:xr,y:axisRange([],{fixed:[0,1]}),noY:true,xname:L('标准化蛋白尺度上的系数','Coefficient on the normalized protein scale')})
   let s=topRule(w)+glyph(7,59,L('组织','Tissue'),13.2,'start',muted)+end(X1-18,59,'n / N',13,muted)+mid((X1+R)/2,59,estimand,13.3,muted)+glyph(R+28,59,'β [95% CI]',13, 'start',muted)+end(w-12,59,'BH  q',13,muted)
   if(xr.min<=0&&xr.max>=0)s+=dashed(x.X(0),T-6,x.X(0),B,muted)
   r.sets.forEach((z,i)=>{
    const y=T+(B-T)*(i+.5)/r.sets.length,f=z.feature,active=z===q
    if(active)s+=box(4,y-15,w-9,30,'#edf2fb','opacity=".78"')
    s+=glyph(8,y+4,tissueName(z.tissue,L),14.2,'start',active?C[0]:ink,active?650:450)+end(X1-18,y+4,(z.raw?.[5]??'—')+' / '+z.source.n,13,muted)
    if(!f){s+=glyph(R+26,y+4,L('未估计','Not estimated'),13,'start',muted);return}
    const c=f.beta>0?C[1]:C[0],xt=x.X(f.beta)
    s+=tip(f.sym+' · '+fmtInterval(f),ci(x.X(f.lo),x.X(f.hi),y,c,2.1,4.3)+mark(xt,y,f.hit?c:white,0,4.7,c,1.65))
    const text=fmtInterval(f)
    s+=label(R+28,y+4,text,211,'start',13.4)+end(w-12,y+4,pText(f.q),13.4,f.hit?c:ink,500)
   })
   return s+x.fg
 })
 const b=panel(focusTitle,363,shorten(loc,100)+'  ·  n = '+count(q.n),L('横轴是回归系数，纵轴是组织内 BH 校正值的负常用对数。虚线为预设阈值。','Horizontal position is the coefficient. Vertical position is −log₁₀ BH-adjusted P within tissue. The dashed line shows the threshold.'),w=>{
   if(!q.n)return topRule(w)+missing(w,364,L)
   const pp=q.family,mag=Math.max(...extent(pp,f=>Math.abs(f.beta)),.00001)*1.09,cut=-Math.log10(v.alpha)
   const log=f=>-Math.log10(Math.max(1e-300,f.q)),high=Math.max(cut,extent(pp,log)[1],1)*1.15
   const a=axes({L:74,R:w-12,T:62,B:304,x:axisRange([],{fixed:[-mag,mag],count:4}),y:axisRange([],{fixed:[0,high],count:4}),xname:L('回归系数 β','Coefficient β'),yname:'−log₁₀ q',grid:true,xzero:true})
   let out=topRule(w)+a.bg
   const bins=new Set()
   for(const q of pp.slice().sort((a,b)=>b.q-a.q)){
     const x=a.X(q.beta),y=a.Y(log(q)),k=Math.floor(x/2)+'|'+Math.floor(y/2)
     if(!q.hit&&bins.has(k))continue
     bins.add(k)
     const point=mark(x,y,q.hit?q.beta>0?C[1]:C[0]:'#a6b3c7',q.hit?2:0,q.hit?3.3:1.75,'none',0,q.hit?.9:.52)
     out+=q.hit?tip(q.sym+' · '+pText(q.q),point):point
   }
   out+=dashed(a.L,a.Y(cut),a.R,a.Y(cut))+end(a.R,51,'BH q ≤ '+v.alpha+'   ·   '+count(q.hits)+' / '+count(q.n),12.2,muted)
   if(who){
     const x=a.X(who.beta),y=a.Y(log(who)),sgn=x>(a.L+a.R)/2?-1:1
     const yy=Math.max(a.T+24,y-43),xx=x+sgn*33
     out+=mark(x,y,white,0,5.3,ink,1.4)+mark(x,y,ink,0,2.6,white,.4)+seg(x+sgn*3,y-4,xx,yy,ink,1.1)+label(xx+sgn*4,yy+3,feature,100,sgn>0?'start':'end',13.2,ink,650)
   }
   return out+a.fg
 },494)
 const c=panel(L('编码组分布','By sex code'),363,loc,L('按原表的 sex 编码展示最小值、四分位数、中位数和最大值。','Symbols show the minimum, quartiles, median and maximum within the reported sex codes.'),w=>{
   const aa=q.raw?.slice(6,8)
   if(!aa?.every(q=>q[1]!=null))return topRule(w)+missing(w,360,L)
   const a=axes({L:84,R:w-15,T:72,B:300,y:axisRange(aa.flatMap(x=>x.slice(1,6)),{count:5}),x:axisRange([],{fixed:[0,2],ticks:[]}),yname:L('标准化蛋白值','Normalized protein'),grid:true})
   let s=topRule(w)+a.bg+mid((a.L+a.R)/2,56,shorten(feature,203)+'  ·  min / IQR / max',12.8,muted)
   aa.forEach(([n,lo,lq,median,uq,hi],i)=>{
     const x=a.X(i+.5),Y=a.Y,c=C[i]
     s+=seg(x,Y(lo),x,Y(hi),c,1.55)+seg(x-13,Y(lo),x+13,Y(lo),c,1.5)+seg(x-13,Y(hi),x+13,Y(hi),c,1.5)+box(x-35,Y(uq),70,Y(lq)-Y(uq),mix(c,white,.77),'stroke="'+c+'" stroke-width="1.4"')+seg(x-35,Y(median),x+35,Y(median),ink,2.3)
     s+=mid(x,a.B+23,'sex = '+i,14,ink,500)+mid(x,a.B+41,'n = '+n,12.4,muted)
   })
   return s+a.fg
 },494)
 const caption=[feature,loc,method,estimand,L('在各组织内独立校正多重检验。实心标记达到预设 BH 阈值。','BH adjustment is separate by tissue. Filled interval markers meet the selected threshold.')].join(' · ')
 const notes=[detail(sum,top?L('各组织中可估计的最大系数绝对值为 ','The largest absolute coefficient shown is ')+fmt(Math.abs(top.feature.beta),3)+L('。','.'):'—',L('组织之间可能共享供者，不作独立合并。','Tissues may share donors. Estimates are not pooled.')),detail(L('通过阈值的蛋白有 ','Proteins meeting the cutoff ')+q.hits+' / '+q.n+'.',interp,L('方向按输入编码解释。点密集时相邻非显著点合并显示。','Direction depends on coding. Dense non-passing dots are binned for display.')),detail(q.raw?L('两组观测数为 ','Numbers measured are ')+q.raw[6][0]+' / '+q.raw[7][0]+'.':L('未测得。','Not measured.'),q.raw?L('中位数分别为 ','Medians are ')+fmt(q.raw[6][3])+', '+fmt(q.raw[7][3])+'.':L('无可用统计量。','No estimate.'),L('分布未按协变量调整。归一化后无法推断绝对浓度。','Distributions are unadjusted. Normalized values do not identify absolute concentrations.'))]
 return {rows:[[a],[b,c]],limit,notes,caption,main:detail(sum,interp,limit),summary:[[L('样本列','Samples'),q.source.n],[L('本蛋白有效','Measured'),q.raw?.[5]??'—'],[L('纳入检验','Tests'),count(q.n)],[L('达到阈值','Pass BH'),q.hits]]}
}

function cis({v,r},L,C){
 const q=r.focus,f=q.feature,loc=tissueName(q.tissue,L),gene=r.symbol
 const focus=r.bins.slice().sort((a,b)=>a.pos-b.pos),lead=f?.snp
 const limit=L('以蛋白内有效变异数做 Bonferroni，再在每个组织的蛋白间做 BH 校正。未重做原文置换检验或连锁分析。不能由该图确定因果变异。','Bonferroni within protein uses valid tests. BH then acts across proteins within tissue. This is distinct from the published permutation test. No LD analysis or causal variant is established.')
 const caption=L('在 '+loc+' 检索 '+gene+' 的顺式关联。位置按 GRCh38 标记，效应取原表报告的 A1。','Cis associations of '+gene+' in '+loc+' use GRCh38 coordinates and the reported A1 effect allele.')
 const say=f?L('最小名义 P 值对应 ','The minimum nominal P occurs at ')+lead+' · '+f.allele+' · β = '+fmt(f.b,4)+' · P = '+pText(f.p)+'.':L('所选组织没有匹配的顺式记录。','No matching cis records for this tissue.')
 const conclusion=f?(f.hit?L('按当前两级校正达到预设阈值，仍需核实独立信号和可重复性。','The lead passes this two-stage screen. Verify signal independence and replication.'):L('两级校正后未达到预设阈值。最小名义 P 值不能单独用于宣称发现。','The two-stage screen does not meet the chosen threshold. A minimum nominal P value alone cannot establish a discovery.')):L('可查阅有记录的其他组织。','Select a tissue with available data.')
 const a=panel(L('顺式区域峰值','Regional cis minima'),397,loc+' · '+shorten(gene,109)+' · GRCh38',L('每个有记录的 50 kb 区间只画一个点，位置对应区间内最小名义 P 的变异。下侧柱为各区间有效检验数。','Each occupied 50 kb bin shows the position and nominal P of one minimum. Bars give the number of valid tests per bin.'),w=>{
   let s=topRule(w)
   if(!f)return s+missing(w,395,L)
   const lower=focus[0].from/1e6,upper=(focus.at(-1).end+1)/1e6
   const log=x=>-Math.log10(Math.max(1e-300,x))
   const adj=v.alpha/f.m
   const a=axes({L:87,R:w-28,T:81,B:264,x:axisRange([],{fixed:[lower,upper],count:7}),y:axisRange([],{fixed:[0,Math.max(log(adj),log(f.p),1)*1.12],count:5}),grid:true,noX:true,yname:L('−log₁₀ 名义 P','−log₁₀ nominal P')})
   const {X,Y}=a
   s+=a.bg+glyph(a.L,58,shorten(lead,395),14,'start',ink,600)+end(a.R,58,'A1 = '+f.allele+'    β = '+fmt(f.b,4)+'    n = '+f.n+'     P = '+pText(f.p),13.6,muted)
   const maxN=Math.max(...focus.map(q=>q.n))
   s+=dashed(a.L,Y(log(adj)),a.R,Y(log(adj)),C[1])+glyph(a.L+6,Y(log(adj))-6,'α / m = '+pText(adj),12.4,'start',C[1],500)
   if(q.gene&&String(q.gene[2]).replace(/^chr/,'')===String(f.chrom).replace(/^chr/,'')){
     const l=Math.max(a.L,X(q.gene[3]/1e6)),r=Math.min(a.R,X(q.gene[4]/1e6))
     if(r>=l)s+=box(l,a.T,Math.max(r-l,1.4),a.B-a.T,'#d6dff6','opacity=".5"')+seg(l,a.B+4,Math.max(l+2,r),a.B+4,axis,2.4)
   }
   for(const p of focus){
     const active=p.pos===f.bp,x=X(p.pos/1e6),y=Y(log(p.p))
     const u=X(p.from/1e6),w2=X((p.end+1)/1e6)-u,barH=34*p.n/maxN
     const point=mark(x,y,active?C[1]:C[0],active?2:0,active?6.6:4.6,white,1.1,.93)
     s+=tip(p.pos.toLocaleString('en-US')+' bp · P = '+pText(p.p)+' · m = '+count(p.n),point+box(u+.5,330-barH,Math.max(.6,w2-1),barH,active?C[1]:mix(C[0],white,.42)))
   }
   s+=a.fg+seg(a.L,264,a.R,264,axis)+seg(a.L,330,a.R,330,axis)+end(a.L-9,302,count(maxN),12,muted)+end(a.L-9,332,'0',12,muted)
   s+=turns(20,314,'m',-90,'middle',13,muted)
   const ruler=axisRange([],{fixed:[lower,upper],count:7})
   for(const x of ruler.ticks)s+=seg(X(x),330,X(x),335,axis)+mid(X(x),350,tick(x),12.7)
   s+=mid((a.L+a.R)/2,376,L('染色体 ','Chromosome ')+String(f.chrom).replace(/^chr/,'')+'  (Mb)',14,ink,500)
   return s
 })
 const b=panel(L('各组织的首位变异','Lead in each tissue'),296,shorten(gene,111)+'   ·   '+L('组织内校正','Within-tissue adjustment'),L('每行独立选择各组织的首位变异。β 的符号对应各自的 A1，不同位点的系数不能直接比较。','Each tissue has its own top variant. Signs refer to the indicated A1 allele. Coefficients at different loci are not directly comparable.'),w=>{
   let s=topRule(w)
   const fields=[[7,L('组织','Tissue')],[125,L('变异 · hg38','Variant · hg38')],[456,'A1'],[521,'n'],[594,'β'],[685,'m'],[772,'P'],[867,'P (Bonf.)'],[959,'BH q']]
   fields.forEach(([x,t],i)=>s+=glyph(x,59,t,13,i<2?'start':'middle',muted,500))
   r.sets.forEach((z,i)=>{
    const y=89+i*39,f=z.feature
    s+=box(4,y-20,w-10,34,z===q?'#edf2fd':i%2?'#f8faff':white)
    s+=glyph(8,y+3,tissueName(z.tissue,L),13.8,'start',ink,z===q?650:450)
    if(!f){s+=glyph(125,y+3,'—',13);return}
    s+=tip(f.snp,label(125,y+3,f.snp,298,'start',13.1,ink,500))
    const vals=[shorten(f.allele,43),f.n,fmt(f.b,3),count(f.m),pText(f.p),pText(f.pre),pText(f.q)]
    vals.forEach((v,j)=>s+=mid(fields[2+j][0],y+3,v,12.7,j===6&&f.hit?C[1]:ink,j===6?600:400))
   })
   return s+seg(5,274,w-6,274,light)
 })
 const coverage=r.sets.filter(a=>a.feature).length,variations=new Set(r.sets.map(x=>x.feature?.snp).filter(Boolean)).size
 return {rows:[[a],[b]],limit,caption,main:detail(say,conclusion,limit),notes:[
  detail(say,f?L('从 '+count(f.m)+' 个有效位点中汇总 '+focus.length+' 个非空区间。','The '+count(f.m)+' valid tests contribute '+focus.length+' nonempty bins.')+(f.tie?L('最小值并列，按位置和变异名选取。',' Ties are broken by position and variant ID.'):''):conclusion,L('虚线为蛋白内 Bonferroni 阈值。图中未显示每个变异或连锁不平衡。','The dashed line is the within-protein Bonferroni threshold. The figure does not show every variant or LD.')),
  detail(L('有记录的组织数为 ','Tissues with data ')+coverage+' / 5.',L('这些组织对应 '+variations+' 个不同的首位变异。','There are '+variations+' distinct leads among these tissues.'),L('各组织的样本量和测量深度不同。相同位点不代表已经证明共定位。','Samples and depth differ. Shared leads do not establish colocalization.'))],
  summary:[[L('有效位点','Tests'),f?count(f.m):'—'],[L('非空区间','Bins'),focus.length],['P min',f?pText(f.p):'—'],['BH q',f?pText(f.q):'—']]}
}

function atlas({v,r},L,C){
 const iso=r.iso,name=iso?r.info:r.symbol,trait=iso?'TS':L('中位数','Median')
 const pairs=r.profile.filter(z=>z.r!=null&&z.p!=null)
 const metric=v.metric==='pearson'?'Pearson r':'Spearman ρ'
 const key=r.rho==null?'—':fmt(r.rho,3)
 const mode=iso?'ENST':'ENSG'
 const src=L('组织层面','Across tissues')
 const cap=L('分别匹配同一 '+mode+' 和同名组织，比较两种测量的'+trait+'。','Matched by '+mode+' and tissue name. The two assays are compared by '+trait.toLowerCase()+'.')
 const obs=L('共有 '+r.n+' 个组织同时有两种测量。',r.n+' tissues have both measurements. ')+metric+' = '+key+'.'
 const sum=r.rho==null?L('有效组织不足或变量为常量，不报告相关。','Too few paired tissues or no variation for correlation.'):L('在所选组织中，RNA 与蛋白的描述性相关系数为 ','The descriptive RNA–protein correlation in these tissues is ')+key+'.'
 const limit=L('每个点是一个组织，不是独立供者。两种检测的绝对量纲不同，此相关不能说明翻译效率或个体层面的调节。','Each point is a tissue. Tissues can share donors. Assay scales differ. These correlations cannot establish translation efficiency or individual regulation.')
 const a=panel(L('跨组织一致性','Concordance by tissue'),374,shorten(name,134)+'  ·  n = '+r.n,cap,w=>{
   if(!pairs.length)return topRule(w)+missing(w,358,L)
   const x=axisRange(pairs.map(q=>q.r),{count:4}),y=axisRange(pairs.map(q=>q.p),{count:5})
   const a=axes({L:74,R:w-19,T:69,B:315,x,y,grid:true,xname:'RNA  ·  '+(iso?'TS':L('组织中位数','Tissue median')),yname:L('蛋白','Protein')+'  ·  '+(iso?'TS':L('组织中位数','Tissue median'))})
   const {X,Y}=a
   let s=topRule(w)+a.bg+glyph(a.L,54,metric+' = '+key,13.2,'start',ink,550)+end(a.R,54,src,12.4,muted)
   for(const q of pairs){
      const id=q.i===r.high?.i
      s+=tip(atlasName(r.source,q.i,L)+' · RNA '+fmt(q.r,2)+' / '+fmt(q.p,2),mark(X(q.r),Y(q.p),id?C[1]:C[0],id?2:0,id?6:4.4,white,.8,.85))
   }
   const candidates=pairs.slice().sort((a,b)=>b.p-a.p)
   const chosen=[candidates[0],candidates.at(-1),pairs.slice().sort((u,v)=>Math.abs(v.dz)-Math.abs(u.dz))[0]].filter((x,i,a)=>a.indexOf(x)===i)
   const ys=placeLabels(chosen.map(q=>Y(q.p)-20),a.T+9,a.B-14,20)
   chosen.forEach((q,i)=>{
     const left=X(q.r)>(a.R+a.L)/2,dir=left?-1:1,u=X(q.r)+dir*18,z=ys[i]
     s+=seg(X(q.r)+dir*3,Y(q.p)-2,u,z,muted,1)
     s+=label(u+dir*3,z+4,atlasName(r.source,q.i,L),145,left?'end':'start',12.6,ink,500)
   })
   return s+a.fg
 },494)
 const b=panel(L('相关系数分布','Correlation distribution'),374,metric,L('以同样的配对组织数门槛和相关方法计算所有可用条目，展示相关系数直方图。','Histogram across eligible entries with the same paired-tissue requirement and correlation measure.'),w=>{
   const vals=Array(30).fill(0)
   r.family.forEach(q=>vals[Math.min(29,Math.floor((q[v.metric]+1)*15))]++)
   const a=axes({L:75,R:w-20,T:69,B:315,x:axisRange([],{fixed:[-1,1],ticks:[-1,-.5,0,.5,1]}),y:axisRange(vals,{count:4,zero:true}),grid:true,xname:metric,yname:iso?L('转录本数','Transcripts'):L('基因数','Genes')})
   let s=topRule(w)+a.bg+glyph(a.L,54,'n = '+count(r.family.length),13.2,'start',ink,550)+end(a.R,54,L('配对组织 ≥ ','Paired tissues ≥ ')+r.min,12.4,muted)
   vals.forEach((n,i)=>{
    const p=-1+i/15,x=a.X(p)
    if(n)s+=tip(fmt(p,2)+' · '+n,box(x,a.Y(n),a.X(p+1/15)-x-.7,a.B-a.Y(n),mix(C[0],white,.37)))
   })
   if(r.rho!=null){
     const u=a.X(r.rho)
     s+=dashed(u,a.T,u,a.B,C[1])+label(u+(r.rho>0?-5:5),a.T+12,name,135,r.rho>0?'end':'start',13,C[1],650)
   }
   return s+a.fg
 },494)
 const c=panel(L('各组织的相对分布','Relative tissue profiles'),282,'z   ·   '+shorten(name,142),L('两种测量各自在可用组织中做 z 标准化。色标截于正负 2，灰色表示缺失或不可标准化。','Each assay is standardized across its available tissues. The colour scale clips at ±2. Grey indicates missing or unscalable values.'),w=>{
   let s=topRule(w),left=100,step=(w-left-17)/32
   const paint=u=>lin(C[0],'#fafbfe',C[1],u)
   s+=glyph(left,56,iso?L('异构体特异性分数','Isoform specificity score'):L('组织中位数','Tissue medians'),13.2,'start',muted)
   s+=ramp(w-226,46,182,9,paint)+end(w-234,57,'−2',12.5,muted)+mid(w-135,71,'0',12.4,muted)+glyph(w-38,57,'+2',12.5,'start',muted)
   const top=80,ht=33
   for(let j=0;j<2;j++)s+=end(left-12,top+ht*(j+.5)+5,j?'RNA':L('蛋白','Protein'),13.4,ink,600)
   for(const [i,q] of r.profile.entries()){
     const x=left+step*i,n=atlasName(r.source,q.i,L)
     for(const [j,val] of [q.zp,q.zr].entries()){
       const color=val==null?'#d8dde6':paint(Math.max(0,Math.min(1,val*.25+.5)))
       s+=tip(n+' · '+(j?'RNA':'Protein')+' z = '+fmt(val),box(x,top+j*ht,step-.88,ht-.8,color))
     }
     s+=turns(x+step*.5+3,top+ht*2+7,shorten(n,120,12.2),-90,'end',12.2,ink)
   }
   return s
 })
 const high=r.high?L('最高蛋白值见 ','The highest protein value occurs in ')+atlasName(r.source,r.high.i,L)+' ('+fmt(r.high.p,2)+').':L('无可用值。','No usable value.')
 const notes=[detail(obs,sum,limit),detail(L('符合条件的条目数为 ','Eligible entries ')+count(r.family.length)+'.',r.rankIndex>=0?L('本条目在相关系数降序列表的位置为 ','Position in descending order ')+count(r.rankIndex+1)+' / '+count(r.family.length)+'.':L('本条目未进入排序。','Not ranked.'),L('不同条目可用组织不同，位置不代表显著性。','Tissue coverage varies. Rank does not indicate significance.')),detail(high,L('颜色表示各自检测尺度内的相对位置，可与原始数值表核对。','Colours encode relative position within each assay. See the numeric tissue table.'),iso?L('单次蛋白检测及低 TPM 标记按缺失处理。','Single-replicate and low-TPM flags were treated as missing.'):L('缺失位置没有补成零。','Missing entries are not zero.'))]
 return {rows:[[a,b],[c]],notes,main:detail(obs,sum,limit),limit,caption:cap+' '+obs,summary:[[L('配对组织','Paired tissues'),r.n+' / 32'],[metric,key],[L('可比较条目','Eligible'),count(r.family.length)],[L('降序位置','Position'),r.rankIndex<0?'—':count(r.rankIndex+1)]]}
}
export function gtFigure({v,r,mode}){
 const L=labels(v),C=pigments(v)
 const which=mode==='cis'?cis:mode==='effect'||mode==='local'?effect:atlas
 const p=which({v,r},L,C)
 const part=(r.iso?r.info:r.symbol)
 const name=(r.local?'ResearchLab':'eGTEx')+' · '+title(r.kind,L)+' · '+part
 const refs=which===atlas?[studyRefs[0],studyRefs[5]]:studyRefs.slice(0,5)
 const sim=!!(r.local&&r.focus.source.sim)
 const f=plate({v,title:name,sim,caption:p.caption,rows:p.rows,refs,subtitle:which===atlas?'Jiang et al.  ·  Cell 2020    /    '+(r.iso?'S5 B–C':'S1 H, S2 B, S3 A'):r.local?L('输入矩阵 · 完整样本估计','Normalized input · complete cases'):'eGTEx    /    Fang 20250215   ·   '+(mode==='cis'?L('名义最小值 · 分箱展示','Nominal minima · binned') :L('公开变量分析 · 缺少精确年龄和缺血时间','Public covariates · exact age and ischemic time unavailable'))})
 f.summary=p.summary
 f.colors=C
 return attachNotes(f,v,p.main,p.notes,sim)
}


