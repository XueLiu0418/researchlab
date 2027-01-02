/* Internal computation transport. Never proxy data to the network or persist uploaded files. */
(()=>{
'use strict'
const root=new URL('./',document.currentScript.src),network=window.fetch.bind(window)
const pending=new Map(),btn=document.createElement('div'),el=(id)=>document.getElementById(id)
const en=()=>window.LabLang?.current==='en',t=(a,b)=>en()?b:a
let worker,seq=0,timer,inProgress=0
btn.id='session-compute';btn.setAttribute('role','status');btn.setAttribute('translate','no');btn.hidden=true
btn.innerHTML='<i></i><div><b></b><small></small></div>'
document.body.append(btn)
const info=(x,y,keep=false)=>{
 clearTimeout(timer)
 btn.querySelector('b').textContent=x
 btn.querySelector('small').textContent=y||''
 btn.hidden=!x;btn.classList.toggle('done',keep)
 if(keep)timer=setTimeout(()=>{btn.hidden=true},9500)
}
function progress(p,d){
 const titles={
  starting:t('启动网页计算环境','Starting the browser runtime'),
  base:t('首次载入计算组件，数据留在本页','Loading components. Data stays on this page.'),
  packages:t('准备本次分析所需的程序包','Preparing the analysis packages'),
  modules:t('下载计算组件','Downloading research packages'),
  ready:t('计算环境已就绪','Runtime ready'),
  computing:t('正在本页计算','Processing in this tab')
 }
 info(titles[p],d||t('请保留当前页面','Keep this tab open'))
}
const failure=s=>new Response(JSON.stringify({error:s}),{status:503,headers:{'Content-Type':'application/json'}})
function launch(){
 if(worker)return
 worker=new Worker(new URL('compute.mjs?v=e268544052fa96',root),{type:'module',name:'ResearchLab'})
 worker.onmessage=({data})=>{
   const {id,phase,detail,status,bytes,mime,disposition,error}=data
   if(!pending.has(id))return
   if(phase){progress(phase,detail);return}
   const complete=pending.get(id);pending.delete(id)
   if(!pending.size)info('')
   if(error){complete(failure(t('未能完成计算，请检查网络与可用内存。','Runtime unavailable. Check connection and memory. ')+' '+error));return}
   const headers={'Content-Type':mime||'application/octet-stream'}
   if(disposition)headers['Content-Disposition']=disposition
   complete(new Response(bytes,{status,headers}))
 }
 worker.onerror=()=>{
  for(const [,resolve] of pending)resolve(failure(t('计算组件启动失败，请检查网络，使用新版浏览器重试。','Could not load the runtime. Check your connection and try a recent browser.')))
  pending.clear();worker.terminate();worker=null;info('')
 }
}
async function local(url,options){
 if(url.pathname==='/api/status')return Response.json({version:'3.1 Web',name:'ResearchLab',semantic:false})
 if(url.pathname==='/api/history'&&!worker)return Response.json([])
 const msg={url:url.pathname+url.search,method:(options.method||'GET').toUpperCase()},files=[]
 const value=options.body
 if(value instanceof FormData){
   msg.form=[]
   for(const [key,v] of value.entries()){
    if(v instanceof Blob){
     if(!v.size&&!v.name)continue
     if(v.size>100*1024**2)return failure(t('单个文件请控制在 100 MB 内。','Keep individual files below 100 MB.'))
     msg.form.push({key,name:v.name||'image.png',i:files.length,type:v.type})
     files.push(new Uint8Array(await v.arrayBuffer()))
    }else msg.form.push({key,value:v})
   }
 }else if(value!=null){msg.body=String(value);msg.mime=new Headers(options.headers).get('Content-Type')}
 if(!worker){progress('starting');launch()}
 const id=++seq
 return new Promise(resolve=>{
   pending.set(id,resolve)
   try{worker.postMessage({id,msg,files},files.map(a=>a.buffer))}
   catch(e){pending.delete(id);info('');resolve(failure(e.message))}
 })
}
window.fetch=(input,options={})=>{
 const url=new URL(input instanceof Request?input.url:input,location.href)
 if(url.origin===location.origin&&url.pathname.startsWith('/api/'))return local(url,options)
 return network(input,options)
}
const filename=(r,url)=>{
 const disp=r.headers.get('Content-Disposition')||''
 try{return decodeURIComponent(disp.match(/filename\*=UTF-8''([^;]+)/i)?.[1]||disp.match(/filename="?([^";]+)/i)?.[1]||url.pathname.split('/').pop()).replace(/[\\/:*?"<>|]/g,'_')}catch{return 'researchlab-export'}
}
function alertUser(message){
 if(el('alert')){el('alert').textContent=message;el('alert').hidden=false;setTimeout(()=>{el('alert').hidden=true},9200)}
 else info(message,'',true)
}
async function getDownload(a,url){
 if(a.hasAttribute('data-bilingual'))url.searchParams.set('lang',en()?'en':'zh')
 if(a.dataset.requesting)return
 a.dataset.requesting='yes';a.setAttribute('aria-busy','true')
 try{
   const r=await local(url,{})
   if(!r.ok)throw Error((await r.json()).error)
   const aout=document.createElement('a')
   aout.download=a.getAttribute('download')||filename(r,url)
   const link=aout.href=URL.createObjectURL(await r.blob())
   document.body.append(aout);aout.click();aout.remove()
   setTimeout(()=>URL.revokeObjectURL(link),90000)
 }catch(e){alertUser(e.message)}
 finally{delete a.dataset.requesting;a.removeAttribute('aria-busy')}
}
const studioPath='web/clinical/'
function linkTo(url){
 url.searchParams.set('lang',en()?'en':'zh')
 return url
}
// Keep the originating compute worker alive even on mobile browsers without shared popups.
// The frame gets a one-time in-memory reference. The template never contains a row or model value.
let attached
function takeStudio(child){
 const view=attached
 if(!view?.panel.open||child!==view.frame.contentWindow||!view.data)return null
 const data=view.data
 view.data=null
 return data
}
function studioReady(child,error){
 const view=attached
 if(!view||child!==view.frame.contentWindow)return
 clearTimeout(view.timer)
 if(error){view.fail(error);return}
 view.message.hidden=true
 view.frame.hidden=false
 view.frame.focus()
}
async function openStudio({mode,id,key,sample}){
 const hasFit=mode==='run'||mode==='bench'
 if(hasFit&&!/^[a-f0-9]{24}$/.test(id))throw Error(t('无法识别此模型，请重新选择训练记录。','Choose a valid run.'))
 if(attached?.panel.open){attached.frame.focus();return}
 const before=document.activeElement
 const panel=document.createElement('dialog')
 panel.className='rs-studio'
 panel.id='rs-studio'
 panel.setAttribute('aria-labelledby','rs-studio-title')
 panel.setAttribute('translate','no')
 panel.innerHTML='<div class="rs-calc-head"><button type="button" data-back>← '+t('返回分析','Back to analysis')+'</button><span id="rs-studio-title">'+t('临床网页计算器','Clinical calculator')+'</span><button data-save hidden>'+t('保存模型','Save model')+'</button></div><div class="rs-calc-load" role="status"><p></p><button data-retry hidden>'+t('重新读取','Reload')+'</button></div><iframe title="'+t('临床网页计算器','Clinical calculator')+'" referrerpolicy="no-referrer" hidden></iframe>'
 const back=panel.querySelector('[data-back]'),again=panel.querySelector('[data-retry]'),save=panel.querySelector('[data-save]'),frame=panel.querySelector('iframe'),message=panel.querySelector('[role=status]')
 const note=msg=>{message.querySelector('p').textContent=msg;message.hidden=false}
 let round=0,fit
 const view=attached={panel,frame,message,fail(error){frame.hidden=true;again.hidden=false;note(error)}}
 const old=document.documentElement.style.overflow
 document.body.append(panel)
 const leave=()=>panel.close()
 back.onclick=leave
 panel.addEventListener('close',()=>{
   window.removeEventListener('hashchange',leave)
   clearTimeout(view.timer);view.data=null;fit=null;sample=null
   if(attached===view)attached=undefined
   document.documentElement.style.overflow=old;panel.remove()
   before?.focus?.({preventScroll:true})
 },{once:true})
 panel.showModal()
 document.documentElement.style.overflow='hidden'
 window.addEventListener('hashchange',leave)
 save.onclick=()=>{
    if(!fit)return
    const url=URL.createObjectURL(new Blob([JSON.stringify(fit)],{type:'application/json'}))
    const a=document.createElement('a')
    a.href=url;a.download='ResearchLab-calculator.json'
    panel.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
 const retry=again.onclick=async()=>{
   clearTimeout(view.timer)
   const turn=++round
   again.hidden=true
   note(hasFit?t('正在读取本次分析的模型参数…','Reading your fitted model…'):t('正在载入已核对的变量…','Reading the selected features…'))
   try{
     const url=studio(key)
     if(key==='fit')url.searchParams.set('new','fit')
     if(hasFit&&!fit){
       const response=await local(new URL('/api/scorecard/model/'+mode+'/'+id,location.href),{})
       const data=await response.json()
       if(!response.ok)throw Error(data.error||t('当前页面找不到该模型。请在导入模型中打开已保存的配置。','Model unavailable. Import a previously saved configuration.'))
       fit=data;save.hidden=false
     }
     if(turn!==round||!panel.open)return
     note(t('正在载入计算器…','Opening calculator…'))
     // Read a fixed, same-origin public template, retaining its versioned assets and CSP.
     const source=new URL('index.html',url)
     const r=await network(source,{cache:'no-cache',redirect:'error',referrerPolicy:'no-referrer'})
     if(!r.ok)throw Error(t('计算器资源加载失败，请检查网络。','Please check the connection and retry.'))
     const doc=new DOMParser().parseFromString(await r.text(),'text/html')
     if(!doc.querySelector('body[data-score-host="browser"] #studio')||!doc.querySelector('script[src*="studio.js"]'))throw Error(t('未能读取计算器模板。','Calculator template not found.'))
     for(const node of doc.querySelectorAll('script[src],link[href],img[src]')){
       const attr=node.hasAttribute('src')?'src':'href'
       const asset=new URL(node.getAttribute(attr),source)
       if(asset.origin!==root.origin||!asset.pathname.startsWith(root.pathname+'web/'))throw Error('Invalid calculator asset.')
       node.setAttribute(attr,asset.href)
     }
     for(const node of doc.querySelectorAll('a[href]'))node.setAttribute('href',new URL(node.getAttribute('href'),source).href)
     if(turn!==round||!panel.open)return
     view.data={url:url.href,mode,fit,sample}
     frame.dataset.rsStudio='active'
     frame.srcdoc='<!doctype html>'+doc.documentElement.outerHTML
     view.timer=setTimeout(()=>{if(message.hidden||!panel.open)return;again.hidden=false;note(t('加载时间较长。可重试或先保存模型，原分析仍在本页。','Still loading. Retry or save your model. The analysis is still open.'))},30000)
   }catch(e){if(turn===round&&panel.open)view.fail(e.message)}
 }
 return retry()
}
const pages={nomogram:'',stack:'stack',deep:'deep',tuning:'fit',moe:'moe'}
function studio(key){
 const url=linkTo(new URL(studioPath,root))
 if(pages[key])url.searchParams.set('new',pages[key])
 if(key==='tuning')url.searchParams.set('tune','1')
 return url
}
window.FullResearch={root,studio,openStudio,takeStudio,studioReady,alert:alertUser,compute:local,get started(){return !!worker}}
document.addEventListener('click',ev=>{
 const a=ev.target.closest?.('a[href]')
 if(!a)return
 const url=new URL(a.href,location.href)
 if(url.origin!==location.origin)return
 if(url.pathname.startsWith('/api/')){
    ev.preventDefault();ev.stopImmediatePropagation();getDownload(a,url);return
 }
 const hash=url.hash.slice(1)
 if(Object.hasOwn(pages,hash)&&url.pathname===location.pathname){
    a.href=studio(hash).href
    a.target='_blank';a.rel='noopener noreferrer'
 }else if(url.pathname===new URL(studioPath,root).pathname){
    for(const mode of ['run','bench'])if(a.dataset.calculator===mode||url.searchParams.has(mode)){
      ev.preventDefault();ev.stopImmediatePropagation()
      openStudio({mode,id:a.dataset.fit||url.searchParams.get(mode)}).catch(e=>alertUser(e.message))
      return
    }
    a.href=linkTo(url).href
    a.target='_blank';a.rel='noopener noreferrer'
 }
},true)
try{
 const setting=new URL(location.href).searchParams.get('lang')
 if(['en','zh'].includes(setting))localStorage.setItem('rl-full-lang',setting)
}catch{}
})()
