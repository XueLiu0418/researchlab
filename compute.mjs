import {execute} from './engine.mjs?v=75c45309f7193f'
let queue=Promise.resolve()
self.onmessage=event=>{
 const {id,msg,files}=event.data
 queue=queue.then(async()=>{
   try{
    const result=await execute(msg,files,(phase,detail)=>postMessage({id,phase,detail}))
    if(result.bytes.byteLength!==result.bytes.buffer.byteLength)result.bytes=result.bytes.slice()
    postMessage({id,...result},[result.bytes.buffer])
   }catch(e){
    console.warn('ResearchLab runtime',e)
    postMessage({id,error:String(e?.message||e).slice(0,340)})
   }
 })
}
