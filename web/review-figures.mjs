import {h,n,t,palette,svgFrame as frame,svgLine as ln,svgText as txt} from './labkit.mjs?v=7fa4ffbeb7ab75'
import {original,ratios} from './review-core.mjs?v=7fa4ffbeb7ab75'
export const fnum=(v,k=2)=>n(v,k)
export function interval(a,key,k=2){
 const fmt=x=>fnum(original(x,key),k)
 return `${fmt(a.mu)} [${fmt(a.low)}, ${fmt(a.high)}]`
}
function short(s,lim=25){
 let width=0,name=''
 for(const c of s){width+=c.charCodeAt(0)>255?2:1;if(width>lim)return name+'…';name+=c}
 return name
}
function ticks(lo,hi,count=6){
 let raw=(hi-lo)/count,unit=10**Math.floor(Math.log10(raw))
 const step=([1,2,2.5,5,10].find(k=>k*unit>=raw)||10)*unit
 return Array.from({length:Math.ceil((hi-lo)/step)+1},(_,i)=>(Math.ceil(lo/step)+i)*step).filter(v=>v>=lo-1e-7&&v<=hi+1e-7)
}
export function forest(analysis,type='forest',page=0){
 const {x,summary,loo,metric}=analysis,[c1,c2,c3]=palette(),log=ratios.includes(metric)
 const rows=type==='influence'?loo.map(r=>({...r,title:r.study})).filter(r=>!r.error):x.map((r,i)=>({title:r.study,mu:r.yi,low:r.yi-1.95996398454*Math.sqrt(r.vi),high:r.yi+1.95996398454*Math.sqrt(r.vi),weight:summary.weights[i]}))
 if(!rows.length)return ''
 const bounds=rows.flatMap(r=>[r.low,r.high]).concat([0,summary.low,summary.high,...(summary.prediction||[])])
 const min=Math.min(...bounds),max=Math.max(...bounds),span=max-min||1
 const a=min-.035*span,b=max+.035*span,X=v=>280+397*(v-a)/(b-a)
 const width=980,each=28,shown=rows.slice(page*30,page*30+30),end=79+each*shown.length,height=end+143
 const heading=type==='influence'?'Omitted study':'Study',scale=metric+(log?' (log scale)':'')
 let svg=txt(14,26,heading,15,'start','font-weight="700"')+txt(478,26,'Effect with 95% CI',15,'middle','font-weight="700"')+txt(810,26,metric+' [95% CI]',15,'middle','font-weight="700"')+txt(965,26,type==='influence'?'I²':'Weight',14,'end','font-weight="700"')+ln(14,40,966,40)
 svg+=ln(X(0),43,X(0),end+24,'#94a3ab',1.1)+ln(X(summary.mu),43,X(summary.mu),end+24,c2,1.25,'stroke-dasharray="5 4"')
 const maxWeight=Math.max(...summary.weights)
 shown.forEach((r,i)=>{
    const y=62+i*each,a=X(r.low),b=X(r.high),s=r.weight?Math.max(4.5,15*Math.sqrt(r.weight/maxWeight)):8
    svg+='<g><title>'+h(r.title)+'</title>'+txt(14,y+4.6,short(r.title,29),14)
    svg+=ln(a,y,b,y,'#2c485b',1.2)+ln(a,y-3,a,y+3,'#2c485b')+ln(b,y-3,b,y+3,'#2c485b')
    svg+=`<rect x="${X(r.mu)-s/2}" y="${y-s/2}" width="${s}" height="${s}" fill="${c1}" stroke="#fff" stroke-width=".55"/>`
    svg+=txt(810,y+4.5,interval(r,metric,metric==='RD'?3:2),13.2,'middle')+txt(965,y+4.5,(r.weight?n(r.weight*100,1):n(r.i2,1))+'%',13.5,'end')+'</g>'
 })
 const y=end-3
 svg+=ln(14,y-18,966,y-18,'#b8c6ce')+txt(14,y+6,(summary.method==='FE'?'Common effect':summary.method+' · '+summary.inference),15,'start','font-weight="700"')
 svg+=`<path d="M${X(summary.low)} ${y}L${X(summary.mu)} ${y-8}L${X(summary.high)} ${y}L${X(summary.mu)} ${y+8}Z" fill="${c2}" stroke="${c2}"/>`+txt(810,y+5,interval(summary,metric,metric==='RD'?3:2),13.4,'middle','font-weight="700"')
 if(summary.prediction)svg+=txt(14,y+31,'95% prediction interval',13.4)+ln(X(summary.prediction[0]),y+26,X(summary.prediction[1]),y+26,c3,4)+txt(810,y+31,summary.prediction.map(x=>n(original(x,metric),metric==='RD'?3:2)).join('  to  '),13.2,'middle')
 svg+=ln(280,y+48,677,y+48)
 const pos=ticks(a,b,6)
 for(const z of pos)svg+=ln(X(z),y+48,X(z),y+54)+txt(X(z),y+71,Number(original(z,metric).toPrecision(3)),13,'middle')
 svg+=txt(478,y+94,scale,14,'middle')+txt(14,y+127,`k = ${summary.k}     I² = ${n(summary.i2,1)}%     τ² = ${n(summary.tau,4)}     Q(${summary.df}) = ${n(summary.Q,2)}     P = ${n(summary.Qp,3)}`,13,'start','fill="#435766"')
 if(rows.length>30)svg+=txt(963,y+127,'Page '+(page+1)+' / '+Math.ceil(rows.length/30),13,'end')
 return frame(svg,width,height,heading+' · '+scale)
}
export function funnel(a){
 const {x,metric,summary}=a,[c1,c2]=palette(),max=Math.max(...x.map(r=>Math.sqrt(r.vi)))*1.10
 const half=1.06*Math.max(max*2.58,...x.map(r=>Math.abs(r.yi-summary.mu)))
 const X=v=>484+368*(v-summary.mu)/half,Y=v=>54+401*v/max
 let g=''
 for(const [b,color] of [[2.576,'#f1f4f6'],[1.96,'#e7edf0'],[1.645,'#ffffff']]){
  g+=`<path d="M484 54L${X(summary.mu-b*max)} 455L${X(summary.mu+b*max)} 455Z" fill="${color}" stroke="#a0b4c2" stroke-width="1" stroke-dasharray="5 4"/>`
 }
 g+=ln(116,54,852,54)+ln(116,54,116,455)+ln(484,54,484,455,c2,1.2,'stroke-dasharray="6 5"')
 for(const v of ticks(0,max))g+=ln(109,Y(v),116,Y(v))+txt(102,Y(v)+5,Number(v.toPrecision(3)),14,'end')
 for(const v of ticks(summary.mu-half,summary.mu+half,9))g+=ln(X(v),47,X(v),54)+txt(X(v),39,Number(v.toPrecision(3)),14,'middle')
 for(const r of x)g+=`<circle cx="${X(r.yi)}" cy="${Y(Math.sqrt(r.vi))}" r="5.4" fill="${c1}" stroke="#fff" stroke-width=".9" fill-opacity=".84"><title>${h(r.study)}</title></circle>`
 g+=txt(484,17,(ratios.includes(metric)?'log ':'')+metric,15,'middle')+txt(-250,39,'Standard error',15,'middle','transform="rotate(-90)"')+txt(484,486,'Pseudo-limits centred on the pooled estimate (90%, 95%, 99%)',13.5,'middle')
 return frame(g,960,510,'Funnel plot')
}
export function counts(p){
 const full=p.rows.filter(r=>r.review==='include'||r.review==='exclude'&&r.stage!=='abstract')
 const excluded=p.rows.filter(r=>r.review==='exclude'),reasons={}
 for(const s of excluded){const reason=s.reason.trim()||'—';reasons[reason]=(reasons[reason]||0)+1}
 return {seen:p.rows.length+p.duplicates.length,dupes:p.duplicates.length,screened:p.rows.length,pending:p.rows.filter(r=>r.review==='pending').length,abstract:excluded.filter(r=>r.stage==='abstract').length,full:full.length,excluded:excluded.filter(r=>r.stage!=='abstract').length,included:p.rows.filter(r=>r.review==='include').length,reasons}
}
export function flow(p){
 const z=counts(p),[c1,c2,c3]=palette()
 const cn=t('研究筛选流程','Study selection')
 function box(x,y,w,name,v,col){
  return `<rect x="${x}" y="${y}" width="${w}" height="60" fill="#fff" stroke="${col}" stroke-width="1.4" rx="4"/>`+txt(x+18,y+36,name,15)+txt(x+w-18,y+38,v,21,'end',`font-weight="600" fill="${col}"`)
 }
 const arrow=(x,y,u,v)=>ln(x,y,u,v,'#4b6373',1.5,'marker-end="url(#arrow)"')
 let s='<defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7Z" fill="#4b6373"/></marker></defs>'+txt(32,33,cn,18,'start','font-weight="700"')
 const rows=[
 [t('已导入记录','Records imported'),z.seen,t('重复记录','Duplicates removed'),z.dupes],
 [t('去重后记录','Records after deduplication'),z.screened,t('题录阶段排除','Excluded at title / abstract'),z.abstract],
 [t('有全文阶段决定','Full-text decisions'),z.full,t('尚待判定','Pending review'),z.pending],
 [t('可供定量合并的队列','Cohorts selected for pooling'),z.included,t('全文阶段排除','Excluded after full review'),z.excluded]]
 for(const [i,[a,b,c,d]] of rows.entries()){
   const y=61+i*105
   s+=box(34,y,394,a,b,i===3?c3:c1)+box(535,y,390,c,d,i===2?c1:c2)
   if(i<3)s+=arrow(231,y+60,231,y+102)
   if(i<2)s+=arrow(428,y+30,532,y+30)
 }
 s+=`<path d="M232 203v45H496V301H532" fill="none" stroke="#4b6373" stroke-width="1.4" marker-end="url(#arrow)"/><path d="M428 301H466V406H532" stroke="#4b6373" stroke-width="1.4" fill="none" marker-end="url(#arrow)"/>`
 s+=txt(34,479,t('按项目记录计数，全文获取失败及其他来源需另行登记。','Project counts only. Document retrieval failures and other sources separately.'),13,'start','fill="#49616e"')
 return frame(s,960,504,cn)
}
export function bias(p,domains){
 const rows=p.rows.filter(s=>s.review==='include'),[c1,c2,c3]=palette(),cols=[...domains,'overall']
 const colors={low:c3,concerns:'#B58423',high:c2,critical:'#7F2535',unassessed:'#71818d'},sign={low:'+',concerns:'?',high:'−',critical:'!',unassessed:'·'}
 let g=txt(18,30,'Study',15,'start','font-weight="700"')
 cols.forEach((k,i)=>g+=txt(405+96*i,30,k==='overall'?'Overall':'D'+(i+1),14,'middle','font-weight="700"'))
 rows.forEach((r,j)=>{
   const y=63+j*29
   g+=txt(18,y+5,short(r.study,36),13.8)
   cols.forEach((k,i)=>{
      const v=(k==='overall'?r.risk:r.domains?.[k])||'unassessed'
      g+=`<circle cx="${405+96*i}" cy="${y}" r="10.2" fill="${colors[v]||'#71818d'}"/>`+txt(405+96*i,y+4.4,sign[v]||'·',14,'middle','fill="white" font-weight="700"')
   })
 })
 const bottom=rows.length*29+76
 g+=txt(18,bottom,'D1 Selection     D2 Deviations     D3 Missing outcomes     D4 Measurement     D5 Reporting',13.5)+txt(18,bottom+26,'+ Low     ? Concerns     − High     ! Critical     · Not assessed     |     Reviewer-entered judgements',13.5)
 return frame(g,960,bottom+44,'Bias review')
}
