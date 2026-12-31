import {parseCSV,t,sha} from './labkit.mjs?v=fcb0b43d787f82'
import {effect,measures} from './review-core.mjs?v=fcb0b43d787f82'
export const keys={
 binary:['event_t','n_t','event_c','n_c'],
 continuous:['mean_t','sd_t','n_t','mean_c','sd_c','n_c'],
 ci:['estimate','lower','upper'],generic:['effect','se']
}
export const schema='researchlab.systematic-review.v2'
export const fields=['study','cohort','metric','format','group','moderator','outcome','time','doi','pmid','risk','page','quote','record',...new Set(Object.values(keys).flat())]
export const str=(v,cap=1600)=>String(v??'').replace(/\u0000/g,'').trim().slice(0,cap)
export const clean=s=>str(s,3000000).normalize('NFKC').replace(/[ \n\r\t]+/g,' ').trim()
const tag=(s,k)=>s.match(new RegExp('(?:^|\\n)'+k+'\\s*-\\s*([^\\n]+)','i'))?.[1]?.trim()||''
const bib=(s,k)=>s.match(new RegExp('\\b'+k+'\\s*=\\s*[{"]([^"}]+)','i'))?.[1]?.trim()||''
const doi=s=>(s.match(/10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i)?.[0]||'').replace(/[.,;]$/,'').toLowerCase()
export const uuid=()=>crypto.randomUUID()
const nword='[-+−]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:e[-+]?\\d+)?'
const val=x=>Number(String(x).replace('−','-'))
const ratioRE=new RegExp('(\\b(?:RR|OR|HR|MD|SMD|hazard ratio|odds ratio|risk ratio|relative risk|mean difference)\\b|危险比|优势比|风险比|均数差)\\s*(?:[=:：]|was|为|of)?\\s*('+nword+')\\s*(?:[,;:]?\\s*[\\[(]?\\s*95\\s*%\\s*(?:CI|confidence interval|置信区间)(?:\\s*(?:was|of|为))?\\s*[:,=：]?\\s*[\\[(]?)\\s*('+nword+')\\s*(?:to|至|–|—|,|;|~|−|-)\\s*('+nword+')','gi')
const eventRE=/\b(\d{1,8})\s*\/\s*(\d{1,8})\s*(?:vs\.?|versus|compared with|对比|相比|比|对|与|和|、)\s*(\d{1,8})\s*\/\s*(\d{1,8})\b/gi
const meansRE=new RegExp('('+nword+')\\s*±\\s*('+nword+')\\s*\\(?n\\s*=\\s*(\\d+)\\)?\\s*(?:vs\\.?|versus|与|对)\\s*('+nword+')\\s*±\\s*('+nword+')\\s*\\(?n\\s*=\\s*(\\d+)','gi')
function label(s){
 const word=s.toLowerCase()
 return ({'hazard ratio':'HR','odds ratio':'OR','risk ratio':'RR','relative risk':'RR','mean difference':'MD','危险比':'HR','优势比':'OR','风险比':'RR','均数差':'MD'})[word]||s.toUpperCase()
}
function snippet(s,m){
 const l=Math.max(0,m.index-92),r=Math.min(s.length,m.index+m[0].length+96)
 const start=Math.max(l,s.lastIndexOf('。',m.index)+1,s.lastIndexOf('. ',m.index)+1)
 return s.slice(start,r).trim()
}
export function propose(pages,protocol){
 const found=[]
 for(const [i,raw] of pages.entries()){
   const s=clean(raw)
   for(const [format,exp] of [['ci',ratioRE],['binary',eventRE],['continuous',meansRE]]){
      for(const m of s.matchAll(exp)){
        const data={format,page:String(i+1),quote:snippet(s,m),record:'text'}
        if(format==='ci')Object.assign(data,{metric:label(m[1]),estimate:val(m[2]),lower:val(m[3]),upper:val(m[4])})
        else{
          data.metric=format==='binary'?(['RR','OR','RD'].includes(protocol.metric)?protocol.metric:'RR'):protocol.metric==='SMD'?'SMD':'MD'
          keys[format].forEach((k,j)=>data[k]=val(m[1+j]))
        }
        found.push(data)
        if(found.length===80)return found
      }
   }
 }
 const rank=z=>Number(z.metric===protocol.metric)*4+Number(mentions(z.quote,protocol.time))*2+Number(mentions(z.quote,protocol.outcome))
 return found.sort((a,b)=>rank(b)-rank(a))
}
export const terms=s=>str(s).split(/[;；,，|\n]/).map(a=>a.trim().toLowerCase()).filter(Boolean)
function mentions(text,words){return terms(words).some(k=>clean(text).toLowerCase().includes(k))}
export function initialScreen(doc,protocol){
 const headline=doc.study+' '+(doc.abstract||doc.pages[0]||'').slice(0,4200),content=doc.pages.join('\n')
 function step(text){
   const matches=terms(protocol.include).filter(k=>mentions(text,k))
   const exclusion=terms(protocol.exclude).filter(k=>mentions(text,k))
   const hit=['population','intervention','comparator','outcome','design','time'].filter(k=>mentions(text,protocol[k]))
   const review=/\b(systematic review|meta[- ]analysis|review protocol|editorial|letter to the editor|correction to)\b|系统评价|荟萃分析|勘误/i.test(doc.study)
   return {matches,exclusion,hit,review,priority:Math.min(1,(hit.length+matches.length)/Math.max(1,terms(protocol.include).length+['population','intervention','comparator','outcome','design','time'].filter(k=>protocol[k]).length))}
 }
 return {title:step(headline),text:step(content)}
}
export function study(input,protocol){
 const study=str(input.study,300)||t('未命名材料','Untitled report')
 const pages=(input.pages||[]).map(p=>str(p,1500000))
 const candidates=pages.length?propose(pages,protocol):[]
 const fmt=input.format||candidates[0]?.format||'ci'
 const id=uuid()
 let a={id,study,metric:protocol.metric,format:fmt,cohort:study,group:'',moderator:'',doi:doi(str(input.doi)||pages[0]||''),pmid:str(input.pmid,12).replace(/\D/g,''),risk:'unassessed',page:'',quote:'',outcome:'',time:'',record:pages.length?'text':'structured',...candidates[0]}
 for(const k of fields)if(input[k]!==undefined&&input[k]!==null&&input[k]!=='')a[k]=str(input[k],k==='quote'?4000:300)
 return {...a,id,pages,abstract:str(input.abstract,7000),candidates,source:str(input.source||'',180),hash:str(input.hash||'',64),row:input.row||0,review:'pending',reason:'',reviewer:'',verified:false,domains:{},revision:1,record:input.record||a.record,ballot:null,override:'',original:input.original||null}
}
export const norm=s=>str(s).toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g,'')
export function duplicate(r,all){
 const same=(a,b)=>a&&b&&norm(a)===norm(b)
 return all.find(s=>same(s.doi,r.doi)||same(s.pmid,r.pmid)||same(s.study,r.study)&&(!r.doi||!s.doi)||s.hash&&r.hash===s.hash&&r.row===s.row)
}
export function critic(r,p,items=[]){
 const hard=[],soft=[],add=(code,cn,en,block=false)=>(block?hard:soft).push({code,note:t(cn,en)})
 if(!r.study.trim()||!r.cohort.trim())add('cohort','请补全研究名与队列标识。','Supply a study and cohort ID.',true)
 if(r.metric!==p.metric)add('metric','效应类型与方案不一致。','The effect type differs from the protocol.',true)
 const common=items.find(s=>s.id!==r.id&&s.review==='include'&&norm(s.cohort)===norm(r.cohort))
 if(common)add('shared','另一条已纳入记录使用同一队列。','Another included study has this cohort.',true)
 if(r.record==='text'){
   const page=Number(r.page),quote=clean(r.quote)
   const content=Number.isInteger(page)&&page>=1?clean(r.pages[page-1]||''):''
   if(quote.length<6||!content.includes(quote))add('source','摘录未在指定页找到，请复制原文。','Quote not found on the chosen page. Copy the source text.',true)
   const values=[...quote.replace(/[−]/g,'-').matchAll(/(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?/gi)].map(m=>Number(m[0]))
   if((keys[r.format]||[]).some(k=>!values.includes(Math.abs(Number(r[k])))))add('literal','摘录未覆盖所有数值，请核对小数点、符号和单位。','One or more numbers are absent from the quote. Check signs, units and decimals.')
   if(!r.pages[0]?.trim()&&!content)add('empty','没有可核对的原文。','No source text available.',true)
   if(p.time&&!mentions(quote,p.time))add('window','摘录未含方案随访时间，请核对其他页。','The protocol follow-up window is missing from this excerpt.')
   if(p.outcome&&!mentions(quote,p.outcome))add('endpoint','摘录未含目标结局，请检查上下文。','The endpoint was not matched in this excerpt.')
   if(r.candidates.length>1)add('multiple','存在多个候选结果，需明确选择依据。','More than one candidate was found. Record the selection rationale.')
 }else{
   if(!r.quote?.trim()||!r.page?.trim())add('locator','缺少数据行或原文位置。','Add the source row or page and extract.',true)
   if(r.original&&Object.entries(r.original).some(([k,v])=>String(r[k]??'')!==String(v??'')))add('changed','数据与初始导入值不同，请注明更正依据。','The imported values changed. Document the correction.')
 }
 if(r.outcome&&p.outcome&&!mentions(r.outcome,p.outcome))add('different','记录结局和目标结局不匹配。','Outcome differs from the protocol.')
 if(p.time&&r.time&&!mentions(r.time,p.time))add('follow-up','记录时间与方案时间不匹配。','Recorded follow-up differs from the protocol.')
 if(r.ballot){
    const b=r.ballot
    if(b.decision!=='include'||b.metric!==r.metric||b.format!==r.format||(keys[r.format]||[]).some(k=>String(b[k]??'')!==String(r[k]??''))||b.cohort!==r.cohort||b.time!==r.time||b.outcome!==r.outcome)add('conflict','独立复核结果不一致，须裁决。','Independent review conflicts with the current decision or extraction.')
 }
 let calc=null
 try{
    calc=effect(r,p.metric)
    if(calc.warning)add('ci','点估计偏离置信区间中点，请核对原尺度与 95% 口径。','The estimate is off-centre in its CI. Verify the scale and 95% level.')
    if(calc.corrected)add('continuity','零格触发四格各加 0.5 的连续性校正。','Zero cell detected. A 0.5 correction applies to all four cells.')
 }catch(e){add('numbers',e.message,e.message,true)}
 return {hard,soft,calc}
}
export function policy(row,protocol,items){
 const reasons=critic(row,protocol,items)
 if(!row.verified||!row.reviewer?.trim())return t('需具名人工核对来源、方向和随访。','Add a reviewer and confirm the source, direction and follow-up.')
 if(protocol.dual&&(!row.ballot||!row.ballot.reviewer||norm(row.ballot.reviewer)===norm(row.reviewer)))return t('当前方案要求另一位复核人提供独立判定。','The protocol requires a second reviewer with a different name.')
 if(row.review==='exclude'){
   if(!row.reason?.trim())return t('排除须填写理由。','Give a reason for exclusion.')
   if(row.ballot&&row.ballot.decision!=='exclude'&&!row.override?.trim())return t('请裁决两次筛选意见的分歧。','Adjudicate the screening conflict.')
   return ''
 }
 if(row.review!=='include')return t('此材料尚在待审队列。','Review pending.')
 if(reasons.hard.length)return reasons.hard[0].note
 if(reasons.soft.length&&!row.override?.trim())return t('请为需复核项填写裁决依据。','Explain the flagged issues before inclusion.')
 if(protocol.biasRequired&&(!['low','concerns','high','critical'].includes(row.risk)||!row.biasNote?.trim()||!['selection','deviation','missing','measurement','reporting'].every(k=>row.domains?.[k]&&row.domains[k]!=='unassessed')))return t('方案要求逐域偏倚判断、总评和依据。','The protocol requires domain ratings, an overall judgement and a reason.')
 return ''
}
export function fromText(text,filename,protocol){
 const s=String(text).replace(/\r\n?/g,'\n').trim(),ext=filename.toLowerCase().split('.').pop()
 if(['csv','tsv'].includes(ext)){
   const rows=parseCSV(s)
   return rows.map((r,i)=>{
      const name=str(r.study||r.title||r.Title,280)
      if(!name)throw Error(t('缺少 study 或 title 列。','Add a study or title field.'))
      const format=str(r.format)||(['binary','continuous','ci','generic'].find(k=>keys[k].every(y=>r[y]!=null&&r[y]!=='')))
      if(!format)return {study:name,pages:[name+'\n'+(r.abstract||r.Abstract||'')],abstract:r.abstract||r.Abstract,doi:r.doi||r.DOI,pmid:r.pmid||r.PMID,record:'text',row:i+2}
      if(!Object.hasOwn(keys,format))throw Error(t('未知数据类型。','Invalid effect format.'))
      const values=Object.fromEntries(keys[format].map(k=>[k,str(r[k],50)]))
      return {study:name,cohort:r.cohort||name,metric:r.metric||(format==='generic'?'GEN':protocol.metric),group:r.group,moderator:r.moderator,time:r.time,outcome:r.outcome,doi:r.doi,pmid:r.pmid,format,...values,original:values,record:'structured',row:i+2,page:String(i+2),quote:r.quote||[name,...Object.entries(values).map(e=>e.join('='))].join(' · ')}
   })
 }
 if(ext==='json'&&s.startsWith('{')){
   const j=JSON.parse(s),list=j?.resultList?.result
   if(!Array.isArray(list))throw Error(t('请导入 Europe PMC 检索 JSON，项目请用恢复按钮。','Use Europe PMC JSON or restore a project separately.'))
   return list.map((o,i)=>{
     const abstract=str(o.abstractText,15000).replace(/<[^>]*>/g,' ')
     return {study:o.title,doi:o.doi,pmid:o.pmid||((o.source==='MED')?o.id:''),pages:[[o.title,o.authorString,abstract].join('\n')],abstract,record:'text',row:i+1}
   })
 }
 if(ext==='bib'||/^@\w+\s*\{/i.test(s))return s.split(/(?=^@\w+\s*\{)/m).filter(x=>bib(x,'title')).map((x,i)=>({study:bib(x,'title'),doi:bib(x,'doi'),pages:[x],abstract:bib(x,'abstract'),record:'text',row:i+1}))
 if(['ris','nbib','enw'].includes(ext)||/^(?:PMID|TY)\s*-/m.test(s)){
   const s2=s.replace(/\n[ \t]{3,}(?=\S)/g,' ')
   return s2.split(/\n(?=(?:PMID|TY)\s*-)/g).filter(x=>/\b(?:PMID|TY)\s*-/.test(x)).map((x,i)=>({study:tag(x,'TI')||tag(x,'T1')||tag(x,'CT')||('PMID '+tag(x,'PMID')),doi:doi(x),pmid:tag(x,'PMID')||tag(x,'AN').replace(/[^\d]/g,''),pages:[x],abstract:tag(x,'AB')||tag(x,'N2'),record:'text',row:i+1}))
 }
 return s.split(/\n\s*---+\s*\n/).map(x=>x.trim()).filter(Boolean).map((x,i)=>({study:x.split('\n')[0].slice(0,165),doi:doi(x),pages:x.split(/\f|\n\s*(?:===+|---\s*page\s*---)\s*\n/i),record:'text',row:i+1}))
}
export async function readPDF(bytes){
 const PDF=await import('./vendor/pdf.min.mjs')
 PDF.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href
 const task=PDF.getDocument({data:bytes.slice(),isEvalSupported:false,useWorkerFetch:false,disableFontFace:true,useWasm:false,disableAutoFetch:true})
 const pdf=await task.promise,pages=[]
 try{
   if(pdf.numPages>300)throw Error(t('单篇最多 300 页。','Limit each paper to 300 pages.'))
   for(let i=1;i<=pdf.numPages;i++){
      const page=await pdf.getPage(i)
      const {items}=await page.getTextContent()
      pages.push(items.map(o=>o.str+(o.hasEOL?'\n':' ')).join(''))
      page.cleanup()
   }
   if(pages.join('').trim().length<25)throw Error(t('该 PDF 未识别到文字，请先对扫描件做 OCR 并核对。','No text layer found. Run OCR and verify the scan.'))
   return pages
 }finally{await pdf.destroy()}
}
export async function importSource(file,protocol){
 if(file.size>25*1024**2)throw Error(t('每份材料最多 25 MB。','Limit each input to 25 MB.'))
 const data=new Uint8Array(await file.arrayBuffer()),hash=await sha(data)
 const input=file.name.toLowerCase().endsWith('.pdf')?[{study:file.name.replace(/\.pdf$/i,''),record:'text',pages:await readPDF(data)}]:fromText(new TextDecoder().decode(data),file.name,protocol)
 if(input.length>900)throw Error(t('请每次导入不超过 900 条题录。','Import up to 900 citations per batch.'))
 return input.map(i=>study({...i,source:file.name,hash},protocol))
}
