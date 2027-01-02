import {t,h,zip,utf8,sha} from './labkit.mjs?v=e268544052fa96'
import {readWord,officeXML,wordAttr} from './office-source.mjs?v=e268544052fa96'
import {editableDoc,wordNs} from './table-files.mjs?v=e268544052fa96'
import {sectionNames,venues,names,loc} from './venue-rules.mjs?v=e268544052fa96'
import {manuscript} from './manuscript-reader.mjs?v=e268544052fa96'
import {strFromU8} from './vendor/research.mjs'

const valid=(ok,cn,en)=>{if(!ok)throw Error(t(cn,en))}
const xmlHeader='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const ns='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const relNS='http://schemas.openxmlformats.org/package/2006/relationships'
const all=(node,key)=>Array.from(node.getElementsByTagNameNS('*',key))
const element=(p,key)=>Array.from(p.children).find(q=>q.localName===key&&q.namespaceURI===p.namespaceURI)
const escaped=s=>h(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')
const simpleParagraph=text=>'<w:p><w:r><w:t xml:space="preserve">'+escaped(text)+'</w:t></w:r></w:p>'
export function textDoc(text){
 const rows=String(text).replace(/\r\n?/g,'\n').split('\n')
 valid(rows.length<=35000&&text.length<1800000,'正文过长，请另存为精简 DOCX。','Too many lines. Use a shorter DOCX.')
 return editableDoc(rows.map(simpleParagraph).join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>')
}
const headings={
 abstract:/^(abstract|summary|摘要|内容摘要)$/i,
 intro:/^(introduction|background|背景|研究背景|前言|引言|介绍)$/i,
 methods:/^((?:patients|data|materials|subjects) (?:and|&) methods|methods?(?: and materials)?|methodology|study design|materials and methods|方法|材料与方法|对象与方法|研究设计(?:与方法)?|研究方法|资料与方法)$/i,
 results:/^(results?(?: and discussion)?|findings|研究结果|结果|结果与讨论)$/i,
 discussion:/^(discussion(?: and conclusions?)?|讨论|讨论与结论)$/i,
 conclusion:/^(conclusions?(?: and implications)?|interpretation|结论|结语)$/i,
 keywords:/^(key\s?words?|关键词|关键字)$/i,
 key:/^(key (?:messages?|points?|findings?)|要点|关键信息|核心信息)$/i,
 display:/^(figure (?:legends?|captions?)|legends?|图注|图片说明|图例)$/i,
 data:/^(data (?:and code )?(?:availability|sharing)(?: statement)?|availability of data and materials|数据(?:与代码)?可(?:用|得)性(?:声明)?|数据共享(?:声明)?)$/i,
 ethics:/^(ethics(?: approval| statement| approval and consent to participate)?|ethical approval|伦理(?:审批|批准|声明|审查)?)$/i,
 author:/^(authors?['’]? contributions?|contributions?|作者贡献(?:声明)?)$/i,
 competing:/^(competing interests?(?: statement)?|conflicts? of interest(?: statement)?|disclosure(?: statement)?|利益冲突(?:声明)?)$/i,
 ack:/^(acknowledg[e]?ments?|致谢)$/i,
 funding:/^(funding(?: statement)?|financial support|资助(?:声明)?|经费|基金项目)$/i,
 sources:/^(references?|bibliography|literature cited|参考文献|文献)$/i
}
export const words=text=>(String(text).match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{Script=Latin}\p{N}\p{Script=Greek}]+(?:['’.\-][\p{Script=Latin}\p{N}\p{Script=Greek}]+)*/gu)||[]).length
const headingKey=v=>Object.keys(headings).find(k=>headings[k].test(v))
const norm=s=>s.replace(/^[#]{1,6}\s+|^\s*(?:[一二三四五六七八九十]|(?:\d{1,2}\.)*\d{1,2})(?:[.、．）)]|\s+)\s*/,'').replace(/\s+/g,' ').replace(/[.:：。]$/,'').trim()
const detect=(s,style)=>{
 const clean=norm(s),q=headingKey(clean)
 if(q)return {key:q,heading:true,rest:''}
 const prefix=clean.match(/^(.{1,55}?)\s*[:：]\s*(.+)$/)
 if(prefix){const k=headingKey(prefix[1]);if(k)return {key:k,heading:false,rest:prefix[2]}}
 const fig=clean.match(/^(?:fig(?:ure)?\.?|图)\s*(\d+)\b[ .:：、|—-]*(.*)$/i)
 if(fig&&/caption|图注|题注/i.test(style)||fig&&!/^(?:shows?|presents?|is |illustrates?|depicts?|summaris|展示|显示|给出|为)/i.test(fig[2]))return {key:'legend',heading:false,rest:fig[2],id:+fig[1]}
 const table=clean.match(/^(?:table|表)\s*(\d+)\b[ .:：、|—-]*(.*)$/i)
 if(table&&!/^(?:shows?|presents?|is |lists?|summaris|展示|显示|给出|为)/i.test(table[2]))return {key:'table',heading:false,rest:table[2],id:+table[1]}
 return {key:'',heading:/heading[1-3]|标题[1-3]/i.test(style)&&s.length<=110,rest:s}
}
function inspectRelations(files){
 let external=0
 for(const [file,b] of Object.entries(files)){
   valid(!/word\/(?:activeX|embeddings)\/|^_xmlsignatures\/|vbaproject|\.exe$|\.cmd$|\.js$|\.vbs$/i.test(file),'含嵌入对象、数字签名或动态组件的文件请先另存为普通 DOCX。','Save a plain DOCX without embedded programs, signatures or OLE objects.')
   if(!file.endsWith('.rels'))continue
   const xml=officeXML(b)
   for(const r of all(xml,'Relationship')){
     const dest=r.getAttribute('Target')||''
     if(r.getAttribute('TargetMode')!=='External'&&!/^[a-z]+:|^\/\//i.test(dest))continue
     valid(/\/hyperlink$/.test(r.getAttribute('Type')||'')&&/^(?:https?:\/\/|mailto:)/i.test(dest),'检测到外部模板、媒体或不支持的链接。请嵌入图片并移除外部文件引用。','Embed media and remove linked files or external templates before import.')
     external++
   }
 }
 for(const [name,b] of Object.entries(files)){
   if(!/^(?:word\/.*|\[Content_Types\])\.xml$/.test(name))continue
   const value=strFromU8(b)
   valid(!/macroEnabled|vbaProject|<\w+:altChunk\b/i.test(value),'请移除宏与动态导入内容。','Remove macros and dynamic content.')
   if(/instrText|fldSimple/.test(value)){
      const doc=officeXML(b)
      const fields=all(doc,'instrText').map(q=>q.textContent).join('')+' '+all(doc,'fldSimple').map(q=>wordAttr(q,'instr')).join(' ')
      valid(!/\b(?:DDE(?:AUTO)?|INCLUDEPICTURE|INCLUDETEXT|DATABASE|LINK|MACROBUTTON)\s/i.test(fields.replace(/\s+/g,' ')),'检测到外部动态域，请转为静态文字再导入。','Convert externally linked fields to static text before import.')
   }
 }
 return external
}
export function inspectDoc(bytes){
 const material=readWord(bytes,true),{files,body,paragraphs}=material
 valid(body.namespaceURI===wordNs,'请将严格格式的 DOCX 另存为标准 Word 文档。','Save Strict OOXML as a standard Word document.')
 valid(paragraphs.length>0,'文稿没有可读文字。','The manuscript contains no readable text.')
 const external=inspectRelations(files)
 let key='other',title='',pastAbstract=false,bodyStarted=false
 const record=[],sections={},legends=[],tables=[],inline=[],cut=paragraphs.findIndex(row=>!row.inTable&&/^(?:标题|题名|title)$/i.test(row.style))
 for(const [i,q] of paragraphs.entries()){
   const row={...q,seq:i+1,section:key,heading:false}
   if(row.inTable){row.section='tableBody';record.push(row);continue}
   let tag=detect(q.text,q.style)
   if(!title&&(i===cut||cut<0&&!tag.key)&&!bodyStarted){
     row.role='title';title=q.text.replace(/^(?:题名|标题|title)\s*[:：]\s*/i,'');row.section='title';row.rest=title;record.push(row);continue
   }
   const abstractPart=key==='abstract'&&['intro','methods','results','conclusion'].includes(tag.key)&&!tag.heading
   const nested=key==='abstract'&&tag.heading&&['intro','methods','results','conclusion'].includes(tag.key)&&/^background|^(?:methods?|results?|conclusions?)$|^(?:背景|方法|结果|结论)$/i.test(norm(q.text))&&!pastAbstract
   if(abstractPart||nested&&sections.abstract?.length>0&&((sections.abstract.length===1&&/^(?:background|背景|目的)/i.test(norm(q.text)))||sections.abstract.some(x=>/^background|^背景|^目的/i.test(x.text)))){
     tag={key:'',rest:q.text,heading:false}
     if(/^(?:conclusions?|结论)/i.test(norm(q.text)))pastAbstract=true
   }
   if(tag.key==='legend'||tag.key==='table'){
     row.section=tag.key;row.role='caption';row.rest=tag.rest
     ;(tag.key==='legend'?legends:tables).push({id:tag.id,text:q.text,seq:i+1})
   }else{
     if(tag.key){key=tag.key;bodyStarted=true;if(['keywords','intro','methods','results','discussion'].includes(key))pastAbstract=true}
     row.section=key;row.heading=tag.heading;row.rest=tag.rest
     if(tag.heading)row.role='heading'
     else if(key==='sources')row.role='reference'
     if(tag.key&&!tag.heading)inline.push(i+1)
     ;(sections[key]??=[]).push(row)
   }
   record.push(row)
 }
 const content=k=>(sections[k]||[]).map(v=>v.rest).filter(Boolean).join('\n')
 const chunks=Object.fromEntries(Object.keys(sections).map(k=>[k,content(k)]))
 const text=record.map(x=>x.text).join('\n'),footers=Object.keys(files).filter(k=>/^word\/footer[^/]*\.xml$/.test(k))
 const display=all(body,'drawing').length+all(body,'pict').length
 const nTable=all(body,'tbl').length
 const lit=all(body,'instrText').length+all(body,'fldSimple').length
 const props={external,inline,display,nTable,footers,fields:lit,revisions:['del','ins','moveTo','moveFrom'].reduce((n,k)=>n+all(body,k).length,0),notes:all(body,'commentReference').length,footnotes:all(body,'footnoteReference').length}
 return {title,record,content,chunks,sections,legends,tables,text,props,material}
}
export async function sourceFor(file){
 valid(file&&file.size<=38*1024*1024,'每篇文稿最多 38 MB。','Each manuscript is limited to 38 MB.')
 let bytes,flatten=false
 if(/\.docx$/i.test(file.name))bytes=new Uint8Array(await file.arrayBuffer())
 else{
   const doc=await manuscript(file)
   bytes=textDoc(doc.pages.join('\n\n'))
   flatten=true
 }
 return {name:file.name,bytes,flatten,info:inspectDoc(bytes),id:await sha(bytes)}
}
export async function sourceText(s,label=t('粘贴文稿','Pasted text')){
 const bytes=textDoc(s)
 return {name:label,bytes,id:await sha(bytes),info:inspectDoc(bytes),flatten:true}
}
export function demoText(){
 return t(
 '四个中心心脏病队列的年龄分布\n摘要\n背景与目的：描述四个中心的年龄分布。方法：统一数据字段后按中心汇总。结果：共 920 条公开记录，平均年龄为 53.5 岁，标准差为 9.4 岁。结论：比较不同中心时需考虑年龄结构。\n引言\n不同中心的年龄分布可能存在差别。\n方法\n从 UCI Heart Disease 数据集整理四个中心的资料，报告各中心年龄均值和标准差。\n结果\n受试者平均年龄为 53.5 岁，各中心平均值为 47.8 至 59.4 岁。\n讨论\n这些结果为描述性统计，不能据此推断中心效应。\n数据可得性\nUCI Heart Disease，DOI 10.24432/C52P4X。\n图注\n图 1. 四个中心的平均年龄。线段表示均值上下一个标准差。\n参考文献\nJanosi A, Steinbrunn W, Pfisterer M, Detrano R. Heart Disease. UCI Machine Learning Repository. doi:10.24432/C52P4X.',
 'Age distributions across four heart disease cohorts\nAbstract\nBackground and Aims: Describe age distributions at four sites. Methods: We harmonised the data fields before grouping records by centre. Results: The mean age of 920 participants was 53.5 years with an SD of 9.4 years. Conclusions: Age differences merit attention when comparing sites.\nIntroduction\nAge distributions may differ across sites.\nMethods\nWe summarised age at each of the four sites in the UCI Heart Disease dataset using means and SDs.\nResults\nMean age was 53.5 years. Site means ranged from 47.8 to 59.4 years.\nDiscussion\nThese descriptive comparisons cannot establish a site effect.\nData availability\nUCI Heart Disease, DOI 10.24432/C52P4X.\nFigure legends\nFig. 1. Mean age by site. Segments extend one SD either side of the mean.\nReferences\nJanosi A, Steinbrunn W, Pfisterer M, Detrano R. Heart Disease. UCI Machine Learning Repository. doi:10.24432/C52P4X.'
 )
}

const checkStructure=s=>[
 /(?:background(?: and aims?)?|objective[s]?|背景(?:与目的)?|目的)\s*[:：\n]/i,
 /(?:methods?|方法)\s*[:：\n]/i,/(?:results?|结果)\s*[:：\n]/i,/(?:conclusions?|结论)\s*[:：\n]/i
].map(q=>q.test(s))
export function checkManuscript(source,settings,extraFigures=0){
 const v=venues[settings.id],q=source.info,{title,props,legends,tables}=q,abstract=q.content('abstract')
 const focus=['srep','ncomms'].includes(settings.id)?['intro','results','discussion','conclusion']:['intro','methods','results','discussion','conclusion']
 const total=focus.reduce((n,k)=>n+words(q.content(k)),0)
 const values={titleChars:Array.from(title).length,titleWords:words(title),abstract:words(abstract),body:total,legend:Math.max(0,...legends.map(a=>words(a.text))),display:Math.max(props.display,extraFigures,new Set(legends.map(a=>a.id)).size)+Math.max(props.nTable,new Set(tables.map(a=>a.id)).size)}
 const counts=Object.entries(v.limits).map(([k,max])=>({key:k,name:names()[k],n:values[k],max,advice:v.soft.includes(k),found:!!values[k]||k==='display',over:values[k]>max}))
 const notes=[]
 const add=(cn,en)=>notes.push(t(cn,en))
 const missing=[...v.order,'abstract'].filter(k=>!q.content(k))
 if(!title)add('未识别题名。','No title detected.')
 if(missing.length)notes.push(t('缺少独立段落或标题未识别','Missing content or unrecognised heading')+' · '+missing.map(k=>loc(sectionNames[k])).join(' / '))
 if(/[\u3400-\u9fff]/u.test(q.text))add('含中文，每个汉字暂计为一个单位。英文稿请重新检查词数。','This count treats each Han character as one unit. Recheck the final English manuscript.')
 if(abstract){
   const structured=checkStructure(abstract)
   if(['ehj','ije'].includes(settings.id)){
      if(!structured.every(Boolean))add('摘要未识别到完整的背景、方法、结果和结论四部分。','Review missing headings in the four-part abstract.')
      if(settings.id==='ehj'&&!/(?:background and aims|背景与目的)\s*[:：\n]/i.test(abstract))add('核对摘要首段标题 Background and Aims。','Check the required Background and Aims heading.')
   }else if(structured.filter(Boolean).length>1)add('摘要包含分段标签，请确认目标期刊是否要求单段。','Check whether to remove structured subheadings for a single-paragraph abstract.')
   if(/\[\d+|\b(?:doi|PMID)\b|\bet al\.|[（(]\d{4}[)）]/i.test(abstract))add('摘要中疑有文献引用，请复核。','Check suspected citations in the abstract.')
 }
 if(settings.id==='plos'&&props.display)add('主文含嵌入图，已原样保留。请按期刊要求将图片分开提交。','Embedded images are preserved. Submit separate figure files as required.')
 if(settings.id==='ije'&&!q.content('key'))add('未找到独立的 Key Messages。','Key messages not found.')
 if(!q.content('data'))add('未识别独立的数据可得性声明。','No separate data availability statement detected.')
 if(!q.content('competing'))add('未识别利益冲突声明，请向所有作者核实。','Confirm competing interests with all authors.')
 if(props.notes||props.revisions)add('原稿含批注或修订，导出副本保留这些内容。投稿前请清理审稿人不应看到的信息。','Comments or tracked changes are preserved. Remove confidential material before submission.')
 if(props.external||props.fields)add('保留原稿的超链接及域代码，请用文献管理工具复核引文和书目。','Hyperlinks and fields are preserved. Check citations with your reference manager.')
 if(props.footnotes)add('文稿包含脚注。请核对期刊是否接收。','Check whether footnotes are accepted.')
 const stats=[...q.text.matchAll(/\b(?:P|p)\s*(?:=|<|≤|>|≥)\s*(?:\d*\.\d+|\d+)(?:[eE][−+-]?\d+)?/g)].map(a=>a[0])
 for(const z of stats.filter(q=>/=\s*0(?:\.0+)?$/.test(q)||+(q.split(/[=<>≤≥]/).at(-1))>1).slice(0,3))notes.push(t('请核实 P 值及报告精度','Verify the P value and reporting precision')+' · '+z)
 const figures=legends.map(o=>o.id)
 if(figures.some((v,i)=>i+1!==v))add('图号不是按 1 起始的连续顺序，请核实补充图或遗漏项。','Check for gaps, repeats and supplementary figure labels.')
 const referenceLines=q.sections.sources?.filter(a=>!a.heading).length||0
 const refs=new Set([...q.text.matchAll(/\[(\d+)(?:[,–— -]+\d+)*\]/g)].map(a=>+a[1]))
 if(Math.max(...refs,0)>referenceLines)add('方括号引文序号可能超过已识别的文献段落数。','A bracketed reference number exceeds the detected reference paragraphs.')
 const mismatches=[]
 if(v.doc.line!==settings.doc.line)mismatches.push(t('行号','line numbers'))
 if(v.doc.spacing!==settings.doc.spacing)mismatches.push(t('行距','line spacing'))
 if(settings.doc.pages!==v.doc.pages)mismatches.push(t('页码','page numbering'))
 if(settings.doc.margin!==v.doc.margin)mismatches.push(t('页边距','margins'))
 if(!settings.doc.single)mismatches.push(t('分栏','columns'))
 if(mismatches.length)notes.push(t('有自定义设置，请核对','Check custom choices')+' · '+mismatches.join(', '))
 return {counts,notes,values,referenceLines,title,body:total,abstract,scope:focus.map(k=>loc(sectionNames[k])).join(' / ')}
}
const children={
 sectPr:'headerReference footerReference footnotePr endnotePr type pgSz pgMar paperSrc pgBorders lnNumType pgNumType cols formProt vAlign noEndnote titlePg textDirection bidi rtlGutter docGrid printerSettings sectPrChange',
 rPr:'rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid vanish webHidden color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign rtl cs em lang eastAsianLayout specVanish oMath rPrChange',
 pPr:'pStyle keepNext keepLines pageBreakBefore framePr widowControl numPr suppressLineNumbers pBdr shd tabs suppressAutoHyphens kinsoku wordWrap overflowPunct topLinePunct autoSpaceDE autoSpaceDN bidi adjustRightInd snapToGrid spacing ind contextualSpacing mirrorIndents suppressOverlap jc textDirection textAlignment textboxTightWrap outlineLvl divId cnfStyle rPr sectPr pPrChange'
}
const fit=(z,s,n)=>{valid(Number.isFinite(z)&&z>=s&&z<=n,'排版参数超出允许范围。','Formatting option outside its permitted range.');return z}
const child=(parent,key,attr={},first=false)=>{
   let q=element(parent,key)
   if(!q){
     q=parent.ownerDocument.createElementNS(parent.namespaceURI,'w:'+key)
     const list=children[parent.localName]?.split(' ')||[]
     const after=list.indexOf(key)
     const before=first?parent.firstChild:after<0?null:Array.from(parent.children).find(a=>list.indexOf(a.localName)>after)
     parent.insertBefore(q,before||null)
   }
   for(const [k,v] of Object.entries(attr)){
     if(v===null)q.removeAttributeNS(parent.namespaceURI,k)
     else q.setAttributeNS(parent.namespaceURI,'w:'+k,String(v))
   }
   return q
}
const xmlDoc=doc=>xmlHeader+new XMLSerializer().serializeToString(doc.documentElement)
function addPageNumbers(data,sectors){
 const {files,body}=data
 if(sectors.some(s=>element(s,'footerReference')))return false
 let f=1
 while(files['word/footer'+f+'.xml'])f++
 const target='footer'+f+'.xml'
 const key='word/_rels/document.xml.rels'
 const links=officeXML(files[key]||('<Relationships xmlns="'+relNS+'"/>'))
 const ids=all(links,'Relationship').map(n=>n.getAttribute('Id'))
 let index=1
 while(ids.includes('rIdRLab'+index))index++
 const id='rIdRLab'+index
 const rel=links.createElementNS(relNS,'Relationship')
 rel.setAttribute('Id',id);rel.setAttribute('Type',ns+'/footer');rel.setAttribute('Target',target)
 links.documentElement.appendChild(rel)
 files[key]=utf8(xmlDoc(links))
 const types=officeXML(files['[Content_Types].xml'])
 const add=types.createElementNS(types.documentElement.namespaceURI,'Override')
 add.setAttribute('PartName','/word/'+target)
 add.setAttribute('ContentType','application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml')
 types.documentElement.appendChild(add)
 files['[Content_Types].xml']=utf8(xmlDoc(types))
 files['word/'+target]=utf8(xmlHeader+`<w:ftr xmlns:w="${body.namespaceURI}"><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:fldSimple w:instr=" PAGE "><w:r><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>`)
 const even=files['word/settings.xml']&&/evenAndOddHeaders/.test(strFromU8(files['word/settings.xml']))
 for(const s of sectors){
   for(const type of ['default',...(even?['even']:[]),...(element(s,'titlePg')?['first']:[])]){
     const q=s.ownerDocument.createElementNS(s.namespaceURI,'w:footerReference')
     q.setAttributeNS(s.namespaceURI,'w:type',type);q.setAttributeNS(ns,'r:id',id)
     s.insertBefore(q,Array.from(s.children).find(a=>!['headerReference','footerReference'].includes(a.localName))||null)
   }
 }
 return true
}
export async function restyleWord(source,settings){
 const opt=settings.doc
 valid(['Arial','Times New Roman','Calibri','Cambria'].includes(opt.font)&&['continuous','newPage','off'].includes(opt.line),'请核对字体和行号设置。','Check font and line numbering.')
 const {material,record,text}=inspectDoc(source.bytes),{files,body,doc}=material
 const trace=[],before=await sha(text)
 const section=all(body,'sectPr').filter(v=>['body','pPr'].includes(v.parentElement?.localName)&&!v.closest?.('sectPrChange'))
 if(!section.some(q=>q.parentNode===body))section.push(child(body,'sectPr'))
 const margin=Math.round(fit(+opt.margin,10,45)*1440/25.4),line=Math.round(fit(+opt.spacing,1,3)*240),pt=fit(+opt.size,8,16)
 for(const block of section){
    const z=child(block,'pgMar',{left:margin,right:margin,top:margin,bottom:margin})
    for(const [key,val] of Object.entries({gutter:0,header:567,footer:567}))if(!wordAttr(z,key))child(block,'pgMar',{[key]:val})
    if(opt.line==='off')element(block,'lnNumType')?.remove()
    else child(block,'lnNumType',{countBy:1,start:0,restart:opt.line})
    if(opt.pages){
       const nums=element(block,'pgNumType')
       if(nums)nums.removeAttributeNS(block.namespaceURI,'start')
    }
    if(opt.single){
       const cols=child(block,'cols',{num:1,equalWidth:1})
       for(const old of Array.from(cols.children))if(old.localName==='col')old.remove()
    }
 }
 const footer=opt.pages&&addPageNumbers(material,section)
 if(opt.pages&&!footer)trace.push(t('原稿已有页脚。保留原页脚，请在 Word 核实所有节的页码。','Original footers retained. Check numbering in all sections in Word.'))
 let processed=0,runs=0
 for(const row of record){
   if(row.inTable)continue
   const p=row.node,style=child(p,'pPr',{},true),head=row.heading&&opt.heading,isTitle=row.role==='title'&&opt.heading
   const fontSize=(isTitle?pt+3:head?pt+1:pt)*2
   child(style,'spacing',{line,lineRule:'auto',before:head?160:0,after:isTitle?150:0,beforeAutospacing:0,afterAutospacing:0,beforeLines:null,afterLines:null})
   child(style,'snapToGrid',{val:0})
   if(opt.line!=='off')child(style,'suppressLineNumbers',{val:0})
   if(head||isTitle)child(style,'keepNext',{val:1})
   if(!element(style,'numPr')&&!element(style,'bidi'))child(style,'jc',{val:'left'})
   for(const r of all(p,'r')){
      if(r.namespaceURI!==wordNs||!element(r,'t'))continue
      let a=r.parentElement
      for(;a&&a!==p&&!['del','moveFrom','drawing','p','txbxContent'].includes(a.localName);a=a.parentElement){}
      if(a!==p)continue
      const pr=child(r,'rPr',{},true)
      if(element(pr,'vertAlign')||/Symbol|Wingdings|Cambria Math|Webdings/i.test(wordAttr(element(pr,'rFonts'),'ascii')))continue
      child(pr,'rFonts',{ascii:opt.font,hAnsi:opt.font,asciiTheme:null,hAnsiTheme:null,eastAsiaTheme:null,eastAsia:opt.font==='Arial'||opt.font==='Calibri'?'Microsoft YaHei':'SimSun'})
      child(pr,'sz',{val:Math.round(fontSize)});child(pr,'szCs',{val:Math.round(fontSize)})
      if(head||isTitle)child(pr,'b',{val:1})
      runs++
   }
   processed++
 }
 files['word/document.xml']=utf8(xmlDoc(doc))
 const bytes=zip(files)
 const after=await sha(readWord(bytes).paragraphs.map(v=>v.text).join('\n'))
 valid(after===before,'正文一致性核对失败，已阻止导出。','Body text verification failed. Export stopped.')
 return {bytes,before,after,hash:await sha(bytes),processed,runs,sections:section.length,footer,trace}
}
