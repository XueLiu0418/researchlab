import {newLongPlate} from './longitudinal-plates.mjs?v=4f315cf3fdc053'
import {h,t,n,svgText as text,svgLine as line,svgFrame,palette} from './labkit.mjs?v=4f315cf3fdc053'
import {xy,interval,matrix,manuscript,short,frame,domain,scale,nice,path,tick,dot} from './atlas-chart.mjs?v=4f315cf3fdc053'
import {mean,variance,sum,quantile} from './causal-data.mjs?v=4f315cf3fdc053'

export const kindName=k=>({gaussian:t('高斯 GBTM','Gaussian GBTM'),mixed:t('随机截距混合','Random-intercept mixture'),logit:t('二元 GBTM','Binary GBTM'),flex:'R · flexmix',kmeans:'K-Means'}[k]||String(k))
export const setName=s=>kindName(s.source||s.kind)
export const modelName=m=>'K = '+m.k+(m.degree?' · '+m.degree+t(' 阶',' order'):'')
export const codeText=k=>({failed:t('拟合失败','Fit failed'),separation:t('疑似完全分离','Possible separation'),local:t('最优解未重复','Optimum not replicated'),small:t('有小类别','Small class'),variance_floor:t('方差到达下限','Variance floor'),boundary:t('随机方差近零','Near-zero random variance'),uncertain:t('归类不确定','Uncertain membership'),unconverged:t('未收敛','Did not converge')}[k]||k)
export const isUsable=m=>m?.converged&&!m.codes.some(c=>['failed','separation','variance_floor'].includes(c))
export const fmtP=p=>p==null?'—':p<.001?'<0.001':n(p)
const pathCode=x=>x.replace(/^w/,'').replace(/\d+$/,'').toUpperCase()
const at=x=>Number(x.match(/\d+$/)?.[0])
export function pathsOf(a){
 return a.parameters.filter(q=>q.op==='~').map(q=>({...q,lag:at(q.lhs)-1,from:pathCode(q.rhs),to:pathCode(q.lhs)}))
}
export function fitLabel(a){
 return a.kind==='growth'?t('增长 · ','Growth ')+a.degree:(a.kind==='ri'?'RI-CLPM':'CLPM')+(a.stationary?t(' · 等值',' · Equal'):t(' · 自由',' · Free'))
}
let gid=0
export function lagDiagram(d,a,visit=1,standardized=false){
 const col=palette(),q=pathsOf(a).filter(z=>z.lag===visit),key='arrow'+(++gid)
 const X=[85,417],Y=[102,254],label=[short(d.xLabel,14),short(d.yLabel,14)]
 let body=''
 X.forEach((x,i)=>{
    body+=text(x,53,'t = '+tick(d.times[visit+i-1]),13,'middle','fill="#596982"')
    Y.forEach((y,j)=>{
      body+=`<rect x="${x-68}" y="${y-23}" width="136" height="46" rx="6" fill="${col[j]}" fill-opacity=".08" stroke="${col[j]}" stroke-width="1.45"/>`
      body+=text(x,y+4,label[j],13.2,'middle',`fill="${col[j]}" font-weight="600"`)
    })
 })
 for(const p of q){
   const from=+(p.from==='Y'),to=+(p.to==='Y'),color=col[from],v=p[standardized?'std.all':'est'],id=key+from+to
   const y0=Y[from]+(to-from)*14,y1=Y[to]+(from-to)*14
   body+=`<defs><marker id="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8Z" fill="${color}"/></marker></defs>`
   body+=line(153,y0,346,y1,color,1.9,`marker-end="url(#${id})" ${v<0?'stroke-dasharray="6 4"':''}`)
   const x=from===to?251:198,y=from===to?y0-10:y0+(y1-y0)*.24
   if(to!==from)body+=`<rect x="${x-29}" y="${y-10}" width="58" height="22" rx="3" fill="white"/>`
   body+=text(x,y+(from===to?0:5),n(v,3),14,'middle',`font-weight="600" fill="${color}"`)
 }
 body+=text(252,319,a.kind==='ri'?t('分离稳定个体差异后的个体内路径','Within-person deviations from stable intercepts'):t('观测水平路径 · 保留个体间差异','Observed levels, including between-person differences'),12.3,'middle')
 body+=text(252,342,t('虚线表示负系数，省略同期协方差及均值','Dashes mark negative paths. Means and covariances omitted.'),11.8,'middle','fill="#596982"')
 return letter=>frame(body,fitLabel(a)+' · '+(standardized?t('标准化路径','Standardized paths'):t('未标准化路径','Unstandardized paths')),letter)
}
function observed(d,group='x',growth=null){
 const points=d.profile.map(v=>({x:v.time,y:v['m'+group],lo:v['m'+group]-1.96*v['sd'+group]/Math.sqrt(v['n'+group]),hi:v['m'+group]+1.96*v['sd'+group]/Math.sqrt(v['n'+group])}))
 const name=group==='x'?d.xLabel:d.yLabel
 const series=[{name:t('观测均值','Observed mean'),errors:true,line:true,data:points}]
 if(growth){
    const coefs=['intercept','slope','quad'].map(k=>growth.parameters.find(p=>p.op==='~1'&&p.lhs===k)?.est||0)
    const curve=Array.from({length:41},(_,i)=>{const z=i*(d.times.at(-1)-d.times[0])/40;return {x:d.times[0]+z,y:coefs[0]+coefs[1]*z+coefs[2]*z*z}})
    series.push({name:t('潜在均值','Latent mean'),points:false,line:true,dash:'5 4',data:curve})
 }
 return xy({title:short(name)+' · '+t('波次均值','Wave means'),series,xlabel:t('测量时间','Time'),ylabel:name,xticks:d.times.length<=7?d.times:undefined,caption:t('观测均值 ± 1.96 SE · 未校正缺失机制','Observed means ± 1.96 SE · unadjusted for missingness')})
}
function lags(d,r,a){
 const rows=[]
 for(const f of r.sem){
   const v=pathsOf(f).filter(q=>q.from!==q.to&&(!f.stationary||q.lag===1))
   if(!f.stationary&&f!==a&&v.length>4)continue
   for(const x of v){
     rows.push({key:(f.kind==='ri'?'RI':'CL')+' · '+x.from+'→'+x.to+(f.stationary?'':' · t'+x.lag),v:x.est,lo:x['ci.lower'],hi:x['ci.upper'],color:palette()[x.from==='X'?0:1]})
   }
 }
 return interval({title:t('跨期路径对照','Cross-lagged paths'),rows,fmt:x=>n(x,3),xlabel:t('未标准化系数及 95% CI','Unstandardized coefficient with 95% CI'),caption:t('CL 为 CLPM，RI 为 RI-CLPM，最多显示 12 项','CL, CLPM. RI, RI-CLPM. Up to 12 estimates.')})
}
function residual(r){
 const d=r.residuals,labels=d.map(x=>x.variable),values=d.map(x=>labels.map(k=>x[k]))
 const peak=Math.max(.01,...values.flat().filter(Number.isFinite).map(Math.abs))
 return matrix({title:t('相关残差矩阵','Correlation residuals'),rows:labels,cols:labels,values,min:-peak,max:peak,show:d.length<=7,caption:t('观测相关减模型隐含相关','Observed minus model-implied correlation')})
}
function spaghetti(d,title){
 const L=75,R=478,T=46,B=314
 const colors=palette(),curves=d.timeline.filter(v=>v.length>=2)
 const sample=curves.length>70?Array.from({length:70},(_,i)=>curves[Math.floor(i*curves.length/70)]):curves
 const flat=sample.flat(),tx=nice(domain(flat.map(x=>x[0])),4,0),ty=nice(domain(flat.map(x=>x[1])),4,.02)
 const X=scale(tx.range,L,R),Y=scale(ty.range,B,T)
 let body=line(L,T,L,B,'#1e2b48',1.35)+line(L,B,R,B,'#1e2b48',1.35)
 for(const v of sample)body+=path(v.map(([x,y])=>[X(x),Y(y)]),colors[0],1.3,'','opacity=".22"')
 tx.ticks.forEach(x=>body+=text(X(x),B+19,tick(x),12,'middle'))
 ty.ticks.forEach(y=>body+=text(L-9,Y(y)+4,tick(y),12,'end'))
 body+=text((L+R)/2,B+43,t('测量时间','Time'),13,'middle')+text(15,(B+T)/2,short(d.xLabel),13,'middle',`transform="rotate(-90 15 ${(B+T)/2})"`)
 return letter=>frame(body,title,letter,t('按数据顺序等距抽取','Evenly spaced by row order')+' · n = '+sample.length)
}
function classes(d,s,m,o){
 const km=s.kind==='kmeans',grid=km?d.times:m.grid
 const indices=grid.length<=7?grid:grid.filter((_,i)=>!(i%Math.ceil(grid.length/5)))
 const series=m.prediction.map((ys,j)=>({name:'G'+(j+1)+' · '+m.groups[j].size,line:true,shape:j,points:grid.length<15,dash:j%3===1?'6 3':j%3===2?'2 3':'',data:grid.map((x,i)=>({x,y:ys[i],lo:km?m.groups[j].q1[i]:undefined,hi:km?m.groups[j].q3[i]:undefined})),band:km&&o.ribbons}))
 if(d.features){
   const show=d.labels.slice(0,15),v=m.centers.map(a=>a.slice(0,15)),max=Math.max(...v.flat().map(Math.abs),.01)
   return matrix({title:t('聚类中心','Cluster centroids'),rows:v.map((_,j)=>'G'+(j+1)),cols:show.map(q=>short(q,9)),values:v,min:-max,max,show:show.length<9,caption:t('聚类尺度 · 前 15 个特征','Clustering scale · first 15 features')})
 }
 const prob=s.source==='logit'
 return xy({title:setName(s)+' · '+modelName(m),series,xticks:indices,xlabel:t('测量时间','Time')+(o.units?' ('+o.units+')':''),ylabel:prob?t('事件概率','Event probability'):d.xLabel,yd:prob?[0,1]:undefined,caption:km?(o.ribbons?t('原尺度均值，阴影为组内四分位区间','Original means with within-group interquartile ranges'):t('原始尺度均值','Means on the original scale')):t('模型均值 · 图例人数按最大后验归类','Model means · counts by modal assignment')})
}
function comparison(s,crit){
 const labels={bic:'BIC',aic:'AIC',icl:'ICL',silhouette:t('轮廓系数','Silhouette'),sse:t('组内平方和','Within-cluster SSE'),ari:t('平均调整 Rand 指数','Mean adjusted Rand index'),db:'Davies–Bouldin',ch:'Calinski–Harabasz'}
 const byOrder=[...new Set(s.models.map(x=>x.degree))]
 const y0=crit==='ari'||crit==='silhouette'
 return xy({title:labels[crit]+' · '+setName(s),xd:s.models.some(q=>q.k>1)?[.85,Math.max(...s.models.map(q=>q.k))+.15]:undefined,yd:y0?[Math.min(0,...s.models.map(m=>m[crit]??0),...(crit==='ari'?s.models.map(m=>m.ari_low??0):[])),1]:undefined,xlabel:t('类别数 K','Number of groups K'),ylabel:labels[crit],xticks:[...new Set(s.models.map(x=>x.k))],series:byOrder.map((degree,j)=>({line:true,shape:j,name:byOrder.length>1?t('阶数 ','Order ')+degree:'',errors:crit==='ari',data:s.models.filter(m=>m.degree===degree&&isUsable(m)&&m[crit]!=null).map(m=>({x:m.k,y:m[crit],lo:m.ari_low,hi:m.ari_high}))})),caption:crit==='ari'?t('误差线为重抽样 2.5%–97.5% 分位数','Resampling quantiles, 2.5% to 97.5%'):y0?t('越大表示组间分离更清晰','Higher scores indicate better separation'):t('只显示可用解，指标不能单独决定分组','Usable fits only. A single criterion is insufficient.')})
}
function categories(s,m){
 const y=m.groups.map((g,j)=>({key:'G'+(j+1)+' · n = '+g.size,v:g.proportion*100,color:palette()[j%palette().length]}))
 return interval({title:t('样本构成','Assigned group sizes'),rows:y,fmt:z=>z.toFixed(1),xlabel:t('样本占比 (%)','Sample share (%)'),caption:s.kind==='kmeans'?t('按离中心的距离归组','Assigned by centroid distance'):t('按最大后验概率归组','Assigned by largest posterior probability')})
}
function projection(s,m){
 const pc=s.projection,n=pc.length
 const step=Math.max(1,Math.ceil(n/900))
 return xy({title:t('聚类的主成分投影','Principal component projection'),series:m.groups.map((g,j)=>({name:'G'+(j+1),shape:j,r:2.9,opacity:.7,data:pc.flatMap(([x,y],i)=>m.labels[i]===j&&i%step===0?[{x,y}]:[])})),xlabel:'PC1 ('+nFixed(100*s.variance[0])+'%)',ylabel:'PC2 ('+nFixed(100*s.variance[1])+'%)',caption:t('聚类使用完整输入空间，图中最多 900 人','Clustering uses all input dimensions. Up to 900 points.')})
}
const nFixed=x=>Number.isFinite(x)?x.toFixed(1):'—'
function uncertainty(m){
 const k=m.k
 const rows=Array.from({length:k},(_,i)=>'G'+(i+1))
 const values=rows.map((_,a)=>{const v=m.posterior.filter((q,i)=>m.labels[i]===a);return rows.map((_,b)=>v.length?mean(v.map(x=>x[b])):null)})
 return matrix({title:t('平均后验概率','Mean posterior probabilities'),rows,cols:rows,values,min:0,max:1,caption:t('行表示指派分组，列表示后验类别','Rows denote assigned groups, columns posterior classes')})
}
export function longFigures(key,d,r,o,v){
 if(v.layout!=='classic'){const p=newLongPlate(d,r,o,v);if(p)return p}
 let a=[],title=''
 if(r.sem){
   const s=r.sem[v.sem]
   title=fitLabel(s)+' · '+d.xLabel+(d.biv?' / '+d.yLabel:'')
   if(d.biv){
      a=[lagDiagram(d,s,v.visit,v.std),lags(d,r,s),observed(d,'x'),observed(d,'y')]
      if(v.residual)a[3]=residual(s)
   }else{
     const rows=s.parameters.filter(x=>['intercept','slope','quad'].includes(x.lhs)&&x.op==='~1').map(x=>({key:x.lhs,v:x.est,lo:x['ci.lower'],hi:x['ci.upper']}))
     a=[spaghetti(d,t('个体观测轨迹','Observed trajectories')),observed(d,'x',s),interval({title:t('增长因子均值','Growth factor means'),rows,xlabel:t('估计值及 95% CI','Estimate with 95% CI')}),residual(s)]
   }
 }else{
   const s=r.sets[v.set],m=s.models.find(x=>x.key===v.model)
   if(!m?.prediction)return null
   title=setName(s)+' · '+modelName(m)+' · '+d.xLabel
   const curves=classes(d,s,m,{...o,ribbons:v.ribbons})
   if(s.kind==='kmeans')a=[curves,projection(s,m),comparison(s,v.kIndex),s.models.some(m=>m.ari!=null)?comparison(s,'ari'):categories(s,m)]
   else a=[curves,s.models.length>1?comparison(s,v.criterion):spaghetti(d,t('个体观测轨迹','Observed trajectories')),categories(s,m),uncertainty(m)]
   if(v.raw&&!d.features)a[2]=spaghetti(d,t('个体观测轨迹','Observed trajectories'))
 }
 const demo=['wide','panel'].includes(d.source)
 title=(demo?t('模拟数据 · ','Simulation · '):'')+title
 return {title,svg:manuscript([[a[0],a[1]],[a[2],a[3]]],title),panels:a.map((x,i)=>({label:'Panel '+String.fromCharCode(97+i),svg:manuscript([[x]],title,false)}))}
}

