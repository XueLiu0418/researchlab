import {t} from './labkit.mjs?v=e268544052fa96'
const invalid=(cn,en)=>{throw Error(t(cn,en))}
const rgbArray=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16))
let noto,fallback
const sourceFont=async()=>{
 const res=await fetch(new URL(globalThis.FullResearch?'../runtime/NotoSC.ttf':'./vendor/NotoSC.ttf',import.meta.url))
 if(!res.ok)invalid('请重试获取中文字体。','Retry downloading the Chinese typeface.')
 return new Uint8Array(await res.arrayBuffer())
}
export async function pdfSurface(m,fontBytes,symbolBytes){
 const [{PDFDocument,rgb,StandardFonts,degrees},kit]=await Promise.all([import('./vendor/papers.mjs'),import('./vendor/paperfont.mjs')])
 const doc=await PDFDocument.create()
 doc.registerFontkit(kit.default)
 doc.setTitle(m.title);doc.setCreator('ResearchLab');doc.setAuthor(m.authors||'')
 const width=m.W*m.pt,height=m.H*m.pt,s=m.pt,page=doc.addPage([width,height])
 const fontMap=new Map()
 const color=hex=>rgb(...rgbArray(hex).map(x=>x/255))
 const getFont=async(it,line)=>{
   const id=/[^\x20-\x7e\u00a0-\u00ff]/.test(line)?'Noto':(it.serif?'TimesRoman':'Helvetica')+(it.bold?'Bold':'')
   if(!fontMap.has(id)){
     if(id==='Noto'){
        if(!fontBytes&&!noto)noto=await sourceFont()
        fontMap.set(id,await doc.embedFont(fontBytes||noto,{subset:false,customName:'ResearchLabSC'}))
     }else fontMap.set(id,await doc.embedFont(StandardFonts[id]))
   }
   return [fontMap.get(id),id]
 }
 const missing=new Set()
 let supported,otherSet,otherFont
 const runs=async(font,id,line,base)=>{
    if(id!=='Noto')return [{font,str:line,advance:font.widthOfTextAtSize(line,base)}]
    if(!supported)supported=new Set(font.getCharacterSet())
    const groups=[]
    for(const c of line){
       let use=font
       if(!supported.has(c.codePointAt(0))){
          if(!otherFont){
            if(!symbolBytes&&!fallback){
               const r=await fetch(new URL('./vendor/DejaVuSans.ttf',import.meta.url))
               if(!r.ok)invalid('补充字体加载失败。','The fallback font is unavailable.')
               fallback=new Uint8Array(await r.arrayBuffer())
            }
            otherFont=await doc.embedFont(symbolBytes||fallback,{subset:true,customName:'ResearchLabSymbols'})
            otherSet=new Set(otherFont.getCharacterSet())
          }
          use=otherFont
          if(!otherSet.has(c.codePointAt(0)))missing.add(c)
       }
       if(groups.at(-1)?.font===use)groups.at(-1).str+=c
       else groups.push({font:use,str:c})
    }
    return groups.map(q=>({...q,advance:q.font.widthOfTextAtSize(q.str,base)}))
 }

 const drawText=async(it)=>{
   const base=it.pt*s,box=(it.w-2*it.pad)*s
   const y0=height-(it.y+(it.vertical==='top'?0:(it.h-it.lines.length*it.lh)/2)+it.lh*.5+it.pt*.346)*s
   for(const [j,z] of it.lines.entries()){
      const line=z.replace(/\t/g,' ')
      if(!line)continue
      const [font,id]=await getFont(it,line)
      const segments=await runs(font,id,line,base),advance=segments.reduce((n,v)=>n+v.advance,0)
      const size=Math.min(base,base*box/Math.max(.1,advance))
      const spare=box-advance*size/base
      let dx=(it.x+it.pad)*s+spare*(it.align==='center'?.5:it.align==='right'?1:0)
      for(const seg of segments){
         const params={x:dx,y:y0-it.lh*j*s,font:seg.font,size,color:color(it.color)}
         if(it.rotate===-90){
            const cx=(it.x+it.w/2)*s,cy=height-(it.y+it.h/2)*s
            Object.assign(params,{x:cx-(params.y-cy),y:cy+(dx-cx),rotate:degrees(90)})
         }
         page.drawText(seg.str,params)
         if(id==='Noto'&&it.bold)page.drawText(seg.str,{...params,x:params.x+.019*size})
         dx+=seg.advance*size/base
      }
   }
 }
 const finish=async()=>{
 if(missing.size)invalid('印刷字体未收录这些字符，请替换后重试 '+[...missing].slice(0,14).join(' '),'Missing font glyphs. Replace these characters and retry '+[...missing].slice(0,14).join(' '))
 return doc.save()
 }
 return {doc,page,drawText,finish,color,width,height,s}
}
