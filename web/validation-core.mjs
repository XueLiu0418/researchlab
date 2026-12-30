import './clinical/scoring.js?v=70f782790b3a66'
import {t,sha} from './labkit.mjs?v=70f782790b3a66'
import {Papa,unzipSync,strFromU8} from './vendor/research.mjs'
import {digest} from './validation-bank.mjs?v=70f782790b3a66'
const S=(globalThis.window||globalThis).ResearchScore
const need=(q,cn,en)=>{if(!q)throw Error(t(cn,en))}
const sum=a=>a.reduce((s,x)=>s+x,0)
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const valid=Number.isFinite
const div=(a,b)=>b!==0?a/b:null
const sigmoid=x=>x>36?1:x< -36?0:1/(1+Math.exp(-x))
const logit=p=>{const x=Math.min(1-1e-8,Math.max(1e-8,p));return Math.log(x/(1-x))}
const missing=x=>x==null||/^(?:\s*|NA|nan|null|N\/A|\?)$/i.test(x)
const parsed=s=>JSON.parse(strFromU8(s))
let pending
const known=new Map()
async function load(){
 const res=await fetch(new URL('./samples/model-bank.zip',import.meta.url))
 const b=new Uint8Array(await res.arrayBuffer())
 need(res.ok&&await sha(b)===digest,'模型目录校验失败，请刷新页面。','Model catalogue failed verification. Reload the site.')
 const z=unzipSync(b)
 return {index:parsed(z['public.json']),models:parsed(z['specs.json']),sample:k=>strFromU8(z[k+'.csv'])}
}
export const bank=()=>pending||(pending=load().catch(e=>{pending=null;throw e}))
export function parseSpec(spec){
 S.validate(spec)
 need(spec.positive!==spec.negative&&!missing(spec.positive)&&!missing(spec.negative)&&!spec.features.some(f=>f.name===spec.target),'请检查结局编码和预测变量。','Review outcome coding and predictors.')
 return spec
}
export async function frozen(id){
 if(known.has(id))return known.get(id)
 const table=await bank()
 need(Object.hasOwn(table.models,id),'未找到预置模型。','Unknown model.')
 const a=table.models[id],res=await fetch(new URL('./clinical/demos/'+a.file,import.meta.url))
 const bytes=new Uint8Array(await res.arrayBuffer())
 need(res.ok&&await sha(bytes)===a.sha256,'模型版本校验失败，请重新载入。','Model version mismatch. Reload the site.')
 const spec=parseSpec(parsed(bytes))
 const bundle={id,sha256:a.sha256,spec}
 known.set(id,bundle)
 return bundle
}
export async function importModels(files){
 need(files.length>=1&&files.length<=4&&files.every(f=>f.size<=15000000&&/\.json$/i.test(f.name)),'请选择 1–4 份模型 JSON，每份至多 15 MB。','Select 1–4 model JSON files, up to 15 MB each.')
 const set=[]
 for(const f of files){
   const b=new Uint8Array(await f.arrayBuffer())
   let spec
   try{const obj=parsed(b);spec=parseSpec(obj?.spec??obj)}
   catch{throw Error(t('需要在列线图或模型训练页导出的计算器 JSON。请勿使用报告或模型卡。','Choose calculator JSON exported by the fitting studio. Reports and model cards lack scoring parameters.'))}
   const sha256=await sha(b)
   need(!set.some(i=>i.sha256===sha256),'同一模型不能重复加入。','A duplicate model was selected.')
   set.push({spec,id:'local-'+sha256.slice(0,10),sha256})
 }
 checkSet(set)
 return set
}
export function checkSet(bundles){
 need(bundles.length>=1&&bundles.length<=4,'请选择 1–4 个模型。','Choose 1–4 models.')
 const a=bundles[0].spec,keys=new Map()
 for(const {spec} of bundles){
   parseSpec(spec)
   need(a.target===spec.target&&a.positive===spec.positive&&a.negative===spec.negative,'多个模型必须使用同一结局字段及相同的正负类别编码。','Use a common endpoint and identical class coding.')
   for(const f of spec.features){
     const prev=keys.get(f.name)
     need(!prev||prev.type===f.type&&(!prev.unit||!f.unit||prev.unit===f.unit),'请先统一预测变量的类型和单位。','Check predictor types and units across models.')
     if(!prev)keys.set(f.name,f)
   }
 }
 return [...keys.values()]
}
export function readCohort(text){
 const a=Papa.parse(text.replace(/^\ufeff/,'').trim(),{skipEmptyLines:'greedy',delimitersToGuess:[',',';','\t']})
 const cols=(a.data.shift()||[]).map(x=>x.trim())
 need(!a.errors.length&&cols.length>=2&&cols.every(x=>x&&x.length<=512)&&cols.length===new Set(cols).size&&a.data.every(row=>row.length===cols.length),'请检查表头、重复列和空行。','Review the header, duplicate fields and row lengths.')
 need(a.data.length>0&&a.data.length<=50000&&cols.length<=1500&&a.data.length*cols.length<=2e6,'请提供 1 至 50,000 行且不超过 200 万单元格。','Use 1–50,000 observations and at most 2 million cells.')
 return {cols,rows:a.data.map(row=>row.map(x=>x.trim()))}
}
function numeric(x){
 return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(x)&&valid(+x)
}
const quantify=(f,value,rec,line)=>{
 if(missing(value)){rec.missing++;return null}
 if(f.type==='number'){
   need(numeric(value),'第 '+line+' 行的 '+f.name+' 需要数值。','A numeric value is needed for '+f.name+' in row '+line+'.')
   if(+value<f.lo||+value>f.hi)rec.outside++
   return +value
 }
 need(f.levels.includes(value),'第 '+line+' 行的 '+f.name+' 出现训练时未知的类别。请核对编码。','Unknown category in row '+line+' for '+f.name+'. Check encoding.')
 return value
}
export function scoreSet(bundles,cohort,q){
 const {cols,rows}=cohort,specs=bundles.map(x=>x.spec),first=specs[0],features=checkSet(bundles)
 const absent=features.filter(f=>!cols.includes(f.name)).map(f=>f.name)
 need(!absent.length,'缺少预测列 '+absent.slice(0,6).join('、')+'。','Missing predictors '+absent.slice(0,6).join(', ')+'.')
 const yi=q.outcome?cols.indexOf(q.outcome):-1,ci=q.cluster?cols.indexOf(q.cluster):-1,si=q.group?cols.indexOf(q.group):-1
 need((!q.outcome||yi>=0)&&(!q.cluster||ci>=0)&&(!q.group||si>=0),'指定列不存在。','One or more mapped columns are missing.')
 need(!q.outcome||(!features.some(f=>f.name===q.outcome)&&q.outcome!==q.cluster&&q.outcome!==q.group),'结局不能兼作预测变量、编号或分组。','Do not reuse the outcome as a predictor, ID or stratum.')
 need(!q.cluster||(!features.some(f=>f.name===q.cluster)&&q.cluster!==q.group),'编号不能用于预测或分组。','Do not use IDs as predictors or subgroup labels.')
 need(['trained','complete'].includes(q.missing),'缺失值选项无效。','Unknown missing-data option.')
 const quality=specs.map(spec=>spec.features.map(f=>({name:f.name,index:cols.indexOf(f.name),missing:0,outside:0})))
 const clusters=new Map(),groups=new Set(),list=[]
 let noOutcome=0,excluded=0,usedFill=0
 for(const [i,r] of rows.entries()){
   if(yi>=0&&missing(r[yi])){noOutcome++;continue}
   need(yi<0||r[yi]===first.positive||r[yi]===first.negative,'第 '+(i+2)+' 行结局编码不符。请使用 '+first.positive+' 或 '+first.negative+'。','Check outcome coding in row '+(i+2)+'. Expected '+first.positive+' or '+first.negative+'.')
   const values=specs.map((spec,j)=>spec.features.map((f,k)=>quantify(f,r[quality[j][k].index],quality[j][k],i+2)))
   const hasNA=values.some(a=>a.includes(null))
   if(hasNA&&q.missing==='complete'){excluded++;continue}
   if(hasNA)usedFill++
   const id=ci<0?i:r[ci]
   need(ci<0||!missing(id),'患者或研究中心编号存在缺失。','The sampling-unit column contains missing IDs.')
   if(!clusters.has(id))clusters.set(id,clusters.size)
   const group=si<0?'':missing(r[si])?null:r[si]
   groups.add(group)
   need(groups.size<=12,'分组字段最多 12 个类别，请勿选择编号列。','Use up to 12 subgroup levels. Do not supply identifiers.')
   list.push({row:i+2,y:yi<0?null:+(r[yi]===first.positive),p:specs.map((s,j)=>S.predict(s,values[j])),unit:clusters.get(id),group})
 }
 need(list.length,'没有可供评估的记录。','No eligible rows remain.')
 return {list,quality,total:rows.length,missingY:noOutcome,excluded,filled:usedFill,units:clusters.size,groups:[...groups],hasY:yi>=0}
}
// Fit calibration-in-the-large separately with an offset, then the joint intercept and slope.
// Perfect ordering or tied constant risk can produce non-finite slopes. These are withheld.
export function calibration(scores,y){
 const n=y.length,o=sum(y),z=scores.map(logit)
 const answer={citl:null,intercept:null,slope:null}
 if(!o||o===n)return answer
 let low=-60,high=60
 for(let j=0;j<39;j++){
    const mid=(low+high)/2
    if(z.reduce((u,b)=>u+sigmoid(b+mid),0)>o)high=mid;else low=mid
 }
 answer.citl=(low+high)/2
 const limits=[[Infinity,-Infinity],[Infinity,-Infinity]]
 for(const [i,v] of z.entries()){const a=limits[y[i]];a[0]=Math.min(a[0],v);a[1]=Math.max(a[1],v)}
 if(limits[0][1]<=limits[1][0]||limits[1][1]<=limits[0][0])return answer
 let alpha=logit(o/n),beta=0
 for(let j=0;j<55;j++){
   let a=0,b=0,c=0,p=0,q=0
   for(let i=0;i<n;i++){
      const u=sigmoid(alpha+beta*z[i]),w=u*(1-u),d=y[i]-u
      a+=w;b+=w*z[i];c+=w*z[i]*z[i];p+=d;q+=d*z[i]
   }
   const det=a*c-b*b
   if(det<1e-14||!valid(det))break
   const da=(c*p-b*q)/det,db=(a*q-b*p)/det,step=Math.max(1,Math.abs(da)/4,Math.abs(db)/4)
   alpha+=da/step;beta+=db/step
   if(Math.abs(da)+Math.abs(db)<1e-8){
      if(valid(alpha)&&valid(beta)&&Math.abs(beta)<1e4){answer.intercept=alpha;answer.slope=beta}
      break
   }
 }
 return answer
}
export function metrics(y,p,cut=.5,full=true){
 const n=y.length,events=sum(y),ne=n-events
 if(!events||!ne)return null
 const order=seq(n,i=>i).sort((a,b)=>p[b]-p[a])
 let tp=0,fp=0,x=0,z=0,brier=0,auc=0,ap=0
 const roc=[[0,0]],pr=[[0,1]],bins=seq(10,()=>[0,0,0])
 for(let i=0;i<n;){
   const val=p[order[i]],oldX=x,oldZ=z
   do{
     const idx=order[i++],j=y[idx]
     if(j)x++;else z++
     if(full){const a=bins[Math.min(9,Math.floor(val*10))];a[0]+=val;a[1]+=j;a[2]++}
     brier+=(val-j)**2
   }while(i<n&&p[order[i]]===val)
   if(val>=cut){tp=x;fp=z}
   auc+=(z-oldZ)*(x+oldX)/2
   ap+=(x-oldX)*x/(x+z)
   if(full){roc.push([z/ne,x/events]);pr.push([x/events,x/(x+z)])}
 }
 const fn=events-tp,tn=ne-fp,s=sum(p)
 const ans={n,events,auc:auc/(events*ne),ap:ap/events,brier:brier/n,oe:div(events,s),mean:s/n,prevalence:events/n,tp,fp,tn,fn,acc:(tp+tn)/n,sens:tp/events,spec:tn/ne,ppv:div(tp,tp+fp),npv:div(tn,tn+fn),nb:(tp-fp*cut/(1-cut))/n,all:(events-ne*cut/(1-cut))/n}
 if(full){
   Object.assign(ans,calibration(p,y),{roc,pr,bins:bins.filter(a=>a[2]).map(([sum,obs,n])=>[sum/n,obs/n,n])})
 }
 return ans
}
const quantile=(v,q)=>{const a=(v.length-1)*q,i=Math.floor(a);return v[i]+(a-i)*(v[Math.min(i+1,v.length-1)]-v[i])}
export function interval(v,min){
 const a=v.filter(valid).sort((a,b)=>a-b)
 return a.length>=min?[quantile(a,.025),quantile(a,.975),a.length]:null
}
const ciKeys=['auc','ap','brier','nb','oe','sens','spec','citl','slope']
const differences=['auc','ap','brier','nb']
function sampler(seed){
 let x=seed>>>0
 return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
}
export async function evaluate(bundles,cohort,q,onProgress=()=>{},abort=()=>false){
 const cut=+q.cut,B=+q.repeats,seed=+q.seed,from=+q.from,to=+q.to
 need(valid(cut)&&cut>0&&cut<1,'请提供 0 到 1 之间的决策阈值。','Use a decision threshold strictly between 0 and 1.')
 need(valid(from)&&valid(to)&&from>=.01&&to<=.99&&to-from>=.04-1e-10&&cut>=from&&cut<=to,'请将决策阈值设在 DCA 区间内，区间至少宽 0.04，范围 0.01–0.99。','Use a DCA interval of width ≥0.04 within 0.01–0.99 and include the threshold.')
 need([0,200,500,1000,2000].includes(B)&&Number.isInteger(seed)&&seed>0&&seed<=2147483647,'请选择重抽样次数和正整数种子。','Check bootstrap count and positive integer seed.')
 const a=scoreSet(bundles,cohort,q)
 const o={...a,cut,seed,B,from,to,models:bundles.map(({spec,id,sha256},i)=>({id,sha256,code:'M'+(i+1),label:[spec.method,spec.methodEN],algorithm:spec.algorithm,point:null,ci:{},delta:{}})),q:{...q},valid:0,strata:[]}
 const {list}=a,n=list.length,K=o.models.length,y=list.map(r=>r.y)
 o.events=a.hasY?sum(y):null
 o.assessable=a.hasY&&o.events>0&&o.events<n
 if(!o.assessable)return o
 need(B*n*K<=10000000,'计算量较大，请降低重抽样次数或减少模型数量。','Choose fewer replicates or models for this cohort.')
 const thresholds=[...new Set(seq(81,i=>+(from+(to-from)*i/80).toFixed(7)).concat(cut))].sort((a,b)=>a-b)
 for(let k=0;k<K;k++){
   const v=list.map(r=>r.p[k]),pt=metrics(y,v,cut),m=o.models[k]
   pt.edges=v.filter(x=>x<=1e-8||x>=1-1e-8).length
   m.point=pt
   pt.dca=thresholds.map(t=>{
      const odds=t/(1-t)
      let w=0
      for(let i=0;i<n;i++)if(v[i]>=t)w+=y[i]?1:-odds
      return [t,w/n,(o.events-(n-o.events)*odds)/n]
   })
 }
 if(q.group){
  for(const g of a.groups){
   const part=list.filter(row=>row.group===g),ys=part.map(row=>row.y)
   o.strata.push({name:g,n:ys.length,events:sum(ys),models:o.models.map((m,i)=>metrics(ys,part.map(row=>row.p[i]),cut,false))})
  }
 }
 for(const m of o.models.slice(1))for(const k of differences)m.delta[k]={value:m.point[k]-o.models[0].point[k],interval:null}
 if(!B)return o
 const random=sampler(seed),units=seq(a.units,()=>[])
 list.forEach(row=>units[row.unit].push(row))
 need(units.length>=2,'分组重抽样至少需要两个独立单位。','Provide two or more independent units for resampling.')
 const values=o.models.map(()=>[]),includeCal=B*n*K<=1600000
 o.calCI=includeCal
 onProgress(0)
 let previous=Date.now()
 for(let rep=0;rep<B;rep++){
   if(abort())throw Error(t('已停止本次验证。','Validation stopped.'))
   if(Date.now()-previous>48){
     onProgress(rep/B);await new Promise(ok=>setTimeout(ok,0));previous=Date.now()
   }
   const samples=[]
   for(let j=0;j<units.length;j++)for(const r of units[Math.floor(random()*units.length)])samples.push(r)
   const labels=samples.map(a=>a.y),pos=sum(labels)
   if(!pos||pos===labels.length)continue
   for(let k=0;k<K;k++){
      const pred=samples.map(a=>a.p[k]),point=metrics(labels,pred,cut,false)
      if(includeCal)Object.assign(point,calibration(pred,labels))
      values[k].push(point)
   }
 }
 onProgress(1)
 o.valid=values[0].length
 const min=Math.max(150,Math.ceil(B*.8))
 for(const [i,m] of o.models.entries()){
    for(const key of ciKeys)if(valid(m.point[key]))m.ci[key]=interval(values[i].map(d=>d[key]),min)
    if(i)for(const key of differences)m.delta[key].interval=interval(values[i].map((d,j)=>d[key]-values[0][j][key]),min)
 }
 return o
}


