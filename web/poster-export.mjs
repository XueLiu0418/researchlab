import {artFor,layoutPoster,drawPoster,initialPoster,posterFields} from './poster-layout.mjs?v=6c2d9b324fe704'
import {withEditablePlates} from './poster-editions.mjs?v=6c2d9b324fe704'
import {openFrame} from './poster-collection.mjs?v=6c2d9b324fe704'
import {verifyMaterial} from './poster-materials.mjs?v=6c2d9b324fe704'
import {loadPanel} from './figure-files.mjs?v=6c2d9b324fe704'
import {t,h,asPNG,utf8,zip,sha} from './labkit.mjs?v=6c2d9b324fe704'
import {pptxgen} from './vendor/publisher.mjs'
import {strFromU8,unzipSync} from './vendor/research.mjs'
const invalid=(cn,en)=>{throw Error(t(cn,en))}
const good=(check,cn='无法读取该海报工程。',en='Cannot read this poster project.')=>{if(!check)invalid(cn,en)}
const rgbArray=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16))
const rectLogo=d=>`<svg xmlns="http://www.w3.org/2000/svg" width="45mm" height="45mm" viewBox="0 0 ${d.d} ${d.d}"><rect width="100%" height="100%" fill="#fff"/><path d="${d.rects.map(([x,y,w])=>'M'+x+' '+y+'h'+w+'v1h-'+w+'z').join('')}"/></svg>`
export const embedImage=async(it,p,model,renderer=asPNG)=>{
 const rasterize=async(...args)=>{
    const image=await renderer(...args)
    const bytes=image instanceof Blob?new Uint8Array(await image.arrayBuffer()):image
    good(bytes instanceof Uint8Array&&bytes.length>44,'无法生成图像。','The chart could not be rendered.')
    return bytes
 }
 if(it.type==='qr')return {ext:'png',bytes:await rasterize(rectLogo(it.qr),it.qr.d*16)}
 const a=artFor(p,it.key)
 if(a.ext==='svg'){
   const width=Math.min(7800,Math.round(Math.sqrt(16000000*it.w/it.h)),Math.ceil(it.w*model.unit/25.4*300))
   const svg=a.svg.replace(/^<svg\b[^>]*>/,s=>s.slice(0,-1)+` width="${it.w*model.unit}mm" height="${it.h*model.unit}mm">`)
   return {ext:'png',bytes:await rasterize(svg,Math.max(16,width))}
 }
 return {ext:a.ext,bytes:a.bytes}
}
async function dataURI(bytes,ext){
 let str=''
 for(let i=0;i<bytes.length;i+=24576)str+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)))
 return 'data:image/'+ext+';base64,'+str
}
export async function toPPTX(p,m=layoutPoster(p),rasterize){
 const ppt=new pptxgen(),cn=p.lang==='zh'
 ppt.author=p.text.authors||'ResearchLab';ppt.title=p.text.title;ppt.subject=p.text.event
 ppt.company=p.text.affiliation||'ResearchLab';ppt.defineLayout({name:'POSTER',width:m.W/25.4,height:m.H/25.4})
 ppt.layout='POSTER'
 ppt.theme={headFontFace:'Arial',bodyFontFace:'Arial',lang:cn?'zh-CN':'en-US'}
 const sl=ppt.addSlide(),s=m.unit/25.4
 sl.background={color:'FFFFFF'}
 for(const b of m.blocks)for(const it of b.items){
   const shape={x:(it.x+b.x)*s,y:(it.y+b.y)*s,w:it.w*s,h:it.h*s},name=posterFields()[it.id||b.id]||b.id
   if(it.type==='rect')sl.addShape('rect',{...shape,objectName:name+' / rule',fill:{color:it.fill.slice(1)},line:{type:'none',transparency:100}})
   else if(it.type==='text'){
     const fontSize=it.size*m.pt,chinese=it.lines.some(line=>/[\u3400-\u9fff]/u.test(line))
     const fontFace=chinese?(it.serif?'SimSun':'Microsoft YaHei'):(it.serif?'Georgia':'Arial')
     sl.addText(it.lines.join('\n'),{...shape,fontFace,fontSize:fontSize*.981,bold:it.bold,color:it.fill.slice(1),lang:chinese?'zh-CN':'en-US',objectName:name,align:it.center?'center':'left',margin:0,charSpacing:0,paraSpaceBefore:0,paraSpaceAfter:0,valign:'top',lineSpacing:it.lh*fontSize,wrap:false,transparency:0,breakLine:false})
   }else{
     const {bytes,ext}=await embedImage(it,p,m,rasterize)
     sl.addImage({...shape,data:await dataURI(bytes,ext),objectName:name,altText:it.type==='qr'?p.text.link:artFor(p,it.key).caption||name})
   }
 }
 sl.addNotes([p.notes,p.origin,p.text.link,...m.issues.map(q=>q.msg)].filter(Boolean).join('\n'))
 return withEditablePlates(new Uint8Array(await ppt.write({outputType:'arraybuffer',compression:true})),p.frame?.info)
}
let noto,fallback
const sourceFont=async()=>{
 const res=await fetch(new URL(globalThis.FullResearch?'../runtime/NotoSC.ttf':'./vendor/NotoSC.ttf',import.meta.url))
 if(!res.ok)invalid('请重试获取中文字体。','Retry downloading the Chinese typeface.')
 return new Uint8Array(await res.arrayBuffer())
}
export async function toPDF(p,m=layoutPoster(p),rasterize,fontBytes,symbolBytes){
 const [{PDFDocument,rgb,StandardFonts},kit]=await Promise.all([import('./vendor/papers.mjs'),import('./vendor/paperfont.mjs')])
 const doc=await PDFDocument.create()
 doc.registerFontkit(kit.default)
 doc.setTitle(p.text.title);doc.setCreator('ResearchLab');doc.setAuthor(p.text.authors)
 const width=m.W*72/25.4,height=m.H*72/25.4,s=m.pt,page=doc.addPage([width,height])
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
 for(const b of m.blocks)for(const it of b.items){
    const x=(b.x+it.x)*s,y=height-(b.y+it.y+it.h)*s,w=it.w*s,h=it.h*s
    if(it.type==='rect')page.drawRectangle({x,y,width:w,height:h,color:color(it.fill)})
    else if(it.type==='text'){
       for(const [j,str] of it.lines.entries()){
          const line=str.replace(/\t/g,' ');if(!line)continue
          const [font,id]=await getFont(it,line),base=it.size*s
          const segments=await runs(font,id,line,base),advance=segments.reduce((n,v)=>n+v.advance,0)
          const size=Math.min(base,base*w/Math.max(.1,advance))
          const offset=base*(.91+it.lh*j)
          let dx=it.center?x+(w-advance*size/base)/2:x
          for(const seg of segments){
            const params={x:dx,y:y+h-offset,font:seg.font,size,color:color(it.fill)}
            page.drawText(seg.str,params)
            if(id==='Noto'&&it.bold)page.drawText(seg.str,{...params,x:dx+.017*size})
            dx+=seg.advance*size/base
          }
       }
    }else if(it.type==='qr'){
       page.drawRectangle({x,y,width:w,height:h,color:rgb(1,1,1)})
       const k=w/it.qr.d
       for(const [ix,iy,iw] of it.qr.rects)page.drawRectangle({x:x+k*ix,y:y+h-k*(iy+1),width:iw*k,height:k+.03,color:rgb(.06,.1,.15)})
    }else{
       const {bytes,ext}=await embedImage(it,p,m,rasterize)
       const image=ext==='png'?await doc.embedPng(bytes):await doc.embedJpg(bytes)
       page.drawImage(image,{x,y,width:w,height:h})
    }
 }
 if(missing.size)invalid('印刷字体未收录这些字符，请替换后重试 '+[...missing].slice(0,14).join(' '),'Missing font glyphs. Replace these characters and retry '+[...missing].slice(0,14).join(' '))
 return doc.save()
}
import {publishText,safeReading} from './publishing-reading.mjs?v=6c2d9b324fe704'
const panelMeta=(a,i)=>({reading:safeReading(a.reading),stats:a.stats||'',name:a.name,hash:a.hash,ext:a.ext,caption:a.caption,label:a.label,source:a.source,file:'figures/'+i+'.'+a.ext})
export const projectData=p=>({...p,frame:p.frame?.info,figures:p.figures.map(panelMeta),logo:p.logo?panelMeta(p.logo,'logo'):null})
export function projectContents(p,m=layoutPoster(p),posterSVG=true){
 const cfg=projectData(p),files={'figure-reading.txt':publishText(p.figures),'project.json':JSON.stringify(cfg,null,2)}
 if(p.frame)files['figures/design.png']=p.frame.background.bytes
 for(const [i,a] of p.figures.entries())files[cfg.figures[i].file]=a.bytes
 if(p.logo)files[cfg.logo.file]=p.logo.bytes
 if(posterSVG&&!m.issues.some(x=>x.hard))files['poster.svg']=drawPoster(p,m)
 files['checks.json']=JSON.stringify({format_mm:[m.W,m.H],issues:m.issues,origin:p.origin,sample:p.demo,blocks:m.blocks.map(b=>[b.id,...[b.x,b.y,b.w,b.h].map(n=>+(n*m.unit).toFixed(2))])},null,2)
 return files
}
export function readZip(b,{limit=100*1024*1024,max=150,allow=()=>true}={}){
 good(b.byteLength>0&&b.byteLength<=limit)
 let total=0,count=0
 const unique=new Set()
 const f=unzipSync(b,{filter(e){
   good(!/^(\/|\\|[A-Za-z]:)|[\\\u0000]|(^|\/)\.\.(\/|$)/.test(e.name)&&!['__proto__','constructor','prototype'].includes(e.name)&&!unique.has(e.name),'ZIP 文件路径无效或重复。','Invalid or duplicate ZIP path.')
   unique.add(e.name)
   if(!allow(e.name)||e.name.endsWith('/'))return false
   count++;total+=e.originalSize
   good(e.originalSize>=0&&total<=limit&&count<=max,'压缩包过大，请减少文件数或体积。','ZIP too large. Reduce file count or size.')
   return true
 }})
 return f
}
export async function restoreProject(bytes){
 const f=readZip(bytes,{limit:140*1024*1024,max:9,allow:name=>name==='project.json'||name==='figures/design.png'||/^figures\/(logo|[0-5])\.(png|jpeg|svg)$/.test(name)})
 good(f['project.json']&&f['project.json'].length<1000000)
 const raw=JSON.parse(strFromU8(f['project.json'])),p=initialPoster()
 if(raw.material){p.material=verifyMaterial(raw.material);good(raw.theme===0)}
 good(raw.version===3&&(['A1','A0','A2','US','square'].includes(raw.format)||(p.material&&raw.format==='material'))&&[0,1,2,3,4,5,6,7].includes(raw.theme)&&['serif','sans'].includes(raw.type)&&['zh','en'].includes(raw.lang))
 for(const k of ['base','accent'])good(/^#[a-f\d]{6}$/i.test(raw[k]))
 for(const k of ['body','heading','gutter','emphasis'])good(Number.isFinite(raw[k])&&raw[k]>=.5&&raw[k]<=1.85)
 good([0,1,2,3].includes(raw.grid))
 for(const k of ['format','theme','type','grid','base','accent','body','heading','gutter','emphasis','lang'])p[k]=raw[k]
 p.landscape=!!raw.landscape;p.demo=!!raw.demo
 if(raw.frame){
   p.frame=await openFrame(raw.frame,f['figures/design.png'])
   const d=p.frame.info
   good(p.material?.w===d.width&&p.material?.h===d.height&&p.material?.id===d.checks[0].slice(0,16)&&p.landscape===(d.width>d.height)&&p.format==='material')
 }
 const clean=(v,cap=12000)=>{good(typeof v==='string'&&v.length<=cap);return v}
 p.origin=clean(raw.origin);p.notes=clean(raw.notes)
 p.annotations=(Array.isArray(raw.annotations)?raw.annotations:[]).slice(0,25).map(x=>clean(x))
 for(const key of Object.keys(p.text))p.text[key]=clean(raw.text[key])
 for(const key of [...Object.keys(p.text),'logo',...Array.from({length:6},(_,i)=>'fig'+i)]){
   if(raw.titles?.[key])p.titles[key]=clean(raw.titles[key],120)
   if(raw.scales?.[key]){good(raw.scales[key]>=.5&&raw.scales[key]<=2&&Number.isFinite(raw.scales[key]));p.scales[key]=raw.scales[key]}
   if(raw.overrides?.[key]){const a=raw.overrides[key];good(Array.isArray(a)&&a.length===4&&a.every(v=>v>=0&&v<=1&&Number.isFinite(v)));p.overrides[key]=a}
 }
 good(Array.isArray(raw.figures)&&raw.figures.length<=6)
 const load=async(a,i)=>{
   good(f[a.file]&&a.file==='figures/'+i+'.'+a.ext)
   const panel=await loadPanel(new File([f[a.file]],clean(a.name,160)),clean(a.label,180),{source:clean(a.source||'',24000),reading:a.reading})
   good(panel.hash===a.hash&&panel.ext===a.ext,'图像与保存时的校验值不同。','Image checksum mismatch.')
   panel.caption=clean(a.caption);panel.stats=clean(a.stats||'',28000)
   return panel
 }
 for(const [i,a] of raw.figures.entries())p.figures.push(await load(a,i))
 if(raw.logo)p.logo=await load(raw.logo,'logo')
 return p
}
export async function paper2PosterKit(p,m=layoutPoster(p)){
 const main=projectContents(p,m),names=posterFields(),s=p.text
 const inch=x=>+(x/25.4).toFixed(4)
 const in1=inch(m.W),in2=inch(m.H)
 const plan=m.blocks.filter(b=>b.can).map(b=>'• '+(names[b.id]||b.id)+'  '+[b.x,b.y,b.w,b.h].map(v=>(v*m.unit).toFixed(1)).join(' / ')+' mm').join('\n\n')
 const imgs=p.figures.map((a,i)=>String.fromCharCode(i+65)+'. '+a.caption+'  ('+panelMeta(a,i).file+')').join('\n\n')
 const fs=k=>Math.round(m.pt*k)
 main['paper2poster/poster_brief.md']='# '+s.title+'\n\n'+[s.event,s.takeaway,s.results,p.origin,p.notes,...m.issues.map(x=>x.msg)].filter(Boolean).join('\n\n')+'\n\n'+imgs
 main['paper2poster/poster_copy.md']='# '+s.title+'\n\n'+Object.keys(s).filter(k=>s[k]&&k!=='title').map(k=>'## '+(p.titles[k]||names[k])+'\n\n'+s[k]).join('\n\n')+'\n\n'+imgs
 main['paper2poster/poster_layout.md']='# '+m.W+' × '+m.H+' mm\n\nLeft / top / width / height\n\n'+plan
 main['paper2poster/poster.yaml']=[
 '# ResearchLab draft for Paper2Poster 25e36ea. Confirm type sizes in the external render.',
 'main_text_font_size: '+fs(10*p.body),'section_title_font_size: '+fs(13*p.body),'poster_title_font_size: '+fs(30*p.heading),'poster_author_font_size: '+fs(10.5),
 'title_text_color: ['+rgbArray(p.base).join(', ')+']','title_fill_color: null','main_text_color: [24, 47, 59]','main_text_fill_color: null','section_title_vertical_align: "bottom"','section_title_symbol: ""'].join('\n')
 const command='python -m PosterAgent.new_pipeline --poster_path="paper2poster/paper.pdf" --model_name_t=4o --model_name_v=4o --poster_width_inches='+in1+' --poster_height_inches='+in2
 main['paper2poster/poster_runbook.md']=[
   '# Paper2Poster',t('本包保留海报工程、图源和配置。导入的论文 PDF 不随包分发。','This includes editable project files, figures and configuration. The imported PDF is omitted.'),
   'https://github.com/Paper2Poster/Paper2Poster/tree/25e36ea9337d8e96197397d73a2b37538afac213',
   t('如需运行独立的上游工作流，请先阅读官方说明及依赖。把 paper2poster 目录放入其仓库，放入有权处理的 paper.pdf。确认模型可用性、费用、授权范围和数据流向后再使用下方官方参数示例。生成结果和本地预览的版式会有区别。','For the optional external pipeline follow the upstream instructions and copy the paper2poster directory into its repository. Supply an authorised paper.pdf. Verify model availability, costs and permissions before using the example below. The external output uses a different renderer.'),
   '    '+command,
   t('投递前请核对署名、图注、来源、单位、字距、二维码和会议尺寸。项目包可能包含原图元数据，请在分享前审查。','Before submission verify authors, captions, attribution, units, spacing, QR destination and conference dimensions. Review source image metadata before sharing.')
 ].join('\n\n')
 for(const name of Object.keys(main))main[name]=main[name] instanceof Uint8Array?main[name]:utf8(main[name])
 main['SHA256SUMS.txt']=(await Promise.all(Object.entries(main).map(async([k,b])=>await sha(b)+'  '+k))).join('\n')
 return zip(main)
}
