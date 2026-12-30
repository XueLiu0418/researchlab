import {axes,axisRange,box,ci,ciV,seq,trace,area,mark,seg,glyph,label,mid,end,muted,ink,mix,tip,tick,white,axis,light,cw,fmt,width,pigments,labels,lin,dotsColor,turns,shorten,placeLabels,ramp,frac,dash,shortnum,count} from './bio-draw.mjs?v=c77bdc12ec2592'
import {singlePlate,figureKey,markLayer} from './paper-frame.mjs?v=c77bdc12ec2592'
import {title,isDensity,isDistribution} from './cf-stats.mjs?v=c77bdc12ec2592'
import {readNote} from './figure-reading.mjs?v=c77bdc12ec2592'
import {extent} from './bio-parse.mjs?v=c77bdc12ec2592'
import {cfURL,sourceCode} from './cf-adapter.mjs?v=c77bdc12ec2592'
const errName=(v,L)=>({none:L('仅均值','Mean only'),sd:'± SD',sem:'± SEM',ci:L('95% t 置信区间','95% t CI')})[v.error]
export const lightFill=c=>mix(c,white,.73)
const visible=(a,n)=>a.length<=n?a:seq(n).map(i=>a[Math.round(i*(a.length-1)/(n-1))])
const slot=(x,y,name,w)=>tip(name,label(x,y,name,w,'middle',13.2,ink,500))
function featurePlot(r,v,C,L){
 const bar=r.k==='bar',half=r.k==='half',boxplot=r.k==='box'
 const keys=bar&&r.series.length>1?figureKey(r.series,C,{shapes:false}):{y:37,svg:''}
 const T=keys.y+27,B=T+395,left=94,right=cw-21,n=r.groups.length,z=r.series.length,span=(right-left)/n
 const limits=[]
 for(const q of r.marks)limits.push(q.min,q.max,...(bar?[q.mean-(q.err||0),q.mean+(q.err||0)]:[]))
 const a=axes({L:left,R:right,T,B,x:axisRange([],{fixed:[0,n],ticks:[]}),y:axisRange(limits,{zero:bar,count:6,outer:.08}),yname:r.ylab,grid:true,yzero:bar})
 const {X,Y}=a,barSpace=Math.min(108,span*.81/z),boxW=Math.min(80,span*.27),halfW=Math.min(82,span*.38)
 let body=keys.svg+a.bg
 const rotation=r.groups.some(x=>width(x,13.2)>span*.89)
 const foot=rotation?94:55
 for(const q of r.marks){
   const c=C[(bar&&z>1?q.i:q.g)%C.length],dark=mix(c,ink,.24),center=X(q.g+.5),x=center+(q.i-(z-1)/2)*barSpace
   let s=''
   if(bar){
     const w=barSpace*.83,zero=Y(0),peak=Y(q.mean)
     s+=box(x-w/2,Math.min(zero,peak),w,Math.abs(zero-peak),lightFill(c),'stroke="'+c+'" stroke-width="1.3"')
     if(q.err!=null)s+=ciV(x,Y(q.mean+q.err),Y(q.mean-q.err),ink,1.45,Math.min(10,w*.22))
   }else if(!boxplot&&q.smooth){
     const path=q.smooth.density.map(([val,d])=>[center-d/q.smooth.peak*halfW,Y(val)])
     const right=half?[[x,Y(q.max)],[x,Y(q.min)]]:path.slice().reverse().map(([u,v])=>[2*center-u,v])
     s+=trace([...path,...right],c,1.45,'',lightFill(c),1,true)
   }
   if(v.raw||boxplot&&v.whiskers==='tukey'){
     const pts=visible(q.a,1400),z2=bar?barSpace*.32:boxplot?boxW*.44:half?halfW*.67:halfW*.66
     pts.forEach((val,i)=>{
       if(!v.raw&&!(val<q.lo||val>q.hi))return
       const jitter=(i*.61803398875+.23+q.g*.16+q.i*.13)%1
       const xx=x+(half?6+jitter*z2:(jitter*2-1)*z2)
       const rad=Math.max(1.25,Math.min(pts.length<26?3.7:pts.length>200?1.75:2.65,z2*.28))
       s+=mark(xx,Y(val),dark,0,rad,white,.48,pts.length>95?.5:.77)
     })
   }
   if(boxplot){
     const w=boxW*.83,y1=Y(q.q1),y3=Y(q.q3)
     s+=ciV(x,Y(v.whiskers==='tukey'?q.hi:q.max),Y(v.whiskers==='tukey'?q.lo:q.min),dark,1.45,w*.28)
     s+=box(x-w/2,y3,w,y1-y3,c,'fill-opacity=".18" stroke="'+dark+'" stroke-width="1.6"')+seg(x-w/2,Y(q.median),x+w/2,Y(q.median),ink,2.4)
   }else if(!bar){
     const u=half?x-3:x
     s+=seg(u,Y(q.q1),u,Y(q.q3),dark,4.3)+mark(u,Y(q.median),white,0,3.7,dark,1.4)
   }
   const detail=q.name+' · '+q.series+' | n = '+q.n+' | '+(bar?L('均值 ','Mean ')+fmt(q.mean,3):L('中位数 ','Median ')+fmt(q.median,3))
   body+=markLayer(q.g,tip(detail,s))
 }
 for(const [i,name] of r.groups.entries()){
   const center=X(i+.5),marks=r.marks.filter(q=>q.g===i)
   const same=marks.length&&marks.every(m=>m.n===marks[0].n)
   const ns=same?'n = '+count(marks[0].n):''
   body+=seg(center,B,center,B+5)
   if(rotation)body+=tip(name,turns(center+3,B+14,shorten(name,93,12.4),-37,'end',12.4))
   else{body+=slot(center,B+23,name,span*.93);if(ns)body+=mid(center,B+41,ns,12,muted)}
 }
 if(r.xlab)body+=mid((left+right)/2,B+foot+5,shorten(r.xlab,739,13.8),13.8,ink,500)
 return {body:body+a.fg,H:B+foot+19}
}
function ridges(r,v,C,L){
 const left=Math.max(167,Math.min(276,Math.max(...r.groups.map(q=>width(q,13.2)))+94)),T=55
 const step=Math.min(98,Math.max(42,478/r.groups.length)),B=T+step*r.groups.length+7,R=cw-24
 const a=axes({L:left,R,T,B,x:axisRange(r.marks.flatMap(q=>[q.min,q.max]),{count:7}),y:axisRange([],{fixed:[0,1]}),noY:true,xname:r.ylab})
 const {X}=a
 let body=end(left-93,T+3,r.xlab||L('分组','Group'),12.6,muted)+end(left-18,T+3,'n',12.6,muted)
 for(const x of axisRange(r.marks.flatMap(q=>[q.min,q.max]),{count:7}).ticks)body+=seg(X(x),T+10,X(x),B,'#e4e8f1',.8)
 for(const q of r.marks){
   const c=C[q.g%C.length],base=T+(q.g+1)*step-8
   const coords=q.smooth?.density.map(([x,y])=>[X(x),base-y/q.smooth.peak*step*.79])
   let content=seg(left,base,R,base,light,1.05)
   if(coords)content+=trace([[X(q.min),base],...coords,[X(q.max),base]],c,1.4,'',lightFill(c),1,true)
   if(v.raw)content+=visible(q.a,800).map(x=>seg(X(x),base+1,X(x),base+5,c,1,'','opacity=".44"')).join('')
   content+=seg(X(q.q1),base,X(q.q3),base,c,3.7)+mark(X(q.median),base,white,0,3.8,c,1.6)
   body+=label(left-91,base-6,q.name,left-101,'end',13.2,ink,500)+end(left-18,base-6,count(q.n),12.8,muted)
   body+=markLayer(q.g,tip(q.name+' · n = '+q.n+' · h = '+fmt(q.smooth?.bandwidth,3),content))
 }
 return {body:body+a.fg,H:B+59}
}
function trends(r,v,C,L){
 const line=r.k==='lines',key=figureKey(r.groups.map((s,i)=>s+'  ·  '+(line?'k':'n')+' = '+r.tracks[i].n),C)
 const T=key.y+28,B=T+373,R=cw-28
 const ys=[],xs=[]
 const display=r.tracks.map(q=>{
   const dots=q.dots
   const [lo,hi]=extent(dots,x=>x.x)
   xs.push(lo,hi)
   const z=[]
   for(const d of dots)ys.push(d.y+d.e,d.y-d.e)
   if(q.fit&&v.trend){
     const f=q.fit
     for(const i of seq(65)){
       const x=lo+(hi-lo)*i/64,y=f.my+(x-f.mx)*f.slope
       const d=v.fitCI?f.q*f.error*Math.sqrt(1/f.n+(x-f.mx)**2/f.xx):0
       ys.push(y-d,y+d);z.push({x,y,d})
     }
   }
   return {...q,z}
 })
 const a=axes({L:99,R,T,B,x:axisRange(xs,{count:6}),y:axisRange(extent(ys),{count:5}),grid:true,xname:shorten(r.xlab,788,14),yname:r.ylab})
 let body=key.svg+a.bg
 const {X,Y}=a
 for(const q of display){
   const c=C[q.i],f=q.z
   let s=''
   if(f.length){
     if(v.fitCI)s+=area([...f.map(z=>[X(z.x),Y(z.y-z.d)]),...f.slice().reverse().map(z=>[X(z.x),Y(z.y+z.d)])],c,.135)
     s+=trace(f.map(z=>[X(z.x),Y(z.y)]),c,2.15,dash(q.i))
   }else if(line)s+=trace(q.dots.map(z=>[X(z.x),Y(z.y)]),c,2.1,dash(q.i))
   for(const z of visible(q.dots,3500)){
     const x=X(z.x),y=Y(z.y)
     const shape=(z.e?ciV(x,Y(z.y+z.e),Y(z.y-z.e),c,1.32,4.1):'')+mark(x,y,c,q.i,line?4.9:q.n>700?2.2:3.85,white,line?1:.7,line?1:.69)
     s+=q.n<=900?tip(q.name+' · '+shortnum(z.x)+' / '+shortnum(z.y)+(z.e?' ± '+shortnum(z.e):''),shape):shape
   }
   body+=markLayer(q.i,s)
 }
 return {body:body+a.fg,H:B+58}
}

function horizontal(r,v,C,L){
 const left=Math.min(265,Math.max(159,Math.max(...r.groups.map(s=>width(s,13.5)))+28)),R=cw-33
 const k=r.cs.length>1?figureKey(r.cs,C,{shapes:false}):{y:39,svg:''}
 const T=k.y+27,step=Math.max(32,Math.min(77,463/r.groups.length)),B=T+step*r.groups.length
 const a=axes({L:left,R,T,B,x:axisRange(r.data.flatMap(q=>[q.x-q.e,q.x+q.e]),{zero:true,count:6}),y:axisRange([],{fixed:[0,1]}),xzero:true,noY:true,xname:r.xlab})
 let body=k.svg+a.bg
 const {X}=a
 for(const [i,q] of r.data.entries()){
   const x=X(q.x),y=T+(i+.5)*step,h=step*.53,c=C[r.cs.indexOf(q.g)%C.length]
   body+=label(left-14,y+4,q.name,left-20,'end',13.5,ink,500)
   let s=box(Math.min(x,X(0)),y-h/2,Math.abs(x-X(0)),h,lightFill(c),'stroke="'+c+'" stroke-width="1.45"')
   if(q.e)s+=ci(X(q.x-q.e),X(q.x+q.e),y,ink,1.6,Math.min(7,h*.26))
   body+=markLayer(i,tip(q.name+' · '+shortnum(q.x)+' ± '+shortnum(q.e),s+mark(x,y,c,0,3.8)))
 }
 return {body:body+seg(X(0),T,X(0),B,axis)+a.fg,H:B+58}
}
function hist(r,v,C,L){
 const T=66,B=443,left=89,R=cw-21,span=extent(r.data,x=>x.x)
 const a=axes({L:left,R,T,B,x:axisRange([],{fixed:[span[0]-r.bw/2,span[1]+r.bw/2],count:8}),y:axisRange(r.data.map(q=>q.n),{zero:true,count:5}),grid:true,xname:r.xlab,yname:r.ylab})
 const {X,Y}=a
 let body=a.bg
 for(const [i,q] of r.data.entries()){
    const x=X(q.x-r.bw/2),x2=X(q.x+r.bw/2),y=Y(q.n)
    const c=mix(C[0],white,.14+(1-q.n/Math.max(...r.data.map(q=>q.n)))*.43)
    body+=markLayer(Math.floor(i*7/r.data.length),tip(shortnum(q.x)+' · n = '+count(q.n),box(x,y,x2-x,Y(0)-y,c,'stroke="'+white+'" stroke-width="1"')))
 }
 return {body:body+a.fg,H:B+59}
}
function heat(r,v,C,L){
 const left=Math.max(128,Math.min(244,Math.max(...r.groups.map(s=>width(s)))+22)),R=cw-30
 const T=125,rowH=Math.min(80,Math.max(29,478/r.groups.length)),B=T+rowH*r.groups.length,colW=(R-left)/r.cols.length
 const low=r.pc?0:r.lo,high=r.pc?100:r.hi,scale=x=>high===low?.5:(x-low)/(high-low)
 const paint=p=>{const val=low+(high-low)*p;return low<0&&high>0?(val<0?mix(white,C[0],val/low):mix(white,C[1],val/high)):mix('#f9faff',C[0],p)}
 let body=label(left,63,r.ylab,R-left-364,'start',13.6,ink,600)+ramp(R-264,52,190,11,paint,72)+end(R-274,63,shortnum(low),12.8,muted)+glyph(R-65,63,shortnum(high),12.8,'start',muted)
 const map=new Map(r.data.map(q=>[JSON.stringify([q.row,q.col]),q.value]))
 for(const [j,c] of r.cols.entries())body+=slot(left+(j+.5)*colW,T-15,c,colW*.94)
 for(const [i,q] of r.groups.entries()){
   const y=T+i*rowH
   body+=label(left-16,y+rowH/2+4,q,left-24,'end',13.4,ink,500)
   let layer=''
   for(const [j,c] of r.cols.entries()){
     const x=left+j*colW,m=map.get(JSON.stringify([q,c])),color=m!=null?paint(scale(m)):'#eaeef2'
     const txt=m!=null?fmt(m,2)+(r.pc?'%':''):'—'
     layer+=tip(q+' / '+c+' · '+txt,box(x+1,y+1,colW-1.8,rowH-1.8,color)+(v.stepLabels&&width(txt,13)<colW-4?mid(x+colW/2,y+rowH/2+4.4,txt,13,dotsColor(color),500):''))
   }
   body+=markLayer(i,layer)
 }
 return {body,H:B+19}
}
function interpretation(s,L){
 const {kind:k,input,v,model:r}=s
 const name=title(k,L),src=input.label||L('导入数据','Imported data')
 let caption='',read='',conclusion='',limit='',suffix=''
 const alerts=[],metrics=[[L('输入行','Rows'),count(r.n)],[L('有效数值','Values'),count(r.total)],[L('排除行','Excluded'),count(r.dropped)],[L('缺测值','Missing'),count(r.missing)]]
 if(isDistribution(k)){
   const bar=k==='bar',what=bar?L('均值','mean'):L('中位数','median')
   const show=r.marks.slice(0,4),unit=q=>q.name+(r.series.length>1?' / '+q.series:'')
   suffix=bar?errName(v,L):k==='box'?(v.whiskers==='range'?L('最小值至最大值','Min to max'):'1.5 × IQR'):'KDE  ·  h × '+shortnum(Number(v.factor))
   caption=L('按组展示 '+r.total+' 个数值。','Grouped display of '+r.total+' measurements. ')+(bar?L('柱高表示均值。','Bars show means. ')+suffix+L('。','.'):k==='box'?L('箱体表示四分位距，箱内线为中位数。须线规则为 ','Boxes cover the IQR with the median inside. Whiskers use ')+suffix+'.':L('圆点与粗线给出中位数和四分位距。高斯核密度按组峰值缩放，只绘至实测范围。','Median dots and IQR bars accompany Gaussian kernel densities, each scaled to its own peak and clipped to observed values.'))
   read=show.map(q=>unit(q)+' (n = '+q.n+') '+what+' '+fmt(q[bar?'mean':'median'],3)+(bar&&q.err!=null?' ± '+fmt(q.err,3):'')).join(' · ')
   const series=r.series[0],scan=r.marks.filter(q=>q.series===series),vals=scan.map(q=>q[bar?'mean':'median']),[lo,hi]=extent(vals)
   conclusion=hi>lo?L(series+' 的组间'+what+'范围为 '+fmt(lo,3)+' 至 '+fmt(hi,3)+'，跨度为 '+fmt(hi-lo,3)+'。','Across groups, the '+what+' of '+series+' spans '+fmt(lo,3)+' to '+fmt(hi,3)+' (range '+fmt(hi-lo,3)+').'):L(series+' 在已展示组内的'+what+'为 '+fmt(lo,3)+'。','The displayed '+what+' for '+series+' is '+fmt(lo,3)+'.')
   limit=bar?L('不同列以各列非缺失值单独汇总。同一受试者的重复数值不构成独立样本。组内误差线不能检验组间差异。','Columns use their own observed values. Repeated measures do not count as independent subjects. Within-group intervals do not test contrasts.'):L('仅描述分布。密度形状受带宽和样本量影响，组间位置差异需要与设计相符的检验。','These are descriptive summaries. Density shape depends on bandwidth and sample size. Group comparisons require design-appropriate tests.')
   if(bar&&v.error!=='none'&&r.marks.some(q=>q.n===1))alerts.push(L('单个观测无法估计误差线。','No uncertainty bar for a single observation.'))
   if(r.sparse)alerts.push(L('有 '+r.sparse+' 组样本不足 3 个或缺少变异，未估计密度。',r.sparse+' groups have fewer than 3 observations or no useful spread. Densities omitted.'))
   if(String(v.y||'').includes('log10:'))alerts.push(L('请核对对数变换和列单位。','Check units and log transforms.'))
 }else if(k==='scatter'||k==='lines'){
   const line=k==='lines',a=r.tracks[0],n=r.tracks.length
   suffix=line?(v.err||L('无误差线','No intervals')):(v.trend?(v.fitCI?'OLS  ·  95% CI':'OLS'):L('仅观测点','Observations'))
   caption=L(n+' 组、'+r.total+' 个有效坐标。',n+' groups, '+r.total+' complete points. ')+(line?L('按横坐标升序连接，误差半宽来自原表。','Lines follow increasing x. Half-widths, when present, are supplied.'):L('坐标为 '+r.xlab+' 与 '+r.ylab+'。','Axes show '+r.xlab+' and '+r.ylab+'. ')+(v.trend?L('按组拟合普通最小二乘直线。','Lines use separate least-squares fits. '):'')+(v.trend&&v.fitCI?L('色带为条件均值的逐点 95% 置信区间。','Bands show pointwise 95% intervals for the mean.'):'' ))
   read=r.tracks.slice(0,4).map(q=>q.name+' (n = '+q.n+') '+(line?fmt(q.dots[0].y)+' → '+fmt(q.dots.at(-1).y):q.fit?'r = '+fmt(q.fit.r,3)+' · β = '+fmt(q.fit.slope,3):L('无法拟合','No fit'))).join(' · ')
   conclusion=line?L(a.name+' 首末点相差 '+fmt(a.dots.at(-1).y-a.dots[0].y,3)+'。',a.name+' changes by '+fmt(a.dots.at(-1).y-a.dots[0].y,3)+' between displayed endpoints.'):a.fit?L(a.name+' 在图示尺度上的斜率为 '+fmt(a.fit.slope,3)+'，95% CI '+fmt(a.fit.lo,3)+' 至 '+fmt(a.fit.hi,3)+'。','The slope for '+a.name+' on the plotted scale is '+fmt(a.fit.slope,3)+' (95% CI '+fmt(a.fit.lo,3)+' to '+fmt(a.fit.hi,3)+').'):L('首组没有足够的变异或观测，无法估计线性趋势。','A slope cannot be estimated for the first group.')
   limit=line?L('连接线仅表示观测顺序。缺失时点没有插补。重复观测的组内相关性与随访流失需另行建模。','Lines indicate order only. No values were imputed. Model within-subject dependence and attrition separately.'):L('均值区间要求线性、独立和方差齐性，不能当作个体预测区间。斜率是未调整的关联。','Mean intervals assume linearity, independent errors and constant variance. They do not cover new individuals. Slopes are unadjusted associations.')
 }else if(k==='hist'){
   const q=r.data.reduce((a,b)=>b.n>a.n?b:a)
   suffix='n = '+count(r.total)+'  ·  Δ = '+shortnum(r.bw)
   metrics[1]=[L('频数总和','Total count'),count(r.total)]
   caption=L('按等宽区间显示频数。','Counts in equal-width bins. ')+(v.freq?L('横坐标由输入的分箱中心确定。','Bin centres come from the table.'):L('左闭右开，末箱含最右端点。','Bins are left-inclusive, with the maximum in the last bin.'))
   read=L('最高箱的中心为 '+shortnum(q.x)+'，共 '+q.n+' 次。','A highest bin is centred at '+shortnum(q.x)+' with '+q.n+' observations.')
   conclusion=L('该箱占全部频数的 ','This bin contains ')+frac(q.n,r.total)+L('。',' of the total.')
   limit=L('改变分箱宽度或起点会改变分布外观。分箱计数无法恢复逐条数值。','Origin and width affect the visible pattern. Binned counts cannot recover individual values.')
 }else{
   const hot=k==='heat',q=r.data.filter(q=>!hot||q.value!=null).slice().sort((a,b)=>hot?b.value-a.value:b.x-a.x)[0]
   suffix=hot?shorten(r.ylab,196):v.err||L('已汇总','Summary')
   caption=hot?L('颜色表示单元格数值，缺失位置留灰。','Colour encodes cell values. Grey indicates missing entries.'):L('柱形为输入值，误差线按输入半宽绘制。','Bars show the reported values. Intervals use supplied half-widths.')
   read=hot?L('实测范围为 ','Observed range ')+shortnum(r.lo)+' – '+shortnum(r.hi):L('共有 ','There are ')+r.groups.length+L(' 个类别，最大输入值对应 ',' categories. The largest input corresponds to ')+q.name+'.'
   conclusion=(hot?q.row+' / '+q.col:q.name)+L(' 的数值为 ',' has a value of ')+shortnum(hot?q.value:q.x)+(hot?(r.pc?'%':''):(v.err?' ± '+shortnum(q.e):''))+'.'
   limit=L('输入是汇总值，缺少原始观测时不能重算分布或检验。跨列比较前请核对量纲与分母。','These are summaries. Tests and distributions require raw observations. Confirm units and denominators across columns.')
 }
 if(r.thin)alerts.push(L('图面只展示分位抽样点，汇总统计使用全部有效值。','Only rank-spaced observations are drawn. All valid observations enter summaries.'))
 if(r.empty||r.missing||r.dropped)alerts.push(L('排除 '+r.dropped+' 行，另有 '+r.missing+' 个缺失值和 '+r.empty+' 个空组合。','Excluded '+r.dropped+' rows, '+r.missing+' missing values and '+r.empty+' empty cells.'))
 const refs=[[L('数据呈现','Data presentation')+' · PLOS Biology','https://doi.org/10.1371/journal.pbio.1002128']]
 if(sourceCode(k))refs.push(['Cell_Data_Fig · '+sourceCode(k),cfURL])
 if(input.demo&&input.ref===sampleRef(k))refs.unshift([src,input.ref])
 const note=readNote(name,src+' · '+caption.replace(/。$/g,L('。','.')),read,conclusion,[limit,...alerts].join(' '))
 return {title:name,note,metrics,suffix,alerts,refs,sim:!!input.sim}
}
import {sample as publicSample} from './cf-stats.mjs?v=c77bdc12ec2592'
const sampleRef=k=>publicSample(k).ref
export function cellFigure(s){
 const {kind:k,v,model:r}=s,C=pigments(v),L=labels(v)
 const draw=k==='ridge'?ridges:isDistribution(k)?featurePlot:k==='hist'?hist:k==='heat'?heat:k==='horizontal'?horizontal:trends
 return singlePlate(v,{...interpretation(s,L),...draw(r,v,C,L)})
}

