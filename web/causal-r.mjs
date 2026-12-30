import {runTemplate} from './r-runtime.mjs?v=ec74853b0a8b68'
import {t,parseCSV} from './labkit.mjs?v=ec74853b0a8b68'
import {numberInRange as bound} from './causal-data.mjs?v=ec74853b0a8b68'
import {check} from './clinical-core.mjs?v=ec74853b0a8b68'

const choice=(v,list)=>{if(!list.includes(v))throw Error('Invalid model configuration');return v}
const prologue=o=>`options(digits=15, width=120)
set.seed(${bound(o.seed,1,2147483600,true)})
Sys.setenv(OMP_NUM_THREADS="1",R_FUTURE_PLAN="sequential")
d <- read.csv("input.csv", check.names=FALSE)
stopifnot(all(vapply(d, is.numeric, logical(1))), !anyNA(d))
save_csv <- function(x, file) write.csv(x,file,row.names=FALSE,na="")
`
const finish=`cat("\\n"); print(sessionInfo())
`
export function designR(d,o){
 const match=o.design==='match',target=match?'ATT':choice(o.target,['ATE','ATT','ATO'])
 const script=prologue(o)+`suppressPackageStartupMessages(library(cobalt))
x <- grep("^x[0-9]+$", names(d),value=TRUE)
form <- reformulate(x,response="w")
if(qr(model.matrix(form,d))$rank<length(x)+1L)stop("Collinear adjustment set. Remove redundant variables.")
`+(match?`suppressPackageStartupMessages(library(MatchIt))
m <- matchit(form,data=d,method="nearest",distance="glm",link="linear.logit",
             caliper=${bound(o.caliper,.01,2)},std.caliper=TRUE,ratio=1L,replace=FALSE,estimand="ATT",m.order="largest")
a <- m$weights
ps <- plogis(m$distance)
pair <- as.integer(m$subclass)
if(sum(a>0)<20) stop("Fewer than ten matched pairs. Review overlap and the caliper.")
diffs <- vapply(split(seq_len(nrow(d))[a>0], pair[a>0]),function(i) {
   stopifnot(length(i)==2L, sum(d$w[i])==1L)
   d$y[i[d$w[i]==1]] - d$y[i[d$w[i]==0]]
},numeric(1))
est <- mean(diffs); se <- sd(diffs)/sqrt(length(diffs)); cv <- qt(.975,length(diffs)-1)
print(summary(m,standardize=TRUE))
`:`suppressPackageStartupMessages(library(WeightIt))
m <- weightit(form,data=d,method="glm",estimand="${target}",keep.mparts=TRUE)
a <- m$weights
ps <- m$ps
pair <- rep(NA_integer_,nrow(d))
if(any(!is.finite(a))||any(ps<=0 | ps>=1))stop("Separation or non-finite weights. Review positivity.")
fit <- glm_weightit(y~w,data=d,weightit=m, family=gaussian(),vcov="asympt")
est <- unname(coef(fit)["w"]); se <- sqrt(vcov(fit)["w","w"]); cv <- qnorm(.975)
print(summary(m))
print(summary(fit))
`)+`stopifnot(is.finite(est), is.finite(se), is.finite(ps), min(ps)>0, max(ps)<1)
bal <- bal.tab(m,un=TRUE,binary="std",s.d.denom="pooled",thresholds=c(m=.1))
print(bal)
save_csv(data.frame(field=rownames(bal$Balance),bal$Balance),"balance.csv")
save_csv(data.frame(row=seq_along(ps),w=d$w,ps,weight=a,pair),"weights.csv")
save_csv(data.frame(value=est,se=se,lo=est-cv*se,hi=est+cv*se),"effect.csv")
`+finish
 return {script,engine:match?'MatchIt':'WeightIt',read:['effect.csv','weights.csv','balance.csv']}
}
export function doubleR(d,o){
 const plr=o.learner==='plr',algorithm=plr?'PLR':'IRM',score=plr?'partialling out':choice(o.dmlTarget,['ATE','ATTE'])
 const folds=bound(o.folds,2,8,true),eps=bound(o.clip,.001,.2),reps=bound(o.repeats,1,8,true)
 const script=prologue(o)+`suppressPackageStartupMessages(library(DoubleML))
suppressPackageStartupMessages(library(mlr3))
data.table::setDTthreads(1)
x <- grep("^x[0-9]+$",names(d),value=TRUE)
obj <- DoubleMLData$new(data.table::as.data.table(d), y_col="y", d_cols="w", x_cols=x)
treatment <- lrn("classif.log_reg",predict_type="prob")
outcome <- ${d.binary&&!plr?'lrn("classif.log_reg",predict_type="prob")':'lrn("regr.lm")'}
dml <- DoubleML${algorithm}$new(obj, ${plr?'ml_l':'ml_g'}=outcome, ml_m=treatment, n_folds=${folds}, n_rep=${reps},
                score="${score}"${plr?'':', trimming_rule="truncate",trimming_threshold='+eps})
dml$fit(store_predictions=TRUE)
print(dml)
est <- as.numeric(dml$coef)[1]; se <- as.numeric(dml$se)[1]
cv <- qnorm(.975)
ps <- dml$predictions$ml_m
stopifnot(length(ps)==nrow(d)*${reps},all(is.finite(ps)),is.finite(est),is.finite(se))
ps <- matrix(ps,nrow=nrow(d))
save_csv(data.frame(row=seq_len(nrow(d)),ps=rowMeans(ps),first=ps[,1]),"predictions.csv")
save_csv(data.frame(value=est,se=se,lo=est-cv*se,hi=est+cv*se),"effect.csv")
save_csv(data.frame(rep=seq_len(${reps}),value=as.numeric(dml$all_coef),se=as.numeric(dml$all_se)),"splits.csv")
`+finish
 return {script,engine:'DoubleML',read:['effect.csv','predictions.csv','splits.csv']}
}
export function trialR(d,o){
 const pp=choice(o.perProtocol,['ITT','PP'])==='PP'
 const h=bound(o.horizon,2,Math.min(50,d.long.maxVisit),true)
 const f=choice(o.timeForm,['linear','quadratic'])
 const terms=a=>a.length?'~ '+a.join(' + '):'~ 1',x=d.fields.slice(0,d.kx),all=d.fields
 if(all.some(v=>!/^[xz]\d+$/.test(v)))throw Error('Invalid column encoding')
 const tp=d.long.periods.length>1?'~ trial_period'+(f==='quadratic'&&d.long.periods.length>2?' + I(trial_period^2)':''):'~ 1'
 const fu='~ followup_time'+(f==='quadratic'&&d.long.maxVisit>2?' + I(followup_time^2)':'')
 const script=prologue(o)+`suppressPackageStartupMessages(library(TrialEmulation))
suppressPackageStartupMessages(library(data.table))
setDTthreads(1L)
compute <- function() {
 cache_dir <- tempfile("trial_cache_");dir.create(cache_dir)
 on.exit(unlink(cache_dir,recursive=TRUE),add=TRUE)
 item <- trial_sequence(estimand="${pp?'PP':'ITT'}") |>
   set_data(data=d,id="id",period="period",treatment="w",outcome="y",eligible="eligible")
${pp?` item <- set_switch_weight_model(item,numerator=~ 1,denominator=${terms(all)},
           model_fitter=stats_glm_logit(save_path=file.path(cache_dir,"switch")))
`:''}${d.long.drops?` item <- set_censor_weight_model(item,censor_event="censored",numerator=~ 1,
           denominator=${terms(all)},pool_models="both",
           model_fitter=stats_glm_logit(save_path=file.path(cache_dir,"drop")))
`:''}${d.long.drops||pp?' item <- calculate_weights(item)':''}
 item <- set_outcome_model(item,adjustment_terms=${terms(x)},
          followup_time_terms=${fu},trial_period_terms=${tp})
 item <- set_expansion_options(item,output=save_to_datatable(),chunk_size=500)
 item <- expand_trials(item)
 item <- load_expanded_data(item)
 raw <- data.table::copy(outcome_data(item))
 stopifnot(nrow(raw)>0,all(is.finite(raw$weight)),all(raw$weight>0))
 cutoff <- as.numeric(quantile(raw$weight,${bound(o.cap,.9,1)}))
 item <- fit_msm(item,weight_cols="weight",modify_weights=function(w) pmin(w,cutoff))
 analysis <- outcome_data(item)
 initial <- analysis[followup_time==0,]
 stopifnot(nrow(initial)>0L)
 fit <- item@outcome_model@fitted@model
 if(!isTRUE(fit$model$converged)||any(!is.finite(coef(fit$model)))) stop("Unstable pooled regression. Review follow-up, event support and collinearity.")
 print(summary(fit$model)$coefficients)
 print(table(initial$assigned_treatment))
 support <- raw[,.(records=.N,subjects=uniqueN(id),events=sum(outcome),effective=sum(pmin(weight,cutoff))^2/sum(pmin(weight,cutoff)^2)),by=.(followup_time,assigned_treatment)]
 setorder(support,followup_time,assigned_treatment)
 save_csv(support,"support.csv")
 avail <- tapply(support$records,support$followup_time,function(z)length(z)==2L&&min(z)>=3L)
 horizon <- min(${h}L,sum(cumprod(as.integer(avail))))
 if(horizon<2L)stop("Insufficient follow-up support in both arms.")
 pr <- predict(item,newdata=initial,predict_times=seq_len(horizon)-1L,type="survival",
               ci_type="sandwich",samples=${bound(o.simulations,100,1500,true)})
 a <- as.data.frame(pr$assigned_treatment_0); b <- as.data.frame(pr$assigned_treatment_1); delta <- as.data.frame(pr$difference)
 risk <- data.frame(period=seq_len(horizon),risk0=1-a[[2]],lo0=1-a[[4]],hi0=1-a[[3]],
               risk1=1-b[[2]],lo1=1-b[[4]],hi1=1-b[[3]],value=-delta[[2]],lo=-delta[[4]],hi=-delta[[3]])
 stopifnot(all(is.finite(as.matrix(risk))),max(abs(risk$value-(risk$risk1-risk$risk0)))<1e-6)
 save_csv(risk,"risk.csv")
 save_csv(data.frame(rows=nrow(raw),ids=uniqueN(raw$id),entries=nrow(initial),events=sum(raw$outcome),
          max=max(raw$weight),p99=as.numeric(quantile(raw$weight,.99)),cap=cutoff,
          truncated=sum(raw$weight>cutoff),sample_size=sum(pmin(raw$weight,cutoff))^2/sum(pmin(raw$weight,cutoff)^2)),"trials.csv")
 save_csv(data.frame(term=names(coef(fit$model)),logOR=coef(fit$model),se=sqrt(diag(fit$vcov))),"coefficients.csv")
 invisible(NULL)
}
compute()
`+finish
 return {script,engine:'TrialEmulation',read:['risk.csv','trials.csv','support.csv','coefficients.csv']}
}
export async function runR(template,input,runner=runTemplate){
 const {engine,read,script}=template
 if(engine==='MatchIt')await runner('invisible(NULL)','', 'WeightIt',{timeout:420000})
 const out=await runner(script,input,engine,{read,timeout:840000})
 return decodeR(template,out)
}
export function decodeR(template,out){
 const numbers=key=>parseCSV(new TextDecoder().decode(out.files[key+'.csv'])).map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,(!v||v==='NA')?null:Number.isFinite(+v)?+v:v])))
 const result={engine:template.engine,script:template.script,text:out.text,files:out.files}
 for(const key of template.read)result[key.split('.')[0]]=numbers(key.split('.')[0])
 if(result.effect){
  result.effect=result.effect[0]
  check(['value','se','lo','hi'].every(k=>Number.isFinite(result.effect[k])),'模型未产生有效的标准误，请检查数据及可比性。','The procedure did not yield a valid standard error. Review data and overlap.')
 }
 if(result.risk)result.effect=result.risk.at(-1)
 return result
}
