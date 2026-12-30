/* Small binary cohorts. All fitting operates only on the caller's development rows.
   No network calls or durable client storage. */
(function(root){
'use strict'
const keys=['logistic','l1','elastic','mle','probit','cloglog','lda','qda','gaussian','cart','forest','extra']
const labels={
 logistic:['L2 Logistic','L2 Logistic'],l1:['L1 Logistic','L1 Logistic'],elastic:['Elastic net','Elastic net'],
 mle:['无惩罚 Logistic','Unpenalized logistic'],probit:['Probit 回归','Probit'],cloglog:['互补双对数回归','Complementary log-log'],
 lda:['收缩线性判别','Regularized LDA'],qda:['正则二次判别','Regularized QDA'],gaussian:['高斯朴素贝叶斯','Gaussian NB'],
 cart:['CART 决策树','CART'],forest:['随机森林','Random forest'],extra:['极端随机树','Extra trees']
}
const Ckeys=['logistic','l1','elastic','probit','cloglog']
const arr=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const zeros=n=>new Float64Array(n)
const mat=n=>arr(n,()=>zeros(n))
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const add=(dest,a,k)=>{for(let i=0;i<dest.length;i++)dest[i]+=a[i]*k}
function fail(){throw Error('拟合不稳定或未收敛。检查共线性、完全分离和样本量。 Unstable fit. Check collinearity, separation and sample size.')}
function factor(A){
 const n=A.length,L=mat(n)
 let logdet=0
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
   let m=A[i][j]
   for(let k=0;k<j;k++)m-=L[i][k]*L[j][k]
   if(i===j){
     if(!(m>1e-11&&Number.isFinite(m)))fail()
     L[i][j]=Math.sqrt(m);logdet+=Math.log(m)
   }else L[i][j]=m/L[j][j]
 }
 function solve(v){
   const x=Float64Array.from(v)
   for(let i=0;i<n;i++){
     for(let j=0;j<i;j++)x[i]-=L[i][j]*x[j]
     x[i]/=L[i][i]
   }
   for(let i=n-1;i>=0;i--){
     for(let j=i+1;j<n;j++)x[i]-=L[j][i]*x[j]
     x[i]/=L[i][i]
   }
   return Array.from(x)
 }
 return {logdet,solve}
}
function gaussianFit(X,y,key,cfg){
 const shrink=cfg.shrink??(key==='lda'?.1:.2)
 const n=X.length,p=X[0].length,k=y.reduce((s,x)=>s+x,0),n0=n-k
 const count=[n0,k],prior=[n0/n,k/n]
 if(Math.min(k,n0)<2)fail()
 const mu=count.map(()=>zeros(p))
 X.forEach((row,i)=>add(mu[y[i]],row,1/count[y[i]]))
 const means=mu.map(q=>Array.from(q))
 const cov=[mat(p),mat(p)]
 for(let i=0;i<n;i++){
   const a=y[i],z=X[i].map((x,j)=>x-mu[a][j]),A=cov[a]
   for(let j=0;j<p;j++)for(let l=0;l<=j;l++)A[j][l]+=z[j]*z[l]
 }
 if(key==='gaussian'){
   let mx=0
   for(let j=0;j<p;j++)mx=Math.max(mx,(cov[0][j][j]+cov[1][j][j])/n+prior[0]*prior[1]*(mu[0][j]-mu[1][j])**2)
   const variance=cov.map((A,k)=>arr(p,j=>A[j][j]/count[k]+(cfg.smoothing??1e-9)*mx))
   return {type:'naive',prior,mu:means,var:variance}
 }
 if(key==='lda'){
   const B=mat(p)
   for(let j=0;j<p;j++)for(let l=0;l<=j;l++)B[j][l]=(1-shrink)*(cov[0][j][l]+cov[1][j][l])/(n-2)+(j===l?shrink:0)
   const w=factor(B).solve(mu[1].map((x,j)=>x-mu[0][j]))
   return {type:'linear',link:'logit',w,b:Math.log(k/n0)-.5*(dot(w,mu[0])+dot(w,mu[1]))}
 }
 const P=[],c=[]
 for(let a=0;a<2;a++){
   const A=cov[a]
   for(let j=0;j<p;j++)for(let l=0;l<=j;l++)A[j][l]=(1-shrink)*A[j][l]/(count[a]-1)+(j===l?shrink:0)
   const f=factor(A)
   P.push(arr(p,j=>f.solve(arr(p,l=>Number(j===l)))))
   c.push(Math.log(prior[a])-.5*f.logdet)
 }
 return {type:'qda',P,mu:means,c}
}
// Negative log likelihood and its first two derivatives for the observed label.
function likelihood(link,z,y){
 if(link==='logit'){
   const p=root.ResearchScore.inv(z,'logit')
   return [Math.max(z,0)-z*y+Math.log1p(Math.exp(-Math.abs(z))),p-y,p*(1-p)]
 }
 if(link==='cloglog'){
   const a=Math.exp(z)
   if(!y)return [a,a,a]
   if(a>45)return [0,0,0]
   if(a<1e-6)return [-z+a/2-a*a/24,-1+a/2-a*a/12,a/2-a*a/6]
   const k=a/Math.expm1(a)
   return [-Math.log(-Math.expm1(-a)),-k,k*(a+k-1)]
 }
 const sign=y?1:-1,x=z*sign
 const logpdf=-x*x/2-.5*Math.log(2*Math.PI)
 if(x<-4.8){
   // Continued fraction for the inverse Mills ratio in the lower tail.
   let tail=0
   for(let j=45;j>0;j--)tail=j/(-x+tail)
   const h=-x+tail
   return [Math.log(h)-logpdf,-sign*h,h*tail]
 }
 const cdf=root.ResearchScore.inv(x,'probit')
 const h=Math.exp(logpdf)/cdf
 return [-Math.log(cdf),-sign*h,h*(h+x)]
}
function linkFit(X,y,key,C,features){
 const unpenalized=key==='mle',link=unpenalized?'logit':key
 const keep=[]
 let offset=0
 for(const f of features){
   const d=f.levels?.length||1
   for(let j=0;j<d;j++)if(!unpenalized||d===1||j!==0)keep.push(offset+j)
   offset+=d
 }
 const p=keep.length+1,n=X.length,lambda=unpenalized?0:1/C
 if(unpenalized&&n<=p)fail()
 const design=X.map(row=>Float64Array.from([1,...keep.map(j=>row[j])]))
 function objective(b,derivatives){
   const g=derivatives&&zeros(p),A=derivatives&&mat(p)
   let loss=0
   for(let i=0;i<n;i++){
     const x=design[i],v=likelihood(link,dot(x,b),y[i])
     loss+=v[0]
     if(!derivatives)continue
     for(let j=0;j<p;j++){
       if(x[j]===0)continue
       g[j]+=v[1]*x[j]
       const w=v[2]*x[j]
       for(let k=0;k<=j;k++)A[j][k]+=w*x[k]
     }
   }
   for(let i=1;i<p;i++){
     loss+=.5*lambda*b[i]*b[i]
     if(derivatives){g[i]+=lambda*b[i];A[i][i]+=lambda}
   }
   return {loss,g,A}
 }
 let b=zeros(p)
 b[0]=root.ResearchScore.eta(y.reduce((s,v)=>s+v,0)/n,link)
 for(let iter=1;iter<=85;iter++){
   const {loss,g,A}=objective(b,true)
   const delta=factor(A).solve(g)
   if(!Number.isFinite(loss)||!delta.every(Number.isFinite))fail()
   if(Math.max(...delta.map(Math.abs))<1e-7){
     const w=new Array(offset).fill(0)
     keep.forEach((j,k)=>w[j]=b[k+1])
     return {type:'linear',link,b:b[0],w,iterations:iter}
   }
   let rate=1
   const desc=dot(g,delta)
   while(rate>=1/65536){
     const next=b.map((v,j)=>v-rate*delta[j])
     if(objective(next,false).loss<=loss-1e-4*rate*desc+1e-12){b=next;break}
     rate/=2
   }
   if(rate<1/65536)fail()
 }
 fail()
}
function trees(X,y,key,seed,cfg){
 const n=X.length,p=X[0].length,cart=key==='cart',extra=key==='extra'
 let state=(seed+0x45271)>>>0
 const rand=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
 const leaf=cfg.leaf??(cart?5:3),maxDepth=cfg.depth??(cart?5:7),mtry=cart?p:Math.max(1,Math.floor(Math.sqrt(p)))
 function build(){
   const nodes=[]
   function split(idx,level){
     const size=idx.length,pos=idx.reduce((a,i)=>a+y[i],0),slot=nodes.length
     nodes.push([pos/size])
     if(level===maxDepth||size<2*leaf||pos===0||pos===size)return slot
     const fields=arr(p,i=>i)
     let best=pos*pos/size,bj=-1,bt=0
     function candidate(j,t,count,cases){
       if(Math.min(count,size-count)<leaf)return
       const score=cases*cases/count+(pos-cases)**2/(size-count)
       if(score>best+1e-12){best=score;bj=j;bt=t}
     }
     for(let k=0;k<p&&(k<mtry||bj===-1);k++){
       const i=cart?k:k+Math.floor(rand()*(p-k)),j=fields[i]
       fields[i]=fields[k];fields[k]=j
       if(extra){
         let lo=Infinity,hi=-Infinity
         for(const r of idx){const x=X[r][j];lo=Math.min(lo,x);hi=Math.max(hi,x)}
         if(!(hi>lo))continue
         const t=lo+rand()*(hi-lo)
         let count=0,cases=0
         for(const r of idx)if(X[r][j]<=t){count++;cases+=y[r]}
         candidate(j,t,count,cases)
       }else{
         const order=idx.slice().sort((a,b)=>X[a][j]-X[b][j])
         let cases=0
         for(let a=0;a<size-leaf;a++){
           const u=order[a],v=order[a+1],lo=X[u][j],hi=X[v][j]
           cases+=y[u]
           if(lo===hi||a+1<leaf)continue
           const t=lo+(hi-lo)/2
           candidate(j,t>=hi?lo:t,a+1,cases)
         }
       }
     }
     if(bj!==-1){
       const l=[],r=[]
       for(const i of idx)(X[i][bj]<=bt?l:r).push(i)
       nodes[slot]=[bj,bt,split(l,level+1),split(r,level+1)]
     }
     return slot
   }
   split(arr(n,i=>key==='forest'?Math.floor(rand()*n):i),0)
   return nodes
 }
 return {type:'forest',trees:arr(cart?1:80,build),f32:false}
}
function fit(X,y,key,cfg,features,logistic){
 if(['logistic','l1','elastic'].includes(key))return logistic(X,y,{logistic:0,l1:1,elastic:.5}[key],cfg.C)
 if(['mle','probit','cloglog'].includes(key))return linkFit(X,y,key,cfg.C,features)
 if(['lda','qda','gaussian'].includes(key))return gaussianFit(X,y,key,cfg)
 if(['cart','forest','extra'].includes(key))return trees(X,y,key,cfg.seed,cfg)
 throw Error('Unsupported model.')
}
function metrics(list,cut){
 const n=list.length,po=list.reduce((s,r)=>s+r.y,0),ne=n-po
 const order=list.slice().sort((a,b)=>b.p-a.p)
 if(!po||!ne||!order.every(r=>Number.isFinite(r.p)&&r.p>=0&&r.p<=1))fail()
 const roc=[[0,0]],pr=[[0,1]]
 let tp=0,fp=0,ap=0,auc=0
 for(let i=0;i<n;){
    const v=order[i].p,before=tp,neg=fp
    do{if(order[i].y)tp++;else fp++;i++}while(i<n&&order[i].p===v)
    auc+=(fp-neg)*(before+tp)/2/po/ne
    ap+=(tp-before)/po*tp/(tp+fp)
    roc.push([fp/ne,tp/po]);pr.push([tp/po,tp/(tp+fp)])
 }
 const buckets=arr(10,()=>[0,0,0])
 let brier=0;tp=0;fp=0
 for(const {p,y} of list){
   const bin=buckets[Math.min(9,Math.floor(p*10))]
   bin[0]+=p;bin[1]+=y;bin[2]++
   brier+=(p-y)**2/n
   if(p>=cut){if(y)tp++;else fp++}
 }
 const cal=buckets.filter(b=>b[2]).map(([a,b,n])=>[a/n,b/n,n])
 const dca=arr(80,j=>{
    const x=(j+1)/100,odds=x/(1-x)
    return [x,list.reduce((s,r)=>s+(r.p<x?0:r.y?1:-odds),0)/n,(po-odds*ne)/n]
 })
 const tn=ne-fp,fn=po-tp,div=(a,b)=>b?a/b:null
 return {n,po,tn,fp,fn,tp,auc:Math.min(1,auc),ap:Math.min(1,ap),brier,acc:(tp+tn)/n,sens:tp/po,spec:tn/ne,ppv:div(tp,tp+fp),npv:div(tn,tn+fn),f1:div(2*tp,2*tp+fp+fn),roc,pr,cal,dca}
}
root.ClinicalMethods={keys,labels,Ckeys,fit,metrics}
})(typeof window==='undefined'?globalThis:window)
