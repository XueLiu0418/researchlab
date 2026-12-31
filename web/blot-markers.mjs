import {profiles,clamp} from './blot-core.mjs?v=6c2d9b324fe704'
import {t,n,field,select,h,csv} from './labkit.mjs?v=6c2d9b324fe704'
const quant=(a,p)=>{const z=Array.from(a).sort((x,y)=>x-y);return z[Math.floor((z.length-1)*p)]}
export function detectPeaks(im,lane,mode,sensitivity=.22){
 if(!lane||lane.x<0||lane.w<=1||lane.x+lane.w>im.width)throw Error(t('请在泳道表中先指定标尺泳道。','First assign a marker lane in the lane table.'))
 const {rows}=profiles(im,mode,lane),h=rows.length
 const med=quant(rows,.5),delta=quant(rows.map(x=>Math.abs(x-med)),.5)*1.4826
 const baseline=quant(rows,.3),high=quant(rows,.995),upper=Math.max(...rows)
 const cutoff=baseline+Math.max(2.7*delta,(Math.max(high,.3*upper)-baseline)*sensitivity,1e-8)
 const peaks=[]
 for(let ix=0;ix<h;ix++){
   if(rows[ix]<=cutoff)continue
   const start=ix
   let v=0,area=0,peak=-Infinity
   while(ix<h&&rows[ix]>cutoff){
      const m=rows[ix]-cutoff
      v+=(ix+.5)*m;area+=m;peak=Math.max(peak,rows[ix]);ix++
   }
   const width=ix-start
   if(width<2||width>Math.max(6,h*.15)||!(area>0))continue
   peaks.push({y:clamp(Math.round(v/area),0,h-1),width,peak:peak-baseline,area})
 }
 return peaks.sort((x,y)=>y.area-x.area).slice(0,32).sort((x,y)=>x.y-y.y)
}
export function parseMarks(yText,valText,H){
 const parse=s=>s.trim().split(/[\s,，;；、]+/).filter(Boolean).map(Number)
 const y=parse(yText),value=parse(valText)
 if(!y.length||y.length!==value.length||y.length>32)throw Error(t('位置数必须与标尺数值一一对应。最多 32 对。','Provide one value per position, up to 32 markers.'))
 if(!y.every((v,i)=>Number.isSafeInteger(v)&&v>=0&&v<H&&(!i||y[i-1]<v)))throw Error(t('按从上到下顺序输入不重复的像素位置。','Enter increasing, distinct pixel positions from top to bottom.'))
 if(!value.every((v,i)=>Number.isFinite(v)&&v>0&&v<=1e9&&(!i||value[i-1]>v)))throw Error(t('输入标尺的实测数值，从上到下递减。','Enter the known marker sizes in decreasing order.'))
 return y.map((v,i)=>({y:v,value:value[i]}))
}
export function markerControls(a){
 const p=a.p,markers=p.lanes.flatMap((l,i)=>l.role==='marker'?[[i,(i+1)+' · '+l.name]]:[])
 return `<div class="bt-peak"><h3>${t('标尺峰定位','Marker peaks')}</h3>
 ${markers.length?select('peakLane',t('实测标尺泳道','Observed marker lane'),markers,markers[0][0]):'<p class="lx-note">'+t('请先在下方泳道表把实际泳道设为标尺。','Mark the actual ladder in the lane table below.')+'</p>'}
 <div class="lx-controls"><button data-act="peakDetect" ${markers.length?'':'disabled'}>${t('识别标尺峰','Find marker peaks')}</button></div>
 ${field('peakY',t('从上到下的位置 · px','Top-to-bottom positions · px'),p.markers.map(m=>m.y).join(', '),'autocomplete="off"')}
 ${field('peakValue',t('实测标尺数值','Known sizes')+' · '+p.unit,p.markers.map(m=>m.value).join(', '),'autocomplete="off"')}
 <p class="lx-note" role="status" data-peakmsg>${t('逗号分隔。核实漏检和多检后，按相同顺序填写已知数值。仅使用相邻实测点内插。','Separate entries with commas. Check for missed or extra peaks. Assign known sizes in order. Only interpolation is used.')}</p>
 <button data-act="markerApply">${t('应用这组实测点','Apply measured positions')}</button></div>`
}
export function auditDelta(before,after){
 const out=[]
 const scan=(a,b,key)=>{
   if(Object.is(a,b)||key==='audit')return
   if(a!==null&&b!==null&&typeof a==='object'&&typeof b==='object'){
      for(const k of new Set([...Object.keys(a),...Object.keys(b)]))scan(a[k],b[k],key?key+'.'+k:k)
   }else out.push({key,before:a??null,after:b??null})
 }
 scan(before,after,'');return out
}
export function auditTable(p){
 return csv(p.audit.flatMap(entry=>{
   const delta=Array.isArray(entry?.detail?.changed)?entry.detail.changed:[]
   return (delta.length?delta:[{key:'',before:null,after:null}]).map(q=>({timestamp:entry?.at||'',action:entry?.action||'',field:q?.key||'',before:JSON.stringify(q?.before),after:JSON.stringify(q?.after)}))
 }))
}
