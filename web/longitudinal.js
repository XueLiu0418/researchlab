import {snapshot,panelTransfers} from './publishing-reading.mjs?v=e268544052fa96'
import {longitudinalReading} from './clinical-reading.mjs?v=e268544052fa96'
import {chartStyle,chartView,artExtras,chartActions,chartMeta,keepArt} from './clinical-art-controls.mjs?v=e268544052fa96'
import {t,n,h,field,select,items,area,table,save,styleSheet,listenWhileMounted,useButtons,asPNG,sha} from './labkit.mjs?v=e268544052fa96'
import {receive,sendTo,packageFigure} from './handoffs.mjs?v=e268544052fa96'
import {activeCohort,setCohort,readFile,check,roleKey} from './clinical-core.mjs?v=e268544052fa96'
import {mean,sum} from './causal-data.mjs?v=e268544052fa96'
import {stats} from './causal-report.mjs?v=e268544052fa96'
import {longMethods,labelsLong,clinicalDemos,loadPanelExample,initLong,longitudinalDesign,fitLong} from './longitudinal-data.mjs?v=e268544052fa96'
import {setName,modelName,codeText,fitLabel,isUsable,longFigures} from './longitudinal-figures.mjs?v=e268544052fa96'
import {notes,b,opt,flag,auditPanel,auditRows,subjectCSV,initView,current,semResult,classResult,summarize,longBundle} from './longitudinal-report.mjs?v=e268544052fa96'
import {xy,manuscript,short} from './atlas-chart.mjs?v=e268544052fa96'
const sessions=new Map()
import * as cohortStore from './clinical-core.mjs?v=e268544052fa96'
cohortStore.watchCohort?.(sessions)
const note=(cn,en)=>`<p class="lx-note">${t(cn,en)}</p>`
const compact=(v,i)=>v.map(([k,s])=>[k,s||k])
const domainOptions=(fields)=>[['',t('请选择','Choose')],...fields.map(f=>[f.key,f.key])]
function chooseOrder(c,o,prop,label){
 const cols=c.fields.filter(f=>f.numeric&&f.key!==o.id)
 const values=o[prop]
 return `<fieldset class="lg-sort"><legend>${label} · ${values.length}</legend>
 <div class="lx-controls"><select data-add="${prop}" aria-label="${h(label)}">${items(domainOptions(cols.filter(f=>!values.includes(f.key))),'')}</select>
 ${b('empty',t('清空','Clear'),false,`data-k="${prop}"`)}${b('order',t('按数字排序','Sort numerically'),false,`data-k="${prop}"`)}</div>
 <div>${values.map((s,i)=>`<span><i>${i+1}</i> ${h(s)} ${b('move','←',false,`data-i="${i}" data-k="${prop}" title="${t('前移','Move left')}" ${i===0?'disabled':''}`)}${b('remove','×',false,`data-i="${i}" data-k="${prop}" title="${t('移除','Remove')}"`)}</span>`).join('')}</div></fieldset>`
}
function inputForm(key,c,o){
 const ex=clinicalDemos()[c.source],biv=key==='clpm',km=key==='kmeans',traj=key==='trajectory'
 const fields=domainOptions(c.fields.filter(a=>a.numeric)),raw=domainOptions(c.fields)
 const layouts=[['long',t('长表 · 每人每期一行','Long · one row per visit')],['wide',t('宽表 · 每人一行','Wide · one row per participant')],...(km?[['features',t('普通特征聚类','Ordinary feature matrix')]]:[])]
 const share=activeCohort()
 const files=Object.entries(clinicalDemos()).filter(([k])=>k!=='paquid'||traj)
 let panel=`<section class="lx-panel"><div class="lx-between"><div><h2>${h(ex?.label||c.name)}</h2><small>${c.rows.length} ${t('条记录','rows')}　·　${c.fields.length} ${t('个字段','fields')}　·　SHA-256 ${c.hash.slice(0,12)}</small></div>${ex?`<a download class="lx-button" href="${new URL('./samples/'+ex.file,import.meta.url).href}">${t('下载示例','Download example')} ↓</a>`:''}</div>
 <div class="lg-selector">${files.map(([k,a])=>b('example',a.label,false,`data-k="${k}" aria-pressed="${k===c.source}"`)).join('')}
 ${share&&share!==c?b('useShared',t('切换至共享队列','Use shared cohort')):''}${b('share',share===c?'✓ '+t('临床共享队列','Shared cohort'):t('共享至临床研究','Share with clinical studies'))}</div>
 <div class="lx-info">${h(ex?.note||t('个体编号仅用于对齐或归组，不进入模型。请确认记录不含直接身份信息。','Subject codes align observations only. Remove direct identifiers before importing.'))}</div>
 <div class="lx-grid" style="--n:${o.layout==='long'?3:2}">${opt('layout',t('数据结构','Layout'),layouts,o.layout)}${opt('id',o.layout==='long'?t('个体 ID','Subject ID'):t('个体 ID（可选）','Subject ID (optional)'),raw,o.id)}
 ${o.layout==='long'?opt('time',t('数值时间或期次','Numeric time or wave'),fields,o.time)+opt('x',t('观测指标 X','Measure X'),fields,o.x)+(biv?opt('y',t('观测指标 Y','Measure Y'),fields,o.y):'')+field('units',t('时间单位','Time unit'),o.units,'maxlength="28"'):''}</div>`
 if(o.layout==='wide')panel+=chooseOrder(c,o,'xs',t('按测量时间添加 X','Add X columns in time order'))+(biv?chooseOrder(c,o,'ys',t('按相同时点添加 Y','Add aligned Y columns')):'')+`<div class="lx-grid">${field('times',t('时间点，用逗号分开','Time points, comma separated'),o.times,'maxlength="600"')}${field('units',t('时间单位','Time unit'),o.units,'maxlength="28"')}${field('xLabel',t('X 指标名','X name'),o.xLabel,'maxlength="70"')}${biv?field('yLabel',t('Y 指标名','Y name'),o.yLabel,'maxlength="70"'):''}</div>`
 if(o.layout==='features')panel+=chooseOrder(c,o,'features',t('选择用于聚类的数值特征','Numeric features for clustering'))
 if(biv)panel+=flag('irregularOK',t('允许不等间隔的公共波次，采用自由路径，逐段解释。','Allow unequally spaced common waves with interval-specific coefficients.'),o.irregularOK)
 if(traj)panel+=opt('minObs',t('每人至少保留的有效测量数','Minimum observed assessments per person'),[2,3,4,5,6,7,8,9,10].map(j=>[j,j]),o.minObs)
 if(km&&o.layout!=='features')panel+=opt('kMissing',t('缺失轨迹','Incomplete profiles'),[['complete',t('只用完整轨迹','Complete profiles only')],['interpolate',t('线性内插 · 不向两端外推','Linear interpolation within observed range')]],o.kMissing)
 return panel+`<div class="lx-gap">${flag('ack',t('已核对去标识化、个体编号与时间顺序。','I checked de-identification, IDs and time order.'),c.ack)}</div>
 <div class="lx-between"><small>${t('重复个体 × 期次会停止分析。','Duplicate subject × time pairs stop analysis.')}</small>${b('next',t('查看随访质控','Review follow-up')+' →',true)}</div></section>`
}
function profile(d,o){
 const series=[{name:d.xLabel,line:!d.features,shape:0,data:d.profile.map((x,i)=>({x:d.features?i+1:x.time,y:x.nx}))}]
 if(d.biv)series.push({name:d.yLabel,line:true,shape:1,dash:'6 3',data:d.profile.map(x=>({x:x.time,y:x.ny}))})
 const cover=d.records.length>0,unbalanced=cover&&d.times.length>20
 const panel=xy({title:cover?t('随访观测数','Follow-up observations'):t('各期可用人数','Available measurements'),series,xlabel:d.features?t('特征序号','Feature index'):o.units,ylabel:cover?t('观测数','Observations'):t('人数','Participants'),zero:true,caption:unbalanced?t('仅此图按时间分箱，模型使用真实时点','Binned for display only. Models use actual times.'):''})
 const sim=d.source==='wide'||d.source==='panel'
 return `<section class="lx-panel"><div class="lx-between"><h2>${t('随访与缺失核对','Follow-up and missingness')}</h2><span class="lx-chip">${sim?t('模拟队列','Simulation'):d.source==='paquid'?'PAQUID':t('自有队列','Custom cohort')}</span></div>
 ${stats([[t('来源人数','Subjects'),d.rawN],[t('纳入人数','Included'),d.n],[t('排除人数','Excluded'),d.excluded],[cover?t('可用测量','Measurements'):d.features?t('特征数','Features'):t('测量波次','Waves'),cover?d.records.length:d.times.length]])}
 <div class="lg-preview"><div>${manuscript([[panel]],t('数据完整性','Coverage'),false)}</div><div>${table([t('时间 / 特征','Wave or feature'),d.biv?'N (X)':'N',t('均值','Mean'),t('标准差','SD'),...(d.biv?['N (Y)',t('Y 均值','Y mean')]:[]),...(cover?[t('人数','People')]:[])],d.profile.map(p=>[p.label,p.nx,n(p.mx),n(p.sdx),...(d.biv?[p.ny,n(p.my)]:[]),...(cover?[p.people]:[])]))}</div></div>
 <div class="lx-info">${t('显式缺失','Missing values')} X = ${d.missingX}${d.biv?' · Y = '+d.missingY:''}　·　${t('内插','Interpolated')} ${d.imputed}　·　${t('字段包含缺失的个体','People with missing values')} ${d.partial}。
 ${cover?t('长表中未记录的访视不能据此区分未安排和失访。拟合使用实际测量时间。','Absent rows cannot distinguish unscheduled visits from dropout. Model times are actual observation times.'):t('各期人数按分析样本汇总。核对访视定义和失访机制。','Counts reflect the analysis sample. Review wave definitions and dropout.')}</div></section>`
}
function configure(key,d,o){
 const sel=(k,label,opts)=>opt(k,label,opts,o[k]),num=(k,label,min,max)=>field(k,label,o[k],`type="number" min="${min}" max="${max}" step="1"`)
 const ck=(k,label,disabled=false)=>flag(k,label,o[k],disabled)
 const choices=[],tips=[]
 if(key==='clpm'||key==='growth'){
   if(key==='clpm'){
     choices.push(sel('kind',t('结构设定','Structure'),[['compare',t('CLPM 与 RI-CLPM 对照','Compare CLPM and RI-CLPM')],['clpm','CLPM'],['ri','RI-CLPM']]))
     tips.push(t('RI-CLPM 将两个稳定随机截距与波次偏差分开。每个波次的均值、创新方差与同期协方差可自由估计。单指标模型不分离额外测量误差。','RI-CLPM separates two stable intercepts from wave deviations. Wave means, innovation variances and concurrent covariances are free. The single-indicator model does not separate additional measurement error.'))
   }else choices.push(sel('degree',t('增长形状','Growth form'),[[1,t('线性','Linear')],[2,t('二次','Quadratic')]]))
   choices.push(sel('semEstimator',t('估计方法','Estimator'),[['MLR',t('MLR · 稳健标准误','MLR · robust SE')],['ML',t('ML · 常规标准误','ML · conventional SE')]]),sel('semMissing',t('缺失处理','Missing data'),[['fiml',t('全信息极大似然','Full information ML')],['listwise',t('仅完整病例','Listwise deletion')]]))
   tips.push(t('使用连续变量。全信息极大似然依赖缺失随机等假设。样本设计、量表等值、重复测量信度和非随机失访需另行核对。','Use continuous measurements. FIML requires assumptions such as missing at random. Check measurement invariance, reliability and attrition separately.'))
 }else if(key==='trajectory'){
    choices.push(sel('kind',t('轨迹模型','Trajectory model'),[['mixed',t('潜类混合 · 随机截距','Latent classes · random intercept')],['gaussian',t('GBTM · 连续高斯','GBTM · Gaussian')],['logit',t('GBTM · 二分类','GBTM · binary logit')],['flex',t('R flexmix · 指定组数','R flexmix · fixed K')]]),
     sel('degree',t('时间多项式阶数','Time polynomial order'),[[1,t('线性','Linear')],[2,t('二次','Quadratic')],[3,t('三次','Cubic')]]),o.kind==='flex'?num('flexK',t('指定类别数','Fixed classes'),1,6):num('maxK',t('从 1 组比较到','Compare from K = 1 to'),1,6),
     num('starts',t('多初值次数','Random starts'),1,15),num('iter',t('最大迭代次数','Iteration limit'),40,1000),num('seed',t('随机种子','Seed'),1,2147400000))
    tips.push(o.kind==='mixed'?t('各类回归曲线不同，随机截距和测量误差方差在类别间共享。正态随机截距用解析积分，按个体计算联合似然与 BIC。','Class-specific curves share random-intercept and residual variances. Gaussian intercepts are integrated analytically. Likelihood and BIC use subject units.'):o.kind==='logit'?t('仅适用 0 / 1 结局，给定类别后假设各期独立。请检查稀有事件及完全分离。','Use 0/1 outcomes with conditional independence given class. Review rare events and separation.'):t('高斯多项式曲线，给定类别后残差独立。未拟合删失正态分布。对有上下限的评分需另作敏感性分析。','Gaussian polynomial curves with conditionally independent errors. Bounded scores require sensitivity analyses. Censored normal models are not fitted.'))
    if(o.kind!=='flex')tips.push(t('多项式在归一化至 0–1 的时间上拟合，图形保留原时间单位。不同初值的对数似然差小于 0.01 视为重复解。','Polynomials use time scaled to 0–1 and plots retain original units. Solutions within 0.01 log-likelihood units count as replicated.'))
 }else{
   choices.push(sel('scale',t('比较依据','Scaling'),[['raw',t('原值 · 水平与趋势','Raw levels and trends')],['wave',t('按列标准化','Standardize each column')],...(d.features?[]:[['shape',t('按人标准化 · 变化形状','Within-person z scores')],['base',t('相对基线变化','Change from baseline')]])]),num('maxK',t('候选 K 上限','Largest K'),2,10),num('starts',t('K-Means++ 初始化','K-means++ starts'),1,30),num('resamples',t('袋外稳定性重抽样','Bootstrap stability runs'),0,100),num('seed',t('随机种子','Seed'),1,2147400000))
   tips.push(t('按列标准化适合量纲不同的变量。比较变化形状会消去个体的绝对水平与幅度，恒定曲线无法按人标准化。每个 K 单独拟合并用完整输入空间计算距离。','Column scaling addresses incompatible units. Shape analysis discards levels and amplitudes. Constant trajectories cannot be standardized by subject. Each K uses full-space distances.'))
 }
 const compareEligible=d.timeline.every(v=>v.length===d.times.length)&&d.times.length<=160
 return `<section class="lx-panel"><div class="lx-between"><h2>${t('模型与敏感性设置','Models and sensitivity analysis')}</h2><small>${longMethods()[key][1]}</small></div>
 <div class="lx-grid lx-gap" style="--n:3">${choices.join('')}</div>
 ${key==='clpm'?ck('stationary',t('约束跨期自回归和交叉路径相等','Constrain autoregressive and cross-lagged paths across waves'),o.irregularOK||o.testInvariance)+ck('testInvariance',t('同时拟合等值与自由路径，检验同一模型内的跨期约束','Fit equal and free paths and test equality within each model family'),o.irregularOK):''}
 ${key==='growth'?ck('equalResidual',t('约束各期测量残差方差相等','Equal residual variances across waves'))+ck('growthCompare',t('同时比较线性与二次模型（至少 4 期）','Compare linear and quadratic growth (at least 4 waves)'),d.times.length<4):''}
 ${key==='trajectory'&&o.kind!=='flex'?ck('orders',t('从一次至所选阶数逐一比较','Compare every order up to the selected degree'))+(['mixed','gaussian'].includes(o.kind)?
 ck('compare',t('同样本对照普通高斯轨迹与随机截距混合模型','Compare Gaussian and random-intercept trajectories on this sample'))+
 ck('hetero',t('高斯 GBTM 允许各组残差方差不同','Allow group-specific variances in Gaussian GBTM'))+
 (compareEligible?ck('compareK',t('增加同一队列的 K-Means 对照（12 次重抽样）','Add K-means on this sample with 12 resamples')):note('观测时点不齐，不强行插值进行 K-Means 对照。','Irregular schedules preclude a common-grid K-means comparison.')):''):''}
 ${tips.map(x=>`<p class="lx-note">${x}</p>`).join('')}
 <details><summary>${t('记录研究设计与分析理由','Record the research design and rationale')}</summary>
 ${field('question',t('研究问题','Question'),o.question,'maxlength="360"')}${opt('purpose',t('分析性质','Purpose'),[['explore',t('探索性','Exploratory')],['pre',t('预设分析','Prespecified')]],o.purpose)}
 ${area('rationale',t('访视窗口、缺失假设、分析人群与敏感性计划','Windows, missingness, population and sensitivity plans'),o.rationale,2,'maxlength="900"')}</details></section>`
}
function preflight(d,o,key){
 if(key==='trajectory'){
   if(o.kind==='logit')check(d.records.every(x=>x[2]===0||x[2]===1),'二元轨迹需要 0 / 1 结局，模拟队列可选择 flag。','Binary GBTM needs a 0/1 measure. Try flag in the example.')
   if(!d.timeline.every(p=>p.length===d.times.length)||d.times.length>160)o.compareK=false
 }
 if(key==='growth'&&d.times.length<4)o.growthCompare=false
 if(o.purpose==='pre')check(o.rationale.trim()&&o.question.trim(),'预设分析请先记录问题和设计依据。','Record the question and rationale for a prespecified analysis.')
}
function figurePanel(key,d,r,o,v){
 const fig=longFigures(key,d,r,o,v)
 if(!fig)return ''
 const sem=!!r.sem,biv=d.biv,k=!sem&&r.sets[v.set].kind==='kmeans',disabled=sem?!r.sem[v.sem].fit.admissible:!isUsable(current(r,v))
 let controls=''
 const ck=(name,label)=>flag('view_'+name,label,v[name])
 if(biv)controls=opt('view_visit',t('显示区间','Interval'),d.times.slice(1).map((x,i)=>[i+1,d.times[i]+' → '+x]),v.visit)+ck('std',t('标准化路径图','Standardized diagram'))+ck('residual',t('显示残差矩阵','Show residuals'))
 if(biv&&fig.style)controls=(d.times.length>5?opt('view_visit',t('波次范围','Wave range'),d.times.slice(4).map((_,i)=>[i+1,'T'+(i+1)+' – T'+(i+5)]),v.visit):'')+ck('std',t('标准化路径图','Standardized paths'))+ck('residual',t('用相关残差矩阵替换均值图','Residuals instead of means'))
 if(!sem){
   if(k)controls=opt('view_kIndex',t('聚类指标','Cluster metric'),[['silhouette',t('轮廓系数','Silhouette')],['sse',t('肘部图 · SSE','Elbow · SSE')],['ch','Calinski–Harabasz'],['db','Davies–Bouldin']],v.kIndex)+(!d.features?ck('ribbons',t('显示四分位区间','Show IQR')):'')
   else if(r.sets[v.set].models.length>1)controls=opt('view_criterion',t('模型选择指标','Fit criterion'),['bic','aic','icl'].map(k=>[k,k.toUpperCase()]),v.criterion)
   if(!d.features)controls+=ck('raw',t('显示个体观测轨迹','Show individual curves'))
 }
 if(fig.style&&!sem){
    if(k){
       controls+=ck('ellipse',t('95% 数据椭圆','95% data ellipses'))
       if(!d.features)controls+=ck('table',t('分组稳定性表','Stability table'))
       if(d.features&&d.labels.length>18)controls+=opt('view_firstFeature',t('特征范围','Features'),Array.from({length:Math.ceil(d.labels.length/18)},(_,i)=>[i*18,(i*18+1)+'–'+Math.min(d.labels.length,(i+1)*18)]),v.firstFeature||0)
    }else controls+=ck('observed',t('观测均值及区间','Observed means and intervals'))+ck('counts',t('分时点人数表','Counts by time'))+ck('extrapolate',t('显示完整模型网格','Full prediction grid'))
 }
 const att=disabled?'disabled':''
 return `<section class="lx-panel" data-figure><div class="lx-between"><h2>${t('纵向研究图版','Longitudinal figure')}</h2><small>${chartMeta(fig)}</small></div>
 ${chartStyle(fig,v,controls)}
 ${disabled?`<div class="lx-warning">${t('当前解不适合推断，仅供诊断。请选择收敛且无异常的解再转组图。','Diagnostic preview only. Select an admissible, converged fit to send a figure.')}</div>`:''}
 ${chartView(fig,v,longitudinalReading(fig,d,r,v))}
 <div class="lx-controls">${b('svg','SVG ↓',true,att)}${b('png','PNG ↓',false,att)}${artExtras(fig,att)}${b('studio',t('编辑组图','Figure studio')+' →',false,att)}${b('poster',t('制作学术海报','Poster studio')+' →',false,att)}</div>
 ${!sem&&current(r,v)?.labels?subjectView(d,r,v):''}</section>`
}
function subjectView(d,r,v){
 const s=r.sets[v.set],m=current(r,v),km=s.kind==='kmeans'
 const start=v.page*12,stop=Math.min(start+12,d.n)
 return `<details ${v.page?'open':''} class="lg-person"><summary>${t('复核个体归类','Inspect individual assignments')} · ${d.n}</summary>
 ${note('预览仅用顺序编号，下载的分组表包含导入的个体编号。','Preview uses sequence numbers. The downloaded assignments table includes the supplied subject IDs.')}
 ${table([t('序号','Index'),t('组别','Group'),...(km?[t('到中心的距离','Distance'),t('次近距离差','Margin')]:Array.from({length:m.k},(_,i)=>'P(G'+(i+1)+')'))],d.ids.slice(start,stop).map((_,j)=>{const i=start+j;return [i+1,'G'+(m.labels[i]+1),...(km?[m.distance[i],m.margin[i]]:m.posterior[i]).map(x=>n(x))]}))}
 <div class="lx-between">${b('page','← '+t('上一页','Previous'),false,'data-i="-1" '+(start?'':'disabled'))}<small>${start+1}–${stop} / ${d.n}</small>${b('page',t('下一页','Next')+' →',false,'data-i="1" '+(stop<d.n?'':'disabled'))}</div></details>`
}
export async function longitudinal(main,ctx,key){
 styleSheet();styleSheet('causal');styleSheet('clinical-art')
 main.innerHTML='<div class="lx ce lg" translate="no"></div>'
 const root=main.firstChild,received=receive(key),$=s=>root.querySelector(s)
 let c,d,r,o,v,step=0,error='',snapshot=null,revision=0,pending=false
 const self=()=>({c,d,r,o,v,step,snapshot,revision,cohortRevision:c.revision,shared:activeCohort()===c})
 function reset(a){c=a;d=null;r=null;step=0;error='';o=initLong(key,c);v=initView(null);snapshot=null;revision=0}
 function invalidate(){
   if(r){revision++;r=null;v=initView(null);if(step===2)step=1}
   if(!step)d=null
 }
 const header=()=>{
  const [title,badge,sub]=longMethods()[key]
  return `<div class="ce-nav"><a href="#clinic">← ${t('临床研究','Clinical studies')}</a><div>${Object.entries(labelsLong()).map(([k,l])=>`<a href="#${k}" ${key===k?'aria-current="page"':''}>${l}</a>`).join('')}</div></div>
  <div class="lx-head"><div><div class="lx-kicker">${badge}</div><h1>${title}</h1><p>${sub}</p></div>
  <div class="lx-controls">${b('demo',t('运行五期示例','Run five-wave demo'))}${b('import',t('导入数据','Import data')+' ↑',true)}<input id="lg-in" hidden type="file" accept=".csv,.tsv,.txt,.xlsx"></div></div>
  <div class="lx-stepbar">${[t('数据与时间','Data and time'),t('质控与模型','Review and model'),t('结果与图版','Results and figures')].map((q,i)=>b('stage','<b>0'+(i+1)+'</b> '+q,false,`data-i="${i}" ${step===i?'aria-current="step"':''} ${i===2&&!r?'disabled':''}`)).join('')}</div>${error?`<div class="lx-warning">${h(error)}</div>`:''}`
 }
 function render(){
   if(!root.isConnected||!c)return
   let body=''
   if(!step)body=inputForm(key,c,o)
   else if(step===1)body=profile(d,o)+configure(key,d,o)+`<div class="ce-actions">${b('stage','← '+t('修改字段','Edit data'),false,'data-i="0"')}${b('run',t('拟合并比较','Fit and compare')+' →',true)}</div>`
   else body=`<div class="ce-trace"><b>${h(clinicalDemos()[c.source]?.label||c.name)}</b><span>${h(d.xLabel)} ${d.biv?' × '+h(d.yLabel):''}</span><span>N = ${d.n}　·　${snapshot.hash.slice(0,12)}</span><span>${o.purpose==='explore'||revision?t('探索性','Exploratory'):t('自报预设','Declared prespecified')}</span>${b('stage',t('调整设置','Review settings'),false,'data-i="1"')}</div>`+
     (r.sem?semResult(d,r,o,v):classResult(d,r,o,v))+figurePanel(key,d,r,o,v)+auditPanel(key,d,r,o,v)
   root.innerHTML=header()+body+notes(key,c)
   sessions.set(key,self())
 }
 function go(i){
    if(i===1)d=longitudinalDesign(key,c,o)
    if(i===2&&!r)return
    step=i;render();root.scrollIntoView?.({block:'start'})
 }
 async function run(){
   if(pending)return
   d=longitudinalDesign(key,c,o);preflight(d,o,key)
   if(r){step=2;return render()}
   pending=true
   try{
      const planned={key,cohort:c.hash,options:structuredClone(o),revision,created:new Date().toISOString()}
      planned.hash=await sha(JSON.stringify(planned))
      await ctx.work(t('正在拟合纵向模型并检查稳定性','Fitting longitudinal models and assessing stability'),async()=>{
        const res=await fitLong(key,d,o,ctx)
        if(!root.isConnected)return
        r=res;v=initView(r);snapshot=planned;globalThis.LabAudit?.record?.(key+'/fit',o,{rows:d.records?.length,n:d.n})
        go(2)
      })
   }finally{pending=false}
 }
 function selectSet(i){
   const s=r.sets[i]
   v.set=i;v.page=0;if(v.layout.startsWith('panel'))v.layout='journal';v.model=s.preferred||s.models.find(x=>x.prediction)?.key
   o.kReason='';render()
 }
 const summary=()=>summarize(key,c,d,r,o,v),chart=()=>longFigures(key,d,r,o,v),source=()=>clinicalDemos()[c.source]?.label||'ResearchLab'
 const outputName=()=>key+'-'+(r.sem?r.sem[v.sem].kind+'-'+v.sem:(r.sets[v.set].source||'kmeans')+'-'+v.model)
 useButtons(root,ctx,{
    import:()=>$('#lg-in').click(),stage:x=>go(+x.dataset.i),next:()=>go(1),run,
    async demo(){reset(await loadPanelExample('panel'));go(1);await run()},
    async example(x){reset(await loadPanelExample(x.dataset.k));render()},
    share(){setCohort(c);render()},useShared(){reset(activeCohort());render()},
    empty(x){o[x.dataset.k]=[];invalidate();render()},
    order(x){o[x.dataset.k].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));invalidate();render()},
    remove(x){o[x.dataset.k].splice(+x.dataset.i,1);invalidate();render()},
    move(x){const i=+x.dataset.i,a=o[x.dataset.k];if(i>0)[a[i-1],a[i]]=[a[i],a[i-1]];invalidate();render()},
    sem(x){v.sem=+x.dataset.i;render()},set:x=>selectSet(+x.dataset.i),model(x){const q=r.sets[v.set].models[+x.dataset.i];v.page=0;v.model=q.key;o.kReason='';render()},
    page(x){v.page+=+x.dataset.i;render();$('.lg-person')?.setAttribute('open','')},
    svg:()=>save(outputName()+'.svg',chart().svg,'image/svg+xml'),
    ...chartActions(ctx,chart,outputName),
    studio:()=>sendTo('figstudio',{title:chart().title,claim:summary(),figures:panelTransfers(chart(),f=>longitudinalReading(f,d,r,{...v,layout:'journal'}),source())}),
    poster:()=>sendTo('poster',{...packageFigure(chart().svg,chart().title,source(),'',summary(),snapshot(root.querySelector('.ca-canvas+.rl-read'))),project:{title:o.question||chart().title,question:o.question,methods:longMethods()[key][1]+' · '+o.rationale,results:summary(),takeaway:o.kReason||chart().title,limits:t('探索性分析，需独立验证。','Exploratory analysis requiring independent validation.'),sources:source()}}),
    assignments:()=>save(outputName()+'-assignments.csv',subjectCSV(d,r.sets[v.set],current(r,v)),'text/csv'),
    plan:()=>save(outputName()+'-settings.json',JSON.stringify({snapshot,view:v,reason:o.kReason},null,2),'application/json'),
    bundle:()=>ctx.work(t('正在整理复算材料','Preparing reproducibility bundle'),async()=>save(outputName()+'.zip',await longBundle(key,c,d,r,o,v,{...snapshot,selection:o.kReason}),'application/zip'))
 })
 root.onchange=async ev=>{
    const z=ev.target,k=z.name
    try{
       if(z.id==='lg-in'){
         if(!z.files[0])return
         reset(await readFile(z.files[0]));return render()
       }
       if(z.dataset.add){if(!z.value)return;o[z.dataset.add].push(z.value);invalidate();return render()}
       if(k.startsWith('view_')){
          const code=k.slice(5)
          v[code]=z.type==='checkbox'?z.checked:code==='visit'?+z.value:z.value
          if(code!=='include')keepArt(root,render)
          return
       }
       if(z.tagName!=='SELECT'&&z.type!=='checkbox')return
       if(k==='ack'){c.ack=z.checked;c.revision++}
       else if(Object.hasOwn(o,k)){
          o[k]=z.type==='checkbox'?z.checked:z.value
          if(k==='irregularOK'&&z.checked){o.stationary=false;o.testInvariance=false}
          if(k==='layout'&&o.layout==='features')o.scale='wave'
          if(k==='id'){for(const k2 of ['xs','ys','features'])o[k2]=o[k2].filter(x=>x!==o.id)}
          if(k==='kind'&&o.kind==='logit'&&c.source==='panel'&&o.x!=='flag')ctx.warn(t('二元示例请在数据步骤选择 flag。','Select flag in the data step for the binary example.'))
       }else return
       invalidate()
       if(step===1&&k==='semMissing')d=longitudinalDesign(key,c,o)
       render()
    }catch(ex){error=ex.message;step=0;render()}
 }
 root.oninput=ev=>{
   const z=ev.target,k=z.name
   if(z.type==='checkbox'||z.tagName==='SELECT'||!Object.hasOwn(o,k))return
   o[k]=z.value
   if(k==='kReason'){if($('[data-audit]'))$('[data-audit]').innerHTML=auditRows(key,d,r,o,v);return}
   invalidate();sessions.set(key,self())
 }
 const prev=sessions.get(key),shared=activeCohort()
 if(received?.file){
   try{reset(await readFile(received.file));o.question=received.question||''}
   catch(e){reset(await loadPanelExample('panel'));error=e.message+' '+t('当前为模拟示例。','Showing simulated data.')}
 }else if(received?.cohort&&shared===received.cohort&&prev?.c!==shared){
   reset(shared)
 }else if(prev&&prev.cohortRevision===prev.c.revision&&(!prev.shared||prev.c===shared)){
    ;({c,d,r,o,v,step,snapshot,revision}=prev)
 }else if(shared&&(roleKey(shared,'time')||key==='kmeans'||shared.source==='wide'))reset(shared)
 else{reset(await loadPanelExample('panel'));if(shared)error=t('当前演示五次随访。已共享队列未指定时间，可切换后选择宽表。','Showing a five-wave example. Switch to the shared cohort for wide-format analysis.')}
 render()
 listenWhileMounted(root,render);listenWhileMounted(root,render,'lab-palette')
}

