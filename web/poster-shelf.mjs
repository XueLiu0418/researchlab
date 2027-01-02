import {t,h,save} from './labkit.mjs?v=e268544052fa96'
import {sourceURL} from './poster-editions.mjs?v=e268544052fa96'
import {siteCollection,deviceCollection,unpackCollection,onDevice,collectionLabel,collectionTitle,collectionName,collectionSize,variantOf,useFrame} from './poster-collection.mjs?v=e268544052fa96'
let session=null
const mime='application/vnd.openxmlformats-officedocument.presentationml.presentation'
export function posterShelf({el,ctx,current,action,drop,activate,render,close,activeTab}){
 let shelf=session,variant=current()?.frame?variantOf(current().frame.info):'A0-P',turn=0,warning='',forget=false
 const node=q=>el.querySelector(q)
 const active=()=>current()?.frame?.info
 const previous=()=>active()?.code
 const entries=()=>shelf?.items||[]
 const list=()=>entries().filter(q=>variantOf(q)===variant)
 const baseCode=()=>previous()?.slice(0,2)||list()[0]?.code.slice(0,2)
 const variants=()=>new Set(entries().map(variantOf))
 const choose=(k,name,v)=>`<button type="button" data-act="libraryVariant" data-v="${h(k)}" aria-pressed="${v}"${variants().has(k)?'':' disabled'}>${h(name)}</button>`
 const picker=()=>{
   const [fmt,dir]=variant.split('-')
   return `<div class="pd-select-row"><div>${choose('A0-'+dir,'A0',fmt==='A0')}${choose('90-'+dir,'90 × 120 cm',fmt==='90')}</div><div>${choose(fmt+'-P',t('竖版','Portrait'),dir==='P')}${choose(fmt+'-L',t('横版','Landscape'),dir==='L')}</div></div>`
 }
 function cards(big=false,paper=variant){
    const preview=builtin()?t('放大预览','Preview'):t('查看原稿','View original')
    return `<div class="pd-cards ${big?'roomy':''} ${paper.endsWith('L')?'horizontal':''}">${entries().filter(x=>variantOf(x)===paper).map(item=>{
      const {code}=item,used=previous()===code&&active()?.checks[0]===item.checks[0],title=collectionTitle(item),label=collectionLabel(item)
      return `<div class="pd-card">
       <button type="button" data-act="useCanvas" data-v="${code}" title="${h(label)}" aria-label="${h(t('套用 ','Apply ')+label)}" aria-pressed="${used}">
        <span class="pd-card-preview"><img data-private-image="${code}" alt="${h(title)}"></span>
        <span class="pd-card-name"><strong>${code.slice(0,2)}</strong><b>${h(collectionName(item))}</b></span>
        ${big?`<small>${item.width} × ${item.height} mm · ${item.columns} ${t('栏','columns')}</small>`:''}
        ${used?'<span class="pd-card-current">✓</span>':''}
       </button>
       <button data-act="previewCanvas" data-v="${code}" type="button" title="${preview}" aria-label="${h(preview+' '+label)}"><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6M6.5 10h7M10 6.5v7"/></svg></button>
      </div>`
    }).join('')}</div>`
 }
 function showcase(){
   if(!shelf)return `<section class="pd-welcome"><div><b>${t('PPT 海报模板库','Poster templates')}</b><small>${warning||t('正在载入 6 套设计的横竖版预览…','Loading six poster families…')}</small></div>${action('libraryAll',t(warning?'重新载入':'打开模板库',warning?'Retry':'View templates'),'pd-edition-button')}</section>`
   return `<section class="pd-welcome" aria-label="${t('海报模板快捷选择','Quick template selection')}">
   <div><strong>${t('PPT 海报模板','PPT templates')}</strong><small>${new Set(entries().map(a=>a.code.slice(0,2))).size} ${t('套','series')} · ${entries().length} ${t('个版式','layouts')}</small></div>
   <div class="pd-quick-list">${list().map(a=>`<button type="button" data-act="posterQuick" data-v="${a.code}" aria-label="${h(t('套用 ','Apply ')+collectionLabel(a))}" title="${h(collectionLabel(a))}" aria-pressed="${previous()===a.code&&picked()}"><img data-private-image="${a.code}" alt=""><span>${h(collectionName(a))}</span></button>`).join('')}</div>
   ${action('libraryAll',t('查看全部','View all')+' '+entries().length+' ↗','pd-all-btn')}
   </section>`
 }
 function allLayouts(){
   const title=builtin()?t('PPT 海报模板库','PPT poster templates'):t('我的海报模板','My poster templates')
   const variantsList=['A0-P','A0-L','90-P','90-L'].filter(k=>variants().has(k))
   const label=k=>(k.startsWith('90-')?'90 × 120 cm':'A0')+' · '+(k.endsWith('L')?t('横版','Landscape'):t('竖版','Portrait'))
   const groups=variantsList.map(k=>`<section data-layout-key="${k}"><h3>${label(k)}</h3>${cards(true,k)}</section>`).join('')
   showDialog(`<div class="pd-catalogue"><div class="pd-catalog-top"><div class="pd-row"><h2>${title} <span>${entries().length}</span></h2>${dismiss()}</div>
    <div class="pd-filter-tabs" role="group" aria-label="${t('规格筛选','Filter by format')}">${['all',...variantsList].map(k=>`<button data-act="libraryFilter" type="button" data-v="${k}" aria-pressed="${k==='all'}">${k==='all'?t('全部','All'):label(k)}</button>`).join('')}</div></div>
    <p class="pd-guidance">${t('单击缩略图直接套用，放大镜可看细节。保留现有研究内容、署名和图表，可撤销。','Click to apply or use the magnifier for a closer look. Your study content, authors and figures stay editable. Undo is available.')}</p>
    ${groups}<div class="pd-guidance">${builtin()?t('所有人可编辑并导出演示版式。随包 PPTX 原稿单独保存在授权账号的素材库，在放大预览内打开。','Edit and export any layout. Original decks are in the account library, linked from the full previews.'):t('当前素材仅在此设备上读取。','This library is read only on this device.')}</div>
   </div>`)
 }
 function filterFormat(k){
   const dlg=node('dialog')
   if(!dlg?.open||!dlg.querySelector('.pd-catalogue'))return
   for(const a of dlg.querySelectorAll('[data-layout-key]'))a.hidden=k!=='all'&&a.dataset.layoutKey!==k
   for(const a of dlg.querySelectorAll('[data-act="libraryFilter"]'))a.setAttribute('aria-pressed',String(a.dataset.v===k))
   dlg.scrollTop=0
 }
 async function openAll(){
   if(!shelf)await open(null,false)
   if(shelf&&el.isConnected)allLayouts()
 }
 function images(){
    const selected=shelf
    if(!selected)return
    for(const img of el.querySelectorAll('img[data-private-image]:not([src])')){
      const code=img.dataset.privateImage
      selected.preview(code).then(uri=>{if(selected===shelf&&img.isConnected)img.src=uri}).catch(()=>{if(img.isConnected)img.alt=t('预览校验失败','Preview checksum failed')})
    }
 }
 const picked=()=>shelf?.find(previous())?.checks[0]===active()?.checks[0]&&!!active()
 const builtin=()=>shelf?.mode==='edition'
 const sourceButton=code=>builtin()?`<a class="pd-source-file" target="_blank" rel="noreferrer" href="${sourceURL(code)}" title="${t('请登录有权限的 GitHub 账号','Sign in to the GitHub account with library access')}">${t('GitHub 原稿','Source PPTX')} ↗</a>`:action('originalCanvas',t('另存原版 PPTX','Save original PPTX'),'pd-inline',code,'download')
 const fileButton=()=>drop('privatePack',t('打开个人素材库','Open a private library'),t('ResearchLab 素材包 ZIP · 仅本机读取','ResearchLab collection ZIP · on this device'),'.zip')
 function panel(){
    const info=active()
    const desc=info?`<section class="pd-active-design"><b>${h(collectionLabel(info))}</b><div>${info.width} × ${info.height} mm · ${info.columns} ${t('栏','columns')}</div>
     ${picked()?`<div class="pd-row">${action('previewCanvas',builtin()?t('查看示例','Preview sample'):t('对照原稿','See original'),'pd-inline',info.code)}${sourceButton(info.code)}</div>`:''}
     <p>${t('画布使用原底版。题名、署名、图文与二维码来自当前工程，导出时不含模板示例内容。','The original backdrop carries your study, figures and QR code. Sample copy is excluded.')}</p></section>`:''
    if(!shelf)return `${desc}<div class="pd-collection-drop">${action('libraryAll',t('打开内置 PPT 模板库','Open PPT templates'),'pd-fill','','templates')}<p class="pd-micro">${t('也可导入自己的 PPTX 或素材包。','You can also open your own PPTX files or a private library.')}</p>${fileButton()}</div>${warning?`<p role="status">${h(warning)}</p>`:''}`
    const count=new Set(entries().map(x=>x.code.slice(0,2))).size
    return `<div class="pd-collection">
      <div class="pd-row"><strong>${builtin()?t('PPT 海报模板','PPT templates'):t('我的海报','My posters')}</strong>${action('libraryView',t('放大浏览','Browse'),'pd-inline','','expand')}</div>
      <div class="pd-collection-count">${count} ${t('套','designs')} · ${entries().length} ${t('个版式','layouts')}<span>${builtin()?t('已内置','Included'):shelf.mode==='local'?t('本机素材库','On device'):shelf.mode==='saved'?t('已记住','Saved'):t('本次使用','This tab')}</span></div>
      ${picker()}${cards()}${desc}
      ${builtin()?`<p class="pd-micro">${t('选择卡片即可套用。可编辑 PPTX 会带入当前研究。查看随包原稿需登录素材库账号。','Choose a layout to reflow your study. Export an editable PPTX. Original files use your GitHub library account.')}</p><details class="pd-collection-drop"><summary>${t('个人模板素材库','Private template library')}</summary>${fileButton()}</details>`:shelf.mode==='local'?'':`<div class="pd-row">${shelf.mode==='session'?action('retainLibrary',t('在此浏览器记住','Keep in this browser'),'pd-inline'):''}${action('clearLibrary',forget?t('确认移除','Confirm removal'):t('移除素材库','Remove library'),'pd-inline')}${forget?action('noClear',t('取消','Cancel'),'pd-inline'):''}</div>
      <p class="pd-micro">${t('记住会在此站点的浏览器存储中保留原模板。请勿在共享设备操作。移除只影响浏览器副本。','Keeping retains the original templates for this site. Avoid shared devices. Removing only clears the browser copy.')}</p>`}
      <p class="pd-micro" ${builtin()?'hidden':''}>${t('点击模板套用。放大镜用于查看原稿。请按授权范围使用，勿转发模板包。','Click a design to apply. Use the magnifier to view the original. Respect the licence and keep the collection private.')}</p>
      ${warning?`<p role="status">${h(warning)}</p>`:''}
    </div>`
 }
 function showDialog(html){
   const d=node('dialog')
   d.innerHTML=html
   if(!d.open)d.showModal()
   d.scrollTop=0;images()
   const full=d.querySelector('.pd-reference img')
   if(full){
     full.tabIndex=0;full.setAttribute('role','button')
     const toggle=()=>{full.classList.toggle('pd-native-zoom');full.setAttribute('aria-pressed',String(full.classList.contains('pd-native-zoom')))}
     full.onclick=toggle
     full.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();toggle()}}
   }
 }
 const dismiss=()=>action('close',t('关闭','Close'),'pd-inline')
 function gallery(){
    if(!shelf)return
    showDialog(`<div class="pd-collection-gallery"><div class="pd-row"><h2>${builtin()?t('PPT 海报模板','PPT poster templates'):t('个人海报素材库','My poster library')} · ${entries().length}</h2>${dismiss()}</div>${picker()}${cards(true)}<p class="pd-micro">${builtin()?t('四种纸张与方向各有六套。缩略图展示公开示例研究，套用时保留你当前的图表、文字和署名。','Select page size and orientation to view all six layouts per format. Applying a layout preserves your own figures, copy and authors.'):t('缩略图展示原稿示例。套用时只保留版式和空白底图，当前工程的署名与数据保持不变。','Previews show the original slides. Applying a template retains your study and replaces the design.')}</p></div>`)
 }
 function preview(code){
   const item=shelf?.find(code)
   if(!item)return
   const variants=entries().filter(d=>d.code.slice(0,2)===code.slice(0,2))
   showDialog(`<div class="pd-original"><div class="pd-row"><h2>${h(collectionTitle(item))} · ${builtin()?t('海报预览','Poster preview'):t('原稿预览','Original preview')}</h2>${dismiss()}</div>
   <div class="pd-row"><div class="pd-original-vars">${variants.map(a=>action('previewCanvas',collectionSize(a)+' '+(a.width>a.height?t('横','L'):t('竖','P')),a.code===code?'main':'',a.code)).join('')}</div>
    ${action('libraryAll',t('全部模板','Browse all'),'pd-inline')}</div>
   <div class="pd-reference"><img data-private-image="${code}" alt="${h(collectionLabel(item))}"></div>
   <div class="pd-row"><span>${item.width} × ${item.height} mm · ${t('示例内容仅供对照','Sample content for comparison')}</span>${sourceButton(code)} ${action('useCanvas',t('套用到当前工程','Apply to my project'),'main',code)}</div></div>`)
 }
 async function apply(code,initial=false){
   const id=++turn
   const item=shelf?.find(code)
   if(!item)throw Error(t('素材库没有该方向或尺寸，请重新选择。','That orientation or size is unavailable. Choose another.'))
   const state=current()
   const frame=await shelf.frame(code)
   if(id!==turn||!el.isConnected||state!==current())return
   variant=variantOf(item)
   if(!initial)close()
   activate(q=>useFrame(q,frame),initial)
 }
 async function open(file,initial=false){
    const id=++turn
    const chosen=file?await unpackCollection(file):session||await deviceCollection().catch(()=>null)||await onDevice('read').catch(()=>null)||await siteCollection()
    if(id!==turn||!chosen||!el.isConnected)return
    session=shelf=chosen;warning='';forget=false
    variant=active()?variantOf(active()):variants().has('A0-P')?'A0-P':variantOf(chosen.items[0])
    if(!list().length)variant=variantOf(chosen.items[0])
    const route=location.hash.split('/')[1]
    render()
    if(initial&&route==='templates'&&el.isConnected){allLayouts();return}
    if(initial&&chosen.find(route))await apply(route,!!current()?.demo)
    else if(initial&&current()?.demo&&!current()?.material&&activeTab()==='templates'){
      const before=current(),stamp=turn
      const candidate=list()[0].code
      const frame=await shelf.frame(candidate)
      if(stamp===turn&&before===current()&&before.demo&&!before.material&&activeTab()==='templates'&&!node('dialog')?.open&&el.isConnected)activate(q=>useFrame(q,frame),true)
    }
 }
 function match(landscape,format){
    if(!active()||!picked())return null
    const code=baseCode()+'-'+(format||active().code.split('-')[1])+'-'+(landscape?'L':'P')
    return shelf.find(code)
 }
 const switchTo=code=>ctx.work(t('正在套用底版','Applying the layout'),()=>apply(code))
 const events={
   libraryView:gallery,libraryAll:openAll,libraryFilter:b=>filterFormat(b.dataset.v),posterQuick:b=>switchTo(b.dataset.v),previewCanvas:b=>preview(b.dataset.v),
   useCanvas:b=>switchTo(b.dataset.v),
   libraryVariant:b=>{
      variant=b.dataset.v
      if(node('dialog')?.open){gallery();return}
      const next=baseCode()+'-'+variant
      if(picked()&&shelf.find(next)&&next!==previous())return switchTo(next)
      render()
   },
   originalCanvas:b=>ctx.work(t('核对原稿','Checking the original'),async()=>{
      const code=b.dataset.v
      const raw=await shelf.original(code)
      save('Poster-'+code+'-original.pptx',raw,mime)
   }),
   retainLibrary:()=>ctx.work(t('保存在此浏览器','Saving in this browser'),async()=>{
     const lib=shelf
     await onDevice('keep',lib.file)
     if(shelf===lib){shelf.mode='saved';render()}
   }),
   clearLibrary:async()=>{
      if(!forget){forget=true;render();return}
      if(shelf?.mode==='saved')await onDevice('clear')
      ++turn;session=shelf=await siteCollection();forget=false;render()
   },noClear:()=>{forget=false;render()}
 }
 return {panel,images,open,events,match,switchTo,showcase,
    headline:()=>action('libraryAll',t('模板库','Templates')+(shelf?' · '+entries().length:''),'pd-edition-button','','templates'),
    focus:()=>{if(active()&&shelf?.find(active().code))variant=variantOf(active())},
    init:async()=>{try{await open(null,true)}catch(e){warning=t('未能载入海报资源，点击重试或导入自己的 PPTX。','Some poster assets could not load. Retry or import your own PPTX.');if(el.isConnected)render()}}
 }
}
