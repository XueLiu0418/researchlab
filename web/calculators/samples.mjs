const home=new URL('../clinical/',import.meta.url)
const request=async path=>{
 const res=await fetch(new URL(path,home))
 if(!res.ok)throw Error('无法读取模型 / Model unavailable')
 return res.json()
}
export const models={classic:'logistic',compact:'logistic',frequency:'logistic',compare:'forest',response:'xgb',outcomes:'simulation',wizard:'logistic',shap:'forest'}
export function buildLink(key,en){
 const u=new URL('../clinical/',import.meta.url)
 u.searchParams.set('layout',key)
 if(key==='outcomes')u.searchParams.set('example','outcomes')
 else u.searchParams.set('model','heart_'+models[key])
 u.searchParams.set('lang',en?'en':'zh')
 return u.href
}
export const liveLink=(k,en)=>new URL('./?view='+k+'&lang='+(en?'en':'zh'),import.meta.url).href
let validation
const memory=new Map()
export async function demo(key,en){
 const L=window.ResearchLayouts,t=(a,b)=>en?b:a
 const m=models[L.cleanKey(key)]
 if(!memory.has(m))memory.set(m,request(m==='simulation'?'simulation.json':'demos/'+m+'.json').catch(err=>{memory.delete(m);throw err}))
 const z=await memory.get(m)
 const settings={axis:'#265682',accent:'#ad4932',ink:'#152f43',en,layout:key,probe:0,marks:true,ordered:false}
 if(key==='outcomes'){
   const b=L.studyExample(z,en);Object.assign(b.options,settings)
   return b
 }
 if(!validation)validation=request('validation.json').catch(err=>{validation=null;throw err})
 const groups=(await validation)[z.revision]
 const spec={...z,stats:{...z.stats,...groups}}
 return {spec,options:{...settings,title:t('心脏病标签的分类模型','Heart disease classification'),timing:t('同一次检查','Same-visit measurements'),horizon:t('同期标签','Concurrent'),endpoint:t('冠状动脉疾病标签为阳性','Positive coronary disease label'),population:'UCI Cleveland · n = 303',citation:'UCI · 10.24432/C52P4X'}}
}
export async function downloadStudy(spec,options,kind){
 const A=globalThis.ResearchExport,C=globalThis.ResearchCalculator
 const files=await A.source(),payload=A.packageData(spec,options)
 const page=await A.makeHTML(payload,files)
 const data=kind==='html'?new Blob([page],{type:'text/html;charset=utf-8'}):A.github(page)
 C.download(data,'ResearchLab-'+options.layout+(kind==='html'?'.html':'-GitHub-Pages.zip'))
}
