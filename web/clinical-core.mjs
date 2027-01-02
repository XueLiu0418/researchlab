import {t,h,n,sha,parseCSV,items,save,csv} from './labkit.mjs?v=e268544052fa96'
import {Papa} from './vendor/research.mjs'
import {sendTo} from './handoffs.mjs?v=e268544052fa96'

export function cohorts(){return {
 peri:{file:'perioperative-simulation.csv',label:t('围术期队列 · 模拟','Surgical cohort · simulation'),count:'840',hint:t('低血压与术后肾损伤。中介、选择变量、术后信息已单独标记。','Hypotension and kidney injury. Mediators, selection variables and post-operative information are flagged.'),w:'hypotension',y:'aki',x:['age','sex','bmi','hypertension','diabetes','preop_ef','procedure','urgent'],cats:['procedure'],extra:{postop_lactate:'mediator',icu_selected:'collider',stay_days:'post',followup_days:'post',event:'post'}},
 heart:{file:'clinical-reference.csv',label:t('心脏病分类 · UCI','Heart disease · UCI'),count:'303',hint:t('Cleveland 同期疾病分类，缺少干预策略，适合演示预测。','Cleveland is a diagnostic classification example with no assigned intervention.'),y:'心脏病',x:'all'},
 nhefs:{file:'nhefs.csv',label:t('戒烟与体重变化 · NHEFS','Cessation and weight · NHEFS'),count:'1,629',w:'qsmk',y:'wt82_71',x:'all',cats:['education','exercise','active'],hint:t('美国随访研究，1,629 人中 63 人缺少体重变化。戒烟状态来自随访自报，组间比较仅用于方法示范。','US follow-up study. Weight change is missing for 63 of 1,629. Cessation is self-reported over follow-up. Method demonstration only.')},
 rct:{file:'simulated-trial.csv',label:t('异质治疗效应 · 模拟','Heterogeneous effects · simulation'),count:'1,600',w:'treatment',y:'response',x:'all',hint:t('随机分配概率为 0.5，已知效应随 score 和 age 改变，可在独立留出样本核验。','Randomized with probability 0.5. Known effects vary by score and age and can be checked in held-out subjects.')},
 follow:{file:'simulated-followup.csv',label:t('纵向干预 · 模拟','Longitudinal cohort · simulation'),count:'950 / 5,739',w:'treatment',y:'event',id:'id',x:['age','prior','severity'],extra:{period:'time',eligible:'eligible',censored:'censor'},hint:t('950 人，2,240 个符合条件的起始时点，允许重复入组。每人首次用药前最多 4 次入组机会，最长观察 9 期。','950 people, 2,240 eligible starts. Up to four entries before first use and nine periods observed.')},
 seq:{file:'sequential-trials.csv',label:t('序贯入组 · TrialEmulation','Sequential trials · simulation'),count:'89 / 725',w:'treatment',y:'outcome',id:'id',x:['age','x2'],extra:{period:'time',eligible:'eligible',censored:'censor',x1:'vary',x3:'ignore',x4:'ignore',age_s:'ignore'},hint:t('TrialEmulation 的模拟纵向数据。89 人、725 个人时记录，符合入组条件的时点共 170 个。','TrialEmulation simulated longitudinal cohort. 89 people, 725 person-periods and 170 eligible starts.')}
}}
export const missing=v=>/^(?:|na|n\/a|null|nan|none|\.)$/i.test(String(v??'').trim())
export const isnum=x=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(x)&&Number.isFinite(+x)
export const isbin=pr=>pr?.unique===2&&pr.numeric&&pr.values.every(v=>+v===1||+v===0)
export const check=(ok,cn,en)=>{if(!ok)throw Error(t(cn,en))}
export const roles=()=>[['ignore',t('暂不使用','Unused')],['y',t('结局 Y','Outcome Y')],['w',t('暴露 / 治疗 W','Exposure / treatment W')],['x',t('基线候选 X','Baseline candidate X')],['id',t('去标识个体编号','Coded subject ID')],['mediator',t('疑似中介','Possible mediator')],['collider',t('疑似碰撞变量','Possible collider')],['post',t('暴露后变量','Post-exposure')],['time',t('随访期次','Period')],['eligible',t('入组指示','Eligibility')],['censor',t('删失指示','Censoring')],['vary',t('时变协变量','Time varying')]]
export const roleKey=(c,what)=>c?.fields.find(f=>f.role===what)?.key||''
export const allKeys=(c,what)=>c.fields.filter(f=>f.role===what).map(f=>f.key)
const riskName=k=>/^(?:(?:patient|subject|study|participant)[_ ]?)?(id|identifier|no|mrn|编号|住院号|病案号|患者编号|编码)$/i.test(k)
const confidential=k=>/^(name|patient[_ ]?name|full[_ ]?name|email|phone|mobile|address|birthdate|dob|身份证号?|姓名|手机号码?|电话|家庭住址|出生日期|患者姓名|联系地址)$/i.test(k)
export async function makeCohort(text,name,source='file'){
 check(text.length<=100*1024**2,'文件限 100 MB。','The size limit is 100 MB.')
 const rows=parseCSV(text)
 check(rows.length>=10&&rows.length<=250000,'请使用 10–250,000 行数据。','Provide 10–250,000 records.')
 const keys=Object.keys(rows[0]),demo=cohorts()[source]
 check(keys.length>=2&&keys.length<=500&&keys.length*rows.length<=5000000&&!keys.some(k=>!k||/[\r\n\u0000]|^(?:constructor|prototype|__proto__|toString|=|\+|@)/i.test(k)||k.length>105),'请使用 2–500 个唯一的合法列名，并控制在 500 万格内。','Use 2–500 valid unique column names and at most 5 million cells.')
 check(!keys.some(confidential),'表头提示有直接身份信息，请先在原文件中去标识化。','A header suggests identifying data. De-identify the original file first.')
 const fields=keys.map(key=>{
   const vals=rows.map(r=>r[key]).filter(v=>!missing(v)),uniques=Array.from(new Set(vals))
   if(uniques.length<=40)uniques.sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
   const numeric=vals.length>0&&vals.every(isnum),count=vals.length,unique=uniques.length
   const role=demo?.y===key?'y':demo?.w===key?'w':demo?.id===key||riskName(key)?'id':demo?.extra?.[key]||((demo?.x==='all'||demo?.x?.includes(key))?'x':'ignore')
   const categorical=!numeric||!!demo?.cats?.includes(key)
   return {key,role,numeric,categorical,unique,missing:rows.length-count,values:unique<=40?uniques:[],lo:numeric?vals.reduce((u,z)=>Math.min(u,+z),Infinity):null,hi:numeric?vals.reduce((u,z)=>Math.max(u,+z),-Infinity):null}
 })
 const hash=await sha(text)
 return {fields,rows,name,source,hash,text,question:'',timeZero:'',ack:!!demo,revision:0}
}
export async function example(key){
 const s=cohorts()[key]
 const resp=await fetch(new URL('./samples/'+s.file,import.meta.url))
 if(!resp.ok)throw Error(t('示例文件读取失败。','Example unavailable.'))
 return makeCohort(await resp.text(),s.file,key)
}
export async function readFile(f){
 const {openTable}=await import('./sheet-in.mjs?v=e268544052fa96')
 const {text,label,audit}=await openTable(f)
 return {...await makeCohort(text,label+'.csv'),audit}
}
let active=null
export function activeCohort(){return active}
const buckets=new Set()
export function watchCohort(cache){buckets.add(cache)}
export function setCohort(c){
 const old=active
 active=c
 if(old&&old!==c)for(const group of buckets)for(const [key,snapshot] of group)if(snapshot.c===old)group.delete(key)
}
export function assignRole(c,index,role){
 if(['y','w','id','eligible','time','censor'].includes(role))c.fields.forEach(f=>{if(f.role===role)f.role='ignore'})
 c.fields[index].role=role;c.revision++
}
export function changeRole(c,role,key){
 c.fields.forEach(f=>{if(f.role===role)f.role='ignore'})
 if(key)assignRole(c,c.fields.findIndex(f=>f.key===key),role)
 else c.revision++
}
export const dictionary=c=>c.fields.map(({key,role,categorical,unique,missing})=>({variable:key,role,type:categorical?'category':'numeric',unique,missing}))
export const plainTable=(c,keys)=>Papa.unparse([keys,...c.rows.map(row=>keys.map(k=>missing(row[k])?'':row[k]))],{quotes:true,newline:'\n'})
export function dictionaryPanel(c,forCausal=false){
 const used=c.fields.filter(f=>['x','w','y'].includes(f.role)).map(f=>f.key)
 const complete=used.length?c.rows.filter(row=>used.every(k=>!missing(row[k]))).length:null
 return `<div class="lx-between"><h3>${t('变量字典','Variable dictionary')} · ${c.fields.length}</h3><small>${t('当前 X、W、Y 均完整','Complete on selected X, W and Y')}　${complete??'—'} / ${c.rows.length}</small></div>
 <div class="lx-scroll cl-dict"><table><thead><tr>${[t('变量','Field'),t('研究角色','Role'),t('数据类型','Type'),t('缺失','Missing'),t('取值数','Distinct'),t('数值范围','Range')].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${c.fields.map((f,i)=>`<tr class="cl-${f.role}"><td><b>${h(f.key)}</b></td><td><select aria-label="${h(f.key)} ${t('角色','role')}" data-role="${i}">${items(roles(),f.role)}</select></td><td><select aria-label="${h(f.key)} ${t('类型','type')}" data-type="${i}" ${!f.numeric||f.role!=='x'?'disabled':''}>${items([['numeric',t('数值','Numeric')],['cat',t('分类','Category')]],f.categorical?'cat':'numeric')}</select></td><td>${f.missing} <small>${n(100*f.missing/c.rows.length,1)}%</small></td><td>${f.unique}</td><td>${f.numeric&&f.role!=='id'?h(Number(f.lo.toPrecision(4)))+' – '+h(Number(f.hi.toPrecision(4))):'—'}</td></tr>`).join('')}</tbody></table></div>
 <small>${t('X 只是基线候选。因果分析还需确认测量先于干预，并逐项说明混杂控制依据。标记为中介、碰撞或暴露后的字段不会自动进入模型。','X indicates baseline candidates. For causal analysis confirm timing and reasons for adjustment. Mediators, colliders and post-exposure fields are excluded by default.')}</small>`
}
export function dictChange(c,o){
 if(o.hasAttribute('data-role'))assignRole(c,+o.dataset.role,o.value)
 else if(o.hasAttribute('data-type')){c.fields[+o.dataset.type].categorical=o.value==='cat';c.revision++}
 else return false
 return true
}
export function requireReviewed(c){
 check(c,t('请先选择队列。','Select a cohort.'),'Select a cohort.')
 check(c.ack,'请先确认已去标识化并核对采集时间。','Confirm de-identification and collection timing first.')
}
export function predictInput(c,withID=true){
 requireReviewed(c)
 const y=roleKey(c,'y'),id=roleKey(c,'id'),x=allKeys(c,'x')
 check(y&&c.fields.find(r=>r.key===y).unique===2&&x.length,'预测比较需要一个二分类结局和至少一个候选特征。','Comparison requires a binary outcome and at least one baseline candidate.')
 check(allKeys(c,'id').length<=1,'请明确一个个体编号，其余编号列设为暂不使用。','Choose one subject ID. Mark other IDs unused.')
 if(id&&!withID)check(c.fields.find(f=>f.key===id).unique===c.rows.length,'检测到重复患者，请使用支持患者分组的多模型比较。','Repeated IDs require grouped model comparison.')
 const data=plainTable(c,[...(id&&withID?[id]:[]),...x,y])
 return {csv:data,y,id:withID?id:'',x,cats:c.fields.filter(f=>f.role==='x'&&f.categorical).map(f=>f.key),file:new File([data],'cohort.csv',{type:'text/csv'})}
}
export function raiseTransfer(c,key,ctx){
 if(!c){location.hash='#'+key;return}
 requireReviewed(c)
 if(key==='tabpfn'){sendTo('tabpfn',{cohort:c},false);location.hash='#clinic/tabpfn';return}
 if(['causal','causalml','forest','mediation','trial','clpm','growth','trajectory','kmeans'].includes(key))return sendTo(key,{cohort:c})
 if(key==='benchmark')return sendTo('benchmark',predictInput(c))
 if(key==='adjust'){
   const id=roleKey(c,'id')
   check(!id||c.fields.find(f=>f.key===id).unique===c.rows.length,'调整回归按个体分析，请先整理为每人一行。','Use one row per subject for adjusted regression.')
   const keys=c.fields.filter(f=>f.role!=='id').map(f=>f.key)
   return sendTo('adjust',{csv:plainTable(c,keys),question:c.question,fromClinic:true,roles:dictionary(c),source:c.source})
 }
 if(key==='open/clinical'){
   const p=predictInput(c,false)
   if(!c.lineage)return ctx.analyze('clinical',p.file,c.question||'')
   const used=new Set([p.y,...p.x])
   return sha(p.csv).then(hash=>ctx.analyze('clinical',p.file,c.question||'',{...c.lineage,linked_sha256:c.lineage.csv_sha256,csv_sha256:hash,selected:[...used],dictionary:c.lineage.dictionary.filter(f=>used.has(f.output))}))
 }
 if(['stack','deep','tuning','moe','fit'].includes(key)){
   const p=predictInput(c)
   check(c.rows.length<=100000&&p.file.size<=100*1024**2,'单次建模最多 10 万行，文件限 100 MB。','Training accepts up to 100,000 records and 100 MB.')
   if(globalThis.FullResearch?.openStudio)return globalThis.FullResearch.openStudio({key,sample:{csv:p.csv,y:p.y,id:p.id,cats:p.cats}})
   check(globalThis.BroadcastChannel,'请导出已核对的表格，在计算器中重新导入。','Export the reviewed table and import it in the calculator.')
   const token=crypto.randomUUID().replaceAll('-',''),ch=new BroadcastChannel('rl-clinic-'+token)
   const where=new URL('./clinical/',import.meta.url)
   where.searchParams.set('new',key==='tuning'?'fit':key)
   where.searchParams.set('lang',globalThis.LabLang?.current==='en'?'en':'zh')
   if(key==='tuning')where.searchParams.set('tune','1')
   where.hash='cohort-'+token
   const timer=setTimeout(()=>ch.close(),45000)
   ch.onmessage=ev=>{if(ev.data==='ready'){clearTimeout(timer);ch.postMessage({csv:p.csv,y:p.y,id:p.id,cats:p.cats});ch.close()}}
   window.open(where,'_blank','noopener,noreferrer')
   return
 }
 location.hash='#'+key
}
export function downloadDict(c){save('clinical-dictionary.csv',csv(dictionary(c)),'text/csv')}
