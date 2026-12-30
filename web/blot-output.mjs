import {csv,h,zip,t,n,save,palette,svgFrame,svgLine as line,svgText as text} from './labkit.mjs?v=4f315cf3fdc053'
import {inset,cropTable,windows} from './blot-insets.mjs?v=4f315cf3fdc053'
import {auditTable} from './blot-markers.mjs?v=4f315cf3fdc053'
import {rect,imagejROI,measure,clamp} from './blot-core.mjs?v=4f315cf3fdc053'
import {xy,short,manuscript} from './atlas-chart.mjs?v=4f315cf3fdc053'
export function warning(k){
 const catalog={
    lossy:t('JPEG 为有损图，只作查看和预标注。定量请换用未经压缩或无损原图。','JPEG is lossy. For quantification replace this preview with an uncompressed or lossless original.'),
    rgb:t('RGB 转为加权灰度。多通道实验请分别导入原始通道，检查是否有单通道饱和。','RGB is mapped to weighted grayscale. Load original channels separately and inspect each channel for saturation.'),
    metadata:t('补充图号、实验编号与采集或曝光信息。','Supply panel, acquisition ID and exposure information.'),
    ladder:t('未指定标记泳道。若标记在另一张图，请在说明中注明。','No marker lane. Document if the marker was imaged separately.'),
    markers:t('至少添加两个实测标尺点，数值应沿迁移方向递减。','Add at least two measured marker positions in descending order.'),
    uncropped:t('尚未确认这是未裁剪、未经局部修改的原始图。','Uncropped, locally unmodified source has not been confirmed.'),
    exclusion:t('请记录每个排除泳道的原因。','Document every excluded lane.'),
    empty:t('至少保留一个样本泳道和一个目标行。','At least one sample lane and one target row are needed.'),
    names:t('泳道和条带行名称需非空且各自唯一。','Use distinct, nonempty lane and row labels.'),
    same:t('确认目标与内参的对应关系、来源和采集条件。','Confirm matched loading controls, source and acquisition conditions.'),
    review:t('尚未签名确认泳道与条带框。','Lane and band positions await signed review.'),
    linear:t('需人工确认定量在线性响应范围内。','Quantification requires manual confirmation of linear exposure.'),
    mixed:t('同一独立样本编号出现在不同分组。配对设计请另作统计。','A unit occurs in different groups. Use a separate paired analysis.'),
    replicate:t('填写分组和生物学重复编号后，才能纳入分组图。','Enter groups and biological unit IDs for group summaries.'),
    one_side:t('背景仅一侧可用，或两侧都不可用。请核查局部背景。','Background is missing on at least one side. Check nearby pixels.'),
    low_background:t('可用背景不足。','Too little background.'),
    overlap:t('条带框相交。','Overlapping band rectangles.'),
    lane_overlap:t('泳道交叠。请重新定位泳道。','Lane bounds overlap. Reposition the lanes.'),
    nonpositive:t('背景扣除后的净信号不为正。','Non-positive background-corrected signal.'),
    range:t('实测像素超过设定量程。','Signal exceeds the declared detector range.'),
    saturation:t('信号达到数字量程端点，可能发生截断。','Signal hits the digital endpoint. Possible saturation.'),
    invalid_control:t('对应内参未通过质控。','The matched control failed QC.')
 }
 return Object.hasOwn(catalog,k)?catalog[k]:String(k)
}
export const fileLabel=(i)=>'panel_'+String(i+1).padStart(2,'0')
export const pngURL=buf=>{
 let v=''
 for(let i=0;i<buf.length;i+=8192)v+=String.fromCharCode(...buf.subarray(i,i+8192))
 return 'data:image/png;base64,'+btoa(v)
}
export function spread(items,lo,hi,gap=16){
 const a=items.slice().sort((a,b)=>a.y-b.y)
 const dy=Math.min(gap,(hi-lo)/Math.max(a.length-1,1))
 let prev=lo-dy
 for(const s of a){s.pos=Math.max(prev+dy,Math.min(hi,s.y));prev=s.pos}
 let last=hi+dy
 for(const s of a.slice().reverse()){s.pos=Math.min(s.pos,last-dy);last=s.pos}
 return a
}
export function blotSVG(asset,qc=false){
 const {im,p}=asset,colors=palette(),left=108,top=128,width=812,height=width*im.height/im.width
 const bottom=top+height,unit=width/im.width,right=width+left
 const topAdd=Math.max(0,Math.max(p.markers.length,p.rows.length)*16-height)/2
 const makeY=y=>top+unit*y,makeX=x=>left+unit*x
 let s=text(8,19,short(p.panel||'a',36),17,'start','font-weight="700"')
 if(p.demo)s+=text(1028,19,t('模拟校准图 · 不可用于论文','Synthetic calibration pattern · not for publication'),14,'end','fill="#91401f" font-weight="bold"')
 const data=asset.url||pngURL(im.preview)
 s+=`<image x="${left}" y="${top}" width="${width}" height="${height}" href="${h(data)}" preserveAspectRatio="xMidYMid meet"/>`
 s+=line(left,top-1,right,top-1,'#667885',1)+line(left,bottom+1,right,bottom+1,'#667885',1)
 if(p.markers.length)s+=text(left-16,top-13,p.unit,13,'end','font-weight="600"')
 const marks=spread(p.markers.map(m=>({y:makeY(m.y),v:m.value})),top+4,bottom-4)
 for(const v of marks){
    s+=line(left-7,v.y,left-1,v.y)+line(left-7,v.y,left-13,v.pos)+text(left-17,v.pos+4,v.v,13,'end')
 }
 const labels=spread(p.rows.map(b=>({y:makeY(b.y+b.h/2),b})).filter(x=>x.b.role!=='ignore'),top+4,bottom-4)
 for(const {y,b,pos} of labels){
   s+=line(right+2,y,right+8,y)+line(right+8,y,right+15,pos)+text(right+19,pos+4,short(b.name,12),13,'start',b.role==='reference'?'font-weight="600"':'')
 }
 for(let i=0;i<p.lanes.length;i++){
    const l=p.lanes[i],x=makeX(l.x+l.w/2)
    s+=line(x,top-6,x,top-2)+text(x+4,top-10,short(l.name,12),13,'start',`transform="rotate(-64 ${x+4} ${top-10})"`)
    s+=text(x,bottom+22,l.role==='excluded'?'×':l.role==='marker'?'M':i+1,13,'middle',l.role==='excluded'?'font-weight="700"':'')
    if(qc){
       const color=l.role==='marker'?colors[2]:l.role==='excluded'?'#758089':colors[0]
       s+=`<rect x="${makeX(l.x)}" y="${top}" width="${l.w*unit}" height="${height}" stroke="${color}" stroke-width="1.05" stroke-dasharray="4 4" fill="none"/>`
       if(l.role==='sample')for(const [j,row] of p.rows.entries()){
          if(row.role==='ignore')continue
          const r=rect(p,i,j)
          s+=`<rect x="${makeX(r.x)}" y="${makeY(r.y)}" width="${r.w*unit}" height="${r.h*unit}" fill="none" stroke="${row.role==='reference'?colors[2]:colors[1]}" stroke-width="1.65"><title>${h(l.name+' / '+row.name)}</title></rect>`
       }
    }
    if(!l.group||l.role!=='sample'||i&&p.lanes[i-1].role==='sample'&&p.lanes[i-1].group===l.group)continue
    let end=i
    while(end+1<p.lanes.length&&p.lanes[end+1].role==='sample'&&p.lanes[end+1].group===l.group)end++
    const x1=makeX(l.x),x2=makeX(p.lanes[end].x+p.lanes[end].w)
    s+=line(x1,48,x2,48,'#253540',1.5)
    if(x2-x1>20)s+=text((x1+x2)/2,42,short(l.group,Math.floor((x2-x1)/7)),13,'middle')
 }
 if(qc)s+=text(10,bottom+49,t('仅供复核 · 方框表示定量选区','Audit only · boxes indicate analysis regions'),12,'start','fill="#894524"')
 if(!p.flags.reviewed||!p.reviewer.trim())s+=text(1026,bottom+49,t('候选标注 · 尚未复核','Candidate annotations · review pending'),12,'end','fill="#8c4931"')
 return svgFrame(s,1036,bottom+63,p.panel+(qc?' · ROI':'')+(p.demo?' · simulation':''),183)
}
export function groupSVG(p,q){
 const colors=palette(),series=[]
 const ids=Array.from(new Set(q.grouped.map(r=>r.row)))
 for(const j of ids){
    const sets=q.grouped.filter(x=>x.row===j)
    for(let st=0;st<sets.length;st+=6){
       const part=sets.slice(st,st+6),all=part.map((r,i)=>({
          data:r.points.map((a,l)=>({x:i+.26*((l*37%101)/100-.5),y:a.value,label:a.unit+' · '+n(a.value)})),color:colors[i%colors.length],shape:i%4,opacity:.85,r:4.5
       }))
       all.push({data:part.map((r,i)=>({x:i+.19,y:r.mean,lo:r.sd===null?null:r.mean-r.sd,hi:r.sd===null?null:r.mean+r.sd})),color:'#142e42',shape:3,r:5.5,errors:true})
       series.push(xy({title:part[0].label+(p.demo?' · DEMO':''),xlabel:t('分组（独立样本数）','Group (independent units)'),ylabel:q.ref<0?t('校正积分信号','Corrected integrated signal'):t('目标 / 内参','Target / loading control'),series:all,xd:[-.42,part.length-.52],xticks:part.map((r,i)=>i),labelsX:part.map(x=>short(x.group,5)+' ('+x.n+')'),names:false,zero:true,caption:t('菱形为均值，误差线为 ±1 SD。技术重复先取均值。','Diamond = mean ± SD. Technical replicates are averaged first.')}))
    }
 }
 return series.map(a=>manuscript([[a]],t('定量结果','Quantification')))
}
export function quantities(p,q){
 const rows=q.data.map(r=>({...r,flags:r.flags.join('|'),reviewer:p.reviewer,reviewed:p.flags.reviewed,source:p.hash,plane:p.page+1,simulation:p.demo}))
 const out={'edit-history.csv':auditTable(p),'measurements.csv':rows.length?csv(rows):'','lanes.csv':csv(p.lanes.map((l,i)=>({number:i+1,...l}))),
   'marker_positions.csv':csv(p.markers.map(m=>({...m,unit:p.unit}))),
   'review.txt':q.checkList.map(k=>k+' — '+warning(k)).join('\n')||t('自动检查未发现所列问题，仍需作者审阅。','No automatic flags. Author review is still required.')}
 if(q.grouped.length){
   out['groups.csv']=csv(q.grouped.map(({points,...r})=>r))
   out['independent_units.csv']=csv(q.grouped.flatMap(g=>g.points.map(v=>({target:g.label,group:g.group,...v}))))
 }
 return out
}
export function roiBundle(p,q){
 const items={}
 for(const r of q.data)items['L'+String(r.lane).padStart(2,'0')+'_B'+String(r.row).padStart(2,'0')+'.roi']=imagejROI(r,p.page+1)
 return Object.keys(items).length?zip(items):null
}
export function methods(asset,q){
 const {im,p,name}=asset
 return [
    t('图版','Panel')+' '+p.panel+' · '+(p.demo?'SIMULATION · ':'')+name+' · '+im.kind.toUpperCase()+' · '+im.width+' × '+im.height+' px · '+im.depth+' bit · '+(p.page+1)+' / '+im.pages,
    p.reference+' · '+p.exposure,
    t('原始文件保留于 source 目录。图版为未经局部调整的完整平面。预览及 PDF 将原始量程线性映射至 8 位，定量使用源文件位深。行与泳道标注在图像之外，× 仅表示不参与定量。','Original bytes are retained in source/. The full plane is displayed with no local adjustment. Preview and PDF map the full source range to 8 bits. Measurements use the source bit depth. Lane and band labels are external. × marks a lane excluded from quantification.'),
    t('通道与背景','Channel and background')+' · '+(im.channels<3?'grayscale':'0.2126R + 0.7152G + 0.0722B')+' · '+p.mode+' · '+p.method+' · gap '+p.gap+' px · strips '+p.depth+' px · '+p.bit+' effective bits',
    t('背景使用同一泳道上下两侧条带，剔除所有其他定量框覆盖的像素。暗带净信号为选区面积乘以背景与区内均值之差，亮带反向。负值在原始表内保留。灰度不代表绝对含量。','Background strips above and below each lane region exclude other rectangles. Net dark signal is area times background minus area times mean intensity. Bright bands use the opposite sign. Negative values are preserved. Signal is not absolute abundance.'),
    t('在线性范围与配对关系经人工确认后，使用同泳道目标与内参净信号之比。若无内参，仅给出校正积分信号。技术重复先按独立样本编号取均值，各组展示独立样本点、均值与样本标准差。','After confirmation of linearity and matching, the ratio uses net target and loading control signals in the same lane. Without a control, only corrected signal is shown. Technical replicates are averaged by independent unit before reporting points, group means and sample SDs.'),
    t('标尺以相邻实测点作对数线性内插，禁用外推。迁移位置不能单独证明分子身份。','Size uses local log-linear interpolation between adjacent measured markers only. Migration alone does not establish identity.'),
    'SHA-256 '+im.hash,'Reviewer '+p.reviewer,'QC '+q.checkList.join(', '),p.notes
 ].join('\n\n')
}

export async function evidencePDF(assets){
 const {PDFDocument,StandardFonts,rgb}=await import('./vendor/papers.mjs')
 const doc=await PDFDocument.create()
 doc.setTitle('S1 raw images · ResearchLab');doc.setCreator('ResearchLab')
 const plain=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold)
 let font
 if(assets.some(a=>/[^\x20-\x7E\n]/.test(a.name+JSON.stringify({...a.p,audit:[]})))){
    const [{default:fontkit},response]=await Promise.all([import('./vendor/paperfont.mjs'),fetch(new URL(globalThis.FullResearch?'../runtime/NotoSC.ttf':'./vendor/NotoSC.ttf',import.meta.url))])
    if(!response.ok)throw Error(t('中文字体加载失败。','Chinese typeface could not be loaded.'))
    doc.registerFontkit(fontkit)
    font=await doc.embedFont(await response.arrayBuffer(),{subset:false})
 }
 const colour=rgb(.10,.18,.24),muted=rgb(.29,.37,.43)
 const draw=(page,msg,x,y,size=9,max=530,strong=false)=>{
    let value=String(msg||'').replace(/[\t\n\r\x00-\x1f]/g,' ')
    const f=/[^\x20-\xff]/.test(value)?font||plain:strong?bold:plain
    if(!font)value=value.replace(/[^\x20-\xff]/g,'-')
    value=value.slice(0,250)
    while(value.length>2&&f.widthOfTextAtSize(value,size)>max)value=value.slice(0,-1)
    if(value.length<String(msg||'').length&&value.length>4)value=value.slice(0,-3)+'...'
    if(value)page.drawText(value,{x,y,size,font:f,color:strong?colour:muted})
 }
 for(const [i,asset] of assets.entries()){
    const {im,p,name}=asset,q=measure(im,p),page=doc.addPage([842,595])
    const image=await doc.embedPng(im.preview)
    draw(page,'S1  /  '+fileLabel(i)+'   ·   '+p.panel,30,557,14,475,true)
    draw(page,p.demo?'SIMULATION ONLY':p.flags.complete&&p.flags.reviewed&&p.reviewer.trim()?'UNCROPPED  /  REVIEWED':'RAW FIELD  /  REVIEW PENDING',567,559,10,244,true)
    draw(page,name+'   |   '+im.width+' x '+im.height+' px   |   '+im.depth+' bit   |   page '+(im.page+1)+' / '+im.pages+'   |   '+p.exposure,30,536,10,785)
    const fit=Math.min(654/im.width,339/im.height),w=fit*im.width,h=fit*im.height,x=(842-w)/2,y=137+(339-h)/2
    page.drawImage(image,{x,y,width:w,height:h})
    const rule=(x1,y1,x2,y2)=>page.drawLine({start:{x:x1,y:y1},end:{x:x2,y:y2},thickness:.7,color:colour})
    if(p.markers.length)draw(page,p.unit,x-43,y+h+5,8,38,true)
    for(const a of spread(p.markers.map(m=>({y:y+h-fit*m.y,label:m.value})),y+2,y+h-1,12)){
       rule(x-11,a.pos,x-5,a.y);rule(x-5,a.y,x-1,a.y);draw(page,String(a.label),x-48,a.pos-3,8,35)
    }
    for(const a of spread(p.rows.filter(r=>r.role!=='ignore').map(r=>({y:y+h-fit*(r.y+r.h/2),label:r.name})),y+2,y+h-1,12)){
       rule(x+w+1,a.y,x+w+5,a.y);rule(x+w+5,a.y,x+w+10,a.pos);draw(page,a.label,x+w+14,a.pos-3,8,Math.min(128,811-x-w-14))
    }
    for(const [j,l] of p.lanes.entries()){
       const cx=x+fit*(l.x+l.w/2)
       rule(cx,y+h+2,cx,y+h+6)
       const label=l.role==='excluded'?'X':l.role==='marker'?'M':String(j+1)
       draw(page,label,cx-3,y+h+9,8,16,true)
    }
    draw(page,'Source SHA-256   '+im.hash,30,98,9)
    draw(page,'Full field. Labels outside pixels. M = marker, X = excluded. Original file and editable labels are included separately.',30,78,9,790)
    draw(page,'Display uses full-range 8-bit mapping. Measurements use source depth. See lanes.csv for mapping and exclusions.',30,63,9,790)
    draw(page,'Acquisition   '+(p.reference||'Pending')+'   |   Reviewer   '+(p.reviewer||'Pending')+'   |   Automatic flags   '+q.checkList.length,30,44,9.5,790,true)
    draw(page,p.notes,30,27,8,780)
    for(let j=0;j<p.lanes.length;j+=22){
       const note=doc.addPage([595,842])
       draw(note,fileLabel(i)+'   /   '+p.panel+'    |    Lane key',33,802,14,525,true)
       draw(note,'Numbers follow the physical order of lanes. The original field is preserved.',33,777,9)
       const xx=[34,70,182,252,329,399]
       ;['ID','Label','Role','Group','Unit','Reason / notes'].forEach((z,b)=>draw(note,z,xx[b],736,9,92,true))
       p.lanes.slice(j,j+22).forEach((l,k)=>{
          [String(j+k+1),l.name,l.role,l.group,l.unit,l.note].forEach((z,b)=>draw(note,z,xx[b],710-k*26,8.7,(xx[b+1]||562)-xx[b]-5))
       })
       draw(note,'Band rows   '+p.rows.map(r=>r.name+' / '+r.role).join('    '),33,102,8.5,531)
       draw(note,'Use the original image and laboratory records to confirm panel identity, exposure and marker positions.',33,78,8,531)
       draw(note,p.demo?'SYNTHETIC PRACTICE DATA':p.flags.linear?'Linearity confirmed by reviewer':'Linearity not confirmed',33,44,9.5,510,true)
    }
 }
 return doc.save()
}
export async function evidence(assets,{pdf=true}={}){
 const files={}
 const manifest=[]
 for(const [i,asset] of assets.entries()){
    const {p,bytes,name,im}=asset,q=measure(im,p),id=fileLabel(i),base=id+'/'
    files[base+'source/raw.'+({tiff:'tif',png:'png',jpeg:'jpg'})[im.kind]]=bytes
    files[base+'project.json']=JSON.stringify(p,null,2)
    files[base+'figure.svg']=blotSVG(asset)
    files[base+'audit_overlay.svg']=blotSVG(asset,true)
    if(windows(p).length){
       files[base+'context_views.svg']=inset(asset,asset.url||pngURL(im.preview))
       files[base+'context_coordinates.csv']=cropTable(p)
    }
    files[base+'ImageJ_RoiSet.zip']=roiBundle(p,q)
    files[base+'methods.txt']=methods(asset,q)
    for(const [file,val] of Object.entries(quantities(p,q)))files[base+file]=val
    for(const [j,svg] of groupSVG(p,q).entries())files[base+'quantitative_'+(j+1)+'.svg']=svg
    manifest.push({id,panel:p.panel,source:name,sha256:im.hash,width:im.width,height:im.height,plane:p.page+1,bit_depth:im.depth,photometric:im.sourcePolarity,
      marker_unit:p.unit,linear:p.flags.linear,full:p.flags.complete,matched_control:p.flags.same,review:p.flags.reviewed,reviewer:p.reviewer,synthetic:p.demo,automatic_flags:q.checkList.join('|')})
 }
 if(pdf)files['S1_raw_images.pdf']=await evidencePDF(assets)
 files['source-index.csv']=csv(manifest)
 files['README.txt']=[
   'ResearchLab / gel and blot source bundle','',
   'Original bytes are preserved under panel_XX/source. Each SVG shows the complete image plane. ROI and QC overlays are separate.',
   'context_views.svg shows separated, full-width ranges of the same original plane. context_coordinates.csv uses zero-based positions and exclusive end. No lanes are spliced or substituted.',
   'Use ImageJ ROI Manager to open ImageJ_RoiSet.zip. Rectangles use original pixel coordinates, 0-based left/top and exclusive right/bottom.',
   'The edit-history.csv file records old and new values where available. Numeric measurements are based on the original signal, not the PNG preview.',
   'To restore annotations, open the matching source and load project.json. Check the SHA-256 and plane before editing.',
   'Review the flags, the source for each panel, linear range, exposure conditions, loading controls and any exclusions before submission.',
   'https://www.nature.com/ng/editorial-policies/image-integrity',
   'https://journals.plos.org/plosone/s/figures',
   'https://imagej.net/ij/docs/menus/analyze.html',
   '','原始文件保存在各面板的 source 子目录。投稿前请核对对应关系、未裁剪图、曝光、标尺和排除记录。示例为数值校准图，不能作为实验结果。'
 ].join('\n')
 return zip(files)
}
