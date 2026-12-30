import {library} from './cf-catalog.mjs?v=70f782790b3a66'
import {sha,t} from './labkit.mjs?v=70f782790b3a66'
import {unzipSync,strFromU8} from './vendor/research.mjs'
import {need,grid} from './bio-parse.mjs?v=70f782790b3a66'
export const cfKeys=Object.keys(library.templates)
export const cfURL='https://github.com/yrui-cmd/Cell_Data_Fig'
export const sourceCode=k=>library.templates[k]?.id
export const ref=library.commit
const files=new Map()
const url=file=>'https://raw.githubusercontent.com/yrui-cmd/Cell_Data_Fig/'+ref+'/'+file.split('/').map(encodeURIComponent).join('/')
const verify=async(k,kind,bytes)=>{
 const z=library.templates[k]
 need(z&&bytes instanceof Uint8Array&&bytes.length<300000,'插件文件不完整。','Incomplete plugin file.')
 need(await sha(bytes)===z[kind==='code'?'expected':'example'],'模板与已核验的版本不一致，未载入。','This file differs from the reviewed revision.')
 return bytes
}
export async function importLocal(bytes){
 need(bytes.length<170e6,'请使用原版压缩包或 8 个模板的小包。','Use the original ZIP or eight-template bundle.')
 const wanted=new Set(cfKeys.flatMap(k=>[library.templates[k].code,library.templates[k].csv]))
 const clean=p=>p.replace(/^Cell_Data_Fig-[\w.-]+\//,'')
 let total=0
 const archive=unzipSync(bytes,{filter:f=>{
  if(!wanted.has(clean(f.name)))return false
  total+=f.originalSize
  need(f.originalSize<300000&&total<3e6,'模板文件过大。','Template too large.')
  return true
 }})
 const pending=[]
 for(const k of cfKeys){
   for(const kind of ['code','csv']){
     const spec=library.templates[k],key=Object.keys(archive).find(p=>clean(p)===spec[kind])
     if(!key&&kind==='csv')continue
     pending.push([spec[kind],await verify(k,kind,archive[key])])
   }
 }
 pending.forEach(([p,data])=>files.set(p,data))
 return pending.length
}
export async function fetchAsset(k,kind){
 const spec=library.templates[k]
 need(cfKeys.includes(k)&&['code','csv'].includes(kind),'不支持的模板。','Unsupported template.')
 const p=spec[kind]
 if(files.has(p))return files.get(p)
 let data
 try{
  const r=await fetch(url(p),{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(24000)})
  if(!r.ok)throw Error(r.status)
  data=new Uint8Array(await r.arrayBuffer())
 }catch{throw Error(t('无法加载 GitHub 原件。可导入已下载的 Cell_Data_Fig ZIP，或继续使用本页绘图。','GitHub could not be reached. Import the downloaded Cell_Data_Fig ZIP or use the built-in plotter.'))}
 const bytes=await verify(k,kind,data)
 files.set(p,bytes)
 return bytes
}
export const cfSample=async k=>strFromU8(await fetchAsset(k,'csv'))
export async function original(k,text){
 const {cols,rows}=grid(text)
 const bytes=await fetchAsset(k,'code')
 const w=new Worker(new URL('./cf-python-worker.mjs?v=70f782790b3a66',import.meta.url),{type:'module'})
 try{
   const raw=await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error(t('原模板计算超时，请减少行数。','Template timed out. Use fewer rows.'))),110000)
     w.onmessage=({data:d})=>{clearTimeout(timer);d.svg?resolve(d.svg):reject(Error(d.error))}
     w.onerror=()=>{clearTimeout(timer);reject(Error(t('原版渲染器加载失败。','Unable to load the original renderer.')))}
     w.postMessage({id:k,cols,rows,bytes})
   })
   const {cleanSvg}=await import('./figure-files.mjs?v=70f782790b3a66')
   return {...cleanSvg(raw),pin:library.templates[k].expected}
 }finally{w.terminate()}
}
