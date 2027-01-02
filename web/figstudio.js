import {t,h,n,styleSheet,listenWhileMounted,field,area,select,save,useButtons,slug,table,palette} from './labkit.mjs?v=e0e05098b7eaa4'
import {strFromU8,unzipSync} from './vendor/research.mjs'
import {loadPanel} from './figure-files.mjs?v=e0e05098b7eaa4'
import {receive,sendTo,packageFigure} from './handoffs.mjs?v=e0e05098b7eaa4'
import {figurePresets,designs,blank,clone,preset,letterAt,panelRows,definePanel,compose,editPack,readFigure,renderFile} from './figure-layout.mjs?v=e0e05098b7eaa4'
let memory=null,edited=false
const B=(act,label,cls='',v='',ext='')=>`<button type="button" class="${cls}" data-act="${act}" data-v="${h(v)}" ${ext}>${h(label)}</button>`
const pick=(k,label,ext,multi=false)=>`<label class="lx-button fs-in">${h(label)}<input aria-label="${h(label)}" type="file" data-file="${k}" accept="${ext}" ${multi?'multiple':''}></label>`
const checkbox=(k,label,v)=>`<label class="lx-check"><input name="${k}" type="checkbox" ${v?'checked':''}>${label}</label>`
const types='.svg,.png,.jpeg,.jpg'
const names=()=>[['design',t('版式','Layout')],['panel',t('子图','Panel')],['story',t('图注','Legend')],['audit',t('检查','Review')]]
const diagram=rows=>{
 const dv=26/rows.length
 return `<svg viewBox="0 0 44 30" width="43" height="29" role="presentation">${rows.map((count,row)=>Array.from({length:count},(_,i)=>`<rect x="${2+i*40/count}" y="${2+row*dv}" width="${40/count-2}" height="${dv-2}" rx="1" fill="currentColor" opacity="${row===0&&i===0?.9:.5}"/>`).join('')).join('')}</svg>`
}
const restricted=s=>s?.length?String(s).slice(0,1800):''
const safeImport=async hand=>{
  const arr=hand.panels||hand.figures||[]
  if(arr.length>12)throw Error(t('请分组导入，每组最多 12 张。','Import up to 12 panels at a time.'))
  const p=blank();p.title=restricted(hand.title);p.claim=restricted(hand.claim)
  p.note=restricted(hand.note)
  for(const a of arr){
     const x=a.bytes?a:await loadPanel(a.file,a.label,a)
     p.panels.push(definePanel({...x,caption:a.caption||x.caption||x.reading?.caption||'',stats:a.stats||x.stats||''}))
  }
  if(arr.length===1){p.letters='off';if(p.panels[0].vb[2]/p.panels[0].vb[3]<1.4)Object.assign(p,preset('nature1'),{letters:'off'})}
  return p
}
export async function demoFigure(){
 const fetchAsset=async name=>{
    const r=await fetch(new URL('./samples/'+name,import.meta.url));if(!r.ok)throw Error(t('未读取到演示图。','Example figure unavailable.'))
    return new Uint8Array(await r.arrayBuffer())
 }
 const src='GSE52778 · airway / https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE52778'
 const items=[
 ['heat',t('差异表达谱','Expression patterns'),t('按 FDR 选前 20 个基因，逐基因标准化。相邻两行为同一供者。','First 20 genes by FDR, scaled within gene. Adjacent rows are from the same donor.'),'replay/heat.csv'],
 ['effects',t('效应与校正后显著性','Effect sizes and FDR'),t('横轴为 log₂ 倍数变化，纵轴为 −log₁₀ FDR。同类近邻点按位置聚合。','Log₂ fold change against −log₁₀ FDR. Nearby points within each class are binned.'),'genes/differential.csv'],
 ['pca',t('样本主成分','Sample PCA'),t('取方差最大的 500 个基因，连线连接同一供者的样本。','The 500 most variable genes. Lines connect samples from the same donor.'),'replay/pca.csv']]
 const data=unzipSync(await fetchAsset('poster-airway-data.zip'),{filter:q=>items.some(x=>q.name===x[3])})
 const p=blank()
 p.panels=await Promise.all(items.map(async([k,title,caption,key])=>{
    const a=await loadPanel(new File([await fetchAsset('poster-'+k+'.svg')],k+'.svg'),title,{source:src,data:strFromU8(data[key])})
    return {...definePanel({...a,caption,reading:airway(k)}),typeScale:k==='heat'?56:85}
 }))
 p.title=t('气道平滑肌细胞的转录响应','Transcriptional response in airway smooth muscle')
 p.claim=t('地塞米松处理与哪些表达变化相关？','Which expression changes are associated with dexamethasone exposure?')
 p.note=t('4 位供者，每位一对处理和对照样本。edgeR 准似然模型纳入供者，采用 Benjamini–Hochberg 校正。','Four donors, one treated and one control sample per donor. edgeR quasi-likelihood model with donor blocking and Benjamini–Hochberg adjustment.')
 p.demo=true;p.layout='wide'
 return p
}
import {publishGuide,airway,describeBoard,safeReading} from './publishing-reading.mjs?v=e0e05098b7eaa4'
export async function mount(main,ctx){
 styleSheet();styleSheet('figstudio')
 main.innerHTML=`<section class="lx fs" translate="no"><div class="lx-info">${t('加载图版…','Preparing figure…')}</div></section>`
 const root=main.firstChild,$=s=>root.querySelector(s),$$=s=>Array.from(root.querySelectorAll(s))
 let p=memory||blank(),tab='design',idx=0,view=100,plate=null,urls=[],drag=null,adding=null,history=[],future=[],showGuides=false,withData=true
 const hand=receive('figstudio')
 function uri(a){
    if(!a.svg)return a.url
    const u=URL.createObjectURL(new Blob([a.svg],{type:'image/svg+xml;charset=utf-8'}));urls.push(u);return u
 }
 function revoke(){while(urls.length)URL.revokeObjectURL(urls.pop())}
 function clean(){if(!root.isConnected){revoke();window.removeEventListener('hashchange',clean)}}
 window.addEventListener('hashchange',clean)
 try{
    if(hand){
       const q=await safeImport(hand)
       const room=p.panels.length+q.panels.length<=12
       if(memory&&memory.panels.length&&(!memory.demo||edited))adding={q,room}
       else p=q
    }else if(!memory)p=await demoFigure()
    compose(p)
 }catch(e){ctx.warn(e.message);p=memory||blank()}
 if(!root.isConnected)return
 const ordered=()=>p.panels[idx]
 const guard=()=>{if(!p.panels.length||!plate)throw Error(t('请先添加子图。','Add a panel first.'))}
 function switchTo(q,selectIndex=idx,record=true){
    if(!q.panels.length){q=blank();tab='design'}
    if(q.layout==='flex'&&q.panels.length!==p.panels.length){try{panelRows(q)}catch{q.layout='auto'}}
    compose(q)
    if(record){history.push(p);if(history.length>12)history.shift();future=[]}
    edited=true;p=q;idx=Math.max(0,Math.min(selectIndex,p.panels.length-1));render()
 }
 function edit(fn,i=idx){
   const q=clone(p);fn(q,q.panels[idx]);switchTo(q,i)
 }
 function reorder(a,b){
    if(a===b||![a,b].every(i=>Number.isInteger(i)&&p.panels[i]))return
    edit(q=>q.panels.splice(b,0,q.panels.splice(a,1)[0]),b)
 }
 function rows(){
    return p.panels.map((x,i)=>`<button draggable="true" class="fs-thumb" data-id="${i}" data-act="choose" data-v="${i}" aria-pressed="${idx===i}" title="${h(x.label)}">
        <b>${h(letterAt(p,i)||i+1)}</b><img src="${uri(x)}" alt=""><span>${h(x.label)}</span></button>`).join('')
 }
 function design(){
   return `${select('preset',t('期刊尺寸','Publication size'),figurePresets().map(x=>x.slice(0,2)),p.preset)}
   <div class="lx-grid">${field('width',t('宽度','Width')+' · mm',p.width,'type="number" min="60" max="250" step=".5"')}${field('height',t('高度上限','Max height')+' · mm',p.height,'type="number" min="35" max="320" step=".25"')}</div>
   <div class="fs-wrap"><h3>${t('面板布局','Panel grid')}</h3><div class="fs-templates">${designs().map(([k,s,pattern])=>`<button data-act="layout" data-v="${k}" aria-pressed="${p.layout===k}">${diagram(pattern)}<span>${s}</span></button>`).join('')}</div></div>
   ${p.layout==='flex'?field('custom',t('每行图数，用逗号隔开','Panels per row, comma-separated'),p.custom,'maxlength="40"'):''}
   <div class="lx-grid">${select('letters',t('标号','Letters'),[['lower','a b c'],['upper','A B C'],['off',t('不显示','Hide')]],p.letters)}
   ${field('point',t('标号字号','Label')+' · pt',p.point,'type="number" min="5" max="18" step=".5"')}
   ${field('space',t('间隔','Gutter')+' · mm',p.space,'type="number" min="1" max="10" step=".5"')}
   ${select('dpi',t('输出分辨率','Resolution'),[300,450,600].map(v=>[v,v+' ppi']),p.dpi)}</div>
   <div>${checkbox('labels',t('显示图内小标题','Add panel headings'),p.labels)}${checkbox('proportional',t('按原图比例分配列宽','Size columns by aspect ratio'),p.proportional)}</div>
   <small>${t('高度按比例收缩，170 mm 是预留图注的工作值。组图始终显示完整子图。','The working height allows room for a caption. Panels fit proportionally without clipping.')}</small>`
 }
 function one(){
   const a=ordered();if(!a)return ''
   const colours=a.info.colours
   return `<div class="lx-between"><b>${t('面板','Panel')} ${h(letterAt(p,idx)||idx+1)}</b><div class="lx-controls">${B('earlier','←','','',idx?'':'disabled')}${B('later','→','','',idx===p.panels.length-1?'disabled':'')}${B('remove',t('移除','Remove'),'lx-danger')}</div></div>
   ${field('label',t('小标题','Short label'),a.label,'maxlength="145"')}
   <div class="lx-grid">${field('letter',t('自定标号','Custom label'),a.letter,'maxlength="5" placeholder="'+h(letterAt(p,idx))+'"') }${select('align',t('对齐','Alignment'),[['start',t('顶端','Top')],['center',t('居中','Centre')],['end',t('底部','Bottom')]],a.align)}</div>
   ${field('scale',t('相对尺寸','Scale')+' · '+a.scale+'%',a.scale,'type="range" min="45" max="100" step="1"')}
   ${a.text?field('typeScale',t('矢量字号','SVG type size')+' · '+a.typeScale+'%',a.typeScale,'type="range" min="35" max="200" step="1"')+'<div class="lx-controls">'+B('fitType',t('按 6.5 pt 调整','Fit to 6.5 pt'))+B('resetType',t('原字号','Original type'))+'</div><small>'+t('按最大字号等比调整。检查小字号、上标与文字重叠。','Scales relative to the largest size. Check smaller labels, superscripts and overlaps.')+'</small>':''}
   <div class="lx-controls">${pick('replace',t('替换图源','Replace'),types)}${pick('data',t('附上数据','Attach data'),'.csv,.tsv,.txt,.json')}${a.data?B('source',t('数据表','Source data')):''}</div>
   <small class="fs-hash">${h(a.name)} · ${a.vb.slice(2).map(q=>+q.toFixed(1)).join(' × ')} · ${a.ext.toUpperCase()}<br>SHA-256 ${a.hash.slice(0,20)}…</small>
   ${colours.length?`<div class="fs-wrap"><h3>${t('矢量颜色','Vector colours')}</h3>
     <div class="fs-chips">${colours.map(c=>`<label><i style="background:${c}"></i><input type="color" data-col="${c}" title="${c}" aria-label="${c}" value="${a.map[c]||c}"></label>`).join('')}</div>
     <div class="lx-controls">${B('resetMap',t('恢复原图','Original'))}${B('colour',t('调色板','Palette'))}${B('apply',t('套用六色','Apply palette'),'','',''+(a.info.count>6?'disabled':''))}</div>
     <small>${t('仅替换本图相同的 SVG 色值。连续色阶和影像不宜替换，导出前核对图例。','Changes matching SVG colours here. Avoid continuous scales and images. Check the legend.')}</small></div>`:''}
   ${field('source',t('出处与许可','Source and licence'),a.source,'maxlength="1800"')}
   ${area('caption',t('图示、分组与单位','Marks, groups and units'),a.caption,3,'maxlength="4000"')}
   ${area('stats',t('样本、区间与统计方法','Sample, intervals and statistics'),a.stats,2,'maxlength="4000"')}
   <details class="fr-edit" ${a.reading?.edited?'open':''}><summary>${t('补充或修订图表解读','Write or revise the reading')}</summary>
   ${[['read',t('图表解读','How to read it')],['conclusion',t('图表结论','What it supports')],['limit',t('适用边界','Limitations')]].map(([k,v])=>area('reading_'+k,v,a.reading?.[k]||'',3,'maxlength="2400"')).join('')}
   <small>${t('文字随面板与工程保存，作者修订会单独标识。','Notes travel with the panel and project. Author edits are identified.')}</small></details>`
 }
 function story(){
   return `${field('title',t('图题','Figure title'),p.title,'maxlength="800"')}
   ${area('claim',t('研究问题或主要结论','Question or main finding'),p.claim,3,'maxlength="2200"')}
   ${area('note',t('共同方法、误差线与局限','Shared methods, error bars and limits'),p.note,3,'maxlength="4200"')}
   <div class="fs-wrap"><h3>${t('图注预览','Legend preview')}</h3><div class="fs-caption">${h(plate?.caption)}</div>${B('caption',t('下载图注','Download legend'))}</div>
   <small>${t('子图标题和统计说明可在对应面板编辑。','Edit panel-specific details in each panel.')}</small>`
 }
 function audit(){
    return `<div class="fs-wrap"><h3>${t('按实际版面检查','At publication size')}</h3>
    <small>${t('主图按 89 / 128 / 183 mm 设置。5–7 pt 检查包括图内标题，变换与内嵌位图请人工复核。','Main figures use 89 / 128 / 183 mm. The 5–7 pt check includes titles. Verify transformed text and embedded bitmaps manually.')}</small></div>
    ${plate?.issues.map(s=>`<div class="lx-warning">${h(s)}</div>`).join('')||''}
    ${plate?.audit.map((q,i)=>`<div class="fs-qc"><button data-act="choose" data-v="${i}">${h(q.tag)}　${h(q.panel)}</button>
    <small>${q.place_mm.slice(2).map(v=>n(v,1)).join(' × ')} mm · ${q.source_ppi?Math.round(q.source_ppi)+' ppi':q.raster?t('图文混排','Mixed'):t('矢量','Vector')} ${q.type_points?' · '+q.type_points.map(v=>n(v,1)).join('–')+' pt':''}</small>
    ${q.flags.map(f=>`<div>${h(f)}</div>`).join('')||`<small>${t('未触发本页检查项','No automated flags')}</small>`}</div>`).join('')||''}
    <small>${t('此处只做投稿前提示。请核对实验单位、样本量、数据复用、对比度、原始图及期刊最新版要求。','Preflight only. Verify study units, sample sizes, reuse, contrast, original images and current journal rules.')}</small>
    <div class="lx-controls"><a target="_blank" rel="noreferrer" href="https://www.nature.com/nature/for-authors/final-submission">Nature ↗</a><a target="_blank" rel="noreferrer" href="https://research-figure-guide.nature.com/figures/extended-data-formatting-guidelines/">Extended Data ↗</a><a target="_blank" rel="noreferrer" href="https://journals.plos.org/plosone/s/figures">PLOS ↗</a></div>`
 }
 function render(){
   if(!root.isConnected)return
   plate=compose(p);memory=p
   const old=$('.fs-editor')?.scrollTop||0,top=$('.fs-stage')?.scrollTop||0,left=$('.fs-stage')?.scrollLeft||0
   revoke()
   const physical=plate?.physical,issues=plate?plate.issues.length+plate.audit.reduce((s,a)=>s+a.flags.length,0):0
   const dim=physical?[n(physical.width_mm,1)+' × '+n(physical.height_mm,1)+' mm',physical.pixels.join(' × ')+' px',physical.dpi+' ppi'].join('　'):''
   root.innerHTML=`<div class="lx-head"><div><div class="lx-kicker">ResearchLab　/　${t('循证与发表','Research communication')}</div><h1>${t('科研组图','Figure studio')}</h1>
    <small>${t('按投稿尺寸排版，保留可编辑文字、原图和数据。','Arrange panels at publication size with editable type, source images and data.')}</small></div>
    <div class="lx-controls">${B('demo',t('示例','Example'))}${pick('open',t('打开工程','Open project'),'.zip')}${B('clear',t('新图版','New figure'))}${B('save',t('保存工程','Save project'),'lx-primary','',''+(plate?'':'disabled'))}</div></div>
    ${adding?`<div class="lx-info lx-between"><span>${t('收到','Received')} ${adding.q.panels.length} ${t('张图。当前有未关闭的图版。','panels. A figure is already open.')}</span><div class="lx-controls">${B('add',t('追加','Append'),'lx-primary','',adding.room?'':'disabled')}${B('replaceAll',t('切换图版','Use new figure'))}${B('cancel',t('取消','Cancel'))}</div></div>`:''}
    <div class="fs-grid">
    <div class="fs-board">
      <div class="fs-tools lx-between"><div class="lx-controls">${pick('append',t('＋ 添加子图','＋ Add panels'),types,true)}
         ${B('undo',t('撤销','Undo'),'','',history.length?'':'disabled')}${B('redo',t('重做','Redo'),'','',future.length?'':'disabled')}</div>
        <div class="lx-controls">${B('guides',t('参考线','Guides'),'','','aria-pressed="'+showGuides+'"')}${B('zoom','−','','-25',view<=50?'disabled':'')}<span class="fs-mag">${view}%</span>${B('zoom','+','','25',view>=250?'disabled':'')}</div></div>
      <div class="fs-stage" data-zone>
        ${plate?`<div class="fs-page" style="width:${view}%;aspect-ratio:${plate.W}/${plate.H}"><img draggable="false" alt="${h(p.title)}" src="${uri(plate)}">
        ${plate.boxes.map(b=>`<button class="fs-click ${showGuides?'fs-guided':''} ${b.i===idx&&tab==='panel'?'fs-hr':''}" type="button" aria-label="${h(t('编辑子图','Edit panel')+' '+(letterAt(p,b.i)||b.i+1))}" data-act="choose" data-v="${b.i}" style="left:${b.x*100/plate.W}%;top:${b.y*100/plate.H}%;width:${b.w*100/plate.W}%;height:${b.h*100/plate.H}%"></button>`).join('')}</div>`:
          `<div class="fs-blank"><b>${t('把子图拖到这里','Drop panels here')}</b>${pick('append',t('选择图片','Choose figures'),types,true)}<small>SVG / PNG / JPEG · 24 MB × 12</small><a href="#paperagent">${t('从论文复算生成图','Generate from a paper')} →</a></div>`}
      </div>
      <div class="fs-meter">${h(dim)} <span>${p.demo?t('公开示例 · GSE52778','Example · GSE52778'):''}</span></div>
      ${plate?`<div class="fs-strip">${rows()}</div><small>${t('点击子图编辑。拖动缩略图可排序。','Select a panel to edit. Drag thumbnails to reorder.')}</small>`:''}
      ${plate?publishGuide(p.panels,p.panels.map((a,i)=>letterAt(p,i)||i+1),{overview:describeBoard(p,plate)}):''}
      <div class="fs-export"><div class="lx-controls">${['svg','png','tiff','pdf'].map(k=>B('out',k==='pdf'?t('PDF 校样','PDF proof'):k.toUpperCase(),k==='svg'?'lx-primary':'',k,plate?'':'disabled')).join('')}
         ${B('submission',t('期刊适配','Journal prep'),'','',plate?'':'disabled')}${B('poster',t('放入海报','To poster'),'','',plate?'':'disabled')}${B('tab',t('待核对','Review')+' · '+issues,'','audit')}</div>
      <small>${t('SVG 保留矢量元素。PNG、TIFF 和 PDF 校样使用当前分辨率。放大位图不会增加图像细节。','SVG retains vector elements. PNG, TIFF and the raster PDF proof use the selected resolution. Upsampling cannot restore image detail.')}</small>
      ${checkbox('withData',t('工程包含附带数据。原始图片会随工程保存，分享前请去除身份信息。','Include attached data. Projects retain original files. Remove identifiers before sharing.'),withData)}</div>
    </div>
    <aside class="fs-side"><nav class="fs-tabs">${names().map(([k,s])=>B('tab',s,'',k,'aria-current="'+(tab===k?'step':'false')+'" '+(!plate&&k!=='design'?'disabled':''))).join('')}</nav>
    <div class="fs-editor">${{design,panel:one,story,audit}[tab]()}</div></aside>
    </div>`
   $('.fs-editor').scrollTop=old;$('.fs-stage').scrollTop=top;$('.fs-stage').scrollLeft=left
   const zone=$('[data-zone]')
   zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')}
   zone.ondragleave=()=>zone.classList.remove('over')
   zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');if(e.dataTransfer.files.length)upload('append',Array.from(e.dataTransfer.files))}
   for(const thumb of $$('.fs-thumb')){
      thumb.ondragstart=e=>{drag=+thumb.dataset.id;e.dataTransfer.setData('text/plain',String(drag));e.dataTransfer.effectAllowed='move'}
      thumb.ondragend=()=>drag=null
      thumb.ondragover=e=>{if(drag!=null)e.preventDefault()}
      thumb.ondrop=e=>{e.preventDefault();if(drag!=null)reorder(drag,+thumb.dataset.id);drag=null}
   }
 }
 function upload(k,files){
    if(!files.length)return
    return ctx.work(t('读取图版文件','Reading figure assets'),async()=>{
       const f=files[0]
       if(k==='open'){
          if(f.size>180*1024*1024)throw Error(t('工程过大。','Project too large.'))
          const next=await readFigure(new Uint8Array(await f.arrayBuffer()));adding=null;tab='design';switchTo(next,0);return
       }
       if(k==='data'){
          if(f.size>14*1024*1024)throw Error(t('单份数据上限 14 MB。','Limit each dataset to 14 MB.'))
          const s=await f.text();if(!s.trim()||s.includes('\0'))throw Error(t('需要文本表格或 JSON。','Use a text table or JSON.'))
          edit((q,a)=>{q.demo=false;a.data=s;a.reading=null;a.stats=''});return
       }
       const replace=k==='replace',q=p.demo&&!edited&&!replace?blank():clone(p)
       if(files.length+(replace?0:q.panels.length)>12)throw Error(t('最多 12 张子图。','At most 12 panels.'))
       const curr=replace?idx:q.panels.length
       for(const file of files)q.panels[replace?idx:q.panels.length]=definePanel(await loadPanel(file))
       if(q.panels.length===1)q.letters='off'
       else if(q.letters==='off'&&p.panels.length===1)q.letters='lower'
       if(q.demo){q.note=q.title=q.claim=''}
       q.demo=false;tab='panel';switchTo(q,curr)
    })
 }
 function choose(k){tab=k;if($('.fs-editor'))$('.fs-editor').scrollTop=0;render()}
 root.onchange=e=>{
    const el=e.target,k=el.name,val=el.type==='checkbox'?el.checked:['point','width','height','dpi','space','scale','typeScale'].includes(k)?Number(el.value):el.value
    try{
       if(el.dataset.file){upload(el.dataset.file,Array.from(el.files));el.value='';return}
       if(el.dataset.col){edit((q,a)=>a.map[el.dataset.col]=el.value);return}
       if(['reading_read','reading_conclusion','reading_limit'].includes(k)){edit((q,a)=>{a.reading=safeReading({...a.reading,[k.slice(8)]:val,edited:true});q.demo=false});return}
       if(k==='withData'){withData=val;return}
       if(k==='preset'){edit(q=>Object.assign(q,preset(val)));return}
       if(['letter','label','scale','typeScale','align','caption','source','stats'].includes(k)){edit((q,a)=>{a[k]=val});return}
       if(Object.hasOwn(p,k)&&k!=='panels')edit(q=>{q[k]=val;if(['width','height'].includes(k))q.preset='free'})
    }catch(ex){ctx.warn(ex.message);render()}
 }
 useButtons(root,ctx,{
   clear:()=>{adding=null;switchTo(blank(),0)},tab:b=>choose(b.dataset.v),choose:b=>{idx=+b.dataset.v;choose('panel')},
   demo:()=>ctx.work(t('载入示例','Opening example'),async()=>{const q=await demoFigure();adding=null;tab='design';switchTo(q,0)}),
   undo:()=>{if(history.length){future.push(p);switchTo(history.pop(),idx,false)}},
   redo:()=>{if(future.length){history.push(p);switchTo(future.pop(),idx,false)}},
   add:()=>{const next=adding.q;const old=p.panels.length;edit(q=>{q.panels.push(...next.panels);q.demo=false;if(q.letters==='off'&&old===1)q.letters='lower'},old);adding=null;render()},
   replaceAll:()=>{const q=adding.q;adding=null;switchTo(q,0)},cancel:()=>{adding=null;render()},
   layout:b=>edit(q=>{if(b.dataset.v==='flex')q.custom=panelRows(p).join(',');q.layout=b.dataset.v}),
   zoom:b=>{view=Math.min(250,Math.max(50,view+(+b.dataset.v)));render()},guides:()=>{showGuides=!showGuides;render()},
   earlier:()=>reorder(idx,idx-1),later:()=>reorder(idx,idx+1),remove:()=>edit(q=>{q.panels.splice(idx,1);q.demo=false}),
   fitType:()=>{const x=plate.audit[idx].type_points;if(!x)throw Error(t('未识别到字号。','No measurable type.'))
     edit((q,a)=>a.typeScale=Math.min(200,Math.max(35,Math.round(a.typeScale*6.5/x[1]))))},resetType:()=>edit((q,a)=>a.typeScale=100),
   resetMap:()=>edit((q,a)=>a.map={}),colour:()=>globalThis.FigTheme?.open(),
   apply:()=>edit((q,a)=>a.map=Object.fromEntries(a.info.colours.map((c,i)=>[c,palette()[i%6]]))),
   source:()=>{const s=ordered().data;save('panel-'+(idx+1)+(/^[\s\ufeff]*[\[{]/.test(s)?'.json':'.csv'),s,'text/plain;charset=utf-8')},
   caption:()=>{guard();save('figure-legend.txt',plate.caption,'text/plain;charset=utf-8')},
   save:()=>ctx.work(t('保存工程和校验信息','Packing project and checksums'),async()=>{guard();save('ResearchLab-Figure.zip',await editPack(p,plate,withData),'application/zip')}),
   out:b=>ctx.work(t('导出图版','Rendering layout'),async()=>{guard();const fmt=b.dataset.v;save('ResearchLab-Figure.'+fmt,await renderFile(plate,fmt))}),
   submission:()=>{guard();sendTo('submission',{figures:[packageFigure(plate.svg,p.title||'Figure',p.note)]})},
   poster:()=>{guard();if(plate.svg.length>24*1024*1024)throw Error(t('图版过大，请缩小原图。','Please reduce source image size.'))
     sendTo('poster',{...packageFigure(plate.svg,p.title||'Figure',[...new Set(p.panels.map(a=>a.source).filter(Boolean))].join('\n'),'',plate.caption,p.panels.length===1?p.panels[0].reading:describeBoard(p,plate)),caption:plate.caption,project:{title:p.title||'Figure',question:p.claim,methods:p.note,sources:[...new Set(p.panels.map(a=>a.source).filter(Boolean))].join('\n')}})}
 })
 render();listenWhileMounted(root,render)
}
