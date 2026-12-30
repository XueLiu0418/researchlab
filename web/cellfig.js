import {h,t,table,zip,save,select,field,styleSheet,listenWhileMounted,useButtons,area} from './labkit.mjs?v=7fa4ffbeb7ab75'
import {control as b,flag,artButtons,optionsChanged,hint} from './analysis-plate.mjs?v=7fa4ffbeb7ab75'
import {chartStyle,chartView,artExtras} from './clinical-art-controls.mjs?v=7fa4ffbeb7ab75'
import {figureGuide} from './figure-reading.mjs?v=7fa4ffbeb7ab75'
import {openTable} from './sheet-in.mjs?v=7fa4ffbeb7ab75'
import {receive,sendTo,packageFigure} from './handoffs.mjs?v=7fa4ffbeb7ab75'
import {toCSV,need} from './bio-parse.mjs?v=7fa4ffbeb7ab75'
import {keys,title,isDistribution,isDensity,sample,parseCF,defaultCF,computeCF} from './cf-stats.mjs?v=7fa4ffbeb7ab75'
import {cellFigure} from './cf-art.mjs?v=7fa4ffbeb7ab75'
import {original,cfSample,ref,cfURL,cfKeys,importLocal,sourceCode} from './cf-adapter.mjs?v=7fa4ffbeb7ab75'
const sessions=new Map(),ui=(x,tags='')=>`<div class="lx-controls ${tags}">${x}</div>`
const initial=q=>[/横向|horizontal/,/误差折线|折线|lines? plot/,/散点|scatter/,/箱线|boxplot/,/半小提琴|half/,/小提琴|violin/,/山脊|ridge/,/直方|histogram/,/热图|heatmap/].map((re,i)=>re.test(q?.toLowerCase())?['horizontal','lines','scatter','box','half','violin','ridge','hist','heat'][i]:'').find(Boolean)||'bar'
const schema=(k)=>({
 bar:t('每行一次观测。同组多列分别计算均值和误差，不读取旧的 P 值。','One observation per row. Means and intervals use the selected columns. Prior P values are ignored.'),
 box:t('每行一个组名和数值。四分位数按线性插值计算。','Group and value per row. Quartiles use linear interpolation.'),
 lines:t('组名、时间或横坐标、数值和可选误差半宽。组内每个坐标对应一个值。','Group, time or x, value and optional half-width. Supply one value per x in each group.'),
 horizontal:t('每行一个类别和汇总值，可选误差半宽、颜色分组。','One item and summary per row. Optionally select half-widths and colour groups.'),
 scatter:t('每行一对数值，可按分类列分别拟合。两条轴均可使用 log₁₀。','One numeric pair per row. Fit by group and choose log₁₀ axes if appropriate.'),
 hist:t('输入原始值，或使用等距的分箱中心和频数。','Provide raw values, or equally spaced bin centres and counts.'),
 heat:t('选择行名和列名，或用“行名 / 列名”表示单元格。每个单元格只保留一个值。','Choose row and column fields, or encode a tile as Row / Column. Each tile needs one value.')
})[k]||t('每行一个组名和数值。密度曲线按组归一化，宽度不代表样本量。','One group and value per row. Each density is scaled separately, independent of group size.')
const pict=k=>{
 const ring=(x,y,r=1.45)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`
 const rect=(x,y,w,h,cl='#5369b4')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${cl}" fill-opacity=".28" stroke="${cl}" stroke-width="1"/>`
 const path=(d,c='currentColor',fill='none')=>`<path d="${d}" fill="${fill}" stroke="${c}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.45"/>`
 const n=(a,f)=>Array.from({length:a},(_,i)=>f(i)).join(''),co=i=>['#365ba6','#b66650','#7d5fa0'][i%3]
 const content=()=>{
 switch(k){
 case 'bar':return n(3,i=>{const x=5+i*13,y=[15,7,19][i];return rect(x,y,9,29-y,co(i))+path('M'+(x+4.5)+' '+(y+4)+'v-8m-3 0h6',co(i))+ring(x+2,y+2)+ring(x+7,y-2)})
 case 'horizontal':return n(3,i=>rect(5,5+i*9,[26,16,32][i],5,co(i))+path('M'+[27,17,33][i]+' '+(7.5+i*9)+'h8'))
 case 'lines':return path('M4 22l11-13 12 3 13-9')+path('M4 26l11-6 12 2 13-10','#b66650')+n(4,i=>ring([4,15,27,40][i],[22,9,12,3][i],2))
 case 'scatter':return path('M4 27L40 4')+n(14,i=>ring(5+(i*17)%35,26-(i*17%35)*.55+(i%5-2)*2.2))
 case 'box':return n(3,i=>{const x=7+i*12,y=[12,7,15][i];return rect(x,y,8,9,co(i))+path('M'+(x+4)+' '+(y-5)+'v5m0 9v5m-4-10h8',co(i))})
 case 'heat':return n(15,i=>rect(5+(i%5)*7,6+Math.floor(i/5)*7,5,5,co(i+Math.floor(i/5))))
 case 'hist':return n(8,i=>{const v=[3,8,17,25,20,23,10,5][i];return rect(4+4.6*i,29-v,3.7,v)})
 case 'ridge':return n(3,i=>path('M4 '+(13+i*8)+'c9 0 '+(7+i*4)+'-10 '+(13+i*4)+'-10S31 '+(13+i*8)+' 40 '+(13+i*8)+'Z',co(i),'#eceffc'))
 default:return n(2,i=>{const x=12+i*19;return path('M'+x+' 3c-1 8 -8 12 -7 17q0 6 7 10'+(k==='half'?'Z':'q10-6 6-13t-6-14Z'),co(i),'#eef1fc')+n(5,j=>ring(x+(j*3%5)-1+(k==='half'?4:0),9+j*4,1.15))})
 }
 }
 return `<svg width="44" height="33" viewBox="0 0 44 33" aria-hidden="true" fill="none">${content()}</svg>`
}
function fields(k,d,v){
 const cols=d.cols.map(s=>[s,s]),sel=(key,label,optional=false)=>select(key,label,optional?[['',t('不使用','None')],...cols]:cols,v[key]),check=(key,label)=>flag(key,label,v[key])
 let x=''
 if(k==='hist')x=check('freq',t('使用已分箱频数','Binned counts'))+sel('x',v.freq?t('分箱中心','Bin centre'):t('原始值','Raw values'))+(v.freq?sel('y',t('频数','Count')):field('bins',t('等宽区间数','Bin count'),v.bins,'type="number" min="3" max="150"'))
 else if(k==='heat')x=check('split',t('行名与列名以 / 分隔','Row / Column labels'))+sel('group',v.split?t('单元格','Cell'):t('行','Row'))+(v.split?'':sel('x',t('列','Column')))+sel('y',t('取值','Value'))+check('stepLabels',t('格内标数','Label tiles'))
 else{
   x+=sel('group',k==='horizontal'?t('条目','Item'):t('分组列','Group'),k!=='horizontal')
   if(['scatter','lines'].includes(k))x+=sel('x',t('横坐标','X axis'))
   if(k==='bar'){
     x+=`<div class="cf-check"><span>${t('数值列 · 最多 6 列','Values · up to 6')}</span><div>${d.cols.map(q=>`<label class="lx-check"><input type="checkbox" name="cols" value="${h(q)}" ${v.cols.includes(q)?'checked':''} />${h(q)}</label>`).join('')}</div></div>`
     x+=select('error',t('误差线','Error bars'),[['sem','SEM'],['sd','SD'],['ci',t('95% 置信区间 · t','95% confidence interval · t')],['none',t('仅均值','Mean only')]],v.error)
   }else x+=sel('y',t('数值列','Value'))
   if(['horizontal','lines'].includes(k))x+=sel('err',t('误差半宽','Error half-width'),true)
   if(k==='horizontal')x+=sel('color',t('颜色分组','Colour by'),true)
   if(k==='box')x+=select('whiskers',t('须线范围','Whiskers'),[['range',t('最小值至最大值','Full range')],['tukey','Tukey · 1.5 IQR']],v.whiskers)
   if(k==='scatter')x+=check('trend',t('分组回归线','Fitted lines'))+check('fitCI',t('均值 95% 区间','95% CI of mean'))+check('logx','X · log₁₀')+check('logy','Y · log₁₀')
   if(isDensity(k))x+=field('factor',t('带宽倍数','Bandwidth multiplier'),v.factor,'type="number" min=".2" max="4" step=".1"')
   if(isDistribution(k))x+=check('raw',k==='ridge'?t('显示原始值刻线','Rug marks'):t('叠加原始点','Overlay raw data'))
 }
 return x+`<details class="bf-fold"><summary>${t('坐标、标题与排序','Titles and order')}</summary><div>${field('title',t('图题','Figure title'),v.title,'maxlength="84"')}${field('xlabel',t('横轴','X label'),v.xlabel,'maxlength="60"')}${field('ylabel',t('纵轴或单位','Y label or unit'),v.ylabel,'maxlength="60"')}${k==='hist'?'':area('order',t('组名顺序，每行一个','Order, one per line'),v.order,4)}</div></details>`
}

function results(s,f){
 const {kind:k,model:r,v}=s
 const meta=f.summary.map(([name,num])=>`<div><small>${h(name)}</small><strong>${h(num)}</strong></div>`).join('')
 const colors=ui(field('view_primary',t('主色','Primary'),f.colors[0],'type="color"')+field('view_secondary',t('对照色','Accent'),f.colors[1],'type="color"')+b('defaultColors',t('恢复配色','Reset palette')),'cf-colors')
 return `<section class="bf-canvas" data-figure>
 <div class="bf-chart-head"><h2>${title(k)}</h2><small>183 mm　·　600 ppi</small></div>
 <div class="bf-summary">${meta}</div>${chartStyle(f,v)}${colors}
 <div class="bf-save">${b('svg','SVG ↓',true)}${b('png','PNG ↓')}${artExtras(f)}${b('gif','GIF ↓')}${b('archive',t('复绘包','Replay ZIP')+' ↓')}</div>
 ${chartView(f,v,figureGuide(f.reading.notes,f.reading.opts))}
 <div class="bf-link-row">${b('studio',t('编辑组图','Figure studio')+' →')}${b('poster',t('制作海报','Make poster')+' →')}${b('table',t('统计表 CSV','Statistics CSV')+' ↓')}${b('save',t('保存工程','Save project')+' ↓')}</div>
 <details class="cf-preview"><summary>${t('核对计算结果','Inspect estimates')}　·　${r.table.length-1}</summary>${table(r.table[0],r.table.slice(1,41).map(row=>row.map(x=>x==null?'—':typeof x==='number'?+x.toPrecision(6):x)))}</details>
 <p class="lx-note">${t('GIF 按组或分箱逐步展示同一次计算，最后一帧显示全图。复绘包和工程包含输入数据，分享前请复核。','The GIF reveals groups or bins from the same analysis and ends on the complete plot. Project files and replay archives contain the input table.')}</p></section>`
}
const paste=()=>`<details class="cf-paste"><summary>${t('粘贴表格或修改数据','Paste or edit data')}</summary><div>${area('pasted',t('带表头的 CSV 或制表符文本','Paste CSV or TSV with headers'),'',6,'spellcheck="false"')}${ui(b('drawText',t('使用此表绘制','Draw with this table'),true)+b('fill',t('载入当前表格','Load current table')))}</div></details>`
function plugin(k,p){
 if(!sourceCode(k))return `<section class="cf-import">${t('这是 ResearchLab 扩展图型，可直接在上方修改和导出。','This ResearchLab extension is available above with the same export options.')}</section>`
 return `<details class="cf-import" ${p?'open':''}><summary>Cell_Data_Fig　·　${sourceCode(k)}　${t('使用原插件复绘','Run the original template')}</summary>
 <div><p>${t('原模板按表格中的列顺序绘制，独立于本页的列映射和配色。请按模板表头准备数据。自行提供的显著性标注需有统计依据。','The original renderer reads the columns in file order, independently of the settings above. Follow its example header. Verify any supplied significance annotations.')}</p>
 <p>${t('首次运行只从 GitHub 请求固定版本的绘图函数或样例，数据不会发送过去。也可导入本机压缩包。仅校验通过的免费模板可运行。','The first request loads a pinned GitHub drawing function or example. Your data stay in this tab. Alternatively, import the local archive. Only verified free templates can run.')}</p>
 ${ui(b('original',t('复绘当前输入','Render current input'),true)+b('pluginDemo',t('读取原模板样表','Load plugin example'))+b('pluginFile',t('导入插件 ZIP','Import plugin ZIP'))+`<a href="${cfURL}" target="_blank" rel="noopener">GitHub ↗</a>`)}
 <small>${ref.slice(0,12)}　·　${t('独立 Python 计算线程','Isolated Python worker')}</small>
 ${p?`<div class="cf-upstream">${p.svg}</div>${ui(b('sourceSvg','SVG ↓')+b('sourcePng','PNG ↓')+b('sourcePdf','PDF ↓')+b('sourceStudio',t('在组图中编辑','Open in Figure studio')))}<small>SHA-256　${p.pin}</small>`:''}</div></details>`
}
function menu(k){
 return `<div class="cf-gallery" aria-label="${t('图型模板','Chart templates')}">${keys.map(j=>`<button data-act="pick" data-id="${j}" aria-pressed="${j===k}">${pict(j)}<span>${title(j)}<small>${sourceCode(j)||'ResearchLab'}${sessions.has(j)?'　•':''}</small></span></button>`).join('')}</div>`
}
export async function mount(main,ctx){
 styleSheet();styleSheet('biofig');styleSheet('clinical-art');styleSheet('cellfig')
 const el=document.createElement('div');el.className='lx bf-page cf-shell';el.setAttribute('translate','no');main.replaceChildren(el)
 const $=q=>el.querySelector(q),fieldOf=k=>$('[name="'+k+'"]')
 const input=receive('cellfig'),start=location.hash.split('/')[1]||input?.kind||initial(input?.question)
 let k=keys.includes(start)?start:'bar',s=null,fig=null,v=null,d=null,src=null,dirty=false,error='',upstream=null,file=null,version=0
 function showError(msg){
  error=msg||''
  const box=$('[data-fault]')
  if(box){box.textContent=error;box.hidden=!error}
  if(msg&&ctx.warn)ctx.warn(msg)
 }
 const guard=()=>{need(s&&fig&&!dirty,'请先应用当前表格和参数。','Apply the current table and settings first.');return fig}
 const base=()=>'ResearchLab-'+k+'-'+guard().lang
 const loadReady=a=>{s=a;k=a.kind;d=a.data;v={...a.v};src=a.input;fig=cellFigure(a);dirty=false;error='';sessions.set(k,a)}
 function evaluate(tableInput,options={},newFile=null){
   const parsed=parseCF(tableInput.text)
   src=tableInput;d=parsed;v={...defaultCF(k,d),...options};file=newFile;upstream=null;version++
   apply()
 }
 function apply(){
   try{loadReady(computeCF(k,src,v,d))}
   catch(e){dirty=true;s=fig=null;error=e.message}
   draw()
 }
 function pick(key,standard=false){
   if(!keys.includes(key))return
   const prev=src,wasCustom=prev&&!prev.demo&&!prev.sim,prevFile=file
   k=key;version++;upstream=null;file=null
   if(!standard&&wasCustom){evaluate(prev,{},prevFile);return}
   if(!standard&&sessions.has(key))loadReady(sessions.get(key))
   else loadReady(computeCF(key,sample(key)))
   draw()
 }
 const markDirty=()=>{
   dirty=true
   $('[data-dirty]')?.removeAttribute('hidden');el.classList.add('cf-dirty')
 }
 function figure(){
   $('[data-board]').innerHTML=fig?results(s,fig):`<section class="bf-canvas cf-empty"><h2>${t('检查数据列','Review your columns')}</h2><p>${h(schema(k))}</p>${table(d.cols.slice(0,14),d.rows.slice(0,8).map(r=>r.slice(0,14)))}</section>`
 }
 function draw(){
  if(!el.isConnected)return
  el.classList.toggle('cf-dirty',dirty)
  const name=src.label||t('导入数据','Imported data')
  el.innerHTML=`<div class="bf-top"><div><div class="bf-kicker">RESEARCHLAB　/　STATISTICAL FIGURES</div><h1>${t('科研统计绘图','Statistical figures')}</h1></div><div class="bf-actions"><a href="#biofig">${t('生信绘图','Bioinformatics')}</a><a href="#figstudio">${t('科研组图','Figure studio')}</a><a href="#reading">${t('图注集','Notebook')}</a><a href="#standards/cellfig">${t('投稿核查','Reporting')}</a></div></div>
  ${menu(k)}
  <div class="cf-tools"><div><strong>${h(name)}</strong>${src.sheet?' · '+h(src.sheet):''}<small>${d.rows.length} × ${d.cols.length}　·　${src.demo?t('公开示例','Public example'):src.sim?t('模板示意','Template demo'):t('当前表格','Your table')}</small></div>
  ${ui(b('open',t('导入表格','Open table')+' ↑',true)+b('demo',t('公开示例','Example'))+b('pattern',t('下载样表','Example CSV')+' ↓')+b('project',t('打开工程','Open project'))+b('unload',t('清空记录','Clear session')))}
  <input type="file" name="table" accept=".csv,.tsv,.txt,.xlsx" hidden><input type="file" name="project" accept=".json" hidden><input type="file" name="plugin" accept=".zip" hidden></div>
  ${src.sheets?.length>1&&file?select('sheet',t('选择工作表','Worksheet'),src.sheets.map(a=>[a,a]),src.sheet):''}
  ${src.formula?hint(t('使用表中保存的公式缓存。请先确认 Excel 已经重算。','Uses cached formula values. Verify the workbook was recalculated.'),true):''}
  ${paste()}<div class="lx-warning" data-fault role="alert" ${error?'':'hidden'}>${h(error)}</div>
  <div class="bf-work"><aside><div class="bf-form"><h2>${t('绘图参数','Plot settings')}</h2><p class="lx-note">${h(schema(k))}</p><div data-fields>${fields(k,d,v)}</div>
  <span data-dirty ${dirty?'':'hidden'}>${t('修改待应用','Changes pending')}</span>${ui(b('apply',t('应用并重绘','Apply and plot'),true)+b('reset',t('重置','Reset')))}
  <p class="lx-note">${t('支持 CSV、TSV、XLSX。切换图型沿用当前自有表格，没有合适字段时可重新指定。','CSV, TSV and XLSX. Changing plots reuses your table. Remap columns as needed.')}</p></div></aside><div data-board></div></div>
  <div data-original>${plugin(k,upstream)}</div>`
  figure()
 }
 async function runPlugin(){
    const id=++version,stage=k,text=src.text
    await ctx.work(t('执行原模板绘图函数','Running the original renderer'),async()=>{
      const p=await original(stage,text)
      if(id!==version||!el.isConnected)return
      upstream=p
      $('[data-original]').innerHTML=plugin(k,p)
      $('.cf-upstream')?.scrollIntoView?.({block:'nearest'})
    })
 }
 const nameRaw=()=>sourceCode(k)+'-Cell_Data_Fig'
 const proj=()=>{guard();return JSON.stringify({type:'ResearchLab.StatFigure',version:1,kind:k,input:{text:src.text,sim:!!src.sim,demo:!!src.demo,label:src.label,sheet:src.sheet,formula:!!src.formula},options:s.v})}
 const errors={warn:showError}
 useButtons(el,errors,{
  ...artButtons(ctx,guard,base,()=>src.label||'ResearchLab'),
  pick:x=>pick(x.dataset.id),
  demo:()=>pick(k,true),pattern:()=>save('ResearchLab-'+k+'.csv','\ufeff'+sample(k).text,'text/csv;charset=utf-8'),
  apply,reset:()=>evaluate(src,{},file),open:()=>fieldOf('table').click(),project:()=>fieldOf('project').click(),
  unload:()=>{sessions.clear();pick(k,true)},save:()=>save(base()+'.figure.json',proj(),'application/json'),
  drawText:()=>evaluate({text:fieldOf('pasted').value,label:t('粘贴的数据','Pasted data')}),fill:()=>fieldOf('pasted').value=src.text,
  table:()=>save(base()+'-statistics.csv',toCSV(s.model.table),'text/csv;charset=utf-8'),
  archive:()=>{const p=guard();save(base()+'.zip',zip({'plot.svg':p.svg,'data.csv':toCSV([d.cols,...d.rows]),'statistics.csv':toCSV(s.model.table),'reading.txt':p.text,'project.figure.json':proj(),'SOURCES.txt':p.refs.map(a=>a.join(' · ')).join('\n')}),'application/zip')},
  gif:()=>ctx.work(t('编码 GIF','Encoding GIF'),async()=>{
     const f=guard(),path=base()
     const {makeGIF}=await import('./cf-gif.mjs?v=7fa4ffbeb7ab75')
     save(path+'.gif',await makeGIF(f),'image/gif')
  }),
  pluginFile:()=>fieldOf('plugin').click(),original:runPlugin,
  pluginDemo:async()=>{const id=++version,text=await cfSample(k);if(id!==version)return;evaluate({text,sim:true,label:'Cell_Data_Fig · '+sourceCode(k)});if(fig)await runPlugin()},
  sourceSvg:()=>save(nameRaw()+'.svg',upstream.svg,'image/svg+xml'),
  sourceStudio:()=>sendTo('figstudio',{title:sourceCode(k),figures:[packageFigure(upstream.svg,title(k),nameRaw())]}),
  sourcePng:()=>renderRaw('png'),sourcePdf:()=>renderRaw('pdf'),
  defaultColors:()=>{guard();Object.assign(s.v,{primary:'',secondary:'',tone:'auto'});v={...s.v};fig=cellFigure(s);figure()}
 })
 async function renderRaw(format){
   const {renderFile}=await import('./figure-layout.mjs?v=7fa4ffbeb7ab75')
   const w=183,height=w*upstream.vb[3]/upstream.vb[2]
   const a=await renderFile({svg:upstream.svg,physical:{width_mm:w,height_mm:height,dpi:600,pixels:[Math.round(w*600/25.4)]}},format)
   save(nameRaw()+'.'+format,a)
 }
 el.oninput=e=>{if(e.target.closest('[data-fields]')){record(e.target);markDirty()}}
 function record(a){
   if(a.name==='cols')v.cols=[...el.querySelectorAll('input[name=cols]:checked')].map(q=>q.value)
   else if(Object.hasOwn(v,a.name))v[a.name]=a.type==='checkbox'?a.checked:a.value
 }
 el.onchange=async e=>{
   const a=e.target
   try{
    if(a.type==='file'||a.name==='sheet'){
      const chosen=a.name==='sheet'?file:a.files[0];if(!chosen)return
      const serial=++version
      if(a.type==='file')a.value=''
      if(a.name==='plugin'){
        need(chosen.size<170e6,'压缩包超过 170 MB。','Use a plugin ZIP below 170 MB.')
        await importLocal(new Uint8Array(await chosen.arrayBuffer()))
        const info=$('[data-original] small')
           if(info&&serial===version)info.textContent=t('已核验 8 个免费模板 · ','Verified 8 templates · ')+ref.slice(0,12)
      }else if(a.name==='project'){
        need(chosen.size<=44e6,'工程过大。','Project too large.')
        const p=JSON.parse(await chosen.text())
        if(serial!==version||!el.isConnected)return
        need(p?.version===1&&p.type==='ResearchLab.StatFigure'&&keys.includes(p.kind)&&typeof p.input?.text==='string','工程不匹配。','Unsupported project file.')
        const ref=sample(p.kind)
           const known=p.input.demo!==false&&p.input.text===ref.text&&p.input.label===ref.label&&!p.input.sim
           const cleanInput=known?ref:{text:p.input.text,label:String(p.input.label||'').slice(0,200),sheet:String(p.input.sheet||'').slice(0,100),formula:!!p.input.formula,sim:!!p.input.sim}
           const test=computeCF(p.kind,cleanInput,p.options)
        file=null;upstream=null;loadReady(test);draw()
      }else{
        const src=await openTable(chosen,a.name==='sheet'?a.value:undefined)
        if(serial===version&&el.isConnected)evaluate(src,{},chosen)
      }
    }else if(a.closest('[data-fields]')){
      record(a);markDirty()
      if(['freq','split'].includes(a.name))$('[data-fields]').innerHTML=fields(k,d,v)
    }else if(s&&optionsChanged(a,s.v)){
      if(a.name==='view_primary'||a.name==='view_secondary')s.v.tone='auto'
      Object.assign(v,{[a.name.slice(5)]:s.v[a.name.slice(5)],tone:s.v.tone})
      fig=cellFigure(s);figure()
    }
   }catch(err){showError(err.message)}
 }
 listenWhileMounted(el,()=>{if(s)fig=cellFigure(s);draw()})
 listenWhileMounted(el,()=>{if(s){fig=cellFigure(s);figure()}},'lab-palette')
 try{
  if(input?.file)evaluate(await openTable(input.file),{},input.file)
  else if(input?.input)evaluate(input.input,input.options)
  else pick(k)
 }catch(e){pick(k,true);showError(e.message)}
}


