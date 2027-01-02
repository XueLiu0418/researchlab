// Only explicit chart-to-note pairings may generate an illustration. References
// live exactly as long as their mounted reading, with no capture of the page.
import {asPNG,t,h} from './labkit.mjs?v=e0e05098b7eaa4'
const links=new WeakMap()
const pngStart='data:image/png;base64,'
const maxURI=8400000
export const maxBookImages=25000000
let serial=0
const choose=lang=>lang==='en'?(a,b)=>b:(a,b)=>a
function connect(root,views){
 if(!root||links.has(root)||!views?.length||views.some(q=>typeof q!=='function'&&!(typeof q==='string'&&q.trim().startsWith('<svg'))))return
 const book=root.querySelector('.fr-tools')
 if(!book||root.querySelectorAll('[data-fr-page]').length!==views.length)return
 const tr=choose(root.lang),label=document.createElement('label')
 label.className='fr-illustrate'
 label.title=tr('为本次收录或 Word 导出附上所选图的预览。请先核对图中隐私。','Add previews to saved readings or Word. Check the figure for identifying details first.')
 label.innerHTML='<input type="checkbox" data-fr-illustrate aria-label="'+tr('收录或导出 Word 时附图','Include figures when saving or exporting to Word')+'"><span>'+tr('附图','Include figure')+'</span>'
 for(const k of ['input','change'])label.addEventListener(k,e=>e.stopPropagation())
 book.prepend(label)
 links.set(root,views)
}
export function withFigures(markup,views){
 if(!markup||!views?.length||typeof document==='undefined')return markup
 const key='rlv'+(++serial)
 const html=markup.replace('<section class="rl-read"','<section data-illustration="'+key+'" class="rl-read"')
 if(html===markup)return markup
 function bind(){
    const root=document.querySelector('[data-illustration="'+key+'"]')
    if(root)connect(root,views)
    return !!root
 }
 queueMicrotask(()=>{if(!bind()&&typeof requestAnimationFrame==='function')requestAnimationFrame(bind)})
 return html
}
export function plateGuide(guide,fig){
 if(!guide||!fig?.svg)return guide
 const group=guide.includes('data-fr-page="1"')
 return withFigures(guide,group?[fig.svg,...(fig.panels||[]).map(p=>p.svg)]:[fig.svg])
}
export function livePlot(root,chart){
 if(!root||!chart||typeof globalThis.window?.Plotly?.toImage!=='function')return
 connect(root,[async()=>{
    if(!chart.isConnected||!root.isConnected)throw Error(t('图表已更新，请重新选择。','The plot changed. Select the updated figure.'))
    const box=chart.getBoundingClientRect()
    if(!(box.width>40&&box.height>40))throw Error(t('请先展开图表。','Expand the plot before exporting.'))
    const width=Math.min(2048,Math.round(2600*box.width/box.height))
    const svg=await window.Plotly.toImage(chart,{format:'png',width:Math.round(box.width),height:Math.round(box.height),scale:Math.max(.1,width/box.width)})
    if(!chart.isConnected||!root.isConnected)throw Error(t('图表已更新，请重新选择。','The plot changed. Select the updated figure.'))
    return svg
 }])
}
export function linked(root){return links.has(root)&&root.querySelector('[data-fr-illustrate]')?.checked===true}
export const imageSize=notes=>notes.reduce((n,q)=>n+(q.preview?.length||0),0)
export function checkTotal(notes){
 if(imageSize(notes)>maxBookImages)throw Error(t('预览图合计过大，请先分册导出，或取消附图。','The combined previews are too large. Split the notebook or turn off figures.'))
}
const reject=()=>{throw Error(t('预览图无效或尺寸过大。请取消附图后重试。','Invalid or oversized preview. Try without the figure.'))}
export function pngInfo(uri){
 if(typeof uri!=='string'||uri.length>maxURI||!uri.startsWith(pngStart))reject()
 const data=uri.slice(pngStart.length)
 if(data.length%4!==0||/[^A-Za-z0-9+/=]/.test(data))reject()
 let bytes
 try{bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))}catch{reject()}
 if(bytes.length<60)reject()
 const dv=new DataView(bytes.buffer),uint=pos=>dv.getUint32(pos)
 if(uint(0)!==0x89504e47||uint(4)!==0x0d0a1a0a||uint(8)!==13||uint(12)!==0x49484452)reject()
 const width=uint(16),height=uint(20)
 if(width<8||height<8||width>4800||height>4800||width*height>6200000||bytes[24]!==8||![2,6].includes(bytes[25])||bytes[26]||bytes[27]||bytes[28])reject()
 let i=8,body=0,end=false
 while(i+12<=bytes.length){
    const n=uint(i),type=uint(i+4)
    if(n>bytes.length-i-12)reject()
    if(type===0x49444154)body+=n
    else if(type===0x49454e44){
      if(i+12!==bytes.length||n>0)reject()
      end=true
    }else if(type===0x49484452){if(i!==8)reject()}
    else if(![0x70485973,0x73524742,0x67414d41,0x6348524d].includes(type))reject()
    i+=12+n
 }
 if(!end||!body)reject()
 return {width,height,bytes}
}
function asURL(blob){
 return new Promise((resolve,reject)=>{
   const fr=new FileReader()
   fr.addEventListener('load',()=>resolve(fr.result))
   fr.addEventListener('error',()=>reject(Error('PNG')))
   fr.readAsDataURL(blob)
 })
}
export async function illustration(view){
 let value=typeof view==='function'?await view():view
 if(typeof value!=='string')reject()
 if(value.trim().startsWith('<svg')){
    const vb=value.match(/viewBox=['"]0 0 ([\d.]+) ([\d.]+)['"]/)
    if(!vb||!(+vb[1]>0&&+vb[2]>0))reject()
    // Internal, self-contained SVGs only. Never resolve a remote reference.
    if(/<\s*(?:script|foreignObject|iframe|object|animate\w*|set|use)\b|\son[a-z]+\s*=|@import|url\(\s*['"]?(?!#)[^'")]*:|(?:xlink:)?href\s*=\s*["'](?!data:image\/(?:jpeg|png);base64,|#)/i.test(value))reject()
    const width=Math.floor(Math.min(1900,2460*(+vb[1])/(+vb[2])))
    if(width<72)reject()
    const blob=await asPNG(value,width)
    if(blob.size>maxURI*.75)reject()
    value=await asURL(blob)
 }
 pngInfo(value)
 return value
}
export async function illustrated(root,rows,indices,notify){
 const sources=links.get(root)
 if(!sources||rows.length!==indices.length)reject()
 const out=[]
 for(const [j,q] of rows.entries()){
    notify(j+1,rows.length)
    const preview=await illustration(sources[indices[j]])
    out.push({...q,preview})
    checkTotal(out)
 }
 return out
}
export const previewHTML=q=>{
 if(!q.preview)return ''
 const {width,height}=pngInfo(q.preview)
 return '<img class="bk-preview" alt="'+h(q.title)+'" width="'+width+'" height="'+height+'" src="'+q.preview+'">'
}
