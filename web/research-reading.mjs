import {locale,dec as f,pct,extent,describe,finite,direction,interval,readNote as note,figureGuide as guide} from './figure-reading.mjs?v=4f315cf3fdc053'
import {after} from './prediction-reading.mjs?v=4f315cf3fdc053'
export {after}
export function adjustment(o,a,label){
 const t=locale(),r=o.fits.find(u=>u.index===o.primary),same=o.fits.every(x=>x.complete_hash===r.complete_hash)
 const ci=q=>({est:q.target.estimate,lo:q.target.lower,hi:q.target.upper})
 const ratio=['RR','OR','HR','IRR'].includes(o.measure)
 return guide(note(t('逐层调整的暴露关联','Sequentially adjusted association'),a.exposure+' → '+a.outcome+t('。点与横线为每个调整层的估计及 95% 区间。','. Points and bars show estimates and 95% intervals under each adjustment set.'),
     t('预设主模型 ','Prespecified primary ')+label(r.index)+' · n = '+r.n+'   '+o.measure+' = '+interval(ci(r))+'. '+(same?t('各层使用同一批记录。','All fits use identical records.'):t('各层分析样本不同。','Samples differ across models.')),
     direction(t,ci(r),ratio?1:0),
     (same?'':t('部分变化可能源自纳入人群改变。','Some change may reflect sample composition. '))+t('不能根据显著性选择层次，调整前后变化也可能受变量角色与不可折叠性影响。','Do not choose adjustment sets by significance. Check covariate roles and potential non-collapsibility.'),o.fits.map(q=>[label(q.index),'n = '+q.n,interval(ci(q),5)])))
}
export function paperRead(s,description,limit){
 const t=locale(),r=s.run
 const panels=s.plot.startsWith('single:')?[r.panels[Number(s.plot.slice(7))]]:s.plot==='column'?r.panels.slice(0,2):r.panels
 const text=t('仅对应此次输入与所实现的方法。原文口径、样本和软件环境未经核对前，不能宣称复现成功。','This covers the supplied data and implemented method. Check original definitions, samples and software before claiming replication.')
 const all=panels.map(v=>{
   const x=v.type==='matrix'?v.values?.flat():v.type==='interval'?v.rows?.map(q=>q.v):v.series?.flatMap(row=>(row.data||[]).map(q=>q.y))
   const values=describe(x||[])
   const vals=values.n?t('所绘数值范围 ','Displayed value range ')+f(values.min)+' – '+f(values.max)+'.':description
   return note(v.title||r.measure,[v.xlabel,v.ylabel,v.caption].filter(Boolean).join(' · ')||description,vals,t('本次方法估计 ','Estimate for this analysis ')+description,limit+' '+text,[[t('方法','Method'),r.method],[t('输入指纹','Input digest'),String(r.input_sha256||'').slice(0,16)]])
 })
 return guide(all)
}
export function caseRead(c,kind){
 const t=locale(),x=c.features
 const lim=t('结果依赖分割边界、灰度分箱和采集参数。单例特征不能直接用于诊断或预测。','Segmentation, binning and acquisition affect these measurements. One ROI cannot establish diagnostic or predictive value.')
 return guide(note(kind?t('灰度分布','Intensity distribution'):t('原图与 ROI','Image and ROI'),kind?t('柱高为感兴趣区内每个灰度箱的计数。','Bar height is the count in each intensity bin within the ROI.'):t('当前切面显示原图，可切换分割覆盖层。','The current slice supports a toggleable segmentation overlay.'),
 'N = '+x.roi_count+'   '+t('灰度均值 ','Mean ')+f(x.mean)+'   '+t('范围 ','range ')+f(x.min)+' – '+f(x.max)+'.',
 kind?t('分布概括掩膜内的强度，不保留体素间的相对位置。','The distribution summarizes intensity without spatial order.'):t('请逐层检查掩膜与目标结构的对齐。','Review alignment of the mask and target across slices.'),lim),{closed:true})
}
export function radLocal(a,key,info){
 const t=locale(),v=a.features[key],q=a.profile,peak=describe(q).max
 const lim=t('同一图像内相邻窗口有重叠，像素不是独立样本。色阶受分箱、窗口与层面影响。','Adjacent windows overlap. Pixels are not independent samples. Binning, window size and slicing matter.')
 const map=note(t('局部特征图','Local feature map'),info,v?t('本层中位数 ','Slice median ')+f(v.q[1])+'   P10–P90  '+f(v.q[0])+' – '+f(v.q[2])+'.':t('本层没有有效值。','No valid values on this slice.'),
 v?t('色差描述当前设置下 ROI 内部的局部异质性。','The map shows local ROI heterogeneity at the current scale.'):t('请换到覆盖 ROI 的层面。','Select a slice intersecting the ROI.'),lim)
 const profile=note(t('特征与切片剖面','Feature and slice profiles'),t('剖面使用当前原图网格。切片覆盖量按 ROI 像素数计。','Profiles use the native grid. Slice coverage counts ROI pixels.'),
   t('最大覆盖位于第 ','Maximum coverage at slice ')+(q.indexOf(peak)+1)+' / '+q.length+'   n = '+peak+'.',
   t('可检查当前层与全体层面的覆盖差异。','Compare the selected slice to coverage across slices.'),lim)
 return [guide(map),guide(profile)]
}
export function perturbGuide(a,info){
 const t=locale(),all=a.rows.flatMap(q=>Object.entries(q.percent||{}).filter(([k,v])=>finite(v)).map(([k,v])=>[q.name,k,v])).sort((a,b)=>Math.abs(b[2])-Math.abs(a[2]))
 const v=all[0]
 return guide(note(t('特征扰动分析','Perturbation analysis'),info,
    v?t('绝对百分比变化最大的是 ','Largest absolute percent change ')+v[1]+' · '+v[0]+'   '+f(v[2],2)+'%.':t('本次无可计算的百分比。','No relative changes available.'),
    t('变化较大的特征需要进一步核对分割和离散化参数。','Inspect segmentation and discretization for features with large changes.'),
    t('基线接近零时相对变化不稳定。人工扰动不能替代多中心或观察者间重复性评价。','Near-zero denominators are unstable. Perturbations do not measure external or inter-reader reproducibility.'),all.slice(0,10).map(([k,v,x])=>[k,v,f(x,4)+'%'])))
}
export function cohortGuide(r,kind,pair){
 const t=locale(),lim=t('结果基于当前完整记录，受样本选择、影像来源、共线性和多重检验影响。不能用作已验证的预后结论。','Complete-case selection, acquisition, collinearity and multiplicity matter. Prognostic validity is not established.')
 if(kind==='pca')return guide(note(t('主成分与特征贡献','Principal components and loadings'),t('样本以标准化特征投影到前两轴，向量系数描述主轴方向。','Standardized features are projected onto two components. Loadings indicate axis direction.'),'n = '+r.n+'   PC1 = '+pct(r.share[0],2)+'   PC2 = '+pct(r.share[1],2)+'.',t('前两轴合计解释 ','The first two axes explain ')+pct(r.share[0]+r.share[1],2)+t(' 的总变异，不能据此确定表型数。',' of total variance. This does not determine the number of phenotypes.'),lim))
 const u=pair||r.pairs.slice().sort((a,b)=>Math.abs(b[2])-Math.abs(a[2]))[0]
 if(!u)return ''
 return guide(note(pair?t('所选特征对','Selected pair'):t('特征相关与聚类','Feature correlations'),r.method+' · n = '+r.n+'   '+t('BH 校正的特征对数 ','BH family size ')+r.pairs.length+'.',
   (pair?'':t('绝对相关最大的一对为 ','Largest absolute correlation '))+r.names[u[0]]+' × '+r.names[u[1]]+'   '+f(u[2],4)+'   BH q = '+f(u[4],5)+'.',
   t('正负号反映相关方向，较高绝对相关提示可能存在冗余信息。','Signs give direction. Large absolute correlations can indicate redundancy.'),lim,
   (pair?[u]:r.pairs.slice(0,12)).map(q=>[r.names[q[0]]+' × '+r.names[q[1]],f(q[2]),'BH q '+f(q[4],5)])))
}
export function meshRead(m,i,unit,kind,cap=''){
 const t=locale(),k='IJK'[i],p=m.profiles[i]
 if(kind==='compare'){
    const real=m.source==='upload'&&!m.same_source&&!m.same_voxels
    return guide(note(t('分割差异与边界距离','Disagreement and boundary distances'),
      t('按层统计仅属于一个掩膜的体素。距离曲线概括两个表面的差异。','Per-slice counts show exclusive voxels. The distance curve summarizes surface discrepancies.'),
      'Dice = '+f(m.dice,4)+'   IoU = '+f(m.iou,4)+'   HD95 = '+f(m.hd95,3)+' '+unit+'.',
      t('掩膜差异最大的层为 ','Largest disagreement on slice ')+k+' '+(p.peak+1)+'.',
      real?t('需先确认两图配准、标注来源与目标一致。单个病例不代表总体性能。','Verify alignment, reference provenance and target. A single case cannot estimate general performance.'):t('自比、相同掩膜或扰动只用于流程核验，不可用于模型精度评价。','Self-comparisons, identical masks or artificial perturbations only test the workflow.'),[['NSD',f(m.nsd,5)],['HD95',f(m.hd95,5)+' '+unit]]))
 }
 const area=p.area[p.index]
 return guide(note(kind==='plate'?t('三维结构与切面','Reconstruction and slices'):t('截面积与体积','Area and volume'),
   cap||t('沿原网格 ','Native axis ')+k+t(' 的逐层截面积与累计体积占比。',' slice areas and cumulative volume fraction.'),
   t('当前分割体积 ','Current segmentation volume ')+f(m.volume,2)+' '+unit+'³. '+k+' '+(p.index+1)+t(' 层截面积 ',' slice area ')+f(area,2)+' '+unit+'².',
   t('沿所选方向最大截面位于 ','Largest section on the selected axis ')+k+' '+(p.index+1)+'.',
   t('体积来自当前掩膜和体素间距。数组切面不一定垂直于血管中心线，不能直接代替临床管径。','Mask and spacing determine volume. Native sections may be oblique to the vessel centreline and cannot establish clinical diameter.'),[[t('层数','Slices'),p.area.length],[t('体积','Volume'),f(m.volume,5)+' '+unit+'³']]))
}

export function poseRead(el,d,selected){
 const t=locale(),c=d.contacts||[],q=d.poses?.[d.pose],v=selected.map(x=>x.distance).filter(finite)
 after(el,guide(note(t('构象与几何接触','Pose geometry and contacts'),
    t('距离按所示构象的重原子坐标计算，阈值为 ','Heavy-atom distances for the displayed pose. Cut-off ')+f(d.cutoff)+' Å.',
    t('阈值内接触位点 ','Contact sites within cut-off ')+c.length+(v.length?t('，所选距离范围 ',', selected distance range ')+extent(v,2)+' Å.':'.'),
    c.length?t('这些位点是几何邻近的候选，可回到原结构检查。','These sites are spatial neighbours for inspection in the original structure.'):t('当前阈值内未识别到接触。','No contacts were identified at this threshold.'),
    t('距离本身不能确认氢键、亲和力或临床疗效。需核查结构来源、构象和化学环境。','Distance alone cannot establish a hydrogen bond, affinity or efficacy. Review structure provenance, pose and chemical context.'),
    selected.map(x=>[x.residue,x.ligand,f(x.distance,3)+' Å']))))
}
export function gelRead(el,m,l){
 const t=locale(),n=m?.bands?.length||0
 if(!m||!l){after(el,'');return}
 after(el,guide(note(t('泳道信号','Lane profile')+' · '+l.label,t('横轴从泳道起点到终点，曲线为逐行平均信号，框选区为候选条带。','Mean row signal along a lane. Ranges show candidate bands.'),
   t('已标注条带 ','Bands ')+n+t('，背景中位数 ',', median background ')+f(m.base,2)+'.',finite(m.base)&&n?t('扣背景积分范围 ','Background-corrected signal range ')+extent(m.bands.map(z=>z.corrected),2)+'.':t('条带或背景不完整，无法解释定量结果。','Insufficient band or background information.'),
   t('需检查过曝、信号线性区间、内参和独立生物重复。','Check clipping, linear response, controls and independent biological replicates.'),m.bands.map((z,i)=>[i+1,f(z.corrected,3)])),{closed:true}))
}
export function blotProfile(p,lane,rows){
 const t=locale(),r=Array.from(rows),v=describe(r)
 return guide(note(t('泳道剖面','Lane profile')+' · '+(lane.name||lane.label||''),t('按原图行序绘制泳道信号。背景色块表示条带选区。','Signal by source row. Shading marks band regions.'),t('泳道信号范围 ','Signal range ')+extent(r)+'.',
   t('最大行均信号位于第 ','Maximum mean signal at source row ')+(r.indexOf(v.max)+1)+t(' 行，需在原图核查条带定位。','. Verify band locations against the original.'),
   t('峰高不能替代扣背景后的积分定量。','Peak height is not the background-corrected integral.')),{sim:p.demo,closed:true})
}
export function blotRead(a,q,partial=false){
 const p=a.p,t=locale(),d=q.data,clip=d.filter(z=>z.clipped_pixels>0).length,hits=d.filter(z=>z.flags.length).length
 return guide(note(p.panel+' · '+(partial?t('局部视野','Detail views'):t('全幅标注','Full annotation')),
    partial?t('按整行保留原始顺序，独立窗口以边框和原图行号区分。','Full-width rows retain lane order. Frames and row numbers identify separate windows.'):
    t('图版叠加泳道、条带及已输入的标记信息。','Labels identify recorded lanes, bands and markers.'),
    t('泳道数 ','Lanes ')+p.lanes.length+t('，测量区 ',', measurements ')+d.length+t('，含截断像素的区域 ',', regions with clipping ')+clip+'.',
    hits?t('有 ','Flagged regions ')+hits+t(' 个区域需要核查，请先看定量表。','. Review the measurements first.'):t('可用于对照定位与记录，仍需核查原始曝光。','Use to check placement against the original exposure.'),t('请保留未裁剪原图、分子量标记和曝光记录。图像亮暗不能单独支持组间显著差异。','Retain uncropped originals, markers and acquisition records. Visual intensity cannot establish group significance.'),[[t('内参','Control'),q.ref<0?'—':p.rows[q.ref]?.name],[t('人工复核','Reviewed'),p.flags.reviewed?t('是','Yes'):t('待核对','Pending')]]),{sim:p.demo})
}
export function blotGroups(p,q,svgs){
 const t=locale(),out=[]
 for(const row of new Set(q.grouped.map(g=>g.row))){
   const z=q.grouped.filter(g=>g.row===row)
   for(let j=0;j<z.length;j+=6){
      const a=z.slice(j,j+6),v=a[0]
      out.push(svgs[out.length]+guide(note(v.label,t('点表示独立样本，菱形为均值，误差线为可计算的标准差。','Points are independent units. Diamonds show means with SD when available. ')+(q.ref<0?t('显示扣背景积分。','Corrected integral.'):t('显示与内参的比值。','Ratio to the loading control.')),
        a.map(g=>g.group+'  '+f(g.mean)+' (n = '+g.n+')').join(' · ')+'.',
        a.some(g=>g.n<2)?t('部分组不足两个独立样本，无法估计其组内变异。','Some groups lack two independent units. Their variability cannot be estimated.'):t('此图描述组内离散与组均值，尚未检验组间差异。','Group means and variation are descriptive. No comparison test was run.'),
        t('技术重复不能充当独立生物重复。需复核内参、同一曝光线性范围及排除记录。','Technical replicates do not increase the independent sample size. Check controls, exposure linearity and exclusions.'),
        a.map(g=>[g.group,'n = '+g.n,'mean ± SD  '+f(g.mean)+' ± '+f(g.sd)])),{sim:p.demo}))
   }
 }
 return out.join('')
}
