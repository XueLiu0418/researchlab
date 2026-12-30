/* Display templates share the same validated scorer and feature definitions.
   No patient inputs or scenario pins belong in exportable options. */
(function(global){
'use strict'
const F=global.ResearchFigure,S=global.ResearchScore
const {esc:e,pct,short,trans,label,unit,cleanHex}=F
const ids=['classic','compact','frequency','compare','response','outcomes','wizard','shap']
const cleanKey=x=>ids.includes(x)?x:'classic'
const names=(en,additive)=>en?
 [additive?'Nomogram':'Sensitivity','Risk summary','Natural frequencies','Two scenarios','Response curve','Outcome panel','Step by step','SHAP']:
 [additive?'列线图':'敏感性图','概率简报','自然频数','情景对比','响应曲线','多结局看板','分步问答','SHAP 解释']
const tips=(en,additive)=>en?[
 additive?'Read the model on a points scale.':'Inspect conditional ranges with other inputs fixed.',
 'Compare the positive class estimate to the model threshold.','Show a rounded count per 100 or 1,000 with the exact estimate.',
 'Pin profile A, then edit the inputs for profile B.','Explore one input while all other values stay fixed.',
 'Apply separately fitted models to a shared input form.','Review each section before calculating the prediction.','Attribute the model probability using a reference profile or a suitable reference population.'
]:[additive?'按分值读取可加模型。':'查看其余输入固定时，各变量对应的概率范围。','在同一刻度上查看正类概率和模型预设阈值。','将同一估计换算为每百人或每千人的近似频数。','固定 A 后编辑 B，在同一量尺上比较两次预测。','固定其余输入，查看一个变量在模型范围内的预测变化。','一张表单调用多个独立拟合的模型，分别显示各结局或各时点的估计。','按步骤填写变量，核对原始单位和编码后查看结果。','对照参考组合或导入参照人群，分解各变量对当前预测的贡献。']
const icons=[
 'M3 5h24M8 3v4m6-4v4m8-4v4M3 12h19M6 10v4m8-4v4m5-4v4M3 19h24M9 17v4m14-4v4',
 'M3 4h9m-9 5h15M3 18h24M17 15v6M3 15v6M27 15v6M21 4h6',
 'M4 4h2m6 0h2m6 0h2M4 11h2m6 0h2m6 0h2M4 18h2m6 0h2m6 0h2M28 4h.1m0 7h.1m0 7h.1',
 'M3 6h24M3 17h24M22 3v6M11 14v6M22 12H11',
 'M3 3v18h25M6 17c11-1 8-12 21-12M19 7v14',
 'M4 5h7m-7 7h7m-7 7h7M14 5h12m-12 7h12m-12 7h12M22 3v4m-5 3v4m8 3v4',
 'M3 5l2 2 4-4M3 13l2 2 4-4M14 5h12m-12 8h12m-12 7h7','M2 4h11m0 0v6h12m0 0v6h-8m0 0v5H6M3 2v4m22 12v4']
const mark=(i,n=22)=>`<svg width="${n+5}" height="${n}" viewBox="0 0 31 24" fill="none" stroke="currentColor" stroke-width="${i===2?3.5:1.65}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[i]}"/></svg>`
const signed=x=>(x>0?'+':'')+(Math.abs(x)<.0005?0:x).toFixed(2)
const clean=(v,n=96)=>typeof v==='string'?v.replace(/[\x00-\x1f]/g,' ').trim().slice(0,n):''
const metadata=opt=>Object.fromEntries(['population','endpoint','horizon','citation','timing','description'].map(k=>[k,clean(opt[k],['description','citation'].includes(k)?220:96)]))
function matching(base,other){
 const fields=new Map(base.features.map((f,j)=>[f.name,{f,j}]))
 return other.features.map(g=>{
   const q=fields.get(g.name),f=q?.f
   if(!f||g.type!==f.type||g.unit.trim()!==f.unit.trim()||g.type==='category'&&(g.levels.length!==f.levels.length||g.levels.some(k=>!f.levels.includes(k)))){
     throw Error('字段名、单位、类型或类别不匹配 / Incompatible feature: '+g.name.slice(0,60))
   }
   return q.j
 })
}
function checkPanel(spec,rows=[]){
 if(!Array.isArray(rows)||rows.length>5)throw Error('可再绑定 1–5 个模型。 / Add up to five more models.')
 const signatures=new Set([JSON.stringify(spec.model)])
 return rows.map(q=>{
   S.validate(q.spec)
   const sig=JSON.stringify(q.spec.model)
   if(signatures.has(sig))throw Error('重复拟合参数 / Duplicate fitted parameters')
   signatures.add(sig)
   return {...metadata(q),spec:q.spec,map:matching(spec,q.spec)}
 })
}
function within(f,x){
 return x!==''&&x!=null&&(f.type==='category'?f.levels.includes(x):Number.isFinite(+x)&&+x>=f.lo&&+x<=f.hi)
}
function panel(spec,opt,input){
 const list=[{spec,...metadata(opt),map:spec.features.map((f,i)=>i)},...checkPanel(spec,opt.panels)]
 return list.map((a,i)=>{
   const values=a.map.map(j=>input[j]),o=a.spec
   const out=o.features.filter((f,j)=>!within(f,values[j])).map(f=>f.name)
   const probability=out.length?null:S.predict(o,values)
   return {idx:i+1,probability,out,model:opt.en?o.methodEN:o.method,target:trans(o.target,opt.en),positive:trans(o.positive,opt.en),threshold:o.threshold,endpoint:a.endpoint,horizon:a.horizon,population:a.population,timing:a.timing,citation:a.citation}
 })
}
function response(spec,values,index){
 const f=spec.features[index]
 if(!f)throw Error('Select a predictor')
 const current=values[index],n=spec.keep.length>150?30:60
 const xs=f.type==='category'?f.levels:[...new Set([+current,...Array.from({length:n+1},(_,k)=>k===n?f.hi:k===0?f.lo:f.lo+(f.hi-f.lo)*k/n)])].sort((a,b)=>a-b)
 const input=[...values]
 return xs.map(x=>{input[index]=x;return {x,p:S.predict(spec,input),active:String(current)===String(x)}})
}
function fit(text,w,size){
 let s='',sum=0
 for(const c of String(text)){sum+=(c.codePointAt(0)>200?1.03:.61)*size;if(sum>w-7)return s+'…';s+=c}
 return s
}
function draw(spec,opt,state,v,prob){
 const lang=!!opt.en,t=(a,b)=>lang?b:a
 const {layout:key}=opt
 const navy=cleanHex(opt.ink,'#1b2c50'),blue=cleanHex(opt.axis,'#344eb6'),accent=cleanHex(opt.accent,'#b15233'),muted='#536380',edge='#dce3f2',fog='#eef2fa'
 const W=748,left=32,right=W-32,fieldW=right-left
 const title=opt.endpoint||trans(spec.target,lang)+' = '+trans(spec.positive,lang)
 const category=names(lang,!!S.ruler(spec))[ids.indexOf(key)]
 const tag=opt.horizon||t('正类概率','Positive probability')
 let parts=[],height=325,notes=[],html='',table=[],sub=''
 const text=(x,y,s,z=15,fill=navy,weight=400,anchor='start')=>parts.push(`<text x="${x}" y="${y}" fill="${fill}" font-size="${z}" font-weight="${weight}" text-anchor="${anchor}">${e(s)}</text>`)
 const line=(x,y,x2,y2,stroke=edge,width=1,dash='')=>parts.push(`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-dasharray="${dash||'none'}"/>`)
 const rect=(x,y,w,h,fill,r=0)=>parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`)
 const dot=(x,y,r,c=blue)=>parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="white" stroke-width="1.7"/>`)
 const scale=(x,y,width,n=4)=>{for(let i=0;i<=n;i++){const x1=x+width*i/n;line(x1,y-3,x1,y+2,muted);text(x1,y+22,i*100/n+'%',13,muted,400,i===0?'start':i===n?'end':'middle')}}
 const subtitle=clean(opt.title||t('研究模型','Research model'))+'   /   '+(lang?spec.methodEN:spec.method)
 text(left,36,fit(title,468,22),22,navy,650)
 text(right,35,fit(category,166,15),15,blue,650,'end')
 text(left,61,fit(subtitle,505,14),14,muted)
 text(right,61,fit(tag,161,14),14,muted,400,'end')
 line(left,77,right,77)
 const value=pct(prob,2)
 const threshold=spec.threshold
 const freq=(n=100)=>Math.round(prob*n)
 const outside=(k,x)=>!within(spec.features[k],x)
 if(key==='frequency'){
   const n=opt.denominator===1000?1000:100,a=freq(n),columns=n===100?10:40,rows=n/columns,space=n===100?26.5:11.3
   const ox=n===100?55:35,oy=106
   for(let i=0;i<n;i++){
      const x=ox+(i%columns)*space,y=oy+Math.floor(i/columns)*space
      rect(x,y,space*.76,space*.76,i<a?blue:'#dfe6f3',space*.17)
   }
   const dx=n===100?378:519
   text(dx,137,t('模型估计','Model estimate'),15,muted)
   text(dx,191,value,38,blue,650)
   text(dx,254,t('约 ','≈ ')+a+' / '+n,n===100?29:23,navy,630)
   text(dx,279,t('正类','Positive class'),15,muted)
   text(dx,327,t('约 ','≈ ')+(n-a)+' / '+n,n===100?24:21,muted,600)
   text(dx,352,t('负类','Negative class'),15,muted)
   height=oy+rows*space+41
   text(left,height-13,t('每格代表一个等权单位，按行排列。','Equal units filled in row order.'),14,muted)
   table=[['positive_probability','denominator','rounded_positive','rounded_negative'],[prob,n,a,n-a]]
   notes=[t('自然频数图，分母为 ','Natural frequencies with denominator ')+n+t('。','.'),t('深色格对应正类。频数按最接近的整数展示。','Filled units denote the positive class. Counts are rounded to the nearest integer.'),t('以相同输入重复计算的概率为 ','The fitted probability for this profile is ')+value+t('，约每 ',' or about ')+n+t(' 个相同特征者中有 ',' profiles per ')+a+t(' 个正类。',' positives.'),t('示意频数并非观测计数。零格也可能代表非零概率。','Illustrative frequencies are not observed counts. A rounded zero can mask a non-zero probability.')]
   notes[2]=lang?'The model estimates '+value+', about '+a+' positives per '+n+' similar profiles.':notes[2]
 }else if(key==='compare'){
   const a=state.pin||spec.features.map(f=>f.fill)
   const p0=S.predict(spec,a),diff=prob-p0
   const changed=spec.features.map((f,i)=>String(a[i])!==String(v[i])?i:null).filter(i=>i!==null)
   const x=left+110,bw=477
   ;[p0,prob].forEach((p,i)=>{
      const y=134+i*70
      text(left,y+5,(i?'B   ':'A   ')+(i?t('当前','Current'):state.pin?t('已固定','Pinned'):t('参考','Reference')),15,navy,650)
      line(x,y,x+bw,y,edge,8);line(x,y,x+bw*p,y,i?accent:blue,8);dot(x+bw*p,y,9,i?accent:blue)
      text(right,y+6,pct(p,2),18,i?accent:blue,650,'end')
   })
   scale(x,233,bw)
   line(left,278,right,278)
   text(left,320,'B − A',18,muted,550)
   text(right,320,signed(diff*100)+' '+t('个百分点','pp'),28,navy,650,'end')
   height=351
   table=[['scenario','probability','difference_B_minus_A_pp'],['A',p0,''],['B',prob,diff*100]]
   const show=(i,q)=>e(spec.features[i].type==='number'?short(q,8):trans(q,lang))
   html=`<div class="cv-diff"><h3>${changed.length} ${t('个字段有变化','changed fields')}</h3>${changed.length?`<table><thead><tr><th>${t('字段','Input')}</th><th>A</th><th>B</th></tr></thead><tbody>${changed.map(i=>`<tr><th>${e(label(spec.features[i],i,opt))} <small>${e(unit(spec.features[i],i,opt))}</small></th><td>${show(i,a[i])}</td><td>${show(i,v[i])}</td></tr>`).join('')}</tbody></table>`:''}</div>`
   notes=[t('同一模型的两组输入。','Two profiles scored by one model.'),t('A 为参考或固定值，B 为当前值。差值按 B 减 A 计算。','A is pinned or set to the reference. B is current. The difference is B minus A.'),t('模型概率相差 ','The predicted difference is ')+signed(diff*100)+t(' 个百分点。',' percentage points.'),t('输入差异只能描述预测差异，不能解释为治疗效果或风险降低。','A scenario difference does not estimate treatment effect or causal risk reduction.')]
 }else if(key==='response'){
   const j=opt.probe||0,f=spec.features[j],a=response(spec,v,j)
   const lx=85,rx=691,y0=364,y1=151,sx=rx-lx,sy=y0-y1
   const x=(q,i)=>f.type==='category'?lx+sx*(i+.5)/a.length:f.hi===f.lo?lx+sx*.5:lx+sx*(q.x-f.lo)/(f.hi-f.lo)
   const y=p=>y0-sy*p,sel=a.findIndex(q=>q.active)
   const field=label(f,j,opt)+(unit(f,j,opt)?' ('+unit(f,j,opt)+')':'')
   text(left,115,fit(field,410,17),17,navy,620)
   text(right,115,fit(trans(v[j],lang),135,17)+'  →  '+value,17,accent,620,'end')
   for(let k=0;k<=4;k++){const yy=y(k/4);line(lx,yy,rx,yy);text(lx-12,yy+5,25*k+'%',13,muted,400,'end')}
   line(lx,y(threshold),rx,y(threshold),muted,1.15,'5 4')
   const xx=x(a[sel],sel)
   if(f.type==='number'){
     const tree=['forest','sum','symmetric'].includes(spec.model.type)
     parts.push(`<path d="${a.map((q,i)=>i===0?'M'+x(q,i)+' '+y(q.p):tree?'H'+x(q,i)+'V'+y(q.p):'L'+x(q,i)+' '+y(q.p)).join(' ')}" fill="none" stroke="${blue}" stroke-width="2.8"/>`)
     const ticks=f.hi===f.lo?[f.lo]:Array.from({length:5},(_,i)=>f.lo+(f.hi-f.lo)*i/4)
     ticks.forEach((k,i)=>text(x({x:k},i),389,short(k,4),14,muted,400,'middle'))
   }else{
     a.forEach((q,i)=>{
        const xx=x(q,i);line(xx,y0,xx,y(q.p),blue,Math.min(11,300/a.length))
        dot(xx,y(q.p),Math.min(6,198/a.length),q.active?accent:blue)
        if(a.length<=8||i%Math.ceil(a.length/6)===0)text(xx,389,fit(trans(q.x,lang),Math.min(105,Math.max(58,sx/a.length)),13),13,q.active?accent:muted,400,'middle')
     })
   }
   line(xx,y0,xx,y(prob),accent,1.4,'3 4');dot(xx,y(prob),7.5,accent)
   parts.push(`<circle data-probe-mark="" data-xs="${a.map(x).join(',')}" visibility="hidden" cx="${xx}" cy="${y(prob)}" r="8.5" fill="none" stroke="${accent}" stroke-width="2.4"/>`)
   text(left,430,t('虚线为预设阈值 ','Dashed line marks the preset cut-off ')+pct(threshold),14,muted)
   text(right,430,t('其余输入保持不变','Other inputs held fixed'),14,muted,400,'end')
   height=456
   table=[['predictor','value','positive_probability','current'],...a.map(q=>[f.name,q.x,q.p,+q.active])]
   const ps=a.map(q=>q.p)
   notes=[t('单变量条件响应图，当前变量为 ','Conditional response for ')+field+t('。','.'),t('仅改变该变量，在指定输入上反复调用同一模型。','Only the selected predictor is varied. The same model scores each combination.'),t('图示点的预测范围为 ','Across the evaluated values, predictions span ')+pct(Math.min(...ps),2)+' – '+pct(Math.max(...ps),2)+t('。','.'),t('连接线只辅助阅读。个别组合可能偏离训练样本，不能解释为个体干预效果。','Connecting lines guide the eye. Combinations may be unsupported by the training data. No intervention effect is implied.')]
 }else if(key==='outcomes'){
   const list=panel(spec,opt,v)
   const xx=348,bar=265
   text(left,108,t('结局与时间窗','Endpoint and horizon'),14,muted)
   text(right,108,t('模型概率','Estimate'),14,muted,550,'end')
   list.forEach((o,i)=>{
     const y=150+i*68,x=xx+bar*o.probability
     const name=o.endpoint||o.target+' = '+o.positive
     text(left,y-5,fit(name,291,16),16,navy,630)
     text(left,y+17,fit([o.horizon,o.model].filter(Boolean).join(' · '),295,13),13,muted)
     line(xx,y,xx+bar,y,edge,5)
     if(o.probability!=null){line(xx,y,x,y,i?blue:accent,5);dot(x,y,7,i?blue:accent)}
     text(right,y+7,o.probability==null?'—':pct(o.probability,2),18,i?blue:accent,640,'end')
     if(i<list.length-1)line(left,y+33,right,y+33,fog)
   })
   height=190+68*list.length
   scale(xx,height-47,bar)
   table=[['index','outcome','positive','display','horizon','model','probability','unavailable'],...list.map(o=>[o.idx,o.target,o.positive,o.endpoint,o.horizon,o.model,o.probability??'',o.out.join(' / ')])]
   html=`<div class="cv-diff"><h3>${t('模型与适用条件','Models & applicability')}</h3>${list.map(o=>`<div class="cv-bound"><b>${o.idx} · ${e(o.endpoint||o.target)}${o.horizon?' · '+e(o.horizon):''}</b><span>${e([o.target+' = '+o.positive,o.model,o.timing,o.population,o.citation].filter(Boolean).join(' · '))}</span>${o.out.length?`<strong>${t('超出该模型范围','Outside this model’s range')} · ${e(o.out.join(', '))}</strong>`:''}</div>`).join('')}</div>`
   notes=[t('共享输入的独立预测。','Separate predictions from shared inputs.'),t('每一行调用对应模型，横轴为统一概率刻度。','Each row calls its own fitted model on a common probability scale.'),list.filter(q=>q.probability!=null).length+' / '+list.length+t(' 个模型在输入范围内。',' models are within their input ranges.'),t('不同结局可能重叠。不能相加、按时间插值或视为生存曲线。时间窗由各模型定义，需核实时间零点和删失处理。','Outcomes may overlap. Do not add or interpolate estimates or read a survival curve. Check each horizon, time origin and censoring assumptions.')]
 }else{
   const side=prob>=threshold?t('达到或超过预设阈值','At or above preset cut-off'):t('低于预设阈值','Below preset cut-off')
   text(left,120,t('正类概率','Positive probability'),16,muted)
   text(left,186,value,58,blue,660)
   text(right,137,side,18,navy,570,'end')
   text(right,175,t('阈值差 ','Gap ')+signed(100*(prob-threshold))+' '+t('个百分点','pp'),18,muted,500,'end')
   const dy=237
   rect(left,dy-7,fieldW,14,fog,4);rect(left,dy-7,prob*fieldW,14,blue,4)
   const x=left+prob*fieldW,cut=left+threshold*fieldW
   line(cut,dy-18,cut,dy+18,accent,3)
   dot(x,dy,9,blue);scale(left,265,fieldW)
   text(left,322,t('预设阈值 ','Preset cut-off ')+pct(threshold,2),15,accent,600)
   text(right,322,t('仅作研究估计','For research only'),14,muted,500,'end')
   height=348
   table=[['target','positive_class','probability','threshold','difference_pp'],[spec.target,spec.positive,prob,threshold,100*(prob-threshold)]]
   notes=[t('本次试算的正类概率。','Positive-class probability for these inputs.'),t('蓝色条为预测值，竖线为模型内的预设阈值。','The filled bar shows the estimate and the line marks the preset cut-off.'),value+' · '+side+t('。','.'),t('阈值用于复核分类逻辑，不能据此作诊疗决策。缺少时间窗时，不能将概率理解为未来发病率。','The cut-off is a classification setting, not a clinical action. Without a time horizon this is not future incidence.')]
 }
 const titleText=category+' · '+title
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${e(titleText)}" class="rl-figure" width="183mm" height="${(183*height/W).toFixed(4)}mm" viewBox="0 0 ${W} ${height}" font-family="Arial, Microsoft YaHei, PingFang SC, sans-serif"><title>${e(titleText)}</title><rect width="${W}" height="${height}" fill="white"/>${parts.join('')}</svg>`
 return {svg,table,notes,html}
}
function evidence(spec,opt){
 const en=opt.en,t=(a,b)=>en?b:a
 const s=spec.stats||{},bins=Array.isArray(s.groups)?s.groups:[],blue=cleanHex(opt.axis,'#254a78')
 if(!bins.length||!bins.every(q=>Array.isArray(q)&&q.length===3&&Number.isFinite(q[0])&&q[0]>=0&&q[0]<=1&&Number.isInteger(q[1])&&q[1]>=0&&q[1]<=q[2]&&Number.isInteger(q[2])&&q[2]>0)||bins.reduce((s,q)=>s+q[2],0)!==s.test)return ''
 const marked=bins.reduce((a,q)=>a+q[1],0)
 const text=(x,y,m,anchor='middle',size=13,color='#4f6071')=>`<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${color}">${e(m)}</text>`
 const X=a=>48+a*207,Y=a=>232-a*207
 const ticks=[0,.25,.5,.75,1]
 const chart=`<svg viewBox="0 0 288 281" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Microsoft YaHei UI, sans-serif" aria-label="${t('留出样本的分组校准','Grouped calibration on held-out records')}" role="img"><rect width="288" height="281" fill="#fff"/><path d="M48 25V232H255" fill="none" stroke="#293d4d"/><path d="M48 232L255 25" stroke="#7a8d9a" stroke-width="1.25" stroke-dasharray="5 5"/>${ticks.map(v=>text(X(v),250,Math.round(100*v)+'%')+text(41,Y(v)+4,Math.round(100*v)+'%','end')+`<path d="M${X(v)} 232v4M48 ${Y(v)}h-4" stroke="#344d61"/>`).join('')}${bins.map(([p,a,n])=>`<circle cx="${X(p)}" cy="${Y(a/n)}" r="${Math.min(8,3.7+10*n/s.test)}" fill="${blue}" stroke="white" stroke-width="1.2"><title>${e(t('平均预测 ','Mean estimate ')+pct(p,2)+' · '+t('观察 ','Observed ')+a+'/'+n)}</title></circle>`).join('')}${text(48,14,t('观察比例','Observed fraction'),'start',13,'#21394e')}${text(152,273,t('组内平均预测概率','Mean prediction'), 'middle',13,'#21394e')}</svg>`
 const cm=s.cm,valid=Array.isArray(cm)&&cm.length===4&&cm.every(x=>Number.isInteger(x)&&x>=0)&&cm[0]+cm[2]===marked&&cm[1]+cm[3]===s.test-marked
 const detail=valid?`<div class="cv-confusion"><b>${t('预设阈值','Preset cut-off')} ${pct(spec.threshold,2)}</b><table><thead><tr><th>${t('观察','Observed')}</th><th>${t('预测阳性','Predicted +')}</th><th>${t('预测阴性','Predicted −')}</th></tr></thead><tbody><tr><th>${t('阳性','Positive')}</th><td>TP　${cm[0]}</td><td>FN　${cm[2]}</td></tr><tr><th>${t('阴性','Negative')}</th><td>FP　${cm[1]}</td><td>TN　${cm[3]}</td></tr></tbody></table></div>`:''
 return `<details class="cv-evidence" ${opt.layout==='compact'?'open':''}><summary>${t('模型验证','Validation')}　${t('分组校准与留出样本','Calibration and test set')} · n = ${s.test}</summary><div class="cv-validation"><div>${chart}</div><div><b>${e(en?spec.methodEN:spec.method)} · ${t('观察阳性','Observed positives')} ${marked} / ${s.test}</b><p>${t('每个点代表一个按预测值排序的分组。横轴为组内平均预测，纵轴为实际阳性比例。虚线代表完全校准。','Each point represents a score-ordered group. Observed proportions are plotted against mean predictions. The dashed line denotes perfect calibration.')}</p>${detail}<p>${t('组内样本有限，点位偏离不能直接推断模型在新人群中的表现。','Small groups limit precision. These estimates do not establish transportability.')}</p></div></div>
 <details><summary>${t('分组数据','Grouped data')}</summary><table><thead><tr><th>${t('组别','Group')}</th><th>${t('平均概率','Mean')}</th><th>${t('阳性 / 总数','Positive / total')}</th><th>${t('观察比例','Observed')}</th></tr></thead><tbody>${bins.map(([p,a,n],i)=>`<tr><td>${i+1}</td><td>${pct(p,2)}</td><td>${a} / ${n}</td><td>${pct(a/n,2)}</td></tr>`).join('')}</tbody></table></details></details>`
}
function studyExample(data,en){
 const t=(a,b)=>en?b:a
 const rows=data.map(({spec,days})=>({spec,horizon:days+t(' 天',' days'),endpoint:trans(spec.target,en),population:t('模拟手术人群，四个虚拟中心','Simulated surgical population, four virtual sites'),timing:t('模拟术前时点','Simulated preoperative baseline'),citation:t('ResearchLab 合成数据 · 种子 40139','ResearchLab simulation · seed 40139')}))
 const {spec,...meta}=rows[0]
 return {spec,options:{...meta,layout:'outcomes',panels:rows.slice(1),en,title:t('围术期多结局试算（模拟）','Perioperative outcomes (simulated)'),description:t('独立拟合三个方程，训练和留出样本均为模拟数据。仅演示界面及计算。','Three separately fitted equations. Development and holdout data are simulated. For demonstration only.')}}
}
function attach(root,spec,opt,values,refresh){
 const en=opt.en,t=(a,b)=>en?b:a
 const $=s=>root.querySelector(s),all=s=>Array.from(root.querySelectorAll(s))
 let state={pin:null,step:0,approved:false}
 const sections=groups(),pages=sections.length
 const original=!!S.ruler(spec),labels=names(en,original),tips0=tips(en,original)
 opt.layout=cleanKey(opt.layout)
 opt.probe=Number.isInteger(opt.probe)&&spec.features[opt.probe]?opt.probe:0
 opt.denominator=opt.denominator===1000?1000:100
 const details=metadata(opt)
 const deck=document.createElement('section')
 deck.className='cv-top'
 deck.innerHTML=`<div class="cv-nav"><b>${t('计算器模板','Calculator layout')}</b><div data-picker></div></div>
 <p data-description></p>${Object.values(details).some(Boolean)?`<details class="cv-meta" ${details.population||details.timing?'open':''}><summary>${t('适用范围与定义','Scope & definitions')}</summary><dl>${Object.entries(details).map(([k,x],i)=>x?`<div><dt>${t(['研究人群','结局定义','时间窗','出处','预测时点','说明'][i],['Population','Endpoint','Horizon','Source','Time origin','Notes'][i])}</dt><dd>${e(x)}</dd></div>`:'').join('')}</dl></details>`:''}`
 root.insertBefore(deck,$('.sc-grid'))
 const list=document.createElement('div');list.className='cv-local';$('.sc-chart').before(list)
 const body=document.createElement('div');body.className='cv-body';$('.sc-chart').after(body)
 const guide=document.createElement('div');guide.className='cv-stepper';$('.sc-controls').before(guide)
 const sheet=document.createElement('div');sheet.className='cv-sheet';$('.sc-controls').after(sheet)
 const report=document.createElement('div');report.className='cv-paper';$('.sc-grid').after(report)
 const btn=(code,text,extra='')=>`<button type="button" data-cv="${code}" ${extra}>${e(text)}</button>`
 const exportTable=document.createElement('button')
 exportTable.type='button';exportTable.textContent='CSV';exportTable.setAttribute('aria-label',t('导出图源数据 CSV','Save plotted values CSV'));$('.sc-toolrow').append(exportTable)
 const view=()=>opt.layout
 const valid=()=>values.every((v,i)=>within(spec.features[i],v))
 let latest=null,oldView=''
 function nav(){
   $('[data-picker]').innerHTML=ids.map((s,i)=>`<button type="button" data-layout="${s}" aria-pressed="${s===view()}" title="${e(tips0[i])}">${mark(i,16)}<span>${labels[i]}</span></button>`).join('')
   $('[data-description]').textContent=tips0[ids.indexOf(view())]
   const key=view()
   const plain=key==='classic'
   root.dataset.calculatorLayout=key
   for(const a of all('.sc-options>label'))a.hidden=!plain&&(a.querySelector('[data-order]')||a.querySelector('[data-mark]'))?true:false
   $('.sc-guidance').hidden=!plain
   $('.sc-paper h2').textContent=labels[ids.indexOf(key)]
   $('.sc-dialog h2').textContent=labels[ids.indexOf(key)]
   list.innerHTML=key==='frequency'?`<label>${t('分母','Denominator')} <select data-den><option value="100">100</option><option value="1000">1,000</option></select></label>`:
    key==='compare'?btn('pin',t('固定当前为 A','Pin current as A'))+btn('unpin',t('恢复参考 A','Use reference A'))+btn('swap',t('交换 A 与 B','Swap A and B'))+`<span data-pin-note></span>`:
    key==='response'?`<label>${t('选择变量','Predictor')}<select data-probe>${spec.features.map((f,j)=>`<option value="${j}">${e(label(f,j,opt))}</option>`).join('')}</select></label>`:
    key==='outcomes'&&!(opt.panels||[]).length?`<p>${t('当前仅绑定一个模型。请在工作台“绑定结局模型”中添加其他模型。','Only one model is attached. Use Add outcome models in the studio to attach other models.')}</p>`:''
   list.hidden=!list.innerHTML
   if($('[data-den]'))$('[data-den]').value=String(opt.denominator)
   if($('[data-probe]'))$('[data-probe]').value=String(opt.probe)
   for(const a of all('[data-layout]'))a.onclick=()=>{opt.layout=a.dataset.layout;state.step=0;state.approved=false;nav();refresh();root.dispatchEvent(new Event('calculator-layout'))}
   if($('[data-den]'))$('[data-den]').onchange=ev=>{opt.denominator=+ev.target.value;refresh()}
   if($('[data-probe]'))$('[data-probe]').onchange=ev=>{opt.probe=+ev.target.value;refresh()}
   if($('[data-cv=pin]'))$('[data-cv=pin]').onclick=()=>{if(valid())state.pin=values.slice();refresh()}
   if($('[data-cv=swap]'))$('[data-cv=swap]').onclick=()=>{
       if(!valid())return
       const previous=state.pin||spec.features.map(a=>a.fill);state.pin=values.slice()
       spec.features.forEach((f,j)=>{values[j]=previous[j];$('#sc-var-'+j).value=f.type==='number'?values[j]:String(f.levels.indexOf(values[j]))})
       refresh()
   }
   if($('[data-cv=unpin]'))$('[data-cv=unpin]').onclick=()=>{state.pin=null;refresh()}
 }
 function groups(){
   const clinical=spec.source==='heart',cytology=spec.source==='breast',speech=spec.source==='voice'
   const parts=new Map()
   for(const [j,f] of spec.features.entries()){
     const z=f.name
     const label=clinical?(/年龄|性别|胸痛/.test(z)?t('基本情况与症状','Profile and symptoms'):/血压|血清|血糖|心电图/.test(z)?t('静息检查与化验','Resting tests and labs'):t('运动试验','Exercise test')):
     cytology?(/^mean /i.test(z)?t('特征均值','Mean values'):/^worst /i.test(z)?t('高值特征','Worst values'):t('测量误差','Standard errors')):
     speech?(/fo|fhi|flo|jitter|rap|ppq|ddp/i.test(z)?t('基频与抖动','Frequency and jitter'):/shimmer|apq|dda/i.test(z)?t('振幅与扰动','Amplitude measures'):t('非线性指标','Nonlinear indices')):
     /年龄|性别|体重|体质|身高|bmi|age\b|sex\b|weight|height/i.test(z)?t('基本特征','Profile'):
     /病史|合并症|诊断|是否|吸烟|饮酒|diabetes|history|hypertension|smok/i.test(z)?t('病史与危险因素','History and exposures'):
     /血压|心率|血糖|血清|血红|酐|bili|creati|pressure|glucose|cholest/i.test(z)?t('检查与检验','Examinations and tests'):
     f.type==='category'?t('分类资料','Categorical fields'):t('测量指标','Measurements')
     if(!parts.has(label))parts.set(label,[])
     parts.get(label).push(j)
   }
   return Array.from(parts,([title,arr])=>{
     const size=arr.length<=6?6:5
     return Array.from({length:Math.ceil(arr.length/size)},(_,i)=>({title:title+(arr.length>size?' '+(i+1):''),fields:arr.slice(i*size,i*size+size)}))
   }).flat()
 }
 function steps(){
   const key=view(),wizard=key==='wizard'
   const fields=all('.sc-field')
   guide.hidden=!wizard;sheet.hidden=!wizard;root.dataset.review=wizard?(state.approved?'done':state.step===pages?'review':'entry'):'off'
   fields.forEach((el,i)=>el.hidden=wizard&&(!sections[state.step]?.fields.includes(i)||state.approved))
   if(!wizard)return
   const ok=i=>within(spec.features[i],values[i])
   const missing=values.map((_,i)=>ok(i)?-1:i).filter(i=>i!==-1)
   const current=sections[state.step],ready=state.approved,review=!current
   const total=values.length
   const position=t('进度','Completed')+'   '+(total-missing.length)+' / '+total
   const changed=values.filter((v,i)=>ok(i)&&String(v)!==String(spec.features[i].fill)).length
   guide.innerHTML=`<div class="cv-progress"><b>${ready?t('已核对','Reviewed'):position}</b><progress value="${total-missing.length}" max="${total}"></progress></div><div class="cv-index">${[...sections,{title:t('核对与计算','Review and run'),fields:values.map((_,j)=>j)}].map((g,i)=>`<button type="button" data-jump="${i}" aria-current="${state.step===i?'step':'false'}"><b>${String(i+1).padStart(2,'0')}</b>${e(g.title)}<small>${i===pages?'':g.fields.filter(ok).length+' / '+g.fields.length}</small></button>`).join('')}</div>`
   const show=(j)=>{const f=spec.features[j];return !ok(j)?t('待核对','Review'):[f.type==='number'?String(values[j]):trans(values[j],en),unit(f,j,opt)].filter(Boolean).join(' ')}
   const status=missing.length?missing.length+' '+t('项缺失或超出模型范围','missing or out of range'):changed===0?t('全部为参考值。请确认此组合仅用于演示。','All values are defaults. Confirm the illustrative profile.'):changed+' '+t('项与参考值不同','values differ from the reference')
   sheet.innerHTML=`<div class="cv-confirm" ${!review||ready?'hidden':''}><h3>${t('逐项核对输入','Review every entry')}</h3><p>${e(status)}</p><table><thead><tr><th>${t('变量','Predictor')}</th><th>${t('输入值','Value')}</th><th>${t('步骤','Step')}</th></tr></thead><tbody>${sections.map((g,i)=>g.fields.map(j=>`<tr><th>${e(label(spec.features[j],j,opt))}</th><td>${e(show(j))}</td><td><button type="button" data-jump="${i}">${t('修改','Edit')} ${i+1}</button></td></tr>`).join('')).join('')}</tbody></table></div><div class="cv-run">${state.step>0?btn('back',t('上一步','Back')):''}${ready?btn('again',t('重新核对','Review again')):review?missing.length?btn('missing',t('定位未完成项','Find missing')):btn('approve',t('确认输入并计算','Confirm and calculate')):btn('next',state.step+1<pages?t('下一步','Next step'):t('汇总核对','Review inputs'))}</div>`
   const go=(to,focus=-1)=>{
     state.approved=false;state.step=to;refresh()
     const key=focus>=0?fields[focus]:sections[to]?fields[sections[to].fields[0]]:sheet.querySelector('button')
     const dest=key?.querySelector('input,select')||key
     dest?.focus({preventScroll:true})
     getFocus(to)
   }
   const getFocus=to=>{(to===pages?sheet:guide).scrollIntoView?.({block:'nearest',behavior:'smooth'})}
   all('[data-jump]').forEach(b=>b.onclick=()=>go(+b.dataset.jump))
   sheet.querySelectorAll('[data-cv]').forEach(b=>b.onclick=()=>{
     const a=b.dataset.cv
     if(a==='missing'){go(sections.findIndex(g=>g.fields.includes(missing[0])),missing[0]);return}
     if(a==='approve'){if(valid()){state.approved=true;refresh();$('.sc-paper').scrollIntoView?.({block:'nearest',behavior:'smooth'})}return}
     go(a==='again'?pages:a==='next'?state.step+1:Math.max(0,state.step-1))
   })
   const index=guide.querySelector('[aria-current=step]')
   if(index&&index.offsetLeft>guide.clientWidth)index.parentElement.scrollLeft=index.offsetLeft-10
 }
 function reviewDisplay(){
   const parts=sections.map((g,j)=>`<div><div><b>${String(j+1).padStart(2,'0')}　${e(g.title)}</b><button type="button" data-focus-step="${j}">${t('填写','Go to step')} ↗</button></div>${g.fields.map(i=>{
      const f=spec.features[i],good=within(f,values[i]),name=label(f,i,opt),u=unit(f,i,opt)
      const val=good?(f.type==='number'?String(values[i]):trans(values[i],en)):t('待核对','Pending')
      return `<dl><dt>${e(name)}</dt><dd${good?'':' class="cv-empty"'}>${e([val,good?u:''].filter(Boolean).join(' '))}</dd></dl>`
   }).join('')}</div>`).join('')
   body.innerHTML=`<section class="cv-pre"><h3>${t('当前输入一览','Profile in progress')}</h3><p>${t('完成核对后显示估计值。参考组合仅用于演示。','Confirm entries to calculate. Reference values are illustrative.')}</p>${parts}</section>`
   all('[data-focus-step]').forEach(b=>b.onclick=()=>{state.step=+b.dataset.focusStep;refresh()})
 }
 function supplementary(v,answer){
   const key=view(),q=spec.features
   const n=x=>Number.isFinite(x)?x.toFixed(3):'—'
   const p0=S.predict(spec,q.map(f=>f.fill))
   const metric=(k,x,sub='')=>`<div><dt>${e(k)}</dt><dd>${e(x)}${sub?'<small>'+e(sub)+'</small>':''}</dd></div>`
   if(key==='compact'||key==='wizard'){
     const k=spec.stats||{},details=`<dl class="cv-brief">
      ${metric(t('参考组合','Model defaults'),pct(p0,2),t('非总体发生率','Not prevalence'))}
      ${metric(t('相对参考的变化','Change from reference'),signed(100*(answer-p0))+' pp',t('本次减去参考组合','Current minus reference'))}
      ${metric(t('同类输入每千人','Per 1,000 profiles'),'≈ '+Math.round(answer*1000),t('模型推算的正类数','Expected positives'))}
      </dl>`
     body.insertAdjacentHTML('afterbegin',details)
   }
   if(key==='compare'){
     const swap=$('[data-cv=swap]')
     if(swap)swap.disabled=!valid()
     const old=state.pin||q.map(f=>f.fill)
     const changed=q.map((f,i)=>String(v[i])!==String(old[i])?i:-1).filter(i=>i>=0)
     const head=body.querySelector('.cv-diff')
     if(head){
       const toggle=document.createElement('details')
       toggle.className='cv-edit-a'
       toggle.innerHTML=`<summary>${t('单独调整组合 A','Edit profile A independently')}</summary><div class="cv-alt">${q.map((f,i)=>{
         const name=e([label(f,i,opt),unit(f,i,opt)].filter(Boolean).join(' · '))
         return `<label><span>${name}</span>${f.type==='number'?`<input type="number" value="${e(old[i])}" min="${f.lo}" max="${f.hi}" step="any" data-alt="${i}">`:`<select data-alt="${i}">${f.levels.map((z,j)=>`<option value="${j}" ${z===old[i]?'selected':''}>${e(trans(z,en))}</option>`).join('')}</select>`}</label>`
       }).join('')}</div>${btn('applya',t('更新 A','Update A'))}<p role="status"></p>`
       toggle.querySelector('button').onclick=()=>{
          const data=all('[data-alt]').map((node,i)=>q[i].type==='category'?q[i].levels[+node.value]:node.value===''?'':+node.value)
          const bad=data.findIndex((z,i)=>!within(q[i],z))
          if(bad!==-1){toggle.querySelector('p').textContent=t('请核对 ','Check ')+label(q[bad],bad,opt);return}
          state.pin=data;refresh()
       }
       head.before(toggle)
       if(!changed.length)head.insertAdjacentHTML('beforeend',`<p>${t('两组相同。使用示例 B 或修改表单以比较估计值。','Identical profiles. Try Example B or change an input.')}</p>`)
     }
   }
   if(key==='frequency'){
     const den=opt.denominator,round=Math.round(answer*den)
     body.insertAdjacentHTML('afterbegin',`<dl class="cv-brief">${metric(t('正类','Positive'),round+' / '+den,trans(spec.positive,en))}${metric(t('负类','Negative'),(den-round)+' / '+den,trans(spec.negative,en))}${metric(t('近似误差','Rounding error'),signed(100*(round/den-answer))+' pp',t('频数比例减预测值','Shown minus estimate'))}</dl>`)
   }
   if(key==='outcomes'){
     const models=[spec,...(opt.panels||[]).map(k=>k.spec)]
     const panelList=panel(spec,opt,v)
     const details=`<section class="cv-evaluations"><h3>${t('模型验证记录','Model validation records')}</h3><div class="sc-scroll"><table><thead><tr><th>${t('结局与模型','Endpoint and model')}</th><th>${t('时间窗','Horizon')}</th><th>${t('留出样本','Test n')}</th><th>AUROC</th><th>Brier</th></tr></thead><tbody>${panelList.map((o,j)=>{
       const m=models[j],a=m.stats||{}
       return `<tr><th>${e(o.endpoint||o.target)}<small>${e([o.model,m.revision].filter(Boolean).join(' · '))}</small></th><td>${e(o.horizon||t('未注明','Unspecified'))}</td><td>${e(a.test||'—')}</td><td>${n(a.auc)}</td><td>${n(a.brier)}</td></tr>`
     }).join('')}</tbody></table></div><p>${t('每行独立计分，同一结局的不同模型为算法比较，不能解释成随访趋势。','Fits are scored independently. Multiple models of one endpoint are comparisons, not a time trend.')}</p></section>`
     body.insertAdjacentHTML('afterbegin',details)
   }
   if(key==='response'){
     const i=opt.probe,f=q[i],a=response(spec,v,i)
     const min=a.reduce((m,v)=>v.p<m.p?v:m),max=a.reduce((m,v)=>v.p>m.p?v:m)
     const display=r=>trans(String(r.x),en)+(unit(f,i,opt)?' '+unit(f,i,opt):'')
     body.insertAdjacentHTML('afterbegin',`<div class="cv-response"><label>${e(label(f,i,opt))}<output></output></label><input aria-label="${t('在曲线上试算','Explore curve')}" type="range" min="0" max="${a.length-1}" step="1" value="${a.findIndex(z=>z.active)}"><div><span>${e(display(a[0]))}</span><span>${e(display(a.at(-1)))}</span></div>${btn('applyx',t('将试算值写入表单','Apply to profile'))}</div><dl class="cv-brief">${metric(t('网格最低值','Minimum on grid'),pct(min.p,2),display(min))}${metric(t('网格最高值','Maximum on grid'),pct(max.p,2),display(max))}${metric(t('变化幅度','Range'),(100*(max.p-min.p)).toFixed(2)+' pp',a.length+t(' 个取值',' settings'))}</dl>`)
     const slider=$('.cv-response input')
     const showTry=()=>{
       const r=a[+slider.value]
       $('.cv-response output').textContent=display(r)+'   →   '+pct(r.p,2)
       const dot=$('[data-probe-mark]')
       if(dot){
          dot.setAttribute('cx',dot.getAttribute('data-xs').split(',')[+slider.value]);dot.setAttribute('cy',364-213*r.p)
          dot.setAttribute('visibility',r.active?'hidden':'visible')
       }
     }
     slider.oninput=showTry;showTry()
     $('[data-cv=applyx]').onclick=()=>{const r=a[+slider.value];values[i]=r.x;$('#sc-var-'+i).value=f.type==='category'?f.levels.indexOf(r.x):r.x;refresh()}
   }
 }
 function info(v){
   const caption=t(['图注','图表解读','图表结论','结论边界'],['Caption','How to read','Finding','Limits'])
   return `<dl class="cv-reading">${v.map((n,i)=>`<div><dt>${caption[i]}</dt><dd>${e(n)}</dd></div>`).join('')}</dl>`
 }
 function render(input,result,complete,outside){
   const key=view(),classic=key==='classic'
   if(key!==oldView){oldView=key;nav()}
   steps()
   if($('[data-cv=pin]')){
      $('[data-cv=pin]').disabled=!valid()
      $('[data-pin-note]').textContent=state.pin?t('A 已固定，仅本次使用。','A is pinned for this session.'):t('A 当前为参考组合。','A is the reference profile.')
   }
   exportTable.hidden=classic
   const ok=complete&&!outside.length
   body.hidden=classic;report.hidden=!ok||classic
   body.replaceChildren();report.replaceChildren()
   latest=null;exportTable.disabled=true
   if(classic)return null
   if(key==='shap')return {svg:'',prompt:''}
   if(key==='wizard'&&!state.approved){reviewDisplay();return {svg:'',prompt:''}}
   const prev=$('.sc-chart').nextElementSibling
   if(prev?.matches('.rl-read'))prev.remove()
   if(!ok){
      const missing=values.filter((x,i)=>!within(spec.features[i],x)).length
      return {svg:'',prompt:outside.length?t('请先修正超出开发范围的输入。','Correct the inputs outside the fitted ranges first.'):t('还有 '+missing+' 个字段。填写后显示结果，或使用参考值查看示例。',missing+' fields remain. Complete the form or use a reference profile.')}
   }
   const fig=draw(spec,opt,state,input,result.prob)
   body.innerHTML=fig.html+info(fig.notes)
   supplementary(input,result.prob)
   latest=fig;exportTable.disabled=false
   report.innerHTML=`<h3>${e(opt.title||t('研究试算','Study estimate'))} · ${e(labels[ids.indexOf(key)])}</h3><p>${e([en?spec.methodEN:spec.method,opt.timing,opt.horizon,opt.citation].filter(Boolean).join(' · '))}</p><p>${t('本页估计仅作科研演示，不构成临床建议。','For research only. No clinical recommendations.')}</p>`
   return fig
 }
 exportTable.onclick=()=>{
   refresh()
   if(!latest)return
   const encode=q=>{
     const x=String(q??'')
     return '"'+(typeof q==='string'&&/^[\s]*[=+\-@＝＋－＠]/.test(x)?"'":'')+x.replace(/"/g,'""')+'"'
   }
   const text='\ufeff'+latest.table.map(r=>r.map(encode).join(',')).join('\r\n')
   global.ResearchCalculator.download(new Blob([text],{type:'text/csv;charset=utf-8'}),'research-'+view()+'.csv')
 }
 if(spec.stats?.groups?.length){
    const validate=document.createElement('div');validate.innerHTML=evidence(spec,opt)
    if(validate.firstChild){const record=validate.firstChild;$('.sc-paper').append(record)}
 }
 return {render,edited(){state.approved=false},get disclose(){return view()!=='wizard'||state.approved},clear(){state.pin=null;state.step=0;state.approved=false},get pin(){return state.pin?.slice()}}
}
global.ResearchLayouts={ids,names,tips,mark,metadata,cleanKey,matching,checkPanel,panel,response,draw,attach,evidence,studyExample}
})(typeof window==='undefined'?globalThis:window)


