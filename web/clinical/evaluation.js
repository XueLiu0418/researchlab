/* The view consumes only aggregate test curves and counts.
   Results and row labels never enter a published calculator. */
(function(gl){
'use strict'
const F=gl.ResearchFigure,C=gl.ResearchCalculator,M=gl.ClinicalMethods
const e=F.esc,format=v=>Number.isFinite(v)?v.toFixed(3):'—'
const names={...M.labels,moe:['混合专家 MoE','Mixture of experts'],stack:['折外堆叠','OOF stack'],deep:['深度神经网络','Deep network']}
const method=(k,en)=>names[k][+en]
const tr=en=>(z,u)=>en?u:z
const table=(heads,rows,cls='')=>`<div class="st-scroll"><table class="ev-table ${cls}"><thead><tr>${heads.map(t=>'<th scope="col">'+e(t)+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
const line=(a,b,c,d,s='#253b4a',w=1.1,dash='')=>`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${s}" stroke-width="${w}" stroke-dasharray="${dash||'none'}"/>`
const text=(a,b,s,z=14,anchor='start',bold=false,color='#203949',extra='')=>`<text x="${a}" y="${b}" font-size="${z}" text-anchor="${anchor}" font-weight="${bold?650:400}" fill="${color}" ${extra}>${e(s)}</text>`
const begin=(w,h,label)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${e(label)}" font-family="Arial,Microsoft YaHei,sans-serif"><title>${e(label)}</title><rect width="${w}" height="${h}" fill="#fff"/>`
const path=(xy,s,w=2.3,dash='')=>`<path d="${xy.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ')}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-dasharray="${dash||'none'}"/>`
const dot=(x,y,r,c,n='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="white" stroke-width="1.2"><title>${e(n)}</title></circle>`
function performance(primary,other,en,colors){
 const t=tr(en),a=primary.metrics,b=other?.metrics,grey='#748793',all=[primary,...(other?[other]:[])]
 let g=begin(990,823,t('内部留出集评估','Internal test performance'))
 const mx=primary.spec.threshold,rate=a.po/a.n
 g+=text(21,32,t('内部留出集','Internal test set')+'   ·   n = '+a.n+'   ·   '+t('正类 ','Positive ')+a.po,17,'start',true)
 all.forEach(({key},j)=>{const x=460+245*j;g+=line(x,26,x+31,26,colors[j],2.9,j?'7 4':'')+text(x+42,31,method(key,en),14)})
 g+=line(21,50,969,50)
 const items=[
   ['a','ROC',t('假阳性率','False-positive rate'),t('敏感度','Sensitivity'),'roc'],
   ['b',t('精确率与召回率','Precision–recall'),t('召回率','Recall'),t('精确率','Precision'),'pr'],
   ['c',t('校准曲线','Calibration'),t('平均预测概率','Mean predicted probability'),t('观察比例','Observed fraction'),'cal'],
   ['d',t('决策曲线','Decision curve'),t('阈值概率','Threshold probability'),t('净获益','Net benefit'),'dca']
 ]
 items.forEach(([tag,title,xlabel,ylabel,field],index)=>{
   const left=85+487*(index%2),top=115+360*(index>>1),w=377,h=226
   const isD=field==='dca'
   let ymin=0,ymax=1,xmax=1
   if(isD){
     xmax=.8
     const low=Math.min(...all.flatMap(o=>o.metrics.dca.map(q=>q[1])))
     ymin=-Math.max(.1,Math.ceil(-low*10)/10)
     ymax=Math.max(.1,Math.ceil(rate*10)/10)
   }
   const X=x=>left+x*w/xmax,Y=y=>top+h-h*(y-ymin)/(ymax-ymin)
   g+=text(left-64,top-23,tag,22,'start',true)+text(left,top-24,title,17,'start',true)
   const subtitle=field==='roc'?'AUROC '+all.map(x=>format(x.metrics.auc)).join(' / '):field==='pr'?'AP '+all.map(x=>format(x.metrics.ap)).join(' / '):field==='cal'?'Brier '+all.map(x=>format(x.metrics.brier)).join(' / '):''
   g+=text(left+w,top-24,subtitle,13.6,'end',false,'#405a70')
   const yticks=isD?[...new Set([ymin,0,...[.5,1].map(x=>ymax*x)])]:[0,.2,.4,.6,.8,1]
   for(const v of yticks){
     const y=Y(v)
     g+=line(left,y,left+w,y,'#dce5eb',.9)+line(left-5,y,left,y)+text(left-11,y+5,String(+v.toFixed(2)),13,'end')
   }
   for(let k=0;k<=(isD?4:5);k++){
     const x=X(k/5)
     g+=line(x,top+h,x,top+h+5)+text(x,top+h+22,String(k/5),13,'middle')
   }
   g+=line(left,top,left,top+h)+line(left,top+h,left+w,top+h)
   g+=text(left+w/2,top+h+45,xlabel,14.5,'middle')
   const yy=top+h/2,xx=left-54
   g+=text(xx,yy,ylabel,14.5,'middle',false,'#203949','transform="rotate(-90 '+xx+' '+yy+')"')
   if(field==='roc'||field==='cal')g+=line(X(0),Y(0),X(1),Y(1),grey,1.5,'6 5')
   if(field==='pr')g+=line(X(0),Y(rate),X(1),Y(rate),grey,1.5,'6 5')
   if(isD){
     const last=(rate-ymin)/(1-ymin)
     const values=[[0,rate],...a.dca.filter(q=>q[2]>=ymin).map(q=>[q[0],q[2]])]
     if(last<=.8)values.push([last,ymin])
     g+=path(values.map(([v,u])=>[X(v),Y(u)]),grey,1.5,'6 4')+line(X(0),Y(0),X(.8),Y(0),'#3f4954',1.4)
     if(mx<=.8)g+=line(X(mx),top,X(mx),top+h,'#a6b8bd',1.3,'2 4')
   }
   for(let j=all.length-1;j>=0;j--){
     const list=all[j].metrics[field],pts=[]
     for(const [x,y] of list){
       if(field==='pr'&&pts.length)pts.push([pts.at(-1)[0],Y(y)])
       pts.push([X(x),Y(y)])
     }
     g+=path(pts,colors[j],field==='cal'?1.5:2.4,j?'7 4':'')
     if(field==='cal')list.forEach(([x,y,n])=>{g+=dot(X(x),Y(y),Math.min(7,3+.48*Math.sqrt(n)),colors[j],'n = '+n+' · '+format(x)+' / '+format(y))})
   }
   const foot=field==='roc'?t('灰虚线为随机分类。','Dashed grey line indicates chance.'):field==='pr'?t('灰虚线为留出集正类比例。','Dashed grey line indicates prevalence.'):field==='cal'?t('等宽分为 10 组，空组省略。点大小随组内人数变化。','Ten fixed bins, empty bins omitted. Dot size reflects count.'):t('灰虚线为全干预，黑线为不干预。','Grey dashed line for treat all, dark line for treat none.')
   g+=text(left,top+h+68,foot,12.3,'start',false,'#526c7d')
 })
 return g+'</svg>'
}
function learning(a,en,colors){
 const t=tr(en),w=810,h=184,left=73,top=60,max=Math.max(...a.history.flatMap(r=>r.slice(1)))*1.08

 const X=v=>left+(v-1)*w/Math.max(1,a.history.length-1),Y=v=>top+h-h*v/max
 let g=begin(930,313,t('训练与验证损失','Training and validation loss'))
 g+=text(20,29,t('二元交叉熵','Binary cross-entropy'),15,'start',true)
 for(let i=0;i<=4;i++){
   const v=max*i/4
   g+=line(left,Y(v),left+w,Y(v),'#dce5eb')+text(left-10,Y(v)+4,v.toFixed(2),12.5,'end')
 }
 const step=Math.max(1,Math.ceil(a.history.length/7))
 for(let j=1;j<=a.history.length;j+=step)g+=text(X(j),top+h+21,j,12,'middle')
 g+=line(left,top,left,top+h)+line(left,top+h,left+w,top+h)
 g+=text(left+w/2,top+h+48,t('训练轮次','Epoch'),14,'middle')
 for(const j of [0,1]){
   const x=403+141*j
   g+=line(x,24,x+30,24,colors[j],2.6,j?'6 3':'')+text(x+40,29,j?t('验证','Validation'):t('训练','Training'),14)
   g+=path(a.history.map(v=>[X(v[0]),Y(v[j+1])]),colors[j],2.4,j?'6 3':'')
 }
 g+=line(X(a.best),top,X(a.best),top+h,'#647887',1,'3 3')+dot(X(a.best),Y(a.history[a.best-1][2]),5,colors[1])
 return g+text(883,29,t('选择轮次 ','Epoch chosen ')+a.best,14,'end',true)+'</svg>'
}
function render(root,report,en,options,choose){
 const t=tr(en),a=report,results=a.results
 const view=results.find(r=>r.key===a.selected)||results[0]
 const name=k=>method(k,en),m=view.metrics
 const colors=[F.cleanHex(options?.axis,'#386694'),F.cleanHex(options?.accent,'#ad4d34')]
 const cols=['auc','ap','brier','acc','sens','spec','ppv','npv','f1']
 const titles=[t('模型','Model'),'AUROC','AP','Brier ↓',t('准确率','Accuracy'),t('敏感度','Sensitivity'),t('特异度','Specificity'),'PPV','NPV','F1']
 const btn=(id,label)=>'<button type="button" id="ev-'+id+'">'+label+'</button>'
 const option=(key)=>'<option value="'+key+'">'+e(name(key))+'</option>'
 const rows=results.map(r=>[`<button type="button" data-pick="${r.key}" aria-pressed="${r===view}">${e(name(r.key))}</button>`,...cols.map(k=>format(r.metrics[k]))])
 const conf=table([t('实际 / 预测','Observed / predicted'),t('负类','Negative'),t('正类','Positive')],[[t('负类','Negative'),'TN　'+m.tn,'FP　'+m.fp],[t('正类','Positive'),'FN　'+m.fn,'TP　'+m.tp]],'ev-conf')
 const notes=`<div class="st-result st-spacer">${t('开发集 ','Development ')}${a.train} (${a.trainEvents}+) · ${t('留出集 ','Test ')}${a.test} (${a.testEvents}+) · ${t('独立单位 ','Independent units ')}${a.trainGroups} / ${a.testGroups} · ${t('排除缺失结局 ','Excluded outcomes ')}${a.excluded} · ${t('未见水平置零 ','Unseen levels encoded as zeros ')}${a.unknown}${view.spec.model.iterations?' · '+t('迭代 ','Iterations ')+view.spec.model.iterations:''}</div>`
 const tune=a.tuning
 const records=tune?`<section class="ev-section ev-tune-result"><h3>${t('主模型调参记录','Tuning record')} · ${e(name(tune.algorithm))}</h3>
 <p>${tune.strategy==='grid'?t('预设网格','Grid'):t('随机搜索','Random search')} · ${tune.folds} ${t('折','folds')} · ${t('开发集','Development')} n = ${tune.development} · ${t('种子','Seed')} ${tune.seed}</p>
 <p>${t('选中第','Selected trial ')}${tune.best}${t(' 组','')}　<strong>${tune.metric==='auc'?'AUROC ↑':tune.metric==='ap'?'AP ↑':'Brier ↓'} ${format(tune.score)}</strong>　${t('这是开发集内分数，留出集指标见下表。','This score is from development folds. Test results appear separately below.')}</p>
 ${table([t('组','Trial'),t('候选参数','Candidate settings'),t('均值','Mean'),t('折间标准差','Fold SD'),t('各折得分 / 异常','Scores or error')],tune.trace.map(r=>[r.id===tune.best?'✓ '+r.id:r.id,e(Object.entries(r.params).map(([k,v])=>k+' = '+v).join(' · ')),r.failure?'—':format(r.mean),r.failure?'—':format(r.sd),r.failure?e(r.failure):r.scores.map(x=>format(x)).join(' / ')]))}
 <details><summary>${t('核对划分与患者交集','Check fold sizes and participant overlap')}</summary>${table([t('折','Fold'),t('训练行','Fit rows'),t('验证行','Validation rows'),t('训练单位','Fit units'),t('验证单位','Validation units'),t('交集','Overlap')],tune.records.map(f=>[f.fold,f.train,f.valid,f.units,f.validationUnits,f.overlap]))}</details>
 <div class="st-row">${btn('tuningcsv',t('下载搜索表 CSV','Download trials CSV'))}${btn('tuningjson',t('下载调参记录 JSON','Download tuning JSON'))}</div></section>`:''
 const advanced=results.find(r=>r.audit)?.audit
 let extra=advanced?.type==='moe'?'<section id="ev-moe" class="ev-section"></section>':''
 if(advanced?.type==='stack'){
   const audit=advanced
   extra=`<section class="ev-section"><h3>${t('堆叠训练记录','Stacking audit')}</h3>
   <p>${t('用每个基础模型的折外正类概率拟合 L2 Logistic 第二层，截距为 ','The L2 logistic meta-model uses out-of-fold probabilities. Intercept ')}${format(audit.b)} · n = ${audit.oof}</p>
   <div class="ev-weights">${audit.keys.map((k,j)=>'<span>'+e(name(k))+' <b>'+format(audit.coeff[j])+'</b></span>').join('')}</div>
   <small>${t('系数可正可负，无需相加为 1。每一折单独拟合预处理和特征选择。','Signed coefficients need not sum to 1. Each fold refits preprocessing and selection.')}</small>
   <details><summary>${t('核对分折与患者交集','Check participant overlap')}</summary>
   ${table([t('折','Fold'),t('训练记录','Fit rows'),t('折外记录','OOF rows'),t('训练单位','Fit units'),t('折外单位','OOF units'),t('折外正类','OOF events'),t('交集','Overlap')],audit.folds.map((f,i)=>[i+1,f.train,f.test,f.trainUnits,f.testUnits,f.positives,f.overlap]))}</details></section>`
 }
 if(advanced?.type==='deep'){
    extra=`<section class="ev-section"><div class="st-row"><h3>${t('深度网络训练曲线','Neural network learning curves')}</h3>${btn('learning','SVG')}</div>
    <p>${t('训练 / 验证 ','Fit / validation ')}${advanced.train} / ${advanced.val} · ${t('独立单位 ','Units ')}${advanced.trainUnits} / ${advanced.valUnits} · ${t('交集 0','Overlap 0')} · Adam · ${advanced.config.activation} · Dropout ${advanced.config.dropout}</p>
    <div class="ev-plot">${learning(advanced,en,colors)}</div>${gl.LabPredictGuide?.training(advanced,en?'en':'zh')||''}<small>${t('仅在开发集内选定轮次，再用整个开发集从头拟合。曲线不包含留出集。','Select epochs within the development set, then refit from scratch on all development rows. Test data are excluded from these curves.')}</small></section>`
 }
 const fail=a.failed.length?'<p class="ev-warn">'+a.failed.map(f=>e(name(f.key))+' · '+e(f.message)).join('<br>')+'</p>':''
 const notes2=a.failed.some(f=>f.key===a.requested)?'<p class="ev-warn">'+t('指定的模型未能拟合。下方仅展示成功的模型。','The requested fit failed. Only successful fits are shown.')+'</p>':''
 const alt=results.filter(r=>r.key!==view.key)
 root.innerHTML=`${notes}${fail}${notes2}${records}${extra}
 <div class="ev-section"><div class="st-row"><h3>${t('留出集性能与混淆矩阵','Test metrics and confusion matrix')}</h3>${btn('csv',t('下载指标 CSV','Metrics CSV'))}</div>
 <p>${t('点击表中的模型名更换计算器。阈值 ','Select a model name to change the calculator. Threshold ')}${F.pct(view.spec.threshold)} · ${t('按记录计算，用同一次划分进行探索性比较。','By record, with a shared split for exploratory comparison.')}</p>
 ${table(titles,rows,'ev-compare')}<div class="ev-matrix">${conf}<div><b>${e(name(view.key))}</b><small>${t('正类 ','Positive ')}${e(view.spec.target)} = ${e(view.spec.positive)}</small>
 <small>${t('AP 为平均精确率。分母为零时用长横线标记。','AP is average precision. A dash indicates an undefined ratio.')}</small>
 ${btn('jump',t('打开计算器 ↓','Go to calculator ↓'))}</div></div>
 <details class="ev-fold"><summary>${t('变量筛选记录','Predictor screening')} · ${view.spec.features.length} / ${a.fields.length}</summary>
 <small>${t('仅在开发集按数值变量的相关系数平方、分类变量的组间方差占比排序。这是单变量描述，高基数变量可能被高估。','Development-only squared point-biserial correlations or between-group variance fractions. Univariate scores may favour high-cardinality fields.')}</small>
 ${table([t('字段','Field'),t('单变量关联','Univariate score'),t('保留','Kept')],a.fields.map(f=>[e(f.name),format(f.score),f.kept?'✓':'—']))}</details>
 </div>
 <div class="ev-section"><div class="st-row"><h3>${t('模型表现四联图','Four-panel evaluation')}</h3>
 <div class="st-actions">${alt.length?`<label>${t('叠加对照','Compare with')} <select id="ev-with">${alt.map(r=>option(r.key)).join('')}<option value="">${t('无','None')}</option></select></label>`:''}${btn('svg','SVG')}${btn('png','PNG')}</div></div>
 <div class="ev-colors"><label>${t('主模型','Primary')} <input id="ev-main" type="color" value="${colors[0]}"></label><label>${t('对照','Comparator')} <input id="ev-alt" type="color" value="${colors[1]}"></label></div>
 <div class="ev-plot" id="ev-figure"></div>
 <small>${t('决策曲线扫描 1% 至 80% 的阈值，灰色点线标记区间内的预设阈值。校准点按 10 个等宽区间汇总。反复依照此表选模型会高估性能，须另行验证。','Decision thresholds span 1% to 80%. The dotted guide shows the preset threshold when in range. Calibration uses ten fixed bins. Selecting on this test set can inflate performance. Validate separately.')}</small></div>`
 const $=id=>root.querySelector('#ev-'+id)
 if($('moe'))gl.LabPredictGuide?.mixture($('moe'),advanced,en?'en':'zh',colors)
 if(tune){
   $('tuningjson').onclick=()=>C.download(new Blob([JSON.stringify(tune,null,2)],{type:'application/json'}),'tuning-audit.json')
   $('tuningcsv').onclick=()=>{
     const keys=Object.keys(tune.params),data=[['algorithm','strategy','seed','objective','candidate','selected',...keys,'mean','sd','status',...tune.records.map(r=>'fold_'+r.fold)],...tune.trace.map(r=>[tune.algorithm,tune.strategy,tune.seed,tune.metric,r.id,Number(r.id===tune.best),...keys.map(k=>r.params[k]),r.mean,r.sd,r.failure?'failed':'ok',...r.scores])]
     C.download(new Blob([data.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'tuning-trials.csv')
   }
 }
 let svg
 function draw(){
   colors[0]=$('main').value;colors[1]=$('alt').value
   svg=performance(view,alt.find(r=>r.key===$('with')?.value),en,colors);$('figure').innerHTML=svg
   gl.LabPredictGuide?.performance($('figure'),[view,alt.find(r=>r.key===$('with')?.value)].filter(Boolean).map(q=>({...q,name:name(q.key)})),en?'en':'zh')
 }
 draw()
 if($('with'))$('with').oninput=draw
 $('main').oninput=draw;$('alt').oninput=draw
 root.querySelectorAll('[data-pick]').forEach(btn=>btn.onclick=()=>{if(btn.dataset.pick!==a.selected)choose(btn.dataset.pick)})
 $('jump').onclick=()=>document.getElementById('calculator').scrollIntoView({block:'start'})
 const exportSVG=(v,name)=>C.download(new Blob([v],{type:'image/svg+xml;charset=utf-8'}),name+'.svg')
 $('svg').onclick=()=>exportSVG(svg,'model-comparison')
 $('png').onclick=async()=>{try{C.download(await C.bitmap(svg),'model-comparison-600dpi.png')}catch{exportSVG(svg,'model-comparison')}}
 if($('learning'))$('learning').onclick=()=>exportSVG(learning(advanced,en,colors),'learning-curve')
 $('csv').onclick=()=>{
   const lines=[['algorithm','threshold','n','events',...cols,'tn','fp','fn','tp'],...results.map(r=>[r.key,r.spec.threshold,r.metrics.n,r.metrics.po,...[...cols,'tn','fp','fn','tp'].map(k=>r.metrics[k]??'')])]
   C.download(new Blob([lines.map(a=>a.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'test-metrics.csv')
 }
}
gl.ResearchEvaluation={render,performance,learning,names,method}
})(typeof window==='undefined'?globalThis:window)
