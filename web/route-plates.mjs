// Geometry comes from the numbered Word, Visio and legacy Visio sheets.
// Text and visual style are separate; neither can change a connector endpoint.
import {h,t} from './labkit.mjs?v=e0e05098b7eaa4'
import {unzipSync,strFromU8} from './vendor/research.mjs'
import {studies} from './roadmap-plan.mjs?v=e0e05098b7eaa4'

let atlas
export function loadPlates(){
 return atlas??=(async()=>{
  const res=await fetch(new URL('./route-atlas.dat',import.meta.url))
  if(!res.ok)throw Error(t('模板库读取失败，请重试','Could not load templates. Try again.'))
  const file=unzipSync(new Uint8Array(await res.arrayBuffer()))['plates.json']
  return JSON.parse(strFromU8(file))
 })().catch(e=>{atlas=null;throw e})
}
export const familyOf=p=>p.id[0]==='W'?'word':'visio'
export const plateUrl=p=>'#roadmap/'+familyOf(p)+'/'+(/^[VW]/.test(p.id)?p.id.substring(1):p.id.toLowerCase())
export const getName=p=>t(...p.name)
export const plateGroup=p=>({
 V:t('Visio 编号版','Visio originals'),W:t('Word 编号版','Word originals'),X:+p.id.slice(1)<10?t('基金申报 · Visio','Research grants · Visio'):t('专题设计 · Visio','Special studies · Visio'),Y:t('经典流程 · Visio','Classic workflows · Visio')
})[p.id[0]]
export const plateKey=p=>p.id.startsWith('X')&&+p.id.slice(1)>9?'S':p.id[0]
export const layers=['blank','source','matched','suggested','example','edited']
export function levelLabel(k){
 return ({blank:t('待填写','Unfilled'),source:t('来自提纲','From outline'),matched:t('方案匹配','Matched'),suggested:t('建议步骤','Suggested'),example:t('公开数据示例','Example'),edited:t('手动编辑','Edited'),label:t('栏标题','Heading')})[k]||''
}
const pair=(s,en)=>s.split('~')[+en]||s.split('~')[0]
const words=(s,en)=>s.split('|').map(z=>pair(z,en))
const uci={
 scope:'研究问题~Study question|界定研究范围~Study scope|描述性研究~Descriptive study|研究方案~Protocol|四中心年龄分布~Age by site|中心间年龄差异~Age differences|研究对象~Study population|基线年龄~Baseline age|中心分层~By site|比较指标~Summary measures|年龄单位~Age unit|样本来源~Data source|记录范围~Record coverage|分析单位~Unit of analysis|年龄范围~Age range|资料版本~Data release|统计口径~Definitions|描述性比较~Comparison',
 sites:'数据来源~Data sources|纳入资料~Records|分中心提取~Site extraction|四中心数据表~Site tables|原始记录 920 条~920 records|克利夫兰 303 例~Cleveland · 303|布达佩斯 294 例~Budapest · 294|瑞士 123 例~Switzerland · 123|长滩 200 例~Long Beach · 200|保留中心编码~Retain site IDs|原始行号~Row IDs|记录年龄字段~Age field|核对表头~Check headings|核实单位~Verify units|记录行数~Row counts|核对来源~Check source|字段对照~Field mapping|数据版本~Data release|来源清单~Site register|字段记录~Field log|纳入总数~Total included',
 data:'资料整理~Preparation|数据准备~Data preparation|字段映射~Field mapping|分析数据集~Analysis dataset|统一记录口径~Common definitions|四中心资料~Four cohorts|核对纳入人数~Confirm counts|统一年龄单位~Age in years|标记数据来源~Source tags|匹配字段~Map fields|核实行号~Verify row IDs|检查空值~Missing data|检查取值~Check values|核对年龄范围~Check age range|记录纳入数~Count records|汇总来源~Pool sources|检查表头~Read headers|检查类型~Field types|记录字段版本~Field version|检查中心编码~Check site codes|核对单位~Confirm units',
 clean:'数据核查~Data checks|质量控制~Quality control|逐表核查~Site audits|核查记录~Audit log|复核年龄数据~Review age data|核查缺失~Missing values|复核单位~Check units|核对范围~Range check|复核行号~Review row IDs|按中心计数~Count by site|定义分析集~Analysis set|核对原始年龄~Age at source|核对整数编码~Integer encoding|中心编码~Site codes|变量类型~Variable types|中心总数~Site count|复核表头~Headers|记录版本~Versions|总数复核~Recount|核查注释~Annotations',
 stats:'分层描述~Site summaries|描述性分析~Analysis|均值与标准差~Mean and SD|年龄汇总表~Age table|比较四中心年龄~Compare sites|按中心分组~Stratify by site|估计平均年龄~Mean age|计算标准差~Standard deviation|核对有效人数~Valid count|检查最小值~Minimum|检查最大值~Maximum|总体年龄分布~Pooled ages|年龄分布范围~Age range|克利夫兰~Cleveland|布达佩斯~Budapest|瑞士~Switzerland|长滩~Long Beach|分中心均值~Site means|分中心离散度~Site SDs|样本数~Sample size|年龄下限~Lower bound|年龄上限~Upper bound|总体均值~Overall mean|总体标准差~Overall SD|中心分层汇总~Site summary|样本构成~Study mix',
 verify:'结果复核~Cross-checks|核查与解释~Review|原表复算~Recalculation|复核表~Checked table|核对汇总值~Verify summaries|复核总人数~Review totals|复算均值~Recheck means|复算标准差~Recheck SDs|复核年龄范围~Verify range|检查组别~Check groups|比较分母~Check denominators|核查原表~Audit records|确认单位~Verify units|核对小数位~Check rounding|标注缺失~Note missing data|核查分层~Verify strata|检查图例~Review legend|核对组名~Verify site labels|核对表注~Check footnotes|确认出处~Verify sources',
 report:'结果报告~Reporting|汇总与解释~Interpretation|基线特征表~Baseline table|分层报告~Site report|解释年龄构成~Interpret age mix|汇总年龄分布~Age distribution|比较中心构成~Site composition|说明适用范围~Scope and limits|描述样本差异~Sample differences|说明数据来源~Cite sources|注明年龄单位~Age unit|标注样本量~Sample size|图表核对~Figure review|记录统计方法~Methods|报告局限~Limitations|避免因果解释~No causal claims|核实中心名称~Check sites|说明分析人群~Population|注明资料版本~Data version|分中心表~Site table|年龄图~Age plot|基线特征~Baseline data|分层依据~Stratification|数据出处~Source|报告范围~Scope|复核记录~Review log'
}
const patterns={3:['data','stats','report'],4:['scope','data','stats','report'],5:['scope','sites','clean','stats','report'],6:['scope','sites','clean','stats','verify','report']}
const overrides={
 V15:'5=四个心脏病研究中心的|基线年龄分布有何差异？~How does baseline age|vary by study site?;4=提出问题~Question;6=描述性研究~Descriptive study;7=资料整理~Preparation;8=汇总四中心 920 条记录~Pool 920 records;16=核查年龄单位与缺失~Check units and missing data;9=变量映射|原表核查~Field mapping|Source checks;10=分层分析~Analysis;11=按中心统计有效记录数~Count records by site;17=估计年龄均值与标准差~Mean age and standard deviation;12=描述统计~Descriptive statistics;13=结果报告~Reporting;14=列示各中心与总体年龄分布~Report site and pooled ages;18=说明样本构成与解释范围~Sample mix and study limits;15=基线特征表~Baseline table',
 V02:'111=四中心年龄比较~Age across four sites;112=纳入人群~Study population;113=年龄指标~Age variable;130=中心划分~Site strata;115=确定分析范围~Define the analysis;101=原始记录~Raw records;102=变量字典~Data dictionary;117=资料整理~Prepare records;118=统一年龄单位~Align units;120=核对记录数~Confirm counts;131=检查缺失值~Identify missing data;124=分中心汇总~Summarise by site;122=克利夫兰|303 例~Cleveland|n = 303;123=布达佩斯|294 例~Budapest|n = 294;121=瑞士|123 例~Switzerland|n = 123;132=长滩|200 例~Long Beach VA|n = 200;127=合并 920 条记录，描述年龄分布~Summarise 920 records;125=有效人数~Count;126=平均年龄~Mean;105=标准差~SD;134=最小值~Minimum;135=最大值~Maximum;136=缺失数~Missing;128=复核中心与总体统计量~Check site and pooled statistics;137=报告与解释~Report findings',
 W03:'32=界定四中心队列的比较范围~Define the four-centre comparison;39=研究对象~Study population;37=基线年龄~Baseline age;38=研究中心~Study site;24=整理并核查原始资料~Prepare and check the records;30=核对各中心|纳入人数~Confirm numbers|per site;31=统一年龄单位|与变量类型~Harmonise units|and data types;29=检查缺失与|异常取值~Check missing and|outlying values;22=按中心描述年龄分布~Describe age by site;16=有效人数~Valid records;17=均值与标准差~Mean and SD;15=最小值与最大值~Minimum and maximum;14=核对四中心汇总表与原始记录~Verify site summaries against the source;6=汇总并解释年龄构成差异~Interpret differences in age distribution;4=分中心基线表~Site summaries;5=总体年龄分布~Pooled distribution;3=适用范围与局限~Scope and limitations;1=研究报告~Study report',
 W14:'0=四中心心脏病队列的年龄分布~Age in four heart disease cohorts;1=数据来源~Source;2=纳入人群~Participants;3=年龄指标~Age;5=整理资料~Prepare data;6=统一中心标识~Harmonise site labels;7=核查年龄单位~Verify age units;8=核算纳入总数~Verify the total;9=分中心汇总年龄~Summarise age by site;10=与原始记录核对~Check original records;12=一致？~Match?;21=否~No;11=报告分层与总体结果~Report site and overall results',
 W22:'2=四个中心的|基线年龄比较~Baseline age|at four sites;6=研究设计~Design;7=研究人群~Population;8=分层依据~Strata;9=统计指标~Measures;10=数据分析~Analysis;12=整理~Prepare;13=汇总~Analyse;14=统一中心编码~Map sites;15=核查年龄单位~Check units;16=标记缺失记录~Identify missing data;17=按中心统计人数~Count per site;18=计算平均年龄~Estimate means;30=计算标准差~Estimate SD;11=结果报告~Report;19=图表~Tables;20=解释~Limits;21=分中心基线特征表~Baseline table by site;22=整体与分中心年龄分布~Pooled and site distributions;23=样本人群的差异~Sample differences;24=描述性比较的局限~Descriptive limits'
}
function editsForExample(plate,en){
 return Object.fromEntries((overrides[plate.id]||'').split(';').filter(Boolean).map(s=>{
  const i=s.indexOf('=');return [s.slice(0,i),pair(s.slice(i+1),en).replaceAll('|','\n')]
 }))
}
overrides.V03='101=四中心基线年龄比较~Age across four cohorts;145=界定研究~Scope;277=研究设计~Design;166=四个研究中心~Four sites;292=基线年龄~Baseline age;167=描述性比较~Descriptive comparison;147=整理资料~Prepare;271=数据准备~Sources;163=数据来源~Sources;164=字段映射~Mapping;165=质量检查~Checks;169=原始表~Site tables;171=变量字典~Codebook;172=中心~Site;173=年龄~Age;175=空值~Missing;177=范围~Range;124=分中心汇总~Site summaries;247=样本分层~Cohorts;235=分组计数~Counts;154=美国~USA;148=欧洲~Europe;155=克利夫兰 303 例|长滩 200 例~Cleveland · 303|Long Beach · 200;149=布达佩斯 294 例|瑞士 123 例~Budapest · 294|Switzerland · 123;131=统计描述~Measures;253=分布特征~Analysis;250=描述统计~Summaries;156=集中趋势~Location;158=离散程度~Spread;178=计算平均年龄~Mean age;180=估计年龄标准差~Standard deviation;133=复核报告~Review;256=结果核查~Review;259=原表复算~Check source;159=组别~Strata;160=样本量~Sample size;161=年龄单位~Age units;162=统计量~Estimates;182=按中心列出基线表~Site summaries;184=说明样本构成差异~Composition limits;135=研究报告~Report'
overrides.V17='10=步骤~Step;18=研究内容~Tasks;11=方法~Methods;1=研究问题~Objective;19=四中心队列~Four sites;20=基线年龄~Baseline age;21=比较年龄构成~Compare sites;12=描述性研究~Descriptive;5=资料准备~Sources;22=提取 920 条公开记录~Retrieve 920 public records;23=保留中心标识~Retain site labels;24=记录原始行号~Retain row numbers;25=合并四个中心的资料~Combine site data;13=按行合并~Append;6=数据核查~Checks;26=字段映射~Map fields;27=统一年龄变量的定义与单位~Harmonise age units and definitions;28=缺失值~Missing;29=取值~Range;30=类型~Type;31=单位~Units;14=按表核验~Site audit;7=统计分析~Analysis;32=中心分层~Site strata;33=分别汇总各中心的年龄分布~Summarise age within each site;34=样本数~Count;35=均值~Mean;36=标准差~SD;15=描述统计~Summary;8=结果复核~Review;37=原表复算~Recheck;38=比较统计结果与原始记录~Verify summaries against source data;40=分中心~By site;41=总体~Overall;16=交叉核对~Cross-check;9=研究报告~Report;43=说明局限~Limitations;44=整理基线特征表与图注~Prepare the baseline table and legend;48=中心~Site;45=例数~Count;47=单位~Unit;46=均值~Mean;49=标准差~SD;61=范围~Range;114=来源~Source;17=分层列示~Tabulation'
const textLabels={H:'研究步骤~Study steps',J:'研究内容~Research tasks',K:'研究方法~Methods',L:'研究目标~Objectives',end:'资料归档~Archive',no:'否~No',gate:'通过复核？~Verified?',redo:'重新核查~Recheck',zH:'研究总结~Synthesis',Z:'汇总与报告~Study report'}
const useful=['研究问题~Question','原始资料~Source data','研究设计~Design','数据分析~Analysis','结果复核~Review','结果报告~Reporting']
const checks=['记录数据来源~Document sources','注明研究范围~Define scope','核查纳入标准~Check eligibility','记录样本量~Report sample size','检查缺失情况~Review missingness','核实变量定义~Verify definitions','记录关键参数~Log settings','列出分析假设~List assumptions','核查样本构成~Review sample mix','核对结果单位~Check units','复核不确定性~Review uncertainty','注明适用范围~State applicability','说明局限~Report limitations','核对引文~Check citations','数据可用性~Data availability','方法记录~Methods log','核对脚注~Check notes','保存分析版本~Archive version','核查图例~Check legends','说明差异~Explain variation','报告分母~Report denominators']
const tidy=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/\r\n?/g,'\n').trim()
const isPlain=s=>/^(?:步骤|step)\s*\d+$/i.test(s)
const groupFor=(role,n)=>{
 const k=role[0].toLowerCase()
 return k==='z'?n-1:/^[a-f]$/.test(k)&&role!=='end'?Math.min(n-1,k.charCodeAt(0)-97):0
}
export function roleName(role,en=false){
 if(textLabels[role])return pair(textLabels[role],en)
 if(role==='T')return en?'Study title':'课题名称'
 if(role==='Q')return en?'Question':'研究问题'
 if(role==='Z')return en?'Conclusion':'归纳'
 return role[1]==='M'?pair('研究方法~Method',en):role[1]==='R'?pair('阶段产出~Output',en):role[1]==='H'?pair('环节~Phase',en):role[1]==='Q'?pair('阶段目标~Goal',en):role.length===1?pair('阶段名称~Stage',en):pair('研究内容~Task',en)
}
export const baseStyle=()=>({ink:'original',accent:'#254D87',face:'song',font:1,heading:false,lines:1,mm:180})
// Short method, output, question and optional tasks for each study stage.
// Suggested text is identified separately from extracted or user-entered text.
const phaseHints={
 scope:'方案设计~Protocol|研究框架~Framework|界定研究问题~Scope the study|目标人群~Population|研究场景~Setting|主要指标~Primary measure|观察时段~Study period|分析单位~Unit of analysis|数据可得性~Data availability',
 cohort:'资格筛查~Screening|纳入流程图~Flow chart|界定分析人群~Define the cohort|来源人群~Source population|研究起点~Time zero|排除规则~Exclusions|观察期限~Follow-up|分组依据~Group definition|入组人数~Enrolment|中心构成~Site mix|纳入时间~Recruitment|可用资料~Available data',
 governance:'数据调和~Harmonisation|变量字典~Data dictionary|统一统计口径~Align definitions|变量类型~Field types|统一单位~Align units|核查编码~Review codes|重复记录~Duplicates|缺失比例~Missing rates|检查缺失模式~Patterns|异常值核查~Range checks|数据版本~Data release|来源记录~Provenance|处理日志~Decision log',
 describe:'描述统计~Description|基线特征表~Baseline table|比较人群构成~Compare groups|确定分组~Define groups|有效例数~Valid count|连续变量~Continuous fields|分类变量~Categories|离散程度~Dispersion|缺失分母~Denominators|分布图~Distributions',
 association:'回归分析~Regression|效应量表~Estimates|估计关联强度~Assess association|定义暴露~Exposure|定义结局~Outcome|预设协变量~Covariates|检查共线性~Collinearity|函数形式~Functional form|区间估计~Intervals|模型假设~Assumptions|样本量变化~Sample size|分层分析~Strata|残差诊断~Diagnostics',
 split:'分组划分~Partitioning|数据分割表~Split manifest|避免信息泄漏~Prevent leakage|标记开发集~Development set|锁定测试集~Holdout set|核对患者标识~Subject IDs|检查时间重叠~Time overlap|分组比例~Split ratio|检查阳性率~Event rates',
 fit:'交叉验证~Cross-validation|候选模型~Candidate models|拟合候选模型~Develop models|训练集预处理~Training transforms|设置调参范围~Search ranges|折内特征筛选~Foldwise selection|估计参数~Estimation|模型比较~Comparison|确定最终模型~Select model|保存模型参数~Save parameters|记录随机种子~Random seed|训练集初评~Training checks',
 evaluate:'独立验证~Validation|模型评价表~Performance|评价泛化性能~Assess generalisation|计算区分度~Discrimination|绘制校准曲线~Calibration plot|估计预测误差~Prediction error|检查阈值范围~Thresholds|亚组评价~Subgroups|决策净获益~Net benefit|复核区间估计~Uncertainty',
 package:'复现核验~Reproduction|模型说明书~Model card|说明适用范围~Document scope|固定模型版本~Freeze version|整理输入参数~Define inputs|测试边界值~Boundary checks|核对计量单位~Units|记录缺失规则~Missing data policy|解释预测范围~Prediction limits',
 estimand:'目标试验框架~Target trial|研究方案表~Protocol|明确目标效应~Define the estimand|明确干预策略~Strategies|对照定义~Comparator|指定时间零点~Time zero|随访终点~End of follow-up|效应尺度~Effect scale|识别假设~Identification',
 causal:'因果估计~Causal estimation|效应估计表~Causal estimates|检查识别假设~Check assumptions|明确时间先后~Temporality|整理混杂因素~Confounders|评估正值性~Positivity|组间平衡~Balance|估计区间~Uncertainty|缺失处理~Missing values|选择偏倚~Selection bias|残余混杂~Confounding',
 trial:'随机分组~Randomisation|分组记录~Allocation log|核对分配流程~Verify allocation|随机序列~Sequence|分配隐藏~Concealment|盲法设置~Masking|分析人群~Analysis population|偏离方案~Deviations',
 follow:'结局评定~Assessment|随访记录~Follow-up log|核对随访情况~Review follow-up|明确时间点~Time points|分类脱落原因~Attrition|复核判定规则~Outcome rules|审查失访~Loss to follow-up|事件计数~Event counts',
 compare:'组间比较~Comparison|组间差异~Group differences|估计组间差异~Estimate contrasts|分析集定义~Analysis sets|主要结局~Primary endpoint|效应尺度~Scale|置信区间~Confidence interval|多重性控制~Multiplicity|次要终点~Other outcomes',
 waves:'访视对齐~Visit alignment|纵向数据表~Longitudinal data|统一访视时间~Align visits|受试者编号~Participant ID|记录访视间隔~Intervals|核查重复访视~Repeated visits|核对量表版本~Measure versions|失访模式~Dropout|单位一致性~Units',
 paths:'纵向建模~Longitudinal fit|轨迹图~Trajectories|评估个体变化~Assess change|组内相关~Correlation|时间效应~Time effects|个体差异~Individual variation|拟合诊断~Fit checks|模型选择~Model selection|缺失假设~Missingness',
 criteria:'方案登记~Registration|纳排标准~Eligibility|界定综述问题~Define the review|研究对象~Population|干预因素~Intervention|对照措施~Comparator|结局指标~Outcomes|研究设计~Study design|检索范围~Coverage',
 screening:'双人筛选~Dual screening|筛选流程图~Flow chart|筛选合格研究~Select studies|数据库选择~Databases|记录检索式~Queries|导出题录~Records|去重核对~Deduplication|全文排除原因~Exclusions|处理分歧~Disagreements|筛选日志~Screening log',
 extract:'独立提取~Extraction|证据汇总表~Evidence table|核查原始证据~Check sources|识别重复报告~Multiple reports|研究特征~Study details|观察期限~Time frame|干预与对照~Study arms|效应方向~Direction|结局定义~Definitions|缺失信息~Missing data|复核出处~Source check',
 synthesis:'Meta 分析~Meta-analysis|合并效应图~Forest plot|评估证据一致性~Assess consistency|合并条件~Poolability|研究权重~Weights|区间估计~Intervals|异质性~Heterogeneity|影响分析~Influence|小样本偏倚~Small studies|证据确定性~Certainty',
 burden:'口径核验~Definitions|负担指标表~Burden table|界定负担指标~Define metrics|数据版本~Release|地区范围~Geography|年龄分层~Age groups|性别分层~Sex|年份范围~Time period|标化人口~Standard|不确定区间~Uncertainty',
 trends:'趋势分析~Trend analysis|时间趋势图~Time trends|描述时间变化~Describe trends|绝对人数~Counts|粗率~Crude rate|标化率~Standard rate|地区对照~Location|年龄构成~Age mix|变化区间~Intervals|年度变化~Yearly change',
 inequity:'分层比较~Stratification|差异分布图~Disparities|衡量地区差异~Measure gaps|绝对差异~Absolute gap|相对差异~Relative gap|人口权重~Weights|年份匹配~Year alignment|分层依据~Stratifiers|不确定性~Uncertainty',
 imaging:'影像核查~Image review|影像清单~Image list|统一影像来源~Review sources|采集协议~Acquisition|设备参数~Device|像素间距~Spacing|图像质量~Quality|患者级标识~Patient ID|记录序列~Series',
 roi:'标注复核~Annotation|区域掩膜~Region mask|确定分析区域~Define regions|标注规范~Rules|盲法复核~Blinded review|一致性评价~Agreement|边界检查~Boundary check|记录标注者~Raters',
 features:'特征提取~Extraction|特征矩阵~Feature matrix|检验特征稳定性~Assess stability|重采样~Resampling|灰度处理~Intensity|形态特征~Shape|纹理特征~Texture|批次效应~Batch|参数记录~Settings',
 omics:'数据整理~Data preparation|表达矩阵~Matrix|确定比较对象~Set contrast|核对样本注释~Annotations|确认数据尺度~Scale|平台版本~Platform|匹配样本编号~Sample IDs|分组人数~Group sizes|数据出处~Source',
 omicsQC:'质量控制~Quality checks|质控记录~QC record|复核样本质量~Check samples|样本分布~Distributions|相关性检查~Correlation|批次记录~Batches|注释版本~Annotations|配对关系~Pairing|复核离群样本~Outliers',
 diff:'差异分析~Contrasts|差异表达表~Results table|估计组间差异~Compare groups|设计矩阵~Design matrix|对比方向~Direction|效应量~Effect sizes|标准误~Standard error|多重检验~Multiplicity|修正后概率~Adjusted P values',
 enrich:'富集分析~Enrichment|通路结果表~Pathways|解释关联信号~Interpret signals|背景基因集~Background|标识映射~ID matching|通路版本~Release|多重校正~Adjustment|结果复核~Review',
 spatial:'样本质控~Sample QC|质控报告~QC report|核查数据对应~Verify inputs|分样本汇总~Per sample|核对坐标~Coordinates|核对切片~Sections|批次因素~Batches|保持原始矩阵~Raw matrix',
 atlas:'图谱分析~Atlas review|组织分布图~Spatial atlas|描述空间结构~Spatial structure|降维展示~Embedding|注释依据~Annotations|组织边界~Regions|供者差异~Donors|邻域定义~Neighbourhoods',
 spatialTest:'分层比较~Stratum analysis|区域差异表~Region contrasts|估计区域差异~Estimate contrasts|确认重复单位~Replicates|区域构成~Composition|供者分层~Donor groups|多重比较~Multiplicity|不确定性~Uncertainty',
 robustness:'敏感性分析~Sensitivity|稳健性结果~Robustness|检验结果稳定性~Check stability|替代定义~Alternatives|缺失假设~Missing data|样本限制~Restrictions|分层复核~Strata|偏倚方向~Bias|影响点~Influence|区间比较~Intervals',
 report:'图表核对~Review|研究报告~Study report|核实研究结论~Verify claims|整理主表~Main tables|整理附图~Supplement|记录复现步骤~Reproducibility|核对数据出处~Sources|说明适用性~Applicability|报告偏倚~Bias|说明不确定性~Uncertainty|核实图注~Legends|数据可用性~Availability',
 design:'方案论证~Study design|分析计划~Analysis plan|明确研究路径~Specify the plan|查阅文献~Evidence review|明确比较对象~Comparators|预设指标~Measures|分析边界~Scope|偏倚来源~Sources of bias',
 prepare:'数据核验~Data checks|数据清单~Data list|准备分析资料~Prepare data|核对资料来源~Sources|整理字段~Variables|检查缺失~Missing data|核对范围~Ranges|核实对应关系~Record linkage',
 analysis:'统计分析~Analysis|统计结果表~Analysis results|估计目标指标~Estimate targets|分析样本~Sample|描述性汇总~Summary|组间比较~Contrasts|结果复核~Review|误差分析~Error analysis|图表整理~Data display'
}
function stageHints(row,en){
 const chunks=row.map(s=>words(phaseHints[s.key]||'',en))
 const [method,result,goal]=[chunks[0]?.[0],chunks.at(-1)?.[1],chunks[0]?.[2]]
 return {method,result,goal,points:chunks.flatMap(s=>s.slice(3)).filter(Boolean)}
}
export function rankPlates(plates,study){
 const n=study.stages.length,total=study.stages.reduce((s,a)=>s+a.nodes.length,0)
 return plates.map(p=>{
   const d=draftFor(p,study)
   const blanks=d.cells.filter(c=>!c.text).length
   const score=d.unassigned.filter(a=>a.from!=='suggested').length*45+d.unassigned.length*8+blanks*6+Math.abs(p.n-n)*2.3+Math.abs(total+n+1-d.cells.length)*.24+(!p.slots.some(r=>r.role==='T'||r.role==='Q')?1.2:0)
   return {p,score,blanks,unused:d.unassigned.length}
 }).sort((a,b)=>a.score-b.score||a.p.id.localeCompare(b.p.id))
}
export function draftFor(plate,study){
 const en=study.lang==='en',isExample=study.source?.type==='example'&&study.source.name?.includes('10.24432/C52P4X')&&!study.stages.some(s=>s.nodes.some(n=>n.from==='edited'))
 const N=plate.n,stages=study.stages,roleById={},tags=plate.slots.map(b=>b.role),used=new Set()
 
 const take=(role,text,from='suggested',more={})=>{roleById[role]={text:tidy(text),from,...more};if(!roleById[role].text)roleById[role].from='blank'}
 for(const [k,label]of Object.entries(textLabels))take(k,pair(label,en),'label')
 take('T',study.title,isExample?'example':'source')
 take('Q',study.content.question||study.title,isExample?'example':'source')
 const groups=Array.from({length:N},()=>[])
 const taskCounts=Array.from({length:N},(_,i)=>tags.filter(k=>groupFor(k,N)===i&&/^[a-fz]\d+$/.test(k)).length)
 const sourceNodes=[]
 for(const [index,stage]of stages.entries()){
  const step=stage.nodes.map((a,j)=>({...a,stage:index,order:j,id:index+'.'+j}))
  sourceNodes.push(...step)
  const g=groups[Math.min(N-1,Math.floor(index*N/stages.length))]
  g.push({...stage,nodes:step})
 }
 if(!isExample&&stages.length<N){
  // Split only at task boundaries. Never manufacture extra study stages or repeat source nodes.
  for(let i=N-1;i>=0;i--)if(!groups[i].length){
   let j=i-1
   while(j>=0&&!groups[j].length)j--
   const s=groups[j]?.at(-1)
   if(s&&s.nodes.length>1){
    const split=Math.max(1,Math.round(s.nodes.length*(i-j)/(i-j+1)))
    groups[i].push({...s,title:'',nodes:s.nodes.splice(split)})
   }
  }
 }
 const isExplicit=!!study.source?.explicit
 const exampleEdits=isExample?editsForExample(plate,en):{}
 const extras=words('汇总特征表~Summary table|核对数据来源~Check sources|报告适用人群~State study population|说明研究局限~Report limitations|复核图表~Review figures|整理研究档案~Archive study',en)
 let reserve=0
 for(let i=0;i<N;i++){
  const upper=String.fromCharCode(65+i),lower=upper.toLowerCase(),last=i===N-1
  const row=groups[i],demo=words(uci[patterns[N][i]],en),title=row.map(x=>x.title).filter(s=>s&&!isPlain(s)).join(en?' / ':'、')
  const tasks=row.flatMap(r=>r.nodes)
  const show=key=>tags.includes(key),stageHint=pair(useful[Math.round(i*5/Math.max(N-1,1))],en)
  const col=(post,label)=>take(lower+post,label,'example')
  if(isExample){
    const [label,side,method,output,goal,...points]=demo
    take(upper,label,'example')
    col('H',side);col('M',method);col('R',output);col('Q',goal)
    const rest=[...points,...(!show(lower+'Q')?[goal]:[]),...(!show(lower+'R')?[output]:[]),...(!show(lower+'M')?[method]:[])]
    for(let j=0;j<taskCounts[i];j++)take(lower+(j+1),rest[j]||pair(checks[reserve++%checks.length],en),'example')
    continue
  }
  const slots=tags.filter(k=>k.startsWith(lower)&&/^\d+$/.test(k.slice(1))).sort((a,b)=>+a.slice(1)-+b.slice(1))
  const assign=(k,task)=>{
   if(!task)return
   if(task.id)used.add(task.id)
   take(k,task.text,task.from||'source',{ref:task.ref||'',quote:task.quote||'',node:task.id||''})
  }
  const occupy=(key,front=false)=>{
   if(show(key)&&tasks.length)assign(key,front?tasks.shift():tasks.pop())
  }
  const hint=stageHints(row,en)
  const header=show(upper)?upper:lower+'H'
  // Matched methods take precedence when several stages share one block.
  if(!isExplicit&&tasks.length>slots.length)tasks.sort((a,b)=>Number(a.from==='suggested')-Number(b.from==='suggested'))
  if(show(header)){
    if(title)take(header,title,row.some(q=>q.key==='custom')?'source':'suggested')
    else if(tasks.length>slots.length||!slots.length)occupy(header,true)
    else take(header,stageHint,'label')
  }
  if(header!==lower+'H'){
    const groupName=stageHint===title?pair('第~Part ',en)+(i+1)+(en?'':'阶段'):stageHint
    take(lower+'H',groupName,'label')
  }
  if(show(lower+'Q')&&hint.goal)take(lower+'Q',hint.goal,'suggested')
  if(show(lower+'M')){
    const candidate=tasks.findIndex(x=>x.from==='matched')
    if(candidate>=0)assign(lower+'M',tasks.splice(candidate,1)[0])
    else if(hint.method)take(lower+'M',hint.method,'suggested')
  }
  if(show(lower+'R')&&hint.result)take(lower+'R',hint.result,'suggested')
  if(!slots.length&&tags.includes('Q')&&i===0&&tasks.length&&tasks[0].from==='source'&&!study.content.question)occupy('Q',true)
  // Only place related, clearly identified suggestions in otherwise unused fields.
  // Explicit user outlines are never padded with generated tasks.
  const additional=isExplicit?[]:[...new Set([...hint.points,hint.goal,hint.result,hint.method,...row.map(r=>r.check)].filter(Boolean))]
    .filter(x=>!tasks.some(z=>z.text===x)&&!Object.values(roleById).some(z=>z.text===x))
  for(const key of slots){
    if(tasks.length)assign(key,tasks.shift())
    else if(additional.length)take(key,additional.shift(),'suggested')
  }
  if(tasks.length&&last&&show('Z')&&isExplicit)occupy('Z')
 }
 if(!isExplicit||isExample)for(let j=0;j<extras.length;j++)take('z'+(j+1),extras[j],isExample?'example':'suggested')
 const cells=plate.slots.map(b=>{
  const a=roleById[b.role]||{text:'',from:'blank'}
  const value=exampleEdits[b.id]!==undefined?{text:exampleEdits[b.id],from:'example'}:a
  return {...value,id:b.id,role:b.role,stage:groupFor(b.role,N),label:roleName(b.role,en)}
 })
 const assigned=new Set(cells.map(a=>a.node).filter(Boolean))
 return {cells,unassigned:isExample?[]:sourceNodes.filter(a=>!assigned.has(a.id)),isExample}
}
// Plain typesetting in the template's original page units. No automatic redrawing or re-routing.
const limit=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
export const num=n=>+n.toFixed(3)
export const pathSteps=d=>Array.from(d.matchAll(/([MLCZ])([^MLCZ]*)/g),m=>[m[1],...(m[2].trim()?m[2].trim().split(/\s+/).map(Number):[])])
const tone=(hex='#ffffff')=>[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16))
const mix=(f,k=.15)=>'#'+tone(f).map(a=>Math.round(255+(a-255)*k).toString(16).padStart(2,'0')).join('')
const gray=hex=>tone(hex).reduce((s,c,i)=>s+[.2126,.7152,.0722][i]*c,0)
const lum=hex=>tone(hex).reduce((s,c,i)=>s+[.2126,.7152,.0722][i]*(c<=10?c/3294.6:((c/255+.055)/1.055)**2.4),0)
const dark=hex=>lum(hex)<.18
function paint(c,opt,stroke=false){
 if(!c)return ''
 if(opt.ink==='original')return c
 const accent=opt.ink==='black'?'#161616':opt.accent
 if(stroke)return opt.ink==='black'?'#131313':mix(accent,.93)
 return gray(c)<70?accent:gray(c)>250?'#ffffff':opt.ink==='black'?'#ffffff':mix(accent,limit(1-gray(c)/255,.07,.25))
}
export function bounds(commands){
 const xs=[],ys=[]
 for(const it of commands)for(let i=1;i<it.length;i+=2){xs.push(it[i]);ys.push(it[i+1])}
 const x=Math.min(...xs),y=Math.min(...ys)
 return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y}
}
export const joinSteps=commands=>commands.map(([k,...p])=>k+p.map(num).join(' ')).join('')
function headPath(commands,start,sw,base){
 const pts=commands.filter(p=>p.length>1).map(p=>p.slice(-2))
 if(!start)pts.reverse()
 const [x,y]=pts[0],vec=pts.find(([a,b])=>Math.hypot(a-x,b-y)>.001)
 if(!vec)return ''
 const [dx,dy]=[vec[0]-x,vec[1]-y],len=Math.hypot(dx,dy)
 const k=Math.min(.82,Math.max(5.4*sw,base*.009)/len),u=k*dx,v=k*dy
 return joinSteps([['M',x,y],['L',x+u+.42*v,y+v-.42*u],['L',x+.84*u,y+.84*v],['L',x+u-.42*v,y+v+.42*u],['Z']])
}
const serif='"Times New Roman","Research Plate Serif","Noto Serif CJK SC","Source Han Serif SC","STSong","SimSun","Songti SC",serif'
const sans='Arial,"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif'
export const family=options=>options.face==='song'?serif:sans
const cjk=/[\u2e80-\u9fff\uf900-\ufaff\uff01-\uff60]/u
function weight(s){
 return Array.from(s).reduce((v,c)=>v+(cjk.test(c)?1.025:/[\s,.:;!|/ilI1]/.test(c)?.316:/[mwWM%&@]/.test(c)?.94:/[A-Z]/.test(c)?.717:/[0-9]/.test(c)?.57:/[a-z]/.test(c)?.536:.83),0)
}
const opening=/[（《〈“‘(［\[]$/u,closing=/^[，。、：；？、！％%）》”’：,.?!:;）\]]/u
function wrapText(text,cap,vert){
 if(vert)return Array.from(text.replace(/\s/g,''))
 const lines=[]
 for(const line of text.split('\n')){
  let s='',len=0
  for(const token of line.match(/[A-Za-z0-9+.%−–/_'-]+|\s+|./gu)||['']){
   const add=v=>{
    if(!s&&!v.trim())return
    const w=weight(v)
    if(s&&len+w>cap&&!closing.test(v)){
     const keep=opening.test(s)&&s.length>1?s.at(-1):''
     const cut=keep?s.slice(0,-1):s
     lines.push(cut.trim());s=keep;len=weight(s)
    }
    if(s||v.trim()){s+=v;len+=w}
   }
   if(weight(token)>cap&&token.length>24)Array.from(token).forEach(add)
   else add(token)
  }
  if(s.trim()&&s.trim().length===1&&cjk.test(s)&&lines.length&&lines.at(-1).length>2&&!line.includes('\n')&&line.endsWith(lines.at(-1)+s)){const last=lines.at(-1);s=last.at(-1)+s;lines[lines.length-1]=last.slice(0,-1)}
  if(s.trim())lines.push(s.trim())
 }
 return lines
}
function fitText(item,value,preferred,vertical){
 const {w,h}=item,sw=item.shape==='diamond'?.62:1,sh=item.shape==='diamond'?.58:1
 const maxW=sw*w-Math.min(w*.12,preferred*.82),maxH=sh*h-Math.min(h*.09,preferred*.51)
 const factor=vertical?1.08:1.235
 let size=Math.min(preferred,maxH/factor)
 if(!value)return {pt:size,lh:size*factor,lines:[],pad:(w-maxW)/2}
 if(vertical)size=Math.min(size,maxH/(Math.max(1,Array.from(value.replace(/\s/g,'')).length)*factor),maxW/1.08)
 let lines=[]
 for(let j=0;j<36;j++){
   const cap=maxW/(size*1.035)
   lines=wrapText(value,cap,vertical)
   const fw=Math.max(.01,...lines.map(weight))*size*1.035,fh=Math.max(1,lines.length)*size*factor
   if(fh<=maxH+.001&&fw<=maxW+.001)break
   const k=Math.min(maxH/fh,maxW/fw)
   size*=Math.min(.97,Math.max(j>27?0:.9,k))
 }
 return {pt:num(size),lh:num(size*factor),pad:num((w-maxW)/2),lines}
}
function baseSize(plate){
 const [, ,w,h]=plate.rect
 const a=plate.slots.map(b=>Math.min(b.h,b.w)).sort((a,b)=>a-b)
 const s=a[Math.floor(a.length*.55)]||w*.04
 return Math.min(Math.max(s*.485,w*.0176),w*.032,h*.048)
}
export function frameGeometry(plate,opt=baseStyle(),title=''){
 const [x,y,w,h]=plate.rect,b=baseSize(plate),m=num(Math.max(w*.028,b*1.08)),tall=opt.heading&&title?num(b*3.35):0
 const W=num(w+m*2),H=num(h+m*2+tall),dx=m-x,dy=m-y+tall
 const paths=[]
 for(const [index,a] of plate.paths.entries()){
  const f=paint(a.f,opt),s=paint(a.s,opt,true)
  const sw=s?num(Math.max(a.w||0,w*(opt.ink==='black'?.00134:.00106))*opt.lines):0
  const commands=pathSteps(a.d).map(([k,...p])=>[k,...p.map((r,j)=>num(r+(j%2?dy:dx)))])
  const path={d:joinSteps(commands),sw,s,f,dash:a.dash||null,idx:index,head:a.head,tail:a.tail}
  paths.push(path)
  for(const flag of ['head','tail'])if(a[flag]&&s){
   const d=headPath(commands,flag==='tail',sw,w)
   if(d)paths.push({d,sw:0,s:'',f:s,idx:index,arrow:flag})
  }
 }
 return {W,H,dx,dy,b,paths,m,tall}
}
export function plateScene(plate,study,draft,edits={},opts={},empty=false){
 const opt={...baseStyle(),...opts},g=frameGeometry(plate,opt,study.title)
 const {W,H,dx,dy,b,m,tall}=g
 const cells=[],texts=[],warnings=[]
 const en=study.lang==='en',unit=opt.mm*72/25.4/W
 function label(rect,text,maxSize,bold=false,bg='#ffffff',vertical=false){
  const rotate=vertical&&/^[\x20-\x7e\n\u00a0-\u00ff]+$/.test(text)&&rect.h>rect.w*1.6
  const block=rotate?{...rect,x:rect.x+(rect.w-rect.h)/2,y:rect.y+(rect.h-rect.w)/2,w:rect.h,h:rect.w}:rect
  const fit=fitText(block,text,maxSize,vertical&&!rotate)
  const color=dark(bg)?'#ffffff':opt.ink==='original'||opt.ink==='black'?'#111111':'#162034'
  const q={...block,...fit,value:text,rotate:rotate?-90:0,color,bold,serif:opt.face==='song',vertical:'center',align:'center',family:family(opt)}
  texts.push(q)
  return q
 }
 if(tall&&!empty)label({id:'title',x:m,y:m/3,w:W-2*m,h:tall},study.title,b*1.34,true)
 for(const [idx,box]of plate.slots.entries()){
   const cell=draft.cells[idx],id=box.id,key=cell.role
   const edited=Object.hasOwn(edits,id),value=empty?'':tidy(edited?edits[id]:cell.text)
   const isHeading=/^(?:[A-Z]|[a-fz]H)$/.test(key)
   const bg=paint(box.bg||'#ffffff',opt)
   const rect={id,x:num(box.x+dx),y:num(box.y+dy),w:box.w,h:box.h,shape:box.shape}
   const dst={...cell,...rect,value,idx,edited,from:value?edited?'edited':cell.from:'blank',bg}
   cells.push(dst)
   if(!value)continue
   const large=/^[HJKLT]$/.test(key),size=b*opt.font*(large?1.065:1)
   const item=label(rect,value,size,isHeading&&opt.face==='sans',bg,!!box.vert)
   dst.font=num(unit*item.pt)
   if(item.pt<.72*b||dst.font<5)warnings.push({id,pt:dst.font,idx,critical:dst.font<3.5})
 }
 for(const b0 of plate.fixed||[])label({...b0,x:b0.x+dx,y:b0.y+dy},b0.text,b)
 return {...g,plate,study,title:study.title,options:opt,mm:opt.mm,pt:unit,empty,texts,cells,warnings,en}
}
const pathMarkup=p=>`<path d="${p.d}" fill="${p.f||'none'}"${p.s?` stroke="${p.s}" stroke-width="${p.sw}"${p.dash?` stroke-dasharray="${p.dash.join(' ')}"`:''}`:''}/>`
function lineMarkup(q){
 const center=num(q.x+q.w/2),y0=q.y+(q.h-q.lines.length*q.lh)/2+.5*q.lh+q.pt*.341
 const transform=q.rotate?` transform="rotate(${q.rotate} ${center} ${num(q.y+q.h/2)})"`:''
 return `<text data-cell="${q.id}" text-anchor="middle" font-size="${q.pt}" font-family="${h(q.family)}" font-weight="${q.bold?'700':'400'}" fill="${q.color}"${transform}>${q.lines.map((v,i)=>`<tspan x="${center}" y="${num(y0+q.lh*i)}">${h(v)}</tspan>`).join('')}</text>`
}
export function plateSvg(scene,edit=false,active='',compact=false){
 const {W,H,mm,study,plate,cells,paths,texts}=scene
 const handles=edit?cells.map(b=>`<rect class="rp-box${b.id===active?' rp-current':''}${!b.value?' rp-vacant':''}" role="button" tabindex="0" aria-label="${h((b.idx+1)+' · '+(b.value||b.label))}" data-slot="${b.id}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" stroke="transparent" fill="transparent"><title>${h(b.value||b.label)}</title></rect>`).join(''):''
 const size=compact?'':` width="${mm}mm" height="${num(H*mm/W)}mm"`
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"${size} role="${edit?'group':'img'}" aria-label="${h(study.title)}"><title>${h(study.title)}</title><rect width="${W}" height="${H}" fill="#fff"/><g stroke-linejoin="round" stroke-linecap="round" fill-rule="evenodd">${paths.map(pathMarkup).join('')}</g>${texts.map(lineMarkup).join('')}${handles}</svg>`
}
const thumbs=new WeakMap()
export function thumbnail(plate){
 if(thumbs.has(plate))return thumbs.get(plate)
 const g=frameGeometry(plate,{...baseStyle(),lines:2.1})
 // Text-free previews show the actual original structure at library scale.
 const svg=`<svg viewBox="0 0 ${g.W} ${g.H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g stroke-linejoin="round" stroke-linecap="round">${g.paths.map(pathMarkup).join('')}</g></svg>`
 thumbs.set(plate,svg);return svg
}
