import {t,h,table,field,select,zip,save} from './labkit.mjs?v=7fa4ffbeb7ab75'
import {control as b,flag,sources,hint} from './analysis-plate.mjs?v=7fa4ffbeb7ab75'
import {chartView,chartStyle,artExtras} from './clinical-art-controls.mjs?v=7fa4ffbeb7ab75'
import {figureGuide} from './figure-reading.mjs?v=7fa4ffbeb7ab75'
import {modes,tissues,tissueName,sourceFiles,title,srcURL,studyRefs,tang,portal} from './gt-core.mjs?v=7fa4ffbeb7ab75'
import {fmt,count,prob} from './bio-draw.mjs?v=7fa4ffbeb7ab75'
import {toCSV} from './bio-parse.mjs?v=7fa4ffbeb7ab75'
const btn=(k,txt,attr='',main=false)=>b(k,txt,main,attr)
export const tk=(mode)=>['atlas','iso'].includes(mode)
export const selTissues=()=>tissues.map(x=>[x,tissueName(x)])
export function top(mode){
 return `<div class="bf-top"><div><div class="bf-kicker">RESEARCHLAB　/　PROTEOMICS</div><h1>${t('GTEx 蛋白组','GTEx proteomics')}</h1></div><div class="bf-actions">
 <a href="#multiomics">${t('多组学','Multi-omics')}</a><a href="#biofig">${t('生信绘图','Bioinformatics')}</a><a href="#reading">${t('图注集','Notebook')}</a><a href="#standards/proteome">${t('投稿核查','Reporting')}</a>
 </div></div>
 <div class="gt-tabs" aria-label="${t('研究视图','Views')}">${modes.map((m,i)=>`<button type="button" data-act="mode" data-k="${m}" aria-pressed="${mode===m}"><small>${['01　FANG','02　GRCh38','03　JIANG','04　ENST','05　TSV · GZ'][i]}</small>${title(m)}</button>`).join('')}</div>`
}
export const csvOut=(file,rows)=>save(file+'.csv',toCSV(rows),'text/csv;charset=utf-8')
export function sourcePane(m,v){
 const issues=t('使用来源文件的版本号核对分析范围。论文样本描述与公开矩阵的列数属于不同统计口径。','Check the release and analysis universe. Reported study samples and matrix columns use different denominators.')
 const info=t('未经授权不得导入受控个人数据。打开原表会连接 GTEx 的公开存储桶。','Use controlled data only in approved environments. Public file links open the GTEx bucket.')
 const files=sourceFiles(m).filter(f=>tk(m)||!f.name.includes('_Input.')&&!f.name.includes('allpairs')||f.name.includes(v.tissue))
 return `<details class="gt-box gt-files"><summary>${t('数据来源、原表与复核','Sources, public files and checks')}</summary>
 <div class="lx-note">${h(issues)} ${h(info)}</div>${sources(studyRefs)}
 <div class="lx-scroll"><table><thead><tr><th>${t('文件','File')}</th><th>MB</th><th>${t('版本','Generation')}</th></tr></thead><tbody>
 ${files.map(f=>`<tr><td><a rel="noopener noreferrer" href="${h(srcURL(f))}" target="_blank">${h(f.name.split('/').pop())} ↗</a></td><td>${(f.size/1e6).toFixed(3)}</td><td>${f.generation}</td></tr>`).join('')}</tbody></table></div>
 <div class="lx-controls">${b('manifest',t('来源与校验清单','Sources and checksums')+' ↓')}<a target="_blank" rel="noopener noreferrer" href="${tang}/blob/e4abdcc9fab62d994cd46224c0c4468c8f0b0b5b/README.md">Tang Lab · README ↗</a></div></details>`
}
export function localForm(v,current,notice){
 const link=sourceFiles('effect').filter(x=>x.name.includes('_Input.'+v.tissue+'_'))
 const item=(key,name)=>`<label class="lx-field"><span>${name}</span><input name="${key}" type="file" accept=".tsv,.gz,.txt" /></label>`
 return `<section class="gt-box gt-local"><div class="lx-between"><h2>${t('按原表重算关联','Refit from normalized data')}</h2>${current?b('clear',t('移除本次结果','Clear these results')):''}</div>
 <p>${t('在浏览器计算线程中对每个蛋白拟合粗模型和调整模型。自动按列名对齐样本，两个模型使用相同的完整观测。','Fit crude and adjusted regressions for each protein in this browser. Sample columns are aligned by ID. Both models use the same complete cases.')}</p>
 <div class="gt-remote">${select('publicTissue',t('eGTEx 原表','eGTEx source'),selTissues(),v.tissue)}
 ${b('remote',t('读取并重算公开矩阵','Fetch public matrices and refit'),true)}
 <div>${link.map(a=>`<a href="${h(srcURL(a))}" target="_blank" rel="noopener noreferrer">${a.name.includes('protein_normalized')?t('蛋白表','Proteins'):t('协变量表','Covariates')} ↓</a>`).join('　')}</div></div>
 <div class="lx-note">${t('远程读取只传递所选文件名和版本号。如果当前站点或网络限制跨站读取，请从右侧下载两张表，在下方直接载入压缩文件。','Requests use only the public asset path and version. If this host blocks cross-origin reads, download both tables and open the compressed files below.')}</div>
 <details ${current?'':'open'}><summary>${t('导入自有文件或公开原表','Open your files or downloaded tables')}</summary>
 <div class="lx-grid gt-inputs">${item('protein',t('标准化蛋白矩阵','Normalized proteins'))}${item('cov',t('数值协变量','Numeric covariates'))}${item('extra',t('补充协变量，可选','Additional covariates, optional'))}</div>
 <p class="lx-note">${t('蛋白表的前五列依次为 gene_name、gene_id、chr、start、end。其余列为样本。协变量首列为 ID，每行一个数值变量，必须含 sex（0 或 1）。AGE 用实际年龄，TRISCHD 用原始缺血时间。未测值用 NA。','First columns must be gene_name, gene_id, chr, start, end, followed by sample IDs. Use an ID column and a row per numeric covariate, including sex coded 0 or 1. Use exact AGE and recorded TRISCHD when available. Missing values use NA.')}</p>
 ${select('exposure',t('目标系数','Coefficient'),[['sex',t('性别编码 1 对 0','Sex code 1 vs 0')],['age',t('年龄，每岁','Age, per year')]],'sex')}
 <div class="lx-controls">${b('upload',t('对齐并拟合','Align and refit'),true)}${b('sim',t('试跑模拟矩阵','Try synthetic matrices'))}${b('simfile',t('模拟格式示例','Synthetic files')+' ↓')}</div>
 <p class="lx-note">${t('仅使用已完成质控且获准在当前环境分析的数据。在本页运行的计算不会上传矩阵。这里不从原始 TMT 谱图重算 ProMix，也不发送数据至外部智能体。','Use approved, quality-controlled inputs. Matrices are not uploaded. This step starts after normalization and does not refit ProMix from raw TMT spectra.')}</p></details>
 <div class="gt-live" data-progress role="status">${h(notice||'')}</div></section>`
}
export function form(s){
 const {mode:k,v,r}=s,atlas=tk(k),cis=k==='cis',local=k==='local'
 const plots=r.focus
 const label=t('基因符号或 Ensembl ID','Gene symbol or Ensembl ID')
 const codes=atlas&&r.iso?select('enst',t('转录本','Transcript'),r.group.map(q=>[q[2],q[2]]),r.info):''
 const tips=atlas?t('按同一基因或转录本配对各组织。每个点是一个组织。','Match the same gene or transcript across tissues. Each point is a tissue.'):cis?t('每个蛋白在每个组织独立筛选最小名义 P 值。','Nominal minima are selected separately by protein and tissue.'):t('粗模型仅含暴露项。调整模型加入同表的其余协变量。','The crude model contains only the exposure. Adjustment adds the other recorded covariates.')
 const ex=atlas?(r.iso?['APOE','ALB','GAPDH']:['APOE','ALB','TNNT2','PKM']):local?plots.source.rows.slice(0,3).map(q=>q[0]):['APOE','ALB','TNNT2']
 return `<aside><div class="bf-form">
 <h2>${t('选择分析对象','Select a feature')}</h2>
 ${field('symbol',label,v.symbol,'list="gt-candidates" autocomplete="off" spellcheck="false" maxlength="100"')}
 <datalist id="gt-candidates"></datalist>
 <div class="gt-chips">${ex.map(x=>btn('feature',h(x),'data-id="'+h(x)+'"')).join('')}</div>
 ${codes}${!atlas&&!local?select('tissue',t('重点组织','Focus tissue'),selTissues(),v.tissue):''}
 ${atlas?select('metric',t('相关方法','Correlation'),[['spearman','Spearman ρ'],['pearson','Pearson r']],v.metric)+field('minPairs',t('至少配对组织数','Minimum pairs'),v.minPairs,'type="number" min="3" max="32" step="1"')+select('order',t('色带排序','Tissue order'),[['protein',t('蛋白值','Protein')],['rna','RNA'],['diff',t('相对差异','Absolute z difference')],['source',t('原表顺序','Source order')]],v.order):
 (cis?'':select('fit',t('协变量','Adjustment'),[['adjusted',t('加入可用协变量','Available covariates')],['crude',t('未调整','Crude')]],v.fit)+select('se',t('标准误','Standard error'),[['hc3','HC3'],['ols',t('常规 OLS','Classical OLS')]],v.se)+field('min',t('最低有效样本数','Minimum observed n'),v.min,'type="number" min="3" max="200000" step="1"')+flag('excludeY',t('排除 Y 染色体','Exclude chr Y'),v.excludeY))+field('alpha',t('BH 阈值','BH cutoff'),v.alpha,'type="number" min="0.0000000001" max="1" step="any"')}
 <div class="lx-controls">${b('apply',t('更新分析','Update'),true)}${b('reset',t('重置','Reset'))}</div>
 <small data-dirty hidden>${t('当前显示上次结果，请应用修改。','Prior result shown. Apply your changes.')}</small>
 <p class="lx-note">${tips}</p>
 <details><summary>${t('颜色与图形','Figure colours')}</summary><div class="gt-colors">${field('view_primary',t('主色','Primary'),s.colors[0],'type="color"')}${field('view_secondary',t('对照色','Accent'),s.colors[1],'type="color"')}</div>${b('theme',t('跟随全站配色','Use site palette'))}</details>
 </div></aside>`
}
function clarify({r,v,mode:k}){
 const q=r.focus
 if(tk(k))return t('Jiang 等，Cell 2020。以 Ensembl ID 连接 32 种组织。用每项测量自己的可用组织计算 z 分数，相关仅使用两侧均有数据的组织。','Jiang et al., Cell 2020. Match 32 tissues by Ensembl ID. Standardize each assay over its observed tissues and correlate only complete pairs.')+(r.iso?t('异构体表中单次蛋白检测或低 TPM 标记均按缺失处理。',' Single-replicate and low-TPM flags are treated as missing.'):'')
 const common=t('Fang 公开版 20250215。研究简介报告 720 份样本。公开蛋白矩阵有 659 个组织样本列，不能当作 659 名独立供者。','Fang public release 20250215. The study description reports 720 samples. The public matrices have 659 tissue sample columns, which cannot be counted as 659 independent donors.')
 if(k==='cis')return common+' '+t('只含有效顺式变异。每个蛋白先做 Bonferroni 校正，再按组织在蛋白之间做 BH 校正。原文的置换 P 值和远端分析需另行核实。','Valid cis pairs only. Bonferroni within protein, then BH across proteins within each tissue. Verify permutation and trans results separately.')
 const list=q.source.covariates.join(', ')
 const note=k==='local'?t('导入矩阵。以同一蛋白的完整记录估计，两种模型使用共同的完整观测。','Normalized input. Both fits use the same complete cases for each protein.'):common
 const terms=v.fit==='crude'?(q.source.exposure||'sex'):list
 return note+' '+t('模型项为 ','Model terms are ')+terms+'. '+t('两种编码各至少 5 例，且协变量需满秩。P 值按组织做 BH 校正。','Require at least five observations per sex code and a full-rank design. BH adjustment is within tissue.')+(q.source.full?'':t(' 精确年龄或缺血时间缺失，无法复现论文的完整联合模型。',' Exact age or ischemic time is missing, so the full joint model is unavailable.'))
}

export function canvas(s,f){
 const {r,mode:k}=s
 const meta=f.summary.map(([name,num])=>`<div><small>${h(name)}</small><strong>${h(num)}</strong></div>`).join('')
 return `<section class="bf-canvas" data-figure>
 <div class="bf-chart-head"><h2>${h(r.symbol)}　<span>${h(r.iso?r.info:r.source?r.gene:tissueName(r.focus.tissue))}</span></h2><small>${f.mm} mm　·　600 ppi</small></div>
 ${r.local&&r.focus.source.sim?hint(t('模拟数据，只用于检验重算流程。','Synthetic data for checking the refit workflow.'),true):''}
 <div class="bf-summary">${meta}</div>
 ${chartStyle(f,s.v)}
 <div class="bf-save">${b('svg','SVG ↓',true)}${b('png','PNG ↓')}${artExtras(f)}${b('pack',t('图表与统计包','Results ZIP')+' ↓')}</div>
 ${chartView(f,s.v,figureGuide(f.reading.notes,f.reading.opts))}
 <div class="bf-link-row">${b('studio',t('编辑组图','Figure studio')+' →')}${b('poster',t('制作海报','Make poster')+' →')}
 ${tk(k)?b('toHeat',t('表达热图','Tissue heatmap')+' →')+b('toScatter',t('散点图','Scatter plot')+' →'):b('toGO',t('达标基因转 GO','GO for hits')+' →')+(r.local?'':b('toSets',t('各组织交集','Tissue overlaps')+' →'))}</div>
 <p class="lx-note">${h(clarify(s))}</p>
 </section>`
}
const show=x=>x==null?'—':typeof x==='number'&&!Number.isInteger(x)?fmt(x,4):x
export function browse(s){
 const {mode:k,r}=s,atlas=tk(k),extra=Object.keys(r.tables)
 return `<section class="gt-box"><div class="lx-between"><h2>${t('明细与候选筛选','Inspect and select features')}</h2>
 <div class="lx-controls">${b('csv',t('下载当前表','Visible table')+' ↓')}${r.getAll?b('all',r.local?t('全部蛋白','All proteins')+' ↓':t('五组织长表','All tissues')+' ↓'):''}</div></div>
 <div class="gt-subsets">${select('part',t('数据表','Table'),[['family',atlas?t('符合条件的条目','Eligible features'):t('当前组织的所有检验','All tests in focus')],...extra.map(i=>[i,({selected:t('当前条目','Current feature'),tissues:t('组织明细','Tissues'),isoforms:t('同基因异构体','Other isoforms'),bins:t('50 kb 分箱','50 kb bins'),quality:t('样本与排除','Quality and exclusions'),strata:t('编码分组统计','By sex code')})[i]])],'family')}
 ${field('filter',t('检索名称或编号','Find name or ID'),'','type="search" autocomplete="off" placeholder="'+(k==='cis'?'SNP / Gene':'Ensembl / Gene')+'"')}
 ${atlas?'':flag('passed',t('仅达阈值','Passing tests only'),false)}</div>
 <div data-preview></div></section>`
}
export function viewRows(s,part,filter,only,page){
 const {mode:k,r,v}=s,cis=k==='cis',a=tk(k)
 const full=part==='family',group=full?r.table:r.tables[part],heads=group[0]
 let rows=group.slice(1)
 const q=filter.trim().toUpperCase()
 if(full&&!a){
   const pos=cis?12:11
   if(only)rows=rows.filter(x=>x[pos]<=v.alpha)
   rows.sort((x,y)=>x[pos]-y[pos]||x[cis?9:10]-y[cis?9:10])
 }
 if(q)rows=rows.filter(x=>x.some(a=>typeof a==='string'&&a.toUpperCase().includes(q)))
 const pages=Math.max(1,Math.ceil(rows.length/14)),i=Math.max(0,Math.min(page,pages-1))
 const shown=rows.slice(i*14,i*14+14)
 const data=`<div class="lx-scroll"><table><thead><tr>${full?'<th>'+t('查看','View')+'</th>':''}${heads.map(a=>'<th>'+h(a)+'</th>').join('')}</tr></thead>
 <tbody>${shown.map(row=>'<tr>'+(full?'<td>'+btn('feature',t('查看','Open'),'data-id="'+h(row[a?(r.iso?2:1):1])+'"')+'</td>':'')+row.map(x=>'<td>'+h(show(x))+'</td>').join('')+'</tr>').join('')}</tbody></table></div>
 <div class="lx-between"><small>${count(rows.length)} ${t('条','rows')}　·　${i+1} / ${pages}</small>
 <div class="lx-controls">${btn('prev',t('上一页','Previous'),!i?'disabled':'')}${btn('next',t('下一页','Next'),i===pages-1?'disabled':'')}</div></div>`
 return {html:data,page:i,table:[heads,...rows]}
}
export function manifest(s){
 const settings=s.v
 return JSON.stringify({module:'ResearchLab.proteome',version:1,mode:s.mode,settings,
  source:s.r.local?{exposure:s.r.focus.source.exposure,terms:s.r.focus.source.covariates,simulation:!!s.r.focus.source.sim,raw_included:false}:sourceFiles(s.mode),
  publicDefault:'Fang 20250215 · adjusted = sex + supplied PCs, no exact age or ischemic time',
  cis:'Bonferroni by gene on valid tests, then within-tissue BH. Bins 50000 bp, hg38. Nominal lead is not a permutation result.',
  tissue:'Jiang 2020 S1H, S2B, S3A. ENST S5B-C. Treat flagged readings as missing.',
  methods:clarify(s),links:studyRefs},null,2)
}
export function downloadResults(s,f,base){
 const r=s.r,files={'manifest.json':manifest(s),'figure.svg':f.svg,'notes.txt':f.text,'tests.csv':toCSV(r.table)}
 if(r.getAll&&!r.local)files['all-tissues.csv']=toCSV(r.getAll())
 for(const [k,z] of Object.entries(r.tables))files[k+'.csv']=toCSV(z)
 f.panels.forEach((p,i)=>files['panels/'+String.fromCharCode(i+97)+'.svg']=p.svg)
 save(base+'.zip',zip(files),'application/zip')
}
export function simulation(){
 const n=96,samples=Array.from({length:n},(_,i)=>'SIM'+(i+1))
 let seed=71020
 const u=()=>{seed=seed*16807%2147483647;return seed/2147483647}
 const z=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(Math.PI*2*u())
 const a=samples.map((_,i)=>i%2),y=a.map(q=>Math.floor(32+u()*44)),pc=a.map(()=>z()),ischemia=a.map(()=>Math.round(300+u()*500))
 const table=rows=>rows.map(q=>q.join('\t')).join('\n')
 const cov=table([['ID',...samples],['sex',...a],['genotypePC1',...pc]])
 const extra=table([['ID',...samples],['age',...y],['TRISCHD',...ischemia]])
 const protein=table([['gene_name','gene_id','chr','start','end',...samples],...Array.from({length:28},(_,i)=>['SIM_'+(i+1),'SYNTH'+i,1,i*15000+1,i*15000+8200,...samples.map((_,j)=>u()<.06?'NA':+(z()+a[j]*(i%7===0?.95:.1)+.37*pc[j]+y[j]*(i%9===0?.05:0)).toFixed(6))])])
 return {protein,cov,extra}
}


