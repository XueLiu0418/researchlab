import {t,h,n,field,select,area,table,save,csv} from './labkit.mjs?v=e0e05098b7eaa4'
const addr='https://www-users.york.ac.uk/~mb55/meas/ba.htm'
const doc='https://search.r-project.org/CRAN/refmans/blandr/html/bland.altman.PEFR.1986.html'
export const pefrDigest='4f2e11a45c22701c7368a3099287735eec1562ad1c4e51d247fefef2729c43db'
export const agreementDemo=()=>[
 t('两种峰流量计的一致性复算','Agreement of two peak flow meters'),
 'Bland JM, Altman DG. Lancet 1986. DOI 10.1016/S0140-6736(86)90837-8',
 t('目的：复核两台仪器第一次读数之间的差异。','Objective: quantify differences between the first readings from two devices.'),
 t('方法：Bland–Altman 一致性界限以差值均数加减两倍样本标准差计算。Wright 减 Mini Wright。','Methods: Bland–Altman limits of agreement use mean difference ± 2 sample SD. Wright minus Mini Wright.'),
 t('结果：17 对测量，平均差 −2.1 L/min，差值标准差 38.8 L/min，下限 −79.7 L/min，上限 75.5 L/min，相关系数 0.94。','Results: n = 17 pairs, mean bias −2.1 L/min, SD 38.8 L/min, limits −79.7 and 75.5 L/min, correlation 0.94.'),
 t('为查验指定数值整理的结构化笔记。请对照作者版表 1 与一致性分析段。','Structured notes for checking selected results against Table 1 and the agreement section of the authors’ copy.')
].join('\n')
export const baMeta=()=>({config:{multiplier:2,show_pefr:true},method:'agreement',doi:'10.1016/S0140-6736(86)90837-8',
 dataSource:'blandr 0.6.0 · PEFR 1986 / Table 1 · WrightFirst − MiniWrightFirst · 17 pairs',units:'L/min',
 disclosure:t('按作者版表 1 的每人首对读数复算。数值只用于方法演示，不能据此判断两种仪器可以互换。','Uses only the first pair per person in Table 1 for methods teaching. No inference about device interchangeability.'),
 reference:{basis:'article',anchor:'Table 1 · Measuring agreement · '+addr,scale:'identity',values:{N:'17',estimate:'-2.1','SD (A − B)':'38.8','Lower LoA':'-79.7','Upper LoA':'75.5','Pearson r':'0.94'},abs:'',explanation:'',reviewed:false}})
export const rawN=r=>r.method==='adjust'?r.metrics['Primary N']:['accuracy','risk'].includes(r.method)?r.metrics.N:r.n
const fixed=['N','estimate','lower','upper']
const label=(r,k)=>({N:r.method==='meta'?t('研究数','Studies'):r.method==='agreement'?t('独立配对数','Independent pairs'):r.method==='adjust'?t('主模型 N','Primary N'):t('有效样本 N','Analysed N'),estimate:r.measure,lower:'95% CI · '+t('下限','Lower'),upper:'95% CI · '+t('上限','Upper')})[k]||k
const metrics=r=>({N:rawN(r),estimate:r.estimate,lower:r.lower,upper:r.upper,...Object.fromEntries(Object.entries(r.metrics||{}).filter(([k,v])=>!fixed.includes(k)&&Number.isFinite(v)))})
export const initRef=()=>({basis:'article',anchor:'',scale:'identity',values:{},abs:'',explanation:'',reviewed:false})
const clean=x=>String(x??'').trim().replace(/[−﹣－]/g,'-').replace(/·/g,'.').replace(/[％%]\s*$/,'')
const number=x=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d{1,3})?$/i.test(clean(x))&&Number.isFinite(Number(clean(x)))?Number(clean(x)):null
const precision=x=>{const [mantissa,power]=clean(x).toLowerCase().split('e');return .5*10**((+power||0)-(mantissa.split('.')[1]?.length||0))}
const formatted=x=>Number.isFinite(x)?Math.abs(x)>0&&Math.abs(x)<.00001?x.toExponential(4):String(+x.toFixed(7)):'—'
const compare=(x,y,d)=>Math.abs(x-y)<=d+8*Number.EPSILON*Math.max(1,Math.abs(x),Math.abs(y))
const transform=(v,k,scale)=>!['estimate','lower','upper'].includes(k)?v:scale==='exp'?Math.exp(v):scale==='log'?Math.log(v):scale==='percent'?v*100:scale==='fraction'?v/100:v
const listKeys=['estimate','N','lower','upper']
export function reconciliation(s,ref=s.reference){
 const r=s.run
 if(!r||!ref)return null
 const actual=metrics(r),items=[]
 const custom=ref.abs?.trim()?number(ref.abs):null
 const customError=ref.abs?.trim()&&(custom==null||custom<0||custom>1e12)
 const keys=Object.keys(actual).filter(k=>ref.values[k]?.trim())
 for(const k of keys){
   const expected=number(ref.values[k]),x=transform(actual[k],k,ref.scale)
   const tolerance=k==='N'?0:custom??precision(ref.values[k])
   let verdict='check',hint='',candidate=null,matched=false
   const isProportion=ref.scale==='percent'&&['estimate','lower','upper'].includes(k)
   if(customError||expected==null||!Number.isFinite(actual[k])||!Number.isFinite(x)||!Number.isFinite(tolerance)||k==='N'&&(!Number.isSafeInteger(expected)||expected<0)||/[％%]/.test(ref.values[k])&&!isProportion&&!(r.method==='eapc'&&ref.scale==='identity')&&!k.includes('%')){verdict='invalid';hint='unit_or_number'}
   else if(compare(x,expected,tolerance)){verdict='within';matched=true}
   else if(k==='N'){hint='cohort'}
   else if(r.method==='agreement'&&['Lower LoA','Upper LoA'].includes(k)){
      const bias=number(ref.values.estimate),sd=number(ref.values['SD (A − B)']),multiplier=r.metrics['SD multiplier']
      if(bias!=null&&sd!=null&&ref.scale==='identity'&&compare(bias,r.estimate,precision(ref.values.estimate))&&compare(sd,r.metrics['SD (A − B)'],precision(ref.values['SD (A − B)']))){
         candidate=bias+(k==='Lower LoA'?-1:1)*multiplier*sd
         if(compare(candidate,expected,tolerance)){verdict='rounding';hint='rounded_inputs'}
      }
      if(!hint)hint='loa'
   }else if(compare(-x,expected,tolerance))hint='direction'
   else if(x*expected>0&&compare(1/x,expected,tolerance))hint='reciprocal'
   else if(compare(x*100,expected,tolerance)||compare(x/100,expected,tolerance))hint='percent'
   else if(compare(Math.exp(x),expected,tolerance)&&Number.isFinite(Math.exp(x)))hint='log'
   else hint=['lower','upper'].includes(k)?'interval':'estimator'
   items.push({key:k,title:label(r,k),reported:ref.values[k],expected,actual:Number.isFinite(x)?x:null,raw:actual[k],difference:Number.isFinite(x)&&expected!=null?x-expected:null,absolute_tolerance:Number.isFinite(tolerance)?tolerance:null,verdict,matched,hint,from_rounded_intermediates:candidate})
 }
 const source=ref.anchor.trim(),verifiedClaims=items.filter(x=>x.matched).length
 let status=items.length===0?'unmatched':ref.basis==='transfer'?'transfer':items.some(x=>x.verdict==='invalid')?'invalid':
      items.some(x=>x.verdict==='check')?'check':!source||!keys.includes('N')||!keys.includes('estimate')?'partial':items.some(x=>x.verdict==='rounding')?'rounding':'within'
 if(ref.basis==='article'&&s.demo===true&&s.method==='eapc')status='transfer'
 const canReview=['within','rounding'].includes(status)&&ref.basis==='article'
 return {format:'researchlab.concordance.1',method:r.method,measure:r.measure,units:s.units||'',basis:ref.basis,source,article_sha256:s.hash||'',input_sha256:r.input_sha256,scale:ref.scale,
    tolerance_policy:custom==null?'half the reported last place, N exact':'fixed absolute tolerance, N exact',absolute:custom,
    status,summary:{within:verifiedClaims,total:items.length},items,
    reviewed:canReview&&!!ref.reviewed,explanation:ref.explanation.trim(),scope:'Selected values only. This is not validation of author code, full study replication, or clinical acceptability.'}
}
const names=()=>({within:t('在容差内','Within tolerance'),check:t('差异待查','Investigate'),rounding:t('中间值取整可解释','Consistent with rounding'),partial:t('缺主值、样本量或出处','Missing primary value, N or source'),unmatched:t('未录入原文数值','No reference supplied'),transfer:t('仅方法迁移','Method transfer only'),invalid:t('请检查输入或尺度','Check value or scale')})
const hints=()=>({
 unit_or_number:t('检查单位及有限数值。仅接受数值，P < 0.05 不能填成 0.05。','Check units and finite inputs. Inequalities are not equalities.'),
 cohort:t('先核对纳排标准、完整病例与统计单位。','Check eligibility, complete cases and the unit of analysis.'),
 rounded_inputs:t('使用文中已取整的均值和标准差再计算可得到该值。','Reproduced using the rounded bias and SD.'),
 loa:t('核对差值方向、首次或平均读数，以及 1.96 或 2 的系数。','Check direction, replicates and the choice of 1.96 or 2.'),
 direction:t('数值符号相反，核对减法次序与参照组。','Opposite sign. Check subtraction order and reference group.'),
 reciprocal:t('接近倒数，核对比值的参照组。','Near the reciprocal. Check ratio direction.'),
 percent:t('可能相差 100 倍，核对小数与百分数。','Possible factor of 100. Check percent versus proportion.'),
 log:t('核对是否需从对数转换为原始比值。','Check if the value is a log ratio.'),
 interval:t('复核区间构造、自由度、稳健误差与校正。','Check confidence method, degrees of freedom, robust SEs and adjustment.'),
 estimator:t('核对估计量、分析人群、权重、缺失处理和软件版本。','Review estimator, population, weights, missingness and versions.')
})
export function brief(s){
 const v=reconciliation(s)
 return v?t('原文核对','Concordance')+' · '+names()[v.status]+(v.items.length?' · '+v.summary.within+'/'+v.items.length+' '+t('直接吻合','within tolerance'):''):''
}
export function diagnosis(s){
 const d=s.run?.diagnostics
 if(!d)return ''
 if(s.method==='agreement'){
   const {metrics:m}=s.run
   return `<div class="pc-diagnosis"><b>${t('一致性区间与偏倚的置信区间含义不同','Limits of agreement and the bias interval differ')}</b>
    <p>${t('当前使用 A − B，界限为平均差 ± ','A − B. Limits = mean difference ± ')}${m['SD multiplier']} SD · ${formatted(m['Lower LoA'])} ~ ${formatted(m['Upper LoA'])} ${h(s.units)}.</p>
    ${table([t('界限','Limit'),t('点估计','Estimate'),t('近似 95% CI 下限','Approx. L95'),t('近似 95% CI 上限','Approx. U95')],['Lower LoA','Upper LoA'].map(k=>[k,...[k,k+' L95',k+' U95'].map(key=>n(m[key],3))]))}
    <small>${t('每人一对测量。界限区间采用 delta 法标准误与 t 临界值，适用于近似正态差值。请检查异方差、重复测量及预设可接受范围。','One pair per person. Approximate delta-method SE and t critical values assume near-normal differences. Review heteroscedasticity, repeated measurements and predefined tolerances.')}</small></div>`
 }
 if(d.quadratic_p==null&&d.durbin_watson==null)return ''
 const trend=d.quadratic_p!=null&&d.quadratic_p<.05
 return `<div class="${trend?'lx-warning':'lx-info'}"><b>${t('残差检查','Residual checks')}</b>
 <p>${t('附加二次项的探索性嵌套 F 检验','Exploratory nested F test for curvature')} · P = ${n(d.quadratic_p,5)}${d.durbin_watson!=null?' · Durbin–Watson = '+n(d.durbin_watson,3):''}.</p>
 ${trend?t('直线可能遗漏弯曲趋势。应结合残差图和预设方案检查非线性。','The fitted line may miss curvature. Inspect residuals and prespecified alternatives.'):t('未发现明显曲率不代表模型正确。','An unremarkable curvature test does not validate a model.')}
 ${s.method==='eapc'?t('年度残差可能相关，常规区间和 F 检验需谨慎。EAPC 仅概括全期。','Serial dependence may distort intervals and the F test. EAPC summarises the whole period only.')+' <a href="#population/trends">'+t('检查分段趋势','Check trend segments')+' →</a>':''}</div>`
}
const normalise=s=>String(s).replace(/[−﹣－]/g,'-').replace(/(\d)[·](\d)/g,'$1.$2')
const numberPattern='([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][-+]?\\d+)?\\s*[%％]?)'
const signals={
 risk:'risk ratio|relative risk|RR|相对危险度|相对风险',calibration:'AUC|AUROC|ROC-AUC',eapc:'EAPC|年变化率',ols:'slope|斜率',meta:'pooled effect|合并效应|pooled estimate',accuracy:'sensitivity|敏感度|灵敏度',overlap:'Dice|DSC',survival:'median survival|中位生存(?:时间)?',agreement:'mean (?:bias|difference)|平均差|均差',describe:'mean|均数',paired:'mean difference|均数差',welch:'mean difference|均数差',adjust:'adjusted (?:OR|HR|RR)|调整后(?: OR| HR| RR)|aOR|aHR|aRR'
}
export function extractCandidates(s){
 const out=[]
 const exp=signals[s.method]
 if(!exp)return out
 const re=new RegExp('(?:^|[^a-zA-Z])(?:'+exp+')(?![a-z])(?:\\s*(?:为|是|of|was|is|=|:|：|,|约|分别为|值为)){0,3}\\s*'+numberPattern,'i')
 const ci=new RegExp('95\\s*[%％]\\s*(?:CI|C\\.I\\.|置信区间)\\s*[:：=为\\[,，(（]*\\s*'+numberPattern+'\\s*(?:to|[-,，~–—～至])\\s*'+numberPattern,'i')
 const size=/(?:\b[nN]\s*=\s*|样本量(?:为|约为|=|：)?\s*)(\d+)(?![\d,.，]\d)/
 for(let i=0;i<(s.pages||[]).length&&out.length<18;i++){
    const lines=s.pages[i].split(/\r?\n/)
    for(let j=0;j<lines.length&&out.length<18;j++){
       const line=normalise(lines[j]),m=re.exec(line)
       if(!m)continue
       const v={estimate:m[1].trim()}
       const nearby=line.slice(m.index,m.index+170),bounds=ci.exec(nearby),matches=size.exec(line.slice(Math.max(0,m.index-120),m.index+146))
       if(bounds){v.lower=bounds[1].trim();v.upper=bounds[2].trim()}
       if(matches)v.N=matches[1]
       out.push({source:'p. '+(i+1)+' · L'+(j+1),snippet:line.slice(Math.max(0,m.index-40),m.index+170),values:v})
    }
 }
 return out
}
export function diffView(s){
 const v=reconciliation(s)
 if(!v)return ''
 const note=v.status==='rounding'||v.items.some(x=>x.verdict==='rounding')
 const details=v.items.map(q=>[q.title,q.reported,formatted(q.actual),formatted(q.difference),formatted(q.absolute_tolerance),names()[q.verdict]])
 const clues=[...new Set(v.items.map(a=>a.hint).filter(Boolean))]
 return `<div class="pc-summary ${v.status==='within'?'pc-ok':''}"><b>${h(brief(s))}</b>
 ${v.items.length?table([t('指标','Metric'),t('原文','Reported'),t('复算','Calculated'),t('差值','Δ'),t('容差','Tolerance'),t('核对','Finding')],details):''}
 ${note?`<div class="pc-round"><b>${t('取整路径','Rounding path')}</b>${v.items.filter(x=>x.verdict==='rounding').map(x=>`<div>${formatted(number(s.reference.values.estimate))} ${x.key==='Lower LoA'?'−':'+'} ${s.run.metrics['SD multiplier']} × ${formatted(number(s.reference.values['SD (A − B)']))} = ${formatted(x.from_rounded_intermediates)}</div>`).join('')}</div>`:''}
 ${clues.map(k=>`<p>${h(hints()[k])}</p>`).join('')}
 <small>${t('仅核对录入的数值。完整精度的结果始终保留。请核实数据版本、统计口径和原文定位。','Checks selected values only. Full-precision results remain unchanged. Verify versions, definitions and source locations.')}</small></div>`
}
export function editor(s){
 if(!s.reference)s.reference=initRef()
 const ref=s.reference,r=s.run,inputs=metrics(r),candidates=extractCandidates(s)
 const numeric=Object.keys(inputs).filter(k=>!fixed.includes(k)&&Number.isFinite(inputs[k]))
 const keys=listKeys.filter(k=>inputs[k]!=null).concat(r.method==='agreement'?['SD (A − B)','Lower LoA','Upper LoA','Pearson r']:[])
 const input=k=>field('target-'+Object.keys(inputs).indexOf(k),label(r,k),ref.values[k]||'','data-ref-value="'+h(k)+'" maxlength="32" inputmode="text" autocomplete="off"')
 const more=numeric.filter(k=>!keys.includes(k))
 return `<section class="lx-panel pc" data-compare><div class="lx-between"><h2>${t('原文与复算逐项核对','Compare reported and calculated values')}</h2>
 <div class="lx-controls"><button data-act="diffJSON">JSON</button><button data-act="diffCSV">CSV</button></div></div>
 <p class="lx-note">${t('原文值按发表小数位填写，例如 0.90 和 0.9 的取整精度不同。对照样本数只接受精确匹配。','Keep trailing zeros. A reported 0.90 is more precise than 0.9. Sample counts must match exactly.')}</p>
 ${candidates.length?`<details><summary>${t('原文中的候选结果','Candidate results')} · ${candidates.length}</summary>
  <p class="lx-note">${t('基于行内格式提取。请核对模型、比较方向、量纲及区间归属。选择后仍需复核。','Rule-based, line-level matches. Check the model, units, direction and CI before accepting.')}</p>
  ${candidates.map((c,i)=>`<div class="pc-suggestion"><span><b>${h(c.source)}</b>　${h(c.snippet)}</span><button data-act="suggest" data-v="${i}">${t('填入候选','Use values')}</button></div>`).join('')}</details>`:''}
 <div class="lx-grid pc-ref">
 ${select('ref_basis',t('核对类型','Comparison'),[['article',t('原研究同数据','Same study data')],['benchmark',t('独立基准','External benchmark')],['transfer',t('方法迁移','Method transfer')]],ref.basis)}
 ${field('ref_anchor',t('出处，如页码、表格与模型','Page, table and model'),ref.anchor,'maxlength="360"')}
 ${select('ref_scale',t('主值及 CI 对照尺度','Map estimate and CI'),[['identity',t('保持分析尺度','As computed')],['exp','exp(x)'],['log','ln(x)'],['percent','× 100'],['fraction','÷ 100']],ref.scale)}
 ${field('ref_abs',t('绝对容差，留空按原文位数','Absolute tolerance, optional'),ref.abs,'placeholder="'+t('末位的一半','Half the last place')+'" maxlength="24"')}
 </div><div class="lx-grid pc-ref">${keys.map(input).join('')}</div>
 ${more.length?`<details><summary>${t('其他指标','Other metrics')} · ${more.length}</summary><div class="lx-grid pc-ref">${more.map(input).join('')}</div></details>`:''}
 <div data-diff>${diffView(s)}</div>
 ${area('ref_explanation',t('核对备注及需要补证的差异','Verification notes and unresolved differences'),ref.explanation,2,'maxlength="1800"')}
 <div class="lx-between"><label class="lx-check"><input type="checkbox" name="ref_reviewed" ${ref.reviewed?'checked':''}>${t('已人工核对指定原文数值与口径','I checked these reference values and definitions')}</label>
 <button data-act="resetRef">${t('清空参照值','Clear targets')}</button></div>
 </section>`
}
export function bindReferences(root,state){
 const s=state
 root.addEventListener('input',e=>{
    const a=e.target,k=a.name||'',r=s()
    if(!r.run||!r.reference)return
    if(!k.startsWith('ref_')&&!a.dataset.refValue&&!['units','dataSource','doi'].includes(k))return
    if(a.dataset.refValue)r.reference.values[a.dataset.refValue]=a.value
    else if(k.startsWith('ref_'))r.reference[k.slice(4)]=a.type==='checkbox'?a.checked:a.value
    if(k!=='ref_reviewed'&&k!=='ref_explanation'){
       r.reference.reviewed=false
       const box=root.querySelector('[name=ref_reviewed]');if(box)box.checked=false
    }
    const d=root.querySelector('[data-diff]')
    if(d)d.innerHTML=diffView(r)
    const top=root.querySelector('[data-brief] span');if(top)top.textContent=brief(r)
 })
}
export function compareActions(get,render){
 return {
   resetRef:()=>{get().reference=initRef();render()},
   suggest:b=>{const s=get(),x=extractCandidates(s)[+b.dataset.v];s.reference={...initRef(),basis:s.demo===true?'transfer':'article',anchor:x.source,values:{...x.values}};render()},
   diffJSON:()=>save('reference-check.json',JSON.stringify(reconciliation(get()),null,2),'application/json'),
   diffCSV:()=>{const q=reconciliation(get());save('reference-check.csv',csv([['metric','reported','calculated','delta','tolerance','verdict','hint','source'],...q.items.map(x=>[x.key,x.expected,x.actual,x.difference,x.absolute_tolerance,x.verdict,x.hint,q.source])]),'text/csv')}
 }
}
