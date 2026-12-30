(function(global){
 'use strict'
 const F=global.ResearchFigure,C=global.ResearchCalculator,S=global.ResearchScore
 const enc=new TextEncoder()
 const header="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'"
 const safe=value=>JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))
 function utf8(s){return enc.encode(s.replace(/\r\n?/g,'\n'))}
 function zip(items){
   const data=[],index=[];let offset=0,size=0
   const block=n=>{const buf=new Uint8Array(n);const view=new DataView(buf.buffer);return {buf,w:(at,v)=>view.setUint16(at,v,true),d:(at,v)=>view.setUint32(at,v,true)}}
   for(const [name,source] of Object.entries(items)){
     const val=typeof source==='string'?utf8(source):source
     const filename=utf8(name),crc=C.crc32(val),l=val.length
     const a=block(30),b=block(46)
     a.d(0,0x04034b50);a.w(4,20);a.w(6,2048);a.w(12,33);a.d(14,crc);a.d(18,l);a.d(22,l);a.w(26,filename.length)
     b.d(0,0x02014b50);b.w(4,20);b.w(6,20);b.w(8,2048);b.w(14,33);b.d(16,crc);b.d(20,l);b.d(24,l);b.w(28,filename.length);b.d(42,offset)
     index.push(b.buf,filename);data.push(a.buf,filename,val)
     offset+=30+filename.length+l;size+=46+filename.length
   }
   const end=block(22),count=Object.keys(items).length
   end.d(0,0x06054b50);end.w(8,count);end.w(10,count);end.d(12,size);end.d(16,offset)
   return new Blob([...data,...index,end.buf],{type:'application/zip'})
 }
 const allowed=['title','brand','en','axis','accent','ordered','marks','ink']
 function packageData(spec,opt){
   S.validate(spec)
   const options={}
   for(const k of allowed)if(['string','boolean'].includes(typeof opt[k]))options[k]=opt[k]
   if(opt.labels)options.labels=spec.features.map((f,i)=>{
     const a=opt.labels[i]||{},o={}
     for(const k of ['label','unit'])if(typeof a[k]==='string')o[k]=a[k].trim().slice(0,80)
     return o
   })
   const picked=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj[k]!==undefined).map(k=>[k,obj[k]]))
   const x=picked(spec,['schema','algorithm','method','methodEN','target','positive','negative','threshold','keep','revision','source'])
   x.features=spec.features.map(f=>picked(f,f.type==='number'?['name','unit','type','lo','hi','fill','mean','scale']:['name','unit','type','levels','fill']))
   const fields={moe:['version','gate','experts'],stack:['b','w','keys','models'],deep:['activation','layers'],linear:['w','b','link'],sum:['b','f32','strict','trees'],forest:['trees','f32'],naive:['prior','mu','var'],mlp:['w','a','v','b'],qda:['mu','P','c'],symmetric:['a','b','trees']}
   const cleanModel=m=>{
     const v=picked(m,['type',...fields[m.type]])
     if(m.type==='moe')for(const k of ['gate','experts'])v[k]=m[k].map(a=>({w:a.w,b:a.b}))
     if(m.type==='stack')v.models=m.models.map(cleanModel)
     if(m.type==='deep')v.layers=m.layers.map(a=>({w:a.w,b:a.b}))
     return v
   }
   x.model=cleanModel(spec.model)
   x.stats=picked(spec.stats||{},['train','test','auc','ap','brier'])
   const groups=spec.stats?.groups,cm=spec.stats?.cm
   if(Array.isArray(groups)&&groups.length>=2&&groups.length<=20&&groups.every(a=>Array.isArray(a)&&a.length===3&&Number.isFinite(a[0])&&a[0]>=0&&a[0]<=1&&Number.isInteger(a[1])&&Number.isInteger(a[2])&&a[1]>=0&&a[1]<=a[2]&&a[2]>=5)&&groups.reduce((s,q)=>s+q[2],0)===x.stats.test){
     x.stats.groups=groups.map(q=>q.slice())
     if(Array.isArray(cm)&&cm.length===4&&cm.every(i=>Number.isInteger(i)&&i>=0)&&cm.reduce((s,i)=>s+i,0)===x.stats.test)x.stats.cm=cm.slice()
   }
   if(global.ResearchLayouts){
     const L=global.ResearchLayouts
     Object.assign(options,L.metadata(opt),{layout:L.cleanKey(opt.layout),denominator:opt.denominator===1000?1000:100,probe:Number.isInteger(opt.probe)&&x.features[opt.probe]?opt.probe:0})
     if(opt.panels?.length){
       const panelList=L.checkPanel(x,opt.panels)
       options.panels=panelList.map(q=>({...L.metadata(q),spec:packageData(q.spec,{}).spec}))
     }
   }
   return {spec:x,options}
 }
 async function makeHTML(data,files){
   const code=['scoring.js','figure.js','attribution.js','views.js','calculator.js'].map(k=>files[k]||'').join('\n;\n').replace(/\r\n?/g,'\n')
   const style=files['calculator.css'].replace(/\r\n?/g,'\n')
   if(!global.crypto?.subtle)throw Error('请通过 HTTPS 或 localhost 导出。 Use HTTPS or localhost.')
   const digest=await crypto.subtle.digest('SHA-256',utf8(code))
   const csp=header.replace("script-src 'self'","script-src 'sha256-"+btoa(String.fromCharCode(...new Uint8Array(digest)))+"'")
   if(/<\/script/i.test(code)||/<\/style/i.test(style))throw Error('Invalid application source')
   return `<!doctype html>
<html lang="${data.options.en?'en':'zh-CN'}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<link rel="icon" href="data:,">
<title>${F.esc(data.options.title||'Research calculator')}</title><style>${style}</style></head>
<body class="standalone"><header class="sc-head"><div class="sc-only"><strong id="appBrand">ResearchLab</strong><button id="appLanguage">EN</button></div></header>
<main id="calculator" class="sc-only"><noscript>请启用 JavaScript。 Please enable JavaScript.</noscript></main>
<script id="rl-payload" type="application/json">${safe(data)}</script>
<script>${code}</script></body></html>`
 }
 async function source(){
   const names=['scoring.js','figure.js','attribution.js','views.js','calculator.js','calculator.css']
   const pairs=await Promise.all(names.map(async k=>{
     const path=k.endsWith('.js')?Array.from(document.querySelectorAll('script[src]')).find(a=>new URL(a.src).pathname.endsWith('/'+k))?.src:Array.from(document.querySelectorAll('link[href]')).find(a=>new URL(a.href).pathname.endsWith('/'+k))?.href
     const r=await fetch(path||k,{cache:'no-cache',mode:'same-origin'})
     if(!r.ok)throw Error('导出文件读取失败。 Export assets unavailable.')
     const s=await r.text()
     if(!s||/^\s*<!doctype/i.test(s))throw Error('Invalid source')
     return [k,s]
   }))
   return Object.fromEntries(pairs)
 }
 const headers='/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: no-referrer\n  X-Robots-Tag: noindex, nofollow\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Cache-Control: no-store\n'
 function site(html){
   return zip({'index.html':html,'_headers':headers,'404.html':'<!doctype html><meta charset="utf-8"><title>404</title><h1>404</h1><a href="./">打开计算器 · Open calculator</a>'})
 }
 global.ResearchExport={site,github:html=>zip({'index.html':html,'.nojekyll':'','404.html':'<!doctype html><meta charset="utf-8"><title>404</title><h1>404</h1><a href="./">Calculator</a>'}),zip,packageData,makeHTML,source,headers}
})(typeof window==='undefined'?globalThis:window)

