import {t,zip,save,utf8,csv,parseCSV,sha} from './labkit.mjs?v=75c45309f7193f'
import {records,fileURL} from './biomed-art.mjs?v=75c45309f7193f'
import {artPackage} from './analysis-plate.mjs?v=75c45309f7193f'
import {sendTo} from './handoffs.mjs?v=75c45309f7193f'
import {references} from './cell-plates.mjs?v=75c45309f7193f'
export const resource=n=>new URL('./samples/cells/'+n,import.meta.url)
const local=async url=>{
 const req=await fetch(url)
 if(!req.ok)throw Error(t('无法读取站内文件。','Unable to read a local resource.'))
 return req
}
export const defaultPanel=async()=>await (await local(new URL('./cell-signatures.json',import.meta.url))).json()
export const namesToText=sets=>Object.entries(sets).map(([k,v])=>k+'\t'+v.join(', ')).join('\n')
export function parseSets(text){
 const panels=Object.create(null)
 for(const row of text.split(/\r?\n/)){
    if(!row.trim())continue
    const i=row.search(/[\t:：]/),key=row.slice(0,i).trim(),names=genesList(row.slice(i+1))
    if(i<1||!key||panels[key]||!names.length||names.length>60)throw Error(t('每行输入一个不重复的标签，以及用逗号分开的基因。','Use one unique label and a comma-separated gene list per line.'))
    panels[key]=names
 }
 return panels
}
export const genesList=s=>[...new Set(String(s).split(/[\s,，、;；]+/).map(x=>x.trim()).filter(Boolean))]
export const initialOptions=sp=>({mode:sp?'spatial':'single',minGenes:sp?500:200,maxGenes:sp?0:2500,minUmi:sp?1000:300,maxMT:sp?10:5,minCells:3,hvg:1000,pcs:20,neighbors:15,seed:42,scaleGenes:true,exclude:true,resolution:1,minDist:.3,epochs:150,embedding:'umap',tested:1500,scale:''})
export const initialFeatures=sp=>({genes:sp?['MS4A1','CD3D','CXCL13','COL1A1']:['MS4A1','CD3D','LYZ','GNLY'],spatialK:6,limit:2.1,permutations:199})
const sampleFile=async name=>new File([await (await local(resource(name))).blob()],name)
export const getExample=async sp=>{
 const matrix=await sampleFile(sp?'lymph.npz':'pbmc3k.npz')
 const credits=await (await local(resource('credits.json'))).json()
 if(await sha(await matrix.arrayBuffer())!==credits[sp?'lymph':'pbmc3k'].sha256)throw Error(t('示例文件校验未通过。请刷新重试。','Count matrix checksum mismatch. Reload.'))
 return {matrix,...(sp?{image:await sampleFile('lymph.png')}:{})}
}
async function tissuePhoto(file){
 if(!file)return {}
 if(file.size>12*1024**2)throw Error(t('组织图超过 12 MB，请先等比例下采样并校准坐标。','Limit tissue images to 12 MB. Rescale coordinates after downsampling.'))
 const bytes=new Uint8Array(await file.arrayBuffer())
 const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71
 const jpg=bytes[0]===255&&bytes[1]===216
 if(!png&&!jpg)throw Error(t('组织图需 PNG 或 JPEG。','Use a PNG or JPEG tissue image.'))
 const raw=new Blob([bytes],{type:png?'image/png':'image/jpeg'})
 const pic=await createImageBitmap(raw)
 const {width,height}=pic
 if(width*height>11000000||Math.max(width,height)>5200){pic.close();throw Error(t('组织图请控制在 1100 万像素内，单边 ≤5200 px。','Keep images below 11 MP and 5200 px on each side.'))}
 let image
 if(png&&raw.size<5000000)image=await fileURL(raw)
 else{
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
    canvas.getContext('2d').drawImage(pic,0,0);image=canvas.toDataURL('image/jpeg',.96)
 }
 pic.close()
 return {image,image_shape:[height,width],image_digest:await sha(bytes)}
}
export async function loadMatrix(ctx,files,initial){
 if(!files.matrix)throw Error(t('先选择基因计数矩阵。','Select a gene count matrix first.'))
 const data=new FormData(),pic=initial.mode==='spatial'?await tissuePhoto(files.image):{}
 const params={...initial,image_shape:pic.image_shape||null}
 data.append('config',JSON.stringify(params))
 for(const key of ['matrix','positions','meta'])if(files[key])data.append(key,files[key],files[key].name)
 const {info,token}=await ctx.api('cells/open',data)
 return {token,info,params,files,...pic}
}
const runGraph=(pca,options,report,onlyGraph=false)=>new Promise((resolve,reject)=>{
 const worker=new Worker(new URL('./cell-graph.mjs?v=75c45309f7193f',import.meta.url),{type:'module'})
 const close=()=>{window.removeEventListener('hashchange',stop);worker.terminate()}
 const stop=()=>{close();reject(Error(t('分群已中止。','Clustering cancelled.')))}
 window.addEventListener('hashchange',stop,{once:true})
 worker.onerror=e=>{close();reject(Error(e.message||t('降维计算失败。','Embedding failed.')))}
 worker.onmessage=({data})=>{
    if(data.message){report(data.message);return}
    close()
    if(data.error)reject(new Error(data.error))
    else resolve(data.output)
 }
 worker.postMessage({data:{indices:pca.indices,distances:pca.distances,scores:pca.scores},options,onlyGraph})
})
export const baseRequest=r=>({token:r.token,epoch:r.pca.epoch})
export async function runMatrix(ctx,source,params,panels,feature,report){
 const pca=await ctx.api('cells/reduce',{token:source.token,params})
 const graph=await runGraph(pca,params,report)
 report({step:'tests'})
 const base={token:source.token,epoch:pca.epoch}
 const table=await ctx.api('cells/assign',{...base,labels:graph.labels,panels,tested:params.tested})
 const known=new Set(table.names.map(x=>x.toUpperCase()))
 const lost=feature.genes.filter(v=>!known.has(v.toUpperCase()))
 let fallback=false
 if(!feature.genes.some(v=>known.has(v.toUpperCase()))){
     fallback=true;feature={...feature,genes:[...new Set([...table.groups[0].top.slice(0,2),...pca.selected.slice(0,2)])]}
 }
 const signal=await ctx.api('cells/inspect',{...base,...feature})
 if(fallback)signal.missing=lost
 return {...source,params,panels,pca,graph,table,feature,signal,reviewed:Array(graph.groups).fill(''),fallback}
}
export function refCSV(ref){
 return csv([['gene',...ref.names],...ref.genes.map((g,i)=>[g,...ref.values[i]])])
}
export async function readRef(file){
 if(!file||file.size>7500000)throw Error(t('选择小于 7.5 MB 的参考表。','Select a reference table under 7.5 MB.'))
 if(file.name.toLowerCase().endsWith('.json'))return JSON.parse(await file.text())
 const rows=parseCSV(await file.text(),{header:false}),names=rows[0].slice(1)
 if(rows.slice(1).some(q=>q.some(s=>!s.trim())||q.length!==names.length+1))throw Error(t('参考表请勿缺项。','Complete all reference values.'))
 return {names,genes:rows.slice(1).map(r=>r[0]),values:rows.slice(1).map(r=>r.slice(1).map(Number)),source:'User reference'}
}
export async function convertBulk(ctx,r,bulk){
 const q=await ctx.api('cells/pseudobulk',{...baseRequest(r),...bulk})
 const matrix=csv([['gene',...q.samples.map(o=>o.sample)],...q.genes.map((g,i)=>[g,...q.counts[i]])])
 const metaTxt=csv([['sample','condition',...(q.paired?['subject']:[]),'observations'],...q.samples.map(o=>[o.sample,o.condition,...(q.paired?[o.subject]:[]),o.n])])
 return {matrix,metaTxt,paired:q.paired,source:'Pseudobulk · '+(q.cluster==='all'?t('全部细胞','All cells'):'C'+(+q.cluster+1)),mode:'counts',notes:{upstream:t('按生物学样本汇总过滤后的原始整数计数。','Sum of raw post-QC counts per biological sample.'),independence:t('请复核样本是否来自独立供者，以及是否配对。','Verify donor independence and pairing.')},omitted:q.omitted}
}
export const toBulk=q=>sendTo('rnaseq',q)
export const toSpatial=ref=>sendTo('spatial',{reference:ref})
export const groupKey=(r,i)=>r.reviewed[i]||''
export function observationCSV(r){
 const {pca:p,table:a,graph:g}=r
 return csv([['barcode','sample','condition','subject','provided_cell_type','cluster','suggestion','reviewed_label','counts','genes','mt_percent',...p.scores[0].map((_,i)=>'PC'+(i+1)),...(r.params.embedding==='pca'?[]:['UMAP1','UMAP2']),...(p.order?['x','y']:[]),...r.signal.features.map(s=>'log1pCP10K_'+s.gene),...(r.projected?[...r.projected.names.map(k=>'weight_'+k),'rel_residual']:[])],...p.ix.map((j,i)=>[a.barcodes[i],a.annotation.sample[i],a.annotation.condition[i],a.annotation.subject[i],a.annotation.cell_type[i],'C'+(g.labels[i]+1),a.groups[g.labels[i]].suggestion,groupKey(r,g.labels[i]),p.lib[j],p.detected[j],p.mt[j],...p.scores[i],...(r.params.embedding==='pca'?[]:g.xy[i]),...(p.order?p.order[i]:[]),...r.signal.values.map(z=>z[i]),...(r.projected?[...(r.projected.used[i]?r.projected.values[i]:r.projected.names.map(()=>'')),r.projected.residual[i]]:[])])])
}
export const refWarning=()=>t('只使用已复核标签或随数据导入的细胞类型。该步骤生成参考表达谱，不传输细胞原始记录。','Use only reviewed labels or provided cell types. Only aggregate expression signatures are transferred.')
export function exampleLayout(sp){
 const count=Array.from({length:90},(_,i)=>'BC'+String(i+1).padStart(3,'0'))
 const matrix=csv([['gene',...count],...Array.from({length:64},(_,j)=>['Gene'+(j+1),...count.map((_,i)=>((i+23)*(j+47)+i*i*j)%13+(i%3===j%3?16:0))])])
 const extra=csv([['barcode','sample','condition','subject','cell_type','keep',...(sp?['x','y']:[])],...count.map((k,i)=>[k,'S'+(Math.floor(i/15)+1),i<45?'control':'treated','D'+(Math.floor(i/15)+1),'Label'+i%3,1,...(sp?[i%10,Math.floor(i/10)]:[])])])
 return zip({'counts.csv':matrix,'metadata.csv':extra,'SIMULATED.txt':'Synthetic format exercise only. Try minGenes 5, maxGenes 100, minUmi 1, marker examples Gene1 and Gene2. Do not interpret as biological evidence.'})
}
export async function replayFiles(ctx,r,fig,include,full){
 const q=await ctx.api('cells/files',{...baseRequest(r),full})
 const graphSource=await (await local(new URL('./cell-graph.mjs?v=75c45309f7193f',import.meta.url))).text()
 const config={params:r.params,ix:r.pca.ix,cluster:r.graph.labels,hashes:r.info.hashes,feature:r.feature,panels:r.panels,versions:r.table.versions,reviewed:r.reviewed,image_hash:r.image_digest||null,reference:r.projected?r.ref:null}
 const files={...artPackage(fig),'run.json':JSON.stringify(config),'cell_stats.py':q.code,'cell-graph.mjs':graphSource,
    'summary.json':JSON.stringify({info:r.info,groups:r.table.groups,signatures:r.table.matched,features:r.signal.features,spatial:r.signal.spatial,projection:r.projected?{condition:r.projected.condition,mean:r.projected.mean,n:r.projected.n,genes:r.projected.genes}:null},null,2),
    'top-markers.csv':csv(records(r.table.top)),'observations.csv':observationCSV(r),
    'qc-filter.csv':csv([['source_index_1_based','n_UMI','n_genes','mt_percent','kept'],...(()=>{const retained=new Set(r.pca.ix);return r.pca.lib.map((n,i)=>[i+1,n,r.pca.detected[i],r.pca.mt[i],retained.has(i)?1:0])})()]),
    'loadings.csv':csv([['PC','explained_fraction','feature','loading'],...r.pca.loadings.flatMap((a,j)=>a.map(([gene,loading])=>[j+1,r.pca.variance[j],gene,loading]))]),
    'graph-input.json':JSON.stringify({indices:r.pca.indices,distances:r.pca.distances,scores:r.pca.scores}),
    'graph-result.json':JSON.stringify(r.graph),
    'vendor/cells.mjs':new Uint8Array(await (await local(new URL('./vendor/cells.mjs',import.meta.url))).arrayBuffer()),
    'vendor/NOTICES.txt':await (await local(new URL('./vendor/METHODS-NOTICES.txt',import.meta.url))).text(),
    'replay.mjs':"import fs from 'node:fs';import {embed} from './cell-graph.mjs?v=75c45309f7193f';const read=n=>JSON.parse(fs.readFileSync(n,'utf8'));const graph=embed(read('graph-input.json'),read('run.json').params);fs.writeFileSync('replayed-graph.json',JSON.stringify(graph));console.log('Same group IDs',JSON.stringify(graph.labels)===JSON.stringify(read('graph-result.json').labels))",
    'README.txt':t('本包含条码、逐点结果及可能的组织图像。分享前请去标识化。若未附输入，请按 run.json 中的 SHA-256 补齐 sources/matrix.bin、可选的 meta.bin 和 positions.bin。Python 用原分群复算标记与空间统计。Node 使用保存的邻接矩阵复算分群和嵌入。跨平台浮点与并列次序可能改变嵌入。','Includes barcodes, individual results and potentially tissue images. De-identify before sharing. If inputs are absent, restore sources/matrix.bin and optional meta.bin and positions.bin, checking run.json hashes. Python reruns tests given the recorded labels. Node recomputes partition and embedding from the saved neighbours. Floating-point and tie ordering can affect cross-platform embedding.')+
      '\n\npython cell_stats.py sources/matrix.bin run.json replay.json --directory sources\nnode replay.mjs\n\nCluster C1 = 0 in run.json. Log expression = log1p(10000 × raw count / full library). Top positive markers require detection ≥ 10%, z > 0 and positive log2 ratio of mean CP10K + 0.1. Two-sided, tie-corrected rank-sum tests, BH across all tested genes and clusters. Observation-level exploration only. Single-cell reference weights are not cell proportions. Library versions '+JSON.stringify(r.table.versions)+'\n'+references.map(d=>d.join(' ')).join('\n')}
 if(q.tests)files['all-tests.csv']=q.tests
 if(r.info.tag)files['10x-credits.json']=await (await local(resource('credits.json'))).text()
 if(include)for(let [k,f] of Object.entries(r.files))if(f)files['sources/'+k+'.bin']=new Uint8Array(await f.arrayBuffer())
 return zip(files)
}
