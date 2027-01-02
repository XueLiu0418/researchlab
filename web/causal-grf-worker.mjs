import {inForest} from './causal-grf.mjs?v=e268544052fa96'
self.onmessage=async e=>{
  try{
     const r=await fetch(new URL('./vendor/grf.wasm?v=e268544052fa96',import.meta.url))
     if(!r.ok)throw Error('Missing grf WebAssembly engine.')
     const result=await inForest(await r.arrayBuffer(),e.data)
     self.postMessage({result})
  }catch(ex){self.postMessage({error:String(ex.message||ex).slice(0,340)})}
}
