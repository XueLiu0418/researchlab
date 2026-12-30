import {locale,dec as f,pct,extent,describe,finite,readNote as note,figureGuide} from './figure-reading.mjs?v=ec74853b0a8b68'
import {renderMixture} from './moe-diagnostics.mjs?v=ec74853b0a8b68'
const attached=new WeakMap()
export function after(node,block){
 if(!node)return
 const old=attached.get(node)
 const previous=old?.querySelector('.fr-open')?.open
 const tab=old?.querySelector('[data-fr-pick][aria-pressed=true]')?.dataset.frPick
 old?.remove()
 attached.delete(node)
 if(!block)return
 const where=node.nextElementSibling?.matches('.journal-tools')?node.nextElementSibling:node
 where.insertAdjacentHTML('afterend',block)
 const root=where.nextElementSibling
 if(root?.matches('.rl-read'))attached.set(node,root)
 if(previous!==undefined&&root?.querySelector('.fr-open'))root.querySelector('.fr-open').open=previous
 if(tab&&+tab>0)root?.querySelector('[data-fr-pick="'+tab+'"]')?.click()
 return root
}
export function predictiveNotes(list,{lang,n,rate,cut,scope}){
 const t=locale(lang),g=list.map(q=>[q.name,q.metrics])
 const who=scope+' · n = '+n+t('，阳性率 ',' · positive share ')+pct(rate,2)+t('。','. ')
 const pairs=k=>g.map(([name,o])=>name+' '+f(o[k])).join(t('，',', '))+'.'
 const ext=t('内部评估不能替代独立队列的外部验证。','Internal assessment cannot replace external validation.')
 const display=t('不同曲线的点估计差异不能证明模型优劣，需配对比较并报告不确定性。','Differences in point estimates do not establish superiority. Use paired comparisons with uncertainty.')
 const lead=note(t('模型表现','Model performance'),who+t('四个面板依次展示区分度、精确率与召回率、概率校准以及决策净获益。','Panels show discrimination, precision–recall, probability calibration and decision net benefit.'),'AUROC · '+pairs('auc')+' AP · '+pairs('ap')+' Brier · '+pairs('brier'),t('区分度与概率准确性需分别评估，较低的 Brier 分数表示该样本的均方概率误差较小。','Discrimination and probability accuracy require separate assessment. Lower Brier scores indicate smaller mean squared probability errors.'),ext+' '+display,g.map(([q,o])=>[q,'AUROC  '+f(o.auc),'Brier  '+f(o.brier)]))
 const roc=note('ROC',who+t('横轴为假阳性率，纵轴为敏感度，斜线表示随机排序。','Sensitivity versus false-positive rate. The diagonal represents chance ranking.'),'AUROC · '+pairs('auc'),t('AUROC 概括模型把阳性排在阴性之前的能力，0.5 为随机排序参考。','AUROC summarizes ranking of positive versus negative observations. Chance ranking corresponds to 0.5.'),t('区分度不能说明概率校准或临床净获益。','Discrimination cannot establish calibration or clinical utility.')+' '+display,g.map(([q,o])=>[q,'AUROC',f(o.auc,5)]))
 const pr=note(t('精确率与召回率','Precision–recall'),who+t('横轴是召回率，纵轴是精确率，水平参考线是本集合阳性率。','Precision is plotted against recall. The horizontal guide is prevalence in this sample.'),'AP · '+pairs('ap'),t('AP 汇总不同召回率下的精确率，可结合当前阳性率判断正类检索表现。','Average precision summarizes retrieval of positive observations in the context of this sample prevalence.'),t('阳性率变化会改变精确率，不宜直接比较不同队列的 AP。','Precision depends on prevalence. Avoid direct comparisons of AP across unlike cohorts.'),g.map(([q,o])=>[q,'AP',f(o.ap,5)]))
 const bins=g.map(([name,o])=>{
   const bins=(o.cal||[]).map(p=>Array.isArray(p)?p:[p.x,p.y,p.n]).filter(([x,y])=>finite(x)&&finite(y))
   const peak=bins.slice().sort(([a,b],[c,d])=>Math.abs(c-d)-Math.abs(a-b))[0]
   return [name,peak,bins.length]
 })
 const cal=note(t('校准曲线','Calibration'),who+t('各点为组内平均预测概率和实测阳性比例，对角线表示二者一致。','Each bin compares mean prediction to observed proportion. The diagonal marks agreement.'),
 bins.map(([key,p])=>key+' '+(p?t('最大绝对偏差组的预测与实测为 ','largest-gap bin, predicted versus observed ')+pct(p[0],2)+' / '+pct(p[1],2)+' (n = '+(p[2]??'—')+')':t('无可用分箱','no usable bins'))).join(t('。','. '))+'.',
 t('点在对角线上方提示该组低估，下方提示高估。应结合各组人数核对。','Above the diagonal suggests underprediction in that bin, below suggests overprediction. Check bin sizes.'),
 t('分箱依赖切分方式，小组波动大，不能代替校准截距、斜率与独立验证。','Bins depend on cut points. Small bins are unstable. Also assess calibration intercept, slope and external performance.'),bins.map(([k,p,z])=>[k,z+t(' 个组',' bins'),p?pct(p[0],3)+' / '+pct(p[1],3):'—']))
 const rows=g.map(([name,q])=>{
   const a=q.dca||[]
   const pts=Array.isArray(a)?a:(a.x||[]).map((x,i)=>[x,a.y[i],a.all?.[i]])
   const v=pts.filter(p=>p.every(finite))
   const best=v.slice().sort((a,b)=>Math.abs(a[0]-cut)-Math.abs(b[0]-cut))[0]
   return [name,best,v.filter(p=>p[1]>Math.max(0,p[2])).length,v.length]
 })
 const dca=note(t('决策曲线','Decision curve'),who+t('净获益按阈值与全部干预及均不干预策略比较。','Model net benefit is compared with treat-all and treat-none across thresholds.'),
 rows.map(([name,p])=>name+' '+(p?t('在图中接近预设的阈值 ','at the plotted threshold nearest the preset, ')+pct(p[0],2)+t('，净获益 ',', net benefit ')+f(p[1],4)+t('，全部干预 ',', treat-all ')+f(p[2],4)+'.':t('无可比较阈值。','No comparable values.'))).join(' '),
 t('高于两条参考线的点只提示在对应权衡下有较高的样本净获益。','Points above both references suggest higher sample net benefit at that tradeoff.'),
 t('阈值应依据预先定义的利弊权衡。曲线没有给出临床决策建议。','Choose thresholds from prespecified tradeoffs. The curve provides no clinical recommendation.'),
 rows.map(([k,p,a,b])=>[k,t('超过两条参考线的网格点','Grid points above both references'),a+' / '+b]))
 const conf=note(t('混淆矩阵','Confusion matrix'),who+t('预设阳性阈值 ','Preset threshold ')+pct(cut)+'.',
 g.map(([k,v])=>k+'  FP = '+v.fp+'  FN = '+v.fn).join(t('，',', ')),t('假阳性和假阴性分别表示误报与漏报，改变阈值会改变两类计数。','False positives and false negatives are false alarms and missed cases at the selected threshold.'),ext,g.map(([k,v])=>[k,'TP / FP  '+v.tp+' / '+v.fp,'TN / FN  '+v.tn+' / '+v.fn]))
 return {lead,roc,pr,cal,dca,conf}
}
function performance(el,items,lang){
 const t=locale(lang),{metrics:a,spec}=items[0]
 const z=predictiveNotes(items,{lang,n:a.n,rate:a.po/a.n,cut:spec.threshold,scope:t('内部留出集','Internal test set')})
 after(el,figureGuide([z.lead,z.roc,z.pr,z.cal,z.dca],{lang,overview:true}))
 const m=el.closest('#tr-verified')?.querySelector('.ev-matrix')
 if(m)after(m,figureGuide(z.conf,{lang,closed:true}))
}
function training(a,lang){
 const t=locale(lang),pick=a.history[a.best-1],hist=a.history
 return figureGuide(note(t('训练与验证损失','Training and validation loss'),t('折线显示开发集内的训练与验证交叉熵，圆点为选中的轮次。','Curves show training and validation cross-entropy within development. The dot marks the selected epoch.'),
 t('已训练 ','Ran ')+hist.length+t(' 轮。选择第 ',' epochs. Selected epoch ')+a.best+t(' 轮，训练与验证损失分别为 ','. Training and validation loss ')+f(pick?.[1])+' / '+f(pick?.[2])+'.',
 t('选定轮次用于全开发集重拟合。验证损失反弹时需检查过拟合。','The selected epoch count is used in the development refit. Rising validation loss may indicate overfitting.'),
 t('训练轮次已使用内部验证数据选定，最终性能仍需独立评估。','Epoch selection uses validation data. Final performance requires independent evaluation.'),[['n',a.train+' / '+a.val],[t('验证损失范围','Validation range'),extent(hist.map(p=>p[2]))]]),{lang})
}
function calculator(el,q){
 const {lang,spec,result,ready,rule,atRef,outside,positive,model}=q,t=locale(lang)
 const safe=ready&&!outside.length
 const warning=t('仅供科研。预测取决于开发队列、变量编码和范围，不用于个人诊疗。','Research use only. Estimates depend on cohort, coding and range. No individual clinical decisions.')
 after(el,figureGuide(note(rule?t('列线图','Nomogram'):t('单变量敏感性','One-at-a-time sensitivity'),model+t('，正类为 ',', positive class ')+positive+'. '+(rule?t('各变量查分并相加，再将总分映射到模型概率。','Read each point scale, add the scores and map total points to probability.'):t('逐一改变特征，其余输入固定。','Each feature varies while the others are held fixed.')),
 !safe?(outside.length?t('当前值超出开发范围，暂停解读。','Outside the development range. Interpretation withheld.'):t('输入尚未完整，只显示刻度。','Inputs incomplete. Only scales are shown.')):(atRef?t('参考组合','Reference profile'):t('当前输入','Current profile'))+' · '+(rule?t('总分 ','total points ')+f(result.total,2)+' · ':'')+t('预测概率 ','probability ')+pct(result.prob,2)+'.',
 !safe?t('请先核对输入和量纲。','Check inputs and units first.'):t('这是该组输入在当前模型下的估计值。','This estimate is conditional on the supplied profile and fitted model.'),
 warning+(rule?'':t('各变量的概率跨度不能相加或作因果解释。',' Probability ranges are neither additive nor causal.')),
 [[t('变量数','Variables'),spec.features.length],[t('预设阈值','Preset cut-off'),pct(spec.threshold)]]),{lang}))
}
if(typeof window!=='undefined')window.LabPredictGuide={performance,training,calculator,mixture:renderMixture}
