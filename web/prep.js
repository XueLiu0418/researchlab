export function mount(main,ctx){
 const {api,work,e,go,ic,warn,analyze,table,download}=ctx;
 main.innerHTML=`<div class="bar"><a href="#tools">${ic('left')} 全部工具</a></div><div class="pagehead"><h1>数据整理与关联</h1><p>把病例、问卷或特征表按去标识编号一对一匹配。先检查未匹配数量，保留字段定义和转换记录。</p></div>
 <div class="stack prepare"><div class="box"><div class="fields"><label class="field">主表<input type="file" id="primary" accept=".csv,.xlsx,.tsv,.txt"></label><label class="field">附表（可选）<input id="other" type="file" accept=".csv,.xlsx,.tsv,.txt"></label></div>
 <div class="actions"><button id="inspect" class="main">检查字段</button><button id="example">使用示例表</button></div></div><section id="mapper" class="box" hidden></section><section id="out" class="box" hidden></section></div>`;
 const $=q=>main.querySelector(q);
 let files=[];
 const init=()=>{$('#mapper').hidden=$('#out').hidden=true;files=[]};
 $('#primary').onchange=$('#other').onchange=init;
 $('#example').onclick=()=>{
 const ids=['A01','A02','A03','A04','A05','A06','A07','A08','A09','A10','A11','A12'];
 const demo=(s,n)=>new File(['\uFEFF'+s],n+'.csv');
 init();$('#primary').value=$('#other').value='';
 setup([demo('编号,组别\n'+ids.map((s,i)=>s+','+(i<6?'A':'B')).join('\n'),'教学模拟问卷'),demo('样本,读数\n'+ids.slice(0,-1).map((s,i)=>s+','+(10+i%5+(i%2))).join('\n'),'教学模拟测量')])};
 $('#inspect').onclick=()=>setup([$('#primary').files[0],$('#other').files[0]]);
 function setup(input){if(!input[0])return warn('请选择主表。');
 work('正在核对表格',async()=>{
 const [a,b]=await Promise.all(input.map(async f=>{if(!f)return null;const fd=new FormData();fd.append('file',f);return api('prep/inspect',fd)}));
 files=input;const opts=t=>t.fields.map(f=>`<option>${e(f.name)}</option>`).join('');
 const box=$('#mapper');$('#out').hidden=true;box.hidden=false;box.innerHTML=`<h2>主表字段与单位</h2><p class="muted">${e(files[0].name)}，${a.n} 行，${a.duplicates} 条完全重复。${b?e(files[1].name)+'，'+b.n+' 行。附表字段将一并保留。':''}</p>
 ${b?`<div class="fields space"><label class="field">主表编号<select id="key1">${opts(a)}</select></label><label class="field">附表编号<select id="key2">${opts(b)}</select></label><label class="field full">合并方式<select id="how"><option value="left">保留全部主表记录</option><option value="inner">只保留匹配记录</option></select></label></div>`:''}
 <div class="scroll space"><table><thead><tr>${['保留','原列名','类型','缺失','取值数','范围','新列名','乘以','新单位'].map(k=>'<th>'+k+'</th>').join('')}</tr></thead><tbody>${a.fields.map((f,i)=>`<tr><td><input type="checkbox" checked aria-label="保留 ${e(f.name)}"></td><td>${e(f.name)}</td><td>${f.kind}</td><td>${f.missing}</td><td>${f.levels}</td><td>${f.low?e(f.low)+' – '+e(f.high):'—'}</td><td><input value="${e(f.name)}" aria-label="新列名"></td><td><input type="number" step="any" value="1" ${f.kind==='文本'?'disabled':''} aria-label="换算系数"></td><td><input placeholder="保持原单位" aria-label="新单位"></td></tr>`).join('')}</tbody></table></div>
 <label class="check space"><input type="checkbox" id="dedup">移除完全重复行</label><label class="check"><input type="checkbox" id="complete">仅保留所选字段均完整的记录</label><button class="main space" id="apply">生成整理表</button>`;
 $('#apply').onclick=()=>work('正在核对匹配编号',async()=>{
 const fd=new FormData();fd.append('file',files[0]);if(b)fd.append('other',files[1]);
 const columns=Array.from(box.querySelectorAll('tbody tr')).map((row,i)=>{const [keep,name,scale,unit]=row.querySelectorAll('input');return {old:a.fields[i].name,keep:keep.checked,name:name.value,scale:+scale.value,unit:unit.value}});
 fd.append('options',JSON.stringify({columns,x:$('#key1')?.value,y:$('#key2')?.value,how:$('#how')?.value,dedup:$('#dedup').checked,complete:$('#complete').checked}));
 const r=await api('prep/apply',fd),log=r.log;
 const out=$('#out');out.hidden=false;
 out.innerHTML=`<h2>整理结果</h2><div class="info">主表 ${log.rows_in} 行，输出 ${log.rows_out} 行。${b?'匹配 '+log.matched+' 行，只有主表 '+log.only_primary+' 行，只有附表 '+log.only_secondary+' 行。':''}</div>${table({columns:r.preview.columns,rows:r.preview.data})}
 <div class="actions space"><button id="csv">下载数据表</button><button id="log">下载变换记录</button><button id="stat" class="main">常规统计</button><button id="model">临床建模</button><button id="cox">生存分析</button></div>`;
 const file=new File(['\uFEFF'+r.csv],files[0].name.includes('教学模拟')?'教学模拟关联表.csv':'cleaned.csv',{type:'text/csv'});
 $('#csv').onclick=()=>download(file,file.name);$('#log').onclick=()=>download(new Blob([JSON.stringify(log,null,2)]),'processing.json');
 $('#stat').onclick=()=>analyze('stats',file,'',log);$('#model').onclick=()=>analyze('clinical',file,'',log);$('#cox').onclick=()=>analyze('survival',file,'',log);
 out.scrollIntoView({block:'nearest'})})
 })
 }
}

