import {locale,dec as f,pct,extent,describe,finite,readNote as note,figureGuide} from './figure-reading.mjs?v=fcb0b43d787f82'
import {withFigures} from './reading-visual.mjs?v=fcb0b43d787f82'
export function expressionGuide(a,k,names,flags=[],values=[],visual=null){
 const t=locale(),o=a.o,d=a.d,ct=o.mode==='counts',rows=a.all_results,N=rows.length
 const qc=a.sample_qc,top=rows.find(q=>finite(q.FDR)),gene=q=>d.genes[q.id-1]
 const label=t('比较方向 ','Contrast ')+o.test+' − '+o.ref+'   n = '+d.n1+' / '+d.n0+'. '
 const spec=t('检验 ','Tested ')+N+t(' 个特征，上调 ',', up ')+a.up+t('，下调 ',', down ')+a.down+'. '
 const threshold='FDR ≤ '+o.alpha+'   '+(o.nullModel==='interval'?'H₀  |log₂FC| ≤ ':'|log₂FC| ≥ ')+o.fold+'.'
 const lim=t('解读取决于组别、重复单位、批次与模型。表达差异不能单独证明机制或因果。','Group definitions, replicate units, batches and model matter. Differential expression alone cannot establish a mechanism or causality.')
 const evidence=rows.filter(q=>finite(q.FDR)).slice(0,8).map(q=>[gene(q),'log₂FC '+f(q.log2FC,4),'FDR '+f(q.FDR,5)])
 const delta=top?t('结果表首个有估计的特征 ','First estimable feature ')+gene(top)+'   log₂FC = '+f(top.log2FC)+'   FDR = '+f(top.FDR)+'.':''
 const quality=t('质控提示需要结合测序、取材、文库或平台记录核实，不能仅凭图形删样。','Review flags against sample and assay records before considering exclusions.')
 const vg=(id,cap,read,concl,limit=lim,data=[])=>note(names[id]||id,cap,read,concl,limit,data)
 const build=id=>{
    if(id==='gene'){
       const q=rows.find(x=>x.id===a.focus)
       if(!q)return null
       const z=[o.ref,o.test].map(g=>describe(values.filter((x,i)=>d.a[i]?.group===g)))
       return note(gene(q),label+t('每个点代表一个样本，显示标准化表达值。','Points represent normalized sample expression.'),
       t('参照组与比较组中位数 ','Reference and comparison medians ')+z.map(v=>f(v.median)).join(' / ')+'.  log₂FC = '+f(q.log2FC)+'   FDR = '+f(q.FDR)+'.',
       !finite(q.FDR)?t('本特征无有效检验结果。','No valid result for this feature.'):q.direction===1?t('按当前方案，该特征在比较组上调。','This feature meets the upregulation criteria.'):q.direction===-1?t('按当前方案，该特征在比较组下调。','This feature meets the downregulation criteria.'):t('未达到本次筛选标准，不能据此断言没有差异。','The feature misses the current criteria. This does not establish absence of a difference.'),lim,[[o.ref,z[0].n,f(z[0].median)],[o.test,z[1].n,f(z[1].median)],['FDR',f(q.FDR,6)]])
    }
    if(id==='volcano')return vg(id,label+t('横轴为 log₂FC，纵轴为 −log₁₀ FDR。','Horizontal axis log₂FC, vertical axis −log₁₀ FDR. ')+threshold,spec+delta,t('上、下调数取自完整检验表，正值表示比较组表达更高。','Counts come from the full results. Positive effects denote higher expression in the comparison group.'),lim,evidence)
    if(id==='ma')return vg(id,label+t('横轴为平均表达，纵轴为 log₂FC。','Mean expression versus log₂ fold change.'),t('有 FDR 的特征效应范围 ','Effect range among tested features ')+extent(rows.filter(q=>finite(q.FDR)).map(q=>q.log2FC))+'. '+spec,t('图中可查看效应量是否随表达丰度变化。低丰度端的极端效应应优先核查。','Check dependence of effects on abundance and inspect extreme low-abundance estimates.'),lim,evidence)
    if(id==='heat')return vg(id,label+t('各行按基因标准化，颜色显示样本内的相对高低。','Each row is standardized across samples.'),t('显示行数 ','Displayed rows ')+Math.min(16,a.heat.length)+t('，样本数 ',', samples ')+d.a.length+'.',t('可以在同一行中比较样本表达，不能据色深比较不同基因的绝对水平。','Compare samples within rows. Colours are not absolute expression across genes.'),t('显示特征由当前数据选择，分组图案不构成独立验证。','Features were selected from these data. Patterns are not independent validation.'))
    if(id==='agree')return vg(id,t('两轴分别为 edgeR 与 limma 的 log₂FC。','Axes show edgeR and limma log₂ fold changes.'),'Spearman ρ = '+f(a.concordance?.[0]?.Spearman,4)+'.',t('秩相关反映特征排序一致性，仍需检查效应大小和方向。','Rank correlation describes ordering. Check absolute magnitude and direction.'),t('两个模型复用同一表达矩阵，不能替代独立队列复现。','Both fits use the same matrix and are not independent replications.'))
    if(id==='library'){
       const values=qc.map(z=>ct?z.raw_library:z.median_log_expression)
       return vg(id,ct?t('每点代表一份文库，横轴为总读数，纵轴为检出特征数。','Each point shows library size and detected features.'):t('横轴为样本 log₂ 表达中位数，纵轴为四分位距。','Median log₂ expression versus IQR.'),(ct?t('原始文库计数范围 ','Raw library size range '):t('样本中位数范围 ','Sample medians '))+extent(values)+'.',flags.length?t('全部样本检查共触发 ','Across sample diagnostics, flags ')+flags.length+'.':t('没有触发预设样本检查提示。','No preset sample flags.'),quality,flags.slice(0,8).map((x,i)=>[i+1,x]))
    }
    if(id==='pca')return vg(id,t('点表示样本，坐标来自未额外移除批次效应的高变特征。','Points show samples using variable features before additional batch removal.'),'PC1 = '+pct(a.variance[0].proportion)+'   PC2 = '+pct(a.variance[1].proportion)+'.',t('两维累计解释 ','Together the two axes explain ')+pct(a.variance[1].cumulative)+t(' 的变异，需对照分组、配对和批次。',' of variance. Check groups, pairing and batches.'),quality,[['PC1',pct(a.variance[0].proportion,3)],['PC2',pct(a.variance[1].proportion,3)]])
    if(id==='matrix')return vg(id,o.correlation+t(' 样本两两相关矩阵。',' pairwise sample correlations.'),t('各样本相关中位数范围 ','Median correlations by sample ')+extent(qc.map(q=>q.median_cor))+'.',
      t('相关中位数低于 0.8 的样本数 ','Samples with median correlation below 0.8 ')+qc.filter(x=>finite(x.median_cor)&&x.median_cor<.8).length+'.',quality,qc.slice(0,20).map((v,i)=>[d.a[v.sample-1]?.key||i+1,f(v.median_cor,5)]))
    if(id==='trend')return vg(id,t('横轴为平均表达，纵轴为分箱内的标准差摘要。','Mean expression versus binned standard deviation.'),t('分箱数 ','Bins ')+a.mean_variance.length+t('，标准差范围 ',', SD range ')+extent(a.mean_variance.map(z=>z.sd))+'.',t('分箱曲线用于检查表达量与离散度是否相关。','Inspect mean–variance dependence.'),t('分箱会平滑局部变化，不能当作基因级显著性。','Binning smooths local variation and does not test individual features.'))
    if(id==='ora'||id==='camera'){
       const u=id==='camera'?a.pathways:a.enrichment,v=u.filter(q=>finite(q.FDR)&&q.FDR<=o.alpha),show=u.filter(q=>finite(q.FDR)&&q.FDR<1).slice(0,10)
       return vg(id,t('方向乘以 −log₁₀ FDR，每项检验显示至多 10 行。','Signed −log₁₀ FDR. Up to ten rows per test.'),t('达到 FDR 标准的检验 ','Tests meeting the FDR criterion ')+v.length+' / '+u.length+'   FDR ≤ '+o.alpha+'.',
        !v.length?t('当前未检出满足阈值的集合。','No set meets the specified threshold.'):id==='ora'?t('结果提示筛选列表中特定集合过度代表。','Some sets are over-represented in the selected list.'):t('结果提示部分基因集存在相对背景的表达偏移。','Some sets show shifts relative to background.'),
        t('基因集重叠、背景定义和映射率会影响结果，富集不能等同于通路激活。','Gene-set overlap, background and mapping affect results. Enrichment does not establish activation.'),show.map(q=>[a.sets.sets[q.set-1]?.name||q.set,'FDR',f(q.FDR,5)]))
    }
 }
 const group={qc:['library','trend','pca','matrix'],overview:['volcano','ma','heat',o.both&&ct?'agree':'pca'],path:['camera','ora']}[k]
 if(!group)return visual?withFigures(figureGuide(build(k)),[visual(k)]):figureGuide(build(k))
 const items=group.map(build)
 const cap=label+items.map((p,i)=>String.fromCharCode(97+i)+', '+p.title).join(' · ')
 const lead=note(names[k],cap,k==='overview'?spec+threshold:k==='qc'?items[0].read+' '+items[2].read:'CAMERA · '+items[0].read+' ORA · '+items[1].read,k==='overview'?delta:items[0].conclusion,k==='qc'?quality:k==='path'?items[0].limit:lim,k==='overview'?evidence:items[0].evidence)
 const guide=figureGuide([lead,...items],{overview:true})
 return visual?withFigures(guide,[visual(k),...group.map(visual)]):guide
}
