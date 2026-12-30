/* Presentation translations never change underlying input values or file contents. */
(()=>{
 let lang='zh',loaded=false,tokens;
 const offline=!!window.RLDictionary,dict=Object.create(null),source=new WeakMap(),attrs=new WeakMap(),protectedValues=new Set(),cache=new Map();
 try{lang=offline?window.reportLanguage:localStorage.getItem('rl-full-lang')||'zh'}catch{}
 const han=/[\u3400-\u9fff]/,button=document.getElementById('toggle-lang');
 const modules=['clinical','stats','rna','more','core','pulse','synthesis','vascular','burden','benchmark','registry','docking','extra','online'];
 function en(raw){
   if(typeof raw!=='string'||!loaded||!han.test(raw))return raw;
   const k=raw.trim();
   if(protectedValues.has(k))return raw;
   if(dict[k])return raw.replace(k,()=>dict[k]);
   if(cache.has(raw))return cache.get(raw);
   let t=k.replace(/第\s*([\d,]+)\s*\/\s*([\d,]+)\s*帧/g,'Frame $1 of $2')
     .replace(/第\s*([\d,]+)\s*行/g,'Row $1')
     .replace(/([\d,]+)\s*行，([\d,]+)\s*列\s*·\s*([\d,]+)\s*个缺失值\s*·\s*([\d,]+)\s*行完全重复/g,'$1 rows, $2 columns · $3 missing values · $4 duplicate rows')
     .replace(/共\s*([\d,]+)\s*行\s*·\s*第\s*(\d+)\s*\/\s*(\d+)\s*页/g,'$1 rows · Page $2 of $3')
     .replace(/([\d.]+)\s*秒/g,'$1 s').replace(/(\d+)\s*项$/g,'$1 selected')
     .replace(/([\d,]+)\s*条记录/g,'$1 records').replace(/(\d+)\s*个字段/g,'$1 fields')
     .replace(/共\s*([\d,]+)\s*行/g,'$1 rows').replace(/图\s*(\d+)/g,'Figure $1')
     .replace(/([\d,]+)\s*行/g,'$1 rows').replace(/([\d,]+)\s*列/g,'$1 columns');
   t=t.replace(tokens,match=>' '+dict[match]+' ').replace(/，/g,', ').replace(/。/g,'. ').replace(/：/g,': ').replace(/、/g,', ').replace(/（/g,' (').replace(/）/g,')').replace(/；/g,'. ').replace(/[ \t]+([,.!?)])/g,'$1').replace(/[ \t]{2,}/g,' ').trim();
   const value=raw.replace(k,()=>t);
   if(cache.size>7000)cache.clear();
   cache.set(raw,value);return value
 }
 const translate=v=>lang==='en'?en(v):v;
 function localizeText(n){
   const p=n.parentElement;if(!p||!n.isConnected)return;
   const text=n.data;let r=source.get(n);
   if(!r||r.last!==text){
      if(!han.test(text)||p.closest('script,style,code,pre,textarea,[translate=no],#toggle-lang,.brand,option[data-raw],.js-plotly-plot .points'))return;
      r={origin:text,last:text};source.set(n,r)
   }
   const out=translate(r.origin);
   if(out!==text){
     if(p.tagName==='OPTION'&&!p.hasAttribute('value'))p.value=p.value;
     r.last=out;n.data=out
   }
 }
 function localizeAttr(el){
   if(el.closest?.('[translate=no],#toggle-lang'))return;
   for(const k of ['placeholder','aria-label','title','alt']){
     const value=el.getAttribute(k);if(!value)continue;
     const entry=attrs.get(el)||{};
     if(!entry[k]||value!==entry[k].last){
       if(!han.test(value))continue;
       entry[k]={origin:value,last:value};attrs.set(el,entry)
     }
     const t=translate(entry[k].origin);
     if(value!==t){entry[k].last=t;el.setAttribute(k,t)}
   }
 }
 function sweep(el){
    if(el.nodeType===3){localizeText(el);return}
    if(el.nodeType!==1||!el.isConnected)return;
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;
    while((n=walk.nextNode()))localizeText(n);
    localizeAttr(el);el.querySelectorAll('[placeholder],[aria-label],[title],[alt]').forEach(localizeAttr)
 }
 function update(){
    document.documentElement.lang=lang==='en'?'en':'zh-CN';
    if(button){button.textContent=lang==='en'?'中文':'EN';button.title=lang==='en'?'切换至中文':'Switch to English'}
    if(!offline)document.title=lang==='en'?'ResearchLab':'研析 · ResearchLab';
    if(loaded)sweep(document.body);
    if(window.Plotly)document.querySelectorAll('.js-plotly-plot').forEach(el=>Plotly.Plots.resize(el).catch(()=>{}));
    document.dispatchEvent(new CustomEvent('lab-language',{detail:lang}))
 }
 const observer=new MutationObserver(ms=>{
   if(!loaded)return;
   for(const m of ms){
      if(m.type==='characterData')localizeText(m.target);
      else if(m.type==='attributes')localizeAttr(m.target);
      else m.addedNodes.forEach(sweep)
   }
 });
 window.LabLang={en,t:translate,get current(){return lang},protect:values=>{for(const v of values)if(typeof v==='string'&&han.test(v))protectedValues.add(v)}};
 if(button)button.onclick=()=>{lang=lang==='en'?'zh':'en';try{if(!offline)localStorage.setItem('rl-full-lang',lang)}catch{}update()};
 function init(data){
   Object.assign(dict,...data);
   const keys=Object.keys(dict).filter(k=>k.length>=2&&han.test(k)).sort((a,b)=>b.length-a.length);
   tokens=new RegExp(keys.map(k=>k.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&')).join('|'),'g');
   loaded=true;update();
   observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['title','placeholder','aria-label','alt']})
 }
 if(offline)init([window.RLDictionary]);
 else{update();Promise.all(modules.map(k=>fetch('/researchlab/web/i18n_'+k+'.json').then(r=>r.ok?r.json():{}).catch(()=>({})))).then(init)}
})();
