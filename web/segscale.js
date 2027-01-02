import {h,t,field,area,select,table,save,zip,csv,styleSheet,useButtons,listenWhileMounted} from './labkit.mjs?v=e0e05098b7eaa4'
import {control as b,hint,stats,flag,artSection,artButtons,optionsChanged,sources,artPackage} from './analysis-plate.mjs?v=e0e05098b7eaa4'
import {decode,records} from './biomed-art.mjs?v=e0e05098b7eaa4'
import {dec,figureGuide,readNote} from './figure-reading.mjs?v=e0e05098b7eaa4'
import {links,methods,segFigure,batchFigure} from './seg-figure.mjs?v=e0e05098b7eaa4'
import {normalized,jobFiles,rawPrediction,identifier,resultFiles,batchPayload,batchExample,publicBus} from './seg-exchange.mjs?v=e0e05098b7eaa4'
const grid=(x,n=2)=>`<div class="lx-grid" style="--n:${n}">${x}</div>`
const buttons=x=>`<div class="lx-controls">${x}</div>`
const numeric=(name,label,value,a,b,step=1)=>field(name,label,value,`type="number" min="${a}" max="${b}" step="${step}"`)
const choose=(k,label,filter='.tif,.tiff,.png',multiple=false)=>`<label class="lx-field"><span>${label}</span><input type="file" name="file_${k}" accept="${filter}" ${multiple?'multiple':''}></label>`
const clean=()=>({sx:'',sy:'',tol:2,radius:8,steps:3,level:-1,side:'dark',roi:null,seeds:[],rings:[],draft:[],edited:false})
export async function mount(main,ctx){
 styleSheet();styleSheet('clinical-art')
 main.innerHTML='<div class="lx sgapp" translate="no"></div>'
 const el=main.firstChild,$=key=>el.querySelector(key)
 let src=null,out=null,job=null,fig=null,o=clean(),tool='box',zoom=100,overlay='comparison',opacity=.88,trail=[],busy=false,files={},mode='field',batch=null,predText='',pending='',target='',modality='ultrasound',preview='',drag=null
 const v={layout:'journal'}
 const name=()=>mode==='batch'?'ResearchLab-cases':'ResearchLab-'+(out?.method||'mask')+'-'+(src?.pixel_sha||'').slice(0,10)
 const focus=s=>$(s)?.scrollIntoView?.({behavior:'smooth',block:'start'})
 const task=async(l,fn)=>{if(busy)return;busy=true;try{await ctx.work(l,fn)}finally{busy=false}}
 const close=async()=>{if(src?.token)try{await ctx.api('segscale/close',{token:src.token})}catch{}}
 const refresh=()=>{out=null;fig=null;pending=t('标注或参数已经修改，重新计算后再导出。','Edits pending. Recompute before exporting.')}
 const clearDraft=()=>{drag=null;o.draft=[]}
 function physical(){
    if((o.sx==='')!==(o.sy===''))throw Error(t('提供两个方向的间距或同时留空。','Enter both spacings or leave both blank.'))
    return {spacing:o.sx===''?null:[Number(o.sx),Number(o.sy)],tol:Number(o.tol)}
 }
 async function evaluate(spec){
    if(!src)throw Error(t('先导入二维图像。','Open an image first.'))
    if(o.draft.length)throw Error(t('先闭合或撤销当前轮廓。','Close or undo the current ring.'))
    const input={...spec,...physical()},ans=await ctx.api('segscale/run',{token:src.token,...input})
    if(!el.isConnected)return
    out=ans;job=input;pending=''
    o.rings=ans.rings.map(r=>r.map(a=>a.slice()));o.edited=false
    overlay='comparison';v.layout='journal'
    trail.push({run:trail.length+1,method:out.method,sha:out.mask_hash,vertices:out.vertices,area:out.area,dice:out.scores?.dice,ious:out.scores?.iou,parent:spec.parent||null})
    render()
    focus('[data-seg-result]')
 }
 const run=job=>task(t('还原轮廓并评估','Restoring and assessing masks'),()=>evaluate(job))
 const runBox=()=>({method:'grabcut',roi:o.roi,seeds:o.seeds,steps:o.steps})
 async function load(demo,go=false){
    const form=new FormData()
    if(demo)for(const [k,n] of [['image','source.png'],['truth','ref.png']])form.append(k,await (await publicBus(n)).blob(),n)
    else{
      if(!files.image)throw Error(t('请选择二维影像。','Select a 2D image.'))
      for(const k of ['image','truth','valid','external'])if(files[k])form.append(k,files[k],files[k].name)
    }
    const result=await ctx.api('segscale/open',form)
    await close();src={...result,demo};o=clean();clearDraft();out=job=fig=null;trail=[];predText=pending='';tool='box';zoom=100
    target=demo?'Segment the lesion in this breast ultrasound image.':'';modality=demo?'ultrasound':'unknown'
    if(demo){o.roi=[290,215,215,134];o.seeds=[[407,285,10,1],[360,291,6,1],[440,297,7,1]]}
    render()
    if(go)await evaluate(runBox())
    else focus('[data-seg-edit]')
 }
 const head=()=>`<div class="lx-head"><div><a href="#home">← ${t('工具库','All tools')}</a>
 <h1>${t('二维医学分割与复核','2D medical segmentation')}</h1><p>${t('兼容 SegScale 轮廓格式。框选、标记、掩膜还原和评分在本页运行，权重推理通过独立 GPU 任务包完成。','SegScale-compatible contours. Annotate, restore masks and score in this tab. Checkpoint inference uses a separate GPU job.')}</p></div>
 ${buttons(b('field',t('单图复核','Single field'),mode==='field')+b('cases',t('病例批量评价','Case evaluation'),mode==='batch'))}</div>`
 function loader(){
   return `<details data-id="load" class="lx-panel" ${src?'':'open'}><summary>01　${t('原图与评价区域','Source and scoring region')}</summary>
   <div class="sgbox"><div>${grid(choose('image',t('二维图像（必选）','2D image (required)'),'.png,.tif,.tiff,.jpg,.jpeg')+choose('truth',t('参考掩膜','Reference mask'))+choose('valid',t('有效标注区','Valid mask'))+choose('external',t('待评估掩膜','Predicted mask')))}
   <p>${t('导入已去标识化并完成窗宽窗位设置的二维图像。单帧最多 420 万像素。掩膜须与原图同尺寸，单通道 0/1 或 0/255。局部标注以有效区内的像素为准。','Use a de-identified, windowed image up to 4.2 MP. Aligned masks must be single-channel 0/1 or 0/255. Partial labels are assessed only within valid pixels.')}</p>
   ${buttons(b('open',t('导入图像','Open field'),true)+(src?b('release',t('释放当前图像','Release image')):''))}</div>
   <aside><img alt="BUS-UCLM · ALWI_005" src="${new URL('./samples/bus-source.png',import.meta.url)}"><h3>BUS-UCLM · ALWI_005</h3>
   <p>${t('公开乳腺超声示例，含二值参考。预设矩形和三个前景点仅用于演示 GrabCut。','Public breast ultrasound with a reference mask. An example rectangle and three foreground points demonstrate GrabCut.')}</p>
   ${buttons(b('example',t('运行 GrabCut 示例','Run GrabCut demo'),true)+b('source',t('只载入原图与参考','Load source and reference')))}</aside></div></details>`
 }
 function svgInk(){
   if(!src)return ''
   const [height,width]=src.shape,unit=Math.max(1,width/520)
   const toXY=p=>[Math.min(width-1,p[0]*width/1000),Math.min(height-1,p[1]*height/1000)]
   const rings=o.rings.map(r=>r.map(toXY))
   let x=''
   const showGraph=['box','fg','bg'].includes(tool)
   if(o.roi&&showGraph){
      const [i,j,w,h]=o.roi
      x+=`<rect x="${i}" y="${j}" width="${w}" height="${h}" stroke="#fbc560" fill="none" stroke-width="${unit*1.4}" stroke-dasharray="${unit*4} ${unit*3}"/>`
      x+=o.seeds.map(([a,b,r,s])=>`<circle cx="${a}" cy="${b}" r="${r}" stroke="#ffffff" stroke-width="${unit*.9}" fill="${s?'#2785da':'#ca4e48'}" fill-opacity=".8"/>`).join('')
   }
   if(!out||['ring','move'].includes(tool)){
      const path=rings.filter(r=>r.length).map(r=>'M'+r.map(p=>p.join(',')).join(' L')+' Z').join(' ')
      if(path)x+=`<path d="${path}" fill="#5ca8ff" fill-opacity=".16" fill-rule="evenodd" stroke="#70d9ff" stroke-width="${1.35*unit}"/>`
      if(tool==='move'&&rings.reduce((a,r)=>a+r.length,0)<=1500)x+=rings.map((ring,i)=>ring.map(([a,b],j)=>`<circle cx="${a}" cy="${b}" r="${unit*2.8}" fill="#f7bb38" stroke="#0d2846" stroke-width="${.48*unit}"/>`).join('')).join('')
   }
   if(o.draft.length){
      const pts=o.draft.map(toXY)
      x+=`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" stroke="#ffb652" stroke-width="${1.5*unit}" fill="none"/>`+pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="${unit*3}" fill="#ffb652"/>`).join('')
   }
   return x
 }
 function paint(){const svg=$('[data-canvas]');if(svg)svg.innerHTML=svgInk()}
 function editor(){
   const [height,width]=src.shape
   const names=[['look',t('查看','Inspect')],['box',t('框选','Box')],['fg',t('前景点','Foreground')],['bg',t('背景点','Background')],['ring',t('画轮廓','Polygon')],['move',t('移动顶点','Move vertex')]]
   let extra=out?figureGuide(readNote(t('交互复核','Interactive review'),t('原始输入、轮廓或误差图层在同一坐标系显示。','Source, boundary and difference layers share image coordinates.'),methods(t)[out.method]+' · '+out.area+' px² · '+out.vertices+' '+t('顶点','vertices'),out.scores?t(`有效区 Dice 为 ${dec(out.scores.dice)}，切换边界图层可复查偏差。`,`Dice ${dec(out.scores.dice)} in the scoring domain. Inspect both boundaries.`):t('没有参考，不能估计分割准确度。','No reference. Accuracy is unknown.'),out.method==='reference'?t('由参考还原，不属于独立预测。','Reference conversion, no independent prediction.'):t('本页未运行 SegScale 权重推理。','SegScale checkpoint inference did not run in this tab.')),{closed:true}):''
   return `<section data-seg-edit class="lx-panel"><div class="lx-between"><h2>02　${t('标注与边界复核','Edit and review')}</h2><small>${width} × ${height} px · OpenCV ${h(src.cv)}</small></div>
   <div class="sgbox"><div>
   ${buttons(names.map(([k,l])=>b('tool',l,k===tool,`data-key="${k}" aria-pressed="${tool===k}"`)).join(''))}
   <div class="sgscroll"><div style="width:${zoom}%;aspect-ratio:${width}/${height}" class="sgfield">
   <img draggable="false" src="${src.image}">
   ${out&&overlay!=='off'?`<img data-over src="${out[overlay]}" style="opacity:${opacity}">`:''}
   <svg data-canvas class="${tool==='look'?'':'sg-active'}" aria-label="${t('轮廓编辑','Contour editor')}" viewBox="0 0 ${width} ${height}">${svgInk()}</svg></div></div>
   <div class="sgcontrols">${select('zoom',t('缩放','Zoom'),[100,150,200,300,400].map(i=>[i,i+'%']),zoom)}
   ${out?select('overlay',t('图层','Layer'),[['comparison',t('误差与前景','Errors and mask')],['outlines',t('边界','Outlines')],['mask',t('二值结果','Binary')],['off',t('仅原图','Source')]],overlay)+numeric('opacity',t('透明叠加','Opacity'),opacity,0,1,.05):numeric('radius',t('点半径 px','Radius px'),o.radius,1,60)}<small data-cursor></small></div>
   ${buttons(b('finish',t('闭合轮廓','Close ring'))+b('back',t('撤销顶点或种子','Undo point'))+b('remove',t('移除末轮廓','Remove last ring'))+b('empty',t('清除标注','Clear edits')))}
   <p>${t('拖动绘制矩形。框内点击放置前景点，也可补充背景点。多边形逐点闭合，嵌套轮廓按奇偶规则形成孔洞。移动顶点后须重新评估。','Drag a rectangle. Add foreground points inside it and mark background as needed. Close polygons one at a time. Nested contours use even–odd fill. Re-evaluate after editing.')}</p>${extra}
   </div><div>
   <h3>${t('分割与评价方式','Methods')}</h3>
   ${grid(numeric('sx',t('横向 mm/px','X mm/px'),o.sx,.000001,99999,'any')+numeric('sy',t('纵向 mm/px','Y mm/px'),o.sy,.000001,99999,'any')+numeric('tol',t('边界容差','Boundary tolerance'),o.tol,.00001,99999,'any')+numeric('steps',t('GrabCut 迭代','GrabCut iterations'),o.steps,1,8))}
   <p>${t('未填写间距时，边界容差和距离采用像素。有标定时采用 mm。','Tolerance and distances use pixels unless both spacing values are supplied in mm.')}</p>
   ${buttons(b('grab',t('运行 GrabCut','Run GrabCut'),true)+b('manual',t('评估当前轮廓','Assess polygons'))+(src.external_sha?b('binary',t('评估外部掩膜','Score mask')):'')+(src.truth?b('roundtrip',t('检查参考转换','Test round trip')):''))}
   <details data-id="threshold"><summary>${t('灰度阈值','Intensity threshold')}</summary>
   ${grid(numeric('level',t('阈值 · −1 为 Otsu','Level · −1 for Otsu'),o.level,-1,255)+select('side',t('前景','Foreground'),[['bright',t('亮区','Bright')],['dark',t('暗区','Dark')]],o.side))}
   ${buttons(b('level',t('执行阈值分割','Apply threshold')))}</details>
   <details data-id="predict"><summary>${t('导入预测或轮廓','Import prediction or polygons')}</summary>
   ${choose('result','predictions.jsonl / polygons.json','.json,.jsonl,.txt')}
   ${area('predText',t('单条记录或整数轮廓 JSON','One record or integer polygon JSON'),predText,3,'maxlength="4000000"')}
   <p>${t('坐标为 1–1000 整数，顺序为 x、y。纯轮廓作为外部输入，缺少推理状态。截断结果只进入失败统计。','Use integer [x,y] pairs in 1–1000. Raw polygons have no inference provenance. Truncations count only in batch failures.')}</p>
   ${buttons(b('read',t('校验并还原','Validate and restore'),true))}</details>
   <div data-edit-status>${pending?hint(pending,true):''}</div></div></div></section>`
 }

 function gpu(){
    const modalities=['ultrasound','CT','MRI','X-ray','histology','unknown']
    return `<section class="lx-panel"><div class="lx-between"><h2>${t('SegScale 推理任务','SegScale inference job')}</h2><small>Linux · NVIDIA · vLLM</small></div>
    ${grid(select('modality',t('模态','Modality'),modalities.map(z=>[z,z]),modality)+field('target',t('目标描述','Target description'),target,'maxlength="640"'))}
    <p>${t('任务包仅附当前 RGB 图像、文本和程序，不含参考掩膜、权重或患者元数据。图像中烧录的信息仍可能存在，请自行复查。网页不会把图像提交到外部服务。','The job contains the RGB field, prompt and scripts, excluding reference masks, checkpoint and file metadata. Check for identifying pixels. The page never submits your images to an external service.')}</p>
    ${buttons(b('job',t('导出 GPU 任务包','Export GPU job')+' ↓',true))}
    <details data-id="job"><summary>${t('版本、运行与回传','Versions, execution and return')}</summary>
    <p>${t('包内含上游程序、许可及文件校验。GPU 环境检查通过后，可使用已有授权权重，或按说明下载固定版本。推理可能产生算力费用。完成后导回 predictions.jsonl。','The bundle includes upstream code, licence and checksums. Use authorized weights or follow instructions to fetch the pinned revision. GPU compute can cost money. Import predictions.jsonl on completion.')}</p>
    <p>${t('程序版本','Code')}　${h(src.code)}<br>${t('权重版本','Weights')}　${h(src.weights)}<br>${t('本次任务','Job')}　${identifier(src)}</p></details></section>`
 }
 function result(){
   const s=out.scores
   fig=segFigure(src,out,v)
   return `<section data-seg-result class="lx-panel"><div class="lx-between"><h2>03　${t('评价结果','Segmentation results')}</h2><strong>${methods(t)[out.method]}</strong></div>
   ${stats([[t('前景像素','Mask pixels'),out.area],[t('轮廓数','Rings'),out.rings.length],['Dice',dec(s?.dice)],['IoU',dec(s?.iou)]])}
   ${hint(fig.reading.opts.warning,true)}${job.unverified?hint(t('记录编号未与本页任务匹配，请核验输入对应关系。','Job ID not verified. Check that the result belongs to this image.'),true):''}
   ${out.tiny_rings?hint(t('存在不足三个点的退化轮廓，请检查。','Some rings contain fewer than three vertices. Review them.'),true):''}
   ${buttons(b('package',t('图版、轮廓与记录','Figure, polygons and log')+' ↓',true)+b('mask','PNG ↓')+b('rings','JSON ↓'))}
   <details data-id="trail"><summary>${t('查看修订记录','Review history')}</summary>
   ${table(['#',t('方法','Method'),'px²','Dice','IoU','SHA-256'],trail.map(z=>[z.run,methods(t)[z.method],z.area,dec(z.dice),dec(z.ious),z.sha.slice(0,14)]))}
   <p>${t('记录区分自动分割、外部输入、人工修订与参考轮廓还原。','The log distinguishes algorithmic output, external inputs, manual revisions and reference conversions.')}</p></details></section>${artSection(fig,v,out.inset?flag('view_fullField',t('边界与误差显示全视野','Full field for outlines and errors'),!!v.fullField):'')}`
 }
 function cases(){
    if(batch)fig=batchFigure(batch,v)
    return `<section class="lx-panel"><h2>${t('按患者等权评价','Patient-level evaluation')}</h2>
    <p>${t('病例表填 id、case、truth 和可选 valid 列。id 对应预测编号，case 为病例编号，truth 和 valid 对应掩膜文件名。掩膜须为二值且与源图对齐。','Supply id, case, truth and optional valid columns. Match id to predictions, case to patient and truth and valid to binary mask file names. Labels must be aligned to the source.')}</p>
    ${grid(choose('table',t('病例表','Case CSV'),'.csv,.tsv')+choose('records',t('预测记录','Predictions'),'.jsonl,.txt')+choose('maps',t('参考与有效区掩膜','Reference and valid masks'),'.png,.tif,.tiff',true),3)}
    ${buttons(b('batch',t('批量评分','Score cases'),true)+b('batchfile',t('下载格式示例','Format example')+' ↓'))}
    ${hint(t('截断、缺失、格式错误或未正常结束的预测保留为 0 分。双方均空按官方重合规则记 1，须单独报告空掩膜。每批限 500 项、4000 万像素。','Missing, malformed, unfinished and truncated predictions remain at zero. Empty pairs score 1 by convention. Report empty references separately. Limit 500 records and 40 MP.'))}
    ${batch?stats([[t('病例','Cases'),batch.cases],[t('无效记录','Invalid'),batch.invalid],[t('缺少预测','Missing'),batch.missing],[t('空参考','Empty labels'),batch.items.filter(q=>q.empty_reference).length]])+buttons(b('batchpack',t('下载完整评价','Download evaluation')+' ↓',true))+table(['ID',t('病例','Case'),'Dice','IoU',t('有效','Valid'),t('空参考','Empty')],batch.items.slice(0,40).map(q=>[q.id,q.case,dec(q.dice),dec(q.iou),q.valid?'✓':'—',q.empty_reference?'✓':'—'])):''}
    </section>${batch?artSection(fig,v):''}`
 }
 function render(){
    if(!el.isConnected)return
    const opened=[...el.querySelectorAll('[data-id][open]')].map(x=>x.dataset.id).filter(q=>q!=='load')
    el.innerHTML=head()+(mode==='field'?loader()+(src?editor()+(out?result():'')+gpu():''):cases())+hint(t('研究用途。请勿将分割或分数作为临床诊断依据。','For research use. Masks and scores are not clinical diagnoses.'))+sources(links)
    opened.forEach(k=>{if($('[data-id="'+k+'"]'))$('[data-id="'+k+'"]').open=true})
    wire()
 }
 function wipe(){
    refresh()
    $('[data-seg-result]')?.remove();$('.ap-plate')?.remove()
    $('[data-over]')?.remove();$('.sgbox .rl-read')?.remove()
    if($('[data-edit-status]'))$('[data-edit-status]').innerHTML=hint(pending,true)
 }
 function wire(){
    const svg=$('[data-canvas]')
    if(!svg)return
    const [height,width]=src.shape
    const position=e=>{
       const r=svg.getBoundingClientRect()
       return [Math.min(width-1,Math.max(0,Math.round(width*(e.clientX-r.left)/r.width))),Math.min(height-1,Math.max(0,Math.round(height*(e.clientY-r.top)/r.height)))]
    }
    svg.onpointerdown=e=>{
       if(busy||e.button>0||tool==='look')return
       const [x,y]=position(e)
       e.preventDefault()
       if(tool==='box'){
          drag={x,y};o.roi=null;o.seeds=[]
       }else if(tool==='fg'||tool==='bg'){
          if(!o.roi){ctx.warn(t('先拖出矩形。','Draw a box first.'));return}
          o.seeds.push([x,y,+o.radius,tool==='fg'?1:0])
       }else if(tool==='ring'){
          o.draft.push(normalized(src,x,y))
       }else if(tool==='move'){
          let near=Math.max(8,16*width/svg.getBoundingClientRect().width)
          o.rings.forEach((ring,j)=>ring.forEach(([u,v],k)=>{const d=Math.hypot(u*width/1000-x,v*height/1000-y);if(d<near){near=d;drag={j,k}}}))
          if(!drag)return
       }
       if(drag)svg.setPointerCapture?.(e.pointerId)
       wipe();paint()
    }
    svg.onpointermove=e=>{
       const [x,y]=position(e);$('[data-cursor]').textContent=x+', '+y+' px'
       if(!drag)return
       if(tool==='box')o.roi=[Math.min(drag.x,x),Math.min(drag.y,y),Math.abs(x-drag.x)+1,Math.abs(y-drag.y)+1]
       if(tool==='move'){o.rings[drag.j][drag.k]=normalized(src,x,y);o.edited=true}
       paint()
    }
    svg.onpointerup=svg.onpointercancel=()=>{drag=null}
 }
 function switchTab(m){mode=m;v.layout='journal';render()}
 el.oninput=e=>{
    const a=e.target
    if(a.name==='target')target=a.value
    if(a.name==='predText')predText=a.value
    if(a.name==='opacity'){opacity=Math.max(0,Math.min(1,+a.value));if($('[data-over]'))$('[data-over]').style.opacity=opacity}
 }
 el.onchange=async e=>{
    const a=e.target,k=a.name||''
    try{
      if(optionsChanged(a,v)){render();return}
      if(k.startsWith('file_')){
         const name=k.slice(5)
         if(name==='result'&&a.files?.[0]){
            if(a.files[0].size>4000000)throw Error(t('预测文件过大。','Large prediction file.'))
            predText=await a.files[0].text();$('[name=predText]').value=predText
         }else{
            files[name]=name==='maps'?[...a.files]:a.files?.[0]
            if(['table','maps','records'].includes(name)&&batch){batch=null;fig=null;render()}
         }
         return
      }
      if(k==='modality'){modality=a.value;return}
      if(k==='overlay'||k==='zoom'){if(k==='overlay')overlay=a.value;else zoom=+a.value;render();return}
      if(['sx','sy','tol','radius','steps','level','side'].includes(k)){
         o[k]=a.value!==''&&a.type==='number'?+a.value:a.value
         if(['sx','sy','tol'].includes(k)&&out)wipe()
      }
    }catch(err){ctx.warn(err.message)}
 }
 useButtons(el,ctx,{...artButtons(ctx,()=>fig,name,()=>mode==='batch'?'SegScale · case-level':src?.demo?'BUS-UCLM':'ResearchLab'),
    field:()=>switchTab('field'),cases:()=>switchTab('batch'),open:()=>task(t('载入二维图像','Opening image'),()=>load(false)),
    source:()=>task(t('读取公开数据','Loading public data'),()=>load(true)),
    example:()=>task(t('运行公开超声示例','Running ultrasound demonstration'),()=>load(true,true)),
    release:async()=>{await close();src=out=job=fig=null;files={};render()},
    tool:a=>{tool=a.dataset.key;render()},
    finish:()=>{if(o.draft.length<3)throw Error(t('至少放置 3 个顶点。','Place at least 3 vertices.'));o.rings.push(o.draft);o.edited=!!job;clearDraft();wipe();paint()},
    back:()=>{if(o.draft.length)o.draft.pop();else o.seeds.pop();wipe();paint()},
    remove:()=>{o.rings.pop();o.edited=!!job;wipe();paint()},
    empty:()=>{o.roi=null;o.seeds=[];o.rings=[];clearDraft();o.edited=!!job;wipe();paint()},
    grab:()=>run(runBox()),level:()=>run({method:'threshold',side:o.side,level:o.level}),
    binary:()=>run({method:'binary'}),roundtrip:()=>run({method:'reference'}),
    manual:()=>{if(!o.rings.length)throw Error(t('先绘制或导入轮廓。','Draw or import contours first.'));return run({method:job?'edited':'manual',text:JSON.stringify(o.rings),parent:trail.at(-1)?.sha})},
    read:()=>run(rawPrediction(predText.trim(),src)),
    job:()=>task(t('组装 GPU 任务包','Building an inference job'),async()=>save(identifier(src)+'.zip',await jobFiles(src,target,modality),'application/zip')),
    package:()=>save(name()+'.zip',resultFiles(src,out,fig,job,trail),'application/zip'),
    mask:()=>save(name()+'.png',decode(out.mask),'image/png'),
    rings:()=>save(name()+'-rings.json',JSON.stringify(out.rings),'application/json'),
    batchfile:()=>save('segscale-format.zip',batchExample(),'application/zip'),
    batch:()=>task(t('按病例评分与重抽样','Scoring and resampling cases'),async()=>{
       const {form,missing}=await batchPayload(files)
       batch={...await ctx.api('segscale/batch',form),missing};v.layout='journal';render();focus('.ap-plate')
    }),
    batchpack:()=>save('case-evaluation.zip',zip({...artPackage(fig),'scores.csv':csv(records(batch.items)),'evaluation.json':JSON.stringify(batch,null,2)}),'application/zip')
 })
 listenWhileMounted(el,render);listenWhileMounted(el,render,'lab-palette')
 window.addEventListener('hashchange',close,{once:true})
 render()
}

