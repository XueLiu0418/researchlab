// Small editable OpenXML tables. All user text is escaped. No formulas, macros or external relationships.
import {h,t,zip} from './labkit.mjs?v=2828c03623818f'
import {cleanCSV} from './fabric-engine.mjs?v=2828c03623818f'
const esc=x=>h(x).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')
const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const ns='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
export const wordNs='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const rels=a=>xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+a.map(([type,url],i)=>`<Relationship Id="rId${i+1}" Type="${ns}/${type}" Target="${url}"/>`).join('')+'</Relationships>'
const types=(dir,items)=>xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+items.map(([name,content])=>`<Override PartName="/${dir}/${name}.xml" ContentType="application/vnd.openxmlformats-officedocument.${content}+xml"/>`).join('')+'</Types>'
export const editableDoc=content=>zip({'[Content_Types].xml':types('word',[['document','wordprocessingml.document.main']]),'_rels/.rels':rels([['officeDocument','word/document.xml']]),'word/document.xml':xml+`<w:document xmlns:w="${wordNs}" xmlns:r="${ns}"><w:body>${content}</w:body></w:document>`})
function para(value,{size=19,bold=false,ink='182536',indent=0,before=0,after=40,right=false,keep=false,italic=false}={}){
 return `<w:p><w:pPr>${keep?'<w:keepNext/>':''}<w:spacing w:before="${before}" w:after="${after}" w:line="260" w:lineRule="auto"/><w:ind w:left="${indent}"/><w:jc w:val="${right?'right':'left'}"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Microsoft YaHei"/>${bold?'<w:b/>':''}${italic?'<w:i/>':''}<w:color w:val="${ink}"/><w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${esc(value)}</w:t></w:r></w:p>`
}
export function tableWord(q){
 const wide=q.heads.length>5,width=wide?15118:10084
 const breaks=q.heads.length>9
 const columns=breaks?Array.from({length:Math.ceil((q.heads.length-1)/7)},(_,j)=>[0,...q.heads.map((_,i)=>i).slice(1+j*7,8+j*7)]):[q.heads.map((_,i)=>i)]
 let doc=''
 columns.forEach((cols,i)=>{
  const col0=Math.round(width*(cols.length>3?.24:.41)),col=Math.floor((width-col0)/(cols.length-1))
  const widths=cols.map((_,j)=>j?col:col0)
  function line(k,n){return `<w:${k} w:val="single" w:sz="${n}" w:color="233246"/>`}
  const tr=(a,tag)=>`<w:tr><w:trPr><w:cantSplit/>${tag==='head'?'<w:tblHeader/>':''}</w:trPr>${cols.map((j,u)=>{
   const head=tag==='head',soft=tag==='missing'||tag==='safe'
   const cell=para(a[j],{size:soft?16:cols.length>6?17:19,bold:head||tag==='section'||!j&&tag==='variable',indent:!j&&['level','missing'].includes(tag)?240:0,right:!!j,before:head?66:22,after:head?60:22,ink:soft?'4B5C70':'182536',keep:tag==='variable'||tag==='section',italic:soft})
   return `<w:tc><w:tcPr><w:tcW w:w="${widths[u]}" w:type="dxa"/>${head?'<w:tcBorders>'+line('bottom',6)+'</w:tcBorders>':''}</w:tcPr>${cell}</w:tc>`
  }).join('')}</w:tr>`
  if(i)doc+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
  doc+=para(q.title+(breaks?' ('+(i+1)+'/'+columns.length+')':''),{size:24,bold:true,keep:true,after:130})
  doc+=`<w:tbl><w:tblPr><w:tblW w:w="${width}" w:type="dxa"/><w:tblBorders>${line('top',12)}${line('bottom',10)}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${widths.map(v=>'<w:gridCol w:w="'+v+'"/>').join('')}</w:tblGrid>${tr(q.heads,'head')}${q.rows.map(r=>tr(r.cells,r.tag)).join('')}</w:tbl>`
 })
 return editableDoc(doc+q.notes.map((v,i)=>para(v,{size:17,before:i?10:90,ink:'35445C'})).join('')+`<w:sectPr><w:pgSz w:w="${wide?16838:11906}" w:h="${wide?11906:16838}" w:orient="${wide?'landscape':'portrait'}"/><w:pgMar w:top="1000" w:left="850" w:right="850" w:bottom="1000" w:header="480" w:footer="480" w:gutter="0"/></w:sectPr>`)
}
const col=j=>j<26?String.fromCharCode(65+j):col(Math.floor(j/26)-1)+col(j%26)
export function workbookFile(sheets){
 const m='http://schemas.openxmlformats.org/spreadsheetml/2006/main',items=Object.entries(sheets).filter(([k,v])=>v?.length)
 const files={
 '[Content_Types].xml':types('xl',[['workbook','spreadsheetml.sheet.main'],['styles','spreadsheetml.styles'],...items.map((_,i)=>['worksheets/sheet'+(i+1),'spreadsheetml.worksheet'])]),
 '_rels/.rels':rels([['officeDocument','xl/workbook.xml']]),
 'xl/_rels/workbook.xml.rels':rels([...items.map((_,i)=>['worksheet','worksheets/sheet'+(i+1)+'.xml']),['styles','styles.xml']]),
 'xl/workbook.xml':xml+`<workbook xmlns="${m}" xmlns:r="${ns}"><sheets>${items.map(([k],i)=>`<sheet name="${esc(k)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`,
 'xl/styles.xml':xml+`<styleSheet xmlns="${m}"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FF193255"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="2"><border/><border><bottom style="thin"><color rgb="FF26466B"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`}
 items.forEach(([,sheet],i)=>{
  const n=Math.max(...sheet.slice(0,3000).map(a=>a.length)),lens=Array.from({length:n},(_,j)=>Math.min(n===1?110:j?45:60,Math.max(n===1?90:j?17:29,...sheet.slice(0,300).map(row=>String(row[j]??'').replace(/[^\x00-\x7f]/g,'aa').length+3))))
  files['xl/worksheets/sheet'+(i+1)+'.xml']=xml+`<worksheet xmlns="${m}"><sheetViews><sheetView workbookViewId="0"><pane xSplit="${n>1?1:0}" ySplit="1" topLeftCell="${n>1?'B':'A'}2" activePane="${n>1?'bottomRight':'bottomLeft'}" state="frozen"/></sheetView></sheetViews><cols>${lens.map((v,j)=>`<col min="${j+1}" max="${j+1}" width="${v}" customWidth="1"/>`).join('')}</cols><sheetData>${sheet.map((row,r)=>`<row r="${r+1}">${row.map((x,j)=>`<c r="${col(j)}${r+1}" s="${r?0:1}" ${Number.isFinite(x)?`t="n"><v>${x}</v>`:`t="inlineStr"><is><t xml:space="preserve">${esc(x??'')}</t></is>`}</c>`).join('')}</row>`).join('')}</sheetData></worksheet>`
 })
 return zip(files)
}
export const matrix=q=>[q.heads,...q.rows.map(r=>r.cells.map((c,j)=>!j&&['level','missing'].includes(r.tag)?'  '+c:c))]
export const records=r=>r?.length?[Object.keys(r[0]),...r.map(x=>Object.values(x))]:[]
export const allSheets=q=>{
 const pairs=q.balance.flatMap(b=>b.pairs.map(p=>[b.key,b.level??'',p.pair,p.signed,p.value,b.postPairs.find(x=>x.pair===p.pair)?.value??'']))
 return {'Table 1':matrix(q),'Notes':[[q.title],...q.notes.map(x=>[x])],'Missingness':records(q.diagnostics),'Balance':pairs.length?[['variable','level','pair','signed SMD','absolute SMD','weighted absolute SMD'],...pairs]:[],'Rubin':records(q.pooled)}
}
export function tableFiles(q){
 const sheets=allSheets(q)
 return {'Table-1.docx':tableWord(q),'Table-1.xlsx':workbookFile(sheets),'notes.txt':[q.title,...q.notes].join('\n'),...Object.fromEntries(Object.entries(sheets).filter(([k,a])=>a.length).map(([k,a])=>[k+'.csv',cleanCSV(a)]))}
}
