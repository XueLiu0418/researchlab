// A local review step. Only schema and counts are shown, never patient rows.
import {t,h,csv,save} from './labkit.mjs?v=e268544052fa96'
const btn=(a,label,cls='')=>`<button data-review="${a}" class="${cls}" type="button">${label}</button>`
const cancel=()=>Object.assign(Error(t('已取消导入，原始文件未修改。','Import cancelled. The file is unchanged.')),{name:'AbortError'})
export function progress(file,stop){
 const line=document.createElement('div');line.className='rs-busy';line.setAttribute('translate','no')
 line.innerHTML=`<span role="status">${t('正在本机读取表格…','Reading the table on this device…')}　${(file.size/1048576).toFixed(1)} MB</span>${btn('abort',t('取消','Cancel'))}`
 line.querySelector('button').onclick=()=>{stop(cancel());line.remove()}
 const node=document.querySelector('dialog[open]')||document.body
 node.append(line)
 return line
}
const reason=key=>({
 repeat:t('同名列','Duplicate'),direct:t('直接标识，已排除','Identifier excluded'),empty:t('空列','Empty'),blank:t('缺列名','No header'),spaces:t('格式整理','Normalised'),long:t('列名过长','Long header'),unsafe:t('特殊字符','Reserved name')
})[key]||''
const info=column=>[
 ...column.reasons.filter(k=>!(k==='blank'&&column.reasons.includes('empty'))).map(reason),
 column.formula?t('公式 ','Formulas ')+column.formula:'',
 column.zeroDate?t('日期为零 ','Zero dates ')+column.zeroDate:'',
 column.errors?t('错误 ','Errors ')+column.errors:'',
 column.unresolved?t('无结果 ','No cache ')+column.unresolved:'',
 column.addresses?.slice(0,5).join(' · ')||''
].filter(Boolean).join(' / ')
const primary=c=>c.reasons.some(k=>k!=='spaces')||c.errors||c.unresolved||c.zeroDate||c.formula
export function review(file,first,request){
 const d=document.createElement('dialog')
 d.setAttribute('translate','no');d.className='rs-sheet';d.setAttribute('aria-labelledby','rs-heading')
 document.body.appendChild(d)
 let plan=first,excluded,names,filter='',search='',busy=false,tab=0
 const $=s=>d.querySelector(s),all=s=>[...d.querySelectorAll(s)]
 return new Promise((resolve,reject)=>{
  const done=(result,e)=>{if(d.open)d.close();d.remove();if(e)reject(e);else resolve(result)}
  const fail=err=>{const m=$('.rs-error');m.hidden=!err;m.textContent=err?.message||''}
  const render=()=>{
   const p=plan
   names=Object.fromEntries(p.columns.map(c=>[c.index,c.name]))
   excluded=new Set(p.columns.filter(c=>c.skip).map(c=>c.index))
   const changed=p.columns.filter(c=>c.reasons.includes('repeat')).length
   const flagged=p.columns.filter(primary).length
   filter=flagged?'issue':'all';search='';tab=0
   const opt=(k,s,v)=>`<option value="${h(k)}" ${v===k?'selected':''}>${h(s)}</option>`
   d.innerHTML=`<div class="rs-top"><div><h2 id="rs-heading">${t('核对导入数据','Review import')}</h2><p>${h(file.name)} · ${t('本机读取，原表保持不变','On this device. The original is unchanged.')}</p></div>${btn('cancel',t('取消','Cancel'))}</div>
    <div class="rs-body">
    <div class="rs-settings">
      ${p.sheets?.length?`<label>${t('工作表','Sheet')}<select data-r="sheet">${p.sheets.map(q=>opt(q,q,p.sheet)).join('')}</select></label>`:''}
      ${p.empty?'':`<label>${t('首行表头位置','First header row')}<select data-r="head">${p.top.map((n,i)=>opt(i,t('第 '+n+' 行','Row '+n),p.header)).join('')}</select></label>
      <label>${t('表头层数','Header rows')}<select data-r="depth">${[1,2,3,4].map(k=>opt(k,k,p.depth)).join('')}</select></label>`}
    </div>
    ${p.empty?`<p class="rs-warn">${t('此页没有数据行，请切换工作表。','No data rows. Select a different worksheet.')}</p>`:`
    <div class="rs-summary"><strong>${p.rows.toLocaleString('en-US')} ${t('行','rows')} × ${p.columns.length} ${t('列','columns')}</strong>
    ${changed?`<span>${t('同名列 '+changed+' 个，按原列号区分','Duplicate fields '+changed+' · letter suffix added')}</span>`:''}
    ${p.columns.some(c=>c.direct)?`<span>${t('直接标识列已排除','Direct identifiers excluded')}</span>`:''}
    ${p.header>0?`<span>${t('表头上方 '+p.header+' 条非空行不参与分析','Ignoring '+p.header+' nonempty rows above the header')}</span>`:''}</div>
    <div class="rs-warn" data-warning ${!p.formula&&!p.errors&&!p.uneven&&!p.zeroDate?'hidden':''}>
     ${p.formula?`<p>${t('公式 '+p.formula+' 个，已保存结果 '+p.cached+' 个','Formulas '+p.formula+', with stored results '+p.cached)}${p.emptyResult?t('（含 '+p.emptyResult+' 个空字符串）',' (including '+p.emptyResult+' empty strings)'):''}${t('。不执行公式。','; formulas are never executed.')}${p.manual?t(' 此表为手动计算，请确认保存前已重算。',' Manual calculation is set. Verify recalculation before use.'):''}</p>`:''}
     ${p.errors||p.unresolved?`<p>${t('错误格 '+p.errors+' 个，未保存计算结果 '+p.unresolved+' 个。','Cell errors '+p.errors+', absent results '+p.unresolved+'. ')} ${h(p.issues?.slice(0,8).map(x=>x.cell).join(' · '))}${p.issues?.length>8?' …':''}</p>`:''}
     ${p.uneven?`<p>${t(p.uneven+' 行列数不一致，首处在第 '+p.firstBad+' 条。请核实分隔符。',p.uneven+' inconsistent records, first at '+p.firstBad+'. Verify the delimiter.')}</p>`:''}
     ${p.zeroDate?`<p>${t('有 '+p.zeroDate+' 个日期格的值为 0，按 00:00:00 显示，不推断具体日期。请核对这些格子是否表示缺失。','There are '+p.zeroDate+' date cells with a serial value of zero. Displayed as 00:00:00 without an inferred date. Check whether this means missing.')}</p><label><input type="checkbox" data-r="zeroMissing">${t('把日期格式的零值视为缺失','Treat date-formatted zero values as missing')}</label>`:''}
     ${p.formula?`<label data-check="saved"><input type="checkbox" data-r="cached">${t('我已核对表格，使用保存时的公式结果','I have verified the workbook. Use saved formula results.')}</label>`:''}
     ${p.errors||p.unresolved?`<label data-check="bad"><input type="checkbox" data-r="missing">${t('将错误或无结果的单元格标为缺失，保留所在行','Treat erroneous or uncached cells as missing and keep the rows.')}</label>`:''}
     ${p.uneven?`<label><input type="checkbox" data-r="pad">${t('按原列位置对齐，短行只在末尾补空格','Align by column and pad short rows at the end.')}</label>`:''}
    </div>
    <div class="rs-fields">
     <div class="rs-filter"><input data-r="query" type="search" placeholder="${t('查找列名或字母','Find column')}" aria-label="${t('查找列名','Find field')}">
     <select data-r="filter" aria-label="${t('筛选列','Filter fields')}">${opt('issue',t('需核对','Review')+' ('+flagged+')',filter)}${opt('all',t('全部列','All fields'),filter)}${opt('kept',t('已选','Selected'),filter)}${opt('skip',t('已排除','Excluded'),filter)}</select>
     ${btn('none',t('全不选','Clear all'))}${btn('all',t('全选','Select all'))}</div>
     <div class="rs-list"></div>
     <div class="rs-pager">${btn('prev','‹')}<span></span>${btn('next','›')}${btn('map',t('下载列名对照表','Download field map'))}</div>
    </div>`}
   </div><div class="rs-foot"><div class="rs-error" role="alert" hidden></div><div class="rs-tally"></div>${btn('use',t('确认导入','Import table'),'rs-primary')}</div>`
   updateList()
  }
  const check=key=>!!$('[data-r="'+key+'"]')?.checked
  const refresh=()=>{
    const kept=plan.columns.filter(c=>!excluded.has(c.index)),n=kept.length
    const saved=kept.some(c=>c.formula),bad=kept.some(c=>c.errors||c.unresolved)
    for(const [k,v]of [['saved',saved],['bad',bad]]){
       const e=$('[data-check="'+k+'"]');if(e)e.hidden=!v
    }
    const waiting=saved&&!check('cached')||bad&&!check('missing')||plan.uneven&&!check('pad')
    $('.rs-tally').textContent=t('将导入 '+n+' 列','Selected '+n+' fields')+(waiting?t(' · 请核对上方选项',' · Confirm options above'):'')
    $('[data-review=use]').disabled=!!(waiting||!n||busy)
  }
  const updateList=()=>{
    if(plan.empty){refresh();return}
    const data=plan.columns.filter(c=>(filter==='issue'?primary(c):filter==='kept'?!excluded.has(c.index):filter==='skip'?excluded.has(c.index):true)&&(!search||c.raw.toLowerCase().includes(search)||c.column.toLowerCase()===search||names[c.index].toLowerCase().includes(search)))
    const pages=Math.max(1,Math.ceil(data.length/12))
    tab=Math.max(0,Math.min(pages-1,tab))
    const rows=data.slice(tab*12,(tab+1)*12)
    $('.rs-list').innerHTML=rows.map(c=>`<div class="rs-row" data-excluded="${excluded.has(c.index)}">
      <label><input type="checkbox" data-pick="${c.index}" ${excluded.has(c.index)?'':'checked'} ${c.direct?'disabled':''}>${c.column}</label>
      <div><span title="${h(c.raw)}">${h(c.raw||t('空表头','Blank header'))}</span><small>${h(info(c))}</small></div>
      <input type="text" data-name="${c.index}" maxlength="80" aria-label="${c.column} ${t('导入名','Imported name')}" value="${h(names[c.index])}" ${excluded.has(c.index)?'disabled':''}>
    </div>`).join('')||`<p>${t('没有符合条件的列。','No matching columns.')}</p>`
    $('.rs-pager span').textContent=tab+1+' / '+pages
    $('[data-review=prev]').disabled=tab===0;$('[data-review=next]').disabled=tab===pages-1
    $('.rs-list').scrollTop=0;refresh()
  }
  const task=async fn=>{
   if(busy)return
   busy=true;fail();d.setAttribute('aria-busy','true');refresh()
   try{await fn()}catch(error){fail(error)}
   finally{busy=false;d.removeAttribute('aria-busy');if(d.isConnected)refresh()}
  }
  d.oncancel=ev=>{ev.preventDefault();done(null,cancel())}
  d.oninput=ev=>{
   const x=ev.target
   if(x.dataset.name!=null)names[x.dataset.name]=x.value
   if(x.dataset.r==='query'){search=x.value.trim().toLowerCase();tab=0;updateList()}
  }
  d.onchange=ev=>{
   const x=ev.target,k=x.dataset.r
   if(x.dataset.pick!=null){
     const id=+x.dataset.pick
     if(x.checked)excluded.delete(id);else excluded.add(id)
     const row=x.closest('.rs-row');row.dataset.excluded=String(!x.checked);row.querySelector('[data-name]').disabled=!x.checked
     refresh()
   }else if(['sheet','head','depth'].includes(k))task(async()=>{
      const args=k==='sheet'?{sheet:x.value}:{header:+$('[data-r=head]').value,depth:+$('[data-r=depth]').value}
      try{plan=await request('scan',args);render()}catch(err){
       if(k==='sheet'){
         plan={...plan,sheet:x.value,empty:true,columns:[],rows:0};render()
       }else x.value=k==='head'?plan.header:plan.depth
       throw err
      }
   })
   else if(k==='filter'){filter=x.value;tab=0;updateList()}
   else refresh()
  }
  d.onclick=ev=>{
   const a=ev.target.closest('[data-review]')?.dataset.review
   if(a==='cancel'){done(null,cancel());return}
   if(!a||busy)return
   if(a==='use')return task(async()=>{
     const result=await request('finish',{zeroMissing:check('zeroMissing'),cached:check('cached'),missing:check('missing'),pad:check('pad'),skip:[...excluded],names})
     done(result)
   })
   if(a==='map'){
     save('ResearchLab-fields.csv',csv(plan.columns.map(c=>({column:c.column,original:c.raw,selected:excluded.has(c.index)?'':names[c.index],note:info(c)}))),'text/csv')
     return
   }
   if(a==='all'||a==='none'){
      excluded=new Set(plan.columns.filter(c=>c.direct||a==='none'||c.reasons.includes('empty')).map(c=>c.index))
      filter='all';tab=0
   }
   if(a==='prev')tab--;if(a==='next')tab++
   updateList()
  }
  render();d.showModal()
 })
}
