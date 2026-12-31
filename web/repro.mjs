import {t,h,save,styleSheet,listenWhileMounted} from './labkit.mjs?v=fcb0b43d787f82'
const names=()=>({
 cleveland:'Cleveland',hungarian:'Budapest',va:'Long Beach VA',switzerland:'Switzerland',
 total:t('四中心合计','All four sites'),age_mean:t('年龄均值（岁）','Mean age (y)'),age_sd:t('年龄标准差（岁）','Age SD (y)'),
 welch:t('年龄组间比较 · Welch P','Age by group · Welch P'),
 n:t('模拟队列人数','Simulated participants'),estimate:t('组别回归系数','Group coefficient'),se:t('合并标准误','Pooled SE'),df:t('合并自由度','Pooled df'),lo:t('95% 区间下限','Lower 95% limit'),hi:t('95% 区间上限','Upper 95% limit'),
 preserve:t('原有观测值全部保留','Observed values unchanged'),protected:t('未测指标保持为空（人数）','Uncollected field left blank (n)'),mask:t('禁止合并遮蔽试验结果','Masked runs excluded from pooling'),drift:t('留出扰动后改变的训练值','Training values affected by held-out changes'),pairs:t('比较的训练集插补值','Training imputations compared')
})
const fmt=(key,x)=>x==null?'—':['preserve','mask'].includes(key)?x?t('是','Yes'):t('否','No'):key==='welch'?Number(x).toPrecision(7):Number.isInteger(x)?String(x):Number(x).toFixed(key.startsWith('age_')?1:7)
const steps=()=>({fetch:t('读取固定示例','Loading fixtures'),uci:t('复核四中心人数与年龄','Checking four sites'),sim:t('生成五份插补数据','Creating five completed datasets'),holdout:t('扰动留出中心，检查数据泄漏','Perturbing the held-out site'),compare:t('对照独立复算值','Comparing reference values')})
function results(r){
 const pass=r.audit.filter(q=>q.ok).length,all=pass===r.audit.length,N=names()
 const group=i=>i===0?t('公开数据 · UCI 心脏病','Public data · UCI Heart Disease'):i===7?t('模拟队列 · 独立统计复算','Simulation · independent estimates'):i===14?t('程序行为 · 边界与隔离','Program behaviour · safeguards'):''
 const label=t('本次核验','This run')
 const detail=r.audit.map(({key,value,reference,tol,ok},i)=>(group(i)?`<tr class="rv-group"><th colspan="5">${group(i)}</th></tr>`:'')+`<tr><th scope="row">${h(N[key]||key)}</th><td>${h(fmt(key,value))}</td><td>${h(fmt(key,reference))}</td><td>${tol?tol.toExponential(0):t('相等','Exact')}</td><td>${ok?t('通过','Pass'):t('复核','Review')}</td></tr>`).join('')
 return `<div class="rv-result ${all?'':'rv-alert'}" role="status"><b>${label}　${pass} / ${r.audit.length}</b><span>${all?t('本次结果与预设检查相符','All specified checks passed'):t('有差异，详见下表','Discrepancies found below')}</span></div>
 <div class="rv-table" tabindex="0"><table><thead><tr><th>${t('检查项','Check')}</th><th>${t('本次','Observed')}</th><th>${t('参考','Expected')}</th><th>${t('绝对容差','Tolerance')}</th><th>${t('状态','Status')}</th></tr></thead><tbody>${detail}</tbody></table></div>
 <p>${t('年龄统计按导出表的一位小数核对。回归以收缩压为结局，组别为暴露，调整年龄、体重。每份表单独拟合，再按 Rubin 规则合并。留出试验更改了 Lyon 的年龄与血压，并翻转所有结局，比较其余中心的插补值。','Age is checked at the precision of the exported table. Each linear model regresses systolic pressure on group, age and weight, then estimates are pooled using Rubin’s rules. The isolation check changes age and blood pressure in Lyon and flips outcomes across all sites before comparing the remaining sites.')}</p>
 <h3>${t('遮蔽试验 · 单独解读','Masking diagnostic · interpret separately')}</h3>
 <p>${t('对四个目标字段分别遮蔽约 10% 的已知值。连续变量报告平均绝对误差，分类变量报告准确率。结果不计作通过标准，不能代表真实缺失机制下的误差。','About 10% of eligible observations per target were hidden. Continuous variables use mean absolute error, categorical variables use accuracy. These diagnostics do not have a pass threshold or establish performance for real missingness.')}</p>
 <div class="rv-metrics">${r.masked.map(q=>`<div><span>${h(({sex:t('性别','Sex'),sbp:t('收缩压','SBP'),marker:t('模拟指标','Marker'),weight:t('体重','Weight')})[q.key])} · n = ${q.masked}</span><b>${q.metric==='accuracy'?t('准确率 ','Accuracy ')+(q.score*100).toFixed(1)+'%':'MAE '+q.score.toFixed(2)+({sbp:' mmHg',weight:' kg'}[q.key]||'')}</b></div>`).join('')}</div>
 <details><summary>${t('可重复性与复算方法','Reproducibility and independent verification')}</summary><p>${t('多重插补使用随机森林、5 条链、5 轮迭代、每个条件模型 12 棵树，固定种子 202612。独立脚本从原始文件复查人数，从相同的五份已插补数据复算回归、标准误、自由度和区间。脚本未独立实现插补算法。','Forest imputation uses five chains, five iterations and 12 trees per model with seed 202612. The independent script checks counts against raw data and recalculates the regression, SE, df and interval from the same five completed datasets. It does not reconstruct the imputation algorithm.')}</p>
 <p>${t('解压核验包，在安装了依赖的独立 Python 环境中运行','Extract the pack. In a Python environment with the listed dependencies, run')} <code>python recompute.py</code>${t('。','. ')}${t('脚本同时逐格检查导出的 Word、Excel 与底表是否一致。','It also compares Word and Excel against the source tables cell by cell.')}</p>
 <p>${h(r.version)} · ${h(r.created)}<br>UCI SHA-256　<code>${h(r.source)}</code></p></details>`
}
export function mountVerification(el){
 if(!el?.isConnected)return
 styleSheet('repro')
 let outcome=null,stage='',message='',handle=null
 const render=()=>{
 const ready=outcome?.receipt
 el.innerHTML=`<div class="rv-head"><div><h2>${t('平台如何计算和测试','How ResearchLab runs and tests analyses')}</h2><p>${t('用公开数据和模拟队列在本页重跑。不会读取你的上传文件，也不会覆盖现有分析。','Run a public dataset and a simulation in this tab. Your files and current analyses are left untouched.')}</p></div><a href="#harmonize">${t('打开数据预处理','Preprocessing')} ↗</a></div>
 <div class="rv-plan">
 <div><b>${t('四中心队列','Four-site cohort')}</b><p>${t('从原始表到基线表，核对 920 条记录、分中心人数与年龄。','Verify 920 records, site counts and age from the input to Table 1.')}</p><a href="https://doi.org/10.24432/C52P4X" target="_blank" rel="noopener noreferrer">UCI Heart Disease ↗</a></div>
 <div><b>${t('模拟随访数据','Simulated follow-up')}</b><p>${t('重跑时间窗筛选、缺失值处理和回归，检查留出中心是否影响训练数据。','Repeat time-window selection, missing-data handling and regression. Test training-set isolation.')}</p><a href="#baseline">${t('基线表','Table 1')} ↗</a></div>
 <div><b>${t('独立复算','Independent recomputation')}</b><p>${t('对照 NumPy 与 SciPy 的参考值。核验包附原始示例、五份插补数据、报告和复算脚本。','Compare with NumPy and SciPy. Download the fixtures, five completed tables, exports and verification scripts.')}</p></div>
 </div>
 <div class="rv-action"><button type="button" data-act="verifyNow" class="rv-go" ${stage?'disabled':''}>${stage?t('正在核验','Running'):ready?t('重新核验','Run again'):t('一键核验示例','Verify examples')}</button>
 ${stage?`<button data-act="verifyCancel">${t('取消','Cancel')}</button><span role="status">${h(steps()[stage])}</span>`:''}
 ${ready?`<button data-act="verifyZip">${t('下载核验包','Download verification ZIP')}</button><button data-act="verifyJson">${t('核验记录','Results JSON')}</button>`:''}
 ${message?`<span class="rv-alert" role="alert">${h(message)}</span>`:''}</div>
 ${ready?results(ready):''}
 <details><summary>${t('实现方式、其他测试与适用范围','Implementation, other tests and limits')}</summary>
 <p>${t('工作台根据研究问题匹配分析工具。浏览器版用 JavaScript 处理交互与部分计算，部分 Python 分析通过 Pyodide 在后台线程运行。结果由算法计算。需要本地授权或额外算力的工具仍需外部环境。','Task rules match questions to tools. JavaScript handles the interface and some analyses. Pyodide runs selected Python packages in a browser worker. Some licensed or compute-intensive workflows still require external software.')}</p>
 <p>${t('另行测试过临床网页计算器、图表和导出文件。留出集上的 54 个模型重算了 AUROC 和 Brier 分数，8 种独立网页计算器重新打开核对。分割示例核对像素计数与 Dice。上述检查不随本页运行。','Separate release tests recomputed AUROC and Brier scores for 54 fitted models on hold-out data, reopened eight standalone calculators and checked pixel counts and Dice in a segmentation example. Those tests do not run here.')}</p>
 <p><a href="#calculators">${t('临床计算器','Clinical calculators')}</a>　<a href="#segscale">${t('分割评估','Segmentation')}</a>　<a href="https://github.com/XueLiu0418/researchlab" target="_blank" rel="noreferrer">GitHub ↗</a></p></details>
 <small>${t('仅验证页面列明的示例与程序行为。真实研究仍需复核数据定义与假设，临床模型另需外部验证。','These checks cover the listed software behaviours and fixtures only. Real studies require definition and assumption checks. Clinical models require separate external validation.')}</small>`
 }
 const stop=()=>{if(handle){handle.worker?.terminate();handle.controller.abort();handle=null}stage=''}
 const fail=(run,e)=>{if(run!==handle)return;stop();message=e?.message||t('请刷新后重试','Reload and retry');render()}
 const begin=async()=>{
  if(stage)return
  const run=handle={controller:new AbortController()}
  stage='fetch';outcome=null;message='';render()
  try{
   const read=async path=>{const q=await fetch(new URL(path,import.meta.url),{signal:run.controller.signal});if(!q.ok)throw Error('HTTP '+q.status);return q}
   const [ref,bytes]=await Promise.all([read('./repro-spec.json').then(r=>r.json()),read('./samples/fabric/heart4.zip').then(r=>r.arrayBuffer())])
   if(handle!==run||!el.isConnected)return
   const worker=run.worker=new Worker(new URL('./repro-worker.mjs?v=fcb0b43d787f82',import.meta.url),{type:'module'})
   worker.onerror=e=>fail(run,e)
   worker.onmessage=({data})=>{if(handle!==run)return
     if(data.message)return fail(run,Error(data.message))
     if(data.stage)stage=data.stage
     else{outcome=data;stop()}
     render()
   }
   worker.postMessage({ref,heart:new Uint8Array(bytes)},[bytes])
  }catch(e){fail(run,e)}
 }
 el.onclick=e=>{
  const k=e.target.closest('[data-act]')?.dataset.act
  if(k==='verifyNow')begin()
  else if(k==='verifyCancel'){stop();render()}
  else if(k==='verifyZip'&&outcome)save('ResearchLab-Verification.zip',outcome.pack,'application/zip')
  else if(k==='verifyJson'&&outcome)save('ResearchLab-Checks.json',JSON.stringify(outcome.receipt,null,2),'application/json')
 }
 const cleanup=()=>{if(!el.isConnected||location.hash!=='#help/checks'&&location.hash!=='#help'){stop();window.removeEventListener('hashchange',cleanup)}}
 window.addEventListener('hashchange',cleanup)
 el.setAttribute('translate','no')
 listenWhileMounted(el,render)
 render()
}
