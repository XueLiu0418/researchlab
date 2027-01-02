import {snapshot} from './publishing-reading.mjs?v=e0e05098b7eaa4'
import {sendTo,packageFigure,receive} from './handoffs.mjs?v=e0e05098b7eaa4'
import {t,h,select,field,area,items,table,parseCSV,csv,zip,save,asPNG,styleSheet,listenWhileMounted,useButtons,palette} from './labkit.mjs?v=e0e05098b7eaa4'
import {guide,links,origin,sourceLinks,sources} from './gbd-guide.mjs?v=e0e05098b7eaa4'
import {fmt,word,resultTable,checklist,columns} from './gbd-tables.mjs?v=e0e05098b7eaa4'
import {graphic,figureOptions} from './gbd-figures.mjs?v=e0e05098b7eaa4'
let active='trend',carried=null
const sessions=new Map()
export function fromGBD(d){carried=d;active='trend'}

function blank(){return {form:{},data:null,p:null,meta:{},focus:'',tab:'',offset:0,result:null,pane:'chart',stage:0,err:'',confirmed:false}}
function state(){if(!sessions.has(active))sessions.set(active,blank());return sessions.get(active)}
const button=(act,label,css='',attrs='')=>`<button class="${css}" data-act="${act}" ${attrs}>${label}</button>`
const check=(name,s,v)=>`<label class="lx-check"><input type="checkbox" name="${name}" ${v?'checked':''}>${h(s)}</label>`
const nums=vals=>vals.map(v=>[v,String(v)])
const opts=vals=>vals.map(v=>[v,v])
const inputFile=(key,label)=>`<label class="lx-field"><span>${h(label)}</span><input type="file" name="${key}" accept=".csv,.xlsx,.tsv,.txt"></label>`
const explain=k=>['trend','ages','space'].includes(k)?t('公开示例','Public example'):t('模拟示例','Simulation')
const defaultC=(k,a)=>k==='system'?['haqi','uhc','ssci','risk'].filter(x=>a.includes(x)):k==='valid'?['haqi','uhc','ssci'].filter(x=>a.includes(x)):a.filter(x=>x.startsWith('risk_')).slice(0,8)
function formFor(s,kind=true){
 const f=new FormData()
 for(const [k,v] of Object.entries(s.form))if(v!=null)f.append(k,v)
 if(kind)f.set('settings',JSON.stringify(s.p))
 return f
}
function init(s,k,preset){
 const a=s.data,fields=a.fields
 const six=['deaths','incidence','prevalence','dalys','ylls','ylds'].every(x=>fields.includes(x))||a.dims.measure?.length===6
 const qci=k==='valid'&&six||six&&['system','mismatch','panel'].includes(k)
 const y=k==='ages'?['deaths','count','val']:k==='mismatch'?['qci','val']:['val','qci','rate','deaths']
 const p=s.p={method:k,filters:{},start:a.years[0],end:a.years.at(-1),outcome:y.find(x=>fields.includes(x))||fields[0]||'val',index:qci?'qci':'raw',
   basis:'number',unit:100000,breaks:1,knots:[],minimum:5,lag:3,B:999,rank:k==='panel'?'risk':'sdi',common:true,fixed:false,covars:defaultC(k,fields),paired:a.source==='simulation',locations:[]}
 if(!p.covars.length&&k==='mismatch'&&fields.includes('risk'))p.covars=['risk']
 for(const [key,values] of Object.entries(a.dims)){
    const q=key==='age'?/^(age.standard|年龄标化|年龄标准化)/i:key==='sex'?/^(both|男女合计)/i:key==='metric'?p.index==='qci'?/^(number|数量)/i:/rate|率/i:/^all causes$/i
    p.filters[key]=preset?.filters?.[key]||values.find(v=>q.test(v))||values[0]
 }
 if(preset){p.start=preset.start;p.end=preset.end;p.locations=preset.locations||[]}
 if(k==='trend'&&a.source==='wdi'&&!preset)p.locations=['中国','日本','南非'].filter(x=>a.places.includes(x))
 if(k==='ages'&&p.filters.metric&&/rate|率/i.test(p.filters.metric))p.basis='rate'
 if(['panel','equity'].includes(k)&&!fields.includes(p.rank))p.rank=fields.find(x=>x!==p.outcome&&x!=='population')||''
 if(k==='ages')delete p.filters.age
 if(qci)delete p.filters.measure
 const de=a.source==='eurostat',dw=a.source==='wdi',sim=a.source==='simulation'
 s.meta={description:de?t('全因死亡','All-cause mortality'):dw?t('儿童死亡率','Child mortality'):sim?t('模拟示例','Simulation'):'',
   release:de?'Eurostat · demo_magec / demo_pjan · 2000–2023':dw?'World Bank · WDI / UN IGME':sim?'ResearchLab · SIMULATION':'',
   unit:de?t('每 10 万人','Per 100,000'):dw?t('每千活产','Per 1,000 live births'):p.index==='qci'?'QCI':sim&&k==='equity'?t('每 10 万人','Per 100,000'):'',
   standard:de?'ESP 2013':'',exclusions:'',sensitivity:'',uncertainty:'',availability:'',limits:''}
 s.result=null;s.err='';s.stage=1;s.focus='';s.tab='';s.offset=0;s.pane='chart';s.confirmed=false
}
function nav(){
 return `<div class="gp-path"><a href="#home">← ${t('工具库','All tools')}</a><a href="#population">${t('长表筛选','Browse indicators')}</a><a href="#population/map">${t('地图、QCI 与贝叶斯 APC','Maps, QCI & Bayesian APC')}</a><a href="#rstats">${t('R 复算','R cross-checks')}</a></div>
 <header class="lx-head"><div><div class="lx-kicker">POPULATION HEALTH</div><h1>${t('趋势分解与健康公平','Trends, decomposition & equity')}</h1>
 <p class="lx-note">${t('选择研究问题，核对数据口径与假设，导出可复核的图表和方法记录。','Select a research question, verify assumptions and export figures with an audit trail.')}</p></div>
 <div class="lx-controls">${button('theme',t('图表配色','Figure colours'))}${button('guide',t('方法与文献','Methods & sources'))}</div></header>`
}
function menu(){
 const g=guide()
 return `<nav class="gp-menu" aria-label="${t('选择分析','Select a method')}">${Object.entries(g).map(([k,v],i)=>`<button data-act="mode" data-v="${k}" aria-pressed="${active===k}" title="${h(v[2])}"><span>${String(i+1).padStart(2,'0')}</span><div><b>${v[0]}</b><small>${v[1]}</small></div>${sessions.get(k)?.result?'<em>✓</em>':''}</button>`).join('')}</nav>`
}
function stagebar(s){
 return `<div class="gp-steps">${[t('来源','Sources'),t('设计','Design'),t('结果','Results')].map((x,i)=>button('step',`<span>${i+1}</span>${x}`,i===s.stage?'gp-active':'',`data-v="${i}" ${i===1&&!s.data||i===2&&!s.result?'disabled':''}`)).join('')}</div>`
}
function describe(k,d){
 const info=guide()[k]
 return `<details class="gp-detail" data-method><summary>${t('方法、解释与参考资料','Methods, interpretation & references')}</summary><div>
 <p>${h(info[4])}</p><p class="lx-warning">${h(info[5])}</p><div class="gp-links">${links(sourceLinks(d?.source,k))}</div></div></details>`
}
function intro(s,k){
 const g=guide()[k]
 return `<div class="gp-grid"><section class="lx-panel"><span class="lx-kicker">${g[1]}</span><h2>${g[0]}</h2>
 <p>${g[2]}</p><div class="lx-info">${g[3]}</div>
 <p class="lx-note">${t('地区使用 location 或 iso3，时间使用 year。支持标准长表与宽表。仅导入你有权使用的汇总数据。','Use location or iso3 plus year. Long and wide tables are supported. Use only authorised aggregate data.')}</p>
 <div class="lx-controls">${button('demo',t('运行','Run ')+explain(k),'lx-primary')}${button('template',t('下载示例表','Download template'))}</div>
 <p class="lx-note">${origin(k==='ages'?'eurostat':['trend','space'].includes(k)?'wdi':'simulation',k)}</p>
 <div class="gp-links">${links(sourceLinks(k==='ages'?'eurostat':['trend','space'].includes(k)?'wdi':'',k))}</div></section>
 <section class="lx-panel"><h2>${t('导入研究数据','Import study data')}</h2>${inputFile('file',t('主表 · CSV、TSV 或 XLSX','Main file · CSV, TSV or XLSX'))}
 ${k==='ages'?`${inputFile('popfile',t('可选 · 年龄别人口表','Optional · age-specific populations'))}${inputFile('ref',t('可选 · 标准人口表','Optional · age weights'))}<p class="lx-note">${t('人口表按地区、年份、年龄匹配。两表都有 sex 时也按性别匹配。标准表用 age 与 std_weight。已在主表中的列无需重复提供。','Population merges on place, year and age, also sex if present in both tables. The standard uses age and std_weight. Avoid duplicate fields.')}</p>`:''}
 ${['valid','equity','system','panel','mismatch'].includes(k)?`${inputFile('covfile',t('可选 · 地区年度协变量表','Optional · location-year covariates'))}<p class="lx-note">${t('按地区和年份左连接，仅带入新列。不能重复匹配同一地区年度。','A left join adds new fields by location and year. Duplicate keys are rejected.')}</p>`:''}
 <div class="lx-controls">${button('read',t('检查字段并继续','Check fields and continue'),'lx-primary')}</div>
 ${s.data?`<p class="lx-note">${h(s.data.name)} · ${s.data.n} ${t('行','rows')}</p>${button('step',t('继续当前数据','Continue with current source'),'','data-v="1"')}`:''}
 </section></div>`
}
const pickList=(name,label,values,selected)=>`<label class="lx-field"><span>${label}</span><select name="${name}" multiple size="${Math.min(values.length,6)}">${values.map(x=>`<option value="${h(x)}" ${selected.includes(x)?'selected':''}>${h(x)}</option>`).join('')}</select></label>`
function config(s,k){
 const a=s.data,p=s.p,m=s.meta,y=nums(a.years),fd=opts(a.fields),q=p.index==='qci'
 const extra=[]
 if(k==='trend')extra.push(select('breaks',t('最多自动断点','Maximum automatic knots'),nums([0,1,2]),p.breaks),field('knots',t('固定断点年 · 逗号分隔，优先使用','Fixed knots · comma-separated, overrides search'),p.knots.join(', ')),select('minimum',t('最短段长（含断点）','Minimum observations per segment'),nums([4,5,6,7,8,9,10]),p.minimum),select('lag',t('HAC 滞后阶数','HAC lag'),nums([0,1,2,3,4,5]),p.lag))
 if(k==='ages')extra.push(select('basis',t('输入口径','Input basis'),[['number',t('计数','Counts')],['rate',t('年龄别率','Age-specific rates')]],p.basis),
    select('unit',t('率的基数','Rate multiplier'),nums([100,1000,10000,100000,1000000]),p.unit),
    field('m-standard',t('标准人口名称与版本','Population standard & version'),m.standard))
 if(['equity','valid','space'].includes(k))extra.push(select('B',k==='valid'?t('置换次数 · 自助抽样另加 1','Permutations · bootstrap adds one'):k==='space'?t('置换次数','Permutations'):t('自助抽样次数','Bootstrap resamples'),nums(k==='equity'?[0,199,999,1999,9999]:[199,999,9999]),p.B))
 if(['system','valid','mismatch','space','panel'].includes(k))extra.unshift(select('index',t('结局来源','Outcome source'),[['raw',k==='valid'?t('既有 qci 与 pc1_qci','Existing qci & pc1_qci'):t('指定已有列','Existing column')],['qci',t('由六类计数校准 QCI','Derive QCI from six counts')]],p.index))
 if(['equity','panel'].includes(k))extra.push(select('rank',k==='panel'?t('时变风险变量','Time-varying exposure'):t('排序指标（低到高）','Rank (low to high)'),fd,p.rank))
 const checks=[]
 if(['equity','valid'].includes(k))checks.push(check('common',k==='valid'?t('全部效标使用同一完整样本','Use a common sample for all criteria'):t('固定完整地区，配对估计变化','Use a balanced panel and paired changes'),p.common))
 if(k==='equity')checks.push(check('fixed',t('固定末年排序变量','Fix ordering covariate at endpoint'),p.fixed))
 if(k==='draws')checks.push(check('paired',t('我已核实两个年份同一编号的抽样是联合生成的','I verified that matching draw IDs are jointly generated across years.'),p.paired))
 const covars=['valid','mismatch','system'].includes(k)
 const labels=a.fields.filter(x=>!['population','qci','pc1_qci','val','sdi','flip_pc2'].includes(x))
 const sFields=[select('start',t('起始年','First year'),y,p.start),select('end',t('终止年','Last year'),y,p.end),
    ...Object.entries(a.dims).filter(([f])=>!(k==='ages'&&f==='age'||q&&f==='measure')).map(([f,v])=>select('f-'+f,word(f),opts(v),p.filters[f])),
    ...(q||['draws','valid'].includes(k)?[]:[select('outcome',t('结局列','Outcome'),fd,p.outcome)]),...extra]
 return `<div class="gp-grid gp-setup"><section class="lx-panel"><div class="lx-between"><h2>${t('研究设计','Study design')}</h2><span class="lx-chip">${guide()[k][1]}</span></div>
   <div class="lx-grid">${sFields.join('')}</div><div class="gp-choices">${checks.join('')}</div>
   ${covars?`<fieldset><legend>${k==='valid'?t('外部效标','External criteria'):k==='mismatch'?t('选择同一单位的风险率','Risk rates in identical units'):t('额外解释变量','Additional predictors')}</legend><div class="gp-multi">${labels.map(x=>check('cov-'+x,x,p.covars.includes(x))).join('')}</div></fieldset>`:''}
   <details class="gp-detail"><summary>${t('限定地区','Limit locations')} · ${p.locations.length||t('全部','All')}</summary>
     ${pickList('locations',t('Ctrl / ⌘ 多选。空选表示纳入全部。','Ctrl / ⌘ for multiple locations. Empty includes all.'),a.places,p.locations)}
     ${button('all',t('恢复全部地区','Use all locations'))}</details>
   <div class="lx-controls">${button('run',t('运行分析','Run analysis'),'lx-primary')}${button('step',t('更换文件','Change source'),'','data-v="0"')}</div></section>
   <section class="lx-panel"><div class="lx-between"><h2>${t('数据核查','Data checks')}</h2><small>${a.n} × ${a.columns.length}</small></div>
     <div class="${a.source==='simulation'?'lx-warning':'lx-info'}">${h(origin(a.source,k))}</div><p class="lx-note">${h(guide()[k][3])}</p>
     <div class="gp-checks"><span>${h(a.name)}</span><span>${a.places.length} ${t('地区','locations')}</span><span>${a.years[0]}–${a.years.at(-1)}</span></div>
     ${a.joins?.map(x=>`<p class="lx-note">${h(x.source)} · ${x.matched} ${t('已匹配','matched')} · ${x.unmatched} ${t('缺失','unmatched')} · ${h(x.keys.join(' × '))}</p>`).join('')||''}
     ${table(Object.keys(a.preview[0]),a.preview.map(Object.values))}
     <div class="lx-grid">${field('m-unit',t('图中单位或结局名','Figure units or outcome'),m.unit)}${field('m-release',t('来源与版本','Source & version'),m.release)}</div>
     <details class="gp-detail"><summary>SHA-256</summary><code>${h(a.sha256)}</code></details>
   </section></div>`
}

function packNote(d,m){
 const g=guide()[d.method]
 return [m.description,g[0]+' · '+[d.start,d.end].join('–'),origin(d.source.source,d.method),m.release,
    t('纳入','Included')+' '+d.n+' '+t('行','rows')+' · '+d.places+' '+t('地区','locations'),
    Object.entries(d.parameters.filters).map(([k,v])=>word(k)+' '+v).join(', '),
    g[4],Object.entries(d.stats).map(([k,v])=>word(k)+' '+fmt(v)).join(' · '),g[5],
    ...checklist(d,m).slice(2).map(([l,v])=>l+' — '+(v||t('待作者补充','Author input needed')))].filter(Boolean).join('\n\n')
}
import {withFigures} from './reading-visual.mjs?v=e0e05098b7eaa4'
import {populationGuide} from './population-reading.mjs?v=e0e05098b7eaa4'
function figureView(s){
 const d=s.result,itemsList=figureOptions(d)
 const chart=graphic(d,s.focus,s.meta.unit),focus=s.focus||itemsList[0]||''
 const ctrl=itemsList.length>1?select('focus',t('显示地区、效标或页码','Display location, criterion or page'),opts(itemsList),focus):''
 return `<div class="lx-between">${ctrl}<div class="lx-controls">${button('theme',t('配色','Colours'))}${button('svg','SVG · 183 mm')}${button('png','PNG · 600 ppi')}${button('studio',t('加入组图','Figure studio'))}</div></div>
 <div class="gp-figure">${chart.preview}</div>${withFigures(populationGuide(d,focus,chart.caption,guide()[d.method][0],guide()[d.method][5]),[chart.preview,...chart.parts])}
 <p class="lx-note">${t('组图使用 183 mm 双栏版面，单图为 89 mm。SVG 保留文字与路径。图例与轴标题可在矢量编辑器中修改。','The 183 mm composition includes two 89 mm panels. SVG preserves text, paths and editable axes.')}</p>`
}
const priority='trends segments annual selection components standard_rates age_effects age_audit orders inequality resampling concentration ranked validation permutation leave_out strata matches qci global_moran transitions flow local_lisa excluded comparison coefficients residuals matched gaps risk_profile draw_intervals draw_check panel_models quintiles'.split(' ')
const shownTables=d=>Object.entries(d.tables).filter(([k,v])=>v?.length).sort(([a],[b])=>priority.indexOf(a)-priority.indexOf(b))
function dataView(s){
 const d=s.result,a=shownTables(d),rows=d.tables[s.tab]
 return `<div class="lx-between">${select('tab',t('结果表','Table'),a.map(([k,v])=>[k,word(k)+' · '+v.length]),s.tab)}
  <div class="lx-controls">${button('csv',t('下载当前表','Export table'))}${button('alltables',t('所有结果表','All tables'))}</div></div>
  ${resultTable(rows,s.offset)}
  <div class="lx-between gp-pagination"><small>${s.offset+1}–${Math.min(s.offset+20,rows.length)} / ${rows.length}</small><div class="lx-controls">${button('page','←','','data-v="-1" '+(s.offset===0?'disabled':''))}${button('page','→','','data-v="1" '+(s.offset+20>=rows.length?'disabled':''))}</div></div>
  ${d.calibration?`<details class="gp-detail"><summary>${t('PCA 载荷、方向和缩放参数','PCA loadings, direction and scaling')}</summary><pre>${h(JSON.stringify(d.calibration,null,2))}</pre></details>`:''}`
}
function notesView(s){
 const d=s.result,m=s.meta
 return `<div class="lx-between"><h2>${t('依据 GATHER 整理报告材料','Reporting notes guided by GATHER')}</h2>${links(['gather'])}</div>
 <p class="lx-note">${t('这些字段辅助作者整理资料。仍需按期刊要求逐项核对完整清单。填写内容只随本次导出保存。','These fields support reporting. Check the full journal requirements and GATHER checklist separately. Notes persist in exports.')}</p>
 <div class="lx-grid">
 ${[['description',t('研究问题、疾病与人群','Question, condition and population')],['release',t('来源、版本、提取日及许可','Source, release, extraction date and terms')],['unit',t('单位或图形轴标题','Unit or axis title')],['standard',t('分母与参考人口','Denominator and reference')]].map(([k,v])=>field('m-'+k,v,m[k])).join('')}
 ${[['exclusions',t('覆盖范围、缺失与排除','Coverage, missingness and exclusions')],['sensitivity',t('选模理由、敏感性分析','Rationale and sensitivity checks')],['uncertainty',t('区间类型与误差来源','Interval type and uncertainty')],['availability',t('代码、数据与共享许可','Code, data and permissions')],['limits',t('潜在偏倚与其他局限','Bias and additional limitations')]].map(([k,v])=>area('m-'+k,v,m[k]||'',2)).join('')}</div>
 <pre class="gp-methods">${h(packNote(d,m))}</pre>${button('notes',t('导出方法草稿','Download methods draft'))}`
}
function results(s,k){
 const d=s.result
 return `<section class="lx-panel gp-out"><div class="lx-between"><div><span class="lx-kicker">${guide()[k][1]} · ${d.start}–${d.end}</span>
 <h2>${h(guide()[k][0])}</h2></div><div class="lx-controls">${button('step',t('检查参数','Review settings'),'','data-v="1"')}${button('report',t('图表与报告包','Figures and report'),'lx-primary')}</div></div>
 <div class="gp-origin ${d.source.source==='simulation'?'sim':''}">${h(origin(d.source.source,k))} · ${d.n} ${t('行','rows')} · ${d.places} ${t('地区','locations')}</div>
 <div class="gp-stats">${Object.entries(d.stats).slice(0,7).map(([k,v])=>`<div><small>${h(word(k))}</small><b>${h(fmt(v==='number'?t('计数','Counts'):v==='rate'?t('率','Rate'):v))}</b></div>`).join('')}</div>
 <div class="gp-switch">${[['chart',t('论文图','Figures')],['data',t('完整结果表','Results')],['notes',t('报告与方法','Reporting')]].map(([id,title])=>button('pane',title,s.pane===id?'gp-active':'',`data-v="${id}"`)).join('')}</div>
 <div class="gp-content">${s.pane==='chart'?figureView(s):s.pane==='data'?dataView(s):notesView(s)}</div>
 <details class="gp-detail"><summary>${t('独立复算与数据安全','Independent reproduction & data handling')}</summary>
   <p>${t('复算包包含筛选后的输入数据、参数、Python 源码和环境版本。在解压目录执行 python gbd_methods.py 可重新生成结果。授权受限数据请勿公开转发。','The replay archive contains filtered input, settings, Python source and software versions. Run python gbd_methods.py in the extracted directory to regenerate results. Keep restricted inputs private.')}</p>
   ${check('confirm',t('我了解复算包包含输入数据，将按许可保管。','I understand that the replay archive contains input data and will follow data-use terms.'),s.confirmed)}
   <div class="lx-controls">${button('replay',t('保存独立复算包','Save replay package'),'','data-sensitive '+(s.confirmed?'':'disabled'))}</div>
 </details></section>`
}
const allCSV=d=>Object.fromEntries(shownTables(d).map(([k,v])=>{const heads=columns(v);return ['tables/'+k+'.csv',csv([heads,...v.map(r=>heads.map(z=>r[z]??''))])]}))
function report(s){
 const d=s.result,k=d.method,info=s.meta,figure=graphic(d,s.focus,info.unit),g=guide()[k],keys=sourceLinks(d.source.source,k)
 const pack={'estimates.json':JSON.stringify(d,null,2),'reporting.json':JSON.stringify(info,null,2),'methods.txt':packNote(d,info),
  'figures/combined.svg':figure.preview,'figures/a.svg':figure.parts[0],'figures/b.svg':figure.parts[1],'figures/caption.txt':figure.caption,
  'plot-settings.json':JSON.stringify({palette:palette(),focus:s.focus,width_mm:183,lettering:'editable SVG',time:new Date().toISOString()},null,2),
  'checklist.csv':csv([[t('条目','Item'),t('记录','Note')],...checklist(d,info)]),'references.txt':keys.map(k=>sources[k].join('   ')).join('\n'),...allCSV(d)}
 const summary=shownTables(d).slice(0,2).map(([k,z])=>`<h2>${h(word(k))} · ${z.length}</h2>${resultTable(z,0,12)}`).join('')
 pack['report.html']=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ResearchLab · ${h(g[0])}</title><style>body{font:15px/1.65 Arial,sans-serif;max-width:1030px;margin:38px auto;padding:0 25px;color:#1c3642}svg{width:100%;height:auto}h1{font-size:26px}h2{font-size:17px;margin-top:28px}pre{white-space:pre-wrap;font:inherit}div{overflow:auto}table{border-collapse:collapse;font-variant-numeric:tabular-nums}td,th{font-size:12px;text-align:right;padding:6px;border-bottom:1px solid #b4c5ce;white-space:nowrap}a{color:#285474;margin:5px;display:inline-block}code{overflow-wrap:anywhere}</style>
 <small>RESEARCHLAB · POPULATION / ${d.start}–${d.end}</small><h1>${h(g[0])} · ${h(info.description)}</h1><b>${h(origin(d.source.source,k))}</b>
 ${figure.preview}<p>${h(figure.caption)}</p>${summary}<small>${t('各表仅预览前 12 行。完整数据见 tables 目录。','Up to 12 rows per table. See tables/ for full results.')}</small>
 <h2>${t('分析与报告记录','Analysis and reporting notes')}</h2><pre>${h(packNote(d,info))}</pre>
 <h2>${t('参数与来源','Parameters and provenance')}</h2><code>${h(JSON.stringify({parameters:d.parameters,source:d.source,seed:d.seed}))}</code><p>${links(keys)}</p>`
 save('ResearchLab-population-'+k+'.zip',zip(pack),'application/zip')
}
export async function mount(main,ctx){
 styleSheet();main.innerHTML='<div class="lx gp" translate="no"></div>';const el=main.firstElementChild
 const incoming=receive('gbdpub')
 if(incoming){const q=incoming.question||'';active=/不平等|SII\b|inequal/i.test(q)?'equity':/分解|Das.Gupta/i.test(q)?'ages':/年龄标化|age.standard/i.test(q)?'ages':/QCI.*验证/i.test(q)?'valid':/draw|抽样/i.test(q)?'draws':'trend'}
 let s=state()
 const render=()=>{
   s=state()
   if(!el.isConnected)return
   el.innerHTML=nav()+`<div class="gp-shell">${menu()}<div class="gp-body">${stagebar(s)}${s.err?`<p role="alert" class="lx-warning">${h(s.err)}</p>`:''}${s.stage===0?intro(s,active):s.stage===1?config(s,active):results(s,active)}${describe(active,s.data)}</div></div>`
 }
 function fail(e){s.err=e.message||String(e);render()}
 async function run(k,session){
    const p=session.p
    if(p.start>p.end)throw Error(t('起始年晚于终止年。','Start year exceeds end year.'))
    if(['system','valid','mismatch'].includes(k)&&!p.covars.length)throw Error(t('请先勾选变量。','Select at least one variable.'))
    if(p.knots.some(v=>!Number.isInteger(v)))throw Error(t('断点应为整数年份。','Breakpoints must be integer years.'))
    const v=await ctx.api('burden/paper',formFor(session))
    session.result=v;session.tab=shownTables(v)[0][0];session.offset=0;session.stage=2;session.pane='chart';session.focus=figureOptions(v)[0]||'';session.err=''
    render()
 }
 async function load(form,preset,auto=false){
   const k=active,session=blank();session.form=form
   await ctx.work(t('核对来源与分析口径','Checking data and scope'),async()=>{
     try{
       const {prepareTableFile}=await import('./sheet-in.mjs?v=e0e05098b7eaa4')
       for(const field of Object.keys(form))if(form[field]?.size)form[field]=await prepareTableFile(form[field])
       session.data=await ctx.api('burden/profile',formFor(session,false));init(session,k,preset)
       sessions.set(k,session);render()
       if(auto)await run(k,session)
     }catch(e){fail(e)}
   })
 }
 useButtons(el,ctx,{
    mode:b=>{active=b.dataset.v;render()},theme:()=>window.FigTheme?.open?.(),
    guide:()=>{const d=el.querySelector('[data-method]');d.open=true;d.scrollIntoView({block:'nearest'})},
    demo:()=>load({demo:active},null,true),
    read:()=>{
      const form={}
      for(const i of el.querySelectorAll('input[type=file]'))if(i.files?.length)form[i.name]=i.files[0]
      if(!form.file)throw Error(t('请先选择主表。','Choose the primary file first.'))
      return load(form)
    },
    template:async()=>{const r=await fetch('/api/burden/example/'+active);if(!r.ok)throw Error(t('下载失败，请重试。','Download failed. Please try again.'));save('Population-'+active+'.csv',await r.blob())},
    step:b=>{s.stage=Number(b.dataset.v);s.err='';render()},
    pane:b=>{s.pane=b.dataset.v;render()},
    run:()=>ctx.work(t('运行疾病负担分析','Running burden analysis'),async()=>{try{await run(active,s)}catch(e){fail(e)}}),
    all:()=>{s.p.locations=[];s.result=null;render()},
    page:b=>{s.offset+=20*Number(b.dataset.v);render()},
    csv:()=>save(s.tab+'.csv',csv(s.result.tables[s.tab]),'text/csv;charset=utf-8'),
    alltables:()=>save('Population-tables.zip',zip(allCSV(s.result)),'application/zip'),
    png:async()=>save('population-'+active+'.png',await asPNG(graphic(s.result,s.focus,s.meta.unit).preview,4323)),
    studio:()=>sendTo('figstudio',{title:s.meta.description||active,figures:[packageFigure(graphic(s.result,s.focus,s.meta.unit).preview,'Population health · '+active,s.meta.release,JSON.stringify(s.result),packNote(s.result,s.meta),snapshot(el))]}),
    svg:()=>save('population-'+active+'.svg',graphic(s.result,s.focus,s.meta.unit).preview,'image/svg+xml'),
    report:()=>report(s),notes:()=>save('Population-notes.txt',packNote(s.result,s.meta),'text/plain;charset=utf-8'),
    replay:()=>ctx.work(t('整理复算文件','Preparing replay files'),async()=>{if(!s.confirmed)return;save('Population-'+active+'-replay.zip',await ctx.api('burden/replay',formFor(s),true))})
 })
 el.oninput=ev=>{
   const f=ev.target
   if(f.name?.startsWith('m-')){
     s.meta[f.name.slice(2)]=f.value
     const pre=el.querySelector('.gp-methods');if(pre&&s.result)pre.textContent=packNote(s.result,s.meta)
   }
 }
 el.onchange=ev=>{
   const f=ev.target,n=f.name,v=f.value,p=s.p
   if(!n||f.type==='file'||n.startsWith('m-'))return
   if(n==='confirm'){s.confirmed=f.checked;el.querySelector('[data-sensitive]').disabled=!f.checked;return}
   if(n==='tab'){s.tab=v;s.offset=0;render();return}
   if(n==='focus'){s.focus=v;render();return}
   s.result=null;s.err='';s.confirmed=false
   if(n.startsWith('cov-'))p.covars=Array.from(el.querySelectorAll('[name^="cov-"]:checked'),q=>q.name.slice(4))
   else if(n.startsWith('f-'))p.filters[n.slice(2)]=v
   else if(n==='locations')p.locations=[...f.selectedOptions].map(x=>x.value)
   else if(n==='knots')p.knots=v.split(/[,，\s]+/).filter(Boolean).map(Number)
   else if(n==='index'){
     p.index=v;if(v==='qci')delete p.filters.measure
     else if(s.data.dims.measure)p.filters.measure=s.data.dims.measure[0]
     if(v==='qci')s.meta.unit='QCI'
     render()
   }else if(Object.hasOwn(p,n))p[n]=f.type==='checkbox'?f.checked:typeof p[n]==='number'?Number(v):v
   const b=el.querySelector('[data-act="step"][data-v="2"]');if(b)b.disabled=true
 }
 listenWhileMounted(el,render);listenWhileMounted(el,()=>{if(s.result&&s.stage===2&&s.pane==='chart')render()},'lab-palette')
 render()
 if(incoming?.file){carried=null;await load({file:incoming.file})}
 else if(carried){const q=carried;carried=null;await load({token:q.token},q)}
}
