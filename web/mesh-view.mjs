/* Orthographic viewer with a matching depth-buffer renderer for devices without WebGL2.
   The display transfer, offsets and clipping operations are never applied to exported source vertices. */
import * as T from './vendor/scene.mjs'
import {t,h} from './labkit.mjs?v=6c2d9b324fe704'
const V=(...v)=>new T.Vector3(...v)
const valid=(ok)=>{if(!ok)throw Error(t('表面数据不完整，请重新计算。','Incomplete surface. Rebuild before continuing.'))}
export function readLayers(data){
 let a=data instanceof Uint8Array?data:new Uint8Array(data)
 if(a.byteOffset%4)a=a.slice()
 const n=new DataView(a.buffer,a.byteOffset,4).getUint32(0,true)
 valid(n%4===0&&n<a.byteLength)
 const {entries}=JSON.parse(new TextDecoder().decode(a.subarray(4,n+4)))
 valid(entries.length>0&&entries.length<=12)
 return entries.map(({label,metrics,offset})=>{
   const start=n+4+offset,mid=start+12*metrics.vertices,end=mid+12*metrics.triangles
   valid(end<=a.byteLength&&offset>=0)
   return {label,metrics,v:new Float32Array(a.buffer,a.byteOffset+start,metrics.vertices*3),f:new Uint32Array(a.buffer,a.byteOffset+mid,metrics.triangles*3)}
 })
}
export function readMesh(buf,g){
 const a=buf instanceof Uint8Array?buf:new Uint8Array(buf)
 valid(a.byteLength===12*(g.vertices+g.triangles))
 return {label:0,metrics:g,v:new Float32Array(a.buffer,a.byteOffset,3*g.vertices),f:new Uint32Array(a.buffer,a.byteOffset+12*g.vertices)}
}
export const directions={iso:[1.05,1.65,.72],front:[0,1,0],back:[0,-1,0],side:[1,0,0],left:[-1,0,0],top:[0,0,1],bottom:[0,0,-1]}
export const presets=()=>[['iso',t('斜视','Oblique')],['front','+Y'],['back','−Y'],['side','+X'],['left','−X'],['top','+Z'],['bottom','−Z']]
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
function geometry(layer){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(layer.v,3))
 g.setIndex(new T.BufferAttribute(layer.f,1))
 g.computeVertexNormals();g.computeBoundingSphere()
 const m=new T.MeshStandardMaterial({color:'#8494db',roughness:.60,metalness:.01,side:T.DoubleSide})
 const mesh=new T.Mesh(g,m)
 mesh.userData={label:layer.label,metrics:layer.metrics}
 return mesh
}
function software(canvas,scene,camera,clips,wire,bg){
 const list=scene.children.filter(x=>x.isMesh&&x.visible&&x.material.opacity>0)
 const width=canvas.width,height=canvas.height
 const ctx=canvas.getContext('2d',{alpha:false}),img=ctx.createImageData(width,height),d=img.data,zbuf=new Float32Array(width*height).fill(Infinity)
 const col=rgb(bg),cInt=new Uint32Array(d.buffer);cInt.fill((255<<24)|(col[2]<<16)|(col[1]<<8)|col[0])
 const pv=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const view=camera.matrixWorldInverse.elements,plane=clips[0],normal=plane?.normal
 list.sort((a,b)=>b.material.opacity-a.material.opacity)
 for(const obj of list){
    const attr=obj.geometry.attributes,f=obj.geometry.index.array,v=attr.position.array,n=attr.normal.array
    const mat=pv.clone().multiply(obj.matrixWorld).elements
    const material=obj.material,co=rgb('#'+material.color.getHexString()),opacity=material.opacity
    const pts=new Float32Array(v.length),lum=new Float32Array(v.length/3),cut=plane?new Float32Array(v.length/3):null
    const add=plane?plane.constant+normal.dot(obj.position):0
    for(let i=0,j=0;i<v.length;i+=3,j++){
       const x=v[i],y=v[i+1],z=v[i+2]
       pts[i]=(mat[0]*x+mat[4]*y+mat[8]*z+mat[12]+1)*width*.5
       pts[i+1]=(1-(mat[1]*x+mat[5]*y+mat[9]*z+mat[13]))*height*.5
       pts[i+2]=mat[2]*x+mat[6]*y+mat[10]*z+mat[14]
       if(cut)cut[j]=normal.x*x+normal.y*y+normal.z*z+add
       const a=n[i],b=n[i+1],c=n[i+2],lx=view[0]*a+view[4]*b+view[8]*c,ly=view[1]*a+view[5]*b+view[9]*c,lz=view[2]*a+view[6]*b+view[10]*c
       const l=Math.max(0,(-lx*.4+ly*.45+lz*.77)*(lz<0?-1:1))
       lum[j]=.48+.53*l+.16*l**16+.09*(1-Math.abs(lz))
    }
    for(let j=0;j<f.length;j+=3){
       const i0=f[j],i1=f[j+1],i2=f[j+2]
       if(cut&&cut[i0]<0&&cut[i1]<0&&cut[i2]<0)continue
       const a=i0*3,b=i1*3,c=i2*3,ax=pts[a],ay=pts[a+1],bx=pts[b],by=pts[b+1],cx=pts[c],cy=pts[c+1]
       const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
       if(Math.abs(det)<1e-7)continue
       if(opacity<1&&det>=0&&!cut)continue
       const l=Math.max(0,Math.floor(Math.min(ax,bx,cx))),r=Math.min(width-1,Math.ceil(Math.max(ax,bx,cx)))
       const tt=Math.max(0,Math.floor(Math.min(ay,by,cy))),bb=Math.min(height-1,Math.ceil(Math.max(ay,by,cy)))
       for(let y=tt;y<=bb;y++)for(let x=l;x<=r;x++){
          const u=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/det
          if(u<0||u>1)continue
          const v=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/det,w=1-u-v
          if(v<0||w<0)continue
          if(cut&&u*cut[i0]+v*cut[i1]+w*cut[i2]<0)continue
          const k=x+y*width,zz=pts[a+2]*u+pts[b+2]*v+pts[c+2]*w
          if(zz>=zbuf[k])continue
          zbuf[k]=zz
          let brightness=lum[i0]*u+lum[i1]*v+lum[i2]*w
          if(wire&&Math.min(u,v,w)<.075)brightness*=.57
          for(let channel=0;channel<3;channel++)d[4*k+channel]=d[4*k+channel]*(1-opacity)+co[channel]*brightness*opacity
       }
    }
 }
 ctx.putImageData(img,0,0)
}
export function viewer(container,scan,callback){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,10000),caster=new T.Raycaster()
 const env=new T.HemisphereLight(0xf6f8ff,0x9eaace,1.22),key=new T.DirectionalLight(0xfff9f1,1.94),rim=new T.DirectionalLight(0xabc2ff,1.29)
 scene.add(env,camera);camera.add(key,rim)
 key.position.set(-.62,1,1.35);rim.position.set(.82,.4,-1)
 let canvas=document.createElement('canvas'),renderer=null,fail=false
 try{
   const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true})
   if(gl){renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:false,preserveDrawingBuffer:true});renderer.localClippingEnabled=true;renderer.outputColorSpace=T.SRGBColorSpace}
 }catch{canvas=document.createElement('canvas');renderer=null}
 const label=t('三维表面。拖动旋转，滚轮缩放，双击定位。','Surface. Drag to rotate, wheel to zoom, double click to locate.')
 container.replaceChildren(canvas);canvas.setAttribute('role','img');canvas.setAttribute('aria-label',label);canvas.tabIndex=0
 const o={direction:'iso',az:0,el:0,zoom:1,clip:-1,invert:false,slide:[...scan.center],wire:false,bg:'#11192e',expand:0,x:0,y:0}
 const center=V(),size=V()
 let span=1,meshes=[],clips=[],raf=0,drag=null,destroyed=false
 function select(d){
    const [x,y,z]=directions[d],norm=Math.hypot(x,y,z)
    o.direction=d;o.az=Math.atan2(x,y);o.el=Math.asin(z/norm);o.x=o.y=0
 }
 function orient(){
   const c=Math.cos(o.el)
   const look=V(c*Math.sin(o.az),c*Math.cos(o.az),Math.sin(o.el))
   camera.position.copy(center).addScaledVector(look,span*4)
   camera.up.set(0,0,1)
   if(Math.abs(c)<1e-5)camera.up.set(0,1,0)
   camera.lookAt(center)
   camera.near=span*.01;camera.far=span*11
 }
 function redraw(w,h,exporting=false){
    if(!w||!h||destroyed)return
    orient()
    const dis=span*.64/o.zoom
    camera.left=dis*(-Math.max(1,w/h)+o.x);camera.right=dis*(Math.max(1,w/h)+o.x)
    camera.top=dis*(Math.max(1,h/w)+o.y);camera.bottom=dis*(-Math.max(1,h/w)+o.y)
    camera.updateProjectionMatrix();scene.updateMatrixWorld(true)
    if(renderer){
       renderer.setSize(w,h,false)
       renderer.setClearColor(o.bg,1);renderer.render(scene,camera)
    }else{
       canvas.width=w;canvas.height=h;software(canvas,scene,camera,clips,o.wire,o.bg)
    }
 }
 function render(){
    if(destroyed||!container.isConnected)return
    let k=renderer?Math.min(2,window.devicePixelRatio||1):drag?.id!=null?.7:1.35
    const w=container.clientWidth,h=container.clientHeight
    if(!renderer)k=Math.min(k,1250/Math.max(w,h))
    redraw(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)))
 }
 function request(){if(!raf&&!destroyed)raf=requestAnimationFrame(()=>{raf=0;render()})}
 function dispose(){
    for(const m of meshes){scene.remove(m);m.geometry.dispose();m.material.dispose()}
    meshes=[]
 }
 function set(layers,style,fit=true){
    dispose()
    const box=new T.Box3()
    for(const layer of layers){
       const mesh=geometry(layer)
       meshes.push(mesh);scene.add(mesh)
       box.expandByPoint(V(...layer.metrics.bounds[0]));box.expandByPoint(V(...layer.metrics.bounds[1]))
    }
    if(fit){box.getCenter(center);box.getSize(size);span=Math.max(size.x,size.y,size.z)||1;o.zoom=1;o.x=o.y=0}
    update(style)
 }
 function update(style){
    clips=[]
    if(o.clip>=0){
       const aff=scan.affine,ax=o.clip,normal=V(...aff.slice(0,3).map(r=>r[ax])).normalize().multiplyScalar(o.invert?1:-1)
       const pt=V(...aff.slice(0,3).map(r=>r[3]+r[ax]*o.slide[ax]))
       clips=[new T.Plane().setFromNormalAndCoplanarPoint(normal,pt)]
    }
    for(const m of meshes){
       const cfg=style[m.userData.label],mat=m.material
       m.visible=cfg.visible
       mat.color.set(cfg.color)
       mat.transparent=cfg.alpha<.999;mat.opacity=cfg.alpha;mat.depthWrite=!mat.transparent
       mat.wireframe=o.wire;mat.clippingPlanes=clips
       const offset=V(...m.userData.metrics.center_ras).sub(center)
       m.position.copy(offset).multiplyScalar(o.expand)
       mat.needsUpdate=true
    }
    request()
 }
 function snap(direction=null,px=1460){
    const props={...o}
    let url
    try{
       if(direction){select(direction);o.zoom=1/(1+o.expand*.72)}
       o.bg='#ffffff';redraw(px,px,true);url=canvas.toDataURL('image/png')
    }finally{Object.assign(o,props);render()}
    return url
 }
 const rotate=(dx,dy)=>{o.az+=dx;o.el=Math.max(-1.567,Math.min(1.567,o.el+dy));o.direction='custom';request()}
 const scale=v=>{o.zoom=Math.max(.35,Math.min(8,v));request()}
 canvas.addEventListener('pointerdown',e=>{if(e.button>1)return;canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,pan:e.shiftKey||e.button===1}})
 canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY
    if(drag.pan){o.x-=2*dx/container.clientHeight;o.y+=2*dy/container.clientHeight;request()}else rotate(dx*.009,dy*.009)
 })
 canvas.addEventListener('lostpointercapture',()=>{drag=null;request()})
 canvas.addEventListener('wheel',e=>{e.preventDefault();scale(o.zoom*Math.exp(-.0014*e.deltaY))},{passive:false})
 canvas.addEventListener('keydown',e=>{
    const keys={ArrowUp:[0,.1],ArrowDown:[0,-.1],ArrowLeft:[.1,0],ArrowRight:[-.1,0]}
    if(keys[e.key]){e.preventDefault();rotate(...keys[e.key])}
    if(e.key==='+'||e.key==='-'){e.preventDefault();scale(o.zoom*(e.key==='+'?1.1:.9))}
 })
 canvas.addEventListener('dblclick',e=>{
    const box=canvas.getBoundingClientRect(),x=2*(e.clientX-box.left)/box.width-1,y=1-2*(e.clientY-box.top)/box.height
    caster.setFromCamera(new T.Vector2(x,y),camera)
    const hit=caster.intersectObjects(meshes.filter(m=>m.visible&&m.material.opacity>0),false).find(q=>!clips.length||clips[0].distanceToPoint(q.point)>=0)
    if(hit){
       const point=hit.point.clone().sub(hit.object.position)
       const pos=scan.affine.slice(0,3).map((r,i)=>scan.affine.slice(0,3).reduce((s,row,k)=>s+(point.getComponent(k)-row[3])*row[i]/scan.spacing[i]**2,0))
       callback(pos.map((u,i)=>Math.max(0,Math.min(scan.shape[i]-1,Math.round(u)))),hit.object.userData.label)
    }
 })
 const obs=new ResizeObserver(request);obs.observe(container)
 select('iso')
 return {mode:renderer?'WebGL 2':'CPU',o,set,update,fit:()=>{select('iso');o.zoom=1;request()},change:d=>{select(d);request()},zoom:scale,snap,dispose(){
    destroyed=true;cancelAnimationFrame(raf);obs.disconnect();dispose()
    renderer?.dispose();renderer?.forceContextLoss();canvas.remove()
 }}
}
