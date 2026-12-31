import {colors,labels,axisRange,axes,plate,ink,white,light,muted,wash,mid,end,glyph,seg,mark,box,ci,seq,short,thin,tip} from './clinical-art.mjs?v=2828c03623818f'
import {photo,fitFrame,barList,records} from './biomed-art.mjs?v=2828c03623818f'
import {pct,dec,readNote} from './figure-reading.mjs?v=2828c03623818f'
import {attachNotes} from './analysis-plate.mjs?v=2828c03623818f'
export const links=[
 ['SegScale · Code','https://github.com/script-Yang/SegScale'],
 ['Checkpoint','https://huggingface.co/yscript/SegScale'],
 ['BUS-UCLM · Ultrasound','https://data.mendeley.com/datasets/7fvgj4jsp7/3'],
 ['Metrics Reloaded · Nature Methods','https://www.nature.com/articles/s41592-023-02151-z']
]
export const methods=t=>({prediction:t('导入预测记录','Imported prediction'),manual:t('人工轮廓','Manual polygons'),edited:t('人工修订','Edited contours'),binary:t('外部掩膜','External mask'),threshold:t('阈值分割','Threshold'),reference:t('参考轮廓往返','Reference round trip'),grabcut:'GrabCut'})
const own=t=>t('本页没有执行 SegScale 权重推理。','No SegScale checkpoint inference ran in this tab.')
const caveat=(r,t)=>r.method==='reference'?t('这是参考掩膜的格式转换检查。不能作为独立分割性能。','Reference conversion check only. These values do not measure independent segmentation performance.'):
 r.same_foreground?t('结果与参考完全相同。请排除重复导入后再评价。','Output coincides with the reference. Rule out reuse of labels before interpreting performance.'):
 r.method==='edited'||r.method==='manual'?t('含人工标注或修订，不能当作未干预的模型结果。','This includes manual labels or edits. It does not measure unassisted model performance.'):
 r.method==='prediction'?t('导入的记录只经过格式检查，预测来源和模型版本需另行证明。','Format checks alone cannot establish model identity or version.'):own(t)
const range=(t,u)=>t('距离按像素中心、四邻域边界计算，单位为 '+u+'。局部标注或任一前景为空时不计算边界距离。','Four-neighbour boundary pixel centres in '+u+'. Boundary metrics are unavailable for partial references or empty foregrounds.')
export function segFigure(src,r,v){
 const c=colors(v),t=labels(v),s=r.scores,title=methods(t)[r.method],key=src.demo?'BUS-UCLM · ALWI_005':t('用户图像','Uploaded image'),unit=r.spacing?'mm':'px'
 const warn=caveat(r,t),total=r.width*r.height,extent=r.area_mm2==null?r.area+' px²':dec(r.area_mm2,2)+' mm²'
 const spacing=r.spacing&&r.spacing[0]===r.spacing[1]?r.spacing[0]:null
 const size=`${r.width} × ${r.height} px`,domain=s?t(`比较在 ${s.domain_pixels} 个有效像素内进行。`,`Comparison uses ${s.domain_pixels} eligible pixels.`):t('未提供参考掩膜。','No reference mask was supplied.')
 const area=t(`完整图像中的结果前景为 ${extent}，占全图 ${pct(r.area/total)}。`,`Foreground area ${extent}, or ${pct(r.area/total)} of the full image.`)
 const overlap=s?t(`Dice 为 ${dec(s.dice)}，IoU 为 ${dec(s.iou)}。多出 ${s.fp} 个像素，漏掉 ${s.fn} 个。`,`Dice ${dec(s.dice)}, IoU ${dec(s.iou)}. ${s.fp} extra and ${s.fn} missed pixels.`):t('当前可报告面积和轮廓形态，无法估计重叠或边界精度。','Only area and outlines are available. Overlap and boundary accuracy are unknown.')
 const conclusion=!s?overlap:s.empty_both?t('双方前景均为空，按约定重合度为 1，没有提供阳性检出证据。','Both masks are empty. Overlap is 1 by convention. This gives no evidence of foreground detection.'):s.fp===0&&s.fn===0?r.method==='reference'?t('本次转换未改变有效区域内的前景像素。','The conversion preserved every foreground pixel within the scored region.'):t('本例有效区域内的前景与参考轮廓完全一致。需核实两者来源是否独立。','Foreground pixels agree exactly in the scored region. Check that the two masks have independent origins.'):s.fp===s.fn?t('多检和漏检的像素数相同。','False-positive and false-negative counts are equal.'):s.fp>s.fn?t('在本例有效区域中，多检的前景像素多于漏检像素。','Within the scored region, extra pixels outnumber missed pixels.'):t('在本例有效区域中，漏检像素多于多检像素。','Within the scored region, missed pixels outnumber extra pixels.')
 const single=t('单幅二维视野不能代表独立病例上的模型表现，也不能用于诊断。','A single 2D field does not establish performance across cases or support diagnosis.')
 const inset=v.fullField?null:r.inset,shape=inset?[inset.height,inset.width]:src.shape,base=inset?.image||src.image
 const dimensions=inset?inset.width+' × '+inset.height+' px':size
 const focus=inset?t('框内区域在 b、c 使用相同裁切。坐标从 0 开始，左上角为 ('+inset.x+', '+inset.y+')，尺寸为 '+dimensions+'。指标仍在原始评分域计算。','Panels b and c use the same native crop with zero-based origin ('+inset.x+', '+inset.y+') and extent '+dimensions+'. Scores use the full eligible field.'):t('三个面板均为全视野。','All panels show the full field.')
 function fieldView(w){
  const f=fitFrame(src.shape,3,38,w-6,244)
  let im=photo(src.shape,[src.image],3,38,w-6,244,spacing,'mm')
  if(inset){
   const {x,y,width,height}=inset
   im+=box(f.X(x),f.Y(y),f.k*width,f.k*height,'none','stroke="#18263b" stroke-width="2.7"')+box(f.X(x),f.Y(y),f.k*width,f.k*height,'none','stroke="#fff" stroke-width="1.5"')
  }
  return im
 }
 const charts=[],notes=[]
 function add(p,read,conclusion,limit,evidence=[]){
    charts.push(p);notes.push(readNote(p.name,p.caption,read,conclusion,limit,evidence))
 }
 const keyRow=(items,w)=>items.map(([label,col],i)=>seg(6+(w/items.length)*i,299,24+(w/items.length)*i,299,col,3)+glyph(30+(w/items.length)*i,303,label,13)).join('')
 add({name:t('全视野','Full field'),note:size,w:320,h:319,caption:key+'. '+t('显示输入的 RGB 图像。仅在有等距标定时显示比例尺。','RGB display of the source. A scale bar requires isotropic calibration.')+' '+focus,
 draw:w=>fieldView(w)+mid(w/2,303,r.spacing?r.spacing.map(x=>dec(x,4)).join(' × ')+' mm/px':t('像素间距未标定','Uncalibrated pixels'),13,muted)},
 t(`源图分辨率为 ${size}。`,`The source resolution is ${size}.`),r.spacing?t('面积按横纵像素间距换算。','Area uses both pixel spacings.'):t('保留像素单位，不推断物理尺寸。','Physical dimensions cannot be inferred without pixel spacing.'),t('源图是二维显示图。窗宽窗位、方向和采样间距需要与参考核对。','Confirm windowing, orientation and spacing against the reference.'))
 add({name:inset?t('局部边界','Boundary detail'):t('边界对照','Boundaries'),w:320,h:319,note:title,caption:t('浅蓝为结果边界，金色为参考边界。重合处优先显示结果。','Light blue, result. Gold, reference if supplied. The result is drawn on top.'),
 draw:w=>photo(shape,[base,inset?.outlines||r.outlines],3,38,w-6,244,spacing,'mm')+keyRow([[t('结果','Output'),'#51c8ff'],...(s?[[t('参考','Reference'),'#febc33']]:[])],w)},
 t(`由 ${r.rings.length} 条轮廓、${r.vertices} 个顶点构成。外轮廓总长 ${dec(r.external_length_px,1)} px。`,`${r.rings.length} rings and ${r.vertices} vertices. External contour length ${dec(r.external_length_px,1)} px.`),area,t('外轮廓长度不含孔洞。归一化顶点经像素取整后可能改变小结构。','External perimeter omits holes. Rounding normalized vertices can change small structures.'))
 add({name:s?t('像素误差','Pixel differences'):t('前景覆盖','Foreground'),note:dimensions,w:320,h:319,caption:s?t('蓝色表示一致前景，朱红为多检，琥珀为漏检。灰色为未评分区。','Blue, common foreground. Vermilion, extra pixels. Amber, missed pixels. Grey, unscored area.'):t('蓝色标记前景区域。','Blue indicates the foreground.'),
 draw:w=>photo(shape,[base,inset?.comparison||r.comparison],3,38,w-6,244,spacing,'mm')+keyRow(s?[[t('重合','Overlap'),'#1f76c4'],[t('多检','Extra'),'#de5134'],[t('漏检','Missed'),'#f7b42e']]:[[t('前景','Mask'),'#1f76c4']],w)},
 domain+' '+(s?overlap:area),conclusion,t('像素并非独立受试者，计数不能替代病例级验证。','Pixels are not independent participants. Validate across cases.'),s?[['TP',s.tp],['FP',s.fp],['FN',s.fn],['TN',s.tn]]:[])
 if(s){
    const scores=[['Dice',s.dice,c[0]],['IoU',s.iou,c[0]],[t('精确率','Precision'),s.precision,c[1]],[t('召回率','Recall'),s.recall,c[1]],['Boundary F1',s.boundary_f1,c[2]]]
    add({name:t('区域与边界重合度','Region and boundary scores'),note:s.partial?t('局部标注','Partial mask'):'0 – 1',w:494,h:263,caption:t(`指标均为 0–1，边界 F1 容差为 ${r.tolerance} ${unit}。横线表示不可估。`,`Scores range from 0 to 1. Boundary F1 tolerance ${r.tolerance} ${unit}. Dashes indicate unavailable metrics.`),
      draw:w=>{
       const X=a=>118+a*(w-193)
       let art=[0,.25,.5,.75,1].map(a=>seg(X(a),62,X(a),213,light,.8)+mid(X(a),49,a===0?'0':a===1?'1':a.toFixed(2),12,muted)).join('')
       art+=scores.map(([name,x],i)=>{
        const y=75+i*32
        return glyph(5,y+4,name,13.4)+end(w-6,y+4,Number.isFinite(x)?x.toFixed(3):'—',13.6,ink,550)+(Number.isFinite(x)?seg(X(0),y,X(x),y,'#a8b9cf',1.4)+mark(X(x),y,c[0],i===4?1:0,5.5,white,1.3):'')
       }).join('')
       return art+seg(4,222,w-6,222,light,.9)+mid(w/2,248,'Boundary F1  ·  '+t('容差','tolerance')+' '+r.tolerance+' '+unit,12.7,muted)}}, 
      overlap,conclusion,s.empty_both?conclusion:range(t,unit),scores.map(a=>[a[0],dec(a[1],5)]))
    const diag=[['TP',s.tp,c[0]],['FN',s.fn,c[1]],['FP',s.fp,c[1]],['TN',s.tn,muted]]
    const hd=dec(s.hd95,2),assd=dec(s.assd,2)
    add({name:t('像素分类与距离','Pixel counts and distances'),w:494,h:263,caption:t('行对应参考类别，列对应结果类别。HD95 取双向 95 百分位距离的较大值，ASSD 为双向平均距离的均值。','Rows, reference. Columns, output. HD95 takes the larger directed 95th percentile. ASSD averages the two directional mean distances.'),
      draw:w=>{
        const x1=276,x2=w-12
        const tabs=diag.map(([name,n,col],i)=>{
          const x=i%2?x2:x1,y=i<2?104:148
          return glyph(x-122,y,name,12.5,'start',muted)+end(x,y,String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' '),15,ink,550)
        }).join('')
        return glyph(5,50,t('参考标注','Reference'),12.8,'start',muted)+end(x1,50,t('结果前景','Output +'),13,muted)+end(x2,50,t('结果背景','Output −'),13,muted)+
        seg(4,63,w-6,63,ink,1)+glyph(5,104,t('前景','Foreground'),13.6)+seg(4,123,w-6,123,light,.9)+glyph(5,148,t('背景','Background'),13.6)+tabs+
        seg(4,171,w-6,171,ink,1)+glyph(5,203,'HD95',13.4)+end(x1,203,s.hd95==null?'—':hd+' '+unit,14.2,ink,550)+glyph(x1+30,203,'ASSD',13.4)+end(x2,203,s.assd==null?'—':assd+' '+unit,14.2,ink,550)+
        seg(4,222,w-6,222,light,.9)+mid(w/2,248,t('有效像素','Eligible pixels')+'   '+s.domain_pixels,12.7,muted)
      }},domain+' '+t(`HD95 为 ${hd} ${unit}，ASSD 为 ${assd} ${unit}。`,`HD95 ${hd} ${unit}, ASSD ${assd} ${unit}.`),s.hd95==null?t('当前不满足边界比较条件。','Boundary distances are unavailable for this case.'):t('结合边界距离和误差图可定位需要复核的区域。','Check the error map alongside boundary distances.'),range(t,unit))
 }else{
    const v0=[[t('像素数','Pixels'),r.area],[t('前景占比','Coverage'),pct(r.area/total)],[t('轮廓','Rings'),r.rings.length],[t('顶点','Vertices'),r.vertices]]
    add({name:t('几何摘要','Geometry'),h:110,caption:area,draw:w=>v0.map(([label,num],i)=>mid(w*(i+.5)/4,53,label,14,muted)+mid(w*(i+.5)/4,85,num,20,ink,700)).join('')},area,conclusion,single)
 }
 const plateName=t('二维分割复核','2D segmentation review')+' · '+title
 const p=plate({title:plateName,caption:charts.map(q=>q.caption).join(' '),v,rows:[charts.slice(0,3),charts.slice(3)],refs:links,subtitle:[key,title,size,inset?t('b、c 同一局部视野','b, c   matched detail'):null].filter(Boolean).join('   '),details:[{name:'segmentation',data:records([{method:r.method,area_px:r.area,area_mm2:r.area_mm2,vertices:r.vertices,dice:s?.dice,iou:s?.iou,tp:s?.tp,fp:s?.fp,fn:s?.fn,tn:s?.tn,hd95:s?.hd95,assd:s?.assd,unit,crop_x:inset?.x,crop_y:inset?.y,crop_w:inset?.width,crop_h:inset?.height}])}]})
 p.raster=true
 return attachNotes(p,v,readNote(plateName,p.caption,area+' '+domain+' '+overlap,conclusion,single,[['Area px',r.area],['Dice',s&&dec(s.dice,5)],['IoU',s&&dec(s.iou,5)]]),notes,false,warn)
}
export function batchFigure(d,v){
 const c=colors(v),t=labels(v)
 const title=t('按病例汇总的分割评价','Case-level segmentation scores')
 const cap=t('先在病例内平均，再对病例等权汇总。重抽样区间采用病例为单位的 2000 次百分位自助法。无效或截断结果按 0 分保留。','Average within cases, then weight cases equally. Percentile intervals use 2000 case-level bootstrap replicates. Invalid or truncated predictions contribute zero.')
 const labelsA=['Dice','IoU']
 const m=`Dice ${dec(d.macro[0])}, IoU ${dec(d.macro[1])}`
 const read=t(`${d.n} 条记录来自 ${d.cases} 例，${d.invalid} 条未通过格式或结束状态校验。${m}。`,`${d.n} records from ${d.cases} cases, with ${d.invalid} invalid results. ${m}.`)
 const conclusion=d.cases>1?t('结果概括当前病例的重合度。请分别核查空掩膜和失败记录。','This summarizes overlap for the submitted cases. Inspect empty masks and failures separately.'):t('仅一个病例，不计算病例间区间。','Only one case. Between-case intervals are unavailable.')
 const limit=t('切片 ID 必须按患者分组。若多幅图来自同一患者且病例标识错误，区间会失真。','Group multiple fields from the same patient. Inconsistent case IDs distort intervals.')
 const comp={name:t('病例等权均值','Equal-weight mean'),note:'n = '+d.cases,h:213,caption:cap,draw:w=>{
    const a=axes({L:103,R:712,T:49,B:164,x:axisRange([],{fixed:[-.015,1.015],ticks:[0,.2,.4,.6,.8,1]}),y:axisRange([],{fixed:[0,1]}),noY:true})
    return a.fg+end(w-12,47,t('均值 (95% CI)','Mean (95% CI)'),14,muted)+d.macro.map((val,j)=>{
       const y=73+j*55,be=d.ci?.[j]
       return end(82,y+5,labelsA[j],15,ink,700)+seg(a.X(0),y,a.X(1),y,light)+(be?ci(a.X(be[0]),a.X(be[1]),y,c[j]):'')+mark(a.X(val),y,c[j],j,6)+end(w-14,y+5,dec(val)+(be?'  ('+be.map(v=>dec(v)).join(', ')+')':''),14.5,ink,700)
    }).join('')
 }}
 const p=plate({v,title,caption:cap,rows:[[comp]],refs:links,details:[{name:'per-image',data:records(d.items)}]})
 const note=readNote(title,cap,read,conclusion,limit)
 return attachNotes(p,v,note,[note])
}
