// This worker is deliberately restricted to two bundled, non-user fixtures.
import {sample} from './harmonize-engine.mjs?v=76132d6224b2e7'
import {miDefaults,impute,combine} from './imputation.mjs?v=76132d6224b2e7'
import {describe} from './table-one.mjs?v=76132d6224b2e7'
import {tableFiles} from './table-files.mjs?v=76132d6224b2e7'
import {zip,sha} from './labkit.mjs?v=76132d6224b2e7'

export async function runChecks(heart,ref,send=()=>{}){
const files=Object.create(null)
const save=(name,d)=>files['results/'+name]=d instanceof Uint8Array?d:JSON.stringify(d)
send('uci')
const {data:pub}=await sample('heart4',heart)
save('heart4.zip',heart)
save('sites.json',pub.flow)
const tables={}
function table(key,q){
 tables[key]=q
 for(const [name,data] of Object.entries(tableFiles(q)))if(/\.(xlsx|docx)$/.test(name))save(key+name.slice(-5),data)
}
table('uci',describe(pub,{tests:true}))
send('sim')
const {data:d}=await sample('multi3')
const params={...miDefaults(d),method:'forest',seed:202612,m:5,iterations:5,trees:12}
const mi=impute(d,params)
const fields=['study_id','center','age','weight','sbp','marker','arm','sex','iptw']
const part=rows=>rows.map(r=>Object.fromEntries(fields.map(k=>[k,r[k]])))
const mask=impute(d,{...params,mask:10})
let guarded=false;try{combine(d,mask,'sbp')}catch{guarded=true}
const masked=mask.summary.map(({key,masked,metric,score})=>({key,masked,metric,score}))
send('holdout')
const req={...params,holdout:'Lyon'}
const sampleA=impute(d,req)
const alt=structuredClone(d)
for(const a of alt.rows){if(a.center==='Lyon'){a.age+=9999;if(a.sbp!=null)a.sbp*=70}a.outcome=(String(a.outcome)==='0'?'1':'0')}
const sampleB=impute(alt,req)
let checks=0,drift=0
sampleA.sets.forEach((s,m)=>s.forEach((r,i)=>{
 if(r.center==='Lyon')return
 for(const key of params.targets)if(d.why[i][key]==='missing'){
   if(r[key]!==sampleB.sets[m][i][key])drift++
   checks++
 }
}))

table('simulation',describe(d,{tests:true}))
save('tables.json',tables)
const fit=combine(d,mi,'sbp','arm',['age','weight'])
save('simulation.json',{params,input:part(d.rows),sets:mi.sets.map(part),fit,masked,holdout:checks})

send('compare')
const sites=Object.fromEntries(pub.flow.map(s=>[s.site,s.kept]))
const [age_mean,age_sd]=tables.uci.rows[0].cells[1].replace(/[()]/g,'').split(/\s+/).map(Number)
const out={cleveland:sites.Cleveland,hungarian:sites.Budapest,switzerland:sites.Switzerland,va:sites['Long Beach VA'],total:pub.rows.length,age_mean,age_sd,welch:tables.simulation.diagnostics.find(s=>s.key==='age').p,n:fit.n}
for(const k of ['estimate','se','df','lo','hi'])out[k]=fit[k]
const audit=Object.entries(ref.expected).map(([key,reference])=>{
 const value=out[key],tol=key==='welch'?2e-7:['estimate','se','df','lo','hi'].includes(key)?5e-6:0
 return {key,value,reference,tol,ok:Number.isFinite(value)&&Math.abs(reference-value)<=tol}
})
const present=mi.sets.every(set=>set.every((r,i)=>Object.entries(d.rows[i]).every(([key,v])=>v==null||v===r[key])))
const protectedCount=d.rows.filter(r=>r.center==='Lyon').length
const locked=mi.sets.every(set=>set.filter(r=>r.center==='Lyon').every(r=>r.marker==null))
audit.push(...[['preserve',+present,1],['protected',locked?protectedCount:0,118],['mask',+guarded,1],['drift',drift,0],['pairs',checks,345]].map(([key,value,reference])=>({key,value,reference,tol:0,ok:reference===value})))
const receipt={created:new Date().toISOString(),version:ref.version,source:await sha(heart),audit,masked,params,members:pub.flow,fit,checks}
files['receipt.json']=JSON.stringify(receipt,null,2)
files['recompute.py']=ref.verify
files['replay.mjs']=ref.replay
files['README.txt']=ref.readme
files['requirements.txt']='numpy\nscipy\npython-docx\nopenpyxl\n'
files['SHA256.txt']=(await Promise.all(Object.entries(files).map(async([k,b])=>(await sha(b))+'  '+k))).join('\n')
return {receipt,pack:zip(files)}
}
if(typeof self!=='undefined'&&!globalThis.document)self.onmessage=async ({data})=>{
 try{const out=await runChecks(data.heart,data.ref,stage=>self.postMessage({stage}));self.postMessage(out,[out.pack.buffer])}
 catch(error){self.postMessage({message:String(error?.message||error)})}
}
