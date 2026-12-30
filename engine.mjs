import {loadPyodide} from './runtime/py/pyodide.mjs'
import './web/clinical/scoring.js?v=8810d9f55925a3'
const node=typeof process!=='undefined' && !!process.versions?.node
const directory=new URL('./runtime/py/',import.meta.url)
const cache=new Map()
const read=async path=>{
 const url=new URL(path,import.meta.url)
 if(node){const fs=await import('node:fs/promises');return new Uint8Array(await fs.readFile(url))}
 const r=await fetch(url)
 if(!r.ok)throw Error(path+' (HTTP '+r.status+')')
 return new Uint8Array(await r.arrayBuffer())
}
globalThis.scoreJSON=(json,raw)=>{
 const spec=JSON.parse(json)
 globalThis.ResearchScore.validate(spec)
 return JSON.stringify(JSON.parse(raw).map(row=>globalThis.ResearchScore.predict(spec,row)))
}
let runtime,python,run,stage=()=>{}
function once(name,fn){
 if(!cache.has(name))cache.set(name,Promise.resolve().then(fn).catch(e=>{cache.delete(name);throw e}))
 return cache.get(name)
}
function install(name,dir='/research'){
 return once(name,async()=>{
   const b=await read('./runtime/'+name+'.zip?v=8810d9f55925a3')
   python.unpackArchive(b,'zip',{extractDir:dir})
   python.runPython('import importlib;importlib.invalidate_caches()')
 })
}
async function requirePy(...keys){
 const installed=k=>Object.keys(python.loadedPackages).some(n=>n.toLowerCase().replaceAll('_','-')===k)
 const want=keys.filter(key=>!installed(key))
 if(!want.length)return
 stage('packages',want.join(', '))
 const missing=[]
 await python.loadPackage(want,{messageCallback:s=>{if(s.startsWith('Loading'))stage('modules',s.slice(8,92))},errorCallback:s=>missing.push(s)})
 const absent=want.filter(key=>!installed(key))
 if(absent.length)throw Error('Missing '+absent.join(', ')+' / '+missing.join(' ').slice(0,450))
}
export async function boot(report=()=>{}){
 stage=report
 if(runtime)return runtime
 runtime=(async()=>{
  stage('starting','Python · WebAssembly')
  const url=node?(await import('node:url')).fileURLToPath(directory):directory.href
  python=await loadPyodide({indexURL:url,packages:[],fullStdLib:true,enableRunUntilComplete:false})
  python.registerJsModule('research_score',{scoreJSON:globalThis.scoreJSON,expire:fn=>{const timer=setTimeout(()=>fn(),900000);timer?.unref?.()}})
  stage('base','NumPy · pandas · Flask')
  await Promise.all([requirePy('numpy','pandas','markupsafe','packaging'),install('research'),install('core','/third'),install('data')])
  python.runPython("import sys;sys.path.insert(0,'/research');import portable")
  run=python.runPython('portable.generate_outcome')
  stage('ready','')
  return python
 })().catch(e=>{runtime=null;cache.clear();throw e})
 return runtime
}
const routeModules={
 paperagent:['scipy','statsmodels','wrapt'],
 mediation:['scipy'],pathomics:['opencv-python','pillow','scipy','scikit-image'],cells:['scipy','scikit-learn'],causal:['scikit-learn','scipy'],longitudinal:['scikit-learn','scipy'],segscale:['opencv-python','pillow','scipy'],ihc:['opencv-python','pillow','scipy'],prep:[],evidence:['requests'],synthesis:[],cfd:['scipy'],pulse:['scipy'],vascular:['scipy'],gbd:['scipy'],burden:['scipy','statsmodels','threadpoolctl'],
 multimodal:['scikit-learn'],multiomics:['scikit-learn'],registry:['scikit-learn'],scorecard:['scikit-learn'],benchmark:['scikit-learn','lightgbm','xgboost'],
 meta:['scipy','statsmodels'],radiomics:['scipy','pillow','scikit-image'],reconstruct:['scipy','pillow','scikit-image'],dynamics:['scipy'],docking:['scipy'],poster:['pillow','lxml','charset-normalizer'],
 plan:['requests','scikit-learn','wrapt','statsmodels'],run:['scikit-learn','wrapt','statsmodels']
}
export async function execute(msg,files=[],report=()=>{}){
 await boot(report)
 const path=msg.url.split('?')[0],kind=path.split('/')[2],keys=[...(routeModules[kind]||[])]
 const m=Object.fromEntries((msg.form||[]).map(r=>[r.key,r.value]))
 const image=['radiomics','reconstruct'].includes(kind)
 const actions=[]
 if(image){actions.push(install('img','/third'),install('brains'))}
 if(kind==='poster')actions.push(install('poster','/third'))
 if(kind==='plan'||kind==='run'||kind==='paperagent')actions.push(install('stats','/third'))
 if(kind==='results'&&/\/(?:paper|validate|case|predict|ask)/.test(path)){
    keys.push('scikit-learn','wrapt','statsmodels')
    actions.push(install('stats','/third'))
 }
 if(kind==='registry'&&/\/predict$/.test(path)&&/^(?:heart|voice|breast)_[a-z0-9]{1,24}$/.test(m.model)){
   const name=m.model.replace(/^heart_/,'')
   actions.push(once('reg'+m.model,async()=>{
     const spec=await read('./web/clinical/demos/'+name+'.json')
     python.FS.writeFile('/research/data/registry/'+m.model+'.json',spec)
   }))
 }
 if(/\/(?:paper|figure|plate|publication)(?:\/|\.|$)/.test(path)||kind==='docking'&&!path.includes('sample')||kind==='results'&&path.endsWith('/bundle'))keys.push('matplotlib','pillow')
 if(kind==='results'&&(path.endsWith('/report')||path.endsWith('/bundle')))actions.push(once('plotjs',async()=>python.FS.writeFile('/third/plotly/package_data/plotly.min.js',await read('./plotly.js'))))
 if(kind==='plan'&&m.agent==='clinical'||kind==='run'&&/xgb|lgbm/.test(msg.body||''))keys.push('xgboost','lightgbm')
 if(keys.includes('matplotlib')||kind==='poster')actions.push(once('fonts',async()=>python.FS.writeFile('/research/NotoSC.ttf',await read('./runtime/NotoSC.ttf'))))
 await Promise.all([requirePy(...new Set(keys)),...actions])
 stage('computing','')
 const answer=run(JSON.stringify(msg),files)
 try{
    const [status,mime,disposition,bytes]=answer.toJs({create_pyproxies:false})
    return {status,mime,disposition,bytes}
 }finally{answer.destroy()}
}
