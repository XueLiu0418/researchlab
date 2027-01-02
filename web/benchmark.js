import {researchPlots,benchmarkNotes} from './plot-reading.mjs?v=e268544052fa96'
// Interactive paired comparisons. Results live only in this page until exported.
const names={"logistic":"Logistic 回归","l1":"L1 Logistic 回归","elastic":"弹性网 Logistic 回归","mle":"无惩罚 Logistic 回归","probit":"Probit 回归","cloglog":"互补双对数回归","lda":"收缩线性判别分析","qda":"正则二次判别分析","gaussian":"高斯朴素贝叶斯","cart":"CART 决策树","forest":"随机森林","extra":"极端随机树","boost":"梯度提升树","ada":"AdaBoost","mlp":"多层感知机","xgb":"XGBoost","lgbm":"LightGBM","cat":"CatBoost"};
const settings={"logistic":"L2 正则化，C=1","l1":"L1 正则化，C=0.5，liblinear","elastic":"弹性网，L1 占比 0.5，C=0.5","mle":"极大似然估计，无正则化","probit":"正态分布累积链接，L2 系数 1","cloglog":"互补双对数链接，L2 系数 1","lda":"自动收缩协方差，最小二乘解","qda":"类内协方差向单位阵收缩 0.20","gaussian":"条件独立高斯似然，方差平滑 10⁻⁹","cart":"最大深度 5，叶节点最少 5 条记录","forest":"150 棵树，最大深度 8，叶节点最少 3 条记录","extra":"180 棵极端随机树，深度 9，叶节点最少 3 条记录","boost":"80 轮，学习率 0.05，最大深度 2","ada":"80 轮 AdaBoost，学习率 0.5","mlp":"单隐层 12 单元，tanh，L2 系数 1，L-BFGS","xgb":"100 棵树，深度 3，学习率 0.05","lgbm":"100 轮，7 个叶节点，学习率 0.05","cat":"100 棵对称树，深度 4，学习率 0.05"};
const colors={"logistic":"#3d56bd","l1":"#307288","elastic":"#9b515d","mle":"#585ea0","probit":"#126d63","cloglog":"#974422","lda":"#664990","qda":"#526a70","gaussian":"#93813a","cart":"#0e7593","forest":"#c8582d","extra":"#884e9a","boost":"#067e70","ada":"#967322","mlp":"#425c94","xgb":"#96504a","lgbm":"#006b86","cat":"#725fa1"};
const pct=x=>(x*100).toFixed(1)+'%';
const fmt=x=>Number.isFinite(x)?x.toFixed(3):'—';
import {receive} from './handoffs.mjs?v=e268544052fa96'
export async function mount(main,ctx){
 const {api,e,ic,plot,work,warn,download}=ctx;
 const root=document.createElement('div');root.className='benchLab';main.replaceChildren(root);
 const $=n=>root.querySelector('#bm'+n),all=s=>Array.from(root.querySelectorAll(s));
 const option=(v,text,selected)=>`<option value="${e(v)}" ${selected?'selected':''}>${e(text)}</option>`;
 const heading=(n,t)=>`<h2><b class="bmStep">${n}</b>${t}</h2>`;
 const gridTable=(headers,rows)=>`<div class="scroll"><table><thead><tr>${headers.map(v=>`<th>${v}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 let shared=receive('benchmark'),demo=!shared,version=0;
 root.innerHTML=`<div class="bar"><a href="#clinic">${ic('left')} 返回临床研究</a><div class="bmRow"><a href="#stack">堆叠模型</a><a href="#deep">深度学习</a><a href="/researchlab/web/clinical/">列线图与网页计算器</a><a href="#open/clinical">单模型训练与保存 ${ic('right')}</a></div></div>
 <div class="pagehead"><h1>临床多模型比较</h1><p>为所有算法固定相同的开发集、交叉验证折和内部留出集。先确定研究问题、预测时点与候选变量。</p></div>
 <section class="box"><div class="bmRow"><div>${heading('01','病例数据')}<small id="bmSource">UCI Cleveland · 303 条记录 · 同期疾病分类</small></div>
 <div class="bmRow"><a href="#clinic/tabpfn">TabPFN v2 →</a><a href="/api/benchmark/guide" download>方法说明</a><a id="bmSample" href="/api/sample/clinical.csv" download>示例表</a>
 <button id="bmSwitch">${ic('upload')} 导入自己的数据</button></div></div>
 <div id="bmFiles" hidden><label>去标识化病例表<input id="bmFile" type="file" accept=".csv,.tsv,.txt,.xlsx"></label><button id="bmRead">读取字段 ${ic('right')}</button></div></section>
 <div id="bmPlan"></div><div id="bmOutput" aria-live="polite"></div>`;
 function clearOutput(){
  version++;
  if(window.Plotly)all('#bmOutput .js-plotly-plot').forEach(x=>Plotly.purge(x));
  $('Output').replaceChildren();
 }
 const reset=()=>{clearOutput();$('Plan').replaceChildren()};
 $('File').onchange=()=>{shared=null;reset()};
 function form(){
  const body=new FormData();
  if(demo)body.set('demo','1');
  else if(shared?.file)body.set('file',shared.file);
  else if($('File').files.length)body.set('file',$('File').files[0]);
  else throw Error('请先选择一张病例表。');
  return body;
 }
 $('Switch').onclick=()=>{
  shared=null;demo=!demo;reset();$('Sample').hidden=!demo;$('Files').hidden=demo;
  $('Switch').textContent=demo?'导入自己的数据':'换为公开示例';
  $('Source').textContent=demo?'UCI Cleveland · 303 条记录 · 同期疾病分类':'支持 CSV、TSV、TXT 和 XLSX。最多 100 MB、10 万行、500 列、500 万格。';
  if(demo)plan();
 };
 async function plan(){
  reset();const current=version;
  await work('正在检查病例表与结局编码',async()=>{
   if(!demo){
     const f=shared?.file||$('File').files?.[0]
     if(!f)throw Error('请先选择一张病例表。')
     const {prepareTableFile}=await import('./sheet-in.mjs?v=e268544052fa96')
     const file=await prepareTableFile(f)
     if(current!==version||!root.isConnected)return
     shared={...(shared||{}),file}
   }
   const d=await api('benchmark/plan',form());
   if(current!==version||!root.isConnected)return;
   const q=d.defaults
   if(shared?.y&&d.columns.some(c=>c.name===shared.y&&c.levels.length===2)){
     q.target=shared.y;q.id=shared.id;q.features=shared.x
     const levels=d.columns.find(c=>c.name===q.target).levels
     q.positive=levels.includes('1')?'1':levels[1]
   }
   const library=new Map(d.catalog.map(x=>[x.id,x]));
   $('Plan').innerHTML=`<section class="box">${heading('02','结局与特征工程')}
    <div class="bmInputs"><label>二分类结局<select id="bmTarget">${d.columns.filter(c=>c.levels.length===2).map(c=>option(c.name,c.name,c.name===q.target)).join('')}</select></label>
    <label>正类<select id="bmPositive"></select></label><label>患者标识<select id="bmId">${option('','每行一位患者',!q.id)}${d.columns.map(c=>option(c.name,c.name,c.name===q.id)).join('')}</select></label></div>
    <div id="bmBalance"></div><div class="bmRow"><h3>候选预测变量 <span id="bmN"></span></h3><button id="bmAll" class="text">全选 / 清空</button></div>
    <div id="bmFeatures"></div>
    <small>数值变量以训练折中位数填补并标准化，分类变量以训练折众数填补并独热编码。可将数字编码的类别切换为分类。请排除事后信息和所有身份标识。</small>
    <div class="bmInputs bmSelection"><label>特征选择<select id="bmSelection">${option('all','保留全部非常量列',true)}${option('f','训练折内 ANOVA F 排序',false)}</select></label>
    <label id="bmKLabel" hidden>最多保留的编码列数<input type="number" id="bmTop" min="1" max="300" value="8"></label><small>每一折独立处理缺失、编码、常量和特征筛选。分类变量的不同水平可以分别入选。</small></div>
   </section>
   <section class="box">${heading('03','数据划分与模型定义')}
   <div class="bmInputs"><label>留出比例<input id="bmSize" type="number" min=".15" max=".40" step=".01" value="0.25"></label><label>随机种子<input id="bmSeed" type="number" min="0" max="2147483647" value="42"></label><label>正类概率阈值<input id="bmThreshold" type="number" min=".001" max=".999" step=".01" value="0.50"></label></div>
   <small>留出 15%–40% 的记录。重复患者整组划分，开发集内最多五折交叉验证。请在运行前确定分类阈值。</small>
   <div class="bmRow bmFamilies"><strong>算法组</strong><button type="button" data-group="nomogram">列线图模型</button><button type="button" data-group="tree">树与集成</button><button type="button" data-group="base">默认组合</button><button type="button" data-group="all">全部可用算法</button><small id="bmSelected"></small></div>
   <div id="bmModels">${Object.entries(names).map(([v,n])=>`<label><input type="checkbox" value="${v}" ${library.get(v)?.available?'':'disabled'} ${q.algorithms.includes(v)?'checked':''}><span><strong>${n}</strong><small>${library.get(v)?.available?settings[v]:'训练需桌面版，模型库可推断'}</small></span></label>`).join('')}</div>
   ${demo?'':'<label class="bmReview"><input id="bmReview" type="checkbox">已核对患者标识、预测时点、结局及变量，数据已去标识化。</label>'}
   <div class="bmRow"><small>选择 2–17 个模型。仅供科研教学，结果未经外部验证。</small><button class="main" id="bmRun">${ic('spark')} 训练并比较</button></div></section>`;
   const countModels=()=>$('Selected').textContent=all('#bmModels input:checked').length+' 项';
   all('#bmModels input').forEach(cb=>cb.onchange=countModels);
   all('[data-group]').forEach(b=>b.onclick=()=>{
     const group=b.dataset.group;
     all('#bmModels input').forEach(x=>x.checked=!x.disabled&&(group==='all'||(group==='base'?q.algorithms.includes(x.value):group==='nomogram'?library.get(x.value)?.nomogram:['cart','forest','extra','boost','ada','xgb','lgbm','cat'].includes(x.value))));
     countModels();clearOutput()
   });
   countModels();
   function balance(){
    const col=d.columns.find(c=>c.name===$('Target').value),v=$('Positive').value;
    const n=col.counts[col.levels.indexOf(v)],used=d.rows-col.missing;
    $('Balance').innerHTML=`<div class="bmRow"><strong>目标分布</strong><span>正类 ${n} · ${pct(n/used)}</span><span>负类 ${used-n} · ${pct(1-n/used)}</span><span>缺失结局 ${col.missing}</span></div><div class="bmMeter"><i style="width:${n/used*100}%"></i></div>`;
   }
   const selected=()=>all('#bmFeatures label input:checked').map(t=>t.value);
   function count(){$('N').textContent=selected().length+' / '+all('#bmFeatures label input').length}
   function features(){
    const eligible=d.columns.filter(c=>!c.blocked&&c.unique>1&&c.name!==$('Id').value&&c.name!==$('Target').value);
    $('Features').innerHTML=eligible.map((c,i)=>`<div class="bmFeature"><label><input type="checkbox" value="${e(c.name)}" ${q.features.includes(c.name)?'checked':''}><span>${e(c.name)}<small>${c.unique} 种取值 · ${c.missing} 缺失</small></span></label><select aria-label="${e(c.name)}">${option('num','数值',c.numeric&&!shared?.cats?.includes(c.name))}${option('cat','分类',!c.numeric||shared?.cats?.includes(c.name))}</select></div>`).join('')||'<small>未找到可用预测变量。</small>';
    count();
   }
   function setTarget(){
    const c=d.columns.find(c=>c.name===$('Target').value);
    $('Positive').innerHTML=c.levels.map(v=>option(v,v,v===(q.target===c.name?q.positive:c.levels[1]))).join('');
    balance();features();
   }
   setTarget();
   $('Positive').onchange=balance;$('Target').onchange=setTarget;$('Id').onchange=features;
   $('Selection').onchange=()=>{$('KLabel').hidden=$('Selection').value!=='f'};
   $('Features').onchange=count;
   $('All').onclick=()=>{
    const items=all('#bmFeatures label input'),check=items.some(c=>!c.checked);
    items.forEach(c=>c.checked=check);count();clearOutput();
   };
   $('Plan').oninput=clearOutput;
   $('Run').onclick=()=>work('正在对各模型执行相同划分的交叉验证',async()=>{
    clearOutput();const seq=version;
    const p={target:$('Target').value,positive:$('Positive').value,id:$('Id').value,features:selected(),digest:d.digest,
     algorithms:all('#bmModels input:checked').map(t=>t.value),seed:$('Seed').value,threshold:$('Threshold').value,test_size:$('Size').value,
     top:$('Selection').value==='f'?Number($('Top').value):0,reviewed:!!$('Review')?.checked,
     categorical:all('.bmFeature').filter(t=>t.querySelector('input').checked&&t.querySelector('select').value==='cat').map(t=>t.querySelector('input').value)};
    if(p.algorithms.length<2||p.algorithms.length>17)return warn('请勾选 2–17 个不同的分类模型。');
    if($('Selection').value==='f'&&(!Number.isInteger(p.top)||p.top<1||p.top>300))return warn('最多保留的编码列数必须是 1–300 的整数。');
    if(!p.features.length||p.features.length>150)return warn('请选择 1–150 个候选预测变量。');
    const body=form();body.set('params',JSON.stringify(p));
    const r=await api('benchmark/run',body);
    if(seq===version&&root.isConnected)await render(r,seq);
   });
  });
 }
 $('Read').onclick=plan;

 async function render(r,seq){
  const q=r.params,alg=q.algorithms,d=r.distribution,f=r.counts.at(-1);
  const marker=a=>`<i class="bmDot" style="background:${colors[a]}"></i>${names[a]}`;
  const number=(v,t)=>`<div><strong>${v}</strong><small>${t}</small></div>`;
  const foldRows=r.counts.map((g,j)=>[j===r.folds?'完整开发集':j+1,g.train,g.train_positive,g.validation,g.validation_positive,g.encoded,g.selected]);
  $('Output').innerHTML=`<section class="box"><div class="bmRow">${heading('04','划分与预处理核查')}<button id="bmSave">${ic('down')} 下载完整结果 ZIP</button></div>
  <div class="bmNumbers">${number(d.all.rows,'有效记录')}${number(d.oof.rows,'开发集')}${number(d.holdout.rows,'内部留出集')}${number(f.selected+' / '+f.encoded,'入选列 / 编码列')}</div>
  <small>结局 ${e(q.target)} = ${e(q.positive)}　·　缺失结局 ${r.excluded_outcome_missing}　·　${r.grouped?'按患者分组':'按结局分层'}　·　${r.folds} 折交叉验证</small>
  <div class="bmSplit">${['oof','holdout'].map(k=>`<div><div class="bmRow"><strong>${k==='oof'?'开发集':'内部留出集'}</strong><span>正类 ${d[k].positive} / ${d[k].rows} · ${pct(d[k].positive/d[k].rows)}</span></div><div class="bmMeter"><i style="width:${d[k].positive/d[k].rows*100}%"></i></div><small>独立单位 ${d[k].units}</small></div>`).join('')}</div>
  <details><summary>训练折分配与编码列数</summary>${gridTable(['验证折','训练记录','训练正类','评估记录','评估正类','编码列','入选列'],foldRows)}</details>
  <details><summary>开发集填补值与缺失概况</summary>${gridTable(['变量','类型','开发集缺失','留出集缺失','填补值','编码列'],r.engineering.map(t=>[e(t.feature),t.type==='categorical'?'分类':'数值',t.missing_dev,t.missing_holdout,e(t.imputation),t.encoded]))}</details>
  <small>结果包包含逐行预测、分组清单、各折入选特征和模型参数。离开前请下载并妥善保管。</small></section>
  <section class="box">
   <div class="bmRow">${heading('05','性能比较')}<select id="bmScope" aria-label="评估集合">${option('oof','开发集折外',true)}${option('holdout','内部留出集')}</select></div>
   <small>请预先指定主要指标。反复查看留出集来调整模型会高估泛化表现。</small>
   <div class="bmRow bmNotes"><div><strong>双栏论文图 · 183 mm</strong><small>导出当前评估集合的四幅曲线和七项指标，保留原始曲线点。</small></div>
    <div class="bmRow"><select id="bmFormat" aria-label="导出格式" style="width:auto">
      <option value="pdf">PDF</option><option value="svg">SVG</option><option value="tiff">TIFF · 600 dpi</option><option value="zip">ZIP · PDF + SVG + TIFF</option>
    </select><button id="bmPaper">${ic('down')} 论文图导出</button></div></div>
   <div id="bmPerformance"></div><h3>混淆矩阵</h3><small>行表示真实类别，列表示预测类别。正类概率阈值 ${q.threshold}</small>
   <div id="bmConf"></div><div id="bmLegend">${alg.map(a=>`<span>${marker(a)}</span>`).join('')}</div>
   <div class="bmCharts"><div><h3>ROC 曲线</h3><div id="bmROC"></div><small>虚线为随机排序参考。</small></div>
    <div><h3>精确率与召回率</h3><div id="bmPR"></div><small>虚线为当前集合正类占比。AP 表示平均精确率。</small></div>
    <div><h3>校准曲线</h3><div id="bmCal"></div><small>每 0.2 为一个概率区间，跳过空组。对角线表示理想校准。</small></div>
    <div><h3>决策曲线 DCA</h3><div id="bmDCA"></div><small>灰色虚线为全部阳性，水平线为全部阴性。下限 −0.15，完整值见结果表。探索性曲线不提供临床阈值建议。</small></div></div>
   <small>长曲线最多显示 600 个采样点。ZIP 保留全部点，未定义的指标以横线显示。</small></section>
  <section class="box">${heading('06','特征分析')}
   <div class="bmCharts"><div><h3>开发集特征相关矩阵</h3><div id="bmCorr"></div><small>编码后、监督筛选前的 Pearson 相关。最多展示前 22 个非常量列，悬停查看变量名称。</small></div>
    <div><div class="bmRow"><h3 id="bmWhat">模型权重</h3><select id="bmChoice" aria-label="选择模型">${alg.map(a=>option(a,names[a])).join('')}</select></div><div id="bmWeight"></div>
    <small>按绝对值展示前 12 项。系数与树模型重要性尺度不同，不能跨模型比较大小或解释因果。</small></div></div>
    <details><summary>最终入选变量与训练集 F 值</summary>${gridTable(['编码列','ANOVA F'],r.selected.map(t=>[e(t.feature),fmt(t.F)]))}</details>
    <div class="bmNotes"><h3>研究局限</h3>${r.warnings.map(t=>`<small>${e(t)}</small>`).join('')}</div>
    </section>
   <section class="box">${heading('07','列线图与网页计算器')}
   <p>选用开发集最终拟合和入选特征，无需重新训练。比较模型临时保留在本机内存中，请在关闭服务前导出。</p>
   <div class="bmExports">${alg.map(a=>{const z=r.calculators?.[a];return z?.key?`<a href="/researchlab/web/clinical/" data-calculator="bench" data-fit="${z.key}" target="_blank" rel="noreferrer"><strong>${e(names[a])}</strong><small>${z.nomogram?'列线图与网页计算器':'敏感性图与网页计算器'} ↗</small></a>`:`<div>${e(names[a])}<small>${e(z?.error||'导出不可用')}</small></div>`}).join('')}</div>
   <div class="bmRow"><small>请勿根据留出指标反复选优，另备独立队列验证。</small><a href="#open/clinical">单模型训练与保存 ${ic('right')}</a></div></section>`;
  $('Save').onclick=()=>{
   const bytes=Uint8Array.from(atob(r.archive),c=>c.charCodeAt(0));
   download(new Blob([bytes],{type:'application/zip'}),'clinical_benchmark.zip');
  };
  $('Paper').onclick=()=>work('正在排版双栏论文图',async()=>{
   const scope=$('Scope').value,format=$('Format').value;
   const blob=await api('benchmark/paper',{token:r.paper[scope],format},true);
   download(blob,'benchmark_'+scope+'_183mm.'+format);
  });
  $('Output').scrollIntoView({block:'start'});
  await plot();
  if(seq!==version||!root.isConnected)return;
  const axis=(t,range)=>({title:{text:t},range,gridcolor:'#e8edf5',zeroline:false,automargin:true});
  const graph=(id,traces,layout={})=>(id==='Corr'||id==='Weight'?researchPlots():window.Plotly).react($(id),traces,{
    template:'plotly_white',height:305,showlegend:false,hovermode:'closest',margin:{l:48,r:15,t:12,b:50},
    font:{family:'Microsoft YaHei UI, sans-serif',size:11,color:'#414b61'},...layout
   },{responsive:true,displaylogo:false,displayModeBar:false});
  function show(){
   const scope=$('Scope').value,stats=r.metrics[scope],v=d[scope],rate=v.positive/v.rows;
   $('Performance').innerHTML=gridTable(['模型','AUROC','AP','Brier ↓','准确率','敏感度','特异度','阳性预测值','阴性预测值','F1'],
    alg.map(a=>[marker(a),...['auc','ap','brier','accuracy','sensitivity','specificity','ppv','npv','f1'].map(k=>fmt(stats[a][k]))]));
   $('Conf').innerHTML=alg.map(a=>{
    const t=stats[a];
    return `<div class="bmMini"><strong>${marker(a)}</strong><div class="bmTiles"><span></span><span>预测 −</span><span>预测 +</span><span>真实 −</span><b>TN ${t.tn}</b><b class="bmErr">FP ${t.fp}</b><span>真实 +</span><b class="bmErr">FN ${t.fn}</b><b>TP ${t.tp}</b></div></div>`;
   }).join('');
   benchmarkNotes($,scope,v,stats,alg,names,q.threshold)
   const ref=(x,y,style='dash',name='')=>({x,y,type:'scatter',name,showlegend:!!name,mode:'lines',line:{color:'#929cad',dash:style,width:1.3},hoverinfo:'skip'});
   const D=stats[alg[0]].dca;
   const specs=[['ROC','roc','假阳性率','真阳性率',[ref([0,1],[0,1])]],
    ['PR','pr','召回率','精确率',[ref([0,1],[rate,rate])]],
    ['Cal','cal','平均预测概率','实际正类占比',[ref([0,1],[0,1])]],
    ['DCA','dca','概率阈值','净获益',[ref(D.x,D.all,'dash','全部阳性'),ref([0,.95],[0,0],'solid','全部阴性')]]];
   return Promise.all(specs.map(([id,key,xlabel,ylabel,lines])=>{
    const cal=key==='cal';
    const curves=alg.map((a,i)=>{
     const z=stats[a][key];
     return {x:cal?z.map(t=>t.x):z.x,y:cal?z.map(t=>t.y):z.y,type:'scatter',name:names[a],mode:cal?'lines+markers':'lines',
       line:{color:colors[a],width:2,dash:['solid','dot','dash','dashdot','longdash','longdashdot'][i]},marker:{size:7},
       text:cal?z.map(t=>'n = '+t.n):undefined,hovertemplate:'%{x:.3f} / %{y:.3f}'+(cal?'<br>%{text}':'')+'<extra>%{fullData.name}</extra>'};
    });
    const legendHeight=24*Math.ceil((alg.length+(key==='dca'?2:0))/2);
    return graph(id,[...lines,...curves],{showlegend:true,height:325+legendHeight,
     legend:{orientation:'h',x:.5,xanchor:'center',y:-.24,yanchor:'top',traceorder:'normal'},
     margin:{l:48,r:15,t:12,b:70+legendHeight},
     xaxis:axis(xlabel,[-.01,1.015]),yaxis:axis(ylabel,key==='dca'?[-.15,Math.max(.15,rate+.05)]:[-.02,1.02])});
   }));
  }
  const corr=r.correlation,ids=corr.names.map(t=>t.split(' · ')[0]);
  const text=corr.names.map(y=>corr.names.map(x=>e(x)+'<br>'+e(y)));
  const drawCorr=()=>graph('Corr',[{type:'heatmap',x:ids,y:ids,z:corr.z,text,
   zmin:-1,zmax:1,colorscale:[[0,'#3762a8'],[.5,'#fbfbfb'],[1,'#c64d28']],xgap:1,ygap:1,
   colorbar:{thickness:9,len:.88},hovertemplate:'%{text}<br>r = %{z:.3f}<extra></extra>'}],
   {height:390,margin:{l:42,r:22,t:12,b:48},xaxis:{tickangle:-60,tickfont:{size:9},type:'category'},
    yaxis:{autorange:'reversed',tickfont:{size:9},type:'category',scaleanchor:'x'}});
  function drawWeights(){
   const a=$('Choice').value,w=r.weights[a].slice(0,12).reverse();
   const coef=w[0]?.kind==='coefficient';
   $('What').textContent=coef?'模型系数':w[0]?.kind==='sensitivity'?'平均绝对概率变化':'树模型重要性';
   const labels=w.map(t=>t.feature.split(' · ').slice(1).join(' · ')).map(t=>e(t.length>12?t.slice(0,11)+'…':t));
   const positions=w.map((_,i)=>i);
   return graph('Weight',[{type:'bar',orientation:'h',x:w.map(t=>t.value),y:positions,
    marker:{color:w.map(t=>t.value<0?'#bb562e':colors[a])},text:w.map(t=>e(t.feature)),textposition:'none',
    hovertemplate:'%{text}<br>%{x:.4f}<extra></extra>'}],
    {height:390,margin:{l:105,r:25,t:15,b:40},xaxis:{zeroline:true,zerolinecolor:'#a5b1c2',gridcolor:'#e9ecf3'},
     yaxis:{tickmode:'array',tickvals:positions,ticktext:labels,automargin:true}});
  }
  $('Scope').onchange=show;$('Choice').onchange=drawWeights;
  await Promise.all([show(),drawCorr(),drawWeights()]);
 }
 if(shared){$('Sample').hidden=true;$('Files').hidden=true;$('Source').textContent='共享队列已载入';$('Switch').textContent='换为公开示例'}
 await plan();
}
