// Figure-bound text travels with its own asset across composition, reordering
// and project restores. It is never derived from another panel or raw pixels.
import {t} from './labkit.mjs?v=2828c03623818f'
import {figureGuide,readNote,readingFile} from './figure-reading.mjs?v=2828c03623818f'
const clean=(x,max=2600)=>typeof x==='string'?(x.length>max?x.slice(0,max-1).replace(/[\uD800-\uDBFF]$/,'')+'…':x).trim():''
export function safeReading(a){
 if(!a||typeof a!=='object'||Array.isArray(a))return null
 const v={}
 for(const k of ['title','caption','read','conclusion','limit'])v[k]=clean(a[k],k==='title'?280:12000)
 if(!v.read&&!v.conclusion&&!v.limit)return null
 if(Array.isArray(a.evidence))v.evidence=a.evidence.slice(0,20).filter(q=>Array.isArray(q)&&q.length>=2).map(q=>q.slice(0,3).map(s=>Number.isFinite(s)?String(s):clean(s,210)))
 v.sim=a.sim===true
 v.edited=a.edited===true
 if(['heat','effects','pca'].includes(a.demo))v.demo=a.demo
 return v
}
export function snapshot(root,i=0){
 if(!root)return null
 if(typeof root==='string'){
    const el=document.createElement('template')
    el.innerHTML=root;root=el.content
 }
 const guide=root.matches?.('.rl-read')?root:root.querySelector?.('.rl-read')
 const sheet=guide?.querySelector('[data-fr-page="'+i+'"]')
 if(!sheet)return null
 const [caption,read,conclusion,limit]=Array.from(sheet.querySelectorAll('dl dd'),q=>q.textContent)
 const evidence=Array.from(sheet.querySelectorAll('tbody tr'),q=>Array.from(q.children,v=>v.textContent))
 return safeReading({title:sheet.querySelector('strong')?.textContent,caption,read,conclusion,limit,evidence,sim:!!guide.querySelector('.fr-open>summary em'),edited:!!sheet.dataset.edited})
}
export function attachedPlot(g){
 const anchor=g?.id==='ma-forest'?g.parentElement:g
 let next=anchor?.nextElementSibling
 if(next?.classList.contains('journal-tools'))next=next.nextElementSibling
 return next?.classList.contains('rl-read')?snapshot(next):null
}
export function airway(k){
 const limits=t('仅有 4 个供者配对，复算仍使用同一批样本，不能视为外部验证。','There are only four pairs. Reanalysis uses the same samples and does not provide external validation.')
 // Matched to poster-airway-data.zip, replay/heat.csv, variance.csv and genes/differential.csv.
 const obj={
   heat:[
    t('逐基因标准分数','Within-gene z scores'),
    t('按 edgeR 的 FDR 排名前 20 个基因。每两行对应同一供者的对照与处理。','Top 20 genes by edgeR FDR. Each row pair shows control and treatment in a donor.'),
    t('16 个基因在 4 对样本中均升高，另 4 个均降低。','Sixteen genes increased and four decreased in all four pairs.'),
    t('在所选的 20 个基因中，配对差异的方向跨供者一致。','Within the selected set of 20 genes, paired differences were directionally consistent across donors.'),
    t('先筛选再绘制会突出组间差异。颜色不代表绝对丰度。','Selection before plotting favours large contrasts. Colours do not encode absolute abundance.'),[['↑ 4/4','16'],['↓ 4/4','4']]],
   effects:[
    t('处理与对照的表达差异','Expression contrasts'),
    t('横轴为 log₂ 倍数变化，纵轴为 −log₁₀ FDR。条件为 FDR ≤ 0.05 且 |log₂FC| ≥ 1。','Log₂ fold change versus −log₁₀ FDR. Cutoffs are FDR ≤ 0.05 and |log₂FC| ≥ 1.'),
    t('edgeR 检验 16,860 个基因。599 个上调，580 个下调。','edgeR tested 16,860 genes, of which 599 increased and 580 decreased.'),
    t('共 1,179 个基因满足两个预设阈值。','A total of 1,179 genes passed both thresholds.'),
    t('密集位置经过聚合，计数应以源表为准。','Dense marks are binned. Refer to the source table for counts.'),[['edgeR','599 ↑ / 580 ↓'],['BH FDR','≤ 0.05']]],
   pca:[
    t('样本主成分投影','Sample PCA'),
    t('取变异最大的 500 个基因，每点代表一份样本，同一供者的点以线相连。','PCA on the 500 most variable genes. Points are samples, with lines joining each donor pair.'),
    t('PC1 与 PC2 分别解释 31.76% 和 30.29% 的总变异。','PC1 and PC2 explain 31.76% and 30.29% of variation, respectively.'),
    t('按未四舍五入的比例计算，二维视图保留 62.05% 的变异。','Together these axes account for 62.05% of variation using unrounded proportions.'),
    t('投影可用于核查配对与离群点，不能替代差异表达检验。','Use the projection to inspect pairing and outliers. It is not a test of differential expression.'),[['PC1','31.7625%'],['PC2','30.2858%']]]
 }[k]
 if(!obj)return null
 const note=readNote(...obj)
 return {...note,limit:note.limit+' '+limits,demo:k}
}
export function publishedPanels(assets,labels=[]){
 return assets.map((a,i)=>{
   const saved=safeReading(a.reading)
   const pack=saved?.demo&&!saved.edited?airway(saved.demo):saved
   const idx=labels[i]||String.fromCharCode(i+65)
   const source=clean(a.source,420),title=clean(a.label,145)||pack?.title||t('导入图','Imported graphic')
   const link=source?[[t('图源','Source'),source]]:[]
   if(a.hash)link.push(['SHA-256',a.hash])
   if(a.data)link.push([t('已附数据','Attached data'),t('仅随图保存，未自动验证对应关系','Stored with the panel. Alignment is unverified.')])
   const evidence=[...(pack?.evidence||[]),...link]
   let caption=clean(a.caption)||pack?.caption||title
   let read=pack?.read||clean(a.stats)||t('当前只有图像和来源信息。请核对横纵轴、单位、分母、颜色与误差线定义。','Check axes, units, denominators, colours and interval definitions against the original figure.')
   let conclusion=pack?.conclusion||t('缺少与本图明确对应的分析输出，暂不判断方向、大小或显著性。','Without linked analytical output, the direction, magnitude and significance remain undetermined.')
   let limit=pack?.limit||t('未从像素反推数值。需作者核对源表、分析方法和适用人群。','No values are inferred from pixels. Verify source data, methods and population.')
   if(pack?.sim&&!/模拟|simulat/i.test(limit))limit=t('模拟数据只用于演示。','Simulated data for demonstration only.')+' '+limit
   if(pack?.caption&&a.caption&&pack.caption!==a.caption)evidence.unshift([t('源图说明','Source legend'),pack.caption])
   const tag=pack?.edited?t('作者注释','Author annotation'):pack?.demo?t('GSE52778 公开示例','GSE52778 public example'):pack?t('随图带入，待核对','Imported with figure, verify'):t('待补充依据','Source evidence needed')
   return {...readNote(idx+'   '+title,caption,read,conclusion,limit,evidence),tag,tab:idx+' · '+(title.length>28?title.slice(0,27)+'…':title)}
 })
}
export function publishGuide(assets,labels,opts={}){
 if(!assets.length)return ''
 const {overview,...other}=opts,all=publishedPanels(assets,labels)
 return figureGuide(overview?[overview,...all]:all,{...other,overview:!!overview,badge:t('对应当前版面，按子图核对','Review each panel in this layout')})
}
export function publishText(assets,labels){
 return readingFile(publishedPanels(assets,labels))
}
export function describeBoard(p,plate){
 const issues=plate.issues.length+plate.audit.reduce((n,a)=>n+a.flags.length,0)
 const count=p.panels.filter(a=>a.reading).length
 return readNote(p.title||t('组合图','Composite figure'),plate.caption||p.title||t('当前组图','Current arrangement'),
   t('全图包含 '+p.panels.length+' 张子图，其中 '+count+' 张带有独立解读。版面检查有 '+issues+' 项提醒。','The layout contains '+p.panels.length+' panels, '+count+' with linked readings. There are '+issues+' layout flags.'),
   p.claim?t('作者填写的研究问题或主张','Author-supplied question or claim')+'　'+p.claim:t('请逐图核对研究人群、比较对象和结果，再提炼共同结论。','Check populations, comparisons and outcomes in each panel before making a combined claim.'),
   t('组图排版没有重新计算效应量或合并样本。附带说明需与原始分析和图序逐一核对。','Layout changes do not pool samples or recompute estimates. Check notes against the analysis and panel order.'),
   p.panels.map((a,i)=>[i+1,a.label||a.name,a.source||'—']))
}

import {packageFigure} from './handoffs.mjs?v=2828c03623818f'
export function panelTransfers(fig,asGuide,source){
 const tpl=document.createElement('template')
 tpl.innerHTML=asGuide(fig)
 return fig.panels.map((q,i)=>packageFigure(q.svg,q.label,source,'',q.caption||'',snapshot(tpl.content,i+1)))
}
