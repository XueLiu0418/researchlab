import {h,t,styleSheet,listenWhileMounted,useButtons,save,zip,slug} from './labkit.mjs?v=ec74853b0a8b68'
import {control as b,artButtons,optionsChanged} from './analysis-plate.mjs?v=ec74853b0a8b68'
import {modes,inputs,defaultOptions,queryNames,nameKey,analyze,goJob,overlapJob,heatJob,sourceFiles,tissues} from './gt-core.mjs?v=ec74853b0a8b68'
import {top,canvas,sourcePane,localForm,form,browse,viewRows,csvOut,downloadResults,simulation,tk} from './gt-view.mjs?v=ec74853b0a8b68'
import {gtFigure} from './gt-art.mjs?v=ec74853b0a8b68'
import {receive,sendTo} from './handoffs.mjs?v=ec74853b0a8b68'
import {toCSV,need} from './bio-parse.mjs?v=ec74853b0a8b68'
const lang=()=>t('zh','en')
const saved=new Map()
const initial=q=>/pQTL|顺式|变异/i.test(q)?'cis':/异构体|isoform|ENST\d/i.test(q)?'iso':/32|RNA|组织特异|表达图谱/i.test(q)?'atlas':'effect'
export async function mount(main,ctx){
 styleSheet();styleSheet('clinical-art');styleSheet('biofig');styleSheet('proteome')
 const el=document.createElement('div')
 el.className='lx bf-page gt-shell';el.setAttribute('translate','no');main.replaceChildren(el)
 const $=s=>el.querySelector(s),item=k=>$('[name="'+k+'"]')
 const incoming=receive('proteome'),slugMode=location.hash.split('/')[1]
 let k=modes.includes(slugMode)?slugMode:initial(incoming?.question)
 let local=null,s=null,fig=null,source=null,choices=[],page=0,table=null,stale=false,token=0,notice='',feedback='',w=null
 let v=defaultOptions()
 const updates=()=>{if($('[data-dirty]'))$('[data-dirty]').hidden=!stale}
 const error=msg=>{notice=String(msg||'');const a=$('[data-warning]');if(a){a.textContent=notice;a.hidden=!notice}}
 const active=id=>id===token&&el.isConnected
 const base=()=>{guard();return 'ResearchLab-'+(s.r.local?'Refit':'GTEx')+'-'+k+'-'+slug(s.r.iso?s.r.info:s.r.symbol)+'-'+fig.lang}
 const guard=()=>{need(s&&fig&&!stale,'请先应用当前参数。','Apply the current settings.');return fig}
 function suggest(){
   const a=$('#gt-candidates');if(!a)return
   const query=nameKey(item('symbol')?.value)
   const found=choices.filter(x=>x.startsWith(query)).slice(0,25)
   if(found.length<6&&query.length>1)found.push(...choices.filter(x=>!x.startsWith(query)&&x.includes(query)).slice(0,10))
   a.innerHTML=found.map(z=>'<option value="'+h(z)+'"></option>').join('')
 }
 function refresh(){
   if(!s||!item('part'))return
   const part=item('part').value,only=item('passed')
   if(only)only.disabled=part!=='family'
   const r=viewRows(s,part,item('filter').value,!!only?.checked,page)
   page=r.page;table=r.table
   $('[data-preview]').innerHTML=r.html
 }
 function render(){
   if(!el.isConnected)return
   el.innerHTML=top(k)+`<div class="lx-warning" data-warning role="alert" ${notice?'':'hidden'}>${h(notice)}</div>`+
    (k==='local'?localForm(v,local,feedback):'')+
    (s?`<div class="bf-work">${form(s)}<div class="bf-main" data-board>${canvas(s,fig)}</div></div>${browse(s)}`:
     k==='local'?'':`<div class="gt-box gt-load" role="status">${notice?b('again',t('重新载入','Retry')):t('正在核对版本并载入数据…','Verifying and loading data…')}</div>`)+sourcePane(k,v)
   if(s){suggest();refresh();updates()}
 }
 function adopt(a){
   const f=gtFigure(a)
   a.colors=f.colors||[a.v.primary||'#344f9e',a.v.secondary||'#c06343']
   s=a;v=a.v;fig=f
   if(!s.r.local)saved.set(k,{...v})
   stale=false;page=0;error('');render()
 }
 function stop(){
   if(w){w.terminate();w=null}
 }
 function free(){stop();document.removeEventListener('visibilitychange',observe);window.removeEventListener('hashchange',observe)}
 const observe=()=>{if(!el.isConnected)free()}
 window.addEventListener('hashchange',observe)
 document.addEventListener('visibilitychange',observe)
 async function switchTo(key,opts={},reset=false){
   if(!modes.includes(key))return
   const id=++token
   stop()
   const last=s&&!s.r.local?s.r.symbol:''
   k=key;s=null;stale=false;notice='';fig=null;choices=[];page=0;source=null
   const stored=reset?{}:saved.get(k)||{}
   v={...defaultOptions(),...stored,...opts}
   render()
   if(k==='local'&&!local)return
   try{
     const ds=await inputs(k,local)
     if(!active(id))return
     source=ds;choices=queryNames(ds)
     if(k==='local'){
       const first=local.rows.find(a=>a[9])||local.rows[0]
       v.symbol=opts.symbol||first[0];v.min=Math.min(local.n,72,first[5])
     }else if(!reset&&last&&!opts.symbol&&choices.includes(nameKey(last))&&(k!=='cis'||ds.scans.some(a=>a.dict.has(nameKey(last)))))v.symbol=last
     adopt(analyze(source,v))
   }catch(e){if(active(id)){error(e.message);render()}}
 }
 function collect(){
  const next={...s.v}
  for(const a of el.querySelectorAll('aside [name]')){
   if(!Object.hasOwn(next,a.name))continue
   next[a.name]=a.type==='checkbox'?a.checked:a.value
  }
  if(nameKey(next.symbol)!==nameKey(s.v.symbol))next.enst=''
  next.symbol=nameKey(next.symbol)
  return next
 }
 function update(key){
   const opt=collect()
   if(key){opt.symbol=nameKey(key);opt.enst=''}
   adopt(analyze(source,opt))
 }
 function recolor(){
   if(!s)return
   fig=gtFigure(s)
   $('[data-board]').innerHTML=canvas(s,fig)
   if(!s.r.local)saved.set(k,{...s.v})
 }
 const progress=txt=>{feedback=txt;const p=$('[data-progress]');if(p)p.textContent=txt}
 function run(mode){
   const remote=mode==='remote',sim=mode==='sim',files=sim?simulation():null
   const target=item('publicTissue').value
   const file=q=>sim?new File([files[q]],q+'.tsv',{type:'text/tab-separated-values'}):item(q).files[0]
   const payload=remote?{tissue:target,remote:true,exposure:'sex'}:{protein:file('protein'),cov:file('cov'),extra:file('extra'),exposure:item('exposure').value}
   need(remote||payload.protein&&payload.cov,'请选择蛋白矩阵和协变量两个文件。','Choose a protein matrix and a covariate file.')
   if(!remote)need(payload.protein.size<=96e6&&payload.cov.size<=6e6&&(!payload.extra||payload.extra.size<=6e6),'文件超过输入大小上限。','File too large.')
   payload.lang=lang()
   const id=++token
   stop();error('')
   progress(remote?t('正在核验公开矩阵…','Checking public matrices…'):t('对齐样本并拟合…','Aligning and fitting…'))
   w=new Worker(new URL('./gt-fit.mjs?v=ec74853b0a8b68',import.meta.url),{type:'module'})
   const fail=msg=>{if(!active(id))return;stop();error(msg);progress(t('本次计算未成功，已有结果保持原样。','Refit failed. Any prior result is unchanged.'))}
   w.onerror=e=>fail(e.message||t('计算组件载入失败。','Worker could not load.'))
   w.onmessage=e=>{
     if(!active(id))return
     if(e.data.error)return fail(e.data.error)
     if(e.data.progress!=null){progress(t('正在拟合 ','Fitting ')+Math.round(e.data.progress*100)+'%');return}
     stop()
     local=e.data.result;local.sim=sim
     const info=(remote?target:sim?t('模拟矩阵','Synthetic matrices'):t('自有矩阵','Local input'))+' · '+local.total+' '+t('种蛋白','proteins')+' · '+local.withPredictors+' / '+local.n+' '+t('列协变量完整','complete predictor columns')
     progress(info)
     switchTo('local',{tissue:target,symbol:remote?'APOE':''})
   }
   w.postMessage(payload)
 }
 useButtons(el,{warn:error},{
  ...artButtons(ctx,guard,base,()=>s.r.local?'ResearchLab':'eGTEx'),
  mode:a=>switchTo(a.dataset.k),again:()=>switchTo(k,{},true),reset:()=>switchTo(k,{},true),
  apply:()=>update(),feature:a=>{update(a.dataset.id);$('.bf-work')?.scrollIntoView?.({block:'start'})},
  prev:()=>{page--;refresh()},next:()=>{page++;refresh()},
  csv:()=>csvOut(base()+'-'+item('part').value,table),
  all:()=>csvOut(base()+'-all',s.r.getAll()),
  pack:()=>ctx.work(t('打包图版及复核材料','Preparing results and provenance'),async()=>downloadResults(s,guard(),base())),
  manifest:()=>save('GTEx-sources.json',JSON.stringify(sourceFiles(k),null,2),'application/json'),
  toGO:()=>{guard();sendTo('biofig',goJob(s.r,'all'))},toSets:()=>{guard();sendTo('biofig',overlapJob(s.r))},
  toHeat:()=>{guard();sendTo('biofig',heatJob(s.r))},
  toScatter:()=>{
    guard();const r=s.r,ok=r.profile.filter(a=>a.p!=null&&a.r!=null)
    need(ok.length>=3,'至少需要 3 个成对组织。','At least three paired tissues are required.')
    sendTo('cellfig',{kind:'scatter',input:{text:toCSV([['RNA','Protein'],...ok.map(x=>[x.r,x.p])]),label:'Jiang 2020 · '+(r.iso?r.info:r.symbol)},options:{trend:false,fitCI:false}})
  },
  remote:()=>run('remote'),upload:()=>run('local'),sim:()=>run('sim'),
  simfile:()=>save('ResearchLab-Simulated-matrices.zip',zip(Object.fromEntries(Object.entries(simulation()).map(([k,v])=>['SIM-'+k+'.tsv',v]))),'application/zip'),
  clear:()=>{local=null;feedback='';switchTo('local')},
  theme:()=>{guard();Object.assign(s.v,{tone:'auto',primary:'',secondary:''});adopt(s)}
 })
 el.onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('aside input')){e.preventDefault();try{update()}catch(err){error(err.message)}}}
 el.oninput=e=>{
   const a=e.target
   if(a.name==='filter'){page=0;refresh();return}
   if(a.name==='symbol')suggest()
   if(a.closest('aside')&&!a.name?.startsWith('view_')){stale=true;updates()}
 }
 el.onchange=e=>{
   try{
    const a=e.target
    if(a.name==='publicTissue'){
      const prior=k
      v.tissue=a.value
      const s=$('.gt-files'),open=s?.open
      if(s)s.outerHTML=sourcePane(prior,v)
      if(open)$('.gt-files').open=true
      const links=$('.gt-remote>div a')?.parentElement,host=document.createElement('div')
      host.innerHTML=localForm(v,local,feedback)
      if(links)links.innerHTML=host.querySelector('.gt-remote>div a').parentElement.innerHTML
    }else if(['part','passed'].includes(a.name)){page=0;refresh()}
    else if(s&&optionsChanged(a,s.v)){
     if(a.name==='view_primary'||a.name==='view_secondary')s.v.tone='auto'
     recolor()
    }else if(a.closest('aside')){stale=true;updates()}
   }catch(e){error(e.message)}
 }
 listenWhileMounted(el,()=>{if(s){fig=gtFigure(s);render()}else render()})
 listenWhileMounted(el,recolor,'lab-palette')
 const match=incoming?.question?.match(/\b(ENS[GT]\d+|APOE|TNNT2|ALB|GAPDH|MYH7|PKM)\b/i)
 if(incoming?.file)k='local'
 await switchTo(k,match?{symbol:match[1].toUpperCase()}:{})
 if(incoming?.file)progress(t('需要同时选择蛋白矩阵和协变量表。未自动读取单个文件。','Select both protein and covariate tables. A single file was not loaded.'))
}

