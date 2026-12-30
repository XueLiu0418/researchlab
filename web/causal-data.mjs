import {t,n} from './labkit.mjs?v=70f782790b3a66'
import {roleKey,allKeys,check,missing,isbin,requireReviewed} from './clinical-core.mjs?v=70f782790b3a66'
export const sum=v=>v.reduce((a,b)=>a+b,0)
export const mean=v=>sum(v)/v.length
export const variance=v=>{const a=mean(v);return sum(v.map(x=>(x-a)**2))/(v.length-1)}
export const quantile=(v,p)=>{const z=[...v].sort((a,b)=>a-b),k=(z.length-1)*p;return z[Math.floor(k)]+(k%1)*(z[Math.ceil(k)]-z[Math.floor(k)])}
export const effective=v=>sum(v)**2/sum(v.map(x=>x*x))
export function numberInRange(x,min,max,integer=false){
 check(typeof x!=='boolean'&&String(x).trim()!==''&&Number.isFinite(+x)&&+x>=min&&+x<=max&&(!integer||Number.isInteger(+x)),'参数需要在 '+min+' 和 '+max+' 之间'+(integer?'且为整数。':'。'),'Expected '+(integer?'an integer':'a number')+' in ['+min+', '+max+'].')
 return +x
}
export const isTrial=key=>key==='trial'
export function prepare(c,key,options={}){
 requireReviewed(c)
 const trial=isTrial(key)
 const base=allKeys(c,'x'),other=trial?allKeys(c,'vary'):[]
 const id=roleKey(c,'id'),w=roleKey(c,'w'),y=roleKey(c,'y'),time=roleKey(c,'time'),eligible=roleKey(c,'eligible'),censor=roleKey(c,'censor')
 const p=k=>c.fields.find(f=>f.key===k),response=p(y)
 check(y&&w&&base.length>0,'请指定结局、治疗和至少一个基线协变量。','Specify an outcome, treatment and at least one baseline covariate.')
 check(isbin(p(w)),'干预列必须为 0 / 1，1 表示干预。','Treatment must be coded 0 / 1, with 1 for the intervention.')
 check(response.numeric&&response.unique>=2,'需要数值结局。二分类时请用 0 / 1 编码。','A numeric outcome is required. Use 0 / 1 for binary outcomes.')
 check(response.unique!==2||isbin(response),'请将二分类结局重编码为 0 / 1。','Recode the binary outcome to 0 / 1.')
 check(allKeys(c,'id').length<=1,'仅允许一个个体 ID。','Specify only one subject ID.')
 if(!trial){
  check(!id||p(id).unique===c.rows.length,'发现重复或缺失编号。横断面估计需要每人一行，纵向数据请用目标试验模拟。','Missing or repeated IDs. Use one independent row per subject or choose target trial emulation.')
  check(!(time&&eligible),'此表具有重复入组结构，请改用目标试验模拟或先构建每人一行的独立队列。','This table indicates repeated starts. Use target trial emulation or create an independent one-row-per-subject table.')
 }else{
  check(id&&time&&eligible,'请指定个体编号、入组指示和期次。','Specify a subject ID, eligibility and period.')
  check(isbin(response)&&p(time).numeric,'事件须为 0 / 1，期次须为整数。','Use binary events and integer periods.')
 }
 const req=[...base,...other,y,w,...(trial?[id,time,eligible,...(censor?[censor]:[])]:[])]
 const used=[],rows=[]
 for(const [i,r] of c.rows.entries())if(req.every(k=>!missing(r[k]))){used.push(i);rows.push(r)}
 check(!trial||rows.length===c.rows.length,'选中的人时数据存在缺失，直接删行可能破坏风险集。请先核对缺失与删失方案。','Selected person-period data contain missing values. Review missingness and censoring before expansion.')
 check(rows.length>=(key==='forest'?200:50)&&rows.length<=(trial?60000:20000),key==='forest'?'因果森林需 200–20,000 个完整个体。':'完整样本量不足 50 或超出浏览器上限。',key==='forest'?'Use 200–20,000 complete subjects.':'Use at least 50 complete records within browser limits.')
 const fields=[],cols=[],mapping=[]
 const encode=(name,type)=>{
   const pr=p(name),vals=rows.map(r=>r[name])
   check(pr.unique>=2&&(!pr.categorical||pr.unique<=16),'请检查常量或过多类别的变量 '+name,'Check constant or high-cardinality field '+name)
   const add=(a,label,ref)=>{
     check(new Set(a).size>1,'完整样本中变量无变异 '+name,'No variation in complete sample for '+name)
     const k=(type==='x'?'x':'z')+(cols.length+1)
     fields.push(k);cols.push(a);mapping.push({column:k,source:name,label,reference:ref,role:type})
   }
   if(!pr.categorical){
     check(pr.numeric,'无法转为数值 '+name,'Non-numeric field '+name)
     add(vals.map(Number),name,'')
   }else{
     const levels=pr.values.filter(v=>vals.includes(v))
     check(levels.length>=2,'完整样本中不足两个类别 '+name,'Insufficient observed categories in '+name)
     levels.slice(1).forEach(v=>add(vals.map(x=>+(x===v)),name+' = '+v,levels[0]))
   }
 }
 base.forEach(k=>encode(k,'x'))
 const kx=fields.length
 other.forEach(k=>encode(k,'z'))
 check(fields.length<=80&&cols.length*rows.length<1.5e6,'展开后的变量超过 80 列或 150 万个数值，请缩少协变量。','Limit the expanded design to 80 columns or 1.5 million values.')
 const X=rows.map((_,i)=>cols.map(z=>z[i])),W=rows.map(r=>+r[w]),Y=rows.map(r=>+r[y])
 const n=rows.length,n1=sum(W)
 check(Math.min(n1,n-n1)>=10,'每组至少需要 10 个观测。','Use at least 10 observations in each group.')
 check(variance(Y)>0,'完整样本中结局无变异。','The complete-case outcome has no variation.')
 check(X.every(a=>a.every(z=>Number.isFinite(z)&&Math.abs(z)<1e12))&&Y.every(z=>Math.abs(z)<1e12),'发现极端数值，请检查单位和编码。','Check units and numeric encoding for extreme values.')
 const out={n,n1,binary:isbin(response),X,W,Y,used,total:c.rows.length,w,y,fields,kx,mapping,miss:req.map(k=>[k,p(k).missing]),source:c.source}
 if(!trial){
   out.input=['w,y,'+fields.join(','),...X.map((x,i)=>[W[i],Y[i],...x].join(','))].join('\n')
   return out
 }
 const grouped=new Map()
 const tieRule=options.tieRule??(c.source==='seq'?'event':'stop')
 let ties=0
 for(const [i,r] of rows.entries()){
    let person=r[id],k=+r[time],event=Y[i],el=+r[eligible],drop=censor?+r[censor]:0
    if(event&&drop){
      ties++
      if(tieRule==='event')drop=0
      if(tieRule==='censor'){event=0;Y[i]=0}
    }
    check(Number.isSafeInteger(k)&&k>=0&&k<=10000&&[0,1].includes(el)&&[0,1].includes(drop)&&!(event&&drop),'期次需要非负整数，入组与删失为 0 / 1，同期事件与删失不能同时标 1。','Use nonnegative integer periods and binary flags. Define ordering of concurrent events and censoring first.')
    if(!grouped.has(person))grouped.set(person,[])
    grouped.get(person).push({i,k,el,drop,event})
 }
 const table=[],starts=[0,0],periods=new Map()
 let subj=0,has=0,repeat=0,maxVisit=0,estimate=0,drops=0,admin=0,switchers=0,priorTx=0
 for(const g of grouped.values()){
    g.sort((a,b)=>a.k-b.k);subj++
    let entry=0,switching=false,taken=false
    for(const [j,r] of g.entries()){
      const prev=g[j-1]
      check(!prev||r.k===prev.k+1,'同一人期次重复或存在断档。请核对长表，每人每期一行。','Duplicate or missing periods within subjects. Use one row per person-period.')
      check(!prev||!(prev.event||prev.drop),'同一个体在事件或删失后仍有记录。请先处理事件顺序。','Records continue after an event or censoring. Correct the risk set.')
      if(r.el){
        starts[W[r.i]]++;entry++;estimate+=g.length-j
        if(taken)priorTx++
        maxVisit=Math.max(maxVisit,g.length-j)
        if(!periods.has(r.k))periods.set(r.k,[0,0])
        periods.get(r.k)[W[r.i]]++
      }
      if(prev&&W[prev.i]!==W[r.i])switching=true
      if(W[r.i]===1)taken=true
      drops+=r.drop
      table.push([subj,r.k,r.el,W[r.i],r.event,r.drop,...X[r.i]])
    }
    has+=+(entry>0);repeat+=+(entry>1);switchers+=+switching;admin+=+!(g.at(-1).event||g.at(-1).drop)
 }
 check(Math.min(...starts)>=8&&has>=25,'可入组人数或两组有效入组次数不足。','Too few eligible subjects or treatment starts.')
 check(estimate<=230000,'预计展开超过 23 万个人时，请缩短研究窗口。','Expansion exceeds 230,000 person-periods. Shorten the study window.')
 check(maxVisit>=2,'没有可观察的后续期次。','There is no follow-up after eligibility.')
 out.long={ties,tieRule,subj,has,repeat,periods:[...periods.entries()].sort((a,b)=>a[0]-b[0]),maxVisit,estimate,drops,admin,switchers,starts,events:sum(Y),priorTx,id,time,eligible,censor}
 out.input=['id,period,eligible,w,y,censored,'+fields.join(','),...table.map(r=>r.join(','))].join('\n')
 return out
}
export function metrics(d,idx,e,weights){
 const arms=[0,1].map(v=>idx.filter(i=>d.W[i]===v)),matched=arms.map(ids=>ids.filter(i=>weights[i]>0))
 const ranges=arms.map(ids=>[Math.min(...ids.map(i=>e[i])),Math.max(...ids.map(i=>e[i]))])
 const left=Math.max(ranges[0][0],ranges[1][0]),right=Math.min(ranges[0][1],ranges[1][1])
 const stats=arms.map((ids,w)=>{
   const applied=ids.map(i=>weights[i]),n=ids.length
   return {w,n,used:matched[w].length,ess:effective(applied),min:Math.min(...applied),max:Math.max(...applied),p99:quantile(applied,.99),raw:mean(ids.map(i=>d.Y[i])),mean:sum(ids.map(i=>d.Y[i]*weights[i]))/sum(applied),extreme:ids.filter(i=>e[i]<.05||e[i]>.95).length,off:ids.filter(i=>e[i]<left||e[i]>right).length}
 })
 const smd=d.mapping.map(({label},j)=>{
   const v=arms.map(ids=>ids.map(i=>d.X[i][j])),means=v.map(mean),scaled=arms.map(ids=>sum(ids.map(i=>d.X[i][j]*weights[i]))/sum(ids.map(i=>weights[i])))
   const sd=Math.sqrt((variance(v[0])+variance(v[1]))/2)
   return {label,raw:sd?(means[1]-means[0])/sd:null,adjusted:sd?(scaled[1]-scaled[0])/sd:null,raw0:means[0],raw1:means[1],adjusted0:scaled[0],adjusted1:scaled[1]}
 }).sort((a,b)=>Math.abs(b.raw)-Math.abs(a.raw))
 return {stats,smd,left,right}
}
export function meanCI(a){const value=mean(a),se=Math.sqrt(variance(a)/a.length);return {value,se,lo:value-1.95996398454*se,hi:value+1.95996398454*se}}
export function ordinaryEffect(d,idx){const a=[0,1].map(v=>idx.filter(i=>d.W[i]===v).map(i=>d.Y[i])),value=mean(a[1])-mean(a[0]),se=Math.sqrt(sum(a.map(x=>variance(x)/x.length)));return {value,se,lo:value-1.95996398454*se,hi:value+1.95996398454*se}}

