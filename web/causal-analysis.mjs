import {t,h,n,parseCSV} from './labkit.mjs?v=70f782790b3a66'
import {check} from './clinical-core.mjs?v=70f782790b3a66'
import {numberInRange as limit,metrics,mean,sum,variance,quantile,meanCI,ordinaryEffect,prepare} from './causal-data.mjs?v=70f782790b3a66'
import {designR,trialR,doubleR,runR} from './causal-r.mjs?v=70f782790b3a66'
import {runForest} from './causal-grf.mjs?v=70f782790b3a66'

const quant=(v,l)=>quantile(v,l)
const ci=(value,se)=>({value,se,lo:value-1.95996398454*se,hi:value+1.95996398454*se})
function robustSlope(x,y){
 const m=mean(x),v=x.map(z=>z-m),ss=sum(v.map(z=>z*z)),a=mean(y)
 if(ss<1e-10)return null
 const b=sum(v.map((z,i)=>z*y[i]))/ss
 const se=Math.sqrt(sum(v.map((z,i)=>(z*(y[i]-a-b*z)/Math.max(1e-8,1-1/x.length-z*z/ss))**2)))/ss
 return {...ci(b,se),intercept:a}
}
function heterogeneity(d,model,prediction,importance,o){
 const test=model.test,score=test.map(i=>model.score[i]),truth=d.source==='rct'?test.map(i=>1+1.45*d.X[i][d.mapping.findIndex(a=>a.source==='score')]+.45*(d.X[i][d.mapping.findIndex(a=>a.source==='age')]-60)/10):null
 const useTruth=!!truth&&truth.every(Number.isFinite)&&d.w==='treatment'&&d.y==='response'&&['age','score'].every(k=>d.mapping.some(q=>q.source===k&&!q.reference))
 const ng=limit(o.groups,2,6,true),cuts=Array.from({length:ng-1},(_,i)=>quant(prediction,(i+1)/ng))
 const by=prediction.map(x=>cuts.reduce((i,q)=>i+(x>q),0))
 const strata=[]
 for(let j=0;j<ng;j++){
   const ids=by.map((v,i)=>v===j?i:-1).filter(i=>i>=0)
   if(!ids.length)continue
   const y=ids.map(i=>score[i]),n1=sum(ids.map(i=>d.W[test[i]])),n0=ids.length-n1
   strata.push({group:j+1,n:ids.length,n0,n1,predicted:mean(ids.map(i=>prediction[i])),truth:useTruth?mean(ids.map(i=>truth[i])):null,observed:Math.min(n0,n1)>=5?meanCI(y):null})
 }
 const slope=robustSlope(prediction,score),ranks=importance.map((x,i)=>({name:d.mapping[i].label,value:x})).sort((a,b)=>b.value-a.value)
 const rmse=useTruth?Math.sqrt(mean(prediction.map((x,i)=>(x-truth[i])**2))):null
 const ave=useTruth?mean(truth):null
 const baseline=useTruth?Math.sqrt(mean(truth.map(x=>(x-mean(model.train.map(i=>model.score[i])))**2))):null
 const order=prediction.map((v,i)=>i).sort((a,b)=>prediction[b]-prediction[a])
 const curve=Array.from({length:10},(_,j)=>{
   const k=Math.ceil(test.length*(j+1)/10)
   return {share:k/test.length,value:mean(order.slice(0,k).map(i=>score[i]))-mean(score)}
 })
 return {prediction,by,strata,slope,ranks,rmse,baseline,ave,curve,truth:useTruth?truth:null,average:mean(prediction)}
}
export function jobFor(d,key,o){
 const known=o.randomized?limit(o.prob,.01,.99):null
 check(!o.randomized||d.source!=='nhefs','公开 NHEFS 队列不是随机试验，不可指定随机分配。','NHEFS is observational. Do not supply a known randomization probability.')
 return {kind:key==='forest'?'forest':o.learner,model:o.nuisance,clip:limit(o.clip,.001,.20),seed:limit(o.seed,1,2147483600,true),folds:limit(o.folds,2,8,true),hold:limit(o.hold,.2,.5),known,X:d.X,W:d.W,Y:d.Y}
}
const indices=d=>d.W.map((_,i)=>i)
export function weightsFor(d,ps,target,clip=1e-7){
 return ps.map((z,i)=>{const e=Math.max(clip,Math.min(1-clip,z)),w=d.W[i];return target==='ATT'||target==='ATTE'?(w?1:e/(1-e)):target==='ATO'?(w?1-e:e):w?1/e:1/(1-e)})
}
export function diagnostics(d,res,o){
 const warnings=[],add=(cn,en)=>warnings.push([cn,en])
 if(d.total>d.n)add('完整病例分析排除了 '+(d.total-d.n)+' 行，需讨论选择偏倚并开展缺失敏感性分析。','Complete cases exclude '+(d.total-d.n)+' rows. Examine selection bias and missing-data sensitivity.')
 if(d.source==='nhefs')add('戒烟为随访期间的自报状态，未实现基线随机分配。该队列仅演示统计方法。','Cessation was self-reported over follow-up. Assignment was not randomized at baseline. Interpret as a methods demonstration.')
 if(res.balance){
    const {smd,left,right,stats}=res.balance
    const poor=smd.filter(v=>v.adjusted==null||Math.abs(v.adjusted)>.1).length
    if(poor)add(poor+' 个编码变量调整后 |SMD| > 0.1 或不可估。请复核平衡、函数形式与适用人群。',poor+' encoded variables have |SMD| > 0.1 or cannot be evaluated. Review balance and target population.')
    if(left>right||stats.some(v=>v.off/v.n>.1))add('共同支持不足，部分对象需依赖外推。请复核目标人群，不要只靠截断权重。','Limited common support. Review extrapolation and target population before relying on clipping.')
    if(stats.some(v=>v.extreme/v.n>.05))add('至少一组中超过 5% 的倾向评分在 0.05–0.95 之外。','In at least one arm more than 5% of propensities lie outside 0.05–0.95.')
    if(stats.some(v=>v.ess<v.used*.5))add('至少一组有效样本量不足保留人数的一半。','At least one effective sample size is below half the retained count.')
    if(res.target==='ATT'&&o.design==='match'&&res.engine==='MatchIt'&&stats[1].used<stats[1].n)add('部分干预者未能匹配。估计对应已匹配的干预者，不能外推到所有干预者。','Some treated subjects could not be matched. The estimate pertains to matched treated subjects.')
 }
 if(res.het){
    if(!res.het.slope||res.het.strata.some(x=>!x.observed)||res.het.strata.length<o.groups)add('某些分层样本或预测变异不足，部分分组及区间不展示。','Sparse strata or tied predictions. Unsupported contrasts and intervals are omitted.')
    if(!res.het.truth)add('真实数据中无法同时观察个体的两种潜在结局，组内估计只用于异质性核验。','Both potential outcomes cannot be observed for an individual. Group contrasts are exploratory checks only.')
 }
 if(d.long){
    if(d.long.ties)add('有 '+d.long.ties+' 条同期事件与删失记录，按方案指定顺序处理，请单独做敏感性分析。',d.long.ties+' tied events and censorings were resolved by the prespecified rule. Consider an ordering sensitivity analysis.')
    if(d.long.priorTx)add('有 '+d.long.priorTx+' 个入组时点之前出现过治疗。若研究新使用者，应重新定义入组条件和洗脱期。',d.long.priorTx+' eligible starts have prior treatment. Review eligibility and washout for a new-user study.')
    if(d.long.periods.some(([,a])=>Math.min(...a)<5))add('部分起始期次中某一策略不足 5 人，存在重叠风险。','Some enrolment periods have fewer than 5 starts in one strategy. Examine support.')
    if(d.long.events<50||res.coefficients?.some(x=>Math.abs(x.logOR)>12||x.se>10))add('原始事件数较少或系数不稳定。请勿解释效应方向和区间，需核对分离、稀疏分层和模型复杂度。','Few original events or unstable coefficients. Do not interpret direction or intervals. Check separation and model complexity.')
    if(res.risk?.length<+o.horizon)add('远期缺乏共同随访支持，已缩短输出时限。','Insufficient shared follow-up. Output ends before the requested horizon.')
    if(d.long.drops===0)add('未提供有效删失事件。模型按行政性结束处理，请确认无信息性失访。','No censoring events available. Confirm that end of observation is administrative.')
 }
 if(/glm.fit|singular|not converge|separation|convergence code|rank.deficient/i.test(res.text||''))add('运行日志包含分离、共线性或拟合警告，请检查原始日志。','The log contains a fit or rank warning. Inspect the original output.')
 return warnings
}
export async function compute(key,d,o,ctx,adapters={}){
 const run=adapters.r||runR
 let out,ps,weights,ids=indices(d)
 if(key==='trial'){
   check(o.perProtocol!=='PP'||d.long.switchers,'未检测到策略切换，不能估计切换权重，请改用起始策略比较。','No switches are observed. Use an initiation contrast.')
   out=await run(trialR(d,o),d.input);out.target=o.perProtocol
 }else if(key==='causal'){
   out=await run(designR(d,o),d.input);out.target=o.design==='match'?'ATT':o.target
   ps=out.weights.map(q=>q.ps);weights=out.weights.map(q=>q.weight)
 }else if(key==='causalml'&&['irm','plr'].includes(o.learner)){
   out=await run(doubleR(d,o),d.input);out.target=o.learner==='plr'?'PLR':o.dmlTarget
   ps=out.predictions.map(v=>v.ps);weights=weightsFor(d,ps,out.target==='PLR'?'ATO':out.target,+o.clip)
 }else{
   const job=jobFor(d,key,o),a=await ctx.api('causal/fit',job)
   if(a.test.length)ids=a.test
   out={job,scores:a,effect:a.effect,engine:a.engine,target:'ATE'}
   ps=a.raw;weights=weightsFor(d,a.e,'ATE')
   if(job.kind==='forest'){
     const config={train:a.train.map(i=>[...d.X[i],a.residual_y[i],a.residual_w[i]]),test:ids.map(i=>d.X[i]),
        trees:limit(o.trees,100,6000,true),mtry:limit(o.mtry,1,d.fields.length,true),leaf:limit(o.leaf,2,80,true),seed:job.seed,
        honesty:limit(o.honesty,.2,.8),fraction:limit(o.fraction,.25,.50)}
     check(!(config.trees%2),'方差估计要求树数为偶数。','Use an even number of trees for variance estimates.')
     const g=await (adapters.forest||runForest)(config)
     out.grf=g;out.engine+=' + '+g.version
     out.het=heterogeneity(d,a,g.effect,g.importance,o)
   }else if(a.prediction)out.het=heterogeneity(d,a,a.prediction,a.importance,o)
 }
 if(!d.long){
   check(ps.length===d.n&&ps.every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&weights.every(v=>Number.isFinite(v)&&v>=0),'出现不可用的倾向评分或权重。','Propensities or weights are invalid.')
   out.ps=ps;out.diagnosticsWeights=weights;out.ids=ids;out.balance=metrics(d,ids,ps,weights)
   out.raw=ordinaryEffect(d,ids)
 }
 out.warnings=diagnostics(d,out,o)
 return out
}
