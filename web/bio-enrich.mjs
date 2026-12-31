import {t} from './labkit.mjs?v=2828c03623818f'
import {archive,bh,clean,grid,guess,index,need,number,range,uniq,blank,toCSV} from './bio-parse.mjs?v=2828c03623818f'
import {goVersion} from './bio-resources.mjs?v=2828c03623818f'

const splitGenes=s=>String(s||'').split(/[|,;\/\s，；]+/).map(clean).filter(Boolean)
export const tokens=s=>uniq(splitGenes(s))
const symbol=g=>g.replace(/^(ENSG\d+)\.\d+$/,'$1')
const cleanID=x=>clean(x).replace(/^hsa:(?=\d+$)/i,'')
export function parseTerms(text){
 const raw=String(text||'').replace(/^\ufeff/,'').trim()
 need(raw.length>0&&raw.length<=36e6,'请提供不超过 36 MB 的通路注释。','Supply a term mapping up to 36 MB.')
 const map=new Map()
 let n=0
 const add=(id,label,a)=>{
   id=clean(id).replace(/^path:/,'');label=clean(label||'')
   need(id.length>0&&id.length<=256,'通路编号缺失或过长。','Missing or overlong term ID.')
   if(!map.has(id))map.set(id,{id,label:label||id,genes:new Set()})
   const entry=map.get(id)
   if(label&&entry.label===id)entry.label=label
   need(!label||label===entry.label,'同一编号对应多个名称。请核实 '+id+'。','Conflicting descriptions for '+id+'.')
   for(const gene of a){const x=cleanID(gene);if(x){entry.genes.add(x);n++}}
   need(n<=1500000&&map.size<=60000,'单次支持 150 万条映射和 6 万个条目。','Limit the mapping to 1.5 million memberships and 60,000 terms.')
 }
 const lines=raw.split(/\r?\n|\r/).filter(x=>x.trim()&&!x.trim().startsWith('#'))
 need(lines.length&&lines.length<=600000,'请核对注释格式和行数。','Check the mapping and row count.')
 const first=lines[0].split('\t')
 if(first.length===2&&first.some(x=>x.startsWith('path:'))){
    for(const line of lines){
     let [term,member,...other]=line.split('\t')
     if(member?.startsWith('path:'))[term,member]=[member,term]
     need(!other.length&&term.startsWith('path:')&&member,'请核对 KEGG link 两列格式。','Check the two-column KEGG link format.')
     add(term,'',[member])
    }
 }else if(first.length>=3&&!first.some(x=>/^(gene|geneID|gene_id|member|genes|term_id|pathway_id|ensembl_genes)$/i.test(x))){
    for(const line of lines){
      const [id,label,...members]=line.split('\t')
      need(members.length>0,'每个 GMT 条目都需要基因成员。','Each GMT term must have members.')
      add(id,label==='na'||/^https?:/i.test(label)?'':label,members)
    }
 }else{
    const d=grid(lines.join('\n')),c=d.cols
    const k=guess(c,['term_id','pathway_id','go_id','ID','term','pathway','通路','条目'])
    const g=guess(c,['gene','gene_id','symbol','geneID','genes','ensembl_genes','member','基因'])
    const l=guess(c,['Description','term_name','pathway_name','name','名称'])
    need(k&&g&&k!==g,'请用 term、gene、description（可选）表头，或无表头的 GMT。','Use term, gene and optional description columns, or headerless GMT.')
    for(const row of d.rows)add(row[c.indexOf(k)],row[c.indexOf(l)],splitGenes(row[c.indexOf(g)]))
 }
 need(map.size>0&&n>0,'注释表中没有有效映射。','No memberships in mapping.')
 return [...map.values()]
}
// Right tail P(X >= x). Work in log space over the finite support to avoid factorial overflow.
export function fisherTail(N){
 const log=new Float64Array(N+1)
 for(let i=1;i<=N;i++)log[i]=log[i-1]+Math.log(i)
 const choose=(n,k)=>log[n]-log[k]-log[n-k]
 return (K,n,x)=>{
   const hi=Math.min(K,n)
   if(x<=Math.max(0,K+n-N))return 1
   if(x>hi)return 0
   let a=choose(K,x)+choose(N-K,n-x)-choose(N,n),max=a,total=1
   for(let i=x;i<hi;i++){
     a+=Math.log((K-i)*(n-i)/((i+1)*(N-K-n+i+1)))
     if(a>max){total=total*Math.exp(max-a)+1;max=a}
     else{
       const b=Math.exp(a-max)
       total+=b
       if(b<1e-18&&a<max-44)break
     }
   }
   return Math.min(1,Math.exp(max+Math.log(total)))
 }
}
let goIndex
function mapHuman(ref){
 if(goIndex?.ref===ref)return goIndex.index
 const index=new Map()
 ref.genes.forEach((gene,i)=>gene.forEach(key=>{
   if(!key)return
   index.set(key,index.has(key)&&index.get(key)!==i?-1:i)
 }))
 goIndex={ref,index}
 return index
}
export const exampleGO='GOA human · '+goVersion.generated.slice(0,10)+' / GO '+goVersion.version.split('/').at(-1)
export async function overRepresentation(kind,input,v,ref){
 const human=kind==='go'&&input.mode==='human'
 const rawQuery=splitGenes(input.query),rawU=splitGenes(input.universe)
 need(rawQuery.length>0&&rawU.length>0&&rawU.length<=500000&&rawQuery.length<=500000,'请同时提供候选基因和实际检测背景，每列最多 50 万项。','Supply candidate genes and the measured gene universe, each up to 500,000 entries.')
 const min=range(v.minSize,1,500000,true,'Min'),max=range(v.maxSize,min,500000,true,'Max')
 let sets,key,describe,version,metadata,allNames
 if(human){
    ref=ref||await archive('human-go')
    const m=mapHuman(ref)
    key=x=>{const b=symbol(cleanID(x)),i=m.get(b);return i!=null&&i>=0?i:'?'+b}
    describe=x=>typeof x==='number'?ref.genes[x][0]:x.slice(1)
    need(['BP','MF','CC','ALL'].includes(v.scope),'请选择 GO 类别。','Select a GO aspect.')
    sets=ref.terms.filter(r=>v.scope==='ALL'||r[2]===v.scope).map(([id,label,aspect,genes])=>({id,label,aspect,genes}))
    version=exampleGO;metadata=ref.source;allNames=ref.genes
 }else{
    sets=parseTerms(input.text)
    key=cleanID;describe=String;version=clean(v.version).slice(0,180)
    if(kind==='go'&&sets.every(s=>/^(?:hsa|mmu|rno|ko|map)[0-9]{5}$/i.test(s.id)))throw Error(t('检测到 KEGG 编号，请打开 KEGG。','KEGG identifiers detected. Open KEGG.'))
    if(kind==='kegg'&&sets.every(s=>/^GO:/i.test(s.id)))throw Error(t('检测到 GO 编号，请打开 GO。','GO identifiers detected. Open GO.'))
 }
 const orig=new Set(rawU.map(key)),qa=uniq(rawQuery.map(key)),annotated=new Set()
 for(const s of sets)for(const x of s.genes)if(orig.has(x))annotated.add(x)
 const univ=v.background==='annotated'?annotated:orig
 const outside=qa.filter(x=>!orig.has(x)),inside=qa.filter(x=>orig.has(x))
 const accepted=new Set(qa.filter(x=>univ.has(x)))
 const N=univ.size,n=accepted.size,mapped=qa.filter(x=>annotated.has(x)).length
 need(annotated.size&&mapped,'候选、背景与注释没有共同成员。请核对物种、基因编号或 GO 类别。','No shared identifiers across candidates, background and mapping. Check organism, ID type and GO aspect.')
 need(n>0&&n<N,'在所选背景内，候选基因需为非空真子集。','Candidates must form a nonempty proper subset of the selected universe.')
 const tail=fisherTail(N),rows=[]
 for(const s of sets){
    let size=0
    const hits=[]
    for(const i of s.genes)if(univ.has(i)){size++;if(accepted.has(i))hits.push(describe(i))}
    if(size<min||size>max)continue
    const k=hits.length,p=tail(size,n,k)
    rows.push({id:s.id,label:s.label,aspect:s.aspect||'',count:k,p,ratio:k/n,size,bg:N,den:n,fold:(k/n)/(size/N),hits})
 }
 need(rows.length&&rows.some(r=>r.count),'当前大小范围内没有命中条目，请检查基因集大小和编号。','No overlapping terms in this size range. Check gene set sizes and identifiers.')
 const adj=bh(rows.map(r=>r.p))
 rows.forEach((r,i)=>r.q=adj[i])
 const qaSet=new Set(qa)
 const audit=[['input','resolved','in_measured','in_query','annotated','in_test_universe'],...uniq([...rawQuery,...rawU]).map(x=>{
   const k=key(x)
   return [x,describe(k),+orig.has(k),+qaSet.has(k),+annotated.has(k),+univ.has(k)]
 })]
 return {rows,human,source:'calculated',version,metadata,scope:human?v.scope:'',min,max,background:v.background,
  info:{N,n,raw:rawQuery.length,query:qa.length,measured:orig.size,measuredRaw:rawU.length,inside:inside.length,matched:mapped,annotated:annotated.size,
   outside:outside.length,terms:sets.length,duplicates:rawQuery.length-qa.length,unmapped:human?[...orig].filter(x=>typeof x!=='number').length:0},
  audit,adjust:'bh'}
}
function fraction(s){
 if(blank(s))return {}
 const a=String(s).split('/').map(number)
 if(a.length===2&&Number.isSafeInteger(a[0])&&Number.isSafeInteger(a[1])&&a[0]>=0&&a[1]>0&&a[0]<=a[1])return {value:a[0]/a[1],num:a[0],den:a[1]}
 if(a.length===1&&a[0]!=null&&a[0]>=0&&a[0]<=1)return {value:a[0]}
 throw Error(t('比例应为 0–1 小数或分数，如 7/25。','Use a proportion in [0, 1] or a fraction such as 7/25.'))
}
export function fromResults(kind,d,v){
 const loc=k=>index(d,v[k],true)
 const a=loc('term'),b=loc('code'),c=loc('count'),g=loc('ratio'),m=loc('members'),f=loc('size'),p=loc('p')
 need((a>=0||b>=0)&&p>=0&&(c>=0||g>=0),'请选择条目名称、P 值及 Count 或 GeneRatio 列。','Choose term, P and Count or GeneRatio columns.')
 const rows=[]
 for(const [i,r] of d.rows.entries()){
   const id=r[b]||r[a],label=r[a]||id,pr=number(r[p])
   const ratio=fraction(r[g]),bg=fraction(r[f]),count=number(r[c])??ratio.num
   need(id&&Number.isSafeInteger(count)&&count>=0&&pr!=null&&pr>=0&&pr<=1&&
    (ratio.value==null||(ratio.value>0)===(count>0))&&(ratio.num==null||ratio.num===count)&&(!bg.num||count<=bg.num)&&bg.value!==0,
    '第 '+(i+2)+' 行的名称、命中数、比例或 P 值不一致。','Check the term, hit count, ratio and P in row '+(i+2)+'.')
   const hits=uniq(splitGenes(r[m]))
   rows.push({id,label,count,hits,p:v.adjust==='bh'?pr:null,q:pr,ratio:ratio.value??null,den:ratio.den??null,size:bg.num??null,bg:bg.den??null,fold:bg.value&&ratio.value?ratio.value/bg.value:null})
 }
 need(uniq(rows.map(r=>r.id)).length===rows.length,'条目重复，请先选定一个对比或拼接组别与条目编号。','Duplicate terms. Select one contrast or combine group and term IDs.')
 if(kind==='kegg'&&rows.every(r=>/^GO:\d+/.test(r.id)))throw Error(t('检测到 GO 结果，请切换到 GO。','These appear to be GO results. Switch to GO.'))
 if(kind==='go'&&rows.every(r=>/^(hsa|rno|mmu|map|ko)\d{5}$/.test(r.id)))throw Error(t('检测到 KEGG 结果，请切换到 KEGG。','These appear to be KEGG results. Switch to KEGG.'))
 if(v.adjust==='bh'){
   const q=bh(rows.map(r=>r.p));rows.forEach((r,i)=>r.q=q[i])
 }
 return {rows,source:'replot',adjust:v.adjust,version:clean(v.version).slice(0,180),mismatch:rows.filter(r=>r.hits.length&&r.hits.length!==r.count).length}
}
export async function enrich(kind,input,d,v,ref){
 const s=input.mode==='result'?fromResults(kind,d,v):await overRepresentation(kind,input,v,ref)
 const top=range(v.top,1,24,true,'Top'),alpha=range(v.alpha,1e-300,1,false,'α')
 const metric=v.metric
 const eligible=s.rows.filter(r=>r.count>0)
 need(eligible.every(r=>Number.isFinite(r[metric])),'所选横轴缺少数据。只有命中数时请选择 Count，展示富集倍数还需要 BgRatio。','Data for the requested axis are missing. Choose Count or supply GeneRatio and BgRatio for fold enrichment.')
 s.rows.sort((a,b)=>a.q-b.q||(a.p??1)-(b.p??1)||b.count-a.count||a.id.localeCompare(b.id))
 const sig=s.rows.filter(r=>r.count&&r.q<=alpha)
 const show=(v.show==='sig'?sig:s.rows.filter(r=>r.count)).slice(0,top)
 need(show.length,'此阈值下无校正后显著条目。可选择同时显示未过阈值的条目。','No terms pass this adjusted threshold. Choose to show all ranked hits.')
 const table=[['ID','Description','Count','GeneRatio','BgRatio','pvalue','p.adjust','fold','aspect','geneID','shown'],...s.rows.map(r=>[r.id,r.label,r.count,r.den?r.count+'/'+r.den:r.ratio,r.bg?r.size+'/'+r.bg:null,r.p,r.q,r.fold,r.aspect||'',r.hits.join('/'),+show.includes(r)])]
 const tables={terms:table}
 if(s.audit)tables.identifiers=s.audit
 return {...s,kind,top,alpha,sig:sig.length,metric,show,tables,links:show.reduce((a,r)=>a+r.hits.length,0)}
}
export function linksFromTerms(model){
 const rows=[['source','target','weight']]
 for(const row of model.show)for(const gene of row.hits)rows.push([gene,row.label+' · '+row.id,1])
 need(rows.length>1,'请提供 geneID 成员列或先计算富集。','Supply a geneID member column or calculate enrichment first.')
 return toCSV(rows)
}
