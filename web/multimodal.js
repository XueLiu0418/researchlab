import {researchPlots} from './plot-reading.mjs?v=7fa4ffbeb7ab75'
export async function mount(main,ctx){
 const {work,api,e,ic,warn,plot,download,analyze}=ctx;
 const dom=document.createElement('div');dom.className='mmLab';main.replaceChildren(dom);
 const $=s=>dom.querySelector(s);
 let demo=true;
 dom.innerHTML=`<div class="bar"><a href="#home">${ic('left')} 返回工作台</a><a href="/api/multimodal/sample/source.md" download>数据与方法 ${ic('down')}</a></div>
 <div class="pagehead"><h1>多模态融合</h1><p>按病例编号对齐两张特征表，在同一组验证折上比较两种单模态模型与两种融合方案。</p></div>
 <section class="box"><div class="mmRow"><div><h3 id="mmTitle">UCI Cleveland · 病史与静息检查 × 运动试验</h3><small id="mmDetails">将同一来源的 303 条真实记录拆成两个视图，保留原始配对。示例无独立影像数据。</small></div><button id="mmToggle">${ic('upload')} 导入自己的数据</button></div>
 <div id="mmFiles" hidden><div class="mmGrid"><label>视图 A · 含结局的病例表<input type="file" id="mmA" accept=".csv,.tsv,.txt,.xlsx"></label><label>视图 B · 影像组学或其他特征表<input type="file" id="mmB" accept=".csv,.tsv,.txt,.xlsx"></label></div><button id="mmRead">读取字段 ${ic('right')}</button></div>
 <div id="mmSamples"><a download href="/api/multimodal/sample/a.csv">下载视图 A</a><a download href="/api/multimodal/sample/b.csv">下载视图 B</a></div></section>
 <div id="mmPlan"></div><div id="mmResult" aria-live="polite"></div>`;
 function form(){
  const body=new FormData();
  if(demo)body.set('demo','1');
  else for(const k of ['A','B']){
   const f=$('#mm'+k).files[0];if(!f)throw Error('请上传两张病例特征表。');
   body.set(k.toLowerCase(),f);
  }
  return body;
 }
 const clear=()=>{$('#mmResult').innerHTML='';$('#mmPlan').innerHTML=''};
 $('#mmA').onchange=clear;$('#mmB').onchange=clear;
 $('#mmToggle').onclick=()=>{
  demo=!demo;clear();$('#mmFiles').hidden=demo;$('#mmSamples').hidden=!demo;
  $('#mmToggle').textContent=demo?'导入自己的数据':'换为公开示例';
  $('#mmTitle').textContent=demo?'UCI Cleveland · 病史与静息检查 × 运动试验':'上传两张已去标识化的特征表';
  $('#mmDetails').textContent=demo?'将同一来源的 303 条真实记录拆成两个视图，保留原始配对。示例无独立影像数据。':'每位患者每表一行，按编号精确匹配。支持 CSV、TSV 和 Excel，每表最多 5 万行，总计最多 50 MB。';
  if(demo)plan();
 };
 const opts=(names,selected)=>names.map(v=>`<option ${v===selected?'selected':''} value="${e(v)}">${e(v)}</option>`).join('');
 async function plan(){
  clear();
  await work('正在核对字段与结局类别',async()=>{
   const d=await api('multimodal/plan',form());
   if(!dom.isConnected)return;
   $('#mmPlan').innerHTML=`<section class="box"><h2>匹配与变量</h2>
   <div class="mmFields"><label>视图 A 编号<select id="mmAid">${opts(d.a.map(c=>c.name),d.aid)}</select></label>
   <label>视图 B 编号<select id="mmBid">${opts(d.b.map(c=>c.name),d.bid)}</select></label>
   <label>视图 A 二分类结局<select id="mmTarget">${opts(d.a.filter(c=>c.levels.length).map(c=>c.name),d.target)}</select></label>
   <label>正类<select id="mmPos"></select></label></div>
   <div class="mmGrid">${['a','b'].map(k=>`<div class="mmFeatures"><div class="mmRow"><h3>视图 ${k.toUpperCase()} <small>${d['n'+k]} 行</small></h3><button class="text" id="mmAll${k}">全选 / 清空</button></div><div id="mmList${k}" class="mmList"></div></div>`).join('')}</div>
   <small>数值编码的无序类别请事先改为文字。排除身份标识和预测时点之后才能获得的特征。分组表与结局只允许出现在视图 A。</small>
   ${demo?'':`<label class="mmReview"><input type="checkbox" id="mmReviewed">已核对编号、结局、时间顺序，确认两表均为每人一行。</label>`}
   <div class="mmRow"><small>五折交叉验证　·　Logistic 回归　·　固定种子 42</small><button id="mmRun" class="main">${ic('spark')} 比较四种方案</button></div></section>`;
   const setPos=()=>{const levels=d.a.find(c=>c.name===$('#mmTarget').value).levels;$('#mmPos').innerHTML=opts(levels,$('#mmTarget').value===d.target?d.positive:levels[1])};
   function features(){
    for(const k of ['a','b']){
     const id=$('#mm'+k.toUpperCase()+'id').value;
     const allowed=d[k].filter(c=>!c.blocked&&c.name!==id&&c.name!==$('#mmTarget').value&&c.count>1);
     $('#mmList'+k).innerHTML=allowed.map((c,i)=>`<label title="${c.missing} 个缺失值"><input type="checkbox" ${i<150?'checked':''} value="${e(c.name)}">${e(c.name)}</label>`).join('')||'<small>未找到合适的特征列</small>';
     $('#mmAll'+k).onclick=()=>{
      const inputs=Array.from($('#mmList'+k).querySelectorAll('input')),check=!inputs.every(x=>x.checked);
      inputs.forEach(x=>x.checked=check);$('#mmResult').replaceChildren();
     };
    }
   }
   setPos();features();
   $('#mmAid').onchange=features;$('#mmBid').onchange=features;
   $('#mmTarget').onchange=()=>{setPos();features()};
   $('#mmPlan').onchange=()=>$('#mmResult').replaceChildren();
   $('#mmRun').onclick=()=>work('正在进行分层五折交叉验证',async()=>{
     const q={hashes:d.hashes,aid:$('#mmAid').value,bid:$('#mmBid').value,target:$('#mmTarget').value,positive:$('#mmPos').value,reviewed:!!$('#mmReviewed')?.checked};
     for(const k of ['a','b'])q[k]=Array.from($('#mmList'+k).querySelectorAll('input:checked'),x=>x.value);
     if(!q.a.length||!q.b.length)return warn('每个视图至少选择一个特征。');
     const body=form();body.set('params',JSON.stringify(q));
     const result=await api('multimodal/compare',body);
     if(dom.isConnected)await display(result);
   });
  });
 }
 async function display(r){
  const n=r.counts,colors=['#5267cc','#b05a36','#13877c','#8154ae'];
  const save=(s,f)=>download(new Blob([s],{type:'text/csv;charset=utf-8'}),f);
  const el=$('#mmResult');
  el.innerHTML=`<section class="box"><div class="mmRow"><h2>配对与折外评估</h2><button id="mmSave">${ic('down')} 下载折外概率</button></div>
    <div class="mmNumbers">${[['两表共有',n.paired],['纳入模型',n.used],['正类病例',n.positive],['结局缺失',n.missing]].map(([k,v])=>`<div><small>${k}</small><strong>${v}</strong></div>`).join('')}</div>
    <small>仅视图 A 有 ${n.only_a} 例，仅视图 B 有 ${n.only_b} 例。上述未匹配记录和缺失结局已排除。正类为 ${e(r.params.target)} = ${e(r.params.positive)}。</small>
    <div class="scroll"><table><thead><tr><th>模型</th><th>AUROC</th><th>平均精确率 AP</th><th>Brier 分数</th><th>准确率</th></tr></thead><tbody>${r.scores.map((s,i)=>`<tr><td><i style="background:${colors[i]}"></i>${s.name}</td><td>${s.auc.toFixed(3)}</td><td>${s.ap.toFixed(3)}</td><td>${s.brier.toFixed(3)}</td><td>${(100*s.accuracy).toFixed(1)}%</td></tr>`).join('')}</tbody></table></div>
    <div class="mmGrid"><div><h3>ROC 曲线</h3><div id="mmROC"></div></div><div><h3>校准曲线</h3><div id="mmCal"></div></div></div>
    <small>虚线分别表示随机排序与理想校准。A、B 各纳入 ${r.columns[0]}、${r.columns[1]} 个特征。曲线与分数仅供内部比较，不应凭微小差异认定某种融合方式更优。</small>
    <div class="mmActions"><button id="mmMetrics">导出评估记录</button><button id="mmCsv">导出配对表</button><button class="main" id="mmTo">转入临床建模 ${ic('right')}</button></div>
    <small>配对表用 outcome=1 表示正类。转入后可另行建立早期融合模型，目标模块将重新划分开发集和测试集。离开前请下载结果。</small>
    <details><summary>方法与局限</summary>${r.methods.map(m=>`<p>${e(m)}</p>`).join('')}</details>
   </section>`;
   $('#mmSave').onclick=()=>save(r.oof,'multimodal_oof.csv');
   $('#mmCsv').onclick=()=>save(r.merged,'multimodal_matched.csv');
   $('#mmMetrics').onclick=()=>{const {oof,merged,...record}=r;download(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}),'multimodal_metrics.json')};
   $('#mmTo').onclick=()=>analyze('clinical',new File([r.merged],'multimodal.csv'),'以 outcome 为结局训练二分类预测模型');
   el.scrollIntoView({block:'start'});await plot();
   if(!el.isConnected)return;
   for(const roc of [true,false]){
    const curves=r.scores.map((s,i)=>({x:roc?s.fpr:s.cal.map(t=>t.x),y:roc?s.tpr:s.cal.map(t=>t.y),type:'scatter',name:s.name,mode:roc?'lines':'lines+markers',line:{color:colors[i],width:2,dash:['solid','dot','dash','dashdot'][i]},hovertemplate:'%{x:.3f} / %{y:.3f}<extra>%{fullData.name}</extra>'}));
    curves.unshift({x:[0,1],y:[0,1],type:'scatter',mode:'lines',line:{color:'#a9b2c2',dash:'dash',width:1},hoverinfo:'skip',showlegend:false});
    const axis=t=>({title:{text:t},range:[-.02,1.02],gridcolor:'#eef0f6',zeroline:false});
    await researchPlots({r,n}).newPlot(roc?$('#mmROC'):$('#mmCal'),curves,{height:320,legend:{orientation:'h',y:-.26,x:.5,xanchor:'center',font:{size:11}},margin:{l:52,r:14,t:8,b:78},xaxis:axis(roc?'假阳性率':'预测概率'),yaxis:axis(roc?'真阳性率':'实际正类占比'),font:{family:'Microsoft YaHei, sans-serif',size:11,color:'#384461'}},{responsive:true,displaylogo:false,displayModeBar:false});
   }
 }
 $('#mmRead').onclick=plan;await plan();
}
