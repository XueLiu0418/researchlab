import {t,sha,english} from './labkit.mjs?v=e0e05098b7eaa4'
import {unzipSync,strFromU8,Papa} from './vendor/research.mjs'
import {need} from './bio-parse.mjs?v=e0e05098b7eaa4'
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

// Workbooks stay on this device. Never evaluate formulas, embedded objects or links.
// Only inflate the selected sheet. Row tokens avoid a 1.5 M-node DOM on mobile.
export const tableLimits={bytes:100*1024**2,rows:500000,fields:1000,cells:10000000}
const supported=/\.(?:csv|tsv|xlsx|txt)$/i
export const protectedName=v=>/^(?:name|patient[._ ]?name|full[._ ]?name|mrn|medical[._ ]?record[._ ]?(?:number|no)|date[._ ]?of[._ ]?birth|dob|birthdate|e-?mail|(?:mobile|telephone|phone)(?:[._ ]?(?:num|no|number))?|address|national[._ ]?id|身份证(?:号|号码)?|病历(?:号|编号)|病案(?:号|编号)|住院号|患者姓名|真实姓名|姓名|家庭住址|地址|出生日期|出生年月日|联系电话|联系方式|手机(?:号|号码)?|电话(?:号|号码)?|邮箱|邮箱地址)$/i.test(String(v??'').replace(/[\s\u3000]+/g,' ').trim().replace(/[（(].*$/,'').trim())
const keyDanger=v=>/^(?:[=\-+@\s＝＋－＠]|prototype$|__proto__$|constructor$)/i.test(v)||Object.hasOwn(Object.prototype,v)
const clean=s=>String(s??'').replace(/[\u200b\u2060\ufeff]/g,'').replace(/[\x00-\x1f\x7f]+/g,' ').replace(/\s+/g,' ').trim()
const unsafeMarkup=/<!(?:DOCTYPE|ENTITY)/i
const checkedXML=bytes=>{
 const s=strFromU8(bytes)
 need(!unsafeMarkup.test(s)&&!/\0/.test(s),'表格 XML 不受支持。','Unsupported workbook XML.')
 return s
}
export function columnLetter(n){
 let k=n+1,out=''
 for(;k>0;k=Math.floor((k-1)/26))out=String.fromCharCode(65+(k-1)%26)+out
 return out
}
function colNo(s){
 let n=0
 for(let i=0;i<s.length;i++)n=n*26+s.charCodeAt(i)-64
 return n-1
}
const ent={lt:'<',gt:'>',quot:'"',apos:"'",amp:'&'}
function decode(s){
 if(!s)return ''
 if(s.includes('&'))s=s.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[\da-fA-F]+);/g,(_,k)=>ent[k]??String.fromCodePoint(k[1]==='x'?parseInt(k.slice(2),16):Number(k.slice(1))))
 return s.includes('_x')?s.replace(/_x([0-9a-fA-F]{4})_/g,(_,k)=>String.fromCharCode(parseInt(k,16))):s
}
const attr=(attrs,k)=>decode(new RegExp('(?:^|\\s)'+k+'\\s*=\\s*["\\x27]([^"\\x27]*)["\\x27]').exec(attrs)?.[1])
const textRuns=s=>{
 let text=''
 for(const m of s.replace(/<rPh\b[^>]*>[\s\S]*?<\/rPh>/g,'').matchAll(/<t(?:\s[^>]*?)?>([\s\S]*?)<\/t>/g))text+=decode(m[1])
 return text
}
const simpleTags=(s,n)=>Array.from(s.matchAll(new RegExp('<'+n+'\\b([^>]*?)\\/?\\s*>','g')),m=>m[1])
const unprefix=s=>/<\w+:(?:worksheet|workbook|sst|Relationships|styleSheet)\b/.test(s)?s.replace(/(<\/?)[\w.-]+:/g,'$1'):s
function part(bytes,select,max=18e6){
 let total=0
 const out=unzipSync(bytes,{filter:e=>{
   if(!select(e.name))return false
   total+=e.originalSize
   need(total<=max,'该工作表展开后过大。可按列另存为 CSV 再导入。','Expanded worksheet is too large. Export selected fields to CSV.')
   return true
 }})
 return key=>{
   need(Object.hasOwn(out,key),'Excel 缺少工作表部件。','Missing XLSX part.')
   return unprefix(checkedXML(out[key]))
 }
}
function bookInfo(bytes){
 const load=part(bytes,k=>/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels)$/.test(k))
 const book=load('xl/workbook.xml')
 const targets=new Map(simpleTags(load('xl/_rels/workbook.xml.rels'),'Relationship').filter(s=>!/^External$/i.test(attr(s,'TargetMode'))).map(s=>[attr(s,'Id'),attr(s,'Target')]))
 const sheets=simpleTags(book,'sheet').filter(s=>!['hidden','veryHidden'].includes(attr(s,'state'))).map(s=>{
   const k=attr(s,'r:id')||attr(s,'[\\w.-]+:id')
   const p=targets.get(k)||''
   return {name:attr(s,'name'),path:p.startsWith('/')?p.slice(1):'xl/'+p.replace(/^\.\//,'')}
 }).filter(q=>/^xl\/worksheets\/[\w.-]+\.xml$/.test(q.path))
 need(sheets.length,'未找到可见的 Excel 工作表。','No visible worksheet.')
 const calc=simpleTags(book,'calcPr')[0]||''
 return {sheets,epoch:/^(?:1|true)$/i.test(attr(simpleTags(book,'workbookPr')[0]||'','date1904')),manual:attr(calc,'calcMode')==='manual'}
}
function styleInfo(s){
 if(!s)return []
 const custom=new Map(simpleTags(s,'numFmt').map(a=>[+attr(a,'numFmtId'),attr(a,'formatCode')]))
 return simpleTags(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(s)?.[1]||'','xf').map(f=>{
   const i=+attr(f,'numFmtId'),pat=(custom.get(i)||'').split(';')[0].replace(/"[^"]*"|\\.|(?:\[[^\]]*\])/g,'')
   if(/^0{2,32}$/.test(pat))return pat.length
   if((i>=14&&i<=17)||i===22||(i>=27&&i<=31)||i===36||(i>=50&&i<=58)||/[yd]/i.test(pat))return 'date'
   if([18,19,20,21,45,46,47].includes(i)||/[hs]/i.test(pat))return 'time'
   return null
 })
}
function displayCell(value,fmt,epoch){
 if(!fmt||value===''||!Number.isFinite(+value))return value
 if(typeof fmt==='number')return /^\d+$/.test(value)?value.padStart(fmt,'0'):value
 if(+value<0||+value>2958465||fmt==='time'&&+value>=1)return value
 const d=+value
 if(fmt==='date'&&!epoch&&Math.floor(d)===60)return value
 const instant=new Date(Math.round((d-(epoch?24107:d<60?25568:25569))*86400000)).toISOString()
 if(fmt==='time'||d<1)return instant.slice(11,19)+(instant.slice(20,23)!=='000'?instant.slice(19,23):'')
 return instant.slice(0,10)+(instant.slice(11,23)==='00:00:00.000'?'':' '+instant.slice(11,19))
}
function readSheet(bytes,book,which){
 const target=book.sheets.find(q=>q.name===which)||book.sheets[0]
 let shared=[],styles=[]
 let expanded=0
 const parts=unzipSync(bytes,{filter:p=>{
  if(![target.path,'xl/styles.xml','xl/sharedStrings.xml'].includes(p.name))return false
  expanded+=p.originalSize
  need(expanded<=420*1024**2&&p.originalSize<377*1024**2,'该工作表解压后超过浏览器限制，请选择所需列并保存成 CSV。','Expanded worksheet exceeds browser memory limits. Save the needed columns as CSV.')
  return true
 }})
 const take=name=>{
  const data=parts[name]
  if(!data)return ''
  delete parts[name]
  return unprefix(checkedXML(data))
 }
 const strings=take('xl/sharedStrings.xml')
 for(const m of strings.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g))shared.push(textRuns(m[1]||''))
 styles=styleInfo(take('xl/styles.xml'))
 const xml=take(target.path)
 need(/<\/worksheet\s*>/.test(xml),'无法读取所选工作表。','Unreadable worksheet.')
 const spans=[]
 for(const s of simpleTags(xml,'mergeCell')){
    const q=/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(attr(s,'ref'))
    if(q)spans.push([colNo(q[1]),+q[2],colNo(q[3]),+q[4]])
 }
 const rows=[],numbers=[],tally=[],issues=[]
 let width=0,cellCount=0,lastLine=0,formula=0
 for(const rr of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row\s*>)/g)){
    const line=+(rr[1].match(/\br=["'](\d+)["']/)?.[1]||lastLine+1)
    need(line>lastLine&&line<=1048576,'Excel 中的行号异常。','Invalid worksheet row number.')
    lastLine=line
    if(!rr[2])continue
    const row=[]
    let last=-1,hasIssue=false
    for(const cm of rr[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c\s*>)/g)){
      const attrs=cm[1],body=cm[2]||'',a=/\br=["']([A-Z]{1,3})(\d+)["']/.exec(attrs)
      const i=a?colNo(a[1]):last+1
      if(i<=last||a&&+a[2]!==line)throw Error(t('Excel 单元格顺序或编号异常，第 ','Unexpected cell order or address at row ')+line)
      last=i
      if(!body)continue
      const ty=/\bt=["'](\w+)["']/.exec(attrs)?.[1]||'n'
      const fn=/<f(?:\s|\/?>)/.test(body)
      const v=/<v(?:\s[^>]*)?>([^<]*)<\/v\s*>/.exec(body)
      if(!v&&!fn&&ty!=='inlineStr'&&ty!=='e')continue
      const addr=()=>columnLetter(i)+line
      if(i>=tableLimits.fields)throw Error(t('超出 1,000 列，首个超限单元格为 ','More than 1,000 columns. First excess cell ')+addr())
      if(++cellCount>tableLimits.cells+3000)throw Error(t('工作表超过 1,000 万个单元格。','Worksheet exceeds 10 million cells.'))
      const stat=(tally[i]??={formula:0,cached:0,emptyResult:0,unresolved:0,errors:0,addresses:[]})
      let x=v?decode(v[1]):''
      if(fn){formula++;stat.formula++}
      if(ty==='e'||(fn&&x===''&&!(ty==='str'&&/<v(?:\s|\/?>)/.test(body)))){
        const reason=ty==='e'?'errors':'unresolved'
        stat[reason]++;hasIssue=true
        if(stat.addresses.length<9)stat.addresses.push(addr())
        if(issues.length<160)issues.push({cell:addr(),type:reason})
        x=''
      }else{
        if(fn){stat.cached++;if(x==='')stat.emptyResult++}
        if(ty==='s'){
         need(/^\d+$/.test(x)&&+x<shared.length,'共享字符串索引异常。','Invalid shared string.')
         x=shared[+x]
        }else if(ty==='inlineStr')x=textRuns(body)
        else if(ty==='n'&&styles.length&&attrs.includes('s=')){
          const id=/\bs=["'](\d+)["']/.exec(attrs)
          if(id){
            const fmt=styles[+id[1]]
            if(fmt==='date'&&x!==''&&Number(x)===0){
              stat.zeroDate=(stat.zeroDate||0)+1
              ;(row.zeroDate??=new Set()).add(i)
            }
            x=displayCell(x,fmt,book.epoch)
          }
        }
      }
      row[i]=x
    }
    if(hasIssue||row.some(x=>x!==''&&String(x).trim())){
      rows.push(row);numbers.push(line);width=Math.max(width,row.length)
      need(rows.length<=tableLimits.rows+300,'工作表记录太多，请选择所需行。','Too many worksheet rows.')
    }
 }
 return {rows,numbers,width,formula,tally,issues,spans,manual:book.manual,sheets:book.sheets.map(x=>x.name),sheet:target.name,format:'xlsx'}
}

function textBody(raw){
 if(raw[0]===0xff&&raw[1]===0xfe)return new TextDecoder('utf-16le').decode(raw)
 if(raw[0]===0xfe&&raw[1]===0xff)return new TextDecoder('utf-16be').decode(raw)
 try{return new TextDecoder('utf-8',{fatal:true}).decode(raw)}
 catch{return new TextDecoder('gb18030',{fatal:true}).decode(raw)}
}
function readDelimited(raw,fileName){
 const source=textBody(raw)
 need(source&&!source.includes('\x00'),'请使用 CSV、TSV 或 XLSX 文件。','Use CSV, TSV or XLSX.')
 const declared=/^sep=([,;\t])\r?\n/i.exec(source)
 const text=declared?source.slice(declared[0].length):source
 const firstLines=text.split(/\r\n|\n|\r/,8)
 const sample=firstLines.slice(0,8).filter(Boolean)
 const sep=declared?.[1]||Papa.parse(sample.join('\n'),{delimitersToGuess:[',','\t',';'],skipEmptyLines:'greedy'}).meta.delimiter||','
 const rows=[],numbers=[]
 let width=0,line=0
 const q=Papa.parse(text,{header:false,delimiter:sep,skipEmptyLines:false,step(result){
   line++
   if(result.errors?.some(e=>e.type==='Quotes'))throw Error(t('第 '+line+' 条记录的引号未闭合或位置错误。','Check quotation marks in record '+line+'.'))
   const a=result.data
   if(!a.some(k=>String(k).trim()))return
   width=Math.max(width,a.length)
   if(width>tableLimits.fields||rows.length>tableLimits.rows+300||a.length*rows.length>tableLimits.cells+3000)throw Error(t('最多 50 万行、1,000 列、1,000 万格。','Maximum 500,000 rows, 1,000 columns and 10 million cells.'))
   rows.push(a);numbers.push(line)
 }})
 need(!q.errors?.some(e=>e.type==='Quotes'),'请核对引号。','Check quotes.')
 return {rows,numbers,width,formula:0,tally:[],issues:[],spans:[],format:'text',delimiter:sep,text,sheets:[],sheet:''}
}
function initialHeader(a){
 const last=Math.min(30,a.rows.length-1)
 const score=row=>row.filter(s=>s!=null&&String(s).trim()).length
 const widths=a.rows.slice(0,Math.min(a.rows.length,22)).map(score).sort((a,b)=>a-b)
 const n=widths[Math.floor(widths.length*.7)]||0
 let i=0
 // A title or note with a lone entry is a candidate, never silently discarded.
 if(n>1){
   while(i<last&&score(a.rows[i])<=Math.max(1,.18*n))i++
   if(i>=last)i=0
 }
 const r=a.numbers[i]
 const merged=a.spans.some(([x,y,u])=>y===r&&u>x)
 const depth=merged&&i+2<a.rows.length&&a.rows[i+1].filter(x=>x&&!/^[\d.]+$/.test(x)).length>1?2:1
 return {header:i,depth}
}
function details(a,options={}){
 need(a.rows.length>1,'所选工作表没有数据行。可切换其他工作表。','No observations on this sheet. Try another worksheet.')
 const {header,depth}=options.header==null?initialHeader(a):options
 need(Number.isInteger(header)&&header>=0&&Number.isInteger(depth)&&depth>=1&&depth<=4&&header+depth<a.rows.length,'请选择表头所在的行并保留至少一条数据。','Select a header and leave at least one observation.')
 const names=[],counts=new Map(),seen=new Set(),first=header+depth
 const pieces=a.rows.slice(header,first).map(r=>r.slice())
 for(const [j,y,k,v]of a.spans){
   const iy=a.numbers.indexOf(y,header)
   if(iy<header||iy>=first||j>=a.width)continue
   const title=pieces[iy-header][j]
   if(!title)continue
   for(let n=iy;n<first&&a.numbers[n]<=v;n++)for(let c=j;c<=Math.min(k,a.width-1);c++)pieces[n-header][c]||=title
 }
 const used=new Array(a.width).fill(false)
 for(let i=first;i<a.rows.length;i++){
   const row=a.rows[i]
   for(let j=0;j<row.length;j++)if(!used[j]&&row[j]!=null&&String(row[j]).trim())used[j]=true
 }
 for(let j=0;j<a.width;j++){
   const raw=pieces.map(r=>r[j]??'').join(' / ')
   const path=[...new Set(pieces.map(r=>clean(r[j])).filter(Boolean))]
   const name=path.join(' · ')
   if(name)counts.set(name,(counts.get(name)||0)+1)
   names.push({raw,name,direct:path.some(protectedName)})
 }
 const columns=names.map(({name:k,raw,direct},index)=>{
  const column=columnLetter(index),reasons=[]
  let name=k
  if(direct)reasons.push('direct')
  if(!name)reasons.push('blank')
  if(!name&&!used[index]&&!a.tally[index]?.formula&&!a.tally[index]?.errors)reasons.push('empty')
  if((counts.get(k)||0)>1)reasons.push('repeat')
  if(k.length>80)reasons.push('long')
  if(k&&keyDanger(k))reasons.push('unsafe')
  if(k!==raw&&k)reasons.push('spaces')
  if(!name)name='field_'+column
  else if(keyDanger(name))name='var_'+name
  if(name.length>80||counts.get(k)>1)name=name.slice(0,70).trim()+' ['+column+']'
  const base=name.slice(0,70)
  for(let n=2;seen.has(name);n++)name=base+'_'+n
  seen.add(name)
  if(name!==raw&&!reasons.length)reasons.push('repeat')
  const stats=a.tally[index]||{}
  return {column,index,raw,header:k,name,direct,skip:direct||reasons.includes('empty'),reasons,used:used[index],...stats}
 })
 const tally=key=>columns.reduce((n,r)=>n+(r[key]||0),0)
 const widths=columns.filter(c=>!c.skip).length
 let uneven=0,firstBad=0
 if(a.format==='text'){
  const n=pieces.at(-1).length
  for(let j=first;j<a.rows.length;j++)if(a.rows[j].length!==n){uneven++;firstBad||=a.numbers[j]}
 }
 const rows=a.rows.length-first
 need(rows<=tableLimits.rows&&widths*rows<=tableLimits.cells,'请控制在 50 万行、1,000 列、1,000 万格内。','Up to 500,000 rows, 1,000 columns and 10 million cells.')
 const p={format:a.format,sheet:a.sheet,sheets:a.sheets,header,depth,sheetRow:a.numbers[header],top:a.numbers.slice(0,Math.min(200,a.rows.length-1)),first,rows,columns,formula:a.formula,cached:tally('cached'),zeroDate:tally('zeroDate'),emptyResult:tally('emptyResult'),unresolved:tally('unresolved'),errors:tally('errors'),issues:a.issues,uneven,firstBad,manual:!!a.manual}
 p.needsReview=!!(p.zeroDate||p.formula||p.errors||a.sheets.length>1||columns.some(c=>c.reasons.length)||uneven||header||depth>1||a.numbers[0]!==1)
 return p
}
function materialize(a,plan,choice={}){
 const {first,sheet,sheets,formula,columns,header,depth}=plan
 const keep=columns.filter(c=>!c.direct&&!(choice.skip?.includes(c.index)??c.skip))
 const labels=keep.map(c=>clean(choice.names?.[c.index]??c.name))
 need(labels.length&&labels.every(k=>k&&k.length<=80&&!keyDanger(k)&&!protectedName(k)),'至少选择一列，保留列须有合法字段名，长度不超过 80 字。','Choose at least one field and use valid names up to 80 characters.')
 need(new Set(labels).size===labels.length,'列名仍有重复，请核对保留字段。','Check selected fields for duplicate names.')
 const bad=keep.reduce((u,c)=>u+(c.errors||0)+(c.unresolved||0),0)
 need(!bad||choice.missing===true,'请确认将错误或无缓存的单元格按缺失值处理，或排除相应列。','Confirm missing values for errors and uncached results or omit the affected fields.')
 need(!keep.some(c=>c.formula)||choice.cached===true,'请核对工作簿已重算并确认读取已保存的公式结果。','Confirm the workbook has been recalculated and use saved results.')
 need(!plan.uneven||choice.pad===true,'列数不一致，请核查分隔符并确认对齐。','Inconsistent record widths. Check the delimiter before proceeding.')
 need(keep.length*plan.rows<=tableLimits.cells,'表格超过 1,000 万格。','More than 10 million cells.')
 let rows=0,zeroMissing=0,empty=0
 const ids=keep.map(c=>c.index)
 const chunks=[]
 // Serialize in batches to keep the memory bound independent of the XML and table sizes.
 for(let start=first;start<a.rows.length;start+=2048){
   const batch=[]
   for(let n=start;n<Math.min(start+2048,a.rows.length);n++){
     const src=a.rows[n]
     const r=ids.map(i=>{
       if(choice.zeroMissing&&src.zeroDate?.has(i)){zeroMissing++;return ''}
       return src[i]??''
     })
     if(r.some(x=>String(x).trim())){batch.push(r);rows++}else empty++
   }
   if(batch.length)chunks.push(Papa.unparse(batch,{newline:'\n'}))
 }
 need(rows>0,'所选字段没有有效数据。','No data in the selected fields.')
 const mapping=columns.map(c=>({column:c.column,original:c.raw,field:labels[ids.indexOf(c.index)]??'',excluded:!ids.includes(c.index),reasons:c.reasons,formula:c.formula||0,emptyResult:c.emptyResult||0,zeroDate:c.zeroDate||0,errors:c.errors||0,unresolved:c.unresolved||0,addresses:c.addresses||[]}))
 const audit={sheet,header:plan.sheetRow,depth,sourceRows:plan.rows,rows,blankAfterChoice:empty,sourceColumns:columns.length,fields:labels.length,formula,cached:plan.cached,emptyResult:plan.emptyResult,errors:plan.errors,unresolved:plan.unresolved,asMissing:bad+zeroMissing,zeroDate:plan.zeroDate,zeroMissing,mapping,ignored:columns.length-labels.length}
 return {sheet,sheets,formula,headers:labels,rows,text:Papa.unparse([labels])+'\n'+chunks.join('\n'),audit}
}
export function tableReader(raw,name){
 const xlsx=/\.xlsx$/i.test(name)
 const book=xlsx?bookInfo(raw):null
 let data,plan
 const scan=(opts={})=>{
   if(!data||opts.sheet!=null&&opts.sheet!==data.sheet){
    data=null
    data=xlsx?readSheet(raw,book,opts.sheet):readDelimited(raw,name)
   }
   if(data.rows.length<2&&data.sheets.length>1)return plan={sheet:data.sheet,sheets:data.sheets,rows:0,columns:[],empty:true,needsReview:true,top:[]}
   plan=details(data,opts)
   return plan
 }
 return {scan,finish:(q={})=>{
   need(plan&&!plan.empty,'请选择有数据的工作表。','Choose a sheet containing data.')
   const result=materialize(data,plan,q)
   data=null
   return result
 }}
}
// For non-interactive consumers require an explicit policy when formulas, empty headers or errors occur.
export function workbook(raw,sheet,choice={}){
 const r=tableReader(raw,'data.xlsx'),plan=r.scan({sheet,...choice})
 need(!plan.needsReview||choice.confirmed===true||(sheet&&plan.sheets.length>1&&!plan.errors&&!plan.formula&&!plan.columns.some(c=>c.reasons.length)&&!plan.header&&plan.depth===1),'请在导入预览中核对表头、公式和异常单元格。','Review headers, formulas and any cell errors.')
 return r.finish(choice)
}
const workerContext=typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope&&self.name==='researchlab-sheet'
if(workerContext){
 let reader
 self.onmessage=async ev=>{
   const {id,method,opts,file,lang}=ev.data
   try{
     self.LabLang={current:lang}
     if(file)reader=tableReader(new Uint8Array(await file.arrayBuffer()),file.name)
     self.postMessage({id,result:reader[method](opts)})
   }catch(e){self.postMessage({id,error:String(e.message||e)})}
 }
}
export const tableAudits=new WeakMap()
export async function openTable(file,sheet,policy){
 need(file?.size<=tableLimits.bytes,'请选择 100 MB 以内的文件。','Choose a file up to 100 MB.')
 need(supported.test(file.name),'请另存为 XLSX、CSV 或 TSV。','Save as XLSX, CSV or TSV.')
 const label=file.name.replace(/\.[^.]+$/,'')
 const original=tableAudits.get(file)
 if(original&&/\.csv$/i.test(file.name))return {text:await file.text(),label,formula:original.formula,sheet:original.sheet,sheets:[],audit:original}
 let worker,reader,i=0,stopped=false,interrupt
 const stop=reason=>{worker?.terminate();stopped=true;if(reason)interrupt?.(reason)}
 const request=async(method,opts={})=>{
   const id=++i
   need(!stopped,'读取已取消。','Reading cancelled.')
   if(!worker){
     reader??=tableReader(new Uint8Array(await file.arrayBuffer()),file.name)
     return reader[method](opts)
   }
   return new Promise((ok,fail)=>{
     interrupt=fail;worker.onmessage=ev=>{
       if(ev.data.id!==id)return
       if(ev.data.error)fail(Error(ev.data.error))
       else ok(ev.data.result)
     }
     worker.onerror=()=>fail(Error(t('读取线程未能完成，请重试或使用 CSV。','The reader stopped. Try again or use a CSV file.')))
     worker.postMessage({id,method,opts,lang:english()?'en':'zh',file:id===1?file:null})
   })
 }
 const ui=typeof document!=='undefined'&&!policy
 const sheetUI=ui?await import('./sheet-review.mjs?v=e0e05098b7eaa4'):null
 const progress=ui&&(/\.xlsx$/i.test(file.name)||file.size>3e6)?sheetUI.progress(file,stop):null
 try{
   if(ui&&typeof Worker!=='undefined'&&typeof File!=='undefined'&&file instanceof File&&typeof window!=='undefined'&&window.Worker===Worker&&typeof window.Worker?.prototype?.addEventListener==='function'&&(file.size>400000||/\.xlsx$/i.test(file.name))){
     try{worker=new Worker(new URL('./sheet-in.mjs?v=e0e05098b7eaa4',import.meta.url),{type:'module',name:'researchlab-sheet'})}catch{}
   }
   let plan
   try{plan=await request('scan',{sheet,...policy})}
   catch(err){
     if(stopped||!worker||!/(读取线程|reader stopped|clone)/i.test(err.message))throw err
     worker.terminate();worker=null
     plan=await request('scan',{sheet,...policy})
   }
   progress?.remove()
   let result
   if(ui&&(plan.needsReview||plan.format==='xlsx'&&!sheet)){
     result=await sheetUI.review(file,plan,request)
   }else{
     need(!plan.needsReview||policy?.confirmed,'此文件需要核对表头或公式。','Header or formula review required.')
     result=await request('finish',policy)
   }
   return {label,...result}
 }finally{progress?.remove();stop()}
}
export async function prepareTableFile(file,policy){
 if(!file||!supported.test(file.name)||tableAudits.has(file))return file
 const q=await openTable(file,undefined,policy)
 if(!/\.xlsx$/i.test(file.name)&&q.audit.header===1&&q.audit.depth===1&&q.audit.fields===q.audit.sourceColumns&&q.audit.mapping.every(c=>!c.reasons.length)&&/\.csv$/i.test(file.name)){
   const raw=await file.text()
   if(raw.replace(/^\ufeff/,'').replace(/\r\n/g,'\n').trimEnd()===q.text.trimEnd()){
    tableAudits.set(file,q.audit)
    return file
   }
 }
 const normalized=new File([q.text],q.label+'.csv',{type:'text/csv'})
 tableAudits.set(normalized,q.audit)
 return normalized
}
