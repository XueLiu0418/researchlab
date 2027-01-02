import {manuscript,xy,interval,matrix,unique,valid,domain,short,tick} from './atlas-chart.mjs?v=e268544052fa96'
import {palette,t,n,svgText} from './labkit.mjs?v=e268544052fa96'
const by=(a,k)=>unique(a.map(d=>d[k]))
function trend(x,key,name,col=0,meta={}){
 return {data:x.map(r=>({x:r.year,y:r[key],lo:r.lower,hi:r.upper})),line:true,name,color:palette()[col],shape:col,gaps:true,...meta}
}
const fmt=v=>n(v,2)
function trendAxis(title,ylabel,series,props={}){return xy({title,xlabel:t('年份','Year'),ylabel,year:true,series,...props})}
export function figureOptions(d){
 const a=d.tables
 if(d.method==='trend')return by(a.annual,'location')
 if(d.method==='ages')return by(a.standard_rates,'location')
 if(d.method==='system')return by(a.residuals,'criterion')
 if(d.method==='valid')return by(a.matches,'criterion')
 if(d.method==='mismatch')return Array.from({length:Math.ceil(a.gaps.length/12)},(_,i)=>String(i+1))
 if(d.method==='draws')return Array.from({length:Math.ceil(a.draw_check.length/12)},(_,i)=>String(i+1))
 return []
}
export function graphic(d,focus,units=''){
 const c=palette(),a=d.tables,o=d.parameters,s=d.stats
 const loc=focus||figureOptions(d)[0],label=units||o.outcome||t('估计值','Estimate')
 let one,two,others=[],message=''
 const quoted=t('估计值','Estimate'),year=t('年份','Year'),xname=o.index==='qci'?'QCI':label
 if(d.method==='trend'){
    const r=a.annual.filter(x=>x.location===loc),e=a.trends.find(x=>x.location===loc)
    one=trendAxis(loc+' · '+t('拟合趋势','Fitted trends'),label,[
      trend(r,'estimate',quoted,0,{line:false,band:true,r:4.4}),trend(r,'fitted',t('分段拟合','Piecewise'),1,{points:false}),trend(r,'single',t('单斜率','Single'),2,{points:false,dash:'5 4'})],
      {caption:`EAPC ${fmt(e.eapc)}%   ·   AAPC ${fmt(e.aapc)}%`,refs:e.knots?e.knots.split(',').map(x=>({x:+x})):[]})
    const rows=a.segments.filter(v=>v.location===loc).map(r=>({key:`${r.start}–${r.end}`,v:r.apc,lo:r.ci_low,hi:r.ci_high,color:c[1]}))
    rows.push({key:'AAPC',v:e.aapc,lo:e.aapc_low,hi:e.aapc_high,color:c[2]},{key:'EAPC',v:e.eapc,lo:e.ci_low,hi:e.ci_high,color:c[0]})
    two=interval({title:t('年度变化率和区间','Annual change and intervals'),xlabel:t('年度变化率（%）','Annual change (%)'),rows,fmt,caption:`95% CI  ·  Bartlett HAC (${s.lag})`})
    message=t('图 a 为年度估计与连续分段拟合。原始上下限存在时显示区间色带。图 b 为各时段和全期斜率的回归区间。','Panel a shows annual estimates with continuous fits and source bands where supplied. Panel b shows regression intervals for segment and overall changes.')
 }else if(d.method==='ages'){
    const r=a.standard_rates.filter(x=>x.location===loc),w=a.components.find(q=>q.location===loc)
    one=trendAxis(loc+' · '+t('年龄标化','Age standardisation'),label,[
      trend(r,'asr',t('年龄标化率','Standardised rate'),0),trend(r,'crude',t('粗率','Crude rate'),1,{dash:'5 4'})])
    two=interval({title:t('绝对数量变化的分解','Decomposition of the change in counts'),xlabel:t('数量变化','Change in number'),
        rows:['growth','ageing','rate','net'].map((k,i)=>({key:[t('人口增长','Population size'),t('年龄结构','Age structure'),t('年龄别率','Age-specific rates'),t('净变化','Net change')][i],v:w[k],color:[c[0],c[1],c[2],'#263843'][i],shape:i})),fmt:v=>tick(+v.toPrecision(4)),caption:`${d.start}–${d.end}   ·   ${t('六种顺序取均值','Mean over six orderings')}`})
    message=t('图 a 采用同一标准人口直接标化。图 b 将首末年总量差分成三项边际贡献，按六种替换次序取均值。','Panel a uses direct standardisation with one population standard. Panel b averages the three marginal components across all six substitution orders.')
 }else if(d.method==='equity'){
    const z=a.inequality.at(-1),points=a.ranked.filter(q=>q.year===z.year),top=Math.max(...points.map(q=>q.population))
    one=xy({title:z.year+' · '+t('绝对不平等斜率','Slope index of inequality'),xlabel:`${s.rank} · ${t('人口累计中点秩','Population midpoint rank')}`,ylabel:label,xd:[0,1],xticks:[0,.25,.5,.75,1],
        series:[{data:points.map(q=>({x:q.ridit,y:q.estimate,r:2.6+8*Math.sqrt(q.population/top),label:q.location+' · '+tick(q.estimate)})),opacity:.57},
        {data:[{x:0,y:z.fitted_low},{x:1,y:z.fitted_high}],points:false,line:true,color:c[1]}],
        caption:`SII = ${fmt(z.sii)}   ·   RII = ${fmt(z.rii)}   ·   n = ${z.n}`})
    two=xy({title:t('相对集中曲线','Relative concentration curve'),xlabel:t('累计人口占比','Cumulative population share'),ylabel:t('累计加权指标占比','Cumulative weighted share'),xd:[0,1],yd:[0,1],xticks:[0,.25,.5,.75,1],yticks:[0,.25,.5,.75,1],equal:true,
        series:by(a.concentration,'year').map((year,i)=>({name:String(year),data:a.concentration.filter(q=>q.year===year).map(r=>({x:r.pop,y:r.share})),line:true,dash:i?'6 4':'',points:false})),
        caption:`RCI (${z.year}) = ${n(z.rci)}`})
    message=t('图 a 以人口为权重，点大小随地区人口增加。图 b 按排序指标从低到高累积，虚线为完全平等线。率的加权份额不能直接解释为病例数份额。','Panel a uses population weights and larger points for more populous locations. Panel b orders locations from low to high rank. The equality diagonal is dashed. Weighted rates need not equal case shares.')
 }else if(d.method==='valid'){
    const data=a.matches.filter(q=>q.criterion===loc),r=a.validation.find(q=>q.method==='Spearman'&&q.criterion===loc)
    one=xy({title:t('外部效度','External validity')+' · '+loc,xlabel:loc,ylabel:'QCI',series:[{name:t('双主成分','Weighted PC1 + PC2'),data:data.map(q=>({x:q.value,y:q.weighted,label:q.location})),opacity:.59},{name:'PC1',shape:1,data:data.map(q=>({x:q.value,y:q.pc1,label:q.location})),opacity:.48}],caption:`Spearman ρ = ${n(r.weighted)}   ·   n = ${r.n}`})
    two=interval({title:t('同一效标下相关系数差','Paired change in correlation'),xlabel:t('双主成分减去单主成分','Weighted minus PC1'),rows:a.validation.map(v=>({key:v.criterion+' · '+v.method,v:v.delta,lo:v.ci_low,hi:v.ci_high,color:c[+(v.method==='Pearson')]})),fmt:v=>n(v,3),caption:t('95% 配对自助法区间','95% paired bootstrap intervals')})
    message=t('每个效标使用相同的配对地区。区间以地区为抽样单位，条件为已拟合的量表。','Both indices use the same matched locations per criterion. Intervals resample locations conditional on the fitted scales.')
 }else if(d.method==='space'){
    const cl=['HH','LL','HL','LH','NS'],values=cl.map(p=>cl.map(q=>a.flow.find(v=>v.baseline_cluster===p&&v.final_cluster===q)?.n||0))
    one=matrix({title:t('空间聚集类别迁移','Transitions in local clusters'),rows:cl.map(x=>d.start+' '+x),cols:cl.map(x=>d.end+' '+x),values,min:0,max:Math.max(...values.flat(),1),digits:0,caption:t('行代表起始年，列代表终止年。单位为地区数。','Rows are baseline. Columns are endpoint. Counts are locations.')})
    const z=domain(a.transitions.flatMap(q=>[q.baseline,q.final]))
    two=xy({title:t('共同地区的端点估计','Endpoint comparison'),xlabel:xname+' · '+d.start,ylabel:xname+' · '+d.end,
       series:[{data:[{x:z[0],y:z[0]},{x:z[1],y:z[1]}],line:true,dash:'5 4',points:false,color:'#7b8a95'},...cl.map((q,i)=>({name:q,data:a.transitions.filter(r=>r.final_cluster===q).map(r=>({x:r.baseline,y:r.final,label:r.location})),shape:i,color:i===4?'#8c989f':c[i]}))],
       caption:a.global_moran.map(x=>x.year+`  I = ${n(x.moran)}`).join('   ·   ')})
    message=t('两端使用相同的邻接图。局部聚类按各端点的 FDR 分类，NS 表示未达到阈值。右图点按终止年类别着色。','Both years use the same adjacency graph. Local classes are adjusted by endpoint. NS denotes a non-significant result. Point colours encode final status.')
 }else if(d.method==='system'){
    const q=a.residuals.filter(r=>r.criterion===loc),r=a.comparison.find(x=>x.model==='SDI + '+loc),xx=domain(q.map(x=>x.x))
    one=xy({title:t('控制 SDI 后的关联','SDI-adjusted association'),xlabel:loc+' · '+t('残差','residual'),ylabel:xname+' · '+t('残差','residual'),refs:[{x:0},{y:0}],series:[{data:q.map(v=>({...v,label:v.location})),opacity:.58},{data:xx.map(x=>({x,y:x*r.fwl_beta})),line:true,points:false,color:c[1]}],caption:`r = ${n(r.partial_r)}   ·   n = ${r.n}`})
    two=interval({title:t('逐个变量加入 SDI 基础模型','Separate SDI-adjusted models'),rows:a.coefficients.filter(r=>r.term!=='SDI'&&r.model==='SDI + '+r.term).map(r=>({key:r.term,v:r.beta,lo:r.ci_low,hi:r.ci_high})),xlabel:t('标准化系数','Standardised coefficient'),caption:'HC3 · 95% CI',fmt})
    message=t('图 a 对结局及解释变量分别剔除线性 SDI 的影响。图 b 展示相同完整样本上各变量的标准化系数。','Both axes in panel a are residualised on linear SDI. Panel b shows standardised coefficients for identical complete-case samples.')
 }else if(d.method==='mismatch'){
    const z=a.gaps.slice((+loc-1)*12,+loc*12)
    one=xy({title:t('风险与服务质量','Risk and quality'),xlabel:t('风险标度','Scaled risk'),ylabel:xname,xd:[0,100],yd:[0,100],series:[{data:[{x:0,y:0},{x:100,y:100}],line:true,dash:'5 4',points:false,color:'#6e7884'},{data:a.gaps.map(r=>({x:r.scale,y:r.quality,label:r.region})),color:c[0],r:5}]})
    two=interval({title:t('区域描述性差值','Regional differences'),rows:z.map(v=>({key:v.region,v:v.gap,color:c[+(v.gap>0)]})),xlabel:t('风险标度减去服务质量','Scaled risk minus quality'),fmt,caption:t('相同颜色表示相同方向','Colours indicate the direction of the difference')})
    message=t('按人口对各风险率与质量分数加权。不同风险可重叠，差值只用于描述当前样本。','Rates and quality are population-weighted. Risks may overlap. Differences are descriptive within this sample.')
 }else if(d.method==='draws'){
    const names=a.draw_check.slice((+loc-1)*12,+loc*12).map(x=>x.location)
    const draw=(measure,title)=>interval({title,xlabel:t('均值及 95% UI','Mean and 95% UI'),zero:measure==='delta',rows:a.draw_intervals.filter(x=>x.measure===measure&&names.includes(x.location)).map(q=>({key:q.location,v:q.mean,lo:q.lower_ui,hi:q.upper_ui,color:c[+(measure==='delta')]})),fmt})
    one=draw('final',d.end+' · '+label);two=draw('delta',t('配对抽样绝对变化','Paired absolute changes'))
    message=t('对各地区相同编号的抽样逐一作差，再计算 2.5% 与 97.5% 分位点。','Endpoint differences are computed for each matched draw before taking 2.5th and 97.5th percentiles.')
 }else{
    one=trendAxis(t('固定末年 SDI 五分组','Fixed endpoint SDI quintiles'),xname,by(a.quintiles,'quintile').map((q,i)=>trend(a.quintiles.filter(r=>r.quintile===q),'average','Q'+q,i,{r:2.5,dash:i===1?'5 3':''})))
    two=interval({title:t('合并与双向固定效应','Pooled and two-way fixed effects'),rows:a.panel_models.map(q=>({key:(q.model==='pooled'?'P · ':'FE · ')+q.term,v:q.beta,lo:q.ci_low,hi:q.ci_high,color:c[+(q.model!=='pooled')]})),xlabel:t('估计系数','Coefficient'),caption:t('按地区聚类的 95% 区间','Location-clustered 95% intervals'),fmt:v=>n(v,3)})
    message=t('图 a 为按末年分组的地区简单平均。图 b 中 P 为合并回归，FE 为双向固定效应回归。','Panel a shows unweighted location means by final-year group. Panel b labels pooled estimates P and two-way fixed-effects estimates FE.')
 }
 const panels=[one,two,...others]
 const caption=(d.source.source==='simulation'?t('模拟数据，仅供演示。','Synthetic data for demonstration. '):'')+message
 const preview=manuscript([panels],caption)
 return {preview,caption,parts:panels.map((p,i)=>manuscript([[()=>p(String.fromCharCode(97+i))]],caption))}
}
