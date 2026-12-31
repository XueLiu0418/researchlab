import {svgFrame,svgText as tx,svgLine as ln,palette,h,n,t,csv} from './labkit.mjs?v=177c2bbdd63b0f'
import {xy,manuscript,tick,short} from './atlas-chart.mjs?v=177c2bbdd63b0f'
import {coord,dist,angle,planes,unit} from './mesh-data.mjs?v=177c2bbdd63b0f'
export function profilePlot(g,s,axis,controlKnown=false){
 const p=g.profiles[axis],k='IJK'[axis]
 const xname=k+' · '+t('切片序号','Slice number')
 const pts=(data)=>data.map((y,i)=>({x:i+1,y}))
 const peak=p.index+1,series=[{line:true,points:false,data:pts(p.area)},{data:[{x:peak,y:p.area[p.index]}],shape:1,r:4}]
 const area=xy({title:t('逐层截面积','Cross-sectional area'),xlabel:xname,ylabel:unit(s)+'²',xd:[1,p.area.length],year:true,series,zero:true,refs:[{x:peak}],caption:t('最大截面','Largest section')+' · '+k+' '+peak})
 let acc=0
 const cum=p.volume.map(v=>100*(acc+=v)/g.volume)
 const v=xy({title:t('累计体积占比','Cumulative volume'),xlabel:xname,ylabel:'%',xd:[1,p.area.length],year:true,series:[{line:true,points:false,data:pts(cum),color:palette()[1]}],zero:true,refs:[{y:50}],caption:t('按原始数组顺序求和','Accumulation in native grid order')})
 return manuscript([area,v],t('逐层测量','Slice-by-slice profile'))
}
export function comparePlot(c,s,axis){
 const p=c.profiles[axis],k='IJK'[axis]
 const points=a=>a.map((y,i)=>({x:i+1,y}))
 const q=xy({title:t('分割差异分布','Location of mask disagreement'),xlabel:k+' · '+t('切片序号','Slice number'),ylabel:t('体素数','Voxel count'),xd:[1,p.current.length],year:true,
   series:[{line:true,points:false,data:points(p.current.map((x,i)=>x-p.overlap[i])),name:t('仅当前','Current only'),color:'#cd6527'},
   {line:true,points:false,data:points(p.reference.map((x,i)=>x-p.overlap[i])),name:t('仅参考','Reference only'),color:'#3872c2',dash:'5 4'}],
   zero:true,refs:[{x:p.peak+1}],caption:'Dice = '+n(c.dice)+'     IoU = '+n(c.iou)})
 const dist=c.curve.distance
 const line=(data,color,name,dash)=>({line:true,points:false,data:data.map((v,i)=>({x:dist[i],y:100*v})),name,color,dash})
 const mx=Math.max(dist.at(-1),c.tolerance,1e-3)
 const y=xy({title:t('双向表面距离累积分布','Surface distance CDF'),xlabel:t('距离','Distance')+' ('+unit(s)+')',ylabel:t('表面积占比 (%)','Surface area (%)'),xd:[0,mx],yd:[0,100],
   series:[line(c.curve.current,'#cd6527',t('当前 → 参考','Current → ref.')),line(c.curve.reference,'#3872c2',t('参考 → 当前','Ref. → current'),'5 4')],
   refs:[{x:c.tolerance},{y:95}],caption:'HD95 = '+n(c.hd95)+'    NSD ('+tick(c.tolerance)+' '+unit(s)+') = '+n(c.nsd)})
 return manuscript([q,y],t('分割一致性','Segmentation agreement'))
}
function pic(src,x,y,w,z,name,letter,bg='#0a1222'){
 return tx(x,y+17,letter,19,'start','font-weight="700"')+tx(x+23,y+17,name,14,'start','font-weight="600"')+
 `<rect x="${x}" y="${y+29}" width="${w}" height="${z}" fill="${bg}"/><image href="${src}" x="${x}" y="${y+29}" width="${w}" height="${z}" preserveAspectRatio="xMidYMid meet"/>`
}
function legends(rows,y){
 let a=''
 for(const [j,row] of rows.entries()){
    const x=5+(j%4)*258,v=y+Math.floor(j/4)*24
    a+=`<rect x="${x}" y="${v-11}" width="12" height="12" fill="${row[0]}"/>`+tx(x+19,v,short(row[1],29),12.5)
 }
 return a
}
export function anatomyPlate({scene,scan,preview,visible,style,layout,nameOf,cursor=true}){
 let b='',legend=visible.map(v=>[style[v.label].color,nameOf(v.label)]),y=0
 const isGrid=layout==='surface'
 const modes={iso:t('斜视','Oblique'),front:'RAS +Y',top:'RAS +Z',side:'RAS +X'}
 if(isGrid){
   const views=['iso','front','side','top']
   for(const [i,d] of views.entries()){
      const url=scene.snap(d,1460)
      b+=pic(url,i%2*520+2,Math.floor(i/2)*392+3,510,358,modes[d],'abcd'[i],'white')
   }
   y=808
 }else{
   const headers=planes.map((a,i)=>'IJK'[a[2]]+' · '+(preview.position[a[2]]+1)+' / '+scan.shape[a[2]])
   for(let i=0;i<3;i++){
      const [u,v,k]=planes[i],x=4+i*347,top=4,w=333,z=291
      b+=pic(preview.images[i],x,top,w,z,headers[i],'abc'[i])
      const [a,b0]=preview.sizes[i],r=Math.min(w/a,z/b0),sw=r*a,sh=r*b0,left=x+(w-sw)/2,upper=top+29+(z-sh)/2
      if(cursor){
        const q=left+sw*(preview.position[u]+.5)/scan.shape[u],t0=upper+sh*(1-(preview.position[v]+.5)/scan.shape[v])
        b+=ln(q-8,t0,q-2,t0,'#fff9bc',1.6)+ln(q+2,t0,q+8,t0,'#fff9bc',1.6)+ln(q,t0-8,q,t0-2,'#fff9bc',1.6)+ln(q,t0+2,q,t0+8,'#fff9bc',1.6)
      }
      const physical=scan.unit!=='unknown',len=scan.shape[u]*(physical?scan.spacing[u]:1),p=10**Math.floor(Math.log10(len*.24)),bar=p*([5,2,1].find(v=>v*p<=len*.24)||1)
      if(sw>97)b+=ln(left+9,upper+sh-10,left+9+sw*bar/len,upper+sh-10,'white',3)+tx(left+9,upper+sh-18,tick(bar)+' '+(physical?unit(scan):'vox'),12,'start','stroke="#121320" stroke-width="2.5" paint-order="stroke" fill="white"')
   }
   if(preview.paint==='disagreement'){
      b+=legends([['#F09838',t('仅当前','Current only')],['#4eAAFF',t('仅参考','Reference only')],['#b2bdd1',t('交集','Overlap')]],347)
   }
   b+=pic(scene.snap(null,1540),5,366,510,398,t('当前视角','Current view'),'d','white')
   b+=pic(scene.snap('side',1540),525,366,506,398,'RAS +X','e','white')
   y=816
 }
 const extra=[scene.o.clip>=0?t('剖切','Clipped')+' · '+'IJK'[scene.o.clip]+' '+(scene.o.slide[scene.o.clip]+1):'',scene.o.expand>0?t('结构分开展示','Exploded view'):'',scene.o.wire?t('网格','Wireframe'):''].filter(Boolean).join('    ')
 b+=legends(legend,y)
 y+=24*Math.ceil(legend.length/4)
 if(extra){b+=tx(5,y+1,extra,12.7);y+=22}
 return svgFrame(b,1036,y+2,t('三维重建与切面','Reconstruction and cross sections'))
}

