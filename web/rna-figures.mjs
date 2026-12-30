import {t,h,n,svgLine as line,svgText as text,palette} from './labkit.mjs?v=70f782790b3a66'
import {domain,frame,manuscript,interval,nice,path,xy,matrix,scale,tick,valid,short,dot,muted,c0} from './atlas-chart.mjs?v=70f782790b3a66'
const label=g=>g.replace(/^ENSG0+(\d{7})(?:\.\d+)?$/,'ENSG…$1')
const point=(z,k)=>k===0?[z.log2FC,-Math.log10(Math.max(z.FDR||1e-300,1e-300))]:k===1?[z.mean_expression,z.log2FC]:[z.edgeR_log2FC,z.limma_log2FC]
function cloud(a,k){
 const o=a.o,colors=palette(),L=72,B=310,R=480,T=58
 const chosen=a.all_results.filter(q=>valid(q.FDR)&&point(q,k).every(valid)),pts=chosen.map(q=>point(q,k)),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
 const scales=k===2?nice(domain([...xs,...ys],true),5,.005):null
 const ax=scales||nice(domain(xs.concat(k===0?[-o.fold,+o.fold]:[]),true),5,.008),ay=scales||nice(domain(ys.concat(k===1?[-o.fold,+o.fold]:[]),true),4,.008)
 if(k===0){ay.range[0]=0;ay.range[1]=Math.max(ay.range[1],-Math.log10(o.alpha)*1.05,1);ay.ticks=nice([0,ay.range[1]],4,0).ticks.filter(z=>z>=0&&z<=ay.range[1])}
 const X=scale(ax.range,L,R),Y=scale(ay.range,B,T),up=colors[1],down=colors[0]
 const title=[t('全基因差异表达','Differential expression'),t('平均表达量与效应','Mean expression and effect'),t('效应量一致性','Fold-change concordance')][k]
 const xlabels=['log₂ fold change',o.mode==='counts'?'Mean log₂ CPM':'Mean log₂ expression','edgeR · log₂ fold change'],ylabels=['−log₁₀ (BH-adjusted P)','log₂ fold change','limma · log₂ fold change']
 let q=''
 const refs=(key,v)=>{const pos=key==='x'?X(v):Y(v)
  if(key==='x'&&pos>=L&&pos<=R)q+=line(pos,T,pos,B,'#96a8b3',1.25,'stroke-dasharray="5 4"')
  if(key==='y'&&pos>=T&&pos<=B)q+=line(L,pos,R,pos,'#96a8b3',1.25,'stroke-dasharray="5 4"')
 }
 if(k===2)q+=line(L,B,R,T,muted,1.35,'stroke-dasharray="5 4"')
 else{
   if(k===0)refs('y',-Math.log10(o.alpha))
   for(const v of new Set([-o.fold,+o.fold]))refs(k===0?'x':'y',v)
 }
 const specs=[['#a4b1b8',t('其余','Other')],[down,t('下调','Lower')],[up,t('上调','Higher')]]
 const buckets=[[],[],[]]
 for(let i=0;i<pts.length;i++){
   const g=chosen[i].direction,cat=g===1?2:g===-1?1:0
   const x=X(pts[i][0]).toFixed(2),y=Y(pts[i][1]).toFixed(2)
   buckets[cat].push('M'+x+' '+y+(cat===0?'h.02':cat===1?'m-2 -1.5h4l-2 3.7z':'m-2 1.5h4l-2 -3.7z'))
 }
 for(const [i,[color,name]] of specs.entries()){
    const x=L+i*136
    q+=(i===1?'<path d="M'+x+' 35h8l-4 7z" fill="'+color+'"/>':dot(x+4,38,4.1,color,'',i===2?2:0,.98))+text(x+16,42,name+' ('+buckets[i].length+')',12.1)
    const attrs=i?'fill="'+color+'" fill-opacity=".72"':'fill="none" stroke="'+color+'" stroke-opacity=".54" stroke-width="2.75" stroke-linecap="round"'
    for(let p=0;p<buckets[i].length;p+=3500)q+='<path d="'+buckets[i].slice(p,p+3500).join('')+'" '+attrs+'/>'
 }
 if(k===0){
   // Anchor the leading genes in the margin with short leaders and avoid overlap.
   const left=[],right=[]
   for(const item of chosen.filter(x=>x.direction).slice(0,12)){
     const [x,y]=point(item,k),u=X(x),v=Y(y),l=u<(L+R)/2,lst=l?left:right
     if(lst.length>=3)continue
     const ty=T+10+lst.length*17,tx=l?L+6:R-6,shortName=short(label(a.d.genes[item.id-1]),14)
     const anchorX=tx+(l?1:-1)*Math.min(90,shortName.length*6.2)
     if(Math.abs(u-anchorX)>155)continue
     q+=line(u,v,anchorX,ty-4,'#637a85',.96)+'<rect x="'+(l?tx-1:tx-88)+'" y="'+(ty-11)+'" width="90" height="14" fill="white" opacity=".88"/>'+text(tx,ty,shortName,11.6,l?'start':'end','fill="#172c3f"')
     lst.push(ty)
   }
 }
 q+=line(L,T,L,B,c0,1.5)+line(L,B,R,B,c0,1.5)
 for(const v of ax.ticks)q+=line(X(v),B,X(v),B+5,c0,1.4)+text(X(v),B+21,tick(v),12.2,'middle')
 for(const v of ay.ticks)q+=line(L-5,Y(v),L,Y(v),c0,1.4)+text(L-10,Y(v)+4,tick(v),12.2,'end')
 q+=text((L+R)/2,B+43,xlabels[k],13.2,'middle')+text(15,(B+T)/2,ylabels[k],13.2,'middle','transform="rotate(-90 15 '+((B+T)/2)+')"')
 const note=k===2?'Spearman ρ = '+n(a.concordance[0].Spearman,4)+' · '+t('颜色代表主模型方向','Colour by primary model'):o.nullModel==='interval'?'H₀  |log₂ FC| ≤ '+o.fold+'   ·   FDR ≤ '+o.alpha:'H₀  log₂ FC = 0   ·   FDR ≤ '+o.alpha+'   ·   |log₂ FC| ≥ '+o.fold
 return l=>frame(q,title,l,note)
}
function sampleSeries(a,points,link=true){
 const groups=[a.o.ref,a.o.test],c=palette()
 const s=[]
 if(link&&+a.o.pair>=0){
    const pairs=new Map()
    for(const [i,r] of a.d.a.entries()){
      const k=r.m[a.o.pair]
      if(!pairs.has(k))pairs.set(k,[])
      pairs.get(k).push(points[i])
    }
    for(const p of pairs.values())s.push({data:p,color:'#b6c5cc',line:true,width:1.35,points:false})
 }
 groups.forEach((g,k)=>s.push({data:points.filter((q,i)=>a.d.a[i].group===g),name:g,color:c[k],shape:k,r:5.2}))
 return s
}
function pca(a){
 const pc=i=>'PC'+(i+1)+' ('+n(a.variance[i].proportion*100,1)+'%)'
 const points=a.pca.map((p,i)=>({x:p.PC1,y:p.PC2,label:a.d.a[i].id}))
 return xy({title:t('样本主成分','Sample scores'),series:sampleSeries(a,points),xlabel:pc(0),ylabel:pc(1),refs:[{x:0},{y:0}],caption:t('高变特征 ','Most variable features · ')+a.variance[0].features+(+a.o.pair>=0?t(' · 细线连接配对样本',' · Lines connect matched samples'):'')})
}
function correlation(a){
 const keys=a.d.a.map(r=>r.key),mat=a.correlation.map(r=>keys.map(k=>r[k]))
 return matrix({title:t('样本相关性','Sample correlation')+' · '+a.o.correlation,cols:keys,rows:keys,values:mat,colors:[palette()[1],palette()[0]],min:Math.min(.95,Math.floor(Math.min(...mat.flat())*20)/20),max:1,show:keys.length<=11,caption:t('样本编号对应样本质控表','See the sample QC table for original IDs')})
}
function heat(a){
 const keys=a.d.a.map(r=>r.key),cols=keys.map((k,i)=>k+' · '+(a.d.a[i].group===a.o.ref?'R':'T')),features=a.heat.slice(0,16)
 return matrix({title:t('差异排序前列基因','Top-ranked genes'),cols,rows:features.map(r=>label(a.d.genes[r.id-1])),values:features.map(r=>keys.map(k=>r[k])),min:-2,max:2,show:false,caption:t('行 Z 分数，颜色截断于 ±2 · R 对照 / T 比较','Row z scores clipped at ±2 · R reference / T test')})
}
function pathway(a,key){
 const c=palette(),d=a[key].filter(q=>valid(q.FDR)&&q.FDR<1).slice(0,10)
 if(!d.length)return l=>frame(text(40,150,t('没有可显示的通路','No sets to display')),key==='pathways'?'CAMERA':'ORA',l,t('完整背景与结果请见导出表。','See exported tables for the full tested set.'))
 return interval({title:key==='pathways'?'CAMERA · '+t('竞争性基因集检验','Competitive gene-set test'):'ORA · '+t('方向性富集','Directional over-representation'),fmt:x=>Number(x).toFixed(2),rows:d.map(q=>({key:a.sets.sets[q.set-1].id.startsWith('R-HSA')?a.sets.sets[q.set-1].id:a.sets.sets[q.set-1].name,v:-Math.log10(Math.max(1e-300,q.FDR))*q.direction,shape:q.direction===1?2:0,color:q.direction===1?c[1]:c[0]})),xlabel:'Direction × −log₁₀ (FDR)',caption:t('按 FDR 排序，左侧下调，右侧上调。未达阈值者也可显示。','Ranked by FDR · Left, lower · Right, higher · Includes non-hits')})
}
export function figure(a,k){
 const q=a.o.mode==='counts',samples=a.d.a
 const score=()=>xy({title:t('均值与标准差','Mean–variance diagnostic'),xlabel:q?'Mean log₂ CPM':'Mean log₂ expression',ylabel:'SD',series:[{data:a.mean_variance.map(r=>({x:r.mean,y:r.sd})),line:true,r:2.75}],caption:t('按平均表达量分为 50 组，绘制中位数','Medians within 50 bins of gene means')})
 const lib=()=>xy({title:q?t('文库与检出基因','Library complexity'):t('表达分布','Expression distributions'),xlabel:q?'Reads (million)':'Median log₂ expression',ylabel:q?'Detected genes':'IQR',series:sampleSeries(a,a.sample_qc.map((r,i)=>({x:q?r.raw_library/1e6:r.median_log_expression,y:q?r.detected:r.IQR,label:samples[i].id})),false),caption:q?t('基于过滤前原始计数','Raw counts before filtering'):t('标准化表达矩阵','Normalised expression matrix')})
 if(k==='qc')return manuscript([[lib(),score()],[pca(a),correlation(a)]],'RNA-seq · sample quality')
 if(k==='path')return manuscript([[pathway(a,'pathways'),pathway(a,'enrichment')]],'RNA-seq · gene sets')
 if(k==='overview')return manuscript([[cloud(a,0),cloud(a,1)],[heat(a),a.o.both&&q?cloud(a,2):pca(a)]],'RNA-seq · differential expression')
 const panels={pca:()=>pca(a),matrix:()=>correlation(a),heat:()=>heat(a),volcano:()=>cloud(a,0),ma:()=>cloud(a,1),agree:()=>cloud(a,2),library:lib,trend:score,camera:()=>pathway(a,'pathways'),ora:()=>pathway(a,'enrichment')}
 return manuscript([[panels[k]()]],'RNA-seq · '+k)
}
export function geneFigure(a,id,values){
 const target=a.all_results.find(q=>q.id===id)
 if(!target||!values.length)return ''
 const x=a.d.a.map(r=>+(r.group===a.o.test)),seq=[0,0],sizes=[a.d.n0,a.d.n1]
 const pts=values.map((v,i)=>({x:x[i]+(seq[x[i]]++-(sizes[x[i]]-1)/2)*.26/sizes[x[i]],y:v,label:a.d.a[i].id}))
 const gp=xy({title:a.d.genes[id-1],series:sampleSeries(a,pts),xlabel:t('分组','Condition'),ylabel:a.o.mode==='counts'?'TMM log₂ CPM':'log₂ expression',xd:[-.35,1.35],xticks:[0,1],labelsX:[a.o.ref,a.o.test].map(v=>short(v,18)),names:false,caption:'log₂ FC = '+n(target.log2FC)+'   ·   FDR = '+n(target.FDR)+'   ·   n = '+values.length})
 return manuscript([[gp]],a.d.genes[id-1])
}
