import {poseRead} from './research-reading.mjs?v=6c2d9b324fe704'
import {researchPlots} from './plot-reading.mjs?v=6c2d9b324fe704'
let libPromise
function load3D(){
 if(!libPromise)libPromise=new Promise((resolve,reject)=>{
  const sc=document.createElement('script')
  sc.src='/researchlab/web/docking_3dmol.js'
  sc.onload=()=>resolve(window.$3Dmol||window['3Dmol'])
  sc.onerror=()=>reject(Error('三维组件载入失败。'))
  document.head.append(sc)
 })
 return libPromise
}
const xyz=a=>({x:a[0],y:a[1],z:a[2]})
const score=x=>x==null?'—':x.toFixed(2)+' kcal/mol'
const layouts={
 journal:{title:'期刊组图',size:'183 × 144 mm',ratio:'183 / 144',
  icon:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  tip:'a 受体与定位框　b 局部距离　c 近邻范德华球表面剖视　d 二维接触图'},
 map:{title:'二维接触图',size:'120 × 96 mm',ratio:'120 / 96',
  icon:'<path d="M7 9l5-3 5 3v6l-5 3-5-3zM4 6l3 3m10 6 3 3m0-12-3 3m-10 6-3 3"/><circle cx="3" cy="5" r="1.5"/><circle cx="21" cy="5" r="1.5"/><circle cx="3" cy="19" r="1.5"/><circle cx="21" cy="19" r="1.5"/>',
  tip:'二维图保留配体连接关系。标注数字取自三维坐标，平面线长不表示距离。'},
 distances:{title:'距离与评分',size:'183 × 120 mm',ratio:'183 / 120',
  icon:'<path d="M3 3v18h18M8 21v-8m5 8V7m5 14v-5"/><circle cx="8" cy="11" r="2"/><circle cx="13" cy="5" r="2"/><circle cx="18" cy="14" r="2"/>',
  tip:'比较各位点的最短重原子距离。仅当文件含 Vina 分数时才显示评分图。'}
}
const colors={protein_color:['受体','#306a91'],ligand_color:['配体碳','#eb7822'],contact_color:['接触线','#138374']}
const layoutButtons=Object.entries(layouts).map(([key,v])=>
 '<button type="button" data-layout="'+key+'" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24">'+v.icon+'</svg><span><b>'+v.title+'</b><small>'+v.size+'</small></span></button>').join('')
const swatches=Object.entries(colors).map(([k,[title,value]])=>
 '<label><input type="color" name="'+k+'" value="'+value+'">'+title+'</label>').join('')
export async function mount(main,ctx){
 const {api,e,ic,warn,download,work}=ctx
 main.innerHTML='<section class="dok"></section>'
 const root=main.firstChild,$=s=>root.querySelector(s)
 root.innerHTML=[
 '<div class="dk-bar"><div><h1>分子对接图</h1><small>查看已有蛋白质复合物或对接构象，核对原始分数和原子间距离。</small></div><div class="dk-row"><a class="btn" href="#dynamics">分子动力学轨迹</a><button id="dk-demo">共晶示例</button></div></div>',
 '<section class="dk-card"><form id="dk-files"><label>受体或复合物<input name="receptor" type="file" accept=".pdb,.pdbqt"></label>',
 '<label>已有配体构象（可选）<input type="file" name="ligand" accept=".pdb,.pdbqt"></label>',
 '<label>接触阈值 (Å)<input type="number" name="cutoff" min="2" max="6" step="any" required value="4"></label>',
 '<button type="submit" class="main">读取结构</button></form>',
 '<small>支持 PDB 和 PDBQT，单文件最多 12 MB。使用已有 Vina 输出时请同时选择受体。仅供非病原、非毒素的常规结构研究，不运行对接或评分。</small></section>',
 '<div role="status" id="dk-status"></div>',
 '<div id="dk-content" hidden><section class="dk-card"><div class="dk-bar"><div><h2 id="dk-title"></h2><small id="dk-info"></small></div><div class="dk-row">',
 '<label>配体<select id="dk-site"></select></label><label>构象<select id="dk-pose"></select></label>',
 '<a id="dk-original" href="/api/docking/sample" download>下载 3HS4 '+ic('down')+'</a></div></div>',
 '<div id="dk-notes"></div>',
 '<div class="dk-bar dk-tools"><div class="dk-layouts" role="group" aria-label="论文图版式">'+layoutButtons+'</div>',
 '<div class="dk-views dk-row" role="group" aria-label="三维交互"><small>三维交互</small><button data-mode="full">整体结构</button><button data-mode="pocket">口袋放大</button></div></div>',
 '<div class="dk-grid"><section class="dk-left">',
 '<div class="dk-bar dk-controls"><div id="dk-colors" class="dk-row">'+swatches+'<button class="text" id="dk-default">恢复配色</button></div>',
 '<button id="dk-enlarge" disabled>放大查看</button><button id="dk-reset" hidden>重置视角</button></div>',
 '<div id="dk-stage"><div id="dk-view" hidden></div><img id="dk-pic" alt="结构与距离图" hidden>',
 '<div id="dk-loading" role="status" hidden><span></span><button id="dk-retry" hidden>重新绘制</button></div></div>',
 '<small id="dk-tip"></small>',
 '<div class="dk-download"><div class="dk-bar"><strong id="dk-export-title"></strong><small>下载固定视角的当前图版</small></div>',
 '<div class="dk-row"><button data-out="png">PNG 300 dpi</button><button data-out="pdf">PDF</button><button data-out="svg">SVG</button><button class="main" data-out="zip">'+ic('down')+' 图包与 PyMOL 脚本</button></div></div>',
 '</section><section class="dk-right"><div class="dk-bar"><h3>重原子几何接触</h3><button class="text" id="dk-clear">恢复自动</button></div>',
 '<div class="dk-bar dk-count"><div><span id="dk-source"></span> <b id="dk-total"></b></div><small>最多 8 个</small></div>',
 '<small>勾选位点改变图中标注。未勾选时自动取最近 8 个，期刊局部图取前 5 个。</small>',
 '<div class="dk-scroll" id="dk-contacts"></div>',
 '<small>点击位点名称可在口袋中聚焦。每个残基或离子仅列最近原子对，距离不能单独证明氢键或亲和力。</small>',
 '</section></div></section>',
 '<section class="dk-card" id="dk-scores" hidden><h3>文件报告的 Vina 分数</h3><div id="dk-plot"></div>',
 '<small>按文件顺序显示已有分数，缺失值不绘制。模型分数不能直接当作实验结合自由能。</small></section></div>',
 '<dialog id="dk-zoom"><div class="dk-bar"><strong id="dk-zoom-title"></strong><div class="dk-row"><button id="dk-zoom-fit" aria-pressed="true">适应窗口</button><button id="dk-zoom-real" aria-pressed="false">原始大小</button><button class="main" id="dk-close">关闭</button></div></div>',
 '<div class="dk-zoom-area"><img alt="结构与距离图"></div></dialog>',
 '<section class="dk-card dk-sources"><h3>期刊图例与方法参考</h3><small>这些文献提供结构图的表达思路。当前图由所选坐标独立计算和绘制。</small>',
 '<div class="dk-row"><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12219748/#Fig10" target="_blank" rel="noreferrer">乙酰唑胺 · 图 10</a>',
 '<a href="https://www.nature.com/articles/s41598-026-64175-7" target="_blank" rel="noreferrer">Scientific Reports</a>',
 '<a href="https://doi.org/10.1038/s42003-020-01155-1" target="_blank" rel="noreferrer">Communications Biology</a>',
 '<a href="https://doi.org/10.1021/ci200227u" target="_blank" rel="noreferrer">LigPlot+</a></div></section>',
 '<details class="dk-card"><summary>示例来源、绘图方法与使用限制</summary>',
 '<p>示例为人碳酸酐酶 II 与乙酰唑胺的 1.10 Å X 射线共晶结构。默认显示链 A 的 AZM 701，另有两个表面配体。该结构不含计算对接分数。</p>',
 '<p>采用受体的首个模型，保留非氢原子、常见金属离子和空白、A 或 1 号替代构象，排除水和其他小分子。距离按同一坐标系中的欧氏距离计算。几何接触未分配氢键或其他作用类型。</p>',
 '<p>只有内置 3HS4 示例的二维配体图使用 RCSB 化学组分字典中的键级。上传文件仅依元素与原子间距推定连接，不判断键级。近邻范德华球剖视展示几何形状，不表示静电势。</p>',
 '<p>三维交互使用本地 3Dmol.js。勾选顺序决定图中标注的先后。切换构象或重新读取后恢复自动选择。下载的图版使用固定视角，与当前三维旋转角度独立。</p>',
 '<p>图包包含当前构象的显示坐标、距离表、分数表以及用于显示的 PyMOL 脚本。脚本不会在工作台内执行。</p>',
 '<div class="dk-row"><a href="https://www.rcsb.org/structure/3HS4" target="_blank" rel="noreferrer">RCSB PDB 3HS4</a><a href="https://doi.org/10.1107/S1744309109036665" target="_blank" rel="noreferrer">原始研究</a><a href="https://github.com/3dmol/3Dmol.js" target="_blank" rel="noreferrer">3Dmol.js</a></div></details>'
 ].join('')
 let viewer=null,d=null,selected='static',layout='journal',seq=0,serial=0,active=null,lib=null
 let chosen=[],highlight=-1,wait=0,visible='',last=null
 const cache=new Map(),form=$('#dk-files'),pic=$('#dk-pic'),zoom=$('#dk-zoom')
 const palette=()=>Object.fromEntries(Object.keys(colors).map(k=>[k,$('#dk-colors [name="'+k+'"]').value]))
 const shown=()=>chosen.length?chosen:d.contacts.slice(0,8).map((_,i)=>i)
 const selectedSites=()=>shown().map(i=>d.contacts[i])
 function dataForCurrent(figure=false){
  const fd=new FormData()
  for(const [k,v] of active.entries())fd.set(k,v)
  if(figure){
   fd.set('layout',layout)
   fd.set('focus',chosen.join(','))
   for(const [k,v] of Object.entries(palette()))fd.set(k,v)
  }
  return fd
 }
 function dispose(){
  clearTimeout(wait)
  if(zoom.open)zoom.close()
  $('#dk-zoom img').removeAttribute('src')
  pic.removeAttribute('src')
  for(const u of cache.values())URL.revokeObjectURL(u)
  cache.clear();visible=''
 }
 function loading(label,error=false){
  const box=$('#dk-loading')
  box.hidden=!label
  box.querySelector('span').textContent=label
  box.classList.toggle('dk-error',error)
  $('#dk-retry').hidden=!error
  $('#dk-stage').setAttribute('aria-busy',String(!!label&&!error))
 }
 function setMode(mode){
  selected=mode
  const stat=mode==='static'
  const info=layouts[layout]
  root.querySelectorAll('[data-layout]').forEach(b=>b.setAttribute('aria-pressed',String(stat&&layout===b.dataset.layout)))
  root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.mode)))
  $('#dk-view').hidden=stat
  $('#dk-stage').classList.toggle('dk-live',!stat)
  $('#dk-stage').style.aspectRatio=stat?info.ratio:''
  pic.hidden=true
  $('#dk-reset').hidden=stat
  $('#dk-enlarge').hidden=!stat
  $('#dk-enlarge').disabled=true
  $('#dk-tip').textContent=stat?info.tip:'拖动旋转，滚轮缩放。虚线表示几何距离。'
  $('#dk-export-title').innerHTML='<span>'+info.title+'</span> · '+info.size
  loading('')
 }
 async function staticView(fallback=false){
  const stamp=++serial
  setMode('static')
  const key=JSON.stringify([layout,chosen,palette()])
  const fd=dataForCurrent(true)
  try{
   if(!cache.has(key)){
    loading('正在绘制论文图…')
    fd.set('format','png')
    // Only keep the newest request when controls change mid-render.
    if(last)await last.catch(()=>{})
    if(serial!==stamp||!root.isConnected)return
    const request=api('docking/figure',fd,true)
    last=request
    const blob=await request
    if(last===request)last=null
    if(serial!==stamp||!root.isConnected)return
    if(cache.size>=3){
     const first=cache.keys().next().value
     URL.revokeObjectURL(cache.get(first));cache.delete(first)
    }
    cache.set(key,URL.createObjectURL(blob))
   }
   visible=cache.get(key)
   pic.src=visible
   pic.alt=layouts[layout].title
   pic.hidden=false
   loading('')
   $('#dk-enlarge').disabled=false
   if(fallback)$('#dk-tip').textContent='本机三维渲染不可用，已切换为论文图预览。'
  }catch(ex){
   if(serial!==stamp||!root.isConnected)return
   last=null;loading(ex.message,true)
  }
 }
 async function show(mode,focus=-1){
  if(!d)return
  clearTimeout(wait)
  poseRead($('#dk-stage'),d,selectedSites())
  highlight=focus
  if(mode==='static')return staticView()
  const current=++serial
  setMode(mode)
  loading('正在载入三维视图…')
  try{
   lib=lib||await load3D()
   if(current!==serial||!root.isConnected)return
   if(!viewer)viewer=lib.createViewer($('#dk-view'),{backgroundColor:'white',antialias:true,orthographic:true})
   viewer.clear()
   const rec=viewer.addModel(d.receptor_pdb,'pdb'),lig=viewer.addModel(d.ligand_pdb,'pdb')
   const local=mode==='pocket', ink=palette()
   rec.setStyle({},local?{}:{cartoon:{color:ink.protein_color,style:'oval',opacity:.94}})
   rec.setStyle({hetflag:true},{sphere:{radius:.45,color:'#8655b2'}})
   const radius=local ? .2 : .24, scale=local ? .16 : .23
   lig.setStyle({},{stick:{radius},sphere:{scale}})
   lig.setStyle({elem:'C'},{stick:{radius,color:ink.ligand_color},sphere:{scale,color:ink.ligand_color}})
   if(local){
    const first=focus>=0?[d.contacts[focus]]:selectedSites().slice(0,5)
    for(const c of d.contacts.slice(0,24)){
     if(!c.metal)rec.setStyle({chain:c.chain,resi:c.resi},{stick:{radius:.12,colorscheme:'whiteCarbon'}})
    }
    for(const c of first){
     if(!c.metal){
      rec.setStyle({chain:c.chain,resi:c.resi},{stick:{radius:.155}})
      rec.setStyle({chain:c.chain,resi:c.resi,elem:'C'},{stick:{radius:.155,color:ink.protein_color}})
     }
     const a=xyz(c.xyz),b=xyz(c.lig_xyz)
     const count=Math.max(3,Math.round(c.distance/.42))
     const between=t=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t})
     for(let j=0;j<count;j++)viewer.addCylinder({start:between((j+.12)/count),end:between((j+.69)/count),
      color:ink.contact_color,radius:.038,fromCap:1,toCap:1})
     viewer.addLabel(c.residue+'  '+c.distance.toFixed(2)+' Å',{position:between(-.25),alignment:'center',fontSize:12,fontColor:'#163952',backgroundColor:'white',backgroundOpacity:.88,borderThickness:0,inFront:true})
    }
   }
   viewer.resize()
   viewer.zoomTo(local?{model:lig}:{})
   // Leave room for the receptor sites and labels beyond each end of the ligand.
   const compact=$('#dk-view').clientWidth<480
   viewer.zoom(local?(compact ? .70 : .82):1.04)
   viewer.render()
   loading('')
  }catch(ex){
   if(serial!==current)return
   viewer=null
   await staticView(true)
  }
 }
 function refresh(){
  if(!d)return
  clearTimeout(wait)
  serial++
  if(selected==='static'){
   $('#dk-enlarge').disabled=true
   loading('正在绘制论文图…')
  }
  wait=setTimeout(()=>{
   if(!d||!root.isConnected)return
   show(selected,highlight).catch(ex=>warn(ex.message))
   if(!$('#dk-scores').hidden)scores().catch(ex=>warn(ex.message))
  },selected==='static'?230:60)
 }
 function toggleZoom(real=false){
  $('#dk-zoom-fit').setAttribute('aria-pressed',String(!real))
  $('#dk-zoom-real').setAttribute('aria-pressed',String(real))
  $('.dk-zoom-area').classList.toggle('dk-real',real)
 }
 function enlarge(){
  if(!visible||$('#dk-enlarge').disabled)return
  $('#dk-zoom-title').textContent=layouts[layout].title
  const img=$('#dk-zoom img')
  img.src=visible;img.alt=layouts[layout].title
  toggleZoom()
  zoom.showModal()
 }
 $('#dk-enlarge').onclick=pic.onclick=enlarge
 $('#dk-close').onclick=()=>zoom.close()
 $('#dk-zoom-fit').onclick=()=>toggleZoom()
 $('#dk-zoom-real').onclick=()=>toggleZoom(true)
 $('#dk-zoom img').onclick=()=>toggleZoom(!$('.dk-zoom-area').classList.contains('dk-real'))
 $('#dk-retry').onclick=()=>show('static')
 $('#dk-default').onclick=()=>{
  for(const [k,[,v]] of Object.entries(colors))$('#dk-colors [name="'+k+'"]').value=v
  refresh()
 }
 $('#dk-colors').oninput=refresh
 $('#dk-colors').onchange=refresh
 async function scores(){
  const xs=d.poses.filter(c=>c.score!=null)
  $('#dk-scores').hidden=!xs.length
  if(!xs.length)return
  const saved=d
  await ctx.plot()
  if(d!==saved||!root.isConnected)return
  const ink=palette(),marker=xs.map(c=>c.model===d.poses[d.pose].model?ink.ligand_color:ink.protein_color)
  const el=$('#dk-plot')
  await researchPlots().react(el,[{x:xs.map(c=>c.model),y:xs.map(c=>c.score),type:'scatter',mode:'markers',
    marker:{size:10,color:marker},hovertemplate:'%{x} · %{y:.3f} kcal/mol<extra></extra>'}],
    {height:269,margin:{l:55,t:15,r:18,b:47},xaxis:{title:{text:'MODEL'},dtick:xs.length<=20?1:undefined},yaxis:{title:{text:'kcal/mol'}}},{responsive:true,displaylogo:false})
  if(el.removeAllListeners)el.removeAllListeners('plotly_click')
  el.on?.('plotly_click',ev=>{
   if(!d)return
   const idx=d.poses.findIndex(x=>x.model===ev.points[0].x)
   if(idx>=0)switchSelection('pose',idx)
  })
 }
 function describe(){
  const demo=d.origin==='crystal'
  $('#dk-title').textContent=demo?'3HS4 · 人碳酸酐酶 II 与乙酰唑胺':d.origin==='complex'?'已导入复合物':'已导入配体构象'
  $('#dk-info').innerHTML=[demo?'X 射线共晶 · 1.10 Å':d.origin==='complex'?'PDB / PDBQT':'MODEL '+d.poses[d.pose].model,
    e(d.ligand),'<span>受体重原子</span> '+d.nrec,'<span>配体重原子</span> '+d.nlig,
    '<span>阈值内位点</span> '+d.contacts.length,'≤ '+d.cutoff+' Å'].join('　·　')
  $('#dk-original').hidden=!demo
  $('#dk-site').parentElement.hidden=d.sites.length<=1
  $('#dk-pose').parentElement.hidden=d.poses.length<=1
  $('#dk-site').innerHTML=d.sites.map((s,i)=>'<option value="'+i+'">'+e(s)+'</option>').join('')
  $('#dk-site').value=d.site
  $('#dk-pose').innerHTML=d.poses.map((s,i)=>'<option value="'+i+'">MODEL '+s.model+' · '+score(s.score)+'</option>').join('')
  $('#dk-pose').value=d.pose
  $('#dk-notes').innerHTML=d.warnings.map(s=>'<small>'+e(s)+'</small>').join('')
  const contactArea=$('#dk-contacts')
  contactArea.innerHTML=d.contacts.length?'<table><thead><tr><th>标注</th><th>位点</th><th>受体</th><th>配体</th><th>Å</th></tr></thead><tbody>'+
   d.contacts.slice(0,250).map((c,i)=>'<tr><td><label><input type="checkbox" data-pick="'+i+'" aria-label="'+e(c.residue)+'"><i></i></label></td><td><button class="text" data-focus="'+i+'">'+e(c.residue)+'</button></td><td>'+e(c.atom)+'</td><td>'+e(c.ligand)+'</td><td>'+c.distance.toFixed(2)+'</td></tr>').join('')+'</tbody></table>'+
   (d.contacts.length>250?'<small>仅展示前 250 行，完整结果见图包。</small>':''):'<small>当前阈值内无几何接触。</small>'
  contactArea.scrollTop=0
  syncChoices()
 }
 function syncChoices(){
  const list=shown()
  $('#dk-source').textContent=chosen.length?'手动标注':'自动标注'
  $('#dk-total').textContent=list.length+' / 8'
  $('#dk-clear').disabled=!chosen.length
  root.querySelectorAll('[data-pick]').forEach(input=>{
   const idx=Number(input.dataset.pick),rank=list.indexOf(idx)
   input.checked=chosen.includes(idx)
   input.disabled=!input.checked&&chosen.length>=8
   input.nextElementSibling.textContent=rank>=0?rank+1:''
   const tr=input.closest('tr')
   tr.classList.toggle('dk-chosen',input.checked)
   tr.classList.toggle('dk-near',rank>=0)
  })
 }
 $('#dk-contacts').onchange=ev=>{
  if(!d||!ev.target.matches('[data-pick]'))return
  const i=Number(ev.target.dataset.pick)
  if(ev.target.checked&&chosen.length<8&&!chosen.includes(i))chosen.push(i)
  else if(!ev.target.checked)chosen=chosen.filter(x=>x!==i)
  highlight=-1;syncChoices();refresh()
 }
 $('#dk-clear').onclick=()=>{
  if(!d)return
  chosen=[];highlight=-1;syncChoices();refresh()
 }
 async function read(fd,mode='static'){
  const stamp=++seq;serial++;d=null
  $('#dk-content').hidden=true;$('#dk-status').textContent='正在核对原子坐标…'
  dispose();chosen=[];highlight=-1
  try{
   const res=await api('docking/view',fd)
   if(stamp!==seq||!root.isConnected)return
   d=res;active=fd;$('#dk-content').hidden=false
   $('#dk-status').textContent=''
   describe()
   await Promise.all([show(mode),scores()])
  }catch(ex){if(stamp===seq){$('#dk-status').textContent=ex.message;warn(ex.message)}}
 }
 function switchSelection(k,i){
  if(!active)return
  const fd=dataForCurrent();fd.set(k,i)
  read(fd,selected)
 }
 $('#dk-site').onchange=ev=>switchSelection('site',ev.target.value)
 $('#dk-pose').onchange=ev=>switchSelection('pose',ev.target.value)
 $('#dk-reset').onclick=()=>show(selected).catch(ex=>warn(ex.message))
 $('#dk-demo').onclick=()=>{form.reset();layout='journal';read(new FormData())}
 form.onsubmit=ev=>{
  ev.preventDefault()
  const fd=new FormData(form)
  if(fd.get('receptor')?.name||fd.get('ligand')?.name)fd.set('source','upload')
  if(active&&!active.has('source')&&!fd.has('source'))fd.set('site',active.get('site')||0)
  read(fd)
 }
 form.oninput=()=>{
  seq++;serial++;d=null;dispose();$('#dk-content').hidden=true
  $('#dk-status').textContent='输入已修改，请点击读取结构。'
 }
 root.onclick=ev=>{
  const b=ev.target.closest('button')
  if(!b||!d)return
  if(b.dataset.layout){layout=b.dataset.layout;show('static').catch(ex=>warn(ex.message))}
  if(b.dataset.mode)show(b.dataset.mode).catch(ex=>warn(ex.message))
  if(b.dataset.focus)show('pocket',Number(b.dataset.focus)).catch(ex=>warn(ex.message))
  if(b.dataset.out)work('正在导出结构论文图',async()=>{
   const fmt=b.dataset.out,fd=dataForCurrent(true)
   const name='structure-'+(d.origin==='crystal'?'3HS4-'+(d.site+1):'model-'+d.poses[d.pose].model)+'-'+layout+'.'+fmt
   fd.set('format',fmt)
   download(await api('docking/'+(fmt==='zip'?'bundle':'figure'),fd,true),name)
  })
 }
 window.addEventListener('hashchange',()=>{seq++;serial++;dispose();viewer?.clear();viewer=null},{once:true})
 await read(new FormData())
}
