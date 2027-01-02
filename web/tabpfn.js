// Built with PriorLabs-TabPFN. Local binary classification and paired evaluation.
import {t,h,n,field,select,table,save,zip,csv,styleSheet,listenWhileMounted,useButtons} from './labkit.mjs?v=e268544052fa96'
import {control as b,hint,flag,sources,stats,artButtons,artSection,artPackage,optionsChanged,attachNotes} from './analysis-plate.mjs?v=e268544052fa96'
import {plate,labels,colors,axes,axisRange,trace,mark,seg,glyph,muted,rule,dash,tip,ciV} from './clinical-art.mjs?v=e268544052fa96'
import {activeCohort,setCohort,readFile,example,cohorts,roleKey,dictionaryPanel,dictChange,downloadDict,missing} from './clinical-core.mjs?v=e268544052fa96'
import {receive} from './handoffs.mjs?v=e268544052fa96'
import {attribution,sourceDigest,parameterDigest,prepare,footprint} from './tabpfn-kernel.mjs?v=e268544052fa96'
const refs=[
 ['Hollmann et al. · Nature 2025','https://www.nature.com/articles/s41586-024-08328-6'],
 ['TabPFN v2 · Prior Labs','https://huggingface.co/Prior-Labs/TabPFN-v2-clf'],
 ['Prior Labs License 1.1','https://huggingface.co/Prior-Labs/TabPFN-v2-clf/blob/main/LICENSE.txt'],
 ['TRIPOD+AI','https://www.bmj.com/content/385/bmj-2023-078378'],
 ['Cleveland · UCI','https://archive.ics.uci.edu/dataset/45/heart+disease']
]
const names=['TabPFN v2','Logistic L2']
const interval=(q,k)=>n(q[k])+(q.ci[k]?' ('+q.ci[k].map(x=>n(x)).join(', ')+')':'')
function problem(code){
 const messages={
   role:['请选择一个二分类结局 Y、至少一个基线候选 X，最多设置一个去标识个体编号。','Choose one binary outcome Y, at least one baseline X and at most one coded subject ID.'],
   positive:['请选择正类所对应的事件。','Specify the positive event.'],
   split:['分组列不能兼作模型输入、结局或个体编号。','Keep the held-out stratum separate from model inputs, outcome and ID.'],
   config:['请输入 0 至 2147483647 的整数种子。','Use an integer seed from 0 through 2147483647.'],
   cutoff:['请把预设阈值设在 0 和 1 之间。','Choose a threshold strictly between 0 and 1.'],
   events:['两组都至少要有 2 条正类和 2 条负类记录。请核对事件编码和划分。','Each partition needs at least two observations of each class. Check the outcome and split.'],
   id:['个体编号有缺失，无法保证同一人只进入一组。','Missing IDs prevent reliable subject grouping.'],
   site:['分组列有缺失，请先核对。','Review missing stratum labels.'],
   overlap:['同一编号跨越开发组与留出组，请检查跨中心重复。','A subject occurs in both partitions. Check cross-site duplicates.'],
   size:['至少需要 8 条开发记录、4 条留出记录及每组两个独立单位。','Use at least 8 development and 4 holdout records with two units per partition.'],
   limit:['本页一次接受 5,200 条有结局记录，开发集至多 4,096 条、64 个特征，分组后总量不超过 32,000 个向量。请减少预先指定的特征或转到多模型比较。数据未被截取。','Limit of 5,200 labeled rows, 4,096 development records, 64 predictors and 32,000 tokens. Use fewer prespecified predictors or open model comparison. No rows were sampled.'],
   levels:['分类字段在训练样本中超过 32 个水平。核对编号或合并稀少水平。','More than 32 training categories. Check ID fields or pool rare levels.'],
   numbers:['数值格式异常或量级过大，请核对类型、量纲与编码。','Check numbers, units and coding.'],
   constant:['开发集没有可用的变异特征，请核对缺失和常数列。','No varying predictors were found in development data.'],
   mirror:['发现能逐行复制或反转开发集结局的二值特征，请先排除标签泄漏。','A binary feature duplicates or reverses the training labels. Rule out leakage first.'],
   ack:['请核对去标识化、预测时点和个体编号。','Confirm de-identification, timing and subject grouping.'],
   simd:['本浏览器未能启动 WebAssembly SIMD。请使用近期版本的 Chrome、Edge 或 Safari。','WebAssembly SIMD could not start. Use a current Chrome, Edge or Safari.'],
   integrity:['模型文件校验不通过，推理已停止。请刷新后重试。','Weight verification failed. Reload before retrying.'],
   fetch:['模型没有下载完整，可检查网络后重试。队列仍在本页。','Could not download both model files. Retry on a stable connection. Your cohort is still here.'],
   memory:['设备内存不足，推理已停止。','Insufficient device memory. Inference stopped.'],
   numeric:['计算出现非有限值，请检查输入范围。','Non-finite prediction. Check input ranges.'],
   worker:['计算线程未能完成。请刷新重试或换用桌面浏览器。','The calculation did not complete. Retry or use a desktop browser.']
 }
 return Object.hasOwn(messages,code)?t(...messages[code]):code
}
const config={model:'TabPFN v2 classifier',credit:attribution,weights_sha256:sourceDigest,packed_fp32_sha256:parameterDigest,implementation:'ResearchLab WASM SIMD · reference tabpfn 2.2.1',n_estimators:1,softmax_temperature:.9,random_state:0,device:'cpu',inference_precision:'float32',fit_mode:'low_memory',PREPROCESS_TRANSFORMS:[{name:'none',categorical_name:'none'}],MIN_NUMBER_SAMPLES_FOR_CATEGORICAL_INFERENCE:10001,FINGERPRINT_FEATURE:false,CLASS_SHIFT_METHOD:null,FEATURE_SHIFT_METHOD:null,OUTLIER_REMOVAL_STD:null}
function graphic(r,v){
 const {summary:s,metrics,delta}=r,t=labels(v),col=colors(v),q=metrics[0]
 const main=t('留出集预测表现','Held-out performance'),rate=q.observed
 const uni=axisRange([],{fixed:[0,1],ticks:[0,.2,.4,.6,.8,1]})
 const max=Math.min(.5,Math.max(.10,Math.ceil(rate*20)/10))
 const within=metrics.flatMap(a=>a.dca.filter(d=>d[0]<=max).flatMap(d=>[d[1],d[2]]))
 const yMin=Math.min(-.005,...within),yMax=Math.max(.01,...within)
 const specs=[
 [t('区分度','Discrimination'),t('假阳性率','False-positive rate'),t('敏感度','Sensitivity'),'AUROC '+n(q.auc)],
 [t('精确率与召回率','Precision and recall'),t('召回率','Recall'),t('精确率','Precision'),'AP '+n(q.ap)],
 [t('校准','Calibration'),t('平均预测概率','Mean predicted probability'),t('观察事件比例','Observed proportion'),'Brier '+n(q.brier)],
 [t('决策曲线','Decision curves'),t('阈值概率','Threshold probability'),t('净获益','Net benefit'),t('探索性','Exploratory')]]
 const notes=[
  {caption:t('ROC 曲线的斜虚线为随机区分参照。','The ROC diagonal denotes random discrimination.'),read:'AUROC '+interval(q,'auc'),conclusion:t('描述正例与负例的排序。','Describes how positive and negative cases are ordered.'),limit:t('区分度不反映预测值是否准确校准。','Discrimination does not measure calibration.')},
  {caption:t('精确率随召回率的变化，横线为留出集事件占比。','Precision versus recall. The horizontal line is holdout prevalence.'),read:'AP '+interval(q,'ap')+' · '+t('事件占比 ','Event fraction ')+n(rate),conclusion:t('平均精确率取决于事件构成。','Average precision depends on event prevalence.'),limit:t('跨队列比较需考虑基线风险差异。','Consider differences in baseline risk across populations.')},
  {caption:t('按预测概率每 0.1 分箱。竖线为各箱观察比例的 Wilson 95% 区间。','Fixed 0.1 bins. Vertical bars show 95% Wilson intervals for observed proportions.'),read:t('均值（预测 / 观察）','Means (predicted / observed) ')+n(q.predicted)+' / '+n(rate),conclusion:t('点在对角线上方时，该箱模型平均低估观察比例。','Points above the diagonal indicate underestimation within that bin.'),limit:t('稀疏箱不稳定，Wilson 区间未作个体内相关校正。','Sparse bins are imprecise. Wilson intervals do not adjust for subject clustering.')},
  {caption:t('灰虚线为全部干预，零线为均不干预。','Gray dashed line denotes treat-all. Zero denotes treat-none.'),read:t('展示阈值 0.01 至 ','Threshold range 0.01 to ')+n(max,2),conclusion:t('在同一阈值比较模型与两种参照策略。','Compare models and reference strategies at the same threshold.'),limit:t('阈值范围用于描述，不能据此选择干预。','The descriptive range does not justify a treatment choice.')}]
 function panel(i){
   const [name,xname,yname,note]=specs[i]
   return {name,note,w:494,h:322,caption:notes[i].caption,draw:w=>{
     const x=i===3?axisRange([],{fixed:[0,max],ticks:[0,.25,.5,.75,1].map(v=>v*max)}):uni
     const y=i===3?axisRange([],{fixed:[yMin*1.06,yMax*1.09]}):uni
     const {X,Y,bg,fg}=axes({L:i===3?83:68,R:w-17,T:60,B:271,x,y,xname,yname,grid:true,yzero:true})
     let z=bg
     if(i===3)z+=trace(q.dca.filter(a=>a[0]<=max).map(([a,c,b])=>[X(a),Y(b)]),rule,1.8,'5 4')
     else z+=seg(X(0),Y(i===1?rate:0),X(1),Y(i===1?rate:1),rule,1.4,'5 4')
     metrics.forEach((m,j)=>{
       const k=col[j],left=80+170*j
       z+=seg(left,39,left+23,39,k,2.5,dash(j))+glyph(left+29,44,names[j],13)
       if(i===2){
         for(const a of m.cal){
           const x=X(a.pred)
           z+=tip('n = '+a.n+' · '+n(a.obs),ciV(x,Y(a.hi),Y(a.lo),k,1.3,4)+mark(x,Y(a.obs),k,j,4.4))
         }
       }else{
         const data=i===0?m.roc:i===1?m.pr:m.dca.filter(a=>a[0]<=max)
         z+=trace(data.map(d=>[X(d[0]),Y(d[1])]),k,2.15,dash(j))
       }
     })
     return z+fg
   }}
 }
 const caption=delta?t('两模型使用相同的留出记录与基线特征。指标右上角为 TabPFN。','The same holdout and predictors are used for both models. Corner metrics refer to TabPFN.'):t('图中为 TabPFN 在留出集的表现，未生成比较模型。','Holdout performance of TabPFN. No comparator was available.')
 const sim=r.source==='peri',limit=t('区间只描述固定模型在本留出集的波动，未计入重新拟合和选择变量的影响。','Intervals reflect a fixed predictor on the holdout. They exclude refitting and feature selection.')
 return attachNotes(plate({v,title:main,subtitle:'n = '+s.test+'    '+t('事件','Events')+' = '+s.eventsTest+'    '+attribution,rows:[[panel(0),panel(1)],[panel(2),panel(3)]],sim,refs,caption}),v,
 {read:'TabPFN v2 · AUROC '+interval(q,'auc')+' · AP '+n(q.ap)+' · Brier '+n(q.brier),
 conclusion:delta?t('与 Logistic 的 AUROC 配对差值为 ','Paired AUROC difference versus logistic regression ')+interval(delta,'auc'):t('本次仅报告单模型。','Only the TabPFN result is available.'),limit},notes,sim,t('仅用于研究，不用于个体诊疗。','For research only. No individual care decisions.'))
}

function results(r,fig,v){
 const {summary:s,metrics,delta,valid,rep}=r,small=s.eventsTest<30||s.test-s.eventsTest<30
 const summary=stats([[t('开发记录','Development'),s.train],[t('留出记录','Holdout'),s.test],[t('留出事件','Holdout events'),s.eventsTest],[t('入模特征','Features'),s.cols]])
 const row=(m,i)=>[names[i]||'Δ',...['auc','ap','brier'].map(k=>interval(m,k))]
 const message=t('差值为 TabPFN 减 Logistic。AUROC、AP 越大越好，Brier 越小越好。','Differences are TabPFN minus logistic regression. Higher AUROC and AP and lower Brier are better.')
 const warn=delta?.ci.auc&&delta.ci.auc[0]<=0&&delta.ci.auc[1]>=0?t('AUROC 差值区间包含 0，本次比较不足以区分两者表现。','The AUROC difference interval includes zero. This comparison cannot distinguish their performance.'):''
 return `<section class="lx-panel"><div class="lx-between"><h2>03　${t('留出集评估','Holdout evaluation')}</h2><small>${n(r.ms/1000,1)} s · ${attribution}</small></div>
 ${summary}<p>${t('结局','Outcome')}　${h(s.outcome)} = ${h(s.positive)}　·　${t('开发事件','Development events')} ${s.eventsTrain}　·　${t('结局缺失排除','Missing outcomes excluded')} ${s.excluded}　·　${s.id?t('独立编号','Distinct IDs')+' '+s.groupTrain+' / '+s.groupTest:t('按行划分','Split by row')}</p>
 ${s.split?hint(t('留出分组','Held-out stratum')+' · '+s.split+' = '+s.heldout):''}
 ${small?hint(t('留出组至少有一类少于 30 条，估计不稳定。请同时检查区间和校准。','Fewer than 30 records in a holdout class. Estimates may be unstable. Inspect intervals and calibration.'),true):''}
 ${table([t('模型','Model'),'AUROC (95% CI)','AP (95% CI)','Brier (95% CI)'],[...metrics.map(row),...(delta?[row(delta,2)]:[])],'class="tp-metrics"')}
 <p>${delta?message:t('Logistic 比较项超过 192 个参数或未收敛，未输出该比较。','The logistic comparator exceeded 192 parameters or failed to converge. No comparison was produced.')} ${warn}</p>
 <small>${t('在留出集按独立编号或行做配对重抽样，报告 95% 百分位区间。有效次数','Paired holdout bootstrap of subjects or rows, 95% percentile intervals. Valid draws')} ${valid} / ${rep}${valid<rep*.8?t('，有效比例不足 80%，区间不报告。','. Under 80% valid draws. Intervals omitted.'):''}</small>
 <h3>${t('预设分类阈值','Prespecified cutoff')}　${s.cutoff}</h3>
 ${table([t('模型','Model'),'TP','FP','TN','FN',t('敏感度','Sensitivity'),t('特异度','Specificity'),t('阳性预测值','PPV')],metrics.map((m,i)=>[names[i],m.tp,m.fp,m.tn,m.fn,n(m.sensitivity),n(m.specificity),n(m.ppv)]),'class="tp-counts"')}
 ${!metrics[0].tp&&!metrics[0].fp?hint(t('按这个阈值，TabPFN 没有判出阳性，阳性预测值无法估计。请勿依据本组结果事后选阈值。','TabPFN predicted no positives at this cutoff. PPV is undefined. Do not choose a cutoff from this holdout.'),true):''}
 <details><summary>${t('缺失、未见类别与剔除字段','Missing values, unseen categories and exclusions')}</summary>${table([t('字段','Field'),t('分类水平','Levels'),t('开发缺失','Missing in development'),t('留出缺失','Missing in holdout'),t('未见类别','Unseen')],s.report.map(f=>[f.variable,f.levels||'—',f.missingTrain,f.missingTest,f.unseen]))}
 ${s.skipped.length?hint(t('开发集缺失或常数列，已排除','Unavailable or constant in development')+' · '+s.skipped.join(' / ')):''}</details>
 <div class="lx-controls">${b('package',t('导出核查包','Export audit ZIP')+' ↓',true)}${b('scores',t('单独下载留出预测','Holdout predictions')+' ↓')}</div>
 <small>${t('核查包仅含汇总结果、分析设置与图版。预测 CSV 包含行序号、标签和概率，请仅在获准的本机保存。','The ZIP contains summary results, settings and figures. The separate CSV contains row indices, labels and scores. Store only on an authorized device.')}</small>
 </section>${artSection(fig,v)}`
}
export async function mount(main,ctx){
 styleSheet();styleSheet('clinical-art');styleSheet('clinic')
 const el=document.createElement('div');el.className='lx tp-study rl-study';el.setAttribute('translate','no');main.replaceChildren(el)
 const fromLibrary=location.hash==='#models/tabpfn',entry=location.hash
 const seed=receive('tabpfn'),$=s=>el.querySelector(s),view={tone:'auto',language:'auto',layout:'journal',zoom:'100'}
 let c=seed?.cohort||activeCohort(),report,fig,work=null,stage='',message='',rev=0,loading=false
 const o={seed:42,positive:'',fraction:.25,cutoff:.5,split:'',site:''}
 const choices=()=>c?.fields.find(f=>f.role==='y')?.values||[]
 function resetEvent(){o.positive=choices().includes('1')?'1':''}
 resetEvent()
 const guard=()=>{if(!report||c.revision!==report.revision)throw Error(t('请先运行模型。','Run the model first.'));return fig}
 function output(){
   const box=$('[data-output]')
   if(!box)return
   if(!report){box.innerHTML='';return}
   fig=graphic(report,view)
   box.innerHTML=results(report,fig,view)
 }
 function update(){
   const bar=$('[data-status]');if(!bar)return
   bar.innerHTML=message?hint(message,true):work||loading?`<div class="tp-live"><span>${h(stage)}</span>${work?b('stop',t('停止计算','Cancel')):''}</div>`:''
 }
 function clear(){
   rev++;if(work){work.terminate();work=null}
   report=fig=null;message='';stage='';loading=false
   if($('fieldset'))$('fieldset').disabled=false
   output();update()
 }
 function fail(code){
   message=problem(code);update();$('[data-status]')?.scrollIntoView({block:'nearest'})
 }
 function render(){
   const fl=c?.fields||[],x=fl.filter(f=>f.role==='x').length,ys=choices(),split=fl.filter(f=>!['x','y','id'].includes(f.role)&&f.unique>=2&&f.unique<=40)
   if(!split.some(f=>f.key===o.split))o.site=o.split=''
   const sites=split.find(f=>f.key===o.split)?.values||[]
   const included=c?c.rows.length-(fl.find(f=>f.role==='y')?.missing||0):0
   const size=footprint(included,Math.floor((1-o.fraction)*included),x)
   el.innerHTML=`<div class="lx-head"><div><div class="lx-kicker">${fromLibrary?t('模型库　/　预训练模型','MODEL LIBRARY　/　PRETRAINED MODELS'):t('临床研究　/　预测风险','CLINICAL STUDIES　/　PREDICTION')}</div><h1>TabPFN <span>v2</span></h1><p>${t('使用冻结权重做二分类，在同一留出集与 Logistic 回归比较。','Evaluate a frozen binary classifier alongside logistic regression on a shared holdout.')}</p><strong class="tp-credit">${attribution}</strong></div>
   <div class="lx-controls"><a class="lx-button" href="${fromLibrary?'#models':'#clinic'}">← ${fromLibrary?t('返回模型库','Back to models'):t('返回临床研究','Back to clinical studies')}</a><a class="lx-button" href="#benchmark">${t('多模型比较','Compare models')}</a><a class="lx-button" href="${fromLibrary?'#clinic':'#models'}">${fromLibrary?t('临床研究','Clinical studies'):t('模型库','Model library')}</a></div></div>
   <fieldset class="tp-input" ${work||loading?'disabled':''}>
   <section class="lx-panel"><div class="lx-between"><h2>01　${t('队列与预测时点','Cohort and prediction time')}</h2><small>${t('在此设备计算','Runs on this device')}</small></div>
   <div class="lx-controls">${b('import',t('导入去标识表格','Import de-identified data')+' ↑',true)}<input type="file" name="file" accept=".csv,.tsv,.txt,.xlsx" hidden>
   ${b('heart',t('Cleveland 心脏病 · 303','Cleveland · 303'))}${b('peri',t('围术期模拟 · 840','Surgical simulation · 840'))}${c?b('clear',t('清除共享队列','Clear shared cohort')):''}</div>
   ${c?`<div class="tp-summary"><b>${h(cohorts()[c.source]?.label||c.name)}</b> <span>${c.rows.length} × ${fl.length}　·　Y　${h(roleKey(c,'y')||'—')}　·　X　${x}</span></div>
   ${cohorts()[c.source]?hint(cohorts()[c.source].hint):hint(t('在字典中选择一个结局 Y 和预测时点已知的基线 X。重复就诊请标记去标识个体编号，避免跨组。','Choose one Y and baseline X fields available at prediction time. Assign a coded ID to keep repeat visits together.'))}
   <details data-dictionary ${!x||!ys.length?'open':''}><summary>${t('设置结局、特征与个体编号','Assign outcome, features and subject ID')}　·　${fl.length}</summary>${dictionaryPanel(c)}<div class="lx-controls">${b('dict',t('导出字典','Export dictionary'))}</div></details>
   ${flag('ack',t('已核对去标识化、预测时间和重复个体。未使用事后信息。','I checked de-identification, timing and repeated subjects, and excluded future information.'),c.ack)}`:
   `<p>${t('支持 CSV、TSV 及 XLSX。也可以直接选用公开队列，先检查字段和正类。','Import a CSV, TSV or XLSX, or choose a public cohort. Check the fields and positive event first.')}</p>`}</section>
   ${c?`<section class="lx-panel"><h2>02　${t('预设评估方案','Evaluation plan')}</h2><div class="lx-grid tp-grid">
   ${select('positive',t('正类事件','Positive event'),[['',t('请选择','Choose')],...ys.map(a=>[a,a])],o.positive)}
   ${select('split',t('划分依据','Partition'),[['',t('按事件分层随机留出','Stratified random holdout')],...split.map(f=>[f.key,f.key])],o.split)}
   ${o.split?select('site',t('完整留出分组','Hold out stratum'),[['',t('请选择','Choose')],...sites.map(v=>[v,v])],o.site):select('fraction',t('留出比例','Holdout fraction'),[[.2,'20%'],[.25,'25%'],[.3,'30%']],o.fraction)}
   ${field('cutoff',t('分类阈值','Cutoff'),o.cutoff,'type="number" min=".001" max=".999" step=".01"')}
   ${field('seed',t('划分与重抽样种子','Split and bootstrap seed'),o.seed,'type="number" min="0" max="2147483647" step="1"')}</div>
   <p>${t('如需整中心留出，请将中心字段设为「暂不使用」，再从划分依据中选择。列出 2–40 个水平的字段。未设置编号时按行划分。','For a site holdout, mark the site field unused, then choose it under Partition. Fields with 2–40 levels are listed. Without IDs, rows are treated as independent.')}</p>
   ${x&&ys.length?hint(t('有结局记录','Labeled rows')+' '+included+'　·　'+t('预计向量数','Estimated tokens')+' '+size.tokens.toLocaleString('en')+' / 32,000',size.tokens>32000||x>64||included>5200):''}
   <div class="lx-controls">${b('run',t('运行留出评估','Run holdout evaluation')+' →',true)}<small>${t('首次载入约 29 MB，后续仅在本页内存中使用队列。','Initial download ~29 MB. The cohort stays in memory.')}</small></div></section>`:''}
   </fieldset><div role="status" data-status></div><div data-output></div>
   <section class="lx-panel"><h2>${t('计算方法与适用范围','Methods and scope')}</h2>
   <p>${t('采用原版 TabPFN v2 分类权重的单成员配置，温度 0.9。仅用开发集编码类别，未见类别按缺失处理。模型内使用缺失标记和训练均值。比较模型使用独热编码、开发集均值填补与标准化、L2 惩罚 C = 1。','Original TabPFN v2, single member, temperature 0.9. Training categories are encoded before inference. Unseen levels become missing. The encoder uses missingness indicators and training means. Logistic regression uses one-hot categories, training means and scaling, L2 with C = 1.')}</p>
   <p>${t('本页限 5,200 条有标签记录，开发集不超过 4,096 条，至多 64 个特征、32,000 个向量。计算量按记录数 ×（特征对数向上取整 + 1）估计。结局缺失记录单列，超限不会截取前几行。','Limits of 5,200 labeled rows, 4,096 development records, 64 predictors and 32,000 tokens. Tokens = rows × (ceil(features / 2) + 1). Missing outcomes are counted separately. No automatic truncation.')}</p>
   <p>${t('推理时需要开发队列作为上下文，因此仅导出评估结果。请勿将留出表现用作临床诊断或给药建议。','The development cohort is needed as context at inference. Only evaluation results are exported. No diagnosis or dosing advice.')}</p>
   ${sources(refs)}</section>`
   output();update()
 }

 async function load(task){
   clear();const mark=rev;loading=true;stage=t('正在核对表格…','Checking the table…');render()
   try{
     const next=await task()
     if(mark!==rev||!el.isConnected)return
     c=next;setCohort(c);o.split=o.site='';resetEvent()
   }catch(e){if(mark===rev)message=e.message}
   finally{if(mark===rev){loading=false;render()}}
 }
 function run(){
   clear()
   const pre=prepare(c,o),{input,summary,indices,testGroups,truth}=pre
   const mark=rev,start=performance.now(),revision=c.revision
   try{work=new Worker(new URL('./tabpfn-kernel.mjs?v=e268544052fa96',import.meta.url),{type:'module'})}
   catch{fail('worker');return}
   stage=t('正在载入并校验权重…','Loading and verifying weights…')
   $('fieldset').disabled=true;update()
   const stop=()=>{work?.terminate();work=null;$('fieldset').disabled=false;stage='';update()}
   work.onerror=e=>{if(mark!==rev)return;e.preventDefault?.();stop();fail('worker')}
   work.onmessage=({data:a})=>{
      if(mark!==rev||!el.isConnected||revision!==c.revision){if(mark===rev)stop();return}
      if(a.error){stop();fail(a.error);return}
      if(a.result){
        stop();report={...a.result,summary,truth,indices,revision,source:c.source,ms:performance.now()-start}
        output();$('[data-output]').scrollIntoView({block:'start'});return
      }
      stage=a.pack?t('模型文件已校验','Verified model files')+' '+a.pack+' / 2':a.layer?t('正在计算第','Computing layer')+' '+a.layer+' / 12 '+t('层',''):t('正在比较模型与重抽样…','Comparing models and resampling…')
      update()
   }
   try{work.postMessage({input,summary,truth,testGroups},[input.X.buffer])}catch{stop();fail('worker')}
 }
 function download(){
    const p=guard(),{summary,metrics,rep,valid,delta,base,source,ms}=report
    const curves=metrics.flatMap((a,i)=>['roc','pr','dca'].flatMap(k=>a[k].map(z=>({model:names[i],curve:k,x:z[0],y:z[1],treat_all:z[2]??''}))))
    const bins=metrics.flatMap((a,i)=>a.cal.map(z=>({model:names[i],...z})))
    const files={...artPackage(p),'evaluation.json':JSON.stringify({config,source:cohorts()[source]?source:'user',summary,models:names.slice(0,metrics.length),metrics,rep,valid,delta,base,ms,refs},null,2),'curves.csv':csv(curves),'calibration.csv':csv(bins),'methods.txt':attribution+'\n'+refs.map(a=>a.join(' ')).join('\n')+'\n'+t('仅供研究。评估集按编号或行重抽样。','Research use only. Subjects or rows were bootstrapped in the holdout.')}
    save('ResearchLab-TabPFN.zip',zip(files),'application/zip')
 }
 const acts={...artButtons(ctx,guard,()=>'TabPFN-v2',()=>attribution),
   import:()=>$('input[type=file]').click(),heart:()=>load(()=>example('heart')),peri:()=>load(()=>example('peri')),dict:()=>downloadDict(c),
   clear:()=>{clear();c=null;setCohort(null);resetEvent();render()},run,stop:()=>{clear();fail(t('已停止，未保留部分结果。','Stopped. Partial results were discarded.'))},
   package:download,scores:()=>{guard();save('TabPFN-holdout.csv',csv(report.indices.map((row,i)=>({data_row:row,observed:report.truth[i],TabPFN:report.scores[0][i],Logistic:report.scores[1]?.[i]??''}))),'text/csv')}
 }
 useButtons(el,{warn:fail},acts)
 el.oninput=e=>{const a=e.target;if(a.type==='number'){clear();o[a.name]=a.value===''?NaN:+a.value}}
 el.onchange=e=>{
   const a=e.target,k=a.name
   if(optionsChanged(a,view)){output();return}
   if(a.type==='file'){const f=a.files[0];a.value='';if(f)load(()=>readFile(f));return}
   if(!c)return
   if(k==='ack'){clear();c.ack=a.checked;return}
   if(a.hasAttribute('data-role')||a.hasAttribute('data-type')){
      const y=roleKey(c,'y'),scroll=$('.cl-dict'),top=scroll?.scrollTop,left=scroll?.scrollLeft
      clear();dictChange(c,a);if(y!==roleKey(c,'y'))resetEvent()
      render();$('[data-dictionary]').open=true;$('.cl-dict').scrollTop=top;$('.cl-dict').scrollLeft=left
      return
   }
   if(!Object.hasOwn(o,k)||a.type==='number')return
   clear();o[k]=k==='fraction'?+a.value:a.value;if(k==='split'){o.site='';render()}
 }
 listenWhileMounted(el,render)
 window.addEventListener('hashchange',function leave(){if(!el.isConnected||location.hash!==entry){rev++;work?.terminate();window.removeEventListener('hashchange',leave)}})
 render();if(seed?.file)await load(()=>readFile(seed.file))
}
