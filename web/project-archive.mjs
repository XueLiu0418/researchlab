import {t,sha,csv,zip,utf8,h} from './labkit.mjs?v=e268544052fa96'
import {strFromU8,unzipSync} from './vendor/research.mjs'
import {editableDoc} from './table-files.mjs?v=e268544052fa96'
import {verified,latest,chooseFlow,current,draftItems,projectInfo,ready,now,requireOk,build,id,event,text,newProject,summaryRun} from './project-core.mjs?v=e268544052fa96'
const json=x=>JSON.stringify(x,null,2)
const shaRE=/^[a-f0-9]{64}$/
const records=(rows,cols)=>csv([cols,...rows.map(row=>cols.map(k=>row[k]??''))])
export const asFile=(asset,bytes)=>new File([bytes],asset.name,{type:asset.mime})
export const archivePath=a=>'attachments/'+a.id+'.bin'
export const getAssetFile=(s,files,k)=>{const a=s.assets.find(v=>v.id===k);return a&&files.has(k)?asFile(a,files.get(k)):null}
export const tableFile=name=>/\.(csv|tsv|txt|xlsx)$/i.test(name)
export const figureFile=name=>/\.(svg|jpeg|jpg|png)$/i.test(name)
export async function attach(s,files,file,role,opts={}){
 requireOk(file&&file.size&&file.size<=48000000,'每件附件须大于 0 且不超过 48 MB。','Select a non-empty file up to 48 MB.')
 const bin=new Uint8Array(await file.arrayBuffer()),digest=await sha(bin)
 let asset=s.assets.find(q=>q.sha===digest&&q.role===role)
 const known=!!asset
 if(!asset){
    asset={id:id(s,role==='figure'?'F':'D'),name:text(file.name||'data.bin',230).replace(/[\\/]/g,'_'),role,label:text(opts.label||file.name,250),mime:text(file.type,115),sha:digest,size:bin.length,at:now(),caption:text(opts.caption),source:text(opts.source),run:opts.run||''}
    s.assets.push(asset)
 }
 files.set(asset.id,bin)
 event(s,known?'file:reattach':'file:add',asset.id+' · '+digest)
 return asset
}
export function citations(s){
 return s.sources.filter(verified).map(v=>[
   'TY  - '+({article:'JOUR',data:'DATA',review:'JOUR',guide:'RPRT'}[v.kind]||'GEN'),
   'ID  - '+v.id,'TI  - '+v.title,
   (/^10\.\d{4,9}\//.test(v.identifier)?'DO':/^https?:\/\//i.test(v.identifier)?'UR':'N1')+'  - '+v.identifier,
   'N1  - '+[v.version,v.locator,v.grade,v.summary].filter(Boolean).join(' / '),'ER  - '
 ].map(x=>x.replace(/[\r\n]/g,' ')).join('\r\n')).join('\r\n\r\n')
}
export function protocolText(s,en){
 const tr=(zh,us)=>en?us:zh,f=s.form
 const route=chooseFlow(f)
 const labels={population:tr('研究对象','Population'),exposure:tr('暴露或分组','Exposure or group'),comparator:tr('对照','Comparator'),outcome:tr('结局','Outcome'),horizon:tr('时间窗','Window'),estimand:tr('目标量','Estimand'),eligibility:tr('纳排标准','Eligibility'),ethics:tr('授权与伦理','Ethics and permissions'),protocol:tr('方案版本','Protocol'),split:tr('划分','Partition'),methods:tr('预设方法','Methods'),sensitivity:tr('敏感性分析','Sensitivity analysis'),source:tr('数据来源','Data source'),version:tr('版本','Version'),quality:tr('质量复核','Quality review'),conflict:tr('分歧记录','Conflicting evidence'),limitations:tr('边界','Limitations')}
 return [f.title||tr('未命名研究','Untitled project'),f.question,route.name+' · '+f.mode,...Object.entries(labels).filter(([k])=>f[k]).map(([k,v])=>v+'　'+f[k])].filter(Boolean).join('\n\n')
}
export function manuscript(s,en){
 requireOk(ready(s,en),'请先冻结当前版本并完成逐句核对。','Freeze the current version and resolve sentence checks first.')
 const v=latest(s)
 const tr=(cn,us)=>en?us:cn
 const q=projectInfo(s,en)
 const lines=draftItems(s,en),selected=new Set(lines.map(d=>d.row.figure))
 return [[q.title,1],[tr('研究草稿，待作者复核','Draft for author review'),0],
 [tr('研究问题','Research question'),2],[q.question,0],[q.background,0],
 [tr('方法','Methods'),2],[q.methods,0],[s.form.quality,0],
 [tr('结果','Results'),2],...lines.map(d=>[d.content,0]),
 ...(selected.size&&s.assets.some(x=>selected.has(x.id))?[[tr('图注','Figure legends'),2],...s.assets.filter(x=>selected.has(x.id)).map(x=>[(en?'Fig. ':'图 ')+x.id+'　'+x.caption,0])]:[]),
 [tr('局限性','Limitations'),2],[q.limits,0],
 ...(q.sources?[[tr('已复核来源','Reviewed sources'),2],[q.sources,0]]:[]),
 [tr('核对记录','Review trail'),2],['v'+v.version+' · '+v.at+' · '+v.reviewer+' · SHA-256 '+v.digest,0],
 ...lines.map(x=>[x.row.id+' → '+x.row.run+' · '+s.runs.find(z=>z.id===x.row.run).source+(x.manual?' / '+x.signed+' · '+x.review:''),0])
 ].filter(x=>x[0])
}
export const manuscriptText=(s,en)=>manuscript(s,en).map(r=>r[0]).join('\n\n')
export function manuscriptFile(s,en){
 const elements=manuscript(s,en).flatMap(([value,level])=>value.split('\n').map(line=>{
   const size=level===1?36:level===2?26:21
   return `<w:p><w:pPr>${level?'<w:keepNext/>':''}<w:spacing w:before="${level?160:32}" w:after="85" w:line="335" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Microsoft YaHei"/>${level?'<w:b/>':''}<w:color w:val="${level?'22386C':'192742'}"/><w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${h(line.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,''))}</w:t></w:r></w:p>`
 }))
 return editableDoc(elements.join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1361" w:bottom="1361" w:left="1417" w:right="1417" w:header="640" w:footer="640"/></w:sectPr>')
}
export function lineage(s){
 const entities=[],activity=[],asURI=x=>'urn:rl:'+s.id+':'+x
 const lnk=id=>({'@id':asURI(id)})
 for(let x of [...s.assets,...s.sources])entities.push({...lnk(x.id),'@type':'prov:Entity','rdfs:label':x.label||x.title,'rl:hash':x.sha,'rl:locator':x.locator,'rl:identifier':x.identifier})
 for(let r of s.runs){
    activity.push({...lnk(r.id),'@type':'prov:Activity','rdfs:label':r.title,'prov:used':r.ref?lnk(r.ref):undefined,'rl:method':r.methods,'rl:version':r.build,'rl:source':r.source,'rl:recorded':r.at})
 }
 for(let y of s.effects){
   entities.push({...lnk(y.id),'@type':'prov:Entity','rdfs:label':y.metric,'prov:wasGeneratedBy':y.run?lnk(y.run):undefined,'rl:cites':y.evidence?lnk(y.evidence):undefined,'rl:figure':y.figure?lnk(y.figure):undefined,'rl:estimate':y.estimate})
 }
 for(let v of s.snapshots)entities.push({...lnk(v.digest),'@type':'prov:Entity','rdfs:label':'Version '+v.version,'prov:wasRevisionOf':v.previous?lnk(v.previous):undefined,'rl:sha256':v.digest,'rl:reviewed':v.at})
 return {'@context':{prov:'http://www.w3.org/ns/prov#',rdfs:'http://www.w3.org/2000/01/rdf-schema#',rl:'urn:rl:terms:'},'@graph':[...entities,...activity]}
}
const crate=(s,members,stamp)=>({
 '@context':'https://w3id.org/ro/crate/1.1/context',
 '@graph':[
 {'@id':'ro-crate-metadata.json','@type':'CreativeWork',conformsTo:{'@id':'https://w3id.org/ro/crate/1.1'},about:{'@id':'./'}},
 {'@id':'./','@type':'Dataset',name:s.form.title||'ResearchLab '+s.id,description:s.form.question||'Working project',datePublished:stamp.slice(0,10),license:{'@id':'#access'},hasPart:members.map(k=>({'@id':k}))},
 {'@id':'#access','@type':'CreativeWork',name:'Access and reuse',description:s.form.license||'No redistribution rights are implied by this export.'},
 ...members.map(k=>({'@type':'File','@id':k,name:k}))
 ]})
const guide=(s,withFiles)=>[
 'ResearchLab   /   '+s.id, s.form.title, '',
 'Open the ZIP in ResearchLab → Research projects → Open ZIP. The *.bin entries are original bytes, named by ID. See assets.csv for the name, type and SHA-256. The app never executes an attachment.',
 '本包可从研究项目页打开。附件按编号保存为 .bin，原名、大小和校验值在 assets.csv。含附件时请按授权范围保存和共享。',
 withFiles?'Includes available files selected at export.':'Metadata only. Select the original file again to reattach by checksum.',
 'project.json stores the working state and review history. snapshots/ holds each version exactly as hashed. manifest.json covers all entries except itself. Run python verify.py from the extracted directory using Python 3.10+.',
 'The data source, permissions and scientific claims require review. A matching digest checks content consistency only. Unverified literature is excluded from manuscript drafts.',
 'Numerical direction is relative to a specified null value. It does not imply significance or causality. Figures, original citations and free text require human verification.',
 'Sources and methods',
 'https://www.w3.org/TR/prov-dm/','https://www.researchobject.org/ro-crate/specification/1.1/root-data-entity.html','https://www.itl.nist.gov/div898/handbook/eda/section3/eda353.htm'
].join('\n')
export const verifier=`"""Offline integrity check. Run inside the extracted ResearchLab project directory."""
from pathlib import Path
import hashlib, json
base = Path(__file__).resolve().parent
read = lambda path: json.loads(path.read_text(encoding="utf-8"))
m = read(base/"manifest.json")
for name, rule in m["files"].items():
    path = (base/name).resolve()
    if base not in path.parents or not path.is_file():
        raise ValueError("Missing or invalid path " + name)
    raw = path.read_bytes()
    if len(raw) != rule["bytes"] or hashlib.sha256(raw).hexdigest() != rule["sha256"]:
        raise ValueError("Mismatch " + name)
last = ""
for i, item in enumerate(read(base/"project.json")["snapshots"], 1):
    raw = (base/"snapshots"/(str(i)+".json")).read_bytes()
    if item["previous"] != last or hashlib.sha256(raw).hexdigest() != item["digest"] or json.loads(raw) != {k:v for k,v in item.items() if k!="digest"}:
        raise ValueError("Unexpected revision " + str(i))
    last = item["digest"]
print("Verified",len(m["files"]),"files,",len(read(base/"project.json")["snapshots"]),"revisions")
`
export function effectTable(s){
 return records(s.effects,['id','run','metric','kind','n','estimate','unit','level','lo','hi','pLabel','p','figure','evidence'])
}


export async function packageProject(s,files,en,include=false,extra=null){
 const stamp=now(),written=include?s.assets.filter(a=>files.has(a.id)):[]
 const state=structuredClone(s)
 event(state,'archive:save',current(s)?latest(s).digest:'working-copy')
 const rows=written.map(a=>a.id)
 const outputs={
 'project.json':json(state),'protocol.txt':protocolText(s,en),'audit.jsonl':state.log.map(a=>JSON.stringify(a)).join('\n'),
 'results.csv':effectTable(s),'runs.json':json(s.runs),'evidence_map.json':json(s.sources),'verified.ris':citations(s),
 'assets.csv':records(s.assets.map(a=>({...a,path:rows.includes(a.id)?archivePath(a):''})),['id','role','name','label','sha','size','path','run','caption','source','at']),
 'provenance.jsonld':json(lineage(s)),'README.txt':guide(s,include),'verify.py':verifier
 }
 if(s.qc)outputs['dictionary.csv']=records(s.qc.fields,['key','type','role','unit','code','time','n','unique','missing','extreme','risk'])
 if(current(s)){
   outputs['sentences.json']=json(draftItems(s,en))
   if(ready(s,en)){
     outputs['draft.docx']=manuscriptFile(s,en)
     outputs['draft.txt']=manuscriptText(s,en)
   }
 }
 for(let v of s.snapshots){const {digest,...rec}=v;outputs['snapshots/'+rec.version+'.json']=JSON.stringify(rec)}
 for(let q of written){
   const bin=files.get(q.id)
   requireOk(bin?.length===q.size&&await sha(bin)===q.sha,'附件发生变化。','An attachment has changed.')
   outputs[archivePath(q)]=bin
 }
 if(extra)Object.assign(outputs,extra)
 outputs['ro-crate-metadata.json']=json(crate(s,Object.keys(outputs),stamp))
 const manifest={format:'ResearchLab/1',date:stamp,project:s.id,version:build(),latest:latest(s)?.digest||'',frozen:current(s),attachments:rows,files:{}}
 let total=0
 for(const [k,v] of Object.entries(outputs)){
   const b=v instanceof Uint8Array?v:utf8(v)
   total+=b.length
   requireOk(total<118e6&&Object.keys(outputs).length<960&&!(k==='project.json'&&b.length>15e6),'项目包过大，请减少附件或拆分项目。','Project too large. Remove attachments or split projects.')
   manifest.files[k]={bytes:b.length,sha256:await sha(b)}
 }
 const bytes=zip({...outputs,'manifest.json':json(manifest)})
 event(s,'archive:save',current(s)?latest(s).digest:'working-copy')
 return bytes
}
const need=v=>requireOk(v,'项目结构或校验不符，原项目未改动。','Project structure or checksum mismatch. The current project is unchanged.')
function inspectState(s){
 need(s?.type==='ResearchLab-Project'&&s.version===1&&/^[a-f0-9]{8}$/.test(s.id)&&Number.isSafeInteger(s.seq)&&s.seq>=0&&s.seq<=1e8&&Number.isInteger(s.stage)&&s.stage>=0&&s.stage<=7)
 const checks='assets sources runs log effects snapshots'.split(' ')
 for(const k of checks)need(Array.isArray(s[k])&&s[k].length<=(k==='log'?15000:800)&&s[k].every(v=>v&&typeof v==='object'&&!Array.isArray(v)))
 for(let name of Object.keys(newProject().form))need(typeof s.form?.[name]==='string')
 need(s.drafts&&s.choice&&typeof s.choice.confirm==='boolean'&&typeof s.feedback==='string')
 for(let [k,x] of Object.entries(s.drafts))need(/^[a-f0-9]{64}-(en|zh)-R[0-9]+$/.test(k)&&typeof x.content==='string')
 const used=new Set(),kind={assets:/^[FD]\d+$/,sources:/^E\d+$/,runs:/^A\d+$/,effects:/^R\d+$/}
 for(let [k,re] of Object.entries(kind))for(let v of s[k]){
   need(re.test(v.id)&&!used.has(v.id)&&+v.id.slice(1)<=s.seq)
   used.add(v.id)
 }
 for(let a of s.assets)need(shaRE.test(a.sha)&&Number.isSafeInteger(a.size)&&a.size<=48e6&&a.size>0&&typeof a.name==='string'&&a.name.length<=230&&!/[\\/\0]/.test(a.name)&&typeof a.caption==='string'&&typeof a.mime==='string')
 for(let r of s.sources)need(['title','locator','identifier','grade','summary','topic'].every(k=>typeof r[k]==='string'))
 for(let r of s.runs){
  need(typeof r.title==='string'&&typeof r.methods==='string'&&typeof r.at==='string'&&(!r.metrics||Array.isArray(r.metrics)))
  if(r.origin==='Welch'){
    const q=r.result
    need(r.parameters&&q&&[q.lo,q.hi,q.estimate,q.used,q.df,q.p,q.rows,q.A?.n,q.A?.mean,q.A?.sd,q.B?.n,q.B?.mean,q.B?.sd,q.drops?.otherGroup,q.drops?.missingGroup,q.drops?.missingMeasure].every(Number.isFinite)&&[90,95,99].includes(q.level))
  }
 }
 for(let q of s.effects)need('metric kind n estimate level lo hi p unit figure evidence'.split(' ').every(k=>typeof q[k]==='string'))
 if(s.qc)need(s.assets.some(v=>v.id===s.qc.ref)&&Number.isSafeInteger(s.qc.n)&&s.qc.n>0&&Array.isArray(s.qc.fields)&&s.qc.fields.length<=600&&s.qc.fields.every(f=>typeof f.key==='string'))
 return s
}
export function safeProjectZip(file){
 const names=new Set()
 let n=0
 const bin=unzipSync(file,{filter:entry=>{
   const p=entry.name
   need(!names.has(p)&&p.length>0&&p.length<=218&&/^[\w./-]+$/.test(p)&&!p.startsWith('/')&&!p.split('/').some(a=>!a||a==='.'||a==='..')&&Number.isSafeInteger(entry.originalSize)&&entry.originalSize>=0)
   n+=entry.originalSize
   need(n<=120e6&&names.size<1000)
   names.add(p)
   return true
 }})
 need(Object.keys(bin).length===names.size)
 return bin
}
export async function restoreProject(file){
 requireOk(file.size<=120e6&&file.size>0,'项目文件无效或过大。','Invalid or oversized project file.')
 const bin=safeProjectZip(new Uint8Array(await file.arrayBuffer()))
 const obj=k=>JSON.parse(strFromU8(bin[k]),(key,v)=>{need(!['__proto__','constructor','prototype'].includes(key));return v})
 need(bin['manifest.json']?.length<1e6&&bin['project.json']?.length<=15e6)
 const m=obj('manifest.json')
 need(m.format==='ResearchLab/1'&&Array.isArray(m.attachments)&&Object.keys(m.files).length===Object.keys(bin).length-1)
 for(const [k,v] of Object.entries(bin)){
   if(k==='manifest.json')continue
   need(Object.hasOwn(m.files,k)&&m.files[k].bytes===v.length&&m.files[k].sha256===await sha(v))
 }
 const s=inspectState(obj('project.json'))
 need(s.id===m.project&&current(s)===m.frozen)
 const files=new Map()
 for(let k of m.attachments){
   const a=s.assets.find(v=>v.id===k)
   need(a&&!files.has(k))
   const b=bin[archivePath(a)]
   need(b?.length===a.size&&await sha(b)===a.sha)
   files.set(k,b)
 }
 let previous=''
 for(const [i,{digest,...rec}] of s.snapshots.entries()){
   const body=JSON.stringify(rec)
   inspectState({...newProject(),...rec.data,seq:s.seq})
   need(typeof rec.at==='string'&&rec.version===i+1&&rec.previous===previous&&shaRE.test(digest)&&digest===await sha(body)&&strFromU8(bin['snapshots/'+(i+1)+'.json'])===body)
   previous=digest
 }
 need(previous===m.latest)
 event(s,'archive:open',m.date)
 return {s,files}
}
