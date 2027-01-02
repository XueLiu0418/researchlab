// All image panels derive from one immutable slice. Never interpolate between slices.
import {svgText as txt,svgFrame,svgLine as line,t,palette,n,h,csv} from './labkit.mjs?v=e268544052fa96'
import {xy,manuscript,interval,short,domain,scale,frame,nice,tick,dot} from './atlas-chart.mjs?v=e268544052fa96'
export const localNames=()=>({entropy:t('局部熵','Local entropy'),mean:t('局部均值','Local mean'),sd:t('局部标准差','Local SD'),count:t('邻域像素数','Neighbourhood size')})
export const ramps={
  slate:['#121B43','#294C87','#237691','#1C9B90','#62BA79','#BCD760','#FFF5A3'],
  fire:['#150F35','#472168','#893A79','#BA525D','#E47A49','#FBBB63','#FCF6C2'],
  ocean:['#0D254B','#2E5280','#447FA7','#66A5BF','#8ACAC5','#C1E7D2','#FFFFDD']
}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
const norm=(x,a,b)=>a===b?.5:Math.min(1,Math.max(0,(x-a)/(b-a)))
function ramp(arr){
 const cs=arr.map(rgb)
 return f=>{
   const v=norm(f,0,1)*(cs.length-1),i=Math.min(cs.length-2,Math.floor(v)),u=v-i
   return cs[i].map((k,j)=>Math.round(k*(1-u)+cs[i+1][j]*u))
 }
}
const rgbstr=a=>'rgb('+a.join(',')+')'
const from64=(s,Type)=>new Type(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
export function decode(a){
 const raw=from64(a.pixels,Float32Array),mask=from64(a.mask,Uint8Array),idx=new Int32Array(mask.length).fill(-1)
 let j=0
 for(let i=0;i<mask.length;i++)if(mask[i])idx[i]=j++
 const values=Object.fromEntries(Object.entries(a.features).map(([k,v])=>[k,from64(v.values,Float32Array)]))
 if(mask.length!==a.width*a.height||raw.length!==mask.length||j!==a.displayed||Object.values(values).some(z=>z.length!==j))throw Error(t('切片长度不匹配。','Slice payload mismatch.'))
 return {...a,raw,mask,idx,values}
}
export function coordinate(a,i){
 const p=[0,0,0]
 p[a.axes[0]]=i%a.width*a.stride
 p[a.axes[1]]=a.flipped?a.native[1]-1-Math.floor(i/a.width)*a.stride:Math.floor(i/a.width)*a.stride
 p[a.axis]=a.plane-1
 return p.slice(0,a.full_shape.length)
}
export function mapCSV(a){
 const head=[...['i','j','k'].slice(0,a.full_shape.length),'intensity','mean','sd','entropy_bits','neighbour_pixels']
 let rows=[],s=head.join(',')+'\r\n'
 for(let i=0;i<a.mask.length;i++)if(a.mask[i]){
   const j=a.idx[i]
   rows.push([...coordinate(a,i),a.raw[i],...['mean','sd','entropy','count'].map(k=>a.values[k][j])].join(','))
   if(rows.length===10000){s+=rows.join('\r\n')+'\r\n';rows=[]}
 }
 return s+rows.join('\r\n')
}
function extent(a,crop){
 const {width:w,height:z,roi_box,spacing,stride}=a
 if(!crop||!roi_box)return [0,0,w,z]
 let [x1,y1,x2,y2]=roi_box.map(v=>v/stride)
 const side=Math.max(18,Math.max((x2-x1)*spacing[0],(y2-y1)*spacing[1])*1.42)
 function bounds(lo,hi,p,max){
    const size=Math.min(max,Math.ceil(side/p)),start=Math.max(0,Math.min(max-size,Math.floor((lo+hi-size)/2)))
    return [start,size]
 }
 let [x,r]=bounds(x1,x2,spacing[0],w),[y,b]=bounds(y1,y2,spacing[1],z)
 return [x,y,r,b]
}
function layer(a,settings,kind){
 const {win,feature,alpha,colormap,outline,zoom}=settings
 const [x0,y0,w,z]=extent(a,zoom==='all'||zoom==='detail'&&kind===2)
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=z
 const g=canvas.getContext('2d'),image=g.createImageData(w,z),d=image.data
 const f=a.features[feature],co=ramp(ramps[colormap]),hue=rgb(outline),b=a.mask
 const lut=Array.from({length:256},(_,i)=>co(i/255))
 const k=a.width
 for(let y=0;y<z;y++)for(let x=0;x<w;x++){
   const u=x+x0,v=y+y0,pos=u+v*k,o=(x+w*y)*4,s=a.raw[pos],v0=Number.isFinite(s)?Math.round(norm(s,...win)*255):0
   const edge=b[pos]&&(!u||!v||u===k-1||v===a.height-1||!b[pos-1]||!b[pos+1]||!b[pos-k]||!b[pos+k])
   if(kind===1&&edge){d[o]=hue[0];d[o+1]=hue[1];d[o+2]=hue[2]}
   else if(kind===2&&b[pos]&&f){
     const color=lut[Math.round(norm(a.values[feature][a.idx[pos]],f.lo,f.hi)*255)]
     for(let j=0;j<3;j++)d[o+j]=Math.round((1-alpha)*v0+alpha*color[j])
   }else d[o]=d[o+1]=d[o+2]=v0
   d[o+3]=255
 }
 g.putImageData(image,0,0)
 return {url:canvas.toDataURL('image/png'),x0,y0,w,z,ratio:(w*a.spacing[0])/(z*a.spacing[1])}
}
let serial=0
function linearFill(colours,vertical=false){
 const id='rc'+(++serial)
 return [id,'<defs><linearGradient id="'+id+'" x1="0%" x2="'+(vertical?0:100)+'%" y1="'+(vertical?100:0)+'%" y2="0%">'+colours.map((v,i)=>'<stop offset="'+(100*i/(colours.length-1))+'%" stop-color="'+v+'"/>').join('')+'</linearGradient></defs>']
}
function keyBar(x,y,w,colours,left,right,center=''){
 const [id,parts]=linearFill(colours)
 return parts+'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="10" fill="url(#'+id+')"/>'+
 txt(x,y+27,left,12)+txt(x+w,y+27,right,12,'end')+txt(x+w/2,y+27,center,12,'middle')
}
function scaleBar(a,w,x,bottom,v){
 const unit={mm:'mm',meter:'m',micron:'µm',unknown:'vox',px:'px'}[a.unit]||'vox'
 const real=v.w*a.stride*(['vox','px'].includes(unit)?1:a.spacing[0])
 const len=real*.245,power=Math.pow(10,Math.floor(Math.log10(len))),val=Math.max(['vox','px'].includes(unit)?1:0,([5,2,1].find(j=>j*power<=len)||1)*power)
 if(w<95||real<val*2)return ''
 const size=w*val/real
 return line(x+8,bottom-9,x+8+size,bottom-9,'#101826',6)+line(x+8,bottom-9,x+8+size,bottom-9,'white',3.1)+txt(x+8,bottom-17,tick(val)+' '+unit,12,'start','stroke="#111923" stroke-width="3" paint-order="stroke" fill="white"')
}
export function makeMap(a,s){
 const name=localNames()[s.feature],f=a.features[s.feature],bit=s.feature==='entropy'?'bit':'',labels=[t('原始切片','Source slice'),t('分割边界','ROI boundary'),name]
 const views=[0,1,2].map(i=>layer(a,s,i))
 let art=''
 for(let i=0;i<3;i++){
    const v=views[i],q=i*348+3,w=Math.min(333,320*v.ratio),z=w/v.ratio,x=q+(333-w)/2,y=37+(320-z)/2
    Object.assign(v,{x,y,sw:w,sh:z})
    art+=txt(q,21,'abc'[i],19,'start','font-weight="700"')+txt(q+23,21,labels[i],15,'start','font-weight="600"')
    art+=`<rect x="${q}" y="37" width="333" height="320" fill="#080e14"/><image href="${v.url}" x="${x}" y="${y}" width="${w}" height="${z}" preserveAspectRatio="none"/>`+scaleBar(a,w,x,y+z,v)
    if(i===0)art+=keyBar(q+3,373,321,['#000000','#ffffff'],tick(s.win[0]),tick(s.win[1]),t('显示窗','Window'))
    if(i===1)art+=line(q+8,379,q+32,379,s.outline,4)+txt(q+40,384,'ROI  ·  '+a.roi_slice+' '+t('像素','pixels'),13)+txt(q+8,402,t('层序号','Slice')+'  '+a.plane+' / '+a.slices+'     '+(a.slices>1?'IJK'[a.axis]+' '+t('轴','axis'):'2D'),12)
    if(i===2)art+=f?keyBar(q+3,373,321,ramps[s.colormap],tick(f.lo),tick(f.hi),bit+'   α = '+n(s.alpha,2)):txt(q+4,393,t('本层未见 ROI','No ROI on this slice'),13)
 }
 return {svg:svgFrame(art,1036,412,labels.join(' · ')),views}
}
export function distribution(data,title,label,color=palette()[0]){
 const [lo,hi]=domain(data),m=Math.min(32,Math.max(5,Math.ceil(Math.log2(data.length+1))+1)),bins=Array(m).fill(0)
 for(const x of data)bins[Math.min(m-1,Math.floor(norm(x,lo,hi)*m))]++
 const top=nice([0,Math.max(...bins)],4,0),L=79,R=481,T=44,B=305,d=(R-L)/m,Y=scale([0,top.range[1]],B,T)
 let out=line(L,B,L,T)+line(L,B,R,B)
 for(const [i,y] of bins.entries()){
   out+=`<rect x="${L+i*d+.6}" y="${Y(y)}" width="${d-1.2}" height="${B-Y(y)}" fill="${color}" fill-opacity=".84"><title>${h([tick(lo+i*(hi-lo)/m),tick(lo+(i+1)*(hi-lo)/m),y].join(' · '))}</title></rect>`
 }
 for(const v of top.ticks)if(v>=0&&Number.isInteger(v))out+=line(L-5,Y(v),L,Y(v))+txt(L-10,Y(v)+4,tick(v),12,'end')
 for(const i of [0,1,2,3,4])out+=line(L+i*(R-L)/4,B,L+i*(R-L)/4,B+5)+txt(L+i*(R-L)/4,B+21,tick(lo+i*(hi-lo)/4),12,'middle')
 out+=txt((L+R)/2,B+45,short(label,47),14,'middle')+txt(18,(B+T)/2,t('频数','Count'),13,'middle',`transform="rotate(-90 18 ${(T+B)/2})"`)
 return l=>frame(out,title,l,'n = '+data.length)
}
export function mapProfiles(a,key){
 const series=a.profile.map((y,i)=>({x:i+1,y})),i=a.plane-1
 const pos=xy({title:t('逐层 ROI 面积剖面','Slice area profile'),xlabel:t('切片序号','Slice index'),ylabel:t('ROI 像素数','ROI pixels'),series:[{data:series,line:true,points:a.slices<=40},{data:[series[i]],r:6}],refs:[{x:a.plane}],zero:true})
 let cols=[pos]
 if(a.displayed)cols.push(distribution(a.values[key],t('掩膜内分布','Within-mask distribution'),localNames()[key]+(key==='entropy'?' (bit)':''),palette()[2]))
 return manuscript(cols,t('区域特征','ROI summary'))
}
const diverge=()=>ramp([palette()[0],'#fafafa',palette()[1]])
const white='#f9fbfc'
export function perturbChart(r){
 const keys=Object.keys(r.original).sort((a,b)=>robust(b)-robust(a)),co=diverge(),d=64,w=610/r.rows.length,hgt=27,left=246,top=96,H=top+hgt*keys.length+61
 function robust(k){return Math.max(0,...r.rows.map(a=>Math.abs(a.percent[k]||0)))}
 let s=txt(7,19,'a',19,'start','font-weight="700"')+txt(35,19,t('特征变化 · 相对基准 (%)','Change vs reference (%)'),16,'start','font-weight="600"')+
 txt(876,19,'b',19,'start','font-weight="700"')+txt(898,19,t('最大绝对变化','Maximum |Δ|'),15,'start','font-weight="600"')
 s+=txt(9,top-35,t('掩膜 / 分箱','Mask / binning'),13)+txt(9,top-13,'Dice',13)
 for(const [i,row] of r.rows.entries()){
    const x=left+w*(i+.5)
    s+=txt(x,top-35,row.name,13,'middle','font-weight="600"')+txt(x,top-13,n(row.dice),12,'middle')
 }
 const lim=Math.max(...keys.map(robust),1)
 for(const [j,k] of keys.entries()){
    const y=top+hgt*j
    s+=txt(10,y+18,short(k,30),13.6)
    for(const [i,row] of r.rows.entries()){
       const v=row.percent[k],x=left+i*w
       const col=v==null?[224,230,233]:co(v/50+.5)
       const label=v==null?'×':Math.abs(v)>=10000?v.toExponential(1):n(v,1)
       s+=`<rect x="${x}" y="${y}" width="${w-1}" height="${hgt-1}" fill="${rgbstr(col)}"><title>${h(k+' · '+row.name+' · '+n(v))}</title></rect>`+
        txt(x+w/2,y+18,label,12.5,'middle',(col[0]*.3+col[1]*.59+col[2]*.11)<153?'fill="#fff"':'')
    }
    const v=robust(k),has=r.rows.some(a=>a.percent[k]!=null)
    if(has)s+=`<rect x="875" y="${y+8}" width="${83*v/lim}" height="11" fill="${palette()[2]}"/>`
    s+=txt(1026,y+18,has?tick(v):'—',12,'end')
 }
 s+=keyBar(left,H-43,240,[palette()[0],white,palette()[1]],'≤ −25%','≥ 25%','0')
 s+=txt(526,H-25,t('×  未定义或无效     色标截断于 ±25%','×  Undefined or failed    Scale clipped at ±25%'),12)
 return svgFrame(s,1036,H,t('影像特征敏感性','Feature sensitivity'))
}
const fTag=(name,i)=>/^[a-zA-Z]\d{1,3}$/.test(name)?name:'F'+String(i+1).padStart(2,'0')
export const featureTags=r=>{
 const tags=r.names.map(fTag)
 return new Set(tags).size===tags.length?tags:r.names.map((_,i)=>'F'+String(i+1).padStart(2,'0'))
}
export function heat(r){
 const co=diverge(),pad=96,top=113,side=768,w=side/r.p,tags=featureTags(r),size=Math.min(15,Math.max(10.7,w*.89))
 let s=txt(8,20,'a',19,'start','font-weight="700"')+txt(34,20,t('特征相关矩阵','Feature correlations'),16,'start','font-weight="600"')+txt(pad+side,20,(r.method==='spearman'?'Spearman ρ':'Pearson r')+'   ·   n = '+r.n,14,'end')
 const x=node=>pad+w*(r.order.indexOf(node)+.5)
 const nodes=r.names.map((_,i)=>[x(i),top-5])
 const ymax=Math.max(...r.tree.map(a=>a[2]),.001)
 for(const [a,b,dist] of r.tree){
    const [u,z]=nodes[a],[v,k]=nodes[b],y=top-6-69*dist/ymax
    s+=`<path fill="none" stroke="#4a6777" stroke-width="1.1" d="M ${u} ${z} V ${y} H ${v} V ${k}"/>`
    nodes.push([(u+v)/2,y])
 }
 let ids=[]
 for(const [j,k] of r.order.entries()){
   const y=top+w*j,p=pad+w*(j+.5)
   s+=txt(pad-9,y+w/2+size/3,tags[k],size,'end')+txt(p,top+side+8,tags[k],size,'start',`transform="rotate(90 ${p} ${top+side+8})" dx="0" dy="4"`)
   for(const [i,q] of r.order.entries()){
     const rho=r.correlation[k][q],c=co(.5+.5*rho),tip=r.names[k]+' × '+r.names[q]+' · '+n(rho,4)
     s+=`<rect x="${pad+i*w}" y="${y}" width="${w+.05}" height="${w+.05}" fill="${rgbstr(c)}" stroke="#fff" stroke-width="${r.p<41?.58:.2}"><title>${h(tip)}</title></rect>`
     if(r.p<=14)s+=txt(pad+(i+.5)*w,y+w/2+5,n(rho,2),13,'middle',c[0]*.3+c[1]*.59+c[2]*.11<151?'fill="#fff"':'')
   }
 }
 s+=txt(933,58,r.method==='spearman'?'ρ':'r',15)
 const [id,parts]=linearFill([palette()[0],'#fafafa',palette()[1]],true)
 s+=parts+'<rect x="926" y="76" width="21" height="414" fill="url(#'+id+')"/>'
 for(const f of [1,.5,0,-.5,-1])s+=line(947,76+207*(1-f),953,76+207*(1-f))+txt(958,81+207*(1-f),tick(f),13)
 s+=txt(937,853,'1 − |r|',13,'middle')+txt(937,877,t('平均连接','Average linkage'),12,'middle')
 return {svg:svgFrame(s,1036,941,t('特征聚类与相关性','Clustered feature correlations')),locate:(x,y)=>{
    const j=Math.floor((y-top)/w),i=Math.floor((x-pad)/w)
    if(i>=0&&i<r.p&&j>=0&&j<r.p)return [r.order[i],r.order[j]]
 }}
}
export function scatter(r,i,j){
 const pts=r.values.map((a,k)=>({x:a[i],y:a[j],label:'Row '+r.complete_indices[k]+' · '+tick(a[i])+' / '+tick(a[j])}))
 const a=r.pairs.find(v=>v[0]===Math.min(i,j)&&v[1]===Math.max(i,j)),code=featureTags(r)
 const left=xy({title:t('成对观测','Paired feature observations'),xlabel:r.names[i],ylabel:r.names[j],series:[{data:pts,r:r.n>700?2.3:3.9,opacity:r.n>700?.43:.81}],caption:(r.method==='spearman'?'Spearman ρ':'Pearson r')+' = '+n(a[2])+'    ·    n = '+r.n})
 const summary=l=>{
    const rows=[i,j],q=[.25,.5,.75]
    let b=''
    for(const [c,k] of rows.entries()){
       const v=r.quartiles[k],X=scale([v[0],v[4]],55,477),y=113+c*139
       b+=txt(30,y-58,short(r.names[k],53),13.5,'start','font-weight="600"')
       b+=line(X(v[0]),y,X(v[4]),y,'#71858d',1.4)
       for(const idx of [0,4])b+=line(X(v[idx]),y-8,X(v[idx]),y+8,'#71858d',1.5)
       const co=palette()[c]
       b+=`<rect x="${X(v[1])}" y="${y-12}" width="${X(v[3])-X(v[1])}" height="24" fill="${co}" fill-opacity=".18" stroke="${co}" stroke-width="1.5"/>`+line(X(v[2]),y-12,X(v[2]),y+12,co,3)
       for(const [idx,m] of r.values.entries()){
           const jitter=((idx*0.61803398875)%1)*18
           b+=dot(X(m[k]),y-39+jitter,r.n>=500?1.65:2.55,co,tick(m[k]),0,.55)
       }
       b+=txt(55,y+34,tick(v[0]),12,'middle')+txt(477,y+34,tick(v[4]),12,'middle')+txt(264,y+34,t('中位数','Median')+' '+tick(v[2]),12.7,'middle')
    }
    return frame(b,t('原始分布与四分位距','Observations and interquartile ranges'),l,t('须线为极差。各特征使用独立刻度。','Whiskers show min–max. Each feature has its own scale.'))
 }
 return manuscript([left,summary],r.names[i]+' × '+r.names[j])
}
export function pca(r){
 const pc=k=>'PC'+(k+1)+'  ('+n(100*r.share[k],1)+'%)'
 const points=xy({title:t('标准化特征的主成分','PCA of standardized features'),xlabel:pc(0),ylabel:pc(1),refs:[{x:0},{y:0}],
  series:[{data:r.scores.map(([x,y],j)=>({x,y,label:'Row '+r.complete_indices[j]+' · '+tick(x)+' / '+tick(y)})),r:r.n>700?2.1:3.7,opacity:r.n>700?.47:.82}],caption:'n = '+r.n+'    ·    p = '+r.p})
 const eigen=xy({title:t('方差解释率','Explained variance'),xlabel:t('主成分序号','Component'),ylabel:'%',zero:true,xd:[1,r.share.length],xticks:Array.from(new Set([1,...Array.from({length:5},(_,i)=>Math.round(1+(r.share.length-1)*(i+1)/5))])),
 series:[{name:t('单项','Individual'),line:true,data:r.share.map((x,i)=>({x:i+1,y:100*x}))},{name:t('累计','Cumulative'),shape:1,line:true,data:r.share.map((_,i)=>({x:i+1,y:100*r.share.slice(0,i+1).reduce((a,b)=>a+b,0)}))}]})
 const load=k=>interval({title:pc(k),rows:r.loadings.map((a,j)=>({v:a[k],key:r.names[j],color:palette()[a[k]<0?1:0]})).sort((a,b)=>Math.abs(b.v)-Math.abs(a.v)),max:10,xlabel:t('主轴系数','Eigenvector coefficient'),fmt:v=>n(v,3),caption:t('按系数绝对值排序，最多展示 10 项。','Up to ten features, ranked by absolute coefficient.')})
 return manuscript([[points,eigen],[load(0),load(1)]],t('主成分分析','Principal component analysis'))
}


