import {t,h,n,field,area,select,items,save,styleSheet,listenWhileMounted,useButtons} from './labkit.mjs?v=e268544052fa96'
import {receive} from './handoffs.mjs?v=e268544052fa96'
import {activeCohort,setCohort,example,cohorts,readFile,roleKey,dictionaryPanel,dictChange,downloadDict,raiseTransfer} from './clinical-core.mjs?v=e268544052fa96'

const paths=()=>[
  {k:'prediction',tag:'01   /   PREDICTION',title:t('预测风险','Predict risk'),lead:t('哪些人更可能发生结局？','Who is likely to experience the outcome?'),desc:t('明确预测时点 → 训练与调参 → 校准、区分度及临床净获益。','Set a prediction time, train and tune, then assess calibration, discrimination and net benefit.'),tools:[
   ['benchmark',t('多模型比较','Compare models'),t('统一划分 · ROC、PR、校准与 DCA','Shared splits · ROC, PR, calibration and DCA')],
   ['open/clinical',t('单模型训练与保存','Train and save'),t('保留训练流程与预测器','Save a fitted pipeline and prediction model')],
   ['stack',t('堆叠模型','Stacking'),t('折外预测与二层融合','Out-of-fold predictions and meta-learner')],
   ['tabpfn',t('TabPFN 表格基础模型','TabPFN classifier'),t('同组比较与整中心留出','Paired and site holdout')+' · Built with PriorLabs-TabPFN'],
   ['moe',t('MoE 混合专家','Mixture of experts'),t('门控特征、专家分工与独立留出表现','Gating variables, expert use and holdout performance')],
   ['deep',t('表格深度学习','Deep learning'),t('网络结构、早停与学习曲线','Network, early stopping and learning curves')],
   ['tuning',t('自动调参','Hyperparameter tuning'),t('训练折内搜索与独立留出','Search within development folds')],
   ['calculators',t('临床网页计算器模板','Clinical calculator templates'),t('8 种交互模板、SHAP 解释及独立网页部署','8 interactive templates, SHAP and static deployment')],
   ['nomogram',t('列线图与网页计算器','Nomogram and web calculator'),t('从系数、已训练模型或手动输入开始','Use coefficients, trained models or manual input')],
   ['biofig/roc',t('时间依赖 ROC','Time-dependent ROC'),t('右删失结局、多时点评估与置信区间','Right censoring, multiple horizons and uncertainty')],
   ['registry',t('模型登记与复核','Model registry'),t('查阅模型与可用条件','Inspect models and their intended use')]]},
  {k:'association',tag:'02   /   ASSOCIATION',title:t('分析关联','Estimate associations'),lead:t('调整协变量后，关联有多大？','How large is the adjusted association?'),desc:t('按临床依据分层纳入变量，比较同一分析样本上的粗模型与预设主模型。','Specify blocks on clinical grounds. Compare crude and adjusted models on a common sample.'),tools:[
   ['adjust',t('分层调整回归','Sequential adjustment'),t('粗模型与 Model 1–3 · OR、RR、β、HR','Crude and Models 1–3 · OR, RR, β, HR')],
   ['open/stats',t('基线与组间比较','Descriptive statistics'),t('分布、效应量与组间检验','Distributions, effect sizes and group tests')],
   ['open/advanced',t('多变量回归','Multivariable regression'),t('线性、Logistic、方差分析与相关矩阵','Linear and logistic models, ANOVA and correlations')],
   ['open/survival',t('生存与事件分析','Survival and events'),t('Kaplan–Meier、Log-rank 与 Cox','Kaplan–Meier, log-rank and Cox')],
   ['rstats',t('R 统计复核','R cross-check'),t('独立运行检验、趋势与回归','Rerun tests, trends and regression')]]},
  {k:'effects',tag:'03   /   CAUSAL EFFECTS',title:t('评估干预效果','Estimate treatment effects'),lead:t('同一人群采用不同策略，结局会怎样？','How would outcomes change across strategies?'),desc:t('先写明对照、时间零点与目标人群，再核对混杂、重叠和效应异质性。','Prespecify comparators, time zero and target population. Check confounding, overlap and heterogeneity.'),tools:[
   ['causal',t('因果推断与平衡诊断','Causal inference and balance'),t('倾向评分加权与匹配 · ATE、ATT、ATO','Propensity weighting and matching · ATE, ATT, ATO')],
   ['forest',t('因果森林','Causal forest'),t('诚实分样 · 条件效应与留出验证','Honest splits · CATE and held-out evaluation')],
   ['causalml',t('因果机器学习','Causal machine learning'),t('DoubleML、交叉拟合与双重稳健估计','DoubleML, cross-fitting and doubly robust estimation')],
   ['mediation',t('中介分析','Mediation analysis'),t('自然效应分解 · 交互作用与敏感性分析','Natural effects, interaction and sensitivity analysis')],
   ['trial',t('目标试验模拟','Target trial emulation'),t('序贯入组 · ITT 与依方案风险曲线','Sequential eligibility · ITT and per-protocol risk')]]},
  {k:'longitudinal',tag:'04   /   LONGITUDINAL',title:t('纵向与轨迹','Longitudinal studies'),lead:t('同一个人如何随时间变化？','How does each person change over time?'),desc:t('对齐随访时间，比较滞后路径与潜在轨迹，核验分组稳定性。','Align follow-up, compare lagged paths and trajectories, and assess cluster stability.'),tools:[
   ['clpm',t('交叉滞后面板模型','Cross-lagged models'),t('CLPM 与 RI-CLPM · 跨期约束','CLPM vs RI-CLPM · equality constraints')],
   ['growth',t('潜在增长曲线','Latent growth curves'),t('潜截距、斜率与二次增长','Intercepts, slopes and quadratic change')],
   ['trajectory',t('GBTM 与潜轨迹','GBTM and mixtures'),t('多类曲线 · 归类概率与误分风险','Mixtures and posterior uncertainty')],
   ['kmeans',t('K-Means 聚类','K-means clustering'),t('轨迹与普通特征 · 重抽样稳定性','Profiles or features · bootstrap stability')]]}
]
function curve(i){
 const dot=(x,y,r=3,c='#4057b5')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="white" stroke-width="1.1"/>`
 const icon=[`<path d="M9 4V58H119" stroke="#b2bddd"/><path d="M9 58L114 6" stroke="#96a9d4" stroke-dasharray="4 4"/><path d="M9 58Q18 20 49 15T116 5L116 12Q79 16 57 21T9 58Z" fill="#e1e8ff" stroke="none"/><path d="M9 58Q24 25 52 18T116 8" stroke-width="2"/>${[[19,40],[32,28],[53,18],[80,13],[108,9]].map(q=>dot(...q)).join('')}`,
 `<path d="M58 1V62" stroke="#aab6d7" stroke-dasharray="3 3"/>${[[15,53,91],[25,61,106],[20,49,77],[30,46,61]].map(([a,b,c],j)=>`<path d="M${a} ${10+j*14}H${c}m-1 -3v6M${a} ${7+j*14}v6"/>${dot(b,10+j*14,4,j===3?'#ba573d':'#5368bd')}`).join('')}`,
 `<path d="M8 33H29Q41 33 48 21T68 9H109M29 33Q41 33 48 45T68 57H109" stroke-width="1.8"/><path d="M63 9Q72 9 76 17T89 25H109M63 57Q72 57 76 49T89 41H109" stroke="#9dadde" stroke-width="1.8"/>${[[10,33],[40,33],[65,9],[65,57],[109,9],[109,25],[109,41],[109,57]].map(([x,y],j)=>dot(x,y,j<4?4.8:3.8,j>5?'#ba573d':'#4057b5')).join('')}`]
 icon.push(`<path d="M6 3V60H120" stroke="#b2bddd"/><path d="M10 52C35 48 53 30 70 24S94 18 114 8" stroke-width="2.1"/><path d="M10 12C47 13 66 48 114 52" stroke="#c1644a" stroke-width="1.9"/><path d="M10 35C43 21 60 44 114 30" stroke="#8d86c0" stroke-dasharray="5 3" stroke-width="1.7"/>${[10,45,79,114].map((x,j)=>dot(x,[52,37,21,8][j])+dot(x,[12,20,40,52][j],3,'#c1644a')).join('')}`)
 return `<svg viewBox="0 0 124 66" fill="none" aria-hidden="true" stroke="#425bb1" stroke-linecap="round" stroke-width="1.45">${icon[i]}</svg>`
}
export function references(){
 const refs=[
 ['TRIPOD+AI','BMJ · 2024',t('研究人群、预测变量、校准与验证','Population, predictors, calibration and validation'),'https://www.bmj.com/content/385/bmj-2023-078378'],
 ['STROBE','PLoS Medicine · 2007',t('混杂因素、缺失与调整依据','Confounding, missingness and covariate rationale'),'https://doi.org/10.1371/journal.pmed.0040296'],
 ['TARGET','JAMA · 2025',t('目标试验方案和观察数据实现逐项对应','Map the target trial protocol to observed data'),'https://jamanetwork.com/journals/jama/fullarticle/2837724'],
 [t('倾向评分','Propensity scores'),'BMJ · 2019',t('重叠、平衡、加权和匹配诊断','Overlap, covariate balance, weighting and matching'),'https://www.bmj.com/content/367/bmj.l5657'],
 [t('治疗效应异质性','Heterogeneity'),'NeurIPS · 2022',t('使用已知真值评估效应修饰因素','Check effect modifiers against simulation truth'),'https://papers.nips.cc/paper/2022/file/4fd7b4ed13f78b9ba7afcd9d01615896-Paper-Datasets_and_Benchmarks.pdf'],
 [t('反事实验证','Counterfactual validation'),'ICML · 2018',t('区分结局预测和反事实评估','Distinguish outcome prediction from causal evaluation'),'https://proceedings.mlr.press/v80/alaa18a.html']]
 return `<section class="cl-references"><div class="lx-between"><h2>${t('设计与报告依据','Design and reporting references')}</h2><small>${t('方法学参考与研究示例，不能替代临床验证。','Methodological references and examples. Clinical validation is still required.')}</small></div><div>${refs.map(([title,j,why,link])=>`<a href="${link}" rel="noopener noreferrer" target="_blank"><small>${j} ↗</small><strong>${title}</strong><span>${why}</span></a>`).join('')}</div></section>`
}
export async function mount(main,ctx){
 styleSheet()
 main.innerHTML='<div translate="no" class="lx cl-shell"></div>'
 const root=main.firstChild,seed=receive('clinic')
 let c=activeCohort(),show=!!(seed?.file||seed?.fabric),notice='',loading=false
 function render(){
 const routes=paths(),samples=cohorts()
 const shared=key=>c&&['tabpfn','causal','causalml','forest','mediation','trial','clpm','growth','trajectory','kmeans','benchmark','adjust','open/clinical','stack','deep','tuning','moe','open/advanced','open/stats','open/survival'].includes(key)
 root.innerHTML=`<div class="lx-head"><div><div class="lx-kicker">RESEARCHLAB　/　CLINICAL STUDIES</div><h1>${t('临床研究','Clinical studies')}</h1><p>${t('从研究问题出发，同一队列可用于不同分析。','Choose a question. Reuse the cohort and review roles for each analysis.')}</p></div><div class="lx-controls"><a href="#harmonize" class="lx-button">${t('多中心预处理','Preprocessing')} →</a><a href="#baseline" class="lx-button">${t('基线特征表','Table 1')} →</a><a href="#fabric" class="lx-button">${t('多源数据编织','Link data sources')} →</a><a href="#models/validate" class="lx-button">${t('独立验证','Validate models')}</a><a href="#registry" class="lx-button">${t('模型库','Model library')}</a><a href="#trained" class="lx-button">${t('训练记录','Training history')}</a><a href="#history" class="lx-button">${t('分析记录','History')}</a></div></div>
 <section class="cl-cohort"><div class="cl-dataset"><div class="cl-data-icon"><svg viewBox="0 0 32 32" width="28" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="4" y="5" width="24" height="22" rx="3"/><path d="M4 12h24M4 19h24M12 12v15M21 12v15"/></svg></div><div><b>${c?h(samples[c.source]?.label||c.name):t('共享研究队列','Shared study cohort')}</b><small>${c?`${c.rows.length} ${t('行','rows')} · ${c.fields.length} ${t('列','fields')}　${c.hash.slice(0,8)}`:t('可直接选择下方工具试用，也可先导入数据。','Start with an example in any tool, or import a table.')}</small></div></div>
 <div class="lx-controls"><button data-act="show" aria-expanded="${show}">${c?t('检查变量','Review fields'):t('选择示例','Choose example')} ${show?'−':'＋'}</button><button class="lx-primary" data-act="import">${t('导入队列','Import cohort')} ↑</button><input type="file" accept=".csv,.txt,.tsv,.xlsx" hidden id="cl-open"/>${c?`<button data-act="clear">${t('清除队列','Clear cohort')}</button>`:''}</div></section>
 ${c?.lineage?`<div class="lx-info">${t('多源队列','Linked cohort')} · ${c.lineage.sources.length} ${t('个来源','sources')}　/　SHA-256　${h(c.lineage.csv_sha256.slice(0,14))}　<button type="button" data-act="lineage">${t('来源与映射','Source mapping')} ↓</button></div>`:''}
 ${notice?`<div class="lx-warning" role="alert">${h(notice)}</div>`:''}
 ${show?`<section class="lx-panel"><div class="lx-between"><h2>${t('选择数据或检查字段','Choose data or review fields')}</h2><a href="${new URL('./samples/clinical-sources.txt',import.meta.url).href}" target="_blank" rel="noopener">${t('样本来源和许可','Sources and licenses')} ↗</a></div><div class="cl-samples">${Object.entries(samples).map(([k,v])=>`<button data-act="sample" data-key="${k}" aria-pressed="${c?.source===k}"><small>${v.count}</small>${h(v.label)}</button>`).join('')}</div>
 ${c?`<p class="lx-info">${h(samples[c.source]?.hint||t('只在本页内存中共享，请检查敏感字段与各变量的测量时点。','Shared in this tab only. Review sensitive fields and measurement timing.'))}</p>
 <div class="lx-grid">${field('question',t('主要研究问题','Primary question'),c.question,'maxlength="400"')}${field('timeZero',t('入组或预测时点','Entry or prediction time'),c.timeZero,'maxlength="260"')}</div>
 <div class="lx-gap">${dictionaryPanel(c)}</div>
 <label class="lx-check"><input type="checkbox" name="ack" ${c.ack?'checked':''}/>${t('已去标识化，已核对研究人群和字段测量时间。','I checked de-identification, eligibility and measurement times.')}</label>
 <div class="lx-controls"><button data-act="show" class="lx-primary">${t('继续选择分析','Continue to analyses')} ↓</button><button data-act="dict">${t('导出字典','Export dictionary')}</button>${samples[c.source]?`<a class="lx-button" download href="${new URL('./samples/'+samples[c.source].file,import.meta.url).href}">${t('下载示例','Download example')}</a>`:''}</div>`:`<small>${t('支持 CSV、TSV、TXT 和 Excel，最多 25 万行、500 列、500 万格。','CSV, TSV, TXT or Excel. Up to 250,000 rows, 500 fields and 5 million cells.')}</small>`}</section>`:''}
 ${c&&!show?`<div class="cl-brief"><b>Y</b> ${h(roleKey(c,'y')||'—')}　 <b>W</b> ${h(roleKey(c,'w')||'—')}　 <b>X</b> ${c.fields.filter(f=>f.role==='x').length}　 ${t('基线候选 · 选择分析时再次确认。','baseline candidates · recheck for each method.')}</div>`:''}
 <div class="cl-shortcuts">${routes.map((p,i)=>`<button data-act="jump" data-to="${i}">${h(p.title)}</button>`).join('')}</div><div class="cl-routes">${routes.map((path,i)=>`<article><div class="cl-cover"><div class="lx-kicker">${path.tag}</div>${curve(i)}<h2>${path.title}</h2><strong>${path.lead}</strong><p>${path.desc}</p></div>
 <div class="cl-methods">${path.tools.map(([key,title,sub],j)=>{
 const a=shared(key)?'button':'a',att=shared(key)?`data-act="transfer" data-key="${key}"`:`href="#${key==='tabpfn'?'clinic/tabpfn':key}"`
 return `<${a} ${att} class="cl-route ${j===0?'cl-first':''}"><span><b>${title}</b><small>${sub}</small></span><i aria-hidden="true">${['nomogram','stack','deep','tuning','moe'].includes(key)?'↗':'→'}</i></${a}>`
 }).join('')}</div></article>`).join('')}</div>
 <p class="cl-foot">${t('研究用途。预测模型的特征重要性不能说明干预效果。更换分析方法后须重新确认样本、时点及调整依据。','For research use. Prediction importance does not establish treatment benefit. Reconfirm population, timing and adjustment for each method.')}</p>${references()}`
 }
 async function set(promise){
 if(loading)return
 loading=true;root.setAttribute('aria-busy','true')
 try{c=await promise;setCohort(c);show=true;notice=''}catch(e){notice=e.message}
 finally{loading=false;root.removeAttribute('aria-busy');render()}
 }
 useButtons(root,ctx,{lineage:()=>save('ResearchLab-source-mapping.json',JSON.stringify(c.lineage,null,2),'application/json'),jump:b=>root.querySelectorAll('.cl-routes article')[+b.dataset.to]?.scrollIntoView({block:'start',behavior:'smooth'}),show(){show=!show;render()},sample:b=>set(example(b.dataset.key)),import:()=>root.querySelector('#cl-open').click(),clear(){setCohort(c=null);notice='';render()},dict:()=>downloadDict(c),transfer:b=>{
   const key=b.dataset.key
   if(key.startsWith('open/')&&key!=='open/clinical'){
     if(!c.ack)throw Error(t('请先在检查变量中确认数据。','Review the cohort first.'))
     const agent=key.split('/')[1]
     return ctx.analyze(agent,new File([c.text],c.name,{type:'text/plain'}),c.question||'',c.lineage||null)
   }
   return raiseTransfer(c,key,ctx)
 }})
 root.oninput=e=>{const k=e.target.name;if(c&&['question','timeZero'].includes(k)){c[k]=e.target.value;c.revision++}}
 root.onchange=e=>{const el=e.target;if(el.id==='cl-open'&&el.files[0])return set(readFile(el.files[0]));if(!c)return;if(el.name==='ack'){c.ack=el.checked;c.revision++}else if(dictChange(c,el))render()}
 listenWhileMounted(root,render)
 render()
 if(seed?.file){

   await set(readFile(seed.file));if(c&&seed.question&&!notice){c.question=seed.question;render()}
 }

}
