import {seq,ink,white,muted,light,axis,box,glyph,end,mid,seg,mark,tip,g,trace,area,turns,mix,axisRange,axes,placeLabels,scale,fmt,dotsColor,tick,colors,dash,proof,label,width,shorten,twoLines,cw,count,prob,frac,ramp,lin,shortnum,strip,dashed} from './bio-draw.mjs?v=fcb0b43d787f82'
import {shapes} from './bio-sets.mjs?v=fcb0b43d787f82'
import {extent,total} from './bio-parse.mjs?v=fcb0b43d787f82'
const TAU=2*Math.PI
const tag=i=>String.fromCharCode(65+i)
const numberFor=(b,r)=>r.percent?frac(b.count,r.count):count(b.count)

function vennDraw(r,v,C,L){
 const n=r.sets.length,fig=shapes[n]
 const S=n===3?209:259,X=n===3?342:353,Y=n===3?296:321
 let out=strip(cw,L('互斥区域','Exclusive regions')+'  ·  '+(r.percent?L('占并集比例','Percentage of union'):L('成员数','Member count')),L('面积不代表数量','Areas are schematic'))
 for(const [i,[cx,cy,a,ra,rb]] of fig.ovals.entries()){
   const angle=a*TAU/360,u=Math.cos(angle),w=Math.sin(angle)
   const path=seq(196).map(j=>{
     const x=Math.cos(j*TAU/196)*ra,y=Math.sin(j*TAU/196)*rb
     return [X+S*(cx+x*u-y*w),Y+S*(cy+y*u+x*w)]
   })
   const c=C[i]
   out+=area(path,c,.245)+trace(path,mix(c,ink,.09),1.95,v.tone==='mono'?dash(i):'','none',1,true)
 }
 const anchors=n===2?[[-1.14,-.72],[1.14,-.72]]:n===3?[[-1.11,-.92],[1.11,-.92],[.72,1.2]]:[[-1.25,-.44],[-.81,-.917],[.81,-.917],[1.25,-.44]]
 anchors.forEach(([x,y],i)=>{
    const xx=X+S*x,yy=Y+S*y
    out+=mark(xx,yy,C[i],0,11.8,white,1.3)+mid(xx,yy+4.5,tag(i),13.5,dotsColor(C[i]),700)
 })
 for(const b of r.bins){
    const [u,z]=fig.anchors[b.mask-1],x=X+u*S,y=Y+z*S,txt=numberFor(b,r)
    out+='<g data-bio-mask="'+b.mask+'">'+tip(b.names.join(' ∩ ')+' | '+count(b.count)+' · '+frac(b.count,r.count),mid(x,y+4.5,txt,n===4&&txt.length>5?12.2:14,b.count?ink:muted,b.count?600:400))+'</g>'
 }
 const k=737,far=cw-8
 let y0=136+(4-n)*25
 out+=glyph(k,y0-30,L('集合','Set'),13.5,'start',ink,600)+end(far,y0-30,L('去重成员','Unique members'),13.5,ink,600)+seg(k,y0-19,far,y0-19,light,1)
 const mx=Math.max(...r.sizes)
 for(const [i,key] of r.sets.entries()){
    const y=y0+i*64+10,c=C[i]
    out+=mid(k+10,y,tag(i),13.8,mix(c,ink,.28),700)+label(k+30,y,key,far-k-103,'start',13.4)+end(far,y,count(r.sizes[i]),13.6)
    out+=box(k+30,y+10,far-k-30,5,'#e9edf4')+box(k+30,y+10,(far-k-30)*r.sizes[i]/mx,5,c)
 }
 const yy=y0+n*64+7
 out+=seg(k,yy,far,yy,light,1)
 const summary=[[L('并集','Union'),count(r.count)],[L('所有集合共有','Shared by all'),count(r.shared)],[L('共有比例','Shared / union'),frac(r.shared,r.count)]]
 summary.forEach(([name,x],i)=>{out+=glyph(k,yy+29+i*32,name,13.5,'start',i===1?ink:muted,i===1?600:400)+end(far,yy+29+i*32,x,14,ink,i===1?700:400)})
 return proof(592,out,n+L(' 组',' sets')+'  ·  n = '+count(r.count))
}
function upsetDraw(r,v,C,L){
 const n=r.sets.length,m=r.shown.length,Lx=288,R=cw-8,cell=(R-Lx)/m,T=93,B=287,M=B+35,dy=33,max=Math.max(...r.shown.map(b=>b.count)),bmax=Math.max(...r.sizes)
 let out=strip(cw,L('独占交集','Exclusive intersections')+'  ·  '+m+' / '+r.bins.filter(b=>b.count).length,L('并集','Union')+'  '+count(r.count))
 out+=glyph(6,M-18,L('集合','Set'),13,'start',muted,600)+end(Lx-20,M-18,L('总数','Size'),13,muted,600)
 out+=seg(Lx,B,R,B,axis,1.15)
 const long=r.shown.some(b=>width(numberFor(b,r),12.4)>cell-3)
 for(const [j,name] of r.sets.entries()){
   const y=M+j*dy
   out+=box(Lx,y, R-Lx,dy,j%2?white:'#f2f5fa')
   out+=label(6,y+dy*.5+4.4,name,128,'start',13.3)+end(187,y+dy*.5+4.4,count(r.sizes[j]),12.8,muted)
   out+=box(195,y+dy*.5-4.5,(Lx-214)*r.sizes[j]/bmax,9,mix(C[0],white,.28))
 }
 for(const [i,b] of r.shown.entries()){
   const x=Lx+cell*(i+.5),h=b.count/max*(B-T-(long?36:0)),w=Math.min(42,cell*.58)
   const selected=seq(n).filter(j=>b.mask&(1<<j)),pos=j=>M+(j+.5)*dy
   const clr=b.count&&b.names.length===n?C[1]:C[0]
   let s=box(x-w/2,B-h,w,h,clr)
   s+=long?turns(x+4,B-h-5,numberFor(b,r),-90,'start',12.4):mid(x,B-h-6,numberFor(b,r),12.4)
   if(selected.length>1)s+=seg(x,pos(selected[0]),x,pos(selected.at(-1)),clr,2.5)
   for(let j=0;j<n;j++)s+=mark(x,pos(j),b.mask&(1<<j)?clr:'#dbe1eb',0,5.6,'none',0)
   out+='<g data-bio-mask="'+b.mask+'">'+tip(b.names.join(' ∩ ')+' | '+b.count,s)+'</g>'
 }
 return proof(M+n*dy+14,out,n+L(' 组',' sets')+'  ·  UpSet')
}
export function setsDraw(r,v,C,L){return r.style==='upset'?upsetDraw(r,v,C,L):vennDraw(r,v,C,L)}

export function wheel(r){
 // Each side has the same usable angular width. Rank sectors top to bottom,
 // then allocate non-overlapping subarcs and orient them across the centre.
 const span=Math.PI-.28,space=Math.min(.24,.014*Math.max(r.left.length,r.right.length))
 const unit=(span-space)/r.weight
 const sectors=(xs,left)=>{
   const gap=xs.length>1?space/(xs.length-1):0
   let u=-(span-space+gap*(xs.length-1))*.5
   const groups=xs.map(([key,n],i)=>{
      const begin=u,end=begin+unit*n;u=end+gap
      return {begin,end,key,n,i,left,mid:(begin+end)/2,slices:new Map()}
   })
   return groups
 }
 const left=sectors(r.left,true),right=sectors(r.right,false)
 for(const [src,dest] of [[left,right],[right,left]])for(const s of src){
   let at=s.begin
   for(const f of dest){
     const edge=r.shown.find(e=>s.left?e.a===s.key&&e.b===f.key:e.b===s.key&&e.a===f.key)
     if(!edge)continue
     const next=at+edge.value*unit
     s.slices.set(f.key,[at,next])
     at=next
   }
 }
 return {left,right}
}
export function chordDraw(r,v,C,L){
 const {left,right}=wheel(r)
 const R=246,X=455,Y=341
 const xy=(t,left,d=R)=>[X+(left?-1:1)*Math.cos(t)*d,Y+Math.sin(t)*d]
 const arc=(a,b,l,d=R)=>{const n=Math.max(3,Math.ceil(Math.abs(a-b)*d/4));return seq(n+1).map(j=>xy(a+(b-a)*j/n,l,d))}
 const bend=(p,q)=>seq(31).map(k=>{
    const t=k/30,s=1-t
    const u=s**3+.17*3*s*s*t,z=t**3+.17*3*s*t*t
    return [X+u*(p[0]-X)+z*(q[0]-X),Y+u*(p[1]-Y)+z*(q[1]-Y)]
 })
 let out=strip(cw,L('左侧','Left')+'  '+left.length+'    /    '+L('右侧','Right')+'  '+right.length,L('可见权重','Visible weight')+'   '+shortnum(r.weight)+' / '+shortnum(r.full))
 const edges=[]
 for(const a of left)for(const b of right){
   const source=a.slices.get(b.key)
   if(!source)continue
   const target=b.slices.get(a.key),[s,e]=source,[j,k]=target
   const ribbon=[...arc(s,e,true,R-4),...bend(xy(e,true,R-4),xy(k,false,R-4)),...arc(k,j,false,R-4),...bend(xy(j,false,R-4),xy(s,true,R-4))]
   const muted=r.focus&&b.key!==r.focus
   const clr=muted?'#a9b4c7':C[b.i%C.length]
   const fill=area(ribbon,clr,muted?.07:r.focus?.62:.36)
   const n=r.shown.find(q=>q.a===a.key&&q.b===b.key).value
   edges.push([muted?0:1,tip(a.key+' ↔ '+b.key+' | '+n,fill)])
 }
 out+=edges.sort((a,b)=>a[0]-b[0]).map(z=>z[1]).join('')
 for(const group of [left,right]){
   const ys=placeLabels(group.map(s=>xy(s.mid,s.left,R+23)[1]),88,596,group===left?17:39)
   for(const s of group){
     const toned=r.focus&&!s.left&&s.key!==r.focus
     const clr=s.left?mix(C[0],ink,.36):toned?'#adb7c6':C[s.i%C.length]
     const ring=[...arc(s.begin,s.end,s.left),...arc(s.end,s.begin,s.left,R+12)]
     out+=tip(s.key+' · '+s.n,area(ring,clr,1))
     const [x,y]=xy(s.mid,s.left,R+15),sy=ys[s.i]
     const dot=s.left?169:746,px=s.left?dot-7:dot+8
     out+=trace([[x,y],[dot+(s.left?13:-13),sy],[dot,sy]],mix(clr,white,.19),1)
     if(s.left)out+=label(px,sy+4.2,s.key,154,'end',13.2,ink)
     else{
       const txt=s.key.split(' · ')[0],lines=twoLines(txt,210,13.15)
       out+=tip(s.key,lines.map((str,i)=>glyph(px,sy+4.25+(i-(lines.length-1)*.5)*15.3,str,13.15,'start',toned?muted:ink,toned?400:600)).join(''))
       out+=end(cw-5,sy+4.2,shorten(shortnum(s.n),48,12.6),12.6,mix(clr,ink,.38),600)
     }
   }
 }
 return proof(616,out,r.shown.length+' / '+r.all.length+L(' 条连接',' links'))
}
