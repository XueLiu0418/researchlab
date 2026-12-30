/* User-confirmed evidence and field mappings. No network queries from the planner. */
function workflowPanel(d){
 const w=d.workflow;if(!w)return '';
 const fields=w.audit.fields,refs=[...evidenceQueue,...w.evidence].filter((x,i,a)=>a.findIndex(y=>y.title===x.title)===i);
 const pico={P:'P　研究人群 / 样本',I:'I / E　干预或暴露',C:'C　对照',O:'O　研究终点'};
 const optionList=(a,v)=>a.map(x=>option(x,x||'未注明',v)).join('');
 const rows=fields.map((x,i)=>`<tr data-audit="${i}"><td>${e(x.name)}${x.possible_late?' <b title="字段名疑似涉及结局或随访">时点?</b>':''}</td><td>${x.missing} / ${x.extreme}</td><td><input aria-label="单位" maxlength="100" value="${e(x.unit)}"></td><td><input aria-label="标准编码" maxlength="120" placeholder="如 LOINC"></td><td><select aria-label="测量时间">${optionList(['','基线','随访','结局时','结局后'],'')}</select></td></tr>`).join('');
 d.candidates=refs;
 return `<div id="workflow"><div class="line"><strong>协作流程</strong><label class="check"><input type="checkbox" id="expert">展开专家设置</label></div>
 <div class="flow-rail">${[...w.steps,{role:'计算执行'},{role:'结果整合'}].map((x,i)=>`<span class="${i<4?'done':''}" title="${e(x.detail||'确认后执行')}">${i+1}　${e(x.role)}</span>`).join('')}</div>
 <details><summary>研究问题与证据　<small>${refs.length} 条候选</small></summary>
 <small>可修订研究定义。留空时以最终选定的分析参数为准。文字定义不改变数据筛选范围。</small>
 <div class="fields space">${Object.entries(pico).map(([k,v])=>`<label class="field">${v}<input maxlength="500" id="pico-${k}" placeholder="${e(w.pico[k]||'可选')}"></label>`).join('')}</div>
 <small>只关联你选中的来源。标记「已核对」前请查阅原文并核实位置。候选依据不会自动成为论文引用。</small>
 ${refs.map((x,i)=>`<div class="flow-ref"><label class="check"><input type="checkbox" data-ref="${i}" ${evidenceQueue.includes(x)?'checked':''}><span>${e(x.title)}　${/^https?:\/\//.test(x.url)?`<a href="${e(x.url)}" target="_blank" rel="noreferrer">原文 ↗</a>`:''}</span></label>
 <small>${e(x.kind)}　${e(x.doi)}　${e(x.summary)}</small><div class="flow-entry"><input aria-label="证据位置" placeholder="页码、图表或原文位置" value="${e(x.locator)}" maxlength="180"><select aria-label="核验状态">${optionList(['待核对','已核对','存在冲突'],x.status)}</select></div></div>`).join('')}
 <div class="space"><small>需要补充来源时，可先从 <a href="#evidence">证据检索与筛选</a> 带入已选题录，然后回到本方案。</small></div></details>
 <details><summary>字段映射与质控　<small>${fields.length} 个字段${d.lineage?' · 已校验整理记录':''}</small></summary>
 <small>${e(w.audit.screen)}　临床或 Cox 模型不可使用标记为结局后获取的变量。单位标注只作记录，数值换算请在数据编织中执行。</small>
 ${w.audit.flags.length?`<div class="warning">${w.audit.flags.map(e).join('；')}</div>`:''}
 <div class="flow-audit"><table><thead><tr><th>字段</th><th>缺失 / 极值</th><th>单位</th><th>标准编码</th><th>采集时点</th></tr></thead><tbody>${rows}</tbody></table></div>
 ${d.lineage?`<details><summary>输入指纹和处理记录</summary><pre>${e(JSON.stringify(d.lineage,null,2))}</pre></details>`:''}</details>
 <small class="space">点击下方按钮即确认本次方法、变量、分组和数据来源。</small></div>`
}
function workflowInput(d){
 const context={confirmed:true,expert:!!$('#expert')?.checked,pico:{},fields:Object.create(null),evidence:[]};
 for(const k of ['P','I','C','O'])if($('#pico-'+k)?.value)context.pico[k]=$('#pico-'+k).value;
 $$('[data-audit]').forEach(tr=>{
    const [u,c]=tr.querySelectorAll('input'),t=tr.querySelector('select');
    const x=d.workflow.audit.fields[+tr.dataset.audit];
    if(c.value||t.value||u.value!==x.unit)context.fields[x.name]={unit:u.value,code:c.value,timing:t.value}
 });
 $$('[data-ref]:checked').forEach(box=>{
   const row=box.closest('.flow-ref');context.evidence.push({...d.candidates[+box.dataset.ref],locator:row.querySelector('input[aria-label]').value,status:row.querySelector('select').value})
 });
 return context
}
function configureFlow(d){
 listen('#expert',()=>$$('#workflow>details').forEach(x=>x.open=$('#expert').checked),'change');
 const saved=d.config;if(!saved)return;
 for(const k in saved.pico)$('#pico-'+k).value=saved.pico[k];
 $$('[data-audit]').forEach(tr=>{
   const v=saved.fields[d.workflow.audit.fields[+tr.dataset.audit].name];if(!v)return;
   const [x,y]=tr.querySelectorAll('input');x.value=v.unit;y.value=v.code;tr.querySelector('select').value=v.timing
 });
 $$('[data-ref]').forEach(box=>{
   const item=saved.evidence.find(x=>x.title===d.candidates[+box.dataset.ref].title);if(!item)return;
   box.checked=true;const row=box.closest('.flow-ref');row.querySelector('input[aria-label]').value=item.locator;row.querySelector('select').value=item.status
 });
 $('#expert').checked=saved.expert;$('#expert').dispatchEvent(new Event('change'))
}
function reviewSection(r){
 const t=r.trace;
 return `<section class="box"><div class="line"><h2>结果复核与论文草稿</h2>${t?`<a download href="/api/results/${r.key}/download/trace.json">下载审计记录</a>`:''}</div>
 ${t?`<details class="space"><summary>协作记录、字段与证据</summary>
 <div class="details">${t.steps.slice(0,-1).map(x=>`<p><strong>${e(x.role)}</strong>　${e(x.detail)}</p>`).join('')}</div>
 <p class="details">${Object.entries(t.pico).filter(x=>x[1]).map(([k,v])=>e(k)+'　'+e(v)).join('　·　')}</p>
 ${t.selected.map(x=>`<p class="details">${e(x.status)}　${e(x.title)}　${e(x.doi)}　${e(x.locator)}</p>`).join('')||'<small>未关联文献。</small>'}
 <div class="space"><a href="/api/results/${r.key}/download/dictionary.csv" download>下载字段字典与质控结果</a></div></details>`:'<small>此记录生成于流程升级前，未留存方案复核轨迹。</small>'}
 <div id="reviewBox" class="space"></div><div class="actions space"><button id="manuscript">下载待复核草稿</button><button id="checkedDraft" class="main" hidden>下载复核版方法与结果</button></div>
 <small class="space">复核版保留运行指纹，只列出手动核对过的证据。复核后如需修改，请调整方案并重新运行。</small></section>`
}
async function showReview(r){
 const path='results/'+r.key+'/review',box=$('#reviewBox');
 function renderCheck(v){
   if(!box.isConnected)return;
   if(v.fingerprint){
     box.innerHTML=`<div class="info">已于 ${e(date(v.time))} 完成复核　·　指纹 ${e(v.fingerprint.slice(0,16))}<br>${e(v.note)}</div>`;
     $('#checkedDraft').hidden=false;
     $('#checkedDraft').onclick=()=>work('正在核对冻结记录',async()=>{
       const check=await api(path);if(check.fingerprint!==v.fingerprint)throw Error('记录有变，请重新复核。');
       const sources=(r.trace?.selected||[]).filter(x=>x.status==='已核对').map(x=>[x.title,x.doi||x.url,x.locator].join('　'));
       const draft=makePaper(r).replace('待复核草稿','研究者复核版')+'\n\n## 已核对的文献\n\n'+(sources.join('\n\n')||'未关联已核对文献。')+'\n\n## 复核记录\n\n'+v.time+'　'+v.note+'\n\n'+v.fingerprint;
       downloadBlob(new Blob([LabLang.t(draft)],{type:'text/markdown;charset=utf-8'}),'reviewed-'+r.key.slice(0,8)+'.md')
     });return
   }
   box.innerHTML=`<div class="stack"><label class="field">复核意见<textarea id="reviewComment" maxlength="800" rows="2" placeholder="可记录适用人群、偏倚来源、冲突证据的处理方式…"></textarea></label><label class="check"><input type="checkbox" id="verify">我已检查样本量、统计量及方向、单位、图表与来源。</label><div><button id="freeze">确认并冻结本次结果</button></div></div>`;
   $('#freeze').onclick=()=>work('正在校验清单与结果文件',async()=>renderCheck(await api(path,{verified:$('#verify').checked,note:$('#reviewComment').value})))
 }
 try{renderCheck(await api(path))}catch(err){box.textContent=err.message}
}
