import {t,h,zip,select,field,save,styleSheet,useButtons,listenWhileMounted} from './labkit.mjs?v=8810d9f55925a3'
import {sendTo,receive,packageFigure} from './handoffs.mjs?v=8810d9f55925a3'
import {control as b,stats,artButtons,optionsChanged} from './analysis-plate.mjs?v=8810d9f55925a3'
import {chartView,artExtras,chartStyle} from './clinical-art-controls.mjs?v=8810d9f55925a3'
import {figureGuide} from './figure-reading.mjs?v=8810d9f55925a3'
import {typeName,types,isORA,need,defaults,rawProb,archive,clean,toCSV,uniq,guess} from './bio-parse.mjs?v=8810d9f55925a3'
import {example,parse,compute,sourceName,fromVolcano,inputBundle,controlExamples} from './bio-data.mjs?v=8810d9f55925a3'
import {bioFigure} from './bio-figure.mjs?v=8810d9f55925a3'
import {linksFromTerms,exampleGO} from './bio-enrich.mjs?v=8810d9f55925a3'
import {tabs,editPanel,guidance,importer,methodBox,moreLinks,inline,previewRows} from './bio-ui.mjs?v=8810d9f55925a3'
import {exportSet,results,project,restore} from './bio-pack.mjs?v=8810d9f55925a3'
const sessions=new Map()  // Memory only. Nothing survives a reload or enters localStorage.
const rules=[
 ['chord',/弦图|chord|circlize|circos/i],['violin',/小提琴|violin/i],['venn',/韦恩|维恩|venn|upset/i],
 ['roc',/ROC|受试者工作|受试者操作/i],['heat',/热图|热力图|heat.?map/i],['kegg',/KEGG|通路图/i],
 ['go',/\bGO\b|GO富集|GO分析|GO功能|gene ontology/i],['volcano',/火山图|volcano/i]]
const chartIn=s=>rules.find(([k,r])=>r.test(s))?.[0]||'volcano'
const asFilename=k=>'ResearchLab-'+k
const read=async file=>{
 need(file&&file.size>0&&file.size<=35000000,'单个输入文件请控制在 35 MB 内。','Provide a nonempty file up to 35 MB.')
 const text=(await file.text()).replace(/^\ufeff/,'')
 need(!text.includes('\ufffd')&&!text.includes('\0'),'请另存为 UTF-8 CSV、TSV 或纯文本。','Save the file as UTF-8 CSV, TSV or plain text.')
 return text
}
const link=(url,s)=>'<a href="#'+url+'">'+h(s)+' ↗</a>'
const pub=(name,x)=>save(name+'.csv',toCSV(x),'text/csv;charset=utf-8')
const topbar=k=>`<div class="bf-top"><div><div class="bf-kicker">RESEARCHLAB　/　BIOINFORMATICS</div><h1>${t('生信绘图','Bioinformatics figures')}</h1></div>
 <div class="bf-actions">${link('rnaseq',t('转录组','RNA-seq'))}${link('genes',t('单细胞','Single cells'))}${link('reading',t('图注集','Figure notebook'))}
 <details class="bf-menu"><summary>${t('批量导出','Batch export')}</summary><div>${b('samples',t('8 类公开示例 · SVG 与数据包','8 public examples · SVG & data'))}${b('wordSamples',t('8 类公开示例 · 图文 Word','8 public examples · Word'))}${b('wordCurrent',t('各页已绘图表 · 图文 Word','Current charts · Word'))}${b('toStudio',t('已绘图表 → 科研组图','Current charts → Studio'))}</div></details></div></div>
 ${tabs(k,sessions)}`
function dashboard(s,f){
 const {kind:k,v,model:r}=s
 const guide=figureGuide(f.reading.notes,{...f.reading.opts})
 const altLang=t('图上字号按 183 mm 双栏排布','Text sized for a 183 mm spread')
 return `<div class="bf-main">
 <section class="bf-canvas" data-figure><div class="bf-chart-head"><h2>${typeName(k)}</h2><small>${altLang}</small></div>
 <div class="bf-summary">${f.summary.map(([label,x])=>`<div><small>${h(label)}</small><strong>${h(x)}</strong></div>`).join('')}</div>
 ${chartStyle(f,v)}
 <div class="bf-save">${b('svg','SVG ↓',true)}${b('png','PNG ↓')}${artExtras(f)}${b('pack',t('分析包','Results ZIP')+' ↓')}</div>
 ${chartView(f,v,guide)}
 <div class="bf-link-row">${b('studio',t('编辑组图','Arrange panels')+' →')}${b('poster',t('制作海报','Make poster')+' →')}${b('resultCSV',t('结果 CSV','Results CSV')+' ↓')}</div>
 ${moreLinks(k,r)}${previewRows(s)}${methodBox(s,f)}</section></div>`
}
function projectLine(s){
 return `<div class="bf-project"><small>${t('数据仅保留在此标签页的内存里。绘图工程含输入数据与参数，请妥善保存。','Data stay in tab memory. Drawing projects contain inputs and settings. Store them securely.')}</small>
 <div>${s?.model?b('project',t('保存工程','Save project')):''}${b('reopen',t('打开工程','Open project'))}${sessions.size?b('clear',t('清空本页数据','Clear this plot')):''}
 <input type="file" accept=".json" name="project_upload" hidden></div></div>`
}
const setRoute=key=>{if(location.hash.startsWith('#biofig')&&globalThis.history?.replaceState)history.replaceState(null,'','#biofig/'+key)}
export async function mount(main,ctx){
 styleSheet();styleSheet('clinical-art');styleSheet('biofig')
 const el=document.createElement('div')
 el.className='lx bf-page';el.setAttribute('translate','no');main.replaceChildren(el)
 const $=s=>el.querySelector(s),$$=s=>[...el.querySelectorAll(s)],q=k=>$('[name="'+k+'"]')
 const incoming=receive('biofig')
 let kind=incoming?.kind||location.hash.split('/')[1]
 if(incoming?.question)kind=chartIn(incoming.question)
 if(!types.includes(kind))kind='volcano'
 let current=null,fig=null,editor=false,mode='result',token=0,draft={},dirty=false,buffer={},warned=''
 const name=()=>asFilename(kind)+'-'+fig.lang
 const notify=msg=>{
   const target=$('[data-fault]')
   if(!target)return
   warned=msg||'';target.textContent=warned;target.hidden=!warned
 }
 function alert(err){
   const str=err.message||String(err);notify(str)
   if(ctx.warn)ctx.warn(str)
 }
 function spin(status=''){
   el.setAttribute('aria-busy',String(!!status))
   const line=$('[data-status]')
   if(line){line.hidden=!status;line.textContent=status}
 }
 const canvas=()=>$('[data-board]')
 const alive=id=>el.isConnected&&id===token
 function drawResult(){
   if(!current?.model||!canvas())return
   fig=bioFigure(current)
   canvas().innerHTML=dashboard(current,fig)
   refreshMembers()
 }
 function refreshMembers(){
   const r=current?.model
   if(!r)return
   const memberText=(target,items)=>{
      if(!target)return
      target.textContent=items.slice(0,80).join('  ·  ')+(items.length>80?'  …  '+t('共 ','Total ')+items.length:'')
   }
   if(r.kind==='venn')memberText($('[data-members]'),r.bins.find(x=>x.mask===+q('bin')?.value)?.items||[])
   if(isORA(r.kind))memberText($('[data-hits]'),r.show[+q('term_members')?.value]?.hits||[])
 }
 function inputMode(){
   return (isORA(kind)?current?.input?.mode:'')||(kind==='go'?'human':'result')
 }
 function openEditor(value=true,keep=false){
   if(!keep){buffer={};mode=inputMode()}
   const target=$('[data-input]')
   editor=value
   target.hidden=!editor
   target.innerHTML=editor?importer(kind,mode,current?.input,buffer):''
 }
 function render(){
   if(!el.isConnected)return
   if(editor&&$('[data-input]'))readBuffer()
   const show=current?.model,colors=fig?.colors||['#23599b','#cc582f']
   el.innerHTML=topbar(kind)+`<div data-input hidden></div><div class="bf-status" role="status" data-status hidden></div><div role="alert" class="lx-warning" data-fault hidden></div>
   <div class="bf-work">${current?`<aside>${editPanel({...current,v:draft},colors)}</aside><div data-board>${show?dashboard(current,fig):`<div class="bf-blank"><h2>${t('请核对数据列与参数','Check columns and settings')}</h2><p>${guidance(kind)}</p>${b('toggleInput',t('重新导入','Reimport'))}</div>`}</div>`:`<div class="bf-blank"><h2>${typeName(kind)}</h2><p>${guidance(kind)}</p>${inline(b('example',t('载入公开示例','Load public example'),true),b('toggleInput',t('导入数据','Import data')),b('template',t('下载格式示例','Download template')))}</div>`}</div>${projectLine(current)}`
   if(editor)openEditor(true,true)
   notify(warned);refreshMembers();mark(dirty)
 }
 function mark(value){
   dirty=value;const e=$('[data-dirty]')
   if(e)e.hidden=!value
   el.classList.toggle('bf-dirty',!!value)
 }
 function remember(){
    if(!current)return
    current.draft={...draft};current.dirty=dirty
    sessions.set(kind,current)
 }
 function setCurrent(state){
   current=state
   fig=current?.model?bioFigure(current):null
   draft={...(current?.draft||current?.v)};dirty=!!current?.dirty
   editor=false;buffer={};warned='';mode=inputMode()
   remember()
   render()
 }
 function readBuffer(){
    for(const id of ['text','query','universe','aux'])if(q('paste_'+id))buffer[id]=q('paste_'+id).value
    if(q('label'))buffer.label=q('label').value
 }
 async function attach(key,input,opts={},id=++token,autoclose=true){
   if(!alive(id))return
   const data=parse(key,input)
   const v={...defaults(key,data,input),...opts}
   if(key==='venn'&&!opts.format&&data.cols.length>2&&!guess(data.cols,['group','set','集合','分组']))v.format='wide'
   if(isORA(key)&&input.mode==='result'&&!v.ratio)v.metric='count'
   let s
   try{s=await compute(key,input,v,data)}
   catch(err){if(alive(id)){kind=key;setRoute(key);setCurrent({kind:key,input,data,v,model:null});alert(err)}return}
   if(!alive(id))return
   kind=key;setRoute(kind)
   setCurrent(s)
 }
 async function loadExample(alt=false){
   const id=++token,key=kind
   spin(t('正在载入并核对公开示例…','Checking public example…'))
   try{
     const input=await example(key,alt)
     await attach(key,input,key==='roc'?{interval:true}:{},id)
   }catch(e){if(alive(id))alert(e)}
   finally{if(alive(id))spin()}
 }
 async function switchTo(key,note=true){
   if(!types.includes(key))return
   remember();token++;kind=key;setRoute(key)
   const cached=sessions.get(key)
   setCurrent(cached||null)
   if(!cached)await loadExample()
   if(note&&kind===key)$('[data-key="'+key+'"]')?.focus({preventScroll:true})
 }
 async function loadInput(){
    const id=++token,key=kind,modeNow=mode
    spin(t('读取输入数据…','Reading input…'))
    try{
     readBuffer()
     const input={text:'',mode:modeNow}
     for(const k of ['text','query','universe','aux']){
        const el=q('file_'+k)
        if(!el)continue
        const f=el.files?.[0]
        input[k]=f?await read(f):buffer[k]||''
        if(!alive(id))return
     }
     input.label=clean(buffer.label||'').slice(0,118)||t('自有数据','Imported data')
     if(isORA(key)&&modeNow!=='result'){
        need(input.query&&input.universe&&(modeNow==='human'||input.text),'请提供候选和背景，并按所选方式补齐注释表。','Provide a query, a universe and any required mapping.')
     }
     await attach(key,input,{},id)
    }catch(e){if(alive(id))alert(e)}
    finally{if(alive(id))spin()}
 }
 function edit(field){
    const k=field.name
    if(k.startsWith('multi_')){
      draft[k.slice(6)]=$$('[name="'+k+'"]:checked').map(x=>x.value)
    }else if(Object.hasOwn(draft,k))draft[k]=field.type==='checkbox'?field.checked:field.value
    if(['primary','secondary'].includes(k))draft.tone='auto'
    if(k==='p'){draft.adjust=rawProb(field.value)?'bh':'provided';if(q('adjust'))q('adjust').value=draft.adjust}
    if(k==='ratio'&&!field.value&&q('metric'))draft.metric=q('metric').value='count'
    if(kind==='chord'&&['maxLeft','maxRight','minWeight'].includes(k)&&q('focus'))draft.focus=q('focus').value=''
    mark(true)
 }
 function patchForm(){
    if(!current||!$('aside'))return
    $('aside').innerHTML=editPanel({...current,v:draft},fig?.colors||['#23599b','#cc582f'])
    mark(dirty)
 }
 function redraw(){
    if(!current?.model)return
    drawResult()
    for(const [i,n] of ['primary','secondary'].entries())if(q(n))q(n).value=fig.colors[i]
 }
 async function apply(){
   if(!current)return
   if(kind==='venn'&&q('multi_sets'))need($$('[name="multi_sets"]:checked').length>=2,'至少选择两个集合。','Select at least two sets.')
   const id=++token
   spin(t('正在计算图表…','Computing…'))
   try{
     const c=await compute(kind,current.input,{...draft},current.data)
     if(!alive(id))return
     setCurrent(c)
     const pane=$('[data-figure]')
     if(pane&&pane.getBoundingClientRect().top<0)pane.scrollIntoView({block:'start'})
   }catch(e){if(alive(id))alert(e)}
   finally{if(alive(id))spin()}
 }
 async function toRelated(key,input,opt={}){
   remember()
   await attach(key,input,opt)
   if(el.isConnected)el.querySelector('.bf-tabs')?.scrollIntoView({block:'nearest'})
 }
 function toGO(which){
    const input=fromVolcano(current.model,which)
    input.label=sourceName(current.input)+' · '+({up:'↑',down:'↓',all:'↑↓'})[which]
    input.sim=current.input.sim
    return toRelated('go',input)
 }
 async function template(){
   const key=kind
   const input=await example(key)
   const files=inputBundle(key,input)
   files['README.txt']=guidance(key)+'\n\n'+(await archive('biofig-inputs'))['SOURCE.txt']
   if(key==='venn'||key==='roc')files['alternative.csv']=(await example(key,true)).text
   if(isORA(key)){
     files['mapping-format/term-gene.tsv']=controlExamples.mapping
     files['mapping-format/query.txt']=controlExamples.query
     files['mapping-format/universe.txt']=controlExamples.universe
     files['mapping-format/README.txt']=t('虚构格式示例。按注释计算并将最小集合设为 1。','Synthetic format example. Select local mapping and set the minimum set size to 1.')
     if(key==='go')files['result-format.csv']=toCSV((await compute('go',input)).model.tables.terms.slice(0,11))
   }
   save(asFilename(key)+'-input.zip',zip(files),'application/zip')
 }
 function groups(){
   const visible=current.model.show.filter(a=>a.hits.length>0).slice(0,12)
   const text=toCSV([['set','member'],...visible.flatMap(a=>a.hits.map(g=>[a.id,g]))])
   return toRelated('venn',{text,label:sourceName(current.input)+' · '+kind.toUpperCase()+' · '+visible.length,sim:current.input.sim})
 }
 function asStudio(){
   const states=types.map(k=>sessions.get(k)).filter(s=>s?.model)
   need(states.length>0,'请先生成图形。','Generate a plot first.')
   const figures=states.map(state=>{
    const f=bioFigure(state)
    return packageFigure(f.svg,f.title,sourceName(state.input),'',f.caption,f.panelNotes[0])
   })
   sendTo('figstudio',{figures,title:t('生信绘图','Bioinformatics figures'),claim:'',note:t('分别核对每幅图使用的数据来源与比较方向。','Verify the data source and contrast for each panel.')})
 }
 function exportBatch(type){
    const menu=$('.bf-menu');if(menu)menu.open=false
    return ctx.work(t('整理图表与解读','Preparing charts and readings'),()=>exportSet(type,sessions))
 }
 function getState(){
   need(current?.model&&!dirty,'请先应用修改再导出。','Apply changes before exporting.')
   return current
 }
 const getFig=()=>{getState();return fig}
 useButtons(el,{warn:msg=>alert(Error(msg))},{
  ...artButtons(ctx,getFig,name,()=>sourceName(current.input)),
  switch:a=>switchTo(a.dataset.key),example:()=>loadExample(),alternate:()=>loadExample(kind==='roc'?current.input.source!=='wdbc':!!current.input.pairs),
  apply,template,load:loadInput,
  closeInput:()=>openEditor(false),
  toggleInput:()=>{openEditor(!editor);if(editor)$('[data-input]')?.scrollIntoView({block:'nearest'})},
  fill:()=>{buffer={...current.input};openEditor(true,true)},
  reset:()=>{draft=defaults(kind,current.data,current.input);mark(true);patchForm()},
  theme:()=>{draft.primary=draft.secondary='';draft.tone='auto';mark(true);return apply()},
  clear:()=>{token++;sessions.delete(kind);setCurrent(null)},
  samples:()=>exportBatch('samples'),wordSamples:()=>exportBatch('wordSamples'),wordCurrent:()=>exportBatch('current'),toStudio:asStudio,
  pack:()=>ctx.work(t('打包结果与依据','Packaging results'),async()=>{
    const s=getState(),base=name(),f=fig
    save(base+'.zip',zip(await results(s,f)),'application/zip')
  }),
  project:async()=>{const s=getState(),base=name();save(base+'.bio.json',await project(s,fig),'application/json')},
  reopen:()=>q('project_upload').click(),
  resultCSV:()=>{const s=getState();pub(name(),Object.values(s.model.tables)[0])},
  members:()=>{const bin=getState().model.bins.find(a=>a.mask===+q('bin').value);if(bin)pub(name()+'-'+bin.mask,[['exclusive','member'],...bin.items.map(x=>[bin.names.join(' & '),x])])},
  termMembers:()=>{const s=getState().model.show[+q('term_members').value];if(s)pub(name()+'-hits',[['term','gene'],...s.hits.map(x=>[s.id,x])])},
  sources:async()=>save('Bioinformatics-SOURCES.txt',(await archive('biofig-inputs'))['SOURCE.txt'],'text/plain;charset=utf-8'),
  goSource:async()=>save('GO-SOURCE.txt',(await archive('human-go')).source,'text/plain;charset=utf-8'),
  allGO:()=>toGO('all'),upGO:()=>toGO('up'),downGO:()=>toGO('down'),
  useKEGG:async()=>{const inp=fromVolcano(getState().model,'all');await switchTo('kegg',false);mode='annotation';buffer={...inp,mode};openEditor(true,true);$('[data-input]')?.scrollIntoView({block:'nearest'})},
  links:()=>toRelated('chord',{text:linksFromTerms(getState().model),origin:kind,sim:current.input.sim,label:sourceName(current.input)+' · '+kind.toUpperCase()}),
  hitsToSets:groups
 })
 el.addEventListener('click',ev=>{
    const a=ev.target.closest?.('[data-bio-mask]')
    if(!a||!q('bin'))return
    const found=current?.model?.bins?.find(x=>x.mask===+a.dataset.bioMask)
    if(!found?.count)return
    q('bin').value=String(found.mask);refreshMembers()
    $('[data-members]').scrollIntoView({block:'center'});q('bin').focus({preventScroll:true})
 })
 el.addEventListener('keydown',ev=>{
    const a=ev.target.closest?.('.bf-tabs button')
    if(a&&['ArrowLeft','ArrowRight'].includes(ev.key)){
      ev.preventDefault();switchTo(types[(types.indexOf(a.dataset.key)+(ev.key==='ArrowLeft'?7:1))%8])
    }else if(ev.key==='Enter'&&ev.target.closest('aside')&&ev.target.matches('input:not([type=checkbox])')){ev.preventDefault();apply().catch(alert)}
 })
 el.oninput=ev=>{if(ev.target.closest('aside'))edit(ev.target)}
 el.onchange=async ev=>{
   const target=ev.target,k=target.name
   try{
     if(!k)return
     if(k==='project_upload'){
        const f=target.files[0];if(!f)return
        need(f.size<=67000000,'工程文件过大。','Project is too large.')
        const p=await restore(await f.text())
        remember();await attach(p.kind,p.input,p.options);return
     }
     if(k==='input_mode'){
       readBuffer()
       if(mode!==target.value){delete buffer.text;mode=target.value}
       openEditor(true,true);return
     }
     if(k==='bin'||k==='term_members'){refreshMembers();return}
     if(target.closest('aside')){
        edit(target)
        if(['mode','format','group','status','time'].includes(k)){
          if(kind==='venn')draft.sets=[]
          if(kind==='violin')draft.features=draft.features.filter(x=>x!==draft.group)
          if(kind==='roc')draft.scores=draft.scores.filter(x=>x!==draft.status&&(draft.mode!=='time'||x!==draft.time))
          patchForm()
        }
        return
     }
     if(current?.model&&optionsChanged(target,current.v)){
        draft[k.slice(5)]=current.v[k.slice(5)]
        redraw()
     }
   }catch(e){alert(e)}
 }
 listenWhileMounted(el,()=>{if(current?.model)fig=bioFigure(current);render()})
 listenWhileMounted(el,()=>{if(current?.model)redraw()},'lab-palette')
 render()
 try{
   if(incoming?.input)await attach(kind,incoming.input,incoming.options||{})
   else if(incoming?.file)await attach(kind,{mode:'result',text:await read(incoming.file),label:t('工作台导入','Workbench input')})
   else await switchTo(kind,false)
 }catch(e){openEditor(true);alert(e)}
}
