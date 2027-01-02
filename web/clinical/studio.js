(async function(){
'use strict'
const F=ResearchFigure,C=ResearchCalculator,S=ResearchScore,E=ResearchExport,T=ResearchTrain,V=ResearchEvaluation,M=ClinicalMethods,e=F.esc
const $=q=>document.querySelector(q),all=q=>Array.from(document.querySelectorAll(q))
const inApp=document.body.dataset.scoreHost==='local'
const host=location.href==='about:srcdoc'&&window.frameElement?.dataset.rsStudio==='active'?window.parent.FullResearch:null
const handoff=host?.takeStudio(window)
const here=new URL(handoff?.url||location.href),params=here.searchParams
const previousLink=!inApp&&!handoff&&(params.has('bench')||params.has('run'))
if(handoff){
 document.body.classList.add('st-embedded')
 const home=document.querySelector('.st-home')
 if(home)home.onclick=ev=>{ev.preventDefault();window.frameElement?.closest('dialog')?.close()}
}
let en=params.get('lang')==='en'
if(!params.has('lang'))try{en=localStorage.getItem('rl-full-lang')==='en'}catch{}
let kind='demo',ref='',spec=null,options={},mounted=null,busy=false,revision=0,tab='demo',recent=[],table=null,training=null,manual=null,activeSource=null
const t=(zh,us)=>en?us:zh
const glyph=d=>`<svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
const sliders=glyph('M3 6h4m4 0h10M3 12h10m4 0h4M3 18h2m4 0h12M7 4v4h4V4ZM13 10v4h4v-4ZM5 16v4h4v-4Z')
const send=glyph('M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6')
const yesAttr=(v)=>v?'checked':''
const opt=(value,label,selected)=>`<option value="${e(value)}" ${String(value)===String(selected)?'selected':''}>${e(label)}</option>`
const opts=(items,selected)=>items.map(([k,v])=>opt(k,v,selected)).join('')
const select=(id,title,body)=>`<label class="st-field">${e(title)}<select id="${id}">${body}</select></label>`
const inp=(id,label,v,type='text',attrs='')=>`<label class="st-field">${e(label)}<input type="${type}" id="${id}" value="${e(v)}" ${attrs}></label>`
const inputNum=(id,label,v,attrs='')=>inp(id,label,v,'number','step="any" '+attrs)
const svgName=spec=>S.ruler(spec)?t('列线图','Nomogram'):t('单变量敏感性','Sensitivity')
const dataSets={heart:['冠心病标签 · Cleveland','Heart disease · Cleveland'],breast:['乳腺细胞形态 · Wisconsin','Cell morphology · Wisconsin'],voice:['声学特征 · Oxford','Voice features · Oxford']}
const trainingTab=v=>['fit','stack','deep','moe'].includes(v)
const cloud=()=>typeof window.ResearchShell==='object'
const linkLang=()=>en?'en':'zh'
const idOf=(source,k)=>source+'_'+k
const libraryPath=id=>new URL('demos/'+(id.startsWith('heart_')?id.slice(6):id)+'.json',here)
const store=$('#studio'),calc=$('#calculator')
let methods=[]
async function json(url,body){
 const res=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json','X-Lab':'1'},body:JSON.stringify(body)}:{cache:'no-cache'})
 const obj=await res.json().catch(()=>null)
 if(!res.ok||!obj)throw Error(obj?.error||t('数据读取失败，请检查本机服务或网络连接。','Unable to load the model. Check the site or desktop service.'))
 return obj
}
function status(msg='',loading=false){
 const b=$('#st-status')
 if(b){b.hidden=!msg;b.textContent=msg;b.classList.toggle('loading',loading)}
}
function guard(fn){return async ev=>{try{status();await fn(ev)}catch(ex){status(ex.message);$('#st-status')?.scrollIntoView({block:'nearest'})}}}
function syncPage(){
 if(handoff)return
 const url=new URL(location.href)
 url.searchParams.set('lang',linkLang())
 if(options.layout)url.searchParams.set('layout',options.layout)
 ;['run','bench','model','site'].forEach(k=>url.searchParams.delete(k))
 url.searchParams.delete('new')
 if(tab==='portfolio')url.searchParams.set('example','outcomes');else url.searchParams.delete('example')
 if(trainingTab(tab)||tab==='manual')url.searchParams.set('new',tab)
 else if(kind==='demo')url.searchParams.set('model',ref)
 else if(inApp&&['run','bench','site'].includes(kind))url.searchParams.set(kind,ref)
 history.replaceState(null,'',url)
}
function renderChrome(){
 document.documentElement.lang=en?'en':'zh-CN'
 document.title=t('列线图与网页计算器','Nomograms and calculators')+' · ResearchLab'
 if(cloud())ResearchShell.refresh(en,'clinical')
 else{
   $('#st-back').textContent=t('临床研究','Clinical studies')
   $('#st-compare').textContent=t('多模型比较','Compare models')
   $('#st-saved').textContent=t('训练记录','Saved models')
   $('#language').textContent=t('EN','中文')
 }
 const tabs=[['demo',t('公开模型','Public models')],['portfolio',t('多结局示例','Multiple outcomes')],['fit',t('表格建模','Train from table')],['stack',t('堆叠模型','Stacking')],['deep',t('深度学习','Deep learning')],['moe',t('混合专家 MoE','Mixture of experts')],['manual',t('输入回归系数','Enter coefficients')]]
 if(handoff?.fit)tabs.unshift(['current',t('本次分析模型','Current fit')])
 if(inApp)tabs.push(['saved',t('已训练模型','Saved fits')])
 tabs.push(['import',t('导入模型','Import model')])
 store.innerHTML=`<div class="st-head"><div><h1>${t('临床网页计算器','Clinical calculator studio')}</h1>
 <p>${t('从已训练模型、去标识化表格或回归系数开始，核对预测后导出独立网页。','Start with a fitted model, de-identified table or coefficients. Verify the result before publishing.')}</p></div>
 <div class="st-actions"><a target="_blank" rel="noopener" class="st-template-link" href="/researchlab/#calculators">${t('模板库','Template library')} ↗</a><button type="button" id="st-bind-models" ${spec?'':'disabled'}>${t('绑定结局模型','Add outcome models')}</button><button type="button" id="st-style" ${spec?'':'disabled'}>${sliders}${t('图表设置','Figure settings')}</button>
 <button type="button" class="st-main" id="st-export" ${spec?'':'disabled'}>${send}${t('导出与部署','Export and deploy')}</button></div></div>
 <section class="st-panel"><div class="st-tabs">${tabs.map(([k,v])=>`<button type="button" data-tab="${k}" aria-pressed="${k===tab}">${v}</button>`).join('')}
 ${inApp?`<a href="/researchlab/#benchmark" class="st-tablink">${t('17 种算法比较','Compare 17 algorithms')} ↗</a>`:''}</div>
 <div id="st-source"></div></section>
 <div class="st-status" hidden role="alert" id="st-status"></div>
 <dialog class="st-dialog" id="st-popup"></dialog>`
 $('#st-style').onclick=()=>settings()
 $('#st-bind-models').onclick=()=>{if(spec&&!calc.hidden&&!busy)bindings()}
 calc.addEventListener('calculator-layout',syncPage)
 $('#st-export').onclick=()=>deliver()
 all('[data-tab]').forEach(b=>b.onclick=guard(async()=>{
   if(busy||b.dataset.tab===tab)return
   if(tab==='manual')readManual()
   const next=b.dataset.tab
   if(trainingTab(next)&&table?.config?.mode!==next)training=null
   tab=next;renderSource();syncPage()
   if(next==='portfolio')await portfolio()
   else if(next==='current')use(handoff.mode,'',handoff.fit)
   else if(next==='demo')await load('demo',kind==='demo'&&ref?ref:'heart_logistic')
   else if(next==='saved'&&spec&&['bench','run','site'].includes(kind)){calc.hidden=false;$('#st-bind-models').disabled=false;$('#st-style').disabled=false;$('#st-export').disabled=false}
   else if(trainingTab(next)&&training&&kind==='browser'){calc.hidden=false;$('#st-bind-models').disabled=false;$('#st-style').disabled=false;$('#st-export').disabled=false}
   else hideDraft()
 }))
 renderSource()
}
function renderSource(){
 all('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)))
 const root=$('#st-source')
 if(tab==='portfolio'){
   root.innerHTML=`<section class="st-info"><b>${t('模拟示范 · 3 个独立模型','Simulation · 3 independent fits')}</b><small>${t('四个虚拟中心共 4,800 人，按中心留出 1,200 人。预测示例为术后 30 天、90 天并发症及 30 天再入院。替换为自己的数据时，请按结局与时间窗分别训练模型。','Four simulated sites and 4,800 participants. A site of 1,200 is held out. Example endpoints include complications at days 30 and 90 and readmission by day 30. Use separately trained models for your own endpoints and time windows.')}</small></section>`
 }else if(tab==='current'){
   const f=handoff.fit
   root.innerHTML=`<div class="st-info st-current"><b>${handoff.mode==='bench'?t('多模型比较 · 选定模型','Comparison · selected fit'):t('临床预测 · 已训练模型','Prediction · fitted model')}</b><small>${(f.title||f.name)?e(f.title||f.name)+' · ':''}${f.features?.length||0} ${t('个预测变量','predictors')} · ${t('此页读取原模型的特征和参数，关闭前请导出配置。','Uses the original predictors and parameters. Export the configuration before closing.')}</small></div>`
 }else if(tab==='demo'){
   const [ds,algo]=kind==='demo'&&ref?ref.split('_'):['heart','logistic']
   const methodOptions=[true,false].map(simple=>`<optgroup label="${simple?t('列线图 · 7 种','Nomograms · 7'):t('敏感性图 · 11 种','Sensitivity · 11')}">${methods.filter(row=>row.nomogram===simple).map(row=>opt(row.id,en?row.en:row.name,algo)).join('')}</optgroup>`).join('')
   root.innerHTML=`<div class="st-select">${select('st-dataset',t('公开数据集','Public dataset'),opts(Object.entries(dataSets).map(([k,v])=>[k,v[Number(en)]]),ds))}
   ${select('st-model',t('预测算法','Prediction model'),methodOptions)}
   <div class="st-info"><b>${t('54 个模型 · 3 个队列','54 fitted models · 3 cohorts')}</b><small id="st-method-note"></small></div></div>`
   const change=guard(()=>load('demo',idOf($('#st-dataset').value,$('#st-model').value)))
   $('#st-dataset').onchange=change;$('#st-model').onchange=change
   methodNote()
 }else if(tab==='saved'){
   const picked=kind==='run'?ref:''
   root.innerHTML=`<div class="st-files">${select('st-previous',t('单模型训练记录','Saved single-model runs'),opt('',t('选择一条记录','Choose a saved run'),picked)+recent.map(r=>opt(r.key,(r.created||'').slice(0,16)+' · '+r.params.target+' · '+(methods.find(a=>a.id===r.params.algorithm)?.[en?'en':'name']||r.params.algorithm),picked)).join(''))}
   <a href="/researchlab/#open/clinical" class="st-btn">${t('训练新模型','Train new model')} ↗</a></div>
   <small>${kind==='bench'?t('正在使用比较中选定模型的最终开发集拟合，保留特征选择。离开前建议导出。','Using the final development fit and selected features from the comparison. Export before leaving.'):t('读取本机保存的预处理和模型参数。无需重新训练。','Reuses fitted transformations and parameters without retraining.')}</small>`
   $('#st-previous').onchange=guard(()=>{if($('#st-previous').value)return load('run',$('#st-previous').value)})
 }else if(tab==='manual')manualForm(root)
 else if(trainingTab(tab))fitForm(root)
 else{
   root.innerHTML=`<div class="st-files">${inp('st-json',t('选择本工作台导出的模型配置 JSON','Choose an exported calculator JSON'),'','file','accept=".json,application/json"')}<button id="st-read" class="st-main">${t('读取模型','Open model')}</button></div>
   <small>${t('仅加载本平台的数值模型配置。导入内容只在本页解析，不执行文件中的代码。','Only this platform’s numeric model format is accepted. Imported data are parsed locally.')}</small>`
   $('#st-read').onclick=guard(async()=>{
     const f=$('#st-json').files[0]
     if(!f||f.size>15*1024*1024)throw Error(t('请选择 15 MB 以内的配置。','Choose a configuration up to 15 MB.'))
     let data
     try{data=JSON.parse(await f.text());S.validate(data.spec||data)}catch{throw Error(t('此文件不符合 ResearchLab 计算器格式。','This file is not a ResearchLab calculator configuration.'))}
     const obj=E.packageData(data.spec||data,data.options||{})
     use('import','',obj.spec,{...obj.options,en})
   })
 }
}
function methodNote(){
 const m=methods.find(q=>q.id===$('#st-model')?.value)
 if(m&&$('#st-method-note'))$('#st-method-note').textContent=(en?m.settingEN:m.setting)+' · '+(m.nomogram?t('列线图','Nomogram'):t('敏感性图','Sensitivity'))
}
function use(type,key,model,opt={}){
 S.validate(model)
 const setting={en,marks:true,ordered:false,axis:'#386694',accent:'#ad4d34',...opt,layout:ResearchLayouts.cleanKey(opt.layout||options.layout||params.get('layout')||(type==='browser'?'compact':'classic'))}
 const mountedNext=C.start(calc,model,setting)
 spec=model;kind=type;ref=key;options=setting;mounted=mountedNext
 $('#st-bind-models').disabled=false;$('#st-style').disabled=false;$('#st-export').disabled=false;calc.hidden=false
 if(spec.source!=='browser')training=null
 methodNote();syncPage();status()
}
async function portfolio(){
   hideDraft();busy=true
   try{
     const data=await json(new URL('simulation.json',here))
     const {spec:model,options:setting}=ResearchLayouts.studyExample(data,en)
     use('portfolio','',model,setting)
   }finally{busy=false}
 }
 async function load(type,key){
 const ticket=++revision
 busy=true;$('#st-bind-models').disabled=true;$('#st-style').disabled=true;$('#st-export').disabled=true
 calc.hidden=true
 status(t('正在载入模型参数…','Loading model parameters…'),true)
 try{
   if(type==='demo'){
     const [ds,algo]=key.split('_')
     if(!Object.hasOwn(dataSets,ds)||!methods.some(a=>a.id===algo)||key!==idOf(ds,algo))throw Error(t('请检查模型编号。','Unknown teaching model.'))
   }
   if(type!=='demo'&&(!inApp||!['bench','run','site'].includes(type)||!/^[0-9a-f]{24}$/.test(key)))throw Error(t('请在本机打开该模型。','Open this model in the desktop application.'))
   const data=await json(type==='demo'?libraryPath(key):'/api/scorecard/model/'+type+'/'+key)
   if(type==='demo'){
     const stats=await json(new URL('validation.json',here)).catch(()=>({}))
     if(stats[data.revision])Object.assign(data.stats,stats[data.revision])
   }
   if(ticket===revision)use(type,key,data)
 }catch(err){
   if(ticket===revision){spec=null;mounted=null;calc.replaceChildren();status(err.message)}
 }finally{if(ticket===revision)busy=false}
}
function pop(title,body){
 const d=$('#st-popup')
 d.innerHTML=`<div class="st-pophead"><h2>${e(title)}</h2><button data-dismiss aria-label="${t('关闭','Close')}">×</button></div><div class="st-body">${body}</div>`
 d.querySelector('[data-dismiss]').onclick=()=>d.close()
 if(!d.open)d.showModal()
 d.scrollTop=0
 return d
}
function settings(){
 const L=ResearchLayouts,viewLabels=L.names(en,!!S.ruler(spec))
 const keys=Object.keys(L.metadata({})),titles=t(['研究人群','结局定义','时间窗','模型出处','预测时点','注意事项'],['Population','Endpoint','Horizon','Reference','Index time','Notes'])
 const palettes=[['#386694','#ad4d34'],['#2c6a73','#a05d82'],['#0072b2','#d55e00'],['#21547d','#16806f'],['#2d3943','#733e6a']]
 const fields=spec.features.map((f,i)=>`<tr><td>${e(f.name)}</td><td><input id="st-label-${i}" aria-label="${e(f.name)}" maxlength="80" placeholder="${e(F.trans(f.name,en))}" value="${e(options.labels?.[i]?.label||'')}"></td><td><input id="st-unit-${i}" maxlength="32" aria-label="${t('单位','Unit')} ${i+1}" value="${e(F.unit(f,i,options))}" ${f.type==='category'?'disabled':''}></td></tr>`).join('')
 const d=pop(t('图表与网页设置','Figure and site settings'),`<div class="st-grid">
 ${select('st-layout',t('默认模板','Default layout'),opts(L.ids.map((k,i)=>[k,viewLabels[i]]),options.layout))}
 ${keys.map((k,i)=>inp('st-cv-'+k,titles[i],options[k]||'','text','maxlength="'+([3,5].includes(i)?220:96)+'"')).join('')}
 ${inp('st-title',t('图题与网页标题','Figure and page title'),options.title||'','text','maxlength="80"')}
 ${inp('st-brand',t('计算器署名','Calculator byline'),options.brand||'ResearchLab','text','maxlength="60"')}</div>
 <div class="st-row st-spacer"><div class="st-actions">${inp('st-axis',t('轴线','Scales'),options.axis,'color')}${inp('st-dot',t('标记','Markers'),options.accent,'color')}${inp('st-ink',t('文字','Text'),options.ink||'#193948','color')}</div>
 <div class="st-actions st-colors">${palettes.map(([x,y],j)=>`<button data-theme="${j}" aria-label="${t('配色','Palette')} ${j+1}"><i style="background:${x}"></i><i style="background:${y}"></i></button>`).join('')}</div></div>
 <div class="st-scroll"><table class="st-table"><thead><tr><th>${t('原始变量','Original field')}</th><th>${t('显示名称','Display label')}</th><th>${t('原始计量单位','Original unit')}</th></tr></thead><tbody>${fields}</tbody></table></div>
 <small>${t('更改单位文字不会换算输入。请保留训练时的量纲。原始字段名和类别仍保存在模型配置中。','Changing the unit label does not convert values. Keep training units. Original field names and levels remain in the model.')}</small>
 <div class="st-footer"><button id="st-defaults">${t('恢复默认设置','Reset settings')}</button><button class="st-main" id="st-save-style">${t('应用设置','Apply settings')}</button></div>`)
 all('#st-popup [data-theme]').forEach(b=>b.onclick=()=>{const [a,c]=palettes[+b.dataset.theme];$('#st-axis').value=a;$('#st-dot').value=c})
 function apply(next){
   options=next;mounted=C.start(calc,spec,options,mounted.values);syncPage();d.close()
 }
 $('#st-defaults').onclick=()=>apply({en,marks:true,axis:'#386694',accent:'#ad4d34'})
 $('#st-save-style').onclick=()=>{
   const labels=spec.features.map((f,i)=>{
      const label=$('#st-label-'+i).value.trim(),unit=$('#st-unit-'+i).value.trim()
      const obj={label}
      if(unit!==F.trans(f.unit,en))obj.unit=unit
      return obj
   })
   apply({...options,layout:$('#st-layout').value,...L.metadata(Object.fromEntries(keys.map(k=>[k,$('#st-cv-'+k).value]))),title:$('#st-title').value.trim(),brand:$('#st-brand').value.trim(),axis:$('#st-axis').value,accent:$('#st-dot').value,ink:$('#st-ink').value,labels})
 }
}


function manualInitial(){
 const number=(name,unit,lo,hi,value,beta)=>({name,unit,type:'number',lo,hi,value,beta})
 return {target:t('模拟结局','Example outcome'),positive:'1',negative:'0',b:-3.4,cut:.5,link:'logit',rows:[
  number(t('年龄','Age'),t('岁','yr'),25,85,50,.043),number(t('指标 A','Marker A'),'a.u.',0,12,3,.19),
  {name:t('组别','Group'),type:'category',unit:'',levels:t('对照组=0|观察组=0.65','Control=0|Study group=0.65')}
 ]}
}
function val(id){return $('#'+id).value.trim()}
function requireNumber(v){
 if(String(v).trim()===''||!Number.isFinite(+v)||Math.abs(+v)>1e12)throw Error(t('请输入有限且合理的数值。','Enter finite numeric values.'))
 return +v
}
function readManual(){
 if(!$('#st-eq'))return
 const rows=manual.rows.map((prev,i)=>{
   const get=k=>val('eq-'+k+'-'+i)
   return {...prev,name:get('name'),...(prev.type==='number'?{unit:get('unit'),lo:get('lo'),hi:get('hi'),value:get('value'),beta:get('beta')}:{levels:get('levels')})}
 })
 manual={target:val('eq-target'),positive:val('eq-pos'),negative:val('eq-neg'),b:val('eq-b'),cut:val('eq-cut'),link:val('eq-link'),rows}
}
function manualForm(root){
 if(!manual)manual=manualInitial()
 const a=manual
 const field=(i,k,v,text=false)=>`<input aria-label="${k} ${i+1}" id="eq-${k}-${i}" type="${text?'text':'number'}" step="any" maxlength="${k==='levels'?1000:80}" value="${e(v??'')}">`
 const rows=a.rows.map((f,i)=>`<tr><td>${field(i,'name',f.name,true)}</td>${f.type==='number'?
 ['unit','lo','hi','value','beta'].map(k=>'<td>'+field(i,k,f[k],k==='unit')+'</td>').join(''):
 `<td colspan="5">${field(i,'levels',f.levels,true)}</td>`}<td><button type="button" data-del="${i}" aria-label="${t('移除变量','Remove variable')} ${i+1}">×</button></td></tr>`).join('')
 root.innerHTML=`<div id="st-eq">
 <p class="st-help st-spaced">${t('下方为虚构示例。填写原始尺度的回归系数 β 和截距，不要把 OR 或 HR 直接作为系数。仅支持无交互项的二分类回归。','The entries below are fictional. Use the intercept and raw-scale regression coefficients, not odds or hazard ratios. Only additive binary regression is supported.')}</p>
 <div class="st-grid three">${inp('eq-target',t('结局','Outcome'),a.target,'text','maxlength="80"')}
 ${inp('eq-pos',t('正类','Positive label'),a.positive,'text','maxlength="80"')}${inp('eq-neg',t('负类','Negative label'),a.negative,'text','maxlength="80"')}
 ${select('eq-link',t('链接函数','Link'),opts([['logit','Logit'],['probit','Probit'],['cloglog',t('互补双对数','Complementary log-log')]],a.link))}
 ${inputNum('eq-b',t('截距','Intercept'),a.b)}${inputNum('eq-cut',t('概率阈值','Probability cut-off'),a.cut)}</div>
 <div class="st-scroll"><table class="st-table"><thead><tr>${[t('变量','Field'),t('单位','Unit'),t('下界','Minimum'),t('上界','Maximum'),t('参考值','Reference'),'β',''].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows}</tbody></table></div>
 <small>${t('分类变量按“类别=系数”填写，用 | 分隔。第一项为参考输入。如用哑变量编码，请保留系数为 0 的基准水平。','For categories, use level=coefficient separated by |. The first level is the default input. Include the zero reference level for dummy coding.')}</small>
 <div class="st-row st-spacer"><div class="st-adder"><button data-new="number">＋ ${t('数值变量','Numeric')}</button><button data-new="category">＋ ${t('分类变量','Category')}</button></div>
 <button class="st-main" id="eq-generate">${t('生成列线图','Draw nomogram')}</button></div></div>`
 all('#st-eq [data-new]').forEach(b=>b.onclick=guard(()=>{
   readManual()
   if(manual.rows.length>=60)throw Error(t('最多输入 60 个变量。','Up to 60 predictors.'))
   const type=b.dataset.new
   manual.rows.push(type==='number'?{name:'',unit:'',lo:0,hi:10,value:5,beta:0,type}:{name:'',unit:'',type,levels:'A=0|B=0.5'})
   hideDraft();manualForm(root);$('#eq-name-'+(manual.rows.length-1)).focus()
 }))
 all('[data-del]').forEach(b=>b.onclick=()=>{readManual();manual.rows.splice(+b.dataset.del,1);manualForm(root);hideDraft()})
 $('#st-eq').oninput=hideDraft
 $('#eq-generate').onclick=guard(()=>{
   readManual()
   if(!manual.target||!manual.positive||!manual.negative||manual.positive===manual.negative||!manual.rows.length)throw Error(t('请填写结局、互异的正负类和变量。','Enter the outcome, distinct classes and predictors.'))
   const w=[],features=manual.rows.map(f=>{
     if(!f.name||f.name===manual.target)throw Error(t('请检查变量名与结局。','Check variable names and the outcome.'))
     if(f.type==='number'){
        const lo=requireNumber(f.lo),hi=requireNumber(f.hi),fill=requireNumber(f.value)
        if(!(lo<hi&&fill>=lo&&fill<=hi))throw Error(t('上下界或参考值不正确。','Check bounds and default value. ')+f.name)
        w.push(requireNumber(f.beta))
        return {name:f.name,type:'number',unit:f.unit,lo,hi,fill,mean:0,scale:1}
     }
     const levels=f.levels.split('|').map(pair=>{
       const kv=pair.split('=').map(x=>x.trim())
       if(kv.length!==2||!kv[0]||kv[0].length>80)throw Error(t('检查分类水平和系数。','Check the level and coefficient pairs.'))
       w.push(requireNumber(kv[1]));return kv[0]
     })
     if(levels.length<2||levels.length>50||new Set(levels).size!==levels.length)throw Error(t('需要 2–50 个不重复的分类水平。','Provide 2–50 distinct levels.'))
     return {name:f.name,type:'category',unit:'',levels,fill:levels[0]}
   })
   const next={schema:'researchlab.calculator.v1',algorithm:'manual',source:'manual',method:'手动回归 · '+manual.link,methodEN:'Custom regression · '+manual.link,
   target:manual.target,positive:manual.positive,negative:manual.negative,threshold:requireNumber(manual.cut),features,keep:w.map((_,i)=>i),model:{type:'linear',link:manual.link,w,b:requireNumber(manual.b)},stats:{}}
   if(next.threshold<=0||next.threshold>=1||new Set(features.map(f=>f.name)).size!==features.length)throw Error(t('请核对概率阈值和重复变量。','Check the cut-off and duplicate names.'))
   if(!S.ruler(next))throw Error(t('所有变量的贡献都恒定，无法分配分值。','All predictors have a constant contribution.'))
   use('manual','',next);calc.scrollIntoView({block:'start'})
 })
}
function hideDraft(){
 if(!$('#st-export'))return
 calc.hidden=true;$('#st-export').disabled=true;$('#st-bind-models').disabled=true;$('#st-style').disabled=true
}
function fitForm(root){
 const illustration=tab==='moe'?'<rect x="3" y="17" width="13" height="14" rx="2"/><path d="M16 24h9M35 24h8M30 19V8h13M30 29v12h13M54 8h9v33h-9M54 24h16"/><circle cx="30" cy="24" r="5"/><g fill="#edf2ff" stroke="#384e94"><rect x="43" y="3" width="11" height="10" rx="2"/><rect x="43" y="19" width="11" height="10" rx="2"/><rect x="43" y="35" width="11" height="10" rx="2"/></g>':tab==='stack'?'<path d="M7 9h16v7H7zm0 13h16v7H7zm0 13h16v7H7zM23 12l19 11m-19 2h19m-19 13l19-11M42 20h13v10H42zM55 25h13m-5-5 5 5-5 5"/>':'<g stroke-opacity=".58"><path d="M8 12L27 6 8 25 27 20 8 12M8 38L27 20 8 25 27 34 8 38M27 6L47 15 27 20 47 31 27 34 47 15 65 24 47 31"/></g>'+[[8,12],[8,25],[8,38],[27,6],[27,20],[27,34],[47,15],[47,31],[65,24]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="#fff"/>').join('')
 const label=tab==='moe'?t('混合专家模型 · MoE','Mixture of experts · MoE'):tab==='stack'?t('折外堆叠模型','Out-of-fold stacking'):t('表格深度学习','Deep learning for tables')
 const desc=tab==='moe'?t('门控网络根据每条记录的基线特征分配权重，多个 Logistic 专家共同估计二分类结局。训练后可查看权重分布与个体概率拆解。','A softmax gate weights logistic experts using each record’s baseline features. Inspect routing, binary discrimination and individual probability contributions.'):tab==='stack'?t('选择基础模型，用不包含该受试者的折生成预测，交给第二层学习。','Use predictions from participant-disjoint folds to fit the second layer.'):t('自定网络宽度、激活函数和早停参数，对比学习曲线和留出集表现。','Choose network widths, activation and early stopping. Inspect loss curves and compare test results.')
 const head=tab==='fit'?'':`<div class="ev-intro"><svg viewBox="0 0 74 48" fill="none" stroke="#356390" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true">${illustration}</svg><div><strong>${label}</strong><small>${desc}</small></div></div>`
 root.innerHTML=`${head}<div class="st-files">
 ${inp('tr-file',t('去标识化 XLSX、CSV 或 TSV，20–100,000 行，最多 500 万格','De-identified XLSX, CSV or TSV, 20–100,000 rows, 5 million cells'),'','file','accept=".csv,.tsv,.txt,.xlsx"')}
 <div class="st-actions"><button id="tr-sample">${t('使用公开样例','Use public example')}</button>
 <a class="st-btn" href="${e(new URL('example.csv',here).href)}" download>${t('下载样例','Download example')} ↓</a></div></div>
 <small>${t('整张表格仅在浏览器内处理，不上传。适用于独立横断面记录，重复测量须按患者编号分组。按时间验证请在独立队列完成。','Your table stays in the browser. For repeated records select a patient ID. Temporal validation requires a separate cohort.')}</small>
 <div id="tr-setup"></div><div id="tr-verified"></div>`
 const read=file=>{
   hideDraft();table=null;training=null;$('#tr-setup').replaceChildren();$('#tr-verified').replaceChildren()
   table=T.parse(file);trainingFields()
 }
 $('#tr-file').onchange=guard(async()=>{
   const f=$('#tr-file').files[0];if(!f)return
   const {openTable}=await import('../sheet-in.mjs?v=e0e05098b7eaa4')
   if(!window.LabLang)window.LabLang={get current(){return en?'en':'zh'}}
   const input=await openTable(f)
   read(input.text)
   if(input.audit)status(t('已载入 '+input.audit.rows+' 条记录，'+input.audit.fields+' 列。请核对结局和预测时点。','Loaded '+input.audit.rows+' records in '+input.audit.fields+' fields. Check outcome and prediction time.'))
 })
 $('#tr-sample').onclick=guard(async()=>{
   const data=await fetch(new URL('example.csv',here))
   if(!data.ok)throw Error(t('示例文件读取失败。','The example is unavailable.'))
   $('#tr-file').value='';read(await data.text())
 })
 if(table)trainingFields()
}
function studioOptions(mode){
 const algo=mode==='moe'?'moe':mode==='stack'?'stack':mode==='deep'?'deep':'logistic'
 const network={layers:[32,16],epochs:100,patience:12,rate:.003,batch:32,dropout:.15,activation:'relu'}
 return {key:algo,plan:mode==='fit'?'one':'core',base:['logistic','lda','forest'],folds:5,network,topK:0,mixture:ResearchMoE.cfg({})}
}
function extraFields(cfg){
 const name=k=>V.method(k,en)
 const defaults=studioOptions(tab),n=cfg.network||defaults.network
 if(tab==='stack')return `<section class="ev-method"><div class="st-row"><h3>${t('第一层 · 基础模型','Layer 1 · Base learners')}</h3>
 ${select('tr-folds',t('折外预测','Out-of-fold predictions'),opts([2,3,4,5].map(k=>[k,k+t(' 折',' folds')]),cfg.folds||5))}</div>
 <div class="ev-bases">${M.keys.map(k=>`<label><input type="checkbox" data-base="${k}" ${yesAttr((cfg.base||defaults.base).includes(k))}>${e(name(k))}</label>`).join('')}</div>
 <small>${t('选择 2–6 种基础模型。每折独立填补、编码和筛选。第二层使用折外正类概率训练 L2 Logistic 回归，C 默认为 1，可启用调参。最终用完整开发集重训各基础模型。','Select 2 to 6 models. Preprocessing and selection are repeated per fold. The second layer fits L2 logistic regression with default C = 1 (tunable) to out-of-fold probabilities. Base models are refit on the full development set.')}</small></section>`
 if(tab==='moe'){
   const c=cfg.mixture||defaults.mixture
   return `<section class="ev-method st-moe"><div class="st-row"><h3>${t('Softmax 门控与 Logistic 专家','Softmax gate and logistic experts')}</h3><small>Σ wₖ(x) pₖ(x)</small></div>
   <div class="st-training">
    ${select('moe-count',t('专家数量','Experts'),opts([2,3,4,5,6].map(n=>[n,n]),c.experts))}
    ${inputNum('moe-l2',t('专家 L2 系数','Expert L2'),c.penalty)}
    ${inputNum('moe-gl2',t('门控 L2 系数','Gate L2'),c.gatePenalty)}
    ${select('moe-starts',t('随机初始值组数','Initialisations'),opts([1,2,3,4,5].map(n=>[n,n]),c.starts))}
    ${inputNum('moe-iter',t('最大迭代数','Max iterations'),c.maxIter)}
   </div>
   <details><summary>${t('指定门控变量（可选）','Restrict gate inputs (optional)')}</summary>
   <small>${t('不勾选时，门控使用全部入模变量。指定时请保留相应的基线预测变量，建议关闭单变量筛选。专家始终使用全部入模变量。','The gate uses all fitted predictors by default. Keep selected gate fields among the baseline predictors. Experts always use the full design.')}</small>
   <div class="ev-bases">${table.cols.filter(a=>!a.id&&!a.late&&a.unique>1).map(a=>`<label data-gate-slot="${a.i}"><input type="checkbox" data-gate-index="${a.i}" ${yesAttr(c.gateFields.includes(a.name))}>${e(a.name)}</label>`).join('')}</div></details>
   <small>${t('联合优化二分类混合对数似然，采用 L-BFGS 和 L2 正则。两个系数范围均为 0.0001–1，截距使用相应强度的 10%。仅在开发集内比较收敛的初始拟合。专家编号可互换，不能当作临床亚型。','Joint penalised Bernoulli likelihood with L-BFGS. Both L2 weights range from 0.0001 to 1, with 10% on intercepts. Converged initialisations are compared using development loss alone. Expert order can change and does not define clinical subtypes.')}</small>
   </section>`
 }
 if(tab==='deep')return `<section class="ev-method"><h3>${t('全连接神经网络 · 二分类','Dense neural network · Binary outcome')}</h3>
 <div class="st-training">
 ${inp('net-arch',t('隐藏层宽度','Hidden units'),n.layers.join(','),'text','maxlength="24"')}
 ${select('net-act',t('激活函数','Activation'),opts([['relu','ReLU'],['tanh','tanh']],n.activation))}
 ${inputNum('net-rate',t('学习率','Learning rate'),n.rate)}
 ${inputNum('net-drop','Dropout',n.dropout)}
 ${inputNum('net-epochs',t('最多轮次','Max epochs'),n.epochs)}
 ${inputNum('net-wait',t('早停耐心值','Patience'),n.patience)}
 ${inputNum('net-batch',t('批大小','Batch size'),n.batch)}
 </div><small>${t('用逗号分隔 2–4 层，每层 2–128 单元。Adam 优化二元交叉熵，开发集内部另留 20% 用于早停，再按选定轮次重训。小样本请与简单基线比较。','Enter 2 to 4 comma-separated layer widths of 2 to 128 units. Adam optimizes binary cross-entropy. A 20% split within development selects the epoch for a full refit. Compare with simple baselines in small samples.')}</small></section>`
 return ''
}
function trainingFields(){
 const {cols,rows}=table
 let cfg=table.config||{outcome:table.outcome,ident:table.ident,positive:table.positive,ratio:.25,seed:42,cut:.5,C:1,features:cols.filter(c=>c.unique>1&&!c.id&&!c.late&&c.i!==table.outcome&&(c.numeric||c.unique<=40)).map(c=>c.i).slice(0,60),cats:cols.filter(c=>!c.numeric).map(c=>c.i)}
 if(cfg.mode!==tab)cfg={...cfg,...studioOptions(tab)}
 const ordinary=tab==='fit'
 const modelOptions=ordinary?M.keys.map(k=>[k,V.method(k,en)]):[[tab,V.method(tab,en)]]
 $('#tr-setup').innerHTML=`<div class="st-training">
 ${select('tr-y',t('二分类结局','Binary outcome'),opts(cols.filter(c=>!c.id&&c.levels.length).map(c=>[c.i,c.name]),cfg.outcome))}
 ${select('tr-pos',t('正类','Positive'),opts(cols[cfg.outcome].levels.map(v=>[v,v]),cfg.positive))}
 ${select('tr-group',t('患者标识','Patient ID'),opts([[-1,t('每行一人','One person per row')],...cols.map(c=>[c.i,c.name])],cfg.ident))}
 ${select('tr-algo',t('主模型','Primary model'),opts(modelOptions,cfg.key))}
 ${inputNum('tr-ratio',t('留出比例 0.15–0.40','Test fraction 0.15–0.40'),cfg.ratio)}
 ${inputNum('tr-seed',t('随机种子','Random seed'),cfg.seed)}
 ${inputNum('tr-cut',t('预设阈值','Preset threshold'),cfg.cut)}
 ${inputNum('tr-C',t('正则化逆强度 C','Inverse penalty C'),cfg.C)}
 </div>${extraFields(cfg)}
 <div class="ev-plan">
 ${select('tr-plan',t('同时比较','Also fit'),opts([['one',t('仅主模型','Only primary')],['core',t('加 L2、LDA 与森林','Add L2, LDA and forest')],['linear',t('加入 7 种列线图模型','Add 7 additive models')],['all',t('加入全部 12 种基础算法','Add all 12 base models')]],cfg.plan))}
 ${inputNum('tr-top',t('单变量筛选，0 保留全部','Top predictors, 0 keeps all'),cfg.topK||0)}
 </div>
 <section class="ev-method ev-tuning"><label class="st-privacy"><input type="checkbox" id="tr-tune" ${yesAttr(cfg.tune?.enabled??params.get('tune')==='1')}><span><b>${t('自动调参','Automatic tuning')}</b> · ${t('仅优化主模型，保留独立测试集','Tune the primary model only and reserve the test set')}</span></label>
 <div id="tr-tuning-block"><div class="st-training">
 ${select('tr-strategy',t('搜索策略','Search'),opts([['random',t('随机搜索','Random search')],['grid',t('预设网格','Preset grid')]],cfg.tune?.strategy||'random'))}
 ${select('tr-metric',t('选择指标','Objective'),opts([['auc','AUROC ↑'],['brier','Brier ↓'],['ap','AP ↑']],cfg.tune?.metric||(tab==='moe'?'brier':'auc')))}
 ${select('tr-count',t('候选组数','Trials'),opts([3,5,8].map(n=>[n,n]),cfg.tune?.trials||(tab==='moe'?3:5)))}
 ${select('tr-inner',t('开发集内交叉验证','Development CV'),opts([3,4,5].map(n=>[n,n+t(' 折',' folds')]),cfg.tune?.folds||3))}
 </div><small id="tr-tune-help"></small><small>${t('首组为当前配置，每折重新拟合预处理与筛选。按折均值选择，平分优先保留靠前配置。仅在选定后用完整开发集重拟合并评估留出集。','The first trial uses your starting settings. Each fold fits preprocessing and screening anew. Mean score selects the winner, with earlier settings winning ties. Refit on development data before evaluating the test set.')}</small></div></section>
 <details class="ev-method-note"><summary>${t('算法设置与筛选原则','Estimator settings and screening')}</summary>
 <small>${t('比较时复用同一次划分，同一算法仅拟合一次。C 仅影响有惩罚的回归。弹性网的 L1 比例为 0.5，判别模型使用单位矩阵收缩，LDA 10%，QDA 20%。高斯朴素贝叶斯的方差平滑为 10⁻⁹。CART 最大深度 5，叶节点至少 5 条。两种森林均用 80 棵树，深度上限 7、叶节点至少 3 条。筛选按开发集内原始变量与二元结局的单变量关联排序。','The comparison uses one split and deduplicates algorithms. C applies to penalized regressions. Elastic net uses an L1 ratio of 0.5. LDA and QDA shrink towards identity by 10% and 20%. Gaussian NB has variance smoothing of 10⁻⁹. CART uses depth 5 and a minimum leaf size of 5. Both forests use 80 trees, depth 7 and minimum leaf size 3. Screening ranks original fields by association with the binary outcome in development data.')}</small></details>
 <div class="st-row"><h3 id="tr-rows"></h3>
 <button id="tr-all">${t('全选 / 清空','Select all / none')}</button></div>
 <div class="st-trainlist">${cols.map(c=>`<label data-col="${c.i}"><input type="checkbox" value="${c.i}" ${yesAttr(cfg.features.includes(c.i))}><span>${e(c.name)}</span><select aria-label="${e(c.name)}">${opts([['number',t('数值','Numeric')],['category',t('分类','Category')]],cfg.cats.includes(c.i)?'category':'number')}</select></label>`).join('')}</div>
 <label class="st-privacy"><input type="checkbox" id="tr-review"><span>${t('已核对去标识化、独立患者分组、结局和测量时点，排除了事后信息和标签代理。','I have checked de-identification, grouping, the outcome and timing, and excluded post-outcome fields and label proxies.')}</span></label>
 <div class="st-row"><small>${t('只在开发集拟合缺失值处理、标准化和独热编码。此处为单次内部留出。','Imputation, scaling and encoding use development data only. A single internal holdout is used.')}</small>
 <button class="st-main" id="tr-go">${t('训练并绘制','Fit and draw')}</button></div>`
 const fields=all('[data-col]')
 function read(){
   const extra=tab==='moe'?{mixture:{experts:+val('moe-count'),penalty:+val('moe-l2'),gatePenalty:+val('moe-gl2'),starts:+val('moe-starts'),maxIter:+val('moe-iter'),gateFields:all('[data-gate-index]:checked').filter(b=>!b.parentElement.hidden).map(b=>cols[+b.dataset.gateIndex].name)}}:tab==='stack'?{base:all('[data-base]:checked').map(b=>b.dataset.base),folds:+val('tr-folds')}:tab==='deep'?{network:{layers:val('net-arch').split(/[,，]/).map(Number),activation:val('net-act'),rate:+val('net-rate'),batch:+val('net-batch'),epochs:+val('net-epochs'),patience:+val('net-wait'),dropout:+val('net-drop')}}:{}
   return {...extra,tune:{enabled:$('#tr-tune').checked,strategy:val('tr-strategy'),metric:val('tr-metric'),trials:+val('tr-count'),folds:+val('tr-inner')},mode:tab,plan:val('tr-plan'),topK:+val('tr-top'),outcome:+val('tr-y'),positive:val('tr-pos'),ident:+val('tr-group'),key:val('tr-algo'),ratio:+val('tr-ratio'),seed:+val('tr-seed'),cut:+val('tr-cut'),C:+val('tr-C'),
    features:fields.filter(el=>!el.hidden&&el.querySelector('input').checked).map(el=>+el.dataset.col),cats:fields.filter(el=>el.querySelector('select').value==='category').map(el=>+el.dataset.col)}
 }
 function sync(){
   const key=val('tr-algo')
   $('#tr-tuning-block').hidden=!$('#tr-tune').checked
   $('#tr-tune-help').textContent=key==='moe'?t('在开发集交叉验证中搜索专家数和两项 L2 系数。每折单独拟合预处理与候选模型。','Vary the number of experts, gate and expert L2 penalties in development CV. Each fold refits preprocessing and candidates.'):key==='deep'?t('搜索学习率和 Dropout。每个训练折内另分早停集。','Vary learning rate and dropout, with an independent early-stopping subset inside each training fold.'):key==='stack'?t('搜索第二层正则强度。每个训练折内重新生成折外概率。','Vary the meta-learner C. Rebuild out-of-fold predictions inside each training fold.'):M.Ckeys.includes(key)?t('搜索逆正则强度 C，取值 0.01–100。','Search inverse penalty C from 0.01 to 100.'):['lda','qda'].includes(key)?t('搜索协方差收缩系数。','Search covariance shrinkage.'):key==='gaussian'?t('搜索方差平滑系数。','Search variance smoothing.'):key==='mle'?t('无惩罚模型没有可调参数，请取消勾选或换用其他模型。','No penalty to tune for this method. Turn tuning off or select another model.'):t('搜索树深与叶节点最小样本数。','Search tree depth and minimum leaf size.')
   const y=+val('tr-y'),id=+val('tr-group')
   for(const el of fields){
      const c=cols[+el.dataset.col]
      el.hidden=c.id||c.late||c.unique<=1||c.i===y||c.i===id
   }
   if(tab==='moe')for(const a of all('[data-gate-slot]')){
     const z=fields.find(el=>el.dataset.col===a.dataset.gateSlot)
     a.hidden=!z||z.hidden||!z.querySelector('input').checked
     if(a.hidden)a.querySelector('input').checked=false
   }
   const positives=rows.reduce((n,r)=>n+(r[y]===val('tr-pos')?1:0),0)
   table.config=read()
   $('#tr-rows').textContent=t('正类 '+positives+' / '+(rows.length-cols[y].missing)+'　·　已选 '+table.config.features.length+' 项','Events '+positives+' / '+(rows.length-cols[y].missing)+' · '+table.config.features.length+' predictors')
 }
 $('#tr-y').onchange=()=>{
   const c=cols[+val('tr-y')]
   $('#tr-pos').innerHTML=opts(c.levels.map(v=>[v,v]),c.levels.find(v=>T.yes.test(v))||c.levels[1])
   sync()
 }
 $('#tr-setup').oninput=ev=>{
   if(ev.target.id!=='tr-review'){$('#tr-review').checked=false;hideDraft();training=null;$('#tr-verified').replaceChildren();sync()}
 }
 $('#tr-all').onclick=()=>{
   const select=!fields.some(el=>!el.hidden&&el.querySelector('input').checked)
   fields.forEach(el=>{el.querySelector('input').checked=select&&!el.hidden})
   $('#tr-review').checked=false;hideDraft();training=null;$('#tr-verified').replaceChildren();sync()
 }
 sync()
 function report(){
   if(!training)return
   V.render($('#tr-verified'),training,en,options,k=>{
      const entry=training.results.find(r=>r.key===k)
      if(!entry)return
      training.selected=k
      use('browser','',entry.spec,{...options,title:'',panels:[],endpoint:'',population:'',horizon:'',timing:'',citation:'',description:''});report()
   })
 }
 report()
 $('#tr-go').onclick=guard(async()=>{
   if(!$('#tr-review').checked)throw Error(t('请核对正类、时点和患者分组。','Confirm the outcome definition, timing and patient grouping.'))
   if(!val('tr-top')||(tab==='deep'&&!val('net-drop')))throw Error(t('请填完筛选与网络参数。','Complete all parameters.'))
   if(!val('tr-seed'))throw Error(t('请指定随机种子。','Choose a seed.'))
   const button=$('#tr-go');training=null;$('#tr-verified').replaceChildren()
   busy=true;button.disabled=true;hideDraft()
   status(t('正在浏览器内训练…','Fitting in this browser…'),true)
   all('#tr-setup input,#tr-setup select,#tr-all,#tr-file,#tr-sample,#language').forEach(el=>el.disabled=true)
   try{
     const msg={table,params:read()}
     const r=typeof Worker==='undefined'?T.train(table,msg.params):await new Promise((resolve,reject)=>{
       const worker=new Worker(new URL('train.js?v=e0e05098b7eaa4',here))
       const timer=setTimeout(()=>{worker.terminate();reject(Error(t('计算超时。','Training timed out.')))},msg.params.tune.enabled?600000:180000)
       function end(){clearTimeout(timer);worker.terminate()}
       worker.onmessage=ev=>{if(ev.data.tuneProgress){const [i,n,f,k]=ev.data.tuneProgress;status(t('调参组 ','Trial ')+i+' / '+n+t('　验证折 ',' · Fold ')+f+' / '+k,true);return}end();ev.data.error?reject(Error(ev.data.error)):resolve(ev.data)}
       worker.onerror=()=>{end();reject(Error(t('无法启动浏览器内训练，请核对站点访问方式。','The browser could not start training.')))}
       worker.postMessage(msg)
     })
     if(!button.isConnected)return
     use('browser','',r.spec);training=r.review;report()
     globalThis.LabAudit?.record?.('clinical/fit',msg.params,{rows:table?.length})
     $('#tr-verified').scrollIntoView({block:'start'})
   }finally{
      busy=false;button.disabled=false
      all('#tr-setup input,#tr-setup select,#tr-all,#tr-file,#tr-sample,#language').forEach(el=>el.disabled=false)
   }
 })
}

function bindings(){
 const L=ResearchLayouts
 let rows=(options.panels||[]).map(q=>({...q}))
 const primary={spec,...L.metadata(options)}
 const dialog=pop(t('绑定结局与时间窗','Bind outcomes and horizons'),`<p>${t('以当前模型的输入表单为准，每一行使用独立拟合的模型。支持模型所需字段是主表单的子集，按原字段名、类型、单位和类别集合校验。','Use the current model’s input fields. Each row is a separate fit. A subset of fields is allowed. Names, types, units and category sets must match.')}</p>
   <div class="st-actions st-spaced"><input id="cv-more" accept=".json" type="file" multiple hidden><button id="cv-files">${t('添加模型 JSON','Add model JSON')}</button>
   ${kind==='demo'?`<button id="cv-peers">${t('添加同队列的对照模型','Add same-cohort models')}</button>`:''}</div>
   <p id="cv-feedback" role="status"></p><div id="cv-rows"></div>
   <label class="st-privacy"><input type="checkbox" id="cv-same"><span>${t('我已核对各模型的人群、指标定义、测量时点、原始单位、类别含义及结局时间窗。','I verified populations, predictor definitions, measurement timing, units, coding and outcome horizons across models.')}</span></label>
   <p class="st-mute">${t('公开示例只有同期标签，不能据此推算未来。自有模型的多个时点需分别训练。结局不求和，独立训练的估计可能不单调。请勿填入患者信息。','Public UCI examples have contemporaneous labels. Each horizon requires its own fit. Estimates are not additive or necessarily monotonic. Do not enter personal information.')}</p>
   <div class="st-footer"><button id="cv-dismiss">${t('取消','Cancel')}</button><button class="st-main" id="cv-apply">${t('应用并查看看板','Apply and inspect')}</button></div>`)
 const feedback=(msg='')=>{$('#cv-feedback').textContent=msg}
 const pull=()=>[primary,...rows].forEach((r,i)=>{
    for(const k of ['endpoint','horizon','timing'])r[k]=$('#cv-'+k+'-'+i).value.trim()
 })
 function paint(){
   $('#cv-same').checked=false
   $('#cv-rows').innerHTML=[primary,...rows].map((r,i)=>`<section class="cv-binding"><div class="st-row"><b>${i+1}　${e(en?r.spec.methodEN:r.spec.method)} · ${e(r.spec.target)} = ${e(r.spec.positive)}</b>
       ${i?`<button type="button" data-dropmodel="${i-1}">${t('移除','Remove')}</button>`:`<small>${t('主表单','Primary form')}</small>`}</div><small>${r.spec.features.length} ${t('个字段','inputs')} · ${e(r.spec.revision||r.spec.algorithm)}</small>
       <div class="cv-binding-labels">${inp('cv-endpoint-'+i,t('结局或模型标签','Outcome or label'),r.endpoint||'','text',`maxlength="96" placeholder="${e(r.spec.target)}"`)}
       ${inp('cv-timing-'+i,t('预测时点','Index time'),r.timing||'','text','maxlength="96"')}
       ${inp('cv-horizon-'+i,t('结局时间窗','Horizon'),r.horizon||'','text','maxlength="96"')}</div></section>`).join('')
   all('[data-dropmodel]').forEach(a=>a.onclick=()=>{pull();rows.splice(+a.dataset.dropmodel,1);paint()})
 }
 const append=async fn=>{
    try{
      pull();feedback(t('正在核对模型…','Checking models…'))
      const added=await fn()
      const next=[...rows,...added]
      if(next.length>5)throw Error(t('最多绑定 5 个附加模型。','Attach at most five additional models.'))
      const keys=new Set()
      for(const r of [primary,...next]){
        const sig=JSON.stringify(E.packageData(r.spec,{}).spec)
        if(keys.has(sig))throw Error(t('同一模型重复，不能用相同参数冒充新的时间窗。','Duplicate fit. A new horizon requires a separately fitted model.'))
        keys.add(sig)
      }
      L.checkPanel(spec,next)
      const total=JSON.stringify(next).length+JSON.stringify(primary).length
      if(total>12000000)throw Error(t('合并模型超过 12 MB，请减少模型。','Combined models exceed 12 MB.'))
      rows=next;paint();feedback(t('字段结构一致。请继续核查临床含义。','Field structure matches. Verify clinical definitions.'))
    }catch(x){feedback(x.message)}
 }
 $('#cv-files').onclick=()=>$('#cv-more').click()
 $('#cv-more').onchange=async ev=>{
   const files=[...ev.target.files];ev.target.value=''
   if(!files.length)return
   await append(async()=>{
    if(files.length>5||files.reduce((n,f)=>n+f.size,0)>15000000)throw Error(t('一次至多 5 份模型，共 15 MB。','Choose up to five models totalling 15 MB.'))
    return Promise.all(files.map(async f=>{
      const data=JSON.parse(await f.text())
      const obj=E.packageData(data.spec||data,{})
      return {spec:obj.spec,...L.metadata(data.options||{})}
    }))
   })
 }
 if($('#cv-peers'))$('#cv-peers').onclick=()=>append(async()=>{
   const ds=ref.split('_')[0]
   const ids=['logistic','forest','mlp'].map(k=>ds+'_'+k).filter(k=>k!==ref)
   const fits=await Promise.all(ids.map(k=>json(libraryPath(k))))
   return fits.map(q=>({spec:E.packageData(q,{}).spec}))
 })
 $('#cv-dismiss').onclick=()=>dialog.close()
 $('#cv-apply').onclick=()=>{
   try{
     pull()
     if(rows.length&&!$('#cv-same').checked)throw Error(t('请先复核字段含义和时间窗。','Verify field meanings and timelines.'))
     const missing=[primary,...rows].filter(x=>!x.horizon)
     if(rows.some(a=>a.spec.target!==spec.target)&&missing.length)throw Error(t('结局不同，请为每个模型注明时间窗。同期标签请填写“同期”。','Specify each horizon for distinct outcomes. Use “concurrent” for a same-time label.'))
     L.checkPanel(spec,rows)
     options={...options,...L.metadata(primary),panels:rows,layout:'outcomes'}
     mounted=C.start(calc,spec,options,mounted.values);syncPage();dialog.close()
   }catch(x){feedback(x.message)}
 }
 paint()
}

function deliver(){
 if(!spec||calc.hidden||busy)return
 const opts=E.packageData(spec,options)
 const local=inApp&&!options.panels?.length&&['run','bench','demo','manual','site','browser'].includes(kind)
 const dialog=pop(t('导出与部署','Export and deploy'),`
 <div class="st-headline"><h3>${e(options.title||t('二分类研究计算器','Binary research calculator'))}</h3>
 <small>${e(en?spec.methodEN:spec.method)} · ${spec.features.length} ${t('个变量','predictors')} · ${e(ResearchLayouts.names(en,!!S.ruler(spec))[ResearchLayouts.ids.indexOf(ResearchLayouts.cleanKey(options.layout))])} · ${e(spec.revision||t('本页生成','Built in this page'))}</small></div>
 <div class="st-step"><div><h3>${t('独立网页','Standalone calculator')}</h3><small>${t('双击 HTML 即可离线运行，中英文切换和图形导出均保留。','Open the HTML file offline. It includes both languages and figure exports.')}</small></div><button id="st-html" class="st-main">${t('下载 HTML','Download HTML')}</button></div>
 <div class="st-step"><div><h3>${t('静态站点包','Static site package')}</h3><small>${t('ZIP 包含首页、错误页和响应头配置。支持 Cloudflare Pages 直接上传。','ZIP includes the homepage, 404 page and response headers for Cloudflare Pages Direct Upload.')}</small></div><button id="st-zip">${t('下载 Pages ZIP','Download Pages ZIP')}</button></div>
 <div class="st-step"><div><h3>GitHub Pages</h3><small>${t('解压后将目录内容放入独立仓库根目录，发布 main 分支的根路径。包含 .nojekyll，模型只在浏览器运行。','Extract to a dedicated repository root and publish the main branch from its root. Includes .nojekyll. The calculator runs locally in the browser.')}</small></div><button id="st-gh">${t('下载 GitHub ZIP','Download GitHub ZIP')}</button></div>
 <div class="st-step"><div><h3>${t('模型配置','Model configuration')}</h3><small>${t('保留拟合参数、字段范围、标签和配色，供本页再次导入。','Keep fitted parameters, ranges, labels and colours for reimport.')}</small></div><button id="st-config">${t('保存 JSON','Save JSON')}</button></div>
 <div class="st-mute st-spaced">${t('发布包不含病例表、当前试算输入、逐例结果或 Python 模型文件。网页源码可以查看字段原名、类别、范围、填补值和拟合参数。请先核查授权与披露风险。','Files omit case rows, current inputs, row-level results and Python objects. The source reveals field names, levels, ranges, imputation values and fitted parameters. Check permission and disclosure risk.')}</div>
 ${local?`<div class="st-headline"><h3>${t('本机发布','Publish on this computer')}</h3>
 <small>${t('创建独立网页地址。仅在本机服务运行时有效，可随时撤下。本机发布记录单独保存。','Create a separate local URL. The service must be running. Local publications are saved separately and can be removed.')}</small>
 <label class="st-privacy"><input id="st-reviewed" type="checkbox"><span>${t('我已核对模型版本、字段原名、单位、参考值和使用权限，仅在本机保存研究版。','I have reviewed the version, original names, units, defaults and permission to publish locally.')}</span></label>
 <button class="st-main" id="st-local-save">${t('生成本机网址','Create local URL')}</button></div><div id="st-current-site"></div>`:''}
 <div id="st-delivery" role="status" hidden class="st-result"></div>
 ${inApp?`<details id="st-sites" class="st-rows"><summary>${t('管理本机网址和独立公网发布','Manage local URLs and publish to Cloudflare')}</summary><div id="st-site-list"></div></details>`:''}
 <details class="st-rows"><summary>${t('如何部署到独立网站','How to deploy a separate site')}</summary>
 <ol><li>${t('下载 Pages ZIP。在 Cloudflare 的 Workers & Pages 中创建新的 Pages 项目，选择直接上传。','Download Pages ZIP. In Workers & Pages, create a new Pages project with Direct Upload.')}</li>
 <li>${t('为计算器单独命名，上传 ZIP 并发布。在新地址用参考值复算。','Choose a dedicated name, upload the ZIP and deploy. Verify the reference predictions at the new URL.')}</li>
 <li>${t('本机版可通过 Wrangler 创建独立项目并部署。请先在终端完成授权。','The desktop edition can create and deploy a dedicated project using Wrangler. Sign in through your terminal first.')} <code>npx wrangler@4 login</code></li></ol>
 <a href="https://developers.cloudflare.com/pages/get-started/direct-upload/" target="_blank" rel="noreferrer">Cloudflare Pages · Direct Upload ↗</a></details>`)
 const message=(s,fail=false)=>{
   const cell=$('#st-delivery')
   if(!cell||!dialog.open)return
   cell.textContent=s;cell.hidden=!s;cell.classList.toggle('err',fail)
   if(s)cell.scrollIntoView({block:'nearest'})
 }
 async function act(button,fn){
   if(button.disabled)return
   button.disabled=true
   try{message(t('正在处理…','Working…'));await fn()}catch(ex){message(ex.message,true)}finally{button.disabled=false}
 }
 async function save(format){
   if(format==='json'){
      C.download(new Blob([JSON.stringify(opts,null,2)],{type:'application/json'}),'researchlab-model.json')
   }else{
      const html=await E.makeHTML(opts,await E.source())
      const file=format==='html'?new Blob([html],{type:'text/html;charset=utf-8'}):format==='github'?E.github(html):E.site(html)
      C.download(file,format==='html'?'research-calculator.html':format==='github'?'research-calculator-github.zip':'research-calculator-pages.zip')
   }
   message(t('已生成文件。发布前请用相同输入核对结果。','File generated. Recheck predictions with identical inputs before publishing.'))
 }
 for(const [id,fmt] of [['st-html','html'],['st-zip','zip'],['st-gh','github'],['st-config','json']]){
   const b=$('#'+id);b.onclick=()=>act(b,()=>save(fmt))
 }
 if(!inApp)return
 const sitesBlock=$('#st-sites'),list=$('#st-site-list')
 async function previous(){
   const {sites,wrangler}=await json('/api/scorecard/sites')
   list.innerHTML=`<p class="st-spaced">${t('公网发布将计算器的参数和页面传到 Cloudflare，并创建一个全新公开项目。撤下本机地址不会移除线上项目。','Publishing sends the page and fitted parameters to Cloudflare and creates a new public project. Removing a local link does not delete a cloud deployment.')}</p>
   ${wrangler?'':'<p>'+t('尚未安装 Wrangler 4，可用 Pages ZIP 直接上传。','Install Wrangler 4 or use the direct upload ZIP.')+'</p>'}
   ${sites.length?sites.map((q,i)=>`<div class="st-site"><div class="st-row"><strong>${e(q.title)}</strong><small>${e(q.created.slice(0,16).replace('T',' '))} UTC</small></div>
   <div class="st-actions st-spaced"><a href="${e(q.path)}" rel="noreferrer" target="_blank">${t('本机试算','Open local site')} ↗</a>
   ${q.published?`<a href="${e(q.published)}" target="_blank" rel="noreferrer">${t('访问独立站','Open cloud site')} ↗</a>`:wrangler?`<button data-ask="${i}">${t('部署到 Cloudflare','Deploy to Cloudflare')}</button>`:''}
   <button class="st-danger" data-remove="${i}">${t('撤下本机网址','Remove local URL')}</button></div>
   <div id="st-ask-${i}" hidden></div></div>`).join(''):'<p>'+t('还没有本机发布记录。','No local publications yet.')+'</p>'}`
   all('#st-popup [data-remove]').forEach(btn=>btn.onclick=()=>act(btn,async()=>{
     const s=sites[+btn.dataset.remove]
     if(!confirm(t('撤下这个本机网址并删除其本机发布副本？已下载文件和线上版本将保留。','Remove this URL and its local publication? Downloads and cloud copies will remain.'))){message('');return}
     await json('/api/scorecard/sites/'+s.key+'/remove',{confirm:s.key})
     if($('#st-current-site'))$('#st-current-site').replaceChildren()
     await previous();message(t('本机网址已撤下。','Local publication removed.'))
   }))
   all('#st-popup [data-ask]').forEach(btn=>btn.onclick=()=>{
     const i=+btn.dataset.ask,s=sites[i],panel=$('#st-ask-'+i)
     panel.hidden=!panel.hidden
     if(panel.hidden)return
     panel.innerHTML=`<p><b>${t('全新公开项目','New public project')}</b>　<code>${e(s.project)}</code></p>
       <p>${t('使用当前 Wrangler 账号。页面将公开字段名称、参考范围与模型参数。请先确认没有敏感信息或受限数据。','Uses the active Wrangler account. The site will reveal field names, reference ranges and model parameters. Check for sensitive or restricted content.')}</p>
       <label class="st-privacy"><input type="checkbox"><span>${t('我有权限将此版本公开发布到上述独立项目。','I am authorized to publish this version to the named public project.')}</span></label>
       <button class="st-main" disabled>${t('确认公开发布','Confirm public deployment')}</button>`
     const go=panel.querySelector('button'),check=panel.querySelector('input')
     check.onchange=()=>go.disabled=!check.checked
     go.onclick=()=>act(go,async()=>{
       if(!check.checked)return
       const b=await json('/api/scorecard/sites/'+s.key+'/deploy',{confirm:s.project,public:true,revision:s.revision})
       await previous();message(t('发布成功。','Deployed. ')+b.published)
     })
   })
 }
 sitesBlock.ontoggle=()=>{if(sitesBlock.open)previous().catch(err=>message(err.message,true))}
 if(!local)return
 const localButton=$('#st-local-save')
 localButton.onclick=()=>act(localButton,async()=>{
   if(!$('#st-reviewed').checked)throw Error(t('请先完成本机发布核对。','Review the local publication first.'))
   const req={kind,ref,review:true,options:opts.options,revision:spec.revision}
   if(kind==='manual'||kind==='browser')req.manual=opts.spec
   const x=await json('/api/scorecard/sites',req)
   $('#st-current-site').innerHTML=`<div class="st-result"><a rel="noreferrer" target="_blank" href="${e(x.path)}">${e(new URL(x.path,location.href).href)} ↗</a></div>`
   $('#st-reviewed').checked=false
   message(t('已生成独立本机网址。可在下方管理或另行发布到 Cloudflare。','Local URL created. Manage it below or publish separately to Cloudflare.'))
   if(sitesBlock.open)await previous()
 })
}
function switchLanguage(){
 if(busy)return
 if(tab==='manual')readManual()
 const prior=mounted?.values,hidden=calc.hidden
 en=!en;options.en=en
 try{localStorage.setItem('rl-full-lang',linkLang())}catch{}
 renderChrome();syncPage()
 if(spec)mounted=C.start(calc,spec,options,prior)
 if(hidden)hideDraft()
}
try{
 methods=await json(new URL('catalog.json',here))
 let initialKind='demo',initial=params.get('model')||'heart_logistic'
 if(inApp){
   try{recent=(await json('/api/history')).filter(x=>x.agent==='clinical')}catch{}
   for(const mode of ['run','bench','site'])if(params.has(mode)){
      initialKind=mode;initial=params.get(mode);tab='saved';break
   }
 }
 kind=initialKind;ref=initial
 if(params.get('example')==='outcomes')tab='portfolio'
 if(params.get('new')==='manual'){tab='manual';params.delete('new')}
 if(trainingTab(params.get('new'))){tab=params.get('new');params.delete('new')}
 if(handoff?.fit)tab='current'
 if(previousLink)tab='import'
 renderChrome()
 $('#language').onclick=switchLanguage
 if(tab==='current')use(handoff.mode,'',handoff.fit)
 else if(previousLink){
   hideDraft();syncPage()
   status(t('这个旧链接没有携带模型。可以选择已保存的配置 JSON，或切换到表格建模重新训练。原分析仍打开时，可在结果页直接进入计算器。','This old link contains no model. Import a saved JSON configuration, fit a table, or use the calculator from the results page if it is still open.'))
 }
 else if(tab==='portfolio')await portfolio()
 else if(tab==='manual'||trainingTab(tab)){
   const token=location.hash.match(/^#cohort-([0-9a-f]{32})$/)?.[1]
   if((token||handoff?.sample)&&trainingTab(tab)){
      const ch=!handoff?.sample&&typeof BroadcastChannel==='function'?new BroadcastChannel('rl-clinic-'+token):null
      try{
        const sample=handoff?.sample||await new Promise((ok,reject)=>{
          if(!ch)return reject(Error(t('旧链接不含数据，请直接选择表格。','Old link has no cohort. Choose your file.')))
          const timer=setTimeout(()=>reject(Error(t('队列传输超时，请返回临床研究重新打开。','Reopen this tab from Clinical studies.'))),26000)
          ch.onmessage=evt=>{clearTimeout(timer);ok(evt.data)}
          ch.postMessage('ready')
        })
        table=T.parse(sample.csv)
        const y=table.cols.find(c=>c.name===sample.y),id=table.cols.find(c=>c.name===sample.id)
        if(y?.levels?.length===2){
           table.outcome=y.i;table.positive=y.levels.includes('1')?'1':y.levels[1]
           table.ident=id?.i??-1
           for(const col of table.cols)if(sample.cats.includes(col.name))col.numeric=false
        }
        if(!handoff)history.replaceState(null,'',location.pathname+location.search)
        trainingFields()
        status(t('已载入临床研究队列，共 '+table.rows.length+' 行。请复核结局和预测时点。','Shared cohort loaded, '+table.rows.length+' rows. Review outcome and prediction timing.'))
      }finally{ch?.close()}
   }
   hideDraft();syncPage()
 }
 else await load(initialKind,initial)
 host?.studioReady(window)
}catch(error){if(host)host.studioReady(window,error.message);else if($('#st-status'))status(error.message);else store.textContent=error.message}
})()

