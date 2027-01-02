import {t,h,n,table,select,area,field,csv,save,zip,sha,styleSheet,listenWhileMounted,useButtons} from './labkit.mjs?v=e0e05098b7eaa4'
import {readFile,activeCohort,example,check,setCohort} from './clinical-core.mjs?v=e0e05098b7eaa4'
import {receive} from './handoffs.mjs?v=e0e05098b7eaa4'
import {control as b,stats,hint,flag,artPackage,artSection,artButtons,optionsChanged,sources} from './analysis-plate.mjs?v=e0e05098b7eaa4'
import {initial,prepareMediation,confirmPlan,variables,canAdjust,updateContrast} from './mediation-data.mjs?v=e0e05098b7eaa4'
import {effectKeys,effectNames,identity,mediationPlot,refs} from './mediation-plot.mjs?v=e0e05098b7eaa4'
import {interval,pct,dec} from './figure-reading.mjs?v=e0e05098b7eaa4'
const decimal='type="number" step="any"'
const names=()=>[[t('确定角色','Assign variables'),1],[t('核查假设','Review assumptions'),2],[t('效应分解','Decompose effects'),3]]
const defaults=o=>({layout:'journal',estimand:o.primary,diagnostics:true})
function specText(r,o){
 const g=r.binaryY?t('风险差（百分点）','risk difference (pp)'):t('均值差','mean difference'),m=r.binaryY?100:1
 return [o.goal,o.timeline,o.why,t('完整样本 ','Common sample ')+r.n+'   '+o.w+' ('+r.contrast.join(' → ')+') → '+o.m+' → '+o.y+'.',
 t('中介和结局模型 ','Mediator and outcome regressions ')+[r.binaryM,r.binaryY].map(v=>v?'Logit':'OLS').join(' / ')+' · '+r.integration+' · W × M '+(r.interaction?t('已纳入','included'):t('未纳入','omitted')),
 t('预设主要估计量 ','Primary estimand ')+o.primary+' · '+g+'   '+interval(r.effects[o.primary],4,m)+'.',
 t('个体重抽样（成功 / 请求）','Bootstrap replicates (successful / requested) ')+r.valid+' / '+r.B+' · seed '+r.seed+'.',
 t('完整病例分析，解释依赖时间顺序、正值性、无未测混杂、模型形式及缺失机制。','Complete-case analysis conditional on timing, positivity, confounding control, model form and missingness assumptions.')].join('\n')
}
export async function mount(main,ctx){
 styleSheet();styleSheet('clinical-art')
 main.innerHTML='<div translate="no" class="lx med"></div>'
 const root=main.firstChild,$=s=>root.querySelector(s)
 let c=receive('mediation')?.cohort||activeCohort()||await example('peri'),o=initial(c),d=null,r=null,fig=null,v=defaults(o),step=0,revision=0,stamp='',include=false,last='',busy=false
 const reset=q=>{c=q;o=initial(q);d=r=fig=null;step=0;v=defaults(o);revision=0;include=false;last=''}
 const info=k=>c.fields.find(f=>f.key===k)
 const menu=(i,label)=>select(i,label,[['',t('选择字段','Select field')],...variables(c).map(q=>[q.key,q.key])],o[i])
 function inputs(){
   const baseline=c.fields.filter(q=>canAdjust(q,o))
   const ids=[['',t('无编号 · 已确认每人一行','No ID · one row per unit')],...c.fields.filter(q=>!['w','m','y'].some(k=>o[k]===q.key)).map(q=>[q.key,q.key])]
   return `<section class="lx-panel">
    <div class="lx-between"><h2>${t('研究链条','Study pathway')}</h2><span class="lx-chip">${h(c.name)} · n = ${c.rows.length}</span></div>
    <div class="lx-grid" style="--n:3">${menu('w',t('暴露 W','Exposure W'))}${menu('m',t('中介 M','Mediator M'))}${menu('y',t('结局 Y','Outcome Y'))}</div>
    <div class="lx-grid" style="--n:4">${select('id',t('独立个体编号','Subject ID'),ids,o.id)}${field('a0',t('参照暴露 W₀','Reference W₀'),o.a0,decimal)}${field('a1',t('目标暴露 W₁','Target W₁'),o.a1,decimal)}${field('fixed',t('控制直接效应的 M*','Fixed M* for CDE'),o.fixed,decimal)}</div>
    <p class="lx-note">${t('每个个体一行。二分类 M 与 Y 使用 0/1，连续 M 假设条件正态且方差恒定。连续暴露默认对比上下四分位数。请按方案指定有意义的 W₀、W₁ 和 M*。','One row per independent person. Code binary M and Y as 0/1. Continuous M assumes constant-variance conditional normality. Continuous W defaults to quartiles. Choose supported, meaningful W₀, W₁ and M*.')}</p>
    ${flag('interaction',t('结局模型纳入 W × M 交互项','Include the W × M interaction in the outcome model'),o.interaction)}
    <h3>${t('共同调整的暴露前变量','Pre-exposure variables in both models')}</h3>
    <div class="med-vars">${baseline.map((q,i)=>`<div>${flag('x_'+c.fields.indexOf(q),q.key,o.x.includes(q.key))}${flag('cat_'+c.fields.indexOf(q),t('分类','Factor'),o.cats.includes(q.key)||!q.numeric,!q.numeric?'disabled':'')}</div>`).join('')||t('没有候选基线字段。','No baseline candidates.')}</div>
    <p class="lx-note">${t('根据临床研究变量字典，编号、疑似碰撞变量、中介及已标记的暴露后变量不进入基线调整集。上传新数据时请自行确认时序。','Known identifiers, potential colliders, mediators and recorded post-exposure fields are excluded from the baseline set. Verify timing for new uploads.')}</p>
    <div class="lx-controls">${b('review',t('核对共同样本与假设','Review sample and assumptions')+' →',true)}${b('data',t('下载当前队列','Download current cohort'))}</div></section>`
 }
 function plan(){
   const mod=flag=>flag?'Logistic (0/1)':t('线性回归','Linear regression')
   return `<section class="lx-panel">
    ${stats([[t('原始人数','Source n'),c.rows.length],[t('共同样本','Complete cases'),d.n],[t('因缺失排除','Excluded'),c.rows.length-d.n],[t('调整列数','Adjustment columns'),d.cols.length-3]])}
    <div class="lx-grid">${table([t('模型','Model'),t('响应','Response'),t('形式','Link')],[[t('中介模型','Mediator'),o.m,mod(d.isBinary[1])],[t('结局模型','Outcome'),o.y,mod(d.isBinary[2])]])}
    <div>${t('时间顺序','Ordering')}　${h(o.w)} → ${h(o.m)} → ${h(o.y)}
    <p>${h(d.cols.slice(3).join(' · '))||t('未调整','Unadjusted')}</p></div></div>
    <details><summary>${t('逐列缺失与纳入规则','Missingness by field and exclusions')}</summary>${table([t('字段','Field'),t('缺失数','Missing')],d.missingRows)}<p>${t('两个回归与重抽样使用同一完整样本，逐列缺失可重叠。未插补缺失值。','Both models and resampling use one complete-case dataset. Missing counts may overlap. No imputation.')}</p></details></section>
    <section class="lx-panel"><h2>${t('分析前记录','Prespecification')} · AGReMA</h2>
    ${revision?hint(t('已查看本批数据结果。修改后的分析将记录为探索性。','Results have been viewed. Revised analyses are marked exploratory.'),true):''}
    ${area('goal',t('研究问题与目标人群','Question and population'),o.goal,2)}
    <div class="lx-grid">${area('timeline',t('W、M、Y 的测量时间和顺序','Measurement times and order'),o.timeline)}${area('why',t('共同原因与纳入依据','Confounders and justification'),o.why)}</div>
    <div class="lx-grid" style="--n:4">${select('primary',t('主估计量','Primary estimand'),effectKeys.map(q=>[q,q+' · '+effectNames(t)[q]]),o.primary)}
    ${field('boot',t('个体重抽样','Bootstrap replicates'),o.boot,'type="number" min="100" max="3000"')}${field('seed',t('随机种子','Seed'),o.seed,'type="number" min="0"')}${field('protocol',t('方案编号或版本','Protocol version'),o.protocol,'maxlength="160"')}</div>
    ${hint(t('自然效应需要控制 W–M、W–Y 与 M–Y 间的共同原因，且没有由 W 引起的 M–Y 共同原因。有时间依赖混杂、删失或聚类抽样时请另选设计。','Natural effects require confounding control for W–M, W–Y and M–Y without exposure-induced mediator–outcome confounders. Use a different design for time-varying confounding, censoring or clustered sampling.'))}
    <div class="med-check">${flag('privacy',t('已去标识化并核对个体独立性','De-identification and independence checked'),o.privacy)}${flag('review',t('已核对暴露早于中介、中介早于结局','Exposure precedes mediator, which precedes outcome'),o.review)}${flag('confounding',t('已审查混杂、重叠与模型假设，说明无法验证的部分','Reviewed confounding, support and model assumptions, including untestable conditions'),o.confounding)}</div>
    <div class="lx-controls">${b('edit',t('修改字段','Edit variables'))}${b('fit',t('锁定方案并估计','Lock plan and estimate'),true)}</div></section>`
 }
 function results(){
   const m=r.binaryY?100:1,unit=r.binaryY?t('风险差（百分点）','Risk difference (pp)'):t('均值差','Mean difference')
   fig=mediationPlot(o,r,v)
   const out=effectKeys.map(k=>[k+(k===o.primary?' *':''),effectNames(t)[k],identity[k],interval(r.effects[k],4,m)])
   const extra=flag('view_diagnostics',t('重抽样与敏感性诊断','Bootstrap and sensitivity checks'),v.diagnostics)+select('view_estimand',t('查看分布','Distribution'),effectKeys.map(k=>[k,k]),v.estimand)
   const issues=[
     !r.intervals?t('有效重抽样不足 90%，全部区间已隐藏。请检查样本稀疏性、分离和共线性。','Fewer than 90% valid bootstrap fits. Intervals are withheld. Review sparsity, separation and collinearity.'):r.valid<r.B?t('部分重抽样失败，区间只用有效样本。','Some bootstrap fits failed. Intervals use valid fits only.'):null,
     !r.overlap?t('中介变量在两组的 5% 至 95% 范围没有重叠。','Mediator central 90% ranges do not overlap.'):null,
     r.outside?t('固定的中介值超出某一组的观察范围，控制直接效应涉及外推。','The controlled mediator value is outside one group. CDE requires extrapolation.'):null,
     !r.sensitivity.length?t('残差相关敏感性曲线仅适用于两个线性且无交互的模型。当前显示取值支持范围。','Residual-correlation sensitivity requires two additive linear models. This view shows support instead.'):null]
   return `<section class="lx-panel">
    <div class="lx-between"><h2>${t('自然效应与总效应','Natural and total effects')} · ${unit}</h2><span class="lx-chip">${revision>1?t('探索性修订','Exploratory revision'):t('本次方案','This plan')} · ${stamp.slice(0,12)}</span></div>
    ${table([t('估计量','Estimand'),t('含义','Meaning'),t('对比','Contrast'),r.intervals?t('估计 [95% CI]','Estimate [95% CI]'):t('估计','Estimate')],out)}
    <p class="lx-note">${t('星号表示主估计量。Eij 为将暴露设在 Wi、中介取自 Wj 处的分布后，按样本基线特征平均的结局。','An asterisk marks the primary estimand. Eij standardizes outcomes at exposure Wi with M drawn under Wj, averaged over sample baseline profiles.')}</p>
    ${hint(r.mediated==null?t('不展示中介比例。总效应区间含零、方向相反或重抽样不稳定时，该比值可能误导。','Proportion withheld for an uncertain total effect, opposing pathways or unstable bootstrap.'):t('描述性比例 TNIE / TE 为 ','Descriptive TNIE / TE ')+pct(r.mediated,2)+t('。仅对应第一种分解，未给比例区间。','. This applies to the first decomposition only. No ratio interval is estimated.'))}
    ${issues.filter(Boolean).map((s,i)=>hint(s,i<issues.filter(Boolean).length-1||r.sensitivity.length)).join('')}
    <details><summary>${t('反事实均值与拟合记录','Counterfactual means and fit record')}</summary>
    ${table(['Eij','W','M(W)','Y [95% CI]'],['E00','E01','E10','E11'].map(k=>[k,r.contrast[+k[1]],r.contrast[+k[2]],interval(r.effects[k],5)]))}
    <pre>${h(JSON.stringify({encoded_columns:d.cols,...r.model,success:r.valid,failed:r.failed},null,2))}</pre></details>
    <div class="lx-controls">${b('edit',t('修改分析','Edit analysis'))}${b('table',t('效应表 CSV','Effect table CSV'))}</div>
    </section>${artSection(fig,v,extra)}
    <section class="lx-panel"><h2>${t('报告与复算','Report and replay')}</h2><pre>${h(specText(r,o))}</pre>
    <p class="lx-note">${t('未选择纳入输入时，包内只有统计结果、解读、参数、源代码和输入规范。离线复算需提供相同输入。','The default bundle includes estimates, readings, settings, source and input schema. Replaying requires the same inputs.')}</p>
    ${flag('include',t('在本地 ZIP 内加入去标识化分析矩阵，可能涉及敏感数据','Include coded input rows in the local ZIP. May contain sensitive values.'),include)}
    <div class="lx-controls">${b('package',t('下载复算包','Download replay bundle'),true)}${b('share',t('共享队列至临床研究','Share cohort with Clinical studies'))}</div></section>`
 }
 function render(){
    root.innerHTML=`<div class="lx-head"><div><div class="lx-kicker">CLINICAL STUDIES　 /　 MEDIATION</div><h1>${t('中介分析','Mediation analysis')}</h1>
      <p>${t('将总效应分为直接与间接路径，比较两种分解，并检查结论依赖的假设。','Decompose a total effect along direct and indirect paths, compare two decompositions and review assumptions.')}</p>
      <a href="#clinic">← ${t('临床研究','Clinical studies')}</a></div>
      <div class="lx-controls">${b('demo',t('运行围术期示例','Run surgical example'),true)}${b('import',t('导入队列','Import cohort'))}<input hidden type="file" accept=".csv,.tsv,.txt,.xlsx"></div></div>
    <div class="med-steps">${names().map(([label,i],k)=>`<button type="button" data-act="stage" data-index="${k}" aria-pressed="${step===k}" ${k>0&&!d||k===2&&!r?'disabled':''}><b>0${i}</b>${label}</button>`).join('')}</div>
    ${o.demo?hint(t('当前为围术期模拟队列。示例中的时序假设和所有估计仅供方法学习。','Simulated surgical cohort. Timing and estimates are for method demonstration only.')):''}
    ${step===0?inputs():step===1?plan():results()}
    <section class="lx-panel"><h3>${t('报告规范与方法参考','Reporting and method references')}</h3>
    <p>${t('浏览器运行本地 NumPy 与 SciPy。二分类中介精确求和，连续中介与二分类结局采用 24 点 Gauss–Hermite 求积。逐个体有放回抽样，两个模型在每次重抽样内重新拟合。','NumPy and SciPy run locally. Binary M uses exact summation. Continuous M with a binary outcome uses 24-point Gauss–Hermite quadrature. Each person-bootstrap replicate refits both regressions.')}</p>${sources(refs)}</section>`
 }

 const basename=()=>'mediation-'+stamp.slice(0,8)
 const estimates=()=>csv([['term','estimate','lo95','hi95','scale'],...Object.entries(r.effects).map(([k,u])=>[k,u.est,u.lo,u.hi,k.length<3?'path':r.binaryY?'probability':'outcome'])])
 function bundle(){
   const {matrix,...params}=d.payload,{draws,source,...output}=r
   const options={...o,id:o.id?'[coded ID omitted]':'',matrixColumns:d.cols}
   const files={...artPackage(fig),'mediation_stats.py':source,'README.txt':'ResearchLab · mediation\nPython 3, numpy '+r.numpy+', scipy '+r.scipy+'\npython mediation_stats.py input.json output.json\ninput.json = parameters.json plus matrix (rows of complete, encoded data). See protocol.json, matrixColumns.\nY scale for binary outcomes is probability. Plots express effects in percentage points.\n'+specText(r,o),
   'effects.csv':estimates(),'bootstrap.csv':csv([r.keys,...draws]),'protocol.json':JSON.stringify({settings:options,input_sha256:c.hash,run_sha256:stamp,revision,missing:d.missingRows},null,2),
   'parameters.json':JSON.stringify(params,null,2),'result.json':JSON.stringify(output,null,2)}
   if(include)files['input.json']=JSON.stringify(d.payload)
   save(basename()+'.zip',zip(files),'application/zip')
 }
 const fit=async demo=>{
   if(busy)return
   if(demo)reset(await example('peri'))
   d=prepareMediation(c,o)
   confirmPlan(o)
   busy=true
   try{
     const digest=await sha(JSON.stringify([c.hash,o,d.cols,d.payload]))
     await ctx.work(t('拟合中介与结局模型并重抽样','Refitting mediation and outcome models'),async()=>{
        const ans=await ctx.api('mediation/fit',d.payload)
        if(!root.isConnected)return
        if(last!==digest)revision++
        r=ans;stamp=last=digest;step=2;v=defaults(o);render()
     })
   }finally{busy=false}
 }
 useButtons(root,ctx,{
   demo:()=>fit(true),import:()=>$('input[type=file]').click(),data:()=>save('mediation-cohort.csv',c.text,'text/csv'),
   fit:()=>fit(false),review:()=>{d=prepareMediation(c,o);step=1;render()},edit:()=>{step=0;render()},
   stage:el=>{step=+el.dataset.index;render()},table:()=>save('estimates.csv',estimates(),'text/csv'),
   share:()=>{setCohort({...c,ack:o.privacy,question:o.goal,fields:c.fields.map(a=>({...a,role:a.key===o.w?'w':a.key===o.m?'mediator':a.key===o.y?'y':a.key===o.id?'id':o.x.includes(a.key)?'x':['y','x','w','mediator','id'].includes(a.role)?'ignore':a.role,categorical:o.cats.includes(a.key)}))});location.hash='#clinic'},
   package:bundle,...artButtons(ctx,()=>fig,basename,()=>c.source==='peri'?'ResearchLab · simulation':c.hash)
 })
 root.oninput=ev=>{
    const el=ev.target,k=el.name
    if(el.matches('textarea,input:not([type=checkbox]):not([type=file])')&&Object.hasOwn(o,k))o[k]=el.value
 }
 root.onchange=async ev=>{
   const el=ev.target,k=el.name
   try{
     if(el.type==='file'){if(el.files[0]){reset(await readFile(el.files[0]));render()}return}
     if(optionsChanged(el,v)){
        const p=$('[data-figure]'),y=p?.getBoundingClientRect().top
        render()
        if(p&&Number.isFinite(y))window.scrollBy(0,$('[data-figure]').getBoundingClientRect().top-y)
        return
     }
     if(k==='include'){include=el.checked;return}
     if(/^(x|cat)_\d+$/.test(k)){
        const [key,idx]=k.split('_'),field=c.fields[idx].key,kind=key==='x'?'x':'cats'
        o[kind]=o[kind].filter(a=>a!==field)
        if(el.checked)o[kind].push(field)
     }else if(Object.hasOwn(o,k))o[k]=el.type==='checkbox'?el.checked:el.value
     else return
     if(['w','m','y','id'].includes(k)){updateContrast(c,o);o.review=false;o.confounding=false}
     if(step===0)d=null
     r=null
     if(['w','m','y','id'].includes(k))render()
     else for(const node of root.querySelectorAll('.med-steps button'))if(+node.dataset.index>step)node.disabled=true
   }catch(err){ctx.warn(err.message)}
 }
 listenWhileMounted(root,render);listenWhileMounted(root,render,'lab-palette')
 render()
}
