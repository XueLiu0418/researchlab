import {researchPlots} from './plot-reading.mjs?v=76132d6224b2e7'
// Non-patient-specific, fully developed flow in a uniform rigid tube.
const fmt=x=>x==null?'—':x===0?'0':Math.abs(x)<1e-4||Math.abs(x)>=1e5?x.toExponential(2):String(+x.toPrecision(5))
const params=[
 ['diameter_mm','基准管径 (mm)',6,1,40],['comparison_mm','对照管径 (mm)',5,1,40],['length_mm','管段长度 (mm)',100,1,1000],
 ['bpm','心率 (bpm)',75,25,240],['rho_kg_m3','密度 (kg/m³)',1060,900,1250],['viscosity_mpas','动力黏度 (mPa·s)',3.5,1,10],
 ['harmonics','谐波阶数',10,1,32,1]]
const blue='#296b9d',red='#c65a38',teal='#177d75'
const row=(name,value)=>'<div><small>'+name+'</small><strong>'+value+'</strong></div>'
const curve=(x,y,name,color,dash='solid')=>({x,y,name,type:'scatter',mode:'lines',line:{width:2.1,color,dash}})
function axes(xt,yt,heat=false){
 return {height:306,margin:{t:heat?16:48,b:53,l:62,r:18},font:{size:12},
  legend:{orientation:'h',y:1.03,yanchor:'bottom',x:0},hovermode:'closest',
  xaxis:{title:{text:xt},automargin:true},yaxis:{title:{text:yt},zeroline:true,automargin:true}}
}
const tabs=(key,names)=>'<div class="pu-tabs">'+names.map((s,i)=>'<button data-plot="'+key+'" data-idx="'+i+'" aria-pressed="'+(i===0)+'">'+s+'</button>').join('')+'</div>'
const panel=(id,title,extra='',help='')=>'<section class="pu-box"><div class="pu-head"><h3>'+title+'</h3>'+extra+'</div><div id="pu-'+id+'" class="pu-graph"></div>'+help+'</section>'
function downloadData(d,key,download){
 if(!d)return
 if(key==='json')return download(new Blob([JSON.stringify(d)],{type:'application/json'}),'pulse-model.json')
 const rows=[],cases=[d.reference,d.comparison]
 if(key==='cycle'){
  rows.push(['time_s','flow_ml_s',...['ref','alt'].flatMap(tag=>['bulk_m_s','center_m_s','gradient_pa_m','drop_pa','drop_mmhg','wss_pa','re','integrated_ml_s'].map(s=>tag+'_'+s))])
  d.time_s.forEach((t,i)=>rows.push([t,d.flow_ml_s[i],...cases.flatMap(c=>[c.bulk_m_s[i],c.center_m_s[i],c.gradient_pa_m[i],c.drop_pa[i],c.drop_mmhg[i],c.wss_pa[i],c.re[i],c.integrated_ml_s[i]])]))
 }else if(key==='summary'){
  const keys=Object.keys(cases[0].metrics)
  rows.push(['case','diameter_mm',...keys])
  cases.forEach((c,i)=>rows.push([i?'alt':'ref',c.diameter_mm,...keys.map(k=>c.metrics[k])]))
 }else{
  rows.push(['time_s','r_over_R','ref_radius_mm','ref_velocity_m_s','alt_radius_mm','alt_velocity_m_s'])
  d.time_s.forEach((t,i)=>d.radial_fraction.forEach((s,j)=>rows.push([t,s,...cases.flatMap(c=>[s*c.diameter_mm/2,c.velocity_m_s[i][j]])])))
 }
 download(new Blob([rows.map(r=>r.join(',')).join('\r\n')+'\r\n'],{type:'text/csv'}),'pulse-'+key+'.csv')
}
export async function mount(main,ctx){
 const {api,warn,ic,download,e}=ctx
 main.innerHTML='<div class="pu-lab"></div>'
 const root=main.firstChild,$=s=>root.querySelector(s)
 root.innerHTML=[
  '<div class="pu-head"><div><h1>脉动血流模拟</h1><small>刚性圆管 · Womersley 频域解 · 给定单周期体积流量</small></div><div class="pu-row"><a href="#cfd" class="btn">'+ic('left')+' 通用 CFD</a><a class="btn main" href="#vascular">变径血管与 COMSOL '+ic('right')+'</a></div></div>',
  '<p class="pu-note">研究与教学模型。假设等径直管、刚性无滑移壁面和充分发展的牛顿层流。未模拟个体解剖、弹性血管或分支，不能用于诊疗决策。</p>',
  '<form id="pu-form" class="pu-box"><div class="pu-head"><div class="pu-file"><strong id="pu-source">合成教学脉搏波</strong><small id="pu-name"></small></div><div class="pu-row">',
  '<a href="/api/pulse/sample" download>波形模板 CSV '+ic('down')+'</a><button type="button" id="pu-demo">重置示例</button>',
  '<button type="button" id="pu-choose">'+ic('upload')+' 导入波形 CSV</button><input type="file" id="pu-file" accept=".csv" hidden></div></div>',
  '<div class="pu-fields">',...params.map(([k,l,v,a,b,s])=>'<label>'+l+'<input name="'+k+'" type="number" required min="'+a+'" max="'+b+'" step="'+(s||'any')+'" value="'+v+'"></label>'),
  '<button type="submit" class="main" id="pu-solve">计算并比较</button></div>',
  '<small>输入 phase,flow_ml_s 或 time_s,flow_ml_s 两列。等间隔采样一个周期，起点为 0，可省略终点。时间以秒计，周期须等于 60 / 心率。仅上传去标识化波形。</small></form>',
  '<div id="pu-status" role="status"></div><section id="pu-results" hidden>',
  '<div class="pu-metrics"></div><div class="pu-grid">',
  panel('flow','单周期流量','','<small>空心点为原始输入，实线为截断傅里叶重建。两种管径共用同一流量。</small>'),
  panel('pressure','压力响应',tabs('pressure',['压降','梯度','流量环']),'<small>压降为入口减出口，G = −dp/dz。瞬时负值表示压差反向，不代表绝对血压。</small>'),
  panel('wall','壁面剪切应力',tabs('wall',['剪切','雷诺数']),'<small>正剪切表示流体沿正轴向作用于管壁。瞬时 Re 使用截面平均速度的绝对值。</small>'),
  panel('map','轴向速度场',tabs('map',['基准管段','对照管段','剖面']),'<div id="pu-select" hidden><label>心动周期相位<input id="pu-slider" type="range" min="0" max="255" step="1" value="0"></label><strong id="pu-clock"></strong></div><small>纵向位置以管半径归一化，负速度表示逆流。切换剖面可查看任意相位。</small>'),
  '</div><section class="pu-box pu-compare"><div class="pu-head"><h3>管径变化的反事实对照</h3><small>仅改变整个管段的内径，固定流量、长度与流体性质。</small></div><div class="pu-scroll" id="pu-compare"></div>',
  '<p>TAWSS 为剪切绝对值的周期均值。OSI 衡量方向抵消，范围为 0 至 0.5，零剪切时无定义。该对照未求解局部狭窄、远端阻抗或压力驱动下的流量变化。</p>',
  '<details><summary>数值守恒与误差</summary><div id="pu-check" class="pu-scroll"></div>',
  '<small>按 96 点高斯积分从速度恢复流量，与傅里叶重建逐相位比较。动量残差为 G − 2τ/R − ρ dU/dt。闭合误差仅检验数值实现，不能验证个体适用性。</small></details></section>',
  '<div class="pu-head pu-export"><strong>导出计算结果</strong><div class="pu-row"><button data-save="cycle">周期 CSV</button><button data-save="field">速度场 CSV</button><button data-save="summary">对照 CSV</button><button data-save="json">'+ic('down')+' 参数与数据 JSON</button></div></div></section>',
  '<details class="pu-box pu-help"><summary>求解方法、数字模型边界与文献</summary>',
  '<p>采用正相位傅里叶展开。零频分量使用圆管泊肃叶解，非零频率以复数贝塞尔函数由流量反求压力梯度和速度，再求管壁处的径向导数。每周期展示 256 个相位，TAWSS 与 OSI 用 4096 个相位求积。1 mmHg ≈ 133.3224 Pa。</p>',
  '<p>仅接受 UTF-8 CSV（最多 512 KB），每个周期 16 至 4096 个独立采样点。phase 取 0, 1/N, …, (N−1)/N。若补入终点，流量须与起点相同。流量单位为 mL/s。谐波上限受样本数限制，省略偶数样本的奈奎斯特项。</p>',
  '<p>按心血管数字孪生综述表 1，本模块具备简化虚拟表征（C0），仅演示固定流量下的情景比较（C4）。未建立个体化模型（C1）、纵向数据耦合（C2）、状态更新（C3）或临床反馈（C5）。导入单周期波形不会生成患者特异性三维 CFD 或完整数字孪生。</p>',
  '<div class="pu-row"><a target="_blank" rel="noreferrer" href="https://doi.org/10.1515/mr-2026-0058">数字模型分类</a><a target="_blank" rel="noreferrer" href="https://leifh.folk.ntnu.no/teaching/tkt4150/._main023.html">Womersley 解析解</a><a target="_blank" rel="noreferrer" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3705803/">流量边界条件</a><a target="_blank" rel="noreferrer" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC4844249/">剪切指标定义</a></div></details>'
 ].join('')
 let d=null,serial=0,upload=null
 const tab={pressure:0,wall:0,map:0}
 function graph(key){
  if(!d)return
  const t=d.time_s.concat(d.period_s),closed=y=>y.concat(y[0]),pair=[d.reference,d.comparison]
  const names=pair.map(c=>'D = '+c.diameter_mm+' mm'),opts={displaylogo:false,responsive:true,toImageButtonOptions:{format:'svg',filename:'pulse-'+key}}
  const lines=(field,x=t)=>pair.map((c,i)=>curve(x,closed(c[field]),names[i],i?red:blue,i?'dash':'solid'))
  const time='时间 (s)',flow='流量 (mL/s)',velocity='速度 (m/s)'
  let data,layout
  if(key==='flow'){
   layout=axes(time,flow)
   data=[curve(t,closed(d.flow_ml_s),'重建流量',teal),
    {type:'scatter',mode:'markers',name:'输入波形',x:d.input_phase.map(p=>p*d.period_s),y:d.input_ml_s,
     marker:{color:blue,symbol:'circle-open',size:d.input_phase.length>350?3:5}}]
  }else if(key==='pressure'){
   const gradient=tab.pressure===1,loop=tab.pressure===2
   layout=axes(loop?flow:time,gradient?'G (Pa/m)':'Δp (mmHg)')
   data=lines(gradient?'gradient_pa_m':'drop_mmhg',loop?closed(d.flow_ml_s):t)
  }else if(key==='wall'){
   layout=axes(time,tab.wall?'Re':'τ (Pa)')
   data=lines(tab.wall?'re':'wss_pa')
  }else{
   const profile=tab.map===2,s=d.radial_fraction,ym=s.slice(1).reverse().map(v=>-v).concat(s)
   const mirror=v=>v.slice(1).reverse().concat(v)
   $('#pu-select').hidden=!profile
   if(profile){
    const frame=Number($('#pu-slider').value)
    $('#pu-clock').textContent=fmt(d.time_s[frame])+' s · '+fmt(100*d.time_s[frame]/d.period_s)+'%'
    layout=axes(velocity,'r / R')
    data=pair.map((c,i)=>curve(mirror(c.velocity_m_s[frame]),ym,names[i],i?red:blue,i?'dash':'solid'))
   }else{
    const source=pair[tab.map].velocity_m_s
    const z=mirror(s.map((_,i)=>closed(source.map(r=>r[i]))))
    const bound=Math.max(...pair.map(c=>Math.max(...c.velocity_m_s.map(r=>Math.max(...r.map(Math.abs))))))||1
    layout=axes(time,'r / R',true)
    layout.yaxis.range=[-1,1];layout.xaxis.range=[0,d.period_s]
    data=[{type:'heatmap',x:t,y:ym,z,zmin:-bound,zmax:bound,
     colorscale:[[0,'#184979'],[.3,'#5594bd'],[.5,'#f7f8f5'],[.68,'#e8ae77'],[1,'#ad372e']],
     colorbar:{outlinewidth:0,thickness:11,title:{text:'m/s'},tickfont:{size:10}},
     hovertemplate:'%{x:.4g} s · r/R %{y:.3f}<br>%{z:.5g} m/s<extra></extra>'}]
   }
  }
  return researchPlots().react($('#pu-'+key),data,layout,opts)
 }
 function table(items,delta=true){
  const a=d.reference,b=d.comparison
  return '<table><thead><tr><th>指标</th><th>基准 · '+a.diameter_mm+' mm</th><th>对照 · '+b.diameter_mm+' mm</th>'+(delta?'<th>对照 − 基准</th>':'')+'</tr></thead><tbody>'+
   items.map(([label,k])=>{
    const x=a.metrics[k],y=b.metrics[k]
    return '<tr><td>'+label+'</td><td>'+fmt(x)+'</td><td>'+fmt(y)+'</td>'+(delta?'<td>'+fmt(x==null||y==null?null:y-x)+'</td>':'')+'</tr>'
   }).join('')+'</tbody></table>'
 }
 function results(){
  const r=d.reference.metrics
  $('.pu-metrics').innerHTML=row('周期 (s)',fmt(d.period_s))+row('单周期净流量 (mL)',fmt(d.volume_per_cycle_ml))+
   row('基准 Womersley 数',fmt(r.alpha))+row('基准峰值 Re',fmt(r.peak_re))+row('基准 TAWSS (Pa)',fmt(r.tawss_pa))+row('基准 OSI',fmt(r.osi))
  $('#pu-compare').innerHTML=table([['Womersley α','alpha'],['峰值 Re','peak_re'],['TAWSS (Pa)','tawss_pa'],['OSI','osi'],['平均剪切 (Pa)','mean_wss_pa'],['最大绝对剪切 (Pa)','peak_abs_wss_pa'],['平均压降 (mmHg)','mean_drop_mmhg'],['最大压降 (mmHg)','peak_drop_mmhg']])
  $('#pu-check').innerHTML=table([['最大流量误差 (mL/s)','max_flux_error_ml_s'],['峰值归一化误差','relative_flux_error'],['壁面速度误差 (m/s)','wall_speed_error_m_s'],['动量残差 (Pa/m)','momentum_error_pa_m']],false)
  $('#pu-slider').value=String(d.flow_ml_s.indexOf(Math.max(...d.flow_ml_s)))
  $('#pu-slider').max=String(d.time_s.length-1)
  $('#pu-status').innerHTML='<span>采样点</span> '+d.input_phase.length+'　·　<span>实际谐波阶数</span> '+d.harmonics_used+'　·　<span>流量重建 RMSE</span> '+fmt(d.fit_rmse_ml_s)+' mL/s'+d.warnings.map(w=>'<p class="pu-alert">'+e(w)+'</p>').join('')
 }
 function changed(){
  serial++;d=null;$('#pu-solve').disabled=false;$('#pu-results').hidden=true
  $('#pu-status').textContent='参数或波形已变更，请重新计算。'
 }
 async function run(){
  const id=++serial
  $('#pu-results').hidden=true;$('#pu-status').textContent='正在计算脉动流场…';$('#pu-solve').disabled=true
  const fd=new FormData($('#pu-form'))
  if(upload)fd.set('file',upload)
  try{
   const [data]=await Promise.all([api('pulse/solve',fd),ctx.plot()])
   if(id!==serial||!root.isConnected)return
   d=data;results();$('#pu-results').hidden=false
   await Promise.all(['flow','pressure','wall','map'].map(graph))
  }catch(ex){if(id===serial){$('#pu-status').textContent=ex.message;warn(ex.message)}}
  finally{if(id===serial)$('#pu-solve').disabled=false}
 }
 $('#pu-form').onsubmit=ev=>{ev.preventDefault();run()}
 $('#pu-form').oninput=ev=>{if(ev.target.type==='number')changed()}
 $('#pu-choose').onclick=()=>$('#pu-file').click()
 $('#pu-file').onchange=ev=>{
  const f=ev.target.files[0];if(!f)return
  ev.target.value=''
  if(!/\.csv$/i.test(f.name)||f.size>524288)return warn('请选择不超过 512 KB 的 CSV 波形。')
  upload=f;$('#pu-source').textContent='已导入波形';$('#pu-name').textContent=f.name
  changed()
 }
 $('#pu-demo').onclick=()=>{
  $('#pu-form').reset();upload=null;$('#pu-source').textContent='合成教学脉搏波';$('#pu-name').textContent=''
  run()
 }
 $('#pu-slider').oninput=()=>Promise.resolve(graph('map')).catch(ex=>warn(ex.message))
 root.onclick=ev=>{
  const b=ev.target.closest('button')
  if(!b||!d)return
  const key=b.dataset.plot
  if(key){
   tab[key]=+b.dataset.idx
   root.querySelectorAll('[data-plot="'+key+'"]').forEach(v=>v.setAttribute('aria-pressed',String(v===b)))
   Promise.resolve(graph(key)).catch(ex=>warn(ex.message))
  }else if(b.dataset.save)downloadData(d,b.dataset.save,download)
 }
 await run()
}
