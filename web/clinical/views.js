/* Display templates share the same validated scorer and feature definitions.
   No patient inputs or scenario pins belong in exportable options. */
(function(global){
'use strict'
const F=global.ResearchFigure,S=global.ResearchScore
const {esc:e,pct,short,trans,label,unit,cleanHex}=F
const ids=['classic','compact','frequency','compare','response','outcomes','wizard']
const cleanKey=x=>ids.includes(x)?x:'classic'
const names=(en,additive)=>en?
 [additive?'Nomogram':'Sensitivity','Risk summary','Natural frequencies','Two scenarios','Response curve','Outcome panel','Step by step']:
 [additive?'列线图':'敏感性图','概率简报','自然频数','情景对比','响应曲线','多结局看板','分步问答']
const tips=(en,additive)=>en?[
 additive?'Read the model on a points scale.':'Inspect conditional ranges with other inputs fixed.',
 'Compare the positive class estimate to the model threshold.','Show a rounded count per 100 or 1,000 with the exact estimate.',
 'Pin profile A, then edit the inputs for profile B.','Explore one input while all other values stay fixed.',
 'Apply separately fitted models to a shared input form.','Enter a small group of fields at a time.'
]:[additive?'按分值读取可加模型。':'查看其余输入固定时，各变量对应的概率范围。','在同一刻度上查看正类概率和模型预设阈值。','将同一估计换算为每百人或每千人的近似频数。','固定 A 后编辑 B，在同一量尺上比较两次预测。','固定其余输入，查看一个变量在模型范围内的预测变化。','一张表单调用多个独立拟合的模型，分别显示各结局或各时点的估计。','每次只填写一组变量，分步核对完整性。']
const icons=[
 'M3 5h24M8 3v4m6-4v4m8-4v4M3 12h19M6 10v4m8-4v4m5-4v4M3 19h24M9 17v4m14-4v4',
 'M3 4h9m-9 5h15M3 18h24M17 15v6M3 15v6M27 15v6M21 4h6',
 'M4 4h2m6 0h2m6 0h2M4 11h2m6 0h2m6 0h2M4 18h2m6 0h2m6 0h2M28 4h.1m0 7h.1m0 7h.1',
 'M3 6h24M3 17h24M22 3v6M11 14v6M22 12H11',
 'M3 3v18h25M6 17c11-1 8-12 21-12M19 7v14',
 'M4 5h7m-7 7h7m-7 7h7M14 5h12m-12 7h12m-12 7h12M22 3v4m-5 3v4m8 3v4',
 'M3 5l2 2 4-4M3 13l2 2 4-4M14 5h12m-12 8h12m-12 7h7']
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
 return rows.map(q=>{
   S.validate(q.spec)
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
function attach(root,spec,opt,values,refresh){
 const en=opt.en,t=(a,b)=>en?b:a
 const $=s=>root.querySelector(s),all=s=>Array.from(root.querySelectorAll(s))
 let state={pin:null,step:0}
 const pageSize=4,pages=Math.ceil(values.length/pageSize)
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
    key==='compare'?btn('pin',t('固定当前为 A','Pin current as A'))+btn('unpin',t('恢复参考 A','Use reference A'))+`<span data-pin-note></span>`:
    key==='response'?`<label>${t('选择变量','Predictor')}<select data-probe>${spec.features.map((f,j)=>`<option value="${j}">${e(label(f,j,opt))}</option>`).join('')}</select></label>`:
    key==='outcomes'&&!(opt.panels||[]).length?`<p>${t('当前仅绑定一个模型。请在工作台“绑定结局模型”中添加其他模型。','Only one model is attached. Use Add outcome models in the studio to attach other models.')}</p>`:''
   list.hidden=!list.innerHTML
   if($('[data-den]'))$('[data-den]').value=String(opt.denominator)
   if($('[data-probe]'))$('[data-probe]').value=String(opt.probe)
   for(const a of all('[data-layout]'))a.onclick=()=>{opt.layout=a.dataset.layout;state.step=0;nav();refresh();root.dispatchEvent(new Event('calculator-layout'))}
   if($('[data-den]'))$('[data-den]').onchange=ev=>{opt.denominator=+ev.target.value;refresh()}
   if($('[data-probe]'))$('[data-probe]').onchange=ev=>{opt.probe=+ev.target.value;refresh()}
   if($('[data-cv=pin]'))$('[data-cv=pin]').onclick=()=>{if(valid())state.pin=values.slice();refresh()}
   if($('[data-cv=unpin]'))$('[data-cv=unpin]').onclick=()=>{state.pin=null;refresh()}
 }
 function steps(){
   const key=view(),wizard=key==='wizard'
   guide.hidden=!wizard
   const fields=all('.sc-field')
   const missing=values.map((x,i)=>within(spec.features[i],x)?-1:i).filter(i=>i!==-1)
   fields.forEach((el,i)=>el.hidden=wizard&&Math.floor(i/pageSize)!==state.step)
   if(!wizard)return
   const at=state.step,next=missing.find(i=>Math.floor(i/pageSize)!==at)
   guide.innerHTML=`<p>${t('第 ','Step ')}${at+1} / ${pages}　·　${t('已填写 ','Complete ')}${values.length-missing.length} / ${values.length}</p>
     <progress value="${values.length-missing.length}" max="${values.length}"></progress><div>${btn('back',t('上一步','Back'),at?'':'disabled')}${btn('next',t('下一步','Next'),at+1<pages?'':'disabled')}${next!=null?btn('missing',t('下个待核对项','Next unresolved')):''}</div>`
   guide.querySelectorAll('[data-cv]').forEach(b=>b.onclick=()=>{
     const a=b.dataset.cv
     state.step=a==='missing'?Math.floor(next/pageSize):a==='next'?Math.min(pages-1,at+1):Math.max(0,at-1)
     steps();fields[a==='missing'?next:state.step*pageSize].querySelector('input,select').focus()
   })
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
   const prev=$('.sc-chart').nextElementSibling
   if(prev?.matches('.rl-read'))prev.remove()
   if(!ok){
      const missing=values.filter((x,i)=>!within(spec.features[i],x)).length
      return {svg:'',prompt:outside.length?t('请先修正超出开发范围的输入。','Correct the inputs outside the fitted ranges first.'):t('还有 '+missing+' 个字段。填写后显示结果，或使用参考值查看示例。',missing+' fields remain. Complete the form or use a reference profile.')}
   }
   const fig=draw(spec,opt,state,input,result.prob)
   body.innerHTML=fig.html+info(fig.notes)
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
 return {render,clear(){state.pin=null;state.step=0},get pin(){return state.pin?.slice()}}
}
global.ResearchLayouts={ids,names,tips,mark,metadata,cleanKey,matching,checkPanel,panel,response,draw,attach}
})(typeof window==='undefined'?globalThis:window)


