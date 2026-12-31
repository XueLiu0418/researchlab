import {gelRead} from './research-reading.mjs?v=177c2bbdd63b0f'
// Local-only image annotation. No image or survey file is sent to the server.
const STATUS=['待复核','检出','未检出','不确定'], ROLES=['样本','参照','对照']
const limit=(v,a,b)=>Math.min(b,Math.max(a,v))
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length
const quantile=(a,q)=>{const v=[...a].sort((a,b)=>a-b);return v[Math.floor(q*(v.length-1))]}
const err=s=>{throw Error(s)}
const trim=s=>String(s??'').trim()
const validName=s=>typeof s==='string'&&s===trim(s)&&s.length>0&&s.length<=80&&!/[\r\n\t]/.test(s)
const inside=(a,b)=>a.x>=b.x&&a.y>=b.y&&a.x+a.w<=b.x+b.w&&a.y+a.h<=b.y+b.h
const hits=(p,r)=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h
const rect=r=>({x:r.x,y:r.y,w:r.w,h:r.h})
const bounds=(w,h)=>({x:0,y:0,w,h})
const goodBox=(b,p)=>b&&['x','y','w','h'].every(k=>Number.isInteger(b[k]))&&b.w>=3&&b.h>=3&&inside(b,p)
const nextLabel=(prefix,items)=>{let i=1;while(items.some(x=>x.label===prefix+String(i).padStart(2,'0')))i++;return prefix+String(i).padStart(2,'0')}
const validCount=(v,w)=>v>=1&&v<=w
const sample=l=>l.role===ROLES[0]
const decided=l=>sample(l)&&STATUS.slice(1,3).includes(l.status)
const band=(r,label,auto=false)=>({...rect(r),label,auto})
const lane=(r,label,role=ROLES[0])=>({...rect(r),label,role,bands:[],status:STATUS[0],note:''})
const translated=(b,dx,dy)=>({...b,x:b.x+dx,y:b.y+dy})
const syntheticName='合成教学胶图'
let memory=null

export function validateProject(p){
  if(!p||p.format!=='ResearchLab-gel-v1'||!['light','dark'].includes(p.mode)||!Array.isArray(p.lanes)||p.lanes.length>150||
     !Number.isInteger(p.w)||!Number.isInteger(p.h)||p.w<10||p.h<10||p.w*p.h>16000000||Math.max(p.w,p.h)>10000)
     err('项目格式或尺寸不合要求，请选择由本工具保存的 JSON。')
  let total=0
  const seen=new Set()
  const lanes=p.lanes.map(l=>{
    if(!goodBox(l,bounds(p.w,p.h))||!validName(l.label)||seen.has(l.label)||!ROLES.includes(l.role)||
       !STATUS.includes(l.status)||!Array.isArray(l.bands)||l.bands.length>100||typeof l.note!=='string'||l.note.length>200)
       err('泳道编号重复，或坐标、角色、复核值无效。')
    seen.add(l.label);total+=l.w*l.h
    const names=new Set()
    const bands=l.bands.map(b=>{
      if(!goodBox(b,l)||!validName(b.label)||names.has(b.label)||typeof b.auto!=='boolean')err('条带编号重复或条带超出泳道。')
      names.add(b.label);total+=b.w*b.h
      return band(b,b.label,b.auto)
    })
    return {...lane(l,l.label,l.role),status:l.status,bands,note:l.note}
  })
  if(total>70000000)err('重叠选区过多，请缩小或拆分项目。')
  return {format:p.format,w:p.w,h:p.h,mode:p.mode,lanes}
}

export function rowProfile(gray,width,box,mode){
  const out=new Float64Array(box.h)
  for(let v=0;v<box.h;v++){
    const start=width*(box.y+v)+box.x
    let sum=0
    for(let i=start;i<start+box.w;i++)sum+=gray[i]
    out[v]=mode==='dark'?255-sum/box.w:sum/box.w
  }
  return out
}

export function peaks(profile,box,contrast=24){
  const a=Array.from(profile), n=a.length
  if(n<6)return []
  const radius=limit(Math.round(n/220),1,6)
  const smooth=a.map((_,i)=>avg(a.slice(Math.max(0,i-radius),Math.min(n,i+radius+1))))
  const base=quantile(smooth,.4)
  const threshold=base+Math.max(contrast,3*quantile(smooth.map(v=>Math.abs(v-base)),.5))
  const spans=[]
  for(let i=0;i<n;){
    if(smooth[i]<=threshold){i++;continue}
    let start=i
    while(i<n&&smooth[i]>threshold)i++
    if(i-start<2)continue
    let end=i
    while(start>0&&smooth[start-1]>base+contrast*.42)start--
    while(end<n&&smooth[end]>base+contrast*.42)end++
    if(end-start>=3&&end-start<n*.45){
      const prev=spans.at(-1)
      if(prev&&prev.y+prev.h>=box.y+start)prev.h=box.y+end-prev.y
      else spans.push({x:box.x,y:box.y+start,w:box.w,h:end-start})
    }
    i=end
  }
  return spans
}

export function quantify(gray,width,l,mode){
  const profile=rowProfile(gray,width,l,mode)
  const free=Array.from(profile).filter((_,i)=>!l.bands.some(b=>i+l.y>=b.y&&i+l.y<b.y+b.h))
  const base=free.length?quantile(free,.5):null
  const bands=l.bands.map(b=>{
    const raw=rowProfile(gray,width,b,mode).reduce((s,v)=>s+v*b.w,0)
    const area=b.w*b.h
    return {area,raw,mean:raw/area,background:base,corrected:base==null?null:raw-base*area,relative:(b.y+b.h/2-l.y)/l.h}
  })
  return {profile,bands,base}
}

export function parseSurvey(text){
  const s=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  const sep=s.split('\n')[0].includes('\t')?'\t':','
  const rows=[]
  let row=[],v='',quotes=false,after=false
  for(let i=0;i<=s.length;i++){
    const c=i===s.length?'\n':s[i]
    if(quotes){
      if(c==='"'&&s[i+1]==='"'){v+='"';i++}
      else if(c==='"'){quotes=false;after=true}
      else v+=c
    }else if(c===sep||c==='\n'){
      row.push(v.trim());v='';after=false
      if(c==='\n'){if(row.length>1||row[0])rows.push(row);row=[]}
    }else if(c==='"'&&!v&&!after)quotes=true
    else if(after||c==='"')err('问卷 CSV 引号不成对，请按标准 CSV 格式重新保存。')
    else v+=c
  }
  if(quotes||rows.length<2)err('问卷须有标题行和数据行，请检查引号。')
  const [head,...body]=rows
  if(new Set(head).size!==head.length||head.some(h=>!validName(h))||head.length<2||head.length>300)err('请提供编号和问卷变量，列名应非空且互不重复。')
  if(body.some(r=>r.length!==head.length))err('问卷每行的字段数必须一致。')
  return {head,body}
}

export function joinSurvey(lanes,survey,id=0){
  const out=[['样本编号','判读结果']]
  const ids=new Set(), missing=[]
  const byId=new Map()
  if(survey){
    const add=survey.head.filter((_,i)=>i!==id)
    if(add.some(h=>out[0].includes(h)))err('问卷中有与“样本编号”或“判读结果”重名的列，请更改列名。')
    out[0].push(...add)
    for(const r of survey.body){
      if(!r[id]||byId.has(r[id]))err('问卷编号为空或重复，请确保一人一行并选对编号列。')
      byId.set(r[id],r.filter((_,i)=>i!==id))
    }
  }
  for(const l of lanes){
    if(!sample(l))continue
    if(ids.has(l.label))err('样本编号不能重复。')
    ids.add(l.label)
    if(!decided(l))continue
    if(survey&&!byId.has(l.label)){missing.push(l.label);continue}
    out.push([l.label,l.status,...(byId.get(l.label)||[])])
  }
  return {out,missing,unmatched:[...byId.keys()].filter(k=>!ids.has(k)).length}
}

export function toCSV(rows){
  const fmt=x=>{
    let s=String(x??'')
    if(typeof x==='string'&&/^\s*[=+\-@＝＋－＠]/.test(s))s="'"+s
    return '"'+s.replaceAll('"','""')+'"'
  }
  return '\ufeff'+rows.map(r=>r.map(fmt).join(',')).join('\r\n')+'\r\n'
}

function demo(){
  const w=1040,h=486, base=document.createElement('canvas')
  base.width=w;base.height=h
  const c=base.getContext('2d'), img=c.createImageData(w,h), a=img.data
  let seed=966
  const noise=()=>((seed=seed*16807%2147483647)/2147483647)-.5
  const centers=[[82,121,167,222,286,359,419],[124,287],[179,288],[130,219],[117,284,373],[168,220],[207,283,347],[131,205],[173,287,364]]
  const lanes=[]
  for(let j=0;j<9;j++){
    const l=lane({x:41+j*110,y:48,w:78,h:400},j?'S0'+j:'M',j?'样本':'参照')
    lanes.push(l)
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=limit(Math.round((x-80)/110),0,8), dx=(x-80-j*110)/36
    const window=Math.exp(-Math.pow(Math.abs(dx),6))
    let val=16+noise()*11+noise()*9+4*Math.sin(x*.018+y*.004)+5*(y/h)+window*(8+Math.sin(y*.065)*3)
    if(Math.abs(dx)<1.3){
      const yy=y+Math.sin(dx*1.9+j)*1.8+dx*dx*1.2
      for(const [k,p] of centers[j].entries()){
        const d=yy-p
        if(Math.abs(d)<45)val+=window*(132+58*Math.sin(j*13+k*8))*Math.exp(-d*d/(j===0?28:45))+window*noise()*7
      }
      if(y>24&&y<34&&Math.abs(dx)<.86)val+=18
    }
    const idx=(x+y*w)*4
    a[idx]=a[idx+1]=a[idx+2]=val;a[idx+3]=255
  }
  c.putImageData(img,0,0)
  return {base,project:{format:'ResearchLab-gel-v1',w,h,mode:'light',lanes},name:syntheticName,synthetic:true,uri:base.toDataURL()}
}

const exampleSurvey='样本编号,分组,评分\nS01,A,6\nS02,B,7\nS03,A,4\nS04,A,5\nS05,B,8\nS06,B,9\nS07,A,3\nS08,B,7\n'
function prepare(source){
  const {base}=source, data=base.getContext('2d').getImageData(0,0,base.width,base.height).data
  const gray=new Uint8ClampedArray(data.length/4)
  for(let i=0,j=0;i<gray.length;i++,j+=4)gray[i]=.299*data[j]+.587*data[j+1]+.114*data[j+2]
  return {...source,gray}
}
async function openFile(file,restore){
  if(file.size>(restore?75:24)*1024**2)err('文件太大。原图上限 24 MB，标注项目上限 75 MB。')
  let p,name=file.name,synthetic=false,uri
  if(restore){
    let obj
    try{obj=JSON.parse(await file.text())}catch{err('无法解析 JSON。')}
    p=validateProject(obj)
    name=String(obj.name||'恢复的图像').slice(0,200);synthetic=obj.synthetic===true
    uri=obj.image
    if(typeof uri!=='string'||!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(uri))err('项目缺少有效的嵌入图像。')
  }else{
    if(!['image/png','image/jpeg','image/webp'].includes(file.type))err('仅支持 PNG、JPEG 或 WebP。')
    uri=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('读取失败。'));reader.readAsDataURL(file)})
  }
  const image=new Image();image.src=uri
  try{await image.decode()}catch{err('无法解码图像，请检查格式。')}
  const w=image.naturalWidth,h=image.naturalHeight
  if(!p)p=validateProject({format:'ResearchLab-gel-v1',w,h,mode:'light',lanes:[]})
  if(p.w!==w||p.h!==h)err('图像尺寸与项目记录不符。')
  const base=document.createElement('canvas');base.width=w;base.height=h
  const c=base.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,w,h);c.drawImage(image,0,0)
  return {base,project:p,name,uri,synthetic}
}
function download(name,data,type='text/plain'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}))
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
const fixed=(v,d=2)=>v==null?'':Number(v.toFixed(d))
const bandHead=['泳道编号','泳道类型','人工判读','条带','来源','X','Y','宽','高','像素数','信号均值','背景均值','信号积分','扣背景积分','相对位置','极性','备注']
const formatValue=v=>v==null?'不可估':v.toLocaleString('zh-CN',{maximumFractionDigits:2})

export function mount(main,ctx){
  const {e,ic,warn}=ctx
  if(!memory)memory={src:prepare(demo()),li:1,bi:-1,survey:null,id:0,sname:'',dirty:false}
  const state=memory
  let src=state.src,p=src.project,zoom=1,tool='select',show=true,drag=null,history=[],future=[],measures=[],merged=null
  const laneNow=()=>p.lanes[state.li],bandNow=()=>laneNow()?.bands[state.bi]
  const $=selector=>root.querySelector(selector)
  const btn=(key,text,cls='',extra='')=>'<button type="button" class="'+cls+'" data-g="'+key+'" '+extra+'>'+text+'</button>'
  const select=(opts,selected)=>opts.map((label,i)=>'<option value="'+i+'" '+(i===selected?'selected':'')+'>'+e(label)+'</option>').join('')
  main.innerHTML='<section class="glab"></section>'
  const root=main.firstChild
  root.innerHTML=[
    '<div class="ghead"><div><h1>凝胶标注</h1><a href="#blots" style="display:block;color:var(--rl-blue);font-size:14px;margin:9px 0">胶图定量与投稿</a><small>在浏览器内圈选、量化并复核，原图不会上传。</small></div>',
    '<div class="gline">',btn('demo','教学示例'),btn('restore','打开项目'),btn('open',ic('upload')+'导入原图','main'),'</div></div>',
    '<input hidden type="file" id="g-file" accept="image/jpeg,image/png,image/webp"><input hidden type="file" id="g-load" accept=".json"><input hidden type="file" id="g-q" accept=".csv,.tsv">',
    '<div class="ggrid"><div class="gsheet gstage"><div class="gtools"><div class="gline">',
    btn('select','选择 / 移动'),btn('lane','画泳道'),btn('band','画条带'),btn('find',ic('spark')+'找峰'),btn('findAll','全图找峰'),
    '</div><div class="gline">',btn('undo','撤销'),btn('redo','重做'),'</div></div>',
    '<div class="ginfo" id="g-tip"></div><div class="gview"><canvas id="g-image" aria-label="凝胶图像与标注" tabindex="0"></canvas></div>',
    '<div class="gfoot"><div id="g-name"></div><div class="gline">',
    btn('layer','隐藏标注'),btn('minus','−','','aria-label="缩小"'),btn('fit','100%','','title="恢复适应窗口"'),btn('plus','+','','aria-label="放大"'),
    '</div></div><div id="g-profile"></div></div>',
    '<div class="gsheet gside"><div class="gline gspread"><h3>当前选区</h3>',btn('delete','删除','gdel'),'</div>',
    '<div id="g-inspector"></div>',
    '<details class="gopts"><summary>信号极性与找峰参数</summary><label>带型<select id="g-mode"><option value="light">暗背景 · 亮条带</option><option value="dark">亮背景 · 暗条带</option></select></label>',
    '<label>最小峰高（灰度级）<input type="number" id="g-contrast" value="24" min="1" max="254" step="1"></label><small>只添加尚未覆盖的候选峰。改动条带或极性后需再次复核。</small></details></div></div>',
    '<div class="gsheet gbottom"><div class="ghead"><div><h2>泳道与判读</h2><small id="g-count"></small></div><div class="gline">',
    btn('png','标注 PNG'),btn('bands','条带量化 CSV'),btn('lanes','泳道结果 CSV'),btn('save',ic('down')+'保存项目','main'),'</div></div>',
    '<div class="gscroll" id="g-lanes"></div><div id="g-data"></div></div>',
    '<div class="gsheet gbottom"><div class="ghead"><div><h2>匹配问卷与统计</h2><small>通过去标识化样本编号一对一匹配，仅纳入人工确认的“检出”和“未检出”样本。</small></div><div class="gline">',
    btn('sampleQ','示例问卷'),btn('importQ','导入问卷 CSV / TSV'),'</div></div><div id="g-merge"></div></div>',
    '<details class="gsheet gbottom ghelp"><summary>查看量化方法和使用限制</summary>',
    '<p>请在原图上从泳道起点圈到终点，在泳道内框选条带。选择模式下可拖动选区或右下角调整大小。坐标均以原图左上为原点，X 向右，Y 向下。亮条带信号为解码后 8 位灰度值，暗条带信号为 255 减去灰度值。透明像素按黑色底合成。可导入 PNG、JPEG 和 WebP，最长边 10,000 像素，最多 1,600 万像素。</p>',
    '<p>扣背景积分等于选区信号总和减去像素数乘背景。背景取本泳道剔除所有条带所在行后余下各行平均信号的中位数，负值保留。背景行不足时请核查选区。相对位置为条带中心到泳道上沿的距离除以泳道高度，取决于框选范围。请勿将其直接解释成片段大小或绝对含量。</p>',
    '<p>找峰基于平滑后的泳道纵向信号，按峰高和噪声生成候选，不能自动判定检出。请结合原图、参照和对照逐泳道复核。弱带、倾斜、过曝、条带重叠或不均匀背景都可能导致偏差。合成示例只演示操作，不构成真实数据验证。</p>',
    '<p>保存的 JSON 含原图、坐标、人工判读、信号极性和备注，不含问卷。刷新前请保存项目，恢复后需再次导入问卷。送入常规统计时仅将已确认且匹配的表格发送给本机工作台。</p></details>'
  ].join('')
  const canvas=$('#g-image'), g=canvas.getContext('2d')
  function snapshot(){return JSON.stringify([p,state.li,state.bi])}
  function remember(old){
    history.push(old);if(history.length>45)history.shift()
    future=[];state.dirty=true
  }
  function rollback(old){
    ;[p,state.li,state.bi]=JSON.parse(old);src.project=p
  }
  function mutate(fn,redraw=true){
    const old=snapshot()
    try{fn();validateProject(p)}
    catch(ex){rollback(old);update();throw ex}
    if(snapshot()!==old)remember(old)
    if(redraw)update()
  }
  function resetReview(l){if(l)l.status=STATUS[0]}
  function setTool(t){
    tool=t
    if(t!=='select')show=true
    root.querySelectorAll('[data-g]').forEach(b=>{
      if(['select','lane','band'].includes(b.dataset.g))b.setAttribute('aria-pressed',String(t===b.dataset.g))
    })
    canvas.style.cursor=t==='select'?'default':'crosshair'
    $('#g-tip').textContent=t==='lane'?'从泳道起点拖到终点画框。建议保留条带外的空白行作为背景。':t==='band'?'在泳道内拖动圈选条带。松开后会计算灰度积分和相对位置。':'点击选中，拖动可移动，拖右下角可缩放。先画泳道，再画条带或找峰。'
    $('[data-g="layer"]').textContent=show?'隐藏标注':'显示标注'
  }
  function paint(c=g,exporting=false){
    const scale=exporting?limit(p.w/1000,.8,5):limit(canvas.width/Math.max(1,canvas.getBoundingClientRect().width),.3,15)
    c.drawImage(src.base,0,0)
    if(!show&&!exporting)return
    c.save()
    c.font='600 '+(11.5*scale)+'px Arial, Microsoft YaHei,sans-serif'
    function label(tag,x,y,col,max){
      const w=Math.min(max,c.measureText(tag).width+8*scale),h=15*scale
      if(w<8*scale||h>p.h)return
      x=limit(x,0,p.w-w);y=limit(y,0,p.h-h)
      c.fillStyle=col;c.fillRect(x,y,w,h)
      c.fillStyle='#102037';c.fillText(tag,x+3*scale,y+11.5*scale,w-6*scale)
    }
    function box(r,col,active,dashed){
      c.save();c.strokeStyle=col;c.lineWidth=(active?1.9:1.25)*scale
      if(dashed)c.setLineDash([4*scale,3*scale])
      c.strokeRect(r.x,r.y,r.w,r.h)
      if(active&&!exporting){c.fillStyle=col;c.fillRect(r.x+r.w-3*scale,r.y+r.h-3*scale,6*scale,6*scale)}
      c.restore()
    }
    p.lanes.forEach((l,i)=>{
      const selected=!exporting&&state.li===i
      const col=selected?'#ffcc65':sample(l)?'#80e1e6':'#b7baff'
      box(l,col,selected&&state.bi<0,false)
      label(l.label,l.x,l.y-18*scale,col,l.w)
      l.bands.forEach((b,j)=>{
        const active=selected&&state.bi===j,color=active?'#ffcc65':b.auto?'#d8b5ff':'#82f3b0'
        box(b,color,active,b.auto)
        if(exporting||selected)label(b.label,b.x,b.y-15*scale,color,b.w)
      })
    })
    if(!exporting&&drag?.preview)box(drag.preview,'#ffcc65',true,true)
    if(src.synthetic&&exporting)label('合成教学示例',4*scale,p.h-18*scale,'#ffcc65',p.w*.55)
    c.restore()
  }
  function view(){
    canvas.style.width=(zoom*100)+'%';$('[data-g="fit"]').textContent=Math.round(zoom*100)+'%'
    paint()
  }
  function init(source){
    state.src=src=source;p=src.project;state.li=p.lanes.length?Math.min(Math.max(0,state.li),p.lanes.length-1):-1
    canvas.width=p.w;canvas.height=p.h;zoom=1;show=true;history=[];future=[];drag=null
    const title=$('#g-name')
    title.textContent=src.name+'  ·  '+p.w+' × '+p.h+' px';title.title=title.textContent;title.classList.toggle('gdemo',src.synthetic)
    setTool(p.lanes.length?'select':'lane')
    $('#g-mode').value=p.mode;view();update()
  }
  function inspect(){
    const l=laneNow(), b=bandNow(), r=b||l, out=$('#g-inspector')
    const options='<label>泳道<select data-f="li">'+select(p.lanes.map(x=>x.label),state.li)+'</select></label>'
    if(!l){out.innerHTML='<p class="gempty">在图上拖动，标出第一个泳道。</p>';return}
    out.innerHTML=[
      '<div class="gpair">',options,'<label>选区<select data-f="bi">',select(['整个泳道',...l.bands.map(x=>x.label)],state.bi+1),'</select></label></div>',
      '<div class="gpair"><label>泳道编号<input data-f="laneName" maxlength="80" value="'+e(l.label)+'"></label>',
      '<label>类型<select data-f="role">'+select(ROLES,ROLES.indexOf(l.role))+'</select></label></div>',
      b?'<label>条带编号<input data-f="bandName" maxlength="80" value="'+e(b.label)+'"></label>':'',
      '<div class="gcoords">',...['x','y','w','h'].map((k,i)=>'<label>'+['X','Y','宽','高'][i]+'<input type="number" data-f="'+k+'" step="1" min="'+(i<2?0:3)+'" value="'+r[k]+'"></label>'),'</div>',
      '<label>备注<input data-f="note" maxlength="200" placeholder="记录异常或判读依据" value="'+e(l.note)+'"></label>',
      '<label>人工复核<select data-f="status">'+select(STATUS,STATUS.indexOf(l.status))+'</select></label>',
      '<small>选定判读结果即确认本泳道及条带。改动选区后需重新判读。</small>'
    ].join('')
  }
  function profile(){
    const l=laneNow(), m=measures[state.li], el=$('#g-profile')
    if(!l){el.innerHTML='';return}
    const prof=m.profile
    let path=''
    for(let i=0;i<prof.length;i++)path+=(i?'L':'M')+(i*620/Math.max(1,prof.length-1)).toFixed(2)+' '+(65-prof[i]*.245).toFixed(2)
    el.innerHTML='<div class="gline gspread"><strong>'+e(l.label)+' · 泳道信号</strong><small>起点 → 终点　背景 '+formatValue(m.base)+'</small></div>'+
      '<svg aria-label="泳道从上到下的行平均信号" viewBox="0 0 620 68" preserveAspectRatio="none">'+
      l.bands.map((b,j)=>'<rect x="'+((b.y-l.y)/l.h*620)+'" y="0" height="68" width="'+(b.w&&b.h/l.h*620)+'" fill="'+(state.bi===j?'#f9df9f':'#e0e7ff')+'"/>').join('')+
      (m.base==null?'':'<path d="M0 '+(65-m.base*.245)+'h620" stroke="#8b99b9" stroke-dasharray="4 3"/>')+
      '<path d="'+path+'" stroke="#4559b6" stroke-width="1.6" fill="none" vector-effect="non-scaling-stroke"/></svg>'+
      (m.base==null?'<small>无可用背景行，扣背景积分留空。</small>':'')
  }
  function rows(){
    const total=p.lanes.filter(sample).length, ready=p.lanes.filter(decided).length
    $('#g-count').textContent=p.lanes.length+' 个泳道　'+p.lanes.reduce((a,l)=>a+l.bands.length,0)+' 个条带　'+ready+' / '+total+' 个样本可进入统计'
    $('#g-lanes').innerHTML=p.lanes.length?'<table><thead><tr><th>泳道</th><th>类型</th><th>条带数</th><th>背景均值</th><th>复核结果</th><th>备注</th></tr></thead><tbody>'+
      p.lanes.map((l,i)=>'<tr class="'+(state.li===i?'gsel':'')+'"><td>'+btn('pick',e(l.label),'text','data-i="'+i+'"')+'</td><td>'+e(l.role)+'</td><td>'+l.bands.length+'</td><td>'+formatValue(measures[i].base)+'</td><td><select aria-label="'+e(l.label)+' 判读" data-review="'+i+'">'+select(STATUS,STATUS.indexOf(l.status))+'</select></td><td>'+e(l.note||'—')+'</td></tr>').join('')+'</tbody></table>':''
    const l=laneNow()
    $('#g-data').innerHTML=l&&l.bands.length?'<h3>'+e(l.label)+' 的条带量化</h3><div class="gscroll"><table><thead><tr><th>条带</th><th>标注方式</th><th>面积 (px)</th><th>信号均值</th><th>扣背景积分</th><th>相对位置</th></tr></thead><tbody>'+
        l.bands.map((b,j)=>{
          const m=measures[state.li].bands[j]
          return '<tr class="'+(j===state.bi?'gsel':'')+'"><td>'+btn('pickBand',e(b.label),'text','data-i="'+j+'"')+'</td><td>'+(b.auto?'峰候选':'手工')+'</td><td>'+m.area+'</td><td>'+formatValue(m.mean)+'</td><td>'+formatValue(m.corrected)+'</td><td>'+m.relative.toFixed(4)+'</td></tr>'
        }).join('')+'</tbody></table></div>':''
  }
  function merge(){
    const el=$('#g-merge')
    let h=state.survey?'<div class="gline"><strong>'+e(state.sname)+'</strong>按<select data-f="match" aria-label="问卷编号列">'+select(state.survey.head,state.id)+'</select>匹配 '+btn('clearQ','移除问卷','text')+'</div>':'<small>问卷首行为列名，至少包含编号和一个变量。编号会保留前导零。支持 UTF-8 和 GB18030。</small>'
    merged=null
    try{
      merged=joinSurvey(p.lanes,state.survey,state.id)
      const {out,missing,unmatched}=merged
      h+='<div class="gline gspread"><span>可用 '+(out.length-1)+' 行'+(state.survey?'，未匹配样本 '+missing.length+' 个，问卷中无对应泳道 '+unmatched+' 行':'')+'</span><div class="gline">'+
        btn('merged','导出统计表','',''+(out.length<2?'disabled':''))+btn('analyze','进入常规统计 '+ic('right'),'main',out.length<2?'disabled':'')+'</div></div>'
      if(missing.length)h+='<small>未匹配的已判读样本　'+e(missing.join('、'))+'</small>'
      if(out.length>1)h+='<div class="gscroll"><table>'+out.slice(0,6).map((r,i)=>'<tr>'+r.map(c=>i?'<td>'+e(c)+'</td>':'<th>'+e(c)+'</th>').join('')+'</tr>').join('')+'</table></div><small>预览前 5 行。未判读、不确定、非样本和未匹配记录均不进入统计表。</small>'
    }catch(ex){h+='<p class="gerr">'+e(ex.message)+'</p>'}
    el.innerHTML=h
  }
  function update(){
    measures=p.lanes.map(l=>quantify(src.gray,p.w,l,p.mode))
    paint();inspect();rows();profile();merge()
    gelRead($('#g-profile'),measures[state.li],laneNow())
    for(const [k,off] of Object.entries({undo:!history.length,redo:!future.length,delete:!laneNow(),find:!laneNow(),findAll:!p.lanes.length,band:!p.lanes.length})){
      $('[data-g="'+k+'"]').disabled=off
    }
    $('#g-mode').value=p.mode
  }

  function resize(l,b,change){
    const r=b||l, old=rect(r)
    Object.assign(r,change)
    if(!b)l.bands=l.bands.map(x=>translated(x,l.x-old.x,l.y-old.y))
    else b.auto=false
    resetReview(l)
  }
  function xy(ev){
    const a=canvas.getBoundingClientRect()
    return {x:limit(Math.round((ev.clientX-a.left)*p.w/a.width),0,p.w),y:limit(Math.round((ev.clientY-a.top)*p.h/a.height),0,p.h)}
  }
  function locate(pt){
    for(let i=p.lanes.length-1;i>=0;i--)if(hits(pt,p.lanes[i]))return i
    return -1
  }
  canvas.onpointerdown=ev=>{
    if(ev.button!==0||drag)return
    canvas.focus({preventScroll:true})
    const pt=xy(ev)
    let i=locate(pt), k=tool
    if(tool==='select'){
      if(!show){show=true;setTool('select')}
      const s=bandNow()||laneNow(), gap=8*p.w/canvas.getBoundingClientRect().width
      if(s&&Math.abs(pt.x-s.x-s.w)<gap&&Math.abs(pt.y-s.y-s.h)<gap)k='resize'
      else{
        if(i<0)return
        state.li=i;state.bi=p.lanes[i].bands.findLastIndex(b=>hits(pt,b));k='move';update()
      }
    }else if(k==='band'){
      if(i<0)return warn('请在泳道内部开始框选条带。')
      state.li=i;state.bi=-1
    }
    const l=laneNow(), b=bandNow(), r=b||l
    drag={pt,k,r:r&&rect(r),outer:(k==='band'||((k==='move'||k==='resize')&&b))?rect(l):bounds(p.w,p.h)}
    canvas.setPointerCapture(ev.pointerId)
  }
  canvas.onpointermove=ev=>{
    if(!drag)return
    const {k,r,pt,outer:o}=drag, q=xy(ev),x=limit(q.x,o.x,o.x+o.w),y=limit(q.y,o.y,o.y+o.h)
    if(k==='move')drag.preview={...r,x:limit(r.x+x-pt.x,o.x,o.x+o.w-r.w),y:limit(r.y+y-pt.y,o.y,o.y+o.h-r.h)}
    else if(k==='resize')drag.preview={...r,w:Math.max(3,x-r.x),h:Math.max(3,y-r.y)}
    else drag.preview={x:Math.min(pt.x,x),y:Math.min(pt.y,y),w:Math.abs(pt.x-x),h:Math.abs(pt.y-y)}
    paint()
  }
  canvas.onpointercancel=()=>{drag=null;update()}
  canvas.onpointerup=ev=>{
    if(!drag)return
    const {k,preview:r,outer,pt}=drag;drag=null
    if(!r||!goodBox(r,outer)){if(k==='band'||k==='lane')warn('请拖动圈出至少 3 × 3 像素的矩形。');update();return}
    try{
      mutate(()=>{
        if(k==='lane'){
          p.lanes.push(lane(r,nextLabel('S',p.lanes)));state.li=p.lanes.length-1;state.bi=-1
        }else if(k==='band'){
          const l=laneNow()
          l.bands.push(band(r,nextLabel('B',l.bands)));state.bi=l.bands.length-1;resetReview(l)
        }else{
          const before=rect(bandNow()||laneNow())
          if(Object.keys(before).some(key=>before[key]!==r[key]))resize(laneNow(),bandNow(),r)
        }
      })
    }catch(ex){warn(ex.message)}
  }
  function remove(){
    if(!laneNow())return
    mutate(()=>{
      if(bandNow()){laneNow().bands.splice(state.bi,1);state.bi=-1;resetReview(laneNow())}
      else {p.lanes.splice(state.li,1);state.li=Math.min(state.li,p.lanes.length-1);state.bi=-1}
    })
    setTool(p.lanes.length?'select':'lane')
  }
  canvas.onkeydown=ev=>{
    if(ev.key==='Delete'||ev.key==='Backspace'){ev.preventDefault();remove()}
    if(ev.key==='Escape'){drag=null;setTool('select');update()}
    if(ev.ctrlKey&&ev.key.toLowerCase()==='z'){ev.preventDefault();action('undo')}
  }
  function detect(all){
    const contrast=Number($('#g-contrast').value)
    if(!validCount(contrast,254))err('最小峰高须在 1 到 254 灰度级之间。')
    let added=0
    mutate(()=>{
      for(const [i,l] of p.lanes.entries()){
        if(!all&&state.li!==i)continue
        for(const r of peaks(measures[i].profile,l,contrast)){
          if(l.bands.some(b=>b.y<r.y+r.h&&b.y+b.h>r.y))continue
          l.bands.push(band(r,nextLabel('B',l.bands),true));resetReview(l);added++
        }
      }
    })
    setTool('select');paint()
    $('#g-tip').textContent=added?'添加了 '+added+' 个候选框（紫色虚线），请核查位置、删改错漏，再逐泳道复核。':'未发现新的峰候选，请核对信号极性、峰高及已画条带。'
  }
  async function replace(load){
    if(state.dirty&&!confirm('当前标注尚未保存，继续将替换项目。确定继续？'))return
    const source=prepare(await load())
    Object.assign(state,{li:source.synthetic?1:0,bi:-1,survey:null,sname:'',id:0,dirty:false})
    init(source)
  }
  root.onchange=async ev=>{
    const t=ev.target,f=t.dataset.f,l=laneNow(),b=bandNow(),v=t.value,i=Number(v)
    try{
      if(t.type==='file'){
        const file=t.files[0];t.value='';if(!file)return
        if(t.id==='g-q'){
          if(file.size>3*1024*1024)err('请将问卷精简至 3 MB 以内。')
          const bytes=await file.arrayBuffer();let text
          try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{text=new TextDecoder('gb18030',{fatal:true}).decode(bytes)}
          state.survey=parseSurvey(text);state.id=0;state.sname=file.name;merge()
        }else await replace(()=>openFile(file,t.id==='g-load'))
      }else if(t.id==='g-mode')mutate(()=>{p.mode=v;p.lanes.forEach(resetReview)})
      else if(t.dataset.review!=null)mutate(()=>{p.lanes[Number(t.dataset.review)].status=STATUS[i]})
      else if(f==='match'){state.id=i;merge()}
      else if(f==='li'){state.li=i;state.bi=-1;update()}
      else if(f==='bi'){state.bi=i-1;update()}
      else if(f&&l)mutate(()=>{
        if(f==='laneName'){if(l.label!==trim(v))resetReview(l);l.label=trim(v)}
        else if(f==='bandName'){if(b.label!==trim(v))resetReview(l);b.label=trim(v)}
        else if(f==='note')l.note=trim(v)
        else if(f==='role'){l.role=ROLES[i];resetReview(l)}
        else if(f==='status')l.status=STATUS[i]
        else if(['x','y','w','h'].includes(f))resize(l,b,{[f]:i})
      })
    }catch(ex){warn(ex.message)}
  }
  function action(key,i){
    switch(key){
      case 'select':case 'band':case 'lane':setTool(key);paint();break
      case 'undo':case 'redo':{
        const a=key==='undo'?history:future, d=key==='undo'?future:history
        if(a.length){d.push(snapshot());rollback(a.pop());state.dirty=true;setTool('select');update()}break
      }
      case 'delete':remove();break
      case 'layer':show=!show;setTool('select');paint();break
      case 'plus':case 'minus':case 'fit':zoom=key==='fit'?1:limit(zoom*(key==='plus'?1.25:.8),.5,5);view();break
      case 'find':case 'findAll':detect(key==='findAll');break
      case 'pick':state.li=i;state.bi=-1;setTool('select');show=true;update();break
      case 'pickBand':state.bi=i;setTool('select');show=true;update();break
      case 'demo':return replace(demo)
      case 'open':$('#g-file').click();break
      case 'restore':$('#g-load').click();break
      case 'importQ':$('#g-q').click();break
      case 'sampleQ':state.survey=parseSurvey(exampleSurvey);state.sname='合成示例问卷';state.id=0;merge();break
      case 'clearQ':state.survey=null;state.sname='';state.id=0;merge();break
      case 'save':download('gel-project.json',JSON.stringify({...p,name:src.name,synthetic:src.synthetic,image:src.uri}),'application/json');state.dirty=false;break
      case 'png':{
        const c=document.createElement('canvas');c.width=p.w;c.height=p.h;paint(c.getContext('2d'),true)
        c.toBlob(blob=>blob?download('gel-annotated.png',blob):warn('无法导出标注图。'),'image/png');break
      }
      case 'bands':{
        const lines=[bandHead]
        p.lanes.forEach((l,j)=>l.bands.forEach((b,k)=>{
          const m=measures[j].bands[k]
          lines.push([l.label,l.role,l.status,b.label,b.auto?'峰候选':'手工',b.x,b.y,b.w,b.h,m.area,fixed(m.mean,4),fixed(m.background,4),fixed(m.raw),fixed(m.corrected),fixed(m.relative,6),p.mode,l.note])
        }))
        if(lines.length===1)err('请先框选条带或使用找峰。')
        download('gel-bands.csv',toCSV(lines),'text/csv');break
      }
      case 'lanes':{
        if(!p.lanes.length)err('请先画泳道。')
        download('gel-lanes.csv',toCSV([['泳道编号','类型','人工判读','条带数','X','Y','宽','高','背景均值','备注'],
          ...p.lanes.map((l,j)=>[l.label,l.role,l.status,l.bands.length,l.x,l.y,l.w,l.h,fixed(measures[j].base,4),l.note])]),'text/csv');break
      }
      case 'merged':case 'analyze':{
        if(!merged||merged.out.length<2)err('没有可用样本。请先复核判读并检查编号。')
        const csv=toCSV(merged.out)
        if(key==='merged')return download('gel-analysis.csv',csv,'text/csv')
        if(merged.missing.length&&!confirm('部分样本未匹配，将只分析匹配成功的 '+(merged.out.length-1)+' 行。是否继续？'))return
        const q=state.survey?'分析'+merged.out[0][2]+'与判读结果的关联':'描述统计判读结果'
        return ctx.analyze('stats',new File([csv],src.synthetic?'gel-demo.csv':'gel.csv',{type:'text/csv'}),q)
      }
    }
  }
  root.onclick=async ev=>{
    const b=ev.target.closest('button[data-g]');if(!b)return
    try{await action(b.dataset.g,Number(b.dataset.i))}catch(ex){warn(ex.message)}
  }
  init(src)
}
