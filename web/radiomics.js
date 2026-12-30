import {caseRead} from './research-reading.mjs?v=70f782790b3a66'
import {mountVisual} from './radio-studio.mjs?v=70f782790b3a66'
// One browser-local workspace. Images and measurements are not stored in browser storage.
let incoming=null;
export function receive(pair){
 incoming=pair;
 setTimeout(()=>{if(incoming===pair)incoming=null},60000);
}
export async function mount(main,ctx){
 const {api,work,warn,ic,e}=ctx;
 if(!document.getElementById('radio-style')){
  let css=document.createElement('link'); css.id='radio-style';css.rel='stylesheet';css.href='/researchlab/web/radiomics.css?v=70f782790b3a66';document.head.append(css);
 }
 const dom=document.createElement('div');dom.className='radLab';main.replaceChildren(dom);
 const $=s=>dom.querySelector(s);
 let demo=true, batch=null, generation=0;
 dom.innerHTML=`<div class="bar"><a href="#home">${ic('left')} 返回工作台</a><a href="/api/radiomics/sample/source.md" download>数据来源与特征定义 ${ic('down')}</a></div>
 <div class="pagehead"><h1>影像组学</h1><p>配对影像与分割掩膜，核查感兴趣区域（ROI），逐例提取形状、灰度和纹理特征。</p></div>
 <section class="radInputs box">
 <div class="radTabs"><button id="rdDemo" aria-pressed="true">公开示例</button><button id="rdOwn" aria-pressed="false">本地影像</button></div>
 <div id="rdPublic"><strong>PyRadiomics　·　脑部影像与掩膜</strong><small>2 例三维 NIfTI，源自官方测试集。<a href="https://github.com/AIM-Harvard/pyradiomics/releases/tag/v1.0" target="_blank" rel="noopener">原始数据 ↗</a></small></div>
 <div id="rdUpload" hidden><div class="radFiles"><label>原始影像<input type="file" id="rdImages" multiple accept=".nii,.nii.gz,.png"></label><label>分割掩膜<input type="file" id="rdMasks" multiple accept=".nii,.nii.gz,.png"></label></div><small>按同名编号配对，如 P01_image.nii.gz 和 P01_mask.nii.gz。每批 1–60 对，合计最多 50 MB。仅限去标识化 NIfTI 或单通道 PNG。已有掩膜需与原图配准。</small></div>
 <div class="radSettings"><label>灰度箱数<select id="rdBins"><option>8</option><option>16</option><option selected>32</option><option>64</option></select></label><label>ROI 标签（0 合并所有正值）<input id="rdLabel" type="number" min="0" max="16777215" step="1" value="0"></label><button class="main" id="rdRun">${ic('spark')} 提取特征</button></div>
 </section><section id="rdResults" aria-live="polite"></section>`;
 const mode=v=>{
    demo=v;$('#rdUpload').hidden=v;$('#rdPublic').hidden=!v;
    $('#rdDemo').setAttribute('aria-pressed',v);$('#rdOwn').setAttribute('aria-pressed',!v);
    reset();if(v){$('#rdLabel').value='0';run()}
 };
 const reset=()=>{generation++;batch=null;$('#rdResults').innerHTML=''};
 $('#rdDemo').onclick=()=>mode(true);$('#rdOwn').onclick=()=>mode(false);
 dom.querySelectorAll('.radInputs input,.radInputs select').forEach(el=>el.onchange=reset);
 const num=v=>v==null?'—':Number(v.toPrecision(6)).toLocaleString('en-US',{maximumSignificantDigits:6});
 function save(data,name,type='text/csv;charset=utf-8'){
   const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([data],{type}));link.download=name;link.click();
   setTimeout(()=>URL.revokeObjectURL(link.href),2000);
 }
 function featureCsv(outcome){
   const head=['case_id',...batch.columns];if(outcome)head.push('outcome');
   const rows=batch.cases.map(c=>[c.id,...batch.columns.map(k=>c.features[k]??''),...(outcome?[outcome.get(c.id)]:[])]);
   return '\uFEFF'+[head,...rows].map(x=>x.join(',')).join('\r\n');
 }
 function showCase(i){
  const c=batch.cases[i],is3=c.shape.length===3;
  const unit={unknown:'原坐标单位',mm:'mm',meter:'m',micron:'μm',px:'像素'}[c.unit]||c.unit;
  const hist=c.histogram,peak=Math.max(...hist);
  $('#rdCaseView').innerHTML=`<div>
    <div class="radCanvas"><img src="${c.preview.overlay}" alt="感兴趣区域叠加预览"><label><input type="checkbox" checked id="rdOverlay">显示掩膜</label></div>
    <small>${is3?'ROI 最大层面 · 第 '+c.preview.slice+' / '+c.shape[2]+' 层':'二维灰度图'}　·　预览仅供核对位置</small>${caseRead(c,false)}
   </div><div class="radProfile">
    <div class="radMeasures">${[['ROI '+(is3?'体素数':'像素数'),num(c.features.roi_count)],['灰度均值',num(c.features.mean)],['纹理方向',c.directions],['灰度熵',num(c.features.entropy)+' bit']].map(([t,v])=>`<div><small>${t}</small><strong>${v}</strong></div>`).join('')}</div>
    <h3>ROI 灰度分布</h3><div class="radHist" role="img" aria-label="灰度分箱计数">${hist.map((n,k)=>`<i title="第 ${k+1} 箱 · ${n}" style="height:${100*n/peak}%"></i>`).join('')}</div>
    <div class="radLegend"><span>${num(c.features.min)}</span><span>${hist.length} 箱</span><span>${num(c.features.max)}</span></div>
    <small>尺寸　${c.shape.join(' × ')}　间距　${c.spacing.map(num).join(' × ')} ${e(unit)}</small>
    ${caseRead(c,true)}<div class="radQC"><strong>质控提示</strong>${[...batch.warnings,...c.flags].map(t=>`<small>${e(t)}</small>`).join('')||'<small>几何信息与掩膜标签检查通过，仍需人工复核。</small>'}</div>
   </div>`;
  $('#rdOverlay').onchange=ev=>{$('.radCanvas img').src=c.preview[ev.target.checked?'overlay':'raw']};
 }
 function display(form,cache=null){
   const {cases,columns,labels,methods}=batch;
   $('#rdResults').innerHTML=`<div id="rdStudio" class="lx" translate="no"></div><section class="box">
    <div class="radTop"><h2>分割与质控</h2><select id="rdCase" aria-label="选择病例">${cases.map((c,i)=>`<option value="${i}">${e(c.id)}</option>`).join('')}</select></div>
    <div id="rdCaseView"></div>
    ${demo?`<div class="radSamples">下载样例　${cases.map(c=>`<a download href="/api/radiomics/sample/${c.id}_image.nii.gz">${c.id} 影像</a><a download href="/api/radiomics/sample/${c.id}_label.nii.gz">掩膜</a>`).join('')}</div>`:''}
   </section>
   <section class="box">
    <div class="radTop"><h2>影像特征表</h2><div class="actions"><button id="rdLog">下载质控记录</button><button class="main" id="rdCsv">${ic('down')} 导出 CSV</button></div></div>
    <small>${cases.length} 例，${columns.length} 个特征。下表按特征展示，下载表每行对应一例。离开前请下载结果。</small>
    <div class="scroll radTable"><table><thead><tr><th>类别</th><th>特征</th><th>字段</th>${cases.map(c=>`<th>${e(c.id)}</th>`).join('')}</tr></thead><tbody>${columns.map((k,i)=>`<tr><td>${i<5?'形状':k.startsWith('glcm_')?'纹理':'一阶'}</td><td>${e(labels[k])}</td><td>${e(k)}</td>${cases.map(c=>`<td>${num(c.features[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="radNext"><button id="rdStats">转入描述统计 ${ic('right')}</button><button id="rdModel">合并结局并建模 ${ic('right')}</button></div>
    <div id="rdMerge" hidden><label>粘贴去标识化编号和二元结局，每行一例，用逗号或制表符分隔<textarea rows="4" id="rdOutcomes" placeholder="case_id,outcome&#10;P01,1&#10;P02,0"></textarea></label>
     <small>需 20 例以上、每类至少 5 例且一人一行。请提前指定测量时点并检查编号与结局，避免标签泄漏。两例公共数据仅供特征演示。</small><button id="rdStart">转入临床预测模型</button></div>
    <details><summary>提取方法与适用范围</summary>${methods.map(x=>`<p>${e(x)}</p>`).join('')}</details>
   </section>`;
   const studio=mountVisual($('#rdStudio'),ctx,batch,form,i=>{$('#rdCase').value=i;showCase(i)},cache);
   $('#rdCase').onchange=ev=>{const k=Number(ev.target.value);showCase(k);studio.selectCase(k)};showCase(0);
   $('#rdCsv').onclick=()=>save(featureCsv(),'radiomics_features.csv');
   $('#rdLog').onclick=()=>save(JSON.stringify({...batch,cases:cases.map(({preview,...rest})=>({...rest,slice:preview.slice}))},null,2),'radiomics_qc.json','application/json');
   $('#rdStats').onclick=()=>ctx.analyze('stats',new File([featureCsv()],'features.csv'),'对全部影像特征做描述统计');
   $('#rdModel').onclick=()=>{$('#rdMerge').hidden=!$('#rdMerge').hidden;if(!$('#rdMerge').hidden)$('#rdMerge').scrollIntoView({block:'nearest'})};
   $('#rdStart').onclick=()=>{
    const entries=$('#rdOutcomes').value.trim().split(/\r?\n/).map(s=>s.split(/[,\t，]/).map(x=>x.trim()));
    if(entries[0][0]==='case_id')entries.shift();
    const map=new Map(entries);
    if(entries.some(s=>s.length!==2||!['0','1'].includes(s[1]))||entries.length!==map.size||map.size!==cases.length||cases.some(c=>!map.has(c.id)))return warn('每例请填写唯一的编号和 0 或 1 结局，确保与特征表一一匹配。');
    if(cases.length<20||['0','1'].some(y=>entries.filter(a=>a[1]===y).length<5))return warn('有效病例不足。二分类演示至少需要 20 例，每类至少 5 例。');
    ctx.analyze('clinical',new File([featureCsv(map)],'features.csv'),'以 outcome 为结局训练二分类预测模型');
   };
 }
 async function run(fast=false){
  const form=new FormData();form.set('bins',$('#rdBins').value);form.set('label',$('#rdLabel').value);
  if(!$('#rdLabel').value||!$('#rdLabel').checkValidity())return warn('请输入有效的非负整数标签。');
  if(demo)form.set('demo','1');
  else{
    const images=[...$('#rdImages').files],masks=[...$('#rdMasks').files];
    if(!images.length||images.length!==masks.length||images.length>60)return warn('请选择同样数量的影像与掩膜，最多 60 对。');
    if([...images,...masks].reduce((n,f)=>n+f.size,0)>50*1024**2)return warn('总大小超过 50 MB，请分批提取。');
    images.forEach(x=>form.append('images',x));masks.forEach(x=>form.append('masks',x));
  }
  reset();
  const version=generation;
  if(fast===true&&demo&&form.get('bins')==='32'&&form.get('label')==='0'){
    try{
       const pub=await (await fetch(new URL('./samples/radiomics-training.json',import.meta.url))).json()
       if(!dom.isConnected||version!==generation)return
       if(pub?.batch?.config?.demo&&pub?.views?.brain12){batch=pub.batch;display(form,pub.views);return}
    }catch{}
  }
  await work('正在校验空间信息并计算 ROI 特征',async()=>{
    const res=await api('radiomics/extract',form);
    if(!dom.isConnected||version!==generation)return;
    batch=res;display(form);
  });
 }
 $('#rdRun').onclick=run;
 if(incoming){
   const [image,mask]=incoming;incoming=null;mode(false);
   for(const [selector,file] of [['#rdImages',image],['#rdMasks',mask]]){
    const files=new DataTransfer();files.items.add(file);$(selector).files=files.files;
   }
 }
 await run(true);
}
