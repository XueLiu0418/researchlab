import {t,h,n,sha} from './labkit.mjs?v=6c2d9b324fe704'
import {check,isnum,missing,roleKey,allKeys,makeCohort,requireReviewed} from './clinical-core.mjs?v=6c2d9b324fe704'
import {mean,sum,variance,numberInRange as limit} from './causal-data.mjs?v=6c2d9b324fe704'
import {runLongR} from './longitudinal-r.mjs?v=6c2d9b324fe704'

export const longMethods=()=>({
 clpm:[t('交叉滞后面板模型','Cross-lagged panels'),'CLPM · RI-CLPM',t('比较两个过程的双向滞后关联，拆分个体间差异和个体内波动。','Check reciprocal lags and separate between-person differences from within-person changes.')],
 trajectory:[t('组基轨迹与潜类混合模型','Group trajectories and mixtures'),'GBTM · LCGA · LCMM',t('比较类别数、曲线形状与个体随机截距，并核对归类不确定性。','Compare class counts, curve shapes and random intercepts. Review uncertainty in membership.')],
 growth:[t('潜在增长曲线','Latent growth curves'),'LGCM · lavaan',t('估计起点、变化率与个体差异，比较线性和二次增长。','Estimate initial levels and change. Contrast linear and quadratic growth.')],
 kmeans:[t('K-Means 聚类','K-means clustering'),'K-MEANS · STABILITY',t('按纵向变化或普通特征分组，检查几何结构和重抽样稳定性。','Group longitudinal profiles or ordinary features and inspect resampling stability.')]
})
export const labelsLong=()=>({clpm:'CLPM / RI-CLPM',growth:t('潜在增长','Growth'),trajectory:t('轨迹与潜类','Trajectories'),kmeans:'K-Means'})
export const clinicalDemos=()=>({
 panel:{file:'panel-study.csv',label:t('五次随访 · 模拟长表','Five waves · simulated long data'),note:t('480 人，5 次测量。stress 与 sleep 包含相关的稳定个体差异。index_score 由三条均值轨迹、个体随机截距和误差生成。','480 simulated participants over five waves. stress and sleep have correlated stable differences. index_score has three mean curves, random intercepts and noise.')},
 wide:{file:'panel-wide.csv',label:t('五次随访 · 模拟宽表','Five waves · simulated wide data'),note:t('与模拟长表为同一批参与者，每人一行，变量以期次编号结尾。','Same simulated cohort with wave suffixes and one row per subject.')},
 paquid:{file:'paquid.csv',label:t('PAQUID · 老年随访','PAQUID · Ageing cohort'),note:t('lcmm 公开样本，共 500 人、2,250 条随访记录。时间为距入组的实际年数，访视不等距。MMSE 有界，连续高斯模型仅作方法演示，需关注量表上限和选择性失访。','Public lcmm sample of 500 participants and 2,250 irregular visits. Years since study entry. Gaussian analysis of bounded MMSE is illustrative. Consider ceiling effects and informative dropout.')}
})
export async function loadPanelExample(key){
 const q=clinicalDemos()[key],resp=await fetch(new URL('./samples/'+q.file,import.meta.url))
 check(resp.ok,'示例下载失败。','Example unavailable.')
 const v=await makeCohort(await resp.text(),q.file,key)
 v.ack=true
 v.fields.forEach(f=>{if(['visit','years'].includes(f.key))f.role='time'})
 return v
}
export function initLong(key,c){
 const fields=c.fields.map(f=>f.key),has=k=>fields.includes(k)
 const demo=['panel','wide'].includes(c.source),paquid=c.source==='paquid',wide=c.source==='wide'
 const id=roleKey(c,'id')||fields.find(x=>/^(id|subject|case|pid|编号)$/i.test(x))||''
 const time=roleKey(c,'time')||fields.find(x=>/^(year|years|month|wave|day|time|period|visit|时间|期次|访视)$/i.test(x))||''
 const num=c.fields.filter(f=>f.numeric&&![id,time].includes(f.key)).map(f=>f.key)
 const baseline=c.fields.filter(f=>f.role==='x'&&f.numeric&&!f.categorical&&![id,time].includes(f.key)).map(f=>f.key)
 const x=key==='trajectory'||key==='kmeans'?'index_score':'stress'
 const series=k=>fields.filter(x=>x.startsWith(k+'_'))
 const X=demo?series(x):num.slice(0,key==='clpm'?Math.floor(num.length/2):Math.min(8,num.length))
 const Y=demo?series('sleep'):num.slice(X.length,X.length*2)
 const layout=wide?'wide':key==='kmeans'&&!time?'features':time?'long':'wide'
 return {id,time,layout,x:paquid?'MMSE':has(x)?x:num[0]||'',y:has('sleep')?'sleep':num[1]||'',xs:X,ys:Y,times:X.map((x,i)=>i).join(','),features:(baseline.length>=2?baseline:num).slice(0,12),xLabel:wide?x:'',yLabel:wide?'sleep':'',
   kind:key==='clpm'?'compare':key==='growth'?'growth':key==='trajectory'?'mixed':'kmeans',
   stationary:true,testInvariance:false,semEstimator:'MLR',semMissing:'fiml',equalResidual:false,degree:key==='growth'?1:2,growthCompare:false,
   hetero:true,orders:false,maxK:key==='kmeans'?5:4,starts:key==='kmeans'?10:4,iter:220,seed:1907,resamples:20,scale:layout==='features'?'wave':'raw',minObs:2,flexK:3,
   compare:demo&&key==='trajectory',compareK:demo&&key==='trajectory',kMissing:'complete',irregularOK:false,question:c.question||'',units:paquid?t('年','years'):t('期次','wave'),rationale:'',purpose:'explore',kReason:'',ack:c.ack}
}
export function longitudinalDesign(key,c,o){
 requireReviewed(c)
 const isK=key==='kmeans',isTraj=key==='trajectory',biv=key==='clpm',features=isK&&o.layout==='features',wide=o.layout==='wide'||features
 const vals=c.rows,used=c.fields.map(f=>f.key)
 const valid=k=>!!k&&used.includes(k),numeric=k=>c.fields.some(f=>f.key===k&&f.numeric)
 const dic=new Map(),ts=new Set()
 let rows=0,excluded=0
 const get=v=>{if(missing(v))return null;check(isnum(v)&&Math.abs(+v)<1e8,'发现无效或过大数值。','Invalid or extreme numeric value.');return +v}
 function add(id,time,x,y=null){
    check(!missing(id),'个体编号缺失。','Subject IDs must be complete.')
    if(!dic.has(id))dic.set(id,new Map())
    const cur=dic.get(id)
    check(!cur.has(time),'同一个体存在重复期次。请核对原记录，不能默认取平均。','Duplicate subject and time. Resolve conflicting entries before analysis.')
    cur.set(time,[x,y]);ts.add(time);rows++
 }
 let labels,xLabel=o.x,yLabel=o.y
 if(wide){
    const X=features?o.features:o.xs,Y=biv?o.ys:[]
    const T=features?X.map((_,i)=>i):o.times.replaceAll('，',',').split(/[\s,;]+/).filter(Boolean).map(Number)
    labels=features?[...X]:T.map(String)
    check(X.length>=(isK?2:3)&&T.length===X.length&&(!biv||Y.length===T.length),'请按测量顺序选择 X 和 Y 列，列数须与时间点一致。','Select ordered columns with one column per wave and process.')
    check(T.every((v,i)=>Number.isFinite(v)&&Math.abs(v)<1.e5&&(!i||v>T[i-1])),'时间点需要严格递增且为数值。','Enter strictly increasing numeric times.')
    check([...X,...Y].every(k=>k!==o.id&&numeric(k))&&new Set([...X,...Y]).size===X.length+Y.length,'宽表各列需为互不重复的数值字段，不包含 ID。','Wide columns must be distinct numeric fields excluding the ID.')
    xLabel=features?t('多特征','Features'):o.xLabel||'X';yLabel=o.yLabel||'Y'
    check(valid(o.id)||!o.id,'未找到编号列。','Unknown ID field.')
    for(const [i,row] of vals.entries()){
       const id=o.id?row[o.id]:String(i+1)
       T.forEach((v,j)=>add(id,v,get(row[X[j]]),biv?get(row[Y[j]]):null))
    }
 }else{
   const list=[o.id,o.time,o.x,...(biv?[o.y]:[])]
   check(list.every(valid)&&new Set(list).size===list.length&&list.slice(1).every(numeric),'请为个体、数值时间和测量值分别选择不同的字段。','Choose distinct ID, numeric time and measurement fields.')
   for(const row of vals){
       const a=get(row[o.time])
       check(a!==null,'时间字段存在缺失。','Missing follow-up times must be resolved.')
       add(row[o.id],a,get(row[o.x]),biv?get(row[o.y]):null)
   }
 }
 const times=[...ts].sort((a,b)=>a-b)
 const regular=times.length<3||times.every((v,i)=>!i||Math.abs(v-times[i-1]-(times[1]-times[0]))<1e-6)
 check(times.length>=(isK?2:3),'测量期次不足。','Too few measurement occasions.')
 if(!isTraj)check(times.length<=(isK?160:10),isK?'聚类输入列数过多。访视时间不等时可改用轨迹模型。':'面板模型支持 3–10 个公共期次。若随访时间因人而异，请使用轨迹混合模型。',isK?'Too many columns. Try a trajectory model for irregular follow-up.':'Panel models need 3–10 common waves. Use a trajectory mixture for irregular visits.')
 if(biv&&!regular&&!o.irregularOK)throw Error(t('访视时距不等。请核对后显式允许不等间隔，并使用各期自由路径。','Unequal lags. Confirm timing and allow interval-specific paths before fitting.'))
 if(biv&&!regular)check(!o.stationary&&!o.testInvariance,'不等间隔时请取消跨期等值与约束比较。','Disable equal lag constraints and their comparison for unequal intervals.')
 const ids=[],curves=[],pair=[],records=[],timeline=[],arr=[]
 let imputed=0,missingX=0,missingY=0,partial=0
 const minObs=isTraj?limit(o.minObs,2,10,true):1
 for(const [id,a] of dic){
   const v=[...a].sort((l,r)=>l[0]-r[0])
   const first=v.filter(([,x])=>x[0]!=null).map(([time,r])=>[time,r[0]])
   let xs=[],ys=[]
   if(!isTraj){
     xs=times.map(k=>a.get(k)?.[0]??null);ys=biv?times.map(k=>a.get(k)?.[1]??null):[]
     missingX+=xs.filter(v=>v===null).length;missingY+=ys.filter(v=>v===null).length
     if(xs.includes(null)||ys.includes(null))partial++
     if(isK&&xs.includes(null)&&o.kMissing==='interpolate'&&!features&&xs[0]!=null&&xs.at(-1)!=null&&first.length>=3){
       xs=xs.map((x,j)=>{
         if(x!==null)return x
         const k=first.findIndex(a=>a[0]>times[j]),[a,l]=first[k-1],[b,u]=first[k]
         imputed++;return l+(u-l)*(times[j]-a)/(b-a)
       })
     }
     if((isK||o.semMissing==='listwise')&&(xs.includes(null)||ys.includes(null))||[...xs,...ys].every(v=>v===null)){excluded++;continue}
     arr.push([...xs,...ys]);pair.push(ys);curves.push(xs)
   }else{
     missingX+=v.length-first.length
     if(first.length<v.length)partial++
     if(first.length<minObs){excluded++;continue}
     for(const [time,x] of first)records.push([ids.length,time,x])
   }
   ids.push(id);timeline.push(first)
 }
 check(ids.length>=(isK?10:isTraj?15:60),'筛选后有效人数不足。聚类至少 10 人，轨迹至少 15 人，面板模型至少 60 人。','Too few usable subjects. Clustering requires 10, trajectories 15, panel models 60.')
 if(isTraj)check(new Set(records.map(v=>v[1])).size>=+o.degree+1,'观测时点不足以估计所选曲线阶数。','Insufficient observed times for the chosen order.')
 const profile=[]
 if(!isTraj){
    for(const [j,k] of times.entries()){
       const x=curves.map(v=>v[j]).filter(v=>v!=null),y=pair.map(v=>v[j]).filter(v=>v!=null)
       if(!isK)check(x.length>=15&&variance(x)>1e-10&&(!biv||y.length>=15&&variance(y)>1e-10),'某一期观测过少或为常数。','A wave is sparse or has no variation.')
       profile.push({time:k,label:labels?.[j]||String(k),nx:x.length,mx:mean(x),sdx:Math.sqrt(variance(x)),ny:y.length,my:y.length?mean(y):null,sdy:y.length>1?Math.sqrt(variance(y)):null})
    }
 }else{
    const actualTimes=records.map(v=>v[1])
    const a=Math.min(...actualTimes),b=Math.max(...actualTimes),bins=times.length>20?10:times.length
    for(let i=0;i<bins;i++){
      const lo=times.length>20?a+(b-a)*i/bins:times[i],hi=times.length>20?a+(b-a)*(i+1)/bins:lo
      const rec=records.filter(v=>times.length<=20?v[1]===lo:v[1]>=lo&&(i===bins-1||v[1]<hi))
      if(!rec.length)continue
      const observed=rec.map(v=>v[2])
      profile.push({time:mean(rec.map(v=>v[1])),label:lo===hi?String(lo):n(lo,1)+'–'+n(hi,1),nx:observed.length,people:new Set(rec.map(v=>v[0])).size,mx:mean(observed),sdx:observed.length>1?Math.sqrt(variance(observed)):null})
    }
 }
 const headers=times.map((_,i)=>'x'+(i+1)).concat(biv?times.map((_,i)=>'y'+(i+1)):[])
 const input=isTraj?['id,time,y',...records.map(([i,t,y])=>[i+1,t,y].join(','))].join('\n'):[headers.join(','),...arr.map(v=>v.join(','))].join('\n')
 return {ids,times,regular,profile,curves,pair,timeline,records,input,rows,n:ids.length,rawN:dic.size,excluded,partial,missingX,missingY,imputed,xLabel,yLabel,features,labels:labels||times.map(String),biv,source:c.source}
}
export function jobFor(key,d,o){
 const seed=limit(o.seed,1,2147400000,true),starts=limit(o.starts,1,key==='kmeans'?30:15,true)
 if(key==='kmeans')return {kind:'kmeans',matrix:d.curves,scale:o.scale,maxK:limit(o.maxK,2,10,true),starts,resamples:limit(o.resamples,0,100,true),seed}
 return {kind:'mixture',records:d.records,family:o.kind,hetero:o.hetero,orders:o.orders,degree:limit(o.degree,1,3,true),maxK:limit(o.maxK,1,6,true),starts,iter:limit(o.iter,40,1000,true),seed}
}
export async function fitLong(key,d,o,ctx,runner){
 if(key==='clpm'||key==='growth'){
   const list=key==='growth'?(o.growthCompare?[1,2]:[+o.degree]):(o.kind==='compare'?['clpm','ri']:[o.kind])
   const results=[]
   for(const model of list){
     for(const stationary of (o.testInvariance&&key==='clpm'?[true,false]:[o.stationary])){
        const cfg={...o,kind:key==='growth'?'growth':model,degree:key==='growth'?model:+o.degree,stationary}
        const a=await runLongR(d,cfg,runner)
        results.push({...a,kind:cfg.kind,degree:cfg.degree,stationary,name:key==='growth'?t('阶数 ','Order ')+model:(model==='ri'?'RI-CLPM':'CLPM')+' · '+(stationary?t('等值','Equal'):t('自由','Free'))})
     }
   }
   return {sem:results}
 }
 if(o.kind==='flex'){
   const r=await runLongR(d,o,runner)
   const post=r.posterior.map(row=>Object.values(row).slice(1)),k=r.flexfit.k
   const b=r.coefficients.slice(0,+o.degree+1).map(r=>Object.values(r).slice(1))
   check(post.length===d.n&&post.every(x=>x.length===k&&Math.abs(sum(x)-1)<.001),'flexmix 后验概率未按个体对齐。','flexmix posterior is not aligned to subjects.')
   const grid=d.times.length<=28?d.times:Array.from({length:41},(_,i)=>d.times[0]+i*(d.times.at(-1)-d.times[0])/40)
   const prediction=Array.from({length:k},(_,j)=>grid.map(z=>b.reduce((v,arr,l)=>v+arr[j]*((z-grid[0])/(grid.at(-1)-grid[0]))**l,0)))
   const labels=post.map(v=>v.indexOf(Math.max(...v))),e=-sum(post.map(v=>sum(v.map(x=>x>0?x*Math.log(x):0))))
   const groups=prediction.map((_,j)=>{
     const z=post.filter((v,i)=>labels[i]===j),prior=mean(post.map(r=>r[j])),appa=z.length?mean(z.map(v=>v[j])):null
     return {size:z.length,proportion:z.length/d.n,prior,appa,occ:appa&&appa<1&&prior<1?appa/(1-appa)*(1-prior)/prior:null}
   })
   const model={key:'flex',k,degree:+o.degree,df:r.flexfit.df,loglik:r.flexfit.loglik,bic:r.flexfit.bic_subject,aic:2*(r.flexfit.df-r.flexfit.loglik),icl:r.flexfit.bic_subject+2*e,entropy:k>1?1-e/(d.n*Math.log(k)):null,labels,groups,posterior:post,grid,prediction,converged:!!r.flexfit.converged,codes:r.flexfit.converged?[]:['unconverged'],min_n:Math.min(...groups.map(g=>g.size)),uncertain:post.filter(v=>Math.max(...v)<.7).length}
   return {flex:r,sets:[{kind:'mixture',source:'flex',models:[model],preferred:'flex',n:d.n}]}
 }
 const job=jobFor(key,d,o)
 const a=await ctx.api('longitudinal/fit',job)
 const sets=[a],jobs=[job]
 if(key==='trajectory'&&o.compare&&['mixed','gaussian'].includes(o.kind)){
    const next={...job,family:o.kind==='mixed'?'gaussian':'mixed'}
    sets.push(await ctx.api('longitudinal/fit',next));jobs.push(next)
 }
 if(key==='trajectory'&&o.compareK&&['mixed','gaussian'].includes(o.kind)){
   check(d.times.length<=160&&d.timeline.every(v=>v.length===d.times.length),'与 K-Means 同样本对照需要每人有全部公共时点。请取消同样本对照或复核缺失。','A matched K-means comparison requires a complete shared grid. Disable this comparison or review missing data.')
   const next={kind:'kmeans',matrix:d.timeline.map(a=>a.map(v=>v[1])),maxK:Math.max(2,+o.maxK),starts:Math.max(5,+o.starts),scale:'raw',resamples:12,seed:+o.seed}
   sets.push(await ctx.api('longitudinal/fit',next));jobs.push(next)
 }
 return {sets,jobs}
}
