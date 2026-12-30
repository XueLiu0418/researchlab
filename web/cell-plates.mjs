import {labels,colors,ink,muted,rule,light,white,wash,axis,seq,avg,fmt,mix,dotsColor,box,seg,glyph,mid,end,turns,g,tip,trace,mark,axisRange,axes,plate,short,thin,arrow} from './clinical-art.mjs?v=ec74853b0a8b68'
import {attachNotes} from './analysis-plate.mjs?v=ec74853b0a8b68'
import {dec,pct,readNote,describe} from './figure-reading.mjs?v=ec74853b0a8b68'
import {fitFrame,imageTag,stripKey,histogram,records,noValues} from './biomed-art.mjs?v=ec74853b0a8b68'

export const references=[
 ['Single-cell best practices','https://www.sc-best-practices.org/preprocessing-visualization/dimensionality-reduction/'],
 ['Squair et al. · Nature Communications','https://www.nature.com/articles/s41467-021-25960-2'],
 ['Squidpy · Nature Methods','https://www.nature.com/articles/s41592-021-01358-2'],
 ['Spatial benchmarks · Nature Methods','https://www.nature.com/articles/s41592-022-01480-9'],
 ['UMAP.js','https://github.com/PAIR-code/umap-js'],
 ['Graphology · Louvain','https://graphology.github.io/standard-library/communities-louvain.html']
]
export const sources10x={
 pbmc3k:'https://www.10xgenomics.com/datasets/3-k-pbm-cs-from-a-healthy-donor-1-standard-1-1-0',
 lymph:'https://www.10xgenomics.com/datasets/human-lymph-node-1-standard-1-1-0'
}
const dot=(x,y,r,fill,opacity=1)=>`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${Math.max(.2,r).toFixed(2)}" fill="${fill}"${opacity===1?'':' opacity="'+opacity+'"'} />`
const theme=v=>{
 const c=colors(v)
 if((!v?.tone||v.tone==='auto')&&!globalThis.FigTheme?.value)return [...c.slice(0,6),'#42667c','#df7764','#9c74bc','#5c85bb','#9a5a3b','#8c4a76','#7b84ca','#58738e','#c48a4c','#786060']
 return c
}
const prop=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
const thermal=x=>{
 const ramp=['#231d45','#493584','#902975','#da4a5c','#f88644','#ffe49c']
 const z=prop(x)*5,k=Math.min(Math.floor(z),4)
 return mix(ramp[k],ramp[k+1],z-k)
}
const pos=(a,p)=>a[Math.round((a.length-1)*p)]
const median=raw=>{let a=raw.filter(Number.isFinite).sort((a,b)=>a-b);return a.length?(a[a.length>>1]+a[(a.length-1)>>1])/2:null}
const density=(v,t,x)=>v.tone==='mono'?mix('#edf0f3','#1a2940',prop(x)):mix('#eceffa',t,prop(x))
const pctfmt=x=>pct(x,1)
const lab=(r,j)=>r.reviewed?.[j]||r.table.groups[j]?.suggestion||''
const id=j=>'C'+(j+1)
const reduced=(i,a,b)=>a+(b-a)*i
const uniform=(points,L,T,W,H)=>{
 const xx=points.map(p=>p[0]),yy=points.map(p=>p[1])
 const xlo=Math.min(...xx),xhi=Math.max(...xx),ylo=Math.min(...yy),yhi=Math.max(...yy)
 const k=Math.min(W/Math.max(1e-5,xhi-xlo),H/Math.max(1e-5,yhi-ylo))
 return {X:v=>L+W/2+(v-(xlo+xhi)/2)*k,Y:v=>T+H/2+(v-(ylo+yhi)/2)*k,k}
}
const axisLabel=(kind,x)=>kind==='pca'?'PC'+x:'UMAP '+x
const binaryText=(t,q)=>q<t(1,1)?pct(q,1):'100%'
function scatter(r,v,t,c,{w=494,h=418,mode='groups',varIndex=0,projection=0,spatial=false}={}){
 const q=r.graph,pts=spatial?r.pca.order:q.xy,groups=mode==='groups'
 const outline=mode==='resid',proj=mode==='weight'
 const f=spatial&&r.info.shape?fitFrame(r.info.shape,5,36,w-10,h-91):uniform(pts,43,46,w-59,h-121)
 let bg='',extra='',cloud=''
 const inside=spatial&&r.image&&v.background!=='off'&&r.info.shape
 if(inside)bg+=imageTag(r.image,f.x,f.y,f.w,f.h,v.background==='full'?1:.39)
 const points=seq(pts.length)
 const warm=spatial&&!groups&&v.tone!=='mono'&&v.tone!=='contrast'&&!globalThis.FigTheme?.value
 let vals=null,high=0
 if(!groups){
    vals=outline?r.projected.residual:proj?r.projected.values.map((a,i)=>r.projected.used[i]?a[projection]:null):r.signal.values[varIndex]
    const ok=vals.filter(Number.isFinite).sort((x,y)=>x-y)
    high=proj||outline?1:v.scale==='max'?ok.at(-1):pos(ok,.99)
    if(!high)high=ok.at(-1)||1
    points.sort((i,j)=>(vals[i]??-1)-(vals[j]??-1))
 }
 const size=spatial&&r.info.spot?Math.max(.4,f.k*r.info.spot*.49):spatial?Math.min(4.1,136/Math.sqrt(pts.length)):Math.min(3.2,Math.max(1.15,90/Math.sqrt(pts.length)))
 const alpha=spatial?(+v.alpha||.93):.88,depth=outline?c[1]:c[0]
 const x0=18
 for(const i of points){
    const colour=groups?c[q.labels[i]%c.length]:vals[i]==null?'#abaeb9':warm?thermal(vals[i]/high):density(v,depth,vals[i]/high)
    const X=f.X(pts[i][0]),Y=spatial&&!r.info.shape?h-30-f.Y(pts[i][1]):f.Y(pts[i][1])
    cloud+=dot(X,Y,size*(+v.radius||1),colour,alpha)
 }
 if(!spatial){
    const y=h-64
    extra+=arrow(27,y,88,y,axis,1.4)+arrow(27,y,27,y-59,axis,1.4)+glyph(30,y+16,axisLabel(r.params.embedding,1),12.8)+turns(18,y-30,axisLabel(r.params.embedding,2),-90,'middle',12.8)
 }
 if(groups){
    const placed=[]
    if(v.identifiers==='on'||(!spatial&&v.identifiers!=='off'))for(let j=0;j<Math.min(q.groups,18);j++){
        let ind=points.filter(i=>q.labels[i]===j)
        if(!ind.length)continue
        let x=median(ind.map(i=>f.X(pts[i][0]))),y=median(ind.map(i=>spatial&&!r.info.shape?h-30-f.Y(pts[i][1]):f.Y(pts[i][1])))
        let [a,b]=[x,y]
        if(!spatial&&ind.length<55){x+=x<w/2?-19:19;y+=y>h/2?-12:13}
        for(let k=0;k<58;k++){
            if(!placed.some(([u,z])=>Math.hypot(x-u,y-z)<24))break
            x=prop(a+Math.cos(k*2.4)*Math.sqrt(k+1)*6,17,w-18);y=prop(b+Math.sin(k*2.4)*Math.sqrt(k+1)*6,46,h-76)
        }
        if(Math.hypot(x-a,y-b)>13)extra+=seg(a,b,x,y,'#333d54',1.1)
        placed.push([x,y])
        extra+=dot(x,y,10.7,white,.92)+mid(x,y+4.3,j+1,13.3,ink,700)
    }
    const n=Math.min(q.groups,16),step=(w-24)/n
    extra+=seq(n).map(i=>dot(12+step*(i+.5),h-30,4.5,c[i%c.length])+mid(12+step*(i+.5),h-10,id(i),12.5,muted)).join('')
 }else{
    const key=outline?t('相对残差','Relative residual'):proj?t('参考权重','Relative weight'):v.scale==='max'?'log1p(CP10K)':'log1p(CP10K) · P99'
    const l=spatial?58:108
    const len=w-l-(spatial?58:50)
    extra+=stripKey(l,h-37,len,'#eceffa',depth,'0',dec(high,2),'',key)
    if(warm)extra+=seq(80).map(i=>box(l+i*len/80,h-37,len/80+.2,10,thermal(i/79))).join('')
 }
 return bg+cloud+extra
}
function qcPanels(r,v,c,t){
 const {pca:p,params:d,info:i}=r
 const y=p.detected,x=p.lib.map(z=>Math.log10(z+1)),z=p.mt,inc=new Set(p.ix)
 const pass=t('保留','Kept'),fail=t('排除','Excluded'),rN=i.n-p.n
 const total=t('输入','Loaded'),mtDen=p.mt.filter((_,i)=>inc.has(i))
 const isSp=i.spatial
 const countText=`${i.n} → ${p.n}`
 const keepTxt=t(`从 ${i.n} 个观测中保留 ${p.n} 个（${pct(p.n/i.n)}）。`,`Retained ${p.n} of ${i.n} observations (${pct(p.n/i.n)}).`)
 const losses=[t('元数据或组织标记','Metadata / tissue'),t('UMI 过低','Low UMI'),t('检出基因少','Few genes'),t('检出基因多','Many genes'),t('线粒体比例高','High MT')]
 const v1=p.variance.map(x=>x*100),vsum=v1.reduce((a,b)=>a+b,0),num=Math.min(3,p.loadings.length)
 const review=t('阈值应按样本和组织复核。这一步没有替代双细胞识别或环境 RNA 校正。','Review thresholds by sample and tissue. This step does not identify doublets or remove ambient RNA.')
 const different=t('各项按显示顺序逐步筛除。同一观测只计入第一个未通过的条件。','Filters are applied in order. Each observation is assigned to its first failed rule.')
 const chart=[{name:t('文库复杂度','Library complexity'),note:countText,w:494,h:340,
 caption:t('每点对应一个输入观测。横轴为 log10(UMI + 1)，纵轴为检出基因数。','Each point is an input barcode. The axes show log10(UMI + 1) and detected genes.'),
 read:t(`保留集的 UMI 中位数为 ${dec(median(p.ix.map(j=>p.lib[j])),1)}，检出基因中位数为 ${dec(median(p.ix.map(j=>p.detected[j])),1)}。`,`Medians after filtering were ${dec(median(p.ix.map(j=>p.lib[j])),1)} UMIs and ${dec(median(p.ix.map(j=>p.detected[j])),1)} genes.`),conclusion:keepTxt,limit:review,
 draw:w=>{
    const a=axes({L:72,R:w-22,T:71,B:287,x:axisRange(x),y:axisRange(y,{zero:true}),xname:'log10(UMI + 1)',yname:t('检出基因数','Genes detected')})
    let q=a.bg
    for(const ok of [true,false])for(let j=0;j<x.length;j++)if(inc.has(j)===ok)q+=dot(a.X(x[j]),a.Y(y[j]),ok?1.85:2.6,ok?c[0]:c[1],ok?.39:.88)
    for(const cut of [+d.minGenes,+d.maxGenes])if(cut>0&&a.Y(cut)>a.T&&a.Y(cut)<a.B)q+=seg(a.L,a.Y(cut),a.R,a.Y(cut),muted,1.3,'4 4')
    if(d.minUmi&&a.X(Math.log10(+d.minUmi+1))>a.L&&a.X(Math.log10(+d.minUmi+1))<a.R)q+=seg(a.X(Math.log10(+d.minUmi+1)),a.T,a.X(Math.log10(+d.minUmi+1)),a.B,muted,1.3,'4 4')
    return q+a.fg+dot(80,47,4.6,c[0])+glyph(92,52,pass+'  '+p.n,13.6)+dot(243,47,4.6,c[1])+glyph(255,52,fail+'  '+rN,13.6)
 }},
 {name:t('逐步质控','Sequential filters'),note:t('首次未通过','First failed rule'),w:494,h:340,caption:different,
  read:p.removed.map((q,j)=>losses[j]+' '+q).join(' · ')+'.',
  conclusion:rN?t(`本次排除 ${rN} 个，其中“${losses[p.removed.indexOf(Math.max(...p.removed))]}”计数最多。`,`Of ${rN} exclusions, the largest category was “${losses[p.removed.indexOf(Math.max(...p.removed))]}”.`):t('本次没有排除观测。','No observations were excluded.'),limit:review,
  draw:w=>{
    const all=[i.n,...p.removed,p.n],names=[total,...losses,pass],l=151,rgt=w-73
    let q=seq(7).map(j=>{
        const y=57+j*37.5,k=all[j],color=j===0||j===6?c[0]:c[1]
        return end(l-11,y+5,names[j],14)+box(l,y-8,rgt-l,16,wash)+box(l,y-8,(rgt-l)*(j===0||j===6?k/i.n:k/Math.max(rN,1)),16,color)+end(w-5,y+5,k,14.1,ink,700)
    }).join('')
    return q+mid(w/2,323,t('首尾按输入数计，中间各项按排除总数计','First and last / total. Middle rows / excluded.'),13,muted)
 }},
 {name:t('线粒体计数占比','Mitochondrial fraction'),w:494,h:335,note:t('保留集','Retained')+'  '+dec(median(mtDen),2)+'%',
  caption:t('曲线表示在线粒体计数占比给定值以内的观测比例。实线为保留集，虚线为输入集。','Cumulative distributions of mitochondrial percentage. Solid, retained. Dashed, all input.'),
  read:t(`线粒体占比中位数从 ${dec(median(z),2)}% 变为 ${dec(median(mtDen),2)}%，阈值为 ${d.maxMT}%。`,`Median mitochondrial fraction changed from ${dec(median(z),2)}% to ${dec(median(mtDen),2)}%. Cutoff ${d.maxMT}%.`),
  conclusion:i.mt_present?t('该图可定位对线粒体阈值敏感的观测。','The curves show how the mitochondrial threshold affects retention.'):t('没有匹配到 MT- 前缀，请核对基因标识符。','No MT- gene symbols matched. Check feature identifiers.'),
  limit:t('高比例可能与组织或细胞状态有关。仅凭该值不能断言细胞质量。','Tissue or cell state can affect this fraction. It is not a standalone cell quality verdict.'),
  draw:w=>{
     const top=Math.max(1,Math.max(...z)*1.04)
     const a=axes({L:64,R:w-18,T:72,B:280,x:axisRange([],{fixed:[0,top]}),y:axisRange([],{fixed:[0,1],ticks:[0,.25,.5,.75,1]}),xname:t('线粒体 UMI 占比 (%)','Mitochondrial UMI (%)'),yname:t('累积比例','Cumulative fraction'),grid:true})
     let q=a.bg
     ;[mtDen,z].forEach((r,j)=>{
       const values=[...r].sort((a,b)=>a-b)
       q+=trace([[a.L,a.B],...thin(values.map((v,k)=>[a.X(v),a.Y((k+1)/values.length)]),270),[a.R,a.T]],c[j],j?1.65:2.4,j?'6 4':'')
       q+=seg(73+j*165,48,102+j*165,48,c[j],2,j?'6 4':'')+glyph(110+j*165,53,j?total:pass,13.3)
     })
     if(+d.maxMT<top)q+=seg(a.X(+d.maxMT),a.T,a.X(+d.maxMT),a.B,muted,1.1,'3 4')
     return q+a.fg
  }},
 {name:t('主成分解释率','PCA scree plot'),w:494,h:335,note:t('合计','Total')+'  '+dec(vsum,1)+'%',
  caption:t(`按表达均值分箱选择 ${p.selected.length} 个高变基因。点表示各主成分解释的方差比例。`,`${p.selected.length} highly variable genes selected within mean-expression bins. Points show variance explained per component.`),
  read:t(`PC1 解释 ${dec(v1[0],2)}%，PC2 解释 ${dec(v1[1],2)}%，前 ${v1.length} 个成分合计 ${dec(vsum,1)}%。`,`PC1 explains ${dec(v1[0],2)}%, PC2 ${dec(v1[1],2)}%. The first ${v1.length} components explain ${dec(vsum,1)}% in total.`),
  conclusion:t(`PC1 绝对载荷较大的基因为 ${p.loadings[0].slice(0,3).map(g=>g[0]).join('、')}。`,`Largest absolute PC1 loadings include ${p.loadings[0].slice(0,3).map(g=>g[0]).join(', ')}.`),
  limit:t('降维可能保留技术变异。请结合样本来源和批次审查载荷。','Technical variation can persist. Inspect loadings alongside sample IDs and batches.'),
  draw:w=>{
    const a=axes({L:64,R:w-22,T:56,B:280,x:axisRange([],{fixed:[.65,v1.length+.35],ticks:thin(v1.map((_,i)=>i+1),6)}),y:axisRange(v1,{zero:true}),xname:t('主成分','Principal component'),yname:t('解释方差 (%)','Variance explained (%)'),grid:true})
    return a.bg+trace(v1.map((v,j)=>[a.X(j+1),a.Y(v)]),c[0],1.6)+v1.map((v,j)=>dot(a.X(j+1),a.Y(v),j<num?4.1:3.1,j<num?c[1]:c[0])).join('')+a.fg
  }}]
 return {title:isSp?t('空间点质控与降维','Spot quality and dimension reduction'):t('单细胞质控与降维','Cell quality and dimension reduction'),
 description:t('输入、质控去留、线粒体比例及主成分诊断。','Input, filtering, mitochondrial percentages and principal components.'),
 groups:[[0,1],[2,3]],chart,read:keepTxt+' '+chart[0].read,conclusion:chart[3].read,limit:review,evidence:losses.map((x,j)=>[x,p.removed[j]])}
}

function mapPanels(r,v,c,t,spatial){
 const p=r.pca,q=r.graph,a=r.table,f=r.signal.features[+v.feature||0],i=Math.max(0,r.signal.features.indexOf(f))
 const name=r.params.embedding==='pca'?'PCA':'UMAP',top=a.groups[0],upper=f.avg.indexOf(Math.max(...f.avg)),field=f.gene
 const warn=spatial?t('一个空间点可包含多种细胞。相邻点不是独立的生物学重复。','Each spot may contain several cell types. Adjacent spots are not biological replicates.'):t('二维距离受参数和随机种子影响。图中相邻不代表发育顺序，分群也不等于已经确认的细胞类型。','Geometry depends on parameters and seed. Proximity does not establish developmental order. Cluster labels require independent review.')
 const label=t('候选标记','Marker candidates')
 const placement=spatial?(r.info.shape?t('按图像像素坐标绘制，原点在左上。','Image pixels, origin at the upper left.'):t('按录入的 x、y 坐标绘制，y 轴向下。','Input x and y positions, with positive y downwards.')):t(`${name} 展示表达邻域。`,`${name} represents expression neighbourhoods.`)
 const common=t(`社区检测使用前 ${p.variance.length} 个主成分的 ${r.params.neighbors} 近邻图，Louvain 分辨率为 ${r.params.resolution}。`,`Louvain resolution ${r.params.resolution} on ${r.params.neighbors} neighbours using ${p.variance.length} principal components.`)
 const num=t(`${p.n} 个观测分为 ${q.groups} 群。最大群 ${id(top.cluster)} 含 ${top.n} 个，占 ${pct(top.proportion)}。`,`${p.n} observations formed ${q.groups} clusters. The largest, ${id(top.cluster)}, has ${top.n} members (${pct(top.proportion)}).`)
 const related=t(`${field} 在 ${pct(f.detection)} 的观测中检出，平均 log1p(CP10K) 为 ${dec(f.mean)}。`,`${field} was detected in ${pct(f.detection)} of observations. Mean log1p(CP10K) was ${dec(f.mean)}.`)
 const high=f.detection?t(`${id(upper)} 群的平均值最高（${dec(f.avg[upper])}），该群中 ${pct(f.pct[upper])} 检出此基因。`,`${id(upper)} has the highest group mean (${dec(f.avg[upper])}). Detection in this cluster was ${pct(f.pct[upper])}.`):t('该基因在当前保留集中未检出。','This gene was undetected in the retained set.')
 const chart=[{name:spatial?t('空间分群','Spatial clusters'):t('表达分群','Expression clusters'),w:494,h:420,note:spatial?(r.info.shape?t('切片坐标','Image coordinates'):'X · Y'):name,
  caption:placement+' '+common,read:num,conclusion:t(`图含 ${q.edges} 条表达近邻边，模块度为 ${dec(q.modularity)}。建议结合标记基因和样本来源核对分群。`,`The expression graph has ${q.edges} edges and modularity ${dec(q.modularity)}. Check candidate groups with markers and sample provenance.`),limit:warn,
  draw:w=>scatter(r,v,t,c,{w,spatial})},
 {name:short(field,26),w:494,h:420,note:'log1p(CP10K)',
  caption:placement+' '+t(`每个点按 ${field} 的归一化对数表达着色。${v.scale==='max'?'颜色上限为最大值。':'显示上限取第 99 百分位，若为零则用最大值。'}`,`Colour shows log-normalized ${field} expression. ${v.scale==='max'?'Scale reaches the maximum.':'Display capped at P99 or the maximum when P99 is zero.'}`),
  read:related,conclusion:high,limit:t('未检出不等于不表达。颜色范围仅用于当前基因，未进行跨图绝对定量。','Nondetection does not establish absence. The colour range is specific to this feature.'),
  evidence:[[field+' · n',p.n],[t('检出','Detected'),pct(f.detection,2)],['Mean',dec(f.mean,5)]],
  draw:w=>scatter(r,v,t,c,{w,spatial,mode:'expression',varIndex:i})}]
 return {chart,num,common,warn,related,high}
}
function dotPanel(r,v,c,t,w,h,features,groups){
 const L=117,R=w-22,T=44,B=h-96,step=(R-L)/Math.max(1,groups.length),row=(B-T)/Math.max(1,features.length)
 if(!features.length)return noValues(w,h/2,t)
 let out='',A=Math.max(1e-6,...features.flatMap(g=>g.avg)),rmax=Math.min(8.7,step*.44,row*.42)
 for(let i=0;i<groups.length;i++){
    const X=L+step*(i+.5),group=groups[i]
    out+=seg(X,T,X,B,'#e8ebf2',1)+mid(X,B+17,id(group),12.8,ink,700)
 }
 features.forEach((f,j)=>{
    const y=T+row*(j+.5)
    out+=end(L-7,y+4.4,short(f.gene,14),13.2)+seg(L,y,R,y,'#e9edf5',.9)
    for(let i=0;i<groups.length;i++){
        const a=groups[i],p=f.pct[a],avg=f.avg[a],x=L+step*(i+.5)
        if(p>0)out+=tip(`${f.gene} · ${id(a)} · ${pct(p)} · ${dec(avg)}`,dot(x,y,Math.sqrt(p)*rmax,mix('#b5c7de',c[0],Math.sqrt(avg/A))))
    }
 })
 const k=Math.min(195,w*.39),yy=h-47
 out+=stripKey(17,yy,k,'#b5c7de',c[0],'0',dec(A,2),'','log1p(CP10K)')
 const pos=k+44,remaining=w-pos-10
 ;[.1,.5,1].forEach((p,j)=>{const x=pos+(j+.5)*remaining/3;out+=dot(x,yy+5,rmax*Math.sqrt(p),muted)+mid(x,yy+27,pct(p,0),12.5)})
 return out
}
function discover(r,v,c,t){
 const d=mapPanels(r,v,c,t,false),{chart}=d,a=r.table
 const groups=seq(Math.min(a.groups.length,16)),nm=groups.length
 let feats=v.markerSet==='chosen'?r.signal.features:r.table.dots
 if(v.markerSet!=='chosen'&&a.groups.length>7){
    const keys=[...new Set(a.groups.map(q=>q.top[0]).filter(Boolean))]
    feats=keys.map(x=>feats.find(z=>z.gene===x)).filter(Boolean)
 }
 if(!feats.length)feats=r.signal.features
 feats=feats.slice(0,15)
 const H=Math.max(316,Math.max(feats.length*21,nm*21)+146),g0=a.groups[0],gSmall=a.groups.at(-1),gene=feats[0]
 const pTop=gene.pct.indexOf(Math.max(...gene.pct))
 const sampleDetail=t(`最小群 ${id(gSmall.cluster)} 有 ${gSmall.n} 个观测（${pct(gSmall.proportion)}）。`,`The smallest group, ${id(gSmall.cluster)}, contains ${gSmall.n} observations (${pct(gSmall.proportion)}).`)
 const hint=t('图中只展示数量最多的前 16 群。其余群仍纳入统计和导出。','Only the 16 largest clusters are plotted here. All groups are retained in tables and exports.')
 chart.push({name:t('各群表达谱','Cluster expression'),note:t('面积 · 检出比例','Area · detection'),w:566,h:H,
 caption:t('行对应基因，列对应群。圆面积表示检出比例，颜色表示群内平均 log1p(CP10K)。','Rows are genes and columns are clusters. Dot area gives detection rate, colour gives group mean log1p(CP10K).'),
 read:t(`图示 ${feats.length} 个基因。${gene.gene} 在 ${id(pTop)} 的检出率为 ${pct(gene.pct[pTop])}，群均值为 ${dec(gene.avg[pTop])}。`,`${feats.length} genes are shown. ${gene.gene} detection in ${id(pTop)} was ${pct(gene.pct[pTop])}, with a group mean of ${dec(gene.avg[pTop])}.`),
 conclusion:t('结合表达量和检出比例可以筛选待验证的标记基因。','Consider abundance and prevalence together when selecting markers for validation.'),
 limit:t('同一矩阵用于发现群和筛选基因。标记物结果仅供探索，群间检验不能代替以供者为单位的检验。','Groups and markers were selected from the same matrix. These are exploratory markers. Tests across cells do not replace donor-level inference.'),
 draw:w=>dotPanel(r,v,c,t,w,H,feats,groups)})
 chart.push({name:t('分群构成','Cluster composition'),note:t('按数量排序','Ranked by size'),w:422,h:H,
 caption:t('每行是一个分群。条长表示群占全部保留观测的比例。星号表示基于标记集的候选名称。','One cluster per row. Bars indicate fraction of all retained observations. Asterisks denote marker-set suggestions.'),
 read:d.num+' '+sampleDetail,conclusion:t(`最大群的前列候选标记包括 ${g0.top.slice(0,3).join('、')||'—'}。`,`Top candidate markers for the largest group include ${g0.top.slice(0,3).join(', ')||'—'}.`),
 limit:t('样本采集与质控可改变群占比。自动标签不代表组织病理结论。','Sampling and filtering affect cluster proportions. Suggested labels are not a histological assessment.')+(a.groups.length>16?' '+hint:''),
 draw:w=>{
    const L=192,R=w-101,top=65,step=(H-top-35)/nm
    let body=end(173,50,t('候选类型','Label'),13,muted)+end(w-66,50,'n',13,muted)+end(w-6,50,'%',13,muted)
    const max=Math.max(.01,g0.proportion)
    groups.forEach((k,j)=>{
       const q=a.groups[k],s=(lab(r,k)||'—')+(!r.reviewed?.[k]&&q.suggestion?' *':''),y=top+step*(j+.5)
       body+=dot(10,y,4,c[k%c.length])+glyph(20,y+4.3,id(k),13.2,'start',ink,700)+end(L-12,y+4.2,short(s,18),13.3)+box(L,y-5,R-L,10,wash)+box(L,y-5,(R-L)*q.proportion/max,10,c[k%c.length])+end(w-66,y+4,q.n,13.3,ink)+end(w-6,y+4,dec(q.proportion*100,1),13.4,ink,700)
    })
    return body+glyph(5,H-6,t('* 标记集提示，待复核','* Marker-set suggestion, pending review'),13,'start',muted)
 }})
 return {chart,groups:[[0,1],[2,3]],title:r.info.spatial?t('空间点表达分群','Expression clusters across spots'):t('细胞分群与候选标记','Cell clusters and candidate markers'),
 description:t('表达分群、选定基因、标记谱和各群构成。','Expression neighbourhoods, selected gene, marker profile and cluster composition.'),
 read:d.num+' '+d.related,conclusion:d.high,limit:d.warn+' '+chart[2].limit,evidence:[[t('测试基因','Tested genes'),a.tested],['Louvain Q',dec(r.graph.modularity,4)]]}
}
function tissue(r,v,c,t){
 const d=mapPanels(r,v,c,t,true),{chart}=d,sp=r.signal.spatial,genes=sp.moran,k=Math.min(r.graph.groups,15)
 const sorted=genes.filter(x=>x.I!=null).sort((a,b)=>b.I-a.I)
 const peak=sorted[0],main=genes[+v.feature||0],index=main.I==null?'—':dec(main.I)
 const note=peak?t(`${peak.gene} 的 Moran’s I 最高（${dec(peak.I)}，BH q = ${dec(peak.q)}）。`,`${peak.gene} had the highest Moran’s I (${dec(peak.I)}, BH q = ${dec(peak.q)}).`):t('未取得可检验的基因。','No testable genes.')
 const boundary=t('这是切片内的正向空间自相关检验。组织构成、取样密度和预选基因影响结果，无法推断细胞间通信。','Positive spatial autocorrelation was tested within one section. Tissue composition, density and gene selection matter. This does not establish cell communication.')
 const words=main.I==null?t('信号缺少变异，无法计算自相关。','Insufficient variation for autocorrelation.'):t(`${main.gene} 的 Moran’s I = ${index}，置换 P = ${dec(main.p)}，BH q = ${dec(main.q)}。`,`For ${main.gene}, Moran’s I = ${index}, permutation P = ${dec(main.p)}, BH q = ${dec(main.q)}.`)
 const finding=main.I>0&&main.q<.05?t('在当前选定基因和邻接定义下，该基因有正向空间自相关的探索性证据。','The selected panel and graph support exploratory evidence of positive autocorrelation for this gene.'):t('按当前邻接定义和校正结果，未得到明确的正向自相关证据。','This graph and multiplicity adjustment do not provide clear evidence of positive autocorrelation.')
 let z=[]
 for(let i=0;i<k;i++)for(let j=0;j<=i;j++)if(Number.isFinite(sp.z[i][j]))z.push([i,j,sp.z[i][j]])
 z.sort((a,b)=>b[2]-a[2])
 const H=Math.max(373,genes.length*20+118,k*21+117)
 chart.push({name:t('全局空间自相关','Spatial autocorrelation'),w:494,h:H,note:'Moran’s I',
 caption:t(`对 ${sp.k} 近邻对称图计算全局 Moran’s I，等距邻居全部计入。基因信号置换 ${sp.permutations} 次，按所选可检验基因做 BH 校正。`,`Global Moran’s I on a symmetrized ${sp.k}-nearest-neighbour graph including distance ties. ${sp.permutations} one-sided permutations, BH across testable selected genes.`),
 read:words+' '+note,conclusion:finding,limit:boundary,
 evidence:genes.map(g=>[g.gene,`I ${dec(g.I,5)} · P ${dec(g.p,5)} · q ${dec(g.q,5)}`]),
 draw:w=>{
    const a=axes({L:126,R:w-145,T:65,B:H-58,x:axisRange(genes.map(z=>z.I??0),{zero:true,count:4,outer:.09}),y:axisRange([],{fixed:[0,1]}),noY:true,xname:'Moran’s I',xzero:true})
    let s=a.bg+end(w-80,52,'I',13.2,muted)+end(w-6,52,'BH q',13.2,muted)
    genes.forEach((q,j)=>{
       const y=reduced((j+.5)/genes.length,a.T,a.B),col=q.q<.05&&q.I>0?c[0]:muted
       s+=end(a.L-11,y+4.7,short(q.gene,13),13.6,ink,j===(+v.feature||0)?700:400)+seg(a.L,y,a.R,y,light,.8)
       if(q.I!=null)s+=seg(a.X(0),y,a.X(q.I),y,col,2.2)+dot(a.X(q.I),y,4.9,col)
       s+=end(w-80,y+4.7,dec(q.I),13.6,col)+end(w-6,y+4.7,dec(q.q),13.6,col)
    })
    return s+a.fg
 }})
 const peakZ=z[0],maxZ=Math.max(1,...z.map(a=>Math.abs(a[2])))
 chart.push({name:t('邻接富集','Cluster neighbours'),w:494,h:H,note:t('置换 z 值','Permutation z'),
 caption:t('固定邻接图，打乱非孤立点的群标签。颜色表示实测邻接计数相对于置换分布的标准化差。','On a fixed graph, shuffle labels of nonisolated spots. Colour encodes standardized differences between observed and permuted adjacency counts.'),
 read:t(`空间图有 ${sp.edges} 条边，排除 ${sp.isolated} 个孤立点。`,`The spatial graph contains ${sp.edges} edges. ${sp.isolated} isolated spots were excluded. `)+(peakZ?t(`可见矩阵中 ${id(peakZ[0])} 与 ${id(peakZ[1])} 的 z 值最高（${dec(peakZ[2],1)}）。`,`Highest displayed z is ${dec(peakZ[2],1)} for ${id(peakZ[0])} and ${id(peakZ[1])}.`):''),
 conclusion:t('对角线描述同群相邻，非对角线描述异群相邻。','Diagonal entries compare neighbours of the same cluster, off-diagonal entries compare different clusters.'),
 limit:t('置换 z 值没有按多重比较校正。图中只列出最多 15 个大群，灰格为无法估计。','Permutation z-scores have no multiplicity adjustment. Up to 15 largest groups are shown. Grey indicates an unavailable score.'),
 draw:w=>{
    const size=Math.min(344,H-126),sw=size/k,x0=(w-size)/2+6,base=y=>y*sw+49,max=Math.min(8,maxZ)
    let body=''
    for(let i=0;i<k;i++){
       body+=end(x0-8,base(i+.5)+4.3,id(i),12.4)+mid(x0+sw*(i+.5),base(k)+18,i+1,12.6)
       for(let j=0;j<k;j++){
          const val=sp.z[i][j],col=val==null?'#d6d8df':mix('#fafbff',val<0?c[0]:c[1],Math.min(1,Math.abs(val)/max))
          body+=tip(id(i)+' × '+id(j)+' · '+dec(val,2),box(x0+j*sw,base(i),sw-.65,sw-.65,col))
       }
    }
    const y=H-35
    return body+seq(80).map(i=>box(w/2-135+i*3.375,y,3.5,10,i<40?mix(c[0],white,i/40):mix(white,c[1],(i-40)/40))).join('')+mid(w/2,y+27,'0',13)+glyph(w/2-135,y+27,(maxZ>8?'≤ ':'')+dec(-max,1),13)+end(w/2+135,y+27,(maxZ>8?'≥ ':'')+dec(max,1),13)
 }})
 return {chart,groups:[[0,1],[2,3]],title:t('空间表达与组织邻域','Spatial expression and tissue neighbourhoods'),description:t('切片分区、单基因表达、自相关和邻接富集。','Tissue clusters, gene expression, autocorrelation and adjacency enrichment.'),read:d.related+' '+words,conclusion:finding,limit:d.warn+' '+boundary,evidence:chart[2].evidence}
}

function projection(r,v,c,t){
 const fit=r.projected,k=+v.reference||0,label=fit.names[k]
 const best=fit.mean.indexOf(Math.max(...fit.mean))
 const expr=t(`采用非负最小二乘，将 ${fit.genes.length} 个共有基因的线性表达投影至 ${fit.names.length} 个参考类别。图中权重按点归一化。`,`Nonnegative least squares on ${fit.genes.length} shared genes and ${fit.names.length} reference profiles. Weights were normalized within each spot.`)
 const read=t(`拟合了 ${fit.n} 个点。${label} 的平均权重为 ${pct(fit.mean[k])}，所有点的中位相对残差为 ${dec(fit.resid_median)}。`,`${fit.n} spots were fitted. Mean weight for ${label} was ${pct(fit.mean[k])}. Median relative residual ${dec(fit.resid_median)}.`)
 const top=t(`参考集中，${fit.names[best]} 的平均权重最高（${pct(fit.mean[best])}）。`,`${fit.names[best]} has the highest mean reference weight (${pct(fit.mean[best])}).`)
 const warn=t('这些权重是给定基因集下的相对表达贡献，不能解读为细胞百分比。参考缺少组织内的细胞类型时会产生偏差。','Weights are relative expression contributions for the selected gene set, not cell percentages. Missing reference types can bias the fit.')
 const mismatch=r.info.tag==='lymph'&&fit.source==='pbmc3k'?t('该示例以外周血细胞投影至淋巴结，组织和供者不配对，仅供演示算法。','Peripheral blood and lymph node are unmatched tissues and donors. This example illustrates the algorithm only.'):''
 const limit=(mismatch+' '+warn).trim()
 const y=Math.max(310,fit.names.length*22+90)
 const chart=[{name:short(label,24),note:t('相对贡献','Relative weight'),w:494,h:420,caption:expr,read,conclusion:top,limit,
 draw:w=>scatter(r,v,t,c,{w,spatial:true,mode:'weight',projection:k})},
 {name:t('拟合残差','Fit residuals'),note:'||y − Aw|| / ||y||',w:494,h:420,caption:t('每个点的残差范数除以观测向量范数。灰点为无可用信号。','Residual norm divided by the observed expression norm at each spot. Grey denotes unavailable signal.'),
 read:t(`中位相对残差 ${dec(fit.resid_median)}。有效基因 ${fit.genes.length} / ${fit.original}，参考矩阵条件数 ${dec(fit.condition,2)}。`,`Median relative residual ${dec(fit.resid_median)}. ${fit.genes.length} of ${fit.original} reference genes used. Condition number ${dec(fit.condition,2)}.`),
 conclusion:t('较高残差提示参考不足、技术差异或模型未解释的表达。','Higher residuals may indicate missing reference profiles or unexplained technical variation.'),
 limit:t('低残差不能证明细胞类型或其比例估计正确。','Small residuals do not establish accurate cell-type fractions.'),
 draw:w=>scatter(r,v,t,c,{w,spatial:true,mode:'resid'})},
 {name:t('平均表达贡献','Mean contributions'),note:'n = '+fit.n,w:494,h:y,
 caption:t('按各点归一化权重的算术平均值排序。','Ranked by arithmetic mean of normalized weights across fitted spots.'),read:top,
 conclusion:t('可作为不同参考信号在切片内分布的初步比较。','This is a descriptive comparison of reference signals within the section.'),limit,
 draw:w=>{
    const order=seq(fit.names.length).sort((i,j)=>fit.mean[j]-fit.mean[i]),l=169,right=w-77,t0=46,H=y-85,top=Math.max(...fit.mean)
    return order.map((j,i)=>{
       const pos=t0+H*(i+.5)/order.length,col=k===j?c[1]:c[0]
       return end(l-9,pos+4.6,short(fit.names[j],20),13.4,ink,k===j?700:400)+box(l,pos-6,right-l,12,wash)+box(l,pos-6,(right-l)*(fit.mean[j]/top),12,col)+end(w-8,pos+4.6,pct(fit.mean[j]),13.6,ink)
    }).join('')+mid(w/2,y-8,t('参考类别','Reference profiles')+' · '+fit.names.length,13,muted)
 }},
 {name:t('残差分布','Residual distribution'),note:t('虚线 · 中位数','Dashed · median'),w:494,h:y,caption:t('横轴为相对残差，纵轴为空间点数。','Distribution of relative residuals across measured spots.'),read,
 conclusion:fit.converged?t(`第 ${fit.iterations} 轮达到权重变化容差。`,`The weight-change tolerance was met at iteration ${fit.iterations}.`):t('达到最大迭代次数，权重尚未收敛。','Maximum iterations reached without convergence.'),
 limit:t('数值收敛不提供生物学有效性证据。','Numerical convergence alone gives no evidence of biological validity.'),
 draw:w=>histogram({w,T:63,B:y-58,cs:c,v:fit.residual,t,yname:t('空间点','Spots'),name:t('相对残差','Relative residual')})}]
 return {chart,title:t('单细胞参考与空间表达投影','Spatial projection of single-cell references'),groups:[[0,1],[2,3]],description:expr,read,conclusion:fit.converged?top:chart[3].conclusion,limit,evidence:[['Reference',fit.source],['Matched genes',fit.genes.length],['Median residual',dec(fit.resid_median,5)],['Condition number',dec(fit.condition,3)]]}
}
function contrast(r,v,c,t){
 const groups=r.table.groups.slice(0,16),gi=Math.min(+v.cluster||0,r.table.groups.length-1),group=r.table.groups[gi],gene=r.signal.features[+v.feature||0],values=r.signal.values[+v.feature||0]
 const top=r.table.top.filter(q=>q.cluster===gi).slice(0,13),first=top[0],largest=r.table.groups[gene.avg.indexOf(Math.max(...gene.avg))]
 const evidence=top.slice(0,6).map(p=>[p.gene,`AUC ${dec(p.auc)} · log2 FC ${dec(p.log2fc)} · q ${dec(p.q)}`])
 const limit=t('分群和检验使用相同观测，结果用于发现候选标记。P 值按观测层计算，不能替代供者层差异分析。','The same observations defined clusters and tests. These are exploratory markers. Observation-level P values do not replace donor-level inference.')
 const reading=first?t(`${id(gi)} 的首位候选为 ${first.gene}。群内检出 ${pct(first.pct)}，群外 ${pct(first.outside)}，AUC 为 ${dec(first.auc)}。`,`${first.gene} ranks first in ${id(gi)}. Detection ${pct(first.pct)} inside versus ${pct(first.outside)} outside, AUC ${dec(first.auc)}.`):t('本群没有达到筛选条件的正向候选。','No positive marker met the display criteria.')
 const finding=t(`${gene.gene} 在 ${id(largest.cluster)} 的平均对数归一化表达最高（${dec(gene.avg[largest.cluster])}）。`,`${gene.gene} has the highest mean log-normalized expression in ${id(largest.cluster)} (${dec(gene.avg[largest.cluster])}).`)
 const h=Math.max(330,groups.length*22+110,top.length*23+98)
 const chart=[{name:t('表达分布','Expression by cluster'),note:short(gene.gene,22),w:494,h,
 caption:t('按群绘制基因表达分布。细线为第 5 至 95 百分位，粗线为中间 50%，白点为中位数。','Expression within each group. Thin line, 5th–95th percentiles. Thick line, interquartile range. White dot, median.'),
 read:t(`${id(gi)} 中 ${gene.gene} 的检出率为 ${pct(gene.pct[gi])}。`,`${gene.gene} detection in ${id(gi)} was ${pct(gene.pct[gi])}.`),conclusion:finding,limit,
 draw:w=>{
    let max=Math.max(1,Math.max(...values)),L=57,R=w-22
    const a=axes({L,R,T:44,B:h-53,x:axisRange([0,max],{zero:true,outer:.04}),y:axisRange([],{fixed:[0,1]}),noY:true,xname:'log1p(CP10K)'})
    let out=''
    groups.forEach((group,j)=>{
        const raw=values.filter((_,i)=>r.graph.labels[i]===j).sort((a,b)=>a-b),p=k=>a.X(pos(raw,k)),y=reduced((j+.5)/groups.length,a.T,a.B),col=c[j%c.length]
        out+=end(L-12,y+4,id(j),13.5)+seg(L,y,R,y,light,1)+seg(p(.05),y,p(.95),y,col,1.7)+seg(p(.25),y,p(.75),y,col,7.8)+dot(p(.5),y,4.4,col)+dot(p(.5),y,2.7,white)
    })
    return out+a.fg
 }},
 {name:t('检出比例对照','Detection rates'),note:id(gi)+' · n = '+group.n,w:494,h,caption:t('圆点表示群内和群外检出比例，线段连接同一基因的两组观测。按秩和统计量降序显示前列正向标记。','Dots compare detection in this group and all others. Lines connect the same gene. Top positive markers are ranked by rank-sum z.'),
 read:reading,conclusion:first?t('优先复核群内外表达和检出比例均有差异的基因。','Review markers that differ in both detection and expression.'):reading,limit,evidence,
 draw:w=>{
    if(!top.length)return noValues(w,h/2,t)
    const L=130,R=w-30,a=axes({L,R,T:65,B:h-55,x:axisRange([],{fixed:[0,1],ticks:[0,.25,.5,.75,1]}),y:axisRange([],{fixed:[0,1]}),noY:true,xname:t('检出比例','Fraction detected'),fx:q=>pct(q,0)})
    let s=dot(L,44,4.6,c[0])+glyph(L+11,49,id(gi),13.5)+dot(L+101,44,4.6,c[1])+glyph(L+113,49,t('其余群','All others'),13.5)
    top.forEach((z,j)=>{
       const y=reduced((j+.5)/top.length,a.T,a.B)
       s+=end(L-10,y+4,short(z.gene,14),13.2)+seg(L,y,R,y,'#e8eaf0',.85)+seg(a.X(z.pct),y,a.X(z.outside),y,rule,1.7)+dot(a.X(z.outside),y,4.8,c[1])+dot(a.X(z.pct),y,4.7,c[0])
    })
    return s+a.fg
 }},
 {name:t('标记物表达谱','Marker profile'),note:t('颜色 · 平均值，面积 · 检出率','Colour · mean, area · detection'),h:Math.max(245,Math.min(13,r.signal.features.length)*23+140),
 caption:t('选定基因在各分群中的平均表达及检出比例，最多 13 个基因和 16 群。','Mean expression and detection rate for up to 13 selected genes across 16 clusters.'),read:finding,conclusion:reading,limit,
 draw(w){return dotPanel(r,v,c,t,w,this.h,r.signal.features.slice(0,13),groups.map(q=>q.cluster))}}]
 return {chart,title:t('候选标记物复核','Candidate marker review'),groups:[[0,1],[2]],description:t(`各群对其余观测进行双侧秩和检验，校正并列秩。对 ${r.table.comparisons} 个检验统一做 BH 校正。`,`Two-sided rank-sum tests with ties, comparing each cluster with the remainder. BH across ${r.table.comparisons} comparisons.`),read:reading,conclusion:finding,limit,evidence}
}
export function cellPlate(r,v={}){
 const t=labels(v),c=theme(v),type=v.sheet||'discover'
 const q=type==='qc'?qcPanels(r,v,c,t):type==='spatial'?tissue(r,v,c,t):type==='projection'?projection(r,v,c,t):type==='contrast'?contrast(r,v,c,t):discover(r,v,c,t)
 const label=r.info.tag==='lymph'?'10x Genomics · Human Lymph Node':r.info.tag?'10x Genomics · PBMC 3k':t('用户数据','Uploaded data')
 const rows=q.groups.map(row=>row.map(i=>q.chart[i]))
 const caption=label+'. '+q.description+' '+q.chart.map((o,i)=>String.fromCharCode(97+i)+', '+o.name).join(' · ')+'.'
 const notes=q.chart.map(p=>readNote(p.name,p.caption,p.read,p.conclusion,p.limit,p.evidence||[]))
 const overview=readNote(q.title,caption,q.read,q.conclusion,q.limit,q.evidence||[])
 const ref=r.info.tag?[[label,sources10x[r.info.tag]],...references]:references
 let details=type==='qc'?[{name:'variance',data:[['PC','fraction'],...r.pca.variance.map((v,i)=>[i+1,v])]},{name:'HVG',data:[['gene','mean','variance','score','detected'],...r.pca.hvg_table]}]:[{name:'clusters',data:[['cluster','n','fraction','candidate','reviewed'],...r.table.groups.map(a=>[id(a.cluster),a.n,a.proportion,a.suggestion,r.reviewed?.[a.cluster]||''])]}]
 if(type==='spatial')details.push({name:'Moran',data:[['gene','I','expected','n','p','q'],...r.signal.spatial.moran.map(g=>[g.gene,g.I,g.expected,g.n,g.p,g.q])]})
 if(type==='projection')details.push({name:'projection',data:[['type','mean'],...r.projected.names.map((q,i)=>[q,r.projected.mean[i]])]})
 const scope=r.info.tag==='lymph'?t(`${r.info.g} / ${r.info.total} 个基因，质控用全量计数`,`${r.info.g} of ${r.info.total} genes, QC from full libraries`):t(`${r.info.g} 个基因`,`${r.info.g} input genes`)
 const p=plate({v,title:q.title,subtitle:[label,r.pca.n+' / '+r.info.n+' '+t('保留','retained'),scope,'Seed '+r.params.seed].join('   '),caption,rows,details,refs:ref})
 p.raster=['spatial','projection'].includes(type)&&!!r.image
 let warning=r.info.tag==='lymph'?t('空间示例只分析节选基因，未覆盖全部表达矩阵。','The spatial example tests a gene subset.'):r.info.tag==='pbmc3k'?t('示例仅有一位供者。','The example contains one donor.'):''
 if(r.table.groups.length>16&&type!=='qc')warning+=t('群数较多，部分图例或面板只显示前 15–16 群。','Some panels or legends display only the largest 15–16 groups.')
 return attachNotes(p,v,overview,notes,false,warning)
}


