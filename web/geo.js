import {h,t,field,select,table,csv,save,zip,styleSheet,useButtons,listenWhileMounted,sha} from './labkit.mjs?v=e0e05098b7eaa4'
import {control as b,flag,stats,hint,sources,artSection,artPackage,artButtons,optionsChanged} from './analysis-plate.mjs?v=e0e05098b7eaa4'
import {geoKey,seriesURL,regions,regionName,chooseSamples,firstDesign,customSeries,example,geneTrace,quantiles,formTransfer,transfer,fetchR,catalog} from './geo-data.mjs?v=e0e05098b7eaa4'
import {geoPlate,geoLinks} from './geo-figure.mjs?v=e0e05098b7eaa4'
import {records} from './biomed-art.mjs?v=e0e05098b7eaa4'
const libs=()=>[
 ['GSE79768',t('房颤与左右心房','Atrial fibrillation'),t('13 位患者，左右房配对','13 patients, paired atria'),'GPL570','PITX2'],
 ['GSE66360',t('急性心梗','Acute myocardial infarction'),t('发现 43 · 验证 56','43 discovery · 56 validation'),'GPL570','IL1R2'],
 ['GSE10072',t('肺腺癌与正常组织','Lung adenocarcinoma'),t('107 份样本，33 对完整配对','107 samples, 33 complete pairs'),'GPL96','AGER'],
 ['GSE60450',t('小鼠乳腺组织','Mouse mammary tissue'),t('2 类细胞，3 个阶段，12 份样本','2 cell types × 3 stages, 12 samples'),'RNA-seq','12545'],
 ['GSE45827',t('乳腺组织亚型','Breast subtypes'),t('141 份组织，排除 14 份细胞系','141 tissues, 14 cell lines excluded'),'GPL570','ESR1'],
 ['GSE52778',t('气道平滑肌','Airway smooth muscle'),t('节选 4 对，地塞米松与对照','Four selected pairs, dexamethasone vs control'),'RNA-seq','DUSP1']
]
const controls=html=>`<div class="lx-controls">${html}</div>`
const grid=(s,n=3)=>`<div class="lx-grid" style="--n:${n}">${s}</div>`
const fInput=(id,label,accept)=>`<label class="lx-field"><span>${label}</span><input type="file" name="input_${id}" accept="${accept}"></label>`
const openLabel=(url,title)=>`<a href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(title)} ↗</a>`
const values=(d,k)=>[...new Set(d.samples.map(s=>s[k]).filter(Boolean))].map(v=>[v,v])
export async function mount(main,ctx){
 const [,part]=location.hash.slice(1).split('/')
 if(part==='reproduce')return (await import('./geo-compare.mjs?v=e0e05098b7eaa4')).mount(main,ctx)
 styleSheet();styleSheet('clinical-art')
 main.innerHTML='<div class="lx geo-work" translate="no"></div>'
 const el=main.firstChild,$=k=>el.querySelector(k)
 let d=null,o=null,plan=null,files={},mode='log2',accession='GSE79768',sel=[],gene='',trace=null,statsRows=[],fig=null,filter='',busy=false,read=true,excluded=[],advice=''
 const v={layout:'journal',language:'auto'}
 const name=()=>d?.code+'-'+(d?.region||'series')
 const task=async(label,fn)=>{if(busy)return;busy=true;try{await ctx.work(label,fn)}finally{busy=false}}
 const focus=k=>$(k)?.scrollIntoView?.({behavior:'smooth',block:'start'})
 function compute(){
    sel=[];fig=trace=null;advice=''
    try{
        sel=chooseSamples(d.samples,plan,excluded)
        if([plan.ref,plan.test].some(k=>sel.filter(q=>q.group===k).length<2)){
           advice=t('每组至少 2 个样本。请检查分组和配对列。','Each group needs at least two observations. Check the grouping and pairing fields.');return
        }
        statsRows=quantiles(d,sel)
        if(statsRows.every(q=>!q.seen)){advice=t('没有可显示的表达值。','No expression values to plot.');return}
        if(gene)trace=geneTrace(d,sel,gene)
        if(trace&&!trace.values.some(q=>Number.isFinite(q.value)))trace=null
        fig=geoPlate(d,plan,sel,statsRows,trace,v)
    }catch(err){advice=err.message}
 }
 function setSource(data){
    d=data
    o={level:d.mapping.group.size&&d.mode==='log2'?'symbol':'probe',pathway:true,extra:[]}
    read=!d.custom;excluded=[];filter='';plan=firstDesign(d)
    accession=d.code==='custom'?accession:d.code
    gene=d.custom?'':libs().find(v=>v[0]===d.code)[4]
    v.layout='journal'
    compute();render();focus('[data-design]')
 }
 const choose=(code,key)=>task(t('校验公开矩阵和注释','Checking matrix and annotations'),async()=>{
    if(!regions[code])throw Error(t('该登录号可在 NCBI 查看或通过本地矩阵导入。','Open this accession at NCBI or import its Series Matrix.'))
    setSource(await example(code,key||regions[code][0]))
 })
 function library(){
    return `<header class="lx-head"><div><a href="#home">← ${t('工具库','All tools')}</a><h1>${t('GEO 公共数据','GEO public data')}</h1>
    <p>${t('先确定生物学问题与独立样本，复核探针注释，再进入 limma 或计数模型。','Define the biological contrast, check independent samples and review probe annotation before limma or count modelling.')}</p></div>
    <div class="lx-controls"><a class="lx-button" href="#geo/reproduce">${t('三套 GEO 跨环境复算','Cross-check three GEO studies')} →</a><a class="lx-button" href="#rnaseq">${t('转录组深度分析','RNA workbench')} →</a></div></header>
    <section class="lx-panel"><div class="lx-between"><h2>01　${t('选择研究','Choose a series')}</h2>${openLabel('https://www.ncbi.nlm.nih.gov/geo/','NCBI GEO')}</div>
    <div class="geo-cards">${libs().map(([code,title,about,platform])=>`<button data-act="demo" data-code="${code}" aria-pressed="${d?.code===code&&!d?.custom}"><span>${code} <small>${platform}</small></span><strong>${title}</strong><small>${about}</small></button>`).join('')}</div>
    <p>${t('内置示例已缓存，可直接运行。其他 GSE 可打开 NCBI 记录，下载 Series Matrix 后导入，或使用下方 GEOquery 脚本。','Bundled datasets run directly. For other accessions, open the NCBI record, download and import a Series Matrix, or use the GEOquery script below.')}</p>
    ${controls(field('accession',t('系列登录号','Series accession'),accession,'maxlength="16"')+b('lookup',t('查看记录','Open record'))+b('script','GEOquery R ↓'))}
    <div data-record></div><details class="geo-own" ${d?.custom?'open':''}><summary>${t('导入其他系列矩阵','Import another Series Matrix')}</summary>
    ${grid(fInput('series','GEO Series Matrix','.txt,.gz,.tsv')+fInput('metadata',t('补充分组 · 选填','Metadata · optional'),'.csv,.tsv')+fInput('map',t('探针注释 · 选填','Probe map · optional'),'.csv,.tsv'))}
    ${controls(select('mode',t('表达值类型','Expression scale'),[['log2',t('已标准化的 log2 表达','Normalized log2 expression')],['counts',t('原始整数计数','Raw integer counts')]],mode)+b('load',t('读取本地矩阵','Read matrix'),true))}
    <p>${t('支持单平台 UTF-8 txt 或 txt.gz。补充样本表必须含 sample 列与 GSM 一一对应。自定义注释表使用 probe 和 symbol 两列。未确认表达尺度或重复关系前，请勿运行下游模型。','Use a UTF-8 txt or txt.gz file for one platform. Additional metadata use a sample column matched to GSM IDs. Custom probe maps require probe and symbol. Verify expression scale and repeated measures before fitting.')}</p></details>
    </section>`
 }
 function sampleTable(){
    const cols=d.custom?d.keys.slice(0,10):d.keys
    const used=new Set(sel.map(q=>q.id))
    return `<details class="geo-samples"><summary>${t('逐样本核对与排除','Review or exclude samples')}　·　${sel.length} / ${d.samples.length}</summary>
    <p>${t('勾选表示允许纳入，仍需符合分组。配对模式下移除其中一个会自动排除另一侧。','Eligibility is subject to group and pairing rules. Removing one member of a pair excludes its partner.')}</p>
    <div class="lx-scroll"><table><thead><tr><th>${t('允许','Eligible')}</th><th>GSM / SRR</th><th>${t('纳入','Included')}</th>${cols.map(k=>'<th>'+h(k)+'</th>').join('')}</tr></thead><tbody>${d.samples.map((s,i)=>`<tr><td><input aria-label="${h(s.sample)}" name="sample_${i}" type="checkbox" ${excluded.includes(s.sample)?'':'checked'}></td><td>${h(s.sample)}</td><td>${used.has(s.sample)?'✓':'—'}</td>${cols.map(k=>`<td>${h(s[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${controls(b('reset',t('恢复允许全部','Reset eligibility'))+b('samplecsv',t('样本表','Samples')+' ↓'))}</details>`
 }
 function settings(){
    const one=v=>[v,v],all=d.keys.map(one)
    const group=values(d,plan.column)
    const controls1=d.custom?grid(select('group',t('比较变量','Group field'),all,plan.column)+select('ref',t('对照组','Reference'),group,plan.ref)+select('test',t('比较组','Contrast'),group,plan.test)+select('pair',t('配对列','Pair ID'),[['',t('非配对','Unpaired')],...all],plan.pair),4):
       select('region',t('预设研究问题','Contrast'),regions[d.code].map(v=>[v,regionName(v)]),d.region)
    const raw=d.mode==='counts'
    const customNote=d.custom?hint(t('分组来自元数据的初选，请检查重复测量、对照和表达尺度。连续值、多因素与批次需在下一步明确设置。','Review the suggested contrast, repeated measures and expression scale. Specify covariates or batches in the design step.'),true):
      d.code==='GSE60450'?hint(t('小鼠计数使用 Entrez ID，按同类细胞比较两个阶段，每组只有 2 份。六组交互对比请使用上方跨环境复算。','Mouse counts use Entrez IDs. Two samples per group in each cell type. Cross-checks cover the full six-group interaction.')):
      d.code==='GSE45827'?hint(t('按 GEO 元数据排除 14 份细胞系，在 141 份组织中选择比较。使用已处理的 GC-RMA 数据。跨环境复算保留全部组织并按探针拟合五组模型。','Exclude 14 cell lines before tissue comparisons. The published matrix is GC-RMA processed. Cross-checks fit all five groups at the probe level.')):
      d.code==='GSE79768'?hint(t('左右心房比较使用同一患者配对。按节律分组时只取指定一侧，避免将每位患者重复计算。','Left–right contrasts are paired by patient. Rhythm contrasts use one prespecified side per patient.')):
      d.code==='GSE66360'?hint(t('发现和验证队列分开读取。若已查看验证队列，报告时请披露。','Discovery and validation cohorts are loaded separately. Disclose any inspection of validation data.')):
      d.code==='GSE10072'?hint(t('按原样本标题中的 GT 编号保留完整配对。其余 41 份不用于这项配对比较。','Match by GT identifier in sample titles. The other 41 samples are excluded from this paired comparison.')):
      hint(t('气道示例仅覆盖四对指定样本。保留原始计数供 edgeR 等计数模型使用。','Four selected airway pairs only. Original counts remain available for count models.'))
    return `<section data-design class="lx-panel"><div class="lx-between"><h2>02　${h(d.code)}　·　${h(d.gpl)}</h2><small>${raw?'Integer counts':(d.custom?'log2':d.code==='GSE45827'?'GC-RMA · log2':'RMA · log2')}</small></div>
    ${stats([[t('来源样本','Series samples'),d.sourceSize],[t('纳入样本','Selected'),sel.length],[raw?t('基因','Genes'):t('输入探针','Input probes'),d.probes.length],[plan.pair?t('完整配对','Pairs'):t('未纳入','Omitted'),plan.pair?sel.length/2:d.sourceSize-sel.length]])}
    ${controls1}${customNote}${sampleTable()}
    ${!raw&&d.mapping.matched?`<h3>${t('注释与分析层级','Annotation and feature level')}</h3>
    ${controls(select('level',t('交给模型的特征','Features for modelling'),[['symbol',t('按基因取 log2 探针均值','Mean log2 probe signal per gene')],['probe',t('保留各探针','Keep probes')]],o.level)+(o.level==='symbol'?flag('pathway',t('按人类基因符号匹配 Reactome v99','Human symbols to Reactome v99'),o.pathway):'')+b('map',t('注释清单','Probe map')+' ↓'))}
    <p>${t(`${d.mapping.matched} 个探针单义映射到 ${d.mapping.group.size} 个基因。其中 ${d.mapping.shared} 个基因有多个探针。未注释和映射不唯一的探针在基因级汇总时排除。`,`${d.mapping.matched} unambiguous probes map to ${d.mapping.group.size} genes. ${d.mapping.shared} genes have multiple probes. Unknown and ambiguous probes are omitted from gene-level summaries.`)}</p>`:''}
    ${d.custom?flag('read',t('已核验分组、独立性与表达尺度','I reviewed groups, independence and expression scale'),read):''}
    ${d.missing?hint(t('存在缺失。下游将删除所选样本中含缺失的特征，原始计数需在导入前处理。','Missing entries detected. Incomplete features are removed for selected samples. Counts require complete input.'),true):''}
    ${advice?hint(advice,true):''}
    ${controls(b('transfer',t('送入转录组实验设计','Continue to RNA design')+' →',true)+b('pack',t('表达表、图注与溯源','Expression and figure bundle')+' ↓')+(d.link?openLabel(d.link,t('原研究','Study')):'')+(d.pmid||[]).map(p=>openLabel('https://pubmed.ncbi.nlm.nih.gov/'+p+'/','PMID '+p)).join(''))}</section>
    <section class="lx-panel"><h2>03　${t('核对表达趋势','Inspect expression')}</h2>
    ${controls(field('gene',t('基因、Ensembl 或探针编号','Symbol, Ensembl or probe'),gene,'list="geo-suggest" maxlength="150"')+'<datalist id="geo-suggest"></datalist>'+b('apply',t('查看表达','Show expression'),true)+b('distribution',t('只看分布','QC only')))}
    ${trace?`<p>${t('当前特征','Features shown')}　${h(trace.source.slice(0,20).join(' · '))}</p>`:''}
    </section>${fig?artSection(fig,v):''}`
 }

 function render(){
    if(!el.isConnected)return
    const on=$('.geo-samples')?.open
    el.innerHTML=library()+(d?settings():'')+sources(geoLinks)
    if(on&&$('.geo-samples'))$('.geo-samples').open=true
 }
 function redraw(){
    const top=$('.ap-plate')?.getBoundingClientRect().top
    compute();render()
    const after=$('.ap-plate')?.getBoundingClientRect().top
    if(Number.isFinite(top)&&Number.isFinite(after)&&top<50&&Math.abs(after-top)>2)window.scrollBy?.(0,after-top)
 }
 function out(){
    if(!read)throw Error(t('请先核实分组与表达尺度。','Confirm groups and data scale first.'))
    if(!plan||!sel.length)throw Error(t('核对分组与配对信息。','Review sample selection.'))
    return formTransfer(d,o,plan,sel)
 }
 const pack=()=>task(t('整理表达表与溯源','Packaging expression and provenance'),async()=>{
    const x=out()
    const q={code:d.code,region:d.region,gpl:d.gpl,benchmark:d.sourceInfo,original_sha256:d.sourceDigest,platform_sha256:d.platformDigest,selection:plan,excluded,group1:plan.ref,group2:plan.test,
       mode:x.mode,level:o.level,rows:x.genes,incomplete_removed:x.rejected,selected:sel.map(q=>q.id),size:d.sourceSize,table_sha256:await sha(x.matrix),metadata_sha256:await sha(x.metaTxt),notes:x.notes}
    const files={...(fig?artPackage(fig):{}),'expression.csv':x.matrix,'metadata.csv':x.metaTxt,'source.json':JSON.stringify(q,null,2),'samples.csv':csv(records(d.samples))}
    if(d.code!=='custom')files['retrieve.R']=fetchR(d.code)
    if(x.gmt)files['human-symbols.gmt']=x.gmt
    if(d.map)files['probe-map.csv']=csv(records(d.mapping.row))
    if(!d.custom)files['public-sources.json']=JSON.stringify(await catalog(),null,2)
    save('ResearchLab-'+name()+'.zip',zip(files),'application/zip')
 })
 el.oninput=e=>{
    if(e.target.name==='accession')accession=e.target.value
    if(e.target.name==='gene'){
       const key=e.target.value.toUpperCase()
       $('#geo-suggest').innerHTML=key&&key.length>=2?[...d.idx.keys()].filter(a=>a.startsWith(key)).slice(0,16).map(a=>`<option value="${h(a)}"></option>`).join(''):''
    }
 }
 el.onchange=async e=>{
    const key=e.target.name||'',a=e.target,z=a.value
    try{
      if(key.startsWith('input_')){files[key.slice(6)]=a.files?.[0];return}
      if(key==='mode'){mode=z;return}
      if(optionsChanged(a,v)){if(d)redraw();return}
      if(!d)return
      if(key==='region'){await choose(d.code,z);return}
      if(key==='group'){
         const opts=values(d,z)
         plan.column=z;plan.ref=opts[0]?.[0];plan.test=opts[1]?.[0]
      }else if(['test','ref','pair'].includes(key))plan[key]=z
      else if(key==='level')o.level=z
      else if(key==='read'){read=a.checked;return}
      else if(key==='pathway'){o.pathway=a.checked;return}
      else if(key.startsWith('sample_')){
         const name=d.samples[+key.slice(7)].sample
         if(a.checked)excluded=excluded.filter(k=>k!==name);else excluded.push(name)
      }else return
      if(d.custom)read=false
      redraw()
    }catch(err){ctx.warn(err.message)}
 }
 el.onkeydown=e=>{if(e.key==='Enter'&&e.target.name==='gene'){e.preventDefault();$('[data-act=apply]').click()}}
 useButtons(el,ctx,{...artButtons(ctx,()=>fig,name,()=>d.link||d.code),
    demo:b=>choose(b.dataset.code),
    load:()=>task(t('读取矩阵','Reading series matrix'),async()=>setSource(await customSeries(files,mode))),
    lookup:()=>{
       const k=geoKey(accession)
       const root='https://ftp.ncbi.nlm.nih.gov/geo/series/'+(k.length<=6?'GSE':k.slice(0,-3))+'nnn/'+k+'/matrix/'
       $('[data-record]').innerHTML=controls(openLabel(seriesURL(k),k+' · NCBI')+openLabel(root,'Series Matrix')+(regions[k]?b('demo',t('载入缓存研究','Open bundled study'),true,'data-code="'+k+'"'):''))
    },
    script:()=>save(geoKey(accession)+'-GEOquery.R',fetchR(accession),'text/plain;charset=utf-8'),
    reset:()=>{excluded=[];redraw()},
    samplecsv:()=>save(name()+'-samples.csv',csv(records(d.samples)),'text/csv'),
    map:()=>save(name()+'-map.csv',csv(records(d.mapping.row)),'text/csv'),
    apply:()=>{gene=$('[name=gene]').value.trim();v.layout='journal';redraw();if(fig)focus('.ap-plate');else ctx.warn(advice)},
    distribution:()=>{gene='';v.layout='journal';redraw()},
    transfer:()=>task(t('核对实验设计','Preparing the RNA design'),async()=>transfer(out())),
    pack
 })
 listenWhileMounted(el,render)
 listenWhileMounted(el,()=>{if(d)redraw()},'lab-palette')
 render()
 if(Object.hasOwn(regions,part))await choose(part)
}

