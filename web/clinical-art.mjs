// All geometry uses two drawing units per typographical point, including the panel labels.
import {h,english,palette} from './labkit.mjs?v=e0e05098b7eaa4'
import {scale,nice,domain,short} from './atlas-chart.mjs?v=e0e05098b7eaa4'
export {scale,short}
export const ink='#1b2639',muted='#536277',light='#d1d9e3',rule='#9aa8bb',white='#ffffff',wash='#f4f6fa',axis='#344153'
export const valid=Number.isFinite
const rd=x=>Math.round(x*100)/100
export const seq=n=>Array.from({length:n},(_,i)=>i)
export const avg=rows=>rows.length?rows.reduce((a,b)=>a+b,0)/rows.length:null
export function sd(rows){const a=avg(rows);return rows.length<2?null:Math.sqrt(rows.reduce((p,x)=>p+(x-a)**2,0)/(rows.length-1))}
export const fmt=(a,d=2)=>!valid(a)?'—':(Math.abs(a)>=1e5||Math.abs(a)>0&&Math.abs(a)<10**(-d)?a.toExponential(1):a.toFixed(d)).replaceAll('-','−')
export function tick(x){
 if(!valid(x))return String(x)
 return (Math.abs(x)>99999||Math.abs(x)>0&&Math.abs(x)<.001?x.toExponential(1):String(+x.toPrecision(5))).replaceAll('-','−')
}
export function thin(a,n=7){return a.length<=n?a:seq(n).map(i=>a[Math.round((a.length-1)*i/(n-1))])}
export function mix(a,b,f){
 f=Math.max(0,Math.min(1,f))
 return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-f)+parseInt(b.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('')
}
export function dotsColor(hex){
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
 return .2126*r+.7152*g+.0722*b<.21?white:ink
}
export const box=(x,y,w,height,fill=white,other='')=>`<rect x="${rd(x)}" y="${rd(y)}" width="${rd(w)}" height="${rd(height)}" fill="${fill}" ${other}/>`
export const ellipse=(x,y,w,h,fill,stroke,width=1.6,a='')=>`<ellipse cx="${rd(x)}" cy="${rd(y)}" rx="${rd(w)}" ry="${rd(h)}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" ${a}/>`
export const seg=(x1,y1,x2,y2,c=axis,w=1.2,dash='',extra='')=>`<line x1="${rd(x1)}" y1="${rd(y1)}" x2="${rd(x2)}" y2="${rd(y2)}" stroke="${c}" stroke-width="${w}" ${dash?`stroke-dasharray="${dash}"`:''} ${extra}/>`
export const glyph=(x,y,label,size=14,anchor='start',color=ink,weight=400,extra='')=>`<text x="${rd(x)}" y="${rd(y)}" font-size="${size}" fill="${color}" text-anchor="${anchor}" font-weight="${weight}" ${extra}>${h(label)}</text>`
export const mid=(x,y,t,...arg)=>glyph(x,y,t,arg[0]||14,'middle',...arg.slice(1))
export const end=(x,y,t,...arg)=>glyph(x,y,t,arg[0]||14,'end',...arg.slice(1))
export const turns=(x,y,t,angle=-90,anchor='middle',size=14,col=ink)=>glyph(x,y,t,size,anchor,col,400,`transform="rotate(${angle} ${rd(x)} ${rd(y)})"`)
export const g=(x,y,inside)=>`<g transform="translate(${rd(x)} ${rd(y)})">${inside}</g>`
export const tip=(s,inside)=>`<g><title>${h(s)}</title>${inside}</g>`
export const trace=(pts,c,w=2,dash='',fill='none',opacity=1,closed=false)=>{
 let d='',start=true
 for(const [x,y] of pts){
    if(!valid(x)||!valid(y)){start=true;continue}
    d+=(start?'M':'L')+rd(x)+' '+rd(y)
    start=false
 }
 return d?`<path d="${d}${closed?'Z':''}" fill="${fill}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" opacity="${opacity}" ${dash?`stroke-dasharray="${dash}"`:''}/>`:''
}
export const area=(pts,c,opacity=.15)=>trace(pts,'none',0,'',c,opacity,true)
export const mark=(x,y,c,k=0,r=4.6,edge=white,w=1.2,alpha=1)=>{
 const shape=k%6,style=`fill="${c}" stroke="${edge}" stroke-width="${w}" opacity="${alpha}"`
 if(!shape)return `<circle cx="${rd(x)}" cy="${rd(y)}" r="${rd(r)}" ${style}/>`
 const points=shape===1?[[-.91,-.91],[.91,-.91],[.91,.91],[-.91,.91]]:shape===2?[[0,-1.28],[1.16,.83],[-1.16,.83]]:shape===3?[[0,-1.23],[1.16,0],[0,1.23],[-1.16,0]]:shape===4?[[0,1.28],[1.16,-.83],[-1.16,-.83]]:seq(6).map(i=>[1.1*Math.cos(i*Math.PI/3),1.1*Math.sin(i*Math.PI/3)])
 return `<path d="M${points.map(([dx,dy])=>rd(x+dx*r)+' '+rd(y+dy*r)).join('L')}Z" ${style}/>`
}
export function arrow(x,y,xx,yy,c,w=1.65,dash='',both=false){
 const len=Math.hypot(xx-x,yy-y)||1,dx=(xx-x)/len,dy=(yy-y)/len,head=(u,v,sign)=>area([[u,v],[u-sign*dx*9-dy*4,v-sign*dy*9+dx*4],[u-sign*dx*9+dy*4,v-sign*dy*9-dx*4]],c,1)
 return seg(x+(both?7*dx:0),y+(both?7*dy:0),xx-7*dx,yy-7*dy,c,w,dash)+head(xx,yy,1)+(both?head(x,y,-1):'')
}
export const ci=(lo,hi,y,c,w=2.2,cap=5)=>seg(lo,y,hi,y,c,w)+seg(lo,y-cap,lo,y+cap,c,1.45)+seg(hi,y-cap,hi,y+cap,c,1.45)
export const ciV=(x,lo,hi,c,w=1.75,cap=4.3)=>seg(x,lo,x,hi,c,w)+seg(x-cap,lo,x+cap,lo,c,1.4)+seg(x-cap,hi,x+cap,hi,c,1.4)
export const dash=k=>['','8 4','2 4','8 3 2 3','12 4','5 4'][k%6]
export const colors=v=>{
 let p=v?.tone==='mono'?['#1a253a','#687381','#3f4653','#9aa1ad','#151c23','#727c94']:v?.tone==='contrast'?['#164f90','#b44730','#6b469a','#00828a','#b2720c','#993668']:v?.tone==='global'?palette():['#23599b','#cc582f','#7661a8','#097c8f','#ac7625','#ae3c67']
 if(v?.tone!=='mono'&&v?.tone!=='contrast'&&v?.tone!=='global'&&globalThis.FigTheme?.value)p=palette()
 p=p.filter(x=>/^#[0-9a-f]{6}$/i.test(x))
 if(p.length<2)p=['#23599b','#cc582f','#7661a8']
 return seq(12).map(i=>i<p.length?p[i]:mix(p[i%p.length],i%2?ink:white,.3))
}
export function axisRange(v,{zero=false,count=4,outer=.08,low=-Infinity,high=Infinity,fixed=null,ticks=null}={}){
 if(fixed)return {min:fixed[0],max:fixed[1],ticks:ticks||nice(fixed,count,0).ticks.filter(t=>t>=fixed[0]&&t<=fixed[1])}
 let [a,b]=domain(v,zero)
 a=Math.max(a,low);b=Math.min(b,high)
 if(!(a<b)){a=Number.isFinite(low)?low:0;b=Number.isFinite(high)?high:a+1}
 const step=(b-a)*outer,min=a===0&&zero?0:Math.max(low,a-step),max=b===0&&zero?0:Math.min(high,b+step)
 return {min,max,ticks:ticks||nice([a,b],count,0).ticks.filter(x=>x>=min-1e-10&&x<=max+1e-10)}
}
export function axes({L=68,R,T=55,B,x,y,xname='',yname='',grid=false,xzero=false,yzero=false,fx=tick,fy=tick,offset=0,noX=false,noY=false}){
 const X=scale([x.min,x.max],L,R),Y=scale([y.min,y.max],B,T)
 let bg='',fg=''
 if(grid)for(const z of y.ticks)if(Y(z)<B-2)bg+=seg(L,Y(z),R,Y(z),'#e3e8f0',.9)
 if(yzero&&y.min<0&&y.max>0)bg+=seg(L,Y(0),R,Y(0),rule,1.15,'5 4')
 if(xzero&&x.min<0&&x.max>0)bg+=seg(X(0),T,X(0),B,rule,1.15,'5 4')
 if(!noX){
    fg+=seg(L,B,R,B,axis,1.3)
    for(const z of x.ticks)fg+=seg(X(z),B,X(z),B+5)+mid(X(z),B+21,fx(z),13.2,axis)
    if(xname)fg+=mid((L+R)/2,B+43,xname,14.2)
 }
 if(!noY){
    fg+=seg(L,T,L,B,axis,1.3)
    for(const z of y.ticks)fg+=seg(L-5,Y(z),L,Y(z))+end(L-9,Y(z)+4.2,fy(z),13.2,axis)
    if(yname)fg+=turns(offset+15,(T+B)/2,short(yname,Math.max(14,(B-T)/8.6)))
 }
 return {X,Y,bg,fg,L,R,T,B}
}
// 1036 drawing units at 183 mm. A 16-unit label prints at 8 pt.
const advance=(s,sz)=>Array.from(String(s||'')).reduce((n,k)=>n+sz*(/[^\u0000-\u024f]/.test(k)?1.02:/[MW%@Q]/.test(k)?.92:/[. ,|ijl:'’]/.test(k)?.31:/[A-Z0-9]/.test(k)?.65:.56),0)
const squeeze=(s,width,size)=>{
 const raw=String(s??'')
 if(advance(raw,size)<=width)return raw
 let v=''
 for(const k of raw){if(advance(v+k+'…',size)>width)break;v+=k}
 return v+'…'
}
export function heading(title,idx,suffix='',w=500){
 const x=idx==null?5:25,a=String(title||''),note=String(suffix||''),right=note?Math.min(w*.43,advance(note,12.3)+6):0,budget=w-x-right-(note?17:8)
 const size=advance(a,14.6)>budget?13.6:14.6
 const h=(idx==null?'':glyph(4,18,String.fromCharCode(97+idx),16,'start',ink,700))+glyph(x,18,squeeze(a,budget,size),size,'start',ink,600)+(note?end(w-5,18,squeeze(note,right,12.3),12.3,muted):'')
 return tip([a,note].filter(Boolean).join(' · '),h)
}
export function placeLabels(items,a,b,delta=22){
 const ranked=items.map((y,i)=>({i,y})).sort((x,z)=>x.y-z.y)
 const v=[],gap=Math.min(delta,(b-a)/Math.max(1,items.length-1))
 let last=a-gap
 for(const [j,q] of ranked.entries()){v[q.i]=Math.min(b-(ranked.length-1-j)*gap,Math.max(q.y,last+gap));last=v[q.i]}
 return v
}
export function labels(v={}){
 const en=v.language==='en'||(v.language!=='zh'&&english())
 return (zh,eng)=>en?eng:zh
}
export function plate({v,title,subtitle='',caption='',refs=[],rows,sim=false,details=[],notes=[]}){
 const t=labels(v),W=1036,pad=10,gap=28
 subtitle=String(subtitle||'').replace(/(?:^|\s*[·|]\s*| {3,})ResearchLab(?: Full)?\s*$/i,'').trim()
 const fullTitle=(sim?t('模拟数据 · ','Simulation · '):'')+title
 const panels=[],all=[],heights=[]
 function wrap(w,height,mm,label,svg,desc=''){
   return `<svg xmlns="http://www.w3.org/2000/svg" width="${mm}mm" height="${rd(mm*height/w)}mm" viewBox="0 0 ${w} ${height}" fill="${ink}" role="img" aria-label="${h(label)}" font-family="Arial,Helvetica,Microsoft YaHei,Noto Sans CJK SC,sans-serif" style="font-variant-numeric:tabular-nums"><title>${h(label)}</title><desc>${h(desc)}</desc>${box(0,0,w,height)}${svg}</svg>`
 }
 let y=8
 for(const row of rows){
   let x=pad
   const height=Math.max(...row.map(p=>p.h))
   for(const p of row){
     const i=panels.length,w=p.w||W-pad*2
     const part=p.draw(w)
     const head=heading(p.name,i,p.note,w)
     const label=String.fromCharCode(97+i)+'. '+p.name
     let body=head+part
     all.push(g(x,y,body))
     heights.push(height)
     const sw=w+20,sh=p.h+12
     panels.push({label,svg:wrap(sw,sh,rd(183*sw/W),fullTitle+' · '+label,g(10,6,heading(p.name,null,p.note,w)+part),p.caption||caption),caption:p.caption||p.name})
     x+=w+gap
   }
   y+=height+25
 }
 y-=19
 if(subtitle||sim){
   all.push(seg(pad+3,y,W-pad-3,y,light,1))
   all.push(glyph(pad+4,y+21,squeeze(subtitle.replace(/ {3,}/g,'   ·   '),sim?894:998,12.7),12.7,'start',muted))
   if(sim)all.push(end(W-pad-4,y+21,t('模拟数据','Simulation'),12.7,ink,700))
   y+=32
 }
 const cap=[fullTitle+'.',caption,...notes].filter(Boolean).join(' ')
 let svg=wrap(W,y,183,fullTitle,all.join(''),cap)
 if(/^panel\d+$/.test(v.layout)&&panels[+v.layout.slice(5)])svg=panels[+v.layout.slice(5)].svg
 const subset=v.layout?.startsWith('panel')?panels[+v.layout.slice(5)]:null
 return {title:fullTitle,svg,panels,caption:subset?fullTitle+'. '+subset.caption:cap,refs,details,style:'journal',mm:+svg.match(/width="([\d.]+)mm"/)[1],height:+svg.match(/height="([\d.]+)mm"/)[1],lang:t('zh','en')}
}
export const modelReady=m=>m?.converged&&!m.codes?.some(c=>['failed','separation','variance_floor'].includes(c))
export function numericTitle(v,lo,hi,d=2){return fmt(v,d)+(valid(lo)&&valid(hi)?' ('+fmt(lo,d)+', '+fmt(hi,d)+')':'')}
export const tabLine=(w,y)=>seg(4,y,w-6,y,light,.95)
export function colorkey(x,y,w,max,cs){
 let out=''
 for(let i=0;i<60;i++){
   const z=(i-29.5)/29.5
   out+=box(x+i*w/60,y,w/60+.1,10,mix('#f6f7fa',cs[+(z>0)],Math.abs(z)),'shape-rendering="crispEdges"')
 }
 return out+end(x-5,y+9,'−'+tick(max),12.6,muted)+glyph(x+w+5,y+9,tick(max),12.6,'start',muted)+mid(x+w/2,y+25,'0',12,muted)
}

