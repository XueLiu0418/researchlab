import {clinicalPlate} from './causal-plates.mjs?v=6c2d9b324fe704'
import {h,n,t,svgText as text,svgLine as line,palette} from './labkit.mjs?v=6c2d9b324fe704'
import {xy,interval,manuscript,frame,short,dot,nice,scale,tick} from './atlas-chart.mjs?v=6c2d9b324fe704'
import {sum} from './causal-data.mjs?v=6c2d9b324fe704'

export const targets=()=>({ATE:t('总体平均效应','Population average effect'),ATT:t('干预者平均效应','Treated-population effect'),ATTE:t('干预者平均效应','Treated-population effect'),ATO:t('重叠人群平均效应','Overlap-population effect'),PLR:t('部分线性系数','Partially linear coefficient'),ITT:t('起始策略效应','Initiation contrast'),PP:t('持续策略效应','Sustained strategy contrast')})
export function effectTerm(d,r){
 return r.target==='PLR'?t('部分线性系数','Partial linear coefficient'):d.binary?t('风险差','Risk difference'):t('均值差','Mean difference')
}
export function estimate(v,precision=3){
 return !v||!Number.isFinite(v.value)?'—':n(v.value,precision)+' ('+n(v.lo,precision)+', '+n(v.hi,precision)+')'
}
function love(smd,title){
 const colors=palette(),data=smd.filter(v=>v.adjusted!=null&&v.raw!=null).slice(0,13)
 const r=nice([0,Math.max(.14,...data.flatMap(x=>[Math.abs(x.raw),Math.abs(x.adjusted)]))],4,0)
 const L=151,R=477,T=57,B=313,X=scale([0,r.range[1]],L,R)
 let body=dot(L,38,4.4,colors[0],'',0)+text(L+12,42,t('调整前','Before'),12)+dot(L+120,38,4.5,colors[1],'',1)+text(L+132,42,t('调整后','After'),12)
 body+=line(L,T,L,B,'#667490',1.1)+line(X(.1),T,X(.1),B,'#7c8497',1.3,'stroke-dasharray="4 4"')
 for(const [i,row] of data.entries()){
   const y=T+(i+.5)*(B-T)/data.length,x0=X(Math.abs(row.raw)),x1=X(Math.abs(row.adjusted))
   body+=text(L-8,y+4,short(row.label,19),12,'end')+line(x0,y,x1,y,'#b5c0d1',1.8)+dot(x0,y,4.8,colors[0],row.label+' '+n(row.raw),0)+dot(x1,y,4.4,colors[1],row.label+' '+n(row.adjusted),1)
 }
 body+=line(L,B,R,B,'#223544',1.5)
 for(const x of r.ticks.filter(z=>z>=0))body+=line(X(x),B,X(x),B+6,'#223544',1.4)+text(X(x),B+21,tick(x),12,'middle')
 body+=text((L+R)/2,B+43,t('标准化差值绝对值','Absolute standardized difference'),13,'middle')
 return letter=>frame(body,title,letter,t('参考线 0.10 · 按调整前差异排序，最多 13 项','Reference 0.10 · up to 13 terms ranked by initial imbalance'))
}
function overlap(d,r,weighted=false){
 const bins=20
 const series=[0,1].map(w=>{
    const z=Array.from({length:bins},()=>0)
    for(const i of r.ids)if(d.W[i]===w)z[Math.min(bins-1,Math.floor(r.ps[i]*bins))]+=weighted?r.diagnosticsWeights[i]:1
    const total=sum(z)
    return {name:w?t('干预','Intervention'):t('对照','Comparator'),line:true,shape:w,dash:w?'':'5 4',points:false,data:z.flatMap((v,j)=>[{x:j/bins,y:100*v/total},{x:(j+1)/bins,y:100*v/total}])}
 })
 return xy({title:weighted?t('加权后倾向评分分布','Weighted propensity distribution'):t('倾向评分重叠','Propensity score overlap'),xlabel:t('干预概率','Treatment probability'),ylabel:t('组内占比 (%)','Share within arm (%)'),xd:[0,1],xticks:[0,.2,.4,.6,.8,1],zero:true,series,caption:r.hadKnown?t('给定的随机分配概率','Known allocation probability'):t('等宽分箱 0.05','Bin width 0.05')})
}
function trajectories(d,r){
 const risk=r.risk,s=r.support.filter(v=>v.followup_time<risk.length)
 const curves=xy({title:t('标准化累积风险','Standardized cumulative risk'),xlabel:t('自入组的随访期数','Periods since enrolment'),ylabel:t('累积风险 (%)','Cumulative risk (%)'),series:[0,1].map(w=>({name:w?t('干预策略','Intervention'):t('对照策略','Comparator'),line:true,band:true,shape:w,dash:w?'':'6 4',data:[{x:0,y:0,lo:0,hi:0},...risk.map(v=>({x:v.period,y:100*v['risk'+w],lo:100*v['lo'+w],hi:100*v['hi'+w]}))]})),year:true,zero:true,caption:t('阴影表示逐时点 95% 区间','Shading indicates pointwise 95% intervals')})
 const effect=xy({title:t('风险差与 95% 区间','Risk difference with 95% intervals'),xlabel:t('自入组的随访期数','Periods since enrolment'),ylabel:t('干预减对照（百分点）','Intervention − comparator (pp)'),year:true,zero:true,refs:[{y:0}],series:[{line:true,errors:true,data:risk.map(v=>({x:v.period,y:100*v.value,lo:100*v.lo,hi:100*v.hi}))}]})
 const support=(key,title,ylabel)=>xy({title,xlabel:t('随访期数','Follow-up period'),ylabel,year:true,zero:true,series:[0,1].map(w=>({name:w?t('干预策略','Intervention'):t('对照策略','Comparator'),line:true,shape:w,dash:w?'':'5 4',data:s.filter(v=>v.assigned_treatment===w).map(v=>({x:v.followup_time+1,y:v[key]}))})),caption:key==='records'?t('同一人允许在多个目标试验中入组','A participant may enter more than one trial'):t('每个期次与策略内按个体去重','Unique within each period and strategy')})
 return [curves,effect,support('records',t('各期在险记录','At-risk records'),t('在险人次','Person-trials')),support('subjects',t('各期独立个体','Unique participants'),t('在险人数','Participants'))]
}
export function figures(d,r){
 const plate=clinicalPlate(d,r);if(plate)return plate
 const effect=effectTerm(d,r)
 let parts
 if(r.risk)parts=trajectories(d,r)
 else if(r.het){
   const a=r.het,xlabel=t('预测效应分组（低 → 高）','Predicted effect stratum (low to high)'),ylabel=t('条件平均效应','Conditional mean effect')
   const group=xy({title:t('留出样本分组效应','Held-out effects by stratum'),xlabel,ylabel,xticks:a.strata.map(v=>v.group),refs:[{y:0}],zero:true,series:[
    {name:t('预测均值','Mean prediction'),line:true,data:a.strata.map(v=>({x:v.group,y:v.predicted}))},
    {name:t('AIPW 组均值','AIPW estimate'),errors:true,shape:1,data:a.strata.filter(x=>x.observed).map(v=>({x:v.group,y:v.observed.value,lo:v.observed.lo,hi:v.observed.hi}))},
    ...(a.truth?[{name:t('模拟真值','Known effect'),shape:2,dash:'5 4',line:true,data:a.strata.map(v=>({x:v.group,y:v.truth}))}]:[])],caption:t('误差线为组内影响函数的 95% 区间','Bars show 95% intervals based on held-out scores')})
   const imp=interval({title:t('分裂变量重要性','Split importance'),rows:a.ranks.map(v=>({key:v.name,v:v.value})),xlabel:t('相对重要性','Relative importance'),caption:t('仅描述模型分裂，不能作为因果依据','Descriptive only. Does not identify causal variables.')})
   const prior=xy({title:t('优先排序效应曲线','Targeting operator characteristic'),xd:[0,100],xticks:[0,20,40,60,80,100],xlabel:t('选取预测效应最高的人群比例 (%)','Highest predicted effect fraction (%)'),ylabel:t('相对总体的平均效应差','Effect relative to cohort average'),refs:[{y:0}],zero:true,series:[{line:true,data:a.curve.map(v=>({x:v.share*100,y:v.value}))}],caption:t('探索性排序，未指定治疗获益方向','Exploratory ranking. Larger effects may indicate harm.')})
   const nBins=18,min=Math.min(...a.prediction),width=(Math.max(...a.prediction)-min||1)/nBins,bins=Array(nBins).fill(0)
   for(const x of a.prediction)bins[Math.min(nBins-1,Math.floor((x-min)/width))]++
   const dist=xy({title:t('条件效应分布','Distribution of predicted effects'),xlabel:ylabel,ylabel:t('留出人数','Held-out participants'),series:[{points:false,line:true,data:[{x:min,y:0},...bins.flatMap((z,i)=>[{x:min+i*width,y:z},{x:min+(i+1)*width,y:z}]),{x:min+nBins*width,y:0}]}],refs:[{x:a.average}],zero:true,caption:t('虚线表示预测均值，不提供个体处方','Dashed line indicates the mean prediction')})
   parts=[group,dist,imp,prior]
 }else{
   const ciPanel=interval({title:t('未调整与模型估计','Crude and model-based estimates'),rows:[{key:t('未调整','Unadjusted'),v:r.raw.value,...r.raw},{key:r.target,v:r.effect.value,...r.effect}],xlabel:effect,caption:t('点估计与 95% 区间 · 目标人群可能不同','Estimates and 95% intervals · populations may differ')})
   parts=[overlap(d,r),love(r.balance.smd,t('基线协变量平衡','Baseline covariate balance')),r.splits?interval({title:t('不同交叉拟合划分','Repeated cross-fitting'),rows:r.splits.map(v=>({key:'Split '+v.rep,v:v.value,lo:v.value-1.96*v.se,hi:v.value+1.96*v.se})),xlabel:effect,caption:t('重复使用同一数据，不等同于外部验证','Reuses a single cohort. Internal validation only.')}):overlap(d,r,true),ciPanel]
 }
 const title=(d.source==='rct'||d.source==='seq'||d.source==='follow'||d.source==='peri'?t('模拟数据 · ','Simulation · '):'')+targets()[r.target]+' · '+d.y
 return {title,svg:manuscript([parts.slice(0,2),parts.slice(2,4)],title),panels:parts.map((f,i)=>({label:`Panel ${String.fromCharCode(97+i)}`,svg:manuscript([[f]],title,false)}))}
}

