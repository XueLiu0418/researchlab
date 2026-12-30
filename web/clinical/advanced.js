/* Supervised tabular extensions. Each inner fit receives a fresh design
   from the caller. Nothing about the outer test rows is used for model choice. */
(function(gl){
'use strict'
const M=gl.ClinicalMethods,S=gl.ResearchScore
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const total=a=>a.reduce((x,y)=>x+y,0)
const rng=seed=>{let state=seed>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}}
const shuffle=(a,r)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor((i+1)*r());[a[i],a[j]]=[a[j],a[i]]}return a}
const check=(ok,ex)=>{if(!ok)throw Error(ex)}
function folds(ids,y,g,k,seed){
 check(Number.isInteger(k)&&k>=2&&k<=5,'请选择 2–5 折。 Choose 2–5 folds.')
 const groups=new Map(),random=rng(seed+3101)
 for(const i of ids){
   const group=g?g[i]:i
   if(!groups.has(group))groups.set(group,{ids:[],count:[0,0]})
   const item=groups.get(group)
   item.ids.push(i);item.count[y[i]]++
 }
 const totals=[0,0];ids.forEach(i=>totals[y[i]]++)
 const items=[...groups.values()]
 check([0,1].every(c=>items.filter(it=>it.count[c]>0).length>=k),'每类独立受试者不足，请减少堆叠折数。 Too few independent participants per class.')
 let min=Infinity,best
 for(let trial=0;trial<20;trial++){
   const units=shuffle(items.slice(),random).sort((a,b)=>b.ids.length-a.ids.length)
   const bins=seq(k,()=>({ids:[],count:[0,0]}))
   for(const unit of units){
     let loss=Infinity,id=-1
     for(let h=0;h<k;h++){
       let incr=0
       for(const c of [0,1])incr+=((bins[h].count[c]+unit.count[c])**2-bins[h].count[c]**2)/totals[c]**2
       incr+=random()*1e-14
       if(incr<loss){id=h;loss=incr}
     }
     bins[id].ids.push(...unit.ids)
     for(const c of [0,1])bins[id].count[c]+=unit.count[c]
   }
   if(bins.some(b=>Math.min(...b.count)<1))continue
   const err=total(bins.flatMap(b=>b.count.map((n,c)=>(n/totals[c]-1/k)**2)))
   if(err<min){best=bins;min=err}
 }
 check(best,'无法形成分组独立且含双类的折，请减小折数。 Reduce the number of folds.')
 return best.map(b=>{
   const held=new Set(b.ids)
   return [ids.filter(i=>!held.has(i)),ids.filter(i=>held.has(i))]
 })
}
function stack(ctx,q){
 const {train,y,g,prepare,outer,optimize}=ctx
 const ids=q.base||['logistic','lda','forest']
 check(Array.isArray(ids)&&ids.length>=2&&ids.length<=6&&new Set(ids).size===ids.length&&ids.every(k=>M.keys.includes(k)),'请选择 2–6 种不同的基础算法。 Select 2 to 6 different base models.')
 const rows=new Map(),log=[],parts=folds(train,y,g,q.folds??5,q.seed)
 for(const [a,b] of parts){
   const units=new Set(a.map(i=>g?g[i]:i)),valGroups=new Set(b.map(i=>g?g[i]:i))
   check([...valGroups].every(i=>!units.has(i)),'Participant overlap.')
   const d=prepare(a,b)
   const models=ids.map(k=>M.fit(d.A,d.labels,k,q,d.retained,optimize))
   b.forEach((row,j)=>{
     check(!rows.has(row),'Duplicate OOF row.')
     rows.set(row,Float64Array.from(models.map(m=>S.predictEncoded(m,d.B[j]))))
   })
   log.push({train:a.length,test:b.length,trainUnits:units.size,testUnits:valGroups.size,positives:total(b.map(j=>y[j])),overlap:0})
 }
 check(rows.size===train.length&&train.every(j=>rows.has(j)),'Incomplete OOF coverage.')
 const oof=train.map(j=>rows.get(j))
 const final=optimize(oof,outer.labels,0,q.metaC??1)
 const models=ids.map(k=>M.fit(outer.A,outer.labels,k,q,outer.retained,optimize))
 return {model:{type:'stack',keys:ids.slice(),models,w:final.w,b:final.b},audit:{type:'stack',metaC:q.metaC??1,folds:log,oof:rows.size,keys:ids,coeff:final.w,b:final.b}}
}
function networkConfig(q,n,p){
 const c={layers:[32,16],epochs:100,patience:12,dropout:.15,rate:.003,batch:32,activation:'relu',...q.network}
 const validInt=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b
 check(Array.isArray(c.layers)&&validInt(c.layers.length,2,4)&&c.layers.every(x=>validInt(x,2,128))&&['relu','tanh'].includes(c.activation)&&validInt(c.epochs,5,350)&&validInt(c.batch,4,256)&&validInt(c.patience,2,60)&&typeof c.rate==='number'&&c.rate>=.0001&&c.rate<=.05&&typeof c.dropout==='number'&&c.dropout>=0&&c.dropout<=.6,'请核对网络结构、学习率、Dropout 和训练轮次。 Check neural network settings.')
 const sizes=[p,...c.layers,1]
 const count=total(sizes.slice(1).map((x,i)=>(sizes[i]+1)*x))
 check(count*n*c.epochs<=1.6e9,'请减少网络宽度、训练轮次或特征数量。 Reduce the model width, epochs or number of features.')
 return c
}
function runNetwork(A,y,c,seed,epochs,B=null,yval=null){
 const random=rng(seed),dims=[A[0].length,...c.layers,1],blocks=[]
 const vec=k=>new Float64Array(k)
 for(let j=1;j<dims.length;j++){
   const p=dims[j-1],h=dims[j],n=(p+1)*h,params=vec(n),scale=Math.sqrt(6/((c.activation==='relu'&&j<dims.length-1)?p:p+h))
   for(let k=0;k<p*h;k++)params[k]=(random()*2-1)*scale
   if(j===dims.length-1)params[p*h]=Math.log((total(y)+.5)/(y.length-total(y)+.5))
   blocks.push({p,h,params,g:vec(n),m:vec(n),v:vec(n),out:vec(h),d:vec(h),slope:vec(h)})
 }
 const answer=blocks.at(-1)
 const pass=(row,training)=>{
   let input=row
   for(const layer of blocks){
     const {p,h,params,out,slope}=layer
     for(let k=0;k<h;k++)out[k]=params[p*h+k]
     for(let i=0;i<p;i++){
       const x=input[i];if(!x)continue
       for(let k=0;k<h;k++)out[k]+=params[i*h+k]*x
     }
     if(layer===answer)return out[0]
     for(let k=0;k<h;k++){
       const z=out[k],a=c.activation==='relu'?Math.max(0,z):Math.tanh(z)
       const d=c.activation==='relu'?Number(z>0):1-a*a
       const mask=training?(random()<c.dropout?0:1/(1-c.dropout)):1
       out[k]=a*mask;slope[k]=d*mask
     }
     input=out
   }
 }
 const evaluate=(X,Y)=>{
   let s=0
   for(let i=0;i<X.length;i++){const z=pass(X[i],false);s+=Math.max(z,0)-Y[i]*z+Math.log1p(Math.exp(-Math.abs(z)))}
   return s/X.length
 }
 const indices=seq(y.length,i=>i),history=[]
 let steps=0,best=0,bestLoss=Infinity
 for(let epoch=1;epoch<=epochs;epoch++){
   shuffle(indices,random)
   for(let j=0;j<indices.length;j+=c.batch){
     const end=Math.min(j+c.batch,indices.length)
     for(const l of blocks)l.g.fill(0)
     for(let index=j;index<end;index++){
       const i=indices[index],row=A[i],z=pass(row,true)
       answer.d[0]=S.inv(z,'logit')-y[i]
       for(let l=blocks.length-1;l>=0;l--){
          const cur=blocks[l],prev=l?blocks[l-1]:null,src=prev?prev.out:row
          const {p,h,g,d,params}=cur
          for(let k=0;k<h;k++)g[p*h+k]+=d[k]
          for(let t=0;t<p;t++){
            let u=0
            for(let k=0;k<h;k++){const id=t*h+k;g[id]+=src[t]*d[k];if(prev)u+=params[id]*d[k]}
            if(prev)prev.d[t]=u*prev.slope[t]
          }
       }
     }
     steps++
     const mScale=1/(1-.9**steps),vScale=1/(1-.999**steps)
     for(const {g,params,m,v,p,h} of blocks){
       for(let i=0;i<g.length;i++){
         const d=g[i]/(end-j)+(i<p*h?1e-4*params[i]:0)
         m[i]=.9*m[i]+.1*d;v[i]=.999*v[i]+.001*d*d
         params[i]-=c.rate*m[i]*mScale/(Math.sqrt(v[i]*vScale)+1e-8)
       }
     }
   }
   if(B){
     const valLoss=evaluate(B,yval),loss=evaluate(A,y)
     check(Number.isFinite(valLoss+loss),'网络拟合不稳定，请减小学习率。 Unstable loss. Reduce learning rate.')
     history.push([epoch,loss,valLoss])
     if(valLoss<bestLoss-1e-6){best=epoch;bestLoss=valLoss}
     if(epoch-best>=c.patience)break
   }
 }
 const layers=blocks.map(({p,h,params})=>({w:seq(p,i=>Array.from(params.slice(i*h,(i+1)*h))),b:Array.from(params.slice(p*h))}))
 return {model:{type:'deep',activation:c.activation,layers},history,best}
}
function deep(ctx,q){
 const {train,y,g,prepare,outer,partition}=ctx
 const [a,b]=partition(train.map(i=>y[i]),g?train.map(i=>g[i]):null,q.seed+711,.2).map(list=>list.map(i=>train[i]))
 const first=new Set(a.map(i=>g?g[i]:i)),last=new Set(b.map(i=>g?g[i]:i))
 check([...last].every(k=>!first.has(k)),'Participant overlap.')
 const inner=prepare(a,b)
 const cfg=networkConfig(q,train.length,Math.max(inner.A[0].length,outer.A[0].length))
 const pilot=runNetwork(inner.A,inner.labels,cfg,q.seed+121,cfg.epochs,inner.B,b.map(i=>y[i]))
 check(pilot.best>=1,'没有可用的早停轮次。 No usable epoch.')
 const final=runNetwork(outer.A,outer.labels,cfg,q.seed+121,pilot.best)
 return {model:final.model,audit:{type:'deep',train:a.length,val:b.length,trainUnits:first.size,valUnits:last.size,history:pilot.history,best:pilot.best,config:cfg,overlap:0}}
}
gl.ClinicalAdvanced={stack,deep,folds,runNetwork}
})(typeof window==='undefined'?globalThis:window)
