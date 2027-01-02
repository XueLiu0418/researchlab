import {t,parseCSV} from './labkit.mjs?v=e0e05098b7eaa4'
import {sourceTable,cleanCSV} from './fabric-engine.mjs?v=e0e05098b7eaa4'
export async function fabricDemo(sim){
 const file=sim?'perioperative-simulation.csv':'clinical-reference.csv'
 const res=await fetch(new URL('./samples/'+file,import.meta.url))
 if(!res.ok)throw Error(t('示例未加载','Missing sample file'))
 return sourceExamples(await res.text(),sim)
}
export async function sourceExamples(text,sim){
 const data=parseCSV(text),out=[]
 const id=i=>(sim?'S':'H')+String(10001+i).padStart(5,'0')
 const src=sim?'ResearchLab · Simulated perioperative cohort':'UCI Cleveland · https://doi.org/10.24432/C52P4X'
 const add=async(name,keys,rows,meta,config)=>{
    const csv=cleanCSV([keys,...rows])
    const a=await sourceTable(csv,out.length,{name,version:'1',rights:sim?'Teaching simulation':'UCI · CC BY 4.0',origin:src,...meta})
    a.demoCSV=csv
    for(const f of a.config.fields){
      if(!config[f.from]){f.enabled=false;continue}
      const [alias,role,unit,rule,min,max,kind]=config[f.from]
      Object.assign(f,{enabled:true,role:role||'x',definition:alias||f.from,alias:alias||f.from,unit:unit||'',rule:rule||'same',min:String(min??''),max:String(max??''),kind:kind||f.kind,ref:src})
    }
    out.push(a)
 }
 if(sim){
  await add('Index',['study_id','age','sex','bmi','hypertension','diabetes','procedure','urgent','hypotension'],data.map((x,i)=>[id(i),x.age,x.sex,x.bmi,x.hypertension,x.diabetes,x.procedure,x.urgent,x.hypotension]),{type:'ehr'},{
   age:['age','x','a','same',0,120],sex:[],bmi:['bmi','x','kg/m²','same',10,80],hypertension:[],diabetes:[],procedure:[],urgent:[],hypotension:['hypotension','w']})
  const echo=[]
  data.forEach((x,i)=>{
   if(i%31===0)echo.push([id(i),-56,.5])
   if(i%13===0)echo.push([id(i),-18,.6])
   echo.push([id(i),-1,x.preop_ef===''?'':+x.preop_ef/100])
   if(i%7===0)echo.push([id(i),2,.45])
  })
  echo.push(['NO-LINK',-1,.61])
  await add('Echo',['study_id','day','ef_ratio'],echo,{clock:'day',mode:'relative',start:'-30',end:'0',policy:'last',type:'imaging'},{
   ef_ratio:['preop_ef','x','','pct',0,100]})
  await add('Lab',['study_id','day','lactate'],data.map((x,i)=>[id(i),1,x.postop_lactate]),{clock:'day',mode:'relative',start:'1',end:'1',type:'lis'},
    {lactate:['postop_lactate','mediator']})
  await add('Outcomes',['study_id','aki','event','followup_days'],data.map((x,i)=>[id(i),x.aki,x.event,x.followup_days]),{type:'edc'},{aki:['aki','y','','same',0,1],event:['event','post'],followup_days:['followup_days','post','d']})
 }else{
  const groups=[['Index','ehr',['年龄','性别','胸痛类型','静息血压']],['Chemistry','lis',['血清胆固醇','空腹血糖超标']],['Assessment','edc',['静息心电图','最高心率','运动诱发心绞痛','ST段压低','ST段斜率','心脏病']]]
  const units={'年龄':'a','静息血压':'mmHg','最高心率':'/min','血清胆固醇':'mg/dL'}
  for(const [name,type,fields] of groups)await add(name,['study_id',...fields],data.map((x,i)=>[id(i),...fields.map(k=>x[k])]),{type},Object.fromEntries(fields.map(k=>[k,[k,k==='心脏病'?'y':'x',units[k]]])))
 }
 return out
}
