import sanitize from './vendor/purify.mjs'
import {h,t,sha,utf8,svgText,svgFrame,palette,asPNG,save} from './labkit.mjs?v=6c2d9b324fe704'
const invalid=(ok,cn,en)=>{if(!ok)throw Error(t(cn,en))}
const MAX=24*1024*1024
const opts='svg g image title desc text tspan rect circle ellipse path line polyline polygon defs use symbol clipPath mask pattern linearGradient radialGradient stop textPath marker'.split(' ')
const styling='color fill fill-opacity fill-rule font-family font-size font-weight font-style stroke stroke-opacity stroke-width stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-miterlimit text-anchor text-decoration opacity alignment-baseline dominant-baseline paint-order letter-spacing word-spacing vector-effect shape-rendering text-rendering clip-rule clip-path mask visibility display stop-color stop-opacity'.split(' ')
const attrs='id class viewBox preserveAspectRatio x y dx dy x1 y1 x2 y2 cx cy r rx ry width height d points transform href xlink:href xmlns xmlns:xlink xml:space role aria-label offset gradientUnits gradientTransform spreadMethod clipPathUnits maskUnits maskContentUnits patternUnits patternContentUnits patternTransform startOffset markerHeight markerWidth markerUnits refX refY orient marker-start marker-mid marker-end'.split(' ').concat(styling)
const safeRef=/^#[A-Za-z0-9_.:-]+$/,safeImage=/^data:image\/(?:png|jpeg);base64,[\w+\/=]+$/i
const icon=()=>t('图文件需为独立 SVG、PNG 或 JPEG。请移除脚本、外部链接和不支持的特效。','Use standalone SVG, PNG or JPEG. Remove scripts, external links and unsupported effects.')
const unitPx=v=>{const m=/^([0-9.]+)(mm|pt|px|cm|in)?$/i.exec(v||'');return m?+m[1]*({mm:96/25.4,pt:96/72,px:1,cm:96/2.54,in:96}[m[2]?.toLowerCase()||'px']):NaN}
const validVal=q=>!/[\\;<>{}@]|\/\*|\b(?:data|javascript|https?|file)\s*:|expression\s*\(/i.test(q)&&(!q.toLowerCase().includes('url')||/^url\(['"]?#[\w.:-]+['"]?\)$/.test(q))
export function cleanSvg(raw){
 invalid(typeof raw==='string'&&raw.length<MAX&&!/<!ENTITY|<!DOCTYPE[^>]*\[|<\?xml-stylesheet|<\s*(?:script|foreignobject|iframe|style|animate|set|animateMotion|animateTransform|filter|a)\b|\son\w+\s*=/i.test(raw),icon(),icon())
 const doc=new DOMParser().parseFromString(raw,'image/svg+xml'),el=doc.documentElement
 invalid(!doc.querySelector('parsererror')&&el.localName==='svg'&&el.namespaceURI==='http://www.w3.org/2000/svg'&&el.querySelectorAll('*').length<=140000,icon(),icon())
 const ids=new Map(),refs=[]
 let codes=0,num=0
 const process=node=>{
    invalid(node.namespaceURI==='http://www.w3.org/2000/svg'&&opts.includes(node.localName),icon(),icon())
    const style=node.getAttribute('style')||''
    if(style){
       // Convert inert presentation attributes only. No arbitrary CSS survives import.
       for(const pair of style.split(';')){
         const i=pair.indexOf(':');if(i<0)continue
         const key=pair.slice(0,i).trim().toLowerCase(),v=pair.slice(i+1).trim()
         if(!styling.includes(key))continue
         invalid(validVal(v),icon(),icon());node.setAttribute(key,v)
       }
       node.removeAttribute('style')
    }
    for(const attr of Array.from(node.attributes)){
       const k=attr.name,v=attr.value
       if(!attrs.includes(k)||k==='class'){node.removeAttribute(k);continue}
       if(k==='xmlns'||k==='xmlns:xlink')continue
       if(k==='id'){
         invalid(!ids.has(v)&&safeRef.test('#'+v),icon(),icon());ids.set(v,'v'+(++num))
       }else if(k.endsWith('href')){
         if(node.localName==='image'){invalid(safeImage.test(v),icon(),icon());codes+=v.length}
         else {invalid(safeRef.test(v),icon(),icon());refs.push([node,k,v.slice(1),false])}
       }else if(styling.includes(k)||k.startsWith('marker-')){
         if(!/url/i.test(v)&&!['clip-path','mask','marker-start','marker-mid','marker-end'].includes(k)){
            if(!validVal(v))node.removeAttribute(k)
         }else if(v!=='none'){
            const m=/^url\(['"]?#([\w.:-]+)['"]?\)$/.exec(v)
            invalid(m,icon(),icon());refs.push([node,k,m[1],true])
         }
       }
    }
 }
 process(el)
 for(const node of el.querySelectorAll('*'))process(node)
 for(const [node,k,key,func] of refs){
    invalid(ids.has(key),icon(),icon())
    const next=func?'url(#'+ids.get(key)+')':'#'+ids.get(key)
    node.removeAttribute(k);node.setAttribute(k==='xlink:href'?'href':k,next)
 }
 for(const node of el.querySelectorAll('[id]'))node.setAttribute('id',ids.get(node.id))
 el.removeAttribute('id')
 let vb=(el.getAttribute('viewBox')||'').trim().split(/[ ,]+/).map(Number)
 if(vb.length!==4)vb=[0,0,unitPx(el.getAttribute('width')),unitPx(el.getAttribute('height'))]
 invalid(vb.every(Number.isFinite)&&vb[2]>0&&vb[3]>0&&vb[2]/vb[3]<100&&vb[3]/vb[2]<100,icon(),icon())
 for(const k of ['width','height','x','y','viewBox','xmlns:xlink','xmlns'])el.removeAttribute(k)
 el.setAttribute('viewBox',vb.join(' '))
 const xml=new XMLSerializer().serializeToString(el)
 const purifier=typeof sanitize.sanitize==='function'?sanitize:sanitize(window)
 const result=purifier.sanitize(xml,{ALLOWED_TAGS:opts,ALLOWED_ATTR:attrs,ALLOW_DATA_ATTR:false,ALLOW_ARIA_ATTR:true,ADD_DATA_URI_TAGS:['image'],RETURN_TRUSTED_TYPE:false,PARSER_MEDIA_TYPE:'application/xhtml+xml',NAMESPACE:'http://www.w3.org/2000/svg'})
 const safe=new DOMParser().parseFromString(result,'image/svg+xml')
 invalid(safe.documentElement.localName==='svg'&&!safe.querySelector('parsererror')&&safe.querySelectorAll('image').length===el.querySelectorAll('image').length&&safe.querySelectorAll('path,rect,circle,line,polygon,image,text').length>0,icon(),icon())
 return {svg:result,vb,raster:codes>0,text:!!el.querySelector('text')}
}
export function rekey(svg,k){
 return svg.replace(/(\sid=")v(\d+)(")/g,'$1p'+k+'v$2$3').replace(/(\s(?:xlink:)?href="#)v(\d+)(")/g,'$1p'+k+'v$2$3').replace(/url\(#v(\d+)\)/g,'url(#p'+k+'v$1)')
}
export const toData=file=>new Promise((ok,bad)=>{const reader=new FileReader();reader.onerror=()=>bad(Error(icon()));reader.onload=()=>ok(reader.result);reader.readAsDataURL(file)})
import {safeReading} from './publishing-reading.mjs?v=6c2d9b324fe704'
export async function loadPanel(file,label='',meta={}){
 invalid(file?.size>0&&file.size<=MAX,t('每张图最大 24 MB。','Each figure is limited to 24 MB.'),'Each panel is limited to 24 MB.')
 const bytes=new Uint8Array(await file.arrayBuffer()),hash=await sha(bytes),name=(file.name||'Figure').slice(0,140)
 let record
 if(bytes[0]===137&&bytes[1]===80||bytes[0]===255&&bytes[1]===216){
   const mime=bytes[0]===137?'image/png':'image/jpeg'
   const bitmap=await createImageBitmap(new Blob([bytes],{type:mime}),{imageOrientation:'from-image'})
   const {width:w,height:z}=bitmap;bitmap.close()
   invalid(w>0&&z>0&&w*z<=36000000,'单幅位图请控制在 3600 万像素内。','Use an image up to 36 MP.')
   const url=await toData(new Blob([bytes],{type:mime}))
   record={url,vb:[0,0,w,z],raster:true,text:false,ext:mime.slice(6)}
 }else record={...cleanSvg(new TextDecoder().decode(bytes)),ext:'svg'}
 return {...record,hash,bytes,name,label:(label||name.replace(/\.\w+$/,'')).slice(0,145),caption:'',reading:safeReading(meta.reading),source:meta.source||'',stats:'',data:meta.data?.slice(0,15000000)||'',colors:meta.colors||[],variable:!!meta.variable}
}
