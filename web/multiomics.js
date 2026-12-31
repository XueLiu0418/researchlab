import {researchPlots} from './plot-reading.mjs?v=75c45309f7193f'
// Paired omics. Read-only inputs, in-memory results and local CSV downloads.
const format=x=>x===0?'0':Math.abs(x)<.001?x.toExponential(2):x.toFixed(4);
const pc=v=>(v*100).toFixed(1)+'%';
function download(key,rows){
  const quote=v=>{
    if(typeof v==='string'&&/^\s*[=+@\-＝＋－＠]/u.test(v))v="'"+v;
    return '"'+String(v).replaceAll('"','""')+'"';
  };
  const csv='\ufeff'+rows.map(r=>r.map(quote).join(',')).join('\r\n');
  const a=document.createElement('a');
  a.download=key+'.csv';a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function records(values){return [Object.keys(values[0]),...values.map(v=>Object.values(v))];}
export async function mount(main,ctx){
  const {api,work,warn,e,ic}=ctx;
  main.innerHTML=`<div class="mo">
  <a class="mo-back" href="#tools">${ic('left')} 返回工具库</a>
  <div class="pagehead"><h1>多组学整合</h1><p>按样本编号匹配两张特征表，观察联合主成分及两组特征之间的相关性。</p></div>
  <div class="mo-in">
   ${['a','b'].map(key=>`<label>组学 ${key.toUpperCase()}　<a href="/api/multiomics/sample/${key}" download>示例表格</a>
     <input type="file" accept=".csv,.tsv,.xlsx,.txt" id="mo-${key}"></label>`).join('')}
    <label>FDR 阈值<input id="mo-alpha" type="number" min="0.00001" max=".99999" step=".01" value="0.05"></label>
    <div class="mo-actions"><button id="mo-demo">演示</button><button class="main" id="mo-run">运行分析 ${ic('right')}</button></div>
  </div>
  <details><summary>输入格式与处理规则</summary><p>每个文件首列为不重复的样本编号，其余各列为已完成组学专属预处理的数值特征。支持 CSV、TSV 和 XLSX。请提前完成归一化及批次核查。至少保留 4 个完整配对样本。跨组学特征对最多 10 万个。</p>
  <p>示例采用 <a href="https://github.com/bioc/mixOmics/blob/RELEASE_3_22/man/breast.TCGA.Rd" target="_blank" rel="noopener noreferrer">mixOmics 6.34.0 · breast.TCGA</a> 已预处理的乳腺癌训练集。组学 A 为 200 个 mRNA 特征，B 为 142 个蛋白测量特征。仅使用两种组学均有测量的 150 个样本。原始研究由 The Cancer Genome Atlas（TCGA）提供。数据为预筛选的教学子集，不能据此估计全队列关联。</p></details>
  <div id="mo-body"></div></div>`;
  const root=main.querySelector('.mo'), $=s=>root.querySelector(s);
  function run(demo){
    const form=new FormData();
    if(demo)form.append('demo','1');
    else{
      for(const k of ['a','b']){
        const file=$('#mo-'+k).files[0];
        if(!file)return warn('请同时选择两份组学表格。');
        form.append(k,file);
      }
    }
    form.append('fdr',$('#mo-alpha').value);
    return work('匹配样本并分析两组特征',async()=>{
      const d=await api('multiomics/run',form);
      if(!root.isConnected)return;
      const grid=d.grid;
      $('#mo-body').innerHTML=`
      <div class="mo-banner"><strong>${d.demo?'TCGA · 乳腺癌配对组学':'已分析上传表格'}</strong>
       <span>${d.demo?'mixOmics 教学子集　·　A 为 mRNA，B 为蛋白测量值':d.names.map(e).join('　/　')}</span></div>
      <div class="mo-count">
       <div><small>完整配对样本</small><b>${d.n}</b><small>共有编号 ${d.shared} 个</small></div>
       <div><small>纳入特征 A / B</small><b>${d.p} / ${d.q}</b><small>排除 ${d.removed.length} 个恒定特征</small></div>
       <div><small>前两主成分解释率</small><b>${pc(d.variance[0]+d.variance[1])}</b><small>两块等权标准化</small></div>
       <div><small>FDR ≤ ${e(d.alpha)}</small><b>${d.hits}</b><small>共检验 ${d.pairs.length.toLocaleString()} 个特征对</small></div>
      </div>
      <div class="mo-plots">
       <section><h2>联合主成分</h2><small>每个点为一个完整配对样本</small><div id="mo-pca"></div></section>
       <section><h2>跨组学 Pearson 相关</h2><small>行对应 A，列对应 B。按 PC1 权重绝对值各显示前 14 项。</small><div id="mo-map"></div></section>
      </div>
      <div class="mo-line"><h2>跨组学相关结果</h2><div class="mo-actions">
      <button id="mo-pairs">${ic('down')} 全部相关</button>
      <button id="mo-scores">样本得分</button><button id="mo-weights">主成分载荷</button>
      ${d.excluded.length?'<button id="mo-omitted">排除记录</button>':''}</div></div>
      <p class="mo-note">按双侧 P 值从小到大显示前 12 对，导出包含全部特征对。校正覆盖所有检验。</p>
      <div class="mo-grid"><table><thead><tr><th>组学 A</th><th>组学 B</th><th>Pearson r</th><th>P 值</th><th>BH FDR</th></tr></thead><tbody>
      ${d.pairs.slice(0,12).map(([a,b,r,p,q])=>`<tr><td>${e(a)}</td><td>${e(b)}</td><td>${format(r)}</td><td>${format(p)}</td><td>${format(q)}</td></tr>`).join('')}</tbody></table></div>
      <details open><summary>样本核对与统计方法</summary>
       <p>A 表 ${d.nA} 行，B 表 ${d.nB} 行。仅 A 表 ${d.nA-d.shared} 行，仅 B 表 ${d.nB-d.shared} 行。共有样本因缺失排除 ${d.shared-d.n} 行。未进行缺失值插补。</p>
       ${d.removed.length?'<p>移除恒定特征　'+d.removed.map(e).join('、')+'</p>':''}
       <p>完整配对后，各列减均值再除以样本标准差，每个数据块再除以其有效特征数的平方根，使两个数据块的总方差相等。拼接后做联合 PCA，载荷文件给出前两个主成分的单位特征向量。</p>
       <p>以全部配对样本计算跨块 Pearson 相关，按双侧 t 检验、Benjamini–Hochberg 法校正。结果依赖观察独立及近似二元正态假设，可能受批次、离群值与混杂影响。相关不证明调控关系。</p>
       <p>实现采用 scikit-learn、NumPy、SciPy。<a href="https://bioconductor.org/packages/mixOmics/" target="_blank" rel="noopener noreferrer">mixOmics</a> 可进一步参考同样本多组学分析方法。本次未执行监督学习或 DIABLO。</p>
       ${d.sha.map((hash,i)=>`<p>组学 ${i?'B':'A'}　SHA-256　<code>${e(hash)}</code></p>`).join('')}
      </details>`;
      $('#mo-pairs').onclick=()=>download('cross-block-correlations',[['feature_A','feature_B','Pearson_r','p','BH_FDR'],...d.pairs]);
      $('#mo-scores').onclick=()=>download('joint-PCA-scores',records(d.scores));
      $('#mo-weights').onclick=()=>download('joint-PCA-loadings',records(d.loadings));
      if(d.excluded.length)$('#mo-omitted').onclick=()=>download('excluded-samples',records(d.excluded));
      await ctx.plot();
      if(!root.isConnected)return;
      const layout={height:380,paper_bgcolor:'white',plot_bgcolor:'white',
        margin:{l:54,b:55,t:20,r:20},font:{family:'Segoe UI,Microsoft YaHei,sans-serif',size:12,color:'#45556c'}};
      const axis={automargin:true,gridcolor:'#ecedf4',zerolinecolor:'#bac1d9'};
      const opts={responsive:true,displaylogo:false,toImageButtonOptions:{format:'png',scale:3}};
      const short=(s,i)=>e(s.length>18?s.slice(0,14)+'…'+(i+1):s);
      await Promise.all([researchPlots({d,grid}).newPlot($('#mo-pca'),[{
        x:d.scores.map(s=>s.PC1),y:d.scores.map(s=>s.PC2),text:d.scores.map(s=>e(s.sample_id)),
        type:'scatter',mode:'markers',marker:{size:d.n>2000?3:8,color:'#4056c7',opacity:.72},
        hovertemplate:'%{text}<br>PC1 %{x:.3f}<br>PC2 %{y:.3f}<extra></extra>'}],
        {...layout,xaxis:{...axis,title:{text:'PC1 ('+pc(d.variance[0])+')'}},yaxis:{...axis,title:{text:'PC2 ('+pc(d.variance[1])+')'}}},opts),
       researchPlots({d,grid}).newPlot($('#mo-map'),[{type:'heatmap',x:grid.b.map(short),y:grid.a.map(short),z:grid.r,
        text:grid.r.map((row,i)=>row.map((v,j)=>e(grid.a[i])+' × '+e(grid.b[j])+'<br>r = '+format(v)+'<br>FDR = '+format(grid.fdr[i][j]))),
        hovertemplate:'%{text}<extra></extra>',zmin:-1,zmax:1,colorscale:[[0,'#2b659c'],[.5,'#f8fafc'],[1,'#bd472d']],
        xgap:1,ygap:1,colorbar:{thickness:11,len:.85,title:{text:'r'}}}],
        {...layout,xaxis:{type:'category',tickangle:-50,automargin:true,tickfont:{size:10}},yaxis:{type:'category',autorange:'reversed',automargin:true,tickfont:{size:10}}},opts)]);
    });
  }
  $('#mo-run').onclick=()=>run(false);
  $('#mo-demo').onclick=()=>run(true);
  await run(true);
}
