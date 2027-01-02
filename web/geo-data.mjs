import {t,h,sha,csv,parseCSV,utf8} from './labkit.mjs?v=e268544052fa96'
import {sendTo} from './handoffs.mjs?v=e268544052fa96'

const path=name=>new URL('./samples/'+name,import.meta.url)
export const seriesURL=code=>'https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc='+encodeURIComponent(code)
const ok=(x,a,b)=>{if(!x)throw Error(t(a,b))}
const unique=a=>[...new Set(a)]
export function geoKey(name){
 const v=name.trim().toUpperCase()
 ok(/^GSE[1-9]\d{0,8}$/.test(v),'登录号应形如 GSE79768。','Enter a series such as GSE79768.')
 return v
}
export const regions={
 GSE79768:['paired','left','right','af','sr'],GSE66360:['discovery','validation'],GSE10072:['matched'],GSE52778:['airway'],GSE60450:['luminal','basal','pLuminal','pBasal'],GSE45827:['basalA','basalB','her2A','luminalAB','basalNormal']
}
export const subjectKey='subject'
export const regionName=k=>({
 luminal:t('腔面细胞 · 泌乳期与未孕期','Luminal · lactating vs virgin'),basal:t('基底细胞 · 泌乳期与未孕期','Basal · lactating vs virgin'),
 pLuminal:t('腔面细胞 · 妊娠期与未孕期','Luminal · pregnant vs virgin'),pBasal:t('基底细胞 · 妊娠期与未孕期','Basal · pregnant vs virgin'),
 basalA:'Basal − Luminal A',basalB:'Basal − Luminal B',her2A:'Her2 − Luminal A',luminalAB:'Luminal B − Luminal A',basalNormal:'Basal − Normal',
 paired:t('左右心房 · 全部完整配对','Atria · all complete pairs'),
 af:t('仅房颤患者 · 左右配对','AF only · paired atria'),sr:t('仅窦律患者 · 左右配对','Sinus rhythm · paired atria'),
 left:t('仅左房 · 房颤与窦律','Left atrium · AF vs sinus'),right:t('仅右房 · 房颤与窦律','Right atrium · AF vs sinus'),
 discovery:t('发现队列 · 心梗与对照','Discovery · MI vs control'),validation:t('验证队列 · 心梗与对照','Validation · MI vs control'),
 matched:t('肿瘤与正常组织 · 完整配对','Tumour and normal · complete pairs'),airway:t('处理与对照 · 4 个配对','Treatment vs control · four pairs')
})[k]||k
export function getPlan(code,k){
 switch(code){
 case 'GSE79768':return ['left','right'].includes(k)?{column:'condition',ref:'SR',test:'AF',pair:'',ok:s=>s.side===(k==='left'?'LA':'RA')}:{column:'side',ref:'RA',test:'LA',pair:'subject',ok:s=>k==='paired'||s.condition===k.toUpperCase()}
 case 'GSE66360':return {column:'condition',ref:'control',test:'MI',pair:'',ok:s=>s.cohort===k}
 case 'GSE10072':return {column:'condition',ref:'normal',test:'tumor',pair:'subject',ok:s=>true}
 case 'GSE60450':return {column:'stage',ref:'virgin',test:k.startsWith('p')?'pregnant':'lactating',pair:'',ok:s=>s.cell===(k.toLowerCase().includes('luminal')?'luminal':'basal')}
 case 'GSE45827':return {column:'group',ref:k==='basalNormal'?'Normal':k==='basalB'?'LuminalB':'LuminalA',test:k==='her2A'?'Her2':k==='luminalAB'?'LuminalB':'Basal',pair:'',ok:s=>['normal','tumour'].includes(s.class)}
 case 'GSE52778':return {column:'group',ref:'control',test:'treated',pair:'pair',ok:s=>true}
 }
}
export function chooseSamples(samples,design,customExcluded=[]){
 const {column,ref,test,pair}=design,removed=new Set(customExcluded)
 ok(column&&ref&&test&&ref!==test,'需要两个不同的分组值。','Choose two distinct groups.')
 const list=samples.map((m,i)=>({m,i,group:m[column],donor:pair?m[pair]:'',id:m.sample})).filter(x=>!removed.has(x.id)&&(!design.ok||design.ok(x.m))&&[ref,test].includes(x.group))
 if(pair){
    const pairs=new Map()
    for(const x of list){
       if(!x.donor)continue
       if(!pairs.has(x.donor))pairs.set(x.donor,new Map())
       const g=pairs.get(x.donor)
       ok(!g.has(x.group),'同一供者同组有多个样本，请先处理重复。','Duplicate sample within a paired donor and group. Resolve replicates first.')
       g.set(x.group,x)
    }
    return [...pairs.values()].filter(a=>a.has(ref)&&a.has(test)).flatMap(a=>[a.get(ref),a.get(test)])
 }
 return list.sort((a,b)=>(a.group===ref?0:1)-(b.group===ref?0:1))
}
const file=async loc=>{
 const q=await fetch(path(loc))
 ok(q.ok,'未能获取公开示例。','Example unavailable.')
 return q
}
async function decompress(raw,max=124000000){
 if(raw[0]!==31||raw[1]!==139)return raw
 const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),chunks=[]
 let n=0
 for(;;){
    const q=await reader.read();if(q.done)break
    n+=q.value.byteLength
    if(n>max){await reader.cancel();throw Error(t('解压后的矩阵超过容量。','Expanded matrix too large.'))}
    chunks.push(q.value)
 }
 const out=new Uint8Array(n);let at=0
 for(const a of chunks){out.set(a,at);at+=a.length}
 return out
}
const txt=v=>new TextDecoder('utf-8',{fatal:true}).decode(v)
const block=async meta=>{
 const r=new Uint8Array(await (await file('geo/'+meta.file)).arrayBuffer())
 ok(r.byteLength===meta.size&&await sha(r)===meta.sha256,'数据分块校验失败。请刷新重试。','Public dataset checksum mismatch. Reload.')
 return decompress(r)
}
const js=async q=>JSON.parse(txt(await block(q)))
export async function catalog(){return (await file('geo/index.json')).json()}
function probeMap(probes,map,ens=null){
 const group=new Map(),items=[],status=Object.create(null)
 const row=probes.map((p,i)=>{
    const [sym='',original='',entrez='',kind='unmapped']=Object.hasOwn(map||{},p)?map[p]:[]
    const key=ens?ens[p]||'':sym
    status[kind]=(status[kind]||0)+1
    if(key){
       if(!group.has(key))group.set(key,[])
       group.get(key).push(i)
    }
    return {probe:p,symbol:key,original,entrez,kind}
 })
 const symbols=[...group.keys()]
 return {group,row,symbols,status,matched:row.filter(r=>r.symbol).length,shared:symbols.filter(s=>group.get(s).length>1).length}
}
function info(cache){
 ok(cache.probes.length>=10&&cache.probes.length<=150000&&cache.probes.every(Boolean)&&unique(cache.probes).length===cache.probes.length,'特征编号须唯一，允许 10–150000 个特征。','Use 10–150000 unique feature IDs.')
 ok(cache.samples.every(s=>s.sample)&&unique(cache.samples.map(x=>x.sample)).length===cache.samples.length,'样本名为空或重复。','Sample names must be unique and nonempty.')
 const mapping=probeMap(cache.probes,cache.map,cache.ens)
 const idx=new Map()
 cache.probes.forEach((k,i)=>idx.set(k.toUpperCase(),[i]))
 mapping.group.forEach((v,k)=>idx.set(k.toUpperCase(),v))
 return {...cache,mapping,idx,width:cache.samples.length,keys:unique(cache.samples.flatMap(q=>Object.keys(q))).filter(k=>k!=='sample')}
}
export async function example(code,region){
 const meta=await catalog()
 if(code==='GSE60450'||code==='GSE45827'){
   const {getPreview}=await import('./geo-compare.mjs?v=e268544052fa96')
   const d=await getPreview(code)
   if(code==='GSE45827'){
     d.map=await js(meta.platforms.GPL570)
     d.gmt=txt(await block(meta.reactome));d.platformDigest=meta.inputs.GPL570.sha256
   }
   return info({...d,region,link:seriesURL(code)})
 }
 if(code==='GSE52778'){
    const [matrix,text,ens]=await Promise.all([file('rna.csv').then(x=>x.text()),file('rna_meta.csv').then(x=>x.text()),js(meta.ensembl)])
    const samples=parseCSV(text),lines=matrix.trim().split(/\r?\n/),head=lines.shift().split(',').slice(1)
    ok(head.join()===samples.map(x=>x.sample).join(),'样本标识符未对齐。','Mismatched sample identifiers.')
    const probes=[],x=new Float64Array(lines.length*samples.length)
    lines.forEach((s,i)=>{const row=s.split(',');probes.push(row.shift());x.set(row.map(Number),i*head.length)})
    return info({code,region,sourceSize:8,probes,samples,gpl:'Ensembl',mode:'counts',x,ens,sourceDigest:await sha(matrix),link:seriesURL(code)})
 }
 const row=meta.series[code]
 const [probes,map,gmt]=await Promise.all([js(row.probes),js(meta.platforms[row.gpl]),block(meta.reactome).then(txt)])
 const cohort=code==='GSE66360'?region:'all',chunks=row.parts.filter(f=>f.cohort===cohort)
 const samples=chunks[0].index.map(v=>row.samples[v]),matrix=new Float64Array(probes.length*samples.length)
 ok(matrix.length<=4800000,'分批读取矩阵。','Subset the series first.')
 let cursor=0
 for(const q of chunks){
    ok(q.start===cursor&&q.index.join()===chunks[0].index.join(),'数据分块不连续。','Non-contiguous matrix blocks.')
    const raw=await block(q),n=q.count*samples.length
    ok(raw.length===8*n,'数据长度错误。','Matrix size mismatch.')
    const view=new Uint8Array(matrix.buffer,8*cursor*samples.length,8*n)
    const le=new Uint8Array(new Uint16Array([1]).buffer)[0]===1
    for(let k=0;k<8;k++)for(let j=0;j<n;j++)view[j*8+(le?k:7-k)]=raw[j+k*n]
    cursor+=q.count
 }
 ok(cursor===probes.length&&matrix.every(Number.isFinite),'矩阵校验未通过。','Invalid expression matrix.')
 if(cohort==='all')ok(await sha(matrix)===row.full_sha256,'原始矩阵摘要不符。','Matrix digest mismatch.')
 return info({code,region,probes,samples,gmt,sourceSize:row.samples.length,gpl:row.gpl,mode:'log2',x:matrix,map,sourceDigest:meta.inputs[code].sha256,platformDigest:meta.inputs[row.gpl].sha256,pmid:row.pmid,link:seriesURL(code)})
}
function parseSeries(s,mode,meta){
 const lines=s.split(/\r?\n/),start=lines.findIndex(q=>q.startsWith('!series_matrix_table_begin')),stop=lines.findIndex(q=>q.startsWith('!series_matrix_table_end'))
 ok(start>=0&&stop>start+1,'请选择 GEO Series Matrix 文件，普通 CSV 请用转录组入口。','Select a GEO Series Matrix. For ordinary CSV, use the RNA workbench.')
 const val=s=>s.trim().replace(/^"(.*)"$/,'$1').replaceAll('""','"')
 const metaRow=s=>s.split('\t').slice(1).map(val)
 const take=key=>metaRow(lines.slice(0,start).find(s=>s.startsWith(key+'\t'))||'')
 const sampleIds=metaRow(lines[start+1]),n=sampleIds.length
 ok(n>=4&&n<=650&&n*(stop-start-2)<=6100000,'请使用 4–650 个样本、最多 610 万个数值。','Use 4–650 samples and up to 6.1 million values.')
 const label=take('!Sample_title'),gpl=take('!Sample_platform_id'),ids=take('!Sample_geo_accession')
 ok(!ids.length||ids.join()===sampleIds.join(),'GSM 顺序不一致，请检查表头。','Mismatched GSM order.')
 ok(unique(gpl).length<=1,'请先按平台拆分。','Use a single platform.')
 const source=take('!Sample_source_name_ch1')
 const samples=sampleIds.map((sample,i)=>({sample,title:label[i]||'',source:source[i]||''}))
 const chars=lines.slice(0,start).filter(s=>s.startsWith('!Sample_characteristics_ch1\t'))
 for(let j=0;j<chars.length;j++){
    const v=metaRow(chars[j])
    if(v.length!==n)continue
    let keys=unique(v.filter(Boolean).map(q=>q.split(':')[0].trim()))
    let key=keys.length===1&&v.some(a=>a.includes(':'))?keys[0]:'field_'+(j+1)
    if(!key||['__proto__','prototype','constructor'].includes(key)||Object.hasOwn(samples[0],key))key='field_'+(j+1)
    samples.forEach((o,i)=>o[key]=v[i].replace(/^[^:]{1,80}:\s*/,'').trim())
 }
 if(meta){
    const add=parseCSV(meta),m=new Map(add.map(q=>[q.sample,q]))
    ok(m.size===add.length&&samples.every(v=>m.has(v.sample)),'样本信息需用唯一的 sample 列覆盖全部 GSM。','Join all GSM IDs by unique sample in the metadata.')
    samples.forEach(v=>{for(const [k,w] of Object.entries(m.get(v.sample)))if(k!=='sample'&&!['prototype','constructor','__proto__'].includes(k))v[k]=w})
 }
 const x=new Float64Array((stop-start-2)*n),probes=[]
 let missing=0
 for(let i=start+2;i<stop;i++){
    const rec=lines[i].split('\t')
    ok(rec.length===n+1,'特征列数不一致。','Feature width mismatch.')
    probes.push(val(rec[0]))
    for(let col=0;col<n;col++){
       const z=val(rec[col+1])
       const number=z!==''?Number(z):NaN
       if(!Number.isFinite(number))missing++
       else if(mode==='counts')ok(number>=0&&Number.isInteger(number),'原始计数必须是非负整数。','Counts must be nonnegative integers.')
       x[(i-start-2)*n+col]=number
    }
 }
 const key=take('!Series_geo_accession')[0]||''
 return {code:/^GSE\d+$/.test(key)?key:'custom',mode,samples,probes,gpl:gpl[0]||'',missing,x,sourceSize:n,custom:true}
}
export async function customSeries(files,mode){
 ok(files.series?.size>0&&files.series.size<105000000,'导入小于 105 MB 的 Series Matrix。','Choose a Series Matrix below 105 MB.')
 const raw=new Uint8Array(await files.series.arrayBuffer()),s=txt(await decompress(raw))
 const d=parseSeries(s,mode,files.metadata?await files.metadata.text():'')
 let map=null,gmt='',platformDigest=''
 if(mode==='log2'){
    const cat=await catalog()
    if(files.map){
       const rows=parseCSV(await files.map.text())
       ok(rows[0]?.probe!=null&&rows[0]?.symbol!=null&&unique(rows.map(v=>v.probe)).length===rows.length,'注释表需有唯一 probe 和对应 symbol。','Provide unique probe and corresponding symbol columns.')
       map=Object.fromEntries(rows.map(q=>[q.probe,[/[|;,/]/.test(q.symbol)?'':q.symbol,q.symbol,'','custom']]))
       platformDigest=await sha(await files.map.arrayBuffer())
    }else if(Object.hasOwn(cat.platforms,d.gpl)){map=await js(cat.platforms[d.gpl]);platformDigest=cat.inputs[d.gpl].sha256}
    if(map)gmt=txt(await block(cat.reactome))
 }
 return info({...d,sourceDigest:await sha(raw),map,gmt,platformDigest,link:d.code==='custom'?'':seriesURL(d.code)})
}

export function firstDesign(d){
 if(!d.custom)return getPlan(d.code,d.region)
 const cond=d.keys.filter(k=>unique(d.samples.map(q=>q[k]).filter(Boolean)).length===2)
 const column=cond.find(k=>/condition|status|disease|group|type|treatment|source|phenotype|disease_status/i.test(k))||cond[0]||d.keys[0]
 const g=unique(d.samples.map(q=>q[column]).filter(Boolean))
 return {column,ref:g[0]||'',test:g[1]||'',pair:''}
}
export function geneTrace(d,sel,term=''){
 const key=term.trim().toUpperCase(),ix=d.idx.get(key)
 ok(!!ix,'未匹配基因名或探针，请检查平台及注释。','No gene or probe match. Check platform and annotation.')
 const counts=d.mode==='counts'
 const lib=counts?sel.map(q=>{
    let n=0;for(let i=0;i<d.probes.length;i++)n+=d.x[i*d.width+q.i]||0
    return n
 }):[]
 if(counts)ok(lib.every(n=>n>0),'存在空文库。','Empty library.')
 const source=ix.map(j=>d.probes[j])
 const values=sel.map((q,i)=>{
    const raw=ix.map(j=>d.x[j*d.width+q.i]),avg=raw.reduce((a,b)=>a+b,0)/ix.length
    const value=counts?Math.log2(avg*1e6/lib[i]+1):avg
    return {sample:q.id,group:q.group,subject:q.donor,raw:avg,value}
 })
 return {key,values,source,counts}
}
export function quantiles(d,sel){
 const counts=d.mode==='counts'
 return sel.map(q=>{
    const z=new Float64Array(d.probes.length)
    let miss=0,seen=0
    for(let j=0;j<d.probes.length;j++){
       const v=d.x[j*d.width+q.i]
       if(!Number.isFinite(v)){miss++;continue}
       if(!counts||v>0)z[seen++]=counts?Math.log2(1+v):v
    }
    const sub=z.subarray(0,seen).sort()
    const quant=p=>{
       if(!seen)return null
       const i=(seen-1)*p,m=Math.floor(i),r=i-m
       return sub[m]*(1-r)+sub[Math.min(m+1,seen-1)]*r
    }
    return {sample:q.id,group:q.group,subject:q.donor,miss,seen,p05:quant(.05),p25:quant(.25),p50:quant(.5),p75:quant(.75),p95:quant(.95)}
 })
}
export function formTransfer(d,o,design,sel){
 const bySymbol=o.level==='symbol'&&d.mode==='log2'
 const raw=d.mode==='counts',ref=design.ref,test=design.test
 const n1=sel.filter(v=>v.group===ref).length,n2=sel.length-n1
 ok(n1>=2&&n2>=2,'每组至少保留 2 个独立样本或完整配对。','Retain two or more independent samples or pairs per group.')
 ok(d.mode!=='counts'||!d.missing,'原始计数有缺失，请核对数据来源。','Missing raw counts. Check the source file.')
 ok(!bySymbol||d.mapping.group.size>0,'当前平台没有可用注释。','No usable annotation for this platform.')
 const pairs=!!design.pair
 const keys=[...new Set((o.extra||[]).filter(k=>d.keys.includes(k)&&![design.column,design.pair,'sample','group','pair'].includes(k)))]
 const metaTxt=csv([['sample','group',...(pairs?['pair']:[]),...keys],...sel.map(s=>[s.id,s.group,...(pairs?[s.donor]:[]),...keys.map(k=>s.m[k]??'')])])
 const count=bySymbol?d.mapping.group.size:d.probes.length
 ok(sel.length*count<=4500000,'请精简分组或先汇总探针，最多 450 万表达值。','Use fewer samples or average probes. Limit 4.5 million values.')
 let rejected=0,lines=[],genes=0
 const esc=x=>'"'+String(x).replaceAll('"','""')+'"'
 const parts=[['gene',...sel.map(q=>q.id)].map(esc).join(',')+'\n']
 const add=(id,ix)=>{
    const vals=sel.map(s=>ix.length===1?d.x[ix[0]*d.width+s.i]:ix.reduce((a,j)=>a+d.x[j*d.width+s.i],0)/ix.length)
    if(!vals.every(Number.isFinite)){rejected++;return}
    ok(!/^[=\-+@\t\r]/.test(id),'存在以公式字符开头的特征名，请核对来源。','Check identifiers beginning with spreadsheet operators.')
    lines.push(esc(id)+','+vals.join(',')+'\n');genes++
    if(lines.length>=2000){parts.push(lines.join(''));lines=[]}
 }
 if(bySymbol){for(const [symbol,ix] of d.mapping.group)add(symbol,ix)}
 else d.probes.forEach((p,i)=>add(p,[i]))
 ok(genes>=10,'完整特征不足 10 行。','Fewer than ten complete features.')
 const matrix=parts.join('')+lines.join('')
 ok(matrix.length<70000000,'表达矩阵超过 70 MB，请减少样本。','Matrix over 70 MB. Reduce selection.')
 const source=`${d.code} · ${d.gpl} · ${test} − ${ref}`
 return {matrix,metaTxt,ref,mode:d.mode,source,paired:pairs,gmt:bySymbol&&o.pathway?d.gmt||'':'',ensembl:raw&&d.code==='GSE52778'&&!d.custom,genes,rejected,
   notes:{source:source+(d.link?' · '+d.link:''),species:d.custom?'':d.species||'Homo sapiens',
    upstream:(raw?t('原始整数计数','Raw counts'):bySymbol?t('标准化 log2 表达，同一基因的单义探针取算术均值','Normalized log2 expression. Arithmetic mean of unambiguous probes per symbol'):t('标准化 log2 表达，保留探针','Normalized log2 expression at probe level'))+' · '+t('剔除不完整特征','Incomplete features removed')+' '+rejected,
    independence:pairs?t('完整配对，每个配对编号每组一个样本。','Complete pairs, one sample per pair and group.'):t('非配对比较，请确认独立性。','Unpaired comparison. Verify independence.')}}
}
export const transfer=d=>sendTo('rnaseq',d)
export function fetchR(accession){
 const code=geoKey(accession)
 return [
 '# GEOquery · retrieve the public record and processed series matrices.',
 '# Bioconductor packages required: GEOquery, Biobase. Review the series and expression scale before analysis.',
 'suppressPackageStartupMessages(library(GEOquery))',
 'id <- "'+code+'"',
 'obj <- getGEO(id, GSEMatrix=TRUE, getGPL=FALSE, AnnotGPL=FALSE)',
 'stopifnot(length(obj)>0)',
 'for (i in seq_along(obj)) {',
 '  current <- obj[[i]]',
 '  ids <- sampleNames(current)',
 '  stopifnot(!anyDuplicated(ids), identical(colnames(exprs(current)),ids))',
 '  fn <- paste0(id,"-",i,"-",annotation(current))',
 '  write.csv(data.frame(probe=rownames(exprs(current)),exprs(current),check.names=FALSE),paste0(fn,"-expression.csv"),row.names=FALSE)',
 '  meta <- pData(current)[ids,,drop=FALSE]',
 '  write.csv(data.frame(sample=ids,meta,check.names=FALSE),paste0(fn,"-samples.csv"),row.names=FALSE)',
 '  print(summary(as.vector(exprs(current))))',
 '}',
 'writeLines(capture.output(sessionInfo()),paste0(id,"-session.txt"))'
 ].join('\n')
}

