import {snapshot} from './publishing-reading.mjs?v=76132d6224b2e7'
import {radLocal,after,cohortGuide,perturbGuide} from './research-reading.mjs?v=76132d6224b2e7'
import {styleSheet,t,english,h,n,csv,zip,save,asPNG,field,select,table,parseCSV,listenWhileMounted,useButtons,sha,slug} from './labkit.mjs?v=76132d6224b2e7'
import {sendTo,packageFigure} from './handoffs.mjs?v=76132d6224b2e7'
import {decode,coordinate,mapCSV,makeMap,localNames,mapProfiles,perturbChart,featureTags,heat,scatter,pca} from './radio-charts.mjs?v=76132d6224b2e7'
import {short,tick} from './atlas-chart.mjs?v=76132d6224b2e7'
const fLink=(url,label)=>`<a target="_blank" rel="noopener noreferrer" href="${url}">${h(label)} ↗</a>`
const refs=()=>[
 ['https://ibsi.radiomics.hevs.ch/','IBSI'],
 ['https://www.nature.com/articles/ncomms5006','Aerts et al. · Nature Communications'],
 ['https://pubmed.ncbi.nlm.nih.gov/30679599/','Zwanenburg et al. · Scientific Reports'],
 ['https://papers.miccai.org/miccai-2025/0957-Paper1910.html','MICCAI 2025 · MRI'],
 ['https://papers.miccai.org/miccai-2026/0211-Paper5911.html','MICCAI 2026 · CT']
]
const fileBase=new URL('./samples/tcia-mri.json',import.meta.url)
const metrics=list=>`<div class="lx-grid lx-counts rv-metrics" style="--n:${list.length}">${list.map(([key,value])=>`<div class="lx-stat"><small>${h(key)}</small><b>${h(value)}</b></div>`).join('')}</div>`
const btn=(act,title,c='',attrs='')=>`<button type="button" data-act="${act}" class="${c}" ${attrs}>${h(title)}</button>`
const xyAt=(ev,svg)=>{
 const pt=svg.createSVGPoint();pt.x=ev.clientX;pt.y=ev.clientY
 const p=pt.matrixTransform(svg.getScreenCTM().inverse())
 return [p.x,p.y]
}
const labelUnit=a=>({px:'px',mm:'mm',meter:'m',micron:'µm',unknown:t('单位未标','unit unspecified')}[a.unit]||a.unit)
const indexCode=(i)=>'IJK'[i]
const indicator=x=>`<span class="lx-chip">${h(x)}</span>`
const stamp=()=>(new Date()).toISOString()
const mapDefaults=()=>({axis:2,plane:0,radius:3,feature:'entropy',outline:'#FFB547',alpha:1,colormap:'slate',zoom:'detail',win:null})
const safeBatch=b=>{
  if(b.cases.length<5)throw Error(t('同一队列需要至少 5 例，本次影像仅用于单例展示。','Use at least five cases from the same cohort.'))
  return {matrix:csv([['case',...b.columns],...b.cases.map(c=>[c.id,...b.columns.map(k=>c.features[k])])]),name:t('本次提取','This batch'),fields:b.labels}
}
const copyPost=(src,params)=>{
 const form=new FormData()
 for(const [k,v] of src.entries())form.append(k,v)
 for(const [k,v] of Object.entries(params))form.set(k,''+v)
 return form
}
export function mountVisual(root,ctx,batch,src,notify,cache=null){
 styleSheet();styleSheet('radio-studio')
 const $=s=>root.querySelector(s),$$=s=>Array.from(root.querySelectorAll(s)),val=name=>$('[name="'+name+'"]')?.value
 let which=0,tab='map',seq=0,waiting=false,map=null,stability=null,settings=mapDefaults(),steps=2,locked=null,err='',active=null
 let cohort=null,dataset=null,selected=[],method='spearman',pair=[0,1],note='',point=null
 const c=()=>batch.cases[which]
 const selectCase=(i,sync=true)=>{
   if(!batch.cases[i]||i===which)return
   which=i;if(sync)notify(i)
   settings=mapDefaults();stability=map=null;point=locked=null
   if(tab==='cohort'||tab==='pca')tab='map'
   fetchView()
 }
 const cOptions=()=>batch.cases.map((v,i)=>[i,v.id])
 const tabs=()=>[['map',t('切片与特征图','Slice & feature maps')],['stable',t('边界敏感性','Sensitivity')],['cohort',t('队列相关与分布','Cohort & pairs')],['pca',t('主成分分析','PCA & loadings')]]
 const caseTab=()=>tab==='stable'||tab==='map'
 const present=()=>({map:!!map,stable:!!stability,cohort:!!cohort,pca:!!cohort})[tab]
 async function runLocal(job,done){
   const id=++seq
   err='';waiting=true;active=null;render()
   try{const value=await job();if(id===seq&&root.isConnected)done(value)}
   catch(e){if(id===seq)err=e.message}
   finally{if(id===seq&&root.isConnected){waiting=false;render()}}
 }
 function fetchView(){
   const a=c(),p={case:a.id,source:a.image_sha256,mask_sha:a.mask_sha256}
   if(tab==='map'){
      const {axis,plane,radius}=settings
      const cached=cache?.[a.id+axis],use=cached&&radius===cached.radius&&(!plane||plane===cached.plane)
      map=null
      return runLocal(()=>use?{...cached,cached:true}:ctx.api('radiomics/visual',copyPost(src,{...p,axis,plane,radius,task:'map'})),z=>{
          const dec=decode(z)
          if(dec.case!==a.id||dec.study[0]!==a.image_sha256||dec.study[1]!==a.mask_sha256)throw Error(t('影像来源已变化。','Source mismatch.'))
          map=dec;settings.axis=dec.axis;settings.plane=dec.plane
          if(!settings.win)settings.win=[...dec.window]
      })
   }
   if(tab==='stable'){
      stability=null
      return runLocal(()=>cache&&steps===2?{...cache[a.id+'s'],cached:true}:ctx.api('radiomics/visual',copyPost(src,{...p,steps,task:'stability'})),value=>{stability=value})
   }
   return runLocal(async()=>{
      if(!dataset){
         const res=await fetch(fileBase)
         if(!res.ok)throw Error(t('队列文件未正常载入。','Could not load cohort.'))
         const pub=await res.json()
         if(await sha(pub.matrix)!==pub.sha256)throw Error(t('队列校验未通过。','Table checksum failed.'))
         dataset={...pub,public:true}
         selected=Object.keys(pub.fields)
      }
      if(selected.length<2||selected.length>64)throw Error(t('请选择 2–64 个数值特征。','Choose 2–64 numeric features.'))
      return await ctx.api('radiomics/cohort',{text:dataset.matrix,method,fields:selected})
   },out=>{cohort=out;pair=[0,1];note=''})
 }
 function chooseData(v){
    cohort=null;err='';dataset=v;selected=Object.keys(v?.fields||{}).slice(0,64)
    if(v&&!v.public){++seq;waiting=false;note=t('核对特征列，排除结局、编号、日期及文本后再计算。','Check fields and exclude IDs, outcomes, dates and text, then run.');render()}
    else fetchView()
 }
 function jump(id){
    tab=id;err='';active=null;seq++;waiting=false
    if(present()||!caseTab()&&dataset&&!cohort&&note)render();else fetchView()
 }
 function sliceControls(a){
   const d3=c().shape.length===3
   return `<div class="rv-ctrl">
    ${d3?select('axis',t('数组法向','Plane normal'),[2,1,0].map(k=>[k,indexCode(k)+' · '+c().shape[k]+' '+t('层','slices')]),a.axis):indicator('2D')}
    ${select('feature',t('局部特征','Feature'),Object.entries(localNames()),settings.feature)}
    ${select('radius',t('邻域窗口','Kernel'),[1,2,3,4,5,7].map(r=>[r,(2*r+1)+' × '+(2*r+1)]),settings.radius)}
    ${select('zoom',t('显示范围','View'),[['detail',t('特征图放大','Map detail')],['all',t('三图同步放大','Zoom all')],['none',t('全视野','Full field')]],settings.zoom)}
   </div>
   ${d3?`<div class="rv-track">${btn('before','−','','aria-label="'+t('上一层','Previous slice')+'" '+(a.plane<=1?'disabled':''))}<label>${t('第','Slice')} <b data-counter>${a.plane}</b> / ${a.slices}<input name="slice" type="range" value="${a.plane}" min="1" max="${a.slices}" step="1"></label>${btn('after','+','','aria-label="'+t('下一层','Next slice')+'" '+(a.plane>=a.slices?'disabled':''))}${btn('max',t('最大 ROI 层','Largest ROI'))}</div>`:''}
   <div class="lx-chart rv-frame" data-map></div>
   <div class="rv-readout"><span data-voxel></span>${d3?`<div class="lx-controls">${a.axes.map(k=>btn('switch',t('定位到 ','Locate on ')+indexCode(k),'','data-axis="'+k+'" '+(!locked?'disabled':''))).join('')}${btn('unlock',t('解除定位','Unpin'))}</div>`:''}</div>
   <details class="rv-display"><summary>${t('显示窗、轮廓颜色、热图色带与透明度','Display window, outline, colour scale and opacity')}</summary>
    <div class="rv-ctrl">
      ${field('low',t('灰度下限','Window min'),Number(settings.win[0].toPrecision(7)),'type="number" step="any"')}
      ${field('high',t('灰度上限','Window max'),Number(settings.win[1].toPrecision(7)),'type="number" step="any"')}
      ${select('colormap',t('色带','Colour scale'),[['slate',t('靛青 · 琥珀','Indigo · amber')],['ocean',t('深海 · 象牙','Marine · ivory')],['fire',t('紫红 · 杏黄','Plum · apricot')]],settings.colormap)}
      ${field('outline',t('边界色','Outline'),settings.outline,'type="color"')}
    </div><div class="lx-controls"><label class="rv-alpha">${t('热图不透明度','Map opacity')} <input type="range" name="alpha" min=".05" max="1" step=".05" value="${settings.alpha}"></label>${btn('contrast',t('应用显示窗','Apply window'))}${btn('default',t('本层自动窗','Auto window'))}</div>
    <small>${t('只更改显示，保留原始测量。跨切片沿用当前显示窗。','Display only. Measurements use original signal. The window is held across slices.')}</small>
   </details>
   <div data-export></div>
   <div class="lx-grid lx-counts rv-metrics" style="--n:4" data-mm></div>
   <div class="lx-chart" data-profile></div>
   <div class="lx-note">
   ${t('ROI 内二维方窗，越界和掩膜外像素不参与计算。熵以整例 ROI 的最小和最大灰度等宽分为','In-plane square neighbourhoods exclude out-of-mask and out-of-bounds pixels. Entropy uses the full ROI range with')} ${a.bins} ${t('箱，采用 log₂。标准差分母为有效像素数。每层独立色标。','equal-width bins and log₂. SD uses the local count as denominator. Scales vary by slice.')}
   ${t('坐标为零起始数组索引，非解剖方位。切片序号从 1 开始。','Coordinates use zero-based array indices, independent of anatomical orientation. Slice numbers start at 1.')}
   ${a.spacing.map(x=>tick(x)).join(' × ')} ${labelUnit(a)}.
   ${a.stride>1?`<div class="lx-warning">${t('预览与导出坐标每','Display and CSV sample every')} ${a.stride} ${t('个像素采样，统计量按原网格计算。','pixels. Statistics use the native grid.')}</div>`:''}
   ${a.displayed===0?`<div class="lx-warning">${t('当前显示网格内无 ROI，请换层或裁剪复核。','No ROI on this display grid. Change slice or crop and verify.')}</div>`:''}
   </div>`
 }
 function readPoint(idx){
    const a=map,k=idx==null?null:a.idx[idx]
    const out=$('[data-voxel]')
    out.textContent=idx==null?t('悬停查看原始强度和局部读数。单击固定坐标。','Hover to read intensity and local values. Click to pin a coordinate.'):
      (locked?'●   ':'')+coordinate(a,idx).join(' · ')+'     |     '+t('强度 ','Signal ')+tick(a.raw[idx])+'     |     '+(k>=0?localNames()[settings.feature]+' '+tick(a.values[settings.feature][k])+'   n = '+a.values.count[k]:t('ROI 外','Outside ROI'))
    $$('[data-act="switch"]').forEach(el=>el.disabled=!locked)
    const layer=$('[data-map] svg');if(!layer)return
    layer.querySelectorAll('.rv-cross').forEach(el=>el.remove())
    if(idx!=null)for(const v of active.views){
       let x=idx%a.width-v.x0,y=Math.floor(idx/a.width)-v.y0
       if(x<0||x>=v.w||y<0||y>=v.z)continue
       const u=v.x+v.sw*(x+.5)/v.w,d=v.y+v.sh*(y+.5)/v.z
       const r=document.createElementNS('http://www.w3.org/2000/svg','path');r.setAttribute('class','rv-cross')
       r.setAttribute('d',`M${u-10} ${d}h7 m6 0h7 M${u} ${d-10}v7 m0 6v7`);r.setAttribute('stroke','#e6ffff');r.setAttribute('stroke-width','1.6')
       layer.append(r)
    }
 }
 function paintMap(){
    const a=map,f=a.features[settings.feature],main=makeMap(a,settings),width=2*a.radius+1
    const key=localNames()[settings.feature],title=t('ROI 局部特征图','ROI feature map')
    const info=`${key} · ${width} × ${width} · ${a.bins} ${t('箱','bins')} · ${a.slices>1?indexCode(a.axis)+' '+a.plane+'/'+a.slices:'2D'} · ${t('有效像素','ROI pixels')} ${a.roi_slice}`
    const profiles=mapProfiles(a,settings.feature)
    active={...main,title,info,kind:'map',other:{'profile.svg':profiles},details:{...settings,public_precomputed:!!a.cached,label:batch.config.label,spacing:a.spacing,unit:a.unit,stride:a.stride,study:a.study,plane:a.plane,roi_box:a.roi_box,flipped:a.flipped,
       distribution:Object.fromEntries(Object.entries(a.features).map(([k,{values,...s}])=>[k,s])),bins:a.bins,limits:a.limits,native:a.native},
       csv:()=>({'map.csv':mapCSV(a),'profile.csv':csv([['slice_1based','roi_pixels'],...a.profile.map((v,i)=>[i+1,v])])})}
    $('[data-map]').innerHTML=main.svg
    $('[data-profile]').innerHTML=profiles
    const [mapNote,profileNote]=radLocal(a,settings.feature,info)
    after($('[data-map]'),mapNote);after($('[data-profile]'),profileNote)
    $('[data-mm]').innerHTML=[[t('本层 ROI','Slice ROI'),a.roi_slice],[t('均值','Mean'),n(f?.mean)],[t('中位数','Median'),n(f?.q[1])],[t('P10 至 P90','P10 to P90'),f?n(f.q[0],2)+' – '+n(f.q[2],2):'—']].map(([u,q])=>`<div class="lx-stat"><small>${u}</small><b>${q}</b></div>`).join('')
    const svg=$('[data-map] svg')
    function mouse(ev,fix=false){
       if(locked&&!fix)return
       const [x,y]=xyAt(ev,svg)
       const v=main.views.find(q=>x>=q.x&&x<q.x+q.sw&&y>=q.y&&y<q.y+q.sh)
       if(!v)return
       const idx=v.x0+Math.floor((x-v.x)*v.w/v.sw)+(v.y0+Math.floor((y-v.y)*v.z/v.sh))*a.width
       if(fix){locked=coordinate(a,idx);point=idx}
       readPoint(idx)
    }
    svg.onpointermove=e=>mouse(e)
    svg.onclick=e=>mouse(e,true)
    svg.onpointerleave=()=>{if(!locked)readPoint(null)}
    readPoint(point)
    exportControls()
 }
 function renderStability(a){
    const title=t('边界与离散化敏感性','Sensitivity to mask and binning')
    const info=t('基于原始网格，按二维共边或三维共面的邻接关系逐步腐蚀、膨胀，并单独改变灰度箱数。每格为相对原特征绝对值的有符号百分比变化。','On the native grid, perturb face-connected neighbours by erosion or dilation. Vary the number of bins separately. Cells show signed changes as a percentage of the absolute reference value.')
    const cells=a.rows.flatMap(row=>Object.keys(a.original).map(k=>[row.name,k,a.original[k],row.features?.[k]??null,row.change?.[k],row.percent?.[k],row.roi_count,row.bins,row.dice,row.error]))
    active={svg:perturbChart(a),title,info,kind:'stability',details:{...a,study:[c().image_sha256,c().mask_sha256],unit:c().unit,label:batch.config.label},
     csv:()=>({'perturbations.csv':csv([['variant','feature','baseline','value','delta','percent_of_abs_baseline','pixels','bins','dice','error'],...cells])})}
    return `<div class="lx-between"><h3>${title}</h3>${select('steps',t('边界扰动','Boundary shift'),[[1,'±1'],[2,'±1, ±2']],steps)}</div>
     <p class="lx-note">${info}</p>
     <div class="lx-chart" data-stability>${active.svg}</div>${perturbGuide(a,info)}
     <div data-export></div>
     <div class="lx-note">${t('基准','Reference')} ${a.bins} ${t('箱，原始间距','bins. Native spacing')} ${a.spacing.map(tick).join(' × ')} ${labelUnit(c())}. ${t('步长是网格点数。各轴物理位移可能不同。近零分母不计算相对变化。此处不估计重测信度、ICC 或预测概率。','Steps are grid units. Physical displacement may differ by axis. Relative changes are omitted for near-zero denominators. This is not test–retest reliability, ICC or a prediction probability.')}</div>
     ${a.touches_edge?`<div class="lx-warning">${t('ROI 接触图像边缘，膨胀受视野限制。','ROI touches image borders. Dilation is limited by the field of view.')}</div>`:''}
     ${table([t('变体','Variant'),t('像素或体素数','Mask count'),t('分箱','Bins'),'Dice',t('质控','QC')],a.rows.map(x=>[x.name,x.roi_count,x.bins,n(x.dice,4),x.error||'✓']))}
     <details><summary>${t('逐项变化量','Absolute and relative changes')}</summary>${table([t('变体','Variant'),t('特征','Feature'),t('原始','Baseline'),t('扰动后','Perturbed'),'Δ','Δ / |ref| (%)'],cells.map(x=>[x[0],x[1],...x.slice(2,6).map(z=>n(z))]))}</details>`
 }
 function fileSettings(){
    const opts=dataset?Object.entries(dataset.fields):[]
    return `<div class="lx-controls rv-source">
    ${btn('public',t('TCIA 乳腺 MRI · 91 例','TCIA breast MRI · 91 cases'),'','aria-pressed="'+!!dataset?.public+'"')}
    ${btn('batch',t('当前提取','Use extraction')+' · '+batch.cases.length,'',batch.cases.length<5?'disabled':'')}
    <label class="lx-button rv-upload">${t('导入队列 CSV / TSV','Import CSV / TSV')}<input type="file" name="custom" accept=".csv,.tsv,.txt"></label>
    ${dataset?btn('csv',t('下载原始特征表','Download source matrix')):''}</div>
    <p class="lx-note">${t('首列为去标识化病例编号，每人一行。至少 5 条完整记录，最多 5,000 例。公开队列与上面的脑影像示例相互独立。','First column is a pseudonymous ID. One row per individual. Use 5–5,000 complete records. The public cohort is separate from the brain examples above.')}</p>
    ${dataset?`<div class="rv-dataset"><b>${h(dataset.name)}</b>${dataset.public?` · ${fLink(dataset.doi,'TCIA')} · ${fLink('https://creativecommons.org/licenses/by/3.0/','CC BY 3.0')}<br><small>${h(dataset.citation)} ${t('已用顺序号替换病灶名称，并缩短列名。保留原表数值和定义。','Lesion names replaced by sequential codes. Column labels shortened. Original values and definitions retained.')}</small>`:''}</div>
    <details class="rv-choices" ${cohort?'':'open'}><summary>${t('特征列与方法','Features and method')} · ${selected.length} / ${opts.length} · ${method==='pearson'?'Pearson':'Spearman'}</summary>
       <div class="lx-controls">${btn('all',t('全选前 64 列','Select first 64'))}${btn('none',t('清空选择','Clear selection'))}${select('method',t('相关方法','Coefficient'),[['spearman','Spearman'],['pearson','Pearson']],method)}</div>
       <div class="rv-columns">${opts.map(([key,name])=>`<label class="lx-check"><input type="checkbox" name="columns" value="${h(key)}" ${selected.includes(key)?'checked':''}><span><b>${h(key)}</b> ${name===key?'':h(name)}</span></label>`).join('')}</div>
       ${btn('recalc',t('按所选特征计算','Run selected features'),'lx-primary')}
    </details>`:''}
    ${note?`<div class="lx-info">${h(note)}</div>`:''}`
 }
 const tableNote=()=>t('仅采用所选列均完整的记录。去除常量列。每对特征计算双侧 t 近似检验，BH 校正覆盖本次全部唯一特征对。Spearman 近似在小样本或有大量并列值时可能不准确。不可据此在整个队列筛选预测变量再做验证。','Complete records across selected features only. Constant columns removed. Two-sided t approximation, BH correction over all unique pairs. Small samples and ties may affect Spearman P values. Any model selection must be confined to training folds.')
 function summaryCohort(r){
   const tags=featureTags(r)
   return metrics([[t('纳入','Included'),r.n+' / '+r.source_n],[t('有效特征','Features'),r.p],[t('特征对','Pairs'),r.pairs.length],['PC1 + PC2',n(100*(r.share[0]+r.share[1]),1)+'%']])+
   ((r.dropped.length||r.constant.length)?`<div class="lx-warning">${t('排除数据行号','Excluded data rows')} ${h(r.dropped.slice(0,22).join(', ')||'—')} · ${t('常数特征','Constant features')} ${h(r.constant.join(', ')||'—')}</div>`:'')+
   `<details><summary>${t('特征字典、均值和分位数','Feature dictionary and summaries')}</summary>${table([t('图中代号','Code'),t('字段','Field'),t('特征','Feature'),t('均值','Mean'),'SD','Q1','Q2','Q3'],r.names.map((k,i)=>[tags[i],k,dataset.fields[k]||k,n(r.mean[i]),n(r.sd[i]),...r.quartiles[i].slice(1,4).map(z=>n(z))]))}</details>`
 }
 function setCohortFig(r,svg,title,kind,other={}){
    const tags=featureTags(r),m=r.method==='spearman'?'Spearman':'Pearson',src=dataset
    const [i,j]=pair
    const info=kind==='pca'?t('特征按样本标准差标准化后做奇异值分解，前两轴累计解释','SVD after standardization by sample SD. Variance on PC1 and PC2')+' '+n(100*(r.share[0]+r.share[1]),2)+'%.':m+' · '+t('距离 1 − |r|，平均连接层次聚类，最优叶序。','Distance 1 − |r|, average linkage with optimal leaf ordering.')+' n = '+r.n+' · '+r.pairs.length+' '+t('对','pairs')
    active={svg,title,info,kind,other,source:src.citation||src.name,details:{type:kind,cohort:src.name,source:src.citation,licence:src.licence,changes:src.changes,original_sha256:src.file_sha256,
      text_trimmed_sha256:r.digest,method:r.method,n:r.n,p:r.p,n_input:r.source_n,selected,constant:r.constant,dropped:r.dropped,plot:[r.names[i],r.names[j]],tree:r.tree,order:r.order},
      csv:()=>({
         'features.csv':csv([['code','feature','description','mean','sample_sd','min','Q1','median','Q3','max'],...r.names.map((k,i)=>[tags[i],k,src.fields[k]||k,r.mean[i],r.sd[i],...r.quartiles[i]])]),
         'correlations.csv':csv([['feature_a','feature_b',m,'two_sided_p_approx','BH_q'],...r.pairs.map(([a,b,...z])=>[r.names[a],r.names[b],...z])]),
         'observations.csv':csv([['source_data_row',...r.names],...r.values.map((v,i)=>[r.complete_indices[i],...v])]),
         'scores.csv':csv([['source_data_row','PC1','PC2'],...r.scores.map((a,i)=>[r.complete_indices[i],...a])]),
         'eigenvectors.csv':csv([['feature','PC1','PC2'],...r.loadings.map((a,i)=>[r.names[i],...a])]),
         'variance.csv':csv([['PC','eigenvalue','share'],...r.share.map((s,i)=>[i+1,r.eigen[i],s])])
      })}
 }
 function orderPair(a,b){
    if(a===b)b=(a+1)%cohort.p
    pair=[a,b];paintPair()
 }
 function paintPair(){
    const r=cohort,[x,y]=pair,tag=featureTags(r)
    let opts=r.names.map((k,i)=>[i,tag[i]+' · '+(dataset.fields[k]||k)])
    let u=r.pairs.find(z=>z[0]===Math.min(x,y)&&z[1]===Math.max(x,y))
    const plate=scatter(r,x,y)
    $('[data-pairs]').innerHTML=`<div class="lx-grid">${select('xx','X',opts,x)}${select('yy','Y',opts,y)}</div>
    <div class="rv-pair">${indicator((r.method==='pearson'?'r':'ρ')+' = '+n(u[2],4))}${indicator(t('近似 P','Approx. P')+' = '+n(u[3],4))}${indicator('BH q = '+n(u[4],4))}</div>
    <div class="lx-chart">${plate}</div>${cohortGuide(r,"pair",u)}`
    const {svg}=active;setCohortFig(r,svg,t('特征相关与聚类','Feature correlations'), 'correlation',{'pair.svg':plate})
    exportControls()
 }
 function paintCohort(){
    if(tab==='pca'){
       const title=t('主成分与特征贡献','PCA and coefficients'),svg=pca(cohort)
       setCohortFig(cohort,svg,title,'pca')
       $('[data-figure]').innerHTML=`<div class="lx-chart">${svg}</div>${cohortGuide(cohort,"pca")}<div data-export></div>
       <p class="lx-note">${active.info} ${t('每个点对应一行，悬停可读数据行号。系数为主轴方向，不代表预测效应。主成分在未分箱的原始特征上计算，切换相关方法不会改变结果。','Hover for row indices. Coefficients indicate component directions, not predictive effects. PCA uses original features, independent of correlation method.')}</p>`
       exportControls();return
    }
    const r=cohort,img=heat(r)
    setCohortFig(r,img.svg,t('特征相关与聚类','Feature correlations'),'correlation')
    $('[data-figure]').innerHTML=`<div class="rv-mat">
       <div><div class="lx-chart" data-corr>${img.svg}</div>${cohortGuide(r,"matrix")}<small>${active.info}</small></div>
       <div class="rv-neighbours"><h3>${t('按相关强度排序','Ranked by |r|')}</h3>
       <small>${t('点选矩阵格或下列任意一对，查看对应数据。','Select a cell or pair to inspect the observations.')}</small>
       <div data-pick>${r.pairs.slice(0,15).map(([a,b,coef])=>`<button data-act="pick" data-i="${a}" data-j="${b}"><span>${h(short(r.names[a],13))} · ${h(short(r.names[b],13))}</span><b>${n(coef)}</b></button>`).join('')}</div></div>
     </div>
     <div data-heat-info role="status" class="rv-readout">${t('将指针移到热图中查看特征对和系数。','Hover over the matrix to read feature names and the coefficient.')}</div>
     <div data-pairs></div><div data-export></div>
     <details><summary>${t('全部特征对与校正结果','All pairs and adjusted P values')} · ${r.pairs.length}</summary>${table(['A','B',r.method,'P ≈','BH q'],r.pairs.map(([a,b,...v])=>[r.names[a],r.names[b],...v.map(x=>n(x,5))]))}</details>`
    const svg=$('[data-corr] svg')
    const at=ev=>img.locate(...xyAt(ev,svg))
    svg.onpointermove=ev=>{
       const v=at(ev);if(!v)return
       const [i,j]=v
       $('[data-heat-info]').textContent=[i,j].map(k=>dataset.fields[r.names[k]]||r.names[k]).join(' × ')+'   |   '+n(r.correlation[i][j],5)
    }
    svg.onclick=ev=>{let v=at(ev);if(v&&v[0]!==v[1]){orderPair(...v);$('[data-pairs]').scrollIntoView({block:'nearest'})}}
    paintPair()
 }
 function exportControls(){
    if(!active||!$('[data-export]'))return
    const extra=Object.keys(active.other||{})
    $('[data-export]').innerHTML=`<div class="rv-export lx-controls">
    ${btn('svg','SVG')+btn('png','PNG · 600 ppi')+btn('pack',t('图表与源数据包','Figures and source data'),'lx-primary')+btn('poster',t('加入学术海报','To poster'))+btn('fig',t('送入组图','To figure studio'))}
    ${extra.length?btn('secondary',tab==='map'?t('另存剖面 SVG','Profile SVG'):t('另存散点 SVG','Scatter SVG')):''}
    </div><small>${t('导出前核对匿名化与授权。600 ppi 仅指定成品图幅的采样密度，不能提升影像的原始分辨率。','Check de-identification and permissions. A 600 ppi output does not add source image detail.')}</small>`
 }
 function render(){
    if(!root.isConnected)return
    root.innerHTML=`<section class="lx-panel rv-main">
    <div class="lx-between"><div><span class="lx-kicker">RESEARCHLAB　/　RADIOMICS</span><h2>${t('影像组学图谱','Radiomics atlas')}</h2></div>
    ${caseTab()?select('case',t('当前影像','Current scan'),cOptions(),which):indicator(t('独立队列分析','Independent cohort'))}</div>
    ${caseTab()&&cache?'<small>'+t('公开示例已预计算，点上方「提取特征」可从原始影像重新计算。','Public demo precomputed. Click Extract above to recalculate from the source images.')+'</small>':''}
    <div class="lx-stepbar rv-tabs">${tabs().map(([k,title],i)=>`<button data-act="tab" data-id="${k}" aria-current="${tab===k?'step':'false'}"><b>0${i+1}</b>${h(title)}</button>`).join('')}</div>
    ${waiting?`<div class="rv-pending" role="status">${t('正在计算，影像数据保留在当前工作台…','Computing locally in this workspace…')}</div>`:
     (caseTab()?'':fileSettings())+(err?`<div class="lx-warning" role="alert">${h(err)} ${btn('recalc',t('再试一次','Retry'))}</div>`:present()?tab==='map'?sliceControls(map):tab==='stable'?renderStability(stability):summaryCohort(cohort)+'<div data-figure></div><p class="lx-note">'+tableNote()+'</p>':'')}
    <details><summary>${t('方法依据与解读边界','Methods and interpretation')}</summary>
     <p class="lx-note">${t('参考影像生物标志物标准化倡议的参数追溯要求、队列特征聚类图，以及 MICCAI 的空间异质性和扰动评估问题。这里计算的是可解释的局部描述量及单例敏感性，未复刻相关论文的深度模型，也未经过 IBSI 一致性认证。','Inspired by IBSI documentation, cohort clustering and MICCAI work on spatial heterogeneity and robustness. These are local descriptors and case-level diagnostics. The cited deep models are not reproduced. No IBSI certification is claimed.')}</p>
     <div class="lx-controls">${refs().map(u=>fLink(...u)).join('')}</div>
    </details>
    </section>`
    if(waiting||err||!present())return
    if(tab==='map')paintMap()
    else if(tab==='stable')exportControls()
    else paintCohort()
 }
 const selectPlane=k=>{
    if(!map)return
    point=locked=null;settings.plane=k
    return fetchView()
 }
 const invalidate=()=>{
    active=cohort=null
    note=t('特征或方法已调整，请重新计算。','Selection changed. Run again.')
    render()
 }
 root.oninput=ev=>{
   const el=ev.target
   if(el.name==='slice')$('[data-counter]').textContent=el.value
   if(el.name==='alpha'){settings.alpha=+el.value;paintMap()}
 }
 root.onchange=async ev=>{
    const el=ev.target,v=el.value
    try{
      switch(el.name){
        case 'case':return selectCase(+v)
        case 'axis':settings.axis=+v;return selectPlane(0)
        case 'slice':return selectPlane(+v)
        case 'radius':settings.radius=+v;return fetchView()
        case 'steps':steps=+v;return fetchView()
        case 'feature':case 'colormap':case 'outline':case 'zoom':settings[el.name]=v;return paintMap()
        case 'method':method=v;return invalidate()
        case 'columns':{
           selected=$$('[name="columns"]:checked').map(x=>x.value)
           if(cohort)invalidate()
           else if($('.rv-choices summary'))$('.rv-choices summary').textContent=t('特征列与方法','Features and method')+' · '+selected.length+' / '+Object.keys(dataset.fields).length+' · '+method
           return
        }
        case 'xx':return orderPair(+v,pair[1])
        case 'yy':return orderPair(+v===pair[0]?(+v+1)%cohort.p:pair[0],+v)
        case 'custom':{
           const file=el.files[0];if(!file)return
           if(file.size>8000000)throw Error(t('限 8 MB 以下。','Max 8 MB.'))
           const matrix=await file.text(),rows=parseCSV(matrix),keys=Object.keys(rows[0]||{}).slice(1)
           if(keys.length<2||keys.length>500||!rows.length||rows.length>5000)throw Error(t('需要 2–500 个数值特征和不超过 5,000 行记录。','Use 2–500 features and up to 5,000 rows.'))
           return chooseData({matrix,name:t('导入队列','Imported data'),fields:Object.fromEntries(keys.map(x=>[x,x]))})
        }
      }
    }catch(e){ctx.warn(e.message)}
 }
 const figures=()=>{
    const {svg,title,source,other,info}=active
    const src=source||(batch.config.demo?'PyRadiomics public test case':'De-identified image · ResearchLab')
    const anchor=active.kind==='map'?'[data-map]+.rl-read':active.kind==='correlation'?'[data-corr]+.rl-read':active.kind==='stability'?'[data-stability]+.rl-read':'[data-figure] .rl-read'
    return [packageFigure(svg,title,src,'',info,snapshot($(anchor))),...Object.entries(other||{}).map(([k,v])=>packageFigure(v,k==='profile.svg'?t('剖面与分布','Profile & distribution'):t('散点与分布','Pair & distribution'),src,'',info,snapshot($(k==='profile.svg'?'[data-profile]+.rl-read':'[data-pairs] .rl-read'))))]
 }
 const pack=async()=>{
    const a=active,data=a.csv()
    const readme=[
      a.title,a.info,a.source||'',a.details.licence||'',a.details.changes||'',
      'ResearchLab / Radiomics · '+stamp(),
      a.kind==='map'?'Source array I,J,K use zero-based indices. Slice selector starts at 1. Local square uses only in-mask pixels on this slice. SD divisor = local valid count. Uniform discretization over full ROI range. Entropy log2. Float32 for mapped values. Display and CSV stride in manifest. Display window does not affect analysis.':
       a.kind==='stability'?'Face-connected erosion and dilation on native grid. Alternate bin counts are tested separately, holding original ROI. Missing percentages if |reference| < 1e-10. Not ICC.':
       'Complete-case analysis. Pairwise correlations with two-sided t approximation, BH over unique pairs. Average linkage on 1 - |r|. PCA uses original features centered and divided by sample SD. Rows identified by index, no identifiers included.',
      ...refs().map(v=>v[1]+'  '+v[0])
    ].join('\n')
    const assets={...data,'figure.svg':a.svg,...a.other,'README.txt':readme}
    const files=Object.fromEntries(await Promise.all(Object.entries(assets).map(async([k,v])=>[k,await sha(v)])))
    assets['manifest.json']=JSON.stringify({...a.details,files},null,2)
    save('Radiomics-'+a.kind+'.zip',zip(assets),'application/zip')
 }
 useButtons(root,ctx,{
    tab:el=>jump(el.dataset.id),recalc:fetchView,max:()=>selectPlane(0),before:()=>selectPlane(map.plane-1),after:()=>selectPlane(map.plane+1),
    switch:el=>{if(!locked)return;settings.axis=+el.dataset.axis;selectPlane(locked[settings.axis]+1)},
    unlock:()=>{point=locked=null;readPoint(null)},
    contrast:()=>{
       const win=[val('low'),val('high')].map(x=>x.trim()===''?NaN:+x)
       if(!win.every(Number.isFinite)||win[1]<=win[0])throw Error(t('请检查显示窗上下限。','Check window limits.'))
       settings.win=win;paintMap()
    },
    default:()=>{settings.win=[...map.window];$('[name="low"]').value=settings.win[0];$('[name="high"]').value=settings.win[1];paintMap()},
    public:()=>chooseData(null),batch:()=>chooseData(safeBatch(batch)),
    all:()=>{selected=Object.keys(dataset.fields).slice(0,64);invalidate()},none:()=>{selected=[];invalidate()},
    pick:el=>{orderPair(+el.dataset.i,+el.dataset.j);$('[data-pairs]').scrollIntoView({block:'nearest'})},
    csv:()=>save('radiomics-source.csv',dataset.matrix,'text/csv;charset=utf-8'),
    svg:()=>save('Radiomics-'+active.kind+'.svg',active.svg,'image/svg+xml'),
    secondary:()=>{const [name,svg]=Object.entries(active.other)[0];save('Radiomics-'+name,svg,'image/svg+xml')},
    png:()=>ctx.work(t('绘制 600 ppi 图','Rendering at 600 ppi'),async()=>{const a=active;save('Radiomics-'+a.kind+'.png',await asPNG(a.svg,4323),'image/png')}),
    pack:()=>ctx.work(t('汇总图件和源数据','Packing source data'),pack),
    poster:()=>sendTo('poster',{...figures()[0],project:{title:active.title,methods:active.info,sources:active.source||''}}),
    fig:()=>sendTo('figstudio',{figures:figures(),title:active.title})
 })
 listenWhileMounted(root,render)
 listenWhileMounted(root,render,'lab-palette')
 fetchView()
 return {selectCase:i=>selectCase(i,false)}
}



