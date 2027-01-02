// Structured readings for the five original analytical engines. Use full trace
// arrays, not rendered pixels, legend order or a whole-report synopsis.
import {dec as f,finite,pct,describe,extent,interval,direction,readNote} from './figure-reading.mjs?v=e268544052fa96'
const token=x=>String(x??'').replace(/<[^>]*>/g,' ').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&').replaceAll('&#x27;',"'").replaceAll('&quot;','"').slice(0,240)
const nVal=x=>Number(String(x??'').replaceAll(',','').replace('−','-'))
const vals=x=>Array.from(x||[]).filter(finite)
function titleAxis(a){return token(a?.title?.text??a?.title)}
function linearQuantile(x,p){
 if(!x.length)return NaN
 const s=(x.length-1)*p,i=Math.floor(s)
 return x[i]+(x[Math.min(x.length-1,i+1)]-x[i])*(s-i)
}
function shown(t,s){
 const k=String(s||'')
 const eng=globalThis.LabLang?.t?.(k)||k
 if(!/[\u4e00-\u9fff]/.test(eng))return t(k,eng)
 const terms={'留出 AUROC':'Holdout AUROC','平均精确率':'Average precision','Brier 分数':'Brier score','留出样本':'Holdout size','P 值':'P','有效样本':'Included','有效记录':'Included','变量数':'Variables','缺失排除':'Omitted','完整行':'Complete rows','缺失比例':'Missing cells','记录数':'Rows','均值差':'Mean difference','条件 OR':'Conditional OR','95% 置信区间':'95% CI','秩 ε²':'Rank ε²','纳入人数':'Participants','事件':'Events','删失':'Censored','解释变量':'Predictors','样本内 C 指数':'Apparent C index','平均轮廓系数':'Silhouette','调整 R²':'Adjusted R²','上调基因':'Up','下调基因':'Down','分析样本':'Samples','检验基因':'Genes tested','比较次数':'Pairs tested'}
 return t(k,terms[k]||eng.replace(/ 至 /g,' – '))
}
export function primaryReading(t,r,q){
 const traces=q.figure?.data||[],l=q.figure?.layout||{},a=traces[0]||{},M=r.metrics||[],param=r.params||{}
 const method=param.method,title=q.title||'',axis=k=>titleAxis(l[k+'axis']),x=axis('x'),y=axis('y')
 const ms=M.map(m=>[shown(t,m.label),shown(t,m.value)])
 const fragments=(i=2,j=ms.length)=>ms.slice(i,j).map(([k,v])=>k+' '+v).join('　')
 const put=(zh,en,cap,read,claim,limit,e=[])=>readNote(t(zh,en),cap,read,claim,limit,[...e,...ms])
 const unit=t('请核对单位、缺失处理和独立性。该图无法排除选择偏倚或未测混杂。','Check units, missing data and independence. Selection and unmeasured confounding remain possible.')
 const keys=traces.filter(g=>g.mode!=='lines'||g.hoverinfo!=='skip')
 if(r.agent==='stats'&&/完整性/.test(title)){
    const b=traces[1]||{}
    const rows=Array.from(b.y||[],(v,i)=>[token(v),b.x[i],b.x[i]+a.x[i]]).filter(z=>z.slice(1).every(finite)).sort((u,v)=>v[1]-u[1])
    const top=rows[0],nc=M[2]?.value,N=M[0]?.value
    if(!top)return
    const tie=rows.filter(r=>r[1]===top[1]).length
    return put('数据完整性','Data completeness',
       t('每行是一个字段，横条分为有效和缺失记录。按缺失数显示至多 15 个字段。','Each field is split into observed and missing records. Up to 15 fields with the most missing data are shown.'),
       t(N+' 行中有 '+nc+' 行所有字段完整。缺失单元格占 '+M[3].value+'。',nc+' of '+N+' rows are complete across all fields. Missing cells account for '+M[3].value+'.'),
       top[1]?t('图中缺失数最多的字段'+(tie>1?'之一':'')+'为 '+top[0]+'，缺失 '+top[1]+'/'+top[2]+' 条。',top[0]+' has '+top[1]+'/'+top[2]+' missing records, '+(tie>1?'tied for the highest count in this view.':'the highest count in this view.')):t('数据表中未见缺失单元格。','No missing cells were identified.'),
       t('空值计数不能识别以特殊数值编码的缺失，也不能确定缺失机制。','Cell counts do not identify missing-value codes or the mechanism of missingness.'),
       rows.map(z=>[z[0],z[1]+' / '+z[2],pct(z[1]/z[2])]))
 }
 if(r.agent==='stats'&&/配对差值/.test(title)){
    const d=vals(a.x),j=describe(d),up=d.filter(v=>v>0).length,down=d.filter(v=>v<0).length
    if(!j.n)return
    const pName=param.x&&param.y?param.y+' − '+param.x:'Y − X'
    const dir=j.mean>0?t('高于零','above zero'):j.mean<0?t('低于零','below zero'):t('等于零','zero')
    return put('配对差值分布','Paired differences',
      pName+t(' 的频数分布。虚线表示同一对观测差值为零。',' across matched observations. The dashed line marks zero difference.'),
      t(j.n+' 对中有 '+up+' 对为正、'+down+' 对为负、'+(j.n-up-down)+' 对为零。','Among '+j.n+' pairs, '+up+' are positive, '+down+' negative and '+(j.n-up-down)+' zero.')+' '+fragments()+'.',
      t('样本平均差值'+dir+'，中位差值为 '+f(j.median)+'。差值方向按 '+pName+' 定义。','The sample mean difference is '+dir+' and the median difference is '+f(j.median)+'. Direction follows '+pName+'.'),
      t('配对 t 检验假设各对相互独立。请核对配对、单位、差值的偏度和极端值，判断实际意义需另给阈值。','The paired t test assumes independent pairs. Verify pairing, units, skewness and outliers. Practical importance needs an external criterion.'),
      [['Δ > 0',up],['Δ < 0',down],['Δ = 0',j.n-up-down],[t('中位数','Median'),f(j.median)]])
 }
 if(r.agent==='stats'&&/变量关系/.test(title)){
    const rho=/Spearman|秩/.test(r.title+' '+M[2]?.label)||method==='spearman'
    const trend=rho?t('单调','monotonic'):t('线性','linear'),value=nVal(M[2]?.value)
    const n=M[0].value
    return put('两变量相关','Bivariate association',
       x+' × '+y+'　'+(a.type==='histogram2d'?t('颜色越深，区间内观测越多。','Darker bins contain more observations.'):t('每行有效观测对应一个点，重叠时可能遮挡。','Each dot represents a complete record. Some overlap may be hidden.'))+(rho?'':t('直线是最小二乘拟合。',' The line is a least-squares fit.')),
       'n = '+n+'　'+fragments()+'.',
       !finite(value)||value===0?t('当前精度下没有明确的相关方向。','Direction cannot be resolved at the reported precision.'):t('样本中的'+trend+'相关方向为'+(value>0?'正':'负')+'。请结合区间判断精度。','The sample '+trend+' association is '+(value>0?'positive':'negative')+'. Consider uncertainty alongside the estimate.'),
       t('分层后相关方向可能改变。相关性不能证明因果，接近零的系数也不排除复杂关系。','Subgroup associations can differ. Correlation does not establish causality and a near-zero coefficient does not exclude complex relationships.'))
 }
 if(['advanced','stats'].includes(r.agent)&&a.type==='box'){
    const isAnova=r.agent==='advanced',rows=traces.filter(z=>z.type==='box').map(z=>{
      const v=vals(z.y).sort((a,b)=>a-b)
      return {name:token(z.name),n:v.length,mean:v.reduce((u,v)=>u+v,0)/v.length,median:linearQuantile(v,.5),lo:linearQuantile(v,.25),hi:linearQuantile(v,.75)}
    }).filter(z=>z.n)
    if(!rows.length)return
    const dif=/Welch/.test(r.title)&&!isAnova,group=rows.map(z=>[z.name,'n = '+z.n,t('中位数 ','Median ')+f(z.median)+'   '+t('均值 ','Mean ')+f(z.mean)])
    const result=dif&&rows.length===2?t('均值差按 '+rows[0].name+' 减 '+rows[1].name+' 计算，箱体中的横线表示中位数。','Means are contrasted as '+rows[0].name+' minus '+rows[1].name+'. The centre lines in the boxes show medians.'):isAnova?t('总体检验考察各组均值。具体组对请查看 Games–Howell 同时区间与校正后的 P 值。','The overall test addresses group means. Consult Games–Howell simultaneous intervals and adjusted P values for specific pairs.'):t('秩检验比较整体分布。分布形状不同时，不能直接归结为中位数差异。','Rank tests compare distributions. Shape differences make a median-shift interpretation unreliable.')
    return put(isAnova?'Welch 多组比较':'各组分布',isAnova?'Welch ANOVA':'Group distributions',
     (param.target||y||'')+t(' 的箱线图。箱体表示组内四分位距，横线表示中位数。',' by group. Boxes show the interquartile range, with a line for the median.'),
     t('共 '+rows.length+' 组，各组中位数范围为 ','Across '+rows.length+' groups, medians range from ')+extent(rows.map(z=>z.median))+'. '+fragments()+'.',result,unit,group)
 }
 if(r.agent==='stats'&&a.type==='bar'){
    const cats=a.x||[],e=cats.map((k,i)=>[token(k),...traces.map(g=>token(g.name)+'  '+f(g.y[i],1)+'%')])
    const examples=cats.map((k,i)=>traces.map(row=>[token(k),token(row.name),row.y[i]]).filter(v=>finite(v[2])).sort((u,v)=>v[2]-u[2])[0]).filter(Boolean)
    return put('各组类别构成','Composition by group',
     t('横轴为分组，每根堆叠条形的总高度为 100%，颜色对应结局类别。','Each stacked bar sums to 100% within one group. Colour represents the response category.'),
     t('共 '+cats.length+' 组，'+traces.length+' 个类别。','There are '+cats.length+' groups and '+traces.length+' categories.')+' '+fragments()+'.',
     examples.slice(0,3).map(([k,c,r])=>t(k+' 组占比最高的类别为 '+c+'（'+f(r,1)+'%）。',k+' has the highest share in '+c+' ('+f(r,1)+'% of the group).')).join(' '),
     t('等高的条形可能对应不同样本数。比例相近不代表等效，须查看原始计数和稀疏单元格。','Equal bar heights can mask different denominators. Similar proportions do not establish equivalence. Check counts and sparse cells.'),e.map(row=>[row[0],row.slice(1).join('　')]))
 }
 if(r.agent==='survival'&&/Kaplan/.test(title)){
    const unit=({天:t("天","days"),月:t("月","months"),周:t("周","weeks"),小时:t("小时","hours"),年:t("年","years")})[param.unit]||param.unit||x.match(/[（(](.+?)[)）]/)?.[1]||''
    const groups=traces.filter(z=>z.mode==='lines'&&z.showlegend!==false&&z.line?.shape==='hv').map(z=>{
      const at=z.y.findIndex(q=>finite(q)&&q<=.5)
      return [token(z.name).replace(/^全部 /,t('全部 ','Overall ')),at<0?t('未达到','Not reached'):f(z.x[at])+' '+unit,at<0]
    })
    if(!groups.length)return
    const not=groups.filter(q=>q[2]).length
    return put('Kaplan–Meier 生存曲线','Kaplan–Meier curves',
     t('时间单位为 '+(unit||'输入尺度')+'。实线为生存概率，点线为逐点 95% 区间，短竖线表示删失。','Time in '+(unit||'input units')+'. Solid steps show survival, dotted lines show pointwise 95% intervals and ticks mark censoring.'),
     t('共 '+M[0].value+' 人，'+M[1].value+' 个事件，'+M[2].value+' 人删失。各组中位生存期为 ',M[0].value+' participants with '+M[1].value+' events and '+M[2].value+' censored. Median survival by group ')+groups.map(g=>g[0]+' '+g[1]).join(t('、',', '))+'.',
     (not?t('有 '+not+' 组在随访期内未降至 0.5，无法估计中位数。',not+' group(s) did not reach 0.5 during follow-up. Median survival could not be estimated for them.'):t('各组在观察期内均达到中位生存期。','Median survival was reached in all groups.'))+(M[3]?t('全局未调整的 log-rank 检验 P = ',' The unadjusted global log-rank test gives P = ')+M[3].value+'.':''),
     t('需核对非信息性删失假设和各时点在险人数。尾部常由少数人决定，未经调整的曲线无法排除混杂。','Check non-informative censoring and numbers at risk. Few people may support the tails. Unadjusted curves cannot exclude confounding.'),groups.map(g=>[g[0],g[1]]))
 }
 if(['advanced','survival'].includes(r.agent)&&a.error_x){
    const scale=r.agent==='survival'?'HR':method==='logit'||/Logistic/i.test(title)?'OR':'β',zero=scale==='β'?0:1
    const rows=Array.from(a.x||[],(v,i)=>({name:token(a.y[i]),est:v,lo:v-(a.error_x.arrayminus||a.error_x.array)[i],hi:v+a.error_x.array[i]})).filter(z=>[z.est,z.lo,z.hi].every(finite))
    if(!rows.length)return
    const first=rows[0],n=rows.filter(z=>z.lo<=zero&&z.hi>=zero).length
    const risk=scale==='HR'?t('需复核比例风险假设和删失。HR 描述相对瞬时风险，不能换算为个体绝对风险。','Check proportional hazards and censoring. A hazard ratio alone does not give individual absolute risk.'):scale==='OR'?t('OR 是优势比，不能直接当作风险比。需复核线性假设和分离。','An odds ratio is not a risk ratio. Check logit linearity and separation.'):t('需复核线性假设、极端值和误差相关。系数不能直接代表干预效果。','Check linearity, extreme observations and error dependence. Slopes need not represent intervention effects.')
    return put(scale==='HR'?'Cox 回归':scale==='OR'?'Logistic 回归':'线性回归',scale==='HR'?'Cox regression':scale==='OR'?'Logistic regression':'Linear regression',
     t('点和横线表示各变量增加一个原始单位时的调整后 '+scale+' 及 95% 置信区间。虚线为 '+zero+'。','Points and bars show adjusted '+scale+' per original unit and 95% confidence intervals. The reference is '+zero+'.'),
     t('图中第一项 ','First term shown ')+first.name+'　'+scale+' = '+interval(first,4)+'. '+t('共有 '+n+' / '+rows.length+' 个区间包含参考值。',n+' / '+rows.length+' intervals include the reference.'),
     first.name+'　'+direction(t,first,zero),risk+' '+t('未对系数的多重检验做校正。','No multiplicity correction was applied to the coefficients.'),
     rows.map(z=>[z.name,scale,interval(z,5)]))
 }
 if(r.agent==='advanced'&&a.type==='heatmap'){
    const pairs=[]
    for(let i=0;i<a.z.length;i++)for(let j=0;j<i;j++)if(finite(a.z[i][j]))pairs.push([token(a.y[i]),token(a.x[j]),a.z[i][j]])
    pairs.sort((a,b)=>Math.abs(b[2])-Math.abs(a[2]))
    const top=pairs[0]
    if(!top)return
    const count=ms.find(q=>q[0].startsWith('FDR'))?.[1]
    return put('多变量相关矩阵','Correlation matrix',
     t('颜色表示相同完整记录中的 Pearson 相关。计算比较次数时剔除对角线与重复项。','Colour indicates Pearson correlations on a common set of complete records. Redundant pairs and the diagonal are excluded.'),
     t('在 '+M[0].value+' 行、'+pairs.length+' 对比较中，绝对相关最大的一对为 ','Among '+M[0].value+' rows and '+pairs.length+' pairs, the largest absolute correlation is ')+top[0]+' × '+top[1]+'　r = '+f(top[2],4)+'.',
     t('按 BH FDR ≤ 0.05 筛得 '+count+' 对。最深的色块仅代表相关程度，不标记通过检验。',count+' pairs meet BH FDR ≤ 0.05. Colour reflects correlation magnitude and direction only.'),
     t('从许多相关中挑选最大的可能会高估效应。须核对异常值、成对结果和校正后的 P 值。','Selecting the strongest association can inflate its apparent size. Check outliers, each pair and adjusted P values.'),pairs.slice(0,8).map(r=>[r[0],r[1],'r = '+f(r[2],4)]))
 }
 if(r.agent==='advanced'&&/PC1/.test(x)){
    const cluster=method==='kmeans'||/K-means/i.test(title)
    const rows=traces.map((g,i)=>[cluster?'C'+(i+1):'N',g.x.length])
    const var1=M.find(m=>m.label==='PC1')?.value,var2=M.find(m=>m.label==='PC2')?.value,sil=M.find(m=>m.label==='平均轮廓系数')?.value
    return put(cluster?'K-Means 聚类投影':'主成分投影',cluster?'K-means projection':'Principal components',
       t('对原始变量标准化后，以前两主成分为坐标。每点为一行有效记录。','Standardized features projected onto the first two components. Each point is a complete observation.'),
       'n = '+M[0].value+'　PC1 = '+var1+'　PC2 = '+var2+(cluster?t('。各簇样本量为 ','. Cluster sizes ')+rows.map(q=>q[1]).join(' / '):'')+'.',
       cluster?(sil?t('全特征空间的平均轮廓系数为 '+sil+'。','Mean silhouette in the full feature space is '+sil+'.'):t('当前只显示分组规模和投影，未报告轮廓系数。','Only cluster sizes and projections are available. No silhouette was reported.')):t('这两个坐标概括了主要变异方向。可对照载荷表核查贡献较大的变量。','These axes summarize major directions of variation. Inspect the loading table for influential features.'),
       cluster?t('分簇使用全部入选变量。二维图上是否分离不能证明存在可重复亚型，需比较不同 K 和重抽样稳定性。','All selected features entered clustering. Two-dimensional separation cannot establish reproducible subtypes. Compare K and resampling stability.'):t('主成分方向符号可翻转，距离只反映投影，不能作为分组差异检验。','Axis signs can flip. Distances are projected and do not test group differences.'),rows)
 }
 if(r.agent==='rna'){
   const ref=param.reference,contrast=param.contrast,cmp=contrast&&ref?token(contrast)+' − '+token(ref):t('比较组 − 参照组','Comparison − reference')
   const rows=keys.filter(v=>v.mode==='markers'),n=M[0].value
   const lim=t('样本配对、批次和基因筛选会影响所见模式。须核对设计矩阵及独立生物学重复。','Pairing, batches and feature selection can affect the pattern. Check the design and independent biological replicates.')
   if(/火山/.test(title)){
      const plotted=rows.reduce((n,v)=>n+v.x.length,0)
      const signed=nVal(M[2].value)+nVal(M[3].value)
      return put('差异表达火山图','Differential expression',
       t('横轴为 log₂ 倍数变化（'+cmp+'），纵轴为 −log₁₀ FDR。','Log₂ fold change ('+cmp+') versus −log₁₀ FDR.')+' FDR ≤ '+f(+param.fdr,4)+'　|log₂FC| ≥ '+f(+param.lfc)+'.',
       t('检验 '+M[1].value+' 个基因。上调 '+M[2].value+' 个，下调 '+M[3].value+' 个。',M[1].value+' genes tested. '+M[2].value+' up and '+M[3].value+' down.'),
       signed?t('按两项阈值筛得 '+signed+' 个基因。',signed+' genes passed both thresholds.'):t('当前没有同时满足两项阈值的基因，不能因此认定无效应。','No gene passes both thresholds. This does not establish absence of an effect.'),
       (plotted<nVal(M[1].value)?t('显示 '+plotted+' 个点，计数来自完整检验表。','Only '+plotted+' points are plotted. Counts use the complete results. '):'')+t('入选基因不直接证明生物机制，需另行验证。','Selected genes require independent assessment before a mechanistic claim.'))
   }
   if(/主成分/.test(title)){
      const col=rows.map(g=>[token(g.name),g.x.length])
      const pair=param.paired||traces.some(g=>g.mode==='lines')
      return put('样本主成分投影','Sample principal components',
        t('按基因方差筛选后逐基因中心化。点代表样本。','High-variance genes are centred before projection. Each point represents a sample.')+(pair?t('线段连接配对样本。',' Lines connect pairs.'):''),
        x+'　'+y+'　'+col.map(([g,k])=>g+' n = '+k).join('　')+'.',
        t('相邻样本在这两个主要变异方向上的表达模式较接近。','Samples close in this view have similar projected expression profiles.'),
        lim+' '+t('这张图不检验组间差异。','The projection does not test group differences.'),col)
   }
   if(/热图/.test(title)){
      const z=a.z,yl=l.yaxis?.ticktext||[],no=nVal(M[2].value)+nVal(M[3].value)===0
      if(!z?.length)return
      const ranges=z.map((v,i)=>[token(yl[i]||i+1),extent(v,2)])
      return put('基因表达热图','Expression heatmap',
       t('每行一个基因，颜色为基因内标准分数。左侧为参照组。','Rows represent genes. Colour shows within-gene z scores. The reference is on the left.'),
       t('图中有 '+z.length+' 行、'+z[0].length+' 列，全部色块的 Z 分数范围为 ','The '+z.length+' × '+z[0].length+' matrix spans z scores of ')+extent(z.flat(),2)+'.',
       no?t('当前没有基因通过阈值。展示的高排名条目只能用于查看样本间模式。','No gene passed the cutoffs. Top-ranked rows illustrate sample patterns only.'):t('所选基因的行内颜色差异反映相对表达，不能比较两个基因的绝对丰度。','Colour differences represent relative expression within a row. Absolute expression cannot be compared across genes.'),
       t('在同一批数据中筛选后显示分组，会夸大视觉分离。','Selecting and plotting on the same samples can exaggerate apparent separation.')+' '+lim,ranges)
   }
   if(/Reactome/.test(title)){
      const pp=Array.from(a.x,(v,i)=>[token(a.text[i]),v,a.customdata[i]]).filter(row=>finite(row[1])&&finite(row[2])).sort((u,v)=>u[2]-v[2])
      if(!pp.length)return
      const k=pp.filter(r=>r[2]<=+param.fdr).length
      return put('Reactome 通路富集','Reactome enrichment',
       t('横条为观察命中数除以预期命中数，仅展示部分命中通路。','Bars show the observed-to-expected hit ratio for a subset of pathways with hits.'),
       t('所示通路中 FDR 最低的是 ','Lowest FDR in this display ')+pp[0][0]+'　'+f(pp[0][1])+'×　FDR = '+f(pp[0][2],4)+'.',
       t('图中 '+k+' / '+pp.length+' 条通路满足 FDR 阈值，完整数量以全表为准。',k+' / '+pp.length+' displayed pathways meet the FDR threshold. See the full table for total counts.'),
       t('结果依赖背景基因集和映射，通路之间可能重叠。过度代表不表示通路被激活。','Gene background, mapping and pathway overlap matter. Over-representation does not imply activation.'),
       pp.map(v=>[v[0],f(v[1])+'×','FDR '+f(v[2],4)]))
   }
 }
 if(r.agent==='clinical'&&traces.length===2){
   const [base,model]=traces
   const n='n = '+M[3].value
   const risk=t('结果仅针对内部留出集。评估外推性需独立数据及不确定区间。','These results use an internal holdout set. Assess generalizability with independent data and uncertainty intervals.')
   if(/ROC/.test(title)){
     const auc=+M[0].value
     return put('ROC 曲线','Receiver operating characteristic',
       t('随分类阈值变化，横轴为假阳性率，纵轴为真阳性率。对角线为随机排序参考。','False-positive rate versus true-positive rate across thresholds. The diagonal represents random ordering.'),
       n+'　AUROC = '+M[0].value+'.',
       auc>.5?t('本次留出集中的排序表现高于随机参考值 0.5。','Observed discrimination exceeds the 0.5 chance reference in this holdout.'):t('本次排序表现未高于 0.5，请核对正类与概率方向。','Observed discrimination does not exceed 0.5. Verify the positive class and score direction.'),
       t('排序表现不能判断概率是否准确或干预是否有益。','Discrimination does not assess calibration or clinical utility.')+' '+risk)
   }
   if(/校准/.test(title)){
     const rows=model.x.map((x,i)=>[x,model.y[i],Number.parseInt(model.text?.[i],10)]).filter(z=>z.slice(0,2).every(finite))
     const [p,b,c]=rows.slice().sort((a,b)=>Math.abs(b[0]-b[1])-Math.abs(a[0]-a[1]))[0]||[]
     if(!finite(p))return
     return put('校准曲线','Calibration',
       t('留出集按概率分为五个等宽组，跳过空组。点表示组内平均预测概率与实际正类比例。','Five equal-width probability bins on the holdout. Points show predicted and observed risk in each non-empty bin.'),
       t('偏差最大组的平均预测为 '+pct(p,2)+'，实际为 '+pct(b,2)+'。','The largest-gap bin has '+pct(p,2)+' predicted and '+pct(b,2)+' observed.')+(finite(c)?' n = '+c+'.':'')+' Brier = '+M[2].value+'.',
       p===b?t('所示组在当前精度下均落在参考线上。','Displayed groups lie on the diagonal at this precision.'):t('这个组的平均概率'+(p<b?'低估':'高估')+'了 '+f(Math.abs(p-b)*100,2)+' 个百分点。','This group shows '+(p<b?'underprediction':'overprediction')+' by '+f(Math.abs(p-b)*100,2)+' percentage points.'),
       t('分组偏差受到样本量和分箱影响，最大偏差组不代表总体。Brier 分数同时受区分度和校准影响。','Group size and binning affect the largest gap. It does not describe overall calibration. The Brier score reflects both discrimination and calibration.')+' '+risk,
       rows.map(([x,y,k])=>[finite(k)?'n = '+k:'—',t('预测 ','Predicted ')+pct(x,3),t('实际 ','Observed ')+pct(y,3)]))
   }
   if(/精确率/.test(title)){
     const rate=base.y[0],ap=+M[1].value
     return put('精确率与召回率','Precision and recall',
      t('横轴为召回率，纵轴为精确率。虚线是留出集正类比例。平均精确率按召回率增量加权。','Precision against recall. The dashed line represents holdout prevalence. AP is weighted by recall increments.'),
      n+'　AP = '+f(ap)+'　'+t('正类比例 ','Prevalence ')+pct(rate)+'.',
      t('平均精确率与正类比例之差约为 ','AP differs from prevalence by about ')+f((ap-rate)*100,1)+t(' 个百分点。',' percentage points.'),
      t('正类比例改变会影响精确率。不能由曲线面积或平均值确定行动阈值。','Precision depends on prevalence. This summary does not set an action threshold.')+' '+risk)
   }
 }
 if(r.agent==='clinical'&&/决策曲线/.test(title)&&traces.length===3){
   const [all,none,model]=traces
   const rows=model.x.map((x,i)=>[x,model.y[i],Math.max(all.y[i],none.y[i])]).filter(row=>row.every(finite))
   if(!rows.length)return
   const over=rows.filter(v=>v[1]>v[2]+1e-12).length
   return put('内部留出集决策曲线','Decision curves on the holdout set',
      t('横轴为概率阈值，纵轴为净获益。比较模型、全部阳性与全部阴性三种策略。','Net benefit across risk thresholds for the model, treating all and treating none.'),
      t('共评估 '+rows.length+' 个阈值。模型在其中 '+over+' 个点同时高于两种参照。','Among '+rows.length+' evaluated thresholds, the model exceeds both comparators at '+over+'.'),
      over?t('这些阈值下模型显示更高的样本净获益。相邻阈值依赖同一批人，不能作为独立重复。','At these thresholds the model has higher sample net benefit. Adjacent thresholds use the same individuals.'):t('所评估的网格上，未观察到同时高于两种参照的点。','No evaluated grid point improves on both comparators.'),
      t('纵轴下限为 −0.15，比较使用全部未截断数值。须事先指定有临床意义的范围，不能根据峰值选择干预阈值。','The y axis is clipped at −0.15. Comparisons use unclipped values. Prespecify relevant ranges and avoid selecting an intervention threshold at the peak.'),
      rows.filter((v,i)=>i%10===0||i===rows.length-1).map(([x,m,r])=>[pct(x),'NB '+f(m,4),t('较优参照 ','Best comparator ')+f(r,4)]))
 }
 return null
}

