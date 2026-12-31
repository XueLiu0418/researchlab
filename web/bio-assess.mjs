import {seq,ink,white,muted,light,axis,box,glyph,end,mid,seg,mark,tip,g,trace,area,turns,mix,axisRange,axes,placeLabels,scale,fmt,dotsColor,tick,colors,dash,proof,label,width,shorten,twoLines,cw,count,prob,frac,ramp,signalPal,lin,shortnum,strip,dashed,curveKey,timeName} from './bio-draw.mjs?v=76132d6224b2e7'
import {extent,uniq} from './bio-parse.mjs?v=76132d6224b2e7'

export const metricTitle=(k,L)=>k==='fold'?L('富集倍数','Fold enrichment'):k==='count'?L('命中基因数','Gene count'):L('命中基因比例','Gene ratio')
export function termDraw(r,v,C,L){
 const rows=r.show,j=rows.length,bars=v.style==='bars'
 const countMax=extent(rows,a=>a.count)[1],mx=extent(rows,a=>a[r.metric])[1]
 const q0=rows.reduce((q,a)=>a.q>0?Math.min(a.q,q):q,1)
 const signal=a=>a.q>0?-Math.log10(a.q):Math.max(2,Math.ceil(-Math.log10(q0))+1)
 const [lo,hi]=extent(rows,signal)
 const col=q=>signalPal(C,v,q)
 const radius=n=>Math.sqrt(n/countMax)*10.8
 const textWidth=Math.min(348,Math.max(230,...rows.map(a=>width(a.label,13.3)+14)))
 const Lx=textWidth+13,R=792,T=85,dy=Math.min(65,Math.max(j>15?36:42,Math.floor(406/j))),B=T+j*dy
 const upper=mx*1.125
 const a=axes({L:Lx,R,T,B,x:axisRange([],{fixed:[0,upper],count:5}),y:axisRange([],{fixed:[0,1]}),noY:true,xname:metricTitle(r.metric,L)})
 let out=seg(5,34,cw-5,34,light,.95)
 out+=glyph(10,61,(r.kind==='go'&&r.scope?'GO · '+r.scope:r.kind.toUpperCase())+'   '+L('条目','Terms'),13.4,'start',muted,600)
 const leg='−log₁₀ '+L('校正 P','adjusted P')
 if(lo!==hi){
   out+=end(R-224,61,leg,13,ink)+end(R-163,61,shortnum(lo),12.3,muted)+ramp(R-156,51,113,10,col)+glyph(R-36,61,shortnum(hi),12.3,'start',muted)
 }else out+=end(R,61,leg+'   '+shortnum(hi),13,muted)
 out+=end(888,61,L('命中数','Count'),13.2,muted,600)+end(cw-7,61,L('校正 P','Adjusted P'),13.2,muted,600)
 for(const x of axisRange([],{fixed:[0,upper],count:5}).ticks)out+=seg(a.X(x),T,a.X(x),B,'#e2e7ef',.85)
 for(const [i,rw] of rows.entries()){
   const y=T+(i+.5)*dy,clr=col(lo===hi?.72:(signal(rw)-lo)/(hi-lo)),xx=a.X(rw[r.metric])
   const title=rw.label+' · '+rw.id+' | '+L('数量 ','Count ')+rw.count+' | '+metricTitle(r.metric,L)+' '+shortnum(rw[r.metric])+' | P(adj) '+prob(rw.q)
   const lines=twoLines(rw.label,textWidth-12,13.2)
   const name=lines.map((s,i)=>end(Lx-14,y+4.4+(i-(lines.length-1)*.5)*15.3,s,13.2,ink,400)).join('')
   let shape
   if(bars)shape=box(Lx,y-dy*.216,xx-Lx,dy*.432,clr)
   else shape=seg(Lx,y,R,y,'#e6eaf1',.88)+seg(Lx,y,xx,y,mix(clr,white,.65),1.5)+mark(xx,y,clr,0,Math.max(1.55,radius(rw.count)),mix(clr,ink,.25),.97,.97)
   shape+=end(888,y+4.6,count(rw.count),13.5,ink,500)
   shape+=end(cw-7,y+4.6,prob(rw.q),13.4,rw.q<=r.alpha?ink:muted,rw.q<=r.alpha?600:400)
   if(rw.q<=r.alpha)shape+=box(cw-112,y-4,3,9,clr)
   out+=tip(title,name+shape)
 }
 out+=seg(Lx,T,Lx,B,axis,1)+a.fg
 const by=r.source==='replot'?L('导入结果','Imported estimates'):L('超几何检验 · BH','Hypergeometric · BH')
 if(!bars)out+=glyph(7,B+25,L('圆面积随命中数变化','Dot area encodes count'),12.6,'start',muted)
 out+=end(cw-7,B+25,L('竖线标记校正 P ≤ ','Ticks mark adjusted P ≤ ')+prob(r.alpha),12.6,muted)
 return proof(B+55,out,by+'  ·  '+j+' / '+count(r.rows.length))
}

export function rocDraw(r,v,C,L){
 const T=84,Lx=84,R=565,B=T+R-Lx,legend=622,far=cw-6
 const range=axisRange([],{fixed:[0,1],ticks:[0,.2,.4,.6,.8,1]})
 const {X,Y,bg,fg}=axes({L:Lx,R,T,B,x:range,y:range,xname:L('假阳性率（1 − 特异度）','False positive rate (1 − specificity)'),yname:L('真阳性率（灵敏度）','True positive rate (sensitivity)'),grid:false})
 const time=r.timeMode
 const axesTitle=time?L('累积病例与动态对照','Cumulative cases and dynamic controls'):L('二分类结局','Binary outcome')
 let out=strip(cw,axesTitle+'   ·   '+(time?'IPCW':L('经验曲线','Empirical ROC')),r.reverse?L('低分对应事件','Lower scores indicate events'):L('高分对应事件','Higher scores indicate events'))
 for(const t of range.ticks.slice(1,-1))out+=seg(Lx,Y(t),R,Y(t),'#e3e8ef',.9)+seg(X(t),T,X(t),B,'#e3e8ef',.9)
 out+=seg(Lx,B,R,T,'#99a8bd',1.33,'7 5')+fg
 const compact=r.lines.length>4,hh=compact?51:68
 const tag=r.scores.length===1&&time?L('评分','Score')+' · '+r.scores[0]:time?L('评分与时点','Score and horizon'):L('评分','Score')
 out+=label(legend,T+7,tag,far-legend-100,'start',13.8,ink,600)+end(far,T+7,r.B?L('AUC（95% 区间）','AUC (95% CI)'):'AUC',13.5,ink,600)+seg(legend,T+19,far,T+19,light,1)
 const lines=r.lines
 for(const [i,s] of lines.entries()){
   const y=T+47+hh*i,key=curveKey(s,r,L),c=C[i],pattern=r.lines.length>3||v.tone==='mono'?dash(i):['','10 3','4 3'][i]
   const pts=[]
   for(let j=0;j<s.xy.length;j++){
      const [x,y]=s.xy[j]
      if(j>0&&j<s.xy.length-1&&((s.xy[j-1][1]===y&&s.xy[j+1][1]===y)||(s.xy[j-1][0]===x&&s.xy[j+1][0]===x)))continue
      pts.push([X(x),Y(y)])
   }
   const na=r.B&&!s.ci
   out+=tip(key+' | AUC '+fmt(s.auc,4),trace(pts,c,2.5,pattern))
   out+=seg(legend,y-4,legend+33,y-4,c,2.5,pattern)+label(legend+42,y,key,r.B?145:227,'start',13.6,ink,600)
   const metric=fmt(s.auc,3)+(s.ci?'  ('+fmt(s.ci[0],3)+'–'+fmt(s.ci[1],3)+')':na?'  (—)':'')
   out+=end(far,y,metric,13.6,mix(c,ink,.35),600)
   const info=time?L('病例 / 对照 / 已删失','Cases / controls / censored')+'   '+[s.cases,s.controls,s.censored].map(count).join('  /  '):L('阳性 / 阴性','Positive / negative')+'   '+count(s.cases)+'  /  '+count(s.controls)
   out+=glyph(legend+42,y+18,info,12.35,'start',muted)
 }
 if(time&&lines.length<5){
    const a=lines.at(-1)
    out+=seg(legend,B-130,far,B-130,light,1)+glyph(legend,B-107,L('最晚时点的删失分布','Censoring at last horizon'),13.3,'start',ink,600)
    out+=glyph(legend,B-83,L('未被删失概率 G(t)','Estimated G(t)'),13,'start',muted)+end(far,B-83,fmt(a.G,3),13.4,ink)
    out+=glyph(legend,B-61,L('加权病例有效样本量','Effective case count'),13,'start',muted)+end(far,B-61,fmt(a.ess,1),13.4,ink)
 }
 out+=seg(legend,B-32,far,B-32,light,1)+seg(legend,B-10,legend+34,B-10,'#99a8bd',1.4,'7 5')+glyph(legend+42,B-6,L('随机排序','Chance ranking')+'  ·  AUC 0.5',13,'start',muted)
 return proof(620,out,'n = '+count(r.n)+(r.B?'   ·   '+L('自助抽样 ','Bootstrap ')+'B = '+r.B:''))
}
