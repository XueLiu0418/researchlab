// Empirical ROC with tied scores, and cumulative/dynamic ROC under marginal IPCW.
// A row is one independent subject. All curves use the same complete cases.
import {t} from './labkit.mjs?v=4f315cf3fdc053'
import {index,distinct,need,number,range,uniq,total,list} from './bio-parse.mjs?v=4f315cf3fdc053'
export function quantile(a,p){
 const u=(a.length-1)*p,l=Math.floor(u)
 return a[l]+(a[Math.ceil(u)]-a[l])*(u-l)
}
function ordering(a){
 const o=Array.from(a.keys()).sort((i,j)=>a[j]-a[i])
 const groups=[]
 for(let k=0;k<o.length;){
  const lo=k,score=a[o[k++]]
  while(k<o.length&&a[o[k]]===score)k++
  groups.push([lo,k,score])
 }
 return {o,groups}
}
// Censor survival just before each observed time. The denominator for controls
// cancels in the conditional FPR since all controls are observed beyond t.
export function weights(events,time,byTime,horizon,counts){
 const n=events.length,pos=new Float64Array(n),neg=new Float64Array(n)
 let cases=0,controls=0,d0=0,d1=0,ss=0,G=1,maxWeight=1
 if(!time){
  for(let i=0;i<n;i++){
   const m=counts?.[i]??1
   if(events[i]){pos[i]=m;cases+=m}else{neg[i]=m;controls+=m}
  }
  d1=cases;d0=controls;ss=cases
 }else{
  let risk=n
  for(let a=0;a<n;){
   let b=a,ts=time[byTime[a]],censor=0,remove=0
   while(b<n&&time[byTime[b]]===ts){
     const i=byTime[b++],m=counts?.[i]??1
     if(!m)continue
     if(ts>horizon){neg[i]=m;controls+=m;d0+=m}
     else if(events[i]&&G>0){
        pos[i]=m/G;d1+=pos[i];cases+=m;ss+=m/(G*G);maxWeight=Math.max(maxWeight,1/G)
     }else censor+=m
     remove+=m
   }
   // Reverse Kaplan–Meier: remove failures before tied censorings (prodlim convention).
   if(ts<=horizon&&censor>0)G*=1-censor/(risk-remove+censor)
   risk-=remove;a=b
  }
 }
 if(!d1||!d0||!(G>0)||!Number.isFinite(d1)||!Number.isFinite(ss))return null
 return {pos,neg,d0,d1,cases,controls,censored:n-cases-controls,ess:d1*d1/ss,G,maxWeight}
}
function curve(order,w,save){
 const {o,groups}=order,xy=save?[[0,0,null]]:null
 let x=0,y=0,auc=0
 for(const [a,b,s] of groups){
   let p=0,n=0
   for(let i=a;i<b;i++){const j=o[i];p+=w.pos[j];n+=w.neg[j]}
   if(!n&&!p)continue
   const dx=n/w.d0,dy=p/w.d1
   auc+=dx*(y+dy/2)
   x+=dx;y+=dy
   if(save)xy.push([Math.min(1,x),Math.min(1,y),s])
 }
 if(save){xy.at(-1)[0]=1;xy.at(-1)[1]=1}
 return {auc:Math.max(0,Math.min(1,auc)),xy}
}
export function computeROC(d,v){
 const timeMode=v.mode==='time',keys=v.scores
 need(Array.isArray(keys)&&keys.length>=1&&keys.length<=6,'请选择 1–6 个评分列。','Select one to six score columns.')
 distinct([v.status,...keys,...(timeMode?[v.time]:[])])
 const ei=index(d,v.status),ti=timeMode?index(d,v.time):-1,si=keys.map(k=>index(d,k))
 const horizons=timeMode?uniq(list(String(v.horizons).replace(/\s+/g,',')).map(x=>range(x,1e-9,1e8,false,'t'))).sort((a,b)=>a-b):[null]
 need(horizons.length>0&&horizons.length*keys.length<=6,'最多展示 6 条曲线。请减少时点或评分数。','Choose at most six time and score combinations.')
 const events=[],time=timeMode?[]:null,scores=keys.map(()=>[])
 for(const [i,row] of d.rows.entries()){
   const e=number(row[ei]),tt=timeMode?number(row[ti]):0,val=si.map(j=>number(row[j]))
   need(e==null||e===0||e===1,'事件列只能为 0 或 1，第 '+(i+2)+' 行不符合。','Event must be 0 or 1. Check row '+(i+2)+'.')
   need(tt==null||tt>=0,'随访时间不能为负数。','Time must be nonnegative.')
   if(e===null||tt===null||val.some(x=>x==null))continue
   events.push(e);if(timeMode)time.push(tt)
   scores.forEach((s,j)=>s.push(v.reverse?-val[j]:val[j]))
 }
 const n=events.length
 need(n>=2&&total(events)>0&&total(events)<n,'完整样本中需要同时有 0 和 1。','Complete rows must contain both 0 and 1.')
 const byTime=timeMode?Array.from(time.keys()).sort((i,j)=>time[i]-time[j]):null
 const orders=scores.map(ordering),lines=[],all=[]
 for(const horizon of horizons){
  const w=weights(events,time,byTime,horizon)
  need(w,'时点 '+horizon+' 没有可用病例、无事件对照或删失支持。请调整时点。','No cases, controls or censoring support at '+horizon+'. Change the horizon.')
  const {cases,controls,censored,ess,G,maxWeight}=w
  for(let j=0;j<orders.length;j++){
    const a={horizon,score:keys[j],cases,controls,censored,ess,G,maxWeight,...curve(orders[j],w,true),ci:null,boot:0}
    lines.push(a);all.push([])
  }
 }
 const B=v.interval?300:0
 if(B){
   need(n*lines.length<=135000,'当前数据量较大，请减少曲线或关闭自助区间。','Reduce curve count or disable bootstrap intervals for this data size.')
   // Fixed seed. Pair the resamples across all scores and recompute the censor distribution.
   let state=42391
   const next=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296}
   const counts=new Uint32Array(n)
   for(let b=0;b<B;b++){
     counts.fill(0)
     for(let j=0;j<n;j++)counts[Math.floor(n*next())]++
     horizons.forEach((h,i)=>{
       const w=weights(events,time,byTime,h,counts)
       if(w)orders.forEach((order,j)=>all[i*orders.length+j].push(curve(order,w,false).auc))
     })
   }
   lines.forEach((a,i)=>{
    const b=all[i].sort((a,b)=>a-b);a.boot=b.length
    if(b.length>=.9*B&&b[0]!==b.at(-1)&&a.cases>=3&&a.controls>=3)a.ci=[quantile(b,.025),quantile(b,.975)]
   })
 }
 const summary=[['score','horizon','time_unit','complete_n','cases','controls','censored_at_or_before_t','AUC','lower_95','upper_95','successful_bootstrap','G_t','case_ESS','max_case_IPCW','direction'],...lines.map(a=>[a.score,a.horizon,timeMode?v.unit:'',n,a.cases,a.controls,a.censored,a.auc,...(a.ci||[null,null]),a.boot,timeMode?a.G:null,a.ess,a.maxWeight,v.reverse?'<=':'>='])]
 const points=[['score','horizon','threshold','false_positive_rate','true_positive_rate','specificity']]
 for(const a of lines)for(const [x,y,z] of a.xy)points.push([a.score,a.horizon,z==null?null:v.reverse?-z:z,x,y,1-x])
 return {kind:'roc',lines,n,dropped:d.rows.length-n,timeMode,unit:v.unit,reverse:v.reverse,B,scores:keys,horizons,tables:{summary,points}}
}
