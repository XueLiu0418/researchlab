import {t} from './labkit.mjs?v=e268544052fa96'
import {moduleLabels} from './module-labels.mjs?v=e268544052fa96'
import {methodIndex} from './method-index.mjs?v=e268544052fa96'
import {bank} from './validation-core.mjs?v=e268544052fa96'
import {calibrationReading,distributionReading} from './view-readings.mjs?v=e268544052fa96'
const families={"logistic":"Logistic 回归","l1":"L1 Logistic 回归","elastic":"弹性网 Logistic 回归","mle":"无惩罚 Logistic 回归","probit":"Probit 回归","cloglog":"互补双对数回归","lda":"收缩线性判别分析","qda":"正则二次判别分析","gaussian":"高斯朴素贝叶斯","cart":"CART 决策树","forest":"随机森林","extra":"极端随机树","boost":"梯度提升树","ada":"AdaBoost","mlp":"多层感知机","xgb":"XGBoost","lgbm":"LightGBM","cat":"CatBoost"};
const catalog=[
 ['nomogram','列线图与网页计算器','Nomogram · SVG · PNG · HTML · Cloudflare Pages','公开模型、回归系数、自主拟合与独立网页部署'],
 ['open/clinical','临床预测模型','Logistic · Probit · LDA/QDA · MLP · XGBoost · LightGBM · CatBoost','训练、保存与复用二分类模型'],
 ['benchmark','临床多模型比较','ANOVA F · AUROC · PR · AP · Brier · DCA','训练折内筛选与统一划分比较'],
 ['open/survival','生存分析','Kaplan–Meier · log-rank · Cox PH · Schoenfeld','生存曲线、风险比与比例风险假设'],
 ['open/advanced','回归与多变量分析','OLS · Logistic · PCA · K-means · Welch ANOVA · Pearson · BH','回归、降维、聚类及多重检验'],
 ['open/stats','常规统计分析','Welch t · Mann–Whitney · Kruskal–Wallis · Fisher · χ² · Spearman · Pearson','描述统计、组间比较与相关性'],
 ['open/rna','转录组分析','PCA · log CPM · FDR · Reactome','差异表达、配对分析与通路富集'],
 ['multiomics','多组学整合','PCA · Spearman · FDR','跨组学样本匹配和相关分析'],
 ['multimodal','多模态融合','Logistic · Early fusion · Late fusion · OOF','双视图特征融合和折外比较'],
 ['radiomics','影像组学','ROI · GLCM · NIfTI','形态、一阶统计与纹理提取'],
 ['reconstruct','三维重建与分割','Marching cubes · STL · NIfTI · 3D Slicer','阈值分割、连通域与网格重建'],
 ['gel','凝胶图像标注','ROI · Densitometry','条带标注与灰度定量'],
 ['gbd','人群健康与疾病负担','EAPC · DALY','分层趋势、变化率与年均变化'],
 ['burden','人群健康地图与预测','Moran · LISA · QCI · BAPC · INLA','空间聚集、质量指数与年龄时期队列外推'],
 ['meta','自动 Meta 分析','RR · OR · MD · Paule–Mandel · I²','合并效应、异质性与敏感性分析'],
 ['synthesis','Meta 文献提取','PDF · DOI · HR · RR · OR · CI','题录去重、原句定位与候选效应量核查'],
 ['evidence','证据检索与筛选','PubMed · DOI · PMID','文献检索、筛选和证据关联'],
 ['dynamics','分子动力学','XYZ · RMSD · RMSF','轨迹与几何变化分析'],
 ['docking','分子对接图','PDBQT · PDB','已有构象和口袋几何可视化'],
 ['cfd','CFD 流体模拟','CFD · Reynolds','二维流场演示与基准对照'],
 ['pulse','脉动血流模拟','Womersley · WSS','脉动血流与壁面剪切力'],
 ['vascular','变径血管与 COMSOL','Windkessel · COMSOL','血管顺应性和出口负载'],
 ['prep','数据编织与整理','CSV · XLSX · ID','按编号合表、质控与整理'],
 ['poster','学术海报','A0 · A1 · PDF · PPTX','将图表和研究结果排成海报']
];
for(const [key,[methods,zh,en]] of Object.entries(methodIndex)){
  const label=moduleLabels[key]
  if(label)catalog.push([key==='models'?'models/validate':key==='tabpfn'?'models/tabpfn':key,label[0],methods,zh,[label[1],en]])
}
const fmt=x=>Number.isFinite(x)?x.toFixed(3):'—';
const pct=x=>Number.isFinite(x)?(x*100).toFixed(1)+'%':'—';
const matching=(s,v)=>[s,window.LabLang?.en(s)||''].some(t=>t.toLowerCase().includes(v));
const metrics=['AUROC','AP','Brier ↓','准确率','敏感度','特异度','F1'];
const values=r=>[fmt(r.auc),fmt(r.ap),fmt(r.brier),pct(r.accuracy),pct(r.sensitivity),pct(r.specificity),fmt(r.f1)];
function calibration(c){
 const x=p=>22+p*126,y=p=>137-p*126;
 return `<svg class="rgCal" viewBox="0 0 163 158" role="img" aria-label="校准曲线"><path d="M22 11V137H148" stroke="#9daabc" fill="none"/>
  <path d="M22 137L148 11" stroke="#9ba8bf" stroke-dasharray="4 4"/>
  ${[0,.5,1].map(t=>`<text x="${x(t)}" y="151" text-anchor="middle">${t}</text><text x="15" y="${y(t)+3}" text-anchor="end">${t}</text>`).join('')}
  <polyline points="${c.map(b=>x(b.pred)+','+y(b.observed)).join(' ')}" stroke="#445dc5" stroke-width="1.7" fill="none"/>
  ${c.map(b=>`<circle cx="${x(b.pred)}" cy="${y(b.observed)}" r="3.7" stroke="#fff" fill="#2748bd"><title>n = ${b.n} · ${fmt(b.pred)} / ${fmt(b.observed)}</title></circle>`).join('')}</svg>`;
}
export async function mount(main,ctx){
 const {api,work,warn,e,ic,download}=ctx;
 const root=document.createElement('div');root.className='rgLibrary';main.replaceChildren(root);
 const $=id=>root.querySelector('#rg'+id),all=sel=>Array.from(root.querySelectorAll(sel));
 const grid=(heads,rows)=>`<div class="scroll"><table><thead><tr>${heads.map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 const summary=items=>`<div class="rgNumbers">${items.map(([t,v])=>`<div><small>${t}</small><strong>${v}</strong></div>`).join('')}</div>`;
 const data=await bank().then(a=>a.index).catch(()=>api('registry/list'));
 if(!root.isConnected)return;
 const {models,datasets}=data;
 let pick=models[0].id,mode='models',ticket=0;
 root.innerHTML=`<div class="bar"><a href="#home">${ic('left')} 返回工作台</a><a href="#trained">我的训练记录 ${ic('right')}</a></div>
  <div class="pagehead"><h1>模型库</h1><p>${models.length} ${t('个队列模型可直接推断。TabPFN 使用当前开发集作上下文，再到留出集上评估。','cohort models support direct scoring. TabPFN conditions on your development data for holdout evaluation.')}</p></div>
  <div class="rgHeader"><div class="rgTabs"><a class="btn" href="#models/validate">${t('独立队列验证','Validate models')} ↗</a><button id="rgModels" aria-pressed="true">预训练模型 <b>${models.length+1}</b></button>
  <button id="rgCatalog" aria-pressed="false">${t('方法与工具','Methods and tools')} <b>${catalog.length}</b></button></div>
  <input type="search" id="rgFind" aria-label="搜索模型与算法" placeholder="搜索任务、算法或数据集"></div>
  <div id="rgFilters"><button data-group="" aria-pressed="true">全部</button>${Object.entries(datasets).map(([k,d])=>`<button data-group="${k}" aria-pressed="false">${e(d.title)}</button>`).join('')}</div>
  <div id="rgContent"><aside class="box" id="rgMenu"></aside><div id="rgDetail"></div></div><div id="rgTools" hidden></div>`;
 let filter='';
 function selectModel(id,user=false){
  if(pick===id&&$('Detail').children.length){
    all('#rgMenu button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.id===id)))
    return
  }
  ticket++;pick=id;
  if(id==='tabpfn'){
   all('#rgMenu button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.id===id)))
   $('Detail').innerHTML=`<section class="box" translate="no">
   <div class="rgRow"><small class="rgKicker">${t('表格基础模型','Tabular foundation model')}　/　v2</small><a target="_blank" rel="noopener" href="https://huggingface.co/Prior-Labs/TabPFN-v2-clf">${t('模型卡','Model card')} ↗</a></div>
   <h2>TabPFN v2</h2><p>${t('选择二分类结局，用开发样本提供上下文。比较 TabPFN 与 Logistic 回归在同一批留出记录上的表现。','Select a binary outcome and provide labeled development examples. Compare TabPFN and logistic regression on the same holdout.')}</p>
   ${summary([[t('开发记录上限','Max. development rows'),'4,096'],[t('有标签记录上限','Max. labeled rows'),'5,200'],[t('最多特征','Max. predictors'),'64'],[t('上下文向量上限','Max. tokens'),'32,000']])}
   <p>${t('可按患者编号分组或留出整个中心，输出区分度、校准、决策曲线和配对置信区间。模型在此设备运行，单例推理需要与任务匹配的开发集。','Split by participant or hold out an entire site. Review discrimination, calibration, decision curves and paired confidence intervals. Inference runs on this device and needs labeled development data.')}</p>
   <div class="rgRow"><a class="btn main" href="#models/tabpfn">${t('选择队列并评估','Evaluate on a cohort')} →</a><small>Built with PriorLabs-TabPFN</small></div></section>`
   if(user&&window.innerWidth<800)$('Detail').scrollIntoView({block:'start'})
   return
  }
  const m=models.find(t=>t.id===id),d=datasets[m.dataset],link='/api/registry/download/'+id+'/';
  all('#rgMenu button').forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.id===id)));
  $('Detail').innerHTML=`<section class="box"><div class="rgRow"><small class="rgKicker">${e(d.dataset)}　/　v${e(data.version)}</small><a download href="${link}card.json">${ic('down')} 模型卡</a></div>
   <h2>${e(d.title)} · ${e(families[m.algorithm])}</h2><p>${e(d.purpose)}</p>
   ${summary([['开发集',d.train],['内部留出集',d.valid],['留出 AUROC',fmt(m.metrics.auc)],['留出准确率',pct(m.metrics.accuracy)]])}
   <div class="rgProfile"><div><h3>内部验证</h3><small>开发集折外与独立留出记录分别评估。阈值 0.50。</small>
    ${grid(['集合',...metrics],[['折外',...values(m.oof)],['留出',...values(m.metrics)]])}
    <small>留出正类 ${d.events} / ${d.valid}　·　${d.folds} 折交叉验证　·　随机种子 ${d.seed}</small>
    ${m.dataset==='voice'?`<small>编号组数　${d.train_units} / ${d.valid_units}</small>`:''}
   </div><div class="rgChart"><h3>留出校准</h3>${calibration(m.calibration)}<small>预测概率 × 实际占比</small></div></div>
   ${calibrationReading(m.id,m.calibration)}
   <p class="rgLimit">${e(d.limitation)}</p>
   <div class="rgRow"><a class="btn main" href="/researchlab/web/clinical/?model=${encodeURIComponent(m.id)}">${['logistic','l1','elastic','probit','cloglog','mle','lda'].includes(m.algorithm)?'绘制列线图与网页计算器':'敏感性图与网页计算器'} ${ic('right')}</a></div>
   <details><summary>必需字段与编码 <b>${d.features.length}</b></summary><small>${e(d.inputs)}</small>
    ${grid(['字段','类型','开发集范围或类别','单位'],d.features.map(f=>[`<code>${e(f.name)}</code>`,f.kind==='numeric'?'数值':'分类',`<span translate="no">${e(f.values.join(f.kind==='numeric'?' – ':' / '))}</span>`,e(f.unit||'—')]))}
   </details>
   <details><summary>训练参数、版本与依据</summary>
    <small>训练集内中位数填补并标准化数值变量，分类变量用众数填补并独热编码。固定模型直接输出正类概率，未额外校准。</small>
    ${grid(['分组样本','平均预测概率','实际正类占比'],m.calibration.map(b=>[b.n,fmt(b.pred),fmt(b.observed)]))}
    <p><a href="https://doi.org/${e(d.doi)}" target="_blank" rel="noreferrer">UCI · ${e(d.doi)} ${ic('diag')}</a>　CC BY 4.0</p>
    <pre>${e(JSON.stringify({model:m.id,sha256:m.sha,versions:d.versions,parameters:m.params},null,2))}</pre></details>
   <div class="rgLinks"><a href="#models/validate/${e(m.id)}">${t('设为验证参照','Use as reference')} ↗</a><a href="${link}guide.md" download>来源与方法</a><a href="${link}template.csv" download>下载字段模板</a>
   <a href="${link}sample.csv" download>下载留出样例</a></div>
   </section>
   <section class="box"><div class="rgRow"><h2>批量推断与评估</h2><button id="rgDemo" class="main">${ic('spark')} 运行留出样例</button></div>
   <small>可选结局列 <code>${e(d.target)}</code>。填写 0 或 1 可评估已有标签，留空只输出概率。无关列忽略。</small>
   <div class="rgUpload"><input type="file" accept=".csv,.tsv,.xlsx,.txt" id="rgFile" aria-label="去标识化病例表"><button id="rgRun">${ic('upload')} 推断上传数据</button></div>
   <small>CSV、TSV、TXT 或 XLSX，最多 10 万行、500 万格、100 MB。仅在本机处理，离开前请保存结果。</small>
   <label class="rgReview"><input id="rgConfirm" type="checkbox">我已去除身份信息并核对测量方式、字段编码和单位。</label>
   <small>所有预置模型限科研教学，未经外部验证，不能用于诊疗决策。</small>
   <div id="rgResult" aria-live="polite"></div></section>`;
  if(user&&window.innerWidth<800)$('Detail').scrollIntoView({block:'start'});
  $('File').onchange=()=>{ticket++;$('Result').replaceChildren();$('Confirm').checked=false};
  const run=useDemo=>work('正在校验权重并进行本地推断',async()=>{
   const seq=++ticket,form=new FormData();form.set('model',id);
   if(useDemo)form.set('demo','1');
   else{
    const file=$('File').files[0];if(!file)return warn('请上传一张去标识化表格。');
    if(!$('Confirm').checked)return warn('请先确认数据已去标识化，且字段定义和单位一致。');
    form.set('file',file);form.set('reviewed','1');
   }
   $('Result').replaceChildren();
   const r=await api('registry/predict',form);
   if(root.isConnected&&seq===ticket)display(r);
  });
  $('Demo').onclick=()=>run(true);$('Run').onclick=()=>run(false);
 }
 function display(r){
  const ev=r.evaluation;
  $('Result').innerHTML=`<div class="rgRow"><h3>${r.demo?'留出样例结果':'上传数据结果'}</h3><button id="rgCSV">${ic('down')} 下载全部预测</button></div>
   ${summary([['推断记录',r.count],['判为正类',r.positive],['含填补值',r.imputed],['超开发集范围',r.flagged]])}
   ${ev?`<div class="rgProfile"><div><h3>有标签记录评估</h3>
     <small>已评估 ${ev.n} / ${r.count}　·　正类 ${ev.positive}</small>
     ${grid(['AUROC','AP','Brier ↓','准确率','敏感度','特异度'],[values(ev).slice(0,6)])}
     <small>TN ${ev.tn}　 FP ${ev.fp}　 FN ${ev.fn}　 TP ${ev.tp}</small>
     <small>单类别数据无法计算区分度。横线表示指标未定义。</small></div>
    <div class="rgChart"><h3>校准曲线</h3>${calibration(ev.calibration)}<small>预测概率 × 实际占比</small></div></div>${calibrationReading(r.model_id,ev.calibration,r.demo)}`:'<small>未提供有效标签，仅生成预测结果。</small>'}
   <h3>正类概率分布</h3><div class="rgBins">${r.distribution.map((n,i)=>`<div title="${i/10} – ${(i+1)/10}"><small>${n}</small><i style="height:${n/Math.max(1,...r.distribution)*65}px"></i><small>${(i/10).toFixed(1)}</small></div>`).join('')}</div>
   ${distributionReading(r)}
   <small>分箱宽度为 0.1。仅预览前 50 行，数据行号不计表头。</small>
   ${grid(['行号','正类概率','预测类别','实际类别','填补字段数','核查提示'],r.preview.map(t=>[t.row,fmt(t.probability),t.predicted,t.observed??'—',t.imputed,e(t.review||'—')]))}
   ${ev?'<button id="rgEval">下载评估 JSON</button>':''}`;
  $('CSV').onclick=()=>download(new Blob([r.csv],{type:'text/csv;charset=utf-8'}),r.model_id+'_predictions.csv');
  if(ev)$('Eval').onclick=()=>download(new Blob([JSON.stringify({model:r.model_id,version:r.version,demo:r.demo,evaluation:ev},null,2)],{type:'application/json'}),r.model_id+'_evaluation.json');
  $('Result').scrollIntoView({block:'start'});
 }
 const hTitle=(zh,en)=>e(en?t(zh,en):zh)
 function render(){
  const query=$('Find').value.trim().toLowerCase(),isModel=mode==='models';
  $('Models').setAttribute('aria-pressed',String(isModel));$('Catalog').setAttribute('aria-pressed',String(!isModel));
  $('Filters').hidden=!isModel;$('Content').hidden=!isModel;$('Tools').hidden=isModel;
  const empty='<p class="box">未找到匹配项。请尝试其他关键词。</p>';
  if(!isModel){
   const hits=catalog.filter(row=>matching(row.join(' '),query));
   $('Tools').innerHTML=hits.map(([route,title,methods,desc,english])=>`<a class="box rgTool" href="#${route==='gbd'?'population':route==='burden'?'population/map':route}"><div class="rgRow"><strong>${hTitle(title,english?.[0])}</strong>${ic('right')}</div><small>${hTitle(desc,english?.[1])}</small><p>${methods}</p></a>`).join('')||empty;
   return;
  }
  const hits=models.filter(m=>{
   const d=datasets[m.dataset];
   return (!filter||m.dataset===filter)&&matching([m.id,d.title,d.dataset,d.purpose,families[m.algorithm],...d.features.map(f=>f.name)].join(' '),query);
  });
  const prior=!filter&&matching('tabpfn v2 tab pfn 表格基础模型 prior labs foundation classifier 表格基座',query)
  $('Menu').innerHTML=(prior?`<button data-id="tabpfn" aria-pressed="${pick==='tabpfn'}"><span><small>${t('表格基础模型','Tabular foundation model')}</small><strong>TabPFN v2</strong></span><span>${ic('right')}</span></button>`:'')+hits.map(m=>`<button data-id="${m.id}" aria-pressed="${String(pick===m.id)}"><span><small>${e(datasets[m.dataset].dataset)}</small><strong>${e(families[m.algorithm])}</strong></span><span>${fmt(m.metrics.auc)}<small>AUROC</small></span></button>`).join('')||empty;
  all('#rgMenu button').forEach(t=>t.onclick=()=>selectModel(t.dataset.id,true));
  if(prior&&(!hits.length||pick==='tabpfn')){selectModel('tabpfn');return}
  if(!hits.length){ticket++;$('Detail').replaceChildren();return}
  selectModel(hits.find(m=>m.id===pick)?.id||hits[0].id);
 }
 all('#rgFilters button').forEach(b=>b.onclick=()=>{
  filter=b.dataset.group;
  all('#rgFilters button').forEach(t=>t.setAttribute('aria-pressed',String(b===t)));render();
 });
 $('Models').onclick=()=>{mode='models';render()};
 $('Catalog').onclick=()=>{mode='catalog';render()};
 $('Find').oninput=render;
 if(location.hash==='#registry/methods')mode='catalog'
 document.addEventListener('lab-language',function language(){if(!root.isConnected){document.removeEventListener('lab-language',language);return}render()})
 render();
}
