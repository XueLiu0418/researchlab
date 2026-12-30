// Single-threaded WebAssembly build of the grf 2.6.1 core. See vendor/grf-source.zip (GPL-3.0).
// No host filesystem, credentials or environment variables are passed to the reactor.
export async function inForest(bytes,cfg){
  let mod
  const view=()=>new DataView(mod.memory.buffer)
  const imports={
    environ_get:()=>0,environ_sizes_get:(a,b)=>{const dv=view();dv.setUint32(a,0,true);dv.setUint32(b,0,true);return 0},
    clock_time_get:(id,precision,p)=>{view().setBigUint64(p,BigInt(Math.floor(performance.now()*1e6)),true);return 0},
    fd_write:()=>8,fd_seek:()=>8,fd_prestat_get:()=>8,fd_prestat_dir_name:()=>8,fd_close:()=>8,
    proc_exit:()=>{throw Error('GRF computation stopped.')}
  }
  const {instance}=await WebAssembly.instantiate(bytes,{wasi_snapshot_preview1:imports})
  mod=instance.exports;mod._initialize()
  const {train,test=[],trees=500,mtry,leaf=5,fraction=.5,honesty=.5,alpha=.05,penalty=0,seed=1729,stabilize=true}=cfg
  const n=train.length,m=test.length,p=train[0].length-2,rows=m||n
  if(n<40||n>20000||m>20000||p<1||p>200||!Number.isInteger(trees)||trees%2||trees<20||trees>6000||trees*Math.max(m,n)>8300000||!Number.isInteger(seed)||seed<1||seed>2147483646||!Number.isInteger(leaf)||!Number.isInteger(mtry??1))throw Error('Check the sample, number of trees, seed, and feature count.')
  const use=mtry||Math.min(p,Math.ceil(Math.sqrt(p)+20)),alloc=size=>{const a=mod.malloc(size*8);if(a===0)throw Error('GRF out of memory');return a}
  const tr=alloc(n*(p+2)),te=m?alloc(m*p):0,out=alloc(2*rows),im=alloc(4*p)
  function insert(ptr,arr,cols){
    const f=new Float64Array(mod.memory.buffer,ptr,arr.length*cols)
    for(const [i,row] of arr.entries()){
      if(row.length!==cols||!row.every(Number.isFinite))throw Error('GRF requires aligned finite numeric inputs.')
      for(let j=0;j<cols;j++)f[i+j*arr.length]=row[j]
    }
  }
  insert(tr,train,p+2)
  if(m)insert(te,test,p)
  const status=mod.grf_predict(tr,n,p,te,m,trees,use,leaf,fraction,honesty,alpha,penalty,seed,Number(stabilize),out,im)
  if(status)throw Error('Invalid GRF fit or sampling settings ('+status+').')
  const f=new Float64Array(mod.memory.buffer,out,rows*2),importance=new Float64Array(mod.memory.buffer,im,p*4)
  const effect=Array.from({length:rows},(_,i)=>f[2*i]),variance=Array.from({length:rows},(_,i)=>f[2*i+1])
  const splits=Array.from({length:4},(_,i)=>Array.from(importance.slice(i*p,(i+1)*p)))
  const ranked=Array.from({length:p},(_,col)=>splits.reduce((a,x,i)=>a+x[col]/Math.max(1,x.reduce((a,b)=>a+b,0))/(i+1)**2,0))
  const den=ranked.reduce((s,x)=>s+x,0)
  if(!effect.every(Number.isFinite))throw Error('GRF could not form finite, supported predictions. Check overlap and increase the number of trees.')
  for(const ptr of [tr,te,out,im])if(ptr)mod.free(ptr)
  return {version:'grf 2.6.1 · C++ / WASM · serial',effect,variance:variance.map(x=>Number.isFinite(x)&&x>=0?x:null),splits,importance:ranked.map(x=>den?x/den:0),oob:!m,trees,mtry:use,leaf,seed,honesty,fraction,alpha,stabilize,penalty}
}
export function runForest(job,timeout=240000){
  return new Promise((resolve,reject)=>{
     const w=new Worker(new URL('./causal-grf-worker.mjs?v=c77bdc12ec2592',import.meta.url),{type:'module'})
     const finish=(err,res)=>{clearTimeout(timer);w.terminate();if(err)reject(Error(err));else resolve(res)}
     const timer=setTimeout(()=>finish('GRF timed out. Reduce the number of trees.'),timeout)
     w.onmessage=e=>finish(e.data.error,e.data.result)
     w.onerror=e=>finish(e.message||'Could not run the GRF worker.')
     try{w.postMessage(job)}catch(e){finish(e.message)}
  })
}
