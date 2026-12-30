/* Deterministic statistical synthesis. Inputs are independent parallel-arm studies, one result per cohort. */
import {jStat as J} from './vendor/research.mjs'
import {t} from './labkit.mjs?v=7fa4ffbeb7ab75'
export const ratios=['RR','OR','HR']
export const measures=[...ratios,'RD','MD','SMD','GEN']
const sum=x=>x.reduce((a,b)=>a+b,0),avg=x=>sum(x)/x.length
const assert=(x,cn,en)=>{if(!x)throw Error(t(cn,en))}
const finite=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))
const twotail=(z,df)=>Math.min(1,Math.max(0,2*(df?J.studentt.cdf(-Math.abs(z),df):J.normal.cdf(-Math.abs(z),0,1))))
const normal=1.959963984540054
const ci=(v,se,q=normal)=>[v-q*se,v+q*se]
export const original=(x,k)=>ratios.includes(k)?Math.exp(x):x
export function effect(z,key){
 assert(measures.includes(key),'未知效应尺度。','Unknown effect scale.')
 const val=k=>{assert(finite(z[k]),'缺失或非数值字段 '+k,'Missing or nonnumeric field '+k);return +z[k]}
 let yi,vi,corrected=false,warning=''
 if(z.format==='ci'){
   let [m,l,u]=['estimate','lower','upper'].map(val)
   assert(l<m&&m<u,'效应估计必须严格位于 95% 区间内。','The estimate must be inside the 95% interval.')
   if(ratios.includes(key)){
     assert(l>0,'比值和区间须为正。','Ratio and limits must be positive.')
     ;[m,l,u]=[m,l,u].map(Math.log)
   }
   yi=m;vi=((u-l)/(2*normal))**2
   if(Math.abs((l+u)/2-yi)>.07*(u-l))warning='asymmetry'
 }else if(z.format==='binary'){
   assert(['OR','RR','RD'].includes(key),'事件数不适用于此效应量。','Incompatible event data.')
   let [a,b,m,k]=['event_t','event_c','n_t','n_c'].map(val)
   assert([a,b,m,k].every(v=>Number.isSafeInteger(v)&&v>=0)&&m>0&&k>0&&a<=m&&b<=k,'请核对分母与事件人数。','Check event counts and denominators.')
   let c=m-a,d=k-b
   if(key!=='RD')assert(a+b>0&&!(key==='OR'&&c+d===0),'两臂无信息，无法估计该比值。','Both arms are uninformative for this ratio.')
   if(!a||!b||!c||!d){a+=.5;b+=.5;c+=.5;d+=.5;m++;k++;corrected=true}
   if(key==='RD'){
      yi=a/m-b/k;vi=a*c/m**3+b*d/k**3
   }else{
      if(key==='RR'){yi=Math.log(a/m)-Math.log(b/k);vi=1/a+1/b-1/m-1/k}
      else{yi=Math.log(a*d/(b*c));vi=1/a+1/b+1/c+1/d}
   }
 }else if(z.format==='continuous'){
   assert(['MD','SMD'].includes(key),'均值数据请选 MD 或 SMD。','Choose MD or SMD for group means.')
   const [a,b,m,k,s1,s0]=['mean_t','mean_c','n_t','n_c','sd_t','sd_c'].map(val)
   assert(Number.isSafeInteger(m)&&Number.isSafeInteger(k)&&Math.min(m,k)>1&&s1>=0&&s0>=0,'请核对样本量与标准差。','Check sample sizes and standard deviations.')
   if(key==='MD'){yi=a-b;vi=s1*s1/m+s0*s0/k}
   else{
      const df=m+k-2,sd=Math.sqrt(((m-1)*s1*s1+(k-1)*s0*s0)/df)
      const adjust=df>1e5?1-3/(4*df-1):Math.exp(J.gammaln(df/2)-J.gammaln((df-1)/2)-.5*Math.log(df/2))
      yi=adjust*(a-b)/sd;vi=1/m+1/k+yi*yi/(2*(m+k))
   }
 }else{
   assert(z.format==='generic'&&key==='GEN','效应值与标准误按原尺度合并，请选 GEN。','Use GEN for an additive effect with SE.')
   yi=val('effect');const se=val('se');assert(se>0,'标准误必须大于零。','SE must be positive.');vi=se**2
 }
 assert(Number.isFinite(yi)&&Number.isFinite(vi)&&vi>0&&Math.abs(yi)<1e14,'方差为零或效应量无效，请复核。','Zero variance or invalid estimate.')
 return {yi,vi,corrected,warning}
}
function weighted(x,tau){
 const weights=x.map(r=>1/(r.vi+tau)),sw=sum(weights),mu=sum(x.map((r,i)=>r.yi*weights[i]))/sw
 const q=sum(x.map((r,i)=>(r.yi-mu)**2*weights[i]))
 const c=sw-sum(weights.map(a=>a*a))/sw
 return {weights,sw,mu,q,c}
}
function solve(x,method,fixed){
 const df=x.length-1
 if(method==='FE')return 0
 if(method==='DL')return Math.max(0,(fixed.q-df)/fixed.c)
 const f=tau=>{
    const w=weighted(x,tau)
    if(method==='PM')return w.q-df
    return sum(x.map((r,i)=>((r.yi-w.mu)*w.weights[i])**2))-w.c
 }
 if(f(0)<=0)return 0
 let lo=0,hi=Math.max((fixed.q-df)/fixed.c,...x.map(r=>r.vi),1e-10)
 for(let j=0;j<90&&f(hi)>0;j++)hi*=2
 for(let j=0;j<85;j++){
   const m=(lo+hi)*.5
   if(f(m)>0)lo=m;else hi=m
 }
 return (lo+hi)*.5
}
export function pool(x,method='REML',inference='mHK'){
 assert(x.length>=2&&x.length<=500,'定量合并需要 2–500 个独立队列。','Pool 2–500 independent cohorts.')
 assert(['FE','DL','PM','REML'].includes(method)&&['z','HK','mHK'].includes(inference),'请检查合并模型。','Invalid model or inference.')
 assert(x.every(r=>Number.isFinite(r.yi)&&Number.isFinite(r.vi)&&r.vi>0),'请检查效应量与方差。','Invalid effect or variance.')
 const fixed=weighted(x,0),k=x.length,df=k-1
 const tau=solve(x,method,fixed),w=weighted(x,tau)
 const hk=method!=='FE'&&inference!=='z'
 const factor=hk?(inference==='mHK'?Math.max(1,w.q/df):w.q/df):1
 assert(factor>1e-14,'HK 方差接近零，可考虑修正 HK。','HK variance is effectively zero. Consider modified HK.')
 const se=Math.sqrt(factor/w.sw),crit=hk?J.studentt.inv(.975,df):normal
 const Q=fixed.q,i2=Q>0?Math.max(0,(Q-df)/Q)*100:0
 return {k,method,inference:hk?inference:'z',df,hk,mu:w.mu,se,low:w.mu-crit*se,high:w.mu+crit*se,
    p:twotail(w.mu/se,hk?df:0),Q,Qp:1-J.chisquare.cdf(Q,df),i2,tau,weights:w.weights.map(wi=>wi/w.sw),
    prediction:method==='FE'||k<3?null:ci(w.mu,Math.sqrt(tau+se*se),J.studentt.inv(.975,k-2))}
}
function regression(x,y,w,robust=false){
 const n=x.length,sw=sum(w),mx=sum(x.map((a,i)=>a*w[i]))/sw,my=sum(y.map((v,i)=>v*w[i]))/sw
 const ss=sum(x.map((a,i)=>w[i]*(a-mx)**2))
 if(!(ss>0)||n<3)return null
 const slope=sum(x.map((a,i)=>w[i]*(a-mx)*(y[i]-my)))/ss,intercept=my-slope*mx
 const rss=sum(y.map((v,i)=>w[i]*(v-intercept-slope*x[i])**2))
 const s2=robust?Math.max(1,rss/(n-2)):rss/(n-2)
 const si=Math.sqrt(s2*(1/sw+mx**2/ss)),sslope=Math.sqrt(s2/ss)
 if(!si||!sslope||!Number.isFinite(s2))return null
 return {n,intercept,slope,si,sslope,pIntercept:twotail(intercept/si,n-2),pSlope:twotail(slope/sslope,n-2),slopeCI:ci(slope,sslope,J.studentt.inv(.975,n-2))}
}
export function analyze(list,opt){
 const {method='REML',inference='mHK',metric='RR'}=opt
 const x=list.map(row=>({...row,...effect(row,metric)}))
 const cohorts=new Set(x.map(r=>String(r.cohort||r.study||'').trim().toLowerCase()))
 assert(cohorts.size===x.length&&!cohorts.has(''),'存在重复或缺失的队列编号。','Cohort identifiers must be unique and non-empty.')
 const summary=pool(x,method,inference),fixed=pool(x,'FE','z')
 const loo=x.length>2?x.map((r,i)=>{
   try{return {study:r.study,...pool(x.filter((_,j)=>i!==j),method,inference),weights:undefined}}
   catch(e){return {study:r.study,error:e.message}}
 }):[]
 const groups=[]
 const labels=[...new Set(x.map(r=>r.group?.trim()).filter(Boolean))]
 let interaction=null
 if(labels.length>=2&&labels.length<=30){
   let within=0,total=0
   for(const label of labels){
      const sub=x.filter(r=>r.group?.trim()===label)
      const a=weighted(sub,summary.tau)
      within+=a.q;total+=sub.length
      groups.push({label,k:sub.length,mu:a.mu,low:a.mu-normal/Math.sqrt(a.sw),high:a.mu+normal/Math.sqrt(a.sw)})
   }
   if(total===x.length){
     const q=Math.max(0,weighted(x,summary.tau).q-within)
     interaction={q,df:labels.length-1,p:1-J.chisquare.cdf(q,labels.length-1)}
   }
 }
 const mod=x.filter(r=>finite(r.moderator))
 const reg=mod.length>=10?regression(mod.map(r=>+r.moderator),mod.map(r=>r.yi),mod.map(r=>1/(r.vi+summary.tau)),true):null
 const egger=x.length<10||['OR','SMD'].includes(metric)?null:regression(x.map(r=>1/Math.sqrt(r.vi)),x.map(r=>r.yi/Math.sqrt(r.vi)),x.map(()=>1))
 const safe=x.filter(r=>!['high','critical'].includes(r.risk))
 let quality=null
 if(safe.length>=2&&safe.length<x.length)try{quality=pool(safe,method,inference)}catch{}
 return {x,summary,fixed,loo,groups,interaction,reg,egger,quality,metric}
}
