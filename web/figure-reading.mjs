/* Scientific figure readings. Plain text only. A caption describes the
   display, a reading cites the source values; inference is a separate field. */
import {min,max,mean,median,quantile} from './vendor/measures.mjs'
import {h,save,slug} from './labkit.mjs?v=ec74853b0a8b68'
export const finite=Number.isFinite
export const locale=(lang)=>{const en=lang==='en'||(!lang&&(globalThis.LabLang?.current==='en'||globalThis.document?.documentElement?.lang==='en'));return(a,b)=>en?b:a}
export const dec=(q,k=3)=>!finite(q)?'—':q===0?'0':(Math.abs(q)<10**-k||Math.abs(q)>1e6?q.toExponential(2):(+q.toFixed(k)).toString()).replace('-','−')
export const pct=(q,k=1)=>finite(q)?dec(100*q,k)+'%':'—'
export const describe=a=>{
 const z=Array.from(a||[]).filter(finite)
 return z.length?{n:z.length,min:min(z),max:max(z),mean:mean(z),median:median(z),q1:quantile(z,.25),q3:quantile(z,.75)}:{n:0}
}
export const extent=(a,d=3)=>{const v=describe(a);return v.n?dec(v.min,d)+' – '+dec(v.max,d):'—'}
export const interval=(q,d=3,mul=1)=>{
 if(!q)return '—'
 const est=q.value??q.est??q.effect??q.estimate,lo=q.lo??q['ci.lower']??q.low,hi=q.hi??q['ci.upper']??q.high
 return (finite(est)?dec(est*mul,d):'—')+(finite(lo)&&finite(hi)?' ['+dec(lo*mul,d)+', '+dec(hi*mul,d)+']':'')
}
export function direction(t,q,nullValue=0){
 if(!q)return t('本次没有可解释的估计值。','No interpretable estimate is available.')
 const l=q.lo??q['ci.lower']??q.low,r=q.hi??q['ci.upper']??q.high
 if(!finite(l)||!finite(r)||l>r)return t('区间缺失或不可用，只描述点估计。','An interval is unavailable. Only point estimates can be described.')
 if(l<=nullValue&&r>=nullValue)return t('区间包含 '+nullValue+'，当前结果仍与无差异相容，不能据此认定等效。','The interval includes '+nullValue+'. The data remain compatible with no difference and do not establish equivalence.')
 return l>nullValue?t('区间完全高于 '+nullValue+'，在当前模型假设下支持正向差异。','The interval lies above '+nullValue+', supporting a positive contrast under the model assumptions.'):t('区间完全低于 '+nullValue+'，在当前模型假设下支持负向差异。','The interval lies below '+nullValue+', supporting a negative contrast under the model assumptions.')
}
export function readNote(title,caption,read,conclusion,limit,evidence=[]){
 return {title,caption,read,conclusion,limit,evidence}
}
const names=t=>[t('图注','Figure legend'),t('图表解读','How to read it'),t('图表结论','What it supports'),t('适用边界','Limitations')]
const fields=['caption','read','conclusion','limit']
const textOnly=s=>String(s??'').trim()
const cleanURL=url=>/^https:\/\/[a-z0-9.-]+(?:\/|$)/i.test(url||'')
function sentences(s,t){
 const v=textOnly(s)
 return t(true,false)?v.replace(/\.(?=\s|$)/g,'。').replace(/。\s*(?=[\u3400-\u9fff])/g,'。').replace(/ {2,}/g,'　'):v
}
const fill=(q,t,sim,warning)=>{
 const limit=[sim?t('模拟数据只用于演示方法。','Simulated data illustrate the method only.'):'',q.limit,warning].filter(Boolean).join(' ')
 const title=textOnly(q.title)||t('分析图','Analysis figure')
 return {...q,title,caption:sentences(q.caption,t)||title,limit:sentences(limit,t),
 read:sentences(q.read,t)||t('未取得与该图对应的结构化结果，需回到源表核对。','No structured results are linked. Check the source table.'),
 conclusion:sentences(q.conclusion,t)||t('本图无法单独支持推断性结论。','This figure alone does not support an inferential claim.')}
}
export function figureGuide(notes,opts={}){
 attach()
 const t=locale(opts.lang),all=(Array.isArray(notes)?notes:[notes]).filter(Boolean).map(q=>fill(q,t,opts.sim,opts.warning))
 if(!all.length)return ''
 const labels=names(t),mixed=all.length>1
 const nav=mixed?`<div class="fr-tabs" aria-label="${t('选择解读内容','Select a reading')}">${all.map((s,i)=>`<button type="button" data-fr-pick="${i}" aria-pressed="${!i}" title="${h(s.title)}">${h(i===0&&opts.overview?t('全图','Overview'):s.tab||s.title)}</button>`).join('')}</div>`:''
 const controls=`<div class="fr-tools"><button type="button" data-fr="copy">${t('复制四段','Copy text')}</button><button type="button" data-fr="collect">${t('收录本图','Save reading')}</button>${mixed?`<button type="button" data-fr="collect-all" title="${t('收录本组全部解读，自动去重','Save all readings in this set and skip duplicates')}">${t('收录整组','Save set')} · ${all.length}</button>`:''}<button type="button" data-fr="word" title="${t('导出当前解读为 Word','Word file for this reading')}">Word ↓</button><button type="button" data-fr="export">${mixed?t('导出全部','Export all'):t('导出解读','Export')} ↓</button></div>`
 const content=all.map((s,i)=>{
   const e=(s.evidence||[]).filter(z=>z?.length>=2&&z[1]!=null)
   return `<div class="fr-sheet" data-fr-page="${i}" ${i?'hidden':''}>
 <div class="fr-line"><strong>${h(s.title)}</strong>${s.tag?`<span>${h(s.tag)}</span>`:''}</div>
 <dl>${fields.map((key,j)=>`<div><dt>${h(labels[j])}</dt><dd>${h(s[key])}</dd></div>`).join('')}</dl>
 ${e.length?`<details class="fr-evidence"><summary>${t('核对数据依据','Check supporting values')} · ${e.length}</summary><div class="fr-scroll"><table><tbody>${e.map(row=>`<tr><th scope="row">${h(row[0])}</th><td>${h(row[1])}</td>${row.length>2?`<td>${h(row[2])}</td>`:''}</tr>`).join('')}</tbody></table></div></details>`:''}</div>`
 }).join('')
 const refs=(opts.refs||[]).filter(r=>cleanURL(r?.[1]))
 const src=refs.length?`<div class="fr-refs">${refs.map(([name,url])=>`<a target="_blank" rel="noopener noreferrer" href="${h(url)}">${h(name)} ↗</a>`).join('')}</div>`:''
 return `<section class="rl-read" translate="no" lang="${t('zh','en')}" aria-label="${t('图表初步解读','Preliminary figure reading')}">
 <details class="fr-open" ${opts.closed?'':'open'}><summary><span>${t('图表初步解读','Figure reading')}</span>${opts.sim?`<em>${t('模拟数据','Simulation')}</em>`:''}<small>${h(opts.badge||t('根据本次结果生成','Based on this analysis'))}</small></summary>
 <div class="fr-body">${nav}${content}${src}
 <div class="fr-foot"><div class="fr-status"><div role="status" aria-live="polite"></div>${globalThis.LabAudit?`<button type="button" class="fr-review" data-fr="verify">${t('投稿前核查','Reporting checklist')} ↗</button>`:t('投稿前请复核数据与研究设计','Verify the data and design before submission')} <button type="button" class="fr-review" data-fr="book" hidden>${t('打开图注集','Open notebook')} →</button></div>${controls}</div>
 </div></details></section>`
}
export function readingFile(notes,opts={}){
 const t=locale(opts.lang),labels=names(t),all=(Array.isArray(notes)?notes:[notes]).filter(Boolean)
 return all.map(q=>{
    const a=fill(q,t,opts.sim,opts.warning)
    return [a.title,...fields.map((f,i)=>labels[i]+'\n'+a[f]),...(a.evidence||[]).map(row=>row.join('    '))].join('\n\n')
 }).join('\n\n————————\n\n')
}
function attach(){
 if(typeof document==='undefined'||globalThis.__rlReadRoot===document)return
 globalThis.__rlReadRoot=document
 document.addEventListener('click',async event=>{
   const btn=event.target.closest?.('.rl-read button[data-fr],.rl-read button[data-fr-pick]')
   if(!btn)return
   event.preventDefault();event.stopPropagation()
   const root=btn.closest('.rl-read'),t=locale(root.lang),live=root.querySelector('.fr-status [role="status"]')
   const pages=[...root.querySelectorAll('[data-fr-page]')]
   if(btn.hasAttribute('data-fr-pick')){
     root.querySelectorAll('[data-fr-pick]').forEach(q=>q.setAttribute('aria-pressed',String(q===btn)))
     pages.forEach(p=>p.hidden=p.dataset.frPage!==btn.dataset.frPick)
     live.textContent=t('已切换到','Showing')+' '+pages.find(q=>!q.hidden).querySelector('strong').textContent
     return
   }
   function render(p,e){
     let s=p.querySelector('strong').textContent+'\n\n'+[...p.querySelectorAll('dl>div')].map(q=>q.querySelector('dt').textContent+'\n'+q.querySelector('dd').textContent).join('\n\n')
     if(e&&p.querySelector('table'))s+='\n\n'+[...p.querySelectorAll('tr')].map(q=>[...q.children].map(a=>a.textContent).join('\t')).join('\n')
     return s
   }
   const current=pages.find(p=>!p.hidden)
   if(btn.dataset.fr==='verify'){globalThis.LabAudit?.open?.('reading');return}
   if(['word','collect','collect-all','book'].includes(btn.dataset.fr)){
     try{await (await import('./reading-notebook.mjs?v=ec74853b0a8b68')).companion(root,btn,current,live)}
     catch(err){live.textContent=err.message}
     return
   }
   if(btn.dataset.fr==='copy'){
     const value=render(current,false)
     try{await navigator.clipboard.writeText(value);live.textContent=t('已复制当前图的四段文字','Reading copied')}
     catch{
       const field=document.createElement('textarea');field.value=value;field.rows=5;field.readOnly=true
       live.replaceChildren(t('可手动复制选中文字','Copy the selected text'),field);field.focus();field.select()
     }
   }else{
     const refs=[...root.querySelectorAll('.fr-refs a')].map(q=>q.textContent+'  '+q.href)
     const text=pages.map(p=>render(p,true)).join('\n\n————————\n\n')+'\n\n'+refs.join('\n')
     save('ResearchLab-'+(slug(pages[0].querySelector('strong').textContent)||'reading')+'.txt','\ufeff'+text,'text/plain;charset=utf-8')
     live.textContent=t('已导出图注、解读、结论和边界','Exported legend, reading, conclusion and limitations')
   }
 },true)
}
attach()
