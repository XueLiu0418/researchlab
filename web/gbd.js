import {receive} from './handoffs.mjs?v=e268544052fa96'
import {prepareTableFile,tableAudits} from './sheet-in.mjs?v=e268544052fa96'
import {researchPlots} from './plot-reading.mjs?v=e268544052fa96'
// GBD Results Tool long-form explorer. All processing is local.
const dims={measure:'指标', metric:'度量', cause:'病因', age:'年龄组', sex:'性别', rei:'风险因素'};
const palette=['#3e53c4','#148479','#d56b3b','#8d56bb','#b59024','#247baf','#b63d69','#536876'];
const fmt=v=>v==null?'—':Number(v).toLocaleString('zh-CN',{maximumSignificantDigits:5});
const pct=v=>v==null?'—':(v>0?'+':'')+v.toFixed(2)+'%';
const safe=v=>typeof v==='string' && /^\s*[=+@\-＝＋－＠]/u.test(v)?"'"+v:v;
function csv(rows){
  const keys=Object.keys(rows[0]);
  return '\ufeff'+[keys,...rows.map(r=>keys.map(k=>r[k]))].map(row=>row.map(v=>'"'+String(safe(v)??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
}
function save(name,body){
  const link=document.createElement('a');
  const url=URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8'}));
  link.download=name;link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
export async function mount(main,ctx){
  const {api,work,warn,e,ic,analyze}=ctx;
  if(!document.querySelector('link[href*="/gbd.css?v=e268544052fa96"]')){
    const css=document.createElement('link');
    css.href='/researchlab/web/gbd.css?v=e268544052fa96';css.rel='stylesheet';document.head.append(css);
  }
  main.innerHTML=`<div class="gbd">
    <div class="gb-nav"><a href="#home">${ic('left')} 分析工作台</a><a target="_blank" rel="noopener noreferrer" href="https://data.worldbank.org/indicator/SH.DYN.MORT">World Bank · WDI ${ic('diag')}</a></div>
    <div class="gb-head"><div class="pagehead"><h1>人群健康与疾病负担</h1><p>使用已获授权的地区汇总数据，比较年度趋势、疾病负担及估计年变化百分比。</p></div>
      <div class="gb-actions"><button id="gb-demo">载入公开示例</button>
       <input id="gb-file" type="file" accept=".csv,.tsv,.xlsx,.txt" hidden>
       <button id="gb-load" class="main">${ic('upload')} 导入健康指标表</button></div>
    </div>
    <div class="gb-pro-entry"><a href="#population/trends">趋势分解与健康公平</a><span>趋势与分解 · 健康不平等 · QCI 校验 · 联合抽样</span><button id="gb-research" class="main">按当前筛选继续</button></div>
    <div class="gb-source"><a href="#population/map"><strong>全球负担地图 · QCI · 贝叶斯 APC 预测</strong> ${ic('right')}</a><span>按当前筛选条件查看全部地区</span><button id="gb-map">带入世界地图</button></div>
    <details class="gb-help" id="gb-short"><summary>只有地区、年份和数值三列？</summary>
      <p>适用于单一指标的年度汇总数据。列名使用 location、year、val，或地区、年份、数值。填写下列口径后，再点击导入健康指标表。已有字段优先，未报告的分层信息会明确标出。</p>
      <div class="gb-short-grid">
       <label>指标名称<input id="gb-measure" maxlength="90"></label>
       <label>度量<select id="gb-metric"><option value="">请选择</option><option value="Rate">率</option><option value="Number">人数或例数</option><option value="Percent">百分比</option><option value="Index">指数</option></select></label>
       <label>单位或分母<input id="gb-unit" maxlength="60"></label>
       <label>来源与版本<input id="gb-cite" maxlength="110"></label>
      </div>
      <div id="gb-pending" hidden><span></span>　<button id="gb-confirm" class="main">确认口径并读取</button></div>
      <small>仅对可比且为正的率估计 EAPC。录入计数不会自动换算为率。</small>
    </details>
    <details class="gb-help"><summary>数据格式与来源</summary>
       <p>可使用统计年鉴、登记系统、公开数据库或自有汇总表。每行需包含 location、measure、metric、age、sex、cause、year、val，支持带 _name 的列名与 year_id。风险因素可用 rei_name。区间列 lower 和 upper 应成对提供。请分别导入不同版本或情景的数据。</p>
       <p>演示使用 <a href="https://data.worldbank.org/indicator/SH.DYN.MORT" target="_blank" rel="noopener noreferrer">世界银行 WDI · UN IGME</a> 的儿童死亡率（CC BY 4.0），单位为每千活产。示例未包含 IHME 估计值或原始不确定区间。<a href="/api/gbd/sample" download>下载示例 CSV</a></p>
    </details>
    <div id="gb-panel"></div></div>`;
  const root=main.querySelector('.gbd'), $=selector=>root.querySelector(selector);
  const bind=(id,fn)=>{const el=$('#gb-'+id);if(el)el.onclick=fn;};
  let state,pending;
  async function load(file){
    const form=new FormData();
    if(!file)form.append('demo','1');
    await work('读取疾病负担数据',async()=>{
      if(file){
        const prepared=await prepareTableFile(file)
        const names=tableAudits.get(prepared)?.mapping.filter(k=>!k.excluded).map(k=>k.field.trim().toLowerCase())||[]
        if(names.length>=3&&names.some(k=>['location','country','iso3','地区','国家','region','area'].includes(k))&&names.some(k=>['year','年份','年'].includes(k))&&names.some(k=>['val','value','数值','估计值'].includes(k))&&names.length<8&&file!==pending){
          pending=prepared
          $('#gb-short').open=true
          $('#gb-pending').hidden=false
          $('#gb-pending span').textContent=prepared.name
          $('#gb-measure').focus()
          if(!['measure','metric','unit','cite'].every(k=>$('#gb-'+k).value.trim()))return
        }
        form.append('file',prepared)
        if($('#gb-short').open){
          const context=Object.fromEntries(['measure','metric','unit','cite'].map(k=>[k,$('#gb-'+k).value.trim()]))
          if(pending===prepared||Object.values(context).some(Boolean))form.set('context',JSON.stringify(context))
        }
      }
      const data=await api('gbd/load',form);
      if(!root.isConnected)return;
      pending=null;$('#gb-pending').hidden=true;state=data;await render();
    });
  }
  bind('demo',()=>load());
  bind('research',async()=>{
    if(state){const mod=await import('/researchlab/web/gbdpub.js?v=e268544052fa96');mod.fromGBD({token:state.token,filters:state.filters,locations:state.locations,start:state.start,end:state.end})}
    ctx.go('gbdpub');
  });
  bind('map',async()=>{
    if(!state)return ctx.go('burden');
    const mod=await import('/researchlab/web/burden.js?v=e268544052fa96');
    mod.fromGBD({token:state.token,...state.filters,start:state.start,end:state.end});
    ctx.go('burden');
  });
  bind('confirm',()=>{if(pending)load(pending)});
  bind('load',()=>$('#gb-file').click());
  $('#gb-file').onchange=evt=>{const file=evt.target.files[0];evt.target.value='';if(file)load(file);};
  const options=(items,selected)=>items.map(v=>`<option value="${e(v)}" ${v===selected?'selected':''}>${e(v)}</option>`).join('');
  async function update(extra){
    await work('更新地区与时间范围',async()=>{
      const d=await api('gbd/query',{token:state.token,filters:state.filters,locations:state.locations,start:state.start,end:state.end,...extra});
      if(!root.isConnected)return;
      state=d;await render();
    });
  }
  async function render(){
    const d=state, f=d.filters, n=d.summary[0], hasCI=d.rows.some(r=>r.lower!=null);
    const source=d.demo?'世界银行 WDI · UN IGME，CC BY 4.0':d.name;
    const full=d.rows.map(row=>({source,...f,...row}));
    const trends=d.summary.map(row=>({source,...f,start:d.start,end:d.end,...row}));
    const locList=d.regions.map(v=>`<label><input type="checkbox" value="${e(v)}" ${d.locations.includes(v)?'checked':''}>${e(v)}</label>`).join('');
    $('#gb-panel').innerHTML=`
      <div class="gb-source"><strong>${e(d.name)}</strong><span>${d.demo?'公开示例 · 非 IHME 数据':'本机导入 · 请核对原始计量单位'}</span><span>${d.total.toLocaleString()} 行　·　${d.regions.length} 个可选地区</span></div>
      <section class="gb-filter">
        ${Object.entries(d.dimensions).map(([k,values])=>`<label>${e(dims[k])}<select data-key="${k}">${options(values,f[k])}</select></label>`).join('')}
        <label>起始年<select id="gb-start">${options(d.years.filter(y=>y<=d.end),d.start)}</select></label>
        <label>结束年<select id="gb-end">${options(d.years.filter(y=>y>=d.start),d.end)}</select></label>
      </section>
      <details class="gb-pick"><summary>比较地区　<strong>${d.locations.map(e).join('　/　')}</strong></summary>
        <div class="gb-list">${locList}</div><div class="gb-actions"><button id="gb-apply" class="main">应用地区选择</button><small>可选择 1 至 8 个地区</small></div>
      </details>
      <div class="gb-kpi">
       <div><small>${e(n.location)} · ${d.end} 年</small><b>${fmt(n.last)}</b><small>${e(f.metric)}</small></div>
       <div><small>期间相对变化</small><b>${pct(n.change)}</b><small>${d.start} 至 ${d.end} 年</small></div>
       <div><small>年变化百分比 EAPC</small><b>${pct(n.eapc)}</b><small>${n.ci_low!=null?'95% CI　'+pct(n.ci_low)+' 至 '+pct(n.ci_high):e(n.note||'区间不可用')}</small></div>
       <div><small>纳入地区</small><b>${d.locations.length}</b><small>共 ${d.rows.length} 条年度记录</small></div>
      </div>
      <div class="gb-plots">
        <section><h2>年度趋势</h2><p class="gb-desc">${e([f.measure,f.cause,f.age,f.sex,f.rei].filter(Boolean).join(' · '))}</p>
        <div id="gb-line" class="gb-chart"></div></section>
        <section><h2>${d.end} 年地区比较</h2><p class="gb-desc">${e(f.metric)}</p><div id="gb-bars" class="gb-chart"></div></section>
      </div>
      <p class="gb-caption">${hasCI?'区间沿用上传文件的 lower 与 upper。阴影和误差线仅显示有完整上下限的记录。':'原表未提供该筛选范围的上下限，图中仅展示点估计。'} 缺失年份不插补。可使用图表工具栏保存图片。</p>
      <div class="gb-head gb-sub"><h2>地区变化与区间</h2><div class="gb-actions">
        <button id="gb-export">${ic('down')} 趋势表</button><button id="gb-data">${ic('down')} 筛选数据</button><button id="gb-analyze">送至常规统计 ${ic('right')}</button>
      </div></div>
      <div class="gb-scroll">
      <table><thead><tr><th>地区</th><th>年份数</th><th>${d.start} 年</th><th>${d.end} 年及原始区间</th><th>相对变化</th><th>EAPC</th><th>95% CI</th><th>提示</th></tr></thead>
      <tbody>${d.summary.map((v,i)=>{
        const last=d.rows.find(r=>r.year===d.end && r.location===v.location);
        return `<tr><td><i style="background:${palette[i]}"></i>${e(v.location)}</td><td>${v.n}</td><td>${fmt(v.first)}</td>
         <td>${fmt(v.last)}${last?.lower!=null?' ['+fmt(last.lower)+', '+fmt(last.upper)+']':''}</td>
         <td>${pct(v.change)}</td><td>${pct(v.eapc)}</td><td>${v.ci_low!=null?pct(v.ci_low)+' 至 '+pct(v.ci_high):'—'}</td><td>${e(v.note||'—')}</td></tr>`;
       }).join('')}</tbody></table></div>
      <details class="gb-help gb-bottom"><summary>方法、限制与来源核查</summary>
      <p>相对变化按（末年值 − 首年值）/ 首年值 × 100% 计算。缺失任一端点、首年为零或仅选择一年时不报告相对变化。地区独立展示，跨年龄、性别与地区不自动求和。</p>
      <p>对至少三个年份且全部为正的率，以实际年份为自变量拟合 ln(率) = α + β × 年份。EAPC = 100 × [exp(β) − 1]。按 n − 2 个自由度的 t 分布计算斜率的 95% 区间，再作相同变换。缺年时只使用实际记录。该分析不执行年龄标准化。请根据年龄字段判断所用率的类型。</p>
      <p>模型假设对数线性趋势和年度残差独立，未传播原始估计的不确定性，未校正时间自相关。回归置信区间与原始上下限含义不同。送至常规统计后建议仅做描述，多个地区的年度观测不应简单视作独立样本。</p>
      <p>来源　${e(source)}<br>输入 SHA-256　<code>${e(d.sha)}</code></p>
      </details>`;
    root.querySelectorAll('[data-key]').forEach(s=>s.onchange=()=>update({filters:{...f,[s.dataset.key]:s.value}}));
    $('#gb-start').onchange=ev=>update({start:Number(ev.target.value)});
    $('#gb-end').onchange=ev=>update({end:Number(ev.target.value)});
    bind('apply',()=>{
      const list=Array.from(root.querySelectorAll('.gb-list input:checked'),el=>el.value);
      if(!list.length||list.length>8)return warn('请选择 1 至 8 个地区。');
      update({locations:list});
    });
    bind('export',()=>save('burden-trends.csv',csv(trends)));
    bind('data',()=>save('burden-series.csv',csv(full)));
    bind('analyze',()=>analyze('stats',new File([csv(full)],'population.csv',{type:'text/csv'}),'对选中地区的疾病负担序列做描述性统计'));
    await ctx.plot();
    if(!root.isConnected)return;
    const traces=[], bars=[],years=Array.from({length:d.end-d.start+1},(_,i)=>d.start+i);
    d.locations.forEach((loc,i)=>{
      const values=new Map(d.rows.filter(r=>r.location===loc).map(r=>[r.year,r]));
      const yy=key=>years.map(year=>values.get(year)?.[key]??null);
      const base={type:'scatter',x:years,name:e(loc),legendgroup:String(i),connectgaps:false};
      const color=palette[i];
      if(Array.from(values.values()).some(v=>v.lower!=null)){
        const edge={...base,mode:'lines',line:{width:0,color},showlegend:false,hoverinfo:'skip'};
        traces.push({...edge,y:yy('lower')},{...edge,y:yy('upper'),fill:'tonexty',fillcolor:color+'1c'});
      }
      traces.push({...base,y:yy('val'),mode:'lines+markers',line:{width:2,color},marker:{size:years.length>50?2:4.8},
        hovertemplate:'%{x} 年　%{y:.5g}<extra>%{fullData.name}</extra>'});
      const last=values.get(d.end);
      if(last)bars.push({...last,color});
    });
    const style={paper_bgcolor:'white',plot_bgcolor:'white',height:324,margin:{l:52,b:42,t:10,r:20},
      font:{family:'Segoe UI, Microsoft YaHei, sans-serif',size:12,color:'#4b5770'},
      yaxis:{automargin:true,gridcolor:'#e8ebf3',zeroline:false},
      xaxis:{automargin:true,showgrid:false,tickformat:'d',dtick:Math.max(1,Math.ceil(years.length/6))},
      legend:{orientation:'h',y:-.15,x:0}};
    const opts={responsive:true,displaylogo:false,modeBarButtonsToRemove:['lasso2d','select2d'],toImageButtonOptions:{scale:3,format:'png'}};
    bars.sort((a,b)=>a.val-b.val);
    const err=bars.map(v=>v.lower!=null && v.lower<=v.val && v.upper>=v.val);
    await Promise.all([
      researchPlots().newPlot($('#gb-line'),traces,{...style,yaxis:{...style.yaxis,title:{text:e(f.metric)}}},opts),
      researchPlots().newPlot($('#gb-bars'),[{type:'bar',orientation:'h',y:bars.map(v=>e(v.location)),x:bars.map(v=>v.val),
        marker:{color:bars.map(v=>v.color)},width:.55,hovertemplate:'%{y}　%{x:.5g}<extra></extra>',
        error_x:{type:'data',symmetric:false,array:bars.map((v,i)=>err[i]?v.upper-v.val:0),
          arrayminus:bars.map((v,i)=>err[i]?v.val-v.lower:0),visible:err.some(Boolean),color:'#263554',thickness:1.1,width:3}}],
        {...style,xaxis:{gridcolor:'#e8ebf3',rangemode:'tozero',automargin:true},yaxis:{automargin:true,type:'category',showgrid:false}},opts)
    ]);
  }
  await load(receive('gbd')?.file);
}
