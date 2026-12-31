import {t} from './labkit.mjs?v=2828c03623818f'
import {unzipSync,strFromU8,Papa} from './vendor/research.mjs'
import {need} from './bio-parse.mjs?v=2828c03623818f'
export function xml(s){
 need(typeof s==='string'&&!/<!(?:doctype|entity)/i.test(s),'不支持的 XML。','Unsupported XML.')
 const d=new DOMParser().parseFromString(s,'application/xml')
 need(!d.querySelector('parsererror'),'XML 损坏，请重新保存文件。','Malformed XML. Save a new copy.')
 return d
}
export function xmlMap(raw,match,total=64000000,one=28000000){
 let all=0,count=0
 const files=unzipSync(raw,{filter:f=>{
  if(!match.test(f.name))return false
  all+=f.originalSize;count++
  need(f.originalSize<=one&&all<=total&&count<=420,'压缩包中的 XML 过大。','XML parts exceed the size limit.')
  return true
 }})
 const read=k=>{
   need(Object.hasOwn(files,k),'缺少必要的文档部件。','Missing document part.')
   return xml(strFromU8(files[k]))
 }
 read.has=k=>Object.hasOwn(files,k)
 read.keys=Object.keys(files)
 return read
}
export const tags=(node,key)=>node?[...node.getElementsByTagNameNS('*',key)]:[]
export const first=(node,key)=>node?.getElementsByTagNameNS('*',key)?.[0]
export function workbook(raw,sheet){
 const get=xmlMap(raw,/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/)
 const book=get('xl/workbook.xml'),rels=get('xl/_rels/workbook.xml.rels')
 const lookup=new Map(tags(rels,'Relationship').filter(q=>q.getAttribute('TargetMode')!=='External').map(q=>[q.getAttribute('Id'),q.getAttribute('Target')]))
 const items=tags(book,'sheet').filter(q=>!['hidden','veryHidden'].includes(q.getAttribute('state'))).map(q=>{
  const id=q.getAttribute('r:id')||Array.from(q.attributes).find(a=>a.localName==='id')?.value
  const target=lookup.get(id)||''
  return {name:q.getAttribute('name'),path:target.startsWith('/')?target.slice(1):'xl/'+target}
 }).filter(q=>/^xl\/worksheets\/sheet\d+\.xml$/.test(q.path))
 need(items.length,'没有可见的工作表。','No visible worksheet.')
 const chosen=items.find(q=>q.name===sheet)||items[0]
 let shared
 const joined=e=>tags(e,'t').map(x=>x.textContent).join('')
 const rows=[];let width=0,formula=0,count=0
 const indices=new Set()
 for(const row of tags(get(chosen.path),'row')){
   const ar=[]
   for(const cell of tags(row,'c')){
     const addr=cell.getAttribute('r')
     const parts=/^([A-Z]{1,3})\d+$/.exec(addr)
     need(parts&&!indices.has(addr),'工作表单元格编号异常。','Invalid cell address.')
     indices.add(addr)
     const i=[...parts[1]].reduce((x,a)=>x*26+a.charCodeAt(0)-64,0)-1
     const ty=cell.getAttribute('t'),v=first(cell,'v'),isFormula=first(cell,'f')
     if(isFormula){formula++;need(v&&v.textContent!=='','请先用 Excel 重算并保存公式，或导入纯值。','Recalculate and save formulas in Excel, or import values only.')}
     if(!v&&ty!=='inlineStr')continue
     need(++count<=900000&&i<3001&&ty!=='e','请检查工作表大小或错误单元格 '+addr+'。','Check workbook size or cell '+addr+'.')
     if(ty==='s'&&!shared)shared=tags(get('xl/sharedStrings.xml'),'si').map(joined)
     ar[i]=ty==='s'?shared[+v.textContent]:ty==='inlineStr'?joined(cell):v.textContent
   }
   if(ar.some(a=>String(a??'').trim())){width=Math.max(width,ar.length);rows.push(ar)}
 }
 need(rows.length>1&&width*rows.length<=1500000,'工作表需要表头和数据，且不超过 150 万格。','Include a header and at most 1.5 million cells.')
 return {text:Papa.unparse(rows.map(r=>Array.from({length:width},(_,i)=>r[i]??'')),{newline:'\n'}),sheets:items.map(q=>q.name),sheet:chosen.name,formula}
}
export async function openTable(file,sheet){
 need(file?.size<=32e6,'请选择不超过 32 MB 的文件。','Choose a file up to 32 MB.')
 const label=file.name.replace(/\.[^.]+$/,'')
 if(/\.xlsx$/i.test(file.name))return {label,...workbook(new Uint8Array(await file.arrayBuffer()),sheet)}
 need(!/\.(?:xls|xlsb|xlsm)$/i.test(file.name),'请另存为 XLSX 或 UTF-8 CSV。','Save as XLSX or UTF-8 CSV.')
 let text
 const raw=await file.arrayBuffer()
 try{text=new TextDecoder('utf-8',{fatal:true}).decode(raw)}
 catch{text=new TextDecoder('gb18030',{fatal:true}).decode(raw)}
 return {label,text}
}
