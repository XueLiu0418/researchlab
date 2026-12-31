import {h,t,select,area,field,zip,save,sha,slug,csv,styleSheet,listenWhileMounted,table,useButtons} from './labkit.mjs?v=177c2bbdd63b0f'
import {receive,sendTo} from './handoffs.mjs?v=177c2bbdd63b0f'
import {pct,dec} from './figure-reading.mjs?v=177c2bbdd63b0f'
import {control as b,flag,hint,stats,artButtons,artSection,optionsChanged,sources} from './analysis-plate.mjs?v=177c2bbdd63b0f'
import {records} from './biomed-art.mjs?v=177c2bbdd63b0f'
import {cellPlate,references,sources10x} from './cell-plates.mjs?v=177c2bbdd63b0f'
import {initialFeatures,initialOptions,genesList,namesToText,parseSets,getExample,defaultPanel,loadMatrix,runMatrix,baseRequest,readRef,refCSV,toSpatial,observationCSV,groupKey,refWarning,exampleLayout,convertBulk,toBulk,replayFiles,resource} from './cell-service.mjs?v=177c2bbdd63b0f'

const controls=html=>`<div class="lx-controls">${html}</div>`
const grid=(inner,n=3)=>`<div class="lx-grid" style="--n:${n}">${inner}</div>`
const file=(k,label,accept)=>`<label class="lx-field"><span>${h(label)}</span><input type="file" name="file_${k}" accept="${accept}"></label>`
const numbers=(prefix,obj,arr)=>arr.map(([k,zh,en,lo,hi,step=1])=>field(prefix+k,t(zh,en),obj[k],`type="number" min="${lo}" max="${hi}" step="${step}"`)).join('')
const capsule=(v,head)=>`<div class="sc-pair"><small>${h(head)}</small><strong>${h(v)}</strong></div>`
const configKey=o=>JSON.stringify(o)
const cid=i=>'C'+(i+1)
function examples(sp){
 const tag=sp?'lymph':'pbmc3k'
 return `<aside class="sc-demo">
 <div class="sc-kicker">10x GENOMICS　/　CC BY 4.0</div>
 <h2>${sp?'Human Lymph Node':'PBMC 3k'}</h2>
 <div class="sc-teach"><div>${capsule(sp?'4,035':'2,700',sp?t('空间点','Spots'):t('细胞','Cells'))}${capsule(sp?'2,474 / 36,601':'32,738',t('基因','Genes'))}</div>
 ${sp?`<img src="${resource('lymph.png')}" alt="${t('10x 淋巴结 H&E 切片','10x lymph node H&E tissue')}">`:`<div class="sc-index" aria-hidden="true">${['MS4A1','CD3D','LYZ','GNLY'].map((x,i)=>`<span>${x}<i>0${i+1}</i></span>`).join('')}</div>`}</div>
 <p>${sp?t('空间坐标与 H&E 来自同一切片。质控和归一化使用原始文库总量，网页节选高变基因和标记基因。','Coordinates and H&E from the same section. QC and normalization use full library totals. Analysis uses variable genes and markers.'):t('健康供者的外周血单个核细胞。保留原始计数和条码，不含独立供者重复。','Peripheral blood mononuclear cells from one healthy donor. Original counts and barcodes, without donor replicates.')}</p>
 ${controls(b('sample',sp?t('运行空间示例','Run spatial example'):t('运行单细胞示例','Run single-cell example'),true)+b('demoQC',t('先看质控','Inspect QC')))}
 <p><a target="_blank" rel="noopener noreferrer" href="${sources10x[tag]}">${t('原始数据','Source data')} ↗</a>　<a href="${resource('credits.json')}" target="_blank" rel="noopener">${t('取样与许可','Sampling and licence')}</a></p></aside>`
}
function settings(o,signatures,sp){
 const qc=numbers('q_',o,[['minUmi','最低 UMI','Min UMI',0,100000000],['minGenes','最低基因数','Min genes',0,100000],['maxGenes','最高基因数 · 0 不限','Max genes · 0 unlimited',0,100000],['maxMT','线粒体上限 (%)','Max MT (%)',0,100,'any'],['minCells',sp?'最低检出点数':'最低检出细胞数',sp?'Min spots per gene':'Min cells per gene',1,9000]])
 const model=numbers('q_',o,[['hvg','高变基因数','Variable genes',3,3500],['pcs','主成分数','Principal components',2,50],['neighbors','表达近邻数','Expression k',3,50],['resolution','Louvain 分辨率','Louvain resolution',.05,4,'any'],['minDist','UMAP 最小距离','UMAP minDist',0,1,'any'],['epochs','UMAP 迭代','UMAP epochs',40,600],['seed','随机种子','Seed',0,2147483646],['tested','候选检验目标数','Marker gene target',3,3500]])
 return `<h3>${t('保留规则','Inclusion criteria')}</h3>${grid(qc,5)}
 <p>${t('先按元数据、UMI、检出基因下限、上限和 MT- 比例依次排除。归一化以每个观测的完整原始文库为分母，再取 log1p。','Filter by metadata, UMI, min and max genes, then MT- fraction. Normalize to 10,000 counts using full original libraries and apply log1p.')}</p>
 <details data-sc="model"><summary>${t('降维、分群与预设标记集','Reduction, clustering and marker sets')}</summary>
 ${grid(model+select('q_embedding',t('展示坐标','Embedding'),[['umap','UMAP'],['pca','PCA']],o.embedding),3)}
 ${controls(flag('q_exclude',t('高变集排除 MT- 与部分核糖体基因','Exclude MT- and ribosomal genes from variable features'),o.exclude)+flag('q_scaleGenes',t('中心化并按标准差缩放','Center and scale by standard deviation'),o.scaleGenes))}
 <p>${t('高变集按均值分箱，对 log1p(方差/均值) 标准化排序。Louvain 使用主成分近邻共享比例加权的无向图。UMAP 与 PCA 仅用于展示，分群不受二维投影影响。','Rank log1p(variance/mean) within mean bins. Louvain uses an undirected graph weighted by shared PCA neighbours. The two-dimensional display does not determine clustering.')}</p>
 ${area('signatures',t('每行先填标签，冒号或制表符后填基因','One set per line. Separate label and genes with a colon or tab.'),signatures,6)}
 ${controls(b('restore',t('恢复默认标记集','Reset marker sets')))}
 <p>${t('自动提示取至少两个可用基因的群均值标准分，最高值须大于 0.10。检验集合首先纳入标记集和高变基因，再按方差补足目标数。','Suggestions require two matched genes and the highest mean marker z-score above 0.10. Tests prioritize signatures and variable genes, then add high-variance genes to the requested count.')}</p>
 </details>`
}
const overview=(i,sp)=>{
 const fields=[['lib','UMI'],['detected',t('检出基因','Genes detected')],['mito','MT (%)']]
 return stats([[sp?t('输入点数','Input spots'):t('输入细胞','Input cells'),i.n],[t('待用基因','Loaded genes'),i.g],[t('非零计数','Nonzeros'),i.nonzero],[t('样本代号数','Sample IDs'),i.metadata.sample||'—']])+
 table([t('质控指标','Input QC'),'Min','P5','P25','P50','P75','P95','Max'],fields.map(([k,q])=>[q,...i.quant[k].map(z=>dec(z,2))]))+
 (i.duplicates?hint(t(`有 ${i.duplicates} 个重复基因名，已附序号区分。`,`Added unique suffixes to ${i.duplicates} duplicate gene names.`)):''+
 '')+(!i.mt_present?hint(t('未识别到 MT- 基因，线粒体质控不可用。请核对基因名与物种。','No MT- symbols identified. Mitochondrial QC is unavailable. Check gene identifiers and species.'),true):'')
}
const sheets=(sp,r)=>[
 ['qc',t('质控与 PCA','QC & PCA')],['discover',t('分群概览','Clusters')],['contrast',t('标记物复核','Markers')],
 ...(sp?[['spatial',t('切片与空间统计','Spatial')],...(r?.projected?[['projection',t('参考投影','Projection')]]:[])]:[])]
export async function mount(main,ctx,mode='single'){
 styleSheet();styleSheet('clinical-art');styleSheet('genes')
 const sp=mode==='spatial',prefill=sp?receive('spatial'):null
 main.innerHTML='<div translate="no" class="lx cell-work"></div>'
 const el=main.firstChild,$=key=>el.querySelector(key)
 let source=null,r=null,v={sheet:sp?'spatial':'discover',layout:'journal',cluster:0,feature:0,reference:0},fig=null,include=false,full=true,conf=initialOptions(sp),feat=initialFeatures(sp)
 let files={},markerText='',incoming=prefill?.reference||null,reference=null,busy=false,changed=false,stage='',bio=null,called=0
 const bulk={cluster:'all',minimum:10,paired:false}
 const def=await defaultPanel()
 let signatures=namesToText(def)
 const task=async(label,fn)=>{
    if(busy)return
    busy=true
    try{await ctx.work(label,fn)}finally{busy=false}
 }
 const setStatus=s=>{stage=s;if($('[data-step]'))$('[data-step]').textContent=s}
 const report=e=>setStatus(e.step==='clusters'?t(`识别出 ${e.groups} 个群，正在生成嵌入图`,`${e.groups} groups found. Computing embedding.`):e.step==='umap'?'UMAP · '+e.value+'%':t('逐群标记物与特征计算','Testing cluster markers and features'))
 const title=()=>sp?t('空间转录组','Spatial transcriptomics'):t('单细胞转录组','Single-cell RNA analysis')
 const name=()=>'ResearchLab-'+(source?.info.tag||mode)+'-'+v.sheet
 const fresh=()=>{if(!r||changed)throw Error(t('请先应用当前参数重新计算。','Apply your current settings first.'));return r}
 const featureOptions=()=>({...feat,genes:genesList(markerText||feat.genes.join(','))})
 const clear=async()=>{
    if(source)try{await ctx.api('cells/close',{token:source.token})}catch{}
    source=r=fig=reference=bio=null;files={};changed=false;markerText='';conf=initialOptions(sp);feat=initialFeatures(sp);stage='';render()
 }
 const focus=key=>$(key)?.scrollIntoView?.({behavior:'smooth',block:'start'})
 function readInt(k,lo,hi,integer=true){
    if(!Number.isFinite(+conf[k])||conf[k]===''||+conf[k]<lo||+conf[k]>hi||(integer&&!Number.isInteger(+conf[k])))throw Error(t('参数超出范围','Check settings')+' · '+k+' '+lo+'–'+hi)
 }
 async function fit(){
    if(!source)throw Error(t('先载入表达数据。','Load counts first.'))
    readInt('resolution',.05,4,false);readInt('minDist',0,1,false);readInt('epochs',40,600);readInt('tested',3,3500)
    const sets=parseSets(signatures),d={...conf,image_shape:source.params.image_shape}
    const selection=featureOptions()
    if(selection.genes.length>(sp?16:45)||!selection.genes.length)throw Error(t('请调整基因列表长度。','Review the gene list length.'))
    r=fig=bio=reference=null
    setStatus(t('正在质控、标准化、计算主成分图','Filtering, normalizing and computing principal components'))
    render()
    try{
       const ans=await runMatrix(ctx,source,d,sets,selection,report)
       if(!el.isConnected)return
       r=ans;markerText=r.feature.genes.join(', ');feat={...r.feature};called++
       Object.assign(v,{sheet:sp?'spatial':'discover',feature:0,cluster:0,reference:0,layout:'journal'})
       changed=false;stage='';render();focus('[data-summary]')
    }catch(e){stage=t('计算未完成，请复核参数和数据。','Review settings and inputs before retrying.');render();throw e}
 }
 async function load(demo,run){
    const settings=demo?initialOptions(sp):conf
    const raw=demo?await getExample(sp):Object.fromEntries(['matrix','positions','meta','image'].filter(k=>files[k]).map(k=>[k,files[k]]))
    const q=await loadMatrix(ctx,raw,settings)
    source=q;conf=settings
    r=fig=reference=bio=null;changed=false;stage='';markerText=''
    feat=initialFeatures(sp)
    if(demo)signatures=namesToText(def)
    if(!demo&&q.info.g<200){
       Object.assign(conf,{minGenes:1,maxGenes:0,minUmi:1,minCells:1,maxMT:100,neighbors:Math.min(10,q.info.n-2),pcs:Math.min(12,q.info.g-1)})
    }
    render()
    if(run)await fit()
    else focus('[data-inspect]')
 }
 const header=()=>`<div class="lx-head"><div><a href="#home">← ${t('工具库','All tools')}</a>
 <h1>${title()}</h1><p>${sp?t('校准切片坐标，在组织上看表达与邻域，再与单细胞参考比较。','Check tissue coordinates, inspect local expression and neighbourhoods, then compare single-cell references.'):t('从原始计数到细胞分群与标记复核。按独立样本聚合计数，或将已复核的参考谱带入空间分析。','From raw counts to marker review. Aggregate biological samples or carry reviewed signatures into spatial analysis.')}</p></div>
 <nav class="sc-tabs"><a href="#genes" aria-current="${!sp}">${t('单细胞','Single cell')}</a><a href="#spatial" aria-current="${sp}">${t('空间','Spatial')}</a><a href="#rnaseq">Bulk RNA</a></nav></div>`
 function upload(){
    return `<details class="lx-panel sc-loader" data-sc="loader" ${source?'':'open'}><summary>01　${t('计数矩阵与元数据','Counts and metadata')}</summary>
    <div class="sc-split"><div>
    ${grid(file('matrix',t('原始整数计数 · CSV / TSV / ZIP','Raw counts · CSV / TSV / ZIP'),'.csv,.tsv,.txt,.zip')+file('meta',t('条码信息 · CSV / TSV','Barcode metadata · CSV / TSV'),'.csv,.tsv,.txt'),2)}
    ${sp?grid(file('positions',t('空间坐标或 Visium 文件','Positions or Visium coordinates'),'.csv,.tsv,.txt')+file('image',t('组织图 · 可选','Tissue image · optional'),'.png,.jpg,.jpeg')+numbers('q_',conf,[['scale','坐标倍数（可选）','Coordinate scale (optional)',.000001,2000,'any']]),2):''}
    <p>${t('第一列放基因名，后续列放条码。10x ZIP 内只保留一套 matrix.mtx、features.tsv 或 genes.tsv、barcodes.tsv，可为 gz 格式。稠密表限 900 万个值，稀疏表限 810 万个非零值，最多 9000 个条码。','First column gene, other columns barcodes. A 10x ZIP should hold one matrix.mtx, features.tsv or genes.tsv, and barcodes.tsv. Gzip is allowed. Limits are 9 million dense values, 8.1 million nonzeros, 9000 barcodes.')}</p>
    <details data-sc="guide"><summary>${t('格式、质控与输入限制','Input formats and checks')}</summary>
    <p>${t('元数据用 barcode 对齐，可填 sample、condition、subject、cell_type、keep。把需排除的条码标为 keep=0。请预先检查空液滴、双细胞和环境 RNA，导入去标识化计数。','Join metadata by barcode. Optional columns are sample, condition, subject, cell_type and keep. Mark exclusions with keep=0. Review empty droplets, doublets and ambient RNA before importing de-identified counts.')}</p>
    ${sp?`<p>${t('每次导入一张切片。位置表可用 barcode,x,y（左上原点，x 为列、y 为行），也支持 tissue_positions_list.csv 和 tissue_positions.csv。对齐 hires 图时将 scalefactors_json.json 放入同一个 ZIP 或填写倍数。已配准的 x,y 留空倍数。','Import one section at a time. Use barcode,x,y in top-left coordinates (x column, y row) or Visium tissue_positions_list.csv / tissue_positions.csv. Add scalefactors_json.json to the ZIP for hires alignment or set the multiplier. Omit the multiplier for registered x,y.')}</p>`:''}
    <p>${t('若导入节选基因的矩阵，文库总量和线粒体比例只能反映该子集。请优先导入完整原始计数。','When importing a subset, totals and mitochondrial percentages reflect only those features. Prefer complete raw libraries.')}</p></details>
    <div class="sc-input-files" data-chosen>${h(Object.entries(files).filter(([k])=>k!=='reference').map(q=>q[1].name).join(' · '))}</div>
    ${controls(b('load',t('导入并检查','Import and inspect'),true)+b('template',t('模拟格式示例','Synthetic format example')+' ↓')+(source?b('clear',t('释放矩阵','Release matrix')):''))}
    </div>${examples(sp)}</div></details>`
 }

 function inputReview(){
    const i=source.info
    return `<details data-sc="check" data-inspect class="lx-panel" ${!r||changed?'open':''}><summary>02　${t('检查与设置','Inspect and configure')}　·　${h(i.tag||source.files.matrix.name)}</summary>
    ${overview(i,sp)}
    ${i.total>i.g?hint(t(`节选 ${i.g} / ${i.total} 个基因，检出数、线粒体比例与归一化分母来自完整文库。`,`Panel of ${i.g} / ${i.total} genes. Detection counts, MT fraction and normalization use full libraries.`)):''}
    ${settings(conf,signatures,sp)}
    ${controls(b('run',t('运行分群与标记分析','Run clustering and markers'),true)+b('fast',t('使用 PCA 快速运行','Fast PCA view')))}
    <div aria-live="polite" data-step>${h(stage)}</div></details>`
 }
 const tabs=()=>`<nav class="sc-tabs sc-sheets" aria-label="${t('选择研究图版','Choose an analysis figure')}">${sheets(sp,r).map(([k,q])=>b('sheet',q,k===v.sheet,`data-key="${k}" aria-pressed="${k===v.sheet}"`)).join('')}</nav>`
 function geneSearch(){
    const missing=r.signal.missing
    return `<section class="lx-panel" data-summary><div class="lx-between"><h2>03　${t('结果与图版','Findings and figures')}</h2>
    <small>${h(r.info.tag||source.files.matrix.name)}　·　${h(r.params.embedding.toUpperCase())} / Louvain</small></div>
    ${stats([[sp?t('保留空间点','Spots retained'):t('保留细胞','Cells retained'),r.pca.n+' / '+r.info.n],[t('检出基因达标','Genes passing'),r.pca.passed],[t('表达群数','Clusters'),r.graph.groups],[t('前列主成分解释率','PC variance'),pct(r.pca.variance.reduce((a,b)=>a+b,0))]])}
    <div class="sc-feature">${field('featureList',t('基因符号或 ID，用逗号分隔','Gene symbols or IDs, comma-separated'),markerText,'list="sc-names" maxlength="1600"')}<datalist id="sc-names"></datalist>
    ${b('inspect',sp?t('更新表达与空间检验','Update spatial tests'):t('更新基因','Update genes'),true)}</div>
    ${sp?`<details data-sc="spatial"><summary>${t('空间邻接与置换设置','Spatial graph and permutations')}</summary>
    ${grid(numbers('f_',feat,[['spatialK','空间近邻数','Spatial k',2,30],['limit','距离上限 × 中位邻距','Max × median distance',0,10,'any'],['permutations','置换次数','Permutations',49,999]]))}
    <p>${t('上限为 0 时不限距离。采用对称二值近邻图，并列距离全部纳入，孤立点从检验排除。最多一次检验 16 个基因。','Zero disables the distance cap. The symmetric binary graph includes distance ties. Isolated spots are excluded from tests. Up to 16 genes per run.')}</p></details>`:''}
    ${missing.length?hint(t('未匹配所选基因','Unmatched features')+' · '+missing.join(', ')+(r.fallback?t('。当前临时展示高变基因和候选标记。','. Showing variable genes and candidate markers instead.'):''),true):''}
    <div data-dirty hidden></div>
    ${tabs()}</section>`
 }
 const groupOptions=()=>r.table.groups.map((g,i)=>[i,cid(i)+' · '+(r.reviewed[i]||g.suggestion||'n = '+g.n)])
 function art(){
    fig=cellPlate(r,v)
    let selectors=''
    if(!['projection','qc'].includes(v.sheet)){
       selectors+=select('view_feature',t('显示基因','Feature'),r.signal.features.map((e,i)=>[i,e.gene]),v.feature)
       if(v.sheet==='contrast')selectors+=select('view_cluster',t('复核表达群','Inspect cluster'),groupOptions(),v.cluster)
       else selectors+=select('view_scale',t('色标上限','Scale cap'),[['p99','P99'],['max',t('最大值','Maximum')]],v.scale||'p99')+select('view_identifiers',t('群编号','Labels'),[['auto',t('自动','Auto')],['on',t('显示','Show')],['off',t('隐藏','Hide')]],v.identifiers||'auto')
    }
    if(v.sheet==='discover')selectors+=select('view_markerSet',t('点图基因','Dot plot genes'),[['top',t('各群标记物','Top markers')],['chosen',t('手选基因','Selected genes')]],v.markerSet||'top')
    if(v.sheet==='projection')selectors+=select('view_reference',t('参考类型','Reference'),r.projected.names.map((k,i)=>[i,k]),v.reference)
    if(['projection','spatial'].includes(v.sheet)&&r.image)selectors+=select('view_background',t('组织底图','Tissue image'),[['fade',t('淡化','Dim')],['full',t('原色','Original')],['off',t('隐藏','Hide')]],v.background||'fade')+select('view_alpha',t('点不透明度','Opacity'),[[.93,'93%'],[.75,'75%'],[.5,'50%'],[.25,'25%'],[1,'100%']],v.alpha||.93)
    if(['discover','projection','spatial'].includes(v.sheet))selectors+=select('view_radius',t('点半径','Spot radius'),[[.65,'65%'],[1,'100%'],[1.3,'130%'],[1.6,'160%']],v.radius||1)
    return artSection(fig,v,selectors)
 }
 function groupTable(){
    const a=r.table
    const rows=a.groups.map((g,i)=>{
      const manual=Object.entries(g.given).sort((a,b)=>b[1]-a[1])[0]
      return `<tr><th>${b('focus',cid(i),false,`data-i="${i}"`)}</th><td>${g.n}</td><td>${pct(g.proportion)}</td>
      <td>${h(g.suggestion||'—')}<small>${g.signatures.length?' · '+dec(g.signatures[0][1],2):''}</small></td>
      <td>${h(manual?manual[0]+' · '+pct(manual[1]/g.n):'—')}</td>
      <td>${g.top.slice(0,3).map(k=>b('gene',h(k),false,`data-gene="${h(k)}"`)).join(' ')}</td>
      <td><input name="review_${i}" value="${h(r.reviewed[i])}" maxlength="45" aria-label="${cid(i)+' '+t('人工标签','reviewed label')}"></td></tr>`
    }).join('')
    return `<section class="lx-panel"><div class="lx-between"><h2>04　${t('标记与人工注释','Markers and annotation')}</h2><small>${a.comparisons} ${t('项检验','tests')}</small></div>
    <p>${t('候选名取预设标记集的最高群均值标准分。可点击群编号核对检出差异，或点击基因查看表达。只有最后一列和用户元数据可用于构建参考。','Suggestions use the highest mean marker-set z-score. Select a cluster to compare detection rates, or a gene to map expression. Reference construction uses only reviewed labels or supplied metadata.')}</p>
    <div class="lx-scroll sc-annotations"><table><thead><tr>${[t('群','Group'),'n','%',t('自动提示','Suggested'),t('导入注释','Given'),t('候选基因','Candidates'),t('人工复核标签','Reviewed label')].map(q=>'<th>'+q+'</th>').join('')}</tr></thead><tbody>${rows}</tbody></table></div>
    ${controls(b('apply',t('应用复核标签','Apply reviewed labels'))+b('markers',t('候选标记表','Marker CSV')+' ↓'))}
    <details data-sc="tests"><summary>${t('差异标记检验','Marker tests')} · ${cid(+v.cluster)}</summary>
    ${select('view_cluster',t('选择分群','Cluster'),groupOptions(),v.cluster)}
    ${table([t('基因','Gene'),t('群内','Inside'),t('群外','Outside'),'log2FC','AUC','z','P','BH q'],a.top.filter(q=>q.cluster===+v.cluster).map(k=>[k.gene,pct(k.pct),pct(k.outside),dec(k.log2fc),dec(k.auc),dec(k.z,2),dec(k.p),dec(k.q)]))}
    <p>${t('按含并列校正的双侧秩和检验比较本群与其余群。正向标记要求群内检出至少 10%、z 和 log2FC 均大于 0。AUC 为随机抽取的群内表达高于群外的概率，并列计半。线性 CP10K 均值各加 0.1 后计算 log2 比值。','Two-sided rank-sum tests adjust for ties. Positive markers require 10% detection and positive z and log2FC. AUC measures ranking probability with ties counted as one half. log2FC uses mean linear CP10K plus 0.1 in each group.')}</p>
    ${hint(t('上述检验以单个条码为单位，含探索性筛选。各供者之间的差异请用独立样本汇总结果检验。','These exploratory tests compare individual barcodes. Use biological samples for donor-level differential expression.'),true)}</details>
    <details data-sc="panels"><summary>${t('查看标记集匹配情况','Marker-set coverage')}</summary>
    ${table([t('预设','Set'),t('可用基因','Usable genes')],Object.entries(a.matched).map(([k,m])=>[k,m.join(', ')||'—']))}</details></section>`
 }
 function fieldDetail(){
    const q=r.signal.spatial
    return `<section class="lx-panel"><div class="lx-between"><h2>05　${t('空间自相关','Spatial autocorrelation')}</h2><small>${q.permutations} ${t('次置换','permutations')}</small></div>
    ${stats([[t('空间连边','Spatial edges'),q.edges],[t('中位近邻距','Median distance'),dec(q.median,2)],[t('孤立点','Isolates'),q.isolated],[t('最小可得 P','Min possible P'),dec(1/(q.permutations+1),4)]])}
    ${table([t('基因','Gene'),'n','Moran’s I','E(I)','P','BH q'],q.moran.map(m=>[m.gene,m.n,dec(m.I,4),dec(m.expected,5),dec(m.p,4),dec(m.q,4)]))}
    <p>${t('检验上尾正向自相关，置换 P 采用加一修正。仅对本次所选且具备变异的基因校正。未包括重复试验过的其他基因。','Upper-tail test for positive autocorrelation with plus-one correction. BH applied only to testable genes in this run, excluding other panels tried earlier.')}</p>
    ${controls(b('spstats',t('空间检验与邻接矩阵','Spatial tests and adjacency counts')+' ↓'))}</section>`
 }
 function combined(){
    return `<section class="lx-panel" data-ref><div class="lx-between"><h2>${sp?'06':'05'}　${t('单细胞与空间联合分析','Integrate single-cell and spatial data')}</h2>
    ${sp?'<a href="#genes">'+t('构建参考谱','Build a reference')+' →</a>':''}</div>
    ${sp?`<p>${t('提供基因 × 细胞类型的线性平均 CP10K 参考表，或在单细胞页生成。参考和切片需有足够的共同基因。','Supply a gene-by-type mean linear CP10K reference or build it from single cells. Reference and tissue require sufficient shared genes.')}</p>
    ${incoming?hint(t('已载入参考谱','Reference available')+' · '+String(incoming.source)+' · '+incoming.names.length+' × '+incoming.genes.length):''}
    ${controls(file('reference',t('导入参考谱','Import reference'),'.csv,.tsv,.json')+b('project',t('运行非负投影','Project reference'),true)+b('refdemo',t('体验跨组织示例','Use PBMC demonstration')))}
    ${r.projected?stats([[t('共有基因','Shared genes'),r.projected.genes.length],[t('有效拟合点','Fitted spots'),r.projected.n],[t('中位相对残差','Median residual'),dec(r.projected.resid_median)],[t('条件数','Condition number'),dec(r.projected.condition,2)]])+(!r.projected.converged?hint(t('达到最大迭代次数，请勿解释此结果。','Iteration limit reached. Do not interpret this fit.'),true):''):''}
    ${hint(t('参考权重是相对表达贡献，不能直接换算为细胞数。PBMC 和淋巴结示例来自不同组织、不同供者，只演示算法。','Reference weights measure relative expression contributions. They cannot be translated into cell counts. Blood and lymph node examples are unmatched and demonstrate the method only.'),true)}`:
    `<p>${refWarning()} ${t('每类至少 5 个细胞。未填的标签不纳入参考。','At least five cells per type. Empty labels are omitted.')}</p>
    ${controls(b('build',t('用复核标签构建','Use reviewed labels'),true)+b('metaRef',t('用导入的 cell_type 构建','Use imported cell_type')))}
    ${reference?`${table([t('参考类型','Reference label'),t('细胞数','Cells')],reference.names.map((j,i)=>[j,reference.n[i]]))}${controls(b('transfer',t('带到空间分析','Use in spatial analysis')+' →',true)+b('refCSV','CSV ↓')+b('refJSON','JSON ↓'))}`:''}`}</section>`
 }

 function bioBox(){
    const count=r.info.metadata.sample
    return `<section class="lx-panel"><div class="lx-between"><h2>06　${t('按生物学样本聚合','Pseudobulk')}</h2><small>${count} ${t('个样本代号','sample IDs')}</small></div>
    ${count<6?hint(t('每组需要至少 3 个保留的生物学样本。当前信息不足，单供者示例不能做组间推断。','At least three retained biological samples per condition are required. Current metadata are insufficient, including the single-donor example.'),true):
    `<p>${t('按 sample 汇总原始整数计数。元数据需有 condition。配对时还需 subject，并要求每位供者在两组各有一个样本。','Sum raw counts by sample, requiring condition metadata. Paired data additionally require subject and exactly one sample per condition per donor.')}</p>
    ${controls(select('bulk_cluster',t('选择细胞','Cell group'),[['all',t('所有细胞','All cells')],...groupOptions()],bulk.cluster)+numbers('bulk_',bulk,[['minimum','每个样本最低细胞数','Min cells per sample',1,9000]])+flag('bulk_paired',t('配对设计','Paired design'),bulk.paired)+b('aggregate',t('生成汇总矩阵','Aggregate counts'),true))}
    ${bio?hint(t('汇总完成。未达标样本数','Counts ready. Excluded samples')+' · '+bio.omitted.length)+controls(b('sendbulk',t('进入转录组实验设计','Continue to RNA design')+' →',true)+b('bulkCSV','ZIP ↓')):''}`}</section>`
 }
 function exports(){
    return `<section class="lx-panel"><h2>07　${t('结果表与复算','Tables and reproducibility')}</h2>
    ${controls(b('bioViolins',t('分群小提琴图','Violin by cluster'))+b('observations',sp?t('逐空间点结果','Spot-level results')+' ↓':t('逐细胞结果','Cell-level results')+' ↓')+b('pack',t('图版与复算包','Figure and replay ZIP')+' ↓',true))}
    ${controls(flag('include',t('附原始输入','Attach original inputs'),include)+flag('full',t('附所有标记检验','All marker tests'),full))}
    <p>${t('含条码、坐标、元数据、当前图版与解读、随机种子、邻接与标记分析代码。复算前按说明恢复未包含的输入。分享前核对去标识化和许可。','Includes barcodes, coordinates, metadata, current figure, interpretation, seed and analysis code. Restore omitted inputs before replay. Check privacy and licensing before sharing.')}</p>
    <details data-sc="methods"><summary>${t('方法、版本及适用范围','Methods, versions and scope')}</summary><p>${t('基于计数开展探索性分析。保留当前输入的批次结构，不会自动消除供者和批次差异。没有从单时间点推断发育路径。','Exploratory count analysis. Batch and donor differences remain. Developmental paths are not inferred from a single time point.')}</p>
    <p>${h(Object.entries(r.table.versions).map(([k,v])=>k+' '+v).join(' · '))} · umap-js 1.4.0 · graphology 0.26.0 · graphology-communities-louvain 2.0.2</p></details></section>`
 }
 function render(focusName=null){
    if(!el.isConnected)return
    const open=[...el.querySelectorAll('details[data-sc][open]')].map(a=>a.dataset.sc).filter(k=>!['check','loader'].includes(k))
    const anchor=focusName&&$(focusName)?.getBoundingClientRect().top
    el.innerHTML=header()+(incoming&&!r?hint(t('已有参考谱，请载入空间切片，再在联合分析中运行投影。','Reference received. Load spatial counts, then run the projection.')):'')+upload()+(source?inputReview():'')+
    (r&&!changed?geneSearch()+art()+groupTable()+(sp?fieldDetail():'')+combined()+(sp?'':bioBox())+exports():'')+sources(references)
    open.forEach(k=>{const q=$('[data-sc="'+k+'"]');if(q)q.open=true})
    const after=focusName&&$(focusName)?.getBoundingClientRect().top
    if(focusName&&Number.isFinite(after)&&Number.isFinite(anchor)&&Math.abs(after-anchor)>2)window.scrollBy?.(0,after-anchor)
 }
 function invalid(msg){
    const q=$('[data-dirty]')
    if(q){q.innerHTML=hint(msg,true);q.hidden=false}
 }
 function setSheet(key){
    v.sheet=key;v.layout='journal';render();focus('.sc-sheets')
 }
 function numericalInput(q,tag){
    const k=tag.name.split('_').slice(1).join('_')
    if(!(k in q))return
    q[k]=tag.type==='checkbox'?tag.checked:tag.type==='number'?(tag.value===''?'':+tag.value):tag.value
 }
 const changedModel=()=>{
    if(!r||changed)return
    changed=true
    const q=$('[data-summary]')
    if(q){let next=q;while(next){let after=next.nextElementSibling;next.remove();next=after}}
    setStatus(t('参数已更改，请重新运行。','Settings changed. Recompute to update results.'))
 }
 el.oninput=e=>{
    const a=e.target,k=a.name
    if(!k)return
    if(k==='featureList'){
       markerText=a.value
       const q=markerText.trim().toUpperCase()
       const dl=$('#sc-names')
       if(dl)dl.innerHTML=q&&q.length>1&&q.length<24?(r?.table.names||[]).filter(k=>k.toUpperCase().startsWith(q)).slice(0,21).map(z=>`<option value="${h(z)}"></option>`).join(''):''
       invalid(t('基因或检验设置尚未应用，下面仍是上一次计算的结果。','Selection pending. Figures below reflect the last completed analysis.'))
    }
    if(k.startsWith('review_')){
       r.reviewed[+k.slice(7)]=a.value.trim()
       reference=null
       const node=el.querySelector('[data-ref]')
       if(node&&!sp)node.outerHTML=combined()
    }
    if(k==='signatures')signatures=a.value
 }
 el.onchange=async e=>{
    const a=e.target,k=a.name||''
    try{
        if(optionsChanged(a,v)){
            const active=a.closest('.ap-plate')?'.ap-plate':'.sc-annotations'
            if(k==='view_cluster'&&v.sheet!=='contrast')v.sheet='contrast'
            render(active);return
        }
        if(k.startsWith('file_')){
           const f=a.files?.[0]
           if(f)files[k.slice(5)]=f;else delete files[k.slice(5)]
           if(k==='file_reference'&&f){
              const o=await readRef(f)
              if(!o||!Array.isArray(o.names)||!Array.isArray(o.genes)||!Array.isArray(o.values))throw Error(t('请检查参考谱。','Invalid signatures.'))
              incoming={...o,source:o.source||'Uploaded reference'};r.projected=null;r.ref=null
              if(v.sheet==='projection')v.sheet='spatial'
              render('[data-ref]');return
           }
           if($('[data-chosen]'))$('[data-chosen]').textContent=Object.entries(files).filter(([k])=>k!=='reference').map(q=>q[1].name).join(' · ')
           return
        }
        if(k.startsWith('q_')){
           numericalInput(conf,a)
           if(k==='q_scale'&&source){await ctx.work(t('重新核对坐标','Rechecking coordinates'),async()=>{source=await loadMatrix(ctx,source.files,conf);r=null;render()});return}
           changedModel();return
        }
        if(k==='signatures'){signatures=a.value;changedModel()}
        if(k.startsWith('f_')){numericalInput(feat,a);invalid(t('点击更新后，新的邻接与置换参数才会生效。','Apply your changes to rerun the spatial tests.'))}
        if(k.startsWith('bulk_')){numericalInput(bulk,a);if(bio){bio=null;render()}}
        if(['include','full'].includes(k)){if(k==='include')include=a.checked;else full=a.checked}
    }catch(err){ctx.warn(err.message)}
 }
 const inspect=async gene=>task(t('计算表达与空间统计','Computing expression profiles'),async()=>{
    const row=fresh(),q=featureOptions()
    if(gene)q.genes=[gene,...q.genes.filter(k=>k!==gene)].slice(0,sp?16:45)
    if(!q.genes.length||q.genes.length>(sp?16:45))throw Error(t('请检查基因列表长度。','Check the number of requested genes.'))
    const signal=await ctx.api('cells/inspect',{...baseRequest(row),...q})
    markerText=q.genes.join(', ');feat={...q};r={...row,signal,feature:q,fallback:false}
    Object.assign(v,{feature:0,layout:'journal',sheet:sp?'spatial':'discover'})
    render();focus('.sc-sheets')
 })
 const makeRef=kind=>task(t('汇总参考信号','Computing reference profiles'),async()=>{
    reference=await ctx.api('cells/reference',{...baseRequest(fresh()),labels:kind,labelsByGroup:r.reviewed});render();focus('[data-ref]')
 })
 const project=demo=>task(t('拟合非负参考权重','Fitting reference weights'),async()=>{
    fresh()
    const ref=demo?await (await fetch(resource('pbmc-reference.json'))).json():incoming
    if(!ref)throw Error(t('请载入参考表或从单细胞页发送。','Load a reference or transfer one from single cells.'))
    if(demo&&r.info.tag!=='lymph')throw Error(t('跨组织示例仅用于内置淋巴结数据。请为当前数据导入匹配的参考。','The blood demo is intended for bundled lymph node data. Supply a matched reference for your own matrix.'))
    const projected=await ctx.api('cells/project',{...baseRequest(r),reference:ref})
    r.ref=ref;r.projected=projected;v.reference=0;setSheet('projection')
 })
 useButtons(el,ctx,{...artButtons(ctx,()=>fig,name,()=>r?.info.tag||'ResearchLab'),
    load:()=>task(t('导入计数并核对条码','Loading counts and barcodes'),()=>load(false,false)),
    demoQC:()=>task(t('读取 10x 示例','Loading the 10x example'),()=>load(true,false)),
    sample:()=>task(t('载入 10x 示例并运行分析','Running the 10x example'),()=>load(true,true)),
    template:()=>save('ResearchLab-Simulated-Template.zip',exampleLayout(sp),'application/zip'),
    clear,run:()=>task(t('计算主成分与分群','Computing components and clusters'),fit),
    fast:()=>task(t('运行 PCA 与分群','Running PCA and clustering'),async()=>{conf.embedding='pca';await fit()}),
    restore:()=>{signatures=namesToText(def);$('[name=signatures]').value=signatures;changedModel()},
    inspect:()=>inspect(),gene:a=>inspect(a.dataset.gene),sheet:a=>setSheet(a.dataset.key),
    focus:a=>{v.cluster=+a.dataset.i;setSheet('contrast')},
    apply:()=>{setSheet('discover')},
    markers:()=>save(name()+'-markers.csv',csv(records(fresh().table.top)),'text/csv'),
    bioViolins:async()=>{
      const r=fresh(),{asViolin}=await import('./bio-data.mjs?v=177c2bbdd63b0f')
      const names=r.signal.features.map(x=>x.gene),groups=Array.from(r.graph.labels,x=>'C'+(x+1))
      if(!names.length)throw Error(t('请先选择要检查的基因。','Choose a gene to inspect first.'))
      if(new Set(groups).size>16)throw Error(t('当前分群超过 16，请先导出逐项结果，筛选所需分群后导入小提琴图。','More than 16 clusters. Export observations and select a subset to import.'))
      const job=asViolin(names,r.signal.values,groups,(sp?t('空间点','Spatial spots'):t('单细胞','Single cells'))+' · log1p CP10K')
      job.options.features=names.slice(0,7)
      sendTo('biofig',job)
    },
    observations:()=>save(name()+'-observations.csv',observationCSV(fresh()),'text/csv'),
    refdemo:()=>project(true),project:()=>project(false),build:()=>makeRef('review'),metaRef:()=>makeRef('metadata'),
    transfer:()=>{if(reference)toSpatial(reference)},refCSV:()=>save('reference.csv',refCSV(reference),'text/csv'),refJSON:()=>save('reference.json',JSON.stringify(reference),'application/json'),
    spstats:()=>{
       const q=fresh().signal.spatial
       const tab=v=>csv([['cluster',...v.map((_,i)=>cid(i))],...v.map((x,i)=>[cid(i),...x])])
       save(name()+'-spatial.zip',zip({'global-moran.csv':csv([['gene','n','I','expected','p','q'],...q.moran.map(z=>[z.gene,z.n,z.I,z.expected,z.p,z.q])]),'adjacency-count.csv':tab(q.pairs),'adjacency-null.csv':tab(q.null),'adjacency-z.csv':tab(q.z),'parameters.json':JSON.stringify(r.feature)}),'application/zip')
    },
    aggregate:()=>task(t('样本级汇总','Aggregating biological samples'),async()=>{bio=await convertBulk(ctx,fresh(),bulk);render()}),
    bulkCSV:()=>save('pseudobulk.zip',zip({'counts.csv':bio.matrix,'metadata.csv':bio.metaTxt}),'application/zip'),
    sendbulk:()=>toBulk(bio),
    pack:()=>task(t('准备图版、代码与复算数据','Packaging figures, code and replay data'),async()=>save(name()+'.zip',await replayFiles(ctx,fresh(),fig,include,full),'application/zip'))
 })
 listenWhileMounted(el,render)
 listenWhileMounted(el,()=>{if(r&&!changed)render('.ap-plate')},'lab-palette')
 window.addEventListener('hashchange',()=>{if(source)ctx.api('cells/close',{token:source.token}).catch(()=>{})},{once:true})
 render()
}


