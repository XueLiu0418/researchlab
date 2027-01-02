import {t,h,table,save,zip,csv,items,select,styleSheet,listenWhileMounted,useButtons} from './labkit.mjs?v=e268544052fa96'
import {prepare,methods,example,analysis} from './r-analysis.mjs?v=e268544052fa96'
import {runTemplate,closeR} from './r-runtime.mjs?v=e268544052fa96'
let key='welch',input=null,mapping=[],source='',groups=[],run,demonstration=true
const fallback={glm:[1,3],fisher:[0,3],paired:[1,2],lm:[1,2],pearson:[1,2],spearman:[1,2]}
const button=(name,label,css='')=>`<button type="button" class="${css}" data-act="${name}">${label}</button>`
function reset(){
 const heads=input?.heads||[]
 mapping=methods()[key][1].map((s,i)=>heads[(demonstration?fallback[key]?.[i]:null)??i+Number(demonstration&&['meta','iv'].includes(key))]||'')
 groups=heads.map((s,i)=>demonstration&&i&&/^[AB]\d+$/.test(s)?s[0]:'')
 run=null
}
async function demo(){
 let raw=example(key)
 if(key==='meta'){
   const r=await fetch(new URL('./samples/meta_binary.csv',import.meta.url))
   if(!r.ok)throw Error('Demo unavailable')
   raw=await r.text()
 }
 input=prepare(raw);demonstration=true;reset()
}
function resultPackage(){
 const {spec,text,results}=run
 save('R-'+key+'.zip',zip({'analysis.R':spec.script+'\nprint(sessionInfo())\n','input.csv':spec.csv,'result.txt':text,'all_results.csv':results,'column_mapping.csv':csv([['code','input','group'],...spec.columns]),'feature_mapping.csv':spec.ids.length?csv([['code','feature'],...spec.ids]):null,'run.json':JSON.stringify({source:demonstration?key==='meta'?'metadat: dat.egger2001 (16 studies)':'Synthetic training data':source,title:spec.title,complete:spec.n,omitted:spec.omitted,engine:spec.engine,created:run.at},null,2)}),'application/zip')
}
export async function mount(main,ctx){
 styleSheet()
 main.innerHTML='<div class="lx rs" translate="no"></div>'
 const el=main.firstElementChild
 if(!input)await demo()
 function render(){
  const choices=methods(),[name,labels,_,engine='base']=choices[key],mat=!labels.length
  const {heads,records}=input,asOptions=[['','—'],...heads.map(v=>[v,v])]
  const state=demonstration?key==='meta'?'metadat · dat.egger2001':t('模拟示例','Synthetic example'):source
  const sources=mat?`<p class="lx-note">${t('首列为唯一特征 ID。每一列代表一个独立样本。比较 B − A，使用 BH 多重校正。','Use unique feature IDs in column one and independent samples in the remaining columns. Contrast B − A with BH adjustment.')}</p>
   <div class="rs-groups lx-grid">${heads.slice(1).map((v,i)=>select('group-'+(i+1),v,[['',t('忽略','Ignore')],['A','A'],['B','B']],groups[i+1])).join('')}</div>`:
   `<div class="lx-grid">${labels.map((l,i)=>select('x-'+i,l,asOptions,mapping[i])).join('')}</div>`
  el.innerHTML=`<a href="#home">← ${t('工具库','All tools')}</a><header class="lx-head"><div><div class="lx-kicker">R · WEBASSEMBLY</div><h1>${t('R 统计复算','R cross-checks')}</h1><p class="lx-note">${t('在此标签页独立计算，导出数值输入、字段对照和可复算的 R 脚本。','Run here and save the numeric input, field mappings and an R script for independent checks.')}</p></div><div class="lx-controls">${button('close',t('释放 R 内存','Release R memory'))}</div></header>
  <div class="rs-grid"><div>
  <section class="lx-panel"><span class="lx-kicker">01 · ${t('分析方法','Method')}</span>
  ${select('method',t('选择分析','Select analysis'),Object.entries(choices).map(([k,v])=>[k,v[0]]),key)}
  <div class="lx-controls"><span class="lx-chip">${engine==='base'?'R 4.6 · stats':engine}</span><a href="https://docs.r-wasm.org/webr/latest/" target="_blank" rel="noopener noreferrer">webR</a></div>
  <p class="lx-note">${key==='meta'?t('每项研究占一行，事件组在前。REML、Knapp–Hartung 区间、零格校正与逐一排除。请检查被剔除的双零研究。','One study per row. REML, Knapp–Hartung intervals, continuity correction and leave-one-out results. Check excluded double-zero studies.'):key==='iv'?t('yi 输入原始效应尺度，比例类请先取对数。vi 是方差。','Provide yi on the analysis scale (log for ratio measures) and vi as variance.'):mat?t('用于已整理的独立样本表达矩阵。存在批次、配对或重复测量时，需另行指定设计矩阵。','For independent samples. Batches, pairing and repeated measures require a custom design matrix.'):t('仅使用完整观测，导出时显示被排除的行数。请结合研究设计核对模型假设。','Only complete observations enter the calculation. Review omissions and assumptions before use.')}</p></section>
  <section class="lx-panel"><span class="lx-kicker">02 · ${t('输入和映射','Input & mapping')}</span><div class="lx-between"><b>${h(state)}</b><small>${records.length} × ${heads.length}</small></div>
  <div class="lx-controls"><label class="lx-button">${t('导入 CSV / TSV','Read CSV / TSV')}<input type="file" accept=".csv,.tsv,.txt" hidden name="input"></label>${button('demo',t('载入示例','Use example'))}</div>
  ${sources}
  <div class="lx-controls">${button('calculate',t('在浏览器运行 R','Run R in browser'),'lx-primary')}${button('preview',t('查看脚本','Inspect script'))}</div>
  <p class="lx-note">${t('计算组件在首次运行时下载，请保持网页打开。只能执行内置模板。','Runtime files load on first use. Keep this page open. Only built-in templates are run.')}</p></section></div>
  <div><section class="lx-panel"><div class="lx-between"><span class="lx-kicker">03 · ${t('复算输出','Output')}</span>${run?button('zip',t('下载完整复算包','Download results'),'lx-primary'):''}</div>
    ${run?`<h2>${h(name)}</h2><p class="lx-note">n = ${run.spec.n} · ${t('排除','omitted')} ${run.spec.omitted} · ${h(state)}</p>
    <pre class="rs-result">${h(run.text)}</pre>${run.spec.ids.length?`<p class="lx-info">${t('f1 等代码对应下表特征。完整结果与 ID 映射均在复算包内。','Codes such as f1 identify features. The archive includes the complete table and key.')}</p>${table(['ID',t('特征','Feature')],run.spec.ids.slice(0,10))}`:''}`:`<div class="rs-empty"><strong>${h(name)}</strong><p>${t('核对左侧变量与下方预览后运行。','Check the variables and table preview before running.')}</p></div>`}
    <details class="rs-code"><summary>${t('R 脚本','R script')}</summary><pre></pre></details></section>
  <section class="lx-panel"><div class="lx-between"><h2>${t('数据预览','Preview')}</h2><small>${t('前 8 行，最多显示 12 列','First 8 rows and 12 columns')}</small></div>${table(heads.slice(0,12),records.slice(0,8).map(a=>heads.slice(0,12).map(v=>a[v])))}</section>
  <div class="lx-controls"><a href="#review">${t('系统综述与 Meta','Review workspace')}</a><a href="#rnaseq">${t('转录组','Transcriptomics')}</a><a href="#open/stats">${t('统计分析','Statistics')}</a></div></div></div>`
  const details=el.querySelector('details')
  if(run)details.querySelector('pre').textContent=run.spec.script
  details.ontoggle=()=>{if(details.open)try{details.querySelector('pre').textContent=analysis(input,key,mapping,groups).script}catch(e){details.querySelector('pre').textContent=e.message}}
 }
 el.onchange=async ev=>{
   const v=ev.target
   try{
    if(v.name==='input'){
     const f=v.files[0];if(!f)return
     if(f.size>22000000)throw Error(t('请选择小于 22 MB 的文件。','Please use a file below 22 MB.'))
     input=prepare(await f.text());demonstration=false;source=f.name;reset()
    }else if(v.name==='method'){key=v.value;if(demonstration)await demo();else reset()}
    else if(v.name.startsWith('x-')){mapping[+v.name.slice(2)]=v.value;run=null}
    else if(v.name.startsWith('group-')){groups[+v.name.slice(6)]=v.value;run=null}
    render()
   }catch(e){ctx.warn(e.message)}
 }
 useButtons(el,ctx,{
   demo:async()=>{await demo();render()},preview:()=>el.querySelector('details').open=true,zip:resultPackage,
   calculate:()=>ctx.work(t('正在加载 R 并复算','Loading R and calculating'),async()=>{
     const spec=analysis(input,key,mapping,groups)
     const {text,results}=await runTemplate(spec.script,spec.csv,spec.engine)
     run={spec,text,results,at:new Date().toISOString()};render()
   }),
   close:()=>{closeR();ctx.warn(t('已释放 R 运行环境。','R runtime released.'))}
 })
 listenWhileMounted(el,render);render()
}
