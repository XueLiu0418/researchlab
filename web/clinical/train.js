/* Train-only preprocessing, model fitting and one shared internal test set. */
(function(global){
'use strict'
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)importScripts('scoring.js?v=e268544052fa96','methods.js?v=e268544052fa96','advanced.js?v=e268544052fa96','moe.js?v=e268544052fa96','tuning.js?v=e268544052fa96')
if(typeof module!=='undefined'&&module.exports&&typeof require==='function'){require('./scoring.js');require('./methods.js');require('./advanced.js');require('./moe.js');require('./tuning.js')}
const M=global.ClinicalMethods,S=global.ResearchScore
const missing=v=>v===undefined||/^(?:\s*|na|n\/a|null|nan|\?)$/i.test(String(v).trim())
const num=v=>!missing(v)&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(v)&&Number.isFinite(+v)
const id=/^(?:id|mrn|pid|patient|subject|name|email|phone|index|no\.?|序号|编号|样本号)$|[_\s-](?:id|mrn|pid|identifier)$|patient[_\s-]?(?:id|number|no)|病历号|住院号|身份证|患者号|患者id|姓名|电话|病人编号|地址|邮箱|姓名|手机/i
const late=/术后|出院|结局|转归|随访|死亡|住院天数|最终诊断|(^|[_-])(label|death|mortality|target|outcome|postop|discharge|followup|deceased|los)($|[_-])/i
const target=/outcome|label|death|mortality|target|event|diagnosis|disease|^y$|心脏病|结局|事件|死亡|阳性|患病/i
const yes=/^(1|yes|true|positive|event|death|是|阳性|死亡|患病|发生|有)$/i
const err=(zh,en)=>{throw Error(zh+' '+en)}
function parse(text){
 if(typeof text!=='string'||text.length>100*1024*1024)err('请选择不超过 100 MB 的 UTF-8 病例表。','Use a UTF-8 file up to 100 MB.')
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 const sep=text.split('\n',1)[0].includes('\t')?'\t':','
 let rows=[],cells=[],part='',quoted=false
 for(let j=0;j<=text.length;j++){
   const c=j===text.length?'\n':text[j]
   if(quoted){
     if(c==='"'){
       if(text[j+1]==='"'){part+='"';j++}else quoted=false
     }else part+=c
   }else if(c==='"'&&part==='')quoted=true
   else if(c===sep||c==='\n'){
     cells.push(part.trim());part=''
     if(cells.length>500)err('最多 500 列。','Use at most 500 columns.')
     if(c==='\n'){if(cells.some(x=>x!==''))rows.push(cells);cells=[]}
   }else part+=c
 }
 if(quoted||rows.length<21||rows.length>100001||(rows.length-1)*rows[0]?.length>5000000)err('请提供 20–100,000 条记录和完整表头，不超过 500 万格。','Provide 20–100,000 records plus a header, up to 5 million cells.')
 const names=rows.shift()
 if(names.length<2||names.some(s=>!s||s.length>80||/[\n\r\t]/.test(s))||new Set(names).size!==names.length||rows.some(r=>r.length!==names.length))err('请检查列名、列数和分隔符。','Check column names, widths and delimiters.')
 const cols=names.map((name,i)=>{
    const values=rows.map(r=>r[i]).filter(x=>!missing(x)),unique=[...new Set(values)]
    return {name,i,unique:unique.length,levels:unique.length===2?unique.sort():[],numeric:values.every(num),id:id.test(name),late:late.test(name),missing:rows.length-values.length}
 })
 const binary=cols.filter(c=>!c.id&&c.levels.length)
 if(!binary.length)err('需要两种非空取值的结局列。','A two-level outcome is required.')
 const outcome=binary.find(c=>/^(?:院内死亡|outcome|target|label|in_hospital_death)$/i.test(c.name))||[...binary].reverse().find(c=>target.test(c.name))||binary.at(-1)
 return {rows,cols,outcome:outcome.i,ident:cols.find(c=>c.id&&c.unique>1&&c.unique<rows.length-c.missing)?.i??cols.find(c=>c.id)?.i??-1,positive:outcome.levels.find(s=>yes.test(s))||outcome.levels[1]}
}
function partition(y,g,seed,ratio){
 let state=seed>>>0
 function rand(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
 function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 const counts=[y.length-y.reduce((a,b)=>a+b,0),y.reduce((a,b)=>a+b,0)]
 if(Math.min(...counts)<5)err('每类有效记录至少 5 条。','Each outcome requires at least five records.')
 const indices=y.map((v,i)=>i)
 if(!g||new Set(g).size===g.length){
   const test=[],train=[]
   for(let k=0;k<2;k++){
     const group=shuffle(indices.filter(i=>y[i]===k))
     const n=Math.max(1,Math.round(group.length*ratio))
     train.push(...group.slice(n));test.push(...group.slice(0,n))
   }
   return [train.sort((a,b)=>a-b),test.sort((a,b)=>a-b)]
 }
 const ids=[...new Set(g)]
 if(ids.length<4)err('独立患者数不足。','Too few independent participants.')
 let best=Infinity,choice
 for(let q=0;q<64;q++){
   const testIds=new Set(shuffle(ids.slice()).slice(0,Math.max(1,Math.round(ids.length*ratio))))
   const test=indices.filter(i=>testIds.has(g[i])),train=indices.filter(i=>!testIds.has(g[i]))
   const pos=test.reduce((a,i)=>a+y[i],0),neg=test.length-pos
   if(Math.min(pos,neg)<1||Math.min(counts[0]-neg,counts[1]-pos)<3)continue
   const loss=Math.abs(test.length/y.length-ratio)+Math.abs(pos/test.length-counts[1]/y.length)
   if(loss<best){best=loss;choice=[train,test]}
 }
 if(!choice)err('患者分组后无法保留两个类别。','No group-disjoint split retains both outcome classes.')
 return choice
}
function median(a){
 const v=a.slice().sort((x,y)=>x-y),j=Math.floor(a.length/2)
 return v.length%2?v[j]:(v[j-1]+v[j])/2
}
function optimize(X,y,mix,C){
 const n=X.length,p=X[0].length+1,lambda=1/(n*C),ridge=(1-mix)*lambda,lasso=mix*lambda
 let x=new Float64Array(p),z=x.slice(),prev=x.slice(),s=1,converged=false,iter=0
 const rate=y.reduce((a,b)=>a+b,0)/n
 x[0]=z[0]=Math.log(rate/(1-rate))
 const L=X.reduce((a,v)=>a+v.reduce((r,w)=>r+w*w,1),0)/n/4+ridge
 const grad=new Float64Array(p)
 for(iter=1;iter<=3600;iter++){
   grad.fill(0)
   for(let i=0;i<n;i++){
     const row=X[i]
     let a=z[0];for(let k=1;k<p;k++)a+=z[k]*row[k-1]
     const err=1/(1+Math.exp(-a))-y[i]
     grad[0]+=err
     for(let k=1;k<p;k++)grad[k]+=err*row[k-1]
   }
   let largest=0,drift=0
   for(let k=0;k<p;k++){
     prev[k]=x[k]
     const proposal=z[k]-(grad[k]/n+(k?ridge*z[k]:0))/L
     x[k]=k?Math.sign(proposal)*Math.max(0,Math.abs(proposal)-lasso/L):proposal
     largest=Math.max(largest,Math.abs(z[k]-x[k])*L)
     drift=Math.max(drift,Math.abs(x[k]-prev[k]))
   }
   if(largest<1e-7&&drift<2e-6){converged=true;break}
   const next=.5*(1+Math.sqrt(1+4*s*s))
   for(let k=0;k<p;k++)z[k]=x[k]+(s-1)/next*(x[k]-prev[k])
   s=next
   if(iter%140===0){z=x.slice();s=1}
 }
 if(!converged||!Array.from(x).every(Number.isFinite))err('未达到收敛条件，请检查尺度、降低 C 或减少变量。','No convergence. Verify scales, reduce C or select fewer features.')
 return {type:'linear',b:x[0],w:Array.from(x.slice(1)),link:'logit',iterations:iter}
}
function train(table,q){
 const {cols,rows}=table
 const picked=q.features
 if(!Array.isArray(picked)||picked.length<1||picked.length>60||new Set(picked).size!==picked.length||picked.some(i=>!cols[i]||i===q.outcome||i===q.ident||cols[i].id||cols[i].late))err('选择 1–60 个合规预测变量。','Choose 1–60 eligible predictors.')
 if(!cols[q.outcome]?.levels.includes(q.positive)||q.ident===q.outcome||![-1,...cols.map(c=>c.i)].includes(q.ident))err('复核结局和患者标识。','Check outcome and patient ID.')
 if(![...M.keys,'stack','deep','moe'].includes(q.key)||!Number.isInteger(q.seed)||q.seed<0||q.seed>2147483647||!(q.ratio>=.15&&q.ratio<=.4&&q.cut>0&&q.cut<1&&q.C>=.01&&q.C<=100))err('核对划分、阈值和正则化参数。','Check split, cut-off and regularization settings.')
 const use=rows.filter(r=>!missing(r[q.outcome]))
 const y=use.map(r=>Number(r[q.outcome]===q.positive))
 const g=q.ident<0?null:use.map(r=>r[q.ident])
 if(g&&g.some(missing))err('患者标识不得缺失。','Patient IDs cannot be missing.')
 for(const c of cols.filter(c=>c.id&&c.i!==q.ident&&c.unique>1)){
   if(g&&new Set(g).size===use.length&&c.unique<use.length-c.missing&&/(patient|subject|pid|患者|病人)/i.test(c.name))err('存在重复的患者标识，请核对分组。','Repeated participant IDs found. Check grouping.')
 }
 if(!g){
   for(const c of cols.filter(c=>c.id)){
     const vals=use.map(r=>r[c.i]).filter(v=>!missing(v))
     if(vals.length!==new Set(vals).size)err('发现重复编号，需设置患者分组。','Set the ID column for repeated individuals.')
   }
   if(new Set(use.map(r=>JSON.stringify(r))).size!==use.length)err('有重复记录，需去重或按人分组。','Resolve duplicates or group by patient.')
 }
 if(use.length<20||use.some(r=>picked.every(i=>missing(r[i]))))err('有效记录不足或有整行预测变量缺失。','Too few records or a row has no predictors.')
 const [train,test]=partition(y,g,q.seed,q.ratio)
 if(g){const a=new Set(train.map(i=>g[i]));if(test.some(i=>a.has(g[i])))throw Error('Group overlap')}
 function prepare(train,test){
 const features=picked.map(i=>{
   const name=cols[i].name,v=train.map(j=>use[j][i]).filter(x=>!missing(x))
   const levels=[...new Set(v)].sort()
   if(levels.length<2)err('开发集内缺失或恒定，请移除该变量。','Missing or constant development field: '+name)
   if(levels.length===2&&v.length===train.length&&new Set(train.map(j=>JSON.stringify([use[j][i],y[j]]))).size===2)err('变量与结局完全对应，需复查泄漏。','A field perfectly encodes the outcome: '+name)
   if(q.cats.includes(i)){
     if(levels.length>40||levels.length>.8*v.length||levels.some(s=>s.length>80))err('分类水平过多，请检查编号或自由文本。','Review high-cardinality fields: '+name)
     const count=new Map(levels.map(c=>[c,0]));v.forEach(x=>count.set(x,count.get(x)+1))
     const fill=levels.reduce((a,b)=>count.get(a)>=count.get(b)?a:b)
     return {name,type:'category',levels,fill,unit:''}
   }
   if(!train.every(j=>missing(use[j][i])||num(use[j][i])))err('数值列包含非数值，请检查类型。','Non-numeric value: '+name)
   const a=v.map(Number),fill=median(a),all=train.map(j=>missing(use[j][i])?fill:+use[j][i])
   const mean=all.reduce((a,b)=>a+b,0)/all.length
   const scale=Math.sqrt(all.reduce((a,b)=>a+(b-mean)**2,0)/all.length)
   if(!(scale>0&&Number.isFinite(scale)&&a.every(x=>Math.abs(x)<=1e12)))err('请复核数值范围。','Invalid numeric range: '+name)
   return {name,type:'number',unit:'',mean,scale,fill,lo:Math.min(...a),hi:Math.max(...a)}
 })
 const nEncoded=features.reduce((s,f)=>s+(f.levels?.length||1),0)
 if(nEncoded>100||nEncoded*train.length>2000000)err('训练集编码后最多 100 列、200 万格，请减少候选变量。','Training accepts at most 100 encoded columns and 2 million encoded cells.')
 let unknown=0
 function row(j){
   const vals=[]
   features.forEach((f,k)=>{
     const raw=use[j][picked[k]],x=missing(raw)?f.fill:raw
     if(f.type==='number'){if(!num(x))err('请核对数值格式。','Check numeric values.');vals.push((+x-f.mean)/f.scale)}
     else{
       if(!f.levels.includes(x))unknown++
       f.levels.forEach(z=>vals.push(Number(x===z)))
     }
   })
   return Float64Array.from(vals)
 }
 const X=train.map(row),labels=train.map(j=>y[j])
 // Rank original fields, not one-hot columns. Numeric fields use squared point-biserial
 // correlation and categorical fields use the between-group fraction of outcome variance.
 const eventRate=labels.reduce((a,b)=>a+b,0)/labels.length
 const vY=labels.length*eventRate*(1-eventRate)
 let offset=0
 const ranked=features.map((f,i)=>{
    const start=offset,width=f.levels?.length||1
    offset+=width
    let s=0
    for(let j=start;j<offset;j++){
      let a=0,b=0
      for(let k=0;k<X.length;k++){a+=X[k][j]*(labels[k]-eventRate);b+=X[k][j]**2}
      if(b)s+=a*a/b
    }
    return {i,start,width,score:Math.min(1,Math.max(0,s/vY))}
 }).sort((a,b)=>b.score-a.score||a.i-b.i)
 const topK=q.topK??0
 if(!Number.isInteger(topK)||topK<0||topK>features.length)err('请核对筛选数量。','Invalid number of predictors to retain.')
 const take=ranked.slice(0,topK||ranked.length).sort((a,b)=>a.i-b.i)
 const retained=take.map(r=>features[r.i]),indices=take.flatMap(r=>Array.from({length:r.width},(_,k)=>r.start+k))
 const trim=row=>Float64Array.from(indices,j=>row[j])
 const A=X.map(trim)
 const B=test.map(j=>trim(row(j)))
 return {A,B,retained,indices,labels,ranked,features,take,unknown,topK}
 }
 const tuning=q.tune?.enabled?global.ResearchTuning.search({train,y,g,prepare,optimize,partition},q):null
 const primary=tuning?global.ResearchTuning.apply(q,tuning.params):q
 const outer=prepare(train,test)
 const {A,B,retained,indices,labels,ranked,features,take,unknown,topK}=outer
 const ctx={train,y,g,outer,prepare,optimize,partition}
 const plan=q.plan||'one'
 if(!['one','core','linear','all'].includes(plan))throw Error('Invalid plan.')
 const candidates=[...new Set([q.key,...(plan==='core'?['logistic','lda','forest']:plan==='linear'?M.keys.slice(0,7):plan==='all'?M.keys:[])])]
 const results=[],failed=[]
 for(const key of candidates){
    try{
      const settings=key===q.key?primary:q
      const advanced=['stack','deep','moe'].includes(key)?global.ClinicalAdvanced[key](ctx,settings):null
      const model=advanced?advanced.model:M.fit(A,labels,key,settings,retained,optimize)
      const suffix=M.Ckeys.includes(key)?' · C = '+settings.C:''
      const [zh,en]=key==='moe'?['混合专家模型 · '+model.experts.length+' 位专家','MoE · '+model.experts.length+' experts']:key==='stack'?['折外堆叠 · '+model.keys.length+' 个基模型','OOF stack · '+model.keys.length+' bases']:key==='deep'?['深度网络 · '+advanced.audit.config.layers.join('–'),'DNN · '+advanced.audit.config.layers.join('–')]:M.labels[key]
      const spec={schema:'researchlab.calculator.v1',algorithm:'browser-'+key,method:zh+suffix,methodEN:en+suffix,target:cols[q.outcome].name,positive:q.positive,negative:cols[q.outcome].levels.find(x=>x!==q.positive),threshold:q.cut,features:retained,keep:indices.map((_,i)=>i),model,source:'browser',stats:{}}
      S.validate(spec)
      const predictions=test.map((j,k)=>({p:S.predictEncoded(model,B[k]),y:y[j]}))
      const m=M.metrics(predictions,q.cut)
      if(key==='moe'){
        const a=advanced.audit,rate=labels.reduce((s,n)=>s+n,0)/labels.length
        a.baseline={rate,brier:predictions.reduce((s,r)=>s+(r.y-rate)**2,0)/predictions.length}
        a.heldout={brier:m.brier,auc:m.auc,ap:m.ap}
        a.units={development:new Set(train.map(j=>g?g[j]:j)).size,test:new Set(test.map(j=>g?g[j]:j)).size,overlap:0}
        a.test.rows.forEach((r,i)=>{r.observed=predictions[i].y;r.index=i+1})
      }
      spec.stats={train:train.length,test:test.length,auc:m.auc,brier:m.brier,ap:m.ap}
      if(tuning&&key===q.key)spec.stats.tuning={metric:tuning.metric,strategy:tuning.strategy,folds:tuning.folds,trials:tuning.trials,score:tuning.score,params:tuning.params}
      results.push({key,spec,metrics:m,audit:advanced?.audit||null})
     }catch(ex){if((tuning||key==='moe')&&key===q.key)throw ex;failed.push({key,message:ex.message})}
 }
 if(!results.length)throw Error(failed[0].message)
 const spec=results[0].spec
 return {spec,review:{tuning,train:train.length,test:test.length,trainEvents:labels.reduce((a,b)=>a+b,0),testEvents:results[0].metrics.po,seed:q.seed,ratio:q.ratio,C:q.C,excluded:rows.length-use.length,grouped:!!g,trainGroups:g?new Set(train.map(i=>g[i])).size:train.length,testGroups:g?new Set(test.map(i=>g[i])).size:test.length,
 iterations:spec.model.iterations||null,unknown,requested:q.key,selected:results[0].key,topK,fields:ranked.map(r=>({name:features[r.i].name,score:r.score,kept:take.includes(r)})),results,failed}}
}
global.ResearchTrain={parse,train,partition,yes}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.onmessage=e=>{
 try{self.postMessage(train(e.data.table,e.data.params))}catch(err){self.postMessage({error:String(err.message)})}
}
})(typeof window==='undefined'?globalThis:window)
