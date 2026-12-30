import {resources,sources} from './gt-resources.mjs?v=ec74853b0a8b68'
import {sha,t} from './labkit.mjs?v=ec74853b0a8b68'
import {jStat,unzipSync,strFromU8} from './vendor/research.mjs'
import {need,number,uniq,range,bh,mean,sd,extent,total,toCSV} from './bio-parse.mjs?v=ec74853b0a8b68'
import {baseView} from './paper-frame.mjs?v=ec74853b0a8b68'
export const tissues=['Heart','Colon','Liver','Lung','Thyroid']
export const tissueName=(x,L=t)=>L(({Heart:'心脏',Colon:'结肠',Liver:'肝脏',Lung:'肺',Thyroid:'甲状腺',Local:'自有数据'})[x]||x,x)
export const labelsZH=['肾上腺','主动脉','冠状动脉','胫动脉','小脑','大脑皮层','乳腺','乙状结肠','横结肠','胃食管交界','食管黏膜','食管肌层','心房','心室','肝脏','肺','唾液腺','骨骼肌','胫神经','卵巢','胰腺','垂体','前列腺','非暴露皮肤','日晒皮肤','小肠','脾脏','胃','睾丸','甲状腺','子宫','阴道']
export const atlasName=(atlas,i,L=t)=>L(labelsZH[i]||atlas.tissues[i],atlas.tissues[i])
export const modes=['effect','cis','atlas','iso','local']
export const title=(k,L=t)=>L(...({effect:['五组织蛋白关联','Protein associations'],cis:['顺式 pQTL','Cis-pQTL'],atlas:['蛋白与 RNA','Protein and RNA'],iso:['异构体图谱','Isoform atlas'],local:['矩阵重算','Refit from matrices']})[k])
export const tang='https://github.com/tanglab/gtex-proteomics-public'
export const portal='https://gtexportal.org/home/downloads/egtex/proteomics'
export const studyRefs=[['eGTEx · GTEx Portal',portal],['Fang et al. · Cell','https://doi.org/10.1016/j.cell.2026.12.001'],['Fang · 20250215','https://doi.org/10.1101/2025.01.10.25320181'],['Tang Lab · e4abdcc',tang+'/tree/e4abdcc9fab62d994cd46224c0c4468c8f0b0b5b'],['ProMix','https://github.com/tanglab/ProMix'],['Jiang et al. · Cell','https://doi.org/10.1016/j.cell.2020.08.036']]
export const defaultOptions=()=>({...baseView(),symbol:'APOE',tissue:'Heart',alpha:.05,min:72,fit:'adjusted',se:'hc3',metric:'spearman',order:'protein',minPairs:8,cut:'q',enst:'',mark:5,excludeY:true})
export const sourceFiles=key=>sources.filter(s=>key==='atlas'||key==='iso'?s.name.includes('proteomics-data/'):s.name.includes('fang-paper/'))
export const srcURL=s=>'https://storage.googleapis.com/egtex/'+s.name
export const apiURL=s=>'https://storage.googleapis.com/storage/v1/b/egtex/o/'+encodeURIComponent(s.name)+'?alt=media&generation='+s.generation
const repo=new Map()
export async function reference(key){
 need(Object.hasOwn(resources,key),'没有该数据版本。','Unknown resource.')
 if(!repo.has(key))repo.set(key,(async()=>{
   const spec=resources[key],url=new URL('./samples/egtex-'+key+'.zip',import.meta.url);url.searchParams.set('v',spec.sha256.slice(0,12))
   const response=await fetch(url)
   need(response.ok,'无法读取数据，请稍后重试。','Could not load the resource. Please retry.')
   const bin=new Uint8Array(await response.arrayBuffer())
   need(bin.length===spec.bytes&&await sha(bin)===spec.sha256,'数据校验失败，请刷新。','Integrity check failed. Refresh the page.')
   return JSON.parse(strFromU8(unzipSync(bin)['atlas.json']))
 })().catch(e=>{repo.delete(key);throw e}))
 return repo.get(key)
}
export function makeSource(key,a){
 const dict=new Map()
 for(const x of a.rows){
   for(const label of [x[0],...(key==='cis'?[]:[x[1]]),...(key==='iso'?[x[2]]:[])]){
    const name=String(label).toUpperCase()
    if(!dict.has(name))dict.set(name,[])
    if(!dict.get(name).includes(x))dict.get(name).push(x)
   }
 }
 return {...a,dict}
}
const built=new Map()
export async function inputs(mode,local=null){
 if(mode==='local'){
   need(local,'请先载入矩阵。','Load matrices first.')
   return {sets:[makeSource('local',local)],mode}
 }
 need(modes.includes(mode),'未知视图。','Unknown view.')
 const load=async(type,k)=>{
  if(!built.has(k))built.set(k,makeSource(type,await reference(k)))
  return built.get(k)
 }
 if(mode==='atlas'||mode==='iso')return {sets:[await load(mode,mode==='atlas'?'tissue':'isoform')],mode}
 const sets=await Promise.all(tissues.map(t=>load('effect','protein-'+t)))
 const scans=mode==='cis'?await Promise.all(tissues.map(t=>load('cis','cis-'+t))):null
 return {sets,scans,mode}
}
export const nameKey=s=>String(s||'').trim().toUpperCase().replace(/^(ENS[GT]\d+)\.\d+$/,'$1')
export const queryNames=data=>{
 const names=new Set()
 for(const a of data.sets)for(const q of a.dict.keys())names.add(q)
 return [...names].sort()
}
function adjust(rows,alpha){
 const q=bh(rows.map(s=>s.pre))
 for(let i=0;i<rows.length;i++){rows[i].q=q[i];rows[i].hit=q[i]<=alpha}
 return rows
}
const CI=new Map()
function t95(df){
 if(!CI.has(df))CI.set(df,jStat.studentt.inv(.975,df))
 return CI.get(df)
}
function estimates(a,v){
 const family=[]
 const ni=range(v.min,3,200000,true,'N')
 const ex=[0,0,0]
 for(const raw of a.rows){
   if(v.excludeY&&/^y$/i.test(String(raw[2]).replace(/^chr/i,''))){ex[0]++;continue}
   if(raw[5]<ni){ex[1]++;continue}
   const fit=raw[v.fit==='crude'?8:9]
   if(!fit){ex[2]++;continue}
   const [b,se0,p0,df,hc,hcp,std]=fit
   const [se,p]=v.se==='hc3'?[hc,hcp]:[se0,p0]
   if(!(se>0)||!Number.isFinite(p)||df<1){ex[2]++;continue}
   const w=t95(df)*se
   family.push({sym:raw[0],id:raw[1],chr:raw[2],n:raw[5],beta:b,se,p,pre:p,df,lo:b-w,hi:b+w,std,raw})
 }
 adjust(family,v.alpha)
 return {source:a,tissue:a.tissue,ex,family,n:family.length,hits:family.filter(x=>x.hit).length}
}
export function proteinResults(data,v){
 const local=data.mode==='local',key=nameKey(v.symbol)
 const sets=data.sets.map(a=>{
   const r=estimates(a,v),all=a.dict.get(key)||[]
   need(all.length<=1,'符号重名，请按 Ensembl ID 精确选择。','Ambiguous symbol. Specify an Ensembl ID.')
   const raw=all[0]
   return {...r,raw,feature:raw&&r.family.find(q=>q.raw===raw)}
 })
 const focus=local?sets[0]:sets.find(z=>z.tissue===v.tissue)
 need(focus&&sets.some(z=>z.raw),'本研究中未测得该蛋白，请从候选中选择。','Protein not in this release. Select a matching feature.')
 const symbol=sets.find(z=>z.raw).raw[0]
 const fields=['tissue','symbol','gene','chr','n','beta','se','residual_df','lo95','hi95','p','q_BH','beta_x_sd','pass']
 const row=(t,q)=>[t,q.sym,q.id,q.chr,q.n,q.beta,q.se,q.df,q.lo,q.hi,q.p,q.q,q.std,+q.hit]
 const overview=[fields,...sets.map(s=>s.feature?row(s.tissue,s.feature):[s.tissue,symbol,s.raw?.[1],s.raw?.[2],s.raw?.[5],...Array(9).fill(null)])]
 const qc=[['tissue','columns','measured','chrY_excluded','low_n','invalid_fit','family','pass'],...sets.map(s=>[s.tissue,s.source.n,s.source.total,...s.ex,s.n,s.hits])]
 const strata=[['tissue','symbol','code','n','min','q25','median','q75','max','mean','sd'],...sets.flatMap(s=>s.raw?[0,1].map(i=>[s.tissue,symbol,i,...s.raw[6+i]]):[])]
 return {kind:data.mode,local,symbol,sets,focus,table:[fields,...focus.family.map(q=>row(focus.tissue,q))],tables:{selected:overview,quality:qc,strata},getAll:()=>[fields,...sets.flatMap(s=>s.family.map(q=>row(s.tissue,q)))]}
}
function cisEntry(z){
 const [sym,left,right,m,snp,chrom,bp,allele,n,b,stat,p,tie,dots]=z
 return {sym,left,right,m,snp,chrom,bp,allele,n,b,stat,p,tie,dots,pre:Math.min(1,p*m)}
}
export function cisResults(data,v){
 const key=nameKey(v.symbol),genome=data.sets.find(q=>q.dict.has(key))?.dict.get(key)?.[0]
 const symbol=genome?.[0]||key
 const sets=data.scans.map((s,i)=>{
   const family=adjust(s.rows.map(cisEntry),v.alpha),feature=family.find(q=>q.sym.toUpperCase()===symbol.toUpperCase())
   return {source:s,tissue:s.tissue,feature,gene:data.sets[i].dict.get(nameKey(symbol))?.[0],family,n:family.length,hits:family.filter(x=>x.hit).length}
 })
 const focus=sets.find(a=>a.tissue===v.tissue)
 need(focus&&sets.some(s=>s.feature),'此蛋白没有公开顺式检验记录。请更换基因。','No published cis test for this feature. Select another protein.')
 const f=focus.feature
 const bins=[]
 if(f)for(let i=0;i<f.dots.length;i+=3){
   const [pos,p,n]=f.dots.slice(i,i+3),from=Math.floor(pos/focus.source.bin)*focus.source.bin
   bins.push({pos,p,n,from,end:from+focus.source.bin-1})
 }
 const fields=['tissue','gene_name','chr','lead_hg38','bp','A1','n','beta','stat','p_nominal','valid_tests','p_bonferroni','q_BH_gene','tied_minimum']
 const row=(t,q)=>[t,q.sym,q.chrom,q.snp,q.bp,q.allele,q.n,q.b,q.stat,q.p,q.m,q.pre,q.q,q.tie]
 const overview=[fields,...sets.filter(q=>q.feature).map(s=>row(s.tissue,s.feature))]
 const regional=[['chr','bin_start','bin_end','records','best_bp','p_min'],...bins.map(q=>[f.chrom,q.from,q.end,q.n,q.pos,q.p])]
 const qc=[['tissue','pairs','excluded','features','pass'],...sets.map(q=>[q.tissue,q.source.pairs,q.source.missing,q.n,q.hits])]
 return {kind:'cis',symbol,sets,focus,bins,table:[fields,...focus.family.map(q=>row(focus.tissue,q))],tables:{selected:overview,bins:regional,quality:qc},getAll:()=>[fields,...sets.flatMap(s=>s.family.map(q=>row(s.tissue,q)))]}
}

function rank(a){
 const s=a.map((v,i)=>({v,i})).sort((x,y)=>x.v-y.v),r=Array(a.length)
 let l=0
 while(l<s.length){
    let h=l+1;while(h<s.length&&s[h].v===s[l].v)h++
    for(let i=l;i<h;i++)r[s[i].i]=(h+l+1)/2
    l=h
 }
 return r
}
export function correlation(a,b){
 const u=mean(a),v=mean(b)
 let xx=0,yy=0,xy=0
 for(let i=0;i<a.length;i++){
  xx+=(a[i]-u)**2;yy+=(b[i]-v)**2;xy+=(a[i]-u)*(b[i]-v)
 }
 if(!(xx>0&&yy>0))return null
 return Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy)))
}
function standardized(a){
 const vals=a.filter(x=>x!=null),mu=mean(vals),s=sd(vals)
 return a.map(x=>x==null||!s?null:(x-mu)/s)
}
const valid=x=>Number.isFinite(x)
function describe(a){
 const [sym,gene,info,prot,rna]=a
 const ok=prot.map((x,i)=>valid(x)&&valid(rna?.[i])?i:-1).filter(j=>j>=0)
 const p=ok.map(i=>prot[i]),r=ok.map(i=>rna[i])
 return {sym,gene,info,n:ok.length,pearson:ok.length>2?correlation(p,r):null,spearman:ok.length>2?correlation(rank(p),rank(r)):null,raw:a}
}
const summaryCache=new WeakMap()
export function across(data,v){
 const s=data.sets[0],iso=data.mode==='iso',key=nameKey(v.symbol)
 const min=range(v.minPairs,3,32,true,'N')
 if(!summaryCache.has(s))summaryCache.set(s,s.rows.map(describe))
 const all=summaryCache.get(s)
 const exact=s.dict.get(key)||[]
 need(exact.length,'此研究没有这个标识符，请按名称或编号选择。','This identifier is absent. Try an available symbol or ID.')
 const group=iso?s.dict.get(nameKey(exact[0][1]))||exact:exact
 need(iso||group.length===1,'名称对应多个基因，请指定 Ensembl ID。','Ambiguous gene symbol. Specify the Ensembl ID.')
 const chosen=iso?group.find(x=>x[2]===key)||group.find(q=>q[2]===v.enst)||exact.slice().sort((a,b)=>describe(b).n-describe(a).n)[0]:exact[0]
 const {sym:symbol,gene,info,n,pearson,spearman}=all.find(z=>z.raw===chosen)
 const a=chosen[3],b=chosen[4]||s.tissues.map(()=>null),az=standardized(a),bz=standardized(b)
 const family=all.filter(x=>x.n>=min&&valid(x[v.metric])).slice().sort((a,b)=>b[v.metric]-a[v.metric])
 const rankIndex=family.findIndex(q=>q.raw===chosen)
 const profile=s.tissues.map((name,i)=>({i,name,p:a[i],r:b[i],zp:az[i],zr:bz[i],dz:valid(az[i])&&valid(bz[i])?az[i]-bz[i]:null}))
 const sortValue=a=>v.order==='rna'?a.r:v.order==='diff'?a.dz==null?null:Math.abs(a.dz):a.p
 if(v.order!=='source')profile.sort((a,b)=>(sortValue(b)??-Infinity)-(sortValue(a)??-Infinity)||a.i-b.i)
 const byTissue=[['tissue',iso?'protein_TS':'protein_median',iso?'RNA_TS':'RNA_median','protein_z','RNA_z','difference_z'],...profile.map(q=>[q.name,q.p,q.r,q.zp,q.zr,q.dz])]
 const table=[['symbol','gene',iso?'transcript':'name','paired_tissues','spearman','pearson'],...family.map(x=>[x.sym,x.gene,x.info,x.n,x.spearman,x.pearson])]
 const stats=[['symbol','gene','transcript','paired_tissues','spearman','pearson','score_reported'],[symbol,gene,iso?info:'',n,spearman,pearson,rankIndex>=0]]
 const tables={selected:stats,tissues:byTissue}
 if(iso)tables.isoforms=[table[0],...group.map(x=>{const q=describe(x);return [q.sym,q.gene,q.info,q.n,q.spearman,q.pearson]})]
 const high=profile.filter(q=>valid(q.p)).sort((a,b)=>b.p-a.p)[0]
 const rho=rankIndex<0?null:chosen&&family[rankIndex][v.metric]
 return {kind:data.mode,source:s,symbol,gene,info,n,pearson,spearman,profile,iso,group,family,table,tables,high,rho,rankIndex,min}
}
export function analyze(data,options={}){
 const v={...defaultOptions(),...options}
 v.alpha=range(v.alpha,.0000000001,1,false,'FDR')
 need(['crude','adjusted'].includes(v.fit)&&['ols','hc3'].includes(v.se)&&['spearman','pearson'].includes(v.metric),'模型设置无效。','Invalid model settings.')
 const r=data.mode==='cis'?cisResults(data,v):['atlas','iso'].includes(data.mode)?across(data,v):proteinResults(data,v)
 return {mode:data.mode,v,r}
}
export function goJob(r,key){
 const ss=key==='down'?r.focus.family.filter(q=>q.hit&&q.beta<0):key==='up'?r.focus.family.filter(q=>q.hit&&q.beta>0):r.focus.family.filter(q=>q.hit)
 need(ss.length,'当前阈值下没有可传递的结果。','No genes passed the selected threshold.')
 return {kind:'go',input:{text:'',query:ss.map(q=>q.sym).join('\n'),universe:r.focus.family.map(q=>q.sym).join('\n'),sim:!!(r.local&&r.focus.source.sim),label:(r.local?'Local':'eGTEx')+' · '+r.focus.tissue+' · '+key,mode:'human',species:'Homo sapiens'}}
}
export function overlapJob(r){
 const picked=r.sets.map(s=>[s.tissue,s.family.filter(q=>q.hit)]).filter(q=>q[1].length)
 need(picked.length>1,'至少两个组织需要有通过阈值的蛋白。','Two or more tissues must have hits.')
 return {kind:'venn',input:{text:toCSV([['set','member'],...picked.flatMap(([t,a])=>a.map(q=>[t,q.sym]))]),label:'eGTEx · '+r.kind+' · '+picked.length+' tissues'}}
}
export function heatJob(r){
 const rows=r.profile.filter(q=>q.zp!=null&&q.zr!=null)
 need(rows.length>=2,'共同测得的组织不足。','Not enough paired tissues.')
 return {kind:'heat',input:{text:toCSV([['tissue','Protein','RNA'],...rows.map(q=>[q.name,q.zp,q.zr])]),z:true,label:'Jiang et al. · '+(r.iso?r.info:r.symbol)},options:{cluster:'none',scale:'given',maxRows:rows.length}}
}


