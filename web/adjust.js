import {snapshot} from './publishing-reading.mjs?v=e268544052fa96'
import {withFigures} from './reading-visual.mjs?v=e268544052fa96'
import {adjustment} from './research-reading.mjs?v=e268544052fa96'
import {styleSheet,t,h,n,field,area,select,items,table,csv,parseCSV,sha,save,zip,listenWhileMounted,useButtons,palette,asPNG,svgText,svgFrame,svgLine} from './labkit.mjs?v=e268544052fa96'
import {analysisNote,refs,loadText,sampleFile} from './paper-pipeline.mjs?v=e268544052fa96'
import {sendTo,receive,packageFigure} from './handoffs.mjs?v=e268544052fa96'
const number=x=>x==null?'—':n(x,3),pval=x=>!Number.isFinite(x)?'—':x<.001?'<0.001':n(x,3)
const act=(k,label,primary=false,v='')=>`<button class="lx-button ${primary?'lx-primary':''}" data-act="${k}" data-v="${h(v)}">${label}</button>`
const families=()=>[['logit',t('Logistic 回归 · OR','Logistic · OR')],['poisson',t('改良 Poisson · 稳健 RR / PR','Modified Poisson · robust RR / PR')],['linear',t('线性回归 · β (HC3)','Linear · β (HC3)')],['cox',t('Cox 回归 · HR','Cox PH · HR')]]
const options=()=>[['',t('不纳入','Unused')],['1','Model 1'],['2','Model 2'],['3','Model 3'],['mediator',t('疑似中介','Mediator')],['collider',t('疑似碰撞变量','Collider')],['post',t('暴露后产生','Post-exposure')],['id',t('标识或不适用','Identifier / irrelevant')]]
const blockTitle=()=>[t('粗模型','Crude'),t('人口学特征','Demographics'),t('疾病与术前状态','History & baseline function'),t('手术相关因素','Procedure factors')]
const ignore=x=>/^(?:|na|null|nan|n\/a|\.|none)$/i.test(x.trim())
const safeCSV=rows=>rows.map(row=>row.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\n')
const label=i=>i?'Model '+i:t('粗模型','Crude')
const examplePlan=()=>({
 exposure:'hypotension',outcome:'aki',time:'',family:'logit',increment:1,population:'common',primary:3,
 blocks:[['age','sex','bmi'],['hypertension','diabetes','preop_ef'],['procedure','urgent']],
 categorical:{procedure:'CABG',sex:'0'},exclude:{postop_lactate:'mediator',icu_selected:'collider',stay_days:'post',followup_days:'post',event:'post'},
 reasons:[t('年龄、性别、BMI 可能同时关联暴露和结局。','Age, sex and BMI may relate to both exposure and outcome.'),t('暴露前的慢病与心功能可影响血流动力学和术后结局。','Preoperative disease and cardiac function may affect haemodynamics and outcome.'),t('术前确定的术式及急诊状态可能影响暴露和结局。','Planned procedure and urgency precede exposure and may affect both variables.')],
 why:t('按示例研究设计，预先纳入上述三个背景信息层，估计暴露的条件关联。','The example protocol includes all three pre-exposure blocks to estimate a conditional association.'),
 question:t('术中低血压与术后急性肾损伤的关联','Intraoperative hypotension and postoperative acute kidney injury'),
 unit:t('有对无','Yes vs no'),blockLabels:blockTitle().slice(1),rationale:{},notes:''
})
const blank=()=>({exposure:'',outcome:'',time:'',family:'logit',increment:1,population:'common',primary:3,blocks:[[],[],[]],categorical:{},exclude:{},reasons:['','',''],why:'',question:'',unit:'',blockLabels:blockTitle().slice(1),rationale:{},notes:''})
export function forestAdjusted(result,cfg){
 const values=result.fits,pool=values.flatMap(v=>[v.target.lower,v.target.upper])
 const log=result.model!=='linear',fn=x=>log?Math.log(x):x,rev=x=>log?Math.exp(x):x
 const low=Math.min(0,...pool.map(fn)),high=Math.max(0,...pool.map(fn)),span=(high-low||1)*1.20
 const mid=(low+high)/2,lo=mid-span/2,hi=mid+span/2
 const l=282,r=693,y0=116,step=65,b=y0+(values.length-.5)*step,width=1036,H=b+85
 const X=x=>l+(x-lo)*(r-l)/span
 const [tone,accent]=palette(),ink='#142f41'
 const text=(x,y,s,f=13.4,align='start',bold=false,color=ink)=>svgText(x,y,s,f,align,(bold?'font-weight="700" ':'')+'fill="'+color+'"')
 let out=text(14,24,'a',18,'start',true)+text(42,24,'Exposure association across adjustment sets',16,'start',true)
 out+=text(14,70,'Model',13.7,'start',true)+text(197,70,'N',13.7,'end',true)+text(261,70,'Events',13.7,'end',true)+text(723,70,result.measure+' (95% CI)',13.7,'start',true)+text(1020,70,'P',13.7,'end',true)
 out+=svgLine(12,83,width-12,83,'#486474',1.2)
 for(const [i,v] of values.entries()){
    const y=y0+i*step,primary=result.primary===v.index,co=primary?accent:tone,q=v.target
    if(primary)out+=`<rect x="10" y="${y-step/2+1}" width="${width-20}" height="${step-2}" fill="${co}" fill-opacity=".07"/>`
    out+=text(14,y+5,(v.index?'Model '+v.index:'Crude')+(primary?' *':''),14,'start',primary)+text(197,y+5,v.n,13.8,'end')+text(261,y+5,v.events??'—',13.8,'end')
    out+=svgLine(X(fn(q.lower)),y,X(fn(q.upper)),y,co,2.2)
    for(const j of [q.lower,q.upper])out+=svgLine(X(fn(j)),y-5,X(fn(j)),y+5,co,1.8)
    out+=`<rect x="${X(fn(q.estimate))-5}" y="${y-5}" width="10" height="10" fill="${co}"/>`
    out+=text(723,y+5,number(q.estimate)+' ('+number(q.lower)+', '+number(q.upper)+')',13,'start',primary)+text(1020,y+5,pval(q.p),13,'end')
 }
 out+=svgLine(X(0),83,X(0),b,'#637888',1.3,'stroke-dasharray="5 5"')+svgLine(l,b,r,b,'#243e4b',1.35)
 const ticks=[0]
 for(const i of [0,1,2,3,4]){const u=lo+i*span/4;if(ticks.every(a=>Math.abs(a-u)>.14*span))ticks.push(u)}
 for(const v of ticks)out+=svgLine(X(v),b,X(v),b+5,ink,1.1)+text(X(v),b+21,Number(rev(v).toPrecision(3)),12.3,'middle')
 out+=text((l+r)/2,b+43,result.measure+(log?' · log scale':''),13.3,'middle')
 out+=text(14,H-10,'* Primary model. '+(result.population==='common'?'Same complete-case cohort in all models.':'Complete cases vary across models.')+' 95% confidence intervals.',12,'start',false,'#465c6b')
 return svgFrame(out,width,H,'Exposure association · '+cfg.exposure+' → '+cfg.outcome)
}
export function synthetic(cfg){
 const names=[cfg.exposure,cfg.outcome,...(cfg.family==='cox'?[cfg.time]:[]),...cfg.blocks.flat()]
 const rows=[names]
 let seed=31991
 const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
 for(let j=0;j<460;j++)rows.push(names.map((k,i)=>{
   const u=random()
   if(!i)return cfg.increment===1?+(u>.5):u*4
   if(i===1)return cfg.family==='linear'?u*12:+(u<.44)
   if(cfg.family==='cox'&&k===cfg.time)return 1+u*30
   return Object.hasOwn(cfg.categorical,k)?u>.5?String(cfg.categorical[k]):cfg.categorical[k]==='other'?'new':'other':1+u
 }))
 return {csv:safeCSV(rows),n:rows.length-1,columns:names}
}
const errors=(cond,cn,en)=>{if(!cond)throw Error(t(cn,en))}
const reserved=k=>['__proto__','prototype','constructor'].includes(k)
let saved=null
export async function mount(main,ctx){
 styleSheet();styleSheet('adjust')
 main.innerHTML='<div class="lx adj" translate="no"></div>'
 const el=main.firstChild,$=k=>el.querySelector(k),seed=receive('adjust')
 let state=saved||{plan:blank(),text:'',profile:[],file:'',lock:null,check:null,fit:null,hadFit:false,record:[],step:0,demo:false,paper:false},a=state.plan
 const active=()=>[a.exposure,a.outcome,...(a.family==='cox'?[a.time]:[])]
 const role=k=>a.exclude[k]||String(a.blocks.findIndex(b=>b.includes(k))+1).replace(/^0$/,'')
 const summary=()=>a.blocks.map((b,i)=>[i+1,...b])
 function dropRole(k){
   for(const row of a.blocks){const i=row.indexOf(k);if(i!==-1)row.splice(i,1)}
   delete a.exclude[k];delete a.categorical[k]
 }
 async function loadData(text,file,cfg,demo=false){
   const rows=parseCSV(text)
   errors(rows.length>=12&&rows.length<=100000,'需 12–100,000 行。','Use 12–100,000 rows.')
   const keys=Object.keys(rows[0])
   errors(keys.length>=3&&keys.length<=500&&keys.length*rows.length<=5000000&&!keys.some(reserved),'请使用 3–500 个有效列名，上限 500 万格。','Use 3–500 valid columns, up to 5 million cells.')
   const profile=keys.map(k=>{
      const valid=rows.map(row=>String(row[k]??'').trim()).filter(v=>!ignore(v))
      const vals=[...new Set(valid)].sort()
      return {key:k,count:rows.length,missing:rows.length-valid.length,levels:vals.length<=15?vals:[],n:vals.length,numeric:valid.every(x=>Number.isFinite(Number(x)))}
   })
   const plan=cfg||blank()
   if(!cfg&&seed?.fromClinic&&seed?.roles&&file===t('已传入数据','Transferred data')){
    const by=r=>seed.roles.filter(f=>f.role===r).map(f=>f.variable)
    plan.exposure=by('w')[0]||'';plan.outcome=by('y')[0]||''
    const outcome=profile.find(f=>f.key===plan.outcome)
    if(outcome?.n>2&&outcome.numeric)plan.family='linear'
    const templ=examplePlan()
    const pri=seed.source==='peri'
    plan.blocks=pri?templ.blocks.map((arr,i)=>by('x').filter(k=>arr.includes(k)||(!i&&!templ.blocks.flat().includes(k)))):[by('x'),[],[]]
    plan.primary=plan.blocks.reduce((r,v,i)=>v.length?i+1:r,0)
    if(pri){plan.why=templ.why;plan.reasons=templ.reasons;plan.question=templ.question;plan.unit=templ.unit}
    else plan.blockLabels[0]=t('基线协变量','Baseline covariates')
    for(const f of seed.roles){
      if(['mediator','collider','post'].includes(f.role))plan.exclude[f.variable]=f.role
      if(f.role==='x'&&f.type==='category'){const ref=profile.find(v=>v.key===f.variable)?.levels?.[0];if(ref!=null)plan.categorical[f.variable]=ref}
    }
    demo=['peri','rct','seq'].includes(seed.source)
   }
   if(!cfg&&seed?.question)plan.question=seed.question
   state={...state,plan,text,profile,file,lock:null,fit:null,check:null,hadFit:false,record:[],step:0,demo,hash:await sha(text)}
   a=state.plan;render()
 }
 function refresh(){
   const named=active()
   errors(named.every(Boolean)&&new Set(named).size===named.length,'请分开设置暴露、结局和时间。','Select distinct exposure, outcome and time roles.')
   errors(a.why.trim().length>=2&&a.question.trim().length>=2,'请写明研究问题及预先选择主模型的依据。','State the research question and justify your primary model.')
   errors(a.blocks.some(b=>b.length)&&a.blocks.every((b,i)=>!b.length||a.reasons[i].trim().length>=2),'请为每个使用的调整层填写纳入依据。','Justify every active block.')
   errors(!a.primary||a.blocks[a.primary-1].length,'主模型对应的调整层为空。','The primary adjustment block is empty.')
   for(const k of a.blocks.flat()){
      const f=state.profile.find(v=>v.key===k)
      errors(f&&(f.numeric||Object.hasOwn(a.categorical,k)),k+' 需设为分类并指定参考水平。',k+' needs a reference level.')
   }
   errors(a.increment>0&&Number.isFinite(a.increment),'暴露增量必须大于 0。','Choose a positive exposure increment.')
 }
 function planCards(){
   const list=[[],...a.blocks]
   return `<div class="adj-chain">${list.map((b,i)=>`<div class="${a.primary===i?'chosen':''}"><header><b>${label(i)}</b>${a.primary===i?'<small>★ '+t('主模型','Primary')+'</small>':''}</header><h3>${h(i?a.blockLabels[i-1]:t('只纳入暴露','Exposure alone'))}</h3>
   <p>${i?(b.length?'＋ '+h(b.join(' · ')):t('跳过空层','Skip empty block')):h(a.exposure||t('未选择','Not selected'))}</p>
   <small>${t('累计变量','Cumulative variables')} ${(a.exposure?1:0)+a.blocks.slice(0,i).flat().length}</small></div>`).join('')}</div>`
 }
 function baseForm(){
   const opts=[['',t('请选择','Select')],...state.profile.map(d=>[d.key,d.key])]
   return `<section class="lx-panel"><div class="lx-between"><div><h2>${t('暴露、结局与分析样本','Exposure, outcome and population')}</h2>
   <small>${h(state.file)} · ${state.profile[0].count} ${t('行','rows')} · ${state.profile.length} ${t('列','columns')}</small></div>${state.demo?'<span class="lx-chip">'+t('模拟数据 · 非临床结论','Simulation only')+'</span>':''}</div>
   ${area('question',t('研究问题','Research question'),a.question,2,'maxlength="600"')}
   <div class="lx-grid" style="--n:3">${select('family',t('回归方法','Regression'),families(),a.family)}${select('exposure',t('暴露变量','Exposure'),opts,a.exposure)}${select('outcome',a.family==='cox'?t('事件列，1 为发生','Event (1 = occurred)'):a.family==='linear'?t('连续结局','Continuous outcome'):t('结局，1 为发生','Outcome (1 = event)'),opts,a.outcome)}
   ${a.family==='cox'?select('time',t('随访时间','Time'),opts,a.time):''}
   ${field('increment',t('每增加多少单位，0/1 暴露填 1','Contrast increment, 1 for binary'),a.increment,'type="number" min="0.0000001" step="any"')}${field('unit',t('暴露对比或单位','Exposure contrast / unit'),a.unit,'maxlength="120"')}${select('population',t('主分析样本','Primary sample'),[['common',t('固定共同完整病例','Same complete cases')],['available',t('按模型可用样本','Per-model complete cases')]],a.population)}</div>
   <div class="lx-info">${t('每行对应一位独立受试者。暴露可为数值或 0/1。计时起点、变量采集时点和潜在因果关系由研究者判断。不要自动纳入中介、碰撞变量和暴露后信息。','One independent subject per row. Use a numeric or binary 0/1 exposure. Assess timing and causal roles. Avoid automatic inclusion of mediators, colliders or post-exposure variables.')}</div>
   <div class="lx-controls">${act('step',t('分配协变量','Assign covariates'),true,'1')}${act('download',t('下载当前数据','Download data'))}</div></section>`
 }
 function blockForm(){
   const free=state.profile.filter(r=>!active().includes(r.key))
   const opts=(key,items0,current,i)=>`<select data-var="${i}" data-type="${key}" aria-label="${h(state.profile[i].key+' · '+key)}">${items(items0,current)}</select>`
   return `<section class="lx-panel"><h2>${t('按采集时间和因果角色分层','Group covariates by timing and causal role')}</h2>
   <p class="lx-note">${t('每层只选新增变量。前面的变量会自动保留。分类项按参考水平生成哑变量，预判的中介和碰撞变量仅进入排除记录。','Choose new covariates only. Earlier blocks carry forward. Factors use reference coding. Mediators and colliders are recorded as exclusions.')}</p>
   <div class="lx-scroll adj-fields"><table><thead><tr>${[t('列名','Field'),t('缺失','Missing'),t('唯一值','Levels'),t('分层或排除','Block or exclusion'),t('变量类型','Type'),t('参考值','Reference'),t('选择依据，选填','Note, optional')].map(k=>'<th>'+k+'</th>').join('')}</tr></thead><tbody>
   ${free.map(v=>{
       const i=state.profile.indexOf(v),r=role(v.key),inc=/^[123]$/.test(r),cat=Object.hasOwn(a.categorical,v.key),can=v.levels.length>=2
       const modes=[...(v.numeric?[['numeric',t('连续或 0/1','Numeric / binary')]]:[]),...(can?[['cat',t('分类','Factor')]]:[])]
       return `<tr class="${inc?'used':r?'out':''}"><td>${h(v.key)}</td><td>${v.missing}</td><td>${v.n}</td><td>${opts('role',options(),r,i)}</td>
       <td>${inc&&modes.length?opts('dataType',modes,cat?'cat':'numeric',i):inc?t('请先整理','Recode first'):'—'}</td><td>${inc&&cat?opts('ref',v.levels.map(x=>[x,x]),a.categorical[v.key],i):'—'}</td>
       <td><input data-why="${i}" maxlength="240" aria-label="${h(v.key+' '+t('说明','Note'))}" value="${h(a.rationale[v.key]||'')}"></td></tr>`
   }).join('')}</tbody></table></div>
   <div class="lx-controls">${act('step',t('返回研究设计','Study design'),false,0)}${act('step',t('设置主模型和依据','Define rationale and primary model'),true,2)}</div></section>`
 }
 function confirmForm(){
   return `<section class="lx-panel"><h2>${t('先记录依据，再估计效应','Record the rationale before estimation')}</h2>
      <p class="lx-note">${t('层名和依据可按研究设计改写。空层跳过。这里记录当前会话中的分析计划，不能替代外部预注册。','Adapt block labels and rationale to the design. Empty blocks are skipped. This session record is not public preregistration.')}</p>
      <div class="lx-grid" style="--n:3">${summary().map(([i,...v])=>`<div class="adj-block">${field('block-'+i,label(i),a.blockLabels[i-1],'maxlength="65"')}<small>${h(v.join(' · ')||t('空层','Empty block'))}</small>
      ${area('reason-'+i,t('新增变量的依据','Why add this block?'),a.reasons[i-1],4,'maxlength="900"')}</div>`).join('')}</div>
      <div class="lx-grid">${select('primary',t('预先指定主模型','Prespecified primary'),[0,1,2,3].map(i=>[i,label(i)]),a.primary)}${field('notes',t('方案编号、版本或预注册号','Protocol, version or registration'),a.notes||'','maxlength="200"')}</div>
      ${area('why',t('选择主模型的临床与研究设计依据','Rationale for primary selection'),a.why,3,'maxlength="1000"')}
      ${state.hadFit?`<div class="lx-warning">${t('已查看过本批数据的结果，后续重设会标记为探索性修改。','Results have been seen for this dataset. A revised plan is marked exploratory.')}</div>`:''}
      <div class="lx-controls">${act('step',t('修改角色','Edit roles'),false,1)}${act('lock',t('锁定本次方案','Lock this plan'),true)}</div></section>`
 }
 const lockbar=()=>`<section class="lx-panel"><div class="lx-between"><div><b>${state.lock.exploratory?t('探索性修订','Exploratory revision'):t('本次分析方案已锁定','Plan locked for this run')}</b><p class="lx-note">${h(state.lock.time)} · SHA-256 ${state.lock.id.slice(0,24)}</p></div><div class="lx-controls">${act('unlock',t('解除并修订','Revise'))}${act('plan',t('下载分析计划','Save plan'))}${!state.fit?act('run',t('拟合各层模型','Fit all models'),true):''}</div></div>
 <p>${h(a.question)} · ${h(a.exposure)} → ${h(a.outcome)} · ${h(label(a.primary))} · ${h(a.why)}</p></section>`
 function report(){
   const o=state.fit
   const estimates=o.fits.map(f=>[label(f.index)+(f.index===o.primary?' *':''),f.n,f.events??'—',f.slopes,number(f.target.estimate),number(f.target.lower)+' – '+number(f.target.upper),pval(f.target.p),number(f.max_vif),f.ci])
   const warnings=[...new Set(o.fits.flatMap(f=>f.warnings))]
   const primary=o.fits.find(f=>f.index===o.primary),same=o.fits.every(f=>f.complete_hash===primary.complete_hash)
   const cols=[t('模型','Model'),'N',t('事件','Events'),t('参数数','Slopes'),o.measure,'95% CI','P',t('最大 VIF','Max VIF'),t('标准误与区间','Inference')]
   const factors=o.fits.flatMap(m=>m.coefficients.map(v=>[label(m.index),v.term,number(v.estimate),number(v.lower),number(v.upper),pval(v.p),number(v.beta),number(v.se),number(v.vif)]))
   return `<section class="lx-panel">
     <div class="lx-between"><h2>${t('逐层调整的暴露关联','Exposure across adjustment sets')}</h2><span class="lx-chip">${h(label(o.primary))} · ${h(o.measure)} ${number(o.estimate)}</span></div>
     <div class="lx-grid lx-counts" style="--n:4">${[[t('纳入前','Input N'),o.n],[t('共同完整病例','Common complete cases'),o.n_common],[t('主分析样本','Primary N'),primary.n],[t('事件数','Events'),primary.events??'—']].map(([k,v])=>`<div class="lx-stat"><small>${k}</small><b>${v}</b></div>`).join('')}</div>
     ${!same?`<p class="lx-warning">${t('各模型使用的人群不同。比较时先检查共同样本结果。','The analysis sample changes. Compare the common-sample estimates first.')}</p>`:''}
     <p class="lx-note">${t('暴露增量','Contrast')}　${a.increment} ${h(a.unit)}　·　${same?t('逐行核对过样本，四组或所有有效模型使用同一人群。','Verified row membership is identical in all fitted models.'):t('样本随模型变化','Sample varies by model')}</p>
     <div class="lx-chart adj-forest">${forestAdjusted(o,a)}</div>${withFigures(adjustment(o,a,label),[forestAdjusted(o,a)])}
     ${table(cols,estimates)}
     <div class="lx-controls">${act('bundle',t('结果、方案与复算脚本','Results & replay'),true)}${act('export','SVG')}${act('png','600 ppi PNG')}${act('poster',t('放入海报','Poster'))}${act('studio',t('论文组图','Figure studio'))}${act('agent',state.paper?t('带回论文智能体','Return to paper workspace'):t('生成 MCP 工具','Build MCP tool'))}</div>
     <label class="lx-check"><input type="checkbox" name="withData"> ${t('在本地结果包中包含原始 CSV。可能含敏感记录。','Include original CSV in the local archive. It may contain sensitive data.')}</label>
   </section>
   <section class="lx-panel"><h2>${t('缺失与样本漂移','Missingness and changing samples')}</h2>
   ${table([t('模型','Model'),t('可用人数','Available N'),t('本层新增排除','Newly excluded'),t('累计排除','Excluded'),t('相同样本效应','Common effect'),t('按各层样本效应','Available effect')],o.flow.map((f,i)=>{
      const common=(o.population==='common'?o.fits:o.sensitivity)[i],avail=(o.population==='available'?o.fits:o.sensitivity)[i]
      const eff=v=>v.error||number(v.target.estimate)+' ('+number(v.target.lower)+', '+number(v.target.upper)+')'
      return [label(f.index),f.available,f.incremental,f.excluded,eff(common),eff(avail)]
   }))}
   <details><summary>${t('按变量查看缺失','Missingness by variable')}</summary>${table([t('字段','Variable'),'N missing','%'],o.missing.map(r=>[r.field,r.n,(r.rate*100).toFixed(2)]))}</details>
   <div class="lx-info">${t('共同样本有利于模型比较，但完整病例选择仍可能产生偏倚。OR 和 HR 具有不可折叠性，数值变化不能直接解释为消除了多少混杂。','Common cases support comparison, but complete-case selection can still bias associations. OR and HR are non-collapsible. A change in estimate does not quantify confounding removed.')}</div></section>
   <section class="lx-panel"><h2>${t('模型诊断与解释边界','Diagnostics and interpretation')}</h2>
   ${warnings.map(v=>'<p class="lx-warning">'+h(v)+'</p>').join('')}
   ${table([t('模型','Model'),t('标准化条件数','Scaled condition number'),'VIF max',t('截距','Intercept'),t('同一批样本的标记','Row index digest')],o.fits.map(f=>[label(f.index),number(f.condition),number(f.max_vif),number(f.intercept),f.complete_hash.slice(0,14)]))}
   ${primary.balance?table([a.exposure,'N',t('事件','Events'),t('结局均值','Outcome mean')],primary.balance.map(r=>[r.level,r.n,r.events??'—',number(r.mean)])):''}
   <details><summary>${t('查看全部系数和 VIF','Show coefficients and VIF')}</summary><p>${t('系数和标准误对应一单位，暴露效应按设定增量呈现。其他协变量的条件系数不能直接解释为各自的因果效应。','Coefficients and SEs are per unit. The exposure estimate uses your increment. Conditional covariate terms do not identify separate causal effects.')}</p>${table(['Model','Term',o.measure,'L95','U95','P','β','SE','VIF'],factors)}</details>
   <p class="lx-note">${t('建模前要核对测量时点和变量角色，检查潜在非线性和聚类。仅根据统计显著性挑选主模型会改变推断基础。','Review measurement timing, non-linearity and clustering. Selecting the primary model by significance undermines inference.')}${o.model==='cox'?t(' 另需检查比例风险假设与删失机制。',' Also assess proportional hazards and censoring.'):''}</p></section>`
 }
 function render(){
   saved=state
   el.innerHTML=`<div class="lx-head"><div><div class="lx-kicker"><a href="#tools">ResearchLab</a>　/　STROBE</div>
    <h1>${t('分层调整回归','Sequential adjustment')}</h1><small>${t('根据临床依据逐层加入变量，在共同样本中比较暴露关联。','Prespecify covariate blocks and compare exposure estimates on a common sample.')}</small></div>
    <div class="lx-controls"><a href="#paperagent">${t('论文复现与分析','Paper replication')} ↗</a><a href="#open/clinical">${t('临床预测','Prediction')} ↗</a></div></div>
    <section class="lx-panel"><div class="lx-between"><div><strong>${h(state.file||t('导入研究数据','Import observations'))}</strong><div class="lx-note">${state.hash?'SHA-256 '+state.hash.slice(0,17):'CSV · TSV · XLSX'}</div></div>
    <div class="lx-controls"><label class="adj-file">${t('加载表格','Import table')}<input type="file" accept=".csv,.tsv,.txt,.xlsx" name="file"></label>
    <label class="adj-file">${t('读取方案','Load plan')}<input type="file" name="restore" accept=".json"></label>
    ${act('demo',t('围术期模拟示例','Perioperative simulation'))}</div></div>
    ${planCards()}</section>
    ${state.lock?lockbar()+(state.fit?report():''):`<div class="adj-nav">${[t('研究设计','Design'),t('协变量角色','Covariates'),t('调整依据','Rationale')].map((q,i)=>act('step','0'+(i+1)+'  '+q,state.step===i,i)).join('')}</div>${state.profile.length?[baseForm,blockForm,confirmForm][state.step]():''}`}
    <div class="lx-controls adj-links">${['strobe','confound','nons'].map(k=>`<a href="${refs[k][1]}" rel="noopener noreferrer" target="_blank">${refs[k][0]} ↗</a>`).join('')}
    <a target="_blank" rel="noopener noreferrer" href="https://pubmed.ncbi.nlm.nih.gov/15033648/">Zou · Modified Poisson ↗</a>
    <a target="_blank" rel="noopener noreferrer" href="https://pubmed.ncbi.nlm.nih.gov/23371353/">Table 2 fallacy ↗</a></div>`
 }
 function read(k,v){
   if(state.lock)return
   if(k.startsWith('reason-'))a.reasons[+k.slice(7)-1]=v
   else if(k.startsWith('block-'))a.blockLabels[+k.slice(6)-1]=v
   else if(['question','notes','why','unit'].includes(k))a[k]=v
   else if(k==='increment')a.increment=Number(v)
 }
 el.oninput=ev=>{
    const e=ev.target
    if(e.dataset.why&&!state.lock){a.rationale[state.profile[+e.dataset.why].key]=e.value;return}
    if(e.name&&e.type!=='file')read(e.name,e.value)
 }
 async function importFile(file,kind){
   if(!file)return
   if(kind==='file'){
     const {openTable}=await import('./sheet-in.mjs?v=e268544052fa96')
     const data=await openTable(file)
     return loadData(data.text,data.label+'.csv')
   }
   errors(file.size<=12000000,'文件超过 12 MB。','File exceeds 12 MB.')
   const text=await file.text()

   errors(!!state.text,'请先载入匹配的数据表。','Import the matching table first.')
   const doc=JSON.parse(text),c=doc.plan
   errors(doc.version==='researchlab.adjust.v1'&&doc.data===state.hash&&c&&JSON.stringify(c).length<55000,'方案与当前数据不匹配。','This plan does not match the data.')
   errors(doc.id===await sha(JSON.stringify({data:doc.data,plan:c,time:doc.time})), '方案摘要不匹配。','The plan digest does not match.')
   const keys=state.profile.map(v=>v.key)
   errors(c.blocks?.length===3&&Array.isArray(c.blockLabels)&&c.blocks.flat().every(k=>keys.includes(k))&&keys.includes(c.exposure)&&keys.includes(c.outcome)&&families().some(m=>m[0]===c.family)&&typeof c.increment==='number'&&[0,1,2,3].includes(c.primary)&&c.reasons?.length===3&&Object.keys(c.exclude||{}).every(k=>keys.includes(k))&&Object.keys(c.categorical||{}).every(k=>keys.includes(k)),'方案字段错误。','Invalid plan fields.')
   state.plan=a={...blank(),...c};state.lock=null;state.step=2;state.fit=null;state.hadFit=state.hadFit||!!doc.exploratory;render()
 }
 el.onchange=ev=>{
   const e=ev.target
   if(e.type==='file')return ctx.work(t('正在导入','Importing'),()=>importFile(e.files[0],e.name))
   if(state.lock)return
   const k=e.name,v=e.value
   if(k==='family'){
      a.family=v
      if(state.demo){
         a.outcome={logit:'aki',poisson:'aki',linear:'stay_days',cox:'event'}[v];a.time=v==='cox'?'followup_days':''
         a.question=t('术中低血压与','Intraoperative hypotension and ')+({logit:t('术后急性肾损伤','postoperative AKI'),poisson:t('术后急性肾损伤','postoperative AKI'),linear:t('住院天数','length of stay'),cox:t('随访事件','time to follow-up event')})[v]
         for(const col of ['event','stay_days','aki','followup_days'])if(!active().includes(col))a.exclude[col]='post'
      }
      for(const name of active())dropRole(name)
   }else if(['outcome','exposure','time','population','primary'].includes(k)){
      a[k]=k==='primary'?+v:v
      if(['time','outcome','exposure'].includes(k))dropRole(v)
   }else if(e.dataset.type){
      const f=state.profile[+e.dataset.var],key=f.key
      if(e.dataset.type==='role'){
         const original=a.categorical[key]
         dropRole(key)
         if(/^[123]$/.test(v)){a.blocks[+v-1].push(key);if(original!==undefined||!f.numeric&&f.levels.length>1)a.categorical[key]=original??f.levels[0]}
         else if(v)a.exclude[key]=v
      }else if(e.dataset.type==='dataType'){if(v==='cat')a.categorical[key]=f.levels[0];else delete a.categorical[key]}
      else if(e.dataset.type==='ref')a.categorical[key]=v
   }else return
   const scroll=$('.adj-fields')?.scrollTop||0
   render();if($('.adj-fields'))$('.adj-fields').scrollTop=scroll
 }
 async function lock(){
   refresh()
   const data=state.hash,time=new Date().toISOString(),plan=JSON.parse(JSON.stringify(a))
   const id=await sha(JSON.stringify({data,plan,time}))
   state.lock={version:'researchlab.adjust.v1',time,plan,data,id,exploratory:state.hadFit};state.record.push({time,id,exploratory:state.hadFit,model:a.primary});render()
 }
 async function fit(){
   errors(!!state.lock,'请先锁定方案。','Lock the plan first.')
   const v=await ctx.api('paperagent/run',{method:'adjust',csv:state.text,config:state.lock.plan})
   errors(v.result.input_sha256===state.hash,'输入文件发生变化，请重新核对。','Input changed. Recheck your study.')
   state.fit=v.result;state.check=v.check;state.hadFit=true;render()
   globalThis.LabAudit?.record?.('adjust/run',{config:a},v.result)
 }
 function archiveNotes(){
   return [h(a.question),label(a.primary)+' — '+a.why,...a.blocks.map((b,i)=>'Model '+(i+1)+' + '+b.join(', ')+' · '+a.reasons[i]),analysisNote(state.fit),state.fit.note,'Source · '+state.file,'Data SHA-256 '+state.hash,state.lock.exploratory?'Post-review changes · exploratory':'Locked in this session before fit. Not proof of preregistration.'].join('\n\n')
 }
 async function bundle(){
   const o=state.fit
   const out={'plan.json':JSON.stringify(state.lock,null,2),'plan-history.json':JSON.stringify(state.record,null,2),'results.json':JSON.stringify(o,null,2),'primary.csv':csv([o.columns,...o.rows]),'forest.svg':forestAdjusted(o,a),'notes.txt':archiveNotes(),
    'all-coefficients.csv':csv([['Model','Term',o.measure,'L95','U95','P','Beta','SE','VIF'],...o.fits.flatMap(m=>m.coefficients.map(v=>[label(m.index),v.term,v.estimate,v.lower,v.upper,v.p,v.beta,v.se,v.vif]))]),
    'sensitivity.csv':csv([['Model','Population','N','Events',o.measure,'L95','U95','P','Error'],...[...o.fits,...o.sensitivity].map(r=>[label(r.index),r.population,r.n,r.events,r.target?.estimate,r.target?.lower,r.target?.upper,r.target?.p,r.error])]),
    'missing.csv':csv([['Field','Missing','Fraction'],...o.missing.map(f=>[f.field,f.n,f.rate])]),
    'replay/adjust_engine.py':await loadText('adjust_engine.py.txt'),'replay/paper_tools.py':await loadText('paper_tools.py.txt'),'replay/replay.py':await loadText('agent-replay.py.txt'),
    'replay/paper.json':JSON.stringify({method:'adjust',config:a},null,2),'replay/requirements.txt':'numpy>=2,<3\nscipy>=1.13,<2\nstatsmodels>=0.14.5,<0.15\npandas>=2.2,<3\n',
    'replay/README.txt':'Python 3.12. Review files and install requirements in an isolated environment. Place the same UTF-8 table at data.csv. Run python replay.py data.csv --out new-results.json. Unit and contrast interpretation must match the study design.'}
   if($('[name=withData]')?.checked)out['replay/data.csv']=state.text
   save('ResearchLab-Adjusted.zip',zip(out),'application/zip')
 }
 async function agent(){
   const fixture=synthetic(a),ok=await ctx.api('paperagent/run',{method:'adjust',csv:fixture.csv,config:a})
   errors(ok.result.n===fixture.n,'测试表未通过。','Independent fixture failed.')
   sendTo('paperagent',{fromPaper:state.paper,question:a.question,config:a,csv:state.text,columns:fixture.columns,result:state.fit,check:state.check,caption:analysisNote(state.fit),source:state.file,synthetic:fixture.csv,syntheticN:fixture.n,disclosure:state.fit.note+' '+(state.lock.exploratory?'Exploratory changes.':'Locked before this fit.')})
 }
 const start=async()=>loadData(await loadText('perioperative-simulation.csv'),t('围术期模拟数据（固定种子 980425）','Perioperative simulation (seed 980425)'),examplePlan(),true)
 const pack=()=>packageFigure(forestAdjusted(state.fit,a),analysisNote(state.fit),state.file,csv([state.fit.columns,...state.fit.rows]),'',snapshot(el.querySelector('.adj-forest+.rl-read')))
 useButtons(el,ctx,{
   demo:start,step:b=>{state.step=+b.dataset.v;render()},
   lock,unlock:()=>{state.lock=null;state.fit=null;state.step=2;render()},
   plan:()=>save('ResearchLab-adjust-plan.json',JSON.stringify(state.lock,null,2),'application/json'),
   run:()=>ctx.work(t('拟合预设模型并复核样本','Fitting prespecified models and checking cohorts'),fit),
   bundle:()=>ctx.work(t('正在整理复算包','Preparing replay files'),bundle),
   agent:()=>ctx.work(t('以独立测试表验证工具','Checking a synthetic acceptance case'),agent),
   download:()=>save('study.csv',state.text,'text/csv'),
   export:()=>save('Adjusted-forest.svg',forestAdjusted(state.fit,a),'image/svg+xml'),
   png:async()=>save('Adjusted-forest.png',await asPNG(forestAdjusted(state.fit,a),4323),'image/png'),
   studio:()=>sendTo('figstudio',{figures:[pack()],title:a.question}),
   poster:()=>sendTo('poster',{...pack(),project:{title:a.question,takeaway:analysisNote(state.fit),results:analysisNote(state.fit),methods:families().find(v=>v[0]===a.family)[1]+' · '+a.why,sources:state.file,limits:state.fit.note}})
 })
 if(seed){state.paper=!!seed.paper;if(seed.csv)await loadData(seed.csv,t('已传入数据','Transferred data'),seed.config||null);else if(!state.profile.length){await start();state.paper=true}else render()}
 else if(!state.profile.length)await start()
 else render()
 listenWhileMounted(el,render);listenWhileMounted(el,render,'lab-palette')
}
