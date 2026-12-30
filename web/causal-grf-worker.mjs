import {inForest} from './causal-grf.mjs?v=c77bdc12ec2592'
self.onmessage=async e=>{
  try{
     const r=await fetch(new URL('./vendor/grf.wasm?v=c77bdc12ec2592',import.meta.url))
     if(!r.ok)throw Error('Missing grf WebAssembly engine.')
     const result=await inForest(await r.arrayBuffer(),e.data)
     self.postMessage({result})
  }catch(ex){self.postMessage({error:String(ex.message||ex).slice(0,340)})}
}
