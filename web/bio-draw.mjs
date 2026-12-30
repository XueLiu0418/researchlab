import {colors,ink,axis,muted,light,white,box,mid,glyph,mix,seq,trace,tip,tick,seg,fmt} from './clinical-art.mjs?v=8810d9f55925a3'
import {h} from './labkit.mjs?v=8810d9f55925a3'
import {extent} from './bio-parse.mjs?v=8810d9f55925a3'
export * from './clinical-art.mjs?v=8810d9f55925a3'
export const cw=1016
export const cssColor=s=>/^#[0-9a-f]{6}$/i.test(String(s))
export const pigments=v=>{
 const c=colors(v)
 if(v.tone!=='mono'&&v.tone!=='contrast'){
   if(cssColor(v.primary))c[0]=v.primary
   if(cssColor(v.secondary))c[1]=v.secondary
 }
 return c
}
export function width(s,sz=14){
 return [...String(s)].reduce((a,c)=>a+(c.codePointAt(0)>1023?1.02:/[ilj1 .,|:;']/i.test(c)?.33:/[MW@%]/.test(c)?.96:/[A-Z±+≥]/.test(c)?.74:.59),0)*sz
}
export function shorten(x,pixels,sz=14){
 const s=String(x??'')
 if(width(s,sz)<=pixels)return s
 let out='',u=width('…',sz)
 for(const c of s){u+=width(c,sz);if(u>pixels)break;out+=c}
 return out+'…'
}
export function twoLines(x,pixels,sz=14){
 const s=String(x)
 if(width(s,sz)<=pixels)return [s]
 const a=shorten(s,pixels-2,sz).slice(0,-1)
 const j=a.lastIndexOf(' '),segment=(j>a.length*.52?a.slice(0,j):a)
 return [segment,shorten(s.slice(segment.length).trim(),pixels,sz)]
}
export function label(x,y,s,widthPx=126,anchor='start',size=13.6,color=ink,weight=400){
 const text=shorten(s,widthPx,size),mark=glyph(x,y,text,size,anchor,color,weight)
 return text===s?mark:tip(s,mark)
}
export const prob=p=>p===0?'0*':p<.001?p.toExponential(2).replace('-','−'):p<.01?p.toFixed(4):String(+p.toPrecision(3))
export const frac=(a,n)=>n?String(+(a/n*100).toFixed(1))+'%':'—'
export const shortnum=x=>Math.abs(x)>99999||Math.abs(x)>0&&Math.abs(x)<.001?x.toExponential(1).replace('-','−'):String(+x.toPrecision(3)).replace('-','−')
export const count=x=>x.toLocaleString('en-US')
export function ramp(x,y,w,h,paint,steps=72){
 return seq(steps).map(i=>box(x+i*w/steps,y,w/steps+.25,h,paint(i/(steps-1)),'shape-rendering="crispEdges"')).join('')
}
export const dashed=(x,y,u,v,c=muted)=>seg(x,y,u,v,c,1.15,'5 4')
export const lin=(a,b,c,q)=>q<=.5?mix(a,b,2*q):mix(b,c,2*q-1)
export function signalPal(cs,v,p){
 return v.tone==='mono'?mix('#dee1e5',ink,p):lin(cs[0],mix(cs[2],white,.08),cs[1],p)
}
export const strip=(w,info,tail='')=>seg(4,34,w-4,34,light,.95)+label(4,55,info,w-(tail?width(tail,13)+24:10),'start',13,muted)+(tail?glyph(w-5,55,tail,13,'end',muted):'')
export const timeName=(z,u,L)=>z+L(({years:' 年',months:' 个月',days:' 天'})[u]||'',' '+(u==='days'?'d':u==='months'?'mo':'yr'))
export function curveKey(a,r,L){
 const first=r.scores.length===1&&r.timeMode?'':a.score
 return [first,...(r.timeMode?[timeName(a.horizon,r.unit,L)]:[])].filter(Boolean).join(' · ')
}
export function proof(hgt,content,suffix=''){
 return {h:hgt,draw:()=>content,note:suffix}
}
