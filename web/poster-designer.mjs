import {initialPoster,posterFields,formats,themes,themeNames,drawPoster,layoutPoster,demoText} from './poster-layout.mjs?v=e0e05098b7eaa4'
import {toPDF,toPPTX,restoreProject,paper2PosterKit,projectContents} from './poster-export.mjs?v=e0e05098b7eaa4'
import {manuscript,structuredExcerpt,pageCanvas} from './manuscript-reader.mjs?v=e0e05098b7eaa4'
import {loadPanel} from './figure-files.mjs?v=e0e05098b7eaa4'
import {receive,sendTo} from './handoffs.mjs?v=e0e05098b7eaa4'
import {styleSheet,h,t,english,field,select,area,listenWhileMounted,useButtons,save,zip,asPNG,palette,sha} from './labkit.mjs?v=e0e05098b7eaa4'
import {posterShelf} from './poster-shelf.mjs?v=e0e05098b7eaa4'
import {collectionLabel} from './poster-collection.mjs?v=e0e05098b7eaa4'
import {presets,applyMaterial,materialLabel,materialPack,filesToMaterials} from './poster-materials.mjs?v=e0e05098b7eaa4'
let kept=null,books=[]
const fileHref=name=>new URL('./samples/'+name,import.meta.url).href
const symbol=(name,d=17)=>`<svg class="pd-icon" width="${d}" height="${d}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${({
 templates:'M3 3h18v6H3zM3 12h7v9H3zM13 12h8v9h-8z',text:'M4 7V4h16v3m-8-2v15M8 20h8',figure:'M3 4h18v16H3zM5 16l4-5 4 4 3-3 3 4M15 8h1',source:'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h6',quality:'M20 11v1a8 8 0 1 1-4-7M9 11l3 3 8-9',design:'M4 7h5m4 0h7M4 17h9m4 0h3M9 4h4v6H9zM13 14h4v6h-4z',undo:'M4 4v6h6M5 10a8 8 0 1 1 1 8',redo:'M20 4v6h-6m5 0a8 8 0 1 0-1 8',zoom:'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0M15 15l6 6M7 10h6M10 7v6',add:'M12 4v16M4 12h16',download:'M12 3v13m-5-5 5 5 5-5M4 16v4h16v-4',upload:'M12 17V4m-5 5 5-5 5 5M4 16v4h16v-4',expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',left:'M14 6l-6 6 6 6',close:'M5 5l14 14M5 19 19 5',swap:'M3 7h17l-4-4m5 14H4l4 4'
 })[name]}"/></svg>`
const act=(i,label,cls='',v='',icon='')=>`<button type="button" class="${cls}" data-act="${i}" data-v="${h(v)}">${icon?symbol(icon):''}${h(label)}</button>`
const ico=(key,title,icon=key)=>`<button type="button" data-act="${key}" title="${title}" aria-label="${title}" class="pd-ico">${symbol(icon)}</button>`
const sampleLabels=()=>[
 t('按 FDR 排名前 20 的基因。每两行来自同一供者，颜色显示基因内标准分数。','Top 20 genes ranked by FDR. Rows alternate between control and treatment for each donor.'),
 t('效应与 FDR。相邻同类点按位置聚合。','Effects by BH FDR. Nearby points in each class are binned.'),
 t('变异最大的 500 个基因。连线连接同一供者的样本。','PCA of the 500 most variable genes. Lines join donor pairs.')]
const fields=()=>Object.entries(posterFields())
const copy=p=>({...p,text:{...p.text},figures:p.figures.map(x=>({...x})),titles:{...p.titles},scales:{...p.scales},overrides:{...p.overrides}})
const names=()=>({templates:t('模板','Templates'),source:t('导入','Import'),text:t('文稿','Text'),figure:t('图表','Figures'),design:t('样式','Styles'),quality:t('检查','Review')})
const sectionKeys=['question','methods','results','conclusion','limits']
const showType=k=>k==='logo'||k.startsWith('fig')?'figure':k==='colors'?'design':'text'
const limit=(v,m,M)=>Math.max(m,Math.min(M,v))
import {airway,publishGuide,safeReading} from './publishing-reading.mjs?v=e0e05098b7eaa4'
export async function posterDemo(){
 const files=await Promise.all(['heat','effects','pca'].map(async(k,i)=>{
    const res=await fetch(fileHref('poster-'+k+'.svg'))
    if(!res.ok)throw Error(t('示例图载入失败。','Sample figure unavailable.'))
    const a=await loadPanel(new File([await res.blob()],k+'.svg',{type:'image/svg+xml'}),'GSE52778 '+k,{source:'GSE52778 / RNA-seq / edgeR'})
    a.caption=sampleLabels()[i];a.reading=airway(k);return a
 }))
 return {...initialPoster(),text:demoText(),figures:files,demo:true,origin:'GSE52778 · airway · edgeR 5.1.3 / limma 4.1.5'}
}
export async function mount(main,ctx){
 styleSheet();styleSheet('poster-studio')
 const hand=receive('poster'),seed=ctx.takePoster?.()
 main.innerHTML=`<section class="lx pd" translate="no"><div class="pd-wait">${t('正在铺开画布…','Preparing the canvas…')}</div></section>`
 const el=main.firstChild,$=s=>el.querySelector(s),$$=s=>Array.from(el.querySelectorAll(s)),uris=[],thumbs=new Map()
 const clearURLs=()=>{while(uris.length)URL.revokeObjectURL(uris.pop());thumbs.clear()}
 const imgUri=svg=>{const a=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));uris.push(a);return a}
 const localImage=a=>{if(a.url)return a.url;if(!thumbs.has(a.hash))thumbs.set(a.hash,imgUri(a.svg));return thumbs.get(a.hash)}
 let p=kept?copy(kept):null,model,tab='templates',selected='',undo=[],redo=[],zoom=100,drag=null,typing=null,records=[],refreshing=0,imported=null,cropPage=1,crop=null,draft='',ready=false
 const enter=(q,remember=true)=>{
   if(p&&remember)snapshot()
   p=q;selected='';typing=null;zoom=100
   if(ready){collection.focus();render()}
 }
 const remember=()=>{kept=p}
 const snapshot=()=>{if(!p)return;undo.push(copy(p));if(undo.length>18)undo.shift();redo.length=0;typing=null}
 const changed=()=>{if(p.demo)p.demo=false}
 const restore=(src,dst)=>{if(!src.length)return;dst.push(copy(p));p=src.pop();selected='';typing=null;collection.focus();render()}
 function applyTheme(q,i){
   if(q.format==='material')q.format=q.material&&Math.max(q.material.w,q.material.h)>976?'A0':'A1'
   delete q.material;delete q.frame
   q.theme=i;q.base=themes[i][1];q.accent=themes[i][2];q.type=[2,5].includes(i)?'serif':'sans';q.overrides={}
   return q
 }
 async function runImport(r,blob,label,add=false,read=null){
   const q=add?copy(p):initialPoster()
   if(!add&&r){
      const tx=x=>globalThis.LabLang?.t?.(String(x||''))||String(x||'')
      const cited=(r.trace?.selected||[]).filter(x=>x.status==='已核对').map(x=>x.doi||x.title)
      q.text={...q.text,title:tx(r.title),question:tx(r.question),methods:tx((r.methods||[]).join(' ')),results:tx(r.summary),takeaway:tx(r.summary).split(/(?<=[。.!?])\s+/)[0]||'',limits:tx((r.warnings||[]).join(' ')),sources:[r.source,r.url,...cited].filter(Boolean).join('   '),event:'ResearchLab   /   '+r.key.slice(0,8)}
      q.origin='ResearchLab / '+r.key
      q.annotations=['ResearchLab / '+r.key]
   }else if(!add)q.text.title=label||''
   const b=blob||await ctx.api('results/'+r.key+'/paper/183.png'+(globalThis.FigTheme?.query||''),null,true)
   const a=await loadPanel(new File([b],'figure.'+(b.type==='image/jpeg'?'jpg':'png'),{type:b.type}),label||r?.title)
   a.reading=safeReading(read);a.caption=(a.reading?.caption||label||r?.title||'').slice(0,440);q.figures.push(a);q.demo=false;tab='text';enter(q)
 }
 const stylesFrom=q=>({frame:q.frame,material:q.material,format:q.format,landscape:q.landscape,base:q.base,accent:q.accent,theme:q.theme,type:q.type,body:q.body,heading:q.heading,gutter:q.gutter,emphasis:q.emphasis,grid:q.grid})
 async function handed(a){
   const separate=!!a.fresh||!!(a.project?.title&&kept?.text?.title&&a.project.title!==kept.text.title)
   const q=!separate&&kept&&!kept.demo&&kept.figures.length+(a.figures?.length||1)<=6?copy(kept):initialPoster()
   if(separate&&kept)Object.assign(q,stylesFrom(copy(kept)))
   if(a.project)Object.assign(q.text,a.project)
   if(!q.text.title)q.text.title=a.label||a.source||''
   q.origin=a.source||q.origin
   for(const f of a.figures||(a.file?[a]:[])){
      const image=await loadPanel(f.file,f.label,f);image.caption=(f.caption||f.reading?.caption||f.label||'').slice(0,440);image.stats=f.stats||'';q.figures.push(image)
   }
   q.demo=false;tab=q.figures.length?'figure':'text';enter(q)
 }
 try{
   if(seed)await runImport(seed.run,seed.blob,seed.label,false,seed.reading)
   else if(hand)await handed(hand)
   else if(!p)enter(await posterDemo(),false)
 }catch(ex){ctx.warn(ex.message);if(!p)p=initialPoster();tab='source'}
 if(!el.isConnected)return
 const drop=(id,label,hint,ext,multi='',icon='upload')=>`<label class="pd-drop">${symbol(icon,22)}<span><b>${label}</b><em>${hint}</em></span><input type="file" aria-label="${label}" data-file="${id}" accept="${ext}" ${multi}></label>`
 const collection=posterShelf({el,ctx,current:()=>p,action:act,drop,activeTab:()=>tab,
    activate:(fn,initial)=>{if(!initial)snapshot();fn(p);selected='';render()},
    close:()=>{if($('dialog')?.open)$('dialog').close()},
    render:()=>{if(ready&&el.isConnected)render()}
 })
 const layoutName=()=>p.frame?collectionLabel(p.frame.info):p.material?materialLabel(p.material):themeNames()[p.theme][0]
 const keyOf=m=>m.id+'.'+m.page
 let shelfPage=0
 function incorporate(items){
   const joined=Array.from(new Map([...items,...books].map(m=>[keyOf(m),m])).values())
   if(joined.length>64)throw Error(t('当前收藏超过 64 个版式。请先保存并清空自有版式。','Save and clear the current shelf before going beyond 64 styles.'))
   books=joined;shelfPage=0
 }
 function materialThumb(m,big=false){
   const q=applyMaterial(copy(p),m),img=imgUri(drawPoster(q,layoutPoster(q)))
   const active=p.material&&keyOf(p.material)===keyOf(m)
   const name=materialLabel(m)
   const label=[m.w+' × '+m.h+' mm',m.cols.length+t(' 栏',' col.'),m.type==='serif'?t('衬线','Serif'):t('无衬线','Sans')].join(' · ')
   return `<button type="button" data-act="material" data-v="${keyOf(m)}" class="${big?'':'pd-thumb'}" title="${h(label)}" aria-pressed="${!!active}">${big?'':'<span>'}<img loading="lazy" src="${img}" alt="">${big?'':'</span>'}<b>${h(name)}</b>${big?'<small>'+h(label)+'</small>':''}${active?'<i>✓</i>':''}</button>`
 }
 const visibleBooks=()=>books.slice(6*shelfPage,6*shelfPage+6)
 function shelf(){
   const m=p.material
   const active=m&&!p.frame?`<section class="pd-style-key"><strong>${h(materialLabel(m))}</strong><div><i style="background:${p.base}"></i><i style="background:${p.accent}"></i><span>${m.cols.length}${t(' 栏',' col.')} · ${[m.w,m.h].join(' × ')} mm</span></div>
       ${m.quiet?'<small>'+t('未识别出清晰分栏，已按宽高比选择布局。','Column guides were unclear. The aspect ratio determined the layout.')+'</small>':''}${m.scaled?'<small>'+t('原画布超出海报尺寸范围，已按比例缩放。','The source page was resized proportionally to fit a poster.')+'</small>':''}</section>`:''
   return `<section class="pd-style-in">
      ${drop('materials',t('导入海报模板','Import poster styles'),t('PPTX、POTX、ZIP 或版式 JSON','PPTX, POTX, ZIP or style JSON'),'.pptx,.potx,.zip,.json','multiple')}
      ${active}
      ${books.length?`<div class="pd-row"><strong>${t('我的版式','My styles')} · ${books.length}</strong>${act('exportStyles',t('保存版式包','Save pack'),'pd-inline')}</div>
      <div class="pd-presets">${visibleBooks().map(m=>materialThumb(m)).join('')}</div>
      <div class="pd-row">${books.length>6?act('shelfPage','‹','','-1')+(shelfPage+1)+' / '+Math.ceil(books.length/6)+act('shelfPage','›','','1'):''}${act('forgetStyles',t('清空收藏','Clear shelf'),'pd-inline')}</div>`:''}
      <p class="pd-micro">${t('按页面大小、分栏、标题样式与色彩重新排版。只在本机分析，原文、徽标和图片不进入版式包。刷新前请保存。','Reflows by page size, columns, heading style and colours on this device. Style packs omit text, logos and images. Save before reloading.')}</p>
    </section>`
 }
 function thumbsPanel(){
   const prep=themeNames().map(([name,sub],i)=>{
      const q=applyTheme(copy(p),i)
      // Reuse the same local image URLs across all layouts. Thumbnails use the actual paper contents.
      const m=layoutPoster(q),svg=drawPoster(q,m),uri=imgUri(svg)
      return `<button data-act="theme" data-v="${i}" class="pd-thumb" title="${h(sub)}" aria-pressed="${!p.material&&i===p.theme}"><span><img loading="lazy" src="${uri}" alt=""/></span><b>${h(name)}</b>${!p.material&&p.theme===i?'<i>✓</i>':''}</button>`
   }).join('')
   return `${collection.panel()}<div class="pd-row"><strong>${t('选择版式','Choose a layout')}</strong>${act('gallery',t('大图浏览','Enlarge'),'pd-inline','','expand')}</div>
   ${shelf()}<div class="pd-presets">${prep}${presets.map(m=>materialThumb(m)).join('')}</div><p class="pd-micro">${t('模板会保留文稿和图表，并重排手动移动过的区域。可随时撤销。','Switching preserves your material and resets manual positions. You can undo it.')}</p>
   <div class="pd-choice">${act('orientation',t('横版','Landscape'),p.landscape?'on':'','h')}${act('orientation',t('竖版','Portrait'),!p.landscape?'on':'','v')}</div>
   ${act('blank',t('用当前模板新建','New from this layout'),'pd-fill','','add')}${act('demo',t('载入公开研究示例','Load the public example'),'pd-fill')}`
 }
 function importPanel(){
    return `<div class="pd-row"><strong>${t('从论文提取内容','Extract from a paper')}</strong></div>
    ${drop('paper',t('导入论文','Import a paper'),'DOCX · PPTX · PDF · TXT · Markdown','.docx,.pptx,.pdf,.txt,.md,.markdown','','source')}
    <p class="pd-micro">${t('按章节标题提取原句并标页码。仅处理带文字的 PDF，作者、机构和结论请自行核对。','Sections are extracted verbatim where possible. Verify authors, affiliations and conclusions. A text layer is required.')}</p>
    ${imported?.isPDF?act('crop',t('从 PDF 框选原图','Select an area in the PDF'),'pd-fill','','figure'):''}
    <details><summary>${t('粘贴结构式摘要','Paste a structured abstract')}</summary>${area('draft',t('题名、背景、方法、结果、结论','Title, background, methods, results, conclusions'),draft,8)}${act('abstract',t('提取原句','Extract sections'),'pd-fill')}</details>
    <hr>${select('record',t('本页分析记录','Analyses in this tab'),[['',t('选择一条记录','Select a result')],...records.map(r=>[r.key,r.title+' · '+r.created.slice(0,10)])],'')}
    <div class="pd-row">${act('record',t('填入文稿和图','Use text and plot'),'','replace')}${act('record',t('只加图','Add plot'),'','add')}</div>
    <hr>${drop('project',t('继续编辑工程','Reopen project'),'ResearchLab ZIP','.zip')}
    <small>${h(p.origin)}</small>${p.annotations.length?'<ul class="pd-notes">'+p.annotations.map(v=>'<li>'+h(v)+'</li>').join('')+'</ul>':''}`
 }
 function textPanel(){
   return `<div class="pd-row"><strong>${t('编辑文稿','Edit copy')}</strong><small>${t('点画布可定位','Click a block to edit')}</small></div>
   ${fields().map(([k,n])=>{
     const value=p.text[k]||'',sub=sectionKeys.includes(k),input=(['event','link','contact'].includes(k)?field('txt-'+k,n,value,'maxlength="750"'):area('txt-'+k,n,value,['methods','results','limits'].includes(k)?4:2,'maxlength="11000"'))
     return `<div data-sec="${k}" class="pd-edit ${k===selected?'picked':''}">${input}${sub?`<details><summary>${t('自定小标题','Custom heading')}</summary>${field('head-'+k,t('显示名称','Heading'),p.titles[k]||n,'maxlength="100"')}</details>`:''}</div>`
   }).join('')}${area('notes',t('讲稿与备注，仅写入工程和 PPTX','Speaker notes for the project and PPTX'),p.notes,3,'maxlength="10500"')}`
 }
 function figurePanel(){
    return `<div class="pd-row"><strong>${t('海报图表','Figures')}</strong><small>${p.figures.length} / 6</small></div>
    ${drop('figs',t('添加或拖入多张图','Add or drop figures'),'SVG · PNG · JPEG   /   24 MB','.png,.jpg,.jpeg,.svg','multiple','figure')}
    ${select('grid',t('图组分列','Columns'),[[0,t('按版式自动选择','Automatic')],[1,'1'],[2,'2'],[3,'3']],p.grid)}
    ${p.figures.map((a,i)=>`<section class="pd-fitem ${selected==='fig'+i?'picked':''}" data-sec="fig${i}"><div class="pd-preview"><img src="${localImage(a)}" alt=""><div><b>${String.fromCharCode(65+i)}  ·  ${h(a.name)}</b><small>${a.ext==='svg'?'SVG':a.vb.slice(2).join(' × ')+' px'}</small></div></div>
      ${area('caption-'+i,t('图注','Caption'),a.caption,2,'maxlength="1200"')}
      <div class="pd-row">${act('move','↑','pd-ico',i+'/-1')}${act('move','↓','pd-ico',i+'/1')}<label class="pd-link">${t('替换','Replace')}<input type="file" data-file="replace${i}" accept=".png,.jpg,.jpeg,.svg"></label>${act('remove',t('移除','Remove'),'pd-inline',i)}</div>
    </section>`).join('')}
    ${drop('logo',t('机构或会议标志','Institution or meeting logo'),'SVG · PNG · JPEG','.svg,.png,.jpg,.jpeg')}
    ${p.logo?act('delLogo',t('移除标志','Remove logo'),'pd-inline'):''}
    <p class="pd-micro">${t('图表按原比例显示。可在画布拖动，或在样式中精确设置尺寸。','Aspect ratios are preserved. Drag on canvas or specify exact dimensions under Styles.')}</p>
    ${act('figstudio',t('送到论文组图','Open in figure studio'),'pd-fill','','templates')}`
 }
 const slider=(k,name,v,min=.66,max=1.46)=>`<label class="pd-slider"><b>${name}<output>${Math.round(v*100)}%</output></b><input name="${k}" type="range" min="${min}" max="${max}" step="0.01" value="${v}"></label>`
 const labelFor=id=>posterFields()[id]||(id==='logo'?t('标志','Logo'):id.startsWith('fig')?t('图 ','Figure ')+String.fromCharCode(65+Number(id.slice(3))):id)
 function stylePanel(){
   const opts=model.blocks.filter(b=>b.can).map(b=>[b.id,labelFor(b.id)]),b=model.blocks.find(v=>v.id===selected&&v.can)
   return `<div class="pd-row"><strong>${t('色彩和字体','Palette & type')}</strong>${act('palette',t('用全站配色','Shared palette'),'pd-inline')}</div>
   <div class="pd-colors">${field('base',t('主色','Primary'),p.base,'type="color"')}${field('accent',t('强调','Accent'),p.accent,'type="color"')}</div>
   ${select('type',t('题名字体','Display type'),[['sans',t('无衬线 · 现代','Sans serif')],['serif',t('衬线 · 经典','Serif')]],p.type)}
   ${slider('heading',t('标题字号','Title size'),p.heading)}${slider('body',t('正文和图注','Text & captions'),p.body)}
   ${slider('emphasis',t('核心发现','Takeaway'),p.emphasis)}${slider('gutter',t('分栏间距','Column gap'),p.gutter)}
   <hr>${select('which',t('调整局部','Fine adjustment'),[['',t('选择图文区域','Select an area')],...opts],b?.id||'')}
   ${b?`<div class="pd-units">${['x','y','w','h'].map((k,i)=>field('pos-'+k,[t('左边','Left'),t('上边','Top'),t('宽度','Width'),t('高度','Height')][i]+' mm',(b[k]*model.unit).toFixed(1),'type="number" min="0" step="1"')).join('')}</div>
     ${b.id.startsWith('fig')||b.id==='logo'?'':slider('local',t('局部字号','Local type'),p.scales[b.id]||1,.65,1.6)}
     ${act('release',t('还原本区','Reset this area'),'pd-fill')}`:''}
   ${act('reset',t('恢复自动布局','Reset placement'),'pd-fill')}`
 }
 function checkPanel(){
   const cards=model.blocks.flatMap(b=>b.items.filter(o=>o.type==='image').map(it=>[labelFor(b.id),it.ppi?it.ppi+' ppi':'SVG']))
   return `<div class="pd-row"><strong>${t('导出前检查','Preflight')}</strong><small>${model.W} × ${model.H} mm</small></div>
   <div class="pd-status">${model.issues.map(o=>`<button data-act="issue" data-v="${h(o.id)}" class="${o.hard?'bad':''}">${h(o.msg)}</button>`).join('')||`<div>${symbol('quality')} ${t('未发现明显溢出或缺图。','No overflow or missing images detected.')}</div>`}</div>
   ${cards.map(([k,v])=>`<div class="pd-row"><b>${k}</b><small>${v}</small></div>`).join('')}
   <p class="pd-micro">${t('请人工核对图注、样本数、单位、署名、版权、承办方尺寸和实际打印效果。PPTX 的文本框可编辑。PDF 嵌入字体，图表按独立图像嵌入，SVG 图在这两种格式中转为位图，源文件保存在工程内。','Check captions, sample sizes, units, author names, rights and physical dimensions. PPTX text boxes remain editable. PDF embeds the fonts. Both embed charts as images. Project files keep the original SVGs.')}</p>
   ${act('svg',t('下载矢量版面 SVG','Download SVG'),'pd-fill','','download')}${act('png',t('下载 PNG 预览','Download PNG'),'pd-fill','','download')}
   <hr><b>Paper2Poster</b><p class="pd-micro">${t('工程包同时提供海报文稿、版面说明、配置与外部流程指引。上游模型独立运行，需自行核对成本、环境和论文授权。','The project includes copy, layout, configuration and an optional upstream runbook. External models run separately. Review costs, environment and permissions.')}</p>
   ${act('kit',t('导出 Paper2Poster 交接包','Export Paper2Poster kit'),'pd-fill','','download')}
   <a href="${fileHref('Paper2Poster-toolkit.zip')}" download>${t('官方技能与 MIT 许可','Official skill and MIT licence')}</a>
   <div class="pd-links"><a target="_blank" rel="noopener noreferrer" href="https://github.com/Paper2Poster/Paper2Poster">Paper2Poster</a><a target="_blank" rel="noopener noreferrer" href="https://guides.library.yale.edu/academic-poster-resources/alternative-templates">Yale</a><a target="_blank" rel="noopener noreferrer" href="https://guides.library.ucdavis.edu/better-scientific-poster/templates">BetterPoster</a><a target="_blank" rel="noopener noreferrer" href="https://github.com/anishathalye/gemini">Gemini</a><a target="_blank" rel="noopener noreferrer" href="https://github.com/gitbrent/PptxGenJS">PptxGenJS</a></div>
   ${/GSE52778/.test(p.origin)?`<a href="${fileHref('poster-airway-data.zip')}" download>${t('示例图源数据和 R 方法','Demo data & R methods')}</a>`:''}`
 }
 function inspector(){
   clearURLs()
   const panels={templates:thumbsPanel,figure:figurePanel,design:stylePanel,source:importPanel,text:textPanel,quality:checkPanel}
   $('#pdFields').innerHTML=panels[tab]()
   collection.images()
   $('#pdFields').scrollTop=0
   $$('[data-act="tab"]').forEach(a=>a.setAttribute('aria-pressed',String(a.dataset.v===tab)))
 }
 function picture(){
   model=layoutPoster(p)
   const holder=$('#pdArt')
   holder.style.width=zoom+'%';holder.style.aspectRatio=model.W+'/'+model.H
   const board=$('.pd-board'),pad=parseFloat(getComputedStyle($('.pd-mat')).paddingTop)||20
   if(board.clientHeight>220&&innerWidth>880)holder.style.maxWidth=Math.max(180,(board.clientHeight-2*pad)*model.W/model.H)*zoom/100+'px'
   else holder.style.maxWidth=''
   holder.innerHTML=drawPoster(p,model,{selected})
   $('#pdZoom').textContent=zoom+'%'
   $('#pdSize').textContent=model.W+' × '+model.H+' mm'
   const check=$('#pdCheck')
   check.innerHTML=symbol('quality',16)+' '+(model.issues.length?model.issues.length+' '+t('项提醒','checks'):t('版面检查','Preflight'))
   check.className=model.issues.some(x=>x.hard)?'pd-hard':model.issues.length?'pd-attn':''
   $('#pdFlag').textContent=p.demo?t('公开数据示例 · GSE52778','Public example · GSE52778'):(p.origin?p.origin.split(' / ')[0]:t('当前工程','Current project'))
   $('#pdCurr').textContent=selected?labelFor(selected):layoutName()
   $('[data-act="undo"]').disabled=undo.length===0;$('[data-act="redo"]').disabled=redo.length===0
   const notes=$('[data-pd-notes]')
   const key=p.figures.map(a=>a.hash+'|'+a.caption).join('\u001f')
   if(notes&&notes._key!==key){notes._key=key;notes.innerHTML=publishGuide(p.figures)}
   remember()
 }
 function switchTab(id,focus=false){
   tab=id;inspector()
   if(focus&&selected){
     const input=$('[data-sec="'+selected+'"] textarea')||$('[data-sec="'+selected+'"] input')
     if(input){input.focus({preventScroll:true});$('#pdFields').scrollTop=Math.max(0,input.getBoundingClientRect().top-$('#pdFields').getBoundingClientRect().top-66)}
   }
 }
 function render(){
   const expanded=el.classList.contains('expanded')
   el.innerHTML=`<div class="pd-head"><div><div class="pd-path"><a href="#tools">${t('全部工具','Tools')}</a><span>/</span><a href="#poster/classic">${t('基础版','Classic')}</a><span>/</span>${act('diagram',t('技术路线图 · Visio / Word','Roadmap · Visio / Word'),'pd-bridge','map')}<span>/</span>${act('diagram',t('图形摘要','Graphical abstract'),'pd-bridge','abstract')}</div><h1>${t('学术海报设计室','Poster studio')}</h1></div>
   <div class="pd-actions">${collection.headline()}${act('import',t('导入论文','Import paper'),'','','upload')}${act('project',t('保存工程','Save project'),'','','download')}${act('pptx',t('可编辑 PPTX','Editable PPTX'))}${act('pdf',t('导出 PDF','Export PDF'),'main','','download')}</div></div>
   ${collection.showcase()}
   <div class="pd-window">
   <aside class="pd-side"><div class="pd-tabs">${Object.entries(names()).map(([id,name])=>act('tab',name,'',id,id)).join('')}</div><div id="pdFields"></div></aside>
   <div class="pd-view">
      <div class="pd-ruler"><div>${ico('undo',t('撤销','Undo'))}${ico('redo',t('重做','Redo'))}<span></span>
         <select name="format" aria-label="${t('纸张尺寸','Paper size')}">${p.material?`<option value="material" ${p.format==='material'?'selected':''}>${p.frame?(p.frame.info.code.includes('-A0-')?'A0 · '+t('原底版','Original'):'90 × 120 cm · '+t('原底版','Original')):t('模板尺寸','Original size')}</option>${p.frame&&p.frame.info.code.includes('-A0-')&&collection.match(p.landscape,'90')?'<option value="native90">90 × 120 cm</option>':''}`:''}${Object.keys(formats).filter(k=>!(p.frame?.info.code.includes('-A0-')&&k==='A0')).map(k=>`<option ${p.format===k?'selected':''} value="${k}">${k==='US'?'36 × 48 in':k==='square'?t('方形','Square'):k}</option>`).join('')}</select>
         ${act('orientation',p.landscape?t('横版','Landscape'):t('竖版','Portrait'),'','flip','swap')}</div>
         <div>${act('zoom','−','pd-ico','-15')}<button id="pdZoom" data-act="zoom" data-v="0"></button>${act('zoom','+','pd-ico','15')}${ico('expand',expanded?t('收起','Exit focus mode'):t('专注模式','Focus mode'),'expand')}</div></div>
      <div class="pd-board"><div class="pd-mat"><div id="pdArt" tabindex="0" aria-label="${t('海报画布','Poster canvas')}"></div></div></div>
      <div class="pd-base"><div><span id="pdFlag"></span><b id="pdSize"></b></div><div><span id="pdCurr"></span><button data-act="tab" data-v="quality" id="pdCheck"></button></div></div>
   </div></div>
   <div class="pd-row pd-after"><span>${t('单击图文编辑，拖动可移动，右下角可调大小。刷新前请保存工程。','Select to edit, drag to move, pull the corner to resize. Save your project before reloading.')}</span>
   <a href="#poster/classic">${t('使用原单图版','Use classic one-figure layout')}</a></div>
   <div data-pd-notes></div><dialog class="pd-modal"></dialog>`
   picture();inspector();interactive()
 }
 function selectBlock(id,focus=true){
   selected=id;picture()
   if(tab!=='design'||id==='colors')switchTab(showType(id),focus)
   else inspector()
 }
 function shift(b,dx,dy,size=false){
   const x=size?b.x:limit(b.x+dx,0,model.w-b.w),y=size?b.y:limit(b.y+dy,0,model.h-b.h)
   const w=size?limit(b.w+dx,22,model.w-x):b.w,h=size?limit(b.h+dy,10,model.h-y):b.h
   p.overrides[b.id]=[x/model.w,y/model.h,w/model.w,h/model.h].map(v=>limit(v,0,1))
 }
 function interactive(){
   const art=$('#pdArt')
   art.onpointerdown=ev=>{
      if(ev.button!==0)return
      const target=ev.target.closest('[data-box]')
      if(!target){selected='';picture();return}
      const b=model.blocks.find(q=>q.id===target.dataset.box)
      if(!b)return
      ev.preventDefault();selected=b.id
      art.setPointerCapture(ev.pointerId)
      drag={x:ev.clientX,y:ev.clientY,b,size:ev.target.hasAttribute('data-knob'),scale:model.w/art.getBoundingClientRect().width}
      art.focus({preventScroll:true});picture()
   }
   art.onpointermove=ev=>{
     if(!drag)return
     const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y
     if(Math.abs(dx)+Math.abs(dy)<4&&!drag.modified)return
     if(!drag.modified){snapshot();drag.modified=true}
     shift(drag.b,dx*drag.scale,dy*drag.scale,drag.size);picture()
   }
   art.onpointercancel=()=>{drag=null}
   art.onpointerup=ev=>{
     if(!drag)return
     if(art.hasPointerCapture(ev.pointerId))art.releasePointerCapture(ev.pointerId)
     const moved=drag.modified;drag=null
     if(!moved)selectBlock(selected)
     else if(tab==='design'||tab==='quality'||tab==='templates')inspector()
   }
   art.onkeydown=ev=>{
     if(!selected)return
     const shifts={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}
     if(!shifts[ev.key])return
     const b=model.blocks.find(q=>q.id===selected);if(!b)return
     ev.preventDefault();snapshot()
     shift(b,...shifts[ev.key].map(x=>x*(ev.shiftKey?5:1)/model.unit),ev.altKey);picture()
   }
 }
 function gallery(){
   const d=$('dialog')
   d.innerHTML=`<div class="pd-row"><h2>${t('为当前研究选择版式','Choose a layout for this study')}</h2>${ico('close',t('关闭','Close'))}</div><div class="pd-bigthumbs">${themeNames().map(([name,sub],i)=>{
      const q=applyTheme(copy(p),i)
      return `<button data-act="theme" data-v="${i}" aria-pressed="${!p.material&&p.theme===i}"><img src="${imgUri(drawPoster(q,layoutPoster(q)))}" alt=""><b>${name}</b><small>${sub}</small></button>`
   }).join('')}${[...visibleBooks(),...presets].map(m=>materialThumb(m,true)).join('')}</div>`
   d.showModal()
 }
 function applyPaper(pages,origin){
   const extracted=structuredExcerpt(pages),q={...initialPoster(),...stylesFrom(p)}
   Object.assign(q.text,extracted.fields);q.origin=origin;q.annotations=extracted.notes
   tab=imported?.isPDF?'source':'text';enter(q)
   if(!extracted.fields.methods&&!extracted.fields.results)ctx.warn(t('未找到标准方法和结果标题，请粘贴结构摘要或手动填写。','Methods and results headings were not found. Paste a structured abstract or fill in manually.'))
 }
 async function cropPaper(){
   if(!imported?.isPDF)throw Error(t('请先导入 PDF。','Import a PDF first.'))
   if(p.figures.length>=6)throw Error(t('最多 6 幅图。','Up to 6 figures.'))
   const d=$('dialog')
   const cv=await pageCanvas(imported.bytes,cropPage,3.6)
   d.innerHTML=`<div class="pd-row"><strong>${t('拖动选择图表并核对版权和图注','Drag to select a figure. Verify rights and caption.')}</strong>${ico('close',t('关闭','Close'))}</div>
     <div class="pd-row"><div>${act('page','‹','','-1')} ${cropPage} / ${imported.pages.length} ${act('page','›','','1')}</div>${act('keepCrop',t('加入海报','Add to poster'),'main')}</div><div class="pd-crop"><i></i></div>`
   const holder=$('.pd-crop');holder.prepend(cv)
   if(!d.open)d.showModal()
   let start=null
   crop=null
   const point=ev=>{const b=cv.getBoundingClientRect();return [limit((ev.clientX-b.left)/b.width,0,1),limit((ev.clientY-b.top)/b.height,0,1)]}
   cv.onpointerdown=ev=>{cv.setPointerCapture(ev.pointerId);start=point(ev)}
   cv.onpointermove=ev=>{
     if(!start)return
     const [x,y]=point(ev),a=Math.min(x,start[0]),b=Math.min(y,start[1]),w=Math.abs(x-start[0]),h=Math.abs(y-start[1])
     crop=[a,b,w,h]
     Object.assign($('.pd-crop i').style,{left:100*a+'%',top:100*b+'%',width:w*100+'%',height:h*100+'%'})
   }
   cv.onpointerup=()=>{start=null}
 }
 async function addCrop(){
   if(!crop||crop[2]<.02||crop[3]<.02)throw Error(t('请先框选区域。','Draw a rectangle first.'))
   const cv=$('.pd-crop canvas'),dst=document.createElement('canvas')
   let [x,y,w,h]=crop.map((v,i)=>Math.round(v*(i%2?cv.height:cv.width)))
   dst.width=w;dst.height=h;dst.getContext('2d').drawImage(cv,x,y,w,h,0,0,w,h)
   const file=new File([await new Promise(ok=>dst.toBlob(ok,'image/png'))],'p'+cropPage+'.png',{type:'image/png'})
   const panel=await loadPanel(file,'p. '+cropPage,{source:imported.hash+' / '+cropPage+' / '+crop.join(',')})
   snapshot();changed();p.figures.push(panel);tab='figure';$('dialog').close();render()
 }
 async function filesIn(id,files){
   if(!files.length)return
   const f=files[0]
   if(id==='privatePack'||((id==='materials'||id==='project')&&/^ResearchLab-Poster-Library(?: \(\d+\))?\.zip$/i.test(f.name))){
      tab='templates';await collection.open(f);return
   }
   if(id==='materials'){
      const items=await filesToMaterials(files)
      if(!el.isConnected)return
      incorporate(items);tab='templates'
      if(items.length===1){snapshot();applyMaterial(p,items[0]);selected=''}
      render()
      return
   }
   if(id==='project'){
      if(f.size>140*1024**2)throw Error(t('工程过大。','Project too large.'))
      const q=await restoreProject(new Uint8Array(await f.arrayBuffer()))
      if(q.material&&!q.frame&&!presets.some(m=>m.id===q.material.id)&&books.length<64)incorporate([q.material])
      imported=null;tab='templates';enter(q);return
   }
   if(id==='paper'){
      imported=await manuscript(f);cropPage=1
      applyPaper(imported.pages,f.name+' / SHA-256 '+imported.hash)
      return
   }
   if(id==='figs'&&files.length+(p.demo?0:p.figures.length)>6)throw Error(t('每张海报最多 6 幅图。','A poster accepts up to 6 figures.'))
   if(files.reduce((v,x)=>v+x.size,0)>78000000)throw Error(t('单次选择的图像请控制在 78 MB 内。','Keep each selection under 78 MB.'))
   const panels=[]
   for(const file of files)panels.push(await loadPanel(file))
   snapshot()
   if(id==='logo'){p.logo=panels[0];selected='logo'}
   else if(id.startsWith('replace')){
     const i=Number(id.slice(7));p.figures[i]=panels[0];selected='fig'+i
   }else{
     if(p.demo)p={...initialPoster(),...stylesFrom(p)}
     p.figures.push(...panels);p.overrides={};selected='fig'+(p.figures.length-1)
   }
   if(p.demo&&id==='logo')p={...p,demo:true}
   else changed()
   tab='figure';render()
 }
 async function deliver(kind){
   if(kind!=='project'&&kind!=='kit'&&model.issues.some(i=>i.hard)){
      switchTab('quality');ctx.warn(t('请先处理标红的版面问题，工程可随时保存。','Resolve the highlighted issues first. You can save a draft at any time.'));return
   }
   const file='ResearchLab-Poster-'+(p.frame?.info.code||p.format)+(p.demo?'-GSE52778':'')
   await ctx.work(t('正在生成海报文件','Generating the poster'),async()=>{
      const q=copy(p),m=layoutPoster(q)
      if(kind==='pdf')save(file+'.pdf',await toPDF(q,m),'application/pdf')
      if(kind==='pptx')save(file+'.pptx',await toPPTX(q,m),'application/vnd.openxmlformats-officedocument.presentationml.presentation')
      if(kind==='svg')save(file+'.svg',drawPoster(q,m),'image/svg+xml')
      if(kind==='png')save(file+'.png',await asPNG(drawPoster(q,m),Math.min(4400,Math.round(4400*m.W/m.H))),'image/png')
      if(kind==='project'||kind==='kit'){
         const total=[...q.figures,...q.logo?[q.logo]:[],...q.frame?[q.frame.background]:[]].reduce((n,a)=>n+a.bytes.length,0)
         if(total>133*1024**2)throw Error(t('项目太大，请减少原图大小。','Reduce image file sizes to save the project.'))
         save(file+(kind==='kit'?'-Paper2Poster':'-Project')+'.zip',kind==='kit'?await paper2PosterKit(q,m):zip(projectContents(q,m,false)),'application/zip')
      }
      globalThis.LabAudit?.record?.('poster/'+kind,{size:q.format,orientation:q.landscape?'landscape':'portrait',sources:q.figures.map(x=>x.hash)},{template:q.material?.id||themes[q.theme][0],issues:m.issues,dimensions:[m.W,m.H],n:q.figures.length})
   })
 }
 el.addEventListener('input',ev=>{
   const o=ev.target,k=o.name
   if(!k||o.tagName==='SELECT'||o.type==='file')return
   if(k==='draft'){draft=o.value;return}
   if(typing!==o){snapshot();typing=o}
   if(k.startsWith('txt-')){p.text[k.slice(4)]=o.value;changed()}
   else if(k.startsWith('head-'))p.titles[k.slice(5)]=o.value
   else if(k.startsWith('caption-')){p.figures[Number(k.slice(8))].caption=o.value;changed()}
   else if(k==='base'||k==='accent'||k==='notes')p[k]=o.value
   else if(o.type==='range'){
     if(k==='local')p.scales[selected]=+o.value
     else p[k]=+o.value
     o.parentElement.querySelector('output').textContent=Math.round(+o.value*100)+'%'
   }else if(k.startsWith('pos-')){
      const b=model.blocks.find(x=>x.id===selected)
      if(!b||!o.value||!Number.isFinite(+o.value))return
      const v=k.slice(4)
      const delta=+o.value/model.unit-b[v]
      shift(b,['x','w'].includes(v)?delta:0,['y','h'].includes(v)?delta:0,['w','h'].includes(v))
   }
   picture()
 })
 el.addEventListener('change',ev=>{
    const o=ev.target,k=o.name
    typing=null
    if(o.type==='file'){
       const files=Array.from(o.files);o.value=''
       return ctx.work(t('正在导入','Importing'),()=>filesIn(o.dataset.file,files))
    }
    if(k==='which'){selected=o.value;picture();inspector()}
    else if(['format','type','grid'].includes(k)){
       if(k==='format'&&p.frame&&o.value!=='material'){
          const same=o.value==='A0'||o.value==='native90'?collection.match(p.landscape,o.value==='A0'?'A0':'90'):null
          if(same)return collection.switchTo(same.code)
          if(o.value==='native90'){o.value='material';ctx.warn(t('该尺寸需要原始素材库。','This size requires the source library.'));return}
          snapshot();delete p.frame
       }else snapshot();p[k]=k==='grid'?+o.value:o.value
       if(k!=='type'){p.overrides={};selected=''}
       render()
    }
 })
 el.addEventListener('dragover',ev=>{if(ev.dataTransfer.types.includes('Files'))ev.preventDefault()})
 el.addEventListener('drop',ev=>{
   if(!ev.dataTransfer.files.length)return
   ev.preventDefault()
   const arr=Array.from(ev.dataTransfer.files),key=ev.target.closest('.pd-drop')?.querySelector('input')?.dataset.file||(/\.(pptx|potx|json)$/i.test(arr[0].name)?'materials':/\.zip$/i.test(arr[0].name)?'project':/\.(docx|pdf|md|txt)$/i.test(arr[0].name)?'paper':'figs')
   ctx.work(t('正在导入','Importing'),()=>filesIn(key,arr))
 })
 el.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&!$('dialog').open)el.classList.remove('expanded')
    if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='z'&&!['INPUT','TEXTAREA'].includes(ev.target.tagName)){ev.preventDefault();ev.shiftKey?restore(redo,undo):restore(undo,redo)}
 })
 const exportActions=Object.fromEntries(['pdf','pptx','svg','png','project','kit'].map(k=>[k,()=>deliver(k)]))
 useButtons(el,ctx,{
   ...exportActions,...collection.events,tab:b=>switchTab(b.dataset.v),gallery,close:()=>$('dialog').close(),
   material:b=>{
      const m=[...books,...presets].find(item=>keyOf(item)===b.dataset.v)
      if(!m)return
      if($('dialog').open)$('dialog').close()
      snapshot();applyMaterial(p,m);selected='';render()
   },
   exportStyles:()=>save('ResearchLab-Poster-Styles.json',materialPack(books),'application/json'),
   shelfPage:b=>{shelfPage=(shelfPage+Number(b.dataset.v)+Math.ceil(books.length/6))%Math.ceil(books.length/6);render()},
   forgetStyles:()=>{books=[];shelfPage=0;render()},
   theme:b=>{if($('dialog').open)$('dialog').close();snapshot();applyTheme(p,+b.dataset.v);selected='';render()},
   undo:()=>restore(undo,redo),redo:()=>restore(redo,undo),
   blank:()=>{const q={...initialPoster(),...stylesFrom(p)};tab='source';enter(q)},
   demo:()=>ctx.work(t('载入示例','Loading example'),async()=>{const q=await posterDemo();Object.assign(q,stylesFrom(p));tab='templates';enter(q)}),
   orientation:b=>{
      const wide=b.dataset.v==='flip'?!p.landscape:b.dataset.v==='h'
      if(wide===p.landscape)return
      if(p.frame){
        const next=collection.match(wide)
        if(next)return collection.switchTo(next.code)
        throw Error(t('选择另一方向需要重新打开个人素材库，或先选择其他版式。','Open the private library to switch orientation or select another layout first.'))
      }
      snapshot();p.landscape=wide;p.overrides={};selected='';render()
   },
   expand:()=>{el.classList.toggle('expanded');render()},zoom:b=>{zoom=+b.dataset.v?limit(zoom+Number(b.dataset.v),40,300):100;picture()},
   import:()=>{switchTab('source');$('[data-file="paper"]').click()},
   abstract:()=>{if(!draft.trim())throw Error(t('请先粘贴正文或摘要。','Paste text or an abstract first.'));imported=null;applyPaper([draft],t('粘贴文稿','Pasted text'))},
   crop:()=>ctx.work(t('提取 PDF 页面','Loading a page'),cropPaper),page:b=>{cropPage=limit(cropPage+Number(b.dataset.v),1,imported.pages.length);return cropPaper()},keepCrop:addCrop,
   record:b=>ctx.work(t('准备结果','Preparing results'),async()=>{
     const k=$('[name="record"]').value;if(!k)throw Error(t('请先选择分析记录。','Select an analysis.'))
     if(b.dataset.v==='add'&&p.figures.length>=6)throw Error(t('最多 6 张图。','Up to 6 figures.'))
     await runImport(await ctx.api('results/'+k),null,'',b.dataset.v==='add')
   }),
   move:b=>{const [i,v]=b.dataset.v.split('/').map(Number),j=i+v;if(j<0||j>=p.figures.length)return;snapshot();[p.figures[i],p.figures[j]]=[p.figures[j],p.figures[i]];selected='fig'+j;render()},
   remove:b=>{snapshot();p.figures.splice(+b.dataset.v,1);selected='';p.overrides={};changed();render()},
   delLogo:()=>{snapshot();p.logo=null;selected='';render()},
   palette:()=>{snapshot();[p.base,p.accent]=palette();render()},
   issue:b=>selectBlock(b.dataset.v),release:()=>{snapshot();delete p.overrides[selected];delete p.scales[selected];render()},
   reset:()=>{snapshot();p.overrides={};p.scales={};render()},
   diagram:btn=>{
      remember()
      const project={...p.text},f=p.figures?.[0]
      const asset=f&&btn.dataset.v==='abstract'?{file:new File([f.ext==='svg'?f.svg:f.bytes],'figure.'+f.ext),label:f.label}:{}
      sendTo('roadmap',{...asset,project,source:p.origin||t('海报设计室','Poster studio'),mode:btn.dataset.v,text:[p.text.title,p.text.question,p.text.methods,p.text.results,p.text.takeaway].filter(Boolean).join('\n')})
   },
   figstudio:async()=>{
      if(!p.figures.length)throw Error(t('请先添加图表。','Add figures first.'))
      const r=await fetch(new URL('./figstudio.js?v=e0e05098b7eaa4',import.meta.url),{method:'HEAD'})
      if(!r.ok||!r.headers.get('content-type')?.includes('javascript')){tab='quality';inspector();throw Error(t('请先导出 SVG 或工程。','Export SVG or the project first.'))}
      sendTo('figstudio',{panels:p.figures,title:p.text.title})
   }
 })
 ready=true
 render()
 await collection.init()
 if(!el.isConnected)return
 if(typeof ResizeObserver==='function'){
    const ro=new ResizeObserver(()=>{if(!el.isConnected){ro.disconnect();return}if(!drag&&$('#pdArt'))picture()})
    ro.observe(el)
    window.addEventListener('hashchange',()=>ro.disconnect(),{once:true})
 }
 Promise.resolve(ctx.api('history')).then(v=>{if(!el.isConnected||!Array.isArray(v))return;records=v;if(tab==='source'&&!$('[name="record"]')?.value)inspector()}).catch(()=>{})
 listenWhileMounted(el,()=>{
    if(p.demo){p.text=demoText();const captions={};['heat.svg','effects.svg','pca.svg'].forEach((n,i)=>captions[n]=sampleLabels()[i]);for(const a of p.figures)if(captions[a.name])a.caption=captions[a.name]}
    p.lang=english()?'en':'zh';render()
 })
 window.addEventListener('hashchange',()=>{if(el.isConnected&&location.hash==='#poster')return;clearURLs();kept=p;imported=null},{once:true})
}
