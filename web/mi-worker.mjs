import {impute} from './imputation.mjs?v=4f315cf3fdc053'
self.onmessage=({data:{cohort,options,lang}})=>{
 globalThis.LabLang={current:lang}
 let last=0
 try{
  const result=impute(cohort,options,f=>{if(f-last>=.02){last=f;postMessage({progress:f})}})
  postMessage({result})
 }catch(e){postMessage({error:e.message})}
}
