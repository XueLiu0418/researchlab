import {unzipSync,strFromU8} from './vendor/research.mjs'
import {sha,t,h,csv,zip} from './labkit.mjs?v=c77bdc12ec2592'
import {readLayers,readMesh} from './mesh-view.mjs?v=c77bdc12ec2592'
export const anatomy=()=>({1:t('主动脉','Aorta'),2:t('左心房','Left atrium'),3:t('右心房','Right atrium'),4:t('心肌','Myocardium'),5:t('左心室','Left ventricle'),6:t('右心室','Right ventricle'),13:t('肺动脉','Pulmonary artery')})
export const casePalette=['#D76959','#9875B3','#5B89CB','#E6A99F','#CD4D62','#5261B2','#7EBCD9','#BB883F','#8F719A','#638CC2','#CEA271','#966A55']
export const unit=i=>({unknown:t('坐标单位','u'),meter:'m',micron:'µm',mm:'mm'}[i.unit]||i.unit)
export const coord=(i,p)=>i.affine.slice(0,3).map(r=>r[3]+p[0]*r[0]+p[1]*r[1]+p[2]*r[2])
export const dist=(i,p,q)=>{const a=coord(i,p),b=coord(i,q);return Math.hypot(...a.map((u,k)=>u-b[k]))}
export function angle(i,p,q,r){
 const [a,b,c]=[p,q,r].map(k=>coord(i,k)),d=dist(i,p,q)*dist(i,r,q)
 if(!d)return null
 return Math.acos(Math.max(-1,Math.min(1,a.reduce((s,x,j)=>s+(x-b[j])*(c[j]-b[j]),0)/d)))*180/Math.PI
}
export const resource=key=>new URL('./samples/cardiac-'+key,import.meta.url)
export const fetchBytes=async url=>{
 const r=await fetch(url)
 if(!r.ok)throw Error(t('示例读取失败，请重试。','Could not load the case. Please retry.'))
 return new Uint8Array(await r.arrayBuffer())
}
export async function anatomyDemo(){
 const z=unzipSync(await fetchBytes(resource('views.zip'))),src=JSON.parse(strFromU8(await fetchBytes(resource('source.json'))))
 const info=JSON.parse(strFromU8(z['open.json'])),build=JSON.parse(strFromU8(z['build.json']))
 const layers=readLayers(z['layers.bin']),all=readMesh(z['merged.bin'],build.geometry)
 if(src.crop_image_sha256!==info.source_sha256||src.crop_labels_sha256!==info.mask_sha256||layers.length!==7||layers.reduce((s,x)=>s+x.metrics.voxels,0)!==build.voxels)throw Error(t('影像与预览版本不匹配。','Demo version mismatch.'))
 return {info,build,layers,all,src}
}
async function inflate(buf){
 const stream=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))
 return await new Response(stream).arrayBuffer()
}
export async function demoFiles(i){
 let [ct,mask]=await Promise.all(['ct.nii.gz','label.nii.gz'].map(n=>fetchBytes(resource(n))))
 if(await sha(ct)!==i.source_sha256||await sha(mask)!==i.mask_sha256)throw Error(t('公开影像校验失败。','Demo integrity check failed.'))
 const files={image:new File([ct],'cardiac_image.nii.gz'),mask:new File([mask],'cardiac_mask.nii.gz')}
 if(!globalThis.DecompressionStream)return {files}
 try{
    const [img,lab]=await Promise.all([ct,mask].map(inflate))
    // Only the two hash-pinned, internally produced little-endian NIfTI files follow this path.
    const data=new Int16Array(img,352),labels=new Uint8Array(lab,352)
    if(data.length!==i.shape.reduce((x,y)=>x*y,1)||labels.length!==data.length)return {files}
    return {files,data,labels}
 }catch{return {files}}
}
const rgb=hex=>[1,3,5].map(x=>parseInt(hex.slice(x,x+2),16))
export const planes=[[0,1,2],[0,2,1],[1,2,0]]
export function mprDemo(scan,volume,o){
 const {data,labels}=volume,images=[],sizes=[],pos=o.position
 const shape=scan.shape,strides=[1,shape[0],shape[0]*shape[1]],u=pos.reduce((a,x,i)=>a+x*strides[i],0)
 const [lo,hi]=o.window,cs=Object.fromEntries(Object.entries(o.colors).map(([k,v])=>[k,rgb(v)]))
 for(const [a,b,k] of planes){
    const w=shape[a],h=shape[b],c=document.createElement('canvas');c.width=w;c.height=h
    const g=c.getContext('2d'),im=g.createImageData(w,h),d=im.data
    const base=pos[k]*strides[k],s=strides[a],r=strides[b]
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
       const key=base+x*s+(h-1-y)*r,q=(y*w+x)*4,v=Math.max(0,Math.min(255,(data[key]-lo)*255/(hi-lo))),m=labels[key]
       const cols=o.paint==='labels'?cs[m]:cs.active
       if(m&&cols&&o.paint!=='none'&&o.overlay){
          let edge=!x||!y||x===w-1||y===h-1
          if(!edge)edge=[key-1*s,key+s,key-r,key+r].some(z=>o.paint==='labels'?labels[z]!==m:!labels[z])
          const al=edge?1:o.paint==='contour'?0:o.alpha
          for(let j=0;j<3;j++)d[q+j]=cols[j]*al+(1-al)*v
       }else d[q]=d[q+1]=d[q+2]=v
       d[q+3]=255
    }
    g.putImageData(im,0,0);images.push(c.toDataURL());sizes.push([w,h])
 }
 return {images,sizes,value:data[u],inside:labels[u]>0,label:labels[u],position:pos,xyz:coord(scan,pos),window:o.window,paint:o.paint}
}
export function geometryCSV(entries){
 const cols=['voxels','volume','mesh_volume','area','ratio_pct','sphericity','equivalent_diameter','mean','sd','vertices','triangles','edges','open_edges','nonmanifold_edges','orientation_errors','degenerate','slender','euler','scan_edge']
 return csv([['structure',...cols,'center_R','center_A','center_S','size_i','size_j','size_k'],...entries.map(({label,metrics:g})=>[label,...cols.map(k=>g[k]),...g.center_ras,...g.lengths])])
}
export function profileCSV(g){
 return csv([['axis','slice_index_0','voxel_count','area','volume','equivalent_diameter','intensity_mean'],
 ...g.profiles.flatMap(({axis,count,area,volume,eqd,mean})=>count.map((x,i)=>['IJK'[axis],i,x,area[i],volume[i],eqd[i],mean[i]]))])
}
export function compareCSV(v){
 return csv([['axis','slice_index_0','current_n','reference_n','overlap_n','disagree_n','Dice'],
 ...v.profiles.flatMap((a,k)=>a.current.map((n,i)=>['IJK'[k],i,n,a.reference[i],a.overlap[i],a.disagreement[i],a.dice[i]]))])
}
export function asObj(entries,styles){
 let mtl=[],obj=['# ResearchLab research surface, source RAS space. Display transforms excluded.','mtllib anatomy.mtl'],n=1
 for(const entry of entries){
    const {v,f,label}=entry,key='label_'+label,r=rgb(styles[label].color)
    mtl.push('newmtl '+key,'Kd '+r.map(x=>(x/255).toFixed(6)).join(' '),'d 1','')
    obj.push('o '+key,'usemtl '+key)
    for(let i=0;i<v.length;i+=3)obj.push('v '+v[i]+' '+v[i+1]+' '+v[i+2])
    for(let i=0;i<f.length;i+=3)obj.push('f '+(f[i]+n)+' '+(f[i+1]+n)+' '+(f[i+2]+n))
    n+=v.length/3
 }
 return {'anatomy.obj':obj.join('\n')+'\n','anatomy.mtl':mtl.join('\n')+'\n'}
}
