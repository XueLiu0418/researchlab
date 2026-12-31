import {t} from './labkit.mjs?v=177c2bbdd63b0f'
import {roleKey,allKeys,check,missing,isnum,isbin} from './clinical-core.mjs?v=177c2bbdd63b0f'
export const variables=c=>c.fields.filter(f=>f.numeric&&f.unique>1&&!['id','collider','time','vary','eligible','censor'].includes(f.role))
export const canAdjust=(x,o)=>!['id','collider','time','vary','eligible','censor','post','mediator'].includes(x.role)&&![o.w,o.m,o.y,o.id].includes(x.key)&&x.unique>1
const med=(a,q=.5)=>{const z=a.slice().sort((x,y)=>x-y),u=(z.length-1)*q,k=Math.floor(u);return (1-u+k)*z[k]+(u-k)*z[Math.ceil(u)]}
export function initial(c){
 const demo=c.source==='peri',w=roleKey(c,'w'),m=roleKey(c,'mediator'),y=roleKey(c,'y')
 const o={w,m,y,id:roleKey(c,'id'),demo,x:allKeys(c,'x'),cats:c.fields.filter(x=>x.categorical).map(x=>x.key),fixed:'',a0:'',a1:'',boot:300,seed:42,interaction:demo,
   goal:c.question||(demo?t('术中低血压与术后肾损伤的关联中，乳酸路径有多大？','How large is the lactate pathway between intraoperative hypotension and subsequent kidney injury?'):''),
   timeline:demo?t('基线登记 → 术中低血压 → 术后乳酸 → 后续肾损伤。模拟时序，须用真实测量时间复核。','Baseline → intraoperative exposure → postoperative lactate → later kidney injury. Simulated ordering requires timestamp checks.'):'',
   why:demo?t('先于暴露的年龄、既往疾病、心功能与计划术式作为共同原因候选，ICU 选择指示和后续指标不参与调整。','Consider measured pre-exposure demographics, comorbidities, function and planned procedure. Exclude ICU selection and later measurements.'):'',
   protocol:'',primary:'TNIE',review:demo,privacy:demo,confounding:demo}
 const avail=variables(c).map(f=>f.key)
 for(const k of ['w','m','y'])if(!avail.includes(o[k]))o[k]=''
 updateContrast(c,o)
 return o
}
export function updateContrast(c,o){
 const a=c.rows.map(q=>q[o.w]).filter(v=>isnum(v)).map(Number)
 const b=c.rows.map(q=>q[o.m]).filter(v=>isnum(v)).map(Number)
 const bin=new Set(a).size===2
 o.a0=a.length?(bin?Math.min(...a):med(a,.25)):''
 o.a1=a.length?(bin?Math.max(...a):med(a,.75)):''
 if(o.a0===o.a1&&a.length){o.a0=Math.min(...a);o.a1=Math.max(...a)}
 o.fixed=b.length?(new Set(b).size===2?Math.min(...b):med(b)):''
 o.x=o.x.filter(k=>canAdjust(c.fields.find(f=>f.key===k),o))
}
export function prepareMediation(c,o){
 const keys=[o.w,o.m,o.y,...o.x]
 check(keys.every(Boolean)&&new Set(keys).size===keys.length&&!keys.includes(o.id),'暴露、中介、结局和调整变量不能重叠，请完成字段映射。','Assign distinct exposure, mediator, outcome and adjustment variables.')
 const info=k=>c.fields.find(f=>f.key===k)
 for(const k of keys.slice(0,3))check(info(k)?.numeric&&variables(c).map(x=>x.key).includes(k),'W、M 和 Y 需要数值字段。','W, M and Y must be numeric.')
 const id=info(o.id)
 check(!o.id||id&&id.unique===c.rows.length&&!id.missing,'个体编号有缺失或重复。请先整理为每名研究对象一行。','IDs must be unique and complete. Use one record per participant.')
 check(!c.fields.some(f=>f.role==='id'&&f.key!==o.id&&f.unique<c.rows.length),'检测到重复编号，请先在临床研究中核对个体和分析单位。','A repeated ID was detected. Verify analytical units in Clinical studies.')
 check(o.x.every(k=>canAdjust(info(k),o)),'只能调整确认的暴露前变量。','Use verified pre-exposure covariates only.')
 const complete=c.rows.filter(row=>keys.every(k=>!missing(row[k])))
 check(complete.length>=20&&complete.length<=12000,'需要 20–12,000 个完整个体。','Use 20–12,000 complete observations.')
 const missingRows=keys.map(k=>[k,info(k).missing])
 const cols=[],maps=[]
 for(const k of keys){
    const field=info(k)
    if(o.x.includes(k)&&(!field.numeric||o.cats.includes(k))){
       const levels=[...new Set(complete.map(row=>row[k]))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
       check(levels.length>1&&levels.length<=15,k+' 请核对分类水平（2–15 类）。',k+' needs 2–15 observed categories.')
       for(const v of levels.slice(1)){cols.push(k+' = '+v+' [ref '+levels[0]+']');maps.push(q=>+(q[k]===v))}
    }else{
       cols.push(k);maps.push(q=>+q[k])
    }
 }
 check(maps.length<=34,'分类编码后最多调整 31 列。','Up to 31 encoded adjustment columns.')
 const matrix=complete.map(q=>maps.map(x=>x(q)))
 const which=[0,1,2].map(i=>[...new Set(matrix.map(q=>q[i]))].sort((a,b)=>a-b))
 check(which.every(v=>v.length>=2),'共同样本中有常量字段，请更换。','A required variable is constant in the common sample.')
 for(const idx of [1,2])check(which[idx].length!==2||(which[idx][0]===0&&which[idx][1]===1),'二分类中介与结局请使用 0/1。','Use 0/1 for binary M and Y.')
 const isBinary=which.map(row=>row.length===2)
 check(['a0','a1','fixed','boot','seed'].every(k=>isnum(o[k])),'请填完整对比值、固定中介值、重抽样次数和随机种子。','Complete all numerical settings.')
 const contrast=[+o.a0,+o.a1],fixed=+o.fixed
 check(+o.a0!==+o.a1&&contrast.every(q=>q>=which[0][0]&&q<=which[0].at(-1)),'暴露对比必须不同，且在共同样本范围内。','Select different, supported exposure values.')
 check(fixed>=which[1][0]&&fixed<=which[1].at(-1)&&(!isBinary[1]||[0,1].includes(fixed)),'固定中介值超出范围或不是有效的二分类取值。','Set the controlled mediator within observed support.')
 check(Number.isInteger(+o.boot)&&o.boot>=100&&o.boot<=3000&&Number.isInteger(+o.seed)&&o.seed>=0&&o.seed<2**32,'重抽样次数应为 100–3,000，种子为 32 位非负整数。','Use 100–3,000 resamples and a 32-bit unsigned seed.')
 const payload={matrix,contrast,fixed,boot:+o.boot,seed:+o.seed,interaction:!!o.interaction}
 return {payload,isBinary,cols,n:matrix.length,missingRows,range:which.map(q=>[q[0],q.at(-1)])}
}
export function confirmPlan(o){
 check(o.goal.trim()&&o.timeline.trim()&&o.why.trim(),'请写明研究问题、测量时序与混杂控制依据。','Document the question, timing and confounder selection first.')
 check(o.privacy&&o.review&&o.confounding,'请核对一人一行、测量时序和自然效应假设。','Check independence, measurement order and natural-effect assumptions.')
}
