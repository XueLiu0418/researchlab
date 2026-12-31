// Shared in-memory exchange. Row identity is local to a source; fields retain provenance.
import {t,sha} from './labkit.mjs?v=2828c03623818f'
import {sourceTable,cleanCSV} from './fabric-engine.mjs?v=2828c03623818f'
import {openTable} from './sheet-in.mjs?v=2828c03623818f'
import {Papa,unzipSync,strFromU8} from './vendor/research.mjs'
export const ok=(x,cn,en)=>{if(!x)throw Error(t(cn,en))}
export const absent=v=>v==null||/^(?:|na|n\/a|nan|null|\?|\.|#n\/a)$/i.test(String(v).trim())
export const number=v=>typeof v==='number'?Number.isFinite(v):/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(String(v??'').trim())&&Number.isFinite(+v)
export const unique=a=>Array.from(new Set(a))
export const sorted=a=>unique(a).sort((x,y)=>String(x).localeCompare(String(y),'en',{numeric:true}))
export const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null
export const var1=(a,m=avg(a))=>a.length>1?a.reduce((v,x)=>v+(x-m)**2,0)/(a.length-1):null
export const idrx=/^(?:id|code|(?:(?:pt|case|subject|person|patient|participant|study|record|sample|subj|site_patient|pid)[._ -]?(?:id|no|key|code|number))|pid|eid|受试者编号|个体编号|患者编号|病人编号|编号|研究编号|研究号|序号)$/i
export const centerRx=/^(?:centre|center|hospital|site|institution|cohort|中心|医院|队列)(?:[_ ]?(?:id|code|name|编号|名称))?$/i
export const ctrRx=/^(?:country|country_code|nation|国家|国别|国家代码)$/i
export const groupRx=/^(?:arm|trt|group|group_id|allocation|treatment|exposure|exposed|分组|组别|暴露|干预|治疗组|随机分组|治疗方式)$/i
export const wtRx=/^(?:(?:stabilized[_ ]?)?(?:iptw?|ipw|psw|sw|iptw_weight|ps_weight|ipt_weight|analysis_weight|sample_weight|matching_weight|weights|分析权重|权重))$/i
export const timeRx=/^(?:wave|visit_day|visit|date|day|time|year|visitdate|visit_date|relative_day|t0|day_offset|时间|时间点|时点|访视日|天数|年|日期|测量日)$/i
export const yRx=/(?:^|_)(?:outcome|target|endpoint|death|mortality|event|follow_?up|survival|response|status_at|y|postop|post|future|discharge)(?:$|_|\d)|结局|终点|死亡|转归|预后|随访|出院|术后|治疗后|干预后/i
export const inferRole=k=>idrx.test(k)?'id':centerRx.test(k)?'center':ctrRx.test(k)?'country':wtRx.test(k)?'weight':timeRx.test(k)?'time':yRx.test(k)?'y':groupRx.test(k)?'w':'x'
export const inferred=(rows,k,role=inferRole(k))=>{
 const a=rows.map(r=>r[k]).filter(x=>!absent(x)),n=a.length,numeric=n&&a.every(number),u=unique(a.map(x=>numeric?+x:String(x))).length
 const cat=!numeric||u<=2||['center','country','w'].includes(role)&&u<=24||/^(?:sex|sex_code|gender|性别|race|ethnicity|stage|type|class|region|分类|分期|种族)$/i.test(k)
 const kind=role==='weight'?'number':cat?'category':'number'
 return {key:k,kind,role,label:k,unit:'',unique:u,observed:n,include:!['time','y','id','weight'].includes(role)&&(!cat||u<=24)&&!!n}
}
export const toCSV=(rows,keys=Object.keys(rows[0]||{}))=>cleanCSV([keys,...rows.map(r=>keys.map(k=>r[k]??''))])
export function asData(table,meta={}){
 const fields=table.headers.map(k=>inferred(table.rows,k)),rows=table.rows.map(r=>Object.fromEntries(fields.map(f=>[f.key,absent(r[f.key])?null:f.kind==='number'?+r[f.key]:String(r[f.key])])))
 return {fields,rows,name:table.config.name,hash:table.sha256,source:'file',...meta}
}
export async function tabFile(file,i=0,sheet){
 const {text,label,formula,sheets,sheet:selected}=await openTable(file,sheet)
 ok(!formula,'存在公式，请先核对计算结果并另存为纯值表格。','Check any spreadsheet formulas and save a values-only copy first.')
 const table=await sourceTable(text,i,{name:label.slice(0,70)})
 return {...table,originalText:text,workbook:sheets?.length>1?{file,sheets,sheet:selected}:null}
}
export function nav(active){
 return '<nav class="ch-nav" aria-label="'+t('数据编织','Data fabric')+'">'+[
  ['harmonize',t('数据预处理','Preprocessing')],['baseline',t('基线特征表','Baseline table')],['fabric',t('多表连接与血缘','Linkage & provenance')],['prep',t('单表整理','Single table')],['clinic',t('临床研究','Clinical studies')]
 ].map(([id,name])=>`<a href="#${id}" ${id===active?'aria-current="page"':''}>${name}</a>`).join('')+'</nav>'
}
export const UCI='UCI Heart Disease · A. Janosi, W. Steinbrunn, M. Pfisterer & R. Detrano (1988) · doi.org/10.24432/C52P4X · CC BY 4.0'
export const siteList=[['cleveland','Cleveland','US'],['hungarian','Budapest','HU'],['switzerland','Switzerland','CH'],['va','Long Beach VA','US']]
export const heartInfo=()=>({
 age:[t('年龄','Age'),t('岁','y')],sex:[t('性别','Sex'),'',{0:t('女','Female'),1:t('男','Male')}],
 cp:[t('胸痛类型','Chest pain type'),'',{1:t('典型心绞痛','Typical angina'),2:t('非典型心绞痛','Atypical angina'),3:t('非心绞痛性疼痛','Non-anginal pain'),4:t('无症状','Asymptomatic')}],
 trestbps:[t('静息血压','Resting blood pressure'),'mmHg'],chol:[t('血清胆固醇','Serum cholesterol'),'mg/dL'],
 fbs:[t('空腹血糖 > 120 mg/dL','Fasting blood sugar >120 mg/dL'),'',{0:t('否','No'),1:t('是','Yes')}],
 restecg:[t('静息心电图','Resting ECG'),'',{0:t('正常','Normal'),1:t('ST–T 异常','ST–T abnormality'),2:t('左室肥厚提示','Probable LV hypertrophy')}],
 thalach:[t('最大心率','Maximum heart rate'),'bpm'],exang:[t('运动诱发心绞痛','Exercise-induced angina'),'',{0:t('否','No'),1:t('是','Yes')}],
 oldpeak:[t('运动相关 ST 段压低','Exercise-induced ST depression'),''],slope:[t('峰值运动 ST 斜率','Peak exercise ST slope'),'',{1:t('上斜','Upsloping'),2:t('水平','Flat'),3:t('下斜','Downsloping')}],
 ca:[t('显影大血管数','Major vessels visualised'),'',{}],thal:[t('铊试验编码','Thallium test code'),'',{3:t('正常','Normal'),6:t('固定缺损','Fixed defect'),7:t('可逆缺损','Reversible defect')}],
 num:[t('原始诊断代码','Original diagnostic code'),'',{}]
})
export async function heartTables(bytes){
 if(!bytes){
  const r=await fetch(new URL('./samples/fabric/heart4.zip',import.meta.url))
  ok(r.ok,'示例下载失败。','Could not load the example.')
  bytes=new Uint8Array(await r.arrayBuffer())
 }
 ok(await sha(bytes)==='49406d99e50edc149d7b86e033fea4208529ebf09222bb04bc479b80f9c89bb3','请检查公开示例文件版本。','Check public sample version.')
 const files=unzipSync(bytes)
 return Promise.all(siteList.map(([file,name,country],i)=>sourceTable(strFromU8(files[file+'.csv']),i,{name,country,version:'UCI · processed',reference:'10.24432/C52P4X'}).then(s=>({...s,originalText:strFromU8(files[file+'.csv'])}))))
}
export function seedRandom(seed){
 let a=seed>>>0
 return ()=>{a=(a+0x6D2B79F5)>>>0;let b=Math.imul(a^a>>>15,a|1);b^=b+Math.imul(b^b>>>7,b|61);return ((b^b>>>14)>>>0)/4294967296}
}

// Three simulated sites. Shared local IDs, different units/codes and off-window visits are deliberate.
export async function multinational(){
 const u=seedRandom(40791),norm=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u())
 const headers=[['编号','天数','年龄','性别','体重_kg','血压','marker','arm','outcome','iptw'],['subject_id','visit_day','age_months','sex','weight_lb','sbp','assay','trt','endpoint','ipw'],['id','day','age_yr','gender','weight_kg','SBP','group','event','psw']]
 const sites=[['Shanghai','CN'],['Boston','US'],['Lyon','FR']]
 return Promise.all(sites.map(async([name,country],i)=>{
  const data=[headers[i]]
  for(let j=1;j<=120;j++){
   const id=String(j).padStart(4,'0'),age=Math.max(21,Math.min(86,Math.round(52+5*i+11*norm()))),male=u()<.43+.08*i
   const mass=Math.max(43,Math.round(62+7*i+12*male+8*norm())),sbp=Math.round(119+.54*(age-50)+3*i+13*norm())
   const high=1/(1+Math.exp(-(-.35+.055*(age-53)+.4*male+.22*i))),arm=+(u()<high)
   const end=+(u()<1/(1+Math.exp(-(-1.7+(age-55)*.043+.02*(sbp-120)+arm*.18)))),wt=(arm?1/high:1/(1-high)).toFixed(4)
   const marker=Math.exp(.3+.18*i+.54*norm())
   const days=j===31?[4]:j===32?[-3,-3]:j%9===0?[-18,-2]:[-Math.floor(u()*6)]
   for(const day of days){
    const sex=u()<.038?'':(i===0?(male?'男':'女'):i===1?(male?'M':'F'):(male?'1':'2'))
    const pressure=u()<.062?'':sbp+(day< -7?10:0)
    const m=u()<.108?'':i===1?(mass/.45359237).toFixed(2):i===2?mass+',0':mass
    const lab=u()<.15?'':marker.toFixed(2)
    data.push([id,day,i===1?age*12:age,sex,m,pressure,...(i===2?[]:[lab]),i===1?['C','T'][arm]:arm,end,wt])
   }
  }
  const originalText=Papa.unparse(data);return {...await sourceTable(originalText,i,{name,country,version:'SIM-1',reference:'Simulation · 40791'}),originalText}
 }))
}
export async function fromText(text,name,roles={},extra={}){
 const table=await sourceTable(text,0,{name}),d=asData(table,extra)
 for(const f of d.fields){
  const role=Object.hasOwn(roles,f.key)&&roles[f.key]
  if(role&&role!=='none'&&role!=='ignore'){
   f.role=role;f.include=['x','w'].includes(role)&&f.include
  }
 }
 return d
}
export const rowAlias=(key,t)=>({center:t('中心','Centre'),country:t('国家','Country'),study_id:t('研究编号','Study ID')})[key]||key
export function displayField(f,src,t){
 const is=src==='heart4',pair=is&&heartInfo()[f.key]
 const common=src==='multi3'?{
  age:[t('年龄','Age'),t('岁','y')],sex:[t('性别','Sex'),'',{F:t('女','Female'),M:t('男','Male')}],weight:[t('体重','Weight'),'kg'],sbp:[t('收缩压','Systolic BP'),'mmHg'],marker:[t('研究标志物','Study marker'),'a.u.'],arm:[t('研究组','Group'),'',{0:t('对照组','Control'),1:t('暴露组','Exposed')}],outcome:[t('结局','Outcome')],iptw:[t('模拟权重','Simulated IPTW')]
 }[f.key]:null
 const a=pair||common
 return {...f,label:f.customLabel||(a?.[0]||rowAlias(f.key,t)),unit:f.customUnit??a?.[1]??f.unit??'',levels:f.customLevels||a?.[2]||{}}
}
export const sourceCredit=d=>d.source==='heart4'?UCI:d.source==='multi3'?t('多国模拟队列，种子 40791。研究组、结局和权重均为模拟。','Simulated multinational cohort, seed 40791. Groups, outcomes and weights are synthetic.'):d.name
