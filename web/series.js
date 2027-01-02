import {t,h,field,select,items,table,save,zip,styleSheet,listenWhileMounted,useButtons} from './labkit.mjs?v=e0e05098b7eaa4'
import {cleanCSV} from './fabric-engine.mjs?v=e0e05098b7eaa4'
import {modelNames,readSeries,exampleSeries,analyseSeries,seriesTables} from './series-engine.mjs?v=e0e05098b7eaa4'
import {seriesPlate,seriesRefs} from './series-figure.mjs?v=e0e05098b7eaa4'
import {control as b,stats,sources,hint,artSection,artPackage,artButtons,optionsChanged} from './analysis-plate.mjs?v=e0e05098b7eaa4'
import {dec,pct} from './figure-reading.mjs?v=e0e05098b7eaa4'
const periodFor={month:12,quarter:4,year:1,day:7,index:1}
const defaults=(d,demo)=>{
 const x=d.keys[0],y=d.keys[1],n=d.rows.length,z=d.rows[0][x]
 const freq=/^\d{4}-\d\d$/.test(z)?'month':/^\d{4}-\d\d-\d\d$/.test(z)?'day':/^\d{4}-?Q[1-4]$/i.test(z)?'quarter':/^\d{4}$/.test(z)?'year':'index'
 const m=periodFor[freq],period=2*m+12>n?1:m
 return {demo,x,y,freq,period:String(period),h:String(demo?6:Math.min(12,Math.max(1,Math.floor(n/12)))),test:String(demo?21:Math.max(4,Math.floor(n*.25))),level:'0.9',model:'auto',metric:'mae',unit:'',title:''}
}
const rref=['UKLungDeaths · R datasets','https://stat.ethz.ch/R-manual/R-devel/library/datasets/html/UKLungDeaths.html']
const fmt=z=>dec(z,3)
export async function mount(main,ctx){
 styleSheet();styleSheet('clinical-art')
 const root=document.createElement('div')
 root.setAttribute('translate','no');root.className='lx ts-lab';main.replaceChildren(root)
 const $=s=>root.querySelector(s)
 let state=null,d=null,r=null,view={},figure=null,version=0
 const name=()=>'Series-'+d.hash.slice(0,10)
 const src=()=>state.demo?'R datasets · UKLungDeaths':state.title||'ResearchLab'
 function input(){
   const s=state,n=d.rows.length,nm=modelNames(t)
   const values=d.keys.map(k=>[k,s.demo?({total:t('合计','Total'),male:t('男性','Male'),female:t('女性','Female'),month:t('月','Month')})[k]||k:k])
   const num=(k,label,min,max)=>field(k,label,s[k],'type="number" min="'+min+'" max="'+max+'" step="1"')
   return `<section class="lx-panel">
    <div class="lx-between"><h2>${s.demo?t('英国历史月度死亡计数','Historical monthly deaths in the UK'):t('研究序列','Study series')}</h2>
    <small>n = ${n}　/　SHA-256　${d.hash.slice(0,12)}</small></div>
    ${s.demo?hint(t('1974–1979 年英国支气管炎、肺气肿及哮喘死亡计数。历史示例只用于展示滚动预测。','Monthly UK deaths from bronchitis, emphysema and asthma, 1974–1979. Historical teaching example.')):''}
    <div class="lx-grid" style="--n:4">${select('x',t('时间字段','Time'),values,s.x)}${select('y',t('观测值','Outcome'),values,s.y)}
    ${select('freq',t('时间格式','Frequency'),[['month','YYYY-MM'],['quarter','YYYY-Q1'],['year','YYYY'],['day','YYYY-MM-DD'],['index',t('连续整数','Consecutive index')]],s.freq)}
    ${num('period',t('季节周期，1 表示无','Period, 1 for none'),1,120)}</div>
    <div class="lx-grid" style="--n:4">
     ${num('test',t('末段测试期数','Holdout periods'),3,n-8)}${num('h',t('向前预测期数','Horizon'),1,60)}
     ${select('metric',t('验证期选模指标','Selection metric'),[['mae','MAE'],['rmse','RMSE']],s.metric)}
     ${select('level',t('经验区间水平','Interval level'),[['0.8','80%'],['0.9','90%'],['0.95','95%']],s.level)}
    </div>
    <div class="lx-grid" style="--n:3">${select('model',t('最终模型','Final model'),[['auto',t('按验证集自动选择','Best on validation')],...Object.entries(nm).filter(([k])=>+s.period>1||!['season','adjusted'].includes(k))],s.model)}
     ${s.demo?'':field('title',t('序列名称','Study label'),s.title,'maxlength="36"')+field('unit',t('数值单位','Outcome unit'),s.unit,'maxlength="24"')}</div>
    <small>${t('按时间升序处理。拒绝重复、缺口或缺失观测。首个训练窗至少 8 期且覆盖两个完整周期，验证与测试窗各须至少有预测期数加 2 期。','Rows are sorted chronologically. Duplicates, gaps and missing values are rejected. Initial training uses at least 8 observations and two complete periods. Each evaluation window needs at least the horizon plus two periods.')}</small>
    <div class="lx-controls">${b('run',t('滚动回测并预测','Backtest and forecast'),true)}${b('reset',t('恢复推荐设置','Reset defaults'))}</div>
   </section>`
 }
 function render(){
   root.innerHTML=`<div class="lx-head"><div><div class="lx-kicker">RESEARCHLAB　/　TIME SERIES</div>
   <h1>${t('时间序列与预测','Time series & forecasting')}</h1>
   <p>${t('按过去信息进行预测，比较基准方法和趋势模型的回测误差。','Compare baselines and time trends with forecasts based only on earlier observations.')}</p>
   </div><a href="#clinic">${t('重复个体测量分析','Repeated measures')} →</a></div>
   <div class="lx-controls">${b('demo',t('月度示例 · 72 期','Monthly example · 72 points'))}${b('upload',t('导入单序列','Import a series')+' ↑',true)}
   <input id="ts-file" type="file" accept=".csv,.tsv,.txt" hidden><a download href="${new URL('./samples/uk-deaths.zip',import.meta.url).href}">${t('下载示例与来源','Example and source')} ↓</a></div>
   <p class="lx-note">${t('UTF-8 CSV 或 TSV，16–6000 期，每个时间点一行。若同一个体有多次随访，请优先使用临床板块的纵向分析。','UTF-8 CSV or TSV with 16–6,000 regular points, one row per time point. For individual follow-up use clinical longitudinal models.')}</p>
   ${d?input():''}<div data-output></div>
   <section class="lx-panel"><h3>${t('估计与限制','Estimation & caveats')}</h3>
    <p>${t('候选包括末值、带漂移随机游走、线性趋势、季节末值、趋势加季节固定效应与 Holt 双指数平滑。Holt 每个训练窗内用一步误差平方和选择平滑参数。','Candidates include naïve, drift, linear trend, seasonal naïve, trend with seasonal fixed effects and Holt smoothing. Each Holt fit selects weights by training one-step squared errors.')}</p>
    <p>${t('扩展窗逐期更新。所有方法共享能够完整评价全部步长的起点。选择阶段预测不跨入测试期。最多保留每段最近 180 个起点。预测误差为观测值减预测值。MASE 以初始训练段同季节间隔绝对差的均值缩放。','Expanding windows update one period at a time. All methods use common origins with complete targets. Validation forecasts never cross into testing. At most 180 recent origins are retained per segment. Errors are observed minus predicted. MASE scales by mean absolute seasonal differences in the initial training window.')}</p>
    <p>${t('各步用验证绝对误差的向上取整秩 ceil((n+1) × 水平) 构造对称经验带，秩超出样本量时不绘制。按时间相邻的残差存在依赖，不能保证未来覆盖率。对计数和比例也不强行截断负预测或越界区间。','Bands use the absolute validation error of rank ceil((n+1) × level) per horizon, when available. Serial dependence precludes guaranteed future coverage. Negative forecasts and out-of-range intervals are retained for review.')}</p>
    ${sources([rref,...seriesRefs])}</section>`
   if(r)output()
 }
 function paint(){
    if(!r||!$('[data-art]'))return
    const lang=view.language==='auto'||!view.language?t('zh','en'):view.language
    if(r.opts.demo)r.opts.unit=lang==='en'?'Deaths':'死亡人数'
    figure=seriesPlate(r,view)
    $('[data-art]').innerHTML=artSection(figure,view)
 }
 function output(){
   const m=r.summary,names=modelNames(t),f=r.scores.find(q=>m.which===q.name)
   const uncertainty=m.coverage==null
   const metric=m.metric.toUpperCase()
   const bad=r.y.every(x=>x>=0)&&r.horizon.some(a=>a.forecast<0||a.lo!=null&&a.lo<0)
   const cols=[t('模型','Model'),t('验证','Validation')+' MAE',t('验证','Validation')+' RMSE',t('测试','Test')+' MAE',t('测试','Test')+' RMSE','MASE',t('平均误差','Mean error')]
   $('[data-output]').innerHTML=`<section class="lx-panel">${stats([[t('选定模型','Model'),names[m.which]],[t('验证起点','Validation origins'),m.origins.validation],[t('测试起点','Test origins'),m.origins.test],[t('测试','Test')+' '+metric,fmt(f.test[m.metric])]])}
    <div class="ts-track" aria-hidden="true">${[m.init,m.split-m.init,m.num,m.h].map((z,i)=>'<span style="flex:'+z+'"></span>').join('')}</div>
    <div class="ts-dates">${[[t('初始训练','Initial training'),0,m.init-1],[t('验证选模','Validation'),m.init,m.split-1],[t('末段测试','Testing'),m.split,m.n-1],[t('未来外推','Future'),m.n,m.n+m.h-1]].map(([label,a,z])=>'<span><strong>'+label+'</strong> '+r.labels[a]+' – '+r.labels[z]+'</span>').join('')}</div>
    ${m.dataSorted?hint(t('已按时间重新排序，导出表保留原始数据行号。','Sorted by time. Exported records retain source row numbers.')):''}
    ${uncertainty?hint(t('当前验证起点不足以估计所选区间水平。','Not enough validation origins for this interval level.'),true):''}
    ${bad?hint(t('模型可能给出负预测或负区间下限，请核对观测值尺度。','Check negative predictions or interval bounds against the outcome scale.'),true):''}
    <div class="lx-controls">${b('pack',t('下载回测及图版','Backtest & figure ZIP')+' ↓',true)}${b('forecast',t('下载预测表','Forecast CSV')+' ↓')}</div>
    </section><div data-art></div>
    <section class="lx-panel"><h2>${t('相同起点的模型比较','Performance at common origins')}</h2>
    ${table(cols,r.scores.map(q=>[(q.name===m.which?'●  ':'')+names[q.name],...['mae','rmse'].map(k=>fmt(q.valid[k])),...['mae','rmse','mase','bias'].map(k=>fmt(q.test[k]))]))}
    <small>${t('按验证指标排序，圆点标出选定模型。MASE 分母为零时不计算。','Sorted by validation error. A dot marks the selected model. MASE is omitted for a zero scaling denominator.')}</small></section>
    <section class="lx-panel"><h2>${t('全数据重拟合后的外推','Forecasts after refitting')}</h2>
    ${table([t('时间','Time'),t('预测','Forecast'),t('区间下限','Lower'),t('区间上限','Upper'),t('测试 MAE','Test MAE'),t('测试覆盖','Test coverage')],r.horizon.map(q=>[q.time,fmt(q.forecast),fmt(q.lo),fmt(q.hi),fmt(q.mae),pct(q.coverage)]))}
    <small>${t('误差和覆盖率来自相同步长的历史测试，未来观察尚未纳入。','Error and coverage use historical testing at matching horizons. Future observations are not available.')}</small></section>`
   paint()
 }
 function clear(){r=figure=null;if($('[data-output]'))$('[data-output]').replaceChildren()}
 async function load(file=null){
   const id=++version
   if(file&&file.size>4e6)throw Error(t('文件上限 4 MB。','Maximum file size 4 MB.'))
   const next=await readSeries(file?new TextDecoder('utf8',{fatal:true}).decode(await file.arrayBuffer()):await exampleSeries())
   if(!root.isConnected||id!==version)return
   clear();d=next;state=defaults(d,!file);view={};render();if(!file)run()
 }
 function run(){
   clear();r=analyseSeries(d,state);output()
   globalThis.LabAudit?.record?.('series/run',{},{rows:d.rows.length,method:r.summary.which,n:r.held.length})
 }
 const pack=()=>{
   const files=Object.fromEntries(Object.entries(seriesTables(r)).map(([k,v])=>[k,cleanCSV(v)]))
   save(name()+'.zip',zip({...files,...artPackage(figure),'settings.json':JSON.stringify({config:state,summary:r.summary,source:src(),references:r.opts.demo?[rref,...seriesRefs]:seriesRefs},null,2)}),'application/zip')
 }
 const update=el=>{
   if(state&&Object.hasOwn(state,el.name)){state[el.name]=el.value;clear()}
 }
 root.oninput=e=>{if(e.target.tagName==='INPUT')update(e.target)}
 root.onchange=async e=>{
   const x=e.target
   try{
     if(x.id==='ts-file'&&x.files[0]){const f=x.files[0];x.value='';return await load(f)}
     if(optionsChanged(x,view)){paint();return}
     update(x)
     if(x.name==='freq')state.period=String(periodFor[x.value])
     if(['period','freq'].includes(x.name)){
       if(+state.period<=1&&['adjusted','season'].includes(state.model))state.model='auto'
       $('[name="period"]').value=state.period
       $('[name="model"]').innerHTML=items([['auto',t('按验证集自动选择','Best on validation')],...Object.entries(modelNames(t)).filter(([k])=>+state.period>1||!['season','adjusted'].includes(k))],state.model)
     }
   }catch(err){ctx.warn(err.message)}
 }
 useButtons(root,ctx,{...artButtons(ctx,()=>figure,name,src),demo:()=>load(),upload:()=>$('#ts-file').click(),reset:()=>{clear();state=defaults(d,state.demo);render()},run:()=>ctx.work(t('按时间滚动验证','Running chronological backtests'),run),
   pack,forecast:()=>save(name()+'-forecast.csv',cleanCSV(seriesTables(r)['future.csv']),'text/csv;charset=utf-8')})
 listenWhileMounted(root,render);listenWhileMounted(root,paint,'lab-palette');render();await load()
}
