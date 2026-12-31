import {GIFEncoder,quantize,applyPalette} from './vendor/gifenc.mjs'
import {h} from './labkit.mjs?v=2828c03623818f'
export function frameSequence(f,dynamic=true){
 const svg=f.svg,ids=Array.from(svg.matchAll(/<g data-series="(\d+)">/g),m=>+m[1])
 const unique=[...new Set(ids)].sort((a,b)=>a-b)
 const n=dynamic?Math.min(10,Math.max(1,unique.length)):1
 const [w,hgt]=/viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg).slice(1).map(Number)
 const output=[]
 for(let i=1;i<=n;i++){
  const up=unique[Math.ceil(unique.length*i/n)-1]
  let text=svg.replace(/<g data-series="(\d+)">/g,(_m,k)=>+k>up?'<g visibility="hidden">':'<g>')
  if(n>1){
   const label=i===n?(f.lang==='zh'?'完整图':'Complete'):(f.lang==='zh'?'逐组展示':'Series reveal')
   text=text.replace('viewBox="0 0 '+w+' '+hgt+'"','viewBox="0 0 '+w+' '+(hgt+32)+'"').replace(/height="[\d.]+mm"/,'height="'+((hgt+32)*183/w).toFixed(3)+'mm"')
   text=text.replace('</svg>',`<rect x="0" y="${hgt}" width="${w}" height="32" fill="#fff"/><line x1="12" x2="${w-12}" y1="${hgt+4}" y2="${hgt+4}" stroke="#e2e7f0" stroke-width="2"/><line x1="12" x2="${12+(w-24)*i/n}" y1="${hgt+4}" y2="${hgt+4}" stroke="#425890" stroke-width="2"/><text x="${w-15}" y="${hgt+23}" fill="#4a5883" font-size="13" text-anchor="end">${h(label)}  ${i} / ${n}</text></svg>`)
  }
  output.push({text,delay:i===n?2000:680})
 }
 return {w,h:hgt+(n>1?32:0),frames:output}
}
async function canvasFrame(text,w,hgt){
 const img=new Image(),url=URL.createObjectURL(new Blob([text],{type:'image/svg+xml'}))
 try{
  img.src=url;await img.decode()
  const c=document.createElement('canvas');c.width=w;c.height=hgt
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='white';ctx.fillRect(0,0,w,hgt);ctx.drawImage(img,0,0,w,hgt)
  const out=ctx.getImageData(0,0,w,hgt).data
  c.width=c.height=1
  return out
 }finally{URL.revokeObjectURL(url)}
}
export async function makeGIF(f,dynamic=true,render=canvasFrame){
 const d=frameSequence(f,dynamic),w=1250,height=Math.round(w*d.h/d.w)
 const gif=GIFEncoder()
 for(const q of d.frames){
   const rgba=await render(q.text,w,height)
   const palette=quantize(rgba,256),indexed=applyPalette(rgba,palette)
   gif.writeFrame(indexed,w,height,{palette,delay:q.delay,repeat:d.frames.length===1?-1:0})
 }
 gif.finish()
 return gif.bytes()
}
