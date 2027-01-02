import {t,sha,parseCSV,csv} from './labkit.mjs?v=e0e05098b7eaa4'
import {jStat} from './vendor/research.mjs'
import {openTable} from './sheet-in.mjs?v=e0e05098b7eaa4'

export const requireOk=(v,a,b)=>{if(!v)throw Error(t(a,b))}
export const now=()=>new Date().toISOString()
export const text=(v,max=3500)=>String(v??'').trim().slice(0,max)
export const rid=()=>crypto.randomUUID().slice(0,8)
export const build=()=>new URL(import.meta.url).searchParams.get('v')||'local'
export const fieldNames='title question population exposure comparator outcome horizon eligibility ethics protocol methods limitations sensitivity author decision dataNote quality source version license split estimand conflict reviewer language'.split(' ')
export const stageLabels=()=>[
 ['question',t('研究问题','Question')],['evidence',t('文献证据','Evidence')],['sources',t('数据接入','Data')],['quality',t('质量控制','Quality checks')],['analysis',t('分析与运行','Analyses')],['results',t('解释与冻结','Interpretation')],['writing',t('写作核对','Writing')],['archive',t('项目交付','Archive')]
]
export function newProject(){
 return {type:'ResearchLab-Project',version:1,id:rid(),created:now(),build:build(),stage:0,seq:0,form:{...Object.fromEntries(fieldNames.map(k=>[k,''])),kind:'auto',mode:'express'},sources:[],assets:[],runs:[],effects:[],qc:null,choice:{x:'',group:'',test:'',ref:'',unit:'',level:'95',confirm:false},log:[],snapshots:[],drafts:{},feedback:''}
}
export function event(s,key,info=''){
 s.log.push({at:now(),event:key,detail:text(info,480),stage:stageLabels()[s.stage][0],build:build()})
}
export const id=(s,prefix)=>prefix+(++s.seq)
const flow=(name,rx,data,model,plot,method,review)=>({name,rx,data,model,plot,method,review})
export function disciplines(){
 return {
  survival:flow(t('生存与随访','Time to event'),/生存|随访|删失|死亡时间|cox\b|survival|follow.up|time.to.event/i,'harmonize','open/survival','baseline',t('先定时间原点与删失规则。报告风险集、事件数和固定时点生存率，评估比例风险假设。','Define time zero and censoring. Report risk sets, events and survival at fixed horizons. Check proportional hazards.'),'strobe'),
  causal:flow(t('因果研究','Causal study'),/因果|目标试验|干预效果|异质性效应|causal|target trial|treatment effect/i,'harmonize','trial','forest',t('对齐入组、分配和随访起点。明确目标效应，检查混杂、重叠性与权重。','Align eligibility, assignment and time zero. Specify the estimand and assess confounding, overlap and weights.'),'target'),
  repeated:flow(t('纵向与分型','Longitudinal study'),/纵向|潜轨迹|重复测量|gbtm|clpm|longitudinal|trajectory|repeated measures/i,'fabric','trajectory','growth',t('按受试者和波次排序，保留缺访原因，核查个体内相关与分组稳定性。','Order waves within people, track attrition and check within-person correlation and stability.'),'strobe'),
  prediction:flow(t('临床预测','Prediction'),/预测|校准|列线图|风险分层|机器学习|predict|calibrat|nomogram|AUROC|machine learning/i,'harmonize','clinic','models',t('先固定预测时点与结局。按患者或中心划分，仅在训练折拟合预处理。独立评价区分度、校准与临床效用。','Define the index date and outcome. Split by patient or site. Fit preprocessing within training folds and assess discrimination, calibration and utility.'),'tripod'),
  spatial:flow(t('单细胞与空间','Single-cell and spatial'),/单细胞|空间转录|single.cell|spatial transcript/i,'genes','spatial','biofig',t('注明供体、批次和坐标系，避免把细胞当作独立生物学重复。','Record donors, batches and coordinates. Cells are not independent biological replicates.'),'fair'),
  rna:flow(t('表达谱研究','Expression study'),/GSE\d+|转录|表达矩阵|基因表达|测序|rnaseq|RNA.seq|GEO\b|transcript|expression|sequencing/i,'geo','rnaseq','biofig',t('核对样本顺序、计数尺度、批次和配对，预设对比方向与多重检验校正。','Check sample order, scale, batches and pairing. Prespecify contrasts and multiplicity control.'),'fair'),
  imaging:flow(t('影像与病理','Imaging and pathology'),/影像|超声|分割|病理|radiomic|segmentation|imaging|patholog/i,'segscale','radiomics','pathomics',t('按患者划分，核查参考标注、像素间距、预处理和跨设备稳健性。','Split by patient. Check reference annotations, spacing, preprocessing and scanner robustness.'),'fair'),
  review:flow(t('系统综述','Systematic review'),/系统综述|文献筛选|荟萃|meta.analysis|meta\s*分析|systematic review/i,'evidence','review','meta',t('记录检索时间、去重与分歧裁决。先评估合并适用性，再汇总效应与异质性。','Track searches, deduplication and adjudication. Assess suitability before pooling effects and heterogeneity.'),'prisma'),
  population:flow(t('疾病负担','Disease burden'),/GBD|疾病负担|伤残|DALY|burden of disease/i,'gbd','gbdpub','burden',t('对齐年龄、地区和口径。保留不确定性区间，区分率、人数和年龄标化率。','Align age, location and definitions. Distinguish rates, counts and standardised estimates.'),'gather'),
  bench:flow(t('实验数据','Bench research'),/蛋白|凝胶|条带|Western blot|gel image|densitometry/i,'gel','blots','cellfig',t('保留原图、标记、对照和批次。区分技术重复与独立样本，按生物学单位分析。','Retain originals, markers, controls and batches. Distinguish technical and biological replicates.'),'fair'),
  cohort:flow(t('队列与统计','Cohorts and statistics'),/./,'harmonize','open/stats','baseline',t('明确比较方向、分析单位和缺失规则。报告效应估计及区间，区分关联和因果。','Define contrast direction, analysis units and missingness rules. Report estimates and intervals. Distinguish association from causation.'),'strobe')
 }
}
export function chooseFlow(form){
 const options=disciplines()
 const k=Object.hasOwn(options,form.kind)?form.kind:Object.keys(options).find(k=>options[k].rx.test(form.question+' '+form.title))||'cohort'
 return {key:k,...options[k]}
}
export function parsePrompt(s){
 const labs={p:'population',population:'population','人群':'population','样本':'population','对象':'population',exposure:'exposure',intervention:'exposure',e:'exposure',i:'exposure','干预':'exposure','暴露':'exposure',c:'comparator','对照':'comparator',comparator:'comparator',o:'outcome',outcome:'outcome','结局':'outcome','终点':'outcome',time:'horizon',t:'horizon','时间窗':'horizon'}
 let count=0
 for(const part of s.form.question.split(/[；;\n|]/)){
   const a=part.trim().match(/^([^:=：]+)[:=：](.+)$/)
   if(!a)continue
   const k=labs[a[1].trim().toLowerCase()]
   if(typeof k==='string'&&!s.form[k]){s.form[k]=text(a[2]);count++}
 }
 event(s,'question:parse',chooseFlow(s.form).key+' · '+count)
 return count
}
export const emptySource=()=>({title:'',identifier:'',locator:'',grade:'',summary:'',relation:'context',kind:'article',version:'',reviewer:'',verified:false,topic:''})
export function sourceFrom(s,entry={}){
 const ref={...emptySource(),id:id(s,'E')}
 for(const k of ['title','summary','kind','grade','version','locator','topic'])if(entry[k])ref[k]=text(entry[k])
 ref.identifier=text(entry.identifier||entry.doi||entry.url||(entry.pmid?'PMID '+entry.pmid:''))
 if(!['article','guide','data','review','method','other'].includes(ref.kind))ref.kind='article'
 if(s.sources.some(x=>ref.identifier&&x.identifier===ref.identifier&&x.locator===ref.locator))return null
 s.sources.push(ref)
 return ref
}
export const hasLocator=e=>[e.title,e.identifier,e.locator,e.grade,e.summary,e.reviewer].every(k=>text(k))&&!/^PMID\s*\d+$/i.test(e.locator)
export const verified=e=>e?.verified===true&&hasLocator(e)
export function conflicts(s){
 const topics=new Map()
 for(let e of s.sources){
  if(e.relation==='context')continue
  const k=e.topic.trim().toLowerCase()||'—'
  if(!topics.has(k))topics.set(k,[])
  topics.get(k).push(e)
 }
 return [...topics].filter(([_,rows])=>['support','oppose'].every(role=>rows.some(e=>e.relation===role)))
}
const missing=v=>/^(?:|na|n\/a|null|nan|\.)$/i.test(String(v??'').trim())
const finite=v=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(String(v??'').trim())&&Number.isFinite(+v)
const pct=(arr,x)=>{const v=(arr.length-1)*x,i=Math.floor(v);return arr[i]+(arr[i+1]-arr[i]||0)*(v-i)}
export async function readData(file,sheet){
 const src=await openTable(file,sheet)
 const a=parseCSV(src.text)
 const fields=Object.keys(a[0]||{})
 requireOk(a.length&&fields.length&&fields.every(k=>k.trim())&&!fields.some(k=>['constructor','__proto__','prototype'].includes(k)),'请提供含有效表头的数据。','Use a file with valid, unique headers.')
 requireOk(fields.length<=600&&a.length*fields.length<=1500000,'字段超过 600 列或数据超过 150 万格，请分表或进入专用分析模块。','Use at most 600 columns and 1.5 million cells or open a specialised analysis module.')
 return {data:a,fields,formula:src.formula||0,sheet:src.sheet||'',sheets:src.sheets||[]}
}
export function profile(src,ref){
 const rows=src.data,seen=new Set()
 let duplicates=0
 for(const q of rows){const k=JSON.stringify(Object.values(q));if(seen.has(k))duplicates++;seen.add(k)}
 const fields=src.fields.map(key=>{
   const vals=rows.map(x=>x[key]).filter(x=>!missing(x)),n=vals.length
   const unique=new Set(vals).size
   const numeric=!!n&&vals.every(finite)
   let extreme=0
   if(numeric&&n>=4){
      const sorted=vals.map(Number).sort((a,b)=>a-b)
      const a=pct(sorted,.25),b=pct(sorted,.75),w=(b-a)*1.5
      if(w>0)extreme=sorted.filter(x=>x<a-w||x>b+w).length
   }
   const late=/随访|结局|死亡|术后|出院|终点|outcome|death|event|postop|follow.?up|discharge/i.test(key)
   const identifier=/(^|_)(?:id|pid|subject|person|patient|participant)(_|$)|编号|标识|病历号/i.test(key)&&unique>rows.length*.7
   return {key,type:numeric?'numeric':'other',n,unique,missing:rows.length-n,extreme,role:identifier?'id':'unused',unit:'',code:'',time:'unknown',risk:late}
 })
 return {ref,n:rows.length,fields,duplicates,sheet:src.sheet,formula:src.formula}
}
export function issues(qc){
 const list=[]
 if(!qc)return list
 if(qc.duplicates)list.push(t('存在完全重复行，核实记录单位。','Exact duplicates detected. Verify observational units.'))
 if(qc.formula)list.push(t('Excel 公式使用缓存值，需确认已重算。','Confirm Excel formula caches were recalculated.'))
 for(const a of qc.fields){
  if(a.role==='id'&&(a.missing||a.unique!==qc.n))list.push(a.key+' · '+t('编号并非逐行唯一完整。','Keys are missing or repeated.'))
  if(a.role==='predictor'&&(a.time!=='before'||a.risk))list.push(a.key+' · '+t('核实能否在预测前获取。','Verify predictor timing.'))
  if(a.role!=='unused'&&!a.n)list.push(a.key+' · '+t('无有效值。','No observed values.'))
 }
 return list
}
export function levels(src,k){
 return [...new Set((src?.data||[]).map(d=>d[k]).filter(v=>!missing(v)))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
}

const measure=a=>{
 requireOk(a.length>1,'每个选定组需要至少两条有效观察。','Each group needs at least two observations.')
 const mean=a.reduce((n,x,i)=>n+(x-n)/(i+1),0)
 const variance=a.reduce((s,v)=>s+(v-mean)**2,0)/(a.length-1)
 return {n:a.length,mean,sd:Math.sqrt(variance)}
}
export function welch(src,settings){
 const {group,x,ref,test}=settings
 requireOk(src?.data?.length&&group&&x&&group!==x&&src.fields.includes(group)&&src.fields.includes(x)&&test&&ref&&test!==ref,'请指定测量值和不同的比较组、参考组。','Specify a measure and two distinct groups.')
 const level=+settings.level
 requireOk([90,95,99].includes(level),'请指定区间水平。','Select a confidence level.')
 const a=[],b=[],drops={missingGroup:0,otherGroup:0,missingMeasure:0}
 for(const r of src.data){
   const g=r[group]
   if(missing(g))drops.missingGroup++
   else if(g!==test&&g!==ref)drops.otherGroup++
   else if(missing(r[x]))drops.missingMeasure++
   else {
      requireOk(finite(r[x]),'测量列存在非数值记录，请先统一编码。','Non-numeric observation found. Reconcile codes first.')
      ;(g===test?a:b).push(+r[x])
   }
 }
 const A=measure(a),B=measure(b),v=A.sd**2/A.n,w=B.sd**2/B.n
 const se=Math.sqrt(v+w),df=(v+w)**2/(v*v/(A.n-1)+w*w/(B.n-1))
 requireOk(se>0&&Number.isFinite(df)&&df>0,'组内没有可估计的变异。','Within-group variability cannot be estimated.')
 const estimate=A.mean-B.mean,statistic=estimate/se,cut=jStat.studentt.inv(.5+level/200,df)
 const p=Math.max(0,Math.min(1,2*jStat.studentt.cdf(-Math.abs(statistic),df))),lo=estimate-cut*se,hi=estimate+cut*se
 requireOk([statistic,estimate,p,lo,hi].every(Number.isFinite),'无法获得有限估计，检查数据尺度。','Non-finite estimate. Check numeric scales.')
 return {A,B,estimate,se,statistic,df,p,lo,hi,level,used:A.n+B.n,rows:src.data.length,drops}
}
const precision=v=>Number(v.toPrecision(7)).toString()
const outcomeLabel=(x)=>x==='年龄'?'Age':x==='心脏病'?'Heart disease':x
const displayVariable=(x,known)=>known?t(x,outcomeLabel(x)):x
export const partValue=n=>Number(n.toPrecision(6)).toString()
export function effect(s,opts={}){
 return {id:id(s,'R'),run:'',metric:'',kind:'value',n:'',estimate:'',unit:'',level:'95',lo:'',hi:'',p:'',pLabel:'P',figure:'',evidence:'',...opts}
}
export const sourceEntry=(s,k)=>s.assets.find(v=>v.id===k)
export function analysisRun(s,data){
 const r={id:id(s,'A'),at:now(),build:build(),origin:'external',title:'',source:'',ref:'',methods:'',parameters:{},limits:'',...data}
 s.runs.push(r)
 event(s,'analysis:add',r.id+' · '+r.origin)
 return r
}
export function runComparison(s,src){
 const started=performance.now(),spec={...s.choice}
 const input=sourceEntry(s,s.qc?.ref)
 requireOk(spec.confirm&&input,'请核实两组独立性和测量尺度。','Confirm independence and measurement scale.')
 requireOk(s.qc.fields.filter(q=>q.role==='id').every(q=>q.n===s.qc.n&&q.unique===s.qc.n),'标为编号的字段存在缺失或重复。核对独立分析单位后再比较。','Identifier fields have missing or repeated values. Review the unit of analysis.')
 const result=welch(src,spec)
 const {estimate,used,level,p,lo,hi}=result
 const baseDemo=input.sha==='e75c041ef402baef95c51532b252f0f25ce1a3bfab9b70e9c511f6b18cf194e4'
 const run=analysisRun(s,{origin:'Welch',baseDemo,ref:input.id,source:input.label+' · '+input.sha,title:displayVariable(spec.x,baseDemo)+' · '+displayVariable(spec.group,baseDemo)+' ('+spec.test+' − '+spec.ref+')',methods:t('双侧独立样本 Welch t 检验，按两组有效测量分析，未校正多重比较。','Two-sided independent Welch t test on observed values in the selected groups. No multiplicity adjustment.'),limits:t('未调整的组间差异，不能据此推断因果。','Unadjusted group contrast. No causal interpretation.'),parameters:spec,engine:'jStat · ResearchLab',result,elapsed:(performance.now()-started)/1000})
 s.effects.push(effect(s,{run:run.id,metric:run.title,kind:'difference',n:String(used),estimate:precision(estimate),unit:spec.unit,level:String(level),lo:precision(lo),hi:precision(hi),p:p===0?'<1e-300':precision(p)}))
 return run
}
export function importRun(s,input){
 const r=input.run||{}
 const info=r.trace||{}
 if(!s.form.question)s.form.question=text(r.question)
 if(!s.form.title)s.form.title=text(r.title,156)
 for(const [k,key] of Object.entries({P:'population',I:'exposure',E:'exposure',C:'comparator',O:'outcome'}))if(!s.form[key]&&info.pico?.[k])s.form[key]=text(info.pico[k])
 if(!s.form.source)s.form.source=text(r.source)
 for(let ref of info.selected||[])sourceFrom(s,ref)
 const row=analysisRun(s,{origin:r.agent||'module',title:text(r.title),source:text(r.source),ref:input.ref||'',methods:text([r.methods].flat().join('\n')),limits:text([r.warnings].flat().join('\n')),parameters:r.params||{},lineage:{run:r.key,sourceHashes:r.hashes,versions:r.versions,code:r.code,priorReview:input.priorReview?.fingerprint||'',elapsed:r.seconds},metrics:(r.metrics||[]).map(x=>({label:text(x.label,150),value:text(x.value,230),hint:text(x.hint,200)}))})
 if(!s.form.methods)s.form.methods=row.methods
 if(!s.form.limitations)s.form.limitations=row.limits
 let n=0
 for(const m of row.metrics.slice(0,24)){
   if(finite(m.value)||/^[+-]?\d*\.?\d+%$/.test(m.value)){
    s.effects.push(effect(s,{run:row.id,metric:m.label,estimate:m.value.replace(/%$/,''),unit:m.value.endsWith('%')?'%':''}));n++
   }
 }
 if(!n)s.effects.push(effect(s,{run:row.id,metric:row.metrics[0]?.label||row.title}))
 return row
}
export const summaryRun=r=>[r.title,r.methods,r.source,r.limits].filter(Boolean).join('\n')
export function validateEffect(s,row){
 const problems=[],add=(cn,en)=>problems.push(t(cn,en))
 const run=s.runs.find(v=>v.id===row.run)
 if(!run||!run.source||!run.methods)add('选择有来源和方法的运行。','A run with source and method is required.')
 if(!text(row.metric)||!finite(row.estimate))add('需指标名和有限估计值。','Supply a measure and finite estimate.')
 if(row.n!==''&&(!Number.isSafeInteger(+row.n)||+row.n<=0))add('样本量需为正整数。','N must be a positive integer.')
 if(!['value','difference','ratio'].includes(row.kind)||row.kind==='ratio'&&+row.estimate<=0)add('核对指标类型与比值。','Review type and ratio.')
 if(row.lo!==''||row.hi!==''){
   if(![row.lo,row.hi,row.level].every(finite)||!(+row.level>0&&+row.level<100)||+row.lo>+row.estimate||+row.hi<+row.estimate||row.kind==='ratio'&&+row.lo<0)add('同时给出区间两端和水平，核对顺序与估计值。','Check both limits, confidence level and estimate order.')
 }
 if(row.p!==''&&!validP(row.p))add('P 值应在 0 到 1 之间，可用 <0.001。','P must be a probability. <0.001 is accepted.')
 if(row.evidence&&!s.sources.some(v=>v.id===row.evidence&&verified(v)))add('所引证据还未完成核对。','The citation has not been verified.')
 if(row.figure&&!s.assets.some(v=>v.id===row.figure&&v.role==='figure'&&v.caption.trim()&&(!v.run||v.run===row.run)))add('图号无效、缺少图注或不属于此运行。','Figure is missing, lacks a caption or belongs to a different run.')
 if(run?.origin==='Welch'){
   const v=run.result
   if(!v||row.kind!=='difference'||row.metric!==run.title||row.unit!==run.parameters.unit||+row.n!==v.used||+row.level!==v.level||row.pLabel!=='P'||row.p!==(v.p===0?'<1e-300':precision(v.p))||['lo','hi','estimate'].some(k=>row[k]!==precision(v[k])))add('与已运行的 Welch 结果不符，请按原值恢复或另建运行。','The row differs from the recorded Welch output. Restore it or create another run.')
 }
 return problems
}
function validP(p){
 const [e,sign,n]=String(p).match(/^(<|≤|>|≥|=)?\s*(.+)$/)||[]
 return !!e&&finite(n)&&+n>=0&&+n<=1&&!(sign==='<'&&+n===0)&&!(sign==='>'&&+n===1)
}
export function problems(s){
 const f=s.form,errors=[],add=(cn,en)=>errors.push(t(cn,en))
 if(!text(f.title)||!text(f.question))add('补上题目与研究问题。','Set a title and research question.')
 if(!text(f.quality))add('记录数据质量复核意见。','Record a data quality review.')
 if(!text(f.limitations))add('注明研究边界或偏倚来源。','State limitations or sources of bias.')
 if(!s.effects.length)add('尚无可追溯的结果行。','Add at least one traceable result.')
 if(s.qc&&chooseFlow(f).key==='prediction'&&s.qc.fields.some(q=>q.role==='predictor'&&q.time!=='before'))add('部分预测变量的获取时点未确认在预测前。','Some predictors are not confirmed to predate the index time.')
 for(let v of s.effects)for(let p of validateEffect(s,v))errors.push(v.id+' · '+p)
 for(let r of s.sources)if(r.verified&&!verified(r))errors.push(r.id+' · '+t('缺少题录、定位、证据等级、摘要或复核人。','Missing details, locator, grade, summary or reviewer.'))
 if(conflicts(s).length&&!text(f.conflict))add('同一主题有相反证据，请记录如何处理分歧。','Record how conflicting evidence on this topic was handled.')
 return errors
}


export const frozenBody=s=>({form:s.form,sources:s.sources,assets:s.assets,qc:s.qc,runs:s.runs,effects:s.effects})
export const latest=s=>s.snapshots.at(-1)
export const current=s=>!!latest(s)&&JSON.stringify(frozenBody(s))===JSON.stringify(latest(s).data)
export const normalizedP=p=>String(p).replace(/^\s*=\s*/,'').replace(/\s+/g,'')
export function direction(row,en){
 const ref=row.kind==='ratio'?1:row.kind==='difference'?0:null
 const tr=(a,b)=>en?b:a
 if(ref==null)return ''
 return (+row.estimate>ref?tr('点估计高于','point estimate above '):+row.estimate<ref?tr('点估计低于','point estimate below '):tr('点估计等于','point estimate equal to '))+ref
}
export function statement(row,en){
 const meta=[row.n?'n = '+row.n:'',row.lo!==''?row.level+'% CI ['+row.lo+', '+row.hi+']':'',row.p!==''?(row.pLabel||'P')+' '+(/^[<≤>≥]/.test(row.p)?'':'= ')+normalizedP(row.p):''].filter(Boolean)
 const refs=[row.figure?(en?'Fig. ':'图 ')+row.figure:'',row.evidence?'['+row.evidence+']':''].filter(Boolean)
 const unit=(row.unit?(row.unit==='%'?'':' ')+row.unit:'')
 const estimate=row.metric+(en?' was ':' 为 ')+row.estimate+unit
 const detail=meta.length?(en?' (':'（')+meta.join(en?', ':'，')+(en?')':'）'):''
 const dir=direction(row,en)
 return estimate+detail+(dir?(en?', with the ':'，')+dir:'')+(refs.length?(en?' (':'（')+refs.join(en?', ':'，')+(en?')':'）'):'')+(en?'.':'。')
}
const tagRe=/(?:Fig\.|图)\s*F\d+|\[E\d+\]/gi
const norm=s=>String(s).normalize('NFKC').replace(/[−–]/g,'-').replace(/\s+/g,' ').trim()
const digits=s=>norm(s).replace(tagRe,'').match(/[<>≥≤]?\s*[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?%?/ig)?.map(x=>x.replace(/\s/g,''))||[]
const tags=s=>norm(s).match(tagRe)||[]
const keyOf=e=>e.replace(/\s+/g,'').toLowerCase()
export function inspectLine(row,actual,en){
 const ideal=statement(row,en),findings=[]
 const add=(id,cn,us)=>findings.push({id,label:t(cn,us)})
 if(norm(ideal)===norm(actual))return {pass:true,ideal,findings}
 if(digits(ideal).join('|')!==digits(actual).join('|'))add('number','数字、符号或区间与冻结行不一致','Value, sign or interval differs from the frozen row')
 if(direction(row,en)&&!norm(actual).includes(norm(direction(row,en)))||/并非|不是|不高于|不低于|未见|not\s+(?:above|below|equal)|no\s+difference/i.test(norm(actual)))add('direction','方向或否定词需复核','Check direction or negation')
 if(row.unit&&(!norm(actual).includes(norm(row.estimate+(row.unit==='%'?'':' ')+row.unit))||!norm(actual).split(norm(row.estimate+(row.unit==='%'?'':' ')+row.unit)).slice(1).some(str=>/^(?:\s*[(,，。.])/u.test(str))))add('unit','单位可能缺失或被修改','Unit may be missing or changed')
 const only=(s,r)=>tags(s).map(keyOf).filter(x=>r.test(x)).join()
 if(only(ideal,/^\[/)!==only(actual,/^\[/))add('evidence','引文编号与绑定记录不一致','Citation and source differ')
 if(only(ideal,/^(fig|图)/)!==only(actual,/^(fig|图)/))add('figure','图号与所选图件不一致','Figure identifier differs from linked figure')
 if(!norm(actual).includes(norm(row.metric)))add('metric','核对统计量、对比名称及顺序','Check measure and contrast order')
 if(!findings.length)add('wording','文字已调整，需人工核对语义','Wording changed. Review meaning manually.')
 return {pass:false,ideal,findings}
}
export async function freeze(s,who,note){
 const problemsNow=problems(s)
 requireOk(!problemsNow.length,problemsNow.join(' / '),problemsNow.join(' / '))
 requireOk(text(who)&&text(note),'请记录复核人代号与复核意见。','Enter reviewer code and review note.')
 requireOk(!current(s),'本版本已冻结。','This version has been frozen.')
 const v={version:s.snapshots.length+1,at:now(),reviewer:text(who,110),note:text(note,840),build:build(),previous:latest(s)?.digest||'',data:structuredClone(frozenBody(s))}
 v.digest=await sha(JSON.stringify(v))
 s.snapshots.push(v)
 event(s,'result:freeze',v.digest)
 return v
}
export function draftItems(s,en){
 if(!current(s))return []
 const snap=latest(s)
 return snap.data.effects.map(row=>{
    const key=snap.digest+'-'+(en?'en':'zh')+'-'+row.id
    const val=s.drafts[key]||{content:statement(row,en)}
    const status=inspectLine(row,val.content,en)
    const manual=!!(val.signed&&val.review?.trim()&&status.findings.length===1&&status.findings[0].id==='wording')
    return {key,row,content:val.content,manual,review:val.review||'',signed:val.signed||'',...status,ok:manual||status.pass}
 })
}
export const ready=(s,en)=>current(s)&&draftItems(s,en).every(x=>x.ok)
export function projectInfo(s,en,design=false){
 const f=s.form
 const use=ready(s,en)&&!design
 const ordered=use?draftItems(s,en):[]
 const used=new Set(ordered.map(a=>a.row.run))
 const methods=[f.methods,...s.runs.filter(v=>used.has(v.id)).map(v=>v.methods)].filter(Boolean)
 const take=r=>[r.title,r.identifier,r.locator,r.grade].filter(Boolean).join(' · ')
 return {title:f.title,question:f.question,background:[f.population,f.eligibility,f.horizon].filter(Boolean).join(' · '),methods:[...new Set(methods)].join('\n')||chooseFlow(f).method,results:ordered.map(a=>a.content).join('\n'),takeaway:'',limits:f.limitations,sources:(use?s.sources.filter(r=>verified(r)&&ordered.some(item=>item.row.evidence===r.id)):s.sources.filter(verified)).map(r=>'['+r.id+'] '+take(r)).join('\n')}
}
export const qualityGate=s=>!!(s.form.quality.trim()&&(s.qc||s.runs.length||s.form.dataNote.trim()||s.assets.length))
export function progress(s,en){
 return [!!(s.form.title&&s.form.question),s.sources.some(verified)&&(!conflicts(s).length||!!s.form.conflict),!!(s.assets.length||s.form.source||s.runs.some(v=>v.source)),qualityGate(s),!!s.runs.length,current(s),ready(s,en),s.log.some(q=>q.event==='archive:save'&&q.detail===latest(s)?.digest)&&current(s)]
}
export async function demoData(){
 const r=await fetch(new URL('./samples/clinical-reference.csv',import.meta.url))
 requireOk(r.ok,'无法获取公开示例。','Cannot fetch the public example.')
 const file=new File([await r.arrayBuffer()],'UCI-Cleveland.csv',{type:'text/csv'})
 return file
}
export function demoPlan(s){
 Object.assign(s.form,{title:t('Cleveland 队列中的年龄差异','Age contrasts in the Cleveland cohort'),question:t('在 Cleveland 子集中，两种心脏病标签对应的平均年龄相差多少？','How does mean age differ by heart disease label in the Cleveland subset?'),population:t('UCI Heart Disease 数据中的 Cleveland 记录','Cleveland records in UCI Heart Disease'),exposure:t('标签 1','Label 1'),comparator:t('标签 0','Label 0'),outcome:t('记录年龄，单位为岁','Recorded age in years'),eligibility:t('分组与年龄均有记录的行','Recorded age and group'),horizon:t('横断面记录','Cross-sectional record'),estimand:t('平均年龄差，标签 1 减标签 0','Mean age difference, label 1 minus label 0'),kind:'cohort',source:'UCI Heart Disease · Cleveland · https://doi.org/10.24432/C52P4X',license:'UCI · CC BY 4.0',version:t('ResearchLab 节选，含中文列名和二分类标签','ResearchLab subset with translated columns and a binary label'),methods:t('以记录为分析单位，比较两组的平均年龄。','Compare observed mean ages, using records as the unit of analysis.'),limitations:t('该公开数据示例只描述分组差异。无独立患者标识，无法排除同一人的重复记录，不能推断病因或用于诊疗。','This descriptive example lacks independent patient identifiers. Repeated individuals cannot be ruled out. No causal or clinical inference.'),dataNote:t('教学演示。请复核组别和缺失处理，再自行确认是否运行。','Teaching example. Review group labels and missingness before running.')})
 const src=sourceFrom(s,{title:'UCI · Heart Disease',identifier:'10.24432/C52P4X',locator:'Dataset Information · Cleveland / num',kind:'data',grade:t('公共数据库，描述性','Public dataset, descriptive'),summary:t('Cleveland 记录。原始 num 为 0 或正值，这里按二分类表示。','The Cleveland subset uses a binary recoding of num, zero versus positive.')})
 sourceFrom(s,{title:'NIST · Two-Sample t-Test',identifier:'https://www.itl.nist.gov/div898/handbook/eda/section3/eda353.htm',locator:'1.3.5.3 · Test statistic',kind:'method',summary:t('使用 Welch–Satterthwaite 自由度。','Welch–Satterthwaite degrees of freedom.')})
 return src
}


import {svgFrame as frame,svgText as T,svgLine as L,palette} from './labkit.mjs?v=e0e05098b7eaa4'
const thin=(v,m=15)=>Array.from(String(v)).length>m?Array.from(String(v)).slice(0,m-1).join('')+'…':String(v)
const short=x=>Number(Number(x).toPrecision(4)).toString()
export function estimatePlate(run){
 const {A,B,level,lo,estimate,hi}=run.result,q=run.parameters,[a,b,c]=palette()
 function interval(g,label,color){
   const r=jStat.studentt.inv(.5+level/200,g.n-1)*g.sd/Math.sqrt(g.n)
   return {mean:g.mean,lo:g.mean-r,hi:g.mean+r,label,color,n:g.n}
 }
 const rows=[interval(A,q.test,b),interval(B,q.ref,a)]
 const title=t('组均值与差值','Means and mean difference')
 const cap=run.title+' · '+t('横线为各组均值或均值差的 ','Bars show ')+level+t('% 置信区间。右图为比较组减参考组，虚线标出零差值。','% confidence intervals for means and the test-minus-reference difference. The dashed line marks zero.')
 let s=T(18,34,'a',22,'start','font-weight="700"')+T(46,34,t('两组均值','Group means'),18,'start','font-weight="600"')+T(593,34,'b',22,'start','font-weight="700"')+T(620,34,t('均值差','Mean difference'),18,'start','font-weight="600"')
 const data=[rows,[{lo,hi,mean:estimate,color:b}]]
 for(const [i,v] of data.entries()){
   const x0=i?620:158,x1=i?968:502
   const low=Math.min(...v.map(g=>g.lo),...(i?[0]:[])),high=Math.max(...v.map(g=>g.hi),...(i?[0]:[]))
   const span=(high-low)||1,power=10**Math.floor(Math.log10(span/4)),raw=span/(4*power)
   const delta=power*(raw>=7.2?10:raw>=3.55?5:raw>=2.2?2.5:raw>=1.5?2:1)
   const tick0=Math.floor(low/delta),tick1=Math.ceil(high/delta),margin=.16*delta
   const pos=x=>x0+(x1-x0)*(x-tick0*delta+margin)/((tick1-tick0)*delta+2*margin)
   for(let j=tick0;j<=tick1&&j<tick0+10;j++){
     const value=j*delta,u=pos(value)
     s+=L(u,64,u,205,'#e0e5f0',1)+T(u,228,short(value),13,'middle')
   }
   if(!i)s+=T(20,61,thin(displayVariable(q.group,run.baseDemo),11),13.5,'start','fill="#5a6991"')
   if(i)s+=L(pos(0),61,pos(0),205,'#5e6c84',1.3,'stroke-dasharray="4 5"')
   s+=L(x0,205,x1,205,'#354866',1.3)
   for(let [j,g] of v.entries()){
     const y=i?137:99+j*69
     if(!i)s+=T(20,y-3,thin(g.label,9),14.6)+T(20,y+16,'n = '+g.n,13,'start','fill="#65778d"')
     s+=L(pos(g.lo),y,pos(g.hi),y,g.color,2.2)+L(pos(g.lo),y-5,pos(g.lo),y+5,g.color,1.8)+L(pos(g.hi),y-5,pos(g.hi),y+5,g.color,1.8)+`<circle cx="${pos(g.mean)}" cy="${y}" r="6.6" fill="${g.color}" stroke="white" stroke-width="1.6"/>`
     s+=T((x0+x1)/2,y-16,short(g.mean)+'  ['+short(g.lo)+', '+short(g.hi)+']',14.6,'middle')
   }
   s+=T((x0+x1)/2,263,(i?thin(q.test,7)+' − '+thin(q.ref,7):thin(displayVariable(q.x,run.baseDemo),16))+(q.unit?' ('+thin(q.unit,10)+')':''),15,'middle')
 }
 s+=L(17,288,1007,288,'#dce3ed',1)+T(18,313,'Welch  ·  '+level+'% CI',14)+T(1007,313,'n = '+run.result.used+' / '+run.result.rows,14,'end')
 return {svg:frame(s,1024,330,title),caption:cap}
}
