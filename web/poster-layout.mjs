import {frameLayout} from './poster-frame.mjs?v=8810d9f55925a3'
import {h,t,english} from './labkit.mjs?v=8810d9f55925a3'
import {rekey} from './figure-files.mjs?v=8810d9f55925a3'
import {QRCode} from './vendor/publisher.mjs'
export const formats={A1:[594,841],A0:[841,1189],US:[914.4,1219.2],A2:[420,594],square:[900,900]}
export const themes=[['folio','#134b60','#b84e30'],['ink','#26395d','#0a746f'],['gallery','#3e3642','#99425d'],['eclipse','#0d263a','#176e72'],['botany','#104e43','#94601e'],['editorial','#472437','#a83829'],['harbor','#154989','#006b69'],['slate','#242834','#3759a9']]
export const themeNames=()=>[
 [t('医学期刊','Clinical journal'),t('主图居中，左右分栏叙述','Central figure with parallel text columns')],
 [t('会议焦点','Conference'),t('横幅题名，突出结论和比较','Title banner and outcome strip')],
 [t('组学图谱','Omics atlas'),t('并列图组，底部对照结果','Parallel figures with results across the foot')],
 [t('影像阅片','Imaging'),t('深色底，预留大幅影像位置','Dark surround and a wide image area')],
 [t('生命科学','Life sciences'),t('松绿色方法栏与独立结果区','Green methods column and separate results')],
 [t('医学人文','Editorial'),t('暖白纸面、衬线题名与双栏正文','Warm white paper, serif headings and two columns')],
 [t('发现优先','Finding first'),t('将最重要的一句话放大展示','An enlarged takeaway leads the narrative')],
 [t('循证综述','Evidence synthesis'),t('编号分节，强调方法与局限','Numbered sections emphasize methods and limits')]
]
export const tone=(s,alpha=.9,color='#ffffff')=>'#'+[1,3,5].map(i=>Math.round((1-alpha)*parseInt(s.slice(i,i+2),16)+alpha*parseInt(color.slice(i,i+2),16)).toString(16).padStart(2,'0')).join('')
export const contrast=s=>{
 const [r,g,b]=[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
 const lum=r*.2126+g*.7152+b*.0722
 return lum>.179?'#101e29':'#ffffff'
}
export const posterFields=()=>({title:t('题名','Title'),authors:t('作者','Authors'),affiliation:t('单位','Affiliations'),takeaway:t('核心发现','Main finding'),question:t('研究问题','Question'),methods:t('研究方法','Methods'),results:t('主要结果','Results'),conclusion:t('研究意义','Interpretation'),limits:t('局限性','Limitations'),sources:t('来源与致谢','Sources & credits'),contact:t('联系方式','Contact'),event:t('会议与编号','Meeting and ID'),link:t('二维码链接','QR link')})
export const initialPoster=()=>({
 version:3,theme:0,format:'A1',landscape:true,base:themes[0][1],accent:themes[0][2],type:'sans',body:1,heading:1,gutter:1,emphasis:1,grid:0,lang:english()?'en':'zh',overrides:{},titles:{},scales:{},figures:[],logo:null,
 text:Object.fromEntries(Object.keys(posterFields()).map(k=>[k,''])),demo:false,origin:'',annotations:[],notes:'',evidence:{}
})
export function demoText(){
 return {
 title:t('地塞米松处理后人气道平滑肌细胞的转录变化','Transcriptional changes in airway smooth muscle after dexamethasone'),
 authors:t('公开数据复分析   /   ResearchLab 教学示例','Public data reanalysis   /   ResearchLab demonstration'),
 affiliation:t('数据提供者   Himes 等   ·   GEO GSE52778   ·   airway','Original data by Himes et al.    /    GEO GSE52778    /    airway'),
 event:'RNA SEQUENCING     /     GSE52778',takeaway:t('1,128 个基因在两种分析中变化方向一致','Both methods identify 1,128 genes with concordant changes'),
 question:t('同一供者来源的细胞接受地塞米松处理后，哪些基因的表达发生变化？两种统计方法给出的结果有多一致？','Which genes change after dexamethasone exposure within donors, and how consistent are the results across methods?'),
 methods:t('来自 4 位供者的 8 份样本按供者配对。低表达过滤后，以 TMM 校正测序文库。主分析采用 edgeR 准似然检验，另用 limma-voom 复算。\n筛选标准为 BH FDR ≤ 0.05 且 |log₂FC| ≥ 1。','We paired eight samples from four donors. After filtering, we used TMM normalisation, edgeR quasi-likelihood testing and a limma-voom check.\nWe required BH FDR ≤ 0.05 and |log₂FC| ≥ 1.'),
 results:t('在 16,860 个受检基因中，edgeR 检出 599 个上调和 580 个下调基因。两种方法共筛得 1,188 个不同基因，交集占并集的 94.9%。','Of 16,860 genes tested, edgeR detected 599 with higher and 580 with lower expression. The methods flagged 1,188 distinct genes. The overlap was 94.9% of the union.'),
 conclusion:t('同一批数据用不同统计方法复算时，大部分差异基因的方向一致。','Most selected genes had consistent directions when the same samples were analysed with both methods.'),
 limits:t('仅含 4 个配对。两种方法共用样本，仍需在独立数据中验证。','Only four donor pairs were available. Both analyses use the same data. Independent validation is still needed.'),
 sources:'Himes BE et al. PLoS ONE (2014) 9, e99625. doi.org/10.1371/journal.pone.0099625',
 contact:'edgeR 5.1.3    /    limma 4.1.5',link:'https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE52778'
 }
}
let ctx
const widths=new Map()
function measure(token,heavy,serif){
 const key=token+'|'+heavy+serif
 if(widths.has(key))return widths.get(key)
 if(ctx===undefined)ctx=typeof document!=='undefined'&&globalThis.CanvasRenderingContext2D?document.createElement('canvas').getContext('2d'):null
 let d=0
 if(ctx){
   ctx.font=(heavy?'bold ':'')+'100px '+(serif?'Georgia':'Arial')+', "Microsoft YaHei", sans-serif'
   d=ctx.measureText(token).width/100
 }else d=Array.from(token).reduce((v,c)=>v+(/[^\x00-\xff]/.test(c)?1:/[ilI\s.,:]/.test(c)?.33:/[W@Mw]/.test(c)?.92:heavy?.64:.57),0)
 if(widths.size>20000)widths.clear()
 widths.set(key,d)
 return d
}
export function linesFor(s,width,size,bold,serif=false){
 const rows=[],limit=width/(size*1.045)
 for(const p of s.replace(/\r/g,'').split('\n')){
    let line='',used=0
    const append=word=>{
      let k=measure(word,bold,serif)
      if(k>limit&&word.length>1){for(const c of Array.from(word))if(c!==word)append(c);return}
      if(used+k>limit&&line.trim()&&!/^[，。；：。、！？）」%]$/.test(word)){
        rows.push(line.trim());line='';used=0
      }
      if(line||word.trim()){line+=word;used+=k}
    }
    for(const token of p.match(/[0-9]+(?:,[0-9]{3})+(?:\.[0-9]+)?|[A-Za-z0-9@.\-_'’/%₀-₉⁰¹²³]+|\s+|[^\s]/gu)||[])append(token)
    rows.push(line.trim())
 }
 return rows
}
const fitRect=(sx,sy,w,h,ax,ay)=>{const f=Math.min(w/ax,h/ay);return {x:sx+(w-f*ax)/2,y:sy+(h-f*ay)/2,w:f*ax,h:f*ay}}
export function qrData(link){
 if(!/^https:\/\/[^ \r\n]{2,450}$/.test(link))return null
 try{
    const url=new URL(link)
    if(url.protocol!=='https:'||!url.hostname||url.username||url.password)return null
    const m=QRCode.create(link,{errorCorrectionLevel:'M'}).modules,d=m.size+8,rects=[]
    for(let i=0;i<m.size;i++){
      for(let j=0;j<m.size;j++)if(m.get(i,j)){
        let k=j+1;while(k<m.size&&m.get(i,k))k++
        rects.push([j+4,i+4,k-j,1]);j=k-1
      }
    }
    return {d,rects}
 }catch{return null}
}
export function layoutPoster(p){
 const mat=p.material||null
 const dims=mat&&p.format==='material'?[mat.w,mat.h].sort((a,b)=>a-b):formats[p.format],W=dims[p.landscape?1:0],H=dims[p.landscape?0:1],wide=W>H*1.12,unit=wide?Math.min(W/841,H/594):Math.min(W/594,H/841),w=W/unit,h=H/unit
 const paper=p.theme,dark=paper===3,green=paper===4,ed=paper===5,signal=paper===6,graph=paper===7
 const ink=dark?'#ecf5f8':ed?'#382d2b':'#182f3b',gray=dark?'#c4dce5':'#445d69',bg=dark?tone(p.base,.39,'#000000'):ed?'#fcf8f0':'#ffffff',blue=p.base,accent=p.accent,soft=dark?p.base:tone(blue,.93),deep=contrast(blue),titleFamily=p.type==='serif',margin=23.5,gap=15*p.gutter,uw=w-margin*2
 const headingTone=dark?tone(accent,.7):blue
 const blocks=[],issues=[],pt=unit*72/25.4,names=posterFields(),s=p.text
 const style=m=>m.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim()
 const block=(id,x,y,bw,bh,can=true)=>{const fix=p.overrides[id];const result={id,x,y,w:bw,h:bh,can,items:[]}
   if(can&&fix){result.w=Math.max(22,Math.min(w,fix[2]*w));result.h=Math.max(10,Math.min(h,fix[3]*h));result.x=Math.min(Math.max(0,fix[0]*w),w-result.w);result.y=Math.min(Math.max(0,fix[1]*h),h-result.h)}
   blocks.push(result);return result}
 const rect=(b,x,y,w,h,fill)=>b.items.push({type:'rect',x,y,w,h,fill})
 function box(b,value,x,y,bw,bh,ideal,opts={}){
   if(!value?.trim())return 0
   const raw=style(value),bold=!!opts.bold,serif=!!opts.serif,lh=opts.lh||1.36
   let f=ideal*(p.scales[b.id]||1),min=opts.min||ideal*.70,lines=linesFor(raw,bw,f,bold,serif)
   for(;lines.length*f*lh>bh+.01&&f>min+.001;){
      f=Math.max(min,f*.97);lines=linesFor(raw,bw,f,bold,serif)
   }
   if((b.id==='title'||b.id==='takeaway')&&lines.length>1&&!raw.includes('\n')){
      if(lines.length===2&&measure(lines[1],bold,serif)<bw*.28/f){
         const fit=bw/Math.max(1,measure(raw,bold,serif)*1.06)
         if(fit>=Math.max(min,f*.8)&&fit<f){f=fit;lines=linesFor(raw,bw,f,bold,serif)}
      }
      if(lines.length>1){
         const count=lines.length
         for(let k=.97;k>=.53;k-=.025){
            const trial=linesFor(raw,bw*k,f,bold,serif)
            if(trial.length>count)break
            if(trial.length===count)lines=trial
         }
      }
   }
   const id=opts.id||b.id,desc=names[id]||names[b.id]||id
   let limit=Math.floor((bh+.01)/(f*lh))
   if(lines.length>limit||limit<1){
      issues.push({id:b.id,hard:true,msg:t(desc+' 内容超出版面，请缩短文字或放大区域。',desc+' exceeds its box. Shorten the text or enlarge the area.')})
      lines=lines.slice(0,Math.max(0,limit));if(lines.length)lines[lines.length-1]=lines.at(-1).slice(0,-1)+'…'
   }
   if(f*pt<16&&!opts.micro)issues.push({id:b.id,msg:t(desc+' 字号偏小，成品约 '+(f*pt).toFixed(1)+' pt。',desc+' is small at '+(f*pt).toFixed(1)+' pt.')})
   const hh=f*lines.length*lh
   if(opts.middle)y+=Math.max(0,(bh-hh)/2)
   if(lines.length)b.items.push({type:'text',id,x,y,w:bw,h:hh,lines,size:f,lh,bold,serif,center:!!opts.center,fill:opts.fill||ink})
   return hh
 }
 function image(b,a,x,y,bw,bh,key){
   if(!a)return
   const pad=(dark||ed)&&a.ext==='svg'?2.5:0
   const dims=fitRect(x+pad,y+pad,Math.max(.1,bw-2*pad),Math.max(.1,bh-2*pad),a.vb[2],a.vb[3])
   if(pad)rect(b,dims.x-pad,dims.y-pad,dims.w+2*pad,dims.h+2*pad,'#ffffff')
   const ppi=a.ext==='svg'?null:Math.floor(a.vb[2]*25.4/(unit*dims.w))
   b.items.push({type:'image',...dims,key,ppi})
   if(ppi!==null&&ppi<150)issues.push({id:b.id,msg:t(a.name+' 约 '+ppi+' ppi，建议更换高分辨率图。',a.name+' is about '+ppi+' ppi at print size. Use a higher resolution.')})
 }
 const top=mat?Math.min(h*.248,Math.max(116,Math.min(173,h*mat.head))):wide?Math.min(h*.22,135):Math.min(h*.185,155),foot=wide?52:57,bot=h-foot-9,topDark=mat?mat.header==='band':paper===1||dark||green
 let bgBlock
 if(!p.frame){
 bgBlock=block('_bg',0,0,w,h,false)
 rect(bgBlock,0,0,w,h,bg)
 if(topDark){
   rect(bgBlock,0,0,w,top,blue)
   if(dark||green){
     const ink2=dark?tone(accent,.42):tone(accent,.32)
     rect(bgBlock,0,top-3,w,3,ink2)
     rect(bgBlock,0,top-3,w*.2,3,deep)
     if(!p.logo)for(let i=0;i<5;i++)rect(bgBlock,w-11-i*4,0,1.1,top-3,tone(blue,.12+.036*i))
   }
   if(mat){rect(bgBlock,0,top-2.4,w,2.4,accent);rect(bgBlock,0,top-2.4,w*.12,2.4,tone(accent,.7))}
 }else if(mat&&mat.header==='spine'){
    rect(bgBlock,0,0,6,h,blue);rect(bgBlock,0,0,6,top,accent);rect(bgBlock,margin,top-2,uw,.8,blue)
 }else if(ed){
    rect(bgBlock,0,0,7.2,h-foot,accent);rect(bgBlock,margin,top-3.2,uw,.52,blue);rect(bgBlock,margin,top-1,uw,1.4,blue)
 }else if(signal){rect(bgBlock,0,0,w,4.2,accent)}
 else if(graph){rect(bgBlock,margin,top-3.5,uw,3,blue);rect(bgBlock,w-margin-66,11,66,4.8,accent)}
 else {rect(bgBlock,margin,top-2.3,uw,1.4,blue);rect(bgBlock,margin,top-2.3,uw*.13,1.4,accent)}
 const ev=block('event',margin,10,uw-(p.logo?98:0),11)
 rect(ev,0,1,16,2.3,topDark?deep:accent)
 box(ev,s.event,21,0,ev.w-21,ev.h,7.15,{lh:1.12,bold:true,fill:topDark?deep:accent,micro:true})
 if(p.logo){const lo=block('logo',w-margin-83,11,83,top-23);rect(lo,0,0,lo.w,lo.h,'#ffffff');image(lo,p.logo,3,3,lo.w-6,lo.h-6,'logo')}
 const hd=block('title',margin,24,uw-(p.logo?96:0),top-64)
 box(hd,s.title,0,0,hd.w,hd.h,(wide?31.1:27.4)*p.heading,{fill:topDark?deep:blue,bold:true,lh:1.12,min:16,serif:titleFamily,middle:true})
 const au=block('authors',margin,top-36,uw-(p.logo?96:0),15)
 box(au,s.authors,0,0,au.w,au.h,10.45,{bold:true,lh:1.2,min:6.15,fill:topDark?deep:ink})
 const af=block('affiliation',margin,top-20,uw-(p.logo?96:0),14)
 box(af,s.affiliation,0,0,af.w,af.h,7.85,{lh:1.18,min:5,fill:topDark?deep:gray})
 const footbar=block('_footer',0,h-foot,w,foot,false)
 rect(footbar,0,0,w,foot,soft);rect(footbar,margin,0,uw,.65,blue)
 const qr=qrData(s.link.trim())
 if(s.link&&!qr)issues.push({id:'link',msg:t('二维码需要有效的 HTTPS 地址。','A valid HTTPS link is required for the QR code.'),hard:true})
 if(qr){const q=block('link',w-margin-foot+8,h-foot+4,foot-8,foot-8);q.items.push({type:'qr',x:0,y:0,w:Math.min(q.w,q.h),h:Math.min(q.w,q.h),qr})}
 const endw=uw-(qr?foot:0),source=block('sources',margin,h-foot+7,endw,foot*.44)
 box(source,s.sources,0,0,source.w,source.h,7.5,{lh:1.23,fill:ink,min:5.2})
 const contact=block('contact',margin,h-foot*.4,endw,foot*.31)
 box(contact,s.contact,0,0,contact.w,contact.h,7.25,{fill:headingTone,bold:true,lh:1.22,micro:true})
 }
 const bodySize=(wide?10.35:9.8)*p.body
 const has=id=>s[id]?.trim()
 function lead(x,y,ww,hh){
   const b=block('takeaway',x,y,ww,hh)
   const left=!mat&&(paper===0||green||ed)&&wide,stem=left?11:14,edge=paper===1||dark||ed?accent:blue
   rect(b,0,0,b.w,b.h,edge)
   const col=contrast(edge)
   const leadText=s.takeaway.replace(/^(\d[0-9,.]+ 个基因)(在两种分析中)(变化方向一致)$/,left?'$1\n$2\n$3':'$1$2$3')
   box(b,leadText,stem,5,b.w-stem*2,b.h-10,(signal?(wide?27:24):left?19.6:wide?21.8:17.4)*p.emphasis,{bold:true,serif:titleFamily,lh:1.23,min:9.8,fill:col,middle:true})
 }
 function sections(ids,x,y,ww,hh,inline=false){
   const ids0=ids.filter(has);if(!ids0.length)return
   const pad=inline?gap:gap*.78,avail=(inline?ww:hh)-pad*(ids0.length-1)
   const ideals=ids0.map(id=>21+Math.min(14,linesFor(s[id],ww,bodySize,false).length)*bodySize*1.4),ideal=ideals.reduce((a,b)=>a+b,0)
   const ww0=inline?avail/ids0.length:ww
   let sum=0
   ids0.forEach((id,i)=>{
     const hh0=inline?hh:ideal<avail?ideals[i]+(avail-ideal)/ids0.length:avail*ideals[i]/ideal
     const b=block(id,inline?x+sum:x,inline?y:y+sum,ww0,hh0)
     if(mat){
       const title=p.titles[id]||names[id],headH=Math.min(19,b.h*.31)
       if(mat.section){
         rect(b,0,0,b.w,headH,blue)
         rect(b,0,0,2.7,headH,tone(accent,.42))
         box(b,title,7,1,b.w-11,headH-2,11.3,{id,lh:1.12,min:6.2,middle:true,fill:deep,bold:true})
       }else{
         rect(b,0,0,b.w,.56,tone(blue,.62));rect(b,0,0,26,1.65,accent)
         box(b,title,0,3.1,b.w,headH-3.2,12.5,{id,lh:1.12,min:6.1,fill:blue,bold:true,serif:titleFamily})
       }
       box(b,s[id],0,headH+3,b.w,Math.max(b.h-headH-3.25,1),bodySize,{lh:1.38,min:5.65,fill:ink})
       sum+=(inline?ww0:hh0)+pad
       return
     }
     if(graph){rect(b,0,0,15,15,blue);box(b,('0'+(['question','methods','results','conclusion','limits'].indexOf(id)+1)).slice(-2),2.1,2.3,13,11,8.45,{lh:1.15,micro:true,bold:true,fill:deep})}
     else if(paper!==0){rect(b,0,0,b.w,.6,tone(blue,.48));rect(b,0,0,21,1.7,dark?tone(accent,.52):accent)}else{rect(b,0,1,2.3,11.3,accent)}
     const title=p.titles[id]||names[id],headH=Math.min(17,b.h*.31)
     box(b,title,graph?20:paper===0?7:0,graph?.8:paper===0?0:3,b.w-(graph?20:paper===0?7:0),headH-1,paper===0?13.7:12.6,{lh:1.12,min:6.2,fill:paper===2||ed?accent:headingTone,bold:true,serif:titleFamily})
     box(b,s[id],0,headH+(paper===0?.4:3.5),b.w,Math.max(b.h-headH-(paper===0?.5:3.7),1),bodySize,{lh:1.44,min:5.9,fill:ink})
     sum+=(inline?ww0:hh0)+pad
   })
 }
 const figN=Math.max(1,p.figures.length)
 function figure(i,x,y,ww,hh){
    const id='fig'+i,b=block(id,x,y,ww,hh),a=p.figures[i],letter=String.fromCharCode(65+i)
    if(!a){rect(b,0,0,b.w,b.h,soft);box(b,t('添加研究图表','Add a figure'),12,8,b.w-24,b.h-16,13,{bold:true,fill:blue,middle:true});return}
    const cap=a.caption?.trim(),font=Math.max(6.4,7.4*p.body),capH=cap?Math.min(b.h*.33,Math.max(16,linesFor(cap,b.w-18,font,false).length*font*1.27+2)):0
    const imH=Math.max(4,b.h-capH-5)
    image(b,a,0,0,b.w,imH,i)
    if(capH){rect(b,0,imH+5,11,11,blue);box(b,letter,2.8,imH+5.7,9,10,7.6,{lh:1.12,fill:deep,bold:true,micro:true})
      box(b,cap,15,imH+5.5,b.w-15,capH,font,{lh:1.25,min:5.6,fill:gray,id:t('图注 ','Caption ')+letter})}
 }
 function figures(x,y,ww,hh){
   const single=figN===1,cols=single?1:p.grid||((ww/hh>1.45&&figN>=3&&!(mat&&figN===3&&!wide))?3:2),cc=Math.min(cols,figN)
   const hero=!p.grid&&figN===3&&paper!==2&&(ww/hh<1.66||mat&&!wide)
   const gapF=gap*.82,rows=hero?2:Math.ceil(figN/cc),rowH=(hh-gapF*(rows-1))/rows
   for(let i=0;i<figN;i++){
      if(hero&&i===0){figure(i,x,y,ww,rowH*1.05);continue}
      const j=hero?i-1:i,idx=hero?1:Math.floor(j/cc),count=hero?2:Math.min(cc,figN-idx*cc),itemW=(ww-(count-1)*gapF)/count
      figure(i,x+(j%cc)*(itemW+gapF),y+idx*(rowH+gapF)+(hero?rowH*.05:0),itemW,hero?.95*rowH:rowH)
   }
 }
 let start=top+gap*.82,bodyH=bot-start
 if(p.frame){
   frameLayout(p,{w,h,block,box,image,figure,qrData,linesFor,issues,names})
 }else if(mat){
   const n=mat.cols.length
   let left=margin
   const tracks=mat.cols.map(q=>{const width=q*(uw-(n-1)*gap),a={x:left,w:width};left+=width+gap;return a})
   if(n===3){
     const hero=tracks.reduce((best,a,i)=>a.w>tracks[best].w+.01?i:best,1)
     const [first,last]=tracks.filter((_,i)=>i!==hero),middle=tracks[hero]
     const ht=has('takeaway')?Math.min(bodyH*.26,112):0,advance=ht?ht+gap*.78:0
     if(ht)lead(middle.x,start,middle.w,ht)
     sections(['question','methods'],first.x,start,first.w,bodyH)
     figures(middle.x,start+advance,middle.w,bodyH-advance)
     sections(['results','conclusion','limits'],last.x,start,last.w,bodyH)
   }else if(n===2){
     const [aside,focus]=tracks[0].w<=tracks[1].w?tracks:tracks.slice().reverse()
     const hasLead=has('takeaway'),ht=hasLead?Math.min(bodyH*.23,105):0,off=ht?ht+gap*.8:0
     if(hasLead)lead(aside.x,start,aside.w,ht)
     if(wide){
       sections(['question','methods','results','conclusion','limits'],aside.x,start+off,aside.w,bodyH-off)
       figures(focus.x,start,focus.w,bodyH)
     }else{
       sections(['question','methods','limits'],aside.x,start+off,aside.w,bodyH-off)
       const footH=bodyH*.39
       figures(focus.x,start,focus.w,bodyH-footH-gap)
       sections(['results','conclusion'],focus.x,start+bodyH-footH,focus.w,footH)
     }
   }else{
     if(has('takeaway')){
        const ht=Math.min(wide?bodyH*.174:bodyH*.124,88)
        lead(margin,start,uw,ht);start+=ht+gap*.72;bodyH=bot-start
     }
     const usable=bodyH-2*gap,topH=usable*(wide?.264:.192),footH=usable*(wide?.276:.226)
     sections(['question','methods'],margin,start,uw,topH,true)
     figures(margin,start+topH+gap,uw,usable-topH-footH)
     sections(['results','conclusion','limits'],margin,bot-footH,uw,footH,true)
   }
 }else if(dark&&wide){
   const sw=(uw-gap)*.354
   const take=has('takeaway')?bodyH*.2:0
   if(take)lead(margin+uw-sw,start,sw,take)
   const delta=take?take+gap*.66:0
   figures(margin,start,uw-gap-sw,bodyH)
   sections(['question','methods','results','conclusion','limits'],margin+uw-sw,start+delta,sw,bodyH-delta)
 }else if(green&&wide){
   const sw=(uw-gap)*.312
   rect(bgBlock,0,top,sw+margin+gap*.56,h-foot-top,soft)
   const take=has('takeaway')?bodyH*.29:0,delta=take?take+gap:0
   if(take)lead(margin,start,sw,take)
   sections(['question','methods','limits'],margin,start+delta,sw,bodyH-delta)
   const fh=bodyH*.695
   figures(margin+sw+gap,start,uw-sw-gap,fh)
   sections(['results','conclusion'],margin+sw+gap,start+fh+gap,uw-sw-gap,bodyH-fh-gap,true)
 }else if(ed&&wide){
   const left=(uw-gap)*.443
   const take=has('takeaway')?bodyH*.216:0,delta=take?take+gap:0
   if(take)lead(margin,start,left,take)
   const space=bodyH-delta,ww=(left-gap)/2
   sections(['question','methods'],margin,start+delta,ww,space)
   sections(['results','conclusion','limits'],margin+ww+gap,start+delta,ww,space)
   figures(margin+left+gap,start,uw-left-gap,bodyH)
 }else if(graph&&wide){
   const sw=(uw-gap*2)*.235
   sections(['question','methods','limits'],margin,start,sw,bodyH)
   const take=has('takeaway')?bodyH*.385:0,delta=take?take+gap:0
   if(take)lead(w-margin-sw,start,sw,take)
   sections(['results','conclusion'],w-margin-sw,start+delta,sw,bodyH-delta)
   figures(margin+sw+gap,start,uw-2*(sw+gap),bodyH)
 }else if(paper===0&&wide){
   const side=(uw-2*gap)*.24,middle=uw-side*2-2*gap,hasLead=has('takeaway'),leadH=hasLead?bodyH*.318:0
   if(hasLead)lead(margin,start,side,leadH)
   const dy=hasLead?leadH+gap:0
   sections(['question','methods'],margin,start+dy,side,bodyH-dy)
   sections(['results','conclusion','limits'],w-margin-side,start,side,bodyH)
   figures(margin+side+gap,start,middle,bodyH)
 }else{
   if(has('takeaway')){
      const hh=signal?bodyH*(wide?.255:.18):wide?bodyH*.183:bodyH*.129
      if(signal)rect(bgBlock,0,start,w,hh,blue)
      lead(margin,start,uw,hh);start+=hh+gap*.77;bodyH=bot-start
   }
   if(wide&&paper===1){
      let ww=(uw-gap)*.272
      sections(['question','methods','limits'],margin,start,ww,bodyH)
      const fh=bodyH*.64
      figures(margin+ww+gap,start,uw-ww-gap,fh)
      sections(['results','conclusion'],margin+ww+gap,start+fh+gap,uw-ww-gap,bodyH-fh-gap,true)
   }else if(wide){
      const ww=(uw-gap)*.275,footH=bodyH*.336
      sections(['question','methods'],margin,start,ww,bodyH-footH-gap)
      figures(margin+ww+gap,start,uw-ww-gap,bodyH-footH-gap)
      sections(['results','conclusion','limits'],margin,start+bodyH-footH,uw,footH,true)
   }else{
      const vh=bodyH-gap*2,hh1=vh*(paper===2?.25:dark?.184:.226),hh2=vh*(paper===1?.253:dark?.236:.27),fh=vh-hh1-hh2
      const gfirst=paper===1||dark||ed||signal,topText=gfirst?start+fh+gap:start,figY=gfirst?start:start+hh1+gap
      sections(['question','methods'],margin,topText,uw,hh1,true)
      figures(margin,figY,uw,fh)
      sections(['results','conclusion','limits'],margin,start+bodyH-hh2,uw,hh2,true)
   }
 }
 const used=blocks.filter(b=>b.can&&b.items.length)
 used.forEach((b,i)=>{
    for(const q of used.slice(0,i)){
      const ov=(a,b,k,k2)=>Math.min(a[k]+a[k2],b[k]+b[k2])-Math.max(a[k],b[k])
      if(ov(b,q,'x','w')>1.1&&ov(b,q,'y','h')>1.1)issues.push({id:b.id,msg:t((names[q.id]||q.id)+' 和 '+(names[b.id]||b.id)+' 区域重叠。',(names[q.id]||q.id)+' and '+(names[b.id]||b.id)+' overlap.')})
    }
 })
 for(const key of ['title','authors','affiliation','takeaway','sources','limits'])if(!has(key))issues.push({id:key,msg:t('请核对或补充', 'Review or add ')+names[key],hard:key==='title'})
 if(!p.figures.length)issues.push({id:'fig0',msg:t('请先放入至少一幅图。','Add at least one figure.'),hard:true})
 for(const [i,a] of p.figures.entries())if(!a.caption.trim())issues.push({id:'fig'+i,msg:t('缺少图注 ','Missing caption ')+String.fromCharCode(65+i)})
 if(!p.demo&&p.annotations?.length)issues.push({id:'sources',msg:t('导入文字为摘录。请对照原文确认研究对象、单位、数字和结论。','Check imported excerpts, study population, units, values and claims against the source.')})
 const ratio=(a,b)=>{
    const L=v=>[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)/255).map(x=>x<.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],.05)
    const d=L(a)/L(b);return Math.max(d,1/d)
 }
 if(dark?ratio(headingTone,bg)<4.5:[blue,accent].some(c=>ratio(c,bg)<4.5))issues.push({id:'colors',msg:t('正文强调色与白底对比度偏低。','The accent colour has low contrast on white.')})
 return {W,H,w,h,unit,pt,wide,blocks,issues}
}
export const artFor=(p,i)=>i==='frame'?p.frame.background:i==='logo'?p.logo:p.figures[i]
export function rawGraphic(a,id){
 if(a.svg)return rekey(a.svg,id).replace(/^<svg\b[^>]*>/,'').replace(/<\/svg>\s*$/,'')
 return `<image width="${a.vb[2]}" height="${a.vb[3]}" href="${a.url}"/>`
}
export function drawPoster(p,layout,ui=null){
 const {w,h:ht,W,H,blocks}=layout
 const body=blocks.map((b,k)=>{
    const active=ui&&ui.selected===b.id&&b.can,attrs=ui&&b.can?` data-box="${b.id}"`:''
    const content=b.items.map(it=>{
      const {x,y,w,h:hh,fill}=it
      if(it.type==='rect')return `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${fill}"/>`
      if(it.type==='qr')return `<svg x="${x}" y="${y}" width="${w}" height="${hh}" viewBox="0 0 ${it.qr.d} ${it.qr.d}"><rect width="100%" height="100%" fill="white"/><path fill="#101d24" d="${it.qr.rects.map(([ix,iy,iw])=>'M'+ix+' '+iy+'h'+iw+'v1h-'+iw+'z').join('')}"/></svg>`
      if(it.type==='image'){
         const a=artFor(p,it.key)
         return `<svg xmlns:xlink="http://www.w3.org/1999/xlink" x="${x}" y="${y}" width="${w}" height="${hh}" viewBox="${a.vb.join(' ')}">${rawGraphic(a,k)}</svg>`
      }
      return it.lines.map((line,i)=>`<text x="${it.center?x+w/2:x}"${it.center?' text-anchor="middle"':''} y="${y+it.size*(.9+i*it.lh)}" font-family="${it.serif?'Georgia,Songti SC,SimSun,serif':'Arial,Microsoft YaHei,sans-serif'}" font-size="${it.size}" font-weight="${it.bold?700:400}" fill="${fill}">${h(line)}</text>`).join('')
    }).join('')
    const hit=attrs?`<rect width="${b.w}" height="${b.h}" class="pd-hit" fill="transparent"/>`:''
    const mark=active?`<rect width="${b.w}" height="${b.h}" fill="none" stroke="#1471c2" stroke-width="1.4" stroke-dasharray="4 2"/><rect data-knob="1" x="${b.w-6}" y="${b.h-6}" width="10" height="10" stroke="white" stroke-width="1.2" fill="#1471c2"/>`:''
    return `<g transform="translate(${b.x} ${b.y})"${attrs}>${content}${hit}${mark}</g>`
 }).join('')
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${w} ${ht}" role="img" aria-label="${h(p.text.title||'Poster')}"><title>${h(p.text.title)}</title>${body}</svg>`
}
