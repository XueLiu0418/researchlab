import {researchPlots} from './plot-reading.mjs?v=7fa4ffbeb7ab75'
// Orthographic playback of saved 3-D frames. No interpolation or inferred bonds.
const fmt=x=>Number(x.toPrecision(5)).toString()
const modes={fit:'刚体对齐',center:'去平移',raw:'原坐标'}
const kinds={rmsd:'RMSD',rmsf:'RMSF',rg:'回转半径',msd:'MSD',drift:'能量偏差'}
const help={
  drift:'每 10 步展示总能量相对初始值的差，单位为微电子伏。上方最大偏差检查每一步，可能大于图中最大值。点击曲线可定位到该帧。',
  rmsd:'每帧中粒子到参考帧对应位置的均方根偏差。点击曲线可定位到该帧。',
  rmsf:'各粒子相对自身时间平均位置的均方根波动。点击曲线可追踪该粒子。',
  rg:'每帧各粒子到几何中心距离的均方根，使用等权计算。点击曲线可定位到该帧。',
  msd:'按时间滞后对全部有效起点和粒子求平均平方位移。采用未对齐原坐标，长滞后对应较少的时间起点。'
}
export async function mount(main,ctx){
  const {api,e,ic,download}=ctx
  main.innerHTML='<section class="dyn"></section>'
  const root=main.firstChild, $=q=>root.querySelector(q)
  root.innerHTML=[
    '<div class="dy-head"><div><h1>分子动力学轨迹</h1><small>生成氩团簇教学轨迹，或导入已有 XYZ 比较构型与粒子运动。</small></div>',
    '<div class="dy-row"><a class="btn" href="#docking">分子对接图 '+ic('right')+'</a><a href="/api/dynamics/sample" download>示例 XYZ '+ic('down')+'</a><button id="dy-demo">加载教学示例</button>',
    '<button id="dy-upload" class="main">'+ic('upload')+' 导入 XYZ</button><input type="file" accept=".xyz" hidden id="dy-file"></div></div>',
    '<section class="dy-panel dy-sim"><strong>Ar₁₃ 物理模拟</strong><small>仅模拟内置氩团簇。独立于对接结果，不读取上传的分子。</small>',
    '<form id="dy-form" class="dy-control"><label>积分步数<input name="steps" type="number" required min="100" step="10" max="10000" value="2400"></label>',
    '<label>步长 (fs)<select name="step_fs"><option>1</option><option selected>2</option><option>4</option></select></label>',
    '<label>初温 (K)<input type="number" name="temperature" required min="1" step="any" max="60" value="32"></label>',
    '<label>随机种子<input name="seed" type="number" required min="0" step="1" max="2147483647" value="115"></label>',
    '<button id="dy-simulate" type="submit" class="main">运行模拟</button></form>',
    '<small>孤立团簇 · Lennard-Jones 势 · 速度 Verlet 积分 · 每 10 步保存一帧</small></section>',
    '<div class="dy-panel dy-control" id="dy-controls"><label>坐标处理<select id="dy-mode"><option value="fit">刚体对齐 · Kabsch</option><option value="center">仅去平移</option><option value="raw">原坐标</option></select></label>',
    '<label>参考帧<input type="number" value="1" id="dy-ref" step="1" min="1"></label>',
    '<label>长度单位<select id="dy-unit"><option value="A">Å</option><option value="nm">nm</option></select></label>',
    '<label>帧间隔 (ps)<input type="number" step="any" min="0" value="0.03" id="dy-dt" placeholder="可留空"></label>',
    '<button class="main" id="dy-run">重新计算</button></div>',
    '<div id="dy-note" role="status"></div>',
    '<div id="dy-result" hidden><div class="dy-head"><div><h2 id="dy-name"></h2><small id="dy-summary"></small></div>',
    '<div class="dy-row"><button id="dy-frames">帧指标 CSV</button><button id="dy-atoms">粒子 RMSF</button><button id="dy-msd">滞后 MSD</button><button id="dy-json">完整 JSON</button></div></div>',
    '<div id="dy-diagnostic" class="dy-head" hidden><div><small id="dy-parameters"></small><div id="dy-energy"></div></div><div class="dy-row"><button id="dy-xyz">下载模拟 XYZ</button><button id="dy-energies">能量 CSV</button></div></div>',
    '<div class="dy-grid"><div class="dy-panel dy-stage"><div class="dy-head"><strong id="dy-position"></strong><button class="text" id="dy-reset">重置视角</button></div>',
    '<canvas id="dy-space" width="1100" height="680" aria-label="三维轨迹播放器，拖动旋转，选择粒子追踪"></canvas>',
    '<div class="dy-play"><button id="dy-toggle" class="main">播放</button><input type="range" min="1" value="1" id="dy-slider" aria-label="播放帧">',
    '<select id="dy-rate" aria-label="播放速率"><option value="4">4 帧/秒</option><option selected value="12">12 帧/秒</option><option value="24">24 帧/秒</option></select></div>',
    '<div class="dy-head"><small>拖动旋转 · 点选粒子显示最近 30 帧轨迹</small><select id="dy-track" aria-label="追踪粒子"></select></div>',
    '<div class="dy-row dy-values"><span id="dy-rmsd"></span><span id="dy-rg"></span></div></div>',
    '<div class="dy-panel dy-plots"><div id="dy-tabs" class="dy-row">'+Object.entries(kinds).map(([k,v])=>'<button data-kind="'+k+'">'+v+'</button>').join('')+'</div>',
    '<div id="dy-chart"></div><p id="dy-explain"></p></div></div></div>',
    '<details class="dy-panel dy-help"><summary>输入格式、统计口径和复现说明</summary>',
    '<p>本地模拟从示例首帧开始，对 13 个等质量氩原子计算全部 78 对相互作用，无截断、周期边界或恒温器。σ = 3.4 Å，ε = 0.0103 eV，质量为 39.948 u。高斯初速度去除整体平动与转动后，按 33 个自由度缩放至初温。瞬时温度允许波动。</p>',
    '<p>相对偏差取各积分步总能量与初始值的最大绝对差除以初始能量绝对值。可在相同总时长、种子和初温下减小步长检查收敛。原始 XYZ 保留未对齐坐标，能量表按帧保存。预置 ASE 轨迹使用平滑截断与不同初始化，结果不要求逐帧相同。</p>',
    '<p>每帧第一行是粒子数，第二行是注释（可空），之后每行是粒子标签和 X、Y、Z 坐标，用空格分隔。各帧粒子数、标签和顺序须一致。相同标签的粒子交换位置不会被自动识别，请先核对原始顺序。</p>',
    '<pre>2\nframe 1\nAr 0 0 0\nAr 3.7 0 0\n2\nframe 2\nAr 0.1 0 0\nAr 3.6 0 0</pre>',
    '<p>文件需为 UTF-8 文本，最大 15 MB，每帧最多 5,000 个粒子，最多 2,500 帧、共 15 万行坐标。默认假定等间隔采样。未知时间步长请留空，时间轴将按帧显示。请在导入前展开跨周期边界的轨迹。XYZ 注释行不参与计算。</p>',
    '<p>刚体对齐先减去每帧的几何中心，再求相对参考帧的最优旋转，不允许镜像。RMSD、RMSF 和播放器采用所选处理方式。回转半径以几何中心为基准，MSD 使用原坐标。所有粒子等权，球体大小仅作示意。不推断化学键、能量或扩散系数。</p>',
    '<p>示例来自开源 <a href="https://docs.ase-lib.org/about.html" target="_blank" rel="noreferrer">ASE 3.30.0</a> 生成的氩团簇教学轨迹，采用 Lennard-Jones 势和速度 Verlet 积分。共有 161 帧，间隔 0.03 ps。可用 data/dynamics_demo.py 重建。统计定义参考 <a href="https://docs.mdanalysis.org/stable/documentation_pages/analysis/rms.html" target="_blank" rel="noreferrer">MDAnalysis RMS</a> 与 <a href="https://docs.mdanalysis.org/stable/documentation_pages/analysis/msd.html" target="_blank" rel="noreferrer">MSD</a>。</p></details>'
  ].join('')
  let data=null,frame=0,yaw=.78,pitch=.61,track=-1,timer=null,drag=null,points=[],kind='rmsd',unit='Å',token=0,busy=false,span=1,center=[0,0,0],pending=null
  const canvas=$('#dy-space'), c=canvas.getContext('2d'), plot=$('#dy-chart')
  let generated=null
  const clock=i=>data.dt==null?String(i+1):fmt(i*data.dt)+' ps'
  const note=s=>$('#dy-note').textContent=s
  function pause(){clearInterval(timer);timer=null;$('#dy-toggle').textContent='播放'}
  function play(){
    pause()
    $('#dy-toggle').textContent='暂停'
    timer=setInterval(()=>{
      if(!root.isConnected)return pause()
      frame=(frame+1)%data.nframe;paint()
    },1000/Number($('#dy-rate').value))
  }
  function setup(){
    center=[0,0,0]
    for(const row of data.xyz)for(const xyz of row)for(let i=0;i<3;i++)center[i]+=xyz[i]/data.nframe/data.natom
    span=0
    for(const row of data.xyz)for(const xyz of row)span=Math.max(span,Math.hypot(...xyz.map((v,i)=>v-center[i])))
    if(!span)span=1
    $('#dy-track').innerHTML='<option value="-1">选择粒子</option>'+data.labels.map((s,i)=>'<option value="'+i+'">'+e(s)+' · '+(i+1)+'</option>').join('')
    $('#dy-slider').max=data.nframe
    $('#dy-name').textContent=data.name
    const sim=data.simulation
    $('#dy-diagnostic').hidden=$('[data-kind="drift"]').hidden=!sim
    if(sim){
      $('#dy-parameters').innerHTML=['<span>积分步数</span> '+sim.steps,sim.step_fs+' fs',sim.temperature_K+' K','<span>随机种子</span> '+sim.seed].join('　·　')
      $('#dy-energy').innerHTML='<span>最大总能量偏差</span> <strong>'+fmt(sim.max_abs_drift_eV*1e6)+' µeV</strong>　<span>最大相对偏差</span> <strong>'+fmt(sim.max_rel_drift*1e6)+' ppm</strong>'
    }else if(kind==='drift')kind='rmsd'
    $('#dy-summary').textContent=data.nframe+' 帧　'+data.natom+' 个粒子　'+modes[data.mode]+'　参考帧 '+data.reference+(data.dt==null?'　按帧显示':'　时长 '+fmt((data.nframe-1)*data.dt)+' ps')
  }
  function paint(){
    if(!data)return
    const ca=Math.cos(yaw), sa=Math.sin(yaw), cb=Math.cos(pitch), sb=Math.sin(pitch)
    const w=canvas.width,h=canvas.height,k=h*.39/span
    const project=xyz=>{
      const [x,y,z]=xyz.map((v,i)=>v-center[i])
      const d=sa*x+ca*z
      return [w/2+k*(ca*x-sa*z),h/2-k*(cb*y-sb*d),(sb*y+cb*d)/span]
    }
    c.clearRect(0,0,w,h)
    points=data.xyz[frame].map((v,i)=>({i,p:project(v)})).sort((a,b)=>a.p[2]-b.p[2])
    if(track>=0){
      c.beginPath()
      for(let j=Math.max(frame-29,0);j<=frame;j++){
        const [x,y]=project(data.xyz[j][track])
        c.lineTo(x,y)
      }
      c.strokeStyle='#E29B42';c.lineWidth=4;c.stroke()
    }
    const radius=Math.min(43,Math.max(4,168/Math.sqrt(data.natom)))
    for(const {i,p:[x,y,z]} of points){
      const r=radius*(.92+.14*z)
      const highlight=i===track
      const g=c.createRadialGradient(x-.3*r,y-.38*r,.02*r,x,y,r)
      c.globalAlpha=.82+.17*z
      g.addColorStop(0,'#eff7ff')
      g.addColorStop(.29,highlight?'#f7bd63':'#9cb5f2')
      g.addColorStop(.74,highlight?'#e78935':'#526bce')
      g.addColorStop(1,highlight?'#9a4811':'#253c94')
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=g;c.fill()
      if(highlight){c.globalAlpha=1;c.strokeStyle='#bd5f22';c.lineWidth=4;c.stroke()}
    }
    c.globalAlpha=1
    const bar=10**Math.floor(Math.log10(148/k)), len=[5,2,1].find(mult=>bar*mult*k<=148)||1
    c.beginPath();c.moveTo(38,h-41);c.lineTo(38+bar*len*k,h-41);c.strokeStyle='#536385';c.lineWidth=3;c.stroke()
    c.fillStyle='#536385';c.font='23px Arial';c.fillText(fmt(bar*len)+' '+unit,38,h-56)
    $('#dy-rmsd').textContent='RMSD　'+fmt(data.rmsd[frame])+' '+unit
    $('#dy-rg').textContent='回转半径　'+fmt(data.rg[frame])+' '+unit
    $('#dy-position').textContent='第 '+(frame+1)+' / '+data.nframe+' 帧'+(data.dt==null?'':'　'+clock(frame))
    $('#dy-slider').value=frame+1;$('#dy-track').value=track
  }
  async function chart(){
    if(!data)return
    const k=kind
    root.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===k)))
    $('#dy-explain').textContent=help[k]
    const t=data.dt!=null
    const y=k==='drift'?data.simulation.rows.map(row=>row[5]*1e6):data[k],x=y.map((_,i)=>k==='rmsf'?i+1:k==='msd'?i*(data.dt||1):t?i*data.dt:i+1)
    const xlabel=k==='rmsf'?'粒子序号':k==='msd'?'滞后 ('+(t?'ps':'帧')+')':t?'时间 (ps)':'帧序号'
    const ylabel=k==='drift'?'ΔE (µeV)':kinds[k]+' ('+unit+(k==='msd'?'²':'')+')'
    const trace={x,y,type:k==='rmsf'?'bar':'scatter',mode:y.length<14?'lines+markers':'lines',line:{width:2,color:'#465bbb'},marker:{color:'#485fbe'},hovertemplate:xlabel+' %{x:.5g}<br>'+ylabel+' %{y:.5g}<extra></extra>'}
    const layout={template:'plotly_white',height:320,margin:{l:50,r:15,t:18,b:47},font:{family:'Arial, Microsoft YaHei',size:12,color:'#354563'},xaxis:{title:{text:xlabel},automargin:true,gridcolor:'#edf1f6'},yaxis:{title:{text:ylabel},automargin:true,gridcolor:'#e8eef5'}}
    await ctx.plot()
    if(!root.isConnected||k!==kind)return
    await researchPlots({kind:k,title:ylabel}).react(plot,[trace],layout,{responsive:true,displaylogo:false,modeBarButtonsToRemove:['select2d','lasso2d'],toImageButtonOptions:{format:'svg',filename:'trajectory-'+k}})
    plot.removeAllListeners('plotly_click')
    plot.on('plotly_click',event=>{
      const j=event.points[0].pointNumber
      if(k==='rmsf')track=j
      else if(k!=='msd'){pause();frame=j}
      paint()
    })
  }
  async function run(){
    pause()
    const id=++token,fd=new FormData()
    if(generated){
      for(const [key,val] of Object.entries(generated))fd.set(key,val)
    }else{
      if(pending)fd.set('file',pending);else fd.set('demo','1')
      for(const key of ['unit','dt'])fd.set(key,$('#dy-'+key).value)
    }
    fd.set('mode',$('#dy-mode').value)
    fd.set('reference',$('#dy-ref').value)
    busy=true;$('#dy-run').disabled=$('#dy-simulate').disabled=true;$('#dy-result').hidden=true
    note(generated?'正在积分并检查每一步的总能量…':'正在读取 XYZ 并计算轨迹指标…')
    try{
      const result=await api(generated?'dynamics/simulate':'dynamics/run',fd)
      if(id!==token||!root.isConnected)return
      data=result;frame=0;track=-1;unit=data.unit==='A'?'Å':'nm'
      if(data.simulation)$('#dy-dt').value=data.dt
      $('#dy-result').hidden=false
      note(data.warnings.join(' '))
      setup();paint();await chart()
    }catch(ex){if(id===token){note(ex.message);ctx.warn(ex.message)}}
    finally{if(id===token){busy=false;$('#dy-run').disabled=$('#dy-simulate').disabled=false}}
  }
  function choose(file,sim=null){
    generated=sim
    if(sim)kind='drift'
    pending=file;$('#dy-ref').value=1;$('#dy-dt').value=pending?'':'0.03';$('#dy-unit').value='A'
    $('#dy-dt').disabled=$('#dy-unit').disabled=!pending
    return run()
  }
  function save(key){
    if(key==='json')return download(new Blob([JSON.stringify(data)],{type:'application/json'}),'trajectory.json')
    if(key==='xyz')return download(new Blob([data.simulation.xyz_text],{type:'text/plain'}),'argon13-nve.xyz')
    const length=data.unit, mark=data.mode+'_ref'+data.reference
    let rows
    if(key==='energies')rows=[data.simulation.columns,...data.simulation.rows]
    else if(key==='atoms')rows=[['particle','label','rmsf_'+length+'_'+mark],...data.rmsf.map((v,i)=>[i+1,data.labels[i],v])]
    else if(key==='msd')rows=[['lag_frames','lag_ps','origins','msd_raw_'+length+'2'],...data.msd.map((v,i)=>[i,data.dt==null?'':i*data.dt,data.nframe-i,v])]
    else rows=[['frame','time_ps','rmsd_'+length+'_'+mark,'equal_weight_rg_'+length],...data.rmsd.map((v,i)=>[i+1,data.dt==null?'':i*data.dt,v,data.rg[i]])]
    download(new Blob(['\ufeff'+rows.map(row=>row.join(',')).join('\r\n')+'\r\n'],{type:'text/csv'}),'trajectory-'+key+'.csv')
  }
  $('#dy-demo').onclick=()=>choose(null)
  $('#dy-form').onsubmit=ev=>{ev.preventDefault();choose(null,Object.fromEntries(new FormData(ev.target)))}
  $('#dy-form').oninput=()=>{if(!busy)note('模拟参数已修改。点击“运行模拟”生成新轨迹。')}
  $('#dy-upload').onclick=()=>$('#dy-file').click()
  $('#dy-file').onchange=ev=>{const f=ev.target.files[0];ev.target.value='';if(f)choose(f)}
  $('#dy-run').onclick=run
  $('#dy-controls').onchange=()=>{if(!busy){pause();note('参数已变更。点击“重新计算”后将更新下方结果。')}}
  $('#dy-reset').onclick=()=>{yaw=.78;pitch=.61;paint()}
  $('#dy-toggle').onclick=()=>timer?pause():play()
  $('#dy-slider').oninput=ev=>{pause();frame=Number(ev.target.value)-1;paint()}
  $('#dy-rate').onchange=()=>{if(timer)play()}
  $('#dy-track').onchange=ev=>{track=Number(ev.target.value);paint()}
  root.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{kind=b.dataset.kind;chart().catch(ex=>ctx.warn(ex.message))})
  for(const k of ['frames','atoms','msd','json','xyz','energies'])$('#dy-'+k).onclick=()=>save(k)
  canvas.onpointerdown=ev=>{drag={x:ev.clientX,y:ev.clientY,yaw,pitch};canvas.setPointerCapture(ev.pointerId)}
  canvas.onpointermove=ev=>{if(drag){yaw=drag.yaw+(ev.clientX-drag.x)*.012;pitch=drag.pitch+(ev.clientY-drag.y)*.012;paint()}}
  canvas.onpointercancel=()=>{drag=null}
  canvas.onpointerup=ev=>{
    if(!drag)return
    if(Math.hypot(ev.clientX-drag.x,ev.clientY-drag.y)<4){
      const a=canvas.getBoundingClientRect(),x=(ev.clientX-a.left)*canvas.width/a.width,y=(ev.clientY-a.top)*canvas.height/a.height
      const near=points.map(t=>({i:t.i,d:Math.hypot(t.p[0]-x,t.p[1]-y)})).sort((a,b)=>a.d-b.d)[0]
      track=near?.d<55?near.i:-1;paint()
    }
    drag=null
  }
  await choose(null)
}

