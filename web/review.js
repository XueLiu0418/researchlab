import {withFigures} from './reading-visual.mjs?v=ec74853b0a8b68'
import {snapshot} from './publishing-reading.mjs?v=ec74853b0a8b68'
import {sendTo,packageFigure} from './handoffs.mjs?v=ec74853b0a8b68'
import {t,h,n,items,select,field,area,table,utf8,zip,parseCSV,save,csv,sha,asPNG,styleSheet,listenWhileMounted,useButtons} from './labkit.mjs?v=ec74853b0a8b68'
import {study,keys,fields,critic,policy,propose,initialScreen,str,clean,uuid,schema,importSource,duplicate,readPDF} from './study-agent.mjs?v=ec74853b0a8b68'
import {analyze,measures,ratios,original,effect} from './review-core.mjs?v=ec74853b0a8b68'
import {interval,forest,funnel,flow,bias,counts} from './review-figures.mjs?v=ec74853b0a8b68'
import {evidenceGuide,evidenceText} from './evidence-reading.mjs?v=ec74853b0a8b68'
const domains=['selection','deviation','missing','measurement','reporting']
const labels=()=>({
 population:t('P · 人群','P · Population'),intervention:t('I · 干预或暴露','I · Intervention or exposure'),comparator:t('C · 对照','C · Comparator'),outcome:t('O · 结局','O · Outcome'),design:t('S · 研究设计','S · Study design'),time:t('随访时点','Follow-up'),
 selection:t('分组与选择','Selection'),deviation:t('偏离干预','Deviations'),missing:t('结局缺失','Missing data'),measurement:t('测量','Measurement'),reporting:t('选择性报告','Reporting'),
 event_t:t('干预事件','Events T'),event_c:t('对照事件','Events C'),n_t:t('干预总数','N T'),n_c:t('对照总数','N C'),mean_t:t('干预均值','Mean T'),mean_c:t('对照均值','Mean C'),sd_t:t('干预 SD','SD T'),sd_c:t('对照 SD','SD C'),estimate:t('估计值','Estimate'),lower:t('95% 下限','Lower 95%'),upper:t('95% 上限','Upper 95%'),effect:t('效应量','Effect'),se:t('标准误','Standard error')
})
const metricList=()=>[['RR',t('RR · 风险比','RR · Risk ratio')],['OR',t('OR · 优势比','OR · Odds ratio')],['HR',t('HR · 瞬时风险比','HR · Hazard ratio')],['RD',t('RD · 风险差','RD · Risk difference')],['MD',t('MD · 均值差','MD · Mean difference')],['SMD','SMD · Hedges g'],['GEN',t('GEN · 原尺度效应与 SE','GEN · Estimate with SE')]]
const formats=()=>[['ci',t('效应值与 95% CI','Estimate with 95% CI')],['binary',t('两组事件数','Event counts')],['continuous',t('两组均值及 SD','Means and SDs')],['generic',t('效应值与 SE','Effect and SE')]]
const judgments=()=>[['unassessed',t('未评估','Unassessed')],['low',t('低','Low')],['concerns',t('有疑虑','Concerns')],['high',t('高','High')],['critical',t('极高','Critical')]]
const decision=()=>[['pending',t('待复核','Pending')],['include',t('纳入','Include')],['exclude',t('排除','Exclude')]]
const now=()=>new Date().toISOString()
const fresh=()=>({schema,id:uuid(),revision:1,protocol:{title:'',population:'',intervention:'',comparator:'',outcome:'',design:'',time:'',include:'',exclude:'',metric:'RR',dual:false,biasRequired:false,registry:'',direction:'T-C',query:''},method:'REML',inference:'mHK',rows:[],duplicates:[],audit:[],searches:[],demo:'',locked:false})
let project=fresh(),step=0,index=0,chart='forest',page=0,filter='all',sourceText='',computed=null
const log=(event,data={})=>project.audit.push({at:now(),event,version:project.revision,...data})
const check=(name,title,yes=false)=>`<label class="lx-check"><input name="${h(name)}" type="checkbox" ${yes?'checked':''}><span>${h(title)}</span></label>`
const action=(id,label,main=false,attr='')=>`<button type="button" data-act="${id}" class="${main?'lx-primary':''}" ${attr}>${h(label)}</button>`
const ext=(url,s)=>`<a class="lx-button" href="${h(url)}" rel="noopener noreferrer" target="_blank">${h(s)} ↗</a>`
const linkQ=q=>`<div class="lx-controls">${ext('https://pubmed.ncbi.nlm.nih.gov/?term='+encodeURIComponent(q),'PubMed')}${ext('https://europepmc.org/search?query='+encodeURIComponent(q),'Europe PMC')}${ext('https://www.ebi.ac.uk/europepmc/webservices/rest/search?query='+encodeURIComponent(q)+'&format=json&resultType=core&pageSize=100',t('检索 JSON · 前 100 条','Search JSON · top 100'))}</div>`
const protocolKey=['population','intervention','comparator','outcome','design','time']
const inputLabel=(id,name,attrs,multi=true)=>`<label class="lx-button rr-file">${h(name)}<input id="${id}" type="file" ${multi?'multiple':''} accept="${attrs}"></label>`
const warning=(s,good=false)=>`<div class="${good?'lx-info':'lx-warning'}">${h(s)}</div>`
const message=error=>{throw Error(error)}
function auditKey(r){return {id:r.id,version:r.revision,study:r.study,reviewer:r.reviewer,decision:r.review,source:r.source,sha256:r.hash,page:r.page,quote:r.quote,reason:r.reason,adjudication:r.override,metric:r.metric,values:Object.fromEntries(keys[r.format].map(k=>[k,r[k]??'']))}}
export function validatedProject(o){
 if(!o||o.schema!==schema||!Array.isArray(o.rows)||o.rows.length>1800||!Array.isArray(o.duplicates)||!Array.isArray(o.searches)||!Array.isArray(o.audit)||!measures.includes(o.protocol?.metric))throw Error(t('项目版本或结构有误。','Invalid project or version.'))
 if(new Set(o.rows.map(r=>r.id)).size!==o.rows.length)throw Error(t('存在重复记录编号。','Repeated record identifier.'))
 for(const r of o.rows){
   if(!Object.hasOwn(keys,r.format)||!r.id||!['include','exclude','pending'].includes(r.review)||!Array.isArray(r.pages)||r.pages.some(p=>typeof p!=='string')||typeof r.study!=='string'||typeof r.cohort!=='string')throw Error(t('研究字段不完整。','Invalid study.'))
   if(!judgments().some(v=>v[0]===r.risk)||!measures.includes(r.metric)||!['structured','text'].includes(r.record))throw Error(t('请核对效应尺度与偏倚等级。','Invalid risk rating or scale.'))
   r.candidates=propose(r.pages,o.protocol);r.domains??={}
 }
 return o
}
export function completed(p){
 const checked=p.rows.filter(s=>s.review==='include')
 const pending=p.rows.filter(r=>r.review==='pending'||policy(r,p.protocol,p.rows))
 return {checked,pending}
}
function reviewSummary(p){
 const z=counts(p)
 return `<div class="lx-grid lx-counts rr-counts" style="--n:5">${[['seen',t('导入记录','Imported')],['dupes',t('去重移除','Duplicates')],['pending',t('待复核','Pending')],['excluded',t('已排除','Excluded')],['included',t('已纳入','Included')]].map(([k,s])=>`<div class="lx-stat"><small>${s}</small><b>${k==='excluded'?z.abstract+z.excluded:z[k]}</b></div>`).join('')}</div>`
}
function protocolView(p){
 const m=p.protocol,editable=!p.locked
 return `<div class="lx-grid rr-split"><section class="lx-panel"><div class="lx-between"><h2>${t('统一研究方案','Shared protocol')}</h2><span class="lx-chip">v${h(p.revision)} · ${p.locked?t('已锁定','Locked'):t('草稿','Draft')}</span></div>
 <fieldset id="rr-protocol" ${editable?'':'disabled'}>
 ${field('title',t('研究问题','Review question'),m.title,'maxlength="460"')}
 <div class="lx-grid lx-gap">${protocolKey.map(k=>field(k,labels()[k],m[k],'maxlength="360"')).join('')}
 ${select('metric',t('预设效应量','Pre-specified effect'),metricList(),m.metric)}
 ${field('registry',t('注册编号或版本','Registry ID or version'),m.registry)}
 ${field('include',t('优先筛选词，逗号分隔','Priority terms separated by commas'),m.include)}
 ${field('exclude',t('提示排除词，逗号分隔','Exclusion flags separated by commas'),m.exclude)}</div>
 ${check('dual',t('纳入与排除都要求第二位复核人独立判定','Require independent second review of all decisions'),m.dual)}
 ${check('biasRequired',t('要求逐域偏倚判断与依据','Require domain-level bias judgements and rationale'),m.biasRequired)}
 </fieldset><p class="lx-note">${t('每份方案合并一个结局和时间窗，干预组在前。可用逗号填写同义词。初筛仅排序，最终判定由研究者完成。','Use one outcome and follow-up window per protocol. Enter intervention first and separate synonyms with commas. Automated screening ranks records for human review.')}</p>
 <div class="lx-controls">${editable?action('lock',t('锁定方案并导入','Lock and import'),true):action('edit',t('修订方案并重置判定','Amend and reset decisions'))+action('next',t('继续导入','Continue'),true)}</div>
 </section><div><section class="lx-panel"><h2>${t('用公开数据试算','Explore public data')}</h2>
 <p>${t('16 项独立试验，来源为 metadat 的 dat.egger2001。这里使用已整理的研究级事件数，无法替代全文核对。','16 trials from metadat, dat.egger2001. These curated counts do not replace full-text review.')}</p>
 ${action('demo',t('运行 16 项试验示例','Run 16-trial example'),true)}
 <div class="lx-divider"></div><p>${t('体验含重复、冲突时点和多结局的模拟材料。','Try deduplication, mixed endpoints and conflicting time windows with synthetic excerpts.')}</p>
 ${action('texts',t('打开模拟复核任务','Try screening workflow'))}</section>
 <section class="lx-panel"><h3>${t('方法参考与边界','Methods and boundaries')}</h3>
 <p>${t('借鉴 MacAma 的方案约束及人工把关，结合 AutoMETA 的逐篇提取、原文定位和独立统计。当前使用规则提取与数值复核，可导出逐篇任务交给 MCP 客户端。','The protocol and human checkpoints draw on MacAma. AutoMETA informs study-level extraction, anchoring and separate statistics. This implementation uses rules and numeric checks, with optional tasks for an MCP client.')}</p>
 <div class="lx-controls">${ext('https://pmc.ncbi.nlm.nih.gov/articles/PMC13431750/','MacAma')}${ext('https://github.com/lamps-lab/AutoMeta','AutoMETA')}${ext('https://www.prisma-statement.org/prisma-2020-flow-diagram','PRISMA 2020')}</div></section></div></div>`
}
function importView(p){
 const m=p.protocol
 const q=m.query||['population','intervention','comparator'].map(k=>m[k].split(/[,，]/)[0]).filter(Boolean).map(x=>'('+x+')').join(' AND ')
 return `<section class="lx-panel"><h2>${t('检索与登记','Search and document')}</h2>
 ${area('query',t('检索表达式','Search query'),q,2,'maxlength="2500"')}<div class="lx-gap" id="rr-links">${linkQ(q)}</div>
 <small>${t('打开外部数据库时仅带入检索词。将结果导出为 NBIB、RIS 或 JSON 后在下方导入。登记日期、数量、限制和检索库，方便复查。','External databases receive only the search terms. Import NBIB, RIS or JSON below. Record date, counts, filters and source.')}</small>
 <div class="lx-grid lx-gap" style="--n:4">${field('database',t('检索库','Database'),'PubMed')}${field('date',t('日期','Date'),now().slice(0,10),'type="date"')}${field('hits',t('命中条数','Hits'),'','type="number" min="0"')}${field('filters',t('检索限制','Limits'))}</div>
 <div class="lx-controls">${action('searchlog',t('保存检索记录','Log this search'))}${p.searches.length?action('logcsv',t('下载检索日志','Search log CSV')):''}</div>
 ${p.searches.length?table([t('检索库','Database'),t('日期','Date'),t('命中数','Hits'),t('检索词','Query')],p.searches.map(x=>[x.database,x.date,x.hits,x.query])):''}
 </section><section class="lx-panel"><h2>${t('导入题录、全文或数据表','Import citations, articles or effect tables')}</h2>
 <div class="lx-controls">${inputLabel('rr-load',t('选择文件，可多选','Choose files'),'.pdf,.ris,.nbib,.bib,.txt,.md,.csv,.tsv,.json')}${action('template',t('研究数据模板 CSV','CSV template'))}${action('evidence',t('读取已选证据','Bring in selected evidence'))}</div>
 <p class="lx-note">${t('支持带文字层 PDF、RIS、NBIB、常用 BibTeX、Europe PMC JSON、CSV 和 TSV。扫描件请先 OCR。每篇最多 25 MB。支持 DOI、PMID 或题名去重。','Text PDFs, RIS, NBIB, simple BibTeX, Europe PMC JSON, CSV and TSV. Scans need OCR. Up to 25 MB per file. Deduplicate by DOI, PMID or title.')}</p>
 ${area('sourceText',t('粘贴材料。首行写研究名，单独一行 --- 分篇，=== 分页。','Paste excerpts. Start with the study name. Use --- between papers and === between pages.'),sourceText,5)}
 <div class="lx-controls lx-gap">${action('paste',t('解析粘贴文本','Parse text'))}${action('single',t('手工新增一条','Add manually'))}${action('next',t('开始逐篇复核','Review studies'),true,p.rows.length?'':'disabled')}</div>
 <p class="lx-note">${t('识别示例','Example')} · RR 0.82 (95% CI 0.71–0.94)　·　12/180 vs 21/177　·　3.8 ± 1.1 (n=40) vs 4.2 ± 1.3 (n=42)</p></section>
 ${p.duplicates.length?`<details class="lx-panel"><summary>${t('重复记录与恢复','Review duplicates')} (${p.duplicates.length})</summary>${p.duplicates.map((d,i)=>`<div class="lx-between lx-gap"><span>${h(d.entry.study)} · ${h(d.entry.source)}</span>${action('undoDup',t('还原为独立报告','Restore report'),false,'data-idx="'+i+'"')}</div>`).join('')}</details>`:''}`
}
function flags(r,info){
 const a=info.calc
 return `${a?`<div class="lx-info">${ratios.includes(r.metric)?'ln '+h(r.metric):h(r.metric)} = ${n(a.yi,5)}　·　SE = ${n(Math.sqrt(a.vi),5)}</div>`:''}${[...info.hard,...info.soft].map(x=>warning(x.note)).join('')}`
}
function studyView(p,r){
 if(!r)return warning(t('请先导入文献或数据表。','Import studies first.'))
 const l=labels(),screen=initialScreen(r,p.protocol),info=critic(r,p.protocol,p.rows),errors=policy(r,p.protocol,p.rows)
 const list=p.rows.map((z,i)=>[z,i]).filter(([z])=>filter==='all'||z.review===filter||filter==='conflict'&&z.ballot&&critic(z,p.protocol,p.rows).soft.some(v=>v.code==='conflict'))
 const cells=(k,i)=>`<button data-act="open" data-idx="${i}" aria-pressed="${k.id===r.id}"><strong>${i+1}. ${h(k.study.slice(0,96))}</strong><span>${h(decision().find(x=>x[0]===k.review)?.[1])}　·　${k.candidates.length} ${t('个候选','candidates')}</span></button>`
 const source=r.record==='text'
 return `<div class="rr-work"><aside class="lx-panel rr-queue">${select('filter',t('复核队列','Review queue'),[['all',t('全部记录','All records')],...decision(),['conflict',t('复核冲突','Conflicts')]],filter)}<div class="rr-docs">${list.map(([z,i])=>cells(z,i)).join('')||'<p>—</p>'}</div></aside>
 <div><section class="lx-panel"><div class="lx-between"><h2>${t('来源与候选','Evidence and candidates')}　${index+1} / ${p.rows.length}</h2><div class="lx-controls">${action('prev',t('上一篇','Previous'),false,index===0?'disabled':'')}${action('forward',t('下一篇','Next'),false,index===p.rows.length-1?'disabled':'')}</div></div>
 <p class="rr-long">${h(r.study)}</p><small class="rr-long">${h(r.source)} · ${h(r.hash.slice(0,16))}　${r.doi?ext('https://doi.org/'+encodeURI(r.doi),'DOI'):''} ${r.pmid?ext('https://pubmed.ncbi.nlm.nih.gov/'+encodeURIComponent(r.pmid)+'/','PMID'):''}</small>
 <div class="lx-info">${t('题录初筛','Title / abstract')} · ${h([...screen.title.hit.map(k=>l[k].split(' · ')[0]),...screen.title.matches].join(' / ')||t('需人工核对','Manual review'))}<br>${t('正文命中','Full text')} · ${h([...screen.text.hit.map(k=>l[k].split(' · ')[0]),...screen.text.matches].join(' / ')||'—')}　${screen.title.review?t('可能为综述或非原始研究。','May be a review or a non-primary report.'):''} ${screen.text.exclusion.length?t('排除提醒 ','Exclusion terms ')+h(screen.text.exclusion.join(' / ')):''}</div>
 <div class="lx-controls">${inputLabel('rr-attach',t('关联全文 PDF 或 TXT','Attach PDF or TXT'),'.pdf,.txt',false)}${action('task',t('逐篇任务 JSON','Study task JSON'))}${inputLabel('rr-agent',t('读取提取建议','Import proposal'),'.json',false)}</div>
 ${source?`<div class="lx-gap">${select('viewPage',t('浏览原文页','Source page'),r.pages.map((_,i)=>[i+1,'P. '+(i+1)]),+r.page||1)}
 <div class="rr-source" id="rr-page" translate="no">${h(clean(r.pages[(+r.page||1)-1]||''))}</div><div class="lx-controls">${action('quote',t('使用选中文字','Use selected text'))}<small>${t('选择原文片段可覆盖下方定位。','Select a passage to replace the source anchor below.')}</small></div></div>`:''}
 ${r.candidates.length?`<div class="rr-candidates">${r.candidates.map((z,i)=>`<button data-act="candidate" data-idx="${i}"><b>${h(z.metric)} · P. ${h(z.page)}</b><span>${h(z.quote)}</span></button>`).join('')}</div>`:''}
 </section><section class="lx-panel"><h2>${t('结构化提取','Structured extraction')}</h2>
 <div id="rr-study"><div class="lx-grid">${field('study',t('研究名称','Study label'),r.study)}${field('cohort',t('独立队列标识','Independent cohort ID'),r.cohort)}${field('doi','DOI',r.doi)}${field('pmid','PMID',r.pmid)}${field('outcome',t('结局与单位','Outcome and unit'),r.outcome)}${field('time',l.time,r.time)}${field('group',t('亚组','Subgroup'),r.group)}${field('moderator',t('连续调节变量','Numeric moderator'),r.moderator,'type="number" step="any"')}
 ${select('metric',t('该研究效应量','Study effect'),metricList(),r.metric)}${select('format',t('数据形式','Data type'),formats(),r.format)}</div>
 <div class="lx-grid lx-gap" style="--n:3">${keys[r.format].map(k=>field(k,l[k],r[k]??'','type="number" step="any"')).join('')}</div>
 ${field('page',source?t('证据页码','Source page'):t('表格行号或来源位置','Row or source locator'),r.page)}${area('quote',t('原文摘录或源数据','Verbatim excerpt or source data'),r.quote,3)}
 <div class="lx-divider"></div><h3>${t('独立校验与裁决','Checks and adjudication')}</h3><div id="rr-flags">${flags(r,info)}</div>
 ${r.ballot?`<details><summary>${t('第二位复核人记录','Second review')} · ${h(r.ballot.reviewer)}</summary><pre>${h(JSON.stringify(r.ballot,null,2))}</pre></details>`:''}
 ${area('override',t('冲突裁决、候选选择或更正依据','Explain adjudication, selection or corrections'),r.override,2)}
 <details class="rr-risk" ${p.protocol.biasRequired?'open':''}><summary>${t('偏倚风险复核','Risk-of-bias review')} · ${h(judgments().find(v=>v[0]===r.risk)?.[1])}</summary>
 <p class="lx-note">${t('通用复核表。请对照研究设计选用正式工具，记录版本、依据和页码。','General worksheet. Apply a design-appropriate instrument and document version, rationale and pages.')}</p>
 <div class="lx-grid" style="--n:3">${domains.map(k=>select('risk_'+k,l[k],judgments(),r.domains?.[k]||'unassessed')).join('')}${select('risk',t('人工总评','Overall judgement'),judgments(),r.risk)}</div>${area('biasNote',t('工具、页码与依据','Tool, pages and rationale'),r.biasNote,2)}</details>
 <div class="lx-grid lx-gap">${field('reviewer',t('复核者代号','Reviewer initials'),r.reviewer)}${select('stage',t('审查阶段','Review stage'),[['abstract',t('题录','Title / abstract')],['full',t('全文或数据表','Full text or table')]],r.stage||'full')}</div>
 ${field('reason',t('排除理由或判定说明','Exclusion reason or decision notes'),r.reason)}
 ${check('verified',t('我已核对来源、研究资格、干预方向、结局、随访及数据独立性。','I verified eligibility, sources, direction, outcomes, follow-up and independence.'),r.verified)}
 </div>
 <div class="lx-controls lx-gap">${action('include',t('纳入并继续','Include and continue'),true)}${action('exclude',t('排除并继续','Exclude and continue'))}${action('pending',t('标为待审','Mark pending'))}${action('check',t('重新核验','Check again'))}</div>
 <div id="rr-feedback" aria-live="polite">${r.review!=='pending'&&errors?warning(errors):''}</div>
 </section></div></div>`
}
function verification(p){
 const z=completed(p)
 return `<section class="lx-panel"><h2>${t('独立复核与审计','Independent review and audit')}</h2>
 <p>${t('导出盲审工作表给第二位研究者。工作表只含记录标识、文献标识和空白判断字段。请将原文通过合规渠道单独提供。回收后以研究编号与来源指纹匹配，并标出数值或结局不一致的记录。','The blinded worksheet contains identifiers and blank decisions. Share sources separately through authorised channels. Import completed decisions to match IDs and source hashes, then resolve conflicts.')}</p>
 <div class="lx-controls">${action('blank',t('导出盲审 CSV','Blind worksheet'))}${inputLabel('rr-ballot',t('导入独立判定','Import second reviews'),'.csv',false)}${action('auditcsv',t('下载当前判定表','Current decisions CSV'))}</div>
 <small>${t('decision 填 include 或 exclude。纳入时须填 cohort、metric、format、数值及 reviewer。format 可选 binary、continuous、ci、generic。','Use include or exclude in decision. For inclusion supply cohort, metric, format, values and reviewer. Formats are binary, continuous, ci and generic.')}</small>
 ${z.pending.length?warning(t('仍有 '+z.pending.length+' 条尚未完成判定或存在未裁决冲突，暂不合并。',z.pending.length+' records need a decision or conflict resolution. Pooling is on hold.')):warning(t('已完成判定。定量合并还需至少两个独立队列。','Decisions complete. Pooling requires at least two independent cohorts.'),true)}
 <div class="lx-controls">${z.pending.length?action('first',t('继续待审记录','Review unresolved'),true):action('pool',t('合并已核准数据','Pool approved records'),true,z.checked.length<2?'disabled':'')}</div>
 <div class="rr-list lx-gap"><div class="lx-scroll"><table><thead><tr>${[t('研究','Study'),t('判断','Decision'),t('复核者','Reviewer'),t('第二复核人','Second reviewer'),t('依据和状态','Reason or status')].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>
 ${p.rows.map((r,i)=>`<tr><td>${action('open',r.study,false,'data-idx="'+i+'"')}</td><td>${h(decision().find(x=>x[0]===r.review)?.[1])}</td><td>${h(r.reviewer||'—')}</td><td>${h(r.ballot?.reviewer||'—')}</td><td>${h(policy(r,p.protocol,p.rows)||r.reason||r.override||'✓')}</td></tr>`).join('')}</tbody></table></div></div></section>
 <section class="lx-panel"><div class="lx-between"><h2>${t('筛选流图','Selection flow')}</h2>${action('flow',t('导出 SVG','Export SVG'))}</div><div class="lx-chart">${flow(p)}</div>${withFigures(evidenceGuide(p,null,'flow'),[flow(p)])}
 ${Object.keys(counts(p).reasons).length?table([t('排除理由','Exclusion reason'),t('记录数','Records')],Object.entries(counts(p).reasons)):''}</section>`
}
const settings=()=>[['FE',t('共同效应','Common effect')],['REML',t('限制最大似然 REML','Restricted ML · REML')],['PM','Paule–Mandel'],['DL','DerSimonian–Laird']]
function methods(a){
 const z=a.summary
 return t(`纳入 ${z.k} 个独立队列，采用逆方差加权，模型 ${z.method}，区间方法 ${z.inference}。${ratios.includes(a.metric)?'在对数尺度上合并并回转。':''}异质性采用 Cochran Q 及基于 Q 的 I²。零格时对四格各加 0.5。主要合并结果为 ${a.metric} ${interval(z,a.metric,3)}，I² = ${n(z.i2,1)}%，τ² = ${n(z.tau,5)}。`,
  `We synthesised ${z.k} independent cohorts by inverse-variance weighting using ${z.method} and ${z.inference} intervals. ${ratios.includes(a.metric)?'Ratio measures were pooled on the log scale and back-transformed. ':''}Heterogeneity was summarised by Cochran Q and Q-based I². A zero cell triggered addition of 0.5 to all four cells. The pooled ${a.metric} was ${interval(z,a.metric,3)}, I² = ${n(z.i2,1)}% and τ² = ${n(z.tau,5)}.`)
}
function pickChart(a,type=chart,num=page){
 return type==='flow'?flow(project):type==='bias'?bias(project,domains):type==='funnel'?funnel(a):forest(a,type,num)
}
function reportView(p,a){
 if(!a)return '<section class="lx-panel"><h2>'+t('定量合并','Quantitative synthesis')+'</h2>'+action('pool',t('检查后运行','Check and run'),true)+'</section>'
 const s=a.summary,m=a.metric,fmt=x=>n(original(x,m),3)
 const pi=s.prediction?s.prediction.map(fmt).join(' – '):'—'
 const selected=Object.fromEntries(settings())[p.method]
 const pages=chart==='forest'?Math.ceil(s.k/30):chart==='influence'?Math.ceil(a.loo.length/30):1
 const figures=[['forest',t('森林图','Forest')],['funnel',t('漏斗图','Funnel')],...(s.k>2?[['influence',t('逐一剔除','Leave-one-out')]]:[]),['flow',t('筛选流图','Selection')],['bias',t('偏倚复核','Bias')]]
 const mult=p.rows.filter(r=>r.review==='include'&&r.risk==='unassessed').length
 return `<section class="lx-panel"><div class="lx-between"><h2>${t('定量合并','Quantitative synthesis')} · ${h(m)}</h2><div class="lx-controls">${action('report',t('导出报告 HTML','Report HTML'))}${action('bundle',t('下载结果及复现包','Results & reproducibility ZIP'),true)}</div></div>
 <div class="lx-grid lx-gap">${select('method',t('模型与异质性估计','Model and heterogeneity'),settings(),p.method)}${select('inference',t('区间估计','Confidence interval'),[['mHK',t('修正 Hartung–Knapp','Modified Hartung–Knapp')],['HK','Hartung–Knapp'],['z',t('正态近似','Normal approximation')]],s.inference,p.method==='FE'?'disabled':'')}</div>
 <div class="lx-grid lx-counts" style="--n:4">${[[m+' · '+selected,fmt(s.mu)],['95% CI',fmt(s.low)+' – '+fmt(s.high)],['I²',n(s.i2,1)+'%'],['τ²',n(s.tau,5)]].map(([a,b])=>`<div class="lx-stat"><small>${h(a)}</small><b>${h(b)}</b></div>`).join('')}</div>
 <p class="rr-math">k = ${s.k}　·　P = ${n(s.p,4)}　·　Q(${s.df}) = ${n(s.Q,2)}　·　P<sub>Q</sub> = ${n(s.Qp,4)}　·　${t('95% 预测区间','95% prediction interval')}　${pi}</p>
 <small>${t('对照共同效应估计','Common-effect estimate')}　${interval(a.fixed,m,3)}　·　${t('预测区间按 t(k−2) 近似。研究少时区间和异质性可不稳定。','Prediction intervals use t(k−2). Few studies can make intervals and heterogeneity unstable.')}</small>
 ${mult?warning(t(mult+' 个队列尚未评估偏倚风险，请勿将结果当作已完成质量分级的证据。',mult+' cohorts lack risk-of-bias judgements. Evidence grading remains incomplete.')):''}
 </section><section class="lx-panel">
 <div class="lx-controls rr-figtabs">${figures.map(([k,v])=>action('chart',v,false,`data-type="${k}" aria-pressed="${k===chart}"`)).join('')}</div>
 <div class="lx-chart rr-chart">${pickChart(a)}</div>${withFigures(evidenceGuide(p,a,chart,page),[pickChart(a)])}
 <div class="lx-between"><div class="lx-controls">${pages>1?select('page',t('页码','Page'),Array.from({length:pages},(_,i)=>[i,i+1]),page):''}${action('palette',t('自定义配色','Palette'))}${action('svg',t('导出 SVG','Export SVG'))}${action('png',t('导出 PNG','Export PNG'))}${action('studio',t('加入组图','Figure studio'))}</div><small>${t('矢量图宽 183 mm，可编辑文字。','Editable text · 183 mm wide SVG.')}</small></div>
 </section><section class="lx-panel"><h2>${t('稳健性与异质性探索','Sensitivity and heterogeneity')}</h2>
 <p>${a.quality?t('剔除高或极高偏倚风险后的估计','Estimate excluding high or critical risk')+'　'+interval(a.quality,m,3):t('排除高偏倚研究后若仍有至少两项研究，将自动复算。','If high-risk studies are present, reanalysis needs at least two remaining studies.')}</p>
 <h3>${t('亚组与交互作用','Subgroups and interaction')}</h3>
 ${a.groups.length?table([t('亚组','Group'),'k',m+' [95% CI]'],a.groups.map(r=>[r.label,r.k,interval(r,m,3)])):'<p>'+t('填写至少两种亚组标签后计算。','Provide at least two subgroup labels.')+'</p>'}
 ${a.interaction?`<p>Q<sub>between</sub> = ${n(a.interaction.q)} · df = ${a.interaction.df} · P = ${n(a.interaction.p)}. ${t('采用共享 τ² 与正态区间。','Shared τ² and normal intervals.')}</p>`:''}
 <h3>${t('单变量 Meta 回归','Univariable meta-regression')}</h3><p>${a.reg?`n = ${a.reg.n} · β = ${n(a.reg.slope,4)} [${a.reg.slopeCI.map(v=>n(v,4)).join(', ')}] · P = ${n(a.reg.pSlope,4)}`:t('需至少 10 个队列填写非恒定连续调节变量。','Requires a varying numeric moderator in at least 10 cohorts.')}</p>
 <p class="lx-note">${t('探索性逆方差加权回归，使用主分析 τ²，残差方差因子最低为 1，t(k−2) 区间。不可据此推断个体层面作用。','Exploratory inverse-variance regression uses the main τ², a residual multiplier of at least 1 and t(k−2) intervals. This cannot identify individual-level effects.')}</p>
 <h3>${t('小样本效应','Small-study effects')}</h3><p>${a.egger?`Egger · ${t('截距','Intercept')} = ${n(a.egger.intercept)}　P = ${n(a.egger.pIntercept)}`:t('不报告 Egger 检验。至少需 10 项且标准误有差异，本工具对 OR 与 SMD 不作该检验。','Egger test withheld. Requires at least 10 studies with varied SEs and is disabled for OR and SMD.')}</p>
 <small>${t('漏斗图不对称不能单独证明发表偏倚。','Funnel asymmetry alone cannot establish publication bias.')}</small>
 <details><summary>${t('逐一剔除复算表','Leave-one-out table')}</summary>${table([t('去掉研究','Omitted'),m+' [95% CI]','I²','τ²'],a.loo.map(r=>[r.study,r.error||interval(r,m,3),n(r.i2,1),n(r.tau,4)]))}</details>
 </section><section class="lx-panel"><h2>${t('方法与结果草稿','Methods and results draft')}</h2><p>${h(methods(a))}</p>
 <div class="lx-controls">${ext('https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-10','Cochrane Handbook') }${ext('https://wviechtb.github.io/metafor/reference/rma.uni.html','metafor')}${action('effects',t('下载效应表与来源','Download estimates and provenance'))}${action('transfer',t('转至快速合并复算','Recheck in quick synthesis'))}</div>
 </section>`
}
function makeRows(p){
 return p.rows.map(r=>({id:r.id,study:r.study,cohort:r.cohort,doi:r.doi,pmid:r.pmid,group:r.group,moderator:r.moderator,time:r.time,outcome:r.outcome,page:r.page,quote:r.quote,source:r.source,sha256:r.hash,metric:r.metric,format:r.format,...Object.fromEntries([...new Set(Object.values(keys).flat())].map(k=>[k,keys[r.format].includes(k)?r[k]:null])),reviewer:r.reviewer,decision:r.review,reason:r.reason,second:r.ballot?.reviewer,override:r.override,overall:r.risk,...Object.fromEntries(domains.map(k=>[k,r.domains?.[k]])),risk_basis:r.biasNote}))
}
const sourceRows=a=>a.x.map((r,i)=>({study:r.study,cohort:r.cohort,metric:r.metric,yi:r.yi,vi:r.vi,se:Math.sqrt(r.vi),weight:a.summary.weights[i],zero_correction:r.corrected,source:r.source,sha256:r.hash,page:r.page,quote:r.quote,reviewer:r.reviewer}))
function asHTML(p,a){
 const z=counts(p),s=a.summary
 let figures=''
 for(let i=0;i<Math.ceil(s.k/30);i++)figures+=forest(a,'forest',i)+'<p style="white-space:pre-wrap">'+h(evidenceText(p,a,'forest',i))+'</p>'
 return `<!doctype html><html lang="${t('zh-CN','en')}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none'"><title>${h(p.protocol.title)}</title><style>body{font:15px/1.65 Arial,sans-serif;color:#203843;max-width:940px;margin:4% auto;padding:0 16px}table{border-collapse:collapse;font-size:13px;width:100%}td,th{padding:7px;text-align:left;border-bottom:1px solid #dbe3e6;overflow-wrap:anywhere}svg{display:block;max-width:100%;height:auto;margin:1em auto;break-inside:avoid}h2{margin-top:2em}.lx-scroll{overflow:auto}p{overflow-wrap:anywhere}</style><body>
 <p>ResearchLab　·　${h(now())}</p><h1>${h(p.protocol.title)}</h1><p>${p.demo?h(p.demo)+' · ':''}${t('仅供科研复核。请核对来源与方案。','Research use only. Verify against sources and the protocol.')}</p>
 ${table([t('方案要素','Protocol'),t('预设值','Value')],protocolKey.map(k=>[labels()[k],p.protocol[k]]))}
 <h2>${t('筛选过程','Selection')}</h2>${flow(p)}<p style="white-space:pre-wrap">${h(evidenceText(p,a,'flow'))}</p>${table([t('排除理由','Exclusion reason'),'n'],Object.entries(z.reasons))}
 <h2>${t('统计合并','Synthesis')}</h2><p>${h(methods(a))}</p><p>P = ${n(s.p,5)} · Q = ${n(s.Q,3)} · P(Q) = ${n(s.Qp,5)}</p>${figures}${funnel(a)}<p style="white-space:pre-wrap">${h(evidenceText(p,a,'funnel'))}</p>${bias(p,domains)}<p style="white-space:pre-wrap">${h(evidenceText(p,a,'bias'))}</p>
 <h2>${t('来源索引','Sources')}</h2>${table([t('队列','Cohort'),'DOI / PMID',t('材料','Source'),t('定位','Page or row'),t('复核者','Reviewer')],a.x.map(r=>[r.cohort,r.doi||r.pmid,r.source,r.page,r.reviewer]))}
 <p>${t('根据项目中实际导入记录生成，不能代替完整 PRISMA 声明或正式偏倚评价。','Based on imported records. Complete PRISMA reporting and formal risk-of-bias appraisal remain with the authors.')}</p></body></html>`
}
function exportPackage(p,a){
 const z={'report.html':asHTML(p,a),'analysis.csv':['id,yi,vi',...a.x.map((row,i)=>[i+1,row.yi,row.vi].join(','))].join('\n')+'\n','studies.csv':csv(makeRows(p)),'estimates.csv':csv(sourceRows(a)),'protocol.json':JSON.stringify(p.protocol,null,2),'audit.json':JSON.stringify(p.audit,null,2),'searches.csv':csv(p.searches),'duplicates.csv':csv(p.duplicates.map(d=>({duplicate:d.entry.study,retained:d.match,source:d.entry.source}))),
 'funnel.svg':funnel(a),'review-flow.svg':flow(p),'risk-review.svg':bias(p,domains),'statistics.json':JSON.stringify({...a,x:undefined},null,2),
 'reproduce.R':`# Requires the open-source R package metafor. Run in the unzipped folder.
library(metafor)
d <- read.csv("analysis.csv")
stopifnot(all(is.finite(d$yi)), all(d$vi > 0))
fit <- rma(yi, vi, data=d, method="${a.summary.method}", test="${({z:'z',HK:'knha',mHK:'adhoc'})[a.summary.inference]}",control=list(threshold=1e-11,tol=1e-12,maxiter=1000))
print(fit)
print(predict(fit${ratios.includes(a.metric)?', transf=exp':''}))
sessionInfo()
`}
 for(let i=0;i<Math.ceil(a.x.length/30);i++)z['forest-'+(i+1)+'.svg']=forest(a,'forest',i)
 for(let i=0;i<Math.ceil(a.loo.length/30);i++)z['leave-one-out-'+(i+1)+'.svg']=forest(a,'influence',i)
 save('review-results.zip',zip(z),'application/zip')
}
const votes=['project','version','id','hash','study','doi','pmid','reviewer','decision','reason','cohort','metric','format','time','outcome',...new Set(Object.values(keys).flat())]
function readVotes(rows,p){
 const seen=new Set(),changes=[]
 for(const item of rows){
   if(!item.decision)continue
   const r=p.rows.find(x=>x.id===item.id)
   if(!r||r.hash!==item.hash||item.project!==p.id||+item.version!==p.revision||seen.has(r.id))message(t('复核表记录与版本、来源或编号不匹配。','A ballot version, ID or source hash does not match.'))
   if(!str(item.reviewer)||!['include','exclude'].includes(item.decision)||item.decision==='exclude'&&!str(item.reason))message(t('请核对复核人、判定和排除理由。','Check reviewer, decision and exclusion reason.'))
   if(item.decision==='include'){
     if(!item.cohort)message(t('缺少独立队列标识。','Cohort ID is missing.'))
     effect(item,item.metric)
   }
   seen.add(r.id);changes.push([r,Object.fromEntries(votes.map(k=>[k,str(item[k])]))])
 }
 if(!changes.length)message(t('没有可读取的判定。','No decisions in this file.'))
 for(const [r,b] of changes){
   r.ballot=b;r.override='';r.verified=false;r.review='pending';r.revision++
   log('independent-review',{id:r.id,ballot:b})
 }
}
export async function mount(main,ctx){
 styleSheet()
 main.innerHTML='<div class="lx rr" translate="no"></div>'
 const el=main.firstElementChild
 const $=q=>el.querySelector(q),get=k=>$('[name="'+k+'"]')?.value?.trim()||''
 const current=()=>project.rows[index]
 const invalidate=(r,reason)=>{
   if(r.review!=='pending'||r.verified){r.revision++;log('revision',{id:r.id,reason,previous:r.review})}
   r.review='pending';r.verified=false;computed=null
   if($('[name=verified]'))$('[name=verified]').checked=false
 }
 const allowReplace=()=>!(project.rows.length||project.protocol.title)||confirm(t('切换项目会清空当前页的 Meta 内容。已导出项目再继续。','Switching projects clears the current review. Continue only after saving it.'))
 function reset(next=fresh()){
    project=next;step=index=page=0;filter='all';computed=null;sourceText='';chart='forest'
 }
 function draw(scroll=false){
   if(!el.isConnected)return
   const p=project
   const tabs=[t('研究方案','Protocol'),t('检索与导入','Search & import'),t('逐篇提取','Study review'),t('复核与审计','Audit'),t('统计合并','Synthesis')]
   const body=[()=>protocolView(p),()=>importView(p),()=>studyView(p,current()),()=>verification(p),()=>reportView(p,computed)]
   el.innerHTML=`<div class="bar"><a href="#tools">${ctx.ic('left')} ${t('返回工具库','All tools')}</a><div class="lx-controls"><a href="#meta">${t('快速合并','Quick pooling')}</a><a href="#synthesis">${t('原有批量提取','Batch extraction')}</a><a href="#evidence">${t('证据库','Evidence')}</a></div></div>
    <div class="lx-head"><div><span class="lx-kicker">SYSTEMATIC REVIEW　/　RESEARCHLAB</span><h1>${t('系统综述与自动 Meta 分析','Systematic review and meta-analysis')}</h1><small>${t('方案约束 · 逐篇提取 · 原文复核 · 可复算统计','Shared protocol · study extraction · source checks · reproducible synthesis')}</small></div>
    <div class="lx-controls">${action('new',t('新建','New'))}${inputLabel('rr-project',t('恢复项目','Restore'),'.json',false)}${action('save',t('保存项目','Save project'),true)}</div></div>
    <div class="lx-stepbar" id="rr-top">${tabs.map((v,i)=>`<button data-act="step" data-idx="${i}" ${i===step?'aria-current="step"':''}><b>0${i+1}</b>${v}</button>`).join('')}</div>
    ${p.demo?warning(p.demo,true):''}
    ${step>0?reviewSummary(p):''}${body[step]()}
    <div class="lx-between lx-gap"><p class="lx-note">${t('本页仅暂存项目。项目文件含提取文本及审查记录，请按授权范围保管。','Work stays in this tab. Saved projects contain extracted text and decisions. Store them securely.')}</p>
    ${step>0&&step<4?action('next',tabs[step+1]+' →',true):''}</div>`
   if(scroll)$('#rr-top').scrollIntoView({block:'start'})
 }
 function calculate(){
   const {checked,pending}=completed(project)
   if(pending.length){step=3;draw(true);message(t('请先完成筛选和裁决。','Resolve all decisions before pooling.'))}
   if(checked.length<2)message(t('请至少纳入两个独立队列。','Include at least two independent cohorts.'))
   const a=analyze(checked,{metric:project.protocol.metric,method:project.method,inference:project.inference})
   computed=a;globalThis.LabAudit?.record?.('review/run',{},a);step=4;chart='forest';page=0
   log('synthesis',{ids:checked.map(r=>r.id),method:a.summary.method,inference:a.summary.inference,estimate:a.summary.mu,tau:a.summary.tau})
   draw(true)
 }
 function go(i){
    if(i>0&&!project.locked)message(t('请先锁定研究方案。','Lock the protocol first.'))
    if(i>1&&!project.rows.length)message(t('请先导入研究材料。','Import study material first.'))
    if(i===4)return calculate()
    step=i;draw(true)
 }
 function add(rows){
   if(!rows.length)message(t('未识别到研究记录。','No studies detected.'))
   if(rows.length+project.rows.length+project.duplicates.length>1800)message(t('单个项目上限 1,800 条材料。','Limit each project to 1,800 records.'))
   for(const r of rows){
      const prior=duplicate(r,project.rows)
      if(prior){project.duplicates.push({entry:r,match:prior.study});continue}
      project.rows.push(r)
   }
   log('import',{count:rows.length,duplicates:project.duplicates.length,sources:[...new Set(rows.map(r=>r.source))]})
   computed=null
 }
 function open(i){index=Math.max(0,Math.min(project.rows.length-1,i));step=2;draw(true)}
 function candidate(v){
    const r=current()
    if(!v||!Object.hasOwn(keys,v.format)||!measures.includes(v.metric))message(t('提取建议不符合结构。','Invalid proposed fields.'))
    const row=Object.fromEntries(['metric','format','page','quote',...keys[v.format]].map(k=>[k,str(v[k],4000)]))
    invalidate(r,'candidate');Object.assign(r,row)
    log('proposed',auditKey(r));draw();$('#rr-study').scrollIntoView({block:'center'})
 }
 function decide(choice){
    const r=current(),copy={...r,review:choice}
    if(choice==='include'&&r.stage==='abstract')return $('#rr-feedback').innerHTML=warning(t('请先核对原文或数据表，并切换到全文阶段。','Verify full text or study data and switch to the full review stage.'))
    const issue=choice==='pending'?'':policy(copy,project.protocol,project.rows)
    if(issue){$('#rr-feedback').innerHTML=warning(issue);return}
    r.review=choice;if(choice==='pending')r.verified=false
    r.revision++;computed=null
    log('decision',auditKey(r))
    if(choice==='pending')return draw()
    const next=project.rows.findIndex((z,j)=>j>index&&z.review==='pending')
    const other=project.rows.findIndex(z=>z.review==='pending')
    if(next>=0||other>=0)open(next>=0?next:other)
    else go(3)
 }
 async function demo(textMode){
   if(!allowReplace())return
   const p=fresh()
   p.locked=true;p.protocol={...p.protocol,title:textMode?'Simulated studies · outcome verification':'Intravenous magnesium and mortality in acute myocardial infarction',population:textMode?'Adults':'Acute myocardial infarction',intervention:textMode?'A':'Intravenous magnesium',comparator:'Control',outcome:textMode?'readmission':'Mortality',design:'RCT',time:textMode?'30 days':''}
   p.demo=textMode?t('模拟复核材料，仅演示页码、多结局和重复记录处理。','Synthetic review exercise illustrating page anchors, multiple outcomes and duplicates.'):t('公开教学示例 · dat.egger2001 已整理数据，直接演示合并。未进行原文双人复核。','Public teaching example · Curated dat.egger2001 table for pooling. No independent full-text review was performed.')
   let file
   if(textMode)file=new File([`Study A · synthetic
Adults. RCT comparing A vs control.
===
At 30 days readmission RR 0.81 (95% CI 0.71–0.92).
---
Study B · synthetic
Adults. RCT. Readmission after 12 months RR 0.70 (95% CI 0.54 to 0.91).
===
At 30 days readmission RR 0.90 (95% CI 0.75 to 1.08).
---
Study C · synthetic
Adults. A vs control. At 30 days readmission 7/120 vs 11/125.
---
Study A · synthetic
Duplicate record.`],'training-excerpts.txt')
   else{
     const response=await fetch(new URL('./samples/meta_binary.csv',import.meta.url))
     if(!response.ok)message(t('示例下载失败。','Sample could not be loaded.'))
     file=new File([await response.arrayBuffer()],'dat.egger2001.csv')
   }
   const rows=await importSource(file,p.protocol)
   reset(p);add(rows)
   if(!textMode){
      for(const r of project.rows)Object.assign(r,{review:'include',verified:true,reviewer:'DEMO · metadat',reason:'Curated aggregate teaching data',override:'Prespecified four-cell correction when required',outcome:'Mortality',stage:'full',moderator:r.study.slice(-4)})
      log('curated-example',{rows:rows.length,url:'https://wviechtb.github.io/metadat/reference/dat.egger2001.html'})
      calculate()
   }else go(2)
 }
 useButtons(el,ctx,{
   step:b=>go(+b.dataset.idx),next:()=>go(step+1),prev:()=>open(index-1),forward:()=>open(index+1),open:b=>open(+b.dataset.idx),
   new:()=>{if(allowReplace()){reset();draw()}},
   save:()=>save('systematic-review.json',JSON.stringify(project,null,2),'application/json'),
   demo:()=>demo(false),texts:()=>demo(true),
   lock:()=>{
     const p=project.protocol
     if(!p.title.trim()||!p.outcome.trim())message(t('至少填写研究问题和结局。','Enter a question and an outcome.'))
     project.locked=true;log('locked',{protocol:structuredClone(p)});go(1)
   },
   edit:()=>{
     if(project.rows.length&&!confirm(t('修订方案将保留数据并重置纳入、排除与二次复核。继续？','An amendment retains the material and clears screening and second reviews. Continue?')))return
     project.revision++;project.locked=false;computed=null
     for(const r of project.rows){invalidate(r,'protocol');r.ballot=null;r.override=''}
     log('amendment');draw()
   },
   searchlog:()=>{
     const m=Object.fromEntries(['query','database','date','hits','filters'].map(k=>[k,get(k)]))
     if(!m.query||!m.database||!m.date||!/^\d+$/.test(m.hits))message(t('填写检索词、来源、日期和命中数。','Complete query, database, date and total hits.'))
     project.searches.push(m);log('search',m);draw()
   },
   logcsv:()=>save('search-log.csv',csv(project.searches),'text/csv'),
   template:()=>save('studies-template.csv',csv([['study','cohort','metric','format','group','moderator','outcome','time','doi','pmid',...new Set(Object.values(keys).flat())]]),'text/csv'),
   evidence:()=>{
     const queue=ctx.takeEvidence?.()||[]
     if(!queue.length)message(t('请先在证据库选择并带入记录。','Select records in Evidence first.'))
     add(queue.map((x,i)=>study({study:x.title,doi:x.doi,pmid:x.pmid,pages:[x.title+'\n'+(x.summary||'')],source:x.source||'Evidence',row:i+1},project.protocol)));draw()
   },
   paste:async()=>{add(await importSource(new File([get('sourceText')],'excerpts.txt'),project.protocol));sourceText='';draw(true)},
   single:()=>{add([study({study:t('新记录','New record')+' '+(project.rows.length+1),source:'Manual',record:'structured',format:'ci'},project.protocol)]);open(project.rows.length-1)},
   undoDup:b=>{const d=project.duplicates.splice(+b.dataset.idx,1)[0];project.rows.push(d.entry);log('restore-duplicate',{id:d.entry.id});computed=null;draw()},
   candidate:b=>candidate(current().candidates[+b.dataset.idx]),
   quote:()=>{
      const selection=window.getSelection(),r=current()
      if(!selection||!$('#rr-page').contains(selection.anchorNode)||!$('#rr-page').contains(selection.focusNode)||!selection.toString().trim())message(t('先在原文区选中文字。','Select a passage in the source panel first.'))
      invalidate(r,'quote');r.quote=selection.toString().trim();r.page=get('viewPage');draw()
   },
   task:()=>{const r=current();save('study-task.json',JSON.stringify({schema:'researchlab.study-task.v1',protocol:project.protocol,study:r.study,id:r.id,hash:r.hash,pages:r.pages,required:['id','hash','metric','format','page','quote','numbers'],formats:keys},null,2),'application/json')},
   check:()=>{$('#rr-flags').innerHTML=flags(current(),critic(current(),project.protocol,project.rows));$('#rr-flags').scrollIntoView({block:'center'})},
   include:()=>decide('include'),exclude:()=>decide('exclude'),pending:()=>decide('pending'),
   first:()=>open(project.rows.indexOf(completed(project).pending[0])),
   blank:()=>save('reviewer-B.csv',csv([votes,...project.rows.map(r=>[project.id,project.revision,r.id,r.hash,r.study,r.doi,r.pmid,...votes.slice(7).map(()=>'')])]),'text/csv'),
   auditcsv:()=>save('decisions.csv',csv(makeRows(project)),'text/csv'),
   flow:()=>save('study-flow.svg',flow(project),'image/svg+xml'),pool:calculate,
   chart:b=>{chart=b.dataset.type;page=0;draw();$('.rr-figtabs').scrollIntoView({block:'start'})},
   palette:()=>window.FigTheme?.open(),
   studio:()=>sendTo('figstudio',{title:project.protocol.title||'Meta-analysis',figures:[packageFigure(pickChart(computed),'Meta · '+chart+' · '+(page+1),project.protocol.title||'ResearchLab / Meta-analysis',csv(sourceRows(computed)),methods(computed),snapshot(el.querySelector('.rr-chart+.rl-read')))]}),
   svg:()=>save('meta-'+chart+'-'+(page+1)+'.svg',pickChart(computed),'image/svg+xml'),
   png:async()=>save('meta-'+chart+'-'+(page+1)+'.png',await asPNG(pickChart(computed))),
   effects:()=>save('estimates.csv',csv(sourceRows(computed)),'text/csv'),
   report:()=>save('review-report.html',asHTML(project,computed),'text/html;charset=utf-8'),
   bundle:()=>exportPackage(project,computed),
   transfer:()=>{const rows=computed.x.map(r=>({study:r.study,effect:r.yi,se:Math.sqrt(r.vi)}));if(!ratios.includes(computed.metric)||confirm(t('快速复算采用对数尺度，需取指数才回到比值。继续？','Quick pooling will use log effects. Exponentiate to obtain ratios. Continue?')))ctx.sendMeta(new File([csv(rows)],'effect-SE.csv',{type:'text/csv'}),'GEN')}
 })
 el.oninput=ev=>{
    const a=ev.target,name=a.name
    if(!name)return
    const v=a.type==='checkbox'?a.checked:a.value
    if(a.closest('#rr-protocol')&&!project.locked){project.protocol[name]=v;return}
    if(name==='query'){project.protocol.query=v;$('#rr-links').innerHTML=linkQ(v);return}
    if(name==='sourceText'){sourceText=v;return}
    if(a.closest('#rr-study')){
      const r=current()
      if(name!=='verified')invalidate(r,name)
      if(name.startsWith('risk_'))r.domains[name.slice(5)]=v
      else r[name]=v
      $('#rr-flags').innerHTML=flags(r,critic(r,project.protocol,project.rows))
      if(name==='format')draw()
    }
 }
 el.onchange=async ev=>{
   const a=ev.target,name=a.name,r=current()
   try{
     if(name==='viewPage'){$('#rr-page').textContent=clean(r.pages[+a.value-1]);return}
     if(name==='filter'){filter=a.value;draw();return}
     if(name==='page'){page=+a.value;draw();return}
     if(name==='method'||name==='inference'){const prior=project[name];try{project[name]=a.value;calculate()}catch(e){project[name]=prior;draw();throw e}return}
     if(!a.files?.length)return
     const file=a.files[0]
     if(a.id==='rr-load'){
       const list=[...a.files],buffer=[]
       if(list.reduce((s,f)=>s+f.size,0)>80*1024**2)message(t('单批文件总量请控制在 80 MB 内。','Keep each batch below 80 MB.'))
       await ctx.work(t('正在读取材料并定位候选证据','Reading records and locating evidence'),async()=>{for(const f of list)buffer.push(...await importSource(f,project.protocol));add(buffer);draw(true)})
     }else if(a.id==='rr-project'){
       if(file.size>80*1024**2)message(t('请分项目保存。','Use smaller projects.'))
       const data=validatedProject(JSON.parse(await file.text()))
       if(allowReplace()){reset(data);step=data.locked?data.rows.length?3:1:0;draw(true)}
     }else if(a.id==='rr-ballot'){readVotes(parseCSV(await file.text()),project);computed=null;draw()}
     else if(a.id==='rr-attach'){
       if(file.size>25*1024**2)message(t('全文文件过大。','Full text too large.'))
       const bytes=new Uint8Array(await file.arrayBuffer()),pages=/\.pdf$/i.test(file.name)?await readPDF(bytes):new TextDecoder().decode(bytes).split(/\f|\n===\n/)
       const hash=await sha(bytes);invalidate(r,'attached')
       r.source=file.name;r.hash=hash;r.pages=pages;r.record='text';r.page='1';r.quote='';r.candidates=propose(pages,project.protocol);r.ballot=null;r.override='';log('attach',{id:r.id,hash});draw()
     }else if(a.id==='rr-agent'){
       const z=JSON.parse(await file.text())
       if(z.id!==r.id||z.hash!==r.hash||!Number.isInteger(+z.page)||!z.quote||!clean(r.pages[+z.page-1]).includes(clean(z.quote)))message(t('建议缺少匹配的编号、来源或原文页码。','The proposal must match the study ID, hash, page and source quote.'))
       candidate({...z,...z.numbers})
     }
   }catch(e){ctx.warn(e.message)}
   finally{if(a.type==='file')a.value=''}
 }
 listenWhileMounted(el,()=>draw())
 listenWhileMounted(el,()=>{if(step===4||step===3)draw()},'lab-palette')
 draw()
}
