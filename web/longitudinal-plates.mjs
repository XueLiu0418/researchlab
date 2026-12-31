import {semPlate} from './clinical-sem-plates.mjs?v=75c45309f7193f'
import {ink,white,muted,light,rule,wash,axis,valid,seq,avg,sd,fmt,tick,thin,mix,dotsColor,box,ellipse,seg,glyph,mid,end,turns,g,tip,trace,area,mark,arrow,ci,ciV,dash,colors,axisRange,axes,placeLabels,labels,scale,short,plate,numericTitle,tabLine,colorkey,modelReady} from './clinical-art.mjs?v=75c45309f7193f'
const gname=i=>'G'+(1+i)
const share=g=>fmt(100*g.proportion,1)+'%'
const range=(xs,count=4,pad=.08)=>axisRange(xs,{count,outer:pad})
function support(xs,n=7){
 const s=thin(xs,n)
 if(s.length<2||xs.at(-1)===xs[0])return range(xs)
 if(s.some((a,i)=>i>0&&(a-s[i-1])/(s.at(-1)-s[0])<.078))return axisRange(xs,{outer:0,count:5})
 return axisRange(xs,{fixed:[s[0],s.at(-1)],ticks:s})
}
function contour(pts){
 if(pts.length<4)return null
 const x=pts.map(a=>a[0]),y=pts.map(a=>a[1]),mx=avg(x),my=avg(y),vx=sd(x)**2,vy=sd(y)**2
 const cov=pts.reduce((a,[x,y])=>a+(x-mx)*(y-my),0)/(pts.length-1)
 if(!(vx>0&&vx*vy>cov**2))return null
 const a=Math.sqrt(vx),b=cov/a,c=Math.sqrt(vy-b*b)
 const border=seq(73).map(i=>{const angle=2*Math.PI*i/72,u=Math.sqrt(5.99146455)*Math.cos(angle),v=Math.sqrt(5.99146455)*Math.sin(angle);return [mx+a*u,my+b*u+c*v]})
 return {mx,my,border}
}
function pcaPanel(d,s,m,v,w,h){
 const t=labels(v),C=colors(v),groups=m.groups.map((z,j)=>s.projection.filter((_,i)=>m.labels[i]===j))
 const el=groups.map(q=>contour(q)),drawEll=v.ellipse!==false
 const pts=[...s.projection,...(drawEll?el.flatMap(a=>a?.border||[]):[])]
 const shown=groups.map(q=>thin(q,Math.max(8,Math.ceil(1200*q.length/s.projection.length))))
 const total=shown.reduce((a,x)=>a+x.length,0)
 const note=total<s.projection.length?'n = '+total+' / '+s.projection.length:'n = '+s.projection.length
 const legend=m.k<=5
 return {name:t('主成分空间中的分群','Clusters in principal component space'),w,h,note:w>445?note:'',caption:t('各点为样本，十字为投影中心。','Points are observations and crosses are projected centres. ')+(drawEll?t('轮廓为二维正态近似下的 95% 数据椭圆，不代表中心的置信区间。','Contours are descriptive 95% normal data ellipses, not confidence regions for centres.'):'')+' '+note,draw(width){
    const x=range(pts.map(q=>q[0]),4,.045),y=range(pts.map(q=>q[1]),4,.06)
    const {X,Y,fg,bg}=axes({L:63,R:width-18,T:legend?67:44,B:h-52,x,y,xname:'PC1  ('+fmt(100*s.variance[0],1)+'%)',yname:'PC2  ('+fmt(100*s.variance[1],1)+'%)',xzero:true,yzero:true})
    let marks='',front='',behind=''
    groups.forEach((q,i)=>{
       if(!q.length)return
       const e=el[i],c=C[i]
       if(legend){
          const dx=Math.min(94,(width-68)/groups.length),l=71+dx*i
          front+=mark(l,43,c,i,5)+glyph(l+10,47,gname(i),13.4)
       }
       if(drawEll&&e){
          const ring=e.border.map(([u,v])=>[X(u),Y(v)])
          behind+=area(ring,c,.085)+trace(ring,c,1.6,i>5?'4 3':'')
       }
       marks+=tip(gname(i)+' · n = '+q.length,shown[i].map(([a,b])=>mark(X(a),Y(b),c,i,q.length>350?2.6:3.2,white,.6,.7)).join(''))
       const u=X(e?.mx??avg(q.map(a=>a[0]))),z=Y(e?.my??avg(q.map(a=>a[1])))
       front+=seg(u-7,z,u+7,z,white,5)+seg(u,z-7,u,z+7,white,5)+seg(u-6.5,z,u+6.5,z,ink,2.5)+seg(u,z-6.5,u,z+6.5,ink,2.5)
    })
    return bg+behind+marks+front+fg
 }}
}
const refs={
 kmeans:[['Nature · 2024 · Fig. 1','https://www.nature.com/articles/s41586-024-07019-6'],['npj Digital Medicine · Fig. 5','https://www.nature.com/articles/s41746-026-02446-3'],['Journal of Statistical Software · Kml','https://www.jstatsoft.org/article/view/v065i04/0']],
 trajectory:[['BMC Medicine · BMI','https://link.springer.com/article/10.1186/s12916-021-01969-8'],['JAMA Network Open · Pain trajectories','https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2755308'],['GRoLTS','https://doi.org/10.1080/10705511.2016.1247646']],
 clpm:[['Nature Communications · Fig. 4','https://www.nature.com/articles/s41467-026-76770-3'],['Psychological Methods · RI-CLPM','https://doi.org/10.1037/a0038889'],['Frontiers in Psychology · Fig. 4','https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2021.666928/full']],
 growth:[['BMC Medicine · BMI','https://link.springer.com/article/10.1186/s12916-021-01969-8'],['lavaan · Growth','https://lavaan.ugent.be/tutorial/growth.html']]
}
function groupSummary(m,v,w,h){
 const t=labels(v),C=colors(v),km=!m.posterior
 return {name:km?t('分群构成与稳定性','Cluster size and stability'):t('类别构成','Class composition'),w,h,caption:km?t('Jaccard 为重抽样对齐后的平均值。','Mean Jaccard indices use matched resampled groups.'):t('AvePP 为被指派到本组者的平均组内后验概率。','AvePP is the class-specific mean posterior probability of assigned participants.'),draw(width){
    const L=90,R=width-146,T=65,dh=Math.min(41,(h-T)/m.k)
    let out=glyph(10,48,t('组别','Class'),13,'start',muted)+end(78,48,'n',13,muted)+glyph(L,48,t('占比','Share'),13,'start',muted)+end(width-9,48,km?'Jaccard':'AvePP',13,muted)+tabLine(width,58)
    for(const [i,q] of m.groups.entries()){
      const z=T+(i+.5)*dh
      out+=mark(13,z,C[i],i,4.75)+glyph(24,z+5,gname(i),13.2,'start',ink,600)+end(78,z+5,q.size,13.5)
      out+=box(L,z-5,R-L,10,wash)+box(L,z-5,(R-L)*q.proportion,10,C[i])
      out+=end(width-87,z+5,share(q),13.3)+end(width-10,z+5,fmt(km?q.jaccard:q.appa,3),13.3)
    }
    return out
 }}
}
function clustering(d,s,m,o,v){
 const km=s.kind==='kmeans',t=labels(v),k=m.k,details=[]
 const source={gaussian:t('高斯轨迹模型','Gaussian trajectory model'),mixed:t('随机截距增长混合模型','Random-intercept growth mixture'),logit:t('二分类轨迹模型','Binary trajectory model'),flex:'flexmix'}[s.source]||'K-Means'
 const title=source+' · K = '+m.k+' · '+(d.features?t('多变量分群','Multivariable clustering'):d.xLabel)
 const rows=[]
 const h=km?Math.max(336,100+k*25):Math.max(353,120+k*31)
 const subtitle='n = '+d.n+'     '+source+'     K = '+m.k+(km?'     '+(d.features?t('特征数 ','Features '):t('波次 ','Waves '))+m.prediction[0].length+'     '+(m.replicates?t('重抽样 ','Resamples ')+m.replicates:t('未重抽样','No resampling')):'     '+t('阶数 ','Order ')+m.degree+'     '+t('观测记录 ','Records ')+d.records.length)
 if(km){
    if(!d.features)rows.push([profilePanel(d,s,m,v,o,564,h,details),pcaPanel(d,s,m,v,424,h)])
    else rows.push([heatPanel(d,m,v,1016,Math.max(278,166+39*k),details)])
    if(d.features)rows.push([pcaPanel(d,s,m,v,496,h),comparePanel(s,m,v,492,h,true)])
    else rows.push([heatPanel(d,m,v,537,Math.max(264,k*24+129),details),comparePanel(s,m,v,451,Math.max(264,k*24+129),true)])
    if(v.table||d.features||k>6){
       rows.push([groupSummary(m,v,1016,75+26*k)])
    }
 }else{
    rows.push([profilePanel(d,s,m,v,o,1016,h,details)])
    const wh=293
    rows.push([posteriorPanel(d,m,v,552,wh,details),s.models.length>1?comparePanel(s,m,v,436,wh,false):groupSummary(m,v,436,wh)])
 }
 const cap=rows.flat().map((p,i)=>String.fromCharCode(97+i)+', '+p.caption).join(' ')
 const noteWarn=!km&&d.source==='paquid'&&d.xLabel==='MMSE'&&m.prediction.some(a=>a.some(q=>q<0||q>30))?[t('完整模型在部分时点给出 0–30 之外的 MMSE 估计。请核对稀疏时点及函数形式。图中未将数值强行截到量表范围。','Some full-grid MMSE predictions exceed the 0–30 scale. Review sparse follow-up and model form. Values have not been clipped.')]:[]
 const fig=plate({title,subtitle,v,notes:noteWarn,sim:['wide','panel'].includes(d.source),caption:cap,details,refs:refs[km?'kmeans':'trajectory'],rows})
 fig.warnings=noteWarn
 return fig
}
export function newLongPlate(d,r,o,v){
 if(!r.sem){
    const s=r.sets[v.set],m=s.models.find(x=>x.key===v.model)
    if(!m?.prediction||!modelReady(m))return null
    return clustering(d,s,m,o,v)
 }
 return semPlate(d,r,v,refs)
}

function heatPanel(d,m,v,w,h,details){
 const C=colors(v),t=labels(v),a=m.prediction,N=a[0].length
 const rows=d.curves.length?d.curves:d.timeline.map(q=>q.map(x=>x[1]))
 const labelsX=d.features?d.labels:d.times.map(x=>'t = '+tick(x))
 const stats=seq(N).map(j=>{
    const q=rows.map(z=>z[j]).filter(valid),center=avg(q),sigma=sd(q)
    return {j,center,sigma,z:a.map(group=>sigma>0?(group[j]-center)/sigma:0)}
 })
 const limit=d.features?Math.min(18,N):Math.min(14,N),start=Math.max(0,Math.min(N-1,+v.firstFeature||0))
 const indices=d.features?stats.slice(start,start+limit):thin(stats,limit)
 const mx=Math.max(...stats.flatMap(q=>q.z.map(Math.abs)),.05),bound=Math.ceil(mx*2)/2
 const cap=t('每列以纳入全体的均值和样本标准差进行标准化，格内为分组后的平均 z 值。','Cells show cluster means standardized to the cohort mean and sample SD for each column. ')+(limit<N?(d.features?t('当前显示部分变量。','Subset of features shown.'):t('等距抽取部分测量时点。','Evenly spaced times are shown.')):'')
 details.push({name:'standardized_profiles',data:[['variable','cohort_mean','cohort_sd',...m.groups.map((_,i)=>gname(i))],...stats.map(z=>[labelsX[z.j],z.center,z.sigma,...z.z])]})
 return {name:t('分群特征谱','Cluster profiles'),w,h,note:d.features?'z · '+(start+1)+'–'+(start+indices.length)+' / '+N:'z',caption:cap,draw(width){
    const l=64,b=width-9,top=d.features?69:83
    const step=(b-l)/indices.length,cellH=Math.min(52,(h-top-(d.features?96:45))/m.k)
    let out=''
    const ly=top+(d.features?0:0)
    for(const [j,p] of indices.entries()){
        const x=l+j*step,cx=x+step/2,txt=labelsX[p.j]
        if(!d.features)out+=mid(cx,top-12,step>60?short(txt,8):short(tick(d.times[p.j]),5),13,muted)
        else out+=turns(cx+2,top+cellH*m.k+13,short(txt,11),-49,'end',12.7)
        for(const [i,z] of p.z.entries()){
           const y=top+i*cellH
           const color=mix('#f6f7fa',C[+(z>0)],Math.abs(z)/bound)
           out+=tip(gname(i)+' · '+txt+' · z = '+fmt(z,3),box(x,y,Math.max(2,step-2),cellH-2,color))
           if(step>46&&cellH>16)out+=mid(cx-1,y+cellH*.5+3.5,fmt(z,2),13.3,dotsColor(color))
        }
    }
    for(const [i,q] of m.groups.entries()){
       const y=ly+(i+.5)*cellH
       out+=mark(19,y-1,C[i],i,5.5)+end(l-9,y+3.5,gname(i),13.5,ink,700)
    }
    const kx=width-181,ky=33
    out+=colorkey(kx,ky-4,128,bound,C)+glyph(12,ky+6,t('相对全队列均值','Relative to the full cohort'),12.7,'start',muted)
    if(!d.features)out+=mid((l+b)/2,top+cellH*m.k+24,t('测量时点','Measurement occasion'),13.6)
    return out
 }}
}
const metricNames=t=>({bic:'BIC',aic:'AIC',icl:'ICL',ari:t('重抽样稳定性','Resampling stability'),silhouette:t('轮廓系数','Silhouette coefficient'),sse:t('组内平方和','Within-cluster SSE'),ch:'Calinski–Harabasz',db:'Davies–Bouldin'})
function comparePanel(s,m,v,w,h,km=false){
 const t=labels(v),C=colors(v),crit=km?v.kIndex||'silhouette':v.criterion||'bic',name=metricNames(t)[crit]
 const vals=s.models.filter(q=>modelReady(q)&&valid(q[crit]))
 const nK=[...new Set(vals.map(q=>q.k))].sort((a,b)=>a-b)
 const order=[...new Set(vals.map(z=>z.degree))]
 const boot=km&&s.models.some(q=>valid(q.ari))
 const caption=t('仅展示可用解，空心环标识当前展示的分组。','Only usable solutions are shown. A ring marks the selected solution. ')+(boot?t('调整 Rand 指数的点和线分别为重抽样均值和 2.5% 至 97.5% 经验分位数。','ARI markers and bars are resampling means and empirical 2.5th to 97.5th percentiles.'):'')
 return {name:km?t('分群质量与稳定性','Cluster quality and stability'):t('模型比较','Model comparison'),w,h,note:'K = '+m.k,caption,draw(width){
    if(!vals.length)return mid(width/2,h/2,t('此项无有效结果','No eligible estimates'),14,muted)
    const xrange=nK.length===1?axisRange([],{fixed:[nK[0]-1,nK[0]+1],ticks:nK}):axisRange(nK,{outer:.065,ticks:nK})
    const make=(l,r,which,label,isAr=false)=>{
        const ys=vals.flatMap(q=>isAr?[q.ari_low,q.ari_high,q.ari]:[q[which]]).filter(valid)
        const unit=which==='silhouette'||isAr
        const y=unit?axisRange(ys,{low:-1,high:1.07,zero:true,count:3,outer:.07}):axisRange(ys,{count:3,outer:.11})
        const {X,Y,fg,bg}=axes({L:l,R:r,T:65,B:h-49,x:xrange,y,xname:'K',grid:true,yzero:true})
        let out=mid((l+r)/2,45,label,13.1,muted)
        for(const [a,degree] of order.entries()){
           const col=isAr?C[1]:C[a],fit=vals.filter(z=>z.degree===degree&&valid(z[which])).sort((p,q)=>p.k-q.k)
           if(order.length>1)out+=glyph(l+a*88,45,t('阶','Order ')+degree,13,'start',col)
           for(const [i,q] of fit.entries()){
              const x=X(q.k),z=Y(q[which])
              if(i&&q.k===fit[i-1].k+1)out+=seg(X(fit[i-1].k),Y(fit[i-1][which]),x,z,col,2,dash(a))
           }
           for(const q of fit){
              const x=X(q.k),z=Y(q[which])
              if(isAr&&valid(q.ari_low)&&valid(q.ari_high))out+=ciV(x,Y(q.ari_low),Y(q.ari_high),col)
              if(q.key===m.key)out+=mark(x,z,white,0,8.2,col,1.5)
              out+=tip('K = '+q.k+' · '+fmt(q[which],3),mark(x,z,col,a,4.8,white,1))
           }
        }
        return bg+fg+out
    }
    const left=km&&crit==='silhouette'?44:62
    const drawing=make(left,boot?width*.49-17:width-18,crit,order.length>1?'':name)
    return drawing+(boot?make(width*.5+44,width-18,'ari','ARI',true):'')
 }}
}
function posteriorPanel(d,m,v,w,h,details){
 const t=labels(v),C=colors(v)
 const sorted=seq(m.labels.length).sort((i,j)=>m.labels[i]-m.labels[j]||m.posterior[j][m.labels[j]]-m.posterior[i][m.labels[i]])
 const caption=t('每一列为一名参与者的各类后验概率。按归属类别及最大后验概率排序，超过 420 人时在各组内按顺序分箱取均值。','Columns show posterior membership ordered by assigned class and certainty. For more than 420 participants, consecutive columns are averaged within class.')
 return {name:t('归类不确定性','Assignment uncertainty'),w,h,note:valid(m.entropy)?t('熵  ','Entropy  ')+fmt(m.entropy,3):'',caption,draw(width){
    let out='',x=31,l=width-47
    const T=52,B=h-118
    
    for(const [i,q] of m.groups.entries()){
       const order=sorted.filter(j=>m.labels[j]===i),size=order.length,span=l*size/d.n
       const blocks=m.labels.length>420?Math.min(Math.ceil(420*size/d.n),size):size
       if(!size)continue
       if(span>29)out+=mid(x+span*.5,40,gname(i),13,C[i],700)
       out+=box(x,T-6,Math.max(span-.8,.1),3,C[i])
       const stack=m.groups.map(()=>({top:[],base:[]}))
       for(let k=0;k<blocks;k++){
          const a=order.slice(Math.floor(k*size/blocks),Math.floor((k+1)*size/blocks))
          let y=B
          for(const j of seq(m.k)){
             const f=avg(a.map(p=>m.posterior[p][j])),z=f*(B-T)
             const x0=x+k*span/blocks,x1=x+(k+1)*span/blocks
             stack[j].top.push([x0,y-z],[x1,y-z]);stack[j].base.push([x0,y],[x1,y])
             y-=z
          }
       }
       for(const [i,p] of stack.entries())if(p.top.length)out+=area([...p.top,...p.base.reverse()],C[i],1)
       x+=span;out+=seg(x,T-7,x,B,white,1.25)
    }
    out+=end(24,T+5,'1',13,muted)+end(24,B+4,'0',13,muted)+end(24,(B+T)/2+4,'0.5',12.5,muted)
    out+=mid(width/2,B+21,t('参与者按归属组、后验概率排序','Participants sorted by class and probability'),13.1,muted)
    const centers=m.groups.map((_,j)=>72+(width-83)*(j+.5)/m.k)
    ;[t('组别','Class'),t('占比','Share'),'AvePP'].forEach((q,i)=>out+=glyph(9,B+52+21*i,q,13,'start',muted))
    out+=tabLine(width,B+34)
    for(const [i,q] of m.groups.entries()){
      const u=centers[i]
      out+=mark(u-5,B+48,C[i],i,4.5)+glyph(u+3,B+52,gname(i),12.5,'start',ink,600)
      out+=mid(u,B+73,share(q),13)+mid(u,B+94,fmt(q.appa,3),13)
    }
    return out
 }}
}

function empirical(d,m,isKm,prob){
 if(isKm)return m.prediction.map((q,j)=>q.map((mean,i)=>({x:d.times[i],mean,n:m.groups[j].size,lo:m.groups[j].q1[i],hi:m.groups[j].q3[i]})))
 const base=m.grid[0],stop=m.grid.at(-1),irregular=d.times.length>20
 const a=m.groups.map(()=>new Map())
 for(const [id,time,value] of d.records){
    const z=a[m.labels[id]]
    if(!z)continue
    const k=irregular?Math.max(0,Math.min(9,Math.floor(10*(time-base)/(stop-base)))):time
    if(!z.has(k))z.set(k,new Map())
    const bin=z.get(k)
    const p=bin.get(id)||[0,0,0]
    p[0]+=value;p[1]+=time;p[2]++;bin.set(id,p)
 }
 return a.map(z=>Array.from(z.entries(),([bin,map])=>{
    const rows=[...map.values()],ys=rows.map(([v,_,n])=>v/n),mean=avg(ys),n=ys.length,x=avg(rows.map(([_,x,n])=>x/n))
    const e=n<2?null:1.96*sd(ys)/Math.sqrt(n)
    let lo=n<2?null:mean-e,hi=n<2?null:mean+e
    if(prob&&rows.every(p=>p[2]===1)){
       const q=1.96**2/n,half=1.96*Math.sqrt((mean*(1-mean)+q/4)/n)
       lo=(mean+q/2-half)/(1+q);hi=(mean+q/2+half)/(1+q)
    }
    return {bin,x,mean,n,lo:lo==null?null:prob?Math.max(0,lo):lo,hi:hi==null?null:prob?Math.min(1,hi):hi}
 }).sort((a,b)=>a.x-b.x))
}
function profilePanel(d,s,m,v,o,w,h,details){
 const km=s.kind==='kmeans',t=labels(v),C=colors(v),grid=km?d.times:m.grid
 const prob=s.source==='logit',emp=empirical(d,m,km,prob),iqr=km&&v.ribbons!==false,show=!km&&v.observed!==false
 const title=km?t('各组的纵向变化','Mean trajectories by cluster'):prob?t('各组事件概率','Event probability by class'):t('各组拟合轨迹与观测均值','Fitted trajectories and observed means')
 const time=t('随访时间','Follow-up time')+(o.units?' ('+short(({wave:t('波次','wave'),years:t('年','years')})[o.units]||o.units,16)+')':'')
 const sample=v.raw?m.groups.map((z,i)=>thin(d.timeline.filter((q,j)=>m.labels[j]===i&&q.length>1),Math.ceil(72/m.k))):[]
 const bins=km?[]:d.times.length>20?seq(10):d.times
 const full=!km&&v.extrapolate===true
 const limited=!km&&!full
 const mins=seq(m.k).map(()=>Infinity),maxs=seq(m.k).map(()=>-Infinity)
 if(limited)for(const [i,u] of d.records){const k=m.labels[i];mins[k]=Math.min(mins[k],u);maxs[k]=Math.max(maxs[k],u)}
 const curves=m.prediction.map((a,i)=>grid.map((x,j)=>[x,a[j]]).filter(([x])=>!limited||x>=mins[i]-1e-6&&x<=maxs[i]+1e-6))
 const drawRisk=!km&&v.counts!==false
 const rowsN=drawRisk?45+20*m.k:0
 const yvalues=[...curves.flatMap(pts=>pts.map(q=>q[1])),...(iqr||show?emp.flatMap(q=>q.flatMap(x=>[x.mean,x.lo,x.hi])):[]),...sample.flatMap(q=>q.flatMap(l=>l.map(x=>x[1])))]
 const y=prob?axisRange([],{fixed:[0,1],ticks:[0,.25,.5,.75,1]}):range(yvalues,5,.08),x=grid.length>20?axisRange(grid,{outer:0,count:6}):support(grid,w>560?8:5)
 details.push({name:'group_profiles',data:[['group','time','empirical_mean','n','lower','upper','range_type'],...emp.flatMap((q,i)=>q.map(p=>[gname(i),p.x,p.mean,p.n,p.lo,p.hi,km?'IQR':prob&&d.times.length<=20?'Wilson 95%':'empirical 95%']))]})
 const mmse=d.source==='paquid'&&d.xLabel==='MMSE'
 const note=(km?(iqr?t('阴影为组内四分位区间','Shading shows IQR'):t('原始尺度','Original scale')):show?t('点为观测均值，线为模型估计','Observed means and fitted lines'):t('模型估计','Model fit'))
 const caption=km?t('实线或虚线连接聚类组内各时点的原尺度均值。','Lines join cluster means on the original scale. ')+(iqr?t('阴影表示第 25 到第 75 百分位。','Shading spans the 25th to 75th percentiles. '):''):t('各线为模型估计，人数按最大后验概率归组。','Lines show model estimates. Counts use maximum posterior assignment. ')+(show?t('空心点和误差线为归组后样本的观测均值与描述性 95% 区间，不含分类及模型不确定性。','Hollow symbols and whiskers show observed means with descriptive 95% intervals conditional on modal class. They exclude classification and model uncertainty. ')+(d.times.length>20?t('观测按十个时间窗汇总，窗内先对每人求均值。','For display, each participant is averaged within each of ten time bins. '):'')+(prob&&d.times.length<=20?t('区间采用 Wilson 法。','Intervals use the Wilson method.'):t('均值区间为均值 ± 1.96 SE。','Intervals use the mean ± 1.96 SE.')):'')
 return {name:title,w,h:h+rowsN,note:w>545?note:'',caption:caption+(limited?t('曲线仅展示该组实际观测范围内的模型网格点。',' Lines stop at the last fitted grid point inside each group’s observed range.'):full?t('模型绘制在完整网格上，尾端可能超出组内实际随访。',' The complete grid can extend beyond observed follow-up in individual groups.'):'')+(drawRisk?t('表中为各时点或时间窗内去重人数。',' Counts are distinct participants per occasion or time bin.'):'')+(v.raw?t('细线为按组等距抽取的个体观测。',' Thin paths show evenly sampled participants by group.'):''),
 draw(width){
    const right=width-(width>542?148:110),top=43,bot=h-53
    const {X,Y,bg,fg}=axes({L:74,R:right,T:top,B:bot,x,y,xname:time,yname:prob?t('事件概率','Event probability'):d.xLabel,grid:true})
    let back='',front='',lines=''
    if(mmse&&y.min<0){back+=box(74,Y(0),right-74,bot-Y(0),'#faf0ed')+seg(74,Y(0),right,Y(0),'#b77161',1.15,'6 4');if(bot-Y(0)>24)front+=glyph(85,bot-9,t('低于量表下限','Below scale minimum'),13,'start','#8d4335')}
    const anchors=curves.map(pts=>pts.length?Y(pts.at(-1)[1]):(bot+top)/2),pos=placeLabels(anchors,top+4,bot-5,29)
    m.prediction.forEach((vals,i)=>{
       const c=C[i],group=m.groups[i]
       if(v.raw)back+=sample[i].map(row=>trace(thin(row,90).map(([u,q])=>[X(u),Y(q)]),c,.95,'','none',.165)).join('')
       const rows=emp[i]
       if(iqr&&rows.every(q=>valid(q.lo)&&valid(q.hi)))back+=area([...rows.map(p=>[X(p.x),Y(p.hi)]),...rows.slice().reverse().map(p=>[X(p.x),Y(p.lo)])],c,.145)
       const path=curves[i].map(([u,a])=>[X(u),Y(a)])
       lines+=trace(path,c,2.65,dash(i))
       if(km||show)for(const p of thin(rows,km?26:20)){
          const u=X(p.x),z=Y(p.mean),sz=m.k>5?3.7:4.65
          if(show&&valid(p.lo)&&valid(p.hi))front+=ciV(u,Y(p.lo),Y(p.hi),c,1.45,4.5)
          front+=tip(gname(i)+' · t = '+tick(p.x)+' · n = '+p.n+' · '+fmt(p.mean,3),mark(u,z,km?c:white,i,sz,km?white:c,km?1.25:1.9))
       }
       if(path.length&&path.at(-1)[0]>right-12)front+=trace([[path.at(-1)[0]+4,anchors[i]],[right+10,anchors[i]],[right+20,pos[i]],[right+25,pos[i]]],c,1.25)
       else if(path.length){front+=glyph(path.at(-1)[0]+7,anchors[i]+4,gname(i),13,'start',c,700)+mark(right+17,pos[i],c,i,5)}
       front+=glyph(right+30,pos[i]+4,gname(i),14.6,'start',mix(c,ink,.16),700)
       front+=glyph(right+(m.k===10?61:55),pos[i]+4,width>542?group.size+' ('+share(group)+')':share(group),13.3,'start',ink,400)
    })
    let risk=''
    if(drawRisk){
       const irregular=d.times.length>20,q=thin(bins,10)
       risk+=seg(5,h-1,width-9,h-1,light,1)
       risk+=glyph(8,h+21,t('人数','n'),13.2,'start',muted,700)
       for(const [i,bin] of q.entries()){
           const u=90+(width-157)*(i+.5)/q.length,lo=grid[0]+(grid.at(-1)-grid[0])*bin/10,hi=grid[0]+(grid.at(-1)-grid[0])*(bin+1)/10
           risk+=mid(u,h+21,irregular?fmt(lo,1)+'–'+fmt(hi,1):tick(bin),12.8,muted)
           for(const [j,row] of emp.entries()){
              const n=row.find(p=>p.bin===bin)?.n||0
              risk+=mid(u,h+43+j*20,n,13,n<5?'#923d2d':ink)
           }
       }
       for(const [j,row] of emp.entries())risk+=mark(14,h+39+j*20,C[j],j,4.7)+glyph(25,h+43+j*20,gname(j),13,'start',C[j],700)
    }
    return bg+back+lines+fg+front+risk
 }}
}
