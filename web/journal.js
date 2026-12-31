/* ResearchLab shared figure system. Keep explicit encodings, axis domains and scientific colour scales intact. */
window.installJournal=function(P,ui){
 if(!P||P._rlJournal)return;
 P._rlJournal=true;
 const ink='#243443',family='Arial, Microsoft YaHei, sans-serif',colors=['#316D97','#BB593A','#268375','#875C94','#AA7927','#657286','#448B99'];
 const bars=new WeakMap(),sources=new WeakMap();
 document.addEventListener('lab-palette',()=>{
    document.querySelectorAll('.js-plotly-plot').forEach(g=>{
        const info=sources.get(g);if(!info)return;
        const [d,l,c]=info;
        const {xaxis,yaxis}=g.layout||{};
        const combined={...l};
        if(xaxis?.range)combined.xaxis={...l.xaxis,range:xaxis.range,autorange:xaxis.autorange};
        if(yaxis?.range)combined.yaxis={...l.yaxis,range:yaxis.range,autorange:yaxis.autorange};
        P.react(g,d,combined,c).catch(err=>ui?.warn(err.message))
    })
 });
 function style(g,d,l) {
  if(l.scene||d.some(t=>/3d$|^surface|^volume|^mesh|^image/.test(t.type)))return l;
  const compact=g.clientWidth>0&&g.clientWidth<540;
  const size=compact?11:13;
  let out={...l,paper_bgcolor:'#ffffff',plot_bgcolor:'#ffffff',colorway:colors,
    font:{...l.font,family,size,color:ink},
    hoverlabel:{bgcolor:'#ffffff',bordercolor:'#91a4b4',font:{family,size:13,color:ink}},
    legend:{...l.legend,bgcolor:'rgba(255,255,255,0.94)',borderwidth:0,font:{family,color:ink,size:compact?10:12}},
    margin:{l:58,t:l.title?.text?56:22,r:24,b:54,...l.margin}};
  if(l.title?.text)out.title={...l.title,font:{...l.title.font,family,size:15,color:ink}};
  const dense=d.some(t=>/heatmap|contour|histogram2d/.test(t.type)), horiz=d.some(t=>t.orientation==='h');
  for(const key of new Set(['xaxis','yaxis',...Object.keys(l).filter(k=>/^[xy]axis\d*$/.test(k))])){
    const a=l[key]||{}; if(a.visible===false)continue;
    const x=key[0]==='x', title=typeof a.title==='string'?{text:a.title}:a.title;
    const grid=!dense&&(x===horiz)&&a.showgrid!==false;
    out[key]={...a,automargin:true,zeroline:a.zeroline===true,zerolinewidth:1,zerolinecolor:'#9ea9b1',
      showline:a.showline!==false&&!dense,linecolor:'#44545f',linewidth:1,mirror:false,
      showgrid:grid,gridwidth:1,gridcolor:'#e9edf0',
      tickcolor:'#667680',ticks:dense?'':a.ticks??'outside',ticklen:4,tickwidth:1,
      tickfont:{family,size:Math.min(a.tickfont?.size||size,size),color:ink},
      ...(title?{title:{...title,standoff:title.standoff??10,font:{family,size:size+1,color:ink}}}:{})};
  }
  return out
 }
 function button(el,name,fn,title){
   const b=document.createElement('button');b.type='button';b.textContent=name;b.title=title||name;
   b.onclick=()=>ui.work('正在生成高清图形',fn);el.append(b)
 }
 function actions(g,cfg){
   if(!ui||!g.isConnected)return;
   let bar=bars.get(g);
   if(!bar){bar=document.createElement('div');bar.className='journal-tools';bars.set(g,bar)}
   if(!bar.isConnected)g.after(bar);bar.replaceChildren();
   const cap=document.createElement('span');cap.textContent='图形导出';bar.append(cap);
   const label=document.querySelector('#charts .active')?.textContent||g.parentElement.querySelector('h2,h3')?.textContent||cfg.toImageButtonOptions?.filename||'ResearchLab';
   const fn=String(label).replace(/[\\/:*?"<>|]/g,'-').slice(0,60);
   async function save(fmt,send){
     const w=g._fullLayout.width,h=g._fullLayout.height;
     const scale=fmt==='svg'?1:Math.min(6,4100/w,7100/h,Math.sqrt(20000000/(w*h)));
     const url=await P.toImage(g,{format:fmt,width:w,height:h,scale});
     const s=url.indexOf(','),u=url.slice(s+1);
     const b=new Blob([/;base64/.test(url.slice(0,s))?Uint8Array.from(atob(u),x=>x.charCodeAt(0)):decodeURIComponent(u)],{type:fmt==='svg'?'image/svg+xml':'image/png'});
     const reading=send?(await import('./publishing-reading.mjs?v=2828c03623818f')).attachedPlot(g):null
     if(send==='studio'){
       const {sendTo}=await import('./handoffs.mjs?v=2828c03623818f')
       sendTo('figstudio',{title:label,figures:[{file:new File([b],fn+'.png',{type:'image/png'}),label,reading,source:'ResearchLab / '+location.hash.slice(1).split('/')[0]}]})
     }else if(send)ui.poster(b,label,reading);else ui.download(b,fn+'.'+fmt)
   }
   if(window.FigTheme){button(bar,'图表配色',async()=>FigTheme.open());bar.lastChild.classList.add('rl-color-open')}
   button(bar,'SVG',()=>save('svg',false),'当前视图。三维图和密集数据层可能含位图。');
   button(bar,'高清 PNG',()=>save('png',false),'按当前宽高比输出，最高约 4100 像素宽');
   button(bar,'加入组图',()=>save('png','studio'),'将当前视图以高清 PNG 送入科研组图');
   button(bar,'放入海报',()=>save('png',true));
 }
 for(const method of ['newPlot','react']){
   const original=P[method];
   P[method]=async function(target,data,layout={},cfg={}){
     const g=typeof target==='string'?document.getElementById(target):target;
     if(!g||!Array.isArray(data))return original.apply(this,arguments);
     const l=style(g,data,layout);
     sources.set(g,[data,layout,cfg]);
     const [ds,ls]=window.FigTheme?FigTheme.apply(data,l):[data,l];
     const result=await original.call(this,g,ds,ls,{displaylogo:false,...cfg});
     actions(g,cfg);return result
   }
 }
};
