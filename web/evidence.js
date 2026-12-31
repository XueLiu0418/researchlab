// Screening is retained only in this page's memory, never in browser storage.
const papers=[],logs=[];
const fields={title:'题名',authors:'作者',journal:'期刊',version:'出版日期或版本',pmid:'PMID',doi:'DOI',url:'来源链接',kind:'来源类型',source:'检索库',query:'检索词',searched:'检索时间 UTC',screen:'筛选决定',reason:'筛选理由',status:'复核状态',locator:'原文位置',summary:'证据备注'};
const topics={'':'全部领域',clinical:'临床预测',rna:'转录组',stats:'常规统计',advanced:'进阶统计',survival:'生存分析',meta:'Meta 分析',radiomics:'影像组学',reconstruct:'三维重建',multimodal:'多模态',multiomics:'多组学',gbd:'疾病负担',prep:'数据治理',evidence:'文献筛选',dynamics:'分子动力学',cfd:'计算流体',gel:'凝胶分析'};
const norm=v=>String(v||'').trim().toLowerCase().replace(/^https?:\/\/(?:dx\.)?doi\.org\//,'');
function existing(v){
 return papers.find(item=>(v.doi&&item.doi&&norm(item.doi)===norm(v.doi))||(v.pmid&&item.pmid===v.pmid)||item.url===v.url);
}
function csv(rows){
 const cell=value=>{
   let text=String(value??'');if(/^\s*[=+\-@＝＋－＠]/.test(text))text="'"+text;
   return '"'+text.replaceAll('"','""')+'"';
 };
 return '\uFEFF'+[Object.values(fields),...rows.map(x=>Object.keys(fields).map(k=>x[k]))].map(r=>r.map(cell).join(',')).join('\r\n');
}
export async function mount(main,ctx){
 const {api,e,ic,work,warn,download,attachEvidence}=ctx;
 const dom=document.createElement('div');dom.className='evLab';main.replaceChildren(dom);
 const $=s=>dom.querySelector(s);
 const options=(items,current)=>items.map(v=>`<option ${v===current?'selected':''}>${e(v)}</option>`).join('');
 dom.innerHTML=`<div class="bar"><a href="#home">${ic('left')} 返回工作台</a><a href="https://pubmed.ncbi.nlm.nih.gov/help/" target="_blank" rel="noopener">PubMed 检索语法 ↗</a></div>
 <div class="pagehead"><h1>证据检索与筛选</h1><p>检索研究依据，记录纳排理由与原文位置。可将选中的证据带到下一次分析的方案确认页。</p></div>
 <section class="box">
 <form id="evForm">
 <div class="evTop"><div class="evTabs"><button type="button" id="evLocal" aria-pressed="true">本地知识库</button><button type="button" id="evOnline" aria-pressed="false">PubMed</button></div>
 <div class="evGroup"><select id="evField" aria-label="研究领域">${Object.entries(topics).map(([k,v])=>`<option value="${k}">${e(v)}</option>`).join('')}</select>
 <select id="evLimit" aria-label="最多返回条数">${[5,10,20,40].map(n=>`<option value="${n}" ${n===10?'selected':''}>前 ${n} 条</option>`).join('')}</select></div></div>
 <div class="evSearch"><input id="evQuery" type="search" autocomplete="off" maxlength="360" aria-label="检索词" placeholder="输入研究主题或方法，如校准、配对、FDR、Cox"><button class="main" id="evGo" type="submit">本地检索</button></div>
 <small id="evHelp">本机按关键词和研究领域匹配方法文档、报告指南及示例来源。留空可列出全部候选。</small>
 </form>
 <div class="actions space"><label class="btn" style="position:relative;overflow:hidden">导入 NBIB / RIS / JSON<input type="file" multiple id="evImport" accept=".nbib,.ris,.json,.bib,.csv,.tsv" style="position:absolute;inset:0;opacity:0;cursor:pointer" aria-label="导入题录"></label><a class="btn" href="#review">系统综述工作台</a></div><div id="evReport"></div></section>
 <section class="box"><div class="evTop"><h2>筛选工作区</h2><div class="evGroup"><button id="evCSV">${ic('down')} 去重题录 CSV</button><button id="evLog">检索与筛选记录</button></div></div>
 <div class="evTop evFilter"><div class="evGroup"><select id="evView" aria-label="筛选范围">${options(['本次检索','累计全部','待筛选','纳入','排除'],'累计全部')}</select><span id="evCount"></span></div><button id="evProject">纳入研究项目</button><button id="evAttach" class="main">暂存勾选证据 ${ic('right')}</button></div>
 <div id="evNote" role="status"></div><div id="evRows"></div>
 <div class="evTop"><small>数据只保留到本页刷新。请在刷新前下载记录。筛选结果和纳入数仅用于工作记录，不能替代系统综述的全文复核。</small><button id="evClear" class="text">清空工作区</button></div></section>`;
 let source='local',latest=[],lastQuery={local:'',pubmed:''},confirmClear=0;
 const checked=()=>papers.filter(p=>p.chosen);
 function change(s){
  lastQuery[source]=$('#evQuery').value;source=s;
  const online=s==='pubmed';
  $('#evLocal').setAttribute('aria-pressed',!online);$('#evOnline').setAttribute('aria-pressed',online);
  $('#evField').hidden=online;$('#evQuery').value=lastQuery[s];
  $('#evQuery').placeholder=online?'例如  "TRIPOD+AI"[Title]  或  heart failure AND calibration':'输入研究主题或方法，如校准、配对、FDR、Cox';
  $('#evGo').textContent=online?'检索 PubMed':'本地检索';
  $('#evHelp').textContent=online?'点击检索将把上方检索词发送给美国 NCBI。请仅输入公开文献检索词，不要输入病历、身份信息或保密研究内容。返回题录，不自动读取全文。':'本机按关键词和领域匹配，留空可列出候选资料。本地检索不会联网。';
  if(online&&window.FullResearch){$('#evHelp').textContent='浏览器版通过 PubMed 原站检索。返回后可导入题录。'}$('#evLimit').hidden=!!(online&&window.FullResearch);
  $('#evReport').textContent='';
  $('#evQuery').focus();
 }
 $('#evLocal').onclick=()=>change('local');$('#evOnline').onclick=()=>change('pubmed');
 function counts(){
  const n=screen=>papers.filter(p=>p.screen===screen).length;
  $('#evCount').textContent=`累计 ${papers.length} 条　纳入 ${n('纳入')}　排除 ${n('排除')}　勾选 ${checked().length}${checked().length>20?'（最多 20 条）':''}`;
  $('#evCSV').disabled=!papers.length;$('#evLog').disabled=!logs.length;
 }
 function display(){
  const filter=$('#evView').value;
  const list=filter==='本次检索'?latest:filter==='累计全部'?papers:papers.filter(p=>p.screen===filter);
  counts();
  $('#evRows').innerHTML=list.map((p,i)=>`<article class="evPaper">
    <div><input type="checkbox" aria-label="勾选第 ${i+1} 条证据" data-key="chosen" ${p.chosen?'checked':''} ${p.screen==='排除'?'disabled':''}></div>
    <div><div class="evMeta"><b>${e(p.kind)}</b>${p.version?e(p.version):''} ${p.pmid?'PMID '+e(p.pmid):''}</div>
    <h3><a href="${e(p.url)}" target="_blank" rel="noopener noreferrer">${e(p.title)} ↗</a></h3>
    ${p.authors?`<small>${e(p.authors.split(', ').slice(0,4).join(', '))}${p.authors.split(', ').length>4?' et al.':''}　${e(p.journal)}</small>`:''}
    <div class="evSummary">${e(p.summary)}</div>
    <div class="evLinks">${p.doi?`<a href="https://doi.org/${e(p.doi)}" target="_blank" rel="noopener noreferrer">DOI ${e(p.doi)}</a>`:''}<span>${e(p.locator)}</span></div>
    <div class="evDecision"><select data-key="screen" aria-label="筛选决定">${options(['待筛选','纳入','排除'],p.screen)}</select>
    <input data-key="reason" aria-label="筛选理由" value="${e(p.reason)}" maxlength="400" placeholder="记录纳入或排除理由"></div>
    <details><summary>核对原文与来源　·　${e(p.status)}</summary>
    <div class="evDecision"><select data-key="status" aria-label="复核状态">${options(['待核对','已核对','存在冲突'],p.status)}</select>
    <input data-key="locator" value="${e(p.locator)}" maxlength="180" aria-label="原文位置" placeholder="页码、图表号、段落或数据字段"></div>
    <textarea data-key="summary" rows="2" maxlength="800" aria-label="证据备注">${e(p.summary)}</textarea>
    <small>${e(p.source==='local'?'本地知识库':'PubMed')}　${e(p.searched)}　${e(p.query||'未指定关键词')}</small>
    </details></div></article>`).join('')||'<p class="evNone">当前范围没有题录。可更换检索词、研究领域或筛选范围。</p>';
  dom.querySelectorAll('.evPaper').forEach((node,i)=>{
    const p=list[i];
    node.querySelectorAll('[data-key]').forEach(el=>{
     el.oninput=()=>{
       const key=el.dataset.key;
       p[key]=key==='chosen'?el.checked:el.value;
       if(key==='screen'){
        const excluded=p.screen==='排除',check=node.querySelector('[data-key="chosen"]');
        if(excluded)p.chosen=false;
        check.checked=p.chosen;check.disabled=excluded;
       }
       if(key==='status')node.querySelector('summary').textContent='核对原文与来源　·　'+p.status;
       if(key==='summary')node.querySelector('.evSummary').textContent=p.summary;
       if(key==='locator')node.querySelector('.evLinks span').textContent=p.locator;
       counts();$('#evNote').textContent='';
     };
    });
  });
 }
 $('#evImport').onchange=ev=>work('正在导入文献题录',async()=>{
    const {fromText}=await import('./study-agent.mjs?v=177c2bbdd63b0f')
    const files=Array.from(ev.target.files||[])
    if(!files.length)return
    const cand=[]
    for(const f of files){
       if(f.size>12*1024**2)throw Error('请分批导入文献。')
       for(const s of fromText(await f.text(),f.name,{})){
          if(cand.length>=2000)throw Error('每批最多 2000 条。')
          const title=String(s.study||'').slice(0,400)
          const pmid=/^\d{1,12}$/.test(s.pmid||'')?String(s.pmid):''
          const doi=String(s.doi||'').slice(0,150).replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'')
          const link=pmid?'https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/':doi?'https://doi.org/'+encodeURI(doi):'https://pubmed.ncbi.nlm.nih.gov/?term='+encodeURIComponent(title)
          cand.push({title,pmid,doi,url:link,authors:'',journal:'',version:'',kind:'题录导入',source:'import',query:$('#evQuery').value,searched:new Date().toISOString(),status:'待核对',locator:'',summary:String(s.abstract||'').slice(0,3000),chosen:false,screen:'待筛选',reason:''})
       }
    }
    latest=[];let added=0
    for(const row of cand){
       let p=existing(row)
       if(!p){papers.push(row);added++;p=row}
       if(!latest.includes(p))latest.push(p)
    }
    logs.push({query:$('#evQuery').value,source:'import',number:cand.length,added,ts:new Date().toISOString()})
    $('#evView').value='本次检索';$('#evReport').textContent='+'+added+' / '+cand.length;display();ev.target.value=''
 })
 async function search(){
  const query=$('#evQuery').value.trim();
  if(source==='pubmed'&&!query)return warn('请先填写需要发送给 PubMed 的检索词。');
  if(source==='pubmed'&&window.FullResearch){
    const url='https://pubmed.ncbi.nlm.nih.gov/?term='+encodeURIComponent(query)
    window.open(url,'_blank','noopener,noreferrer')
    $('#evReport').textContent='浏览器版通过 PubMed 原站检索。返回后可导入题录。'
    logs.push({query,source:'pubmed',opened:new Date().toISOString(),url})
    counts();return
  }
  await work(source==='pubmed'?'正在从 PubMed 获取题录':'正在匹配本地知识库',async()=>{
   const cfg={source,query,agent:source==='local'?$('#evField').value:'',limit:Number($('#evLimit').value),send:source==='pubmed'};
   const {items,...meta}=await api('evidence/search',cfg);
   latest=[];let added=0;
   for(const item of items){
    let p=existing(item);
    if(!p){p={...item,screen:'待筛选',chosen:false,reason:''};papers.push(p);added++}
    else if(item.pmid){for(const key of ['pmid','authors','journal','version'])if(!p[key])p[key]=item[key]}
    if(!latest.includes(p))latest.push(p);
   }
   logs.push({...meta,added,results:items.map(p=>({doi:p.doi,pmid:p.pmid,title:p.title,url:p.url}))});
   $('#evView').value='本次检索';
   $('#evReport').textContent=`${source==='local'?'本地知识库':'PubMed'} 共命中 ${meta.total} 条，返回 ${meta.returned} 条，新增 ${added} 条，去重 ${meta.returned-added} 条。${meta.translation?' PubMed 实际检索式　'+meta.translation:''}`;
   display();
  });
 }
 $('#evForm').onsubmit=ev=>{ev.preventDefault();search()};$('#evView').onchange=display;
 $('#evCSV').onclick=()=>download(new Blob([csv(papers)],{type:'text/csv;charset=utf-8'}),'evidence_records.csv');
 $('#evLog').onclick=()=>download(new Blob([JSON.stringify({queries:logs,records:papers},null,2)],{type:'application/json'}),'evidence_screening.json');
 $('#evProject').onclick=async()=>{const v=checked();if(!v.length||v.length>20)return warn('请先勾选 1 至 20 条候选证据，排除条目不参与关联。');const {sendTo}=await import('./handoffs.mjs?v=177c2bbdd63b0f');sendTo('workspace',{sources:v.map(q=>({...q}))})};
 $('#evAttach').onclick=()=>{
   const rows=checked();if(!rows.length||rows.length>20)return warn('请先勾选 1 至 20 条候选证据，排除条目不参与关联。');
   if(rows.some(p=>p.status==='已核对'&&(!p.locator.trim()||!p.summary.trim()||/^PMID \d+$/.test(p.locator)||p.summary.startsWith('仅检索到题录'))))return warn('标注“已核对”的文献需要具体原文位置和证据备注。仅有 PMID 时请保持待核对。');
   attachEvidence(rows.map(p=>({...p})));$('#evNote').textContent=`已暂存 ${rows.length} 条。打开下一份分析方案时，请确认适用性和核对状态。再次暂存会替换上一批。`;
 };
 $('#evClear').onclick=()=>{
   if(Date.now()>confirmClear){confirmClear=Date.now()+4500;return warn('再点击一次将清除当前页的全部筛选与暂存记录。')}
   papers.length=logs.length=latest.length=0;attachEvidence([]);confirmClear=0;$('#evReport').textContent=$('#evNote').textContent='';display();
 };
 if(!logs.length)await search();else display();
}
