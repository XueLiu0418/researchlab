/* Only measured designs, image-free layout instructions and public study samples ship with the site. */
import {english,t,sha,utf8,zip} from './labkit.mjs?v=70f782790b3a66'
import {unzipSync,strFromU8} from './vendor/research.mjs'
const error=()=>Error(t('海报素材校验未通过，请刷新后再试。','Poster files did not pass verification. Reload and try again.'))
const expect=x=>{if(!x)throw error()}
let index,cache=new Map()
async function load(name,digest){
 const u=new URL('./artboards/'+name,import.meta.url)
 const res=await fetch(u,{credentials:'same-origin'})
 expect(res.ok)
 const bytes=new Uint8Array(await res.arrayBuffer())
 expect(bytes.length<25*1024**2&&await sha(bytes)===digest)
 return bytes
}
export function catalogue(){
 if(!index)index=load('editions.json','3d91a4df23f7abd886cf95038dc8705e629ff1dbd856494b910cef22db63dfcd')
  .then(b=>JSON.parse(strFromU8(b))).catch(e=>{index=null;throw e})
 return index
}
async function bundle(name){
 if(!cache.has(name)){
   const job=(async()=>{
     const manifests=(await catalogue()).archives
     expect(Object.hasOwn(manifests,name)&&/^[\w.-]+\.zip$/.test(name))
     return unzipSync(await load(name,manifests[name]))
   })()
   cache.set(name,job)
   job.catch(()=>cache.delete(name))
 }
 return cache.get(name)
}
export async function fetchPlate(code,preview=false){
 expect(/^0[1-6]-(A0|90)-(L|P)$/.test(code))
 const file=(preview?'preview-':'frames-')+code.slice(3)+(preview?(english()?'-en':'-zh'):'')+'.zip'
 const bytes=(await bundle(file))[code+'.png']
 expect(bytes&&bytes.length>10&&bytes[0]===137&&bytes[1]===80)
 return bytes
}
export const sourceURL=code=>/^0[1-6]-(A0|90)-(L|P)$/.test(code)?'https://github.com/XueLiu0418/researchlab-library/raw/refs/heads/main/items/'+code+'.pptx':''
export async function withEditablePlates(pptx,info){
 if(!info||!sourceURL(info.code))return pptx
 let parts
 try{parts=await bundle('deco.zip')}catch{return pptx}
 const native=JSON.parse(strFromU8(parts['plates.json']))[info.code]
 if(!native||native.id!==info.checks[2])return pptx
 const files=unzipSync(pptx),file='ppt/slides/slide1.xml',links='ppt/slides/_rels/slide1.xml.rels'
 let xml=strFromU8(files[file]),rels=strFromU8(files[links])
 const match=xml.match(/<p:pic>[\s\S]*?<\/p:pic>/)
 if(!match||!match[0].includes('name="_design"'))return pptx
 const rid=match[0].match(/r:embed="(rId\d+)"/)?.[1]
 if(!rid)return pptx
 const link=rels.match(new RegExp('<Relationship Id="'+rid+'" [^>]+?/>'))?.[0],path=link?.match(/Target="\.\.\/media\/([\w.-]+\.png)"/)?.[1]
 if(!path)return pptx
 rels=rels.replace(link,'')
 delete files['ppt/media/'+path]
 xml=xml.replace(match[0],()=>native.shapes)
 if(native.bg)xml=xml.replace(/<p:bg>[\s\S]*?<\/p:bg>/,()=>native.bg)
 native.images.forEach((key,i)=>{
   expect(/^[a-f0-9]{16}\.(png|jpeg)$/.test(key)&&parts[key])
   const m='plate-'+key
   files['ppt/media/'+m]=parts[key]
   rels=rels.replace('</Relationships>','<Relationship Id="rIdNative'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/'+m+'"/></Relationships>')
 })
 files[file]=utf8(xml);files[links]=utf8(rels);files['ppt/theme/theme1.xml']=utf8(native.theme)
 return zip(files)
}
