// Table 1. One row per participant unless explicitly labelled as records.
// SMD denominators stay fixed to pooled unweighted baseline SDs. With >2 groups report the largest absolute pairwise contrast.
import {t} from './labkit.mjs?v=e268544052fa96'
import {absent,avg,number,ok,sorted,unique,var1,displayField,sourceCredit} from './cohort-data.mjs?v=e268544052fa96'
import {pool} from './imputation.mjs?v=e268544052fa96'
import {jStat} from './vendor/research.mjs'
const valid=Number.isFinite, sum=x=>x.reduce((a,b)=>a+b,0)
const sq=a=>a*a,meanOf=vs=>vs.length&&vs.every(valid)?avg(vs):null
const order=(a,b)=>a-b
const str=(v,n=1)=>valid(v)?(Math.abs(v)<.5*10**-n?0:v).toFixed(n):'—'
const lbl=(f,x)=>Object.hasOwn(f?.levels||{},x)?f.levels[x]:x
const neff=w=>sq(sum(w))/sum(w.map(sq))
const pct=(p,n=1)=>valid(p)?str(p*100,n)+'%':'—'
const pText=p=>!valid(p)?'—':p<.001?'<0.001':p.toFixed(3)
const quant=(a,q)=>{const p=(a.length-1)*q,j=Math.floor(p);return a.length?a[j]+(p-j)*((a[j+1]??a[j])-a[j]):null}
const weightedQ=(v,w,q)=>{
 if(!v.length)return null
 if(w.every(x=>x===w[0]))return quant(v.slice().sort(order),q)
 const a=v.map((x,i)=>[x,w[i]]).filter(([x,u])=>u>0).sort((a,b)=>a[0]-b[0])
 let z=q*sum(w);for(const [x,u] of a)if((z-=u)<=0)return x
 return a.at(-1)?.[0]??null
}
export function variableDefaults(d){
 return d.fields.map(f=>{
  let style=f.kind==='category'?'cat':'mean'
  if(style==='mean'){
   const z=d.rows.map(r=>r[f.key]).filter(number).map(Number).sort(order)
   if(z.length>5){
    const m=avg(z),s=Math.sqrt(var1(z))
    if(s>0&&Math.abs(avg(z.map(x=>((x-m)/s)**3)))>1)style='median'
   }
  }
  return {...f,style,digits:'',customLabel:'',section:'',selected:!!f.include&&!['id','weight','time','post','y','collider','mediator','censor','vary'].includes(f.role)}
 })
}
export function defaults(d,fields){
 const role=k=>d.fields.find(f=>f.role===k&&f.unique<=12&&f.unique>=2)?.key||''
 return {id:d.fields.find(f=>f.role==='id'&&f.unique===d.rows.length&&f.observed===d.rows.length)?.key||'',group:role('w')||role('center')||role('country'),weight:'',design:'cohort',overall:true,missing:'auto',tests:false,smd:true,mode:'observed',digits:1,denominator:'available',mask:0,threshold:.1,title:'',filter:'',level:'',fields:fields||variableDefaults(d)}
}
function fisher([[a,b],[c,d]]){
 const n=a+b+c+d,r=a+b,k=a+c
 if([r,k,n-r,n-k].includes(0))return null
 const fac=[0];for(let i=1;i<=n;i++)fac[i]=fac[i-1]+Math.log(i)
 const ch=(i,j)=>fac[i]-fac[j]-fac[i-j]
 const pdf=i=>ch(k,i)+ch(n-k,r-i)-ch(n,r)
 const z=pdf(a);let p=0
 for(let i=Math.max(0,k+r-n);i<=Math.min(r,k);i++){
  const x=pdf(i);if(x<=z+1e-7)p+=Math.exp(x)
 }
 return Math.min(p,1)
}
function categoryTest(groups,levels){
 const a=groups.map(g=>levels.map(v=>g.filter(x=>x===v).length)),r=a.map(sum),c=levels.map((_,j)=>sum(a.map(y=>y[j]))),n=sum(r)
 if(c.length<2||r.includes(0)||c.includes(0))return null
 let stat=0,small=false
 for(let i=0;i<r.length;i++)for(let j=0;j<c.length;j++){
   const expected=r[i]*c[j]/n
   if(expected<5)small=true
   stat+=(a[i][j]-expected)**2/expected
 }
 if(small)return c.length===2&&r.length===2?{test:'Fisher',p:fisher(a)}:{test:t('稀疏，未检验','Sparse, omitted'),p:null}
 return {test:'Pearson χ²',p:1-jStat.chisquare.cdf(stat,(r.length-1)*(c.length-1))}
}
function rankTest(groups){
 if(groups.some(g=>g.length<2))return null
 const a=groups.flatMap((xs,k)=>xs.map(x=>[x,k])).sort((v,w)=>v[0]-w[0]),n=a.length
 let ties=0,z=groups.map(()=>0)
 for(let j=0;j<n;){
  let k=j+1;while(k<n&&a[k][0]===a[j][0])k++
  const m=k-j;ties+=m**3-m
  for(let i=j;i<k;i++)z[a[i][1]]+=(j+1+k)/2
  j=k
 }
 if(ties>=n**3-n)return null
 const H=(12*sum(z.map((v,i)=>sq(v)/groups[i].length))/(n*(n+1))-3*(n+1))/(1-ties/(n**3-n))
 return {test:'Kruskal–Wallis',p:1-jStat.chisquare.cdf(Math.max(0,H),groups.length-1)}
}
function meanTest(groups){
 if(groups.some(g=>g.length<2))return null
 const k=groups.length,a=groups.map(avg),w=groups.map(g=>g.length/var1(g))
 if(!w.every(valid))return null
 const W=sum(w),M=sum(a.map((x,j)=>x*w[j]))/W
 const correction=sum(w.map((v,j)=>sq(1-v/W)/(groups[j].length-1)))
 const F=sum(a.map((x,j)=>w[j]*sq(x-M)))/(k-1)/(1+2*(k-2)/(k*k-1)*correction)
 return {test:k===2?'Welch t':'Welch ANOVA',p:1-jStat.centralF.cdf(F,k-1,(k*k-1)/(3*correction))}
}
function summarize(a,weights,cat,denom,quantiles){
 const n=a.length,sw=sum(weights)
 if(!n||!sw)return {n,mu:null,v:null,wmu:null,wv:null,q:null,wq:null}
 const mu=cat?sum(a)/denom.n:avg(a)
 const wmu=sum(a.map((x,i)=>x*weights[i]))/(cat?denom.sw:sw)
 const den=sw-sum(weights.map(sq))/sw
 const v=cat?mu*(1-mu):var1(a,mu)
 const wv=cat?wmu*(1-wmu):den>0?sum(a.map((x,i)=>weights[i]*sq(x-wmu)))/den:null
 const vs=quantiles?a.slice().sort(order):null
 return {n,mu,v,wmu,wv,count:cat?sum(a):null,q:quantiles?[.25,.5,.75].map(q=>quant(vs,q)):null,wq:quantiles?[.25,.5,.75].map(q=>weightedQ(a,weights,q)):null}
}
function difference(groups,weighted=false){
 let max=null,pair='',raw=null,undefinedPairs=0
 const contrasts=[]
 for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
  const a=groups[i],b=groups[j]
  const deltas=a.series.map((x,k)=>{
   const y=b.series[k],key=weighted?'wmu':'mu'
   if(![x.v,y.v,x[key],y[key]].every(valid))return null
   const sd=Math.sqrt((x.v+y.v)/2),diff=x[key]-y[key]
   return sd>0?diff/sd:Math.abs(diff)<1e-14?0:null
  })
  if(!deltas.every(valid)){undefinedPairs++;continue}
  const v=avg(deltas.map(Math.abs)),label=a.label+' ↔ '+b.label
  contrasts.push({pair:label,value:v,signed:avg(deltas)})
  if(max===null||v>max){max=v;pair=label;raw=avg(deltas)}
 }
 return {max,pair,raw,undefinedPairs,contrasts}
}
function frame(d,o){
 const ids=d.rows.map((_,i)=>i),pick=k=>o.fields.find(f=>f.key===k)
 const w=!!o.weight,mi=o.mode==='mi',base=o.design==='cohort'
 const group=pick(o.group),test=!!(base&&o.tests&&group&&!w&&!mi),smd=!!(o.smd&&group&&o.design!=='rct')
 ok(!o.group||group&&group.role!=='id','检查分组变量。','Check your grouping variable.')
 ok(!w||o.weight!==o.group&&pick(o.weight)&&o.design!=='rct','权重列不可用于分组或随机试验基线表。','Check the weight field and study design.')
 ok(!mi||d.mi&&!d.mi.diagnostic&&d.mi.hash===d.hash&&d.mi.sets.length>1,'需要已经完成的多重插补。','Complete a multiple imputation run first.')
 const sets=mi?d.mi.sets:[d.rows]
 const eligible=o.filter?ids.filter(i=>!absent(d.rows[i][o.filter])&&String(d.rows[i][o.filter])===String(o.level)):ids
 const included=eligible.filter(i=>!group||!absent(d.rows[i][o.group]))
 ok(included.length,'没有可用的分组记录。','No eligible records with a known group.')
 if(o.id){
  const identity=included.map(i=>d.rows[i][o.id])
  ok(identity.every(x=>!absent(x))&&unique(identity.map(String)).length===identity.length,'存在空白或重复编号。请先在数据预处理中确定每人一条基线记录。','Missing or duplicate IDs. Select one baseline record per participant in preprocessing first.')
 }
 if(w)ok(included.every(i=>number(d.rows[i][o.weight])&&+d.rows[i][o.weight]>=0&&+d.rows[i][o.weight]<=1e15),'权重须完整、非负且有限。','Use complete, finite, nonnegative weights.')
 const weights=d.rows.map(x=>w?+x[o.weight]:1)
 const levels=group?sorted(included.map(i=>String(d.rows[i][o.group]))):[]
 ok(!group||levels.length>1&&levels.length<=16,'请选择含 2–16 个有效水平的分组变量，或生成总体表。','Choose a grouping variable with 2–16 observed levels or an overall table.')
 if(mi)for(const k of [o.id,o.group,o.filter,o.weight].filter(Boolean))ok(sets.every(s=>s.length===d.rows.length&&ids.every(i=>s[i][k]===d.rows[i][k])),k+' 在插补后发生变化。请用原始且固定的分组、筛选、编号和权重。','Use group, filter, ID and weight fields fixed across imputations. Changed field '+k)
 const list=levels.map(l=>({label:lbl(group,l),ix:included.filter(i=>String(d.rows[i][o.group])===l)}))
 if(!group||o.overall)list.unshift({label:t('总体','Overall'),ix:included,all:true})
 ok(unique(list.map(v=>v.label)).length===list.length,'分组标签重复，请修改。','Group labels must be unique.')
 for(const g of list){
  g.n=g.ix.length;g.sw=sum(g.ix.map(i=>weights[i]));g.ess=neff(g.ix.map(i=>weights[i]))
  ok(g.sw>0,'各组权重总和都要大于零。','Every group must have positive total weight.')
  ok(g.n>=o.mask,'分组人数过少，请合并小组或调整隐藏阈值。','Combine small groups or change the minimum cell size.')
 }
 return {list,sets,weights,group,w,mi,smd,test,included,excluded:eligible.length-included.length,filtered:ids.length-eligible.length}
}

function cell(g,cat,o,digits){
 const values=g.series,weighted=!!o.weight,mi=values.length>1
 const n=x=>str(x,digits),m=k=>meanOf(values.map(a=>a[k]))
 if(!values.length||!valid(m('mu')))return '—'
 if(cat){
  const denom=o.denominator==='all'?g.size:m('n')
  const count=str(m('count'),mi?1:0)
  return count+'/'+denom+' ('+pct(m(weighted?'wmu':'mu'),digits)+')'
 }
 if(g.style==='median'){
  const [lo,med,hi]=[0,1,2].map(j=>meanOf(values.map(v=>v[weighted?'wq':'q']?.[j])))
  return valid(med)?n(med)+' ['+n(lo)+', '+n(hi)+']':'—'
 }
 const v=m(weighted?'wv':'v')
 return n(m(weighted?'wmu':'mu'))+' ('+n(valid(v)?Math.sqrt(v):null)+')'
}
function noteText(d,o,context){
 const {mi,smd,w,test,group,sets,included,excluded,filtered}=context
 const out=[t('分析纳入 '+included.length+(o.id?' 人。':' 条记录，未核对个体唯一性。'),'Analysis includes '+included.length+(o.id?' unique identifiers.':' records. Individual uniqueness was not checked.'))]
 if(filtered)out.push(t('筛选排除 '+filtered+' 条。',filtered+' records excluded by filter.'))
 if(group)out.push(t('按 '+group.label+' 分组，排除分组缺失 '+excluded+' 条。','Grouped by '+group.label+'. '+excluded+' records excluded for missing group.'))
 out.push(t('连续变量以均值（标准差）或中位数 [第 25、第 75 百分位数] 表示。分类变量为 n/N（%）。','Continuous data are mean (SD) or median [25th, 75th percentile]. Categorical data are n/N (%).'))
 out.push(o.denominator==='all'?t('分类分母为组内总记录数，缺失单列。','Categorical percentages use the full group size. Missing values are shown separately.'):t('分类分母为该变量的非缺失记录数。缺失率按组内总数计算。','Categorical percentages use available cases per variable. Missingness uses the group total.'))
 if(smd)out.push(t('SMD 为两组均值差或各水平比例差除以两组未加权方差均值的平方根。显示绝对值，多组取可估计组对中的最大值。无有效分母的比较记为 —。','SMD divides the difference of means or level proportions by the square root of the average unweighted variance. Values are absolute maxima over estimable group pairs. A dash indicates no estimate.'))
 if(w)out.push(t('使用 '+o.weight+' 加权。组内 n、N 和缺失数为实际记录数，比例和连续统计量按权重计算。有效样本量为权重和的平方除以权重平方和。','Weighted by '+o.weight+'. Counts and missingness are unweighted. Percentages and continuous summaries are weighted. Effective n is squared sum of weights divided by sum of squared weights.'))
 if(o.design==='rct')out.push(t('按随机分组描述基线，依据 CONSORT 2025 省略显著性检验。','Baseline by randomised group. No significance testing, consistent with CONSORT 2025.'))
 if(test)out.push(t('双侧、未校正的探索性比较。均值用 Welch 检验，秩用校正并列秩的 Kruskal–Wallis 近似检验。分类用 Pearson χ²，期望数小于 5 的 2 × 2 表用 Fisher 精确检验，其他稀疏列联表不检验。','Unadjusted exploratory tests. Welch for means, asymptotic tie-corrected Kruskal–Wallis for ranks, Pearson χ² for categories. Fisher exact test for 2 × 2 with any expected count below 5. Other sparse tables omitted.'))
 if(mi)out.push(t('基于 '+sets.length+' 份插补数据逐份描述后取平均，组内人数不叠加。分类人数为平均计数，标准差为组内方差均值的平方根，各分位数与绝对 SMD 取均值。表内缺失行为原始缺失，另列剩余缺失。推断需另行合并。','Descriptive averages over '+sets.length+' imputations. N is not multiplied. Counts, quantiles and absolute SMDs are averaged. SD is the root mean within-dataset variance. Missing rows show original and remaining gaps. Pool inferential estimates separately.'))
 if(o.mask)out.push(t('若任一组中存在 1 至 '+(o.mask-1)+' 条的小单元格，则隐藏该变量。发布前仍须进行披露审查。','Entire variables with cells of size 1–'+(o.mask-1)+' are suppressed. Review disclosure risk before sharing.'))
 if(d.source==='heart4')out.push(t('原表中胆固醇和静息血压的零值按异常标记并排除在有效值外。','Zero cholesterol and resting blood pressure values were flagged and excluded.'))
 if(d.source==='heart4'||d.source==='multi3')out.push(sourceCredit(d))
 return out
}
export function describe(d,input){
 const o={...defaults(d,input?.fields),...input}
 o.fields=o.fields.map(f=>displayField(f,d.source,t))
 o.mask=+o.mask;o.digits=+o.digits
 ok([0,3,5,10].includes(o.mask)&&Number.isInteger(o.digits)&&o.digits>=0&&o.digits<=4,'请检查小样本阈值与小数位。','Check suppression and precision.')
 const context=frame(d,o),{list,sets,weights,group,w,mi,smd,test,included}=context
 const chosen=o.fields.filter(f=>f.selected&&![o.weight,o.group,o.id,o.filter].includes(f.key)&&f.role!=='id')
 ok(chosen.length,'至少选择一个非分组特征。','Select at least one characteristic other than the grouping field.')
 const heads=[t('基线特征','Characteristic'),...list.map(g=>g.label+' (N = '+g.n+')'),...smd?(w?[t('|SMD| 前','|SMD| pre'),t('|SMD| 后','|SMD| post')]:['|SMD|']):[],...test?['P',t('检验','Test')]:[]]
 const rows=[],diagnostics=[],balance=[],pooled=[],suppressed=[],problems=[]
 const row=(tag,label,values=[],extra=[])=>{const a=[label,...values,...extra];rows.push({tag,cells:heads.map((_,i)=>a[i]??'')})}
 if(w){row('info',t('权重和','Sum of weights'),list.map(g=>str(g.sw)));row('info',t('有效样本量','Effective n'),list.map(g=>str(g.ess)))}
 let section=''
 for(const f of chosen){
  const k=f.key,label=f.label+(f.unit?', '+f.unit:''),cat=f.style==='cat',digits=f.digits===''?o.digits:+f.digits
  const cast=v=>cat?String(v):+v
  const levels=cat?sorted(unique(sets.flatMap(set=>unique(included.map(i=>set[i][k]).filter(x=>!absent(x)).map(String))))):[null]
  ok(levels.length<=40,k+' 分类水平超过 40 个，请改用连续变量或在预处理中归并。','More than 40 levels in '+k+'. Use a continuous summary or recode first.')
  ok(cat||sets.every(set=>included.every(i=>absent(set[i][k])||number(set[i][k]))),k+' 含非数值，请改用分类或先核查数据。','Non-numeric value in '+k+'. Use a categorical summary or clean the data.')
  const packs=list.map(g=>{
   const a=sets.map(set=>{
    const ix=g.ix.filter(i=>!absent(set[i][k]))
    return {a:ix.map(i=>cast(set[i][k])),w:ix.map(i=>weights[i])}
   })
   const miss=g.ix.filter(i=>absent(d.rows[i][k])).length
   const protect=d.why?g.ix.filter(i=>d.why[i][k]&&d.why[i][k]!=='missing').length:null
   return {g,a,miss,protect}
  })
  const small=n=>n>0&&n<o.mask
  if(o.mask&&packs.some(({g,a,miss,protect})=>small(miss)||small(g.n-miss)||small(protect)||a.some(q=>small(q.a.length)||small(g.n-q.a.length)||cat&&levels.some(v=>small(q.a.filter(x=>x===v).length))))){
   suppressed.push(f.label);row('safe',label,[t('已隐藏','Suppressed')]);continue
  }
  if(f.section&&f.section!==section)row('section',f.section)
  section=f.section
  const raw=packs.filter(({g})=>!g.all).map(q=>q.a[0].a)
  const cmp=test?(cat?categoryTest(raw,levels):f.style==='median'?rankTest(raw):meanTest(raw)):null
  const testCols=test?[pText(cmp?.p),cmp?.test||'—']:[]
  if(cat)row('variable',label,list.map(()=>''),[...smd?w?['','']:['']:[],...testCols])
  for(const level of levels){
   const groups=packs.map(({g,a})=>({
    size:g.n,label:g.label,style:f.style,all:g.all,
    series:a.map(q=>summarize(cat?q.a.map(v=>+(v===level)):q.a,q.w,cat,o.denominator==='all'?{n:g.n,sw:g.sw}:{n:q.a.length,sw:sum(q.w)},f.style==='median'))
   }))
   const vals=groups.map(g=>cell(g,cat,o,digits)),extra=[],title=cat?lbl(f,level):label
   if(smd){
    const parts=groups.filter(g=>!g.all),before=difference(parts),after=w?difference(parts,true):null
    extra.push(str(before.max,3));if(w)extra.push(str(after.max,3))
    if(before.undefinedPairs||after?.undefinedPairs)problems.push(k+(cat?' · '+level:''))
    balance.push({key:k,label:cat?f.label+' · '+title:title,level,before:before.max,after:after?.max??null,contrast:before.pair,postContrast:after?.pair||'',pairs:before.contrasts,postPairs:after?.contrasts||[]})
   }
   if(mi&&!w)for(const g of groups){
    const n=g.series[0].n
    if(n<3||g.series.some(q=>q.n!==n)||cat&&o.denominator==='all')continue
    const z=pool(g.series.map(q=>q.mu),g.series.map(q=>q.v/(cat?n-1:n)),n-1)
    if(z)pooled.push({key:k,group:g.label,parameter:cat?'proportion':'mean',level:level??'',n,...z})
   }
   row(cat?'level':'value',title,vals,[...extra,...cat?[]:testCols])
  }
  const miss=packs.map(q=>q.miss),post=packs.map(q=>q.g.n-q.a[0].a.length)
  const missCounts=counts=>counts.map((v,i)=>v+' ('+pct(v/list[i].n,digits)+')')
  if(o.missing==='always'||miss.some(x=>x)){
   row('missing',mi?t('原始缺失','Originally missing'):t('缺失','Missing'),missCounts(miss))
   if(mi&&post.some(x=>x))row('missing',t('插补后仍缺失','Still missing'),missCounts(post))
  }
  packs.forEach((q,i)=>diagnostics.push({key:k,group:q.g.label,total:q.g.n,observed:q.g.n-q.miss,originalMissing:q.miss,protected:q.protect,remaining:post[i],test:cmp?.test||'',p:cmp?.p??null}))
 }
 const notes=noteText(d,o,context)
 if(problems.length)notes.push(t('部分组对缺乏有效观测或可用方差，请检查平衡明细。','Some pairs lack observations or usable variances. Review balance details.'))
 const typ={cohort:t('研究对象的基线特征','Baseline characteristics of the study population'),rct:t('按随机分组列出的基线特征','Baseline characteristics by randomised group'),matched:t('匹配队列的基线特征','Baseline characteristics of the matched cohort'),split:t('开发与验证队列的基线特征','Baseline characteristics of development and validation cohorts')}
 const title=(d.source==='multi3'?t('模拟数据 · ','Simulation · '):'')+(o.title||t('表 1　','Table 1. ')+typ[o.design])+(mi?t('（插补后）',' (after imputation)'):'')
 return {title,heads,rows,notes,diagnostics,balance,pooled,suppressed,problems,n:included.length,k:chosen.length,groups:list.map(({ix,...q})=>q),weighted:w,mi,tests:test,group:group?.label||'',source:d.source}
}
