import {english,t,n,h,table} from './labkit.mjs?v=e268544052fa96'
const names={
 trends:'全期趋势',segments:'分段斜率',annual:'年度估计与拟合',selection:'选模依据',components:'变化分解',standard_rates:'标化率与粗率',age_effects:'各年龄贡献',age_audit:'标化明细',orders:'六种替换顺序',
 inequality:'年度梯度',resampling:'地区自助法区间',ranked:'地区排序',concentration:'集中曲线数据',validation:'效度比较',permutation:'配对置换',matches:'效标配对',leave_out:'逐地区排除',strata:'末年效标分层',qci:'QCI 全期明细',
 global_moran:'全局 Moran’s I',transitions:'时空分类',flow:'类别迁移矩阵',local_lisa:'LISA 及局部检验',excluded:'排除项',comparison:'模型比较',coefficients:'HC3 系数',residuals:'偏回归散点',matched:'完整样本',
 gaps:'区域差值',risk_profile:'各风险加权率',draw_intervals:'抽样分布及 95% UI',draw_check:'配对样本检查',panel_models:'聚类校正模型',quintiles:'固定分组趋势',
 location:'地区',locations:'地区数',year:'年份',years:'年份数',periods:'时点数',method:'方法',model:'模型',models:'模型数',age:'年龄',start:'起始年',end:'终止年',sex:'性别',metric:'度量',cause:'病因',rei:'风险因素',release:'数据版本',scenario:'情景',level:'地理层级',
 n:'样本数',baseline:'起点值',final:'终点值',change_pct:'变化 %',ci_low:'95% CI 下限',ci_high:'95% CI 上限',lower_ui:'95% UI 下限',upper_ui:'95% UI 上限',aapc_low:'AAPC 下限',aapc_high:'AAPC 上限',knots:'断点',breaks:'断点数',chosen:'入选',lower:'来源下限',upper:'来源上限',estimate:'估计值',fitted:'分段拟合',single:'单斜率拟合',lag:'滞后阶数',source_bounds:'带源区间行数',
 net:'净变化',ageing:'年龄结构',growth:'人口增长',rate:'年龄别率',growth_pct:'增长贡献 %',ageing_pct:'结构贡献 %',rate_pct:'率贡献 %',residual:'加和误差',unit:'率的基数',age_bands:'年龄组数',max_error:'最大加和误差',full_age_range:'完整年龄范围',source:'输入类型',standard:'标准',asr_term:'标化率贡献',order:'替换顺序',population:'人口',number:'总量',crude:'粗率',weight:'标准权重',pop_share:'人口占比',
 mean:'均值',median:'中位数',rank:'排序变量',fitted_low:'秩 0 拟合值',fitted_high:'秩 1 拟合值',period:'期间',measure:'指标',valid:'有效抽样',ridit:'中点秩',share:'累计指标份额',pop:'累计人口份额',common:'共同样本',
 criterion:'效标',criteria:'效标数',weighted:'双主成分',delta:'差值',boot:'自助抽样次数',p:'P 值',fdr:'BH 调整 P',max_loo_shift:'最大剔除偏移',reversed:'反向 PC2 相关',omitted:'剔除地区',shift:'偏移',pairs:'配对数',permutations:'置换次数',resamples:'重抽样次数',
 moran:'Moran’s I',isolates:'孤立数',baseline_cluster:'首年类别',final_cluster:'末年类别',trajectory:'迁移类型',baseline_q:'首年 q',final_q:'末年 q',persistent:'持续聚集',local_i:'局部 I',cluster:'类别',quadrant:'象限',neighbors:'相邻数',reason:'原因',
 term:'参数项',beta:'系数',se:'标准误',r2:'R²',adj_r2:'调整 R²',delta_adj:'调整 R² 增量',partial_r:'偏相关',crude_r:'未调整相关',fwl_beta:'FWL 系数',factor:'风险因素',weighted_rate:'人口加权率',region:'大区',regions:'大区数',quality:'质量分数',sum_rates:'归因率之和',scale:'标度',gap:'差值',risks:'风险数',
 min_pairs:'最少配对数',baseline_zeros:'首年零值数',pr_increase:'上升抽样比例',percent_change_of_means:'均值变化 %',omitted_percent:'相对变化未估地区',quintile:'五分组',average:'均值',centre:'中心年份',pooled_r2:'合并 R²',within_r2:'组内 R²',risk:'风险变量',val:'估计值',draw:'抽样编号'
}
const caps='iso3 sdi rci sii rii eapc apc aapc asr haqi uhc ssci pc1 ks bic aic'.split(' ')
const en={eapc:'EAPC',ci_low:'95% CI lower',ci_high:'95% CI upper',lower_ui:'95% UI lower',upper_ui:'95% UI upper',moran:'Moran’s I',adj_r2:'Adjusted R²',delta_adj:'Δ adjusted R²',r2:'R²',fdr:'BH-adjusted P',qci:'QCI series',global_moran:'Global Moran’s I',local_lisa:'Local associations',pr_increase:'Fraction increased',source_bounds:'Rows with bounds',lag:'HAC lags'}
export function word(k){
 if(caps.includes(k))return String(k).toUpperCase()
 if(!english()&&Object.hasOwn(names,k))return names[k]
 return Object.hasOwn(en,k)?en[k]:String(k).replaceAll('_',' ').replace(/^./,v=>v.toUpperCase())
}
export function fmt(x){
 if(x==null)return '—'
 if(typeof x==='boolean')return x?t('是','Yes'):t('否','No')
 if(typeof x!=='number')return x
 if(Number.isInteger(x))return String(x)
 return n(x,Math.abs(x)<.01?5:Math.abs(x)>1000?2:4)
}
const priority='location iso3 region year period measure criterion method model term age group start end n baseline final net growth ageing rate growth_pct ageing_pct rate_pct residual estimate eapc apc ci_low ci_high aapc aapc_low aapc_high weighted pc1 delta lower_ui upper_ui p fdr'.split(' ')
export const columns=rows=>Array.from(new Set(rows.flatMap(r=>Object.keys(r)))).sort((a,b)=>(priority.includes(a)?priority.indexOf(a):100)-(priority.includes(b)?priority.indexOf(b):100))
export function resultTable(rows,skip,limit=20){
 const fields=columns(rows.slice(0,250))
 return table(fields.map(word),rows.slice(skip,skip+limit).map(r=>fields.map(k=>fmt(r[k]))))
}
export function checklist(d,m){
 return [
  [t('研究范围','Scope'),[m.description,d.start+'–'+d.end,Object.entries(d.parameters.filters||{}).map(([key,v])=>word(key)+' '+v).join(' · ')].filter(Boolean).join(' · ')],
  [t('来源、版本和使用许可','Source, version and terms'),m.release],
  [t('地理层级与剔除理由','Geographic units and exclusions'),m.exclusions],
  [t('计量单位、分母与标化','Units, denominators and standard'),m.unit+(m.standard?' · '+m.standard:'')],
  [t('选择方法的理由和敏感性分析','Method choice and sensitivity checks'),m.sensitivity],
  [t('区间与不确定性来源','Uncertainty sources'),m.uncertainty],
  [t('可复用数据、代码与共享范围','Data, code and permitted sharing'),m.availability],
  [t('局限与偏倚','Limitations and biases'),m.limits]
 ]
}
