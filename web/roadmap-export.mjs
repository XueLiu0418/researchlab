import {h,t,asPNG,zip,utf8,sha} from './labkit.mjs?v=e0e05098b7eaa4'
import {pptxgen} from './vendor/publisher.mjs'
import {strFromU8,unzipSync} from './vendor/research.mjs'
import {routeScene,drawScene,tipPoints} from './roadmap-art.mjs?v=e0e05098b7eaa4'
import {reviewStudy,validateStudy,abstractLayouts,formats} from './roadmap-plan.mjs?v=e0e05098b7eaa4'
import {loadPanel} from './figure-files.mjs?v=e0e05098b7eaa4'
import {readZip} from './poster-export.mjs?v=e0e05098b7eaa4'
import {pdfSurface} from './pdf-press.mjs?v=e0e05098b7eaa4'

const round=x=>Math.round(x*1000)/1000
const hex=q=>q.replace('#','').toUpperCase()
const hidden={type:'none',transparency:100}
const pathName=(item,i)=>'RL-'+(i+1)+'-'+(item.id||item.type)
const dataUri=(ext,bytes)=>{
 let data=''
 for(let i=0;i<bytes.length;i+=18000)data+=btoa(String.fromCharCode(...bytes.subarray(i,i+18000)))
 return 'data:image/'+ext+';base64,'+data
}
const imageBytes=async(it,rasterize=asPNG)=>{
 const a=it.asset
 if(a.ext!=='svg')return {ext:a.ext,bytes:a.bytes}
 const count=Math.max(24,Math.min(3500,Math.floor(Math.sqrt(11000000*it.w/it.h)),Math.round(it.w*2.7)))
 const svg=a.svg.replace(/^<svg\b([^>]*)>/,(_,z)=>'<svg'+z.replace(/\s(?:width|height)="[^"]*"/g,'')+' width="'+count+'" height="'+Math.round(count*it.h/it.w)+'">')
 const b=await rasterize(svg,count)
 return {bytes:b instanceof Blob?new Uint8Array(await b.arrayBuffer()):b,ext:'png'}
}
const labelFor=(p,id)=>p.lang==='zh'?id[0]:id[1]
export function checkDrawing(p,sc){
 const flags=reviewStudy(p).concat(sc.alerts.map(a=>({...a,flag:a.code==='overflow'?'error':'review',where:a.id})))
 const error=flags.find(a=>a.flag==='error')
 if(error)throw Error(error.text)
 return flags
}
// Only snap an endpoint when the supplied node ID and the geometric port agree.
function anchors(sc){
 const ports=new Map()
 sc.items.forEach((it,i)=>{
   if(it.type!=='text'||!it.id)return
   const {x,y,w,h}=it
   ports.set(it.id,{i,points:[[x+w/2,y,.5,0],[x,y+h/2,0,.5],[x+w/2,y+h,.5,1],[x+w,y+h/2,1,.5]]})
 })
 return (id,q)=>{
    const port=ports.get(id)
    if(!port)return null
    const idx=port.points.findIndex(a=>Math.hypot(a[0]-q[0],a[1]-q[1])<.5)
    if(idx<0)return null
    return {i:port.i,idx,x:port.points[idx][2],y:port.points[idx][3]}
 }
}
// PowerPoint uses p:cxnSp for connectors. The library emits generic line shapes.
// Restrict conversion to the uniquely named and self-generated connector objects.
export function linkConnectors(bytes,links){
 const files=unzipSync(bytes),key='ppt/slides/slide1.xml'
 let q=strFromU8(files[key]),seen=new Map()
 const shape=/<p:sp(?:\s[^>]*)?>[\s\S]*?<\/p:sp>/g
 for(const [s] of q.matchAll(shape)){
    const a=s.match(/<p:cNvPr\b[^>]*>/)?.[0]
    if(a)seen.set(a.match(/\bname="([^"]+)"/)?.[1],a.match(/\bid="(\d+)"/)?.[1])
 }
 q=q.replace(shape,s=>{
    const name=s.match(/<p:cNvPr\b[^>]*\bname="([^"]+)"/)?.[1]
    if(!links.has(name))return s
    const [start,end]=links.get(name)
    const cx=(a,item)=>item&&seen.get(item.name)?'<a:'+a+'Cxn id="'+seen.get(item.name)+'" idx="'+item.idx+'"/>':''
    const a=cx('st',start)+cx('end',end)
    return s.replace(/<(\/?)p:sp(?=[\s>])/g,'<$1p:cxnSp').replaceAll('p:nvSpPr','p:nvCxnSpPr').replace(/<p:cNvSpPr\b[^>]*?\/>|<p:cNvSpPr\b[^>]*>[\s\S]*?<\/p:cNvSpPr>/,'<p:cNvCxnSpPr>'+a+'</p:cNvCxnSpPr>').replace(/<p:txBody\b[\s\S]*?<\/p:txBody>/g,'')
 })
 files[key]=utf8(q)
 return zip(files)
}
export async function drawingPptx(p,sc=routeScene(p),rasterize){
 const reviews=checkDrawing(p,sc),ppt=new pptxgen(),en=p.lang==='en',links=new Map(),port=anchors(sc)
 const s=Math.min(13.333333/sc.W,53/sc.H),unit=s*72
 ppt.defineLayout({name:'STUDY',width:sc.W*s,height:sc.H*s})
 ppt.layout='STUDY'
 ppt.author='ResearchLab';ppt.title=p.title;ppt.subject=labelFor(p,formats[p.layout]);ppt.company='ResearchLab'
 ppt.theme={headFontFace:'Arial',bodyFontFace:'Arial',lang:en?'en-US':'zh-CN'}
 const slide=ppt.addSlide()
 slide.background={color:'FFFFFF'}
 const attach=(id,q)=>{
    const result=port(id,q)
    return result?{...result,name:pathName(sc.items[result.i],result.i)}:null
 }
 for(const [i,it] of sc.items.entries()){
   const objectName=pathName(it,i)
   if(it.type==='line'){
     const pts=it.points
     for(let k=1;k<pts.length;k++){
        const a=pts[k-1],b=pts[k],last=k===pts.length-1,name=objectName+'-'+k
        const line={color:hex(it.color),width:it.sw*unit,...(it.dash?{dashType:'dash'}:{}),...(last&&it.arrow?{endArrowType:'triangle'}:{})}
        slide.addShape('line',{x:Math.min(a[0],b[0])*s,y:Math.min(a[1],b[1])*s,w:Math.abs(b[0]-a[0])*s,h:Math.abs(b[1]-a[1])*s,flipH:a[0]>b[0],flipV:a[1]>b[1],line,objectName:name})
        links.set(name,[k===1?attach(it.from,a):null,last?attach(it.to,b):null])
     }
     continue
   }
   const rect={x:it.x*s,y:it.y*s,w:it.w*s,h:it.h*s,objectName}
   if(it.type==='image'){
      const {ext,bytes}=await imageBytes(it,rasterize)
      slide.addImage({...rect,data:dataUri(ext,bytes),altText:it.asset.label||p.title})
      continue
   }
   const fill=it.fill?{color:hex(it.fill)}:{color:'FFFFFF',transparency:100},line=it.border?{color:hex(it.border),width:it.sw*unit}:hidden
   if(it.type==='text'){
      const chinese=/[\u3000-\u9fff]/u.test(it.value)
      slide.addText(it.lines.join('\n'),{...rect,fill,line,shape:'rect',align:it.align,valign:it.vertical,margin:[0,it.pad*unit,0,it.pad*unit],fontFace:chinese?'Microsoft YaHei':'Arial',fontSize:round(unit*it.pt*.965),lang:chinese?'zh-CN':'en-US',bold:it.bold,color:hex(it.color),paraSpaceAfter:0,paraSpaceBefore:0,charSpacing:0,breakLine:false,wrap:false,lineSpacing:it.lh*unit})
   }else slide.addShape(it.type,{...rect,fill,line})
 }
 const notes=[sc.description,p.content.sources,p.source.name,...reviews.map(r=>r.text)]
 if(abstractLayouts.includes(p.layout)&&p.plot&&!p.figure)notes.push(p.plot.axis,p.plot.data)
 slide.addNotes(notes.filter(Boolean).join('\n'))
 return linkConnectors(new Uint8Array(await ppt.write({outputType:'arraybuffer',compression:true})),links)
}

export async function drawingPdf(p,sc=routeScene(p),rasterize,fontBytes,symbolBytes){
 checkDrawing(p,sc)
 const {doc,page,drawText,finish,color,height,s}=await pdfSurface({...sc,pt:sc.mm*72/(25.4*sc.W)},fontBytes,symbolBytes)
 const pt=a=>({x:a[0]*s,y:height-a[1]*s})
 for(const it of sc.items){
   if(it.type==='line'){
      const a=it.points
      for(let j=1;j<a.length;j++)page.drawLine({start:pt(a[j-1]),end:pt(a[j]),thickness:s*it.sw,color:color(it.color),...(it.dash?{dashArray:it.dash.split(' ').map(n=>n*s)}:{})})
      if(it.arrow){
         const d=tipPoints(a.at(-2),a.at(-1),it.sw)
         page.drawSvgPath('M '+d.map(x=>x.join(' ')).join(' L ')+' Z',{x:0,y:height,scale:s,color:color(it.color)})
      }
      continue
   }
   const x=it.x*s,y=height-(it.y+it.h)*s,width=it.w*s,h=it.h*s
   if(it.type==='image'){
     const {ext,bytes}=await imageBytes(it,rasterize)
     const im=ext==='png'?await doc.embedPng(bytes):await doc.embedJpg(bytes)
     page.drawImage(im,{x,y,width,height:h})
     continue
   }
   const style={...(it.fill?{color:color(it.fill)}:{}),...(it.border?{borderColor:color(it.border),borderWidth:it.sw*s}:{})}
   if(it.type==='ellipse')page.drawEllipse({x:x+width/2,y:y+h/2,xScale:width/2,yScale:h/2,...style})
   else if(it.fill||it.border)page.drawRectangle({x,y,width,height:h,...style})
   if(it.type==='text')await drawText(it)
 }
 return finish()
}

export async function drawingXml(p,sc=routeScene(p),rasterize){
 checkDrawing(p,sc)
 const nodes=[],port=anchors(sc),cellId=i=>'rl'+(i+1)
 const connect=(port,source)=>{
   const t=source?'source':'target',z=source?'exit':'entry'
   return port?{attr:' '+t+'="'+cellId(port.i)+'"',style:z+'X='+port.x+';'+z+'Y='+port.y+';'+z+'Perimeter=0;'}:{attr:'',style:''}
 }
 const val=s=>h(s).replaceAll('\n','&#xa;')
 const pt=(q,name)=>'<mxPoint x="'+round(q[0])+'" y="'+round(q[1])+'"'+(name?' as="'+name+'Point"':'')+'/>'
 for(const [i,it] of sc.items.entries()){
   const id=cellId(i)
   if(it.type==='line'){
     const q=it.points,start=connect(port(it.from,q[0]),true),end=connect(port(it.to,q.at(-1)),false)
     const middle=q.length>2?'<Array as="points">'+q.slice(1,-1).map(a=>pt(a)).join('')+'</Array>':''
     const style='edgeStyle=none;rounded=0;html=0;strokeColor='+it.color+';strokeWidth='+it.sw+';endArrow='+(it.arrow?'block':'none')+';endFill=1;'+(it.dash?'dashed=1;':'')+start.style+end.style
     nodes.push(`<mxCell id="${id}" edge="1" parent="1"${start.attr}${end.attr} style="${style}"><mxGeometry relative="1" as="geometry">${pt(q[0],'source')}${pt(q.at(-1),'target')}${middle}</mxGeometry></mxCell>`)
     continue
   }
   const value=it.type==='text'?it.lines.join('\n'):''
   let style='html=0;whiteSpace=wrap;spacing=0;fillColor='+(it.fill||'none')+';strokeColor='+(it.border||'none')+';strokeWidth='+(it.sw||0)+';'
   if(it.type==='ellipse')style+='shape=ellipse;'
   if(it.type==='text'){
      style+=`shape=rectangle;rounded=0;align=${it.align};verticalAlign=${it.vertical};fontSize=${it.pt};fontFamily=Arial;fontColor=${it.color};fontStyle=${it.bold?1:0};spacingLeft=${it.pad};spacingRight=${it.pad};`
   }
   if(it.type==='image'){
     const {ext,bytes}=await imageBytes(it,rasterize)
     style+='shape=image;image='+dataUri(ext,bytes).replace(';base64,',',')+';aspect=fixed;'
   }
   nodes.push(`<mxCell id="${id}" vertex="1" parent="1" value="${val(value)}" style="${val(style)}"><mxGeometry x="${round(it.x)}" y="${round(it.y)}" width="${round(it.w)}" height="${round(it.h)}" as="geometry"/></mxCell>`)
 }
 return `<?xml version="1.0" encoding="UTF-8"?><mxfile host="app.diagrams.net"><diagram id="researchlab" name="${val(p.title)}"><mxGraphModel grid="0" page="1" pageScale="1" pageWidth="${sc.W}" pageHeight="${Math.ceil(sc.H)}"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${nodes.join('')}</root></mxGraphModel></diagram></mxfile>`
}
export const drawingPng=async(p,sc=routeScene(p),dpi=300)=>{
 checkDrawing(p,sc)
 return asPNG(drawScene(sc),Math.ceil(sc.mm*dpi/25.4))
}
export function drawingSvg(p,sc=routeScene(p)){
 checkDrawing(p,sc)
 return drawScene(sc)
}
export async function projectBundle(p,sc=routeScene(p)){
 const clean=validateStudy(p),data={'study.json':JSON.stringify(clean,null,2)}
 if(p.figure){
    const f=p.figure,bytes=f.ext==='svg'?utf8(f.svg):f.bytes,key='panel.'+f.ext
    data[key]=bytes
    data['panel.json']=JSON.stringify({key,hash:await sha(bytes),label:f.label||''})
 }
 const review=reviewStudy(p).concat(sc.alerts)
 if(!review.some(a=>a.flag==='error'||a.code==='overflow'))data['preview.svg']=drawScene(sc)
 data['review.txt']=[sc.title,'',sc.description,'',p.content.sources,'',...review.map(a=>a.text)].join('\n')
 data['readme.txt']='ResearchLab · #roadmap\n'+(p.lang==='zh'?'使用“打开工程”导入此 ZIP。内含原文摘录和已选主图，分享前请检查隐私。未打包原始文稿。':'Use Open project to load this ZIP. Check excerpts and the selected graphic for private information before sharing. The source document is excluded.')
 return zip(data)
}
export async function restoreBundle(bytes){
 const bad=()=>{throw Error(t('请使用完整的路线图工程 ZIP 或 study.json。','Use a complete diagram ZIP or study.json.'))}
 if(bytes.byteLength>60*1024*1024)bad()
 const q=bytes[0]===80&&bytes[1]===75?readZip(bytes,{limit:60*1024*1024,max:10}):{'study.json':bytes}
 if(!q['study.json']||q['study.json'].length>1400000)bad()
 const p=validateStudy(JSON.parse(strFromU8(q['study.json'])))
 if(q['panel.json']){
   const a=JSON.parse(strFromU8(q['panel.json']))
   if(!/^panel\.(jpeg|png|svg)$/.test(a.key)||!q[a.key]||await sha(q[a.key])!==a.hash)bad()
   p.figure=await loadPanel(new File([q[a.key]],a.key),typeof a.label==='string'?a.label:'')
 }
 return p
}
