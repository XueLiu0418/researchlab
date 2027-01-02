import {csv,zip,sha,t} from './labkit.mjs?v=e0e05098b7eaa4'
import {checkManuscript,restyleWord,textDoc} from './manuscript-style.mjs?v=e0e05098b7eaa4'
import {venues,loc,lineNames} from './venue-rules.mjs?v=e0e05098b7eaa4'
import {exportPlate,reframe} from './venue-art.mjs?v=e0e05098b7eaa4'
import {example,checkPlot} from './roadmap-plan.mjs?v=e0e05098b7eaa4'
import {loadPanel} from './figure-files.mjs?v=e0e05098b7eaa4'

export async function demoPanel(){
 const {rows}=checkPlot(example('heart').plot)
 const X=v=>225+(v-35)/35*597
 const site=(q,i)=>{const cy=105+i*70;return `<text x="201" y="${cy+7}" text-anchor="end">${q.name}</text><path fill="none" d="M${X(q.low)} ${cy-8}v16 M${X(q.high)} ${cy-8}v16 M${X(q.low)} ${cy}H${X(q.high)}" stroke="#38567f" stroke-width="2.5"/><circle cx="${X(q.v)}" cy="${cy}" r="8" fill="#b95631" stroke="#fff" stroke-width="1.25"/><text x="933" y="${cy+7}" text-anchor="end" font-weight="bold">${q.value}</text>`}
 const p=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 980 451" font-family="Arial" font-size="19" fill="#152943">
 <rect width="980" height="451" fill="white"/>
 <g font-weight="bold"><text x="202" y="46" text-anchor="end">${t('研究中心','Site')}</text><text x="225" y="46">${t('年龄，岁（均值 ± 标准差）','Age in years (mean ± SD)')}</text><text x="933" y="46" text-anchor="end">${t('均值','Mean')}</text></g>
 <path d="M31 65H950 M31 355H950" stroke="#7891ad" stroke-width="1.6"/>
 ${[35,40,45,50,55,60,65,70].map(a=>`<path d="M${X(a)} 66V355" stroke="#d5dfeb" stroke-width="1.25"/><text x="${X(a)}" y="395" text-anchor="middle">${a}</text>`).join('')}
 ${rows.map(site).join('')}</svg>`
 return loadPanel(new File([p],'UCI-Heart.svg',{type:'image/svg+xml'}),'UCI Heart Disease')
}
export const checklist=v=>[...v.review,
 ['作者顺序、单位、通讯方式与题名已核实。','Confirm the title, author order, affiliations and contact details.'],
 ['数字、置信区间、图注和原始输出逐一核对。','Check numbers, intervals and legends against the source output.'],
 ['逐篇核验参考文献与期刊引文格式。','Verify references and the journal citation style.'],
 ['检查伦理审批、知情同意、数据授权、利益冲突及相关声明。','Check ethics, consent, permissions, competing interests and applicable declarations.'],
 ['核对匿名化要求、修订记录、图片许可和通讯稿件。','Review anonymisation, revisions, image permissions and correspondence.']
].map(loc)
export function submissionLetter(manuscript,venue){
 const name=manuscript?.info.title||'[Title]'
 return [
 'Draft for author review','[Date]','Editorial Office, '+venue.name,'Dear Editor,',
 'We would like to submit “'+name+'” for consideration as a '+venue.kind[1]+'.',
 '[In two or three sentences, state the research question, design and main result. Use only verified values.]',
 '[Explain why the findings are relevant to this journal and how they add to previous work.]',
 '[Declare prior dissemination or related submissions, if applicable. Verify originality, author approvals and exclusivity before adding any statement.]',
 '[Add required ethics, funding, conflicts, permissions and AI-use disclosures after author review.]',
 'Sincerely,','[Corresponding author, affiliation and contact information]'
 ].join('\n\n')
}
export const replyTemplate=(doc,venue)=>['Response to reviewers',venue.name,'Manuscript ID [ID]',doc?.info.title||'[Title]','[Date]','Editor comments','[Insert the exact comment.]','Response','[Explain the action taken, the supporting evidence, or the reason for declining a change.]','Revised passage','[Paste the revised passage with page and line numbers.]','Reviewer 1 · Comment 1','[Quote the comment.]','Response','[Explain the change or reason.]','Location in manuscript','[Page, paragraph and lines]'].join('\n\n')
export async function outputWord(material,settings){
 const data=await restyleWord(material,settings)
 return {...data,filename:'Manuscript-'+settings.id+'.docx'}
}
export async function prepareBundle(state){
 const {source,figures,options,confirmed,letter,response}=state
 const v=venues[options.id],cfg=options.doc
 const files=Object.create(null),checks=[],metadata={profile:v.name,article:v.kind[1],rules:[v.link,v.figLink,v.extra].filter(Boolean),settings:options,files:[],example:!!state.demo}
 const report=[v.name+' · '+loc(v.kind),loc(v.formal),v.link,'',loc(v.artwork),v.figLink,'']
 if(state.demo)report.unshift(t('公开数据演示稿，不用于投稿。','Illustrative public-data draft. Do not submit.'))
 if(source){
   const result=await outputWord(source,options)
   metadata.document={original:source.name,inputDigest:source.id,textBefore:result.before,textAfter:result.after,outputDigest:result.hash,paragraphs:result.processed,footerAdded:result.footer,formatOnly:true}
   files[result.filename]=result.bytes
   const info=checkManuscript(source,options,figures.length)
   report.push(t('主文检查','Manuscript review'),source.name,info.title,cfg.font+' · '+cfg.size+' pt · '+cfg.spacing+' × · '+cfg.margin+' mm · '+lineNames()[cfg.line])
   for(const c of info.counts)report.push(c.name+'   '+(c.found?c.n:'—')+' / '+c.max+(c.advice?t('（建议）',' (advisory)'):''))
   report.push(...info.notes,...result.trace,'',t('可读正文摘要值（修改前后相同）','Extracted text checksum before and after'),result.before,'')
   if(letter.trim())files['Cover-letter-DRAFT.docx']=textDoc(letter)
   if(response.trim())files['Response-DRAFT.docx']=textDoc(response)
 }
 let total=0
 const graphRow=[['Figure','Source','SHA256','Width (mm)','Height (mm)','DPI','Width (px)','Height (px)','Output bytes','Review']]
 for(const [i,f] of figures.entries()){
    const plate=reframe(f,options),name='Fig'+(i+1),prefix='Figures/'+name
    const {width_mm:w,height_mm:z,dpi,pixels}=plate.physical
    files[prefix+'.svg']=plate.svg
    const warnings=[...plate.notes,...plate.proof]
    let size=''
    if(!plate.capacity&&state.tiff){
       const file=await exportPlate(plate,'tiff')
       total+=file.size
       if(total>120*1024*1024)throw Error(t('打包图稿过大，请关闭 TIFF 合并导出，逐幅下载。','Large bundle. Turn off TIFF packaging and download TIFFs separately.'))
       files[prefix+'.tif']=new Uint8Array(await file.arrayBuffer());size=file.size
       if(v.fig.maxMB&&file.size>=v.fig.maxMB*1000000)warnings.push(t('文件超出期刊大小限制。','File exceeds journal size guidance.'))
    }
    const hash=await sha(plate.svg)
    const entry={name,source:f.name,inputDigest:f.hash,svgDigest:hash,physical:plate.physical,changes:plate.changes,warnings}
    metadata.files.push(entry)
    graphRow.push([name,f.name,f.hash,w,z.toFixed(2),dpi,...pixels,size,warnings.join(' / ')])
    report.push(name+' · '+f.name,...plate.changes,...warnings,'')
 }
 if(figures.length)files['Figure-audit.csv']=csv(graphRow)
 const todo=checklist(v)
 for(const [i,item] of todo.entries())checks.push((confirmed.has(i)?'[x] ':'[ ] ')+item)
 report.push(...checks,'',t('格式调整不会核实科研结论或替代期刊审查。附信及审稿回复含待填内容，逐项核实后方可使用。','Formatting cannot verify the research. Complete and verify the letter and response templates before use.'))
 metadata.review=checks
 files['Read-before-submission.txt']=report.join('\n')
 files['Protocol.json']=JSON.stringify(metadata,null,2)
 return zip(files)
}
