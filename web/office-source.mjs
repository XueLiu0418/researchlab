// Bounded, read-only extraction from current Office Open XML documents. Never resolves remote references.
import {unzipSync,strFromU8} from './vendor/research.mjs'
import {t} from './labkit.mjs?v=e0e05098b7eaa4'
const XMLNS='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const WORD_STRICT='http://purl.oclc.org/ooxml/wordprocessingml/main'
const bad=(message,english)=>{throw Error(t(message,english))}
const norm=s=>String(s||'').replace(/[\u0000\u200b\ufeff]/g,'').replace(/[ \t]{2,}/g,' ').trim()
const nodes=(root,key)=>Array.from(root.getElementsByTagNameNS('*',key))
const ink=s=>String(s||'').trim()
export const wordAttr=(el,k)=>el?.getAttributeNS(XMLNS,k)||el?.getAttributeNS(WORD_STRICT,k)||el?.getAttribute('w:'+k)||''
export function officeXML(bytes){
 if(!bytes||bytes.byteLength>18*1024*1024)bad('缺少必要的 Office 部件或文档体积超限。','Missing or oversized Office document part.')
 const s=typeof bytes==='string'?bytes:strFromU8(bytes)
 if(/<!DOCTYPE|<!ENTITY/i.test(s))bad('文件包含不支持的文档类型或实体。','Unsupported document type declaration or entity.')
 const xml=new DOMParser().parseFromString(s,'application/xml')
 if(!xml.documentElement||nodes(xml,'parsererror').length)bad('无法读取 Office 内部 XML，请重新另存为标准文件。','Malformed Office XML. Save as a standard Office file and retry.')
 return xml
}
export function officeParts(bytes,mode='text'){
 if(!bytes?.length||bytes.length>40*1024*1024)bad('Office 文档大小上限为 40 MB。','Office files must be under 40 MB.')
 let total=0,seen=new Set()
 const data=unzipSync(bytes,{filter(e){
   const p=e.name
   if(!p||p.length>422||/(?:^|\/)(?:\.{1,2}|__proto__|constructor|prototype)(?:\/|$)|^\/|[\\\x00-\x1f:]/i.test(p)||seen.has(p.toLowerCase())||seen.size>4350)
      bad('压缩包路径重复或不受支持。','Invalid or duplicate archive path.')
   seen.add(p.toLowerCase())
   if(/(?:^|\/)(?:vbaproject\.bin|activex|macros)(?:\/|$)/i.test(p))
      bad('请另存为不带宏和控件的普通 DOCX 或 PPTX。','Save as a macro-free DOCX or PPTX without active controls.')
   if(p.endsWith('/'))return false
   if(mode!=='full'&&!/^(?:word\/document\.xml|ppt\/(?:presentation\.xml|_rels\/presentation\.xml\.rels|slides\/slide\d+\.xml))$/.test(p))return false
   if(!Number.isSafeInteger(e.originalSize)||e.originalSize<0||(total+=e.originalSize)>128*1024*1024||e.originalSize>40*1024*1024)
      bad('文档解压后体积过大，请拆分文件。','Expanded Office document is too large. Split it first.')
   return true
 }})
 if(Object.values(data).some(a=>a.length>40*1024*1024))bad('文件内部部件过大。','Oversized file part.')
 return data
}
export function readParagraph(el){
 const found=[]
 for(const e of el.getElementsByTagNameNS('*','*')){
    if(!['t','br','tab','cr'].includes(e.localName))continue
    let p=e.parentNode,skip=false
    for(;p&&p!==el;p=p.parentNode)if(['del','moveFrom','p','instrText','Fallback'].includes(p.localName)){skip=true;break}
    if(skip)continue
    found.push(e.localName==='t'?e.textContent:' ')
 }
 return norm(found.join(''))
}
export function readWord(bytes,keep=false){
 const files=officeParts(bytes,keep?'full':'text')
 const doc=officeXML(files['word/document.xml'])
 const body=nodes(doc,'body')[0]
 if(!body||![XMLNS,WORD_STRICT].includes(body.namespaceURI))bad('无法识别 Word 正文。','Word document body missing.')
 const paragraphs=[]
 for(const p of nodes(body,'p')){
   if(p.namespaceURI!==body.namespaceURI)continue
   let q=p.parentNode,inTable=false,skip=false
   while(q&&q!==body){
    if(['del','moveFrom','Fallback'].includes(q.localName))skip=true
    if(q.localName==='tc')inTable=true
    q=q.parentNode
   }
   if(skip||!q)continue
   const text=readParagraph(p)
   if(!text)continue
   const style=wordAttr(nodes(p,'pStyle')[0],'val')
   paragraphs.push({text,style,inTable,node:keep?p:undefined})
   if(paragraphs.length>40000)bad('文稿段落过多，请拆分附录。','Too many paragraphs. Remove appendices first.')
 }
 return {type:'docx',pages:[paragraphs.map(q=>q.text).join('\n')],paragraphs,files:keep?files:null,doc:keep?doc:null,body:keep?body:null}
}
export function readSlides(bytes){
 const files=officeParts(bytes)
 const slides=Object.keys(files).filter(f=>/^ppt\/slides\/slide\d+\.xml$/.test(f)).sort((a,b)=>Number(a.match(/\d+/)[0])-Number(b.match(/\d+/)[0]))
 if(!slides.length||slides.length>460)bad('请使用含 1 至 460 张幻灯片的 PPTX。','Use a PPTX deck with 1 to 460 slides.')
 let order=slides
 if(files['ppt/presentation.xml']&&files['ppt/_rels/presentation.xml.rels']){
   const pres=officeXML(files['ppt/presentation.xml']),rel=officeXML(files['ppt/_rels/presentation.xml.rels'])
   const lookup=new Map(nodes(rel,'Relationship').filter(x=>x.getAttribute('TargetMode')!=='External').map(e=>[e.getAttribute('Id'),e.getAttribute('Target').replace(/^\/?ppt\//,'')]))
   const list=nodes(pres,'sldId').map(e=>lookup.get(e.getAttribute('r:id')||Array.from(e.attributes).find(a=>a.localName==='id'&&a.prefix)?.value)).map(p=>'ppt/'+p)
   if(list.length&&list.every(p=>slides.includes(p)))order=list
 }
 const pages=order.map(f=>{
   const page=officeXML(files[f])
   if(['0','false'].includes(page.documentElement.getAttribute('show')))return ''
   const groups=nodes(page,'p').map(p=>nodes(p,'t').map(t=>t.textContent).join('')).map(ink).filter(Boolean)
   return groups.join('\n')
 })
 return {type:'pptx',pages}
}
export function officeText(bytes,name){
 const doc=/\.docx$/i.test(name)?readWord(bytes):readSlides(bytes)
 if(!doc.pages.some(p=>p.trim()))bad('未提取到可读正文。请粘贴文字或上传含文本的文件。','No readable text found. Paste text or choose a text-based file.')
 return doc.pages
}
