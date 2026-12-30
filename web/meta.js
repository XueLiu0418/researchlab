import {researchPlots} from './plot-reading.mjs?v=7fa4ffbeb7ab75'
const titles={auto:'自动识别（事件默认 RR）',RR:'RR · 风险比',OR:'OR · 优势比',MD:'MD · 均值差',GEN:'效应量与标准误'};
const fields={RR:'study, event_t, n_t, event_c, n_c',OR:'study, event_t, n_t, event_c, n_c',MD:'study, mean_t, sd_t, n_t, mean_c, sd_c, n_c',GEN:'study, effect, se'};
function num(v){return v===0?'0':Math.abs(v)<.001||Math.abs(v)>=1e4?v.toExponential(2):v.toFixed(3)}
const interval=r=>num(r.low)+' – '+num(r.high);
function download(name,rows){
 const quote=v=>{
  if(typeof v==='string'&&/^\s*[=+@\-＝＋－＠]/u.test(v))v="'"+v;
  return '"'+String(v??'').replaceAll('"','""')+'"';
 };
 const keys=Object.keys(rows[0]);
 const text='\ufeff'+[keys,...rows.map(row=>keys.map(k=>row[k]))].map(row=>row.map(quote).join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
 a.download='meta-'+name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
export async function mount(main,ctx){
 const {api,work,e,ic,warn}=ctx;
 const incoming=ctx.takeMeta?.();
 let verified=incoming?.file;
 main.innerHTML=`<div class="meta-lab">
  <a href="#tools" class="ma-back">${ic('left')} 返回工具库</a>
  <div class="pagehead"><h1>自动 Meta 分析</h1><p>合并独立研究的效应量，对比固定与随机效应模型，评估异质性和单项研究的影响。</p></div>
  <a class="ma-banner" href="#review">${ic('spark')} <strong>逐篇提取与双人复核</strong><span>上传多篇文献，核对同一队列与随访时点，再合并</span> ${ic('right')}</a>
  <a class="ma-banner" href="#synthesis">${ic('table')} <strong>从文献开始</strong><span>筛选题录，提取候选数值，核对原文后合并</span> ${ic('right')}</a>
  <div id="ma-transfer" aria-live="polite"></div>
  <div class="ma-controls">
   <label>研究汇总表<input type="file" id="ma-file" accept=".csv,.tsv,.txt,.xlsx"></label>
   <label>效应指标<select id="ma-metric">${Object.entries(titles).map(([v,k])=>`<option value="${v}">${k}</option>`).join('')}</select></label>
   <div class="ma-actions"><button id="ma-demo">运行示例</button><button class="main" id="ma-run">一键分析 ${ic('right')}</button></div>
  </div>
  <div class="ma-guides"><span id="ma-fields"></span><span>下载模板　
   <a href="/api/meta/sample/RR" download>OR / RR</a>　<a href="/api/meta/sample/MD" download>均值差</a>　<a href="/api/meta/sample/GEN" download>效应量 + SE</a></span></div>
  <details class="ma-notes"><summary>如何准备数据</summary>
   <p>每行一项独立研究，study 为唯一研究名称。_t 代表干预组，_c 代表对照组。event 为事件人数，n 为总人数，mean 为均值，sd 为样本标准差。均值差要求相同量纲、平行独立分组。</p>
   <p>效应量与标准误模式接受 effect 和 se，均须在相同的可加尺度上。若为比值，需使用已取自然对数的效应及其对应标准误，合并结果保持输入尺度。请事先统一结局、时间窗与效应方向。自动模式对事件数据选择 RR，若研究设计需要 OR 请手动指定。</p>
   <p>示例与模板提供研究级数据，未自动检索或筛选文献。共享对照、配对、聚类和多臂研究需先处理相关性。</p>
  </details>
  <div id="ma-result"></div>
 </div>`;
 const root=main.querySelector('.meta-lab'),$=s=>root.querySelector(s);
 if(verified){
   $('#ma-metric').value=incoming.metric;
   try{const transfer=new DataTransfer();transfer.items.add(verified);$('#ma-file').files=transfer.files}catch{}
   $('#ma-transfer').innerHTML='<p class="ma-explain"><strong>已带入逐项复核的数据</strong>　'+e(verified.name)+
     (/^verified-log-/.test(verified.name)?'　<span>合并结果和图表保留自然对数尺度。比值及区间端点需分别取指数。</span>':'')+'</p>';
 }
 $('#ma-file').onchange=()=>{verified=null;$('#ma-transfer').replaceChildren()};
 const guide=()=>{$('#ma-fields').textContent=fields[$('#ma-metric').value]||'自动识别列名，支持 CSV、TSV、XLSX。'};
 $('#ma-metric').onchange=guide;guide();
 function run(demo){
  const form=new FormData();form.append('metric',$('#ma-metric').value);
  if(demo)form.append('demo','1');
  else{
    const file=$('#ma-file').files[0]||verified;
    if(!file)return warn('请选择研究汇总表，或点击“运行示例”。');
    form.append('file',file);
  }
  return work('合并研究并逐项核查',async()=>{
    const d=await api('meta/run',form);
    if(!root.isConnected)return;
    const m=d.metric,metric=m==='GEN'?'效应量':m;
    const source=!d.demo?d.name:m==='MD'?'模拟教学数据 · 连续结局':m==='GEN'?'metadat · 写作学习干预研究（2004）':'metadat · 心肌梗死后死亡结局试验（Egger 2001）';
    const summary=['fixed','random'].map(model=>({model,metric:m,...d[model],k:d.k,Q:d.q,df:d.df,Q_p:d.q_p,I2_percent:d.i2,tau2:d.tau2,source,sha256:d.sha}));
    const nullValue=d.ratio?1:0;
    const crosses=r=>r.low<=nullValue&&r.high>=nullValue;
    const maxShift=d.omit.reduce((best,row)=>!best||Math.abs(row.mean_scale-d.random.mean_scale)>Math.abs(best.mean_scale-d.random.mean_scale)?row:best,null);
    $('#ma-result').innerHTML=`
      <div class="ma-banner"><strong>${e(source)}</strong><span>${titles[m]}　·　纳入 ${d.k} / ${d.submitted} 项研究</span></div>
      <div class="ma-summary">
       ${[['固定效应',d.fixed],['随机效应',d.random]].map(([label,r])=>`<div><small>${label} · ${metric}</small><b>${num(r.estimate)}</b><small>95% CI　${interval(r)}</small></div>`).join('')}
       <div><small>异质性 I²</small><b>${d.i2.toFixed(1)}%</b><small>Q = ${num(d.q)}，df = ${d.df}，P = ${num(d.q_p)}</small></div>
       <div><small>研究间方差 τ²</small><b>${num(d.tau2)}</b><small>Paule–Mandel 估计</small></div>
      </div>
      <p class="ma-comment">${crosses(d.fixed)!==crosses(d.random)?'两模型的 95% 区间对无效值的覆盖不同。请结合研究差异与权重核查模型选择。':('无效值为 '+nullValue+'。两模型的 95% 区间均'+(crosses(d.fixed)?'包含':'未包含')+'无效值。请按预设研究问题选择模型。')}
      ${d.k<10?'纳入研究不足 10 项，漏斗图及异质性估计尤其不稳定。':''}</p>
      <div class="ma-plots">
       <section><h2>森林图</h2><p>方块面积对应随机效应权重，菱形表示合并估计及 95% 区间。</p><div class="ma-forest-scroll"><div id="ma-forest"></div></div></section>
       <section><h2>漏斗图</h2><p>虚线以固定效应为中心，显示近似 95% 参考界限。</p>
       <div id="ma-funnel"></div>
       <div class="ma-fine">漏斗图不对称也可能源于异质性、研究设计或偶然误差。不能仅凭此图判定发表偏倚。</div>
       </section>
      </div>
      <div class="ma-line"><h2>逐一剔除敏感性分析</h2>
       <div class="ma-actions"><button id="ma-paper" class="main">${ic('down')} 论文图 ZIP</button><button id="ma-pool">合并结果</button><button id="ma-study">研究明细</button>${d.omit.length?'<button id="ma-loo">剔除结果</button>':''}</div>
      </div>
      ${maxShift?`<p class="ma-explain">按拟合尺度比较，剔除「${e(maxShift.omitted)}」时随机效应估计变化最大，重算结果为 ${num(maxShift.estimate)}（95% CI　${interval(maxShift)}）。该结果用于核查研究影响，不能单独作为排除依据。</p>
      <div class="ma-table"><table><thead><tr><th>剔除的研究</th><th>固定效应</th><th>随机效应</th><th>随机效应 95% CI</th><th>I²</th><th>τ²</th></tr></thead><tbody>
       ${d.omit.map(r=>`<tr><td>${e(r.omitted)}</td><td>${num(r.fixed)}</td><td>${num(r.estimate)}</td><td>${interval(r)}</td><td>${r.i2.toFixed(1)}%</td><td>${num(r.tau2)}</td></tr>`).join('')}</tbody></table></div>`:'<p>至少纳入 3 项研究后才报告逐一剔除结果。</p>'}
      <details class="ma-notes" open><summary>统计方法与适用范围</summary>
       <p>论文图 ZIP 含森林图和漏斗图的矢量 PDF、可编辑 SVG、600 dpi TIFF，以及效应表和复核说明。森林图每页至多 22 项研究，合并行始终使用全部纳入研究。</p>
       <p>逆方差加权。固定效应权重为 1 / v，随机效应权重为 1 / (v + τ²)。研究间方差使用 Paule–Mandel 法。95% 置信区间使用正态近似，未做小样本校正。少量研究时区间可能偏窄。</p>
       <p>${d.ratio?'在 ln('+m+') 尺度合并，森林图及结果表按指数还原。漏斗图和 τ² 使用对数尺度。双组均无事件或均全为事件的研究排除，其他有零格的研究四格均加 0.5。低频事件请另作稳健性检查。':m==='MD'?'均值差为干预组减对照组，研究内方差为两组样本方差分别除以样本量后求和。':'按输入效应量及标准误平方作为研究内方差，输出保留原尺度。'}</p>
       ${d.excluded.length?'<p>排除研究　'+d.excluded.map(e).join('、')+'</p>':''}
       ${d.corrected.length?'<p>连续性校正　'+d.corrected.map(e).join('、')+'</p>':''}
       <p>研究筛选、偏倚风险评估、结局核对与证据分级需要独立完成。本结果仅用于科研与教学，不能作为临床用药建议。</p>
       <p>输入 SHA-256　<code>${e(d.sha)}</code></p>
      </details>`;
    $('#ma-pool').onclick=()=>download('pooled',summary);
    $('#ma-paper').onclick=()=>work('正在排版并导出森林图和漏斗图',async()=>{
      const payload=await api('meta/paper',form,true);
      ctx.download(payload,'Meta-'+m+'-figures.zip');
    });
    $('#ma-study').onclick=()=>download('studies',d.studies.map(s=>({metric:m,...s})).concat(d.excluded.map(study=>({study,metric:m,status:'excluded'}))).map(s=>({status:s.status||'included',...s})));
    if(d.omit.length)$('#ma-loo').onclick=()=>download('leave-one-out',d.omit.map(s=>({metric:m,...s})));
    await ctx.plot();
    if(!root.isConnected)return;
    const rows=d.studies, labels=rows.map(s=>e(s.study));
    const font={family:'Segoe UI,Microsoft YaHei,sans-serif',size:11.5,color:'#415166'};
    const common={font,showlegend:false,plot_bgcolor:'#fff',paper_bgcolor:'#fff',hovermode:'closest'};
    const opts={responsive:true,displaylogo:false,modeBarButtonsToRemove:['lasso2d','select2d'],toImageButtonOptions:{format:'png',scale:2}};
    const dot='#3e55ba',green='#138076',orange='#c66034';
    const guide={color:'#8993a8',width:1.2,dash:'dot'};
    const y=rows.map((_,i)=>i);
    const relative=Math.max(...rows.map(v=>v.random_weight));
    const forest=[{type:'scatter',mode:'markers',x:rows.map(s=>s.estimate),y,
      marker:{symbol:'square',color:dot,size:rows.map(r=>Math.max(3,15*Math.sqrt(r.random_weight/relative)))},
      text:rows.map((s,i)=>labels[i]+'<br>'+metric+' = '+num(s.estimate)+' ['+interval(s)+']<br>随机效应权重 '+s.random_weight.toFixed(2)+'%'),
      hovertemplate:'%{text}<extra></extra>',
      error_x:{type:'data',symmetric:false,array:rows.map(s=>s.high-s.estimate),arrayminus:rows.map(s=>s.estimate-s.low),color:dot,width:2,thickness:1.2}}];
    [d.fixed,d.random].forEach((r,i)=>{
      const pos=d.k+i;
      forest.push({type:'scatter',mode:'lines',x:[r.low,r.estimate,r.high,r.estimate,r.low],
        y:[pos,pos-.28,pos,pos+.28,pos],fill:'toself',line:{color:i?orange:green,width:1.3},
        fillcolor:i?orange:green,hovertemplate:(i?'随机效应':'固定效应')+'　'+num(r.estimate)+' ['+interval(r)+']<extra></extra>'});
    });
    const center=d.fixed.mean_scale,seMax=Math.max(...rows.map(s=>s.se_scale))*1.07;
    const funnel=[{x:[center-1.96*seMax,center,center+1.96*seMax],y:[seMax,0,seMax],mode:'lines',line:guide,hoverinfo:'skip'},
      {x:[center,center],y:[0,seMax],mode:'lines',line:{color:green,width:1.1},hoverinfo:'skip'},
      {type:'scatter',x:rows.map(s=>s.effect_scale),y:rows.map(s=>s.se_scale),text:labels,mode:'markers',
        marker:{color:dot,size:8,opacity:.78},hovertemplate:'%{text}<br>效应量 %{x:.4g}<br>SE %{y:.4g}<extra></extra>'}];
    const axis={automargin:true,gridcolor:'#e9edf3',zeroline:false};
    await Promise.all([researchPlots({d,sim:d.demo&&d.metric==="MD"}).newPlot($('#ma-forest'),forest,{...common,height:Math.max(268,23*(d.k+2)+65),
      margin:{l:85,b:43,t:12,r:22},xaxis:{...axis,type:d.ratio?'log':'linear',title:{text:metric+(d.ratio?'（对数坐标）':'')}},
      yaxis:{automargin:true,range:[d.k+1.65,-.65],tickmode:'array',tickvals:[...y,d.k,d.k+1],
        ticktext:[...rows.map(s=>e(s.study.length>20?s.study.slice(0,17)+'…':s.study)),'固定效应','随机效应'],showgrid:false,zeroline:false},
      shapes:[{type:'line',yref:'paper',x0:nullValue,x1:nullValue,y0:0,y1:1,line:guide,layer:'below'}]},opts),
      researchPlots({d,sim:d.demo&&d.metric==="MD"}).newPlot($('#ma-funnel'),funnel,{...common,height:345,margin:{t:12,l:50,b:44,r:20},
        xaxis:{...axis,title:{text:d.ratio?'ln('+metric+')':metric}},yaxis:{...axis,title:{text:'标准误'},range:[seMax,0]}},opts)]);
  });
 }
 $('#ma-demo').onclick=()=>run(true);$('#ma-run').onclick=()=>run(false);
 await run(!verified);
}
