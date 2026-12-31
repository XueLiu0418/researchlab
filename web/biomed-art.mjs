import {h} from './labkit.mjs?v=177c2bbdd63b0f'
import {ink,white,wash,muted,rule,light,seq,fmt,mix,box,seg,glyph,mid,end,g,tip,trace,area,mark,axisRange,axes,scale,short} from './clinical-art.mjs?v=177c2bbdd63b0f'

export const imageTag=(src,x,y,w,h,alpha=1)=>/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(src||'')?`<image href="${src}" x="${x}" y="${y}" width="${w}" height="${h}" opacity="${alpha}" preserveAspectRatio="none"/>`:''
export function fitFrame(shape,x,y,w,h){
 const k=Math.min(w/shape[1],h/shape[0]),width=k*shape[1],height=k*shape[0],left=x+(w-width)/2,top=y+(h-height)/2
 return {x:left,y:top,w:width,h:height,k,X:p=>left+p*k,Y:p=>top+p*k}
}
export function photo(shape,imgs,x,y,w,h,mpp=null,unit='µm'){
 const f=fitFrame(shape,x,y,w,h)
 let str=box(x,y,w,h,wash)
 for(const entry of imgs){
    if(!entry)continue
    str+=imageTag(...(Array.isArray(entry)?[entry[0],f.x,f.y,f.w,f.h,entry[1]]:[entry,f.x,f.y,f.w,f.h]))
 }
 if(mpp&&f.w>110&&f.h>51){
    const span=shape[1]*mpp,base=10**Math.floor(Math.log10(span*.27))
    let step=base*[5,2,1].find(k=>base*k<=span*.27)
    const length=step*f.k/mpp,x=f.x+f.w-12,yy=f.y+f.h-13
    const cx=x-length/2
    str+=box(cx-Math.max(40,length/2+5),yy-21,Math.max(80,length+10),29,'#111725','opacity=".8"')+mid(cx,yy-6.5,fmt(step,3)+' '+unit,12.6,white,700)+seg(x-length,yy,x,yy,white,3.6)
 }
 return str
}
export function stripKey(x,y,w,start,finish,a,b,suffix='',centre=''){
 const n=56,sw=w/n
 return seq(n).map(i=>box(x+sw*i,y,sw+.12,10,mix(start,finish,i/(n-1)))).join('')+glyph(x,y+26,a,13,'start',muted)+end(x+w,y+26,b+suffix,13,muted)+(centre?mid(x+w/2,y+26,centre,13,ink):'')
}
export const noValues=(w,y,t)=>mid(w/2,y,t('数据不足，无法绘制','Insufficient observations'),14.5,muted)
export function histogram({w=320,T=52,B=250,v,cs,t,name,yname,unit='',min=0,nb=15}){
 const vals=v.filter(Number.isFinite).sort((a,b)=>a-b)
 if(!vals.length)return noValues(w,(T+B)/2,t)
 const xmax=vals.at(-1)>min?vals.at(-1):min+1,step=(xmax-min)/nb,cells=seq(nb).map(()=>0)
 for(const x of vals)cells[Math.min(nb-1,Math.max(0,Math.floor((x-min)/step)))]++
 const x=axisRange([],{fixed:[min,xmax],count:3}),y=axisRange(cells,{zero:true,count:3})
 const a=axes({L:56,R:w-19,T,B,x,y,xname:name+(unit?' ('+unit+')':''),yname:yname||t('对象数','Objects'),grid:true})
 const bars=cells.map((n,i)=>{const l=min+i*step,r=l+step;return tip(fmt(l,2)+' – '+fmt(r,2)+' · n = '+n,box(a.X(l)+.45,a.Y(n),Math.max(0,a.X(r)-a.X(l)-.9),B-a.Y(n),cs[0]))}).join('')
 const med=(vals[Math.floor(vals.length/2)]+vals[Math.floor((vals.length-1)/2)])/2
 return a.bg+bars+seg(a.X(med),T,a.X(med),B,cs[1],2,'5 3')+a.fg
}
export function barList({rows,w=320,x=107,T=66,gap=42,max=1,formatter=v=>fmt(v,2),formatW=54}){
 const inner=w-x-formatW
 return rows.map(([label,v,c],i)=>{
    const y=T+i*gap
    return end(x-10,y+4,label,13.7,ink)+box(x,y-8,inner,16,wash)+(Number.isFinite(v)?box(x,y-8,Math.max(0,v/max)*inner,16,c):'')+end(w-6,y+5,formatter(v),13.7,ink,700)
 }).join('')
}
export const records=(a)=>[Object.keys(a[0]||{}),...a.map(q=>Object.values(q))]
export const decode=data=>Uint8Array.from(atob(data.slice(data.indexOf(',')+1)),x=>x.charCodeAt(0))
export const fileURL=async blob=>new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=()=>reject(f.error);f.readAsDataURL(blob)})
