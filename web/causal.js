import {snapshot,panelTransfers} from './publishing-reading.mjs?v=e0e05098b7eaa4'
import {causalReading} from './clinical-reading.mjs?v=e0e05098b7eaa4'
import {chartStyle,chartView,artExtras,chartActions,chartMeta,keepArt,figFlag} from './clinical-art-controls.mjs?v=e0e05098b7eaa4'
import {h,t,n,table,select,items,styleSheet,listenWhileMounted,useButtons,save,asPNG,sha} from './labkit.mjs?v=e0e05098b7eaa4'
import {receive,sendTo,packageFigure} from './handoffs.mjs?v=e0e05098b7eaa4'
import {cohorts,activeCohort,setCohort,example,readFile,roleKey,dictionaryPanel,dictChange,changeRole,dictionary,check} from './clinical-core.mjs?v=e0e05098b7eaa4'
import {initial,methodInfo,methodTags,references,parameters,protocolPanel,validateProtocol,targetName} from './causal-protocol.mjs?v=e0e05098b7eaa4'
import {prepare} from './causal-data.mjs?v=e0e05098b7eaa4'
import {compute} from './causal-analysis.mjs?v=e0e05098b7eaa4'
import {figures,estimate,targets,effectTerm} from './causal-figures.mjs?v=e0e05098b7eaa4'
import {flow,summaryText,evidence,featureInfo,outcome} from './causal-report.mjs?v=e0e05098b7eaa4'
import {supportReview} from './causal-report.mjs?v=e0e05098b7eaa4'
const saved=new Map()
import * as cohortStore from './clinical-core.mjs?v=e0e05098b7eaa4'
cohortStore.watchCohort?.(saved)
const demoSources=['nhefs','rct','follow','seq','peri']
export async function mount(main,ctx,key='causal'){
 styleSheet();styleSheet('clinic');styleSheet('clinical-art')
 main.innerHTML='<div class="lx ce" translate="no"></div>'
 const root=main.firstChild,seed=receive(key)
 const defaultSource=methodInfo()[key][3]
 let c,d,o,r,step=0,reviewed=false,include=false,archive=[],last=null,notice='',busy=false,fromHub=false
 const g=k=>root.querySelector(k),btn=(id,label,primary=false,m='')=>`<button type="button" data-act="${id}" ${primary?'class="lx-primary"':''} ${m}>${label}</button>`
 function resetResult(){
    r=last=null;reviewed=false;include=false
 }
 function init(s,stepIndex=0){
    c=s;o=initial(key,c);step=stepIndex;notice='';archive=[];d=null;resetResult()
    fromHub=activeCohort()===c
 }
 function remember(){
    if(c)saved.set(key,{c,o,d,r,step,reviewed,archive,last,revision:c.revision,fromHub})
 }
 function invalidate(){
    if(last){step=Math.min(step,2);resetResult();notice=t('参数已改变，先前结果已撤下。再次运行将记录为探索性修订。','The setup changed. Results were cleared. The next run will be marked as a revision.')}
    if(step===0)d=null
 }
 const labs=()=>[t('队列与变量','Cohort'),t('研究方案','Protocol'),t('估计与验证','Estimate'),t('结果与图版','Results')]
 const header=()=>{
    const [title,sub,badge]=methodInfo()[key]
    return `<div class="ce-nav"><a href="#clinic">← ${t('临床研究','Clinical studies')}</a><div>${Object.entries(methodTags()).map(([k,s])=>`<a href="#${k}" ${key===k?'aria-current="page"':''}>${s}</a>`).join('')}</div></div>
    <div class="lx-head"><div><div class="lx-kicker">${badge}</div><h1>${title}</h1><p>${sub}</p></div><div class="lx-controls">${btn('demo',t('运行示例','Run example'),false)}${btn('import',t('导入数据','Import data')+' ↑',true)}<input hidden type="file" accept=".csv,.tsv,.txt,.xlsx" id="ce-open"/></div></div>
    <div class="lx-stepbar">${labs().map((s,i)=>btn('stage',`<b>0${i+1}</b> ${s}`,false,`data-k="${i}" ${step===i?'aria-current="step"':''} ${i===3&&!r?'disabled':''}`)).join('')}</div>
    ${notice?`<div role="status" class="lx-warning">${h(notice)}</div>`:''}`
 }
 const rolePicker=(role,label)=>select('map_'+role,label,[['',t('请选择','Choose')],...c.fields.map(f=>[f.key,f.key])],roleKey(c,role))
 const dataset=()=>{
   const sample=cohorts()[c.source],trial=key==='trial'
   return `<section class="lx-panel ce-dataset"><div class="lx-between"><div><h2>${h(sample?.label||c.name)}</h2><small>${c.rows.length} ${t('行','rows')}　·　${c.fields.length} ${t('列','fields')}　·　SHA-256 ${c.hash.slice(0,12)}</small></div>${sample?`<a class="lx-button" href="${new URL('./samples/'+sample.file,import.meta.url).href}" download>${t('下载示例数据','Download example')} ↓</a>`:''}</div>
   <p class="lx-info">${h(sample?.hint||t('仅导入去标识化数据。先定义方案，避免按效应大小或显著性选择模型。','Use de-identified records and prespecify the protocol before inspecting estimates.'))}</p>
   <div class="lx-controls">${(trial?['follow','seq']:['nhefs','peri','rct']).map(v=>btn('example',h(cohorts()[v].label),false,`data-source="${v}" aria-pressed="${c.source===v}"`)).join('')}
   ${activeCohort()&&activeCohort()!==c?btn('useShared',t('使用临床共享队列','Use shared cohort')):''}${btn('share',fromHub?'✓ '+t('队列已共享','Cohort shared'):t('共享到临床研究','Share within clinical studies'))}</div>
   <div class="lx-divider"></div><div class="lx-grid" style="--n:3">${rolePicker('w',t('干预 W · 0 / 1','Treatment W · 0 / 1'))}${rolePicker('y',t('结局 Y','Outcome Y'))}${rolePicker('id',trial?t('个体 ID','Subject ID'):t('个体 ID（可选）','Subject ID (optional)'))}${trial?rolePicker('time',t('期次','Period'))+rolePicker('eligible',t('入组指示','Eligibility'))+rolePicker('censor',t('删失指示','Censoring')):''}</div>
   ${trial?`<div class="ce-clock"><span>${t('期初资格','Eligibility')}</span><b>→</b><span>${t('分配干预','Assignment')}</span><b>→</b><span>${t('本期事件 / 删失','Event or censor')}</span><b>→</b><span>${t('下期复核','Reassessment')}</span></div>
   <p class="lx-note">${t('同一人每期一行，期次为连续整数。基线 X 按每次入组时点取值，当前 X 与时变字段用于当期权重估计。不得用期末才知道的变量。','One row per subject and consecutive period. Take baseline X at each trial start. Current X and time-varying fields inform period weights. Only use information known at the beginning of each period.')}</p>
   ${select('tieRule',t('同时事件与删失','Simultaneous event and censoring'),[['stop',t('遇到冲突停止','Stop for review')],['event',t('先事件','Event first')],['censor',t('先删失','Censor first')]],o.tieRule)}`:''}
   <div class="lx-gap">${dictionaryPanel(c,true)}</div>
   <label class="lx-check"><input name="ack" type="checkbox" ${c.ack?'checked':''}>${t('已去标识化，已确认分析单位及基线资料的采集时间。','I checked de-identification, units of analysis and timing of baseline variables.')}</label>
   <div class="ce-actions"><small>${t('字段角色可以在表中直接修改。','Edit field roles directly in the table.')}</small>${btn('next',t('检查队列并写方案','Audit cohort and plan')+' →',true)}</div></section>`
 }
 function controls(){
   return `<div class="ce-actions">${btn('prev','← '+labs()[step-1])}${step===1?btn('next',t('核对估计方法','Review estimators')+' →',true):step===2?btn('run',t('锁定方案并计算','Lock and estimate')+' →',true):''}</div>`
 }
 function report(){
   const f=figures(d,r),s=summaryText(key,c,d,r,o),v=r.art||(r.art={})
   const toggle=(id,cn,en,def=false)=>figFlag(id,t(cn,en),v[id]??def)
   const opts=!f.style?'':r.risk?toggle('timeline','试验时间轴','Trial timeline',true)+toggle('people','在险人数按个体去重','Count distinct people at risk'):r.het?toggle('alt','用预测分布替换重要性图','Show prediction distribution')+(r.het.truth?toggle('truth','模拟真值','Simulation truth',true):''):(r.balance.smd.length>13?toggle('extended','扩展到 30 个变量','Show up to 30 covariates'):'')+(r.splits?.length>1?toggle('splits','显示重复划分','Repeated splits',true):'')
   return `${supportReview(d,r)}${featureInfo(d,r)}
   ${r.warnings.length?`<div class="lx-warning"><b>${t('解释前核对','Check before interpretation')}</b><ul>${r.warnings.map(v=>`<li>${h(t(...v))}</li>`).join('')}</ul></div>`:''}
   <section class="lx-panel ce-review"><div class="lx-between"><div><h3>${t('先核对设计，再查看估计','Review design before estimates')}</h3><small>${h(cohorts()[c.source]?.label||c.name)} · ${last.digest.slice(0,12)} · ${last.revision?t('修订后重跑','Revised run'):t('首次运行','Initial run')}</small></div>
   ${btn('review',reviewed?t('折叠估计','Hide estimates'):t('已核对诊断，查看结果','Reviewed diagnostics · view results'),!reviewed)}</div></section>
   ${reviewed?`${outcome(d,r)}
   <section class="lx-panel"><div class="lx-between"><h2>${t('研究图版','Research figure')}</h2><small>${chartMeta(f)}</small></div>
   ${chartStyle(f,v,opts)}${chartView(f,v,causalReading(f,d,r,v))}
   <div class="lx-controls">${btn('svg','SVG ↓')}${btn('png','PNG ↓')}${artExtras(f)}${btn('studio',t('进入组图','Figure studio')+' →')}${btn('poster',t('制作海报','Make poster')+' →')}</div></section>
   <section class="lx-panel"><h2>${t('复算与报告','Reproducibility and reporting')}</h2><pre>${h(s)}</pre>
   ${r.text?`<details><summary>${t('R 运行记录与警告','R log and warnings')}</summary><pre>${h(r.text)}</pre></details><details><summary>${t('查看本次 R 代码','View R code')}</summary><pre>${h(r.script)}</pre></details>`:''}
   <label class="lx-check"><input type="checkbox" name="include" ${include?'checked':''}>${t('复算包中包含去标识化的行级数据和预测，可能带有敏感信息。默认仅导出汇总及代码。','Include de-identified row-level data and scores in the replay bundle. May contain sensitive information. The default contains aggregates and code only.')}</label>
   <div class="lx-controls">${btn('export',t('导出研究包','Export study bundle')+' ↓',true)}${btn('protocol',t('导出方案','Export plan')+' ↓')}${btn('prev',t('调整设置','Revise settings'))}</div></section>`:''}`
 }
 function render(){
   if(!root.isConnected)return
   const short=step===0?'':`<div class="ce-trace"><span>${h(cohorts()[c.source]?.label||c.name)}</span><span>${h(d?.w)} → ${h(d?.y)}</span><span>${targetName(key,o)} · ${targets()[targetName(key,o)]}</span>${btn('stage',t('检查变量','Review fields'),false,'data-k="0"')}</div>`
   root.innerHTML=header()+short+(step===0?dataset():step===1?`<section class="lx-panel">${flow(d)}</section>`+protocolPanel(key,c,o)+controls():step===2?parameters(key,c,o,d)+`<section class="lx-panel">${flow(d)}<details><summary>${t('编码与分类参考组','Coding and reference levels')}</summary>${table([t('模型字段','Term'),t('来源','Source'),t('编码','Coding'),t('参考水平','Reference')],d.mapping.map(v=>[v.column,v.source,v.label,v.reference||'—']))}</details>
   <div class="lx-info">${t('核对设定后再运行。首次加载统计组件需要一点时间。此处冻结的是本次运行参数，不等于正式预注册。','Review all choices before fitting. The first run loads analysis packages. A frozen snapshot records this run and does not constitute preregistration.')}</div>${controls()}</section>`:report())+
   `<details class="ce-links"><summary>${t('方法论文、组件与数据来源','Methods, software and data')}</summary><div class="lx-controls">${references().map(([label,url])=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).join('')}<a href="${new URL('./samples/clinical-sources.txt',import.meta.url).href}" target="_blank" rel="noopener">${t('示例数据来源','Data sources')}</a></div><small>${t('grf 采用官方 C++ 计算内核的单线程构建。WebR 内部 mvtnorm 仅保留本模块所需的密度和随机抽样接口。','grf runs a serial build of its C++ core. The private WebR mvtnorm profile provides only density and sampling routines.')}</small></details>`
   remember()
 }
 function go(k){
   if(k>0)d=prepare(c,key,o)
   if(k===2)validateProtocol(key,c,o)
   if(k===3&&!r)return
   step=k;render();root.scrollIntoView?.({block:'start'})
 }
 async function fit(){
    if(busy)return
    busy=true
    try{
      validateProtocol(key,c,o)
      d=prepare(c,key,o)
      const frozen={key,source:c.source,sha256:c.hash,fields:dictionary(c),settings:structuredClone(o)}
      const digest=await sha(JSON.stringify(frozen))
      const snap={...frozen,digest,when:new Date().toISOString(),revision:archive.length>0&&archive.at(-1).digest!==digest}
      await ctx.work(t('正在加载计算引擎并核对估计','Loading the analysis engine and checking estimates'),async()=>{
        const res=await compute(key,d,structuredClone(o),ctx)
        if(!root.isConnected)return
        r=res;globalThis.LabAudit?.record?.(key+'/fit',o,{engine:r.engine,n:d?.n,rows:d?.records?.length,warnings:r.warnings});r.hadKnown=!!res.job?.known;include=false;notice='';last=snap;archive.push(snap);reviewed=false
        go(3)
      })
    }finally{busy=false}
 }
 const ready=()=>{if(archive.length)remember();notice='';step=0;render()}
 const title=()=>o.question||methodInfo()[key][0]
 const pack=()=>packageFigure(figures(d,r).svg,title(),cohorts()[c.source]?.label||'ResearchLab','',summaryText(key,c,d,r,o),snapshot(root.querySelector('.ca-canvas+.rl-read')))
 useButtons(root,ctx,{
   stage:b=>go(+b.dataset.k),next:()=>go(step+1),prev:()=>go(step-1),
   share(){setCohort(c);fromHub=true;render()},
   useShared(){init(activeCohort());ready()},
   async example(b){init(await example(b.dataset.source));ready()},
   import:()=>g('#ce-open').click(),
   async demo(){init(await example(defaultSource));go(2);await fit()},
   run:fit,review:()=>{reviewed=!reviewed;render();g('.ce-review')?.scrollIntoView?.({block:'start'})},
   svg:()=>save('clinical-'+key+'.svg',figures(d,r).svg,'image/svg+xml'),
   ...chartActions(ctx,()=>figures(d,r),()=>'clinical-'+key),
   export:()=>ctx.work(t('整理研究包','Packaging the study'),async()=>save('clinical-'+key+'.zip',await evidence(key,c,d,r,o,archive,include),'application/zip')),
   protocol:()=>save('clinical-protocol.json',JSON.stringify(archive,null,2),'application/json'),
   studio:()=>sendTo('figstudio',{title:title(),claim:summaryText(key,c,d,r,o),figures:panelTransfers(figures(d,r),f=>causalReading(f,d,r,{...r.art,layout:'journal'}),methodInfo()[key][0])}),
   poster:()=>sendTo('poster',{...pack(),project:{title:title(),question:o.question,methods:r.engine+' · '+o.why,results:summaryText(key,c,d,r,o),takeaway:effectTerm(d,r)+' '+estimate(r.effect),limits:o.sensitivity,sources:cohorts()[c.source]?.label||'ResearchLab'}})
 })
 const update=el=>{
    if(el.name==='include'){include=el.checked;return}
    if(el.name==='ack'){c.ack=el.checked;c.revision++;invalidate();remember();return}
    if(el.name.startsWith('map_')){changeRole(c,el.name.slice(4),el.value);invalidate();return render()}
    if(dictChange(c,el)){invalidate();return render()}
    if(!Object.hasOwn(o,el.name)&&el.name!=='assignment')return
    if(el.name==='assignment')o.randomized=el.value==='known'
    else o[el.name]=el.type==='checkbox'?el.checked:el.value
    invalidate()
    if(['design','tieRule','perProtocol','target','assignment','learner','dmlTarget'].includes(el.name)){
      if(step>0)d=prepare(c,key,o)
      render()
    }else remember()
 }
 root.onchange=async e=>{
   try{
     const el=e.target
     if(r&&el.name?.startsWith('view_')){
        r.art??={}
        r.art[el.name.slice(5)]=el.type==='checkbox'?el.checked:el.value
        if(el.name==='view_timeline'&&r.art.layout?.startsWith('panel'))r.art.layout='journal'
        return keepArt(root,render)
     }
     if(el.id==='ce-open'&&el.files?.[0]){init(await readFile(el.files[0]));ready();return}
     if(el.tagName==='SELECT'||el.type==='checkbox')update(el)
   }catch(err){ctx.warn(err.message);if(step>0)go(0)}
 }
 root.oninput=e=>{if(e.target.tagName==='TEXTAREA'||['number','text'].includes(e.target.type))update(e.target)}
 const shared=activeCohort(),prev=saved.get(key)
 if(seed?.file){
    try{init(await readFile(seed.file));o.question=seed.question||o.question}
    catch(e){init(await example(defaultSource));notice=e.message+' '+t('当前保留示例，未使用上传数据。','The demo remains selected. The file was not used.')}
 }else if(seed?.cohort&&shared===seed.cohort&&prev?.c!==shared){
    init(shared)
 }else if(prev&&prev.revision===prev.c.revision&&(!prev.fromHub||prev.c===shared)&&(!shared||shared===prev.c||!prev.fromHub)){
    ;({c,o,d,r,step,reviewed,archive,last,fromHub}=prev)
 }else if(shared&&((key==='trial')===Boolean(roleKey(shared,'eligible')||roleKey(shared,'time')))){
    init(shared)
 }else{
    init(await example(defaultSource))
    if(shared)notice=t('共享队列的随访结构与本方法不同，当前展示本方法示例。','The shared cohort has a different follow-up structure. Showing a method-specific example.')
 }
 listenWhileMounted(root,render);listenWhileMounted(root,render,'lab-palette')
 render()
}

