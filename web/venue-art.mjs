import {h,t,asPNG} from './labkit.mjs?v=e268544052fa96'
import {venues} from './venue-rules.mjs?v=e268544052fa96'
import {renderFile} from './figure-layout.mjs?v=e268544052fa96'

const near=v=>Math.round(v*100)/100
const number=(s,unit=1)=>{
 const m=String(s||'').trim().match(/^([+-]?(?:[0-9]*\.)?[0-9]+)(?:[eE]([-+]?\d+))?(px|pt|in|mm|cm|em|%)?$/)
 if(!m)return null
 return +m[1]*10**(+m[2]||0)*({px:1,pt:96/72,in:96,mm:96/25.4,cm:96/2.54,em:unit,'%':unit/100}[m[3]]||1)
}
const stops=(v,a,b)=>Math.max(a,Math.min(b,v))
const transformScale=str=>{
 let ratio=1
 for(const x of (str||'').matchAll(/(matrix|scale)\s*\(([^)]*)\)/g)){
   const v=x[2].trim().split(/[ ,]+/).map(Number)
   if(x[1]==='scale')ratio*=Math.abs(v[1]??v[0])
   else if(v.length===6)ratio*=Math.hypot(v[2],v[3])
 }
 return ratio
}
const value=(el,attr)=>{
 let item=el
 while(item&&!item.hasAttribute(attr))item=item.parentElement
 return item?.getAttribute(attr)
}
const chainScale=node=>{
 let z=1
 for(let p=node;p;p=p.parentElement)z*=transformScale(p.getAttribute('transform'))
 return z
}
const hasText=el=>el.textContent.trim()&&(!el.parentNode.closest('defs,mask,clipPath,symbol,pattern,marker'))
const sameCase=(v,kind)=>kind==='keep'?v:kind==='upper'?v.toUpperCase():v.toLowerCase()
const err=(cn,en)=>{throw Error(t(cn,en))}
export function reframe(panel,config){
 const {id,graphic:opt}=config,v=venues[id],spec=v.fig
 const width=+opt.width,dpi=+opt.dpi
 if(!Number.isFinite(width)||width<35||width>360||![300,350,450,600].includes(dpi))err('请选择 35–360 mm 和有效分辨率。','Choose a width of 35–360 mm and a valid DPI.')
 const [x,y,w,b]=panel.vb
 const height=width*b/w,pt=width*72/(25.4*w),pixelWidth=Math.round(width/25.4*dpi),pixelHeight=Math.round(pixelWidth*b/w)
 const notes=[],changes=[],detail=[],proof=[],anchors=[]
 const add=(cn,en)=>notes.push(t(cn,en))
 const capacity=pixelHeight>16380||pixelWidth>16380||pixelHeight*pixelWidth>42000000||pixelHeight<1
 if(capacity)add('栅格图幅过大或过窄。请改小版面、降低 DPI，或使用 SVG。','Raster dimensions exceed export capacity. Reduce width or DPI, or keep SVG.')
 if(spec.minWidth&&width<spec.minWidth||spec.maxWidth&&width>spec.maxWidth)add('当前图宽不符合所选规则。','Width is outside the selected limits.')
 if(spec.height&&height>spec.height+.005)add('图高超限，请缩减留白或拆分图版。','The figure is too tall. Trim margins or split the plate.')
 if(spec.minDpi>dpi||spec.maxDpi&&spec.maxDpi<dpi)add('当前输出分辨率不在建议范围内。','Selected DPI falls outside the recommended range.')
 if(spec.minPixels&&pixelWidth<spec.minPixels)add('导出的横向像素不足。','Insufficient horizontal pixels for this profile.')
 if(['ncomms','nature'].includes(id)&&!spec.widths.includes(width))add('图宽与参考栏宽不同，请确认最终印刷尺寸。','The width differs from the suggested columns. Check final size.')
 let svg='',native=null,fonts=0,labels=0,strokes=0,small=0,nonstandard=0,unknown=0
 if(panel.url&&panel.raster){
    native=w*25.4/width
    if(native<spec.minDpi-.2)add('原始像素不足。请调小图宽或换用原始高分辨率图。调高输出 DPI 无法增加源图细节。','Insufficient source pixels. Reduce physical width or use a higher-resolution source. Resampling cannot restore detail.')
    if(dpi>native+.5)add('输出包含插值像素，须结合原始有效分辨率判断。','Output contains interpolated pixels. Check the effective source resolution.')
    svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${b}" width="${width}mm" height="${near(height)}mm"><image x="0" y="0" width="${w}" height="${b}" href="${h(panel.url)}"/></svg>`
 }else{
    if(!['Arial','Helvetica','Times New Roman','keep'].includes(opt.font))err('请选择有效的图形字体。','Select a valid font.')
    const doc=new DOMParser().parseFromString(panel.svg,'image/svg+xml'),root=doc.documentElement
    if(root.localName!=='svg'||doc.querySelector('parsererror'))err('矢量图无法解析。','Could not parse the vector figure.')
    root.setAttribute('width',width+'mm');root.setAttribute('height',near(height)+'mm')
    const texts=Array.from(root.querySelectorAll('text,tspan')).filter(hasText),sizes=new Map()
    const possible=texts.filter(el=>el.localName==='text'&&!el.children.length&&/^\(?[a-l]\)?[.]?$/i.test(el.textContent.trim()))
    const sequence=possible.map(e=>e.textContent.trim().toLowerCase().match(/[a-l]/)[0]).join('')
    const panelCandidates=new Set((/^abc/.test(sequence)||sequence==='ab')&&new Set(sequence).size===sequence.length?possible:[])
    const info=texts.map((q)=>{
       const mult=chainScale(q)
       const fs=number(value(q,'font-size'),16)
       const physical=(fs||16)*mult*pt
       const panel=panelCandidates.has(q)&&opt.letter
       return {q,mult,fs,physical,panel}
    })
    for(const {q,mult,fs,physical,panel:isPanel} of info){
       if(!Number.isFinite(mult)||mult<1e-5||mult>1e5){unknown++;continue}
       if(q.localName==='tspan'&&!q.hasAttribute('font-size')&&!q.hasAttribute('font-family'))continue
       if(q.hasAttribute('baseline-shift')||q.localName==='tspan'&&q.hasAttribute('dy')){unknown++;continue}
       if(!fs)unknown++
       const size=isPanel?opt.panel:opt.fit?stops(physical,Number(opt.range[0]),Number(opt.range[1])):physical
       if(!Number.isFinite(size)||size<0.001)continue
       if(isPanel){
          q.textContent=sameCase(q.textContent,opt.case)
          q.setAttribute('font-weight','bold');q.setAttribute('font-style','normal');labels++
       }
       if(opt.font!=='keep'&&!/symbol|wingdings/i.test(value(q,'font-family')||''))q.setAttribute('font-family',opt.font+', Microsoft YaHei, sans-serif')
       if(isPanel||opt.fit){
          const z=+(size/(pt*mult)).toPrecision(6)
          if(z>0&&z<5000)q.setAttribute('font-size',String(z))
          else{unknown++;continue}
       }
       if(Math.abs(size-physical)>.02)fonts++
       if(!isPanel&&(size<spec.font[0]-.02||size>spec.font[1]+.02))nonstandard++
       if(fonts<=260&&Math.abs(size-physical)>.02)detail.push([q.textContent.slice(0,110),near(physical),near(size)])
       anchors.push({value:q.textContent,x:q.getAttribute('x'),y:q.getAttribute('y'),size:near(size)})
       sizes.set(q,near(size))
    }
    if(spec.minStroke){
      const lines=Array.from(root.querySelectorAll('line,path,polyline,circle,ellipse,rect,polygon'))
      for(const el of lines){
        const stroke=value(el,'stroke')
        if(!stroke||stroke==='none'||el.closest('clipPath,defs,pattern,mask,marker')||el.hasAttribute('vector-effect'))continue
        const thick=number(value(el,'stroke-width')||'1')
        const scale=pt*chainScale(el)
        if(!thick||!(scale>0&&scale<5000)||thick*scale>=spec.minStroke-.001)continue
        if(opt.stroke){el.setAttribute('stroke-width',String(+(spec.minStroke/scale).toPrecision(6)));strokes++}
        else small++
      }
    }
    if(nonstandard)add('仍有文字字号超出模板建议范围。','Some text remains outside the target type-size range.')
    if(small)add('部分线条细于 1 pt。可在高级设置中统一细线，注意核对数据编码。','Some strokes are below 1 pt. You can adjust them in advanced settings. Check any widths encoding data.')
    if(unknown)add('部分文字的变换、相对单位或上下标无法精确估计。请按实际尺寸检查。','Some transforms, relative sizes or subscripts need inspection at the final size.')
    if(root.querySelector('image'))add('含嵌入位图。请核对各子图的原始像素及有效分辨率。','Contains embedded raster images. Check each original and its effective resolution.')
    if(!texts.length)add('未检测到可编辑文字。轮廓和像素中的字不会重排。','No editable text. Outlined and rasterised labels cannot be restyled.')
    if(labels)changes.push(t('分面字母','Panel letters')+' × '+labels)
    if(fonts)changes.push(t('重设字号','Text sizes adjusted')+' × '+fonts)
    if(strokes)changes.push(t('调整线宽','Stroke widths')+' × '+strokes)
    if(fonts||labels||strokes||opt.font!=='keep')proof.push(t('留意文字碰撞、上下标和分面位置，确认线宽没有改变数据含义。','Check overlap, scripts, panel letters and any line widths encoding data.'))
    const values=[...sizes.values()]
    if(values.length)changes.unshift(near(Math.min(...values))+'–'+near(Math.max(...values))+' pt')
    svg=new XMLSerializer().serializeToString(root)
 }
 const physical={width_mm:width,height_mm:height,dpi,pixels:[pixelWidth,pixelHeight]}
 return {svg,physical,capacity,native,notes,changes,proof,detail,anchors,fonts,labels,strokes,id}
}
export async function exportPlate(plate,ext){
 if(plate.capacity&&ext!=='svg')err('图幅不适合位图导出。请降低分辨率或缩小宽度。','Reduce resolution or width before raster export.')
 if(ext==='svg')return new Blob([plate.svg],{type:'image/svg+xml;charset=utf-8'})
 if(ext==='png')return new Blob([await asPNG(plate.svg,plate.physical.pixels[0])],{type:'image/png'})
 if(ext==='pdf')return renderFile(plate,'pdf')
 if(ext!=='tiff')err('不支持的图形格式。','Unsupported format.')
 const blob=await asPNG(plate.svg,plate.physical.pixels[0])
 const bitmap=await createImageBitmap(blob instanceof Blob?blob:new Blob([blob],{type:'image/png'}))
 const c=document.createElement('canvas')
 c.width=bitmap.width;c.height=bitmap.height
 const ctx=c.getContext('2d')
 ctx.drawImage(bitmap,0,0);bitmap.close()
 const {rgbTIFF}=await import('./figure-layout.mjs?v=e268544052fa96')
 const data=rgbTIFF(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height,plate.physical.dpi)
 c.width=0;c.height=0
 return new Blob([await compressTIFF(data)],{type:'image/tiff'})
}

// Input is the single-strip little-endian RGB TIFF produced by figure-layout.
// TIFF tag 8 is Adobe Deflate. Keep raw pixels if compression is unavailable.
export async function compressTIFF(bytes){
 if(typeof CompressionStream==='undefined')return bytes
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),tags=new Map()
 for(let i=0;i<v.getUint16(8,true);i++){const k=10+12*i;tags.set(v.getUint16(k,true),k+8)}
 const start=v.getUint32(tags.get(273),true)
 const input=new Blob([bytes.subarray(start)]).stream().pipeThrough(new CompressionStream('deflate'))
 const data=new Uint8Array(await new Response(input).arrayBuffer())
 if(start+data.length>=bytes.length)return bytes
 const result=new Uint8Array(start+data.length),view=new DataView(result.buffer)
 result.set(bytes.subarray(0,start));result.set(data,start)
 view.setUint16(tags.get(259),8,true)
 view.setUint32(tags.get(279),data.length,true)
 return result
}
