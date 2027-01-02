// In-memory, anchor-preserving, many-source linkage. No implicit fuzzy match,
// row multiplication, post-index substitution, or train/test imputation.
import {t,sha,parseCSV} from './labkit.mjs?v=e0e05098b7eaa4'
import {Papa} from './vendor/research.mjs'
const miss=v=>v==null||/^(?:|NA|n\/a|null|NaN|none|\.)$/i.test(String(v).trim())
const number=v=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(String(v))&&Number.isFinite(+v)
const direct=/^(姓名|电话|手机号码?|家庭住址|地址|身份证号?|病历号|住院号|患者姓名|邮箱|出生日期|mrn|name|patient[ _]?name|dob|full[ _]?name|date[ _]?of[ _]?birth|email|phone|address|mobile|birthdate|national[ _]?id)$/i
const good=k=>typeof k==='string'&&k.length>0&&k.length<=86&&!direct.test(k)&&!Object.hasOwn(Object.prototype,k)&&!/^[=\-+@\s]|[\x00-\x1f\x7f＝＋－＠]/.test(k)
const isText=(q,n=200)=>typeof q==='string'&&q.length<=n&&!/[\x00-\x08\x0b-\x1f]/.test(q)
const requireOk=(test,zh,en)=>{if(!test)throw Error(t(zh,en))}
export const conversions={
 same:['','',1],pct:['1','%',100],fraction:['%','1',.01],gkg:['g','kg',.001],kgg:['kg','g',1000],cmm:['cm','m',.01],mcm:['m','cm',100],mmcm:['mm','cm',.1],dl:['mg/dL','g/L',.01],ld:['g/L','mg/dL',100],gl:['g/dL','g/L',10],lg:['g/L','g/dL',.1],ml:['mL','L',.001],lm:['L','mL',1000],minhr:['min','h',1/60],hrday:['h','d',1/24]
}
const keys=['alias','role','rule','unit','min','max','code','definition','ref','kind','enabled','from']
const sKeys=['name','version','rights','key','clock','mode','policy','start','end','origin','type','reference','reviewer']
const safeK=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]))
const protocol='ResearchLab.fabric/1'
export const roles31=['none','x','y','w','mediator','post','collider','time','eligible','censor','vary']
export function cleanCSV(rows){
 const clean=s=>typeof s==='string'&&!number(s)&&/^[\s\x00]*[=+\-@\t\r＝＋－＠]/.test(s)?"'"+s:s
 return '\ufeff'+Papa.unparse(rows.map(row=>row.map(clean)),{newline:'\r\n',quotes:true})
}
export async function sourceTable(text,index,meta={}){
 requireOk(text.length<=104857600,'每个文件限 100 MB。','File limit 100 MB.')
 const rows=parseCSV(text)
 const headers=Object.keys(rows[0]||{}),label=String.fromCharCode(65+index)
 requireOk(rows.length>0&&rows.length<=250000&&headers.length>=2&&headers.length<=500&&rows.length*headers.length<=5000000,'每表 1–25 万行、2–500 列，不超过 500 万格。','Each table accepts 1–250,000 rows, 2–500 fields and up to 5 million cells.')
 requireOk(headers.every(good),'表头含直接标识符、危险字符或保留字，请先去标识并检查字段名。','Remove direct identifiers and check for unsafe or reserved column names.')
 const key=headers.find(k=>/^(study_id|patient_id|record_id|id|编号|个体编号|研究编号|sample_id|受试者编号)$/i.test(k))||headers[0]
 const fields=headers.map(from=>{
  let numeric=true,count=0
  for(const row of rows){
    const v=row[from]
    if(!miss(v)){numeric&&=number(v);count++}
    requireOk(v.length<=4096,'单元格过长，本模块用于结构化数据。','Use structured fields of at most 4096 characters each.')
  }
  const time=/^(date|day|time|timestamp|日期|测量日|天数|visit_day)$/i.test(from)
  return {from,alias:(index?label.toLowerCase()+'_':'')+from,kind:numeric&&count?'number':'text',role:'none',rule:'same',unit:'',min:'',max:'',code:'',definition:'',ref:'',enabled:from!==key&&!time&&headers.length<=30}
 })
 const config={name:label,version:'',rights:'',origin:'',type:'other',reference:'',reviewer:'',key,clock:'',mode:'none',policy:'unique',start:'',end:'',...meta,fields}
 return {config,rows,headers,sha256:await sha(text),label}
}
export const recipeFor=(tables,options={})=>({protocol,join:options.join||'left',sources:tables.map(s=>({sha256:s.sha256,rows:s.rows.length,label:s.label,...safeK(s.config,sKeys),fields:s.config.fields.map(f=>safeK(f,keys))}))})
export async function saveRecipe(tables,opts){
 const recipe=recipeFor(tables,opts)
 return JSON.stringify({recipe,sha256:await sha(JSON.stringify(recipe))},null,2)
}
export async function loadRecipe(text,tables,strict=true){
 requireOk(text.length<=3e6,'映射文件太大。','Mapping file is too large.')
 const {recipe,sha256}=JSON.parse(text)
 requireOk(recipe?.protocol===protocol&&sha256===await sha(JSON.stringify(recipe))&&recipe.sources?.length===tables.length&&['left','inner'].includes(recipe.join),'版本、校验值或表数不符。请按原次序载入源表。','Check version, integrity and number of sources. Load source tables in original order.')
 let same=true
 const out=tables.map((s,i)=>{
  const a=recipe.sources[i];same&&=a.sha256===s.sha256
  requireOk(!strict||same,'源数据发生变化。如确需复用规则，请选择迁移映射并重新复核。','Data changed. Choose transfer mode and review the linkage again.')
  requireOk(a.fields?.length===s.headers.length&&a.fields.every((f,k)=>s.headers[k]===f.from),'表头或列序发生变化，请手动核对。','Source schema or column order changed. Review mappings manually.')
  const config={...safeK(a,sKeys),fields:a.fields.map(f=>safeK(f,keys))}
  if(!strict){config.reviewer='';config.version='';config.origin='';config.rights='';config.reference=''}
  return {...s,config}
 })
 validate(out)
 return {tables:out,options:{join:recipe.join},same}
}
function timestamp(v){
 if(miss(v))return null
 if(number(v))return {mode:'day',value:+v}
 // Fixed day dates or ISO events with explicit timezone. Invalid calendar dates are rejected.
 const m=/^(\d{4})-(\d\d)-(\d\d)(?:T\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d))?$/.exec(v)
 if(!m||+m[1]<1000||/^.{10}T(?:2[4-9]|[3-9]\d)/.test(v))return null
 const date=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]))
 const ms=Date.parse(v)
 return date.toISOString().slice(0,10)===v.slice(0,10)&&Number.isFinite(ms)?{mode:'date',value:ms/86400000}:null
}
function validate(tables){
 requireOk(tables.length>=2&&tables.length<=5,'请提供 2 至 5 个数据源。','Load two to five sources.')
 const aliases=new Set(['study_id']),solo=new Set()
 let used=0
 for(let i=0;i<tables.length;i++){
  const {config:c,headers,label}=tables[i]
  requireOk(sKeys.every(k=>isText(c[k],k==='reference'?560:180))&&c.name.trim()&&c.name.length<=56&&headers.includes(c.key)&&(!c.clock||headers.includes(c.clock))&&c.key!==c.clock,'请核对源名、连接键与时间列。','Check source names, linkage keys and time fields.')
  requireOk(['none','relative','absolute'].includes(c.mode)&&['unique','agree','first','last','mean'].includes(c.policy)&&(!i?c.mode==='none'&&c.policy==='unique':true),'连接策略无效。','Invalid linkage policy.')
  const usedFields=c.fields.filter(f=>f.enabled)
  if(i){
   requireOk(usedFields.length>0,label+' 请至少启用一个数据字段。',label+' needs an output field.')
   if(c.mode==='none')requireOk(!['first','last'].includes(c.policy),'选择最早或最近记录须设置时间列。','Earliest or latest requires a clock.')
   else{
    requireOk(c.clock&&(c.mode!=='absolute'||tables[0].config.clock),'绝对时间需要主表索引时间和附表测量时间。相对时间需要相对天数列。','Use two timestamps or a relative days field.')
    requireOk((c.start===''||number(c.start))&&(c.end===''||number(c.end))&&!(c.start!==''&&c.end!==''&&+c.start>+c.end),'时间窗上下界无效。','Invalid time window.')
   }
  }
  for(const f of c.fields){
   requireOk(keys.every(k=>k==='enabled'?typeof f[k]==='boolean':isText(f[k],k==='ref'||k==='definition'?480:170))&&headers.includes(f.from)&&roles31.includes(f.role)&&Object.hasOwn(conversions,f.rule)&&['number','text'].includes(f.kind),'字段映射或转换格式无效。','Invalid field definition or conversion.')
   if(!f.enabled)continue
   requireOk(f.from!==c.key&&f.from!==c.clock,'连接键和时间不能同时作为输出字段。','Join keys and clocks cannot be mapped as ordinary fields.')
   requireOk(good(f.alias)&&f.alias===f.alias.trim()&&!aliases.has(f.alias.toLowerCase()),'输出字段重名或不合法，请核查 '+label+' · '+f.from,'Check duplicate or unsafe output field for '+label+' · '+f.from)
   aliases.add(f.alias.toLowerCase());used++
   if(['y','w','time','censor','eligible'].includes(f.role)){
    requireOk(!solo.has(f.role),'同一角色只能指定一个字段。请核对 '+f.role,'Only one field allowed for role '+f.role)
    solo.add(f.role)
   }
   const bounded=f.min!==''||f.max!==''
   requireOk((f.min===''||number(f.min))&&(f.max===''||number(f.max))&&!(f.min!==''&&f.max!==''&&+f.min>+f.max),'请核查范围 '+f.alias,'Check limits for '+f.alias)
   requireOk(f.kind==='number'||(!bounded&&f.rule==='same'&&c.policy!=='mean'),'换算、范围和均值聚合要求数值型字段。请核对 '+f.alias,'Conversions, limits and means require numeric data. Check '+f.alias)
   requireOk(!(c.policy==='mean'&&['w','y','eligible','censor'].includes(f.role)),'暴露、结局、删失和纳入标记不能用均值消解冲突。','Do not average exposure, outcome, censoring or eligibility codes.')
   requireOk(!(i&&['x','w'].includes(f.role)&&c.mode!=='none'&&(c.end===''||+c.end>0)),'基线或暴露字段须将时间窗上限设为 0 或更早。请核对 '+f.alias,'For baseline or exposure fields set the upper bound at or before day zero. Check '+f.alias)
  }
 }
 requireOk(used>0&&used<=500&&used*tables[0].rows.length<=5000000,'结果字段限 1–500 个，最多 500 万格。','Allow 1–500 fields, up to 5 million cells.')
}
function transform(row,field){
 const v=row[field.from]
 if(miss(v))return {value:'',issue:'missing'}
 if(field.kind==='text')return {value:v}
 if(!number(v))return {value:'',issue:'invalid_number'}
 const calc=+v*conversions[field.rule][2]
 if(!Number.isFinite(calc))return {value:'',issue:'invalid_number'}
 const value=field.rule==='same'?+v:+calc.toPrecision(15)
 return {value,issue:(field.min!==''&&value<+field.min)||(field.max!==''&&value>+field.max)?'range_flag':''}
}

function getIndexes(tables){
 const first=tables[0],lookup=new Map()
 for(let i=0;i<first.rows.length;i++){
  const key=first.rows[i][first.config.key]
  requireOk(!miss(key)&&key.length<=140,'主表连接键缺失或过长，数据行 '+(i+1),'Missing or long anchor key at data row '+(i+1))
  requireOk(!lookup.has(key),'主表键不唯一，第 '+(lookup.get(key)+1)+' 与 '+(i+1)+' 行重复。请选择唯一的研究单位键。','Duplicate anchor key on rows '+(lookup.get(key)+1)+' and '+(i+1)+'. Use a unique study key.')
  lookup.set(key,i)
 }
 return lookup
}
function align(source,base,index,first){
 const c=source.config,fields=c.fields.filter(f=>f.enabled)
 const summary={source:source.label,name:c.name,policy:c.policy,timing:c.mode,input:source.rows.length,fields:fields.length,unlinked:0,noKey:0,timeInvalid:0,early:0,late:0,eligible:0,repeated:0,conflicts:0,selected:0,matched:0}
 const mapped=fields.map(f=>({...f,source:source.label,factor:conversions[f.rule][2],source_unit:f.rule==='same'?f.unit:conversions[f.rule][0],target_unit:f.rule==='same'?f.unit:conversions[f.rule][1],n:0,empty:0,invalid:0,changed:0,flagged:0,missingIn:0,missingOut:0}))
 const groups=new Map(),decisions=[],issues=[]
 for(let k=0;k<source.rows.length;k++){
  const row=source.rows[k],id=row[c.key],a=index.get(id)
  const d={source:source.label,row:k+1,anchor:a==null?'':a+1,dt:'',decision:''}
  decisions.push(d)
  const fail=(reason,key)=>{d.decision=reason;summary[key]++}
  for(let j=0;j<fields.length;j++)if(miss(row[fields[j].from]))mapped[j].missingIn++
  if(miss(id)){fail('no_key','noKey');continue}
  if(a==null){fail('no_anchor','unlinked');continue}
  let dt=0
  if(!first&&c.mode!=='none'){
   const stamp=timestamp(row[c.clock])
   const origin=c.mode==='relative'?{mode:'day',value:0}:timestamp(base.rows[a][base.config.clock])
   if(!stamp||!origin||stamp.mode!==origin.mode){fail('unknown_time','timeInvalid');continue}
   dt=+(stamp.value-origin.value).toFixed(10);d.dt=dt
   if(c.start!==''&&dt<+c.start){fail('before_window','early');continue}
   if(c.end!==''&&dt>+c.end){fail('after_window','late');continue}
  }
  summary.eligible++
  if(!groups.has(a))groups.set(a,[])
  groups.get(a).push({d,dt,row})
 }
 const picked=new Map()
 for(const [a,rr] of groups){
  const many=rr.length>1
  if(many)summary.repeated++
  let use=rr
  if(many&&(c.policy==='last'||c.policy==='first')){
   const best=rr.reduce((p,q)=>(c.policy==='last'?q.dt>p.dt:q.dt<p.dt)?q:p)
   use=rr.filter(q=>q.dt===best.dt)
   for(const q of rr)if(q.dt!==best.dt)q.d.decision='other_time'
  }
  const raw=use.map(q=>fields.map((f,j)=>{
    const y=transform(q.row,f),m=mapped[j]
    if(y.issue&&y.issue!=='missing')issues.push([source.label,q.d.row,a+1,f.alias,y.issue])
    if(y.issue==='range_flag')m.flagged++
    if(y.issue==='invalid_number')m.invalid++
    return y
  }))
  const conflict=use.length>1&&(c.policy==='unique'||(c.policy!=='mean'&&raw.some(values=>values.some((v,i)=>v.value!==raw[0][i].value||v.issue!==raw[0][i].issue||v.issue==='invalid_number'))))
  if(conflict){summary.conflicts++;for(const q of use)q.d.decision='conflict';continue}
  const out=fields.map((f,j)=>{
    let val=raw[0][j].value
    const m=mapped[j]
    if(use.length>1&&c.policy==='mean'){
      const nums=raw.map(x=>x[j].value).filter(Number.isFinite)
      val=nums.length?nums.reduce((s,v)=>s+v/nums.length,0):''
      if(val!==''&&!Number.isFinite(val)){val='';m.invalid++;issues.push([source.label,'',a+1,f.alias,'invalid_mean'])}
    }
    if(val!==''){m.n++;if(m.factor!==1)m.changed++}else m.empty++
    return val
  })
  picked.set(a,out);summary.matched++;summary.selected+=use.length
  for(const q of use)q.d.decision=use.length===1?'selected':c.policy==='mean'?'mean':'concordant'
 }
 summary.notMatched=base.rows.length-summary.matched
 return {summary,fields:mapped,decisions,issues,picked}
}
function provenance(recipe,log){
 const context={prov:'http://www.w3.org/ns/prov#',rl:'urn:researchlab:fabric:',used:{'@id':'prov:used','@type':'@id'},generated:{'@id':'prov:wasGeneratedBy','@type':'@id'},derived:{'@id':'prov:wasDerivedFrom','@type':'@id'}}
 const graphs=[]
 const sources=recipe.sources.map((src,i)=>{
   const id='rl:input-'+src.label
   graphs.push({'@id':id,'@type':'prov:Entity','rl:sha256':src.sha256,'rl:version':src.version,'rl:source':src.name,'rl:origin':src.origin,'rl:rights':src.rights,'rl:reference':src.reference})
   src.fields.forEach((f,j)=>{
     if(!f.enabled)return
     const node=id+'-'+j,step='rl:transform-'+i+'-'+j
     graphs.push({'@id':node,'@type':'prov:Entity',derived:id,'rl:field':f.from})
     graphs.push({'@id':step,'@type':'prov:Activity',used:[node,'rl:recipe','rl:input-A'],'rl:factor':conversions[f.rule][2],'rl:operator':src.policy,'rl:clock':src.clock})
     graphs.push({'@id':'rl:out-'+i+'-'+j,'@type':'prov:Entity',generated:step,derived:node,'rl:field':f.alias,'rl:code':f.code,'rl:evidence':f.ref})
   })
   return id
 })
 graphs.push({'@id':'rl:recipe','@type':'prov:Entity','rl:sha256':log.config_sha256})
 graphs.push({'@id':'rl:link','@type':'prov:Activity',used:[...sources,'rl:recipe'],'rl:operator':recipe.join})
 graphs.push({'@id':'rl:output','@type':'prov:Entity',generated:'rl:link',derived:sources,'rl:sha256':log.csv_sha256,'rl:records':log.rows_out})
 return {'@context':context,'@graph':graphs}
}
export async function weave(tables,opts={}){
 validate(tables)
 const anchor=tables[0],lookup=getIndexes(tables),base=anchor.rows.length
 const join=opts.join==='inner'?'inner':'left'
 const parts=tables.map((s,i)=>align(s,anchor,lookup,i===0))
 const mapping=parts.flatMap(p=>p.fields)
 const labels=['study_id',...mapping.map(f=>f.alias)],rows=[labels],outIDs=new Map()
 for(let i=0;i<base;i++){
  if(join==='inner'&&!parts.every(p=>p.picked.has(i)))continue
  const row=[anchor.rows[i][anchor.config.key],...parts.flatMap(p=>p.picked.get(i)||p.fields.map(()=>''))]
  for(let j=1;j<row.length;j++)if(row[j]==='')mapping[j-1].missingOut++
  outIDs.set(i+1,rows.length);rows.push(row)
 }
 const decisions=parts.flatMap(p=>p.decisions)
 for(const q of decisions)q.out=q.anchor?outIDs.get(q.anchor)??'':''
 const issues=parts.flatMap(p=>p.issues)
 const summary=parts.map(s=>s.summary)
 const recipe=recipeFor(tables,{join})
 const str=cleanCSV(rows)
 const log={name:protocol,join,rows_in:base,rows_out:rows.length-1,csv_sha256:await sha(str),config_sha256:await sha(JSON.stringify(recipe)),sources:summary.map((q,i)=>({...q,sha256:tables[i].sha256,version:tables[i].config.version})),steps:mapping.map(f=>({source:f.source,column:f.from,output:f.alias,role:f.role,unit:f.target_unit,factor:f.factor,code:f.code,missing:f.missingOut})),warnings:issues.length,matched:summary.at(-1).matched}
 log.dictionary=mapping.map(f=>({output:f.alias,original:f.source+'.'+f.from,unit:f.target_unit,scale:f.factor,code:f.code,timing:summary.find(z=>z.source===f.source).timing}))
 const coverage={codes:mapping.filter(f=>f.code).length,definitions:mapping.filter(f=>f.definition).length,refs:mapping.filter(f=>f.ref).length,unverified:summary.filter((q,i)=>q.timing==='none'&&parts[i].fields.some(f=>['x','w'].includes(f.role))).length,unknown:summary.reduce((s,q)=>s+q.timeInvalid,0),late:summary.reduce((s,q)=>s+q.late,0),early:summary.reduce((s,q)=>s+q.early,0),conflicts:summary.reduce((s,q)=>s+q.conflicts,0),invalid:mapping.reduce((s,f)=>s+f.invalid,0),flagged:mapping.reduce((s,f)=>s+f.flagged,0)}
 return {log,base,count:rows.length-1,labels,rows,str,recipe,mapping,coverage,summary,decisions,issues,graph:provenance(recipe,log)}
}
export function dataBundle(result,include=false){
 const rows=rr=>{const head=Object.keys(rr[0]);return cleanCSV([head,...rr.map(q=>head.map(k=>q[k]))])}
 const names=['source','row','anchor','field','reason']
 return {'quality/sources.csv':rows(result.summary),'quality/fields.csv':rows(result.mapping),'quality/decisions.csv':rows(result.decisions),'quality/flags.csv':cleanCSV([names,...result.issues]),'provenance.jsonld':JSON.stringify(result.graph,null,2),'processing.json':JSON.stringify(result.log,null,2),'mapping.json':JSON.stringify({recipe:result.recipe,sha256:result.log.config_sha256},null,2),...(include?{'linked.csv':result.str}:{})}
}

