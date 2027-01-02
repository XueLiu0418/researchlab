import {t,h,select,field,save,zip,listenWhileMounted,useButtons} from './labkit.mjs?v=e0e05098b7eaa4'
import {control as b,flag,artSection,artButtons,artPackage,optionsChanged,sources} from './analysis-plate.mjs?v=e0e05098b7eaa4'
import {shell,warning,metrics,grid,gridOf,intake,picker,tick,section,input,no} from './cohort-ui.mjs?v=e0e05098b7eaa4'
import {ok,tabFile,asData,fromText,sorted,absent,sourceCredit,displayField,toCSV} from './cohort-data.mjs?v=e0e05098b7eaa4'
import {activeCohort} from './clinical-core.mjs?v=e0e05098b7eaa4'
import {cleanCSV} from './fabric-engine.mjs?v=e0e05098b7eaa4'
import {sample} from './harmonize-engine.mjs?v=e0e05098b7eaa4'
import {receive,sendTo} from './handoffs.mjs?v=e0e05098b7eaa4'
import {balancePlate,baselineRefs} from './cohort-fig.mjs?v=e0e05098b7eaa4'
import {defaults,describe} from './table-one.mjs?v=e0e05098b7eaa4'
import {tableWord,workbookFile,allSheets,tableFiles,matrix} from './table-files.mjs?v=e0e05098b7eaa4'
let previous=null
const blank=()=>t('无','None')
function form(d,o){
 const choices=o.fields.map(f=>[f.key,f.key]),avail=o.fields.filter(f=>f.role!=='id'&&f.key!==o.id&&f.unique>1&&f.unique<=16).map(f=>[f.key,f.key])
 const numeric=o.fields.filter(f=>f.kind==='number'||f.role==='weight').map(f=>[f.key,f.key])
 const levels=o.filter?sorted(d.rows.map(a=>a[o.filter]).filter(v=>!absent(v)).map(String)).map(k=>[k,k]):[]
 const idField=o.fields.find(f=>f.role==='id'&&f.observed!=null&&f.unique!=null&&(f.unique!==d.rows.length||f.observed!==d.rows.length))
 const grouped=!!o.group,allowTest=grouped&&o.design==='cohort'&&!o.weight&&o.mode!=='mi'
 return `<section class="lx-panel">
 <div class="lx-between">${section('02',t('表格设置','Table settings'))}<div class="lx-controls">${b('recipe',t('保存表格设置','Save settings'))}${b('restore',t('载入设置','Load settings'))}${b('reset',t('重置','Reset'))}</div></div>
 <div class="ch-grid">
 ${select('design',t('研究设计','Study design'),[['cohort',t('观察性队列','Observational cohort')],['rct',t('随机对照试验','Randomised trial')],['matched',t('已匹配队列','Already matched cohort')],['split',t('开发与验证','Development and validation')]],o.design)}
 ${select('id',t('唯一编号','Unique ID'),[['',t('按行描述','Count records')],...choices],o.id)}
 ${select('group',t('分组字段','Stratify by'),[['',t('仅总体','Overall only')],...avail],o.group)}
 ${select('weight',t('权重列','Weights'),[['',t('不加权','Unweighted')],...numeric.filter(([k])=>k!==o.id&&k!==o.group)],o.weight,no(o.design==='rct'))}
 ${select('mode',t('数据版本','Data version'),[['observed',t('原始观测','Observed')],...d.mi?[['mi',t('多重插补描述','MI summaries')]]:[]],o.mode,no(!d.mi))}
 </div>
 ${idField&&!o.id?`<p class="rs-record-note" role="status"><strong>${t('当前按记录统计','Counting records')}</strong>　${h(idField.key)}　${t('不同编号','Distinct IDs')} ${idField.unique} · ${t('重复的额外记录','Extra records')} ${idField.observed-idField.unique} · ${t('编号缺失','Missing IDs')} ${d.rows.length-idField.observed}<br>${t('未删除记录。若要报告人数，请先按研究方案选定每人的基线记录，再选择唯一编号。','All rows are retained. To report people, select one baseline record per participant as specified in your protocol and choose a unique ID.')}</p>`:''}
 <div class="ch-line">${flag('overall',t('显示总体列','Show overall'),!grouped||o.overall,no(!grouped))}${flag('missingAll',t('同时显示零缺失行','Show zero missing'),o.missing==='always')}${flag('smd',t('标准化差异与平衡图','SMD and balance plot'),grouped&&o.design!=='rct'&&o.smd,no(!grouped||o.design==='rct'))}${flag('tests',t('探索性 P 值','Exploratory P values'),allowTest&&o.tests,no(!allowTest))}</div>
 <p class="ch-note">${o.design==='rct'?t('随机试验按分配组列示，不对基线做显著性检验。','Show allocated groups without baseline significance tests.'):o.design==='matched'?t('请导入完成匹配后的样本。这里只评估平衡，不生成配对。','Import matched records to check balance. Matching is performed separately.'):t('按原始观测生成主表。加权、多重插补、匹配与验证队列的基线表不做独立样本检验。','Use observed data for the main table. Independent-sample tests are disabled for weighted, imputed, matched and validation tables.')}</p>
 <details id="bt-format"><summary>${t('标题、亚组、分母与小单元格隐藏','Title, subgroup, denominator and small cells')}</summary>
 ${field('title',t('表题','Table title'),o.title,'maxlength="180"')}
 <div class="ch-grid">
 ${select('filter',t('限制亚组','Restrict to subgroup'),[['',t('全部记录','All records')],...avail.filter(([k])=>k!==o.group)],o.filter)}
 ${o.filter?select('level',t('纳入水平','Include level'),levels,o.level):''}
 ${select('denominator',t('百分比分母','Percentage denominator'),[['available',t('非缺失人数','Nonmissing')],['all',t('组内总人数','Full group')]],o.denominator)}
 ${select('digits',t('小数位数','Decimals'),[0,1,2,3,4].map(q=>[q,q]),o.digits)}
 ${select('threshold',t('平衡图参考线','Balance reference'),[.05,.1,.15,.2,.25].map(q=>[q,q]),o.threshold)}
 ${select('mask',t('隐藏小单元格所在变量','Suppress variable if cell'),[[0,t('不隐藏','Off')],[3,'n = 1–2'],[5,'n = 1–4'],[10,'n = 1–9']],o.mask)}
 </div></details>
 <details id="bt-fields"><summary>${t('变量、单位、顺序和统计量','Variables, units, order and summaries')}　·　${o.fields.filter(f=>f.selected&&![o.group,o.weight,o.id,o.filter].includes(f.key)).length}</summary>
 <p class="ch-tip">${t('自动建议以数值类型与偏度为依据。请核对分类代码和时间顺序。默认排除编号、结局与已标记为暴露后的字段。','Suggestions use field type and skewness. Verify codes and timing. Identifiers, outcomes and known post-exposure fields are excluded by default.')}</p>
 <div class="lx-controls">${b('means',t('连续变量用均值','Means for continuous'))}${b('medians',t('连续变量用中位数','Medians for continuous'))}${b('none',t('全不选','Clear selection'))}</div>
 ${grid([t('纳入 / 变量','Include / field'),t('显示名称','Display label'),t('统计量','Summary'),t('单位','Unit'),t('分节','Section'),t('精度','Precision'),t('顺序','Order'),t('类别标签','Value labels')],o.fields.map((f,i)=>{
  const a=displayField(f,d.source,t),k=f.key,block=[o.group,o.weight,o.id,o.filter].includes(k)||f.role==='id'
  const levels=f.style==='cat'&&f.unique<=40?sorted(d.rows.map(q=>q[k]).filter(x=>!absent(x)).map(String)):[]
  return `<tr class="${block?'ch-off':''}"><th scope="row"><label>${tick('f_'+i+'_selected',k,!block&&f.selected,no(block))}${h(k)}</label><small>${h(f.role+'  ·  '+(f.observed??0)+' / '+d.rows.length)}</small></th>
  <td>${input('f_'+i+'_customLabel',k,a.label,'maxlength="84" class="ch-wide"')}</td>
  <td>${picker('f_'+i+'_style',k,[['mean',t('均值 (SD)','Mean (SD)')],['median',t('中位数 [IQR]','Median [IQR]')],['cat','n/N (%)']],f.style)}</td>
  <td>${input('f_'+i+'_customUnit',k,a.unit,'class="ch-num" maxlength="32"')}</td>
  <td>${input('f_'+i+'_section',k,f.section,'maxlength="48" size="10"')}</td>
  <td>${picker('f_'+i+'_digits',k,[['','—'],[0,0],[1,1],[2,2],[3,3],[4,4]],f.digits)}</td>
  <td>${b('up','↑',false,'data-i="'+i+'" aria-label="'+h(t('上移 ','Move up ')+k)+'"'+no(i===0))} ${b('down','↓',false,'data-i="'+i+'" aria-label="'+h(t('下移 ','Move down ')+k)+'"'+no(i===o.fields.length-1))}</td>
  <td>${levels.length?`<details><summary>${levels.length} ${t('个水平','levels')}</summary>${levels.map(v=>`<label>${h(v)} ${input('level_'+i,v,Object.hasOwn(a.levels,v)?a.levels[v]:v,'maxlength="70" data-level="'+h(v)+'"')}</label>`).join('<br>')}</details>`:''}</td></tr>`
 }).join(''))}
 </details>
 </section>`
}
function paper(q){
 return `<div class="bt-cap">${h(q.title)}</div>
 <div class="bt-preview" role="region" tabindex="0" aria-label="Table 1"><table class="bt-table" aria-label="${h(q.title)}"><thead><tr>${q.heads.map(x=>'<th scope="col">'+h(x)+'</th>').join('')}</tr></thead>
 <tbody>${q.rows.map(r=>`<tr class="bt-${r.tag}"><th scope="row">${h(r.cells[0])}</th>${r.cells.slice(1).map(c=>'<td>'+h(c)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>
 <ul class="bt-notes">${q.notes.map(v=>'<li>'+h(v)+'</li>').join('')}</ul>`
}
function numbers(q){
 return `<details id="bt-qc"><summary>${t('复核分母、缺失与检验','Review denominators, missingness and tests')}</summary>
 ${gridOf([t('变量','Field'),t('组','Group'),'N',t('观测','Observed'),t('缺失','Missing'),t('隔离','Protected'),t('仍缺失','Remaining'),t('检验','Test'),'P'],q.diagnostics.map(x=>[x.key,x.group,x.total,x.observed,x.originalMissing,x.protected??'—',x.remaining,x.test,Number.isFinite(x.p)?x.p.toPrecision(5):'—']))}</details>
 ${q.balance.length?`<details id="bt-pairs"><summary>${t('逐对比较与标准化差异','Pairwise balance details')}</summary>${gridOf([t('特征','Characteristic'),t('组对','Pair'),'SMD','|SMD|',t('加权 |SMD|','Weighted |SMD|')],q.balance.flatMap(b=>b.pairs.map(p=>[b.label,p.pair,p.signed.toFixed(4),p.value.toFixed(4),b.postPairs.find(x=>x.pair===p.pair)?.value.toFixed(4)??'—'])))}</details>`:''}
 ${q.pooled.length?`<details id="bt-pool"><summary>${t('Rubin 合并估计与 95% 区间','Rubin estimates and 95% intervals')}</summary>
 <p>${t('只合并未加权均值及观测分母上的比例，按独立观测计算组内方差。小样本与极端比例的正态近似可能不适用，未校正聚类。','Unweighted means and proportions with available-case denominators. Assumes independent rows and no cluster correction. The normal approximation may fail in small samples or for extreme proportions.')}</p>
 ${gridOf([t('变量','Field'),t('水平','Level'),t('组','Group'),'n',t('估计','Estimate'),'SE','95% CI','df'],q.pooled.map(p=>[p.key,p.level,p.group,p.n,p.estimate.toFixed(4),p.se.toFixed(4),p.lo==null?'—':p.lo.toFixed(4)+' – '+p.hi.toFixed(4),p.df.toFixed(1)]))}</details>`:''}`
}

export async function mount(main,ctx){
 const {root,$,heading,seek,keep,fail}=shell(main,ctx,'baseline'),seed=receive('baseline')
 let d=null,o=null,q=null,v={},figure=null,serial=0,book=null,error='',incoming=null
 if(!seed&&previous)({d,o,v,book,incoming}=previous)
 const clear=()=>{serial++;d=o=q=book=figure=previous=incoming=null;error='';v={};render()}
 function set(data,wb=null,source=null){
  d=data;book=wb;incoming=source;o=defaults(d);q=null;v={};figure=null;error=''
  if(d.source==='multi3')o.weight='iptw'
  render()
 }
 function plot(){
  if(!$('[data-balance]')||!q)return
  figure=balancePlate(q,v,+o.threshold)
  $('[data-balance]').innerHTML=figure?artSection(figure,v):''
 }
 function render(){
   previous=d?{d,o,v,book,incoming}:null
   q=figure=null
   let message=''
   if(d)try{q=describe(d,o)}catch(e){message=e.message}
   root.innerHTML=heading('DATA FABRIC   /   TABLE 1',t('基线特征表','Baseline characteristics'),t('导入队列，按中心、研究组或验证集自动制表。核对分母、缺失和组间平衡后，可导出可编辑表格。','Stratify by site, study group or validation split. Check denominators, missingness and balance before exporting editable tables.'))+
   `<section class="lx-panel"><div class="lx-between">${section('01',t('选择队列','Choose cohort'))}${d?b('clear',t('清空本页','Clear table')):''}</div>
   ${intake('baseline',d?.source,(activeCohort()?b('clinical',t('读取临床队列','Use clinical cohort')):'')+'<a href="#harmonize">'+t('多中心对齐与插补','Align and impute cohorts')+' →</a>')}
   ${book?select('sheet',t('工作表','Worksheet'),book.sheets.map(s=>[s,s]),book.sheet):''}
   ${d?`<div class="ch-note">${h(sourceCredit(d))}　·　${d.rows.length} × ${d.fields.length}　·　SHA-256 ${h(d.hash.slice(0,12))}</div>`:''}
   ${d?.audit?`<div class="ch-line"><small>${t("原表","Source")} ${d.audit.sourceRows} × ${d.audit.sourceColumns} · ${t("排除列","Excluded")} ${d.audit.ignored} · ${t("公式缓存","Cached")} ${d.audit.cached} · ${t("异常转缺失","As missing")} ${d.audit.asMissing}</small>${b("auditFields",t("列名对照表 ↓","Field map ↓"))}</div>`:""}
   ${warning(error)}</section>`+
   (d?form(d,o)+warning(message):'')+
   (q?`<section class="lx-panel" data-bt-result>
   <div class="lx-between">${section('03',t('表格预览','Table preview'))}<div class="lx-controls">${b('word','Word ↓',true)}${b('excel','Excel ↓')}${b('csv','CSV ↓')}${b('copy',t('复制表格','Copy table'))}${b('bundle',t('下载核查包','Report ZIP'))}</div></div>
   ${metrics([[t('纳入记录','Included'),q.n],[t('特征','Fields'),q.k],[t('分组','Groups'),q.groups.filter(g=>!g.all).length||'—'],[t('隐藏变量','Suppressed'),q.suppressed.length]])}
   ${paper(q)}${numbers(q)}</section><div data-balance></div>`:'')+
   `<section class="lx-panel"><h3>${t('制作与报告依据','Reporting and implementation')}</h3>
   <p>${t('研究设计、入组时点、变量编码和权重由研究者确认。多中心按组描述不等同于校正中心效应。分母与加权算法见表注和 Excel 工作表。','Confirm design, index date, coding and weights. Stratified description does not account for centre effects. See the notes and workbook for denominators and weighting.')}</p>${sources(baselineRefs)}</section>`
   plot()
 }
 async function load(fn){
  const id=++serial
  try{
   const [data,w,src]=await fn()
   if(id!==serial||!root.isConnected)return
   set(data,w,src)
  }catch(e){if(id===serial){error=e.message;render();fail(e)}}
 }
 async function fileData(file,sheet){
   const a=await tabFile(file,0,sheet)
   return [asData(a),a.workbook,a]
 }
 const demo=source=>load(async()=>[(await sample(source)).data])
 const refresh=()=>keep(render)
 const move=(i,j)=>{if(o.fields[j])[o.fields[i],o.fields[j]]=[o.fields[j],o.fields[i]];refresh()}
 function all(s){for(const f of o.fields)if(f.kind==='number')f.style=s;refresh()}
 function restore(json){
   const a=JSON.parse(json),cfg=a.settings,base=defaults(d)
   ok(a.format==='ResearchLab.TableOne/1'&&a.hash===d.hash&&Array.isArray(cfg.fields)&&cfg.fields.length===d.fields.length&&uniqueKeys(cfg.fields).length===d.fields.length,t('设置与队列不匹配。','Settings do not match.'),'Settings do not match this cohort.')
   const fields=cfg.fields.map(item=>{
     const old=base.fields.find(f=>f.key===item.key)
     ok(old&&['cat','mean','median'].includes(item.style)&&['',0,1,2,3,4,'0','1','2','3','4'].includes(item.digits)&&typeof item.selected==='boolean','字段设置异常。','Invalid variable settings.')
     const next={...old,style:item.style,selected:item.selected,digits:item.digits}
     for(const k of ['customLabel','customUnit','section'])if(typeof item[k]==='string')next[k]=item[k].slice(0,100)
     if(item.customLevels)next.customLevels=Object.fromEntries(Object.entries(item.customLevels).map(([k,v])=>[k,String(v).slice(0,100)]))
     return next
   })
   const copy={...base,fields}
   for(const [k,v] of Object.entries(base))if(k!=='fields'&&Object.hasOwn(cfg,k)&&['string','number','boolean'].includes(typeof cfg[k]))copy[k]=cfg[k]
   ok(['cohort','matched','rct','split'].includes(copy.design)&&['observed','mi'].includes(copy.mode)&&[.05,.1,.15,.2,.25].includes(+copy.threshold),'请核对研究设置。','Check study settings.')
   describe(d,copy);o=copy;refresh()
 }
 function uniqueKeys(a){return [...new Set(a.map(f=>f.key))]}
 root.onchange=async ev=>{
  const el=ev.target,k=el.name,z=el.type==='checkbox'?el.checked:el.value
  try{
   if(el.hasAttribute('data-import')){const file=el.files[0];el.value='';if(file)return load(()=>fileData(file));return}
   if(el.hasAttribute('data-recipe')){const f=el.files[0];el.value='';if(f&&f.size<3e6)restore(await f.text());return}
   if(!o)return
   if(optionsChanged(el,v)){plot();return}
   if(k==='sheet')return load(()=>fileData(book.file,z))
   const a=/^f_(\d+)_(\w+)$/.exec(k)
   if(a)o.fields[+a[1]][a[2]]=z
   else if(k.startsWith('level_')){
    const f=o.fields[+k.slice(6)]
    f.customLevels={...displayField(f,d.source,t).levels,[el.dataset.level]:z}
   }else if(k==='missingAll')o.missing=z?'always':'auto'
   else if(Object.hasOwn(o,k)){
    o[k]=z
    if(k==='id'&&o.group===z)o.group=''
    if(k==='filter')o.level=sorted(d.rows.map(r=>r[z]).filter(a=>!absent(a)).map(String))[0]||''
    if(o.filter===o.group)o.filter=''
    if(o.design==='rct'||[o.id,o.group].includes(o.weight))o.weight=''
    if(o.design!=='cohort'||o.weight||o.mode==='mi'||!o.group)o.tests=false
   }else return
   refresh()
  }catch(e){fail(e)}
 }
 useButtons(root,ctx,{
  ...artButtons(ctx,()=>figure,()=>'Table1-balance',()=>sourceCredit(d)),
  load:()=>$('[data-import]').click(),heart4:()=>demo('heart4'),multi3:()=>demo('multi3'),clear,
  clinical:()=>load(async()=>{const c=activeCohort();return [await fromText(c.text,c.name,Object.fromEntries(c.fields.map(f=>[f.key,f.role])))]}),
  reset:()=>{o=defaults(d);refresh()},means:()=>all('mean'),medians:()=>all('median'),none:()=>{o.fields.forEach(f=>f.selected=false);refresh()},
  up:el=>move(+el.dataset.i,+el.dataset.i-1),down:el=>move(+el.dataset.i,+el.dataset.i+1),
  auditFields:()=>save('Table-1-fields.json',JSON.stringify(d.audit,null,2),'application/json'),
  recipe:()=>save('Table-1-settings.json',JSON.stringify({format:'ResearchLab.TableOne/1',hash:d.hash,settings:o},null,2),'application/json'),restore:()=>$('[data-recipe]').click(),
  word:()=>save('Table-1.docx',tableWord(q),'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
  excel:()=>save('Table-1.xlsx',workbookFile(allSheets(q)),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
  csv:()=>save('Table-1.csv',cleanCSV(matrix(q)),'text/csv;charset=utf-8'),
  copy:async el=>{await navigator.clipboard.writeText(matrix(q).map(a=>a.map(x=>String(x).replace(/[\r\n\t]/g,' ').replace(/^(\s*[=+@-])/,"'$1")).join('\t')).join('\n'));el.textContent=t('已复制','Copied')},
  bundle:()=>save('Table-1.zip',zip({...tableFiles(q),...(figure?artPackage(figure):{}),'audit.json':JSON.stringify({hash:d.hash,n:q.n,design:o.design,weighted:!!o.weight,mode:o.mode,threshold:o.threshold,suppression:o.mask,omitted:q.suppressed,undefinedPairs:q.problems,importAudit:d.audit},null,2)}),'application/zip')
 })
 listenWhileMounted(root,render);listenWhileMounted(root,plot,'lab-palette')
 render()
 if(seed?.cohort){set(seed.cohort);if(seed.imputed&&d.mi){o.mode='mi';render()}}
 else if(seed?.file)await load(()=>fileData(seed.file))
 else if(seed?.text)await load(async()=>[await fromText(seed.text,seed.name,seed.roles)])
}
