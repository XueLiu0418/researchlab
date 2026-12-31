import {t,h,items,styleSheet,useButtons,listenWhileMounted,save} from './labkit.mjs?v=2828c03623818f'
import {sendTo,receive,packageFigure} from './handoffs.mjs?v=2828c03623818f'
import {loadPanel} from './figure-files.mjs?v=2828c03623818f'
import {venues,loc,defaults,lineNames,sectionNames,helpLinks} from './venue-rules.mjs?v=2828c03623818f'
import {sourceFor,sourceText,checkManuscript,demoText,textDoc} from './manuscript-style.mjs?v=2828c03623818f'
import {reframe,exportPlate} from './venue-art.mjs?v=2828c03623818f'
import {demoPanel,checklist,prepareBundle,outputWord,submissionLetter,replyTemplate} from './submission-package.mjs?v=2828c03623818f'

let cache,priorDraft
const dict='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const msg=x=>`<p class="vn-tip">${h(x)}</p>`
const button=(key,text,v='',cls='',extra='')=>`<button type="button" class="${cls}" data-act="${key}" data-v="${h(v)}" ${extra}>${h(text)}</button>`
const pick=(key,label,accept,multi=false)=>`<label class="vn-pick">${h(label)}<input type="file" data-vfile="${key}" accept="${accept}" ${multi?'multiple':''} aria-label="${h(label)}"></label>`
const press=v=>'aria-pressed="'+!!v+'"'
const select=(k,title,list,val)=>`<label class="vn-field"><span>${h(title)}</span><select name="${k}">${items(list,val)}</select></label>`
const check=(key,title,yes)=>`<label class="vn-choice"><input type="checkbox" name="${key}" ${yes?'checked':''}>${h(title)}</label>`
const numeric=(k,title,val,min,max,step=.1)=>`<label class="vn-field"><span>${h(title)}</span><input type="number" name="${k}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`
const link=(label,url)=>`<a href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(label)} ↗</a>`
const list=a=>a.map(x=>[x,String(x)])
const uploadDoc=()=>pick('doc',t('导入文稿','Import manuscript'),'.docx,.pdf,.md,.txt,.pptx,.markdown')
const uploadArt=()=>pick('art',t('添加图稿','Add figures'),'.png,.jpg,.jpeg,.svg',true)
const tinyLabel=(y,x)=>`<div class="vn-count"><span>${h(y)}</span><b>${h(x)}</b></div>`
const sample=async()=>({source:await sourceText(demoText(),t('四中心基线比较 · 示范短稿','Four-centre comparison · Sample text')),figures:[await demoPanel()],demo:true})
const settings=id=>({options:defaults(id),confirmed:new Set(),letter:'',response:'',tiff:true})
const uniqueFigures=figures=>figures.filter((f,i,a)=>a.findIndex(q=>q.hash===f.hash)===i)
const joinWords=(p={})=>[p.title,...['question','methods','results','takeaway','limits','sources'].map(k=>p[k]?[({question:'Introduction',methods:'Methods',results:'Results',takeaway:'Conclusions',limits:'Limitations',sources:'References'})[k],p[k]].join('\n'):'')].filter(Boolean).join('\n\n')
export async function mount(main,ctx){
 styleSheet()
 const hand=receive('submission')
 main.innerHTML=`<section class="vn" translate="no"><p>${t('正在打开投稿工作台…','Opening submission workspace…')}</p></section>`
 const root=main.firstChild,$=s=>root.querySelector(s),$$=s=>Array.from(root.querySelectorAll(s))
 let tab='doc',state=cache,selected=0,reviewDoc,plate,notice='',fault=false,imageURLs=[],side='letter',pasted='',openText=false,original=false,busy=false
 const id=()=>state.options.id
 const venue=()=>venues[id()]
 const setNews=(x,err=false)=>{
    notice=x;fault=err
    const note=$('#vnNotice')
    if(note){note.hidden=!x;note.textContent=x;note.setAttribute('data-danger',String(err))}
    if(err)note?.scrollIntoView?.({block:'nearest'})
 }
 const resetAttest=()=>{state.confirmed.clear();setNews('')}
 const revise=()=>{
    if(!state.letterCustom)state.letter=submissionLetter(state.source,venue())
    if(!state.responseCustom)state.response=replyTemplate(state.source,venue())
 }
 const dropDemo=()=>{if(state.demo){state.figures=[];state.source=null;state.demo=false;selected=0;revise()}}
 const setSource=source=>{
    dropDemo();state.source=source;tab='doc';resetAttest();revise()
 }
 async function addFigures(input){
   const f=Array.from(input)
   if(!f.length)return
   if(f.length+(state.demo?0:state.figures.length)>10||f.reduce((sum,a)=>sum+(a.file||a).size,0)+(state.demo?0:state.figures.reduce((s,r)=>s+r.bytes.length,0))>70*1024*1024)throw Error(t('每次最多 10 幅图，合计 70 MB。','Use up to 10 figures totalling at most 70 MB.'))
   const loaded=[]
   for(const a of f)loaded.push(await loadPanel(a.file||a,a.label||'',a))
   dropDemo();state.figures=uniqueFigures([...state.figures,...loaded])
   selected=state.figures.findIndex(a=>a.hash===loaded[0].hash);tab='art';original=false;resetAttest()
 }
 try{
   if(!state){
      const route=location.hash.split('/')[1],key=Object.hasOwn(venues,route)?route:'nature'
      state={...settings(key),...(hand?{source:null,figures:[],demo:false}:await sample())}
      revise()
   }
   if(hand){
     if(hand.fresh){
        const profile=id()
        if(!state.demo&&(state.figures?.length||state.source))priorDraft=state
        state={...settings(profile),source:null,figures:[],demo:false};revise()
     }
     if(hand.profile&&Object.hasOwn(venues,hand.profile)){state.options=defaults(hand.profile);resetAttest()}
     if(hand.file&&!/\.(png|jpg|jpeg|svg)$/i.test(hand.file.name))setSource(await sourceFor(hand.file))
     if(hand.text||hand.project)setSource(await sourceText(hand.text||joinWords(hand.project),hand.source||t('研究材料','Study material')))
     if(hand.figures||hand.file&&/\.(png|jpg|jpeg|svg)$/i.test(hand.file.name))await addFigures(hand.figures||[hand])
     if(hand.fresh&&state.source)tab='doc'
     if(hand.question){
        const match=Object.keys(venues).sort((a,b)=>venues[b].name.length-venues[a].name.length).find(k=>hand.question.toLowerCase().includes(venues[k].name.toLowerCase())||new RegExp('\\b'+k+'\\b','i').test(hand.question))
        if(match){state.options=defaults(match);resetAttest();revise()}
     }
   }
 }catch(e){
    state=state||{...settings('nature'),figures:[],source:null,demo:false}
    setNews(e.message,true)
 }
 if(!root.isConnected)return
 const revoke=()=>{imageURLs.splice(0).forEach(x=>URL.revokeObjectURL(x))}
 function uri(s){
   const url=URL.createObjectURL(new Blob([s],{type:'image/svg+xml'}))
   imageURLs.push(url)
   return url
 }
 const artName=()=>state.figures[selected]?.name||''
 function rightPanel(){
   const v=venue(),arts=tab==='art'
   const linkRules=link(t('作者指南','Author guide'),v.link)+(v.figLink!==v.link?link(t('图稿要求','Figure guide'),v.figLink):'')+(v.extra?link(t('补充说明','Further guidance'),v.extra):'')
   return `<section class="vn-note">
    ${select('venue',t('目标期刊','Target journal'),Object.keys(venues).map(k=>[k,venues[k].name]),id())}
    <small>${h(loc(v.kind))}</small>
    <h3>${arts?t('图稿规格','Artwork guidance'):t('稿件规格','Manuscript guidance')}</h3>
    <p>${h(loc(arts?v.artwork:v.formal))}</p><div class="vn-refs">${linkRules}</div>
   </section>
   ${arts?artOptions():tab==='doc'?docOptions():rules()}
   <details class="vn-detail"><summary>${t('规则来源和适用范围','Sources and scope')}</summary>
   ${msg(t('仅整理上述文种的部分作者要求。其余是可修改的排版默认值。终稿以期刊当前页面或编辑部通知为准。','Selected rules apply to the named article type. Other settings are editable defaults. Check current author instructions and editorial requests.'))}
   ${msg(t('参考以下开源项目的结构。工作台本地排版，不调用第三方服务或安装外部技能。','These public projects informed the workflow. Formatting runs locally without installing external skills.'))}
   <div class="vn-refs">${helpLinks.map(a=>link(...a)).join('')}</div></details>`
 }
 function docOptions(){
   const opt=state.options.doc
   return `<div class="vn-panel">
     <div class="vn-line"><h3>${t('版面设置','Text layout')}</h3>${button('reset',t('恢复预设','Reset'),'','vn-link')}</div>
     <div class="vn-grid">
     ${select('font',t('西文字体','Latin font'),list(['Times New Roman','Arial','Calibri','Cambria']),opt.font)}
     ${select('size',t('字号','Size')+' · pt',list([10,11,12,13,14]),opt.size)}
     ${select('spacing',t('行距倍数','Line spacing'),list([1,1.15,1.5,2]),opt.spacing)}
     ${numeric('margin',t('边距','Margins')+' · mm',opt.margin,10,45,.5)}
     </div>${select('line',t('行号','Line numbers'),Object.entries(lineNames()),opt.line)}
     ${check('single',t('正文设为单栏','Single column'),opt.single)}
     ${check('pages',t('添加页码，保留已有页脚','Add page numbers, preserve footers'),opt.pages)}
     ${check('heading',t('突出题名和章节标题','Emphasise title and headings'),opt.heading)}
     ${msg(t('保留原文、图片、表格和文献域。不会自动重写观点、变更统计值或重排参考文献。','Body text, pictures, tables and citation fields are preserved. Claims, statistics and bibliography order do not change.'))}
    </div>`
 }
 function artOptions(){
    const o=state.options.graphic,f=venue().fig
    return `<div class="vn-panel"><div class="vn-line"><h3>${t('成品尺寸','Final size')}</h3>${button('reset',t('恢复预设','Reset'),'','vn-link')}</div>
     <div class="vn-buttons">${f.widths.map(w=>button('width',w+' mm',w,'',press(w===o.width))).join('')}</div>
     <div class="vn-grid">${numeric('width',t('宽度','Width')+' · mm',o.width,35,360,.05)}${select('dpi','DPI',list([300,350,450,600]),o.dpi)}</div>
     ${state.figures[selected]?.url?msg(t('位图只调整成品尺寸，图中文字与像素颜色保持原样。','Raster settings control output dimensions. Source labels and colours are not edited.')):`<h3>${t('矢量文字','Vector labels')}</h3>
     ${select('graphFont',t('字体','Font'),[['keep',t('保留原字体','Keep fonts')],...list(['Arial','Helvetica','Times New Roman'])],o.font)}
     ${check('fit',t('在最终尺寸下调整字号','Fit labels to the final size'),o.fit)}
     ${o.fit?`<div class="vn-grid">${numeric('min',t('最小','Min')+' · pt',o.range[0],3,22,.5)}${numeric('max',t('最大','Max')+' · pt',o.range[1],3,26,.5)}</div>`:''}
     ${check('letter',t('统一连续的分面字母','Standardise sequential panel letters'),o.letter)}
     ${o.letter?`<div class="vn-grid">${select('case',t('字母样式','Letters'),[['lower','a, b, c'],['upper','A, B, C'],['keep',t('保持','Keep')]],o.case)}${numeric('panel',t('字号','Size')+' · pt',o.panel,4,22,.5)}</div>`:''}
     ${f.minStroke?check('stroke',t('将细线加粗到 1 pt','Increase thin strokes to 1 pt'),o.stroke):''}`}
     ${msg(t('切换期刊时应用对应图稿预设。变更会作用于当前图稿列表。','Changing journals resets layout choices. These settings apply to all the figures in this list.'))}
    </div>`
 }
 function rules(){
    const v=venue()
    return `<div class="vn-panel"><h3>${t('附带文件','Supporting files')}</h3>
     ${check('tiff',t('包含 TIFF 图片副本','Include TIFF copies'),state.tiff)}
     ${msg(t('输出保留可编辑 SVG、逐图检查表与参数清单。主文、附信及回复在导入文稿后生成。','Keep editable SVGs, a figure register and settings. Word files, the letter and a response draft require manuscript text.'))}
     <a href="#standards">${t('查看各研究类型的报告清单','Reporting guides by design')} →</a>
     <a href="#roadmap/abstract">${t('制作图形摘要','Design graphical abstract')} →</a>
    </div>`
 }

 function dataReminder(){
    return `<span class="vn-source">${state.demo?t('公开示例 · UCI Heart Disease','UCI Heart Disease · Sample'):t('本次导入','Your files')}</span>`
 }
 const noteList=(title,items)=>items?.length?`<section class="vn-observe"><h3>${h(title)} · ${items.length}</h3><ul>${items.map(v=>'<li>'+h(v)+'</li>').join('')}</ul></section>`:''
 function manuscriptTab(){
   const source=state.source,info=source?.info,opt=state.options.doc
   const picker=`<div class="vn-line"><div class="vn-buttons">${uploadDoc()}${button('paste',openText?t('关闭粘贴框','Close editor'):t('粘贴正文','Paste text'))}</div>${source?button('docx',t('导出 Word 副本','Export Word copy'),'','vn-primary'):''}</div>
   ${openText?`<label class="vn-field"><span>${t('每个标题或段落独占一行','One heading or paragraph per line')}</span><textarea name="paste" rows="9" maxlength="1800000">${h(pasted)}</textarea></label><div class="vn-buttons">${button('applyText',t('使用这份文字','Use text'),'','vn-primary')}</div>`:''}
   ${msg(t('DOCX 保留文档结构。PDF、PPTX、TXT 和 Markdown 仅提取文字。每篇上限 38 MB。','DOCX retains document structure. PDF, PPTX, TXT and Markdown import text only. Limit 38 MB.'))}`
   if(!source)return picker+`<div class="vn-blank">${t('添加一篇文稿，检查论文结构、摘要和篇幅。','Import a manuscript to review headings, abstract and length.')}</div>`
   const stat=reviewDoc
   const rows=info.record.filter(q=>!q.inTable&&q.section!=='tableBody')
   const sample=rows.slice(0,35)
   let line=1
   const cols=stat.counts.map(c=>`<div title="${h(c.name)}" class="vn-mark ${c.over?'vn-over':''}"><span>${h(c.name)}</span><strong>${c.found?c.n:'—'}</strong><small>${c.advice?t('建议','Guide'):t('上限','Limit')} ${c.max}</small></div>`).join('')
   return `${picker}<div class="vn-line vn-filename"><b>${h(source.name)}</b>${dataReminder()}</div>
    <div class="vn-stats">${cols}</div>
    ${msg(t('正文统计范围','Counted sections')+' · '+stat.scope+'   /   '+t('按标题估算，未识别时显示破折号。','Heading-based estimates. A dash indicates a missing section.'))}
    <div class="vn-line"><h3>${t('文稿版式预览','Layout preview')}</h3><span class="vn-small">${h(opt.font)} · ${opt.size} pt · ${opt.spacing}×</span></div>
    <div class="vn-paper"><article style="--v-font:'${h(opt.font)}';--v-pt:${opt.size};--v-line:${opt.spacing};--v-margin:${Math.min(14,opt.margin/2)}%">
    ${sample.map(q=>`<div class="vn-para ${opt.heading?q.role||'':''}">${opt.line==='off'?'':'<b>'+line+++'</b>'}${h(q.text)}</div>`).join('')}
    ${rows.length>sample.length?'<div class="vn-para">…</div>':''}</article></div>
    ${msg(t('预览显示前 35 个非表格段落，左侧为段落序号。实际行号、分页、表格和图片请在 Word 中核对。','Preview shows up to 35 non-table paragraphs. Left numbers mark paragraphs. Review actual lines, pages, tables and graphics in Word.'))}
    ${noteList(t('建议核对','For review'),stat.notes)}
    <div class="vn-line"><strong>${t('文稿结构','Manuscript structure')}</strong>${button('roadmap',t('转为研究路线','Build a roadmap'),'','vn-link')}</div>
    <div class="vn-chapters">${Object.entries(info.sections).map(([k,a])=>`<span>${h(loc(sectionNames[k]||sectionNames.other))} · ¶ ${a[0].seq}</span>`).join('')}</div>
    ${msg(t('表格','Tables')+' '+info.props.nTable+' · '+t('嵌入图','Images')+' '+info.props.display+' · '+t('文献段落','Reference paragraphs')+' '+stat.referenceLines)}
    ${source.flatten?msg(t('文字重建版未保留原稿中的图片和表格。需保留原排版时请导入 DOCX。','Reconstructed text excludes original images and tables. Use DOCX for a layout-preserving copy.')):''}`
 }
 function artTab(){
   const f=state.figures[selected]
   const picks=`<div class="vn-line"><div class="vn-buttons">${uploadArt()}<a href="#figstudio">${t('科研组图','Figure studio')} ↗</a></div>${f?dataReminder():''}</div>
   ${msg(t('支持 SVG、PNG、JPEG。最多 10 幅，每幅 ≤ 24 MB。这里编辑单独图稿，Word 内嵌图保持原样。','Use up to 10 SVG, PNG or JPEG images, each up to 24 MB. This edits separate figures. Embedded Word images are preserved.'))}`
   if(!f)return picks+`<div class="vn-blank">${t('先导入图稿或从分析页面送入结果图。','Add figures or bring in a plot from the analysis workspace.')}</div>`
   const current=state.options.graphic
   const size=plate.physical
   const img=original?(f.url||uri(f.svg)):uri(plate.svg)
   return `${picks}
    <div class="vn-artselect">${select('figure',t('当前图稿','Current figure'),state.figures.map((a,i)=>[i,'Fig '+(i+1)+'   '+a.name]),selected)}${button('remove',t('移出列表','Remove'),'','vn-link')}</div>
    <div class="vn-stats">
     ${tinyLabel(t('图宽','Width'),size.width_mm+' mm')}${tinyLabel(t('图高','Height'),Math.round(10*size.height_mm)/10+' mm')}${tinyLabel(t('导出像素','Raster'),size.pixels.join(' × '))}${tinyLabel(t('源图分辨率','Source'),plate.native?Math.round(plate.native)+' ppi':f.raster?t('含位图','Mixed'):t('矢量','Vector'))}
    </div>
    <div class="vn-line"><div class="vn-buttons">${button('view',t('原图','Original'),'original','',press(original))}${button('view',t('投稿副本','Restyled'),'adapted','',press(!original))}</div>${button('large',t('放大核对','Inspect'),'','vn-link')}</div>
    <div class="vn-stage"><img src="${h(img)}" alt="${h(f.name)}"></div>
    <div class="vn-chapters">${plate.changes.map(item=>'<span>'+h(item)+'</span>').join('')}</div>
    ${plate.detail.length?`<details class="vn-detail"><summary>${t('查看字号变化','Review type sizes')}</summary><table><thead><tr><th>${t('标注','Label')}</th><th>${t('原图','Before')} · pt</th><th>${t('调整后','After')} · pt</th></tr></thead><tbody>${plate.detail.slice(0,40).map(a=>'<tr>'+a.map(x=>'<td>'+h(x)+'</td>').join('')+'</tr>').join('')}</tbody></table></details>`:''}
    ${noteList(t('图稿核对','Artwork review'),[...plate.notes,...plate.proof])}
    <div class="vn-buttons vn-out">${[['svg','SVG'],['tiff','TIFF'],['png','PNG'],['pdf',t('PDF 校样','PDF proof')]].map(([k,x])=>button('exportFig',x,k,k==='tiff'?'vn-primary':'',k!=='svg'&&plate.capacity?'disabled':'')).join('')}${button('abstract',t('制作图形摘要','Graphical abstract'),'','vn-link')}</div>
    ${msg(t('SVG 保留可编辑矢量对象。PNG、TIFF 和 PDF 校样为指定分辨率的位图输出。核对后仅提交期刊接受的格式。','SVG keeps editable objects. PNG, TIFF and PDF proofs use raster output at the chosen DPI. Submit only accepted formats.'))}`
 }
 function checklistTab(){
   const v=venue(),rows=checklist(v),source=state.source
   const verified=state.confirmed.size
   return `<div class="vn-line"><h3>${t('作者逐项确认','Author review')}</h3><b>${verified} / ${rows.length}</b></div>
   <progress value="${verified}" max="${rows.length}"></progress>
   ${rows.map((x,i)=>check('review'+i,x,state.confirmed.has(i))).join('')}
   ${source?`<div class="vn-part"><div class="vn-line"><h3>${t('投稿信与审稿回复','Cover letter & response')}</h3>
   ${button('draft',t('下载草稿','Download draft'),'','vn-link')}</div>
   <div class="vn-buttons">${button('switch',t('投稿信','Cover letter'),'letter','',press(side==='letter'))}${button('switch',t('逐条回复','Point-by-point reply'),'response','',press(side==='response'))}</div>
   <label class="vn-field"><textarea rows="12" name="draft" aria-label="${t('英文通信草稿','Correspondence draft')}">${h(state[side])}</textarea></label>
   ${msg(t('方括号内需作者补充，不自动声明作者同意、伦理审批或原创性。更换期刊或稿件时保留已编辑的草稿。','Complete bracketed sections. Author approval, ethics and originality are left for verification. Edited drafts are kept when switching journals or manuscripts.'))}
   ${button('rewrite',t('按当前文稿和期刊重建模板','Rebuild templates from current manuscript'),'','vn-link')}</div>`:''}
   <div class="vn-part"><h3>${t('文件清单','Included files')}</h3>
   <div class="vn-manifest">${source?'<span>Manuscript-'+id()+'.docx</span>':''}${source&&state.letter.trim()?'<span>Cover-letter-DRAFT.docx</span>':''}${source&&state.response.trim()?'<span>Response-DRAFT.docx</span>':''}
   ${state.figures.map((a,i)=>'<span>Fig'+(i+1)+'.svg'+(state.tiff?' / .tif':'')+' · '+h(a.name)+'</span>').join('')}
   <span>Read-before-submission.txt</span><span>Protocol.json</span></div></div>
   ${msg(t('未完成项会留在检查单中，不会替你投稿。','Unchecked items remain in the report. Files are never submitted automatically.'))}`
 }
 function render(){
   revoke()
   reviewDoc=state.source?checkManuscript(state.source,state.options,state.figures.length):null
   plate=state.figures[selected]?reframe(state.figures[selected],state.options):null
   const tabs=[['doc',t('文稿排版','Manuscript')],['art',t('图稿适配','Figures')+(state.figures.length?' · '+state.figures.length:'')],['review',t('投稿核查','Checklist')]]
   root.innerHTML=`<header class="vn-head"><div><div class="vn-path"><a href="#tools">${t('工具库','Tools')}</a> / <a href="#standards">${t('报告规范','Reporting standards')}</a></div><h1>${t('投稿适配','Journal preparation')}</h1></div>
    <div class="vn-buttons">${priorDraft?button('prior',t('切换上一稿','Switch to previous draft')):''}${button('sample',t('载入示例','Load example'))}${button('package',t('下载投稿资料包','Download package'),'','vn-primary',state.figures.length||state.source?'':'disabled')}</div></header>
    <div id="vnNotice" role="status" data-danger="${fault}" ${notice?'':'hidden'}>${h(notice)}</div>
    <div class="vn-tabs">${tabs.map(([k,n])=>button('tab',n,k,'',press(k===tab))).join('')}</div>
    <div class="vn-grid2"><aside>${rightPanel()}</aside><section class="vn-content">${tab==='doc'?manuscriptTab():tab==='art'?artTab():checklistTab()}</section></div>
    <div class="vn-line vn-foot">${msg(t('在当前浏览器处理，刷新页面会清空编辑状态。下载副本前请核对作者信息、批注和文件属性。','Processed in this browser. Reloading clears edits. Check attribution, comments and document properties before sharing.'))}${state.demo?link('UCI Heart Disease','https://archive.ics.uci.edu/dataset/45/heart+disease'):''}</div>
    <dialog><div class="vn-line"><b>${h(artName())}</b>${button('close',t('关闭','Close'))}</div><div class="vn-proof"></div></dialog>`
   cache=state
 }


 async function execute(action){
    if(busy)return
    busy=true;setNews('');root.setAttribute('aria-busy','true')
    try{await action()}catch(e){setNews(e.message||String(e),true)}
    finally{busy=false;root.removeAttribute('aria-busy')}
 }
 root.addEventListener('input',ev=>{
   const el=ev.target,k=el.name
   if(k==='paste')pasted=el.value
   if(k==='draft'){state[side]=el.value;state[side+'Custom']=true}
 })
 root.addEventListener('change',ev=>{
    const el=ev.target,k=el.name,value=el.type==='checkbox'?el.checked:el.value
    if(k==='draft'||k==='paste'||busy)return
    if(el.dataset.vfile){
       const f=Array.from(el.files||[]);el.value=''
       if(f.length)execute(async()=>{
          if(el.dataset.vfile==='doc'){setSource(await sourceFor(f[0]));pasted='';openText=false}
          else await addFigures(f)
          render()
       })
       return
    }
    if(!k)return
    if(k.startsWith('review')){
       const i=Number(k.slice(6))
       if(value)state.confirmed.add(i);else state.confirmed.delete(i)
       const n=$('progress');n.value=state.confirmed.size
       $('.vn-content .vn-line b').textContent=n.value+' / '+n.max
       return
    }
    if(k==='figure'){selected=+value;original=false;render();return}
    if(k==='tiff'){state.tiff=!!value;render();return}
    if(el.type==='number'&&(!el.validity.valid||value==='')){el.reportValidity();return}
    resetAttest()
    const {doc,graphic}=state.options
    if(k==='venue'){
       state.options=defaults(value)
       revise()
       if(/^#submission/.test(location.hash))history.replaceState(history.state,'','#submission/'+value)
       if(state.letterCustom||state.responseCustom)setNews(t('已保留手动修改的通信草稿，请核对期刊名和题名。','Edited correspondence retained. Recheck journal and manuscript titles.'))
    }else if(k==='graphFont')graphic.font=value
    else if(k==='min'||k==='max'){
       const q=graphic.range.slice();q[k==='min'?0:1]=+value
       if(q[0]>q[1]){setNews(t('最小字号不能超过最大字号。','The minimum size cannot exceed the maximum.'),true);render();return}
       graphic.range=q
    }else if(Object.hasOwn(doc,k))doc[k]=['size','margin','spacing'].includes(k)?+value:value
    else if(Object.hasOwn(graphic,k))graphic[k]=['panel','width','dpi'].includes(k)?+value:value
    original=false;render()
 })
 useButtons(root,ctx,{
   tab:btn=>{tab=btn.dataset.v;setNews('');render()},
   reset:()=>{const cfg=defaults(id());if(tab==='art')state.options.graphic=cfg.graphic;else state.options.doc=cfg.doc;resetAttest();render()},
   prior:()=>execute(async()=>{if(!priorDraft)return;[state,priorDraft]=[priorDraft,state];tab=state.source?'doc':'art';selected=0;openText=false;original=false;pasted='';render()}),
   sample:()=>execute(async()=>{state={...settings(id()),...await sample()};revise();selected=0;openText=false;pasted='';original=false;render()}),
   paste:()=>{openText=!openText;render();if(openText)$('[name="paste"]').focus()},
   applyText:()=>execute(async()=>{setSource(await sourceText(pasted));openText=false;render()}),
   width:btn=>{state.options.graphic.width=+btn.dataset.v;original=false;resetAttest();render()},
   remove:()=>{state.figures.splice(selected,1);selected=Math.max(0,Math.min(selected,state.figures.length-1));original=false;resetAttest();render()},
   view:btn=>{original=btn.dataset.v==='original';render()},
   large:()=>{const q=$('.vn-stage img').cloneNode(true);$('.vn-proof').replaceChildren(q);$('dialog').showModal()},
   close:()=>$('dialog').close(),
   docx:()=>execute(async()=>{
      const data=await outputWord(state.source,state.options)
      save(data.filename,data.bytes,dict)
      setNews(t('副本已生成，核对可读正文一致。处理段落','Copy prepared. Extracted text matches. Formatted paragraphs')+' '+data.processed+' · SHA-256 '+data.after.slice(0,12)+'  '+data.trace.join(' '))
   }),
   exportFig:btn=>execute(async()=>{
      const ext=btn.dataset.v,f=await exportPlate(plate,ext),name='Fig'+(selected+1)+'-'+id()+'.'+(ext==='tiff'?'tif':ext)
      save(name,f)
      const tooLarge=venue().fig.maxMB&&f.size>=venue().fig.maxMB*1000000
      setNews(name+' · '+(f.size/1e6).toFixed(2)+' MB'+(tooLarge?t('。文件过大，请调整尺寸。','. Above journal limit. Reduce size.'):' '),!!tooLarge)
   }),
   switch:btn=>{side=btn.dataset.v;render()},
   rewrite:()=>{state.letterCustom=false;state.responseCustom=false;revise();render()},
   draft:()=>save((side==='letter'?'Cover-letter':'Response')+'-DRAFT.docx',textDoc(state[side]),dict),
   package:()=>execute(async()=>{
      const value=await prepareBundle(state)
      save('ResearchLab-Submission-'+id()+'.zip',value,'application/zip')
      setNews(t('资料包已生成。请先阅读核查清单，作者确认项仍需人工完成。','Package created. Review the checklist before preparing the final submission.'))
   }),
   abstract:()=>sendTo('roadmap',{...packageFigure(plate.svg,artName(),venue().name),mode:'abstract',project:state.source?{title:state.source.info.title,methods:state.source.info.content('methods'),results:state.source.info.content('results'),takeaway:state.source.info.content('conclusion')}:undefined}),
   roadmap:()=>sendTo('roadmap',{source:state.source.name,text:state.source.info.text,project:{title:state.source.info.title}})
 })
 listenWhileMounted(root,async()=>{
    if(state.demo&&!state.letterCustom&&!state.responseCustom){Object.assign(state,await sample());revise()}
    render()
 })
 window.addEventListener('hashchange',()=>{revoke()},{once:true})
 render()
}
