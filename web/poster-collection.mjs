import {catalogue,fetchPlate} from './poster-editions.mjs?v=75c45309f7193f'
export async function siteCollection(){
 const items=validateManifest(await catalogue())
 const selected=library(items,async k=>fetchPlate(k.split('/').at(-1).split('.')[0]),null,'edition')
 selected.preview=async code=>dataURI(await fetchPlate(code,true),'png')
 return selected
}
import {t,sha} from './labkit.mjs?v=75c45309f7193f'
import {unzipSync,strFromU8} from './vendor/research.mjs'
import {applyMaterial,verifyMaterial} from './poster-materials.mjs?v=75c45309f7193f'
const unavailable=()=>Error(t('素材库读取失败，请选用完整的海报素材包。','Cannot open this library. Choose an intact poster collection.'))
const check=o=>{if(!o)throw unavailable()}
const within=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max
const safeName=x=>typeof x==='string'&&x.trim().length&&x.length<=48&&!/[\x00-\x1f<>]/.test(x)
const allowed=['question','methods','results','conclusion','limits','takeaway','event','contact','sources','art','more']
function box(a){
 check(Array.isArray(a)&&a.length===4&&a.every(k=>within(k,0,1000))&&a[2]>=35&&a[3]>=8&&a[0]+a[2]<=1000&&a[1]+a[3]<=1000)
 return a.slice()
}
export function validateFrame(o){
 check(o&&/^[0-9]{2}-(90|A0)-[LP]$/.test(o.code)&&safeName(o.zh)&&safeName(o.en))
 const {code,zh,en,width,height,columns,base,accent,kind,header,dark,logoRight}=o
 const [group,size,direction]=code.split('-'),d=size==='90'?[900,1200]:[841,1189]
 check(typeof code==='string'&&group!=='00'&&width===d[+(direction==='L')]&&height===d[+(direction==='P')])
 check(Number.isInteger(columns)&&within(columns,1,4)&&[base,accent].every(x=>typeof x==='string'&&/^#[\da-f]{6}$/i.test(x)))
 check(['sans','serif'].includes(kind)&&within(header,55,250)&&typeof dark==='boolean'&&typeof logoRight==='boolean')
 check(Array.isArray(o.checks)&&o.checks.length===3&&o.checks.every(x=>typeof x==='string'&&/^[\da-f]{64}$/.test(x)))
 check(Array.isArray(o.panels)&&o.panels.length>=3&&o.panels.length<=12)
 const seen=new Set()
 const panels=o.panels.map(z=>{
   const b=box(z.box),band=z.band?box(z.band):null
   check(b[2]>=110&&b[3]>=50&&b[1]>=header-6&&Array.isArray(z.fields)&&z.fields.length>=1&&z.fields.length<=3)
   if(band)check(band[0]>=b[0]-12&&band[0]+band[2]<=b[0]+b[2]+12&&band[1]+band[3]<=b[1]+b[3]-25&&Math.abs(band[1]-b[1])<35)
   for(const k of z.fields){check(allowed.includes(k)&&!seen.has(k));seen.add(k)}
   return {box:b,band,fields:z.fields.slice(),light:!!z.light}
 })
 check(allowed.filter(k=>!['more','event'].includes(k)).every(k=>seen.has(k)))
 return {code,zh,en,width,height,columns,base,accent,kind,header,dark,logoRight,checks:o.checks.slice(),panels}
}
export function collectionName(x){
 const n=+x.code.slice(0,2),c=x.columns
 const colors=[null,['青蓝','Teal'],['湖蓝','Azure'],['蓝灰','Slate'],['粉蓝','Pastel'],['靛蓝','Indigo'],['淡紫','Violet']]
 if(!colors[n])return t(x.zh,x.en)
 return t(colors[n][0]+['','单','双','三','四'][c]+'栏',colors[n][1]+' · '+c+' columns')
}
export const collectionTitle=x=>collectionName(x)
export const collectionSize=x=>x.code.split('-')[1]==='90'?'90 × 120 cm':'A0'
export const collectionLabel=x=>[collectionTitle(x),collectionSize(x),x.width>x.height?t('横版','Landscape'):t('竖版','Portrait')].join(' · ')
export const variantOf=o=>o.code.slice(3)
function dataURI(bytes,type){
 let s=''
 for(let i=0;i<bytes.length;i+=24576)s+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)))
 return 'data:image/'+type+';base64,'+s
}
export async function openFrame(raw,bytes){
 const info=validateFrame(raw)
 check(bytes instanceof Uint8Array&&bytes.length>100&&bytes.length<=12e6&&await sha(bytes)===info.checks[2])
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 check(view.getUint32(0)===0x89504e47&&view.getUint32(4)===0x0d0a1a0a&&view.getUint32(12)===0x49484452)
 const w=view.getUint32(16),h=view.getUint32(20)
 check(w>99&&h>99&&w*h<=24000000&&Math.abs(w/h-info.width/info.height)<.002)
 return {info,background:{bytes,url:dataURI(bytes,'png'),vb:[0,0,w,h],ext:'png',name:'Design',caption:collectionTitle(info)}}
}
export function useFrame(p,frame){
 const s=frame.info
 const count=Math.min(3,s.columns)
 const m=verifyMaterial({id:s.checks[0].slice(0,16),page:1,w:s.width,h:s.height,base:s.base,accent:s.accent,header:s.dark?'band':'line',type:s.kind,head:.18,body:1,gutter:1,cols:Array(count).fill(1/count)})
 applyMaterial(p,m);p.frame=frame
 return p
}
function validateManifest(o){
 check(o?.format==='ResearchLab.PrivatePosters'&&o.version===1&&Array.isArray(o.items)&&within(o.items.length,1,64))
 const items=o.items.map(validateFrame)
 check(items.length===new Set(items.map(x=>x.code)).size)
 return items
}
const path=(item,extension)=>'items/'+item.code+extension
export async function unpackCollection(file){
 check(file&&file.size>40&&file.size<=192e6)
 let n=0,all=0
 const seen=new Set()
 const blobs=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:q=>{
    const k=q.name
    if(!/^(library\.json|items\/\d\d-(90|A0)-[PL]\.(png|jpg|pptx))$/.test(k))return false
    const max=k.endsWith('.json')?300000:k.endsWith('.jpg')?2000000:k.endsWith('.png')?12000000:32000000
    check(!seen.has(k)&&within(q.originalSize,1,max)&&(all+=q.originalSize)<=198e6&&++n<=193)
    seen.add(k);return true
 }})
 check(blobs['library.json'])
 const items=validateManifest(JSON.parse(strFromU8(blobs['library.json'])))
 check(items.length*3+1===n)
 for(const item of items)for(const [i,ext] of ['.pptx','.jpg','.png'].entries()){
   const raw=blobs[path(item,ext)]
   check(raw&&await sha(raw)===item.checks[i])
   if(i===0)check(raw[0]===80&&raw[1]===75)
   if(i===1)check(raw[0]===255&&raw[1]===216)
 }
 return library(items,async k=>blobs[k],file)
}
function library(items,get,file=null,mode='session'){
 const urls=new Map()
 const byCode=new Map(items.map(item=>[item.code,item]))
 return {items,file,mode,find:key=>byCode.get(key),
   async preview(code){
     if(urls.has(code))return urls.get(code)
     const item=byCode.get(code);check(item)
     const value=await get(path(item,'.jpg'))
     check(value&&value[0]===255&&value[1]===216&&value.length<=2e6&&await sha(value)===item.checks[1])
     const url=dataURI(value,'jpeg');urls.set(code,url);return url
   },
   async frame(code){
     const item=byCode.get(code);check(item)
     return openFrame(item,await get(path(item,'.png')))
   },
   async original(code){
     const item=byCode.get(code);check(item)
     const bytes=await get(path(item,'.pptx'))
     check(bytes&&bytes[0]===80&&bytes[1]===75&&bytes.length<=32e6&&await sha(bytes)===item.checks[0])
     return bytes
   }
 }
}
// Only the local personal launcher declares this tag. No network probing on shared sites.
export async function deviceCollection(){
 if(!document.querySelector('meta[name="researchlab-personal"][content="poster-v1"]'))return null
 if(!['127.0.0.1','localhost'].includes(location.hostname))return null
 const get=async k=>{
   const url=new URL('./_local/poster/'+k,document.baseURI)
   check(url.origin===location.origin)
   const res=await fetch(url,{mode:'same-origin',redirect:'error',cache:'no-store'})
   check(res.ok)
   return new Uint8Array(await res.arrayBuffer())
 }
 const data=await get('library.json')
 check(data.length<300000)
 return library(validateManifest(JSON.parse(strFromU8(data))),get,null,'local')
}
export async function onDevice(action,blob=null){
 if(!globalThis.indexedDB){if(action==='read')return null;throw Error(t('当前浏览器未启用本机存储。','Browser storage is unavailable.'))}
 const scope=new URL('./',document.baseURI).pathname
 const db=await new Promise((ok,bad)=>{
   const req=indexedDB.open('ResearchLab-PosterLibrary-v1',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('shelves')
   req.onsuccess=()=>ok(req.result);req.onerror=()=>bad(req.error||unavailable())
   req.onblocked=()=>bad(unavailable())
 })
 try{
   const result=await new Promise((ok,bad)=>{
     const tx=db.transaction('shelves',action==='read'?'readonly':'readwrite')
     const a=tx.objectStore('shelves')
     const req=action==='keep'?a.put(blob,scope):action==='clear'?a.delete(scope):a.get(scope)
     tx.oncomplete=()=>ok(req.result)
     tx.onabort=tx.onerror=()=>bad(tx.error||unavailable())
   })
   if(action==='read'&&result){const shelf=await unpackCollection(result);shelf.mode='saved';return shelf}
   return null
 }finally{db.close()}
}
