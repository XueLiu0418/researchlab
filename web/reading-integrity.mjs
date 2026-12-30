import {previewHTML} from './reading-visual.mjs?v=4f315cf3fdc053'
// Compare an author's revision against the text captured with the figure.
// This reports lexical drift, not statistical validity or correctness.
import {h} from './labkit.mjs?v=4f315cf3fdc053'
import {locale} from './figure-reading.mjs?v=4f315cf3fdc053'
export const fields=['title','caption','read','conclusion','limit']
export const freezeOriginal=q=>Object.fromEntries(fields.map(k=>[k,String(q[k]??'')]))
const numbers=/[+\-−]?(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|(?:\d*\.)?\d+)(?:[eE][+\-−]?\d+)?(?:[ \u00a0]?[%％‰])?/gu
export function values(str){
 const out=[]
 for(const m of String(str||'').matchAll(numbers)){
   const norm=m[0].replace(/[−]/g,'-').replace(/[％]/g,'%').replace(/[,\s]/gu,'').replace(/(\.\d*?)0+(?=[%‰eE]|$)/,'$1').replace(/\.(?=[%‰eE]|$)/,'')
   out.push(norm)
 }
 return out
}
function diff(a,b){
 const bag=new Map()
 for(const v of b)bag.set(v,1+(bag.get(v)||0))
 return a.filter(v=>{
   const n=bag.get(v)||0
   if(n>0){bag.set(v,n-1);return false}
   return true
 })
}
export function inspect(q){
 const fieldsChanged=[],changed=[],before=q.original||null
 if(before)for(const key of fields)if(q[key]!==before[key]){
   fieldsChanged.push(key)
   const prev=values(before[key]),next=values(q[key])
   const added=diff(next,prev),removed=diff(prev,next)
   if(added.length||removed.length)changed.push({key,added,removed})
   else if(JSON.stringify(prev)!==JSON.stringify(next))changed.push({key,reordered:true,added,removed})
 }
 const flags=[]
 if(q.edited&&!before)flags.push('legacy')
 if(q.sim&&!/模拟|演示|simulat|illustrative/i.test(q.limit))flags.push('simulation')
 if(/证实.{0,8}因果|确定.{0,5}因果|必然导致|已经证明|完全等效|临床可直接|proves? (?:that|a causal)|guarantee(?:s|d)? |definitely causes|clinically deployable|exactly equivalent/i.test(q.conclusion||''))flags.push('claim')
 if(fields.some(k=>!q[k]?.trim()||/undefined|\bNaN\b|\[object Object\]|^—$/i.test(q[k])))flags.push('invalid')
 if(fields.some(k=>q[k]?.endsWith('…')))flags.push('cut')
 return {fieldsChanged,changed,flags,attention:!!(changed.length||flags.length)}
}
export function integrityPanel(q,lang){
 const t=locale(lang),a=inspect(q)
 const messages={
   legacy:t('早期修订缺少收录时的原文。','An older edit has no initial snapshot.'),
   simulation:t('请在边界中保留模拟数据说明。','Keep the simulation disclaimer in the limitations.'),
   claim:t('请复核结论中表示确定性、因果或可直接临床使用的措辞。','Review claims of certainty, causation or clinical readiness.'),
   invalid:t('有空段或异常占位符，请对照原图。','Check for empty text or an invalid placeholder.'),
   cut:t('检测到省略号，请确认原文完整。','An ellipsis may indicate truncated text.')
 }
 const labels=t(['图名','图注','图表解读','图表结论','适用边界'],['Title','Legend','Reading','Conclusion','Limitations'])
 const label=k=>labels[fields.indexOf(k)]
 const compact=a=>h(a.slice(0,24).join(' · '))+(a.length>24?' …':'')
 const changes=a.changed.map(z=>`<li><b>${label(z.key)}</b>　${z.reordered?t('数字顺序变更','Numbers reordered'):[z.removed.length?t('原有 ','Removed ')+compact(z.removed):'',z.added.length?t('新增 ','Added ')+compact(z.added):''].filter(Boolean).join('　→　')}</li>`)
 const history=q.original&&a.fieldsChanged.length?`<details class="bk-prior"><summary>${t('对照收录原文','Show text at capture')}</summary><dl>${a.fieldsChanged.map(k=>'<div><dt>'+label(k)+'</dt><dd>'+h(q.original[k])+'</dd></div>').join('')}</dl></details>`:''
 if(!q.edited&&!a.attention)return ''
 return `<section class="bk-check ${a.attention?'attention':''}"><b>${t('修订核查','Revision check')}</b>　${a.attention?t('请逐项核对','Review flagged items'):t('未检测到数字变化','No numeric edits found')}
 ${a.attention?`<ul>${changes.join('')}${a.flags.map(k=>'<li>'+messages[k]+'</li>').join('')}</ul>`:''}
 <small>${t('逐段比对数值、符号和顺序。编号也可能被标记，分组、单位和因果表述仍需回看原图与方法。','Compares numbers, signs and order by section. Labels can also trigger flags. Verify groups, units and interpretation against the figure and methods.')}</small>${history}</section>`
}
export function readingHTML(entries,title,lang='zh'){
 const t=locale(lang),doc=title||t('研究图表文字说明','Research figure descriptions')
 const names=t(['图注','图表解读','图表结论','适用边界'],['Legend','Reading','Conclusion','Limitations'])
 const label=(q,i)=>t('图 ','Figure ')+(i+1)+'　'+h(q.title)
 const items=entries.map((q,i)=>`<article id="r${i}" lang="${q.lang==='en'?'en':'zh'}"><h2>${label(q,i)}</h2>
 <p class="source">${h(q.source)} · ${q.sim?t('模拟','Simulation')+' · ':''}${q.reviewed?t('已标记复核','Marked as reviewed'):t('待复核','Pending review')}</p>
 ${previewHTML(q)}
 ${fields.slice(1).map((k,j)=>`<h3>${names[j]}</h3><p>${h(q[k])}</p>`).join('')}
 ${q.evidence?.length?`<table><caption>${t('收录时的核对值','Values at capture')}</caption><tbody>${q.evidence.map(row=>`<tr><th scope="row">${h(row[0])}</th><td>${row.slice(1).map(h).join(' · ')}</td></tr>`).join('')}</tbody></table>`:''}
 ${integrityPanel(q,lang)}
 <a href="#index">${t('回到图表目录','Back to contents')}</a></article>`)
 return `<!doctype html><html lang="${lang==='en'?'en':'zh'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${h(doc)}</title><style>.bk-preview{max-width:100%;height:auto;max-height:38rem;object-fit:contain;margin:1rem auto;display:block}body{color:#1d2c4b;max-width:46em;margin:auto;padding:1.4rem;font:1.05rem/1.7 Arial,"Microsoft YaHei",sans-serif;overflow-wrap:anywhere}h1,h2{line-height:1.35}a,h3{color:#203f87}h3,caption{font-size:1rem;margin:1em 0 0}p{margin:.18em 0 .9em;white-space:pre-wrap}a:focus,summary:focus{outline:3px solid #ab4800}article{border-top:2px solid #b9c7e3;margin:2em 0;padding-top:.5em}table{border-collapse:collapse;width:100%;margin-bottom:1.25em}caption,th{text-align:left}td,th{border:1px solid #c2cbdb;vertical-align:top;padding:.35em}.source{color:#485879}.bk-check{padding:1em;background:#f3f5fa;margin-bottom:1em}.attention{border-left:4px solid #9e4d23}.bk-check small{display:block}summary{cursor:pointer}dt{font-weight:bold}dd{margin:.35em 0 1em}@media print{a[href="#index"]{display:none}h2,h3{break-after:avoid}tr{break-inside:avoid}}</style></head>
 <body><main><h1>${h(doc)}</h1><p>ResearchLab　/　${t('文字说明由所选图表解读整理，投稿前请与原图核对。','Descriptions use the saved readings. Check against the source figures before submission.')}</p>
 <nav id="index" aria-labelledby="index-h"><h2 id="index-h">${t('图表目录','Contents')}</h2>
 <ol>${entries.map((q,i)=>`<li><a href="#r${i}">${label(q,i)}</a></li>`).join('')}</ol></nav>${items.join('')}</main></body></html>`
}
