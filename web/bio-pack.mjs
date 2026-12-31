import {t,zip,sha,save,english} from './labkit.mjs?v=75c45309f7193f'
import {toCSV,types,isORA,archive,clean,need,defaults} from './bio-parse.mjs?v=75c45309f7193f'
import {compute,example,inputBundle,sourceName,parse} from './bio-data.mjs?v=75c45309f7193f'
import {bioFigure} from './bio-figure.mjs?v=75c45309f7193f'
import {artPackage} from './analysis-plate.mjs?v=75c45309f7193f'
import {publicArchives,goVersion} from './bio-resources.mjs?v=75c45309f7193f'
import {illustration,checkTotal} from './reading-visual.mjs?v=75c45309f7193f'
const format='ResearchLab.biofig.1'
export async function project(state,fig){
 const {kind,input,v}=state
 return JSON.stringify({format,kind,input,options:{...v,language:fig.lang,...(v.tone==='auto'?{primary:fig.colors[0],secondary:fig.colors[1]}:{})},sha256:await sha(JSON.stringify(input)),palette:fig.colors,go:state.model.human?publicArchives['human-go']:undefined})
}
export async function restore(text){
 need(text.length<67000000,'工程文件过大。','Project is too large.')
 let payload
 try{payload=JSON.parse(text)}catch{}
 const k=payload?.kind,raw=payload?.input,settings=payload?.options
 const ensure=val=>need(val,'未通过绘图工程校验。请使用 ResearchLab 的 .bio.json 文件。','Invalid drawing project. Use a ResearchLab .bio.json file.')
 ensure(payload?.format===format&&types.includes(k)&&raw&&settings&&typeof raw.text==='string'&&payload.sha256===await sha(JSON.stringify(raw)))
 let input={text:raw.text}
 if(k==='chord'&&['go','kegg'].includes(raw.origin))input.origin=raw.origin
 for(const key of ['aux','query','universe','version','species','mode'])if(typeof raw[key]==='string')input[key]=raw[key]
 if(isORA(k))ensure(['annotation','result',...(k==='go'?['human']:[])].includes(input.mode))
 if(input.mode==='human')need(payload.go?.sha256===publicArchives['human-go'].sha256,'参考库版本已变，请核对后使用原输入重新分析。','The annotation release changed. Review and reimport the inputs.')
 input.z=!!raw.z;input.sim=!!raw.sim;input.wide=!!raw.wide
 input.label=clean(raw.label||raw.source||'').slice(0,110)||t('重开工程','Reopened project')
 const source=(typeof raw.source==='string')?raw.source:''
 // Restore public attribution only after comparison with the pinned public data.
 if(['airway','pbc','wdbc','pbmc','li'].includes(source)){
    const ref=await example(k,k==='roc'?source==='wdbc':k==='venn'?!raw.pairs:false)
    if(['text','aux','query','universe','source','mode','origin','pairs','species','version'].every(key=>ref[key]===raw[key])&&['sim','z','wide'].every(key=>!!ref[key]===!!raw[key])){
       input=ref
    }
 }
 const data=parse(k,input),v=defaults(k,data,input)
 for(const key of Object.keys(v)){
   const x=settings[key]
   if(x==null)continue
   if(Array.isArray(v[key])){ensure(Array.isArray(x)&&x.every(s=>typeof s==='string'&&s.length<=256));v[key]=x}
   else if(typeof v[key]==='boolean'){ensure(typeof x==='boolean');v[key]=x}
   else if(typeof v[key]==='number'){ensure(x!==''&&Number.isFinite(+x));v[key]=+x}
   else{ensure(typeof x==='string'&&x.length<=4000);v[key]=clean(x)}
 }
 for(const [key,choices] of Object.entries({tone:['auto','contrast','mono'],layout:['journal','panel0'],language:['auto','en','zh'],zoom:['100','125','160','200'],adjust:['provided','bh'],scope:['BP','MF','CC','ALL'],metric:['ratio','count','fold'],style:['auto','upset','dots','bars'],distance:['correlation','euclidean'],cluster:['both','rows','columns','none'],scale:['row','raw','log','given','feature','common'],mode:['time','binary'],unit:['days','months','years'],format:['long','wide'],showDots:['off','all','small'],show:['all','sig'],background:['measured','annotated']}))if(Object.hasOwn(v,key))ensure(choices.includes(v[key]))
 for(const key of ['primary','secondary'])ensure(!v[key]||/^#[a-f0-9]{6}$/i.test(v[key]))
 return {kind:k,input,options:v}
}
export async function results(state,figure){
 const {v,model:r,kind,input}=state
 const files=artPackage(figure),hashes={}
 for(const [name,tab] of Object.entries(r.tables))files['tables/'+name+'.csv']=toCSV(tab)
 for(const [name,str] of Object.entries(inputBundle(kind,input)))hashes[name]=await sha(str)
 const facts={kind,version:format,input:hashes,source:sourceName(input),settings:v,colours:figure.colors,language:figure.lang,references:figure.refs,simulated:!!input.sim}
 if(r.human){facts.go={...goVersion,...publicArchives['human-go']};files['GO-source.txt']=r.metadata}
 if(input.source){facts.examples=publicArchives['biofig-inputs'];files['SOURCES.txt']=(await archive('biofig-inputs'))['SOURCE.txt']}
 files['settings.json']=JSON.stringify(facts,null,2)
 return files
}
export async function publicSet(lang,each=()=>{}){
 const files={},states=[],figures=[]
 for(const [i,k] of types.entries()){
   each(i,k)
   const input=await example(k)
   const st=await compute(k,input,{language:lang,...(k==='roc'?{interval:true}:{})})
   const fig=bioFigure(st)
   const folder='0'+(i+1)+'-'+k+'/'
   for(const [key,val] of Object.entries(await results(st,fig)))files[folder+key]=val
   for(const [key,val] of Object.entries(inputBundle(k,input)))files[folder+'inputs/'+key]=val
   states.push(st);figures.push(fig)
 }
 return {files,states,figures}
}
export async function readAll(states,figures){
 const rows=[]
 for(const [i,z] of figures.entries()){
   const note=z.reading.notes[0]
   rows.push({...note,source:sourceName(states[i].input),lang:z.lang,sim:!!states[i].input.sim,reviewed:false,preview:await illustration(z.svg),at:new Date().toISOString()})
 }
 checkTotal(rows)
 return rows
}
export async function exportSet(which,visited){
 const lang=english()?'en':'zh',L=(a,b)=>lang==='en'?b:a
 let states,figures
 if(which==='samples'){
    const all=await publicSet(lang)
    save('ResearchLab-Biofig-8-'+lang+'.zip',zip(all.files),'application/zip')
    return
 }
 if(which==='wordSamples')({states,figures}=await publicSet(lang))
 else{
    states=types.map(k=>visited.get(k)).filter(s=>s?.model)
    figures=states.map(s=>bioFigure({...s,v:{...s.v,language:lang}}))
 }
 need(figures.length,'请先绘制至少一张图。','Draw a figure first.')
 const notes=await readAll(states,figures)
 const {saveWord}=await import('./reading-notebook.mjs?v=75c45309f7193f')
 await saveWord(notes,{lang,title:which==='wordSamples'?L('八种生信图解读 · 公开数据示例','Eight figures from public data'):L('生信绘图与解读','Bioinformatics figures and readings'),images:true,headline:true,separate:true})
}
