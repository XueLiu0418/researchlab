// Restricted renderer for the application's own journal plates. No imported SVG is interpreted.
import {t} from './labkit.mjs?v=70f782790b3a66'
import {PDFDocument,StandardFonts,rgb,degrees} from './vendor/papers.mjs'
const pt=72/25.4
const unsupported=()=>{throw Error(t('该图含当前 PDF 不支持的对象。请导出可编辑 SVG。','This drawing uses an unsupported PDF object. Export editable SVG instead.'))}
let cachedSC,extra
export async function platePDF(f){
 if(f.style!=='journal')unsupported()
 const root=new DOMParser().parseFromString(f.svg,'image/svg+xml').documentElement
 if(root.localName!=='svg'||root.querySelector('parsererror'))unsupported()
 const doc=await PDFDocument.create(),W=f.mm*pt,H=f.height*pt,S=W/+root.getAttribute('viewBox').split(/\s+/)[2],page=doc.addPage([W,H])
 doc.setTitle(f.title);doc.setCreator('ResearchLab');doc.setSubject(f.caption)
 const all=[...root.querySelectorAll('text')].map(q=>q.textContent).join('')
 const font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold),base=new Set(font.getCharacterSet())
 let sc,scSet,sym,symSet
 if([...all].some(c=>!base.has(c.codePointAt(0)))){
    const {default:fontkit}=await import('./vendor/paperfont.mjs')
    doc.registerFontkit(fontkit)
    const load=async name=>{
       const res=await fetch(new URL(name,import.meta.url))
       if(!res.ok)throw Error(t('无法载入内嵌字体。','Cannot load embedded font.'))
       return new Uint8Array(await res.arrayBuffer())
    }
    let need=[...all].filter(c=>!base.has(c.codePointAt(0)))
    if(need.some(c=>c.codePointAt(0)>11903)){
       cachedSC??=await load(globalThis.FullResearch?'../runtime/NotoSC.ttf':'./vendor/NotoSC.ttf')
       sc=await doc.embedFont(cachedSC,{subset:false,customName:'ResearchLabSC'})
       scSet=new Set(sc.getCharacterSet())
       need=need.filter(c=>!scSet.has(c.codePointAt(0)))
    }
    if(need.length){
       extra??=await load('./vendor/DejaVuSans.ttf')
       sym=await doc.embedFont(extra,{subset:true,customName:'ResearchLabSymbols'})
       symSet=new Set(sym.getCharacterSet())
       if(need.some(c=>!symSet.has(c.codePointAt(0))))throw Error(t('标签含无法嵌入的字符。请改用 SVG 导出或调整字段标签。','Unsupported character in a label. Use SVG or revise the label.'))
    }
 }
 const raster=new Map()
 let volume=0
 for(const img of root.querySelectorAll('image')){
    const raw=img.getAttribute('href')||img.getAttribute('xlink:href')||''
    if(raster.has(raw))continue
    if(!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(raw)||(volume+=raw.length)>52000000)unsupported()
    const stamp=raw.startsWith('data:image/png;')?await doc.embedPng(raw):await doc.embedJpg(raw)
    raster.set(raw,stamp)
 }
 const col=k=>{if(!k||k==='none')return undefined;if(!/^#[0-9a-f]{6}$/i.test(k))unsupported();return rgb(...[1,3,5].map(i=>parseInt(k.slice(i,i+2),16)/255))}
 const xy=k=>String(k).split(/[, ]+/).map(Number)
 const draw=(node,ox=0,oy=0)=>{
    const a=name=>node.getAttribute(name),num=(name,d=0)=>a(name)==null?d:+a(name)
    const tag=node.localName
    if(tag==='desc'||tag==='title')return
    const tf=a('transform')||'',attr=(name)=>{const m=tf.match(new RegExp('^'+name+'\\(([-0-9., ]+)\\)$'));return m?xy(m[1]):null}
    if(tag==='g'){
       const [x,y]=attr('translate')||[0,0]
       if(tf&&!attr('translate'))unsupported()
       for(const child of node.children)draw(child,ox+x,oy+y)
       return
    }
    const X=u=>(u+ox)*S,Y=v=>H-(v+oy)*S
    const x=X(num('x')),y=Y(num('y')),color=col(a('fill')),stroke=col(a('stroke')),lw=num('stroke-width',1)*S
    const dash=a('stroke-dasharray')?xy(a('stroke-dasharray')).map(z=>z*S):undefined
    const opacity=num('opacity',1)
    const opts={color,borderColor:stroke,borderWidth:stroke?lw:0,opacity:opacity*num('fill-opacity',1),borderOpacity:opacity,borderDashArray:dash}
    if(tag==='image'){
       const obj=raster.get(a('href')||a('xlink:href')),height=num('height')*S,width=num('width')*S
       if(!obj||!(height>0&&width>0))unsupported()
       page.drawImage(obj,{x,y:y-height,width,height,opacity})
    }else if(tag==='rect'){
       page.drawRectangle({x,y:y-num('height')*S,width:num('width')*S,height:num('height')*S,...opts})
    }else if(tag==='circle'||tag==='ellipse'){
       page.drawEllipse({x:X(num('cx')),y:Y(num('cy')),xScale:num('rx',num('r'))*S,yScale:num('ry',num('r'))*S,...opts})
    }else if(tag==='line'){
       page.drawLine({start:{x:X(num('x1')),y:Y(num('y1'))},end:{x:X(num('x2')),y:Y(num('y2'))},color:stroke,thickness:lw,dashArray:dash,opacity})
    }else if(tag==='path'){
       if(!/^[MLZ 0-9.,-]+$/.test(a('d')))unsupported()
       page.drawSvgPath(a('d'),{x:X(0),y:Y(0),scale:S,...opts,borderWidth:stroke?lw/S:0,borderDashArray:dash?.map(u=>u/S)})
    }else if(tag==='text'){
       const size=num('font-size',14)*S,heavy=num('font-weight',400)>=600
       const fragments=[]
       for(const c of node.textContent){
          const cp=c.codePointAt(0),fnt=base.has(cp)?heavy?bold:font:scSet?.has(cp)?sc:sym
          if(fragments.at(-1)?.font===fnt)fragments.at(-1).text+=c
          else fragments.push({font:fnt,text:c})
       }
       const angle=-(attr('rotate')?.[0]||0),rad=angle*Math.PI/180
       const len=fragments.map(q=>q.font.widthOfTextAtSize(q.text,size))
       let pos=-len.reduce((a,b)=>a+b,0)*(a('text-anchor')==='end'?1:a('text-anchor')==='middle'?.5:0)
       fragments.forEach((q,i)=>{
          page.drawText(q.text,{x:x+pos*Math.cos(rad),y:y+pos*Math.sin(rad),rotate:degrees(angle),size,font:q.font,color:color||rgb(.1,.15,.2),opacity})
          pos+=len[i]
       })
    }else unsupported()
 }
 for(const obj of root.children)draw(obj)
 return new Blob([await doc.save()],{type:'application/pdf'})
}
