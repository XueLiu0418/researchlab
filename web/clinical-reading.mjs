import {locale,dec as f,pct,finite,describe,extent,direction,interval,readNote,figureGuide} from './figure-reading.mjs?v=177c2bbdd63b0f'
const tab=(a,b,c,d=[],title='')=>({read:a,conclusion:b,limit:c,evidence:d,title})
const group=k=>'G'+(k+1)
function output(fig,v,d,overview,panels,warning='',title=''){
 const t=locale(fig.lang)
 const opts={lang:fig.lang,sim:['rct','seq','follow','peri','panel','wide'].includes(d.source),warning,overview:true}
 const sub=fig.panels.map((p,i)=>{
    const a=panels[i]||overview
    const title=a.title||p.label
    return {...a,title,tab:p.label.startsWith('Panel ')?p.label:title,caption:p.caption||a.cap||title}
 })
 const chosen=/^panel(\d+)$/.exec(v.layout||'')
 if(chosen&&sub[+chosen[1]]){
    opts.overview=false
    return figureGuide(sub[+chosen[1]],opts)
 }
 const main={...overview,title:fig.title,caption:fig.caption||title||fig.title}
 return figureGuide([main,...sub],opts)
}
function change(t,d,name='x',standard=false){
 const a=d.profile[0],z=d.profile.at(-1),y='m'+name,n='n'+name
 const diff=z[y]-a[y],stat=standard?(a['sd'+name]>0?f(diff/a['sd'+name])+' SD':'—'):f(diff)
 const field=d[name+'Label']
 const msg=standard?field+t(' 在末次较基线变化 ',' changed from baseline to last wave by ')+stat:field+t(' 观测均值 ',' means ')+f(a[y])+' → '+f(z[y])
 return tab(msg+t('，各期可用人数范围 ',' with available n ')+extent(d.profile.map(q=>q[n]),0)+t('。','.'),t('这里只描述两个时点有观测人群的均值变化。','This describes the change in available-case means between two visits.'),t('随访缺失可能改变样本组成，群体均值变化不等于每个人的变化。','Attrition can change who contributes. A change in sample means need not describe individual change.'),d.profile.map(z=>['t = '+z.time+'   '+field,f(z[y]),'n = '+z[n]]),t('观测均值','Observed means')+' · '+field)
}
function semRead(fig,d,r,v){
 const t=locale(fig.lang),fit=r.sem[v.sem],ok=fit.fit.admissible,stats=fit.fit
 const warn=ok?'':t('本次拟合未通过可接受性检查。以下内容仅用于诊断，不能作实质推断。','The fit is inadmissible. Use only for diagnostics, without substantive inference.')
 const trial=fig.style?Math.max(0,Math.min(v.visit-1,d.times.length-5)):v.visit-1
 const t0=trial+1
 const env='n = '+stats.used+t('，共 ',' across ')+d.times.length+t(' 波。',' waves. ')
 const residuals=[]
 for(const [i,q] of fit.residuals.entries())for(const p of fit.residuals.slice(0,i)){
   const val=q[p.variable]
   if(finite(val))residuals.push([q.variable+' / '+p.variable,val])
 }
 residuals.sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))
 const u=residuals[0]
 const resid=tab(u?t('绝对残差最大的变量对是 ','Largest absolute residual for ')+u[0]+t('，观测减模型相关为 ',' with observed minus model correlation ')+f(u[1])+'.':t('未取得可比较的非对角元素。','No comparable off-diagonal entries.'),t('差异较大的格子可用于检查局部拟合。','Larger entries flag local model discrepancies.'),t('不能仅凭最大的残差事后添加路径。','Do not add paths solely to minimize the largest residual.'),residuals.slice(0,8).map(([k,x])=>[k,f(x,5)]),t('相关残差','Correlation residuals'))
 let notes,head
 if(d.biv){
   const ri=fit.kind==='ri'
   const pairs=fit.parameters.filter(z=>z.op==='~'&&z.lhs.includes('y')!==z.rhs.includes('y'))
   const wave=p=>Number(p.rhs.match(/\d+$/)?.[0])
   const path=p=>(p.rhs.includes('y')?d.yLabel+' → '+d.xLabel:d.xLabel+' → '+d.yLabel)
   const pick=pairs.filter(p=>wave(p)===t0)
   const subset=pairs.filter(p=>fit.stationary?wave(p)===1:wave(p)>=t0&&wave(p)<t0+Math.min(5,d.times.length)-1)
   const metric=v.std?'std.all':'est'
   const names=pick.map(z=>path(z)+' '+(v.std?'β':'B')+' = '+f(z[metric]))
   const constraint=fit.stationary?t('各相邻波次共用未标准化路径系数。','Adjacent intervals share unstandardized coefficients.'):t('各相邻波次分开估计。','Adjacent periods have separate coefficients.')
   const msg=t('第 ','Waves ')+t0+' → '+(t0+1)+t(' 波，',' · ')+names.join(t('，',' and '))+t('。','. ')
   const evidence=subset.map(q=>['T'+wave(q)+' → T'+(wave(q)+1)+'   '+path(q),'B (95% CI)  '+interval(q),'β = '+f(q['std.all'])])
   const range=q=>!finite(q?.['ci.lower'])||!finite(q?.['ci.upper'])?t('区间缺失','no interval'):q['ci.lower']>0?t('区间在零以上','interval above zero'):q['ci.upper']<0?t('区间在零以下','interval below zero'):t('区间含零','interval includes zero')
   const key=ri?t('这里比较同一人相对自身稳定水平的偏离。','These paths concern within-person deviations from stable levels.'):t('这里比较观测水平，可能混入稳定的个体间差异。','Observed-score paths can mix stable between-person differences with change.')
   const bound=t('跨期关联不能证明因果。两条路径的区间分别估计，强弱比较需要另做差值检验。','Time order alone does not identify causation. Compare path strengths with a direct contrast test.')
   const concl=ok&&pick.length?pick.map(q=>path(q)+' '+range(q)).join(t('，',', '))+t('。','. '):warn||t('没有对应的路径估计。','No paths at the requested visit.')
   const summary=tab(env+msg+constraint,concl+key,bound,evidence)
   const pathnote=tab(msg+constraint,key+concl,bound,evidence,t('跨期路径','Lag paths')+' · '+(ri?'RI-CLPM':'CLPM'))
   const ci=tab(t('当前模型的未标准化系数及 95% 置信区间为 ','Unstandardized estimates and 95% intervals for the selected model are ')+pick.map(q=>path(q)+' '+interval(q)).join(t('，',', '))+t('。','. '),concl,t('对照图的系数为 B。标准化路径 β 的数值可以不同。不同模型的含义也不同。','This panel uses B. Standardized β can differ. Model specifications have different interpretations.'),evidence,t('双向跨期系数','Cross-lagged estimates'))
   const x=change(t,d,'x',!!fig.style),y=change(t,d,'y',!!fig.style)
   const both={...x,title:t('基线标准化均值','Baseline-standardized means'),read:x.read+' '+y.read,evidence:[...x.evidence,...y.evidence]}
   notes=fig.style?[pathnote,ci,v.residual?resid:both]:[pathnote,ci,x,v.residual?resid:y]
   head=summary
 }else{
   const a=fit.parameters.filter(p=>p.op==='~1'&&['intercept','slope','quad'].includes(p.lhs))
   const find=s=>a.find(z=>z.lhs===s),s=find('slope'),q=find('quad'),base=find('intercept')?.est,delta=d.times.at(-1)-d.times[0]
   const end=base+s?.est*delta+(q?.est||0)*delta**2
   const read=env+t('拟合的总体均值从 ','The fitted population mean goes from ')+f(base)+t(' 变为 ',' to ')+f(end)+t('。初始斜率及 95% 区间为 ','. Initial slope (95% CI) ')+interval(s)+'.'
   const lim=t('只解释观测时间范围内的总体趋势。失访机制、测量间隔和个体差异会影响解释。','Restrict interpretation to observed follow-up. Attrition, observation intervals and individual variation matter.')
   const conclusion=ok?(q?t('二次项为 ','Quadratic term ')+interval(q)+t('，一次项是起点的变化率。',' with the linear term giving the initial rate. '):t('线性项表示每单位时间的平均变化。','The slope represents mean change per time unit. '))+direction(t,s):warn
   head=tab(read,conclusion,lim,a.map(p=>[p.lhs,interval(p)]))
   const x=change(t,d)
   notes=[{...x,title:t('个体轨迹','Individual paths')},{...head,title:t('总体趋势','Marginal mean')},{...head,title:t('增长因子','Growth factors'),read:head.read+' CFI = '+f(stats.cfi)+'  RMSEA = '+f(stats.rmsea)+'.'},resid]
 }
 if(!ok)for(const q of [...notes,head])q.conclusion=t('模型未通过诊断，暂不解释效应方向。','The model failed diagnostics. Effect direction is withheld.')
 return output(fig,v,d,head,notes,warn)
}
function clusterRead(fig,d,r,v){
 const t=locale(fig.lang),s=r.sets[v.set],m=s.models.find(x=>x.key===v.model),km=s.kind==='kmeans'
 const a=m.groups.map((q,i)=>[group(i),q.size,pct(q.proportion),km?q.jaccard:q.appa])
 const sizes=a.map(z=>z[1]),metric=km?'Jaccard':'AvePP',stats=describe(a.map(q=>q[3]))
 const comp='K = '+m.k+t('，各组人数依次为 ',' with group sizes ')+sizes.join(t('、',', '))+t('。','. ')
 const read=stats.n?metric+t(' 范围 ',' range ')+extent(a.map(z=>z[3]))+t('。','. '):t('本次没有可用的分组稳定性估计。','Group stability was not estimated.')
 const warn=km?t('分群依赖特征、缩放方式、初值和 K。不同数据集中的同号组没有天然对应关系。','Clusters depend on features, scaling, initialization and K. Labels do not transfer across datasets.'):t('类别依赖模型设定和随访缺失机制。不能把最大后验概率分组当作已知类别或干预效果。','Classes depend on model form and missingness. Modal assignment is uncertain and does not demonstrate an intervention effect.')
 const rule=km?t('Jaccard 越接近 1，重抽样时该组成员越一致。','Jaccard values nearer 1 indicate more consistent membership after resampling.'):t('AvePP 越接近 1，组内成员的归属越明确。','AvePP values nearer 1 indicate less ambiguous assignment.')
 const facts=a.map(([k,z,pc,val])=>[k,'n = '+z+' ('+pc+')',metric+' = '+f(val)])
 const groups=tab(comp+read,stats.n?rule:t('可描述组别构成，尚不能评价分组稳定性。','Group sizes are descriptive. Stability cannot be judged.'),warn,facts,t('各组构成','Class sizes'))
 const crit=km?v.kIndex||'silhouette':v.criterion||'bic'
 const metricNote=k=>{
   const name=({ch:'Calinski–Harabasz',db:'Davies–Bouldin',silhouette:t('轮廓系数','Silhouette')})[k]||k.toUpperCase()
   const sel=s.models.filter(a=>finite(a[k])&&a.converged&&!a.codes?.some(c=>['failed','separation','variance_floor'].includes(c)))
   const asc=['sse','bic','aic','icl','db'].includes(k)
   const cmp=[...sel].sort((a,b)=>asc?a[k]-b[k]:b[k]-a[k])[0]
   const score=q=>('K = '+q.k+(q.degree?t('，阶数 ',' order ')+q.degree:''))+' · '+name+' = '+f(q[k])
   const txt=k==='sse'?t('SSE 通常随 K 增大而降低，请检查下降幅度的转折。','SSE generally decreases as K increases. Inspect the elbow.'):cmp&&sel.length>1?(asc?t('候选中最低值为 ','Minimum among candidates '):t('候选中最高值为 ','Maximum among candidates '))+score(cmp)+'.':t('缺少多个可比的有效解，不能据此选 K。','Too few eligible solutions to select K.')
   return tab(t('当前解 ','Selected fit ')+score(m)+t('。共 ','. ')+sel.length+t(' 个可比较解。',' comparable solutions.'),txt,t('单项指标不能确定真实类别数。还需看小组规模、可解释性和外部复现。','A single metric cannot identify the true number of classes. Check small classes, interpretation and replication.'),sel.map(q=>['K = '+q.k+(q.degree?'  p = '+q.degree:''),f(q[k]),name]),name)
 }
 const scores=metricNote(crit)
 const obs=fig.details?.find(z=>z.name==='group_profiles')?.data.slice(1)||[]
 const groupsShown=[...new Set(obs.map(z=>z[0]))]
 const starts=groupsShown.map(k=>{const rows=obs.filter(z=>z[0]===k&&finite(z[2]));if(!rows.length)return null;return [k,rows[0],rows.at(-1)]}).filter(Boolean)
 const small=obs.filter(q=>q[3]&&q[3]<5).length
 const trajectory=tab(comp+(starts.length?starts.slice(0,4).map(([k,a,b])=>k+' '+f(a[2],2)+' → '+f(b[2],2)).join(t('，',', '))+t('。各取本组有观测的首末点均值。',' using the first and last observed means in each group.'):read),
 small?small+t(' 个组别与时间的组合少于 5 人，端点需谨慎解释。',' group-time cells contain under five people. Interpret endpoints cautiously.'):t('分组均值描述样本内的变化模式，先核对各组实际随访跨度。','Group means describe in-sample change. Check actual follow-up spans in each group.'),
 warn,starts.length?starts.map(([k,a,b])=>[k,'t = '+f(a[1])+'   '+f(a[2])+'  (n = '+a[3]+')','t = '+f(b[1])+'   '+f(b[2])+'  (n = '+b[3]+')']):facts,t('纵向轨迹','Trajectories'))
 const raw=tab(t('仅显示部分个体观测记录。共纳入 ','Individual observations are shown for a subset. Total n = ')+d.n+'.',t('可检查个体内波动及曲线间的差异。','Use to assess within-person variability.'),t('个体曲线不能直接代表组内均值。','Individual profiles do not directly estimate a group mean.'),[],t('个体轨迹','Individual profiles'))
 let notes
 if(km){
    const vars=s.variance||[],pc=vars[0]+vars[1]
    const pca=tab('PC1 = '+pct(vars[0])+'   PC2 = '+pct(vars[1])+'.',t('二维投影共保留 ','The projection retains ')+pct(pc)+t(' 的总变异，图上重叠仅反映这两个方向。',' of total variation. Overlap is assessed only along these two directions.'),t('二维分离不等于聚类稳定，也不能用椭圆判断显著性。','Visual separation cannot establish stability. Ellipses do not test significance.'),[['PC1',pct(vars[0],3)],['PC2',pct(vars[1],3)]],t('主成分投影','PCA projection'))
    const rows=fig.details?.find(z=>z.name==='standardized_profiles')?.data.slice(1)||[]
    const visible=d.features?rows.slice(+v.firstFeature||0,(+v.firstFeature||0)+18):rows.length>14?Array.from({length:14},(_,i)=>rows[Math.round((rows.length-1)*i/13)]):rows
    const top=visible.flatMap(row=>row.slice(3).map((val,i)=>[row[0],group(i),val])).filter(a=>finite(a[2])).sort((a,b)=>Math.abs(b[2])-Math.abs(a[2]))
    const q=top[0]
    const heat=tab(q?t('当前面板中偏离总体均值最大的格子是 ','Largest displayed deviation from the cohort mean ')+q[1]+' · '+q[0]+'  z = '+f(q[2])+'.':comp,t('正值高于该列总体均值，负值低于该均值。','Positive and negative values are above and below the column mean, respectively.'),t('标准化得分无原始单位。绝对值较大不表示独立预测作用。','Standardized scores lack raw units. Large magnitudes do not establish independent predictive value.'),top.slice(0,8).map(([k,g,x])=>[k,g,f(x)]),t('标准化特征谱','Standardized profiles'))
    notes=fig.style?[...(d.features?[heat,pca]:[trajectory,pca,heat]),scores,groups]:[d.features?heat:trajectory,pca,v.raw&&!d.features?raw:scores,s.models.some(x=>finite(x.ari))?metricNote('ari'):groups]
 }else{
    const z=m.posterior?.map((row,i)=>row[m.labels[i]]).filter(finite)||[]
    const p=tab(t('最大后验概率中位数为 ','Median assignment probability ')+f(describe(z).median)+t('。归一化熵为 ','. Normalized entropy ')+f(m.entropy)+'.',read+rule,warn,facts,t('归类不确定性','Assignment uncertainty'))
    notes=fig.style?[trajectory,p,s.models.length>1?scores:groups]:[trajectory,s.models.length>1?scores:raw,v.raw?raw:groups,p]
 }
 const heading=tab(comp+scores.read,read+scores.conclusion,warn,facts)
 return output(fig,v,d,heading,notes,fig.warnings?.join(' ')||'')
}
export const longitudinalReading=(fig,d,r,v)=>r.sem?semRead(fig,d,r,v):clusterRead(fig,d,r,v)

export function causalReading(fig,d,r,v){
 const t=locale(fig.lang)
 let note,items
 if(r.risk){
   const q=r.risk.at(-1),z=r.trials[0]
   const shared=t('解释依赖时间零点一致、策略定义、可交换性、重叠性及权重和结局模型设定。','Interpretation depends on aligned time zero, treatment definition, exchangeability, positivity, weights and outcome models.')
   const counts=t('共 ','There are ')+z.ids+t(' 名独立个体，贡献 ',' distinct participants contributing ')+z.entries+t(' 次符合条件的入组。',' eligible trial entries.')
   const which=r.target==='PP'?t('持续策略','Sustained strategies'):t('起始策略','Initiation strategies')
   const a=tab(counts,which+t('以符合条件之日为随访起点。',' use eligibility as the start of follow-up.'),t('同一个人可重复进入试验，人次不能直接当作独立样本量。','One person may enter several trials. Entries are not independent individuals.'),[['n',z.ids],[t('入组人次','Entries'),z.entries]],t('设计与入组','Design and eligibility'))
   const risk=t('第 ','At period ')+q.period+t(' 期，干预策略累积风险 ',' the intervention risk is ')+pct(q.risk1,2)+t('，对照策略 ',', comparator ')+pct(q.risk0,2)+'. '
   const effect=t('绝对风险差为 ','Risk difference ')+interval(q,2,100)+t(' 个百分点，方括号为逐期 95% 区间。',' percentage points with a pointwise 95% interval.')
   const evidence=r.risk.map(p=>['t = '+p.period,pct(p.risk1,2)+' / '+pct(p.risk0,2),interval(p,2,100)+' pp'])
   const b=tab(risk,t('判读策略差异应查看同一期的风险差区间。','Use the difference interval at the same horizon to assess contrast.'),shared,evidence,t('累积风险','Cumulative risks'))
   const c=tab(effect,direction(t,q),shared+t('逐期区间不覆盖整条曲线的同时推断。',' Pointwise intervals are not simultaneous bands.'),evidence,t('绝对风险差','Risk difference'))
   const support=k=>tab(t('各策略在险数范围 ','At-risk ranges by strategy ')+[0,1].map(j=>extent(r.support.filter(p=>p.followup_time<r.risk.length&&p.assigned_treatment===j).map(z=>z[k]))).join(' / ')+'.',t('后期在险样本越少，越需要同时核对区间和删失。','Inspect uncertainty and censoring as support declines.'),a.limit,[],k==='records'?t('在险人次','Person-trials'):t('在险人数','Participants'))
   note={...c,read:counts+' '+risk+effect}
   items=fig.style?[...(v.timeline===false?[]:[a]),b,c]:[b,c,support('records'),support('subjects')]
 }else if(r.het){
   const a=r.het
   const observed=a.strata.filter(z=>finite(z.observed?.value))
   const un=a.strata.length-observed.length
   const hold=t('留出集 ','Holdout n = ')+a.prediction.length+t(' 人。分层中有 ','. Eligible strata ')+observed.length+' / '+a.strata.length+t(' 层可估计。','.')
   const limit=t('分层差异需单独检验，区间未校正多重比较。模型给出条件平均效应，不能当成个人真实获益。','A between-stratum contrast needs a separate test. Intervals are unadjusted for multiplicity. Predicted conditional averages do not identify individual benefit.')
   const stats=a.strata.map(z=>['Q'+z.group+' (n = '+z.n+')',t('预测 ','Prediction ')+f(z.predicted),'AIPW '+interval(z.observed)])
   const valid=observed.length?t('可估各层 AIPW 均值范围为 ','Estimable AIPW stratum means range from ')+extent(observed.map(z=>z.observed.value))+'.':t('没有满足两组人数要求的分层。','No eligible strata.')
   const x=tab(hold+valid,un?t('缺估计的层不能按零效应解释。','Missing strata must not be interpreted as zero effects.'):t('这些分层描述留出集内的效应变化，不能单靠各层区间判断异质性。','These estimates describe holdout variation. Separate intervals do not test heterogeneity.'),limit,stats,t('留出分层','Holdout strata'))
   const slope=a.slope
   const b=tab(slope?t('校准斜率及 95% 区间为 ','Calibration slope (95% CI) ')+interval(slope)+'.':t('没有可用的校准斜率。','Slope unavailable.'),
     !slope||!finite(slope.lo)||!finite(slope.hi)?t('尚不能评估校准斜率。','Calibration slope cannot be assessed.'):slope.lo<=1&&slope.hi>=1?t('区间覆盖理想斜率 1，仍需评估区间宽度和平均偏差。','The interval covers 1. Also check width and mean bias.'):t('区间未覆盖理想斜率 1，需核查效应预测尺度。','The interval excludes 1. Check scaling of the predicted effects.'),
     t('斜率反映整体趋势，不能保证各层或外部人群都校准。','A global slope cannot guarantee calibration in each stratum or population.'),[['HC3',interval(slope)],...stats],t('校准','Calibration'))
   const curve=a.curve.filter(z=>finite(z.share)&&finite(z.value))
   const closest=curve.slice().sort((u,v)=>Math.abs(u.share-.25)-Math.abs(v.share-.25))[0]
   const c=tab(closest?t('取预测值最高的 ','For the highest-ranked ')+pct(closest.share)+t('，与留出总体的效应差为 ', ', contrast versus the full holdout ')+f(closest.value)+'.':t('无可用曲线。','Curve unavailable.'),
     t('读数为该比例人群相对总体的平均效应差，正负含义取决于结局方向。','Signs depend on the outcome. Values compare mean effects with the overall average.'),
     t('该读数用于描述排序，不能当作经过验证的治疗阈值。','A ranking diagnostic does not define a validated treatment threshold.'),curve.slice(0,20).map(z=>[pct(z.share,2),f(z.value)]),t('效应排序','Prioritization'))
   const imp=a.ranks?.[0]
   const z=tab(imp?t('分裂重要性居首的特征为 ','Top split feature ')+imp.name+' ('+f(imp.value,4)+').':t('本模型没有分裂重要性。','No split importance was returned.'),t('该指标描述树在构建分区时使用变量的程度。','The score describes how trees use variables in splits.'),t('相关特征可分摊重要性。分裂重要性不能单独确认效应修饰或因果关系。','Correlated variables can share importance. Split rankings cannot establish effect modification or causality.'),(a.ranks||[]).slice(0,8).map(p=>[p.name,f(p.value,5)]),t('分裂重要性','Split importance'))
   const p=describe(a.prediction)
   const dist=tab(t('预测值中位数 ','Prediction median ')+f(p.median)+t('，四分位区间 ',', IQR ')+f(p.q1)+' – '+f(p.q3)+'.',
     t('可检查预测值的集中程度及两端范围。','Use to assess dispersion and range.'),t('预测值的离散程度本身不能证明真实效应存在异质性。','Prediction dispersion alone does not establish treatment-effect heterogeneity.'),[['n',p.n],['min',f(p.min)],['max',f(p.max)]],t('效应分布','Predictions'))
   note={...x,read:hold+t(' 留出样本平均效应及 95% 区间为 ',' Held-out mean effect (95% CI) ')+interval(r.effect)+'. '+valid,conclusion:direction(t,r.effect)+' '+x.conclusion}
   items=fig.style?[x,b,c,v.alt||!imp?dist:z]:[x,dist,z,c]
 }else{
   const probs=[0,1].map(w=>r.ids.filter(i=>d.W[i]===w).map(i=>r.ps[i]).filter(finite))
   const ess=r.balance.stats.map(q=>q.ess)
   const ranges=t('对照与干预的分配概率范围依次为 ','Comparator and intervention propensity ranges ')+probs.map(p=>extent(p)).join(' / ')+'. '
   const eff=t('有效样本量依次为 ','Effective sample sizes ')+ess.map(v=>f(v,1)).join(' / ')+'.'
   const a=tab(ranges+eff,t('两组分布共同覆盖的区域是组间比较的主要信息来源。','Regions covered by both groups primarily support comparisons.'),t('边际重叠不能保证每个协变量组合均有支持。','Marginal overlap does not ensure support for all covariate combinations.'),probs.map((p,i)=>[i?'A1':'A0',extent(p,5),'ESS '+f(ess[i],2)]),t('重叠与有效样本','Overlap and ESS'))
   const rows=r.balance.smd.filter(q=>finite(q.raw)&&finite(q.adjusted))
   const bad=rows.filter(q=>Math.abs(q.adjusted)>.1).length
   const balance=t('全部可估项中，调整后 |SMD| > 0.10 的有 ','Adjusted |SMD| > 0.10 among all evaluable terms ')+bad+' / '+rows.length+'. '
   const b=tab(balance+t('最大绝对差异 ','Maximum absolute difference ')+['raw','adjusted'].map(k=>f(describe(rows.map(q=>Math.abs(q[k]))).max)).join(' → ')+'.',
    !rows.length?t('没有可比较的协变量。','No comparable covariates.'):bad?t('存在残余失衡，应先复核权重、匹配和模型。','Residual imbalance remains. Review weights, matching and model specification.'):t('已测量且可估的项未超过该参考线。','No estimable measured term exceeds the guide.'),
    t('0.10 是诊断参考，不能排除未测量混杂。部分图只显示前若干项。','The 0.10 guide cannot exclude unmeasured confounding. Some displays show a subset.'),[...rows].sort((p,q)=>Math.abs(q.adjusted)-Math.abs(p.adjusted)).slice(0,25).map(z=>[z.label,f(z.raw,4),f(z.adjusted,4)]),t('平衡诊断','Balance'))
   const unit=r.target==='PLR'?t('部分线性系数','partial linear coefficient'):d.binary?t('风险差','risk difference'):t('均值差','mean difference')
   const z=tab(t('粗差异 ','Crude difference ')+interval(r.raw)+t('，调整后 ',', adjusted ')+r.target+' · '+unit+' '+interval(r.effect)+t('。方括号为 95% 区间。','. Brackets give 95% intervals.'),
    direction(t,r.effect)+(bad?' '+b.conclusion:''),t('粗估计与目标人群可能不同。因果解释还需一致性、可交换性、正值性及模型假设。','The crude comparison may target a different population. Causal interpretation requires consistency, exchangeability, positivity and estimator assumptions.'),[[t('未调整','Crude'),interval(r.raw,5)],[r.target,interval(r.effect,5)]],t('调整后效应','Adjusted estimate'))
   const rep=r.splits?tab(t('划分次数 ','Splits ')+r.splits.length+t('，点估计范围 ','. Estimates ')+extent(r.splits.map(q=>q.value))+'.',t('该范围反映模型对分折随机性的敏感程度。','The range reflects variation across folds.'),t('多次划分复用同一批人，不能等同于外部验证。','Repeated splits reuse the cohort and do not validate it externally.'),[],t('交叉拟合','Cross-fitting')):a
   note={...z,read:balance+z.read}
   items=fig.style?[a,b,z]:[a,b,rep,z]
 }
 return output(fig,v,d,note,items,fig.warnings?.join(' ')||'')
}
