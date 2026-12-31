import {evaluate} from './validation-core.mjs?v=75c45309f7193f'
self.onmessage=async ({data})=>{
  const {specs,table,params,language}=data
  globalThis.LabLang={current:language}
  try{
    const result=await evaluate(specs,table,params,progress=>self.postMessage({progress}))
    self.postMessage({result})
  }catch(err){self.postMessage({error:err.message||String(err)})}
}
