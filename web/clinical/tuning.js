/* ResearchLab · selection on development records only. No evaluation set enters search(). */
(function(gl){
'use strict'
const avg=xs=>xs.reduce((u,v)=>u+v,0)/xs.length
const prec=x=>Number(x.toPrecision(4))
function candidates(q){
 const {strategy,trials}=q.tune,key=q.key,M=gl.ClinicalMethods
 const grid=strategy==='grid',rows=[],seen=new Set()
 let state=(q.seed+58123)>>>0
 const rand=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
 const powers=[-1,1,-2,2,-.5,.5,1.5,-1.5,-.25,.25]
 const add=p=>{const h=JSON.stringify(p);if(!seen.has(h)){rows.push(p);seen.add(h)}}
 if(M.Ckeys.includes(key)||key==='stack'){
   const k=key==='stack'?'metaC':'C'
   add({[k]:key==='stack'?1:q.C})
   for(let i=0;rows.length<trials&&i<40;i++) add({[k]:prec(10**(grid?powers[i%powers.length]:rand()*4-2))})
 }else if(['cart','forest','extra'].includes(key)){
    add({depth:key==='cart'?5:7,leaf:key==='cart'?5:3})
    const combinations=[[3,3],[6,7],[4,10],[8,2],[5,4],[8,8],[3,10],[7,2]]
    for(let i=0;rows.length<trials&&i<48;i++){
       const [depth,leaf]=grid?combinations[i%8]:[2+Math.floor(rand()*7),2+Math.floor(rand()*10)]
       add({depth,leaf})
    }
 }else if(key==='moe'){
    const c=gl.ResearchMoE.cfg(q)
    add({experts:c.experts,penalty:c.penalty,gatePenalty:c.gatePenalty})
    const pairs=[[2,.01,.01],[3,.003,.003],[4,.01,.003],[2,.001,.003],[3,.03,.01],[4,.003,.01],[5,.01,.01],[2,.03,.03]]
    for(let i=0;rows.length<trials&&i<40;i++){
      const [experts,penalty,gatePenalty]=grid?pairs[i%pairs.length]:[2+Math.floor(rand()*4),prec(10**(-3.6+rand()*2.6)),prec(10**(-3.6+rand()*2.6))]
      add({experts,penalty,gatePenalty})
    }
 }else if(key==='deep'){
    const net=q.network||{}
    add({rate:net.rate??.003,dropout:net.dropout??.15})
    const pairs=[[.001,0],[.006,.25],[.003,.35],[.01,.1],[.002,0],[.001,.2],[.005,.1],[.008,.2]]
    for(let i=0;rows.length<trials&&i<36;i++){
       const [rate,dropout]=grid?pairs[i%8]:[prec(10**(-3.4+rand()*1.5)),Number((rand()*.42).toFixed(2))]
       add({rate,dropout})
    }
 }else if(['lda','qda','gaussian'].includes(key)){
    const naive=key==='gaussian'
    add(naive?{smoothing:1e-9}:{shrink:key==='lda'?.1:.2})
    const lambda=[.02,.4,.08,.6,.15,.95,.03,.3]
    for(let i=0;rows.length<trials&&i<30;i++)add(naive?{smoothing:prec(10**(grid?[-6,-4,-7,-10,-3,-8,-5,-2][i%8]:-10+8*rand()))}:{shrink:grid?lambda[i%8]:prec(10**(-2+2*rand()))})
 }else throw Error('无惩罚 Logistic 没有可调惩罚参数，请关闭调参或选择其他模型。 Unpenalized logistic regression has no penalty to tune.')
 if(rows.length!==trials)throw Error('Invalid search space.')
 return rows
}
function apply(q,params){
 if(q.key==='moe')return {...q,mixture:{...q.mixture,...params}}
 return q.key==='deep'?{...q,network:{...q.network,...params}}:{...q,...params}
}
function search(ctx,q){
 const {train,y,g,prepare,optimize}=ctx,M=gl.ClinicalMethods,A=gl.ClinicalAdvanced,S=gl.ResearchScore
 const {strategy,metric,trials,folds}=q.tune
 if(!['random','grid'].includes(strategy)||!['auc','brier','ap'].includes(metric)||![3,5,8].includes(trials)||![3,4,5].includes(folds))throw Error('请核对调参方式、次数和折数。 Invalid search configuration.')
 const options=candidates(q),trace=[],records=[]
 const parts=A.folds(train,y,g,folds,q.seed+397)
 const covered=new Set()
 const datasets=parts.map(([a,b],i)=>{
   const first=new Set(a.map(j=>g?g[j]:j)),other=new Set(b.map(j=>g?g[j]:j))
   if([...other].some(k=>first.has(k))||b.some(j=>covered.has(j)))throw Error('Participant overlap in parameter search.')
   b.forEach(j=>covered.add(j))
   const d=prepare(a,b)
   records.push({fold:i+1,train:a.length,valid:b.length,units:first.size,validationUnits:other.size,events:b.reduce((sum,j)=>sum+y[j],0),overlap:0})
   return {a,b,d}
 })
 if(covered.size!==train.length||!train.every(j=>covered.has(j)))throw Error('Incomplete tuning split.')
 let best=null
 for(const [i,params] of options.entries()){
    const cfg=apply(q,params),scores=[]
    let failure=null
    for(const [f,{a,b,d}] of datasets.entries()){
       if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.postMessage({tuneProgress:[i+1,trials,f+1,folds]})
       try{
          const model=['deep','stack','moe'].includes(q.key)?A[q.key]({...ctx,train:a,outer:d,searchOnly:true},cfg).model:M.fit(d.A,d.labels,q.key,cfg,d.retained,optimize)
          const m=M.metrics(b.map((j,k)=>({p:S.predictEncoded(model,d.B[k]),y:y[j]})),q.cut)
          if(!Number.isFinite(m[metric]))throw Error('Undefined validation estimate.')
          scores.push(m[metric])
       }catch(e){failure=String(e.message).slice(0,250);break}
    }
    const mean=failure?null:avg(scores)
    const sd=failure?null:Math.sqrt(scores.reduce((s,v)=>s+(v-mean)**2,0)/(folds-1))
    const row={id:i+1,params,mean,sd,scores,failure}
    trace.push(row)
    if(!failure&&(!best||(metric==='brier'?mean<best.mean-1e-12:mean>best.mean+1e-12)))best=row
 }
 if(!best)throw Error('各候选配置均失败。 No successful configuration. '+trace[0].failure)
 return {version:1,algorithm:q.key,metric,strategy,trials,folds,seed:q.seed,development:train.length,grouped:!!g,records,trace,best:best.id,params:best.params,score:best.mean}
}
gl.ResearchTuning={search,candidates,apply}
})(typeof window==='undefined'?globalThis:window)

