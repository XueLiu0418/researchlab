import {t,zip,sha,save,csv,parseCSV} from './labkit.mjs?v=e0e05098b7eaa4'
import {decode,records} from './biomed-art.mjs?v=e0e05098b7eaa4'
import {unzipSync} from './vendor/research.mjs'
import {artPackage} from './analysis-plate.mjs?v=e0e05098b7eaa4'
export const publicBus=async name=>{
 const r=await fetch(new URL('./samples/bus-'+name,import.meta.url))
 if(!r.ok)throw Error(t('超声示例读取失败。','Ultrasound example unavailable.'))
 return r
}
const check=(cond,cn,en)=>{if(!cond)throw Error(t(cn,en))}
export const identifier=s=>'field-'+s.pixel_sha.slice(0,16)
export async function jobFiles(s,description,modality){
 const target=description.trim()
 check(target&&target.length<=640,'请填写简明的目标描述。','Enter a short target description.')
 const id=identifier(s),raw=decode(s.image)
 check(await sha(raw)===s.rgb_sha,'输入图像校验失败。','Input image checksum mismatch.')
 const r=await fetch(new URL('./vendor/segscale-runner.zip',import.meta.url))
 check(r.ok,'没有找到推理脚本。','Inference scripts are unavailable.')
 const all=unzipSync(new Uint8Array(await r.arrayBuffer()))
 const files={...all,'source.png':raw,'input.jsonl':JSON.stringify({image:'source.png',id,target,modality})+'\n',
   'job.json':JSON.stringify({id,target,modality,size:[s.shape[1],s.shape[0]],rgb_sha:s.rgb_sha,original_sha:s.raw_sha,code:s.code,checkpoint:s.weights},null,2)}
 if(s.demo)files['BUS-UCLM.json']=await (await publicBus('source.json')).text()
 return zip(files)
}
export function normalized(cur,x,y){
 return [x,y].map((z,i)=>Math.max(1,Math.min(1000,Math.round(1000*z/cur.shape[1-i]))))
}
export function rawPrediction(text,cur){
 const lines=text.split(/\r?\n/).filter(l=>l.trim())
 if(!lines.length||text.length>4000000)throw Error(t('检查预测文件大小和内容。','Check prediction file size and contents.'))
 let x
 try{x=JSON.parse(text)}catch{
    let list=lines.map(l=>JSON.parse(l))
    let records=list.filter(q=>q.id===identifier(cur))
    check(records.length===1,'多条预测中需要唯一匹配本图任务编号的记录。','Expected one result matching the current exported job ID.')
    x=records[0]
 }
 if(Array.isArray(x))return {method:'manual',text:JSON.stringify(x),unverified:true}
 check(x&&typeof x==='object'&&typeof x.prediction==='string'&&x.truncated===false&&x.finish_reason==='stop','只接收完整的 predictions.jsonl 记录。截断结果请保留在批量评估中。','Import a completed predictions.jsonl with finish_reason stop. Retain truncated cases in batch scoring.')
 const id=String(x.id||'')
 if(id.startsWith('field-'))check(id===identifier(cur),'该任务与当前图像不匹配。','This job ID does not match the selected image.')
 return {method:'prediction',text:x.prediction,truncated:false,finish_reason:'stop',unverified:id!==identifier(cur),id}
}
export function resultFiles(s,r,fig,job,trail){
 const {image,truth,valid,token,...source}=s
 const {mask,outlines,comparison,rings,...out}=r
 const files={...artPackage(fig),'mask.png':decode(mask),'outlines.png':decode(outlines),'comparison.png':decode(comparison),
 'contours.json':JSON.stringify(rings),'metadata.json':JSON.stringify({source,out,job,trail},null,2),
 'README.txt':t('本包含二维图像和标注，分享前检查是否包含个人信息。重建轮廓使用 1–1000 整数。输入像素摘要、版本、评价方法、有效范围和修订次序见 metadata.json。外部二值掩膜直接评分，简化轮廓往返可能损失细小结构。','This archive contains images and labels. Check for identifying details. Normalized polygon coordinates are integers from 1 to 1000. See metadata.json for digests, versions, domain and revisions. External masks are scored directly. Contour conversion may lose small structures.')+
 '\n\nhttps://github.com/script-Yang/SegScale/tree/'+s.code+'\nhttps://huggingface.co/yscript/SegScale/tree/'+s.weights+'\n'+(s.demo?'BUS-UCLM · Vallez et al. · 2025 · https://doi.org/10.17632/7fvgj4jsp7.3 · CC BY 4.0. Re-encoded, binary label, no cropping.':'')}
 if(s.truth)files['reference.png']=decode(s.truth)
 if(s.valid)files['valid.png']=decode(s.valid)
 return zip(files)
}
export function batchExample(){
 return zip({'cases.csv':csv([['id','case','truth','valid'],['image-01','case-A','reference01.png',''],['image-02','case-B','reference02.png','']]),
    'predictions.jsonl':[{id:'image-01',truncated:false,finish_reason:'stop',prediction:'[[[310,410],[430,505],[363,570]]]'}, {id:'image-02',truncated:true,finish_reason:'length',prediction:'[[[300,400]'}].map(d=>JSON.stringify(d)).join('\n'),
    'FORMAT.txt':'Fictitious schema only. Supply your own aligned reference masks. Merge multiple images from one case using the same case value. Never use this synthetic manifest for performance claims.'})
}
export async function batchPayload(selected){
 const f=selected
 check(f.table&&f.records&&f.maps?.length,'选择病例表、预测记录和参考掩膜。','Choose a case table, predictions and masks.')
 check(f.records.size<9500000&&f.table.size<1000000,'请缩小病例表和预测文件。','Reduce case and prediction file sizes.')
 const rows=parseCSV(await f.table.text()),lines=(await f.records.text()).split(/\r?\n/).filter(z=>z.trim()).map(z=>JSON.parse(z))
 const lookup=new Map(lines.map(q=>[String(q.id),q])),masks=new Map(f.maps.map(q=>[q.name,q]))
 check(lookup.size===lines.length&&masks.size===f.maps.length&&new Set(rows.map(q=>q.id)).size===rows.length,'请消除重复标识符和重复文件名。','Duplicate identifiers or file names.')
 check(rows.length>0&&rows.length<=500&&f.maps.reduce((s,k)=>s+k.size,0)<48000000,'批次限 500 条，掩膜总计小于 48 MB。','Use at most 500 records and under 48 MB of masks.')
 const form=new FormData(),added=new Map()
 const add=name=>{
    check(masks.has(name),'未找到 '+name,'Missing file '+name)
    if(!added.has(name)){
       const key='layer_'+added.size
       added.set(name,key);form.append(key,masks.get(name),key+'.png')
    }
    return added.get(name)
 }
 let missing=0
 const items=rows.map(r=>{
    check(r.id&&r.case&&r.truth,'需要 id、case、truth 列。','Provide id, case and truth for every image.')
    const p=lookup.get(r.id)
    if(!p)missing++
    return {id:r.id,case:r.case,truth:add(r.truth),...(r.valid?{valid:add(r.valid)}:{}),truncated:p?.truncated!==false,finish_reason:p?.finish_reason||'missing',prediction:typeof p?.prediction==='string'?p.prediction:''}
 })
 check(items.some(r=>lookup.has(r.id))&&lines.every(q=>rows.some(z=>z.id===String(q.id))),'病例表与预测编号没有对齐。','Align the case table and prediction IDs.')
 form.append('config',JSON.stringify({items}))
 return {form,missing}
}
