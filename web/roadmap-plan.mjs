// Local study planner. Stages are proposals unless a matching source locator or manual edit is present.
import {structuredExcerpt,doiOf} from './manuscript-reader.mjs?v=2828c03623818f'
export const formats={
 flow:['分支与汇合','Fork and join'],spine:['阶段主轴','Stage spine'],matrix:['目标与方法','Study matrix'],lanes:['并行研究线','Parallel workstreams'],levels:['分层递进','Layered workflow'],timeline:['横向时间轴','Timeline'],
 journal:['结构式摘要','Structured abstract'],horizontal:['横向摘要','Wide abstract'],focus:['主图与结论','Figure-led abstract']
}
export const abstractLayouts=['journal','horizontal','focus']
export const mapLayouts=Object.keys(formats).filter(k=>!abstractLayouts.includes(k))
export const themes={
 ink:['靛蓝与陶红','Indigo & clay','#203d70','#b75132','#eaf0fa','#fff2e8','#58749a'],
 blue:['钴蓝','Cobalt','#163e77','#4956ba','#eaf1fb','#efefff','#5879b0'],
 violet:['蓝紫与赭石','Violet & ochre','#483c77','#95601f','#f0eef8','#fbf1df','#7066a6'],
 mono:['石墨灰','Graphite','#253247','#596674','#edf1f6','#f5f6f8','#657485'],
 custom:['自定义','Custom','#203d70','#b75132','#eaf0fa','#fff2e8','#58749a']
}
export const studies={
 prediction:['临床预测','Clinical prediction',/预测模型|预后预测|预测.{0,14}(?:风险|死亡|预后|结局)|模型适配|风险(?:分层|预测|模型)|prediction model|predict(?:or|ive|ion|ing)?\b|prognos(?:tic|is)|calibration|risk score|auroc/i,'flow'],
 causal:['因果推断','Causal inference',/因果|目标试验|目标实验|边际结构|中介(?:效应|分析)|工具变量|倾向(?:性)?评分|causal|target trial|mediation|propensity/i,'matrix'],
 trial:['随机对照试验','Randomised trial',/随机(?:分组|对照|临床|试验|双盲)|干预组|randomi[sz]ed|clinical trial|\brct\b/i,'flow'],
 longitudinal:['纵向随访','Longitudinal',/轨迹|潜类别|交叉滞后|纵向|重复测量|trajectory|longitudinal|repeated measures|clpm|gbtm/i,'spine'],
 cohort:['队列与关联','Cohort study',/队列|病例对照|多中心|多国|随访|暴露|观察性|回顾性|前瞻性|医院|临床|cohort|hospital|follow.?up|association|observational|clinical/i,'spine'],
 review:['系统综述与 Meta','Systematic review',/荟萃|系统(?:性)?综述|(?:\bmeta)(?:[- ]?analysis|分析)|文献筛选|循证综述|systematic review|PRISMA/i,'flow'],
 burden:['人群疾病负担','Population burden',/疾病负担|全球负担|年龄标化|疾病负荷|健康不平等|伤残调整|GBD|BAPC|EAPC|DALYs?|stroke.?QCI|age.standardised|burden of disease/i,'matrix'],
 imaging:['影像与病理','Imaging & pathology',/影像|放射组学|病理|超声|图像分割|三维重建|心血管数字孪生|血流动力学|radiomi|segmentation|imaging|histopath|tomography|\b(?:MRI|CT|WSI|CFD)\b/i,'flow'],
 omics:['转录组与多组学','Transcriptomics & omics',/转录组|差异表达|基因表达|蛋白质组|多组学|通路富集|RNA[\s-]?seq|transcriptom|expression|GSE\d+|\bGEO\b|proteom|multi-?omics/i,'levels'],
 spatial:['单细胞与空间组学','Single-cell & spatial',/单细胞|空转分析|空间(?:组学|转录)|single[- ]cell|spatial (?:omics|transcript)|scRNA/i,'lanes'],
 general:['通用科研课题','Research project',/./,'timeline']
}
export const tools={
 harmonize:['队列调和与插补','Harmonisation & imputation'],baseline:['基线特征表','Table 1'],adjust:['分层调整模型','Sequential adjustment'],benchmark:['临床建模','Prediction benchmark'],clinic:['临床研究','Clinical studies'],calculators:['网页计算器','Web calculators'],fabric:['数据编织','Data fabric'],review:['文献筛选与证据','Review evidence'],meta:['Meta 分析','Meta-analysis'],causal:['因果推断','Causal inference'],trial:['目标试验模拟','Target trial'],forest:['因果森林','Causal forest'],mediation:['中介分析','Mediation'],clpm:['交叉滞后','Cross-lagged panels'],trajectory:['群组轨迹','Trajectories'],kmeans:['K-Means','K-means'],gbdpub:['疾病负担研究','Burden methods'],gbd:['GBD 数据','GBD data'],segscale:['分割评价','Segmentation checks'],radiomics:['影像组学','Radiomics'],pathomics:['病理组学','Pathomics'],reconstruct:['三维重建','Reconstruction'],geo:['GEO 数据','GEO data'],rnaseq:['转录组分析','RNA-seq'],multiomics:['多组学','Multi-omics'],spatial:['单细胞与空间组学','Single-cell & spatial'],biofig:['生信绘图','Omics figures'],figstudio:['科研组图','Figure studio'],reading:['图注与解读','Figure legends'],poster:['学术海报','Poster'],standards:['报告规范','Reporting guides'],models:['模型库','Model library'],registry:['模型登记','Model registry'],paperagent:['论文分析','Paper analysis'],calculatorsLab:['计算器','Calculator'],longitudinal:['随访模型','Follow-up models'],cfd:['血流模拟','Flow simulation']
}
// Stage title, verification target, up to four tasks per stage. An optional @key opens a real ResearchLab tool.
const catalogue={
 scope:'研究问题|Question / 明确适用人群和时间范围|Define population and time frame / 研究对象与来源|Population and sources@fabric / 研究目标与主要终点|Aims and primary outcome@standards',
 cohort:'队列定义|Cohort / 固定研究起点与纳排规则|Freeze the index and eligibility / 筛选纳入对象|Apply eligibility criteria@fabric / 对齐随访时间窗|Align follow-up windows@harmonize',
 governance:'数据治理|Data quality / 核对单位、编码与缺失原因|Check units, codes and missingness / 跨中心变量映射|Map variables across sites@harmonize / 识别重复与异常|Check duplicates and outliers@fabric / 区分缺失与未采集|Identify uncollected fields@harmonize',
 describe:'基线描述|Description / 报告分母和各组缺失情况|Report denominators and missingness / 分组基线特征|Baseline by group@baseline / 比较标准化差异|Compare absolute SMDs@baseline',
 association:'关联估计|Associations / 按方案确定主模型|Prespecify a primary model / 估计未调整关联|Unadjusted estimates@adjust / 逐层纳入混杂因素|Sequential adjustment@adjust / 比较同一分析样本|Keep a common sample@adjust',
 split:'数据划分|Data split / 训练集内拟合全部预处理|Fit preprocessing within training / 固定预测时点与可用特征|Lock prediction time and features@clinic / 按患者、中心或时间划分|Split by patient, site or time@benchmark',
 fit:'模型开发|Development / 固定评价指标与调参范围|Prespecify metrics and search space / 建立基准模型|Fit a reference model@benchmark / 交叉验证候选模型|Cross-validate candidates@benchmark / 比较本地校准策略|Compare recalibration@models',
 evaluate:'独立评价|Evaluation / 独立测试集仅用于最终评价|Reserve independent data for final evaluation / 区分度与置信区间|Discrimination and uncertainty@benchmark / 校准与 Brier 评分|Calibration and Brier score@benchmark / 决策曲线与亚组表现|Net benefit and subgroups@benchmark',
 package:'模型交付|Model release / 说明适用人群和失效条件|Document applicability and limitations / 整理变量字典与参数|Record predictors and parameters@models / 核对网页计算器结果|Verify exported calculator@calculators',
 estimand:'目标效应|Estimand / 核对可交换性与正值性假设|Assess exchangeability and positivity / 资格标准与时间零点|Eligibility and time zero@trial / 比较策略与随访规则|Strategies and follow-up@trial / 明确因果估计量|Define the causal contrast@causal',
 causal:'因果分析|Causal analysis / 单独列出未测量混杂的影响|Discuss unmeasured confounding / 选择暴露前混杂因素|Select pre-exposure confounders@causal / 检查重叠与平衡|Check overlap and balance@causal / 估计效应与不确定性|Estimate effects and uncertainty@causal',
 trial:'随机分配|Allocation / 记录分配隐藏与盲法|Record concealment and masking / 干预组|Intervention / 对照组|Control',
 follow:'随访与结局|Follow-up / 核对脱落人数与原因|Review attrition and reasons / 各组随访完成情况|Follow-up by group / 核对结局测量|Assess outcome measures / 汇总不良事件|Summarise adverse events',
 compare:'组间比较|Group contrast / 明确分析集与缺失假设|Define populations and missingness / 主要终点与区间估计|Primary effect and interval / 次要终点与敏感性分析|Secondary and sensitivity analyses',
 waves:'多波次对齐|Repeated visits / 核对量表版本与可比性|Check measurement consistency / 对齐个体与访视顺序|Align participants and visits@fabric / 区分失访与间歇缺失|Separate drop-out from missing visits@harmonize',
 paths:'纵向模型|Longitudinal models / 核对时间间隔与模型假设|Check intervals and assumptions / 展示个体变化|Plot individual trajectories@trajectory / 拟合预设纵向模型|Fit the planned longitudinal model@clinic / 比较稳定性与拟合优度|Compare stability and fit@trajectory',
 criteria:'综述方案|Review protocol / 预先确定纳入规则|Prespecify eligibility / 明确 PICO 问题|Define PICO@review / 登记检索与合并方案|Record search and synthesis plan@review',
 screening:'文献筛选|Selection / 记录各步人数与排除依据|Account for every exclusion / 跨库检索与去重|Search and deduplicate@review / 题录与全文双人筛查|Dual screening and full texts@review',
 extract:'证据提取|Extraction / 回到原文定位每个数值|Trace each value to the source / 核对研究与报告对应关系|Link reports to studies@review / 提取效应量与方差|Extract effects and variances@review / 评价偏倚风险|Assess risk of bias@review',
 synthesis:'证据综合|Synthesis / 确认可合并性与证据确定性|Assess combinability and certainty / 估计合并效应与区间|Pool effects and intervals@meta / 异质性与敏感性分析|Explore heterogeneity@meta',
 burden:'指标范围|Burden definition / 固定发布版本、地区与年份|Lock release, locations and years / 统一病因与测量口径|Align causes and measures@gbd / 核对年龄分层和分母|Check age bands and denominators@gbdpub',
 trends:'负担变化|Burden trends / 区分估计区间与变化趋势|Distinguish intervals from trends / 比较年龄标化率|Compare age-standardised rates@gbdpub / 估计时间趋势|Estimate time trends@gbdpub / 绘制地区分布|Map geographical variation@gbdpub',
 inequity:'差异评估|Disparities / 核验生态层面解释边界|Limit ecological interpretation / 社会发展分层|Stratify by development@gbdpub / 衡量绝对与相对不平等|Absolute and relative inequality@gbdpub',
 imaging:'影像质控|Image review / 按患者分组，避免切片泄漏|Split by person, not by slice / 核对采集协议与尺度|Check acquisition and scale@radiomics / 对齐影像和临床记录|Link images to clinical data@fabric',
 roi:'区域标注|Region definition / 记录盲法与参考标准|Record masking and references / 复核参考轮廓|Review reference regions@segscale / 评估区域与边界一致性|Evaluate region and boundary agreement@segscale',
 features:'特征分析|Features / 仅在训练集拟合筛选规则|Fit selection on training data / 记录重采样与灰度设置|Record resampling and intensity settings@radiomics / 提取定量特征|Extract quantitative features@radiomics / 检查重复性|Assess repeatability@radiomics',
 omics:'表达数据|Expression data / 记录平台与数据版本|Record platform and release / 整理表达矩阵|Organise expression matrix@rnaseq / 核对样本分组与配对|Verify groups and sample pairs@fabric',
 omicsQC:'样本质控|Sample QC / 明确独立生物学重复|Identify independent replicates / 检查测序深度与异常样本|Check depth and sample outliers@rnaseq / 核对归一化与批次因素|Review normalisation and batch@rnaseq',
 diff:'组间比较|Contrasts / 明确对比方向与多重检验|Record contrast and multiplicity / 估计差异表达|Estimate differential expression@rnaseq / 报告效应量与 FDR|Report effect sizes and FDR@biofig',
 enrich:'功能解释|Interpretation / 记录背景集和注释版本|Record background and release / 通路富集与排序|Rank enriched pathways@rnaseq / 独立数据核验|Check an independent dataset@geo',
 spatial:'输入与质控|Inputs and QC / 核对供者、批次与组织区域|Check donors, batches and regions / 检查细胞表达矩阵|Review cell expression matrix@spatial / 核对空间坐标|Check spatial coordinates@spatial',
 atlas:'组织图谱|Tissue atlas / 记录标签依据与不确定性|Document annotation evidence / 复核细胞群注释|Review cell labels@spatial / 检查组织区域与邻域|Check regions and neighbourhoods@spatial',
 spatialTest:'分组比较|Group comparison / 以供者为独立重复|Use donors as independent units / 供者层面汇总|Aggregate by donor@spatial / 评估区域差异|Assess regional differences@spatial',
 robustness:'稳健性|Robustness / 保留失败与不确定结果|Report failures and uncertainty / 比较替代定义|Compare alternative definitions / 评估缺失与偏倚影响|Assess missingness and bias@harmonize',
 report:'结果报告|Reporting / 核对每项结果的来源|Trace every finding to its source / 整理图表与参数|Compile figures and parameters@figstudio / 记录局限与复核意见|Document limitations and reviews@standards',
 design:'研究设计|Study design / 固定评价指标和成功标准|Define measures and decision criteria / 梳理文献与研究假设|Review evidence and hypothesis@review / 确定比较方案|Define comparisons@standards',
 prepare:'资料准备|Preparation / 核对来源、版本与许可|Check source, version and licence / 建立数据字典|Build a data dictionary@fabric / 记录质量检查|Record quality checks@fabric',
 analysis:'分析与核验|Analysis / 记录方法、参数和异常|Record methods, settings and exceptions / 按方案完成分析|Run the planned analysis / 独立复核主要结果|Cross-check key results@standards'
}
const paths={
 prediction:'cohort split fit evaluate package',cohort:'cohort governance describe association robustness report',trial:'scope trial follow compare report',causal:'estimand governance causal robustness report',longitudinal:'cohort waves describe paths robustness report',review:'criteria screening extract synthesis report',burden:'burden trends inequity robustness report',imaging:'imaging roi features evaluate report',omics:'omics omicsQC diff enrich report',spatial:'spatial atlas spatialTest report',general:'scope design prepare analysis report'
}


const features=[
 ['MICE 多重插补','MICE imputation','harmonize',/\bMICE\b|多重插补|链式插补/i,'governance','prepare'],
 ['随机森林插补','Forest imputation','harmonize',/随机森林.{0,5}插补|miceforest|missforest|forest imputation/i,'governance','prepare'],
 ['多中心数据调和','Multicentre harmonisation','harmonize',/多中心|跨国|跨院|multicen|cross.?site|多国队列|数据调和/i,'cohort','prepare','split'],
 ['基线特征表','Table 1','baseline',/基线(?:资料|表|特征)|baseline characteristics|table 1\b/i,'describe','prepare'],
 ['分层调整模型','Sequential adjustment','adjust',/逐步调整|分层调整|充分调整|多模型调整|sequential adjustment/i,'association'],
 ['生存分析','Survival analysis','clinic',/生存分析|Kaplan.?Meier|\bCox\b|survival analysis/i,'association','paths','analysis','fit'],
 ['Logistic 回归','Logistic regression','benchmark',/logistic|逻辑回归/i,'association','fit','analysis'],
 ['混合专家模型','Mixture of experts','moe',/混合专家|\bmoe\b/i,'fit','analysis'],
 ['堆叠集成模型','Stacking','stack',/stacking|堆叠(?:模型|集成)?/i,'fit','analysis'],
 ['SHAP 解释','SHAP explanations','calculators',/SHAP\b|shapley/i,'evaluate','package','analysis'],
 ['列线图与计算器','Nomogram and calculator','calculators',/列线图|网页计算器|nomogram|web calculator/i,'package','report'],
 ['因果森林','Causal forest','forest',/因果森林|causal forest/i,'causal','analysis'],
 ['中介效应分析','Mediation analysis','mediation',/中介效应|中介分析|mediation/i,'causal','analysis'],
 ['交叉滞后分析','Cross-lagged models','clpm',/CLPM|交叉滞后/i,'paths','analysis'],
 ['群组轨迹模型','Group-based trajectories','trajectory',/GBTM|潜轨迹|群组轨迹/i,'paths','analysis'],
 ['K-means 聚类','K-means clustering','kmeans',/k[- ]?means|k均值/i,'paths','analysis','fit'],
 ['GEO 数据整理','GEO data import','geo',/GSE\d+|\bGEO\b/i,'omics','prepare'],
 ['多组学整合','Multi-omics integration','multiomics',/多组学|multi.?omics/i,'diff','analysis','atlas'],
 ['组织病理分析','Histopathology','pathomics',/病理|histopath/i,'features','analysis'],
 ['三维重建','3D reconstruction','reconstruct',/三维重建|3D reconstruction/i,'features','analysis'],
 ['血流动力学模拟','Haemodynamic simulation','cfd',/血流动力学|\bCFD\b|haemodynamics?/i,'features','analysis'],
 ['QCI 效度分析','QCI validation','gbdpub',/QCI|质量指数/i,'trends','analysis'],
 ['年龄、时期与队列预测','Age–period–cohort projections','burden',/BAPC|年龄.时期.队列|年龄.期间.队列/i,'trends','analysis'],
 ['EAPC 趋势分析','EAPC trends','gbdpub',/EAPC|年变化百分比/i,'trends','analysis'],
 ['分段时间趋势','Segmented trends','gbdpub',/joinpoint|分段趋势/i,'trends','analysis'],
 ['双人核对与偏倚评估','Duplicate review and bias checks','review',/双人筛选|risk.of.bias|偏倚风险/i,'extract'],
 ['随机效应模型','Random-effects model','meta',/随机效应|random.effect/i,'synthesis','paths'],
 ['技术重复和个体重复核对','Check biological and technical repeats','fabric',/重复测量|重复样本|technical replicates/i,'waves','omicsQC']
]
export const routes=Object.fromEntries([...Object.entries(tools),['stack',['堆叠模型','Stacking']],['moe',['混合专家','Mixture of experts']],['burden',['预测模型','Projections']]].filter(([k])=>!['calculatorsLab','longitudinal'].includes(k)))
const pick=(s,lang)=>{const a=s.split('|');return lang==='en'?a[1]||a[0]:a[0]}
const clean=x=>String(x??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim()
const space=x=>clean(x).replace(/\s+/g,' ')
const trim=(x,n)=>{const a=Array.from(space(x));return a.length>n?a.slice(0,Math.max(1,n-1)).join('')+'…':a.join('')}
const blocked=/^(?:无|没有|未|不含|暂无|尚无|无可用|待分析|待补|TBD|TBC|pending|not (?:available|reported))([。.! ]|$)/i
const neg=/不(?:使用|用|做|需要|采用|做出|包括|进行|要|考虑|加入|绘制)?|未(?:用|采用|进行|做)|无(?:需|法)|避免|排除|取消|未使用|without|exclude|avoid|neither|do(?:es)? not|no\b|not\b/i
const negative=(s,at)=>neg.test(s.slice(Math.max(0,at-20),at).split(/[、；。，:：,;\n]/).at(-1))
function occurs(s,re){
 const search=new RegExp(re.source,re.flags+'g')
 for(const m of s.matchAll(search)){
   if(!negative(s,m.index))return m
 }
 return null
}
const lineSplit=s=>s.split(/\r?\n/).map(clean).filter(Boolean)
const ladder=/\s*(?:→|➜|⇒|⟶|->|=>)\s*/
const pattern=/^\s*(?:(?:第[一二三四五六七八九十\d]+(?:阶段|步|部分))|(?:研究(?:内容|任务)|阶段|步骤|任务|研究目标|step|phase|aim|task|work ?package)\s*[A-H一二三四五六七八九十\d]+|[\d一二三四五六七八九十]{1,2}[)）.、](?!\d)|[①-⑩●•])[\s:：、.．-]*/i
export function infer(text){
 const head=text.slice(0,520),body=text.slice(0,16000)
 const scores=[]
 for(let k of ['review','burden','spatial','causal','trial','longitudinal','imaging','prediction','omics','cohort']){
    const re=studies[k][2]
    const v=occurs(body,re)
    if(v)scores.push({kind:k,hit:v[0],weight:(occurs(head,re)?10:1)+(k==='cohort'?0:k==='spatial'?3:2)})
 }
 scores.sort((a,b)=>b.weight-a.weight)
 return {kind:scores[0]?.kind||'general',matched:scores}
}
function proposed(id,lang){
 const [heading,rule,...a]=catalogue[id].split(' / ')
 return {key:id,title:pick(heading,lang),check:pick(rule,lang),nodes:a.map(s=>{const [text,tool]=s.split('@');return {text:pick(text,lang),tool:tool||'',from:'suggested',ref:''}})}
}
function manualGraph(entries,lang){
 const arrow=entries.filter(o=>ladder.test(o.text)).sort((a,b)=>b.text.split(ladder).length-a.text.split(ladder).length)[0]
 const items=entries.filter(o=>pattern.test(o.text)&&o.text.length<365)
 const ordered=items.length>=2?items:arrow?arrow.text.split(ladder).map(text=>({...arrow,text})):[]
 if(ordered.length<2)return null
 if(ordered.length>12)return {over:true}
 const rows=[]
 for(const item of ordered){
   const s=item.text.replace(pattern,'').replace(/^(?:技术路线图?|流程图?|研究路线|研究流程|workflow|roadmap)\s*[：:]\s*/i,'').trim()
   if(!s)continue
   const [label,...rest]=s.split(/\s*[:：]\s*/),body=rest.join(' ').trim()||label
   const parts=body.replace(/^\[|\]$/g,'').split(/\s*(?:\||｜|∥|并行开展|；|;)\s*/).filter(Boolean)
   if(parts.length>4||parts.some(p=>p.length>220))return {over:true}
   rows.push({key:'custom',title:rest.length&&label.length<64?label:(lang==='zh'?'步骤 ':'Step ')+(rows.length+1),check:'',nodes:parts.map(v=>{
      const f=features.find(q=>occurs(v,q[3]))
      return {text:v,tool:f?.[2]||'',from:'source',ref:item.ref,quote:item.text}
   })})
 }
 return rows.length>=2?{rows}:null
}
export function example(which='heart',lang='zh'){
 const at=(cn,en)=>lang==='zh'?cn:en
 if(which==='heart')return {name:'UCI Heart Disease · 10.24432/C52P4X',question:'',sourceKind:'example',kind:'cohort',pages:[at(
'四个心脏病研究中心的年龄分布\n研究问题：四个中心纳入人群的年龄分布有何不同？\n方法：合并四中心 920 条公开记录，统一字段后按中心报告年龄均值与标准差。\n结果：总体年龄为 53.5 ± 9.4 岁。各中心平均年龄在 47.8 至 59.4 岁之间。\n结论：解释合并结果时，需要考虑各中心人群的年龄构成。\n局限性：仅作描述性比较，不能据此推断中心效应。\n参考文献\nUCI Heart Disease, DOI 10.24432/C52P4X',
'Age distributions across four heart disease cohorts\nQuestion: How did the age distributions differ across four sites?\nMethods: Harmonise 920 public records from four centres and report mean age and SD by centre.\nResults: Mean age was 53.5 ± 9.4 years. The four site means ranged from 47.8 to 59.4 years.\nConclusion: Consider differences in age composition when interpreting pooled results.\nLimitations: Descriptive comparison only. No site effects can be inferred.\nReferences\nUCI Heart Disease, DOI 10.24432/C52P4X')],plot:{type:'interval',axis:at('年龄，岁 · 均值 ± 标准差','Age (y) · mean ± SD'),ref:'',data:'Budapest,47.8,40.0,55.6\nCleveland,54.4,45.4,63.4\nLong Beach VA,59.4,51.6,67.2\nSwitzerland,55.3,46.3,64.3'}}
 const examples={
 prediction:at('基于多中心临床队列预测住院患者院内死亡风险，按医院留出独立测试集，比较 Logistic 回归和堆叠模型，评估校准、决策曲线和 SHAP 解释。','Predict in-hospital mortality in a multicentre cohort. Hold out one hospital and compare logistic regression with stacking. Evaluate calibration, net benefit and SHAP.'),
 omics:at('GEO 转录组队列中两组的表达差异及通路关联\n方法：核对样本配对、平台与批次，比较组间差异表达，在独立数据集中核验。','Differential expression and pathways in a GEO cohort\nMethods: Review matching, platform and batch. Estimate expression contrasts, then check an independent dataset.'),
 spatial:at('单细胞和空间转录组联合分析组织区域的细胞组成差异，按供者汇总并在独立切片上复核。','Compare cell composition across tissue regions using single-cell and spatial transcriptomics. Summarise by donor and review separate slides.'),
 review:at('系统综述与 Meta 分析评估康复方案对术后功能恢复的影响，双人筛选与偏倚风险评价，按预设方案开展随机效应合并。','Systematic review and meta-analysis of functional recovery after rehabilitation, with duplicate screening, risk of bias assessment and a planned random-effects model.'),
 burden:at('GBD 卒中疾病负担的地区差异与时间趋势，比较年龄标化率、EAPC、健康不平等与 QCI。','Regional disparities in GBD stroke burden over time. Compare age-standardised rates, EAPC, inequality and QCI.'),
 outline:at('跨中心队列的模型验证\n定义人群 → 中心 A 标准化 | 中心 B 标准化 → 统一数据字典 → 模型锁定 → 时间外验证 | 医院外验证 → 汇总性能与不确定性','Multicentre model validation\nDefine population → Harmonise site A | Harmonise site B → Common dictionary → Freeze model → Temporal validation | Site validation → Summarise uncertainty')
 }
 return {sourceKind:'example',name:at('方案示例','Protocol example'),pages:[examples[which]||examples.prediction],question:'',kind:which==='outline'?'general':which}
}
export function buildStudy(input={},opt={}){
 const lang=opt.lang==='en'?'en':'zh',en=lang==='en',b=(c,e)=>en?e:c
 const pages=(input.pages||[]).map(clean),intent=space(input.question)
 if(!pages.length||!pages.join('').trim())pages.splice(0,pages.length,intent)
 if(!pages[0]&&!pages.some(Boolean))throw Error(b('请先写下研究问题或导入方案。','Provide a research question or a protocol.'))
 const entries=[]
 for(const [i,page] of pages.entries())for(const [j,raw] of page.split(/\r?\n/).entries()){
    const text=space(raw.replace(/^#+\s*/,'').replace(/\*\*/g,''))
    if(text)entries.push({text,ref:(input.sourceKind==='docx'?'¶':input.sourceKind==='pptx'?'Slide ':'p. ')+(input.sourceKind==='docx'?j+1:(i+1)+' · L'+(j+1))})
    if(entries.length>=22000)break
 }
 const article=entries.slice(0,entries.findIndex(a=>/^(参考文献|references|bibliography)$/i.test(a.text))<0?undefined:entries.findIndex(a=>/^(参考文献|references|bibliography)$/i.test(a.text)))
 const scan=article.map(a=>a.text).join('\n').slice(0,64000),identified=infer([intent,scan].join('\n'))
 const kind=Object.hasOwn(studies,opt.kind)?opt.kind:Object.hasOwn(studies,input.kind)?input.kind:identified.kind
 const sections=structuredExcerpt(pages.map(p=>p.replace(/^Question\s*:/gmi,'Objective:')))
 const {fields,sources}=sections
 const first=article[0]?.text||intent
 const textTitle=first.replace(/^(?:帮我|请|为我|给我|自动|设计|生成|制作|绘制|画|一张|一个|一份|研究方案|技术路线图?|图形摘要|摘要图|关于|研究问题|标题|题目|目的|课题|[:：，,\s])+/,'').replace(/(?:的)?(?:技术路线图?|图形摘要|摘要图|研究方案)[。.!！\s]*$/,'').replace(/^(?:title|aims?|objective|generate|make|design|draw|a|graphical abstract|roadmap|for)\b[ :]+/i,'')
 const project=input.project||{},lead=trim(textTitle.split(/[。；，\n]|[.]\s/)[0],en?105:46)
 const title=trim(project.title||lead||fields.title||studies[kind][+en],en?156:72)
 const notes=[]
 const direct=opt.direct===false?null:manualGraph(article.slice(0,100),lang)
 if(direct?.over)notes.push(b('原有提纲超过 12 个阶段或每阶段 4 个分支，请分段粘贴。当前显示主题建议。','Outline exceeds twelve stages or four branches per stage. Split it into sections. Showing a proposed plan.'))
 const isUci=input.name==='UCI Heart Disease · 10.24432/C52P4X'&&input.sourceKind==='example'&&input.plot
 let base=paths[kind].split(' ')
 if(isUci)base=['cohort','governance','describe','report']
 if(kind==='imaging'&&!/验证模型|预测|predict|classifier|classif/i.test(scan))base[3]='robustness'
 if(kind==='prediction'&&/多中心|多国|单位|MICE|插补|site|multicent|imput/i.test(scan))base.splice(2,0,'governance')
 if(kind==='prediction'&&/基线表|基线特征|baseline characteristics/i.test(scan))base.splice(base.indexOf('fit'),0,'describe')
 const stages=direct?.rows||base.map(id=>proposed(id,lang))
 if(!direct?.rows){
  if(isUci){
    const defs=b(['四中心原始表|统一纳入规则','统一字段和单位|检查重复记录|区分缺失值与无效编码','核对各中心人数|计算年龄均值与标准差','核对四中心基线表|说明人群差异与局限'],['Four site tables|Check eligibility','Harmonise fields and units|Detect duplicates|Separate missing and invalid values','Count records by site|Estimate mean age and SD','Verify Table 1|Report differences and limitations'])
    stages.forEach((s,i)=>{s.nodes=defs[i].split('|').map((text,j)=>({text,tool:s.nodes[j]?.tool||['fabric','harmonize','baseline','standards'][i],from:'source',ref:'UCI · Table 1'}))})
    stages[0].check=b('核对数据集版本','Verify the dataset release')
  }else for(const f of features){
    const src=article.find(a=>occurs(a.text,f[3]))
    if(!src)continue
    const choices=f.slice(4).map(id=>stages.find(a=>a.key===id)).filter(Boolean)
    let dest=choices.find(a=>a.nodes.length<4||a.nodes.some(n=>n.from==='suggested'))
    if(!dest){
       if(!choices.length)continue
       if(stages.length>=12){notes.push(b('请手动添加步骤','Add manually')+' · '+f[+en]);continue}
       const last=choices[0]
       dest={title:last.title+' II',key:'custom',check:'',nodes:[]}
       stages.splice(stages.indexOf(last)+1,0,dest)
    }
    const text=f[+en]
    const target={text,tool:f[2],from:'matched',ref:src.ref,quote:trim(src.text,370)}
    const similar=dest.nodes.findIndex(n=>n.text===text||n.text.startsWith(text.slice(0,en?11:6)))
    if(similar!==-1)dest.nodes[similar]=target
    else if(dest.nodes.length===4){
       const index=dest.nodes.findLastIndex(n=>n.from==='suggested')
       dest.nodes[index]=target
    }else dest.nodes.push(target)
  }
 }
 if(!direct?.rows&&kind==='general')notes.push(b('未识别到特定研究设计，请在上方选择类型或改写为分步提纲。','No specific study design was detected. Choose a design or supply an explicit outline.'))
 const sourceData=(k,v)=>project[k]||fields[k]||v||''
 const content={question:sourceData('question',title),methods:sourceData('methods'),results:sourceData('results'),takeaway:sourceData('takeaway',project.conclusion||fields.conclusion),limits:sourceData('limits'),sources:sourceData('sources',doiOf(scan)),population:project.population||''}
 for(const key of Object.keys(content))content[key]=trim(content[key],key==='methods'?420:360)
 if(blocked.test(content.results)||/^(?:预计|预期|计划|拟|将|expected|we (?:expect|will)|planned)/i.test(content.results)){
    content.results='';if(!fields.conclusion)content.takeaway=''
 }
 if(content.takeaway===content.results&&!fields.conclusion&&!project.conclusion)content.takeaway=''
 const abstract=opt.abstract||/图形摘要|摘要图|可视化摘要|visual abstract|graphical abstract/i.test(intent)
 const result={schema:'ResearchLab.Route/1',lang,kind,title,stages,content,plot:input.plot||null,layout:abstract?'journal':direct?.rows?'flow':studies[kind][3],map:direct?.rows?'flow':studies[kind][3],abstract:'journal',tone:'ink',custom:['#203d70','#b75132'],font:1,showChecks:true,showSource:true,source:{name:trim(input.name||b('手动输入','User input'),220),hash:input.hash||'',type:input.sourceKind||'text',fields:sources,hits:identified.matched.map(q=>q.hit),explicit:!!direct?.rows},notes}
 return result
}


export function checkPlot(plot,en=false){
 if(!plot?.data?.trim())return null
 const o=plot,lines=lineSplit(String(o.data)),error=()=>{throw Error(en?'Enter one label and three finite values on each line, lower ≤ estimate ≤ upper. Use up to eight rows.':'每行填写名称、估计值、下限、上限。下限 ≤ 估计值 ≤ 上限，最多 8 行。')}
 if(lines.length>8)error()
 const rows=lines.map(s=>{
    const p=s.split(/[\t,，]/).map(a=>a.trim()),[name,v,a,b]=p
    if(p.length!==4||p.some(x=>!x)||!p.slice(1).every(x=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(x)&&Number.isFinite(+x)&&Math.abs(+x)<=1e13)||+v<+a||+b<+v||name.length>48)error()
    return {name,v:+v,low:+a,high:+b,value:v}
 })
 const ref=String(o.ref??'').trim()===''?null:+o.ref
 if(ref!==null&&(!Number.isFinite(ref)||Math.abs(ref)>1e13))error()
 if(!o.axis?.trim())throw Error(en?'Label the measure, units and interval type.':'请注明指标、单位和区间类型。')
 return {axis:space(o.axis),ref,rows}
}
export function reviewStudy(p){
 const en=p.lang==='en',b=(c,e)=>en?e:c,items=[],abs=abstractLayouts.includes(p.layout)
 const add=(where,text,flag='review')=>items.push({where,text,flag})
 if(!p.title)add('title',b('补充研究题名。','Add a study title.'),'error')
 if(!p.stages?.length||p.stages.some(s=>!s.nodes.length||!s.title||s.nodes.some(n=>!n.text)))add('map',b('请补全阶段名称和空白节点。','Complete empty stages and nodes.'),'error')
 if(abs&&!p.content.results)add('results',b('尚无已报告的结果，图形摘要会保留待补位置。','No reported finding yet. The abstract will retain a marked placeholder.'))
 if(abs&&!p.content.methods)add('methods',b('请核实研究设计、人群和比较方法。','Specify the design, population and comparison.'))
 if(abs&&!p.content.takeaway)add('takeaway',b('请给出与证据一致的结论。','Add a conclusion supported by the findings.'))
 if(abs&&!p.content.limits)add('limits',b('建议补充研究范围或不确定性。','State a limitation or uncertainty.'))
 if(abs&&p.plot?.data&&!p.figure){
   try{checkPlot(p.plot,en)}catch(e){add('plot',e.message,'error')}
 }
 if(abs&&!p.content.sources)add('sources',b('图表或结论需要注明研究来源。','Identify the source of the figure and findings.'))
 if(['cohort','longitudinal','burden'].includes(p.kind)&&/证明|必然|导致|prevents?\b|causes?\b|proves?\b/i.test(p.content.takeaway))add('takeaway',b('描述性结果不支持直接的因果表述，请复核结论。','Check causal language in a descriptive study.'))
 if(abs&&/\d/.test(p.content.takeaway)){
    const evidence=[p.content.results,p.plot?.data||''].join(' ')
    const values=Array.from(p.content.takeaway.matchAll(/[+-]?\d+(?:\.\d+)?%?/g),m=>m[0])
    const allowed=new Set(Array.from(evidence.matchAll(/[+-]?\d+(?:\.\d+)?%?/g),m=>m[0]))
    const pending=values.filter(v=>!allowed.has(v))
    if(pending.length)add('takeaway',b('下列数字未在当前结果或区间数据中匹配，请回查原文。','Verify these numbers against the source. They were not matched in the result or intervals.')+' '+pending.join(', '))
 }
 if(!abs&&p.kind==='prediction'){
    const i=p.stages.findIndex(s=>s.key==='split'),j=p.stages.findIndex(s=>s.key==='fit')
    if(i<0||j>=0&&i>j)add('map',b('请在模型拟合前锁定数据划分。','Lock the split before fitting.'))
    const z=p.stages.findIndex(s=>s.key==='governance')
    if(z>=0&&z<i)add('map',b('插补参数应仅从训练集估计。','Fit imputation only on training data.'))
 }
 if(!abs&&p.stages.some(s=>s.nodes.some(n=>n.from==='suggested')))add('map',b('包含建议步骤，请确认实际执行顺序后再用于方法图。','Review proposed steps and order before reporting a performed workflow.'),'suggestion')
 if(!abs&&p.stages.flatMap(s=>s.nodes).some(n=>n.from==='matched'))add('map',b('有按关键词推定的节点，请核对对应原句。','Check the source text for keyword-matched steps.'),'suggestion')
 for(const note of p.notes||[])add('map',note)
 return items
}
function requireState(ok){if(!ok)throw Error('Invalid ResearchLab project · 路线图工程结构无效或超出限制')}
export function validateStudy(data){
 const q=data
 requireState(q&&q.schema==='ResearchLab.Route/1'&&['zh','en'].includes(q.lang)&&Object.hasOwn(studies,q.kind)&&Object.hasOwn(formats,q.layout)&&Object.hasOwn(themes,q.tone))
 requireState(mapLayouts.includes(q.map)&&abstractLayouts.includes(q.abstract)&&[.9,1,1.1,1.2].includes(q.font))
 const text=(s,n=500)=>{requireState(typeof s==='string'&&s.length<=n&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s));return s}
 requireState(Array.isArray(q.stages)&&q.stages.length>=1&&q.stages.length<=12)
 const stages=q.stages.map(s=>{
    requireState(Array.isArray(s?.nodes)&&s.nodes.length>=1&&s.nodes.length<=4)
    return {key:Object.hasOwn(catalogue,s.key)?s.key:'custom',title:text(s.title,110),check:text(s.check,240),nodes:s.nodes.map(n=>({text:text(n.text,280),tool:Object.hasOwn(routes,n.tool)?n.tool:'',from:['suggested','matched','source','edited'].includes(n.from)?n.from:'edited',ref:text(n.ref||'',120),quote:text(n.quote||'',1000)}))}
 })
 requireState(Array.isArray(q.custom)&&q.custom.length===2&&q.custom.every(s=>/^#[\da-f]{6}$/i.test(s)))
 const content=Object.fromEntries(['question','population','methods','results','takeaway','limits','sources'].map(k=>[k,text(q.content[k]||'',1024)]))
 const a=q.source||{},source={name:text(a.name||'',420),type:text(a.type||'',32),hash:text(a.hash||'',128),hits:Array.from(a.hits||[]).slice(0,24).map(x=>text(x,96)),explicit:!!a.explicit,fields:Object.fromEntries(Object.keys(content).filter(k=>a.fields?.[k]).map(k=>[k,text(a.fields[k],220)]))}
 const plot=q.plot?{axis:text(q.plot.axis||'',128),ref:text(String(q.plot.ref??''),31),data:text(q.plot.data||'',4096)}:null
 return {schema:q.schema,lang:q.lang,title:text(q.title,320),kind:q.kind,layout:q.layout,map:q.map,abstract:q.abstract,tone:q.tone,custom:q.custom.slice(),font:q.font,showChecks:!!q.showChecks,showSource:!!q.showSource,content,plot,stages,source,notes:Array.from(q.notes||[]).slice(0,10).map(x=>text(x,418))}
}
