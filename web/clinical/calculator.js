(function(global){
'use strict'
const S=global.ResearchScore,F=global.ResearchFigure
const {esc:e,pct,short,unit,label,trans}=F
const reference=spec=>spec.features.map(f=>f.fill)
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 let v=i;for(let k=0;k<8;k++)v=(v&1)?0xedb88320^(v>>>1):v>>>1;return v>>>0
})
function crc32(bytes){
 let v=0xffffffff
 for(const a of bytes)v=crcTable[(v^a)&255]^(v>>>8)
 return (v^0xffffffff)>>>0
}
function download(blob,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=name;a.rel='noopener'
 document.body.appendChild(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function density(bytes,dpi){
 const out=[bytes.slice(0,8)],size=Math.round(dpi/.0254)
 for(let i=8;i<bytes.length;){
   const v=new DataView(bytes.buffer,bytes.byteOffset+i),k=v.getUint32(0)+12
   if(k<12||i+k>bytes.length)throw Error('PNG')
   const type=String.fromCharCode(...bytes.slice(i+4,i+8))
   if(type!=='pHYs')out.push(bytes.slice(i,i+k))
   if(type==='IHDR'){
     const buf=new Uint8Array(21),d=new DataView(buf.buffer)
     d.setUint32(0,9);buf.set([112,72,89,115],4);d.setUint32(8,size);d.setUint32(12,size);buf[16]=1
     d.setUint32(17,crc32(buf.slice(4,17)));out.push(buf)
   }
   i+=k
 }
 return new Blob(out,{type:'image/png'})
}
async function bitmap(svg){
 const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}))
 try{
  const img=new Image();img.src=url;await img.decode()
  const c=document.createElement('canvas');c.width=Math.round(183/25.4*600)
  c.height=Math.round(c.width*img.naturalHeight/img.naturalWidth)
  if(c.height>16000||c.width*c.height>43000000)throw Error('large')
  const ctx=c.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height)
  const png=await new Promise(done=>c.toBlob(done,'image/png'))
  if(!png)throw Error('png')
  return density(new Uint8Array(await png.arrayBuffer()),600)
 }finally{URL.revokeObjectURL(url)}
}
const profile={
 heart:['UCI Cleveland','10.24432/C52P4X','Janosi, Steinbrunn, Pfisterer & Detrano, 1989','使用同期疾病标签，仅作方法演示，不能推断未来风险。','Contemporaneous labels only. This example does not estimate future risk.'],
 breast:['UCI Wisconsin Diagnostic','10.24432/C5DW2B','Wolberg, Mangasarian, Street & Street, 1993','使用细针穿刺图像的形态学测量值，仅供方法演示。','Illustration using cell morphology from fine-needle aspirates.'],
 voice:['UCI Oxford Parkinson’s','10.24432/C59C74','Little, 2007','使用声学测量值。按录音编号前缀分组划分，按记录评估。','Acoustic features. Groups by recording prefix, with metrics by recording.']
}
function start(root,spec,options={},saved){
 S.validate(spec)
 const opt=options
 const en=!!opt.en,t=(z,u)=>en?u:z,$=selector=>root.querySelector(selector),all=q=>Array.from(root.querySelectorAll(q))
 const rule=S.ruler(spec)
 const studio=root.hasAttribute('data-studio')
 const validData=profile[spec.source]&&Object.hasOwn(profile,spec.source)?profile[spec.source]:null
 const values=saved?.length===spec.features.length?[...saved]:studio?reference(spec):spec.features.map(()=>'')
 const s=spec.stats||{},method=en?spec.methodEN:spec.method
 const target=trans(spec.target,en),positive=trans(spec.positive,en)
 const type=rule?t('列线图','Nomogram'):t('单变量敏感性','Sensitivity')
 const note=rule?t('调整试算值时，图中标记与总分同步更新。点击图面可放大。','Edit the inputs to move the markers and recalculate the score.'):t('逐项改变输入并固定其余变量。图中范围无法换算成可相加的传统列线图分值。','Each variable is varied separately. These conditional ranges do not form an additive points scale.')
 const caption=spec.source==='simulation'?t('模拟教学数据。模型由虚拟样本训练，不能用于真实患者。','Synthetic training and test records. Never apply these models to patients.'):validData?validData[en?4:3]:t('请核查变量定义、单位、时间顺序和适用人群。','Verify definitions, units, measurement timing and population.')
 const modelName=opt.title||(validData?trans(spec.target,en)+' · '+validData[0]:null)||t('二分类研究计算器','Binary research calculator')
 const base=rule?'nomogram':'sensitivity'
 let currentSVG='',last=null,isComplete=false
 const icon=`<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>`
 const metric=(txt,v)=>`<div><small>${txt}</small><b>${e(v)}</b></div>`
 const readable=(n)=>Number.isFinite(n)?n.toFixed(3):'—'
 const form=spec.features.map((f,i)=>{
   const name=label(f,i,opt),u=unit(f,i,opt)
   const id='sc-var-'+i
   const input=f.type==='category'?`<select id="${id}" data-field="${i}" required><option value="">${t('请选择','Select')}</option>${f.levels.map((v,k)=>`<option value="${k}" ${v===values[i]?'selected':''}>${e(trans(v,en))}</option>`).join('')}</select>`:
    `<input data-field="${i}" id="${id}" type="number" inputmode="decimal" step="any" placeholder="${short(f.lo)} – ${short(f.hi)}" value="${e(values[i])}" required>`
   return `<div class="sc-field"><label for="${id}"><span>${e(name)}</span>${u?'<small>'+e(u)+'</small>':''}</label>${input}<div class="sc-hint"><small>${f.type==='number'?short(f.lo,5)+' – '+short(f.hi,5):t('分类变量','Categorical')}</small><small id="sc-each-${i}"></small></div></div>`
 }).join('')
 root.classList.add('sc')
 root.innerHTML=`${studio?'':'<h1>'+e(modelName)+'</h1>'}
 <div class="sc-summary"><div class="sc-id"><strong>${e(method)}</strong><span>${e(target)} = ${e(positive)}</span><p>${e(caption)}</p></div>
 <div class="sc-stats">${metric(t('变量','Predictors'),spec.features.length)}${s.train?metric(t('开发 / 留出','Train / test'),s.train+' / '+s.test):''}${s.test?metric(t('留出 AUROC','Test AUROC'),readable(s.auc))+metric(t('留出 Brier','Test Brier'),readable(s.brier)):metric(t('验证状态','Validation'),t('未验证','Unverified'))}</div></div>
 <div class="sc-grid"><article class="sc-paper">
 <div class="sc-tools"><h2>${type}</h2><div class="sc-toolrow"><button type="button" data-svg>${icon}SVG</button><button type="button" data-png>PNG</button><button type="button" data-print>${t('打印 / PDF','Print / PDF')}</button></div></div>
 <div class="sc-options">${rule?'<label><input type="checkbox" data-mark '+(opt.marks===false?'':'checked')+'>'+t('标记输入值','Show input markers')+'</label>':''}
 <label><input type="checkbox" data-order ${opt.ordered?'checked':''}>${t('按贡献范围排序','Order by range')}</label>
 <label>${t('轴线','Scales')}<input type="color" data-axis value="${F.cleanHex(opt.axis,'#386694')}"></label>
 <label>${t('标记','Markers')}<input type="color" data-accent value="${F.cleanHex(opt.accent,'#ad4d34')}"></label>
 <button class="sc-enlarge" type="button" data-large>${t('放大','Expand')} ↗</button></div>
 <div class="sc-chart" tabindex="0"></div>
 ${spec.model.type==='moe'?'<div class="sc-mixture" data-mixture hidden></div>':''}
 <div class="sc-guidance"><p>${note}</p><small>${rule?t('取消勾选“标记输入值”可导出空白列线图。','Clear “Show input markers” to export a blank nomogram.'):t('敏感性图取决于当前输入。','This chart depends on the current inputs.')} ${t('PNG 按 183 mm、600 dpi 输出。','PNG uses 183 mm at 600 dpi.')}</small></div>
 <div class="sc-error" role="alert"></div></article>
 <aside class="sc-inputs"><div class="sc-score" aria-live="polite"><span>${t('正类概率','Positive probability')}</span><div class="sc-value"><b data-prob>—</b><span data-total></span></div>
 <div class="sc-track"><i data-fill></i><b style="left:${100*spec.threshold}%"></b></div><div class="sc-caption" data-cut></div>
 <div class="sc-warn" role="status" hidden></div></div>
 <div class="sc-sub"><h2>${t('单例试算','Inputs')}</h2><div><button data-reset type="button">${t('参考值','Reference')}</button>${global.ResearchSHAP?`<button data-scenario type="button">${t('示例 B','Example B')}</button>`:''}<button data-clear type="button">${t('清空','Clear')}</button></div></div>
 <div class="sc-controls">${form}</div><p class="sc-foot">${t('参考值采用模型的默认组合。示例 B 由开发范围生成，两者均非真实病例。','Reference uses model defaults. Example B is generated from input ranges. Neither is a real patient.')}</p></aside>
 </div>
 <details class="sc-details"><summary>${t('模型说明与计算核对','Model details and calculation check')}</summary><div class="sc-detailtext">
 <div data-check></div>
 <p>${e(t('正类','Positive'))} ${e(positive)}　·　${t('负类','Negative')} ${e(trans(spec.negative,en))}　·　${t('预设阈值','Preset cut-off')} ${pct(spec.threshold)}　·　${e(spec.revision||'')}</p>
 <p>${t('输入须与开发时的尺度、单位和类别定义一致。内部留出指标无法替代外部验证。','Use the same scale, units and levels as in development. Internal test metrics do not establish external validity.')}</p>
 ${rule?`<p>${t('原始单位截距','Intercept in original units')} ${short(rule.intercept,8)}　·　${t('链接函数','Link')} ${e(spec.model.link)}</p>
 <div class="sc-scroll"><table><thead><tr><th>${t('变量','Predictor')}</th><th>${t('原单位系数 / 类别系数','Slope or category coefficient')}</th><th>${t('最高分','Maximum points')}</th></tr></thead><tbody>${rule.scales.map((a,i)=>`<tr><td>${e(label(spec.features[i],i,opt))}</td><td>${a.levels?a.levels.map((z,j)=>e(trans(spec.features[i].levels[j],en))+' '+short(z,6)).join(' · '):short(a.slope,7)}</td><td>${a.max.toFixed(2)}</td></tr>`).join('')}</tbody></table></div>
 <p>${t('数值变量按原单位计，类别系数为独热编码对线性预测量的贡献。计算使用完整精度。','Numeric slopes are in original units. Categorical terms are contributions from individual encoded levels. Predictions retain full precision.')}</p>`:''}
 ${validData?`<p>${e(validData[0])} · ${e(validData[2])} · DOI ${validData[1]} · <a href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer" target="_blank">CC BY 4.0</a> · ${t('原始字段经整理并用于拟合示例模型。','Fields were adapted to train the example models.')}</p>`:''}
 </div></details><p class="sc-disclaimer">${t('仅供科研与教学，不用于诊断、治疗或个人健康决策。输入在本页计算。','Research and teaching only. No diagnosis, treatment or individual health decisions. Inputs are evaluated in this page.')}</p>
 <dialog class="sc-dialog"><div class="sc-tools"><h2>${type}</h2><button type="button" data-close>${t('关闭','Close')} ×</button></div><div data-zoom></div></dialog>`
 const layouts=global.ResearchLayouts?.attach(root,spec,opt,values,refresh)
 const effects=global.ResearchSHAP?.attach(root,spec,opt,values,refresh)
 const stem=()=>opt.layout&&opt.layout!=='classic'?opt.layout:base
 function show(){
  const outside=[]
  const v=values.map((x,i)=>{
    const f=spec.features[i]
    const missing=x===''||x==null||f.type==='number'&&!Number.isFinite(+x)
    const bad=!missing&&f.type==='number'&&(+x<f.lo||+x>f.hi)
    if(bad)outside.push(label(f,i,opt))
    $('#sc-var-'+i).classList.toggle('sc-oob',bad)
    return missing?f.fill:x
  })
  const blank=values.filter(x=>x===''||x==null).length
  isComplete=blank===0
  const reset=reference(spec)
  const atRef=values.every((x,i)=>String(x)===String(reset[i]))
  isComplete=isComplete&&!outside.length
  const input=isComplete?v:reset
  const result=S.compute(spec,input,false);last=result
  const highlight=isComplete&&!outside.length&&!!$('[data-mark]')?.checked
  opt.accent=$('[data-accent]').value;opt.axis=$('[data-axis]').value
  opt.marks=$('[data-mark]')?.checked??false;opt.ordered=$('[data-order]').checked
  const prob=result.prob
  const mix=$('[data-mixture]')
  if(mix){
    mix.hidden=!isComplete||!!outside.length
    mix.replaceChildren()
    if(!mix.hidden&&result.mixture){
       const a=result.mixture
       const vals=a.weights.map((x,i)=>`<tr><th>${t('专家 ','Expert ')}${i+1}</th><td><i style="width:${Math.round(x*100)}%"></i><b>${(100*x).toFixed(2)}%</b></td><td>${(100*a.experts[i]).toFixed(2)}%</td><td>${(100*a.parts[i]).toFixed(2)}%</td></tr>`).join('')
       mix.innerHTML=`<h3>${t('当前输入的专家分解','Experts for this profile')}</h3>
       <table><thead><tr><th>MoE</th><th>${t('门控权重','Weight')}</th><th>${t('专家概率','Probability')}</th><th>${t('加权贡献','Weighted')}</th></tr></thead>
       <tbody>${vals}</tbody><tfoot><tr><th>${t('合计','Total')}</th><td>100%</td><td>—</td><td>${(a.prob*100).toFixed(2)}%</td></tr></tfoot></table>
       <small>${t('合计按未取整的权重与概率相乘后求和。权重表示模型分配，不能用于定义患者亚型或治疗选择。','The total sums unrounded weight × probability terms. Weights describe model routing and cannot define patient subtypes or treatment choices.')}</small>`
    }
  }
  $('[data-prob]').textContent=isComplete?pct(prob):'—'
  $('[data-total]').textContent=isComplete&&rule&&!outside.length?t('总分 ','Score ')+result.total.toFixed(1):''
  $('[data-fill]').style.width=(isComplete?100*prob:0)+'%'
  $('[data-cut]').textContent=outside.length?t('请核对范围和单位','Check ranges and units'):!isComplete?t('请补全 '+blank+' 个字段','Complete '+blank+' more fields'):(atRef?t('参考组合','Reference profile'):t('当前输入','Current inputs'))+'  ·  '+t('预设阈值 ','Cut-off ')+pct(spec.threshold)+'  ·  '+(prob>=spec.threshold?t('达到','Reached'):t('低于','Below'))
  $('.sc-warn').hidden=!outside.length
  $('.sc-warn').textContent=t('超出模型范围，核对单位。','Outside model range. Check units. ')+outside.join(' / ')
  $('[data-check]').textContent=rule&&isComplete?t('积分换算概率与直接预测的绝对差 ','Absolute probability difference after points conversion ')+Math.abs(result.viaPoints-prob).toExponential(2):''
  spec.features.forEach((f,i)=>{ $('#sc-each-'+i).textContent=highlight?result.points[i].toFixed(1)+t(' 分',' pt'):'' })
  const custom=layouts?.render(input,result,isComplete,outside)
  effects?.update(input,isComplete&&(!layouts||layouts.disclose))
  if(layouts&&!layouts.disclose){
    $('[data-prob]').textContent='—';$('[data-total]').textContent='';$('[data-fill]').style.width='0';$('[data-cut]').textContent=t('请先分步核对输入','Review your entries first')
    $('[data-check]').textContent='';if(mix)mix.hidden=true
    all('.sc-field [id^="sc-each-"]').forEach(x=>x.textContent='')
  }
  if(custom){
    currentSVG=custom.svg
    $('.sc-chart').innerHTML=custom.svg||'<p class="sc-prompt">'+e(custom.prompt)+'</p>'
  }else if(!rule&&!isComplete){
    if($('.sc-chart').nextElementSibling?.matches('.rl-read'))$('.sc-chart').nextElementSibling.remove()
    currentSVG='';$('.sc-chart').innerHTML='<p class="sc-prompt">'+t('填写全部输入，或点击“参考值”查看敏感性图。','Complete the inputs or use reference values to see the sensitivity chart.')+'</p>'
  }else{
    currentSVG=F.draw(spec,result,input,{...opt,marks:highlight})
    $('.sc-chart').innerHTML=currentSVG
    globalThis.LabPredictGuide?.calculator($('.sc-chart'),{lang:en?'en':'zh',spec,result,ready:isComplete,rule,atRef,outside,positive,model:modelName})
  }
  all('[data-svg],[data-png],[data-print],[data-large]').forEach(el=>{el.disabled=!currentSVG})
  if(opt.layout==='shap')$('[data-print]').disabled=!isComplete
  $('.sc-error').textContent=''
 }
 let handle
 const scoreGrid=$('.sc-grid')
 function refresh(){
   clearTimeout(handle)
   if(!root.querySelector('#sc-var-0')||root.querySelector('.sc-grid')!==scoreGrid)return
   try{show()}catch(err){currentSVG='';last=null;$('.sc-chart').replaceChildren();$('[data-prob]').textContent='—';$('[data-total]').textContent='';$('[data-cut]').textContent='';$('[data-fill]').style.width='0';$('.sc-error').textContent=err.message}
 }
 all('[data-field]').forEach((el,i)=>{
   const f=spec.features[i]
   const change=()=>{
     effects?.cancel();layouts?.edited()
     values[i]=el.value===''?'':f.type==='category'?f.levels[+el.value]:Number(el.value)
     clearTimeout(handle);handle=setTimeout(refresh,rule?25:95)
   }
   el.oninput=change;el.onchange=()=>{change();refresh()}
 })
 all('.sc-options input').forEach(el=>el.oninput=refresh)
 function reset(clear){
    if(clear){layouts?.clear();effects?.clear()}else layouts?.edited()
    spec.features.forEach((f,i)=>{
       values[i]=clear?'':f.fill
       $('#sc-var-'+i).value=clear?'':f.type==='number'?f.fill:String(f.levels.indexOf(f.fill))
    });refresh()
 }
 $('[data-reset]').onclick=()=>reset(false)
 $('[data-clear]').onclick=()=>reset(true)
 if($('[data-scenario]'))$('[data-scenario]').onclick=()=>{layouts?.edited();global.ResearchSHAP.scenario(spec).forEach((x,i)=>{
   const f=spec.features[i]
   values[i]=x;$('#sc-var-'+i).value=f.type==='number'?x:String(f.levels.indexOf(x))
 });refresh()}
 $('[data-svg]').onclick=()=>{refresh();if(currentSVG)download(new Blob([currentSVG],{type:'image/svg+xml;charset=utf-8'}),stem()+'.svg')}
 $('[data-png]').onclick=async()=>{
   refresh();if(!currentSVG)return
   try{download(await bitmap(currentSVG),stem()+'-600dpi.png')}catch{$('.sc-error').textContent=t('图版较大，请下载矢量 SVG。','Please save the vector SVG for this figure.')}
 }
 $('[data-print]').onclick=()=>{refresh();if(currentSVG||opt.layout==='shap'&&effects?.answer)window.print()}
 $('[data-large]').onclick=()=>{refresh();if(currentSVG){$('.sc-dialog h2').textContent=$('.sc-paper h2').textContent;$('[data-zoom]').innerHTML=currentSVG;$('.sc-dialog').showModal()}}
 $('.sc-chart').onclick=()=>{if(currentSVG)$('[data-large]').click()}
 $('[data-close]').onclick=()=>$('.sc-dialog').close()
 refresh()
 return {get values(){return [...values]},get svg(){return currentSVG},get result(){return last},get explanation(){return effects?.answer||null},options:opt,refresh}
}
global.ResearchCalculator={start,reference,download,bitmap,crc32,profile}
function boot(){
 const data=document.getElementById('rl-payload')
 if(!data)return
 const payload=JSON.parse(data.textContent),root=document.getElementById('calculator'),btn=document.getElementById('appLanguage')
 const options=payload.options||{}
 let mounted
 function render(){
   const en=!!options.en
   document.documentElement.lang=en?'en':'zh-CN'
   document.title=options.title||(en?'Research calculator':'研究计算器')
   btn.textContent=en?'中文':'EN'
   document.getElementById('appBrand').textContent=options.brand||'ResearchLab'
   mounted=start(root,payload.spec,options,mounted?.values)
 }
 btn.onclick=()=>{options.en=!options.en;render()};render()
}
if(typeof document!=='undefined')boot()
})(typeof window==='undefined'?globalThis:window)

