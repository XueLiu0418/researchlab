import {t,parseCSV,sha} from './labkit.mjs?v=4f315cf3fdc053'
import {jStat,unzipSync,strFromU8} from './vendor/research.mjs'
const ok=(v,z,e)=>{if(!v)throw Error(t(z,e))}
const labels=Array.from({length:22},(_,i)=>String(i+1)).concat(['X','Y','MT'])
const clean=s=>String(s??'').trim()
const num=s=>/^[+\-]?(?:\d+\.?\d*|\.\d+)(?:e[+\-]?\d+)?$/i.test(s)&&Number.isFinite(+s)?Number(s):null
const bySignificance=(a,b)=>b.log-a.log||a.order-b.order||a.pos-b.pos||a.row-b.row
export function negLog(p){
 // Preserve scientific notation below machine range, never replace zero by a guessed value.
 const m=/^\+?((?:\d+\.?\d*|\.\d+))(?:e([+-]?\d+))?$/i.exec(clean(p))
 if(!m)return null
 const exponent=Number(m[2]||0),v=Number(m[1])
 if(!(v>0&&Number.isFinite(v))||!Number.isInteger(exponent))return null
 const z=-Math.log10(v)-exponent
 return z>=0&&z<=1e6?Math.max(0,z):null
}
export const showP=log=>!Number.isFinite(log)?'—':log>4?Number((10**(Math.ceil(log)-log)).toPrecision(3))+'e-'+Math.ceil(log):Number((10**(-log)).toPrecision(4)).toString()
export const variantDemo=async type=>{
 const asset=type==='cad'?'cad-associations.zip':'qqman-demo.zip'
 const url=new URL('./samples/'+asset,import.meta.url)
 const r=await fetch(url);if(!r.ok)throw Error(t('示例加载失败','Example unavailable'))
 return strFromU8(unzipSync(new Uint8Array(await r.arrayBuffer()))['variants.csv'])
}
export async function inputVariants(text){
 ok(text.length<=50*1024**2,'限 50 MB 的汇总统计文件。','The summary table limit is 50 MB.')
 const rows=parseCSV(text)
 ok(rows.length>0&&rows.length<=350000,'支持 1–350000 行。更大文件请按染色体拆分并选择子集模式。','Use 1–350,000 rows. For larger files, split by chromosome and select subset mode.')
 const keys=Object.keys(rows[0])
 ok(keys.every(k=>k&&k.length<100&&!Object.hasOwn(Object.prototype,k)&&!/^(name|patient|mrn|subject[_ ]?id|individual|姓名|身份证号|病历号|样本编号)$/i.test(k)),'请只导入变异级汇总值，检查表头。','Check column names. Only variant summary data are supported.')
 const first=re=>keys.find(k=>re.test(k))||''
 const cols={id:first(/^(SNP|rs_?id|variant(_id)?|MarkerName|rs_number|ID)$/i),chr:first(/^(#?chr|chrom|chromosome)$/i),pos:first(/^(bp|pos|base_pair_location|position|chr_pos)$/i),p:first(/^(p|pval|p[_-]?value|p\.value)$/i),log:first(/^(neg_log_10_p_value|mlog10p|logp|neglog10p)$/i),gene:first(/^(mapped_gene|gene|nearest_gene|gene_symbol)$/i),ea:first(/^(ea|a1|effect_allele)$/i),or:first(/^(or|odds_ratio)$/i),lo:first(/^(LCL|ci_lower|ci_lower_bound|or_lower|lower95)$/i),hi:first(/^(UCL|ci_upper|ci_upper_bound|or_upper|upper95)$/i)}
 return {rows,keys,cols,sha:await sha(text)}
}
function groupSignals(values,threshold,width){
 // Single-linkage grouping on consecutive significant coordinates only. No LD assumptions.
 const hits=values.filter(q=>q.log>=threshold)
 const regions=[]
 for(const q of hits){
   let g=regions.at(-1)
   if(!g||q.chr!==g.chr||q.pos-g.end>width){g={chr:q.chr,start:q.pos,end:q.pos,n:0,lead:q};regions.push(g)}
   g.end=q.pos;g.n++
   if(bySignificance(q,g.lead)<0)g.lead=q
 }
 return regions.sort((a,b)=>bySignificance(a.lead,b.lead))
}
function nullGraph(rank,oneDf){
 const n=rank.length
 let lambda=null
 if(oneDf){
   const mid=[rank[(n-1)>>1],rank[n>>1]]
   if(mid.every(q=>q.log<12)){
     const med=mid.map(q=>jStat.normal.inv((10**(-q.log))/2,0,1)**2)
     lambda=(med[0]+med[1])/(2*0.4549364231195727)
   }
 }
 const points=rank.map((q,i)=>({x:-Math.log10((i+.5)/n),y:q.log,id:q.id}))
 const ids=new Set([1,n])
 for(let j=0;j<=120;j++){
   ids.add(Math.round(n**(j/120)))
   ids.add(Math.max(1,Math.round(n*j/120)))
 }
 const band=Array.from(ids).sort((a,b)=>a-b).map(i=>{
   const low=jStat.beta.inv(.025,i,n+1-i),high=jStat.beta.inv(.975,i,n+1-i)
   return {rank:i,x:-Math.log10((i-.5)/n),lo:-Math.log10(high),hi:-Math.log10(low)}
 }).filter(q=>Number.isFinite(q.lo)&&Number.isFinite(q.hi)&&q.hi>=q.lo&&q.lo>=0)
 return {points,band,lambda}
}
export function variants(d,opt){
 const {cols:c,rows}=d
 const kind=opt.scale||'p',signal=kind==='log'?c.log:c.p
 ok([c.chr,c.pos,signal].every(k=>k&&d.keys.includes(k))&&new Set([c.chr,c.pos,signal]).size===3,'分别选择染色体、位置、P 值或 −log₁₀ P 列。','Use distinct columns for chromosome, position and P or −log₁₀ P.')
 const cutoff=negLog(opt.cutoff),gap=+opt.gap,span=+opt.span
 ok(cutoff!==null&&cutoff>0,'需指定 0 与 1 之间的 P 阈值。','Specify a P threshold strictly between 0 and 1.')
 ok(Number.isInteger(gap)&&gap>=0&&gap<=50000000&&span>0&&span<=1e8&&Number.isInteger(span),'检查距离合并和局部窗口参数。','Check distance grouping and the regional window.')
 const seen=new Set(),locations=new Set(),qc={input:rows.length,chr:0,position:0,p:0,zero:0,coincident:0,duplicates:0,orInvalid:0},out=[],excluded=[]
 const missing=x=>!x||/^(NA|N\/A|\.|\?)$/i.test(x)
 const issue=(row,k)=>{qc[k]++;excluded.push([row,k])}
 for(let j=0;j<rows.length;j++){
   const z=rows[j],row=j+1
   const chr=clean(z[c.chr]).toUpperCase().replace(/^CHR/,'').replace(/^0+(?=[0-9])/,'').replace(/^M$/,'MT'),order=labels.indexOf(chr),pos=num(z[c.pos])
   if(order<0){issue(row,'chr');continue}
   if(!Number.isSafeInteger(pos)||pos<1){issue(row,'position');continue}
   const raw=clean(z[signal]),log=kind==='log'?num(raw):negLog(raw)
   if(log==null||log<0||log>1e6){issue(row,kind==='p'&&/^0+(?:\.0*)?(?:e[+-]?\d+)?$/i.test(raw)?'zero':'p');continue}
   const loc=chr+':'+pos,id=missing(z[c.id])?loc:clean(z[c.id]).slice(0,125),ea=clean(z[c.ea]).slice(0,42)
   if(locations.has(loc))qc.coincident++
   locations.add(loc)
   const ref=[id,loc,ea].join('\t')
   if(seen.has(ref))qc.duplicates++
   seen.add(ref)
   const effect=num(z[c.or]),lo=num(z[c.lo]),hi=num(z[c.hi])
   const hasCI=effect>0&&lo>0&&lo<=effect&&hi>=effect
   if(c.or&&c.lo&&c.hi&&(!missing(z[c.lo])||!missing(z[c.hi]))&&!hasCI)qc.orInvalid++
   out.push({chr,order,pos,id,ea,log,p:kind==='p'?raw:showP(log),row,gene:clean(z[c.gene]).slice(0,140),or:effect>0?effect:null,lo:hasCI?lo:null,hi:hasCI?hi:null,hasCI})
 }
 ok(out.length,'未检出有效记录。核查列、物种、坐标及 P 值尺度。','No valid records. Verify columns, species, coordinates and P scale.')
 out.sort((a,b)=>a.order-b.order||a.pos-b.pos||a.row-b.row)
 const rank=out.slice().sort(bySignificance)
 const groups=groupSignals(out,cutoff,gap),hits=groups.reduce((s,q)=>s+q.n,0)
 const focus=clean(opt.search||'').toUpperCase()
 const lead=focus?rank.find(a=>a.id.toUpperCase()===focus||(a.chr+':'+a.pos)===focus||a.gene.toUpperCase().split(/[|,; ]+/).includes(focus)):rank[0]
 ok(lead,'未找到该 rs 编号、坐标或映射基因。','No match for that ID, coordinate or mapped gene.')
 const near=out.filter(q=>q.order===lead.order&&Math.abs(lead.pos-q.pos)<=span)
 const chr=labels.map((name,i)=>({name,i,n:0,start:Infinity,end:0,hits:0}))
 for(const q of out){
   const c=chr[q.order];c.n++;c.start=Math.min(c.start,q.pos);c.end=Math.max(c.end,q.pos);if(q.log>=cutoff)c.hits++
 }
 const full=!!opt.full&&opt.source!=='cad'&&qc.duplicates===0&&qc.zero===0&&out.length>=2
 const qq=full?nullGraph(rank,!!opt.df1):null
 const ci=rank.filter(z=>z.hasCI&&!missing(z.ea)).slice(0,7)
 return {out,rank,chr:chr.filter(q=>q.n),locations:locations.size,qc,excluded,groups,lead,near,cutoff,hits,qq,ci,opts:{...opt,gap,span,scale:kind},hash:d.sha}
}
export function variantExports(r){
 const keys=['chr','pos','id','ea','log','p','gene','or','lo','hi','row']
 return {
 'statistics.csv':[keys,...r.out.map(q=>keys.map(k=>q[k]))],
 'regions.csv':[['chr','start','end','records','lead','minus_log10p'],...r.groups.map(g=>[g.chr,g.start,g.end,g.n,g.lead.id,g.lead.log])],
 'excluded.csv':[['data_row','reason'],...r.excluded],
 'regional.csv':[keys,...r.near.map(q=>keys.map(k=>q[k]))],
 ...(r.qq?{'qq-envelope.csv':[['rank','expected','lower','upper'],...r.qq.band.map(q=>[q.rank,q.x,q.lo,q.hi])],'qq.csv':[['id','expected','observed'],...r.qq.points.map(q=>[q.id,q.x,q.y])]}:{})
 }
}
