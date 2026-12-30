import {nav} from './cohort-data.mjs?v=7fa4ffbeb7ab75'
import {h,t,select,field,table,save,zip,styleSheet,listenWhileMounted,useButtons} from './labkit.mjs?v=7fa4ffbeb7ab75'
import {control as b,flag,stats,hint,artSection,artPackage,artButtons,optionsChanged,sources} from './analysis-plate.mjs?v=7fa4ffbeb7ab75'
import {weave,conversions,sourceTable,saveRecipe,loadRecipe,dataBundle} from './fabric-engine.mjs?v=7fa4ffbeb7ab75'
import {fabricPlate,refs} from './fabric-figure.mjs?v=7fa4ffbeb7ab75'
import {fabricDemo} from './fabric-demo.mjs?v=7fa4ffbeb7ab75'
import {makeCohort,setCohort,roles} from './clinical-core.mjs?v=7fa4ffbeb7ab75'
import {sendTo} from './handoffs.mjs?v=7fa4ffbeb7ab75'
import {pct} from './figure-reading.mjs?v=7fa4ffbeb7ab75'
const empty=t=>[['',t('未指定','Not specified')]]
const kinds=()=>[['ehr','EHR'],['lis',t('检验','Laboratory')],['edc','EDC'],['omics',t('组学','Omics')],['imaging',t('影像','Imaging')],['path',t('病理','Pathology')],['follow',t('随访','Follow-up')],['other',t('其他','Other')]]
const resolution=()=>[['unique',t('只接受唯一一行','Unique only')],['agree',t('重复值完全一致才合并','Require agreement')],['last',t('窗内最晚时间','Latest in window')],['first',t('窗内最早时间','Earliest in window')],['mean',t('窗内逐列取均值','Within-window means')]]
const units=()=>Object.entries(conversions).map(([k,[a,b]])=>[k,k==='same'?t('不换算','As recorded'):a+' → '+b])
const acts=()=>[['none',t('未分配','Unassigned')],...roles().filter(([k])=>!['ignore','id'].includes(k))]
const codes=()=>({no_anchor:t('未匹配','Key not found'),no_key:t('连接键缺失','Missing key'),unknown_time:t('时点无效','Invalid time'),before_window:t('早于窗口','Too early'),after_window:t('晚于窗口','Too late'),conflict:t('冲突','Conflict'),other_time:t('未选时间','Other time'),selected:t('已选','Selected'),concordant:t('重复一致','Concordant'),mean:t('均值聚合','Mean'),invalid_number:t('非数值或溢出','Invalid number'),invalid_mean:t('均值溢出','Invalid mean'),range_flag:t('超出预设范围','Outside limits')})
const kv=(k,v)=>'<div><span>'+h(k)+'</span><strong>'+h(v)+'</strong></div>'
function sourceForm(s,index){
 const c=s.config,K=s.headers.map(k=>[k,k]),usable=K.filter(([x])=>x!==c.key)
 const set=(k,title,ops)=>select('s_'+k,title,ops,c[k])
 const txt=(k,title,opt='')=>field('s_'+k,title,c[k],opt||'maxlength="180"')
 const temporal=c.mode!=='none'
 const input=type=>'type="'+type+'" '+(type==='number'?'step="any"':'maxlength="180"')
 return `<div class="lx-between"><h2>${index?t('附表','Secondary source'):t('主表','Anchor')} ${h(s.label)}　${h(c.name)}</h2><small>${s.rows.length} × ${K.length}　·　SHA-256　${s.sha256.slice(0,12)}</small></div>
 <div class="lx-grid fg-fields" style="--n:${index?4:3}">
   ${txt('name',t('图中来源名','Source label'),'maxlength="56"')}
   ${set('type',t('来源类型','Data source'),kinds())}
   ${set('key',t('精确连接键','Exact linkage key'),K)}
   ${index?set('policy',t('同键多行','Repeated keys'),resolution()):''}</div>
 <div class="lx-grid fg-fields" style="--n:${index&&temporal?4:1}">
   ${index?set('mode',t('时间基准','Time alignment'),[['none',t('未使用时间字段','No time filter')],['relative',t('已知相对天数','Relative days')],['absolute',t('与主表索引时间相减','Subtract anchor time')]]):''}
   ${!index||temporal?set('clock',index?t('附表时间列','Measurement time'):t('索引时间列，可选','Anchor time, optional'),[...empty(t),...usable]):''}
   ${index&&temporal?txt('start',t('最早天数，含端点','First day, inclusive'),input('number'))+txt('end',t('最晚天数，含端点','Last day, inclusive'),input('number')):''}</div>
 <small class="fg-hint">${index?temporal?t('时间以天为单位，空界限表示不限。可使用数字或 ISO 日期，精确到时分的时间须附时区。先筛时点，再处理同键记录。并列时值有冲突则留空。','Time is measured in days. Blank bounds are open. Use numeric days or ISO dates with an explicit timezone for timestamps. Resolve repeated keys after time filtering. Conflicting ties stay blank.'):t('未做时点核验。同键重复默认不链接。相关字段留空，冲突清单保留原始行号。','No time check. Duplicate keys are excluded by default. Conflicts retain source row numbers.'):t('主表必须一行对应一个研究单位。连接键保留前导零，不做模糊匹配。若同人多次就诊，先确认分析单位与分组验证方案。','One row per study unit. Exact string keys preserve leading zeros. Plan grouped validation for repeated visits.')}</small>
 <details class="fg-sub"><summary>${t('来源、许可与证据定位','Provenance, permission and evidence')}</summary>
 <div class="lx-grid fg-fields" style="--n:2">${txt('origin',t('来源或项目代码','Origin or project code'))}${txt('version',t('数据版本与日期','Version and date'))}${txt('rights',t('许可范围','Permitted use'))}${txt('reviewer',t('复核角色或代号','Reviewer role or code'))}</div>
 ${txt('reference',t('题录、原文位置、证据等级与冲突记录','Citation, locator, evidence level and conflicts'),'maxlength="560"')}</details>
 <details class="fg-sub"><summary>${t('预览前 5 行，仅限当前页面','Preview first 5 rows in this tab')}</summary>${table(s.headers,s.rows.slice(0,5).map(q=>s.headers.map(k=>q[k].slice(0,90))))}</details>`
}
function mappings(s){
 const c=s.config,active=c.fields.filter(f=>f.enabled)
 const options=acts()
 const small=(i,k,label,current,more='')=>field('m_'+i+'_'+k,label,current,more||'maxlength="165"')
 return `<div class="lx-between fg-map-title"><h3>${t('字段映射','Field mapping')}　${active.length} / ${s.headers.length}</h3><div class="lx-controls">${b('all',t('全选字段','Select fields'))}${b('off',t('取消选择','Clear selection'))}</div></div>
 <div class="fg-map">${c.fields.map((f,i)=>{
   const lock=f.from===c.key||f.from===c.clock
   const choose=(k,label,opt)=>select('m_'+i+'_'+k,label,opt,f[k])
   const input=(k,label,attr)=>small(i,k,label,f[k],attr)
   const gt='type="number" step="any"'
   const rule=conversions[f.rule]
   return `<div class="fg-cell ${f.enabled?'fg-on':''}"><div class="fg-row">
    ${flag('m_'+i+'_enabled',f.from,f.enabled,lock?'disabled':'')}
    ${lock?`<small>${f.from===c.key?t('连接键','Join key'):t('时间字段','Time field')}</small>`:!f.enabled?'':input('alias',t('标准字段名','Output field'),'maxlength="86"')+choose('role',t('分析角色','Role'),options)+choose('kind',t('类型','Type'),[['number',t('数值','Numeric')],['text',t('文本','Text')]])+choose('rule',t('单位换算','Conversion'),units())}
    </div>${f.enabled?`<details><summary>${t('定义与核查','Definition & checks')}${f.code?'　·　'+h(f.code):''}${f.rule!=='same'?'　·　× '+Number(rule[2].toPrecision(7))+' '+h(rule[1]):f.unit?'　·　'+h(f.unit):''}</summary>
      <div class="lx-grid" style="--n:4">${input('code',t('术语编码','Terminology code'))}${f.rule==='same'?input('unit',t('单位','Unit')):kv(t('换算后','Target unit'),rule[1])}${input('min',t('范围下限','Lower bound'),gt)}${input('max',t('范围上限','Upper bound'),gt)}</div>
      <div class="lx-grid" style="--n:2">${input('definition',t('含义与记录时间','Definition and timing'),'maxlength="480"')}${input('ref',t('文献或字典定位','Citation or dictionary locator'),'maxlength="480"')}</div>
     </details>`:''}</div>`
 }).join('')}</div>`
}
function qc(r,filter){
 const q=r.coverage,types=codes()
 const flags=r.decisions.filter(d=>!['selected','concordant','mean'].includes(d.decision)).map(d=>[d.source,d.row,d.anchor,d.dt,'—',d.decision])
 flags.push(...r.issues.slice(0,3000).map(([s,i,a,k,c])=>[s,i,a,'',k,c]))
 const opts=Object.entries(types).filter(([k])=>!['selected','mean','concordant'].includes(k))
 const show=flags.filter(k=>!filter||k[5]===filter).slice(0,100)
 const findings=[]
 if(q.unverified)findings.push(t(`${q.unverified} 个来源的基线或暴露字段没有逐行时点检查。`,`${q.unverified} source(s) with baseline or exposure fields lack row-wise time checks.`))
 if(q.conflicts)findings.push(t(`${q.conflicts} 个来源内键冲突未参与链接。`,`${q.conflicts} source–key conflicts excluded from linkage.`))
 if(q.invalid||q.flagged)findings.push(t(`${q.invalid} 个数值异常转为空，${q.flagged} 个越界单元格仅标记。范围检查在冲突处理前进行。`,`${q.invalid} invalid numeric cells set to missing. ${q.flagged} out-of-range cells flagged only. Bounds checked before conflict resolution.`))
 if(!r.count)findings.push(t('未获得可分析记录，请核查不同来源的连接键。','No linked output. Verify keys across sources.'))
 const metadata=[[t('字段数','Fields'),r.mapping.length],[t('填写了定义','Defined'),q.definitions],[t('记录了术语编码','Coded'),q.codes],[t('填写了来源依据','Evidence linked'),q.refs]]
 return `<div class="lx-between"><h2>${t('链接与质量核查','Linkage & quality review')}</h2><small>${t('结果指纹','Output SHA-256')}　${r.log.csv_sha256.slice(0,18)}</small></div>
 ${stats([[t('主表单位','Anchor units'),r.base],[t('结果单位','Output units'),r.count],[t('时间窗外','Outside window'),q.early+q.late],[t('时点无效','Invalid timestamps'),q.unknown]])}
 ${findings.length?hint(findings.join(' '),true):''}
 ${table([t('来源','Source'),t('输入行','Input'),t('未匹配','Unmatched'),t('早于窗口','Early'),t('晚于窗口','Late'),t('时点无效','Invalid time'),t('多行键','Multirow'),t('冲突键','Conflicts'),t('链接单位','Linked'),t('主表覆盖','Coverage')],r.summary.map(s=>[s.source+' · '+s.name,s.input,s.noKey+s.unlinked,s.early,s.late,s.timeInvalid,s.repeated,s.conflicts,s.matched,pct(s.matched/r.base)]))}
 <details class="fg-sub" id="fg-excluded" ${filter?'open':''}><summary>${t('核对排除与异常记录','Inspect flags and exclusions')}　${flags.length+(r.issues.length>3000?'⁺':'')}</summary>
 ${select('filter',t('显示原因','Reason'),[['',t('全部','All')],...opts],filter)}
 <small>${t('数据行从 1 起算，不含表头。页面最多列出 100 条，从前 3000 个转换标记中筛查。全部记录见核查包。','Data row numbers start at 1, excluding headers. Shows up to 100 rows including a filter on the first 3,000 field flags. Download the full audit for all records.')}</small>
 ${table([t('来源','Source'),t('原始行','Row'),t('主表行','Anchor row'),t('相对天数','Relative days'),t('字段','Field'),t('原因','Reason')],show.map(v=>[...v.slice(0,5),types[v[5]]]))}</details>
 <details class="fg-sub"><summary>${t('字段来源与字典完整性','Field provenance & dictionary coverage')}</summary>${stats(metadata)}
 ${table([t('源字段','Source'),t('结果字段','Output'),t('输入单位','Input unit'),t('系数','Factor'),t('输出单位','Output unit'),t('完成转换','Converted'),t('原始缺失','Source missing'),t('结果缺失','Output missing'),t('依据','Evidence')],r.mapping.map(f=>[f.source+'.'+f.from,f.alias,f.source_unit,Number(f.factor.toPrecision(9)),f.target_unit,f.changed,f.missingIn,f.missingOut,f.ref]))}</details>
 <details class="fg-sub"><summary>${t('查看输出前 10 行','Preview the first 10 linked rows')}</summary>${table(r.labels,r.rows.slice(1,11))}</details>`
}

export async function mount(main,ctx){
 styleSheet();styleSheet('clinical-art');styleSheet('cohort')
 const root=document.createElement('div')
 root.className='lx fg-lab';root.setAttribute('translate','no');main.replaceChildren(root)
 const $=s=>root.querySelector(s)
 let tables=[],options={join:'left'},index=0,mode='',result=null,figure=null,view={},filter='',ready=false,transfer=false,review=false,notice='',collapse=false,serial=0
 const selected=()=>tables[index]
 const src=()=>mode==='pub'?'UCI Cleveland':mode==='sim'?'ResearchLab':t('本页数据','Current study')
 const name=()=>'ResearchLab-linkage-'+result.log.csv_sha256.slice(0,10)
 const desc=()=>mode==='pub'?t('UCI Cleveland 公开数据拆为三表展示，303 条记录来自同一研究，未提供测量时点。','The UCI Cleveland dataset is split into three tables. All 303 records come from one study without measurement times.'):mode==='sim'?t('围术期模拟队列，840 个研究单位。示例加入重复记录、窗口外记录和未匹配行以验证流程。','Simulated perioperative cohort of 840 study units with deliberate duplicates, out-of-window records and an unmatched row.'):t('仅导入去标识的 UTF-8 CSV 或 TSV，每表最多 20 MB，连接键应预先编码。','Use coded keys and de-identified UTF-8 CSV or TSV files up to 20 MB each.')
 const invalidate=()=>{serial++;if(result){result=figure=null;filter='';review=false;const out=$('[data-output]');if(out)out.replaceChildren()}}
 function actions(){
   return `<div class="lx-controls fg-action">${b('run',t('核查并生成队列','Run checks & link'),true,tables.length<2?'disabled':'')}${b('config',t('保存映射','Save mapping'))}${b('restore',t('载入映射','Load mapping'))}
   ${flag('transfer',t('同列结构，允许数据更新','Allow data updates with identical schema'),transfer)}</div>`
 }
 function render(){
   const ok=tables.length>0,table=selected()
   root.innerHTML=`${nav('fabric')}<div class="lx-head"><div><div class="lx-kicker">RESEARCHLAB　 /　 DATA FABRIC</div><h1>${t('数据编织与血缘','Data fabric & lineage')}</h1><p>${t('从一张主表开始，把不同来源的测量按研究单位、时点和字段定义对齐。','Anchor the cohort, then align measurements by study key, time and field definition.')}</p></div>
    <div class="lx-controls"><a href="#prep">${t('单表整理','Data preparation')} →</a><a href="#clinic">${t('临床研究','Clinical studies')} →</a></div></div>
   <div class="lx-panel ch-work"><div class="lx-between"><div><h2>${t('数据预处理','Cohort preprocessing')}</h2><p>${t('将不同中心或国家的同类队列纵向追加，统一变量、单位与时点，检查缺失，完成多重插补和基线表。','Append cohorts across sites and countries. Harmonise definitions, units and time, then impute and report baseline characteristics.')}</p></div><div class="lx-controls"><a class="lx-button lx-primary" href="#harmonize">${t('多中心对齐与插补','Harmonise and impute')} →</a><a class="lx-button" href="#baseline">${t('基线特征表','Table 1')} →</a></div></div></div>
   <section class="lx-panel fg-intake">
    <div class="lx-between"><h2>01　${t('数据来源','Data sources')}</h2>
    <div class="lx-controls">${b('add',ok&&!mode?t('追加表格','Add source'):t('导入表格','Import sources'),true)}${b('public',t('公开示例 · UCI','UCI example'))}${b('simulate',t('四表模拟','Four-table demo'))}</div></div>
    <input type="file" accept=".csv,.tsv,.txt" id="fg-import" hidden multiple>
    <input type="file" accept=".json" id="fg-recipe" hidden>
    <p>${h(desc())}</p>
    ${ok?`<div class="fg-tabs">${tables.map((s,i)=>`<button type="button" data-act="select" data-i="${i}" aria-pressed="${i===index}"><b>${s.label}</b><span>${h(s.config.name)}<small>${s.rows.length} × ${s.headers.length}　·　${i?t('附表','Linked'):t('主表','Anchor')}</small></span></button>`).join('')}</div>
      <div class="lx-between">${select('join',t('输出范围','Join'),[['left',t('保留主表所有单位','Keep all anchor units')],['inner',t('只保留各表均有链接的单位','Only units linked in every source')]],options.join)}
      <div class="lx-controls">${mode?b('demoCSV',t('示例源表 ZIP','Example files ZIP')):''}${index>0&&!mode?b('remove',t('移除选中附表','Remove source')):''}${b('clear',t('清空本页','Clear workspace'))}</div></div>`:
      `<div class="fg-empty">${[t('指定主表与 1–4 张附表','Anchor and 1–4 linked tables'),t('设置时间窗与换算','Window & unit mapping'),t('检查链接质量','Review linkage'),t('临床分析与追溯','Analyse or export')].map((v,i)=>'<span><i>'+('0'+(i+1))+'</i>'+v+'</span>').join('')}</div>`}
   ${notice?hint(notice):''}</section>
   ${ok?`<section class="lx-panel"><details id="fg-mapping" ${!collapse?'open':''}><summary>02　${t('时点与字段映射','Time and field mapping')}　·　${table.label}</summary>
    ${sourceForm(table,index)}${mappings(table)}
    <p class="lx-note">${t('范围按换算后的单位检查，只标记越界值。非数值输入转为缺失并记录。均值策略仅对数值字段中的有效观测求均值。只在核实定义与单位后使用。','Bounds apply after conversion and flag values without clipping. Invalid numbers become missing and are recorded. Means use available numeric observations. Verify definitions and units first.')}</p></details>
   ${actions()}</section>`:''}
   <div data-output></div>
   <section class="lx-panel"><h3>${t('方法与范围','Methods and scope')}</h3>
   <p>${t('参考 RECORD、OHDSI 质量框架与 W3C PROV-O，提供精确连接、显式变换和来源记录。编码需人工核实。未接入院内信息系统，未执行完整 OMOP 转换。','Exact linkage, explicit transforms and provenance follow principles from RECORD, OHDSI and W3C PROV-O. Verify codes manually. This tool neither connects to hospital systems nor performs a full OMOP conversion.')}</p>
   ${sources([...refs,...(mode==='pub'?[['UCI · CC BY 4.0','https://doi.org/10.24432/C52P4X']]:[])])}</section>`
   if(result)renderResult()
 }
 function paint(){
   if(!result||!$('[data-fabric-figure]'))return
   figure=fabricPlate(result,view,mode==='sim',src())
   $('[data-fabric-figure]').innerHTML=artSection(figure,view)
 }
 function renderResult(){
   if(!result)return
   const disabled=!review||!result.count?'disabled':''
   $('[data-output]').innerHTML=`<section class="lx-panel" data-qa>${qc(result,filter)}</section><div data-fabric-figure></div>
    <section class="lx-panel"><h2>${t('复核与使用','Review & handoff')}</h2>
     <p>${t('核查包包含映射、源表与结果指纹、行号去向、字段异常、PROV-O 来源记录和图版。默认不放入数据表。来源备注与行号仍须妥善保存。','The audit package includes mappings, checksums, row dispositions, field flags, PROV-O lineage and figures. Tables are excluded by default. Keep row references and provenance notes private.')}</p>
     <div class="lx-controls">${b('audit',t('下载核查包','Audit ZIP'),true)}${b('jsonld','PROV-O ↓')}</div>
     <div class="fg-review">${flag('review',t('我已核对去标识、研究单位、时间窗、字段定义与冲突处理。','I checked de-identification, units of analysis, timing, field definitions and unresolved conflicts.'),review)}</div>
     <div class="lx-controls" data-handoff>${b('prepData',t('预处理与插补','Preprocessing')+' →',false,disabled)}${b('describe',t('基线表','Table 1')+' →',false,disabled)}${b('cohort',t('送入临床研究','Use in clinical studies')+' →',true,disabled)}${b('stats',t('常规统计','Statistics')+' →',false,disabled)}${b('csv',t('导出结果 CSV','Linked CSV'),false,disabled)}${b('bundle',t('含结果表的完整包','Audit + data ZIP'),false,disabled)}</div></section>`
   paint()
 }
 async function run(){
   const id=++serial
   const r=await weave(tables,options)
   if(!root.isConnected||id!==serial)return
   result=r;review=false;collapse=true;filter='';notice=''
   render()
   globalThis.LabAudit?.record?.('fabric/run',{},{rows:r.count,n:r.base,columns:r.mapping.length,warnings:r.issues.length+r.coverage.conflicts,method:r.log.join})
   $('[data-qa]').scrollIntoView({block:'start',behavior:'instant'})
 }
 async function demo(sim){
   const id=++serial, data=await fabricDemo(sim)
   if(!root.isConnected||id!==serial)return
   invalidate();tables=data;options={join:'left'};index=0;mode=sim?'sim':'pub';transfer=false;notice='';render();await run()
 }
 async function authData(){
   if(!review||!result?.count)throw Error(t('先复核输出队列。','Review the cohort first.'))
   return result
 }
 const readyName=()=>mode==='sim'?'教学模拟编织队列.csv':'ResearchLab-cohort.csv'
 async function toClinical(){
   const r=await authData()
   const c=await makeCohort(r.str,readyName(),'file')
   if(!root.isConnected||r!==result)return
   c.ack=false;c.lineage=r.log
   if(mode==='sim')c.source='peri'
   c.fields[0].role='id'
   for(const [i,f] of r.mapping.entries())c.fields[i+1].role=f.role==='none'?'ignore':f.role
   setCohort(c)
   sendTo('clinic',{fabric:true})
 }
 async function toStats(){
   const r=await authData()
   ctx.analyze('stats',new File([r.str],readyName(),{type:'text/csv'}),'',r.log)
 }
 const packaged=include=>{
   if(include&&(!review||!result?.count))return
   const files=dataBundle(result,include)
   const explanation=t('数据行号从 1 开始，不含表头。输出留空包括未链接、源值缺失与数值解析失败。根据源表顺序和校验值载入映射后可复算。','Row numbers start at 1, excluding headers. Missing cells may reflect linkage failure, missing values or invalid numbers. Restore the ordered source files and mapping to reproduce the linkage.')
   files['README.txt']=[desc(),explanation,...Object.entries(codes()).map(([k,v])=>k+'  '+v),...refs.map(([a,b])=>a+'  '+b)].join('\n')
   save(name()+(include?'-data':'-audit')+'.zip',zip({...files,...artPackage(figure)}),'application/zip')
 }
 const updateReview=()=>root.querySelectorAll('[data-handoff] button').forEach(b=>b.disabled=!review||!result?.count)
 async function upload(input){
   const files=Array.from(input.files)
   if(!files.length)return
   if(input.id==='fg-recipe'){
    if(files[0].size>3e6)throw Error(t('请选择 3 MB 以内的映射 JSON。','Mapping files are limited to 3 MB.'))
    const a=await loadRecipe(await files[0].text(),tables,!transfer)
    invalidate();tables=a.tables;options=a.options;index=0;collapse=false;notice=transfer?t('规则已迁移。已清空版本、许可和复核人。请重新核对字段与证据。','Rules transferred. Re-enter versions, rights and reviewer, then verify definitions and sources.'):t('源文件与保存的指纹相同，请复算核查。','Source checksums matched. Rerun the linkage.');render();return
   }
   const items=mode?[]:tables.slice()
   if(files.length+items.length>5)throw Error(t('最多五张表。','Limit of five sources.'))
   for(const file of files){
     if(file.size>20e6||!/\.(csv|tsv|txt)$/i.test(file.name))throw Error(t('请上传 20 MB 内的 CSV 或 TSV。','Select a CSV or TSV up to 20 MB.'))
     const txt=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
     items.push(await sourceTable(txt,items.length))
   }
   invalidate();tables=items;index=items.length-files.length;mode='';collapse=false;notice=t('已按文件选择顺序加载。请确认 A 为主表，其他表的连接键和角色需逐一核对。','Loaded in selection order. Confirm A is the anchor and review keys and roles for every source.');render()
 }
 const getTarget=el=>{
    const m=/^m_(\d+)_(\w+)$/.exec(el.name)
    if(m)return [selected().config.fields[+m[1]],m[2]]
    if(el.name.startsWith('s_'))return [selected().config,el.name.slice(2)]
    return []
 }
 root.oninput=e=>{
    const el=e.target
    if(el.tagName!=='INPUT'||!['text','number'].includes(el.type))return
    const [obj,k]=getTarget(el)
    if(obj&&Object.hasOwn(obj,k)){obj[k]=el.value;invalidate()}
 }
 root.onchange=async e=>{
  try{
    const el=e.target,k=el.name
    if(el.type==='file'){try{await upload(el)}finally{el.value=''}return}
    if(optionsChanged(el,view)){paint();return}
    if(k==='review'){review=el.checked;updateReview();return}
    if(k==='transfer'){transfer=el.checked;return}
    if(k==='join'){options.join=el.value;invalidate();return}
    if(k==='filter'){filter=el.value;$('[data-qa]').innerHTML=qc(result,filter);$('#fg-excluded').open=true;return}
    const [o,key]=getTarget(el)
    if(!o||!Object.hasOwn(o,key))return
    o[key]=el.type==='checkbox'?el.checked:el.value;invalidate()
    const c=selected().config
    if(key==='key'&&c.clock===c.key)c.clock=''
    if(key==='mode'&&c.mode==='none'){c.clock='';c.start='';c.end='';if(['last','first'].includes(c.policy))c.policy='unique'}
    for(const f of c.fields)if([c.key,c.clock].includes(f.from))f.enabled=false
    if(['key','mode','clock','enabled','rule'].includes(key)){collapse=false;render()}
  }catch(e){ctx.warn(e.message)}
 }
 function toggle(all){const c=selected().config;c.fields.forEach(f=>f.enabled=all&&![c.key,c.clock].includes(f.from));invalidate();collapse=false;render()}
 useButtons(root,ctx,{
  ...artButtons(ctx,()=>figure,name,src),
  simulate:()=>demo(true),public:()=>demo(false),add:()=>$('#fg-import').click(),restore:()=>$('#fg-recipe').click(),
  select:el=>{index=+el.dataset.i;collapse=false;render();$('#fg-mapping').scrollIntoView({block:'nearest'})},
  remove:()=>{if(index<=0||mode)return;invalidate();tables.splice(index,1);tables.forEach((s,i)=>s.label=String.fromCharCode(i+65));index=0;notice='';collapse=false;render()},
  clear:()=>{invalidate();tables=[];options={join:'left'};index=0;mode='';transfer=false;collapse=false;notice='';render()},
  all:()=>toggle(true),off:()=>toggle(false),
  run:()=>ctx.work(t('对齐时间、核查字段与记录来源','Checking fields, timing and provenance'),run),
  config:async()=>save('ResearchLab-mapping.json',await saveRecipe(tables,options),'application/json'),
  demoCSV:()=>save('ResearchLab-linkage-sources.zip',zip(Object.fromEntries([...tables.map(s=>[s.label+'.csv',s.demoCSV]),['SOURCES.txt',desc()+'\n'+tables[0].config.origin+'\n'+tables[0].config.rights]])),'application/zip'),
  audit:()=>packaged(false),bundle:()=>packaged(true),jsonld:()=>save(name()+'.jsonld',JSON.stringify(result.graph,null,2),'application/ld+json'),
  prepData:async()=>sendTo('harmonize',{text:(await authData()).str,name:readyName(),roles:Object.fromEntries(result.mapping.map(x=>[x.alias,x.role])),linked:true}),
  describe:async()=>sendTo('baseline',{text:(await authData()).str,name:readyName(),roles:Object.fromEntries(result.mapping.map(x=>[x.alias,x.role]))}),
  csv:async()=>save(readyName(),(await authData()).str,'text/csv;charset=utf-8'),stats:toStats,cohort:toClinical
 })
 listenWhileMounted(root,render);listenWhileMounted(root,paint,'lab-palette')
 render()
}
