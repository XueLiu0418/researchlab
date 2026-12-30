import {t,h,n,select,field,area,items,table} from './labkit.mjs?v=ec74853b0a8b68'
import {control as b,flag,sources} from './analysis-plate.mjs?v=ec74853b0a8b68'
import {types,grid,guess,isORA,typeName,number,uniq,toCSV,list,rawProb} from './bio-parse.mjs?v=ec74853b0a8b68'
import {sourceName,sourceInfo} from './bio-data.mjs?v=ec74853b0a8b68'
import {exampleGO} from './bio-enrich.mjs?v=ec74853b0a8b68'
import {goVersion} from './bio-resources.mjs?v=ec74853b0a8b68'
import {metricTitle} from './bio-assess.mjs?v=ec74853b0a8b68'
import {ink,white,muted,mark,seg,trace,area as fill,box,seq,mix,tip,mid,glyph,shorten,frac,count,prob,shortnum} from './bio-draw.mjs?v=ec74853b0a8b68'

const blue='#334d9a',rust='#be5335',lilac='#7468ac',ice='#d5dff6',grey='#90a3c8'
function miniature(kind){
 const dot=(x,y,r,c=blue)=>mark(x,y,c,0,r,'none',0),path=(xy,c=blue,sz=1.7)=>trace(xy,c,sz)
 const axes=path([[4,4],[4,32],[48,32]],grey,1.1)
 const line=(x,y,u,v,c=grey,w=1)=>seg(x,y,u,v,c,w)
 const pal=[blue,'#6783c8','#becdef','#e7eafb','#f4cfbd','#da8e69',rust]
 let a=''
 if(kind==='volcano'){
   a=axes+line(18,6,18,32,ice)+line(34,6,34,32,ice)+line(4,24,48,24,ice)
   for(let i=0;i<46;i++){
     const s=i%2?-1:1,w=(i*23%41)/41,r=3+w*16,q=w*w*20+((i*17)%11)*.5
     a+=dot(26+s*r,30-q,1.25,q>=6?(s<0?blue:rust):grey)
   }
 }else if(kind==='heat'){
   for(let i=0;i<8;i++)for(let j=0;j<5;j++)a+=box(5+i*5.4,4+j*5.8,5,5.4,pal[(i<4?j<3?0:4:j<3?4:0)+(i*5+j*11)%3])
 }else if(kind==='go'){
   a=axes
   for(const [i,x] of [38,26,33,14].entries())a+=line(6,6+i*7,x,6+i*7,ice,1.6)+dot(x,6+i*7,[3.7,2.6,2.9,2.1][i],[rust,lilac,blue,'#7790c7'][i])
 }else if(kind==='kegg'){
   a=axes
   for(let i=0;i<4;i++)a+=box(5,5+7*i,[39,33,22,16][i],4.5,[rust,'#ce8d75',lilac,blue][i])
 }else if(kind==='venn'){
   for(const [x,y,c] of [[19,14,blue],[33,14,rust],[26,24,lilac]])a+=mark(x,y,c,0,10.6,c,1.7,.45)
 }else if(kind==='roc'){
   a=axes+seg(5,31,45,4,grey,1,'3 2')+path([[5,31],[8,22],[11,19],[12,14],[16,11],[23,9],[26,6],[40,5],[46,5]],blue,2)+path([[5,31],[9,25],[14,23],[16,18],[22,16],[26,12],[37,10],[46,5]],rust,1.6)
 }else if(kind==='violin'){
   const x=[1,.55,.84,1,.35,.27,.4,.92,.5,.1,.05]
   for(let i=0;i<3;i++){
    const a1=x.map((v,j)=>[6+j*4,[v,x[(j+4)%x.length],x[10-j]][i]*4.1])
    a+=fill([...a1.map(([u,z])=>[u,7+i*11-z]),...a1.reverse().map(([u,z])=>[u,7+i*11+z])],[blue,lilac,rust][i],1)
   }
 }else{
   const f=(s,c)=>[26+15*Math.cos(s),18+15*Math.sin(s)]
   const colors=[blue,rust,lilac,'#86a2da',rust,blue]
   for(let i=0;i<6;i++){
    a+=path(seq(10).map(j=>f((i+j/11)*Math.PI/3)),colors[i],2.6)
    const s=f((i+.5)*Math.PI/3),e=f((i+2.3)*Math.PI/3)
    a+=fill([s,[26,18],e,f((i+2.7)*Math.PI/3),[25,20],f((i+.15)*Math.PI/3)],colors[i],.58)
   }
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 37" width="52" height="37" aria-hidden="true">${a}</svg>`
}
export const entries=types.map(k=>[k,miniature(k)])
export function tabs(k,known){
 const abbreviated={go:'GO',kegg:'KEGG',roc:'ROC'}
 return `<nav class="bf-tabs" aria-label="${t('选择生信图形','Choose a visualisation')}">${entries.map(([key,icon])=>`<button type="button" data-act="switch" data-key="${key}" aria-pressed="${key===k}" aria-label="${typeName(key)}">${icon}<span>${t(typeName(key),abbreviated[key]||typeName(key))}</span>${known.has(key)?'<i aria-hidden="true"></i>':''}</button>`).join('')}</nav>`
}
export const guidance=k=>({
 volcano:t('每行一个特征，包含唯一编号、log₂FC、校正 P 或原始 P。可另加显示名称。','One row per feature. Include a unique ID, log₂FC and adjusted or raw P. Display labels are optional.'),
 heat:t('特征 × 样本的数值矩阵。分组表可选，用 sample、group 两列与矩阵列名匹配。','Numeric features × samples matrix. Optionally match a sample,group table to column names.'),
 go:t('用检测背景计算 GO 富集，或直接重绘已有结果。人类注释包含 BP、MF 和 CC。','Test GO terms against a measured universe or replot results. Human BP, MF and CC annotations are included.'),
 kegg:t('支持 clusterProfiler 结果表，或用有权使用的基因通路映射重新检验。','Replot clusterProfiler results or retest a pathway membership table you are authorised to use.'),
 venn:t('支持 set、member 长表，或每列一个集合、空白补齐的宽表。5–12 组自动绘制 UpSet。','Supply set and member columns, or one set per column padded with blanks. Five to twelve sets use UpSet.'),
 roc:t('一人一行，事件为 1，其余为 0。提供连续评分。时间 ROC 还需要随访时间。','One subject per row. Use 1 for an event and 0 otherwise. Include numeric scores and follow-up time for time ROC.'),
 violin:t('一条观测一行，包含一个分组列和多个数值指标。可直接接收单细胞分析的分群与表达值。','One row per observation with a group and numeric features. You can also transfer from Single-cell analysis.'),
 chord:t('每行一个 source、target 连接，weight 列可选。可从 GO 或 KEGG 的成员列生成。','One source and target per link with optional weight. GO and KEGG can send their member lists here.')
})[k]
const eq=(key,a,b)=>[key,t(a,b)]
const controls=(...body)=>'<div class="bf-inline">'+body.join('')+'</div>'
const pair=(a,b)=>'<div class="bf-pair">'+a+b+'</div>'
const explain=s=>'<p class="bf-explain">'+h(s)+'</p>'
const section=(title,form,open=false)=>`<details class="bf-fold" ${open?'open':''}><summary>${h(title)}</summary><div>${form}</div></details>`
const countLabel=(name,n)=>name+' · '+n
const templateLabel=()=>t('示例与格式','Example files')
export function selectors({kind:k,data:d,v,model:r,input}){
 const choose=(name,label,choices,extra='')=>select(name,label,choices,v[name],extra)
 const col=(key,label,optional=false)=>choose(key,label,[...(optional?[['',t('不使用','None')]]:[]),...d.cols.map(c=>[c,c])])
 const text=(key,title,placeholder='',len=180)=>field(key,title,v[key]||'',`maxlength="${len}" placeholder="${h(placeholder)}"`)
 const num=(key,title,min,max,step='any')=>field(key,title,v[key],`type="number" min="${min}" max="${max}" step="${step}" inputmode="decimal"`)
 const check=(key,title)=>flag(key,title,!!v[key])
 const multi=(key,label,keys,max,asAll=false)=>{
   const set=new Set(v[key]||[])
   return `<div class="bf-choice"><span>${h(label)}</span><div class="bf-scroll">${keys.map(a=>`<label><input type="checkbox" name="multi_${key}" value="${h(a)}" ${set.has(a)||asAll&&!set.size?'checked':''}>${h(a)}</label>`).join('')}</div></div>`
 }
 const amap=choose('adjust',t('P 值口径','P values'),[eq('provided','沿用已校正值','Already adjusted'),eq('bh','原始 P → BH 校正','Raw P → BH')])
 const alpha=num('alpha',t('校正 P 上限','Adjusted P ≤'),1e-300,1)
 let core='',more='',mapping=''
 switch(k){
 case 'volcano':
   core=pair(num('lfc','|log₂FC| ≥',0,100000),alpha)+text('pin',t('固定标注','Pin labels'),'CACNB2, DUSP1',500)+pair(num('labels',t('总标注数','Total labels'),0,22,1),num('pt',t('点半径','Point radius'),.8,5,.25))
   mapping=pair(col('id',t('特征编号','Feature ID')),col('label',t('显示名','Label'),true))+pair(col('effect','log₂FC'),col('p',t('概率列','P column')))+amap
   more=explain(t('固定标注可填编号或名称。其余从过阈值的特征中选取。','Pin IDs or labels. Remaining labels are drawn from passing features.'))
   break
 case 'heat':
   core=choose('scale',t('数值变换','Transformation'),[eq('row','行 Z 分数','Row z score'),eq('given','已标准化','Given z scores'),eq('raw','原始数值','Input values'),['log','log₂(x + 1)']])+pair(choose('cluster',t('聚类','Cluster'),[eq('both','双向','Both'),eq('rows','按行','Rows'),eq('columns','按列','Columns'),eq('none','保持顺序','None')]),choose('distance',t('距离','Distance'),[eq('euclidean','欧氏距离','Euclidean'),eq('correlation','1 − 相关','1 − Pearson')]))+pair(num('maxRows',t('最多行数','Max rows'),2,44,1),num('maxCols',t('最多列数','Max columns'),2,48,1))
   more=section(t('范围与标注','Range and labels'),text('features',t('特征清单','Rows by ID'),t('留空按原序取前几项','First rows if blank'),3000)+text('samples',t('样本清单','Samples'),t('逗号分隔','Comma-separated'),3000)+num('cap',t('Z 色阶绝对上限','Z range ±'),.05,100)+check('annotate',t('格内标数','Values in cells'))+explain(t('先选取显示范围再聚类，完整矩阵不被改写。','Clustering uses the displayed subset. The source matrix is unchanged.')))
   mapping=col('id',t('特征所在列','Feature ID column'))
   break
 case 'go':case 'kegg':{
   const fresh=input.mode!=='result',human=input.mode==='human'
   if(fresh){
     core=(human?choose('scope',t('GO 分类','GO aspect'),[eq('BP','BP · 生物过程','BP · Biological process'),eq('MF','MF · 分子功能','MF · Molecular function'),eq('CC','CC · 细胞组分','CC · Cellular component'),eq('ALL','三类联合校正','Joint adjustment')]):'')+
       choose('background',t('背景范围','Universe'),[eq('measured','全部检测背景','All measured genes'),eq('annotated','限有注释的基因','Annotated genes only')])+
       pair(num('minSize',t('最小集合','Min set'),1,500000,1),num('maxSize',t('最大集合','Max set'),1,500000,1))
   }else{
     mapping=pair(col('code',t('条目 ID','Term ID'),true),col('term',t('名称','Description'),true))+pair(col('count','Count',true),col('ratio','GeneRatio',true))+pair(col('p',t('概率列','P column')),col('size','BgRatio',true))+col('members',t('成员列表','Member list'),true)+amap
   }
   core+=pair(num('top',t('显示前几项','Top terms'),1,24,1),alpha)+choose('show',t('排序范围','Rank among'),[eq('all','全部命中条目','All hits'),eq('sig','仅过阈值条目','Passing only')])
   core+=pair(choose('metric',t('横轴','X axis'),[['ratio','GeneRatio'],['count','Count'],['fold',t('富集倍数','Fold')]]),choose('style',t('图形','Display'),[eq('dots','气泡图','Dots'),eq('bars','条形图','Bars')]))
   if(!human)more=section(t('来源与版本','Source and version'),text('species',t('物种','Species'),'Homo sapiens')+text('version',t('注释或表格版本','Annotation or table release')))
   else more=explain(exampleGO+' · '+count(goVersion.sets)+' '+t('条目，含 IEA','terms, including IEA'))
   break
 }
 case 'venn':{
   core=choose('format',t('数据结构','Data format'),[eq('long','长表 · 集合与成员','Long · set and member'),eq('wide','宽表 · 每列一组','Wide · set per column')])+choose('style',t('图形','Display'),[eq('auto','自动选择','Venn or UpSet'),['upset','UpSet']])
   if(v.format==='long')mapping=pair(col('group',t('集合','Set')),col('item',t('成员','Member')))
   const key=v.format==='long'?d.cols.indexOf(v.group):-1
   const groups=key>=0?uniq(d.rows.map(a=>a[key]).filter(Boolean)):d.cols
   if(groups.length&&groups.length<=120)core+=multi('sets',t('纳入集合','Included sets'),groups,12,true)
   if(groups.length>120)core+=explain(t('分组过多，请先选择集合列或筛选输入。','Too many groups. Select the set column or filter the input.'))
   more=check('percent',t('显示并集百分比','Percent of union'))+check('upper',t('合并大小写差异','Ignore case'))+num('limit',t('UpSet 最多组合','UpSet combination limit'),4,24,1)
   break
 }
 case 'roc':{
   const timed=v.mode==='time'
   core=choose('mode',t('评价方式','Outcome'),[eq('time','时间依赖 ROC','Time-dependent ROC'),eq('binary','二分类 ROC','Binary ROC')])
   core+=timed?pair(col('status',t('事件 0/1','Event 0/1')),col('time',t('随访时间','Follow-up')))+pair(text('horizons',t('评价时点','Horizons'),'1, 3, 5'),choose('unit',t('时间单位','Units'),[eq('years','年','Years'),eq('months','月','Months'),eq('days','天','Days')]))+explain(t('时点与时间列使用同一单位。切换单位只更改图中文字。','Use the time column’s units. Switching units changes labels only.')):col('status',t('阳性 1 / 阴性 0','Positive 1 / Negative 0'))
   core+=multi('scores',t('评分列 · 最多 6 条曲线','Scores · up to 6 curves'),d.cols.filter(a=>a!==v.status&&(!timed||a!==v.time)),6)
   more=check('interval',t('95% 自助区间 · 300 次','95% bootstrap CI · B = 300'))+check('reverse',t('低分指向事件','Lower scores imply events'))
   break
 }
 case 'violin':
   core=col('group',t('分组列','Group'))+multi('features',t('特征 · 最多 7 列','Features · up to 7'),d.cols.filter(a=>a!==v.group),7)+pair(num('band',t('带宽系数','Bandwidth'),.2,4,.1),choose('scale',t('横轴','X scale'),[eq('feature','各列独立','Per column'),eq('common','统一范围','Shared')]))
   more=section(t('分组与观测点','Groups and points'),text('order',t('组别顺序','Order'),t('全部组名，逗号分隔','All groups, comma-separated'),1000)+choose('showDots',t('叠加观测点','Show observations'),[eq('small','每格 ≤ 25 时','When n ≤ 25'),eq('all','全部组，最多 150 点','All, up to 150 per cell'),eq('off','不叠加','Off')])+check('medians',t('中位数与四分位区间','Median and IQR'))+check('equal',t('列内等密度等宽','Common density scale')))
   break
 case 'chord':
   mapping=pair(col('left',t('左侧','Left')),col('right',t('右侧','Right')))+col('weight',t('权重列','Weight'),true)
   core=pair(num('maxLeft',t('左侧上限','Max left'),1,30,1),num('maxRight',t('右侧上限','Max right'),1,12,1))+num('minWeight',t('合并后最小权重','Min summed weight'),0,1e12)
   if(r?.right)core+=choose('focus',t('突出一组','Highlight a group'),[eq('','显示全部','All'),...r.right.map(([s])=>[s,s])])
   more=explain(t('权重留空时每行计 1。重复连接的权重会相加。','A blank weight selection counts each row once. Repeated connections are summed.'))
 }
 return `<div data-tuning>${mapping?section(t('数据列映射','Column mapping'),mapping,!r||!input.source):''}${core}${more}</div>`
}
export const modeOptions=k=>[...(k==='go'?[eq('human','人类 GO · 离线计算','Human GO · offline test')]:[]),eq('result','重绘已有富集表','Replot enrichment table'),eq('annotation','用自备注释计算','Use a local mapping')]
export function importer(k,mode,current,values={}){
 const en=isORA(k),fresh=en&&mode!=='result',human=fresh&&k==='go'&&mode==='human'
 const txt=(name,title,accept='.csv,.tsv,.txt',place='',rows=4)=>`<div class="bf-paste"><label class="lx-field"><span>${h(title)}</span><input type="file" name="file_${name}" accept="${accept}"></label>${area('paste_'+name,t('或粘贴','Or paste'),values[name]||'',rows,'spellcheck="false" placeholder="'+h(place)+'"')}</div>`
 const placeholder={
  volcano:'gene,log2FC,FDR,symbol',heat:'gene,S1,S2,S3,S4',go:'ID,Description,GeneRatio,BgRatio,p.adjust,Count,geneID',
  kegg:'ID,Description,GeneRatio,BgRatio,p.adjust,Count,geneID',roc:'event,time,score1,score2',violin:'group,CD3D,MS4A1',chord:'source,target,weight',venn:'set,member'
 }
 return `<div class="bf-ingest"><div class="lx-between"><h2>${t('导入数据','Import data')} <span>· ${typeName(k)}</span></h2>${b('closeInput',t('收起','Close'))}</div>
 <p>${guidance(k)} ${t('数据在浏览器中处理，支持 UTF-8 CSV、TSV 与直接粘贴。','Processed in your browser. Use UTF-8 CSV, TSV or paste a table.')}</p>
 ${en?select('input_mode',t('输入类型','Input mode'),modeOptions(k),mode):''}
 ${en?explain(fresh?human?t('支持精确 HGNC 符号、Ensembl 基因编号和 Entrez 编号。尽量在同一清单内使用同一体系。背景应包含检测后有机会入选的全部基因。','Use exact HGNC symbols, Ensembl gene IDs or Entrez IDs. Use one namespace. Background must include all measured genes eligible for selection.'):t('导入 term、gene、description（可选）表，或 GMT。KEGG 可用合法获取的 link 两列表。候选、背景与注释使用相同的编号体系。','Supply a term, gene, optional description table or GMT. Authorised KEGG link tables are also accepted. Use consistent IDs across query, universe and mapping.'):t('支持 Count、GeneRatio、BgRatio、p.adjust、geneID 等字段。校正值可直接使用。仅在提供完整检验族时对原始 P 重新校正。','Accepts Count, GeneRatio, BgRatio, p.adjust and geneID. Retain supplied adjustments. Only re-adjust raw P from a complete test family.')):''}
 <div class="bf-file-grid">${human?'':txt('text',fresh?t('通路映射表','Annotation mapping'):t('主数据表','Primary table'),fresh?'.csv,.txt,.tsv,.gmt':'.csv,.tsv,.txt',fresh?'term,gene,description':placeholder[k])}
 ${k==='heat'?txt('aux',t('样本分组表（可选）','Sample groups (optional)'),'.csv,.tsv,.txt','sample,group'):''}
 ${fresh?txt('query',t('候选基因 · 无表头','Query genes · no header'),'.txt,.tsv,.csv','CACNB2\nDUSP1')+txt('universe',t('检测背景 · 无表头','Measured universe · no header'),'.txt,.tsv,.csv','CACNB2\nDUSP1\nVCAM1\nNEXN\n…'):''}</div>
 <div class="bf-input-tail">${field('label',t('数据来源或对比','Source or contrast'),values.label||'','maxlength="118" placeholder="'+t('如 处理组 vs 对照组','e.g. treated vs control')+'"')}
 <div class="lx-controls">${b('load',t('导入并绘图','Import and draw'),true)}${b('template',templateLabel()+' ↓')}${current&&(!en||mode===current.mode)?b('fill',t('填入当前数据','Use current data')):''}</div></div>
 ${k==='kegg'?explain(t('平台不会向 KEGG 发送基因清单。请遵守 KEGG 使用条件，导入自有或获许可的映射。','Gene lists are not sent to KEGG. Observe KEGG terms and use mappings you own or are authorised to use.')):''}</div>`
}
export const applyLabel=()=>t('更新图表','Update figure')
export function editPanel(state,c){
 const {v,model:r,kind:k,input}=state,src=sourceName(input)
 return `<div class="bf-form">
 <div class="bf-kicker">${t('当前数据','DATA SOURCE')}</div>
 <div class="bf-source" title="${h(src)}">${h(src)}</div>
 <small>${input.source?t('公开示例','Public example'):input.sim?t('模拟数据','Simulated data'):t('已导入','Imported')}${isORA(k)?'  /  '+h(modeOptions(k).find(a=>a[0]===input.mode)?.[1]):''}</small>
 <div class="bf-data-tools">${b('toggleInput',t('导入数据','Import data'))}${b('template',t('格式示例','Template')+' ↓')}</div>
 <div class="bf-choice-line">${b('example',input.source?t('还原示例','Reset example'):t('载入示例','Use example'))}
 ${k==='roc'?b('alternate',input.source==='wdbc'?t('随访示例','Follow-up data'):t('二分类示例','Binary example')):k==='venn'?b('alternate',input.pairs?t('两组示例','Two sets'):t('四组示例','Four sets')):''}</div>
 <div class="bf-divider"></div>
 <div class="bf-titleline"><h3>${t('绘图参数','Plot settings')}</h3>${b('reset',t('重置','Reset'))}</div>
 ${selectors(state)}
 ${section(t('标题与自定义颜色','Title and colours'),field('title',t('图标题','Chart title'),v.title,'maxlength="90" placeholder="'+h(typeName(k))+'"')+pair(field('primary',t('主色','Primary'),c[0],'type="color"'),field('secondary',t('强调色','Accent'),c[1],'type="color"'))+controls(b('theme',t('跟随页首配色','Use global palette'))))}
 <div class="bf-submit">${b('apply',applyLabel(),true)}<span data-dirty hidden>${t('更改待应用','Edits pending')}</span></div>
 </div>`
}
export function moreLinks(k,r){
 let commands=''
 if(k==='volcano'){
   commands=b('allGO',t('全部命中 → GO','Hits → GO'),false,r.up+r.down?'':'disabled')+b('upGO',t('上调 → GO','Higher → GO'),false,r.up?'':'disabled')+b('downGO',t('下调 → GO','Lower → GO'),false,r.down?'':'disabled')+b('useKEGG',t('候选与背景 → KEGG','Query → KEGG'),false,r.up+r.down?'':'disabled')
 }else if(isORA(k)){
   commands=r.links?b('links',t('用命中成员绘弦图','Chords from hits')+' →')+b('hitsToSets',t('比较命中集合','Compare hit sets')+' →',false,r.show.filter(x=>x.hits.length).length>=2?'':'disabled'):explain(t('要连接弦图或韦恩图，请在结果中提供成员列，或导入注释重新计算。','Provide a member column or retest with annotations to draw linked chords or sets.'))
 }
 return commands?'<div class="bf-related">'+commands+'</div>':''
}
export const inline=(...x)=>controls(...x)
export function previewRows(state){
 const {model:r}=state
 const key=Object.keys(r.tables)[0],tb=r.tables[key],maxCols=r.kind==='go'||r.kind==='kegg'?8:16
 let out=''
 if(r.kind==='venn'){
    const choices=r.bins.filter(a=>a.count).slice().sort((a,b)=>b.names.length-a.names.length||b.count-a.count)
    out=`<div class="bf-pick">${select('bin',t('查看独占区域','Exclusive intersection'),choices.map(b=>[b.mask,b.names.join(' ∩ ')+'  ·  '+b.count]),choices[0]?.mask)}${b('members',t('导出成员','Export members')+' ↓')}</div><div data-members class="bf-member-list"></div>`
 }
 if(isORA(r.kind)&&r.links)out+=`<div class="bf-pick">${select('term_members',t('查看命中成员','Inspect hits'),r.show.map((a,i)=>[i,a.id+' · '+a.label+' ('+a.hits.length+')']).filter(([i])=>r.show[i].hits.length),0)}${b('termMembers',t('导出命中','Export hits')+' ↓')}</div><div data-hits class="bf-member-list"></div>`
 const rows=tb.slice(1,13).map(row=>row.slice(0,maxCols).map(v=>typeof v==='number'&&Math.abs(v%1)>0?+v.toPrecision(6):shorten(v??'—',295,13)))
 const preview=table(tb[0].slice(0,maxCols),rows)
 return `<div class="bf-table">${out}<details ${tb.length<=16?'open':''}><summary>${t('核对结果表','Check results')} · ${tb.length-1} ${t('行','rows')}</summary>${preview}
 <div class="bf-choice-line">${b('resultCSV',t('完整结果 CSV','Full results CSV')+' ↓')}<small>${t('最多预览前 12 行、16 列','Preview up to 12 rows and 16 columns')}</small></div></details></div>`
}
export function methodBox(state,fig){
 const {model:r,input,kind:k}=state
 const extra={
  go:t('人类库基于 GOA 与 HGNC 的唯一映射。排除 NOT 与 ND，保留 IEA，沿 is_a 与 part_of 向上汇总。大小限制在背景内定义。零命中条目保留在多重检验中。','Human data use unique GOA to HGNC mappings. NOT and ND are excluded, IEA retained. Positive annotations propagate via is_a and part_of. Set sizes use the chosen universe and zero-hit terms remain in the testing family.'),
  kegg:t('内置图只重绘公开论文披露的结果。若使用自有通路映射，检验会在本页重新计算，完整结果含零命中条目。','The example replots published estimates. Supplying your own pathway mapping runs a local test and includes zero-hit terms.'),
  roc:t('时间 ROC 将截至时点已发生事件者列为病例，随访超过该时点者列为对照，删失按反向 Kaplan–Meier 估计。同一时刻先计事件再计删失。二分类和时间 ROC 均以相同评分取半权重。','Time ROC uses events by the horizon as cases and follow-up beyond it as controls. A reverse Kaplan–Meier estimator handles censoring, with events first at tied times. Tied scores earn half credit.'),
  volcano:t('标注按校正 P 从小到大、绝对效应从大到小排序。图中重叠点按方向分格显示，结果表含全部有效记录。','Labels are ordered by adjusted P, then absolute effect. Dense points are binned by direction. The export retains all valid rows.'),
  chord:t('同名节点若位于两侧，作为不同节点处理。按所显示的总权重分配每一侧弧长。','Identical labels on opposite sides refer to distinct nodes. Each side is scaled to total displayed weight.'),
  heat:t('样本分组按名称连接。聚类使用变换后、色阶截断前的数值，图中首行、首列与下载的矩阵对应。','Groups are matched by sample ID. Clustering uses transformed values before colour clipping. The downloadable matrix follows the displayed order.'),
  venn:t('按精确成员身份统计。选中的集合之外不参与比较。共有比例为所有选中集合的交集除以并集。','Counts use exact membership over selected sets only. The shared fraction is the intersection of all selected sets divided by their union.'),
  violin:t('高斯核带宽为 0.9 × min(SD, IQR / 1.34) × n^(−1/5) 乘带宽系数。四分位距为零时用标准差。仅在观测范围内绘制。','Gaussian bandwidth is 0.9 × min(SD, IQR / 1.34) × n^(−1/5) times the selected multiplier. A zero IQR falls back to SD. Densities are trimmed to the observed support.')
 }[k]
 const attribution=r.human?`<p>${h(r.version)} · © Gene Ontology Consortium · UniProt-GOA · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · HGNC (CC0) · ${t('已转换，按原样提供，不作保证。','Modified, supplied as is, without warranty.')}</p>${b('goSource',t('版本与处理记录','Release and processing log')+' ↓')}`:''
 return `<details class="bf-method"><summary>${t('数据来源与计算细节','Provenance and computations')}</summary><p>${h(extra)}</p>${attribution}${sources(fig.refs)}${input.source?b('sources',t('示例数据来源','Source notes')+' ↓'):''}</details>`
}
