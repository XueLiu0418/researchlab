import {t,h,slug,sha,save,styleSheet,area,field} from './labkit.mjs?v=4f315cf3fdc053'
import {locale,readingFile} from './figure-reading.mjs?v=4f315cf3fdc053'
import {snapshot,airway} from './publishing-reading.mjs?v=4f315cf3fdc053'
import {linked,illustrated,checkTotal,pngInfo,illustration,previewHTML} from './reading-visual.mjs?v=4f315cf3fdc053'

import {inspect,integrityPanel,freezeOriginal,readingHTML} from './reading-integrity.mjs?v=4f315cf3fdc053'
import {moduleLabels} from './module-labels.mjs?v=4f315cf3fdc053'
const entries=[],keys=['title','caption','read','conclusion','limit']
let title='',withEvidence=false,onlyCaptions=false,separate=true
export const listReadings=()=>entries
export const topic=()=>{
 const clinical=document.body?.dataset?.page==='clinical'
 if(clinical){
    const p=new URLSearchParams(location.search)
    return p.has('tune')?'tuning':['deep','stack','moe'].includes(p.get('new'))?p.get('new'):'nomogram'
 }
 const tag=location.hash.slice(1).split('/')[0]
 return /^[a-z0-9]{1,24}$/.test(tag)?tag:'result'
}
const names=()=>[t('图名','Title'),t('图注','Legend'),t('图表解读','Reading'),t('图表结论','Conclusion'),t('适用边界','Limitations')]
const safe=(a,n)=>typeof a==='string'?a.trim().slice(0,n):''
export async function saveWord(data,opt={}){
 const {wordFile}=await import('./reading-word.mjs?v=4f315cf3fdc053')
 const blob=await wordFile(data,opt)
 save('ResearchLab-'+slug(opt.title||(data.length>1?(opt.lang==='en'?'Figure-Readings':'图注集'):data[0]?.title)||'Figure')+'.docx',blob)
}
export function collect(data){
 const existing=entries.findIndex(r=>sameReading(r,data))
 if(existing>=0)return {added:false,i:existing}
 if(entries.length>=100)throw Error(t('本册最多 100 条。请先导出。','Limit of 100 entries. Export first.'))
 entries.push(data)
 document.dispatchEvent(new window.Event('lab-notebook'))
 return {added:true,i:entries.length-1}
}
const sameReading=(a,b)=>a.source===b.source&&(!b.preview||a.preview===b.preview)&&keys.every(k=>a[k]===b[k])&&JSON.stringify(a.evidence)===JSON.stringify(b.evidence)
const ltText=root=>root.lang==='en'?'ResearchLab analysis':'研析分析结果'
export function currentReading(root,index=0){
 const q=snapshot(root,index)
 if(!q)throw Error(t('未取得当前解读。','No reading selected.'))
 const page=root.querySelector('[data-fr-page="'+index+'"]')
 const origin=page?.querySelector('.fr-line span')?.textContent
 const source=moduleLabels[topic()]?.[root.lang==='en'?1:0]||document.querySelector('main h1')?.textContent?.trim().slice(0,140)||ltText(root)
 const sim=q.sim||/模拟数据|模拟示例|Simulated data|Simulated example/i.test(q.limit)
 const tag=origin?source+' · '+origin:source
 return {...q,source:tag,lang:root.lang==='en'?'en':'zh',reviewed:false,sim,at:new Date().toISOString()}
}
export async function companion(root,btn,current,live){
 const lt=locale(root.lang)
 const cmd=btn.dataset.fr
 const idx=Number(current.dataset.frPage)
 if(cmd==='book'){openNotebook();return}
 btn.disabled=true
 try{
    const needsPicture=linked(root)
    const indices=cmd==='collect-all'?Array.from(root.querySelectorAll('[data-fr-page]'),p=>Number(p.dataset.frPage)):[idx]
    let set=indices.map(i=>currentReading(root,i))
    if(needsPicture){
       set=await illustrated(root,set,indices,(i,n)=>{live.textContent=lt('正在附图 ','Preparing figures ')+i+' / '+n})
       if(!root.isConnected)throw Error(lt('图已更新，请重新选择。','The plot changed. Select the updated figure.'))
    }
    const selected=set[0]
    if(cmd==='word'){
       live.textContent=lt('正在生成 Word 稿…','Preparing the Word file…')
       await saveWord([selected],{lang:selected.lang})
       live.textContent=lt('已导出当前解读，可在 Word 中编辑。','The current reading is editable in Word.')
    }else{
       const more=set.filter((item,i)=>!entries.some(e=>sameReading(item,e))&&!set.slice(0,i).some(e=>sameReading(item,e)))
       if(more.length+entries.length>100)throw Error(lt('本组超出 100 条上限，请先导出。','This set exceeds the limit of 100. Export your readings first.'))
       checkTotal([...entries,...more])
       if(more.length) {entries.push(...more);document.dispatchEvent(new window.Event('lab-notebook'))}
       live.textContent=more.length?lt('已新增 '+more.length+' 条，共 '+entries.length+' 条。',more.length+' added, '+entries.length+' total.'):lt('已在图注集中。','Already saved.')
       const open=root.querySelector('button[data-fr="book"]')
       if(open)open.hidden=false
    }
 }catch(e){live.textContent=lt('未能保存。','Could not save. ')+e.message}
 finally{btn.disabled=false}
}
export async function bookFile(includeImages=false){
 const contents={title,entries:entries.map(({preview,...rest})=>includeImages&&preview?{...rest,preview}:rest)}
 const result=JSON.stringify({kind:'ResearchLab.readings',v:1,sha256:await sha(JSON.stringify(contents)),contents},null,2)
 if(new Blob([result]).size>46500000)throw Error(t('工程超过 46.5 MB，请分册保存或取消工程附图。','Project exceeds 46.5 MB. Split it or exclude previews.'))
 return result
}
export async function fromFile(s){
 const pack=JSON.parse(s)
 const fail=()=>{throw Error(t('工程内容、版本或校验值不符。','Invalid content, version or checksum.'))}
 if(pack?.kind!=='ResearchLab.readings'||pack.v!==1||!pack.contents||await sha(JSON.stringify(pack.contents))!==pack.sha256)fail()
 const q=pack.contents
 if(typeof q.title!=='string'||!Array.isArray(q.entries)||q.entries.length>100)fail()
 const clean=q.entries.map(e=>{
   if(!e||typeof e!=='object')fail()
   const item={lang:e.lang==='en'?'en':'zh',source:safe(e.source,240),sim:e.sim===true,edited:e.edited===true,reviewed:e.reviewed===true,at:safe(e.at,48)}
   keys.forEach(k=>{item[k]=safe(e[k],k==='title'?280:12000);if(!item[k])fail()})
   if(e.preview!==undefined){pngInfo(e.preview);item.preview=e.preview}
   if(e.original&&keys.every(k=>typeof e.original[k]==='string'))item.original=Object.fromEntries(keys.map(k=>[k,safe(e.original[k],k==='title'?280:12000)]))
   item.evidence=Array.isArray(e.evidence)?e.evidence.slice(0,20).filter(Array.isArray).map(row=>row.slice(0,3).map(x=>safe(String(x),240))):[]
   return item
 })
 const more=clean.filter((e,i)=>!entries.some(z=>sameReading(z,e))&&!clean.slice(0,i).some(z=>sameReading(z,e)))
 checkTotal([...entries,...more])
 if(more.length+entries.length>100)fail()
 if(!entries.length)title=safe(q.title,240)
 for(const v of more)collect(v)
 return more.length
}
const sampleFiles={
 effects:'9ed5ea9ab590013929998376b9490a9fc6399128ea76104c9b77eb3410065a8a',
 pca:'b132a840816c367589f568ab9f983ec66ae6426662bd108b9b903dea3d49ee09',
 heat:'e69bd9b6bece672155d26e80b17dd0c539f77056e2952828e3117bc2be37a097'
}
export async function sampleBook(){
 const lang=t('zh','en')
 const notes=Object.keys(sampleFiles).map(k=>({...airway(k),lang,source:'GEO GSE52778, Himes et al. (2014), edgeR QL',sim:false,reviewed:false,at:new Date().toISOString()}))
 for(const q of notes){
   const r=await fetch(new URL('./samples/poster-'+q.demo+'.svg',import.meta.url))
   if(!r.ok)throw Error(t('示例未加载，请检查网络。','Could not load the sample. Check your connection.'))
   const bytes=new Uint8Array(await r.arrayBuffer())
   if(await sha(bytes)!==sampleFiles[q.demo])throw Error(t('示例图已更新，请重新加载页面核对版本。','Sample version mismatch. Reload to verify.'))
   q.preview=await illustration(new TextDecoder().decode(bytes))
   delete q.demo
 }
 return notes
}
const button=(id,name,primary=false,attrs='')=>`<button type="button" class="lx-button ${primary?'lx-primary':''}" data-bk="${id}" ${attrs}>${h(name)}</button>`
export function setupNotebook(el,{dialog=false}={}){
 styleSheet();styleSheet('reading')
 let pick=Math.max(0,entries.length-1),message='',editing=false,fresh=false,includeInProject=false,includeImages=true
 const $=s=>el.querySelector(s)
 const text=(q,i)=>`<button type="button" data-bk="choose" data-idx="${i}" aria-pressed="${i===pick}"><span>${String(i+1).padStart(2,'0')}</span><span>${h(q.title)}<small>${q.preview?t('附图　','Illustrated  '):''}${h(q.source)}  ·  ${q.reviewed?t('已复核','Reviewed'):t('待复核','Pending')}</small></span></button>`
 function render(){
   const q=entries[pick],reviewed=entries.filter(n=>n.reviewed).length,pictures=entries.filter(n=>n.preview).length
   const live=message||t('只保存在当前标签页。关闭或刷新前请导出工程。','Stored in this tab only. Export the project before closing or reloading.')
   el.innerHTML=`<div class="lx-head"><div><div class="lx-kicker">ResearchLab　/　${t('研究写作','Research writing')}</div>
   <h1>${t('图注集','Figure notebook')}</h1></div>
   <div class="lx-controls"><label class="lx-button">${t('合并工程','Import project')}<input type="file" accept=".json" hidden data-bkfile></label>${q?button('project',t('保存工程','Save project'))+button('word',t('导出 Word','Export Word'),true):''}
   ${dialog?button('close',t('返回图表','Return to figure')):''}</div></div>
   <div class="bk-message" data-bkstatus role="status">${h(live)}</div>
   ${q?`<div class="bk-tools">${field('study',t('文稿标题','Document title'),title,'maxlength="240" placeholder="'+t('研究图表与初步解读','Research figures and preliminary readings')+'"')}
   <label><input type="checkbox" name="legends" ${onlyCaptions?'checked':''}> ${t('只导出图注','Legends only')}</label>
   <label><input type="checkbox" name="separate" ${separate?'checked':''}> ${t('Word 每图另起一页','Start each figure on a new Word page')}</label>
   <label><input type="checkbox" name="evidence" ${withEvidence?'checked':''}> ${t('附核对依据','Include evidence')}</label>${button('text',t('导出文本','Text file'))}${button('html',t('读屏版 HTML','Accessible HTML'),false,'title="'+t('含四段解读、核对依据及修订对照','Full readings with evidence and revision comparisons')+'"')}</div>
   ${pictures?`<div class="bk-photos"><strong>${t('已附图','With preview')}　${pictures} / ${entries.length}</strong>
   <label><input type="checkbox" name="wordImages" ${includeImages?'checked':''}> ${t('Word 和 HTML 附图','Include in Word and HTML')}</label>
   <label><input type="checkbox" name="projectImages" ${includeInProject?'checked':''}> ${t('保存工程时附图','Include in project')}</label>
   <small>${t('图中可能含研究标识。仅导出图注时，Word 不含图片。','Check identifiers before sharing. Legends-only Word files omit images.')}</small></div>`:''}
   <div class="bk-work"><aside><div class="lx-between"><b>${t('当前顺序','Order')}</b><small>${t('已标记复核','Reviewed')} ${reviewed} / ${entries.length}</small></div>
   <div class="bk-list">${entries.map(text).join('')}</div></aside>
   <section>
   <div class="lx-between bk-flag"><div>${t('图','Figure')} ${pick+1}　${h(q.source)}　${q.sim?t('模拟数据','Simulated'):''} ${q.edited?t('作者修订','Edited'):''}</div>
   <div class="lx-controls">${button('up',t('上移','Up'),false,pick===0?'disabled':'')+button('down',t('下移','Down'),false,pick===entries.length-1?'disabled':'')+button('remove',t('移除','Remove'))}</div></div>
   ${q.preview?`<figure class="bk-sheet">${previewHTML(q)}<figcaption>${t('收录时的图像预览','Preview captured with this entry')}${q.source.startsWith('GEO GSE52778, Himes')?`　<a href="https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE52778" target="_blank" rel="noreferrer">GEO ↗</a>　<a href="${new URL('./samples/poster-airway-data.zip',import.meta.url).href}" download>${t('源表与复算','Tables and replay')} ↓</a>`:''}</figcaption></figure>`:''}
   ${editing?`<div class="bk-editor">${keys.map((k,j)=>j?area(k,names()[j],q[k],3,'maxlength="12000"'):field(k,names()[j],q[k],'maxlength="280"')).join('')}</div>
   <div class="lx-controls">${button('keep',t('保存修订','Save changes'),true)+button('undo',t('取消','Cancel'))}</div>`:
   `<h2>${h(q.title)}</h2><dl>${keys.slice(1).map((k,i)=>`<div><dt>${names()[i+1]}</dt><dd>${h(q[k])}</dd></div>`).join('')}</dl>
   ${q.evidence?.length?`<details><summary>${t('收录时的核对依据','Evidence at capture')} · ${q.evidence.length}</summary><div class="lx-scroll"><table>${q.evidence.map(row=>`<tr>${row.map(x=>'<td>'+h(x)+'</td>').join('')}</tr>`).join('')}</table></div></details>`:''}
   ${integrityPanel(q,t('zh','en'))}
   <div class="lx-controls">${button('edit',t('编辑文字','Edit text'))}${button('mark',q.reviewed?t('取消复核标记','Reopen'):t('已与原图核对','Mark reviewed'),!q.reviewed)}</div>`}
   <small>${t('收录的是当时的文字与部分核对值。源图更新后请重新收录，修订不会改动原始分析。','Entries are snapshots with selected values. Save a new entry after a rerun. Editing leaves the source analysis unchanged.')}</small>
   </section></div>`:`<div class="bk-empty"><h2>${t('从图表下方收录一条解读','Save a reading below a figure')}</h2><p>${t('选择全图或单个子图，点击“收录本图”。把多个模块的图注整理成一份文稿，逐一核对，再按正文顺序导出。','Choose the full figure or one panel, then use “Save reading”. Review entries from different analyses together and export them in manuscript order.')}</p>
    <div class="bk-sample"><div><strong>${t('公开示例　气道平滑肌细胞的转录变化','Public example　Airway smooth muscle expression')}</strong><p>${t('GSE52778 的 4 对样本。查看火山图、主成分图和热图，逐张核对结果与限制。','Explore a volcano plot, sample PCA and heatmap from four donor pairs in GSE52778. Review each result with its limitations.')}</p></div>${button('sample',t('打开三张示例图','Open 3 example figures'),true)}</div>
    ${dialog?'':`<div class="lx-controls"><a href="#geo">GEO →</a><a href="#clpm">CLPM →</a><a href="#figstudio">${t('科研组图','Figure studio')} →</a></div>`}</div>`}`
   if(editing)for(const b of el.querySelectorAll('[data-bk],.bk-tools input,.lx-head label input'))if(!['keep','undo'].includes(b.dataset.bk))b.disabled=true
   if(fresh){fresh=false;$('[name=title]')?.focus()}
   message=''
 }
 const notify=s=>{$('[data-bkstatus]').textContent=s}
 el.oninput=e=>{
    const k=e.target.name
    if(k==='study')title=e.target.value
    if(k==='projectImages')includeInProject=e.target.checked
    if(k==='wordImages')includeImages=e.target.checked
    if(k==='separate')separate=e.target.checked
    if(k==='legends'){
       onlyCaptions=e.target.checked
       $('[name="separate"]').checked=separate=!onlyCaptions
    }
    if(k==='evidence')withEvidence=e.target.checked
 }
 el.onchange=async e=>{
    const f=e.target.files?.[0]
    if(!f)return
    try{
       if(f.size>46500000)throw Error(t('文件上限 46.5 MB','File size limit 46.5 MB'))
       const added=await fromFile(await f.text());pick=Math.max(entries.length-1,0)
       message=t('合并成功，新增 '+added+' 条。','Imported '+added+' new entries.');render()
    }catch(err){notify(err.message)}
 }
 el.onclick=async e=>{
   const b=e.target.closest('button[data-bk]');if(!b||b.disabled)return
   const k=b.dataset.bk,q=entries[pick]
   try{
     if(k==='close'){el.closest('dialog')?.close();return}
     if(k==='sample'&&!entries.length){
       b.disabled=true
       notify(t('正在加载并核对 3 张示例图…','Checking three sample figures…'))
       const lang=t('zh','en'),demo=await sampleBook()
       if(!el.isConnected||!b.isConnected||entries.length||lang!==t('zh','en'))return
       checkTotal(demo)
       entries.push(...demo)
       pick=0;title=t('气道平滑肌细胞的转录变化','Transcriptional changes in airway smooth muscle')
       document.dispatchEvent(new window.Event('lab-notebook'))
       message=t('已载入 3 张公开数据图。按左侧顺序查看，并与原始结果表核对。','Three public example figures loaded. Follow the list and check each against the source table.')
       render()
       return
     }
     if(!q)return
     if(k==='choose')pick=Number(b.dataset.idx)
     if(k==='remove'){
       if(!window.confirm(t('从本册移除这一条解读？','Remove this entry?')))return
       entries.splice(pick,1);document.dispatchEvent(new window.Event('lab-notebook'));pick=Math.max(0,Math.min(pick,entries.length-1))
     }
     if(k==='up'||k==='down'){const to=pick+(k==='up'?-1:1);entries.splice(to,0,entries.splice(pick,1)[0]);pick=to}
     if(k==='mark')q.reviewed=!q.reviewed
     if(k==='edit')editing=fresh=true
     if(k==='undo')editing=false
     if(k==='keep'){
        const next=Object.fromEntries(keys.map(key=>[key,$('[name="'+key+'"]').value.trim()]))
        if(keys.some(key=>!next[key]))throw Error(t('每一段都要填写，缺少依据时请说明限制。','Complete each section. Identify any missing evidence.'))
        if(!q.edited&&!q.original)q.original=freezeOriginal(q)
        Object.assign(q,next,{edited:true,reviewed:false});editing=false
     }
     if(k==='html'){save('ResearchLab-Readings.html',readingHTML(includeImages?entries:entries.map(({preview,...q})=>q),title,t('zh','en')),'text/html;charset=utf-8');notify(t('已导出读屏版，含收录依据与修订对照。','Exported full descriptions with evidence and revisions.'));return}
     if(['word','project','text'].includes(k)){
        b.disabled=true
        const lang=t('zh','en'),opts={lang,evidence:withEvidence,legends:onlyCaptions,title,separate,images:includeImages}
        if(k==='word')await saveWord(entries,opts)
        if(k==='project')save('ResearchLab-Readings.json',await bookFile(includeInProject),'application/json')
        if(k==='text'){
           const text=entries.map((v,j)=>[(j+1)+'   '+v.source+(v.sim?t('　模拟数据','　Simulated'):''),
             onlyCaptions?v.title+'\n'+v.caption:readingFile({...v,evidence:[]},{lang}),
             ...(withEvidence?v.evidence||[]:[]).map(row=>row.join('    '))].join('\n')).join('\n\n——————\n\n')
           save('ResearchLab-Readings.txt','\ufeff'+title+'\n\n'+text,'text/plain;charset=utf-8')
        }
        if(k==='project'&&!includeInProject&&entries.some(q=>q.preview)){
           notify(t('工程已保存，未包含预览图。需要保留图像时请勾选“保存工程时附图”。','Project saved without previews. Choose “Include in project” to keep the images.'))
           return
        }
        const flags=entries.filter(q=>inspect(q).attention&&!q.reviewed).length
        notify(flags?t('已导出，其中 '+flags+' 条有待核查变更。','Exported with '+flags+' entries flagged for review.'):t('已导出。工程可重新导入当前页。','Exported. Projects can be imported here.'))
        return
     }
     render()
   }catch(error){notify(error.message)}
   finally{b.disabled=false}
 }
 render()
}
export function openNotebook(){
 const shell=document.createElement('dialog')
 shell.className='bk-modal';shell.setAttribute('aria-label',t('图注集','Figure notebook'))
 shell.setAttribute('translate','no')
 shell.innerHTML='<div class="lx bk"></div>'
 document.body.append(shell)
 shell.addEventListener('close',()=>shell.remove(),{once:true})
 setupNotebook(shell.firstElementChild,{dialog:true});shell.showModal()
}
