import {runTemplate} from './r-runtime.mjs?v=70f782790b3a66'
import {parseCSV,t} from './labkit.mjs?v=70f782790b3a66'
import {check} from './clinical-core.mjs?v=70f782790b3a66'
import {numberInRange as bound} from './causal-data.mjs?v=70f782790b3a66'
const pick=(x,values)=>{if(!values.includes(x))throw Error('Invalid model option');return x}
const names=(n,prefix)=>Array.from({length:n},(_,i)=>prefix+(i+1))
export function panelSyntax(waves,ri,equal=true){
 const k=bound(waves,3,10,true),lines=[],x=names(k,'x'),y=names(k,'y'),u=names(k,ri?'wx':'x'),v=names(k,ri?'wy':'y')
 const add=s=>lines.push(s)
 if(ri){
   add('ix =~ '+x.map(a=>'1*'+a).join(' + '));add('iy =~ '+y.map(a=>'1*'+a).join(' + '))
   add('ix ~~ ix');add('iy ~~ iy');add('ix ~~ iy')
 }
 for(let j=0;j<k;j++){
   add(x[j]+' ~ 1');add(y[j]+' ~ 1')
   if(ri){
      add(u[j]+' =~ 1*'+x[j]);add(v[j]+' =~ 1*'+y[j])
      add(x[j]+' ~~ 0*'+x[j]);add(y[j]+' ~~ 0*'+y[j])
   }
   add(u[j]+' ~~ '+u[j]);add(v[j]+' ~~ '+v[j]);add(u[j]+' ~~ '+v[j])
   const tag=equal?'':j
   if(j>0){
      add(u[j]+' ~ ax'+tag+'*'+u[j-1]+' + yx'+tag+'*'+v[j-1])
      add(v[j]+' ~ xy'+tag+'*'+u[j-1]+' + ay'+tag+'*'+v[j-1])
   }
 }
 return lines.join('\n')
}
export function growthSyntax(times,degree,equalResidual){
 const d=bound(degree,1,2,true),v=names(times.length,'x'),t0=times[0]
 check(times.length>=d+2,'线性增长需要至少 3 期，二次增长至少 4 期。','Linear growth needs at least 3 waves, quadratic growth needs at least 4.')
 const latent=['intercept','slope','quad'].slice(0,d+1),out=[]
 for(const [j,factor] of latent.entries()){
   out.push(factor+' =~ '+v.map((x,i)=>Number(((times[i]-t0)**j).toPrecision(10))+'*'+x).join(' + '),factor+' ~ 1',factor+' ~~ '+factor)
   for(const v of latent.slice(0,j))out.push(v+' ~~ '+factor)
 }
 for(const field of v)out.push(field+' ~ 0*1',field+' ~~ '+(equalResidual?'res*':'')+field)
 return out.join('\n')
}
const common=`options(digits=14,width=130)
d <- read.csv("input.csv",check.names=FALSE,na.strings=c("","NA"))
stopifnot(all(vapply(d,is.numeric,logical(1))))
save_csv <- function(x,f)write.csv(x,f,row.names=FALSE,na="")
`
export function semTemplate(data,o){
 const growth=o.kind==='growth',k=bound(data.times.length,3,10,true)
 const model=growth?growthSyntax(data.times.map(v=>bound(v,-1e5,1e5)),+o.degree,o.equalResidual):panelSyntax(k,o.kind==='ri',o.stationary)
 const est=pick(o.semEstimator,['ML','MLR']),miss=pick(o.semMissing,['fiml','listwise'])
 const contrast=!growth&&!o.stationary&&o.testInvariance
 const script=common+`suppressPackageStartupMessages(library(lavaan))
model <- '
${model}
'
fit <- lavaan::lavaan(model=model, data=d, estimator="${est}",missing="${miss}",
            meanstructure=TRUE,int.ov.free=FALSE, int.lv.free=FALSE,fixed.x=FALSE,
            auto.var=FALSE,auto.cov.lv.x=FALSE,auto.cov.y=FALSE,auto.fix.first=FALSE,
            auto.fix.single=FALSE, control=list(iter.max=1500))
if (!isTRUE(lavInspect(fit,"converged")))stop("SEM did not converge. Review variances, missingness and constraints.")
pa <- parameterEstimates(fit, standardized=TRUE, ci=TRUE)
fit_all <- fitMeasures(fit)
selected <- c("npar","chisq","df","pvalue","cfi","tli","rmsea","rmsea.ci.lower","rmsea.ci.upper","srmr","aic","bic","logl","chisq.scaled","df.scaled","pvalue.scaled","cfi.robust","tli.robust","rmsea.robust","rmsea.ci.lower.robust","rmsea.ci.upper.robust")
fm <- fit_all[intersect(selected,names(fit_all))]
names(fm) <- gsub("[.]","_",names(fm))
badvar <- sum(pa$op=="~~" & pa$lhs==pa$rhs & pa$est< -1e-7,na.rm=TRUE)
post <- tryCatch(isTRUE(lavInspect(fit,"post.check")),error=function(e) FALSE)
finite <- all(is.finite(diag(vcov(fit))))
tmp <- as.data.frame(as.list(fm),check.names=FALSE)
tmp$used <- sum(lavInspect(fit,"nobs")); tmp$negative_variances <- badvar
tmp$admissible <- as.integer(post && badvar==0 && finite)
save_csv(tmp,"fit.csv")
save_csv(pa[,intersect(c("lhs","op","rhs","label","est","se","z","pvalue","ci.lower","ci.upper","std.all"),names(pa))],"parameters.csv")
cm <- as.matrix(fitted(fit)$cov)
ob <- lavInspect(fit,"sampstat")$cov
res <- cov2cor(ob)-cov2cor(cm)
save_csv(data.frame(variable=rownames(res),res,check.names=FALSE),"residuals.csv")
${contrast?`equal_syntax <- '
${panelSyntax(k,o.kind==='ri',true)}
'
constrained <- lavaan::lavaan(model=equal_syntax,data=d,estimator="${est}",missing="${miss}",
               meanstructure=TRUE,int.ov.free=FALSE,int.lv.free=FALSE,fixed.x=FALSE,auto.var=FALSE,
               auto.cov.lv.x=FALSE,auto.cov.y=FALSE,auto.fix.first=FALSE,auto.fix.single=FALSE,
               control=list(iter.max=1500))
lrt <- lavTestLRT(fit,constrained)
print(lrt)
save_csv(data.frame(term=rownames(lrt),lrt,check.names=FALSE),"difference.csv")`:''}
print(fm)
print(sessionInfo())
`
 return {engine:'lavaan',script,model,read:['fit.csv','parameters.csv','residuals.csv',...(contrast?['difference.csv']:[])]}
}
export function flexTemplate(data,o){
 const k=bound(o.flexK,1,6,true),degree=bound(o.degree,1,3,true),seed=bound(o.seed,1,2147483600,true)
 const script=common+`suppressPackageStartupMessages(library(flexmix))
set.seed(${seed})
d$id <- factor(d$id)
d$z <- (d$time-min(d$time))/(max(d$time)-min(d$time))
fits <- stepFlexmix(y ~ z${degree>=2?' + I(z^2)':''}${degree>=3?' + I(z^3)':''} | id,
       data=d,k=${k}L,nrep=${bound(o.starts,1,15,true)},model=FLXMRglm(family="gaussian"),
       control=list(iter.max=${bound(o.iter,40,1000,true)},minprior=.002,verbose=0),verbose=FALSE)
best <- if(inherits(fits,"stepFlexmix"))getModel(fits,"BIC") else fits
print(best);print(parameters(best))
probs <- posterior(best)
if(nrow(probs)==nrow(d))probs <- probs[!duplicated(d$id),,drop=FALSE]
stopifnot(nrow(probs)==length(unique(d$id)))
param <- parameters(best)
ll <- logLik(best)
save_csv(data.frame(k=ncol(probs),loglik=as.numeric(ll),df=attr(ll,"df"),bic_subject=-2*as.numeric(ll)+log(nrow(probs))*attr(ll,"df"),converged=as.integer(best@converged)),"flexfit.csv")
save_csv(data.frame(index=unique(as.integer(d$id)),probs),"posterior.csv")
save_csv(data.frame(term=rownames(param),param),"coefficients.csv")
print(sessionInfo())
`
 return {engine:'flexmix',script,read:['flexfit.csv','posterior.csv','coefficients.csv']}
}
export function asRows(bytes){
 return parseCSV(new TextDecoder().decode(bytes)).map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,(!v||v==='NA'||v==='NaN'||v==='Inf'||v==='-Inf')?null:Number.isFinite(+v)?+v:v])))
}
export async function runLongR(data,o,runner=runTemplate){
 const template=o.kind==='flex'?flexTemplate(data,o):semTemplate(data,o)
 const run=await runner(template.script,data.input,template.engine,{read:template.read,timeout:900000})
 const result={...template,text:run.text,files:run.files}
 for(const k of template.read)result[k.split('.')[0]]=asRows(run.files[k])
 if(result.fit)result.fit=result.fit[0]
 if(result.flexfit)result.flexfit=result.flexfit[0]
 return result
}
