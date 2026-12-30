import {t,h,n,palette,svgFrame,svgText,sha,zip,utf8,asPNG,slug} from './labkit.mjs?v=8810d9f55925a3'
import {loadPanel,rekey} from './figure-files.mjs?v=8810d9f55925a3'
import {strFromU8} from './vendor/research.mjs'
const PT=72/25.4,UNIT=2*PT
const num=n=>+n.toFixed(4)
const SIZE=1024*1024
export const figurePresets=()=>[
 ['nature1','Nature · '+t('单栏','Single')+' 89 mm',89,170,8,'lower',600],
 ['nature2','Nature · '+t('双栏','Double')+' 183 mm',183,170,8,'lower',600],
 ['nature15','Nature · '+t('一栏半','1½ columns')+' 128 mm',128,170,8,'lower',600],
 ['extended','Extended Data · 180 mm',180,170,8,'lower',600],
 ['plos','PLOS · 190.5 mm',190.5,222.25,12,'upper',300],
 ['free',t('自定义幅面','Custom frame'),183,170,8,'lower',600]
]
export const designs=()=>[
 ['auto',t('自适应','Adaptive'),[1,2]],['pairs',t('双列','Two columns'),[2,2]],
 ['wide',t('首图通栏','Lead panel'),[1,2,2]],['tail',t('末图通栏','Wide final'),[2,1]],
 ['tri',t('三列','Three columns'),[3,3]],['stack',t('纵向','Stacked'),[1,1,1]],
 ['flex',t('逐行设置','Custom rows'),[3,1,2]]
]
const check=(cond,zh,en)=>{if(!cond)throw Error(t(zh,en))}
const text=(s,l=1800)=>typeof s==='string'?s.slice(0,l):''
const hex=/^#[0-9a-f]{6}$/i
export function preset(key){
 const [preset,,width,height,point,letters,dpi]=figurePresets().find(a=>a[0]===key)||figurePresets()[1]
 return {preset,width,height,point,letters,dpi}
}
export const blank=()=>({...preset('nature2'),panels:[],space:3,layout:'auto',custom:'1,2',proportional:false,labels:false,title:'',claim:'',note:'',demo:false})
export const clone=p=>({...p,panels:p.panels.map(a=>({...a,map:{...a.map}}))})
export const definePanel=p=>({...p,letter:'',scale:100,typeScale:100,align:'center',map:{},caption:p.caption||'',source:p.source||'',stats:p.stats||'',label:p.label||'',data:p.data||'',info:scan(p)})
export const letterAt=(p,i)=>p.letters==='off'?'':(p.panels[i].letter||String.fromCharCode(i+(p.letters==='lower'?97:65)))
export function validate(p){
 check(p.panels.length<=12&&p.panels.reduce((s,x)=>s+x.bytes.length+(x.data||'').length,0)<=80*SIZE,'每次最多 12 张图，源图与数据共 80 MB。','Use up to 12 panels with at most 80 MB of images and data.')
 const is=(x,lo,hi)=>typeof x==='number'&&x>=lo&&x<=hi
 check(is(p.width,60,250)&&is(p.height,35,320)&&is(p.point,5,18)&&is(p.space,1,10)&&[300,450,600].includes(p.dpi)&&['off','lower','upper'].includes(p.letters)&&typeof p.labels==='boolean'&&typeof p.proportional==='boolean','请核对尺寸、分隔和字号范围。','Check dimensions, spacing and type sizes.')
 check(designs().some(x=>x[0]===p.layout)&&figurePresets().some(x=>x[0]===p.preset),'模板名称无效。','Invalid figure preset.')
 for(const a of p.panels){
    check(['start','center','end'].includes(a.align)&&is(a.scale,45,100)&&is(a.typeScale,35,200)&&typeof a.letter==='string'&&a.letter.length<=5&&Object.entries(a.map).every(([k,v])=>hex.test(k)&&hex.test(v)),'请核对标签、缩放和颜色。','Check letters, scale and colours.')
 }
 return true
}
// Typography is measured at final physical size. Unknown transforms/units are never scored as a pass.
function scan(a){
 const result={colours:[],fonts:[],unknown:false}
 if(!a.svg)return result
 const xml=new DOMParser().parseFromString(a.svg,'image/svg+xml')
 const colours=new Map()
 for(const el of xml.querySelectorAll('[fill],[stroke]'))for(const prop of ['fill','stroke']){
    const k=el.getAttribute(prop)?.toUpperCase()
    if(!k||!hex.test(k))continue
    const rgb=k.slice(1).match(/../g).map(s=>parseInt(s,16))
    if(Math.max(...rgb)-Math.min(...rgb)<27||Math.max(...rgb)>245&&Math.min(...rgb)>197)continue
    colours.set(k,(colours.get(k)||0)+1)
 }
 result.colours=[...colours].sort((a,b)=>b[1]-a[1]).slice(0,12).map(x=>x[0])
 result.count=colours.size
 const fonts=new Set()
 for(const el of xml.querySelectorAll('text,tspan')){
    if(!el.textContent.trim())continue
    let sz=null,sc=1
    for(let k=el;k?.getAttribute;k=k.parentElement){
       if(!sz&&k.hasAttribute('font-size')){
          const m=/^([\d.]+)(px|pt)?$/i.exec(k.getAttribute('font-size'))
          if(!m){result.unknown=true;break}
          sz=+m[1]*(m[2]==='pt'?96/72:1)
       }
       const tr=k.getAttribute('transform')||''
       if(/matrix|skew/.test(tr))result.unknown=true
       for(const m of tr.matchAll(/scale\(\s*([-.0-9]+)(?:[,\s]+([-.0-9]+))?/g))sc*=Math.min(Math.abs(m[1]),Math.abs(m[2]??m[1]))
       if(k!==xml.documentElement&&k.localName==='svg')result.unknown=true
    }
    if(sz>0&&sc>0)fonts.add(sz*sc);else result.unknown=true
 }
 result.fonts=Array.from(fonts).sort((a,b)=>a-b)
 return result
}
export function panelRows(p){
 const N=p.panels.length,kind=p.layout
 if(!N)return []
 if(kind==='flex'){
    const r=p.custom.trim().split(/[,，\s+/]+/).map(Number)
    check(r.every(x=>Number.isInteger(x)&&x>=1&&x<=4)&&r.reduce((a,b)=>a+b,0)===N,'逐行填入 1 到 4，合计应与图数相同。','Enter 1 to 4 panels per row. The sum must match the panel count.')
    return r
 }
 let cols=kind==='tri'?3:kind==='stack'?1:2
 const ar=i=>p.panels[i].vb[2]/p.panels[i].vb[3]
 if(kind==='auto'){
    cols=N>=7?3:2
    if(N===2&&ar(0)>=1.88&&ar(1)>=1.88)cols=1
    if(N===3&&[0,1,2].every(i=>ar(i)<.95))cols=3
 }
 const rows=[]
 let left=N
 if(kind==='wide'||(kind==='auto'&&left%cols===1&&ar(0)>=ar(N-1))){
    rows.push(1);left--
 }
 if(kind==='tail'&&left%cols===0&&left>1){rows.push(1);left--}
 while(left){rows.push(Math.min(cols,left));left-=rows.at(-1)}
 return rows
}
function arrange(p,groups){
 const gap=p.space*UNIT,top=(p.labels||p.letters!=='off')?p.point*2+6:0,W=p.width*UNIT,H=p.height*UNIT
 const free=H-(groups.length-1)*gap-top*groups.length
 check(free>7*groups.length,'高度不足，请减少行数或增大画布。','Increase canvas height or reduce rows.')
 let pos=0
 const rows=groups.map(k=>{
    const aa=p.panels.slice(pos,pos+k)
    const ratios=aa.map(q=>q.vb[2]/q.vb[3])
    const weights=p.proportional?ratios:aa.map(()=>1)
    const denom=weights.reduce((s,x)=>s+x)
    const row=aa.map((a,i)=>{const w=(W-(k-1)*gap)*weights[i]/denom;return {a,i:pos++,w,h:w/ratios[i]}})
    return {row,height:Math.max(...row.map(o=>o.h))}
 })
 const shrink=Math.min(1,free/rows.reduce((s,u)=>s+u.height,0))
 let y=0,boxes=[]
 for(const {row,height} of rows){
    let x=0
    const h=height*shrink
    for(const item of row){
       const {a,i,w}=item,scale=Math.min(1,h/item.h)*a.scale/100,ww=w*scale,hh=item.h*scale
       boxes.push({i,a,x,y,w,h:h+top,tx:x+(w-ww)/2,ty:y+top+(h-hh)*({start:0,center:.5,end:1}[a.align]),ww,hh,top})
       x+=w+gap
    }
    y+=h+gap+top
 }
 return {W,H:Math.max(1,y-gap),boxes,shrink}
}
const measurements=(a,ww)=>a.info.fonts.map(v=>v*a.typeScale/100*ww/(2*a.vb[2]))
const len=s=>Array.from(s).reduce((a,c)=>a+(c.codePointAt(0)>256?1:.56),0)
function letterTitle(p,b){
 const letter=letterAt(p,b.i),label=p.labels?b.a.label:'',size=Math.min(14,p.point*1.8)
 const start=letter?Math.max(21,(len(letter)+.45)*p.point*2):0
 let short=label
 while(short&&(len(short)+.6)*size>b.w-start)short=short.slice(0,-1)
 if(short!==label&&short)short+='…'
 return {letter,label,short,size,start}
}
const recolour=(svg,map)=>Object.keys(map).length?svg.replace(/\b(fill|stroke)="(#[0-9a-f]{6})"/gi,(v,k,c)=>map[c.toUpperCase()]?k+'="'+map[c.toUpperCase()]+'"':v):svg
function sizeType(s,factor){
 if(factor===100)return s
 return s.replace(/(\sfont-size=")([\d.]+)(px|pt)?"/gi,(v,k,x,u)=>k+num(+x*factor/100)+(u||'')+'"')
}
function art(p,b){
 const {a,tx,ty,ww,hh,i}=b
 const {letter,short,size,start}=letterTitle(p,b)
 const box=`x="${num(tx)}" y="${num(ty)}" width="${num(ww)}" height="${num(hh)}"`
 const image=a.svg?rekey(sizeType(recolour(a.svg,a.map),a.typeScale),i).replace(/<svg\b/,`<svg ${box}`):`<image ${box} href="${a.url}" preserveAspectRatio="xMidYMid meet"/>`
 const head=letter?svgText(num(b.x),num(b.y+p.point*2),letter,p.point*2,'start','font-weight="700" fill="#15171b"'):''
 const title=short?svgText(num(b.x+start),num(b.y+p.point*2),short,num(size),'start','fill="#1f283d"'):''
 return `<g id="panel-${i+1}"><title>${h(a.label)}</title>${head}${title}${image}</g>`
}
export function compose(p){
 validate(p)
 if(!p.panels.length)return null
 const rows=panelRows(p),layout=arrange(p,rows),{W,H,boxes}=layout,seen=new Set(),audit=[],issues=[]
 const physical={width_mm:p.width,height_mm:num(H/UNIT),dpi:p.dpi,pixels:[Math.round(p.width/25.4*p.dpi),Math.round(H/UNIT/25.4*p.dpi)]}
 const nature=p.preset.startsWith('nature')||p.preset==='extended'
 if(nature&&(p.point!==8||p.letters!=='lower')&&p.panels.length>1)issues.push(t('多面板的推荐标号是 8 pt 粗体小写字母。','For multiple panels use bold 8 pt lowercase letters.'))
 if(!p.claim.trim())issues.push(t('还未写明组图要回答的研究问题或结论。','Add the central question or claim.'))
 if(!p.note.trim())issues.push(t('请补充实验单位、统计方法、误差线和重复次数等适用信息。','Describe statistical units, tests, error bars and replication as applicable.'))
 if(physical.pixels[0]*physical.pixels[1]>42000000)issues.push(t('此分辨率超过本机导出上限。请降低像素密度或选 SVG。','Raster export too large. Lower the resolution or use SVG.'))
 const caption=[p.title,p.claim]
 for(const b of boxes){
    const {a,ww,hh,i}=b,{letter,short,label}=letterTitle(p,b)
    const fonts=measurements(a,ww),ppi=!a.svg?a.vb[2]*72*2/ww:null
    const flags=[]
    if(!a.source.trim())flags.push(t('缺来源','Missing source'))
    if(!a.caption.trim())flags.push(t('缺图注','Missing caption'))
    if(!a.stats.trim()&&!a.data)flags.push(t('待补证据','Evidence pending'))
    if(ppi&&ppi<299.5)flags.push(t('源图不足 300 ppi','Source below 300 ppi'))
    if(a.raster&&a.svg)flags.push(t('含位图，手查分辨率','Check embedded bitmap resolution'))
    if(!a.text)flags.push(t('图内无可编辑文字','No editable text in panel'))
    if(a.info.unknown)flags.push(t('手查文字变换','Check text transforms'))
    if(fonts.length&&nature&&(fonts[0]<4.98||fonts.at(-1)>7.1))flags.push(t('核对 5–7 pt 文字及标题','Review 5–7 pt type and titles'))
    if(short!==label)flags.push(t('小标题过长','Heading truncated'))
    if(nature&&letter&&letter!==String.fromCharCode(97+i))flags.push(t('检查标号顺序','Review panel sequence'))
    if(letter&&seen.has(letter))flags.push(t('重复标号','Duplicate letter'))
    if(letter&&len(letter)*2*p.point>b.w)flags.push(t('标号过宽','Label too wide'))
    if(p.panels.some((q,j)=>j<i&&q.hash===a.hash))flags.push(t('源图重复','Repeated source'))
    if(Object.keys(a.map).length)flags.push(t('配色已改，请与图例核对','Recoloured — check legend'))
    seen.add(letter)
    const tag=letter||String(i+1)
    const item={tag,panel:a.label,source:a.source,origin_sha256:a.hash,place_mm:[b.tx,b.ty,ww,hh].map(x=>num(x/UNIT)),source_ppi:ppi?num(ppi):null,type_points:fonts.length?[num(fonts[0]),num(fonts.at(-1))]:null,raster:a.raster,editable:a.text,flags}
    audit.push(item)
    caption.push([tag+'. '+a.label,a.caption,a.stats].filter(Boolean).join(' '))
 }
 caption.push(p.note)
 const svg=svgFrame(boxes.map(b=>art(p,b)).join(''),num(W),num(H),p.title||p.claim||'Figure',p.width)
 return {...layout,rows,svg,issues,audit,physical,caption:caption.filter(x=>x?.trim()).join('\n\n')}
}
import {safeReading,publishText} from './publishing-reading.mjs?v=8810d9f55925a3'
export async function editPack(p,plate=compose(p),sources=true){
 const {panels,...settings}=p,files={},manifest={format:'ResearchLab.figure',version:1,settings,items:[]}
 for(const [i,a] of panels.entries()){
    const source='assets/'+(i+1)+'.'+a.ext
    const {letter,scale,typeScale,align,map,label,source:ref,stats,caption,name}=a
    files[source]=a.bytes
    const entry={reading:safeReading(a.reading),letter,scale,typeScale,align,map,label,ref,stats,caption,name,sha256:await sha(a.bytes),file:source}
    if(sources&&a.data){
       const ext=/^[\s\ufeff]*[\[{]/.test(a.data)?'json':/[\t,]/.test(a.data)?'csv':'txt'
       const key='data/'+(i+1)+'.'+ext
       files[key]=utf8(a.data)
       entry.dataFile=key;entry.dataHash=await sha(files[key])
    }
    manifest.items.push(entry)
 }
 files['figure.json']=JSON.stringify(manifest,null,2)
 files['caption.txt']=plate.caption
 files['figure-reading.txt']=publishText(panels,panels.map((a,i)=>letterAt(p,i)||i+1))
 files['figure.svg']=plate.svg
 files['audit.json']=JSON.stringify({physical:plate.physical,notes:plate.issues,panels:plate.audit,rows:plate.rows,sha256:await sha(plate.svg),references:['https://www.nature.com/nature/for-authors/final-submission','https://research-figure-guide.nature.com/figures/extended-data-formatting-guidelines/','https://journals.plos.org/plosone/s/figures']},null,2)
 files['README.txt']=t('在研析 → 科研组图中导入本 ZIP 即可继续编辑。原始图保留源文件，figure.svg 为经清理和重排的输出。核对数据与图例，移除身份信息后再共享。每个面板下的像素密度按实际放置尺寸估计。请人工检查子图内嵌的位图与可读性。','Import the ZIP in ResearchLab → Figure studio to continue. Source assets are retained. figure.svg is a sanitised layout. Reconcile data and legends and remove identifiers before sharing. Density refers to the placed size. Manually inspect embedded bitmaps and legibility.')
 return zip(files)
}
export async function readFigure(bytes){
 const {readZip}=await import('./poster-export.mjs?v=8810d9f55925a3')
 const files=readZip(bytes,{limit:175*SIZE,max:25,allow:s=>s==='figure.json'||/^(assets\/\d{1,2}\.(?:svg|png|jpeg)|data\/\d{1,2}\.(?:csv|json|txt))$/.test(s)})
 const valid=x=>check(x,'工程结构、文件或校验值无效。','Invalid project, asset or checksum.')
 valid(files['figure.json']?.length<2*SIZE)
 const obj=JSON.parse(strFromU8(files['figure.json']))
 valid(obj.format==='ResearchLab.figure'&&obj.version===1&&Array.isArray(obj.items)&&obj.items.length&&obj.items.length<=12)
 const p=blank(),s=obj.settings
 for(const k of Object.keys(p))if(!['demo','panels'].includes(k))p[k]=typeof p[k]==='string'?text(s[k],5000):s[k]
 valid(typeof s.demo==='boolean')
 p.demo=s.demo
 for(const [i,a] of obj.items.entries()){
    const b=files[a.file]
    valid(typeof a.file==='string'&&a.file.startsWith('assets/'+(i+1)+'.')&&b&&await sha(b)===a.sha256)
    const panel=definePanel(await loadPanel(new File([b],text(a.name,128)),text(a.label,145),{source:text(a.ref),reading:a.reading}))
    if(a.dataFile){
       const bytes=files[a.dataFile]
       valid(typeof a.dataFile==='string'&&a.dataFile.startsWith('data/'+(i+1)+'.')&&bytes&&bytes.byteLength<=24*SIZE&&await sha(bytes)===a.dataHash)
       panel.data=strFromU8(bytes)
    }
    valid(a.map&&typeof a.map==='object'&&!Array.isArray(a.map)&&Object.keys(a.map).length<=24)
    Object.assign(panel,{letter:text(a.letter,5),scale:a.scale,typeScale:a.typeScale??100,align:a.align,map:{...a.map},stats:text(a.stats,4000),caption:text(a.caption,4000),label:text(a.label,145)})
    p.panels.push(panel)
 }
 validate(p);compose(p)
 return p
}
// Baseline TIFF, little endian, one RGB strip at 8 bits/channel. Store actual X/Y resolution.
export function rgbTIFF(data,w,h,dpi){
 const off=8+2+12*13+4,pixels=off+6+16,bytes=w*h*3
 check(w*h<=42000000&&w*h>0&&data.length===w*h*4,'画布像素无效。','Invalid canvas.')
 const b=new Uint8Array(pixels+bytes),v=new DataView(b.buffer)
 const short=(i,x)=>v.setUint16(i,x,true),long=(i,x)=>v.setUint32(i,x,true)
 b[0]=b[1]=73;short(2,42);long(4,8);short(8,13)
 ;[[256,4,w],[257,4,h],[258,3,off,3],[259,3,1],[262,3,2],[273,4,pixels],[277,3,3],[278,4,h],[279,4,bytes],[282,5,off+6],[283,5,off+14],[284,3,1],[296,3,2]].forEach(([tag,fmt,val,count=1],i)=>{
   const k=10+12*i
   short(k,tag);short(k+2,fmt);long(k+4,count);long(k+8,val)
 })
 short(off,8);short(off+2,8);short(off+4,8)
 for(const x of [off+6,off+14]){long(x,dpi);long(x+4,1)}
 for(let i=0,j=pixels;i<data.length;i+=4){b[j++]=data[i];b[j++]=data[i+1];b[j++]=data[i+2]}
 return b
}
export async function renderFile(plate,format){
 if(format==='svg')return new Blob([plate.svg],{type:'image/svg+xml;charset=utf-8'})
 const {width_mm:width,height_mm:height,dpi,pixels}=plate.physical
 const blob=await asPNG(plate.svg,pixels[0])
 if(format==='png')return blob
 if(format==='tiff'){
    const bitmap=await createImageBitmap(blob),c=document.createElement('canvas')
    c.width=bitmap.width;c.height=bitmap.height
    const ctx=c.getContext('2d')
    ctx.drawImage(bitmap,0,0);bitmap.close()
    const out=rgbTIFF(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height,dpi)
    c.width=0;c.height=0
    return new Blob([out],{type:'image/tiff'})
 }
 const {PDFDocument}=await import('./vendor/papers.mjs'),doc=await PDFDocument.create()
 const img=await doc.embedPng(await blob.arrayBuffer())
 const page=doc.addPage([width*PT,height*PT])
 page.drawImage(img,{x:0,y:0,width:page.getWidth(),height:page.getHeight()})
 doc.setTitle('ResearchLab | Figure proof');doc.setSubject('Raster proof. Use the accompanying SVG for vector editing.')
 return new Blob([await doc.save()],{type:'application/pdf'})
}
