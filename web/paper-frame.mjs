import {h} from './labkit.mjs?v=75c45309f7193f'
import {white,ink,muted,labels,box,seg,end,glyph,g,label,pigments,cw,width,shorten,mark} from './bio-draw.mjs?v=75c45309f7193f'
import {readingFile} from './figure-reading.mjs?v=75c45309f7193f'
export const baseView=()=>({layout:'journal',tone:'auto',zoom:'100',language:'auto',primary:'',secondary:''})
export function singlePlate(v,{title,suffix='',body,H,note,refs=[],alerts=[],sim=false,metrics=[]}){
 const L=labels(v),lang=L('zh','en'),C=pigments(v),W=cw+20,mm=183,shown=String(v.title||'').trim()||title
 const caption=note.caption,heading=(sim?L('示意数据 · ','Illustration · '):'')+shown
 const header=label(6,20,heading,cw-Math.min(430,width(suffix,13))-34,'start',15,ink,700)+end(cw-5,20,shorten(suffix,430,13),13,muted)
 const wrap=(height,inside)=>`<svg xmlns="http://www.w3.org/2000/svg" width="183mm" height="${+(mm*height/W).toFixed(3)}mm" viewBox="0 0 ${W} ${height}" fill="${ink}" role="img" aria-label="${h(heading)}" font-family="Arial,Helvetica,Microsoft YaHei,Noto Sans CJK SC,sans-serif"><title>${h(heading)}</title><desc>${h(caption)}</desc>${box(0,0,W,height)}${inside}</svg>`
 const detail=wrap(H-26,g(10,-30,body))
 const full=wrap(H+14,g(10,7,header+seg(5,34,cw-5,34,'#c6cfdd',1)+body))
 const bare=v.layout==='panel0',opts={lang,sim},notes=[note]
 return {title:shown,caption,svg:bare?detail:full,mm,height:mm*(bare?H-26:H+14)/W,lang,colors:C,
  panels:[{label:L('图形与图例','Plot and key'),caption,svg:detail}],noClassic:true,style:'journal',panelNotes:[{...note,sim}],reading:{notes,opts},refs,warnings:alerts,summary:metrics,text:readingFile(notes,opts)}
}
export function figureKey(keys,C,{x=15,y=58,limit=cw-13,size=13.6,shapes=true}={}){
 let out='',u=x
 for(const [i,s] of keys.entries()){
   const txt=shorten(s,Math.min(213,limit-x-30),size),w=width(txt,size)+46
   if(u>x&&u+w>limit){y+=24;u=x}
   out+=mark(u+5,y-4,C[i%C.length],shapes?i:0,4.8,white,.55)+glyph(u+17,y,txt,size)
   u+=w
 }
 return {svg:out,y}
}
export const markLayer=(i,content)=>`<g data-series="${i}">${content}</g>`
export function gradientView(v,L,field,C){
 return [0,1].map((q)=>field('view_'+(q?'secondary':'primary'),q?L('对照色','Accent'):L('主色','Primary'),C[q],'type="color"')).join('')
}
