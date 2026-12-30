import {labels,colors,box,mid,end,glyph,seg,ink,light,muted,white,wash,mix,arrow,mark,plate,short,axisRange,axes,ci,ciV,tabLine,trace,tick,scale,fmt} from './clinical-art.mjs?v=70f782790b3a66'
import {locale,dec as f,interval,extent,pct,direction,readNote,finite} from './figure-reading.mjs?v=70f782790b3a66'
import {attachNotes} from './analysis-plate.mjs?v=70f782790b3a66'
export const refs=[
 ['JAMA · AGReMA','https://doi.org/10.1001/jama.2021.14075'],
 ['CMAverse · natural effects','https://bs1125.github.io/CMAverse/articles/overview.html'],
 ['Imai et al. · mediation','https://imai.fas.harvard.edu/research/files/mediationR2.pdf']]
export const effectKeys=['TE','PNDE','TNIE','TNDE','PNIE','CDE']
export const effectNames=t=>({
 TE:t('总效应','Total'),PNDE:t('纯自然直接效应','Pure natural direct'),TNIE:t('总自然间接效应','Total natural indirect'),
 TNDE:t('总自然直接效应','Total natural direct'),PNIE:t('纯自然间接效应','Pure natural indirect'),CDE:t('控制直接效应','Controlled direct')
})
export const identity={TE:'E11 − E00',PNDE:'E10 − E00',TNIE:'E11 − E10',TNDE:'E11 − E01',PNIE:'E01 − E00',CDE:'Y(1,m*) − Y(0,m*)'}
export function mediationPlot(o,r,v){
 const t=labels(v),C=colors(v),e=r.effects,unit=r.binaryY?t('风险差（百分点）','Risk difference (pp)'):t('均值差','Mean difference')
 const factor=r.binaryY?100:1,digits=r.binaryY?2:3
 const val=(z)=>interval(z,digits,factor)
 const scaleTerm=k=>k?t('对数优势','log odds'):t('原单位','raw units')
 const model=k=>k?'Logit':'OLS'
 const total=t('总效应','Total effect')+' · '+unit
 const arrowText=t('路径为回归系数。a 在中介模型尺度上，b 与 c′ 在结局模型尺度上。','Arrows show fitted coefficients. a uses the mediator scale, b and c′ the outcome model scale. ')+(r.interaction?t('含 W × M 项，b 在 W₀ 处计算，c′ 在固定 M 值处计算。','With W × M, b is evaluated at W₀ and c′ at the controlled M.'):t('未加入交互项。','No interaction.'))
 const path={name:t('假设路径与拟合系数','Proposed paths and estimates'),note:'n = '+r.n,w:484,h:310,caption:arrowText,draw(w){
   const node=(x,y,k,title,clr)=>box(x-75,y-26,150,52,mix(clr,white,.93),`stroke="${clr}" stroke-width="1.1"`)+mid(x,y-5,k,13,clr,700)+mid(x,y+14,short(title,17),14,ink,600)
   const T=76,B=219,L=83,R=w-83,M=w/2
   const left=arrow(L,T+114,M-62,T+28,C[0],2)+arrow(M+62,T+28,R,T+114,C[1],2)+arrow(L+77,B,R-77,B,C[2],2)
   return left+node(M,T,t('中介 M','Mediator M'),o.m,C[1])+node(L,B,t('暴露 W','Exposure W'),o.w,C[0])+node(R,B,t('结局 Y','Outcome Y'),o.y,C[2])+
     mid(77,111,'a = '+f(e.a.est,3),14,C[0],600)+mid(77,129,scaleTerm(r.binaryM),12.8,muted)+
     mid(w-77,111,'b = '+f(e.b.est,3),14,C[1],600)+mid(w-77,129,scaleTerm(r.binaryY),12.8,muted)+
     mid(M,208,'c′ = '+f(e.c.est,3),14,C[2],600)+mid(M,239,scaleTerm(r.binaryY),12.8,muted)+
     mid(M,157,t('基线调整列数 ','Adjustment columns ')+r.k,13.2,muted)+
     (r.interaction?mid(M,176,'W × M = '+f(e.am.est),13.2,ink):'')+
     tabLine(w,260)+mid(M,284,'W₀ = '+tick(r.contrast[0])+'     W₁ = '+tick(r.contrast[1])+'     M* = '+tick(r.fixed),14,ink)
 }}
 const points=['E00','E01','E10','E11']
 const expected={name:t('标准化反事实均值','Standardized counterfactual means'),w:504,h:310,caption:t('Eij 是将暴露设为 Wi、中介按 Wj 下分布生成时的平均结局。直线连接相同暴露水平下的两种中介分布。','Eij averages outcomes setting exposure to Wi while drawing M under Wj. Lines connect changes in mediator distribution within exposure level.'),draw(w){
   const vals=points.flatMap(k=>[e[k].est,e[k].lo,e[k].hi]).filter(finite).map(x=>x*factor)
   const x=axisRange([],{fixed:[-.5,1.5],ticks:[0,1]}),y=axisRange(vals,{outer:.15,count:4,...(r.binaryY?{low:0,high:100}:{})})
   const {X,Y,bg,fg}=axes({L:83,R:w-22,T:73,B:243,x,y,fx:z=>'M(W'+z+')',xname:t('中介分布','Mediator distribution'),yname:r.binaryY?t('模型风险 (%)','Risk (%)'):t('结局均值','Outcome mean'),grid:true})
   let out=bg+fg
   for(let i=0;i<2;i++){
      const center=126+202*i
      out+=mark(center,48,C[i],i,5)+glyph(center+14,53,'W'+i+' = '+tick(r.contrast[i])+'   (E'+i+'0, E'+i+'1)',13.5)
      const points=[0,1].map(j=>{const z=e['E'+i+j];return {x:X(j)+(i?8:-8),y:Y(z.est*factor),z,j}})
      out+=trace(points.map(u=>[u.x,u.y]),C[i],1.9,i?'6 4':'')
      for(const {x,y,z,j} of points){
         if(r.intervals)out+=ciV(x,Y(z.lo*factor),Y(z.hi*factor),C[i])
         out+=mark(x,y,C[i],i,5.6)
      }
   }
   return out
 }}
 const caption=(r.intervals?t('点为标准化效应，横线表示个体重抽样的 95% 百分位区间。','Points give standardized effects. Bars show 95% person-bootstrap percentile intervals. '):t('有效重抽样不足，不显示区间。','Too few successful replicates for intervals. '))+t('两组自然效应分解分别相加得到总效应，控制直接效应单列。','Each direct–indirect pair sums to the total. The controlled direct effect stands apart.')
 const names=effectNames(t)
 const forest={name:t('自然效应分解','Natural effect decomposition'),note:r.intervals?t('95% 区间 · 有效重抽样 ','95% CI · valid resamples ')+r.valid+' / '+r.B:t('仅点估计','Point estimates'),h:328,caption,draw(w){
    const values=effectKeys.flatMap(k=>[e[k].est,e[k].lo,e[k].hi]).filter(finite).map(x=>x*factor)
    const range=axisRange(values,{zero:true,outer:.07,count:5}),L=386,R=w-220,X=scale([range.min,range.max],L,R)
    let out=glyph(9,46,t('估计量','Estimand'),13.3,'start',muted)+glyph(237,46,t('对比','Contrast'),13.3,'start',muted)+end(w-8,46,r.intervals?t('估计值 [95% CI]','Estimate [95% CI]'):t('估计值','Estimate'),13,muted)+tabLine(w,55)
    out+=box(5,58,w-12,33,wash)+seg(X(0),58,X(0),272,muted,1.1,'4 4')
    for(const [i,k] of effectKeys.entries()){
       const p=e[k],y=75+i*35,c=[ink,C[0],C[1],C[0],C[1],C[2]][i]
       out+=glyph(10,y+5,k,14,'start',c,700)+glyph(75,y+5,names[k],14)+glyph(237,y+5,k==='CDE'?'M* = '+tick(r.fixed):identity[k],13.6,'start',muted)+end(w-8,y+5,val(p),14,ink,i?400:600)
       if(i===2||i===4)out+=tabLine(w,y+17)
       if(r.intervals)out+=ci(X(p.lo*factor),X(p.hi*factor),y,c)
       out+=mark(X(p.est*factor),y,c,[3,0,1,0,1,2][i],5.6)
    }
    out+=seg(L,271,R,271)
    for(const q of range.ticks)out+=seg(X(q),271,X(q),276)+mid(X(q),291,tick(q),13)
    return out+mid((L+R)/2,316,unit,14)
 }}
 const rows=[[path,expected],[forest]]
 const rhos=r.sensitivity
 const subs=[t('中介模型 ','Mediator ')+model(r.binaryM),t('结局模型 ','Outcome ')+model(r.binaryY),'PNDE + TNIE = TE','TNDE + PNIE = TE']
 const title=t('单中介分析','Single-mediator analysis')+' · '+o.w+' → '+o.m+' → '+o.y
 const details=[{name:'estimates',data:[['quantity','estimate','lo95','hi95','scale'],...Object.entries(e).map(([k,x])=>[k,x.est,x.lo,x.hi,k.length<3?'regression':r.binaryY?'probability':'original units'])]}]
 const lim=t('自然效应解释依赖时间顺序、一致性、重叠、正确模型、相关路径无未测混杂和不存在暴露诱发的中介与结局混杂因素。','Natural effects require correct timing, consistency, overlap, model specification, control of confounding on all paths and no exposure-induced mediator–outcome confounder.')
 const intro=t('同一完整样本 ','Common complete cases ')+r.n+'. '+unit+'   TE = '+val(e.TE)+'   PNDE = '+val(e.PNDE)+'   TNIE = '+val(e.TNIE)+'.'
 const guard=r.intervals?t('间接效应 TNIE 的','For TNIE, ')+direction(t,e.TNIE):t('有效重抽样不足 90%，仅报告点估计。','Less than 90% of resamples succeeded. Only points are reported.')
 const facts=effectKeys.map(k=>[k,identity[k],val(e[k])])
 const overview=readNote(title,'',intro,guard,lim,facts)
 const notes=[
  readNote('','',['a','b','c',...(r.interaction?['am']:[])].map(k=>(k==='am'?'W × M':k==='c'?'c′':k)+' = '+interval(e[k])).join('   '),t('回归路径用于解释两个模型。自然效应在结局尺度上另行标准化。','Paths describe two regressions. Natural effects are separately standardized on the outcome scale.'),t('路径系数可能处于不同尺度。不能把箭头或系数乘积直接作为因果机制证据。','Paths can use different scales. Arrows and coefficient products do not establish mechanisms.')),
  readNote('','',points.map(k=>k+' = '+val(e[k])).join('   ')+(r.binaryY?'  (%)':''),t('E11 与 E00 的差值是总效应，E11 与 E10 的差值是总自然间接效应。','E11 minus E00 gives the total effect. E11 minus E10 gives the total natural indirect effect.'),lim),
  overview]
 if(v.diagnostics!==false){
   const which=v.estimand||'TNIE',idx=r.keys.indexOf(which),data=r.draws.map(q=>q[idx]*factor)
   if(data.length){
      const p=e[which],b=axisRange(data.concat(p.est*factor),{outer:.05,count:4}),bins=Array(Math.min(26,Math.max(9,Math.round(Math.sqrt(data.length))))).fill(0),step=(b.max-b.min)/bins.length
      for(const u of data)bins[Math.max(0,Math.min(bins.length-1,Math.floor((u-b.min)/step)))]++
      const mx=Math.max(...bins),nm=t('重抽样分布','Resampling distribution')+' · '+which
      const band={name:nm,note:'B = '+data.length,w:494,h:288,caption:t('频数仅来自全部拟合成功的重抽样。实线为原始点估计，虚线为可用的 95% 百分位区间界限。','Bars count successful bootstrap fits. The solid line shows the original estimate. Dashed lines mark available percentile limits.'),draw(w){
        const y=axisRange(bins,{zero:true,count:4}),{X,Y,bg,fg}=axes({L:66,T:52,R:w-16,B:228,x:b,y,xname:unit,yname:t('次数','Frequency')})
        let out=bg+bins.map((n,i)=>box(X(b.min+i*step),Y(n),Math.max(0,X(b.min+step)-X(b.min)-1.25),Y(0)-Y(n),mix(C[0],white,.28))).join('')
        for(const q of [p.lo,p.hi])if(finite(q))out+=seg(X(q*factor),46,X(q*factor),228,C[1],1.8,'5 4')
        return out+seg(X(p.est*factor),46,X(p.est*factor),228,ink,2)+fg
      }}
      notes.push(readNote('','',which+' = '+val(p)+t('。有效重抽样 ','. Valid replicates ')+r.valid+' / '+r.B+'.',direction(t,p),t('重抽样只衡量既定模型和样本下的不确定性，不能消除未测混杂。','Bootstrap uncertainty does not remove unmeasured confounding.')))
      const sensitivity=!!rhos.length
      const check=sensitivity?{name:t('未测混杂敏感性','Sensitivity to confounding'),w:494,h:288,caption:t('假设两个线性模型的误差相关为 ρ，重算间接效应。','Indirect effect under residual correlation ρ between two linear models.'),draw(w){
          const x=axisRange([],{fixed:[-.95,.95],ticks:[-.9,-.45,0,.45,.9]}),y=axisRange(rhos.map(u=>u[1]),{zero:true,count:4})
          const {X,Y,fg,bg}=axes({L:88,R:w-20,T:55,B:228,x,y,xname:t('残差相关 ρ','Residual correlation ρ'),yname:'TNIE',yzero:true,xzero:true})
          return bg+trace(rhos.map(([a,b])=>[X(a),Y(b)]),C[1],2.5)+mark(X(0),Y(e.TNIE.est),C[0],0,5.8)+fg
      }}:{name:t('中介变量的支持范围','Mediator support'),w:494,h:288,caption:r.binaryW?t('两组的最小值至最大值及四分位距，中点表示中位数。','Group ranges and interquartile ranges. Dots mark medians.'):t('每个暴露对比取距离最近的约 25% 样本，可能重叠。','Approximately the nearest quartile of observations to each exposure value. Subsets can overlap.'),draw(w){
         const range=axisRange(r.groups.flatMap(q=>q.mq),{outer:.12,count:5}),L=97,R=w-15,X=scale([range.min,range.max],L,R)
         let q=seg(X(r.fixed),56,X(r.fixed),228,muted,1.2,'5 4')+mid(X(r.fixed),48,'M*',13,muted)
         for(const [j,u] of r.groups.entries()){
           const y=99+79*j,a=u.mq
           q+=end(73,y,'W'+j,14,ink,600)+end(73,y+18,'n = '+u.n,13,muted)+ci(X(a[0]),X(a[6]),y,C[j],1.5)+box(X(a[2]),y-13,X(a[4])-X(a[2]),26,mix(C[j],white,.73),`stroke="${C[j]}"`)+mark(X(a[3]),y,C[j],0,5)
         }
         q+=seg(L,228,R,228)
         for(const z of range.ticks)q+=seg(X(z),228,X(z),233)+mid(X(z),248,tick(z),13)
         return q+mid((L+R)/2,271,short(o.m,29),14)
      }}
      notes.push(sensitivity?readNote('','',t('令间接效应为零的残差相关为 ','Zero indirect effect at residual correlation ')+f(r.model.rho_zero)+'.',t('曲线反映间接效应对假设的残差相关的敏感程度。','The curve shows sensitivity to assumed residual correlation.'),t('仅适用于不含交互项的线性正态模型。ρ 未从样本识别。','Only for additive linear Gaussian models. ρ is not identified.')):readNote('','',r.groups.map((g,i)=>'W'+i+'   '+extent(g.mq)).join(' · '),r.overlap?t('两组中介的 5% 至 95% 区间有交集。','Central 90% ranges overlap.'):t('两组中介的 5% 至 95% 区间没有交集，需警惕外推。','Central 90% ranges are disjoint. Beware extrapolation.'),t('边际重叠不能保证给定基线变量后的条件重叠。','Marginal overlap does not establish conditional support.')))
      rows.push([band,check])
   }
 }
 const cap=rows.flat().map((p,i)=>String.fromCharCode(97+i)+', '+p.caption).join(' ')
 const p=plate({rows,v,title,caption:cap,subtitle:subs.join('     '),sim:o.demo,refs,details})
 return attachNotes(p,v,overview,notes,o.demo,r.intervals?'':guard)
}
