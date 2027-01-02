import {researchPlots} from './plot-reading.mjs?v=e268544052fa96'
const fmt=v=>v==null?'—':v===0?'0':Math.abs(v)<1e-4||Math.abs(v)>1e5?v.toExponential(2):String(+v.toPrecision(5))
const blue='#296b9d',rust='#b95032',green='#138373'
const line=(x,y,name,color,dash='solid')=>({x,y,type:'scatter',mode:'lines',name,line:{color,width:2,dash}})
const metric=(k,v)=>'<div><small>'+k+'</small><strong>'+fmt(v)+'</strong></div>'
const number=(k,label,v,a,b,step='any')=>'<label>'+label+'<input type="number" name="'+k+'" step="'+step+'" value="'+v+'" min="'+a+'" max="'+b+'" required></label>'
const file=(k,label)=>'<label>'+label+'<input type="file" name="'+k+'" accept=".txt,.csv,.tsv"></label>'
const chart=(id,title,extra='')=>'<section class="va-card"><div class="va-bar"><h3>'+title+'</h3>'+extra+'</div><div id="va-'+id+'"></div></section>'
function layout(xt,yt,legend=true){
 return {height:285,margin:{l:57,b:51,r:16,t:legend?48:12},showlegend:legend,
  legend:{orientation:'h',y:1.015,yanchor:'bottom'},xaxis:{title:{text:xt},automargin:true},
  yaxis:{title:{text:yt},automargin:true,zeroline:true}}
}
export async function mount(main,ctx){
 const {api,ic,e,download,warn}=ctx
 main.innerHTML='<section class="va-page"></section>'
 const root=main.firstChild,$=s=>root.querySelector(s)
 root.innerHTML=[
 '<div class="va-bar"><div><h1>变径血管与 COMSOL</h1><small>分段集总参数模型 · 线性管壁顺应性 · 三元 Windkessel 出口</small></div>',
 '<div class="va-line"><a class="btn" href="#pulse">'+ic('left')+' 刚性圆管解析解</a><button id="va-base">COMSOL 稳态基准</button></div></div>',
 '<p class="va-note">本页在本机计算分段平均量，导出 COMSOL 交换文件。默认波形为合成示例。仅供研究与教学，不提供个体诊疗建议。</p>',
 '<form id="va-form" class="va-card"><div class="va-bar"><h3>管段与输入</h3><div class="va-line"><a href="/api/vascular/geometry" download>几何模板</a><a href="/api/pulse/sample" download>波形模板</a><button type="button" id="va-reset">恢复示例</button></div></div>',
 '<div class="va-fields">',
 number('diameter_mm','两端内径 (mm)',6,1,40),number('neck_mm','中段内径 (mm)',5,1,40),
 number('length_mm','总长度 (mm)',120,5,800),number('segments','分段数',48,6,192,1),
 '<label>入口波形<select name="source"><option value="sample">合成脉搏波</option><option value="steady">恒定流量</option><option value="csv">自定义 CSV</option></select></label>',
 number('mean_ml_s','平均流量 (mL/s)',4.5,.01,250),number('bpm','心率 (bpm)',75,25,240),
 '<label>壁面<select name="wall"><option value="elastic">线性顺应性</option><option value="rigid">刚性</option></select></label></div>',
 '<div class="va-fields" id="va-inputs">',file('geometry','自定义几何（可选）'),file('curve','单周期波形'),'</div>',
 '<small>几何表 z_mm,diameter_mm 会覆盖内径与总长度。波形表使用 phase,flow_ml_s 或 time_s,flow_ml_s。等距采样，时间从 0 开始，单位为秒。</small>',
 '<details><summary>流体、管壁与出口负载</summary><div class="va-fields">',
 number('density','密度 (kg/m³)',1060,900,1250),number('viscosity_mpas','动力黏度 (mPa·s)',3.5,1,10),
 number('modulus_kpa','弹性模量 (kPa)',600,50,5000),number('wall_mm','壁厚 (mm)',.3,.05,3),
 number('rp','近端阻力 (mmHg·s/mL)',1,.01,100),number('rd','远端阻力 (mmHg·s/mL)',15,.1,250),
 number('cd','出口顺应性 (mL/mmHg)',.05,.0001,10),'</div><small>出口满足近端阻力串联远端阻力和电容的并联支路，远端参考压为零。刚性模式仍保留出口负载。</small></details>',
 '<details id="va-import"><summary>回读 COMSOL 压降表</summary><div class="va-fields">',file('external','压降结果（可选）'),
 '<label>压降单位<select name="unit"><option>Pa</option><option>mmHg</option></select></label><a href="/api/vascular/reference" download>下载真实稳态压降表</a></div>',
 '<small>请用两列导出时间和截面平均压降，忽略以 % 或 # 开头的注释行。入口减出口，时间从 0 秒开始。稳态可填一行，脉动结果应取最后一个稳定周期并平移时间起点。</small></details>',
 '<div class="va-bar va-run"><span id="va-status" role="status"></span><button class="main" id="va-run" type="submit">求解分段模型</button></div></form>',
 '<section id="va-output" hidden><div id="va-warnings"></div><div class="va-stats"></div><div class="va-grid">',
 chart('geometry','轴向几何轮廓'),chart('flow','入口与出口流量'),
 chart('pressure','管段压差','<select id="va-kind" aria-label="压力显示方式"><option value="drop">压降</option><option value="end">两端压力</option></select>'),
 chart('field','轴向时空分布','<select id="va-field-kind" aria-label="选择场变量"><option value="speed_m_s">截面平均速度</option><option value="pressure_pa">相对压力</option><option value="flow_ml_s">体积流量</option></select>'),
 '</div><section id="va-check" class="va-card"></section>',
 '<div class="va-bar va-save"><div><strong>COMSOL 交换包</strong><small>轴对称多边形、半径函数、时变入口、单位参数、逐段结果及建模说明</small></div><button class="main" id="va-bundle">'+ic('down')+' 下载 ZIP</button></div></section>',
 '<details class="va-card va-help"><summary>模型假设、数值核查和 COMSOL 建模</summary>',
 '<p>每段包含串联黏性阻力与惯性，以及接在下游节点的管壁顺应性。对各次谐波从出口反推输入阻抗，再由入口向下游求流量与压力。负压降表示反向压力差。局部截面采用参考直径。</p>',
 '<p>线性薄壁近似描述管壁储液，不直接求解三维壁面运动。模型忽略分支、湍流、局部射流和分离损失。质量残差包含管壁储液率，分段加密比较采用原分段数的两倍。</p>',
 '<p>单独交付的 VascularDemo.mph 是在 COMSOL 6.2 中求解的轴对称稳态刚性壁面算例。点击稳态基准可对照该算例的面积加权压降。网页计算和交换包下载均不会启动 COMSOL。自行导入后需独立检查几何、单位、边界条件、网格及时间收敛。</p>',
 '<div class="va-line"><a href="https://doi.org/10.1515/mr-2026-0058" target="_blank" rel="noreferrer">数字模型分类</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5772042/" target="_blank" rel="noreferrer">集总参数模型</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC4548962/" target="_blank" rel="noreferrer">出口阻抗</a></div></details>'
 ].join('')
 const form=$('#va-form'),input=k=>form.elements.namedItem(k)
 let d=null,seq=0
 function settings(){
  const custom=!!input('geometry').files.length,csv=input('source').value==='csv',rigid=input('wall').value==='rigid'
  for(const k of ['diameter_mm','neck_mm','length_mm'])input(k).disabled=custom
  input('curve').parentElement.hidden=!csv;input('curve').disabled=!csv;input('curve').required=csv
  input('mean_ml_s').disabled=csv
  for(const k of ['modulus_kpa','wall_mm'])input(k).disabled=rigid
 }
 function graph(k,lines,l){
  return researchPlots().react($('#va-'+k),lines,l,{responsive:true,displaylogo:false,toImageButtonOptions:{format:'svg',filename:'vascular-'+k}})
 }
 function pressure(){
  const time='时间 (s)',closed=r=>r.concat(r[0]),tt=d.time_s.concat(60/d.params.bpm)
  if($('#va-kind').value==='end')return graph('pressure',[line(tt,closed(d.pressure_pa.map(r=>r[0]/133.3224)),'入口',blue),
   line(tt,closed(d.pressure_pa.map(r=>r.at(-1)/133.3224)),'出口',rust,'dash')],layout(time,'相对压力 (mmHg)'))
  const a=[line(tt,closed(d.drop_pa),'分段模型',blue)]
  if(d.external){
   const b=d.external
   a.push({...line(b.time_s,b.external_pa,'外部压降',rust),mode:b.time_s.length===1?'markers':'lines+markers',marker:{size:6,color:rust}})
  }else if(d.benchmark)a.push(line(tt,tt.map(()=>d.benchmark.drop_pa),'COMSOL 6.2',rust,'dash'))
  return graph('pressure',a,layout(time,'Δp (Pa)'))
 }
 function field(){
  const k=$('#va-field-kind').value,unit={speed_m_s:'m/s',pressure_pa:'Pa',flow_ml_s:'mL/s'}[k]
  const z=d.z_mm.map((_,i)=>d[k].map(r=>r[i]))
  const lo=Math.min(...z.map(r=>Math.min(...r))),hi=Math.max(...z.map(r=>Math.max(...r)))
  return graph('field',[{type:'heatmap',x:d.time_s,y:d.z_mm,z,colorscale:'Viridis',
    zmin:lo,zmax:hi===lo?lo+1:hi,colorbar:{title:{text:unit},thickness:10,outlinewidth:0},
    hovertemplate:'%{x:.4g} s · z %{y:.5g} mm<br>%{z:.6g} '+unit+'<extra></extra>'}],
    layout('时间 (s)','轴向位置 (mm)',false))
 }
 function check(){
  const m=d.metrics
  let s='<h3>守恒检查与分段加密</h3><div class="va-stats">'+
   metric('流量闭合误差 (mL/s)',m.flow_closure_ml_s)+metric('动量残差 (Pa)',m.momentum_error_pa)+
   metric('加密压降差 RMS (Pa)',m.mesh_rms_pa)+metric('波形重建 RMSE (mL/s)',m.fit_rms_ml_s)+'</div>'
  if(d.benchmark)s+='<h3>已求解的 COMSOL 稳态对照</h3><div class="va-stats">'+metric('分段模型 (Pa)',m.mean_drop_pa)+metric('COMSOL (Pa)',d.benchmark.drop_pa)+metric('模型相对差 (%)',100*(m.mean_drop_pa/d.benchmark.drop_pa-1))+metric('积分流量 (mL/s)',d.benchmark.flow_ml_s)+'</div><small>COMSOL 使用刚性轴对称管与零表压出口。此处只比较压降。分段模型采用局部黏性阻力，未求解径向流动或变径处的额外损失。</small>'
  if(d.external)s+='<h3>外部结果对照</h3><div class="va-stats">'+metric('数据点',d.external.time_s.length)+metric('模型减外部均值 (Pa)',d.external.bias_pa)+metric('RMSE (Pa)',d.external.rmse_pa)+metric('最大绝对差 (Pa)',d.external.max_error_pa)+'</div><small>把分段压降线性插值到外部时刻，按输入数据点等权比较。请自行核对模型设置与单位是否一致。</small>'
  $('#va-check').innerHTML=s
 }
 function view(){
  const m=d.metrics,t=d.time_s.concat(60/d.params.bpm),close=a=>a.concat(a[0])
  $('#va-status').innerHTML='<span>实际分段数</span> '+(d.z_mm.length-1)+'　·　<span>谐波数</span> '+d.harmonics
  $('#va-warnings').innerHTML=d.warnings.map(s=>'<p class="va-alert">'+e(s)+'</p>').join('')
  $('.va-stats').innerHTML=metric('平均压降 (Pa)',m.mean_drop_pa)+metric('峰值压降 (Pa)',m.peak_drop_pa)+metric('峰值 Re',m.peak_re)+metric('管壁顺应性 (mL/mmHg)',m.compliance_ml_mmhg)
  check()
  const x=d.z_mm,y=d.diameter_mm.map(x=>x/2),l=layout('轴向位置 (mm)','径向位置 (mm)',false)
  const top=line(x,y,'管壁',blue),bottom={...line(x,y.map(v=>-v),'管壁',blue),fill:'tonexty',fillcolor:'rgba(39,117,154,.14)'}
  const bound=Math.max(...y)*1.35;l.yaxis.range=[-bound,bound]
  return Promise.all([graph('geometry',[top,bottom],l),graph('flow',[line(t,close(d.flow_ml_s.map(r=>r[0])),'入口',blue),
    line(t,close(d.flow_ml_s.map(r=>r.at(-1))),'出口',rust,'dash'),line(t,close(d.storage_ml_s),'管壁储液率',green,'dot')],layout('时间 (s)','流量 (mL/s)')),pressure(),field()])
 }
 async function run(){
  const id=++seq
  d=null;$('#va-run').disabled=true;$('#va-output').hidden=true;$('#va-status').textContent='正在求解分段模型…'
  try{
   const [result]=await Promise.all([api('vascular/run',new FormData(form)),ctx.plot()])
   if(seq!==id||!root.isConnected)return
   d=result;$('#va-output').hidden=false
   await view()
  }catch(err){if(seq===id){$('#va-status').textContent=err.message;warn(err.message)}}
  finally{if(seq===id)$('#va-run').disabled=false}
 }
 function reset(base){
  form.reset();if(base){input('source').value='steady';input('wall').value='rigid'}
  $('#va-kind').value='drop';settings();return run()
 }
 form.onsubmit=ev=>{ev.preventDefault();run()}
 form.oninput=()=>{settings();seq++;d=null;$('#va-output').hidden=true;$('#va-run').disabled=false;$('#va-status').textContent='参数或波形已变更，请重新计算。'}
 $('#va-base').onclick=()=>reset(true)
 $('#va-reset').onclick=()=>reset(false)
 $('#va-kind').onchange=()=>d&&pressure().catch(ex=>warn(ex.message))
 $('#va-field-kind').onchange=()=>d&&field().catch(ex=>warn(ex.message))
 $('#va-bundle').onclick=()=>ctx.work('正在打包模型与交换表',async()=>download(await api('vascular/bundle',new FormData(form),true),'vascular-exchange.zip'))
 await reset(false)
}
