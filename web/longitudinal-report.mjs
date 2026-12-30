import {addArt} from './clinical-art-controls.mjs?v=ec74853b0a8b68'
import {t,n,h,select,field,area,table,save,zip,sha,utf8,csv} from './labkit.mjs?v=ec74853b0a8b68'
import {stats} from './causal-report.mjs?v=ec74853b0a8b68'
import {codeText,isUsable,setName,modelName,fitLabel,pathsOf,fmtP,longFigures} from './longitudinal-figures.mjs?v=ec74853b0a8b68'
import {longMethods,clinicalDemos} from './longitudinal-data.mjs?v=ec74853b0a8b68'
import {sum,mean,quantile} from './causal-data.mjs?v=ec74853b0a8b68'
import {Papa} from './vendor/research.mjs'

export const longRefs=()=>[
 ['clpm','Psychological Methods · 2015',t('区分组间差异和个体内波动','Separate stable differences and within-person change'),'https://doi.org/10.1037/a0038889'],
 ['clpm','Nature Communications · 2026',t('等值与自由路径敏感性比较','Sensitivity to lag constraints'),'https://www.nature.com/articles/s41467-026-76770-3'],
 ['clpm','RI-CLPM · Mulder & Hamaker',t('模型定义与 lavaan 语法','Specification and lavaan syntax'),'https://jeroendmulder.github.io/RI-CLPM/'],
 ['growth','lavaan · Growth',t('按测量时间定义增长因子','Define time scores for growth factors'),'https://lavaan.ugent.be/tutorial/growth.html'],
 ['growth','lavaan · Estimation',t('MLR 与缺失值极大似然','MLR and missing-data likelihood'),'https://lavaan.ugent.be/tutorial/est.html'],
 ['trajectory','GRoLTS',t('多起点、分类质量与透明报告','Multiple starts, classification quality and reporting'),'https://doi.org/10.1080/10705511.2016.1247646'],
 ['trajectory','JAMA Network Open · 2019',t('术后疼痛轨迹与远期结局','Postoperative pain trajectories and later outcomes'),'https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2755308'],
 ['trajectory','Epidemiology',t('警惕模型假设导致的虚假分组','Check for spurious trajectories'),'https://pmc.ncbi.nlm.nih.gov/articles/PMC9281109/'],
 ['trajectory','JSS · flexmix',t('按个体联合估计混合回归','Grouped mixture regression'),'https://cran.r-project.org/package=flexmix'],
 ['kmeans','Journal of Statistical Software',t('纵向数据聚类的设计参考','Longitudinal clustering reference'),'https://www.jstatsoft.org/article/view/v065i04/0'],
 ['kmeans','NeurIPS · 2007',t('有限样本下的稳定性局限','Limits of stability at finite n'),'https://proceedings.neurips.cc/paper_files/paper/2007/hash/812b4ba287f5ee0bc9d43bbf5bbe87fb-Abstract.html'],
 ['kmeans','scikit-learn',t('K-Means 实现与参数','K-means implementation and options'),'https://scikit-learn.org/stable/modules/generated/sklearn.cluster.KMeans.html']
]
export function notes(key,c){
 const list=longRefs().filter(([k])=>k===key)
 return `<section class="lg-sources"><div class="lx-between"><h3>${t('方法与研究示例','Methods and examples')}</h3><a href="${new URL('./samples/longitudinal-sources.txt',import.meta.url).href}" target="_blank" rel="noopener noreferrer">${t('示例来源','Data sources')} ↗</a></div>
 <div>${list.map(([,name,label,link])=>`<a href="${link}" rel="noopener noreferrer" target="_blank"><b>${name} ↗</b><span>${label}</span></a>`).join('')}</div></section>`
}
export const b=(action,label,primary=false,att='')=>`<button data-act="${action}" ${primary?'class="lx-primary"':''} ${att}>${label}</button>`
export const opt=(k,label,opts,value)=>select(k,label,opts,value)
export const flag=(k,label,v,disabled=false)=>`<label class="lx-check"><input type="checkbox" name="${k}" ${v?'checked':''} ${disabled?'disabled':''}/>${h(label)}</label>`
const detail=(label,inside)=>`<details><summary>${label}</summary>${inside}</details>`
export const pct=x=>x==null?'—':n(100*x,1)+'%'
const ci=q=>q?n(q.est)+' ('+n(q['ci.lower'])+', '+n(q['ci.upper'])+')':'—'
const fitIdx=(fit,k)=>fit[k+'_robust']??fit[k+'_scaled']??fit[k]
const pText=p=>p==null?'—':p<.001?'<0.001':n(p)
const rawTable=rows=>table(Object.keys(rows[0]||{}),rows.map(v=>Object.values(v).map(w=>typeof w==='number'?Number(w.toPrecision(6)):w)))
export function subjectCSV(d,s,m){
 const isK=s.kind==='kmeans'
 return csv([[t('个体编号','Subject ID'),'group',...(isK?['centroid_distance','margin']:Array.from({length:m.k},(_,i)=>'p'+(i+1)))],...d.ids.map((id,i)=>[id,m.labels[i]+1,...(isK?[m.distance[i],m.margin[i]]:m.posterior[i])])])
}
export function initView(r){
 const first=r?.sets?.[0]
 return {sem:0,visit:1,std:false,residual:false,set:0,model:first?.preferred||first?.models.find(m=>m.prediction)?.key||'',ribbons:true,layout:'journal',language:'auto',tone:'auto',ellipse:true,observed:true,counts:true,criterion:'bic',kIndex:'silhouette',raw:false,include:false,page:0,subjectIndex:0}
}
export const current=(r,v)=>r.sets[v.set].models.find(x=>x.key===v.model)
function evidenceChecklist(key,d,r,o,v){
 const m=r.sets?current(r,v):null,fit=r.sem?.[v.sem]
 const items=[
  [true,t('个体与时间组合唯一，记录了缺失和排除。','Unique subject-time observations. Missingness and exclusions counted.')],
  [!!o.question.trim(),t('已写明研究问题。','Question specified.')],
  [!!o.rationale.trim(),t('已说明缺失处理和时距选择依据。','Missing-data and timing rationale recorded.')],
  ...(m?[[isUsable(m),t('选中模型数值可用。','Selected model is numerically usable.')],[m.min_n>=Math.max(5,.05*d.n),t('已检查小组，提醒阈值为 5 人或 5%。','Group-size review. Flags below 5 people or 5%.')],[!!o.kReason.trim(),t('已记录最终类别数选择依据。','Class-count rationale recorded.')]]:[]),
  ...(r.sets?.[v.set]?.kind==='kmeans'?[[m.replicates>=10,t('至少 10 次可评价的袋外重抽样。','At least ten evaluable resamples.')]]:m&&m.k>1?[[m.groups?.every(g=>g.appa>=.7),t('核对各类平均后验概率，参考值 0.70。','Mean posterior probabilities reviewed against 0.70.')],[m.replicated>=2,t('不同初值能重复得到最优解。','Best solution repeated from different starts.')]]:[]),
  ...(fit?[[!!fit.fit.admissible,t('检查收敛、方差与协方差矩阵。','Convergence, variance and covariance checks.')],[fit.fit.df>0,t('模型有剩余自由度，可解释拟合指标。','Positive model degrees of freedom for fit assessment.')]]:[])]
 return items
}
export function auditPanel(key,d,r,o,v){
 return `<section class="lx-panel"><h2>${t('方法报告与复核','Reporting and review')}</h2>
 ${r.sets?area('kReason',t('记录分组和模型选择依据','Record why this model and class count were retained'),o.kReason,2,'maxlength="900"'):''}
 <div data-audit>${auditRows(key,d,r,o,v)}</div>
 <p class="lx-note">${t('这些阈值只用于提示复核。研究者仍需核对量表、失访机制、临床可解释性和外部重复性。','Thresholds are review prompts only. Consider scale properties, attrition, clinical interpretation and replication.')}</p>
 ${r.sem||r.flex?detail(t('本次 R 代码及日志','R script and run log'),`<pre>${h((r.sem?.[v.sem]||r.flex).script)}</pre><pre>${h((r.sem?.[v.sem]||r.flex).text)}</pre>`):''}
 ${flag('view_include',t('复算包包含个体级输入和分组信息，可能含敏感数据。默认只导出汇总和代码。','Add individual inputs and assignments to the bundle. May be sensitive. Only summaries and code are included by default.'),v.include)}
 <div class="lx-controls">${b('bundle',t('导出复算包','Export replay bundle')+' ↓',true)}${r.sets&&current(r,v)?.labels?b('assignments',t('下载个体分组表','Download assignments')+' ↓'):''}${b('plan',t('保存设置','Save settings')+' ↓')}</div></section>`
}
export const auditRows=(key,d,r,o,v)=>`<div class="lg-audit">${evidenceChecklist(key,d,r,o,v).map(([ok,line])=>`<div class="${ok?'':'todo'}"><b>${ok?'✓':'!'}</b><span>${h(line)}</span></div>`).join('')}</div>`
export function semResult(d,r,o,v){
 const a=r.sem[v.sem],fit=a.fit,paths=pathsOf(a)
 const list=r.sem.map((x,i)=>[i,fitLabel(x)])
 let s=`<section class="lx-panel"><div class="lx-between"><h2>${t('拟合与结构对照','Fit and model structure')}</h2><span class="lx-chip">lavaan · ${o.semEstimator} · ${o.semMissing.toUpperCase()}</span></div>
 ${table([t('模型','Model'),'N','χ²','df','P','CFI','TLI','RMSEA (90% CI)','SRMR','AIC','BIC',t('状态','Status')],r.sem.map(q=>{
  const f=q.fit
  return [fitLabel(q),f.used,n(fitIdx(f,'chisq'),2),f.df,pText(fitIdx(f,'pvalue')),n(fitIdx(f,'cfi')),n(fitIdx(f,'tli')),n(fitIdx(f,'rmsea'))+' ('+n(fitIdx(f,'rmsea_ci_lower'))+', '+n(fitIdx(f,'rmsea_ci_upper'))+')',n(f.srmr),n(f.aic,1),n(f.bic,1),f.admissible?t('可检查','Review'):t('解异常','Inadmissible')]
 }))}
 <p class="lx-note">${o.semEstimator==='MLR'?t('MLR 优先报告缩放 χ² 和稳健拟合指数。不可用时显示常规指标，原始列见复算包。','MLR favors scaled χ² and robust fit indices. Conventional values are fallbacks. Both are exported.'):t('采用常规最大似然。','Conventional ML estimates.')} ${t('不同模型的拟合优度不能单独证明方向或因果。','Fit statistics alone do not establish direction or causality.')}</p>
 ${r.sem.some(q=>q.difference)?`<h3>${t('跨期等值约束检验','Lag-equality constraints')}</h3>${table([t('同一家族内比较','Within-family test'),'Δχ²','Δdf','P'],r.sem.filter(q=>q.difference).map(q=>{const a=q.difference.at(-1);return [q.kind==='ri'?'RI-CLPM':'CLPM',n(a['Chisq diff']),a['Df diff'],fmtP(a['Pr(>Chisq)'])]}))}<p class="lx-note">${t('仅在同一模型内比较自由和等值滞后。RI 方差在边界上，不对 CLPM 与 RI-CLPM 做常规卡方差检验。','Compare free and equal lags only within a model family. No ordinary χ² difference test across the random-intercept boundary.')}</p>`:''}
 <div class="lg-selector">${list.map(([i,q])=>b('sem',q,false,`data-i="${i}" aria-pressed="${i===v.sem}"`)).join('')}</div>
 ${!fit.admissible||!fit.df?`<div class="lx-warning">${t('解可能不适定或没有可检验的剩余自由度，请核对负方差、正定性与模型识别。','Review nonpositive variance, covariance definiteness, model identification and degrees of freedom.')}</div>`:''}`
 if(d.biv){
   const shown=paths.filter(q=>q.lag===v.visit)
   s+=`<div class="lg-lags">${shown.filter(p=>p.from!==p.to).map(p=>`<div><small>${h(p.from==='X'?d.xLabel:d.yLabel)} → ${h(p.to==='X'?d.xLabel:d.yLabel)}</small><strong>${n(p.est)}</strong><span>95% CI [${n(p['ci.lower'])}, ${n(p['ci.upper'])}]</span></div>`).join('')}</div>
   <p class="lx-info">${a.kind==='ri'?t('当前系数描述相对于个体稳定水平的波动。路径解释为控制前一期两个过程后的个体内滞后关联。','Within-person lags describe deviations from stable individual levels, conditional on both preceding measures.'):t('传统 CLPM 保留稳定的个体间差异，路径可能同时反映组间差异和个体内动态。','Conventional CLPM retains stable person differences. Coefficients can mix within- and between-person effects.')}</p>
   ${detail(t('逐期未标准化与标准化路径','All unstandardized and standardized paths'),table([t('期次','Lag'),t('路径','Path'),'B (95% CI)','SE','β (std.all)','P'],paths.map(p=>[d.times[p.lag-1]+' → '+d.times[p.lag],p.from+' → '+p.to,ci(p),n(p.se),n(p['std.all']),fmtP(p.pvalue)])))}
   ${a.kind==='ri'?detail(t('稳定个体成分','Random-intercept components'),rawTable(a.parameters.filter(p=>['ix','iy'].includes(p.lhs)&&p.op==='~~'))):''}`
 }else{
    const rows=a.parameters.filter(q=>['intercept','slope','quad'].includes(q.lhs)&&['~1','~~'].includes(q.op))
    s+=table([t('增长参数','Growth term'),'B (95% CI)','SE','P'],rows.map(p=>[p.op==='~1'?p.lhs:p.lhs+' ↔ '+p.rhs,ci(p),n(p.se),fmtP(p.pvalue)]))
    s+=`<p class="lx-note">${t('截距锚定在第一个测量时间。斜率按原始时间单位解释，二次模型中斜率为起始时的瞬时变化率。','Intercept is defined at the first wave. Slope uses original time units. In a quadratic model it is the initial rate.')}</p>`
 }
 return s+detail(t('模型语法','Model specification'),`<pre>${h(a.model)}</pre>`)+'</section>'
}
function ari(a,b){
 if(!a||!b||a.length!==b.length||a.length<2)return null
 const comb=x=>x*(x-1)/2
 const count=v=>sum(Object.values(v.reduce((z,x)=>{z[x]=(z[x]||0)+1;return z},{})).map(comb))
 const pairs=count(a.map((x,i)=>x+'_'+b[i])),x=count(a),y=count(b),expected=x*y/comb(a.length)
 return .5*(x+y)===expected?1:(pairs-expected)/(.5*(x+y)-expected)
}
function compareSets(r,v){
 const cards=r.sets.map(s=>s.models.find(m=>m.key===s.preferred))
 return `<section class="lx-panel"><div class="lx-between"><h2>${t('同一队列的模型敏感性','Sensitivity on a common sample')}</h2><span class="lx-chip">N = ${r.sets[0].n}</span></div>
 <div class="lg-compare">${r.sets.map((s,i)=>{
  const m=cards[i],k=s.kind==='kmeans'
  return `<button data-act="set" data-i="${i}" aria-pressed="${i===v.set}"><small>${setName(s)}</small><strong>${m?'K = '+m.k:'—'}</strong><span>${k?t('最高轮廓系数','Peak silhouette'):t('最低 BIC','Minimum BIC')}　${n(k?m?.silhouette:m?.bic,k?3:1)}</span></button>`
 }).join('')}</div>
 <p class="lx-note">${t('不同方法的指标不能横向比大小。选择上面的卡片核对各方法的解，调整 Rand 指数（ARI）衡量两套归类的一致程度。','Criteria are not interchangeable across methods. Select a family to audit its fits. Adjusted Rand index (ARI) measures agreement between partitions.')}</p>
 ${detail(t('各方法指标领先解的一致性','Agreement among criterion leaders'),table(['ARI',...r.sets.map(setName)],r.sets.map((s,i)=>[setName(s),...cards.map(x=>n(ari(cards[i]?.labels,x?.labels)))])))} </section>`
}
export function classResult(d,r,o,v){
 const s=r.sets[v.set],m=current(r,v),km=s.kind==='kmeans'
 let w=r.sets.length>1?compareSets(r,v):''
 const rows=s.models
 w+=`<section class="lx-panel"><div class="lx-between"><h2>${setName(s)} · ${t('候选解','Candidate solutions')}</h2><small>${t('点击模型切换图版','Select a model to update figures')}</small></div>
 <div class="lg-selector">${rows.map((x,i)=>b('model',modelName(x)+(x.key===s.preferred?' ◇':''),false,`data-i="${i}" aria-pressed="${x.key===v.model}" ${x.prediction?'':'disabled'}`)).join('')}</div>
 ${km?table(['K','SSE',t('轮廓系数','Silhouette'),'CH','DB',t('袋外 ARI','OOB ARI'),t('有效重抽样','Resamples'),t('最小组','Min. n')],rows.map(q=>[q.k,n(q.sse,1),n(q.silhouette),n(q.ch,1),n(q.db),n(q.ari),q.replicates,q.min_n])):
 table(['K',t('阶数','Order'),'log L','df','BIC','AIC','ICL',t('熵','Entropy'),t('最小组','Min. n'),t('最优重复','Replicated'),t('复核','Review')],rows.map(q=>[q.k,q.degree,n(q.loglik,2),q.df,n(q.bic,1),n(q.aic,1),n(q.icl,1),n(q.entropy),q.min_n,q.starts?q.replicated+' / '+q.starts.length:'—',q.codes.map(codeText).join(' · ')||'—']))}
 <p class="lx-note">◇ ${km?t('标出轮廓系数最高的候选解。SSE 会随 K 增大而下降，另看 CH、DB 和稳定性。轮廓系数最多抽取约 1,600 人计算。','Highest candidate silhouette. SSE decreases with K. Inspect CH, DB and stability. Silhouette uses up to approximately 1,600 subjects.'):t('标出收敛解中最低的按个体计算的 BIC。类别过小、解未复现或类别划分不清时应重新评估。','Lowest subject-level BIC among usable fits. Reassess small groups, local solutions and diffuse membership.')}</p>`
 if(!m?.groups)return w+'<div class="lx-warning">'+t('没有可用解。','No usable solution.')+'</div></section>'
 if(m.codes.length||!isUsable(m))w+=`<p class="lx-warning">${m.codes.map(codeText).join(' · ')}　${t('保留诊断供复核，避免直接用于结论。','Inspect diagnostics before interpretation.')}</p>`
 w+=`<div class="lx-divider"></div><h3>${t('当前选择','Selected')}　${modelName(m)}</h3>`
 if(km){
  w+=table([t('组别','Group'),'N','%',t('袋外 Jaccard','OOB Jaccard')],m.groups.map((g,i)=>['G'+(i+1),g.size,pct(g.proportion),n(g.jaccard)]))
  w+=`<p class="lx-note">${t('K-Means 使用欧氏距离。重抽样以个体为单位，在未抽中的个体上比较完整样本分组和重抽样模型，Jaccard 采用最大匹配。稳定性不表示存在真实亚群。','Euclidean K-means. Compare full and resampled partitions on out-of-bag subjects. Jaccard uses optimal label matching. Stability alone does not establish true subtypes.')}</p>`
  if(m.ari!=null)w+=stats([['ARI',n(m.ari)],['P2.5',n(m.ari_low)],['P97.5',n(m.ari_high)],[t('有效次数','Replicates'),m.replicates]])
 }else{
  w+=table([t('组别','Group'),'N',t('指派比例','Assigned'),t('估计比例','Estimated'),'AvePP','OCC'],m.groups.map((g,i)=>['G'+(i+1),g.size,pct(g.proportion),pct(g.prior),n(g.appa),n(g.occ,2)]))
  w+=`<p class="lx-note">${t('AvePP 为被指派至本组者的组内平均后验概率。OCC 比较后验和先验归类优势。后验概率低于 0.70 的人数','AvePP is the average posterior probability for assigned subjects. OCC compares posterior with prior odds. Assignments below 0.70')}　${m.uncertain} / ${d.n}。${t('后续关联分析需考虑分类误差。','Account for classification error in downstream analyses.')}</p>`
  if(m.beta)w+=detail(t('轨迹系数与方差','Curve coefficients and variances'),table(['G',...m.beta[0].map((_,i)=>'β'+i),'σ²','τ²'],m.beta.map((v,i)=>[i+1,...v.map(x=>n(x,4)),n(m.sigma2?.[i]),n(m.tau2)]))+`<small>z = (t − ${n(s.t_min,3)}) / ${n(s.t_max-s.t_min,3)}　·　Σ βⱼ zʲ</small>`)
  if(m.starts)w+=detail(t('多初值收敛记录','Initialization log'),table([t('种子','Seed'),'log L',t('迭代','Iterations'),t('收敛','Converged')],m.starts.map(q=>[q.seed,n(q.ll,5),q.iterations,q.converged?'✓':q.error||'—'])))
 }
 return w+'</section>'
}
export function summarize(key,c,d,r,o,v){
 const lines=[longMethods()[key][0],o.question||'',clinicalDemos()[c.source]?.label||t('去标识化研究队列','De-identified cohort'),t('来源个体','Source participants')+' '+d.rawN+' · '+t('分析人数','Analyzed')+' '+d.n, t('排除人数','Excluded')+' '+d.excluded+' · '+t('可用记录','Available rows')+' '+(d.records.length||d.n)]
 if(r.sem){
   const m=r.sem[v.sem]
   lines.push(fitLabel(m)+' · '+o.semEstimator+' · '+o.semMissing.toUpperCase(),'CFI '+n(fitIdx(m.fit,'cfi'))+' · RMSEA '+n(fitIdx(m.fit,'rmsea'))+' · SRMR '+n(m.fit.srmr))
   if(d.biv){
     const paths=pathsOf(m).filter(p=>p.lag===v.visit&&p.from!==p.to)
     lines.push('X = '+d.xLabel+' · Y = '+d.yLabel+' · '+d.times[v.visit-1]+' → '+d.times[v.visit])
     for(const p of paths)lines.push(p.from+' → '+p.to+' · B (95% CI) '+ci(p))
   }else m.parameters.filter(q=>['intercept','slope','quad'].includes(q.lhs)&&q.op==='~1').forEach(p=>lines.push(p.lhs+' '+ci(p)))
   lines.push(t('模型只描述变化与滞后关联，不能据此确定因果。','Descriptive trajectories and lagged associations do not establish causality.'))
   if(!m.fit.admissible)lines.push(t('模型解异常，请勿解释。','Warning. Inadmissible fit. Do not interpret.'))
 }else{
   const s=r.sets[v.set],m=current(r,v)
   lines.push(setName(s)+' · '+modelName(m),'N / G　'+m.groups.map(g=>g.size).join(' / '))
   if(s.kind==='kmeans')lines.push('Silhouette '+n(m.silhouette)+' · ARI '+n(m.ari))
   else lines.push('BIC '+n(m.bic,1)+' · '+t('熵','Entropy')+' '+n(m.entropy),'AvePP '+m.groups.map(g=>n(g.appa)).join(' / '))
   lines.push(m.codes.map(codeText).join(', '),o.kReason,t('分组依赖模型假设，请在外部人群中复核。','Groupings depend on model assumptions. Confirm in external cohorts.'))
 }
 return [...lines,o.rationale].filter(Boolean).join('\n')
}
const pretty=q=>JSON.stringify(q,null,2)
export async function longBundle(key,c,d,r,o,v,snapshot){
 const figs=longFigures(key,d,r,o,v),report=summarize(key,c,d,r,o,v)
 const files={'summary.txt':report,'study.json':pretty({snapshot,view:v,fields:c.fields.map(({key,numeric,missing})=>({key,numeric,missing})),eligible:d.n,available:d.rawN,exclusions:d.excluded,missingX:d.missingX,missingY:d.missingY,interpolations:d.imputed,reporting:evidenceChecklist(key,d,r,o,v),references:longRefs().filter(a=>a[0]===key)}),'waves.csv':csv(d.profile)}
 if(figs){addArt(files,figs);files['figure.svg']=figs.svg;figs.panels.forEach((x,j)=>files['panels/'+(j+1)+'.svg']=x.svg)}
 const lines=[v.include?'Row-level inputs are included. Protect the files.':'Row-level inputs omitted. Reconstruct inputs according to study.json before running the scripts.','Input SHA-256 '+c.hash]
 for(const [j,f] of (r.sem||[r.flex].filter(Boolean)).entries()){
    const prefix='R/model_'+(j+1)+'/'
    files[prefix+'analysis.R']=f.script;files[prefix+'run.txt']=f.text
    for(const [name,bytes] of Object.entries(f.files))if(name!=='posterior.csv'||v.include)files[prefix+name]=bytes
    if(v.include)files[prefix+'input.csv']=d.input
    lines.push('Run Rscript analysis.R within '+prefix+'. Packages: '+f.engine+'. Input: input.csv.')
 }
 if(r.jobs){
   const resp=await fetch(new URL('./samples/longitudinal-stats.py.txt',import.meta.url));if(!resp.ok)throw Error('Replay script missing')
   const script=await resp.text()
   r.jobs.forEach((job,i)=>{
     const prefix='python/model_'+(i+1)+'/'
     files[prefix+'analysis.py']=script
     if(v.include)files[prefix+'job.json']=JSON.stringify(job)
     else files[prefix+'settings.json']=pretty({...job,records:undefined,matrix:undefined})
     lines.push('Run python analysis.py within '+prefix+'. Dependencies: NumPy, SciPy, scikit-learn. Input: job.json.')
   })
 }
 if(r.sets){
    r.sets.forEach((s,i)=>{
       const key='comparison/'+(i+1)
       files[key+'.json']=pretty({...s,projection:undefined,models:s.models.map(m=>({...m,labels:undefined,distance:undefined,posterior:undefined,margin:undefined}))})
       files[key+'.csv']=csv(s.models.map(m=>({K:m.k,degree:m.degree,usable:isUsable(m),loglik:m.loglik,bic:m.bic,aic:m.aic,icl:m.icl,entropy:m.entropy,sse:m.sse,ari:m.ari,db:m.db,ch:m.ch,silhouette:m.silhouette,minN:m.min_n,flags:m.codes.join('|')})))
    })
    if(v.include)files['assignments.csv']=subjectCSV(d,r.sets[v.set],current(r,v))
 }
 if(v.include)files['ids.csv']=csv([['index','subject'],...d.ids.map((id,i)=>[i+1,id])])
 files['readme.txt']=lines.join('\n')
 files['manifest.json']=pretty(Object.fromEntries(await Promise.all(Object.entries(files).map(async([k,a])=>[k,await sha(a)]))))
 return zip(files)
}

