import {rect,clamp} from './blot-core.mjs?v=177c2bbdd63b0f'
import {svgLine as line,svgText as text,svgFrame,t,h,csv} from './labkit.mjs?v=177c2bbdd63b0f'
import {short} from './atlas-chart.mjs?v=177c2bbdd63b0f'
// Whole-width, unchanged horizontal views with a reversible link to their source coordinates.
export function windows(p,context=1.5){
 const out=[],marks=p.markers.map(m=>m.y).sort((a,b)=>a-b)
 for(const [row,b] of p.rows.entries()){
    if(b.role==='ignore')continue
    const sel=p.lanes.flatMap((l,i)=>l.role==='sample'?[rect(p,i,row)]:[])
    const near=Math.min(b.y,...sel.map(r=>r.y)),far=Math.max(b.y+b.h,...sel.map(r=>r.y+r.h))
    const above=marks.filter(y=>y<=near).at(-1),below=marks.find(y=>y>=far)
    // Show the flanking rungs when available. Preserve every lane, including exclusions.
    const lo=clamp(Math.floor(Math.min(near-context*b.h,(above??near)-Math.max(6,b.h/2))),0,p.height-1)
    const hi=clamp(Math.ceil(Math.max(far+context*b.h,(below??far)+Math.max(6,b.h/2))),lo+1,p.height)
    out.push({row:row+1,name:b.name,role:b.role,x:0,y:lo,w:p.width,h:hi-lo,y_end_exclusive:hi,flanking_markers:above!=null&&below!=null,plane:p.page+1,source:p.hash})
 }
 // Combine overlapping windows to avoid displaying the same pixels as independent bands.
 const merged=[]
 for(const box of out.slice().sort((a,b)=>a.y-b.y)){
    const last=merged.at(-1)
    if(last&&box.y<=last.y_end_exclusive){
       last.y_end_exclusive=Math.max(last.y_end_exclusive,box.y_end_exclusive)
       last.h=last.y_end_exclusive-last.y
       last.rows.push(box.row);last.flanking_markers&&=box.flanking_markers
    }else merged.push({...box,rows:[box.row]})
 }
 return merged
}
export function cropTable(p){return csv(windows(p).map((q,i)=>({view:i+1,x:q.x,y:q.y,w:q.w,h:q.h,y_end_exclusive:q.y_end_exclusive,rows:q.rows.join('|'),labels:q.rows.map(r=>p.rows[r-1].name).join('|'),source:q.source,plane:q.plane,flanking_markers:q.flanking_markers})))}
function spread(names,t,b){
 const g=Math.min(15,(b-t)/Math.max(1,names.length-1))
 let v=t-g
 for(const m of names){m.py=Math.max(m.y,v+g);v=m.py}
 v=b+g
 for(const m of [...names].reverse()){m.py=Math.min(v-g,m.py);v=m.py}
 return names
}
export function inset(a,url){
 const p=a.p,views=windows(p)
 if(!views.length)return ''
 const left=108,W=780,right=left+W,f=W/p.width,X=x=>left+x*f
 let at=125,s=text(8,21,short(p.panel||'a',28),17,'start','font-weight="bold"')
 s+=text(1027,21,p.demo?t('模拟校准图 · 不可用于论文','Simulation · not for publication'):t('全泳道局部图 · 原图见附件','All-lane views · see full source'),13,'end',p.demo?'fill="#a14b32"':'')
 s+='<defs><image id="rl-original" width="'+p.width+'" height="'+p.height+'" href="'+h(url)+'"/></defs>'
 for(let i=0;i<p.lanes.length;i++){
   const l=p.lanes[i],x=X(l.x+l.w/2)
   s+=text(x+3,at-9,short(l.name,11)+(l.role==='excluded'?' ×':''),12.6,'start','transform="rotate(-68 '+(x+3)+' '+(at-9)+')"')
   if(l.group&&l.role==='sample'&&!(p.lanes[i-1]?.group===l.group&&p.lanes[i-1]?.role==='sample')){
      let j=i
      while(p.lanes[j+1]?.role==='sample'&&p.lanes[j+1]?.group===l.group)j++
      const x0=X(l.x),x1=X(p.lanes[j].x+p.lanes[j].w)
      s+=line(x0,47,x1,47)
      if(x1-x0>=23)s+=text((x0+x1)/2,41,short(l.group,Math.floor((x1-x0)/7)),12.5,'middle')
   }
 }
 s+=text(left-15,at-10,p.unit,13,'end','font-weight="bold"')
 for(const [i,q] of views.entries()){
    const dy=q.h*f,bottom=at+dy,makeY=y=>at+(y-q.y)*f
    s+=`<svg x="${left}" y="${at}" width="${W}" height="${dy}" viewBox="0 ${q.y} ${q.w} ${q.h}" overflow="hidden"><use href="#rl-original"/></svg>`
    s+='<rect x="'+left+'" y="'+at+'" width="'+W+'" height="'+dy+'" fill="none" stroke="#273f4b" stroke-width="1"/>'
    const marks=spread(p.markers.filter(m=>m.y>=q.y&&m.y<q.y_end_exclusive).map(m=>({y:makeY(m.y),label:m.value})).sort((x,y)=>x.y-y.y),at+2,bottom-2)
    for(const v of marks)s+=line(left-3,v.y,left-9,v.y)+line(left-9,v.y,left-14,v.py)+text(left-18,v.py+4,v.label,12.6,'end')
    const bands=spread(q.rows.map(j=>p.rows[j-1]).map(b=>({y:makeY(b.y+b.h/2),label:b.name})).sort((a,b)=>a.y-b.y),at+4,bottom-4)
    for(const v of bands)s+=line(right+3,v.y,right+10,v.y)+line(right+10,v.y,right+17,v.py)+text(right+20,v.py+4,short(v.label,17),13.2)
    s+=text(right,bottom+17,t('源图行 ','Source rows ')+(q.y+1)+'–'+q.y_end_exclusive+' / '+p.height,11.6,'end','fill="#556e79"')
    at=bottom+37
 }
 s+=text(left,at+1,t('各框为同一原图的连续区间，保留所有泳道和原始顺序。','Each frame is a contiguous region of the same plane. Original lanes and order are retained.'),12)
 if(!p.flags.reviewed||!p.reviewer.trim())s+=text(1027,at+1,t('待复核','Pending review'),12,'end','fill="#9c411f"')
 return svgFrame(s,1036,at+14,t('全泳道局部图','Full-width views'),183)
}
