import {inForest} from './causal-grf.mjs?v=2828c03623818f'
self.onmessage=async e=>{
  try{
     const r=await fetch(new URL('./vendor/grf.wasm?v=2828c03623818f',import.meta.url))
     if(!r.ok)throw Error('Missing grf WebAssembly engine.')
     const result=await inForest(await r.arrayBuffer(),e.data)
     self.postMessage({result})
  }catch(ex){self.postMessage({error:String(ex.message||ex).slice(0,340)})}
}
