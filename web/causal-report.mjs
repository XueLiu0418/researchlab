import {h,t,n,table,zip,asPNG,sha,csv,save,utf8} from './labkit.mjs?v=6c2d9b324fe704'
import {dictionary,cohorts} from './clinical-core.mjs?v=6c2d9b324fe704'
import {mean,sum} from './causal-data.mjs?v=6c2d9b324fe704'
import {figures,estimate,targets,effectTerm} from './causal-figures.mjs?v=6c2d9b324fe704'
import {protocolRows,references,methodInfo} from './causal-protocol.mjs?v=6c2d9b324fe704'
export const stats=rows=>`<div class="lx-grid lx-counts" style="--n:${rows.length}">${rows.map(([k,v])=>`<div class="lx-stat"><small>${h(k)}</small><b>${h(v)}</b></div>`).join('')}</div>`
const vr=(h1,h2,rows)=>`<details><summary>${h1}</summary>${table(h2,rows)}</details>`
const desc=(cn,en)=>`<p class="lx-note">${t(cn,en)}</p>`
export function flow(d){
 const q=d.long
 if(q)return `${stats([[t('独立个体','Individuals'),q.subj],[t('可入组人数','Eligible people'),q.has],[t('多次符合条件','Re-eligible people'),q.repeat],[t('入组人次','Trial entries'),sum(q.starts)]])}
 <div class="lx-gap">${stats([[t('原始人时记录','Person-periods'),d.total],[t('原始事件','Original events'),q.events],[t('发生删失','Censored'),q.drops],[t('有策略切换','With switching'),q.switchers]])}</div>
 ${q.ties?`<div class="lx-warning">${t('同期事件与删失','Tied events and censoring')} · ${q.ties}　${q.tieRule==='event'?t('先事件','Event first'):t('先删失','Censor first')}</div>`:''}
 ${vr(t('按期次核对可入组人数','Eligibility by period'),[t('期次','Period'),'W = 0','W = 1',t('合计','Total')],q.periods.map(([k,a])=>[k,...a,sum(a)]))}`
 return `${stats([[t('来源记录','Source rows'),d.total],[t('完整病例','Complete cases'),d.n],[t('对照组','Comparator'),d.n-d.n1],[t('干预组','Intervention'),d.n1]])}
 ${vr(t('缺失和排除依据','Missingness and exclusions'),[t('变量','Field'),t('缺失','Missing'),'%'],d.miss.map(([k,m])=>[k,m,n(100*m/d.total,1)]))}
 ${desc('选择的字段有缺失时整行排除。不同字段缺失可发生在同一人，不能把各列缺失数直接相加。','Rows missing any selected field are excluded. A person can have several missing fields.')}`
}
export const supportReview=(d,r)=>r.risk?trialSupport(d,r):balance(d,r)
function balance(d,r){
 const b=r.balance,pre=b.smd.filter(v=>v.raw===null||Math.abs(v.raw)>.1).length,after=b.smd.filter(v=>v.adjusted===null||Math.abs(v.adjusted)>.1).length
 return `<section class="lx-panel"><div class="lx-between"><h2>${t('可比性与平衡','Overlap and balance')}</h2><span class="lx-chip">${r.het?t('独立留出','Holdout'):t('分析样本','Analysis sample')} · ${r.ids.length}</span></div>${stats([[t('调整前 |SMD| > 0.10','Before |SMD| > 0.10'),pre+' / '+b.smd.length],[t('调整后 |SMD| > 0.10','After |SMD| > 0.10'),after+' / '+b.smd.length],[t('共同支持区间','Common support'),b.left<=b.right?n(b.left,2)+' – '+n(b.right,2):'∅']])}
 ${table([t('分组','Arm'),'N',t('保留','Kept'),'ESS',t('权重 P99','P99 weight'),t('最大权重','Maximum'),t('极端评分','Extreme PS'),t('支持域外','Off support')],b.stats.map(v=>['W = '+v.w,v.n,v.used,n(v.ess,1),n(v.p99,2),n(v.max,2),v.extreme,v.off]))}
 ${desc('极端评分指小于 0.05 或大于 0.95。ESS 按组内权重和的平方除以权重平方和计算。SMD 分母采用调整前两组样本方差均值的平方根。不可计算项计入待核对数。','Extreme scores fall below 0.05 or above 0.95. ESS is (Σw)²/Σw² within each arm. SMD uses the square root of the average unadjusted within-arm variances. Undefined terms count as flags.')}
 ${r.scores||r.predictions?desc('此处用诊断权重展示平衡，效应由交叉拟合模型估计。PLR 使用重叠权重诊断，重复拟合展示平均倾向评分。','Balance is shown using diagnostic weights. Cross-fitting supplies the estimate. PLR uses overlap diagnostics. Repeated splits use mean propensities.'):''}
 ${vr(t('逐项协变量平衡','Covariate-level balance'),[t('协变量','Variable'),'W0','W1','SMD',t('调整后 W0','Adjusted W0'),t('调整后 W1','Adjusted W1'),t('调整后 SMD','Adjusted SMD')],b.smd.map(v=>[v.label,...[v.raw0,v.raw1,v.raw,v.adjusted0,v.adjusted1,v.adjusted].map(x=>n(x))]))}</section>`
}
function trialSupport(d,r){
 const info=r.trials[0]
 return `<section class="lx-panel"><h2>${t('入组、随访与权重','Enrolment, follow-up and weights')}</h2>${flow(d)}
 ${stats([[t('展开后记录','Expanded rows'),info.rows],[t('入组人次','Person-trials'),info.entries],[t('实际截尾值','Weight cap'),n(info.cap)],[t('截尾记录','Weights capped'),info.truncated]])}
 ${desc('展开后同一人可多次贡献记录。报告的风险以全部符合条件的起始时点为目标，不能解释为只对首次入组者的估计。','Expanded rows can repeat an individual. Risks average over eligible starts, including repeat study entries.')}
 ${vr(t('随访风险集与事件支持','Risk sets and events'),[t('期次','Period'),t('策略','Assignment'),t('在险人次','Records'),t('人数','People'),t('展开后事件','Expanded events'),'ESS'],r.support.map(v=>[v.followup_time+1,v.assigned_treatment,v.records,v.subjects,v.events,n(v.effective,1)]))}
 ${vr(t('合并 Logistic 系数','Pooled logistic coefficients'),[t('项','Term'),'log OR','SE'],r.coefficients.map(v=>[v.term,n(v.logOR,4),n(v.se,4)]))}</section>`
}
export function featureInfo(d,r){
 let out=''
 if(r.scores){
   const q=r.scores.quality
   out+=`<section class="lx-panel"><h2>${t('交叉拟合与独立评估','Cross-fitting and validation')}</h2>${stats([[t('训练样本','Training'),r.scores.train.length],[t('独立留出','Holdout'),r.scores.test.length||'—'],[t('截断评分','Clipped scores'),q.clipped],[t('结局 RMSE','Outcome RMSE'),n(q.outcome_rmse)]])}
   ${vr(t('核对每一折','Audit fold allocation'),[t('折','Split'),t('训练','Training'),t('验证','Validation'),t('训练 W1','Training W1'),t('验证 W1','Validation W1'),'PS min','PS max'],r.scores.folds.map(v=>[v.fold||t('留出','Holdout'),v.train,v.validation,v.train1,v.validation1,n(v.low),n(v.high)]))}</section>`
 }
 if(r.splits)out+=`<section class="lx-panel"><h2>${t('重复样本划分','Repeated cross-fitting')}</h2>${table([t('重复','Split'),t('估计值','Estimate'),'SE'],r.splits.map(v=>[v.rep,n(v.value),n(v.se)]))}${desc('同一队列内重复划分仅检查抽样变动，不替代外部验证。','Repeated splits quantify sensitivity to sample allocation within this cohort.')}</section>`
 return out
}
export function outcome(d,r){
 const a=r.het,range=v=>n(100*v,2)+'%'
 let out=`<section class="lx-panel ce-estimate"><div class="lx-kicker">${h(r.engine)}</div><div class="lx-between"><h2>${targets()[r.target]} · ${effectTerm(d,r)}</h2><span class="lx-chip">${r.target}</span></div>
 <strong>${n(r.effect.value,4)}</strong><span>　95% CI　${n(r.effect.lo,4)} – ${n(r.effect.hi,4)}</span>
 <p>${h(d.w)}　1 − 0　·　${h(d.y)} ${r.risk?' · '+t('第 ','period ')+r.effect.period:''} ${d.binary&&r.target!=='PLR'?' · '+n(r.effect.value*100,2)+' '+t('个百分点','percentage points'):''}</p>`
 if(r.raw)out+=desc('未调整差值为 '+estimate(r.raw)+'。调整后人群、估计量和协变量可能变化，不应只按效应或显著性选择模型。','Crude contrast '+estimate(r.raw)+'. Adjustment can change the population and estimand. Preserve the prespecified analysis.')
 if(r.risk)out+=`${table([t('随访期数','Period'),t('对照风险 (95% CI)','Comparator (95% CI)'),t('干预风险 (95% CI)','Intervention (95% CI)'),t('风险差 (95% CI)','Difference (95% CI)')],r.risk.map(v=>[v.period,...[0,1].map(w=>range(v['risk'+w])+' ('+range(v['lo'+w])+', '+range(v['hi'+w])+')'),estimate(v,4)]))}
 ${desc('逐时点区间来自按个体聚类的 sandwich 协方差模拟。未完全涵盖权重拟合、方案选择或多时点比较的不确定性。','Pointwise intervals use a person-clustered sandwich covariance. Weight fitting, protocol selection and simultaneous coverage are not fully accounted for.')}`
 if(a)out+=`<div class="lx-divider"></div><h3>${t('独立留出验证','Independent holdout checks')}</h3>${stats([[t('预测效应均值','Mean prediction'),n(a.average)],[t('校准斜率 HC3','Calibration slope HC3'),n(a.slope?.value)],...(a.truth?[[t('真效应 RMSE','Effect RMSE'),n(a.rmse)],[t('常数基线 RMSE','Constant baseline RMSE'),n(a.baseline)]]:[])])}
 ${table([t('排序组','Rank'),'W0','W1',t('预测均值','Predicted'),t('组内 AIPW (95% CI)','Group AIPW (95% CI)'),...(a.truth?[t('组内真值','True mean')]:[])],a.strata.map(v=>['Q'+v.group,v.n0,v.n1,n(v.predicted),estimate(v.observed),...(a.truth?[n(v.truth)]:[])]))}
 ${desc('按预测效应从低到高分层。用留出 AIPW 得分对中心化预测值回归，斜率及 HC3 区间为 '+estimate(a.slope)+'。分层中任一组不足 5 人时隐藏估计，区间未校正多重比较。','Strata are ordered by prediction. Held-out AIPW scores regressed on centered predictions yield an HC3 slope of '+estimate(a.slope)+'. Strata with <5 per arm are suppressed. Intervals are exploratory and pointwise.')}
 ${a.truth?desc('模拟真值只用于评估。常数基线使用训练集 AIPW 均值。真实研究无法从同一个体的两种潜在结局直接计算该误差。','Simulation truth is used for evaluation only. The constant baseline is the training AIPW mean. Both potential outcomes cannot be observed per person in real studies.'):''}
 ${vr(t('效应修饰候选 · 探索性','Candidate modifiers · exploratory'),[t('变量','Field'),t('相对重要性','Relative importance')],a.ranks.map(v=>[v.name,n(v.value,5)]))}`
 return out+'</section>'
}
export function summaryText(key,c,d,r,o){
 return [methodInfo()[key][0]+' · '+r.target,o.question,
     t('研究人群','Population')+'　'+o.population,
     d.long?d.long.subj+' '+t('人','people')+' · '+r.trials[0].entries+' '+t('人次','entries'):d.n+' / '+d.total+' '+t('完整病例','complete cases'),
     t('比较','Contrast')+'　'+o.active+' − '+o.control,
     t('时间零点','Time zero')+'　'+o.timeZero,
     t('调整变量','Adjustment')+'　'+d.mapping.map(v=>v.label).join(', '),
     effectTerm(d,r)+' (95% CI)　'+estimate(r.effect,4)+(r.risk?' · '+t('随访期数','period')+' '+r.effect.period:''),
     r.het?t('留出样本校准斜率','Held-out calibration slope')+'　'+estimate(r.het.slope):'',
     r.engine,...r.warnings.map(a=>t(...a)),t('仅供研究。识别假设须结合研究设计独立核查。','For research only. Verify identification assumptions against the study design.')].filter(Boolean).join('\n')
}
const pretty=v=>JSON.stringify(v,null,2)
export async function evidence(key,c,d,r,o,archive,include){
 const figs=figures(d,r),summary=summaryText(key,c,d,r,o)
 const description=[summary,...protocolRows(key,c,o).map(([a,k,b])=>a+'　'+o[k]+' / '+b),'',...references().map(([a,b])=>a+'   '+b)].join('\n')
 const files={'readme.txt':description,'report.svg':figs.svg,'protocol.json':pretty(archive),'fields.csv':csv(dictionary(c)),'encoding.csv':csv(d.mapping),
    'estimates.csv':csv([r.effect]),'audit.json':pretty({engine:r.engine,source:c.source,sha256:c.hash,n:d.n,total:d.total,warnings:r.warnings,design:o,eligibility:d.long,...(r.scores?{quality:r.scores.quality,folds:r.scores.folds}:{})})}
 files['visual-settings.json']=pretty(r.art||{});if(figs.caption)files['figure-caption.txt']=[figs.caption,'',...figs.refs.map(([k,u])=>k+'  '+u)].join('\n')
 figs.panels.forEach((p,i)=>files['panels/'+(i+1)+'.svg']=p.svg)
 if(r.balance){files['balance.csv']=csv(r.balance.smd);files['weights_summary.csv']=csv(r.balance.stats)}
 if(r.het){files['ranked_effects.csv']=csv(r.het.strata.map(v=>({group:v.group,n0:v.n0,n1:v.n1,predicted:v.predicted,...v.observed,truth:v.truth})));files['feature_importance.csv']=csv(r.het.ranks);files['targeting.csv']=csv(r.het.curve)}
 if(r.script){
   files['analysis.R']=r.script;files['run.log']=r.text
   for(const [k,v] of Object.entries(r.files))if(include||!['predictions.csv','weights.csv'].includes(k))files['R/'+k]=v
   if(include)files['input.csv']=d.input
 }else{
   const resp=await fetch(new URL('./samples/causal-stats.py.txt',import.meta.url));if(!resp.ok)throw Error('Replay script unavailable')
   files['analysis.py']=await resp.text()
   if(r.grf){
      const cfg=Object.fromEntries(['trees','mtry','leaf','seed','honesty','fraction','alpha','stabilize','penalty'].map(k=>[k,r.grf[k]]))
      files['forest_settings.json']=pretty(cfg)
      files['forest.R']=`library(grf)
library(jsonlite)
d <- fromJSON("job.json"); p <- fromJSON("scores.json")
train <- p$train+1L; val <- p$test+1L
f <- causal_forest(d$X[train,,drop=FALSE],p$residual_y[train],p$residual_w[train],
     Y.hat=0,W.hat=0,num.trees=${cfg.trees},min.node.size=${cfg.leaf},
     mtry=${cfg.mtry},honesty=TRUE,honesty.fraction=${cfg.honesty},sample.fraction=${cfg.fraction},
     seed=${cfg.seed},num.threads=1)
write.csv(predict(f,d$X[val,,drop=FALSE],estimate.variance=TRUE,num.threads=1),"grf_predictions.csv",row.names=FALSE)
`
   }
   if(include){
     files['job.json']=JSON.stringify(r.job)
     files['scores.json']=JSON.stringify(r.scores)
     if(r.het)files['holdout.csv']=csv(r.scores.test.map((id,i)=>({row:d.used[id]+1,group:r.het.by[i]+1,effect:r.het.prediction[i],variance:r.grf?.variance[i],score:r.scores.score[id]})))
   }
 }
 files['readme.txt']+='\n\n'+(include?t('包含编码后的行级分析数据，请限制访问。','Contains row-level analysis data. Restrict access.'):t('本包不含行级输入。复算需要按字典重新生成 input.csv 或 job.json。','No row-level inputs. Recreate input.csv or job.json using the dictionary for replay.'))+'\n'+(r.script?'Rscript analysis.R':'python analysis.py'+(r.grf?'\nRscript forest.R':''))
 files['manifest.json']=pretty(Object.fromEntries(await Promise.all(Object.entries(files).map(async([k,v])=>[k,await sha(v)]))))
 return zip(files)
}
