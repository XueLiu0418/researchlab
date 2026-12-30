import {density} from './print-resolution.mjs?v=4f315cf3fdc053'
import {Papa,zipSync,strToU8} from './vendor/research.mjs'
export const english=()=>globalThis.LabLang?.current==='en'
export const t=(cn,en)=>english()?en:cn
export const h=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))
export const n=(v,k=3)=>!Number.isFinite(v)?'—':(Math.abs(v)>0&&Math.abs(v)<10**(-k)||Math.abs(v)>99999?v.toExponential(2):v.toFixed(k))
export const utf8=s=>strToU8(String(s))
export const items=(a,current)=>a.map(([v,s])=>`<option value="${h(v)}"${String(v)===String(current)?' selected':''}>${h(s)}</option>`).join('')
export const select=(name,label,options,value,attr='')=>`<label class="lx-field"><span>${h(label)}</span><select name="${h(name)}" ${attr}>${items(options,value)}</select></label>`
export const field=(name,label,value='',arg='')=>`<label class="lx-field"><span>${h(label)}</span><input name="${h(name)}" value="${h(value)}" ${arg}></label>`
export const area=(name,label,value='',rows=3,arg='')=>`<label class="lx-field"><span>${h(label)}</span><textarea name="${h(name)}" rows="${rows}" ${arg}>${h(value)}</textarea></label>`
export const table=(heads,rows,attr='')=>`<div class="lx-scroll"><table ${attr}><thead><tr>${heads.map(s=>'<th scope="col">'+h(s)+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+h(v)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
export const slug=s=>String(s||'export').replace(/[^\w\-\u3400-\u9fff]+/g,'-').slice(0,90)
export function csv(rows){
 return '\ufeff'+Papa.unparse(rows,{newline:'\r\n',quotes:true,escapeFormulae:/^[\s\x00]*[=+\-@\t\r＝＋－＠]/})
}
export function parseCSV(s,opts={}){
 const q=Papa.parse(s.replace(/^\ufeff/,''),{header:true,transformHeader:x=>x.trim(),skipEmptyLines:'greedy',transform:v=>v.trim(),delimitersToGuess:[',','\t',';'],...opts})
 if(q.errors.some(e=>e.code==='MissingQuotes'||e.type==='FieldMismatch')||Object.keys(q.meta.renamedHeaders||{}).length)throw Error(t('请检查表头、引号与列数。','Check headers, quotes and field counts.'))
 return q.data
}
export function save(name,data,type='application/octet-stream'){
 const a=document.createElement('a'),b=data instanceof Blob?data:new Blob([data],{type})
 const url=a.href=URL.createObjectURL(b)
 a.download=name;a.rel='noopener';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000)
}
export function zip(files){
 const q=Object.create(null)
 for(const [name,v] of Object.entries(files))if(v!=null)q[name]=v instanceof Uint8Array?v:utf8(v)
 return zipSync(q,{level:5})
}
export const sha=async data=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',typeof data==='string'?utf8(data):data))].map(x=>x.toString(16).padStart(2,'0')).join('')
export function palette(){
 const v=globalThis.FigTheme?.value||'2C668C,AD5039,248576,835F93,B58A38,647984'
 return v.split(',').map(x=>'#'+x)
}
export const font='Arial,Helvetica,Microsoft YaHei,sans-serif'
export const svgText=(x,y,value,size=14,anchor='start',attrs='')=>`<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" ${attrs}>${h(value)}</text>`
export const svgLine=(x1,y1,x2,y2,colour='#22333c',width=1.2,attrs='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${colour}" stroke-width="${width}" ${attrs}/>`
export function svgFrame(content,width,height,title,mm=183){
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${mm}mm" height="${(height*mm/width).toFixed(3)}mm" viewBox="0 0 ${width} ${height}" role="img" aria-label="${h(title)}" font-family="${font}" fill="#172d39"><title>${h(title)}</title><rect width="100%" height="100%" fill="white"/>${content}</svg>`
}
export async function asPNG(svg,width=2161){
 const img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}))
 try{
    img.src=url;await img.decode()
    const c=document.createElement('canvas')
    const vb=svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/),mm=Number(svg.match(/\bwidth="([\d.]+)mm"/)?.[1])
    c.width=width;c.height=Math.round(vb?width*(+vb[2])/(+vb[1]):width*img.naturalHeight/img.naturalWidth)
    if(!Number.isFinite(c.height)||c.height>16380||c.height*c.width>42000000)throw Error(t('图幅较长，建议导出矢量图。','Figure too tall. Use the vector export.'))
    const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height)
    const blob=await new Promise((ok,bad)=>c.toBlob(b=>b?ok(b):bad(Error('PNG export failed')),'image/png'))
    return mm?density(new Uint8Array(await blob.arrayBuffer()),Math.round(width*25.4/mm)):blob
 }finally{URL.revokeObjectURL(url)}
}
export function styleSheet(name='labkit'){
 const href=new URL('./'+name+'.css?v=4f315cf3fdc053',import.meta.url).href
 if(![...document.styleSheets].some(x=>x.href===href)){const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link)}
}
export function listenWhileMounted(root,handler,eventName='lab-language'){
 const fn=()=>{if(!root.isConnected){document.removeEventListener(eventName,fn);return}handler()}
 document.addEventListener(eventName,fn)
 const clean=()=>{if(!root.isConnected){document.removeEventListener(eventName,fn);window.removeEventListener('hashchange',clean)}}
 window.addEventListener('hashchange',clean)
}
export function useButtons(root,ctx,events){
 root.onclick=async ev=>{
   const target=ev.target.closest('[data-act]')
   if(!target||!root.contains(target))return
   const action=events[target.dataset.act]
   if(typeof action!=='function')return
   ev.preventDefault()
   try{await action(target,ev)}catch(e){ctx.warn(e.message||String(e))}
 }
}
