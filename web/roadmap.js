import {english,t,h,items,sha,styleSheet,useButtons,listenWhileMounted,save,slug} from './labkit.mjs?v=2828c03623818f'
import {receive,sendTo,packageFigure} from './handoffs.mjs?v=2828c03623818f'
import {formats,abstractLayouts,mapLayouts,studies,themes,example,buildStudy,reviewStudy,routes} from './roadmap-plan.mjs?v=2828c03623818f'
import {routeScene,drawScene} from './roadmap-art.mjs?v=2828c03623818f'
import {manuscript} from './manuscript-reader.mjs?v=2828c03623818f'
import {loadPanel} from './figure-files.mjs?v=2828c03623818f'

let memory
const isAbstract=p=>abstractLayouts.includes(p.layout)
const stateCopy=p=>{
 const {figure,...rest}=p
 return {...structuredClone(rest),...(figure?{figure}:{})}
}
const l=q=>english()?q[1]:q[0]
const captions=()=>({
 question:t('研究问题','Key question'),population:t('研究人群或材料','Population or material'),methods:t('研究设计与方法','Study design and methods'),results:t('主要发现','Key finding'),takeaway:t('核心结论','Take-home message'),limits:t('局限与适用范围','Limitations and scope'),sources:t('引用或数据来源','Citation or data source')
})
const levels=()=>({suggested:t('建议步骤','Proposed'),source:t('原文步骤','Source'),matched:t('关键词匹配','Matched'),edited:t('手动编辑','Edited')})
const sampleLabels=()=>({
 heart:t('四中心心脏病队列','Heart disease'),prediction:t('临床预测','Prediction'),omics:t('GEO 表达谱','GEO'),spatial:t('单细胞与空间','Spatial'),burden:t('卒中负担','Stroke burden'),review:t('系统综述','Review'),outline:t('分支提纲','Outline')
})
const mini={
 flow:'M19 3h22v6H19z M30 9v4 M10 17v-4h40v4 M1 17h18v6H1z M41 17h18v6H41z M10 23v4h40v-4 M30 27v4 M19 31h22v6H19z',
 spine:'M5 7h9m-9 13h9M5 33h9 M22 7h7m-7 13h7m-7 13h7 M18 3v34 M15 5h6v5h-6z M15 18h6v5h-6z M15 30h6v5h-6z M29 4h26v6H29z M29 17h26v6H29z M29 30h26v6H29z',
 matrix:'M3 5h54v30H3z M3 13h54M3 20h54M3 27h54 M17 5v30M41 5v30',
 levels:'M24 4h12v5H24z M30 9v6 M15 15h30v8H15z M30 23v5 M4 28h52v8H4z',
 lanes:'M3 4h15v6H3z M23 4h15v6H23z M43 4h15v6H43z M10 10v17m20-17v17m20-17v17 M4 17h13M24 17h13M44 17h13 M3 27h55v8H3z',
 timeline:'M1 19h57l-4-3m4 3-4 3 M9 19v-7 M2 5h14v7H2z M24 19v8 M17 27h14v7H17z M39 19v-7 M32 5h14v7H32z M50 19v8 M43 27h14v7H43z',
 journal:'M3 5h54 M4 11h14 M4 15h11 M4 22h13 M4 26h8 M22 10v18 M28 11h26 M32 18h17m-6-2v4 M28 24h16m-10-2v4 M3 31h54v5H3z',
 horizontal:'M2 9h56 M2 14h12 M2 18h9 M2 22h10 M2 26h9 M18 13v14 M23 17h14m-4-2v4 M25 23h11m-6-2v4 M41 13v14 M45 14h12 M45 18h10 M45 23h12 M45 27h9 M2 31h56',
 focus:'M3 5h54 M4 11v16h30 M8 22l10-8 6 5 9-10 M38 10v17 M42 11h15 M42 15h11 M42 21h14 M42 25h9 M3 32h54v4H3z'
}
const icon=k=>`<svg viewBox="0 0 60 40" width="54" height="36" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" aria-hidden="true"><path d="${mini[k]}"/></svg>`
const button=(key,label,v='',css='',opts='')=>`<button type="button" data-act="${key}" data-v="${h(v)}" class="${css}" ${opts}>${label}</button>`
const check=(yes,title,key)=>`<label class="rm-check"><input name="${key}" type="checkbox" ${yes?'checked':''}>${h(title)}</label>`
const field=(key,label,value,lines=0,size=320,extra='')=>`<label class="rm-field"><span>${h(label)}${extra}</span>${lines?`<textarea rows="${lines}" name="${key}" maxlength="${size}" spellcheck="false">${h(value)}</textarea>`:`<input type="text" name="${key}" value="${h(value)}" maxlength="${size}">`}</label>`
const select=(key,label,options,val)=>`<label class="rm-field"><span>${h(label)}</span><select name="${key}">${items(options,val)}</select></label>`
const tip=str=>`<p class="rm-muted">${h(str)}</p>`
const picked=(yes)=>'aria-pressed="'+!!yes+'"'
const inputLabel=(v,words,accept,css='')=>`<label class="rm-file ${css}">${h(words)}<input type="file" accept="${accept}" data-input="${v}" aria-label="${h(words)}"></label>`
const formatName=k=>l(formats[k])
const language=()=>english()?'en':'zh'
const fileTip=()=>t('DOCX、PPTX、文字版 PDF、TXT 或 Markdown，最大 38 MB。仅在当前浏览器解析。','DOCX, PPTX, text PDF, TXT or Markdown up to 38 MB. Parsed only in this browser.')
const newNode=()=>({text:t('新任务','New task'),tool:'',from:'edited',ref:''})
const intentAbstract=v=>/摘要图|图形摘要|图文摘要|可视化摘要|(?:visual|graphical) abstract/i.test(v||'')
export async function mount(main,ctx){
 styleSheet()
 const incoming=receive('roadmap')
 let abs=location.hash.split('/')[1]==='abstract'||incoming?.mode==='abstract'||intentAbstract(incoming?.question)
 if(!abs&&location.hash.split('/')[1]!=='free'){
    const {mountOriginals}=await import('./route-studio.mjs?v=2828c03623818f')
    return mountOriginals(main,ctx,incoming)
 }
 let state,body='',tab='source',stage=0,chosen='',zoom=100,scene,checks,typing='',lastError='',kind='auto',direct=true,src=null,loading=false
 const undo=[],redo=[]
 main.innerHTML=`<section class="rm-lab" translate="no"><div class="rm-empty">${t('正在准备图稿…','Preparing the figure…')}</div></section>`
 const el=main.firstChild,$=s=>el.querySelector(s),$$=s=>Array.from(el.querySelectorAll(s))
 const keep=()=>{if(state)memory={state,body,kind,direct,src}}
 function snapshot(){
   if(!state)return
   typing=''
   undo.push({...memory,state:stateCopy(state),stage,kind,direct,body,src})
   if(undo.length>22)undo.shift()
   redo.length=0
 }
 function modeTo(value){
   const newHash='#roadmap'+(value?'/abstract':'/free')
   if(location.hash!==newHash&&/^#roadmap(?:\/|$)/.test(location.hash))history.replaceState(history.state,'',newHash)
   abs=value
   state.layout=value?state.abstract:state.map
 }
 function restore(q,other){
    if(!q.length)return
    other.push({state:stateCopy(state),body,stage,kind,direct,src})
    ;({state,body,stage,kind,direct,src}=q.pop())
    typing='';modeTo(isAbstract(state));chosen='';render()
 }
 function install(q,newBody='',input=null,record=true){
   if(record)snapshot()
   state=q;src=input;body=newBody;stage=0;chosen='';zoom=100
   kind='auto';direct=true;typing=''
   modeTo(isAbstract(q))
 }
 const useExample=(v,record=true)=>{
   const input=example(v,language()),q=buildStudy(input,{lang:language(),abstract:abs})
   install(q,input.pages.join('\n\n'),input,record)
 }
 const fromFile=async(file,question='')=>{
    const info=await manuscript(file)
    const input={name:info.source,pages:info.pages,question,sourceKind:file.name.split('.').at(-1).toLowerCase(),hash:info.hash}
    if(!input.pages.some(p=>p.trim()))throw Error(t('没有找到文字，请粘贴提纲或导入含文字层的文件。','No text found. Paste an outline or import a file with selectable text.'))
    const q=buildStudy(input,{lang:language(),abstract:abs,kind,direct})
    install(q,info.pages.join('\n\n'),input)
    tab=abs?'story':'edit'
 }
 async function handoff(a){
    if(a.diagramSession){
       const {study,input,raw}=a.diagramSession
       const q=stateCopy(study);q.layout=abs?q.abstract:q.map
       install(q,raw||'',input||null,false)
       tab=abs?'story':'edit'
       return
    }
    const fig=a.file&&/\.(png|jpe?g|svg)$/i.test(a.file.name)
    if(a.file&&!fig){
       if(/\.(zip|json)$/i.test(a.file.name))return await open(a.file)
       return await fromFile(a.file,a.question||'')
    }
    const v=a.project||{}
    const raw=a.text||[v.title||a.question||a.label,...Object.keys(captions()).filter(k=>v[k]).map(k=>captions()[k]+' · '+v[k])].filter(Boolean).join('\n')
    const input={name:a.source||a.file?.name||t('研究问题','Research question'),project:v,pages:[raw],question:a.question||'',sourceKind:'handoff'}
    const q=buildStudy(input,{lang:language(),abstract:abs})
    if(fig)q.figure=await loadPanel(a.file,a.label,a)
    install(q,raw,input)
    tab=abs?'story':'edit'
 }
 async function open(file){
   if(file.size>60*1024*1024)throw Error(t('工程包超过 60 MB。','Project exceeds 60 MB.'))
   const {restoreBundle}=await import('./roadmap-export.mjs?v=2828c03623818f')
   const data=await restoreBundle(new Uint8Array(await file.arrayBuffer()))
   install(data,'',null)
   tab=abs?'story':'edit'
 }
 try{
    if(memory){({state,body,kind,direct,src}=memory);modeTo(abs)}
    if(incoming)await handoff(incoming)
    else if(!state)useExample('heart',false)
 }catch(e){
    if(!state)useExample('heart',false)
    lastError=e.message
 }
 if(!el.isConnected)return
 const title=()=>field('title',t('图题','Figure title'),state.title,2)
 const onTab=key=>tab===key
 const mrk=(n)=>String(n+1).padStart(2,'0')
 function sourceTab(){
    const hit=state.source.hits?.slice(0,5)||[]
    return `<div class="rm-band"><strong>${t('从研究问题开始','Start with a question')}</strong>${button('clear',t('清空输入','Clear'),'','rm-link')}</div>
    <label class="rm-field rm-input"><textarea name="source" rows="6" maxlength="3000000" aria-label="${t('课题、提纲或摘要','Study, outline or abstract')}" placeholder="${t('例如，基于多中心队列预测出院后再入院风险，按时间留出验证集。','Example: Predict readmission with a multicentre cohort and hold out a later validation period.')}">${h(body)}</textarea></label>
    <div class="rm-actions">${button('generate',abs?t('生成摘要图','Build abstract'):t('生成路线图','Build roadmap'),'','rm-main')}${inputLabel('doc',t('导入文稿','Import text'),'.docx,.pptx,.pdf,.txt,.md,.markdown')}</div>
    ${tip(fileTip())}
    ${select('kind',t('研究设计','Study design'),[['auto',t('自动识别','Detect automatically')+' · '+l(studies[state.kind])],...Object.keys(studies).map(k=>[k,l(studies[k])])],kind)}
    ${check(direct,t('优先保留原有提纲和分支','Keep an existing outline and branches'),'direct')}
    <details class="rm-note"><summary>${t('怎样写分支提纲','How to specify branches')}</summary>${tip(t('用箭头表示先后顺序，竖线分隔并行任务。也可以按“步骤 1”逐行写。最多 12 个阶段，每阶段 4 个分支。','Use arrows for order and a vertical bar for parallel tasks. Numbered lines also work. Up to 12 stages and 4 branches per stage.'))}<p>${h(example('outline',language()).pages[0].split('\n')[1])}</p>${button('example',t('使用此提纲','Use outline'),'outline','rm-link')}</details>
    <div class="rm-part"><div class="rm-band"><strong>${t('示例研究','Example studies')}</strong></div><div class="rm-examples">${Object.entries(sampleLabels()).map(([k,v])=>button('example',v,k,'',picked(state.source.type==='example'&&src?.pages?.[0]===example(k,language()).pages[0]))).join('')}</div></div>
    <div class="rm-record">${h(state.source.name)}${hit.length?'<br>'+h(t('识别到','Matched')+' · '+hit.join(' / ')):''}${state.source.hash?'<br>SHA-256 · '+h(state.source.hash.slice(0,16)):''}</div>
    ${tip(t('按提纲和研究类型生成草稿。示例里只有四中心队列带有已核算的结果，其他均为研究方案。','Drafts follow the chosen design and outline. Only the four-centre cohort example includes checked results. Others are study plans.'))}
    ${state.source.type==='example'&&state.plot?'<a href="https://archive.ics.uci.edu/dataset/45/heart+disease" target="_blank" rel="noopener noreferrer">UCI Heart Disease ↗</a>':''}`
 }

 const origin=(n)=>`<span class="rm-origin" data-level="${n.from}">${levels()[n.from]}${n.ref?' · '+h(n.ref):''}</span>`
 function editTab(){
   const s=state.stages[stage],length=state.stages.length
   const stageList=state.stages.map((s,k)=>button('stage','<b>'+mrk(k)+'</b><span>'+h(s.title||'…')+'</span><small>'+s.nodes.length+'</small>',k,'rm-stage',picked(k===stage))).join('')
   const tools=[['',t('不关联工具','No linked tool')],...Object.entries(routes).map(([k,v])=>[k,l(v)])]
   const thisID=(n)=>'n'+stage+'_'+n
   const action=(label,id,off=false)=>button('order',label,id,'rm-small',off?'disabled':'')
   return `${title()}<div class="rm-band"><strong>${t('研究阶段','Stages')} · ${length}</strong>${button('addStage',t('＋ 新增阶段','+ Add stage'),'','rm-link',length>=12?'disabled':'')}</div>
   <div class="rm-stages">${stageList}</div>
   <div class="rm-band rm-part"><strong>${t('编辑阶段','Edit stage')} ${mrk(stage)}</strong><div class="rm-actions">${action(t('上移','Up'),'up',stage===0)}${action(t('下移','Down'),'down',stage===length-1)}${action(t('删除','Delete'),'delete',length<2)}</div></div>
   ${field('s'+stage,t('阶段名称','Stage name'),s.title,0,110)}
   ${s.nodes.map((n,j)=>`<div class="rm-node"><div class="rm-band">${origin(n)}<div class="rm-actions">${button('nodeUp','↑',j,'rm-small','aria-label="'+t('上移分支','Move up')+'"'+(j===0?' disabled':''))}${button('deleteNode',t('移除','Remove'),j,'rm-small',s.nodes.length===1?'disabled':'')}</div></div>
    ${field(thisID(j),t('分支','Branch')+' '+(j+1),n.text,2,280)}
    ${n.quote?`<details class="rm-quote"><summary>${t('查看依据','Source excerpt')}</summary><p>${h(n.quote)}</p></details>`:''}
    <div class="rm-tool"><select name="tool${j}" aria-label="${t('关联分析工具','Linked tool')}">${items(tools,n.tool)}</select>${n.tool?`<a href="#${n.tool}">${t('打开','Open')} ↗</a>`:''}</div></div>`).join('')}
    <div class="rm-band">${button('addNode',t('＋ 并行分支','+ Add branch'),'','rm-link',s.nodes.length>=4?'disabled':'')}<small>${s.nodes.length} / 4</small></div>
    ${field('c'+stage,t('核对要点','Checkpoint'),s.check,2,240)}
    ${check(state.showChecks,t('在支持的版式中显示核对要点','Show checkpoints where supported'),'showChecks')}
    ${field('sources',captions().sources,state.content.sources,2,1024)}
    ${check(state.showSource,t('标明来源','Include source'),'showSource')}`
 }
 function plotEditor(){
    return `<section class="rm-graph-options">
     <div class="rm-band"><strong>${t('结果图','Main graphic')}</strong>${inputLabel('figure',state.figure?t('更换图片','Replace'):t('导入图片','Add image'),'.png,.jpg,.jpeg,.svg','rm-small')}</div>
     ${state.figure?`<div class="rm-row"><span>${h(state.figure.name)}</span>${button('removeImage',t('移除','Remove'),'','rm-link')}</div>${tip(t('主图已嵌入。请确认图中数值和摘要一致。','Image embedded. Check agreement with the manuscript.'))}`:`${tip(t('可直接粘贴区间数据。留空会显示研究流程，也可以上传 PNG、JPEG 或 SVG。','Paste interval data or add a PNG, JPEG or SVG. Leave both blank to display your study stages.'))}
      ${field('axis',t('指标、单位与区间含义','Measure, unit and interval'),state.plot?.axis||'',0,128)}
      ${field('data',t('每行填名称、估计值、下限、上限','Label, estimate, lower limit, upper limit'),state.plot?.data||'',4,4096)}
      ${tip(t('每行一组，最多 8 行，用逗号或制表符分列。上下限直接使用输入值。','Up to eight rows. Use commas or tabs. The specified limits are drawn directly.'))}
      ${field('ref',t('竖向参考线数值（可选）','Reference value (optional)'),state.plot?.ref||'',0,31)}`}
     ${state.plot?.data&&!state.figure?button('clearPlot',t('清空区间数据','Clear intervals'),'','rm-link'):''}
    </section>`
 }
 function storyTab(){
   const cap=captions()
   const txt=k=>field(k,cap[k],state.content[k],['methods','results','takeaway'].includes(k)?3:2,1024,state.source.fields?.[k]?' <small>'+h(state.source.fields[k])+'</small>':'')
   return `${title()}${txt('question')}${txt('population')}${txt('methods')}${txt('results')}${plotEditor()}${txt('takeaway')}${txt('limits')}${txt('sources')}
    ${check(state.showSource,t('显示来源','Include source'),'showSource')}
    ${tip(t('结果与结论需由作者核实。原文未报告时请保留待补信息。','Authors should verify all findings. Leave placeholders if the paper does not report a result.'))}`
 }
 function styleTab(){
    const count=state.stages.reduce((a,b)=>a+b.nodes.length,0)
    return `<div class="rm-band"><strong>${t('图稿配色','Colour palette')}</strong></div>
    <div class="rm-colours">${Object.entries(themes).map(([k,v])=>{const [a,b]=k==='custom'?state.custom:v.slice(2);return button('palette',`<i style="background:${a}"></i><i style="background:${b}"></i>${l(v)}`,k,'',picked(state.tone===k))}).join('')}</div>
    <div class="rm-tints">${[t('主色','Primary'),t('强调色','Accent')].map((y,i)=>`<label><input type="color" name="colour${i}" value="${(state.tone==='custom'?state.custom:themes[state.tone].slice(2))[i]}">${y}</label>`).join('')}</div>
    ${select('font',t('文字大小','Text size'),[.9,1,1.1,1.2].map(a=>[a,Math.round(a*100)+'%']),state.font)}
    ${check(state.showSource,t('标明图稿来源','Show attribution'),'showSource')}
    ${!abs?check(state.showChecks,t('显示核对要点（版式允许时）','Include checkpoints where possible'),'showChecks'):''}
    <div class="rm-checklist"></div>
    <div class="rm-part"><strong>${t('步骤依据','Provenance')}</strong>${tip(l(studies[state.kind])+' · '+state.stages.length+' '+t('阶段','stages')+' · '+count+' '+t('节点','tasks'))}
    <div class="rm-provenance">${state.stages.map((s,i)=>`<details><summary>${mrk(i)+' · '+h(s.title)}</summary>${s.nodes.map((n,j)=>`<p>${origin(n)}<br>${button('locate',h(n.text),'n'+i+'_'+j,'rm-link')}${n.quote?'<br>'+h(n.quote):''}</p>`).join('')}</details>`).join('')}</div></div>
    <div class="rm-part"><strong>${t('版面参考','Layout references')}</strong>
    ${tip(t('结构式摘要采用 180 × 110 mm 画幅。横向摘要约 2.5∶1。投稿前核对具体期刊的当前要求。','Structured abstracts use a 180 × 110 mm canvas. Wide abstracts use about 2.5:1. Recheck the target journal before submission.'))}
    <p class="rm-references"><a target="_blank" rel="noopener noreferrer" href="https://academic.oup.com/eurheartj/pages/general_instructions">European Heart Journal ↗</a><a target="_blank" rel="noopener noreferrer" href="https://www.elsevier.com/researcher/author/tools-and-resources/graphical-abstract">Elsevier ↗</a></p></div>`
 }
 function tabs(){
    const a=[['source',t('研究内容','Source')],['edit',t('编辑流程','Stages')],...(abs?[['story',t('摘要要素','Abstract')]]:[]),['style',t('样式与检查','Review')]]
    if(!a.some(v=>v[0]===tab))tab='edit'
    return a.map(([k,label])=>button('tab',label,k,'',picked(onTab(k)))).join('')
 }
 function sidebar(){
    $('#rmTabs').innerHTML=tabs()
    $('#rmInspector').innerHTML=({source:sourceTab,edit:editTab,story:storyTab,style:styleTab})[tab]()
    $('#rmInspector').scrollTop=0
    review()
 }
 function review(){
    if(!scene)return
    checks=[...scene.alerts.map(q=>({...q,flag:q.code==='overflow'?'error':'review',where:q.id})),...reviewStudy(state)]
    const issues=checks.filter(q=>q.flag==='error')
    $('#rmFlags').innerHTML=button('tab',issues.length?issues.length+' '+t('项需修正','to fix'):checks.length?checks.length+' '+t('项待核对','to review'):t('检查图稿','Review figure'),'style',issues.length?'rm-danger':'rm-link')
    const m=$('.rm-checklist')
    if(m)m.innerHTML=`<div class="rm-band"><strong>${t('图稿检查','Preflight')} · ${checks.length}</strong></div>${checks.length?checks.map(q=>button('locate',h(q.text),q.where,'rm-report '+(q.flag==='error'?'rm-error':''))).join(''):tip(t('未发现版面或必填项错误。仍请核实数据来源、单位及解释。','No layout or required-field errors detected. Verify sources, units and interpretation.'))}`
 }
 function preview(){
    scene=routeScene(state)
    $('#rmArt').innerHTML=drawScene(scene,true)
    $('#rmArt').style.width=zoom+'%'
    $('#rmZoom').textContent=zoom+'%'
    $('#rmFormat').textContent=state.stages.length+' '+t('阶段','stages')+'    ·    '+scene.mm+' × '+Math.round(scene.H*scene.mm/scene.W*10)/10+' mm'
    $('#rmOrigin').textContent=(state.source.type==='example'?t('示例','Example')+' · ':'')+state.source.name
    $$('[data-act="undo"]').forEach(a=>a.disabled=!undo.length)
    $$('[data-act="redo"]').forEach(a=>a.disabled=!redo.length)
    for(const g of $$('[data-select]'))if(g.dataset.select===chosen)g.setAttribute('data-active','true')
    review();keep()
 }
 function render(){
    el.innerHTML=`<header class="rm-top"><div><div class="rm-path"><a href="#tools">${t('工具库','Tools')}</a><span>/</span><a href="#poster">${t('海报设计室','Poster studio')}</a></div><h1>${t('技术路线与图形摘要','Study diagrams')}</h1></div>
    <div class="rm-actions rm-files">${inputLabel('open',t('打开工程','Open project'),'.zip,.json')}${button('export',t('保存工程','Save project'),'zip')}${button('export',t('可编辑 PPTX','Editable PPTX'),'pptx','rm-main')}</div></header>
    <div class="rm-errorline" role="alert" ${lastError?'':'hidden'}>${h(lastError)}</div>
    <div class="rm-switch"><div class="rm-mode">${button('originals',t('原版模板','Templates'))}${button('mode',t('自由编排','Free layout'),'map','',picked(!abs))}${button('mode',t('图形摘要','Graphical abstract'),'abstract','',picked(abs))}</div><div class="rm-actions rm-exchanges">${button('handoff',t('组图编辑','Figure studio')+' ↗','figstudio','rm-link')}${button('handoff',t('期刊适配','Journal prep')+' ↗','submission','rm-link')}${button('handoff',t('放入海报','Send to poster')+' ↗','poster','rm-link')}</div></div>
    <div class="rm-work"><aside><div id="rmTabs"></div><div id="rmInspector"></div></aside>
    <section class="rm-view"><div class="rm-layouts ${abs?'rm-three':''}">${(abs?abstractLayouts:mapLayouts).map(k=>button('layout',icon(k)+'<span>'+formatName(k)+'</span>',k,'',picked(k===state.layout))).join('')}</div>
    <div class="rm-strip"><div class="rm-actions">${button('undo','↶','','rm-icon','title="'+t('撤销','Undo')+'" aria-label="'+t('撤销','Undo')+'"')}${button('redo','↷','','rm-icon','title="'+t('重做','Redo')+'" aria-label="'+t('重做','Redo')+'"')}<span id="rmOrigin"></span></div><div class="rm-actions">${button('zoom','−','-15','rm-icon','aria-label="'+t('缩小','Zoom out')+'"')}<button data-act="zoom" data-v="0" id="rmZoom" aria-label="${t('适合宽度','Fit width')}"></button>${button('zoom','+','15','rm-icon','aria-label="'+t('放大','Zoom in')+'"')}${button('full',t('放大预览','Preview'),'','rm-small')}</div></div>
    <div class="rm-board"><div id="rmArt"></div></div>
    <div class="rm-strip"><span id="rmFormat"></span><span id="rmFlags"></span></div></section></div>
    <div class="rm-bottom">${tip(t('点击图中文字即可编辑。刷新或关闭页面前请保存工程，工程内含选用的图片及原文摘录。','Select text to edit. Save before reloading or closing. Project files include the chosen image and excerpts.'))}<div class="rm-actions">${[['drawio','draw.io'],['svg','SVG'],['png','PNG · 300 dpi'],['png600','600 dpi'],['pdf','PDF']].map(([k,label])=>button('export',label,k)).join('')}</div></div>
    <dialog class="rm-modal"><div class="rm-strip"><b>${formatName(state.layout)}</b>${button('close',t('关闭预览','Close'))}</div><div id="rmProof"></div></dialog>`
    preview();sidebar()
 }


 function showProblem(msg=''){
    lastError=msg
    const x=$('.rm-errorline')
    x.textContent=msg;x.hidden=!msg
    if(msg)x.scrollIntoView?.({block:'nearest'})
 }
 async function run(fn){
    if(loading)return
    showProblem()
    loading=true
    el.setAttribute('aria-busy','true')
    try{await fn()}catch(e){showProblem(e.message||String(e))}
    finally{loading=false;el.removeAttribute('aria-busy')}
 }
 function smallScreen(){return globalThis.innerWidth<840}
 function goto(name,sub=''){
    typing='';tab=name
    sidebar()
    if(smallScreen())$('#rmTabs').scrollIntoView?.({block:'start'})
    const input=sub&&$('#rmInspector [name="'+sub+'"]')
    if(input){
       input.focus({preventScroll:true})
       input.scrollIntoView?.({block:'nearest'})
    }
 }
 function locate(key){
    if(key==='height'||key==='map')return goto('edit')
    if(key==='plot'||/^plot\d+$/.test(key))return goto('story','data')
    chosen=key
    const d=key.match(/^[scn](\d+)/)
    if(d)stage=Math.max(0,Math.min(+d[1],state.stages.length-1))
    goto(d||!abs?'edit':'story',key)
    for(const g of $$('[data-select]')){if(g.dataset.select===chosen)g.setAttribute('data-active','true');else g.removeAttribute('data-active')}
 }
 const changed=()=>{typing='';chosen='';showProblem();preview();sidebar()}
 const replaceNode=(a,b)=>{const n=state.stages[stage].nodes;[n[a],n[b]]=[n[b],n[a]]}
 const scrollArt=()=>{if(smallScreen())$('.rm-view').scrollIntoView?.({block:'start',behavior:'smooth'})}
 const update=(target)=>{
    const k=target.name
    if(!k)return
    const v=target.value
    if(k==='source'){body=v;return}
    if(k==='kind'){kind=v;return}
    if(k==='direct'){direct=target.checked;return}
    if(typing!==k){snapshot();typing=k}
    showProblem()
    chosen=k
    if(k==='title')state.title=v
    else if(Object.hasOwn(state.content,k)){state.content[k]=v;delete state.source.fields[k]}
    else if(k==='showSource'||k==='showChecks')state[k]=target.checked
    else if(k==='font')state.font=+v
    else if(k.startsWith('colour')){
       if(state.tone!=='custom')state.custom=themes[state.tone].slice(2,4)
       state.custom[+k.at(-1)]=v
       state.tone='custom'
       const b=$$('[data-act="palette"]')
       b.forEach(a=>a.setAttribute('aria-pressed',String(a.dataset.v==='custom')))
       b.at(-1).querySelectorAll('i')[+k.at(-1)].style.background=v
    }else if(k.startsWith('tool')){state.stages[stage].nodes[+k.slice(4)].tool=v;sidebar()}
    else if(/^(data|axis|ref)$/.test(k)){
       if(!state.plot)state.plot={data:'',axis:'',ref:''}
       state.plot[k]=v;chosen='plot'
    }else if(/^s\d+$/.test(k)){
       state.stages[stage].title=v
       const a=$('.rm-stage[aria-pressed="true"] span')
       if(a)a.textContent=v
    }else if(/^n\d+_/.test(k)){
       const n=state.stages[stage].nodes[+k.split('_')[1]]
       n.text=v;n.from='edited'
       const o=target.closest('.rm-node').querySelector('.rm-origin')
       if(o)o.outerHTML=origin(n)
    }else if(/^c\d+$/.test(k))state.stages[stage].check=v
    preview()
 }
 el.addEventListener('input',e=>{if(e.target.matches('textarea,input[type=text],input[type=color]'))update(e.target)})
 el.addEventListener('change',e=>{
   const o=e.target
   if(o.matches('select,input[type=checkbox]'))update(o)
   if(!o.dataset.input||!o.files?.length)return
   const file=o.files[0];o.value=''
   run(async()=>{
     if(o.dataset.input==='open')await open(file)
     else if(o.dataset.input==='figure'){
       const f=await loadPanel(file)
       snapshot();state.figure=f
       tab='story'
     }else await fromFile(file)
     render();scrollArt()
   })
 })
 el.addEventListener('focusout',e=>{if(e.target.name===typing)typing=''})
 el.addEventListener('click',ev=>{
   const a=ev.target.closest('#rmArt [data-select]')
   if(a)locate(a.dataset.select)
 })
 el.addEventListener('keydown',ev=>{
   if(ev.target.closest('input,select,textarea')||!ev.ctrlKey&&!ev.metaKey||ev.key.toLowerCase()!=='z')return
   ev.preventDefault();ev.shiftKey?restore(redo,undo):restore(undo,redo)
 })
 const performExport=async fmt=>{
    const io=await import('./roadmap-export.mjs?v=2828c03623818f')
    const filename=slug(state.title||'ResearchLab')+'-'+state.layout
    const formats={pptx:['pptx','application/vnd.openxmlformats-officedocument.presentationml.presentation',io.drawingPptx],drawio:['drawio','application/xml',io.drawingXml],pdf:['pdf','application/pdf',io.drawingPdf],zip:['zip','application/zip',io.projectBundle],svg:['svg','image/svg+xml',io.drawingSvg],png:['png','image/png',io.drawingPng],png600:['png','image/png',(v,sc)=>io.drawingPng(v,sc,600)]}
    const [suffix,type,method]=formats[fmt]
    const bytes=await method(state,scene)
    save(filename+(fmt==='png600'?'-600dpi':'')+'.'+suffix,bytes,type)
 }
 async function generate(){
    const text=body.trim()
    if(!text)throw Error(t('请先写下研究问题或导入研究方案。','Write a question or load a protocol.'))
    const same=src&&text===src.pages.join('\n\n').trim()
    const input=same?src:{pages:[body],hash:await sha(body),sourceKind:'text'}
    const p=buildStudy(input,{lang:language(),abstract:abs,kind,direct})
    if(same&&state.figure)p.figure=state.figure
    if(!same&&intentAbstract(body)){p.layout=p.abstract}
    const before={kind,direct}
    install(p,body,input)
    kind=before.kind;direct=before.direct
    tab=abs?'story':'edit'
    render();scrollArt()
 }
 useButtons(el,ctx,{
    originals:()=>{sendTo('roadmap',{diagramSession:{study:stateCopy(state),input:src,raw:body}},false);location.hash='#roadmap'},
    mode:btn=>{
       const q=btn.dataset.v==='abstract'
       if(q===abs)return
       modeTo(q)
       tab=q?'story':'edit';chosen=''
       render()
    },
    tab:btn=>goto(btn.dataset.v),
    layout:btn=>{if(btn.dataset.v===state.layout)return;snapshot();state.layout=state[abs?'abstract':'map']=btn.dataset.v;render()},
    clear:()=>{body='';const q=$('[name="source"]');q.value='';q.focus()},
    example:btn=>{useExample(btn.dataset.v);tab='source';render();scrollArt()},
    generate:()=>run(generate),
    locate:btn=>locate(btn.dataset.v),
    stage:btn=>{stage=+btn.dataset.v;locate('s'+stage)},
    addStage:()=>{
       if(state.stages.length>=12)return
       snapshot();stage++
       state.stages.splice(stage,0,{key:'custom',title:t('新阶段','New stage'),nodes:[newNode()],check:''})
       changed();locate('s'+stage)
    },
    addNode:()=>{
       const n=state.stages[stage].nodes
       if(n.length>=4)return
       snapshot();n.push(newNode());changed();locate('n'+stage+'_'+(n.length-1))
    },
    deleteNode:btn=>{const n=state.stages[stage].nodes;if(n.length<2)return;snapshot();n.splice(+btn.dataset.v,1);changed()},
    nodeUp:btn=>{const i=+btn.dataset.v;if(i===0)return;snapshot();replaceNode(i,i-1);changed();locate('n'+stage+'_'+(i-1))},
    order:btn=>{
       const q=state.stages,d=btn.dataset.v,j=stage+(d==='up'?-1:1)
       if(d==='delete'){
          if(q.length<=1)return
          snapshot();q.splice(stage,1);stage=Math.min(q.length-1,stage)
       }else{
          if(j<0||j>=q.length)return
          snapshot();[q[stage],q[j]]=[q[j],q[stage]];stage=j
       }
       changed();locate('s'+stage)
    },
    palette:btn=>{snapshot();state.tone=btn.dataset.v;changed()},
    clearPlot:()=>{snapshot();state.plot=null;changed()},
    removeImage:()=>{snapshot();delete state.figure;changed()},
    undo:()=>restore(undo,redo),redo:()=>restore(redo,undo),
    zoom:btn=>{zoom=+btn.dataset.v?Math.max(55,Math.min(235,zoom+Number(btn.dataset.v))):100;preview()},
    full:()=>{$('#rmProof').innerHTML=drawScene(scene);$('dialog').showModal()},
    close:()=>$('dialog').close(),
    export:btn=>run(()=>performExport(btn.dataset.v)),
    handoff:btn=>run(async()=>{
       const {drawingSvg}=await import('./roadmap-export.mjs?v=2828c03623818f')
       const figure=packageFigure(drawingSvg(state,scene),state.title,state.source.name,'',scene.description)
       const key=btn.dataset.v
       if(key==='poster')sendTo('poster',{...figure,project:{title:state.title,...Object.fromEntries(Object.entries(state.content).filter(([k,v])=>k!=='population'&&v))}})
       else sendTo(key,{figures:[figure],title:state.title,note:scene.description,claim:state.content.takeaway})
    })
 })
 listenWhileMounted(el,()=>{
   if(state.source.type==='example'&&!undo.length&&src){
     const sample=Object.keys(sampleLabels()).find(k=>example(k,state.lang).pages[0]===src.pages[0])
     if(sample)useExample(sample,false)
   }
   state.lang=language()
   render()
 })
 render()
}
