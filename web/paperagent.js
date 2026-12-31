import {snapshot} from './publishing-reading.mjs?v=2828c03623818f'
import {paperRead} from './research-reading.mjs?v=2828c03623818f'
import {styleSheet,t,h,n,field,select,area,save,zip,table,sha,csv,parseCSV,listenWhileMounted,useButtons,asPNG,palette} from './labkit.mjs?v=2828c03623818f'
import {refs,methods,workflows,paperDemo,sampleFile,loadText,inspectPaper,collectCode,analysisFigure,analysisNote,contracts,agentFiles,planOf} from './paper-pipeline.mjs?v=2828c03623818f'
import {agreementDemo,baMeta,pefrDigest,brief,diagnosis,editor,bindReferences,compareActions,reconciliation,initRef,diffView} from './reconcile.mjs?v=2828c03623818f'
import {manuscript} from './manuscript-reader.mjs?v=2828c03623818f'
import {packageFigure,sendTo,receive} from './handoffs.mjs?v=2828c03623818f'
const initial=()=>({pages:[],name:'',hash:'',sourceText:'',repo:'',revision:'',title:'',doi:'',question:'',method:'',csv:'',code:null,demo:false,reference:null,
  analysis:null,reviewed:[],run:null,check:null,claim:'',caption:'',dataSource:'',units:'',config:null,columns:[],excerpts:false,includeOutput:false,includeData:false,step:0,plot:'auto',confirmed:false,disclosure:'',log:[],acceptanceCSV:'',acceptanceN:null,query:''})
let memory=null
const act=(key,txt,style='',value='',disabled=false)=>`<button class="lx-button ${style}" data-act="${h(key)}" data-v="${h(value)}" ${disabled?'disabled':''}>${h(txt)}</button>`
const link=(code,title)=>`<a href="${h(refs[code][1])}" target="_blank" rel="noopener noreferrer">${h(title||refs[code][0])} ↗</a>`
const upload=(key,title,note,accept,multi=false)=>`<label class="pa-file"><span><b>${title}</b><small>${h(note)}</small></span><span class="pa-add">＋</span><input type="file" data-file="${key}" aria-label="${title}" accept="${accept}" ${multi?'multiple':''}></label>`
const chip=x=>'<span class="lx-chip">'+h(x)+'</span>'
const title=(k,name,extra='')=>`<div class="lx-between"><h2><span class="pa-index">${k}</span> ${h(name)}</h2>${extra}</div>`
const option=(key,yes,label)=>`<label class="lx-check"><input type="checkbox" name="${key}" ${yes?'checked':''}> ${h(label)}</label>`
const format=v=>typeof v==='number'?Number.isInteger(v)?v.toLocaleString('en-US'):n(v,5):v==null?'—':v
const refLine=r=>r?.path?r.path+'  L'+r.line:'p. '+r.page+'  L'+r.line
const titles=()=>[t('论文与代码','Paper & code'),t('方法定位','Method mapping'),t('试跑与验证','Run & verify'),t('论文图版','Figures'),t('打包智能体','Export agent')]
const flagTexts=()=>({gpu:t('可能需要 GPU','Possible GPU runtime'),network:t('网络或外部接口','Network / API'),credentials:t('可能需要凭据','May require credentials'),execution:t('含动态执行或系统调用','Dynamic execution / process call'),input:t('有数据依赖','Data dependency'),documentation:t('安装说明','Setup notes'),large:t('文件过大，已跳过','Large, skipped'),parse:t('无法解析','Could not parse')})
const isGitHub=url=>!url||/^https:\/\/github\.com\/[A-Za-z\d_.-]+\/[A-Za-z\d_.-]+\/?$/i.test(url)&&!url.includes('..')
const inline=body=>`<aside class="pa-hint">${body}</aside>`
function refSheet(s){
 const keys=s.method?['paper','repo',methods()[s.method][4],'figure',...(s.method==='agreement'?['agreement','pefr']:[])]:['paper','repo','eq','figure']
 return `<details id="pa-methods"><summary>${t('方法来源、许可与工具包','Methods, licensing and toolkit')}</summary><div class="pa-links">${keys.map(k=>link(k)).join('')}</div>
   <p class="lx-note">${t('本平台独立实现医学分析、数值核对与制图流程。论文转工具的思路参考所列文献。上游代码和许可随兼容工具包提供。','ResearchLab implements its own medical workflows, checks and figures. The cited work informs paper-to-tool conversion. Original code and licenses are in the upstream toolkit.')}</p>
   <a download href="${sampleFile('Paper2Agent-toolkit.zip')}">${t('下载上游工具包','Download upstream toolkit')} · Paper2Skill / Paper2MCP</a></details>`
}
export async function mount(main,ctx){
 styleSheet();styleSheet('paperagent');styleSheet('concordance')
 const initialHandoff=receive('paperagent')
 let s=memory||initial()
 main.innerHTML='<div class="lx pa" translate="no"></div>'
 const root=main.firstChild,$=q=>root.querySelector(q)
 const audit=(action,description)=>{s.log.push({action,description,at:new Date().toISOString()});memory=s}
 function clearAnalysis(full=false){
   s.run=null;s.check=null;s.claim='';s.caption='';s.graph='';s.confirmed=false;if(s.reference)s.reference.reviewed=false;s.reviewed=[];s.includeOutput=false;s.includeData=false;s.plot='auto'
   if(full){s.reference=null;s.config=null;s.columns=[];s.acceptanceCSV='';s.acceptanceN=null;s.csv='';s.dataSource='';s.units=''}
 }
 function entry(){
   return `<div class="pa-columns"><section class="lx-panel pa-in">${title('01',t('读入研究材料','Source material'),s.demo?chip(t('公开方法示例','Public example')):'')}
   <p class="lx-note">${t('输入论文、脚本或两者。提取候选方法、页码、函数与依赖线索。代码只作静态读取。','Add a manuscript, source files or both. Extract candidate methods, source anchors, functions and dependencies. Code is read as text.')}</p>
   <div class="lx-grid">${upload('paper',t('选择论文','Choose paper'),s.name||'PDF · TXT · Markdown','.pdf,.txt,.md,.markdown')}
   ${upload('code',t('选择作者源码','Add author code'),s.code?s.code.inventory.length+' '+t('个文件','files'):'ZIP · PY · R · IPYNB · JL','.zip,.py,.r,.R,.rmd,.ipynb,.jl,.m,.js,.ts,.cpp,.qmd,.md,.txt,.toml,.yaml,.yml',true)}</div>
   ${area('sourceText',t('或粘贴题名、方法与结果段落','Or paste a title and sections'),s.sourceText,7,'maxlength="1000000" placeholder="'+t('粘贴方法原文，例如对年度率取自然对数后拟合线性回归…','Paste relevant methods and results…')+'"')}
   <div class="lx-grid">${field('repo',t('代码仓库地址，选填','Repository, optional'),s.repo,'placeholder="https://github.com/owner/repo" maxlength="240"')}${field('revision',t('提交版本或标签','Commit or tag'),s.revision,'maxlength="130"')}</div>
   <p class="lx-note">${t('仓库地址用于溯源。要核对代码，请从仓库下载并导入 ZIP。无需填写密钥。','The URL records provenance only. Import a repository archive for inspection. No API key needed.')}</p>
   <div class="lx-controls">${act('inspect',t('提取并定位方法','Index methods'),'lx-primary')}${act('demo',t('载入 EAPC 示例','Load EAPC example'))}${s.code?act('clearCode',t('移除代码','Remove code')):''}${act('clear',t('新建项目','New project'))}</div></section>
   <aside>
   <div class="pc-public"><div class="lx-between"><span class="lx-kicker">The Lancet　·　1986</span><span class="lx-chip">17 ${t('对读数','pairs')}</span></div>
   <h2>${t('用原论文数据复核六个数值','Check six published values')}</h2>
   <p>${t('取两种峰流量计的首次读数，对照均差、标准差和一致性界限。查看哪些差异来自中间步骤取整。','Check paired measurements, bias and agreement limits. Trace discrepancies to intermediate rounding.')}</p>
   <div class="lx-controls">${act('pefr',t('复算并核对原文','Recalculate and compare'),'lx-primary')}${link('ba',t('作者版原文','Article'))}</div></div>
   <div class="pa-example"><span>OPEN DATA   /   02</span><h2>${t('用一组公开数据试跑','Try a public dataset')}</h2>
   <p>${t('把年变化率估计方法迁移到世界银行 WDI 的中国五岁以下儿童死亡率序列。','Apply an annual trend method to China’s under-five mortality series from World Bank WDI.')}</p>
   <div class="pa-spark" data-spark></div><small>2000–2023 · SH.DYN.MORT · 24 ${t('年','years')}</small>
   ${act('demoRun',t('试跑示例并绘图','Run example and plot'),'lx-primary')}</div>
   <section class="lx-panel"><h3>${t('你将获得','What gets exported')}</h3>
   <ul><li>${t('论文页码、方法和源码位置','Page, method and source anchors')}</li><li>${t('可运行工具与正反测试','Working tools and acceptance tests')}</li><li>${t('带图源的 SVG 与复绘脚本','SVG, source values and redraw code')}</li><li>SKILL.md · MCP · SHA-256</li></ul>
   <a href="#pa-methods" data-act="credits">${t('方法依据与开源许可','References and licenses')}</a></section></aside></div>
   ${inline(t('在线模式会提取方法依据，匹配已实现的算法并进行数值测试。原作者代码仅作静态核对，未匹配的方法会留下待验证记录。','The browser locates evidence and tests supported methods. Author code is inspected as text. Unmatched methods remain explicitly unverified.'))}`
 }
 function sourceList(){
   const a=s.analysis
   const rows=[...a.anchors,...a.figures].slice(0,36).map(r=>[refLine(r),r.negative?t('否定语境','Negated'):r.name||methods()[r.method]?.[0],r.quote||r.symbol||r.path])
   return `<section class="lx-panel">
     ${title('02',t('原文与代码定位','Evidence index'),chip(a.anchors.length+' '+t('条方法线索','method clues')))}
     ${rows.length?table([t('位置','Location'),t('候选项','Candidate'),t('原文片段或代码位置','Source excerpt or location')],rows):inline(t('未定位到足够的方法线索，可手动选择或仅导出证据索引。','No direct method clue. Select manually or export the evidence index.'))}
     <div class="pa-query">${field('query',t('查找原文，按页和行定位','Search paper by page and line'),s.query,'maxlength="160"')}${act('lookup',t('定位','Find'))}</div>
     <div data-find></div>
     ${s.code?`<details open><summary>${t('源码清单与运行条件','Repository inventory and environment')}</summary><p>${s.code.inventory.length} ${t('个文件','files')} · ${s.code.functions.length} ${t('个符号','symbols')} · ${h(s.code.dependencies.slice(0,18).join(', '))}</p>
        <p>${t('许可线索','Licence clues')}　${h(s.code.licenses.map(a=>a[1]).join(' · ')||t('没有找到，请另行核对。','None found. Verify separately.'))}</p>
        ${s.code.alerts.length?table([t('需核对','Check'),t('文件','File')],s.code.alerts.slice(0,12).map(([k,f])=>[flagTexts()[f]||f,k])):''}
        ${s.code.functions.length?table([t('函数或类','Function or class'),t('位置','Source')],s.code.functions.slice(0,18).map(v=>[v.symbol,refLine(v)])):''}</details>`:''}
   </section>`
 }
 function mapping(){
    const a=s.analysis
    const known=a.ranked,found=known.includes(s.method),m=s.method&&methods()[s.method]
    return `<section class="lx-panel">${title('02',t('确认论文与研究目标','Confirm the study'))}
    <div class="lx-grid">${field('title',t('项目题名','Project title'),s.title,'maxlength="320"')}${field('doi','DOI',s.doi,'maxlength="170"')}</div>
    ${area('question',t('希望用新数据回答的问题','Question to answer with new data'),s.question,2,'maxlength="1700"')}
    <div class="lx-controls">${a.links.map(url=>isGitHub(url)?`<a target="_blank" rel="noopener noreferrer" href="${h(url)}">${h(url)} ↗</a>`:'').join('')}${s.hash?chip('SHA-256  '+s.hash.slice(0,16)):''}</div>
    </section><div class="pa-columns pa-map"><section>${sourceList()}</section>
    <aside><section class="lx-panel"><h2>${t('选择分析工具','Choose an adapter')}</h2>
      ${select('method',t('可执行方法','Runnable method'),[['',t('暂不适配，仅建证据索引','Evidence index only')],...[...known,...Object.keys(methods()).filter(k=>!known.includes(k))].map(k=>[k,(known.includes(k)?'✓  ':'')+methods()[k][0]])],s.method)}
      ${m?`<p class="pa-formula">${h(m[6])}</p><p>${h(m[5])}</p>
      <p class="lx-note">${found?t('匹配到关键词，请对照原文核对公式、估计量和参数。','Keyword match only. Confirm formula, estimand and parameters.'):t('手工选择，与原文的一致性待确认。','Manually selected. Verify equivalence.')}</p>
      <a href="#${m[3]}">${t('打开对应的完整分析板块','Open the full workbench')} →</a>`:inline(t('证据包只包含来源和复核工具。','Evidence packages include only lookup and review tools.'))}
      ${act('next',m?t('去试跑','Continue to trial'):t('整理证据包','Prepare index'),'lx-primary',m?2:4)}
     </section>
     <section class="lx-panel"><h3>${t('关联工作台','Related workbenches')}</h3>
      ${a.workflows.map(v=>{const row=workflows().find(w=>w[1]===v.key);return `<a class="pa-route" href="#${h(v.key)}">${h(row[2])} ↗<small>${h(row[3])} · ${refLine(v)}</small></a>`}).join('')||`<p class="lx-note">${t('可从完整工具库中选取方法。','Choose a method from the full library.')}</p>`}
      <a href="#tools">${t('全部工具','All tools')} →</a>
     </section></aside></div>`
 }
 function results(){
   const v=s.run
   return `<section class="lx-panel">${title('03',t('试跑结果','Trial output'),chip(v.method))}
     <h2 class="pa-estimate">${h(analysisNote(v))}</h2>
     ${diagnosis(s)}
     <div class="lx-grid lx-counts" style="--n:4">${Object.entries(v.metrics).slice(0,8).map(([k,x])=>`<div class="lx-stat"><small>${h(k)}</small><b>${h(format(x))}</b></div>`).join('')}</div>
     ${table(v.columns,v.rows.slice(0,16).map(row=>row.map(format)))}
     <p class="lx-note">${h(t('前 16 行预览，完整结果请下载。','Preview of up to 16 rows. Download for full results.'))} ${h(v.note)}</p>
     <div class="lx-controls">${act('next',t('生成论文图版','Prepare figure'),'lx-primary','3')}${act('table',t('导出结果表','Export table'))}${act('json',t('完整结果 JSON','Results JSON'))}</div>
   </section>${editor(s)}`
 }
 function trial(){
   const m=methods()[s.method],c=s.check,mode=s.method==='adjust'
   if(!m)return inline(t('请先选择分析方法。','Select an analysis method.'))
   const cols=mode?s.columns:m[1].split(',')
   return `<div class="pa-columns"><section class="lx-panel">${title('03',m[0],link(m[4]))}
    <p>${h(m[5])}</p>
    ${s.method==='agreement'?select('multiplier',t('一致性界限的标准差倍数','SD multiplier for agreement limits'),[['1.96',t('1.96 · 正态分布 95% 参考','1.96 · Normal 95% reference')],['2',t('2 · 1986 年论文近似','2 · 1986 approximation')]],s.config?.multiplier??1.96):''}
    ${mode?`<div class="lx-info">${s.config?h(t('已绑定调整方案，主模型','Linked adjustment plan, primary model')+' '+s.config.primary+' · '+s.config.exposure+' → '+s.config.outcome):t('请先到分层回归页面确认暴露、结局、调整层和主模型，再将试跑结果带回。','Define exposure, outcome, blocks and primary model in the adjustment workbench and return with the fitted analysis.')}</div>${act('adjust',t('打开分层调整方案','Open adjustment plan'),'lx-primary')}`:''}
    ${cols?.length?`<p class="pa-formula">${h(cols.join(', '))}</p>`:''}
    ${upload('data',t('导入去标识化数据','Import de-identified observations'),'CSV · TSV · ≤ 5 MB','.csv,.tsv,.txt')}
    ${area('csv',t('数据，第一行为列名','Data with headers'),s.csv,8,'maxlength="5000000" spellcheck="false" placeholder="'+h(cols.join(','))+'"')}
    <div class="pa-mapfields" data-mapper></div>
    ${field('dataSource',t('数据来源、版本与队列','Source, version, cohort'),s.dataSource,'maxlength="500"')}
    <div class="lx-controls">${act('run',t('自检并分析','Verify and run'),'lx-primary')}${mode?'':act('control',t('载入合成测试表','Use test fixture'))}${act('template',t('空白表头','Blank header'))}</div>
   </section><aside><section class="lx-panel"><h3>${t('验证记录','Verification')}</h3>${c?`<p>${chip(t('正反例通过','Controls passed'))}</p>
       ${table([t('基准测试','Benchmark'),t('值','Value')],[[t('理论值','Expected'),format(c.expected)],[t('计算值','Actual'),format(c.actual)],[t('错误数据','Invalid input'),t('已拦截','Rejected')]])}
       <p class="lx-note">${h(c.code_version)} · ${h(s.run?.input_sha256.slice(0,16)||'')}</p>`:`<p class="lx-note">${t('每次运行先校验已知答案，再确认错误输入会被拒绝。不会把试跑通过当作已复现论文。','Each run checks a known numerical answer and rejects invalid input. A successful trial does not reproduce the article.')}</p>`}
       ${act('self',t('仅运行工具自检','Run controls only'))}</section>
       <section class="lx-panel"><h3>${t('报告边界','Scope')}</h3><p>${h(s.disclosure)}</p>
       ${s.method==='agreement'?`<div class="pa-links">${link('ba')}${link('pefr')}${s.demo==='pefr'?`<a download href="${sampleFile('pefr.csv')}">CSV</a>`:''}</div>`:''}
       ${s.demo===true?`<a target="_blank" rel="noopener noreferrer" href="https://data.worldbank.org/indicator/SH.DYN.MORT">WDI · UN IGME ↗</a>`:''}
       <a class="pa-route" href="#${m[3]}">${t('进一步分析','Further analysis')} →</a></section>
   </aside></div>${s.run?results():''}`
 }
 function fig(){
   const r=s.run
   const opts=[['auto',t('双栏组图 · 183 mm','Two-column · 183 mm')],['column',t('单栏双图 · 89 mm','Stack first two · 89 mm')],...r.panels.map((o,i)=>['single:'+i,t('单图','Single')+' '+String.fromCharCode(97+i)+' · '+o.title])]
   s.graph=analysisFigure(r,s.plot)
   return `<section class="lx-panel">${title('04',t('图版与论证','Figure and claim'),link('figure'))}
   <div class="lx-grid">${field('claim',t('这张图支持的主要发现','Finding supported by the figure'),s.claim,'maxlength="500"')}${field('units',t('测量单位、分母与时间点','Units, denominator and timing'),s.units,'maxlength="280"')}</div>
   <div class="lx-between">${select('plot',t('排版模板','Figure layout'),opts,s.plot)}
   <div class="lx-controls">${act('svg','SVG')}${act('png','PNG · 600 ppi')}${act('figstudio',t('精调组图','Figure studio'))}${act('roadmap',t('图形摘要','Graphical abstract'))}${act('poster',t('放入海报','Send to poster'))}</div></div>
   ${brief(s)?`<div class="pc-banner" data-brief><span>${h(brief(s))}</span>${act('reviewRef',t('查看逐项差异','Review differences'))}</div>`:''}
   <div class="lx-chart pa-chart ${s.plot==='auto'?'':'thin'}">${s.graph}</div>${paperRead(s,analysisNote(r),methods()[s.method][6])}
   ${area('caption',t('图注草稿，需核对独立样本数、区间与统计方法','Caption draft. Check independent N, intervals and tests.'),s.caption,3,'maxlength="2000"')}
   <div class="lx-controls">${act('next',t('检查并生成智能体','Review and build agent'),'lx-primary','4')}${act('table',t('下载结果 CSV','Download table'))}${act('redraw',t('复绘源文件','Redraw files'))}</div>
   <p class="lx-note">${t('图形采用全站配色。相同数据使用相同估计量。仅更改版式不会重新拟合。请按目标期刊核对字体与图注。','Charts use the shared palette. Layout changes do not refit the analysis. Check the target journal for typography and legend requirements.')}</p></section>
   ${results()}`
 }
 function output(){
    return `<div class="pa-columns"><section class="lx-panel">
    ${title('05',t('方法与报告核查','Reporting review'),link(s.method?methods()[s.method][4]:'eq'))}
    <p>${h(s.title)}</p>
    ${s.run?`<div class="pa-estimate">${h(analysisNote(s.run))}</div>`:inline(t('只生成证据检索和报告核查工具。','Lookup and review tools only.'))}
    ${s.run?diffView(s):''}
    <div class="pa-list">${contracts(s.method).map((k,i)=>option('review-'+i,s.reviewed[i],k)).join('')}</div>
    ${area('disclosure',t('偏差、未完成项与复核备注','Deviations and outstanding checks'),s.disclosure,4,'maxlength="5000"')}
    <div class="lx-controls">${act('plan',t('研究清单 JSON','Review JSON'))}${act('notes',t('导出来源记录','Source log'))}</div>
    </section><aside><section class="lx-panel"><h2>${s.method?t('可执行工具包','Executable agent'):t('证据索引包','Evidence package')}</h2>
    <p class="pa-formula">describe_study<br>locate_evidence<br>reporting_plan${s.method?'<br>verify_adapter<br>run_analysis<br>check_reference':''}</p>
    <div class="pa-list">${option('excerpts',s.excerpts,t('包含短原文及图表线索','Include short evidence excerpts'))}
    ${s.run?option('includeOutput',s.includeOutput,t('带结果、图和复绘脚本，可能含单行测量','Include results and plots. May contain row-level values.'))+option('includeData',s.includeData,t('随包带入输入表，可能含敏感数据','Include input table. May contain sensitive data.')):''}</div>
    <p class="lx-note">${t('不包含完整论文或导入的代码。清单可能包含列名、文件名和研究标签。分享前请核对内容。','The full paper and imported code are excluded. Review file names, field names and study labels before sharing.')}</p>
    ${act('build',t('导出 Skill 与 MCP','Export skill & MCP'),'lx-primary')}
    <p class="lx-note">${t('本地服务使用 Python 3.12 与 stdio。下载包提供单元测试和官方验证命令。','The local service uses Python 3.12 and stdio. A test suite and the official verifier command are included.')}</p>
    <a href="#pa-methods" data-act="credits">${t('查看兼容工具与许可','Compatible tools and licenses')}</a>
    </section></aside></div>
    <section class="lx-panel"><h3>${t('任务记录','Activity log')}</h3>${table([t('时间','Time'),t('步骤','Stage'),t('说明','Detail')],s.log.slice(-14).map(v=>[v.at.slice(0,19),v.action,v.description]))}</section>`
 }
 function mapper(){
   const area=$('[data-mapper]')
   if(!area||!s.csv||s.method==='adjust')return
   try{
      const expected=methods()[s.method][1].split(','),keys=Object.keys(parseCSV(s.csv,{preview:1})[0]||{})
      if(!keys.length||expected.every(k=>keys.includes(k)))return
      area.innerHTML=`<p class="lx-note">${t('将数据列映射到输入格式。请确认单位、方向和数值含义。','Map columns. Check units and direction before applying.')}</p><div class="lx-grid">${expected.map((k,i)=>select('map-'+i,k,keys.map(k=>[k,k]),keys.includes(k)?k:keys[i])).join('')}</div>${act('map',t('应用映射','Apply mapping'))}`
   }catch{area.innerHTML=''}
 }
 async function spark(){
    const d=$('[data-spark]')
    if(!d)return
    try{
      const rows=parseCSV(await loadText('eapc-public.csv'))
      if(!d.isConnected)return
      const y=rows.map(x=>+x.rate),tx=i=>16+i*226/(y.length-1),ty=v=>84-v*1.72
      d.innerHTML=`<svg viewBox="0 0 260 105" aria-label="SH.DYN.MORT  2000–2023"><g stroke="#d7eaef" opacity=".18">${[20,51,84].map(y=>`<path d="M16 ${y}h226"/>`).join('')}</g><path d="M${y.map((v,i)=>[tx(i),ty(v)].join(' ')).join('L')}" stroke="#bfceff" stroke-width="1.8" fill="none"/>${y.map((v,i)=>`<circle cx="${tx(i)}" cy="${ty(v)}" r="2.2" fill="#f3f7ff"><title>${h(rows[i].year)} · ${v}</title></circle>`).join('')}<g fill="#e3eff2" font-size="9"><text x="15" y="100">2000</text><text x="242" y="100" text-anchor="end">2023</text><text x="30" y="16">${y[0]}‰</text><text x="228" y="${ty(y.at(-1))-8}" text-anchor="end">${y.at(-1)}‰</text></g></svg>`
    }catch{}
 }
 function render(){
    memory=s
    const available=[true,!!s.analysis,!!s.analysis&&!!s.method,!!s.run,!!s.analysis&&(!s.method||!!s.run)]
    if(!available[s.step])s.step=s.analysis?1:0
    root.innerHTML=`<div class="lx-head"><div><div class="lx-kicker"><a href="#tools">ResearchLab</a>　 /　${t('研究智能体','Research agent')}</div>
    <h1>${t('论文复现与分析','Paper replication and analysis')}</h1><small>${t('让研究方法可以被查证、试跑和重复使用。','Trace a method to its source, test it and reuse it.')}</small></div>
    <div class="lx-controls"><a href="#tools">${t('工具库','Methods')} ↗</a>${act('clear',t('新建','New'))}</div></div>
    <div class="pa-steps">${titles().map((txt,i)=>act('next','0'+(i+1)+'  '+txt,i===s.step?'here':'',i,!available[i])).join('')}</div>
    ${s.demo==='pefr'&&s.step?inline(t('原始读数取自作者版表 1，采用首对测量和 2 SD 近似。所示原文信息为核对笔记。','Table 1 first measurement pairs, with the original 2 SD approximation. Source notes are condensed for verification.')+'　'+link('ba')+'　'+link('pefr')):''}
    ${s.demo===true&&s.step?inline(t('示例将 EAPC 用于公开 WDI 序列。无原论文代码，不能据此宣称复现论文。','This method transfer uses public WDI data. No author implementation was run.')):''}
    ${[entry,mapping,trial,fig,output][s.step]()}
    <div class="lx-between pa-footer"><div>${s.step?act('next',t('返回上一步','Previous'),'',s.step===4&&!s.method?1:s.step-1):''}</div>${refSheet(s)}</div>`
    if(s.step===0)spark()
    if(s.step===2)mapper()
 }
 function go(i){
   s.step=Number(i);render()
   if(root.getBoundingClientRect().top<-40)root.scrollIntoView({block:'start',behavior:'instant'})
 }
 async function index(){
   if(!s.pages.length&&s.sourceText.trim())s.pages=s.sourceText.split('\f')
   if(!s.pages.join('').trim()&&!s.code)throw Error(t('请先导入论文或代码。','Import a paper or source files.'))
   if(!isGitHub(s.repo.trim()))throw Error(t('请填写 GitHub 仓库根地址或留空。','Enter a GitHub repository root or leave blank.'))
   if(!s.hash)s.hash=await sha(s.pages.join('\f')||JSON.stringify(s.code.inventory))
   s.analysis=inspectPaper(s.pages,s.code)
   s.title=s.analysis.title||s.name||s.code?.inventory[0]?.name||'ResearchLab'
   if(!s.repo)s.repo=s.analysis.links.find(isGitHub)||''
   s.doi=s.analysis.doi||'';s.question=s.analysis.fields.question||''
   clearAnalysis(true);s.method=s.analysis.ranked[0]||''
   s.disclosure=t('方法候选来自文本和静态代码线索。尚未独立验证与作者实现等价。','Methods use text and static code clues. Author-code equivalence has not been independently verified.')
   audit('Index',s.analysis.anchors.length+' anchors · '+(s.code?.inventory.length||0)+' source files')
   go(1)
 }
 async function demo(run){
   s=initial();s.sourceText=paperDemo();s.demo=true
   await index()
   s.csv=await loadText('eapc-public.csv')
   s.reference={...initRef(),basis:'transfer'}
   s.method='eapc';s.dataSource='World Bank WDI · UN IGME · SH.DYN.MORT · China 2000–2023 (CC BY 4.0)';s.units=t('每千活产','per 1,000 live births')
   s.disclosure=t('公开 WDI 率序列上的独立方法迁移。模型区间未传播来源估计的不确定性。','Independent WDI illustration. Model intervals exclude source-estimate uncertainty.')
   if(run){await compute();s.includeOutput=true;go(3)}
   else render()
 }
 async function pefr(){
   const csv=await loadText('pefr.csv')
   if(await sha(csv)!==pefrDigest)throw Error(t('示例数据校验失败。','The PEFR data digest changed.'))
   s=initial();s.sourceText=agreementDemo();s.demo='pefr'
   await index()
   Object.assign(s,baMeta(),{csv})
   await compute();s.includeOutput=true;go(3)
   audit('PEFR','Table 1 / 17 independent pairs / selected values only')
 }
 async function compute(){
   if(!s.csv.trim()||!s.method)throw Error(t('请提供试跑数据。','Supply trial data.'))
   if(s.method==='adjust'&&!s.config)throw Error(t('请先绑定分层调整方案。','Link the adjustment plan first.'))
   if(s.csv.length>5000000)throw Error(t('限 5 MB 文本。','Up to 5 MB of text.'))
   const result=await ctx.api('paperagent/run',{csv:s.csv,method:s.method,config:s.config})
   s.run=result.result;s.check=result.check;s.confirmed=false
   if(!s.reference)s.reference=initRef()
   s.reference.reviewed=false
   if(s.demo==='pefr'&&s.run.input_sha256!==pefrDigest){s.demo=false;s.reference.basis='transfer'}
   s.claim=analysisNote(s.run);s.caption=[s.claim,methods()[s.method][6],s.units,s.dataSource].filter(Boolean).join(' · ')
   s.includeOutput=!!s.demo;s.includeData=false
   audit('Verify',s.method+' · expected '+s.check.expected+' · '+s.check.passed)
   audit('Run',s.run.n+' rows · '+s.run.input_sha256.slice(0,16))
   render()
 }
 async function receiveFile(key,files){
   if(!files.length)return
   const f=files[0]
   if(key==='paper'){
      const a=await manuscript(f)
      s.pages=a.pages;s.hash=a.hash;s.sourceText='';s.name=a.source+' · '+a.pages.length+' p.';s.demo=false
      s.analysis=null;clearAnalysis(true)
   }else if(key==='code'){
      s.code=await collectCode(files);s.analysis=null;s.demo=false;clearAnalysis(true)
   }else{
      if(f.size>5000000)throw Error(t('文件不能超过 5 MB。','Use a file up to 5 MB.'))
      const txt=await f.text();clearAnalysis();s.csv=txt;if(s.config?.show_pefr){s.config={multiplier:s.config.multiplier};s.reference={...initRef(),basis:'transfer'}}s.demo=false;s.units='';s.dataSource=f.name
   }
   render()
 }
 root.addEventListener('change',ev=>{
   const input=ev.target,key=input.name
   if(input.type==='file'){
     const files=Array.from(input.files)
     input.value=''
     return ctx.work(t('正在读取本地文件','Reading local files'),()=>receiveFile(input.dataset.file,files))
   }
   if(key==='multiplier'){s.config={...s.config,multiplier:+input.value};clearAnalysis();render();return}
   if(key==='method'){if(s.method!==input.value){clearAnalysis(true);s.method=input.value;s.demo=false;render()}}
   if(key==='plot'){s.plot=input.value;render()}
   if(key==='csv'){mapper()}
   if(input.type==='checkbox'){
      if(key.startsWith('review-'))s.reviewed[+key.slice(7)]=input.checked
      if(['excerpts','includeData','includeOutput'].includes(key))s[key]=input.checked
   }
 })
 root.addEventListener('input',ev=>{
   const a=ev.target,k=a.name
   if(!['title','doi','repo','revision','sourceText','csv','question','query','dataSource','claim','caption','units','disclosure'].includes(k))return
   s[k]=a.value
   if(k==='sourceText'){s.hash='';s.pages=[];s.demo=false;s.name='';s.analysis=null;clearAnalysis(true)}
   if(['repo','revision'].includes(k)){s.analysis=null;s.demo=false;clearAnalysis(true)}
   if(k==='csv'){const wasRun=!!s.run;clearAnalysis();s.demo=false;if(s.config?.show_pefr){s.config={multiplier:s.config.multiplier};s.reference={...initRef(),basis:'transfer'}}if(wasRun){const q=$('.pa-estimate')?.closest('.lx-panel');if(q)q.hidden=true;const z=$('[data-compare]');if(z)z.hidden=true}
      const d=$('[data-mapper]');if(d)d.innerHTML=''
   }
 })
 const wrap=(name,action)=>()=>ctx.work(name,action)
 bindReferences(root,()=>s)
 useButtons(root,ctx,{
   ...compareActions(()=>s,render),
   pefr:wrap(t('复算指定数值','Verifying reported values'),pefr),
   reviewRef:()=>{$('[data-compare]')?.scrollIntoView({block:'start'})},
   credits:()=>{const d=$('#pa-methods');d.open=true;d.scrollIntoView({block:'center'})},
   inspect:wrap(t('索引方法与来源','Indexing sources'),index),
   clear:()=>{s=initial();render()},
   clearCode:()=>{s.code=null;s.analysis=null;s.demo=false;clearAnalysis(true);render()},
   demo:()=>demo(false),demoRun:wrap(t('校验 EAPC 并拟合年度趋势','Checking the EAPC trend'),()=>demo(true)),
   next:b=>go(b.dataset.v),
   lookup:()=>{
      const q=s.query.trim().toLowerCase()
      if(!q)throw Error(t('请先填写定位词。','Enter a keyword.'))
      const found=[]
      for(const [i,page] of s.pages.entries()){
         for(const [j,text] of page.split(/\r?\n/).entries()){
           const start=text.toLowerCase().indexOf(q)
           if(start>=0)found.push(['p. '+(i+1)+' L'+(j+1),text.slice(Math.max(0,start-88),start+q.length+105)])
           if(found.length===25)break
         }
         if(found.length===25)break
      }
      $('[data-find]').innerHTML=found.length?table([t('位置','Anchor'),t('原句','Source')],found):inline(t('没有匹配。','No matches.'))
   },
   adjust:()=>{memory=s;sendTo('adjust',{paper:true,question:s.question,csv:s.config?s.csv:'',config:s.config})},
   control:wrap(t('校验测试用例','Checking fixture'),async()=>{
      const r=await ctx.api('paperagent/run',{method:s.method,test:true})
      clearAnalysis();s.check=r;s.csv=r.test_csv;s.demo=false;s.reference={...initRef(),basis:'benchmark'};if(s.config?.show_pefr)s.config={multiplier:s.config.multiplier};s.dataSource=t('合成测试数据，仅用于自检','Synthetic test fixture');s.units='';render()
   }),
   self:wrap(t('运行正反测试','Running controls'),async()=>{s.check=await ctx.api('paperagent/run',{method:s.method,test:true});audit('Controls',s.method+' '+s.check.passed);render()}),
   run:wrap(t('校验输入与试跑数据','Verifying and executing the method'),compute),
   map:()=>{
      const keys=methods()[s.method][1].split(','),fields=keys.map((_,i)=>$('[name="map-'+i+'"]').value)
      if(fields.length!==new Set(fields).size)throw Error(t('不同角色不能映射到同一列。','Select a different column per field.'))
      const data=parseCSV(s.csv)
      const text=[keys.join(','),...data.map(r=>fields.map(k=>{const v=r[k].trim();if(!v||!Number.isFinite(Number(v))||v.includes(','))throw Error(t('数据含空值或非数值，请先整理。','Resolve missing or non-numeric values.'));return v}).join(','))].join('\n')
      clearAnalysis();s.csv=text;s.demo=false;if(s.config?.show_pefr){s.config={multiplier:s.config.multiplier};s.reference.basis='transfer'}audit('Map',keys.map((k,i)=>k+' ← '+fields[i]).join(' · '));render()
   },
   template:()=>save('columns.csv',(s.method==='adjust'?s.columns:methods()[s.method][1].split(',')).join(',')+'\n','text/csv'),
   json:()=>save('analysis.json',JSON.stringify(s.run,null,2),'application/json'),
   table:()=>save('estimates.csv',csv([s.run.columns,...s.run.rows]),'text/csv'),
   plan:()=>save('paper.json',JSON.stringify(planOf(s),null,2),'application/json'),
   notes:()=>save('actions.csv',csv([['Timestamp','Stage','Details'],...s.log.map(v=>[v.at,v.action,v.description])]),'text/csv'),
   svg:()=>save('paper-figure.svg',s.graph,'image/svg+xml'),
   png:wrap(t('生成高分辨率图版','Rendering'),async()=>save('paper-figure.png',await asPNG(s.graph,s.plot==='auto'?4323:2102),'image/png')),
   redraw:async()=>save('figure-sources.zip',zip({'figure.svg':s.graph,'figure-data.json':JSON.stringify({panels:s.run.panels,colors:palette(),claim:s.claim,units:s.units}),'redraw.py':await loadText('redraw.py.txt'),'caption.txt':s.caption}),'application/zip'),
   figstudio:()=>sendTo('figstudio',{figures:s.run.panels.map((v,i)=>({...packageFigure(analysisFigure(s.run,'single:'+i,false),v.title,s.dataSource,JSON.stringify(v),i===0?analysisNote(s.run):'',snapshot(paperRead({...s,plot:'single:'+i},analysisNote(s.run),methods()[s.method][6]))),caption:v.caption||[v.xlabel,v.ylabel,s.units].filter(Boolean).join(' · ')})),title:s.title,claim:s.claim,note:[s.caption,brief(s),s.disclosure].filter(Boolean).join('\n')}),
   roadmap:()=>sendTo('roadmap',{mode:'abstract',...packageFigure(s.graph,s.caption,s.dataSource,'','',snapshot(root)),project:{title:s.title,question:s.question,takeaway:s.claim,results:analysisNote(s.run),methods:methods()[s.method][6],limits:[brief(s),s.disclosure].filter(Boolean).join(' · '),sources:[s.dataSource,s.doi].filter(Boolean).join(' / ')}}),
   poster:()=>sendTo('poster',{...packageFigure(s.graph,s.caption,s.dataSource,'','',snapshot(root)),project:{title:s.title,question:s.question,takeaway:s.claim,results:analysisNote(s.run),methods:methods()[s.method][6],limits:[brief(s),s.disclosure].filter(Boolean).join(' · '),sources:[s.dataSource,s.doi].filter(Boolean).join(' / ')}}),
   build:wrap(t('构建可重复调用的智能体','Building a reusable agent'),async()=>{
      if(!s.title.trim())throw Error(t('请先设置研究标题。','Supply a project title.'))
      if(!isGitHub(s.repo.trim()))throw Error(t('请核对仓库地址。','Verify the repository URL.'))
      const files=await agentFiles(s);save('ResearchLab-Research-Agent-'+(s.method||'index')+'.zip',zip(files),'application/zip')
      audit('Package',Object.keys(files).length+' files · '+(s.method||'index'));render()
   })
 })
 if(initialHandoff?.result){
    const v=initialHandoff
    if(!s.analysis||!v.fromPaper){
       s=initial();s.analysis=inspectPaper([v.question||'Sequential adjustment for prespecified covariates.'],null);s.title=v.question||t('分层调整研究','Sequential adjustment');s.question=v.question||''
    }
    Object.assign(s,{reference:initRef(),method:'adjust',run:v.result,check:v.check,config:v.config,columns:v.columns,csv:v.csv,acceptanceCSV:v.synthetic,acceptanceN:v.syntheticN,claim:analysisNote(v.result),caption:v.caption||analysisNote(v.result),disclosure:v.disclosure,step:3,plot:'auto',dataSource:v.source,includeOutput:false,includeData:false,demo:false,reviewed:[]})
    audit('Linked adjustment',v.result.plan_sha256.slice(0,12))
 }
 render()
 listenWhileMounted(root,render);listenWhileMounted(root,()=>{if(s.step===3)render()},'lab-palette')
}
