import {h,t,field,area,select,n,items} from './labkit.mjs?v=c77bdc12ec2592'
import {allKeys,roleKey,check,cohorts} from './clinical-core.mjs?v=c77bdc12ec2592'
import {targets} from './causal-figures.mjs?v=c77bdc12ec2592'
export const methodInfo=()=>({
 causal:[t('因果推断与平衡诊断','Causal inference and balance'),t('比较两组之前，先看哪些人真的可比。','Inspect covariate balance before comparing two strategies.'),'WeightIt · cobalt · MatchIt','nhefs'],
 causalml:[t('因果机器学习','Causal machine learning'),t('交叉拟合治疗与结局模型，估计平均效应或探索异质性。','Cross-fit nuisance models to estimate an average effect or explore heterogeneity.'),'DoubleML · scikit-learn','nhefs'],
 forest:[t('因果森林','Causal forest'),t('用独立留出数据核对条件平均效应与分组差异。','Check conditional average effects and heterogeneity in an independent holdout.'),'grf · scikit-learn','rct'],
 trial:[t('目标试验模拟','Target trial emulation'),t('并排写出理想试验与观察数据中的实现，检查每一次入组。','Map a protocol to observed data and audit every eligible trial start.'),'TrialEmulation · TARGET','follow']
})
export const methodTags=()=>({causal:t('加权与匹配','Weighting and matching'),causalml:t('因果机器学习','Causal ML'),forest:t('因果森林','Causal forest'),trial:t('目标试验模拟','Target trial')})
export const references=()=>[
 ['TRIPOD+AI','https://www.bmj.com/content/385/bmj-2023-078378'],['TARGET · JAMA','https://jamanetwork.com/journals/jama/fullarticle/2837724'],['TARGET · BMJ','https://www.bmj.com/content/390/bmj-2025-087179'],['Propensity weighting · BMJ','https://www.bmj.com/content/367/bmj.l5657'],['Causal ML · Nature Medicine','https://www.nature.com/articles/s41591-024-02902-1'],['ICML · HTE','https://proceedings.mlr.press/v80/alaa18a.html'],['NeurIPS · HTE','https://papers.nips.cc/paper/2022/file/4fd7b4ed13f78b9ba7afcd9d01615896-Paper-Datasets_and_Benchmarks.pdf'],['WeightIt','https://ngreifer.github.io/WeightIt/'],['cobalt','https://ngreifer.github.io/cobalt/'],['MatchIt','https://kosukeimai.github.io/MatchIt/'],['DoubleML','https://docs.doubleml.org/'],['grf','https://grf-labs.github.io/grf/reference/causal_forest.html'],['TrialEmulation','https://cran.r-project.org/researchlab/web/packages/TrialEmulation/vignettes/new-interface.html']]
const hints=()=>({
 nhefs:[
 t('戒烟者与未戒烟者的体重变化相差多少？','How does weight change differ by cessation status?'),
 t('NHEFS 基线吸烟者，完整病例','NHEFS baseline smokers with complete records'),
 t('1971–1975 年基线体检，戒烟在后续访谈回顾确认','Baseline exam in 1971–1975. Cessation recorded retrospectively.'),
 t('自报戒烟','Reported cessation'),t('持续吸烟','Continued smoking'),
 t('截至 1982 年的体重变化，单位 kg','Weight change to 1982 in kg'),
 t('基线体重、吸烟史及社会人口学特征可能同时影响戒烟和体重变化。','Baseline weight, smoking history and demographic factors may jointly influence cessation and weight.'),
 t('自报暴露、失访及剩余混杂限制解释。另比较重叠人群。','Exposure recall, loss to follow-up and residual confounding limit interpretation. Compare the overlap population.')],
 peri:[t('围术期低血压与术后 AKI 的风险差','Risk difference in postoperative AKI by hypotension'),t('模拟围术期队列','Simulated surgical patients'),t('术前完成基线测量，术中记录暴露','Baseline before surgery, exposure recorded during surgery'),t('术中低血压','Intraoperative hypotension'),t('无术中低血压','No hypotension'),t('术后肾损伤指示','Postoperative kidney injury'),t('仅选术前已知因素，排除乳酸、ICU 入组等后续信息。','Use presurgical factors only. Exclude lactate and ICU selection.'),t('围术期状态非随机干预，时间变化混杂可能影响比较。','Nonrandom exposure and time-varying confounding may affect this comparison.')],
 rct:[t('模拟干预对连续评分的效应是否随基线状态而变？','Does the simulated effect vary with baseline status?'),t('所有模拟随机分组参与者','All simulated randomized participants'),t('基线测量完成后随机分组','Randomization after baseline measurement'),t('策略 1','Strategy 1'),t('策略 0','Strategy 0'),t('期末连续评分','Continuous end-of-study score'),t('随机分配概率为 0.5，基线指标用于精度与异质性探索。','Assignment probability 0.5. Baseline features support precision and heterogeneity analyses.'),t('模拟真值仅在留出验证时使用，不参与训练。','Ground truth is used only for evaluation, never as a predictor.')],
 follow:[t('符合入组条件时启动干预与暂不启动，累积风险相差多少？','What is the cumulative risk difference between initiating and not initiating at eligibility?'),t('未用过干预，在前 4 期符合入组条件的模拟人群','Simulated new users eligible at one of the first four visits'),t('每次 eligible = 1 的期初，同时确认策略与开始随访','Every eligible period begins with assignment and start of follow-up'),t('期初启动干预','Initiate treatment'),t('期初暂不启动','Do not initiate'),t('首次事件，按离散期次观察','First event in discrete follow-up periods'),t('年龄、病史和每期开始的严重度用于混杂与删失模型。','Age, history and severity at the beginning of a visit inform adjustment and censoring.'),t('比较起始策略与持续策略，报告删失与截尾的影响。','Contrast initiation with sustained strategies and assess censoring and truncation.')],
 seq:[t('演示序贯试验与风险集构建','Demonstrate sequential emulation and risk sets'),t('软件包模拟人群，每次满足条件均可入组','Simulated package cohort with repeated eligible starts'),t('每次符合条件的期初','Each eligible period start'),t('策略 1','Strategy 1'),t('策略 0','Strategy 0'),t('本期首次事件','First event during follow-up'),t('年龄与 x2 进入结局模型，当前 x1 补充权重模型。','Age and x2 adjust the outcome. Current x1 also informs weights.'),t('事件稀少且有同时删失，仅演示。比较两种事件顺序。','Sparse, including concurrent censoring. Compare two ordering rules. Demonstration only.')]
})
export function initial(key,c){
 const ex=hints()[c.source]||Array(8).fill(''),rct=c.source==='rct'
 return {question:c.question||ex[0],population:ex[1],timeZero:c.timeZero||ex[2],active:ex[3],control:ex[4],endpoint:ex[5],why:ex[6],sensitivity:ex[7],
    design:'weight',target:'ATE',caliper:.2,seed:1729,folds:3,repeats:2,clip:.02,dmlTarget:'ATE',learner:rct?'dr':'irm',nuisance:'linear',randomized:rct,prob:.5,
    groups:4,trees:600,mtry:Math.max(1,Math.min(6,allKeys(c,'x').length)),leaf:5,hold:.30,honesty:.5,fraction:.5,
    perProtocol:'ITT',tieRule:c.source==='seq'?'event':'stop',horizon:5,cap:.99,timeForm:'linear',simulations:400,
    repeat:t('每次符合条件均可重新入组，按个体聚类。','Use all eligible starts. Cluster by subject.'),
    censorPlan:c.source==='file'?'':t('首次事件终止随访，记录失访，末期行政删失。','Stop at first event, record dropout and end administratively.'),
    positivity:c.source!=='file',consistency:c.source!=='file',pre:c.source!=='file',aligned:c.source!=='file'}
}
export function targetName(key,o){
 return key==='causal'?(o.design==='match'?'ATT':o.target):key==='trial'?o.perProtocol:key==='causalml'&&o.learner==='irm'?o.dmlTarget:key==='causalml'&&o.learner==='plr'?'PLR':'ATE'
}
export const protocolRows=(key,c,o)=>{
 const trial=key==='trial',by=r=>roleKey(c,r)||'—'
 return [
 [t('目标人群','Population'),'population',trial?by('eligible')+' = 1':c.rows.length+' '+t('条来源记录','source records')],
 [t('时间零点','Time zero'),'timeZero',trial?by('id')+' × '+by('time'):t('每人一行，需人工核对采集时间','One row per subject. Verify baseline times.')],
 [t('干预策略','Intervention'),'active',by('w')+' = 1'],
 [t('对照策略','Comparator'),'control',by('w')+' = 0'],
 [t('结局与时限','Outcome and timing'),'endpoint',by('y')+(trial?' · '+o.horizon+' '+t('期','periods'):'')],
 ...(trial?[[t('重复入组','Repeat eligibility'),'repeat',by('id')+' · '+t('符合条件的起始时点','eligible starts')],[t('删失与随访结束','Censoring and end'),'censorPlan',by('censor')+' · '+o.perProtocol]]:[]),
 [t('调整依据','Adjustment rationale'),'why',allKeys(c,'x').join(' · ')||'—'],
 [t('偏倚及敏感性','Bias and sensitivity'),'sensitivity',t('预设后保留方案版本','Preserve the prespecified version')]
 ]
}
export const toggles=(key)=>[
 ['pre',t('已按时间核对基线协变量，未将中介、碰撞或结局后的信息直接纳入调整。','Baseline variables precede exposure. Mediators, colliders and post-outcome features are excluded.')],
 ['consistency',t('已明确两种策略、适用人群、一致性和可交换性假设，以及可能遗漏的混杂。','Both strategies, target population, consistency, exchangeability and potential confounding are documented.')],
 ['positivity',t('会检查共同支持与极端权重，不以预测精度或显著性判断因果关系。','I will review overlap and extreme weights. Prediction and statistical significance alone do not establish causality.')],
 ...(key==='trial'?[['aligned',t('已对齐入组资格、分组、随访起点和期内事件顺序。无宽限期及未建模的竞争事件。','Eligibility, assignment, follow-up and within-period ordering are aligned. No grace period or unmodelled competing event.')]]:[])]
export function protocolPanel(key,c,o){
 const name=targetName(key,o)
 return `<section class="lx-panel"><div class="lx-between"><h2>${t('研究方案','Study protocol')}</h2><span class="lx-chip">${name} · ${targets()[name]}</span></div>${field('question',t('主要研究问题','Primary question'),o.question,'maxlength="480"')}
 <div class="lx-scroll ce-protocol"><table><thead><tr><th>${t('要素','Component')}</th><th>${key==='trial'?t('理想目标试验','Target protocol'):t('预设方案','Planned analysis')}</th><th>${t('数据中的实现','Implementation in data')}</th></tr></thead><tbody>
 ${protocolRows(key,c,o).map(([title,k,v])=>`<tr><td>${title}</td><td><textarea rows="2" aria-label="${title}" maxlength="600" name="${k}">${h(o[k])}</textarea></td><td>${h(v)}</td></tr>`).join('')}</tbody></table></div>
 <div class="lx-gap">${toggles(key).map(([k,v])=>`<label class="lx-check"><input name="${k}" type="checkbox" ${o[k]?'checked':''}>${v}</label>`).join('')}</div></section>`
}
export function validateProtocol(key,c,o){
 check(['question',...protocolRows(key,c,o).map(x=>x[1])].every(k=>String(o[k]||'').trim()),'请补全研究方案，尤其是时间零点、策略、结局和调整依据。','Complete the study protocol, including time zero, strategies, outcome and adjustment rationale.')
 check(toggles(key).every(([k])=>o[k]),'请在研究方案中核对识别假设与采集时点。','Confirm assumptions and timing in the protocol.')
}
export function parameters(key,c,o,d){
 const sel=(k,label,opts)=>select(k,label,opts,o[k]),num=(k,label,min,max,step=1)=>field(k,label,o[k],`type="number" min="${min}" max="${max}" step="${step}"`)
 const forest=key==='forest',ml=key==='causalml',trial=key==='trial',double=ml&&['irm','plr'].includes(o.learner)
 const opts=[],notes=[]
 if(key==='causal'){
   opts.push(sel('design',t('设计方法','Design'),[['weight',t('倾向评分加权','Propensity weighting')],['match',t('1∶1 最近邻匹配','1:1 nearest matching')]]))
   if(o.design==='weight'){
      opts.push(sel('target',t('目标人群','Estimand'),['ATE','ATT','ATO'].map(k=>[k,k+' · '+targets()[k]])))
      notes.push(t('Logistic 倾向评分。WeightIt 加权后用 M 估计方程计算标准误，cobalt 复核平衡。所有权重均保留。','Logistic propensity scores. WeightIt estimates standard errors via estimating equations. cobalt checks balance. No trimming.'))
   }else{
      opts.push(num('caliper',t('卡钳宽度（logit 标准差）','Caliper in logit SDs'),.01,2,.01))
      notes.push(t('MatchIt 按 logit 倾向评分从高到低、无放回匹配。报告已匹配干预者的效应和配对 t 区间，不含匹配选择不确定性。','MatchIt uses descending logit scores without replacement. Paired t intervals are conditional on the matched treated set.'))
   }
 }else if(trial){
   opts.push(sel('perProtocol',t('因果对比','Causal contrast'),[['ITT',t('ITT 类比 · 起始策略','ITT analogue · initiation')],['PP',t('PP · 持续策略','PP · sustained strategy')]]),num('horizon',t('报告至第几期','Reporting horizon'),2,Math.min(50,d?.long?.maxVisit||50)),sel('timeForm',t('随访与入组时间项','Time terms'),[['linear',t('线性','Linear')],['quadratic',t('含二次项','Quadratic')]]),
   sel('cap',t('累计权重上侧截尾','Upper weight cap'),[[1,t('不截尾','Uncapped')],[.995,'P99.5'],[.99,'P99'],[.975,'P97.5'],[.95,'P95']]),num('simulations',t('区间模拟次数','Interval draws'),100,1500,50),sel('tieRule',t('同一期事件与删失','Event and censor tie'),[['stop',t('遇到冲突即停止','Stop for review')],['event',t('先事件','Event first')],['censor',t('先删失','Censoring first')]]))
   notes.push(t('序贯试验按符合条件的起始时点标准化。各期当前 X 和时变协变量进入权重分母，分子仅截距。以起始 X 调整 pooled Logistic 回归，按个体聚类计算区间。','Average over eligible trial starts. Current X and time-varying covariates inform weight denominators with intercept-only numerators. Pooled logistic regression adjusts for X at entry with person-clustered intervals.'))
   notes.push(t('ITT 类比按起始策略分组，PP 在偏离策略时人工删失并估计切换权重。实际执行为二元、无宽限期、首次事件设计。时限只限制报告期数，模型利用全部随访。','Initiation contrasts retain switchers. PP censors deviations and estimates switching weights. Binary strategies, no grace period and first event only. The horizon limits reporting. Models use all follow-up.'))
 }else{
  if(ml)opts.push(sel('learner',t('估计方法','Estimator'),[['irm','DoubleML · IRM'],['plr','DoubleML · PLR'],['aipw',t('交叉拟合 AIPW','Cross-fitted AIPW')],['dr','DR-Learner'],['rlearner','R-Learner']]))
  opts.push(num('folds',t('交叉拟合折数','Cross-fitting folds'),2,8))
  if(!(ml&&o.learner==='plr'))opts.push(num('clip',t('倾向评分下界 ε','Propensity bound ε'),.001,.2,.001))
  if(double){
     if(o.learner==='irm')opts.push(sel('dmlTarget',t('目标人群','Population'),[['ATE','ATE'],['ATTE','ATTE']]))
     opts.push(num('repeats',t('重复交叉拟合','Repeated splits'),1,8))
     notes.push(t('DoubleML 使用 mlr3 的 Logistic 治疗模型与线性结局模型。二元 IRM 采用 Logistic 结局模型。PLR 报告部分线性系数，异质效应下不直接标成 ATE。','DoubleML uses mlr3 logistic treatment and linear outcome learners. Binary IRM uses logistic outcomes. PLR estimates a partially linear coefficient, not necessarily the ATE under heterogeneity.'))
  }else{
     opts.push(sel('nuisance',t('治疗与结局学习器','Nuisance learners'),[['linear',t('岭回归与 Logistic','Ridge and logistic')],['rf','Random forest'],['extra','Extra Trees'],['boost','Gradient boosting']]))
     if(c.source==='rct'||c.source==='file'){
        opts.push(sel('assignment',t('治疗分配机制','Assignment'),[['observed',t('估计倾向评分','Estimate propensity')],['known',t('已知随机概率','Known allocation')]].map(([k,v])=>[k,v])).replace('value="'+(o.randomized?'known':'observed')+'"','value="'+(o.randomized?'known':'observed')+'" selected'))
        if(o.randomized)opts.push(num('prob',t('已知分配概率','Assignment probability'),.01,.99,.01))
     }
     if(forest||['dr','rlearner'].includes(o.learner))opts.push(num('hold',t('独立留出比例','Holdout fraction'),.2,.5,.05),num('groups',t('验证分组数','Validation strata'),2,6))
     notes.push(t('在每个训练折内拟合两个结局模型。留出结局不参与学习。AIPW 以折外得分估计效应，倾向评分截断至 [ε, 1−ε]。','Use treatment-specific outcome learners within training folds. Held-out outcomes never enter training. AIPW uses out-of-fold scores and propensities truncated to [ε, 1−ε].'))
  }
  if(forest){
     opts.push(num('trees',t('树数（偶数）','Trees (even)'),100,6000,2),num('mtry',t('每次分裂候选数','Features per split'),1,d?.fields?.length||80),num('leaf',t('最小叶节点目标','Target leaf size'),2,80),num('honesty',t('诚实分样比例','Honesty fraction'),.2,.8,.05),num('fraction',t('每棵树抽样比例','Sample fraction'),.25,.50,.05))
     notes.push(t('grf 2.6.1 的单线程 C++ 内核使用训练折外残差。按独立留出预测分层，用 AIPW 得分校验。树数 × 最大分区人数不超过 830 万。','Serial grf 2.6.1 C++ core with training-fold residuals. Evaluate AIPW scores by held-out predicted stratum. Trees × largest split size ≤ 8.3 million.'))
  }
 }
 opts.push(num('seed',t('随机种子','Seed'),1,2147483600))
 return `<section class="lx-panel"><div class="lx-between"><h2>${t('估计与验证设置','Estimation and validation')}</h2><span class="lx-chip">${methodInfo()[key][2]}</span></div>
 <div class="lx-grid lx-gap" style="--n:3">${opts.join('')}</div>${notes.map(x=>`<p class="lx-note">${x}</p>`).join('')}</section>`
}
