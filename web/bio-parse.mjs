// Data go from the active tab into numeric arrays. Only published, hash-pinned examples are fetched.
import {t,sha} from './labkit.mjs?v=7fa4ffbeb7ab75'
import {Papa,unzipSync,strFromU8} from './vendor/research.mjs'
import {publicArchives} from './bio-resources.mjs?v=7fa4ffbeb7ab75'

export const types=['volcano','heat','go','kegg','venn','roc','violin','chord']
export const typeName=(k,L=t)=>({
 volcano:L('火山图','Volcano'),heat:L('热图','Heatmap'),go:L('GO 富集','GO enrichment'),kegg:L('KEGG 富集','KEGG enrichment'),
 venn:L('韦恩图','Venn'),roc:L('ROC 曲线','ROC curves'),violin:L('小提琴图','Violin'),chord:L('弦图','Chord')
})[k]
export const isORA=k=>k==='go'||k==='kegg'
export function need(test,zh,en){if(!test)throw Error(t(zh,en))}
export const uniq=a=>[...new Set(a)]
export const total=a=>a.reduce((s,x)=>s+x,0)
export const mean=a=>total(a)/a.length
export function extent(rows,f=x=>x){
 let lo=Infinity,hi=-Infinity
 for(const r of rows){const a=f(r);if(a<lo)lo=a;if(a>hi)hi=a}
 return [lo,hi]
}
export const sd=a=>{const mu=mean(a);return a.length===1?0:Math.sqrt(a.reduce((s,x)=>s+(x-mu)**2,0)/(a.length-1))}
export const absmax=(a,f=x=>x)=>a.reduce((v,x)=>Math.max(v,Math.abs(f(x))),0)
export const list=s=>uniq(String(s??'').split(/[\n,，;；\t]+/).map(x=>x.trim()).filter(Boolean))
export const blank=s=>s==null||/^(?:|NA|N\/A|NaN|null|\.)$/i.test(String(s).trim())
export function number(s){
 if(blank(s))return null
 const x=String(s).trim().replace(/^'(?=[+\-]\d)/,'').replace(/^−/,'-')
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(x)||!Number.isFinite(+x))return null
 return +x
}
export function range(s,lo,hi,int=false,name=''){
 const n=number(s)
 need(n!==null&&n>=lo&&n<=hi&&(!int||Number.isSafeInteger(n)),name+' 请输入 '+lo+' 到 '+hi+' 之间的'+(int?'整数。':'数值。'),name+' Enter '+(int?'an integer':'a value')+' between '+lo+' and '+hi+'.')
 return n
}
export function clean(s){return String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ufeff]/g,'').trim()}
export function grid(text){
 const raw=String(text??'').replace(/^\ufeff/,'').trimEnd()
 need(raw.length>0&&raw.length<=32e6&&!raw.includes('\0'),'请提供不超过 32 MB 的 UTF-8 表格。','Provide a UTF-8 table up to 32 MB.')
 const out=Papa.parse(raw,{skipEmptyLines:'greedy',delimitersToGuess:[',','\t',';'],transform:clean})
 const cols=out.data.shift()||[],rows=out.data
 if(cols.length>=2&&!cols[0])cols[0]='row_id'
 need(!out.errors.some(e=>['MissingQuotes','InvalidQuotes'].includes(e.code))&&cols.length>=2&&cols.length<=3001&&rows.length>0&&rows.every(row=>row.length===cols.length),
 '请检查 CSV 或 TSV 的表头、引号与列数。矩阵最多 3,001 列。','Check headers, quotes and field counts in CSV or TSV. Maximum 3,001 columns.')
 need(cols.every(x=>x.length>0&&x.length<=256)&&uniq(cols).length===cols.length,'请为每列指定唯一的非空表头。','Provide a unique non-empty name for each column.')
 need(rows.length<=300000&&rows.length*cols.length<=3500000,'单表最多 30 万行、350 万个单元格。','Use at most 300,000 rows and 3.5 million cells.')
 return {cols,rows}
}
export const idKey=s=>clean(s).toLowerCase().replace(/[\s._/()-]/g,'')
export function guess(cols,options,fallback=''){
 const norm=cols.map(idKey)
 for(const it of options){const index=norm.indexOf(idKey(it));if(index!==-1)return cols[index]}
 return fallback
}
export function index(d,k,optional=false){
 const i=d.cols.indexOf(k)
 need(optional&&!k||i>=0,'请指定数据列 '+(k||'')+'。','Select a valid data column '+(k||'')+'.')
 return i
}
export function distinct(items){
 need(items.every(x=>x!==''&&x!=null)&&uniq(items).length===items.length,'请为不同角色选择不同的列。','Use distinct columns for each required role.')
}
export function sampleColumns(d,exclude){
 return d.cols.filter((k,j)=>!exclude.includes(k)&&d.rows.slice(0,60).some(r=>number(r[j])!==null))
}
export function bh(values){
 const n=values.length,out=Array(n),order=Array.from(values.keys()).sort((a,b)=>values[a]-values[b])
 let q=1
 for(let i=n-1;i>=0;--i){const j=order[i];q=Math.min(q,values[j]*n/(i+1));out[j]=q}
 return out
}
export const probCols=['p.adjust','padj','adj.P.Val','FDR','adjusted p','adjusted_p_value','qvalue','fdr_bh','q','p_value','pvalue','P.Value','P','校正P值','校正后P值']
export const rawProb=k=>['p','pvalue','rawp','pval','p值'].includes(idKey(k))
export const effectCols=['log2FC','logFC','avg_log2FC','log2FoldChange','log2FoldChangeMean','effect','log fold change','LFC']
export function defaults(kind,d,input={}){
 const c=d.cols,f=(a,i)=>guess(c,a,i!=null?c[i]||'':''),p=f(probCols),gene=f(['gene','geneid','GeneSymbol','feature','symbol','id','基因','基因名'],0)
 const shared={language:'auto',tone:'auto',zoom:'100',layout:'journal',title:'',primary:'',secondary:'',inkScale:'normal'}
 switch(kind){
 case 'volcano':return {...shared,id:gene,effect:f(effectCols,1),p:p||c[2],adjust:rawProb(p||c[2])?'bh':'provided',label:f(['symbol','gene_symbol','基因符号'],0),alpha:.05,lfc:1,labels:10,pin:'',pt:2.25}
 case 'heat':return {...shared,id:gene,features:'',samples:'',maxRows:24,maxCols:32,scale:input.z?'given':'row',cluster:'both',distance:'euclidean',cap:2,annotate:false}
 case 'go':case 'kegg':return {...shared,term:f(['Description','term_name','name','pathway','term','名称'],1),code:f(['ID','GO_ID','kegg_id','term_id','编号']),count:f(['Count','overlap','hits','N']),ratio:f(['GeneRatio','ratio','gene_ratio','比例']),size:f(['BgRatio','backgroundRatio','bg_ratio']),p:p||'',adjust:rawProb(p)?'bh':'provided',members:f(['geneID','genes','members','core_enrichment','leadingEdge']),scope:'BP',minSize:10,maxSize:500,top:10,alpha:.05,show:'all',metric:'ratio',style:'dots',background:'measured',base:input.mode||'result',version:input.version||'',species:input.species||''}
 case 'venn':return {...shared,group:f(['set','group','cluster','集合','组别'],0),item:f(['member','item','gene','geneID','element','id','成员'],1),format:input.wide?'wide':'long',sets:[],style:'auto',upper:false,percent:false,limit:18}
 case 'roc':{
   const status=f(['event','status','outcome','label','actual','y','malignant','事件','结局'],0)
   const time=f(['years','time','days','months','followup','survival_time','随访时间','时间'])
   const scores=sampleColumns(d,[status,time]).filter(x=>!/^(?:id|index|patientid|sample|row|caseid|subject|fold)$/i.test(idKey(x)))
   return {...shared,status,time,mode:time?'time':'binary',scores:scores.slice(0,time?1:3),horizons:'1, 3, 5',unit:time==='days'?'days':time==='months'?'months':'years',interval:!time,reverse:false}
 }
 case 'violin':{
   const group=f(['group','cluster','cell_type','category','ident','condition','分组','组别'],0)
   return {...shared,group,features:sampleColumns(d,[group]).slice(0,5),band:1,medians:true,showDots:'small',equal:false,scale:'feature',order:''}
 }
 case 'chord':return {...shared,left:f(['source','from','gene','ligand','feature','起点'],0),right:f(['target','to','pathway','term','category','终点'],1),weight:f(['weight','value','count','strength','score','权重']),maxLeft:22,maxRight:8,focus:'',minWeight:0}
 }
 throw Error(t('未知图形。','Unknown plot.'))
}
export const pointsFromTable=(tab,n=18)=>tab?.slice(0,n+1)||[]
export function toCSV(rows){
 // Keep signed numeric values numeric, protect spreadsheet formula triggers in labels.
 return '\ufeff'+Papa.unparse(rows.map(r=>r.map(s=>typeof s==='string'&&/^[\s\x00]*[=+\-@\t\r＝＋－＠]/.test(s)&&number(s)==null?"'"+s:s)),{newline:'\r\n',quotes:true})
}
export const sampleURL=k=>new URL('./samples/'+k+'.zip',import.meta.url).href
let archiveCache=new Map()
export async function archive(k){
 if(!Object.hasOwn(publicArchives,k))throw Error('Unknown example')
 if(!archiveCache.has(k)){
  const p=(async()=>{
   const manifest=publicArchives[k],response=await fetch(sampleURL(k)+'?id='+manifest.sha256.slice(0,14))
   need(response.ok,'公开示例加载失败，请重新加载页面。','Could not load the example. Reload the page.')
   const bin=new Uint8Array(await response.arrayBuffer())
   need(bin.length===manifest.bytes&&await sha(bin)===manifest.sha256,'校验失败，请刷新后重试。','Reference integrity check failed. Refresh and retry.')
   const files=unzipSync(bin),get=name=>strFromU8(files[name])
   return k==='human-go'?{genes:JSON.parse(get('genes.json')),terms:JSON.parse(get('terms.json')),source:get('SOURCE.txt'),meta:JSON.parse(get('metadata.json'))}:Object.fromEntries(Object.keys(files).map(n=>[n,get(n)]))
  })().catch(err=>{archiveCache.delete(k);throw err})
  archiveCache.set(k,p)
 }
 return archiveCache.get(k)
}
