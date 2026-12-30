import {readNote} from './figure-reading.mjs?v=ec74853b0a8b68'
import {typeName,isORA} from './bio-parse.mjs?v=ec74853b0a8b68'
import {sourceInfo,sourceName} from './bio-data.mjs?v=ec74853b0a8b68'
import {count,shortnum,frac,prob,fmt,curveKey,shorten} from './bio-draw.mjs?v=ec74853b0a8b68'
import {metricTitle} from './bio-assess.mjs?v=ec74853b0a8b68'

const db={
 volcano:[['EnhancedVolcano','https://bioconductor.org/packages/release/bioc/html/EnhancedVolcano.html']],
 heat:[['ComplexHeatmap','https://jokergoo.github.io/ComplexHeatmap-reference/book/a-single-heatmap.html']],
 go:[['Gene Ontology','https://geneontology.org/docs/go-enrichment-analysis/'],['GO attribution','https://geneontology.org/docs/go-citation-policy/'],['HGNC','https://www.genenames.org/about/license/']],
 kegg:[['KEGG · Terms of use','https://www.kegg.jp/kegg/rest/'],['KEGG · Pathways','https://www.kegg.jp/kegg/pathway.html']],
 venn:[['ggVennDiagram','https://github.com/gaospecial/ggVennDiagram'],['UpSet','https://upset.app/about/']],
 roc:[['timeROC','https://search.r-project.org/CRAN/refmans/timeROC/html/timeROC.html'],['Cumulative / dynamic AUC','https://scikit-survival.readthedocs.io/en/stable/api/generated/sksurv.metrics.cumulative_dynamic_auc.html'],['pROC','https://github.com/xrobin/pROC']],
 violin:[['Seurat · VlnPlot','https://satijalab.org/seurat/reference/vlnplot']],
 chord:[['circlize','https://jokergoo.github.io/circlize_book/book/the-chorddiagram-function.html']]
}
export function citations(k,input){
 return [...(sourceInfo[input.source]?[sourceInfo[input.source]]:[]),...db[k],...(isORA(k)?[['clusterProfiler','https://bioconductor.org/packages/release/bioc/html/clusterProfiler.html'],['enrichplot','https://bioconductor.org/packages/release/bioc/html/enrichplot.html']]:[]),...(input.origin==='go'?[db.go[0]]:[])]
}
export function describePlot(state,L){
 const {model:r,input,v,kind:k}=state
 const short=x=>shorten(x,335,13.4)
 const name=v.title?.trim()||typeName(k,L)
 const pre=sourceName(input,L)
 const title=name+' · '+pre
 const isAir=input.source==='airway'
 const summary=[],ev=[],alerts=[]
 const note=(legend,reading,result,limit)=>{
   const foot=alerts.join(' ')
   const data=readNote(title,legend,reading,result,[limit,foot].filter(Boolean).join(' '),ev)
   return {title,name,pre,summary,note:data,alerts,refs:citations(k,input)}
 }
 if(r.dropped)alerts.push(L('因缺失或无效值排除 '+r.dropped+' 行。',r.dropped+' rows were excluded for missing or invalid data.'))
 if(k==='volcano'){
    const pass=r.up+r.down,n=r.rows.length
    const adj=r.adjust==='bh'?L('在有效行中进行 BH 校正','BH adjustment over valid rows'):L('沿用输入的校正 P','Adjusted P as supplied')
    const sample=isAir?L('4 对样本，处理相对对照，配对 edgeR 准似然模型。','Four pairs, treatment versus control, paired edgeR quasi-likelihood model. '):''
    const selected=r.rows.reduce((a,b)=>!b.dir?a:!a||b.q<a.q||b.q===a.q&&Math.abs(b.x)>Math.abs(a.x)?b:a,null)
    summary.push([L('有效特征','Tested'),count(n)],[L('上调','Higher'),count(r.up)],[L('下调','Lower'),count(r.down)],[L('通过比例','Passing'),frac(pass,n)])
    ev.push(['|log₂FC| ≥',r.lfc],[L('校正 P ≤','Adjusted P ≤'),r.alpha],...r.labels.slice(0,12).map(a=>[a.name,fmt(a.x,3),prob(a.q)]))
    if(r.zeros)alerts.push(L(r.zeros+' 个校正值为 0，绘图高度封顶为 '+r.top+'，实际精度未知。',r.zeros+' reported zeros are capped at '+r.top+' for display. Their true precision is unknown.'))
    if(r.missing.length)alerts.push(L('没有匹配到标注 ','Unmatched labels ')+r.missing.slice(0,5).map(short).join(', ')+'.')
    const head=selected?L('按校正 P 排序，首位为 '+short(selected.name)+'，log₂FC 为 '+fmt(selected.x)+'，校正 P 为 '+prob(selected.q)+'。','The highest-ranked hit is '+short(selected.name)+' with log₂FC '+fmt(selected.x)+' and adjusted P '+prob(selected.q)+'.'):L('没有特征同时达到两个阈值。','No features pass both thresholds.')
    const bin=n>5500?L('密集区将同类别的邻近点合并显示，计数使用完整有效行。','Nearby same-class marks are binned for display. Counts use all valid rows.'):''
    return note(sample+L('横轴为 log₂ 倍数变化，纵轴为 −log₁₀ 校正 P。','The axes show log₂ fold change and −log₁₀ adjusted P. ')+adj+'. '+bin,
      L('左右分别代表负向与正向变化。虚线标出 |log₂FC| ≥ '+r.lfc+' 与校正 P ≤ '+r.alpha+' 的边界。','Left and right represent negative and positive effects. Dashed lines mark |log₂FC| ≥ '+r.lfc+' and adjusted P ≤ '+r.alpha+'.'),
      L(n+' 个特征中，'+r.up+' 个上调，'+r.down+' 个下调。',r.up+' higher and '+r.down+' lower among '+n+' features. ')+head,
      L('方向取决于设定的对比。请核对设计矩阵、配对及批次处理，筛选结果不能证明因果关系。','Direction follows the specified contrast. Check design, pairing and batch handling. A screen cannot establish causality.'))
 }
 if(k==='heat'){
    const m=r.samples.length,n=r.genes.length,z=['given','row'].includes(r.scale)
    summary.push([L('显示特征','Features'),n+' / '+r.n],[L('显示样本','Samples'),m+' / '+r.m],[L('分组数','Groups'),r.groupNames.length||'—'],[L('色阶截断','Colour clipping'),r.clipped])
    const scale=({given:L('输入为行 Z 分数','Supplied row z scores'),row:L('按行用样本标准差计算 Z 分数','Row z scores with sample standard deviations'),log:'log₂(x + 1)',raw:L('原始数值','Original values')})[r.scale]
    const dist=r.distance==='euclidean'?L('欧氏距离','Euclidean distance'):L('1 − Pearson 相关','1 − Pearson correlation')
    const dim=({rows:L('行','rows'),columns:L('列','columns'),both:L('行列','rows and columns')})[r.cluster]
    const method=r.cluster==='none'?L('保留原顺序。','Order is unchanged.'):L('以'+dist+'对'+dim+'进行平均连接聚类。','Average linkage for '+dim+' using '+dist+'.')
    if(r.flat)alerts.push(L(r.flat+' 个特征为常数。',r.flat+' constant features.')+(r.scale==='row'?L('这些行的 Z 分数显示为 0。','Their displayed z scores are zero.'):''))
    if(r.r.flat+r.c.flat>0)alerts.push(L('常数向量的相关距离按 1 处理。','Correlation distance for constant vectors is set to 1.'))
    if(r.clipped)alerts.push(L(r.clipped+' 个值超过色阶端点。矩阵导出保留实际数值。',r.clipped+' values are outside the colour scale. Exported values are unchanged.'))
    let high=-Infinity,low=Infinity,hi='',lo=''
    r.values.forEach((a,i)=>a.forEach((x,j)=>{
     const tag=short(r.genes[i])+' · '+short(r.samples[j])
     if(x>high){high=x;hi=tag}if(x<low){low=x;lo=tag}
    }))
    ev.push([L('最大','Maximum'),hi,fmt(high,3)],[L('最小','Minimum'),lo,fmt(low,3)],[L('色阶范围','Colour range'),shortnum(r.lo),shortnum(r.hi)])
    return note(L(n+' 个特征 × '+m+' 个样本。',n+' features × '+m+' samples. ')+scale+'. '+method,
      (z?L('每个色块表示相对该行均值的偏离。只在同一行比较样本。','Each cell shows deviation from that row’s mean. Compare samples within a row.'):L('按图示色阶比较数值。','Use the colour key to compare values.'))+(r.groupNames.length?L('顶部色带对应输入分组。',' The top strip shows sample groups.'):''),
      high===low?L('当前矩阵所有数值相等。','All displayed values are equal.'):L('本图最大值为 '+fmt(high)+'（'+hi+'），最小值为 '+fmt(low)+'（'+lo+'）。','The displayed maximum is '+fmt(high)+' ('+hi+') and minimum is '+fmt(low)+' ('+lo+').'),
      (isAir?L('基因按同一批数据的差异结果选取。','Features were selected using the same differential analysis. '):'')+L('距离、标准化和筛选会改变图案，聚类树不能替代独立验证。','Distances, scaling and selection affect the pattern. Clustering does not provide independent validation.'))
 }
 if(isORA(k)){
    const q=r.info,a=r.show[0],fresh=r.source==='calculated'
    const adjustment=r.adjust==='bh'?L('对全部 '+r.rows.length+' 个条目做 BH 校正。','BH adjustment spans all '+r.rows.length+' terms.'):L('保留来源中的校正 P。','Imported adjusted P values are retained.')
    const pool=fresh?L('背景 '+q.N+' 个，候选 '+q.n+' 个。按背景内的集合大小 '+r.min+'–'+r.max+' 筛选后，进行超几何右尾检验。','Universe '+q.N+', query '+q.n+'. Right-tail hypergeometric tests after restricting set sizes to '+r.min+'–'+r.max+' within that universe. '):L('基于导入的汇总统计重绘。','Replot of imported summary statistics. ')
    const counts=a.den?a.count+'/'+a.den:String(a.count)
    const source=(r.version?r.version+' · ':'')+(r.scope?r.scope+' · ':'')
    const cols=L('校正 P ≤ ','Adjusted P ≤ ')+r.alpha
    summary.push([fresh?L('实际检验','Terms tested'):L('导入条目','Imported'),count(r.rows.length)],[cols,count(r.sig)],[L('显示条目','Displayed'),r.show.length],q?[L('注释命中','Mapped query'),q.matched+' / '+q.query]:[L('首项命中数','Top hit count'),a.count])
    ev.push(...r.show.slice(0,10).map(x=>[x.id,x.den?x.count+'/'+x.den:x.count,prob(x.q)]))
    if(q){
      ev.push([L('背景注释覆盖','Annotated universe'),q.annotated,q.measured],[L('候选与背景共有','In measured universe'),q.inside,q.query],[L('候选注释覆盖','Mapped candidates'),q.matched,q.query])
      if(q.outside)alerts.push(L(q.outside+' 个候选不在检测背景，已剔除。',q.outside+' candidates were outside the measured universe and omitted.'))
      if(q.duplicates)alerts.push(L('合并了 '+q.duplicates+' 个重复候选或别名。',q.duplicates+' duplicate candidates or aliases were merged.'))
      if(q.matched<q.inside)alerts.push(L('背景内 '+q.inside+' 个候选中，'+q.matched+' 个有该类注释。','Of '+q.inside+' candidates in the background, '+q.matched+' map to this collection. ')+(r.background==='measured'?L('其余候选仍计入分母。','Others remain in the denominator.'):L('其余候选未纳入分母。','Others are omitted from the denominator.')))
    }else if(r.adjust==='bh')alerts.push(L('BH 以导入表为校正范围。请确认包含完整检验族。','BH uses only imported rows. Verify that all tested terms were supplied.'))
    if(r.mismatch)alerts.push(L(r.mismatch+' 项的成员数与 Count 不同，弦图只使用实际提供的成员。',r.mismatch+' terms have discordant member counts. Chords use supplied members only.'))
    if(r.show.some(x=>!x.q))alerts.push(L('0* 表示来源为零或低于数值精度，色阶作有限截断。','0* indicates a reported zero or numeric underflow. Its colour is capped.'))
    const hit=r.show[0].q<=r.alpha
    const contrast=hit?L('按校正 P 排序的首项为 '+short(a.label)+'，命中 '+counts+'，校正 P 为 '+prob(a.q)+'。','The first term by adjusted P is '+short(a.label)+' with '+counts+' hits and adjusted P '+prob(a.q)+'.'):L('没有条目通过预设阈值。','No term passes the chosen threshold.')
    return note(source+pool+adjustment,
     L('横轴为'+metricTitle(r.metric,L)+'。颜色对应 −log₁₀ 校正 P。','The horizontal axis shows '+metricTitle(r.metric,L).toLowerCase()+'. Colour encodes −log₁₀ adjusted P. ')+(v.style==='bars'?L('条长随横轴数值变化。','Bar length encodes that value.'):L('圆面积对应命中基因数。','Dot area encodes gene count.')),
     L((fresh?'本次检验中':'导入表中')+'有 '+r.sig+' 项达到'+cols+'。',(fresh?'In this test, ':'Among imported rows, ')+r.sig+' terms meet '+cols+'. ')+contrast,
     L('富集反映成员重叠，不能判定通路激活或抑制。结果依赖物种、编号、检测背景与注释版本。','Overlap does not imply pathway activation or suppression. Species, identifiers, background and annotation release affect results.')+(fresh?'':L('未重新检验原始基因集。',' Original gene sets have not been retested.')))
 }
 if(k==='roc'){
    const mode=r.timeMode,a=r.lines[0],B=r.B
    summary.push([L('完整样本','Complete'),count(r.n)],[L('曲线数','Curves'),r.lines.length],[L('排除记录','Excluded'),r.dropped],[L('首条 AUC','First AUC'),fmt(a.auc,3)])
    ev.push(...r.lines.map(x=>[curveKey(x,r,L),fmt(x.auc,4),x.cases+' / '+x.controls,x.ci?x.ci.map(u=>fmt(u,3)).join('–'):'—']))
    if(B&&r.lines.some(s=>!s.ci))alerts.push(L('部分曲线样本或有效重抽不足，或重抽值相同，未报告相应区间。','Some intervals are unavailable due to small counts, too few valid resamples or invariant bootstrap estimates.'))
    if(r.lines.some(s=>s.ess<10||s.controls<10||s.G<.2))alerts.push(L('部分时点有效样本量较低或删失较重，结果可能不稳定。','Small effective counts or heavy censoring may make some estimates unstable.'))
    const assumption=mode?L('边际 IPCW 依赖独立删失及足够随访，未处理竞争风险。','Marginal IPCW requires independent censoring and adequate follow-up. Competing risks are not modelled. '):''
    const intro=input.source==='pbc'?L('PBC 随访中死亡为事件，移植或随访结束按删失处理。','Death is the PBC event. Transplant or study end is censored. '):input.source==='wdbc'?L('WDBC 的恶性分类为阳性，使用测量值直接排序。','WDBC malignancy is positive. Features rank observations directly. '):''
    const scores=r.scores.map(short).join(', ')
    const trend=r.lines.map(x=>short(curveKey(x,r,L))+' '+fmt(x.auc,3)).join(L('，',', '))
    return note(intro+(mode?L('累积病例与动态对照的时间依赖 ROC，采用边际逆删失概率加权。','Cumulative/dynamic ROC with marginal inverse-probability-of-censoring weighting. '):L('二分类经验 ROC，评分相同按半对计。','Binary empirical ROC with half credit for ties. '))+(B?L('95% 区间来自 '+B+' 次按行重抽的百分位法。','95% percentile intervals use '+B+' subject-level resamples.'):''),
     L('横轴为假阳性率，纵轴为灵敏度，斜虚线代表随机排序。评分为 '+scores+'。','False positive rate on x, sensitivity on y. The diagonal is chance ranking. Scores are '+scores+'.'),
     L('在相同的 '+r.n+' 个完整样本中，AUC 分别为 '+trend+'。','Among the same '+r.n+' complete subjects, AUCs were '+trend+'.'),
     assumption+L('每行应代表独立对象。AUC 只衡量区分能力，不能据此确认校准、临床获益或曲线间的显著差异。','Use one row per independent subject. AUC measures discrimination only. It cannot establish calibration, clinical utility or differences between curves.'))
 }
 if(k==='violin'){
    const first=r.panels[0],top=first.rows.reduce((a,b)=>!b?a:!a||b.median>a.median?b:a,null)
    const max=first.rows.flatMap((b,i)=>b?.median===top.median?[short(r.groups[i])]:[])
    const noKernel=r.panels.reduce((s,p)=>s+p.rows.filter(x=>x&&!x.data.length).length,0)
    summary.push([L('纳入行数','Observations'),count(r.n)],[L('分组','Groups'),r.groups.length],[L('特征','Features'),r.panels.length],[L('缺失值','Missing'),r.missing])
    ev.push(...first.rows.flatMap((b,i)=>b?[[short(r.groups[i]),b.n,fmt(b.median,3),'['+fmt(b.q1,3)+', '+fmt(b.q3,3)+']']]:[]))
    if(r.missing)alerts.push(L('各格分别排除缺失或无效值，逐格样本数见导出表。','Missing or invalid values are omitted within each cell. See per-cell counts in the export.'))
    if(noKernel)alerts.push(L(noKernel+' 格数值相同或不足 3 条，仅标记观测位置。',noKernel+' cells are constant or have fewer than three values. No density was fitted there.'))
    if(r.dots==='all')alerts.push(L('密集分布每格等秩抽取至多 150 个点显示。','Dense cells display at most 150 evenly ranked points.'))
    const demo=input.source==='pbmc'
    const lead=demo?L('10x PBMC 3k 单供者数据，经质控后按标记集初步分组，使用 log(1 + CP10K)。','QC-filtered 10x PBMC 3k cells from one donor. Groups are marker-based suggestions. Values use log(1 + CP10K). '):''
    return note(lead+L('每格为截至观测范围的高斯核密度，带宽系数 '+r.mult+'。','Gaussian kernel densities trimmed to the observed range use bandwidth multiplier '+r.mult+'. ')+(r.medians?L('白点与横线表示中位数和四分位区间。','White points and segments mark median and interquartile range.'):''),
     (r.equal?L('每列使用相同密度比例。','Densities share a scale within each feature. '):L('每格按峰值缩放，宽度不表示样本量。','Each distribution is scaled to its peak. Width does not encode sample size. '))+(r.scale==='common'?L('所有列共用横轴。','All columns share an x scale.'):L('各列横轴独立。','Each column has its own x scale.')),
     L('在 '+short(first.key)+' 中，最高的组内中位数为 '+fmt(top.median,3)+'，对应 '+max.join('、')+'。','For '+short(first.key)+', the highest within-group median is '+fmt(top.median,3)+' in '+max.join(', ')+'.'),
     (demo?L('细胞不能替代独立供者，标记物也参与分群命名。','Cells do not substitute for donors. Markers also informed the group names. '):'')+L('带宽和稀疏值会影响形状，图形不提供组间检验。','Bandwidth and sparsity affect shape. This figure does not test group differences.'))
 }
 if(k==='venn'){
    const first=r.bins.reduce((a,b)=>!a||a.count<b.count?b:a,null)
    const vmode=r.style==='venn'
    summary.push([L('集合数','Sets'),r.sets.length],[L('并集','Union'),count(r.count)],[L('全部共有','All shared'),count(r.shared)],[L('重复记录','Duplicates'),r.duplicates])
    ev.push(...r.sets.map((k,i)=>[short(k),r.sizes[i]]),[L('所有集合共有','Shared by all'),r.shared,frac(r.shared,r.count)])
    const demo=isAir?input.pairs?L('4 个供者各自的处理减对照 log₂(CPM + 0.5) ≥ 1 的特征集合。','Within each of four pairs, features with treated minus control log₂(CPM + 0.5) ≥ 1. '):L('同一批配对样本中，edgeR 与 limma-voom 分别按 BH 校正 P ≤ 0.05 且 |log₂FC| ≥ 1 筛选。','Paired edgeR and limma-voom screens on the same samples with BH-adjusted P ≤ 0.05 and |log₂FC| ≥ 1. '):''
    if(r.omitted)alerts.push(L('忽略了 '+r.omitted+' 条空记录。',r.omitted+' blank rows omitted.'))
    return note(demo+L('各集合内先去重。','Members are deduplicated within sets. ')+(r.upper?L('编号转大写后比较。','Identifiers were uppercased before matching.'):L('编号区分大小写。','Matching is case-sensitive.')),
      (vmode?L('区域仅计入确切属于该组合的成员，面积仅示意。','Regions show exact set combinations. Areas are schematic. '):L('每列实心点标出确切组合，柱高编码独占交集大小，仅展示排名靠前的非空组合。','Filled dots mark exact combinations. Bars show the largest non-empty exclusive intersections. '))+(r.percent?L('百分比以并集为分母。','Percentages use the union as denominator.'):''),
      L('共 '+r.count+' 个不同成员，其中 '+r.shared+' 个为全部集合共有，占 '+frac(r.shared,r.count)+'。','Of '+r.count+' distinct members, '+r.shared+' are shared by all sets ('+frac(r.shared,r.count)+').'),
      (isAir&&input.pairs?L('单个供者差值没有重复样本检验。','A single pair cannot support a within-donor test. '):'')+L('重合依赖编号和筛选阈值。未作重合显著性检验，也未验证方向一致性。','Overlap depends on identifiers and thresholds. Neither enrichment significance nor direction agreement was tested.'))
 }
 if(k==='chord'){
    const [label,n]=r.right[0],largest=r.right.reduce((a,b)=>b[1]>a[1]?b:a)
    summary.push([L('左侧节点','Sources'),r.left.length],[L('右侧节点','Targets'),r.right.length],[L('显示连接','Links'),r.shown.length+' / '+r.all.length],[L('权重覆盖','Coverage'),frac(r.weight,r.full)])
    ev.push(...r.right.map(([k,n])=>[short(k),shortnum(n),frac(n,r.weight)]))
    if(r.focus)alerts.push(L('已突出显示 ','Highlighted term ')+short(r.focus)+'.')
    const source=input.origin?L('由 '+input.origin.toUpperCase()+' 图中可见的实际成员关系生成，每条成员关系权重为 1。','Each membership shown in the source '+input.origin.toUpperCase()+' terms contributes unit weight. '):''
    return note(source+L('合并重复边并累加权重。按右侧总权重筛选后，再选择左侧节点。','Repeated links are summed. Right groups are ranked first, then left nodes within these groups.'),
      L('扇区弧长与带宽按图内权重分配。当前显示 '+r.shown.length+' 条，覆盖完整权重的 '+frac(r.weight,r.full)+'。','Arc lengths and ribbons use visible weights. '+r.shown.length+' links cover '+frac(r.weight,r.full)+' of the input weight.'),
      L('显示范围内，右侧总权重最高的是 '+short(largest[0])+'，占 '+frac(largest[1],r.weight)+'。','Within the displayed subset, '+short(largest[0])+' has the greatest right-side weight ('+frac(largest[1],r.weight)+').'),
      L('连带表示输入关系，无法推断方向、物理结合或因果效应。改变阈值与显示数量会改变占比。','Links encode the supplied associations. They do not establish direction, physical binding or causality. Limits and filtering affect displayed shares.'))
 }
 throw Error('No reading')
}
