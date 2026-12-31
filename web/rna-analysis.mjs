// The only interpolated inputs are validated enums, numbers and booleans.
// No user-supplied string, identifier, formula, file name or program is evaluated.
import {validate} from './rna-design.mjs?v=6c2d9b324fe704'
export const readFiles=['all_results','retained','sample_qc','correlation','pca','variance','pathways','enrichment','pathway_audit','heat','expression','concordance','gene_qc','mean_variance','loadings'].map(s=>s+'.csv').concat('session.txt')
export function program(o,alternate=false){
 validate(o)
 const engine=alternate?'deseq2':o.method
 if(o.mode!=='counts'&&engine==='deseq2')throw Error('DESeq2 requires counts')
 return `# ResearchLab · RNA-seq | run with Rscript --vanilla analysis.R from this folder
options(stringsAsFactors=FALSE, digits=15, scipen=0)
set.seed(2701)
suppressPackageStartupMessages(library(limma))
isCounts <- ${o.mode==='counts'?'TRUE':'FALSE'}
primary <- "${engine}"
cross <- ${o.mode==='counts'&&o.both?'TRUE':'FALSE'}
robust <- ${o.robust?'TRUE':'FALSE'}
intervalNull <- ${o.nullModel==='interval'?'TRUE':'FALSE'}
cutFC <- ${+o.fold}
cutFDR <- ${+o.alpha}
minSet <- ${+o.minSet}
maxSet <- ${+o.maxSet}
corMethod <- "${o.correlation}"
cameraRho <- 0.01
saveTable <- function(data, name) write.csv(data,paste0(name,".csv"),row.names=FALSE,quote=FALSE,na="")
raw <- read.csv("input.csv", check.names=FALSE, colClasses="numeric")
ids <- raw$id
X <- as.matrix(raw[,-1,drop=FALSE]); rownames(X) <- ids
rm(raw)
D <- as.matrix(read.csv("design.csv",check.names=FALSE,colClasses="numeric"))
rownames(D) <- colnames(X)
stopifnot(nrow(D)==ncol(X),all(is.finite(X)),all(is.finite(D)),qr(D)$rank==ncol(D),ncol(D)<nrow(D))
j <- ncol(D)
stopifnot(colnames(D)[j]=="contrast", all(D[,j] %in% 0:1), min(table(D[,j]))>=2L)
base <- D[,j]==0
if(isCounts){
 suppressPackageStartupMessages(library(edgeR))
 stopifnot(all(X>=0),all(X==floor(X)),all(colSums(X)>0))
 d0 <- DGEList(counts=X)
 keep <- filterByExpr(d0,design=D,min.count=${+o.filter},min.total.count=${+o.total}) & rowSums(X)>0
 if(sum(keep)<10) stop("Fewer than ten genes passed count filtering. Check units, group design and minimums.")
 d <- d0[keep,,keep.lib.sizes=FALSE]
 if(any(colSums(d$counts)==0)) stop("An empty library remains after filtering.")
 normFn <- if("normLibSizes" %in% getNamespaceExports("edgeR")) getExportedValue("edgeR","normLibSizes") else getExportedValue("edgeR","calcNormFactors")
 d <- normFn(d,method="TMM")
 normF <- d$samples$norm.factors
 libraryUsed <- d$samples$lib.size
 logE <- cpm(d,log=TRUE,prior.count=2)
 reads <- colSums(X); detected <- colSums(X>0)
 dominant <- apply(X,2,function(q) sum(head(sort(q,decreasing=TRUE),10))/sum(q))
 rm(d0)
} else {
 keep <- rowSums((X-rowMeans(X))^2)>1e-12
 if(sum(keep)<10)stop("Fewer than ten variable features.")
 logE <- X[keep,,drop=FALSE]
 reads <- libraryUsed <- dominant <- detected <- normF <- rep(NA_real_,ncol(X))
}
fid <- ids[keep]
N <- nrow(logE)
saveTable(data.frame(id=ids,retained=as.integer(keep),rowMean=rowMeans(X),nonzero=rowSums(X!=0)),"retained")
saveTable(data.frame(id=fid,logE,check.names=FALSE),"expression")
if(any(apply(logE,2,sd)<=1e-12))stop("A sample is constant after filtering.")
corAll <- cor(logE,method=corMethod)
if(any(!is.finite(corAll)))stop("Invalid sample correlations.")
saveTable(data.frame(sample=seq_len(ncol(X)),corAll),"correlation")
med <- apply(replace(corAll,row(corAll)==col(corAll),NA_real_),2,median,na.rm=TRUE)
qc <- data.frame(sample=seq_len(ncol(X)),group=D[,j],raw_library=reads,library_kept=libraryUsed,detected=detected,top10_fraction=dominant,TMM=normF,effective_library=libraryUsed*normF,median_log_expression=apply(logE,2,median),IQR=apply(logE,2,IQR),median_cor=med)
saveTable(qc,"sample_qc")
means <- rowMeans(logE)
vars <- rowSums((logE-means)^2)/(ncol(X)-1)
top <- head(order(-vars,fid)[order(-vars,fid) %in% which(vars>1e-12)],${+o.feat})
if(length(top)<2)stop("Two or more variable features are needed for PCA.")
pc <- prcomp(t(logE[top,,drop=FALSE]),center=TRUE,scale.=FALSE,rank.=min(10L,ncol(logE)-1L,length(top)))
eig <- pc$sdev^2/sum(pc$sdev^2)
saveTable(data.frame(pc=seq_along(eig),proportion=eig,cumulative=cumsum(eig),features=length(top)),"variance")
saveTable(data.frame(sample=seq_len(ncol(X)),pc$x),"pca")
saveTable(data.frame(id=fid[top],pc$rotation),"loadings")
qcbin <- ceiling(50*rank(means,ties.method="first")/N)
mv <- data.frame(mean=means,sd=sqrt(vars))
saveTable(aggregate(mv,list(bin=qcbin),median),"mean_variance")
fitTable <- function(fold,stat,p,ave,lo=NA_real_,hi=NA_real_){
 adj <- p.adjust(p,method="BH")
 selected <- is.finite(fold)&is.finite(adj)&adj<=cutFDR & abs(fold)>=cutFC & fold!=0
 data.frame(id=fid,log2FC=as.numeric(fold),mean_expression=as.numeric(ave),statistic=as.numeric(stat),p_value=as.numeric(p),FDR=as.numeric(adj),direction=ifelse(selected,sign(fold),0),ci_low=lo,ci_high=hi)
}
ed <- vo <- ds <- NULL
if(primary=="edgeR"||cross){
 # Modern edgeR QL. Keep all tested genes in original order for stable alignment.
 dg <- estimateDisp(d,design=D,robust=robust)
 qf <- glmQLFit(dg,design=D,robust=robust)
 qtest <- if(intervalNull) glmTreat(qf,coef=j,lfc=cutFC) else glmQLFTest(qf,coef=j)
 et <- qtest$table
 stopifnot(identical(rownames(et),rownames(logE)))
 ed <- fitTable(et$logFC,if("F" %in% names(et))et$F else rep(NA_real_,N),et$PValue,et$logCPM)
 cat("edgeR QL | common dispersion:",dg$common.dispersion,"| significant:",sum(ed$direction!=0),"\\n")
}
# Voom weights are kept for CAMERA even when edgeR is the primary analysis.
if(isCounts){
 v <- voom(d,design=D,plot=FALSE)
} else v <- logE
if(primary %in% c("voom","trend") || cross){
 fit <- lmFit(v,D)
 fit <- if(intervalNull) treat(fit,lfc=cutFC,trend=!isCounts,robust=robust) else eBayes(fit,trend=!isCounts,robust=robust)
 se <- sqrt(fit$s2.post)*fit$stdev.unscaled[,j]
 delta <- qt(.975,df=fit$df.total)*se
 y <- fit$coefficients[,j]
 vo <- fitTable(y,fit$t[,j],fit$p.value[,j],fit$Amean,y-delta,y+delta)
 cat("limma | significant:",sum(vo$direction!=0),"\\n")
}
if(primary=="deseq2"){
 # Same filtered universe. Size factors and dispersions estimated independently.
 if(!requireNamespace("DESeq2",quietly=TRUE)) stop("Install Bioconductor DESeq2 first")
 dds <- DESeq2::DESeqDataSetFromMatrix(countData=X[keep,,drop=FALSE],colData=data.frame(sample=colnames(X),row.names=colnames(X)),design=D)
 dds <- DESeq2::DESeq(dds,betaPrior=FALSE,quiet=TRUE,minReplicatesForReplace=Inf)
 res <- DESeq2::results(dds,name=DESeq2::resultsNames(dds)[j],lfcThreshold=if(intervalNull)cutFC else 0,altHypothesis="greaterAbs",independentFiltering=FALSE,alpha=cutFDR)
 stopifnot(identical(rownames(res),rownames(logE)))
 ds <- fitTable(res$log2FoldChange,res$stat,res$pvalue,log2(res$baseMean+1),res$log2FoldChange-1.96*res$lfcSE,res$log2FoldChange+1.96*res$lfcSE)
 cat("DESeq2 | significant:",sum(ds$direction!=0),"\\n")
}
main <- switch(primary,edgeR=ed,trend=vo,voom=vo,deseq2=ds)
df <- data.frame(id=fid,mean_ref=rowMeans(logE[,base,drop=FALSE]),mean_test=rowMeans(logE[,!base,drop=FALSE]),sd=sqrt(vars),n_nonzero=rowSums(X[keep,,drop=FALSE]!=0))
if(!is.null(ed)){
 df$tagwise_dispersion <- dg$tagwise.dispersion
 if(length(qf$var.post)==N)df$posterior_QL_dispersion <- qf$var.post
}
saveTable(df,"gene_qc")
if(cross){
 ind <- which(is.finite(vo$log2FC) & is.finite(ed$log2FC))
 both <- ed$direction!=0 & vo$direction!=0
 united <- sum(ed$direction!=0 | vo$direction!=0)
 agreement <- data.frame(Spearman=cor(ed$log2FC[ind],vo$log2FC[ind],method="spearman"),both=sum(both),same_direction=sum(both&ed$direction==vo$direction),union=united,jaccard=if(united)sum(both)/united else NA_real_,n=length(ind))
 for(nm in c("log2FC","FDR","direction","p_value")){
    main[[paste0("edgeR_",nm)]] <- ed[[nm]]
    main[[paste0("limma_",nm)]] <- vo[[nm]]
 }
 main$limma_L95 <- vo$ci_low
 main$limma_U95 <- vo$ci_high
 saveTable(agreement,"concordance")
} else saveTable(data.frame(n=0),"concordance")
ord <- order(main$FDR,main$p_value,-abs(main$log2FC),fid,na.last=TRUE)
saveTable(main[ord,],"all_results")
heat <- head(ord[is.finite(main$FDR[ord])&vars[ord]>1e-12],20L)
saveTable(data.frame(id=fid[heat],t(scale(t(logE[heat,,drop=FALSE])))),"heat")
# All retained features with an annotation form the ORA universe.
# CAMERA instead compares each set to the rest of the expression universe.
links <- read.csv("membership.csv",colClasses="integer")
m <- match(links$id,fid)
pool <- unique(m[!is.na(m) & is.finite(main$p_value[m])])
usable <- !is.na(m)
coll <- split(m[usable],links$set[usable])
sizes <- lengths(coll)
sets <- coll[sizes>=minSet & sizes<=maxSet & sizes<N]
aud <- data.frame(annotated=sum(usable),universe=length(pool),n_sets=length(sets),n_tested=N,n_mapped=length(coll),up=sum(main$direction[pool]==1),down=sum(main$direction[pool]==-1))
saveTable(aud,"pathway_audit")
empty <- data.frame(set=integer(),size=integer(),direction=integer(),p_value=double(),FDR=double())
if(length(sets)){
 cam <- camera(v,index=sets,design=D,contrast=j,inter.gene.cor=cameraRho,sort=FALSE)
 z <- data.frame(set=as.integer(rownames(cam)),size=cam$NGenes,direction=ifelse(cam$Direction=="Up",1,-1),p_value=cam$PValue,FDR=p.adjust(cam$PValue,"BH"))
 saveTable(z[order(z$FDR,z$p_value),],"pathways")
 # ORA tests both directions as one family, including sets with zero hits.
 bags <- lapply(sets,function(idx) idx[is.finite(main$p_value[idx])])
 bags <- bags[lengths(bags)>=minSet & lengths(bags)<=maxSet & lengths(bags)<length(pool)]
} else {
 saveTable(empty,"pathways");bags <- list()
}
if(length(bags)){
 enrich <- do.call(rbind,lapply(c(1L,-1L),function(side){
    size <- lengths(bags)
    K <- sum(main$direction[pool]==side)
    hits <- vapply(bags,function(idx) sum(main$direction[idx]==side),integer(1))
    expected <- K*size/length(pool)
    p <- phyper(hits-1L,size,length(pool)-size,K,lower.tail=FALSE)
    data.frame(set=as.integer(names(bags)),size=size,direction=side,hits=hits,selected=K,background=length(pool),expected=expected,enrichment=ifelse(expected>0,hits/expected,NA_real_),p_value=p)
 }))
 enrich$FDR <- p.adjust(enrich$p_value,method="BH")
 saveTable(enrich[order(enrich$FDR,enrich$p_value,-enrich$hits),],"enrichment")
} else saveTable(empty,"enrichment")
cat("Retained:",N,"of",length(ids),"| contrast column:",j,"| df:",nrow(D)-ncol(D),"\\n")
cat("Sets tested:",length(sets),"| annotated ORA background:",length(pool),"\\n")
writeLines(c(capture.output(sessionInfo()),"","Design columns",colnames(D),"Condition number",as.character(kappa(D,exact=TRUE))),"session.txt")
`
}
