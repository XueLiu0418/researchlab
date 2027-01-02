import {t,sha,utf8} from './labkit.mjs?v=e0e05098b7eaa4'
const base=new URL('./r/',import.meta.url)
const layers={
 ...{"TrialEmulation":["backports","cli","generics","glue","rlang","lifecycle","magrittr","utf8","vctrs","pillar","R6","pkgconfig","tibble","withr","tidyselect","dplyr","crayon","prettyunits","lobstr","carrier","nanonext","mirai","purrr","stringi","stringr","tidyr","broom","checkmate","data.table","DBI","duckdb","operator.tools","formula.tools","lattice","zoo","lmtest","mvtnorm","Rcpp","sandwich","codetools","globals","listenv","parallelly","future","future.apply","TrialEmulation"],"DoubleML":["R6","data.table","backports","checkmate","cli","evaluate","codetools","globals","listenv","parallelly","future","future.apply","lgr","nanonext","mirai","mlbench","digest","mlr3misc","rlang","PRROC","mlr3measures","palmerpenguins","paradox","uuid","mlr3","matrixStats","rbibutils","Rdpack","moocore","bbotk","mlr3tuning","mvtnorm","MASS","clusterGeneration","Rcpp","readstata13","mlr3learners","DoubleML"],"WeightIt":["cli","glue","rlang","lifecycle","gtable","isoband","S7","farver","labeling","R6","RColorBrewer","viridisLite","scales","vctrs","withr","ggplot2","gridExtra","arg","cobalt","lattice","zoo","sandwich","generics","WeightIt"],"MatchIt":["rlang","cli","arg","Rcpp","MatchIt"],"flexmix":["lattice","modeltools","nnet","flexmix"],"lavaan":["MASS","numDeriv","lavaan"]},
 metafor:['lattice','Matrix','nlme','metadat','numDeriv','mathjaxr','pbapply','digest','metafor'],
 limma:['statmod','limma'],edgeR:['statmod','limma','edgeR']
}
const installed=new Set()
let runtime,init,index,busy=false
async function withLimit(task,ms=150000){
 let watch
 try{
   return await Promise.race([task,new Promise((_,reject)=>{watch=setTimeout(()=>{closeR();reject(Error(t('R 运行超时，请缩小数据量后再试。','R timed out. Try a smaller dataset.')))},ms)})])
 }finally{clearTimeout(watch)}
}
export function closeR(){
 try{runtime?.close()}catch{}
 init=runtime=null;installed.clear()
}
async function boot(){
 const {WebR,ChannelType}=await import('./r/webr.mjs')
 runtime=new WebR({baseUrl:base.href,channelType:ChannelType.PostMessage,interactive:false,createLazyFilesystem:true,repoUrl:new URL('pkg/',base).href})
 try{
    await runtime.init()
    await runtime.evalRVoid('dir.create("/tmp/rl-lib",showWarnings=FALSE); .libPaths(c("/tmp/rl-lib",.libPaths())); options(warn=1,width=98,timeout=25); Sys.setenv(TZ="UTC")')
    return runtime
 }catch(e){closeR();throw e}
}
async function requirePackages(w,engine){
 if(!engine||engine==='base')return
 if(!Object.hasOwn(layers,engine))throw Error('Unknown R library')
 if(!index){
   const req=await fetch(new URL('packages.json',base));if(!req.ok)throw Error('R package index unavailable')
   index=await req.json()
 }
 const entries=await Promise.all(layers[engine].filter(p=>!installed.has(p)).map(async name=>{
   const spec=index.find(a=>a.name===name)
   if(!spec||!/^[\w.-]+\.tgz$/.test(spec.file))throw Error('Missing package '+name)
   const response=await fetch(new URL('pkg/'+spec.file,base))
   if(!response.ok)throw Error('R package download failed: '+name)
   const buf=new Uint8Array(await response.arrayBuffer())
   if(buf.length!==spec.size||await sha(buf)!==spec.sha256)throw Error('Package checksum failed: '+name)
   return {name,buf}
 }))
 for(const {name,buf} of entries){
   await w.FS.writeFile('/tmp/rl-pkg.tgz',buf)
   await w.evalRVoid('utils::untar("/tmp/rl-pkg.tgz",exdir="/tmp/rl-lib",tar="internal"); unlink("/tmp/rl-pkg.tgz"); if(!file.exists("/tmp/rl-lib/'+name+'/DESCRIPTION")) stop("Failed to unpack '+name+'")')
   installed.add(name)
 }
 await w.evalRVoid('loadNamespace("'+engine+'")')
}
export async function runTemplate(script,csv,engine='base',job={}){
 if(busy)throw Error(t('请等当前 R 任务结束。','Wait for the current R job.'))
 busy=true
 try{
  const w=await withLimit(init||=boot())
  await withLimit(requirePackages(w,engine),420000)
  const inputs={...job.extra,'input.csv':csv}
  const names=job.read||(['edgeR','limma'].includes(engine)?['all_results.csv']:[])
  const paths=[...Object.keys(inputs),...names]
  if(paths.some(p=>!/^\w{1,40}\.(?:txt|csv)$/.test(p)))throw Error('Unexpected R file')
  const clean='unlink(c('+paths.map(p=>'"/tmp/'+p+'"').join(',')+'));invisible(gc())'
  try{
  for(const [p,v] of Object.entries(inputs))await w.FS.writeFile('/tmp/'+p,utf8(v))
  const expr='local({old <- setwd("/tmp");on.exit(setwd(old));issues <- character(); lines <- capture.output(withCallingHandlers({\n'+script+'\n}, warning=function(w){issues <<- c(issues,conditionMessage(w));invokeRestart("muffleWarning")}));paste(c(lines,if(length(issues))c("Warnings:",unique(issues)),R.version.string,'+(engine!=='base'?'"'+engine+'",as.character(packageVersion("'+engine+'")),':'')+'"ResearchLab"),collapse="\\n")})'
     const text=await withLimit(w.evalRString(expr),Math.min(1800000,Number(job.timeout)||200000))
     const files={}
     for(const p of names)files[p]=await w.FS.readFile('/tmp/'+p)
     return {text,results:files['all_results.csv']||null,files}
  }finally{if(runtime===w)await w.evalRVoid(clean).catch(()=>{})}
 }finally{busy=false}
}
