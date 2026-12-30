import {ink,white,muted,light,rule,wash,axis,valid,seq,avg,sd,fmt,tick,thin,mix,dotsColor,box,ellipse,seg,glyph,mid,end,turns,g,tip,trace,area,mark,arrow,ci,ciV,dash,colors,axisRange,axes,placeLabels,labels,scale,short,plate,numericTitle,tabLine,colorkey} from './clinical-art.mjs?v=ec74853b0a8b68'
const at=x=>Number(x.match(/\d+$/)?.[0])
const isY=s=>s.includes('y')
const isRI=f=>f.kind==='ri'
const kind=f=>isRI(f)?'RI-CLPM':'CLPM'
const lags=f=>f.parameters.filter(q=>q.op==='~')
const cov=(f,p,q)=>f.parameters.find(z=>z.op==='~~'&&(z.lhs===p&&z.rhs===q||z.lhs===q&&z.rhs===p))
const est=(f,x)=>f.parameters.find(z=>z.op==='~1'&&z.lhs===x)
const name=(f,t)=>f.kind==='growth'?(f.degree===2?t('二次增长','Quadratic growth'):t('线性增长','Linear growth')):kind(f)+(f.stationary?t(' · 等值',' · Constrained'):t(' · 自由',' · Free'))
function footer(d,f,t){
 const a=f.fit,cf=valid(a.cfi_robust)?'cfi_robust':'cfi',rm=valid(a.rmsea_robust)?'rmsea_robust':'rmsea'
 return 'n = '+a.used+'     '+t('波次 ','Waves ')+d.times.length+'     '+(cf==='cfi'? 'CFI':t('稳健 CFI','Robust CFI'))+' = '+fmt(a[cf],3)+'     '+(rm==='rmsea'?'RMSEA':t('稳健 RMSEA','Robust RMSEA'))+' = '+fmt(a[rm],3)+'     SRMR = '+fmt(a.srmr,3)
}
function pathDiagram(d,f,v,first,n){
 const t=labels(v),C=colors(v),ri=isRI(f),std=v.std,metric=std?'std.all':'est',l=ri?278:82,r=943,step=(r-l)/(n-1)
 const vary=ri?t('个体内偏离','Within-person deviations'):t('观测水平','Observed variables')
 const caption=(ri?t('左侧为稳定的个体间随机截距，右侧为各波个体内偏离。','The left block shows stable random intercepts, the right block within-person deviations. '):t('直接对各时点的观测值建模。','The model uses observed scores. '))+
 t('水平箭头表示自回归，斜箭头表示交叉滞后，双箭头表示初始协方差或同期残差协方差。虚线表示负路径，均值及测量方程省略。','Horizontal arrows represent autoregression and diagonal arrows cross-lags. Double arrows indicate initial or contemporaneous residual covariance. Dashes denote negative paths. Means and measurement equations are omitted. ')+(std?t('路径图标注完全标准化估计。','Path labels show fully standardized estimates.'):t('路径图标注未标准化估计。','Path labels show unstandardized estimates.'))
 const note=t('第 ','Waves ')+(first+1)+'–'+(first+n)+(std?t(' 波 · 标准化系数',' · Standardized'):t(' 波 · 未标准化系数',' · Unstandardized'))
 return {name:name(f,t)+t(' 的跨期路径',' lagged paths'),note,h:345,caption,draw(w){
    const ys=[117,268],X=i=>l+i*step
    let nodes='',edges='',labels=''
    const block=(x,y,b,riNode=false)=>{
       const c=C[b],fill=mix(white,c,.085)
       if(ri||riNode)nodes+=ellipse(x,y,riNode?61:41,22,fill,c,1.55)
       else nodes+=box(x-43,y-20,86,40,fill,`stroke="${c}" stroke-width="1.6"`)
    }
    const annotation=(x,y,value,c=axis,fixed=3)=>{
       let z=fmt(value,fixed)
       if(z.length>7&&valid(value))z=value.toExponential(1).replaceAll('-','−')
       const width=z.length*8.1+6
       return box(x-width/2,y-10,width,19,white)+mid(x,y+4.3,z,13.8,c,600)
    }
    const covariance=(x,xx,yy,riNode=false)=>{
       const q=cov(f,xx,yy)
       if(!q)return
       const z=q[metric]
       edges+=arrow(x,ys[0]+24,x,ys[1]-24,'#8490a3',1.35,'',true)
       labels+=annotation(x,(ys[0]+ys[1])/2,z,muted)
    }
    if(ri){
       nodes+=box(3,36,186,276,'#f5f7fa')+mid(96,60,t('个体间差异','Between people'),14.5,ink,700)
       for(const [b,y] of ys.entries()){
          block(96,y,b,true)
          nodes+=mid(96,y+5,'RI '+(b?'Y':'X'),15,C[b],700)
       }
       covariance(96,'ix','iy',true)
    }
    nodes+=glyph(ri?217:12,56,vary,14.5,'start',ink,700)
    nodes+=end(w-8,56,'X = '+short(d.xLabel,27)+'      /      Y = '+short(d.yLabel,27),14.2,muted)
    const prefix=ri?'w':''
    for(let i=0;i<n;i++){
       const a=first+i+1,x=X(i)
       nodes+=mid(x,84,'T'+a+'  ·  '+tick(d.times[a-1]),13.4,muted)
       for(const [b,y] of ys.entries()){
          block(x,y,b)
          nodes+=mid(x,y+5,(ri?'w':'')+(b?'Y':'X')+a,15,C[b],700)
       }
       covariance(x,prefix+'x'+a,prefix+'y'+a)
    }
    for(const q of lags(f)){
       const i=at(q.rhs)-first-1
       if(i<0||i>=n-1)continue
       const a=+isY(q.rhs),b=+isY(q.lhs),c=C[a],z=q[metric]
       const vertical=b-a,u=X(i)+(vertical?(ri?28:42):43),x=X(i+1)-(vertical?(ri?28:42):43)
       const y=ys[a]+vertical*17,w=ys[b]-vertical*17
       edges+=arrow(u,y,x,w,c,vertical?1.9:1.65,z<0?'6 3.6':'')
       const frac=vertical?.225:.5
       const ty=vertical?y+(w-y)*frac:y+(a===0?-14:15)
       labels+=annotation(u+(x-u)*frac,ty,z,mix(c,ink,.12))
    }
    const y=329
    labels+=seg(8,y,39,y,C[0],2)+glyph(45,y+4,t('源自 X','From X'),13.4)+seg(156,y,187,y,C[1],2)+glyph(193,y+4,t('源自 Y','From Y'),13.4)
    labels+=arrow(301,y,333,y,axis,1.5,'5 3')+glyph(340,y+4,t('负系数','Negative path'),13.4)+arrow(502,y,538,y,muted,1.5,'',true)+glyph(546,y+4,t('同波协方差','Same-wave covariance'),13.4)
    return nodes+edges+labels
 }}
}
function marginal(d,f,v,width,h,biv=false,raw=false){
 const t=labels(v),C=colors(v),times=d.times
 const fits=['intercept','slope','quad'].map(k=>est(f,k)?.est||0)
 const sample=raw?thin(d.timeline.filter(q=>q.length>1),80):[]
 const model=biv?[]:seq(81).map(i=>{const u=i*(times.at(-1)-times[0])/80;return [times[0]+u,fits[0]+fits[1]*u+fits[2]*u*u]})
 const means=(b,col,group)=>{
    const a=d.profile[0]['m'+group],s=d.profile[0]['sd'+group]
    return d.profile.map((q,i)=>{
       const m=q['m'+group],n=q['n'+group],delta=1.96*q['sd'+group]/Math.sqrt(n)
       const un=z=>biv?(z-a)/s:z
       return {u:q.time,y:un(m),lo:un(m-delta),hi:un(m+delta),n,c:col}
    })
 }
 const groups=[means(0,C[0],'x'),...(biv?[means(1,C[1],'y')]:[])]
 const ys=[...sample.flatMap(q=>q.map(z=>z[1])),...groups.flatMap(q=>q.flatMap(p=>[p.lo,p.hi])),...model.map(z=>z[1])]
 const x=axisRange(times,{outer:.03,ticks:thin(times,width>450?7:5)}),y=axisRange(ys,{outer:.08,count:4})
 const caption=biv?t('观测均值以各自基线的均值和标准差换算为 z 值。误差线为逐期均值 ± 1.96 SE，基线标准化参数按固定值处理。','Observed means in baseline SD units, centred at the baseline mean. Bars denote wave-specific means ± 1.96 SE with fixed baseline scaling.'):raw?t('细线为按原始行序等距抽取的个体，粗线为总体模型的边际均值。','Light lines represent participants sampled evenly by row order. The bold line is the fitted marginal mean.'):t('圆点与误差线表示各期观测均值 ± 1.96 SE。实线为增长模型的边际均值。','Points and whiskers show wave-specific means ± 1.96 SE. The solid curve is the fitted marginal mean.')
 const note=raw?'n = '+sample.length:''
 return {name:biv?t('观测均值的变化','Observed changes'):raw?t('个体轨迹与总体趋势','Individual paths and fitted mean'):t('增长曲线与观测均值','Growth curve and observed means'),w:width,h,note,caption,draw(w){
    const L=68,R=w-18,T=67,B=h-(biv?52:79),{X,Y,fg,bg}=axes({L,R,T,B,x,y,xname:t('测量时间','Time'),yname:biv?t('基线标准差单位','Baseline SD units'):d.xLabel,grid:true,yzero:biv})
    let out=''
    for(const q of sample)out+=trace(q.map(([u,v])=>[X(u),Y(v)]),C[0],1.1,'','none',.145)
    if(!biv){
       out+=trace(model.map(([u,v])=>[X(u),Y(v)]),C[1],2.8)
       out+=seg(L,43,L+25,43,C[1],2.6)+glyph(L+32,47,t('模型均值','Fitted mean'),13)
       out+=(raw?seg(L+159,43,L+186,43,mix(white,C[0],.52),2):mark(L+173,43,white,0,4.6,C[0],1.8))+glyph(L+195,47,raw?t('观测个体','Participants'):t('观测均值','Observed mean'),13)
    }
    if(!raw)for(const [j,q] of groups.entries()){
       if(biv){
          out+=trace(q.map(p=>[X(p.u),Y(p.y)]),C[j],2,dash(j))
          const l=L+j*131
          out+=mark(l,43,C[j],j,5)+glyph(l+9,47,(j?'Y · ':'X · ')+short(j?d.yLabel:d.xLabel,11),13)
       }
       for(const p of q){
          const u=X(p.u)+(biv?(j?2.5:-2.5):0)
          out+=ciV(u,Y(p.lo),Y(p.hi),C[j],1.5,4)+mark(u,Y(p.y),white,j,4.3,C[j],1.9)
       }
    }
    if(!biv){
       out+=seg(9,B+54,w-5,B+54,light,1)+glyph(12,B+72,'n',13.6,'start',muted,700)
       for(const u of x.ticks)out+=mid(X(u),B+72,groups[0].find(p=>p.u===u)?.n||0,13,muted)
    }
    return bg+out+fg
 }}
}
function growthTable(d,r,f,v){
 const t=labels(v),C=colors(v),labels0={intercept:t('截距','Intercept'),slope:t('一次项','Linear term'),quad:t('二次项','Quadratic term')}
 const fact=['intercept','slope','quad'].filter(k=>est(f,k))
 const b=axisRange(fact.flatMap(k=>{const a=est(f,k);return [a.est,a['ci.lower'],a['ci.upper']]}),{zero:true,count:3})
 return {name:t('增长因子与模型拟合','Growth factors and fit'),w:611,h:293,note:t('时间原点 ','Time origin  ')+tick(d.times[0]),caption:t('增长因子的估计值及 95% 置信区间和随机效应标准差分别列示。时间从首次测量起算。','Growth factors are measured from the first visit. Rows present mean estimates, 95% confidence intervals and random-effect SDs.'),draw(w){
    let out=glyph(9,48,t('因子','Factor'),13,'start',muted)+end(w-80,48,t('均值 (95% CI)','Mean (95% CI)'),13,muted)+end(w-8,48,'SD',13,muted)+tabLine(w,57)
    const l=131,R=316,X=scale([b.min,b.max],l,R),T=61,B=155
    out+=seg(X(0),T,X(0),B,rule,1.3,'4 3')
    for(const [i,k] of fact.entries()){
       const p=est(f,k),a=cov(f,k,k),y=T+(i+.5)*(B-T)/fact.length
       out+=glyph(9,y+4,labels0[k],13.5,'start',ink,600)
       if(valid(p['ci.lower'])&&valid(p['ci.upper']))out+=ci(X(p['ci.lower']),X(p['ci.upper']),y,C[i])
       out+=mark(X(p.est),y,C[i],i,5)
       out+=end(w-80,y+4,numericTitle(p.est,p['ci.lower'],p['ci.upper'],3),13.1)+end(w-8,y+4,fmt(a?.est>=0?Math.sqrt(a.est):null,3),13.1)
    }
    out+=seg(l,B,R,B)
    for(const u of b.ticks)out+=seg(X(u),B,X(u),B+5)+mid(X(u),B+21,tick(u),13)
    out+=tabLine(w,190)+box(6,192,w-12,27,wash)+glyph(10,211,t('候选模型','Candidate'),13,'start',ink,700)
    for(const [j,z] of ['AIC','BIC','CFI','RMSEA'].entries())out+=end(268+109*j,211,z,13,muted)
    for(const [i,a] of r.sem.entries()){
       const y=240+27*i
       out+=glyph(10,y,name(a,t),13.2,'start',f===a?C[0]:ink,f===a?700:400)
       for(const [j,z] of ['aic','bic','cfi','rmsea'].entries())out+=end(268+109*j,y,fmt(a.fit[z],j<2?1:3),13.2)
    }
    return out
 }}
}
export function semPlate(d,r,v,refs){
 const t=labels(v),f=r.sem[v.sem]
 const first=Math.max(0,Math.min(v.visit-1,d.times.length-5)),n=Math.min(5,d.times.length)
 const rows=[]
 if(d.biv){
    const p=contrast(d,r,f,v,first,n)
    rows.push([pathDiagram(d,f,v,first,n)],[p,v.residual?residual(f,v,377,p.h):marginal(d,f,v,377,p.h,true)])
 }else{
    rows.push([marginal(d,f,v,494,377,false,true),marginal(d,f,v,494,377)],[growthTable(d,r,f,v),residual(f,v,377,293)])
 }
 const title=name(f,t)+' · '+d.xLabel+(d.biv?' / '+d.yLabel:'')
 const caption=rows.flat().map((p,i)=>String.fromCharCode(97+i)+', '+p.caption).join(' ')
 return plate({title,subtitle:footer(d,f,t),caption,rows,v,refs:refs[d.biv?'clpm':'growth'],sim:['panel','wide'].includes(d.source),notes:d.biv?[t('跨期关联不单独支持因果推断。','Lagged associations alone do not imply causation.')]:[]})
}

function contrast(d,r,f,v,first,n){
 const t=labels(v),C=colors(v)
 const rows=[]
 for(const a of r.sem){
    if(a!==f&&!a.fit.admissible)continue
    if(a!==f&&a.stationary!==f.stationary)continue
    const paths=lags(a).filter(z=>isY(z.lhs)!==isY(z.rhs))
    for(const q of paths){
       const lag=at(q.rhs)
       if(a.stationary?lag!==1:lag<=first||lag>=first+n)continue
       rows.push({family:kind(a),lag,reverse:isY(q.rhs),q})
    }
 }
 rows.sort((a,b)=>a.lag-b.lag||a.reverse-b.reverse||a.family.localeCompare(b.family))
 const h=Math.max(298,rows.length*22+114),bound=axisRange(rows.flatMap(z=>[z.q.est,z.q['ci.lower'],z.q['ci.upper']]),{zero:true,outer:.1,count:4})
 const caption=t('各行给出同一约束设定下未标准化的跨期系数 B 与 95% 置信区间。等值模型每个方向只显示一次。','Rows give unstandardized cross-lagged slopes B and 95% confidence intervals under the same lag constraints. Equal paths appear once per direction.')
 return {name:t('双向跨期效应','Cross-lagged estimates'),note:'B  (95% CI)',w:611,h,caption,draw(w){
    const l=202,right=w-181,T=59,B=h-49,X=scale([bound.min,bound.max],l,right)
    let out=glyph(8,47,t('模型','Model'),13,'start',muted)+glyph(96,47,t('路径','Path'),13,'start',muted)+end(w-7,47,t('估计值与区间','Estimate (95% CI)'),13,muted)+tabLine(w,55)
    const dh=(B-T)/rows.length
    for(const [i,a] of rows.entries())if(i%2===0)out+=box(5,T+i*dh,w-10,dh,wash)
    out+=seg(X(0),T,X(0),B,rule,1.1,'5 4')
    for(const [i,{q,lag,reverse,family}] of rows.entries()){
       const y=T+(i+.5)*dh,c=C[+reverse],lo=q['ci.lower'],hi=q['ci.upper']
       out+=glyph(9,y+4,family,13.3,'start',ink,family===kind(f)?700:400)+glyph(95,y+4,(reverse?'Y':'X')+(f.stationary?'':lag)+' → '+(reverse?'X':'Y')+(f.stationary?'':lag+1),13.5,'start',c,600)
       if(valid(lo)&&valid(hi))out+=ci(X(lo),X(hi),y,c)
       if(valid(q.est))out+=mark(X(q.est),y,c,+(family==='RI-CLPM'),5.4)
       const str=numericTitle(q.est,lo,hi,3)
       out+=end(w-7,y+4,str.length>24?numericTitle(q.est,lo,hi,2):str,13.4)
    }
    out+=seg(l,B,right,B)
    for(const z of bound.ticks)out+=seg(X(z),B,X(z),B+5)+mid(X(z),B+21,tick(z),13)
    return out+mid((l+right)/2,B+43,t('未标准化系数 B','Unstandardized slope B'),13.8)
 }}
}
function residual(f,v,width,h){
 const t=labels(v),C=colors(v),rows=f.residuals,cols=rows.map(z=>z.variable)
 const mx=Math.max(.005,...rows.flatMap(p=>cols.map(k=>Math.abs(p[k]||0))))
 const z=Math.ceil(mx*1000)/1000
 return {name:t('相关残差','Correlation residuals'),note:'r − r̂',w:width,h,caption:t('每个格子表示观测相关与模型隐含相关的差异。','Cells show observed minus model-implied correlations.'),draw(w){
    const D=Math.min(h-86,w-65),l=(w-D)/2+8,a=59,step=D/cols.length
    let out=colorkey(w/2-64,31,128,z,C)
    for(const [j,p] of rows.entries()){
       const y=a+step*j
       for(const [i,k] of cols.entries()){
          const x=l+i*step,b=p[k]
          const c=valid(b)?mix('#f6f7fa',C[+(b>0)],Math.abs(b)/z):wash
          out+=tip(p.variable+' × '+k+' · '+fmt(b,4),box(x,y,Math.max(.5,step-.85),Math.max(.5,step-.85),c))
          if(step>=35)out+=mid(x+step/2,y+step/2+4,fmt(b,2).replace(/^([-−]?)0\./,'$1.'),12.4,dotsColor(c))
       }
       if(step>=16||j%2===0){
         out+=end(l-5,y+step/2+4,p.variable.toUpperCase(),12.4)
         out+=mid(l+(j+.5)*step,a+D+16,p.variable.toUpperCase(),12.4)
       }
    }
    return out
 }}
}

