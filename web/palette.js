/* User-controlled figure colours. The original trace arrays are never mutated. */
(()=>{
const themes=[
 ['原始配色','Original','316D97,BB593A,268375,875C94,AA7927,657286'],
 ['靛蓝与陶红','Indigo & clay','394FC0,B04D37,76569D,B47B28,426C8E,515972'],
 ['海岸','Coastal','25617E,D86E41,20887D,70568C,BB9029,597EAB'],
 ['矿石','Mineral','2F4F7D,AB545C,008074,9A7435,8C66B1,5C8294'],
 ['色觉友好','Okabe–Ito','0072B2,D55E00,009E73,CC79A7,E69F00,56B4E9'],
 ['墨阶','Graphite','1D2935,627A90,526257,969594,363F66,739298']
];
const key='rl-full-figure-palette';
let active='';
try{const v=localStorage.getItem(key);if(/^[0-9a-f]{6}(,[0-9a-f]{6}){5}$/i.test(v))active=v}catch{}
const palette=v=>v?v.split(',').map(h=>'#'+h):[];
const asRGB=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function apply(data,layout,selected=active){
  if(!selected)return [data,layout];
  const colors=palette(selected),index=new Map(),groups=new Map();
  const stops=[[0,colors[0]],[.5,'#fafaf8'],[1,colors[1]]];
  function tint(value){
    if(typeof value!=='string')return value;
    let rgb,alpha=null;
    if(/^#[\da-f]{6}$/i.test(value))rgb=asRGB(value);
    else if(/^rgba?\(/i.test(value)){
        const nums=value.match(/\d*\.?\d+/g);if(!nums||nums.length<3)return value;
        rgb=nums.slice(0,3).map(Number);alpha=nums[3]
    }else return value;
    if(Math.max(...rgb)-Math.min(...rgb)<24)return value;
    const code=rgb.join(',');if(!index.has(code))index.set(code,index.size%colors.length);
    const col=colors[index.get(code)];
    return alpha?'rgba('+asRGB(col).join(',')+','+alpha+')':col
  }
  const recolor=v=>Array.isArray(v)?v.map(x=>tint(x)):tint(v);
  function spec(v){if(!v)return v;const r={...v};if(v.color)r.color=recolor(v.color);if(v.line)r.line=spec(v.line);return r}
  const traces=data.map((t,i)=>{
    const a={...t};
    for(const k of ['line','marker','error_x','error_y'])if(t[k])a[k]=spec(t[k]);
    if(t.color)a.color=recolor(t.color);
    if(t.fillcolor)a.fillcolor=tint(t.fillcolor);
    if(t.type==='box'||t.type==='violin'){a.line={...a.line,color:a.line?.color||colors[i%6]}}
    if(t.type==='heatmap'||t.type==='contour'||t.colorscale||t.marker?.colorscale){
       const c=t.marker?.colorscale?t.marker:t;
       const scheme=(c.zmin<0||c.cmin<0||c.zmid===0||c.cmid===0||t.type==='heatmap')?stops:[[0,'#f5f7fa'],[1,colors[0]]];
       if(c===t)a.colorscale=scheme;else a.marker.colorscale=scheme;
    }
    return a
  });
  return [traces,{...layout,colorway:colors,shapes:layout.shapes?.map(x=>({...x,line:spec(x.line),fillcolor:tint(x.fillcolor)}))}]
}
function set(v){
   active=v;try{localStorage.setItem(key,v)}catch{}
   document.querySelectorAll('.rl-color-open').forEach(el=>el.style.setProperty('--dot',palette(active)[0]||'#356898'));
   document.dispatchEvent(new CustomEvent('lab-palette'))
}
function open(){
 const en=document.documentElement.lang==='en';
 const d=document.createElement('dialog');d.className='palette-box';d.setAttribute('translate','no');
 const label=(zh,us)=>en?us:zh;
 d.innerHTML=`<div class="line"><h2>${label('图表配色','Figure colours')}</h2><button data-x aria-label="Close">×</button></div><p>${label('选择整套配色，或点击下方六个色块单独调整。','Choose a preset or change each of the six colours.')}</p>
 ${themes.map(([zh,name,v],i)=>`<button type="button" class="theme-row" data-theme="${i}">${label(zh,name)}<i>${palette(v).map(c=>`<b style="background:${c}"></b>`).join('')}</i></button>`).join('')}
 <div class="color-slots">${Array.from({length:6},(_,n)=>`<label><input type="color" aria-label="${n+1}"><output></output></label>`).join('')}</div>
 <small>${label('适用于工作台交互图、主分析论文图、临床多模型图和 Meta 图包。原图、医学影像与特殊色标保持独立。','Applies to interactive charts and supported paper exports. Source images and specialized scales keep their own colours.')}</small>
 <div class="line space"><button data-reset>${label('恢复默认','Reset')}</button><button class="main" data-save>${label('应用并保存','Apply colours')}</button></div>`;
 document.body.append(d);
 const inputs=Array.from(d.querySelectorAll('input'));let plain=false;
 const sync=()=>{inputs.forEach(x=>x.nextElementSibling.textContent=x.value.toUpperCase())};
 function update(v){
  plain=!v;palette(v||themes[0][2]).forEach((col,i)=>inputs[i].value=col);sync()
 }
 update(active);
 inputs.forEach(x=>x.oninput=()=>{plain=false;sync()});
 d.querySelectorAll('[data-theme]').forEach(b=>b.onclick=()=>{const i=+b.dataset.theme;update(i?themes[i][2]:'');d.querySelectorAll('[data-theme]').forEach(t=>t.classList.toggle('chosen',t===b))});
 d.querySelector('[data-x]').onclick=()=>d.close();d.onclose=()=>d.remove();
 d.querySelector('[data-reset]').onclick=()=>{set('');d.close()};
 d.querySelector('[data-save]').onclick=()=>{set(plain?'':inputs.map(x=>x.value.slice(1)).join(','));d.close()};d.showModal()
}
window.FigTheme={apply,open,get value(){return active},get query(){return active?'?palette='+encodeURIComponent(active):''}};
document.querySelector('#figureStyle')?.addEventListener('click',open);
})();
