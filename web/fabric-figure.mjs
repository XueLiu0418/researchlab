import {box,glyph,mid,end,seg,mark,tip,colors,labels,plate,short,muted,light,ink,white,wash} from './clinical-art.mjs?v=c77bdc12ec2592'
import {dec,pct,readNote} from './figure-reading.mjs?v=c77bdc12ec2592'
import {attachNotes} from './analysis-plate.mjs?v=c77bdc12ec2592'

export const refs=[
 ['RECORD · PLOS Medicine','https://journals.plos.org/plosmedicine/article?id=10.1371/journal.pmed.1001885'],
 ['Kahn et al. · Data quality','https://pubmed.ncbi.nlm.nih.gov/27713905/'],
 ['OHDSI · DataQualityDashboard','https://github.com/OHDSI/DataQualityDashboard'],
 ['W3C PROV-O','https://www.w3.org/TR/prov-o/'],
 ['UCUM','https://ucum.org/ucum']
]
const abbrev=(s,n)=>short(s,n)
export function fabricPlate(r,v={},sim=false,src=''){
 const t=labels(v),cs=colors(v),sources=r.summary,m=r.mapping,q=r.coverage,count=r.count,N=r.base
 const limited=m.slice().sort((x,y)=>y.missingOut-x.missingOut).slice(0,12)
 const total=sources.reduce((s,y)=>s+y.input,0)
 const labelsA=[t('来源','Source'),t('输入行','Input rows'),t('合格行¹','Eligible¹'),t('多行键','Multirow keys'),t('冲突键','Conflicts'),t('链接成功','Linked'),t('主表覆盖','Anchor coverage')]
 const title=t('多源数据链接与完整性','Source linkage and completeness')
 const sample=t(`主表共 ${N} 个唯一研究单位，输出 ${count} 个，保留 ${pct(count/N)}。`,`${count} of ${N} distinct anchor units were retained (${pct(count/N)}).`)
 const common=t('连接成功只说明编码键与筛选规则相符，无法核实跨系统身份、术语等价或时间记录的真实性。','Successful linkage establishes agreement under the specified keys and rules. It cannot establish identity, semantic equivalence or timestamp validity.')
 const weak=sources.slice(1).filter(s=>s.matched<N).sort((x,y)=>x.matched-y.matched)
 const summ=weak.length?t(`附表 ${weak[0].source} 覆盖率最低，${N-weak[0].matched} 个主表单位没有可用链接。`,`Source ${weak[0].source} had the lowest coverage. ${N-weak[0].matched} anchor units had no accepted link.`):t('所有主表单位在各附表均有可用链接。','All anchor units linked to an eligible record in every secondary source.')
 const disposition=t(`${q.early} 行早于窗口，${q.late} 行晚于窗口，${q.unknown} 行时间无效。`,`${q.early} records preceded the window, ${q.late} followed it and ${q.unknown} had invalid times.`)
 const limitTime=q.unverified?t(`有 ${q.unverified} 个来源的候选基线或暴露字段未做逐行时间核查，需对照方案核实。`,`${q.unverified} source(s) with baseline or exposure fields lacked row-wise time checks. Verify the protocol.`):t('仅核对所选时间字段。采集时间和结果可用时间可能不同。','These checks use the selected timestamp. Collection and availability may differ.')
 const outMissing=m.reduce((s,y)=>s+y.missingOut,0),top=limited[0]
 const miss=count?t(`${count*m.length} 个输出数据格中，${outMissing} 个缺失（${pct(outMissing/(count*m.length))}），不含连接键。`,`${outMissing} of ${count*m.length} output cells were missing (${pct(outMissing/(count*m.length))}), excluding the linkage key.`):t('输出为空，不能估计缺失率。','An empty output has no defined missing fraction.')
 const topText=!count?t('需检查取交集后的样本损失。','Review attrition under intersection linkage.'):!top.missingOut?t('本次输出的映射字段均有记录。','All mapped output fields are populated.'):t(`${top.alias} 有 ${top.missingOut} 个缺失值，属于缺失最多的字段。`,`${top.alias} had ${top.missingOut} missing observations, among the most incomplete fields.`)
 const caution=t('输入和输出的统计单位不同。输出缺失可来自未链接、原始缺失或转换失败，图中无法判断缺失机制。','Source rows and linked units have different denominators. Output missingness can reflect failed linkage, source gaps or conversion errors. Its mechanism is unknown.')
 const a={name:t('来源与链接覆盖','Linkage by source'),note:'n = '+N,h:102+sources.length*35,
  caption:t('每行一个来源。输入按原始行计，合格行仅包括键存在于主表且符合所设时间窗的记录。多行键和冲突按主表单位计，条长为链接覆盖率。','Each row is one source. Eligible records have an anchor key and meet any time restriction. Repeats, unresolved conflicts and coverage are measured per anchor unit.'),
  draw:w=>{
   const x=[10,264,386,516,633,741,876]
   let b=box(4,36,w-8,27,wash)+labelsA.map((s,i)=>i?mid(x[i],54,s,13,muted,600):glyph(x[i],54,s,13,'start',muted,600)).join('')
   sources.forEach((s,i)=>{
     const y=86+35*i
     b+=seg(4,y+12,w-4,y+12,light,.85)+glyph(10,y,s.source,14,'start',cs[0],700)+glyph(36,y,abbrev(s.name,21),14)+[s.input,s.eligible,s.repeated,s.conflicts,s.matched].map((v,k)=>mid(x[k+1],y,v,14,k===3&&v?cs[1]:ink,500)).join('')
     b+=box(807,y-10,126,9,wash)+box(807,y-10,126*s.matched/N,9,cs[0])+end(1002,y,pct(s.matched/N),14)
   })
   return b+glyph(10,85+35*sources.length,t('¹ 键已对齐。仅对明确指定时间窗的附表检查时点。','¹ Keys matched to the anchor. Time checks apply only to sources with a declared window.'),13,'start',muted)
  }}
 const reasons=[t('保留','Used'),t('无键 / 未匹配','Unmatched'),t('时间排除','Time'),t('冲突','Conflict'),t('其他时点','Other time')]
 const stat=sources.map(s=>{
   const ds=r.decisions.filter(x=>x.source===s.source)
   return [s.selected,s.unlinked+s.noKey,s.late+s.early+s.timeInvalid,ds.filter(d=>d.decision==='conflict').length,ds.filter(d=>d.decision==='other_time').length]
 })
 const b={name:t('原始行去向','Disposition of source records'),note:t('链接前','Before join'),w:473,h:325,caption:t('条长标准化为各表原始行数。保留指进入映射的原始记录，统计发生在全表取交集之前。','Each bar sums to the source row count. Used rows contribute to field mapping before any intersection across sources.'),
  draw:w=>{
   const L=48,D=w-68
   let b=''
   reasons.forEach((s,i)=>{const x=8+i%3*154,y=i<3?52:73;b+=box(x,y-10,11,11,cs[i])+glyph(x+18,y,s,13)})
   const gap=174/sources.length
   for(const f of [0,.25,.5,.75,1])b+=seg(L+f*D,106,L+f*D,283,light)+mid(L+f*D,305,f*100+'%',13,muted)
   for(const [i,s] of sources.entries()){
    const y=106+gap*(i+.5),hh=Math.min(32,gap*.62)
    let x=L;b+=glyph(14,y+5,s.source,15,'start',ink,600)
    stat[i].forEach((v,j)=>{
       const length=D*v/s.input
       if(v)b+=tip(reasons[j]+' · '+v,box(x,y-hh/2,length,hh,cs[j])+(length>58?mid(x+length/2,y+5,v,13,white,600):''))
       x+=length
    })
   }
   return b
  }}
 const c={name:t('字段缺失','Field missingness'),note:m.length>12?t('前 12 项','Top 12'):'n = '+m.length,w:515,h:325,caption:t('空心点为源字段在原始行中的缺失比例，实心点为输出字段在主表链接单位中的缺失比例。按输出缺失数降序，最多展示 12 项。','Hollow circles are fractions missing among input rows. Filled diamonds use output units. Up to 12 fields are shown by descending output missing count.'),
  draw:w=>{
   let b=mark(15,47,white,0,4.5,cs[1],2)+glyph(28,52,t('原始字段','Source'),13)+mark(151,47,cs[0],3,5)+glyph(166,52,t('链接后','Linked'),13)
   const L=193,R=485,D=R-L
   for(const f of [0,.25,.5,.75,1])b+=seg(L+f*D,67,L+f*D,282,light)+mid(L+f*D,305,f*100+'%',13,muted)
   for(const [i,z] of limited.entries()){
     const y=69+211/limited.length*(i+.5),a=z.missingIn/sources.find(s=>s.source===z.source).input,k=count?z.missingOut/count:0
     b+=tip(z.source+' · '+z.alias,glyph(7,y+4,z.source+'  '+abbrev(z.alias,19),13))
     b+=seg(L,y,R,y,light,.6,'2 3')+(count?seg(L+a*D,y,L+k*D,y,muted,1.3):'')
     b+=tip(pct(a,2),mark(L+a*D,y,white,0,5,cs[1],1.7))+(count?tip(pct(k,2),mark(L+k*D,y,cs[0],3,3.6,white,.6)):'')
   }
   return b
  }}
 const all=[a,b,c],p=plate({v,title,sim,subtitle:[src||'ResearchLab',r.log.join==='inner'?t('各表交集','Intersection'):t('保留主表','Preserve anchor'),N+' → '+count,r.log.csv_sha256.slice(0,10)].join('   '),rows:[[a],[b,c]],caption:all.map((q,i)=>'abc'[i]+', '+q.caption).join(' '),refs,
 details:[{name:'sources',data:[['source','input','used','conflicts','linked'],...sources.map(s=>[s.source,s.input,s.selected,s.conflicts,s.matched])]},{name:'missing',data:[['source','output','source missing','linked missing'],...m.map(q=>[q.source,q.alias,q.missingIn,q.missingOut])]}]})
 return attachNotes(p,v,readNote(title,p.caption,sample+' '+disposition+' '+miss,summ+' '+topText,common+' '+limitTime,[[t('原始行','Source records'),total],[t('冲突键 / 来源','Key conflicts across sources'),q.conflicts],[t('有效字段','Fields'),m.length]]),[
    readNote('',a.caption,sample,summ,common,sources.map(s=>[s.source+' · '+s.name,s.matched+' / '+N,pct(s.matched/N)])),
    readNote('',b.caption,disposition,t(`冲突涉及 ${q.conflicts} 个来源内的键。未使用冲突值补全主表。`,`${q.conflicts} source–key pairs remained unresolved. Their conflicting values were not used.`),limitTime,sources.map((s,i)=>[s.source,stat[i].join(' / ')])),
    readNote('',c.caption,miss,topText,caution,limited.map(z=>[z.alias,z.missingIn,count?z.missingOut:'—']))
 ],sim)
}
