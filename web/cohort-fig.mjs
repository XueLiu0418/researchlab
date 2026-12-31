import {labels,plate,colors,short,box,seg,ink,muted,glyph,mid,end,trace,tip,light,mark,mix,fmt,white,seq} from './clinical-art.mjs?v=fcb0b43d787f82'
import {attachNotes} from './analysis-plate.mjs?v=fcb0b43d787f82'
import {unique,avg,absent} from './cohort-data.mjs?v=fcb0b43d787f82'
export const baselineRefs=[['CONSORT 2025','https://www.bmj.com/content/389/bmj-2024-081124'],['STROBE · 14','https://doi.org/10.1371/journal.pmed.0040296'],['gtsummary','https://www.danieldsjoberg.com/gtsummary/reference/tbl_summary.html'],['cobalt','https://ngreifer.github.io/cobalt/articles/faq.html'],['MLHC · modality missingness','https://proceedings.mlr.press/v219/lee23a.html']]
export const miRefs=[['Maelstrom · IJE','https://pmc.ncbi.nlm.nih.gov/articles/PMC5407152/'],['OHDSI DQD','https://ohdsi.github.io/DataQualityDashboard/articles/CheckTypeDescriptions.html'],['TARMOS','https://pmc.ncbi.nlm.nih.gov/articles/PMC8168830/'],['MICE · PMM','https://amices.org/mice/reference/mice.impute.pmm.html'],['Random forest MI · AJE','https://pubmed.ncbi.nlm.nih.gov/24589914/'],['miceforest','https://github.com/AnotherSamWilson/miceforest'],['Rubin · pooling','https://amices.org/mice/reference/pool.scalar.html'],['Clinical prediction · BMJ','https://www.bmj.com/content/386/bmj-2023-078276']]
const fixed=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'—'
const lab=(s,n)=>short(String(s),n)
const note=(read,conclusion,limit)=>({read,conclusion,limit})
const simple=(args,v,N,parts)=>attachNotes(plate({...args,v}),v,N,parts,args.sim)
export function balancePlate(q,v,threshold=.1){
 const t=labels(v),cs=colors(v),weighted=q.weighted
 const order=r=>weighted?r.after:r.before
 const rows=q.balance.filter(x=>Number.isFinite(order(x))).sort((a,b)=>order(b)-order(a)),maximum=rows[0]
 if(!rows.length)return null
 const show=rows.slice(0,Math.min(36,rows.length)),h=112+show.length*26
 const high=Math.max(threshold*1.4,.25,...show.flatMap(x=>[x.before,x.after]).filter(Number.isFinite))
 const cap=Math.ceil(high*4)/4,x=v=>322+547*v/cap
 const limit=t('SMD 不衡量未测量混杂。阈值仅供复核，不能单独判定可比性。','SMD cannot quantify unmeasured confounding. A reference threshold alone does not establish comparability.')
 const n=rows.filter(x=>order(x)>threshold).length
 const read=t('最大差异为 '+maximum.label+'，|SMD| = '+fixed(order(maximum),3)+'。','The largest difference is '+maximum.label+' (|SMD| = '+fixed(order(maximum),3)+').')
 const conclusion=t('可估计的 '+rows.length+' 个特征或水平中，'+n+' 个超过参考线。',n+' of '+rows.length+' estimable characteristics or levels exceed the reference.')
 const caption=t('按绝对标准化差异降序显示 '+show.length+' 项。多组取两两比较的最大值。虚线为 '+threshold+'。','The largest '+show.length+' absolute standardised differences. Multi-group comparisons use the maximum across pairs. The dashed line marks '+threshold+'.')
 const part={name:t('基线特征平衡','Covariate balance'),note:q.group+'   ·   N = '+q.n,h,caption,draw:w=>{
  let s=glyph(6,51,t('变量或水平','Characteristic or level'),13,'start',muted)
  const bottom=h-47
  for(let i=0;i<=5;i++){
    const a=cap*i/5,b=x(a)
    s+=seg(b,65,b,bottom,light,.8)+mid(b,bottom+18,fixed(a),12,muted)
  }
  s+=seg(x(threshold),62,x(threshold),bottom,cs[1],1.2,'5 4')
  s+=mid((x(0)+x(cap))/2,h-6,t('绝对标准化差异','Absolute standardised difference'),14,ink)
  for(const [i,a] of (weighted?[[0,t('加权前','Unweighted')],[1,t('加权后','Weighted')]]:[[1,t('绝对差异','Absolute difference')]])){
   const z=330+i*185
   s+=mark(z,47,i?cs[0]:muted,i?0:1,5,white,1)+glyph(z+13,51,a,13)
  }
  s+=end(1006,51,weighted?t('前  /  后','Pre  /  Post'):'|SMD|',13,muted)
  for(const [i,r] of show.entries()){
   const y=78+i*26,a=r.before,b=r.after
   let row=glyph(6,y+5,lab(r.label,35),13.7)
   if(weighted&&Number.isFinite(a))row+=seg(x(a),y,x(b),y,'#8b9bb1',1.6)+mark(x(a),y,muted,1,5)
   row+=mark(x(order(r)),y,cs[0],0,5.6)+end(1006,y+5,weighted?fixed(a,3)+'  /  '+fixed(b,3):fixed(a,3),13.2)
   s+=tip(r.label+'   '+(r.postContrast||r.contrast),row)
  }
  return s
 }}
 const a=note(read,conclusion,limit)
 return simple({title:t('基线平衡图','Covariate balance plot'),subtitle:weighted?t('按加权后差异排序，前后采用相同的未加权标准差。','Ordered by weighted difference. Both use the same unweighted standard deviation.'):'N = '+q.n,rows:[[part]],caption,refs:baselineRefs,sim:q.source==='multi3'},v,a,[a])
}
export function qualityPlate(d,v,offset=0,fieldStart=0){
 const t=labels(v),cs=colors(v),sites=d.flow.slice(offset,offset+7),fields=d.plan.fields.filter(f=>f.enabled).slice(fieldStart,fieldStart+30)
 const W=770/sites.length,H=fields.length*26+146
 const note1=t('冷色深浅表示零星缺失率。右侧短条标出隔离项占比，斜线表示整列没有有效值。','Blue intensity encodes item missingness. The warm strip shows the protected share. A slash marks no valid observations.')
 const limit=t('跨中心差异可能来自采集流程或定义。缺失图不能判定缺失机制。','Differences can reflect collection and definition. This plot cannot identify the missingness mechanism.')
 const n=note(t(d.rows.length+' 条记录中有 '+d.eligible+' 个零星缺失单元格。',d.eligible+' item-level gaps in '+d.rows.length+' records.'),t('另有 '+d.protected+' 个单元格被隔离，保留为空。',d.protected+' other cells are protected from imputation.'),limit)
 const part={name:t('分中心缺失与可用性','Missingness and availability by site'),note:'N = '+d.rows.length,h:H,caption:note1,draw:w=>{
  let s=''
  sites.forEach((a,j)=>{
   const x=230+W*(j+.5)
   s+=mid(x,51,lab(a.site,Math.floor(W/8)),13,ink,600)+mid(x,69,'n = '+a.kept,12,muted)
  })
  fields.forEach((f,i)=>{
   const y=79+26*i
   s+=glyph(5,y+16,lab(f.key,24),13.7)
   sites.forEach((a,j)=>{
    const x=230+j*W,q=d.qc.find(q=>q.site===a.site.trim()&&q.key===f.key),r=q.missing/q.n,z=q.protected/q.n
    const color=mix('#f3f6fc',cs[0],r)
    let inside=box(x,y,W-4,23,color)
    if(q.observed===0)inside+=seg(x,y+22,x+W-5,y+1,'#b2bbca',1)
    if(z)inside+=box(x,y+20,(W-4)*z,3,cs[1])
    inside+=mid(x+W/2-2,y+15,q.observed===0?'—':(r*100).toFixed(1)+'%',12.5,r>.58?white:ink)
    s+=tip(a.site+' · '+f.key+'   '+q.missing+' / '+q.n+'   '+q.protected+' '+t('隔离','protected'),inside)
   })
  })
  const y=H-32
  s+=glyph(6,y+4,t('零星缺失','Item missing'),13)
  for(let j=0;j<6;j++)s+=box(138+j*46,y-7,46,12,mix('#f3f6fc',cs[0],j/5))
  s+=glyph(138,y+22,'0%',12)+end(414,y+22,'100%',12)+seg(463,y,501,y,cs[1],3)+glyph(511,y+5,t('隔离比例','Protected share'),13)+glyph(738,y+4,t('—   无有效观测','—   No valid observations'),13)
  return s
 }}
 return simple({title:t('队列质量检查','Cohort quality checks'),rows:[[part]],sim:d.source==='multi3',caption:note1,refs:miRefs},v,n,[n])
}
export function chainPlate(d,r,target,v){
 const t=labels(v),cs=colors(v),q=r.summary[target]||r.summary[0],k=q.key,site=q.site
 const traceRows=r.trace.filter(a=>a.key===k&&a.center===site),cat=d.fields.find(f=>f.key===k).kind==='category'
 const T=r.options.iterations,M=r.sets.length,series=traceRows.map(a=>a.mean)
 const lo=cat?0:Math.min(...series),hi=cat?1:Math.max(...series),pad=cat?0:Math.max((hi-lo)*.1,Math.abs(hi)*.001,.01)
 const Y=a=>231-163*(a-lo+pad)/(hi-lo+2*pad),X=i=>T>1?77+394*(i-1)/(T-1):269
 const caption=t('每条线是一份插补数据的迭代轨迹。分类变量跟踪所示水平比例。','Each line is one chain. For categorical variables, the proportion of the indicated level is tracked.')
 const msg=note(r.diagnostic?t('遮蔽验证，'+q.metric+' = '+fixed(q.score,3)+'。','Masking validation, '+q.metric+' = '+fixed(q.score,3)+'.'):t('在 '+q.filled+' 个合格缺失中，'+q.changed+' 个位置的抽样结果随链变化。',q.changed+' cells varied across chains for '+q.filled+' eligible gaps.'),t('观察与插补结果应结合变量范围和组间结构检查。','Check observed and imputed summaries against measurement ranges and study structure.'),t('轨迹不能证明收敛。遮蔽试验只评估人为移除的已知值。','Trace lines do not establish convergence. Masking only assesses artificially hidden observations.'))
 const left={w:494,h:299,name:t('插补链轨迹','Imputation traces'),note:'m = '+M,caption,draw:w=>{
  let s=glyph(7,47,lab(k+(cat?' = '+q.level:'')+(site?' · '+site:''),53),13)
  for(let j=0;j<=4;j++){
   const value=lo-pad+(hi-lo+2*pad)*j/4,y=Y(value)
   s+=end(68,y+4,fmt(value,2),12,muted)+seg(77,y,474,y,light,1)
  }
  for(const m of seq(M)){
   const a=traceRows.filter(a=>a.m===m+1)
   s+=tip('m = '+(m+1),trace(a.map(a=>[X(a.iter),Y(a.mean)]),cs[m%cs.length],1.4,['','6 3','2 2','9 3 2 3'][Math.floor(m/3)%4],'none',.76)+a.map(a=>mark(X(a.iter),Y(a.mean),cs[m%cs.length],m%3,2.8,white,.6)).join(''))
  }
  for(let z=1;z<=T;z++)if(z===1||z===T||z%Math.ceil(T/8)===0)s+=mid(X(z),251,z,12,muted)
  return s+mid(271,277,t('迭代轮次','Iteration'),13)
 }}
 const right={w:494,h:299,name:t('观测与插补分布','Observed and imputed distributions'),note:q.method,caption:t('按各自观测数归一化。','Frequencies are normalised separately.'),draw:w=>{
  const keep=i=>!site||d.rows[i].center===site
  const vals=d.rows.flatMap((a,i)=>keep(i)&&a.center!==r.options.holdout&&!absent(a[k])?[a[k]]:[])
  const miss=d.rows.flatMap((a,i)=>keep(i)&&d.why[i][k]==='missing'&&!absent(r.sets[0][i][k])?[i]:[])
  const draws=r.sets.flatMap(set=>miss.map(i=>set[i][k]))
  if(r.diagnostic)return mid(235,133,q.metric+'   '+fixed(q.score,3),22,'#1c3554',550)+mid(235,174,t('遮蔽观测值','Masked observations')+'   n = '+q.masked,14)
  const levels=cat?unique([...vals,...draws].map(String)).sort():[]
  const a=cat?0:vals.concat(draws).reduce((x,y)=>Math.min(x,y),Infinity),b=cat?1:vals.concat(draws).reduce((x,y)=>Math.max(x,y),-Infinity)
  const n=cat?levels.length:14,step=421/n
  const bins=[vals,draws].map(vs=>{
    const ar=Array(n).fill(0)
    for(const x of vs)ar[cat?levels.indexOf(String(x)):Math.min(n-1,Math.floor(n*(x-a)/Math.max(b-a,1e-10)))]++
    return ar.map(x=>x/Math.max(1,vs.length))
  })
  const top=Math.max(...bins.flat(),.01)
  let s=''
  for(let j=0;j<=4;j++){
   const y=231-j*40
   s+=seg(53,y,474,y,light,.9)+end(46,y+4,(top*j*25).toFixed(0)+'%',11.6,muted)
  }
  bins.forEach((row,j)=>{
   s+=box(55+j*187,36,14,11,cs[j])+glyph(75+j*187,46,j?t('插补','Imputed'):t('观测','Observed'),13)
   row.forEach((f,i)=>{const y=231-160*f/top;s+=tip((cat?levels[i]:'')+' '+(100*f).toFixed(1)+'%',box(53+(i+.09+j*.42)*step,y,step*.39,231-y,cs[j]))})
  })
  if(cat)levels.forEach((v,i)=>{if(i%Math.ceil(n/9)===0)s+=mid(53+step*(i+.5),250,lab(v,6),12)})
  else for(let i=0;i<=4;i++)s+=mid(53+421*i/4,250,fmt(a+(b-a)*i/4,2),12,muted)
  return s+mid(260,278,lab(k,42),13)
 }}
 return simple({title:t('多重插补诊断','Multiple imputation diagnostics'),rows:[[left,right]],caption,refs:miRefs,sim:d.source==='multi3'},v,msg,[msg,msg])
}
