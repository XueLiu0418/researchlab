import {ink,white,muted,rule,wash,light,seq,fmt,mix,box,seg,glyph,mid,end,tip,mark,colors,labels,plate,short} from './clinical-art.mjs?v=e268544052fa96'
import {dec,pct,readNote} from './figure-reading.mjs?v=e268544052fa96'
import {attachNotes} from './analysis-plate.mjs?v=e268544052fa96'
import {photo,histogram,stripKey,barList,records} from './biomed-art.mjs?v=e268544052fa96'

export const pathSources=[
 ['NuInsSeg · Scientific Data','https://www.nature.com/articles/s41597-024-03117-2'],
 ['HistoQC','https://pmc.ncbi.nlm.nih.gov/articles/PMC6552675/'],
 ['TIAToolbox','https://pubmed.ncbi.nlm.nih.gov/36168445/'],
 ['QuPath · Classifications','https://qupath.readthedocs.io/en/stable/docs/concepts/classifications.html'],
 ['scikit-image · HED','https://scikit-image.org/docs/stable/auto_examples/color_exposure/plot_ihc_color_separation.html']
]
export const gradeColors=['#4487d1','#edb92a','#e66a38','#ad2456']
const density=(r,t)=>r.mpp?t('个/mm²','per mm²'):t('个/万 px²','per 10⁴ px²')
export function tissueFigure(r,v={}){
 const t=labels(v),c=colors(v),a=r.summary,q=r.qc,e=r.scores,s=r.layers,ihc=r.stain==='ihc',mpp=r.mpp
 const title=ihc?t('免疫组化视野的染色与分级','Immunohistochemistry and intensity grades'):t('病理视野的组织与核形态','Tissue and nuclear morphology')
 const source=r.credit||(r.sample?(ihc?'CMMI · scikit-image':'NuInsSeg · '+r.sample):t('自有视野','Uploaded field'))
 const stain=ihc?'H–DAB':'H&E',unit=mpp?'µm²':'px²',dist=mpp?'µm':'px',dens=density(r,t)
 const type=r.source==='external'?t('外部掩膜','External labels'):r.source==='manual_h'?t('固定阈值','Fixed cutoff'):r.source==='quantile'?t('分位数阈值','Quantile'):'Otsu'
 const rows=[[],[]],notes=[]
 function add(p,read,conclusion,limit,E=[]){
    rows[notes.length<3?0:1].push({...p,w:320,h:p.h||376})
    notes.push(readNote(p.name,p.caption,read,conclusion,limit,E))
 }
 const raw=`${r.shape[1]} × ${r.shape[0]} px`,method=r.source==='external'?type:`${type} · H > ${dec(r.threshold,4)}`
 const note=t('画面内的组织像素作为面积分母。','Area measures use tissue pixels in the eligible region.')
 const limited=t('单个视野不能代表整张切片或患者。多个视野需按供者归组，不能把细胞核当作独立患者。','One field cannot represent a slide or patient. Group repeated fields by donor. Nuclei are not independent patients.')
 const advice=t('自动候选需逐区复核，重叠、截断和染色差异可造成误检与漏检。','Inspect candidates region by region. Overlap, clipping and stain variation can cause false detections or misses.')
 const gridkey=ihc?'positive_area':v.map==='coverage'?'area_fraction':v.map==='focus'?'lap_var':'density',isPct=['positive_area','area_fraction'].includes(gridkey)
 const gridTitle=ihc?t('DAB 阳性面积','DAB-positive area'):gridkey==='lap_var'?t('局部清晰度','Local sharpness'):isPct?t('核面积比例','Nuclear area fraction'):t('候选核密度','Candidate density')
 const gridUnit=isPct?'%':gridkey==='density'?dens:'Var(∇²)'
 const parts=r.tiles.filter(p=>p.tissue_px>=Math.max(20,p.width*p.height*.1)&&Number.isFinite(p[gridkey])).sort((a,b)=>a[gridkey]-b[gridkey])
 const lo=parts[0],hi=parts.at(-1),range=hi?.[gridkey]||1
 const gf=x=>isPct?pct(x,1):dec(x,2)
 const geo=p=>p?t(`第 ${p.iy+1} 行第 ${p.ix+1} 列`,`row ${p.iy+1}, column ${p.ix+1}`):'—'
 const labelUnit=mpp?dec(mpp,4)+' µm/px':t('未定标','Uncalibrated')
 const refText=e?(r.identical?t('参考与候选一致，请排除同源标注，不能作为独立验证。','Coincident reference and prediction. Rule out reused labels before validation.'):t(`与 ${e.reference} 个参考对象逐一比较，匹配 ${e.tp} 个，多检 ${e.fp} 个，漏检 ${e.fn} 个。`,`Against ${e.reference} reference objects, ${e.tp} matched, ${e.fp} were unmatched predictions and ${e.fn} were missed. `)):t('未提供独立参考，无法判断检出精度。','No independent reference was provided. Detection performance is unknown.')
 add({name:t('原始视野','Source field'),note:stain,caption:t(`${source}，${raw}，原始 RGB 视野。比例尺仅在提供像素尺寸后绘制。`,`${source}, ${raw}. RGB field. A scale bar is added only if pixel size is supplied.`),
 draw:w=>photo(r.shape,[r.image],2,34,316,307,mpp)+glyph(4,364,raw,13.6)+end(w-3,364,labelUnit,13.6,muted)},
 t(`全图中排除 ${q.ignored} 个像素，其余 ${q.roi} 个像素内含组织 ${q.tissue} 个，组织占比 ${pct(q.fraction)}。`,`After excluding ${q.ignored} pixels, ${q.tissue} of ${q.roi} eligible pixels were tissue (${pct(q.fraction)}).`),
 mpp?t(`像素尺寸设为 ${dec(mpp,4)} µm，组织面积为 ${dec(q.tissue*mpp*mpp/1e6,4)} mm²。`,`At ${dec(mpp,4)} µm per pixel, the tissue area is ${dec(q.tissue*mpp*mpp/1e6,4)} mm².`):t('尚无标定数据，长度和面积以像素为单位。','Pixel size is unknown. Length and area remain in pixel units.'),limited,
 [[t('有效像素','Eligible pixels'),q.roi],[t('组织','Tissue'),q.tissue],['RGB min <',r.white]])
 const channel=ihc?'DAB':'H',max=ihc?s.dmax:s.hmax
 add({name:t('分色通道','Stain channel'),note:channel,caption:t(`采用 HED 矩阵分离染色。${channel} 通道预览以组织第 99.5 百分位截顶，数值分析保留原始强度。`,`HED stain separation. Only the ${channel} preview is clipped at the tissue 99.5th percentile. Analysis uses unclipped intensities.`),
 draw:w=>photo(r.shape,[ihc?s.dab:s.h],2,34,316,293,mpp)+stripKey(10,338,w-20,'#000000','#ffffff','0',dec(max,4),'',channel)},
 ihc?t(`越亮表示 DAB 越强。按 DAB ≥ ${dec(r.cutoffs[0],4)} 计算，阳性像素占组织的 ${pct(a.pos_tissue)}。`,`Brighter pixels have stronger DAB. With DAB ≥ ${dec(r.cutoffs[0],4)}, ${pct(a.pos_tissue)} of tissue pixels were positive.`):
 t(`越亮表示苏木精信号越强。候选核的平均 H 信号中位数为 ${dec(a.signal.median,4)}，通道显示上限为 ${dec(max,4)}。`,`Brighter pixels have stronger hematoxylin. Median object mean H was ${dec(a.signal.median,4)}. Display ceiling ${dec(max,4)}.`),
 ihc?t('组织阳性面积的分母是组织像素，核周分级的分母是候选核数，两者不能互换。','Tissue positivity counts pixels. Per-object grades use candidate nuclei as the denominator.'):t('分色有助于核定位。背景与深染非核结构仍需核对。','Channel separation localizes potential nuclei. Confirm dark non-nuclear structures manually.'),
 t('默认染色向量未针对本批玻片标定，强度不能直接跨批解释。','Default stain vectors are not slide-calibrated. Intensities are not directly comparable across batches.'),
 [[channel+' P99.5',dec(max,5)],['H',dec(a.signal.median,5)]])
 
 const overlayDetail=ihc?t(`核掩膜向外延展 ${r.radius} px，重叠区归给最近的核。按 DAB 均值及 ${r.cutoffs.join(' / ')} 三个阈值分级。`,`Expand nuclei by ${r.radius} px, assigning overlaps to the nearest nucleus. Grades use mean DAB cutoffs ${r.cutoffs.join(' / ')}.`):t(`琥珀色为候选轮廓${e?'，浅蓝色为参考轮廓':''}。灰色为排除区域。`,`Amber outlines show candidates${e?', blue outlines show reference masks':''}. Grey indicates excluded pixels.`)
 add({name:t('核轮廓复核','Nuclear review'),note:'n = '+a.n,caption:method+'. '+overlayDetail,
 draw:w=>photo(r.shape,[r.image,s.overlay,!ihc&&s.reference],2,34,316,307,mpp)+(ihc?gradeColors.map((color,i)=>box(23+i*72,352,13,13,color)+glyph(44+72*i,364,i?i+'+':'0',13.6)).join(''):seg(5,360,23,360,'#dc9318',3)+glyph(29,364,t('候选','Predicted'),13.5)+(e?seg(127,360,145,360,'#248bbc',3)+glyph(151,364,t('参考','Reference'),13.5):'')+end(w-3,364,t('灰 · 排除','Grey · out'),13,muted))},
 t(`检出 ${a.n} 个候选核，${q.boundary} 个接触组织或区域边界。核像素占组织面积的 ${pct(a.coverage)}。`,`${a.n} candidates were detected. ${q.boundary} touch a tissue or ROI boundary. Nuclear coverage was ${pct(a.coverage)}.`),
 refText,advice,[[t('候选数','Candidates'),a.n],[t('边界对象','Boundary objects'),q.boundary],[t('掩膜来源','Mask source'),method]])
 const useNN=!ihc&&v.shape==='nn',z=useNN?a.nn:a.area,xname=useNN?t('最近邻距离','Nearest distance'):t('核面积','Nuclear area'),xunit=useNN?dist:unit
 const values=r.objects.map(o=>useNN?(mpp?o.nn_um:o.nn_px):(mpp?o.area_um2:o.area_px))
 add({name:ihc?t('DAB 分级','DAB grades'):xname,note:ihc?'H = '+dec(a.hscore,1):t('中位数','Median')+' '+dec(z.median,2),h:317,
 caption:ihc?t('0 至 3+ 依次为低于阳性阈值、弱、中、强，条长表示各级占比。','Bars show the proportion of objects below threshold (0), weak (1+), moderate (2+) or strong (3+).'):t(`横轴为${xname}（${xunit}），纵轴为对象数，竖虚线为中位数。`,`Distribution of ${xname.toLowerCase()} (${xunit}). Counts by bin, dashed line at the median.`),
 draw:w=>ihc?(a.n?barList({w,x:57,T:69,gap:49,rows:a.grades.map((n,i)=>[i?i+'+':'0',n/a.n,gradeColors[i]]),formatter:x=>pct(x),formatW:65}):mid(w/2,140,t('无对象','No candidates')))+seg(6,251,w-4,251,light)+glyph(6,276,t('阳性候选核','Positive candidates'),14)+end(w-5,276,pct(a.positive),15,ink,700)+mid(w/2,304,'100 × (p1 + 2p2 + 3p3)',13.6,muted):
 histogram({w,T:52,B:249,v:values,cs:c,t,name:xname,unit:xunit})+mid(w/2,313,t('四分位区间','IQR')+'  '+dec(z.q1,2)+' – '+dec(z.q3,2),13.5,muted)},
 ihc?t(`四级候选核数依次为 ${a.grades.join('、')}，${pct(a.positive)} 达到 1+ 或以上。`,`Counts from grade 0 to 3+ were ${a.grades.join(', ')}. ${pct(a.positive)} reached grade 1+ or higher.`):
 t(`中位数 ${dec(z.median,3)} ${xunit}，中间一半位于 ${dec(z.q1,3)} 至 ${dec(z.q3,3)} ${xunit}。`,`Median ${dec(z.median,3)} ${xunit}. The middle half spans ${dec(z.q1,3)} to ${dec(z.q3,3)} ${xunit}.`),
 ihc?t(`按强度等级的平均值乘 100 得到探索性 H 分数 ${dec(a.hscore,2)}，仅适用于当前阈值和取样区。`,`Mean grade × 100 gives an exploratory H-score of ${dec(a.hscore,2)} for this region and these cutoffs.`):t('该分布描述当前分割对象，尚不能推断患者间差异。','This distribution summarizes segmented objects. It does not estimate differences across patients.'),
 ihc?t('核外扩只能近似细胞区域，未区分细胞类型或膜、胞质定位。请用对照和人工判读校准阈值。','Nuclear expansion approximates cell regions without cell typing or membrane-specific segmentation. Calibrate with controls and human scoring.'):t('截断核会改变面积和邻距分布。距离未作边缘校正。','Truncated nuclei change size and distances. Nearest distances are not edge-corrected.'),
 ihc?a.grades.map((n,i)=>[i?i+'+':'0',n]):[['Q1',dec(z.q1)],['Median',dec(z.median)],['Q3',dec(z.q3)]])

 add({name:gridTitle,note:r.grid+' × '+r.grid,h:317,caption:t(`网格顺序与原图一致。色深表示${gridTitle}，组织少于 20 像素或覆盖不足 10% 的格子标记为空。`,`Grid orientation matches the source. Colour encodes ${gridTitle.toLowerCase()}. Tiles with <20 tissue pixels or <10% coverage are blank.`),
 draw:w=>{
    const k=238/Math.max(...r.shape),x0=(w-r.shape[1]*k)/2,y0=37+(238-r.shape[0]*k)/2
    let a=''
    for(const u of r.tiles){
        const x=x0+u.left*k,y=y0+u.top*k,l=u.width*k,h=u.height*k,ok=parts.includes(u),f=ok?u[gridkey]/range:0
        const color=ok?mix('#edf1f8',c[0],f):'#f1f2f3'
        a+=tip(geo(u)+' · '+(ok?gf(u[gridkey]):'—'),box(x,y,l-.65,h-.65,color)+(l>36&&h>18?mid(x+l/2,y+h/2+4,ok?dec(u[gridkey]*(isPct?100:1),gridkey==='lap_var'?0:1):'–',12.5,f>.6?white:ink):''))
    }
    return a+stripKey(30,285,w-60,'#edf1f8',c[0],'0',hi?gf(hi[gridkey]):'—','',gridUnit)
 }},
 hi?t(`${parts.length} 格有足够组织。最低值 ${gf(lo[gridkey])}，最高值 ${gf(hi[gridkey])} 位于${geo(hi)}。`,`${parts.length} tiles had sufficient tissue. Range ${gf(lo[gridkey])} to ${gf(hi[gridkey])}. A maximum occurs at ${geo(hi)}.`):t('没有格子满足组织覆盖要求。','No tile met tissue coverage criteria.'),
 t('这张图可用于选择需回看原图的区域。','Use this map to select regions for visual review.'),
 t('相邻格子不独立，色差不能证明存在生物学热点或空间聚集。','Neighbouring tiles are dependent. Colour differences do not establish biological hotspots or clustering.'),
 [[t('有效网格','Eligible tiles'),parts.length],[t('单位','Units'),gridUnit]])
 const ev=e?['Dice','IoU','PQ','DQ','SQ'].map((name,i)=>[name,e[name.toLowerCase()],i<2?c[0]:c[2]]):null
 const qrows=ihc?[[t('组织占比','Tissue fraction'),pct(q.fraction)],[t('亮度中位数','Grey median'),q.median_gray],[t('灰度纹理熵','Entropy, bits'),dec(r.texture.entropy_bits)],[t('核面积中位数','Median size')+' ('+unit+')',dec(a.area.median,2)],[t('核阳性比例','Positive candidates'),pct(a.positive)],[t('DAB 阳性面积','DAB area'),pct(a.pos_tissue)]]:[[t('核面积占比','Nuclear coverage'),pct(a.coverage)],[t('中位最近邻距','Nearest distance')+' ('+dist+')',dec(a.nn.median,2)],[t('偏心率中位数','Median eccentricity'),dec(a.ecc.median)],['GLCM · ASM',dec(r.texture.asm)],['GLCM · '+t('对比度','Contrast'),dec(r.texture.contrast)],['GLCM · '+t('熵','Entropy'),dec(r.texture.entropy_bits)]]
 add({name:e?t('标注对照','Reference agreement'):t('视野概览','Field summary'),note:e?'IoU > 0.50':'',h:317,
 caption:e?t('前两项为前景像素重叠，后三项为逐核统计。实例按 IoU 严格大于 0.50 一对一匹配。','First two rows assess pixel overlap. Instance metrics require a one-to-one match at IoU strictly above 0.50.'):t(`组织内灰度量化为 16 级，按 ${r.step} 个像素的步长汇总四个方向的对称共生矩阵。`,`Tissue grey levels were binned into 16 levels. A symmetric co-occurrence matrix pools four directions at lattice step ${r.step} px.`),
 draw:w=>e?barList({w,x:57,T:64,gap:41,rows:ev,formatter:v=>dec(v,3),formatW:60})+seg(6,259,w-4,259,light)+mid(w/2,287,`TP ${e.tp}     FP ${e.fp}     FN ${e.fn}`,14.2,ink,700)+mid(w/2,311,t('参考对象','Reference objects')+'  '+e.reference,13.4,muted):qrows.map(([key,value],i)=>glyph(6,64+i*42,key,14)+end(w-6,64+i*42,value,14,ink,700)+seg(6,76+i*42,w-6,76+i*42,light)).join('')+mid(w/2,311,t('未提供逐核参考','No reference masks'),13.4,muted)},
 e?t(`像素 Dice 为 ${dec(e.dice)}，实例识别质量 DQ 为 ${dec(e.dq)}，匹配后的平均 IoU 即 SQ 为 ${dec(e.sq)}，全景质量 PQ 为 ${dec(e.pq)}。`,`Pixel Dice ${dec(e.dice)}, detection quality DQ ${dec(e.dq)}, mean matched IoU (SQ) ${dec(e.sq)}, panoptic quality PQ ${dec(e.pq)}.`):
 t(`共生矩阵包含 ${r.texture.pairs} 对有效像素，熵为 ${dec(r.texture.entropy_bits)} bit。清晰度指标为 ${dec(q.focus,2)}。`,`The co-occurrence matrix contains ${r.texture.pairs} eligible pairs. Entropy ${dec(r.texture.entropy_bits)} bits. Laplacian variance ${dec(q.focus,2)}.`),refText,
 e?t('前景重叠不能区分粘连与过分割。参考对象也可能有歧义，单个视野的分数不代表外部验证。','Pixel overlap cannot distinguish merging and splitting. Reference labels can be uncertain. One field is not external validation.'):t('灰度量化、步长和扫描条件会影响纹理值。','Texture depends on quantization, step and acquisition.'),
 e?ev.map(([k,x])=>[k,dec(x,5)]):qrows)
 const cap=t(`${source}，${stain}。a 原始视野，b ${channel} 分色，c 核轮廓，d ${notes[3].title}，e ${gridTitle}，f ${notes[5].title}。${note}${overlayDetail}`,
 `${source}, ${stain}. a, source field. b, ${channel} channel. c, candidate nuclei. d, ${notes[3].title}. e, ${gridTitle}. f, ${notes[5].title}. ${note} ${overlayDetail}`)
 const p=plate({v,title,caption:cap,subtitle:[source,raw,labelUnit,method].join('   '),rows,refs:pathSources,details:[{name:'objects',data:records(r.objects)},{name:'tiles',data:records(r.tiles)}]})
 const words=t(`有效组织 ${q.tissue} px²，检出 ${a.n} 个候选核，密度 ${dec(a.density,2)} ${dens}。`,`${q.tissue} px² of tissue contained ${a.n} candidates at ${dec(a.density,2)} ${dens}. `)
 const main=readNote(title,cap,words+(ihc?notes[1].read:notes[3].read),ihc?notes[3].conclusion+' '+refText:e?refText:t(`候选核覆盖组织的 ${pct(a.coverage)}。未提供独立参考，无法判断检出精度。`,`Candidates cover ${pct(a.coverage)} of tissue. No reference is available to assess accuracy.`),limited+' '+(ihc?notes[3].limit:advice),[[t('组织像素','Tissue pixels'),q.tissue],[t('候选核','Candidates'),a.n],[t('排除像素','Excluded pixels'),q.ignored],['Dice',e&&dec(e.dice,5)],['PQ',e&&dec(e.pq,5)]])
 const noteAll=!a.n?t('本次未检出对象，依赖对象的指标不可估。','No objects detected. Object-based estimates are unavailable.'):r.correction?t('结果包含人工修订。','Includes manual revisions.'):r.identical?refText:''
 p.raster=true
 return attachNotes(p,v,main,notes,false,noteAll)
}

