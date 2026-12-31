import {surfaceReading,sliceReading} from './view-readings.mjs?v=6c2d9b324fe704'
import {after} from './prediction-reading.mjs?v=6c2d9b324fe704'
// Tracking the original voxel-grid indices preserves registration on export.
export async function mount(main,ctx){
 const {api,e,ic,work,warn,download}=ctx;
 const dom=document.createElement('div');dom.className='rcLab';main.replaceChildren(dom);
 const $=s=>dom.querySelector(s);
 let info=null,build=null,position=[],epoch=0,timer,lastMask=false,previous=null;
 dom.innerHTML=`<div class="bar"><a href="#home">${ic('left')} 返回工作台</a><a href="/api/reconstruct/guide" download>3D Slicer 使用指南 ${ic('down')}</a></div>
 <div class="pagehead"><h1>三维重建与分割</h1><p>从 NIfTI 标签图或灰度阈值建立三维表面。可在 3D Slicer 中继续编辑，并将复核后的分割导回。</p></div>
 <section class="rcSource box"><label>影像来源<select id="rcSource"><option value="brain1">公开脑部影像 · brain1</option><option value="brain2">公开脑部影像 · brain2</option><option value="upload">本地 NIfTI 文件</option></select></label>
 <div id="rcIntro"><strong>PyRadiomics 公开测试数据</strong><small>示例包含原图与人工标签。<a href="https://github.com/AIM-Harvard/pyradiomics/releases/tag/v1.0" target="_blank" rel="noopener">查看来源 ↗</a></small></div>
 <div id="rcFiles" hidden><label>三维图像<input type="file" id="rcImage" accept=".nii,.nii.gz"></label><label>标签图（可选）<input type="file" id="rcMask" accept=".nii,.nii.gz"></label></div>
 <button id="rcOpen" class="main">${ic('upload')} 载入影像</button></section>
 <small>仅使用已去标识化的三维 .nii 或 .nii.gz，合计最多 50 MB。影像在本机内存中保留至多 15 分钟，切换页面后请重新载入。仅供科研教学，不能用于诊断、手术规划或器械制作。</small>
 <div id="rcStudio"></div>`;
 async function release(){
   clearTimeout(timer);epoch++;
   if($('#rcMesh')&&window.Plotly)window.Plotly.purge($('#rcMesh'));
   if(info){const token=info.token;info=null;await api('reconstruct/close',{token}).catch(()=>{})}
 }
 window.addEventListener('hashchange',release,{once:true});
 const clear=()=>{release();build=null;lastMask=false;previous=null;$('#rcStudio').replaceChildren()};
 $('#rcImage').onchange=clear;$('#rcMask').onchange=clear;
 $('#rcSource').onchange=()=>{
   clear();const local=$('#rcSource').value==='upload';
   $('#rcFiles').hidden=!local;$('#rcIntro').hidden=local;
   if(!local)open();
 };
 function open(){
    return work('核对影像尺寸、方向与标签',async()=>{
      const fd=new FormData(),which=$('#rcSource').value;
      if(which==='upload'){
        const image=$('#rcImage').files[0],mask=$('#rcMask').files[0];
        if(!image)return warn('请先选择原始影像。');
        if(image.size+(mask?.size||0)>50*1024**2)return warn('文件合计超过 50 MB。');
        fd.set('image',image);if(mask)fd.set('mask',mask);
      }else fd.set('demo',which);
      clear();
      info=await api('reconstruct/open',fd);
      if(!dom.isConnected)return release();
      position=[...info.center];render();show(info.preview);
      if(info.labels.length)await calculate();
    });
 }
 const fmt=n=>Number(n.toPrecision(6)).toLocaleString('en-US',{maximumSignificantDigits:6});
 const planeAxes=[[0,1],[0,2],[1,2]];
 function render(){
  const {shape,spacing,labels,unit,flags,codes}=info;
  const names={S:'横断',I:'横断',P:'冠状',A:'冠状',R:'矢状',L:'矢状'};
  $('#rcStudio').innerHTML=`<div class="rcGrid">
  <section class="box rcControls"><h2>分割设置</h2>
  <label>分割来源<select id="rcMode">${labels.length?'<option value="label">已有标签图</option>':''}<option value="threshold">灰度阈值</option></select></label>
  <label id="rcLabels">标签值<select id="rcLabel"><option value="0">合并全部正标签</option>${labels.map(n=>`<option value="${n}">标签 ${n}</option>`).join('')}</select></label>
  <div id="rcRange" hidden><div class="rcNumbers"><label>灰度下限<input type="number" step="any" id="rcLow" value="${info.default_low}"></label><label>灰度上限<input type="number" step="any" id="rcHigh" value="${info.high}"></label></div><small>原始范围　${fmt(info.low)} 至 ${fmt(info.high)}。默认下限为第 85 百分位。</small></div>
  <label>保留区域<select id="rcKeep"><option value="all">所有连通区域</option><option value="largest">最大连通区域</option><option value="seed">十字线所在区域</option></select></label>
  <small>使用 6 邻域。点击任意切面改变中心，或拖动滑块逐层核对。阈值只按灰度筛选，需人工复核。</small>
  <button class="main" id="rcBuild">${ic('spark')} 生成三维表面</button>
  <div class="rcAttrs"><strong>图像信息</strong><small>尺寸　${shape.join(' × ')}<br>轴向　${codes.join(' / ')}<br>间距　${spacing.map(fmt).join(' × ')} ${unit==='unknown'?'（单位未知）':e(unit)}</small></div></section>
  <section class="box rcViewer">
    <div class="rcRow"><h2>三维表面</h2><small id="rcCounts">载入中</small></div>
    <div id="rcMesh"></div>
    <small id="rcMeta"></small>
  </section></div>
  <section class="box rcReview"><div class="rcRow"><h2>正交切面</h2><span id="rcAt"></span><label><input type="checkbox" id="rcShow" checked> 叠加分割</label></div>
    <div class="rcPlanes">${[2,1,0].map((k,i)=>`<div><div class="rcSlice"><div class="rcPic" id="rcFrame${i}"><img alt="${names[codes[k]]}面"><i></i><b></b></div></div><div class="rcRow"><span>${names[codes[k]]}面 · ${'IJK'[k]}</span><output id="rcValue${k}"></output></div><input aria-label="${names[codes[k]]}面位置" type="range" id="rcSlide${k}" min="0" max="${shape[k]-1}" value="${position[k]}"></div>`).join('')}</div>
    <div id="rcNotes">${flags.map(t=>`<small>${e(t)}</small>`).join('')}<small id="rcEdge"></small></div>
    <label class="rcChecked"><input type="checkbox" id="rcReview">我已复核分割范围、方向及空间单位，了解该结果仅供研究。</label>
    <div class="rcExports"><button data-kind="mask">${ic('down')} NIfTI 掩膜</button><button data-kind="stl">${ic('down')} STL 表面</button><button data-kind="slicer" class="main">${ic('down')} 3D Slicer 编辑包</button><button data-kind="radiomics">转入影像组学 ${ic('right')}</button></div>
    <details><summary>在 3D Slicer 中修订与导回</summary><p>解压编辑包，将 case_image.nii.gz 作为 Volume、case_mask.nii.gz 作为 Segmentation 载入。用 Segment Editor 修订，导出时选原图为参考几何并保存 NIfTI 标签图。返回上方“本地 NIfTI 文件”载入原图与新掩膜。</p><p>包内附操作说明和可选手动加载脚本。STL 仅用于展示，采用 RAS 坐标且不携带单位。不会自动启动 Slicer。</p></details>
  </section>`;
  const toggle=()=>{
    const threshold=$('#rcMode').value==='threshold';$('#rcRange').hidden=!threshold;$('#rcLabels').hidden=threshold;
  };
  toggle();$('#rcKeep').value=labels.length?'all':'largest';
  $('#rcBuild').onclick=()=>work('计算连通域与等值表面',calculate);
  dom.querySelectorAll('.rcControls input,.rcControls select').forEach(node=>node.onchange=()=>{
    toggle();invalidate();
  });
  $('#rcReview').onchange=buttons;
  $('#rcShow').onchange=schedule;
  for(let k=0;k<3;k++)$('#rcSlide'+k).oninput=ev=>{
    position[k]=Number(ev.target.value);move();
  };
  planeAxes.forEach(([a,b],i)=>{
   const frame=$('#rcFrame'+i);
   frame.onclick=ev=>{
    const rect=frame.getBoundingClientRect();
    position[a]=Math.max(0,Math.min(shape[a]-1,Math.floor((ev.clientX-rect.left)/rect.width*shape[a])));
    position[b]=Math.max(0,Math.min(shape[b]-1,Math.floor((1-(ev.clientY-rect.top)/rect.height)*shape[b])));
    move();
   };
  });
  dom.querySelectorAll('[data-kind]').forEach(button=>button.onclick=()=>work('正在生成本地文件',()=>exportData(button.dataset.kind)));
  invalidate();
 }
 function move(){
   if(build&&$('#rcKeep').value==='seed')$('#rcMeta').textContent='当前网格仍对应上次生成的种子点。需要按新位置分割时请重新生成。';
   schedule();
 }
 function buttons(){
   dom.querySelectorAll('[data-kind]').forEach(b=>b.disabled=!build||!$('#rcReview').checked);
 }
 function invalidate(){
   build=null;after($('.rcGrid'),'');if(previous)after($('.rcPlanes'),sliceReading(info,previous,{stale:lastMask,hasMask:false}));$('#rcReview').checked=false;buttons();
   $('#rcCounts').textContent='尚未生成';$('#rcMeta').textContent='切面保留上一次生成的掩膜，更新设置后请重新生成。';
   if(window.Plotly)window.Plotly.purge($('#rcMesh'));
   $('#rcMesh').innerHTML='<div class="rcEmpty">调整左侧设置后生成三维表面</div>';
 }
 function show(preview){
   const shape=info.shape;
   planeAxes.forEach(([a,b],i)=>{
     const frame=$('#rcFrame'+i),img=frame.querySelector('img');
     img.src=preview.images[i];img.draggable=false;
     frame.querySelector('i').style.left=(position[a]+.5)/shape[a]*100+'%';
     frame.querySelector('b').style.top=(1-(position[b]+.5)/shape[b])*100+'%';
   });
   for(let k=0;k<3;k++){
     $('#rcValue'+k).textContent=(position[k]+1)+' / '+shape[k];$('#rcSlide'+k).value=position[k];
   }
   previous={...preview,position:[...position],paint:$('#rcShow').checked&&lastMask?'fill':'none'}
   after($('.rcPlanes'),sliceReading(info,previous,{hasMask:!!build,stale:lastMask&&!build}))
   $('#rcAt').textContent='中心灰度 '+fmt(preview.value)+'　·　'+(build?(preview.inside?'分割内':'分割外'):(lastMask?'请更新分割':'未生成分割'));
 }
 function schedule(){
   clearTimeout(timer);const rev=++epoch;
   timer=setTimeout(async()=>{
    try{
     const data=await api('reconstruct/slices',{token:info.token,position,overlay:$('#rcShow').checked});
     if(epoch===rev&&dom.isConnected)show(data);
    }catch(err){warn(err.message)}
   },80);
 }
 async function calculate(){
   const payload={token:info.token,mode:$('#rcMode').value,keep:$('#rcKeep').value,position,label:Number($('#rcLabel').value),low:$('#rcLow').value,high:$('#rcHigh').value};
   invalidate();
   build=await api('reconstruct/build',payload);
   if(!dom.isConnected)return;
   lastMask=true;after($('.rcGrid'),surfaceReading(info,[build],{closed:false}));$('#rcShow').checked=true;schedule();
   $('#rcCounts').textContent=fmt(build.voxels)+' 体素　·　'+fmt(build.faces)+' 个三角面';
   $('#rcMeta').textContent='体积 '+fmt(build.volume)+' '+(info.unit==='unknown'?'坐标单位³':info.unit+'³')+'　·　保留 '+build.retained+' / '+build.candidates+' 个区域　·　拖动旋转，滚轮缩放';
   $('#rcEdge').textContent=build.edge?'区域接触原图边缘。表面以零值外壳封闭，需检查截断。':'';
   const buf=await (await fetchPart('mesh')).arrayBuffer();
   if(!dom.isConnected)return;
   const v=new Float32Array(buf,0,3*build.vertices),f=new Int32Array(buf,12*build.vertices);
   await drawMesh($('#rcMesh'),v,f,ctx);
 }
 function fetchPart(kind){
   return api('reconstruct/download',{kind,token:info.token,revision:build.revision,reviewed:$('#rcReview').checked},true);
 }
 async function exportData(kind){
   if(!build||!$('#rcReview').checked)return warn('请先复核当前区域。');
   if(kind==='radiomics'){
     const image=await fetchPart('image'),mask=await fetchPart('mask');
     if(image.size+mask.size>50*1024**2)return warn('导出文件大于 50 MB，请先下载掩膜并使用原始压缩影像导入。');
     const mod=await import('./radiomics.js?v=6c2d9b324fe704');
     mod.receive([new File([image],'case_image.nii.gz'),new File([mask],'case_mask.nii.gz')]);ctx.go('radiomics');return;
   }
   download(await fetchPart(kind),{mask:'case_mask.nii.gz',stl:'surface_RAS.stl',slicer:'Slicer_ROI.zip'}[kind]);
 }
 $('#rcOpen').onclick=open;await open();
}

async function drawMesh(el,v,f,ctx){
 el.replaceChildren();
 try{
   const gl=document.createElement('canvas').getContext('webgl');
   if(!gl)throw Error('webgl');
   gl.getExtension('WEBGL_lose_context')?.loseContext();
   await ctx.plot();
   if(!el.isConnected)return;
   const coord=(array,offset)=>Array.from({length:array.length/3},(_,i)=>array[3*i+offset]);
   const axis={visible:false,showgrid:false,showbackground:false};
   await window.Plotly.newPlot(el,[{type:'mesh3d',x:coord(v,0),y:coord(v,1),z:coord(v,2),i:coord(f,0),j:coord(f,1),k:coord(f,2),color:'#62c7cd',flatshading:false,hoverinfo:'skip',lighting:{ambient:.4,diffuse:.88,specular:.4,roughness:.58},lightposition:{x:100,y:50,z:160}}],{
     paper_bgcolor:'#101b2c',height:370,margin:{l:0,r:0,b:0,t:0},scene:{bgcolor:'#101b2c',xaxis:axis,yaxis:axis,zaxis:axis,aspectmode:'data',camera:{eye:{x:1.1,y:1.35,z:.95}},dragmode:'orbit'}},{responsive:true,displayModeBar:false,scrollZoom:true});
 }catch(err){
   if(window.Plotly)window.Plotly.purge(el);
   software(el,v,f);
 }
}

// CPU path for embedded browsers without WebGL. Draw all facets in depth order.
function software(el,v,f){
 el.innerHTML='<canvas aria-label="可旋转的 ROI 网格"></canvas>';
 const canvas=el.firstChild;canvas.width=1100;canvas.height=740;
 const c=canvas.getContext('2d'),lo=[Infinity,Infinity,Infinity],hi=lo.map(a=>-a);
 for(let i=0;i<v.length;i++){lo[i%3]=Math.min(lo[i%3],v[i]);hi[i%3]=Math.max(hi[i%3],v[i])}
 const center=lo.map((n,i)=>(n+hi[i])/2), span=Math.max(...hi.map((n,i)=>n-lo[i]))||1;
 let a=.62,b=-.5,zoom=1,drag=null,raf=0;
 const P=new Float32Array(v.length),order=Array.from({length:f.length/3},(_,i)=>i*3),depth=new Float32Array(f.length);
 function paint(){
   raf=0;const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),scale=500*zoom/span;
   for(let i=0;i<v.length;i+=3){
    const x=(v[i]-center[0])*scale,y=(v[i+1]-center[1])*scale,z=(v[i+2]-center[2])*scale;
    const dy=sa*x+ca*y;P[i]=550+ca*x-sa*y;P[i+1]=370+sb*dy-cb*z;P[i+2]=cb*dy+sb*z;
   }
   c.clearRect(0,0,1100,740);
   for(let i=0;i<f.length;i+=3)depth[i]=P[3*f[i]+2]+P[3*f[i+1]+2]+P[3*f[i+2]+2];
   order.sort((i,j)=>depth[i]-depth[j]);
   for(const i of order){
    const p=3*f[i],q=3*f[i+1],r=3*f[i+2];
    const ux=P[q]-P[p],uy=P[q+1]-P[p+1],uz=P[q+2]-P[p+2],vx=P[r]-P[p],vy=P[r+1]-P[p+1],vz=P[r+2]-P[p+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const t=.3+.7*Math.abs((-.3*nx-.55*ny+.78*nz)/(Math.hypot(nx,ny,nz)||1));
    c.fillStyle=c.strokeStyle=`rgb(${Math.round(90*t)},${Math.round(201*t)},${Math.round(211*t)})`;
    c.beginPath();c.moveTo(P[p],P[p+1]);c.lineTo(P[q],P[q+1]);c.lineTo(P[r],P[r+1]);c.closePath();c.fill();c.stroke();
   }
 }
 const redraw=()=>{if(!raf)raf=requestAnimationFrame(paint)};
 canvas.onpointerdown=ev=>{drag=[ev.clientX,ev.clientY,a,b];canvas.setPointerCapture(ev.pointerId)};
 canvas.onpointermove=ev=>{if(!drag)return;a=drag[2]+(ev.clientX-drag[0])*.012;b=drag[3]+(ev.clientY-drag[1])*.012;redraw()};
 canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
 canvas.onwheel=ev=>{ev.preventDefault();zoom=Math.max(.25,Math.min(4,zoom*Math.exp(-ev.deltaY*.001)));redraw()};
 paint();
}
