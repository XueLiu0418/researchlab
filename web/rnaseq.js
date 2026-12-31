import {snapshot} from './publishing-reading.mjs?v=6c2d9b324fe704'
import {sendTo,receive,packageFigure} from './handoffs.mjs?v=6c2d9b324fe704'
import {h,n,t,english,area,select,field,table,csv,save,sha,zip,palette,asPNG,styleSheet,listenWhileMounted,useButtons} from './labkit.mjs?v=6c2d9b324fe704'
import {defaults,metadata,groups,parseExpression,design,pathwayFile,inputFiles,validate} from './rna-design.mjs?v=6c2d9b324fe704'
import {parseJob,methods,qcFlags,geneValues,report,method,setTable,geneTable,references} from './rna-results.mjs?v=6c2d9b324fe704'
import {program,readFiles} from './rna-analysis.mjs?v=6c2d9b324fe704'
import {runTemplate} from './r-runtime.mjs?v=6c2d9b324fe704'
import {figure,geneFigure} from './rna-figures.mjs?v=6c2d9b324fe704'
const button=(act,label,primary=false,attrs='')=>`<button data-act="${act}" class="${primary?'lx-primary':''}" ${attrs}>${h(label)}</button>`
const check=(k,label,v)=>`<label class="lx-check"><input name="${k}" type="checkbox" ${v?'checked':''}>${h(label)}</label>`
const num=(k,label,v,lo=0,hi=100000,step=1)=>field(k,label,v,`type="number" min="${lo}" max="${hi}" step="${step}"`)
const warn=s=>`<div class="lx-warning">${h(s)}</div>`
const hint=s=>`<div class="lx-info">${h(s)}</div>`
const panel=(s,cls='')=>`<section class="lx-panel ${cls}">${s}</section>`
const ctl=s=>`<div class="lx-controls">${s}</div>`
const grid=(s,k=2)=>`<div class="lx-grid" style="--n:${k}">${s}</div>`
const stats=v=>`<div class="lx-grid lx-counts" style="--n:${v.length}">${v.map(([k,x])=>`<div class="lx-stat"><small>${h(k)}</small><b>${h(x)}</b></div>`).join('')}</div>`
const upload=(name,title,accept='.csv,.tsv,.txt')=>`<label class="lx-field"><span>${h(title)}</span><input type="file" name="${name}" accept="${accept}"></label>`
const remote=async f=>{const res=await fetch(new URL('./samples/'+f,import.meta.url));if(!res.ok)throw Error('Example unavailable · '+f);return res.text()}
const sourceFile=async f=>{if(!f)throw Error(t('请同时选择表达矩阵和样本信息。','Select an expression matrix and a sample sheet.'));if(f.size>70000000)throw Error(t('文件超过 70 MB。','File exceeds 70 MB.'));return f.text()}
const readExample=()=>Promise.all(['rna.csv','rna_meta.csv'].map(remote))
const rnaTab=()=>[t('数据来源','Inputs'),t('实验设计','Design'),t('样本质控','Sample QC'),t('差异表达','Expression'),t('通路检验','Pathways'),t('图版与复算','Figures & replay')]
const figureNames=()=>({overview:t('差异表达组图','Expression panels'),qc:t('样本质控组图','QC panels'),path:t('通路组图','Pathway panels'),pca:'PCA',matrix:t('样本相关矩阵','Correlation matrix'),volcano:t('火山图','Volcano plot'),ma:'MA',heat:t('基因热图','Heatmap'),agree:t('模型一致性','Model agreement'),trend:t('均值–方差','Mean–variance'),library:t('文库与样本','Library and sample'),camera:'CAMERA',ora:'ORA'})
const extraFields=()=>({source:t('数据来源与登录号','Source and accession'),species:t('物种、参考基因组和注释版本','Species, genome build and annotation release'),upstream:t('建库、质控、比对和计数方法','Library prep, read QC, alignment and quantification'),independence:t('生物学重复、随机化和排除标准','Biological replicates, randomisation and exclusions'),batch:t('批次分配与潜在混杂','Batch allocation and potential confounding'),availability:t('数据与代码可用性','Data and code availability')})
const initial=()=>({stage:0,source:'',meta:null,o:null,a:null,matrix:'',files:{},hashes:{},notes:{},search:'',filter:'all',page:0,detail:'',which:'overview',error:'',type:'counts',demo:false,ack:false})
let s=initial()
function source(){
 return `<div class="rna-front"><div>${panel(`<h2>${t('导入两张表','Import two tables')}</h2>
 <p class="lx-note">${t('支持 UTF-8 CSV 和 TSV。第一列用唯一的基因编号，后续每列对应一个样本。样本信息表每个样本一行。','Use UTF-8 CSV or TSV. Put unique gene IDs first, then one column per sample. The metadata needs one row per sample.')}</p>
 ${upload('matrix',t('表达矩阵','Expression matrix'))}${upload('metadata',t('样本信息','Sample metadata'))}${upload('gmt',t('可选 · 自定义基因集 GMT','Optional · Gene sets in GMT format'),'.gmt,.txt')}
 ${select('sourceType',t('矩阵类型','Expression scale'),[['counts',t('原始计数（非负整数）','Raw counts (non-negative integers)')],['log2',t('已标准化的 log₂ 表达量','Normalised log₂ expression')]],s.type)}
 ${ctl(button('inspect',t('核对样本与设计','Review samples and design'),true)+button('examplefiles',t('下载两张示例表','Download templates')))}
 ${s.meta?hint(s.source)+button('stage',t('继续当前设计','Continue current design'),false,'data-v="1"'):''}`,'rna-upload')}</div>
 <aside>${panel(`<div class="lx-kicker">GEO · GSE52778</div><h2>${t('配对样本公开示例','Public paired example')}</h2>
 <p>${t('人气道平滑肌细胞，地塞米松处理与对照。仅选 4 个细胞系的 8 个样本，未纳入含沙丁胺醇的其他条件。','Dexamethasone versus control in human airway smooth muscle cells. Eight samples from four cell lines, excluding albuterol conditions.')}</p>
 ${stats([[t('基因','Genes'),'63,677'],[t('配对','Pairs'),4],[t('样本','Samples'),8]])}
 <p class="lx-note">airway 1.30.0 · LGPL &nbsp; / &nbsp; Reactome v99 · CC0</p>
 ${ctl(button('demo',t('运行配对示例','Run paired example'),true)+button('designDemo',t('先看实验设计','Inspect design')))}
 <p class="lx-note"><a href="https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE52778" target="_blank" rel="noopener noreferrer">GEO</a>　<a href="https://doi.org/10.1371/journal.pone.0099625" target="_blank" rel="noopener noreferrer">Himes et al. 2014</a>　<a href="https://reactome.org/download-data" target="_blank" rel="noopener noreferrer">Reactome</a></p>`,'rna-example')}
 ${panel(`<h3>${t('分析从表达矩阵开始','Scope of this analysis')}</h3><p class="lx-note">${t('请预先完成原始读段质控、比对、计数和技术重复处理。不要将 TPM、FPKM、行 Z 分数或百分比当作原始计数。','Complete read QC, alignment, quantification and technical replicate handling upstream. Do not enter TPM, FPKM, row z scores or percentages as counts.')}</p>
 <a href="#open/rna">${t('打开转录组快速分析','Open the classic RNA workflow')} →</a>`)}</aside></div>`
}
function current(){
 if(!s.parsed||s.parsed.mode!==s.o.mode)s.parsed=parseExpression(s.matrix,s.o.mode)
 return design(s.meta,s.parsed,s.o)
}
function options(){
 const o=s.o,met=s.meta,all=met.headers.map((v,i)=>[i,v]),extra=[[-1,t('不使用','None')],...all],g=groups(met,o.group).map(v=>[v,v]),count=o.mode==='counts'
 let d,err
 try{d=current()}catch(e){err=e.message}
 const alg=count?[['edgeR',t('edgeR 准似然模型','edgeR quasi-likelihood')],['voom','limma–voom']]:[['trend','limma–trend']]
 const cols=met.headers
 return `<div class="rna-design"><div>${panel(`<h2>${t('样本与对比','Samples and contrast')}</h2><p class="lx-note">${h(s.source)}</p>
 ${grid(select('sample',t('样本编号','Sample ID'),all,o.sample)+select('group',t('分组变量','Condition'),all,o.group)+select('ref',t('对照组','Reference'),g,o.ref)+select('test',t('比较组','Test'),g,o.test))}
 ${hint(t('效应方向为 ','Effect direction · ')+o.test+' − '+o.ref)}
 ${grid(select('pair',t('配对编号','Pair ID'),extra,o.pair)+select('batch',t('分类批次','Categorical batch'),extra,o.batch)+select('cov',t('连续协变量','Numeric covariate'),extra,o.cov)+select('mode',t('表达量类型','Scale'),[['counts',t('原始计数','Raw counts')],['log2',t('标准化 log₂','Normalised log₂')]],o.mode))}
 <p class="lx-note">${t('供体与批次按固定效应处理，连续协变量标准化。若批次已包含在供体差异内，不能同时估计两个独立效应。','Pairs and batches enter as fixed effects. The numeric term is standardised. Nested factors can make separate effects non-estimable.')}</p>`)}
 ${panel(`<h2>${t('建模与阈值','Model and thresholds')}</h2>
 ${grid(select('method',t('主分析','Primary analysis'),alg,o.method)+select('nullModel',t('检验的原假设','Null hypothesis'),[['zero',t('效应为零，之后筛选倍数','Zero effect, post-hoc FC filter')],['interval',t('效应不超过阈值 · TREAT','Effect within threshold · TREAT')]],o.nullModel)+num('alpha','BH FDR',o.alpha,.00000001,.5,.01)+num('fold','|log₂ FC|',o.fold,0,15,.1)+(count?num('filter','filterByExpr · min.count',o.filter,0,1000000)+num('total','min.total.count',o.total,0,10000000):'')+num('feat',t('PCA 高变特征数','PCA feature cap'),o.feat,5,10000)+select('correlation',t('样本相关','Correlation'),[['pearson','Pearson'],['spearman','Spearman']],o.correlation))}
 ${o.nullModel==='interval'?hint(t('直接检验 |log₂FC| 是否超过指定阈值。','Directly test whether |log₂FC| exceeds the chosen threshold.')):''}
 ${check('robust',t('稳健经验贝叶斯估计','Robust empirical Bayes'),o.robust)}
 ${count?check('both',t('同时比较 edgeR 与 limma–voom','Compare edgeR and limma–voom on this design'),o.both):''}`)}</div>
 <aside>${panel(`<h2>${t('设计核对','Design diagnostics')}</h2>
 ${d?stats([[t('对照样本','Reference'),d.n0],[t('比较样本','Test'),d.n1],[t('秩 / 残差 df','Rank / df'),d.rank+' / '+d.df]])+
 hint(t('编号一一对应，矩阵满秩。','Exact ID matching and full design rank.'))+
 d.notes.map(warn).join('')+
 (d.discard.length?warn(t('仅分析指定两组，排除 ','Other groups excluded · ')+d.discard.join(', ')):'')+
 `<details open><summary>${t('样本顺序','Sample order')} · ${d.a.length}</summary>${table(['ID',...cols],d.a.map(r=>[r.key,...r.m]))}</details>
 <details><summary>${t('实际设计矩阵','Model matrix')}</summary>${table(['ID',...d.mapping],d.matrix.map((r,i)=>[d.a[i].key,...r.map(x=>Number(x.toPrecision(6)))]))}</details>`:warn(err)}
 <details><summary>${t('原始样本表','Input sample sheet')}</summary>${table(cols,met.data.slice(0,250))}</details>`)}
 ${panel(`<h2>${t('基因集与富集','Pathways and gene sets')}</h2>
 ${select('annotation',t('注释库','Gene-set source'),[['reactome',t('人类 Ensembl · Reactome v99','Human Ensembl · Reactome v99')],...(s.gmt?[['gmt',t('自定义 GMT','Supplied GMT')]]:[]),['off',t('跳过基因集检验','Skip gene sets')]],o.annotation)}
 ${o.annotation==='off'?'':grid(num('minSet',t('最小集合','Minimum size'),o.minSet,2,5000)+num('maxSet',t('最大集合','Maximum size'),o.maxSet,2,20000))+check('ignoreVersion',t('匹配时去除 Ensembl 版本后缀','Ignore Ensembl version suffixes for matching'),o.ignoreVersion)}
 <p class="lx-note">${t('其他物种或基因符号请提供匹配物种和编号类型的 GMT。仅使用直接注释。','Provide matching GMT sets for other species or gene symbols. The built-in collection uses direct annotations.')}</p>
 ${check('ack',t('已核对数据尺度、生物学重复及分组方向','I reviewed the input scale, biological replicates and contrast direction'),s.ack)}
 ${ctl(button('run',t('运行转录组分析','Run RNA analysis'),true,!d||!s.ack?'disabled':'')+button('stage',t('返回导入','Back to inputs'),false,'data-v="0"'))}
 <small>${t('首次运行下载 R 和所需包，计数与分组留在此页面。','The first run loads R and packages. Counts and metadata stay in this tab.')}</small>`)}</aside></div>`
}
import {expressionGuide} from './expression-reading.mjs?v=6c2d9b324fe704'
function imageBox(a,k){
 const svg=getFig(a,k)
 const title=figureNames()[k]||t('单基因表达','Feature expression')
 return `<div class="rna-image"><div class="lx-between"><h3>${h(title)}</h3>${ctl(button('svg','SVG',false,'data-k="'+k+'"')+button('png','PNG · 600 dpi',false,'data-k="'+k+'"')+button('studio',t('加入组图','Figure studio'),false,'data-k="'+k+'"'))}</div><div class="lx-chart ${['overview','path','qc'].includes(k)?'':'rna-small'}">${svg}</div>${expressionGuide(a,k,figureNames(),qcFlags(a),k==='gene'?geneValues(a,a.focus):[],key=>key===k?svg:getFig(a,key))}</div>`
}
function getFig(a,k){return k==='gene'?geneFigure(a,a.focus,geneValues(a,a.focus)):figure(a,k)}
function qc(a){
 const flags=qcFlags(a),m=a.o.mode==='counts',v=a.variance
 return panel(`<div class="lx-between"><h2>${t('过滤与样本分布','Filtering and sample distributions')}</h2>${button('stage',t('查看差异表达','Explore expression'),true,'data-v="3"')}</div>
 ${stats([[t('输入特征','Input features'),a.d.genes.length],[t('进入检验','Tested'),a.all_results.length],[t('未保留','Filtered'),a.d.genes.length-a.all_results.length],['PC1 + PC2',n(v[1].cumulative*100,1)+'%']])}
 ${a.d.notes.map(warn).join('')}
 ${flags.length?flags.map(warn).join(''):hint(t('未触发预设的样本检查提示，仍需结合实验记录核对。','No preset sample flag was triggered. Review the experiment record as well.'))}
 ${imageBox(a,'qc')}
 <p class="lx-note">${t('PCA 采用未额外移除批次的标准化矩阵。模型中的批次校正与图中样本结构可能不同。','PCA uses normalised expression before any batch removal. Batch adjustment occurs in the model.')}</p>`)+panel(`<h2>${t('样本质量表','Sample quality table')}</h2>
 ${table(['ID',t('样本','Sample'),t('分组','Group'),...(m?[t('总计数','Total'),t('检出基因','Detected'),t('前 10 占比','Top 10'),'TMM',t('有效文库','Effective library')]:[]),t('中位数','Median'),'IQR',t('相关中位数','Median r')],a.sample_qc.map((q,i)=>{const x=a.d.a[i];return [x.key,x.id,x.group,...(m?[q.raw_library,q.detected,n(q.top10_fraction*100,1)+'%',n(q.TMM),Math.round(q.effective_library)]:[]),n(q.median_log_expression,2),n(q.IQR,2),n(q.median_cor)]}))}
 <small>${t('探索性提醒条件包括文库相差超过 3 倍、前十基因占比超过 50%、TMM 超出 0.5–2 或相关中位数低于 0.8。不会自动删除样本。','Exploratory flags include a >3-fold depth range, top-ten fraction >50%, TMM outside 0.5–2 or median correlation below 0.8. No automatic exclusion.')}</small>
 <details><summary>${t('主成分与载荷','Components and loadings')}</summary>${table(['PC',t('解释方差','Variance'),t('累计','Cumulative')],v.slice(0,10).map(r=>[r.pc,n(100*r.proportion,2)+'%',n(100*r.cumulative,2)+'%']))}${button('raw',t('导出载荷表','Export loadings'),false,'data-k="loadings"')}</details>`)
}
function chosen(a){
 const f=s.filter,q=s.search.trim().toLowerCase()
 return a.all_results.filter(r=>(f==='all'||f==='hit'&&r.direction||f==='up'&&r.direction===1||f==='down'&&r.direction===-1||f==='discord'&&r.edgeR_direction!==r.limma_direction)&&(!q||a.d.genes[r.id-1].toLowerCase().includes(q)))
}
function geneRows(a){
 const z=chosen(a),num=25,both=a.o.mode==='counts'&&a.o.both,pages=Math.max(1,Math.ceil(z.length/num))
 s.page=Math.min(s.page,pages-1)
 const w=z.slice(num*s.page,num*(s.page+1))
 const subtitle=a.o.method==='edgeR'?a.o.nullModel==='interval'?t('效应阈值检验','Threshold test'):'F':'t'
 return `<div class="lx-between"><small>${z.length} ${t('个基因','genes')} · ${s.page+1} / ${pages}</small>${ctl(button('prev',t('上一页','Previous'),false,!s.page?'disabled':'')+button('next',t('下一页','Next'),false,s.page>=pages-1?'disabled':'')+button('gcsv',t('导出筛选结果','Export selection'),false,z.length?'':'disabled'))}</div>
 <div class="lx-scroll"><table><thead><tr>${[t('基因编号','Feature'),t('方向','Call'),'log₂ FC',t('均值','Mean'),subtitle,'P','FDR',...(both?['edgeR FC₂','voom FC₂','edgeR FDR','voom FDR']:[])].map(x=>'<th>'+h(x)+'</th>').join('')}</tr></thead>
 <tbody>${w.map(r=>`<tr class="${r.id===a.focus?'rna-active':''}"><td><button data-act="focus" data-id="${r.id}">${h(a.d.genes[r.id-1])}</button></td><td>${r.direction>0?'↑':r.direction<0?'↓':'—'}</td>${[r.log2FC,r.mean_expression,r.statistic,r.p_value,r.FDR,...(both?[r.edgeR_log2FC,r.limma_log2FC,r.edgeR_FDR,r.limma_FDR]:[])].map(x=>'<td>'+n(x,4)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`
}
function genes(a){
 const o=a.o,q=a.concordance[0],both=o.mode==='counts'&&o.both
 return panel(`<div class="lx-between"><h2>${method(o)} · ${h(o.test)} − ${h(o.ref)}</h2>${ctl(button('gall',t('全量基因表','All tested genes'))+button('volcanoBio',t('编辑火山图','Edit volcano'))+button('heatBio',t('表达热图','Expression heatmap'))+button('goBio',t('人类 GO 富集','Human GO enrichment'))+button('stage',t('查看通路检验','View gene sets'),true,'data-v="4"'))}</div>
 ${stats([[t('进入检验','Tested'),a.all_results.length],[t('上调','Higher'),a.up],[t('下调','Lower'),a.down],[t('其余','Other'),a.all_results.length-a.up-a.down]])}
 ${hint((o.nullModel==='interval'?'H₀  |log₂FC| ≤ '+o.fold:'H₀  log₂FC = 0')+'　·　BH FDR ≤ '+o.alpha+'　·　|log₂FC| ≥ '+o.fold)}
 ${both?`<p class="lx-note">${t('两种模型的效应相关','Effect concordance')} Spearman ρ = ${n(q.Spearman,4)}　·　${t('共同入选且同向','Selected in both, same sign')} ${q.same_direction}　·　Jaccard ${n(q.jaccard)}　·　${t('同一数据上的敏感性分析','Sensitivity check on the same observations')}</p>`:''}
 ${imageBox(a,'overview')}`)+panel(`<h2>${t('逐基因查看','Feature explorer')}</h2>
 ${grid(field('search',t('按编号搜索','Find by ID'),s.search,'type="search" autocomplete="off"')+select('selection',t('筛选规则','Selection'),[['all',t('全部','All')],['hit',t('符合阈值','Selected')],['up',t('上调','Higher')],['down',t('下调','Lower')],...(both?[['discord',t('两种模型判定不同','Different calls between models')]]:[])],s.filter))}
 <div id="rna-list">${geneRows(a)}</div><div id="rna-focus">${geneFocus(a)}</div>`)
}
function geneFocus(a){
 const vals=geneValues(a,a.focus)
 return grid(imageBox(a,'gene')+`<div><h3>${h(a.d.genes[a.focus-1])}</h3>${table(['ID',t('样本','Sample'),t('分组','Group'),a.o.mode==='counts'?'log₂ CPM':'log₂ E'],a.d.a.map((r,i)=>[r.key,r.id,r.group,n(vals[i],4)]))}<small>${t('每个点对应一个样本，配对时以细线相连。图上显示标准化表达量，模型效应另按设计矩阵估计。','Each point is a sample. Lines join pairs. Plots show normalised expression. Model effects use the full design.')}</small></div>`)
}
function pathwayTable(a,key){
 const z=a[key],ora=key==='enrichment'
 return panel(`<div class="lx-between"><h2>${ora?t('方向性过度富集 · ORA','Directional over-representation · ORA'):t('竞争性检验 · CAMERA','Competitive test · CAMERA')}</h2>${button('pathCSV',t('全量结果 CSV','Full results CSV'),false,'data-k="'+key+'" '+(z.length?'':'disabled'))}</div>
 <p class="lx-note">${ora?t('在有集合注释并有检验结果的背景上使用单侧超几何检验，两个方向一起做 BH 校正。','One-sided hypergeometric tests use all tested, annotated genes. BH correction spans both directions.'):t('将集合与其余表达特征比较，集合内相关系数设为 0.01。按该检验族独立做 BH 校正。','Each set is compared with remaining features, with within-set correlation 0.01. BH correction applies to the CAMERA family.')}</p>
 <div class="lx-info">${t('检验数','Tests')} ${z.length}　·　FDR ≤ ${a.o.alpha}　${z.filter(r=>r.FDR!==null&&r.FDR<=a.o.alpha).length}</div>
 ${table([t('集合','Set'),t('方向','Direction'),t('大小','Size'),...(ora?[t('命中','Hits'),t('期望','Expected'),'O/E']:[]),'P','FDR'],z.slice(0,100).map(q=>{const w=a.sets.sets[q.set-1];return [w.id+' · '+w.name,q.direction===1?'↑':'↓',q.size,...(ora?[q.hits,n(q.expected),n(q.enrichment)]:[]),n(q.p_value,4),n(q.FDR,4)]}))}
 <small>${t('按 FDR 展示前 100 项，含未达阈值的条目。方向表示相对表达变化，不能直接推断机制。','First 100 tests by FDR, including non-hits. Direction describes expression and does not establish a mechanism.')}</small>`)
}
function paths(a){
 const z=a.pathway_audit[0]
 if(a.o.annotation==='off')return panel(hint(t('当前设计已跳过集合检验，返回实验设计可开启。','Gene-set tests are off. Enable them in Design.'))+button('stage',t('返回实验设计','Edit design'),false,'data-v="1"'))
 return panel(`<h2>${a.o.annotation==='reactome'?'Reactome · v99':t('自定义基因集','User GMT')}</h2>
 ${stats([[t('输入集合','Source sets'),a.sets.sets.length],[t('匹配基因','Matched IDs'),a.sets.n],[t('背景基因','ORA universe'),z.universe],[t('检验集合','CAMERA sets'),z.n_sets]])}
 ${a.pathways.length?imageBox(a,'path'):warn(t('没有满足条件的集合。请检查物种、标识符及集合大小。','No eligible set. Check species, identifiers and size constraints.'))}`)+pathwayTable(a,'pathways')+pathwayTable(a,'enrichment')
}
function exporting(a){
 const opts=Object.entries(figureNames()).filter(([k])=>!(['path','camera','ora'].includes(k)&&!a.pathways.length)&&!(k==='agree'&&(a.o.mode!=='counts'||!a.o.both)))
 return panel(`<div class="lx-between"><h2>${t('图版与方法记录','Figure files and methods')}</h2>${ctl(button('raw',t('标准化矩阵','Normalised matrix'),false,'data-k="expression"')+button('report',t('下载完整复算包','Download full replay ZIP'),true))}</div>
 <p class="lx-note">${t('单栏 89 mm，双栏 183 mm。可使用顶部配色工具更新图版。PNG 按所选图幅生成 600 dpi 像素数。完整包包含可编辑 SVG 和原始数值输入。','Single-column width 89 mm, double-column width 183 mm. Recolour from the palette menu. PNG dimensions correspond to 600 dpi. The full archive includes editable SVG and numeric inputs.')}</p>
 ${select('which',t('选择图版','Figure'),opts,s.which)}
 ${imageBox(a,s.which)}`)+panel(`<h2>${t('方法与结果草稿','Methods and results draft')}</h2><p>${methods(a).map(h).join(' ')}</p>
 ${ctl(button('methods',t('导出方法文本','Export methods'))+button('script',t('下载主分析脚本','Download analysis.R'))+button('raw','session.txt',false,'data-k="session"'))}
 ${hint(t('本页直接执行 R。计数分析包另含桌面 DESeq2 敏感性分析脚本，需要本地 Bioconductor 环境。请在独立目录运行。','R runs in this tab. For counts, the ZIP also contains a desktop DESeq2 sensitivity script requiring Bioconductor. Run it in a separate working copy.'))}
 <details><summary>${t('运行日志与版本','Run log and versions')}</summary><pre>${h(a.log+'\n'+a.session)}</pre></details>
 <details><summary>${t('参考资料与数据许可','References and data licences')}</summary>${references(a).map(r=>{const [x,url]=r.split(' · ');return '<p class="lx-note"><a href="'+h(url)+'" target="_blank" rel="noopener noreferrer">'+h(x)+'</a></p>'}).join('')}</details>`)+panel(`<h2>${t('投稿信息核对','Reporting notes')}</h2>
 <p class="lx-note">${t('以下内容需要实验记录支持。补充后将随复算包保存。平台无法从计数矩阵验证原始读段质量或伦理审批。','Complete these fields from study records for inclusion in the archive. Read-level quality and ethics approval cannot be verified from counts.')}</p>
 ${grid(Object.entries(extraFields()).map(([k,label])=>area('note_'+k,label,s.notes[k]||'',2)).join(''))}<div class="lx-gap"></div>
 ${ctl(button('report',t('包含投稿记录并导出','Export with reporting notes'),true))}
 <p class="lx-note">${t('导出包包含样本编号和样本表，请先核实去标识化。','The archive contains identifiers and metadata. Verify de-identification before sharing.')}</p>`)
}
async function readInput(el,demo){
 const files=k=>el.querySelector('[name="'+k+'"]')?.files?.[0]
 const [matrix,metaTxt]=demo?await readExample():await Promise.all([sourceFile(files('matrix')),sourceFile(files('metadata'))])
 const gmt=!demo&&files('gmt')?await sourceFile(files('gmt')):''
 const meta=metadata(metaTxt),o=defaults(meta)
 o.mode=demo?'counts':s.type
 if(gmt)o.annotation='gmt'
 if(o.mode==='log2'){o.method='trend';o.both=false}
 const hashes={matrix:await sha(matrix),metadata:await sha(metaTxt)}
 if(gmt)hashes.gmt=await sha(gmt)
 const source=demo?'GSE52778 · airway 1.30.0':files('matrix').name+' / '+files('metadata').name
 const notes=demo?{source:'GSE52778 · airway 1.30.0 · SRR1039508–SRR1039521 (8 samples)',species:'Homo sapiens',independence:'Four paired airway smooth muscle cell lines, untreated vs dexamethasone. No albuterol.'}:{}
 s={...initial(),matrix,meta,o,source,hashes,gmt,demo,stage:1,ack:demo,notes,type:o.mode}
}
async function run(){
 if(!s.ack)throw Error(t('请先核对数据与分组。','Review the design and expression scale first.'))
 const d=current(),o={...s.o}
 const collection=o.annotation==='reactome'?await remote('rna_reactome.tsv'):o.annotation==='gmt'?s.gmt:''
 const sets=pathwayFile(d.genes,collection,o)
 const input=inputFiles(s.parsed,d,sets),script=program(o)
 const {['input.csv']:raw,...extra}=input
 const out=await runTemplate(script,raw,o.mode==='counts'?'edgeR':'limma',{extra,read:readFiles,timeout:900000})
 const hashes={...s.hashes,collection:await sha(collection),program:await sha(script)}
 s.a=parseJob({timestamp:new Date().toISOString(),source:s.source,demo:s.demo,d,meta:s.meta,o,sets,input,script,output:out.files,hashes,log:out.text})
 globalThis.LabAudit?.record?.('rnaseq/fit',o,{genes:s.a.all_results?.length,samples:s.a.sample_qc?.length})
 Object.assign(s,{stage:2,search:'',filter:'all',page:0,which:'overview'})
}
export async function mount(main,ctx){
 styleSheet();styleSheet('rnaseq')
 const transfer=receive('rnaseq')
 if(transfer){
    const {matrix,metaTxt,source,notes={},gmt='',mode='counts'}=transfer
    const meta=metadata(metaTxt),o=defaults(meta)
    o.mode=mode
    if(mode==='log2'){o.method='trend';o.both=false}
    if(transfer.paired===false)o.pair=-1
    o.annotation=gmt?'gmt':transfer.ensembl?'reactome':'off'
    const groupsPresent=groups(meta,o.group)
    if(transfer.ref&&groupsPresent.includes(transfer.ref)){
        o.ref=transfer.ref;o.test=groupsPresent.find(x=>x!==o.ref)||''
    }
    const hashes={matrix:await sha(matrix),metadata:await sha(metaTxt)}
    if(gmt)hashes.gmt=await sha(gmt)
    s={...initial(),matrix,meta,o,source,hashes,gmt,demo:false,stage:1,ack:false,notes,type:mode}
 }
 main.innerHTML='<div class="lx rnaseq" translate="no"></div>'
 const el=main.firstElementChild
 const render=()=>{
    if(!el.isConnected)return
    el.innerHTML=`<div class="lx-between"><a href="#home">← ${t('工具库','All tools')}</a>${ctl('<a href="#geo/reproduce">'+t('三套 GEO 复算','GEO cross-checks')+'</a><a href="#open/rna">'+t('转录组快速分析','Classic RNA workflow')+'</a><a href="#genes">'+t('单细胞分析','Single cells')+'</a><a href="#rstats">'+t('R 统计复算','R cross-checks')+'</a>')}</div>
    <header class="lx-head"><div><div class="lx-kicker">Transcriptomics  /  Bulk RNA-seq</div>
    <h1>${t('转录组深度分析','RNA-seq workbench')}</h1>
    <p class="lx-note">${t('从实验设计、样本质控到差异表达与基因集检验。分析在本页运行。','Review the design, inspect quality and test genes and pathways in this browser.')}</p></div>
    ${ctl(s.a?button('report',t('下载完整复算包','Download full replay ZIP'),true):'<span class="lx-chip">edgeR · limma · CAMERA</span>')}</header>
    <div class="lx-stepbar">${rnaTab().map((name,k)=>`<button data-act="stage" data-v="${k}" ${k===s.stage?'aria-current="step"':''} ${(k===1&&!s.meta||k>1&&!s.a)?'disabled':''}><b>0${k+1}</b> ${name}</button>`).join('')}</div>
    <div role="alert" class="rna-err">${s.error?warn(s.error):''}</div>
    ${[source,options,qc,genes,paths,exporting][s.stage](s.a)}`
 }
 const focusList=()=>{el.querySelector('#rna-list').innerHTML=geneRows(s.a)}
 const jump=()=>{render();el.querySelector('.lx-stepbar')?.scrollIntoView?.({block:'nearest'})}
 const fail=e=>{s.error=e.message||String(e);const box=el.querySelector('.rna-err');if(box){box.innerHTML=warn(s.error);box.scrollIntoView?.({block:'nearest'})}ctx.warn(s.error)}
 const job=fn=>ctx.work(t('正在本页运行 R、检查设计与通路，请保留本页','Running R and gene-set checks. Keep this tab open.'),async()=>{try{s.error='';await fn();jump()}catch(e){if(s.stage===1)render();fail(e)}})
 const file=kind=>b=>{
   const k=b.dataset.k,img=getFig(s.a,k)
   if(kind==='studio'){
      const a=s.a,label=figureNames()[k]||t('单基因表达','Feature expression')
      const data=k==='gene'?JSON.stringify(geneValues(a,a.focus)):JSON.stringify({source:a.source,contrast:a.d.contrast,method:a.o.method,keys:a.d.genes,results:['path','enrichment'].includes(k)?a.pathways:k==='qc'?a.sample_qc:k==='pca'?a.pca:k==='heat'?a.heat:a.all_results})
      return sendTo('figstudio',{title:label,figures:[packageFigure(img,label,a.source,data.length<14000000?data:'',methods(a).join(' '),snapshot(b.closest('.rna-image')))]})
   }
   if(kind==='svg')save('RNA-'+k+'.svg',img,'image/svg+xml')
   else return ctx.work(t('导出高分辨率图像','Rendering the high-resolution image'),async()=>save('RNA-'+k+'.png',await asPNG(img,img.includes('width="183mm"')?4323:2102)))
 }
 useButtons(el,ctx,{
   stage:b=>{s.error='';s.stage=+b.dataset.v;jump()},
   examplefiles:async()=>{const [m,p]=await readExample();save('GSE52778-airway.zip',zip({'rna.csv':m,'rna_meta.csv':p,'SOURCE.txt':references({demo:true}).join('\n')}))},
   demo:()=>job(async()=>{await readInput(el,true);await run()}),
   designDemo:()=>job(()=>readInput(el,true)),
   inspect:()=>job(()=>readInput(el,false)),run:()=>job(run),
   prev:()=>{s.page--;focusList()},next:()=>{s.page++;focusList()},
   focus:b=>{s.a.focus=+b.dataset.id;focusList();const box=el.querySelector('#rna-focus');box.innerHTML=geneFocus(s.a);box.scrollIntoView?.({block:'nearest'})},
   gcsv:()=>save('RNA-selection.csv',geneTable(s.a,chosen(s.a)),'text/csv'),
   volcanoBio:async()=>{
     const a=s.a,{toCSV}=await import('./bio-parse.mjs?v=6c2d9b324fe704')
     const rows=a.all_results.map(r=>[a.d.genes[r.id-1],r.log2FC,r.FDR,r.p_value])
     sendTo('biofig',{kind:'volcano',input:{text:toCSV([['gene','log2FC','FDR','pvalue'],...rows]),label:a.source+' · '+method(a.o)},options:{p:'FDR',adjust:'provided',alpha:a.o.alpha,lfc:a.o.fold}})
   },
   goBio:async()=>{
     const a=s.a,{hitInput}=await import('./bio-data.mjs?v=6c2d9b324fe704')
     const rows=a.all_results.filter(r=>r.FDR!=null&&Number.isFinite(r.FDR)),ids=x=>x.map(r=>a.d.genes[r.id-1])
     if(!rows.some(r=>r.direction))throw Error(t('当前检验未选出候选基因。','No genes passed the current filters.'))
     sendTo('biofig',{kind:'go',input:{...hitInput(ids(rows),ids(rows.filter(r=>r.direction))),label:a.source+' · '+method(a.o)}})
   },
   heatBio:async()=>{
     const a=s.a,{asMatrix}=await import('./bio-data.mjs?v=6c2d9b324fe704')
     const rows=a.all_results.filter(r=>r.FDR!=null).slice().sort((a,b)=>a.FDR-b.FDR||a.id-b.id).slice(0,220).filter(r=>geneValues(a,r.id).length===a.d.a.length)
     if(rows.length<2)throw Error(t('标准化矩阵中可用的基因不足。','Not enough genes with normalized expression.'))
     const bySample=a.d.a
     sendTo('biofig',asMatrix(rows.map(r=>a.d.genes[r.id-1]),bySample.map(r=>r.id),rows.map(r=>geneValues(a,r.id)),bySample.map(r=>r.group),a.source+' · '+t('按 FDR 排序前 ','Top by FDR ')+rows.length))
   },
   gall:()=>save('RNA-all.csv',geneTable(s.a),'text/csv'),
   pathCSV:b=>save('RNA-'+b.dataset.k+'.csv',setTable(s.a,b.dataset.k),'text/csv'),
   methods:()=>save('RNA-methods.txt',methods(s.a).join('\n\n'),'text/plain'),
   script:()=>save('analysis.R',s.a.script,'text/plain'),
   raw:b=>{const key=b.dataset.k+(b.dataset.k==='session'?'.txt':'.csv');save(key,s.a.output[key])},
   svg:file('svg'),png:file('png'),studio:file('studio'),
   report:()=>ctx.work(t('正在生成带校验值的复算包','Packaging figures and checksums'),async()=>save('ResearchLab-RNA-replay.zip',await report(s.a,s.notes),'application/zip'))
 })
 el.oninput=({target:r})=>{
    if(!r.name)return
    if(r.name.startsWith('note_'))s.notes[r.name.slice(5)]=r.value
    if(r.name==='search'){s.search=r.value;s.page=0;focusList()}
 }
 el.onchange=({target:r})=>{
   const k=r.name
   if(!k||r.type==='file'||k.startsWith('note_')||k==='search')return
   if(k==='sourceType'){s.type=r.value;return}
   if(k==='selection'){s.filter=r.value;s.page=0;focusList();return}
   if(k==='which'){s.which=r.value;render();return}
   if(k==='ack'){s.ack=r.checked;render();return}
   if(s.stage!==1||!Object.hasOwn(s.o,k))return
   const o=s.o
   o[k]=r.type==='checkbox'?r.checked:r.type==='number'&&r.value===''?'':typeof o[k]==='number'||r.type==='number'?Number(r.value):r.value
   if(k==='mode'){o.method=o.mode==='counts'?'edgeR':'trend';o.both=o.mode==='counts'}
   if(['group','sample','ref','test','pair','batch','cov','mode'].includes(k))s.ack=false
   if(k==='group'){const g=groups(s.meta,o.group);o.ref=g[0]||'';o.test=g[1]||''}
   s.a=null;s.error='';render()
 }
 listenWhileMounted(el,render)
 listenWhileMounted(el,()=>{if(s.stage>1)render()},'lab-palette')
 render()
}
