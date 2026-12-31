import {labels,colors,plate,seq,seg,axes,axisRange,trace,area,box,mark,glyph,mid,end,muted,ink,white,light,wash,short,tick,thin,avg} from './clinical-art.mjs?v=2828c03623818f'
import {readNote,dec,pct} from './figure-reading.mjs?v=2828c03623818f'
import {attachNotes} from './analysis-plate.mjs?v=2828c03623818f'
import {modelNames} from './series-engine.mjs?v=2828c03623818f'
export const seriesRefs=[['Rolling origins','https://otexts.com/fpp3/tscv.html'],['Classical decomposition','https://otexts.com/fpp3/classical-decomposition.html'],['Benchmarks','https://otexts.com/fpp3/simple-methods.html'],['Forecast errors','https://otexts.com/fpp3/accuracy.html']]
const xTicks=(total,limit)=>thin(seq(total),limit)
const dr=(a,d=2)=>dec(a,d)
export function seriesPlate(r,v){
 const t=labels(v),cs=colors(v),s=r.summary,o=r.opts,last=r.horizon.at(-1),names=modelNames(t),model=names[s.which]
 const best=r.scores[0],selected=r.scores.find(q=>q.name===s.which)
 const title=t('时间序列与滚动验证','Time series and rolling validation')
 const m=s.metric.toUpperCase(),L=s.n+s.h
 const unit=o.unit||o.y,tag=o.demo?t('英国 · '+({total:'合计',male:'男性',female:'女性'}[o.y]||o.y),'UK · '+o.y):short(o.title||o.y,28)
 const K=100*s.alpha,has=s.coverage!=null
 const study=t(`${r.labels[0]} 至 ${r.labels[s.n-1]} 共 ${s.n} 期。测试期从 ${r.labels[s.split]} 开始。`,`${s.n} observations from ${r.labels[0]} to ${r.labels[s.n-1]}. Testing begins at ${r.labels[s.split]}.`)
 const forecast=t(`${model}对 ${last.time} 的第 ${s.h} 步预测为 ${dr(last.forecast)}`,`The ${s.h}-step ${model} forecast at ${last.time} is ${dr(last.forecast)}`)+
 (has?t(`，${K}% 经验区间为 ${dr(last.lo)} 至 ${dr(last.hi)}。`,`, with a ${K}% empirical interval of ${dr(last.lo)} to ${dr(last.hi)}.`):t('。可用验证起点不足，未给出经验区间。','. Too few validation origins to estimate the interval.'))
 const score=t(`在 ${s.origins.validation} 个验证起点，${names[best.name]}的 ${m} 最低（${dr(best.valid[s.metric])}）。${model}在 ${s.origins.test} 个测试起点的 ${m} 为 ${dr(selected.test[s.metric])}。`,`Over ${s.origins.validation} validation origins, ${names[best.name]} had the smallest ${m} (${dr(best.valid[s.metric])}). The ${model} test ${m} was ${dr(selected.test[s.metric])} across ${s.origins.test} origins.`)
 const boundary=t('滚动回测窗口有重叠。经验带仅依赖过去误差，验证期同时用于选模时可能偏乐观。结构突变可能使外推失效。','Rolling windows overlap. Empirical intervals reflect earlier errors and can be optimistic after validation-based model selection. Structural breaks may invalidate forecasts.')
 const proper=t('同一目标期可由不同起点预测，误差并非独立样本。不能从回测推断干预效果。','Multiple origins can predict the same target. Errors are dependent and cannot establish intervention effects.')
 const selectText=o.model==='auto'?t('自动选择仅比较验证期误差。','Automatic selection uses validation error only.'):t('模型由使用者指定。','The model was chosen manually.')
 const yrange=[...r.y,...r.horizon.flatMap(v=>[v.lo,v.forecast,v.hi]),...r.one.map(q=>q.pred)].filter(Number.isFinite)
 const p1={name:short(tag,31)+' · '+t('序列与预测','Observations and forecast'),note:model,h:313,
  caption:t('实线为实际观测。测试段的橙色点为共同滚动起点的一步预测。末段为用全部已观测数据重拟合后的外推。','The solid line shows observations. Orange points show one-step forecasts at common test origins. The final segment is refit on all observed data.')+
  (has?t(` 浅带按每一步验证绝对误差的第 ${s.calibrationOrder} 个顺序统计量构造。`,` Shading uses order statistic ${s.calibrationOrder} of validation absolute errors at each horizon.`):''),
  draw:w=>{
   const L0=86,R=w-36,rawCap=(o.freq==='day'?8:10),pp=axisRange([],{fixed:[0,L-1],ticks:xTicks(L,rawCap)})
   const {X,Y,T,B,bg,fg}=axes({L:L0,R,T:63,B:271,x:pp,y:axisRange(yrange,{count:5}),fx:i=>r.labels[i],yname:short(unit,20),grid:true})
   let text=box(X(s.split-.5),T,X(s.n-.5)-X(s.split-.5),B-T,wash)+bg
   const legend=[[t('观测','Observed'),ink],[t('一步回测','One-step test'),cs[1]],[t('外推','Forecast'),cs[0]]]
   if(has)legend.push([K+t('% 经验带','% empirical band'),cs[0]])
   for(const [i,[label,c]] of legend.entries()){
      const x=L0+180*i
      text+=(i===1?mark(x+10,41,c,1,4):i===3?box(x,36,22,10,c,'opacity=".18"'):seg(x,41,x+22,41,c,2,i===2?'6 3':''))+glyph(x+31,46,label,13)
   }
   text+=seg(X(s.split-.5),T,X(s.split-.5),B,muted,1,'4 3')+seg(X(s.n-.5),T,X(s.n-.5),B,cs[0],1.3,'4 3')
   if(has){
     const p=r.horizon.map((q,i)=>[X(s.n+i),Y(q.hi)]),d=r.horizon.map((q,i)=>[X(s.n+i),Y(q.lo)]).reverse()
     if(p.length===1)text+=seg(p[0][0],p[0][1],p[0][0],d[0][1],cs[0],3)
     else text+=area([...p,...d],cs[0],.18)
   }
   text+=trace(r.y.map((y,i)=>[X(i),Y(y)]),ink,s.n>1000?.9:1.85)
   if(s.n<=130)text+=r.y.map((y,i)=>mark(X(i),Y(y),ink,0,2.85,white,.7)).join('')
   text+=r.one.map(q=>mark(X(q.index),Y(q.pred),cs[1],1,3.3,white,.85)).join('')
   const future=[[X(s.n-1),Y(r.y.at(-1))],...r.horizon.map((q,i)=>[X(s.n+i),Y(q.forecast)])]
   text+=trace(future,cs[0],2.1,'5 3')+future.slice(1).map(([x,y])=>mark(x,y,cs[0],3,3.6,white,.7)).join('')
   return text+fg
 }}
 const p2={name:t('同起点误差比较','Common-origin error'),note:m,h:261,w:493,
  caption:t('各行按验证误差升序排列。空心圆为验证期，方形为后段测试。每个起点各步长同权。','Rows are sorted by validation error. Open circles show validation, squares show testing. All horizons receive equal weight per origin.'),
  draw:w=>{
   const max=Math.max(1e-6,...r.scores.flatMap(q=>[q.valid[s.metric],q.test[s.metric]]))
   const {X,Y,T,B,bg,fg,L}=axes({L:156,R:w-25,T:60,B:219,x:axisRange([],{fixed:[0,max*1.1],count:4}),y:axisRange([],{fixed:[0,1]}),noY:true})
   let z=mark(12,42,white,0,4,cs[0],2)+glyph(23,46,t('验证','Validation'),13)+mark(156,42,cs[1],1,4)+glyph(167,46,t('测试','Test'),13)+bg
   for(const [i,q] of r.scores.entries()){
      const y=T+(i+.5)*(B-T)/r.scores.length,x1=X(q.valid[s.metric]),x2=X(q.test[s.metric])
      z+=glyph(6,y+4,names[q.name],13.6,'start',q.name===s.which?cs[0]:ink,q.name===s.which?700:400)
      z+=seg(L,y,w-24,y,light,.85,'3 3')+seg(x1,y,x2,y,muted,1.3)+mark(x1,y,white,0,5.1,cs[0],1.85)+mark(x2,y,cs[1],1,4)
   }
   return z+fg
 }}
 const p3={name:t('各步长测试误差','Test error by horizon'),note:t('绝对误差','Absolute error'),w:495,h:261,caption:t('竖条为各预测步的测试 MAE，菱形为 RMSE。两者单位与观测值一致。','Bars show test MAE by lead time. Diamonds indicate RMSE. Both are on the outcome scale.'),
  draw:w=>{
    const {X,Y,bg,fg,B,L,R}=axes({L:71,R:w-16,T:49,B:211,x:axisRange([],{fixed:[.5,s.h+.5],ticks:thin(seq(s.h).map(i=>i+1),9)}),y:axisRange([0,...r.horizon.map(q=>q.rmse)],{low:0,zero:true}),xname:t('预测步数','Forecast horizon'),yname:short(unit,16),grid:true})
    const step=Math.min(42,(R-L)/s.h*.55)
    return bg+r.horizon.map(q=>box(X(q.step)-step/2,Y(q.mae),step,B-Y(q.mae),cs[0],'opacity=".8"')+mark(X(q.step),Y(q.rmse),cs[1],3,4.2)).join('')+fg
  }}
 const p4={name:t('加法分解的季节项','Additive seasonal component'),w:493,h:252,note:'m = '+s.m,caption:t('用全序列居中移动平均提取趋势，按周期位置平均去趋势值并中心化。该图仅用于描述，未参与预测。','A centred moving average over the full series estimates trend. Detrended phase means are centred. These descriptive components are excluded from forecasting.'),
  draw:w=>{
    const a=r.detail.season
    const {X,Y,bg,fg}=axes({L:69,R:w-18,T:43,B:196,x:axisRange([],{fixed:[-.5,s.m-.5],ticks:thin(seq(s.m),12)}),y:axisRange(a,{zero:true}),yzero:true,xname:t('周期内序号','Seasonal position'),yname:t('季节偏差','Seasonal effect'),fx:i=>i+1})
    return bg+a.map((z,i)=>seg(X(i),Y(0),X(i),Y(z),z>0?cs[1]:cs[0],2)+mark(X(i),Y(z),z>0?cs[1]:cs[0],0,3.65)).join('')+fg
  }}
 const p5={name:t('一步误差自相关','One-step error autocorrelation'),note:'n = '+r.one.length,w:r.detail?495:1016,h:252,
   caption:t('各滞后下的实心点为一步回测残差自相关，误差取观测值减预测值。','Points show autocorrelation by lag in one-step test errors, defined as observed minus forecast.'),
   draw:w=>{
     if(!r.corr.length)return mid(w/2,130,t('误差为常数，相关系数不可估。','Constant errors. Correlation unavailable.'),14)
     const {X,Y,bg,fg}=axes({L:64,R:w-20,T:43,B:196,x:axisRange([],{fixed:[.5,r.corr.length+.5],ticks:thin(seq(r.corr.length).map(i=>i+1),10)}),y:axisRange([],{fixed:[-1,1],ticks:[-1,-.5,0,.5,1]}),xname:t('滞后阶数','Lag'),yname:'ACF',yzero:true})
     return bg+r.corr.map((z,i)=>seg(X(i+1),Y(0),X(i+1),Y(z),cs[0],1.8)+mark(X(i+1),Y(z),cs[0],0,3.4)).join('')+fg
   }}
 const rows=[[p1],[p2,p3],r.detail?[p4,p5]:[p5]]
 const worst=r.horizon.slice().sort((a,b)=>b.mae-a.mae)[0]
 const coverage=has?t(`合并各步测试预测，观测值落入区间的比例为 ${pct(s.coverage)}。`,`Empirical test coverage across horizons was ${pct(s.coverage)}.`):t('验证起点不足，不报告区间覆盖。','Too few origins for coverage.')
 const err=s.h===1?t('仅设定一个预测步长，无法比较不同步长的误差。','Only one horizon was requested. No comparison across horizons is possible.'):r.horizon.every(q=>q.mae===worst.mae)?t('各步长的平均绝对误差相同。','All horizons had the same MAE.'):t(`第 ${worst.step} 步的平均绝对误差最大（${dr(worst.mae)}）。`,`Horizon ${worst.step} had the largest MAE (${dr(worst.mae)}).`)
 const results=[readNote('',p1.caption,study+' '+forecast,coverage,boundary,[[last.time,dr(last.forecast,5)],['N',s.n]]),readNote('',p2.caption,score,selectText,proper,r.scores.map(q=>[names[q.name],dr(q.valid[s.metric],4),dr(q.test[s.metric],4)])),readNote('',p3.caption,s.h===1?t('一步预测的平均绝对误差为 '+dr(last.mae)+'。','One-step MAE was '+dr(last.mae)+'.'):t('第 1 步和第 '+s.h+' 步的平均绝对误差分别为 '+dr(r.horizon[0].mae)+' 和 '+dr(last.mae)+'。','MAE was '+dr(r.horizon[0].mae)+' at one step and '+dr(last.mae)+' at '+s.h+' steps.'),err,proper)]
 if(r.detail){
    const z=r.detail.season,mx=Math.max(...z),mn=Math.min(...z)
    results.push(readNote('',p4.caption,t(`季节项最小 ${dr(mn)}，最大 ${dr(mx)}。`,`Seasonal components ranged from ${dr(mn)} to ${dr(mx)}.`),mx===mn?t('周期位置之间没有观察到差异。','The phases have identical seasonal estimates.'):t(`周期内第 ${z.indexOf(mx)+1} 个位置的平均偏差最大。`,`The largest mean deviation is at position ${z.indexOf(mx)+1}.`),t('周期从输入的第一个时间点开始。居中平滑会用到后续观测值，只作描述。','Positions start at the first observation. Centred smoothing uses future points and is descriptive only.')))
 }
 const strongest=r.corr.map((z,i)=>[i+1,z]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))[0]
 results.push(readNote('',p5.caption,t(`共 ${r.one.length} 个一步误差。`,`There are ${r.one.length} one-step errors.`),strongest?t(`滞后 ${strongest[0]} 的样本自相关绝对值最大，系数为 ${dr(strongest[1],3)}。`,`The largest absolute ACF was at lag ${strongest[0]}, with coefficient ${dr(strongest[1],3)}.`):t('误差无变异，无法估算自相关。','Constant errors preclude correlation.'),t('测试起点有限，图中峰值不是独立性检验。','Few test origins are available. A peak does not constitute an independence test.')))
 const p=plate({v,title,rows,subtitle:[...new Set([tag,...(o.demo?[]:[o.y]),unit]),r.labels[0]+' – '+r.labels[s.n-1],s.origins.validation+' + '+s.origins.test+' '+t('起点','origins')].join('   '),caption:rows.flat().map((q,i)=>'abcde'[i]+', '+q.caption).join(' '),refs:seriesRefs,details:[{name:'forecast',data:[['time','forecast','lo','hi'],...r.horizon.map(q=>[q.time,q.forecast,q.lo,q.hi])]}]})
 return attachNotes(p,v,readNote(title,p.caption,study+' '+score,forecast+' '+coverage,boundary+' '+proper,[['n',s.n],['h',s.h],[model+' · '+m,dr(selected.test[s.metric],4)]]),results)
}
