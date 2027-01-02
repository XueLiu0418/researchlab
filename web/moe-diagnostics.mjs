import {h,field,select,styleSheet,save,zip,csv,table,items,useButtons} from './labkit.mjs?v=e268544052fa96'
import {seq,plate,ink,muted,white,wash,light,axis,rule,g,seg,mark,trace,area,box,glyph,end,mid,fmt,mix,tip,ci,colors,axisRange,axes,tick} from './clinical-art.mjs?v=e268544052fa96'
import {labels} from './clinical-art.mjs?v=e268544052fa96'
import {readNote,figureGuide,dec,pct} from './figure-reading.mjs?v=e268544052fa96'
import {attachNotes,artPackage} from './analysis-plate.mjs?v=e268544052fa96'
import {chartActions} from './clinical-art-controls.mjs?v=e268544052fa96'
import {plateGuide} from './reading-visual.mjs?v=e268544052fa96'
const refs=[['Jacobs et al. · Adaptive mixtures of local experts','https://www.cs.toronto.edu/~hinton/absps/jjnh91.pdf'],['Clinical phenotyping with a mixture of experts','https://pubmed.ncbi.nlm.nih.gov/37908872/'],['TRIPOD+AI','https://www.bmj.com/content/385/bmj-2023-078378']]
const ramp=(v,i)=>{
 const pal=colors(v)
 if(v.tone==='mono')return pal[i%pal.length]
 return [v.main,v.alt,pal[2],pal[3],pal[4],pal[5]][i]||pal[i%pal.length]
}
const color=(v,i)=>/^#[0-9a-f]{6}$/i.test(ramp(v,i))?ramp(v,i):colors(v)[i]
const ep=(t,i)=>t('专家 ','Expert ')+(i+1)
const one=a=>a.toFixed(1)
const per=x=>one(100*x)+'%'
const mean=v=>v.reduce((s,x)=>s+x,0)/v.length
const wrap=(name,data)=>({name,data})
function tables(a){
 const d=a.test
 return [
  wrap('weights',[['expert','development_mean','test_mean','test_sd','test_p10','test_p90','argmax_n','mean_weighted_probability'],...d.experts.map((r,i)=>[i+1,a.train.experts[i].mean,r.mean,r.sd,r.q10,r.q90,r.wins,r.contribution])]),
  wrap('rank_groups',[['rank_group','n','min_probability','max_probability','mean_probability',...d.experts.map((_,i)=>'weight_'+(i+1))],...d.bands.map((b,i)=>[i+1,b.n,b.lo,b.hi,b.p,...b.w])]),
  wrap('fit',[['step','objective','negative_log_likelihood'],...a.history]),
  wrap('starts',[['start','seed','converged','iterations','gradient_norm','objective','log_loss','selected'],...a.starts.map(x=>[x.start,x.seed,+x.converged,x.iterations,x.gradient,x.objective,x.logloss,+(x.start===a.winner)])])
 ]
}
export function moePlate(a,v={}){
 const t=labels(v),d=a.test,k=d.k,c=i=>color(v,i)
 const unit=axisRange([],{fixed:[0,1],ticks:[0,.25,.5,.75,1]})
 const title=t('混合专家模型的权重分配与拟合诊断','Mixture of experts · routing and fit')
 const peak=d.experts.reduce((j,e,i)=>e.mean>d.experts[j].mean?i:j,0)
 const avg=d.experts[peak].mean,minimum=Math.min(...d.experts.map(x=>x.mean))
 const flat=d.experts.every(x=>x.sd<.01)
 const gtitle=t('各专家的门控权重','Gate weights by expert')
 const left={w:482,h:318,name:gtitle,note:'K = '+k,
 caption:t('实心点为留出集平均门控权重，竖线为开发集均值，线段覆盖留出集权重的经验第 10 至第 90 百分位。','Dots show test means, vertical ticks show development means, and horizontal bars span empirical test percentiles 10–90.'),
 draw(w){
   const T=65,B=252,h=(B-T)/k,L=86,R=w-56
   const {X,fg}=axes({L,R,T,B,x:unit,y:unit,noY:true,xname:t('分配权重','Routing weight')})
   let s=fg+mark(20,44,c(0),0,4.8,white,1)+glyph(32,48,t('留出均值','Test mean'),12.9)+seg(166,38,166,50,ink,2)+glyph(177,48,t('开发均值','Development mean'),12.9)
   s+=ci(339,370,44,rule,1.7,3.7)+glyph(381,48,'P10–P90',12.8)
   for(const x of unit.ticks)s+=seg(X(x),T,X(x),B,light,.9)
   for(const [i,b] of d.experts.entries()){
     const y=T+(i+.5)*h,clr=c(i),dev=a.train.experts[i].mean
     s+=end(L-12,y+4.5,ep(t,i),13.7,ink)
     s+=ci(X(b.q10),X(b.q90),y,clr,2.35,4.6)+seg(X(dev),y-9,X(dev),y+9,ink,1.8)
     s+=tip(ep(t,i)+' · '+fmt(b.mean,4),mark(X(b.mean),y,clr,0,5.1,white,1.2))
     s+=end(w-2,y+4.5,per(b.mean),13.3,ink,500)
   }
   return s
 }}
 const right={w:506,h:318,name:t('开发集优化过程','Development optimisation'),note:'L-BFGS  ·  '+a.history.at(-1)[0],
 caption:t('主线为每次迭代的正则化目标函数，虚线为未加惩罚的负对数似然，两者均按开发记录数取均值。','Solid line shows penalised loss. The dashed line shows unpenalised negative log likelihood per development record.'),
 draw(w){
   const hist=a.history,Xmax=Math.max(1,hist.at(-1)[0])
   const {X,Y,bg,fg}=axes({L:68,R:w-24,T:69,B:252,x:axisRange([],{fixed:[0,Xmax],count:5}),y:axisRange(hist.flatMap(row=>row.slice(1)),{low:0,count:4}),grid:true,xname:t('迭代次数','Iteration'),yname:t('损失','Loss')})
   let s=bg+fg
   for(const [i,tag] of [t('含惩罚项','Penalised loss'),t('对数损失','Log loss')].entries()){
     const u=65+173*i,pattern=i?'6 4':''
     s+=seg(u,44,u+25,44,c(i),2.3,pattern)+glyph(u+32,48,tag,13)
     s+=trace(hist.map(p=>[X(p[0]),Y(p[i+1])]),c(i),2.15,pattern)
     s+=mark(X(hist.at(-1)[0]),Y(hist.at(-1)[i+1]),c(i),0,3.4)
   }
   return s
 }}
 const lower={w:1016,h:293,name:t('按预测概率排序的专家构成','Expert composition across predicted probability ranks'),note:t('内部留出','Internal test')+'  ·  n = '+d.n,
 caption:t('留出记录按预测概率由低到高排列后分为 '+d.bands.length+' 组，每根柱表示组内平均门控权重，黑线为组内平均预测概率。','Test records sorted by model probability are divided into '+d.bands.length+' rank groups. Each stacked column shows mean gate weights. The black line shows mean predicted probability.'),
 draw(w){
   const m=d.bands.length,T=73,B=233,L=70,R=w-24,step=(R-L)/m
   const x=axisRange([],{fixed:[0,1],ticks:[0,.25,.5,.75,1]})
   const {fg,Y}=axes({L,R,T,B,x,y:unit,fx:a=>String(a*100)+'%',xname:t('预测概率百分位','Percentile of predicted probability'),yname:t('权重 / 概率','Weight / probability')})
   let s=''
   for(let j=0;j<k;j++)s+=box(L+j*110,39,14,11,c(j))+glyph(L+20+j*110,49,ep(t,j),13)
   s+=seg(745,44,773,44,ink,2.3)+glyph(782,49,t('平均预测概率','Mean predicted probability'),13)
   for(const [i,b] of d.bands.entries()){
      let base=0
      for(const [j,wt] of b.w.entries()){
         s+=tip('n = '+b.n+' · '+ep(t,j)+' · '+per(wt),box(L+i*step+.5,Y(base+wt),step-1,(B-T)*wt,mix(c(j),white,.16)))
         base+=wt
      }
   }
   const path=d.bands.map((b,i)=>[L+step*(i+.5),Y(b.p)])
   return s+trace(path,white,4.5)+trace(path,ink,2.05)+path.map(([x,y])=>mark(x,y,ink,0,2.8,white,.9)).join('')+fg
 }}
 const captions=[left,right,lower].map(x=>x.caption)
 const note=readNote('',captions[0],
   t('每条记录的门控权重总和为 1。第 10 至 90 百分位呈现记录间差异。','Gate weights sum to one per record. The 10th–90th percentiles describe variation across records.'),
   t('平均分配最高为'+ep(t,peak)+'，留出均值 '+per(avg)+'，开发均值 '+per(a.train.experts[peak].mean)+'。',ep(t,peak)+' has the largest mean weight, '+per(avg)+' in test and '+per(a.train.experts[peak].mean)+' in development.'),
   t('线段为分布范围，不能解释为均值的置信区间。不同拟合的编号未必可比。','Bars are distributional ranges, not confidence intervals. Expert order can permute across fits.'),d.experts.map((x,i)=>[ep(t,i),per(x.mean),per(x.q10)+'–'+per(x.q90)]))
 const fit=readNote('',captions[1],
   t('同一训练设计下比较 '+a.starts.length+' 组初始值，在收敛的拟合中选取目标函数最小者。','Compared '+a.starts.length+' initialisations with the same design and minimised the objective among converged fits.'),
   t('选中第 '+a.winner+' 组，最终目标值 '+dec(a.objective,4)+'，对数损失 '+dec(a.loss,4)+'。','Selected start '+a.winner+' with final objective '+dec(a.objective,4)+' and log loss '+dec(a.loss,4)+'.'),
   t('损失只反映开发样本上的拟合。非凸优化可能到达不同的局部最优。','This is a development trajectory only. Nonconvex optimisation can reach different local solutions.'),[['n',a.devN],[t('已收敛','Converged'),a.starts.filter(x=>x.converged).length,a.starts.length]])
 const rank=readNote('',captions[2],
   t('同色部分越高，该组平均分配给相应专家的权重越大。','A taller segment denotes a higher mean weight for the corresponding expert.'),
   t('最低和最高排序组的平均预测概率分别为 '+per(d.bands[0].p)+' 与 '+per(d.bands.at(-1).p)+'。','Mean predicted probabilities in the lowest and highest groups are '+per(d.bands[0].p)+' and '+per(d.bands.at(-1).p)+'.'),
   t('黑线上升由排序方式决定，不能证明区分度或校准。各组未使用真实结局分层。','The line rises by construction. It cannot establish discrimination or calibration. Grouping does not use the outcomes.'),[[t('分组数','Bins'),d.bands.length],['n',d.n]])
 const head=t(k+' 位 Logistic 专家通过 Softmax 门控合并。开发集 '+a.devN+' 条，内部留出 '+d.n+' 条。',k+' logistic experts with a softmax gate. '+a.devN+' development and '+d.n+' internal test records.')
 const overview=readNote('',head,
   t('每条记录的预测概率等于专家概率与相应门控权重乘积之和。有效专家数为平均门控熵的指数。','Probabilities are summed after weighting by the gate. Effective expert count is the exponential of the mean routing entropy.'),
   t('留出集平均最大权重为 '+per(d.top)+'，有效专家数 '+dec(d.effective,2)+'。留出集 Brier 为 '+dec(a.heldout.brier)+'，开发集恒定阳性率基线为 '+dec(a.baseline.brier)+'。','Mean maximum weight was '+per(d.top)+' with '+dec(d.effective,2)+' effective experts. Test Brier was '+dec(a.heldout.brier)+' versus '+dec(a.baseline.brier)+' for a constant development prevalence.'),
   t('权重反映统计模型的路由，不能划定临床亚型或判断干预效果。该评估仅使用一次内部留出。','Routing does not identify clinical subtypes or treatment effects. This is a single internal split.'),[[t('参与者重叠','Overlap'),a.units.overlap],['AUROC',dec(a.heldout.auc)],['AP',dec(a.heldout.ap)],['Brier',dec(a.heldout.brier)]])
 const warnings=[]
 if(flat)warnings.push(t('各专家权重随记录变化很小，模型接近固定加权。','Gate weights vary little across records. Routing is nearly constant.'))
 if(minimum<.02)warnings.push(t('至少一位专家的平均权重低于 2%，请检查利用不均。','At least one expert has mean weight below 2%. Check routing concentration.'))
 if(a.free>=Math.min(a.devEvents,a.devN-a.devEvents))warnings.push(t('名义参数数量不低于较小结局组的记录数。请注意过拟合，优先与简单基线及独立队列比较。','Nominal parameter count reaches the smaller outcome group size. Overfitting is a concern. Compare simpler baselines and independent cohorts.'))
 const p=plate({v,title,caption:head+' '+captions.join(' '),refs,rows:[[left,right],[lower]],details:tables(a)})
 p.warnings=warnings
 return attachNotes(p,v,overview,[note,fit,rank],false,warnings.join(' '))
}
export function renderMixture(el,a,lang,cs){
 if(!el||!a?.test)return
 styleSheet();styleSheet('clinical-art')
 const v={language:lang,tone:'auto',layout:'journal',main:cs[0],alt:cs[1]}
 const t=labels(v)
 const b=(k,txt)=>'<button type="button" data-act="'+k+'">'+h(txt)+'</button>'
 const asNum=x=>Number.isFinite(x)?x.toFixed(4):'—'
 const file=()=>'ResearchLab-MoE-'+v.language
 const tr=a.test
 let p
 function draw(){
   p=moePlate(a,v)
   const guide=plateGuide(figureGuide(p.reading.notes,p.reading.opts),p)
   const rows=tr.experts.map((x,i)=>[ep(t,i),per(a.train.experts[i].mean),per(x.mean),per(x.q10)+'–'+per(x.q90),x.wins,per(x.contribution)])
   el.innerHTML=`<div class="st-row"><h3>${t('混合专家模型 · 路由诊断','Mixture of experts · routing diagnostics')}</h3><small>${a.config.experts} ${t('位专家','experts')} · n = ${tr.n}</small></div>
   <div class="ev-weights"><span>${t('平均最大权重','Mean top weight')} <b>${per(tr.top)}</b></span><span>${t('有效专家数','Effective experts')} <b>${tr.effective.toFixed(2)}</b></span><span>${t('归一化熵','Normalised entropy')} <b>${asNum(tr.entropy)}</b></span><span>${t('留出 Brier','Test Brier')} <b>${asNum(a.heldout.brier)}</b></span></div>
   <p>${t('门控变量','Gate fields')} · ${h(a.config.gateFields.join(', ')||t('全部入模变量','All fitted features'))} 　 ${t('专家 / 门控 L2','Expert / gate L2')}　${a.config.penalty} / ${a.config.gatePenalty} 　 ${t('名义参数','Nominal parameters')}　${a.free}</p>
   ${p.warnings.map(z=>'<div class="lx-warning">'+h(z)+'</div>').join('')}
   <div class="ev-moe-bar">${select('layout',t('图版布局','View'),[['journal',t('期刊组合图','Journal plate')],...p.panels.map((q,i)=>['panel'+i,q.label])],v.layout)}
   ${select('language',t('图中文字','Figure text'),[['zh','中文'],['en','English']],v.language)}
   ${field('main',t('主色','Primary'),v.main,'type="color"')}${field('alt',t('强调色','Accent'),v.alt,'type="color"')}</div>
   <div class="ev-plot ev-moe-figure">${p.svg}</div>${guide}
   <div class="lx-controls">${b('svg','SVG ↓')}${b('paperpdf','PDF ↓')}${b('png','PNG ↓')}${b('tif','TIFF ↓')}${b('bundle',t('图版与汇总表','Figure and audit')+' ↓')}</div>
   <details class="ev-fold"><summary>${t('各专家分配与平均贡献','Weights and mean contribution')}</summary>
   ${table([t('专家','Expert'),t('开发均值','Dev mean'),t('留出均值','Test mean'),'P10–P90',t('权重最高次数','Argmax count'),t('加权贡献均值','Mean weighted P')],rows)}
   <small>${t('权重均值为每位专家在所有记录上的平均分配。贡献均值是权重与专家概率乘积的平均值。并列最高按编号优先。','Weights are averaged across records. Contributions are means of weight times expert probability. Ties use expert order.')}</small>
   <p>${t('逐行导出包含结局、预测值和权重，不含原始字段或患者标识。请按研究数据保管。','Row exports include outcomes, probabilities and weights, without original predictors or identifiers. Treat these as research data.')}</p>
   ${b('rows',t('留出集权重 CSV','Test routing CSV')+' ↓')}</details>
   <details class="ev-fold"><summary>${t('多次初始化与收敛记录','Initialisation and convergence')}</summary>
   ${table([t('初始组','Start'),t('种子','Seed'),t('迭代','Steps'),t('目标值','Objective'),t('对数损失','Log loss'),t('梯度范数','Gradient norm'),t('状态','Status')],a.starts.map(s=>[s.start,s.seed,s.iterations,asNum(s.objective),asNum(s.logloss),s.gradient.toExponential(2),s.start===a.winner?t('已选','Selected'):s.converged?t('收敛','Converged'):t('未收敛','Not converged')]))}
   <small>${t('开发 / 留出独立单位','Development / test units')}　${a.units.development} / ${a.units.test}　 ·　 ${t('交集','Overlap')} ${a.units.overlap}　 ·　 ${t('权重与概率最大复算误差','Max reconstruction error')} ${tr.identity.toExponential(2)}</small></details>
   <div class="ca-source">${refs.map(([label,url])=>'<a target="_blank" rel="noopener noreferrer" href="'+h(url)+'">'+h(label)+' ↗</a>').join('')}</div>
   <p data-moe-status role="status"></p>`
 }
 const feedback=s=>{const n=el.querySelector('[data-moe-status]');if(n)n.textContent=s}
 const ctx={warn:feedback,work:async(status,fn)=>{feedback(status);await fn();feedback('')}}
 el.classList.add('lx')
 useButtons(el,ctx,{...chartActions(ctx,()=>p,file),svg:()=>save(file()+'.svg',p.svg,'image/svg+xml'),
   rows:()=>{
      const parts=['weight','probability','weighted'].flatMap(k=>tr.experts.map((_,j)=>k+'_'+(j+1)))
      const rows=[['holdout_index','outcome','probability','max_weight_expert',...parts],...tr.rows.map(x=>[x.index,x.observed,x.p,x.winner,...x.w,...x.prob,...x.parts])]
      save('MoE-holdout-routing.csv',csv(rows),'text/csv;charset=utf-8')
   },
   bundle:()=>{
      const {rows,...test}=tr
      const audit={...a,test}
      save(file()+'.zip',zip({...artPackage(p),'diagnostics.json':JSON.stringify(audit,null,2)}),'application/zip')
   }})
 el.onchange=ev=>{const {name,value}=ev.target;if(['layout','language','main','alt'].includes(name)){v[name]=value;draw()}}
 draw()
}
