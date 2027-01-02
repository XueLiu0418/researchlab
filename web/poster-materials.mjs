/* Local, design-only PPTX import. Relationships are resolved inside this ZIP.
   No slide text, filenames, pixels, OLE objects or external references enter the style pack. */
import {t,sha} from './labkit.mjs?v=e0e05098b7eaa4'
import {xmlMap,first,tags} from './sheet-in.mjs?v=e0e05098b7eaa4'
import {unzipSync} from './vendor/research.mjs'
const must=(q,a,b)=>{if(!q)throw Error(t(a,b))}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const color=x=>typeof x==='string'&&/^#[\da-f]{6}$/i.test(x)
const unit=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b
const sum=a=>a.reduce((s,n)=>s+n,0)
const hex=a=>'#'+a.map(x=>clamp(Math.round(x),0,255).toString(16).padStart(2,'0')).join('')
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
const luma=c=>sum(rgb(c).map((x,i)=>[.2126,.7152,.0722][i]*(x<10.315?x/3294.6:((x/255+.055)/1.055)**2.4)))
const difference=(a,b)=>Math.hypot(...rgb(a).map((x,i)=>x-rgb(b)[i]))
const printInk=c=>{
  let a=rgb(c)
  for(let i=0;i<14&&luma(hex(a))>.16;i++)a=a.map(x=>x*.93)
  return hex(a)
}
const sat=c=>Math.max(...rgb(c))-Math.min(...rgb(c))
const rounded=x=>Math.round(x*10000)/10000
const child=(n,local)=>[...n?.children||[]].find(x=>x.localName===local)
const attr=(n,k,other=0)=>n?.hasAttribute(k)?Number(n.getAttribute(k)):other

const names={
 trial:['藏蓝三栏','Navy · 3 columns'],plates:['深蓝单栏','Blue · 1 column'],humanities:['梅紫双栏','Plum · 2 columns'],evidence:['蓝橙双栏','Blue & orange · 2 columns']
}
export const materialLabel=m=>names[m.id]?t(...names[m.id]):t('自定义'+m.cols.length+'栏','Custom · '+m.cols.length+' columns')+' · '+t('第 '+m.page+' 页','slide '+m.page)
function validate(o){
 const ensure=val=>must(val,'版式包内容无效，请重新导入原 PPTX。','Invalid style pack. Reimport the original PPTX.')
 ensure(o&&typeof o==='object'&&typeof o.id==='string'&&(Object.hasOwn(names,o.id)||/^[0-9a-f]{16}$/.test(o.id)))
 ensure(Number.isInteger(o.page)&&unit(o.page,1,2000))
 ensure(unit(o.w,160,1420)&&unit(o.h,160,1420)&&Math.max(o.w/o.h,o.h/o.w)<=2.1)
 ensure(color(o.base)&&color(o.accent)&&['band','line','spine'].includes(o.header)&&['sans','serif'].includes(o.type))
 ensure(Array.isArray(o.cols)&&unit(o.cols.length,1,3)&&o.cols.every(n=>unit(n,.18,1))&&Math.abs(sum(o.cols)-1)<.002)
 ensure(unit(o.head,.166,.25)&&unit(o.gutter,.72,1.3)&&unit(o.body,.82,1.15))
 const {id,page,w,h,header,type,head,body,gutter}=o
 return {id,page,w,h,base:printInk(o.base),accent:printInk(o.accent),type,header,cols:o.cols.map(rounded),head,body,gutter,section:!!o.section,quiet:!!o.quiet,scaled:!!o.scaled}
}
export const verifyMaterial=validate
export const presets=[
 ['trial',1189,841,'#152e59','#9b3e34','band','sans',[.25,.48,.27],true,.209],
 ['plates',841,1189,'#2d3865','#4658a5','line','sans',[1],false,.177],
 ['humanities',914.4,1219.2,'#492a45','#9c4c24','spine','serif',[.395,.605],false,.177],
 ['evidence',841,594,'#173758','#a64920','line','sans',[.32,.68],true,.223]
].map(([id,w,h,base,accent,header,type,cols,section,head])=>validate({id,page:1,w,h,base,accent,header,type,cols,section,head,body:.94,gutter:.88}))
const packType='ResearchLab.PosterStyles'
export const materialPack=items=>JSON.stringify({format:packType,version:1,styles:items.map(validate)},null,2)
export function readMaterialPack(input){
 let o
 try{o=JSON.parse(input)}catch{}
 must(o?.version===1&&o.format===packType&&Array.isArray(o.styles)&&unit(o.styles.length,1,64),'请选择 ResearchLab 海报版式包。','Choose a ResearchLab poster style pack.')
 return o.styles.map(validate)
}
export function applyMaterial(p,item){
 const m=validate(item)
 delete p.frame
 Object.assign(p,{material:m,theme:0,format:'material',landscape:m.w>=m.h,base:m.base,accent:m.accent,type:m.type,body:m.body,heading:1,gutter:m.gutter,emphasis:1,grid:0,overrides:{},scales:{}})
 return p
}
function resolve(folder,target){
 if(!target||/[\\:?#%\x00]/.test(target))return ''
 const parts=target.startsWith('/')?[]:folder.split('/')
 for(const x of target.split('/')){
   if(!x||x==='.')continue
   if(x==='..'){if(parts.length<2)return '';parts.pop()}
   else parts.push(x)
 }
 return parts.join('/')
}
const rels=(get,file)=>{
  const b=file.split('/'),name=b.pop(),key=[...b,'_rels',name+'.rels'].join('/')
  if(!get.has(key))return []
  return tags(get(key),'Relationship').filter(x=>x.getAttribute('TargetMode')!=='External').map(n=>({id:n.getAttribute('Id'),target:resolve(b.join('/'),n.getAttribute('Target')),type:n.getAttribute('Type')?.split('/').at(-1)})).filter(q=>q.target&&get.has(q.target))
}
function resolveColor(fill,pal){
 if(!fill)return ''
 const key=fill.localName.endsWith('Clr')?fill:[...fill.children].find(n=>n.localName.endsWith('Clr'))
 if(!key||attr(child(key,'alpha'),'val',100000)<14000)return ''
 const v=key.getAttribute('val'),raw=key.localName==='schemeClr'?pal[v]:key.localName==='sysClr'?'#'+key.getAttribute('lastClr'):'#'+v
 if(!color(raw))return ''
 const k=attr(child(key,'lumMod'),'val',100000)/1e5,a=attr(child(key,'lumOff'),'val')/1e5
 return hex(rgb(raw).map(x=>x*k+a*255))
}
function palette(doc){
 const colors=Object.create(null)
 const scheme=first(doc,'clrScheme')
 for(const q of scheme?.children||[]){let hex=resolveColor(q,colors);if(hex)colors[q.localName]=hex}
 colors.tx1=colors.dk1;colors.tx2=colors.dk2;colors.bg1=colors.lt1;colors.bg2=colors.lt2
 return colors
}
function geometry(doc,W,H,pal){
 const items=[]
 const walk=(tree,map,level)=>{
   if(!tree||level>10)return
   for(const el of tree.children){
     if(!['sp','graphicFrame','pic','grpSp','cxnSp'].includes(el.localName))continue
     const group=el.localName==='grpSp',prop=child(el,group?'grpSpPr':'spPr'),xf=child(prop,'xfrm')||child(el,'xfrm')
     const off=child(xf,'off'),ext=child(xf,'ext')
     if(!off||!ext)continue
     const x=map.x+map.sx*attr(off,'x'),y=map.y+map.sy*attr(off,'y'),w=map.sx*attr(ext,'cx'),h=map.sy*attr(ext,'cy')
     if(!Number.isFinite(x+y+w+h)||!(w>0&&h>0&&w<1.9&&h<1.9))continue
     if(group){
       const o=child(xf,'chOff'),e=child(xf,'chExt')
       const sx=w/attr(e,'cx'),sy=h/attr(e,'cy')
       if(Number.isFinite(sx+sy))walk(el,{x:x-sx*attr(o,'x'),y:y-sy*attr(o,'y'),sx,sy},level+1)
       continue
     }
     const fill=resolveColor(child(prop,'solidFill'),pal)||resolveColor(first(el,'fillRef'),pal)
     const txt=tags(el,'t').some(q=>q.textContent.trim()),isVisual=['pic','graphicFrame'].includes(el.localName)
     const style=first(el,'rPr')||first(el,'defRPr')
     const points=attr(style,'sz')/100
     const family=first(el,'latin')?.getAttribute('typeface')||first(el,'ea')?.getAttribute('typeface')||''
     const serif=/(times|garamond|georgia|baskerville|serif|cambria|宋体|simsun|sung|明朝)/i.test(family)&&!/sans/i.test(family)
     const paint=resolveColor(first(style,'solidFill'),pal)
     items.push({x,y,w,h,fill,paint,txt,isVisual,points,serif})
     must(items.length<4200,'单页对象过多。','Too many objects on one slide.')
   }
 }
 walk(first(doc,'spTree'),{x:0,y:0,sx:1/W,sy:1/H},0)
 return items
}
function tracks(items,ratio){
  const boxes=items.filter(q=>q.y>.115&&q.y<.9&&q.x>=-.01&&q.x+q.w<1.02&&q.w>=.135&&q.w<.72&&(q.txt||q.isVisual||q.fill&&q.h>.02))
  const clusters=[]
  for(const x of boxes.sort((a,b)=>a.x-b.x)){
    const weight=x.w*(.055+Math.min(.24,x.h))*(x.txt||x.isVisual?1:.72)
    const a=clusters.find(c=>Math.abs(c.x-x.x)<.039)
    if(a){a.x=(a.x*a.weight+x.x*weight)/(a.weight+weight);a.width=Math.max(a.width,x.w);a.weight+=weight;a.n++}
    else clusters.push({x:x.x,width:x.w,weight,n:1})
  }
  let sets=[]
  for(const a of clusters.sort((a,b)=>b.weight-a.weight)){
    if(a.weight<.012||sets.some(q=>Math.abs(q.x-a.x)<.18))continue
    sets.push(a)
    if(sets.length>=3)break
  }
  sets.sort((a,b)=>a.x-b.x)
  const def=ratio>1.13?[.32,.68]:[1]
  if(sets.length<2||sets[0].x>.16||sets.at(-1).x+sets.at(-1).width<.72)return {cols:def,gutter:1,quiet:true}
  let edges=[sets[0].x,...sets.slice(1).map(q=>q.x),Math.min(.995,sets.at(-1).x+sets.at(-1).width)]
  const gaps=sets.slice(0,-1).map((q,i)=>Math.max(0,edges[i+1]-q.x-q.width))
  const dx=sum(gaps)/gaps.length
  let widths=edges.slice(1).map((v,i)=>Math.max(.185,v-edges[i]-(i===sets.length-1?0:dx)))
  const total=sum(widths)
  widths=widths.map(n=>rounded(n/total))
  if(widths.some(n=>n<.18))return {cols:def,gutter:1,quiet:true}
  return {cols:widths,gutter:rounded(clamp((dx||.02)*42,.72,1.3)),quiet:false}
}
function describe(items,pal,W,H,id,page){
 const score=new Map()
 const add=(c,w)=>{if(color(c)&&sat(c)>=15&&luma(c)<.84)score.set(c,(score.get(c)||0)+w)}
 const band=items.filter(q=>q.y<.046&&q.w>.62&&q.h>=.068&&q.h<.36&&q.fill&&luma(q.fill)<.73).sort((a,b)=>b.w*b.h-a.w*a.h)[0]
 const edge=items.find(q=>q.x<.035&&q.w<.093&&q.h>.54&&q.fill)
 for(const q of items){add(q.fill,Math.max(.001,q.w*q.h));add(q.paint,q.y<.18?.036:.003)}
 for(const [k,n] of ['accent1','accent2','dk2','accent3','accent4'].entries())add(pal[n],.008/(1+k))
 const candidates=Array.from(score.keys()).sort((a,b)=>score.get(b)-score.get(a))
 const base=printInk((band?.fill&&sat(band.fill)>18?band.fill:candidates[0])||'#19375b')
 let alt=candidates.find(c=>difference(printInk(c),base)>85)||'#a44927'
 if(difference(base,alt)<80)alt='#3a5597'
 const text=items.filter(q=>q.txt&&q.points>0),largest=text.filter(q=>q.y<.28).sort((a,b)=>b.points-a.points)[0]
 const body=text.filter(q=>q.y>=.2&&q.y<.89&&q.h>.04).map(q=>q.points).sort((a,b)=>a-b)
 const size=body[Math.floor(body.length*.5)]||0
 let w=Math.round(W/3600)/10,h=Math.round(H/3600)/10
 must(w>0&&h>0&&Math.max(w/h,h/w)<=2.1,'海报长宽比需在 1∶2.1 与 2.1∶1 之间。','Use a poster with an aspect ratio between 1:2.1 and 2.1:1.')
 const scaled=Math.min(w,h)<160||Math.max(w,h)>1420
 if(scaled){const f=841/Math.max(w,h);w=Math.round(w*f*10)/10;h=Math.round(h*f*10)/10}
 const header=band?'band':edge?'spine':'line'
 const head=rounded(clamp(band?.h||(.19+(w>h?.026:0)),.166,.25))
 const bodySize=size?rounded(clamp(size/((H/36000)*72/25.4)*69,.84,1.1)):.96
 const section=items.filter(q=>q.w>.12&&q.w<.72&&q.h>=.012&&q.h<.085&&q.fill&&q.y>.165&&q.y<.915&&luma(q.fill)<.57).length>=2
 return validate({id,page,w,h,base,accent:printInk(alt),type:largest?.serif?'serif':'sans',body:bodySize,section,head,header,scaled,...tracks(items,w/h)})
}
const parts=/^ppt\/(?:presentation\.xml|_rels\/presentation\.xml\.rels|theme\/theme\d+\.xml|(?:slides|slideMasters|slideLayouts)\/(?:_rels\/)?(?:slide|slideMaster|slideLayout)\d+\.xml(?:\.rels)?)$/
export async function extractMaterials(bytes){
 const get=xmlMap(bytes,parts,48000000,6500000)
 const name='ppt/presentation.xml',doc=get(name),r=rels(get,name),size=first(doc,'sldSz'),W=attr(size,'cx'),H=attr(size,'cy')
 must(W&&H,'未找到 PPTX 画布。','No PPTX page size found.')
 const ids=tags(doc,'sldId').map(n=>Array.from(n.attributes).find(a=>a.localName==='id'&&a.namespaceURI)?.value)
 const pages=ids.map(id=>r.find(x=>x.type==='slide'&&x.id===id)?.target)
 must(pages.length&&pages.length<=64&&pages.every(q=>!!q),'请选择 1 至 64 页的 PPTX 文件。','Choose a PPTX with 1–64 slides.')
 const cache=new Map()
 const read=fn=>{if(!fn)return null;if(!cache.has(fn))cache.set(fn,get(fn));return cache.get(fn)}
 const route=(fn,type)=>fn&&rels(get,fn).find(x=>x.type===type)?.target
 const id=(await sha(bytes)).slice(0,16),styles=[]
 for(const [i,file] of pages.entries()){
   const slide=get(file)
   if(first(slide,'sld')?.getAttribute('show')==='0')continue
   const layout=route(file,'slideLayout'),master=route(layout,'slideMaster')||r.find(x=>x.type==='slideMaster')?.target
   const pal=palette(read(route(master,'theme')||get.keys.find(k=>/^ppt\/theme\/theme\d+\.xml$/.test(k))))
   const items=[read(master),read(layout),slide].filter(Boolean).flatMap(d=>geometry(d,W,H,pal))
   styles.push(describe(items,pal,W,H,id,i+1))
 }
 must(styles.length,'请选择含可见幻灯片的模板。','Select a template with visible slides.')
 return styles
}
export async function filesToMaterials(files){
 const items=[],seen=new Set()
 must(files.length<=24&&sum(files.map(f=>f.size))<=176e6,'一次至多选择 24 个文件、共 176 MB。','Choose up to 24 files totalling 176 MB.')
 function append(a){
   for(const item of a){
     const key=item.id+'-'+item.page
     if(!seen.has(key)){seen.add(key);items.push(item)}
   }
   must(items.length<=64,'请分批导入，每批最多 64 个版式。','Import no more than 64 styles at a time.')
 }
 for(const f of files){
   if(/\.json$/i.test(f.name)&&f.size<220000){
     append(readMaterialPack(await f.text()));continue
   }
   const raw=new Uint8Array(await f.arrayBuffer())
   if(/\.zip$/i.test(f.name)){
      let count=0,size=0
      const packed=unzipSync(raw,{filter:q=>{
       if(!/\.pptx$/i.test(q.name)||/(^|\/)(?:__MACOSX|~\$|\._)/.test(q.name))return false
       size+=q.originalSize;count++
       must(size<195e6&&count<=24,'压缩包过大，请先解压并分批导入。','Extract the ZIP and import smaller batches.')
       return true
      }})
      must(count,'ZIP 内未找到 PPTX。旧版 PPT 请先另存为 PPTX。','No PPTX in this ZIP. Save legacy PPT files as PPTX first.')
      for(const value of Object.values(packed))append(await extractMaterials(value))
   }else{
      must(/\.(pptx|potx)$/i.test(f.name),'请导入 PPTX、POTX、含 PPTX 的 ZIP 或版式 JSON。','Choose PPTX, POTX, a ZIP of PPTX files or style JSON.')
      append(await extractMaterials(raw))
   }
 }
 return items
}


