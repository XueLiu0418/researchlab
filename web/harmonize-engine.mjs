import {t,sha} from './labkit.mjs?v=e0e05098b7eaa4'
import {ok,number,absent,idrx,timeRx,inferRole,inferred,unique,sorted,heartInfo,heartTables,multinational,toCSV,sourceCredit} from './cohort-data.mjs?v=e0e05098b7eaa4'
import {cleanCSV} from './fabric-engine.mjs?v=e0e05098b7eaa4'
export const units={same:['','',1],lbkg:['lb','kg',0.45359237],gkg:['g','kg',.001],incm:['in','cm',2.54],mcm:['m','cm',100],cmm:['cm','m',.01],month:['mo','y',1/12],dayyear:['d','y',1/365.25],pct:['1','%',100],proportion:['%','1',.01],mgdl:['mg/dL','g/L',.01],gdl:['g/dL','g/L',10],kpa:['kPa','mmHg',7.50061683],temp:['°F','°C',5/9,-32*5/9],linear:['','',1,0]}
export const format='ResearchLab.cohorts/1'
export const reasons=()=>({missing:t('零星缺失','Item missing'),unavailable:t('未采集','Not collected'),incompatible:t('定义不兼容','Incompatible'),unconfirmed:t('整列无有效值','No valid values at site'),partial:t('部分可比，隔离','Partial, excluded'),out_of_range:t('超出范围','Out of range'),invalid:t('格式异常','Invalid value'),unknown_code:t('未映射代码','Unmapped code'),excluded:t('不适用','Not applicable')})
export const statusOptions=()=>[['match',t('定义一致','Equivalent')],['convert',t('换算 / 重编码','Transform')],['partial',t('部分可比，隔离','Partial, exclude')],['incompatible',t('不兼容，隔离','Incompatible')],['unavailable',t('未采集','Not collected')]]
const token=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s_.-]/g,'')
const aliases=[['age','年龄','ageyr','ageyears','年龄岁','ageatbaseline'],['sex','gender','性别','sexcode'],['sbp','收缩压','systolicbp','systolicbloodpressure'],['dbp','舒张压','diastolicbp'],['bmi','体质指数','bodymassindex'],['height','身高','heightcm'],['weight','体重','weightkg','体重kg'],['treatment','arm','trt','group','组别','分组'],['outcome','结局','endpoint'],['iptw','ipw','psw']]
const alias=k=>aliases.find(a=>a.includes(token(k)))?.[0]||token(k)
const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k)
const keyOk=v=>typeof v==='string'&&v.length<=80&&!!v.trim()&&!own(Object.prototype,v)&&!['prototype','center','country','study_id','.id','.imp','site_row'].includes(v)&&!/^[-+@=\s]|[\x00-\x1f]/.test(v)
const mkMap=(from='')=>({from,status:from?'match':'unavailable',unit:'',rule:'same',factor:'1',offset:'0',codes:'',missing:'',excluded:'',comma:false,note:''})
export const target=(key,kind,role,from,unit='')=>({key,kind,role,unit,description:'',min:'',max:'',enabled:true,maps:from.map(x=>mkMap(x))})
export function propose(tables){
 ok(tables.length>0&&tables.length<=32,'请选 1 至 32 个来源。','Choose 1–32 sources.')
 const profiles=tables.map((s,i)=>({name:s.config.name||'Site '+(i+1),country:s.config.country||'',version:s.config.version||'',reference:s.config.reference||'',key:s.headers.find(k=>idrx.test(k))||'',time:'',index:'',window:'none',lo:'-30',hi:'0',target:'0',ties:'exclude',missing:'',reviewer:''}))
 const fields=[]
 for(const [i,s] of tables.entries()){
  for(const k of s.headers){
   if(profiles[i].key===k)continue
   const a=fields.find(x=>x.key===k&&!x.maps[i].from)||fields.find(x=>alias(x.key)===alias(k)&&!x.maps[i].from)
   if(a){a.maps[i]=mkMap(k);if(k!==a.key)a.maps[i].note='?';continue}
   const inf=inferred(s.rows,k),name=keyOk(k)?k:'source_'+k
   const f=target(name,inf.kind,inf.role,tables.map((_,j)=>j===i?k:''))
   f.enabled=inf.include||['weight','y'].includes(inf.role)
   fields.push(f)
  }
 }
 return {format,profiles,fields,source:'file',title:'',version:'1',rules:'',reviewed:false}
}
export function examplePlan(tables,source){
 const plan=propose(tables);plan.source=source;plan.reviewed=true
 if(source==='heart4'){
  const info=heartInfo()
  plan.title='UCI Heart Disease'
  for(const f of plan.fields){
   const [name,u,levels]=info[f.key]
   f.unit=u==='岁'?'y':u;f.kind=levels?'category':'number';f.enabled=true
   f.role=f.key==='num'?'y':'x'
   if(['chol','trestbps'].includes(f.key))f.min='1'
   if(levels)for(const m of f.maps){m.status='convert';m.codes=(Object.keys(levels).length?Object.keys(levels):f.key==='ca'?[0,1,2,3]:[0,1,2,3,4]).map(v=>v+'='+v+';'+v+'.0='+v).join(';')}
  }
 }else if(source==='multi3'){
  plan.title='Multinational · Simulation'
  plan.profiles.forEach((s,i)=>Object.assign(s,{key:tables[i].headers[0],time:tables[i].headers[1],window:'offset',lo:'-7',hi:'0'}))
  const f=(name,n,kind='number',unit='',role='x')=>target(name,kind,role,tables.map((s,i)=>s.headers[Array.isArray(n)?n[i]:n]),unit)
  plan.fields=[f('age',2,'number','y'),f('sex',3,'category'),f('weight',4,'number','kg'),f('sbp',5,'number','mmHg'),f('marker',[6,6,-1],'number','a.u.'),f('arm',[7,7,6],'category','','w'),f('outcome',[8,8,7],'category','','y'),f('iptw',[9,9,8],'number','','weight')]
  const alter=(i,j,x)=>Object.assign(plan.fields[i].maps[j],{status:'convert'},x)
  alter(0,1,{rule:'month'});alter(1,0,{codes:'男=M;女=F'});alter(1,2,{codes:'1=M;2=F'})
  alter(2,1,{rule:'lbkg'});alter(2,2,{comma:true});alter(5,1,{codes:'T=1;C=0'})
 }
 return plan
}
export async function sample(source='heart4',bytes){
 const tables=await (source==='heart4'?heartTables(bytes):multinational())
 const plan=examplePlan(tables,source)
 return {tables,plan,data:await align(tables,plan)}
}
const parts=s=>String(s||'').split(/[;；\n]/).map(x=>x.trim()).filter(Boolean)
const validText=(s,n=800)=>typeof s==='string'&&s.length<=n&&!/[\0-\x08\x0b\x0c\x0e-\x1f]/.test(s)
function compile(f,m,p,s){
 ok(statusOptions().some(([v])=>v===m.status)&&s.headers.includes(m.from)||m.status==='unavailable',p.name+' / '+f.key+' 缺少源字段。','Missing source for '+p.name+' / '+f.key)
 const codes=new Map(),miss=parts(p.missing).concat(parts(m.missing)),na=parts(m.excluded)
 if(['incompatible','unavailable','partial'].includes(m.status))return ()=>[null,m.status]
 ok(m.from!==p.key&&!(p.window!=='none'&&[p.time,p.index].includes(m.from)),p.name+' / '+f.key+' 与编号或时点冲突，请取消映射。','Key or time field also mapped at '+p.name+' / '+f.key+'. Remove the mapping.')
 for(const pair of parts(m.codes)){
  const [k,v,...tail]=pair.split('=').map(s=>s.trim())
  ok(k&&v&&!tail.length&&!codes.has(k)&&!absent(v)&&!na.includes(k)&&!miss.includes(k),f.key+' 的重编码需按 原值=新值 填写，不能重复或与缺失编码冲突。','Use unique old=new pairs without conflicting missing codes in '+f.key+'.')
  codes.set(k,v)
 }
 const rule=own(units,m.rule)&&units[m.rule],a=m.rule==='linear'?+m.factor:rule?.[2],b=m.rule==='linear'?+m.offset:rule?.[3]||0
 ok(rule&&Number.isFinite(a)&&a!==0&&Number.isFinite(b)&&(m.rule!=='linear'||number(m.factor)&&number(m.offset))&&(f.kind==='number'||m.rule==='same')&&(m.status==='convert'||m.rule==='same'&&!codes.size&&!m.comma),f.key+' 的换算或重编码需要选择「换算」，数值系数须有效。','Select Transform and check numeric conversion for '+f.key+'.')
 ok((!rule[1]||token(rule[1])===token(f.unit))&&(!m.unit||!rule[0]||token(m.unit)===token(rule[0]))&&(m.rule!=='same'||!m.unit||token(m.unit)===token(f.unit)),f.key+' 的源单位、换算规则与目标单位不一致。','Inconsistent source, conversion or target unit for '+f.key+'.')
 return row=>{
  let x=String(row[m.from]??'').trim()
  if(na.includes(x))return [null,'excluded']
  if(absent(x)||miss.includes(x))return [null,'missing']
  if(codes.size){if(!codes.has(x))return [null,'unknown_code'];x=codes.get(x)}
  if(f.kind==='category')return [x,'']
  if(m.comma)x=x.replace(/^([+-]?\d+),(\d+)$/,'$1.$2')
  if(!number(x)||!Number.isFinite(+x*a+b))return [null,'invalid']
  const value=+x*a+b
  if(f.min!==''&&value<+f.min||f.max!==''&&value>+f.max)return [null,'out_of_range']
  return [value,'']
 }
}
function date(s){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return NaN
 const x=Date.parse(s+'T00:00:00Z')
 return Number.isFinite(x)&&new Date(x).toISOString().slice(0,10)===s?x/86400000:NaN
}

function anchor(table,p){
 ok(validText(p.name,90)&&p.name.trim()&&validText(p.country,60)&&['none','offset','dates'].includes(p.window)&&['exclude','first','last'].includes(p.ties)&&(!p.key||table.headers.includes(p.key)),'请检查中心名称、主键和窗口类型。','Check site name, ID and window mode.')
 const window=p.window!=='none'
 if(window)ok(p.key&&p.time!==p.key&&table.headers.includes(p.time)&&[p.lo,p.hi,p.target].every(number)&&+p.lo<=+p.hi&&(p.window!=='dates'||p.index!==p.time&&p.index!==p.key&&table.headers.includes(p.index)),p.name+' 请指定编号、访视时间与合法时间窗。','Set an ID, times and a valid visit window at '+p.name+'.')
 const byId=new Map(),log=[]
 for(const [i,row] of table.rows.entries()){
  const id=p.key?String(row[p.key]||'').trim():String(i+1)
  const day=p.window==='dates'?date(row[p.time])-date(row[p.index]):window?number(row[p.time])?+row[p.time]:NaN:0
  const status=absent(id)||parts(p.missing).includes(id)?'no_id':!Number.isFinite(day)?'invalid_time':window&&(day<+p.lo||day>+p.hi)?'outside':'candidate'
  const rec={row:i+1,day:Number.isFinite(day)?day:null,status,id}
  log.push(rec)
  if(status!=='candidate')continue
  if(!byId.has(id))byId.set(id,[])
  byId.get(id).push(rec)
 }
 const kept=[]
 for(const group of byId.values()){
  const ds=a=>Math.abs(a.day-(window?+p.target:0))
  group.sort((a,b)=>ds(a)-ds(b)||a.day-b.day||a.row-b.row)
  if(p.window==='dates'&&unique(group.map(q=>table.rows[q.row-1][p.index])).length>1){group.forEach(r=>r.status='index_conflict');continue}
  const top=group.filter(q=>ds(q)===ds(group[0]))
  for(const q of group)q.status='other_visit'
  if(top.length>1&&p.ties==='exclude'){top.forEach(q=>q.status='ambiguous');continue}
  const q=p.ties==='last'?top.at(-1):top[0]
  q.status='included';kept.push(q)
 }
 return {kept,log}
}
export const planFile=(tables,plan)=>JSON.stringify({format,sources:tables.map(s=>[s.sha256,s.headers]),plan:{...plan,reviewed:false}},null,2)
export function importPlan(str,tables,updated=false){
 ok(str.length<5e6,'映射文件过大。','Mapping file is too large.')
 const j=JSON.parse(str),p=j.plan
 ok(j.format===format&&p.format===format&&tables.length===j.sources?.length&&Array.isArray(p.fields)&&p.fields.length<=1500&&p.profiles?.length===tables.length&&tables.every((s,i)=>(updated||s.sha256===j.sources[i][0])&&JSON.stringify(s.headers)===JSON.stringify(j.sources[i][1])),'源表顺序、列名或内容指纹不符。','Check source order, headers and hashes.')
 const clean=(shape,src)=>Object.fromEntries(Object.entries(shape).map(([k,v])=>{
   ok(src&&own(src,k)&&typeof src[k]===typeof v&&(typeof v!=='string'||validText(src[k],4096)),'字段规则格式不符。','Invalid mapping format.')
   return [k,src[k]]
 }))
 const result=clean(propose(tables),p)
 result.profiles=propose(tables).profiles.map((s,i)=>({...clean(s,p.profiles[i]),...(updated?{version:'',reviewer:''}:{})}))
 result.fields=p.fields.map(f=>({...clean(target('','','',[]),f),maps:tables.map((s,j)=>clean(mkMap(),f.maps[j]))}))
 result.source='file';result.reviewed=false
 return result
}
export async function align(tables,plan){
 const {profiles,source}=plan,fields=plan.fields.filter(f=>f.enabled)
 ok(profiles.length===tables.length&&tables.length>=1&&tables.length<=32&&new Set(profiles.map(p=>token(p.name))).size===profiles.length,'每个中心名称须唯一。','Use a unique name for each site.')
 ok(fields.length>0&&fields.length<=500&&new Set(fields.map(f=>token(f.key))).size===fields.length,'选择 1–500 个不同的目标变量。','Select 1–500 distinct target fields.')
 ok(tables.reduce((v,s)=>v+s.rows.length,0)*fields.length<=5e6,'对齐后超过 500 万格，请减少列数。','Reduce to at most 5 million aligned cells.')
 for(const f of fields)ok(keyOk(f.key)&&['number','category'].includes(f.kind)&&['x','y','w','time','weight','post','ignore','center','country','mediator','collider','vary','eligible','censor'].includes(f.role)&&[f.min,f.max].every(x=>x===''||number(x))&&(f.min===''||f.max===''||+f.min<=+f.max),f.key+' 名称、角色、类型或范围无效。','Invalid name, role, type or bounds for '+f.key+'.')
 const rows=[],why=[],flow=[],qc=[],lineage=[]
 for(const [i,s] of tables.entries()){
  const p=profiles[i],{kept,log}=anchor(s,p),fn=fields.map(f=>compile(f,f.maps[i],p,s))
  ok(kept.length,p.name+' 没有可纳入的记录，请检查编号及时间窗。','No eligible observations in '+p.name+'. Review IDs and windows.')
  const at=rows.length
  for(const rec of kept){
   const r=s.rows[rec.row-1]
   const x={study_id:'S'+String(i+1).padStart(2,'0')+'-'+String(rec.row).padStart(6,'0'),center:p.name.trim(),country:p.country.trim()||null},flags={}
   rec.ref=x.study_id
   for(const [j,f] of fields.entries()){
    const [v,reason]=fn[j](r)
    x[f.key]=v
    if(reason)flags[f.key]=reason
   }
   rows.push(x);why.push(flags)
  }
  const get=key=>log.filter(q=>q.status===key).length
  flow.push({site:p.name,country:p.country,source:log.length,kept:kept.length,noId:get('no_id'),time:get('invalid_time')+get('index_conflict'),outside:get('outside'),tie:get('ambiguous'),other:get('other_visit')})
  for(const q of log)lineage.push([i+1,q.row,q.status,q.ref||'',p.window==='none'?'':q.day])
  for(const f of fields){
   const k=f.key,values=rows.slice(at).map(r=>r[k]).filter(v=>!absent(v)),counts={}
   for(let j=at;j<why.length;j++){
    if(!values.length&&why[j][k]==='missing')why[j][k]='unconfirmed'
    const status=why[j][k]||'ok'
    counts[status]=(counts[status]||0)+1
   }
   const range=values.length?(f.kind==='category'?sorted(values).slice(0,9).join(' / '):[Math.min(...values),Math.max(...values)].map(x=>+x.toPrecision(5)).join(' – ')):'—'
   qc.push({site:p.name.trim(),key:k,kind:f.kind,unit:f.unit,n:kept.length,observed:values.length,missing:counts.missing||0,protected:kept.length-values.length-(counts.missing||0),counts,range,levels:unique(values).length,map:f.maps[i].status})
  }
 }
 const hash=await sha(toCSV(rows)),data={rows,source,name:plan.title||t('对齐队列','Harmonised cohort'),hash,why,qc,flow,lineage,plan:structuredClone(plan)}
 data.fields=Object.keys(rows[0]).map(key=>{
  const f=fields.find(q=>q.key===key),info=inferred(rows,key)
  if(!f)return {...info,include:false}
  const {kind,unit,role,min,max,description}=f
  return {...info,kind,unit,role,min,max,description,include:['x','w'].includes(role)&&info.observed>0&&(kind==='number'||info.unique<=24)}
 })
 data.eligible=qc.reduce((a,b)=>a+b.missing,0)
 data.protected=qc.reduce((a,b)=>a+b.protected,0)
 return data
}
export function auditFiles(d,tables,include=false){
 const cols=d.fields.map(q=>q.key),keys=Object.keys(reasons()),files={
 'mapping.json':planFile(tables,d.plan),
 'flow.csv':cleanCSV([Object.keys(d.flow[0]),...d.flow.map(q=>Object.values(q))]),
 'quality.csv':cleanCSV([['site','key','unit','map','included','observed',...keys],...d.qc.map(q=>[q.site,q.key,q.unit,q.map,q.n,q.observed,...keys.map(k=>q.counts[k]||0)])]),
 'README.txt':[sourceCredit(d),format,'SHA-256  '+d.hash,t('编号仅在本批次有效。源表各自纵向追加，不跨中心合并个人。仅 missing 可进入插补。','Generated IDs apply only to this run. Sites are appended, never cross-linked. Only missing is eligible for imputation.'),...Object.entries(reasons()).map(x=>x.join('   '))].join('\n')
 }
 if(include){
  files['aligned.csv']=toCSV(d.rows)
  files['reasons.csv']=cleanCSV([cols,...d.why.map((r,i)=>cols.map(k=>k==='study_id'?d.rows[i].study_id:r[k]||''))])
  files['row-log.csv']=cleanCSV([['source','row','status','study_id','day'],...d.lineage])
 }
 return files
}
