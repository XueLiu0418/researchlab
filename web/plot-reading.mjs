import {locale,dec as f,pct,extent,describe,finite,direction,interval,readNote as note,figureGuide} from './figure-reading.mjs?v=e0e05098b7eaa4'
import {after,predictiveNotes} from './prediction-reading.mjs?v=e0e05098b7eaa4'
const word=s=>String(s??'').replace(/<[^>]+>/g,' ').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&').slice(0,180).trim()
const tr=q=>globalThis.LabLang?.t?.(String(q??''))||String(q??'')
const langtext=s=>tr(word(s))
const num=q=>finite(q)?q:typeof q==='string'&&q.trim()&&Number.isFinite(Number(q))?Number(q):null
const axis=x=>langtext(x?.title?.text??x?.title)
function adapt(z,index){
 const h=z.orientation==='h',k=h?'x':'y'
 const values=Array.from(z[k]||z.x||[]).map(num)
 const cats=Array.from(z[h?'y':'x']||[])
 const pairs=values.map((y,i)=>({x:cats[i]??i+1,y,i})).filter(q=>finite(q.y))
 const stats=describe(pairs.map(p=>p.y))
 const name=langtext(z.name)||'S'+(index+1)
 return {pairs,stats,name,z}
}
function correlation(z,diag=false){
 const best=[]
 for(let i=0;i<(z.z?.length||0);i++)for(let j=0;j<(z.z[i]?.length||0);j++){
    if(diag&&i<=j)continue
    const v=z.z[i][j]
    if(finite(v))best.push([word(z.y[i])+' × '+word(z.x[j]),v,i,j])
 }
 return best.sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))
}
import {primaryReading} from './primary-reading.mjs?v=e0e05098b7eaa4'
function fromModel(t,id,data,context,layout){
 const z=data[0],risk=t('判读限于该评估集，外部表现需要独立数据验证。','These results are specific to the evaluation cohort. Validate on independent data.')
 const gen=t('图示关联可能受选择、混杂和测量误差影响。不能单独支持因果结论。','Selection, confounding and measurement error can influence the pattern. It cannot establish causation.')
 if(id==='bmCorr'||id==='mo-map'){
    const m=id==='mo-map',a=correlation(z,!m),v=a[0]
    const adjusted=m&&v?context.grid?.fdr?.[v[2]]?.[v[3]]:null
    return note(m?t('跨组学相关','Cross-omics correlation'):t('特征相关矩阵','Feature correlations'),
      m?t('格子表示两组特征逐对计算的样本相关系数。','Each cell is a pairwise correlation across two feature blocks.'):t('开发集编码后、筛选前的 Pearson 相关，比较时跳过对角线。','Development-set Pearson correlations after encoding, before selection. Self-correlations are excluded.'),
      v?t('显示范围内绝对相关最大的一对为 ','Largest absolute correlation in this view ')+v[0]+'  r = '+f(v[1])+(finite(adjusted)?'  FDR = '+f(adjusted,4):'')+'.':t('无可比较的相关系数。','No comparable coefficients.'),
      m?t('相关方向提示两种测量在配对样本中的共同变化，需同时查看多重校正结果。','Direction describes co-variation in matched observations. Check multiplicity adjustment.'):t('高度相关的特征可能提供重复信息，是否保留需要在训练折内评估。','Collinearity may indicate redundancy. Assess selection within training folds.'),gen,a.slice(0,10).map(([k,x])=>[k,'r',f(x,5)]))
 }
 if(id==='bmWeight'){
    const rows=Array.from(z.x).map((v,i)=>[word(z.text[i]),v]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))
    const nm=langtext(document.getElementById('bmWhat')?.textContent)
    return note(nm,t('当前模型按绝对大小列出至多 12 个特征。','Up to 12 features ranked by absolute magnitude in the current model.'),
      rows[0]?rows[0][0]+' · '+nm+' = '+f(rows[0][1],5)+'.':t('无可排序项。','No entries.'),
      t('这里只描述拟合模型对变量的使用。','This describes feature use in the fitted model.'),t('系数、概率变化与树重要性的量纲不同，不能跨模型直接比较或解释因果。','Coefficients, probability changes and tree importance have different scales. Avoid causal or across-model comparisons.'),rows.map(([k,x])=>[k,f(x,6)]))
 }
 if(id==='mo-pca'){
    const d=context.d
    return note(t('联合主成分投影','Joint PCA'),t('每点为一个配对样本，两块特征经标准化并等权合并。','Each point is a matched sample. Standardized blocks receive equal weight.'),
      'n = '+d.n+'   PC1 = '+pct(d.variance[0])+'   PC2 = '+pct(d.variance[1])+'.',
      t('前两维共解释 ','The first two axes explain ')+pct(d.variance[0]+d.variance[1])+t(' 的总变异。',' of total variation.'),
      t('二维投影可能受批次与离群值驱动，不构成分群检验。','Batch and outliers can affect the projection. It is not a cluster test.'))
 }
 if(id==='ma-forest'||id==='ma-funnel'){
    const a=context.d,k=a.k
    const lim=t('需结合研究设计、偏倚风险、结局定义及异质性解释。','Assess study design, risk of bias, outcome definitions and heterogeneity.')
    if(id==='ma-funnel')return note(t('漏斗图','Funnel plot'),t('横轴为研究效应量，纵轴为标准误。比值型效应使用对数尺度。','Effect estimates versus standard errors. Ratio measures use log scale.'),
       t('图中纳入 ','Included studies ')+k+t(' 项研究，异质性 ','. Heterogeneity ')+'I² = '+f(a.i2,1)+'%.',
       k<10?t('研究数不足 10，图形判断尤其不稳定。','Fewer than ten studies make visual assessments particularly unstable.'):t('漏斗图可帮助检查小样本研究效应。','The funnel plot is a diagnostic for small-study effects.'),
       t('不对称可能来自异质性或方法差异，不能据此宣称存在或排除发表偏倚。','Asymmetry may reflect heterogeneity or design differences. It cannot confirm or exclude publication bias.'))
    return note(t('合并效应','Pooled effects')+' · '+a.metric,t('方块面积表示随机效应权重，横线为 95% 区间，菱形为合并效应。','Squares encode random-effects weights, bars 95% intervals and diamonds pooled effects.'),
      'k = '+k+'   '+t('固定效应 ','fixed ')+interval(a.fixed)+'   '+t('随机效应 ','random ')+interval(a.random)+'   I² = '+f(a.i2,1)+'%.',
      t('按随机效应模型，','Under the random-effects model, ')+direction(t,a.random,a.ratio?1:0),lim,[[t('固定','Fixed'),interval(a.fixed,5)],[t('随机','Random'),interval(a.random,5)],['τ²',f(a.tau2,5)]])
 }
 if(id==='mmROC'||id==='mmCal'){
   const d=context.r,n=context.n
   const rs=d.scores.map(q=>({name:tr(q.name),metrics:{...q,cal:q.cal}}))
   const q=predictiveNotes(rs,{n:n.used,rate:n.positive/n.used,cut:.5,scope:t('配对样本折外预测','Out-of-fold paired predictions')})
   return id==='mmROC'?q.roc:q.cal
 }
 if(id==='plot'&&context.result){
   const {result:r,fig:q}=context,ms=r.metrics||[],list=ms.map(z=>[tr(z.label),z.value]),z=data.filter(a=>a.hoverinfo!=='skip')
   const own=primaryReading(t,r,q)
   if(own)return own
   const title=tr(q.title),cap=tr(q.caption)
   const limits=(r.warnings||[]).slice(0,1).map(tr).join(' ')
   if(r.agent==='clinical'){
      const i=r.figures.indexOf(q)
      if(i===0)return note(title,cap,'AUROC = '+ms[0].value+'   n = '+ms[3].value+'.',t('该值概括留出集中阳性排在阴性之前的能力，0.5 为随机排序参考。','This measures ranking of positives over negatives on holdout. Chance ranking corresponds to 0.5.'),risk,list)
      if(i===1){
         const rows=z.flatMap(a=>Array.from(a.x||[],(x,j)=>[x,a.y[j]])).filter(p=>p.every(finite))
         const w=rows.sort((a,b)=>Math.abs(b[0]-b[1])-Math.abs(a[0]-a[1]))[0]
         return note(title,cap,w?t('绝对差异最大组的平均预测与实际比例为 ','Largest-gap bin, predicted versus observed ')+pct(w[0],2)+' / '+pct(w[1],2)+'.':'Brier = '+ms[2].value,
         t('点在对角线上方表示该组平均概率被低估，反之则被高估。','Points above the diagonal indicate underprediction in a bin. Below it indicates overprediction.'),risk,rows.map(([x,y])=>[pct(x,3),pct(y,3)]))
      }
      if(i===2)return note(title,cap,'AP = '+ms[1].value+'   '+tr(ms[1].hint)+'.',t('结合阳性率判断不同召回率下的查准表现。','Interpret precision across recall levels relative to prevalence.'),risk,list)
      return note(title,cap,t('横轴为决策阈值，纵轴为净获益。留出样本数为 ','Net benefit is plotted against threshold. Holdout n = ')+ms[3].value+'.',t('模型曲线高于两种参照策略的位置提示样本内较高净获益。','Points above both alternatives indicate higher sample net benefit.'),t('不能根据最高点直接确定干预门槛。','Do not select a treatment threshold at the curve maximum.')+risk,list)
   }
   if(r.agent==='rna'){
     const i=r.figures.indexOf(q)
     if(/火山/.test(q.title))return note(title,cap,t('检验基因 ','Genes tested ')+ms[1].value+t('，上调 ',', up ')+ms[2].value+t('，下调 ',', down ')+ms[3].value+'.',t('数量由本次比较方向、效应量和 FDR 阈值决定。','Counts depend on contrast direction, effect filters and the FDR threshold.'),t('差异表达本身不能证明调控关系。','Expression differences alone cannot identify regulation.')+limits,list)
     return note(title,cap,t('本次纳入样本 ','Included samples ')+ms[0].value+t('，检验基因 ',', genes tested ')+ms[1].value+'.',
      /主成分/.test(q.title)?t('可检查主要变异方向与分组、批次或离群样本是否一致。','Check major axes against groups, batches and outliers.'):/热图/.test(q.title)?t('颜色按基因行标准化，只能在相同行内比较相对表达。','Compare colours within each standardized gene row.'):t('通路与候选基因的重叠需按校正结果判断。','Check adjusted enrichment for overlap with candidate genes.'),gen+limits,list)
   }
   const summary=ms.slice(0,3).map(q=>tr(q.label)+' '+q.value).join(t('，',', '))
   return note(title,cap||title,summary||t('请对照本图的原始结果表。','Check the source table.'),
     /完整性/.test(q.title)?t('有缺失的字段可能改变各分析的纳入人数。','Missing fields can change analytic sample sizes.'):tr(r.summary||'').slice(0,540),limits||gen,list)
 }
}

function curves(t,id,data,c,l){
 const xy=[axis(l?.xaxis),axis(l?.yaxis)].filter(Boolean).join(' / ')
 const title=langtext(c.title)||({
    'gb-line':t('地区时间趋势','Regional trends'),'gb-bars':t('末年地区比较','Final-year comparison'),
    'bu-line':t('所选地区的趋势','Location trend'),'bu-forecast':t('观测与预测','Observed and projected values'),'bu-sdi':t('按 SDI 分组的分布','Distribution by SDI group'),
    'cf-map':t('流场','Flow field'),'cf-chart':t('流动诊断','Flow diagnostics'),'dy-chart':t('分子动力学轨迹','Trajectory analysis'),
    'dk-plot':t('结合构象与评分','Pose scores'),
    'pu-flow':t('流量波形','Flow waveform'),'pu-map':t('流动分布','Flow profile'),'pu-pressure':t('压力变化','Pressure variation'),
    'va-geometry':t('管腔几何','Vessel geometry'),'va-flow':t('流量波形','Flow waveform'),'va-pressure':t('压力波形','Pressure waveform'),'va-field':t('时空分布','Space and time')
 })[id]||xy||t('图示结果','Chart results')
 const z=data.find(u=>u.type==='heatmap'||u.type==='contour')
 const hyd=/^(pu|va|cf)-/.test(id)
 const lim=hyd?(id.startsWith('pu-')?t('解析解采用刚性直管等假设。','Analytic assumptions include a rigid straight tube.'):id.startsWith('cf-')?t('二维计算不能替代患者三维流场或血管壁相互作用验证。','A 2D model cannot validate patient-specific 3D flow or wall interactions.'):t('模型简化了血管几何与壁响应。','The model simplifies vessel geometry and wall mechanics.'))+t('请核对边界条件、网格、步长与单位。结果仅供科研。',' Check boundary conditions, mesh, time step and units. Research use only.'):
 t('趋势限于所选地区、年份和指标。缺失年份不等于零，不作个体风险或因果推断。','Trends refer to selected regions, years and measures. Missing years do not mean zero. Avoid individual or causal inference.')
 const pair=xy&&xy!==title?' · '+xy:''
 if(z){
   let count=0,hi=-Infinity,lo=Infinity,total=0
   for(const row of z.z||[])for(const x of row||[])if(finite(x)){count++;lo=Math.min(lo,x);hi=Math.max(hi,x);total+=x}
   const title2=langtext(z.colorbar?.title?.text||'')
   return note(title,title+pair+(title2?' · '+title2:'')+'. '+t('颜色按当前色标编码网格上的取值。','Colours encode grid values on the selected scale.'),
    count?t('有效网格点 ','Valid grid points ')+count+t('。数值范围 ','. Range ')+f(lo,4)+' – '+f(hi,4)+'.':t('没有可读数值。','No finite values.'),
    t('色阶变化标出计算域内的相对高低，比较不同工况时需固定色标。','The scale highlights relative variation in the domain. Fix the scale for cross-scenario comparisons.'),lim,count?[['min',f(lo,6)],['max',f(hi,6)]]:[])
 }
 const series=data.filter(a=>a.hoverinfo!=='skip'&&a.line?.width!==0&&a.fill!=='tonexty'&&a.visible!==false&&a.visible!=='legendonly').map(adapt).filter(s=>s.stats.n)
 const a=series[0]
 if(!a)return note(title,title+pair,t('本图没有足够的有限数值。','No finite series available.'),t('暂无可报告的定量结论。','No quantitative conclusion available.'),lim)
 const view=series.map(q=>[q.name,t('范围 ','range ')+f(q.stats.min,5)+' – '+f(q.stats.max,5),t('中位数 ','median ')+f(q.stats.median,5)])
 const ranges=series.slice(0,3).map(q=>q.name+'  '+f(q.stats.min,4)+' – '+f(q.stats.max,4)).join(t('，',', '))+'.'
 const endpoints=series.slice(0,3).map(q=>q.name+'   '+word(q.pairs[0].x)+' ('+f(q.pairs[0].y)+') → '+word(q.pairs.at(-1).x)+' ('+f(q.pairs.at(-1).y)+')').join(t('，',', '))+'.'
 if(id==='dy-chart'){
    const field=c.kind
    const what={
       rmsd:t('RMSD 描述对齐后相对参考结构的偏移。','RMSD describes displacement from the reference after alignment.'),
       rmsf:t('RMSF 越高表示该粒子相对于其平均位置波动越大。','Higher RMSF indicates larger fluctuations about a particle mean position.'),
       rg:t('回转半径概括所选粒子相对中心的空间分散程度。','The radius of gyration describes spatial dispersion around the centre.'),
       msd:t('MSD 反映不同滞后下的平均平方位移。长滞后可用时间原点更少。','MSD summarizes displacement by lag. Longer lags have fewer time origins.'),
       drift:t('能量变化用于检查数值漂移。','Energy variation is a numerical drift diagnostic.')
    }
    return note(title,title+pair+'. '+what[field],t('有效观测点 ','Finite points ')+a.stats.n+t('，中位数 ',', median ')+f(a.stats.median,4)+t('，范围 ',', range ')+f(a.stats.min,4)+' – '+f(a.stats.max,4)+'.',
       field==='rmsf'?t('最高波动的粒子序号为 ','Maximum fluctuation at particle ')+word(a.pairs.find(p=>p.y===a.stats.max).x)+'.':t('该轨迹首末值为 ','First and last plotted values ')+f(a.pairs[0].y,4)+' → '+f(a.pairs.at(-1).y,4)+'.',
       t('单条轨迹或平台段不足以证明收敛、结构稳定性或结合亲和力。需核对采样、对齐和独立重复。','A trajectory or plateau cannot establish convergence, stability or affinity. Check sampling, alignment and independent repeats.'),view)
 }
 if(id==='dk-plot'){
    const p=a.pairs.find(q=>q.y===a.stats.min)
    return note(title,t('各点对应一个有评分的构象，横轴为构象编号，纵轴为对接评分。','Points represent scored poses by model identifier and docking score.'),
    'n = '+a.stats.n+'   '+t('评分范围 ','range ')+f(a.stats.min)+' – '+f(a.stats.max)+' kcal/mol.',
    t('该组中的最低分出现在构象 ','Lowest score in this run at pose ')+word(p.x)+t('，可作为几何与相互作用复核对象。',' for geometry and interaction review.'),
    t('评分仅适合同受体、同方案内比较，不是实测亲和力或疗效证据。','Compare scores within one receptor and protocol. They do not measure affinity or efficacy.'),view)
 }
 if(id==='gb-bars'){
    const hi=a.pairs.find(x=>x.y===a.stats.max),lo=a.pairs.find(x=>x.y===a.stats.min)
    return note(title,title+pair+'. '+t('条长表示所选末年估计值。','Bars show final-year estimates.'),
     t('所示地区数 ','Locations ')+a.stats.n+'. '+word(hi.x)+' '+f(hi.y)+' / '+word(lo.x)+' '+f(lo.y)+'.',
     t('两项为显示地区的最高和最低点估计，排序未检验地区差异。','These are the highest and lowest displayed point estimates. Ranks do not test differences.'),lim,a.pairs.map(p=>[word(p.x),f(p.y,5)]))
 }
 if(id==='bu-forecast'){
   const p=series.at(-1).pairs.at(-1),low=data[0].y.at(-1),hi=data[1].y.at(-1)
   return note(title,t('分隔线前为历史记录，之后为预测中位数及 2.5%–97.5% 分位带。','Historical observations precede the divider. Projections show the median and 2.5–97.5% band.'),
     t('最后一个预测年份为 ','Last projected year ')+p.x+t('，预测值与区间为 ',', projected value and interval ')+interval({est:p.y,lo:low,hi})+'.',
     t('这是模型在当前数据和假设下的外推，预测带描述模型内的不确定性。','This extrapolation and its uncertainty are conditional on model assumptions.'),
     t('结构突变、口径变化及未来干预可能超出该区间。当前浏览器近似模型不能替代 R-INLA 复算。','Structural breaks, revisions and interventions can fall outside this band. This approximation does not replace R-INLA replication.'),view)
 }
 if(id==='bu-sdi')return note(title,t('箱线图展示不同社会人口指数分组的分布。','Box plots compare distributions across sociodemographic groups.'),
      t('各组中位数 ','Group medians ')+series.map(q=>q.name+' '+f(q.stats.median)).join(' / ')+'.',
      t('中位数和四分位数反映不同组的中心与分散程度。','Compare centres and spreads using medians and quartiles.'),lim,view)
 return note(title,title+pair+'. '+(hyd?t('曲线对应当前几何、输入波形或数值诊断。','Series reflect the chosen geometry, waveform or numerical diagnostics.'):t('曲线连接各期可用的估计值。','Series show available estimates over time.')),
   hyd?t('显示序列的数值范围 ','Displayed ranges ')+ranges:t('各序列首末可用年份及估计值 ','Available endpoints by series ')+endpoints,
   hyd?t('各工况的峰谷差异只对本次设定有效，周期首尾重复点不表示额外观测。','Extrema apply to this run. Repeated period boundaries are not additional observations.'):t('端点差异只描述该期间的净变化，不能代替全时段的趋势或断点检验。','Endpoint differences describe net change. They do not test trends or breakpoints.'),lim,view)
}
export function mapNote(el,d,layer,lisa,rate,title){
 remember(el,()=>{
   const t=locale(),val=q=>rate?q.eapc:q.val
   const q=d.cells.filter(a=>finite(val(a))).sort((a,b)=>val(b)-val(a))
   const s=d.spatial||{},groups={}
   for(const r of d.cells)if(r.cluster)groups[r.cluster]=(groups[r.cluster]||0)+1
   const found=lisa?Object.entries(groups):q.map(r=>[r.iso3,f(val(r),4)])
   return figureGuide(note(tr(title),lisa?t('颜色表示局部空间关联类别，需查看置换检验和多重校正。','Colours encode local spatial association. Check permutations and multiplicity.'):t('颜色表示所选地区估计值，灰色表示未匹配或缺失。','Colours show regional estimates. Grey denotes unmatched or missing data.'),
    lisa?found.map(([k,v])=>k+' '+v).join(' · ')||t('无局部类别。','No local classes.'):t('有效地区 ','Locations ')+q.length+t('，数值范围 ',', range ')+extent(q.map(val))+(rate?'%':'')+'.',
    lisa?t('相邻高低值的组合用于提出空间聚集假设。','Neighbouring values suggest spatial clustering hypotheses.'):t('仅描述地区间分布，排名受指标口径、人口基数和不确定性影响。','Compare regional distributions in light of metric, denominator and uncertainty.'),
    t('空间结果依赖边界、邻接规则与缺失地区。地区差异不能推断个人风险。','Boundaries, adjacency and missing regions matter. Area-level results cannot establish individual risk.'),found.slice(0,30)))
 })
}
import {livePlot} from './reading-visual.mjs?v=e0e05098b7eaa4'
const cache=new WeakMap()
function remember(el,render,node=el){
 if(!el)return
 const update=()=>{try{
  const root=after(el,render())
  if(root&&node?.classList?.contains('js-plotly-plot'))livePlot(root,node)
 }catch(e){console.warn('Figure reading unavailable',e.message);after(el,'')}}
 el.dataset.rlReading=''
 cache.set(el,update)
 update()
}
function plotGuide(node,data,lay,context){
 const id=node.id
 const anchor=id==='ma-forest'?node.parentElement:node
 remember(anchor,()=>{
   const t=locale(),a=fromModel(t,id,data,context,lay)||curves(t,id,data,context,lay)
   return figureGuide(a,{sim:!!context.sim})
 },node)
}
export function researchPlots(context={}){
 const pipe=key=>async(node,data,layout,config)=>{
   const out=await window.Plotly[key](node,data,layout,config)
   if(node?.isConnected)plotGuide(node,data,layout,context)
   return out
 }
 return {newPlot:pipe('newPlot'),react:pipe('react')}
}
export function benchmarkNotes(get,scope,v,stats,alg,names,cut){
 for(const [id,k] of [['Conf','conf'],['ROC','roc'],['PR','pr'],['Cal','cal'],['DCA','dca']]){
   remember(get(id),()=>{
      const t=locale()
      const a=predictiveNotes(alg.map(x=>({name:tr(names[x]),metrics:stats[x]})),{n:v.rows,rate:v.positive/v.rows,cut,scope:scope==='oof'?t('开发集折外','Out-of-fold development'):t('内部留出','Internal holdout')})
      return figureGuide(a[k],{closed:k==='conf'})
   })
 }
}
if(typeof document!=='undefined'){
 document.addEventListener('lab-language',()=>document.querySelectorAll('[data-rl-reading]').forEach(q=>cache.get(q)?.()))
 globalThis.LabPlotNotes={primary:(node,result,fig,g)=>plotGuide(node,g.data,g.layout,{result,fig})}
}
