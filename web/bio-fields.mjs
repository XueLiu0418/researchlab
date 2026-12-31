import {seq,ink,white,muted,light,axis,box,glyph,end,mid,seg,mark,tip,g,trace,area,turns,mix,axisRange,axes,placeLabels,scale,fmt,dotsColor,tick,colors,dash,proof,label,width,shorten,cw,count,prob,frac,ramp,lin,shortnum,strip,dashed} from './bio-draw.mjs?v=177c2bbdd63b0f'
import {extent,absmax} from './bio-parse.mjs?v=177c2bbdd63b0f'
export function volcanoDraw(r,v,C,L){
 const Lx=86,R=cw-38,T=88,B=552
 const xEnd=Math.max(.15,absmax(r.rows,a=>a.x),r.lfc)*1.07
 const a=axes({L:Lx,R,T,B,x:axisRange([],{fixed:[-xEnd,xEnd],count:7}),y:axisRange([],{fixed:[0,Math.max(1,-Math.log10(r.alpha),...extent(r.rows,a=>a.y))*1.09],count:6}),
   xname:L('log₂ 倍数变化','log₂ fold change'),yname:L('−log₁₀ 校正 P 值','−log₁₀ adjusted P'),grid:true})
 const {X,Y}=a,cut=Y(-Math.log10(r.alpha))
 const colours=[C[0],'#a8b2c2',C[1]]
 let out=seg(5,34,cw-5,34,light,.95)+a.bg
 const levels=[[L('下调','Lower'),r.down],[L('未达阈值','Below cutoffs'),r.rows.length-r.up-r.down],[L('上调','Higher'),r.up]]
 let lx=Lx+4
 for(const [i,[tag,n]] of levels.entries()){
   const s=tag+'  '+count(n)
   out+=mark(lx,58,colours[i],i===0?4:i===1?0:2,4.8,white,.8)+glyph(lx+12,62,s,13.8,'start',ink,500)
   lx+=width(s,13.8)+43
 }
 out+=end(R,62,'|log₂FC| ≥ '+shortnum(r.lfc)+'    ·    '+L('校正 P','Adjusted P')+' ≤ '+prob(r.alpha),13.3,muted)
 if(r.lfc>0)out+=dashed(X(-r.lfc),T,X(-r.lfc),B)+dashed(X(r.lfc),T,X(r.lfc),B)
 else out+=dashed(X(0),T,X(0),B)
 out+=dashed(Lx,cut,R,cut)
 const visible=new Map(),selected=new Set(r.labels),bin=r.rows.length>5500?Math.max(2.55,r.size):0
 for(const p of r.rows){
    const x=X(p.x),y=Y(p.y),k=bin&&!selected.has(p)?Math.floor(x/bin)+':'+Math.floor(y/bin)+':'+p.dir:p
    if(!visible.has(k))visible.set(k,{p,x,y,n:1})
    else{const a=visible.get(k);a.n++;if(y<a.y)Object.assign(a,{p,x,y})}
 }
 const points=[...visible.values()].sort((a,b)=>Math.abs(a.p.dir)-Math.abs(b.p.dir))
 for(const {p,x,y,n} of points){
   const color=colours[1+p.dir],pinned=selected.has(p)
   let shape=mark(x,y,color,p.dir<0?4:p.dir>0?2:0,pinned?4.6:p.dir?r.size+0.55:r.size,pinned?ink:'none',pinned?.85:0,pinned?1:p.dir?.82:.57)
   if(!bin||pinned||p.dir)shape=tip(p.name+' · '+p.id+' | log2FC '+fmt(p.x,3)+' | '+L('校正 P ','adjusted P ')+prob(p.q)+(n>1?' | '+L('本格点数 ','bin n = ')+n:''),shape)
   out+=shape
 }
 // Offset labels into opposing gutters. The connector endpoints retain exact coordinates.
 for(const side of [-1,1]){
   const chosen=r.labels.filter(p=>(p.x<0?-1:1)===side).sort((a,b)=>b.y-a.y||Math.abs(b.x)-Math.abs(a.x))
   const ys=placeLabels(chosen.map(p=>Y(p.y)-6),T+10,B-10,19)
   const lane=side<0?Lx+145:R-145
   chosen.forEach((p,j)=>{
      const color=colours[1+p.dir],x=X(p.x),y=Y(p.y),py=ys[j],txt=shorten(p.name,125,13)
      const w=width(txt,13)+8,dx=side
      const edge=side<0?Lx+w+4:R-w-4
      const xx=side<0?Math.max(edge,Math.min(lane,x-24)):Math.min(edge,Math.max(lane,x+24))
      const elbow=xx-dx*10
      out+=seg(x+dx*4,y,elbow,py,mix(color,white,.17),1)+seg(elbow,py,xx,py,color,1)
      out+=box(dx<0?xx-w:xx,py-8.4,w,16.6,white,'opacity=".92"')
      out+=tip(p.name+' · '+p.id,glyph(xx+dx*3,py+4,txt,13,dx>0?'start':'end',mix(color,ink,.43),600))
   })
 }
 return proof(606,out+a.fg,'n = '+count(r.rows.length)+'  ·  '+(r.adjust==='bh'?'BH':L('已校正','Adjusted')))
}

function dendrogram(tree,centres,baseline,length,horizontal){
 const coords=new Map(tree.order.map((v,i)=>[v,[centres[i],baseline]]))
 const height=tree.branches.at(-1)?.height||1
 let s=''
 const line=(u,p,v,q)=>horizontal?seg(p,u,q,v,axis,1.12):seg(u,p,v,q,axis,1.12)
 for(const b of tree.branches){
   const [x,u]=coords.get(b.left.key),[y,v]=coords.get(b.right.key),pos=baseline-length*b.height/height
   coords.set(b.key,[(x+y)/2,pos])
   s+=line(x,u,x,pos)+line(y,v,y,pos)+line(x,pos,y,pos)
 }
 return s
}
export function heatDraw(r,v,C,L){
 const m=r.samples.length,n=r.genes.length
 const lgW=Math.max(147,Math.min(224,Math.max(...r.genes.map(g=>width(g,13.5)+18))))
 const left=r.r.branches.length?114:22,right=cw-lgW-14,top=(r.c.branches.length?139:69)+(r.groups.size?19:0)
 const sx=(right-left)/m,sy=Math.min(52,Math.max(18,Math.round(478/n))),B=top+n*sy
 const columns=r.c.order.map((_,j)=>left+(j+.5)*sx),rows=r.r.order.map((_,j)=>top+(j+.5)*sy)
 const xnames=r.c.order.map(k=>r.samples[k]),ynames=r.r.order.map(k=>r.genes[k])
 const z=['row','given'].includes(r.scale)
 const caption=z?L('行 Z 分数','Row z score'):r.scale==='log'?'log₂(x + 1)':L('原值','Input scale')
 const swatch=q=>r.divergent?lin(C[0],'#f8f9fb',C[1],q):mix('#f5f7fb',C[0],q)
 const mx=cw-158
 let out=seg(4,34,cw-4,34,light,.95)+end(mx-22,56,caption,13.5)+ramp(mx,45,111,11,swatch)+end(mx-4,56,shortnum(r.lo),11.8,muted)+glyph(mx+116,56,shortnum(r.hi),11.8,'start',muted)
 const gh=Math.ceil(r.groupNames.length/4),extra=Math.max(0,gh-1)*22
 out=out.replace(end(mx-22,56,caption,13.5),end(mx-56,56,caption,13.5))
 if(gh){
   const span=(mx-216)/Math.min(r.groupNames.length,4)
   r.groupNames.forEach((s,i)=>{
     const xx=12+i%4*span,yy=47+22*Math.floor(i/4)
     out+=box(xx,yy,13,10,C[(i+2)%C.length])+label(xx+20,yy+9,s,span-25,'start',13,ink)
   })
 }
 let body=dendrogram(r.c,columns,top-(r.groups.size?22:5),61,false)+dendrogram(r.r,rows,left-5,94,true)
 const angle=m>21?-90:m>8||xnames.some(s=>width(s,13)>sx-3)?-51:0
 const maxW=angle===-90?140:angle===-51?Math.min(133,(left-6)*1.45+sx*.61):sx-6
 r.c.order.forEach((j,i)=>{
   if(r.groups.size)body+=tip(xnames[i]+' · '+r.groups.get(xnames[i]),box(left+i*sx,top-16,sx-.45,11,C[(2+r.groupNames.indexOf(r.groups.get(xnames[i])))%C.length]))
   const text=shorten(xnames[i],maxW,13)
   body+=tip(xnames[i],angle?turns(columns[i]+4,B+9,text,angle,'end',13):mid(columns[i],B+19,text,13))
 })
 r.r.order.forEach((i,ii)=>{
   body+=label(right+10,rows[ii]+4.6,ynames[ii],lgW-5,'start',13.5)
   r.c.order.forEach((j,jj)=>{
     const a=r.values[i][j],q=(a-r.lo)/(r.hi-r.lo),clr=swatch(Math.max(0,Math.min(1,q)))
     const cell=box(left+jj*sx,top+ii*sy,sx-.43,sy-.43,clr,'shape-rendering="crispEdges"')
     body+=tip(ynames[ii]+' · '+xnames[jj]+' | '+fmt(a,3),cell+(r.annotate?mid(columns[jj],rows[ii]+4.1,shorten(shortnum(a),sx-4,12.3),12.3,dotsColor(clr)):''))
   })
 })
 const sampleHeight=angle?Math.min(maxW,Math.max(...xnames.map(s=>width(s,13))))*(angle===-90?1:.8)+25:34
 return proof(Math.ceil(B+sampleHeight+extra),out+g(0,extra,body),n+' × '+m+'  ·  '+(r.cluster==='none'?L('输入顺序','Input order'):L('平均连接法','Average linkage')))
}

export function violinDraw(r,v,C,L){
 const labels=r.groups,n=labels.length,m=r.panels.length
 const Lx=Math.max(167,Math.min(245,Math.max(...labels.map(s=>width(s,13.5)))+102)),R=cw-8,T=110
 const col=(R-Lx)/m,row=Math.min(92,Math.max(41,Math.round(446/n))),B=T+row*n
 const sw=(col-24)
 let out=seg(5,34,cw-5,34,light,.95)
 if(r.medians){
   out+=seg(17,53,48,53,ink,3.2)+mark(32,53,white,0,3.3,ink,1.4)+glyph(58,57,L('中位数与四分位区间','Median and interquartile range'),13,'start',muted)
 }else out+=glyph(16,57,L('高斯核密度','Gaussian kernel density'),13,'start',muted)
 out+=end(R,57,r.scale==='common'?L('共用横轴','Shared x scale'):L('各列独立横轴','Feature-specific scales'),13,muted)
 out+=glyph(14,92,L('分组','Group'),13,'start',muted,600)+end(Lx-17,92,'n',13,muted,600)
 labels.forEach((key,i)=>{
    const yy=T+i*row,midY=yy+row/2
    out+=seg(6,yy,R,yy,light,.78)+box(7,midY-7,4,14,C[i%C.length])+label(20,midY+4.6,key,Lx-82,'start',13.5,ink,500)+end(Lx-17,midY+4.5,count(r.counts[i]),12.9,muted)
 })
 out+=seg(6,B,R,B,light,.88)
 r.panels.forEach((p,j)=>{
   const x0=Lx+j*col,x1=x0+12,x2=x1+sw
   const xs=scale([p.lo,p.hi],x1,x2)
   out+=seg(x0,T-35,x0,B,light,1)+tip(p.key,mid((x1+x2)/2,93,shorten(p.key,col-9,14),14,ink,600))
   const midValue=(p.lo+p.hi)/2
   const ticks=[p.lo,...(col>=140?[midValue]:[]),p.hi]
   for(const x of ticks){
     const xx=xs(x)
     out+=seg(xx,B,xx,B+4,axis,1)+mid(xx,B+20,shortnum(x),12.1,muted)
   }
   p.rows.forEach((a,i)=>{
     const cy=T+row*(i+.5),clr=C[i%C.length],edge=mix(clr,ink,.35)
     if(!a){out+=mid((x1+x2)/2,cy+4,'—',13,muted);return}
     const yd=d=>d/(r.equal?p.peak||1:a.peak||1)*row*.39
     let s=seg(x1,cy,x2,cy,'#d8e0eb',.8)
     if(a.data.length){
       const pts=[...a.data.map(([x,y])=>[xs(x),cy-yd(y)]),...a.data.slice().reverse().map(([x,y])=>[xs(x),cy+yd(y)])]
       s+=trace(pts,edge,1.08,'',mix(clr,white,.26),.91,true)
     }else s+=mark(xs(a.median),cy,edge,3,3.2)
     if(r.dots==='small'&&a.n<=25||r.dots==='all'){
       const step=Math.ceil(a.n/150)
       for(let k=0;k<a.n;k+=step)s+=mark(xs(a.a[k]),cy+((k*37%83)/83-.5)*row*.59,edge,0,1.8,white,.4,.74)
     }
     if(r.medians)s+=seg(xs(a.q1),cy,xs(a.q3),cy,ink,3.1)+mark(xs(a.median),cy,white,0,3,ink,1.3)
     out+=tip(labels[i]+' · '+p.key+' | n = '+a.n+' | '+L('中位数 ','Median ')+fmt(a.median,3)+' | IQR ['+fmt(a.q1)+', '+fmt(a.q3)+']',s)
   })
 })
 return proof(B+37,out,'n = '+count(r.n)+'  ·  '+m+L(' 个特征',' features'))
}
