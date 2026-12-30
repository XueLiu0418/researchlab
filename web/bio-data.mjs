import {archive,grid,defaults,isORA,number,need,uniq,toCSV,clean,types} from './bio-parse.mjs?v=7fa4ffbeb7ab75'
import {overRepresentation,enrich,linksFromTerms} from './bio-enrich.mjs?v=7fa4ffbeb7ab75'
import {volcano,heat,violins} from './bio-values.mjs?v=7fa4ffbeb7ab75'
import {membership,chord} from './bio-sets.mjs?v=7fa4ffbeb7ab75'
import {computeROC} from './bio-roc.mjs?v=7fa4ffbeb7ab75'
import {t} from './labkit.mjs?v=7fa4ffbeb7ab75'

export const sourceInfo={
 airway:['GSE52778 · airway','https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE52778'],
 pbmc:['10x Genomics · PBMC 3k','https://www.10xgenomics.com/datasets/3-k-pbm-cs-from-a-healthy-donor-1-standard-1-1-0'],
 pbc:['R survival · PBC','https://stat.ethz.ch/R-manual/R-devel/library/survival/html/pbc.html'],
 wdbc:['UCI · WDBC','https://archive.ics.uci.edu/dataset/17/breast+cancer+wisconsin+diagnostic'],
 li:['Li et al. · 2023 · Table 2','https://doi.org/10.1186/s12891-023-06625-1']
}
export function sourceName(input,L=t){
 if(input.source==='airway'&&input.pairs)return 'GSE52778 · '+L('4 对样本','4 matched pairs')
 return sourceInfo[input.source]?.[0]||input.label||L('自有数据','Imported data')
}
export const exampleKeys={volcano:'airway.csv',heat:'heat.csv',go:'airway.csv',kegg:'kegg.csv',venn:'pairs.csv',roc:'pbc.csv',violin:'pbmc.csv'}
export function hitInput(rows,ids){
 return {text:'',mode:'human',query:ids.join('\n'),universe:rows.join('\n'),species:'Homo sapiens'}
}
export function fromVolcano(r,which){
 const rows=r.rows,ids=rows.filter(x=>which==='up'?x.dir===1:which==='down'?x.dir===-1:x.dir!==0)
 need(ids.length,'当前阈值下没有该方向的命中。','There are no hits in this direction at the current thresholds.')
 return hitInput(rows.map(a=>a.id),ids.map(a=>a.id))
}
function airwaySets(text){
 const d=grid(text),ids=[],hits=[]
 for(const [g,fc,q] of d.rows){ids.push(g);if(number(q)<=.05&&Math.abs(number(fc))>=1)hits.push(g)}
 return hitInput(ids,hits)
}
export async function example(kind,alternative=false){
 const files=await archive('biofig-inputs')
 const text=files[exampleKeys[kind]]
 switch(kind){
 case 'volcano':return {text,source:'airway'}
 case 'heat':return {text,aux:files['groups.csv'],source:'airway',z:true}
 case 'go':return {...airwaySets(text),source:'airway',demoHits:true}
 case 'kegg':return {text,mode:'result',source:'li',species:'Homo sapiens',version:'Li et al. 2023 · Table 2'}
 case 'venn':return {text:alternative?files['venn.csv']:text,source:'airway',pairs:!alternative}
 case 'violin':return {text,source:'pbmc'}
 case 'roc':return alternative?{text:files['diagnosis.csv'],source:'wdbc'}:{text,source:'pbc'}
 case 'chord':{
    const inp=await example('go'),r=await compute('go',inp)
    return {text:linksFromTerms(r.model),source:'airway',origin:'go',demoHits:true}
 }
 }
 throw Error('Invalid example')
}
export function parse(kind,input){
 need(types.includes(kind),'不支持的图类型。','Unknown plot.')
 return isORA(kind)&&input.mode!=='result'?{cols:[],rows:[]}:grid(input.text)
}
export async function compute(kind,input,options={},data=null,ref=null){
 const d=data||parse(kind,input)
 const v={...defaults(kind,d,input),...options}
 let r
 switch(kind){
 case 'volcano':r=volcano(d,v);break
 case 'heat':r=heat(d,v,input.aux||'');break
 case 'go':case 'kegg':r=await enrich(kind,input,d,v,ref);break
 case 'roc':r=computeROC(d,v);break
 case 'violin':r=violins(d,v);break
 case 'venn':r=membership(d,v);break
 case 'chord':r=chord(d,v);break
 }
 return {kind,input,data:d,v,model:r}
}
export function validateIncoming(obj){
 need(types.includes(obj?.kind)&&typeof obj?.input?.text==='string','传入数据需要重新导入。','Reimport the transferred data.')
 return obj
}
export function inputBundle(kind,input){
 const files={}
 if(input.text)files[isORA(kind)&&input.mode!=='result'?'mapping.txt':'input.'+(input.text.split(/\r?\n/)[0].includes('\t')?'tsv':'csv')]=input.text
 if(input.aux)files['groups.csv']=input.aux
 if(input.query)files['query.txt']=input.query
 if(input.universe)files['universe.txt']=input.universe
 return files
}
export const controlExamples={
 mapping:'term\tgene\tdescription\nset_A\tA\tExample A\nset_A\tB\tExample A\nset_A\tD\tExample A\nset_B\tB\tExample B\nset_B\tE\tExample B\nset_B\tF\tExample B\nset_B\tG\tExample B',
 query:'A\nB\nC',universe:'A\nB\nC\nD\nE\nF\nG\nH\nI\nJ'
}
export function makeHandoff(kind,input,options={}){return {kind,input,options}}
export function asMatrix(genes,samples,values,labels,src,standard=false){
 need(genes.length===values.length&&values.every(r=>r.length===samples.length),'矩阵与样本列数不一致。','Inconsistent feature and sample dimensions.')
 return makeHandoff('heat',{text:toCSV([['gene',...samples],...genes.map((g,i)=>[g,...values[i]])]),aux:labels?.length?toCSV([['sample','group'],...samples.map((s,i)=>[s,labels[i]])]):'',label:src,z:standard})
}
export function asViolin(genes,values,groups,src){
 need(genes.length===values.length&&values.every(r=>r.length===groups.length),'表达值与分群不一致。','Expression and group vectors do not align.')
 const order=uniq(groups)
 return makeHandoff('violin',{text:toCSV([['group',...genes],...groups.map((g,i)=>[g,...values.map(a=>a[i])])]),label:src},order.length>1&&order.length<=16?{order:order.join(', ')}:{})
}
