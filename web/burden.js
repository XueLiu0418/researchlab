import {researchPlots,mapNote} from './plot-reading.mjs?v=e268544052fa96'
// Country paths and Queen neighbours are packaged locally. No external tiles.
let seed=null,world;
import {prepareTableFile} from './sheet-in.mjs?v=e268544052fa96'
import {receive} from './handoffs.mjs?v=e268544052fa96'
export function fromGBD(filters){seed=filters}
const fmt=v=>v==null?'—':Number(v).toLocaleString('en-US',{maximumSignificantDigits:5});
const pct=v=>v==null?'—':(100*v).toFixed(1)+'%';
const modes={map:'世界地图与空间分析',qci:'照护质量指数 QCI',apc:'贝叶斯 APC 预测'};
const outcomes={deaths:'死亡数',incidence:'发病数',prevalence:'患病数',count:'其他事件计数',qci:'三项结局合成 QCI'};
const colors=['#e7eff8','#b7d6ea','#7ab9cf','#3a97b0','#276689','#213b70'];
const groups={HH:'#ae4251',LL:'#3755aa',HL:'#ef9b48',LH:'#559d9a',NS:'#c8d1df'};
const opts={displaylogo:false,responsive:true,modeBarButtonsToRemove:['lasso2d','select2d']};
function csv(rows){
 const fields=[...new Set(rows.flatMap(Object.keys))];
 const quote=x=>'"'+(typeof x==='string'&&/^\s*[=+\-@＝＋－＠]/u.test(x)?"'":'')+String(x??'').replaceAll('"','""')+'"';
 return '\ufeff'+[fields,...rows.map(r=>fields.map(k=>r[k]))].map(row=>row.map(quote).join(',')).join('\r\n');
}
export async function mount(main,ctx){
 const {api,work,warn,ic,e,download}=ctx;
 const incoming=receive('burden')
 let source=incoming?.file?{file:incoming.file}:seed;seed=null;
 let mode=/BAPC|预测|age.period.cohort/i.test(incoming?.question||'')?'apc':/QCI|照护质量/i.test(incoming?.question||'')?'qci':'map',lastForm=null;
 const options=(dict,selected)=>Object.entries(dict).map(([v,label])=>`<option value="${e(v)}" ${v===String(selected)?'selected':''}>${e(label)}</option>`).join('');
 const file=(id,title)=>`<label>${title}<input type="file" id="bu-${id}" accept=".csv,.xlsx,.tsv,.txt"></label>`;
 const button=(id,text)=>`<button id="bu-${id}">${text}</button>`;
 const line=(k,v)=>`<div><small>${k}</small><b>${v}</b></div>`;
 function table(head,rows){
   return `<div class="bu-scroll"><table><thead><tr>${head.map(s=>`<th>${e(s)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${e(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 }
 main.innerHTML=`<div class="bu">
  <div class="bu-line"><a href="#population">${ic('left')} 人群健康与疾病负担</a><a href="/api/burden/sample/guide" download>方法与数据字典 ${ic('down')}</a></div>
  <div class="pagehead"><h1>人群健康地图与预测</h1><p>比较地区差异，检验空间聚集，并用分年龄计数与人口暴露量预测趋势。</p></div>
  <div class="gb-pro-entry"><a href="#population/trends">趋势分解与健康公平</a><span>趋势与分解 · 健康不平等 · QCI 校验 · 联合抽样</span></div>
  <div class="bu-tabs">${Object.entries(modes).map(([id,title])=>`<button data-bu="${id}" aria-pressed="${id===mode}">${title}</button>`).join('')}</div>
  <div id="bu-controls"></div><div id="bu-output"></div></div>`;
 const root=main.querySelector('.bu'),$=id=>root.querySelector('#bu-'+id);
 const bind=(id,fn)=>{if($(id))$(id).onclick=fn};
 const save=(id,rows)=>bind(id,()=>download(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}),'burden-'+id+'.csv'));
 function controls(){
   const apc=mode==='apc';
   $('controls').innerHTML=`
    <div class="bu-input">
     ${file('file',apc?'年龄年度表':mode==='qci'?'地区年度计数表':'地区年度指标表')}
     ${apc?`<label>预测结局<select id="bu-measure">${options(outcomes,'deaths')}</select></label>
      <label>预测年数<input id="bu-horizon" type="number" min="1" max="30" value="14"></label>`:
      `<label>空间置换次数<select id="bu-perms">${options({199:199,999:999,9999:9999},999)}</select></label>`}
     <div class="bu-line">${button('demo',apc||mode==='qci'?'运行模拟示例':'公开示例')}<button id="bu-run" class="main">运行分析 ${ic('right')}</button></div>
    </div>
    ${apc?`<div id="bu-ref" hidden>${file('reference','地区年度 QCI 校准表')}</div>
      <div class="bu-line bu-engines"><label>预测引擎<select id="bu-engine"><option value="python">Python · Laplace</option><option value="r" disabled>R · INLA</option></select></label>
      <small id="bu-status"></small></div>
      <label class="bu-check"><input id="bu-validation" type="checkbox" checked>滚动起点验证与末值基准比较</label>`:''}
    <div class="bu-line bu-hints"><span>${apc?'按年龄组起始岁数和年份排列，未来仅填写人口。请分地区、性别和病因建模。':mode==='qci'?'每个地区每年一行。使用同一人群的死亡、发病、患病、DALYs、YLLs 与 YLDs 计数。':'每个国家每年一行。使用 iso3、year、val 三列或先在人群健康页面筛选长表。'}</span>
     <a href="/api/burden/sample/${mode}" download>下载示例 CSV</a>${apc?'<a href="/api/burden/sample/qci" download>校准表示例</a>':''}
    </div>`;
   if(apc){
     $('measure').onchange=()=>{$('ref').hidden=$('measure').value!=='qci'};
     const picker=$('engine');
     const message='R 预测单一结局约需 20–30 秒，合成 QCI 约需 1–2 分钟。每个验证起点需重新拟合。';
     picker.onchange=()=>{$('validation').checked=picker.value!=='r'};
     api('burden/engines').then(status=>{
       if(!picker.isConnected)return;
       picker.options[1].disabled=!status.available;
       picker.options[1].textContent=status.engine||'R · INLA';
       $('status').innerHTML=status.available?`<span>${e(status.message)}</span>　<span>${message}</span>　<a href="/api/burden/sample/bapc" download>R 模型说明</a>`:e(status.message||'未检测到可用的 R 预测引擎。');
     }).catch(()=>{if(picker.isConnected)$('status').textContent='未检测到可用的 R 预测引擎。'});
   }
   bind('demo',()=>run(true));bind('run',()=>run(false));
 }
 function run(demo,continuation=false,yr){
   const form=continuation?lastForm:new FormData();
   form.set('mode',mode);
   if(!continuation){
     if(source){Object.entries(source).forEach(([k,v])=>form.set(k,v));source=null}
     else if(demo)form.set('demo','1');
     else{
       const f=$('file').files[0];if(!f)return warn('请先选择输入表，或运行示例。');
       form.set('file',f);
     }
     if(mode==='apc'){
       form.set('measure',$('measure').value);form.set('horizon',$('horizon').value);
       form.set('engine',$('engine').value);
       form.set('validation',$('validation').checked?'1':'0');
       if($('measure').value==='qci'&&!demo){
         const ref=$('reference').files[0];if(!ref)return warn('预测 QCI 需额外提供独立的地区年度校准表。');
         form.set('reference',ref);
       }
     }
   }
   if(mode!=='apc')form.set('perms',$('perms').value);
   if(yr)form.set('year',yr);
   return work(form.get('engine')==='r'?'R 正在拟合模型并生成联合轨迹':'正在计算并检查数据',async()=>{
     if(!continuation)for(const key of ['file','reference'])if(form.get(key)?.size)form.set(key,await prepareTableFile(form.get(key)))
     if(mode!=='apc'&&!world)world=await api('burden/world');
     const d=await api('burden/run',form);
     if(!root.isConnected||mode!==d.mode)return;
     lastForm=form;
     const label=d.demo?(mode==='map'?'世界银行 WDI · UN IGME，5 岁以下死亡率，每千活产，非 IHME 数据':'模拟教学数据，不能用于实际地区评价或临床判断。'):d.name;
     $('output').innerHTML=`
       <div class="bu-source"><strong>${e(label)}</strong><span>${e(d.filters?Object.values(d.filters).join(' · '):'')}</span></div>
       <div id="bu-body"></div>
       <details class="bu-note"><summary>数据追溯与导出</summary>
        <p>${e(d.name)} · SHA-256　<code>${e(d.sha)}</code></p>
        ${d.reference?`<p>${e(d.reference)} · SHA-256　<code>${e(d.reference_sha)}</code></p>`:''}
        ${button('json','完整结果 JSON')}</details>`;
     bind('json',()=>download(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}),'burden-'+mode+'.json'));
     await ctx.plot();
     if(!root.isConnected)return;
     if(mode==='apc')apcView(d);else mapView(d);
   });
 }
 function chart(id,data,layout={}){
   const axis={gridcolor:'#e8edf5',automargin:true,zeroline:false};
   return researchPlots().newPlot($(id),data,{height:310,margin:{l:49,r:18,b:41,t:14},font:{family:'Segoe UI, Microsoft YaHei, sans-serif',size:11,color:'#44516c'},
    xaxis:{...axis,tickformat:'d'},yaxis:axis,legend:{orientation:'h',y:-.18},hovermode:'x unified',...layout},opts);
 }
 function modelView(m){
   return `<section><div class="bu-line"><h2>双主成分校准</h2><small>PC1 + PC2　${pct(m.explained[0]+m.explained[1])} · n = ${m.n}</small></div>
    ${table(['PCA','MIR','PIR','DPR','YLR','解释方差','权重'],m.components.map((row,i)=>['PC'+(i+1),...row.map(fmt),pct(m.explained[i]),pct(m.weights[i])]))}
    <p>四个比值按训练集标准化，两主成分分别定向至 MIR 载荷为负，再按解释方差加权并映射到 0–100。该指数反映群体结局，不能直接衡量诊疗过程。</p></section>`;
 }
 function mapView(d){
   const {cells,spatial:s}=d;
   const rows=Object.fromEntries(cells.map(r=>[r.iso3,r]));
   const location=k=>document.documentElement.lang.startsWith('en')?world[k].name:(world[k].cn||world[k].name);
   const low=cells.at(-1).val,high=cells[0].val;
   const rank=Object.fromEntries(cells.map((r,i)=>[r.iso3,i+1]));
   const available=cells.filter(r=>r.eapc!=null);
   const ecap=Math.max(.01,...available.map(r=>Math.abs(r.eapc)));
   const topo={value:mode==='qci'?'照护质量指数 QCI':'指标数值',lisa:'局部空间聚集 LISA'};
   if(available.length)topo.hac='年变化百分比 EAPC';
   $('body').innerHTML=`
    <div class="bu-kpi">${line('地图覆盖',cells.length)}${line('有邻接地区',s.n)}${line('全局 Moran’s I',fmt(s.moran))}${line('置换 P 值',fmt(s.p))}</div>
    <section>
    <div class="bu-line"><h2>世界分布</h2>
     <div class="bu-line"><select id="bu-year" aria-label="地图年份">${options(Object.fromEntries(d.years.map(y=>[y,y])),d.year)}</select>
     <select id="bu-layer" aria-label="地图图层">${options(topo,'value')}</select>${button('svg','地图 SVG')}</div>
    </div>
    <div id="bu-map"></div>
    <div id="bu-readout" aria-live="polite"></div>
    <p>点击地图查看地区曲线。浅灰表示缺少匹配数据或没有可用邻居。底图采用 Natural Earth 1:50m，边界仅供研究示意。</p>
    ${s.moran==null?'<p>有邻居的地区不足 5 个或数值缺少变异，未计算空间统计量。</p>':''}
    ${d.omitted_count?`<details><summary>未匹配地区　${d.omitted_count}</summary>${d.omitted.map(e).join(' · ')}</details>`:''}
    <details class="bu-note"><summary>空间检验与趋势假设</summary>
     <p>按 Queen 邻接建图，剔除无邻居地区后行标准化。全局检验置换全部地区，局部检验固定中心地区并置换邻居，双侧检验后按年度做 BH 校正。</p>
     <p>HH、LL 分别表示高值和低值聚集，HL、LH 表示空间离群。NS 表示校正后未达 0.05。图层只反映当前空间单元与匹配范围。</p>
     ${!d.model?'<p>EAPC 仅适用于正的率指标。对全时段连续至少 6 年的序列做对数线性回归，使用 Bartlett 核、3 阶滞后和小样本校正的 HAC 区间。请确认输入指标为率。</p>':''}
    </details></section>
    <div class="bu-split"><section><div class="bu-line"><h2>地区趋势</h2><select id="bu-place" aria-label="地区">${options(Object.fromEntries(cells.map(r=>[r.iso3,location(r.iso3)])),rows.CHN?'CHN':cells[0].iso3)}</select></div>
     <div id="bu-line"></div><small id="bu-eapc"></small></section>
     <section><div class="bu-line"><h2>地区明细</h2>${button('region','地区 CSV')}</div>
       ${table(['ISO3','地区','数值','LISA','FDR'],cells.map(r=>[r.iso3,location(r.iso3),fmt(r.val),r.cluster||'—',fmt(r.fdr)]))}
     </section></div>
    ${d.sdi?`<section><div class="bu-line"><h2>SDI 五分组比较</h2>${button('posthoc','Games–Howell CSV')}</div>
     <div id="bu-sdi"></div><small>Welch F = ${fmt(d.sdi.f)} · P = ${fmt(d.sdi.p)}</small>
     <p>按所选年份的 SDI 从低到高分为五组，每个地区等权。下载表包含两两均值差、同时置信区间与校正 P 值。</p></section>`:''}
    ${d.model?modelView(d.model)+`<section><div class="bu-line"><h2>外部指标相关性</h2>${button('qci','全时段 QCI CSV')}</div>
    ${d.checks.length?table(['指标','N','Spearman ρ','FDR','PC1 ρ','Pearson r','FDR'],d.checks.map(r=>[r.criterion.toUpperCase(),r.n,fmt(r.rho),fmt(r.fdr),fmt(r.pc1_rho),fmt(r.r),fmt(r.pearson_fdr)])):'<p>可增加 sdi、haqi、uhc 或 ssci 列进行相关性核查。</p>'}
    <p>同一年份内按匹配地区比较，Spearman 和 Pearson 分别做 BH 校正。相关性不构成因果证据。全表包含仅用 PC1 和反转 PC2 的敏感性评分。</p></section>`:''}`;
   $('year').onchange=ev=>run(false,true,ev.target.value);
   save('region',cells);save('qci',d.panel);
   if(d.sdi){
     save('posthoc',d.sdi.pairs);
     chart('sdi',d.sdi.groups.map((y,i)=>({type:'box',name:'Q'+(i+1),y,boxmean:true,line:{color:colors[i+1]}})),
       {showlegend:false,hovermode:'closest',height:260,xaxis:{type:'category'},yaxis:{title:{text:'QCI'}}});
   }
   function trend(){
     const k=$('place').value,seq=d.series[k],r=rows[k];
     chart('line',[{type:'scatter',mode:'lines+markers',name:k,x:seq.map(a=>a[0]),y:seq.map(a=>a[1]),marker:{size:5},line:{color:'#3659b6',width:2}}],{height:260,showlegend:false});
     $('eapc').textContent=(r.eapc==null?'':'EAPC '+fmt(r.eapc)+'% · 95% HAC CI ['+fmt(r.hac_low)+', '+fmt(r.hac_high)+']%');
   }
   $('place').onchange=trend;trend();
   function paint(){
     const layer=$('layer').value,lisa=layer==='lisa',rate=layer==='hac';
     const palette=rate?['#336e9d','#81b8d3','#dbe9ee','#fae6cf','#e39862','#af443e']:colors;
     const a=rate?-ecap:low,b=rate?ecap:high;
     const grey='#e9edf2';
     const getColor=r=>{
       if(!r)return grey;
       if(lisa)return groups[r.cluster]||grey;
       const v=rate?r.eapc:r.val;
       return v==null?grey:palette[Math.max(0,Math.min(5,Math.floor(6*(v-a)/(b-a||1))))];
     };
     const caption=k=>{const r=rows[k];return location(k)+' · '+k+(r?'　'+(lisa?(r.cluster||'—')+' · FDR '+fmt(r.fdr):rate?fmt(r.eapc)+'%':fmt(r.val)):'　—')};
     const legend=lisa?Object.entries(groups).map(([label,c],i)=>`<rect x="${370+100*i}" y="631" width="20" height="16" fill="${c}"/><text x="${396+100*i}" y="644">${label}</text>`).join(''):
       palette.map((c,i)=>`<rect x="${330+i*90}" y="625" width="90" height="13" fill="${c}"/>`).join('')+
        Array.from({length:7},(_,i)=>`<text text-anchor="middle" x="${330+i*90}" y="658">${fmt(a+(b-a)*i/6)}${rate?'%':''}</text>`).join('');
     const title=(rate?d.years[0]+'–'+d.years.at(-1):d.year)+' · '+topo[layer];
     $('map').innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 695" role="img" aria-label="${e(title)}" font-family="Arial, Microsoft YaHei, sans-serif" fill="#344158">
      <rect width="1200" height="695" fill="white"/>
      <text x="24" y="27" font-size="19" font-weight="600">${e(title)}</text>
      <g transform="translate(0 15)" stroke="white" stroke-width=".55" fill-rule="evenodd">${Object.entries(world).map(([k,v])=>`<path data-iso="${k}" d="${v.path}" fill="${getColor(rows[k])}"><title>${e(caption(k))}</title></path>`).join('')}</g>
      <g font-size="15">${legend}</g><text x="1178" y="683" text-anchor="end" font-size="12">Natural Earth · Equal Earth ${d.demo?(d.model?'· SIMULATION':'· World Bank WDI · UN IGME · CC BY 4.0 · per 1,000 live births'):''}</text></svg>`;
     mapNote($('map'),d,layer,lisa,rate,title)
     $('readout').textContent=caption($('place').value);
     $('map').onpointerover=ev=>{const k=ev.target.dataset.iso;if(k)$('readout').textContent=caption(k)};
     $('map').onclick=ev=>{const k=ev.target.dataset.iso;if(rows[k]){$('place').value=k;trend()}};
   }
   $('layer').onchange=paint;paint();
   bind('svg',()=>download(new Blob([new XMLSerializer().serializeToString($('map').firstElementChild)],{type:'image/svg+xml;charset=utf-8'}),'world-'+d.year+'.svg'));
 }

 function apcView(d){
   const tail=d.rows.at(-1),qci=d.measure==='qci';
   $('body').innerHTML=`
    <small>${e(d.engine_label)} · ${d.draws} draws</small>
    <div class="bu-kpi">${line('训练年份',d.start+'–'+d.last)}${line('年龄层数',d.age_count)}${line(tail.year+' · '+outcomes[d.measure],fmt(tail.median))}${line('95% 模型区间',fmt(tail.lower)+' – '+fmt(tail.upper))}</div>
    <section><div class="bu-line"><h2>年龄–时期–队列预测</h2><div class="bu-line">
      ${qci?'':'<select id="bu-scale" aria-label="显示尺度"><option value="count">期望计数</option><option value="rate">每十万人粗率</option></select>'}
      ${button('trajectory','年度预测 CSV')}${qci?'':button('age','年龄分层 CSV')}</div></div>
     <div id="bu-forecast"></div>
     <p>阴影为 2,000 条联合轨迹的逐年 95% 条件模型区间，未加入泊松观测噪声。结果取决于所填未来人口和模型先验。</p>
     ${qci?'<p>死亡、发病与患病数独立建模。以末五年各年龄层的损失比推算 YLLs 和 YLDs，逐条轨迹汇总后应用训练期校准参数，评分限制在 0–100。</p>':''}
    </section>
    <section><div class="bu-line"><h2>滚动起点验证</h2>${d.validation.length?button('validation-log','验证明细 CSV'):''}</div>
     ${d.diagnostics.length?table(['预测年数','起点数','MAE','末值 MAE','覆盖率','平均宽度','WIS'],d.diagnostics.map(r=>[r.horizon,r.n,fmt(r.mae),fmt(r.naive_mae),pct(r.coverage),fmt(r.mean_width),fmt(r.wis)])):'<p>未启用验证，或训练期不足 13 年。</p>'}
     <p>每个起点只使用此前可用的计数与校准数据，给定随后实际人口，重拟合后抽取 600 条轨迹。MAE 与 WIS 越小越好。少量起点不足以判断长期准确性。</p>
    </section>
    ${d.model?modelView(d.model):''}
    <details class="bu-note" open><summary>贝叶斯模型与限制</summary>
     ${d.engine==='r'?'<p>本次调用本地 R 引擎。以联合后验抽样生成期望计数，随后逐条轨迹汇总。预测以给定人口情景为条件，不能解释为实际结局。</p>':`
     <p>Python 泊松模型使用人口偏置项，年龄、时期与出生队列采用二阶随机游走，另加独立高斯过度离散项。固定先验尺度，以联合后验众数处的拉普拉斯近似抽样。</p>
     <p>此实现未调用 R 的 BAPC 或 INLA，未积分超参数不确定性。每次仅拟合一个人群。长期预测与小样本人群可能对先验十分敏感，结果仅供探索研究。</p>
     `}
    </details>`;
   save('trajectory',d.rows);save('age',d.ages);save('validation-log',d.validation);
   function plot(){
     const rate=$('scale')?.value==='rate',obs=d.rows.filter(r=>r.year<=d.last),pred=d.rows.filter(r=>r.year>d.last);
     const trace=(rows,k,name,color,extra={})=>({type:'scatter',mode:'lines',x:rows.map(r=>r.year),y:rows.map(r=>r[k]),name,line:{color,width:2.2},...extra});
     chart('forecast',[
       trace(pred,rate?'rate_low':'lower','2.5%','#a3bee2',{showlegend:false,line:{width:0}}),
       trace(pred,rate?'rate_high':'upper','97.5%','#a3bee2',{showlegend:false,line:{width:0},fill:'tonexty',fillcolor:'rgba(53,112,190,.17)'}),
       trace(obs,rate?'observed_rate':'observed',qci?'历史评分':'历史观测','#237b74'),
       trace(pred,rate?'rate':'median','预测中位数','#3559bd',{mode:pred.length===1?'markers':'lines'})
     ],{height:350,shapes:[{type:'line',xref:'x',x0:d.last+.5,x1:d.last+.5,yref:'paper',y0:0,y1:1,line:{color:'#a3aabd',dash:'dot',width:1}}]});
   }
   if($('scale'))$('scale').onchange=plot;
   plot();
 }
 root.querySelectorAll('[data-bu]').forEach(b=>b.onclick=()=>{
   if(mode===b.dataset.bu)return;
   mode=b.dataset.bu;lastForm=null;
   root.querySelectorAll('[data-bu]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
   $('output').replaceChildren();controls();run(true);
 });
 controls();await run(!source);
}
