import {snapshot as captureReading} from './publishing-reading.mjs?v=8810d9f55925a3'
import {blotProfile,blotRead,blotGroups} from './research-reading.mjs?v=8810d9f55925a3'
import {sendTo,packageFigure} from './handoffs.mjs?v=8810d9f55925a3'
import {t,h,field,select,area,items,table,styleSheet,listenWhileMounted,useButtons,save,zip,asPNG,palette,sha,n,svgText,svgLine} from './labkit.mjs?v=8810d9f55925a3'
import {clamp,guess,profiles,decodeSource,initial,testImage,validate,measure,rect,shift,initialLane,rowBand,evenly,log,unreview} from './blot-core.mjs?v=8810d9f55925a3'
import {warning,blotSVG,pngURL,quantities,methods,roiBundle,groupSVG,evidence} from './blot-output.mjs?v=8810d9f55925a3'
import {inset,windows,cropTable} from './blot-insets.mjs?v=8810d9f55925a3'
import {detectPeaks,parseMarks,markerControls,auditDelta} from './blot-markers.mjs?v=8810d9f55925a3'
import {path,domain,scale} from './atlas-chart.mjs?v=8810d9f55925a3'
const assets=[]
let current=0,step='position',zoom=1,tool='move',hide=false,selectedLane=1,selectedBand=0
const btn=(name,label,cls='',more='')=>`<button class="${cls}" data-act="${name}" ${more}>${label}</button>`
const number=(name,label,v,min,max)=>field(name,label,v,`type="number" step="1" min="${min}" max="${max}"`)
const checked=(name,label,v)=>`<label class="lx-check"><input type="checkbox" name="${name}" ${v?'checked':''}>${label}</label>`
const coordinates=(v,len)=>clamp(v,0,Math.max(0,len-1))
const filesSafe=async(file)=>{if(file.size>80000000)throw Error(t('单份原图请限制在 80 MB 内。','Use source images of at most 80 MB.'));return new Uint8Array(await file.arrayBuffer())}
async function create(bytes,name,isDemo=false,page=0){
 const im=await decodeSource(bytes,page)
 if(assets.some(a=>a.im.hash===im.hash&&a.im.page===page))throw Error(t('本页已载入这一平面，请切换图版。','This source plane is already open. Select its panel.'))
 if(assets.length>=12||assets.reduce((a,b)=>a+b.im.gray.length,im.gray.length)>40000000)throw Error(t('本次最多 12 个图版，合计 4,000 万像素。','Keep the session within 12 panels and 40 MP combined.'))
 const p=initial(im,isDemo)
 if(!isDemo)p.panel='Fig. 1'+String.fromCharCode(97+assets.filter(a=>!a.p.demo).length)
 log(p,'load',{file:name,sha256:im.hash,page:page+1})
 return {im,p,bytes,name,url:pngURL(im.preview),done:[],redo:[]}
}
function snapshot(asset){
 const {audit,...p}=asset.p
 return structuredClone(p)
}
function history(asset,previous,op,note={}){
 asset.done.push(previous);if(asset.done.length>65)asset.done.shift();asset.redo=[]
 if(['lane','row','drag','guess','remove','equal','add','marker','labels','adjust','auto','delete','align'].includes(op))unreview(asset.p)
 if(['lane','row','drag','equal','guess','remove','add','delete','align','auto'].includes(op))asset.p.flags.same=false
 if(op==='metadata'&&note.key!=='meta-notes')asset.p.flags.reviewed=false
 if(op==='metadata'&&['meta-reference','meta-exposure'].includes(note.key)){asset.p.flags.same=false;asset.p.flags.linear=false;asset.p.flags.complete=false}
 if(op==='labels'&&note.key?.endsWith('-role'))asset.p.flags.same=false
 const changed=structuredClone(auditDelta(previous,asset.p))
 log(asset.p,op,{...note,changed})
}
function timeTravel(a,forward){
 const stack=forward?a.redo:a.done,other=forward?a.done:a.redo
 if(!stack.length)return
 const before=snapshot(a);other.push(before)
 a.p={...stack.pop(),audit:a.p.audit};log(a.p,forward?'redo':'undo',{changed:structuredClone(auditDelta(before,a.p))})
}
const referenceText=()=>`<details class="bt-guide"><summary>${t('原图与标注规范','Original images & annotation practice')}</summary>
 <ol><li>${t('从未经裁剪的原图开始，保留分子量标记、所有泳道、背景与原始文件。曝光或膜编号放在采集记录中。','Start from an uncropped original. Keep markers, every lane, background and original bytes. Record exposure or membrane identifiers.')}</li>
 <li>${t('将样本、分组、目标名、标记位置写在图像外。排除泳道以 × 标记并记下原因，泳道顺序始终依照原图。','Place sample, group, target and size annotations outside the field. Excluded lanes carry an × and a reason. Physical order is preserved.')}</li>
 <li>${t('只在读数线性、内参匹配且定位经过复核时计算归一化。不把技术重复当作额外的生物学样本。','Only normalise after checking linearity, matching controls and reviewing positions. Technical replicates do not add independent samples.')}</li>
 <li>${t('作者需按目标期刊核查原始图、抗体信息和图注。自动检查无法确认实验来源、线性或图像真实性。','Check raw images, antibody information and legends against the intended journal. Automated QC cannot establish provenance, linearity or authenticity.')}</li></ol>
 <div class="lx-controls"><a href="https://www.nature.com/ng/editorial-policies/image-integrity" target="_blank" rel="noopener noreferrer">Nature · Image integrity ↗</a><a href="https://journals.plos.org/plosone/s/figures" target="_blank" rel="noopener noreferrer">PLOS · Figures ↗</a><a href="https://imagej.net/ij/docs/menus/analyze.html" target="_blank" rel="noopener noreferrer">ImageJ ↗</a></div></details>`
const steps=()=>[['position',t('识别与校正','Locate & refine')],['labels',t('泳道与标尺','Lanes & ladder')],['quant',t('定量复核','Quantify & review')],['export',t('图版与原图包','Figures & sources')]]
function nav(a){
 const {im,p}=a
 return `<div class="lx-between"><a href="#home">← ${t('工具库','All tools')}</a><a href="#gel">${t('经典凝胶标注与问卷匹配','Classic gel annotation & survey matching')} ↗</a></div>
 <header class="lx-head"><div><div class="lx-kicker">IMAGE ANALYSIS · 01</div><h1>${t('凝胶与免疫印迹','Gels & immunoblots')}</h1>
 <p class="lx-note">${t('原图、分析选区和发表标注分开保存。原始像素在浏览器内处理。','Keep source pixels, measurement regions and figure labels separate. Images stay in this browser.')}</p></div>
 <div class="lx-controls">${btn('undo',t('撤销','Undo'),'',a.done.length?'':'disabled')}${btn('redo',t('重做','Redo'),'',a.redo.length?'':'disabled')}
 ${btn('addFile',t('导入原图','Open originals'),'lx-primary')}
 <input hidden type="file" name="source" accept=".png,.tif,.tiff,.jpg,.jpeg" multiple><input hidden type="file" name="restore" accept=".json"></div></header>
 <div class="bt-files"><div class="lx-controls">${select('asset',t('当前图版','Current panel'),assets.map(({p,name},i)=>[i,(p.demo?t('校准图','Calibration'):name)+(assets[i].im.pages>1?' #'+(p.page+1):'')]),current)}
 ${im.pages>1?select('plane',t('另开 TIFF 平面','Open TIFF plane'),Array.from({length:im.pages},(_,i)=>[i,String(i+1)]),im.page):''}
 <span class="lx-note">${im.width} × ${im.height} px · ${im.depth} bit · ${im.kind.toUpperCase()} · ${im.channels<=2?t('灰度','Gray'):'RGB'}</span></div>
 <div class="lx-controls">${btn('project',t('保存标注','Save annotations'))}${btn('restore',t('读取标注','Load annotations'))}${assets.length>1?btn('close',t('关闭图版','Close panel')):''}</div></div>
 ${p.demo?`<div class="bt-demo">${t('这是模拟校准图，带有已知灰度的几何信号，仅供练习。导入原图后可独立分析。','This geometric calibration pattern has known intensities and is only for practice. Import an original image to start your own analysis.')}</div>`:''}
 <div class="bt-tabs">${steps().map(([k,l],i)=>btn('step',`<em>0${i+1}</em> ${l}`,step===k?'on':'',`data-step="${k}"`)).join('')}</div>`
}
function profileChart(a,i){
 const {im,p}=a,lane=p.lanes[i]
 if(!lane)return ''
 const {rows}=profiles(im,p.mode,lane),X=scale([0,im.height],35,652),Y=scale(domain(rows,true),96,13),color=palette()
 const points=[]
 for(let j=0;j<rows.length;j+=Math.max(1,Math.ceil(rows.length/900)))points.push([X(j),Y(rows[j])])
 let z=p.rows.map((row,j)=>{
    const box=rect(p,i,j)
    return `<rect x="${X(box.y)}" width="${X(box.y+box.h)-X(box.y)}" y="9" height="90" fill="${row.role==='reference'?color[2]:color[1]}" opacity=".15"/>`
 }).join('')+svgLine(35,Y(0),652,Y(0),'#a2b4bd',1.2)+path(points,color[0],1.7)
 for(const k of [0,.25,.5,.75,1])z+=svgText(X(k*im.height),117,Math.round(k*im.height),12,'middle')
 return `<div class="bt-prof"><div class="lx-between"><b>${h(lane.name)} · ${t('泳道信号剖面','Lane profile')}</b><small>${t('横轴为原图从上到下的位置（像素）','x = row in source, top to bottom (px)')}</small></div>
 <svg viewBox="0 0 686 128">${z}</svg></div>${blotProfile(p,lane,rows)}`
}
function overlays(a){
 const {im,p}=a,colors=palette(),u=im.width/815,F=clamp(u*13,7,86)
 let z=''
 if(hide)return z
 for(const [i,l] of p.lanes.entries()){
    const color=l.role==='marker'?colors[2]:l.role==='excluded'?'#83566d':i===selectedLane?'#015b74':'#436271'
    const w=Math.min(l.w*.75,u*26)
    z+=`<g data-i="${i}" data-tool="lane" cursor="ew-resize"><rect x="${l.x}" y="0" width="${l.w}" height="${p.height}" fill="${color}" fill-opacity="${i===selectedLane?.065:.01}" stroke="${color}" stroke-width="${i===selectedLane?1.9:1.1}" vector-effect="non-scaling-stroke" stroke-dasharray="${i===selectedLane?'':'6 5'}"/>
     <rect x="${l.x+(l.w-w)/2}" y="${u*3}" width="${w}" height="${F*1.38}" rx="${u*3}" fill="${color}"/>${svgText(l.x+l.w/2,F+u*3,i+1,Math.min(F,w*.76),'middle','fill="#fff" pointer-events="none"')}</g>`
    if(l.role!=='sample')continue
    for(const [j,b] of p.rows.entries()){
       if(b.role==='ignore')continue
       const r=rect(p,i,j),on=j===selectedBand&&i===selectedLane
       z+=`<rect data-i="${i}" data-j="${j}" data-tool="move" cursor="move" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="transparent" stroke="${on?'#046078':b.role==='reference'?colors[2]:colors[1]}" vector-effect="non-scaling-stroke" stroke-width="${on?2.5:1.5}"><title>${h(l.name+' · '+b.name)}</title></rect>`
       if(on)z+=`<circle data-i="${i}" data-j="${j}" data-tool="width" cursor="ew-resize" cx="${r.x+r.w}" cy="${r.y+r.h/2}" r="${u*5.1}" fill="#fff" stroke="#0b526a" stroke-width="${u*1.9}"/><circle data-i="${i}" data-j="${j}" data-tool="height" cursor="ns-resize" cx="${r.x+r.w/2}" cy="${r.y+r.h}" r="${u*5.1}" fill="#fff" stroke="#0b526a" stroke-width="${u*1.9}"/>`
    }
 }
 for(const [m,v] of p.markers.entries()){
    z+=`<g data-m="${m}" data-tool="marker" cursor="ns-resize"><rect x="0" y="${v.y-F*.68}" width="${u*34}" height="${F*1.36}" fill="#225766" rx="${u*2}"/>${svgText(u*16,v.y+F*.33,v.value,F*.84,'middle','fill="white" pointer-events="none"')}${svgLine(u*34,v.y,u*43,v.y,'#24576a',1.7)}</g>`
 }
 return z
}
function workImage(a){
 const {im,p}=a
 return `<div class="bt-holder">
 <div class="bt-bar"><div class="lx-controls">${btn('hide',hide?t('显示标记','Show overlays'):t('查看原图','Hide overlays'))}${btn('nudge',tool==='nudge'?t('单框微调','One ROI'):t('联动移动','Linked move'),tool==='nudge'?'bt-selected':'')}</div>
 <div class="lx-controls">${btn('out','−','',zoom<=1?'disabled':'')}<small>${Math.round(zoom*100)}%</small>${btn('in','+','',zoom>=4?'disabled':'')}</div></div>
 <div class="bt-viewport"><div class="bt-viewport-inner" style="width:${zoom*100}%"><img alt="${h(t('完整原始平面','Full original plane'))}" src="${a.url}" draggable="false"><svg viewBox="0 0 ${im.width} ${im.height}" class="bt-overlay" aria-label="${h(t('可拖动的泳道与条带框','Movable lanes and band regions'))}">${overlays(a)}</svg></div></div>
 <p class="lx-note">${hide?t('仅显示原始平面。','The unannotated plane is shown.'):tool==='nudge'?t('拖动单个选区可上下校正。也可以在右侧输入像素值。','Drag a single ROI vertically or edit its pixel offset.'):t('拖动框联动调整泳道与条带行。圆点改变宽高，左侧标尺可上下移动。','Drag a rectangle to move its lane and row. Drag handles to resize or move marker tabs vertically.')}</p>
 ${profileChart(a,selectedLane)}</div>`
}
function control(a){
 const {im,p}=a,i=selectedLane,j=selectedBand,l=p.lanes[i],r=p.rows[j],width=p.width,height=p.height
 return `<section class="lx-panel bt-control"><div class="lx-between"><h2>${t('定位与校正','Detection & regions')}</h2>${btn('guess',t('重新识别','Detect'),'lx-primary')}</div>
 <div class="lx-grid">${select('mode',t('信号方向','Polarity'),[['dark',t('浅底深带','Dark on light')],['light',t('深底亮带','Light on dark')]],p.mode)}${select('sensitivity',t('检出灵敏度','Sensitivity'),[[.12,t('较高','High')],[.23,t('中等','Medium')],[.38,t('较低','Low')]],p.sensitivity)}</div>
 <div class="bt-mini">${number('count',t('等距泳道数','Equal lanes'),p.lanes.length||8,1,48)}${btn('equal',t('等距重排选框','Even spacing'))}</div>
 <div class="lx-divider"></div>
 <div class="bt-mini">${select('lane',t('泳道','Lane'),p.lanes.map((l,i)=>[i,(i+1)+' · '+l.name]),i)}${btn('appendLane','+ '+t('泳道','Lane'))}</div>
 ${l?`<div class="lx-grid">${number('x','X · px',l.x,0,width-l.w)}${number('w',t('宽度','Width')+' · px',l.w,3,width-l.x)}</div><div class="lx-controls">${btn('sameWidth',t('统一宽度','Apply width'))}${btn('removeLane',t('移除选框','Remove lane'))}</div>`:''}
 <div class="lx-divider"></div>
 <div class="bt-mini">${select('band',t('条带行','Band row'),p.rows.map((r,i)=>[i,(i+1)+' · '+r.name]),j)}${btn('appendBand','+ '+t('条带','Band'))}</div>
 ${r?`<div class="lx-grid">${number('y','Y · px',r.y,0,height-r.h)}${number('h',t('高度','Height')+' · px',r.h,3,height-r.y)}
 ${l?number('offset',t('单泳道 Y 偏移','Lane Y offset'),r.offsets[i]||0,-r.y,height-r.h-r.y):''}
 ${select('rowRole',t('用途','Role'),rowRoles(),r.role)}</div>
 <div class="lx-controls">${btn('straight',t('清除偏移','Clear offsets'))}${btn('removeBand',t('移除该行','Remove row'))}</div>`:''}
 <div class="lx-controls">${btn('step',t('继续标注 →','Annotate →'),'lx-primary','data-step="labels"')}</div></section>`
}

const rowRoles=()=>[['target',t('目标','Target')],['reference',t('内参','Loading control')],['ignore',t('忽略','Ignore')]]
const roles=()=>[['sample',t('样本','Sample')],['marker',t('标尺','Marker')],['excluded',t('排除','Exclude')]]
const input=(name,v,label,attrs='')=>`<input name="${name}" value="${h(v)}" aria-label="${h(label)}" ${attrs}>`
function labels(a){
 const {p}=a
 const head=[t('序号','No.'),t('样本名','Sample'),t('类型','Role'),t('分组','Group'),t('独立样本编号','Biological ID'),t('排除理由或备注','Exclusion or note')]
 return `<div class="bt-editor">${workImage(a)}<section class="lx-panel bt-control"><h2>${t('标尺位置','Marker positions')}</h2>
 ${select('unit',t('标尺单位','Unit'),['kDa','Da','bp','kb'].map(x=>[x,x]),p.unit)}
 <p class="lx-note">${t('从上向下读出实测标尺。输入 Y 坐标或拖动图中左侧标签。不要根据目标条带猜测标尺。','Enter measured marker rows top to bottom or drag the tabs. Do not infer marker values from target bands.')}</p>
 <div data-marker-controls>${markerControls(a)}</div><div class="bt-marks">${p.markers.map((m,i)=>`<div class="bt-mini">${number('my-'+i,'Y · px',m.y,0,p.height-1)}${field('mv-'+i,p.unit,m.value,'type="number" min="0.001" max="1000000000" step="any"')}${btn('delMark','×','',`data-i="${i}" aria-label="${t('移除标记','Remove marker')} ${i+1}"`)}</div>`).join('')}</div>
 ${field('marker-y',t('单个标记位置 · px','Single marker position · px'),'','type="number" step="1" min="0" max="'+(p.height-1)+'"')}${field('marker-value',t('标记实测值','Known size')+' · '+p.unit,'','type="number" min="0.001" step="any"')}${btn('mark',t('添加标尺点','Add marker'))}</section></div>
 <section class="lx-panel"><div class="lx-between"><h2>${t('泳道与分组','Lane assignments')}</h2>${btn('step',t('复核定量 →','Review →'),'lx-primary','data-step="quant"')}</div>
 <p class="lx-note">${t('每行对应原图中一条泳道。技术重复使用相同的独立样本编号。排除只影响分析，完整原图仍保留。','Rows correspond to physical lanes. Reuse a biological ID for technical replicates. Exclusion only affects calculations.')}</p>
 <div class="lx-scroll"><table class="bt-table"><thead><tr>${head.map(l=>'<th>'+l+'</th>').join('')}</tr></thead>
 <tbody>${p.lanes.map((l,i)=>`<tr><td>${i+1}</td>${['name','role','group','unit','note'].map((k,j)=>`<td>${k==='role'?`<select name="lane-${i}-role" aria-label="${head[2]} ${i+1}">${items(roles(),l.role)}</select>`:input('lane-'+i+'-'+k,l[k],head[j+1]+' '+(i+1),'maxlength="85"')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <div class="bt-rows">${p.rows.map((r,j)=>`<div class="lx-grid">${field('bn-'+j,t('条带或蛋白名称','Band or protein')+' '+(j+1),r.name,'maxlength="80"')}${select('br-'+j,t('用途','Role'),rowRoles(),r.role)}</div>`).join('')}</div></section>`
}
function quantification(a,q){
 const {p,im}=a
 const applicable=[8,10,12,14,16].filter(x=>x<=im.depth)
 const group=groupSVG(p,q)
 return `<div class="bt-review"><section class="lx-panel"><h2>${t('强度测量','Densitometry')}</h2><p class="lx-note">${t('每个选区使用上下相邻背景，排除其他条带框。原始表保留负值和异常读数。','Use flanking background strips and exclude other band boxes. Raw results retain negatives and flags.')}</p>
 <div class="lx-grid">
 ${select('method',t('背景统计量','Background'),[['median',t('中位数','Median')],['mean',t('均值','Mean')]],p.method)}${select('bit',t('有效位深','Effective bits'),applicable.map(x=>[x,x+' bit']),p.bit)}
 ${number('gap',t('背景间隔（像素）','Gap (px)'),p.gap,0,512)}${number('depth',t('单侧背景宽（像素）','Strip size (px)'),p.depth,1,512)}
 </div><div class="lx-info">${t('当前内参','Current control')} · ${q.ref<0?t('未选，仅校正积分信号','None · net signal only'):h(p.rows[q.ref].name)}</div>
 <div class="lx-controls">${btn('step',t('返回校正','Edit positions'),'','data-step="position"')}${btn('step',t('分组与内参','Groups and controls'),'','data-step="labels"')}</div></section>
 <section class="lx-panel"><h2>${t('实验记录与人工复核','Acquisition and review')}</h2>
 <div class="lx-grid">${field('meta-panel',t('论文图号','Panel ID'),p.panel)}${field('meta-reference',t('实验或膜编号','Experiment or blot ID'),p.reference)}${field('meta-exposure',t('采集设备与曝光','Acquisition and exposure'),p.exposure)}${field('meta-reviewer',t('复核者','Reviewer'),p.reviewer)}</div>
 ${area('meta-notes',t('抗体、条件、标记与其他说明','Antibodies, conditions, markers and notes'),p.notes,2,'maxlength="1200"')}
 ${checked('flag-complete',t('已核对预期图版的未裁剪原图，记录了所有处理。','The full original and all processing have been verified.'),p.flags.complete)}
 ${checked('flag-reviewed',t('已复核定位、泳道名称、条带与排除记录。','Regions, labels and exclusions have been reviewed.'),p.flags.reviewed)}
 ${checked('flag-linear',t('已用实验记录核对信号线性范围。','I verified response linearity from the acquisition records.'),p.flags.linear)}
 ${q.ref>=0?checked('flag-same',t('已核实同一泳道的内参与目标配对、来源和采集条件。','I confirmed matching source, lane and acquisition conditions for target and control.'),p.flags.same):''}
 </section></div>
 <section class="lx-panel"><div class="lx-between"><h2>${t('定量结果','Measurements')} · ${q.data.length}</h2><div class="lx-controls">${btn('quant',t('原始测量表','Measurement tables'))}${btn('step',t('检查图版 →','Review figure →'),'lx-primary','data-step="export"')}</div></div>
 ${status(q)}
 ${table([t('泳道','Lane'),t('样本','Sample'),t('条带','Band'),t('面积','Area'),t('背景','Background'),t('净信号','Net signal'),t('截断','Clipped'),t('内参比值','Ratio'),t('估计大小','Est. size')+' / '+p.unit,t('质控','QC')],
   q.data.map(r=>[r.lane,r.sample,r.label,r.area,n(r.background,1),n(r.net,1),r.clipped_pixels,n(r.ratio),n(r.marker_estimate,2),r.flags.length?r.flags.map(warning).join(' · '):r.role==='reference'?t('内参','Control'):r.accepted?t('纳入','Included'):t('待复核','Pending')]))}
 <div class="bt-group">${blotGroups(p,q,group)}</div>${q.grouped.length?table([t('条带','Band'),t('组别','Group'),t('独立样本','Independent n'),t('泳道数','Lanes'),t('均值','Mean'),'SD'],q.grouped.map(g=>[g.label,g.group,g.n,g.technical,n(g.mean),n(g.sd)])):''}</section>`
}
function status(q){
 return q.checkList.length?`<ul class="lx-warning bt-warnings">${q.checkList.map(w=>'<li>'+h(warning(w))+'</li>').join('')}</ul>`:`<div class="lx-info">${t('自动检查未发现已列出的异常。提交前仍需核对来源和图注。','No listed flags detected. Verify provenance and legends before submission.')}</div>`
}
function output(a,q){
 const total=assets.filter(x=>x.p.demo===a.p.demo).length
 return `<section class="lx-panel"><div class="lx-between"><h2>${t('完整图版','Full figure')} · ${h(a.p.panel)}</h2><div class="lx-controls">${btn('svg','SVG · 183 mm')}${btn('png','PNG · 600 ppi')}${btn('qcsvg',t('复核叠加图','Audit overlay'))}${btn('studio',t('加入组图','Figure studio'))}</div></div>
 <div class="bt-preview">${blotSVG(a)}</div>${blotRead(a,q)}
 ${windows(a.p).length?`<details class="bt-guide"><summary>${t('查看全泳道局部图与原图坐标','Full-width views and source coordinates')}</summary>
 <p class="lx-note">${t('保持原图比例、泳道顺序和背景，整行裁出目标及邻近标记。重叠视野自动合为连续区间，分开的视野以边框和源图行号区分。请始终同时提供完整原图。','Whole-width regions retain original scale, lane order and background. Overlapping regions are merged. Separate frames include the original row range. Always supply the uncropped source as well.')}</p>
 <div class="bt-preview">${inset(a,a.url)}</div>${blotRead(a,q,true)}
 <div class="lx-controls">${btn('contextSVG',t('全泳道局部图 SVG','Full-width SVG'))}${btn('contextPNG','PNG · 600 ppi')}${btn('contextCSV',t('原图坐标 CSV','Source coordinates CSV'))}</div></details>`:''}
 <div class="lx-controls">${btn('package',t('原图证据包','Source bundle')+' · '+total,'lx-primary')}${btn('roi','ImageJ ROI') }${btn('quant',t('所有定量表','All measurements'))}${btn('theme',t('图表配色','Colours'))}</div>
 <p class="lx-note">${t('证据包包括当前类型下的全部图版、原始文件、S1_raw_images.pdf、ImageJ 选区、标注 JSON 与定量记录。模拟校准图与实验图始终分开保存。检查 PDF 后再按目标期刊规范提交。','Includes all panels of the current type, original files, S1_raw_images.pdf, ImageJ ROI archives, project JSON and measurements. Practice panels and real sources stay separate. Review the PDF before submitting.')}</p>
 ${status(q)}
 <div class="bt-group">${blotGroups(a.p,q,groupSVG(a.p,q))}</div><details class="bt-guide"><summary>${t('定量方法与文件指纹','Methods and checksum')}</summary><pre>${h(methods(a,q))}</pre></details>
 <details class="bt-guide"><summary>${t('操作历史','Edit history')} · ${a.p.audit.length}</summary>${table([t('时间','Time'),t('操作','Action'),t('记录','Details')],a.p.audit.slice(-25).map(r=>[r?.at,r?.action,JSON.stringify(r?.detail)]))}</details>
 </section>`
}

export async function mount(main,ctx){
 styleSheet()
 main.innerHTML='<div class="lx bt" translate="no"></div>'
 const el=main.firstElementChild,look=sel=>el.querySelector(sel),value=k=>look('[name="'+k+'"]')?.value,asset=()=>assets[current]
 if(!assets.length)assets.push(await create(testImage(),'calibration-16.png',true))
 function selectAsset(i){current=i;selectedLane=selectedBand=0;step='position';zoom=1;hide=false;tool='move';render()}
 function render(){
    if(!el.isConnected)return
    const a=asset(),p=a.p
    validate(p,a.im)
    selectedLane=coordinates(selectedLane,p.lanes.length);selectedBand=coordinates(selectedBand,p.rows.length)
    const view=step==='position'?`<div class="bt-editor">${workImage(a)}${control(a)}</div>`:step==='labels'?labels(a):step==='quant'?quantification(a,measure(a.im,p)):output(a,measure(a.im,p))
    const old=look('.bt-viewport'),sx=old?.scrollLeft||0,sy=old?.scrollTop||0
    el.innerHTML=nav(a)+view+referenceText()
    const vp=look('.bt-viewport');if(vp){vp.scrollLeft=sx;vp.scrollTop=sy;attach(a)}
 }
 function change(op,fn,details={},redraw=true){
   const a=asset(),before=snapshot(a)
   try{fn(a.p);validate(a.p,a.im);history(a,before,op,details)}
   catch(e){a.p={...before,audit:a.p.audit};render();throw e}
   if(redraw)render()
 }
 function attach(a){
    const svg=look('.bt-overlay')
    let down=null
    const pointer=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
    svg.onpointerdown=e=>{
       const v=e.target.closest('[data-tool]')
       if(hide||e.button!==0||!v)return
       e.preventDefault()
       const part=v.dataset.tool
       if(v.dataset.i!=null)selectedLane=Number(v.dataset.i)
       if(v.dataset.j!=null)selectedBand=Number(v.dataset.j)
       down={id:e.pointerId,part:part==='move'&&tool==='nudge'?'nudge':part,marker:Number(v.dataset.m),start:pointer(e),before:snapshot(a),moved:false}
       svg.setPointerCapture(e.pointerId)
    }
    svg.onpointermove=e=>{
       if(!down||e.pointerId!==down.id)return
       const pt=pointer(e),dx=Math.round(pt.x-down.start.x),dy=Math.round(pt.y-down.start.y)
       const p=structuredClone(down.before)
       if(down.part==='marker')p.markers[down.marker].y=clamp(p.markers[down.marker].y+dy,0,p.height-1)
       else shift(p,selectedLane,selectedBand,dx,dy,down.part)
       a.p={...p,audit:a.p.audit};down.moved=dx!==0||dy!==0
       svg.innerHTML=overlays(a)
    }
    const finish=e=>{
      if(!down||e.pointerId!==down.id)return
      if(e.type==='pointercancel')a.p={...down.before,audit:a.p.audit}
      else if(down.moved)history(a,down.before,'drag',{tool:down.part,lane:selectedLane+1,band:selectedBand+1,after:a.p.lanes[selectedLane]&&a.p.rows[selectedBand]?rect(a.p,selectedLane,selectedBand):null})
      down=null;render()
    }
    svg.onpointerup=finish;svg.onpointercancel=finish
 }
 const warn=e=>ctx.warn(e.message||String(e))
 function setRole(p,j,v){if(v==='reference')for(const b of p.rows)if(b.role==='reference')b.role='target';p.rows[j].role=v}
 const logFields=new Set(['mode','sensitivity','method','bit','gap','depth','unit','x','w','y','h','offset','rowRole'])
 el.onchange=async({target:f})=>{
    const a=asset(),p=a.p,k=f.name||'',v=f.value,i=selectedLane,j=selectedBand
    if(!k||k==='count')return
    try{
      if(f.type==='number'&&!f.checkValidity()||f.type==='number'&&!v){render();throw Error(t('请输入允许范围内的数值。','Enter a value inside the allowed range.'))}
      if(k==='source'){
        const files=[...f.files]
        if(!files.length)return
        await ctx.work(t('在浏览器中解码原图','Decoding originals locally'),async()=>{
          let last=assets.length
          const errors=[]
          for(const file of files){
             try{assets.push(await create(await filesSafe(file),file.name))}catch(e){errors.push(file.name+' · '+e.message)}
          }
          if(assets.length>last)selectAsset(last)
          if(errors.length)ctx.warn(errors.join(' | '))
        })
        return
      }
      if(k==='restore'){
        const file=f.files[0]
        if(!file)return
        if(file.size>5000000)throw Error(t('标注文件过大。','Project file is too large.'))
        const old=validate(JSON.parse(await file.text()),a.im)
        if(old.demo!==p.demo)throw Error(t('教学标注不能与实验图混用。','Practice data must stay separate.'))
        if(confirm(t('读取同一原图的标注？当前标注可通过撤销恢复。','Load matching annotations? Undo restores the current positions.'))){
          a.done.push(snapshot(a));a.redo=[];a.p=old;log(a.p,'restore');render()
        }
        return
      }
      if(k==='asset'){selectAsset(+v);return}
      if(k==='plane'){
        const present=assets.findIndex(z=>z.im.hash===a.im.hash&&z.p.page===+v)
        if(present>=0)selectAsset(present)
        else{assets.push(await create(a.bytes,a.name,false,+v));selectAsset(assets.length-1)}
        return
      }
      if(k==='lane'){selectedLane=+v;render();return}
      if(k==='band'){selectedBand=+v;render();return}
      const [group,index,column]=k.split('-'),meta={key:k,value:f.type==='checkbox'?f.checked:v}
      if(group==='meta'){
        const previouslyReviewed=p.flags.reviewed
        change('metadata',p=>{p[index]=v.slice(0,1200)},meta,false)
        const undo=look('[data-act="undo"]');if(undo)undo.disabled=false
        for(const [flag,v] of Object.entries(p.flags)){const ck=look('[name="flag-'+flag+'"]');if(ck)ck.checked=v}
        const redo=look('[data-act="redo"]');if(redo)redo.disabled=true
        if(previouslyReviewed&&!p.flags.reviewed)render()
        return
      }
      if(group==='flag'){change('review',p=>{p.flags[index]=f.checked},meta);return}
      if(group==='lane'||group==='bn'){
         change('labels',p=>{
            if(group==='bn')p.rows[+index].name=v
            else p.lanes[+index][column]=v
         },meta,false)
         const undo=look('[data-act="undo"]');if(undo)undo.disabled=false
         if(look('.bt-overlay'))look('.bt-overlay').innerHTML=overlays(a)
         if((column==='role'||column==='name')&&look('[data-marker-controls]'))look('[data-marker-controls]').innerHTML=markerControls(a)
         return
      }
      if(group==='br'){change('row',p=>setRole(p,+index,v),meta);return}
      if(group==='my'||group==='mv'){change('marker',p=>p.markers[+index][group==='my'?'y':'value']=+v,meta);return}
      if(!logFields.has(k))return
      if(['x','w'].includes(k))change('lane',p=>p.lanes[i][k]=+v,meta)
      else if(['y','h','offset','rowRole'].includes(k))change('row',p=>{
         if(k==='offset')p.rows[j].offsets[i]=+v
         else if(k==='rowRole')setRole(p,j,v)
         else p.rows[j][k]=+v
      },meta)
      else change('adjust',p=>{p[k]=typeof p[k]==='number'?+v:v;if(k==='mode'||k==='bit')p.flags.linear=false},meta)
    }catch(e){warn(e);if(f.type==='file')f.value=''}
 }
 useButtons(el,ctx,{
    addFile:()=>look('[name="source"]').click(),restore:()=>look('[name="restore"]').click(),
    project:()=>save('blot-'+asset().im.hash.slice(0,9)+'-'+(asset().p.page+1)+'.json',JSON.stringify(asset().p,null,2),'application/json'),
    undo:()=>{timeTravel(asset(),false);render()},redo:()=>{timeTravel(asset(),true);render()},
    step:b=>{step=b.dataset.step;render();el.querySelector('.bt-tabs').scrollIntoView({block:'nearest'})},
    close:()=>{if(assets.length<=1||!confirm(t('仅关闭这个图版的内存副本，未导出的标注将丢失。继续吗？','Close this in-memory panel? Any unexported changes to it will be lost.')))return;assets.splice(current,1);selectAsset(0)},
    in:()=>{zoom=Math.min(4,zoom+.5);render()},out:()=>{zoom=Math.max(1,zoom-.5);render()},
    hide:()=>{hide=!hide;render()},nudge:()=>{tool=tool==='nudge'?'move':'nudge';hide=false;render()},
    guess:()=>change('guess',p=>{
       const f=guess(asset().im,p.mode,p.sensitivity)
       if(!f.lanes.length&&!f.rows.length)throw Error(t('信号不足，请手动添加泳道或条带行。','Insufficient contrast. Add a lane or band row manually.'))
       p.lanes=f.lanes.map((x,i)=>f.lanes.length===p.lanes.length?{...p.lanes[i],x:x.x,w:x.w}:x)
       p.rows=f.rows.map((x,i)=>f.rows.length===p.rows.length?{...x,name:p.rows[i].name,role:p.rows[i].role}:x)
       selectedLane=selectedBand=0
    },{sensitivity:asset().p.sensitivity,mode:asset().p.mode}),
    equal:()=>change('equal',p=>{
       const count=Number(value('count'))
       if(!Number.isInteger(count)||count<1||count>48)throw Error(t('请输入 1–48 条泳道。','Enter 1–48 lanes.'))
       p.lanes=evenly(asset().im,count).map((l,i)=>p.lanes.length===count?{...p.lanes[i],x:l.x,w:l.w}:l);p.rows.forEach(b=>b.offsets={})
    }),
    appendLane:()=>change('add',p=>{
       if(p.lanes.length>=48)throw Error('Maximum 48 lanes')
       const ix=selectedLane+(p.lanes.length?1:0),l=p.lanes[selectedLane],w=l?.w||Math.max(3,Math.floor(p.width/12))
       const a=initialLane(l?l.x+l.w+5:Math.floor(p.width*.1),w,p.lanes.length,p.width)
       p.lanes.splice(ix,0,a)
       for(const b of p.rows)b.offsets=Object.fromEntries(Object.entries(b.offsets).map(([k,x])=>[+k>=ix?+k+1:k,x]))
       selectedLane=ix
    }),
    removeLane:()=>change('remove',p=>{
       const i=selectedLane
       p.lanes.splice(i,1);p.rows.forEach(b=>b.offsets=Object.fromEntries(Object.entries(b.offsets).filter(([k])=>+k!==i).map(([k,v])=>[+k>i?+k-1:k,v])))
    }),
    sameWidth:()=>change('align',p=>{
       const w=p.lanes[selectedLane].w
       p.lanes.forEach(l=>{l.x=clamp(Math.round(l.x+(l.w-w)/2),0,p.width-w);l.w=w})
    }),
    appendBand:()=>change('add',p=>{
       if(p.rows.length>=24)throw Error('Maximum 24 band rows')
       const b=p.rows[selectedBand],hh=b?.h||Math.max(4,Math.floor(p.height/15))
       selectedBand=p.rows.length;p.rows.push(rowBand(b?b.y+2*hh:p.height/3,hh,selectedBand,p.height))
    }),
    removeBand:()=>change('remove',p=>p.rows.splice(selectedBand,1)),
    straight:()=>change('align',p=>p.rows[selectedBand].offsets={}),
    peakDetect:()=>{
       const a=asset(),lane=a.p.lanes[+look('[name="peakLane"]').value]
       const peaks=detectPeaks(a.im,lane,a.p.mode,a.p.sensitivity)
       if(!peaks.length)throw Error(t('没有检出可用标尺峰，请手动填写。','No distinct peaks. Enter positions manually.'))
       look('[name="peakY"]').value=peaks.map(v=>v.y).join(', ')
       look('[data-peakmsg]').textContent=t('检出候选峰 ','Candidate peaks · ')+peaks.length+t(' 个。请核对位置后填写数值，应用前不改动标注。',' · Review before applying any sizes.')
    },
    markerApply:()=>change('marker',p=>{p.markers=parseMarks(look('[name="peakY"]').value,look('[name="peakValue"]').value,p.height)}),
    mark:()=>change('marker',p=>{
       if(p.markers.length>=32)throw Error('Maximum 32 markers')
       const [item]=parseMarks(look('[name="marker-y"]').value,look('[name="marker-value"]').value,p.height)
       const ps=p.markers.concat(item).sort((a,b)=>a.y-b.y)
       p.markers=parseMarks(ps.map(m=>m.y).join(','),ps.map(m=>m.value).join(','),p.height)
    }),
    delMark:b=>change('marker',p=>p.markers.splice(+b.dataset.i,1)),
    studio:()=>{const a=asset(),q=measure(a.im,a.p);sendTo('figstudio',{title:a.p.panel,figures:[packageFigure(blotSVG(a),a.p.panel,(a.p.demo?'SIMULATION / ':'')+a.p.hash,quantities(a.p,q)['measurements.csv'],methods(a,q),captureReading(blotRead(a,q)))]})},
    svg:()=>save('blot-figure.svg',blotSVG(asset()),'image/svg+xml'),
    contextSVG:()=>save('blot-context.svg',inset(asset(),asset().url),'image/svg+xml'),
    contextPNG:async()=>save('blot-context.png',await asPNG(inset(asset(),asset().url),4323)),
    contextCSV:()=>save('blot-coordinates.csv',cropTable(asset().p),'text/csv'),
    qcsvg:()=>save('blot-audit.svg',blotSVG(asset(),true),'image/svg+xml'),
    png:async()=>save('blot-figure.png',await asPNG(blotSVG(asset()),4323)),
    theme:()=>window.FigTheme?.open?.(),
    quant:()=>{const a=asset();save('blot-results.zip',zip(quantities(a.p,measure(a.im,a.p))),'application/zip')},
    roi:()=>{const a=asset(),data=roiBundle(a.p,measure(a.im,a.p));if(!data)throw Error(t('请先选择定量区域。','Add sample regions first.'));save('RoiSet.zip',data,'application/zip')},
    package:()=>ctx.work(t('整理原始图、标尺与复核记录','Packaging images and review records'),async()=>{
       const list=assets.filter(a=>a.p.demo===asset().p.demo)
       const bytes=await evidence(list)
       save((asset().p.demo?'DEMO-':'')+'blot-source-bundle.zip',bytes,'application/zip')
    })
 })
 listenWhileMounted(el,render);listenWhileMounted(el,render,'lab-palette');render()
}
