import {t,h,field,select,table,save,zip,styleSheet,listenWhileMounted,useButtons,items} from './labkit.mjs?v=fcb0b43d787f82'
import {cleanCSV} from './fabric-engine.mjs?v=fcb0b43d787f82'
import {variantPlate,variantRefs} from './variant-figure.mjs?v=fcb0b43d787f82'
import {variants,variantDemo,inputVariants,variantExports,negLog,showP} from './variant-stats.mjs?v=fcb0b43d787f82'
import {control as b,flag,stats,sources,hint,artSection,artPackage,artButtons,optionsChanged} from './analysis-plate.mjs?v=fcb0b43d787f82'
import {dec} from './figure-reading.mjs?v=fcb0b43d787f82'

const presets=type=>({source:type,scale:'p',gap:type==='sim'?'25':'250000',span:type==='sim'?'80':'500000',top:type==='cad'?'42':'',cutoff:'5e-8',full:type==='sim',df1:type==='sim',search:'',build:'',title:''})
const cadSources=[['GCST90132314','https://www.ebi.ac.uk/gwas/studies/GCST90132314'],['Aragam et al. · Nature Genetics','https://www.nature.com/articles/s41588-022-01233-6'],['GRCh38.p14 · GWAS Catalog','https://www.ebi.ac.uk/gwas/docs/methods/curation/']]
export async function mount(main,ctx){
 styleSheet();styleSheet('clinical-art')
 const root=document.createElement('div');root.className='vx-work lx';root.setAttribute('translate','no');main.replaceChildren(root)
 const $=s=>root.querySelector(s),q=k=>root.querySelector('[name="'+k+'"]')
 let opt=presets('cad'),d=null,result=null,v={},fig=null,serial=0,offset=0
 const source=()=>opt.source==='sim'?'qqman · simulated':opt.source==='cad'?'GCST90132314 · Aragam et al.':opt.title||'ResearchLab'
 const name=()=>'GWAS-'+d.sha.slice(0,12)
 function redraw(){
   if(!result||!$('[data-plate]'))return
   fig=variantPlate(result,v)
   $('[data-plate]').innerHTML=artSection(fig,v)
 }
 function form(){
   const cad=opt.source==='cad',sim=opt.source==='sim',upload=opt.source==='file'
   const settings=upload?`<details class="vx-schema" open><summary>${t('映射汇总统计字段','Map summary columns')}</summary>
    <div class="lx-grid" style="--n:4">${select('scale',t('信号尺度','Input scale'),[['p','P'],['log','−log₁₀ P']],opt.scale)}
    ${([['id',t('变异编号','Variant ID')],['chr',t('染色体','Chromosome')],['pos',t('位置 bp','Position bp')],['p','P'],['log','−log₁₀ P'],['gene',t('映射基因','Mapped gene')],['ea',t('效应等位基因','Effect allele')],['or','OR'],['lo',t('OR 区间下限','OR lower bound')],['hi',t('OR 区间上限','OR upper bound')]]).filter(([a])=>!['p','log'].includes(a)||opt.scale===a).map(([k,label])=>select('col_'+k,label,[['','—'],...d.keys.map(s=>[s,s])],d.cols[k])).join('')}
    ${field('title',t('研究及人群','Study and population'),opt.title,'maxlength="50"')}${field('build',t('基因组版本','Genome build'),opt.build,'maxlength="40"')}</div>
    <div class="lx-controls">${flag('full',t('全量检验，未按关联强度筛选','All tested variants, unselected by P'),opt.full)}${flag('df1',t('检验自由度为 1','One degree of freedom'),opt.df1,opt.full?'':'disabled')}</div>
    <small>${t('仅在上述条件成立时启用相应诊断。OR 使用原尺度。请先统一等位基因与坐标版本。','Choose only the assumptions that apply. Use unlogged OR values. Harmonise alleles and genome builds first.')}</small></details>`:''
   return `<section class="lx-panel"><div class="lx-between"><h2>${h(source())}</h2><small>${d.rows.length.toLocaleString('en-US')}　×　${d.keys.length}　·　SHA-256　${d.sha.slice(0,12)}</small></div>
   ${cad?hint(t('冠状动脉疾病关联记录，来自 GWAS Catalog v2。文献收录子集，包含同坐标不同编号的记录。采用目录坐标 GRCh38.p14，不做全基因组分布诊断。','Coronary artery disease, GWAS Catalog v2. These are selected records in GRCh38.p14, including IDs at the same coordinate. Genome-wide null diagnostics are disabled.')):sim?hint(t('qqman 的 16,470 条模拟结果。位置和标识均为教学编码，不对应真实人群或变异。','The 16,470 results from qqman are simulated. Coordinates and identifiers are for teaching only.')):''}
   ${settings}
   <div class="lx-grid vx-controls" style="--n:4">
   ${field('cutoff',t('显著性阈值 P','P threshold'),opt.cutoff,'maxlength="28"')}
   ${field('gap',t('相邻信号间距 bp','Linkage gap bp'),opt.gap,'type="number" min="0" max="50000000"')}
   ${field('span',t('局部窗口半径 bp','Window radius bp'),opt.span,'type="number" min="1" max="100000000"')}
   ${field('top',t('全局纵轴上界','Overview y limit'),opt.top,'type="number" placeholder="'+t('自动','Auto')+'" min="0" step="any"')}</div>
   <div class="lx-controls vx-search">${field('search',t('定位编号、坐标或映射基因','Find ID, position or mapped gene'),opt.search,'maxlength="125" placeholder="'+(cad?'rs2891168 · 9:22098620':t('留空定位最小 P','Blank selects smallest P'))+'"')}
   ${b('run',t('生成关联图','Generate figures'),true)}${b('reset',t('重置定位','Clear focus'))}</div>
   <small>${t('坐标使用 染色体:位置。存在多条基因匹配时定位到 P 值最小的记录。相邻记录按距离合并，只给出候选区间。','Use chromosome:position. Multiple gene matches select the lowest P. Consecutive hits are grouped by distance only.')}</small></section>`
 }
 function render(){
   root.innerHTML=`<div class="lx-head"><div><div class="lx-kicker">RESEARCHLAB　/　GENETIC ASSOCIATIONS</div><h1>${t('GWAS 结果探索','GWAS results')}</h1>
    <p>${t('查看变异级汇总结果、局部信号和覆盖范围。','Inspect variant-level summaries, regional signals and test coverage.')}</p></div>
    <div class="lx-controls"><a href="#geo">GEO →</a><a href="#figstudio">${t('论文组图','Figure studio')} →</a></div></div>
    <div class="lx-controls">${b('cad',t('冠心病 · 收录关联','CAD associations'),opt.source==='cad')}${b('sim',t('模拟全表 · qqman','Simulation · qqman'),opt.source==='sim')}${b('upload',t('导入汇总表','Import summary table')+' ↑',opt.source==='file')}
    <input id="vx-file" hidden type="file" accept=".csv,.tsv,.txt,.gz">${b('sample',opt.source==='file'?t('字段模板','Template'):t('示例与许可','Data & licence'))}</div>
    <p class="lx-note">${t('仅限人类变异汇总表，CSV、TSV、TXT 或其 gzip。解压后不超过 50 MB、35 万行。大表可按染色体拆分并使用子集模式。请勿导入个体基因型。','Human association summaries only. CSV, TSV, TXT or gzip up to 50 MB and 350,000 rows after expansion. Use subset mode for chromosome extracts. No individual genotypes.')}</p>
    ${d?form():''}<div data-content></div>
    <section class="lx-panel"><h3>${t('统计口径与文献','Methods & references')}</h3>
    <p>${t('P = 0 的记录不以任意小量替换，转而列在排除表。科学计数法可直接读取极小 P。相同编号、位置和效应等位基因的重复行保持原样，关闭 QQ 诊断。不同编号在同一坐标处单独保留。','Zero P values are excluded and listed. Very small scientific-notation P values are read directly. Repeated ID, position and effect allele records are retained with QQ diagnostics suppressed. Coincident IDs are preserved.')}</p>
    <p>${t('QQ 参考分位为 (i − 0.5) / n，独立均匀分布下按 Beta(i, n + 1 − i) 计算逐点区间。λGC 是一自由度卡方统计量中位数与理论中位数的比值。','QQ reference probabilities use (i − 0.5) / n. Under independence, pointwise intervals use Beta(i, n + 1 − i). λGC divides the median 1-df chi-squared statistic by its theoretical median.')}</p>
    ${sources(opt.source==='cad'?[...cadSources,...variantRefs]:variantRefs)}</section>`
   if(result)output()
 }
 function rows(){
   const r=result
   if(!r)return
   const g=r.groups.slice(offset,offset+15)
   $('[data-groups]').innerHTML=g.length?`<div class="lx-scroll"><table><thead><tr>${[t('候选区间','Interval'),t('记录','Records'),'ID','P',t('映射基因','Mapped gene'),''].map(k=>'<th>'+k+'</th>').join('')}</tr></thead><tbody>${g.map((a,i)=>`<tr><td>${a.chr}:${a.start}–${a.end}</td><td>${a.n}</td><td>${h(a.lead.id)}</td><td>${showP(a.lead.log)}</td><td>${h(a.lead.gene||'—')}</td><td>${b('focus',t('定位','Locate'),false,'data-i="'+(offset+i)+'"')}</td></tr>`).join('')}</tbody></table></div>
    <div class="lx-controls">${b('prev','←',false,offset?'':'disabled')}<small>${offset+1}–${offset+g.length} / ${r.groups.length}</small>${b('next','→',false,offset+15>=r.groups.length?'disabled':'')}</div>`:hint(t('按当前阈值没有命中。','No signals met this threshold.'))
 }
 function output(){
   const r=result,qc=r.qc
   const msg=r.qq?t('已按所有有效记录计算 QQ 分位。','QQ quantiles use all valid rows.'):t('未计算 QQ 图。全表须无重复键和零值 P，且须确认未经阈值筛选。','No QQ plot. It requires unselected results without duplicate keys or zero P values.')
   $('[data-content]').innerHTML=`<section class="lx-panel">${stats([[t('保留记录','Valid records'),r.out.length],[t('达到阈值','Hits'),r.hits],[t('候选区间','Intervals'),r.groups.length],['λGC',r.qq?.lambda==null?'—':dec(r.qq.lambda)]])}
    <small>${h(msg)}</small>${table([t('排除行','Excluded'),t('染色体','Chromosome'),t('位置','Position'),'P = 0',t('其他 P 异常','Other P errors'),t('同位点额外行','Coincident'),t('重复键','Duplicate key'),t('区间异常','Invalid CI')],[[r.excluded.length,qc.chr,qc.position,qc.zero,qc.p,qc.coincident,qc.duplicates,qc.orInvalid]])}
    <div class="lx-controls">${b('pack',t('下载完整分析包','Analysis ZIP')+' ↓',true)}${b('region',t('局部记录 CSV','Region CSV')+' ↓')}</div></section>
    <div data-plate></div>
    <section class="lx-panel"><h2>${t('按最小 P 排序的候选区间','Intervals ranked by smallest P')}</h2><div data-groups></div></section>`
   redraw();rows()
 }
 function invalidate(){result=fig=null;offset=0;const target=$('[data-content]');if(target)target.replaceChildren()}
 function run(){
    invalidate()
    if((opt.top!==''&&!(+opt.top>0&&+opt.top>negLog(opt.cutoff)&&+opt.top<=1e6))||opt.gap==='')throw Error(t('请检查距离参数，纵轴上界应高于阈值线，也可留空。','Check gap and y limit. Use a limit above the threshold line or leave it blank.'))
    result=variants(d,opt);output();globalThis.LabAudit?.record?.('variants/run',{},{n:result.out.length,rows:d.rows.length,warnings:result.excluded.length,method:result.qq?'qq':'subset'})
 }
 async function load(type,file){
    const id=++serial
    let txt
    if(file){
      if(file.size>50*1024**2)throw Error(t('文件超过 50 MB。','File above 50 MB.'))
      const stream=file.stream(),reader=(/\.gz$/i.test(file.name)?stream.pipeThrough(new DecompressionStream('gzip')):stream).getReader(),dec=new TextDecoder('utf8',{fatal:true})
      let count=0;txt=''
      try{while(true){const {value,done}=await reader.read();if(done)break;count+=value.length;if(count>50*1024**2)throw Error(t('解压超过 50 MB。','Decompressed file exceeds 50 MB.'));txt+=dec.decode(value,{stream:true})}txt+=dec.decode()}finally{await reader.cancel().catch(()=>{})}
    }else txt=await variantDemo(type)
    const next=await inputVariants(txt)
    if(id!==serial||!root.isConnected)return
    invalidate();d=next;opt=presets(type);if(!d.cols.p&&d.cols.log)opt.scale='log';v={};render();if(!file)run()
 }
 const go=()=>ctx.work(t('核查记录并绘图','Checking variant summaries'),run)
 root.oninput=e=>{const a=e.target;if(a.tagName==='INPUT'&&a.type!=='checkbox'&&Object.hasOwn(opt,a.name)){opt[a.name]=a.value;invalidate()}}
 root.onchange=async e=>{
    const el=e.target,k=el.name
    try{
       if(el.id==='vx-file'&&el.files[0]){const f=el.files[0];el.value='';return await ctx.work(t('读取汇总表','Reading summary table'),()=>load('file',f))}
       if(optionsChanged(el,v)){redraw();return}
       if(k.startsWith('col_')){d.cols[k.slice(4)]=el.value;invalidate()}
       if(Object.hasOwn(opt,k)){opt[k]=el.type==='checkbox'?el.checked:el.value;invalidate();if(k==='scale'||k==='full')render()}
    }catch(e){ctx.warn(e.message)}
 }
 const pkg=()=>{
    const output=Object.fromEntries(Object.entries(variantExports(result)).map(([key,values])=>[key,cleanCSV(values)]))
    const config={...opt,columns:d.cols,sha256:d.sha,qc:result.qc,lambda:result.qq?.lambda??null,refs:opt.source==='cad'?[...cadSources,...variantRefs]:variantRefs}
    save(name()+'.zip',zip({...output,...artPackage(fig),'settings.json':JSON.stringify(config,null,2)}),'application/zip')
 }
 useButtons(root,ctx,{
   ...artButtons(ctx,()=>fig,name,source),
   upload:()=>$('#vx-file').click(),cad:()=>load('cad'),sim:()=>load('sim'),run:go,pack:pkg,
   sample:()=>{if(opt.source==='file')return save('summary.csv','SNP,CHR,BP,P,GENE,EA,OR,LCL,UCL\n','text/csv')
     const a=document.createElement('a');a.href=new URL('./samples/'+(opt.source==='cad'?'cad-associations.zip':'qqman-demo.zip'),import.meta.url);a.download='';a.click()},
   prev:()=>{offset=Math.max(0,offset-15);rows()},next:()=>{offset+=15;rows()},
   focus:el=>{const best=result.groups[+el.dataset.i].lead;opt.search=q('search').value=best.id;run();$('[data-plate]').scrollIntoView({block:'start'})},
   region:()=>save(name()+'-region.csv',cleanCSV(variantExports(result)['regional.csv']),'text/csv;charset=utf-8'),
   reset:()=>{q('search').value=opt.search='';return go()}
 })
 listenWhileMounted(root,render);listenWhileMounted(root,redraw,'lab-palette');render()
 await load('cad')
}
