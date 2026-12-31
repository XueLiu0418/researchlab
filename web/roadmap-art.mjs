import {h} from './labkit.mjs?v=177c2bbdd63b0f'
import {abstractLayouts,themes,checkPlot} from './roadmap-plan.mjs?v=177c2bbdd63b0f'
export const ink='#152942',muted='#50627a',rule='#c5d1e0',white='#ffffff'
const digit=i=>String(i+1).padStart(2,'0')
const r=n=>Math.round(n*100)/100
function measure(s,b=false){
 let u=0
 for(const c of s){
   const k=c.codePointAt(0)
   u+=k>=0x2e80?1.03:/[\s!iI.,:;'’|lt]/.test(c)?.32:/[mwMW%&@]/.test(c)?.91:/[A-Z]/.test(c)?.72:/[0-9]/.test(c)?.575:k>255?.8:.55
 }
 return u*(b?1.05:1)
}
export function wrapText(text,width,pt=19,b=false){
 const lines=[]
 for(const para of String(text).split(/\n/)){
    let line='',start=lines.length
    const run=u=>measure(u,b)*pt
    for(const raw of para.match(/[A-Za-z0-9+\-_%.,@/²³’']+|\s+|[^\s]/gu)||[]){
       const q=/^\s+$/.test(raw)?' ':raw
       if(!line&&!q.trim())continue
       if(run(line+q)<=width){line+=q;continue}
       if(/^[，。；）】！、！？：”]$/.test(q)&&line.length>1){lines.push(line.slice(0,-1).trimEnd());line=line.slice(-1)+q;continue}
       if(line)lines.push(line.trimEnd())
       line=''
       for(const c of q.trimStart()){
         if(line&&run(line+c)>width){lines.push(line);line=''}
         line+=c
       }
    }
    if(line.trim())lines.push(line.trimEnd())
    if(lines.length-start>=2){
       const j=lines.length-1,short=lines[j],prev=lines[j-1]
       if(/[\u3400-\u9fff]/.test(short)&&run(short)<width*.34){
         const z=prev+short
         let best=Math.abs(run(prev)-run(short))
         for(let i=Math.max(1,Math.floor(z.length*.28));i<prev.length;i++){
           if(/[\uD800-\uDBFF（《「“]/.test(z[i-1])||/[，。；）】！、！？：”]/.test(z[i])||/[A-Za-z0-9]/.test(z[i-1])&&/[A-Za-z0-9]/.test(z[i]))continue
           const u=z.slice(0,i).trimEnd(),v=z.slice(i).trimStart(),d=Math.abs(run(u)-run(v))
           if(d<best&&run(v)<=width&&u&&v){lines[j-1]=u;lines[j]=v;best=d}
         }
       }
    }
 }
 return lines
}
function prepare(value,w,h,size,bold,min=13){
 let lines,pt=size
 for(;;){
   lines=wrapText(value,w,pt,bold)
   if(lines.length*pt*1.33<=h+.3||pt<=min)break
   pt=Math.max(min,pt-.5)
 }
 const capacity=Math.max(1,Math.floor((h+.3)/pt/1.33)),over=lines.length>capacity
 if(over){lines=lines.slice(0,capacity);lines[capacity-1]=lines.at(-1).replace(/.{1,2}$/u,'…')}
 return {lines,pt,over,lh:r(pt*1.33)}
}
const tone=(q,p)=>'#'+[0,1,2].map(j=>Math.round(255*(1-p)+parseInt(q.slice(1+2*j,3+2*j),16)*p).toString(16).padStart(2,'0')).join('')
const lum=c=>[.2126,.7152,.0722].reduce((a,v,i)=>{const s=parseInt(c.slice(i*2+1,i*2+3),16)/255;return a+v*(s<=.04045?s/12.92:((s+.055)/1.055)**2.4)},0)
export const readable=c=>lum(c)>.18?'#111b2a':white
export function routeScene(p){
 const en=p.lang==='en',t=(cn,ee)=>en?ee:cn,abs=abstractLayouts.includes(p.layout),q=p.tone==='custom'?p.custom:themes[p.tone].slice(2)
 const [a,b]=q,soft=q[2]||tone(a,.10),sand=q[3]||tone(b,.11),line=q[4]||tone(a,.67),dark=lum(a)<.32?a:ink,accent=lum(b)<.29?b:ink
 const items=[],alerts=[]
 const W=1200
 let H=0,mm=p.layout==='journal'?180:p.layout==='horizontal'?190:183
 const box=(x,y,w,h,fill,border='',sw=1,id='',extra={})=>items.push({type:'rect',x,y,w,h,fill,border,sw,id,...extra})
 const point=(x,y,w,color=dark,border='',sw=1,id='')=>box(x-w/2,y-w/2,w,w,color,border,sw,id,{type:'ellipse'})
 const text=(id,value,x,y,w,h,pt=18,opt={})=>{
    value=String(value??'')
    if(!value&&opt.empty)value=t('待补充','To complete')
    const pad=opt.pad??0,fs=pt*(opt.fixed?1:p.font||1),s=prepare(value,w-pad*2,h-2,fs,!!opt.bold,Math.min(fs,opt.min||13))
    if(s.over)alerts.push({id,value,code:'overflow',text:t('内容超出可用空间，请缩短或换版式。','Text exceeds available space. Shorten it or change the layout.')})
    items.push({type:'text',id,value,x,y,w,h,color:opt.color||ink,align:opt.align||'left',vertical:opt.vertical||'middle',bold:!!opt.bold,pad,...s,fill:opt.fill||'',border:opt.border||'',sw:opt.sw??1,rad:opt.rad||0,click:opt.click??id})
 }
 const edge=(points,color=line,sw=1.55,arrow=false,from='',to='',dash='')=>{
   const z=points.filter((a,i)=>!i||a.some((v,j)=>v!==points[i-1][j]))
   if(z.length>1)items.push({type:'line',points:z,color,sw,arrow,from,to,dash})
 }
 const seg=(x,y,u,v,c=rule,sw=1.15,arrow=false,from='',to='',dash='')=>edge([[x,y],[u,v]],c,sw,arrow,from,to,dash)
 const num=(n,x,y,invert=false)=>{
   point(x,y,32,invert?a:white,a,1.6)
   text('',digit(n),x-16,y-15,32,30,14.5,{bold:true,align:'center',color:invert?readable(a):dark,fixed:true})
 }
 const title=(x=30,y=17,v=W-60)=>{text('title',p.title,x,y,v,78,31,{bold:true,color:ink,min:18})}
 const footer=(top)=>{
    if(p.showSource&&p.content.sources){seg(30,top,W-30,top);text('sources',p.content.sources,30,top+6,W-60,37,14,{color:muted});return top+52}
    return top+11
 }
 const nodeID=(i,j)=>'n'+i+'_'+j
 const heading=(s,i,x,y,w,h,opt={})=>text('s'+i,s.title,x,y,w,h,20,{bold:true,color:dark,...opt})
 const node=(s,i,j,x,y,w,h,opt={})=>text(nodeID(i,j),s.nodes[j].text,x,y,w,h,18.5,{align:'center',pad:12,fill:white,border:line,sw:1.35,rad:3,...opt})
 const guard=(s,i,x,y,w,h,pt=16.5)=>text('c'+i,s.check,x,y,w,h,pt,{color:muted,pad:8})
 const header=()=>{
    box(30,19,5,65,a)
    title(49,11,W-80)
    seg(30,103,W-30,103,a,1.7)
 }
 const inherited=p.stages,checks=p.showChecks&&inherited.some(s=>s.check)
 const heightOf=(v,w,pt)=>wrapText(v,w,pt*p.font).length*pt*p.font*1.34
 const rowH=(s,w,low=68)=>Math.max(low,...s.nodes.map(n=>heightOf(n.text,w-28,18.5)+19))
 function forkJoin(){
    const left=177,right=checks?934:W-30,mid=(left+right)/2,span=right-left
    let y=144
    if(checks){text('',t('核对要点','Checkpoints'),961,105,200,36,15,{bold:true,color:accent});seg(948,122,948,124,rule)}
    for(const [i,s] of inherited.entries()){
       const len=s.nodes.length,gap=14,w=(span-(len-1)*gap)/len,nw=len===1?Math.min(585,w):w
       const h=Math.min(162,Math.max(rowH(s,nw,62),checks?heightOf(s.check,187,16.5)+14:0,48))
       const rows=s.nodes.map((_,j)=>mid-span/2+(w+gap)*j+w/2)
       const hub=y+h+30
       if(i===0&&len>1){
          seg(rows[0],y-16,rows.at(-1),y-16,line,1.6)
          for(const [j,x] of rows.entries())seg(x,y-16,x,y,line,1.6,true,'',nodeID(i,j))
       }
       if(i>0){
          const r0=inherited[i-1].nodes.length
          if(len>1){
             seg(rows[0],y-19,rows.at(-1),y-19,line,1.65)
             seg(mid,y-36,mid,y-19,line,1.65)
             for(const [j,x] of rows.entries())seg(x,y-19,x,y,line,1.6,true,'',nodeID(i,j))
          }else seg(mid,y-(r0===1?66:36),mid,y,line,1.65,true,r0===1?nodeID(i-1,0):'',nodeID(i,0))
       }
       if(i<inherited.length-1){
          if(len>1||inherited[i+1].nodes.length>1)for(const [j,x] of rows.entries())seg(x,y+h,x,hub,line,1.65,false,nodeID(i,j))
          if(len>1){seg(rows[0],hub,rows.at(-1),hub,line,1.65);point(mid,hub,6.5,line)}
       }
       if(i)seg(30,y-29,158,y-29,rule)
       text('','0'.repeat(i<9?1:0)+(i+1),30,y,125,23,14.5,{bold:true,color:accent,fixed:true})
       heading(s,i,30,y+22,135,h-16,{vertical:'top'})
       if(checks){seg(952,y+3,952,y+h-3,tone(b,.55),2.3);guard(s,i,958,y,215,h)}
       for(const [j,x] of rows.entries()){
          const key=len===1&&(i===0||i===inherited.length-1)
          node(s,i,j,x-nw/2,y,nw,h,{fill:key?a:len===1?soft:white,border:key?a:line,bold:key,color:key?readable(a):ink})
       }
       y+=h+(i===inherited.length-1?29:66)
    }
    H=footer(y)
 }
 function spine(){
    let y=120
    const end=checks?906:1168
    if(checks)text('',t('本阶段核对','Review'),933,105,234,37,15,{bold:true,color:accent})
    y+=23
    for(const [i,s] of inherited.entries()){
       const count=s.nodes.length,cols=count===4?2:count,nr=Math.ceil(count/cols)
       const w=(end-269-12*(cols-1))/cols,h=Math.min(143,rowH(s,w,57)),total=nr*h+(nr-1)*9,m=y+total/2
       if(i<inherited.length-1)seg(51,m+15,51,y+total+40,line,1.55,true)
       if(i)seg(51,y,51,m-15,line,1.55)
       num(i,51,m,true);heading(s,i,86,y,164,total)
       s.nodes.forEach((_,j)=>{const k=j%cols,l=Math.floor(j/cols)
         const x=269+k*(w+12),yy=y+l*(h+9)
         node(s,i,j,x,yy,w,h,{border:'',fill:soft,align:'left',pad:16})
         box(x,yy,3,h,a)
       })
       if(checks)guard(s,i,929,y,238,total)
       if(i<inherited.length-1)seg(81,y+total+20,W-30,y+total+20)
       y+=total+(i===inherited.length-1?27:40)
    }
    H=footer(y)
 }
 function matrix(){
   const x=checks?856:1170,third=x+25
   let y=155
   box(30,110,1140,45,soft)
   for(const [k,left,w0] of [[t('研究阶段','Stage'),45,171],[t('研究内容与方法','Planned tasks and methods'),294,460],...(checks?[[t('核对与交付','Review and output'),third,258]]:[])])text('',k,left,111,w0,42,17,{bold:true,color:dark})
   for(const [i,s] of inherited.entries()){
     const widths=x-336
     const sizes=s.nodes.map(n=>Math.min(126,Math.max(34,heightOf(n.text,widths,19)+6)))
     const h=Math.max(82,sizes.reduce((u,v)=>u+v,0)+24)
     num(i,59,y+h/2);heading(s,i,91,y+9,174,h-18)
     let y0=y+(h-sizes.reduce((u,v)=>u+v,0))/2
     s.nodes.forEach((n,j)=>{
       point(300,y0+sizes[j]/2,7,j?line:b)
       text(nodeID(i,j),n.text,320,y0,widths,sizes[j],19)
       y0+=sizes[j]
     })
     if(checks)guard(s,i,third-5,y+7,284,h-14,17.5)
     y+=h;seg(30,y,W-30,y,i===inherited.length-1?a:rule,i===inherited.length-1?1.7:1)
   }
   H=footer(y+16)
 }
 function timeline(){
   const per=inherited.length<=4?inherited.length:inherited.length===5?5:Math.min(4,Math.ceil(inherited.length/Math.ceil(inherited.length/4)))
   let top=126
   for(let start=0;start<inherited.length;start+=per){
     const stages=inherited.slice(start,start+per),width=(1140-(stages.length-1)*26)/stages.length
     const heights=stages.map(s=>s.nodes.map(n=>Math.min(159,Math.max(42,heightOf(n.text,width-39,18)+16))))
     const bh=Math.max(...heights.map(a=>a.reduce((p,q)=>p+q,0)))+20
     const foot=checks?Math.min(160,Math.max(81,...stages.map(s=>heightOf(s.check,width-23,16)+19))):0
     const end=top+135+bh
     stages.forEach((s,j)=>{
       const x=30+j*(width+26),i=start+j,mid=x+width/2
       if(j<stages.length-1)seg(mid+18,top+23,mid+width+7,top+23,line,1.55,true)
       num(i,mid,top+23,true)
       heading(s,i,x+2,top+44,width-4,76,{align:'center'})
       seg(x,top+127,x+width,top+127,a,2)
       let yy=top+137
       s.nodes.forEach((n,k)=>{
         const hh=heights[j][k]
         if(k)seg(x,yy,x+width,yy,rule)
         point(x+9,yy+hh/2,6.5,k?a:b)
         text(nodeID(i,k),n.text,x+24,yy,width-30,hh,18)
         yy+=hh
       })
       if(checks){box(x,end,width,foot,soft);guard(s,i,x+4,end,width-8,foot,16)}
     })
     top=end+foot+25
     if(start+per<inherited.length){seg(30,top,1170,top,rule);top+=15}
   }
   H=footer(top)
 }


 function levels(){
   let y=125
   const stages=inherited.slice().reverse(),g=528
   for(const [u,s] of stages.entries()){
     const i=stages.length-1-u
     const pad=(stages.length===1?0:i/(stages.length-1))*Math.min(140,1180-s.nodes.length*235)
     const x=32+pad/2,end=(checks?947:1167)-pad/2
     const count=s.nodes.length,cols=count>3?2:count
     const w=(end-x-178-12*cols)/cols
     const h=Math.min(138,rowH(s,w,62)),hh=(count===4?h*2+10:h)+24
     box(x,y,end-x,hh,u===0?a:soft)
     text('','0'.repeat(i<9?1:0)+(i+1),x+16,y+11,74,28,15,{fixed:true,bold:true,color:u?accent:readable(a)})
     heading(s,i,x+16,y+38,145,hh-39,{vertical:'top',color:u?dark:readable(a)})
     s.nodes.forEach((_,j)=>node(s,i,j,x+171+(j%cols)*(w+12),y+12+Math.floor(j/cols)*(h+10),w,h,{border:'',rad:0,fill:white,pad:9}))
     if(checks){seg(end+6,y+hh/2,968,y+hh/2,line,1.3);guard(s,i,970,y,204,hh)}
     y+=hh
     if(i>0)seg(checks?g-35:600,y+30,checks?g-35:600,y,line,2,true)
     y+=30
   }
   H=footer(y)
 }
 function lanes(){
   const rows=Math.ceil(inherited.length/4),per=Math.ceil(inherited.length/rows)
   let y=130
   for(let j0=0;j0<inherited.length;j0+=per){
     const block=inherited.slice(j0,j0+per),count=block.length
     const gap=62,w=(1140-(count-1)*gap)/count
     const heights=block.map(s=>Math.min(137,rowH(s,w,59)))
     const maxHeight=Math.max(...block.map((s,i)=>(heights[i]+17)*s.nodes.length-17))
     const foot=checks?Math.min(155,Math.max(82,...block.map(s=>heightOf(s.check,w-25,16.5)+22))):0
     const center=y+106+maxHeight/2
     block.forEach((s,k)=>{
       const x=30+(w+gap)*k,i=j0+k,h=heights[k]
       box(x,y,w,72,soft)
       text('',digit(i),x+11,y+12,40,48,16,{color:accent,bold:true})
       heading(s,i,x+48,y+2,w-56,67)
       const mids=s.nodes.map((n,m)=>center+(m-(s.nodes.length-1)/2)*(h+17))
       if(k>0){seg(x-17,mids[0],x-17,mids.at(-1),line,1.55);point(x-17,center,5,line)}
       if(k<count-1){
         seg(x+w+17,mids[0],x+w+17,mids.at(-1),line,1.55)
         seg(x+w+17,center,x+w+gap-17,center,line,1.55,true)
         point(x+w+17,center,5,line)
       }
       s.nodes.forEach((n,m)=>{
          const cy=mids[m],id=nodeID(i,m)
          if(k>0)seg(x-17,cy,x,cy,line,1.6,true,'',id)
          if(k<count-1)seg(x+w,cy,x+w+17,cy,line,1.6,false,id,'')
          node(s,i,m,x,cy-h/2,w,h,{border:line,fill:white,pad:10})
       })
       if(checks){
          const ty=y+maxHeight+129
          seg(x,ty,x+w,ty,rule)
          guard(s,i,x,ty+4,w,foot-3)
       }
     })
     y+=maxHeight+130+foot+33
     if(j0+per<inherited.length){seg(30,y-14,1170,y-14,a,1.5);y+=10}
   }
   H=footer(y)
 }
 const story={...p.content}
 if(story.population)story.methods=[story.population,story.methods].filter(Boolean).join(en?'. ':'。')
 function meta(id,title0,x,y,w,h,pt=20){
    const missing=!story[id]?.trim()
    text('',title0,x,y,w,26,16.7,{color:accent,bold:true})
    text(id,story[id]||t('待作者补充','Awaiting study details'),x,y+31,w,h-31,pt,{vertical:'top',color:missing?muted:ink})
 }
 function picture(x,y,w,h){
   if(p.figure){
      const f=p.figure,[,,ww,hh]=f.vb,k=Math.min(w/ww,h/hh)
      items.push({type:'image',id:'plot',x:x+(w-ww*k)/2,y:y+(h-hh*k)/2,w:ww*k,h:hh*k,asset:f})
      return
   }
   let plot
   try{plot=checkPlot(p.plot,en)}catch{}
   if(!plot){
     const count=inherited.length,cols=count>Math.floor(h/49)?2:1,rows=Math.ceil(count/cols)
     const step=h/rows,cw=w/cols
     for(let j=0;j<count;j++){
       const stage=inherited[j],c=Math.floor(j/rows),r=j%rows
       const cx=x+21+c*cw,cy=y+step*(r+.5),span=cw-51
       if(r+1<rows&&j+1<count&&step>39)seg(cx,cy+16,cx,cy+step-16,line,1.65,true)
       if(r===0&&c)seg(x+c*cw-7,y+4,x+c*cw-7,y+h-6,rule)
       num(j,cx,cy,j===0||j===count-1)
       const rich=step>=78&&cw>=340&&stage.nodes.length
       if(rich){
         heading(stage,j,cx+29,cy-33,span-6,31,{color:dark})
         text('n'+j+'_0',stage.nodes[0].text,cx+29,cy-2,span-6,36,16.4,{color:muted})
       }else heading(stage,j,cx+29,cy-step*.47,span-7,step*.94,{color:ink})
     }
     return
   }
   const {rows,axis,ref}=plot
   const low=Math.min(...rows.map(q=>q.low),ref??Infinity),high=Math.max(...rows.map(q=>q.high),ref??-Infinity),delta=(high-low||Math.abs(low)*.2||1)*.11
   const left=low-delta,right=high+delta
   const leftPad=Math.min(w*.34,Math.max(66,...rows.map(q=>measure(q.name)*16+21)))
   const valWidth=Math.min(w*.18,Math.max(47,...rows.map(q=>measure(q.value,true)*16+4)))
   const minX=x+leftPad,maxX=x+w-valWidth-10,X=v=>minX+(v-left)*(maxX-minX)/(right-left)
   const y0=y+45,y1=y+h-31,usable=y1-y0
   text('plot',axis,x,y,w,40,17.3,{bold:true,color:dark})
   const step0=Math.pow(10,Math.floor(Math.log10((right-left)/4)))
   const step=([1,2,2.5,5,10].map(k=>k*step0).find(f=>(right-left)/f<=(w<420?3.7:5.4))||10*step0)
   for(let n=Math.ceil(left/step),z=0;n<=Math.floor(right/step)&&z<12;n++,z++){
      const x0=X(n*step)
      seg(x0,y0,x0,y1,rule,1)
      text('',String(+(n*step).toPrecision(5)),x0-30,y1+2,60,26,14.2,{align:'center',color:muted,fixed:true})
   }
   if(ref!==null)seg(X(ref),y0,X(ref),y1,muted,1.65,false,'','','5 3')
   seg(minX,y1,maxX,y1,muted,1.35)
   rows.forEach(({name,value,v,low,high},i)=>{
     const step=usable/rows.length,cy=y0+step*(i+.5),size=Math.max(10,Math.min(16,step*.68))
     text('plot'+i,name,x,cy-step*.49,leftPad-11,step*.98,size,{align:'right',click:'plot',min:10,fixed:true})
     seg(X(low),cy,X(high),cy,a,2.15)
     for(const e of [low,high])seg(X(e),cy-5,X(e),cy+5,a,1.65)
     point(X(v),cy,Math.min(13,step*.54),b,white,1.3)
     text('',value,maxX+6,cy-step*.49,valWidth,step*.98,size,{bold:true,align:'right',click:'plot',min:10,fixed:true})
   })
 }
 function abstract(){
    const footerLine=(y,h,srcW=348)=>{
      seg(30,y,1170,y,rule,1.3)
      const withLink=p.showSource&&story.sources
      text('limits',story.limits||t('研究局限待核对','Limitations pending review'),30,y+4,withLink?1114-srcW:1140,h-6,15,{color:muted})
      if(withLink)text('sources',story.sources,1170-srcW,y+4,srcW,h-6,14.6,{color:dark,align:'right'})
    }
    const label=(x,y,w,title)=>{text('',title,x,y,w,31,18,{bold:true,color:accent})}
    const takeaway=(y,h)=>{
      box(30,y,1140,h,soft);box(30,y,6,h,a)
      text('',t('核心结论','Take-home message'),53,y+3,195,h-6,18,{bold:true,color:dark})
      text('takeaway',story.takeaway||t('待根据核实后的结果撰写','Pending review of the study findings'),254,y+4,894,h-8,23,{color:ink,bold:!!story.takeaway})
    }
    if(p.layout==='journal'){
      H=733.33
      header()
      label(32,122,300,t('研究问题','Key question'))
      text('question',story.question||p.title,31,165,335,122,23,{bold:true,vertical:'top'})
      seg(32,303,362,303,rule,1.4)
      meta('methods',t('研究设计','Study design'),32,327,328,183,20.5)
      seg(389,126,389,514,rule)
      label(415,122,730,t('主要发现','Key finding'))
      text('results',story.results||t('结果待补充，当前展示拟定流程。','Results pending. The planned workflow is shown.'),415,162,747,82,22.5,{bold:!!story.results,vertical:'top'})
      picture(415,249,744,266)
      takeaway(544,103)
      footerLine(669,59)
    }else if(p.layout==='horizontal'){
      H=479.82
      box(30,20,4,54,a)
      text('title',p.title,49,13,1119,67,28,{color:ink,bold:true})
      seg(30,90,1170,90,a,1.6)
      meta('question',t('研究问题','Question'),32,103,278,115,19)
      meta('methods',t('研究设计','Study design'),32,228,278,143,18.5)
      seg(327,115,327,361,rule)
      picture(345,102,482,260)
      seg(845,115,845,361,rule)
      meta('results',t('主要发现','Finding'),869,103,289,129,19)
      meta('takeaway',t('结论','Interpretation'),869,242,289,132,18)
      footerLine(388,75,313)
    }else{
      H=850
      header()
      picture(42,132,720,449)
      seg(788,131,788,584,rule)
      meta('question',t('研究问题','Question'),815,125,344,136,20)
      meta('methods',t('研究方法','Methods'),815,271,344,155,19.5)
      meta('results',t('结果','Finding'),815,437,344,151,19.5)
      takeaway(622,112)
      footerLine(759,76)
    }
 }
 if(abs)abstract()
 else{
   header()
   ;({flow:forkJoin,matrix,spine,lanes,timeline,levels})[p.layout]()
 }
 if(H>2060){mm=Math.min(183,253*W/H);alerts.push({id:'height',text:t('此图较长，建议拆成两幅或使用横向版式。','Long figure. Split it or try a landscape layout.'),code:'height'})}
 return {W,H:r(H),mm:r(mm),items,alerts,title:p.title,lang:p.lang,description:abs?[story.question,story.methods,story.results,story.takeaway,story.limits].filter(Boolean).join(' '):inherited.map(s=>s.title+' · '+s.nodes.map(q=>q.text).join(' / ')).join(' → ')}
}
export function tipPoints(p,q,width){
 const dx=q[0]-p[0],dy=q[1]-p[1],l=Math.sqrt(dx*dx+dy*dy)||1,k=Math.min(.7,(6+width*1.4)/l)
 const x=q[0]-dx*k,y=q[1]-dy*k
 return [[x-dy*k*.44,y+dx*k*.44],q,[x+dy*k*.44,y-dx*k*.44]]
}
const coords=a=>a.map(p=>p.map(r).join(',')).join(' ')
export function drawScene(sc,select=false){
 const {W,H,items,mm}=sc
 const root=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${mm}mm" height="${r(H*mm/W)}mm" role="img" aria-label="${h(sc.title)}" font-family="Arial, Microsoft YaHei, Noto Sans CJK SC, sans-serif" fill="${ink}"><title>${h(sc.title)}</title><desc>${h(sc.description)}</desc><rect width="${W}" height="${H}" fill="white"/>`
 return root+items.map(it=>{
   const {x,y,w,h:ht,type,id,fill,border,sw}=it
   const paint=`fill="${fill||'none'}"${border?' stroke="'+border+'" stroke-width="'+sw+'"':''}`
   const attrs=select&&it.click?` data-select="${h(it.click)}"`:''
   if(type==='line'){
      const a=it.points
      return `<polyline points="${coords(a)}" stroke="${it.color}" fill="none" stroke-width="${sw}" stroke-linejoin="round"${it.dash?' stroke-dasharray="'+it.dash+'"':''}/>`+(it.arrow?`<polygon points="${coords(tipPoints(a.at(-2),a.at(-1),sw))}" fill="${it.color}"/>`:'')
   }
   if(type==='ellipse')return `<ellipse cx="${r(x+w/2)}" cy="${r(y+ht/2)}" rx="${r(w/2)}" ry="${r(ht/2)}" ${paint}/>`
   if(type==='image'){
     const f=it.asset
     return `<g${select?' data-select="plot"':''}>`+(f.raster&&f.url?`<image x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(ht)}" href="${h(f.url)}"/>`:`<g transform="translate(${r(x)} ${r(y)}) scale(${w/f.vb[2]}) translate(${-f.vb[0]} ${-f.vb[1]})">${f.svg.replace(/^<svg\b[^>]*>/i,v=>v.replace(/^<svg\b/,'<g').replace(/\s(?:viewBox|width|height|xmlns)="[^"]*"/g,'')).replace(/<\/svg>\s*$/,'</g>')}</g>`)+'</g>'
   }
   const rect=`<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(ht)}" rx="${it.rad||0}" ${paint}/>`
   if(type==='rect')return rect
   const align=it.align==='center'?'middle':it.align==='right'?'end':'start'
   const X=r(align==='middle'?x+w/2:align==='end'?x+w-it.pad:x+it.pad)
   const y0=y+(it.vertical==='top'?0:(ht-it.lines.length*it.lh)/2)+it.lh/2+.346*it.pt
   return `<g${attrs}>${fill||border||select&&it.click?rect:''}${it.lines.map((s,j)=>`<text x="${X}" y="${r(y0+j*it.lh)}" text-anchor="${align}" fill="${it.color}" font-weight="${it.bold?'bold':'normal'}" font-size="${r(it.pt)}">${h(s)}</text>`).join('')}</g>`
 }).join('')+'</svg>'
}
