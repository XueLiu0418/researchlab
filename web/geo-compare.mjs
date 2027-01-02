import {english,h,t,sha,utf8,n,csv,save,zip,parseCSV,items,table,styleSheet,listenWhileMounted,useButtons,asPNG} from './labkit.mjs?v=e268544052fa96'
import {unzipSync,strFromU8} from './vendor/research.mjs'
import {sendTo,packageFigure} from './handoffs.mjs?v=e268544052fa96'
import {runTemplate,closeR} from './r-runtime.mjs?v=e268544052fa96'
const manifest={"GSE52778":{"sha":"853a22c09eb4fe4ec5a21777525d092b9b344f27f164538dd828d8c74ddac67e","size":643497},"GSE60450":{"sha":"cd8da7683043be1e485a08a27afa361ff7c0d42c3ac7f08438612f149a55b344","size":1065369},"GSE45827":{"sha":"0572dc10f9e3a84d8a2c16e72345767fc177f5609d05d53cc6e3eee671243626","size":15409320}}
const codes=Object.keys(manifest)
const assert=(ok,cn,en)=>{if(!ok)throw Error(t(cn,en))}
const url=key=>new URL('./samples/'+key,import.meta.url)
async function get(path){
 const res=await fetch(url(path))
 assert(res.ok,'获取数据失败，请重新加载页面。','Failed to access the data. Reload and retry.')
 return new Uint8Array(await res.arrayBuffer())
}
export async function validationData(code){
 const m=manifest[code]
 if(!Object.hasOwn(manifest,code))throw Error('Unknown GEO series')
 const bytes=await get('geo/validation-'+code+'.dat')
 assert(bytes.length===m.size&&await sha(bytes)===m.sha,'公开样本校验失败。','Public data checksum mismatch.')
 const archive=unzipSync(bytes)
 const details=JSON.parse(strFromU8(archive['data.json']))
 if(code==='GSE52778'){
   const raw=strFromU8(await get('rna.csv'))
   archive['input.csv']=utf8(raw.replace(/^gene,/,'id,'))
 }
 for(const [key,digest] of Object.entries(details.digest))assert(await sha(archive[key])===digest,'分析输入发生变化 · '+key,'Input mismatch · '+key)
 const text=Object.fromEntries(Object.entries(archive).map(([k,b])=>[k,strFromU8(b)]))
 return {code,details,text,samples:parseCSV(text['samples.csv']),archive}
}
export async function getPreview(code){
 const {details,text,samples}=await validationData(code)
 const rows=text['input.csv'].trimEnd().split('\n')
 const head=rows.shift().split(',').slice(1)
 assert(head.join()===samples.map(q=>q.sample).join(),'样本顺序不符。','Unexpected sample order.')
 const x=new Float64Array(rows.length*head.length),probes=[]
 for(let i=0;i<rows.length;i++){
   const q=rows[i].split(',')
   probes.push(q.shift())
   x.set(q.map(Number),i*head.length)
 }
 return {code,samples,x,probes,sourceSize:head.length+details.excluded,gpl:details.units,mode:details.type,sourceDigest:details.source.at(-1).sha256,sourceInfo:details,link:details.url,species:details.species}
}
export function validationScript(counts){
 return `# ResearchLab · run from a downloaded comparison directory using Rscript --vanilla web-analysis.R
options(stringsAsFactors=FALSE,digits=15,scipen=0)
suppressPackageStartupMessages(library(limma))
isCounts <- ${counts?'TRUE':'FALSE'}
ids <- read.csv("input.csv",colClasses=c("character",rep("numeric",length(strsplit(readLines("input.csv",n=1),",")[[1]])-1)),check.names=FALSE)
X <- as.matrix(ids[,-1L,drop=FALSE])
rownames(X) <- ids[[1]]
rm(ids)
D <- as.matrix(read.csv("design.csv",row.names=1,check.names=FALSE))
v <- read.csv("contrast.csv",check.names=FALSE)
stopifnot(identical(colnames(X),rownames(D)),identical(colnames(D),v$coefficient),all(is.finite(X)),qr(D)$rank==ncol(D),nrow(D)>ncol(D))
if(isCounts){
 suppressPackageStartupMessages(library(edgeR))
 stopifnot(all(X>=0),all(X==floor(X)),all(colSums(X)>0))
 raw <- DGEList(counts=X)
 pass <- filterByExpr(raw,design=D,min.count=10,min.total.count=15)
 raw <- raw[pass,,keep.lib.sizes=FALSE]
 norm <- if("normLibSizes" %in% getNamespaceExports("edgeR")) getExportedValue("edgeR","normLibSizes") else getExportedValue("edgeR","calcNormFactors")
 obj <- voom(norm(raw,method="TMM"),design=D,plot=FALSE,span=0.5)
 rm(raw)
} else {
 obj <- X[rowSums((X-rowMeans(X))^2)>1e-12,,drop=FALSE]
}
rm(X);invisible(gc())
fit <- lmFit(obj,D)
rm(obj)
target <- matrix(v$weight,ncol=1L,dimnames=list(v$coefficient,'contrast'))
fit <- contrasts.fit(fit,target)
fit <- eBayes(fit,trend=!isCounts)
ft <- data.frame(id=rownames(fit$coefficients),logFC=fit$coefficients[,1],t=fit$t[,1],P=fit$p.value[,1],FDR=p.adjust(fit$p.value[,1],method="BH"),check.names=FALSE)
stopifnot(!anyDuplicated(ft$id),all(is.finite(ft$logFC)),!anyNA(ft))
write.csv(ft,"web_results.csv",row.names=FALSE,quote=FALSE)
writeLines(c(R.version.string,paste("limma",as.character(packageVersion("limma"))),if(isCounts)paste("edgeR",as.character(packageVersion("edgeR")))),"versions.txt")
cat(nrow(ft),"features, design rank",qr(D)$rank,"residual df",nrow(D)-ncol(D))
`
}
const sorted=r=>r.slice().sort((a,b)=>a.P-b.P||a.id.localeCompare(b.id,'en'))
function ranks(rows){
 const r=[]
 for(let i=0;i<rows.length;){
   let j=i+1
   while(j<rows.length&&rows[j].P===rows[i].P)j++
   const k=(j+i+1)/2
   for(let x=i;x<j;x++)r.push([rows[x].id,k])
   i=j
 }
 return new Map(r)
}
export function resultRows(x){
 const lines=String(x).trim().replace(/\r/g,'').split('\n')
 assert(lines.shift()==='id,logFC,t,P,FDR','输出列名不匹配。','Expected feature ID, coefficient, t, P and FDR.')
 const ids=new Set()
 return lines.map(s=>{
   const [id,fc,t0,p,q,...more]=s.split(',')
   assert(more.length===0&&id&&!ids.has(id)&&[fc,t0,p,q].every(k=>k&&Number.isFinite(+k))&&+p>=0&&+p<=1&&+q>=0&&+q<=1,'存在重复标识或无效统计量。','Duplicate feature or invalid statistic.')
   ids.add(id);return {id,logFC:+fc,t:+t0,P:+p,FDR:+q}
 })
}
const maxAbs=(a,b)=>Math.max(a,Math.abs(b))
export function compareRows(standard,run,k=100){
 const s=sorted(standard),r=sorted(run),ref=new Map(s.map(v=>[v.id,v]))
 assert(r.length===s.length&&r.length>2&&r.every(a=>ref.has(a.id)),'检验集合不一致，已停止比较。','Tested features differ. Cannot compare.')
 const refRank=ranks(s),runRank=ranks(r),v=[],p=[]
 let err=0,max=0,rel=0,peak=0,swaps=0,web=0,desktop=0,maxFdr=0
 const a=new Set(s.slice(0,k).map(x=>x.id))
 let shared=0
 for(const [i,item] of r.entries()){
    const z=ref.get(item.id),x=refRank.get(item.id),y=runRank.get(item.id)
    v.push(x);p.push(y)
    if(i<k&&a.has(item.id))shared++
    if(z.FDR<.05)desktop++
    if(item.FDR<.05)web++
    if((z.FDR<.05)!==(item.FDR<.05))swaps++
    err=maxAbs(err,item.logFC-z.logFC);max=maxAbs(max,item.P-z.P);maxFdr=maxAbs(maxFdr,item.FDR-z.FDR)
    peak=maxAbs(peak,item.t-z.t)
    rel=maxAbs(rel,(item.logFC-z.logFC)/Math.max(1,Math.abs(z.logFC)))
 }
 const m=(s.length+1)/2
 let xx=0,yy=0,xy=0
 v.forEach((x,i)=>{xx+=(x-m)**2;yy+=(p[i]-m)**2;xy+=(x-m)*(p[i]-m)})
 assert(xx>0&&yy>0,'排序无变异。','Ranks have zero variance.')
 return {features:s.length,rho:xy/Math.sqrt(xx*yy),k:Math.min(k,s.length),shared,web,desktop,swaps,maxFC:err,maxT:peak,maxP:max,maxFdr,maxScaled:rel,ranked:r,ref,refRank,runRank}
}
export async function runStudy(input){
 const script=validationScript(input.details.type==='counts'),began=performance.now()
 const r=await runTemplate(script,input.text['input.csv'],input.details.type==='counts'?'edgeR':'limma',{extra:{'design.csv':input.text['design.csv'],'contrast.csv':input.text['contrast.csv']},read:['web_results.csv','versions.txt'],timeout:780000})
 const elapsed=(performance.now()-began)/1000
 const data=strFromU8(r.files['web_results.csv']),versions=strFromU8(r.files['versions.txt'])
 const stats=compareRows(resultRows(input.text['reference.csv']),resultRows(data))
 return {stats,elapsed,versions,script,log:r.text,data}
}

import {svgFrame,svgText as T,svgLine as L,palette} from './labkit.mjs?v=e268544052fa96'
const sci=x=>x===0?'0':Math.abs(x)<.001?x.toExponential(2):Number(x.toPrecision(5)).toString()
const label=id=>({
 GSE52778:[t('人气道平滑肌','Human airway smooth muscle'),t('供体内处理与对照','Treatment versus control within donor'),t('按供体校正，只含 4 组完整配对。不能据此推断其他条件或临床获益。','Four paired donors only. Effects cannot be generalised to other conditions or clinical benefit.')],
 GSE60450:[t('小鼠乳腺组织','Mouse mammary tissue'),t('细胞类型与生理阶段交互','Cell type by developmental stage'),t('两类细胞各有 3 个阶段，每格仅 2 份。测序泳道和细胞类型重合，未假设两类样本逐鼠配对。这里检验六组设计的数值实现。','Two cell types and three stages, two libraries per cell. Lane coincides with cell type. No animal pairing is assumed. This is a numerical benchmark of the six-group design.')],
 GSE45827:[t('乳腺组织芯片','Breast tissue microarrays'),t('五组模型中的 Basal 对 Luminal A','Basal versus Luminal A in a five-group model'),t('排除 14 份细胞系后拟合 141 份组织。使用原作者处理过的表达值，不重复做批次校正。分析单位为探针，不等于独立基因。','Exclude 14 cell lines. Model 141 tissue samples using the published processed matrix, without repeating batch correction. Probes are not independent genes.')]
})[id]
export const studyName=code=>label(code)[0]
const contrastText=id=>id==='GSE60450'?'(Luminal lactating − virgin) − (Basal lactating − virgin)':id==='GSE52778'?'Treated − control  |  donor':'Basal − Luminal A'
const optionsName=id=>id==='GSE45827'?'limma-trend':'filterByExpr · TMM · limma-voom'
const comparisonText=(id,s)=>t(
 '比较 '+s.features+' 个特征。按原始 P 值升序排列，前 '+s.k+' 项有 '+s.shared+' 项相同。最大 |Δlog₂FC| 为 '+sci(s.maxFC)+'，最大 |ΔP| 为 '+sci(s.maxP)+'。在 BH 校正后 P < 0.05 条件下，判定不同的特征有 '+s.swaps+' 个。',
 s.features+' features compared. The first '+s.k+' positions ranked by raw P share '+s.shared+' features. Maximum |Δlog₂FC| is '+sci(s.maxFC)+' and maximum |ΔP| is '+sci(s.maxP)+'. Decisions differ for '+s.swaps+' features at BH-adjusted P < 0.05.')
const interpretation=s=>s.swaps===0&&s.maxP<1e-7&&s.maxFC<1e-7&&s.shared===s.k?t('两种执行环境在此固定对比上的统计结果接近，未出现阈值判定差异。','The two environments agree closely on this fixed contrast. No classifications changed at the threshold.'):t('两次运行存在需要核对的差异。请检查筛选条件、样本顺序、设计、对比方向和软件版本。','Inspect differences in filtering, sample order, design, contrast direction or software versions.')
export function agreementFigure(id,s){
 const [a,b]=palette(),grey='#6c7c93',pale='#d9e1ed',dark='#172a44'
 const selected=s.ranked.slice(0,10)
 const title=id+' · '+t('两种 R 环境的结果核对','Agreement across R environments')
 let out=T(18,30,'a',23,'start','font-weight="700"')+T(49,30,t('效应估计值','Coefficient estimates'),19,'start','font-weight="bold"')+
 T(515,30,'b',23,'start','font-weight="700"')+T(546,30,t('按原始 P 值排序的前 10 项','First ten features by raw P'),19,'start','font-weight="bold"')
 let top=0
 for(const q of s.ranked)top=Math.max(top,Math.abs(q.logFC),Math.abs(s.ref.get(q.id).logFC))
 const snap=Math.max(.05,Math.ceil(top/2)*2),x0=91,y0=71,dim=332,end=y0+dim
 const X=v=>x0+dim*(v+snap)/2/snap,Y=v=>end-dim*(v+snap)/2/snap
 for(let j=-2;j<=2;j++){
    const v=j*snap/2
    out+=L(x0,Y(v),x0+dim,Y(v),pale,1)+T(x0-11,Y(v)+5,v,15,'end')+T(X(v),end+24,v,15,'middle')+L(X(v),y0,X(v),end,pale,1)
 }
 out+=L(x0,y0,x0,end,dark,1.3)+L(x0,end,x0+dim,end,dark,1.3)+L(x0,end,x0+dim,y0,grey,1.4,'stroke-dasharray="6 5"')
 out+=T(22,238,t('网页 R · log₂FC','WebR · log₂FC'),16,'middle','transform="rotate(-90 22 238)"')+T(257,457,t('桌面 R · log₂FC','Desktop R · log₂FC'),16,'middle')
 const bins=new Map()
 for(const r of s.ranked){
   const x=Math.round(X(s.ref.get(r.id).logFC)),y=Math.round(Y(r.logFC))
   const key=x+','+y;bins.set(key,(bins.get(key)||0)+1)
 }
 const maxBin=Math.max(...bins.values())
 for(const [key,n] of bins){
    const [x,y]=key.split(',')
    out+=`<circle cx="${x}" cy="${y}" r="2.1" fill="${a}" opacity="${(.27+.73*Math.log1p(n)/Math.log1p(maxBin)).toFixed(3)}"/>`
 }
 out+=T(x0+11,y0+26,'n = '+s.features,16)+T(x0+11,y0+51,'max |Δ| = '+sci(s.maxFC),15)
 const x1=730,w=189,cap=Math.max(.5,Math.ceil(Math.max(...selected.map(y=>Math.abs(y.logFC)))))
 const pos=v=>x1+w*(v+cap)/(2*cap)
 out+=T(519,69,t('特征编号','Feature'),15)+T(x1+w/2,69,'WebR log₂FC',15,'middle')+T(1057,69,t('桌面 R 排名','Desktop rank'),15,'end')
 out+=L(518,81,1059,81,grey,1.1)
 for(const [i,y] of selected.entries()){
    const cy=101+31.5*i,shade=y.logFC<0?a:b
    out+=T(519,cy+5,y.id,14.3)+L(x1,cy,x1+w,cy,pale,.9)+L(pos(0),cy,pos(y.logFC),cy,shade,2.2)+`<circle cx="${pos(y.logFC)}" cy="${cy}" r="4.8" fill="${shade}"/>`+T(1051,cy+5,s.refRank.get(y.id),15,'end')
 }
 out+=L(pos(0),82,pos(0),406,grey,1)+L(x1,405,x1+w,405,dark,1.1)
 for(let j=-1;j<=1;j++)out+=T(pos(j*cap),429,j*cap,14.6,'middle')
 out+=L(18,477,1060,477,pale)+T(18,505,id+'   /   '+contrastText(id),15,'start','fill="'+dark+'"')+T(1058,505,optionsName(id),15,'end','fill="'+grey+'"')
 return svgFrame(out,1080,526,title)
}
export function packageReport(data,run){
 const {stats,elapsed,versions,script,log}=run
 const {ranked,ref,refRank,runRank,...indicators}=stats
 const summary={study:data.code,mode:optionsName(data.code),contrast:contrastText(data.code),indicators,elapsed_seconds:elapsed,reference:data.text['session.txt'],web:versions,meaning:comparisonText(data.code,stats),scope:label(data.code)[2]}
 const pairs=[['feature','web_rank','desktop_rank','web_log2FC','desktop_log2FC','web_P','desktop_P','web_BH','desktop_BH']]
 for(const x of ranked){const d=ref.get(x.id);pairs.push([x.id,runRank.get(x.id),refRank.get(x.id),x.logFC,d.logFC,x.P,d.P,x.FDR,d.FDR])}
 return {...data.archive,'web-analysis.R':script,'web_results.csv':run.data,'versions.txt':versions,'run.log':log,'comparison.json':JSON.stringify(summary,null,2),'paired_results.csv':csv(pairs),'agreement.svg':agreementFigure(data.code,stats),'README.txt':'ResearchLab / '+data.code+'\n\n'+contrastText(data.code)+'\n'+summary.mode+'\n'+summary.meaning+'\n'+summary.scope+'\n\nRun in two separate copies of this directory with Rscript --vanilla reference.R and Rscript --vanilla web-analysis.R. Compare results by feature ID. reference.R rebuilds the design from samples.csv. The second script reads design.csv and contrast.csv. See session.txt and versions.txt for package versions. No clinical or biological validation is implied.\n'+data.details.url}
}


const keepRuns=new Map()
const btn=(key,label,big=false,id='',disabled=false)=>`<button type="button" data-act="${key}" data-id="${id}" class="${big?'lx-primary':''}" ${disabled?'disabled':''}>${h(label)}</button>`
const cols=(items)=>`<div class="lx-grid lx-counts" style="--n:${items.length}">${items.map(([k,v])=>`<div class="lx-stat"><small>${h(k)}</small><b>${h(v)}</b></div>`).join('')}</div>`
const brief=()=>t('核对固定输入、对比方向和数值结果。桌面 R 参考脚本从样本注释重建设计矩阵，网页 R 使用单独保存的矩阵和对比系数。两者都用 limma，不能代替独立研究验证。','Compare fixed inputs and numerical output. A desktop R reference reconstructs the design from sample metadata. WebR reads a saved design and contrast. Both use limma. This checks implementation, not independent biological replication.')
export async function mount(main,ctx){
 styleSheet()
 main.innerHTML='<section class="lx geo-work gc-check" translate="no"></section>'
 const root=main.firstChild,$=s=>root.querySelector(s)
 let active=codes.includes(location.hash.split('/')[2])?location.hash.split('/')[2]:codes[0]
 let result=keepRuns.get(active)||null,duo=null,busy=false,phase='',query='',error='',epoch=0
 const href=(id)=>'https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc='+id
 async function selectCode(code){
   const count=++epoch
   active=code;result=keepRuns.get(code)||null
   duo=null;error='';query=''
   phase=t('正在核对公开矩阵…','Checking public inputs…')
   view()
   try{
     const data=await validationData(code)
     if(epoch!==count||!root.isConnected)return
     duo=data;phase=''
   }catch(e){if(epoch!==count)return;error=e.message;phase=''}
   view()
 }
 function design(){
   const q=duo.details,groups=Object.entries(q.group_counts)
   const V=duo.text['design.csv'].trim().split('\n').map(v=>v.split(','))
   const labels=V.shift()
   const rows=V.map((row,i)=>[row[0],duo.samples[i].group,...row.slice(1)]);rows.push(['C','contrast',...q.contrast])
   return `<div class="gc-meta">
    ${cols([[t('纳入样本','Samples'),q.sample_count],[t('特征数','Features'),q.features],[t('模型系数','Coefficients'),q.columns.length],[t('残差自由度','Residual df'),q.sample_count-q.columns.length]])}
    <div class="gc-groups">${groups.map(([key,v])=>`<span>${h(key)} <b>${v}</b></span>`).join('')}</div>
    <p><b>${h(contrastText(active))}</b>　·　${h(optionsName(active))}</p>
    <p>${h(label(active)[2])}</p>
    <details><summary>${t('样本与设计矩阵','Samples and design')} · ${h(q.design)}</summary>
     <div class="gc-dscroll">${table(['ID',t('组别','Group'),...labels.slice(1)],rows)}</div>
     ${q.excluded?'<p>'+t('排除细胞系','Excluded cell lines')+' · '+h(duo.text['excluded.csv'].trim().split('\n').slice(1).map(q=>q.split(',')[0]).join(' / '))+'</p>':''}
     <p>${duo.details.source.map((a,i)=>`<a target="_blank" rel="noopener noreferrer" href="${h(a.url)}">${t('数据来源','Source')} ${i+1} ↗</a> · SHA-256 ${h(a.sha256.slice(0,16))}`).join('<br>')}</p>
    </details></div>`
 }
 function rows(){
   if(!result)return ''
   const s=result.stats,lines=s.ranked.filter(x=>!query||x.id.toLowerCase().includes(query.toLowerCase())).slice(0,25)
   return table([t('特征','Feature'),'log₂FC',t('桌面 R','Desktop R'),'P','BH FDR',t('排名','Rank'),t('参考排名','Ref. rank')],lines.map(a=>[a.id,sci(a.logFC),sci(s.ref.get(a.id).logFC),sci(a.P),sci(a.FDR),s.runRank.get(a.id),s.refRank.get(a.id)]))
 }
 function results(){
   if(!result)return `<p class="lx-info">${t('网页结果将在运行后生成。首次下载 R 环境可能需要几分钟。','Run to generate results. The first R download may take a few minutes.')}</p>`
   const s=result.stats
   return `<section class="lx-panel"><div class="lx-between"><h2>${t('网页与桌面结果对照','Web and desktop comparison')}</h2><span>${result.elapsed.toFixed(2)} s</span></div>
   ${cols([[t('共同检验','Features tested'),s.features],[t('P 值秩相关 ρ','P rank ρ'),s.rho.toFixed(6)],['Top '+s.k,s.shared+' / '+s.k],[t('FDR 判定差异','BH differences'),s.swaps]])}
   <div class="gc-drawing">${agreementFigure(active,s)}</div>
   <div class="gc-reading"><p><b>${t('图注','Legend')}</b>${t('a，所有检验特征的 log₂FC，虚线为完全一致，颜色深浅表示重叠数量。b，网页 R 按原始 P 值选出的前十项与桌面 R 排名。','a, log₂FC for all tested features. Dashed line marks equality. Darker points indicate denser overlap. b, first ten WebR features by raw P and their desktop ranks.')}</p>
   <p><b>${t('解读','Reading')}</b>${h(comparisonText(active,s))}</p><p><b>${t('结论','Conclusion')}</b>${h(interpretation(s))}</p>
   <p><b>${t('边界','Limits')}</b>${h(label(active)[2])} ${t('排名相同不代表结果已在独立队列验证。','Rank agreement does not establish external validity.')}</p></div>
   <div class="lx-controls">${btn('pack',t('复现包 ZIP','Reproduction ZIP'),true)}${btn('svg','SVG ↓')}${btn('png','PNG ↓')}${btn('project',t('加入研究项目','Add to project'))}${btn('submit',t('期刊适配','Journal prep'))}${btn('poster',t('放入海报','To poster'))}${btn('diagram',t('图形摘要','Graphical abstract'))}</div>
   <details open><summary>${t('数值误差与统计环境','Numerical differences and environments')}</summary>
    ${table([t('指标','Statistic'),t('数值','Value')],[['max |Δlog₂FC|',sci(s.maxFC)],['max |Δt|',sci(s.maxT)],['max |ΔP|',sci(s.maxP)],['max |ΔFDR|',sci(s.maxFdr)],['WebR · BH < 0.05',s.web],['Desktop · BH < 0.05',s.desktop]])}
    <div class="gc-sessions"><div><b>WebR</b><pre>${h(result.versions)}</pre></div><div><b>${t('桌面参考','Desktop reference')}</b><pre>${h(duo.text['session.txt'])}</pre></div></div></details>
   <details><summary>${t('查找检验结果','Inspect tested features')}</summary>
    <label class="lx-field"><span>${t('输入编号查找，显示前 25 项','Search by ID. First 25 shown.')}</span><input name="search" value="${h(query)}" type="search"></label>
    <div id="gcRows">${rows()}</div></details>
   </section>`
 }
 function view(){
   root.innerHTML=`<header class="lx-head"><div><div class="lx-controls"><a href="#geo">← GEO</a>　<a href="#rnaseq">${t('转录组深度分析','RNA workbench')}</a>　<a href="#help/checks">${t('更多复算检查','Other checks')}</a></div>
   <h1>${t('GEO 跨环境复算','GEO reproducibility')}</h1><p>${h(brief())}</p></div></header>
   <div class="geo-cards gc-cards">${codes.map(id=>`<button data-act="choose" data-id="${id}" aria-pressed="${active===id}" ${busy?'disabled':''}><span>${id}<small>${keepRuns.has(id)?t('已运行','Ran'):'GEO'}</small></span><b>${h(studyName(id))}</b><small>${h(label(id)[1])}</small></button>`).join('')}</div>
   ${error?`<div class="lx-warning" role="alert">${h(error)}</div>`:''}
   <section class="lx-panel"><div class="lx-between"><h2>${active}　·　${h(label(active)[1])}</h2><a href="${href(active)}" target="_blank" rel="noopener noreferrer">NCBI GEO ↗</a></div>
   ${duo?design():''}
   <div class="lx-controls">${btn('run',t('运行本项','Run this study'),true,'',busy||!duo)}${btn('all',t('依次运行三项','Run all three'),false,'',busy)}${busy?btn('cancel',t('停止','Stop')):''}
   ${duo?btn('download',t('输入与参考脚本','Inputs and R scripts')+' ↓',false,'',busy):btn('choose',t('重试','Retry'),false,active,busy)}
   <a href="#geo/${active}">${t('在 GEO 中探索','Explore in GEO')} →</a></div>
   <div role="status">${h(phase)}</div></section>
   ${keepRuns.size?`<section class="lx-panel"><h2>${t('已完成的对照','Completed comparisons')}</h2>${table(['GEO',t('特征','Features'),'P · ρ','Top 100','max |Δlog₂FC|','max |ΔP|',t('FDR 差异','BH differences')],codes.filter(id=>keepRuns.has(id)).map(id=>{const s=keepRuns.get(id).stats;return [id,s.features,s.rho.toFixed(6),s.shared,sci(s.maxFC),sci(s.maxP),s.swaps]}))}</section>`:''}
   ${duo?results():''}`
 }
 async function runAll(ids){
   if(busy)return
   const token=++epoch
   const failures=[]
   busy=true;error=''
   try{
    for(const [i,id] of ids.entries()){
      if(token!==epoch||!root.isConnected)return
      phase=(i+1)+' / '+ids.length+' · '+id+' · '+t('正在运行 R…','Running R…')
      active=id;result=null
      if(duo?.code!==id)duo=null
      view()
      try{
        const data=duo||await validationData(id)
        if(token!==epoch)return
        duo=data;view()
        const completed=await runStudy(duo)
        if(token!==epoch)return
        result=completed;keepRuns.set(id,completed);query=''
      }catch(e){if(token!==epoch)return;keepRuns.delete(id);failures.push(id+' · '+e.message)}
    }
   }finally{
     if(token===epoch){phase='';busy=false;error=failures.join(' / ');view()}
   }
 }
 function send(k){
   if(!result)return
   const title=active+' · '+t('表达分析数值复核','Expression analysis check')
   const f=packageFigure(agreementFigure(active,result.stats),title,href(active))
   if(k==='workspace'){
     const m=result.stats
     return sendTo('workspace',{...f,stats:comparisonText(active,m),run:{agent:'geo',title,source:href(active),question:t('两种 R 环境在固定对比上的结果是否吻合？','How closely do two R environments agree on this contrast?'),methods:[optionsName(active),contrastText(active)],warnings:[label(active)[2]],versions:result.versions,seconds:result.elapsed,params:{series:active,contrast:contrastText(active)},hashes:duo.details.digest,metrics:[['N · features',m.features],['Top 100 · shared',m.shared],['Spearman ρ · P',m.rho],['Δ BH · 0.05',m.swaps],['max |Δlog₂FC|',sci(m.maxFC)],['max |ΔP|',sci(m.maxP)]].map(([label,value])=>({label,value}))}})
   }
   if(k==='submission')sendTo(k,{figures:[f]})
   else sendTo(k,{...f,mode:'abstract',project:{title,question:t('两套执行环境的估计值是否吻合？','Do the environments produce consistent estimates?'),methods:optionsName(active)+' · '+contrastText(active),results:comparisonText(active,result.stats),takeaway:interpretation(result.stats),sources:href(active),limits:label(active)[2]}})
 }
 useButtons(root,ctx,{
    choose:b=>selectCode(b.dataset.id),run:()=>runAll([active]),all:()=>runAll(codes),cancel:()=>{epoch++;busy=false;phase=t('已停止。','Stopped.');closeR();view()},
    download:()=>save(active+'-reference.zip',zip({...duo.archive,'web-analysis.R':validationScript(duo.details.type==='counts')}),'application/zip'),
    pack:()=>save(active+'-reproduction.zip',zip(packageReport(duo,result)),'application/zip'),
    svg:()=>save(active+'-comparison.svg',agreementFigure(active,result.stats),'image/svg+xml'),
    png:async()=>save(active+'-comparison.png',await asPNG(agreementFigure(active,result.stats),4323),'image/png'),
    project:()=>send('workspace'),submit:()=>send('submission'),poster:()=>send('poster'),diagram:()=>send('roadmap')
 })
 root.addEventListener('input',e=>{if(e.target.name==='search'){query=e.target.value;$('#gcRows').innerHTML=rows()}})
 listenWhileMounted(root,view);listenWhileMounted(root,view,'lab-palette')
 await selectCode(active)
}
