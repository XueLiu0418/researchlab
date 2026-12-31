import {t,h,svgFrame} from './labkit.mjs?v=75c45309f7193f'
import {box,seg,mid,glyph,ink,muted,arrow,short,tip,colors,white,light} from './clinical-art.mjs?v=75c45309f7193f'
import {readNote,figureGuide} from './figure-reading.mjs?v=75c45309f7193f'
const specs=()=>({
 'scibox-diagram':{title:t('数据处理流程','Study workflow'),labels:t(['研究队列','影像或组学','编码与核对','按研究键对齐','分析与复核'],['Cohort','Imaging or omics','Coding & audit','Link study keys','Analysis & review']),nodes:[[107,72],[107,220],[378,72],[642,150],[916,150]],edges:[[0,2],[2,3],[1,3],[3,4]],note:t('箭头为数据处理顺序，连接键与冲突处理须另附日志。','Arrows represent data processing. Provide linkage keys and conflict resolution in the study record.')},
 'paper-figure-archi':{title:t('多模态研究架构','Multimodal study architecture'),labels:t(['临床变量','影像特征','折内预处理','模态融合','独立测试'],['Clinical features','Imaging features','Within-fold prep','Fusion model','Held-out test']),nodes:[[107,72],[107,220],[378,146],[642,146],[916,146]],edges:[[0,2],[1,2],[2,3],[3,4]],note:t('示意为折内拟合的多模态模型。测试记录不得进入特征学习或调参。','The diagram assumes within-fold fitting. Test records must be excluded from feature learning and tuning.')},
 'codex-paper-figure-skill':{title:t('中介分析假设','Mediation assumptions'),labels:t(['暴露 W','中介 M','结局 Y','基线混杂 C'],['Exposure W','Mediator M','Outcome Y','Confounders C']),nodes:[[130,210],[520,129],[906,210],[520,36]],edges:[[3,0],[3,1],[3,2],[0,1],[1,2],[0,2]],note:t('有向边表示预设研究假设，不表示已识别的因果效应。','Directed edges encode prespecified assumptions. They are not estimates of causal effects.')}
})
export function makeWorkflow(key,labels){
 const spec=specs()[key]
 if(!spec)return null
 const {title,nodes,edges,note}=spec
 const texts=nodes.map((v,i)=>String(labels?.[i]||spec.labels[i]).trim()||spec.labels[i])
 const cs=colors({}),w=190,a=50
 const diagramLabels=nodes.map((_,i)=>texts[i])
 const names=edges.map(([i,j])=>texts[i]+' → '+texts[j])
 const xml=s=>h(s).replaceAll('&#39;','&apos;')
 let svg='',cells='<mxCell id="0"/><mxCell id="1" parent="0"/>'
 for(const [i,point] of nodes.entries()){
   const [x,y]=point,color=cs[i===nodes.length-1?1:0]
   cells+=`<mxCell id="n${i}" parent="1" vertex="1" value="${xml(texts[i])}" style="rounded=0;whiteSpace=wrap;html=0;fillColor=#FFFFFF;strokeColor=${color};fontFamily=Arial;fontSize=15;fontColor=#1b2639;"><mxGeometry x="${x-w/2}" y="${y-a/2}" width="${w}" height="${a}" as="geometry"/></mxCell>`
 }
 for(const [k,[i,j]] of edges.entries()){
   const [x,y]=nodes[i],[u,v]=nodes[j],dx=u-x,dy=v-y
   const ratio=Math.min(w/2/(Math.abs(dx)||.0001),a/2/(Math.abs(dy)||.0001))
   svg+=arrow(x+dx*ratio,y+dy*ratio,u-dx*ratio,v-dy*ratio,muted,1.7)
   cells+=`<mxCell id="e${k}" parent="1" edge="1" source="n${i}" target="n${j}" style="edgeStyle=none;endArrow=block;rounded=0;strokeWidth=1.8;strokeColor=#536277;"><mxGeometry relative="1" as="geometry"/></mxCell>`
 }
 for(const [i,[x,y]] of nodes.entries()){
   const color=cs[i===nodes.length-1?1:0],z=texts[i],units=c=>c.codePointAt(0)>255?1.7:1
   const label=[...z].reduce((r,c)=>{if([...r.at(-1)].reduce((u,z)=>u+units(z),0)+units(c)>19)r.push('');r[r.length-1]+=c;return r},[''])
   svg+=tip(z,box(x-w/2,y-a/2,w,a,white,`stroke="${color}" stroke-width="1.6"`)+box(x-w/2,y-a/2,5,a,color)+
      (label.length===1?mid(x+1,y+5,z,15,ink,600):mid(x+1,y-4,label[0],14,ink,600)+mid(x+1,y+14,short(label.slice(1).join(''),20),14,ink,600)))
 }
 const drawio=`<mxfile host="app.diagrams.net"><diagram name="${xml(title)}" id="researchlab"><mxGraphModel grid="1" gridSize="10" page="1" pageWidth="1036" pageHeight="300"><root>${cells}</root></mxGraphModel></diagram></mxfile>`
 const summary=readNote(title,t('研究设计示意图，方框为研究要素，箭头为预设连接。','Design schematic. Boxes are study elements and arrows are planned links.'),
 t(`当前源稿有 ${texts.length} 个节点和 ${edges.length} 条有向边。`,`The editable source has ${texts.length} nodes and ${edges.length} directed edges. `)+names.join(' · '),
 t('此图记录研究设计，可以据此逐条核实连接。没有使用研究结果数据。','This is a diagram of the proposed design. Check each link. No outcome data were used.'),note)
 return {title,drawio,texts:diagramLabels,svg:svgFrame(svg,1036,263,title).replace('<rect width="100%" height="100%" fill="white"/>','<rect width="1036" height="263" fill="#ffffff"/>'),summary,guide:figureGuide(summary,{badge:t('可编辑示意图','Editable schematic')})}
}
export function compareRecords(rows,tol){
 if(!Number.isFinite(tol)||tol<0)throw Error(t('绝对容差须为非负数。','Use a nonnegative absolute tolerance.'))
 if(!rows?.length||rows.length>250)throw Error(t('请提交 1 至 250 行。','Use 1–250 rows.'))
 const seen=new Set()
 const n=s=>/^[+\-]?(?:\d+\.?\d*|\.\d+)(?:e[+\-]?\d+)?$/i.test(s)&&Number.isFinite(+s)?+s:null
 return rows.map(v=>{
   const k=v.key?.trim(),a=n(v.source),b=n(v.reported)
   if(!k||seen.has(k)||k.length>180)throw Error(t('列名应为 key,source,reported。key 不可空白或重复。','Use headers key,source,reported. Keys must be unique and nonempty.'))
   seen.add(k)
   const d=a==null||b==null?null:Math.abs(a-b)
   return {key:k,source:a,reported:b,difference:Number.isFinite(d)?d:null,status:!Number.isFinite(d)?'missing':d<=tol?'match':'different'}
 })
}
