// Native shape writers. Use a clean document for exports; preserve a user's own file only on request.
import {h,t,sha,zip,utf8,asPNG} from './labkit.mjs?v=e0e05098b7eaa4'
import {strFromU8,unzipSync} from './vendor/research.mjs'
import {pptxgen} from './vendor/publisher.mjs'
import {readZip} from './poster-export.mjs?v=e0e05098b7eaa4'
import {pdfSurface} from './pdf-press.mjs?v=e0e05098b7eaa4'
import {validateStudy} from './roadmap-plan.mjs?v=e0e05098b7eaa4'
import {baseStyle,bounds,num,pathSteps,plateSvg} from './route-plates.mjs?v=e0e05098b7eaa4'
import {loadPanel} from './figure-files.mjs?v=e0e05098b7eaa4'
const textXML=s=>h(String(s)).replaceAll('\n','&#10;')
const color=s=>s.slice(1).toUpperCase()
const fileBase=()=>t('技术路线图','Study roadmap')
const xml=s=>'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+s
export const printPNG=(scene,dpi=300)=>asPNG(plateSvg(scene),Math.ceil(scene.mm*dpi/25.4))
// Keep the bundled font's original glyph IDs. Re-indexing very large CJK
// fonts in some PDF producers can leave printable characters blank.
function paperFont(source,text){
 const r=new DataView(source.buffer,source.byteOffset,source.byteLength)
 const u16=i=>r.getUint16(i),u32=i=>r.getUint32(i)
 const records=[],table={}
 for(let i=0;i<u16(4);i++){
  const at=12+i*16,name=String.fromCharCode(...source.slice(at,at+4))
  const row={name,at,off:u32(at+8),len:u32(at+12)}
  records.push(row);table[name]=row
 }
 if(!table.glyf||!table.loca||u16(table.head.off+50)!==1)return source
 const m=table.cmap.off,cmap=m+u32(m+8)
 if(u16(cmap)!==4)return source
 const count=u16(cmap+6)/2,ends=cmap+14,starts=ends+count*2+2,deltas=starts+count*2,ranges=deltas+count*2
 const location=i=>table.glyf.off+u32(table.loca.off+4*i)
 const glyphs=new Set(),total=u16(table.maxp.off+4)
 function keep(g){
  if(g>=total||glyphs.has(g))return
  glyphs.add(g)
  const begin=location(g),end=location(g+1)
  if(begin===end||r.getInt16(begin)>=0)return
  for(let j=begin+10;j+4<=end;){
   const flags=u16(j)
   keep(u16(j+2))
   if(!(flags&32))break
   j+=4+((flags&1)?4:2)+((flags&8)?2:(flags&64)?4:(flags&128)?8:0)
  }
 }
 keep(0)
 for(const ch of new Set(text)){
  const code=ch.codePointAt(0)
  for(let i=0;i<count;i++){
   const k=2*i
   if(code>u16(ends+k))continue
   const start=u16(starts+k)
   if(start>code)break
   const base=ranges+k,offset=u16(base),value=offset?u16(base+offset+(code-start)*2):code
   if(value)keep((value+r.getInt16(deltas+k))&65535)
   break
  }
 }
 const glyf=new Uint8Array(table.glyf.len+total*4),loca=new Uint8Array(table.loca.len),view=new DataView(loca.buffer)
 let end=0
 for(let g=0;g<total;g++){
  view.setUint32(g*4,end)
  if(!glyphs.has(g))continue
  const a=location(g),b=location(g+1)
  glyf.set(source.subarray(a,b),end);end=(end+b-a+3)&~3
 }
 view.setUint32(4*total,end)
 const bytes=new Uint8Array(source.length+total*4),out=new DataView(bytes.buffer)
 const checksum=(a,n)=>{let v=0;for(let j=0;j<n;j+=4)v=(v+out.getUint32(a+j))>>>0;return v}
 let pos=12+records.length*16,head=0;bytes.set(source.subarray(0,pos))
 for(const q of records){
  const data=q.name==='glyf'?glyf.subarray(0,end):q.name==='loca'?loca:source.subarray(q.off,q.off+q.len)
  bytes.set(data,pos)
  if(q.name==='head'){head=pos;out.setUint32(pos+8,0)}
  out.setUint32(q.at+4,checksum(pos,data.length));out.setUint32(q.at+8,pos);out.setUint32(q.at+12,data.length)
  pos=(pos+data.length+3)&~3
 }
 out.setUint32(head+8,(0xb1b0afba-checksum(0,pos))>>>0)
 return bytes.slice(0,pos)
}
let plateSerif
export async function printPDF(scene,fontBytes,symbolBytes){
 if(!fontBytes&&scene.options.face==='song'&&scene.texts.some(q=>/[^\x20-\x7e\n]/.test(q.value))){
  if(!plateSerif){
    const reply=await fetch(new URL('./vendor/PlateSerif.ttf',import.meta.url))
    if(!reply.ok)throw Error(t('宋体字库加载失败，请重试','Retry loading the serif typeface'))
    plateSerif=new Uint8Array(await reply.arrayBuffer())
  }
  fontBytes=paperFont(plateSerif,scene.texts.flatMap(a=>a.lines).join(""))
 }
 const {page,drawText,finish,color:rgb,s,height}=await pdfSurface({...scene,authors:''},fontBytes,symbolBytes)
 for(const p of scene.paths){
  page.drawSvgPath(p.d,{x:0,y:height,scale:s,...(p.f?{color:rgb(p.f)}:{}),...(p.s?{borderColor:rgb(p.s),borderWidth:p.sw*s,...(p.dash?{borderDashArray:p.dash.map(k=>k*s)}:{})}:{})})
 }
 for(const q of scene.texts)await drawText(q)
 return finish()
}
// A geometry that coincides with a label becomes a single object. Labels inside a larger frame stay independent.
function compose(scene){
 const byId=new Map(scene.texts.map(q=>[q.id,q]))
 const cells=new Map(scene.cells.map(q=>[q.id,q]))
 const art=scene.paths.map((p,i)=>{
  const commands=pathSteps(p.d),box=bounds(commands)
  const closed=p.d.includes('Z')||commands.length>3&&commands.at(-1).slice(-2).every((v,j)=>Math.abs(v-commands[0][j+1])<.12)
  const cell=closed&&scene.cells.find(b=>byId.has(b.id)&&!byId.get(b.id).rotate&&['x','y','w','h'].every(k=>Math.abs(b[k]-box[k])<1.1))
  const label=cell?byId.get(cell.id):null
  if(label)byId.delete(label.id)
  return {p,box,commands,label,index:i}
 })
 return {art,others:Array.from(byId.values()),cells}
}
function pptGeometry(entry,scale){
 const {p,box,commands}=entry,u=n=>Math.round(n*scale*914400)
 const w=Math.max(1,u(box.w)),h=Math.max(1,u(box.h))
 const point=(a,b)=>`<a:pt x="${u(a-box.x)}" y="${u(b-box.y)}"/>`
 const d=commands.map(([cmd,x,y,...tail])=>{
  if(cmd==='Z')return '<a:close/>'
  if(cmd==='C')return '<a:cubicBezTo>'+point(x,y)+point(tail[0],tail[1])+point(tail[2],tail[3])+'</a:cubicBezTo>'
  const code=cmd==='M'?'moveTo':'lnTo'
  return '<a:'+code+'>'+point(x,y)+'</a:'+code+'>'
 }).join('')
 const paint=c=>c?'<a:solidFill><a:srgbClr val="'+color(c)+'"/></a:solidFill>':'<a:noFill/>'
 let dash='<a:prstDash val="solid"/>'
 if(p.dash?.length&&p.sw){
  let ds=''
  const v=k=>Math.max(1000,Math.round(k*100000/p.sw))
  for(let i=0;i<p.dash.length;i+=2)ds+=`<a:ds d="${v(p.dash[i])}" sp="${v(p.dash[i+1]||p.dash[i])}"/>`
  dash='<a:custDash>'+ds+'</a:custDash>'
 }
 const ports=[[w/2,0,16200000],[0,h/2,10800000],[w/2,h,5400000],[w,h/2,0]].map(([x,y,a])=>`<a:cxn ang="${a}"><a:pos x="${Math.round(x)}" y="${Math.round(y)}"/></a:cxn>`).join('')
 return `<p:spPr><a:xfrm><a:off x="${u(box.x)}" y="${u(box.y)}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst>${ports}</a:cxnLst><a:rect l="l" t="t" r="r" b="b"/><a:pathLst><a:path w="${w}" h="${h}" fill="${p.f?'norm':'none'}" stroke="${p.s?'1':'0'}">${d}</a:path></a:pathLst></a:custGeom>${paint(p.f)}<a:ln w="${u(p.sw)}" cap="rnd">${paint(p.s)}${p.s?dash+'<a:round/>':''}</a:ln></p:spPr>`
}
const fontName=q=>q.serif?(/[\u3000-\uffef]/u.test(q.value)?'SimSun':'Times New Roman'):(/[\u3000-\uffef]/u.test(q.value)?'Microsoft YaHei':'Arial')
export async function officePptx(scene){
 const {art,others}=compose(scene),ppt=new pptxgen()
 const scale=Math.min(13.333333/scene.W,30/scene.H),pt=scale*72
 ppt.defineLayout({name:'ROUTE',width:scene.W*scale,height:scene.H*scale})
 ppt.layout='ROUTE';ppt.author='ResearchLab';ppt.title=scene.title;ppt.subject=fileBase();ppt.company='ResearchLab'
 const slide=ppt.addSlide();slide.background={color:'FFFFFF'}
 const table=new Map(),hidden={type:'none',transparency:100}
 function add(q,entry=null){
   const b=entry?.box||q,name=q?'Label-'+q.id:'Path-'+entry.index
   const dims={x:b.x*scale,y:b.y*scale,w:Math.max(.00001,b.w*scale),h:Math.max(.00001,b.h*scale),objectName:name,fill:{color:'FFFFFF',transparency:100},line:hidden}
   if(entry)table.set(name,entry)
   if(!q){slide.addShape('rect',dims);return}
   const style={fontFace:fontName(q),fontSize:num(pt*q.pt*.964),lang:/[\u3000-\uffef]/u.test(q.value)?'zh-CN':'en-US',bold:q.bold,color:color(q.color),paraSpaceAfter:0,paraSpaceBefore:0,margin:0,lineSpacing:q.lh*pt,align:'center',valign:'middle',wrap:false,rotate:q.rotate?270:0,charSpacing:0}
   slide.addText(q.lines.join('\n'),{...dims,...style})
 }
 for(const a of art)add(a.label,a)
 for(const q of others)add(q)
 slide.addNotes([scene.title,scene.plate.id,scene.study.content.sources||''].join('\n'))
 const entries=unzipSync(new Uint8Array(await ppt.write({outputType:'arraybuffer',compression:true})))
 const file='ppt/slides/slide1.xml'
 let processed=0
 const s=strFromU8(entries[file]).replace(/<p:sp(?:\s[^>]*)?>[\s\S]*?<\/p:sp>/g,block=>{
  const name=block.match(/<p:cNvPr\b[^>]*\bname="([^"]+)"/)?.[1]
  if(!table.has(name))return block
  processed++
  return block.replace(/<p:spPr>[\s\S]*?<\/p:spPr>/,()=>pptGeometry(table.get(name),scale))
 })
 if(processed!==art.length)throw Error(t('PPT 图形数量校验未通过','PowerPoint shape count mismatch'))
 entries[file]=utf8(s)
 return zip(entries)
}
const vs='http://schemas.microsoft.com/office/visio/2012/main'
const vr='http://schemas.microsoft.com/visio/2010/relationships/'
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const cn='http://schemas.openxmlformats.org/package/2006/content-types'
const attrs=`xmlns="${vs}" xmlns:r="${rel}" xml:space="preserve"`
const relations=(type,file)=>xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${vr+type}" Target="${file}"/></Relationships>`)
const cells=obj=>Object.entries(obj).map(([k,v])=>`<Cell N="${k}" V="${typeof v==='number'?+v.toFixed(9):h(v)}"/>`).join('')
function visGeometry(commands,box,p){
 let rows='',first
 const scale=(x,y)=>[numCoord((x-box.x)/box.w),numCoord(1-(y-box.y)/box.h)]
 function numCoord(x){return Math.abs(x)<1e-6?0:Math.abs(x-1)<1e-6?1:+x.toFixed(8)}
 for(const [i,[cmd,x,y,a,b,c,d]] of commands.entries()){
  let type='RelLineTo',values
  if(cmd==='C'){
    const [X,Y]=scale(c,d),[A,B]=scale(x,y),[C,D]=scale(a,b)
    type='RelCubBezTo';values={X,Y,A,B,C,D}
  }else{
    if(cmd==='M'){first=[x,y];type='RelMoveTo'}
    const [X,Y]=scale(...(cmd==='Z'?first:[x,y]))
    values={X,Y}
  }
  rows+=`<Row T="${type}" IX="${i+1}">${cells(values)}</Row>`
 }
 return `<Section N="Geometry" IX="0">${cells({NoFill:p.f?0:1,NoLine:p.s?0:1,NoShow:0,NoSnap:0})}${rows}</Section>`
}
const textStyle=(q,u)=>`<Section N="Character"><Row IX="0">${cells({Font:fontName(q),Color:q.color,Style:q.bold?1:0,Size:q.pt*u*.946,AsianFont:q.serif?'SimSun':'Microsoft YaHei',LangID:2052})}</Row></Section><Section N="Paragraph"><Row IX="0">${cells({HorzAlign:1,IndFirst:0,IndLeft:0,IndRight:0,SpLine:-1,SpBefore:0,SpAfter:0})}</Row></Section>`
function visioShape(index,q,entry,scene){
 const u=scene.mm/25.4/scene.W,p=entry?.p||{},b=entry?.box||q
 const px=(b.x+b.w/2)*u,py=(scene.H-b.y-b.h/2)*u
 const w=Math.max(.001,b.w),hh=Math.max(.001,b.h)
 const attrib={PinX:px,PinY:py,Width:w*u,Height:hh*u,LocPinX:w*u/2,LocPinY:hh*u/2,Angle:q?.rotate?Math.PI/2:0,FlipX:0,FlipY:0,LineWeight:(p.sw||0)*u,LineColor:p.s||'#000000',LinePattern:p.s?(p.dash?.length?(p.dash.length>4?5:2):1):0,FillForegnd:p.f||'#ffffff',FillBkgnd:'#ffffff',FillPattern:p.f?1:0,ShdwPattern:0,LeftMargin:0,RightMargin:0,TopMargin:0,BottomMargin:0,VerticalAlign:1,TxtPinX:w*u/2,TxtPinY:hh*u/2,TxtWidth:w*u,TxtHeight:hh*u,TxtLocPinX:w*u/2,TxtLocPinY:hh*u/2}
 const geometry=entry?visGeometry(entry.commands,{...b,w,h:hh},p):visGeometry([['M',0,0],['L',w,0],['L',w,hh],['L',0,hh],['Z']],{x:0,y:0,w,h:hh},p)
 const name=q?'Label.'+q.id:'Path.'+index
 const text=q?`<Text><cp IX="0"/><pp IX="0"/>${textXML(q.lines.join('\n'))}</Text>`:''
 return `<Shape ID="${index}" Type="Shape" NameU="${name}" Name="${name}" LineStyle="0" FillStyle="0" TextStyle="0">${cells(attrib)}${q?textStyle(q,u):''}${geometry}${text}</Shape>`
}
export function officeVisio(scene){
 const {art,others}=compose(scene)
 const shapes=[...art.map((a,i)=>visioShape(i+1,a.label,a,scene)),...others.map((q,j)=>visioShape(art.length+j+1,q,null,scene))]
 const W=scene.mm/25.4,H=W*scene.H/scene.W
 const files={
  '[Content_Types].xml':xml(`<Types xmlns="${cn}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/visio/document.xml" ContentType="application/vnd.ms-visio.drawing.main+xml"/><Override PartName="/visio/pages/pages.xml" ContentType="application/vnd.ms-visio.pages+xml"/><Override PartName="/visio/pages/page1.xml" ContentType="application/vnd.ms-visio.page+xml"/></Types>`),
  '_rels/.rels':relations('document','visio/document.xml'),
  'visio/document.xml':xml(`<VisioDocument ${attrs}><DocumentSettings DefaultTextStyle="0" DefaultLineStyle="0" DefaultFillStyle="0" DefaultGuideStyle="0"/><FaceNames><FaceName NameU="Times New Roman"/><FaceName NameU="SimSun"/><FaceName NameU="Arial"/><FaceName NameU="Microsoft YaHei"/></FaceNames><StyleSheets><StyleSheet ID="0" Name="No Style" NameU="No Style">${cells({LinePattern:1,LineWeight:.01,LineColor:'#000000',FillPattern:0,FillForegnd:'#ffffff'})}</StyleSheet></StyleSheets><DocumentSheet/></VisioDocument>`),
  'visio/_rels/document.xml.rels':relations('pages','pages/pages.xml'),
  'visio/pages/pages.xml':xml(`<Pages ${attrs}><Page ID="0" NameU="Page-1" Name="${scene.plate.id}" ViewScale="1" ViewCenterX="${W/2}" ViewCenterY="${H/2}"><PageSheet LineStyle="0" FillStyle="0" TextStyle="0">${cells({PageWidth:W,PageHeight:H,PageScale:1,DrawingScale:1,DrawingScaleType:0,DrawingSizeType:0,InhibitSnap:0,PageLockReplace:0})}</PageSheet><Rel r:id="rId1"/></Page></Pages>`),
  'visio/pages/_rels/pages.xml.rels':relations('page','page1.xml'),
  'visio/pages/page1.xml':xml(`<PageContents ${attrs}><Shapes>${shapes.join('')}</Shapes></PageContents>`)
 }
 return zip(files)
}
// diagrams.net keeps paths as custom stencils and every label as editable text.
export function officeDrawio(scene){
 const {art,others}=compose(scene)
 const id=scene.plate.id
 const val=s=>textXML(s)
 const shape=(entry,q,i)=>{
  const {x,y,w,h:hh}=entry?.box||q
  const W=Math.max(w,.04),H=Math.max(hh,.04),style=['html=0','whiteSpace=nowrap','align=center','verticalAlign=middle','spacing=0','rounded=0']
  if(entry){
    const p=entry.p,pt=(u,v,suffix='')=>`x${suffix}="${num(100*(u-x)/W)}" y${suffix}="${num(100*(v-y)/H)}"`
    const d=entry.commands.map(([k,a,b,c,d,e,f])=>k==='M'?'<move '+pt(a,b)+'/>':k==='L'?'<line '+pt(a,b)+'/>':k==='Z'?'<close/>':`<curve ${pt(a,b,'1')} ${pt(c,d,'2')} ${pt(e,f,'3')}/>`).join('')
    const paint=p.s?p.f?'fillstroke':'stroke':'fill'
    style.push(`shape=stencil(<shape name="path" w="100" h="100" aspect="variable" strokewidth="inherit"><background><path>${d}</path></background><foreground><${paint}/></foreground></shape>)`,
    'strokeWidth='+p.sw,'strokeColor='+(p.s||'none'),'fillColor='+(p.f||'none'))
    if(p.dash)style.push('dashed=1','dashPattern='+p.dash.map(v=>num(v/p.sw)).join(' '))
  }else style.push('text','fillColor=none','strokeColor=none')
  if(q)style.push('fontColor='+q.color,'fontSize='+q.pt,'fontFamily='+fontName(q),'rotation='+q.rotate,'fontStyle='+(q.bold?1:0))
  return `<mxCell id="s${i}" parent="1" vertex="1" value="${val(q?.lines.join('\n')||'')}" style="${h(style.join(';')+';')}"><mxGeometry x="${x}" y="${y}" width="${W}" height="${H}" as="geometry"/></mxCell>`
 }
 const body=art.map((a,i)=>shape(a,a.label,i)).join('')+others.map((a,i)=>shape(null,a,i+art.length)).join('')
 return xml(`<mxfile host="app.diagrams.net"><diagram name="${id}" id="${id}"><mxGraphModel grid="0" page="1" pageWidth="${scene.W}" pageHeight="${scene.H}"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${body}</root></mxGraphModel></diagram></mxfile>`)
}
export async function plateBundle(scene,state){
 const data={schema:'ResearchLab.Template/1',key:scene.plate.id,sha:scene.plate.sha,style:scene.options,edits:state.edits||{},study:validateStudy(state.study),empty:!!scene.empty}
 const files={'template.json':JSON.stringify(data,null,2),'study.json':JSON.stringify(data.study,null,2),'figure.svg':plateSvg(scene)}
 if(state.study.figure){
   const q=state.study.figure,bytes=q.ext==='svg'?utf8(q.svg):q.bytes,key='panel.'+q.ext
   files[key]=bytes;files['panel.json']=JSON.stringify({key,hash:await sha(bytes),label:q.label||''})
 }
 files['labels.tsv']='\uFEFFrow\tshape_id\trole\ttext\torigin\n'+scene.cells.map((b,i)=>[i+1,b.id,b.role,b.value,b.from].map(s=>String(s).replace(/[\r\n\t]/g,' ').replace(/^\s*[=+\-@]/,"'$&")).join('\t')).join('\n')
 files['readme.txt']=t('在技术路线图页面打开此 ZIP 可继续编辑。工程含研究内容和文字摘录，请检查后再分享。未打包用户提供的原始 Office 文件。','Open this ZIP in the study roadmap studio. Review study excerpts before sharing. Original Office files are excluded.')
 return zip(files)
}
export async function restorePlateBundle(bytes,plates){
 const bad=()=>{throw Error(t('请打开完整的模板工程 ZIP。','Open a complete template project ZIP.'))}
 const files=readZip(bytes,{limit:52*1024*1024,max:12})
 if(!files['template.json'])return null
 if(files['template.json'].length>3200000)bad()
 const data=JSON.parse(strFromU8(files['template.json']))
 const p=plates.find(a=>a.id===data.key&&a.sha===data.sha)
 if(!p||data.schema!=='ResearchLab.Template/1')bad()
 const study=validateStudy(data.study),style=baseStyle(),edits={}
 const opts=data.style||{}
 if(!['song','sans'].includes(opts.face)||!['original','black','custom'].includes(opts.ink)||!/^#[0-9a-f]{6}$/i.test(opts.accent))bad()
 for(const [k,a,b] of [['font',.65,1.65],['lines',.6,2.6],['mm',80,310]])if(!Number.isFinite(opts[k])||opts[k]<a||opts[k]>b)bad()
 for(const k of Object.keys(style))style[k]=k==='heading'?!!opts[k]:opts[k]
 for(const [key,items]of Object.entries(data.edits||{})){
   const plate=plates.find(a=>a.id===key)
   if(!plate||!items||typeof items!=='object')bad()
   const q={}
   for(const [id,s]of Object.entries(items)){
     if(!plate.slots.some(a=>a.id===id)||typeof s!=='string'||s.length>680||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s))bad()
     q[id]=s
   }
   edits[key]=q
 }
 if(files['panel.json']){
   const a=JSON.parse(strFromU8(files['panel.json']))
   if(!/^panel\.(jpeg|png|svg)$/.test(a.key)||!files[a.key]||await sha(files[a.key])!==a.hash)bad()
   study.figure=await loadPanel(new File([files[a.key]],a.key),typeof a.label==='string'?a.label:'')
 }
 return {key:p.id,style,edits,study,empty:!!data.empty}
}
// This path never uses a server. Only an exact original supplied from the user's device is patched.
const wps='http://schemas.microsoft.com/office/word/2010/wordprocessingShape'
const word='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const elements=(el,name)=>Array.from(el.getElementsByTagNameNS('*',name))
const child=(el,name)=>Array.from(el.children).find(n=>n.localName===name)
const setText=(doc,el,s)=>{el.appendChild(doc.createTextNode(s))}
function writeWord(doc,scene){
 for(const branch of elements(doc,'Fallback'))branch.remove()
 const items=Array.from(doc.getElementsByTagNameNS(wps,'wsp'))
 const labels=new Map(scene.texts.map(q=>[q.id,q]))
 for(const [i,b]of items.entries()){
  const label=labels.get(String(i))
  if(!label){
   for(const a of elements(b,'t'))a.textContent=''
   continue
  }
  const body=child(b,'bodyPr')
  let box=child(b,'txbx')
  if(!box){
   box=doc.createElementNS(wps,'wps:txbx')
   b.insertBefore(box,body||null)
  }
  if(body){
    for(const key of ['lIns','tIns','rIns','bIns'])body.setAttribute(key,'0')
    body.setAttribute('anchor','ctr');body.setAttribute('wrap','none')
    body.setAttribute('vert',label.rotate?'vert270':'horz')
  }
  const add=(a,name,q={})=>{
   const n=doc.createElementNS(word,'w:'+name)
   for(const [k,v]of Object.entries(q))n.setAttributeNS(word,'w:'+k,v)
   a.appendChild(n)
   return n
  }
  box.textContent=''
  const content=add(box,'txbxContent')
  for(const line of label.lines){
   const par=add(content,'p'),pr=add(par,'pPr')
   add(pr,'snapToGrid',{val:'0'})
   add(pr,'spacing',{before:'0',after:'0',line:String(Math.round(label.lh*19.5)),lineRule:'exact'})
   add(pr,'jc',{val:'center'})
   const run=add(par,'r'),rp=add(run,'rPr')
   const font=fontName(label)
   add(rp,'rFonts',{ascii:font,hAnsi:font,eastAsia:label.serif?'SimSun':'Microsoft YaHei'})
   if(label.bold)add(rp,'b')
   add(rp,'color',{val:color(label.color)})
   add(rp,'sz',{val:String(Math.max(2,Math.round(label.pt*1.89)))})
   setText(doc,add(run,'t'),line)
  }
  labels.delete(String(i))
 }
 if(Array.from(labels.keys()).some(k=>k!=='title'))throw Error(t('原稿中的文字框与编号不一致','Word shape IDs do not match'))
}
function writeVisio(doc,scene){
 const labels=new Map(scene.texts.map(q=>[q.id,q]))
 const nodes=elements(doc,'Shape')
 for(const shape of nodes){
  const id=shape.getAttribute('ID'),q=labels.get(id)
  let text=child(shape,'Text')
  if(text)text.textContent=''
  if(!q)continue
  const make=(a,name,at={},before=null)=>{
    const n=doc.createElementNS(vs,name)
    for(const [k,val]of Object.entries(at))n.setAttribute(k,String(val))
    a.insertBefore(n,before);return n
  }
  const cell=(a,key,value)=>{
   const b=Array.from(a.children).find(v=>v.localName==='Cell'&&v.getAttribute('N')===key)||make(a,'Cell',{N:key},Array.from(a.children).find(v=>v.localName!=='Cell')||null)
   b.removeAttribute('F');b.setAttribute('V',String(value))
  }
  const row=key=>{
   const a=Array.from(shape.children).find(v=>v.localName==='Section'&&v.getAttribute('N')===key)||make(shape,'Section',{N:key},Array.from(shape.children).find(v=>['Text','Shapes','ForeignData'].includes(v.localName))||null)
   return child(a,'Row')||make(a,'Row',{IX:0})
  }
  const ch=row('Character'),ph=row('Paragraph')
  const actual=scene.plate.slots.find(b=>b.id===id)
  for(const [k,v]of Object.entries({Font:fontName(q),Color:q.color,Size:+(q.pt*.935/72).toFixed(8),AsianFont:q.serif?'SimSun':'Microsoft YaHei',Style:q.bold?1:0}))cell(ch,k,v)
  for(const [k,v]of Object.entries({HorzAlign:1,SpLine:-1,SpBefore:0,SpAfter:0}))cell(ph,k,v)
  for(const key of ['LeftMargin','RightMargin','TopMargin','BottomMargin'])cell(shape,key,0)
  cell(shape,'VerticalAlign',1)
  if(q.rotate)cell(shape,'TxtAngle',Math.PI/2)
  if(actual?.mate){
   const sh=Array.from(shape.children).find(v=>v.localName==='Cell'&&v.getAttribute('N')==='Height')
   if(sh)cell(shape,'TxtPinY',+(Number(sh.getAttribute('V'))-actual.h/144).toFixed(8))
  }
  if(actual?.mate||q.rotate){
    cell(shape,'TxtWidth',q.w/72);cell(shape,'TxtHeight',q.h/72)
    cell(shape,'TxtLocPinX',q.w/144);cell(shape,'TxtLocPinY',q.h/144)
  }
  if(!text)text=make(shape,'Text')
  make(text,'cp',{IX:ch.getAttribute('IX')||0});make(text,'pp',{IX:ph.getAttribute('IX')||0})
  setText(doc,text,q.lines.join('\n'))
  labels.delete(id)
 }
 if(Array.from(labels.keys()).some(k=>k!=='title'))throw Error(t('原稿中的 Visio 形状编号不一致','Visio shape IDs do not match'))
}
export async function sourceEdition(scene,bytes){
 const p=scene.plate
 if(!['V','W','X'].includes(p.id[0])||await sha(bytes)!==p.sha)throw Error(t('请选择与当前模板同一版的 '+p.source+'。原文件不会改动。','Select this exact original file: '+p.source+'. Your file stays unchanged.'))
 const files=readZip(bytes,{limit:72*1024*1024,max:400})
 const isWord=p.id[0]==='W',key=isWord?'word/document.xml':'visio/pages/page'+p.sheet+'.xml'
 const plain=strFromU8(files[key])
 if(/<!DOCTYPE/i.test(plain))throw Error('Invalid XML')
 const doc=new DOMParser().parseFromString(plain,'application/xml')
 if(doc.querySelector('parsererror'))throw Error('Invalid XML')
 if(isWord)writeWord(doc,scene)
 else writeVisio(doc,scene)
 files[key]=utf8(new XMLSerializer().serializeToString(doc))
 return zip(files)
}
