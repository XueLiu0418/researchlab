import {t,parseCSV,sha} from './labkit.mjs?v=4f315cf3fdc053'
import {unzipSync,strFromU8} from './vendor/research.mjs'
const ok=(v,z,e)=>{if(!v)throw Error(t(z,e))}
const range=n=>Array.from({length:n},(_,i)=>i),sum=y=>y.reduce((s,v)=>s+v,0)
const avg=y=>sum(y)/y.length
const pad=v=>('0'+v).slice(-2)
const strict=v=>typeof v==='number'?Number.isFinite(v):/^[+\-]?(?:\d+\.?\d*|\.\d+)(?:e[+\-]?\d+)?$/i.test(v)&&Number.isFinite(+v)
const choose=(n,q)=>Math.ceil((n+1)*q)-1
export const modelNames=t=>({last:t('末值','Naïve'),drift:t('漂移','Drift'),season:t('季节末值','Seasonal naïve'),linear:t('线性趋势','Linear trend'),adjusted:t('趋势与季节','Trend + season'),holt:t('Holt 趋势','Holt trend')})
export async function exampleSeries(){
 const r=await fetch(new URL('./samples/uk-deaths.zip',import.meta.url))
 if(!r.ok)throw Error(t('没有读取到时间序列示例。','Could not load time-series data.'))
 return strFromU8(unzipSync(new Uint8Array(await r.arrayBuffer()))['deaths.csv'])
}
export async function readSeries(text){
 ok(text.length<=4e6,'请使用 4 MB 以内的单序列表。','Use a single-series file up to 4 MB.')
 const rows=parseCSV(text),keys=Object.keys(rows[0]||{})
 ok(rows.length>=16&&rows.length<=6000&&keys.length>=2&&keys.length<=100,'使用 16–6000 个时间点、2–100 个字段。','Use 16–6,000 time points and 2–100 fields.')
 return {rows,keys,hash:await sha(text)}
}
function parseTime(key,s){
 s=String(s).trim()
 if(key==='day'&&/^\d{4}-\d{2}-\d{2}$/.test(s)){
   const k=Date.parse(s+'T00:00:00Z')
   if(Number.isFinite(k)&&new Date(k).toISOString().slice(0,10)===s)return k/864e5
 }
 if(key==='month'&&/^\d{4}-(?:0[1-9]|1[0-2])$/.test(s))return +s.slice(0,4)*12+(+s.slice(5)-1)
 if(key==='quarter'&&/^\d{4}-?Q[1-4]$/i.test(s))return +s.slice(0,4)*4+(+s.at(-1)-1)
 if(key==='year'&&/^\d{4}$/.test(s))return Number(s)
 if(key==='index'&&/^\d{1,9}$/.test(s))return Number(s)
 return null
}
function formatTime(key,z){
 if(key==='month')return Math.floor(z/12)+'-'+pad(z%12+1)
 if(key==='day')return new Date(z*864e5).toISOString().slice(0,10)
 if(key==='quarter')return Math.floor(z/4)+'-Q'+(z%4+1)
 return String(z)
}
function design(y,m,h){
 const n=y.length,levels=Array.from({length:m},()=>({n:0,sum:0,time:0}))
 for(let i=0;i<n;i++){
   const b=levels[i%m];b.n++;b.time+=i;b.sum+=y[i]
 }
 let xx=0,xy=0
 for(let i=0;i<n;i++){
   const a=levels[i%m],d=i-a.time/a.n
   xx+=d*d;xy+=d*(y[i]-a.sum/a.n)
 }
 const slope=xx>0?xy/xx:0
 return range(h).map(k=>{const g=levels[(n+k)%m];return g.sum/g.n+slope*(n+k-g.time/g.n)})
}
function holt(y,h){
 let best=null
 for(const a of [.2,.5,.8])for(const b of [.1,.3,.6]){
   let level=y[0],trend=y[1]-y[0],sse=0
   for(let i=1;i<y.length;i++){
     const prior=level+trend
     const e=y[i]-prior;sse+=e*e
     const now=a*y[i]+(1-a)*prior
     trend=b*(now-level)+(1-b)*trend;level=now
   }
   if(!best||best.sse>sse)best={sse,a,b,level,trend}
 }
 return {fit:range(h).map(i=>best.level+best.trend*(i+1)),a:best.a,b:best.b}
}
export function forecasts(y,m,h){
 const n=y.length,last=y[n-1],drift=(last-y[0])/(n-1),z=holt(y,h)
 const series={last:range(h).map(()=>last),drift:range(h).map(i=>last+drift*(i+1)),linear:design(y,1,h),holt:z.fit}
 if(m>1){series.season=range(h).map(i=>y[n-m+i%m]);series.adjusted=design(y,m,h)}
 return {series,a:z.a,b:z.b}
}
export function decompose(y,m){
 // Classical additive decomposition for description only, never reused during training.
 if(m===1)return null
 const k=Math.floor(m/2),even=m%2===0,groups=range(m).map(()=>[])
 const trend=y.map((_,i)=>{
    if(i<k||i+k>=y.length)return null
    const part=y.slice(i-k,i+k+1)
    if(even){part[0]/=2;part[part.length-1]/=2}
    return sum(part)/m
 })
 trend.forEach((v,i)=>{if(v!=null)groups[i%m].push(y[i]-v)})
 const s=groups.map(avg),bar=avg(s),season=s.map(a=>a-bar)
 const residual=y.map((v,i)=>trend[i]!=null?v-trend[i]-season[i%m]:null)
 return {trend,season,residual}
}
function acf(series,order){
 const mid=avg(series),v=series.map(x=>x-mid)
 const power=sum(v.map(z=>z*z))
 if(!power)return []
 return range(Math.min(order,series.length-1)).map(i=>sum(v.slice(i+1).map((x,j)=>x*v[j]))/power)
}
function metrics(v,scale){
 const mae=avg(v.map(Math.abs))
 return {mae,rmse:Math.sqrt(avg(v.map(q=>q*q))),bias:avg(v),mase:scale>0?mae/scale:null}
}
export function analyseSeries(data,opt){
 const m=Number(opt.period),h=Number(opt.h),alpha=Number(opt.level),num=Number(opt.test)
 const cycle=m>1
 ok(data.keys.includes(opt.x)&&data.keys.includes(opt.y)&&opt.x!==opt.y,'需选择不同的时间与数值列。','Choose distinct time and outcome columns.')
 ok(Number.isInteger(m)&&m>=1&&m<=120&&Number.isInteger(h)&&h>=1&&h<=60&&[.8,.9,.95].includes(alpha),'周期 1–120，步长 1–60。周期 1 关闭季节项。','Set period to 1–120 and horizon to 1–60. Use period 1 for no seasonality.')
 const rows=data.rows.map((z,i)=>{
   const time=parseTime(opt.freq,z[opt.x])
   ok(time!=null,'第 '+(i+1)+' 行时间格式不符。','Invalid time at data row '+(i+1)+'.')
   ok(strict(z[opt.y])&&Math.abs(+z[opt.y])<=1e100,'第 '+(i+1)+' 行有无效数值。请核查缺失，避免用未来信息填补。','Invalid value at data row '+(i+1)+'. Verify missingness without future-aware imputation.')
   return {time,value:+z[opt.y],row:i+1}
 }).sort((a,b)=>a.time-b.time)
 const n=rows.length,init=Math.max(8,2*m),split=n-num
 const label=i=>formatTime(opt.freq,rows[0].time+i)
 const labels=range(n+h).map(label)
 const metric=['mae','rmse'].includes(opt.metric)?opt.metric:'mae'
 ok(Number.isInteger(num)&&num>=h+2&&split>=init+h+2,'调整周期、预测步数或测试期。初始训练至少 '+init+' 期，验证和测试各需至少 '+(h+2)+' 期。','Adjust period, horizon or test length. Need '+init+' initial points and at least '+(h+2)+' validation and test points each.')
 for(let i=1;i<n;i++){
   ok(rows[i].time>rows[i-1].time,'存在重复时间 '+formatTime(opt.freq,rows[i].time)+'，请先按时间聚合。','Duplicate time at '+formatTime(opt.freq,rows[i].time)+'. Aggregate first.')
   ok(rows[i].time===rows[i-1].time+1,'缺少时间点 '+labels[i]+'。请补齐或改用连续区间。','Missing '+labels[i]+'. Supply a complete regular segment.')
 }
 const y=rows.map(q=>q.value),seq=forecasts(y,m,h),names=Object.keys(seq.series)
 // Same eligible origins for all models. A selection window never crosses into the test period.
 const origins=(first,last)=>{const start=Math.max(first,last-179);return range(last-start+1).map(i=>i+start)}
 const val=origins(init,split-h),test=origins(split,n-h)
 const denom=avg(y.slice(m,init).map((v,i)=>Math.abs(v-y[i])))
 const back=(origins)=>origins.map(at=>{const fit=forecasts(y.slice(0,at),m,h)
   return {at,actual:y.slice(at,at+h),...fit}})
 const valid=back(val),held=back(test)
 const errors=(set,name)=>set.flatMap(o=>o.actual.map((y,i)=>y-o.series[name][i]))
 const scores=names.map(name=>({name,valid:metrics(errors(valid,name),denom),test:metrics(errors(held,name),denom)}))
 scores.sort((a,b)=>a.valid[metric]-b.valid[metric])
 const which=opt.model==='auto'?scores[0].name:opt.model
 ok(names.includes(which),'所选模型需要季节期，请修改模型或周期。','The selected method needs a seasonal period. Change period or method.')
 const k=choose(valid.length,alpha)
 const horizon=range(h).map(i=>{
   const calibration=valid.map(o=>Math.abs(o.actual[i]-o.series[which][i])).sort((a,b)=>a-b)
   const radius=calibration[k]??null
   const e=held.map(o=>o.actual[i]-o.series[which][i])
   const forecast=seq.series[which][i]
   return {step:i+1,time:label(n+i),forecast,radius,lo:radius==null?null:forecast-radius,hi:radius==null?null:forecast+radius,
       coverage:radius==null?null:avg(e.map(v=>Math.abs(v)<=radius?1:0)),...metrics(e,denom),calibrationN:calibration.length}
 })
 const coverage=horizon[0].coverage==null?null:avg(horizon.map(q=>q.coverage))
 // Show one-step predictions through the end; distinguish the shorter common test set in score tables.
 const one=held.map(r=>({index:r.at,pred:r.series[which][0],error:r.actual[0]-r.series[which][0]}))
 const corr=acf(one.map(z=>z.error),Math.min(24,Math.floor(one.length/2)))
 const detail=decompose(y,m)
 const summary={n,init,h,m,alpha,split,num,metric,which,sourceHash:data.hash,denominator:denom,calibrationOrder:k+1,coverage,
   origins:{validation:val.length,test:test.length},dataSorted:rows.some((q,i)=>q.row!==i+1),holt:{level_weight:seq.a,trend_weight:seq.b}}
 return {summary,rows,labels,y,one,corr,detail,scores,horizon,valid,held,opts:{...opt},fit:seq.series}
}
export function seriesTables(r){
 const {summary:s}=r
 const metrics=['mae','rmse','bias','mase']
 const report=rows=>[['model','phase',...metrics],...rows.flatMap(q=>['valid','test'].map(k=>[q.name,k,...metrics.map(x=>q[k][x])]))]
 const back=phases=>[['phase','forecast_origin','target','horizon','actual','model','forecast','error','holt_alpha','holt_beta'],...Object.entries(phases).flatMap(([id,z])=>z.flatMap(o=>Object.keys(o.series).flatMap(k=>o.actual.map((actual,j)=>[id,r.labels[o.at-1],r.labels[o.at+j],j+1,actual,k,o.series[k][j],actual-o.series[k][j],k==='holt'?o.a:'',k==='holt'?o.b:'']))))]
 const head=Object.keys(r.horizon[0])
 return {'observations.csv':[['time','value','source_row'],...r.rows.map((z,i)=>[r.labels[i],z.value,z.row])],
 'scores.csv':report(r.scores),'future.csv':[head,...r.horizon.map(z=>head.map(k=>z[k]))],
 'rolling.csv':back({validation:r.valid,test:r.held}),'test_acf.csv':[['lag','acf'],...r.corr.map((v,i)=>[i+1,v])],
 ...(r.detail?{'decomposition.csv':[['time','observed','trend','seasonal','residual'],...r.rows.map((q,i)=>[r.labels[i],q.value,r.detail.trend[i],r.detail.season[i%s.m],r.detail.residual[i]])]}:{})}
}
