import {t,h,save,select,field,styleSheet,listenWhileMounted} from './labkit.mjs?v=e268544052fa96'
import {label,checkset,answered,amend,journal,protocols,auditFile,loadAudit,current} from './protocol-store.mjs?v=e268544052fa96'
const button=(key,name,primary=false,attrs='')=>`<button type="button" class="lx-button ${primary?'lx-primary':''}" data-pc="${key}" ${attrs}>${h(name)}</button>`
const refs=(doc,ids)=>ids.map(k=>doc.references[k]).map(v=>`<a target="_blank" rel="noopener noreferrer" href="${h(v[1])}">${h(v[0])} ↗</a>`).join('')
const linkFor=k=>k==='models'?'#models/validate':['clinical','survival','advanced','stats','rna'].includes(k)?'#open/'+k:'#'+k
const options=()=>[['pending',t('未核对','Pending')],['query',t('需补充','To resolve')],['done',t('已核对','Checked')],['na',t('不适用','Not applicable')]]
const val=k=>t(...k)
function readingMethods(doc){
 const sections=[
 [t('从什么数据生成','Where values come from'),t('直接读取计算结果、组别、区间与图中数据，用 simple-statistics 复算摘要。不会上传图像去猜测差异。','The reader uses model outputs, groups, intervals and plotted values. It recomputes summaries with simple-statistics without sending images to a service.'),['statjs']],
 [t('如何分层写清楚','How the reading is organized'),t('借鉴可视化描述研究，将图形编码、数值模式、可支持的判断与适用边界分开。每张子图可单独打开。','Drawing on research in accessible description, we separate the visual encoding, observed values, supported claims and limits. Each panel has its own reading.'),['text','olli','alt']],
 [t('哪些话不能自动写','When to withhold a claim'),t('图表转文本研究记录了数值和事实错误。本平台用预设规则限制推断。外部位图没有对应的结构化结果时，只保留图源、作者说明和待核对项。','Chart-to-text research has documented factual errors. Explicit rules limit inference here. An unlinked bitmap retains its source and supplied notes without numerical guessing.'),['acl','asa']],
 [t('如何提交给合作者','What to share'),t('收录后可在图注集修改、排序、核对并导出 Word。可选择仅图注或图文版。分享前检查嵌入的图、变量名和小样本信息。','Collect readings in the notebook, then edit, reorder, review and export to Word. Choose text only or illustrated output. Check embedded images, variable names and sparse groups before sharing.'),['legends']]
 ]
 return `<div class="pc-learning">${sections.map(([a,b,r],i)=>`<div><span>0${i+1}</span><div><b>${a}</b><p>${b}</p><div class="pc-links">${refs(doc,r)}</div></div></div>`).join('')}</div>`
}
function tip(tip){return `<div class="pc-caution">${h(tip)}</div>`}
function journalRows(doc,key,mine){
 const log=journal().filter(r=>!mine||r.key===key).reverse()
 return `<div class="pc-journal">${log.length?log.map(r=>`<article><div><b>${h(label(r.key,t))}</b><small>${h(new Date(r.at).toLocaleString(t('zh-CN','en-GB')))}　·　${h(r.action)}</small></div><p>${Object.entries(r.meta).map(([k,v])=>`<span>${h(k)} ${h(v)}</span>`).join('')}</p></article>`).join(''):tip(t('暂无已记录的计算。切换到其他分析页面运行后可回到这里查看。','No recorded computations yet. Run an analysis, then return to this view.'))}</div>`
}
export async function showChecklist(el,firstKey,context=false){
 styleSheet();styleSheet('standards')
 const doc=await protocols()
 if(!el.isConnected)return
 const keys=Object.keys(doc.names).filter(k=>k!=='standards').sort((a,b)=>label(a,t).localeCompare(label(b,t),t('zh-CN','en')))
 let key=keys.includes(firstKey)?firstKey:'reading',pane='check',mine=!!context,query=''
 const $=s=>el.querySelector(s),rows=()=>doc.catalog[key].items
 function progress(){
    const set=checkset(key),completed=rows().filter((_,i)=>answered(set,i)).length,n=rows().length
    $('[data-progress]').textContent=t('已处理 '+completed+' / '+n,completed+' of '+n+' addressed')
    $('[data-scale]').style.width=(completed/n*100)+'%'
    for(const [i,r] of rows().entries()){
       const q=set.responses[i]||{}
       const holder=$('[data-pos="'+i+'"]')
       if(!holder)continue
       holder.dataset.state=answered(set,i)?'done':q.state==='query'?'query':'pending'
       const remark=holder.querySelector('small')
       remark.hidden=q.state!=='na'||!!q.note?.trim()
    }
 }
 const title=k=>label(k,t)
 function optionsList(){
    const list=keys.filter(k=>k!=='tabpfn'||key==='tabpfn'||!!query).filter(k=>!query||[k,...doc.names[k],...doc.catalog[k].refs.map(x=>doc.references[x][0])].join(' ').toLowerCase().includes(query))
    return list.map(k=>`<button type="button" data-pc="choose" data-select="${k}" aria-pressed="${k===key}"><span>${h(title(k))}</span><small>${doc.catalog[k].items.length}</small></button>`).join('')||tip(t('没有匹配的方法。','No matching modules.'))
 }
 function tasks(){
    const state=checkset(key)
    return `<div class="pc-items">${rows().map((v,i)=>{
       const rec=state.responses[i]||{}
       return `<section data-pos="${i}"><span class="pc-no">${String(i+1).padStart(2,'0')}</span>
       <div><label for="pc-state-${i}">${h(val(v))}</label>
       <div class="pc-assign"><select id="pc-state-${i}" data-item="${i}" data-field="state">${options().map(([id,n])=>`<option value="${id}" ${id===rec.state?'selected':''}>${n}</option>`).join('')}</select>
       <textarea aria-label="${t('核对说明','Evidence note')} ${i+1}" rows="1" maxlength="1400" data-item="${i}" data-field="note" placeholder="${t('表号、证据出处、限制或不适用原因','Table, evidence, concern or reason for exclusion')}">${h(rec.note)}</textarea></div>
       <small hidden>${t('请记录不适用的原因。','Please explain the exclusion.')}</small></div></section>`
    }).join('')}</div>`
 }
 function render(){
    const state=checkset(key),spec=doc.catalog[key]
    const intro=t('按研究问题核查方法、结果与报告。勾选反映作者的核对记录，不代表期刊或软件认证。','Review methods, findings and reporting for your research question. Entries record author judgement and confer no certification.')
    const tabs=[['check',t('逐项核对','Checklist')],['sources',t('方法依据','Sources')],['log',t('运行摘要','Run summaries')]]
    const flags=[state.imported?t('导入了历史声明，请比对新分析。','Imported attestations. Reconcile with the current analysis.'):'',state.rerun?t('已重算，原核对状态重置，原备注保留。','New run. Status reset and earlier notes retained.'):''].filter(Boolean)
    el.innerHTML=`<div class="lx-head"><div><div class="lx-kicker">RESEARCHLAB　/　${t('方法与报告','Methods and reporting')}</div>
    <h1>${t('论文规范与核查','Reporting checks')}</h1>${context?'':'<p>'+intro+'</p>'}</div>
    <div class="lx-controls">${context?button('close',t('返回分析','Back to analysis')):`<a href="#reading">${t('图注集','Notebook')} →</a>`}</div></div>
    <div class="pc-grid">${context?'':`<aside>${field('filter',t('查询模块或文献','Search methods or sources'),query,'type="search" autocomplete="off"')}<div class="pc-list">${optionsList()}</div></aside>`}
    <div class="pc-panel">
    <div class="pc-header"><div class="lx-between">
    ${context?select('key',t('核对范围','Module'),keys.map(k=>[k,title(k)]),key):`<h2>${h(title(key))}</h2>`}
    <div class="lx-controls"><span data-progress></span>${context?'':`<a href="${linkFor(key)}">${t('打开模块','Open module')} ↗</a>`}</div></div>
    <div class="pc-track"><i data-scale></i></div>
    <div class="pc-tabs">${tabs.map(([id,n])=>button('tab',n,false,'aria-pressed="'+(id===pane)+'" data-tab="'+id+'"')).join('')}</div></div>
    ${pane==='check'?`<div class="pc-inner">${tip(val(spec.limit))}
     ${flags.map(tip).join('')}
     ${field('caseLabel',t('研究代号或方案版本','Study code or protocol version'),state.caseLabel,'maxlength="130" placeholder="'+t('请勿填写身份信息','Do not enter identifiers')+'"')}
     ${tasks()}</div>`:pane==='sources'?`<div class="pc-inner">${key==='reading'?readingMethods(doc):`<h3>${t('报告指南、方法与实例','Reporting guides, methods and examples')}</h3><div class="pc-links pc-sources">${refs(doc,spec.refs)}</div>${tip(t('下列读图原则适用于所有模块。','These reading principles apply across modules.'))}${readingMethods(doc)}`}</div>`:
     `<div class="pc-inner">${tip(t('仅列本页部分已完成计算的时间、方法与数量。刷新后清除，完整复算需另存各模块的研究包。','Selected run times, methods and counts from this tab. Refresh clears them. Save the analysis bundle separately to reproduce a run.'))}
      <label><input type="checkbox" name="mine" ${mine?'checked':''}> ${t('只看当前模块','Current module only')}</label>${journalRows(doc,key,mine)}</div>`}
    <div class="pc-bottom"><div class="lx-controls">${button('summary',t('文字清单','Text checklist'))}${button('save',t('导出核查记录','Export audit'),true)}
     <label class="lx-button">${t('导入记录','Import audit')}<input type="file" hidden name="audit" accept=".json"></label></div>
     <small role="status">${t('本页暂存。导出包括本模块备注和运行摘要，无原始数据行。','In this tab only. Export includes notes and run summaries for this module, without raw records.')}</small></div>
    </div></div>`
    progress()
 }
 function plainText(){
    const rec=checkset(key)
    return [title(key),rec.caseLabel,val(doc.catalog[key].limit),...rows().map((v,i)=>{
      const row=rec.responses[i]||{}
      return (i+1)+'. '+val(v)+'\n'+(options().find(r=>r[0]===row.state)||options()[0])[1]+'　'+(row.note||'')
    }),...doc.catalog[key].refs.map(k=>doc.references[k].join('　'))].join('\n\n')
 }
 el.oninput=e=>{
    const target=e.target,d=target.dataset
    if(target.name==='filter'){query=target.value.toLowerCase().trim();$('.pc-list').innerHTML=optionsList()}
    if(target.name==='caseLabel')amend(key,-1,{caseLabel:target.value})
    if(d.field){amend(key,+d.item,{[d.field]:target.value});progress()}
 }
 el.onchange=async e=>{
    const a=e.target
    if(a.name==='mine'){mine=a.checked;render()}
    if(a.name==='key'){key=a.value;render()}
    if(a.dataset.field==='state'){amend(key,+a.dataset.item,{state:a.value});progress()}
    if(a.name==='audit'&&a.files?.length){
       try{
         const file=a.files[0]
         if(file.size>500000)throw Error()
         if(checkset(key).modified&&!window.confirm(t('以旧记录替换此模块当前核查项？','Replace the current checklist with this record?')))return
         await loadAudit(await file.text(),key);pane='check';render()
       }catch{ $('.pc-bottom small').textContent=t('文件无法核对。请检查对应模块、版本或校验值。','Check the file, selected module, revision and checksum.') }
    }
 }
 el.onclick=async e=>{
    const a=e.target.closest('[data-pc]')
    if(!a)return
    const c=a.dataset.pc
    if(c==='close')return el.closest('dialog')?.close()
    if(['tab','choose'].includes(c)){
       const pos=$('.pc-list')?.scrollTop
       if(c==='choose')key=a.dataset.select
       else pane=a.dataset.tab
       render()
       if(pos)$('.pc-list').scrollTop=pos
       return
    }
    try{
      const name='ResearchLab-'+key+'-checklist'
      if(c==='save')save(name+'.json',await auditFile(key),'application/json')
      if(c==='summary')save(name+'.txt','\ufeff'+plainText(),'text/plain;charset=utf-8')
      $('.pc-bottom small').textContent=t('已导出当前模块的核查记录。','Checklist exported for this module.')
    }catch(err){$('.pc-bottom small').textContent=err.message}
 }
 listenWhileMounted(el,render)
 render()
}
export async function mount(main){
 main.innerHTML='<section class="lx pc" translate="no"></section>'
 await showChecklist(main.firstElementChild,location.hash.split('/')[1]||'reading')
}
