/* Dense mixture of Bernoulli experts for the portable binary prediction studio.
   Gate features are available at prediction time. Observed outcomes enter the
   log likelihood during training, never the gate during inference. */
(function(gl){
'use strict'
const S=gl.ResearchScore
const assert=(ok,why)=>{if(!ok)throw Error(why)}
const sum=a=>a.reduce((x,y)=>x+y,0)
const mean=a=>sum(a)/a.length
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const dot=(u,v)=>{let a=0;for(let i=0;i<u.length;i++)a+=u[i]*v[i];return a}
const rng=seed=>{let a=(seed|0)||19;return ()=>{a^=a<<13;a^=a>>>17;a^=a<<5;return (a>>>0)/4294967296}}
function cfg(q){
 const settings={experts:3,penalty:.003,gatePenalty:.003,starts:3,maxIter:160,gateFields:[],...q.mixture}
 const {experts:k,penalty:p,gatePenalty:gp,starts,maxIter,gateFields}=settings
 assert(Number.isInteger(k)&&k>=2&&k<=6,'请选择 2–6 位专家。 Choose 2–6 experts.')
 assert([p,gp].every(a=>Number.isFinite(a)&&a>=.0001&&a<=1),'正则系数限 0.0001 至 1。 Penalties must be between 0.0001 and 1.')
 assert(Number.isInteger(starts)&&starts>=1&&starts<=5&&Number.isInteger(maxIter)&&maxIter>=20&&maxIter<=600,'请选择 1–5 次初始拟合和 20–600 次迭代。 Use 1–5 starts and 20–600 iterations.')
 assert(Array.isArray(gateFields)&&new Set(gateFields).size===gateFields.length&&gateFields.every(name=>typeof name==='string'&&name.length<=512),'门控字段无效。 Invalid gate fields.')
 return settings
}
function gateDesign(d,fields){
 const present=new Set(d.retained.map(f=>f.name))
 assert(fields.every(s=>present.has(s)),'指定门控字段未进入开发模型。请核对预测变量，关闭自动筛选或选用全部入模字段。 A gate field is missing after selection. Keep it as a predictor, disable screening or use all fitted predictors.')
 const mask=[]
 for(const f of d.retained){
    const n=f.type==='category'?f.levels.length:1
    for(let i=0;i<n;i++)mask.push(!fields.length||fields.includes(f.name)?1:0)
 }
 assert(mask.length===d.A[0].length&&mask.includes(1),'缺少可用于门控的字段。 No gate inputs.')
 return mask
}
// Parameter blocks for k experts: intercept followed by coefficients, gate
// blocks first, expert blocks second. Train by minimising mixture log loss,
// not the cross-entropy of independent pre-labelled expert assignments.
function objective(X,Y,k,mask,lambda,gamma){
 const p=mask.length,w=p+1,m=2*k*w,n=X.length,gate=new Float64Array(k),signed=new Float64Array(k),likelihood=new Float64Array(k)
 assert(X.length===Y.length&&X.length>=2&&X.every(a=>a.length===p)&&Y.every(y=>y===0||y===1),'训练矩阵错误。 Invalid training design.')
 return theta=>{
   const grad=new Float64Array(m)
   let loss=0
   for(let i=0;i<n;i++){
     const x=X[i],sign=Y[i]===1?1:-1
     let gmax=-Infinity,amax=-Infinity
     for(let h=0;h<k;h++){
       const a=h*w,b=a+k*w
       let z=theta[a],u=theta[b]
       for(let j=0;j<p;j++){
         z+=theta[a+j+1]*mask[j]*x[j];u+=theta[b+j+1]*x[j]
       }
       const s=sign*u
       signed[h]=s;gate[h]=z
       const logp=s>=0?-Math.log1p(Math.exp(-s)):s-Math.log1p(Math.exp(s))
       likelihood[h]=z+logp
       if(z>gmax)gmax=z
       if(likelihood[h]>amax)amax=likelihood[h]
     }
     let den=0,joint=0
     for(let h=0;h<k;h++){
       den+=(gate[h]=Math.exp(gate[h]-gmax))
       joint+=(likelihood[h]=Math.exp(likelihood[h]-amax))
     }
     loss+=(gmax-amax)+Math.log(den)-Math.log(joint)
     for(let h=0;h<k;h++){
       const resp=likelihood[h]/joint
       const dg=gate[h]/den-resp,du=-sign*resp/(1+Math.exp(signed[h]))
       const a=h*w,b=a+k*w
       grad[a]+=dg;grad[b]+=du
       for(let j=0;j<p;j++){
         grad[a+j+1]+=dg*mask[j]*x[j];grad[b+j+1]+=du*x[j]
       }
     }
   }
   loss/=n
   let reg=0
   for(let a=0;a<m;a++){
     // Softmax intercepts have a redundant translation. Their small ridge
     // fixes it. Also weakly shrink expert intercepts to avoid infinite offsets.
     const l=(a<k*w?gamma:lambda)*(a%w===0?.1:1)
     grad[a]=grad[a]/n+l*theta[a];reg+=.5*l*theta[a]*theta[a]
   }
   return {value:loss+reg,loss,grad}
 }
}
// Deterministic limited-memory BFGS with descent checks and Armijo backtracking.
function minimize(fn,init,limit){
 let x=init.slice(),state=fn(x),ok=false,stop='limit'
 const m=init.length,mem=[],trace=[[0,state.value,state.loss]]
 let steps=0
 for(let step=1;step<=limit;step++){
   const g=state.grad,gradient=Math.sqrt(dot(g,g))
   if(gradient<2e-6){ok=true;stop='gradient';break}
   const h=g.slice(),weights=[]
   for(let i=mem.length-1;i>=0;--i){
     const {s,y,rho}=mem[i],z=rho*dot(s,h);weights[i]=z
     for(let j=0;j<m;j++)h[j]-=z*y[j]
   }
   const scale=mem.length?mem[mem.length-1].scale:1
   for(let j=0;j<m;j++)h[j]*=scale
   for(let i=0;i<mem.length;i++){
     const {s,y,rho}=mem[i],u=weights[i]-rho*dot(y,h)
     for(let j=0;j<m;j++)h[j]+=s[j]*u
   }
   let slope=dot(h,g)
   if(!(slope>0)){mem.length=0;h.set(g);slope=dot(g,g)}
   let eta=1,next
   const point=new Float64Array(m)
   for(let j=0;j<25;j++){
     for(let u=0;u<m;u++)point[u]=x[u]-eta*h[u]
     next=fn(point)
     if(Number.isFinite(next.value)&&next.value<=state.value-1e-4*eta*slope)break
     eta*=.5;next=null
   }
   if(!next){stop='line_search';break}
   const s=new Float64Array(m),y=new Float64Array(m)
   for(let j=0;j<m;j++){s[j]=point[j]-x[j];y[j]=next.grad[j]-g[j]}
   const sy=dot(s,y),yy=dot(y,y)
   if(sy>1e-14&&yy>0){
     mem.push({s,y,rho:1/sy,scale:Math.min(1e4,sy/yy)})
     if(mem.length>9)mem.shift()
   }
   const delta=Math.abs(state.value-next.value)
   state=next;x=point;steps=step
   trace.push([step,next.value,next.loss])
   if(delta<1e-11&&Math.sqrt(dot(next.grad,next.grad))<1e-5){ok=true;stop='value';break}
 }
 const gradient=Math.sqrt(dot(state.grad,state.grad))
 if(gradient<2e-6){ok=true;stop='gradient'}
 return {theta:x,objective:state.value,loss:state.loss,gradient,steps,ok,stop,trace}
}
function initialise(X,Y,settings,mask,seed){
 const k=settings.experts,p=mask.length,n=p+1,r=rng(seed)
 const theta=new Float64Array(2*k*n)
 const mu=(sum(Y)+.5)/(Y.length+1)
 for(let h=0;h<k;h++){
    const a=h*n,b=(h+k)*n
    theta[a]=.2*(r()-.5);theta[b]=Math.log(mu/(1-mu))+.8*(r()-.5)
    for(let j=0;j<p;j++){
       theta[a+j+1]=mask[j]*(r()-.5)*2/Math.sqrt(sum(mask))
       theta[b+j+1]=(r()-.5)*1.4/Math.sqrt(p)
    }
 }
 return theta
}
function parameters(theta,k,p){
 const line=a=>({b:theta[a*(p+1)],w:Array.from(theta.subarray(a*(p+1)+1,(a+1)*(p+1)))})
 return {type:'moe',version:1,gate:seq(k,line),experts:seq(k,j=>line(j+k))}
}
function summary(model,X){
 const k=model.gate.length,rows=[],w=seq(k,()=>0),w2=seq(k,()=>0),dominant=seq(k,()=>0),contribution=seq(k,()=>0)
 let entropy=0,identity=0,peak=0
 for(const x of X){
    const item=S.mixture(model,x),weight=item.weights,highest=Math.max(...weight)
    peak+=highest
    const winner=weight.indexOf(highest)
    dominant[winner]++
    for(let j=0;j<k;j++){
       w[j]+=weight[j];w2[j]+=weight[j]**2;contribution[j]+=item.parts[j]
       if(weight[j]>0)entropy-=weight[j]*Math.log(weight[j])
    }
    identity=Math.max(identity,Math.abs(sum(weight)-1),Math.abs(item.prob-sum(item.parts)))
    rows.push({p:item.prob,w:weight,prob:item.experts,parts:item.parts,winner:winner+1})
 }
 const n=X.length
 const experts=seq(k,j=>{
   const column=rows.map(x=>x.w[j]).sort((x,y)=>x-y)
   return {mean:w[j]/n,sd:Math.sqrt(Math.max(0,w2[j]/n-(w[j]/n)**2)),mass:w[j],wins:dominant[j],share:dominant[j]/n,contribution:contribution[j]/n,
           q10:column[Math.floor((n-1)*.1)],q90:column[Math.ceil((n-1)*.9)]}
 })
 const ordered=rows.slice().sort((a,b)=>a.p-b.p)
 const nbin=Math.min(32,n)
 const bands=seq(nbin,i=>{
  const block=ordered.slice(Math.floor(i*n/nbin),Math.floor((i+1)*n/nbin))
  return {n:block.length,lo:block[0].p,hi:block[block.length-1].p,p:mean(block.map(x=>x.p)),w:seq(k,j=>mean(block.map(x=>x.w[j])))}
 })
 return {n,k,experts,bands,rows,identity,top:peak/n,effective:Math.exp(entropy/n),entropy:entropy/n/Math.log(k)}
}
function moe(ctx,q){
 const {outer:d}=ctx,c=cfg(q),k=c.experts,p=d.A[0].length
 const mask=gateDesign(d,c.gateFields)
 const events=sum(d.labels)
 assert(Math.min(events,d.A.length-events)>=2*k,'每类至少需要每位专家两条开发记录，请减少专家数。 Need at least two development records per class per expert. Reduce expert count.')
 const obj=objective(d.A,d.labels,k,mask,c.penalty,c.gatePenalty)
 let winner=null
 const trials=[]
 for(let b=0;b<c.starts;b++){
   const seed=(q.seed+Math.imul(1009,b+1)+17317)>>>0
   const init=initialise(d.A,d.labels,c,mask,seed)
   const res=minimize(obj,init,c.maxIter)
   const score=res.objective
   trials.push({start:b+1,seed,objective:score,logloss:res.loss,gradient:res.gradient,iterations:res.steps,converged:res.ok,stop:res.stop})
   if(Number.isFinite(score)&&(!winner||res.ok&&!winner.ok||res.ok===winner.ok&&score<winner.objective-1e-12))winner={...res,start:b+1}
 }
 assert(winner&&winner.ok,'混合专家模型未收敛。请提高迭代上限、增大正则强度或减少专家数。 MoE did not converge. Increase iteration limit or penalty, or reduce experts.')
 const model=parameters(winner.theta,k,p)
 const audit={type:'moe',config:c,starts:trials,winner:winner.start,loss:winner.loss,objective:winner.objective,gradient:winner.gradient,
  history:winner.trace,gateColumns:sum(mask),expertColumns:p,features:d.retained.map(f=>f.name),devN:d.A.length,devEvents:events,
  free:(sum(mask)+1)*(k-1)+k*(p+1),seed:q.seed}
 if(!ctx.searchOnly){
   // The untouched evaluation sample enters only after choosing a start on development data.
   const train=summary(model,d.A)
   delete train.rows
   audit.train=train
   audit.test=summary(model,d.B)
 }
 return {model,audit}
}
gl.ClinicalAdvanced.moe=moe
gl.ResearchMoE={objective,minimize,summary,cfg,gateDesign}
})(typeof window==='undefined'?globalThis:window)
