import {inForest} from './causal-grf.mjs?v=70f782790b3a66'
self.onmessage=async e=>{
  try{
     const r=await fetch(new URL('./vendor/grf.wasm?v=70f782790b3a66',import.meta.url))
     if(!r.ok)throw Error('Missing grf WebAssembly engine.')
     const result=await inForest(await r.arrayBuffer(),e.data)
     self.postMessage({result})
  }catch(ex){self.postMessage({error:String(ex.message||ex).slice(0,340)})}
}
