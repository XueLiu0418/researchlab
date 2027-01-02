// Manuscript-ready, fixed physical scales. Every panel is 89 mm wide at 2 canvas units/pt.
import {svgFrame,svgText as text,svgLine as line,palette,h,t} from './labkit.mjs?v=e268544052fa96'
export const W=504,H=384
export const c0='#223544',muted='#677987',soft='#c4cfd4'
export const short=(s,n=22)=>{s=String(s??'');if(!s)return '';const ar=[...s];let k=0,v='';for(const c of ar){k+=c.codePointAt(0)>255?1.8:1;if(k>n)return v+'…';v+=c}return v}
export const valid=x=>typeof x==='number'&&Number.isFinite(x)
export const unique=a=>Array.from(new Set(a))
export function domain(vals,include=false){
 let a=include?0:Infinity,b=include?0:-Infinity
 for(const x of vals)if(valid(x)){if(x<a)a=x;if(x>b)b=x}
 if(!Number.isFinite(a))return [0,1]
 if(a===b){const k=Math.abs(a)*.07||1;return [a-k,b+k]}
 return [a,b]
}
export function nice([a,b],target=4,pad=0.04){
 if(b===a)return {range:[a-1,b+1],ticks:[a-1,a,a+1]}
 const s=(b-a)*pad,mag=10**Math.floor(Math.log10((b-a)/target))
 const step=mag*([1,2,2.5,5,10].find(q=>mag*q>=((b-a)/target-1e-12*mag))||10)
 const lo=Math.floor((a-s)/step+1e-10)*step,hi=Math.ceil((b+s)/step-1e-10)*step
 return {range:[lo,hi],ticks:Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>+(lo+step*i).toPrecision(10))}
}
export const scale=([x,y],a,b)=>z=>a+(z-x)/(y-x)*(b-a)
export function tick(x){
 if(!valid(x))return String(x??'')
 if(x===0||Math.abs(x)<1e-14)return '0'
 if(Math.abs(x)>=1e5||Math.abs(x)<.001)return x.toExponential(1).replace('e+','e')
 return String(+x.toPrecision(5)).replace(/^-/, '−')
}
export const path=(p,color,width=2.5,dash='',extra='')=>!p.length?'':`<path d="${p.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" ${dash?'stroke-dasharray="'+dash+'"':''} stroke-linejoin="round" ${extra}/>`
export function dot(x,y,r,color,tip='',shape=0,opacity=.88){
 const shapeSpec=shape%4===0?`<circle cx="${x}" cy="${y}" r="${r}"/>`:shape%4===1?`<rect x="${x-r*.86}" y="${y-r*.86}" width="${r*1.72}" height="${r*1.72}"/>`:shape%4===2?`<path d="M${x} ${y-1.26*r}l${1.14*r} ${2.1*r}h${-2.28*r}Z"/>`:`<path d="M${x} ${y-1.28*r}l${1.05*r} ${1.28*r}l${-1.05*r} ${1.28*r}l${-1.05*r} ${-1.28*r}Z"/>`
 return `<g fill="${color}" fill-opacity="${opacity}" stroke="white" stroke-width=".65"><title>${h(tip)}</title>${shapeSpec}</g>`
}
export const frame=(body,tit,letter='',caption='',height=H)=>`<g>${letter?text(6,19,letter,19,'start','font-weight="700"'):''}${text(letter?30:9,19,short(tit,61),15,'start','font-weight="600"')}${body}${caption?text(9,height-5,short(caption,74),11.6,'start','fill="#586c7a"'):''}</g>`
export function manuscript(rows,title,letters=true){
 const parts=Array.isArray(rows[0])?rows:[rows],ww=Math.max(...parts.map(r=>r.length))===2?1036:504,hh=parts.length*H+16*(parts.length-1)
 let k=0
 return svgFrame(parts.map((row,j)=>row.map((item,i)=>`<g transform="translate(${i*532} ${j*(H+16)})">${item(letters?String.fromCharCode(97+k++):'')}</g>`).join('')).join(''),ww,hh,title,ww===504?89:183)
}
let panelNumber=0
export function xy({title='',xlabel='',ylabel='',series=[],equal=false,xd,yd,xticks,yticks,zero=false,year=false,caption='',refs=[],names=true,annotate=[],labelsX,normalise=false}){
 const colors=palette();const all=series.flatMap(s=>s.data||[])
 const xd0=xd||domain(all.map(r=>r.x)),xNice=nice(xd0,4,.005),xdom=xd||year?xd0:xNice.range
 const yNice=nice(yd||domain(all.flatMap(q=>[q.y,q.lo,q.hi]),zero),4,zero?0:.02),ydom=yd||yNice.range
 const xx=xticks?xticks.filter(x=>x>=xdom[0]-1e-9&&x<=xdom[1]+1e-9):(year?unique(Array.from({length:5},(_,i)=>Math.round(xdom[0]+(xdom[1]-xdom[0])*i/4))):xNice.ticks.filter(x=>x>=xdom[0]&&x<=xdom[1]))
 const yy=yticks||yNice.ticks.filter(x=>x>=ydom[0]&&x<=ydom[1])
 const legend=names?series.filter(s=>s.name):[],ncol=legend.length<=2?2:3
 const L=84,R=480,T=37+Math.ceil(legend.length/ncol)*19,B=caption?309:328,mid=(L+R)/2
 const X=scale(xdom,L,R),Y=scale(ydom,B,T)
 let body=''
 legend.forEach((s,i)=>{
    const x=L+i%ncol*(R-L+22)/ncol,y=37+Math.floor(i/ncol)*19,co=s.color||colors[series.indexOf(s)%colors.length]
    if(s.line)body+=line(x,y,x+19,y,co,s.width||2.4,s.dash?'stroke-dasharray="'+s.dash+'"':'')
    if(s.points!==false)body+=dot(x+9,y,4.4,co,s.name,s.shape||0)
    body+=text(x+25,y+4,short(s.name,ncol===2?25:16),12)
 })
 if(equal)body+=line(X(0),Y(0),X(1),Y(1),muted,1.6,'stroke-dasharray="7 5"')
 for(const {x,y,c} of refs){
    if(valid(x)&&x>=xdom[0]&&x<=xdom[1])body+=line(X(x),T,X(x),B,c||muted,1.4,'stroke-dasharray="5 5"')
    if(valid(y)&&y>=ydom[0]&&y<=ydom[1])body+=line(L,Y(y),R,Y(y),c||muted,1.4,'stroke-dasharray="5 5"')
 }
 const limitId='rlPlot'+(++panelNumber)
 body+='<defs><clipPath id="'+limitId+'"><rect x="'+(L-4)+'" y="'+(T-4)+'" width="'+(R-L+8)+'" height="'+(B-T+8)+'"/></clipPath></defs><g clip-path="url(#'+limitId+')">'
 for(const [i,s] of series.entries()){
    const d=s.data.filter(p=>valid(p.x)&&valid(p.y)),co=s.color||colors[i%colors.length]
    if(s.band){
      let sub=[]
      const flush=()=>{if(sub.length>1)body+=`<polygon points="${[...sub.map(p=>[X(p.x),Y(p.lo)]),...sub.reverse().map(p=>[X(p.x),Y(p.hi)])].map(v=>v.map(x=>x.toFixed(2)).join(',')).join(' ')}" fill="${co}" opacity=".14"/>`;sub=[]}
      for(const p of d){if(valid(p.lo)&&valid(p.hi))sub.push(p);else flush()}flush()
    }
    if(s.line){
       let a=[]
       for(const p of d){if(year&&s.gaps&&a.length&&p.x-a.at(-1).x>1){body+=path(a.map(q=>[X(q.x),Y(q.y)]),co,s.width,s.dash);a=[]}a.push(p)}
       body+=path(a.map(q=>[X(q.x),Y(q.y)]),co,s.width,s.dash)
    }
    if(s.points!==false||s.errors){
       for(const p of d){
          const u=X(p.x),v=Y(p.y)
          if(s.errors&&valid(p.lo)&&valid(p.hi))body+=line(u,Y(p.lo),u,Y(p.hi),co,1.8)+line(u-4,Y(p.lo),u+4,Y(p.lo),co,1.8)+line(u-4,Y(p.hi),u+4,Y(p.hi),co,1.8)
          if(s.points!==false)body+=dot(u,v,p.r||s.r||3.7,p.color||co,p.label||[tick(p.x),tick(p.y)].join(' · '),s.shape||0,s.opacity??.84)
       }
    }
 }
 body+='</g>'
 for(const q of annotate)body+=text(X(q.x),Y(q.y),q.label,12,q.align||'start',`fill="${q.color||muted}"`)
 body+=line(L,T,L,B,c0,1.55)+line(L,B,R,B,c0,1.55)
 for(const v of yy)body+=line(L-6,Y(v),L,Y(v),c0,1.4)+text(L-10,Y(v)+4.2,tick(v),12.2,'end')
 for(const [i,v] of xx.entries())body+=line(X(v),B,X(v),B+5,c0,1.4)+text(X(v),B+21,labelsX?labelsX[i]:tick(v),12.2,'middle')
 body+=text(mid,B+43,short(xlabel,51),13.2,'middle')+text(15,(B+T)/2,short(ylabel,37),13.2,'middle',`transform="rotate(-90 15 ${(B+T)/2})"`)
 return letter=>frame(body,title,letter,caption)
}
export function interval({title,rows,xlabel='',zero=true,caption='',max=12,fmt=tick}){
 const colors=palette(),d=rows.slice(0,max).filter(r=>valid(r.v))
 const sourceDomain=domain(d.flatMap(r=>[r.v,r.lo,r.hi]),zero)
 const a=nice(sourceDomain,4,zero&&sourceDomain[0]===0?0:.025)
 const L=160,R=431,T=43,B=caption?309:328,X=scale(a.range,L,R),step=(B-T)/Math.max(1,d.length)
 let body=zero?line(X(0),T,X(0),B,muted,1.4,'stroke-dasharray="5 4"'):''
 for(const [i,r] of d.entries()){
   const y=T+(i+.5)*step,co=r.color||colors[i%2]
   body+=text(L-10,y+4,short(r.key,21),12.2,'end')
   if(valid(r.lo)&&valid(r.hi))body+=line(X(r.lo),y,X(r.hi),y,co,2.3)+line(X(r.lo),y-4,X(r.lo),y+4,co,1.8)+line(X(r.hi),y-4,X(r.hi),y+4,co,1.8)
   else if(zero)body+=line(X(0),y,X(r.v),y,co,1.7)
   body+=dot(X(r.v),y,5.1,co,r.key+': '+tick(r.v),r.shape||0,.99)+text(W-6,y+4,typeof r.v==='number'&&String(fmt(r.v)).length>7?String(+r.v.toPrecision(3)).replace(/^-/,'−'):fmt(r.v),12.2,'end')
 }
 body+=line(L,B,R,B,c0,1.5)
 for(const v of a.ticks)body+=line(X(v),B,X(v),B+6,c0,1.4)+text(X(v),B+21,tick(v),12.2,'middle')
 body+=text((L+R)/2,B+43,short(xlabel,45),13.1,'middle')
 return letter=>frame(body,title,letter,caption)
}
export function matrix({title,rows,cols,values,colors=palette(),caption='',max=1,min=-1,show=true,digits=2}){
 const L=100,T=39,R=478,B=caption?279:300,w=(R-L)/cols.length,a=(B-T)/rows.length
 const ramp=u=>u<0?colors[0]:colors[1],zero=min<0&&max>0?0:min
 let s=''
 for(const [i,name] of rows.entries()){
    const y=T+i*a
    if(a>=11||i%Math.ceil(11/a)===0)s+=text(L-7,y+a*.5+4,short(name,14),11.5,'end')
    for(const [j,col] of cols.entries()){
      const x=L+j*w,v=values[i][j],u=valid(v)?(v-zero)/((v<zero?zero-min:max-zero)||1):0
      s+=`<rect x="${x}" y="${y}" width="${w}" height="${a}" fill="${valid(v)?ramp(u):'#cad2d7'}" fill-opacity="${valid(v)?Math.min(1,Math.abs(u)):.55}" stroke="white" stroke-width="${Math.min(.8,w/12)}"><title>${h(name+' / '+col+' · '+(valid(v)?tick(v):'NA'))}</title></rect>`
      if(show&&a>13&&w>31)s+=text(x+w/2,y+a*.5+4,valid(v)?digits===0?Math.round(v):v.toFixed(digits):'—',11.5,'middle',Math.abs(u)>.7?'fill="white"':'')
    }
 }
 for(const [j,name] of cols.entries()){
    const u=L+(j+.5)*w,v=B+9
    if(w<13&&j%Math.ceil(13/w))continue
    s+=text(u,v,short(name,10),11.5,'end',`transform="rotate(-45 ${u} ${v})"`)
 }
 const y=caption?350:370
 for(let i=0;i<=100;i++){
    const z=min+(max-min)*i/100,r=(z-zero)/((z<zero?zero-min:max-zero)||1)
    s+=`<rect x="${L+100+1.52*i}" y="${y-9}" width="1.62" height="9" fill="${ramp(r)}" fill-opacity="${Math.abs(r)}"/>`
 }
 s+=text(L+91,y,tick(min),11.5,'end')+text(L+263,y,tick(max),11.5)
 return letter=>frame(s,title,letter,caption)
}
