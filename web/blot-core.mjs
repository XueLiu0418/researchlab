import {decodeTiff,decodePng,encodePng} from './vendor/blot.mjs'
import {t,sha} from './labkit.mjs?v=ec74853b0a8b68'
const finite=Number.isFinite
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const check=(yes,zh,en)=>{if(!yes)throw Error(t(zh,en))}
const sum=arr=>arr.reduce((a,b)=>a+b,0)
export const average=arr=>arr.length?sum(arr)/arr.length:NaN
const quant=(a,q)=>a[Math.floor((a.length-1)*q)]
const sorted=a=>Float64Array.from(a).sort()
const median=a=>{const q=sorted(a),mid=Math.floor(q.length/2);return q.length%2?q[mid]:(q[mid-1]+q[mid])/2}
const limits=(w,h)=>check(Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>=16&&h>=16&&w<=16000&&h<=16000&&w*h<=20000000,'要求宽高为 16–16,000 像素，最多 2,000 万像素。','Use images 16–16,000 pixels per side and up to 20 MP.')
function scanIFD(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),le=bytes[0]===73
 check(v.getUint16(2,le)===42,'不支持 BigTIFF。','BigTIFF is unsupported.')
 let offset=v.getUint32(4,le)
 const used=new Set()
 while(offset){
   check(!used.has(offset)&&used.size<100&&offset+2<=v.byteLength,'TIFF 页码异常或页数超过 100。','Invalid TIFF chain or more than 100 planes.')
   used.add(offset)
   const tags=v.getUint16(offset,le)
   check(tags>0&&tags<2050&&offset+6+tags*12<=v.byteLength,'TIFF 索引异常。','Invalid TIFF directory.')
   for(let i=0;i<tags;i++){
     const p=offset+2+i*12,tag=v.getUint16(p,le),n=v.getUint32(p+4,le)
     check(n<=bytes.length*2,'TIFF 标记长度异常。','Invalid TIFF field size.')
     check(![330,34665,34853].includes(tag)||v.getUint32(p+8,le)!==offset,'TIFF 子页循环。','Circular TIFF directory.')
   }
   offset=v.getUint32(offset+2+12*tags,le)
 }
 return used.size
}
export function fromPixels({width,height,depth,data,channels,kind='png',sourcePolarity='BlackIsZero',page=0,pages=1}){
 limits(width,height)
 check([8,16].includes(depth)&&[1,2,3,4].includes(channels)&&data?.length===width*height*channels,'支持 8/16 位灰度或 RGB 图。请将索引色图另存为无损灰度图。','Use 8/16-bit grayscale or RGB. Convert indexed colours to lossless grayscale.')
 const max=2**depth-1
 const gray=new Float32Array(width*height)
 const alpha=channels===2||channels===4
 let low=Infinity,high=-Infinity
 for(let i=0,j=0;i<gray.length;i++,j+=channels){
    if(alpha&&data[j+channels-1]!==max)throw Error(t('图像包含透明像素，无法确定原始信号。请使用不透明原图。','Transparent pixels are ambiguous. Supply the original opaque image.'))
    const v=channels<=2?data[j]:data[j]===data[j+1]&&data[j+1]===data[j+2]?data[j]:(2126*data[j]+7152*data[j+1]+722*data[j+2])/10000
    if(!finite(v)||v<0||v>max)throw Error('Invalid signal')
    gray[i]=v;if(v<low)low=v;if(v>high)high=v
 }
 const bits=depth===16?Uint8Array.from(data,x=>Math.round(x/257)):new Uint8Array(data)
 const preview=encodePng({width,height,channels,depth:8,data:bits})
 return {width,height,depth,channels,max,kind,page,pages,gray,preview,sourcePolarity,low,high}
}
export async function decodeSource(bytes,page=0){
 check(bytes?.length>24&&bytes.length<=80000000,'请选择完整的文件，大小不超过 80 MB。','Use an intact image up to 80 MB.')
 let result
 if(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71){
    const header=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
    limits(header.getUint32(16),header.getUint32(20))
    const im=decodePng(bytes,{checkCrc:true})
    check(!im.palette&&!im.transparency&&!im.numberOfFrames,'请用不透明的灰度或 RGB 单帧 PNG。','Use a single-frame, opaque grayscale or RGB PNG.')
    result=fromPixels({...im,kind:'png'})
 }else if(bytes[0]===bytes[1]&&[73,77].includes(bytes[0])){
    const count=scanIFD(bytes)
    check(Number.isSafeInteger(page)&&page>=0&&page<count,'页码超出范围。','Plane number is out of range.')
    const info=decodeTiff(bytes,{ignoreImageData:true,pages:[page]})[0]
    limits(info.width,info.height)
    check([8,16].includes(info.bitsPerSample)&&[0,1,2].includes(info.type)&&info.sampleFormat===1&&(!info.orientation||info.orientation===1)&&[1,3,4].includes(info.samplesPerPixel)&&info.samplesPerPixel=== (info.type===2?(info.alpha?4:3):1),'仅支持左上定向、无符号 8/16 位灰度或 RGB TIFF。','Use top-left oriented, unsigned 8/16-bit gray or RGB TIFF.')
    const f=decodeTiff(bytes,{pages:[page]})[0]
    result=fromPixels({width:f.width,height:f.height,depth:f.bitsPerSample,channels:f.samplesPerPixel,data:f.data,kind:'tiff',page,pages:count,sourcePolarity:f.type===0?'WhiteIsZero':f.type===2?'RGB':'BlackIsZero'})
 }else if(bytes[0]===255&&bytes[1]===216&&typeof createImageBitmap==='function'){
    const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}),{imageOrientation:'from-image'})
    try{
      limits(bitmap.width,bitmap.height)
      const c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height
      const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0)
      result=fromPixels({width:c.width,height:c.height,depth:8,channels:4,data:ctx.getImageData(0,0,c.width,c.height).data,kind:'jpeg',sourcePolarity:'RGB'})
    }finally{bitmap.close()}
 }else throw Error(t('请选择 TIFF、PNG 或 JPEG 原始图。','Use a TIFF, PNG or JPEG source.'))
 result.hash=await sha(bytes)
 return result
}
export function testImage(){
 // A deliberately geometric calibration target, not a biological image.
 const width=960,height=360,pixels=new Uint16Array(width*height)
 pixels.fill(57344)
 function bar(x,y,w,h,value){
    for(let i=0;i<h;i++)for(let j=0;j<w;j++)pixels[(y+i)*width+(x+j)]=value
 }
 for(let i=0;i<9;i++){
   const x=80+100*i
   if(i===0){for(const y of [42,77,119,163,219,278,319])bar(x-29,y-4,58,8,20600);continue}
   const v=[18000,20500,22800,19700,34800,31800,35500,32900][i-1]
   bar(x-29,112,58,14,v);bar(x-29,270,58,16,23000+i%3*950)
   if(i===4||i===7)bar(x-29,185,58,6,47300)
 }
 return encodePng({data:pixels,width,height,depth:16,channels:1})
}
function smooth(values,r){
 const a=new Float64Array(values.length+1)
 for(let i=0;i<values.length;i++)a[i+1]=a[i]+values[i]
 return Float64Array.from(values,(_,i)=>{const l=Math.max(0,i-r),u=Math.min(i+r+1,values.length);return (a[u]-a[l])/(u-l)})
}
function ranges(f,limit,minWidth){
 const output=[]
 for(let i=0;i<f.length;i++){
    if(f[i]<=limit)continue
    const start=i
    while(i+1<f.length&&f[i+1]>limit)i++
    const end=i+1,w=end-start
    if(w>=minWidth){
       let weight=0,c=0,peak=0
       for(let j=start;j<end;j++){weight+=f[j]-limit;c+=(f[j]-limit)*(j+.5);peak=Math.max(peak,f[j])}
       output.push({center:c/weight,width:w,start,end,score:weight,peak})
    }
 }
 return output
}
export function profiles(im,mode,lane){
 const {width:w,height:h,gray,max}=im
 const left=lane?lane.x:0,right=lane?lane.x+lane.w:w
 const rows=new Float64Array(h),cols=new Float64Array(w)
 const sample=[];for(let i=0;i<gray.length;i+=Math.max(1,Math.ceil(gray.length/40000)))sample.push(gray[i])
 const med=median(sample),mad=median(sample.map(x=>Math.abs(x-med))),sgn=mode==='light'?1:-1
 for(let y=0;y<h;y++){
   let sum=0
   for(let x=left;x<right;x++){
     const v=(gray[y*w+x]-med)*sgn
     if(!lane){const signal=Math.max(0,v-1.8*mad);cols[x]+=signal*signal/h}
     sum+=v
   }
   rows[y]=sum/(right-left)
 }
 return {rows:smooth(rows,Math.max(1,Math.round(h/450))),cols:smooth(cols,Math.max(1,Math.round(w/390))),med,mad,max}
}
export function estimateMode(im){
 const sample=[]
 for(let i=0;i<im.gray.length;i+=Math.max(1,Math.floor(im.gray.length/10000)))sample.push(im.gray[i])
 return median(sample)>(im.low+im.high)/2?'dark':'light'
}
export function edges(im,mode,sensitivity=.23){
 const {rows,cols,mad}=profiles(im,mode)
 const floor=quant(sorted(cols),.15),reference=quant(sorted(cols),.9)
 const threshold=floor+(reference-floor)*sensitivity
 const bands=ranges(rows,Math.max(mad*.65,quant(sorted(rows),.99)*sensitivity,1e-8),Math.max(2,Math.round(im.height/450)))
    .sort((a,b)=>b.score-a.score).slice(0,12).sort((a,b)=>a.center-b.center)
 const lanes=ranges(cols,Math.max(threshold,1e-8),Math.max(4,im.width/250))
    .sort((a,b)=>b.score-a.score).slice(0,48).sort((a,b)=>a.center-b.center)
 return {lanes,bands}
}
export const initialLane=(x,w,i,width)=>({x:clamp(Math.round(x),0,width-w),w,name:'S'+String(i+1).padStart(2,'0'),role:'sample',group:'',unit:'',note:''})
export function evenly(im,count,fill=.72){
 count=clamp(Math.floor(count),1,Math.min(48,Math.floor(im.width/4)))
 const spacing=im.width/count,w=Math.max(3,Math.floor(spacing*fill))
 return Array.from({length:count},(_,i)=>initialLane(spacing*(i+.5)-w/2,w,i,im.width))
}
export const rowBand=(y,h,i,H)=>({y:clamp(Math.round(y),0,H-h),h,name:'Band '+(i+1),role:'target',offsets:{}})
export function guess(im,mode=estimateMode(im),sensitivity=.23){
 const found=edges(im,mode,sensitivity)
 const lanes=found.lanes.map((a,i)=>{
   const limit=Math.min(i?a.center-found.lanes[i-1].center:im.width,i+1<found.lanes.length?found.lanes[i+1].center-a.center:im.width)
   const w=clamp(Math.round(Math.min(limit*.9,a.width*1.12)),3,im.width)
   return initialLane(a.center-w/2,w,i,im.width)
 })
 const rows=found.bands.map((a,i)=>{
    const h=clamp(Math.round(a.width*1.2+2),3,im.height)
    return rowBand(a.center-h/2,h,i,im.height)
 })
 return {lanes,rows,mode}
}
export function initial(im,demo=false){
 const g=guess(im),W=im.width,H=im.height
 const settings={version:1,demo,hash:im.hash,page:im.page,width:W,height:H,mode:g.mode,sensitivity:.23,lanes:g.lanes,rows:g.rows,
    markers:[],unit:'kDa',panel:'Fig. 1a',exposure:'',reference:'',notes:'',method:'median',gap:3,depth:Math.max(4,Math.round(H*.024)),bit:im.depth,
    reviewer:'',flags:{reviewed:false,linear:false,same:false,complete:false},audit:[]}
 if(demo){
   settings.lanes[0].role='marker';settings.lanes[0].name='M'
   settings.lanes.slice(1).forEach((a,i)=>{a.group=i<4?'A':'B';a.unit='U'+(i+1);a.name='S'+(i+1)})
   settings.rows=[rowBand(108,22,0,H),rowBand(266,24,1,H)]
   settings.rows[0].name='Test';settings.rows[1].name='Ref.';settings.rows[1].role='reference'
   settings.markers=[42,77,119,163,219,278,319].map((y,i)=>({y,value:[150,100,75,50,37,25,15][i]}))
   settings.panel='DEMO a';settings.exposure='Synthetic 16-bit intensity standard';settings.reference='Geometric test pattern'
 }
 return settings
}
export function rect(p,i,j){
 const lane=p.lanes[i],row=p.rows[j]
 return {x:lane.x,y:clamp(row.y+(row.offsets?.[i]||0),0,p.height-row.h),w:lane.w,h:row.h}
}
export const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h
const inRange=(x,lo,hi)=>Number.isInteger(x)&&x>=lo&&x<=hi
const sane=s=>typeof s==='string'&&s.length<=1200
export function validate(p,im){
 const bad=t('标注文件与图像不兼容，或包含越界坐标。','Project/image mismatch or invalid coordinates.')
 const insist=ok=>{if(!ok)throw Error(bad)}
 insist(p&&p.version===1&&p.hash===im.hash&&p.page===im.page&&p.width===im.width&&p.height===im.height&&typeof p.demo==='boolean')
 insist(['dark','light'].includes(p.mode)&&['median','mean'].includes(p.method)&&['kDa','bp','kb','Da'].includes(p.unit))
 insist(inRange(p.bit,1,im.depth)&&inRange(p.depth,1,512)&&inRange(p.gap,0,512)&&finite(p.sensitivity)&&p.sensitivity>=.01&&p.sensitivity<=.99)
 insist(Array.isArray(p.lanes)&&p.lanes.length<=48&&Array.isArray(p.rows)&&p.rows.length<=24&&Array.isArray(p.markers)&&p.markers.length<=32)
 for(const l of p.lanes)insist(['sample','marker','excluded'].includes(l.role)&&inRange(l.x,0,im.width-3)&&inRange(l.w,3,im.width-l.x)&&[l.name,l.group,l.note,l.unit].every(sane))
 for(const b of p.rows)insist(inRange(b.y,0,im.height-3)&&inRange(b.h,3,im.height-b.y)&&sane(b.name)&&['target','reference','ignore'].includes(b.role)&&b.offsets&&Object.keys(b.offsets).every(j=>/^\d+$/.test(j)&&+j<p.lanes.length&&inRange(b.y+b.offsets[j],0,im.height-b.h)))
 for(const m of p.markers)insist(inRange(m.y,0,im.height-1)&&finite(m.value)&&m.value>0&&m.value<=1e9)
 insist([p.panel,p.exposure,p.reference,p.reviewer,p.notes].every(sane)&&p.flags&&['reviewed','linear','same','complete'].every(k=>typeof p.flags[k]==='boolean')&&Array.isArray(p.audit)&&p.audit.length<=4000)
 insist(p.rows.filter(r=>r.role==='reference').length<2)
 insist(p.audit.every(e=>e&&sane(e.at)&&sane(e.action)&&e.detail&&typeof e.detail==='object'&&!Array.isArray(e.detail)))
 return p
}

function intensity(im,p,r,blocked){
 const {width,height,gray}=im,ceil=2**p.bit-1
 let sum=0,n=r.w*r.h,clip=0,invalid=0
 const bg=[]
 for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++){
    const z=gray[y*width+x];sum+=z
    if(z>ceil)invalid++
    if(p.mode==='dark'?z<=0:z>=ceil)clip++
 }
 const samples=[0,0]
 for(let side=0;side<2;side++){
   const y0=side?r.y+r.h+p.gap:r.y-p.gap-p.depth
   for(let y=Math.max(0,y0);y<Math.min(height,y0+p.depth);y++){
      const neighbours=blocked.filter(b=>b.y<=y&&b.y+b.h>y&&b.x<r.x+r.w&&b.x+b.w>r.x)
      for(let x=r.x;x<r.x+r.w;x++){
        if(neighbours.some(b=>b.x<=x&&b.x+b.w>x))continue
        bg.push(gray[y*width+x]);samples[side]++
      }
   }
 }
 const background=bg.length?(p.method==='median'?median(bg):average(bg)):null
 const rawMean=sum/n,net=background===null?null:(p.mode==='dark'?-1:1)*(sum-n*background)
 const flags=[]
 if(samples.includes(0))flags.push('one_side')
 if(bg.length<Math.max(6,Math.floor(n*.15)))flags.push('low_background')
 if(clip>0)flags.push('saturation')
 if(invalid>0||im.high>ceil)flags.push('range')
 if(!(net>0))flags.push('nonpositive')
 if(blocked.some(a=>a!==r&&overlap(a,r)))flags.push('overlap')
 return {area:n,raw_sum:sum,mean:rawMean,background,bg_pixels:bg.length,net,clipped_pixels:clip,clipped_fraction:clip/n,flags}
}
function spectrum(p){
 const x=[...p.markers].sort((a,b)=>a.y-b.y)
 if(x.length<2||x.some((m,i)=>i&&(!(x[i-1].value>m.value)||x[i-1].y===m.y)))return null
 return y=>{
    const i=x.findIndex(m=>m.y>=y)
    if(i===0&&x[0].y===y)return x[0].value
    if(i<1)return null
    const a=x[i-1],b=x[i]
    return Math.exp(Math.log(a.value)+(y-a.y)/(b.y-a.y)*Math.log(b.value/a.value))
 }
}
const uniq=a=>Array.from(new Set(a))
export function measure(im,p){
 validate(p,im)
 const boxes=p.lanes.map((l,i)=>p.rows.map((_,j)=>rect(p,i,j)))
 const checkList=[],sp=spectrum(p),warn=(flag)=>{if(!checkList.includes(flag))checkList.push(flag)}
 const all=boxes.flat(),large=all.reduce((n,x)=>n+x.w*x.h,0)>Math.max(im.width*im.height*6,16000000)
 check(!large,'标注区域重叠过多，请先减少选区。','Excessive overlapping area. Remove overlapping regions.')
 if(im.kind==='jpeg')warn('lossy')
 if(im.channels>2)warn('rgb')
 if(!p.lanes.some(l=>l.role==='marker'))warn('ladder')
 if(!sp)warn('markers')
 if(!p.reference.trim()||!p.exposure.trim()||!p.panel.trim())warn('metadata')
 if(!p.flags.complete)warn('uncropped')
 if(!p.lanes.some(l=>l.role==='sample')||!p.rows.some(r=>r.role==='target'))warn('empty')
 if(p.lanes.some(l=>l.role==='excluded'&&!l.note.trim()))warn('exclusion')
 if(!p.reviewer.trim()||!p.flags.reviewed)warn('review')
 if(!p.flags.linear)warn('linear')
 if(uniq(p.lanes.map(l=>l.name.trim())).length!==p.lanes.length||p.lanes.some(l=>!l.name.trim())||uniq(p.rows.map(l=>l.name.trim())).length!==p.rows.length||p.rows.some(l=>!l.name.trim()))warn('names')
 if(p.lanes.some((l,i)=>i>0&&p.lanes[i-1].x+p.lanes[i-1].w>l.x))warn('lane_overlap')
 const ref=p.rows.findIndex(r=>r.role==='reference')
 if(ref!==-1&&!p.flags.same)warn('same')
 if(p.lanes.filter(l=>l.role==='sample').some(l=>!l.group.trim()||!l.unit.trim()))warn('replicate')
 const units=new Map()
 for(const l of p.lanes)if(l.role==='sample'&&l.unit.trim()){
   if(units.has(l.unit.trim())&&units.get(l.unit.trim())!==l.group.trim())warn('mixed')
   units.set(l.unit.trim(),l.group.trim())
 }
 const data=[],grouped=[]
 const approve=['review','linear','names','lane_overlap','empty','mixed','same','lossy'].every(x=>!checkList.includes(x))
 const strict=['saturation','overlap','low_background','nonpositive','range']
 const ok=d=>d&&!d.flags.some(x=>strict.includes(x))
 for(const [i,l] of p.lanes.entries()){
    if(l.role!=='sample')continue
    const rows=p.rows.map((b,j)=>{
       const r=boxes[i][j]
       if(b.role==='ignore')return null
       const m=intensity(im,p,r,all)
       for(const code of m.flags)warn(code)
       const pos=r.y+r.h/2
       return {lane:i+1,sample:l.name,group:l.group,unit_id:l.unit,row:j+1,label:b.name,role:b.role,...r,
         marker_estimate:sp?.(pos)??null,marker_unit:p.unit,...m,ratio:null,accepted:false}
    })
    for(const r of rows.filter(Boolean)){
       if(r.role==='target'){
          if(ref!==-1&&!ok(rows[ref]))r.flags.push('invalid_control')
          r.accepted=!!(approve&&ok(r)&&(ref===-1||ok(rows[ref])))
          if(ref!==-1&&r.accepted)r.ratio=r.net/rows[ref].net
       }
       data.push(r)
    }
 }
 for(const [j,b] of p.rows.entries()){
    if(b.role!=='target')continue
    const valid=data.filter(d=>d.row===j+1&&d.accepted&&d.group.trim()&&d.unit_id.trim())
    for(const group of uniq(valid.map(x=>x.group.trim()))){
       const x=valid.filter(d=>d.group.trim()===group)
       const points=uniq(x.map(r=>r.unit_id.trim())).map(unit=>{
         const replicates=x.filter(d=>d.unit_id.trim()===unit)
         return {unit,value:average(replicates.map(r=>ref<0?r.net:r.ratio)),technical:replicates.length}
       })
       const mu=average(points.map(q=>q.value)),sd=points.length>1?Math.sqrt(sum(points.map(q=>(q.value-mu)**2))/(points.length-1)):null
       grouped.push({row:j+1,label:b.name,group,n:points.length,technical:x.length,mean:mu,sd,measure:ref<0?'net':'target/reference',points})
    }
 }
 return {data,grouped,checkList,ref,approved:approve,boxes}
}
export function imagejROI(box,plane=0){
 check([box.x,box.y,box.w,box.h].every(x=>inRange(x,0,32767))&&box.x+box.w<=32767&&box.y+box.h<=32767,'ROI 坐标越界。','ROI out of range.')
 const b=new Uint8Array(64),v=new DataView(b.buffer)
 b.set([73,111,117,116]);v.setUint16(4,227);b[6]=1
 ;[box.y,box.x,box.y+box.h,box.x+box.w].forEach((x,i)=>v.setUint16(8+i*2,x))
 if(plane>0)v.setUint32(56,plane)
 return b
}
export function shift(p,ix,j,dx,dy,tool){
 const l=p.lanes[ix],b=p.rows[j]
 if(tool==='nudge'){
    b.offsets[ix]=clamp((b.offsets[ix]||0)+dy,-b.y,p.height-b.h-b.y)
 }else if(tool==='width'){
    const old=l.w,w=clamp(l.w+dx,3,p.width-l.x)
    l.w=w
 }else if(tool==='height'){
    const back=Math.max(0,...Object.values(b.offsets));b.h=clamp(b.h+dy,3,p.height-b.y-back)
 }else{
    if(tool!=='row'&&l)l.x=clamp(l.x+dx,0,p.width-l.w)
    if(tool!=='lane'&&b){
       const offsets=Object.values(b.offsets)
       b.y=clamp(b.y+dy,-Math.min(0,...offsets),p.height-b.h-Math.max(0,...offsets))
    }
 }
}
export function reorder(p){
 const order=p.lanes.map((l,i)=>i).sort((x,y)=>p.lanes[x].x-p.lanes[y].x)
 p.lanes=order.map(k=>p.lanes[k])
 for(const b of p.rows)b.offsets=Object.fromEntries(order.flatMap((i,j)=>b.offsets[i]?[[j,b.offsets[i]]]:[]))
}
export function unreview(p){
 p.flags.reviewed=false
}
export function log(p,action,detail={}){
 if(p.audit.length>=3999)p.audit=p.audit.slice(-3998)
 p.audit.push({at:new Date().toISOString(),action,detail})
}
