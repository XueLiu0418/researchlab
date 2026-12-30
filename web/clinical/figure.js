/* The point scales invert the fitted linear predictor. Plotting never changes predictions. */
(function(global){
 'use strict'
 const scorer=global.ResearchScore
 const esc=s=>String(s??'').replace(/[&"'<>]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
 const english={
 '估算肾小球滤过率':'eGFR','静息心率':'Resting heart rate','急诊手术':'Emergency surgery','贫血史':'History of anaemia','术后并发症':'Postoperative complication','非计划再入院':'Unplanned readmission',
 '年龄':'Age','性别':'Sex','胸痛类型':'Chest pain','静息血压':'Resting BP','血清胆固醇':'Cholesterol','空腹血糖超标':'Fasting glucose >120 mg/dL','静息心电图':'Resting ECG','最高心率':'Peak heart rate','运动诱发心绞痛':'Exercise angina','ST段压低':'ST depression','ST段斜率':'ST slope','心脏病':'Heart disease','男':'Male','女':'Female','是':'Yes','否':'No','典型心绞痛':'Typical angina','非典型心绞痛':'Atypical angina','无症状':'Asymptomatic','非心绞痛性疼痛':'Non-anginal pain','正常':'Normal','疑似或明确左室肥厚':'Probable or definite LVH','ST-T异常':'ST–T abnormality','ST-T 改变':'ST–T changes','ST-T改变':'ST–T changes','上斜型':'Upsloping','水平型':'Flat','下斜型':'Downsloping','岁':'yr','次/分':'bpm','沿用 UCI 原始数值':'UCI units','阳性':'Positive','阴性':'Negative','结局':'Outcome','指标':'Measure','组别':'Group','参考组':'Reference','对照组':'Control','观察组':'Study group'
 }
 const trans=(s,en)=>en&&Object.hasOwn(english,s)?english[s]:s
 const label=(f,i,opt)=>opt.labels?.[i]?.label||trans(f.name,opt.en)
 const unit=(f,i,opt)=>opt.labels?.[i]?.unit??trans(f.unit,opt.en)
 const short=(v,n=4)=>{const z=Number(v);return !Number.isFinite(z)?'—':z===0||Math.abs(z)<1e-13?'0':String(+z.toPrecision(n))}
 const pct=(p,n=1)=>p>0&&p<.0005?'<0.05%':p>.9995&&p<1?'>99.95%':(100*p).toFixed(n)+'%'
 const cleanHex=(v,b)=>/^#[a-f0-9]{6}$/i.test(v||'')?v:b
 const span=s=>Array.from(String(s)).reduce((a,c)=>a+(c.codePointAt(0)>255?1:.56),0)
 function shrink(s,width){
   if(span(s)<=width)return s
   let out=''
   for(const c of s){if(span(out+c)>width-1)break;out+=c}
   return out+'…'
 }
 const rect=(x,y,w,h,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`
 function spaceLabels(ticks,start,end){
   const lanes=[]
   for(const mark of ticks.sort((a,b)=>a.pos-b.pos)){
     const h=span(mark.s)*6.60+4
     mark.tx=Math.max(start+h,Math.min(end-h,mark.pos))
     const lo=mark.tx-h,hi=mark.tx+h
     let j=lanes.findIndex(x=>lo>x+9)
     if(j===-1)j=lanes.length
     lanes[j]=hi;mark.lane=j
   }
   return Math.max(1,lanes.length)
 }
 function sensible(lo,hi,max){
   if(!(hi>lo)||!Number.isFinite(hi-lo))return [lo]
   const rough=(hi-lo)/Math.max(1,max),m=10**Math.floor(Math.log10(rough))
   const step=([1,2,2.5,5,10].find(x=>x*m>=rough)||10)*m
   if(!(step>0)||!Number.isSafeInteger(Math.ceil(lo/step)))return [lo,hi]
   const out=[lo]
   for(let k=Math.ceil(lo/step);k*step<hi&&out.length<24;k++)if(k*step>lo+.3*step&&k*step<hi-.3*step)out.push(k*step)
   out.push(hi);return out
 }
 function envelope(spec,values,prob){
   const small=spec.features.length>35||spec.keep.length>100
   const samples=small?10:24
   return spec.features.map((f,i)=>{
     let choices=f.type==='category'?f.levels:Array.from({length:samples+1},(_,k)=>f.lo+(f.hi-f.lo)*k/samples)
     const input=values.slice(),ys=choices.map(v=>{input[i]=v;return scorer.predict(spec,input)})
     const min=Math.min(...ys,prob),max=Math.max(...ys,prob)
     return {i,min,max,delta:max-min}
   })
 }
 function draw(spec,result,values,opt={}){
   const en=!!opt.en,t=(a,b)=>en?b:a
   const mark=!!opt.marks,accent=cleanHex(opt.accent,'#ad4d34'),ink=cleanHex(opt.ink,'#193948')
   const axis=cleanHex(opt.axis,'#386694'),grey='#526c7d',light='#d3dee5'
   const A=243,B=862,R=969,W=988,L=B-A
   let g='',y=0
   const text=(x,z,s,size=14,anchor='start',c=ink,bold=false,full='')=>`<text x="${x}" y="${z}" fill="${c}" font-size="${size}" text-anchor="${anchor}" font-weight="${bold?600:400}">${full?'<title>'+esc(full)+'</title>':''}${esc(s)}</text>`
   const line=(a,b,c,d,col=ink,sw=1.1,dash='')=>`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${col}" stroke-width="${sw}" ${dash?'stroke-dasharray="'+dash+'"':''}/>`
   const dot=(x,z,r=4.7,c=accent)=>`<circle cx="${x}" cy="${z}" r="${r}" fill="${c}" stroke="white" stroke-width="1.1"/>`
   const rule=result.rule
   const title=opt.title||(rule?t('二分类预测列线图','Binary prediction nomogram'):t('单变量预测敏感性','One-variable sensitivity'))
   const subtitle=(en?spec.methodEN:spec.method)+'   ·   '+trans(spec.target,en)+' = '+trans(spec.positive,en)+(spec.stats?.train?'   ·   '+t('开发集','Development')+' n = '+spec.stats.train:'')
   g+=text(20,32,shrink(title,41),22,'start',ink,true,title)+text(20,57,shrink(subtitle,65),14,'start',grey,false,subtitle)
   g+=line(20,73,R,73,ink,1.4)
   y=107
   const featureName=i=>{
     const f=spec.features[i],a=String(label(f,i,opt)),u=unit(f,i,opt)
     const multiline=span(a)>12.8
     if(multiline){
       let cut=0
       const chars=[...a]
       while(cut<chars.length&&span(chars.slice(0,cut+1).join(''))<=12.7)cut++
       let first=chars.slice(0,cut).join('')
       if(first.lastIndexOf(' ')>5&&!/^\s/.test(chars[cut]||''))first=first.slice(0,first.lastIndexOf(' '))
       g+=text(20,y-(u?10:4),first,14,'start',ink,true,a)
       g+=text(20,y+(u?6:12),shrink(a.slice(first.length).trim(),13.1),14,'start',ink,true,a)
     }else g+=text(20,y+(u?0:5),a,15,'start',ink,true,a)
     if(u)g+=text(20,y+(multiline?21:18),shrink(u,15.5),12.5,'start',grey,false,u)
   }
   const scale=(ticks,left,right,z,col=ink)=>{
     const h=spaceLabels(ticks,A-27,B+25)
     g+=line(left,z,right,z,col,1.6)
     ticks.forEach(m=>{
       const baseline=z+24+m.lane*17
       g+=line(m.pos,z-4,m.pos,z+6,col,1.1)
       if(m.lane||Math.abs(m.pos-m.tx)>7)g+=line(m.pos,z+6,m.tx,baseline-13,'#a2b5c4',.7)
       g+=text(m.tx,baseline,m.s,12.6,'middle',col,false,m.full)
     })
     return h
   }
   let footer,footer2
   if(rule){
     const x=p=>A+L*p/100,u=v=>A+L*v/rule.max
     const shown=rule.scales.filter(q=>q.max>1e-8)
     if(opt.ordered)shown.sort((a,b)=>b.max-a.max)
     const topY=y
     g+=text(20,y+4,t('单项分值','Points'),15,'start',ink,true)
     scale(Array.from({length:11},(_,i)=>({pos:x(10*i),s:String(i*10)})),A,B,y,ink)
     for(let i=1;i<50;i++)if(i%5)g+=line(x(i*2),y-3,x(i*2),y+3,ink,.82)
     g+=text(R,y+4,mark?t('本例分值','Points'):t('最高分','Maximum'),13,'end',grey,true)
     y+=65
     for(const q of shown){
       const i=q.i,f=spec.features[i],x2=x(q.max)
       featureName(i)
       let ticks
       if(f.type==='number'){
         const amount=Math.max(1,Math.min(9,Math.floor(q.max/10)))
         ticks=sensible(f.lo,f.hi,amount).map(v=>({pos:x(q.points(v)),s:short(v,5)}))
       }else{
         const grouped=new Map()
         for(const value of f.levels){
           const key=q.points(value).toFixed(7)
           const group=grouped.get(key)||{pos:x(q.points(value)),items:[]}
           group.items.push(trans(value,en));grouped.set(key,group)
         }
         ticks=[...grouped.values()].map(m=>({pos:m.pos,s:shrink(m.items.join(' / '),21),full:m.items.join(' / ')}))
       }
       const levels=scale(ticks,A,x2,y,axis)
       const value=result.points[i]
       if(mark&&value>=-1e-8&&value<=100+1e-8){
         g+=line(x(value),y-13,x(value),y-4,accent,1.3)+dot(x(value),y)
       }
       g+=text(R,y+5,(mark?value:q.max).toFixed(1),14,'end',mark?accent:grey,mark)
       y+=Math.max(57,42+levels*17)
     }
     let guides=''
     for(let j=0;j<11;j++)guides+=line(x(10*j),topY+29,x(10*j),y-29,'#e3eaf0',.8,'2 5')
     g=guides+g
     g+=line(20,y-21,R,y-21,light,1.1)
     y+=14
     g+=text(20,y+5,t('总分','Total points'),15,'start',ink,true)
     const up=sensible(0,rule.max,9).map(v=>({pos:u(v),s:short(v,4)}))
     const count=scale(up,A,B,y)
     const totalY=y
     if(mark)g+=text(R,y+4,result.total.toFixed(1),14,'end',accent,true)
     y+=51+count*16
     g+=text(20,y+5,t('正类概率','Probability'),15,'start',ink,true)
     const labs=[.001,.005,.01,.025,.05,.1,.2,.3,.4,.5,.6,.7,.8,.9,.95,.975,.99,.995,.999]
     let probs=labs.map(p=>({p,pos:u(rule.toTotal(p))})).filter(q=>q.pos>=A&&q.pos<=B)
     if(probs.length<3)probs=Array.from({length:5},(_,i)=>({pos:A+L*i/4,p:rule.toRisk(rule.max*i/4)}))
     else{
       const ok=[]
       for(const a of [...probs].sort((a,b)=>Math.abs(a.p-.5)-Math.abs(b.p-.5)))if(ok.every(z=>Math.abs(z.pos-a.pos)>45))ok.push(a)
       probs=ok
     }
     const riskTicks=probs.map(q=>({pos:q.pos,s:short(q.p*100,4)+'%'}))
     const lanes=scale(riskTicks,A,B,y)
     if(mark){
       const xt=u(result.total)
       if(xt>=A-.01&&xt<=B+.01)g+=line(xt,totalY,xt,y,accent,1.2,'4 4')+dot(xt,totalY)+dot(xt,y)
       g+=text(R,y+4,pct(result.prob),14,'end',accent,true)
     }
     y+=35+17*lanes
     footer=t('各项分值相加得到总分。从总分轴向下读取正类概率。计算器使用未舍入值。','Sum the points and read down to probability. The calculator uses unrounded values.')
     const left=rule.scales.length-shown.length
     footer2=left?t('省略 '+left+' 项恒定贡献，其影响已计入基准值。',left+' constant terms are included in the baseline and omitted from the axes.'):t('刻度覆盖模型指定区间，超出范围时请核对输入。','Scales use the specified predictor ranges. Check inputs outside these ranges.')
   }else{
     const x=p=>A+p*L
     g+=text(20,y+5,t('正类概率','Probability'),15,'start',ink,true)
     scale(Array.from({length:11},(_,j)=>({pos:x(j*.1),s:(10*j)+'%'})),A,B,y)
     g+=text(R,y+4,t('跨度','Range'),13,'end',grey,true)
     y+=61
     const rows=envelope(spec,values,result.prob)
     if(opt.ordered)rows.sort((a,b)=>b.delta-a.delta)
     for(let j=0;j<6;j++)g+=line(x(j/5),y-23,x(j/5),y+rows.length*49-23,light,.85,'2 4')
     g+=line(x(result.prob),y-22,x(result.prob),y+49*rows.length-24,accent,.9,'4 4')
     for(const q of rows){
       featureName(q.i)
       g+=line(x(q.min),y,x(q.max),y,axis,3.1)+line(x(q.min),y-5,x(q.min),y+5,axis,1.6)+line(x(q.max),y-5,x(q.max),y+5,axis,1.6)
       g+=dot(x(result.prob),y)+text(R,y+4,(q.delta*100).toFixed(1)+' pp',13.5,'end',ink)
       y+=49
     }
     footer=t('其余输入保持不变。横线显示逐项扫描取值后的概率范围，圆点为当前概率。','Holding other inputs fixed, ranges show sampled probabilities. Dots indicate the current probability.')
     footer2=t('跨度以百分点表示。结果取决于当前输入，不能相加，也不能用于推断因果。','Ranges in percentage points depend on the current inputs. Effects are neither additive nor causal.')
   }
   g+=line(20,y,R,y,ink,1.15)+text(20,y+23,footer,13,'start',grey)+text(20,y+44,footer2,13,'start',grey)
   if(opt.disclaimer!==false)g+=text(R,y+44,t('仅供科研','Research use only'),12.3,'end',grey,true)
   const height=y+61
   return `<svg class="rl-figure" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(title)}" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" font-family="Arial, Microsoft YaHei, PingFang SC, sans-serif"><title>${esc(title)}</title>${rect(0,0,W,height,'white')}${g}</svg>`
 }
 global.ResearchFigure={draw,esc,trans,short,pct,cleanHex,label,unit}
})(typeof window==='undefined'?globalThis:window)

