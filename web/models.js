import {h,n,save,zip,sha,items,styleSheet,field,select,table,useButtons,listenWhileMounted,t} from './labkit.mjs?v=fcb0b43d787f82'
import {control as b,hint,flag,sources,stats,artButtons,artSection,artPackage,optionsChanged} from './analysis-plate.mjs?v=fcb0b43d787f82'
import {openTable} from './sheet-in.mjs?v=fcb0b43d787f82'
import {bank,frozen,importModels,checkSet,readCohort,evaluate} from './validation-core.mjs?v=fcb0b43d787f82'
import {validationFigure,validationRefs} from './validation-plot.mjs?v=fcb0b43d787f82'
import {toCSV} from './bio-parse.mjs?v=fcb0b43d787f82'
import {receive} from './handoffs.mjs?v=fcb0b43d787f82'
const lbl=m=>t(...m.label)
const values=()=>[['auc','AUROC'],['ap','AP'],['brier','Brier ↓'],['oe','O/E'],['citl','CITL'],['slope',t('校准斜率','Slope')],['nb',t('净获益','Net benefit')]]
const inside=(x,ci)=>n(x)+(ci?' ['+n(ci[0])+', '+n(ci[1])+']':'')
const rowTable=o=>[
 ['row',...(o.hasY?['outcome_01']:[]),...o.models.map(m=>m.code+'_probability')],
 ...o.list.map(r=>[r.row,...(o.hasY?[r.y]:[]),...r.p])
]
const labelset=()=>({heart:t('Cleveland · 心脏病标签','Cleveland · heart disease'),breast:t('Wisconsin · 乳腺形态学','Wisconsin · breast morphology'),voice:t('Oxford · 声学特征','Oxford · voice measurements')})
const fmt=x=>n(x,3)
const qSet={cut:.5,from:.05,to:.7,repeats:500,seed:2701,missing:'trained',outcome:'',cluster:'',group:'',verified:false}
const labels=o=>[t('模型','Model'),...values().map(x=>x[1])]
const info=(o,k)=>[o.models[k].code,...values().map(([key])=>inside(o.models[k].point[key],o.models[k].ci[key]))]
function manifest(o,sig){
 return {schema:'ResearchLab.Validation.v1',source:o.q.demo?'public internal holdout':'user input, independence not verifiable',cohortSHA256:sig,total:o.total,n:o.list.length,excluded:o.excluded,unlabelled:o.missingY,imputed:o.filled,events:o.events,fit:false,parameters:o.q,samplingUnits:o.units,bootstrap:{valid:o.valid,requested:o.B,resampling:o.q.cluster?'cluster':'row',recalibrationCI:o.calCI||false},models:o.models.map(m=>({code:m.code,algorithm:m.algorithm,sha256:m.sha256,id:m.id,name:m.label,ci:m.ci,delta:m.delta,metrics:m.point?Object.fromEntries(Object.entries(m.point).filter(([k,v])=>!Array.isArray(v))):null})),sources:validationRefs}
}
function files(o,fig,sig){
 const base={
  'methods.json':JSON.stringify(manifest(o,sig),null,2),
  'quality.csv':toCSV([['model','feature','missing','out_of_training_range'],...o.quality.flatMap((r,i)=>r.map(f=>[o.models[i].code,f.name,f.missing,f.outside]))])
 }
 if(!o.assessable)return base
 const intervals=[['model','parameter','estimate','lo','hi','valid_replicates']]
 for(const m of o.models){
   for(const [k,x] of Object.entries(m.point))if(!Array.isArray(x))intervals.push([m.code,k,x,...(m.ci[k]||['','',''])])
   for(const [k,x] of Object.entries(m.delta))intervals.push([m.code,'delta_'+k,x.value,...(x.interval||['','',''])])
   for(const [key,names] of [['roc',['false_positive_rate','sensitivity']],['pr',['recall','precision']],['bins',['mean_prediction','observed','n']],['dca',['threshold','model','treat_all']]])base[m.code+'/'+key+'.csv']=toCSV([names,...m.point[key]])
 }
 base['validation.csv']=toCSV(intervals)
 if(o.q.group)base['subgroups.csv']=toCSV([['group','n','events','model','auc','ap','brier','sensitivity','specificity'],...o.strata.flatMap(g=>g.models.map((m,i)=>[g.name??'NA',g.n,g.events,o.models[i].code,m?.auc,m?.ap,m?.brier,m?.sens,m?.spec]))])
 return {...base,...artPackage(fig)}
}
function results(o,fig,v){
 const st=stats([[t('原始记录','Rows'),o.total],[t('纳入记录','Analysed'),o.list.length],[t('事件','Events'),o.events??'—'],[t('使用训练填补','Rows imputed'),o.filled]])
 const rec=o.q.demo?t('公开数据的内部留出记录。','Internal holdout from a public dataset.'):t('自有数据。请在方案中说明与开发数据的时间、地点及样本独立性。','User data. Document time, site and independence from the development sample.')
 const qc=`<details class="lx-panel"><summary>${t('查看缺失与超出训练范围的变量','Review missing and out-of-range predictors')}</summary><p>${t('在结局可用的记录中、按完整病例排除之前统计。','Counted before complete-case exclusions and after outcome availability checks.')}</p>${table([t('模型','Model'),t('指标','Predictor'),t('缺失','Missing'),t('超出范围','Out of range')],o.quality.flatMap((r,k)=>r.map(a=>[o.models[k].code,a.name,a.missing,a.outside])))}</details>`
 const files=`<div class="lx-controls">${b('pack',t('结果与复核包 ZIP','Audit and results ZIP'),true)}${b('scores',t('逐行预测 CSV','Row predictions CSV'))}</div><small>${t('逐行文件含记录序号、概率及可用的结局编码。验证包单独导出，含图表依据、模型指纹和分组汇总。','Row files include record order, probabilities and available outcome labels. The separate audit ZIP includes figure data, model checksums and stratum summaries.')}</small>`
 const head=`<section class="lx-panel"><div class="lx-between"><h2>${t('样本流向','Cohort flow')}</h2><small>${rec}</small></div>${st}
  <p>${t('缺少结局 ','Missing outcome ')+o.missingY}　·　${t('按预测列排除 ','Excluded by predictors ')+o.excluded}　·　${t('重抽样单位 ','Sampling units ')+o.units}</p>
  ${o.q.demo&&o.q.dataset==='voice'?hint(t('同一人可能有多份录音。公开留出表未附受试者编号，显示录音级点估计，不计算行级置信区间。','Repeated recordings are possible. This public holdout has no participant ID. Only recording-level point estimates are shown.'),true):''}
  ${files}</section>${qc}`
 if(!o.assessable)return head+hint(o.hasY?t('纳入数据只有一个类别。仅输出预测概率。','Only one class remains. Predictions only.'):t('未指定结局。输出概率，不估计验证指标。','No outcome selected. Only predictions are available.'))+table(rowTable(o)[0],rowTable(o).slice(1,9).map(a=>a.map((x,j)=>j?fmt(x):x)))
 const term=t('M1 为预先选择的参照。区间按同一抽样单位的成对重抽样计算。','M1 is the prespecified reference. Intervals use paired resampling of identical units.')
 const flags=[
 o.B&&o.valid<o.B*.8?t('双类别的有效重抽样少于 80%，隐藏区间。','Fewer than 80% of resamples have both classes. Intervals withheld.'):'',
 o.B&&!o.calCI?t('为限制计算量，本次仅报告校准斜率与 CITL 的点估计。','Only point estimates for slope and CITL are provided at this workload.'):'',
 o.models.some(m=>m.point.edges>0)?t('有概率接近 0 或 1，校准拟合使用 [10⁻⁸, 1−10⁻⁸] 限幅。请核对极端值及分离。','Near-zero or near-one predictions were clipped to [10⁻⁸, 1−10⁻⁸] for calibration fits. Check extremes and separation.'):'',
 o.models.some(m=>m.point.slope===null)?t('存在恒定分数、分离或未收敛的校准拟合，斜率标为缺失。','Constant scores, separation or failed calibration fits preclude estimating a slope.'):'',
 o.B&&o.models.some(m=>m.point.slope!==null&&o.calCI&&!m.ci.slope)?t('部分校准斜率重抽样不稳定，无法报告区间。','Some slope intervals are withheld because too many refits failed.'):''
 ].filter(Boolean)
 const pieces=[
  '<section class="lx-panel"><h2>'+t('验证指标','Validation measures')+'</h2><p>'+term+'</p>',
  table(labels(o),o.models.map((m,k)=>info(o,k))),
  '<p>'+t('CITL 固定斜率为 1，理想值 0。校准斜率与截距联合估计，斜率理想值为 1。O/E 为实际与预期事件数之比。','CITL fixes slope at 1 and targets 0. The calibration slope is estimated with an intercept and targets 1. O/E divides observed events by expected events.')+'</p>',
  '<p>'+t('双侧 95% 百分位区间，抽样种子 ','Two-sided 95% percentile intervals. Seed ')+o.seed+' · '+t('有效重复 ','valid draws ')+o.valid+' / '+o.B+t('。仅当至少 80% 且不少于 150 次可估计时显示。',' shown with at least 150 successful draws covering 80% of requested resamples.')+'</p>',
  ...flags.map(s=>hint(s,true)),
  table([t('模型','Model'),'TP','FP','TN','FN',t('敏感度','Sensitivity'),t('特异度','Specificity'),'PPV','NPV'],o.models.map(m=>{const a=m.point;return [m.code,a.tp,a.fp,a.tn,a.fn,inside(a.sens,m.ci.sens),inside(a.spec,m.ci.spec),fmt(a.ppv),fmt(a.npv)]})),
  '</section>'
 ]
 if(o.models.length>1)pieces.push('<section class="lx-panel"><h2>'+t('相对 M1 的配对差值','Paired differences versus M1')+'</h2>'+table([t('模型','Model'),'Δ AUROC','Δ AP','Δ Brier','Δ NB'],o.models.slice(1).map(m=>[m.code+' − M1',...['auc','ap','brier','nb'].map(k=>inside(m.delta[k].value,m.delta[k].interval))]))+hint(t('每行均为当前模型减 M1，Brier 为负表示误差更低。未处理多重比较，不能用于事后挑选主模型。','Values subtract M1. A negative Brier difference means lower error. No multiplicity adjustment. Avoid post hoc model selection.'))+'</section>')
 if(o.q.group)pieces.push('<section class="lx-panel"><h2>'+t('预设亚组','Prespecified subgroups')+' · '+h(o.q.group)+'</h2>'+table([t('分层','Stratum'),'n',t('事件','Events'),t('模型','Model'),'AUROC','AP','Brier'],o.strata.flatMap(g=>g.models.map((m,k)=>[g.name??'NA',g.n,g.events,o.models[k].code,fmt(m?.auc),fmt(m?.ap),fmt(m?.brier)])))+hint(t('单一结局的亚组不显示指标。小样本结果不稳定，不构成交互作用或公平性证据。','Single-class strata have no estimates. Sparse results cannot establish interaction or fairness.'))+'</section>')
 return head+artSection(fig,v)+pieces.join('')
}
export async function mount(main,ctx){
 styleSheet();styleSheet('clinical-art')
 const el=document.createElement('div')
 el.className='lx val-page';el.setAttribute('translate','no')
 main.replaceChildren(el)
 const $=x=>el.querySelector(x),get=k=>$('[name="'+k+'"]')
 const lib=await bank()
 if(!el.isConnected)return
 const incoming=receive('models'),picked=location.hash.split('/')[2],hintKey=Object.hasOwn(lib.models,picked)?picked:null
 let key=lib.models[hintKey]?.dataset||'heart',models=[],external=false,cohort,own=null,entry,sig='',report,fig,message='',token=0,worker
 let v={language:'auto',tone:'auto',layout:'journal',zoom:'100'},q={...qSet}
 const name=()=>'ResearchLab-Validation-'+(q.demo?'example':'cohort')+'-'+(fig?.lang||t('zh','en'))
 const dirty=()=>{report=null;fig=null;if($('[data-result]'))$('[data-result]').innerHTML=hint(t('选择已更新，运行后查看验证结果。','Selection changed. Run validation to see updated results.'))}
 function status(x='',warn=false){
   message=String(x);const a=$('[data-message]');if(!a)return
   a.textContent=message;a.hidden=!x;a.className=warn?'lx-warning':'lx-info'
 }
 const stop=()=>{token++;if(worker){worker.terminate();worker=null}
   const run=$('[data-act=run]');if(run)run.disabled=false
   const abort=$('[data-act=abort]');if(abort)abort.hidden=true
 }
 const close=()=>{if(!el.isConnected){stop();window.removeEventListener('hashchange',close)}}
 window.addEventListener('hashchange',close)
 const guard=()=>{if(!report||!fig)throw Error(t('请先运行验证。','Run validation first.'));return fig}
 function refresh(){
    const box=$('[data-result]')
    if(!box)return
    if(report){
       if(report.assessable)fig=validationFigure(report,v)
       box.innerHTML=results(report,fig,v)
    }else dirty()
 }
 function draw(){
   const a=models[0].spec
   const pool=Object.values(lib.models).filter(m=>m.dataset===key)
   const features=checkSet(models),nominal=features.map(f=>f.name)
   const missing=features.filter(f=>!cohort?.cols.includes(f.name))
   const options=cohort?.cols.map(k=>[k,k])||[]
   const none=[['',t('不指定','None')],...options]
   const checked=t('我已确认数据脱敏、开发与验证来源独立，并核对结局、单位与编码。','I verified de-identification, independence from development data, endpoint, units and coding.')
   const sample=!!cohort&&q.demo
   el.innerHTML=`<div class="lx-head"><div><div class="lx-kicker">RESEARCHLAB　/　MODEL VALIDATION</div><h1>${t('独立队列验证','Independent cohort validation')}</h1><p>${t('在同一批记录上评估 1–4 个固定模型。所有预处理均沿用训练参数。','Evaluate 1–4 frozen models on the same records using their original preprocessing.')}</p></div><div class="lx-controls"><a href="#clinic">${t('临床研究','Clinical studies')}</a><a href="#registry">${t('模型库','Model library')} ↗</a><a href="#nomogram">${t('拟合与导出模型','Fit and export')}</a></div></div>
   <div class="val-top"><section class="lx-panel">
    <div class="lx-between"><h2>01　${t('固定模型','Models')}</h2><small>${models.length} / 4</small></div>
    <div class="lx-controls">${select('dataset',t('模型来源','Source'),[...Object.entries(labelset()),...(external?[['local',t('自有模型','My models')]]:[])],external?'local':key)}${b('models',t('导入模型 JSON','Import models'))}<input name="models" type="file" hidden multiple accept=".json"></div>
    ${external?'':`<div class="val-pills">${pool.map(m=>b('toggle',t(m.name,m.en),false,'data-id="'+h(m.id)+'" aria-pressed="'+models.some(b=>b.id===m.id)+'"')).join('')}</div>`}
    <div class="val-order">${models.map((m,i)=>`<div><b>M${i+1}</b><span>${h(t(m.spec.method,m.spec.methodEN))} <small>${m.sha256.slice(0,10)}</small></span>${i?b('first',t('设为参照','Make reference'),false,'data-i="'+i+'"'):'<small>'+t('参照','Reference')+'</small>'}</div>`).join('')}</div>
    <details><summary>${t('预测变量与类别','Predictor definitions')} · ${features.length}</summary>${table([t('字段','Field'),t('范围或类别','Range or levels'),t('单位','Unit')],features.map(f=>[f.name,f.type==='number'?n(f.lo,2)+' – '+n(f.hi,2):f.levels.join(' · '),f.unit]))}<p>${t('显示首个包含该变量的模型的定义。请逐一核对来源模型。','Shown for the first model using each field. Check every source model.')}</p></details>
    <p>${t('在临床建模窗口导出计算器 JSON，可在这里复用列线图、堆叠、深度学习或 MoE 模型。','Use calculator JSON from the training studio to import a nomogram, stacking, deep learning or MoE model.')}</p>
   </section>
   <section class="lx-panel">
    <div class="lx-between"><h2>02　${t('验证队列','Validation cohort')}</h2><small>${sample?t('内部留出示例','Internal holdout'):t('本机文件','Local file')}</small></div>
    <div class="lx-controls">${b('data',t('导入队列','Load cohort'),true)}${b('template',t('字段模板','Headers CSV'))}${external?'':b('example',t('公开留出示例','Public holdout'))}<input hidden type="file" accept=".csv,.tsv,.txt,.xlsx" name="data"></div>
    <p>${t('CSV、TSV、XLSX。正类','CSV, TSV, XLSX. Positive')} <code>${h(a.positive)}</code>　${t('负类','Negative')} <code>${h(a.negative)}</code></p>
    ${entry?.sheets?.length>1?select('sheet',t('工作表','Sheet'),entry.sheets.map(s=>[s,s]),entry.sheet):''}
    ${entry?.formula?hint(t('使用已保存的公式缓存，未重算。','Using cached formula values. No recalculation.'),true):''}
    ${cohort?`<div class="val-file"><strong>${cohort.rows.length} × ${cohort.cols.length}</strong> <small>${t('行 × 字段','rows × columns')}　·　${sig.slice(0,12)}</small></div>
     ${missing.length?hint(t('缺少预测变量 ','Missing ')+missing.map(f=>f.name).slice(0,5).join(', '),true):''}
     <div class="val-grid">${select('outcome',t('结局','Outcome'),[['',t('仅预测','Score only')],...options.filter(x=>!nominal.includes(x[0]))],q.outcome)}
       ${select('missing',t('预测变量缺失','Missing values'),[['trained',t('沿用训练填补','Use training imputation')],['complete',t('共同完整病例','Common complete cases')]],q.missing)}
       ${select('cluster',t('重复测量的抽样单位','Resampling unit'),[['',t('每行独立','Independent rows')],...options.filter(x=>!nominal.includes(x[0]))],q.cluster)}
       ${select('group',t('预设亚组','Subgroup'),none,q.group)}
     </div>`:hint(t('请提供独立且已脱敏的验证数据表。','Provide an independent, de-identified table.'))}
     <p>${t('同一人多行时使用去标识化编号整组重抽样。指标按记录计算。选择亚组时避免身份信息。','For repeated measurements, resample by anonymised participant ID. Measures remain row-weighted. Keep identifiers out of subgroup labels.')}</p>
     ${sample?hint(t('当前样例来自既有内部划分。验证其他数据请选择“导入队列”。','This example is an existing internal split. Load your own cohort for independent evaluation.')):flag('verified',checked,q.verified)}
   </section></div>
   <section class="lx-panel"><div class="lx-between"><h2>03　${t('预先设定评估方案','Specify the analysis')}</h2><a href="#standards/models">${t('报告核对','Reporting checks')} ↗</a></div>
      <div class="val-conf">${[['cut',t('决策阈值','Threshold')],['from',t('DCA 下限','DCA from')],['to',t('DCA 上限','DCA to')]].map(([name,label])=>field(name,label,q[name],'type="number" min="0.01" max="0.99" step="0.01"')).join('')}
      ${select('repeats',t('Bootstrap 次数','Bootstrap draws'),[0,200,500,1000,2000].map(n=>[n,n||t('仅点估计','Estimates only')]),q.repeats,sample&&key==='voice'?'disabled':'')}
      ${field('seed',t('随机种子','Random seed'),q.seed,'type="number" min="1" max="2147483647" step="1"')}</div>
      <div class="lx-controls">${b('run',t('运行验证','Run validation'),true,!cohort||missing.length?'disabled':'')}${b('abort',t('停止','Stop'),false,'hidden')}${b('reset',t('重置方案','Reset settings'))}</div>
      <div data-message role="status" hidden></div>
   </section><div data-result></div><div class="lx-panel">${sources([...validationRefs,...(!external?[[lib.index.datasets[key].dataset,'https://doi.org/'+lib.index.datasets[key].doi]]:[])])}</div>`
   status(message,!!message);refresh()
 }
 function bindData(text,details,digest,demo,file=null){
   const table=readCohort(text)
   entry=details;cohort=table;own=file;sig=digest
   const wanted=models[0].spec.target
   q={...qSet,outcome:table.cols.includes(wanted)?wanted:'',demo,dataset:demo?key:'user',repeats:demo&&key==='voice'?0:qSet.repeats}
 }
 async function sample(){
   const text=lib.sample(key)
   bindData(text,null,await sha(text),true)
 }
 async function readFile(file,sheet){
   const data=await openTable(file,sheet)
   bindData(data.text,data,await sha(data.text),false,file)
 }
 async function loadList(k,id){
   const ids=[...new Set([id||k+'_logistic',k+'_forest',k+'_mlp'])]
   const batch=await Promise.all(ids.map(frozen))
   stop();models=batch;key=k;external=false
   await sample()
 }
 async function run(){
    if(!cohort)throw Error(t('请先载入队列。','Load a cohort first.'))
    if(!q.demo&&!q.verified)throw Error(t('请先核对独立性、编码、单位和脱敏情况。','Confirm independence, encoding, units and de-identification.'))
    if(+q.cut<=0||+q.from<=0||+q.to<=0||String(q.seed).trim()==='')throw Error(t('请补全评估方案。','Complete the analysis parameters.'))
    stop();dirty()
    const id=token
    const done=o=>{
      if(!el.isConnected||id!==token)return
      report=o;status()
      globalThis.LabAudit?.record?.('models/validate',{},{n:o.list.length,rows:o.total,models:o.models.length,events:o.events})
      try{refresh();stop()}catch(e){fail(e.message)}
    }
    const fail=x=>{if(id===token){stop();dirty();status(x,true)}}
    const progress=x=>status(t('在本页计算 · ','Running locally · ')+Math.round(100*x)+'%')
    $('[data-act=run]').disabled=true
    $('[data-act=abort]').hidden=false
    progress(0)
    try{
      if(cohort.rows.length<=300&&+q.repeats<=500||typeof Worker!=='function'){
        return done(await evaluate(models,cohort,q,progress,()=>!el.isConnected||id!==token))
      }
      worker=new Worker(new URL('./validation-worker.mjs?v=fcb0b43d787f82',import.meta.url),{type:'module'})
      worker.onerror=e=>fail(e.message||t('验证线程不可用，请重新载入。','Validation worker unavailable. Reload the page.'))
      worker.onmessage=e=>{
        if(id!==token)return
        if(e.data.error)fail(e.data.error)
        else if(e.data.result)done(e.data.result)
        else progress(e.data.progress)
      }
      worker.postMessage({specs:models,table:cohort,params:q,language:t('zh','en')})
    }catch(e){fail(e.message)}
 }
 const start=()=>{stop();dirty();status()}
 const action={
   ...artButtons(ctx,guard,name,()=>report?.q.demo?'Internal holdout · '+key:'ResearchLab validation'),
   run,abort:()=>{stop();status(t('本次评估已停止。','Validation stopped.'))},
   models:()=>get('models').click(),data:()=>get('data').click(),
   example:async()=>{start();await sample();draw();await run()},
   reset:()=>{start();q={...q,...qSet,dataset:q.dataset,outcome:cohort?.cols.includes(models[0].spec.target)?models[0].spec.target:'',repeats:q.demo&&key==='voice'?0:qSet.repeats};draw()},
   template:()=>save('researchlab-validation.csv',toCSV([[...checkSet(models).map(f=>f.name),models[0].spec.target]]),'text/csv;charset=utf-8'),
   toggle:async a=>{
      const id=a.dataset.id,j=models.findIndex(m=>m.id===id)
      if(j>=0&&models.length===1)throw Error(t('请至少保留一个模型。','Keep at least one model.'))
      if(j<0&&models.length>=4)throw Error(t('同时最多验证 4 个模型，请先取消一个。','Remove a model before adding a fifth.'))
      start()
      const turn=token
      if(j<0){
        const data=await frozen(id)
        if(turn!==token)return
        models.push(data)
      }else models.splice(j,1)
      q.verified=false;draw()
   },
   first:a=>{start();models.unshift(...models.splice(+a.dataset.i,1));draw()},
   pack:()=>{if(report)save(name()+'.zip',zip(files(report,fig,sig)),'application/zip')},
   scores:()=>{if(report)save(name()+'-scores.csv',toCSV(rowTable(report)),'text/csv;charset=utf-8')}
 }
 useButtons(el,{warn:x=>status(x,true)},action)
 el.oninput=e=>{
   const a=e.target
   if(a.type==='number'&&Object.hasOwn(q,a.name)){start();q[a.name]=a.value}
 }
 el.onchange=async e=>{
    const a=e.target,k=a.name
    try{
       if(!k)return
       if(k.startsWith('view_')){
         if(report&&optionsChanged(a,v))refresh()
         return
       }
       if(a.type==='file'&&!a.files.length)return
       start()
       if(k==='models'){
          const next=await importModels([...a.files])
          models=next;external=true;q={...qSet,dataset:'user',demo:false}
          if(own){q.outcome=cohort.cols.includes(models[0].spec.target)?models[0].spec.target:''}
          else cohort=entry=own=null
          draw();return
       }
       if(k==='data'||k==='sheet'){
          await readFile(k==='data'?a.files[0]:own,k==='sheet'?a.value:undefined)
          draw();return
       }
       if(k==='dataset'&&a.value!=='local'){await loadList(a.value);draw();await run();return}
       if(Object.hasOwn(q,k))q[k]=a.type==='checkbox'?a.checked:a.value
    }catch(e){if(a.type==='file')a.value='';status(e.message,true)}
 }
 listenWhileMounted(el,()=>{stop();draw()})
 listenWhileMounted(el,()=>{if(report)refresh()},'lab-palette')
 try{
   await loadList(key,hintKey)
   if(incoming?.file)await readFile(incoming.file)
   if(el.isConnected){draw();if(q.demo)await run()}
 }catch(e){
    if(models.length)draw()
    else el.innerHTML='<div data-message></div>'
    status(e.message,true)
 }
}



