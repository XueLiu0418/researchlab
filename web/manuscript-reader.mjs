import {t,sha} from './labkit.mjs?v=75c45309f7193f'
import {readPDF} from './study-agent.mjs?v=75c45309f7193f'
const rules=[
 ['abstract',/^(?:abstract|summary|摘\s*要|概述)$/i],
 ['question',/^(?:background(?: and (?:aims?|purpose|objectives?))?|objectives?|purpose|aims?|motivation|introduction|context|背景(?:及目的|与目的)?|研究背景|研究问题|研究目的|目的|前言|引言)$/i],
 ['methods',/^(?:methods?(?: and materials)?|methodology|materials (?:and|&) methods|design(?:, setting, and participants)?|study design|patients and methods|data and methods|methods? and analysis|方法|对象(?:与|和)方法|资料(?:与|和)方法|材料(?:与|和)方法|研究方法|实验方法|研究设计|统计学方法)$/i],
 ['results',/^(?:results?|findings|main results|key (?:findings|results)|outcomes?|结果|研究结果|主要结果|主要发现|研究发现)$/i],
 ['conclusion',/^(?:conclusions?(?: and relevance)?|concluding remarks|interpretation|implications|结论|研究结论|意义|解释|结论与意义)$/i],
 ['limits',/^(?:limitations?|strengths and limitations|局限性?|研究局限性?|不足与展望)$/i],
 ['discussion',/^(?:discussion|讨论)$/i],
 ['sources',/^(?:references|bibliography|参考文献|acknowledg[e]?ments?|致谢)$/i]
]
function clean(v){return String(v||'').replace(/[\u0000\u00ad]/g,'').replace(/[\t ]+/g,' ').trim()}
const inline=/(?:^|\s|[。！？])((?:abstract|background|objectives?|purpose|aims?|methods?|design|results?|findings|conclusions?(?: and relevance)?|interpretation|limitations?|摘要|背景|研究问题|研究目的|目的|研究设计|研究方法|方法|主要结果|结果|研究结论|结论|局限性))[：:]\s*/gui
const tag=s=>rules.find(([,pattern])=>pattern.test(s))?.[0]
export const doiOf=txt=>(String(txt).match(/\b10\.\d{4,9}\/[A-Za-z0-9._;()/:+-]{3,}/i)?.[0]||'').replace(/[.;,:]+$/,'').replace(/\)+$/,x=>x)
export async function manuscript(file){
 if(!file||file.size>38*1024*1024||file.size<8)throw Error(t('请导入小于 38 MB 的论文。','Choose a paper below 38 MB.'))
 const bytes=new Uint8Array(await file.arrayBuffer())
 let pages
 if(/\.pdf$/i.test(file.name))pages=await readPDF(bytes)
 else if(/\.(docx|pptx)$/i.test(file.name))pages=(await import('./office-source.mjs?v=75c45309f7193f')).officeText(bytes,file.name)
 else if(/\.(md|txt|markdown)$/i.test(file.name))pages=new TextDecoder().decode(bytes).split('\f')
 else throw Error(t('支持 DOCX、PPTX、带文字的 PDF、TXT 和 Markdown。','Use DOCX, PPTX, a text PDF, TXT or Markdown.'))
 if(pages.join('').length>3000000)throw Error(t('文稿过长，请只导入正文及所需附录。','Import only the main text and relevant appendices.'))
 return {pages,source:file.name,hash:await sha(bytes),isPDF:/\.pdf$/i.test(file.name),bytes}
}
export function structuredExcerpt(pages){
 const all=[],parts=[],items={},fields={},notes=[],sources={}
 let section='heading',done=false
 pages.forEach((page,i)=>{
   if(done)return
   page.split(/\r?\n/).forEach((raw,j)=>{
     if(done)return
     const s=clean(raw.replace(/^#+\s*/,'').replace(/\*\*/g,''))
     if(!s)return
     const matches=Array.from(s.matchAll(inline))
     const head=s.replace(/^\d+(?:\.\d+)*[.)、\s]+\s*/,'').replace(/[:：.]$/,'').trim()
     const kind=tag(head)
     if(kind){section=kind;if(kind==='sources')done=true;return}
     function add(v){
       if(!v||v.length<2)return
       const o={text:v,page:i+1,line:j+1,section}
       if(!items[section])items[section]=[]
       items[section].push(o);parts.push(o)
     }
     const head1=matches.length?matches[0].index:s.length
     add(s.slice(0,head1).trim())
     matches.forEach((m,k)=>{
       section=tag(m[1])||section
       add(s.slice(m.index+m[0].length,matches[k+1]?.index??s.length).trim())
     })
   })
 })
 const put=(key,group,limit)=>{
    if(!group?.length)return
    let text=clean(group.map(r=>r.text).join(' ').replace(/([a-z])-\s+([a-z])/g,'$1$2').replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/gu,'$1'))
    if(!text)return
    if(text.length>limit){
      const fragment=text.slice(0,limit)
      const boundary=Math.max(fragment.lastIndexOf('. ')+1,fragment.lastIndexOf('。')+1,fragment.lastIndexOf('！')+1,fragment.lastIndexOf('? ')+1)
      text=fragment.slice(0,boundary>Math.floor(limit*.32)?boundary:limit).trim()+'…'
    }
    const item=group[0],source='p. '+item.page+' L'+item.line
    sources[key]=source
    fields[key]=text
    notes.push(key+'  ·  '+source+'  ·  '+item.section)
 }
 const title=items.heading?.find(a=>a.text.length>=9&&!/^(?:www|https?|doi\b|10\.|original (article|research)|open access|research article|article\s+type|review article)/i.test(a.text))
 if(title)put('title',[title],196)
 for(const [k,n] of [['question',250],['methods',355],['results',350],['conclusion',200],['limits',200]])put(k,items[k],n)
 if(!fields.question&&items.abstract)put('question',items.abstract,210)
 const lead=items.conclusion?.[0]||items.results?.[0]
 if(lead)put('takeaway',[lead],133)
 const doi=doiOf(pages.slice(0,2).join(' '))
 if(doi){fields.sources='DOI '+doi;fields.link='https://doi.org/'+doi}
 return {fields,parts,notes,sources,doi}
}
export async function pageCanvas(bytes,pageNum=1,scale=1.7){
 const pdfjs=await import('./vendor/pdf.min.mjs')
 pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href
 const doc=await pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false,useWorkerFetch:false,disableFontFace:true,useWasm:false,disableAutoFetch:true}).promise
 try{
   const page=await doc.getPage(pageNum)
   const viewport=page.getViewport({scale:1}),factor=Math.min(scale,Math.sqrt(13500000/viewport.width/viewport.height))
   const view=page.getViewport({scale:factor})
   const canvas=document.createElement('canvas')
   canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height)
   await page.render({canvasContext:canvas.getContext('2d'),viewport:view}).promise
   return canvas
 }finally{await doc.destroy()}
}
