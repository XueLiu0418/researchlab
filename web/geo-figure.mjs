import {labels,colors,ink,muted,light,rule,white,wash,seq,avg,box,seg,mid,end,glyph,tip,mark,axisRange,axes,plate,short,thin,tick} from './clinical-art.mjs?v=2828c03623818f'
import {readNote,pct,dec} from './figure-reading.mjs?v=2828c03623818f'
import {attachNotes} from './analysis-plate.mjs?v=2828c03623818f'
import {records} from './biomed-art.mjs?v=2828c03623818f'
import {regionName,seriesURL} from './geo-data.mjs?v=2828c03623818f'

export const geoLinks=[['NCBI · GEO2R','https://www.ncbi.nlm.nih.gov/geo/info/geo2r.html'],['GEOquery · Bioconductor','https://bioconductor.org/packages/release/bioc/html/GEOquery.html'],['limma','https://bioconductor.org/packages/release/bioc/html/limma.html'],['HGNC','https://www.genenames.org/about/license/']]
export function geoPlate(d,plan,sel,table,trace,v={}){
 const t=labels(v),c=colors(v),counts=d.mode==='counts',paired=!!plan.pair,groups=[plan.ref,plan.test]
 const sampleCounts=groups.map(k=>sel.filter(q=>q.group===k).length),n=sel.length,ref=groups[0],target=groups[1],omitted=d.sourceSize-n
 const low=t('当前仅描述选定样本。组间差异需在实验设计中核对配对、混杂和多重检验。','These are selected-sample summaries. Check pairing, confounding and multiplicity before differential testing.')
 const level=counts?'log2(CPM + 1)':t('标准化 log2 表达','Normalized log2 signal')
 const raw=counts?'log2(count + 1)':level
 const vals=table.filter(q=>q.seen>0),valid=trace?.values.filter(q=>Number.isFinite(q.value))||[]
 const ms=groups.map(k=>avg(valid.filter(q=>q.group===k).map(q=>q.value)))
 const byPair=new Map()
 if(paired)valid.forEach(q=>{if(!byPair.has(q.subject))byPair.set(q.subject,[]);byPair.get(q.subject)[groups.indexOf(q.group)]=q.value})
 const links=[...byPair].filter(([k,a])=>a.length===2&&Number.isFinite(a[0])&&Number.isFinite(a[1]))
 const delta=paired?avg(links.map(([k,a])=>a[1]-a[0])):ms.every(Number.isFinite)?ms[1]-ms[0]:null
 const profile=t(`${d.code}，比较 ${target}（n = ${sampleCounts[1]}）与 ${ref}（n = ${sampleCounts[0]}）。${paired?'线段连接完整配对。':'两组独立展示。'}`,`${d.code}. ${target} (n = ${sampleCounts[1]}) compared with ${ref} (n = ${sampleCounts[0]}). ${paired?'Lines connect complete pairs.':'Groups are displayed separately.'}`)
 const groupText=t(`来源 ${d.sourceSize} 个样本，本图纳入 ${n} 个，未纳入 ${omitted} 个。`,`The series provides ${d.sourceSize} samples. The current figure includes ${n} and omits ${omitted}.`)
 const cap1=t('按显示次序绘制每个样本的第 5、25、50、75、95 百分位。','Sample distributions show the 5th, 25th, 50th, 75th and 95th percentiles.')+' '+(counts?t('仅对非零原始计数作展示变换。','Display transformation limited to nonzero counts.'):t('使用提交者标准化的探针信号。','Using normalized probe intensities provided by the submitter.'))
 const cap2=trace?t(`${trace.key} 由 ${trace.source.length} 个特征表示。点为样本，横线为组均值。`,`${trace.key} uses ${trace.source.length} feature(s). Points represent samples. Horizontal bars indicate means.`)+(counts?t(' CPM 仅供展示。',' CPM for display only.'):trace.source.length>1?t(' 探针按 log2 表达取算术均值。',' Arithmetic mean across log2 probe values.'):''):''
 const sub=trace&&valid.length?t(`${target} 和 ${ref} 的均值分别为 ${dec(ms[1])} 和 ${dec(ms[0])}，${paired?'完整配对的平均差':'未调整均值差'}为 ${dec(delta)}。`,`Mean values in ${target} and ${ref} were ${dec(ms[1])} and ${dec(ms[0])}. ${paired?'Mean within-pair difference':'Unadjusted mean difference'} ${dec(delta)}.`):''
 const direction=Number.isFinite(delta)?t(`当前样本中，${trace.key} 在 ${target} 组的平均表达${delta===0?'与':delta>0?'高于':'低于'} ${ref} 组${delta===0?'相同':''}。该图未进行显著性检验。`,`In this sample, ${trace.key} expression in ${target} was ${delta===0?'equal on average':delta>0?'higher on average':'lower on average'}. No significance test is shown.`):t('无可比较数据。','No usable contrast.')
 const title=trace?d.code+' · '+trace.key:d.code+' · '+t('表达质控','Expression QC')
 const A={name:t('样本表达分布','Sample distributions'),note:'n = '+n,w:trace?580:1016,h:370,caption:cap1,
 draw:w=>{
    const maxX=table.length
    const a=axes({L:68,R:w-15,T:68,B:311,x:axisRange([],{fixed:[.45,maxX+.55],ticks:thin(seq(maxX).map(i=>i+1),7)}),y:axisRange(vals.flatMap(q=>[q.p05,q.p95])),xname:t('样本顺序','Sample index'),yname:raw,grid:true})
    const step=(a.R-a.L)/Math.max(1,table.length),width=Math.min(22,step*.65)
    let s=a.bg
    groups.forEach((k,j)=>{s+=mark(82+j*220,44,c[j],0,5)+glyph(94+j*220,49,short(k,20)+' · '+sampleCounts[j],13.5)})
    table.forEach((row,i)=>{
       if(!row.seen)return
       const x=a.X(i+1),col=c[groups.indexOf(row.group)]
       s+=tip(row.sample+' · '+dec(row.p50),seg(x,a.Y(row.p05),x,a.Y(row.p95),col,1.1)+box(x-width/2,a.Y(row.p75),width,Math.max(1,a.Y(row.p25)-a.Y(row.p75)),col,'fill-opacity=".78"')+seg(x-width/2-1,a.Y(row.p50),x+width/2+1,a.Y(row.p50),ink,1.25))
    })
    return s+a.fg
 }}
 const B={name:short(trace?.key||'',23),note:paired?t('配对','Paired'):t('分组','By group'),w:408,h:370,caption:cap2,
 draw:w=>{
    const a=axes({L:75,R:w-15,T:56,B:310,x:axisRange([],{fixed:[-.6,1.6],ticks:[0,1]}),y:axisRange(valid.map(q=>q.value),{outer:.12}),fx:q=>short(groups[q],15),yname:level,grid:true})
    let s=a.bg
    for(let [key,z] of links)s+=tip(key,seg(a.X(0),a.Y(z[0]),a.X(1),a.Y(z[1]),'#aab6c9',1.2,'','stroke-opacity=".63"'))
    groups.forEach((k,j)=>{
       const subset=valid.filter(q=>q.group===k)
       subset.forEach((q,n)=>{const x=a.X(j)+(paired?0:((n*.6180339887)%1-.5)*50)
          s+=tip(q.sample+' · '+dec(q.value),mark(x,a.Y(q.value),c[j],j,4.5,white,.8,.82))})
       if(Number.isFinite(ms[j]))s+=seg(a.X(j)-32,a.Y(ms[j]),a.X(j)+32,a.Y(ms[j]),ink,2.1)
    })
    return s+a.fg+mid(w/2,359,t('均值差','Mean difference')+'  '+dec(delta),14,ink,700)
 }}
 const a0=vals.map(r=>r.p50),a1=table.reduce((s,r)=>s+r.miss,0)
 const range=t(`样本中位数范围 ${dec(Math.min(...a0))} 至 ${dec(Math.max(...a0))}，有 ${a1} 个缺失值。`,`Sample medians range from ${dec(Math.min(...a0))} to ${dec(Math.max(...a0))}. Missing entries ${a1}.`)
 const q1=readNote(A.name,cap1,range,groupText,t('分布相近不能排除批次差异或样本标记错误。','Comparable distributions cannot rule out batch effects or label errors.'),[[t('输入特征','Features'),d.probes.length],[t('保留样本','Included samples'),n]])
 const q2=trace?readNote(B.name,cap2,sub,direction,low+' '+t('同一基因的不同探针可能针对不同转录本。','Different probes may target different transcripts.'),[[ref,dec(ms[0],5)],[target,dec(ms[1],5)],[t('来源特征','Feature IDs'),trace.source.slice(0,20).join(', ')]]):null
 const note=t(`${d.gpl}，${paired?'完整配对':'非配对'}，${d.probes.length} 个输入特征。`,`${d.gpl}, ${paired?'complete pairs':'unpaired'}, ${d.probes.length} input features.`)
 let plateA=plate({v,title,caption:profile+' '+cap1+' '+cap2,rows:[trace?[A,B]:[A]],subtitle:note,refs:[...(d.link?[[d.code,d.link]]:[]),...geoLinks],details:[{name:'sample-order',data:records(table)},...(trace?[{name:'expression',data:records(trace.values)}]:[])]})
 return attachNotes(plateA,v,readNote(title,profile,groupText+' '+sub,trace?direction:range,low,[['GEO',d.code],[t('平台','Platform'),d.gpl],['n',n]]),[q1,...(q2?[q2]:[])])
}
