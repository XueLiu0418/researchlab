import {t,h,select,field,save,zip,english,listenWhileMounted,useButtons} from './labkit.mjs?v=75c45309f7193f'
import {control as b,flag,artSection,artButtons,artPackage,optionsChanged,sources} from './analysis-plate.mjs?v=75c45309f7193f'
import {shell,grid,gridOf,metrics,picker,tick,section,input,warning,no,intake} from './cohort-ui.mjs?v=75c45309f7193f'
import {ok,tabFile,sorted,absent,number,toCSV,displayField,sourceCredit,unique,centerRx,ctrRx} from './cohort-data.mjs?v=75c45309f7193f'
import {activeCohort,setCohort,makeCohort} from './clinical-core.mjs?v=75c45309f7193f'
import {cleanCSV,sourceTable} from './fabric-engine.mjs?v=75c45309f7193f'
import {units,target,sample,align,propose,planFile,importPlan,reasons,statusOptions,auditFiles} from './harmonize-engine.mjs?v=75c45309f7193f'
import {miDefaults,impute,combine,miFiles,rowsFile} from './imputation.mjs?v=75c45309f7193f'
import {receive,sendTo} from './handoffs.mjs?v=75c45309f7193f'
import {qualityPlate,chainPlate,miRefs} from './cohort-fig.mjs?v=75c45309f7193f'
import {Papa} from './vendor/research.mjs'
import {workbookFile,records} from './table-files.mjs?v=75c45309f7193f'
let memory=null
const option=(arr,unset='—')=>[['',unset],...arr.map(k=>[k,k])]
const num=(n,d=3)=>Number.isFinite(n)?(Math.abs(n)>1e5?n.toPrecision(4):n.toFixed(d)):'—'
const btn=(a,label,v)=>`<button type="button" data-act="${a}" aria-pressed="${!!v}">${h(label)}</button>`
const textField=(name,label,value,n=70)=>field(name,label,value,'maxlength="'+n+'"')
const roles=()=>[['x',t('基线','Baseline')],['w',t('分组 / 暴露','Group / exposure')],['y',t('结局','Outcome')],['post',t('暴露后','Post-exposure')],['time',t('时点','Time')],['weight',t('分析权重','Weights')],['center',t('来源中心','Source site')],['country',t('来源国家','Source country')],['ignore',t('仅保留','Keep only')]]
const transforms=()=>Object.entries(units).map(([k,[a,b]])=>[k,k==='same'?t('原单位','Same unit'):k==='linear'?t('自定义 a×x+b','Custom a×x+b'):a+' → '+b])
const tabOpts=(tables,i)=>`<div class="ch-tabs">${tables.map((s,j)=>`<button data-act="site" data-i="${j}" aria-pressed="${i===j}">${h(s.config.name)}<small>${s.rows.length} × ${s.headers.length}</small></button>`).join('')}</div>`
function siteForm(tables,plan,i){
 const s=tables[i],p=plan.profiles[i],headers=option(s.headers)
 return `${tabOpts(tables,i)}
 <div class="ch-grid">
 ${s.workbook?select('sheet',t('工作表','Worksheet'),s.workbook.sheets.map(x=>[x,x]),s.workbook.sheet):''}
 ${textField('s_name',t('中心名称','Site'),p.name)}
 ${textField('s_country',t('国家 / 地区','Country / region'),p.country,60)}
 ${select('s_key',t('中心内唯一编号','Within-site ID'),option(s.headers,t('每行一个研究单位','One unit per row')),p.key)}
 ${select('s_window',t('访视方式','Timing'),[['none',t('单一基线','Single baseline')],['offset',t('相对日','Relative day')],['dates',t('日期差','Calendar dates')]],p.window)}
 ${p.window!=='none'?select('s_time',p.window==='dates'?t('访视日期','Visit date'):t('相对天数列','Day offset'),headers,p.time)+
 (p.window==='dates'?select('s_index',t('入组日期','Index date'),headers,p.index):'')+
 field('s_lo',t('起始日（含）','From day, inclusive'),p.lo,'type="number"')+
 field('s_hi',t('结束日（含）','To day, inclusive'),p.hi,'type="number"')+
 field('s_target',t('最接近第几日','Nearest to day'),p.target,'type="number"'):''}
 ${select('s_ties',t('重复 / 等距记录','Duplicates / ties'),[['exclude',t('排除该个体','Exclude participant')],['first',t('最早，同行取首条','Earliest, then first')],['last',t('最晚，同行取末条','Latest, then last')]],p.ties)}
 ${field('s_missing',t('额外缺失码','Extra missing codes'),p.missing,'placeholder="-9;-99" maxlength="200"')}
 </div>
 <div class="ch-note">${p.window==='dates'?t('日期使用 YYYY-MM-DD，天数 = 访视日 − 入组日。','Use YYYY-MM-DD. Day = visit − index. '):''}${t('空值、NA、N/A、?、NaN、NULL、. 和 #N/A 默认视为缺失。编号按文本读取，保留前导零。中心之间不自动关联同名编号。','Blanks, NA, N/A, ?, NaN, NULL, . and #N/A denote missing values. IDs keep leading zeros. The same ID in different sites is not joined.')}</div>
 ${!p.key?warning(t('当前按行计数。若含重复随访，必须指定个人编号与窗口。','Rows are treated as units. For repeated visits, select an ID and a window.')):''}
 ${p.window!=='none'&&+p.hi>0?warning(t('窗口允许入组后记录，不宜直接用于基线预测。','Post-index visits allowed. Review leakage before any baseline prediction.')):''}
 <details id="ch-source"><summary>${t('来源、版本与复核记录','Source, versions and review')}</summary><div class="ch-grid">
 ${textField('s_version',t('数据版本','Source version'),p.version)}${textField('s_reference',t('字典 / 采集依据','Codebook / protocol'),p.reference,512)}
 ${textField('s_reviewer',t('审核角色或编号','Reviewer role or code'),p.reviewer)}${textField('p_version',t('目标字典版本','Dictionary version'),plan.version)}
 ${textField('p_title',t('研究简称','Study name'),plan.title)}${textField('p_rules',t('统一定义的依据','Harmonisation rationale'),plan.rules,520)}
 </div><small>SHA-256　${h(s.sha256)}</small></details>`
}
function mappings(tables,plan,j,showExtra){
 const tab=tables[j],src=option(tab.headers,t('未采集','Not collected'))
 const hd=[t('启用 / 目标变量','Use / target'),t('来源列','Source'),t('可比性','Equivalence'),t('类型','Type'),t('用途','Role'),t('目标单位','Target unit'),t('换算','Conversion'),t('类别代码','Recoding'),t('下限','Minimum'),t('上限','Maximum')]
 if(showExtra)hd.push(t('原单位','Source unit'),'a','b',t('小数逗号','Decimal comma'),t('缺失码','Missing'),t('不适用码','Inapplicable'),t('目标定义','Definition'),t('证据备注','Evidence'))
 return grid(hd,plan.fields.map((f,i)=>{
   const m=f.maps[j],name='f_'+i+'_',map='m_'+i+'_',as=(k,l)=>l+' · '+f.key
   const cell=(k,title,v,at='')=>input(k,as(k,title),v,at+' maxlength="256"')
   const sl=(k,c,q,z)=>picker(k,as(k,hd[c]),q,z)
   const v=m.from?tab.rows.slice(0,6).map(r=>r[m.from]).filter(x=>!absent(x)).slice(0,3).join(' · '):''
   const off=plan.profiles[j].key===m.from||plan.profiles[j].window!=='none'&&[plan.profiles[j].time,plan.profiles[j].index].includes(m.from)
   return `<tr class="${f.enabled?'':'ch-off'}">
    <th scope="row">${tick(name+'enabled',f.key,f.enabled)}${cell(name+'key',hd[0],f.key,'size="11"')}</th>
    <td>${sl(map+'from',1,src,m.from)}<small>${h(v.slice(0,48))}</small></td>
    <td>${sl(map+'status',2,statusOptions(),m.status)}${off&&m.from?`<small class="ch-tag">${t('编号或时点','ID or time')}</small>`:m.note==='?'?`<small class="ch-tag">${t('别名候选，待核实','Alias, verify')}</small>`:''}</td>
    <td>${sl(name+'kind',3,[['number',t('数值','Numeric')],['category',t('分类','Category')]],f.kind)}</td>
    <td>${sl(name+'role',4,roles(),f.role)}</td>
    <td>${cell(name+'unit',hd[5],f.unit,'class="ch-num"')}</td>
    <td>${sl(map+'rule',6,transforms(),m.rule)}</td>
    <td>${cell(map+'codes',hd[7],m.codes,'placeholder="1=M;2=F" size="12"')}</td>
    ${['min','max'].map((k,x)=>'<td>'+cell(name+k,hd[x+8],f[k],'class="ch-num" inputmode="decimal"')+'</td>').join('')}
    ${showExtra?['unit','factor','offset','comma','missing','excluded','description','note'].map((k,o)=>'<td>'+(k==='comma'?tick(map+k,as(k,hd[13]),m[k]):cell((k==='description'?name:map)+k,hd[10+o],k==='description'?f[k]:m[k],o<3?'class="ch-num"':'size="14"'))+'</td>').join(''):''}
   </tr>`
 }).join(''))
}
function setup(tables,plan,index,extra,open,allow,split){
 const tab=tables[index]
 return `<section class="lx-panel"><details id="ch-setup" ${open?'open':''}><summary><em>02</em>${t('目标字典与各中心映射','Target dictionary and site mappings')}　·　${plan.fields.filter(f=>f.enabled).length} ${t('个变量','fields')}</summary>
 ${siteForm(tables,plan,index)}
 <div class="lx-between"><h3>${t('逐字段核对','Check fields')} · ${h(plan.profiles[index].name)}</h3>
 <div class="lx-controls">${flag('extra',t('高级设置与证据','Advanced rules and evidence'),extra)}${b('addField',t('增加目标变量','Add target'))}${b('allOff',t('取消选择','Clear selection'))}</div></div>
 <p class="ch-tip">${t('目标变量、用途、类型和范围对所有中心生效。来源列、换算、代码和缺失原因分别设置。可输入旧值=新值，用分号分隔。未映射代码将隔离。','Target definitions and limits apply to all sites. Set source fields, units, codes and missingness separately. Use old=new pairs separated by semicolons. Unmapped codes are quarantined.')}</p>
 ${mappings(tables,plan,index,extra||plan.fields.some(f=>f.maps[index].rule==='linear'))}
 <div class="ch-line">${b('mapSave',t('保存映射','Save mapping'))}${b('mapOpen',t('载入映射','Load mapping'))}${flag('allow',t('相同列名允许更新数据，重新复核','Allow changed rows with identical schema and re-review'),allow)}</div>
 </details>
 <div class="ch-line">${flag('review',t('已确认去标识、单位、定义、测量时点和各中心编码。','I verified de-identification, units, definitions, timing and site coding.'),plan.reviewed)}</div>
 <div class="ch-dock">${b('align',t('核查并对齐队列','Align and audit'),true,no(!plan.reviewed))}${b('clear',t('清空本页','Clear workspace'))}</div>
 </section>`
}
function quality(d){
 const warnings=d.qc.filter(q=>q.protected||q.missing/q.n>.5)
 return `<section class="lx-panel" data-qc>
 <div class="lx-between">${section('03',t('记录去向与缺失诊断','Record flow and missingness'))}${b('audit',t('核查包 · 不含明细','Audit ZIP · no individual rows'))}</div>
 ${metrics([[t('来源记录','Input records'),d.lineage.length],[t('纳入记录','Included records'),d.rows.length],[t('零星缺失单元格','Item-level gaps'),d.eligible],[t('隔离单元格','Protected cells'),d.protected]])}
 ${gridOf([t('中心','Site'),t('国家','Country'),t('输入','Source'),t('纳入','Included'),t('无编号','No ID'),t('时点异常','Time issue'),t('窗口外','Outside'),t('重复排除','Ties'),t('其他访视','Other visits')],d.flow.map(q=>Object.values(q)))}
 ${warnings.length?warning(t(warnings.length+' 组中心与字段组合存在隔离项或缺失率超过 50%，请复核采集方案。',warnings.length+' site–field combinations have protected cells or over 50% item missingness. Verify collection protocols.')):''}
 <details id="ch-detail"><summary>${t('逐中心查看可用范围、缺失原因与编码','Ranges, missingness reasons and coding by site')}</summary>
 ${gridOf([t('变量','Field'),t('中心','Site'),t('单位','Unit'),'n',t('有效观测','Valid'),t('范围或水平','Range or levels'),...Object.values(reasons())],d.qc.map(q=>[q.key,q.site,q.unit||'—',q.n,q.observed,q.range,...Object.keys(reasons()).map(k=>q.counts[k]||0)]))}
 </details>
 <details id="ch-head"><summary>${t('预览合并后前 8 行','Preview first 8 rows')}</summary>${gridOf(d.fields.map(f=>f.key),d.rows.slice(0,8).map(row=>Object.values(row)))}</details>
 <div class="ch-dock">${b('baseline',t('生成基线特征表','Create Table 1')+' →',true)}${b('gotoMi',t('多重插补','Multiple imputation')+' ↓')}${b('observed',t('对齐表 CSV','Aligned CSV'))}${b('clinical',t('临床研究','Clinical studies')+' →')}</div>
 <p class="ch-tip">${t('编号由中心序号与源行号生成，限本次运行。只追加各中心记录，不跨中心推断个人身份。临床研究接收的是对齐后的观测数据。','IDs use site and source row within this run. Records are appended without cross-site identity matching. Clinical studies receives the aligned observed cohort.')}</p>
 </section>`
}

function miForm(d,o,r,running){
 const rows=d.fields.filter(f=>['x','w'].includes(f.role)&&!['center','country','study_id'].includes(f.key))
 const settings=`<div class="ch-grid">
 ${select('mi_method',t('条件模型','Conditional model'),[['pmm',t('MICE · PMM + 分类树','MICE · PMM + CART')],['forest',t('随机森林 · RF-PMM + 分类','Forest · RF-PMM + class')],['hybrid',t('混合 · PMM + 分类森林','Hybrid · PMM + class RF')]],o.method)}
 ${select('mi_mode',t('分析用途','Purpose'),[['predict',t('预测研究','Prediction')],['analysis',t('关联估计','Association')]],o.mode)}
 ${select('mi_holdout',t('留出中心','Held-out site'),option(d.flow.length>1?d.flow.map(a=>a.site.trim()):[],t('无留出','No holdout')),o.holdout)}
 ${select('mi_within',t('中心策略','Site strategy'),[['0',t('合并供者 + 中心指示','Pooled with site indicators')],['1',t('各中心独立','Fit within each site')]],+o.within,no(o.holdout))}
 ${[['m',t('插补份数 m','Imputations m'),2,40],['iterations',t('每链迭代','Iterations per chain'),1,30],['k',t('候选供者数','Donors k'),1,20],['trees',t('每轮树数','Trees per fit'),4,100],['seed',t('随机种子','Random seed'),0,4294967295]].map(([k,n,min,max])=>field('mi_'+k,n,o[k],`type="number" step="1" min="${min}" max="${max}" ${no(k==='trees'&&o.method==='pmm')}`)).join('')}
 </div>`
 const y=d.fields.filter(f=>f.role==='y')
 return `<section data-mi class="lx-panel">
 ${section('04',t('多重插补','Multiple imputation'))}
 <p>${t('每份数据单独随机初始化并迭代。连续变量通过贝叶斯回归或随机森林预测，再抽取近邻供者。分类变量按自助抽样树的叶节点类别概率抽样。','Each dataset starts independently. Continuous values use regression or random forest predictions and a random matched donor. Categories are sampled from bootstrap tree leaf probabilities.')}</p>
 <fieldset style="min-width:0;border:0;padding:0;margin:0" ${no(running)}>${settings}
 ${o.mode==='analysis'&&!o.holdout&&y.length?flag('mi_outcome',t('经方案确认，用结局辅助插补','Prespecified use of outcome predictors')+' · '+y.map(f=>f.key).join(', '),o.outcome):''}
 <p class="ch-note">${o.holdout?t('留出中心不参与拟合、初始化供者或预处理参数估计。未见中心使用训练参考中心编码，须核对可迁移性。','The held-out site contributes no training values, donors or scaling. Its unseen site code uses the training reference, which needs a transportability check.'):t('默认排除结局、时间、编号、权重和暴露后信息。分组可作预测项，不能作为待补字段。预测研究必须在每个训练折单独拟合。','No IDs, times, weights, outcomes or post-exposure information by default. Groups can predict but are never targets. Refit separately in each prediction training fold.')}</p>
 <details id="ch-predictors"><summary>${t('插补目标、预测变量与敏感性偏移','Targets, predictors and sensitivity shifts')}　·　${o.targets.length} / ${o.keys.length}</summary>
 <p class="ch-tip">${t('δ 只加到插补的连续值，单位与变量相同，后续链步骤也会使用这些值。0 表示不偏移。此项用于假设敏感性分析。','The additive δ applies only to imputed continuous values in their original units. Subsequent chain updates use the shifted values. Zero means no shift.')}</p>
 ${grid([t('变量','Field'),t('用途','Role'),t('可补数','Eligible'),t('待插补','Target'),t('用于预测其他字段','Predictor'),t('偏移 δ','Shift δ')],rows.map(f=>{
  const k=f.key,a=d.fields.indexOf(f),n=d.why.filter(q=>q[k]==='missing').length
  return `<tr><th scope="row">${h(k)}<small>${h(displayField(f,d.source,t).label)}</small></th><td>${h(roles().find(q=>q[0]===f.role)?.[1])}</td><td>${n}</td>
  <td>${tick('targets_'+a,t('待插补 ','Impute ')+k,o.targets.includes(k),no(f.role!=='x'||!n))}</td><td>${tick('keys_'+a,t('预测变量 ','Predictor ')+k,o.keys.includes(k))}</td>
  <td>${f.kind==='number'&&f.role==='x'&&n?input('deltas_'+a,'δ '+k,o.deltas[k]||0,'type="number" step="any" class="ch-num"'):'—'}</td></tr>`
 }).join(''))}
 </details>
 <div class="ch-dock">${b('run',t('运行多重插补','Run imputation'),true,no(!d.eligible))}${b('mask',t('遮蔽 10% 已知值做验证','Mask 10% for validation'),false,no(!d.eligible))}${b('miSave',t('保存参数','Save settings'))}${b('miOpen',t('载入参数','Load settings'))}</div>
 </fieldset>
 ${running?`<div class="ch-dock"><progress max="1" value="0"></progress><span role="status" data-progress>0%</span>${b('stop',t('停止计算','Stop'))}</div>`:''}
 ${!d.eligible?warning(t('没有符合条件的零星缺失。整中心无有效值、未采集、不兼容和异常值保持隔离。','No eligible item missingness. Entirely unavailable fields, incompatible codes and flagged observations stay protected.')):''}
 <small>${t('默认 5 份用于快速检查。正式分析应根据缺失信息量、稳定性与计算误差选取插补份数。','Five imputations are a quick check. Choose m for analysis based on missing information, stability and Monte Carlo error.')}</small>
 </section>`
}
function resultView(d,r,mask,choice){
 const sets=r.sets,cols=d.fields.filter(f=>f.kind==='number'&&!['id','weight'].includes(f.role)&&!['center','country'].includes(f.key))
 const reg=d.fields.filter(f=>!['time','weight','post','id','center','country','y','ignore'].includes(f.role)&&f.key!==choice.key&&d.rows.every(a=>absent(a[f.key])||number(a[f.key])))
 let fit,block=''
 if(choice.key)try{fit=combine(d,r,choice.key,choice.exposure,choice.exposure?choice.adjust:[])}catch(e){block=warning(e.message)}
 const summary=gridOf([t('目标变量','Target'),t('中心','Centre'),t('方法','Method'),t('供者','Donors'),t('已补','Filled'),t('不同抽样','Varied'),t('观测均值 / 比例','Observed'),t('插补均值 / 比例','Imputed'),t('链间 SD','Between SD')],r.summary.map(a=>[a.key+(a.level!==''?' = '+a.level:''),a.site||t('合并','Pooled'),a.method,a.observed,a.filled,a.changed,num(a.observedMean),num(a.imputedMean),num(a.betweenSD)]))
 const filled=r.summary.reduce((s,a)=>s+a.filled,0),none=r.summary.filter(a=>!a.changed)
 const message=none.length?t('所有链抽样相同，请检查供者和模型。','All draws identical for some targets. Review donors and models.'):null
 return `<section class="lx-panel" data-mires>
 ${section('05',t('插补结果与合并估计','Diagnostics and pooling'))}
 ${metrics([[t('插补份数','Imputations'),sets.length],[t('每份补全','Filled per set'),filled],[t('每份保留缺失','Left missing per set'),d.eligible-filled+d.protected],[t('随机种子','Seed'),r.options.seed]])}
 ${summary}${warning(message)}
 ${r.alerts.length?warning(r.alerts.join(' · ')):''}${r.skips.length?warning(t('跳过 ','Skipped ')+r.skips.map(s=>[s.center,s.key,s.reason,s.count].join(' ')).join(' / ')):''}
 <div class="ch-note">${t('分类变量显示指定水平比例。不同抽样指至少两份插补值不同的位置数。分布与链轨迹需要同时检查。','Categorical summaries track the indicated level. Varied counts cells with distinct draws in at least two sets. Review traces together with distributions.')}</div>
 ${cols.length?`<div class="ch-grid">
 ${select('pool_key',t('合并变量 / 回归因变量','Mean / regression response'),cols.map(f=>[f.key,f.key]),choice.key)}
 ${select('pool_exp',t('线性回归关注变量','Linear regression exposure'),option(reg.map(f=>f.key),t('只合并均值','Pool mean only')),choice.exposure)}
 ${select('pooled_set',t('查看数据集','Inspect dataset'),r.sets.map((s,i)=>[i,'m = '+(i+1)]),choice.set)}
 </div>
 ${choice.exposure?`<div class="ch-line">${t('协变量','Covariates')} ${reg.filter(f=>f.key!==choice.exposure).map(f=>flag('adj_'+d.fields.indexOf(f),f.key,choice.adjust.includes(f.key))).join('')}</div>`:''}
 ${fit?`<div class="ch-box"><b>${h((choice.exposure?'β ('+choice.exposure+')':t('均值','Mean'))+'  '+num(fit.estimate,4)+'　·　95% CI  '+num(fit.lo,4)+' – '+num(fit.hi,4))}</b>
 <p>N = ${fit.n}　·　SE ${num(fit.se,4)}　·　df ${num(fit.df,2)}　·　Ū ${num(fit.U,5)}　·　B ${num(fit.B,5)}　·　T ${num(fit.total,5)}</p>
 <small>${t('同一行集上逐份拟合，Rubin 规则合并，Barnard–Rubin 自由度。排除留出中心和仍缺失行。仅独立观测、普通线性模型方差，不含中心聚类校正。','Common rows in each set. Rubin pooling with Barnard–Rubin degrees of freedom. Excludes held-out and still-missing rows. Independent-row OLS variance, without cluster correction.')}</small>
 <details id="ch-fit"><summary>${t('逐份估计与方差','Estimates and variances')}</summary>${gridOf(['m',t('估计','Estimate'),t('方差','Variance')],fit.per.map((x,i)=>[i+1,num(x.estimate,6),num(x.variance,6)]))}</details></div>`:block}`:''}
 <details id="ch-imputed"><summary>${t('预览有插补的记录','Preview imputed records')}</summary>${gridOf(d.fields.map(f=>f.key),sets[choice.set].map((row,i)=>[row,i]).filter(([row,i])=>d.fields.some(f=>row[f.key]!==d.rows[i][f.key])).slice(0,12).map(([row,i])=>d.fields.map(f=>row[f.key]===d.rows[i][f.key]?row[f.key]:'* '+row[f.key])))}<small>${t('* 表示插补值。','* denotes an imputation.')}</small></details>
 <div class="ch-dock">${b('baselineMi',t('比较插补前后基线表','Compare Table 1 before and after')+' →',true)}${b('one',t('选中份 CSV','Selected CSV'))}${b('diagnostic',t('诊断包','Diagnostics ZIP'))}</div>
 </section>`
}
const diagView=r=>`<section class="lx-panel" data-masked><h2>${t('已知值遮蔽验证','Masked-value validation')}</h2>
 <p>${t('另行运行，仅随机遮蔽拟合中心的部分观测。连续值取各链均值计算绝对误差，分类取多数票准确率。此处不输出分析数据。','Separate run hiding observations at training sites only. Continuous MAE uses chain means, classification accuracy uses majority vote. No analysis datasets are exported from this run.')}</p>
 ${gridOf([t('变量','Variable'),t('中心','Site'),t('遮蔽数','Masked'),t('指标','Metric'),t('结果','Result')],r.summary.map(a=>[a.key,a.site||'—',a.masked,a.metric,num(a.score)]))}
 ${b('maskCsv',t('验证结果 CSV','Validation CSV'))}</section>`

export async function mount(main,ctx){
 const {root,$,heading,keep,seek,fail}=shell(main,ctx,'harmonize')
 const seed=receive('harmonize')
 let tables=[],plan=null,d=null,index=0,extra=false,adjust=false,allow=false,split='',o=null,r=null,mask=null,shown=0,choice={},v={},fig=null,diag=false,offset=0,fieldStart=0
 let serial=0,worker=null,busy=false,error='',loader='map',linked=false,ready=false
 if(!seed&&memory)({tables,plan,d,index,extra,split,o,r,mask,shown,choice,v,diag,offset,fieldStart,linked}=memory)
 const stop=()=>{worker?.terminate();worker=null;busy=false;serial++}
 const clearResult=()=>{stop();r=mask=null;choice={set:0,adjust:[]};shown=0;diag=false;error='';v={}}
 const invalidate=()=>{clearResult();d=o=fig=null;offset=fieldStart=0;adjust=true;ready=false;if(plan){plan.reviewed=false;plan.source=plan.source==='multi3'?'multi3':plan.source}}
 function install(s,p,res=null){
  tables=s;plan=p;invalidate();extra=false;index=0;linked=false
  split=tables.length===1?tables[0].headers.find(k=>centerRx.test(k))||'':''
  if(res){plan.reviewed=true;d=res;o=miDefaults(d);adjust=false}
  render()
 }
 function plot(){
  if(!$('[data-ch-plot]')||!d)return
  const focus=diag?(r||mask):null
  fig=focus?chainPlate(d,focus,shown,v):qualityPlate(d,v,offset,fieldStart)
  const browse=(name,arr,size,i,title)=>arr.length>size?select(name,title,Array.from({length:Math.ceil(arr.length/size)},(_,n)=>[n*size,(n*size+1)+' – '+Math.min(arr.length,(n+1)*size)]),i):''
  const tools=`<div class="ch-line">${r||mask?`<div class="ch-tabs">${btn('qualityView',t('缺失矩阵','Missingness'),!diag)}${btn('diagnosisView',t('链轨迹与分布','Traces and distributions'),diag)}</div>`:''}
  ${focus?select('traceKey',t('检查变量','Check variable'),focus.summary.map((q,i)=>[i,[q.site,q.key].filter(Boolean).join(' · ')]),shown):browse('siteOffset',d.flow,7,offset,t('中心','Sites'))+browse('fieldStart',d.fields.slice(3),30,fieldStart,t('变量','Fields'))}</div>`
  $('[data-ch-plot]').innerHTML=tools+artSection(fig,v)
 }
 function render(){
  memory=tables.length?{tables,plan,d,index,extra,split,o,r,mask,shown,choice,v,diag,offset,fieldStart,linked}:null
  const src=plan?.source,tab=tables[0]
  root.innerHTML=heading('DATA FABRIC   /   PREPROCESSING',t('多中心队列预处理','Multicentre cohort preprocessing'),t('按研究方案统一各中心的变量定义、时间窗与单位，再检查缺失，生成多份插补数据和基线特征表。','Align definitions, visit windows and units across sites. Review missingness, generate multiple imputations and create Table 1.'))+
  `<section class="lx-panel"><div class="lx-between">${section('01',t('选择队列来源','Choose data sources'))}${activeCohort()?b('active',t('读取临床队列','Use clinical cohort')):''}</div>
  ${intake('harmonize',src)}
  ${tab?`<div class="ch-line">${src==='file'?b('append',t('追加中心','Append site')):''}
  ${src!=='file'?b('demoCSV',t('下载示例源表','Download sources')):''}
  <small>${h(d?sourceCredit(d):t(tables.length+' 个来源。相同列名和别名只提供候选映射，请逐项核对。',tables.length+' sources. Exact names and aliases are suggestions. Review every mapping.'))}</small></div>`:
   `<p class="ch-note">${t('每个文件代表一个中心。若中心已合并在一张表中，可导入后按中心列拆分。同一批个体分散在多张表时，先按编号连接。','Use one file per site or split one pooled file by site. For different measurements on the same people, link tables by ID first.')} <a href="#fabric">${t('多表连接','Link tables')} →</a></p>`}
  ${tables.length===1?`<div class="ch-line">${select('split',t('从单表按中心拆分','Split a pooled table by site'),option(tab.headers),split)}${b('split',t('按中心拆分','Split by site'),false,no(!split))}</div>`:''}
  ${linked?warning(t('连接表中的空值可能来自未匹配记录。请核对链接日志，明确缺失原因后再插补。','Blanks in linked files may be unmatched observations. Check linkage logs before imputing.')):''}
  ${src==='heart4'?`<p class="ch-note">${t('公开数据原始 14 个变量，增加了行号。胆固醇和静息血压的零值按演示规则隔离，原始诊断代码保留为结局。','Original 14 fields plus a row index. This example protects zero cholesterol and resting blood pressure and retains the original diagnosis code as an outcome.')} <a href="https://archive.ics.uci.edu/dataset/45/heart+disease" target="_blank" rel="noopener">UCI · CC BY 4.0 ↗</a></p>`:''}
  ${src==='multi3'?`<p class="ch-note">${t('模拟队列用月和年、磅和千克、三套性别编码。统一至入组前 7 天至当日，选择最近一次，等距排除。第三中心未采集 marker。','Simulation includes ages in months and years, weight in pounds and kilograms and three sex coding systems. Select the nearest visit from day −7 through 0, excluding ties. Site 3 did not measure marker.')}</p>`:''}
  </section>`+(tab?setup(tables,plan,index,extra,adjust,allow,split):'')+
  `<div role="status" data-error>${warning(error)}</div>`+
  (d?quality(d)+miForm(d,o,r,busy)+(mask?diagView(mask):'')+(r?resultView(d,r,mask,choice):'')+`<div class="ch-output" data-ch-plot></div>
   <section class="lx-panel">${section('06',t('导出与复核','Export and review'))}
   <div class="ch-line">${flag('ready',t('我已复核缺失原因、供者范围和数据使用权限。','I reviewed missingness, donor eligibility and data access rights.'),ready)}</div>
   <div class="ch-dock">${b('download',r?t('数据包 · 含所有插补数据','Data ZIP · all imputations'):t('数据与来源包','Data and lineage ZIP'),true,no(!ready))}${b('qualityXlsx',t('质控 Excel','Quality Excel'))}${b('audit',t('仅核查包','Audit only'))}</div>
   <small>${t('数据包含逐行记录。映射、行号和汇总也可能敏感，请在本机妥善保存。不同插补份不能纵向叠加后当作独立个体。','The full ZIP contains individual data. Mappings, row indices and aggregates may also be sensitive. Do not analyse stacked imputations as independent people.')}</small></section>`:'')+
  `<section class="lx-panel"><h3>${t('方法与适用边界','Methods and limitations')}</h3>
   <p>${t('本页用浏览器实现链式方程。PMM 采用带轻微岭惩罚的正态回归参数抽样和近邻供者。森林采用自助抽样、随机候选特征及最多 7 层树。中心指示与分中心拟合不包含随机效应。系统性缺失、信息性失访和 MNAR 需另行设计敏感性分析。','Browser-native chained equations. PMM uses normal-regression parameter draws with a small ridge penalty and nearest donors. Forests use bootstrapped rows, random features and depth up to seven. Fixed site indicators and within-site fits do not model random effects. Systematic missingness, informative dropout and MNAR require sensitivity analysis.')}</p>${sources(miRefs)}</section>`
  plot()
 }
 const refresh=()=>keep(render)
 function pickDemo(src){return load(async()=>{
   const a=await sample(src)
   return [a.tables,a.plan,a.data]
 })}
 async function load(fn){
  stop();const id=serial
  try{const x=await fn();if(id===serial&&root.isConnected){install(...x);linked=!!x[3];if(linked)render()}}
  catch(e){if(id===serial){error=e.message;render();fail(e)}}
 }
 async function loadSeed(text,name,roles,link){
  const s=await sourceTable(text,0,{name})
  const p=propose([s])
  for(const f of p.fields){const k=roles?.[f.maps[0].from];if(['x','w','y','post','time'].includes(k)){f.role=k;f.enabled=true}}
  return [[s],p,null,link]
 }
 async function splitTable(){
  const table=tables[0],rows=table.rows
  const sites=sorted(rows.map(x=>x[split]))
  ok(sites.length>1&&sites.length<=32&&sites.every(x=>!absent(x)),t('中心列须完整，包含 2–32 个中心。','Choose complete site labels for 2–32 sites.'),'Choose complete site labels for 2–32 sites.')
  const c=table.headers.find(k=>ctrRx.test(k)),fields=table.headers.filter(k=>k!==split)
  const tabs=await Promise.all(sites.map((name,i)=>{
   const group=rows.filter(x=>x[split]===name)
   const country=c&&unique(group.map(r=>r[c])).length===1?group[0][c]:''
   return sourceTable(Papa.unparse([fields,...group.map(x=>fields.map(k=>x[k]))]),i,{name,country,reference:table.sha256})
  }))
  const p=propose(tabs)
  if(c&&p.profiles.every(s=>s.country))p.fields.filter(f=>f.maps[0].from===c).forEach(f=>f.enabled=false)
  return [tabs,p]
 }
 function setChoice(){
  const candidates=d.fields.filter(f=>f.kind==='number'&&!['weight','id'].includes(f.role)&&!['country','center'].includes(f.key))
  choice={key:(candidates.find(f=>o.targets.includes(f.key))||candidates[0])?.key||'',exposure:'',adjust:[],set:0}
 }
 async function harmonise(){
  stop();const id=serial
  ok(plan.reviewed,'请先复核映射。','Confirm mappings first.')
  const res=await align(tables,plan)
  if(id!==serial||!root.isConnected)return
  d=res;clearResult();o=miDefaults(d);adjust=false;ready=false;render();seek('[data-qc]')
  globalThis.LabAudit?.record?.('harmonize/aligned',{},{sites:tables.length,rows:d.rows.length,fields:d.fields.length,eligible:d.eligible,protected:d.protected})
 }
 function run(diagnostic=false){
  stop();const id=serial,options={...o,mask:diagnostic?10:0},lang=english()?'en':'zh'
  const cohort={hash:d.hash,rows:d.rows,fields:d.fields,why:d.why}
  error='';busy=true;ready=false;refresh()
  const alive=()=>id===serial&&root.isConnected
  function done(res){
   if(!alive())return
   if(diagnostic)mask=res;else{r=res;setChoice()}
   stop();diag=true;shown=0;v={};render();seek(diagnostic?'[data-masked]':'[data-mires]')
   globalThis.LabAudit?.record?.('harmonize/MI',{},{method:options.method,m:options.m,steps:options.iterations,diagnostic})
  }
  function reject(e){if(!alive())return;stop();error=e.message||String(e);refresh();seek('[data-error]');fail(e)}
  function progress(f){
   if(!alive())return
   if($('progress'))$('progress').value=f
   if($('[data-progress]'))$('[data-progress]').textContent=Math.round(f*100)+'%'
  }
  try{
   if(typeof Worker==='undefined'){done(impute(cohort,options,progress));return}
   worker=new Worker(new URL('./mi-worker.mjs?v=75c45309f7193f',import.meta.url),{type:'module'})
   worker.onmessage=({data:x})=>{if(x.error)reject(Error(x.error));else if(x.result)done(x.result);else progress(x.progress)}
   worker.onerror=e=>reject(Error(e.message||t('请重新载入计算组件。','Reload the imputation worker.')))
   worker.postMessage({cohort,options,lang})
  }catch(e){reject(e)}
 }
 async function clinical(){
  const data=d
  const c=await makeCohort(toCSV(data.rows),'ResearchLab · '+data.name,'file')
  if(!root.isConnected||data!==d)return
  c.fields.forEach((f,i)=>{
    const a=data.fields[i]
    f.role=['x','id','y','w','post','time'].includes(a.role)?a.role:'ignore'
    f.categorical=a.kind==='category'
  })
  c.ack=false;c.lineage={name:'ResearchLab.harmonize/1',sources:data.flow,csv_sha256:data.hash}
  setCohort(c);sendTo('clinic',{fabric:true})
 }

 function optionsFile(){return JSON.stringify({format:'ResearchLab.MI/1',hash:d.hash,settings:o},null,2)}
 function pack(include,miOnly=false){
  const files=miOnly?{}:auditFiles(d,tables,include)
  if(r){
    Object.assign(files,miFiles(d,r,include))
    files['MI-settings.json']=optionsFile()
    if(choice.key)try{files['imputation/pooled.json']=JSON.stringify(combine(d,r,choice.key,choice.exposure,choice.adjust),null,2)}catch{}
  }
  if(mask)files['imputation/masking.csv']=rowsFile(mask.summary)
  if(fig)Object.assign(files,artPackage(fig))
  save(include?'Cohort-data.zip':'Cohort-audit.zip',zip(files),'application/zip')
 }
 const open=as=>{loader=as;$(as==='mi'||as==='map'?'[data-recipe]':'[data-import]').click()}
 async function handleFile(file){
  ok(file.size<5e6,'请选择 5 MB 内的 JSON。','Please choose JSON under 5 MB.')
  const data=await file.text()
  if(loader==='map'){
   plan=importPlan(data,tables,allow);tables.forEach((s,i)=>s.config.name=plan.profiles[i].name)
   invalidate();index=0;render()
  }else{
   const spec=JSON.parse(data),z=spec.settings
   ok(spec.format==='ResearchLab.MI/1'&&spec.hash===d.hash&&['pmm','hybrid','forest'].includes(z.method)&&['analysis','predict'].includes(z.mode)&&[z.keys,z.targets].every(a=>Array.isArray(a)&&a.every(k=>d.fields.some(f=>f.key===k)))&&typeof z.deltas==='object'&&z.deltas&&typeof z.holdout==='string','参数文件与数据不匹配。','Settings do not match this cohort.')
   const next=miDefaults(d)
   for(const k of Object.keys(next))if(Object.hasOwn(z,k))next[k]=z[k]
   o=next;clearResult();refresh()
  }
 }
 root.onchange=async e=>{
  const el=e.target,k=el.name,val=el.type==='checkbox'?el.checked:el.value
  try{
   if(el.hasAttribute('data-import')){
    const files=Array.from(el.files);el.value='';if(!files.length)return
    const a=loader==='append'?tables.slice():[]
    return load(async()=>{
     ok(files.length+a.length<=32,'最多 32 个中心。','At most 32 centres.')
     for(const file of files)a.push(await tabFile(file,a.length))
     const next=propose(a)
     if(loader==='append'){
      const old=new Set(plan.fields.map(q=>q.key))
      next.profiles.splice(0,tables.length,...plan.profiles)
      next.fields=[...plan.fields.map(q=>({...q,maps:[...q.maps,...a.slice(tables.length).map(s=>target(q.key,q.kind,q.role,[s.headers.includes(q.key)?q.key:'']).maps[0])]})),...next.fields.filter(q=>!old.has(q.key)&&q.maps.slice(0,tables.length).every(m=>!m.from))]
     }
     return [a,next]
    })
   }
   if(el.hasAttribute('data-recipe')){const file=el.files[0];el.value='';if(file)await handleFile(file);return}
   if(k==='sheet')return load(async()=>{const a=tables.slice();a[index]=await tabFile(a[index].workbook.file,index,val);return [a,propose(a)]})
   if(optionsChanged(el,v)){plot();return}
   if(k==='review'){plan.reviewed=val;$('[data-act=align]').disabled=!val;return}
   if(k==='ready'){ready=val;$('[data-act=download]').disabled=!val;return}
   if(k==='split'){split=val;$('[data-act=split]').disabled=!val;return}
   if(k==='allow'){allow=val;return}
   if(k==='extra'){extra=val;refresh();return}
   if(k==='siteOffset'){offset=+val;plot();return}
   if(k==='fieldStart'){fieldStart=+val;plot();return}
   if(k==='traceKey'){shown=+val;plot();return}
   if(k.startsWith('pool_')||k.startsWith('adj_')||k==='pooled_set'){
    if(k==='pool_key'){choice.key=val;choice.exposure='';choice.adjust=[]}
    if(k==='pool_exp'){choice.exposure=val;choice.adjust=[]}
    if(k==='pooled_set')choice.set=+val
    if(k.startsWith('adj_')){const f=d.fields[+k.slice(4)].key;choice.adjust=val?[...choice.adjust,f]:choice.adjust.filter(a=>a!==f)}
    refresh();return
   }
   const list=/^(targets|keys|deltas)_(\d+)$/.exec(k)
   if(k.startsWith('mi_')||list){
    if(list){
     const what=list[1],key=d.fields[+list[2]].key
     if(what==='deltas')o.deltas[key]=val
     else o[what]=val?unique([...o[what],key]):o[what].filter(a=>a!==key)
    }else{
     const key=k.slice(3);o[key]=key==='within'?val==='1':val
     if(o.holdout){o.within=false;o.outcome=false}
     if(o.mode==='predict')o.outcome=false
    }
    clearResult();refresh();return
   }
   const j=/^([fm])_(\d+)_(\w+)$/.exec(k)
   if(j){
    const f=plan.fields[+j[2]],m=f.maps[index],p=j[1]==='m'?m:f,name=j[3]
    p[name]=val
    if(name==='from')m.status=val?'match':'unavailable'
    if(name==='status'&&val==='unavailable')m.from=''
    if(name==='rule'&&val!=='same'){
      m.status='convert'
      const [a,b]=units[val]
      if(b){m.unit=a;f.unit=b}
    }
    if(name==='rule'&&val==='same')m.unit=''
    if(name==='codes'&&val||name==='comma'&&val)m.status='convert'
   }else if(k.startsWith('s_')){
    const name=k.slice(2);plan.profiles[index][name]=val
    if(name==='name')tables[index].config.name=val
    if(['key','time','index'].includes(name)&&val){
     for(const f of plan.fields)if(f.maps[index].from===val){
      f.maps[index].from='';f.maps[index].status='unavailable'
      if(f.maps.every(q=>!q.from))f.enabled=false
     }
    }
   }else if(k.startsWith('p_'))plan[k.slice(2)]=val
   else return
   invalidate();refresh()
  }catch(e){error=e.message;fail(e);refresh()}
 }
 const sourceName=()=>d?sourceCredit(d):'ResearchLab'
 useButtons(root,ctx,{
  ...artButtons(ctx,()=>fig,()=>diag?'MI-diagnostics':'Cohort-availability',sourceName),
  load:()=>open('source'),append:()=>open('append'),active:()=>load(async()=>{const a=activeCohort();return loadSeed(a.text,a.name,Object.fromEntries(a.fields.map(f=>[f.key,f.role])),!!a.lineage)}),
  split:()=>load(splitTable),multi3:()=>pickDemo('multi3'),heart4:()=>pickDemo('heart4'),
  site:e=>{index=+e.dataset.i;refresh()},
  addField:()=>{plan.fields.push(target('variable_'+(plan.fields.length+1),'number','x',tables.map(()=>'')));invalidate();refresh();const node=$('[data-act=addField]')?.closest('details')?.querySelector('.ch-rail');if(node)node.scrollTop=node.scrollHeight},
  allOff:()=>{plan.fields.forEach(f=>f.enabled=false);invalidate();refresh()},
  clear:()=>{invalidate();tables=[];plan=null;linked=false;memory=null;render()},
  align:async()=>{try{await harmonise()}catch(e){error=e.message;refresh();seek('[data-error]');fail(e)}},
  mapSave:()=>save('Cohort-mapping.json',planFile(tables,plan),'application/json'),mapOpen:()=>open('map'),
  miOpen:()=>open('mi'),miSave:()=>save('MI-settings.json',optionsFile(),'application/json'),
  demoCSV:()=>save('Cohort-sources.zip',zip({...Object.fromEntries(tables.map((s,i)=>['site-'+(i+1)+'.csv',s.originalText??toCSV(s.rows)])),'sources.txt':(d?sourceCredit(d):plan.title)+'\n'+tables.map(s=>s.config.name).join('\n')}),'application/zip'),
  qualityView:()=>{diag=false;v={};shown=0;plot()},diagnosisView:()=>{diag=true;v={};shown=0;plot()},
  audit:()=>pack(false),download:()=>{if(ready)pack(true)},diagnostic:()=>pack(false,true),
  observed:()=>save('Cohort-aligned.csv',toCSV(d.rows),'text/csv;charset=utf-8'),
  one:()=>save('MI-'+(choice.set+1)+'.csv',toCSV(r.sets[choice.set]),'text/csv;charset=utf-8'),
  qualityXlsx:()=>save('Cohort-QC.xlsx',workbookFile({Flow:records(d.flow),Quality:records(d.qc.map(({counts,...a})=>({...a,...Object.fromEntries(Object.keys(reasons()).map(k=>['n_'+k,counts[k]||0]))}))),Imputations:records(r?.summary),Masking:records(mask?.summary),Chains:records(r?.trace)}),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
  maskCsv:()=>save('Masking.csv',rowsFile(mask.summary),'text/csv;charset=utf-8'),
  clinical,gotoMi:()=>seek('[data-mi]'),run:()=>run(false),mask:()=>run(true),stop:()=>{stop();refresh()},
  baseline:()=>sendTo('baseline',{cohort:{...d,mi:r||null}}),baselineMi:()=>sendTo('baseline',{cohort:{...d,mi:r},imputed:true})
 })
 listenWhileMounted(root,render);listenWhileMounted(root,plot,'lab-palette')
 const leave=()=>{if(!root.isConnected||!location.hash.startsWith('#harmonize')){stop();window.removeEventListener('hashchange',leave)}}
 window.addEventListener('hashchange',leave)
 render()
 if(seed?.file)await load(async()=>{const x=await tabFile(seed.file);return [[x],propose([x])]})
 else if(seed?.text)await load(()=>loadSeed(seed.text,seed.name,seed.roles,seed.linked))
}
