// Refit on normalized protein phenotypes, with the same complete cases in both fits.
// Project outcome and exposure off an orthonormal basis for the remaining covariates.
import {need,number,blank,mean,sd,uniq} from './bio-parse.mjs?v=7fa4ffbeb7ab75'
import {jStat} from './vendor/research.mjs'
import {quantile} from './bio-roc.mjs?v=7fa4ffbeb7ab75'
import {sha} from './labkit.mjs?v=7fa4ffbeb7ab75'
import {tissues,apiURL,sourceFiles} from './gt-core.mjs?v=7fa4ffbeb7ab75'
const binaryMean=x=>x.reduce((a,b)=>a+b,0)/x.length
const sumsq=x=>{let a=0;for(let i=0;i<x.length;i++)a+=x[i]*x[i];return a}
function residual(x,space){
 const r=Float64Array.from(x)
 for(let rep=0;rep<2;rep++)for(const q of space){
   let w=0
   for(let i=0;i<r.length;i++)w+=r[i]*q[i]
   for(let i=0;i<r.length;i++)r[i]-=w*q[i]
 }
 return r
}
function design(x,other){
 const n=x.length,p=other.length+2
 if(n-p<2)return null
 const basis=[new Float64Array(n).fill(1/Math.sqrt(n))]
 const leverage=new Float64Array(n).fill(1/n)
 for(const column of [...other,x]){
   const raw=Float64Array.from(column),m=binaryMean(raw)
   for(let i=0;i<n;i++)raw[i]-=m
   const d=Math.sqrt(sumsq(raw))
   if(!d)return null
   const q=residual(raw,basis),norm=Math.sqrt(sumsq(q))
   if(!(norm/d>1e-9))return null
   for(let i=0;i<n;i++){q[i]/=norm;leverage[i]+=q[i]*q[i]}
   basis.push(q)
 }
 const z=residual(x,basis.slice(0,-1)),zz=sumsq(z)
 return {basis,z,zz,leverage,df:n-p,sx:sd(x)}
}
function coefficient(y,d){
 if(!d)return null
 const {basis,z,zz,leverage,df,sx}=d
 const e=residual(y,basis)
 let xy=0,h=0
 for(let i=0;i<y.length;i++){
   xy+=z[i]*y[i]
   const den=1-leverage[i]
   h=den>1e-9?h+(e[i]*z[i]/den)**2:NaN
 }
 const beta=xy/zz,se=Math.sqrt(sumsq(e)/df/zz),hc=Math.sqrt(h)/zz
 if(!(se>0)||!Number.isFinite(beta)||sumsq(e)<=1e-20*Math.max(sumsq(y),1e-25))return null
 const p=s=>Math.max(0,Math.min(1,2*jStat.studentt.cdf(-Math.abs(beta/s),df)))
 return [beta,se,p(se),df,hc>0?hc:null,hc>0?p(hc):null,beta*sx]
}
function stats(a){
 a.sort((x,y)=>x-y)
 return a.length<5?[a.length,...Array(7).fill(null)]:[a.length,...[0,.25,.5,.75,1].map(x=>quantile(a,x)),mean(a),sd(a)]
}
const parseRows=s=>s.replace(/^\ufeff/,'').replace(/[\r\n]+$/,'').split(/\r?\n/).filter(x=>x.trim().length)
function strictNum(q,allow=true){
 const x=number(q)
 need((allow&&blank(q))||(x!=null&&Math.abs(x)<1e12),'文件含无效数值或无效缺失标志。','Invalid numeric value or unsupported missing code.')
 return x
}
function ids(head){
 need(head.length>1&&head.every(s=>s)&&new Set(head).size===head.length,'样本 ID 或列名有空值或重复。','Blank or duplicate sample IDs or columns.')
}
function aligned(text,labels){
 const [head,...rows]=parseRows(text),[key,...donors]=head.split('\t').map(a=>a.trim())
 ids(donors)
 const map=new Map(donors.map((s,i)=>[s,i+1]))
 need(labels.length===donors.length&&labels.every(x=>map.has(x))&&rows.length>0,'矩阵与协变量的样本集合必须完全一致。','Sample sets must match exactly between phenotype and covariate files.')
 return rows.map(line=>{
   const fields=line.split('\t')
   need(fields.length===donors.length+1&&fields[0].trim(),'协变量格式应为 ID 和多列样本。','Expected one ID and multiple sample columns for each covariate.')
   return {key:fields[0].trim(),values:labels.map(q=>strictNum(fields[map.get(q)]))}
 })
}
export function fitMatrix(protein,covariates,options={},extra='',progress=()=>{}){
 const lines=parseRows(protein),fields=lines.shift()?.split('\t').map(a=>a.trim())||[]
 const idsOnly=fields.slice(5)
 need(fields.slice(0,5).join('\t').toLowerCase()==='gene_name\tgene_id\tchr\tstart\tend'&&idsOnly.length>=6,'蛋白矩阵需要 gene_name、gene_id、chr、start、end 和至少 6 个样本。','Expected gene_name, gene_id, chr, start, end and at least 6 samples.')
 ids(idsOnly)
 need(lines.length>0&&lines.length<=60000&&lines.length*fields.length<=6000000&&idsOnly.length<=6000,'矩阵过大或没有蛋白行。','Use 1–60,000 proteins and up to six million values.')
 const predictors=[...aligned(covariates,idsOnly),...(extra?aligned(extra,idsOnly):[])]
 need(predictors.length<=36&&predictors.length+3<idsOnly.length,'请减少协变量数量。最多 36 行，且保留残差自由度。','Reduce covariates to at most 36 rows and leave residual degrees of freedom.')
 const labels=predictors.map(q=>q.key.toLowerCase())
 need(uniq(labels).length===labels.length,'协变量重名。','Duplicate covariate names.')
 const exposure=options.exposure==='age'?'age':'sex',j=labels.indexOf(exposure),pos=labels.indexOf('sex')
 need(j>=0&&pos>=0,'请提供 sex，若选择年龄则还需要 age。','Include sex, and age for age analyses.')
 const sex=predictors[pos].values
 need(sex.every(a=>a==null||a===0||a===1)&&sex.includes(0)&&sex.includes(1),'sex 列必须包含 0、1 两组。','Sex must include both 0 and 1.')
 if(labels.includes('age'))need(predictors[labels.indexOf('age')].values.every(a=>a==null||a>=0&&a<=130),'年龄单位应为岁。','Provide age in years.')
 const all=idsOnly.map((_,i)=>i).filter(i=>predictors.every(a=>a.values[i]!=null))
 const cache=new Map(),sets=new Set(),rows=[]
 for(let lineNo=0;lineNo<lines.length;lineNo++){
   const line=lines[lineNo].split('\t')
   need(line.length===fields.length,'请检查蛋白表第 '+(lineNo+2)+' 行的列数。','Check columns in protein row '+(lineNo+2)+'.')
   const [symbol,gene,chr,start,end]=line.slice(0,5).map(a=>a.trim())
   need(symbol&&gene&&!sets.has(gene)&&!sets.has('sym_'+symbol.toUpperCase()),'蛋白标识符为空或重复。','Blank or duplicate feature identifiers.')
   sets.add(gene);sets.add('sym_'+symbol.toUpperCase())
   const y=line.slice(5).map(q=>strictNum(q))
   const ix=all.filter(i=>y[i]!=null)
   const a0=stats(ix.filter(i=>!sex[i]).map(i=>y[i])),a1=stats(ix.filter(i=>sex[i]).map(i=>y[i]))
   let fits=[null,null]
   if(ix.length>=10&&Math.min(a0[0],a1[0])>=5){
     const sig=ix.join(',')
     let d=cache.get(sig)
     if(!d){
       const x=ix.map(i=>predictors[j].values[i])
       const controls=predictors.filter((_,ix)=>ix!==j).map(row=>ix.map(i=>row.values[i]))
       d=[design(x,[]),design(x,controls)]
       if(cache.size<100&&ix.length<800)cache.set(sig,d)
     }
     const values=ix.map(i=>y[i])
     fits=d.map(z=>coefficient(values,z))
   }
   rows.push([symbol,gene.split('.')[0],chr,number(start),number(end),ix.length,a0,a1,...fits])
   if((lineNo+1)%500===0)progress((lineNo+1)/lines.length)
 }
 const level=rows.filter(r=>r[9]).length
 need(level>0,'没有可估计的调整模型。检查完整样本、分组和变量共线性。每组至少 5 例。','No estimable models. Check collinearity and completeness. At least 5 observations in each sex group are required.')
 return {rows,total:rows.length,tissue:tissues.includes(options.tissue)?options.tissue:'Local',n:idsOnly.length,withPredictors:all.length,tested:level,covariates:predictors.map(q=>q.key),exposure,full:labels.includes('age')&&labels.some(x=>['trischd','ischemic_time'].includes(x))}
}
export async function decompress(bytes,limit=96000000){
 if(bytes[0]!==31||bytes[1]!==139){
  need(bytes.length<=limit,'文件过大。','File too large.')
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes)
 }
 need(typeof DecompressionStream==='function','请在新版本浏览器打开，或先解压为 TSV。','Use a recent browser or supply uncompressed TSV.')
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),decoder=new TextDecoder('utf-8',{fatal:true})
 let len=0,raw=[]
 try{
  while(true){
    const r=await reader.read()
    if(r.done)break
    len+=r.value.byteLength
    need(len<=limit,'解压后的文件过大，请拆分矩阵。','The expanded file is too large. Split the matrix.')
    raw.push(decoder.decode(r.value,{stream:true}))
  }
  return raw.join('')+decoder.decode()
 }finally{await reader.cancel().catch(()=>{})}
}
async function official(tissue,kind){
 const target=sourceFiles('effect').find(s=>s.name.endsWith('.'+kind+'.tsv.gz')&&s.name.includes('.'+tissue+'_'))
 need(target&&target.sha256,'无法核对来源。','Source not in manifest.')
 const r=await fetch(apiURL(target),{signal:AbortSignal.timeout(72000),credentials:'omit',referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error('eGTEx HTTP '+r.status)
 const bytes=new Uint8Array(await r.arrayBuffer())
 need(bytes.length===target.size&&await sha(bytes)===target.sha256,'公开原表校验未通过。','Public matrix integrity check failed.')
 return decompress(bytes)
}
export async function readMatrix(data,progress){
 const table=async (k,n)=>data[k]?decompress(new Uint8Array(await data[k].arrayBuffer()),n):''
 let protein,cov
 if(data.remote){
  try{[protein,cov]=await Promise.all(['protein_normalized','covarariates'].map(k=>official(data.tissue,k)))}
  catch(e){throw Error('GTEx · '+e.message+' · 请用原表链接下载，直接导入两个 TSV.GZ 文件。 / Download the source matrices below and open both TSV.GZ files.')}
 }else [protein,cov]=await Promise.all([table('protein',96000000),table('cov',6000000)])
 const extra=await table('extra',6000000)
 return fitMatrix(protein,cov,{...data,tissue:data.remote?data.tissue:'Local'},extra,progress)
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.onmessage=async e=>{
 globalThis.LabLang={current:e.data.lang}
 try{const result=await readMatrix(e.data,p=>self.postMessage({progress:p}));self.postMessage({result})}
 catch(e){self.postMessage({error:String(e.message||e).slice(0,370)})}
}
