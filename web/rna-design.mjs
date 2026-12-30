import {t,parseCSV,h} from './labkit.mjs?v=4f315cf3fdc053'
const unique=x=>[...new Set(x)],isNumber=v=>typeof v==='number'?Number.isFinite(v):/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(v)&&Number.isFinite(+v)
const insist=(yes,zh,en)=>{if(!yes)throw Error(t(zh,en))}
const checkId=(s,name)=>{insist(s&&s.length<=220&&!/[\u0000-\u001f\u007f]/.test(s),name+' 中存在空白、控制字符或过长的编号',name+' contains blank, long or invalid IDs')}
function checkKeys(arr,name){
 const known=new Set()
 for(const x of arr){checkId(x,name);insist(!known.has(x),name+' 中出现重复值 '+x,'Duplicate value in '+name+' · '+x);known.add(x)}
}
function rows(s,nmin=2){
 insist(typeof s==='string'&&s.length<70000000,t('文件为空或大于 70 MB。','File is empty or over 70 MB.'),'Missing input or file larger than 70 MB.')
 const d=parseCSV(s,{header:false})
 insist(d.length>=2&&d[0]?.length>=nmin&&d.every(a=>a.length===d[0].length),'请检查文件的列数与分隔符，使用 CSV 或 TSV。','Check field counts and use CSV or TSV.')
 return d
}
export function metadata(text){
 const [headers,...data]=rows(text)
 checkKeys(headers,t('样本信息表头','Metadata headers'))
 insist(data.length<=4000&&headers.length<=150,'样本信息表过大，请精简列。','Subset the metadata table.')
 return {headers,data}
}
export function lookUp(meta,tests,fallback=-1){
 let k=meta.headers.findIndex(s=>tests.test(s.trim()));return k<0?fallback:k
}
export const groups=(meta,index)=>unique(meta.data.map(q=>q[+index])).filter(Boolean)
export function defaults(meta){
 const sample=lookUp(meta,/^(sample(_?id)?|样本(编号|名|id)?)$/i,0),group=lookUp(meta,/^(group|condition|treat(ment)?|dex|分组|处理|组别)$/i,1)
 const g=groups(meta,group),ref=g.find(x=>/^(control|untreated|veh(icle)?|baseline|WT|对照组?|未处理|normal|untrt|healthy|0)$/i.test(x))||g[0]
 return {mode:'counts',method:'edgeR',pair:lookUp(meta,/^(pair(_?id)?|donor(_?id)?|subject(_?id)?|配对(编号)?|供体|受试者编号)$/i),batch:lookUp(meta,/^(batch(_?id)?|批次)$/i),cov:-1,sample,group,ref,test:g.find(x=>x!==ref)||'',filter:10,total:15,alpha:0.05,fold:1,nullModel:'zero',both:true,robust:true,minSet:10,maxSet:500,feat:500,annotation:'reactome',correlation:'pearson',ignoreVersion:true}
}
export function parseExpression(text,mode){
 const raw=rows(text,5),hdr=raw.shift(),samples=hdr.slice(1)
 checkKeys(samples,t('矩阵样本名','Matrix sample IDs'))
 insist(raw.length>=10&&raw.length<=150000&&raw.length*samples.length<=4500000,'请提供 10–150000 个特征、最多 450 万个表达值。','Use 10–150000 features and at most 4.5 million values.')
 const genes=raw.map(q=>q[0]);checkKeys(genes,t('基因编号','Gene IDs'))
 const m=samples.length,lib=new Float64Array(m)
 let fractional=false
 for(const [i,row] of raw.entries()){
   for(let j=0;j<m;j++){
     const a=row[j+1],v=+a
     if(!isNumber(a)||Math.abs(v)>2147483647||mode==='counts'&&(!Number.isInteger(v)||v<0)){
       const label=genes[i]+' / '+samples[j]+' · '+String(a).slice(0,20)
       throw Error((mode==='counts'?t('原始计数须为非负整数。','Raw counts must be non-negative integers. '):t('需提供完整的数值矩阵。','A finite matrix without missing values is required. '))+label)
     }
     if(!Number.isInteger(v))fractional=true
     lib[j]+=v;row[j+1]=v
   }
 }
 if(mode==='counts')for(const [j,s] of samples.entries())insist(lib[j]>0,'样本总计数为 0 · '+s,'Zero library · '+s)
 return {samples,genes,raw,mode,fractional}
}
function matrixRank(mat){
 const b=[]
 for(let j=0;j<mat[0].length;j++){
   const x=mat.map(q=>q[j]),size=Math.hypot(...x)
   for(const c of b){
     const dot=x.reduce((s,v,i)=>s+v*c[i],0)
     x.forEach((v,i)=>x[i]=v-dot*c[i])
   }
   const norm=Math.hypot(...x)
   if(norm>1e-8*Math.max(size,1))b.push(x.map(v=>v/norm))
 }
 return b.length
}
export function validate(o){
 const choices={mode:['counts','log2'],nullModel:['zero','interval'],correlation:['pearson','spearman'],annotation:['reactome','gmt','off'],method:o.mode==='log2'?['trend']:['edgeR','voom','deseq2']}
 for(const [k,v] of Object.entries(choices))insist(v.includes(o[k]),'选项不适合当前数据 · '+k,'Invalid setting for these data · '+k)
 for(const [k,l,u,integer] of [['filter',0,1000000,true],['total',0,10000000,true],['alpha',1e-8,.5],['fold',0,15],['minSet',2,5000,true],['maxSet',2,20000,true],['feat',5,10000,true]]){
    insist(isNumber(o[k])&&+o[k]>=l&&+o[k]<=u&&(!integer||Number.isInteger(+o[k])),k+' 超出允许范围 '+l+'–'+u,'Invalid '+k+' · '+l+'–'+u)
 }
 insist(o.nullModel==='zero'||+o.fold>0,'区间原假设要求阈值大于 0。','A positive fold-change threshold is required for the interval null.')
 insist(+o.minSet<=+o.maxSet,'基因集最小值不能超过最大值。','Minimum set size exceeds maximum.')
 return o
}
export function design(meta,expr,o){
 validate(o)
 const fields=['sample','group','pair','batch','cov']
 const [s,g,p,b,c]=fields.map(k=>+o[k]),used=[s,g,p,b,c].filter(k=>k>=0)
 insist([s,g,p,b,c].every(k=>Number.isInteger(k)&&k>=-1&&k<meta.headers.length)&&s>=0&&g>=0&&new Set(used).size===used.length,'为样本、组别、配对、批次和协变量指定不同的列。','Assign distinct columns to the sample, group, blocking factor, batch and covariate.')
 insist(o.ref&&o.test&&o.ref!==o.test,'请选择不同的对照组和比较组。','Choose different reference and test groups.')
 const ids=meta.data.map(q=>q[s]);checkKeys(ids,t('元数据样本名','Metadata IDs'))
 const lookup=new Map(meta.data.map(row=>[row[s],row])),names=expr.samples,ns=new Set(names)
 const missing=names.filter(x=>!lookup.has(x)),extra=ids.filter(x=>!ns.has(x)),diff=[...missing,...extra]
 insist(!diff.length,'两张表的样本编号不一致 · '+diff.slice(0,6).join(' / '),'Sample IDs must match exactly · '+diff.slice(0,6).join(' / '))
 const all=names.map((id,i)=>({id,i,m:lookup.get(id),group:lookup.get(id)[g]}))
 insist(all.every(r=>r.group),'组别字段有空值。','Missing group value.')
 const a=all.filter(r=>r.group===o.ref||r.group===o.test),discard=all.filter(r=>r.group!==o.ref&&r.group!==o.test).map(x=>x.id)
 insist(a.length<=250,'浏览器单次比较上限为 250 个样本。','Limit each contrast to 250 samples in the browser.')
 insist(a.every(r=>used.every(k=>r.m[k]!=='')),'入组样本的设计字段有缺失，请先核对。','A selected sample is missing a design field.')
 const n0=a.filter(r=>r.group===o.ref).length,n1=a.length-n0
 insist(Math.min(n0,n1)>=2,'每组至少需要两个独立生物学重复。','Each group needs at least two independent biological replicates.')
 const notes=[],matrix=a.map((r,i)=>{r.key='s'+(i+1);return [1]}),terms=['Intercept'],mapping=['(Intercept)'],baselines={}
 if(Math.min(n0,n1)<3)notes.push(t('某组少于三例，估计和离群值检查都很不稳定。','A group has fewer than three replicates. Estimates and outlier checks are fragile.'))
 const add=(k,label,f)=>{terms.push(k);mapping.push(label);a.forEach((r,i)=>matrix[i].push(f(r)))}
 for(const [k,key] of [[p,'pair'],[b,'batch']]){
   if(k<0)continue
   const values=unique(a.map(r=>r.m[k])).sort()
   if(k===p)for(const x of values){
      const z=a.filter(r=>r.m[k]===x)
      insist(z.length===2&&new Set(z.map(r=>r.group)).size===2,'配对编号 '+x+' 应在两组中各出现一次。','Each pair must occur once per group · '+x)
   }
   insist(values.length>1,'设计因子只有一个水平 · '+meta.headers[k],'A factor has only one level · '+meta.headers[k])
   baselines[key]=values[0]
   values.slice(1).forEach((v,j)=>add(key+(j+1),meta.headers[k]+' = '+v,r=>+(r.m[k]===v)))
 }
 let covScale=null
 if(c>=0){
   const x=a.map(r=>r.m[c]);insist(x.every(isNumber),'协变量必须为连续数值。','Use a numeric covariate.')
   const avg=x.reduce((s,v)=>s+Number(v),0)/a.length,sd=Math.sqrt(x.reduce((s,v)=>s+(+v-avg)**2,0)/(a.length-1))
   insist(sd>0&&Number.isFinite(sd),'协变量无变异或范围过大。','Covariate is constant or out of range.')
   covScale={mean:avg,sd};add('covariate',meta.headers[c]+' (z)',r=>(+r.m[c]-avg)/sd)
 }
 add('contrast',o.test+' - '+o.ref,r=>+(r.group===o.test))
 const rank=matrixRank(matrix),df=a.length-rank
 insist(rank===terms.length,'设计矩阵不满秩。批次、供体或协变量与分组完全混杂，无法分离效应。','Design is rank deficient. Batch, subject or covariate effects overlap exactly with another term.')
 insist(df>0,'设计过度拟合，没有剩余自由度。','No residual degrees of freedom.')
 if(df<3)notes.push(t('残差自由度偏低，建议扩大样本并报告限制。','Low residual degrees of freedom. Report the limitation.'))
 const subj=lookUp(meta,/^(subject(_?id)?|biological(_?id)?|donor(_?id)?|patient(_?id)?|pair(_?id)?|patient|供者|供体|配对编号|受试者编号)$/i)
 if(subj>=0&&p<0&&a.some(r=>r.m[subj])&&new Set(a.map(r=>r.m[subj])).size<a.length)notes.push(t('发现重复供体或配对编号。请核实独立性，必要时使用配对设计。','Repeated subject IDs found. Verify independence or use a paired design.'))
 if(o.mode==='log2'&&!expr.fractional)notes.push(t('所有表达值均为整数，请检查数据是否已经标准化与 log₂ 转换。','All values are integers. Verify log₂ normalisation before fitting.'))
 return {a,n0,n1,matrix,mapping,terms,rank,df,discard,notes,covScale,baselines,genes:expr.genes}
}
export function pathwayFile(genes,text,o){
 if(o.annotation==='off')return {sets:[],csv:'set,id\n',n:0}
 const normal=id=>o.ignoreVersion?id.replace(/^(ENS[A-Z]*G\d+)\.\d+$/i,'$1'):id
 const index=new Map(genes.map((q,i)=>[normal(q),i+1]))
 insist(index.size===genes.length,'去除 Ensembl 版本号后有重复基因，请核对或取消去版本号。','Duplicate IDs after stripping Ensembl versions. Review the input or keep exact IDs.')
 const sets=[],seen=new Set(),matched=new Set(),links=['set,id']
 for(const [k,line] of text.replace(/^\ufeff/,'').trim().split(/\r?\n/).entries()){
    if(!line.trim()||(o.annotation==='reactome'&&k===0))continue
    const [id,name,...fields]=line.split('\t').map(x=>x.trim())
    checkId(id,t('通路编号','Pathway ID'))
    insist(!seen.has(id)&&fields.length>0,'基因集编号重复或并非 GMT 格式 · '+id,'Duplicate set name or invalid GMT · '+id)
    seen.add(id)
    const ids=unique((o.annotation==='reactome'?fields[0].split(','):fields).filter(Boolean).map(normal))
    const hit=ids.map(g=>index.get(g)).filter(Boolean)
    sets.push({key:sets.length+1,id,name:(name||id).slice(0,300),size:ids.length,matched:hit.length})
    for(const i of hit){links.push(sets.length+','+i);matched.add(i)}
    insist(links.length<=1200000&&sets.length<=20000,'请缩小基因集规模后运行。','Use a smaller collection of gene sets.')
 }
 insist(sets.length,'未找到有效基因集。','No gene sets found.')
 return {sets,csv:links.join('\n')+'\n',n:matched.size}
}
export function inputFiles(expr,d,sets){
 const samples=d.a.map(q=>q.key).join(',')
 const lines=['id,'+samples]
 expr.raw.forEach((v,j)=>lines.push((j+1)+','+d.a.map(r=>v[r.i+1]).join(',')))
 const design=d.terms.join(',')+'\n'+d.matrix.map(a=>a.join(',')).join('\n')+'\n'
 return {'input.csv':lines.join('\n')+'\n','design.csv':design,'membership.csv':sets.csv}
}
