import {t,h,english} from './labkit.mjs?v=e0e05098b7eaa4'
export const sources={
 gbd:['GBD 2021 · Lancet Neurology','https://pubmed.ncbi.nlm.nih.gov/39304265/'],
 gather:['WHO · GATHER','https://data.who.int/about/data/gather'],
 estimate:['IHME · GBD Results','https://vizhub.healthdata.org/gbd-results/'],
 aapc:['Clegg et al. · Statistics in Medicine','https://pmc.ncbi.nlm.nih.gov/articles/PMC2843083/'],
 demo:['GBD 2023 · BMJ Global Health','https://gh.bmj.com/content/11/6/e023674'],
 decomposition:['GBD 2023 · Decomposition','https://pmc.ncbi.nlm.nih.gov/articles/PMC13770675/'],
 equity:['WHO · HEAT','https://www.who.int/data/inequality-monitor/tools-resources/statistical_codes'],
 equitycode:['WHO · healthequal','https://github.com/WHOequity/healthequal'],
 world:['World Bank · SH.DYN.MORT','https://data.worldbank.org/indicator/SH.DYN.MORT'],
 euroPop:['Eurostat · demo_pjan','https://ec.europa.eu/eurostat/databrowser/view/demo_pjan/default/table?lang=en'],
 euroMort:['Eurostat · demo_magec','https://ec.europa.eu/eurostat/databrowser/view/demo_magec/default/table?lang=en'],
 euroStd:['Eurostat · ESP 2013','https://ec.europa.eu/eurostat/documents/3859598/5926869/KS-RA-13-028-EN.PDF'],
 euroPolicy:['Eurostat · Reuse','https://ec.europa.eu/eurostat/help/copyright-notice'],
 spatial:['PySAL · ESDA','https://pysal.org/esda/stable/'],
 python:['statsmodels','https://www.statsmodels.org/stable/'],
 qci:['QCI · Global Burden of Disease','https://pubmed.ncbi.nlm.nih.gov/?term=%22quality+of+care+index%22+principal+component+analysis+GBD']
}
export const links=keys=>[...new Set(keys)].map(k=>`<a href="${h(sources[k][1])}" target="_blank" rel="noopener noreferrer">${h(sources[k][0])} ↗</a>`).join('')
export function guide(){
 const q=t('每地区每年一行，含 deaths、incidence、prevalence、dalys、ylls、ylds 六类同口径计数。也支持同一口径的 Number 长表。','Use six matched counts per location-year (deaths, incidence, prevalence, dalys, ylls, ylds) or a single-stratum Number table.')
 return {
 trend:[t('变化趋势','Time trends'),'EAPC · APC · AAPC',
 t('按年度拟合率的变化，查找斜率转折。可从人群健康长表直接带入。','Model annual changes in rates and examine changes in slope. You can continue from the population health explorer.'),
 t('每个地区至少 6 个连续年份的正值率。可选填成对的 lower 和 upper。','At least six consecutive years of positive rates per location. Optionally include both lower and upper.'),
 t('对正值率的自然对数拟合单斜率和连续折线。可预先指定断点或以 BIC 搜索，自动搜索对每个断点额外计入一个位置参数。各段按时长加权对数斜率得到 AAPC，区间使用斜率线性组合的完整协方差、Bartlett HAC 和 t 分位数。跨地区 EAPC 检验按 BH 校正。','Single-slope and continuous segmented regressions use log rates. Breaks are prespecified or selected by BIC, counting estimated break positions as parameters. AAPC is based on duration-weighted log slopes with the full slope covariance, Bartlett HAC and t quantiles. Regional EAPC tests use BH correction.'),
 t('分段区间以选定断点为条件，未传播选模误差和 源数据抽样误差。该实现与 NCI Joinpoint 的置换选模不同。','Intervals condition on selected knots and omit model-selection and source draw uncertainty. This is distinct from NCI Joinpoint permutation selection.'),['aapc','gbd']],
 ages:[t('年龄标化与分解','Standardisation & decomposition'),'ASR · Das Gupta',
 t('把首末年总量变化分成人口规模、年龄结构和年龄别率三项。','Separate changes in total burden into population size, age structure and age-specific rates.'),
 t('按地区、年、年龄组准备计数或年龄别率，另需 population 和 std_weight。可分表导入。请勿混入全年龄或标化汇总行。','Supply counts or age-specific rates by location, year and age band, as well as population and std_weight. Separate reference files are supported. Exclude aggregate rows.'),
 t('直接标化率为各年龄别率与归一化标准人口权重的内积。将总量写成人口规模乘以各年龄比例和年龄别率的加权和，逐年龄遍历三因素的六个替换次序，对边际贡献取均值，并逐项核对加和误差。','Direct age standardisation uses a common normalised population standard. Total counts equal population size multiplied by the sum of age shares times age-specific rates. For each age band we average marginal contributions across six possible substitution orders and verify additivity.'),
 t('贡献可为负或超过 100%。净变化接近零时不显示百分比。局部年龄范围的标化率只能在该范围比较。示例使用 ESP 2013，分析人群数据时请使用研究方案指定的标准人口。','Contributions may be negative or exceed 100%. Percentages are omitted near zero net change. Partial age ranges yield restricted rates. The example uses ESP 2013. Supply the standard population specified by your protocol.'),['decomposition','demo','euroStd']],
 equity:[t('健康不平等','Health inequality'),'SII · RII · RCI',
 t('比较各年份的绝对差距、相对差距和集中曲线，支持固定末年排序。','Compare absolute and relative inequality and concentration curves, optionally fixing the ranking at the final year.'),
 t('每地区每年需要非负结局、人口和有序指标（如 SDI）。同一表内不要混合国家与大区。','Provide one non-negative outcome, population and ordered indicator (e.g. SDI) per location-year. Do not mix countries with aggregate regions.'),
 t('按排序变量升序，用人口占比区间中点作秩，同值地区使用合并中点。人口加权线性斜率为 SII，两端拟合值之比为 RII，相对集中指数 RCI 等于加权秩协方差的两倍除以加权均值。端点按地区自助抽样，平衡面板对端点差值配对抽样。','Population midpoint ranks increase with the ordering variable and pool ties. SII is the population-weighted linear slope, RII the ratio of fitted endpoints, and RCI twice the weighted outcome-rank covariance divided by the weighted mean. Location bootstraps are paired for changes on a balanced panel.'),
 t('RCI 为 −1 至 1 的尺度。正号表示较高排序地区集中了较大份额。端点拟合非正时请检查线性假设。区间描述地区重抽样波动，不等同于原始估计的不确定区间。','RCI uses the −1 to 1 scale. A positive sign indicates concentration among higher-ranked locations. Check linearity for non-positive fitted endpoints. Intervals describe resampling of locations, separate from source uncertainty.'),['equity','equitycode']],
 valid:[t('QCI 外部效度','QCI external validity'),'PCA · Bootstrap',
 t('比较双主成分与 PC1 对同一外部效标的相关性，并检查单个地区的影响。','Compare the two-component and PC1 indices on matched external criteria and inspect individual location influence.'),
 q+' '+t('另需 HAQI、UHC、SSCI 等效标。可改用预先计算的 qci 与 pc1_qci。','Add criteria such as HAQI, UHC or SSCI. Precomputed qci and pc1_qci are also supported.'),
 t('校准时按全期标准化四个比值，按 MIR 载荷为负定向并以解释方差加权 PC1 和 PC2。计算末年 Spearman 及 Pearson 相关，在配对地区上比较相关系数差，按地区自助抽样、逐国剔除并分方法作 BH 校正。以整条地区轨迹为单位置换两量表，使用双侧 KS 距离。','For calibration four ratios are standardised over the panel, PC1 and PC2 are oriented to negative MIR loadings and weighted by explained variance. Endpoint Spearman and Pearson correlations use a paired location bootstrap for differences, leave-one-location-out checks and within-method BH adjustment. Whole trajectories are exchanged for a two-sided KS distance.'),
 t('KS 只比较分布。区间以拟合好的量表为条件。效度需结合预先指定的独立效标判断。','KS compares distributions only. Intervals condition on fitted scales. Consider prespecified independent criteria when assessing validity.'),['qci','python']],
 space:[t('空间聚集迁移','Spatial transitions'),'Moran’s I · LISA',
 t('在同一张邻接图上比较两个年份，查看持续、新出现和消退的聚集。','Compare two years on a common neighbour graph and identify persistent, emerging and resolving clusters.'),
 t('两个端点均需地区估计，优先使用 ISO3 三字母代码。支持率或 QCI。','Estimates are required at both endpoints. Prefer three-letter ISO codes. Rates and QCI are supported.'),
 t('先取两端点共同的地区，剔除孤立单元，再对 Queen 邻接权重作行标准化。计算全局 Moran’s I 和条件置换 LISA，端点内作 BH 校正，以 q < 0.05 定义显著类别。','Intersect locations, remove isolates and row-standardise the Queen adjacency matrix. Compute global Moran’s I and conditionally permuted local statistics, with BH correction per endpoint and q < 0.05 for local classes.'),
 t('同一类别在两个端点都显著才记为持续聚集。迁移表是描述性比较，应对边界与邻接定义做敏感性分析。','Persistence requires the same significant class at both endpoints. Transitions are descriptive. Assess sensitivity to boundaries and neighbour definitions.'),['spatial']],
 system:[t('卫生系统与解释模型','Health-system models'),'HC3 · ΔR² · FWL',
 t('固定完整样本，评估卫生系统变量在 SDI 之外的增量解释度。','Compare added explanatory value beyond SDI on a common complete sample.'),
 t('末年每地区一行，提供 SDI、结局和 1–9 个解释变量。也可用六类计数现场校准 QCI。','One record per location at the endpoint, with SDI, outcome and 1–9 additional predictors. QCI may be calibrated from counts.'),
 t('对共同样本标准化后，依次拟合仅含 SDI、逐一加入附加变量及联合模型。报告 HC3 标准误、调整 R² 的增量、AIC 和 BIC。使用残差回归复核逐变量系数，并对附加变量检验作 BH 校正。','Standardise the common complete sample and fit SDI-only, one-at-a-time and joint models. Report HC3 uncertainty, changes in adjusted R², AIC and BIC. Check single additions by residualisation and apply BH correction across their tests.'),
 t('联合模型同时遇到 SSCI 和 UHC 时省去 SSCI。各结果均为地区层面关联，不支持个体因果推断。','SSCI is omitted from the joint specification when UHC is included. Ecological associations do not establish individual causation.'),['python']],
 mismatch:[t('风险与质量差距','Risk–quality gaps'),'SEV · DALY',
 t('按人口聚合多类风险率，观察高风险和低质量的空间错位。','Aggregate risk rates by population to describe regional differences between risk and quality.'),
 t('末年提供人口、0–100 服务质量分数和相同单位的归因率。可选 region 进行大区聚合。','Supply final-year populations, 0–100 quality scores and attributable rates in the same units. Add region for aggregation.'),
 t('按人口加权各项风险归因率和质量分数。对当次分析内地区的风险率之和作 0–100 极差变换，减去质量分数得到描述性差值。','Population-weight rates and quality. Min-max scale the regional sum of rates to 0–100 within this analysis and subtract quality.'),
 t('各种风险可能重叠，不得解释为联合可预防负担、因果效应或临床评分。跨病种比较需另行统一标度。','Risks overlap. Do not interpret the sum as joint preventable burden, causal effect or a clinical score. A common scale is needed for cross-disease comparisons.'),['gbd']],
 draws:[t('抽样不确定性','Draw uncertainty'),'Δ · 95% UI',
 t('用可配对的抽样传播端点变化和相对变化的不确定性。','Propagate matched draw-level uncertainty through absolute and relative change.'),
 t('至少 100 个有共同编号的联合抽样。支持 draw、val 长表和 draw_0… 宽表。仅有 lower、upper 时请回到趋势分析。','Supply at least 100 aligned joint draws in long (draw, val) or wide (draw_0…) format. With marginal bounds alone, use the trend tool.'),
 t('按地区和 draw 编号匹配首末年，在抽样内计算差和百分比变化，报告均值、中位数及 2.5% 和 97.5% 分位点。另列两均值之比计算的百分比变化。','Pair endpoints by location and draw ID. Compute within-draw differences and percentage changes, then summarise the mean, median and 2.5th and 97.5th percentiles. Percentage change of means is shown separately.'),
 t('只有联合抽样可配对。若首年含零则不估计该地区的抽样相对变化。原始上下限不会被反推成抽样。','Only jointly generated draws may be paired. Any zero baseline prevents a distribution of relative changes for that location. No draws are imputed from bounds.'),['gbd']],
 panel:[t('国家年度面板','Longitudinal panel'),'Cluster SE · FE',
 t('比较随时间变化的差距，使用地区聚类标准误和双向固定效应。','Examine change over time with location-clustered uncertainty and two-way fixed effects.'),
 t('至少 10 个资料完整的地区和 4 个年份，提供 SDI、结局、连续风险指标。','Provide SDI, outcome and a time-varying risk measure for 10+ complete locations and 4+ years.'),
 t('在平衡面板上以起止年份中点居中，采用末年 SDI 和时变风险量，纳入时间交互项。对合并模型与按地区和年份双向去均值的固定效应模型作地区聚类 CR1 校正，采用地区数减一的 t 自由度。','Use a balanced panel with time centred at the range midpoint, fixed endpoint SDI, changing risk and time interactions. Pooled and double-demeaned two-way fixed-effects results use location-clustered CR1 and t inference with clusters minus one degrees of freedom.'),
 t('固定变项会被地区效应吸收，年份主效应由时间效应吸收。聚类数量少时区间需谨慎。','Fixed covariates and year main effects are absorbed by fixed effects. Intervals require caution with few clusters.'),['python']]
 }
}
export function origin(source,method){
 return source==='eurostat'?t('Eurostat · 全因死亡与相邻两年 1 月 1 日平均人口，ESP 2013。数据经整理。','Eurostat · all-cause deaths, mean of adjacent January populations and ESP 2013. Adapted data.'):source==='wdi'?t('世界银行 WDI · UN IGME 儿童死亡率，每千活产。','World Bank WDI · UN IGME child mortality per 1,000 live births.'):source==='simulation'?t('模拟数据，仅供演示，不可用作论文结果。','Simulated data for practice. Do not use as research findings.'):t('用户导入，使用前请核验来源、版本与授权。','User-supplied. Verify provenance, release and permissions.')
}
export const sourceLinks=(type,method)=>[...guide()[method][6],...type==='eurostat'?['euroMort','euroPop','euroStd','euroPolicy']:type==='wdi'?['world']:[], 'estimate','gather']
