import {execute} from './engine.mjs?v=7fa4ffbeb7ab75'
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
