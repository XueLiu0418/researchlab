// Built with PriorLabs-TabPFN | Original v2 classifier, local, one deterministic member.
// No cohort, fitted model, or token embeddings are persisted in this worker.
import {unzipSync} from './vendor/research.mjs'
export const attribution='Built with PriorLabs-TabPFN'
export const sourceDigest='cf8c519c01eaf1613ee91239006d57b1c806ff5f23ac1aeb1315ba1015210e49'
export const parameterDigest='d6f17d1a92b1a68fa7a1e9462a0603bd48d1e14d3f5875092660b1a5f53bd009'
const packs=['f2dddeb90f3c74578ec87701814c3c2b60ff96e691f48ed51486f9df1582a72f','5d50e67a1498fd70e39843ea9c7102f3bbde2270c480ee585c91acfefec15a9a']
const E=192, f=Math.fround
function check(ok,code){if(!ok)throw new Error(code)}
async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')}
export async function loadPrior(get=async url=>{const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});check(r.ok,'fetch');return new Uint8Array(await r.arrayBuffer())},progress=()=>{}){
  const params=new Uint8Array(28965160)
  let kernel,offset=0
  for(let i=0;i<2;i++){
    const part=i?'b':'a',url=new URL('./vendor/tabpfn-'+part+'.zip?v='+packs[i].slice(0,12),import.meta.url)
    let b
    try{b=await get(url)}catch{throw Error('fetch')}
    check(b.length<16000000&&await digest(b)===packs[i],'integrity')
    const file=unzipSync(b),data=file['v2-'+part+'.f32']
    params.set(data,offset);offset+=data.length
    if(!i)kernel=file['forward.wasm']
    progress({pack:i+1})
  }
  check(offset===params.length&&await digest(params)===parameterDigest,'integrity')
  return {kernel,params}
}
// Uses the full input or rejects it. The total token cap covers temporary buffers.
// Only training rows determine column eligibility, centering and sample SD.
export function footprint(rows,train,cols){
 const groups=Math.ceil(cols/2)+1,tokens=groups*rows
 return {groups,tokens,ok:rows>train&&train>=4&&train<=4096&&cols>0&&cols<=64&&rows<=5200&&tokens<=32000}
}
export async function forward(model,input,progress=()=>{},probe=null){
 const {X,y,cols}=input,train=y.length,rows=X.length/cols
 check(Number.isInteger(rows)&&Number.isInteger(cols)&&footprint(rows,train,cols).ok,'limit')
 check(y.every(q=>q===0||q===1)&&y.includes(1)&&y.includes(0),'labels')
 check(X instanceof Float32Array&&X.every(v=>Number.isNaN(v)||Math.abs(v)<1e15),'numbers')
 check(model.params.byteLength===28965160,'integrity')
 const {groups,tokens}=footprint(rows,train,cols)
 let api
 try{api=(await WebAssembly.instantiate(model.kernel,{})).instance.exports}catch{throw Error('simd')}
 const ptr=(Number(api.__heap_base.value)+63)&~63
 const off=ptr+model.params.byteLength+24,padded=4*Math.ceil(tokens/4),tmp=off+4*E*padded
 const end=tmp+4*(4*E*padded+66*Math.max(rows,groups)+64)
 check(end<165000000,'limit')
 try{api.memory.grow(Math.ceil((end-api.memory.buffer.byteLength)/65536))}catch{throw Error('memory')}
 const mem=api.memory.buffer,w=new Float32Array(mem,ptr,model.params.byteLength/4),a=new Float32Array(mem,off,tokens*E)
 new Uint8Array(mem,ptr,model.params.byteLength).set(model.params)
 const mu=[],sd=[]
 for(let j=0;j<cols;j++){
    let n=0,m=0,m2=0
    for(let i=0;i<train;i++){
       const v=X[i*cols+j];if(!Number.isFinite(v))continue
       const d=v-m;m+=d/++n;m2+=d*(v-m)
    }
    check(n>1&&m2>0,'constant')
    mu[j]=f(m);sd[j]=f(Math.sqrt(m2/(train-1)))||1
 }
 const z=(i,j)=>Number.isNaN(X[i*cols+j])||j===cols?0:Math.max(-100,Math.min(100,f(f(X[i*cols+j]-mu[j])/sd[j])))
 for(let i=0;i<rows;i++){
   for(let j=0,g=0;j<cols;j+=2,g++){
     const o=(i*groups+g)*E,pos=(7+g)*E
     const x1=f(z(i,j)*(j+1===cols?Math.SQRT2:1)),x2=z(i,j+1)
     const m1=Number.isNaN(X[i*cols+j])?-2:0,m2=j+1<cols&&Number.isNaN(X[i*cols+j+1])?-2:0
     for(let k=0;k<E;k++)a[o+k]=f(x1*w[4*k]+x2*w[4*k+1]+m1*w[4*k+2]+m2*w[4*k+3])+w[pos+k]
   }
   // The unknown binary target is represented by rank 1 and indicator -2.
   const b=((i+1)*groups-1)*E,t=i<train?y[i]:1,h=i<train?0:-2
   for(let k=0;k<E;k++)a[b+k]=w[6*E+k]+t*w[4*E+2*k]+h*w[4*E+2*k+1]
 }
 probe?.('encoded',a)
 for(let l=0;l<12;l++){
    for(let s=0;s<2;s++){
      api.attend(ptr,off,tmp,rows,groups,train,l,s)
      if(!l)probe?.('norm'+s,a)
    }
    api.feed(ptr,off,tmp,tokens,l);probe?.('layer'+l,a)
    progress({layer:l+1})
 }
 api.decode(ptr,off,tmp,rows,groups,train)
 const logits=new Float32Array(mem,tmp,10*(rows-train))
 const result=Array.from({length:rows-train},(_,i)=>1/(1+Math.exp((logits[i*10]-logits[i*10+1])/.9)))
 check(result.every(Number.isFinite),'numeric')
 return result
}

const blank=v=>/^(?:|na|n\/a|null|nan|none|\.)$/i.test(String(v??'').trim())
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const seq=m=>Array.from({length:m},(_,i)=>i)
const sum=v=>v.reduce((s,q)=>s+q,0)
export function prepare(c,o){
 const {fields,rows}=c,ys=fields.filter(f=>f.role==='y'),fs=fields.filter(f=>f.role==='x'),ids=fields.filter(f=>f.role==='id')
 check(c.ack,'ack')
 check(ys.length===1&&ys[0].unique===2&&fs.length>0&&ids.length<2,'role')
 const y=ys[0].key,id=ids[0]?.key,positive=o.positive
 check(ys[0].values.includes(positive),'positive')
 check(!o.split||fields.some(f=>f.key===o.split&&!['y','x','id'].includes(f.role)),'split')
 check(Number.isInteger(o.seed)&&o.seed>=0&&o.seed<=2147483647&&[.2,.25,.3].includes(o.fraction),'config')
 check(Number.isFinite(o.cutoff)&&o.cutoff>0&&o.cutoff<1,'cutoff')
 const n=rows.length,all=[],map=new Map(),train=[],test=[],group=new Int32Array(n)
 for(let i=0;i<n;i++){
   const r=rows[i]
   if(blank(r[y]))continue
   if(id)check(!blank(r[id]),'id')
   const key=id?String(r[id]).trim():i
   if(!map.has(key))map.set(key,{key:map.size,rows:[],event:false})
   const a=map.get(key)
   a.rows.push(i);a.event||=r[y]===positive;group[i]=a.key
   if(o.split){
     check(!blank(r[o.split]),'site')
     const out=r[o.split]===o.site
     check(a.out===undefined||a.out===out,'overlap')
     a.out=out
   }
   all.push(i)
 }
 const pairs=[...map.values()],random=rng(o.seed)
 if(!o.split){
    for(const event of [true,false]){
      const pool=pairs.filter(g=>g.event===event)
      for(let i=pool.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
      const k=Math.max(1,Math.min(pool.length-1,Math.round(o.fraction*pool.length)))
      pool.forEach((g,i)=>{g.out=i<k})
    }
 }
 for(const i of all)(pairs[group[i]].out?test:train).push(i)
 check(train.length>=8&&test.length>=4&&pairs.filter(g=>g.out).length>=2&&pairs.filter(g=>!g.out).length>=2,'size')
 const label=i=>+(rows[i][y]===positive),yt=train.map(label),truth=test.map(label)
 for(const z of [yt,truth])check(sum(z)>=2&&sum(z)<=z.length-2,'events')
 const order=train.concat(test),tr=train.length,report=[],vectors=[],skipped=[]
 check(order.length<=5200&&tr<=4096&&fs.length<=64,'limit')
 for(const field of fs){
   const {categorical,key}=field,dict=new Map()
   let miss=0,unknown=0,testMissing=0,trKnown=0
   const str=v=>String(v).trim()
   if(categorical){
     for(const i of train){const s=rows[i][key];if(!blank(s))dict.set(str(s),1)}
     check(dict.size<=32,'levels')
     Array.from(dict.keys()).sort().forEach((v,i)=>dict.set(v,i))
   }
   const v=Float32Array.from(order,(i,j)=>{
     const val=rows[i][key]
     if(blank(val)){if(j<tr)miss++;else testMissing++;return NaN}
     if(categorical&&!dict.has(str(val))){unknown++;return NaN}
     const z=categorical?dict.get(str(val)):Number(val)
     check(Number.isFinite(z)&&Math.abs(z)<1e15,'numbers')
     if(j<tr)trKnown++
     return z
   })
   const known=v.subarray(0,tr).filter(Number.isFinite)
   if(trKnown<2||!known.some(x=>x!==known[0])){skipped.push(key);continue}
   if(!miss&&new Set(known).size===2){
      const neg=known[yt.indexOf(0)]
      check(!known.every((x,j)=>(x===neg)===(yt[j]===0)),'mirror')
   }
   report.push({variable:key,categorical,levels:dict.size,missingTrain:miss,missingTest:testMissing,unseen:unknown})
   vectors.push(v)
 }
 check(vectors.length>0,'constant')
 const cols=vectors.length,m=order.length
 check(footprint(m,tr,cols).ok,'limit')
 const X=new Float32Array(m*cols)
 for(let j=0;j<cols;j++)for(let i=0;i<m;i++)X[i*cols+j]=vectors[j][i]
 const groupTrain=pairs.filter(g=>!g.out).length,groupTest=pairs.length-groupTrain
 const summary={outcome:y,positive,grouped:!!id,id:id||null,n,excluded:n-m,train:tr,test:test.length,eventsTrain:sum(yt),eventsTest:sum(truth),groupTrain,groupTest,report,skipped,cols,cutoff:o.cutoff,seed:o.seed,method:o.split?'held-out stratum':'group-stratified random',fraction:o.split?null:o.fraction,split:o.split||null,heldout:o.split?o.site:null}
 return {input:{X,cols,y:yt},truth,testGroups:test.map(i=>group[i]),summary,indices:test.map(i=>i+1)}
}

// Conventional comparator. Newton with a ridge of one on all coordinates except the intercept.
// The same training set supplies all moments and category dictionaries.
export function logistic(input,report){
 const {X,y,cols}=input,m=X.length/cols,tr=y.length,offset=[],mu=[],sd=[]
 let d=1
 for(let j=0;j<cols;j++){
   const v=report[j]
   offset[j]=d;d+=v.categorical?v.levels:1
   const z=[]
   for(let i=0;i<tr;i++){let x=X[i*cols+j];if(Number.isFinite(x))z.push(x)}
   mu[j]=sum(z)/z.length
   sd[j]=Math.sqrt(sum(z.map(a=>(a-mu[j])**2))/tr)||1
 }
 if(d>192)return null
 const design=Array.from({length:m},(_,i)=>{
    const a=new Float64Array(d);a[0]=1
    for(let j=0;j<cols;j++){
      const x=X[i*cols+j]
      if(Number.isFinite(x)){
        if(report[j].categorical)a[offset[j]+x]=1
        else a[offset[j]]=(x-mu[j])/sd[j]
      }
    }
    return a
 })
 const dot=(a,b)=>{let v=0;for(let j=0;j<d;j++)v+=a[j]*b[j];return v}
 const objective=b=>{
    let loss=.5*(dot(b,b)-b[0]*b[0])
    for(let i=0;i<tr;i++){
      const u=(y[i]?-1:1)*dot(design[i],b)
      loss+=Math.max(0,u)+Math.log1p(Math.exp(-Math.abs(u)))
    }
    return loss
 }
 let b=new Float64Array(d)
 b[0]=Math.log(sum(y)/(tr-sum(y)))
 let f=objective(b)
 for(let round=0;round<50;round++){
   const H=Array.from({length:d},()=>new Float64Array(d)),g=new Float64Array(d)
   for(let j=1;j<d;j++){g[j]=b[j];H[j][j]=1}
   for(let i=0;i<tr;i++){
     const x=design[i],p=1/(1+Math.exp(-dot(b,x))),w=p*(1-p)
     for(let j=0;j<d;j++){
       if(!x[j])continue
       g[j]+=(p-y[i])*x[j];const u=x[j]*w
       for(let k=0;k<=j;k++)H[j][k]+=u*x[k]
     }
   }
   if(Math.max(...g.map(Math.abs))<1e-6)return {p:design.slice(tr).map(a=>1/(1+Math.exp(-dot(b,a)))),iter:round,params:d}
   for(let i=0;i<d;i++)for(let j=0;j<=i;j++){
     let h=H[i][j]
     for(let k=0;k<j;k++)h-=H[i][k]*H[j][k]
     H[i][j]=i===j?Math.sqrt(h):h/H[j][j]
   }
   for(let i=0;i<d;i++){
     for(let j=0;j<i;j++)g[i]-=H[i][j]*g[j]
     g[i]/=H[i][i]
   }
   for(let i=d-1;i>=0;i--){
     for(let j=i+1;j<d;j++)g[i]-=H[j][i]*g[j]
     g[i]/=H[i][i]
   }
   let step=1
   while(step>=1e-9){
     const next=b.map((v,j)=>v-step*g[j]),newLoss=objective(next)
     if(newLoss<=f+1e-9){f=newLoss;b=next;break}
     step*=.5
   }
   if(step<1e-9)break
 }
 return null
}
function scored(y,p){
 const order=seq(y.length).sort((a,b)=>p[b]-p[a]),blocks=[]
 for(const j of order){
    if(!blocks.length||p[blocks.at(-1)[0]]!==p[j])blocks.push([])
    blocks.at(-1).push(j)
 }
 return (weights=null,curves=false)=>{
   let pos=0,neg=0,loss=0
   for(let j=0;j<y.length;j++){
      const w=weights?weights[j]:1
      if(y[j])pos+=w;else neg+=w
      loss+=w*(p[j]-y[j])**2
   }
   if(!pos||!neg)return null
   let tp=0,fp=0,auc=0,ap=0
   const roc=curves?[[0,0]]:null,pr=curves?[[0,1]]:null
   for(const block of blocks){
     const t0=tp,f0=fp
     for(const j of block){if(y[j])tp+=weights?weights[j]:1;else fp+=weights?weights[j]:1}
     if(t0===tp&&fp===f0)continue
     auc+=(tp+t0)*.5*(fp-f0)
     ap+=(tp-t0)*tp/(tp+fp)
     if(curves){roc.push([fp/neg,tp/pos]);pr.push([t0/pos,tp/(tp+fp)],[tp/pos,tp/(tp+fp)])}
   }
   return {auc:auc/(pos*neg),ap:ap/pos,brier:loss/(pos+neg),...(curves?{roc,pr}:{})}
 }
}
export function assess(y,p,cutoff,calc=scored(y,p)){
 const count=y.length,events=sum(y),result=calc(null,true)
 check(result&&p.length===count&&p.every(s=>Number.isFinite(s)&&s>=0&&s<=1),'numeric')
 const bins=seq(10).map(j=>({lo:j/10,n:0,np:0,observed:0}))
 let tp=0,fp=0
 for(let i=0;i<count;i++){
   const a=bins[Math.min(9,Math.floor(10*p[i]))]
   a.n++;a.np+=p[i];a.observed+=y[i]
   if(p[i]>=cutoff){if(y[i])tp++;else fp++}
 }
 const cal=bins.filter(b=>b.n).map(b=>{
   const m=b.observed/b.n,z=1.959964,d=1+z**2/b.n
   const b0=(m+z*z/(2*b.n))/d,rad=z*Math.sqrt((m*(1-m)+z*z/(4*b.n))/b.n)/d
   return {from:b.lo,n:b.n,events:b.observed,pred:b.np/b.n,obs:m,lo:Math.max(0,b0-rad),hi:Math.min(1,b0+rad)}
 })
 const dca=seq(50).map(i=>{
    const t=(i+1)/100
    let net=0
    for(let j=0;j<count;j++)if(p[j]>=t)net+=y[j]?1:-t/(1-t)
    return [t,net/count,(events-(count-events)*t/(1-t))/count]
 })
 return {...result,cal,dca,tp,fp,fn:events-tp,tn:count-events-fp,sensitivity:tp/events,specificity:1-fp/(count-events),ppv:tp+fp?tp/(tp+fp):null,observed:events/count,predicted:sum(p)/count}
}
const fields=['auc','ap','brier']
const quant=(a,x)=>{const i=(a.length-1)*x,l=Math.floor(i);return a[l]+(a[Math.ceil(i)]-a[l])*(i-l)}
export function evaluate(pre,p,rep=500){
 const {truth,summary,input,testGroups}=pre
 const base=logistic(input,summary.report),scores=[p,...(base?[base.p]:[])]
 const fns=scores.map(a=>scored(truth,a))
 const metrics=scores.map((q,i)=>assess(truth,q,summary.cutoff,fns[i]))
 const groups=new Map()
 testGroups.forEach((g,i)=>{if(!groups.has(g))groups.set(g,[]);groups.get(g).push(i)})
 const units=[...groups.values()],r=rng(summary.seed^0x61409541)
 const boot=[]
 for(let k=0;k<rep;k++){
   const wt=new Int32Array(truth.length)
   for(let j=0;j<units.length;j++)for(const i of units[Math.floor(r()*units.length)])wt[i]++
   const stat=fns.map(fn=>fn(wt,false))
   if(!stat[0])continue
   if(base)stat.push(Object.fromEntries(fields.map(j=>[j,stat[0][j]-stat[1][j]])))
   boot.push(stat)
 }
 const interval=idx=>Object.fromEntries(fields.map(key=>{
    const a=boot.map(s=>s[idx][key]).sort((a,b)=>a-b)
    return [key,a.length>=Math.max(100,rep*.8)?[quant(a,.025),quant(a,.975)]:null]
 }))
 metrics.forEach((m,i)=>{m.ci=interval(i)})
 const delta=base?{...Object.fromEntries(fields.map(j=>[j,metrics[0][j]-metrics[1][j]])),ci:interval(2)}:null
 return {scores,metrics,rep,valid:boot.length,delta,base:base?{iter:base.iter,params:base.params}:null}
}
if(typeof document==='undefined'&&typeof self!=='undefined'&&typeof self.postMessage==='function'){
 self.onmessage=async({data})=>{
   const notify=(v)=>self.postMessage(v)
   try{
     const loaded=await loadPrior(undefined,notify)
     const p=await forward(loaded,data.input,notify)
     notify({checking:true})
     notify({result:evaluate(data,p)})
   }catch(e){notify({error:e.message||'simd'})}
 }
}
