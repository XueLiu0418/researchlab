import {t,parseCSV} from './labkit.mjs?v=8810d9f55925a3'
export function methods(){
 const x=t('变量 X','Variable X'),y=t('变量 Y','Variable Y'),pair=[x,y],group=[t('分组（0 或 1）','Group (0 or 1)'),y]
 const head=t('自变量 X','Predictor X')
 return {
    welch:[t('Welch 两独立样本 t 检验','Welch two-sample t test'),group,'print(t.test(Y ~ X, data=d, var.equal=FALSE))'],
    paired:[t('配对 t 检验','Paired t test'),pair,'print(t.test(d$Y, d$X, paired=TRUE))'],
    mann:[t('Wilcoxon 秩和检验','Wilcoxon rank-sum test'),group,'print(wilcox.test(Y ~ X, data=d, exact=FALSE, conf.int=TRUE))'],
    fisher:[t('Fisher 精确检验','Fisher exact test'),[group[0],t('事件（0 或 1）','Event (0 or 1)')],'m <- table(group=d$X,event=d$Y)\nprint(m)\nprint(fisher.test(m))'],
    pearson:[t('Pearson 相关','Pearson correlation'),pair,'print(cor.test(d$X,d$Y,method="pearson"))'],
    spearman:[t('Spearman 相关','Spearman correlation'),pair,'print(cor.test(d$X,d$Y,method="spearman",exact=FALSE))'],
    lm:[t('简单线性回归','Simple linear regression'),[head,y],'m <- lm(Y ~ X,data=d)\nprint(summary(m))\nprint(confint(m))'],
    glm:[t('二项 Logistic 回归','Binary logistic regression'),[head,t('结局 Y（0 或 1）','Outcome Y (0 or 1)')],`m <- glm(Y ~ X,data=d,family=binomial())
if (!m$converged || any(abs(coef(m))>30)) warning("Possible separation. Inspect the model before interpreting it.")
print(summary(m))
print(exp(cbind(OR=coef(m),confint.default(m))))`],
    eapc:[t('EAPC 对数线性趋势','EAPC log-linear trend'),[t('年份','Year'),t('率（大于 0）','Rate (>0)')],`m <- lm(log(Y) ~ X,data=d)
print(summary(m))
cat("Estimated annual percent change, % (95% CI)\\n")
print(100*expm1(c(EAPC=unname(coef(m)[2]), confint(m)[2,])))`],
    meta:[t('随机效应 Meta · RR','Random-effects meta-analysis · RR'),[t('试验组事件','Events A'),t('试验组总数','Total A'),t('对照组事件','Events B'),t('对照组总数','Total B')],`es <- metafor::escalc(measure="RR", ai=X,bi=Y-X,ci=Z,di=W-Z,add=0.5,to="only0",drop00=TRUE,data=d)
fit <- metafor::rma(yi, vi, data=es, method="REML", test="knha")
print(fit)
print(predict(fit,transf=exp))
if(fit$k>=3) print(metafor::leave1out(fit,transf=exp))`,'metafor'],
    iv:[t('随机效应 Meta · 效应量与方差','Random-effects meta-analysis · inverse variance'),['yi','vi'],`fit <- metafor::rma(yi=X,vi=Y,data=d,method="REML",test="knha")
print(fit)
print(predict(fit))`,'metafor'],
    limma:[t('limma · 已归一化 log₂ 表达','limma · normalised log₂ expression'),[],`f <- limma::lmFit(mat, design)
f <- limma::eBayes(f,trend=TRUE)
res <- limma::topTable(f,coef=2L,number=Inf,adjust.method="BH",sort.by="P")
cat("Contrast B - A    |    BH adjustment    |    first 30 rows\\n")
print(head(res,30))`,'limma'],
    edgeR:[t('edgeR · 原始计数','edgeR · raw counts'),[],`obj <- edgeR::DGEList(counts=mat,group=groups)
keep <- edgeR::filterByExpr(obj,design=design)
cat("Genes retained:",sum(keep),"of",length(keep),"\\n")
if(sum(keep)<3)stop("Too few features after filtering.")
obj <- obj[keep,,keep.lib.sizes=FALSE]
obj <- if ("normLibSizes" %in% getNamespaceExports("edgeR")) edgeR::normLibSizes(obj,method="TMM") else edgeR::calcNormFactors(obj,method="TMM")
obj <- edgeR::estimateDisp(obj,design)
fit <- edgeR::glmQLFit(obj,design)
test <- edgeR::glmQLFTest(fit,coef=2)
res <- edgeR::topTags(test,n=Inf,adjust.method="BH")$table
cat("Contrast B - A    |    BH adjustment    |    first 30 rows\\n")
print(head(res,30))`,'edgeR']
 }
}
export function example(method){
 if(method==='iv')return 'study,yi,vi\nA,-0.21,0.03\nB,-0.04,0.012\nC,0.12,0.056\nD,-0.41,0.025\nE,0.06,0.02'
 if(method==='eapc')return 'year,rate\n2016,78.0\n2017,76.2\n2018,75.8\n2019,74.1\n2020,75.0\n2021,73.2\n2022,72.8\n2023,71.1'
 if(method==='limma'||method==='edgeR'){
    const d=['id,A1,A2,A3,A4,B1,B2,B3,B4']
    let seed=87123
    for(let i=0;i<180;i++){
       const a=['F'+String(i+1).padStart(3,'0')]
       for(let j=0;j<8;j++){
           seed=seed*48271%2147483647
           const y=Math.round((25+i*0.67)*(0.55+0.95*seed/2147483647)*(j>3&&i<14?2.8:1))
           a.push(method==='limma'?Math.log2(y+1).toFixed(5):y)
       }
       d.push(a.join(','))
    }
    return d.join('\n')
 }
 return 'group,score,repeat,event\n0,2,4,0\n0,5,6,0\n0,6,4,1\n0,10,12,1\n0,4,4,0\n0,3,2,1\n0,7,10,0\n0,4,5,0\n1,8,8,1\n1,10,9,1\n1,6,7,0\n1,5,7,1\n1,11,12,1\n1,6,4,0\n1,8,9,1\n1,9,9,0'
}
const reject=(zh,en)=>{throw Error(t(zh,en))}
export function prepare(raw){
 if(raw.length>22000000)reject('文件应小于 22 MB。','Use a file below 22 MB.')
 const records=parseCSV(raw)
 if(records.length<2)reject('请至少提供 2 行数据。','Provide at least two rows.')
 const heads=Object.keys(records[0])
 if(!heads.length||heads.includes('')||heads.length>500||records.length*heads.length>2200000)reject('请检查列名。上限为 500 列和 220 万个单元格。','Check column names. The limits are 500 columns and 2.2 million cells.')
 return {records,heads}
}
function numeric(value){
 if(!value||/^(na|nan|null|n\/a|^\.)$/i.test(value))return null
 if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(value)||!Number.isFinite(+value))reject('请使用数值列，缺失值请留空或写 NA。','Use numeric columns. Leave missing values blank or use NA.')
 return +value
}
export function analysis(data,key,fields,groups=[]){
 const {records,heads}=data
 if(!Object.hasOwn(methods(),key))throw Error('Unsupported method')
 const [title,labels,body,engine='base']=methods()[key],matrix=labels.length===0
 const order=matrix?heads.filter((s,i)=>i&&['A','B'].includes(groups[i])):fields
 if(new Set(order).size!==order.length||order.some(s=>!heads.includes(s)))reject('请为每个变量选择不同的列。','Choose different columns for each variable.')
 const gc=order.map(s=>groups[heads.indexOf(s)])
 if(matrix&&(Math.min(...['A','B'].map(x=>gc.filter(y=>x===y).length))<2))reject('每组至少需要两个独立样本。','At least two independent samples per group are required.')
 if(matrix&&(!records.every(d=>d[heads[0]])||new Set(records.map(d=>d[heads[0]])).size!==records.length))reject('第一列需要唯一且非空的特征 ID。','The first column must contain unique nonempty feature IDs.')
 const rows=records.map(d=>order.map(s=>numeric(d[s]))).filter(row=>row.every(s=>s!==null))
 const omitted=records.length-rows.length
 if(matrix&&omitted)reject('矩阵存在缺失值。请核查后再分析。','Resolve missing values in the matrix first.')
 if(rows.length<(key==='meta'||key==='iv'?2:3))reject('完整数据不足。','Not enough complete observations.')
 const binary=i=>rows.every(r=>[0,1].includes(r[i]))&&new Set(rows.map(r=>r[i])).size===2
 if((['welch','mann','fisher'].includes(key)&&!binary(0))||(['fisher','glm'].includes(key)&&!binary(1)))reject('二分类列应包含 0 和 1 两类。','Binary columns must contain both 0 and 1.')
 if(key==='meta'&&rows.some(([a,b,c,d])=>b<=0||d<=0||a>b||c>d||[a,b,c,d].some(x=>x<0||!Number.isSafeInteger(x))))reject('请核对事件数和总数。','Check event counts and arm sizes.')
 if(key==='edgeR'&&rows.some(r=>r.some(x=>!Number.isSafeInteger(x)||x<0)))reject('edgeR 需要非负整数原始计数。','Use nonnegative integer counts for edgeR.')
 if((key==='iv'||key==='eapc')&&rows.some(r=>r[1]<=0))reject('方差和率必须为正。','Rates and variances must be positive.')
 if(key==='eapc'&&new Set(rows.map(r=>r[0])).size!==rows.length)reject('同一年份有重复记录，请先选定单个地区或组别。','Select one region or group first. Duplicate years are present.')
 const aliases=order.map((v,i)=>matrix?'s'+(i+1):'XYZW'[i])
 const header=matrix?`mat <- as.matrix(d)
rownames(mat) <- paste0('f',seq_len(nrow(mat)))
groups <- factor(c(${gc.map(x=>'"'+x+'"').join(',')}),levels=c("A","B"))
design <- model.matrix(~groups)`:''
 const script=`# ResearchLab. Numeric inputs and mapping are supplied separately.
d <- read.csv("input.csv",check.names=FALSE)
cat("Complete rows:",nrow(d)," | Omitted:",${omitted},"\\n")
${header}
${body}
${matrix?'write.csv(res,"all_results.csv",row.names=TRUE)':''}
`
 return {title,engine,script,csv:[aliases.join(','),...rows.map(r=>r.join(','))].join('\n')+'\n',n:rows.length,omitted,columns:aliases.map((v,i)=>[v,order[i],gc[i]||'']),ids:matrix?records.map((r,i)=>['f'+(i+1),r[heads[0]]]):[]}
}
