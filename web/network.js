// Published human associations and report-level signals. All local, aggregate-only exports.
import {t,h,n,field,area,select,table,save,zip,csv,sha,styleSheet,listenWhileMounted,useButtons,parseCSV} from './labkit.mjs?v=e268544052fa96'
import {unzipSync,strFromU8} from './vendor/research.mjs'
import {control as b,hint,flag,sources,stats,artButtons,artSection,artPackage,optionsChanged,attachNotes} from './analysis-plate.mjs?v=e268544052fa96'
import {plate,labels,colors,axes,axisRange,mark,mid,end,seg,box,glyph,ink,white,muted,light,rule,tip,short,mix,ci,turns} from './clinical-art.mjs?v=e268544052fa96'
import {receive} from './handoffs.mjs?v=e268544052fa96'
const refs=[
 ['Drug–target network · Nature Biotechnology','https://www.nature.com/articles/nbt1338'],
 ['ChEMBL 37 · EMBL-EBI','https://www.ebi.ac.uk/chembl/'],
 ['CC BY-SA 3.0 · ChEMBL','https://creativecommons.org/licenses/by-sa/3.0/'],
 ['Reactome','https://reactome.org/userguide/analysis'],
 ['openFDA · FAERS','https://open.fda.gov/apis/drug/event/'],
 ['READUS-PV · Drug Safety','https://doi.org/10.1007/s40264-024-01421-9'],
 ['Cytoscape','https://manual.cytoscape.org/en/stable/Creating_Networks.html']
]
const exampleURL=new URL('./samples/network-evidence.zip?v=da38d8cecb03',import.meta.url)
const check=(ok,a,b)=>{if(!ok)throw Error(t(a,b))}
const asc=(a,b)=>a<b?-1:a>b?1:0
const clean=v=>String(v??'').trim().normalize('NFKC')
const labelsOf=a=>[...new Set(a)].sort(asc)
const key=(a,b)=>JSON.stringify([a,b])
const words=s=>labelsOf(clean(s).split(/[|;；，,]+/).map(clean).filter(Boolean))
const node=v=>{const s=clean(v);check(s&&s.length<=140&&!/[\x00-\x1F\x7F]/.test(s),'节点名称不能为空，最多 140 个字符且不能有控制字符。','Use nonempty labels up to 140 characters without control codes.');return s}
const get=(row,...names)=>{for(const q of names)if(Object.hasOwn(row,q))return clean(row[q]);return ''}
const drug=r=>get(r,'compound','drug','chemical','药物','暴露物','化合物','成分')
const term=r=>get(r,'event','outcome','reaction','事件','不良事件','表型')
const target=r=>get(r,'target','gene','symbol','靶点','基因')
const ref=r=>get(r,'source','reference','citation','来源','文献')
const records=n=>t(n+' 条',n+' records')
const summary=(x,d=2)=>Number.isFinite(x)?n(x,d):'—'
function asRows(rows){
 check(rows.length>0&&rows.length<=250000,'请使用 1–250,000 行数据。','Use 1–250,000 rows.')
 const columns=new Set();for(const row of rows)for(const k of Object.keys(row))columns.add(k)
 const entries=[...columns].map(k=>[k,clean(k).toLowerCase()])
 check(new Set(entries.map(a=>a[1])).size===entries.length,'整理后有重名列，请核对。','Duplicate normalized headers.')
 const keys=entries.map(a=>a[1])
 check(!keys.some(k=>/^(name|patient|patient_id|phone|date_of_birth|mrn|姓名|住院号|患者编号|病案号|身份证号?)$/.test(k)),'请使用公开的关联表、汇总计数或去标识报告编号。','Use association tables, counts or coded report identifiers only.')
 return rows.map(r=>Object.fromEntries(entries.map(([k,v])=>[v,r[k]])))
}
// Normalize a hypergeometric distribution by recurrence outwards from its mode.
// Two-sided probability-ordering Fisher, or upper tail for a prespecified gene set.
export function fisher(a,b,c,d,upper=false){
 const N=a+b+c+d,row=a+b,col=a+c
 const min=Math.max(0,row+col-N),max=Math.min(row,col)
 const mode=Math.max(min,Math.min(max,Math.floor((row+1)*(col+1)/(N+2))))
 const up=i=>(row-i)*(col-i)/((i+1)*(N-row-col+i+1))
 const down=i=>i*(N-row-col+i)/((row-i+1)*(col-i+1))
 let obs=1
 if(!upper){
    for(let i=mode;i>a&&obs>0;i--)obs*=down(i)
    for(let i=mode;i<a&&obs>0;i++)obs*=up(i)
 }
 const count=(i,p)=>upper?i>=a:p<=obs*(1+1e-10)
 let all=1,selected=count(mode,1)?1:0,u=1
 for(let i=mode;i<max;){u*=up(i++);if(u<1e-310)break;all+=u;if(count(i,u))selected+=u}
 u=1
 for(let i=mode;i>min;){u*=down(i--);if(u<1e-310)break;all+=u;if(count(i,u))selected+=u}
 return Math.min(1,Math.max(0,selected/all))
}
export function adjust(tests){
 const ranked=tests.slice().sort((a,b)=>a.p-b.p)
 let q=1
 for(let j=ranked.length-1;j>=0;j--){q=Math.min(q,ranked[j].p*ranked.length/(j+1));ranked[j].q=q}
 return tests
}
export function mechanisms(records){
 const rows=asRows(records),edges=new Map(),types=new Map(),name=new Map()
 check(rows.length<=50000,'一次最多读取 50,000 条证据。','Limit of 50,000 evidence rows.')
 for(const r of rows){
   const compound=node(drug(r)),to=node(target(r)).toUpperCase()
   const rawType=get(r,'target_type','类型','靶点类型').toLowerCase()||'protein'
   check(/^(protein|gene|single protein|family|protein family|蛋白家族|家族|基因|蛋白|复合物|complex)$/.test(rawType),'target_type 支持 protein、family 或 complex。','Use protein, family or complex for target_type.')
   const type=/family|家族/.test(rawType)?'family':/complex|复合物/.test(rawType)?'complex':'protein'
   check(!types.has(to)||types.get(to)===type,'同名靶点被标为不同类型，请先核对。','A target has conflicting types. Resolve them first.')
   types.set(to,type)
   if(r.target_name)name.set(to,clean(r.target_name))
   const k=key(compound,to)
   if(!edges.has(k))edges.set(k,{compound,target:to,type,actions:new Set(),sources:new Set(),components:new Set(),ids:new Set(),count:0})
   const e=edges.get(k)
   e.count++
   for(const v of words(get(r,'components','成员')))e.components.add(node(v).toUpperCase())
   const act=get(r,'action','interaction','作用','关系')
   if(act)e.actions.add(act)
   if(ref(r))e.sources.add(ref(r))
   if(r.evidence_id)e.ids.add(clean(r.evidence_id))
 }
 const list=Array.from(edges.values(),e=>({...e,actions:labelsOf(e.actions),sources:labelsOf(e.sources),ids:labelsOf(e.ids),components:labelsOf(e.components),title:name.get(e.target)||e.target}))
 const compounds=labelsOf(list.map(e=>e.compound)),targets=labelsOf(types.keys())
 check(compounds.length<=500&&targets.length<=10000,'单张图支持 500 个药物或暴露物与 10,000 个靶点。','A network supports up to 500 compounds and 10,000 targets.')
 return {list,compounds,targets,evidence:rows.length,noRefs:rows.filter(r=>!ref(r)).length}
}
export function graph(m,{focus='',proteins=false}={}){
 const selected=m.list.filter(e=>!proteins||e.type==='protein')
 const byDrug=new Map(),byTarget=new Map()
 const add=(map,x,y)=>{if(!map.has(x))map.set(x,new Set());map.get(x).add(y)}
 for(const e of selected){add(byDrug,e.compound,e.target);add(byTarget,e.target,e.compound)}
 if(focus)check(byDrug.has(focus),'筛选后所选成分没有记录，请取消单蛋白限制或更换成分。','No matching targets. Change the compound or turn off protein-only filtering.')
 check(selected.length,'筛选后没有关联。','No associations after filtering.')
 const sortDegree=(a,b)=>b[1].size-a[1].size||asc(a[0],b[0])
 const degree=map=>[...map].sort(sortDegree).map(([id,links])=>({id,degree:links.size}))
 const degrees=degree(byDrug),targets=degree(byTarget)
 const expanded=targets.reduce((z,r)=>z+r.degree*(r.degree-1)/2,0)
 check(focus||expanded<=1000000,'网络过密，请选择单一成分进行比较。','Dense network. Choose one compound for comparison.')
 const pairs=[],ids=labelsOf(byDrug.keys())
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
    const a=ids[i],b=ids[j]
    if(focus&&focus!==a&&focus!==b)continue
    const u=byDrug.get(a),v=byDrug.get(b),hits=[]
    if(u.size<=v.size){for(const item of u)if(v.has(item))hits.push(item)}
    else{for(const item of v)if(u.has(item))hits.push(item)}
    if(hits.length)pairs.push({a,b,shared:hits.length,union:u.size+v.size-hits.length,jaccard:hits.length/(u.size+v.size-hits.length),hits:hits.sort(asc)})
 }
 pairs.sort((a,b)=>b.jaccard-a.jaccard||b.shared-a.shared||asc(a.a,b.a)||asc(a.b,b.b))
 // Separate the focal query from its comparison network.
 const query=selected.filter(e=>!focus||e.compound===focus),genes=labelsOf(query.filter(e=>e.type==='protein').map(e=>e.target))
 const seenDrug=new Set(),seenTarget=new Set()
 let components=0
 for(const id of ids)if(!seenDrug.has(id)){
    const stack=[id];seenDrug.add(id);components++
    while(stack.length){
      const u=stack.pop()
      for(const k of byDrug.get(u))if(!seenTarget.has(k)){
         seenTarget.add(k)
         for(const v of byTarget.get(k))if(!seenDrug.has(v)){seenDrug.add(v);stack.push(v)}
      }
    }
 }
 return {degrees,targets,byDrug,byTarget,selected,query,genes,pairs,components,density:selected.length/(byDrug.size*byTarget.size),focus}
}

function fromReports(rows){
 const map=new Map()
 let old=0,repeat=0
 for(const r of rows){
   const id=node(get(r,'report_id','报告编号')),v=get(r,'version','版本')||'1'
   check(/^\d{1,9}$/.test(v),'版本应是非负整数。','Use integer version numbers.')
   if(!map.has(id)||map.get(id).v<+v){
     if(map.has(id)){old+=map.get(id).rows;repeat-=map.get(id).repeat}
     map.set(id,{v:+v,rows:0,repeat:0,drugs:new Set(),events:new Set()})
   }
   const entry=map.get(id)
   if(+v<entry.v){old++;continue}
   entry.rows++
   const ds=words(drug(r)),es=words(term(r))
   check(ds.length&&es.length,'每个报告行都需要成分与事件。请使用完整的背景报告集。','Every report row must include a compound and an event. Include background reports.')
   const before=entry.drugs.size+entry.events.size
   for(const a of ds)entry.drugs.add(node(a))
   for(const a of es)entry.events.add(node(a))
   if(entry.drugs.size+entry.events.size===before){repeat++;entry.repeat++}
 }
 const dc=new Map(),ec=new Map(),duo=new Map(),N=map.size
 const add=(m,x)=>m.set(x,(m.get(x)||0)+1)
 let work=0
 for(const r of map.values()){
    work+=r.drugs.size*r.events.size
    check(work<=2500000,'报告内交叉组合过多，请导入汇总四格表。','Too many within-report combinations. Import aggregate tables.')
    for(const d of r.drugs)add(dc,d)
    for(const e of r.events)add(ec,e)
    check(dc.size*ec.size<=10000,'交叉组合超过一万。请按预设研究问题准备汇总四格表。','Over 10,000 pairs. Supply aggregate tables for prespecified questions.')
    for(const d of r.drugs)for(const e of r.events)add(duo,key(d,e))
 }
 check(dc.size>=2&&ec.size>=2,'缺少参照，请同时纳入未报告该成分或该事件的对照报告。','Missing comparator. Include reports without the compound or event.')
 const cells=[]
 let excluded=0
 for(const [compound,total] of dc)for(const [event,events] of ec){
    if(!total||!events||total===N||events===N){excluded++;continue}
    const a=duo.get(key(compound,event))||0,b=total-a,c=events-a,d=N-a-b-c
    cells.push({compound,event,a,b,c,d})
 }
 return {cells,old,repeat,excluded,N}
}
function count(z){
 const v=clean(z)
 check(/^\d+$/.test(v)&&Number.isSafeInteger(+v)&&+v<=50000000,'a、b、c、d 必须是非负整数。','Use nonnegative integer counts a, b, c and d.')
 return +v
}
export function signalTests(input){
 const rows=asRows(input)
 const raw=Object.hasOwn(rows[0],'report_id')||Object.hasOwn(rows[0],'报告编号')
 const {cells,old=0,repeat=0,excluded=0}=raw?fromReports(rows):{cells:rows}
 check(cells.length&&cells.length<=10000,'可比较组合需为 1–10,000 对。','Use 1–10,000 evaluable pairs.')
 const unique=new Set(),dc=new Map(),ec=new Map(),tests=[]
 let N=null
 const same=(m,k,total)=>{
    check(!m.has(k)||m.get(k)===total,'相同成分或事件的边际合计不一致，请统一报告时间和背景。','Inconsistent margins for a compound or event. Use one time window and denominator.')
    m.set(k,total)
 }
 for(const r of cells){
    const compound=node(drug(r)),event=node(term(r))
    const id=key(compound,event)
    check(!unique.has(id),'四格表有重复组合，请先去重。','Duplicate compound–event table.')
    unique.add(id)
    const [a,b,c,d]=[r.a,r.b,r.c,r.d].map(count)
    const total=a+b+c+d
    if(N===null)N=total
    check(total===N&&N<=50000000&&Math.min(a+b,c+d,a+c,b+d)>0,'请使用同一背景总数（最多五千万），每个边际合计均须大于 0。','Use a single population of at most 50 million reports and nonzero table margins.')
    same(dc,compound,a+b);same(ec,event,a+c)
    const k=Math.min(a,b,c,d)===0?.5:0,A=a+k,B=b+k,C=c+k,D=d+k
    const ror=A*D/(B*C),prr=A/(A+B)/(C/(C+D))
    const ro=1.95996398454*Math.sqrt(1/A+1/B+1/C+1/D)
    const pr=1.95996398454*Math.sqrt(1/A-1/(A+B)+1/C-1/(C+D))
    const p=fisher(a,b,c,d)
    tests.push({compound,event,a,b,c,d,ror,lo:ror*Math.exp(-ro),hi:ror*Math.exp(ro),prr,prrLo:prr*Math.exp(-pr),prrHi:prr*Math.exp(pr),p,corrected:!!k,source:ref(r),matched:r.matched||''})
 }
 adjust(tests)
 return {raw,old,repeat,excluded,N,tests,rows:rows.length,compounds:labelsOf(dc.keys()),events:labelsOf(ec.keys())}
}
export function evidence(s,{focus='',minimum=3,qmax=.05}={}){
 check(Number.isInteger(minimum)&&minimum>=1&&minimum<=1000000&&Number.isFinite(qmax)&&qmax>0&&qmax<=1,'请设置正整数最低联合报告数和 (0,1] 内的 q 阈值。','Specify a positive integer minimum and a q threshold in (0,1].')
 const flags=row=>row.a>=minimum&&row.lo>1&&row.q<=qmax
 const list=s.tests.filter(z=>!focus||z.compound===focus).map(z=>({...z,flag:flags(z)}))
 list.sort((a,b)=>Number(b.flag)-Number(a.flag)||a.q-b.q||b.a-a.a||asc(a.compound,b.compound)||asc(a.event,b.event))
 check(list.length,'该成分无数据。','No data for this compound.')
 return {...s,focus,list,minimum,qmax,flags:list.filter(z=>z.flag).length,zero:list.filter(z=>z.corrected).length}
}
export function geneSets(records){
 const map=new Map()
 for(const r of asRows(records)){
   const id=node(get(r,'term','pathway','outcome','phenotype','disease','通路','疾病','表型','结局')),genes=words(get(r,'target','gene','genes','基因','靶点'))
   check(genes.length,'集合行缺少基因列。','A gene set row has no genes.')
   if(!map.has(id))map.set(id,{id,label:id,genes:new Set()})
   for(const a of genes)map.get(id).genes.add(node(a).toUpperCase())
 }
 return [...map.values()]
}
export function enhance(query,terms,background){
 const raw=labelsOf(query.map(k=>clean(k).toUpperCase())),all=new Set(background.map(g=>clean(g).toUpperCase()).filter(Boolean))
 const use=new Set(raw.filter(g=>all.has(g))),N=all.size,k=use.size
 check(N>=2&&N<=200000&&k>0&&k<N,'背景须含有部分候选基因和可比较的其他基因，最多 20 万个符号。','The universe must contain candidate and noncandidate genes, up to 200,000 symbols.')
 const tests=[]
 for(const {id,label,genes} of terms){
   const pool=[...genes].filter(a=>all.has(a)),size=pool.length
   if(!size||size===N)continue
   const hits=pool.filter(a=>use.has(a)),a=hits.length
   tests.push({id,label,size,count:a,hits,p:fisher(a,k-a,size-a,N-k-size+a,true),fold:a*N/(k*size)})
 }
 check(tests.length,'背景与集合没有可比较的交集，请核对物种和标识体系。','No testable sets. Check species and identifier systems.')
 adjust(tests)
 const hits=tests.filter(a=>a.count).sort((a,b)=>a.q-b.q||a.p-b.p||asc(a.id,b.id))
 return {N,k,missing:raw.filter(g=>!all.has(g)),query:[...use],tests,hits,nsets:terms.length}
}
export async function pathways(get=async uri=>new Uint8Array(await (await fetch(uri)).arrayBuffer())){
 const bin=await get(new URL('./samples/geo/symbol-reactome.bin',import.meta.url))
 check(await sha(bin)==='24ca6b888d65330864edf100cd70ab97cd0ffedfd62c317a91437b9b8b52ef6f','通路数据校验失败。','Pathway checksum mismatch.')
 const text=await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
 return text.trim().split(/\r?\n/).map(r=>{const [id,label,...genes]=r.split('\t');return {id,label,genes:new Set(genes.map(g=>g.toUpperCase()))}})
}
export async function example(get=async uri=>{
 const r=await fetch(uri);check(r.ok,'公开示例暂时无法读取。','Public example unavailable.');return new Uint8Array(await r.arrayBuffer())
}){
 const data=await get(exampleURL)
 check(await sha(data)==='da38d8cecb031c0e754a5caa46bdc3ab6d1e32266ac7b847f31599f022d17094','示例校验失败，请重新载入。','Example failed verification. Reload.')
 const group=unzipSync(data)
 const read=k=>parseCSV(strFromU8(group[k+'.csv']).replace(/^\uFEFF/,''))
 return {m:mechanisms(read('mechanisms')),s:signalTests(read('reports-active')),general:signalTests(read('reports')),source:strFromU8(group['README.txt'])}
}

const chemical=id=>/^[A-Z]{6,}$/.test(id)?id[0]+id.slice(1).toLowerCase():id
const trim=(s,size)=>{let v='',u=0;for(const x of String(s)){
  u+=/[^\u0000-\u02ff]/.test(x)?1.78:/[MW]/.test(x)?1.4:/[il.' ]/.test(x)?.55:1
  if(u>size)return v+'…';v+=x}return v}
const labelGene=(id,t)=>({
 CHEMBL2094118:t('β 肾上腺素受体','β-adrenoceptors'),
 CHEMBL2094251:t('α₁ 肾上腺素受体','α₁-adrenoceptors'),
 CHEMBL2095229:t('L 型钙通道','L-type channels')
})[id]||id
const eventText=(id,t)=>t(({Dizziness:'头晕',Headache:'头痛',Fatigue:'疲乏',Nausea:'恶心',Cough:'咳嗽',Dyspnoea:'呼吸困难'})[id]||id,id)
const figs=(v,title,subtitle,caption,rows,notes,overview,warning)=>{
 const fig=plate({v,title,subtitle,caption,rows,refs})
 return attachNotes(fig,v,overview,notes,false,warning)
}
const pText=q=>q<1e-300?'<1e−300':n(q,3)
function setPanel(r,t,cols){
 const shown=r.hits.slice(0,10),h=104+shown.length*28
 const cap=t('单侧超几何检验，按全部可检验集合做 BH 校正。点大小表示命中基因数。','Upper-tail hypergeometric tests across all eligible sets, with BH adjustment. Symbol area encodes overlap.')
 return {h,name:t('基因集交叠','Gene-set overlap'),caption:cap,note:t('背景','Background')+' n = '+r.N,draw:w=>{
   if(!shown.length)return glyph(25,71,t('无交叠','No overlaps'),15)
   const high=Math.max(...shown.map(z=>z.fold)),max=Math.max(1.1,high*1.1)
   const {X,fg}=axes({L:440,T:52,R:800,B:h-49,x:axisRange([],{fixed:[0,max]}),y:{min:0,max:1,ticks:[]},xname:t('富集倍数','Fold enrichment'),noY:true})
   let a=seg(X(1),52,X(1),h-49,rule,1,'4 4')+glyph(26,42,t('集合名称','Set'),13,'start',muted)+end(904,42,t('交叠','Overlap'),13,muted)+end(w-12,42,'BH q',13,muted)
   const top=Math.max(...shown.map(z=>z.count))
   shown.forEach((x,i)=>{
     const y=66+i*28,c=x.q<=.05?cols[0]:muted
     a+=tip(x.label+' · '+x.hits.join(', '),glyph(26,y+4,trim(x.label,49),14)+seg(X(0),y,X(x.fold),y,mix(c,white,.55),1.4)+mark(X(x.fold),y,c,0,Math.sqrt(x.count/top)*8)+end(904,y+4,x.count+' / '+x.size,14)+end(w-12,y+4,pText(x.q),14,c))
   })
   return a+fg
 }}
}
export function targetFigure(g,v,prov,ora=null){
 const t=labels(v),cols=colors(v),focal=g.focus
 const title=t('药物与靶点关联','Compound–target network')
 const order=labelsOf(g.selected.map(e=>e.target)).sort((a,b)=>g.byTarget.get(b).size-g.byTarget.get(a).size||asc(a,b))
 const focusT=focal?g.byDrug.get(focal):null
 const ts=(focal?order.filter(k=>focusT.has(k)):order).slice(0,15)
 const index=new Map(ts.map((s,i)=>[s,i]))
 let ds=g.degrees.filter(x=>ts.some(s=>g.byTarget.get(s).has(x.id))).map(x=>x.id)
 ds=ds.sort((a,b)=>Number(b===focal)-Number(a===focal)).slice(0,19)
 const avg=id=>{const a=ts.filter(k=>g.byTarget.get(k).has(id));return a.reduce((s,k)=>s+index.get(k),0)/a.length}
 ds.sort((a,b)=>avg(a)-avg(b)||asc(a,b))
 const edges=g.selected.filter(x=>ds.includes(x.compound)&&index.has(x.target))
 const nodes=ts.filter(k=>edges.some(e=>e.target===k))
 const H=Math.max(326,ds.length*23+94,nodes.length*25+95)
 const cap=t('每条连线为去重后的成分–靶点关联。方块代表家族或复合物，圆点代表单蛋白。','Each line is a unique pair. Squares denote families or complexes and circles denote single proteins.')
 const panelA={w:616,h:H,name:t('已记录的关联','Reported associations'),note:edges.length+' / '+g.selected.length+' '+t('条边','edges'),caption:cap,draw:w=>{
   const y=(i,m)=>m===1?H/2:69+(H-112)*i/(m-1)
   const left=178,right=426
   let content=end(left-9,43,t('药物或暴露物','Compound'),13,muted)+glyph(right+10,43,t('靶点','Target'),13,'start',muted)
   for(const edge of edges){
     const y1=y(ds.indexOf(edge.compound),ds.length),y2=y(nodes.indexOf(edge.target),nodes.length)
     const focus=!focal||focal===edge.compound,c=focus?cols[0]:rule
     content+=tip(chemical(edge.compound)+' · '+edge.target+' · '+edge.actions.join(', '),`<path d="M${left} ${y1} C284 ${y1},320 ${y2},${right} ${y2}" fill="none" stroke="${c}" stroke-width="${focus?1.8:1.25}" opacity="${focus?.72:.5}"/>`)
   }
   ds.forEach((id,j)=>{
     const Y=y(j,ds.length),c=focal&&id!==focal?muted:cols[0]
     content+=tip(id,end(left-10,Y+4.6,trim(chemical(id),17),14.4,c,id===focal?700:500)+mark(left,Y,c,3,4.8))
   })
   nodes.forEach((id,j)=>{
      const Y=y(j,nodes.length),e=edges.find(a=>a.target===id),c=e.type==='protein'?ink:cols[1]
      content+=tip(e.title+' · '+id,mark(right,Y,c,e.type==='protein'?0:1,5.4)+glyph(right+12,Y+4.6,trim(labelGene(id,t),19),14.4,'start',c,540))
   })
   return content+mark(36,H-9,ink,0,5)+glyph(47,H-4,t('单蛋白','Protein'),13)+mark(180,H-9,cols[1],1,5)+glyph(192,H-4,t('家族或复合物','Family or complex'),13)
 }}
 const tc=t('以连接的不同成分数计靶点度，基于本表与当前类型过滤。','Target degree is the number of distinct linked compounds after type filters.')
 const panelB={w:372,h:H,name:t('靶点连接数','Target degree'),note:'n = '+g.targets.length,caption:tc,draw:w=>{
   const list=g.targets.filter(e=>nodes.includes(e.id)),high=Math.max(...list.map(x=>x.degree))
   const {X,fg}=axes({L:164,R:w-30,T:52,B:H-48,x:axisRange([],{fixed:[0,high],ticks:high<=7?Array.from({length:high+1},(_,i)=>i):undefined}),y:{min:0,max:1,ticks:[]},noY:true,xname:t('成分数','Compounds')})
   let a=''
   list.forEach(({id,degree},i)=>{
     let y=list.length===1?H/2:72+i*(H-145)/(list.length-1)
     const x=X(degree)
     a+=tip(id+' · '+degree,end(154,y+4,trim(labelGene(id,t),17),13.5)+seg(X(0),y,x,y,light,1.65)+mark(x,y,cols[0],0,5)+glyph(x+8,y+4,degree,13.6))
   })
   return a+fg
 }}
 const rows=[[panelA,panelB]],sig=ora?.hits.filter(r=>r.q<=.05).length
 const notes=[
 {read:g.degrees.length+t(' 个成分，',' compounds, ')+g.targets.length+t(' 个靶点节点。',' target nodes.'),conclusion:edges.length===g.selected.length?t('本图展示全部已纳入关联。','All included associations are displayed.'):t('图中展示局部网络，完整边表可下载。','A subgraph is shown. Download all edges for the complete network.'),limit:t('连线不代表作用强度、临床疗效或毒性。','Edges do not quantify potency, clinical benefit or toxicity.')},
 {read:t('最高连接数为 ','Highest degree ')+g.targets[0].degree+' · '+labelGene(g.targets[0].id,t),conclusion:t('同一成分的多条记录只贡献一条边。','Formulations of a compound contribute one edge per target.'),limit:t('数据库收录深度会影响排序。','Annotation density can affect rankings.')}]
 if(ora){
    rows.push([setPanel(ora,t,cols)])
    notes.push({read:ora.k+' / '+ora.N+' · '+ora.tests.length+t(' 个可检验集合',' eligible sets'),conclusion:'BH q ≤ 0.05 · '+sig,limit:t('背景选择影响富集结果，不能据此认定通路被激活或介导作用。','The background changes results. Enrichment cannot establish pathway activation or mediation.')})
 }
 const caption=cap+' '+tc+(ora?' '+rows[1][0].caption:'')
 return figs(v,title,prov+' · '+(focal?chemical(focal):t('全部成分','All compounds')),caption,rows,notes,
 {read:notes[0].read+' '+g.selected.length+t(' 条去重关联。',' distinct edges.'),conclusion:t('共有 ','There are ')+g.components+t(' 个连通分量。',' connected components.'),limit:notes[1].limit},t('限于提供的关联证据。','Limited to the supplied evidence.'))
}

export function safetyFigure(r,v,provenance){
 const t=labels(v),cols=colors(v),index=new Map(r.list.map(z=>[key(z.compound,z.event),z]))
 const ds=labelsOf(r.list.map(z=>z.compound)).slice(0,18),es=labelsOf(r.list.map(z=>z.event)).slice(0,9)
 const title=t('自发报告中的不成比例信号','Disproportionality in spontaneous reports')
 const show=r.list.slice(0,Math.min(r.list.length,14)),size=Math.max(420,ds.length*23+171,show.length*28+118)
 const color=a=>mix('#f8f9fc',a<0?cols[0]:cols[1],Math.min(Math.abs(a)/2,1))
 const cap=t('颜色表示 log₂ ROR，截于 ±2。实心圆标记达到当前筛查标准的组合。斜线表示没有四格表。','Colors encode log₂ ROR, clipped at ±2. Dots mark pairs meeting the screen. Slashes indicate unavailable tables.')
 const name=t('成分与报告事件','Compounds and reported events')
 const panelA={w:500,h:size,name,caption:cap,note:t('展示 ','Shown ')+ds.length+' × '+es.length,draw:w=>{
    const dx=Math.min(58,320/es.length),dy=Math.min(28,(size-165)/ds.length),L=165,T=91
    let a=''
    es.forEach((ev,j)=>{
       const x=L+(j+.5)*dx
       a+=tip(ev,turns(x,82,trim(eventText(ev,t),9),-49,'start',13.2,ink))
    })
    ds.forEach((id,i)=>{
      const Y=T+i*dy
      a+=tip(id,end(L-10,Y+dy/2+4,trim(chemical(id),18),14))
      es.forEach((ev,j)=>{
        const u=index.get(key(id,ev)),x=L+j*dx
        if(!u){a+=box(x,Y,dx-1,dy-1,'#f6f7fa')+seg(x+7,Y+dy-4,x+dx-7,Y+3,rule,1);return}
        const k=Math.log2(u.ror)
        a+=tip(chemical(id)+' · '+ev+' · ROR '+n(u.ror,2)+' · q '+pText(u.q)+' · n '+u.a,box(x,Y,dx-1,dy-1,color(k))+(u.flag?mark(x+dx/2,Y+dy/2,Math.abs(k)>1.25?white:ink,0,2.95,'none',0):''))
      })
    })
    const Y=Math.min(size-50,T+ds.length*dy+28)
    a+=end(L-9,Y+9,'log₂ ROR',13)
    for(let i=0;i<100;i++)a+=box(L+2.45*i,Y,2.58,10,color(4*i/99-2))
    for(let i=0;i<5;i++)a+=mid(L+i*61.25,Y+28,['≤−2','−1','0','1','≥2'][i],12.8)
    return a
 }}
 const cap2=t('按筛查状态、BH q 和联合报告数排序，展示 ROR 及其 95% 区间。竖线表示 ROR = 1。','Ordered by screen, BH q and joint counts. ROR with 95% intervals on a log axis, with reference 1.')
 const panelB={w:488,h:size,name:t('报告比值比','Reporting odds ratio'),caption:cap2,note:show.length+' / '+r.list.length,draw:w=>{
    const min=Math.floor(Math.log2(Math.min(.92,...show.map(z=>z.lo)))),max=Math.ceil(Math.log2(Math.max(1.1,...show.map(z=>z.hi))))
    const L=208,R=384,T=69,B=size-67,step=Math.max(1,Math.ceil((max-min)/4))
    const X=x=>L+(Math.log2(x)-min)*(R-L)/(max-min)
    let a=seg(X(1),T-8,X(1),B,rule,1.25,'4 4')+seg(L,B,R,B,ink,1.25)
    const fx=i=>Math.abs(i)>4?'2^'+i:String(2**i)
    for(let i=Math.ceil(min/step)*step;i<=max;i+=step){const x=X(2**i);a+=seg(x,B,x,B+4)+mid(x,B+20,fx(i),12.3)}
    a+=mid((L+R)/2,B+43,'ROR (95% CI)',13.5)+glyph(8,47,t('成分 · 事件','Compound · event'),13,'start',muted)+end(w-12,47,'BH q',13,muted)
    show.forEach((z,i)=>{
       const y=T+(i+.5)*Math.min(34,(B-T)/show.length)
       const c=z.flag?cols[1]:muted
       let row=glyph(8,y+4,trim(chemical(z.compound),13),13)+glyph(117,y+4,trim(eventText(z.event,t),10),13,'start',muted)
       row+=ci(X(z.lo),X(z.hi),y,c,1.5,3.7)+mark(X(z.ror),y,c,z.flag?1:0,4.3)+end(w-12,y+4,pText(z.q),12.9)
       a+=tip(z.compound+' · '+z.event+' · ROR '+n(z.ror)+' ['+n(z.lo)+', '+n(z.hi)+']',row)
    })
    return a
 }}
 const sig=t('达到预设筛查条件 ','Met the prespecified screen ')+r.flags+' / '+r.list.length
 const ruleText='a ≥ '+r.minimum+' · ROR L95 > 1 · BH q ≤ '+r.qmax
 const warning=t('不能据此计算发生率、推断因果或调整用药。','No incidence, causal effect or treatment change can be inferred.')
 const caption=cap+' '+cap2+' '+ruleText
 return figs(v,title,provenance+' · N = '+r.N,caption,[[panelA,panelB]],[
    {read:sig,conclusion:ruleText,limit:t('格子为单对照表，合并用药时不同格子可能来自同一份报告。','Cells can share reports when drugs co-occur.')},
    {read:t('最上方一项','Top displayed pair')+' · '+chemical(show[0].compound)+' · '+eventText(show[0].event,t)+' · ROR '+n(show[0].ror,2),conclusion:t('比较的是报告构成。','This is a comparison of reporting patterns.'),limit:t('排序未控制适应证、共病、报告偏倚与时间趋势。','Ranking does not control for indication, comorbidity, reporting bias or calendar time.')}
 ],{read:sig,conclusion:t('双侧 Fisher 检验在全部组合中统一校正，筛选成分不改变 q 值。','Fisher tests are adjusted over all pairs before filtering.'),limit:t('改变参照报告集可能改变筛查结果。','Changing the comparator may change which pairs pass the screen.')},warning)
}
export function networkFiles(g,s,provenance){
 const nodes=[],edges=[]
 if(g){
   for(const z of g.degrees)nodes.push({id:'C:'+z.id,label:z.id,kind:'compound',degree:z.degree})
   for(const z of g.targets)nodes.push({id:'T:'+z.id,label:z.id,kind:'target',degree:z.degree})
   for(const z of g.selected)edges.push({source:'C:'+z.compound,target:'T:'+z.target,interaction:'reported_association',evidence:z.count,relation:z.actions.join('|'),source_ref:z.sources.join('|')})
 }else{
   const set=new Map()
   for(const z of s.list){
     set.set('C:'+z.compound,{id:'C:'+z.compound,label:z.compound,kind:'compound'})
     set.set('E:'+z.event,{id:'E:'+z.event,label:z.event,kind:'event'})
     edges.push({source:'C:'+z.compound,target:'E:'+z.event,interaction:'report_table',ror:z.ror,bh_q:z.q,screen:z.flag})
   }
   nodes.push(...set.values())
 }
 const ids=new Map(nodes.map((n,i)=>[n.id,'n'+i]))
 const esc=x=>h(String(x).replace(/[\x00-\x1F]/g,' '))
 const graphml=`<?xml version="1.0" encoding="UTF-8"?>
<graphml xmlns="http://graphml.graphdrawing.org/xmlns">
<key id="name" for="node" attr.name="name" attr.type="string"/>
<key id="kind" for="node" attr.name="type" attr.type="string"/>
<key id="rel" for="edge" attr.name="association" attr.type="string"/>
<key id="v" for="edge" attr.name="${g?'evidence_count':'ROR'}" attr.type="double"/>
<key id="ref" for="graph" attr.name="source" attr.type="string"/>
<graph edgedefault="undirected"><data key="ref">${esc(provenance)}</data>
${nodes.map(z=>`<node id="${ids.get(z.id)}"><data key="name">${esc(z.label)}</data><data key="kind">${z.kind}</data></node>`).join('\n')}
${edges.map((z,i)=>`<edge id="e${i}" source="${ids.get(z.source)}" target="${ids.get(z.target)}"><data key="rel">${z.interaction}</data><data key="v">${g?z.evidence:z.ror}</data></edge>`).join('\n')}
</graph></graphml>`
 return {'network.graphml':graphml,'nodes.csv':csv(nodes),'edges.csv':csv(edges)}
}

const preview=(heads,rows,limit=20)=>table(heads,rows.slice(0,limit))+(rows.length>limit?`<small>${t('预览前','First')} ${limit} / ${rows.length} · ${t('下载核查包查看完整结果','Download the ZIP for all results')}</small>`:'')
const pretty=m=>m.toLocaleString('en-US')
const activeLabel=()=>t('16 种药物中至少一种','Any of 16 study drugs')
const allLabel=()=>t('同年全部报告','All reports in the year')
const saveRows=rows=>csv(rows.map(x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,Array.isArray(v)?v.join('|'):v]))))
const preset=()=>({language:'auto',tone:'auto',layout:'journal',zoom:'100'})
const sourced=t=>t('关联来自 ChEMBL 37，EMBL-EBI。按机制编号去重后保留来源，按成分–靶点对构图。衍生机制表按 CC BY-SA 3.0 共享。','ChEMBL 37, EMBL-EBI. Mechanism IDs are retained for provenance. Distinct compound–target pairs form the graph. Adapted mechanism table under CC BY-SA 3.0.')
export async function mount(main,ctx){
 styleSheet();styleSheet('clinical-art')
 const el=document.createElement('div');el.className='lx rl-study ne-lab';el.setAttribute('translate','no');main.replaceChildren(el)
 const $=s=>el.querySelector(s),seed=receive('network')
 let safety=location.hash.endsWith('/safety')||/毒理|药物警戒|自发报告|毒性|toxicolog|pharmacovigila|adverse event/i.test(seed?.question||'')
 let data,m,s,setFile=null,setDigest='',source='',r,g,fig,ora,genes=null,loading=true,note='',serial=0,error=false
 let dm=null,ds=null,sensitivity,customM=false,customS=false,failM=false,failS=false,termsOpen=false
 const filters={focus:'',proteins:false},options={focus:'',minimum:3,qmax:.05},sets={background:'',kind:'reactome',useBank:false}
 const v=preset()
 const own=()=>safety?customS:customM
 const src=()=>own()?t('本次导入','Imported data'):safety?'openFDA · FAERS 2023 · '+(source==='all'?allLabel():activeLabel()):'ChEMBL 37 · EMBL-EBI'
 const label=()=>safety?t('网络毒理学','Network toxicology'):t('网络药理学','Network pharmacology')
 const resetFig=()=>{fig=null;v.layout='journal'}
 const selectCompound=(a,filter)=>select('focus',t('聚焦成分','Focus compound'),[['',t('全部','All')],...a.map(d=>[d,chemical(d)])],filter.focus)
 function switcher(){
   const name=safety?'reports':'edges'
   return `<div class="ne-menu"><div class="ne-tabs" aria-label="${t('研究视角','Perspective')}"><button data-act="pharm" aria-pressed="${!safety}">${t('网络药理学','Network pharmacology')}</button><button data-act="safety" aria-pressed="${safety}">${t('网络毒理学','Network toxicology')}</button></div>
   <span class="ne-provenance">${own()?t('本机导入','Local table'):t('公开示例','Public example')}　·　${h(src())}</span></div>
   <section class="lx-panel ne-data"><div class="lx-between"><h2>${safety?t('药物与报告事件','Drugs and reported events'):t('成分与靶点','Compounds and targets')}</h2>
   <div class="lx-controls">${b('load',t('导入表格','Import table')+' ↑',true)}${own()||error||(safety?failS:failM)?b('example',t('恢复公开示例','Restore example')):''}${b('template',t('输入模板','Input templates')+' ↓')}<input hidden type="file" name="${name}" accept=".csv,.tsv,.txt,.xlsx"></div></div>
   <p>${safety?t('按报告构建四格表，比较不同参照下的报告比值。仅用于发现值得核查的报告模式。','Build report-level tables and compare reporting ratios across reference populations. Use for signal screening only.'):t('查看成分与已报道靶点的关系、共享靶点和基因集交叠。可导入药物或环境暴露物的公开关联证据。','Explore published links between compounds and targets, shared targets and gene sets. Import curated associations for drugs or environmental exposures.')}</p>
   <details><summary>${t('字段说明与数据边界','Input fields and limits')}</summary>
   ${safety?`<p><code>compound, event, a, b, c, d</code>　${t('每对一行。a 两者均有，b 仅有该成分，c 仅有该事件，d 两者均无。所有行必须使用同一报告范围，每对总数和对应边际应一致。','One row per pair. a both, b compound without event, c event without compound, d neither. Use consistent report totals and margins.')}</p>
   <p><code>report_id, version, compound, event</code>　${t('也可导入去标识长表，按报告编号取最高整数版本，合并同版成分与事件，单元格可用 | 分隔。每份报告在同一格表内只计一次。需纳入完整背景报告，不能只提交筛出的病例。','Or use coded reports. Use the highest integer version per report, merge its entries and separate multiple values with |. Count each report once per table. Include the full comparator population, not only selected reports.')}</p>
   <p>${t('最多 25 万行或 1 万个组合。对零格的四个格子各加 0.5 计算比值及对数尺度区间。Fisher 使用原始计数。','Up to 250,000 rows and 10,000 pairs. If any cell is zero, add 0.5 to all four for ratios and log intervals. Fisher tests use raw counts.')}</p>`:
   `<p><code>compound, target, action, source, target_type, evidence_id</code>　${t('前两列必填。每行一条成分–靶点证据，建议保留来源与证据编号。类型可填 protein、family 或 complex，默认按单蛋白符号读取。用统一的成分名和人类基因符号，靶点统一转为大写。','The first two fields are required. Include sources and evidence IDs where possible. Types are protein (default), family and complex. Use consistent compound names and human symbols. Target keys are uppercased.')}</p>
   <p>${t('最多 5 万条证据、500 个成分、1 万个靶点。仅单蛋白符号用于集合检验，家族不会拆分成已证实的单蛋白关联。','Up to 50,000 records, 500 compounds and 10,000 targets. Only single-protein symbols enter gene-set analysis. Family members are never inferred as individual targets.')}</p>`}
   <a href="${exampleURL.href}" download>${t('公开数据、逐条查询与来源说明','Public tables, queries and attribution')} ↓</a></details>
   ${loading?'':controls()}</section>`
 }
 function controls(){
   if(safety){
     if(failS||!s)return ''
     return `<div class="ne-form">${customS?'':select('source',t('参照范围','Report universe'),[['active',activeLabel()],['all',allLabel()]],source)}
     ${selectCompound(s.compounds,options)}${field('minimum',t('最低联合报告数 a','Min. joint reports a'),options.minimum,'type="number" min="1" step="1"')}
     ${select('qmax',t('最高 BH q','Maximum BH q'),[[.01,'0.01'],[.05,'0.05'],[.1,'0.10']],options.qmax)}</div>`
   }
   if(failM||!m)return ''
   return `<div class="ne-form">${selectCompound(m.compounds,filters)}${flag('proteins',t('只保留单蛋白关联','Single proteins only'),filters.proteins)}
   ${b('openSets',t('基因集与通路检验','Gene sets and pathways')+(termsOpen?' −':' ＋'))}</div>${termsOpen?form():''}`
 }
 function form(){
   return `<div class="ne-sets"><h3>${t('基因集与通路检验','Gene sets and pathways')}</h3>
   <p>${t('使用当前成分的单蛋白靶点，与 Reactome 人类通路或自定义疾病、表型相关基因集求交叠。请选择本研究实际检测到的背景基因。','Test the current single-protein set against human Reactome pathways or imported phenotype and disease gene sets. Specify genes actually measurable in your study.')}</p>
   <div class="ne-form">${select('kind',t('集合来源','Gene-set source'),[['reactome','Reactome · HGNC'],['custom',t('疾病、表型或其他集合','Disease, phenotype or other sets')]],sets.kind)}
   ${b('loadSet',t('导入集合表','Import sets')+' ↑')}<input type="file" name="sets" hidden accept=".txt,.csv,.tsv,.xlsx"><small>term, gene　·　${setFile?setFile.length+t(' 个集合',' sets'):t('每行一对','one link per row')}</small></div>
   ${area('background',t('检测背景 · 以空格、换行或逗号分隔的基因符号','Measured background · space, comma or newline-separated symbols'),sets.background,3,'maxlength="2500000" '+(sets.useBank?'disabled':''))}
   ${flag('useBank',t('仅作演示，使用集合并集作为背景，结果可能存在选择偏倚。','Teaching only. Use the union of sets as background. This can bias results.'),sets.useBank)}
   <div class="lx-controls">${b('ora',t('检验并校正','Run adjusted tests'),true)}${b('clearSet',t('清除集合结果','Clear set results'))}</div></div>`
 }
 function render(){
   el.innerHTML=`<div class="lx-head"><div><div class="lx-kicker">${t('基础研究　/　关联证据','BASIC RESEARCH　/　ASSOCIATION EVIDENCE')}</div><h1>${t('网络药理学与毒理学','Network pharmacology and toxicology')}</h1></div><div class="lx-controls"><a class="lx-button" href="#biofig">${t('生信绘图','Bioinformatics figures')}</a><a class="lx-button" href="#tools">${t('全部工具','Tools')}</a></div></div>
   ${switcher()}<div role="status" data-status></div><div data-output></div>
   <section class="lx-panel"><h2>${t('分析依据与数据来源','Methods and sources')}</h2><p>${sourced(t)}</p><p>${t('openFDA 按收件日期纳入 2023 年报告，接口标注更新日 2026-10-28。按药物成分精确名称与事件首选术语在报告层面求交集。报告可含多种合并用药，索引匹配、重复随访与报告偏倚均可能影响结果。','openFDA reports received during 2023. API update 2026-10-28. Exact indexed substance names and event terms are intersected per report. Concomitant drugs, indexing, repeated reports and reporting bias may affect results.')}</p>${sources(refs)}</section>`
   update()
 }
 function notify(txt='',isError=false){
    const bar=$('[data-status]');if(!bar)return
    bar.innerHTML=txt?hint(txt,isError):''
    if(isError)bar.scrollIntoView({block:'nearest'})
 }
 function modeResults(){
   if(safety){
     r=evidence(s,options);g=null
     sensitivity=customS?null:evidence(source==='active'?data.general:data.s,options)
     fig=safetyFigure(r,v,src())
     const rows=r.list
     const sn=sensitivity?`<div class="ne-compare"><div><b>${source==='active'?allLabel():activeLabel()}　·　N = ${pretty(sensitivity.N)}</b>
     <p>${t('用另一参照，达到相同标准的组合为 ','Using the other universe, the same screen identifies ')}${sensitivity.flags} / ${sensitivity.list.length}${t('。药物集合取报告并集，合并用药的报告不重复累加。','. The drug panel is a union of reports. Co-medications do not inflate its denominator.')}</p></div>${b('swap',t('切换参照','Switch universe')+' ⇄')}</div>`:''
     const customInfo=customS?(r.raw?t('最高版本合并，旧版行 ','Latest versions retained. Older rows ')+r.old+t('，重复行 ',', repeated entries ')+r.repeat+t('，不可比较的组合 ',', pairs with no comparator ')+r.excluded:t('直接读取四格汇总。无法从汇总表核验报告编号去重。','Aggregate input. Report identity cannot be verified from counts.')):t('按药物索引与事件共同出现计数，包含合并用药。','Report co-occurrence includes concomitant drugs.')
     return `<section class="lx-panel">${stats([[t('背景报告数','Report universe'),pretty(r.N)],[t('全部检验','Tests'),r.tests.length],[t('当前组合','Shown pairs'),rows.length],[t('符合筛查条件','Meet screen'),r.flags]])}
      <p>${customInfo} ${t('联合报告数 ≥ ','Joint reports ≥ ')}${r.minimum}${t("，",", ")}ROR ${t('区间下限','lower limit')} &gt; 1${t("，",", ")}BH q ≤ ${r.qmax}${t("。",". ")}${t('当前零格校正组合','Zero-cell corrections')} ${r.zero}${t("。",".")}</p>
      ${sn}${hint(t('报告构成受适应证和报告行为影响。不能由此估计不良反应发生率、判定因果或改变用药。','Indication and reporting behavior affect these counts. Do not infer incidence or causation or change treatment.'))}</section>
      ${artSection(fig,v)}
      <section class="lx-panel"><div class="lx-between"><h2>${t('逐项核查','Pair-level review')}</h2>${b('download',t('完整数据与图版','Full data and figures')+' ↓',true)}</div>
      ${preview([t('成分','Drug'),t('事件','Event'),'a','b','c','d','ROR (95% CI)','PRR (95% CI)','Fisher P','BH q',t('筛查','Screen')],rows.map(z=>[chemical(z.compound),eventText(z.event,t),z.a,z.b,z.c,z.d,n(z.ror,2)+' ('+n(z.lo,2)+', '+n(z.hi,2)+')',n(z.prr,2)+' ('+n(z.prrLo,2)+', '+n(z.prrHi,2)+')',pText(z.p),pText(z.q),z.flag?t('达到条件','Meets'):'—']))}
      <p>${t('双侧 Fisher 检验使用原始计数，按全部组合统一做 BH 校正。ROR 和 PRR 的 95% 区间基于对数尺度近似。点击聚焦成分只改变预览。','Two-sided Fisher tests use raw counts with BH across the full family. Ratio intervals are approximate log intervals. Compound focus changes only the view.')}</p></section>`
   }

   g=graph(m,filters);r=null;sensitivity=null;fig=targetFigure(g,v,src(),ora)
   const hit=ora?`<div class="ne-compare"><div><b>${ora.kind==='reactome'?'Reactome':t('自定义集合','Imported sets')}　·　${ora.demo?t('演示背景','Teaching background'):t('研究背景','Study background')}</b>
   <p>${t('进入背景的基因','Mapped query')} ${ora.k} / ${ora.N}　·　${t('背景外','Unmapped')} ${ora.missing.length}　·　${t('已检验','Tested')} ${ora.tests.length} / ${ora.nsets}　·　BH q ≤ 0.05　${ora.hits.filter(a=>a.q<=.05).length}</p></div>${b('clearSet',t('清除检验','Clear tests'))}</div>`:''
   const rows=g.query
   return `<section class="lx-panel">${stats([[t('成分','Compounds'),g.degrees.length],[t('靶点节点','Target nodes'),g.targets.length],[t('去重关联','Unique pairs'),g.selected.length],[t('连通分量','Components'),g.components]])}
   <p>${t('输入证据记录','Input evidence rows')} ${m.evidence}　·　${t('网络密度','Network density')} ${n(g.density)}　·　${t('当前单蛋白符号','Focused protein symbols')} ${g.genes.length}　·　${t('共享靶点的成分对','Pairs sharing targets')} ${g.pairs.length}</p>
   ${filters.focus?hint(t('聚焦只筛选展示和集合检验，连接数和网络密度仍基于全图。','Focus filters the view and the set query. Degree and density refer to the full graph.')):''}
   ${m.noRefs?hint(m.noRefs+t(' 条记录缺少来源，复核前请补充。',' records lack references. Supply sources before interpretation.'),true):''}
   ${hit}</section>${artSection(fig,v)}
   <section class="lx-panel"><div class="lx-between"><h2>${t('关联证据与共享靶点','Evidence and shared targets')}</h2>${b('download',t('下载核查包','Export audit ZIP')+' ↓',true)}</div>
   ${preview([t('成分','Compound'),t('靶点','Target'),t('节点类型','Node type'),t('收录关系','Recorded action'),t('记录','Records'),t('证据编号','Evidence IDs'),t('来源','Source')],rows.map(z=>[chemical(z.compound),labelGene(z.target,t),z.type,z.actions.join(', ')||'—',z.count,z.ids.join(', ')||'—',z.sources.join(', ')||'—']))}
   <details><summary>${t('共享靶点与 Jaccard 系数','Shared targets and Jaccard indices')}　·　${g.pairs.length}</summary>
   ${g.pairs.length?preview([t('成分 A','A'),t('成分 B','B'),t('交集','Shared'),t('并集','Union'),'Jaccard',t('靶点','Targets')],g.pairs.map(z=>[chemical(z.a),chemical(z.b),z.shared,z.union,n(z.jaccard),z.hits.join(', ')])):hint(t('当前范围没有共享靶点的成分对。','No pairs share a target in this view.'))}
   <small>${t('按去重交集除以并集计算。这里只列交集非空的组合。','Unique intersection divided by union. Only nonempty intersections are listed.')}</small></details>
   ${ora?`<details open><summary>${t('交叠集合','Overlapping sets')} · ${ora.hits.length}</summary>
   ${preview([t('集合','Set'),t('交叠','Hits'),t('大小','Size'),t('倍数','Fold'),'P','BH q',t('命中基因','Genes')],ora.hits.map(z=>[z.label,z.count,z.size,n(z.fold,2),pText(z.p),pText(z.q),z.hits.join(', ')]))}
   <p>${t('校正包含背景内所有非空、非全体的集合，包括零命中的条目。交叠本身不能确证机制。','Correction includes all nonempty proper sets in the universe, even with zero hits. Overlap cannot confirm a mechanism.')}</p></details>`:''}
   <p>${t('核查包提供 GraphML、Cytoscape 节点与边表、图版及图注。','The audit ZIP contains GraphML, Cytoscape node and edge tables, figures and legends.')}</p>
   </section>`
 }
 function update(){
   const out=$('[data-output]');if(!out)return
   out.replaceChildren();fig=null
   if(loading){notify(t('正在核对数据…','Checking data…'));return}
   if(safety?failS||!s:failM||!m){notify(note||t('请选择数据。','Choose a dataset.'),true);return}
   try{
      out.innerHTML=modeResults();notify(note,error)
   }catch(err){fig=null;notify(err.message,true)}
 }
 function guard(){check(fig,t('请先检查输入。','Review the input first.'),'Review the inputs.');return fig}
 function exportData(){
   const graphView=guard()
   const f={...networkFiles(g,r,src()),...artPackage(graphView)}
   const meta={mode:safety?'pharmacovigilance':'network pharmacology',source:src(),settings:safety?options:filters,refs,import_sha256:safety?ds:dm,version:1}
   if(g){
     f['evidence.csv']=saveRows(g.selected)
     f['target-degree.csv']=csv(g.targets)
     f['compound-degree.csv']=csv(g.degrees)
     if(g.pairs.length)f['shared.csv']=saveRows(g.pairs)
     Object.assign(meta,{components:g.components,density:g.density,records:m.evidence,missingReferences:m.noRefs})
     if(ora){f['sets.csv']=saveRows(ora.tests);meta.enrichment={N:ora.N,k:ora.k,query:ora.query,unmapped:ora.missing,kind:ora.kind,union_background:ora.demo,background_sha256:ora.digest,sets_sha256:ora.setDigest,adjustment:'BH · full eligible family'}}
   }else{
     f['reports.csv']=saveRows(evidence(s,{...options,focus:''}).list)
     if(sensitivity)f['comparator.csv']=saveRows(evidence(source==='active'?data.general:data.s,{...options,focus:''}).list)
     Object.assign(meta,{N:r.N,all_tests:r.tests.length,zero_adjustment:'add 0.5 to all cells if any is zero, ratios only',method:'Wald log intervals, raw two-sided Fisher, BH over all pairs before filtering',kept_latest:r.raw,old_version_rows:r.old,repeated:r.repeat,not_estimable:r.excluded})
   }
   if(!own())f['sources.txt']=data.source
   f['analysis.json']=JSON.stringify(meta,null,2)
   save('ResearchLab-'+(safety?'Safety':'Targets')+'.zip',zip(f),'application/zip')
 }
 async function restore(){
   const ticket=++serial
   loading=true;error=false;note='';render()
   try{
     const fresh=data||await example()
     if(ticket!==serial||!el.isConnected)return
     data=fresh
     if(!customM||!safety){m=data.m;customM=failM=false;dm=null;filters.focus='';filters.proteins=false;ora=null}
     if(!customS||safety){source='active';s=data.s;customS=failS=false;ds=null;options.focus=''}
     resetFig()
   }catch(err){note=err.message;error=true}
   finally{if(ticket===serial){loading=false;render()}}
 }
 async function upload(file,mode){
   const ticket=++serial
   loading=true;note='';error=false;resetFig();render()
   try{
     const {openTable}=await import('./sheet-in.mjs?v=e268544052fa96')
     const u=await openTable(file)
     const rows=parseCSV(u.text),id=await sha(u.text)
     if(ticket!==serial||!el.isConnected)return
     if(mode==='auto'){
       const first=asRows(rows.slice(0,1))[0]
       mode=term(first)?'reports':'edges'
       safety=mode==='reports'
       history.replaceState(history.state,'',safety?'#network/safety':'#network')
     }
     if(mode==='sets'){
       setFile=geneSets(rows);setDigest=id;sets.kind='custom';ora=null;termsOpen=true
     }else if(mode==='edges'){
       m=mechanisms(rows);filters.focus='';filters.proteins=false;customM=true;failM=false;dm=id;ora=null
     }else{
       s=signalTests(rows);options.focus='';customS=true;failS=false;ds=id
     }
     note=t('本机读取','Read locally')+' · '+records(rows.length)+' · SHA-256 '+id.slice(0,12)
   }catch(err){
     if(ticket!==serial)return
     note=err.message;error=true
     if(mode==='sets'){setFile=null;ora=null;setDigest='';sets.kind='custom'}
     else if(safety)failS=true
     else failM=true
   }finally{if(ticket===serial){loading=false;render()}}
 }
 async function enrich(){
   const ticket=++serial
   loading=true;note='';ora=null;error=false;resetFig();render()
   try{
     const genesNow=graph(m,filters).genes
     check(genesNow.length,'当前没有可检验的单蛋白符号。','No single-protein symbols in this view.')
     check(sets.kind!=='custom'||setFile,'请先导入基因集合。','Import gene sets first.')
     check(sets.useBank||sets.background.trim(),'请提供检测背景或明确选择演示背景。','Provide the measured background or explicitly choose the teaching background.')
     if(sets.kind==='reactome'&&!genes)genes=await pathways()
     const termList=sets.kind==='reactome'?genes:setFile
     const bg=sets.useBank?labelsOf(termList.flatMap(z=>[...z.genes])):labelsOf(sets.background.split(/[\s,;|，；]+/).filter(Boolean).map(x=>x.toUpperCase()))
     const digest=await sha(bg.join('\n'))
     if(ticket!==serial||!el.isConnected)return
     ora={...enhance(genesNow,termList,bg),kind:sets.kind,demo:sets.useBank,digest,setDigest:sets.kind==='custom'?setDigest:'24ca6b888d65330864edf100cd70ab97cd0ffedfd62c317a91437b9b8b52ef6f'}
   }catch(err){if(ticket===serial){note=err.message;error=true}}
   finally{if(ticket===serial){loading=false;render()}}
 }
 function changeTab(to){
   if(loading||to===safety)return
   safety=to;note='';error=false;resetFig()
   history.replaceState(history.state,'',safety?'#network/safety':'#network')
   if(!data&&!(safety?s:m))return restore()
   render()
 }
 function swap(){
   source=source==='all'?'active':'all';s=source==='active'?data.s:data.general
   note='';error=false;render()
 }
 function templates(){
   save('ResearchLab-Network-templates.zip',zip({
    'mechanisms.csv':csv([['compound','target','action','source','target_type','evidence_id'],['Example A','GENE1','association','simulation','protein','S1'],['Example B','GENE1','association','simulation','protein','S2']]),
    'counts.csv':csv([['compound','event','a','b','c','d'],['Example A','Event 1',8,42,5,145],['Example A','Event 2',0,50,9,141],['Example B','Event 1',4,31,9,156]]),
    'reports.csv':csv([['report_id','version','compound','event'],['R1',1,'Example A','Event 2'],['R1',2,'Example A','Event 1'],['R2',1,'Example B','Event 2'],['R3',1,'Example A|Example B','Event 1'],['R4',1,'Example A','Event 2']]),
    'sets.csv':csv([['term','gene'],['Set A','GENE1'],['Set A','GENE2'],['Set B','GENE3']]),
    'README.txt':t('均为虚拟格式示例。仅导入去标识数据。','All rows are fictional examples. Use de-identified data only.')
   }),'application/zip')
 }
 useButtons(el,{warn:x=>notify(x,true)},{
   ...artButtons(ctx,guard,()=>safety?'Reporting-signals':'Target-network',src),
   pharm:()=>changeTab(false),safety:()=>changeTab(true),swap,template:templates,download:exportData,example:restore,
   load:()=>$(safety?'[name=reports]':'[name=edges]').click(),loadSet:()=>$('[name=sets]').click(),
   openSets:()=>{termsOpen=!termsOpen;render()},ora:enrich,clearSet:()=>{ora=null;note='';error=false;resetFig();render()}
 })
 el.oninput=e=>{
   if(e.target.name==='background'){sets.background=e.target.value;if(ora){ora=null;resetFig();update()}}
   if(e.target.name==='minimum'){fig=null;$('[data-output]').replaceChildren()}
 }
 el.onchange=e=>{
   const a=e.target,k=a.name
   if(!k)return
   if(optionsChanged(a,v)){update();return}
   if(a.type==='file'){const file=a.files[0];a.value='';if(file)upload(file,k);return}
   if(k==='background')return
   if(k==='source'){if(source!==a.value)swap();return}
   error=false;note=''
   const form=safety?options:filters
   if(Object.hasOwn(form,k))form[k]=a.type==='checkbox'?a.checked:['minimum','qmax'].includes(k)?+a.value:a.value
   if(k==='kind')sets.kind=a.value
   if(k==='useBank')sets.useBank=a.checked
   if(!safety)ora=null
   resetFig()
   if(k==='kind'||k==='useBank')render();else update()
 }
 listenWhileMounted(el,render)
 if(seed?.file){await upload(seed.file,'auto')}
 else await restore()
}
