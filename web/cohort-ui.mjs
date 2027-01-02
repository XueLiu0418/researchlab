import {t,h,items,styleSheet} from './labkit.mjs?v=e268544052fa96'
import {nav} from './cohort-data.mjs?v=e268544052fa96'
export const no=(v)=>v?' disabled':''
export const coord=(k,i)=>i==null?'':' data-row="'+i+'"'
export function picker(name,label,choices,value,attr=''){
 return `<select name="${h(name)}" aria-label="${h(label)}" title="${h(label)}" ${attr}>${items(choices,value)}</select>`
}
export const input=(name,label,value='',attr='')=>`<input name="${h(name)}" aria-label="${h(label)}" title="${h(label)}" value="${h(value)}" ${attr}>`
export const tick=(name,label,yes,attr='')=>input(name,label,'1','type="checkbox" '+(yes?' checked ':' ')+attr)
export const unitLabel=a=>a?.unit?' ('+a.unit+')':''
export const warning=txt=>txt?'<div role="alert" class="ch-warning">'+h(txt)+'</div>':''
export const metrics=rows=>'<div class="ch-metrics">'+rows.map(([n,x])=>'<div><small>'+h(n)+'</small><b>'+h(x)+'</b></div>').join('')+'</div>'
export const grid=(heads,raw,attr='')=>`<div class="ch-rail" ${attr}><table><thead><tr>${heads.map(v=>'<th scope="col">'+h(v)+'</th>').join('')}</tr></thead><tbody>${raw}</tbody></table></div>`
export const gridOf=(heads,rows)=>grid(heads,rows.map(a=>'<tr><th scope="row">'+h(a[0])+'</th>'+a.slice(1).map(v=>'<td>'+h(v)+'</td>').join('')+'</tr>').join(''))
export const section=(i,txt)=>`<h2><em>${i}</em>${h(txt)}</h2>`
export const intake=(key,src,extras='')=>{
 const cards=[
 ['load',t('导入去标识数据','Import de-identified data'),key==='baseline'?t('CSV、TSV 或 Excel，每人一行','CSV, TSV or Excel. One row per participant.'):t('可多选 CSV、TSV 或 Excel，每个中心一张表','Select CSV, TSV or Excel files. One table per site.'),'M6 21v5h20v-5M16 4v16m-7-9 7-7 7 7'],
 ['heart4',t('四中心心脏病数据','Four-site heart study'),t('UCI 公开数据 · 920 条 · 3 个国家','UCI public data · 920 records · 3 countries'),'M3 26h26M6 26V12h7v14M13 26V6h6v20M19 26V9h7v17M9 16v2m7-8v2m7 1v2'],
 ['multi3',t('跨国随访队列','Multinational follow-up'),t('模拟数据 · 360 人 · 3 套编码和单位','Simulation · 360 participants · 3 coding systems'),'M4 25V5m0 20h24M7 19l6-5 6 3 8-9M7 12l5-3 7 2 5-6']
 ]
 return `<div class="ch-sources">${cards.map(([k,a,b,path])=>`<button class="ch-load" type="button" data-act="${k}" aria-pressed="${src===k}"><svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><path d="${path}" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" fill="none"/></svg><span><b>${a}</b><small>${b}</small></span></button>`).join('')}</div>
 <input type="file" hidden data-import accept=".csv,.tsv,.txt,.xlsx" ${key==='baseline'?'':'multiple'}>
 <input type="file" hidden data-recipe accept=".json">
 <div class="ch-line">${extras}<small>${t('单表最多 25 万行、500 列、500 万格，文件不超过 100 MB。仅在本机处理。','Up to 250,000 rows, 500 fields, 5M cells and 100 MB per table. Processed on this device.')}</small></div>`
}
export function shell(main,ctx,key){
 styleSheet();styleSheet('clinical-art');styleSheet('cohort')
 const root=document.createElement('div')
 root.className='lx ch-work';root.setAttribute('translate','no')
 main.replaceChildren(root)
 const $=s=>root.querySelector(s)
 const heading=(prefix,title,desc)=>`${nav(key)}<div class="lx-head"><div><div class="lx-kicker">${h(prefix)}</div><h1>${h(title)}</h1><p>${h(desc)}</p></div></div>`
 const seek=sel=>$(sel)?.scrollIntoView?.({behavior:'instant',block:'start'})
 function keep(fn){
  const old=Array.from(root.querySelectorAll('.ch-rail,.bt-preview')).map(a=>[a.scrollLeft,a.scrollTop])
  const open=Array.from(root.querySelectorAll('details[id][open]')).map(d=>d.id)
  const active=root.contains(document.activeElement)?document.activeElement:null,name=active?.name,act=active?.dataset.act
  fn()
  for(const id of open){const q=$('#'+id);if(q)q.open=true}
  if(name||act){
   const match=Array.from(root.querySelectorAll('[name],[data-act]')).find(el=>name?el.name===name:el.dataset.act===act&&el.dataset.i===active.dataset.i)
   match?.focus?.({preventScroll:true})
  }
  Array.from(root.querySelectorAll('.ch-rail,.bt-preview')).forEach((el,i)=>{if(old[i]){el.scrollLeft=old[i][0];el.scrollTop=old[i][1]}})
 }
 const fail=e=>{if(root.isConnected)ctx.warn(e?.message||String(e))}
 return {root,$,heading,seek,keep,fail}
}
