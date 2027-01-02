import {locale,dec as f,extent,finite,direction,readNote as note,figureGuide,readingFile} from './figure-reading.mjs?v=e268544052fa96'
import {counts,interval} from './review-figures.mjs?v=e268544052fa96'
import {original,ratios} from './review-core.mjs?v=e268544052fa96'
export function evidenceNote(p,a,type,page=0){
 const t=locale(),z=counts(p)
 if(type==='flow')return note(t('筛选流图','Study selection'),t('从导入记录到去重、筛选、全文排除和最终纳入。','Records progress through deduplication, screening, full text review and inclusion.'),
   t('导入 ','Imported ')+z.seen+t(' 条，重复 ',', duplicates ')+z.dupes+t(' 条，纳入 ',', included ')+z.included+t(' 条，待复核 ',', pending ')+z.pending+'.',
   z.pending?t('仍有待复核记录，当前纳入数为暂定值。','Selection is provisional while decisions are pending.'):t('当前导入记录已完成判定，应逐项核对排除理由。','Decisions are recorded for imported records. Audit exclusions.'),
   t('检索是否完整、同队列多篇报告与未取回全文仍需人工核验。','Check search coverage, multiple papers per cohort and unavailable reports separately.'),Object.entries(z.reasons))
 if(type==='bias'){
   const rows=p.rows.filter(r=>r.review==='include')
   const n=['low','concerns','high','critical','unassessed'].map(k=>[k,rows.filter(q=>(q.risk||'unassessed')===k).length])
   return note(t('偏倚风险','Risk of bias'),t('每行是一条纳入记录，列为偏倚领域与总体判定。','Rows are included records. Columns indicate domains and overall judgements.'),
    t('高或严重风险记录 ','High or critical risk ')+(n[2][1]+n[3][1])+' / '+rows.length+t('，未评估 ',', unassessed ')+n[4][1]+'.',
    n[4][1]?t('偏倚评价尚未完成，应先补足缺项。','Bias assessment is incomplete. Review outstanding records.'):t('可按偏倚判定开展预设敏感性分析。','Prespecified sensitivity analyses may use the recorded judgements.'),
    t('此图只整理人工判定，不能替代逐条证据、适当的偏倚工具或证据确定性评价。','A summary of entered judgements cannot replace supporting evidence, a suitable risk-of-bias tool or certainty assessment.'),n)
 }
 const s=a.summary,m=a.metric,trans=x=>original(x,m),ratio=ratios.includes(m)
 const limits=t('请核查重复人群、偏倚风险和临床异质性。仅合并可比较的效应。','Review overlapping cohorts, bias and clinical heterogeneity. Pool only comparable effects.')
 const records=t('独立队列数 ','Independent cohorts ')+s.k+'   '+m+' = '+interval(s,m,4)+'   I² = '+f(s.i2,1)+'%.'
 if(type==='funnel'){
    const se=a.x.map(q=>Math.sqrt(q.vi))
    return note(t('漏斗图','Funnel plot'),t('点表示独立队列，纵轴为标准误，横轴为合并尺度上的研究效应。','Each point shows an independent cohort effect on the pooling scale against its standard error.'),
      'k = '+s.k+'   SE '+extent(se,4)+'   I² = '+f(s.i2,1)+'%.',
      s.k<10?t('不足 10 个队列，图形与不对称检验的判别力有限。','With fewer than 10 cohorts, funnel asymmetry tests have limited power.'):t('可检查效应量与研究精度的关系。','Use to assess how effects vary with precision.'),
      t('漏斗不对称可能由真实异质性、方法差异、偶然性或选择性发表引起。对称也不能排除发表偏倚。','Asymmetry may reflect heterogeneity, design, chance or selective reporting. Symmetry cannot exclude publication bias.'),[['k',s.k],['SE',extent(se,6)]])
 }
 if(type==='influence'){
   const rows=a.loo.filter(z=>!z.error&&finite(z.mu)).slice(30*page,30*(page+1))
   const max=rows.slice().sort((a,b)=>Math.abs(s.mu-b.mu)-Math.abs(s.mu-a.mu))[0]
   return note(t('逐一剔除','Leave-one-out analysis'),t('每行剔除一个独立队列并重估合并效应与 95% 区间。','Each row refits the synthesis after removing one cohort.'),
      t('本页合并点估计范围 ','Displayed point estimates ')+extent(rows.map(z=>trans(z.mu)),4)+'.',
      max?t('本页在合并尺度上变化最大的是剔除 ','Largest displayed change on the pooling scale when omitting ')+max.study+t('，重估结果 ',', refit ')+interval(max,m,4)+'.':t('当前无可比较结果。','No comparable estimates.'),
      t('影响较大提示应查阅原始报告，不能据此删除研究。','Influential records warrant source review. Do not remove them on that basis.'),rows.map(q=>[q.study,interval(q,m,5)]))
 }
 const obj={lo:trans(s.low),hi:trans(s.high)}
 const pi=s.prediction?.map(q=>f(trans(q),3)).join(' – ')
 const width=pi?t(' 预测区间 ',' Prediction interval ')+pi+'.':''
 return note(t('森林图','Forest plot')+' · '+m,t('各研究效应及合并结果均显示 95% 区间。模型 ','Study estimates and the pooled estimate with 95% intervals. Model ')+s.method+' · '+s.inference+'.',records+width,
    direction(t,obj,ratio?1:0),limits+(s.k<5?t(' 研究数少，异质性估计不稳定。',' Few studies make heterogeneity imprecise.'):''),
    [[m,interval(s,m,6)],['τ²',f(s.tau,6)],['I²',f(s.i2,4)+'%'],['Q (df)',f(s.Q)+' ('+s.df+')']])
}
export const evidenceGuide=(p,a,type,page)=>figureGuide(evidenceNote(p,a,type,page))
export const evidenceText=(p,a,type,page)=>readingFile(evidenceNote(p,a,type,page))
