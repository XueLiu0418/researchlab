import {surfaceReading,sliceReading} from './view-readings.mjs?v=76132d6224b2e7'
import {figureGuide} from './figure-reading.mjs?v=76132d6224b2e7'
import {snapshot} from './publishing-reading.mjs?v=76132d6224b2e7'
import {meshRead,after} from './research-reading.mjs?v=76132d6224b2e7'
import {t,h,english,n,select,field,items,styleSheet,save,csv,zip,sha,asPNG,table,useButtons,listenWhileMounted} from './labkit.mjs?v=76132d6224b2e7'
import {viewer,presets,readMesh,readLayers} from './mesh-view.mjs?v=76132d6224b2e7'
import {angle,dist,unit,coord,anatomy,casePalette,planes,resource,anatomyDemo,demoFiles,mprDemo,asObj,profileCSV,geometryCSV,compareCSV} from './mesh-data.mjs?v=76132d6224b2e7'
import {anatomyPlate,comparePlot,profilePlot} from './mesh-figures.mjs?v=76132d6224b2e7'
import {sendTo,packageFigure} from './handoffs.mjs?v=76132d6224b2e7'
import {tick} from './atlas-chart.mjs?v=76132d6224b2e7'
const B=(id,name,pri=false,more='')=>`<button data-act="${id}" class="${pri?'lx-primary':''}" type="button" ${more}>${h(name)}</button>`
const ref=(url,txt)=>`<a href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(txt)} ↗</a>`
const check=(k,label,on=false,more='')=>`<label class="lx-check"><input type="checkbox" name="${k}" ${on?'checked':''} ${more}>${h(label)}</label>`
const guard=(ok,cn,en)=>{if(!ok)throw Error(t(cn,en))}
const stats=rows=>`<div class="lx-grid lx-counts mx-stats" style="--n:${Math.min(4,rows.length)}">${rows.map(([k,v])=>`<div class="lx-stat"><small>${h(k)}</small><b>${h(v)}</b></div>`).join('')}</div>`
const palettes=()=>[[0,t('学术分色','Atlas')],[1,t('低饱和','Muted')],[2,t('紫蓝单色','Indigo')]]
const chip=v=>`<span class="lx-chip">${h(v)}</span>`
const components=()=>[['label',t('导入的分割','Original labels')],['threshold',t('灰度阈值','Intensity threshold')]]
const actions=()=>[['none',t('保留原始','No change')],['close',t('闭运算','Closing')],['open',t('开运算','Opening')],['fill',t('填充封闭孔洞','Fill enclosed holes')],['erode',t('腐蚀','Erosion')],['dilate',t('膨胀','Dilation')]]
const colorSet=k=>k===1?['#B76050','#866C92','#54719A','#DCA488','#A64C61','#5C67A2','#8CB4CD','#AF7F37','#A18DAE','#7A9DBA','#C09B7D','#825757']:k===2?['#A6CAFF','#776FBE','#8EACF4','#DBC8F8','#B48EDA','#4763AB','#C1DDFF','#8B8BA8','#6E6A9D','#7D95D5','#B094C0','#6465AC']:casePalette
const asFile=(b,name)=>new File([b],name)
const details=()=>[
 ['https://slicer.readthedocs.io/en/latest/user_guide/modules/segmentstatistics.html','3D Slicer · Segment statistics'],
 ['https://www.nature.com/articles/s41592-023-02151-z','Metrics Reloaded · Nature Methods'],
 ['https://pmc.ncbi.nlm.nih.gov/articles/PMC6251945/','RSNA · 3D model review'],
 ['https://github.com/google-deepmind/surface-distance','Surface Distance · Apache 2.0'],
 ['https://papers.miccai.org/miccai-2025/0557-Paper0276.html','MICCAI 2025 · Mesh4D']
]
export async function mountMesh(main,ctx,classic){
 styleSheet();styleSheet('mesh-studio')
 main.innerHTML='<div class="lx mx" translate="no"></div>'
 const root=main.firstChild,$=s=>root.querySelector(s),$$=s=>Array.from(root.querySelectorAll(s)),Q=k=>$('[name="'+k+'"]'),val=k=>Q(k)?.value
 let which='cardiac',source=null,scan=null,model=null,primary=null,layerSet=[],scene=null,colors={},staged=false,pre=false,session=null,files=null,vol=null,preparing=null,serial=0
 let view='labels',pos=[],refmask=null,comparison=null,pair=null,positions=[],ruler=[],mmr=null,pane=0,rev=0,timeout,axes=2,graphic=null,theme=0,allowed=false,pending=false
 const info=(label,key)=>({0:t('当前分割','Current mask')}[key]||label||t('标签 ','Label ')+key)
 const nameOf=k=>info(which==='cardiac'?anatomy()[k]:'',k)
 const labelList=()=>scan.labels.map(k=>[k,k+' · '+nameOf(k)])
 const meta=()=>({token:scan.token,revision:model?.revision})
 const visible=()=>entries().filter(item=>colors[item.label]?.visible&&colors[item.label].alpha>0)
 const entries=()=>view==='labels'?layerSet:primary?[primary]:[]
 const navigate=i=>{pane=i;panel()}
 const precalc=()=>which==='cardiac'&&pre
 const number=(v,k=2)=>v==null?'—':n(v,k)
 const readable=(q,measure=unit(scan))=>q==null?'—':number(q)+' '+measure
 const volText=x=>scan.unit==='mm'?readable(x/1000,'mL'):readable(x,unit(scan)+'³')
 const unitName=()=>which==='cardiac'?t('标称 1.5 mm 网格','Nominal 1.5 mm grid'):scan.unit==='unknown'?t('空间单位未声明','Unspecified units'):scan.unit
 const invalidatePlate=()=>{graphic=null;if(pane===4&&$('[data-plate]')){after($('[data-plate]'),'');$('[data-plate]').innerHTML=''};$$('[data-needplate]').forEach(el=>el.disabled=true)}
 const actionsLabel=()=>[t('三维视图','3D view'),t('切面与测量','Slices & measurements'),t('体积与几何','Geometry & volumes'),t('分割对比','Mask comparison'),t('论文图版与导出','Figures & export')]
 function resetResults(){
    invalidatePlate();rev++;clearTimeout(timeout);comparison=mmr=null;view='current';allowed=false;refmask=null;positions=[];ruler=[];pane=0;theme=0;axes=2;pair=null;staged=false
 }
 function clear(){
    ++serial;clearTimeout(timeout);scene?.dispose();scene=null
    const prev=scan?.token
    if(prev)ctx.api('reconstruct/close',{token:prev}).catch(()=>{})
    scan=model=source=primary=session=vol=preparing=null;layerSet=[];colors={};pre=false
    resetResults()
 }
 window.addEventListener('hashchange',clear,{once:true})
 const pageHeader=()=>`<div class="lx-between"><a href="#home">← ${t('返回工作台','Workspace')}</a><div class="lx-controls">${B('classic',t('基础模式','Classic mode'))}<a href="/api/reconstruct/guide" download>3D Slicer ${t('指南','guide')} ↓</a></div></div>
 <div class="lx-head"><div><div class="lx-kicker">ResearchLab　/　3D imaging</div><h1>${t('三维重建与分割','3D reconstruction')}</h1><small>${t('从三维结构定位到原始切面，核对几何、量化偏差并准备图版。','Locate a structure on the source planes, check geometry and compare segmentations.')}</small></div></div>
 <div class="lx-panel mx-load"><div class="mx-row">
 ${select('source',t('影像来源','Dataset'),[['cardiac',t('心脏 CT · 7 个结构','Cardiac CT · 7 structures')],['brain1',t('脑部影像 01','Brain 01')],['brain2',t('脑部影像 02','Brain 02')],['upload',t('导入 NIfTI','Import NIfTI')]],which)}
 <div data-sourceinfo></div>
 <button class="lx-primary" data-act="open">${t('载入影像','Load volume')}</button></div>
 <div data-filepanel class="lx-grid" hidden><label class="lx-field">${t('原图','Image')}<input type="file" name="image" accept=".nii,.nii.gz"></label>
 <label class="lx-field">${t('原网格标签图，可选','Registered labels, optional')}<input type="file" name="mask" accept=".nii,.nii.gz"></label></div>
 <div data-credit></div></div><div data-study></div>`
 function setSource(){
   const k=val('source')
   $('[data-filepanel]').hidden=k!=='upload'
   $('[data-sourceinfo]').innerHTML=k==='cardiac'?`<strong>TotalSegmentator · s1162</strong> <small>${t('心腔、心肌与大血管','Chambers, myocardium and vessels')}　·　CC BY 4.0</small>`:k==='upload'?t('仅限去标识化三维影像与标签，合计最多 50 MB。','De-identified 3D image and labels, up to 50 MB combined.'):`<small>PyRadiomics · ${h(k)}　${ref('https://github.com/AIM-Harvard/pyradiomics/releases/tag/v1.0',t('数据来源','Source'))}</small>`
 }
 function credit(){
    $('[data-credit]').innerHTML=which==='cardiac'&&source?`<details><summary>${t('本例的来源、裁剪范围与标称尺度','Source, crop and nominal scale')}</summary>
      <p class="lx-note">${h(source.creator)} ${ref(source.citation,t('论文','Paper'))}　${ref(source.url,t('数据','Data'))}　${ref(source.license_url,source.license)}</p>
      <p>${t('按同一包围盒裁剪 CT 和 7 个通道，保留原网格。合并时将 5 个重叠体素分给编号较小的标签，独立掩膜保留全部重叠。沿用来源标签名称。原始头文件未声明单位，依据数据集说明为教学副本赋予标称毫米。标度、侧别与结构完整性未经独立验证，主动脉抵达扫描边缘。','CT and seven channels cropped together without resampling. Five shared voxels assigned to the lower label in the composite. Independent masks retain overlap. Source label names retained. This training copy assumes nominal mm per the dataset description because the mirror lacks NIfTI units. Scale, laterality and anatomy are unverified. Aorta reaches scan edge.')}</p>
      <div class="lx-controls">${[['ct.nii.gz','CT'],['label.nii.gz',t('合并标签','Combined labels')],['roi.zip',t('7 份独立掩膜','7 original channels')],['source.json',t('处理记录','Provenance')]].map(([u,k])=>`<a class="lx-button" download href="${resource(u)}">${k} ↓</a>`).join('')}</div>
    </details>`:''
 }
 function requestFiles(){
    const fd=new FormData()
    if(which==='cardiac'||which==='upload'){fd.set('image',files.image);if(files.mask)fd.set('mask',files.mask)}
    else fd.set('demo',which)
    return fd
 }
 async function initialize(){
    if(scan.token)return
    if(session)return session
    const ver=serial
    session=(async()=>{
       if(preparing)await preparing
       const result=await ctx.api('reconstruct/open',requestFiles())
       if(ver!==serial||!root.isConnected){ctx.api('reconstruct/close',{token:result.token}).catch(()=>{});throw Error(t('影像已切换。','Dataset changed.'))}
       if(precalc()){
          guard(result.source_sha256===scan.source_sha256&&result.mask_sha256===scan.mask_sha256,'原始影像已变更。','Image changed.')
          const active=await ctx.api('reconstruct/build',{token:result.token,mode:'label',label:0,keep:'all'})
          guard(active.voxels===model.voxels&&Math.abs(active.geometry.area-model.geometry.area)<.001,'预览与当前计算不匹配。','Rebuild differs from preview.')
          model.revision=active.revision
       }
       scan.token=result.token
    })()
    try{await session}finally{session=null}
 }
 const action=(cn,en,f)=>async el=>{if(pending)return;pending=true;try{await ctx.work(t(cn,en),()=>f(el))}finally{pending=false}}
 async function load(){
    const key=val('source')
    if(key==='upload'){
       const image=Q('image').files[0],mask=Q('mask').files[0]
       guard(image&&image.size+(mask?.size||0)<=50*1024**2,'需要影像文件，合计不超过 50 MB。','Supply an image. Combined limit 50 MB.')
       files={image,mask}
    }else files=null
    clear();which=key
    const version=serial
    $('[data-study]').innerHTML=`<div role="status" class="lx-info">${t('读取影像与网格…','Reading volume and surfaces…')}</div>`
    if(key==='cardiac'){
       const a=await anatomyDemo()
       if(version!==serial||!root.isConnected)return
       scan=a.info;model=a.build;pre=true;layerSet=a.layers;primary=a.all;source=a.src;view='labels'
       preparing=demoFiles(scan).then(r=>{if(version===serial){vol=r;files=r.files;drawSlices()}})
       preparing.catch(e=>ctx.warn(e.message))
    }else{
       const opened=await ctx.api('reconstruct/open',requestFiles())
       if(version!==serial||!root.isConnected)return
       scan=opened;model=null;layerSet=[];view='current'
    }
    pos=[...scan.center]
    for(const [j,k] of [0,...scan.labels].entries())colors[k]={visible:true,color:k?casePalette[(j-1)%casePalette.length]:'#8995FF',alpha:1}
    if(key==='cardiac')colors[4].alpha=.62
    credit();mainLayout()
    if(!model&&scan.labels.length)await build()
    else if(model)showScene()
    else{panel();await drawSlices()}
 }
 function mainLayout(){
   const a=scan,has=a.labels.length>0
   scene?.dispose()
   $('[data-study]').innerHTML=`<div class="mx-summary lx-between"><div class="lx-controls">
   ${chip(scan.shape.join(' × '))} ${chip(scan.spacing.map(tick).join(' × ')+' '+unit(scan))} ${chip(unitName())} ${chip(scan.codes.join(' · '))}
   </div><small>${t('仅供研究与教学，不能用于诊断、术前规划或器械制作。','For research and teaching only. No diagnosis, planning or device fabrication.')}</small></div>
   <div class="mx-view">
   <section class="mx-canvas"><div class="mx-frame" data-scene></div>
    <div class="mx-top"><span data-tag></span><small data-scan></small></div>
    <div class="mx-cameras">${presets().map(([k,x])=>B('camera',x,false,'data-k="'+k+'"')).join('')}${B('zoom','−',false,'data-z="0.84" aria-label="'+t('缩小','Zoom out')+'"')}${B('zoom','+',false,'data-z="1.19" aria-label="'+t('放大','Zoom in')+'"')}${B('fit',t('复位','Reset'))}</div>
    <div class="mx-help">${t('拖动旋转　·　滚轮缩放　·　Shift 拖动平移　·　双击定位切面','Drag to rotate · wheel to zoom · Shift-drag to pan · double click to locate')}</div>
   </section>
   <aside class="mx-side">
    <div class="lx-between"><strong>${t('结构图层','Structures')}</strong><span data-layer-count></span></div><div data-layers></div>
    <div class="mx-display">
    ${select('clip',t('剖切与切面联动','Clip at crosshair'),[[-1,t('完整表面','Unclipped')],...[0,1,2].map(k=>[k,'IJK'[k]+' · '+a.codes[k]])],-1)}
    <div class="lx-controls">${check('reverse',t('反向','Reverse'))}${check('wire',t('网格线','Wireframe'))}${check('light',t('浅色背景','Light'))}</div>
    <div data-cut hidden><input name="cut" type="range" min="0" max="1" value="0" aria-label="${t('剖切位置','Clip position')}"></div>
    <label class="mx-expand" data-expand><span>${t('结构分离','Explode')}</span><input type="range" min="0" max="1.5" step=".05" value="0" name="expand"></label>
    <small data-visual-note></small>
    </div>
   </aside></div>
   <div data-flags></div>
   <details class="lx-panel mx-build" ${model?'':'open'}><summary>${t('编辑分割与重建设置','Edit segmentation and reconstruction')}</summary>
    <div class="mx-fields">
     ${select('method',t('分割依据','Source'),has?components():components().slice(1),has?'label':'threshold')}
     <div data-labels>${select('label',t('目标结构','Target'),[[0,t('合并正标签','All positive labels')],...labelList()],0)}</div>
     <div data-range hidden class="lx-grid">${field('lo',t('下限','Min'),a.default_low,'type="number" step="any"')}${field('hi',t('上限','Max'),a.high,'type="number" step="any"')}</div>
     ${select('keep',t('6 邻域连通区域','6-connected components'),[['all',t('全部','All')],['largest',t('最大连通域','Largest')],['seed',t('十字线所在区域','Crosshair seed')]],has?'all':'largest')}
     ${select('operation',t('形态学修整','Morphology'),actions(),'none')}
     ${select('iterations',t('网格步数','Iterations'),[[1,'1'],[2,'2'],[3,'3']],1)}
    </div>
    <p class="lx-note">${t('先按阈值或标签选区，再按 6 邻域修整，最后筛选连通域。编辑可能改变体积和边界，始终保留输入掩膜。步长为体素，各向异性时对应的物理距离不同。','Select by intensity or label, apply 6-neighbour morphology, then filter components. The original labels are retained. Each step is in voxels and may correspond to differing physical distances by axis.')}</p>
    <div class="lx-controls">${B('build',t('重新生成表面','Build surface'),true)}<span data-edited class="lx-note"></span></div>
   </details>
   <div class="lx-stepbar mx-nav"></div>
   <div data-panels></div>
   <section class="lx-panel mx-mpr">
   <div class="lx-between"><h2>${t('正交切面','Registered planes')}</h2><span data-value class="lx-chip"></span></div>
   <div class="mx-tools"><div data-modes></div>
    ${field('lower',t('窗下限','Window low'),which==='cardiac'?-160:Number(a.window[0].toPrecision(6)),'type="number" step="any"')}
    ${field('upper',t('窗上限','Window high'),which==='cardiac'?450:Number(a.window[1].toPrecision(6)),'type="number" step="any"')}
    ${B('auto',t('自动窗','Auto window'))}${B('origin',t('回到中心','Center'))}
   </div>
   <div class="mx-planes">${planes.map(([u,v,k],i)=>`<div>
      <div class="mx-plane"><div class="mx-img" data-at="${i}"><img alt="${'IJK'[k]} MPR"><b></b><i></i><div data-pins></div></div></div>
      <div class="lx-between"><small>${'IJK'[k]} · ${a.codes[k]}</small><output data-index="${k}"></output></div>
      <input type="range" data-slide="${k}" name="slice${k}" min="0" max="${a.shape[k]-1}" value="${pos[k]}" aria-label="${'IJK'[k]} ${t('切面位置','slice')}">
     </div>`).join('')}</div>
     <div class="lx-between"><label class="mx-expand">${t('掩膜不透明度','Mask opacity')}<input name="alpha" value="0.38" min=".05" max=".9" step=".05" type="range"></label>
     <div class="lx-controls">${B('pin',t('记录十字线坐标','Mark point'))}${B('undo',t('撤销一点','Undo point'))}${B('remove',t('清空测量','Clear points'))}</div></div>
    <div data-ruler></div>
    <small>${t('按 NIfTI 原始体素轴展示。切片序号从 1 开始，IJK 坐标从 0 开始，显示第二轴向上。单击图像可定位。','Planes follow native array axes. Slice numbers start at 1, IJK indices at 0. The second display axis increases upwards. Click to move.')}</small>
   </section>
   <section data-foot></section>
   <details><summary>${t('方法、文献和适用范围','Methods, sources and limitations')}</summary>
    <p class="lx-note">${t('三维表面沿二值掩膜 0.5 等值面提取，外围补一层零值。保留原始顶点，显示使用顶点法线着色。几何核查参考 Slicer 和 RSNA，一致性度量参考 Metrics Reloaded。这里处理单时相三维数据，不含时序形变或 Mesh4D 的模型推理。','Lewiner marching cubes at 0.5 with a one-voxel zero exterior. Source vertices retained. Vertex normals control shading only. Geometry review follows Slicer and RSNA concepts. Agreement measures draw on Metrics Reloaded. Single-phase data only. No temporal motion or Mesh4D inference.')}</p>
    <div class="lx-controls">${details().map(x=>ref(...x)).join('')}</div>
   </details>`
   setSeg();modes()
   scene=viewer($('[data-scene]'),scan,(at,k)=>{move(at);$('[data-visual-note]').textContent=t('已定位到 ','Located ')+nameOf(k)})
   $('[data-scan]').textContent=scene.mode+'  /  RAS'
   $$('[data-at]').forEach(el=>el.onclick=ev=>{
      const r=el.getBoundingClientRect(),[u,v]=planes[+el.dataset.at],p=pos.slice()
      p[u]=Math.floor((ev.clientX-r.left)/r.width*scan.shape[u]);p[v]=scan.shape[v]-1-Math.floor((ev.clientY-r.top)/r.height*scan.shape[v])
      move(p)
   })
 }
 function setSeg(){
    const threshold=val('method')==='threshold'
    $('[data-labels]').hidden=threshold;$('[data-range]').hidden=!threshold
    Q('iterations').disabled=['none','fill'].includes(val('operation'))
 }
 const paintMode=()=>val('paint')||'fill'
 function modes(wanted=paintMode()){
    const choices=[['none',t('原图','Source')],['fill',t('当前分割','Current mask')],['contour',t('轮廓','Boundary')]]
    if(layerSet.length&&view==='labels')choices.push(['labels',t('多结构分色','Labels')])
    if(comparison)choices.push(['disagreement',t('差异叠加','Disagreement')],['reference',t('参考掩膜','Reference')])
    $('[data-modes]').innerHTML=select('paint',t('切面叠加','Overlay'),choices,choices.some(a=>a[0]===wanted)?wanted:'fill')
 }
 function renderLayers(){
    const arr=entries(),labels=scan.labels.length>1,show=view==='labels'
    $('[data-layer-count]').innerHTML=chip(visible().length+' / '+arr.length)
    $('[data-layers]').innerHTML=`${labels?`<div class="mx-toggle">${B('layers',t('多标签','Layers'),show,'aria-pressed="'+show+'"')}${B('merged',t('当前分割','Current'),!show,'aria-pressed="'+(!show)+'"')}</div>`:''}
     <div class="mx-stack">${arr.map(({label:k,metrics:g})=>{
       const st=colors[k]
       return `<div class="mx-item"><div>
       <label class="lx-check"><input name="vis" data-key="${k}" type="checkbox" ${st.visible?'checked':''}><b>${h(nameOf(k))}</b></label>
       <input name="color" type="color" value="${st.color}" data-key="${k}" aria-label="${h(nameOf(k))} ${t('颜色','color')}">
       ${B('focus',t('定位','Locate'),false,'data-key="'+k+'"')}</div>
       <div><small>${h(volText(g.volume))}</small><input type="range" name="opacity" data-key="${k}" aria-label="${h(nameOf(k))} ${t('不透明度','opacity')}" min="0" max="1" step=".05" value="${st.alpha}"></div></div>`
     }).join('')}</div>
     ${labels?`<div class="mx-toggle">${B('show',t('全显','Show all'))}${B('single',t('只看当前层','Isolate at cursor'))}${B('theme',t('换色','Recolour'))}</div>`:''}
     ${labels&&scan.labels.length>12?`<details><summary>${t('选择最多 12 个结构','Choose up to 12 layers')}</summary><div class="mx-stack">${labelList().map(([k,z])=>check('choose',z,arr.some(v=>v.label===k),'value="'+k+'"')).join('')}</div>${B('layers',t('加载所选','Load selection'))}</details>`:''}`
    $('[data-expand]').hidden=!show
    $('[data-tag]').textContent=show?t('原始多标签','Source labels'):t('当前重建','Current surface')
 }
 function visibleReading(opts={}){
   const k=scene.o.clip,rows=visible().map(v=>({...v.metrics,name:nameOf(v.label),edge:v.metrics.edge||(view!=='labels'&&model?.edge)}))
   return surfaceReading(scan,rows,{shown:entries().length,labels:view==='labels',clip:k,plane:k>=0?pos[k]:0,expand:scene.o.expand,stale:staged,...opts})
 }
 function syncScene(){
    if(!scene)return
    scene.o.clip=+val('clip');scene.o.invert=Q('reverse').checked;scene.o.slide=[...pos]
    scene.o.wire=Q('wire').checked;scene.o.bg=Q('light').checked?'#f6f7fc':'#11192e'
    scene.o.expand=view==='labels'?+val('expand'):0
    const k=scene.o.clip
    $('[data-cut]').hidden=k<0;if(k>=0){Q('cut').max=scan.shape[k]-1;Q('cut').value=pos[k]}
    $('.mx-canvas').classList.toggle('mx-white',Q('light').checked)
    $('[data-visual-note]').textContent=(scene.o.expand||k>=0)?t('剖切和分离仅用于显示，不改变测量与下载的原始几何。','Clipping and separation affect display only.'):''
    $('[data-layer-count]').innerHTML=chip(visible().length+' / '+entries().length)
    scene.update(colors);invalidatePlate()
    after($('.mx-view'),entries().length?visibleReading():'')
 }
 function showScene(fit=true){
    renderLayers();scene.set(entries(),colors,fit);syncScene()
    modes(view==='labels'?'labels':comparison?'disagreement':'fill')
    const flags=scan.flags.slice()
    if(which==='cardiac'&&model?.edge)flags.push(t('主动脉触及影像边界，所示体积仅覆盖扫描范围。','The aorta meets a scan boundary. Volume is limited to the field of view.'))
    else if(model?.edge)flags.push(t('区域接触扫描边缘，补零封闭不代表解剖完整。','The region meets scan borders. Padding closes the mesh, not the anatomy.'))
    $('[data-flags]').innerHTML=flags.map(q=>`<div class="lx-warning">${h(q)}</div>`).join('')
    panel()
    if(!precalc()||vol)drawSlices()
    else if(scan.preview)drawPreview({...scan.preview,position:pos,xyz:coord(scan,pos)})
 }
 function displayArgs(size=512){
   const win=[+val('lower'),+val('upper')]
   guard(win[1]>win[0]&&win.every(Number.isFinite), '请设置有效的窗上下限。','Check window limits.')
   const cs=Object.fromEntries(layerSet.filter(v=>colors[v.label].visible&&colors[v.label].alpha>0).map(v=>[v.label,colors[v.label].color]))
   return {...meta(),position:[...pos],window:win,paint:paintMode(),key:comparison?.key,overlay:true,size,alpha:+val('alpha'),colors:{...cs,active:colors[0].color}}
 }
 async function obtainSlices(size){
    const o=displayArgs(size)
    if(precalc()&&vol?.data&&!['reference','disagreement'].includes(o.paint))return mprDemo(scan,vol,o)
    await initialize()
    return ctx.api('reconstruct/slices',{...o,...meta()})
 }
 async function drawSlices(){
    const version=++rev
    if(!root.isConnected||!scan)return
    try{const z=await obtainSlices(512);if(scan&&version===rev&&root.isConnected)drawPreview(z)}
    catch(e){if(version===rev&&root.isConnected)ctx.warn(e.message)}
 }
 function drawPreview(q){
    mmr=q
    after($('.mx-planes'),sliceReading(scan,q,{hasMask:!!model,stale:staged}))
    const at=q.position
    for(const [i,[u,v,k]] of planes.entries()){
       const el=$('[data-at="'+i+'"]')
       el.style.setProperty('--ra',String(scan.shape[u]*scan.spacing[u]/(scan.shape[v]*scan.spacing[v])))
       el.querySelector('img').src=q.images[i]
       el.querySelector('i').style.left=((at[u]+.5)/scan.shape[u]*100)+'%'
       el.querySelector('b').style.top=(1-(at[v]+.5)/scan.shape[v])*100+'%'
       Q('slice'+k).value=at[k];$('[data-index="'+k+'"]').textContent=(at[k]+1)+' / '+scan.shape[k]
    }
    $('[data-value]').textContent='IJK '+at.join(', ')+'　|　'+t('灰度 ','Signal ')+tick(q.value)+(q.label?'　|　'+nameOf(q.label):q.inside?'　· ROI':'')
    measures()
 }
 function move(q){
    pos=q.map((v,k)=>Math.max(0,Math.min(scan.shape[k]-1,Math.round(v))))
    if(scene.o.clip>=0)syncScene()
    invalidatePlate();queue()
 }
 function queue(){
    invalidatePlate();clearTimeout(timeout);rev++
    timeout=setTimeout(drawSlices,precalc()?12:73)
 }
 function measures(){
    const mark=positions.map((p,i)=>[String.fromCharCode(65+i),p.join(' · '),coord(scan,p).map(x=>n(x,2)).join(' · '),i?readable(dist(scan,positions[i-1],p)):'—'])
    for(const [i,[u,v,k]] of planes.entries()){
       $('[data-at="'+i+'"] [data-pins]').innerHTML=positions.map((p,j)=>p[k]!==pos[k]?'':`<span style="left:${100*(p[u]+.5)/scan.shape[u]}%;top:${100*(1-(p[v]+.5)/scan.shape[v])}%">${String.fromCharCode(65+j)}</span>`).join('')
    }
    const q=positions,total=q.slice(1).reduce((s,x,i)=>s+dist(scan,q[i],x),0)
    $('[data-ruler]').innerHTML=(q.length?`<div class="lx-controls">${q.map((p,i)=>B('point',String.fromCharCode(65+i),false,'data-i="'+i+'"')).join('')}${q.length>1?chip(t('折线长 ','Path ')+readable(total))+chip(t('首尾直线 ','Chord ')+readable(dist(scan,q[0],q.at(-1)))):''}
    ${q.length>=3?chip(t('末三点夹角 ','Last angle ')+n(angle(scan,...q.slice(-3)),1)+'°'):''}</div>
    ${table([t('标记','Point'),'IJK','RAS ('+unit(scan)+')',t('至前一点','Segment')],mark)}`:`<p class="lx-note">${t('在不同切面记录两个点测量空间直线距离。三个点可测夹角，更多点可测折线总长。所有点都按原始空间变换计算。','Mark two points on any planes for a 3D distance, three for an angle and more for a polyline. Original affine applied throughout.')}</p>`)
 }
 const mcsv=()=>csv([['point','I','J','K','R','A','S','length_to_previous','angle_at_previous_degrees'],...positions.map((p,i)=>[String.fromCharCode(65+i),...p,...coord(scan,p),i?dist(scan,positions[i-1],p):null,i>=2?angle(scan,positions[i-2],positions[i-1],p):null])])
 function metricsPanel(){
    const g=model.geometry,prof=g.profiles[axes],q=unit(scan),cs=entries(),all=[primary,...layerSet]
    return `<h2>${t('当前分割的几何与网格核查','Current segmentation geometry')}</h2>
     ${stats([[t('体素体积法','Voxel volume'),volText(g.volume)],[t('闭合表面法','Mesh volume'),g.mesh_volume?volText(g.mesh_volume):'—'],[t('表面积','Area'),readable(g.area,q+'²')],[t('体积相对差','Volume difference'),number(g.ratio_pct)+'%']])}
     <div class="mx-method">
     ${t('体积差 =（网格体积 − 体素体积）/ 体素体积。两种算法在边缘处存在离散化差异。图层显隐、透明度、剖切和分离均不参与表格计算。','Difference = (mesh − voxel volume) / voxel volume. Boundary discretization can change volume. Hiding, fading, clipping or separating layers does not alter these values.')}
     </div>
     ${table([t('量度','Measure'),t('结果','Value'),t('定义','Definition')],[
       [t('连通区域','Components'),model.retained+' / '+model.candidates,t('保留数 / 形态学处理后的候选数','Kept / candidates after morphology')],
       [t('质量中心','Centroid'),g.center_ras.map(x=>n(x,2)).join(' · ')+' '+q,t('体素中心均值，RAS 世界坐标','Mean voxel centres in RAS')],
       [t('包围盒','Bounding box'),g.lengths.map(x=>tick(x)).join(' × ')+' '+q,t('原始 IJK 轴的物理跨度','Lengths along native axes')],
       [t('等效球直径','Sphere diameter'),readable(g.equivalent_diameter),t('与掩膜等体积的球','Volume-matched sphere from voxel count')],
       [t('球形度','Sphericity'),number(g.sphericity,4),'(36πV²)⅓ / A · '+t('表面法','mesh')],
       [t('顶点 / 边 / 三角面','Vertices / edges / faces'),[g.vertices,g.edges,g.triangles].join(' / '),'χ = V − E + F = '+g.euler],
       [t('边拓扑','Edges'),[g.open_edges,g.nonmanifold_edges,g.orientation_errors].join(' / '),t('开放边 / 多面共边 / 方向冲突','Open / non-manifold / winding conflicts')],
       [t('三角面','Triangles'),g.degenerate+' / '+g.slender,t('退化 / 细长，4√3 A / Σl² < 0.1','Degenerate / slender, 4√3 A / Σl² < 0.1')]
     ])}
     <p class="lx-note">${t('边检查不排除自交、孔洞、采集截断或错误分割。形态学和提取参数随结果包导出。','Edge checks cannot exclude self-intersection, holes, acquisition truncation or segmentation errors. Settings are included in the export.')}</p>
     ${layerSet.length?`<details open><summary>${t('原始各标签的独立测量','Original labels measured separately')}</summary>${table([t('结构','Structure'),t('体积','Volume'),t('网格体积','Mesh volume'),t('面积','Area')+' '+q+'²',t('灰度均值','Mean'),t('触及边界','Scan border')],layerSet.map(({label:k,metrics:m})=>[nameOf(k),volText(m.volume),volText(m.mesh_volume),number(m.area),number(m.mean),m.scan_edge?t('是','Yes'):t('否','No')]))}</details>`:''}
     <div class="lx-between mx-graph-controls"><h3>${t('原网格截面积与累计体积','Area and volume profiles')}</h3>${axisField()}${B('largest',t('定位最大截面','Locate largest slice'))}</div>
     <div class="lx-chart">${profilePlot(g,scan,axes)}</div>${meshRead(g,axes,q,"profile")}
     <p class="lx-note">${t('截面与数组轴正交。等效直径依据同面积圆计算，不能替代血管中心线正交管径。','Profiles are orthogonal to native axes. Equal-area circular diameters are not vessel-centreline measurements.')}</p>
     <div class="lx-controls">${plotButtons()}${B('geomcsv',t('测量表 CSV','Geometry CSV'))}${B('profcsv',t('逐层 CSV','Slices CSV'))}</div>`
 }
 const axisField=()=>select('axis',t('截面方向','Normal'),[0,1,2].map(k=>[k,'IJK'[k]+' · '+scan.codes[k]]),axes)
 const plotButtons=()=>B('chart','SVG')+B('plotstudio',t('加入组图','Figure studio'))+B('plotposter',t('加入海报','Poster'))
 function comparisonPanel(){
    const c=comparison,q=unit(scan)
    const opts=[['upload',t('上传第二份标签图','Second label file')],...(scan.labels.length?[['original',t('载入时的标签','Source labels')]]:[]),['shiftI',t('演示 · 沿 I 平移一格','Demo · shift I by one')],['shiftJ',t('演示 · 沿 J 平移一格','Demo · shift J by one')],['shiftK',t('演示 · 沿 K 平移一格','Demo · shift K by one')],['erosion',t('演示 · 腐蚀一格','Demo · erode by one')],['dilation',t('演示 · 膨胀一格','Demo · dilate by one')]]
    const how=pair?.source||(which==='upload'?'upload':'shiftI')
    return `<h2>${t('两份分割的一致性与误差定位','Compare masks and locate discrepancies')}</h2>
     <p class="lx-note">${t('使用当前重建分割与同一病例的参考分割比较。请在查看结果前根据研究方案指定容差，核对参考来源、层厚和读片者独立性。','Compare the current segmentation to a registered reference for this case. Prespecify tolerance and document reference creation, slice spacing and reader independence.')}</p>
     <div class="mx-fields">${select('reference',t('参考来源','Reference'),opts,how)}
      ${field('referenceLabel',t('参考标签，0 合并正值','Reference label, 0 = all'),pair?.label??0,'type="number" min="0" max="16777215" step="1"')}
      ${field('tolerance',t('表面容差','Tolerance')+' · '+q,pair?.tolerance??Math.min(...scan.spacing),'type="number" min="0" step="any"')}
     </div>
     <div data-ref-upload ${how==='upload'?'':'hidden'}><label class="lx-field">${t('同网格的 NIfTI 参考标签图','Registered NIfTI label map')}<input type="file" name="truth" accept=".nii,.nii.gz"></label>${refmask?chip(t('已在本页载入参考','Reference in memory')):''}</div>
     <div class="lx-controls">${B('compare',t('计算一致性','Compare masks'),true)}<small>${t('扰动演示只能验证流程，不能评价模型精度。','Perturbations are for testing the workflow only.')}</small></div>
     ${!c?'':`<div class="${c.source!=='upload'||c.same_source||c.same_voxels?'lx-warning':'lx-info'}">${matchNote()}</div>
     ${stats([['Dice',n(c.dice,4)],['IoU',n(c.iou,4)],['NSD @ '+tick(c.tolerance)+' '+q,n(c.nsd,4)],['HD95',readable(c.hd95)],[t('平均双向距离','ASSD'),readable(c.assd)],[t('仅当前','Current only'),c.only_current],[t('仅参考','Reference only'),c.only_reference],[t('相对体积差','Relative volume'),n(c.volume_delta_percent,2)+'%']])}
     <div class="mx-key"><i></i>${t('仅当前','Current only')}<i></i>${t('仅参考','Reference only')}<i></i>${t('交集','Overlap')}</div>
     <div class="lx-between mx-graph-controls">${axisField()}${B('peak',t('定位差异最大切面','Inspect largest difference'))}${B('difference',t('查看叠加','View overlay'))}</div>
     <div class="lx-chart">${comparePlot(c,scan,axes)}</div>${meshRead(c,axes,q,"compare")}
     <div class="lx-controls">${plotButtons()}${B('compcsv',t('差异表 CSV','Disagreements CSV'))}${B('compjson',t('指标与距离分布','Metrics and CDF'))}</div>
     <details><summary>${t('定义与测量单位','Definitions and units')}</summary>
     <p>${t('Dice 和 IoU 基于体素。归一化表面 Dice（NSD）按表面元面积加权。HD95 为双向面积加权第 95 百分位的较大者。ASSD 是两个方向的面积加权平均距离再取算术均值。容差按图像空间单位计。两侧均无分割的层面不计算 Dice。','Voxel Dice and IoU. Area-weighted normalized surface Dice (NSD). HD95 is the larger directional area-weighted 95th percentile. ASSD is the mean of the two area-weighted directional means. Tolerance uses source units. Empty pairs of slices are excluded from slice Dice.')}</p>
     ${table([t('方向','Direction'),t('平均距离','Mean distance'),t('体积','Volume')],[[t('当前至参考','Current → ref.'),readable(c.asd_current),volText(c.volume_current)],[t('参考至当前','Ref. → current'),readable(c.asd_reference),volText(c.volume_reference)]])}</details>`}`
 }
 function matchNote(){
    const v=comparison
    const warning=v.source.startsWith('shift')||['erosion','dilation'].includes(v.source)?t('由当前掩膜构造的扰动参考，仅用于技术演示。','Perturbed copy of the current mask. Technical demo only.'):v.source==='original'||v.same_source?t('同源标签，不能作为独立验证。','Same-source labels. No independent validation.'):t('参考标签由用户提供，请核对测量者与参考标准。','User-supplied reference. Verify the reader and reference standard.')
    return warning+' '+(v.same_voxels?t('两份掩膜逐体素相同。','Masks are identical voxel by voxel.'):'')
 }
 function exportPanel(){
    return `<h2>${t('重建图版与研究文件','Reconstruction plates and files')}</h2>
     <p class="lx-note">${t('图版沿用当前图层、视角、颜色和剖切位置。STL 仅导出当前分割表面。OBJ 按可见结构导出原始位置并附材质文件。','Plates follow visible layers, colours and clipping. STL contains the current mask surface. OBJ preserves source coordinates for visible layers and provides a material file.')}</p>
     <div class="lx-controls">${select('layout',t('版式','Figure template'),[['combined',t('正交切面与三维结构','Planes and surfaces')],['surface',t('四视角三维图','Four surface views')]],'combined')}
     ${check('cursor',t('显示定位标记','Cursor'),true)}${B('plate',t('生成图版','Compose plate'),true)}</div>
     <div data-plate class="lx-chart mx-plate"></div>
     <div class="lx-controls">${[['plateSvg','SVG'],['platePng','PNG · 600 ppi'],['sendFig',t('加入组图','Figure studio')],['sendPoster',t('放入海报','Poster')]].map(([id,x])=>B(id,x,false,'disabled data-needplate')).join('')}</div>
     <p class="lx-note">${t('导出图包含矢量文字和嵌入的栅格影像。600 ppi 指整幅图采样密度，原始影像分辨率保持不变。','Exports combine vector labels and embedded rasters. 600 ppi applies to the overall canvas, not the resolution of the source image.')}</p>
     <h3>${t('项目导出','Research files')}</h3>
     ${check('reviewed',t('我已核对分割、方向、空间单位和去标识化，了解结果仅供研究。','I reviewed the mask, axes, units and de-identification for research use.'),allowed)}
     <div class="lx-controls">${[['mask',t('NIfTI 掩膜','NIfTI mask')],['stl','STL · RAS'],['objects','OBJ + MTL'],['slicer',t('3D Slicer 编辑包','3D Slicer bundle')],['audit',t('图表与记录包','Report bundle')],['radiomics',t('转入影像组学','Radiomics')]].map(([key,x])=>B('export',x,['audit','slicer'].includes(key),'data-kind="'+key+'" '+(allowed?'':'disabled'))).join('')}</div>
     <p class="lx-note">${t('Slicer 包含原图、当前二值掩膜、STL、加载脚本及空间信息。脚本供审阅后手动运行。STL 本身不保存单位。Slicer 修订后用原图作为参考网格导出标签即可重新比较。','The Slicer bundle includes the image, current binary mask, STL, geometry and a script for manual review. STL has no embedded units. Export revised labels on the original reference grid for comparison.')}</p>`
 }
 function panel(){
    if(!scan)return
    $('[data-panels]').innerHTML=''
    $('[data-foot]').innerHTML=''
    $('.mx-nav').innerHTML=actionsLabel().map((x,j)=>B('tab','0'+(j+1)+'  '+x,false,'data-i="'+j+'" aria-current="'+(j===pane?'step':'false')+'" '+(!model&&j>1?'disabled':''))).join('')
    if(pane===0&&model){
       const g=model.geometry
       $('[data-panels]').innerHTML=stats([[t('当前分割体积','Mask volume'),volText(g.volume)],[t('表面积','Surface area'),readable(g.area,unit(scan)+'²')],[t('已保留区域','Components'),model.retained],[t('三角面数','Triangles'),g.triangles.toLocaleString('en-US')]])+
       `<div class="lx-note">${precalc()?t('公开示例按原始合并标签预先重建，可在上方编辑设置中复算。','Precomputed public example. Rebuild from the original labels in the settings above.'):' '}</div>`
    }
    if(pane===1)$('[data-panels]').innerHTML=`<div class="lx-between lx-info">${t('单击切面移动十字线，依次记录定位点。','Click a plane, then mark each point in sequence.')}${B('points',t('下载测量坐标 CSV','Landmarks CSV'))}</div>`
    if(model&&pane>1)$('[data-panels]').innerHTML=`<section class="lx-panel">${[null,null,metricsPanel,comparisonPanel,exportPanel][pane]()}</section>`
    if(pane===3)refMode()
 }
 function refMode(){
    const mode=val('reference')
    if(!mode)return
    $('[data-ref-upload]').hidden=mode!=='upload'
    Q('referenceLabel').disabled=!['original','upload'].includes(mode)
 }
 function setDirty(){
    staged=true;allowed=false;invalidatePlate()
    if(model)after($('.mx-view'),visibleReading())
    if(mmr)after($('.mx-planes'),sliceReading(scan,mmr,{stale:true}))
    $('[data-edited]').textContent=t('设置已更改。请重新生成表面，再导出或比较。','Settings changed. Rebuild before comparison or export.')
    $$('[data-kind]').forEach(x=>x.disabled=true)
 }
 const current=()=>guard(!staged&&model,'请根据当前设置重新生成表面。','Rebuild using the current settings.')
 const fetchPart=(kind)=>ctx.api('reconstruct/download',{kind,...meta(),reviewed:allowed},true)
 async function build(){
    await initialize();const version=serial
    const cfg={token:scan.token,mode:val('method'),label:+val('label'),low:val('lo'),high:val('hi'),position:[...pos],keep:val('keep'),operation:val('operation'),iterations:+val('iterations')}
    const result=await ctx.api('reconstruct/build',cfg)
    if(version!==serial||!root.isConnected)return
    model=result;pre=false;staged=false;allowed=false;comparison=pair=null
    $('[data-edited]').textContent=t('已按上方设置重新生成。','Updated with current settings.')
    primary=readMesh(await (await fetchPart('mesh')).arrayBuffer(),model.geometry)
    view='current';pane=0
    scene.o.expand=0;Q('expand').value=0
    colors[0].visible=true;colors[0].alpha=1
    showScene()
 }
 async function layers(){
    current()
    let labels=scan.labels
    if(labels.length>12){
      labels=$$('[name="choose"]:checked').map(el=>+el.value)
      guard(labels.length&&labels.length<=12,'请选择 1–12 个标签。','Select 1–12 labels.')
    }
    if(!layerSet.length||layerSet.map(x=>x.label).join(',')!==labels.join(',')){
       await initialize()
       const buf=await ctx.api('reconstruct/layers',{...meta(),labels},true)
       layerSet=readLayers(await buf.arrayBuffer())
    }
    view='labels';showScene()
 }
 async function compare(){
   current()
   const source=val('reference'),tol=val('tolerance'),lb=Q('referenceLabel').disabled?'0':val('referenceLabel')
   guard(tol!==''&&+tol>=0&&Number.isFinite(+tol)&&Number.isInteger(+lb)&&+lb>=0,'请核对容差与标签。','Check tolerance and labels.')
   const file=Q('truth').files[0]||refmask
   if(source==='upload')guard(file&&file.size<=50*1024**2,'需导入不超过 50 MB 的 NIfTI 参考掩膜。','Supply a reference NIfTI up to 50 MB.')
   await initialize()
   const cfg={...meta(),source,tolerance:+tol,label:+lb}
   let data=cfg
   if(source==='upload'){
     const fd=data=new FormData();Object.entries(cfg).forEach(([k,v])=>fd.set(k,String(v)));fd.set('mask',file);refmask=file
   }
   const result=await ctx.api('reconstruct/compare',data)
   pair={source,label:+lb,tolerance:+tol};comparison=result
   modes('disagreement');panel();await drawSlices()
 }
 const dataTitle=()=>which==='cardiac'?source.creator+' '+source.citation+' '+source.license:which==='upload'?t('去标识化 NIfTI','De-identified NIfTI'):'PyRadiomics · '+which
 function record(){
    const {revision,...metrics}=model
    const c=comparison?{...comparison}:null;if(c)delete c.key
    return {source:dataTitle(),public_case:source||undefined,shape:scan.shape,spacing:scan.spacing,affine_ras:scan.affine,unit:scan.unit,
      image_sha256:scan.source_sha256,mask_sha256:scan.mask_sha256,metrics,reference_comparison:c,
      layer_labels:layerSet.map(v=>({label:v.label,source:nameOf(v.label),metrics:v.metrics})),presentation:{mode:view,settings:scene.o,colors,position:pos,window:[+val('lower'),+val('upper')],overlay:paintMode(),alpha:+val('alpha'),figure:graphic?.recipe||null},points:positions,
      methods:details().map(([u,k])=>k+' · '+u),warning:'Research and teaching only. Label geometry and visual agreement do not establish anatomical correctness.'}
 }
 const summary=()=>t('原始体素网格，0.5 等值面提取，外围补零。','Native grid, isosurface 0.5 with exterior padding.')+' '+unitName()+' · '+(view==='labels'?t('原始标签分层','Original labels'):t('当前分割','Current segmentation'))+(comparison&&paintMode()==='disagreement'?' · '+matchNote():'')
 async function plate(){
    current()
    guard(visible().length,'请先显示至少一个结构。','Show a structure first.')
    const preview=await obtainSlices(900),layout=val('layout'),cursor=Q('cursor').checked
    const svg=anatomyPlate({scene,scan,preview,visible:visible(),style:colors,layout,nameOf,cursor})
    const multi=layout==='combined',description=multi?t('a–c 为三个原始网格切面。d 为当前角度，e 沿 RAS +X 观察。','a–c show the native planes. d uses the current view and e uses RAS +X.'):t('同一掩膜从四个方向观察，按斜视、RAS +Y、+X、+Z 排列。','Four views of the same segmentation, oblique, RAS +Y, +X and +Z.')
    const surface=visibleReading({plain:true,layout,cap:description+' '+summary()})
    const cross=multi?sliceReading(scan,preview,{plain:true,cursor}):null
    const overview=cross?{...surface,title:t('三维结构与切面','Anatomy and source planes'),caption:surface.caption+' '+cross.caption,read:cross.read+' '+surface.read,conclusion:surface.conclusion+' '+cross.conclusion,limit:surface.limit+' '+cross.limit,evidence:[...surface.evidence,...cross.evidence]}:surface
    graphic={svg,recipe:{layout,cursor,view:JSON.parse(JSON.stringify(scene.o)),position:[...pos],overlay:preview.paint},title:overview.title,caption:overview.caption}
    $('[data-plate]').innerHTML=svg
    after($('[data-plate]'),figureGuide(cross?[overview,cross,surface]:surface,{overview:!!cross}))
    $$('[data-needplate]').forEach(el=>el.disabled=false)
 }
 function handoff(dest,figure){
    const label=figure.title,item=packageFigure(figure.svg,label,dataTitle(),figure.csv||'',figure.caption||'',snapshot(figure===graphic?$('[data-plate]+.rl-read'):$('[data-panels]')))
    if(dest==='figstudio')sendTo(dest,{figures:[item],title:label})
    else sendTo(dest,{...item,project:{title:label,methods:figure.caption||'',sources:dataTitle()}})
 }
 function chart(){
    if(pane===2)return {title:t('逐层体积与面积','Volume and area profiles'),svg:profilePlot(model.geometry,scan,axes),csv:profileCSV(model.geometry),caption:summary()}
    return {title:t('分割对比','Mask comparison'),svg:comparePlot(comparison,scan,axes),csv:compareCSV(comparison),caption:matchNote()}
 }
 const allMetrics=()=>geometryCSV([primary,...layerSet])
 const writeCSV=(name,text)=>save('Reconstruction-'+name+'.csv',text,'text/csv;charset=utf-8')
 async function exportData(el){
   const kind=el.dataset.kind
   current();guard(allowed,'请先复核影像及测量单位。','Review mask and spatial units first.')
   if(kind==='objects'||kind==='audit'){
      let assets={}
      if(kind==='objects'){
         guard(visible().length,'请先显示结构。','Make a layer visible first.')
         assets=asObj(visible(),colors)
      }else{
         assets={'geometry.csv':allMetrics(),'measurements.csv':mcsv(),'slices.csv':profileCSV(model.geometry),'profiles.svg':profilePlot(model.geometry,scan,axes)}
         if(comparison)Object.assign(assets,{'agreement.svg':comparePlot(comparison,scan,axes),'differences.csv':compareCSV(comparison)})
         if(graphic)assets['plate.svg']=graphic.svg
      }
      const hash=Object.fromEntries(await Promise.all(Object.entries(assets).map(async([k,v])=>[k,await sha(v)])))
      assets['manifest.json']=JSON.stringify({...record(),assets:hash},null,2)
      return save('Reconstruction-'+kind+'.zip',zip(assets),'application/zip')
   }
   await initialize()
   if(kind==='radiomics'){
      const image=await fetchPart('image'),mask=await fetchPart('mask')
      guard(image.size+mask.size<=50*1024**2,'文件超过 50 MB，请保存掩膜并配合原始影像导入。','Over 50 MB. Save the mask and use the original compressed volume.')
      const r=await import('./radiomics.js?v=76132d6224b2e7')
      r.receive([asFile(image,'case_image.nii.gz'),asFile(mask,'case_mask.nii.gz')]);ctx.go('radiomics');return
   }
   const data=await fetchPart(kind);save({slicer:'Slicer_ROI.zip',mask:'case_mask.nii.gz',stl:'surface_RAS.stl'}[kind],data)
 }
 function moveTo(k){
   const v=entries().find(x=>x.label===k)
   if(v)move(v.metrics.center_ijk)
 }
 const toPlane=k=>{
   const p=pos.slice();p[axes]=k;move(p);$('.mx-mpr').scrollIntoView({block:'start'})
 }
 root.oninput=e=>{
    const el=e.target,x=el.name,v=el.value
    if(el.hasAttribute('data-slide')){const pt=pos.slice();pt[+el.dataset.slide]=+v;return move(pt)}
    if(x==='cut'){const pt=pos.slice();pt[+val('clip')]=+v;return move(pt)}
    if(x==='opacity'||x==='color'){colors[el.dataset.key][x==='opacity'?'alpha':'color']=x==='opacity'?+v:v;syncScene();if(x==='color'||+v===0)queue();return}
    if(x==='expand')return syncScene()
    if(x==='alpha')queue()
 }
 root.onchange=async e=>{
    try{
       const el=e.target,x=el.name,k=el.dataset.key,v=el.value
       if(x==='source'){
          setSource()
          if(v!==which||v==='upload'){clear();$('[data-study]').replaceChildren();$('[data-credit]').replaceChildren()}
          if(v!=='upload')return action('正在载入','Loading',load)()
          return
       }
       if(x==='image'||x==='mask'){clear();$('[data-study]').replaceChildren();return}
       if(!scan)return
       if(['clip','reverse','wire','light'].includes(x))return syncScene()
       if(x==='vis'){colors[k].visible=el.checked;syncScene();return queue()}
       if(x==='opacity')return queue()
       if(['paint','lower','upper'].includes(x))return queue()
       if(x==='axis'){axes=+v;panel();return}
       if(x==='layout'||x==='cursor')return invalidatePlate()
       if(x==='reviewed'){
          if(staged){el.checked=false;current()}
          allowed=el.checked;$$('[data-kind]').forEach(b=>b.disabled=!allowed);return
       }
       if(['reference','referenceLabel','tolerance','truth'].includes(x)){
          if(x==='truth')refmask=el.files[0]||null
          refMode()
          pair={source:val('reference'),label:val('referenceLabel'),tolerance:val('tolerance')}
          if(comparison){comparison=null;modes('fill');panel();queue()}
       }
       if(['method','lo','hi','label','iterations','operation','keep'].includes(x)){setSeg();setDirty()}
    }catch(err){ctx.warn(err.message)}
 }
 useButtons(root,ctx,{
    open:action('读取三维影像','Loading volume',load),classic:async()=>{clear();await classic(main,ctx)},
    fit:()=>{scene.fit();invalidatePlate()},zoom:el=>{scene.zoom(scene.o.zoom*(+el.dataset.z));invalidatePlate()},
    camera:el=>{scene.change(el.dataset.k);invalidatePlate()},focus:el=>moveTo(+el.dataset.key),
    layers:action('提取各结构网格','Extracting labelled surfaces',layers),
    merged:()=>{current();view='current';showScene()},
    show:()=>{for(const a of entries()){colors[a.label].visible=true;colors[a.label].alpha=1}renderLayers();syncScene();queue()},
    single:()=>{
       const k=mmr?.label
       guard(view==='labels'&&layerSet.some(a=>a.label===k),'先在多标签切面中点击一个结构。','Click inside a visible source label first.')
       for(const a of layerSet){colors[a.label].visible=a.label===k;colors[a.label].alpha=1}
       renderLayers();syncScene();queue()
    },
    theme:()=>{theme=(theme+1)%3;const p=colorSet(theme);entries().forEach((a,i)=>colors[a.label].color=p[i%p.length]);renderLayers();syncScene();queue()},
    auto:()=>{Q('lower').value=scan.window[0];Q('upper').value=scan.window[1];queue()},
    origin:()=>move(scan.center),
    tab:el=>navigate(+el.dataset.i),
    build:action('重建表面并核对拓扑','Reconstructing and checking topology',build),
    largest:()=>toPlane(model.geometry.profiles[axes].index),peak:()=>toPlane(comparison.profiles[axes].peak),
    difference:()=>{modes('disagreement');queue();$('.mx-mpr').scrollIntoView({block:'start'})},
    compare:action('计算表面距离与逐层差异','Computing surface distances',compare),
    pin:()=>{
       guard(positions.length<26,'一次最多标记 26 个点。','Mark up to 26 points.')
       guard(!positions.length||positions.at(-1).some((x,j)=>x!==pos[j]),'请先选择另一位置。','Choose a different point.')
       positions.push([...pos]);measures()
    },point:el=>move(positions[+el.dataset.i]),undo:()=>{positions.pop();measures()},remove:()=>{positions=[];measures()},
    points:()=>writeCSV('landmarks',mcsv()),geomcsv:()=>writeCSV('geometry',allMetrics()),profcsv:()=>writeCSV('slices',profileCSV(model.geometry)),compcsv:()=>writeCSV('disagreement',compareCSV(comparison)),
    compjson:()=>save('surface-comparison.json',JSON.stringify({unit:scan.unit,comparison:record().reference_comparison},null,2),'application/json'),
    chart:()=>save('Reconstruction-plot.svg',chart().svg,'image/svg+xml'),plotstudio:()=>handoff('figstudio',chart()),plotposter:()=>handoff('poster',chart()),
    plate:action('渲染多视角图版','Rendering plate',plate),plateSvg:()=>save('Reconstruction-plate.svg',graphic.svg,'image/svg+xml'),
    platePng:action('输出 600 ppi','Rendering at 600 ppi',async()=>save('Reconstruction-plate.png',await asPNG(graphic.svg,4323),'image/png')),
    sendFig:()=>handoff('figstudio',graphic),sendPoster:()=>handoff('poster',graphic),
    export:action('生成研究文件','Preparing research files',exportData)
 })
 function start(){
    root.innerHTML=pageHeader();Q('source').value=which;setSource()
 }
 listenWhileMounted(root,()=>{
    if(!scan){start();return}
    const q=scan,cur=pane,marks=positions.slice(),prior={...scene.o},mode=paintMode()
    const props=Array.from(root.querySelectorAll('input:not([type=file]),select')).filter(u=>!!u.name&&u.name!=='source').map(el=>[el.name,el.value,el.checked])
    start();credit();mainLayout()
    for(const [k,v,on] of props)if(Q(k)&&!['vis','opacity','color','choose'].includes(k)){Q(k).value=v;if(Q(k).type==='checkbox')Q(k).checked=on}
    Object.assign(scene.o,prior)
    pane=cur;positions=marks
    if(model){showScene(false);modes(mode);setSeg();queue()}else{panel();drawSlices()}
 })
 listenWhileMounted(root,()=>{if(scan&&[2,3].includes(pane))panel()},'lab-palette')
 start()
 try{await load()}catch(e){ctx.warn(e.message);$('[data-study]').innerHTML=`<div class="lx-warning">${h(e.message)}</div>`}
}





