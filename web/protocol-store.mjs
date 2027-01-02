import {moduleLabels as labels} from './module-labels.mjs?v=e268544052fa96'
import {sha} from './labkit.mjs?v=e268544052fa96'
export const label=(key,t)=>labels[key]?t(...labels[key]):key
export let bookPromise=null
export function protocols(){
 if(!bookPromise)bookPromise=fetch(new URL('./standards.json?v=e268544052fa96',import.meta.url)).then(v=>{if(!v.ok)throw Error('standards.json?v=e268544052fa96');return v.json()}).catch(e=>{bookPromise=null;throw e})
 return bookPromise
}
export function current(){
 if(document.body?.dataset.page==='clinical'){
    const p=new URLSearchParams(location.search)
    return p.has('tune')?'tuning':['stack','deep'].includes(p.get('new'))?p.get('new'):'nomogram'
 }
 const [r,k]=location.hash.slice(1).split('/')
 if((r==='clinic'||r==='models')&&k==='tabpfn')return 'tabpfn'
 if(r==='population')return k==='map'?'burden':k==='trends'?'gbdpub':'gbd'
 if(['plan','result'].includes(r))return task||''
 if(r==='open'&&Object.hasOwn(labels,k))return k
 return Object.hasOwn(labels,r)?r:''
}
const checks=new Map(),events=[]
let task='',counter=0
export const journal=()=>events.slice()
export function checkset(key){
 if(!checks.has(key))checks.set(key,{caseLabel:'',responses:{},modified:null,run:null})
 return checks.get(key)
}
export function answered(item,idx){
 const val=item.responses[idx]
 return val?.state==='done'||(val?.state==='na'&&!!val.note?.trim())
}
export function amend(key,i,values){
 const o=checkset(key)
 if(i<0)o.caseLabel=values.caseLabel
 else o.responses[i]={...o.responses[i],...values}
 o.modified=new Date().toISOString()
}
const allowed=new Set(['fit','run','batch','export','extract','compare','build','project','evaluate','reduce','assign','predict','query','apply','compose','paper','pptx','pdf','png','svg','kit'])
const counts=['n','cases','k','n_common','used','n_samples','n_cells','n_genes','n_spots','invalid','excluded','subjects','included','events','rows','columns','n_test','n_train','omitted','n_excluded','n_included','n_people','n_clusters','nucleus_count','nuclei','cells','spots','samples','genes','nuisance_folds']
const named=['method','engine','algorithm','measure','metric','model','mode','family','estimator','layout','language','contrast','template']
const agentKeys=new Set(['stats','clinical','advanced','survival','rna'])
const aliases={paperagent:'paperagent',cells:'genes',pathomics:'pathomics',burden:'burden'}
export function record(path,input={},result={}){
 // A short whitelist only. Never store uploaded files, free text, codes attached
 // to subjects, unaggregated data, API calls, full URLs or unrestricted JSON.
 if(typeof path!=='string'||!path||!result||typeof result!=='object')return
 let [key,action]=path.split('/')
 if(path==='plan'&&agentKeys.has(result.agent)){task=result.agent;return}
 if(key==='results'&&agentKeys.has(result.agent)){task=result.agent;return}
 if(key==='run'&&task){key=task;action='run'}
 const from=current()
 if(key==='cells')key=from==='spatial'?'spatial':'genes'
 if(key==='pathomics'&&from==='ihc')key='ihc'
 if(key==='burden'&&from==='gbdpub')key='gbdpub'
 if(key==='meta'&&from==='review')key='review'
 if(key==='clinical'&&['nomogram','tuning','stack','deep'].includes(from))key=from
 if(!Object.hasOwn(labels,key)||!allowed.has(action))return
 const meta={},config=input?.config||input?.params||input||{}
 for(const field of counts){
    const v=result[field]??result.summary?.[field]
    if(Number.isSafeInteger(v)&&v>=0&&v<1e10)meta[field]=v
 }
 for(const field of named){
    const v=result[field]??config[field]
    if(typeof v==='string'&&/^[a-zA-Z0-9_\- +/.,·]{1,70}$/.test(v))meta[field]=v
 }
 if(result.demo===true||result.sim===true)meta.example=true
 if(Array.isArray(result.warnings))meta.warning_count=result.warnings.length
 if(Array.isArray(result.issues))meta.issue_count=result.issues.length
 if(Array.isArray(result.panels))meta.panels=result.panels.length
 const event={seq:++counter,key,action,at:new Date().toISOString(),meta}
 events.push(event)
 if(events.length>100)events.shift()
 const check=checkset(key)
 if(['run','fit','batch','compare','reduce','project','assign','apply','build','evaluate','extract'].includes(action)&&!(key==='poster'&&action==='project')){
    if(Object.keys(check.responses).length){
      // Keep text for the new revision but reset old sign-offs, with a visible warning.
      for(const item of Object.values(check.responses))item.state='pending'
      check.rerun=true
    }
    check.run=event.seq
 }
 return event
}
export const auditRecord=(path,input,result)=>{try{record(path,input,result)}catch{ /* Optional audit cannot interrupt computation. */ }}
export async function auditFile(key){
 const doc=await protocols(),rest=doc.catalog[key]
 if(!rest)throw Error('Unknown procedure')
 const payload={key,label:doc.names[key],study:checkset(key),items:rest.items,limit:rest.limit,references:rest.refs.map(k=>doc.references[k]),events:events.filter(e=>e.key===key)}
 return JSON.stringify({schema:'ResearchLab.audit/1',payload,checksum:await sha(JSON.stringify(payload))},null,2)
}
export async function loadAudit(s,key){
 const data=JSON.parse(s),doc=await protocols(),p=data.payload
 if(data.schema!=='ResearchLab.audit/1'||p?.key!==key||await sha(JSON.stringify(p))!==data.checksum||JSON.stringify(p.items)!==JSON.stringify(doc.catalog[key]?.items))throw Error('Revision, method or checksum mismatch')
 const out={caseLabel:String(p.study.caseLabel||'').slice(0,130),responses:{},modified:new Date().toISOString(),run:null,imported:true}
 p.items.forEach((_,i)=>{
   const q=p.study.responses?.[i]
   if(q&&['pending','done','na','query'].includes(q.state||'pending'))out.responses[i]={state:q.state||'pending',note:String(q.note||'').slice(0,1400)}
 })
 // An imported declaration must never masquerade as a fresh verification.
 checks.set(key,out)
}
export const methodology=()=>['legends','text','acl','statjs','olli','alt']

