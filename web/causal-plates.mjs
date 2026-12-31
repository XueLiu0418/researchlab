import {ink,white,muted,light,rule,wash,axis,valid,seq,avg,sd,fmt,tick,thin,mix,dotsColor,box,ellipse,seg,glyph,mid,end,turns,g,tip,trace,area,mark,arrow,ci,ciV,dash,colors,axisRange,axes,placeLabels,labels,scale,short,plate,numericTitle,tabLine} from './clinical-art.mjs?v=6c2d9b324fe704'
const groupLabel=i=>'Q'+i
const effectTitle=(d,r,t)=>r.target==='PLR'?t('部分线性系数','Partial linear coefficient'):d.binary?t('风险差','Risk difference'):t('均值差','Mean difference')
const popName=(t,k)=>({ATE:t('总体平均效应','Population average effect'),ATT:t('干预者平均效应','Effect in treated participants'),ATTE:t('干预者平均效应','Effect in treated participants'),ATO:t('重叠人群平均效应','Effect in the overlap population'),PLR:t('部分线性系数','Partial linear coefficient'),ITT:t('起始策略比较','Initiation strategies'),PP:t('持续策略比较','Sustained strategies')})[k]||k
function config(r,d,v){
 const t=labels(v),C=colors(v)
 const names=[t('对照','Comparator'),t('干预','Intervention')]
 const title=popName(t,r.target)+' · '+d.y,sim=['rct','seq','follow','peri'].includes(d.source)
 return {C,t,names,title,sim}
}
function horizontal(L,R,B,range,label,gridTop=null){
 const X=scale([range.min,range.max],L,R)
 let out=seg(L,B,R,B)
 for(const x of range.ticks)out+=seg(X(x),B,X(x),B+5)+mid(X(x),B+21,tick(x),13)
 if(label)out+=mid((L+R)/2,B+43,label,14)
 if(gridTop!==null&&range.min<=0&&range.max>=0)out+=seg(X(0),gridTop,X(0),B,rule,1.15,'5 4')
 return out
}
function overlap(d,r,v,w,h){
 const {C,t,names}=config(r,d,v),bins=20
 const series=[0,1].map(weighted=>[0,1].map(group=>{
    const a=seq(bins).map(()=>0)
    for(const j of r.ids)if(d.W[j]===group)a[Math.min(bins-1,Math.max(0,Math.floor(r.ps[j]*bins)))]+=weighted?r.diagnosticsWeights[j]:1
    const total=a.reduce((a,b)=>a+b,0)
    return a.map(value=>100*value/total)
 }))
 const k=Math.max(...series.flat(2)),max=Math.max(5,Math.ceil(k/5)*5)
 const note=r.hadKnown?t('已知分配概率','Known assignment'):''
 return {w,h,name:t('干预概率的重叠','Propensity overlap'),note,caption:t('镜像直方图使用宽度 0.05 的等宽分箱。上半为对照组，下半为干预组。轮廓为原始比例，填充为匹配或加权后的组内比例。','Mirrored histograms show within-arm shares in 0.05-wide bins. The upper half is the comparator. Outlines show original proportions and fills the design-weighted or matched distribution.'),draw(width){
    const L=70,R=width-15,T=71,B=h-49,Z=(T+B)/2
    const X=scale([0,1],L,R),step=(R-L)/bins
    let out=box(L,37,17,10,white,`stroke="${axis}" stroke-width="1.25"`)+glyph(L+24,47,t('调整前','Before'),13)+box(L+125,37,17,10,mix(white,C[0],.68))+glyph(L+148,47,t('调整后','After'),13)
    for(let a=0;a<2;a++){
       const c=C[a],Y=z=>Z+(a?1:-1)*(B-T)/2*(z/max)
       const contour=[[L,Z]]
       for(const [j,z] of series[1][a].entries()){
          const x=L+step*j,baseline=series[0][a][j]
          if(z>0)out+=tip(names[a]+' · '+fmt(j/bins)+'–'+fmt((j+1)/bins)+' · '+fmt(z,1)+'%',box(x+.7,Math.min(Z,Y(z)),step-1.4,Math.abs(Y(z)-Z),mix(white,c,.65)))
          contour.push([x,Y(baseline)],[x+step,Y(baseline)])
       }
       contour.push([R,Z]);out+=trace(contour,c,1.8)
       const preferred=avg(series[0][a].map((p,i)=>p*(i+.5)/bins))*bins/100
       out+=preferred<.5?end(R-4,Y(max*.83)+4,names[a],13.2,mix(c,ink,.2),600):glyph(L+8,Y(max*.83)+4,names[a],13.2,'start',mix(c,ink,.2),600)
       for(const y of [max/2,max])out+=seg(L-4,Y(y),L,Y(y))+end(L-8,Y(y)+4,tick(y),13)
    }
    out+=seg(L,T,L,B)+seg(L,Z,R,Z,muted,1.2)+end(L-8,Z+4,'0',13)+turns(15,Z,t('组内比例 (%)','Within-group share (%)'))
    out+=horizontal(L,R,B,axisRange([],{fixed:[0,1],ticks:[0,.2,.4,.6,.8,1]}),t('干预概率','Treatment probability'))
    return out
 }}
}
function love(d,r,v,w,h){
 const {C,t}=config(r,d,v),threshold=.1,stats=r.balance.smd.filter(q=>valid(q.raw)&&valid(q.adjusted)).slice().sort((a,b)=>Math.abs(b.raw)-Math.abs(a.raw))
 const before=mix(C[1],ink,.08),after=C[0]
 const a=stats.slice(0,v.extended?30:13),x=axisRange([.13,...a.flatMap(z=>[Math.abs(z.raw),Math.abs(z.adjusted)])],{low:0,zero:true,outer:.045,count:4})
 return {w,h,name:t('协变量平衡','Covariate balance'),note:a.length+' / '+r.balance.smd.length,caption:t('横轴为标准化差异的绝对值。按调整前差异从大到小显示可估变量，参考线为 0.10。','Absolute standardized differences are ranked by initial imbalance. The dashed line marks 0.10. Only estimable covariates are shown.'),draw(width){
    const l=width>500?163:132,R=width-20,T=68,B=h-50,X=scale([x.min,x.max],l,R)
    let out=mark(l,43,white,0,4.4,before,1.9)+glyph(l+11,47,t('调整前','Before'),13)+mark(l+103,43,after,1,5)+glyph(l+115,47,t('调整后','After'),13)
    out+=box(l,T,X(threshold)-l,B-T,'#f2f6fc')+seg(X(threshold),T,X(threshold),B,rule,1.4,'4 3')
    out+=seg(l,T,l,B,axis,1)+horizontal(l,R,B,x,t('标准化差异绝对值','Absolute standardized difference'))
    const step=(B-T)/Math.max(a.length,1)
    for(const [i,q] of a.entries()){
       const y=T+(i+.5)*step,raw=X(Math.abs(q.raw)),adj=X(Math.abs(q.adjusted))
       out+=tip(q.label+' · '+fmt(q.raw,3)+' → '+fmt(q.adjusted,3),end(l-11,y+4,short(q.label,20),13,axis)+seg(raw,y,adj,y,'#98a9be',1.4)+mark(raw,y,white,0,4.65,before,1.75)+mark(adj,y,after,1,4.8,white,1))
    }
    return out
 }}
}
function adjusted(d,r,v){
 const {C,t,names}=config(r,d,v),effect=effectTitle(d,r,t)
 const rows=[{label:t('未调整','Crude'),est:r.raw,c:muted},...((v.splits!==false&&r.splits?.length>1)?r.splits.slice(0,10).map(z=>({label:t('划分 ','Split ')+z.rep,est:{value:z.value,lo:z.value-1.96*z.se,hi:z.value+1.96*z.se},c:C[2]})):[]),{label:r.target,est:r.effect,c:C[0]}]
 const bounds=axisRange(rows.flatMap(a=>[a.est.value,a.est.lo,a.est.hi]),{zero:true,count:5,outer:.08})
 const extra=r.splits?.length>1?t('重复划分为同一队列的内部稳定性检查。','Repetitions use the same participants to assess split sensitivity.'):''
 return {name:t('原始差异与调整后估计','Crude and adjusted estimates'),note:t('点估计与 95% 区间','Point estimates and 95% intervals'),h:125+37*rows.length,caption:t('未调整差异与目标量所对应的人群可能不同。','The target populations of the crude and adjusted contrasts may differ. ')+extra,draw(w){
    const T=63,B=T+37*rows.length,L=258,R=w-258,X=scale([bounds.min,bounds.max],L,R)
    let out=tabLine(w,57)+glyph(9,48,t('估计','Contrast'),13,'start',muted)+glyph(125,48,t('样本','Sample'),13,'start',muted)+end(w-11,48,effect+' (95% CI)',13,muted)
    for(const [i,a] of rows.entries()){
       const y=T+37*i+18,lo=a.est.lo,hi=a.est.hi,c=a.c,final=i===rows.length-1
       if(final)out+=box(6,y-17,w-13,34,'#f3f6fb')
       out+=glyph(10,y+4,a.label,14,'start',c,final?700:400)
       const count=i===0?r.ids.length:!r.splits&&!r.scores?r.balance.stats.reduce((sum,q)=>sum+q.used,0):r.ids.length
       out+=glyph(125,y+4,'n = '+count,13.5)
       if(valid(lo)&&valid(hi))out+=ci(X(lo),X(hi),y,c,final?2.9:1.8,5.5)
       out+=mark(X(a.est.value),y,c,+final,final?6:5)
       out+=end(w-11,y+4,numericTitle(a.est.value,lo,hi,3),14,'#253852',final?700:400)
    }
    return out+horizontal(L,R,B,bounds,effect,T)
 }}
}
function baselinePlate(d,r,v){
 const {t,title,sim}=config(r,d,v)
 const h=Math.max(344,124+Math.min(v.extended?30:13,r.balance.smd.length)*22)
 const rows=[[overlap(d,r,v,430,h),love(d,r,v,558,h)],[adjusted(d,r,v)]]
 const caption=rows.flat().map((p,i)=>String.fromCharCode(97+i)+', '+p.caption).join(' ')
 const subtitle=r.target+'     n = '+r.ids.length+'     '+t('有效样本量 ','ESS  ')+r.balance.stats.map((q,i)=>(i?t('干预 ','Intervention '):t('对照 ','Comparator '))+fmt(q.ess,1)).join('     ')
 const note=r.splits||r.scores?t('加权后的平衡和有效样本量用于诊断，效应来自指定的估计器。','Weighted balance and ESS are diagnostic. Effects come from the specified estimator.'):t('匹配或加权后请核对组间重叠和剩余失衡。','Check overlap and residual imbalance after weighting or matching.')
 return plate({title,subtitle,v,sim,rows,caption,notes:[note],refs:[['JAMA Network Open · Fig. 1','https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2831011'],['The BMJ · Propensity scores','https://www.bmj.com/content/367/bmj.l5657'],['DoubleML · Inference','https://docs.doubleml.org/stable/guide/se_confint.html']]})
}
function stratumEffect(d,r,v){
 const {C,t,names}=config(r,d,v),a=r.het
 const rows=[{group:0,n:a.prediction.length,n0:r.balance.stats[0].n,n1:r.balance.stats[1].n,predicted:a.average,observed:r.effect,truth:a.ave},...a.strata]
 const truth=!!a.truth&&v.truth!==false
 const bounds=axisRange(rows.flatMap(q=>[q.observed?.lo,q.observed?.hi,q.predicted,truth?q.truth:null]),{zero:true,count:5,outer:.07})
 const h=145+39*rows.length
 return {name:t('按预测效应分层的留出验证','Held-out validation by predicted effect'),h,note:'n = '+a.prediction.length,
 caption:t('按留出样本的预测效应从低到高分层。方块及误差线为组内 AIPW 得分均值和 95% 置信区间，空心圆表示模型均值。任一组少于 5 人时不估计该层效应。区间未做多重性校正。','Prediction strata are ordered from low to high. Squares and bars show held-out AIPW means and 95% confidence intervals. Circles denote average predictions. A stratum estimate requires at least five people in each arm. No multiplicity correction was applied.'),draw(w){
    const l=316,R=w-251,T=86,B=T+39*rows.length,X=scale([bounds.min,bounds.max],l,R)
    let out=mark(13,43,C[0],1,5)+glyph(24,47,t('AIPW 估计','AIPW estimate'),13.4)+mark(177,43,white,0,4.6,C[1],1.9)+glyph(188,47,t('预测均值','Mean prediction'),13.4)
    if(truth)out+=mark(362,43,C[2],2,5)+glyph(374,47,t('模拟真值','Simulation truth'),13.4)
    const namesX=[9,137,213,286]
    out+=glyph(9,73,t('分层','Stratum'),13.1,'start',muted)+end(137,73,names[0],13.1,muted)+end(213,73,names[1],13.1,muted)+end(286,73,'n',13.1,muted)+end(w-9,73,'AIPW (95% CI)',13.1,muted)+tabLine(w,80)
    for(const [i,q] of rows.entries())if(i%2===0)out+=box(6,T+i*39,w-12,39,i===0?'#eef3fa':wash)
    out+=horizontal(l,R,B,bounds,effectTitle(d,r,t),T)
    for(const [i,q] of rows.entries()){
       const y=T+39*i+19,accent=i?C[0]:ink,z=q.observed
       out+=glyph(10,y+4,q.group?groupLabel(q.group):t('全体','All'),14,'start',accent,i?500:700)
       for(const [j,key] of ['n0','n1','n'].entries())out+=end(namesX[j+1],y+4,q[key],14,axis)
       if(z)out+=ci(X(z.lo),X(z.hi),y-4,accent,2.15,5)+mark(X(z.value),y-4,accent,1,5.3)
       out+=mark(X(q.predicted),y+7,white,0,4.3,C[1],1.65)
       if(truth&&valid(q.truth))out+=mark(X(q.truth),y-12,C[2],2,3.7,white,.8)
       out+=end(w-10,y+4,z?numericTitle(z.value,z.lo,z.hi,3):t('支持不足','Sparse'),14,ink,i?400:700)
    }
    return out
 }}
}
function calibration(d,r,v,w,h){
 const {C,t}=config(r,d,v),a=r.het
 const range=axisRange(a.strata.flatMap(q=>[q.predicted,q.observed?.lo,q.observed?.hi]),{outer:.1,count:4,zero:true})
 return {name:t('分层校准','Calibration by stratum'),w,h,caption:t('虚线为理想一致线。斜率由留出样本的 AIPW 得分对中心化预测值回归得到，使用 HC3 稳健标准误。','Dashed diagonal denotes perfect agreement. The HC3 slope regresses held-out AIPW scores on centred predictions.'),draw(width){
    const {X,Y,bg,fg}=axes({L:62,R:width-23,T:68,B:h-54,x:range,y:range,xname:t('预测组均值','Mean prediction'),yname:t('留出 AIPW 估计','Held-out AIPW'),xzero:true,yzero:true})
    let out=seg(X(range.min),Y(range.min),X(range.max),Y(range.max),muted,1.55,'6 4')
    const slope=a.slope
    out+=mid(width*.5,46,t('校准斜率 ','Slope  ')+(slope?numericTitle(slope.value,slope.lo,slope.hi,2):'—'),13,muted)
    for(const q of a.strata){
       if(!q.observed)continue
       const u=X(q.predicted),y=Y(q.observed.value)
       out+=ciV(u,Y(q.observed.lo),Y(q.observed.hi),C[0],1.7,4)+mark(u,y,C[0],1,5.2)
       const flip=u>width-55
       const labelX=u+(flip?-9:9)
       out+=box(labelX-(flip?19:1),y-8,21,15,white)+glyph(labelX,y+4,groupLabel(q.group),12.8,flip?'end':'start',ink,600)
    }
    return bg+out+fg
 }}
}
function toc(d,r,v,w,h){
 const {t,C}=config(r,d,v),a=r.het
 return {name:t('效应排序曲线','Effect prioritization'),w,h,caption:t('按模型预测从高到低选择人群，纵轴为所选人群与全部留出样本的 AIPW 均值差。较大的效应不一定更有益。','The curve contrasts the mean held-out AIPW score among the top-ranked fraction with the overall score. Larger effects need not be beneficial.'),draw(width){
    const x=axisRange([],{fixed:[0,100],ticks:[0,25,50,75,100]})
    const y=axisRange(a.curve.map(p=>p.value),{zero:true,outer:.095})
    const {X,Y,bg,fg}=axes({L:63,R:width-25,T:69,B:h-54,x,y,xname:t('预测值最高的人群占比 (%)','Highest-ranked fraction (%)'),yname:t('相对平均效应差','Difference from average'),grid:true,yzero:true})
    const path=a.curve.map(p=>[X(p.share*100),Y(p.value)])
    let out=area([...path,[path.at(-1)[0],Y(0)],[path[0][0],Y(0)]],C[2],.1)+trace(path,C[2],2.45)
    for(const [i,[u,z]] of path.entries())out+=tip(fmt(a.curve[i].value,3),mark(u,z,C[2],0,4.3))
    return bg+fg+out+mid(w/2,46,t('前 10% 至全体','Top decile to entire holdout'),13,muted)
 }}
}
function importance(d,r,v,w,h){
 const {t,C}=config(r,d,v),a=r.het
 const rows=a.ranks.slice(0,8),max=Math.max(...rows.map(z=>z.value),.001)
 return {name:t('分裂变量重要性','Split importance'),w,h,caption:t('分裂重要性反映模型如何利用特征，不识别因果因素。','Model split importance describes feature usage and does not establish causal relevance.'),draw(width){
   const l=125,R=w-60,T=62,B=h-45,dh=(B-T)/rows.length
   let out=mid(w/2,46,t('模型内相对重要性','Within-model relative importance'),13,muted)
   for(const [j,z] of rows.entries()){
       const y=T+dh*(j+.5),x=l+(R-l)*z.value/max
       out+=tip(z.name+' · '+fmt(z.value,5),end(l-11,y+4,short(z.name,15),13.2)+box(l,y-4.8,R-l,9.6,wash)+box(l,y-4.8,x-l,9.6,mix(C[0],white,j*.055))+end(w-8,y+4,fmt(z.value,3),13.1,ink))
   }
   return out+seg(l,T+3,l,B-3,muted,1.05)
 }}
}
function distribution(d,r,v,w,h){
 const {t,C}=config(r,d,v),a=r.het
 const pred=a.prediction,range=axisRange(pred,{outer:.03,count:4}),N=22,bins=seq(N).map(()=>0)
 const left=range.min,right=range.max,dx=(right-left)/N
 for(const p of pred)bins[Math.max(0,Math.min(N-1,Math.floor((p-left)/dx)))]++
 return {name:t('预测效应分布','Predicted effects'),w,h,caption:t('柱形高度为留出人数，虚线表示模型预测均值。','Bars show held-out counts. The dashed line marks the mean prediction.'),draw(width){
    const y=axisRange(bins,{zero:true}),{X,Y,fg,bg}=axes({L:61,R:width-19,T:68,B:h-54,x:range,y,xname:t('条件平均效应','Conditional effect'),yname:t('留出人数','Participants')})
    let out=''
    for(const [i,z] of bins.entries())out+=box(X(left+i*dx)+.7,Y(z),X(left+dx)-X(left)-1.4,Y(0)-Y(z),mix(C[0],white,.19))
    return bg+out+fg+seg(X(a.average),68,X(a.average),h-54,ink,1.5,'5 3')+mid(w/2,46,t('均值  ','Mean  ')+fmt(a.average,3),13,muted)
 }}
}
function heterogeneity(d,r,v){
 const {C,t,title,sim}=config(r,d,v),a=r.het,w=320,h=323
 const third=v.alt===true||!a.ranks?.length?distribution(d,r,v,w,h):importance(d,r,v,w,h)
 const rows=[[stratumEffect(d,r,v)],[calibration(d,r,v,w,h),toc(d,r,v,w,h),third]]
 const caption=rows.flat().map((p,i)=>String.fromCharCode(97+i)+', '+p.caption).join(' ')
 const subtitle=t('训练集 ','Training ')+(d.n-a.prediction.length)+'     '+t('留出集 ','Holdout ')+a.prediction.length+'     '+t('留出平均效应 ','Held-out ATE ')+numericTitle(r.effect.value,r.effect.lo,r.effect.hi,3)
 return plate({rows,v,title:t('效应异质性','Treatment-effect heterogeneity')+' · '+d.y,subtitle,caption,sim,refs:[
   ['AJRCCM · Fig. 2','https://pmc.ncbi.nlm.nih.gov/articles/PMC10273111/'],['AISTATS · 2022','https://proceedings.mlr.press/v151/xu22c.html'],['ICML · 2023','https://proceedings.mlr.press/v202/van-der-laan23a.html'],['Nature Medicine · 2024','https://www.nature.com/articles/s41591-024-02902-1']]})
}
function design(d,r,v){
 const {t,C,names}=config(r,d,v),x=d.long,z=r.trials[0]
 const pp=r.target==='PP'
 return {name:t('目标试验设计与实际入组','Target trial design and enrolment'),note:r.target,h:164,caption:t('符合条件者在同一时间零点分配策略并开始随访。允许满足条件的同一人在之后的试验中再次入组。','Eligibility, treatment assignment and start of follow-up align at time zero. Participants may enter multiple sequential trials.'),draw(w){
    const zero=300,R=w-195
    let out=glyph(10,52,t('原始队列','Source cohort'),13,'start',muted)+glyph(10,79,'n = '+x.subj,16,'start',ink,700)
    out+=arrow(102,73,142,73,axis,1.4)+glyph(154,52,t('入组个体','Enrolled'),13,'start',muted)+glyph(154,79,'n = '+z.ids,16,'start',ink,700)
    out+=glyph(10,119,t('试验入组人次  ','Person-trials  ')+z.entries,14,'start',ink,500)+glyph(10,145,t('重复入组人数  ','Repeat entrants  ')+x.repeat,13.4,'start',muted)
    out+=seg(zero,58,zero,135,axis,1.4)+mid(zero,44,t('时间零点','Time zero'),13.1,ink,700)
    out+=arrow(232,73,zero-5,73,axis,1.35)
    for(const [i,z] of names.entries()){
       const y=73+44*i
       out+=seg(zero,y,zero+15,y,C[i],1.6)+mark(zero,y,C[i],i,5.4)
       out+=glyph(zero+21,y+4,z+'   n = '+(r.support.find(q=>q.assigned_treatment===i&&q.followup_time===0)?.records??'—'),13.6,'start',C[i],700)
       out+=arrow(zero+208,y,R,y,C[i],1.85,i?'':'6 4')
    }
    out+=mid((zero+R)/2,149,pp?t('策略偏离时人工删失并加权','Censor and weight upon deviation'):t('按起始策略比较','Contrast by initial strategy'),13.1,muted)
    out+=glyph(R+22,68,t('随访终点','End of follow-up'),13.5,'start',ink,700)+glyph(R+22,94,t('事件、删失或期末','Event, censoring or end'),13.2,'start',muted)+glyph(R+22,117,t('展示期数 ','Periods shown  ')+r.risk.length,13.2,'start',muted)
    return out
 }}
}
function riskPanel(d,r,v){
 const {C,t,names}=config(r,d,v),q=r.risk
 const endpoints=q.map(z=>z.period),all=[0,...endpoints],last=endpoints.at(-1)
 const x=axisRange([],{fixed:[0,last],ticks:thin(all,8)}),y=axisRange(q.flatMap(z=>[z.hi0,z.hi1,z.risk0,z.risk1]).map(x=>100*x),{low:0,high:100,zero:true,count:5})
 const values=v.people?'subjects':'records'
 return {w:588,h:440,name:t('标准化累积风险','Standardized cumulative risk'),note:t('逐期 95% 区间','Pointwise 95% intervals'),
 caption:t('曲线为模型标准化累积风险，阴影为逐期 95% 区间。下方按各期开始时统计，末端无下一期时留空。','Model-standardized cumulative risks with pointwise 95% intervals. Counts are at the start of each period. There is no next-period count at the final horizon. ')+(v.people?t('人数在期次和组别内去重。','Counts are unique within each period and strategy.'):t('在险人次允许同一人重复入组。','A person can contribute multiple person-trials.')),draw(w){
    const L=83,R=w-27,T=68,B=280
    const {X,Y,bg,fg}=axes({L,R,T,B,x,y,xname:t('自入组起的随访期数','Periods from enrolment'),yname:t('累积风险 (%)','Cumulative risk (%)'),grid:true})
    let back='',out=''
    for(const [a,c] of C.slice(0,2).entries()){
       const pts=[{x:0,y:0,lo:0,hi:0},...q.map(z=>({x:z.period,y:100*z['risk'+a],lo:100*z['lo'+a],hi:100*z['hi'+a]}))]
       if(v.bands!==false&&pts.every(p=>valid(p.hi)&&valid(p.lo)))back+=area([...pts.map(p=>[X(p.x),Y(p.hi)]),...pts.slice().reverse().map(p=>[X(p.x),Y(p.lo)])],c,.155)
       out+=trace(pts.map(p=>[X(p.x),Y(p.y)]),c,2.6,a?'':'7 4')
       for(const p of thin(pts.slice(1),15))out+=tip('t = '+p.x+' · '+names[a]+' · '+numericTitle(p.y,p.lo,p.hi,1)+'%',mark(X(p.x),Y(p.y),c,a,4.8))
       const l=L+a*199
       out+=seg(l,44,l+30,44,c,2,a?'':'7 4')+mark(l+15,44,c,a,4.7)+glyph(l+38,48,names[a],13.6)
    }
    out+=tabLine(w,342)+glyph(9,365,v.people?t('期初在险人数','Participants at risk at start'):t('期初在险人次','Person-trials at risk at start'),13.2,'start',muted,600)
    for(const a of [0,1]){
       const p=B+110+a*24
       out+=mark(16,p-5,C[a],a,4.6)+glyph(27,p,'A'+a,13.5,'start',C[a],700)
       for(const u of x.ticks){
          const row=r.support.find(z=>z.assigned_treatment===a&&z.followup_time===u)
          out+=mid(X(u),p,u>=q.length?'—':(row?.[values]??'—'),13.7)
       }
    }
    return bg+back+fg+out
 }}
}
function differencePanel(d,r,v){
 const {t,C}=config(r,d,v),q=r.risk,last=q.at(-1)
 const x=q.length===1?axisRange([],{fixed:[0,2],ticks:[1]}):axisRange(q.map(z=>z.period),{outer:.055,ticks:thin(q.map(z=>z.period),7)})
 const y=axisRange(q.flatMap(z=>[z.lo,z.hi,z.value]).map(b=>b*100),{zero:true,count:5,outer:.08})
 return {w:400,h:440,name:t('绝对风险差','Absolute risk difference'),note:t('干预减对照','Intervention − comparator'),caption:t('绝对风险差以百分点表示，竖线为逐期 95% 区间。','The risk difference is expressed in percentage points. Vertical bars denote pointwise 95% intervals.'),draw(w){
    const {X,Y,fg,bg}=axes({L:70,R:w-18,T:68,B:280,x,y,xname:t('自入组起的随访期数','Periods from enrolment'),yname:t('风险差（百分点）','Risk difference (pp)'),yzero:true,grid:true})
    let out=trace(q.map(z=>[X(z.period),Y(z.value*100)]),C[2],2)
    for(const z of q){
       const u=X(z.period),c=C[2]
       if(valid(z.lo)&&valid(z.hi))out+=ciV(u,Y(z.lo*100),Y(z.hi*100),c,1.65,5)
       out+=mark(u,Y(z.value*100),c,3,4.95)
    }
    out+=tabLine(w,342)+glyph(8,365,t('第 ','Period ')+last.period+t(' 期',''),13,'start',muted,600)+end(w-8,365,t('估计值与 95% 区间','Estimate (95% CI)'),13,muted,600)
    for(const [i,label] of [...['A0','A1'],'RD'].entries()){
       out+=glyph(9,385+i*21,label,13.4,'start',C[i],700)
       const a=i===2?last.value:last['risk'+i],l=i===2?last.lo:last['lo'+i],u=i===2?last.hi:last['hi'+i]
       out+=end(w-8,385+i*21,numericTitle(100*a,100*l,100*u,2)+(i===2?t(' 个百分点',' pp'):'%'),13.6,ink)
    }
    return bg+fg+out
 }}
}
function targetPlate(d,r,v){
 const {t,title,sim}=config(r,d,v),trial=r.trials[0]
 const rows=[...(v.timeline===false?[]:[[design(d,r,v)]]),[riskPanel(d,r,v),differencePanel(d,r,v)]]
 const caption=rows.flat().map((p,i)=>String.fromCharCode(97+i)+', '+p.caption).join(' ')
 const subtitle=r.target+'     '+t('A0 对照','A0 comparator')+'     '+t('A1 干预','A1 intervention')+'     '+t('试验入组人次 ','Person-trials ')+trial.entries+'     '+t('个体 ','Participants ')+trial.ids
 const fig=plate({rows,subtitle,caption,v,sim,title,refs:[['JAMA · TARGET','https://jamanetwork.com/journals/jama/fullarticle/2837724'],['Nature Genetics · Fig. 1','https://www.nature.com/articles/s41588-025-02229-8'],['Eur J Epidemiol · Fig. 2','https://link.springer.com/article/10.1007/s10654-023-01024-1']]})
 if(trial.events<10)fig.warnings=[t('扩展记录中的事件极少，远期曲线和区间可能不稳定。','Very few events in expanded follow-up. Interpret later risks and intervals cautiously.')]
 return fig
}
export function clinicalPlate(d,r){
 const v=r.art||{}
 if(v.layout==='classic')return null
 return r.risk?targetPlate(d,r,v):r.het?heterogeneity(d,r,v):baselinePlate(d,r,v)
}


