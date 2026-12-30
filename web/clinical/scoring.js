/* Deterministic inference for a portable ResearchLab binary model. No external dependencies. */
(function(global){
 'use strict'
 const finite=Number.isFinite, isInt=Number.isSafeInteger
 const check=(ok)=>{if(!ok)throw Error('模型文件不完整或算法版本不受支持。 Invalid or unsupported model.')}
 const vector=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(finite)
 const str=x=>typeof x==='string'&&x.length<=512
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
 // Match expit used by the public model cards, including ties from saturated tail probabilities.
 const sigmoid=x=>1/(1+Math.exp(-x))
 function normal(x){
   if(x<-8.25)return 0
   if(x>8.25)return 1
   let s=x,v=x
   for(let i=3;i<=301;i+=2){v*=x*x/i;const t=s+v;if(t===s)break;s=t}
   return Math.max(0,Math.min(1,.5+s*Math.exp(-.5*x*x)/Math.sqrt(2*Math.PI)))
 }
 const inv=(z,link)=>link==='probit'?normal(z):link==='cloglog'?-Math.expm1(-Math.exp(Math.min(40,z))):sigmoid(z)
 function eta(p,link){
   if(link==='probit'){
     let lo=-9,hi=9
     for(let i=0;i<60;i++){const m=.5*(lo+hi);if(normal(m)<p)lo=m;else hi=m}
     return (lo+hi)/2
   }
   return link==='cloglog'?Math.log(-Math.log1p(-p)):Math.log(p)-Math.log1p(-p)
 }
 function validate(spec){
   check(spec?.schema==='researchlab.calculator.v1'&&str(spec.algorithm)&&str(spec.target)&&str(spec.positive)&&str(spec.negative)&&str(spec.method)&&str(spec.methodEN)&&spec.positive!==spec.negative)
   check(Array.isArray(spec.features)&&spec.features.length>0&&spec.features.length<=300&&finite(spec.threshold)&&spec.threshold>0&&spec.threshold<1)
   check(new Set(spec.features.map(f=>f.name)).size===spec.features.length)
   let columns=0
   for(const f of spec.features){
     check(str(f.name)&&f.name.trim()&&str(f.unit))
     if(f.type==='number'){
       check([f.lo,f.hi,f.fill,f.mean,f.scale].every(finite)&&f.scale>0&&f.hi>=f.lo&&f.fill>=f.lo-1e-10&&f.fill<=f.hi+1e-10)
       columns++
     }else{
       check(f.type==='category'&&Array.isArray(f.levels)&&f.levels.length>=1&&f.levels.length<=100&&f.levels.every(str)&&f.levels.includes(f.fill)&&new Set(f.levels).size===f.levels.length)
       columns+=f.levels.length
     }
   }
   const use=spec.keep
   check(columns<=5000&&Array.isArray(use)&&use.length>0&&use.length<=columns&&use.every(i=>isInt(i)&&i>=0&&i<columns)&&new Set(use).size===use.length)
   const m=spec.model,N=use.length
   const col=i=>isInt(i)&&i>=0&&i<N
   check(m&&typeof m==='object')
   if(m.type==='linear')check(['logit','probit','cloglog'].includes(m.link)&&vector(m.w,N)&&finite(m.b))
   else if(m.type==='forest'||m.type==='sum'){
     check(Array.isArray(m.trees)&&m.trees.length>0&&m.trees.length<=1000&&(m.type!=='sum'||finite(m.b)))
     for(const nodes of m.trees){
       check(Array.isArray(nodes)&&nodes.length>0&&nodes.length<=50000)
       nodes.forEach((row,i)=>{
         check(Array.isArray(row))
         if(row.length===1)check(finite(row[0])&&(m.type!=='forest'||(row[0]>=0&&row[0]<=1)))
         else check(row.length===4&&col(row[0])&&finite(row[1])&&row.slice(2).every(v=>isInt(v)&&v>i&&v<nodes.length))
       })
     }
   }else if(m.type==='symmetric'){
     check(finite(m.a)&&finite(m.b)&&Array.isArray(m.trees)&&m.trees.length>0&&m.trees.length<=1000)
     for(const [steps,leaves] of m.trees)check(Array.isArray(steps)&&steps.length<=14&&steps.every(pair=>pair.length===2&&col(pair[0])&&finite(pair[1]))&&vector(leaves,2**steps.length))
   }else if(m.type==='naive'){
     check(vector(m.prior,2)&&m.prior.every(a=>a>0)&&[0,1].every(i=>vector(m.var[i],N)&&m.var[i].every(a=>a>0)&&vector(m.mu[i],N)))
   }else if(m.type==='qda'){
     check(N<=300&&vector(m.c,2)&&[0,1].every(i=>vector(m.mu[i],N)&&m.P[i].length===N&&m.P[i].every(v=>vector(v,N))))
   }else if(m.type==='moe'){
     check(m.version===1&&Array.isArray(m.experts)&&m.experts.length>=2&&m.experts.length<=6&&Array.isArray(m.gate)&&m.gate.length===m.experts.length)
     for(const item of [...m.gate,...m.experts]){
       check(item&&vector(item.w,N)&&finite(item.b)&&Math.abs(item.b)<1e6&&item.w.every(x=>Math.abs(x)<1e6))
     }
   }else if(m.type==='stack'){
     check(Array.isArray(m.models)&&m.models.length>=2&&m.models.length<=6&&Array.isArray(m.keys)&&m.keys.length===m.models.length&&new Set(m.keys).size===m.keys.length&&m.keys.every(k=>['logistic','l1','elastic','mle','probit','cloglog','lda','qda','gaussian','cart','forest','extra'].includes(k))&&finite(m.b)&&vector(m.w,m.keys.length))
     m.models.forEach(sub=>{check(['linear','qda','naive','forest'].includes(sub?.type));validate({...spec,model:sub})})
   }else if(m.type==='deep'){
     check(['relu','tanh'].includes(m.activation)&&Array.isArray(m.layers)&&m.layers.length>=3&&m.layers.length<=5)
     let prev=N
     m.layers.forEach((l,i)=>{
       const h=l.b.length
       check(h>0&&h<=128&&(i<m.layers.length-1?h>=2:h===1)&&vector(l.b,h)&&Array.isArray(l.w)&&l.w.length===prev&&l.w.every(row=>vector(row,h)))
       prev=h
     })
   }else if(m.type==='mlp'){
     const h=m.a.length
     check(h>0&&h<=256&&vector(m.a,h)&&vector(m.v,h)&&finite(m.b)&&m.w.length===N&&m.w.every(r=>vector(r,h)))
   }else check(false)
   return spec
 }
 function encode(spec,inputs,strict=true){
   check(Array.isArray(inputs)&&inputs.length===spec.features.length)
   const all=[]
   spec.features.forEach((f,i)=>{
     let value=inputs[i]
     if(value==null||value==='')value=f.fill
     if(f.type==='number'){
       check(finite(+value))
       all.push((+value-f.mean)/f.scale)
     }else{
       if(strict)check(f.levels.includes(String(value)))
       f.levels.forEach(c=>all.push(c===String(value)?1:0))
     }
   })
   return spec.keep.map(i=>all[i])
 }
 function mixture(m,x){
    const logits=m.gate.map(a=>a.b+dot(x,a.w)),offset=Math.max(...logits)
    const numer=logits.map(z=>Math.exp(z-offset)),den=numer.reduce((a,b)=>a+b,0)
    const weights=numer.map(a=>a/den),experts=m.experts.map(a=>sigmoid(a.b+dot(x,a.w)))
    const parts=experts.map((p,j)=>p*weights[j])
    const prob=Math.max(0,Math.min(1,parts.reduce((a,b)=>a+b,0)))
    check(finite(prob)&&weights.every(finite)&&experts.every(finite))
    return {weights,experts,parts,prob}
 }
 function raw(m,x){
   if(m.type==='moe')return mixture(m,x).prob
   if(m.type==='linear')return inv(m.b+dot(x,m.w),m.link)
   if(m.type==='stack'){
     return sigmoid(m.b+m.models.reduce((sum,sub,j)=>sum+m.w[j]*raw(sub,x),0))
   }
   if(m.type==='deep'){
     let values=x
     for(let i=0;i<m.layers.length;i++){
       const layer=m.layers[i],next=layer.b.slice()
       for(let j=0;j<values.length;j++)for(let k=0;k<next.length;k++)next[k]+=values[j]*layer.w[j][k]
       if(i===m.layers.length-1)return sigmoid(next[0])
       values=next.map(z=>m.activation==='relu'?Math.max(z,0):Math.tanh(z))
     }
   }
   if(m.type==='mlp'){
     const h=m.a.map((s,j)=>Math.tanh(s+x.reduce((total,z,i)=>total+z*m.w[i][j],0)))
     return sigmoid(dot(h,m.v)+m.b)
   }
   if(m.type==='naive'||m.type==='qda'){
     const scores=[0,1].map(k=>{
       const a=x.map((v,j)=>v-m.mu[k][j])
       if(m.type==='naive')return Math.log(m.prior[k])-.5*a.reduce((s,z,j)=>s+Math.log(m.var[k][j])+z*z/m.var[k][j],0)
       return m.c[k]-.5*dot(a,m.P[k].map(r=>dot(r,a)))
     })
     return sigmoid(scores[1]-scores[0])
   }
   if(m.type==='symmetric'){
     let score=0
     for(const [pairs,leaves] of m.trees){
       let i=0
       pairs.forEach(([f,t],k)=>{if(Math.fround(x[f])>t)i|=1<<k})
       score+=leaves[i]
     }
     return sigmoid(m.a*score+m.b)
   }
   const input=m.f32?x.map(Math.fround):x
   let score=0
   for(const tr of m.trees){
     let node=tr[0]
     while(node.length>1){
       const v=input[node[0]],t=node[1]
       node=tr[(m.strict?v<t:v<=t)?node[2]:node[3]]
     }
     score+=node[0]
   }
   return m.type==='forest'?score/m.trees.length:sigmoid(score+m.b)
 }
 function predict(spec,values,strict=true){
   const answer=raw(spec.model,encode(spec,values,strict))
   check(finite(answer)&&answer>=0&&answer<=1)
   return answer
 }
 function ruler(spec){
   if(spec.model.type!=='linear')return null
   const m=spec.model,coefs=[]
   spec.keep.forEach((idx,j)=>coefs[idx]=m.w[j])
   let index=0,base=m.b,intercept=m.b
   const scales=spec.features.map((f,i)=>{
     let fn,slope=0,levels=null
     if(f.type==='number'){
       slope=(coefs[index++]||0)/f.scale
       fn=v=>slope*(Number(v)-f.mean)
       intercept-=slope*f.mean
     }else{
       levels=f.levels.map(()=>coefs[index++]||0)
       fn=v=>levels[f.levels.indexOf(String(v))]??0
     }
     const u=f.type==='number'?[fn(f.lo),fn(f.hi)]:levels
     const lo=Math.min(...u),hi=Math.max(...u)
     base+=lo
     return {i,lo,hi,delta:hi-lo,fn,slope,levels}
   })
   const width=Math.max(...scales.map(q=>q.delta))
   if(!finite(width)||width<1e-12)return null
   const factor=100/width
   scales.forEach(q=>{
     q.points=v=>(q.fn(v)-q.lo)*factor
     q.max=q.delta*factor
   })
   const max=scales.reduce((sum,x)=>sum+x.max,0)
   return {base,intercept,factor,scales,max,toRisk:t=>inv(base+t/factor,m.link),toTotal:p=>(eta(p,m.link)-base)*factor}
 }
 function compute(spec,input,showChanges=true){
   const values=input.map((x,i)=>x==null||x===''?spec.features[i].fill:x)
   const prob=predict(spec,values),rule=ruler(spec)
   if(!rule){
     const change=showChanges?spec.features.map((f,i)=>{
       if(String(values[i])===String(f.fill))return 0
       const z=values.slice();z[i]=f.fill
       return (prob-predict(spec,z))*100
     }):[]
     return {prob,change,rule:null,...(spec.model.type==='moe'?{mixture:mixture(spec.model,encode(spec,values))}:{})}
   }
   const points=rule.scales.map((q,i)=>q.points(values[i])),total=points.reduce((a,b)=>a+b,0)
   const viaPoints=rule.toRisk(total)
   if(!finite(total)||Math.abs(prob-viaPoints)>1e-8)throw Error('积分复算未通过。 Score reconstruction failed.')
   return {prob,total,points,rule,viaPoints}
 }
 global.ResearchScore={validate,encode,predict,compute,ruler,inv,eta,mixture,predictEncoded:raw}
})(typeof window==='undefined'?globalThis:window)

