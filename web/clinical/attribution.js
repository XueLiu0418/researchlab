/* Local, grouped Shapley attribution of positive-class probability.
   The value of a coalition S is the mean of f(x_S, z_-S) over supplied reference records z.
   Joint categorical fields remain one player, including unused dummy levels. */
(function(global){
'use strict'
const S=global.ResearchScore,F=global.ResearchFigure
const assert=(valid,msg='无效输入 / Invalid input')=>{if(!valid)throw Error(msg)}
const sum=a=>a.reduce((s,x)=>s+x,0)
const fmt=(v,n=2)=>Number(v*100).toFixed(n)+'%'
const sign=(v,n=2)=>Math.abs(v*100)<.5*10**-n?(0).toFixed(n):(v>0?'+':'−')+Math.abs(v*100).toFixed(n)
function row(spec,q){
 assert(Array.isArray(q)&&q.length===spec.features.length)
 return spec.features.map((f,i)=>{
   const x=q[i],number=f.type==='number'
   const ok=x!=null&&String(x).trim()!==''&&(number?Number.isFinite(+x)&&+x>=f.lo&&+x<=f.hi:f.levels.includes(String(x)))
   assert(ok,'请核对范围、单位及编码 / Check field and coding: '+f.name)
   return number?Number(x):String(x)
 })
}
function rng(seed){
 let z=seed>>>0
 return ()=>{z=(Math.imul(1664525,z)+1013904223)>>>0;return z/4294967296}
}
const choose=(n,k)=>{let out=1;for(let i=1;i<=k;i++)out*=((n-i+1)/i);return out}
function* work(spec,values,reference,settings={}){
 S.validate(spec)
 const x=row(spec,values),n=x.length
 const grid=reference||[spec.features.map(a=>a.fill)]
 assert(Array.isArray(grid)&&grid.length>=1&&grid.length<=64,'请提供 1–64 行参照 / Supply 1–64 reference rows')
 const bg=grid.map(q=>row(spec,q))
 const active=bg.map(r=>x.map((d,i)=>r[i]===d?-1:i).filter(i=>i>=0))
 const cost=active.reduce((s,a)=>s+2**Math.min(a.length,26),0)
 const byEnumeration=cost<=8192&&settings.permutation!==true
 const seed=Number.isInteger(settings.seed)?settings.seed>>>0:11471
 const random=rng(seed),repeats=Math.max(4,Math.min(128,Number.isInteger(settings.repeats)?settings.repeats:Math.min(64,Math.floor(48000/(2*Math.max(1,sum(active.map(a=>a.length))))))))
 const chunks=byEnumeration?1:repeats
 const budget=byEnumeration?cost:sum(active.map(a=>a.length))*2*repeats
 const mean=Array(n).fill(0),squares=Array(n).fill(0),base=bg.map(z=>S.predict(spec,z))
 const fx=S.predict(spec,x),baseline=sum(base)/bg.length
 let at=0
 for(let round=0;round<chunks;round++){
   const phi=Array(n).fill(0)
   for(let r=0;r<bg.length;r++){
     const a=active[r],m=a.length,z=bg[r]
     if(m===0){if(byEnumeration)at++;continue}
     if(byEnumeration){
       const count=2**m,prob=new Float64Array(count),pop=new Uint8Array(count)
       const weights=a.map((_,k)=>1/(m*choose(m-1,k)))
       prob[0]=base[r];at++
       for(let k=1;k<count;k++){
         const v=z.slice()
         for(let j=0;j<m;j++)if(k&(1<<j))v[a[j]]=x[a[j]]
         prob[k]=k===count-1?fx:S.predict(spec,v)
         pop[k]=pop[k&(k-1)]+1
         if(++at%48===0)yield at/budget
       }
       for(let j=0;j<m;j++){
         const b=1<<j
         for(let k=0;k<count;k++)if(!(k&b))phi[a[j]]+=weights[pop[k]]*(prob[k+b]-prob[k])/bg.length
       }
     }else{
       const order=a.slice()
       for(let j=m-1;j>0;j--){const h=Math.floor(random()*(j+1));[order[j],order[h]]=[order[h],order[j]]}
       for(const seq of [order,order.slice().reverse()]){
         const v=z.slice()
         let old=base[r],k=0
         for(const j of seq){
           v[j]=x[j]
           const val=++k===m?fx:S.predict(spec,v)
           phi[j]+=(val-old)/(2*bg.length)
           old=val
           if(++at%48===0)yield at/budget
         }
       }
     }
   }
   phi.forEach((v,i)=>{
     const d=v-mean[i]
     mean[i]+=d/(round+1);squares[i]+=d*(v-mean[i])
   })
 }
 const error=Math.abs(baseline+sum(mean)-fx)
 assert(Number.isFinite(error)&&error<1e-8,'SHAP 加和校验未通过，请核对模型。 / SHAP reconstruction failed.')
 return {values:mean,data:x,base_values:baseline,probability:fx,referenceCount:bg.length,method:byEnumeration?'exact':'permutation',seed:byEnumeration?null:seed,
  active:Math.max(...active.map(a=>a.length)),evaluations:at,permutations:byEnumeration?0:2*chunks,
  mcse:byEnumeration?null:squares.map(s=>Math.sqrt(Math.max(0,s)/(chunks-1)/chunks)),
  error,feature_names:spec.features.map(f=>f.name),output:'positive_class_probability'}
}
function explain(...args){
 const it=work(...args)
 while(true){const a=it.next();if(a.done)return a.value}
}
async function explainAsync(spec,x,bg,settings={}){
 const it=work(spec,x,bg,settings)
 let last=Date.now()
 for(;;){
   if(settings.active&&!settings.active())return null
   const q=it.next()
   if(q.done)return q.value
   if(Date.now()-last>=19){
     settings.progress?.(q.value);await new Promise(ok=>setTimeout(ok,0));last=Date.now()
   }
 }
}
function csv(text){
 // Consume RFC-4180 quoted data, including escaped quotes and newlines.
 let current='',quoted=false,afterQuote=false,out=[],a=[]
 const add=()=>{a.push(current.trim());afterQuote=false;current=''}
 text=text.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n')
 const sep=text.split('\n')[0].includes('\t')?'\t':','
 assert(text.length<1e6,'参照表过大 / Reference table too large')
 for(let i=0;i<=text.length;i++){
   const c=i===text.length?'\n':text[i]
   if(quoted){
     if(c!=='"')current+=c
     else if(text[i+1]==='"'){current+='"';i++}
     else{quoted=false;afterQuote=true}
   }else if(c===sep||c==='\n'){
     add();if(c==='\n'){if(a.some(Boolean))out.push(a);a=[]}
   }else if(c==='"'&&!current&&!afterQuote)quoted=true
   else{assert(!afterQuote&&c!=='"','CSV 引号有误 / Check CSV quotes');current+=c}
 }
 assert(!quoted&&out.length>1&&out.length<=65,'参照 CSV 应有表头及 1–64 行数据 / Include headers and 1–64 rows')
 return out
}
function importRows(spec,text){
 const [keys,...data]=csv(text)
 assert(keys.length===spec.features.length&&new Set(keys).size===keys.length&&spec.features.every(f=>keys.includes(f.name)),'请仅提供规定的原始字段，请勿加入标识符 / Use only the exact predictor names, without identifiers')
 const pos=spec.features.map(k=>keys.indexOf(k.name))
 return data.map((a,j)=>{
   assert(a.length===pos.length,'CSV 第 '+(j+2)+' 行列数有误 / Invalid row length '+(j+2))
   try{return row(spec,pos.map(i=>a[i]))}catch(e){throw Error((j+2)+' · '+e.message)}
 })
}
const quoted=x=>'"'+(typeof x==='string'&&/^\s*[-+=@＝＋－＠\t\r]/.test(x)?"'":'')+String(x??'').replace(/"/g,'""')+'"'
function asCSV(rows){return '\ufeff'+rows.map(a=>a.map(quoted).join(',')).join('\r\n')}
const names=(spec,opt,i)=>F.label(spec.features[i],i,opt)
const unit=(spec,opt,i)=>F.unit(spec.features[i],i,opt)
const value=(spec,opt,i,v)=>[String(v),unit(spec,opt,i)].filter(Boolean).join(' ')
function shorten(text,max){
 let n=0,s=''
 for(const c of String(text)){n+=/[^\x20-\x7e]/.test(c)?1:/[ilrt1 ,.-]/.test(c)?.33:.61;if(n>max)return s+'…';s+=c}
 return s
}
function figure(spec,opt,ans,{mode='flow',show=10}={}){
 const {esc:e,cleanHex}=F,t=(a,b)=>opt.en?b:a
 const order=ans.values.map((v,i)=>({v,i})).sort((a,b)=>Math.abs(b.v)-Math.abs(a.v)||a.i-b.i)
 const count=Math.min(order.length,Math.max(3,show))
 const data=order.slice(0,count).map(({i,v})=>({i,v,label:names(spec,opt,i),val:value(spec,opt,i,ans.data[i])}))
 if(order.length>count)data.push({label:t('其余 '+(order.length-count)+' 项','Other '+(order.length-count)+' predictors'),v:sum(order.slice(count).map(d=>d.v)),val:''})
 const w=914,H=data.length*43+211
 const ink='#192935',gray='#566875',faint='#d3dbe1',neg=cleanHex(opt.axis,'#275b91'),pos=cleanHex(opt.accent,'#b24a35')
 const text=(x,y,s,a='start',c=ink,size=15,b=400)=>`<text x="${x}" y="${y}" text-anchor="${a}" font-size="${size}" fill="${c}" font-weight="${b}">${e(s)}</text>`
 const line=(x,y,x1,y1,c=faint,weight=1,dash='')=>`<line x1="${x}" x2="${x1}" y1="${y}" y2="${y1}" stroke="${c}" stroke-width="${weight}"${dash?' stroke-dasharray="'+dash+'"':''}/>`
 const L=265,R=772,top=100,btm=top+data.length*43
 const diff=mode==='impact'
 let cumulative=ans.base_values
 const entries=data.map(q=>{const a=cumulative;cumulative+=q.v;return {...q,from:diff?0:a,to:diff?q.v:cumulative}})
 const xs=entries.flatMap(d=>[d.from,d.to])
 const width=Math.max(.01,Math.max(...xs)-Math.min(...xs))
 const bound=Math.max(.01,...xs.map(Math.abs))*1.08
 const lo=diff?-bound:Math.min(...xs)-width*.06,hi=diff?bound:Math.max(...xs)+width*.06
 const X=q=>L+(R-L)*(q-lo)/(hi-lo)
 const from=X(diff?0:ans.base_values),final=X(diff?0:ans.probability)
 const title=diff?t('SHAP 贡献排序','SHAP effects by magnitude'):t('个体预测分解','Individual prediction decomposition')
 let a=text(16,29,title,'start',ink,19,650)+text(w-16,28,t('概率尺度   /   SHAP','SHAP   /   Probability scale'),'end',gray,14)
 a+=line(16,45,w-16,45,'#a1adba',1.15)+text(16,73,t('变量与输入值','Predictor and value'),'start',gray,14)+text(w-16,73,t('贡献（百分点）','Effect (pp)'),'end',gray,14)
 if(!diff)a+=text(from,73,t('参照 ','Reference  ')+fmt(ans.base_values),'middle',ink,15,600)+line(from,82,from,btm,gray,1.15,'4 4')
 else a+=text((L+R)/2,73,t('相对参照的贡献','Contribution relative to baseline'),'middle',gray,14)+line(X(0),81,X(0),btm,gray,1.3)
 for(const [i,d] of entries.entries()){
   const y=top+43*i+16,x1=X(d.from),x2=X(d.to),color=d.v>0?pos:d.v<0?neg:gray
   const span=Math.abs(x2-x1),dir=Math.sign(x2-x1),point=Math.min(6,span/2)
   const v=d.val?value(spec,opt,d.i,ans.data[d.i]):''
   a+=`<g><title>${e(d.label+'  '+v+'   '+sign(d.v,5)+' pp')}</title>`
   if(i>0)a+=line(16,y-22,L-18,y-22,'#e1e5eb',.8)+line(R+20,y-22,w-16,y-22,'#e1e5eb',.8)
   a+=text(16,y+(v?-2:5),shorten(d.label,15.1),'start',ink,14.8,550)
   if(v)a+=text(16,y+14,shorten(v,17),'start',gray,13)
   if(span<.65)a+=line(x2,y-5,x2,y+5,color,1.35)
   else if(diff)a+=line(x1,y,x2,y,color,2.6)+`<circle cx="${x2}" cy="${y}" r="4.6" fill="${color}"/>`
   else a+=`<path d="M${x1} ${y-9}H${x2-dir*point}L${x2} ${y}L${x2-dir*point} ${y+9}H${x1}Z" fill="${color}"/>`
   if(!diff&&i<data.length-1)a+=line(x2,y+10,x2,y+34,'#8b98a3',1.1,'3 3')
   a+=text(w-16,y+5,sign(d.v),'end',color,15,620)+'</g>'
 }
 const y=btm+7
 a+=line(L,y,R,y,ink,1)
 const labelCount=5
 for(let i=0;i<labelCount;i++){
   const m0=diff?-bound:Math.min(...xs),m1=diff?bound:Math.max(...xs)
   if(m1-m0<1e-10&&i!==2)continue
   const m=m0+(m1-m0)*i/(labelCount-1),xx=X(m)
   a+=line(xx,y,xx,y+5,ink,1)+text(xx,y+23,diff?sign(m,1):fmt(m,m1-m0<.04?3:1),'middle',gray,13.8)
 }
 if(!diff)a+=line(final,btm-23,final,y,ink,1.5)
 a+=line(16,H-61,w-16,H-61,'#a1adba',1.15)+text(16,H-31,t('参照概率','Reference')+'   '+fmt(ans.base_values),'start',gray,15)
 a+=text(w/2,H-31,t('合计变化','Total effect')+'   '+sign(ans.probability-ans.base_values)+' '+t('个百分点','pp'),'middle',ink,15)
 a+=text(w-16,H-31,t('当前预测','Prediction')+'   '+fmt(ans.probability),'end',ink,17,650)
 const desc=t('从参照概率出发，逐项累加贡献。方向依正负号判读。','Contributions sum from reference to prediction. Signs indicate direction.')
 return `<svg class="rl-figure" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${e(title)}" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" font-family="Arial,Microsoft YaHei UI,Helvetica,sans-serif"><title>${e(title)}</title><desc>${e(desc)}</desc><rect width="${w}" height="${H}" fill="white"/>${a}</svg>`
}
function resultsRows(ans){
 return [['feature','input','SHAP_probability','SHAP_percentage_points','MC_SE_probability','baseline','positive_probability','absolute_error','reference_n','method','permutations','seed'],...ans.values.map((q,i)=>[ans.feature_names[i],ans.data[i],q,q*100,ans.mcse?.[i]??'',ans.base_values,ans.probability,ans.error,ans.referenceCount,ans.method,ans.permutations,ans.seed??''])]
}
function scenario(spec){
 return spec.features.map((f,j)=>{
   if(f.type==='category'){
     const options=f.levels.filter(k=>k!==f.fill)
     return !options.length||j%3===0?f.fill:options[Math.floor(j/2)%options.length]
   }
   const amp=.16+(j%3)/25,away=j%3===1?f.lo:f.hi
   const val=f.fill+(away-f.fill)*amp
   return Number.isInteger(f.lo)&&Number.isInteger(f.hi)&&f.hi-f.lo>=7?Math.round(val):+val.toPrecision(4)
 })
}
function attach(root,spec,opt,values,refresh){
 const en=!!opt.en,t=(a,b)=>en?b:a,e=F.esc
 const get=q=>root.querySelector(q),C=global.ResearchCalculator
 const detail=document.createElement('details')
 detail.className='sh-explain'
 const items=[{spec,endpoint:opt.endpoint,horizon:opt.horizon,map:values.map((v,i)=>i)},...(global.ResearchLayouts?.checkPanel(spec,opt.panels)||[])]
 let next=0,external=null,mode='flow',count=10,ans=null,inputs=null,key='',hold=null,panelId=0,wasShap=false,oldLayout=null
 const current=()=>items[panelId].spec
 const config=()=>panelId===0?opt:{en,labels:items[panelId].map.map(i=>opt.labels?.[i]||{}),axis:opt.axis,accent:opt.accent}
 const profile=()=>inputs&&items[panelId].map.map(j=>inputs[j])
 const download=(data,type,name)=>global.ResearchCalculator.download(new Blob([data],{type}),'SHAP-'+name)
 const button=(k,name)=>`<button type="button" data-sh="${k}">${e(name)}</button>`
 detail.innerHTML=`<summary>${t('个体预测解释','Individual explanation')} <b>SHAP</b><small>${t('哪些变量影响了这次估计','What changed this prediction')}</small></summary>
 <section>
 <div class="sh-controls">
 ${items.length>1?`<label>${t('模型','Model')}<select data-sh-model>${items.map((a,i)=>`<option value="${i}">${i+1}. ${e([a.endpoint||F.trans(a.spec.target,en),a.horizon,en?a.spec.methodEN:a.spec.method].filter(Boolean).join(' · '))}</option>`).join('')}</select></label>`:''}
 <label>${t('参照','Reference')}<select data-sh-ref><option value="fill">${t('模型参考组合','Model defaults')}</option><option value="pin" disabled>${t('固定的输入','Pinned profile')}</option><option value="rows" disabled>${t('导入的参照行','Imported records')}</option></select></label>
 <label>${t('图形','Display')}<select data-sh-plot><option value="flow">${t('瀑布图','Waterfall')}</option><option value="impact">${t('有向贡献图','Signed effects')}</option></select></label>
 <label>${t('变量数','Show')}<select data-sh-n><option>5</option><option selected>10</option><option>20</option><option value="1000">${t('全部','All')}</option></select></label></div>
 <div class="sh-actions">${button('pin',t('用当前输入作参照','Pin current as reference'))}${button('ref',t('导入参照 CSV','Import reference CSV'))}${button('format',t('参照表模板','CSV template'))}${button('forget',t('移除参照数据','Remove reference data'))}<input data-sh-file type="file" accept=".csv,.tsv,text/csv" hidden></div>
 <p class="sh-msg" data-sh-msg role="status"></p>
 <p class="sh-error" data-sh-error role="alert" hidden></p>
 <div data-sh-results hidden>
 <div class="sh-diagram"></div>
 <div class="sh-actions">${button('svg','SVG')}${button('png','PNG · 600 dpi')}${button('csv',t('完整贡献 CSV','Contributions CSV'))}${button('zoom',t('放大','Expand'))}</div>
 <div data-sh-summary></div>
 <details class="sh-data"><summary>${t('完整数值与计算核对','Values and computation check')}</summary><div data-sh-table class="sc-scroll"></div><p data-sh-repro></p></details>
 </div>
 <details class="sh-method"><summary>${t('参照选择与解释边界','Reference choice and limitations')}</summary><p>${t('默认以模型的填充值组合作参照，其预测值不代表人群发生率。可以固定一份输入，或提供来自训练集或合适参照人群的 1–64 行去标识化特征。按原始变量分组替换，类别变量的所有编码一起变化。参照行只用于本次解释，不会打包进计算器。','Defaults describe a single profile, not population incidence. Pin a profile or provide 1–64 de-identified rows from training or an appropriate reference population. Each original predictor, including all its category indicators, is treated jointly. Background rows are session-only and are excluded from calculator exports.')}</p>
 <p>${t('在正类概率上计算插入式 SHAP，参照样本逐行等权。枚举开销超过 8,192 个组合时，使用可复现的正反排列。蒙特卡洛标准误只描述排列误差。相关特征的混合组合可能缺乏现实意义。贡献不表示干预效果、风险因素的因果作用或总体重要性。','Interventional SHAP on positive-class probability, equally weighting reference rows. Above 8,192 coalitions, paired forward/reverse permutations replace enumeration. Monte Carlo SE describes permutation noise only. Masking correlated features may create implausible profiles. Effects describe model behaviour, not causation, treatment benefit or population importance.')}</p>
 <p>${t('方法','Methods')} · <a href="https://papers.nips.cc/paper/7062-a-unified-approach-to-interpreting-model-predictions" rel="noreferrer" target="_blank">Lundberg &amp; Lee, NeurIPS 2017</a> · <a href="https://shap.readthedocs.io/en/stable/generated/shap.PermutationExplainer.html" rel="noreferrer" target="_blank">Permutation SHAP</a></p></details>
 </section>`
 get('.sc-paper').append(detail)
 const $=q=>detail.querySelector(q)
 const control=k=>$('[data-sh="'+k+'"]')
 const ref=$('[data-sh-ref]'),message=$('[data-sh-msg]'),results=$('[data-sh-results]'),err=$('[data-sh-error]')
 const error=ex=>{err.hidden=!ex;err.textContent=ex?.message||''}
 const invalidate=()=>{next++;key='';ans=null;results.hidden=true;$('.sh-diagram').replaceChildren();$('[data-sh-table]').replaceChildren();$('[data-sh-summary]').replaceChildren()}
 const redraw=()=>{
    if(!ans)return
    const a=ans,model=current(),opts=config()
    const svg=figure(model,opts,a,{mode,show:count})
    $('.sh-diagram').innerHTML=svg
    const idx=a.values.map((v,i)=>[i,v]).sort((p,q)=>Math.abs(q[1])-Math.abs(p[1]))[0][0]
    const msg=Math.max(...a.values.map(Math.abs))<1e-12?t('相对当前参照，各项贡献均为零。修改输入或更换参照后可比较。','No contribution differs from zero. Change the profile or reference to compare.'):t('绝对贡献最大的是 ','Largest absolute contribution from ')+names(model,opts,idx)+' ('+sign(a.values[idx])+' '+t('个百分点','pp')+')'
    const type=ref.value==='fill'?t('单一参考组合','Model defaults'):ref.value==='pin'?t('已固定的参照','Pinned profile'):a.referenceCount+t(' 行参照',' reference rows')
    const algo=a.method==='exact'?t('精确枚举','Exact enumeration'):a.permutations+t(' 次正反排列',' paired-direction draws')
    message.textContent=[type,algo,t('加和误差 ','Reconstruction error ')+a.error.toExponential(1)].join('  ·  ')
    const labels=t(['图注','图表解读','图表结论','边界'],['Caption','Reading','Finding','Limits'])
    const explanation=[(mode==='flow'?t('个体 SHAP 瀑布图','Single-profile SHAP waterfall'):t('单例 SHAP 贡献排序','Signed local SHAP effects'))+' · '+F.trans(model.positive,en)+' · '+type,t('正值提高预测概率，负值降低预测概率。','Positive values raise the prediction and negative values lower it.'),msg,t('贡献依赖参照，不代表因果效应。','Reference-dependent model effects, without causal interpretation.')]
    $('[data-sh-summary]').innerHTML=`<dl class="cv-reading">${explanation.map((v,j)=>`<div><dt>${labels[j]}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>`
    $('[data-sh-table]').innerHTML=`<table><thead><tr><th>${t('变量','Predictor')}</th><th>${t('当前值','Input')}</th><th>SHAP (pp)</th><th>MC SE (pp)</th></tr></thead><tbody>${a.values.map((z,i)=>`<tr><th>${e(names(model,opts,i))}</th><td>${e(value(model,opts,i,a.data[i]))}</td><td>${sign(z,4)}</td><td>${a.mcse?(a.mcse[i]*100).toFixed(4):'—'}</td></tr>`).join('')}</tbody></table>`
    $('[data-sh-repro]').textContent=[t('参照值 ','Base ')+fmt(a.base_values,5),t('预测 ','Output ')+fmt(a.probability,5),t('种子 ','Seed ')+(a.seed??'—'),t('组合数 ','Coalitions ')+a.evaluations,model.revision].filter(Boolean).join(' · ')
    results.hidden=false
    const saveOnly=(k,fn)=>control(k).onclick=()=>{if(ans===a)Promise.resolve(fn()).catch(error)}
    saveOnly('svg',()=>download(svg,'image/svg+xml;charset=utf-8',mode+'.svg'))
    saveOnly('png',async()=>{const png=await global.ResearchCalculator.bitmap(svg);if(ans===a)global.ResearchCalculator.download(png,'SHAP-'+mode+'.png')})
    saveOnly('csv',()=>download(asCSV(resultsRows(a)),'text/csv;charset=utf-8','contributions.csv'))
    saveOnly('zoom',()=>{get('[data-zoom]').innerHTML=svg;get('.sc-dialog h2').textContent='SHAP';get('.sc-dialog').showModal()})
 }
 async function run(){
   control('pin').disabled=!inputs
   control('forget').disabled=!external&&!hold
   if(!detail.open||!inputs){
     invalidate()
     message.textContent=t('请先填写并核对所有输入。','Complete and verify the inputs first.')
     return
   }
   const q=profile(),code=JSON.stringify([panelId,q,ref.value])
   if(key===code){redraw();return}
   invalidate();key=code;error(null)
   const turn=next
   const active=()=>turn===next&&root.contains(detail)&&detail.open
   message.textContent=t('正在计算贡献…','Estimating contributions…')
   try{
     const bg=ref.value==='rows'?external:ref.value==='pin'?[hold]:null
     const output=await explainAsync(current(),q,bg,{active,progress:f=>{message.textContent='SHAP · '+Math.round(100*f)+'%'}})
     if(!active()||!output)return
     ans=output;redraw()
   }catch(ex){if(active()){invalidate();message.textContent='';error(ex)}}
 }
 const forget=()=>{
   external=null;hold=null;ref.value='fill'
   ref.querySelector('[value="rows"]').disabled=true;ref.querySelector('[value="pin"]').disabled=true;invalidate();error(null)
 }
 control('forget').onclick=()=>{forget();run()}
 control('format').onclick=()=>download(asCSV([current().features.map(f=>f.name),current().features.map(f=>f.fill)]),'text/csv;charset=utf-8','background-template.csv')
 control('ref').onclick=()=>$('[data-sh-file]').click()
 $('[data-sh-file]').onchange=async ev=>{
    const file=ev.target.files[0],model=current(),at=panelId
    ev.target.value='';if(!file)return
    try{
      assert(file.size<1e6,'CSV < 1 MB')
      const rows=importRows(model,await file.text())
      if(model!==current()||at!==panelId)return
      external=rows;ref.querySelector('[value="rows"]').disabled=false
      ref.value='rows';invalidate();run()
    }catch(ex){error(ex)}
 }
 control('pin').onclick=()=>{
    if(!inputs)return
    try{hold=row(current(),profile())}catch(ex){error(ex);return}
    ref.querySelector('[value="pin"]').disabled=false;ref.value='pin';invalidate();run()
 }
 ref.onchange=run
 if($('[data-sh-model]'))$('[data-sh-model]').onchange=ev=>{panelId=Number(ev.target.value);forget();run()}
 $('[data-sh-n]').onchange=ev=>{count=Number(ev.target.value);redraw()}
 $('[data-sh-plot]').onchange=ev=>{mode=ev.target.value;redraw()}
 detail.ontoggle=run
 return {update(input,ok){
    inputs=ok?input.slice():null
    if(opt.layout!==oldLayout){
      oldLayout=opt.layout
      if(opt.layout==='shap')detail.open=true
      else if(wasShap)detail.open=false
      wasShap=opt.layout==='shap'
    }
    run()
 },clear(){inputs=null;forget()},get answer(){return ans},cancel:invalidate}
}
global.ResearchSHAP={explain,explainAsync,figure,row,importRows,resultsRows,scenario,attach}
})(typeof window==='undefined'?globalThis:window)
