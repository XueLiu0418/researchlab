import {t,n,parseCSV,csv,sha,zip,palette,english,utf8} from './labkit.mjs?v=70f782790b3a66'
import {figure} from './rna-figures.mjs?v=70f782790b3a66'
import {program} from './rna-analysis.mjs?v=70f782790b3a66'
const decoder=new TextDecoder()
const decode=b=>b instanceof Uint8Array?decoder.decode(b):String(b)
const numeric=v=>v!==''&&Number.isFinite(Number(v))?Number(v):null
export function tableData(a,k){
 if(a[k])return a[k]
 const rows=parseCSV(decode(a.output[k+'.csv']),{delimiter:',',transform:numeric})
 a[k]=rows;return rows
}
export const method=o=>({edgeR:'edgeR QL',voom:'limma–voom',trend:'limma–trend',deseq2:'DESeq2'})[o.method]
export function parseJob(a){
 for(const key of ['all_results','pca','variance','pathways','enrichment','pathway_audit','sample_qc','correlation','heat','mean_variance','concordance'])tableData(a,key)
 if(a.all_results.length!==a.pathway_audit[0].n_tested||a.sample_qc.length!==a.d.a.length||new Set(a.all_results.map(q=>q.id)).size!==a.all_results.length||a.all_results.some(q=>!a.d.genes[q.id-1]))throw Error('Result identifiers do not match the design.')
 a.session=decode(a.output['session.txt'])
 a.versions=Object.fromEntries(['edgeR','limma','statmod'].map(x=>[x,a.session.match(new RegExp(x+'_([0-9.]+)'))?.[1]||null]))
 a.up=a.all_results.filter(z=>z.direction===1).length
 a.down=a.all_results.filter(z=>z.direction===-1).length
 const top=a.all_results.find(z=>z.FDR!==null)
 if(!top)throw Error(t('没有可估计的基因。','No estimable genes.'))
 a.focus=top.id
 return a
}
export function qcFlags(a){
 const warnings=[]
 const lib=a.sample_qc.map(r=>r.raw_library),m=a.o.mode==='counts'
 if(m&&Math.max(...lib)>3*Math.min(...lib))warnings.push(t('最大与最小文库总计数相差超过 3 倍。','Library sizes differ by more than threefold.'))
 for(const q of a.sample_qc){
    const id=a.d.a[q.sample-1].id
    const flag=s=>warnings.push(id+' · '+s)
    if(m&&q.top10_fraction>.5)flag(t('前 10 个基因占总计数的一半以上。','The top 10 features account for over 50% of the library.'))
    if(m&&(q.TMM<.5||q.TMM>2))flag(t('TMM 因子偏离 1 较大。','Large deviation of the TMM factor from 1.'))
    if(q.median_cor<.8)flag(t('与其他样本的相关系数中位数低于 0.8。','Median correlation with other samples is below 0.8.'))
 }
 if(a.o.annotation!=='off'&&!a.pathways.length)warnings.push(t('未找到符合条件的基因集。请检查物种、标识符和集合大小。','No eligible sets. Check species, identifier type and size limits.'))
 if(a.all_results.some(q=>q.FDR===null))warnings.push(t('部分基因无有效 P 值或 FDR，请查阅原始表和运行日志。','Some features lack a valid P value or FDR. Review the run log.'))
 return warnings
}
function versionInfo(a){
 return Object.entries(a.versions).filter(([k,v])=>v).map(([k,v])=>k+' '+v).join(' · ')
}
export function methods(a){
 const {d,o,sets}=a,m=o.mode==='counts',ns=d.a.length
 const key=q=>d.mapping[q],details=[+o.pair>=0?t('配对固定效应','paired fixed effects'):'',+o.batch>=0?t('分类批次','categorical batch'):'',+o.cov>=0?t('标准化连续协变量','standardised continuous covariate'):''].filter(Boolean)
 const stats=a.pathway_audit[0],comp=a.concordance[0]
 const hypothesis=o.nullModel==='interval'?t('以 |log₂FC| ≤ '+o.fold+' 为区间原假设，采用 '+(o.method==='edgeR'?'glmTreat':'treat')+' 检验。','The interval null |log₂FC| ≤ '+o.fold+' was tested using '+(o.method==='edgeR'?'glmTreat':'treat')+'.'):t('针对 log₂FC = 0 进行双侧检验，倍数阈值仅用于检验后的结果筛选。','Two-sided tests targeted log₂FC = 0. The fold-change cutoff was applied after testing.')
 return [
 t('本次比较纳入 '+ns+' 个样本，'+o.test+' 组 '+d.n1+' 个，'+o.ref+' 组 '+d.n0+' 个。正效应对应 '+o.test+' 相对 '+o.ref+' 表达升高。','The contrast included '+ns+' samples ('+o.test+', n = '+d.n1+' versus '+o.ref+', n = '+d.n0+'). Positive effects denote higher expression in '+o.test+'.'),
 t('设计矩阵含截距、分组'+(details.length?'及'+details.join('、'):'')+'，秩为 '+d.rank+'，残差自由度为 '+d.df+'。','The design included an intercept, condition'+(details.length?' and '+details.join(', '):'')+' (rank '+d.rank+', residual df '+d.df+').'),
 m?t('原始计数用 edgeR filterByExpr 按完整设计过滤，min.count = '+o.filter+'，min.total.count = '+o.total+'，随后重估文库大小并作 TMM 标准化。','Counts were filtered by edgeR filterByExpr using the full design (min.count = '+o.filter+', min.total.count = '+o.total+'). Library sizes were recomputed and normalised by TMM.'):t('使用已标准化的 log₂ 表达矩阵，去除无变异特征。输入所用的标准化方法须另行说明。','The supplied normalised log₂ expression matrix was filtered for variable features. Report the upstream normalisation separately.'),
 t('以 '+method(o)+' 作为主分析，'+(o.robust?'使用稳健经验贝叶斯估计。':'使用常规经验贝叶斯估计。')+'共保留 '+a.all_results.length+' / '+d.genes.length+' 个特征。',method(o)+' was the primary model, with '+(o.robust?'robust':'standard')+' empirical Bayes moderation. '+a.all_results.length+' of '+d.genes.length+' features were retained.'),
 hypothesis,
 t('以基因为单位进行 Benjamini–Hochberg 校正。在 FDR ≤ '+o.alpha+' 且 |log₂FC| ≥ '+o.fold+' 时，筛得上调 '+a.up+' 个、下调 '+a.down+' 个。','P values were adjusted across genes using Benjamini–Hochberg. At FDR ≤ '+o.alpha+' and |log₂FC| ≥ '+o.fold+', '+a.up+' features were higher and '+a.down+' lower.'),
 t('使用 '+a.variance[0].features+' 个变异最大的特征计算中心化、不缩放的 PCA。样本相关使用全部保留特征与 '+o.correlation+' 相关系数。质控提示未触发自动剔除。','Centred, unscaled PCA used the '+a.variance[0].features+' most variable features. Sample '+o.correlation+' correlations used all retained features. No sample was excluded on the basis of a QC flag.'),
 m&&o.both?t('敏感性分析在相同样本和过滤集上比较 edgeR 与 limma–voom。效应 Spearman ρ = '+n(comp.Spearman,4)+'，达到两套筛选标准且同向 '+comp.same_direction+' 个。两种方法共享原始数据，只能检验方法敏感性。','A sensitivity analysis on the same samples and filtered genes compared edgeR with limma–voom (Spearman ρ = '+n(comp.Spearman,4)+' for effects, '+comp.same_direction+' concordant selected features). This is a method check on shared data.'):'',
 o.annotation!=='off'?t('基因集源为 '+(o.annotation==='reactome'?'Reactome v99 人类直接注释':'自定义 GMT')+'，匹配后大小 '+o.minSet+'–'+o.maxSet+'。CAMERA 用'+(m?' voom 精度权重和':'')+'相同设计做竞争性检验，集合内相关系数设为 0.01，共检验 '+stats.n_sets+' 个集合。','The set source was '+(o.annotation==='reactome'?'Reactome v99 direct human annotations':'user-provided GMT')+' (matched size '+o.minSet+'–'+o.maxSet+'). Competitive CAMERA used '+(m?'voom precision weights and ':'')+'the same design with inter-gene correlation 0.01 for '+stats.n_sets+' sets.'):'',
 o.annotation!=='off'?t('超几何过度富集分析以上下调分开，背景为 '+stats.universe+' 个有集合注释且获得有限 P 值的基因。两个方向合并为一个 BH 校正族，保留零命中集合。CAMERA 单独校正。','Directional hypergeometric over-representation used '+stats.universe+' annotated and tested features as the universe. Both directions, including zero-hit sets, formed one BH family. CAMERA was adjusted separately.'):'',
 t('软件版本见 session.txt。','See session.txt for software details.')+' '+versionInfo(a)
 ].filter(Boolean)
}
export function geneValues(a,id){
 if(!a.eMap){
    a.eMap=new Map()
    for(const r of decode(a.output['expression.csv']).trim().split(/\r?\n/).slice(1)){
      const k=r.indexOf(',');a.eMap.set(Number(r.slice(0,k)),r.slice(k+1))
    }
 }
 return a.eMap.get(id)?.split(',').map(Number)||[]
}
export const geneTable=(a,r=a.all_results)=>csv([['gene',...Object.keys(a.all_results[0])],...r.map(z=>[a.d.genes[z.id-1],...Object.values(z)])])
export const setTable=(a,k)=>csv([['pathway_id','description',...Object.keys(a[k][0]||{})],...a[k].map(q=>{const z=a.sets.sets[q.set-1];return [z.id,z.name,...Object.values(q)]})])
export async function report(a,notes={},withImages=true){
 const {d,o,sets}=a
 const bytes={}
 for(const [k,v] of Object.entries({...a.input,'analysis.R':a.script,...a.output}))bytes['replay/'+k]=v
 if(o.mode==='counts')bytes['replay/optional_DESeq2.R']='# Use a new working copy. This supplementary check overwrites tables in that copy.\n'+program(o,true)
 bytes['replay/README.txt']=t('请在解压后的 replay 目录打开终端，按 session.txt 中记录的版本准备 R、limma、statmod 与计数分析所需的 edgeR。执行 Rscript --vanilla analysis.R。复算会覆盖同名表格，建议先复制整个文件夹。可选的 optional_DESeq2.R 另需 Bioconductor DESeq2。本次在线分析未使用该包。','In a new copy of this replay folder, install R, limma, statmod and (for counts) edgeR as documented in session.txt. Run Rscript --vanilla analysis.R. Matching table names will be overwritten. If present, optional_DESeq2.R requires Bioconductor DESeq2 for a separate desktop check. It is not part of the web fit.')
 bytes['genes/differential.csv']=geneTable(a)
 bytes['genes/selected.csv']=geneTable(a,a.all_results.filter(r=>r.direction))
 bytes['design/sample_key.csv']=csv([['key',...a.meta.headers],...d.a.map(r=>[r.key,...r.m])])
 bytes['design/feature_key.csv']=csv([['id','gene'],...d.genes.map((q,i)=>[i+1,q])])
 bytes['design/feature_key.json']=JSON.stringify(d.genes)
 bytes['design/terms.csv']=csv([['term','meaning'],...d.terms.map((q,i)=>[q,d.mapping[i]])])
 bytes['qc/samples.csv']=csv([['key','name',...Object.keys(a.sample_qc[0])],...a.sample_qc.map((q,i)=>[d.a[i].key,d.a[i].id,...Object.values(q)])])
 if(o.annotation!=='off'){
    bytes['sets/CAMERA.csv']=setTable(a,'pathways')
    bytes['sets/ORA.csv']=setTable(a,'enrichment')
    bytes['sets/collection.csv']=csv([['set','id','name','source_size','input_matches'],...sets.sets.map(q=>Object.values(q))])
 }
 if(withImages)for(const k of ['qc','overview','volcano','ma','heat','pca','matrix',...(a.pathways.length?['path']:[])]){
    bytes['figures/'+k+'.svg']=figure(a,k)
 }
 const info={created:a.timestamp,source:a.source,sourceSHA256:a.hashes,parameters:o,software:a.versions,design:{terms:d.terms,mapping:d.mapping,baselines:d.baselines,covariate:d.covScale,selected:d.a.map(q=>q.id),excluded:d.discard,rank:d.rank,residual_df:d.df},palette:palette(),reporting:notes,language:english()?'en':'zh',counts:{raw:d.genes.length,retained:a.all_results.length,up:a.up,down:a.down},warnings:[...d.notes,...qcFlags(a)]}
 bytes['manifest.json']=JSON.stringify(info,null,2)
 bytes['run.log']=a.log
 bytes['methods.txt']=methods(a).join('\n\n')
 bytes['README.txt']=[t('转录组分析记录','RNA-seq analysis record'),a.source,t('结果表内方向 1 表示上调，−1 表示下调，0 表示未满足筛选条件。主结果只代表指定的比较。','Direction 1 indicates higher expression, −1 lower expression and 0 outside the selection rule for this contrast.'),t('replay 内包含完整的数字矩阵、设计、集合映射及可运行脚本。retained.csv 为每个特征的保留决定。expression.csv 为 PCA 和热图输入。原始编号见 design。','The replay folder contains numeric inputs, design, set mappings and executable analysis. retained.csv records filter decisions. expression.csv supplies PCA and heatmaps. Original labels are in design.'),t('limma 的区间为基于后验标准误的逐基因 95% 区间，未调整多重比较。edgeR QL 未构造近似区间。','limma intervals are pointwise 95% intervals using posterior standard errors, without simultaneous coverage. No approximate interval is assigned to edgeR QL.'),t('热图按 FDR 选取前列基因，样本按输入顺序排列，行 Z 分数颜色截断于 ±2。图中 R 为对照，T 为比较。表达和相关分析未经额外批次消除。','Heatmaps display top-ranked genes in input sample order. Colour is clipped at row z scores of ±2. R is reference and T is test. No batch-correction step was applied to the expression plots.'),t('请使用原始测序流程独立核实读段质量、比对、物种及基因组注释等信息。本包含样本及基因标识，请安全存放。','Verify read quality, alignment, species and genome build independently. This archive includes labels and identifiers. Store it securely.'),...info.warnings,...Object.entries(notes).filter(q=>q[1]).map(q=>q.join(' — ')),...references(a)].join('\n\n')
 const digests=await Promise.all(Object.entries(bytes).map(async([name,data])=>await sha(data)+'  '+name))
 bytes['SHA256SUMS']=digests.sort().join('\n')+'\n'
 return zip(bytes)
}
export function references(a){
 return [
 'edgeR v4 · https://doi.org/10.1093/nar/gkaf018',
 'limma · https://doi.org/10.1093/nar/gkv007',
 'voom · https://doi.org/10.1186/gb-2014-15-2-r29',
 'CAMERA · https://doi.org/10.1093/nar/gks461',
 'Expression data submission · https://www.ncbi.nlm.nih.gov/geo/info/seq.html',
 ...(a?.demo?['GSE52778 · https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE52778','Himes et al. · https://doi.org/10.1371/journal.pone.0099625','airway 1.30.0 (LGPL) · https://bioconductor.org/packages/3.22/data/experiment/html/airway.html']:[]),
 ...(a?.o?.annotation==='reactome'?['Reactome v99 (CC0) · https://reactome.org/download-data']:[])
 ]
}
