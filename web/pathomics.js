import {h,t,n,field,select,table,zip,csv,save,slug,styleSheet,useButtons,listenWhileMounted} from './labkit.mjs?v=76132d6224b2e7'
import {control as b,flag,stats,hint,sources,artSection,artPackage,artButtons,optionsChanged} from './analysis-plate.mjs?v=76132d6224b2e7'
import {tissueFigure,pathSources} from './tissue-figure.mjs?v=76132d6224b2e7'
import {pct,dec,figureGuide,readNote} from './figure-reading.mjs?v=76132d6224b2e7'
import {decode,records} from './biomed-art.mjs?v=76132d6224b2e7'

const src=name=>new URL('./samples/path/'+name,import.meta.url).href
const dataFiles=(tag)=>tag==='ihc'?{image:'ihc.png'}:{image:'bladder_he'+tag+'.png',reference:'bladder_inst'+tag+'.tif',exclude:'bladder_vague'+tag+'.png'}
const readSample=async tag=>{
 const files={}
 await Promise.all(Object.entries(dataFiles(tag)).map(async ([k,v])=>{
   const a=await fetch(src(v))
   if(!a.ok)throw Error(t('示例加载失败，请检查网络。','Failed to load an example file.'))
   files[k]=new File([await a.blob()],v)
 }))
 return files
}
const defaults=ihc=>({stain:ihc?'ihc':'he',method:'auto',mode:'otsu',threshold:'',percentile:'',minArea:ihc?35:100,maxArea:4000,white:235,gap:6,sigma:1.5,prominence:ihc?0:2,step:1,grid:5,mpp:'',dab1:.06,dab2:.1,dab3:.14,radius:4,edits:[]})
const readFile=(name,label,accept,multiple=false)=>`<label class="lx-field"><span>${label}</span><input type="file" name="file_${name}" accept="${accept}" ${multiple?'multiple':''}></label>`
const imgExt='.png,.tif,.tiff,.jpg,.jpeg'
const param=(key,label,v,min,max,step='1')=>field('d_'+key,label,v,`type="number" min="${min}" max="${max}" step="${step}"`)
const modes=()=>[['look',t('查看','Inspect')],['roi',t('纳入区','Include ROI')],['omit',t('排除区','Exclude')],['cut',t('擦除','Erase')],['add',t('补画','Paint')]]
const annotations=(paths,draft,shape)=>{
 const o={roi:'#ffda74',omit:'#ff7173',add:'#6cc5ff',cut:'#d94777'}
 const p=([x,y])=>x+','+y
 const paint=({points,tool,radius},open=false)=>{
    if(!points.length)return ''
    const w=['add','cut'].includes(tool)?2*radius:Math.max(1,shape[1]/320)
    return (points.length===1?`<circle cx="${points[0][0]}" cy="${points[0][1]}" r="${Math.max(w/2,3)}" fill="${o[tool]}"/>`:`<${open||radius?'polyline':'polygon'} points="${points.map(p).join(' ')}" stroke-width="${w}" stroke="${o[tool]}" opacity="${radius?.72:1}" stroke-linecap="round" stroke-linejoin="round" fill="${radius||open?'none':o[tool]}" fill-opacity=".13"/>`)
 }
 return paths.map(a=>paint(a)).join('')+(draft?paint(draft,true):'')
}
const configuration=(p,hasExt)=>{
 const ihc=p.stain==='ihc',off=p.method==='external'
 const nums=defs=>defs.map(([k,a,b,lo,hi,step])=>param(k,t(a,b),p[k],lo,hi,step)).join('')
 return `<div class="lx-grid" style="--n:2">
 ${select('d_method',t('核分割','Nuclei'),[['auto',t('分水岭','Watershed')],...(hasExt?[['external',t('外部实例','External mask')]]:[])],p.method)}
 ${param('mpp',t('像素尺寸 µm/px（选填）','Pixel size µm/px (optional)'),p.mpp,.002,200,'any')}
 ${off?'':select('d_mode',t('H 通道阈值','H threshold'),[['otsu','Otsu'],['percentile',t('组织百分位','Percentile')],['threshold',t('固定值','Fixed')]],p.mode)}
 ${off?'':p.mode==='threshold'?param('threshold',t('固定 H 阈值','H cutoff'),p.threshold,0,4,'any'):p.mode==='percentile'?param('percentile',t('组织百分位','Tissue percentile'),p.percentile,1,99.99,'any'):param('sigma',t('平滑 σ (px)','Smoothing σ (px)'),p.sigma,.2,8,'any')}
 </div>
 <details class="pth-details"><summary>${t('分割、背景和纹理参数','Morphology, background and texture')}</summary><div class="lx-grid" style="--n:2">
 ${off?'':nums([['minArea','最小核面积 px²','Min area px²',2,100000],['maxArea','最大核面积 px²','Max area px²',3,2200000],['gap','峰间距 px','Peak distance px',1,60],['prominence','峰突出度 px','Prominence px',0,20,'any'],...(p.mode==='otsu'?[]:[['sigma','平滑 σ (px)','Smoothing σ (px)',.2,8,'any']])])}
 ${nums([['white','组织 min(RGB) <','Tissue min(RGB) <',100,256],['step','共生步长 px','GLCM step px',1,16],['grid','网格边数','Tiles per side',2,15]])}</div>
 <p>${t('先应用区域和背景规则，再分色与核分割。笔画在分水岭和面积过滤之前修改前景。外部多标签掩膜保留原分区，二值掩膜按八连通分开。','Regions and background rules precede stain separation. Brush edits apply before splitting and area filters. External integer labels preserve instances. Binary masks use eight-connected components.')}</p></details>
 ${ihc?`<details class="pth-details" open><summary>${t('核周染色分级','DAB intensity grading')}</summary><div class="lx-grid" style="--n:2">${nums([['radius','外扩半径 px','Expansion px',0,30],...['1','2','3'].map(i=>['dab'+i,i+'+ ≥',i+'+ ≥',.00001,3,'any'])])}</div><p>${t('示例阈值仅演示分级。请根据阳性、阴性对照校准。半径为 0 时仅使用核内强度。','Calibrate cutoffs with positive and negative controls. Example values are illustrative. Use zero expansion for nuclear intensity only.')}</p></details>`:''}`
}
const summaryRow=(r,id,subject='')=>({field:id,subject,stain:r.stain,method:r.source,source_sha256:r.hashes.image,eligible_px:r.qc.roi,tissue_px:r.qc.tissue,objects:r.summary.n,edge:r.qc.boundary,focus:r.qc.focus,clip:r.qc.clip,nuclear_fraction:r.summary.coverage,per_10000px2:r.summary.n/r.qc.tissue*10000,mpp:r.mpp,per_mm2:r.mpp?r.summary.density:null,median_area:r.summary.area.median,area_unit:r.mpp?'um2':'px2',median_eccentricity:r.summary.ecc.median,median_nn:r.summary.nn.median,length_unit:r.mpp?'um':'px',entropy_bits:r.texture.entropy_bits,contrast:r.texture.contrast,positive_area:r.summary.pos_tissue,positive_objects:r.summary.positive,H_score:r.summary.hscore,Dice:r.scores?.dice,PQ:r.scores?.pq})
const subjectRows=rows=>{
 const by=new Map()
 for(let r of rows){
    const id=(r.subject||'')+'|'+r.stain
    if(!r.subject)continue
    if(!by.has(id))by.set(id,[])
    by.get(id).push(r)
 }
 return [...by.values()].map(list=>{
    const sum=k=>list.reduce((a,b)=>a+b[k],0)
    const area=list.every(a=>a.mpp)?list.reduce((s,r)=>s+r.tissue_px*r.mpp**2/1e6,0):null
    const common=list.every(r=>r.mpp===list[0].mpp)
    return {subject:list[0].subject,stain:list[0].stain,fields:list.length,objects:sum('objects'),tissue_mm2:area,density_per_mm2:area?sum('objects')/area:null,per_10000px2:common?10000*sum('objects')/sum('tissue_px'):null,nuclear_fraction:common?list.reduce((s,r)=>s+r.tissue_px*r.nuclear_fraction,0)/sum('tissue_px'):null,H_score:list[0].stain==='ihc'&&sum('objects')?list.reduce((s,r)=>s+r.objects*r.H_score,0)/sum('objects'):null}
 })
}
export async function mount(main,ctx,mode='he'){
 styleSheet();styleSheet('clinical-art');styleSheet('pathomics')
 main.innerHTML='<div class="lx path-lab" translate="no"></div>'
 const root=main.firstChild,$=s=>root.querySelector(s),ihc=mode==='ihc',v={layout:'journal',language:'auto'},tag0=ihc?'ihc':'03'
 let selectFile={},selected=[],cur=null,p=defaults(ihc),draft=null,tool='look',r=null,fig=null,rows=[],brush=5,show='rgb',zoom=100,alpha=.85,pred=true,ref=true,include=false,label='',subject='',lock=false,history=[],announce=''
 const name=()=>'ResearchLab-'+(ihc?'IHC':'Pathomics')+'-'+slug(label)
 const missing=()=>{throw Error(t('请先导入一个视野。','Please load a field first.'))}
 const bare=()=>({image:cur?.image,shape:cur?.shape})
 const images=(o)=>{const d=new FormData();for(let [k,f] of Object.entries(o))if(f)d.append(k,f,f.name);return d}
 const open=async(files,tag)=>{
    if(!files.image)missing()
    if(Object.values(files).some(x=>x?.size>36*1024*1024))throw Error(t('每个文件限 36 MB。','Limit each file to 36 MB.'))
    const a=await ctx.api('pathomics/open',images(files))
    return {...a,sample:tag,files}
 }
 const close=async c=>{if(c?.token)try{await ctx.api('pathomics/close',{token:c.token})}catch{}}
 const task=async(text,fn)=>{
    if(lock)return
    lock=true
    try{await ctx.work(text,async()=>{await fn()})}finally{lock=false}
 }
 function options(x){
    const d=JSON.parse(JSON.stringify(x))
    if(d.method==='external')d.edits=d.edits.filter(o=>o.tool==='roi'||o.tool==='omit')
    if(d.mode!=='threshold')d.threshold=''
    if(d.mode!=='percentile')d.percentile=''
    if(d.mode!=='otsu'&&d[d.mode]==='')throw Error(t('请输入所选通道的阈值。','Specify the selected threshold.'))
    return d
 }
 const analyze=async(c,params)=>{
    const q=await ctx.api('pathomics/run',{token:c.token,params:options(params)})
    return {...q,image:c.image,sample:c.sample}
 }
 const fit=async()=>{
    if(!cur)missing()
    if(draft)throw Error(t('请先闭合或撤销当前多边形。','Finish or undo the current polygon first.'))
    const q=await analyze(cur,p)
    r=q
    if(!q.layers[show]&&show!=='rgb')show='rgb'
    history.push({run:history.length+1,threshold:r.threshold,objects:r.summary.n,fraction:r.summary.coverage,positive:r.summary.positive,Dice:r.scores?.dice,PQ:r.scores?.pq,params:JSON.parse(JSON.stringify(r.params))})
    if(history.length>40)history.shift()
    tool='look';pred=true;ref=true;show='rgb';render()
    $('.ap-plate')?.scrollIntoView?.({behavior:'smooth',block:'start'})
 }
 const start=(ex=null)=>task(t('分离组织与染色通道','Separating tissue and stains'),async()=>{
    const files=ex?await readSample(ex):{...selectFile}
    let next=await open(files,ex||'')
    await close(cur)
    cur=next;r=null;fig=null;label=ex?(ihc?'CMMI':'NuInsSeg-'+ex):'ROI-'+String(rows.length+1).padStart(2,'0');subject=''
    p=defaults(ihc);if(files.instances)p.method='external'
    draft=null;tool='look';show='rgb';zoom=100;history=[];announce=''
    render()
    if(ex)await fit()
 })
 function markDirty(){
    if(r){r=null;fig=null;show='rgb';announce=t('标注或参数已更改，请重新计算。','Annotations or settings changed. Recompute to update the figure.')}
 }
 const snapshot=()=>r||missing()
 const timeLabel=()=>t('当前视野','Current field')+'  '+(cur?.sample||'')
 const heading=()=>`<div class="lx-head"><div><a href="#">${t('全部工具','All tools')}</a><h1>${ihc?t('免疫组化与染色分级','Immunohistochemistry'):t('病理组学','Computational pathology')}</h1>
 <p>${ihc?t('分离苏木精与 DAB，复核核周候选区域，分开报告组织阳性面积与对象分级。','Separate hematoxylin and DAB, review expanded nuclear regions and report pixel and object grades separately.'):t('从组织质控、核轮廓复核到形态、纹理与空间分布，在当前页面完成。','Review tissue quality, nuclear contours, morphology, texture and spatial variation in this tab.')}</p></div>
 <div class="lx-controls"><a class="lx-button" href="#pathomics" aria-current="${!ihc}">H&E</a><a class="lx-button" href="#ihc" aria-current="${ihc}">H–DAB</a></div></div>`

 function importer(){
    const exs=ihc?['ihc']:['03','01','06']
    return `<details class="lx-panel pth-import" ${cur?'':'open'}><summary>01　${t('导入视野与参考标注','Load a field and reference labels')}</summary>
    <div class="pth-open"><div>
    <div class="lx-grid" style="--n:2">${readFile('image',t('明场原图','Brightfield RGB'),imgExt)}
    ${readFile('reference',t('参考标签（可选）','Reference (optional)'),'.tif,.tiff,.png')}
    ${readFile('instances',t('外部分割（可选）','External labels (optional)'),'.tif,.tiff,.png')}
    ${readFile('exclude',t('排除区（可选）','Ignore mask (optional)'),'.tif,.tiff,.png')}</div>
    <p>${t('仅处理去标识化的局部视野。原图为单帧 RGB，最多 220 万像素。标签使用同尺寸单通道整数 PNG 或 TIFF，0 为背景。排除掩膜中非零像素不计入分析。','Use de-identified RGB fields up to 2.2 MP. Supply aligned single-channel integer PNG or TIFF labels with zero background. Nonzero pixels in the ignore mask are excluded.')}</p>
    <div class="lx-controls">${b('load',t('载入视野','Load image'),true)}${cur?b('clear',t('释放当前视野','Release field')):''}<span class="pth-small" data-files>${h(Object.values(selectFile).map(z=>z.name).join(' · '))}</span></div>
    </div><div class="pth-public">
    <strong>${t('公开示例','Public fields')}</strong>
    <div class="pth-tiles">${exs.map(i=>`<button data-act="example" data-key="${i}" class="pth-sample"><img alt="" src="${src(dataFiles(i).image)}"><span>${ihc?'FHL2 · DAB':'H&E · '+i}</span></button>`).join('')}</div>
    <p>${ihc?t('CMMI 结肠腺体，scikit-image 提供。无逐核参考标签。','CMMI colonic glands from scikit-image. No instance reference.'):t('NuInsSeg 人膀胱视野，含修订实例标签和模糊区掩膜。','NuInsSeg human bladder fields with revised instances and vague-area masks.')}</p>
    <div class="lx-controls">${b('quick',ihc?t('运行染色示例','Run IHC example'):t('运行病理示例','Run pathology example'),true)}
    <a href="${src('credits.json')}" target="_blank" rel="noopener">${t('来源与许可','Provenance')}</a></div></div></div></details>`
 }
 function workspace(){
    const [height,width]=cur.shape,s=r?.layers,external=p.method==='external'
    const scale=`<div class="pth-viewport"><div class="pth-frame" style="width:${zoom}%;aspect-ratio:${width}/${height}"><img draggable="false" src="${show==='rgb'||!s?cur.image:s[show]}">
    ${s&&pred?`<img draggable="false" style="opacity:${alpha}" src="${s.overlay}" data-mask>`:''}${s?.reference&&ref?`<img draggable="false" src="${s.reference}">`:''}
    <svg data-draw viewBox="0 0 ${width} ${height}" class="pth-draw ${tool==='look'?'':'pth-edit'}" aria-label="${t('画笔与多边形','Brush and polygon editor')}">${annotations(p.edits,draft,cur.shape)}</svg></div></div>`
    const opts=[['rgb',t('原图','Source')],...(!s?[]:[['h','H'],['tissue',t('组织掩膜','Tissue mask')],...(ihc?[['dab','DAB'],['positive',t('DAB 阳性','DAB positive')]]:[])])]
    return `<section class="lx-panel"><div class="lx-between"><h2>02　${t('视野与区域复核','Field and ROI review')}</h2><span>${h(cur.files.image.name)}　·　${width} × ${height} px</span></div>
    <div class="pth-work"><div><div class="lx-controls pth-editbar">
    ${modes().filter(a=>!external||!['add','cut'].includes(a[0])).map(([k,l])=>b('tool',l,tool===k,`data-key="${k}" aria-pressed="${tool===k}"`)).join('')}
    ${b('finish',t('闭合','Close ROI'))}${b('undo',t('撤销','Undo'))}${b('reset',t('清空标注','Clear marks'))}</div>
    <div class="pth-barrow">${select('show',t('图层','Layer'),opts,show)}${select('zoom',t('缩放','Zoom'),[100,150,200,300,400].map(x=>[x,x+'%']),zoom)}
    ${['add','cut'].includes(tool)?param('brush',t('半径 px','Radius px'),brush,1,80):''}
    ${s?flag('pred',t('候选','Predictions'),pred)+(s.reference?flag('ref',t('参考','Reference'),ref):'')+field('opacity',t('不透明度','Opacity'),alpha,'type="range" min="0" max="1" step=".05"'):''}</div>
    ${scale}<div class="lx-between pth-small"><span data-count>${t('标注','Marks')} ${p.edits.length}</span><span data-coord></span></div>
    <p>${t('点选多边形顶点，再点“闭合”。纳入区取并集，排除区优先。用画笔拆分粘连核或补充缺口，重新计算后再检查。','Click polygon vertices and choose Close ROI. Includes are combined and exclusion takes precedence. Erase bridges or add missing regions, then recompute.')}</p>
    ${r?editorGuide():''}
    </div><div><div class="lx-grid" style="--n:2">${field('label',t('视野代号','Field ID'),label,'maxlength="42"')}${field('subject',t('供者代号（可选）','Donor ID (optional)'),subject,'maxlength="42"')}</div>
    ${configuration(p,cur.hashes.instances)}
    <div class="lx-controls">${b('run',r?t('重新分析','Recompute'):t('运行分析','Analyze field'),true)}${b('config',t('保存标注','Save annotations'))}${b('importconfig',t('恢复标注','Restore annotations'))}
    <input type="file" hidden name="configinput" accept=".json"></div>
    ${!r&&announce?hint(announce,true):''}
    ${r?qcBlock():''}</div></div></section>`
 }
 function editorGuide(){
    const q=r.qc
    return figureGuide(readNote(t('交互复核图','Interactive review'),t('同一坐标系中查看原图、掩膜与参考图层。','The source, mask and reference use the same coordinates.'),t(`候选核 ${r.summary.n} 个，${q.boundary} 个触及边界。关闭候选图层可核对原图。`,`${r.summary.n} candidate nuclei, ${q.boundary} touching a boundary. Hide the candidates to inspect the source.`),r.scores?t(`有 ${r.scores.tp} 个候选核与参考一对一匹配。`,`${r.scores.tp} predictions matched the reference.`):t('当前仅能判断视野内的候选分布。','This view supports inspection of candidate locations only.'),t('亮度通道只用于复核，输入分辨率和阈值决定输出。','The preview channel is for review. Resolution and cutoffs determine results.')),{closed:true})
 }
 function qcBlock(){
    const q=r.qc,a=r.summary,e=r.scores
    return `<div class="pth-side"><h3>${t('质控记录','Quality checks')}</h3>${table([t('指标','Check'),t('数值','Result')],[
      [t('组织占比','Tissue fraction'),pct(q.fraction)],[t('排除像素','Ignored pixels'),q.ignored],[t('亮度截断像素','Clipped tissue'),pct(q.clip)],[t('拉普拉斯方差','Laplacian variance'),dec(q.focus,2)],
      [t('边界候选核','Boundary candidates'),q.boundary+' / '+a.n],[t('H 阈值','H threshold'),dec(r.threshold,4)],...(e?[[t('参考对象','Reference count'),e.reference],['TP / FP / FN',[e.tp,e.fp,e.fn].join(' / ')]]:[])])}
      ${r.identical?hint(t('预测与参考完全一致，请检查是否导入了相同掩膜。不能据此宣称已完成独立验证。','Reference and prediction coincide. Check for reused inputs. This is not evidence of independent validation.'),true):''}
      ${!a.n?hint(t('未检出对象，检查取样、染色、面积及阈值。','No candidates. Review ROI, stain, area and threshold.'),true):''}
      ${e&&e.fp+e.fn?hint(t('存在未匹配实例。检查组织边缘、核重叠、亮度和参考歧义。','Unmatched instances remain. Check tissue boundaries, merged nuclei, stain and reference uncertainty.'),true):''}
      <p>${t('清晰度和截断比例用于同批次排查。未使用统一阈值判定玻片质量。','Compare focus and clipping within a batch. No universal quality cutoff is assumed.')}</p></div>`
 }
 function results(){
    const q=r.qc,a=r.summary,e=r.scores
    fig=tissueFigure(r,v)
    return `<section class="lx-panel"><div class="lx-between"><h2>03　${t('视野定量','Field measurements')}</h2><strong>${h(label)}</strong></div>
    ${stats([[t('组织像素','Tissue pixels'),q.tissue],[t('候选核','Candidates'),a.n],[t('核面积占比','Nuclear area'),pct(a.coverage)],ihc?[t('探索性 H 分数','Exploratory H-score'),dec(a.hscore,1)]:e?['PQ',dec(e.pq)]:[t('灰度纹理熵','Entropy, bits'),dec(r.texture.entropy_bits)]])}
    <div class="lx-controls">${b('pack',t('图版与复算包','Figure and replay ZIP')+' ↓',true)}${b('geo','GeoJSON ↓')+b('labels',t('实例标签 16 位','16-bit labels')+' ↓')+b('objects',t('逐核特征','Objects CSV')+' ↓')+b('keep',t('加入视野表','Add to field table'))}</div>
    ${flag('include',t('随包附原始输入。图版和图层本身也含组织图像，导出前请检查去标识化。','Include source files. Figures and layers also contain images. Check de-identification before export.'),include)}
    <details class="pth-details"><summary>${t('逐核形态与最近邻距离','Nuclear shapes and nearest neighbours')} · ${t('前 50 条','First 50')}</summary>
    ${table(['ID','X','Y',r.mpp?'µm²':'px²',t('偏心率','Eccentricity'),t('实心度','Solidity'),t('圆度','Circularity'),'H',...(ihc?['DAB',t('级别','Grade')]:[]),r.mpp?'NN µm':'NN px',t('边缘','Edge')],r.objects.slice(0,50).map(z=>[z.id,z.x,z.y,z.area_um2??z.area_px,z.eccentricity,z.solidity,z.circularity,z.h,...(ihc?[z.dab,z.grade]:[]),z.nn_um??z.nn_px,z.edge?'✓':'']))}</details>
    <details class="pth-details"><summary>${t('参数与修订历史','Settings and revision history')}</summary>
    ${table(['Run','H','n',t('核面积占比','Coverage'),'Dice','PQ'],history.map(z=>[z.run,dec(z.threshold,4),z.objects,pct(z.fraction),dec(z.Dice),dec(z.PQ)]))}
    <p>${t('相同视野的重复分析仅用于检查敏感性，不能作为独立样本。','Repeated runs of the same field are for sensitivity checks, not independent observations.')}</p></details>
    </section>${artSection(fig,v,ihc?'':select('view_shape',t('形态图','Morphometry'),[['area',t('核面积','Nuclear size')],['nn',t('最近邻距离','Nearest neighbour')]],v.shape||'area')+select('view_map',t('区域图','Region map'),[['density',t('候选核密度','Density')],['coverage',t('核面积比例','Area fraction')],['focus',t('局部清晰度','Focus')]],v.map||'density'))}`
 }

 function batchBox(){
    const donors=subjectRows(rows)
    return `<section class="lx-panel"><div class="lx-between"><h2>04　${t('多视野汇总','Field and donor summaries')}</h2><small>${rows.length} ${t('个视野','fields')}　·　${donors.length} ${t('位已标记供者','assigned donors')}</small></div>
    <p>${t('批量分析沿用分割和标定参数，不重复套用当前视野的区域、笔画、排除掩膜或外部分割。仅合并同一供者的非重叠视野。','Batch processing reuses segmentation settings and scale, excluding field-specific regions, brush strokes and label files. Combine only non-overlapping fields from the same donor.')}</p>
    <div class="lx-controls">${readFile('batch',t('一次 1–16 张','1–16 fields per batch'),imgExt,true)}${b('batch',t('批量运行','Analyze batch'))}${!ihc?b('batchdemo',t('比较三个示例','Compare 3 examples')):''}</div>
    <div data-batchlist>${h(selected.map(z=>z.name).join(' · '))}</div>
    ${rows.length?`<div class="lx-scroll"><table><thead><tr>${[t('视野','Field'),t('供者代号','Donor ID'),'n',t('核面积比例','Coverage'),t('清晰度','Focus'),ihc?'H-score':'PQ',''].map(s=>'<th>'+s+'</th>').join('')}</tr></thead><tbody>
    ${rows.map((row,i)=>`<tr><td>${h(row.field)}</td><td><input aria-label="${t('供者代号','Donor ID')} ${i+1}" name="donor_${i}" maxlength="42" value="${h(row.subject)}"></td><td>${row.objects}</td><td>${pct(row.nuclear_fraction)}</td><td>${dec(row.focus,1)}</td><td>${dec(ihc?row.H_score:row.PQ)}</td><td>${b('remove',t('移出','Remove'),false,`data-i="${i}"`)}</td></tr>`).join('')}</tbody></table></div>
    <div class="lx-controls">${b('rows',t('视野表','Field CSV')+' ↓',true)}${donors.length?b('donors',t('供者表','Donor CSV')+' ↓')+b('statistics',t('供者表进入统计分析','Analyze donors')+' →'):''}</div>${hint(t('供者表仅计入填写代号的视野。无标定时无法跨倍率比较密度，不同取样方案和分割标准不应合并。','Donor summaries include assigned IDs only. Compare density across magnifications only with calibration and consistent sampling and segmentation.'))}`:''}</section>`
 }
 function render(){
   root.innerHTML=heading()+importer()+(cur?workspace():'')+(r?results():'')+batchBox()+hint(t('仅限研究和方法复核。支持明场视野，不在网页内解码全切片。建议由阅片者复核候选核、对照与组织取样区。','For research and method review. Use brightfield fields. Whole slides are not decoded here. An expert reader should review sampled tissue, controls and candidate nuclei.'))+sources(pathSources)
   wire()
 }
 function wire(){
    const el=$('[data-draw]')
    if(!el)return
    const pos=e=>{
        const rect=el.getBoundingClientRect()
        const [height,width]=cur.shape
        return [Math.max(0,Math.min(width-1,Math.round((e.clientX-rect.left)*width/rect.width))),Math.max(0,Math.min(height-1,Math.round((e.clientY-rect.top)*height/rect.height)))]
    }
    const paint=()=>{el.innerHTML=annotations(p.edits,draft,cur.shape)}
    let moving=false
    el.onpointerdown=e=>{
        if(lock||tool==='look'||e.button>0)return
        e.preventDefault()
        if(!draft)draft={tool,points:[]}
        if(tool==='add'||tool==='cut'){
           moving=true;draft.radius=brush;el.setPointerCapture?.(e.pointerId)
        }
        if(draft.points.length<4000)draft.points.push(pos(e))
        if(r){
           markDirty()
           $('.ap-plate')?.remove()
           let view=$('.pth-side')
           if(view)view.innerHTML=hint(announce,true)
           const old=$('[data-act=pack]')?.closest('section')
           old?.remove();$('.pth-work .rl-read')?.remove()
        }
        paint()
    }
    el.onpointermove=e=>{
        const a=pos(e)
        $('[data-coord]').textContent='x '+a[0]+'  ·  y '+a[1]+' px'
        if(moving&&draft&&draft.points.length<4000&&a.join()!==draft.points.at(-1)?.join()){draft.points.push(a);paint()}
    }
    el.onpointerup=el.onpointercancel=e=>{
        if(moving&&draft){
            moving=false;p.edits.push(draft);draft=null;paint()
            $('[data-count]').textContent=t('标注已更新，请重新计算。','Edits saved. Recompute to update.')
        }
    }
 }
 function edit(){
    markDirty();draft=null;render()
 }
 function addRow(entry){
    const old=rows.findIndex(u=>u.source_sha256===entry.source_sha256)
    if(old>=0){entry.subject=entry.subject||rows[old].subject;rows[old]=entry}
    else rows.push(entry)
 }
 const batch=async demo=>task(t('逐个分析视野','Processing fields'),async()=>{
    let files=demo?['03','01','06']:selected
    if(!files.length||files.length>16)throw Error(t('请选择 1 至 16 个视野。','Choose between 1 and 16 fields.'))
    const collected=[]
    for(const f of files){
        const c=await open(demo?await readSample(f):{image:f},demo?f:'')
        try{
            const q=await analyze(c,demo?defaults(false):{...p,method:'auto',edits:[]})
            collected.push(summaryRow(q,demo?'NuInsSeg-'+f:f.name))
        }finally{await close(c)}
    }
    collected.forEach(addRow)
    render()
    $('[data-batchlist]')?.scrollIntoView?.({block:'center'})
 })
 async function pack(){
    const q=snapshot()
    const {code,image,layers,objects,tiles,contours,...data}=q
    const files={...artPackage(fig),'tissue_stats.py':code,'parameters.json':JSON.stringify(q.params,null,2),'results.json':JSON.stringify(data,null,2),'revision-log.json':JSON.stringify(history,null,2),
      'detections.geojson':JSON.stringify(contours),'objects.csv':csv(records(objects)),'tiles.csv':csv(records(tiles)),'field.csv':csv(records([summaryRow(q,label,subject)])),
      'README.txt':t('标签图层是逐核定量依据。GeoJSON 是简化轮廓，坐标对应本视野像素，不能直接作为原始全切片坐标。请核对 results.json 中的输入 SHA-256。未附输入时自行补齐 sources 目录的对应文件。预览 H 及 DAB 通道按第 99.5 百分位显示。','Label maps are the reference for per-object quantification. GeoJSON uses simplified field-pixel coordinates, not whole-slide coordinates. Check SHA-256 in results.json. Restore missing sources before rerunning. Channel previews are clipped at P99.5.')+
      '\n\npython tissue_stats.py sources/image.bin parameters.json reproduced.json '+['reference','exclude','instances'].filter(k=>cur.files[k]).map(k=>'--'+k+' sources/'+k+'.bin').join(' ')+'\n\nPython: numpy, pillow, scipy, opencv-python-headless, scikit-image\n'+JSON.stringify(q.versions)+'\n\n'+pathSources.map(q=>q.join(' ')).join('\n')}
    for(const [key,s] of Object.entries(layers))if(typeof s==='string')files['layers/'+key+'.png']=decode(s)
    if(q.sample)files['credits.json']=await (await fetch(src('credits.json'))).text()
    if(include)for(const [key,f] of Object.entries(cur.files))if(f)files['sources/'+key+'.bin']=new Uint8Array(await f.arrayBuffer())
    save(name()+'.zip',zip(files),'application/zip')
 }
 function setMode(next){
    if(draft)throw Error(t('请先闭合或撤销当前标注。','Close or undo the current mark first.'))
    tool=next;render()
 }
 root.oninput=e=>{
    const a=e.target
    if(a.name==='opacity'){alpha=+a.value;if($('[data-mask]'))$('[data-mask]').style.opacity=alpha}
    if(a.name==='label')label=a.value
    if(a.name==='subject')subject=a.value
 }
 root.onchange=async e=>{
    const a=e.target,k=a.name||'',val=a.value
    try{
        if(optionsChanged(a,v)){render();return}
        if(k==='file_batch'){selected=[...a.files];$('[data-batchlist]').textContent=selected.map(x=>x.name).join(' · ');return}
        if(k.startsWith('file_')){
            if(a.files?.[0])selectFile[k.slice(5)]=a.files[0];else delete selectFile[k.slice(5)]
            $('[data-files]').textContent=Object.values(selectFile).map(x=>x.name).join(' · ');return
        }
        if(k==='configinput'){
            const file=a.files?.[0];if(!file)return
            if(file.size>3000000)throw Error(t('标注文件过大。','Oversized annotation file.'))
            const d=JSON.parse(await file.text())
            if(d.schema!=='RL-field-v1'||d.source!==cur.hashes.image||d.params?.stain!==p.stain||!Array.isArray(d.params.edits))throw Error(t('标注与当前图像或染色不匹配。','Annotation source or stain does not match.'))
            const cfg=defaults(ihc)
            for(const k in cfg)if(k!=='edits'&&['number','string'].includes(typeof d.params[k]))cfg[k]=d.params[k]
            if(!['otsu','threshold','percentile'].includes(cfg.mode))throw Error('Invalid mode')
            cfg.edits=d.params.edits.map(m=>({tool:String(m.tool),points:m.points.map(q=>[Number(q[0]),Number(q[1])]),...(['cut','add'].includes(m.tool)?{radius:Number(m.radius)}:{})}))
            await task(t('验证并恢复标注','Validating annotations'),async()=>{const test=await analyze(cur,cfg);p=cfg;r=test;draft=null;show='rgb';tool='look';render()})
            return
        }
        if(k.startsWith('d_')){
            const key=k.slice(2)
            if(key==='brush'){brush=Math.max(1,Math.min(80,Math.round(+val)||1));return}
            p[key]=a.type==='number'&&val!==''?Number(val):val
            if(key==='method'){tool='look';draft=null}
            if(key==='mode'&&p.mode==='percentile'&&!p.percentile)p.percentile=90
            if(key==='mode'&&p.mode==='threshold'&&p.threshold==='')p.threshold=+(r?.threshold||(ihc?.025:.105)).toFixed(5)
            markDirty()
            const opened=[...root.querySelectorAll('details.pth-details')].map(q=>q.open)
            render()
            root.querySelectorAll('details.pth-details').forEach((q,i)=>{if(i<opened.length)q.open=opened[i]})
            return
        }
        if(k.startsWith('donor_')){rows[+k.split('_')[1]].subject=val.trim();render();return}
        if(k==='show')show=val
        else if(k==='zoom')zoom=+val
        else if(k==='pred')pred=a.checked
        else if(k==='ref')ref=a.checked
        else if(k==='include'){include=a.checked;return}
        else return
        render()
    }catch(ex){ctx.warn(ex.message)}
 }
 useButtons(root,ctx,{...artButtons(ctx,()=>fig,name,()=>cur?.sample?(ihc?'CMMI, scikit-image':'NuInsSeg · '+cur.sample):'ResearchLab'),
    example:el=>start(el.dataset.key),quick:()=>start(tag0),load:()=>start(),run:()=>task(t('核分割与组织特征计算','Segmenting nuclei and measuring tissue'),fit),
    clear:async()=>{await close(cur);cur=null;draft=null;fig=r=null;selectFile={};p=defaults(ihc);render()},
    tool:e=>setMode(e.dataset.key),finish:()=>{if(!draft||draft.points.length<3)throw Error(t('多边形需要至少三个顶点。','A polygon requires at least three vertices.'));p.edits.push(draft);edit()},
    undo:()=>{if(draft){draft.points.pop();if(!draft.points.length)draft=null}else p.edits.pop();markDirty();render()},
    reset:()=>{p.edits=[];edit()},
    config:()=>save(name()+'-annotation.json',JSON.stringify({schema:'RL-field-v1',source:cur.hashes.image,params:p}),'application/json'),
    importconfig:()=>$('[name=configinput]').click(),
    keep:()=>{addRow(summaryRow(snapshot(),label,subject));render();$('[data-batchlist]')?.scrollIntoView?.({block:'center'})},
    remove:e=>{rows.splice(+e.dataset.i,1);render()},
    batch:()=>batch(false),batchdemo:()=>batch(true),
    geo:()=>save(name()+'.geojson',JSON.stringify(snapshot().contours),'application/geo+json'),
    labels:()=>save(name()+'-labels.png',decode(snapshot().layers.labels),'image/png'),
    objects:()=>save(name()+'-objects.csv',csv(records(snapshot().objects)),'text/csv'),
    rows:()=>save('fields.csv',csv(records(rows)),'text/csv'),
    donors:()=>save('donors.csv',csv(records(subjectRows(rows))),'text/csv'),
    statistics:()=>ctx.analyze('stats',new File([csv(records(subjectRows(rows)))],'pathology-donors.csv',{type:'text/csv'}),t('描述供者级特征分布','Describe donor-level features')),
    pack:()=>task(t('准备复算包','Preparing replay files'),pack)
 })
 listenWhileMounted(root,render);listenWhileMounted(root,render,'lab-palette')
 window.addEventListener('hashchange',()=>{if(!root.isConnected)close(cur)},{once:true})
 render()
}


