import {publishGuide} from './publishing-reading.mjs?v=fcb0b43d787f82'
const fields={title:['题名',48],authors:['作者',72],affiliation:['单位',96],question:['研究问题',120],methods:['方法',240],results:['主要结果',200],conclusion:['结论与局限',150],caption:['图注',110],sources:['数据与文献来源',220]};
const names=Object.keys(fields);
export async function mount(main,ctx){
 if(location.hash!=='#poster/classic')return (await import('./poster-designer.mjs?v=fcb0b43d787f82')).mount(main,ctx)
 const {api,e,ic,work,warn,download}=ctx,seed=ctx.takePoster(),$=s=>main.querySelector(s);
 const records=await api('history');
 if(location.hash!=='#poster/classic')return;
 main.innerHTML=`<div class="bar"><a href="#tools">${ic('left')} 全部工具</a><a href="#poster">海报设计室</a><a href="#history">分析记录 ${ic('right')}</a></div>
 <div class="pagehead"><h1>学术海报</h1><p>选择一次分析自动整理研究内容，或导入自己的图表。署名、结论和来源由研究者确认。</p></div>
 <div class="post-work"><form id="postEditor" class="box stack">
 <label class="field">从研究成果开始<select id="postSelect"><option value="">自行填写与上传主图</option>${records.map(r=>`<option value="${e(r.key)}">${e(r.title)} · ${e(r.created.slice(0,16).replace('T',' '))}</option>`).join('')}</select></label>
 <label class="field">更换主图（PNG 或 JPG，最多 15 MB）<input type="file" accept="image/png,image/jpeg" id="postImg"></label><small id="postFile">也可以从任一交互图点击「放入海报」。</small>
 ${names.map(k=>`<label class="field"><span>${fields[k][0]}　<small id="pc-${k}"></small></span>${['title','authors','affiliation'].includes(k)?`<input type="text" ${k==='title'?'required':''} maxlength="${fields[k][1]}" name="${k}">`:`<textarea rows="${k==='methods'?4:3}" name="${k}" maxlength="${fields[k][1]}"></textarea>`}</label>`).join('')}
 <label class="field">成品尺寸<select name="size"><option value="A1">A1　594 × 841 mm</option><option value="A0">A0　841 × 1189 mm</option></select></label>
 <small>请核查文字、引用、数据授权和图像清晰度。海报中的标题和段落在 PowerPoint 里可独立编辑，主图作为图片嵌入。</small></form>
 <div class="post-side"><div class="line"><h3>版面预览</h3><div class="actions"><button form="postEditor" value="pdf">下载 PDF</button><button class="main" form="postEditor" value="pptx">导出 PPTX ${ic('down')}</button></div></div>
 <div class="post-page">
 <div class="post-title"><b data-copy="title"></b><div data-copy="authors"></div><small data-copy="affiliation"></small></div>
 <div class="post-pair"><div><strong>研究问题</strong><div data-copy="question"></div></div><div><strong>研究方法</strong><div data-copy="methods"></div></div></div>
 <div id="postFigure"><span>选择分析记录或上传主图</span><img hidden alt="研究主图预览"></div><div class="post-caption" data-copy="caption"></div>
 <div class="post-pair"><div><strong>主要结果</strong><div data-copy="results"></div></div><div><strong>结论与局限</strong><div data-copy="conclusion"></div></div></div>
 <div class="post-foot" data-copy="sources"></div></div>
 <div id="postNotes"></div><small class="space">此处显示布局示意，实际字距与换行以下载的 PDF 为准。长段落自动摘录会标注省略号，请补全原意后导出。</small></div></div>`;
 const form=$('#postEditor'),input=k=>form.elements.namedItem(k);
 let blob=null,url='',version=0,panel=null;
 function refresh(){
   for(const k of names){
     const value=input(k).value, node=$('[data-copy="'+k+'"]');
     node.textContent=value||(k==='title'?'研究题名':'');
     if(node.parentElement.parentElement.classList.contains('post-pair'))node.parentElement.hidden=!value;
     $('#pc-'+k).textContent=value.length+' / '+fields[k][1];
   }
 }
 function note(){ $('#postNotes').innerHTML=panel?publishGuide([{...panel,caption:input('caption').value}]):'' }
 function picture(b,n,reading=null){
   panel=b?{label:n,reading}:null;note()
   if(url)URL.revokeObjectURL(url);
   blob=b;const img=$('#postFigure img');
   img.hidden=!b;$('#postFigure span').hidden=!!b;
   if(b){img.onload=()=>$('#postFile').textContent=n+' · '+img.naturalWidth+' × '+img.naturalHeight+' px';url=URL.createObjectURL(b);img.src=url}
   else {img.removeAttribute('src');$('#postFile').textContent='请添加主图。'}
 }
 window.addEventListener('hashchange',()=>{if(url)URL.revokeObjectURL(url)},{once:true});
 function fill(row={}){
   for(const k of names){
     if(['authors','affiliation'].includes(k))continue;
     const text=window.LabLang.t(String(row[k]||'')),n=fields[k][1];input(k).value=text.length>n?text.slice(0,n-1)+'…':text;
   }
   refresh()
 }
 async function load(r,b,label,reading=null){
   const v=++version;
   if(!r){fill({title:label,caption:label});picture(b,label,reading);return}
   $('#postSelect').value=r.key;
   const cited=(r.trace?.selected||[]).filter(x=>x.status==='已核对').map(x=>x.doi||x.title);
   fill({title:r.title,question:r.question,methods:r.methods.join(' '),results:r.summary,conclusion:r.warnings.join(' '),caption:label||r.title+' · '+r.metrics.slice(0,3).map(m=>m.label+' '+m.value).join('；'),sources:[r.source,r.url,...cited,'分析记录 '+r.key.slice(0,8)].filter(Boolean).join('　')});
   picture(null);
   const pic=b||await api('results/'+r.key+'/paper/183.png'+FigTheme.query,null,true);
   if(v===version&&form.isConnected)picture(pic,label||'双栏论文图',reading)
 }
 form.oninput=()=>{refresh();note()};
 $('#postSelect').onchange=ev=>work('正在整理分析成果',async()=>{const k=ev.target.value;$('#postImg').value='';await load(k?await api('results/'+k):null)});
 $('#postImg').onchange=ev=>{
   const f=ev.target.files[0];if(!f)return;
   if(!['image/png','image/jpeg'].includes(f.type)||f.size>15*1024**2){ev.target.value='';warn('请选择 15 MB 以内的 PNG 或 JPG。');return}
   ++version;input('caption').value='';refresh();picture(f,f.name)
 };
 form.onsubmit=ev=>{
   ev.preventDefault();if(!blob)return warn('请先选择或上传一张主图。');
   const format=ev.submitter?.value||'pdf',fd=new FormData(form);fd.set('lang',window.LabLang.current);fd.set('figure',blob,blob.type==='image/jpeg'?'figure.jpg':'figure.png');
   work('正在排版海报',async()=>download(await api('poster/'+format,fd,true),'ResearchLab-'+fd.get('size')+'.'+format))
 };
 refresh();if(seed)await work('正在准备海报',()=>load(seed.run,seed.blob,seed.label,seed.reading))
}
