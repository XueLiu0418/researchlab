import {t,h,english,items,n,save,field,area,select,table,csv,sha,slug,zip,styleSheet,useButtons,listenWhileMounted} from './labkit.mjs?v=e268544052fa96'
import {Papa} from './vendor/research.mjs'
import {receive,sendTo} from './handoffs.mjs?v=e268544052fa96'
import {moduleLabels} from './module-labels.mjs?v=e268544052fa96'
import {newProject,stageLabels,event,requireOk,build,parsePrompt,disciplines,chooseFlow,text,sourceFrom,verified,hasLocator,conflicts,demoPlan,demoData,readData,profile,issues,levels,analysisRun,importRun,runComparison,estimatePlate,partValue,sourceEntry,effect,problems,freeze,latest,current,statement,draftItems,ready,projectInfo,progress} from './project-core.mjs?v=e268544052fa96'
import {attach,restoreProject,packageProject,protocolText,manuscriptFile,manuscriptText,effectTable,citations,tableFile,figureFile,getAssetFile} from './project-archive.mjs?v=e268544052fa96'
const sessions=new Map()
let active=''
function session(s=newProject(),files=new Map()){
 const key=crypto.randomUUID()
 const box={key,s,files,src:null,page:0,open:'',review:{name:'',note:'',ok:false},include:false,runForm:{title:'',source:'',methods:'',ref:''}}
 active=key;sessions.set(key,box)
 return box
}
const btn=(act,label,strong=false,k='',disabled=false)=>`<button type="button" class="${strong?'lx-primary':''}" data-act="${act}" data-key="${h(k)}" ${disabled?'disabled':''}>${h(label)}</button>`
const fileBtn=(name,label,accept,many=false)=>`<label class="wp-file"><span>${h(label)}</span><input name="${name}" type="file" accept="${h(accept)}" ${many?'multiple':''}></label>`
const check=(k,label,v,blocked=false)=>`<label class="wp-confirm"><input type="checkbox" name="${h(k)}" ${v?'checked':''} ${blocked?'disabled':''}><span>${h(label)}</span></label>`
const small=(v,k='')=>`<p class="wp-note ${k}">${h(v)}</p>`
const actions=(...s)=>'<div class="lx-controls">'+s.join('')+'</div>'
const pair=(...s)=>'<div class="wp-grid">'+s.join('')+'</div>'
const head=(l,r='')=>'<div class="wp-line"><h3>'+h(l)+'</h3>'+r+'</div>'
const aside=(title,txt)=>'<div class="wp-aside"><b>'+h(title)+'</b><p>'+h(txt)+'</p></div>'
const group=(k,a,b)=>`<section class="wp-box"><h3>${h(k)}</h3>${a}${b||''}</section>`
const nothing=()=>['',t('未指定','Not set')]
const opt=(arr,fmt)=>[nothing(),...arr.map(x=>[x.id,fmt(x)])]
const uid=(prefix,i,k)=>prefix+'.'+i+'.'+k
const tabName=s=>s.form.title||t('未命名项目','Untitled project')+' · '+s.id
const titleOf=k=>moduleLabels[k.replace('open/','')]?.[english()?1:0]||k
const path=(k,label='')=>`<a class="wp-link" href="#${h(k)}">${h(label||titleOf(k))} <span>↗</span></a>`
const countLine=rows=>`<div class="wp-counts">${rows.map(([a,b])=>'<div><span>'+h(a)+'</span><strong>'+h(b)+'</strong></div>').join('')}</div>`
const warning=list=>list.length?'<ul class="wp-issues">'+list.map(msg=>'<li>'+h(msg)+'</li>').join('')+'</ul>':''
const fileLabels=()=>[['data',t('数据表','Table')],['figure',t('图件','Figure')],['source',t('数据字典','Dictionary')],['code',t('代码与参数','Code and settings')],['results',t('统计结果','Output')],['review',t('证据与复核','Evidence and reviews')],['other',t('研究材料','Material')]]
const roleName=r=>fileLabels().find(a=>a[0]===r)?.[1]||r
const short=(x,n=30)=>String(x).length>n?String(x).slice(0,n)+'…':String(x)
const measureName=()=>[['value',t('一般数值','Reported value')],['difference',t('差值 · 参考 0','Difference · null 0')],['ratio',t('比值 · 参考 1','Ratio · null 1')]]
const humanSize=n=>n>1e6?(n/1e6).toFixed(1)+' MB':Math.ceil(n/1000)+' KB'
const fileTypes='.csv,.xlsx,.tsv,.txt,.json,.jsonl,.zip,.docx,.pptx,.md,.svg,.jpg,.jpeg,.png,.pdf,.tiff,.tif,.R,.py,.Rmd,.ris,.bib,.nii,.gz'
const idName=x=>x.id+' · '+short(x.title||x.label,45)
const custom=s=>s.form.mode==='custom'
const version=v=>'v'+v.version+' · '+v.digest.slice(0,12)
const number=key=>'input[name="'+key+'"]'
const restoreBlank=()=>t('切换项目会保留本标签页内的工作。刷新或关闭前，请下载项目包。','Projects stay in this tab. Download the project before refreshing or closing.')
function sideTools(s){
 const p=chooseFlow(s.form)
 return [p.data,p.model,p.plot].map((k,i)=>btn('route',[t('准备','Data'),t('分析','Analysis'),t('补充','Related')][i]+' · '+titleOf(k)+' ↗',false,k)).join('')
}
function landing(s){
 const f=s.form,plan=chooseFlow(f)
 const from=(k,label,r=0)=>r?area('f.'+k,label,f[k],r,'maxlength="3500"'):field('f.'+k,label,f[k],'maxlength="210"')
 return `<div class="wp-intro">
  <div><strong>${t('从一张表到一篇结果草稿','From a data table to a results draft')}</strong>
  <p>${t('用 Cleveland 公开队列练习分组比较、手动复核和可追溯写作。示例单独打开。','Try a group comparison, manual review and traceable writing with public Cleveland data. The example opens separately.')}</p></div>
  ${btn('demo',t('打开 303 条示例','Open 303 records'))}
 </div>
 ${from('title',t('项目题目','Study title'))}
 ${area('f.question',t('要回答的问题','Research question'),f.question,3,`maxlength="3000" placeholder="${t('可以直接写问题，或分行填 P、E、C、O，例如 P: 随访队列；O: 一年结局。','Write a question, or use one field per line, e.g. P: cohort / O: one-year outcome.')}"`)}
 ${actions(btn('parse',t('解析研究问题','Parse question'),true),btn('plan',t('生成技术路线','Design a roadmap')),path('paperagent'))}
 ${pair(select('f.kind',t('分析方向','Research design'),[['auto',t('根据问题推荐','Suggest by question')],...Object.entries(disciplines()).map(([k,v])=>[k,v.name])],f.kind),select('f.mode',t('工作模式','Workflow'),[['express',t('简洁 · 核心字段','Express · essential fields')],['custom',t('专业 · 方案与参数','Custom · protocol and options')]],f.mode))}
 ${aside(t('建议流程','Suggested approach')+'　·　'+plan.name,plan.method)}
 ${actions(sideTools(s))}
 ${small(t('按问题中的关键词推荐模块，P、E、C、O 按行或分号识别。已有内容会保留。两种模式共用计算方法。','Suggestions use keywords. P, E, C and O use labelled lines or semicolons. Existing values are kept. Both modes share the same calculations.'))}
 ${head(t('研究要素','Study elements'),'PICO / PECO')}
 ${pair(from('population',t('研究对象与分析单位','Population and unit')),from('exposure',t('暴露、干预或分组','Exposure or grouping')),from('comparator',t('对照或参照组','Comparator')),from('outcome',t('主要结局与量纲','Outcome and unit')),from('horizon',t('时间起点与窗口','Index time and window')),from('estimand',t('目标估计量及方向','Estimand and direction')))}
 ${from('eligibility',t('纳入与排除规则','Eligibility and exclusions'),2)}
 ${custom(s)?pair(from('protocol',t('方案号、版本或登记记录','Protocol or registration')),from('split',t('数据划分与隔离规则','Data partitions and separation')),from('sensitivity',t('敏感性分析','Sensitivity analysis'),2),from('ethics',t('伦理与授权范围','Ethics and permission scope'),2)):''}`
}
function literature(s,box,ctx){
 const refs=ctx.takeEvidence?.()||[],flags=conflicts(s)
 const classes=[['article',t('原始研究','Primary study')],['review',t('综述','Review')],['guide',t('指南','Guideline')],['data',t('数据源','Dataset')],['method',t('方法','Method')],['other',t('其他','Other')]]
 const status=[['context',t('背景或方法','Context or method')],['support',t('支持','Supporting')],['oppose',t('相反','Conflicting')]]
 return `${actions(path('evidence',t('检索并勾选证据','Find evidence')),btn('take',t('带入已暂存','Add queued')+' · '+refs.length,!!refs.length,'',!refs.length),btn('newRef',t('手工登记','Add manually'),!refs.length),btn('ris',t('已核对题录 RIS','Reviewed RIS'),false,'',!s.sources.some(verified)))}
 ${small(t('在证据库勾选并暂存后返回此页。每条引用都要记录原文位置和复核人。同一主题的相反证据会一起保留。','Queue references in Evidence, then return. Record a locator and reviewer for each source. Keep conflicting findings together under the same topic.'))}
 ${warning(flags.map(([k,a])=>t('证据方向不一致','Conflicting directions')+' · '+k+' · '+a.map(q=>q.id).join(' / ')))}
 ${flags.length||s.form.conflict?area('f.conflict',t('分歧依据和处理决定','Reasoning and decision'),s.form.conflict,2):''}
 ${s.sources.map((r,i)=>{
   const key=k=>uid('e',i,k),f=(k,l)=>field(key(k),l,r[k],'maxlength="360"')
   return `<details class="wp-step" ${box.open===r.id?'open':''}><summary>${h(idName(r))} <small>${verified(r)?t('已核对','Reviewed'):t('待核对','Pending')}</small></summary>
    ${f('title',t('题名','Title'))}
    ${pair(f('identifier',t('DOI、PMID 或网址','DOI, PMID or URL')),f('locator',t('页码、表号或原文段落','Page, table or section')),select(key('kind'),t('材料类别','Source type'),classes,r.kind),f('version',t('版本与访问日期','Version and access date')),f('topic',t('同一论题使用同一名称','Claim or topic key')),select(key('relation'),t('相对该论题的方向','Relation to claim'),status,r.relation))}
    ${area(key('summary'),t('证据内容与适用边界','Finding and limitations'),r.summary,2)}
    ${pair(f('grade',t('证据等级及体系','Appraisal and framework')),f('reviewer',t('复核人代号','Reviewer code')))}
    ${check(key('verified'),t('我已查看原文，核实上述定位与解释。','I checked this location and interpretation against the source.'),r.verified)}
    ${btn('deleteSource',t('移除条目','Remove record'),false,r.id)}
    </details>`
 }).join('')}
 ${!s.sources.length?aside(t('未关联文献','No linked sources'),t('未经复核的文献会留在证据表，结果草稿不会引用。','Pending literature stays in the evidence register and is excluded from the results draft.')):''}`
}


function sources(s,box){
 const f=s.form
 return `${pair(field('f.source',t('数据源、版本库或登录号','Source or accession'),f.source),field('f.version',t('数据版本与提取日期','Version and extraction date'),f.version))}
 ${field('f.license',t('数据许可及复用条件','Data licence and reuse'),f.license)}
 ${area('f.dataNote',t('样本、采集和处理说明','Sampling and processing notes'),f.dataNote,2)}
 ${head(t('工作表与研究材料','Tables and material'))}
 ${actions(fileBtn('table',t('导入数据表','Open data table'),'.csv,.tsv,.txt,.xlsx'),fileBtn('attachments',t('添加图件或附件','Add figures or files'),fileTypes,true),path('fabric'),path('harmonize'))}
 ${small(t('表格支持 CSV、TSV 与 XLSX，最多 32 MB。其他附件按文件校验，最多 48 MB。默认只导出文件名和指纹，重新选择相同文件即可恢复。','CSV, TSV and XLSX tables up to 32 MB. Other attachments up to 48 MB. Only names and checksums are included by default. Reselect matching files to reconnect.'))}
 ${s.assets.map((r,i)=>{
  const ok=box.files.has(r.id),k=name=>uid('a',i,name)
  return `<details class="wp-step" ${box.open===r.id?'open':''}><summary>${h(idName(r))}<small>${h(roleName(r.role))} · ${ok?humanSize(r.size):t('未随包保存','Not attached')}</small></summary>
    ${small(r.name+' · SHA-256 '+r.sha)}
    ${pair(field(k('label'),t('显示名称','Display name'),r.label),select(k('role'),t('用途','Role'),fileLabels(),r.role,s.qc?.ref===r.id||r.id.startsWith('F')?'disabled':''))}
    ${field(k('source'),t('来源及版本','Origin and version'),r.source)}
    ${r.role==='figure'?area(k('caption'),t('图注，写明样本、单位和对照','Legend with sample, units and contrast'),r.caption,3)+select(k('run'),t('来自哪次分析','Source analysis'),opt(s.runs,idName),r.run):''}
    ${actions(ok&&tableFile(r.name)?btn('profile',t('用作质控表','Profile this table'),false,r.id):'',ok?btn('download',t('下载附件','Download file'),false,r.id):fileBtn('relink.'+r.id,t('按指纹重新关联','Relink by checksum'),fileTypes),btn('removeFile',t('移除','Remove'),false,r.id))}
   </details>`
 }).join('')}
 ${s.qc?aside(t('当前数据表','Active table'),sourceEntry(s,s.qc.ref).label+' · '+s.qc.n+' × '+s.qc.fields.length):''}
 ${box.src?.sheets?.length>1?select('sheet',t('工作表','Worksheet'),box.src.sheets.map(v=>[v,v]),box.src.sheet):''}
 ${small(t('仅处理已获授权的材料。文件名、列名、备注和图注也可能包含识别信息，分享前请核查。','Use authorised material only. Inspect filenames, column labels, notes and captions for identifiers before sharing.'),'wp-alert-text')}`
}
function quality(s,box){
 const q=s.qc,f=s.form
 const roles=[['unused',t('未定','Unset')],['id',t('编号','Identifier')],['group',t('分组','Group')],['predictor',t('预测变量','Predictor')],['outcome',t('结果','Outcome')],['centre',t('中心','Site')],['time',t('时间','Time')],['other',t('其他','Other')]]
 const times=[['unknown',t('待核实','Unknown')],['before',t('起点前','Before')],['after',t('起点后','After')],['fixed',t('不适用','N/A')]]
 let profileArea=''
 if(q){
   const missing=q.fields.reduce((a,v)=>a+v.missing,0),total=Math.ceil(q.fields.length/12)
   const page=box.page=Math.max(0,Math.min(total-1,box.page))
   profileArea=countLine([[t('行数','Records'),q.n],[t('列数','Fields'),q.fields.length],[t('完全重复行','Duplicates'),q.duplicates],[t('缺失单元格','Missing cells'),missing]])+warning(issues(q))
   +small(sourceEntry(s,q.ref).name+(q.sheet?' · '+q.sheet:'')+'　·　'+t('空值、NA、N/A、NaN、null 和单个点记缺失。极端值以 1.5 倍四分位距提示，四分位距为 0 时不判定。未删除任何记录。','Blank, NA, N/A, NaN, null and a single dot count as missing. Extremes use 1.5×IQR if IQR > 0. All rows are retained.'))
   +`<div class="lx-scroll"><table class="wp-dict"><thead><tr>${[t('字段','Field'),t('有效','Valid'),t('缺失','Missing'),t('极端','Extreme'),t('角色','Role'),t('时点','Timing'),t('单位','Unit'),t('标准码','Code')].map(v=>'<th>'+v+'</th>').join('')}</tr></thead><tbody>${q.fields.slice(page*12,page*12+12).map((v,i)=>{
      const name=k=>uid('q',i+page*12,k)
      return `<tr><th scope="row">${h(v.key)}<small>${v.type==='numeric'?t('数值','Numeric'):t('分类或文本','Category or text')}</small></th><td>${h(v.n)}</td><td>${h(v.missing)}</td><td>${v.type==='numeric'?h(v.extreme):'—'}</td>
        ${['role','time'].map(k=>`<td><select name="${name(k)}" aria-label="${h(v.key+' '+k)}">${items(k==='role'?roles:times,v[k])}</select></td>`).join('')}
        ${['unit','code'].map(k=>`<td><input name="${name(k)}" value="${h(v[k])}" maxlength="70" aria-label="${h(v.key+' '+k)}"></td>`).join('')}</tr>`
   }).join('')}</tbody></table></div>`
   +(total>1?actions(btn('prev','←',false,'',!page),String(page+1)+' / '+total,btn('more','→',false,'',page===total-1)):'')
 }else profileArea=aside(t('当前没有原始表','No active table'),t('可导入数据表自动查看缺失与重复。若已经在其他工具分析，请在下方记录样本、质控和处理说明。','Choose a table for automatic checks or record prior quality control from the analysis tool.'))
 return `${profileArea}
 ${actions(btn('stage',t('返回数据接入','Manage inputs'),false,2),...(box.src?['harmonize','baseline','clinic'].map(v=>btn('route',titleOf(v)+' →',false,v)):[path('harmonize'),path('fabric'),path('baseline')]))}
 ${box.src?small(t('点右侧三个入口会带入当前表的全部记录，先手工核对单位与缺失编码。','The three analysis links pass all rows in this table. Check units and missing codes first.')):''}
 ${area('f.quality',t('质控复核意见 · 分母、排除、异常与缺失处理','Quality review · denominator, exclusions, anomalies and missingness'),f.quality,3)}
 ${q?actions(btn('qcText',t('插入当前统计摘要','Insert observed counts'))):''}
 ${small(t('统计摘要仅记录计数。请补充核对过程和排除理由。临床预测中，选为预测变量的字段须明确在预测起点前可用。','Counts alone do not resolve quality concerns. Describe any exclusions and decisions. Predictors must be available before the index time.'))}`
}
function compare(s,box){
 const a=s.qc?.fields||[],q=s.choice,r=box.src
 if(!a.length)return ''
 if(!r)return aside(t('原始表未关联','Input file not included'),t('请在数据接入页按指纹重新关联，以重新计算。','Relink the matching input on the Data page to recalculate.'))
 const lev=levels(r,q.group),p=v=>[v.key,v.key],list=lev.map(v=>[v,v])
 return `<div class="wp-welch">
 ${head(t('两组均值比较','Compare means'),'Welch t')}
 ${small(t('适合两组独立观察与连续测量。仅使用指定组别中测量非缺失的记录。配对、重复测量、加权或聚类资料请改用相应模块。','For two independent groups and continuous measurements. Uses available values in the chosen groups. Open a dedicated module for paired, repeated, weighted or clustered data.'))}
 ${pair(select('c.x',t('测量值','Measure'),[nothing(),...a.filter(v=>v.type==='numeric'&&v.role!=='id').map(p)],q.x),select('c.group',t('分组字段','Group field'),[nothing(),...a.filter(v=>v.unique>=2&&v.unique<=100&&v.role!=='id').map(p)],q.group),select('c.test',t('比较组','Test group'),[nothing(),...list],q.test),select('c.ref',t('参考组','Reference group'),[nothing(),...list],q.ref),field('c.unit',t('测量单位','Unit'),q.unit,'maxlength="32"'),select('c.level',t('置信水平','Confidence level'),['90','95','99'].map(v=>[v,v+'%']),q.level))}
 ${check('c.confirm',t('已检查独立性、缺失和异常值，可按比较组减参考组计算。','I reviewed independence, missingness and outliers. Subtract reference from test.'),q.confirm)}
 ${actions(btn('run',t('运行比较并绘图','Compute and plot'),true),btn('analyseStats',t('更多统计方法','More statistics')),path('rstats',t('R 分析','R analyses')))}
 </div>`
}
function showRun(r,i,box){
 const z=r.result,p=r.parameters,has=r.origin==='Welch'&&z&&p
 return `<details class="wp-step" ${box.open===r.id?'open':''}><summary>${h(idName(r))}<small>${h(r.origin)} · ${h(r.at?.slice(0,10))}</small></summary>
 ${small(r.methods)}${small(r.source)}
 ${has?`<div class="wp-chart">${estimatePlate(r).svg}</div>
 ${small(estimatePlate(r).caption)}
 ${table([p.group,'n',t('均值','Mean'),'SD'],[[p.test,z.A.n,partValue(z.A.mean),partValue(z.A.sd)],[p.ref,z.B.n,partValue(z.B.mean),partValue(z.B.sd)]])}
 ${small(t('比较组减参考组','Test minus reference')+' = '+partValue(z.estimate)+' ('+z.level+'% CI '+partValue(z.lo)+' – '+partValue(z.hi)+') · P = '+partValue(z.p)+' · df = '+partValue(z.df))}
 ${small(t('其他组 / 分组缺失 / 测量缺失','Other group / missing label / missing measure')+'　'+[z.drops.otherGroup,z.drops.missingGroup,z.drops.missingMeasure].join(' / '))}`:''}
 ${r.metrics?.length?table([t('原始指标','Original measure'),t('显示值','Displayed value'),t('说明','Notes')],r.metrics.map(v=>[v.label,v.value,v.hint])):''}
 ${small(r.limits)}
 <details><summary>${t('参数及版本','Parameters and versions')}</summary><pre>${h(JSON.stringify({build:r.build,parameters:p,lineage:r.lineage},null,2))}</pre></details>
 ${actions(btn('addEffect',t('登记结果','Add estimate'),false,r.id),has?btn('plate',t('图件 SVG','Figure SVG'),false,r.id):'',btn('stage',t('解释与冻结','Review estimates'),false,5))}
 </details>`
}
function analyses(s,box){
 const q=box.runForm
 return `${area('f.methods',t('拟用统计方法与假设','Planned methods and assumptions'),s.form.methods,2)}
 ${actions(sideTools(s))}
 ${small(t('专业分析可在对应模块中运行，再从结果页选择“加入研究项目”。也可以登记已在其他环境完成的分析。','Use specialist modules, then choose “Add to project” where available. You can also register analyses run elsewhere.'))}
 ${compare(s,box)}
 ${head(t('运行记录','Recorded analyses'),String(s.runs.length))}
 ${s.runs.map((v,i)=>showRun(v,i,box)).reverse().join('')}
 <details class="wp-step" ${!s.qc&&!s.runs.length?'open':''}><summary>${t('登记外部运行','Register external analysis')}</summary>
 ${pair(field('u.title',t('分析名称或编号','Analysis name or ID'),q.title),select('u.ref',t('数据或结果文件','Data or result file'),opt(s.assets,idName),q.ref))}
 ${field('u.source',t('数据版本、脚本位置或运行编号','Source, version, script location or run ID'),q.source)}
 ${area('u.methods',t('方法、参数和软件版本','Methods, parameters and software'),q.methods,2)}
 ${actions(btn('external',t('登记并填写结果','Record and enter result'),true))}
 </details>`
}

function review(s,box){
 const readyNow=current(s),warn=problems(s),notes=box.review
 return `${small(t('校验每一行的来源、单位、参考值和区间。外部运行的结果需人工逐项核对。未提供区间时请将两端都留空。','Check the source, unit, reference and interval of each estimate. Verify external results manually. Leave both interval limits blank if unavailable.'))}
 ${actions(btn('stage',t('登记分析','Manage runs'),false,4),btn('addEffect',t('新增结果','Add estimate'),false,'',!s.runs.length),btn('csv',t('结果 CSV','Results CSV'),false,'',!s.effects.length))}
 ${s.effects.map((row,i)=>{
   const name=k=>uid('r',i,k),run=s.runs.find(a=>a.id===row.run)
   const locked=run?.origin==='Welch',a=locked?'disabled':''
   const inputs=(k,l)=>field(name(k),l,row[k],a+' maxlength="125"')
   return `<details class="wp-step" ${box.open===row.id||s.effects.length===1?'open':''}><summary>${h(row.id)}　${h(short(row.metric,35))} <small>${h(short(row.estimate+' '+row.unit,30))}</small></summary>
    ${select(name('run'),t('运行与来源','Analysis'),opt(s.runs.filter(v=>v.origin!=='Welch'||v.id===row.run),idName),row.run,a)}
    ${pair(inputs('metric',t('指标与方向','Measure and contrast')),select(name('kind'),t('解释基准','Null reference'),measureName(),row.kind,a))}
    <div class="wp-three">${inputs('n',t('分析样本 n','Analysed n'))}${inputs('estimate',t('估计值','Estimate'))}${inputs('unit',t('单位','Unit'))}${inputs('level',t('置信水平 %','CI level %'))}${inputs('lo',t('区间下限','Lower bound'))}${inputs('hi',t('区间上限','Upper bound'))}</div>
    ${pair(select(name('pLabel'),t('检验','Test'),[['P','P'],['BH FDR','BH FDR'],['q','q']],row.pLabel,a),inputs('p',t('概率值','Probability')))}
    ${pair(select(name('figure'),t('图件与图注','Figure and legend'),opt(s.assets.filter(v=>v.role==='figure'&&(!v.run||v.run===row.run)),idName),row.figure),select(name('evidence'),t('已复核引文','Reviewed citation'),opt(s.sources.filter(verified),idName),row.evidence))}
    ${row.figure?small(sourceEntry(s,row.figure)?.caption||t('在数据接入页补充图注。','Add the legend on the Data page.')):''}
    ${small(statement(row,english()),'wp-statement')}
    ${actions(btn('removeEffect',t('排除此结果行','Exclude this row'),false,row.id),btn('stage',t('核对图件','Review figures'),false,2),btn('stage',t('核对文献','Review literature'),false,1))}
   </details>`
 }).join('')}
 ${area('f.limitations',t('解释边界、偏倚来源和未解决问题','Limits, bias and open questions'),s.form.limitations,3)}
 <div id="wpCheck">${warning(warn)}</div>
 ${readyNow?aside(t('已冻结','Frozen')+' · '+version(latest(s)),t('修改方案、图注或数据将保留此版本，并使工作副本进入待复核状态。','Editing the protocol, legend or data retains this version and flags the working copy for review.')):
 `${field('review.name',t('复核人代号','Reviewer code'),notes.name,'maxlength="100"')}
 ${area('review.note',t('复核依据与修订说明','Review decisions and revision note'),notes.note,2,'maxlength="840"')}
 ${check('review.ok',t('已核对来源、分析、统计量、方向和图文对应关系。','I verified data sources, analysis, statistics, direction and figure links.'),notes.ok)}
 ${actions(btn('freeze',t('冻结当前结果','Freeze current results'),true))}`}
 ${small(t('冻结生成带时间与内容指纹的快照。此功能无法核实复核人身份。','Freezing records a timestamped, checksummed snapshot. Reviewer identity is not authenticated.'))}`
}
const lineStatus=q=>q.manual?small(t('文字已由人工复核','Wording reviewed')+' · '+q.signed):q.pass?small(t('与冻结行一致','Matches the frozen row')):warning(q.findings.map(v=>v.label))
function writing(s){
 if(!current(s))return aside(t('需要当前版本的冻结结果','Current results are not frozen'),t('方案、数据、证据或结果改动后需要重新核对。','Review again after changing the protocol, data, evidence or results.'))+actions(btn('stage',t('检查并冻结','Check and freeze'),true,5),btn('plan',t('先制作路线图','Design a roadmap')))
 const en=english(),q=draftItems(s,en)
 return `${countLine([[t('版本','Version'),'v'+latest(s).version],[t('结果句','Sentences'),q.length],[t('需核对','Check'),q.filter(v=>!v.ok).length],[t('已关联图','Figures'),new Set(s.effects.map(v=>v.figure).filter(Boolean)).size]])}
 ${small(t('仅检查结构化结果句与冻结行的差异。方法、局限、原图、证据原文和语义仍要人工核实。纯文字变化可记录复核理由，数值冲突须回到源结果修订。','Checks compare structured result sentences to frozen rows. Verify methods, limitations, images, original sources and meaning manually. Wording-only edits allow review. Resolve numerical conflicts at source.'))}
 ${q.map((v,i)=>{
  const r=v.row,run=s.runs.find(a=>a.id===r.run)
  const fig=sourceEntry(s,r.figure),source=s.sources.find(a=>a.id===r.evidence)
  return `<article class="wp-sentence"><div class="wp-line"><b>${h(r.id+' ← '+run.id+' · '+short(run.title,41))}</b><button data-act="resetLine" data-key="${i}">${t('恢复原句','Reset')}</button></div>
    ${area('draft.'+i,t('可编辑结果句','Editable sentence'),v.content,3,'maxlength="3200"')}
    <div class="wp-findings" data-line="${i}">${lineStatus(v)}</div>
    <details><summary>${t('查看数据和证据来源','Trace the original result and sources')}</summary>
      ${small(v.ideal,'wp-statement')}${small(run.source)}${small(run.methods)}
      ${fig?small(fig.id+' · '+fig.caption+' · '+fig.sha.slice(0,16)):''}
      ${source?small([source.id,source.title,source.identifier,source.locator,source.grade,source.summary].join(' · ')):''}
    </details>
    <details><summary>${t('仅文字改动的复核','Wording-only review')}</summary>
     ${pair(field('line.'+i+'.person',t('复核人','Reviewer'),v.signed),field('line.'+i+'.reason',t('复核意见','Rationale'),v.review))}
     ${btn('approve',t('确认文字不改变含义','Confirm equivalent meaning'),false,i)}
    </details>
   </article>`
 }).join('')}
 ${actions(btn('docx',t('方法与结果 Word','Methods and results DOCX'),true),btn('abstract',t('制作图形摘要','Graphical abstract')),btn('poster',t('放入海报','Send to poster')),btn('submit',t('期刊格式适配','Journal preparation')))}
 ${small(t('导出采用当前语言的结果句和已复核的绑定文献。数据字段名与手工内容保持原文。','Uses the current language and linked, verified references. Field names and user text keep their original language.'))}`
}
function archive(s,box){
 const avail=s.assets.filter(a=>box.files.has(a.id))
 return `${countLine([[t('文件记录','File records'),s.assets.length],[t('分析运行','Analyses'),s.runs.length],[t('冻结版本','Versions'),s.snapshots.length],[t('操作记录','Events'),s.log.length]])}
 ${head(t('项目与成果','Project and outputs'))}
 ${small(t('项目 ZIP 包含方案、数据字典、运行参数、结果表、证据记录、版本快照和校验脚本。核对通过时，附上 Word 草稿。','The ZIP includes a protocol, dictionary, run settings, results, references, snapshots and verification script. A reviewed working version also includes a Word draft.'))}
 ${check('include',t('将当前可用的附件原始内容一并放入 ZIP','Include the original bytes of available attachments')+'　·　'+avail.length+' / '+s.assets.length+'　'+humanSize(avail.reduce((a,v)=>a+v.size,0)),box.include,!avail.length)}
 ${box.include?small(t('将包含原始数据或影像。确认在授权范围内保存与共享。','May include raw data and images. Confirm permission before sharing.'),'wp-alert-text'):''}
 ${actions(btn('save',t('下载项目包','Download project ZIP'),true),btn('protocol',t('方案 TXT','Protocol TXT')),btn('plan',t('制作技术路线','Design a roadmap')),path('help/checks',t('平台复算','Platform checks')))}
 ${head(t('版本历史','Version history'))}
 ${s.snapshots.length?s.snapshots.slice().reverse().map(v=>`<details class="wp-step"><summary>${h(version(v))}<small>${h(v.at.slice(0,16).replace('T',' '))} UTC</small></summary>${small(v.reviewer+' · '+v.note)}${small(v.digest)}${small(v.data.form.title+' · '+v.data.form.question)}${table(['ID',t('指标','Measure'),t('估计值','Estimate'),t('单位','Unit'),t('运行','Run')],v.data.effects.map(e=>[e.id,e.metric,e.estimate,e.unit,e.run]))}${btn('fork',t('从此版本新建项目','Open as a new project'),false,v.version)}</details>`).join(''):small(t('工作副本也可下载。待复核的内容不会生成正式结果句。','You can download an unfrozen project. Unreviewed material does not generate a results draft.'))}
 ${area('feedback',t('遗留问题、失败记录与下一步','Limitations, failed attempts and next steps'),s.feedback,3)}
 ${actions(btn('feedback',t('记录反馈','Record feedback')))}
 <details><summary>${t('最近 60 条操作','Last 60 events')}</summary>${table(['UTC',t('操作','Action'),t('详情','Details')],s.log.slice(-60).reverse().map(a=>[a.at,a.event,a.detail]))}</details>
 ${small(t('下载后解压，运行 python verify.py 可独立核对文件与版本指纹。导入时直接选择未解压的原 ZIP。','After extraction, run python verify.py to compare file and version checksums. To reopen, select the original ZIP.'))}`
}

export async function mount(main,ctx){
 styleSheet()
 main.innerHTML='<div class="lx wp-project" translate="no"></div>'
 const root=main.firstChild,$=k=>root.querySelector(k)
 let box=sessions.get(active)||session(),s=box.s,notice='',busy=false,deleteCheck=''
 const input=receive('workspace')
 const en=english
 const pick=b=>{box=b;active=b.key;s=b.s;notice='';deleteCheck=''}
 const refresh=()=>{
   const steps=stageLabels(),done=progress(s,en()),v=latest(s),k=s.stage
   const body=[landing,literature,sources,quality,analyses,review,writing,archive][k](s,box,ctx)
   root.innerHTML=`<header class="wp-head"><div><h1>${t('研究项目','Research projects')}</h1>
   <p>${h(restoreBlank())}</p></div>
   ${actions(btn('new',t('新建','New')),fileBtn('restore',t('打开 ZIP','Open ZIP'),'.zip'),btn('stage',t('导出项目','Export project')+' ↓',true,7))}</header>
   <div class="wp-shell"><aside class="wp-side" aria-label="${t('项目步骤','Project stages')}">
   <label class="wp-current"><span>${t('当前项目','Active project')}</span><select name="active">${items([...sessions.values()].map(x=>[x.key,short(tabName(x.s),43)]),active)}</select></label>
   <div class="wp-steps">${steps.map(([key,name],i)=>`<button type="button" data-act="stage" data-key="${i}" aria-current="${k===i?'step':'false'}"><span>0${i+1}</span>${name}${done[i]?'<i aria-label="'+t('已记录','Recorded')+'">✓</i>':''}</button>`).join('')}</div>
   <div class="wp-sidefoot"><b data-version>${current(s)?t('当前结果已冻结','Frozen results'):v?t('工作副本已变更','Modified copy'):t('未冻结','Working copy')}</b><span>${v?h(version(v)):h(s.id)}</span>${btn('discard',t('关闭本项目','Close project'))}</div></aside>
   <div class="wp-main" tabindex="-1">
    <div class="wp-kicker">${h(short(tabName(s),64))} <span>${k+1} / 8</span></div>
    <h2>${steps[k][1]}</h2>
    <div class="wp-status" role="status" aria-live="polite" ${notice?'':'hidden'}>${h(notice)}</div>
    ${body}
    <div class="wp-footer">${k>0?btn('stage','← '+steps[k-1][1],false,k-1):'<span></span>'}${k<7?btn('stage',steps[k+1][1]+' →',true,k+1):btn('stage',t('回到研究问题','Back to question'),false,0)}</div>
   </div></div>`
 }
 const status=msg=>{notice=String(msg||'');const banner=$('.wp-status');if(banner){banner.hidden=!notice;banner.textContent=notice}}
 function show(stage=s.stage,msg='',open='',scroll=true){
    s.stage=stage;box.open=open;notice=msg
    refresh()
    if(scroll)requestAnimationFrame(()=>{if(root.isConnected)($('.wp-main')?.getBoundingClientRect().top<0||innerWidth<761)&&$('.wp-main').scrollIntoView({block:'start'})})
 }
 const warn=msg=>{status(msg);ctx.warn(msg)}
 const protect=async fn=>{
   if(busy)return
   busy=true;root.setAttribute('aria-busy','true')
   try{await fn()}catch(e){event(s,'operation:failed',e.message);warn(e.message||String(e))}
   finally{busy=false;root.removeAttribute('aria-busy')}
 }
 const sourceFile=()=>getAssetFile(s,box.files,s.qc?.ref)
 const reviewRequired=()=>requireOk(ready(s,en()),'先完成当前版本冻结与逐句核对。','Freeze and check the current draft first.')
 const name=()=>slug(tabName(s))+'-'+s.id
 const reading=(s0,src)=>{box.src=src;box.page=0;s0.choice.confirm=false;box.review.ok=false}
 async function loadTable(file,sheet,known=null){
   const src=await readData(file,sheet)
   const a=known||await attach(s,box.files,file,'data',{source:s.form.source})
   const q=profile(src,a.id)
   if(s.qc?.ref!==q.ref||s.qc?.sheet!==q.sheet){
      s.qc=q;s.form.quality='';s.choice={...newProject().choice}
   }
   reading(s,src)
   event(s,'table:profile',a.id+' · '+q.n+' × '+q.fields.length)
 }
 async function demo(){
   const file=await demoData()
   requireOk(await sha(new Uint8Array(await file.arrayBuffer()))==='e75c041ef402baef95c51532b252f0f25ce1a3bfab9b70e9c511f6b18cf194e4','示例指纹不符。','Demo checksum mismatch.')
   pick(session())
   demoPlan(s)
   await loadTable(file)
   Object.assign(s.choice,{x:'年龄',group:'心脏病',test:'1',ref:'0',unit:t('岁','years')})
   Object.assign(s.qc.fields.find(v=>v.key==='年龄'),{unit:s.choice.unit,role:'outcome'})
   s.qc.fields.find(v=>v.key==='心脏病').role='group'
   event(s,'example:open','UCI Heart Disease · Cleveland')
   show(3,t('示例已载入。先确认下表中的分组与分析单位，再插入统计摘要并运行两组比较。','Review the group labels and unit of analysis. Insert observed counts before comparing means.'))
 }
 async function reopen(file){
   const {s:state,files}=await restoreProject(file)
   const next=session(state,files)
   pick(next)
   if(sourceFile()){
     try{box.src=await readData(sourceFile(),s.qc.sheet)}
     catch(e){show(2,t('已恢复项目，但需要重新核对数据表。','Project restored. Review the table again.'));return}
   }
   show(s.stage,t('文件与版本指纹均吻合，已作为独立工作副本打开。','Files and versions verified. Opened as a separate working copy.'))
 }
 const noData=()=>requireOk(s.form.title||s.form.question,'请先写下题目或问题。','Start with a title or research question.')
 function toPublication(k){
    if(k==='plan')noData()
    else reviewRequired()
    const project=projectInfo(s,en(),k==='plan'),source=tabName(s),figures=[]
    for(let e of s.effects){
       const a=sourceEntry(s,e.figure),file=getAssetFile(s,box.files,e.figure)
       if(a&&file&&figureFile(file.name)&&!figures.some(v=>v.id===a.id))figures.push({file,id:a.id,source:a.source,label:a.label,stats:a.caption,caption:a.caption})
    }
    if(k!=='plan'&&k!=='submit'&&s.effects.some(e=>e.figure&&!figures.some(v=>v.id===e.figure))){
       const missing=s.effects.filter(e=>e.figure&&!figures.some(v=>v.id===e.figure))
       for(let row of missing){
         const run=s.runs.find(v=>v.id===row.run),a=sourceEntry(s,row.figure)
         if(run?.origin==='Welch'&&a?.run===run.id&&!figures.some(v=>v.id===row.figure)){
            const p=estimatePlate(run)
            figures.push({file:new File([p.svg],run.id+'.svg',{type:'image/svg+xml'}),id:row.figure,source:a.source,label:a.label,stats:a.caption,caption:a.caption})
         }
       }
       requireOk(!s.effects.some(e=>e.figure&&!figures.some(v=>v.id===e.figure)),'部分图件未随包保存或格式不受支持，请先在数据接入页关联对应的 SVG、PNG 或 JPEG。','Relink missing figures in Data. Use SVG, PNG or JPEG.')
    }
    if(k==='poster')requireOk(figures.length<=6,'海报最多放入六幅图。请先在组图工作室合并，或调整绑定图件。','Combine figures in Figure studio or select at most six for a single poster.')
    if(k==='submit')requireOk(figures.length<=10,'单次投稿适配最多处理十幅图。','Prepare up to ten figures at a time.')
    event(s,'send:'+k,current(s)?latest(s).digest:'protocol')
    if(k==='submit')sendTo('submission',{text:manuscriptText(s,en()),source,figures,fresh:true})
    else if(k==='poster')sendTo('poster',{project,figures,fresh:true,source})
    else sendTo('roadmap',{project,source,...(k==='plan'?{}:figures[0]),mode:k==='plan'?'route':'abstract'})
 }
 function update(input,commit=false){
   if(!input?.name||input.type==='file'||busy)return
   const [prefix,i,name]=input.name.split('.')
   const v=input.type==='checkbox'?input.checked:input.value
   if(prefix==='draft'){
     const item=draftItems(s,en())[+i]
     if(!item)return
     s.drafts[item.key]={content:v}
     const point=$('[data-line="'+i+'"]')
     if(point)point.innerHTML=lineStatus(draftItems(s,en())[+i])
     return
   }
   if(['line','active','sheet'].includes(prefix))return
   const rec={f:s.form,e:s.sources[i],a:s.assets[i],q:s.qc?.fields[i],r:s.effects[i],u:box.runForm,c:s.choice,review:box.review}[prefix]
   const prop=name||i
   if(rec&&Object.hasOwn(rec,prop)){
      const diff=v!==rec[prop]
      rec[prop]=v
      if(diff&&prefix==='e'&&name!=='verified')rec.verified=false
      if(diff&&['f','e','q','r','a'].includes(prefix))box.review.ok=false
      if(prefix==='c'&&prop!=='confirm'&&diff)s.choice.confirm=false
      if(prefix==='c'&&prop==='x'&&diff)s.choice.unit=s.qc.fields.find(v=>v.key===s.choice.x)?.unit||''
      if(prefix==='c'&&prop==='group'&&diff){s.choice.ref='';s.choice.test=''}
      if(prefix==='q'&&prop==='unit'&&rec.key===s.choice.x)s.choice.unit=v
      if(diff&&prefix==='q')s.choice.confirm=false
      if(prefix==='e'&&prop==='verified'&&rec.verified&&!hasLocator(rec)){
         rec.verified=false;input.checked=false;warn(t('请补齐标题、标识、位置、等级、内容和复核人。','Add title, identifier, locator, grade, note and reviewer.'));return
      }
      if(diff&&['f','e','q','r','a'].includes(prefix)&&latest(s)&&$('[data-version]'))$('[data-version]').textContent=current(s)?t('当前结果已冻结','Frozen results'):t('工作副本已变更','Modified copy')
      if(!commit){
        if(prefix==='e'&&prop!=='verified'){const b=$(number('e.'+i+'.verified'));if(b)b.checked=false}
        const boxCheck=$(number('review.ok'));if(boxCheck)boxCheck.checked=box.review.ok
        const ck=$(number('c.confirm'));if(ck)ck.checked=s.choice.confirm
        if(prefix==='r'){
          const node=input.closest('.wp-step')?.querySelector('.wp-statement')
          if(node)node.textContent=statement(rec,en())
        }
        if(s.stage===5&&$('#wpCheck'))$('#wpCheck').innerHTML=warning(problems(s))
      }
      if(commit){
        const key=rec.id||prop
        event(s,'edit:'+prefix,key+' · '+prop)
        if(prefix==='e'&&prop==='verified')event(s,'evidence:review',rec.id+' · '+rec.verified)
        if((input.tagName==='SELECT'||prop==='verified')&&prefix!=='u'){
           show(s.stage,'',rec.id||'',false)
        }
      }
   }else if(prefix==='feedback')s.feedback=v
   else if(prefix==='include'){box.include=v;if(commit)refresh()}
 }
 root.oninput=ev=>{if(ev.target.tagName!=='SELECT'&&ev.target.type!=='checkbox')update(ev.target)}
 root.onchange=ev=>{
   const v=ev.target,key=v.name,fs=[...(v.files||[])]
   if(v.type!=='file'){
     if(key==='active'){if(sessions.has(v.value)){pick(sessions.get(v.value));show()};return}
     if(key==='sheet'){protect(async()=>{await loadTable(sourceFile(),v.value,sourceEntry(s,s.qc.ref));show(2)});return}
     return update(v,true)
   }
   if(!fs.length)return
   v.value=''
   protect(async()=>{
      if(key==='restore')return reopen(fs[0])
      if(key==='table'){await loadTable(fs[0]);show(2,t('已读取数据表。请打开质量控制核对字段。','Table read. Open Quality checks to inspect columns.'));return}
      if(key==='attachments'){
         let last
         for(let f of fs)last=await attach(s,box.files,f,/\.(svg|jpe?g|png|tiff?)$/i.test(f.name)?'figure':'other')
         show(2,t('附件已登记。','Files attached.'),last.id,false);return
      }
      if(key.startsWith('relink.')){
        const a=sourceEntry(s,key.slice(7))
        const v=new Uint8Array(await fs[0].arrayBuffer())
        requireOk(a&&await sha(v)===a.sha,'不是同一文件，校验值不同。','These file checksums differ.')
        box.files.set(a.id,v)
        if(a.id===s.qc?.ref)box.src=await readData(sourceFile(),s.qc.sheet)
        event(s,'file:reconnect',a.id)
        show(2,t('已核对并关联。','Verified and connected.'),a.id,false)
      }
   })
 }

 const handlers={
  stage:(_,k)=>show(+k),
  new:()=>{pick(session());event(s,'project:new');show(0)},
  discard:()=>{
    if(deleteCheck!==box.key){deleteCheck=box.key;warn(t('尚未下载的内容将丢失。再次点击“关闭本项目”确认。','Unsaved changes will be lost. Click Close project again to confirm.'));return}
    sessions.delete(box.key);pick([...sessions.values()].at(-1)||session());show()
  },
  demo,
  parse:()=>{
   noData();const n=parsePrompt(s)
   show(0,t('已按问题建议流程，补充字段 ','Suggested workflow. Fields filled · ')+n)
  },
  route:(_,k)=>{
    const supports=box.src&&(['clinic','harmonize','baseline'].includes(k)||k==='open/stats'||k==='open/survival')
    event(s,'open:module',k+(supports?' · '+s.qc.ref:''))
    if(!supports){location.hash='#'+k;return}
    const body=Papa.unparse({fields:box.src.fields,data:box.src.data},{quotes:true,newline:'\r\n'})
    const file=new File([body],s.qc.ref+'-active.csv',{type:'text/csv'})
    if(k.startsWith('open/'))return ctx.analyze(k.slice(5),file,s.form.question)
    sendTo(k,{file,question:s.form.question})
  },
  plan:()=>toPublication('plan'),submit:()=>toPublication('submit'),abstract:()=>toPublication('abstract'),poster:()=>toPublication('poster'),
  newRef:()=>{const a=sourceFrom(s);show(1,'',a.id,false)},
  take:()=>{
    let n=0
    for(const v of ctx.takeEvidence())if(sourceFrom(s,v))n++
    event(s,'sources:queued',n);show(1,t('已带入新记录 ','New records · ')+n)
  },
  ris:()=>save(name()+'.ris',citations(s),'application/x-research-info-systems'),
  deleteSource:(_,k)=>{
    requireOk(!s.effects.some(q=>q.evidence===k),'请先解除结果行的引文绑定。','Remove the citation from result rows first.')
    s.sources=s.sources.filter(a=>a.id!==k);event(s,'evidence:remove',k);show(1,'','',false)
  },
  profile:async(_,k)=>{const a=sourceEntry(s,k);await loadTable(getAssetFile(s,box.files,k),undefined,a);show(3)},
  download:(_,k)=>{
    const file=getAssetFile(s,box.files,k)
    requireOk(file&&/\.(csv|xlsx|tsv|txt|json|jsonl|svg|png|tif|tiff|jpe?g|zip|pdf|pptx|docx|bib|ris|nii|gz|md)$/i.test(file.name),'其他类型请从项目包中按附件编号提取。','Retrieve other file types by ID from the ZIP.')
    save(file.name,file,'application/octet-stream')
  },
  removeFile:(_,k)=>{
    requireOk(!s.runs.some(a=>a.ref===k)&&!s.effects.some(a=>a.figure===k),'仍有分析或图注需要这份文件。可导出不含附件的项目。','This file is referenced. You can export a metadata-only project.')
    if(s.qc?.ref===k){s.qc=null;box.src=null;s.form.quality='';s.choice=newProject().choice}
    box.files.delete(k);s.assets=s.assets.filter(a=>a.id!==k);event(s,'file:remove',k);show(2,'','',false)
  },
  prev:()=>{box.page--;refresh()},more:()=>{box.page++;refresh()},
  qcText:()=>{
    const a=s.qc,d=a.fields.reduce((count,r)=>count+r.missing,0)
    const line=t('共 '+a.n+' 行、'+a.fields.length+' 列，缺失 '+d+' 格，整行重复 '+a.duplicates+' 条。未自动删除记录。',a.n+' rows and '+a.fields.length+' columns. '+d+' missing cells and '+a.duplicates+' exact duplicate rows. No rows were removed automatically.')
    if(!s.form.quality.includes(line))s.form.quality=[s.form.quality,line].filter(Boolean).join('\n')
    event(s,'quality:summary',a.ref)
    show(3,t('请复核分母并补充处理决定。','Verify denominators and document decisions.'),'',false)
  },
  analyseStats:()=>{
    requireOk(sourceFile(),'请重新关联原始表。','Relink the original input file.')
    event(s,'send:stats',s.qc.ref)
    return handlers.route(null,'open/stats')
  },
  run:async()=>{
    const run=runComparison(s,box.src)
    const fig=estimatePlate(run),file=new File([fig.svg],run.id+'-intervals.svg',{type:'image/svg+xml'})
    const a=await attach(s,box.files,file,'figure',{label:run.title,caption:fig.caption,source:run.source,run:run.id})
    s.effects.at(-1).figure=a.id
    show(4,t('已计算并生成图件。可以在下方核对，然后进入解释与冻结。','Computed and plotted. Review the run below, then continue to Interpretation.'),run.id,false)
    $('.wp-step[open]')?.scrollIntoView({block:'start'})
  },
  plate:(_,k)=>{
    const a=s.assets.find(v=>v.run===k&&v.role==='figure')
    const file=getAssetFile(s,box.files,a?.id)
    save(k+'-intervals.svg',file||estimatePlate(s.runs.find(r=>r.id===k)).svg,'image/svg+xml')
  },
  csv:()=>save(name()+'-results.csv',effectTable(s),'text/csv'),
  external:()=>{
    const q={...box.runForm}
    q.source=q.source.trim()||sourceEntry(s,q.ref)?.sha||''
    requireOk(q.title.trim()&&q.methods.trim()&&q.source,'请填写名称、来源与方法。','A title, source and method are required.')
    const r=analysisRun(s,q)
    box.runForm={title:'',source:'',ref:'',methods:''}
    handlers.addEffect(null,r.id)
  },
  addEffect:(_,k)=>{
    const run=s.runs.find(v=>v.id===k)||s.runs.at(-1)
    if(run?.origin==='Welch'){
       const old=s.effects.find(v=>v.run===run.id)
       if(old)return show(5,t('已包含此比较。如需其他指标请登记另一项分析。','This estimate is present. Register another run for other measures.'),old.id)
       const a=run.result
       const row=effect(s,{run:run.id,metric:run.title,kind:'difference',n:String(a.used),unit:run.parameters.unit,level:String(a.level),...Object.fromEntries(['estimate','lo','hi','p'].map(k=>[k,k==='p'&&a.p===0?'<1e-300':Number(a[k].toPrecision(7)).toString()])),figure:s.assets.find(z=>z.run===run.id)?.id||''})
       s.effects.push(row);show(5,'',row.id);return
    }
    const a=effect(s,{run:run?.id||''});s.effects.push(a);event(s,'result:add',a.id)
    show(5,'',a.id)
  },
  removeEffect:(_,k)=>{s.effects=s.effects.filter(v=>v.id!==k);event(s,'result:exclude',k);show(5,'','',false)},
  freeze:async()=>{
    requireOk(box.review.ok,'请先完成人工复核并勾选确认。','Review the analysis and check the confirmation box.')
    await freeze(s,box.review.name,box.review.note)
    box.review.ok=false;box.review.note=''
    show(6,t('已冻结当前版本。可逐句修改并检查下方结果。','Snapshot saved. Edit and check each sentence.'))
  },
  resetLine:(_,k)=>{
    const item=draftItems(s,en())[+k];delete s.drafts[item.key];event(s,'sentence:reset',item.key);show(6,'','',false)
  },
  approve:(_,k)=>{
    const item=draftItems(s,en())[+k],review=$(number('line.'+k+'.reason')).value.trim(),person=$(number('line.'+k+'.person')).value.trim()
    requireOk(review&&person&&item.findings.length===1&&item.findings[0].id==='wording','只有纯文字变化可以记录复核，请填写代号和意见。','Only wording-only changes are reviewable. Add reviewer and rationale.')
    s.drafts[item.key]={content:item.content,signed:person,review}
    event(s,'sentence:review',item.key+' · '+person)
    show(6,'','',false)
  },
  docx:()=>{reviewRequired();save(name()+'-draft.docx',manuscriptFile(s,en()),'application/vnd.openxmlformats-officedocument.wordprocessingml.document')},
  protocol:()=>save(name()+'-protocol.txt',protocolText(s,en()),'text/plain;charset=utf-8'),
  feedback:()=>{requireOk(text(s.feedback),'请先填写反馈。','Enter feedback first.');event(s,'review:feedback',s.feedback);show(7,t('已加入操作记录。','Added to history.'),'',false)},
  save:async()=>{
    const bytes=await packageProject(s,box.files,en(),box.include)
    save(name()+'-project.zip',bytes,'application/zip')
    show(7,t('已生成项目包，建议保留一份副本以便后续复核。','ZIP prepared. Keep a copy for review.'),'',false)
  },
  fork:async(_,k)=>{
    const prev=s.snapshots[+k-1],clone=Object.assign(newProject(),structuredClone(prev.data)),files=new Map()
    clone.seq=s.seq
    for(const a of clone.assets)if(box.files.has(a.id))files.set(a.id,box.files.get(a.id))
    event(clone,'snapshot:fork',prev.digest)
    pick(session(clone,files))
    if(sourceFile())box.src=await readData(sourceFile(),clone.qc.sheet)
    show(0,t('已从冻结记录新建工作副本。','A new working copy was opened from the snapshot.'))
  }
 }
 useButtons(root,ctx,Object.fromEntries(Object.entries(handlers).map(([k,fn])=>[k,b=>protect(()=>fn(b,b.dataset.key))])))
 listenWhileMounted(root,()=>{if(root.isConnected)refresh()})
 const incoming=async v=>{
   if(v.file&&v.question&&/\.zip$/i.test(v.file.name))return reopen(v.file)
   const hasData=!!(s.form.title||s.runs.length||s.sources.length||s.assets.length)
   if(v.newProject||v.question&&hasData&&!v.run&&!v.label)pick(session())
   if(v.question&&!s.form.question)s.form.question=text(v.question)
   if(v.run){
      const rec=importRun(s,v)
      if(v.file){
         const art=await attach(s,box.files,v.file,'figure',{label:v.label,source:v.source,caption:v.stats,run:rec.id})
         for(const r of s.effects)if(r.run===rec.id)r.figure=art.id
      }
      show(4,t('已带入运行记录。请确认研究对象、质控和指标后再冻结。','Run imported. Review population, quality and estimates before freezing.'),rec.id)
   }else if(v.file&&tableFile(v.file.name)){await loadTable(v.file);show(3)}
   else if(v.file){
      const art=await attach(s,box.files,v.file,figureFile(v.file.name)?'figure':'other',{label:v.label,source:v.source,caption:v.stats||v.reading?.read})
      if(!s.form.title)s.form.title=text(v.label)
      if(!s.form.limitations)s.form.limitations=text(v.reading?.limit)
      show(2,t('已添加到当前项目。','Added to the active project.'),art.id)
   }else if(v.sources){
      const saved=v.sources.map(q=>sourceFrom(s,q)).filter(Boolean)
      event(s,'evidence:received',saved.length);show(1,t('已带入候选证据，需逐条核对。','Candidate sources added. Review each one.'),saved[0]?.id)
   }else if(v.question){parsePrompt(s);show(0)}
 }
 refresh()
 if(input)await protect(()=>incoming(input))
}
