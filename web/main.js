'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s)), main=$('#main');
const e=v=>String(v??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const icons={right:'M4 12h16m-6-6 6 6-6 6',left:'M20 12H4m6-6-6 6 6 6',diag:'M6 18 18 6M6 6h12v12',help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4.4 2.7c-1 .5-1.4 1-1.4 2.3m0 3h.01',upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',down:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',table:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',plus:'M4 12h16m-8-8v16',check:'m4 12 5 5L20 6',x:'M5 5l14 14M5 19 19 5',spark:'M12 3c0 6-3 9-9 9 6 0 9 3 9 9 0-6 3-9 9-9-6 0-9-3-9-9zM19 2v5m-2.5-2.5h5'};
function ic(id){return `<svg aria-hidden="true" class="ico" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="${icons[id]}"/></svg>`}
$('#helpicon').innerHTML=ic('help');
const agents={
 rna:{title:'转录组分析',summary:'差异表达、主成分分析与通路富集',sample:'GSE52778',label:'人气道平滑肌细胞',size:'63,677 个基因　8 个样本',q:'比较地塞米松处理组与对照组的配对样本，筛选差异表达基因并做通路富集',source:'https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE52778',guide:'基因在行、样本在列，首列为唯一基因编号。另上传分组表，列依次为样本名、组别、配对编号（可选）。'},
 clinical:{title:'临床预测模型',summary:'17 种在线训练算法、列线图与网页计算器',sample:'UCI Heart Disease',label:'Cleveland 心脏病数据',size:'303 条记录　12 个字段',q:'用 Logistic 回归区分有无心脏病，评估 ROC 曲线与校准表现',source:'https://archive.ics.uci.edu/dataset/45/heart+disease',guide:'一行一条记录，结局恰有两种取值。重复患者请提供去标识化编号。核对预测时点、字段单位与数据来源。'},
 stats:{title:'常规统计分析',summary:'描述统计、组间比较与相关分析',sample:'Palmer Penguins',label:'企鹅形态测量数据',size:'344 条记录　8 个字段',q:'分析企鹅鳍长和体重的相关性，给出相关系数与置信区间',source:'https://allisonhorst.github.io/palmerpenguins/',guide:'一行一个观测对象，一列一个变量。配对 t 检验的前后测值请放在同一行的两列中。'}
};
Object.assign(agents,{
 survival:{title:'生存分析',summary:'KM 曲线、Log-rank 与 Cox 回归',sample:'UCI Heart Failure',label:'心力衰竭患者随访',size:'299 条记录　13 个字段',q:'按糖尿病分组绘制生存曲线并做 Log-rank 检验',source:'https://archive.ics.uci.edu/dataset/519/heart+failure+clinical+records',guide:'每人一行，随访时间须为正数。事件用 1，删失用 0。Cox 的分类协变量请提前编码。'},
 advanced:{title:'回归与多变量分析',summary:'回归、降维、聚类与多重检验',sample:'Palmer Penguins',q:'用鳍长、喙长和喙深做多元线性回归预测体重',source:agents.stats.source,guide:'每列一个变量。回归、降维和聚类使用数值列，方差分析另选一列分类变量。'}
});
const methodNames={auto:'自动推荐方法',describe:'全表描述统计',welch:'独立两组 · Welch t 检验',mannwhitney:'独立两组 · Mann–Whitney U',kruskal:'多组比较 · Kruskal–Wallis',categorical:'分类关联 · 卡方或 Fisher',pearson:'Pearson 线性相关',spearman:'Spearman 秩相关',paired:'配对 t 检验'};
const algoNames={"logistic":"Logistic 回归","l1":"L1 Logistic 回归","elastic":"弹性网 Logistic 回归","mle":"无惩罚 Logistic 回归","probit":"Probit 回归","cloglog":"互补双对数回归","lda":"收缩线性判别分析","qda":"正则二次判别分析","gaussian":"高斯朴素贝叶斯","cart":"CART 决策树","forest":"随机森林","extra":"极端随机树","boost":"梯度提升树","ada":"AdaBoost","mlp":"多层感知机","xgb":"XGBoost","lgbm":"LightGBM","cat":"CatBoost"};
const translations={species:'物种',sex:'性别',island:'岛屿',bill_length_mm:'喙长（mm）',bill_depth_mm:'喙深（mm）',flipper_length_mm:'鳍长（mm）',body_mass_g:'体重（g）',year:'年份'};
let activePlan=null, current=null, prompt='', chosen='auto', uploads={}, notice, plotjs, seq=0;
let posterSeed=null, evidenceQueue=[],metaSeed=null;
const popup=$('#popup');
function modal(s){$('#modal').innerHTML=s;if(!popup.open)popup.showModal()}
function warn(s){const a=$('#alert');a.hidden=false;a.textContent=s;clearTimeout(notice);notice=setTimeout(()=>a.hidden=true,8000)}
function listen(q,fn,ev='click'){const el=$(q);if(el)el.addEventListener(ev,fn)}
function bind(q,fn){$$(q).forEach(el=>el.onclick=()=>fn(el))}
function busy(label){if(label)$('#alert').hidden=true;$('#busy').hidden=!label;$('#wait').textContent=label||''}
async function api(path,data,blob=false){
 const opts=data?{method:'POST',headers:{'X-Lab':'1'}}:{};
 if(path==='meta/paper'&&data instanceof FormData)data.set('palette',FigTheme.value);
 if(path==='benchmark/paper')data.palette=FigTheme.value;
 if(data instanceof FormData){
   if(/\/(?:predict|validate)$/.test(path)){
     const {prepareTableFile}=await import('/researchlab/web/sheet-in.mjs?v=e268544052fa96')
     for(const k of ['file','cal']){
       const file=data.get(k)
       if(file?.size&&file.name)data.set(k,await prepareTableFile(file))
     }
   }
   opts.body=data
 }
 else if(data){opts.headers['Content-Type']='application/json';opts.body=JSON.stringify(data)}
 const r=await fetch('/api/'+path,opts);
 if(!r.ok){const j=await r.json().catch(()=>({}));throw Error(j.error||'请求失败，请检查本机服务是否正常。')}
 const answer=await (blob?r.blob():r.json())
 if(!blob&&(data||path.startsWith('results/'))&&!/^(adjust|longitudinal|causal)\//.test(path))globalThis.LabAudit?.record?.(path,data,answer)
 return answer
}
async function work(label,fn){busy(label);try{await fn()}catch(err){warn(err.message==='Failed to fetch'?'请检查网络连接，重试加载计算组件。':err.message)}finally{busy()}}
const topicURLs=new Map([['gbd','population'],['burden','population/map'],['gbdpub','population/trends'],['tabpfn','clinic/tabpfn']])
const publicURL=x=>topicURLs.get(x)||x
function go(hash){hash=publicURL(hash);if(location.hash==='#'+hash)render();else location.hash=hash}
function option(v,l,selected){return `<option value="${e(v)}" ${String(v)===String(selected)?'selected':''}>${e(l)}</option>`}
function options(o,s){return Object.entries(o).map(([k,l])=>option(k,l,s)).join('')}
function agentOptions(s){return options({auto:'自动匹配',...Object.fromEntries(Object.entries(agents).map(([k,v])=>[k,v.title]))},s)}
function dataTable(obj){
 if(!obj?.columns?.length)return '';
 const val=x=>x==null?'—':typeof x==='number'&&Math.abs(x)>0&&Math.abs(x)<0.0001?x.toExponential(3):typeof x==='number'?Number(x.toPrecision(7)):x;
 return `<div class="scroll"><table><thead><tr>${obj.columns.map(c=>`<th>${e(c)}</th>`).join('')}</tr></thead><tbody>${obj.rows.map(row=>`<tr>${row.map(x=>`<td title="${e(x)}">${e(val(x))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}
function art(a){
 let g='',seed=536;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const dot=(x,y,r,opacity,col='currentColor')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" fill-opacity="${opacity}"/>`;
 if(a==='rna'){
   g='<path d="M3 59H273 M104 9V76M172 9V76" stroke="#a7b4dc" stroke-dasharray="4 4"/>';
   for(let i=0;i<245;i++){
     const x=(rand()+rand()-1)*124,h=Math.abs(x)*(.23+rand()*.49)+rand()*10;
     g+=dot(138+x,77-h,1.3+rand()*1.65,.48+rand()*.45,h<18||Math.abs(x)<34?'#8193c8':x<0?'#536cbb':'#314184')
   }
 }else if(a==='clinical'){
   const curve='M5 76V60H10V46H15V40H22V34H29V29H36V22H52V18H63V16H92V12H105V10H148V8H201V5H271';
   g=`<defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#5488e0" stop-opacity=".25"/><stop offset="1" stop-color="#5488e0" stop-opacity=".02"/></linearGradient></defs><path d="${curve}V76Z" fill="url(#fade)"/><path d="M5 76 271 5" stroke="#aabbd6" stroke-dasharray="5 5"/><path d="M5 76Q19 38 75 25T271 5" fill="none" stroke="#89afe3" stroke-width="1.6"/><path d="${curve}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>${dot(52,18,4,1)}`;
 }else{
    [45,28,51,34,23,40].forEach((y,i)=>{
      const x=26+i*45,w=22,h=10+rand()*5;
      g+=`<g stroke="currentColor" stroke-width="1.45"><path d="M${x} ${y-22}v44m-6-44h12m-12 44h12"/><rect x="${x-w/2}" y="${y-h}" width="${w}" height="${h*2}" rx="2" fill="${i%2?'#dccff4':'#f1ebfb'}"/><path d="M${x-w/2} ${y+2}h${w}" stroke-width="2.5"/></g>`;
      for(let j=0;j<14;j++)g+=dot(x+rand()*28-14,y+rand()*42-21,1.55,.33);
    })
 }
 return `<svg aria-hidden="true" class="art" viewBox="0 0 276 82" style="color:var(--accent)">${g}</svg>`;
}
function datasetRows(){
 return `<div class="sheet">${Object.entries(agents).filter(([a])=>a!=='advanced').map(([a,d])=>`<div class="dataset row"><div class="dicon">${plate("database")}</div><div class="name"><strong>${d.sample}</strong><small>${d.label}</small></div><div class="count">${d.size}</div><div class="actions"><a href="${d.source}" target="_blank" rel="noreferrer">来源 ${ic('diag')}</a>${a==='rna'?'<a href="/api/sample/rna_meta.csv" download>分组表</a>':''}<a href="/api/sample/${a}.csv" download>${ic('down')} ${a==='rna'?'表达矩阵':'下载 CSV'}</a><button class="text" data-demo="${a}">使用示例</button></div></div>`).join('')}</div>`;
}
function home(){
 main.innerHTML=`<section class="hero"><div class="heroleft"><h1 class="rl-title" translate="no" aria-label="ResearchLab"><img src="/researchlab/web/research-wordmark.svg" alt="ResearchLab" width="691" height="104" decoding="sync"></h1><h2>临床队列与基础研究</h2><p>从人群随访到基因表达，选择适合研究问题的分析方法。<br>导入数据或使用公开示例，生成图表与研究报告。</p>
 <div class="composer"><textarea id="prompt" maxlength="600" aria-label="研究问题" placeholder="例如，比较不同中心的基线特征，或绘制差异基因火山图…">${e(prompt)}</textarea>
 <div class="toolbar"><button id="import">${ic('upload')} <span class="truncate">${e(uploads.file?.name||'导入数据')}</span></button><select id="agent" aria-label="匹配智能体">${agentOptions(chosen)}</select>
 <button class="main" id="start">生成方案 ${ic('right')}</button></div></div><small class="localtip">未导入文件时，使用下方公开示例数据。</small></div><picture id="wave" aria-hidden="true"><img src="/researchlab/web/cohort-helix.webp" alt="" width="1448" height="1086" decoding="async" fetchpriority="high"></picture></section>
 <div data-full-shortcuts></div><aside class="lab-callout"><svg viewBox="0 0 32 32" fill="none" width="29" height="29" stroke="currentColor" stroke-width="1.55"><rect x="3" y="5" width="26" height="19" rx="3"/><path d="M8 28h16M16 24v4M5 10h23m-17 7 3 3 7-7"/></svg><div><strong>在浏览器中分析</strong><span>关闭或刷新页面会释放本页数据，离开前请导出结果。</span></div><a href="#help">算法与运行说明</a></aside>
 <section class="section"><div class="line"><h2>分析智能体</h2><small>选择智能体，从公开示例开始</small></div>
 <div class="cards">${Object.entries(agents).slice(0,3).map(([a,d])=>`<button class="card ${a}" data-agent="${a}"><div class="cardvis">${plate(a)}${art(a)}</div><h2>${a==='clinical'?'临床研究':d.title}</h2><p>${a==='clinical'?'风险预测、关联分析、因果推断与目标试验模拟':d.summary}</p><span>${uploads.file?'使用导入数据':a==='clinical'?'选择研究路径':'打开示例方案'}</span><div class="go">${ic('right')}</div></button>`).join('')}</div></section>
 <section class="section"><div class="line"><h2>专题分析</h2><a href="#tools">全部工具</a></div>${toolGrid(true)}</section><section class="section"><div class="line"><h2>公开数据集</h2><small>下载表格可查看所需格式</small></div>${datasetRows()}</section>`;
 bindCollection();
 const quick=main.querySelector('[data-full-shortcuts]')
 import('/researchlab/web/lab-launch.mjs?v=e268544052fa96').then(m=>m.launch(quick,extraRoutes)).catch(()=>{})
 listen('#prompt',ev=>prompt=ev.target.value,'input');listen('#prompt',ev=>{if(ev.key==='Enter'&&!ev.isComposing&&!ev.shiftKey){ev.preventDefault();$('#start').click()}},'keydown');
 listen('#agent',ev=>{chosen=ev.target.value},'change');listen('#import',()=>importDialog(chosen));
 listen('#start',()=>{if(!uploads.file&&!prompt.trim()&&chosen==='auto')return warn('请描述研究问题、导入数据，或选择下方智能体。');begin(chosen,prompt.trim()||(!uploads.file&&agents[chosen]?.q)||'',uploads)});
 bind('[data-agent]',el=>{const a=el.dataset.agent;if(a==='clinical')routeClinic('clinic',uploads.file,prompt);else begin(a,uploads.file?prompt:agents[a].q,uploads)});
 bind('[data-demo]',el=>{const a=el.dataset.demo;begin(a,agents[a].q,{})})
}
function importDialog(a,previous){
 modal(`<div class="line"><h2>导入研究数据</h2><button class="text" id="close" aria-label="关闭">${ic('x')}</button></div>
 <div class="stack space"><label class="field">分析智能体<select id="pick">${agentOptions(a)}</select></label><div class="hint" id="guide"></div>
 <label class="field"><span id="type">数据表</span><input id="file" type="file" accept=".csv,.tsv,.txt,.xlsx"></label>
 <label class="field" id="metabox">样本分组表<input id="meta" type="file" accept=".csv,.tsv,.txt,.xlsx"></label>
 <small>支持 CSV、TSV、TXT 和可选工作表的 XLSX，合计不超过 100 MB。请核对列名并去除身份信息。结果和模型仅保留在本页，关闭前请导出。</small>
 <div class="line"><button class="text" id="clear">移除已选文件</button><button class="main" id="attach">读取并生成方案 ${ic('right')}</button></div><small class="danger" id="error"></small></div>`);
 const update=()=>{const a=$('#pick').value;$('#guide').textContent=agents[a]?.guide||'根据问题自动匹配。转录组请手动选择智能体，并导入两张表。';$('#metabox').hidden=a!=='rna';$('#type').textContent=a==='rna'?'表达矩阵':'数据表'};
 update();listen('#pick',update,'change');listen('#close',()=>popup.close());
 listen('#clear',()=>{uploads={};popup.close();go('home')});
 listen('#attach',async()=>{const a=$('#pick').value,f=$('#file').files[0],m=$('#meta').files[0];
 if(!f||(a==='rna'&&!m)){ $('#error').textContent='请先选择所需表格。';return }
 if(f.size+(a==='rna'?m.size:0)>100*1024**2){$('#error').textContent=LabLang.t('文件合计超过 100 MB。');return}
 const error=$('#error'),btn=$('#attach')
 error.textContent='';btn.disabled=true
 try{
   const {prepareTableFile}=await import('/researchlab/web/sheet-in.mjs?v=e268544052fa96')
   const file=await prepareTableFile(f)
   const meta=a==='rna'?await prepareTableFile(m):null
   if(!error.isConnected||!popup.open)return
   if(file.size+(meta?.size||0)>100*1024**2)throw Error(LabLang.t('转换后表格合计超过 100 MB，请在预览中减少列数。'))
   chosen=a;uploads={file,meta};popup.close()
 }catch(err){error.textContent=err.message;return}
 finally{btn.disabled=false}
 if(!location.hash||location.hash==='#home')home();
 begin(a,previous?.question||prompt,uploads,previous)
 })
}
async function routeClinic(name,file,question){
 if(file){const {sendTo}=await import('/researchlab/web/handoffs.mjs?v=e268544052fa96');sendTo(name,{file,question},false)}go(name)
}
async function begin(a,q,files,prior=null){
 if(a==='auto'){
   if(/(?:GEO|转录组).{0,10}(?:复算|跨环境|基准)|GEO (?:benchmark|cross.?check)/i.test(q))return go('geo/reproduce');
   if(/GSE(?:45827|60450|52778)\b/i.test(q)&&!files.file&&!/路线|摘要图|投稿|海报|abstract|roadmap|poster/i.test(q))return go('geo/'+q.match(/GSE(?:45827|60450|52778)\b/i)[0].toUpperCase());
   const wanted=/投稿适配|期刊适配|期刊格式|调整.{0,6}期刊|投稿期刊|论文排版|投稿格式|图稿适配|作者指南|按期刊|投稿信|审稿回复|journal (?:format|preparation)|submission (?:format|package)|cover letter/i.test(q)?'submission':/图形摘要|技术路线|技术路径|研究流程图|路线图|图文摘要|摘要图|可视化摘要|study roadmap|roadmap|visual abstract|graphical abstract|workflow diagram/i.test(q)?'roadmap':/基线(?:特征|表|资料)|table\s*(?:1|one)\b|baseline (?:table|characteristics)/i.test(q)?'baseline':null;
   const route=extraRoutes.find(x=>wanted?x[0]===wanted:x[3].test(q));
   if(route?.[0]==='models'){const {sendTo}=await import('/researchlab/web/handoffs.mjs?v=e268544052fa96');sendTo('models',{file:files.file,question:q},false);return go('models/validate')}
   if(route?.[0]==='network'){const {sendTo}=await import('/researchlab/web/handoffs.mjs?v=e268544052fa96');sendTo('network',{file:files.file,question:q},false);return go(/毒理|药物警戒|自发报告|毒性|不良事件|不良反应|报告比值比|toxicolog|pharmacovigila|adverse.event|openfda/i.test(q)?'network/safety':'network')}
   if(route&&['biofig','cellfig','proteome','baseline','harmonize','roadmap','submission','workspace','gbd','gbdpub','burden'].includes(route[0])){const {sendTo}=await import('/researchlab/web/handoffs.mjs?v=e268544052fa96');return sendTo(route[0],{file:files.file,question:q})}
   if(route){if(['tabpfn','clinic','causal','forest','causalml','trial','benchmark','clpm','growth','trajectory','kmeans'].includes(route[0]))return routeClinic(route[0],files.file,q);go(route[0]);return}
 }
 if(a==='auto'&&files.file&&/表达谱|转录组|基因|rna|火山图/i.test(q)&&!files.meta)return importDialog('rna');
 if(a==='rna'&&files.file&&!files.meta)return importDialog('rna');
 await work('正在检查字段和数据质量',async()=>{
   const form=new FormData();form.append('agent',a);form.append('question',q);
   for(const k of ['file','meta'])if(files[k])form.append(k,files[k]);
   if(files.lineage)form.append('lineage',JSON.stringify(files.lineage));
   const plan=await api('plan',form);
   if(!plan.demo)window.LabLang.protect([...plan.profile.columns.map(x=>x.name),...plan.profile.groups]);
   if(prior){
     if(plan.hashes.file!==prior.hashes.file||plan.hashes.meta!==prior.hashes.meta)throw Error('输入文件与历史记录的校验值不同。请从工作台重新分析新数据。')
     plan.params=prior.params;plan.why='已恢复原参数及输入校验值'
   }
   activePlan=plan;go('plan')
 })
}

const back=()=>`<div class="bar"><a href="#home">${ic('left')} 返回工作台</a></div>`;
function field(k,label,vals,v,cls=''){return `<label class="field ${cls}">${e(label)}<select name="${k}">${Array.isArray(vals)?vals.map(c=>option(c,c,v)).join(''):options(vals,v)}</select></label>`}
function number(k,l,v,min,max,step='any'){return `<label class="field">${l}<input required type="number" name="${k}" step="${step}" min="${min}" max="${max}" value="${e(v)}"></label>`}
function fields(d){
 const {agent:a,params:p,profile:f}=d;const cols=f.columns.map(x=>x.name), list=Object.fromEntries(cols.map(x=>[x,(d.demo&&translations[x])?translations[x]+' · '+x:x]));
 if(['survival','advanced'].includes(a))return extraFields(d,list);
 if(a==='rna')return `<div class="fields">${field('scale','输入尺度',{counts:'原始整数计数',log2:'已标准化 log₂ 表达量'},p.scale)}${field('paired','研究设计',{true:'配对样本',false:'独立样本'},p.paired)}${field('reference','参照组',f.groups,p.reference)}${field('contrast','比较组',f.groups,p.contrast)}${number('fdr','FDR 上限',p.fdr,0.0000000001,1)}${number('lfc','|log₂FC| 下限',p.lfc,0,100)}</div>`;
 if(a==='stats')return `<div class="fields">${field('method','分析方法',methodNames,p.method,'full')}${field('x','变量 X / 分组列',list,p.x,'var')}${field('y','变量 Y / 观测值',list,p.y,'var')}</div><div class="muted" id="explain"></div>`;
 return `<div class="fields">${field('target','结局变量',f.columns.filter(c=>c.unique===2).map(c=>c.name),p.target)}${field('positive','阳性取值',[],p.positive)}${field('id','患者标识列',{'':'每行对应不同患者',...list},p.id)}${field('algorithm','训练算法',Object.fromEntries(Object.entries(algoNames).filter(([k])=>k!=='cat')),p.algorithm)}</div>
 <div class="line"><strong>预测变量 <span id="num" class="muted"></span></strong><div><button type="button" class="text" id="selectAll">全选可见</button><button type="button" class="text" id="none">清空</button></div></div>
 <div class="checklist">${cols.map((c,i)=>`<label class="check"><input type="checkbox" name="features" value="${e(c)}" ${p.features.includes(c)?'checked':''}>${e(c)}</label>`).join('')}</div>
 <details class="space"><summary>验证与分类阈值</summary><div class="fields">${number('test_size','内部留出比例',p.test_size,.15,.4)}${number('threshold','阳性概率阈值',p.threshold,.0001,.9999)}${number('seed','划分随机种子',p.seed,0,2147483647,1)}</div></details>
 <div class="warning space">${d.demo?'示例在运动试验后区分同期有无心脏病，未做外部验证。':'请在去标识后使用。模型仅做内部评估，请自行核对时间先后及单位，不用于直接诊疗。'}</div>
 ${d.demo?'':'<label class="check space"><input type="checkbox" required id="reviewed">已核对患者标识、阳性定义，且所选变量在预测时点均已知。</label>'}`
}
function initFields(d){
 const input=k=>$('#setup').elements.namedItem(k);
 if(['survival','advanced'].includes(d.agent))return initExtra(d);
 if(d.agent==='stats'){
   const update=()=>{const m=input('method').value;$$('.var').forEach(v=>v.hidden=m==='describe');
   $('#explain').textContent=({describe:'逐列汇总分布与缺失情况，覆盖全部字段。',categorical:'两列均作为分类变量。按列联表频数选择卡方或精确检验。',paired:'每行一对数值。两列顺序决定差值方向。',pearson:'两个数值型变量，检验线性相关。',spearman:'两个数值型变量，检验单调关联。',auto:'两列数值默认分析相关性，两列分类变量分析关联，分组与数值变量则比较组间差异。'})[m]||'X 为组别，Y 为测量值。请确认各组相互独立。'};
   input('method').onchange=update;update()
 }else if(d.agent==='clinical'){
   const target=input('target'),id=input('id'),pos=input('positive'),checks=$$('input[name="features"]');
   const count=()=>$('#num').textContent=checks.filter(c=>c.checked).length+' 项';
   const sync=()=>{checks.forEach(c=>{c.parentNode.hidden=[target.value,id.value].includes(c.value);if(c.parentNode.hidden)c.checked=false});count()};
   const levels=first=>{const values=d.profile.columns.find(c=>c.name===target.value).levels;
    const match=first?d.params.positive:values.find(x=>/^(1(\.0)?|是|有|阳性|yes|true)$/i.test(x))||values.at(-1);
    pos.innerHTML=values.map(x=>option(x,x,x===match||x===match+'.0'?x:null)).join('');
    Array.from(id.options).forEach(o=>o.disabled=o.value===target.value);if(id.value===target.value)id.value='';sync()
   };
   target.onchange=()=>levels(false);id.onchange=sync;checks.forEach(c=>c.onchange=count);levels(true);
   listen('#none',()=>{checks.forEach(c=>c.checked=false);count()});listen('#selectAll',()=>{checks.forEach(c=>c.checked=!c.parentNode.hidden);count()})
 }
}
function collect(){
 const form=new FormData($('#setup')),p=Object.fromEntries(form.entries());
 for(const k of ['fdr','lfc','test_size','threshold','seed','clusters'])if(k in p)p[k]=Number(p[k]);
 if('paired'in p)p.paired=p.paired==='true';
 if(['clinical','advanced','survival'].includes(activePlan.agent))p.features=form.getAll('features');
 return p
}
function planView(){
 const d=activePlan;if(!d){go('home');return}
 const f=d.profile,a=d.agent;
 main.innerHTML=`<div class="bar"><a href="#home">${ic('left')} 返回工作台</a><div class="actions">${a==='rna'?'<a href="#rnaseq" class="btn main">转录组深度分析</a>':''}${a==='clinical'?'<a href="/researchlab/web/clinical/" class="btn">列线图与网页计算器</a><a href="#stack" class="btn">堆叠模型</a><a href="#moe" class="btn">MoE 混合专家</a><a href="#deep" class="btn">深度学习</a><a href="#clinic/tabpfn" class="btn">TabPFN v2</a><a href="#benchmark" class="btn main">临床多模型比较</a>':''}${d.demo?'':'<button id="demo">换为公开示例</button>'}<button id="change">${ic('upload')} 导入其他数据</button></div></div>
 <div class="pagehead"><h1>${agents[a].title}方案</h1><p>${e(d.question||d.name)}</p></div>
 <div class="cols"><div class="stack"><section class="box">
 <h2>确认分析设置</h2><div class="info"><strong>${ic('spark')}　${e(d.why)}</strong>${d.notes.map(x=>e(x)).join(' ')}</div>
 <form id="setup">${fields(d)}<div id="flowSlot"></div>
 <button type="submit" class="main wide space2" id="execute">${a==='clinical'?'训练并评估模型':'运行分析'} ${ic('right')}</button></form>
 </section><section class="box"><h3>让智能体调整方案</h3><form id="revise" class="ask"><input required maxlength="500" placeholder="${a==='clinical'?'改用随机森林，留出 30%':a==='rna'?'将 FDR 改为 0.01':a==='advanced'?'改做相关矩阵':a==='survival'?'改用 Cox 回归':'换成 Spearman 相关'}" aria-label="修改要求"><button>更新方案</button></form><small class="space">仅调整当前任务的设置，请核对更新后的参数再运行。</small></section></div>
 <aside class="stack"><section class="box"><div class="line"><h2>数据检查</h2><span class="muted">${d.demo?'公开示例':'本地文件'}</span></div>
 <p class="space bold" style="overflow-wrap:anywhere">${e(d.name)}</p>
 <p class="muted">${f.rows.toLocaleString()} 行，${f.cols} 列　·　${f.missing} 个缺失值　·　${f.duplicates} 行完全重复</p>
 ${f.duplicates?'<div class="warning space">检测到重复记录，请核对其是否来自同一对象。程序不会自动去重。</div>':''}
 ${f.meta?`<h3 class="space">样本与分组</h3>${dataTable(f.meta)}`:''}
 <h3 class="space">${a==='rna'?'表达矩阵预览':'原始数据预览'}</h3>${dataTable(f.preview)}
 <small class="space">最多展示前 6 行、40 列。分析使用完整输入。</small>
 <details class="space"><summary>字段类型与缺失数</summary>${dataTable({columns:['字段','类型','不同取值','缺失'],rows:f.columns.map(c=>[c.name,c.numeric?'数值':'文本',c.unique,c.missing])})}</details>
 ${d.demo?`<div class="actions space"><a href="${agents[a].source}" target="_blank" rel="noreferrer">查看来源 ${ic('diag')}</a><a href="/api/sample/${a}.md" download>下载数据说明</a></div>`:''}</section>
 <section class="box"><h3>输入要求</h3><p class="details">${agents[a].guide}</p><small class="space">分析完成后，参数、结果表、图形和训练模型保留在本页，刷新前请导出。请仅使用已去标识化的数据。</small></section></aside></div>`;
 initFields(d);
 $('#flowSlot').innerHTML=workflowPanel(d);configureFlow(d);
 listen('#change',()=>importDialog(a));
 listen('#demo',()=>begin(a,agents[a].q,{}));
 listen('#setup',ev=>{ev.preventDefault();const p=collect();d.params=p;
   work(a==='clinical'?'正在划分数据并训练模型':a==='rna'?'正在计算差异表达与通路富集':'正在计算统计结果',async()=>{
     d.config=workflowInput(d);const r=await api('run',{token:d.token,context:d.config,params:p,question:d.question,reviewed:!!$('#reviewed')?.checked});
     evidenceQueue=[];d.key=r.key;go('result/'+r.key)
   })
 },'submit');
 listen('#revise',ev=>{ev.preventDefault();const form=new FormData();form.append('token',d.token);form.append('params',JSON.stringify(collect()));form.append('question',$('#revise input').value);
   work('正在调整分析方案',async()=>{
     const next=await api('plan',form);const p=collect();
     const changed=Object.keys(next.params).filter(k=>JSON.stringify(p[k])!==JSON.stringify(next.params[k]));
     next.why=changed.length?'已调整 '+changed.length+' 项设置，请核对':'未识别到可更新的参数，请直接修改设置';
     next.config=workflowInput(d);next.question=(d.question+'　'+next.question).trim().slice(-600);activePlan=next;planView();window.scrollTo(0,0)
   })
 },'submit')
}
function date(t){return t.slice(0,16).replace('T',' ')}
async function historyView(models,id){
 const rows=(await api('history')).filter(x=>!models||x.agent==='clinical');if(id!==seq)return;
 main.innerHTML=`<div class="pagehead line"><div><h1>${models?'模型库':'分析记录'}</h1><p>${models?'打开已训练的模型，导入新病例进行本地批量预测。':'按运行时间排序。每条记录对应独立的参数、图表和结果文件。'}</p></div><a href="#home" class="btn main">${ic('plus')} 新建分析</a></div>
 <div class="sheet">${rows.length?rows.map(r=>`<div class="row listitem"><div><div class="muted">${e(date(r.created))}　·　${e(r.source)}</div><h3>${e(r.title)}${models?'　·　'+e(r.params.target):''}</h3>
 <small>${r.metrics.map(m=>e(m.label)+' '+e(m.value)).join('　')}</small></div>
 <div class="actions">${r.agent==='clinical'?'<a class="btn" href="/researchlab/web/clinical/" data-calculator="run" data-fit="'+r.key+'">网页计算器</a>':''}<a class="btn" href="/api/results/${r.key}/bundle" download>${ic('down')} 结果包</a><a class="btn main" href="#result/${r.key}${models?'/predict':''}">${models?'使用模型':'查看结果'}</a><button class="text danger" data-remove="${r.key}" aria-label="删除本次记录">删除</button></div></div>`).join(''):`<div class="empty"><h2>${models?'还没有保存的模型':'还没有分析记录'}</h2><p>${models?'运行临床预测示例后，模型会自动保存在这里。':'使用公开数据或导入自己的表格，完成首次分析。'}</p><a class="btn" href="#home">前往工作台</a></div>`}</div>`;
 bind('[data-remove]',el=>{
    const k=el.dataset.remove;
    modal(`<h2>删除这次分析？</h2><p class="space">本页的结果表、图表、参数和关联模型会一并删除，无法恢复。已下载的文件不受影响。</p><div class="actions right space"><button id="cancel">取消</button><button class="danger" id="remove">确认删除</button></div>`);
    listen('#cancel',()=>popup.close());listen('#remove',()=>{popup.close();work('正在移除记录',async()=>{await api('results/'+k+'/remove',{confirm:k});render()})})
 })
}
function getPlotly(){
 if(!plotjs)plotjs=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/researchlab/plotly.js';script.onload=()=>{window.installJournal(window.Plotly,{work,warn,download:downloadBlob,poster:(blob,label,reading)=>{posterSeed={blob,label,reading,run:location.hash.startsWith('#result/')?current:null};go('poster')}});resolve()};script.onerror=()=>{plotjs=null;reject(Error('图表组件加载失败，请刷新。'))};document.head.append(script)});
 return plotjs
}
function downloadBlob(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function prediction(r){
 return `<section class="box" id="predict"><div class="line"><h2>使用已保存的模型</h2><div class="actions"><a class="btn main" href="/researchlab/web/clinical/" data-calculator="run" data-fit="${r.key}">列线图与网页计算器 ${ic('right')}</a><a href="/api/results/${r.key}/download/input_template.csv" download>${ic('down')} 病例模板</a></div></div>
 <p class="details space">结局为「${e(r.params.target)}」，阳性取值为 ${e(r.params.positive)}，分类阈值为 ${e(r.params.threshold)}。请核实单位和分类编码，每行一例，无需填写结局。模型不会重新训练。</p>
 <details class="space"><summary>${r.params.features.length} 个预测变量</summary>${r.params.features.map(e).join('、')}</details>
 <details id="single" class="space"><summary>输入单个病例</summary><div id="manual"></div></details>
 <details class="space"><summary>验证新队列与概率再校准</summary>
 <p class="details">验证表必须含同名结局和变量。可另附一张独立的适配表，按其标签拟合概率再校准，再用验证表比较。请确认新队列与开发、适配样本互斥，字段单位、编码与预测时点一致。</p>
 <form id="external" class="stack space"><label class="field">独立验证表<input type="file" name="file" required accept=".csv,.tsv,.xlsx"></label><label class="field">概率适配表（可选）<input type="file" name="cal" accept=".csv,.tsv,.xlsx"></label><label class="check"><input type="checkbox" required>已核对人群独立性、时间和单位</label><button>评估新队列</button></form><div id="externalOutput" class="space"></div></details>
 <h3 class="space">批量预测</h3><form class="ask space" id="predictform"><input type="file" accept=".csv,.tsv,.txt,.xlsx" required aria-label="新病例数据"><button class="main">预测并下载</button></form><small class="space">仅用于研究验证。请查看结果中的缺失、未见类别和范围提示，不能据此做诊疗决策。</small></section>`
}
async function results(k,id,focus){
 const path='results/'+k; const r=await api(path);if(id!==seq)return;current=r;
 main.innerHTML=`<div class="bar"><a href="#history">${ic('left')} 分析记录</a><div class="actions">
 <button id="projectBridge">加入研究项目</button><button id="poster">学术海报</button><button id="edit">调整方案</button>${['clinical','rna','stats','survival','advanced'].includes(r.agent)?'<button id="paper">论文图导出</button>':''}<a class="btn" download href="/api/${path}/report" data-bilingual>${ic('down')} 离线报告</a><a class="btn main" href="/api/${path}/bundle" download>${ic('down')} 导出结果包</a></div></div>
 <div class="pagehead"><h1>${e(r.title)}</h1><p>${e(r.source)}　·　${date(r.created)}　·　计算耗时 ${e(r.seconds)} 秒</p></div>
 <div class="stack"><section class="box"><div class="tiles">${r.metrics.map(m=>`<div class="tile"><span>${e(m.label)}</span><b>${e(m.value)}</b><small>${e(m.hint)}</small></div>`).join('')}</div>
 <div class="interpret space2">${e(r.summary)}</div></section>
 ${r.agent==='clinical'&&focus?prediction(r):''}
 <section class="box figure"><div id="charts" class="tabs">${r.figures.map((f,i)=>`<button data-fig="${i}">${e(f.title)}</button>`).join('')}</div>
 <div id="plot" class="plot"></div><p id="caption" class="muted"></p></section>
 <section class="box"><h2>结果表</h2>
 <div class="tabs">${r.tables.map((t,i)=>`<button data-table="${i}">${e(t.title)}</button>`).join('')}</div>
 <div class="line tablehead"><form id="search" class="ask"><input aria-label="搜索表格" placeholder="在完整结果中查找…" maxlength="120"><button>查找</button></form><a id="csv" download>${ic('down')} 完整 CSV</a></div>
 <div id="grid"></div><div class="line space"><small id="pagination"></small><div class="actions"><button id="prev">上一页</button><button id="next">下一页</button></div></div></section>
 ${r.agent==='clinical'&&!focus?prediction(r):''}
 ${reviewSection(r)}
 <section class="box"><h2>结果解读</h2><div class="actions">${['这次分析用了什么方法？','结果有哪些局限？',r.agent==='rna'?'如何理解 FDR？':r.agent==='clinical'?'如何理解 AUROC？':'如何概括结果？'].map(t=>`<button class="text" data-q="${t}">${t}</button>`).join('')}</div>
 <form id="follow" class="ask space"><input required maxlength="400" aria-label="提问" placeholder="询问本次分析的方法、指标或局限"><button>提问</button></form>
 <div id="reply" class="hint space" hidden></div></section>
 <section class="box"><h2>方法与局限</h2><ol class="details">${r.methods.map(s=>`<li>${e(s)}</li>`).join('')}</ol>
 ${r.warnings.length?`<div class="warning">${r.warnings.map(s=>`<p>${e(s)}</p>`).join('')}</div>`:''}
 <details class="space"><summary>参数、输入指纹与软件版本</summary><p>${e(r.question)}</p>
 <pre>${e(JSON.stringify({参数:r.params,文件指纹:r.hashes,版本:r.versions,引擎指纹:r.code},null,2))}</pre>
 <div class="actions"><a download href="/api/${path}/download/manifest.json">下载运行清单</a>${r.demo?`<a href="${agents[r.agent].source}" target="_blank" rel="noreferrer">数据来源 ${ic('diag')}</a>`:''}</div></details></section></div>`;
 showReview(r);listen('#manuscript',()=>downloadBlob(new Blob([LabLang.t(makePaper(r))],{type:'text/markdown;charset=utf-8'}),'methods-'+r.key.slice(0,8)+'.md'));
 if(r.agent==='clinical') setupPrediction(r);
 updateReportLink();
 listen('#projectBridge',async()=>{const {sendTo}=await import('/researchlab/web/handoffs.mjs?v=e268544052fa96');let priorReview;try{priorReview=await api(path+'/review')}catch{}sendTo('workspace',{run:r,priorReview})});
 listen('#poster',()=>{posterSeed={run:r};go('poster')});listen('#paper',()=>paperDialog(r));listen('#edit',()=>{
   if(activePlan?.key===r.key)go('plan');else if(r.demo)begin(r.agent,r.question,{},r);else importDialog(r.agent,r)
 });
 let graph=0;
 async function draw(n){
   graph=n;const f=r.figures[n];
   $$('[data-fig]').forEach(b=>b.classList.toggle('active',+b.dataset.fig===n));
   $('#caption').textContent=f.caption||'';
   await getPlotly();if(seq!==id||graph!==n)return;
   const g=structuredClone(f.figure),mobile=innerWidth<700;
   if(g.data.some(t=>t.type==='scattergl')&&!document.createElement('canvas').getContext('webgl2'))g.data.forEach(t=>{if(t.type==='scattergl')t.type='scatter'});
   const layout={...g.layout,autosize:true,width:undefined,height:Math.max(g.layout?.height||0,mobile?355:405),font:{...g.layout?.font,family:'Segoe UI, Microsoft YaHei UI, sans-serif',size:mobile?11:13}};
   await Plotly.react($('#plot'),g.data,layout,{responsive:true,displaylogo:false,scrollZoom:false,modeBarButtonsToRemove:['lasso2d','select2d'],toImageButtonOptions:{format:'png',scale:2,filename:f.title}})
   if(seq===id&&graph===n&&globalThis.LabPlotNotes){globalThis.LabPlotNotes.primary($('#plot'),r,f,g);$('#caption').hidden=true}
 }
 bind('[data-fig]',b=>draw(+b.dataset.fig).catch(err=>warn(err.message)));
 let t=0,page=0,term='',qseq=0;
 async function showTable(n,pg,search){
   const rid=++qseq;const table=r.tables[n],url=path+'/table/'+table.file;
   const j=await api(url+'?page='+pg+'&q='+encodeURIComponent(search));if(id!==seq||rid!==qseq)return;
   t=n;page=pg;term=search;
   $$('[data-table]').forEach(b=>b.classList.toggle('active',+b.dataset.table===t));
   $('#csv').href='/api/'+path+'/download/'+table.file;
   $('#grid').innerHTML=dataTable(j);
   $('#pagination').textContent=`共 ${j.total.toLocaleString()} 行　·　第 ${pg+1} / ${Math.max(1,Math.ceil(j.total/25))} 页`;
   $('#prev').disabled=pg===0;$('#next').disabled=(pg+1)*25>=j.total
 }
 const show=(...args)=>showTable(...args).catch(err=>warn(err.message));
 bind('[data-table]',b=>{$('#search input').value='';show(+b.dataset.table,0,'')});
 listen('#search',ev=>{ev.preventDefault();show(t,0,$('#search input').value)},'submit');
 listen('#prev',()=>show(t,page-1,term));listen('#next',()=>show(t,page+1,term));
 const ask=async question=>{
  const j=await api(path+'/ask',{question});if(id!==seq)return;$('#reply').hidden=false;$('#reply').textContent=j.answer;
 };
 bind('[data-q]',b=>{ $('#follow input').value=b.dataset.q;ask(b.dataset.q).catch(err=>warn(err.message)) });
 listen('#follow',ev=>{ev.preventDefault();ask($('#follow input').value).catch(err=>warn(err.message))},'submit');
 listen('#predictform',ev=>{ev.preventDefault();const form=new FormData();form.append('file',$('#predictform input').files[0]);work('正在用已保存的模型预测',async()=>downloadBlob(await api(path+'/predict',form,true),'predictions-'+k.slice(0,8)+'.csv'))},'submit');
 if(focus)$('#predict')?.scrollIntoView();
 show(0,0,'');draw(0).catch(err=>warn('图表未能显示。'+err.message))
}

async function help(){
 const state=await api('status');
 main.innerHTML=back()+`<div class="pagehead"><h1>使用指南</h1><p>浏览器版 ResearchLab　${e(state.version)}</p></div><div class="stack help"><section id="rvChecks" class="rv-lab" translate="no"></section>
 <section class="box"><h2>从一个研究问题开始</h2>
 <p>在工作台输入问题，或选任一示例。没有导入文件时会使用标明来源的公开数据。导入数据后，先确认研究设计、字段和缺失值，再运行。</p>
 <h3>能识别哪些问题？</h3><p>${state.semantic?'本机 MiniLM 语义匹配已启用。':'当前使用离线规则匹配。'}工作台会识别任务、关键参数和表格列名。提问时尽量写出原列名，运行前核对建议。结果页可追问方法、指标或局限。</p>
 <p>支持的例子包括“比较不同物种的体重”“把 FDR 改为 0.01”“用年龄和性别预测心脏病”。暂不提供自由对话或任意代码执行。</p>
 ${Object.entries(agents).map(([k,d])=>`<h3>${d.title}</h3><p>${d.guide} <a href="/api/sample/${k}.md" download>下载示例数据说明</a></p>`).join('')}
 <h3>数据格式</h3><p>CSV、TSV、制表符 TXT、XLSX（可选工作表及表头行），文本文件建议 UTF-8 编码。空白、NA、N/A、NaN、NULL、? 等视为缺失。首页导入合计限 100 MB，单表限 50 万行、1,000 列、1,000 万格。各分析按算法及内存另有限制。不要上传未脱敏表格。</p></section>
 <section class="box"><h2>论文图与开源组件</h2><p>交互图使用 Plotly。点击“论文图导出”，选择版宽并预览后，可下载 PDF、SVG、300 dpi PNG、600 dpi TIFF 或带检查记录的 ZIP。排版使用 Matplotlib 和 <a href="https://github.com/garrettj403/SciencePlots" target="_blank" rel="noreferrer">SciencePlots</a> 的 Nature 样式，并参考 <a href="https://github.com/lex8777/nature-skill/tree/main/skills/nature-figure" target="_blank" rel="noreferrer">Nature Figure</a> 实现图幅与输出检查。选用该风格并不表示已经通过期刊审查。</p><p>常规统计使用 SciPy，临床模型使用 scikit-learn。转录组采用 Python 实现的两组检验，示例已用 R limma 独立复算，通路注释来自 Reactome。各次计算的参数与版本见运行清单。</p></section><section class="box"><h2>如何保存与复核</h2><p>分析记录可重新打开图表、检索结果表、下载离线 HTML 或 ZIP。结果包包含方法、参数、输入文件 SHA-256、软件版本及结果表。临床结果包还包含模型、预测脚本与病例模板。</p>
 <h3>隐私和适用范围</h3><p>所有计算组件来自本站，按需载入。输入数据、模型和分析记录存放在当前标签页内存中，刷新或关闭后清除。导出文件可能包含敏感记录，请妥善保管。</p>
 <h3>工作流与专题工具</h3><p>方案中的意图、证据、质控、方法、计算与整合由本地模块协作完成。展开专家设置可以补充人群定义、单位与时点。打开外部检索页时只带上已确认的检索词。主工作台五类分析写入记录，专题模块请在各自页面导出结果。交互图下方可直接生成海报。</p><p>本版适合研究演示。转录组只处理两组 bulk 矩阵，富集限人类 Ensembl 编号。临床分析预测引擎以二分类为主，生存分析另设工具。重复查看留出结果并选优会产生偏差，须另备独立验证集。工作台未配置多用户权限，不可用于诊断或治疗决策。</p><button class="danger space" id="shutdown">清空本页分析记录</button></section></div>`;
 listen('#shutdown',()=>{if(confirm(LabLang.t('关闭或刷新页面会释放本页数据，离开前请导出结果。')))location.reload()})
 const rv=main.querySelector('#rvChecks')
 try{const {mountVerification}=await import('/researchlab/web/repro.mjs?v=e268544052fa96');mountVerification(rv)}catch{if(rv)rv.hidden=true}
}
async function render(){
 const id=++seq;const path=location.hash.slice(1)
 const [key,k,flag]=path.split('/')
 const route=key==='population'?(k==='map'?'burden':k==='trends'?'gbdpub':'gbd'):key
 if(topicURLs.has(key))history.replaceState(null,'','#'+publicURL(key))
 if(popup.open)popup.close();
 $('#alert').hidden=true;
 if($('#plot')&&window.Plotly)Plotly.purge($('#plot'));
 $$('nav a').forEach(a=>a.classList.toggle('on',a.hash==='#'+(['clinic','tabpfn','benchmark','adjust','mediation','causal','forest','causalml','trial','clpm','trajectory','growth','kmeans'].includes(route)?'clinic':['trained','registry'].includes(route)?'models':route==='result'?(flag?'models':'history'):['models','history','help','poster'].includes(route)?route:route==='tools'||extraRoutes.some(x=>x[0]===route)?'tools':'home')));
 window.scrollTo(0,0);
 try{
   if(route==='open'&&Object.hasOwn(agents,k)) {history.replaceState(null,'','#tools');toolPage();await begin(k,agents[k].q,{})}else if(route==='plan')planView();else if((route==='models'||route==='clinic')&&k==='tabpfn')await moduleView('tabpfn',id);else if(route==='models')await moduleView(k==='validate'?'models':'registry',id);else if(route==='history'||route==='trained')await historyView(route==='trained',id);
   else if(route==='result'&&/^[0-9a-f]{24}$/.test(k))await results(k,id,flag==='predict');
   else if(route==='help')await help();else if(route==='tools')toolPage();else if(extraRoutes.some(x=>x[0]===route))await moduleView(route,id);else home()
 }catch(err){main.innerHTML=back()+'<div class="warning">'+e(err.message)+'</div>'}
}



function paperDialog(r){
 const intro={survival:'生存曲线或 Cox 回归森林图，图中标记与当前模型一致。',advanced:'根据当前模型输出系数图、相关矩阵、箱线图或降维图。',rna:'单栏展示差异表达火山图。双栏加入主成分图，便于对照样本结构。',clinical:'单栏展示 ROC，双栏同时展示区分度、精确率与召回率、校准情况。',stats:'根据当前检验绘制相应的统计图，使用本次结果数据。'}[r.agent];
 popup.className='paperdialog';
 modal(`<div class="line"><h2>论文图导出</h2><button id="close" class="text" aria-label="关闭">${ic('x')}</button></div>
 <p class="space details">${intro}</p><div class="line space"><div class="actions"><button data-size="89">单栏　89 mm</button><button data-size="183">双栏　183 mm</button></div><button type="button" class="rl-color-open" id="paperColor">图表配色</button></div>
 <div class="paperpreview space"><span id="paperWait">正在本机排版…</span><img id="paperPreview" alt="当前分析的论文图预览" hidden></div>
 <div class="line space"><small>PNG 300 dpi，TIFF 600 dpi。SVG 保留可编辑文字。<br>图包附分析参数及图幅检查结果。</small><div class="actions" id="paperlinks"></div></div><small id="note" class="space">请确认图中数据与研究设计一致，按拟投期刊的具体要求复核。</small>`);
 popup.onclose=()=>{popup.className='';popup.onclose=null};
 listen('#close',()=>popup.close());
 let idx=0,chosenWidth=183;listen('#paperColor',()=>FigTheme.open());const repaint=()=>draw(chosenWidth);document.addEventListener('lab-palette',repaint);popup.addEventListener('close',()=>document.removeEventListener('lab-palette',repaint),{once:true});async function draw(width){chosenWidth=width;
   const i=++idx,base=`results/${r.key}/paper/${width}.`;
   $$('[data-size]').forEach(el=>el.classList.toggle('main',+el.dataset.size===width));
   const preview=$('#paperPreview'),wait=$('#paperWait');wait.hidden=false;preview.hidden=true;wait.textContent='正在本机排版…';$('#paperlinks').innerHTML='';
   try{
     const image=await api(base+'png'+FigTheme.query,null,true);
     if(i!==idx||!popup.open||!preview.isConnected)return;
     const url=URL.createObjectURL(image);preview.onload=()=>URL.revokeObjectURL(url);preview.src=url;
     preview.hidden=false;wait.hidden=true;
     $('#paperlinks').innerHTML=['pdf','svg','png','tiff','zip'].map(fmt=>`<a class="btn ${fmt==='zip'?'main':''}" href="/api/${base}${fmt}${FigTheme.query}" download>${fmt==='zip'?'完整图包':fmt.toUpperCase()}</a>`).join('')
   }catch(err){wait.textContent=err.message}
 }
 bind('[data-size]',b=>draw(+b.dataset.size));draw(r.agent==='stats'?89:183)
}
const extraRoutes=[
 ['workspace','研究项目','从研究问题到结果冻结，串联证据、数据质控、统计分析与论文核对',/研究项目|课题工作台|科研工作流|项目归档|冻结结果|项目复现包|research project|study workspace|project archive/i],
 ['submission','期刊投稿适配','按期刊格式排版文稿与图稿，导出 Word、TIFF、投稿信和核对清单',/投稿适配|期刊适配|论文排版|投稿格式|图稿适配|作者指南|按期刊|投稿信|审稿回复|journal (?:format|preparation)|submission (?:format|package)|cover letter/i],
 ['roadmap','技术路线与图形摘要','导入研究方案，生成可编辑的分支路线、图形摘要和 PPTX 图稿',/技术路线|技术路径|技术流程图|研究路线|研究流程图|研究框架图|图形摘要|图文摘要|摘要图|可视化摘要|study roadmap|roadmap|visual abstract|graphical abstract|workflow diagram|study flow/i],
 ['harmonize','数据预处理与多中心队列对齐','跨国调和、日期与单位映射、缺失诊断、MICE 及随机森林多重插补',/多中心|多国队列|跨国|队列调和|数据调和|队列对齐|数据预处理|数据编制|(?:多重|机器学习|缺失|森林)插补|插补|MICE\b|multiple imputation|harmoni[sz]|preprocess|multicent/i],
 ['baseline','基线特征表','自动生成表 1、分组描述、缺失分母、加权前后平衡与 Word 导出',/基线表|基线特征|基线资料|三线表|基线差异|table\s*(?:1|one)\b|baseline (?:table|characteristics)|love plot/i],
 ['calculators','临床网页计算器模板','列线图、自然频数、情景对比、多结局、分步问答与 SHAP 解释',/计算器模板|网页计算器|SHAP解释|SHAP图|多结局|分步问答|calculator template|shap\s*(value|plot|waterfall)|risk calculator/i],
 ['models','独立队列验证','固定模型、配对重抽样、分组校准与决策曲线',/模型外部验证|外部队列|独立队列|模型验证|外部验证|external.validation|independent.cohort|model.validation/i],
 ['tabpfn','TabPFN 表格基础模型','二分类推理、整中心留出与 Logistic 配对比较',/\btab[\s-]?pfn\b|tabpfn|表格基础模型|表格基座|表格大模型/i],
 ['moe','MoE 混合专家','门控网络、软路由、专家贡献与独立留出评估',/混合专家|专家混合|\bmoe\b|mixture.of.experts/i],
 ['network','网络药理学与毒理学','成分与靶点、通路交叠、药物警戒与参照敏感性分析',/网络药理|网络毒理|毒理学|药物警戒|药物靶点|成分.{0,4}靶点|不良事件报告|报告比值比|药物不良反应|network (?:pharmacolog|toxicolog)|pharmacovigilance|drug.target|adverse.event|openfda|faers|chembl/i],
 ['proteome','GTEx 蛋白组','五组织蛋白、顺式 pQTL 与跨组织 RNA 对照',/GTEx|eGTEx|pQTL|蛋白组图谱|tanglab|proteom(?:e|ics).atlas/i],
 ['cellfig','科研统计绘图','原始点与误差线、半小提琴、回归散点及分组山脊图',/科研统计绘图|一键绘图|统计绘图|半小提琴|山脊图|分组柱状图|散点图|cell[ _-]?dat[ae][ _-]?fig|ridgeline|half.violin|bar.plot|scatter.plot/i],
 ['biofig','生信绘图','火山图、热图、GO、KEGG、韦恩、ROC、小提琴和弦图',/生信绘图|火山图|热图|热力图|GO\s*(?:分析|富集|功能)|KEGG|[韦维]恩图|时间依赖\s*ROC|受试者工作特征|ROC曲线绘制|小提琴图|弦图|volcano|heat.?map|gene ontology|venn|upset plot|time.dependent.roc|violin|chord|circos/i],
 ['mediation','中介分析','路径假设、自然直接与间接效应、重抽样与敏感性分析',/中介分析|中介效应|中介模型|自然间接|mediation|natural indirect/i],
 ['pathomics','病理组学','H&E 组织质控、核分割、形态纹理和空间分布',/病理组学|病理学|pathomics|computational pathology|组织形态|H&E/i],
 ['spatial','空间转录组','切片配准、空间表达、自相关与单细胞参考投影',/空转|空间转录|空间组学|spatial transcript|visium|spatial omics/i],
 ['clpm','交叉滞后面板模型','CLPM 与 RI-CLPM 对照、跨期约束和测量波次核对',/CLPM|交叉滞后|交叉延迟|纵向分析|纵向数据|cross.lagged|longitudinal analysis/i],
 ['growth','潜在增长曲线','潜截距与斜率、二次增长、拟合指数及残差',/LGCM|潜在增长|潜增长|潜变量增长|latent growth curve/i],
 ['trajectory','组基轨迹与潜类模型','GBTM、潜轨迹、随机截距混合、后验概率与类别数比较',/GBTM|潜轨迹|潜类轨迹|组基轨迹|轨迹模型|LCGA|LCMM|生长混合|增长混合|group.based traject|latent traject|growth mixture/i],
 ['kmeans','K-Means 聚类','普通特征与纵向轨迹、轮廓系数、重抽样稳定性',/k[\s\-–_]?means|k均值|K.均值|轨迹聚类|cluster stability/i],
 ['trial','目标试验模拟','对照方案与数据实现、序贯入组、加权风险与依方案分析',/目标试验|目标试验模拟|target.?trial|TrialEmulation|模拟随机试验|序贯入组|模拟目标试验|克隆删失|时间零点/i],
 ['forest','因果森林','诚实分样、条件效应、独立留出验证与效应修饰',/因果森林|异质性治疗效应|异质治疗效应|causal.?forest|\bgrf\b|\bcate\b|heterogeneous treatment/i],
 ['causalml','因果机器学习','DoubleML、交叉拟合与双重稳健估计',/因果机器学习|双重机器学习|double.?ml|\bdml\b|causal.?ml|causal machine learning|交叉拟合|AIPW|双重稳健|doubly.?robust/i],
 ['causal','因果推断与平衡诊断','倾向评分加权、重叠权重、匹配、协变量平衡与有效样本',/因果推断|因果分析|causal inference|干预效果|倾向(性)?评分|propensity|\biptw\b|重叠权重|weightit|matchit|匹配分析|\bSMD\b/i],
 ['clinic','临床研究','风险预测、关联分析、因果推断与目标试验模拟',/临床研究|临床板块|临床工作台|clinical studies|clinical research/i],
 ['geo','GEO 公共数据','选择研究、核对样本分组和配对、注释后转入差异分析',/\bGEO\b|GSE\d+|GEO数据库|GEO2R|GEOquery/i],
 ['adjust','分层调整回归','粗模型与逐步调整、统一样本、主模型和敏感性分析',/分层调整|逐步调整|协变量|混杂因素|粗模型|Model\s*[123]|nested models|sequential adjustment/i],
 ['paperagent','论文复现与分析','论文与代码定位、方法试跑、生成可复用技能和 MCP 工具',/paper.?2.?agent|paper.?2.?skill|paper.?2.?mcp|论文.*智能体|文章.*智能体|论文复现|复现论文|论文转分析|论文转工具|文献转智能体|article to agent/i],
 ['segscale','SegScale 医学分割','二维轮廓编辑、官方掩膜复原、逐例评价与 GPU 任务包',/SegScale|医学分割|图像分割|medical segmentation|轮廓复核|掩膜评估/i],
 ['reading','图注集','汇总图注、解读、结论与适用边界，复核后导出 Word',/图表解读|图注集|图表结论|figure (legend|notebook)|caption book/i],
 ['standards','论文规范与核查','各模块的方法依据、核查清单与复现记录',/报告规范|论文规范|研究规范|方法学核查|reporting standard|投稿检查/i],
 ['rnaseq','转录组深度分析','配对与批次设计、edgeR、voom、通路检验及投稿图版',/转录组深度|差异表达|批次效应|edgeR|voom|DESeq|RNA.seq|配对转录|通路富集/i],
 ['gbdpub','趋势分解与健康公平','分段趋势、人口学分解、不平等、QCI 效度和不确定区间',/人群健康.*(分解|不平等)|健康公平|GBD.*(发表|分解|不平等|效度|断点|抽样)|AAPC|健康不平等|年龄标化|分段趋势|Das.Gupta|SII\b|浓度指数|QCI.*验证|集中指数|burden research|health inequali/i],
 ['review','系统综述与自动 Meta','PICOS、逐篇提取、冲突裁决、偏倚风险与定量合并',/系统综述|系统评价|自动\s*meta|macama|autometa|systematic review|prisma|证据综合/i],
 ['tuning','自动调参','开发集内交叉验证、搜索记录和独立留出评估',/调参|超参数|hyperparameter|model tuning/i],
 ['blots','胶图定量与投稿','泳道识别、人工校正、归一化和原图证据包',/胶图|条带|免疫印迹|blot|凝胶|跑胶/i],
 ['rstats','R 统计复算','浏览器中运行 R，复算检验、回归与趋势',/R\s*统计|R\s*复算|webR|R\s+validation/i],
 ['figstudio','论文组图设计','矢量拼版、共享配色、面板标签与投稿检查',/拼版|组图|figure studio|multipanel|顶刊|nature.figure|论文绘图/i],
 ['ihc','组织切片与染色','H-DAB 分色、阳性面积和细胞核候选复核',/免疫组化|IHC|DAB|病理切片|染色分析/i],
 ['fabric','数据编织与血缘','多源字段映射、单位转换、质控和来源追溯',/多源|字段映射|数据编织|数据血缘|data.fabric|lineage/i],
 ['skills','绘图技能与 MCP','绘图流程、论文数字核查、示意图源稿和 MCP',/技能|开源项目|MCP|skills?\b|运行方式/i],
 ['genes','单细胞分析','质控、UMAP、分群、标记物和空间联合分析',/单细胞|single.cell|scRNA/i],
 ['variants','GWAS 结果探索','曼哈顿图、QQ 图、基因区间与候选位点',/GWAS|曼哈顿图|变异位点|manhattan plot/i],
 ['series','时间序列与预测','分解、滚动验证和趋势预测',/时间序列|time series|滚动验证/i],
 ['stack','堆叠模型','折外预测、患者分组与第二层回归',/堆叠|堆栈|折外集成|stacking|stacked (?:model|classifier)|\boof\b/i],
 ['deep','深度学习','表格神经网络、学习曲线与早停验证',/深度学习|深度神经网络|全连接网络|深度网络|多层神经网络|deep (?:neural|learning|network)|\bdnn\b/i],
 ['nomogram','列线图与网页计算器','公开模型、回归系数、自主拟合与独立网页部署',/列线图|列线表|诺模图|nomogram|网页计算器|模型部署|deploy.*calculat|web calculator/i],
 ['registry','研究模型库','检索预训练模型，查阅模型卡与验证记录',/模型库|模型仓库|model library|model registry/i],
 ['docking','分子对接图','期刊四联图、二维接触图与已有构象',/分子对接|接触图|口袋表面|结合口袋|配体|vina|分子结合|pymol|docking|pdbqt|ligand|binding pocket/i],
 ['benchmark','临床多模型比较','在相同数据划分下比较 17 种算法的区分度、校准和净获益',/临床多模型|模型对比|模型比较|多个模型|多模型|benchmark|compare models|ROC.*比较|特征工程/i],
 ['burden','人群健康地图与预测','疾病负担地图、空间聚集、QCI 指数与贝叶斯 APC 预测',/人群健康地图|健康地图|BAPC|Moran|LISA|QCI|疾病地图|GBD.*地图|GBD.*预测|choropleth/i],
 ['vascular','变径血管与 COMSOL','顺应性血管、出口负载和 COMSOL 结果对照',/comsol|变径|血管顺应|windkessel|vascular model/i],
 ['poster','学术海报','论文导入、多图排版、PPTX、PDF 与可复用工程',/学术海报|academic poster|制作海报|poster|成果海报/i],
 ['synthesis','Meta 文献提取','筛选题录、提取效应量与原文定位，复核后合并',/study extraction|systematic review|提取效应量|文献提取|meta.*提取|系统综述|prisma/i],
 ['pulse','脉动血流模拟','心动周期、壁面剪切应力与管径情景对比',/blood flow|hemodynamic|pulsatile|血流|脉动|心血管数字孪生|womersley|壁面剪切|血管模拟/i],
 ['meta','Meta 快速合并','合并效应、异质性、森林图、漏斗图与敏感性分析',/\bmeta\b|meta分析|荟萃分析|元分析|合并效应|森林图|漏斗图/i],
 ['evidence','证据检索与筛选','查找方法依据、检索 PubMed、去重并关联证据',/literature search|文献检索|检索文献|证据检索|pubmed|文献筛选/i],
 ['reconstruct','三维重建与分割','体数据阈值分割、三维表面与 3D Slicer 交换',/3d reconstruction|segmentation|三维重建|分割|3d\s*slicer|stl\b|三维建模/i],
 ['cfd','CFD 流体模拟','二维流场与数值基准，衔接脉动血流模拟',/cfd|流体|流场模拟|顶盖驱动/i],
 ['gel','凝胶图像标注','泳道与条带标注、灰度定量、人工复核和问卷关联',/凝胶|跑胶|泳道|条带|gel\b/i],
 ['radiomics','影像组学','叠加分割掩膜，提取形状、强度和纹理特征',/影像组学|nifti|radiomics|分割掩膜|影像特征/i],
 ['gbd','人群健康与疾病负担','筛选人群与病因，比较地区趋势、变化率和 EAPC',/人群健康|公共卫生|population health|gbd|disease burden|疾病负担|eapc|伤残调整|daly/i],
 ['multiomics','多组学整合','匹配样本，联合降维与跨组学相关分析',/多组学|跨组学|multi.?omics/i],
 ['multimodal','多模态融合','对齐两个数据视图，比较单模态和融合模型',/多模态|融合模型|multimodal|双视图/i],
 ['dynamics','分子动力学','查看 XYZ 轨迹，分析结构变化和粒子运动',/molecular dynamics|分子动力学|xyz轨迹|rmsd|rmsf|分子轨迹/i],
 ['prep','数据编织与整理','字段字典、重复与缺失检查、按编号合并表格',/data integration|merge tables|数据编织|整理数据|数据整理|合并表|关联问卷|数据治理/i]
];
function toolGrid(short=false){
 const choices=[...Object.entries(agents).filter(([a])=>!short||['survival','advanced'].includes(a)).map(([a,v])=>[a,v.title,v.summary]),...extraRoutes.filter(([k])=>k!=='tabpfn')];
 return `<div class="toolgrid">${choices.map(([k,name,desc])=>`<article class="toolcell" data-tool="${k}"><a href="#${agents[k]?'open/':''}${k==='models'?'models/validate':publicURL(k)}" class="toolitem">${plate(k)}<span><b>${name}</b><small>${desc}</small></span>${ic('right')}</a><button class="pin" data-pin="${k}" aria-label="收藏工具" aria-pressed="${stars.has(k)}" title="收藏工具"><svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="1.55" fill="none" stroke-linejoin="round"><path d="M5 3h14v18l-7-5-7 5Z"/></svg></button></article>`).join('')}</div>`
}
function plate(k){
 const figure=window.labPlate?.(k);if(figure)return figure;
 if(['nomogram','stack','deep'].includes(k))return '<i class="plate" aria-hidden="true" style="background-image:url(/researchlab/web/clinical/'+(k==='nomogram'?'scale':k)+'.svg);background-position:center;background-size:contain"></i>'
 const index=['rna','clinical','stats','survival','advanced','poster','meta','evidence','reconstruct','pulse','gel','radiomics','gbd','multiomics','multimodal','dynamics','prep','database','synthesis','cfd'].indexOf(k);
 const i=({nomogram:3,registry:17,docking:15,vascular:9,benchmark:4,burden:12,workspace:5,submission:14,roadmap:5,harmonize:16,baseline:16,calculators:3,models:4,tabpfn:4,moe:4,network:15,proteome:0,cellfig:10,biofig:0,mediation:4,pathomics:11,spatial:0,clpm:4,growth:9,trajectory:12,kmeans:2,trial:9,forest:13,causalml:4,causal:2,clinic:1,geo:16,adjust:2,paperagent:17,segscale:11,reading:14,standards:6,rnaseq:0,gbdpub:12,review:6,tuning:4,blots:10,rstats:2,figstudio:5,ihc:11,fabric:16,skills:17,genes:0,variants:1,series:2})[k]??Math.max(index,0),x=[2,26,50,73.5,98][i%5],y=[1.5,34.7,67.2,99.4][Math.floor(i/5)];
 return `<i class="plate" aria-hidden="true" style="--px:${x}%;--py:${y}%"></i>`
}
const stars=(()=>{try{return new Set(JSON.parse(localStorage.getItem('rl-full-star')||'[]'))}catch{return new Set()}})();
const collections={'全部':[],'医学与工程':['tabpfn','calculators','models','moe','segscale','pathomics','mediation','trajectory','growth','clpm','causal','causalml','forest','trial','clinic','gbdpub','tuning','nomogram','stack','deep','registry','vascular','benchmark','burden','clinical','survival','pulse','cfd','radiomics','reconstruct','gbd'],'生命科学':['network','biofig','proteome','variants','geo','genes','spatial','ihc','rnaseq','blots','docking','rna','gel','dynamics','multiomics','multimodal'],'统计与数据':['baseline','harmonize','series','fabric','kmeans','adjust','rstats','stats','advanced','prep'],'循证与发表':['workspace','submission','roadmap','cellfig','skills','standards','reading','figstudio','paperagent','review','meta','synthesis','poster','evidence'],'已收藏':[]};
function bindCollection(){
 const search=$('#find-tool');let selected='全部';
 function apply(){
   let count=0;
   const value=search?.value.toLowerCase().trim()||'';
   $$('.toolcell').forEach(card=>{
      const id=card.dataset.tool,group=collections[selected],node=card.querySelector('a');
      const a=agents[id],special=extraRoutes.find(x=>x[0]===id),name=a?.title||special?.[1],desc=a?.summary||special?.[2];
      const corpus=[id,...(['clinic','registry'].includes(id)?['TabPFN tab pfn Prior Labs 表格基础模型']:[]),name,desc,window.LabLang?.en(name),window.LabLang?.en(desc),node.textContent,special?.[3].source].join(' ').toLowerCase();
      card.hidden=(selected==='已收藏'?!stars.has(id):group.length>0&&!group.includes(id))||!value.split(/\s+/).every(x=>corpus.includes(x));
      if(!card.hidden)count++
   });
   if(search){$('#emptyTools').hidden=!!count;$('#toolCount').textContent=count}
 }
 bind('[data-pin]',b=>{
    const id=b.dataset.pin;
    if(stars.has(id))stars.delete(id);else stars.add(id);
    b.setAttribute('aria-pressed',String(stars.has(id)));try{localStorage.setItem('rl-full-star',JSON.stringify([...stars]))}catch{}apply()
 });
 if(!search)return;
 bind('[data-collection]',b=>{selected=b.dataset.collection;$$('[data-collection]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));apply()});
 search.oninput=apply;search.onkeydown=ev=>{if(ev.key==='Enter')$('.toolcell:not([hidden]) a')?.click();if(ev.key==='Escape'){search.value='';apply()}};
 $('#resetTools').onclick=()=>{search.value='';$('[data-collection]').click();search.focus()};apply()
}
function toolPage(){
 main.innerHTML=back()+`<div class="pagehead toolheading"><div><h1>全部分析工具 <sup id="toolCount"></sup></h1><p>按研究任务筛选，或输入关键词查找。点击书签收藏常用工具。</p></div><label><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input type="search" id="find-tool" aria-label="搜索分析工具" placeholder="搜索工具、算法或关键词"></label></div>
 <div class="collections">${Object.keys(collections).map((x,i)=>`<button data-collection="${x}" aria-pressed="${i===0}">${x}</button>`).join('')}</div>
 ${toolGrid()}<div class="empty" id="emptyTools" hidden>没有匹配的工具　<button id="resetTools">查看全部</button></div>
 <div class="section space2"><h2>已有模型与研究结果</h2><div class="actions space"><a class="btn" href="#models">病例预测与模型验证</a><a class="btn" href="#history">图表、论文图与结果追溯</a><a class="btn" href="#help">数据要求与使用说明</a></div></div>`;
 bindCollection()
}
async function moduleView(name,id){
 if(!extraRoutes.some(r=>r[0]===name))return;
 if(name==='moe'&&!window.FullResearch){location.replace('/researchlab/web/clinical/?new=moe&lang='+(window.LabLang?.current||'zh'));return}
 if(name==='tuning'&&!window.FullResearch){location.replace('/researchlab/web/clinical/?tune=1&new=fit&lang='+(window.LabLang?.current||'zh'));return}
 if(['nomogram','stack','deep','tuning','moe'].includes(name)){
     main.innerHTML=back()+'<div class="box"><h2>'+e(extraRoutes.find(r=>r[0]===name)[1])+'</h2><p>新窗口打开，原页结果仍可查看。</p><a class="btn main" target="_blank" rel="noopener noreferrer" href="'+e(FullResearch.studio(name).href)+'">进入工具</a></div>';return
 }
 const cssKey=name==='tabpfn'?'clinic':name==='network'?'labkit':['harmonize','baseline'].includes(name)?'cohort':['forest','causalml','trial'].includes(name)?'causal':['clpm','trajectory','growth','kmeans'].includes(name)?'longitudinal':name
 if(!$('link[href="/researchlab/web/'+cssKey+'.css?v=e268544052fa96"]')){const l=document.createElement('link');l.rel='stylesheet';l.href='/researchlab/web/'+cssKey+'.css?v=e268544052fa96';if(name==='radiomics')l.id='radio-style';document.head.append(l)}
 const mod=await import('/researchlab/web/'+name+'.js?v=e268544052fa96');
 if(id!==seq)return;
 main.innerHTML='';
 await mod.mount(main,{api,work,warn,e,ic,go,plot:getPlotly,takeEvidence:()=>evidenceQueue.slice(),takeMeta:()=>{const v=metaSeed;metaSeed=null;return v},sendMeta:(file,metric)=>{metaSeed={file,metric};go('meta')},attachEvidence:items=>{evidenceQueue=items.slice(0,20);if(activePlan&&!activePlan.key)warn('已带入证据，使用浏览器返回键回到方案。')},takePoster:()=>{const data=posterSeed;posterSeed=null;return data},table:dataTable,download:downloadBlob,analyze:(a,file,question='',lineage=null)=>{
   uploads={file,lineage};chosen=a;prompt=question;return begin(a,question,uploads)
 }})
}
const advancedMethods={ols:'多元线性回归 · HC3',logit:'Logistic 回归 · 调整 OR',anova:'Welch 方差分析与 Games–Howell 两两比较',corr:'相关矩阵与 BH 校正',pca:'标准化主成分分析',kmeans:'K-means 聚类'};
function extraFields(d,list){
 const p=d.params,f=d.profile,sv=d.agent==='survival';
 const numeric=f.columns.filter(c=>c.numeric&&c.unique>1).map(c=>c.name);
 const fields=sv?field('method','生存方法',{km:'Kaplan–Meier 与 Log-rank 检验',cox:'Cox 比例风险回归'},p.method,'full')+field('duration','随访时间',list,p.duration)+field('unit','时间单位',['天','周','月','年','小时'],p.unit)+field('event','事件列（1 为发生）',list,p.event):field('method','分析方法',advancedMethods,p.method,'full')+field('target','因变量 / 测量值',numeric,p.target,'target')+`<div class="cluster">${number('clusters','聚类个数',p.clusters,2,15,1)}</div>`;
 return `<div class="fields">${fields}${field('group','分组变量',{'':sv?'总体曲线':'请选择分组',...list},p.group,'group')}</div>
 <div id="extraCols"><div class="line"><strong>${sv?'基线协变量':'纳入分析的数值列'}</strong><button type="button" id="allnumeric" class="text">全选</button></div>
 <div class="checklist">${numeric.map(c=>`<label class="check"><input type="checkbox" name="features" value="${e(c)}" ${p.features.includes(c)?'checked':''}>${e(list[c])}</label>`).join('')}</div></div>
 <div class="muted space" id="extraNote"></div>`
}
function initExtra(d){
 const get=k=>$('#setup').elements.namedItem(k)?.value;
 const update=()=>{
   const method=get('method'),sv=d.agent==='survival',tg=['ols','logit','anova'].includes(method);
   if(!sv){$('.target').hidden=!tg;$('.cluster').hidden=method!=='kmeans'}
   $('.group').hidden=!['km','anova'].includes(method);$('#extraCols').hidden=['km','anova'].includes(method);
   const exclude=sv?[get('duration'),get('event')]:tg?[get('target')]:[];
   $$('[name=features]').forEach(c=>{c.parentNode.hidden=exclude.includes(c.value);if(c.parentNode.hidden)c.checked=false});
   $('#extraNote').textContent=({km:'不分组时显示全样本曲线。按组时同时计算总体 Log-rank 检验。',cox:'输出 HR、95% 区间、Schoenfeld 残差检验和基线生存函数。',logit:'仅支持 0/1 因变量，输出调整后的比值比和稳健区间。',ols:'数值列按原始单位估计。分类变量请先编码，检查共线性与残差。',pca:'按列标准化，输出 PC1 和 PC2 的变量权重及样本得分。',kmeans:'使用标准化后的全部选定变量聚类，前两个主成分仅用于绘图。',anova:'使用独立组样本，允许方差不同，返回全部两两比较。',corr:'双侧 Pearson 检验，对所有变量对做 BH 校正。'})[method]
 };
 $$('#setup select').forEach(c=>c.onchange=update);
 listen('#allnumeric',()=>$$('[name=features]').forEach(c=>c.checked=!c.parentNode.hidden));update()
}
window.addEventListener('hashchange',()=>{if(activePlan&&$('#setup')){activePlan.config=workflowInput(activePlan);activePlan.params=collect()}render()});render();


function makePaper(r){
 const rows=r.tables.map(t=>'- '+t.title+'  ('+t.file+'，'+t.total+' 行)');
 return ['# '+r.title+' · 待复核草稿',r.question||r.title,'## 方法',...r.methods,'纳入前数据表共有 '+r.profile.rows+' 行、'+r.profile.cols+' 列。','## 结果',r.summary,...r.metrics.map(m=>'- '+m.label+' '+m.value+' '+(m.hint||'')),'## 图注初稿',...r.figures.map((f,i)=>'图 '+(i+1)+'　'+f.title+'。'+f.caption),'## 局限与复核',...r.warnings,'## 数据来源与结果索引',r.source,r.url,'运行编号 '+r.key+'，完成于 '+r.created,...rows,'输入校验值 '+JSON.stringify(r.hashes),'配置 '+JSON.stringify(r.params),'计算程序版本 '+JSON.stringify(r.versions),'此草稿仅整理本次计算。请对照结果表核查原始定义、纳排和单位，另行补充文献证据与伦理说明。'].join('\n\n')
}
function setupPrediction(r){
 const base='results/'+r.key;
 listen('#single',async()=>{
    if(!$('#single')?.open||$('#manual').innerHTML)return;
    try{
      const spec=await api(base+'/download/model.json');
      if(!$('#manual'))return;
      $('#manual').innerHTML=`<form id="caseForm"><div class="fields">${spec.features.map((c,i)=>{
        const label=c+'　'+(spec.units[c]||'');
        if(spec.categorical.includes(c))return field('v'+i,label,{'':'缺失，使用训练集填补',...Object.fromEntries(spec.levels[c].map(x=>[x,x]))},'');
        return `<label class="field">${e(label)}<input name="v${i}" type="number" step="any" placeholder="开发集范围 ${e(spec.range[c].join(' – '))}"></label>`
      }).join('')}</div><button class="main">计算研究用概率</button><div id="caseAnswer" class="space"></div></form>`;
      listen('#caseForm',ev=>{ev.preventDefault();const f=new FormData(ev.target);const row=Object.fromEntries(spec.features.map((k,i)=>[k,f.get('v'+i)]));
        if(!Object.values(row).some(Boolean))return warn('请填写病例数据。');
        work('正在调用已保存的模型',async()=>{$('#caseAnswer').innerHTML=dataTable(await api(base+'/case',{row}))})
      },'submit')
    }catch(err){warn(err.message)}
 },'toggle');
 listen('#external',ev=>{ev.preventDefault();const fd=new FormData(ev.target);
    work('正在评估独立队列',async()=>{
      const resp=await api(base+'/validate',fd);
      $('#externalOutput').innerHTML=dataTable(resp.metrics)+`<p class="details space">验证集中有 ${resp.config.test_flags} 条记录需核查取值或单位。${resp.config.slope?'已在独立适配表拟合校准截距与斜率，原模型保持不变。':''} 程序不能识别所有重复个体，独立性仍需人工核实。</p><button class="space" id="validationLog">下载验证指标与配置</button>`;
      listen('#validationLog',()=>downloadBlob(new Blob([JSON.stringify(resp,null,2)]),'validation-'+r.key+'.json'))
    })
 },'submit')
}


function updateReportLink(){
   $$('[data-bilingual]').forEach(a=>{const u=new URL(a.href);u.searchParams.set('lang',LabLang.current);a.href=u.href})
}
document.addEventListener('lab-language',updateReportLink);
