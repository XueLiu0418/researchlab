// Readings for compact charts, native projections and 3D scenes.
// Derived from the same bins, current layers and cursor as the rendering.
import {locale,readNote as note,figureGuide as guide,dec as f,pct,finite} from './figure-reading.mjs?v=c77bdc12ec2592'

export function calibrationReading(id,bins,holdout=true){
 const t=locale()
 const a=bins.filter(v=>v.n>0&&finite(v.pred)&&finite(v.observed))
 if(!a.length)return ''
 const n=a.reduce((s,b)=>s+b.n,0)
 const weighted=k=>a.reduce((s,b)=>s+b.n*b[k],0)/n
 const p=weighted('pred'),o=weighted('observed'),delta=p-o
 const ranked=a.slice().sort((x,y)=>Math.abs(y.pred-y.observed)-Math.abs(x.pred-x.observed))
 const b=ranked[0],d=Math.abs(delta)
 const warning=t('分箱会掩盖组内差异，尤其要核查样本少的区间。','Bins can hide variation, especially with few observations.')
 return guide(note(id+' · '+(holdout?t('留出样本校准','Holdout calibration'):t('有标签记录校准','Calibration in labelled records')),
   t('横轴为组内平均预测概率，纵轴为观测正类比例。按 0.2 等宽分组，略去空组。虚线为完全校准线。','Each point pairs mean predicted probability (x) with observed positive fraction (y) in a nonempty bin of width 0.2. The dashed diagonal represents perfect calibration.'),
   t(`${n} 条有标签记录，${a.length} 个非空组。按记录加权，平均预测概率为 ${pct(p,2)}，实际正类占 ${pct(o,2)}。`,`${n} labelled records in ${a.length} nonempty bins. The record-weighted mean prediction was ${pct(p,2)} and the observed fraction was ${pct(o,2)}.`),
   (d<1e-10?t('整体平均预测与实际比例一致，但分组偏差可相互抵消。','The overall means coincide. Differences within bins may cancel out.'):t(`总体平均预测比实际正类比例${delta>0?'高':'低'} ${f(d*100,2)} 个百分点。`,`The mean prediction was ${f(d*100,2)} percentage points ${delta>0?'above':'below'} the observed fraction.`))+
   (Math.abs(b.pred-b.observed)>1e-10?t(`偏离对角线最多的一组有 ${b.n} 条记录，预测 ${pct(b.pred)}，观测 ${pct(b.observed)}。`,` The largest bin discrepancy occurred at ${pct(b.pred)} predicted and ${pct(b.observed)} observed (n = ${b.n}).`):''),
   warning+' '+(holdout?t('内部留出结果不能说明其他人群的表现。','Internal validation does not establish transportability.'):t('需确认与开发数据独立、正类定义一致，并核查缺失标签。','Check independence from development data, outcome definitions and missing labels.')),
   a.map((v,i)=>[t('组 ','Bin ')+(i+1)+' · n = '+v.n,t('预测 ','Predicted ')+pct(v.pred,3),t('观测 ','Observed ')+pct(v.observed,3)])),{closed:true})
}
export function distributionReading(r){
 const t=locale(),a=r.distribution,n=a.reduce((s,v)=>s+v,0)
 if(n<=0)return ''
 const label=i=>'['+f(i/10,1)+', '+f((i+1)/10,1)+(i===9?']':')')
 const top=Math.max(...a),indices=a.flatMap((v,i)=>v===top?[i]:[])
 return guide(note(r.model_id+' · '+t('正类概率分布','Distribution of positive-class probabilities'),
  t('横轴按 0.1 的宽度分箱，纵向条高为每组的记录数，最后一组包含 1。','Bars count records in bins of width 0.1. The last bin includes 1.'),
  t(`共 ${n} 条记录，按模型阈值判为正类的有 ${r.positive} 条（${pct(r.positive/n)}）。${r.imputed} 条有填补值，${r.flagged} 条超出开发集范围。`,`Of ${n} records, ${r.positive} (${pct(r.positive/n)}) crossed the model threshold. ${r.imputed} included imputed values and ${r.flagged} fell outside the development range.`),
  t(`记录最多的区间为 ${indices.map(label).join('、')}，每个区间含 ${top} 条，占 ${pct(top/n)}。`,`The most frequent bin(s) were ${indices.map(label).join(', ')}, with ${top} records (${pct(top/n)}) each.`),
  t('预测为正的比例不能替代发生率。分布本身无法评价校准或准确度，重复测量可能来自同一人。','The fraction classified positive does not measure incidence. The histogram alone cannot establish accuracy or calibration. Repeated records may share a participant.'),
  a.map((v,i)=>[label(i),v,pct(v/n,2)])),{closed:true})
}

const unitText=(scan,t)=>scan.unit&&scan.unit!=='unknown'?scan.unit:t('坐标单位','coordinate units')
const volume=(v,unit)=>unit==='mm'?f(v/1000,3)+' mL':f(v,2)+' '+unit+'³'
export function surfaceReading(scan,entries,{labels=false,shown=entries.length,clip=-1,plane=0,expand=0,plain=false,cap='',layout='',closed=true,stale=false}={}){
 const t=locale(),u=unitText(scan,t),active=entries.filter(q=>finite(q.volume)&&q.volume>=0)
 if(!entries.length)return guide(note(t('三维视图','3D view'),t('按可见性和透明度显示所选结构。','Objects are displayed according to visibility and opacity.'),t('当前没有可见的结构。','No structures are visible.'),t('无法根据此视图判断分割范围。','This view cannot establish segmentation extent.'),t('先显示至少一个图层。隐藏图层不会移除其掩膜。','Show at least one layer. Hiding it leaves its mask intact.')),{closed})
 const largest=active.slice().sort((a,b)=>b.volume-a.volume)[0]
 const clipped=clip>=0,layer=labels?t('来源标签','Source labels'):t('当前分割','Current mask')
 let display=clipped?t(`沿 ${'IJK'[clip]} 轴第 ${plane+1} 层剖切。`,`Clipped at slice ${plane+1} on axis ${'IJK'[clip]}. `):''
 if(expand>0)display+=t('图层按显示设置分离。','Layers are displayed apart. ')
 const m=active[0],one=active.length===1
 const dims=t('体素间距 ','Spacing ')+scan.spacing.map(z=>f(z,4)).join(' × ')+' '+u+'.'
 const shape=scan.shape.join(' × ')
 const read=t(`当前可见 ${entries.length} / ${shown} 个结构。原网格为 ${shape}，`,`${entries.length} of ${shown} structures visible. Native grid size ${shape}. `)+dims+' '+display
 const boundary=active.some(q=>q.edge)?t('结构触及扫描边界，封闭网格可能仍有截断。','The object meets a scan boundary. The closed mesh may still be truncated.'):''
 const conclusion=!largest?t('当前数据未含可复核的体积。','No auditable volume is available.'):one?
  t(`${m.name||layer} 的掩膜体积为 ${volume(m.volume,u)}。`,`${m.name||layer} has mask volume ${volume(m.volume,u)}. `)+
  (finite(m.voxels)?t(`包含 ${m.voxels} 个体素。`,`It contains ${m.voxels} voxels.`):''):
  t(`可见结构中，${largest.name} 的完整掩膜体积最大，为 ${volume(largest.volume,u)}。`,`${largest.name} has the largest full mask volume among visible layers (${volume(largest.volume,u)}).`)
 const caption=cap||t('三维表面由掩膜等值面生成，按原图坐标定位。','The surface is extracted from the mask in native image coordinates.')
 const result=note((layout==='surface'?t('多视角重建','Multiple surface views'):t('三维表面','3D surface'))+' · '+layer,
  caption,read,conclusion,
  [stale?t('设置已变更，画面与数值仍对应上一次生成的表面。','Settings changed. The scene and values describe the previous build.'):'',scan.unit==='unknown'?t('空间单位未声明，不能换算为物理体积。','Unspecified spatial units preclude physical volume estimates.'):'',boundary,
   t('数值取自完整掩膜，缩放、剖切和分离只影响显示。网格闭合不能证明解剖正确。','Values use full masks. Zoom, clipping and separation affect the display only. A closed surface does not establish anatomical correctness.')].filter(Boolean).join(' '),
   active.map(q=>[q.name||layer,volume(q.volume,u),finite(q.triangles??q.faces)?(q.triangles??q.faces)+t(' 个三角面',' triangles'):'']))
 return plain?result:guide(result,{closed})
}
export function sliceReading(scan,q,{hasMask=true,caption='',stale=false,closed=true,plain=false,cursor=true}={}){
 if(!q?.position||!finite(q.value))return ''
 const t=locale(),x=q.position,mode=q.paint,explain=!cursor?t('三个切面交于同一体素，未显示定位标记。序号从 1 开始。','The three planes intersect at one voxel. The cursor is hidden and slices are numbered from 1.'):t('十字线位于同一体素，切片从 1 开始编号。','The crosshair identifies the same voxel in all planes. Slice numbers start at 1.')
 const fig=q.position.map((v,i)=>'IJK'[i]+' '+(v+1)+' / '+scan.shape[i]).join(' · ')
 const read=t(`${fig}。交点信号为 ${f(q.value,4)}。`,`${fig}. Signal at the intersection is ${f(q.value,4)}.`)
 const visible={labels:t('来源标签','source labels'),contour:t('轮廓','boundary'),reference:t('参考轮廓','reference mask'),disagreement:t('分割差异','mask differences'),none:t('原图','source image'),fill:t('当前掩膜','current mask')}[mode]
 const conclusion=stale?t('设置已更改，画面保留上次掩膜。重新生成后再核对。','Settings changed. Rebuild before interpreting the previous mask.'):
 !hasMask?t('当前仅能定位该体素，尚未生成分割。','The cursor localizes a voxel. No segmentation has been built yet.'):
 t(`交点位于当前分割${q.inside?'内':'外'}。`,`The crosshair is ${q.inside?'inside':'outside'} the current segmentation. `)+
 (q.label>0?t(`来源标签为 ${q.label}。`,`The source label is ${q.label}.`):'')
 const note0=note(t('三正交切面','Orthogonal planes'),
 [caption,explain,visible?t('显示内容为'+visible+'。','Overlay or view shows the '+visible+'.'):''].filter(Boolean).join(' '),
 read,conclusion,t('交点描述一个体素，不能代替整块区域的测量。检查方向、配准、窗宽与单位，切面位置不保证垂直于解剖长轴。','The cursor samples one voxel, not a regional measurement. Check orientation, registration, display window and units. Image planes may be oblique to anatomy.'),
 [['IJK (0-based)',x.join(', ')],...(q.window?[[t('显示窗','Window'),q.window.map(y=>f(y,3)).join(' – ')]]:[])])
 return plain?note0:guide(note0,{closed})
}
