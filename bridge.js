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
 worker=new Worker(new URL('compute.mjs?v=fcb0b43d787f82',root),{type:'module',name:'ResearchLab'})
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
     if(v.size>52*1024**2)return failure(t('单个文件请控制在 50 MB 内。','Keep individual files below 50 MB.'))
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
function offer(value,mode){
 if(!/^[a-f0-9]{24}$/.test(value)||!window.BroadcastChannel)return
 const ch=new BroadcastChannel('researchlab-full-'+mode+'-'+value)
 const close=()=>ch.close()
 const limit=setTimeout(close,150000)
 ch.onmessage=async ev=>{
   if(ev.data!=='request-model')return
   try{
    const r=await local(new URL('/api/scorecard/model/'+mode+'/'+value,location.href),{})
    const obj=await r.json()
    ch.postMessage(r.ok?{spec:obj}:{error:obj.error})
   }catch(e){ch.postMessage({error:e.message})}
   clearTimeout(limit);setTimeout(close,500)
 }
}
const pages={nomogram:'',stack:'stack',deep:'deep',tuning:'fit',moe:'moe'}
function studio(key){
 const url=linkTo(new URL(studioPath,root))
 if(pages[key])url.searchParams.set('new',pages[key])
 if(key==='tuning')url.searchParams.set('tune','1')
 return url
}
window.FullResearch={root,studio,alert:alertUser,compute:local,get started(){return !!worker}}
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
    for(const k of ['run','bench'])if(url.searchParams.has(k))offer(url.searchParams.get(k),k)
    a.href=linkTo(url).href
    a.target='_blank';a.rel='noopener noreferrer'
 }
},true)
try{
 const setting=new URL(location.href).searchParams.get('lang')
 if(['en','zh'].includes(setting))localStorage.setItem('rl-full-lang',setting)
}catch{}
})()
