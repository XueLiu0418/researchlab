import {researchPlots} from './plot-reading.mjs?v=75c45309f7193f'
// Plot and export the computed node fields. Rows increase with y.
const names={speed:'速度大小',u:'水平速度 u',v:'竖直速度 v',omega:'涡量 ω',psi:'流函数 ψ'}
const seq=[[0,'#192e66'],[.2,'#335c9e'],[.45,'#198eab'],[.7,'#51bbad'],[.88,'#add678'],[1,'#ffda72']]
const div=[[0,'#265896'],[.25,'#68a1c4'],[.5,'#f5f7fa'],[.75,'#ed9f74'],[1,'#b83e2c']]
const fmt=(v,n=4)=>Math.abs(v)>0&&(Math.abs(v)<.001||Math.abs(v)>=1e5)?v.toExponential(2):String(Number(v.toPrecision(n)))
const line=(x,y,name,color='#475db8',dash='solid')=>({x,y,type:'scatter',mode:'lines',name,line:{color,width:2,dash}})
const markers=(x,y,name,color='#d07544')=>({x,y,type:'scatter',mode:'markers',name,marker:{color,size:6,symbol:'circle-open',line:{width:1.4}}})
const number=(id,label,value,min,max,step='any')=>'<label>'+label+'<input name="'+id+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'" required></label>'
const button=(key,label)=>'<button type="button" data-file="'+key+'">'+label+'</button>'
function layout(xt,yt,height=340){
  const axis={automargin:true,gridcolor:'#e7edf3',zerolinecolor:'#becada',tickfont:{size:11}}
  return {height,margin:{l:48,b:50,r:12,t:40},font:{family:'Arial, Microsoft YaHei, sans-serif',size:12,color:'#364964'},
    xaxis:{...axis,title:{text:xt}},yaxis:{...axis,title:{text:yt}},
    legend:{orientation:'h',x:0,y:1.03,yanchor:'bottom',font:{size:11}},hovermode:'closest'}
}
function vectors(d){
  const x=[],y=[],step=Math.max(1,Math.round((d.y.length-1)/8))
  const dist=(d.y[1]-d.y[0])*step*.54
  const vmax=Math.max(...d.speed.map(row=>Math.max(...row)))
  for(let j=Math.ceil(step/2);j<d.y.length-1;j+=step){
    for(let i=Math.ceil(step/2);i<d.x.length-1;i+=step){
      const a=d.x[i],b=d.y[j],s=d.speed[j][i]
      if(s<vmax*.025)continue
      const len=dist*(.4+.6*Math.sqrt(s/vmax)),dx=d.u[j][i]*len/s,dy=d.v[j][i]*len/s
      const h=a+dx/2,k=b+dy/2
      x.push(a-dx/2,h,h-.27*dx+.19*dy,null,h,h-.27*dx-.19*dy,null)
      y.push(b-dy/2,k,k-.27*dy-.19*dx,null,k,k-.27*dy+.19*dx,null)
    }
  }
  return {...line(x,y,'方向','#ffffff'),line:{width:1.2,color:'#ffffff'},hoverinfo:'skip',showlegend:false}
}
function fields(d,key,stream,showVectors,width){
  const lid=d.case==='cavity',a=d[key],max=Math.max(...a.map(r=>Math.max(...r))),min=Math.min(...a.map(r=>Math.min(...r)))
  const magnitude=Math.max(Math.abs(max),Math.abs(min)),signed=min<0&&max>0
  const unit=lid?'':key==='omega'?' (s⁻¹)':key==='psi'?' (m²/s)':' (m/s)'
  const base=layout(lid?'x / L':'x (m)',lid?'y / L':'y (m)',lid?Math.min(510,Math.max(300,width-12)):Math.min(420,Math.max(245,width*.54+80)))
  base.margin={l:45,r:14,b:47,t:16}
  base.xaxis.range=[0,d.x.at(-1)];base.yaxis.range=[0,d.y.at(-1)]
  base.yaxis.scaleanchor='x';base.yaxis.scaleratio=1
  base.xaxis.constrain='domain';base.yaxis.constrain='domain'
  const traces=[{type:'heatmap',x:d.x,y:d.y,z:a,colorscale:signed?div:seq,showscale:true,
    zmin:signed?-magnitude:min,zmax:signed?magnitude:max===min?min+1:max,
    colorbar:{thickness:11,len:.93,tickfont:{size:10},outlinewidth:0},
    hovertemplate:'x %{x:.4g} · y %{y:.4g}<br>'+names[key]+' %{z:.5g}'+unit+'<extra></extra>'}]
  const psi=d.psi,lo=Math.min(...psi.map(r=>Math.min(...r))),hi=Math.max(...psi.map(r=>Math.max(...r)))
  if(stream&&hi>lo){
    const size=(hi-lo)/15
    traces.push({x:d.x,y:d.y,z:psi,type:'contour',autocontour:false,
      contours:{start:lo+size,end:hi-size,size,coloring:'none',showlabels:false},
      line:{color:signed?'rgba(20,45,86,.7)':'rgba(250,254,255,.78)',width:1,smoothing:.8},
      showscale:false,hoverinfo:'skip',showlegend:false})
  }
  if(showVectors){
    const flow=vectors(d)
    if(signed)flow.line.color='#1c3448'
    traces.push(flow)
  }
  return [traces,base,unit]
}
function diagnostics(d,mode){
  const lid=d.case==='cavity',i=(d.y.length-1)/2
  if(lid&&mode==='res'){
    const l=layout('迭代步','涡量方程残差 ∞ 范数',325)
    l.yaxis.type='log'
    const x=d.history.map(v=>v[0]),y=d.history.map(v=>v[1])
    return [[line(x,y,'残差'),line([0,d.step],[d.params.tol,d.params.tol],'容限','#d07544','dot')],l,
      '记录初始值、每 10 步及最后一步的稳态方程残差。收敛判据独立于网格离散误差。']
  }
  if(lid){
    const vertical=mode==='u',q=vertical?d.u.map(r=>r[i]):d.v[i]
    const l=layout(vertical?'y / L':'x / L',vertical?'u / U':'v / U',325)
    const a=[line(d.x,q,vertical?'x = 0.5':'y = 0.5')]
    if(d.reference)a.push(markers([.5],[vertical?d.reference.u:d.reference.v],'Ghia 等 (1982)'))
    return [a,l,d.reference?'空心点为文献中方腔中心的对应速度分量。仅在 Re = 100 时显示。':'水平和竖直速度均以顶盖速度 U 归一化。']
  }
  if(mode==='error'){
    const x=d.y.map(v=>v*1000), y=d.exact.map((v,j)=>d.u[j][0]-v)
    return [[line(x,y,'数值 − 解析')],layout('距下板高度 (mm)','速度差 (m/s)',305),
      '恒定压降下的解析剖面为二次函数，二阶中心差分在网格节点上可达到浮点精度。']
  }
  const x=d.y.map(v=>v*1000)
  return [[line(x,d.exact,'解析解'),markers(x,d.u.map(r=>r[0]),'差分节点')],layout('距下板高度 (mm)','水平速度 (m/s)',305),
    '空心点为数值解，实线为解析解。两者重合时，仍可在“节点误差”中检查数值差。']
}
export async function mount(main,ctx){
  const {api,e,ic,download,warn}=ctx
  main.innerHTML='<section class="cf-lab"></section>'
  const root=main.firstChild,$=s=>root.querySelector(s)
  root.innerHTML=[
    '<div class="cf-head"><div><h1>计算流体力学</h1><small>二维不可压缩流动教学算例 · 固定几何 · 本机求解</small></div>',
    '<div class="cf-tabs"><button data-case="cavity">顶盖驱动方腔</button><button data-case="channel">平行板流动</button><a class="btn main" href="#pulse">脉动血流模拟 '+ic('right')+'</a></div></div>',
    '<form class="cf-box" id="cf-options"><div id="cf-fields"></div><small id="cf-notes"></small></form>',
    '<p id="cf-state" role="status"></p>',
    '<div id="cf-results" hidden><div class="cf-metrics"></div><div class="cf-grid">',
    '<section class="cf-box"><div class="cf-row"><select id="cf-kind" aria-label="流场变量">',
    ...Object.entries(names).map(([k,v])=>'<option value="'+k+'">'+v+'</option>'),
    '</select><label><input type="checkbox" id="cf-lines" checked>流线</label><label><input type="checkbox" id="cf-vectors" checked>方向</label></div>',
    '<div id="cf-map"></div><small id="cf-caption"></small></section>',
    '<section class="cf-box"><div class="cf-tabs" id="cf-plots"></div><div id="cf-chart"></div><small id="cf-explain"></small><div id="cf-check"></div></section>',
    '</div><div class="cf-head cf-download"><strong>导出计算结果</strong><div class="cf-row">',
    button('field','流场 CSV'),button('profile','剖面 CSV'),button('history','残差 CSV'),button('json',ic('down')+' 完整 JSON'),
    '</div></div></div><details class="cf-box cf-help"><summary>数值方法、参照来源与适用范围</summary>',
    '<p>方腔使用边长和顶盖速度归一化，顶盖从左向右匀速运动，其余三壁静止、无滑移，两顶角按静止处理。采用流函数和涡量形式的二维 Navier–Stokes 方程，内部用二阶中心差分，壁面使用 Thom 涡量条件。以正弦变换解离散泊松方程，再用二阶 Heun 方法迭代到稳态。</p>',
    '<p>网格步长 h = 1 / (N − 1)，伪时间步长为 min(0.16 Re h², 0.38 h)。残差取内部各节点 |∇²ω/Re − u∂ω/∂x − v∂ω/∂y| 的最大值。速度由流函数差分得到。四个角的涡量在计算中不用，导出时取 0 占位。角点附近的涡量不宜作为定量依据。</p>',
    '<p>平行板模型假设流体为牛顿流体，流动稳态且充分发展，固定壁面无滑移。G = −dp/dx 为正，求解 −μu″ = G，并与 u(y) = Gy(H−y)/(2μ) 比较。流量为单位板宽流量，数值积分使用梯形法。水平方向只为展示而延展，未模拟入口发展过程。</p>',
    '<p>本模块用于通用教学和数值复核，不适用于真实复杂几何、湍流、临床血流预测或工程认证。可结合不同网格下的中心速度、残差与误差共同判断。</p>',
    '<p>参考 <a href="https://www.openfoam.com/documentation/tutorial-guide/2-incompressible-flow/2.1-lid-driven-cavity-flow" target="_blank" rel="noreferrer">OpenFOAM 方腔算例</a>、<a href="https://doi.org/10.1016/0021-9991(82)90058-4" target="_blank" rel="noreferrer">Ghia 等中心速度表</a>、<a href="https://mfix.netl.doe.gov/doc/vvuq-manual/main/html/fluid/fld-01.html" target="_blank" rel="noreferrer">MFiX 平行板验证</a>。本机求解采用 NumPy 和 SciPy 实现。</p></details>'
  ].join('')
  let kind='cavity',d=null,serial=0,tab='res'
  const opts={responsive:true,displaylogo:false,modeBarButtonsToRemove:['lasso2d','select2d'],toImageButtonOptions:{format:'svg',filename:'flow'}}
  function controls(){
    const lid=kind==='cavity'
    root.querySelectorAll('[data-case]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.case===kind)))
    $('#cf-fields').innerHTML='<label>纵向网格节点<select name="n"><option>25</option><option>33</option><option selected>49</option><option>65</option></select></label>'+
      (lid?number('re','雷诺数 Re',100,10,200)+number('max_steps','迭代步数上限',8000,10,12000,1)+
        '<label>残差容限<select name="tol"><option value="0.001">10⁻³</option><option value="0.00001" selected>10⁻⁵</option><option value="0.0000001">10⁻⁷</option></select></label>':
       number('gap_mm','板间距 (mm)',10,.1,100)+number('viscosity_mpas','动力黏度 (mPa·s)',1,.1,200)+number('gradient','压降梯度 (Pa/m)',1,.01,100))+
      '<button type="submit" class="main">计算流场</button>'
    $('#cf-notes').textContent=lid?'单位方腔，顶盖向右运动。Re 取 10 至 200，网格为 N × N。调节网格可比较离散误差。':'静止平板间的充分发展层流。输入正压降梯度，求解剖面并与解析基准比较。'
  }
  async function map(){
    if(!d)return
    const key=$('#cf-kind').value,vector=$('#cf-vectors').checked,stream=$('#cf-lines').checked
    const [traces,l,unit]=fields(d,key,stream,vector,$('#cf-map').clientWidth)
    $('#cf-caption').textContent=names[key]+(d.case==='cavity'?'（无量纲）':unit)+'。'+(stream?'流线沿流函数等值线绘制。':'')+(vector?'箭头表示局部方向，长度压缩显示，极低速处省略。':'')
    await researchPlots({title:names[key]}).react($('#cf-map'),traces,l,opts)
  }
  async function graph(){
    if(!d)return
    root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)))
    const [a,l,help]=diagnostics(d,tab)
    $('#cf-explain').textContent=help
    await researchPlots().react($('#cf-chart'),a,l,opts)
  }
  async function solve(){
    const id=++serial
    $('#cf-results').hidden=true
    $('#cf-state').textContent='正在本机求解…'
    $('#cf-state').classList.remove('cf-warn')
    $('#cf-options button').disabled=true
    const payload={case:kind,...Object.fromEntries(new FormData($('#cf-options')))}
    try{
      const [r]=await Promise.all([api('cfd/run',payload),ctx.plot()])
      if(id!==serial||!root.isConnected)return
      d=r
      const lid=r.case==='cavity',n=r.params.n
      tab=lid?'res':'profile'
      $('#cf-state').textContent=(lid?(r.converged?'稳态残差已达容限':'达到步数上限，尚未收敛。下方为最后一步结果，请增加步数或放宽容限'):'已完成三对角方程求解与解析核对')+'　·　'+r.x.length+' × '+r.y.length+' 个节点　·　'+fmt(r.seconds)+' s'
      $('#cf-state').classList.toggle('cf-warn',lid&&!r.converged)
      const metrics=lid?[['雷诺数',r.params.re],['迭代步数',r.step],['稳态残差',fmt(r.residual)],['中心水平速度',fmt(r.centre[0])]]:
        [['峰值速度 (m/s)',fmt(r.peak)],['单位宽度流量 (m²/s)',fmt(r.flux)],['节点最大绝对误差 (m/s)',fmt(r.max_error)],['流量相对误差',fmt(100*r.flux_error)+'%']]
      $('.cf-metrics').innerHTML=metrics.map(([k,v])=>'<div><small>'+k+'</small><strong>'+e(v)+'</strong></div>').join('')
      const tabs=lid?{res:'迭代残差',u:'竖直中线 u',v:'水平中线 v'}:{profile:'速度剖面',error:'节点误差'}
      $('#cf-plots').innerHTML=Object.entries(tabs).map(([k,v])=>'<button data-tab="'+k+'">'+v+'</button>').join('')
      $('#cf-check').textContent=lid?'内部最大散度 '+fmt(r.divergence)+'，主涡中心约为 ('+r.vortex.map(v=>fmt(v)).join(', ')+')。'+
        (r.reference?'与 Re = 100 文献中心速度的绝对差为 Δu = '+fmt(r.reference.difference_u)+'，Δv = '+fmt(r.reference.difference_v)+'。':''):
        '解析单位宽度流量为 '+fmt(r.flux_exact)+' m²/s。梯形积分近似带来网格误差，可加密网格查看变化。'
      $('[data-file="history"]').hidden=!lid
      $('#cf-results').hidden=false
      await Promise.all([map(),graph()])
    }catch(ex){if(id===serial){$('#cf-state').textContent=ex.message;$('#cf-state').classList.add('cf-warn');warn(ex.message)}}
    finally{if(id===serial)$('#cf-options button').disabled=false}
  }
  function save(key){
    if(!d)return
    const prefix='cfd-'+d.case
    if(key==='json')return download(new Blob([JSON.stringify(d)],{type:'application/json'}),prefix+'.json')
    const rows=[],lid=d.case==='cavity',mid=(d.y.length-1)/2
    if(key==='history'&&lid)rows.push(['iteration','residual_inf'],...d.history)
    else if(key==='profile'){
      if(lid)rows.push(['position_over_L','u_over_U_at_x_half','v_over_U_at_y_half'],...d.y.map((y,j)=>[y,d.u[j][mid],d.v[mid][j]]))
      else rows.push(['y_m','u_numeric_m_s','u_exact_m_s','u_difference_m_s'],...d.y.map((y,j)=>[y,d.u[j][0],d.exact[j],d.u[j][0]-d.exact[j]]))
    }else{
      rows.push(lid?['x_over_L','y_over_L','u_over_U','v_over_U','speed_over_U','psi_over_UL','omega_L_over_U']:['x_m','y_m','u_m_s','v_m_s','speed_m_s','psi_m2_s','omega_s-1'])
      d.y.forEach((y,j)=>d.x.forEach((x,i)=>rows.push([x,y,d.u[j][i],d.v[j][i],d.speed[j][i],d.psi[j][i],d.omega[j][i]])))
    }
    download(new Blob(['\ufeff'+rows.map(r=>r.join(',')).join('\r\n')+'\r\n'],{type:'text/csv'}),prefix+'-'+key+'.csv')
  }
  $('#cf-options').onsubmit=ev=>{ev.preventDefault();solve()}
  $('#cf-options').oninput=()=>{serial++;$('#cf-options button').disabled=false;$('#cf-state').textContent='参数已修改，请点击“计算流场”更新结果。';$('#cf-results').hidden=true}
  root.onclick=ev=>{
    const b=ev.target.closest('button')
    if(!b)return
    if(b.dataset.case){kind=b.dataset.case;controls();solve()}
    else if(b.dataset.tab){tab=b.dataset.tab;graph().catch(ex=>warn(ex.message))}
    else if(b.dataset.file)save(b.dataset.file)
  }
  for(const key of ['kind','lines','vectors'])$('#cf-'+key).onchange=()=>map().catch(ex=>warn(ex.message))
  controls();await solve()
}
