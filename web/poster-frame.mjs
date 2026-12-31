import {t} from './labkit.mjs?v=177c2bbdd63b0f'
// Map the current study to the measured panels of a private slide.
// Decorative artwork is separate from all text, plots, links and author information.
export function frameLayout(p,tools){
 const {w,h,block,box,image,figure,qrData,linesFor,issues,names}=tools
 const info=p.frame.info,s=p.text,blue=p.base,ink='#192c40'
 const dims=a=>a.map((x,i)=>x*(i%2?h:w)/1000)
 const bg=block('_design',0,0,w,h,false)
 bg.items.push({type:'image',x:0,y:0,w,h,key:'frame'})
 const maxY=h*info.header/1000
 const hdr=info.dark?'#ffffff':blue
 const marginX=w*.028,logoW=p.logo?Math.min(maxY*.91,w*.17):0
 if(p.logo){
    const l=block('logo',info.logoRight?w-logoW-marginX:marginX,5,logoW,maxY-10)
    if(info.dark)l.items.push({type:'rect',x:0,y:0,w:l.w,h:l.h,fill:'#ffffff'})
    image(l,p.logo,2,2,l.w-4,l.h-4,'logo')
 }
 const start=marginX+(info.logoRight||!logoW?0:logoW+9)
 const width=w-2*marginX-(logoW?logoW+9:0)
 const pct=info.dark?.91:.88
 const headerRows=['authors','affiliation'].filter(k=>s[k].trim())
 const authorH=headerRows.length?Math.min(maxY*.355,Math.max(19,maxY*.19)*headerRows.length):0
 const ttl=block('title',start,maxY*.026,width,maxY*pct-authorH)
 box(ttl,s.title,0,0,ttl.w,ttl.h,Math.min(27.8,maxY*.355)*p.heading,{bold:true,lh:1.1,min:10.2,serif:p.type==='serif',middle:true,center:info.dark,fill:hdr})
 headerRows.forEach((key,i)=>{
   const dy=authorH/headerRows.length,tx=block(key,start,maxY*.026+maxY*pct-authorH+dy*i,width,dy)
   box(tx,s[key],0,0,tx.w,tx.h,Math.min(key==='authors'?10.25:8.65,dy*.73),{bold:key==='authors',lh:1.12,min:4.5,middle:true,center:info.dark,fill:hdr})
 })
 const qr=qrData(s.link.trim())
 if(s.link&&!qr)issues.push({id:'link',hard:true,msg:t('二维码需要有效的 HTTPS 地址。','A valid HTTPS link is required for the QR code.')})
 const panels=info.panels.map(a=>({...a,fields:a.fields.slice()}))
 const ownerOf=k=>panels.find(q=>q.fields.includes(k))
 const take=(k,target)=>{const from=ownerOf(k);if(!from||from===target)return;from.fields=from.fields.filter(x=>x!==k);target.fields.push(k)}
 const count=p.figures.length
 const secondary=ownerOf('more')
 if(secondary&&count<2){
   secondary.fields.length=0
   if(ownerOf('results').fields.includes('art'))take('results',secondary)
   else take('contact',secondary)
 }
 if(!ownerOf('event'))ownerOf('contact').fields.push('event')
 const tags={
   ...names,
   event:t('会议','Meeting'),contact:t('联系','Contact'),sources:t('文献与来源','Sources'),
   art:t('研究图表','Figures'),more:t('研究图表','Figures'),question:t('研究问题','Question'),
   methods:t('方法','Methods'),results:t('研究结果','Results'),limits:t('局限','Limits'),
   takeaway:t('核心发现','Key finding'),conclusion:t('结论','Conclusion')
 }
 const titleFor=k=>p.titles[k]||tags[k]
 const intro=ownerOf('art'),other=ownerOf('more')
 const area=a=>a.box[2]*a.box[3]
 const share=other?Math.max(1,Math.min(count-1,Math.round(count*area(intro)/(area(intro)+area(other))))):count
 const captionRange=(a,b)=>a===b?'':String.fromCharCode(65+a)+(b-a>1?'–'+String.fromCharCode(64+b):'')
 function figures(start,end,x,y,bw,bh){
   if(!count){figure(0,x,y,bw,bh);return}
   const n=end-start
   if(n<1)return
   // Favour the largest use of available picture space while keeping captions readable.
   const sep=Math.min(7*p.gutter,bh*.045,bw*.044)
   let best=-1,cc=1
   for(let c=1;c<=Math.min(3,n);c++){
      if(p.grid&&c!==Math.min(n,p.grid))continue
      const rows=Math.ceil(n/c),H=(bh-sep*(rows-1))/rows
      let fit=0
      for(let j=0;j<n;j++){
         const a=p.figures[start+j],num=Math.min(c,n-c*Math.floor(j/c)),W=(bw-sep*(num-1))/num,r=a.vb[2]/a.vb[3]
         const pad=a.caption?Math.min(H*.33,Math.max(16,linesFor(a.caption,Math.max(16,W-18),7.4*p.body,false).length*9.4*p.body+2)):0
         const height=Math.max(1,H-pad-5)
         const used=Math.min(W,height*r)*Math.min(height,W/r)
         fit+=Math.sqrt(used)*(H<50?.56:1)*(W<82?.72:1)
      }
      if(fit>best){cc=c;best=fit}
   }
   const rows=Math.ceil(n/cc),H=(bh-sep*(rows-1))/rows
   for(let j=0;j<n;j++){
     const row=Math.floor(j/cc),num=Math.min(cc,n-row*cc),W=(bw-sep*(num-1))/num
     figure(start+j,x+(j%cc)*(W+sep),y+row*(H+sep),W,H)
   }
 }
 for(const [i,zone] of panels.entries()){
    let [x,y,bw,bh]=dims(zone.box)
    const keys=zone.fields,first=keys[0],hasImages=keys.some(k=>k==='art'||k==='more')
    const graphicOnly=first==='art'||first==='more',begin=first==='more'?share:0,end=first==='more'?count:share
    const title=titleFor(first)+(graphicOnly&&count?'  '+captionRange(begin,end):'')
    const padX=Math.min(8.5,Math.max(4.9,bw*.039))*p.gutter
    const padY=Math.min(6.8,bh*.052)*p.gutter
    if(zone.band){
       const [tx,ty,tw,th]=dims(zone.band)
       const tt=block('_title'+i,tx,ty,tw,th,false)
       const inset=tw<125?4.2:7.25
       box(tt,title,inset,0,tw-2*inset,th,Math.min(11.4,th*.68),{bold:true,center:tw<139||zone.band[2]<zone.box[2]*.84,lh:1.05,fill:zone.light?blue:'#ffffff',min:4.7,middle:true,id:first,serif:p.type==='serif'})
       const split=Math.max(0,ty+th-y)
       y+=split;bh-=split
    }else{
       const d=Math.min(bh*.265,20)
       const tt=block('_title'+i,x+padX,y+padY,bw-2*padX,d,false)
       box(tt,title,0,0,tt.w,d,Math.min(12.7,d*.71),{bold:true,serif:p.type==='serif',lh:1.1,min:5.1,middle:true,fill:blue,id:first})
       y+=d+padY;bh-=d+padY
    }
    x+=padX;y+=padY;bw-=2*padX;bh-=2*padY
    if(keys.includes('contact')&&qr){
       const sz=Math.min(50,bh,bw*.28)
       const q=block('link',x+bw-sz,y+.5*(bh-sz),sz,sz)
       q.items.push({type:'qr',x:0,y:0,w:Math.min(q.w,q.h),h:Math.min(q.w,q.h),qr})
       bw-=sz+5
    }
    const parts=keys.filter(k=>!['art','more'].includes(k)&&s[k]?.trim())
    const scalar=k=>k==='takeaway'?14*p.emphasis:['contact','sources','event'].includes(k)?8.25*p.body:10.85*p.body
    const score=parts.map(k=>Math.min(202,linesFor(s[k],bw,scalar(k),k==='takeaway').length*scalar(k)*1.34+5))
    const total=score.reduce((a,b)=>a+b,0)||1
    const gap=Math.min(7,bh*.04)
    const textH=!parts.length?0:hasImages?Math.min(bh*.36,Math.max(24,total)):bh
    let dy=0
    parts.forEach((k,j)=>{
       const compact=keys.includes('sources')||keys.includes('contact')
       const lead=k==='takeaway'
       const d=(textH-(parts.length-1)*gap)*score[j]/total
       const b=block(k,x,y+dy,bw,Math.max(d,4))
       let pad=0
       if(k!==first&&['conclusion','takeaway'].includes(k)&&b.h>=38){
         pad=Math.min(19,b.h*.3)
         box(b,titleFor(k),0,0,b.w,pad-2,10.4,{bold:true,lh:1.08,fill:blue,min:5.5})
       }
       const sz=scalar(k)*(d>110&&!compact?1.12:1)
       box(b,s[k],0,pad,b.w,Math.max(3,b.h-pad),sz,{bold:lead||k==='contact',fill:lead?p.accent:k==='contact'?blue:ink,middle:lead||compact,lh:compact?1.2:1.37,min:compact?4.2:5.2})
       dy+=d+gap
    })
    if(hasImages)figures(begin,end,x,y+dy,bw,Math.max(10,bh-dy))
 }
}
