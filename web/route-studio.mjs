import {english,t,h,items,sha,slug,styleSheet,save,useButtons,listenWhileMounted} from './labkit.mjs?v=e268544052fa96'
import {sendTo,packageFigure} from './handoffs.mjs?v=e268544052fa96'
import {buildStudy,example,studies} from './roadmap-plan.mjs?v=e268544052fa96'
import {manuscript} from './manuscript-reader.mjs?v=e268544052fa96'
import {loadPanel} from './figure-files.mjs?v=e268544052fa96'
import {baseStyle,loadPlates,plateScene,draftFor,plateSvg,plateUrl,familyOf,plateGroup,plateKey,getName,thumbnail,levelLabel,rankPlates} from './route-plates.mjs?v=e268544052fa96'

let memory
const lang=()=>english()?'en':'zh'
const groups=()=>[['V',t('编号版 01–17','Numbered 01–17')],['X',t('基金申报','Grant designs')],['S',t('专题设计','Special studies')],['Y',t('经典流程','Classic workflows')]]
const samples=()=>[['heart',t('四中心心脏病队列','Four heart disease cohorts')],['prediction',t('多中心临床预测','Clinical prediction')],['omics',t('GEO 表达谱','GEO expression data')],['review',t('系统综述与 Meta','Systematic review')],['spatial',t('单细胞与空间分析','Spatial and single-cell')],['burden',t('卒中疾病负担','Stroke burden')],['outline',t('分支提纲示例','Branching outline')]]
const icons={
 upload:'M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4M12 15V3m-5 5 5-5 5 5',
 down:'M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4M12 3v12m-5-5 5 5 5-5',
 back:'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 0 12',next:'m16 5 5 5-5 5m5-5H10a6 6 0 0 0 0 12',
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 fit:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6M8 8h8v8H8z',expand:'M14 3h7v7M21 3l-7 7M3 14v7h7M3 21l7-7',
 close:'M5 5l14 14M5 19 19 5',plus:'M5 12h14m-7-7v14',minus:'M5 12h14',arrow:'M4 12h16m-6-6 6 6-6 6',
 paste:'M7 5H4v16h16V5h-3 M8 3h8v5H8z M8 12h8M8 16h7',edit:'m4 15 12-12 5 5L9 20l-6 1z M13 6l5 5',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',print:'M7 7V3h10v4M6 17H3V9h18v8h-3M7 14h10v7H7z'
}
const ic=k=>`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65" aria-hidden="true"><path d="${icons[k]}"/></svg>`
const on=x=>'aria-pressed="'+!!x+'"'
const button=(a,text,v='',cls='',more='')=>`<button type="button" class="${cls}" data-act="${a}" data-v="${h(v)}" ${more}>${text}</button>`
const tool=(act,icon,label,val='')=>button(act,ic(icon),val,'rp-icon',`title="${h(label)}" aria-label="${h(label)}"`)
const fileButton=(id,label,accept,cls='')=>`<label class="rp-file ${cls}">${label}<input type="file" name="${id}" aria-label="${h(label.replace(/<[^>]+>/g,''))}" accept="${accept}"></label>`
const select=(id,label,values,active)=>`<label class="rp-field"><span>${h(label)}</span><select name="${id}">${items(values,active)}</select></label>`
const quickCopy=s=>({...s,style:{...s.style},edits:structuredClone(s.edits)})
const sampleSession=k=>{
 const input=example(k,lang())
 return {sample:k,study:buildStudy(input,{lang:lang()}),input,raw:input.pages.join('\n\n')}
}
function deepKey(plates){
 const [,category,raw]=location.hash.split('/')
 if(!['visio','word'].includes(category))return ''
 const id=/^\d{1,2}$/.test(raw||'')?(category==='visio'?'V':'W')+raw.padStart(2,'0'):String(raw||'').toUpperCase()
 return plates.some(p=>p.id===id&&familyOf(p)===category)?id:category==='word'?'W03':'V15'
}
const put=async input=>({input,study:buildStudy(input,{lang:lang()}),raw:input.pages.join('\n\n')})
export async function mountOriginals(main,ctx,incoming){
 styleSheet('route-studio')
 main.innerHTML=`<section class="rp-studio" translate="no"><div class="rp-pending">${t('正在读取 Word 与 Visio 线框…','Loading Word and Visio layouts…')}</div></section>`
 const root=main.firstChild,$=q=>root.querySelector(q),all=q=>Array.from(root.querySelectorAll(q))
 let plates,suggestion
 try{plates=await loadPlates()}catch(e){
   root.innerHTML=`<p role="alert">${h(e.message)}</p>${button('retry',t('重新载入','Reload'))} <a href="#roadmap/free">${t('自由编排','Free layout')}</a>`
   root.querySelector('button').onclick=()=>mountOriginals(main,ctx,incoming)
   return
 }
 if(!root.isConnected)return
 const pick=id=>plates.find(p=>p.id===id)
 const deep=deepKey(plates)
 let state=memory?{...memory}:{...sampleSession('heart'),key:'V15',style:baseStyle(),edits:{},empty:false}
 if(deep)state.key=deep
 let tab='library',group=plateKey(pick(state.key)),search='',active='',draft,scene,zoom=1,notice='',warning='',busy=false,raw=state.raw||'',kind='auto',direct=true,modal='',typing='',filter='',pending=null
 const undo=[],redo=[],plate=()=>pick(state.key),edits=()=>state.edits[state.key]||{}
 const keep=()=>{memory=state}
 const snapshot=()=>{
  undo.push(quickCopy(state));if(undo.length>36)undo.shift()
  redo.length=0;typing=''
 }
 const describe=()=>getName(plate())+' · '+plate().id
 function updateUrl(){
  if(/^#roadmap(?:\/|$)/.test(location.hash)&&location.hash!==plateUrl(plate()))history.replaceState(history.state,'',plateUrl(plate()))
 }
 function setStudy(info,remember=true){
  if(remember)snapshot()
  state={...state,edits:{},empty:false,sample:'',raw:'',input:null,...info}
  raw=state.raw||'';active='';zoom=1;filter='';group=plateKey(plate());search='';typing='';keep()
 }
 function stamp(){
   const bar=$('.rp-status')
   if(!bar)return
   bar.textContent=warning||notice
   bar.classList.toggle('rp-error',!!warning)
   bar.hidden=!bar.textContent
   const e=$('.rp-modal-status');if(e){e.textContent=warning||notice;e.hidden=!e.textContent}
 }
 function message(text,err=false){notice=err?'':text;warning=err?text:'';stamp()}
 async function run(action){
   if(busy)return
   busy=true;root.setAttribute('aria-busy','true')
   message(t('处理中…','Working…'))
   try{await action();if(notice===t('处理中…','Working…'))message('')}
   catch(e){message(e?.message||String(e),true)}
   finally{busy=false;root.removeAttribute('aria-busy')}
 }
 const readInput=async(file,question='')=>{
  const source=await manuscript(file)
  if(!source.pages.some(p=>p.trim()))throw Error(t('未读到文字，请粘贴提纲或提供含文字层的文件。','No text layer. Paste an outline or choose a searchable file.'))
  return {name:source.source,pages:source.pages,question,sourceKind:file.name.split('.').at(-1).toLowerCase(),hash:source.hash}
 }
 async function openFile(file){
  if(file.size>60*1024*1024)throw Error(t('文件超过 60 MB。','File exceeds 60 MB.'))
  const bytes=new Uint8Array(await file.arrayBuffer())
  if(/\.zip$/i.test(file.name)){
   const {restorePlateBundle}=await import('./route-office.mjs?v=e268544052fa96')
   const data=await restorePlateBundle(bytes,plates)
   if(data){setStudy(data);updateUrl();return}
  }
  const {restoreBundle}=await import('./roadmap-export.mjs?v=e268544052fa96')
  const study=await restoreBundle(bytes)
  setStudy({study})
 }
 async function handoff(a){
  if(a.diagramSession){
   const old=JSON.stringify(state.study.stages)===JSON.stringify(a.diagramSession.study.stages)&&state.study.title===a.diagramSession.study.title
   if(old){state={...state,...a.diagramSession};raw=state.raw}
   else setStudy(a.diagramSession)
   return
  }
  const fig=a.file&&/\.(jpe?g|png|svg)$/i.test(a.file.name)
  if(a.file&&!fig){
   if(/\.(json|zip)$/i.test(a.file.name))return await openFile(a.file)
   return setStudy(await put(await readInput(a.file,a.question||'')))
  }
  const project=a.project||{}
  const text=a.text||[project.title||a.question||a.label,project.question,project.methods,project.results,project.takeaway].filter(Boolean).join('\n')
  if(!text&&!fig)return
  const result=await put({name:a.source||a.file?.name||t('研究方案','Research plan'),project,pages:[text||a.label||t('研究图稿','Study figure')],question:a.question||'',sourceKind:'handoff'})
  if(fig)result.study.figure=await loadPanel(a.file,a.label,a)
  setStudy(result)
 }
 if(incoming)try{await handoff(incoming)}catch(e){warning=e.message}
 if(!root.isConnected)return
 if(state.sample&&state.study.lang!==lang())state={...state,...sampleSession(state.sample)}
 const rootGroups=()=>[['V',t('Visio','Visio'),plates.filter(p=>familyOf(p)==='visio').length],['W','Word',plates.filter(p=>familyOf(p)==='word').length]]
 const groupTabs=()=>rootGroups().map(([v,n,count])=>button('family',n+' <small>'+count+'</small>',v,'',on((v==='W')===(group==='W')))).join('')
 const subTabs=()=>group==='W'?'':groups().map(([key,s])=>button('group',s,key,'',on(group===key))).join('')
 function matching(){
   const s=search.replace(/\s/g,'').toLowerCase()
   const chosen=plates.filter(p=>s?[p.id,p.source,plateGroup(p),familyOf(p),...p.name].join('').replace(/\s/g,'').toLowerCase().includes(s):plateKey(p)===group)
   if(!s&&chosen.some(a=>a.id===state.key)){
     const pinned={V:'V15 V03 V02 V17 V07 V14',W:'W03 W14 W22 W10 W23 W02',X:'X09 X08',S:'X14 X10',Y:'Y03 Y04'}[group].split(' ')
     const ordered=[...new Set([state.key,...pinned,...chosen.map(p=>p.id)])]
     return ordered.map(pick)
   }
   return chosen
 }
 const cards=()=>matching().map(p=>button('pick',`<span class="rp-thumb">${thumbnail(p)}</span><span class="rp-caption"><b>${p.id}</b>${h(getName(p))}</span>`,p.id,'rp-card',on(p.id===state.key)+' title="'+h(p.source)+'"')).join('')||`<p class="rp-note">${t('没有匹配的模板。试试 V15 或 W03。','No matching template. Try V15 or W03.')}</p>`
 const library=()=>`<div class="rp-family">${groupTabs()}</div><div class="rp-groups">${subTabs()}</div><div class="rp-query">${ic('search')}<input name="lookup" type="search" autocomplete="off" value="${h(search)}" placeholder="${t('查编号、文件名或结构','Filter by ID, file or structure')}" aria-label="${t('搜索全部模板','Search all templates')}"></div><div class="rp-gallery">${cards()}</div>`
 const sourcePanel=()=>`<div class="rp-body">
  <div class="rp-row"><strong>${t('研究方案','Research plan')}</strong>${button('clear',t('清空输入','Clear'),'','rp-link')}</div>
  <textarea name="plan" rows="8" maxlength="3000000" aria-label="${t('研究方案或提纲','Study plan or outline')}" placeholder="${t('第一行写课题名称，随后逐行列出阶段。','Title, then one numbered stage per line.')}">${h(raw)}</textarea>
  <div class="rp-row">${fileButton('protocol',ic('upload')+t('选择文件','Choose file'),'.pdf,.docx,.pptx,.txt,.md','rp-link')}<small>DOCX / PPTX / PDF / TXT</small></div>
  <details class="rp-details"><summary>${t('怎样写并行分支？','How to specify branches')}</summary><p>${t('开头使用序号，冒号后填写任务，用竖线分隔并行步骤。最多 12 个阶段，每个阶段 4 项。','Use numbered steps and separate parallel tasks with |. Up to 12 stages with 4 tasks each.')}</p><pre>${t('1. 数据准备：中心一 | 中心二\\n2. 统一字段与单位\\n3. 统计分析：分层 | 汇总','1. Intake: Site A | Site B\\n2. Harmonise variables\\n3. Analyse: By site | Pooled').replaceAll('\\n','\n')}</pre></details>
  ${select('studyKind',t('研究类型','Study design'),[['auto',t('自动识别','Detect')],...Object.entries(studies).map(([k,v])=>[k,v[+english()]])],kind)}
  <label class="rp-check"><input type="checkbox" name="parseSteps" ${direct?'checked':''}>${t('优先使用我的分步提纲','Prioritise my numbered outline')}</label>
  ${button('apply',t('按当前模板排版','Apply to this template')+ic('arrow'),'','rp-primary rp-wide')}
  ${button('recommend',ic('grid')+t('按我的方案推荐模板','Find matching templates'),'','rp-wide')}
  <p class="rp-note">${t('原稿与研究数据留在当前标签页。排版后请逐框核对，未使用的步骤会单独列出。','Processing stays in this tab. Review each field and any unused steps.')}</p>
  <div class="rp-divider"></div>
  ${select('sample',t('研究示例','Study examples'),samples(),state.sample||'heart')}
  ${button('loadSample',t('使用示例','Load sample'),'','rp-wide')}
 </div>`
 function activeCell(){return scene.cells.find(c=>c.id===active)}
 function rows(){
  return scene.cells.filter(c=>filter==='blank'?!c.value:filter==='warn'?scene.warnings.some(q=>q.id===c.id):true).map(c=>button('edit',`<span>${String(c.idx+1).padStart(2,'0')}</span><span>${h(c.value||c.label)}</span><small>${h(levelLabel(c.from))}</small>`,c.id,'rp-row-edit',on(c.id===active))).join('')||`<p class="rp-note">${t('当前筛选下没有文字框。','No fields match this filter.')}</p>`
 }
 function assignment(){
    if(draft.isExample)return ''
    const unplaced=draft.unassigned.filter(n=>!scene.cells.some(c=>c.value===n.text))
    if(!unplaced.length)return ''
    return `<details class="rp-details"><summary>${t('未排入的步骤','Unused tasks')} · ${unplaced.length}</summary><p>${t('选中文字框后点下方步骤即可填入。','Select a field and choose a task to insert it.')}</p>${unplaced.map(c=>button('place',h(c.text),c.id,'rp-placement')).join('')}</details>`
 }
 function editPanel(){
  const c=activeCell()||scene.cells[0];active=c.id
  const note=c.ref?`<details class="rp-details"><summary>${h(c.ref)}</summary><p>${h(c.quote||c.text)}</p></details>`:''
  return `<div class="rp-body rp-edit">
    <div class="rp-row"><strong>${h(c.label)} · ${c.idx+1}/${scene.cells.length}</strong>${button('resetLabel',t('还原此框','Reset field'),'','rp-link')}</div>
    <textarea name="label" rows="3" maxlength="640" aria-label="${t('当前文字框','Selected label')}" spellcheck="false">${h(c.value)}</textarea>
    <div class="rp-row"><small id="rpType">${levelLabel(c.from)}${c.font?' · '+c.font.toFixed(1)+' pt':''}</small><div class="rp-pair">${button('adjacent','‹ '+t('上一个','Previous'),'-1','rp-link')}${button('adjacent',t('下一个','Next')+' ›','1','rp-link')}</div></div>
    ${note}
    ${assignment()}
    <div class="rp-row">${button('bulk',ic('paste')+t('逐行填入','Paste rows'),'','rp-link')}${button('resetLabels',t('还原本页','Reset sheet'),'','rp-link')}</div>
    <div class="rp-divider"></div>
    <div class="rp-filters">${[['',t('全部','All')],['blank',t('未填','Empty')],['warn',t('字号偏小','Small text')]].map(([k,v])=>button('filter',v,k,'',on(filter===k))).join('')}</div>
    <div class="rp-rows">${rows()}</div>
   </div>`
 }
 function sidebar(){
  const which=[['library',t('模板库','Templates')],['source',t('研究方案','Study')],['edit',t('编辑文字','Labels')]]
  $('#rpTabs').innerHTML=which.map(([k,label])=>button('tab',label,k,'',on(k===tab))).join('')
  const node=$('#rpSide');node.className='rp-side rp-'+tab
  node.innerHTML=tab==='library'?library():tab==='source'?sourcePanel():editPanel()
  if(tab==='edit')reveal()
 }
 function reveal(){
   const q=$('.rp-row-edit[aria-pressed=true]'),panel=$('.rp-rows')
   if(q&&panel)panel.scrollTop=Math.max(0,q.offsetTop-panel.offsetTop-35)
 }
 function measure(){
   const wrap=$('.rp-canvas'),page=$('#rpSheet')
   const avail=Math.max(160,wrap.clientWidth-36),availableH=Math.max(315,wrap.clientHeight-32)
   const ratio=scene.W/scene.H,fit=Math.min(avail,availableH*ratio)
   page.style.width=Math.max(1,Math.round(fit*zoom))+'px'
   page.style.aspectRatio=scene.W+'/'+scene.H
   const z=$('#rpZoom');if(z)z.textContent=Math.round(zoom*100)+'%'
 }
 function headerLine(){
   const s=state.study
   const count=scene.cells.filter(c=>c.value).length
   const unused=draft.unassigned.filter(a=>!scene.cells.some(b=>b.value===a.text)).length
   const words=[t('已填','Filled')+' '+count+' / '+scene.cells.length,unused?t('未排入','Unused')+' '+unused:'',scene.warnings.length?t('小字','Small')+' '+scene.warnings.length:''].filter(Boolean)
   $('#rpStats').innerHTML=state.empty?button('frame',t('返回研究内容','Show text'),'','rp-link'):button('inspect',words.join(' · '),'',scene.warnings.some(q=>q.critical)||unused?'rp-attention rp-link':'rp-link')
   $('#rpName').textContent=describe()
   $('#rpSourceName').textContent=plate().source
   $('#rpProject').textContent=(draft.isExample?t('示例 · ','Example · '):'')+s.title
   $('#rpCaption').textContent=state.empty?t('空白线框，可直接导出或点击原框填写。','Blank layout. Export it or select any field.'):t('点图中文字框进行修改','Select a field on the diagram to edit')
   $('[data-act="frame"]').setAttribute('aria-pressed',String(state.empty))
   $('[data-act="undo"]').disabled=!undo.length
   $('[data-act="redo"]').disabled=!redo.length
 }
 function preview(){
   draft=draftFor(plate(),state.study)
   scene=plateScene(plate(),state.study,draft,edits(),state.style,state.empty)
   $('#rpSheet').innerHTML=plateSvg(scene,true,active,true)
   headerLine();measure();keep()
 }
 function render(){
    root.innerHTML=`<header class="rp-head">
     <div><div class="rp-breadcrumb"><a href="#tools">${t('工具库','Tools')}</a><span>/</span><a href="#poster/templates">${t('海报设计室','Poster studio')}</a></div><h1>${t('技术路线图','Study roadmap')}</h1></div>
     <div class="rp-actions">${fileButton('project',t('打开工程','Open project'),'.zip,.json','rp-plain')}${button('export',t('保存工程','Save project'),'zip','rp-plain')}${button('tab',ic('upload')+t('导入研究方案','Import study'),'source')}${button('exports',ic('down')+t('导出图稿','Export'),'','rp-primary')}</div>
    </header>
    <div class="rp-nav">
     <div class="rp-navgroup"><strong>${t('原版模板','Templates')}</strong>${button('route',t('自由编排','Free layout'),'free','rp-link')}${button('route',t('图形摘要','Graphical abstract'),'abstract','rp-link')}</div>
     <div class="rp-navgroup">${button('send',t('组图编辑','Figure studio')+' ↗','figstudio','rp-link')}${button('send',t('期刊适配','Journal prep')+' ↗','submission','rp-link')}${button('send',t('放入海报','Send to poster')+' ↗','poster','rp-link')}</div>
    </div>
    <div class="rp-status" role="status" aria-live="polite" hidden></div>
    <div class="rp-work">
     <aside class="rp-rail"><div id="rpTabs"></div><div id="rpSide"></div></aside>
     <section class="rp-preview">
      <div class="rp-toolbar">
        <div class="rp-pair">${tool('undo','back',t('撤销','Undo'))}${tool('redo','next',t('重做','Redo'))}<i></i>${button('frame',t('空白线框','Blank'),'','rp-plain',on(state.empty))}${button('style',t('字体与配色','Appearance'),'','rp-plain')}</div>
        <div class="rp-pair">${tool('zoom','minus',t('缩小','Zoom out'),'-0.25')}${button('zoom','100%','0','rp-plain','id="rpZoom" title="'+t('适合画布','Fit to canvas')+'"')}${tool('zoom','plus',t('放大','Zoom in'),'0.25')}${tool('view','expand',t('大图预览','Full preview'))}</div>
      </div>
      <div class="rp-title-row"><div><strong id="rpName"></strong><small id="rpSourceName"></small></div>${button('compare',t('对照原框架','Compare layout'),'','rp-link')}</div>
      <div class="rp-canvas"><div id="rpSheet"></div></div>
      <footer class="rp-foot"><span id="rpCaption"></span><span id="rpStats"></span></footer>
     </section>
    </div>
    <div class="rp-bottom"><span id="rpProject"></span>${button('provenance',t('查看模板来源与使用说明','Template sources and usage'),'','rp-link')}</div>
    <dialog class="rp-dialog"></dialog>`
    preview();sidebar();stamp()
    observer?.disconnect();observer?.observe($('.rp-canvas'))
    requestAnimationFrame(()=>{if(root.isConnected)measure()})
 }
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(root.isConnected&&scene)measure();else observer?.disconnect()}):null
 const dialog=()=>$('dialog')
 function close(){if(dialog().open)dialog().close();modal='';typing=''}
 function popup(name,title,body,wide=false){
  modal=name
  const d=dialog()
  d.className='rp-dialog'+(wide?' rp-big':'')
  d.innerHTML=`<div class="rp-modal-head"><h2>${h(title)}</h2>${tool('close','close',t('关闭','Close'))}</div><div class="rp-modal-status" hidden></div>${body}`
  if(!d.open)d.showModal()
 }
 function openPreview(compare=false){
  const p=plate(),a=plateScene(p,state.study,draft,{},baseStyle(),true),b=plateScene(p,state.study,draft,edits(),state.style,false)
  const figure=(v,caption)=>`<figure><figcaption>${h(caption)}</figcaption>${plateSvg(v,false,'',true)}</figure>`
  popup('view',describe(),`<section class="rp-large ${compare?'rp-compare':''}">${compare?figure(a,p.source+' · '+t('原始线框','Original geometry')):''}${figure(compare?b:scene,state.study.title)}</section>`,true)
 }
 function showStyle(){
  const s=state.style
  const range=(k,title,min,max,step)=>`<label class="rp-field"><span>${title} <output data-out="${k}">${Math.round(100*s[k])}%</output></span><input name="${k}" type="range" min="${min}" max="${max}" value="${s[k]}" step="${step}"></label>`
  popup('style',t('字体与配色','Typography and colour'),`<div class="rp-dialog-body rp-styling">
     ${select('face',t('图内字体','Typeface'),[['song',t('宋体 · Times New Roman','Times New Roman · Song')],['sans',t('黑体 · Arial','Arial · Sans serif')]],s.face)}
     ${select('mm',t('印刷宽度','Print width'),[89,120,160,180,210,297].map(v=>[v,v+' mm']),s.mm)}
     <div class="rp-colour">${select('ink',t('线框配色','Line and fill colours'),[['original',t('原稿配色','Original')],['black',t('黑白印刷','Black and white')],['custom',t('自选颜色','Custom colour')]],s.ink)}<input type="color" aria-label="${t('自选颜色','Custom colour')}" name="accent" value="${s.accent}"></div>
     ${range('font',t('字号','Text size'),.75,1.4,.05)}${range('lines',t('线宽','Line width'),.7,2.3,.1)}
     <label class="rp-check"><input type="checkbox" name="heading" ${s.heading?'checked':''}>${t('在原框架上方增加图题','Add a title above the original layout')}</label>
     <label class="rp-field"><span>${t('图题','Title')}</span><input name="figureTitle" maxlength="150" value="${h(state.study.title)}"></label>
     <div class="rp-row">${button('defaultStyle',t('恢复原稿配色','Restore defaults'),'','rp-link')}${button('close',t('完成','Done'),'','rp-primary')}</div>
    </div>`)
 }
 function openExports(){
  const p=plate(),source=p.id.startsWith('W')?'docx':'vsdx'
  const rows=[['vsdx','Visio · VSDX',t('图形和文字可编辑','Editable shapes and labels')],['pptx','PowerPoint · PPTX',t('单页原生图形','Native slide objects')],['pdf','PDF',t('矢量路径与嵌入字体','Vectors and embedded type')],['svg','SVG',t('矢量图与文字','Vector lines and text')],['png','PNG · 300 dpi',t('彩色印刷','Colour print')],['hd','PNG · 600 dpi',t('精细线稿','Fine lines')],['drawio','draw.io',t('文字与矢量图元','Labels and vector objects')],['zip',t('保存工程 · ZIP','Project · ZIP'),t('可在本页重新打开','Reopen in this studio')]]
  const tip=[]
  if(state.empty)tip.push(t('本次导出为空白框架。','Exporting the blank layout.'))
  else if(scene.cells.some(a=>!a.value))tip.push(t('有未填写的文字框，导出时将保留为空。','Unfilled fields will stay blank.'))
  if(scene.warnings.length)tip.push(t('有字号偏小的框，可缩短文字或增加印刷宽度。','Some labels are small. Shorten them or increase print width.'))
  popup('exports',t('导出图稿','Export figure'),`<div class="rp-dialog-body">
    <p class="rp-note">${h(p.source)} · ${scene.mm} × ${(scene.mm*scene.H/scene.W).toFixed(1)} mm</p>
    ${tip.length?`<p class="rp-attention">${tip.join(' ')}</p>`:''}
    <div class="rp-filegrid">${rows.map(([ext,name,desc])=>button('export',`<strong>${name}</strong><small>${desc}</small>`,ext)).join('')}</div>
    <p class="rp-note">${t('新建的 Visio 图稿保留线条位置，移动形状后连线不会自动改道。','New Visio files preserve line positions. Moving shapes does not automatically reroute lines.')}</p>
    ${p.id[0]!=='Y'?`<div class="rp-divider"></div>
     <strong>${t('把文字填回我的原稿','Fill my original file')}</strong><p class="rp-note">${t('选择对应原件，在浏览器内另存含新文字的副本。保留原文件的版式、颜色、连接关系和其他页面。额外图题不写入原稿。','Choose the matching original to save a separate copy with new labels. Preserves original layout, colours, connections and other pages. Added titles are not applied.')}</p>
     ${fileButton('native',ic('upload')+h(p.source),'.'+source,'rp-original-file')}`:''}
   </div>`)
 }
 function provenance(){
  const p=plate()
  popup('provenance',t('模板来源与使用说明','Template sources and usage'),`<div class="rp-dialog-body rp-info">
    <h3>${h(describe())}</h3><p>${h(plateGroup(p))} · ${h(p.source)}${p.legacy?' + .vsd':''}</p>
    <p>${t('图框位置、连线和分组取自编号原稿。模板已移除原有示例文字，按图形边界裁去空白页边。字体、部分阴影、渐变和线宽会因转换与阅读设备而有差异。','Box positions, connecting lines and groups come from the numbered drawings. Sample labels and outer page margins were removed. Fonts, shadows, gradients and line weights can differ by device and format.')}</p>
    <dl><dt>${t('文字框','Fields')}</dt><dd>${p.slots.length}</dd><dt>${t('矢量路径','Paths')}</dt><dd>${p.paths.length}</dd>${p.sheet?`<dt>${t('使用页','Sheet')}</dt><dd>${p.sheet}</dd>`:''}</dl>
    <details class="rp-details"><summary>${t('文件校验值','File checksums')} · SHA-256</summary><code>${p.sha}</code>${p.legacy?`<code>VSD · ${p.legacy}</code>`:''}</details>
    <h3>${t('当前内容','Current content')}</h3><p>${h(state.study.source.name)}</p>
    ${draft.isExample?`<p>${t('示例按 UCI Heart Disease 四中心公开数据编排。920 条记录用于描述性比较，不能据此推断中心效应。','Example based on 920 UCI Heart Disease records from four sites. This is a descriptive comparison and cannot identify site effects.')}</p>
    <p>A. Janosi, W. Steinbrunn, M. Pfisterer &amp; R. Detrano (1988). <a href="https://doi.org/10.24432/C52P4X" target="_blank" rel="noopener noreferrer">Heart Disease</a> · CC BY 4.0</p>`:
    `<p>${t('按提纲和关键词匹配的步骤仅供起草。请确认每个分支的含义、上下游关系及研究依据。','Outline and keyword matches are drafting aids. Review the meaning, dependencies and basis of every branch.')}</p>`}
    <p class="rp-note">${t('浏览器刷新会清除本次编辑。可下载工程 ZIP 继续编辑。上传的源文件不会随工程一起保存。','Save a ZIP before reloading the browser. The original Office file is not included in the project.')}</p></div>`)
 }
 function bulk(){
  popup('bulk',t('按框批量填入','Paste one label per field'),`<div class="rp-dialog-body">
   <p class="rp-note">${t('按左侧列表顺序，每行一个文字框。空行会清空对应框，保留未列出的后续框。在框内换行请使用','One row per field, in list order. Empty lines clear a field. Remaining fields are unchanged. Use')} \\n ${t('表示。','for a line break.')}</p>
   <textarea name="bulk" rows="13" spellcheck="false" aria-label="${t('按行填入','Paste rows')}">${h(scene.cells.map(c=>c.value.replaceAll('\n','\\n')).join('\n'))}</textarea>
   <div class="rp-row"><small>${scene.cells.length} ${t('个文字框','fields')}</small>${button('applyRows',t('应用到图稿','Apply rows'),'','rp-primary')}</div></div>`)
 }
 async function exportFile(kind){
  const file=plate().id+'-'+(slug(state.study.title)||'ResearchLab')+(state.empty?'-blank':'')
  const {officeVisio,officePptx,officeDrawio,printPDF,printPNG,plateBundle}=await import('./route-office.mjs?v=e268544052fa96')
  const s=scene
  const index={
    vsdx:[()=>officeVisio(s),'application/vnd.ms-visio.drawing'],
    pptx:[()=>officePptx(s),'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
    drawio:[()=>officeDrawio(s),'application/xml'],pdf:[()=>printPDF(s),'application/pdf'],
    svg:[()=>plateSvg(s),'image/svg+xml;charset=utf-8'],png:[()=>printPNG(s,300),'image/png'],hd:[()=>printPNG(s,600),'image/png'],
    zip:[()=>plateBundle(s,state),'application/zip']
  }
  const [make,mime]=index[kind],payload=await make()
  save(file+(kind==='hd'?'-600dpi.png':'.'+kind),payload,mime)
  message(t('已生成 ','Ready · ')+(kind==='hd'?'PNG · 600 dpi':kind.toUpperCase()))
 }
 function setTab(key,focus=false){
   if(state.empty&&key==='edit'){snapshot();state.empty=false}
   tab=key;typing=''
   if(tab!=='edit')active=''
   preview();sidebar()
   if(tab==='edit')preview()
   if(focus){
    const a=tab==='edit'?$('[name=label]'):$('[name=plan]')
    if(a){a.focus({preventScroll:true});a.select()}
   }
 }
 function selectSlot(id,focus=true){
   if(!plate().slots.some(b=>b.id===id))return
   if(state.empty){snapshot();state.empty=false;state.edits[state.key]=Object.fromEntries(plate().slots.map(c=>[c.id,'']))}
   active=id;setTab('edit',focus)
 }
 function editLabel(value,step=true){
   if(!active)return
   if(step)snapshot()
   if(!state.edits[state.key])state.edits[state.key]={}
   state.edits[state.key][active]=value
   preview()
   if($('.rp-rows')){
    const top=$('.rp-rows').scrollTop
    $('.rp-rows').innerHTML=rows();$('.rp-rows').scrollTop=top
    const q=activeCell();$('#rpType').textContent=levelLabel(q.from)+(q.font?' · '+q.font.toFixed(1)+' pt':'')
   }
 }
 function restore(stack,other){
   if(!stack.length)return
   other.push(quickCopy(state));state=stack.pop();raw=state.raw||'';typing='';group=plateKey(plate());active=plate().slots.some(a=>a.id===active)?active:''
   if(state.empty&&tab==='edit')tab='library'
   updateUrl();message('');render()
 }
 function clearSelect(){
   search='';const q=$('[name=lookup]');if(q)q.value=''
 }
 function choose(id){
   if(!pick(id))return
   if(id!==state.key)snapshot()
   state.key=id;group=plateKey(plate());active='';zoom=1;filter=''
   message('');updateUrl();preview();sidebar()
   if(window.innerWidth<800)$('.rp-preview').scrollIntoView({behavior:'smooth',block:'nearest'})
 }
 function changeVisibleGroup(k){
   group=k;clearSelect()
   const options=matching()
   if(options.length&&plateKey(plate())!==group)choose(options.find(q=>q.id===(k==='W'?'W03':k==='V'?'V15':k==='X'?'X09':k==='Y'?'Y03':'X14'))?.id||options[0].id)
   else sidebar()
 }
 function applyInput(input,src){
   if(state.sample&&!pending&&raw===state.raw&&kind==='auto'&&direct){
     setTab('edit')
     message(t('当前方案已排入选定模板。可直接点选文字或替换研究方案。','The selected template already uses this plan. Choose a label or enter another study.'))
     return
   }
   const study=buildStudy(input,{lang:lang(),kind,direct})
   setStudy({study,input,raw:src??input.pages.join('\n\n')})
   kind='auto';direct=true;pending=null;message('')
   setTab('edit')
   if(!draft.isExample)message(t('已按图框排入方案。请核对建议步骤和分支关系。','Review proposed steps and branch relationships.'))
 }
 function recommend(){
   const input=pending||{name:t('手动输入','Pasted study'),sourceKind:'text',pages:[raw]}
   const same=raw===state.raw&&!pending&&kind==='auto'&&direct
   const study=same?state.study:buildStudy(input,{lang:lang(),kind,direct})
   suggestion={study,same,input,raw}
   const best=rankPlates(plates,study),picks=best.slice(0,3)
   for(const family of ['visio','word'])if(!picks.some(a=>familyOf(a.p)===family))picks[2]=best.find(a=>familyOf(a.p)===family)
   popup('recommend',t('匹配研究方案的版式','Layouts for this study'),`<div class="rp-dialog-body"><p class="rp-note">${t('按研究阶段、分支数量和可填位置匹配。以下预览使用本次方案。','Matched by study phases, parallel tasks and available fields. Previews use this plan.')}</p><div class="rp-recs">${picks.map(({p})=>{
     const dr=draftFor(p,study)
     const sc=plateScene(p,study,dr,same?state.edits[p.id]||{}:{},state.style)
     return button('recommendPick',`<strong>${p.id} · ${h(getName(p))}</strong><div class="rp-suggest-svg">${plateSvg(sc,false,'',true)}</div><small>${p.id.startsWith('W')?'Word':'Visio'} · ${sc.cells.filter(b=>b.value).length} / ${sc.cells.length} ${t('已填','filled')}${dr.unassigned.length?' · '+dr.unassigned.length+t(' 项未排入',' unused'):''}</small>`,p.id,'rp-choice')
   }).join('')}</div></div>`,true)
 }
 function confirmSuggestion(id){
   if(!suggestion||!pick(id))return
   const {same,input,study,raw:src}=suggestion
   close()
   if(!same){setStudy({key:id,input,study,raw:src});pending=null;kind='auto';direct=true}
   else if(id!==state.key||state.empty){snapshot();state.key=id;state.empty=false}
   active='';zoom=1;filter='';group=plateKey(plate());updateUrl();message('');setTab('edit')
 }
 function bridge(mode){
    sendTo('roadmap',{diagramSession:{study:state.study,raw:state.raw,input:state.input}},false)
    location.hash='#roadmap/'+mode
 }
 function send(key){
   const s=state.study
   const fig=packageFigure(plateSvg(scene),s.title,s.source.name,'',describe())
   if(key==='poster')sendTo(key,{...fig,project:{title:s.title,...Object.fromEntries(Object.entries(s.content).filter(([k,v])=>k!=='population'&&v))}})
   else sendTo(key,{figures:[fig],title:s.title,note:describe(),claim:s.content.takeaway})
 }
 useButtons(root,ctx,{
  tab:b=>setTab(b.dataset.v,b.dataset.v==='source'),
  group:b=>changeVisibleGroup(b.dataset.v),family:b=>changeVisibleGroup(b.dataset.v),pick:b=>choose(b.dataset.v),
  edit:b=>selectSlot(b.dataset.v),filter:b=>{filter=b.dataset.v;sidebar()},
  clear:()=>{raw='';pending=null;sidebar();$('[name=plan]').focus()},
  apply:()=>run(()=>applyInput(pending||{name:t('手动输入','Pasted study'),sourceKind:'text',pages:[raw]},raw)),
  loadSample:()=>{const k=$('[name=sample]').value;setStudy(sampleSession(k));pending=null;kind='auto';message('');setTab('library')},
  place:b=>{const task=draft.unassigned.find(q=>q.id===b.dataset.v);if(task){editLabel(task.text);sidebar()}},
  adjacent:b=>{const n=scene.cells.length;selectSlot(scene.cells[(activeCell().idx+Number(b.dataset.v)+n)%n].id)},
  resetLabel:()=>{snapshot();if(state.edits[state.key])delete state.edits[state.key][active];preview();sidebar()},
  resetLabels:()=>{snapshot();delete state.edits[state.key];preview();sidebar()},
  recommend, recommendPick:b=>confirmSuggestion(b.dataset.v),
  bulk,applyRows:()=>{
    const q=$('[name=bulk]').value.split(/\r?\n/)
    if(q.length>scene.cells.length&&q.at(-1)==='')q.pop()
    if(q.length>scene.cells.length||q.some(z=>z.length>640)){message(t('行数超过当前图框数，或单框超过 640 字符。','Too many rows, or a label exceeds 640 characters.'),true);return}
    snapshot();state.edits[state.key]={...edits(),...Object.fromEntries(q.map((v,i)=>[scene.cells[i].id,v.replaceAll('\\n','\n')]))}
    close();message('');preview();sidebar()
  },
  inspect:()=>{filter=scene.warnings.length?'warn':scene.cells.some(c=>!c.value)?'blank':'';active=(filter==='warn'?scene.warnings[0]?.id:filter==='blank'?scene.cells.find(c=>!c.value)?.id:null)||scene.cells[0].id;setTab('edit')},
  undo:()=>restore(undo,redo),redo:()=>restore(redo,undo),
  zoom:b=>{const step=Number(b.dataset.v);zoom=step?Math.max(.5,Math.min(3,zoom+step)):1;measure()},
  view:()=>openPreview(),compare:()=>openPreview(true),close,style:showStyle,
  defaultStyle:()=>{snapshot();state.style=baseStyle();preview();showStyle()},
  frame:()=>{snapshot();state.empty=!state.empty;active='';if(tab==='edit')tab='library';message('');preview();sidebar()},
  route:b=>bridge(b.dataset.v),send:b=>send(b.dataset.v),provenance,
  export:b=>run(()=>exportFile(b.dataset.v)),exports:()=>{message('');openExports()}
 })
 root.addEventListener('click',e=>{
   const rect=e.target.closest('[data-slot]')
   if(rect)selectSlot(rect.dataset.slot)
   if(e.target===dialog()){
     const r=dialog().getBoundingClientRect()
     if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
   }
 })
 root.onkeydown=e=>{
   const x=e.target.closest('[data-slot]')
   if(x&&['Enter',' '].includes(e.key)){e.preventDefault();selectSlot(x.dataset.slot);return}
   if(e.target.name==='label'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();selectSlot(scene.cells[(activeCell().idx+1)%scene.cells.length].id);return}
   if(!dialog().open&&!e.target.closest('textarea,input,select')&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
     e.preventDefault();if(e.shiftKey)restore(redo,undo);else restore(undo,redo)
   }
 }
 function type(target){
   const name=target.name,v=target.value
   if(!name||target.type==='file')return
   if(name==='lookup'){search=v;$('.rp-gallery').innerHTML=cards();return}
   if(name==='plan'){raw=v;pending=null;return}
   if(name==='studyKind'){kind=v;return}
   if(name==='parseSteps'){direct=target.checked;return}
   if(name==='sample'||name==='bulk')return
   if(typing!==name){snapshot();typing=name}
   message('')
   if(name==='label'){editLabel(v,false);return}
   if(['ink','face','accent'].includes(name)){
     state.style[name]=v
     if(name==='accent'){state.style.ink='custom';$('[name=ink]').value='custom'}
   }
   if(name==='heading')state.style.heading=target.checked
   if(name==='figureTitle'){state.study={...state.study,title:v};state.sample=''}
   if(['font','lines','mm'].includes(name)){
     state.style[name]=Number(v)
     const q=$('[data-out="'+name+'"]');if(q)q.value=Math.round(Number(v)*100)+'%'
   }
   preview()
 }
 root.oninput=({target})=>type(target)
 root.onchange=({target})=>{
  const file=target.files?.[0],name=target.name
  if(!file){if(target.matches('select,input[type=checkbox]'))type(target);typing='';return}
  target.value=''
  run(async()=>{
    if(name==='project'){
      await openFile(file);message('');render();return
    }
    if(name==='protocol'){
       const value=await readInput(file)
       pending=value;raw=value.pages.join('\n\n');sidebar()
       message(t('已读取 ','Loaded ')+file.name+t('，选择“按当前模板排版”后填入。','. Select Apply to this template.'));return
    }
    if(name==='native'){
       const {sourceEdition}=await import('./route-office.mjs?v=e268544052fa96')
       if(file.size>72*1024*1024)throw Error(t('原稿过大。','Source file too large.'))
       const result=await sourceEdition(scene,new Uint8Array(await file.arrayBuffer()))
       const ext=plate().id[0]==='W'?'docx':'vsdx'
       save(plate().id+'-'+slug(state.study.title||'Study')+'-edited.'+ext,result,ext==='docx'?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'application/vnd.ms-visio.drawing')
       message(t('已生成副本，原文件没有改动。','Saved a separate copy. The original file is unchanged.'))
    }
  })
 }
 listenWhileMounted(root,()=>{
   if(state.sample)state={...state,...sampleSession(state.sample)}
   else state.study={...state.study,lang:lang()}
   raw=state.raw||'';notice=warning='';render()
 })
 render()
}
