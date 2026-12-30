import {h,t,english,field,area,parseCSV,save,table,styleSheet,listenWhileMounted,useButtons} from './labkit.mjs?v=c77bdc12ec2592'
import {control as b,hint,sources} from './analysis-plate.mjs?v=c77bdc12ec2592'
import {protocols} from './protocol-store.mjs?v=c77bdc12ec2592'
import {withFigures} from './reading-visual.mjs?v=c77bdc12ec2592'
import {makeWorkflow,compareRecords} from './skill-flows.mjs?v=c77bdc12ec2592'
import {sendTo,packageFigure} from './handoffs.mjs?v=c77bdc12ec2592'
import {dec} from './figure-reading.mjs?v=c77bdc12ec2592'
const zipURL=new URL('./vendor/ResearchLab-Figure-Tools.zip',import.meta.url).href
const example='key,source,reported\nGroup A / n,325,325\nGroup B / n,288,288\nEstimate,-0.1521,0.152\nLower,-0.2641,-0.264\nUpper,-0.0401,-0.04'
export async function mount(main,ctx){
 styleSheet();styleSheet('clinical-art')
 const root=document.createElement('div');root.className='lx sk-work';root.setAttribute('translate','no');main.replaceChildren(root)
 const $=x=>root.querySelector(x)
 const [db,flows]=await Promise.all([protocols(),fetch(new URL('./skill-map.json',import.meta.url)).then(r=>r.json())])
 if(!root.isConnected)return
 const state={draft:example,tol:'0.0005',custom:{},audit:null}
 const lang=()=>english()?1:0,strings=()=>[t('绘图流程','Figure workflows'),t('核对论文数字','Verify estimates'),t('技能与 MCP','Skills & MCP')]
 let page=0,pick=1,diagram=null
 const url=k=>k.split('/').at(-1)
 const name=k=>db.names[url(k)]?.[lang()]||k
 const controls=()=>`<a class="lx-button lx-primary" href="${h(zipURL)}" download>${t('下载技能和 MCP','Skills & MCP ZIP')} ↓</a>`
 const talk=()=>flows[pick],customKey=()=>talk().key+'-'+lang()
 function content(){
   const d=talk(),uid=lang(),r=d.routes,k=url(r[0])
   diagram=makeWorkflow(d.key,state.custom[customKey()])
   return `<div class="sk-side"><nav aria-label="${t('绘图工作流','Figure workflows')}">${flows.map((x,i)=>`<button data-act="pick" data-i="${i}" aria-pressed="${i===pick}"><span>${String(i+1).padStart(2,'0')}</span><span>${h(x.title[uid])}<small>${h(x.key)}</small></span></button>`).join('')}</nav>
   <section class="lx-panel sk-case"><div class="lx-between"><small class="lx-kicker">${t('用途','Workflow')}　/　${String(pick+1).padStart(2,'0')}</small><a href="${h(d.repo)}" target="_blank" rel="noopener noreferrer">${h(d.key)} ↗</a></div>
   <h2>${h(d.title[uid])}</h2><p>${h(d.purpose[uid])}</p>
   <div class="sk-links">${r.map((route,j)=>`<a href="#${h(route)}"><div class="sk-link-icon">${window.labPlate?.(url(route))||''}</div><small>0${j+1}</small><b>${h(name(route))} →</b></a>`).join('')}</div>
   <div class="sk-target"><b>${t('可交付内容','Outputs')}</b><p>${h(d.output[uid])}</p>
   <b>${t('作者复核','Author check')}</b><p>${h(d.review[uid])}</p></div>
   <div class="lx-controls">
     <a class="lx-button lx-primary" href="#${h(r[0])}">${t('进入工作流','Open workflow')} →</a>
     ${b('check',t('检查清单','Checklist'))}
     ${b('plan',t('导出流程单','Save worksheet')+' ↓')}
   </div>
   ${diagram?`<div class="sk-diagram"><h3>${t('编辑示意图源稿','Edit diagram source')}</h3><div class="lx-grid" style="--n:2">${diagram.texts.map((q,i)=>field('node'+i,t('节点 ','Node ')+(i+1),q,'maxlength="20"')).join('')}</div>
   <div data-preview></div>
   <div class="lx-controls">${b('draw','draw.io ↓',true)}${b('svg','SVG ↓')}${b('pdf','PDF ↓')}${b('studio',t('送入组图','Use in figure studio')+' →')}${b('defaults',t('重置','Reset'))}</div>
   <div data-guide></div></div>`:''}
   <div class="sk-source"><small>${t('参考上方开放项目的工作思路。此处运行 ResearchLab 的实现，项目链接仅供查阅。','These are ResearchLab implementations. The repository link above is a design reference.')}</small>
   ${sources((db.catalog[k]?.refs||[]).slice(0,4).map(i=>db.references[i]).filter(Boolean))}</div></section></div>`
 }
 function checker(){
   return `<section class="lx-panel sk-compare"><h2>${t('结果表与文稿逐项对照','Match results to the manuscript')}</h2>
   <p>${t('每行一个指标。把结果表原值填在 source，文稿数值填在 reported，要求分母、单位和效应尺度一致。示例中故意颠倒了估计值符号。','Use one row per measure. Place original results in source and manuscript values in reported on the same scale. The example reverses one sign.')}</p>
   ${area('draft',t('CSV 或制表符文本，保留首行字段名','CSV or tab-separated text. Keep headers.'),state.draft,7,'spellcheck="false"')}
   <div class="lx-controls">${field('tol',t('绝对容差','Absolute tolerance'),state.tol,'type="number" min="0" step="any"')}${b('compare',t('核对数值','Check values'),true)}${b('reset',t('恢复示例','Reset example'))}</div>
   <div data-table></div></section>
   <section class="lx-panel"><h3>${t('四段文字有各自的依据','From chart to four short sections')}</h3>
    <p>${t('图注说明看什么，解读列出可核查的读数，结论限定到本次分析，边界提示设计和外推限制。依据来自当前结果和图层。仅有图片时，不从像素猜测统计量。','Legends describe the marks. Readings report linked values. Conclusions stay within the analysis. Limitations identify assumptions and generalisability. A standalone image cannot supply missing statistics.')}</p>
    <div class="lx-controls"><a href="#reading">${t('打开图注集','Figure notebook')} →</a>${b('standards',t('图表解读核查表','Reporting checklist'))}</div>
    ${sources(['text','acl','olli','alt','statjs'].map(k=>db.references[k]))}</section>`
 }
 function mcp(){
   return `<section class="lx-panel"><div class="lx-between"><h2>${t('本地工具与开放项目','Local tools and open-source projects')}</h2>${controls()}</div>
   <p>${t('网页可独立运行。另附 10 份 ResearchLab 工作流、6 个本地 stdio 工具、示例和协议测试，可供支持 MCP 的客户端调用。','The web tools run independently. The package adds 10 ResearchLab workflows, 6 local stdio tools, examples and protocol tests for compatible MCP clients.')}</p>
   ${table([t('接口','Tool'),t('用途','Purpose'),t('输入','Input')],[
    ['list_workflows',t('查询工作流及模块','List workflows and modules'),'lang'],
    ['figure_workflow',t('获取任务、交付物和复核要点','Workflow, outputs and review prompts'),'skill, lang'],
    ['reporting_checklist',t('读取模块的清单与文献','Method checklist and references'),'module, lang'],
    ['draft_effect_reading',t('根据给定点估计和 95% CI 生成初稿','Read a supplied estimate and 95% CI'),'title, contrast, metric, estimate, lower, upper, n'],
    ['compare_estimates',t('按名称和绝对容差核对数值','Compare named values with tolerance'),'evidence, reported, absolute_tolerance'],
    ['review_revision',t('检查数字变动、模拟标记和过强表述','Check numeric edits and strong claims'),'original, revision, simulated']])}
   <details><summary>${t('在自己的 MCP 客户端使用','Set up in your own MCP client')}</summary>
   <p>${t('解压后进入 mcp 目录。使用独立 Python 环境安装固定版本的官方 SDK 并执行自检。将 example.config.json 里的两处路径替换为解释器和 server.py 的绝对路径。','Extract the archive. In mcp, use an isolated Python environment to install the pinned SDK and run the checks. Set absolute interpreter and server.py paths in example.config.json.')}</p>
   <pre>python -m pip install -r requirements.txt
python review-check.py</pre>
   ${hint(t('安装依赖时需要联网。服务器仅使用本地标准输入输出。客户端可能连接外部服务，请只传获准共享的去标识汇总值。','Dependency installation requires internet access. The server uses local stdio. Clients may contact external services. Use approved de-identified summaries only.'),true)}
   </details>
   <div class="lx-controls"><a href="#paperagent">${t('从论文创建专用分析工具','Build an analysis tool from a paper')} →</a><a href="#standards">${t('模块核查与依据','Module checklists')} →</a></div></section>
   <section class="lx-panel"><h3>${t('实现与参考','Implementation and references')}</h3>
   <p>${t('统计摘要使用 simple-statistics，Word 导出使用 docx。MatplotAlt、Olli 和图表文本研究提供设计参考。只在点击链接后打开外部网站。','Summaries use simple-statistics and Word export uses docx. MatplotAlt, Olli and chart-to-text research inform the design. External sources open only on request.')}</p>
   ${sources([['simple-statistics','https://github.com/simple-statistics/simple-statistics'],['docx','https://github.com/dolanmiu/docx'],['MCP Python SDK','https://github.com/modelcontextprotocol/python-sdk'],...['text','acl','olli','alt'].map(k=>db.references[k])])}
   <div class="sk-repos">${flows.map(q=>`<a href="${h(q.repo)}" target="_blank" rel="noopener noreferrer">${h(q.key)} ↗</a>`).join('')}</div>
   <small>${t('第三方仓库各有许可和运行条件。下载包只含本平台自编流程及接口，不自动安装这些仓库或调用付费模型。','Each upstream project has its own licence and runtime. This package contains our own workflows and tools and does not install external skills or call paid models.')}</small></section>`
 }
 function updateChart(){
   if(!diagram||page!==0)return
   $('[data-preview]').innerHTML=diagram.svg
   $('[data-guide]').innerHTML=withFigures(diagram.guide,[diagram.svg])
 }
 function report(){
   const r=state.audit
   if(!r||page!==1)return
   const bad=r.filter(x=>x.status!=='match').length,stat={missing:t('缺失或非数值','Missing or invalid'),match:t('容差内','In tolerance'),different:t('超出容差','Outside tolerance')}
   $('[data-table]').innerHTML=hint(t(`${r.length} 项中有 ${bad} 项需要复核。仅比较数值和容差，不能核实参照组或分母。`,`${bad} of ${r.length} items need review. Numeric comparison does not check group definitions or denominators.`),bad>0)+
   table(['key','source','reported',t('绝对误差','Absolute error'),t('状态','Status')],r.map(q=>[q.key,q.source??'—',q.reported??'—',dec(q.difference,7),stat[q.status]]))+b('out',t('下载核查结果','Export checks')+' ↓')
 }
 function render(){
   root.innerHTML=`<div class="lx-head"><div><div class="lx-kicker">RESEARCHLAB　 /　 SCIENTIFIC FIGURES</div><h1>${t('绘图技能与 MCP','Figure workflows & MCP')}</h1><p>${t('选择绘图任务，连接分析结果、论文图版与作者核查。','Connect a figure task to its analysis, publication files and author review.')}</p></div>${controls()}</div>
     <div class="sk-tabs">${strings().map((s,i)=>b('tab',s,page===i,`data-i="${i}" aria-pressed="${page===i}"`)).join('')}</div>
     ${[content,checker,mcp][page]()}`
   updateChart();report()
 }
 root.oninput=ev=>{
   const {name:k,value}=ev.target
   if(page===1&&['tol','draft'].includes(k)){state[k]=value;state.audit=null;$('[data-table]').replaceChildren()}
   if(page===0&&/^node\d+$/.test(k)){
      state.custom[customKey()]=Array.from(root.querySelectorAll('input[name^="node"]'),a=>a.value)
      diagram=makeWorkflow(talk().key,state.custom[customKey()]);updateChart()
   }
 }
 useButtons(root,ctx,{
   tab:el=>{page=+el.dataset.i;render()},
   pick:el=>{pick=+el.dataset.i;render()},
   check:()=>globalThis.LabAudit?.open?.(url(talk().routes[0])),standards:()=>globalThis.LabAudit?.open?.('reading'),
   plan:()=>{const d=talk(),j=lang();save('ResearchLab-'+d.key+'.md',[d.title[j],d.purpose[j],...d.routes.map(k=>'- ['+name(k)+']('+new URL('#'+k,location.href).href+')'),d.output[j],d.review[j],...db.catalog[url(d.routes[0])].items.map(z=>'- [ ] '+z[j]),d.repo].join('\n\n'),'text/markdown;charset=utf-8')},
   draw:()=>save(talk().key+'.drawio',diagram.drawio,'application/xml'),
   svg:()=>save(talk().key+'.svg',diagram.svg,'image/svg+xml'),
   pdf:async()=>{
      const f=diagram,key=talk().key
      const {platePDF}=await import('./clinical-vector.mjs?v=c77bdc12ec2592')
      save(key+'.pdf',await platePDF({title:f.title,svg:f.svg,caption:f.summary.caption,mm:183,height:183*263/1036,style:'journal'}),'application/pdf')
   },
   defaults:()=>{delete state.custom[customKey()];render()},
   studio:()=>sendTo('figstudio',{title:diagram.title,figures:[packageFigure(diagram.svg,diagram.title,'ResearchLab','',diagram.summary.caption,diagram.summary)]}),
   reset:()=>{state.draft=example;state.tol='0.0005';state.audit=null;render()},
   out:()=>save('ResearchLab-comparison.json',JSON.stringify({absolute_tolerance:Number(state.tol),items:state.audit},null,2),'application/json'),
   compare:()=>{if(state.draft.length>160000)throw Error(t('请在 16 万字符内核对。','Maximum 160,000 characters.'))
     state.audit=compareRecords(parseCSV(state.draft),state.tol===''?NaN:+state.tol);report()}
 })
 listenWhileMounted(root,render);listenWhileMounted(root,render,'lab-palette');render()
}
