import {locale,dec as f,pct,extent,describe,finite,direction,interval,readNote as note,figureGuide} from './figure-reading.mjs?v=4f315cf3fdc053'
export function populationGuide(d,key,caption,label,limit){
 const t=locale(),a=d.tables,z=d.stats||{},m=d.method
 const span=d.start+'–'+d.end
 const ci=(v,k='beta')=>({est:v?.[k],lo:v?.ci_low,hi:v?.ci_high})
 const lim=limit+' '+t('仅可作地区层面的解释。','Interpret at population level only.')
 const guide=(name,read,result,values=[],cap=caption)=>note(name,cap,read,result,lim,values)
 const line=(rows,k)=>f(rows.at(0)?.[k])+' → '+f(rows.at(-1)?.[k])
 let one,two
 if(m==='trend'){
    const q=a.trends.find(p=>p.location===key)
    const all=a.annual.filter(p=>p.location===key),r=a.segments.filter(p=>p.location===key)
    const b={est:q.aapc,lo:q.aapc_low,hi:q.aapc_high}
    one=guide(t('拟合趋势','Fitted trend')+' · '+key,span+'   '+line(all,'estimate')+'   '+t('分段数 ','segments ')+r.length+'.',
        q.knots?t('模型选择的年度转折位于 ','Selected break years ')+q.knots+t('。断点需结合数据口径核查。','. Check for reporting changes.'):t('所示方案没有选出内部断点。','This specification selected no interior break.'),all.slice(0,50).map(r=>[r.year,f(r.estimate,4),f(r.fitted,4)]))
    two=guide(t('年度变化率','Annual change'),'AAPC (%) = '+interval(b)+'   EAPC (%) = '+interval(ci(q,'eapc'))+'.',t('就 AAPC 而言，','For AAPC, ')+direction(t,b),r.map(p=>[p.start+'–'+p.end,'APC (%)',interval(ci(p,'apc'))]))
 }else if(m==='ages'){
    const q=a.components.find(v=>v.location===key),rows=a.standard_rates.filter(v=>v.location===key)
    one=guide(t('年龄标化率','Age-standardized rates')+' · '+key,span+'   ASR '+line(rows,'asr')+'   '+t('粗率 ','crude ')+line(rows,'crude')+'.',t('粗率同时受人口年龄结构影响，标化率便于在相同标准人口下比较。','Crude rates vary with age composition. Standardised rates share a population standard.'),rows.slice(0,40).map(z=>[z.year,f(z.asr),f(z.crude)]))
    two=guide(t('数量变化分解','Change in counts'),t('人口规模 ','Population size ')+f(q.growth)+t('，年龄结构 ',', age structure ')+f(q.ageing)+t('，年龄别率 ',', age-specific rates ')+f(q.rate)+'.',
    t('三项合计的净变化为 ','Net change ')+f(q.net)+t('，正负项可互相抵消。',', allowing for opposing components.'),['growth','ageing','rate','net'].map(k=>[k,f(q[k],5)]))
 }else if(m==='equity'){
    const q=a.inequality.at(-1)
    one=guide(t('不平等斜率','Inequality slope'),q.year+'  SII = '+f(q.sii)+'   RII = '+f(q.rii)+'   n = '+q.n+'.',
    t('SII 为沿人口秩从低端到高端的拟合绝对差。方向取决于秩定义及指标含义。','SII measures the fitted absolute difference across population rank. Check the ranking and outcome orientation.'),[['SII',f(q.sii)],['RII',f(q.rii)]])
    two=guide(t('集中曲线','Concentration curve'),q.year+'   RCI = '+f(q.rci)+'.',
    t('集中指数接近零表示整体相对偏离较小，但局部差异仍可能存在。','A near-zero concentration index can coexist with local differences.'),a.inequality.map(r=>[r.year,'RCI',f(r.rci)]))
 }else if(m==='valid'){
    const q=a.validation.find(r=>r.criterion===key&&r.method==='Spearman')
    one=guide(t('外部效标','External criterion')+' · '+key,'n = '+q.n+'  Spearman ρ = '+f(q.weighted)+'.',t('相关系数描述效标与双主成分评分的地区排序一致性。','Correlation reflects location-level rank agreement with the weighted score.'),a.validation.filter(p=>p.criterion===key).map(p=>[p.method,f(p.weighted)]))
    two=guide(t('相关系数差','Correlation difference'),key+' · Spearman Δρ (95% CI) = '+interval(ci(q,'delta'))+'.',direction(t,ci(q,'delta')),a.validation.map(p=>[p.criterion,p.method,interval(ci(p,'delta'))]))
 }else if(m==='space'){
    const all=a.flow.reduce((n,q)=>n+q.n,0),same=a.flow.filter(q=>q.baseline_cluster===q.final_cluster).reduce((n,q)=>n+q.n,0)
    one=guide(t('聚集类别迁移','Cluster transitions'),t('同类地区 ','Unchanged labels ')+same+' / '+all+t('，包含两期均未检出聚集的地区。',', including NS at both times.'),t('迁移是两次局部检验标签的变化，不能直接解释为真实扩散。','A change of local test labels cannot by itself identify diffusion.'),a.flow.map(q=>[q.baseline_cluster+' → '+q.final_cluster,q.n]))
    const n=a.transitions.filter(q=>q.final>q.baseline).length
    two=guide(t('共同地区的变化','Matched endpoints'),t('有 ','In ')+n+' / '+a.transitions.length+t(' 个地区末年点估计高于基线。',' locations the final estimate exceeds baseline.'),
    t('全局 Moran’s I 分别为 ','Global Moran’s I ')+a.global_moran.map(q=>q.year+' ('+f(q.moran)+')').join(' · ')+'.',a.global_moran.map(q=>[q.year,f(q.moran)]))
 }else if(m==='system'){
    const q=a.comparison.find(v=>v.model==='SDI + '+key),b=a.coefficients.find(p=>p.model===q.model&&p.term===key)
    one=guide(t('偏相关','Partial association')+' · '+key,'n = '+q.n+'   r = '+f(q.partial_r)+'.',t('剔除线性 SDI 关系后的地区关联仍可能存在残余混杂。','Residual confounding may remain after linear SDI adjustment.'),[[key,f(q.partial_r)]])
    two=guide(t('逐个纳入的模型','Individual models'),key+'   β (95% CI) = '+interval(ci(b))+'.',direction(t,ci(b)),a.coefficients.filter(p=>p.term!=='SDI'&&p.model==='SDI + '+p.term).map(p=>[p.term,interval(ci(p))]))
 }else if(m==='mismatch'){
    const b=a.gaps.slice((+key-1)*12,+key*12)
    one=guide(t('风险与服务质量','Risk and service quality'),'n = '+a.gaps.length+'   '+t('质量分范围 ','quality range ')+extent(a.gaps.map(r=>r.quality))+'.',t('参考线表示两个量表数值相同。','The line represents equality of the two scores.'))
    two=guide(t('区域差值','Regional gaps'),t('本页差值范围 ','Displayed differences ')+extent(b.map(p=>p.gap))+'.',t('正差表示风险标度高于质量分数，不表示可避免病例数。','A positive gap places scaled risk above quality. It does not count avoidable cases.'),b.map(q=>[q.region,f(q.gap)]))
 }else if(m==='draws'){
    const selected=a.draw_check.slice((+key-1)*12,+key*12).map(p=>p.location)
    const pick=(key,title)=>{
       const r=a.draw_intervals.filter(q=>q.measure===key&&selected.includes(q.location))
       const n=r.filter(q=>q.lower_ui<=0&&q.upper_ui>=0).length
       return guide(title,t('本页面板含 ','Shown locations ')+r.length+t(' 个地区，抽样均值范围 ',', range of draw means ')+extent(r.map(q=>q.mean))+'.',
       key==='delta'?n+t(' 个地区的变化 95% 不确定区间覆盖零。',' intervals for change include zero.'):t('区间概括各地末年抽样值的离散程度。','Intervals describe the dispersion of final-year draws.'),r.map(q=>[q.location,interval({est:q.mean,lo:q.lower_ui,hi:q.upper_ui})]))
    }
    one=pick('final',t('末年水平','Final year'))
    two=pick('delta',t('配对变化','Paired changes'))
 }else{
    const groups=Array.from(new Set(a.quintiles.map(p=>p.quintile)))
    one=guide(t('SDI 五分组','SDI quintiles'),span+t('，分组均值范围 ',', range of group means ')+extent(a.quintiles.map(q=>q.average))+'.',t('每个地区等权，分组由末年 SDI 决定。','Locations are equally weighted and grouped using endpoint SDI.'),groups.map(k=>['Q'+k,line(a.quintiles.filter(q=>q.quintile===k),'average')]))
    const first=a.panel_models.find(z=>z.model!=='pooled')
    two=guide(t('面板回归','Panel models'),first?'FE · '+first.term+'   β (95% CI) = '+interval(ci(first))+'.':t('无可估计固定效应。','No fixed effect estimated.'),t('双向固定效应关注同一地区随时间的变化，仍可能存在时变混杂。','Two-way fixed effects use within-location changes. Time-varying confounding may remain.'),a.panel_models.map(z=>[z.model,z.term,interval(ci(z))]))
 }
 const summary=note(label,caption,one.read+' '+two.read,one.conclusion+' '+two.conclusion,lim)
 return figureGuide([summary,one,two],{overview:true,sim:d.source?.source==='simulation'})
}
