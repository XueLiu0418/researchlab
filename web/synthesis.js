// Only the current tab retains a batch. No publication text enters localStorage.
let batch=null,queue=[];
const modes={
 logRR:'RR 与 95% CI',logOR:'OR 与 95% CI',logHR:'HR 与 95% CI',diff:'均值差与 95% CI',
 RR:'两组事件数 → RR',OR:'两组事件数 → OR',MD:'两组均值与标准差',GEN:'其他可加效应与 SE'
};
const fields={event_t:'干预组事件数',event_c:'对照组事件数',n_t:'干预组总人数',n_c:'对照组总人数',
 mean_t:'干预组均值',mean_c:'对照组均值',sd_t:'干预组标准差',sd_c:'对照组标准差',estimate:'效应估计',lower:'95% 下限',upper:'95% 上限',effect:'可加效应量',se:'标准误'};
const states={pending:'待核对',included:'已核实纳入',excluded:'人工排除',duplicate:'重复记录'};
const keys=m=>m==='RR'||m==='OR'?['event_t','n_t','event_c','n_c']:m==='MD'?['mean_t','sd_t','n_t','mean_c','sd_c','n_c']:m==='GEN'?['effect','se']:['estimate','lower','upper'];
const metric=m=>m==='diff'||m.startsWith('log')?'GEN':m;
const suggested=c=>c?.metric==='binary'?'RR':c?.metric==='MD'?'diff':['RR','HR','OR'].includes(c?.metric)?'log'+c.metric:'GEN';
const matches=(mode,c)=>suggested(c)===mode||c?.metric==='binary'&&mode==='OR';
const now=()=>new Date().toISOString();
const asText=v=>String(v??'').trim();
function csv(rows){
 const cell=v=>{let s=String(v??'');if(typeof v==='string'&&/^\s*[=+@\-＝＋＠－]/u.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const cols=Object.keys(rows[0]);
 return '\ufeff'+[cols,...rows.map(r=>cols.map(k=>r[k]))].map(row=>row.map(cell).join(',')).join('\r\n');
}
function compute(mode,d){
 const a={};
 for(const k of keys(mode)){
   const raw=asText(d[k]),v=Number(raw);
   if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/.test(raw)||!Number.isFinite(v)||Math.abs(v)>1e12)throw Error('请逐项填写有限数值并核对单位。');
   if((k==='se'||k.startsWith('sd_'))&&v<=0)throw Error('标准误和标准差须为正数。');
   if((k.startsWith('n_')||k.startsWith('event_'))&&(!Number.isInteger(v)||v<(k.startsWith('event_')?0:mode==='MD'?2:1)))throw Error('事件数必须为非负整数，总人数为正整数，均值差每组至少两人。');
   a[k]=v;
 }
 if(mode==='RR'||mode==='OR'){
   if(a.event_t>a.n_t||a.event_c>a.n_c)throw Error('事件数不能超过组内总人数。');
   if(a.event_t+a.event_c===0||a.event_t+a.event_c===a.n_t+a.n_c)throw Error('双组均无事件或全为事件，不能用于此项合并。');
 }
 if('estimate' in a){
   const log=mode.startsWith('log'),f=log?Math.log:x=>x;
   if(log&&a.lower<=0||!(a.lower<a.estimate&&a.estimate<a.upper))throw Error('点估计须介于区间上下限之间。比值及其区间须大于零。');
   const se=(f(a.upper)-f(a.lower))/3.92;
   if(!(se>0&&Number.isFinite(se)))throw Error('区间无法换算为有效标准误。');
   return {effect:f(a.estimate),se};
 }
 return a;
}
function start(d,protocol){
 const records=d.records.map((r,i)=>({...r,id:r.id||String(i+1),candidates:r.candidates||[],
   status:r.duplicate_of?'duplicate':'pending',draft:null,confirmed:null,history:[]}));
 const first=records.find(r=>r.candidates.length&&r.decision==='建议纳入')||records.find(r=>r.candidates.length);
 const mode=suggested(first?.candidates[0]);
 return {records,protocol,mode,criteria:d.criteria||{},created:now(),demo:!!d.demo,warnings:d.warnings||[],
   current:Math.max(0,records.indexOf(first)),filter:'all'};
}
function draft(r,index){
 const c=r.candidates[index]||{};
 const d={index,study:asText(c.study||r.title).slice(0,160),quote:c.quote||(!r.candidates.length?r.summary:'')||'',
   locator:c.locator||r.locator||'',reason:r.duplicate_of?r.reason:(r.decision==='建议排除'?r.reason:''),
   checked:false,consistent:false};
 for(const k of keys(batch.mode))d[k]=c[k]??'';
 return d;
}
const included=()=>batch.records.filter(r=>r.status==='included');
function count(){
 const res={all:batch.records.length};
 for(const k of Object.keys(states))res[k]=batch.records.filter(r=>r.status===k).length;
 return res;
}
function track(r,status,reason){
 r.status=status;
 r.confirmed=status==='included'?{study:r.draft.study.trim(),...compute(batch.mode,r.draft)}:null;
 r.history.push({at:now(),status,reason,mode:batch.mode,draft:{...r.draft},approved:r.confirmed});
}
function validURL(s){
 try{const u=new URL(s);if(['https:','http:'].includes(u.protocol))return u.href}catch{}
 return '';
}

export async function mount(main,ctx){
 const {api,work,warn,ic,e,download}=ctx;
 const incoming=ctx.takeEvidence?.();
 queue=Array.isArray(incoming)?incoming.slice(0,20):[];
 main.innerHTML=`<div class="syn"><a href="#review" class="btn">进入系统综述工作台</a>
   <div class="sy-nav"><a href="#meta">${ic('left')} 自动 Meta 分析</a><a href="#evidence">检索文献 ${ic('diag')}</a></div>
   <div class="pagehead"><h1>证据筛选与数据提取</h1><p>按预设标准筛选文献，逐项对照原文，再将独立研究送入 Meta 分析。</p></div>
   <details id="sy-import" ${!batch||incoming?.length?'open':''}><summary>导入与初筛</summary>
    <div class="sy-input">
     <div>
       <label>粘贴题录、摘要或正文<textarea id="sy-text" maxlength="120000" rows="4" placeholder="每篇第一行写标题。多篇用单独一行 --- 分隔。"></textarea></label>
       <label>批量选择文字型 PDF<input type="file" multiple accept=".pdf,application/pdf" id="sy-files"></label>
       <small>最多 8 份 PDF，每份 15 MB、80 页，合计 50 MB。每批最多 40 条记录。扫描图片需先做 OCR。</small>
       <div id="sy-queue"></div>
     </div>
     <div>
       <label>研究问题与纳入标准<input id="sy-question" maxlength="500" placeholder="人群、干预、对照、结局、研究设计"></label>
       <div class="sy-two"><label>纳入词（全部命中）<input id="sy-include" maxlength="500" placeholder="可选，如再入院"></label>
       <label>排除词（任一命中）<input id="sy-exclude" maxlength="500" placeholder="可选，如综述"></label></div>
       <small>多个词用逗号分隔。排除词优先。研究问题仅用于记录，规则只读取关键词。</small>
       <div class="sy-actions"><button class="main" id="sy-run">筛选并提取 ${ic('right')}</button><a href="/api/synthesis/guide" download>下载录入说明</a></div>
       <div class="sy-actions"><small>模拟教学示例</small><button id="sy-demo">比值与区间</button><button id="sy-binary">两组事件数</button></div>
       <div id="sy-replace"></div>
     </div>
    </div>
   </details>
   <div id="sy-batch"></div>
   <div class="sy-notes"><p>本地规则只生成初筛建议和数值候选，可能漏提或匹配错误。题录不代表全文。图表数字、偏倚风险和重复队列需另行核实。</p>
   <p>流程参考 <a target="_blank" rel="noopener noreferrer" href="https://doi.org/10.1002/smmd.70045">MacAma</a> · <a target="_blank" rel="noopener noreferrer" href="https://kunheeryu.com/research/autometa/">AutoMETA</a>。此处不运行论文中的多智能体模型。</p></div>
 </div>`;
 const root=main.querySelector('.syn'),$=s=>root.querySelector(s);
 const queued=()=>{$('#sy-queue').innerHTML=queue.length?`<label class="sy-check"><input type="checkbox" id="sy-use" checked>已带入题录 <b>${queue.length}</b></label><details><summary>查看题录</summary>${queue.map(r=>`<small>${e(r.title)}</small>`).join('')}</details>`:''};
 queued();
 function extract(demo=''){
   if(batch&&!$('#sy-replace-ok')?.checked)return warn('请先下载当前日志并确认替换本批次。');
   const f=new FormData();
   if(demo)f.append('demo',demo);
   else{
     const pdfs=Array.from($('#sy-files').files);
     const t=$('#sy-text').value.trim(),evidence=$('#sy-use')?.checked?queue:[];
     if(!pdfs.length&&!t&&!evidence.length)return warn('请粘贴文献、选择 PDF 或从文献检索带入题录。');
     if(pdfs.length>8||pdfs.some(v=>v.size>15*1024*1024)||pdfs.reduce((a,v)=>a+v.size,0)>50*1024*1024)return warn('文件超限，请分批上传文字型 PDF。');
     pdfs.forEach(p=>f.append('pdfs',p));
     f.append('text',t);f.append('evidence',JSON.stringify(evidence));
     f.append('include',$('#sy-include').value);f.append('exclude',$('#sy-exclude').value);
   }
   return work('正在去重、筛选并定位候选数值',async()=>{
     if(window.FullResearch&&f.getAll('pdfs').length){
       const {readPDF}=await import('./study-agent.mjs?v=70f782790b3a66')
       const {sha}=await import('./labkit.mjs?v=70f782790b3a66')
       const pdfs=f.getAll('pdfs');f.delete('pdfs')
       for(const p of pdfs){
         const bytes=new Uint8Array(await p.arrayBuffer()),pages=await readPDF(bytes)
         if(pages.length>80||pages.join('').length>450000)throw Error('每篇 PDF 请控制在 80 页及 45 万字内。')
         f.append('pdfs',new File([JSON.stringify({pages,hash:await sha(bytes)})],p.name,{type:'application/json'}))
       }
     }
     const data=await api('synthesis/extract',f);
     if(!root.isConnected)return;
     if(!data.records?.length)throw Error('未取得可核对的记录。请检查文字或 PDF。');
     batch=start(data,demo?'':$('#sy-question').value);
     $('#sy-import').open=false;render();$('#sy-batch').scrollIntoView({block:'start'});
   });
 }
 $('#sy-run').onclick=()=>extract();
 $('#sy-demo').onclick=()=>extract('1');
 $('#sy-binary').onclick=()=>extract('binary');

 function render(){
   if(!batch)return;
   const {demo,criteria,warnings,protocol,mode}=batch;
   $('#sy-replace').innerHTML=`<label class="sy-check"><input type="checkbox" id="sy-replace-ok">再次提取会替换当前批次，确认替换</label>`;
   const rule=(a)=>e((Array.isArray(a)?a:[a]).filter(Boolean).join(' · ')||'—');
   $('#sy-batch').innerHTML=`
    <div class="sy-summary">
     <div class="sy-nav"><h2>复核工作台</h2><div class="sy-actions"><button id="sy-log">${ic('down')} 审阅日志 JSON</button><button id="sy-screen">筛选表 CSV</button></div></div>
     ${demo&&!warnings.some(t=>t.startsWith('教学模拟数据'))?'<p class="sy-demo">模拟教学数据，未引用真实论文。仅用于练习复核流程。</p>':''}
     ${protocol?`<p>${e(protocol)}</p>`:''}
     <div class="sy-actions"><small>纳入词</small><b>${rule(criteria.include)}</b><small>排除词</small><b>${rule(criteria.exclude)}</b></div>
     ${warnings.map(x=>`<p class="${x.startsWith('教学模拟数据')?'sy-demo':/^(效应量仅为|请核实研究)/.test(x)?'muted':'sy-warn'}">${e(x)}</p>`).join('')}
     <div id="sy-flows" role="group" aria-label="筛选进度"></div>
     <div class="sy-pool">
       <label>统一提取格式<select id="sy-mode">${Object.entries(modes).map(([v,k])=>`<option value="${v}" ${v===mode?'selected':''}>${k}</option>`).join('')}</select></label>
       <div><div class="sy-actions"><button id="sy-csv">${ic('down')} 已核实 CSV</button><button class="main" id="sy-send">送入 Meta 合并 ${ic('right')}</button></div><small id="sy-help"></small></div>
     </div>
     <small>换用其他格式会清除未确认的数值草稿。已有纳入记录时请先撤回纳入。刷新会清空批次，请及时下载日志。</small>
    </div>
    <div class="sy-review"><aside id="sy-list"></aside><section id="sy-edit"></section></div>`;
   $('#sy-mode').onchange=ev=>{
     if(included().length){ev.target.value=batch.mode;return}
     batch.mode=ev.target.value;
     batch.records.forEach(r=>{if(r.status==='pending')r.draft=null});render();
   };
   $('#sy-log').onclick=()=>download(new Blob([JSON.stringify({version:1,exported:now(),counts:count(),...batch},null,2)],{type:'application/json'}),'review-log.json');
   $('#sy-screen').onclick=()=>download(new Blob([csv(batch.records.map(r=>({
     id:r.id,title:r.title,doi:r.doi,url:r.url,source:r.source,duplicate_of:r.duplicate_of,
     suggested:r.decision,suggestion_reason:r.reason,review:r.status,review_reason:r.draft?.reason,
     locator:r.draft?.locator||r.locator,study:r.draft?.study,metric:batch.mode,
     checked_at:r.history.at(-1)?.at,simulation:batch.demo
   })))],{type:'text/csv;charset=utf-8'}),'screening.csv');
   function send(next){
     const rows=included().map(r=>r.confirmed);
     if(rows.length<(next?2:1)||next&&count().pending)return;
     const name='verified-'+(mode.startsWith('log')?'log-'+mode.slice(3):mode)+(demo?'-simulation':'')+'.csv';
     const file=new File([csv(rows)],name,{type:'text/csv;charset=utf-8'});
     if(next)ctx.sendMeta(file,metric(mode));else download(file,name);
   }
   $('#sy-csv').onclick=()=>send(false);
   $('#sy-send').onclick=()=>send(true);
   refresh();editor();
 }
 function refresh(){
   const n=count();
   $('#sy-flows').innerHTML=Object.entries({all:'全部记录',...states}).map(([s,title])=>
    `<button data-filter="${s}" aria-pressed="${batch.filter===s}"><b>${n[s]}</b><span>${title}</span></button>`).join('');
   $('#sy-flows').onclick=ev=>{
     const target=ev.target.closest('button');if(!target)return;
     batch.filter=target.dataset.filter;
     if(batch.filter!=='all')batch.current=batch.records.findIndex(r=>r.status===batch.filter);
     else if(batch.current<0)batch.current=0;
     refresh();editor();
   };
   $('#sy-mode').disabled=n.included>0;
   $('#sy-send').disabled=n.included<2||!!n.pending;$('#sy-csv').disabled=!n.included;
   $('#sy-help').textContent=n.pending?'请处理全部待核对记录。':n.included<2?'至少需要两项独立研究。':'已完成筛选，可合并已核实记录。';
   const top=$('#sy-list').scrollTop;
   $('#sy-list').innerHTML=batch.records.map((r,i)=>batch.filter==='all'||r.status===batch.filter?`
     <button data-row="${i}" aria-current="${batch.current===i}">
      <small>${i+1} / ${n.all}　<span class="sy-${r.status}">${states[r.status]}</span></small>
      <strong>${e(r.title)}</strong><small>${e(r.decision)} · <span>数值候选</span> ${r.candidates.length}</small>
     </button>`:'').join('')||'<p>该分类暂无记录。</p>';
   $('#sy-list').scrollTop=top;
   $('#sy-list').onclick=ev=>{
     const el=ev.target.closest('[data-row]');if(!el)return;
     batch.current=Number(el.dataset.row);refresh();editor();
   };
 }
 function advance(){
   const list=batch.records,i=batch.current;
   const next=list.findIndex((r,j)=>r.status==='pending'&&j>i);
   const first=next>=0?next:list.findIndex(r=>r.status==='pending');
   batch.filter=batch.filter==='pending'&&first>=0?'pending':'all';
   if(first>=0)batch.current=first;
   refresh();editor();
   $('#sy-list [aria-current="true"]')?.scrollIntoView({block:'nearest'});
   const focus=first<0?$('#sy-flows'):$('#sy-edit');
   if(focus.getBoundingClientRect().top<0||innerWidth<780)focus.scrollIntoView({block:'start'});
 }
 function editor(){
   const r=batch.records[batch.current],pane=$('#sy-edit'),m=batch.mode;
   if(!r){pane.replaceChildren();return}
   if(!r.draft)r.draft=draft(r,r.candidates.findIndex(c=>matches(m,c)));
   const d=r.draft,locked=r.status!=='pending',c=r.candidates[d.index];
   const url=validURL(r.url)||(/^10\.\d{4,9}\//.test(r.doi||'')?validURL('https://doi.org/'+r.doi):'');
   const label=x=>x.metric==='binary'?`${x.event_t}/${x.n_t} · ${x.event_c}/${x.n_c}`:`${x.metric} ${x.estimate} [${x.lower}, ${x.upper}]`;
   const select=r.candidates.map((v,j)=>`<option value="${j}" ${d.index===j?'selected':''} ${matches(m,v)?'':'disabled'}>${e(label(v))} · ${e(v.locator)}</option>`).join('');
   pane.innerHTML=`
    <div class="sy-nav"><small>${e(r.id)}　·　${e(r.source)}</small>${url?`<a href="${e(url)}" target="_blank" rel="noopener noreferrer">打开来源 ${ic('diag')}</a>`:''}</div>
    <h3>${e(r.title)}</h3>
    ${r.doi?`<small>DOI　${e(r.doi)}</small>`:''}
    <div class="sy-rule"><strong>${e(r.decision)}</strong>　${e(r.reason)} ${r.duplicate_of?`<span>重复于</span> ${e(r.duplicate_of)}`:''}</div>
    ${r.summary?`<details ${!c?'open':''}><summary>查看文本节选</summary><blockquote>${e(r.summary)}</blockquote></details>`:''}
    <fieldset ${locked?'disabled':''}>
     <label>数值候选<select id="sy-choice">${select}<option value="-1" ${!c?'selected':''}>手动录入原文数据</option></select></label>
     ${c?`<blockquote><small>${e(c.locator)}</small>${e(c.quote)}
      ${c.endpoint?`<small><b>终点</b>　${e(c.endpoint)}</small>`:''}${c.direction?`<small><b>比较方向</b>　${e(c.direction)}</small>`:''}</blockquote>`:'<small>请选择与当前格式一致的候选，或根据可核查的原文手动录入。不得推测缺失数据。</small>'}
     <div class="sy-two">
     <label>独立研究名称<input data-val="study" maxlength="160" value="${e(d.study)}"></label>
     <label>出处页码、表号或段落<input data-val="locator" maxlength="300" value="${e(d.locator)}"></label></div>
     <label>支持数值的原文摘录<textarea data-val="quote" rows="2">${e(d.quote)}</textarea></label>
     <div class="sy-values ${keys(m).length===4?'sy-four':''}">${keys(m).map(k=>`<label>${fields[k]}<input data-val="${k}" autocomplete="off" value="${e(d[k])}"></label>`).join('')}</div>
     <small id="sy-preview" aria-live="polite"></small>
     ${m.startsWith('log')||m==='diff'?'<small>按双侧正态近似，将拟合尺度上 95% 区间的宽度除以 3.92 得到 SE。比值取自然对数。非对称区间或其他置信水平请另行处理。</small>':m==='GEN'?'<small>仅限同一可加尺度的效应量与标准误。比值请先取自然对数，并使用对应的标准误。</small>':''}
     <label>纳入、排除或修订理由<input data-val="reason" maxlength="500" value="${e(d.reason)}" placeholder="排除或标记重复时必填"></label>
     <label class="sy-check"><input type="checkbox" data-val="checked" ${d.checked?'checked':''}>已查对原文位置、数值、组别方向、结局与时间窗</label>
     <label class="sy-check"><input type="checkbox" data-val="consistent" ${d.consistent?'checked':''}>研究相互独立，效应指标、单位与尺度一致</label>
    </fieldset>
    <div class="sy-actions">${locked?`<strong>${states[r.status]}</strong><button id="sy-undo">恢复待核对</button>`:`
     <button class="main" id="sy-accept">${ic('check')} 确认纳入</button>
     <button id="sy-reject">确认排除</button><button id="sy-dup">标记重复</button>`}
    </div>`;
   const preview=()=>{
     const out=$('#sy-preview');
     try{const row=compute(m,d);out.textContent='effect' in row?(m.startsWith('log')?'ln('+m.slice(3)+')':m==='diff'?'MD':'Effect')+' = '+row.effect.toPrecision(5)+'　SE = '+row.se.toPrecision(5):'';
     }catch(err){out.textContent=err.message}
   };
   preview();
   if(locked){
     $('#sy-undo').onclick=()=>{d.checked=d.consistent=false;track(r,'pending','reopened');batch.filter='all';refresh();editor()};
     return;
   }
   $('#sy-choice').onchange=ev=>{
     r.draft=draft(r,Number(ev.target.value));editor();
   };
   pane.querySelectorAll('[data-val]').forEach(el=>el.oninput=()=>{
     const key=el.dataset.val;
     if(el.type==='checkbox'){d[key]=el.checked;return}
     d[key]=el.value;
     if(key!=='reason'){
       d.checked=d.consistent=false;
       pane.querySelectorAll('input[type=checkbox]').forEach(n=>n.checked=false);preview();
     }
   });
   function decide(status){
     const reason=asText(d.reason);
     if(status==='included'){
       if(!asText(d.study)||!asText(d.locator)||!asText(d.quote))return warn('纳入前请填写研究名称、出处和原文摘录。');
       if(!d.checked||!d.consistent)return warn('请完成原文核对，并确认研究独立性和估计量一致性。');
       if(included().some(x=>x.confirmed.study.toLowerCase()===d.study.trim().toLowerCase()||
         (x.doi&&r.doi&&x.doi.toLowerCase()===r.doi.toLowerCase())||x.id===r.duplicate_of||x.duplicate_of===r.id||
         (x.duplicate_of&&x.duplicate_of===r.duplicate_of)))return warn('该研究或来源已纳入。请检查重复记录。');
       try{compute(m,d)}catch(err){return warn(err.message)}
     }else if(!reason)return warn('请记录排除或判定重复的具体理由。');
     track(r,status,reason||'Source and comparability confirmed');advance();
   }
   $('#sy-accept').onclick=()=>decide('included');
   $('#sy-reject').onclick=()=>decide('excluded');
   $('#sy-dup').onclick=()=>decide('duplicate');
 }
 render();
}
