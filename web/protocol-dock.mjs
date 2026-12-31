// Non-destructive research drawer. Never navigate away from a running model.
import {t,h,styleSheet} from './labkit.mjs?v=2828c03623818f'
import {current,auditRecord,checkset,label} from './protocol-store.mjs?v=2828c03623818f'
import {moduleLabels} from './module-labels.mjs?v=2828c03623818f'
const clinical=document.body.dataset.page==='clinical'
if(clinical&&!window.LabLang)window.LabLang={get current(){return document.documentElement.lang.startsWith('en')?'en':'zh'}}
const dock=document.createElement('div')
dock.className='pc-dock'
dock.setAttribute('translate','no')
const main=document.getElementById(clinical?'exhibit':'main')
if(main)main.before(dock)
const icon=s=>`<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${s}"/></svg>`
const checks=icon('M5 3h14v18H5z M8 8l1.5 1.5L12 6.5M14 8h2M8 15l1.5 1.5L12 13.5M14 15h2')
const notes=icon('M4 4q5-2 8 1 3-3 8-1v16q-4-2-8 0-4-2-8 0z M12 5v15 M7 8h2M15 8h2M7 12h2M15 12h2')
let count=0
function render(){
 const key=current()
 dock.hidden=!key||['reading','standards','skills'].includes(key)
 if(dock.hidden){dock.replaceChildren();return}
 const set=checkset(key)
 const done=Object.values(set.responses).filter(q=>q.state==='done').length
 dock.innerHTML=`<div>${set.rerun&&done===0?'<small>'+t('新结果待复核','New results to check')+'</small>':''}
 <button type="button" data-standards aria-label="${h(t('核查当前分析','Review current analysis'))}" title="${h(label(key,t))}">${checks}${t('方法与核查','Reporting checks')}${done?' · '+done:''}</button>
 <button type="button" data-savebook>${notes}${t('图注集','Figure notebook')}${count?' · '+count:''}</button></div>`
}
async function open(key){
 if(!Object.hasOwn(moduleLabels,key))key='reading'
 const wrap=document.createElement('dialog')
 wrap.className='pc-dialog';wrap.setAttribute('translate','no');wrap.setAttribute('aria-label',label(key,t))
 wrap.innerHTML=`<div class="lx pc">${t('加载核查清单…','Loading checks…')}</div>`
 styleSheet();styleSheet('standards')
 document.body.append(wrap)
 wrap.addEventListener('close',()=>{wrap.remove();render()},{once:true})
 wrap.showModal()
 try{
    const {showChecklist}=await import('./standards.js?v=2828c03623818f')
    if(wrap.isConnected)await showChecklist(wrap.firstElementChild,key,true)
 }catch(e){
    wrap.innerHTML=`<form method="dialog"><p>${h(e.message)}</p><button>${t('关闭','Close')}</button></form>`
 }
}
window.LabAudit={
 record(path,args,value){auditRecord(path,args,value);render()},
 open(key){return open(key||current())},
 refresh:render
}
dock.onclick=async e=>{
 if(e.target.closest('[data-standards]'))return open(current())
 if(e.target.closest('[data-savebook]')){
    const b=await import('./reading-notebook.mjs?v=2828c03623818f')
    b.openNotebook()
 }
}
window.addEventListener('hashchange',render)
document.addEventListener('lab-language',render)
document.addEventListener('lab-notebook',async()=>{count=(await import('./reading-notebook.mjs?v=2828c03623818f')).listReadings().length;render()})
if(clinical)new MutationObserver(()=>{render();document.dispatchEvent(new Event('lab-language'))}).observe(document.documentElement,{attributeFilter:['lang']})
render()
