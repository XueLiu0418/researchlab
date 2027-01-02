// Repeated stochastic chained equations. No data are sent to a server.
// Numeric predictors standardized on the fitting split only. Models and donor pools are never fit on held-out sites.
import {avg,var1,unique,sorted,number,absent,seedRandom,ok,toCSV} from './cohort-data.mjs?v=e268544052fa96'
import {t} from './labkit.mjs?v=e268544052fa96'
import {cleanCSV} from './fabric-engine.mjs?v=e268544052fa96'
import {jStat} from './vendor/research.mjs'
const valid=Number.isFinite, sum=a=>a.reduce((x,y)=>x+y,0),seq=n=>Array.from({length:n},(_,i)=>i)
const sd=a=>Math.sqrt(var1(a)||0),dot=(x,y)=>{let s=0;for(let j=0;j<x.length;j++)s+=x[j]*y[j];return s}
const pick=(a,u)=>a[Math.floor(u()*a.length)]
const normal=u=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())
const seedMix=(s,a,b)=>((s>>>0)^Math.imul(a+101,2654435761)^Math.imul(b+73,2246822507))>>>0
function chisq(df,u){
 // Marsaglia and Tsang rejection sampler for a gamma distribution.
 if(df<=1)return normal(u)**2
 const d=df/2-1/3,c=1/Math.sqrt(9*d)
 for(;;){
  const x=normal(u),v=(1+c*x)**3
  if(v<=0)continue
  const z=u()
  if(z<1-.0331*x**4||Math.log(z)<x*x/2+d*(1-v+Math.log(v)))return 2*d*v
 }
}
function factor(A){
 const L=A.map(row=>Float64Array.from(row)),p=L.length
 for(let j=0;j<p;j++)for(let i=j;i<p;i++){
  let v=A[i][j]
  for(let k=0;k<j;k++)v-=L[i][k]*L[j][k]
  if(i===j){if(!(v>1e-11))return null;L[i][j]=Math.sqrt(v)}
  else L[i][j]=v/L[j][j]
 }
 return L
}
function forward(L,y){
 const v=Float64Array.from(y)
 for(let i=0;i<v.length;i++){
  for(let j=0;j<i;j++)v[i]-=L[i][j]*v[j]
  v[i]/=L[i][i]
 }
 return v
}
function back(L,y){
 const v=Float64Array.from(y)
 for(let i=v.length-1;i>=0;i--){
  for(let j=i+1;j<v.length;j++)v[i]-=L[j][i]*v[j]
  v[i]/=L[i][i]
 }
 return v
}
function leastSquares(X,Y,ids,ridge=0){
 const p=X[ids[0]].length,A=Array.from({length:p},()=>new Float64Array(p)),b=new Float64Array(p)
 for(const i of ids){
  const x=X[i],y=Y[i]
  for(let j=0;j<p;j++){
   b[j]+=x[j]*y
   for(let k=0;k<=j;k++)A[j][k]+=x[j]*x[k]
  }
 }
 for(let j=1;j<p;j++)A[j][j]+=ridge*Math.max(1,A[j][j])
 const L=factor(A)
 if(!L)return null
 const beta=back(L,forward(L,b))
 let rss=0
 for(const i of ids)rss+=(Y[i]-dot(X[i],beta))**2
 return {beta,L,rss,df:ids.length-p}
}
function predictors(rows,train,fields,exclude,within){
 const terms=[]
 for(const f of fields){
  if(f.key===exclude||within&&f.key==='center')continue
  const get=i=>rows[i][f.key],a=train.map(get).filter(v=>!absent(v))
  if(!a.length)continue
  if(f.kind==='category'){
   const levels=sorted(a.map(String))
   ok(levels.length<=32,'分类预测变量超过 32 个水平，请合并水平或移除 '+f.key,'More than 32 levels in '+f.key+'. Recode or remove this predictor.')
   for(const v of levels.slice(1))terms.push(i=>!absent(get(i))&&String(get(i))===v?1:0)
  }else{
   const y=a.map(Number),m=avg(y),s=sd(y)
   if(valid(m)&&s>1e-9)terms.push(i=>absent(get(i))?0:(+get(i)-m)/s)
  }
  if(a.length!==train.length)terms.push(i=>absent(get(i))?1:0)
 }
 ok(terms.length<=78,'展开后预测项超过 78，请减少字段。','Limit the predictor matrix to 78 columns after expansion.')
 return rows.map((r,i)=>Float64Array.from([1,...terms.map(f=>f(i))]))
}
function pmmPredict(X,Y,donors,u){
 const fit=leastSquares(X,Y,donors,1e-5)
 if(!fit||fit.df<3)return null
 const sigma=Math.sqrt(fit.rss/Math.max(chisq(fit.df,u),1e-10))
 const noise=back(fit.L,fit.beta.map(()=>normal(u)*sigma)),draw=fit.beta.map((x,j)=>x+noise[j])
 return {donor:i=>dot(X[i],fit.beta),recipient:i=>dot(X[i],draw)}
}
function nearest(donors,model,k){
 const pool=donors.map(i=>[model.donor(i),i]).sort((a,b)=>a[0]-b[0])
 const K=Math.min(k,pool.length)
 function lower(z,strict=false){
  let lo=0,hi=pool.length
  while(lo<hi){const mid=(lo+hi)>>>1;if(pool[mid][0]<z||strict&&pool[mid][0]===z)lo=mid+1;else hi=mid}
  return lo
 }
 return (i,u)=>{
  const v=model.recipient(i)
  ok(valid(v),'匹配预测非有限，请缩放数值。','Non-finite predictions. Rescale numeric values.')
  let right=lower(v),left=right-1,d=0
  for(let j=0;j<K;j++){
    const x=left<0?Infinity:Math.abs(pool[left][0]-v),y=right===pool.length?Infinity:Math.abs(pool[right][0]-v)
    if(x<y){left--;d=x}else{right++;d=y}
  }
  // Choose uniformly from the K nearest with random tie-breaking at the boundary.
  const eps=1e-12*Math.max(1,d,Math.abs(v)),a=lower(v-d-eps),b=lower(v+d+eps,true)
  if(d<eps)return pool[a+Math.floor((b-a)*u())][1]
  const l=lower(v-d+eps),r=lower(v+d-eps,true),n=Math.max(0,r-l)
  if(n&&u()<Math.min(n,K)/K)return pool[l+Math.floor(n*u())][1]
  const z=Math.floor((l-a+b-r)*u())
  return pool[z<l-a?a+z:r+z-(l-a)]?.[1]??pool[a][1]
 }
}
function makeTree(X,Y,ids,cat,L,u,features,depth=0){
 const n=ids.length,p=X[ids[0]].length-1,minLeaf=4
 const counts=cat?new Float64Array(L):null
 let total=0
 for(const i of ids)if(cat)counts[Y[i]]++;else total+=Y[i]
 const terminal=()=>cat?{counts,n}:{value:total/n}
 if(depth>=7||p===0||n<2*minLeaf||cat&&counts.some(a=>a===n))return terminal()
 const cols=seq(p).map(i=>i+1)
 for(let j=0;j<features;j++){const k=j+Math.floor(u()*(p-j));[cols[k],cols[j]]=[cols[j],cols[k]]}
 const base=cat?dot(counts,counts)/n:total**2/n
 let gain=1e-11,split=null
 for(let h=0;h<features;h++){
  const j=cols[h],order=ids.slice().sort((a,b)=>X[a][j]-X[b][j])
  if(X[order[0]][j]===X[order.at(-1)][j])continue
  const a=cat?new Float64Array(L):null,b=cat?Float64Array.from(counts):null
  let m=0,sumA=0,sumB=cat?dot(b,b):0
  for(let z=1;z<=n-minLeaf;z++){
   const l=order[z-1],y=Y[l]
   if(cat){sumA+=1+2*a[y]++;sumB+=1-2*b[y]--}else m+=y
   if(z<minLeaf||X[l][j]===X[order[z]][j])continue
   const q=(cat?sumA/z+sumB/(n-z):m*m/z+(total-m)**2/(n-z))-base
   if(q>gain){gain=q;split={j,v:(X[l][j]+X[order[z]][j])/2}}
  }
 }
 if(!split)return terminal()
 const left=[],right=[]
 for(const i of ids)(X[i][split.j]<=split.v?left:right).push(i)
 if(!left.length||!right.length)return terminal()
 return {...split,left:makeTree(X,Y,left,cat,L,u,features,depth+1),right:makeTree(X,Y,right,cat,L,u,features,depth+1)}
}
function forest(X,Y,donors,classes,trees,u){
 const p=X[donors[0]].length-1,features=trees===1?p:Math.min(p,Math.max(1,Math.floor(Math.sqrt(p))))
 const models=Array.from({length:trees},()=>makeTree(X,Y,donors.map(()=>pick(donors,u)),classes>0,classes,u,features))
 function node(i,a){while(a.left)a=X[i][a.j]<=a.v?a.left:a.right;return a}
 const numeric=i=>avg(models.map(a=>node(i,a).value))
 const category=(i,r)=>{
  const f=new Float64Array(classes)
  for(const a of models){
   const leaf=node(i,a)
   for(let j=0;j<classes;j++)f[j]+=leaf.counts[j]/leaf.n
  }
  let x=r()*models.length
  for(let j=0;j<classes;j++){x-=f[j];if(x<0)return j}
  return f.length-1
 }
 return {recipient:numeric,donor:numeric,category}
}
export const miDefaults=d=>({
 method:'pmm',m:5,iterations:5,k:5,trees:12,seed:202612,holdout:'',within:false,mode:'predict',outcome:false,mask:0,
 keys:d.fields.filter(f=>['x','w'].includes(f.role)&&f.include&&f.unique<= (f.kind==='number'?1e9:24)).map(f=>f.key),
 targets:d.fields.filter(f=>f.role==='x'&&f.include&&d.why.some(r=>r[f.key]==='missing')).map(f=>f.key),
 deltas:{}
})
function config(d,input){
 const o={...miDefaults(d),...input}
 for(const [k,min,max] of [['m',2,40],['iterations',1,30],['seed',0,4294967295],['k',1,20],['trees',4,100],['mask',0,20]]){
  ok(number(o[k])&&Number.isInteger(+o[k])&&+o[k]>=min&&+o[k]<=max,k+' 需在 '+min+'–'+max+' 之间。',k+' must be in '+min+'–'+max+'.')
  o[k]=+o[k]
 }
 ok(['pmm','forest','hybrid'].includes(o.method)&&['predict','analysis'].includes(o.mode),'请检查插补方法。','Check imputation options.')
 const held=o.holdout,keys=new Set(o.keys),y=o.mode==='analysis'&&!held&&o.outcome
 const pred=d.fields.filter(f=>keys.has(f.key)&&['x','w'].includes(f.role)||f.key==='center'&&!o.within||y&&f.role==='y')
 const target=d.fields.filter(f=>o.targets.includes(f.key)&&f.role==='x')
 ok(target.length>0&&target.length===unique(o.targets).length&&target.length<=60,'请选择 1–60 个基线变量作为插补目标。','Select 1–60 baseline variables as imputation targets.')
 ok(!held||!o.within,'整中心留出时请使用合并建模。','A held-out site requires pooled training.')
 ok(!held||d.rows.some(r=>r.center===held),'请核对留出中心。','Check the held-out site.')
 ok(!(o.mode==='predict'&&o.outcome)&&!(held&&o.outcome),'预测和留出验证禁止用结局插补。','Outcomes cannot be used for prediction or validation imputation.')
 ok(d.rows.length*d.fields.length*o.m<14000000,'浏览器内存限制，请减少变量或插补份数。','Reduce columns or imputations to stay under the browser memory limit.')
 const work=o.m*o.iterations*target.length*d.rows.length*(o.method!=='pmm'?o.trees:1)
 ok(work<=2e8,'单次计算量过大，请减少迭代、树数或目标数。','Reduce iterations, trees or targets for this run.')
 return {o,pred,target}
}

function groups(d,o,target){
 const indices=seq(d.rows.length),tasks=[],skips=[],masked=[],reasons=d.why.map(r=>({...r}))
 const original=d.rows.map(r=>({...r})),random=seedRandom(o.seed^2481599)
 const sites=o.within?unique(d.rows.map(r=>r.center)):['']
 for(const center of sites){
  const all=o.within?indices.filter(i=>original[i].center===center):indices
  const train=o.holdout?all.filter(i=>original[i].center!==o.holdout):all
  ok(train.length>0,'没有可用的训练中心。','No training centres left.')
  for(const f of target){
   const key=f.key,cat=f.kind==='category'
   const donors=train.filter(i=>!absent(original[i][key]))
   let test=[]
   if(o.mask){
    const bySite=unique(donors.map(i=>original[i].center))
    for(const s of bySite){
     const idx=donors.filter(i=>original[i].center===s)
     for(let j=idx.length-1;j>0;j--){const k=Math.floor((j+1)*random());[idx[k],idx[j]]=[idx[j],idx[k]]}
     test.push(...idx.slice(0,Math.min(Math.max(0,idx.length-8),Math.round(idx.length*o.mask/100))))
    }
   }
   const maskedSet=new Set(test),pool=test.length?donors.filter(i=>!maskedSet.has(i)):donors
   const miss=all.filter(i=>reasons[i][key]==='missing')
   if(!miss.length&&!test.length)continue
   const levels=sorted(pool.map(i=>original[i][key])),delta=o.deltas?.[key]??0
   if(pool.length<5||levels.length<2||cat&&levels.length>32){
     skips.push({center,key,count:miss.length,reason:pool.length<5?'few_donors':levels.length<2?'constant':'many_levels'});continue
   }
   ok(!cat&&number(delta)||cat&&+delta===0,'敏感性偏移必须是有效的连续变量增量。','Deltas must be numeric and apply only to continuous variables.')
   for(const i of test){masked.push([i,key,original[i][key]]);original[i][key]=null;reasons[i][key]='masked'}
   const todo=[...miss,...test].sort((a,b)=>+(original[a].center===o.holdout)-+(original[b].center===o.holdout))
   tasks.push({center,key,cat,levels,donors:pool,todo,train,delta:+delta,mode:cat?(o.method==='pmm'?'CART':'RF class'):(o.method==='forest'?'RF-PMM':'PMM'),min:f.min,max:f.max})
  }
 }
 ok(tasks.length&&(!o.mask||masked.length),'没有足量不同供者或符合条件的缺失值。请检查字段、供者和遮蔽比例。','No eligible values with sufficient distinct donors. Check targets, training set and masking rate.')
 return {original,tasks,skips,masked}
}
export function impute(d,input={},progress=()=>{}){
 const {o,pred,target}=config(d,input)
 const {original,tasks,skips,masked}=groups(d,o,target)
 const trace=[],sets=[],alerts=new Set()
 let done=0
 for(let m=1;m<=o.m;m++){
  const rows=original.map(r=>({...r})),seed=seedMix(o.seed,m,0)
  for(const [z,q] of tasks.entries()){
   const u=seedRandom(seedMix(seed,0,z))
   for(const i of q.todo)rows[i][q.key]=original[pick(q.donors,u)][q.key]
  }
  for(let iter=1;iter<=o.iterations;iter++)for(const [z,q] of tasks.entries()){
   const {key,cat,levels,donors,todo,train}=q,u=seedRandom(seedMix(seed,iter,z))
   const X=predictors(rows,train,pred,key,o.within),Y=rows.map(r=>cat?levels.indexOf(r[key]):+r[key])
   const model=q.mode==='PMM'?pmmPredict(X,Y,donors,u):forest(X,Y,donors,cat?levels.length:0,q.mode==='CART'?1:o.trees,u)
   if(!model)throw Error(t(key+' 供者不足或设计矩阵病态。请减少预测字段或改用随机森林。','Insufficient donors or ill-conditioned design for '+key+'. Use fewer predictors or a forest.'))
   if(X[0].length===1)alerts.add(key+' / intercept only')
   if(donors.length<20)alerts.add(key+' / '+donors.length+' donors')
   const draw=cat?null:nearest(donors,model,o.k)
   for(const i of todo){
    const v=cat?levels[model.category(i,u)]:Y[draw(i,u)]+q.delta
    if(!cat)ok(valid(v)&&(q.min===''||q.min==null||v>=+q.min)&&(q.max===''||q.max==null||v<=+q.max),'插补值越界，请检查范围与偏移。','Imputed value out of bounds. Check limits and offsets.')
    rows[i][key]=v
   }
   const vs=todo.map(i=>cat?+(rows[i][key]===levels.at(-1)):+rows[i][key])
   trace.push({m,iter,center:q.center,key,level:cat?levels.at(-1):'',mean:avg(vs),sd:vs.length>1?sd(vs):null})
   progress(++done/(o.iterations*o.m*tasks.length))
  }
  sets.push(rows)
 }
 const summary=tasks.map(q=>{
   const {key,donors,todo,levels,cat}=q
   const calc=v=>cat?+(v===levels.at(-1)):+v
   const obs=donors.map(i=>calc(original[i][key]))
   const bySet=sets.map(rows=>todo.map(i=>calc(rows[i][key])))
   const maskedHere=masked.filter(([i,k])=>k===key&&(!q.center||original[i].center===q.center))
   const performance=maskedHere.map(([i,k,v])=>{
     const pred=sets.map(rows=>rows[i][k])
     if(!cat)return Math.abs(avg(pred)-v)
     const freq=new Map()
     for(const x of pred)freq.set(x,(freq.get(x)||0)+1)
     return +([...freq.entries()].sort((a,b)=>b[1]-a[1])[0][0]===v)
   })
   const tx=trace.filter(r=>r.key===key&&r.center===q.center)
   const centres=bySet.map(avg),within=avg(seq(o.m).map(j=>var1(tx.filter(s=>s.m===j+1).map(s=>s.mean))||0))
   return {site:q.center,key,method:q.mode,level:cat?levels.at(-1):'',observed:donors.length,filled:todo.length-maskedHere.length,masked:maskedHere.length,observedMean:avg(obs),imputedMean:avg(centres),betweenSD:sd(centres),traceSD:Math.sqrt(within),metric:cat?'accuracy':'MAE',score:avg(performance),changed:todo.filter(i=>unique(sets.map(r=>r[i][key])).length>1).length}
 })
 return {options:o,predictors:pred.map(f=>f.key),trace,sets,summary,alerts:[...alerts],skips,diagnostic:!!o.mask,hash:d.hash}
}
// Scalar pooling with Rubin total variance and Barnard–Rubin finite-sample degrees of freedom.
export function pool(q,u,dfcom=Infinity){
 const m=q.length
 if(m<2||m!==u.length||!q.every(valid)||!u.every(x=>valid(x)&&x>=0)||!(dfcom>0))return null
 const estimate=avg(q),U=avg(u),B=var1(q),total=U+(1+1/m)*B,se=Math.sqrt(total)
 const lambda=total>0?(1+1/m)*B/total:0,old=lambda?(m-1)/lambda**2:Infinity
 const obs=valid(dfcom)?(dfcom+1)/(dfcom+3)*dfcom*(1-lambda):Infinity
 const df=obs>0?1/(1/old+1/obs):0
 const cut=df===Infinity||df>1e6?1.95996398:df>0?jStat.studentt.inv(.975,df):null
 const ci=valid(cut)&&total>0
 return {estimate,U,B,total,se,df,lambda,lo:ci?estimate-cut*se:null,hi:ci?estimate+cut*se:null,m}
}
export function combine(d,res,key,exposure='',adjust=[]){
 ok(!res.diagnostic&&res.hash===d.hash,'遮蔽试验不能用于合并推断。','Masking runs are not analysis datasets.')
 const keys=[key,...(exposure?[exposure,...adjust]:[])]
 ok(unique(keys).length===keys.length&&keys.every(k=>d.fields.some(f=>f.key===k&&f.role!=='id')),'请指定不同的研究变量。','Choose distinct analysis variables.')
 const idx=seq(d.rows.length).filter(i=>(!res.options.holdout||d.rows[i].center!==res.options.holdout)&&keys.every(k=>res.sets.every(s=>number(s[i][k]))))
 const p=keys.length,df=idx.length-p
 ok(df>=2,'有效样本不足。','Not enough complete rows.')
 const per=res.sets.map(rows=>{
  const X=rows.map(r=>[1,...keys.slice(1).map(k=>+r[k])]),Y=rows.map(r=>+r[key])
  const fit=leastSquares(X,Y,idx)
  ok(fit,'存在共线性，请检查回归变量。','Rank-deficient regression. Review the variables.')
  const a=exposure?1:0,col=forward(fit.L,seq(p).map(i=>+(i===a)))
  return {estimate:fit.beta[a],variance:dot(col,col)*fit.rss/df}
 })
 return {n:idx.length,excluded:d.rows.length-idx.length,keys,per,...pool(per.map(r=>r.estimate),per.map(r=>r.variance),df)}
}
export const rowsFile=records=>records?.length?cleanCSV([Object.keys(records[0]),...records.map(q=>Object.values(q))]):null
export function miFiles(d,r,include=false){
 const files={
 'imputation/settings.json':JSON.stringify({engine:'ResearchLab chained equations / 1',source:r.hash,options:r.options,predictors:r.predictors,alerts:r.alerts,skipped:r.skips},null,2),
 'imputation/trace.csv':rowsFile(r.trace),'imputation/quality.csv':rowsFile(r.summary)
 }
 if(include&&!r.diagnostic){
  const keys=d.fields.map(f=>f.key),long=[['.imp','.id',...keys]]
  for(const [i,s] of [d.rows,...r.sets].entries()){
   if(i)files['imputation/completed-'+i+'.csv']=toCSV(s,keys)
   for(const row of s)long.push([i,row.study_id,...keys.map(k=>row[k])])
  }
  files['imputation/long.csv']=cleanCSV(long)
 }
 return files
}
