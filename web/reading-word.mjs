// Local, editable Word export. Only explicitly attached chart previews are used.
import {pngInfo} from './reading-visual.mjs?v=75c45309f7193f'
import {Document,Packer,Paragraph,TextRun,ImageRun,HeadingLevel,AlignmentType,Header,Footer,PageNumber,BorderStyle} from './vendor/word.mjs?v=75c45309f7193f'
const strip=v=>String(v??'').replace(/[\x00-\x08\x0b-\x0c\x0e-\x1f\ufffe\uffff]/g,'').replace(/\s*\r?\n\s*/g,' ')
const fonts={ascii:'Arial',hAnsi:'Arial',eastAsia:'Microsoft YaHei',cs:'Arial'}
const colour='192D51',action='324E97',sub='465C7A'
const run=(s,style={})=>strip(s).split(/([₀₁₂₃₄₅₆₇₈₉ᵢ]+)/).filter(Boolean).map(chunk=>{
 const sub=/^[₀₁₂₃₄₅₆₇₈₉ᵢ]+$/.test(chunk),text=sub?Array.from(chunk,x=>x==='ᵢ'?'i':String('₀₁₂₃₄₅₆₇₈₉'.indexOf(x))).join(''):chunk
 return new TextRun({text,font:/[\u3000-\u9fff\uff00-\uffef]/.test(chunk)?'Microsoft YaHei':fonts,size:22,...style,...(sub?{subScript:true}:{})})
})
const line=(children,style={})=>new Paragraph({children:children.flat(),widowControl:true,...style})
const space=(before=0,after=105)=>({spacing:{before,after,line:318}})
const bar={style:BorderStyle.SINGLE,size:6,color:'B8C9DE',space:7}
export async function wordFile(notes,{lang='zh',evidence=false,legends=false,title='',headline=true,separate=!legends,images=!legends}={}){
 const t=(z,e)=>lang==='en'?e:z
 const text=title.trim()||t(legends?'论文图注':'研究图表与初步解读',legends?'Figure legends':'Research figures and preliminary readings')
 const header=new Header({children:[line([run('ResearchLab',{bold:true,size:18,color:action}),run('     /     '+t('研究记录','Research record'),{size:18,color:sub})],{...space(0,140),border:{bottom:bar}})]})
 const footer=new Footer({children:[line([run(t('研究用途','For research use'),{size:18,color:sub}),run('      ·      ',{size:18,color:sub}),run('ResearchLab',{size:18,color:sub})],{alignment:AlignmentType.RIGHT,border:{top:bar}})]})
 const body=[]
 if(headline){
   body.push(line([run(text,{size:36,bold:true,color:colour})],{heading:HeadingLevel.TITLE,keepNext:true,...space(0,125)}))
   const total=notes.length,credits=notes.filter(q=>q.reviewed).length
   const msg=t('共 '+total+' 条'+(credits?'，已标记复核 '+credits+' 条':'')+'。请与源图、方法和结果表逐项核对。',total+(total===1?' entry. ':' entries. ')+(credits?credits+' marked as reviewed. ':'')+'Reconcile with figures, methods and results.')
   body.push(line([run(msg,{size:20,color:sub})],{keepNext:true,...space(0,90)}))
 }
 const keys=legends?['caption']:['caption','read','conclusion','limit']
 const labels=t(['图注','图表解读','图表结论','适用边界'],['Legend','Reading','Conclusion','Limitations'])
 notes.forEach((q,i)=>{
    const title=t('图 '+(i+1),'Figure '+(i+1))+'   '+q.title
    body.push(line([run(title,{bold:true,size:27,color:colour})],{heading:HeadingLevel.HEADING_1,...(i&&separate?{pageBreakBefore:true}:{}),keepNext:true,keepLines:true,...space(i&&separate?0:235,65)}))
    const id=[q.source,q.sim?t('模拟数据，仅作演示','Simulated example'):'',q.edited?t('作者修订','Author edited'):'',q.reviewed?t('已标记复核','Marked reviewed'):t('待复核','Review pending')].filter(Boolean).join('    ·    ')
    body.push(line([run(id,{size:19,color:sub})],{keepNext:true,...space(0,110)}))
    if(q.preview&&images&&!legends){
       const img=pngInfo(q.preview)
       const units=keys.reduce((sum,key)=>sum+strip(q[key]).replace(/[^\x00-\x7f]/g,'xx').length,0)
       const heightMax=Math.max(225,Math.min(477,639-Math.ceil(units/81)*20-(headline&&i===0?94:0)-(evidence&&q.evidence?.length?Math.min(130,(1+q.evidence.length)*21):0)))
       const scale=Math.min(595/img.width,heightMax/img.height)
       const transformation={width:Math.round(img.width*scale),height:Math.round(img.height*scale)}
       const preview=new ImageRun({type:'png',data:img.bytes,transformation,altText:{name:strip(title),title:strip(q.title),description:strip(q.caption).slice(0,520)}})
       body.push(line([preview],{alignment:AlignmentType.CENTER,keepNext:true,spacing:{before:55,after:140,line:245}}))
    }
    const compact=keys.reduce((sum,key)=>sum+strip(q[key]).replace(/[^\x00-\x7f]/g,'xx').length,0)<1410
    keys.forEach((k,j)=>body.push(line([run(labels[j]+'   ',{bold:true,color:action}),run(q[k],{color:colour,size:22})],{...space(),keepLines:strip(q[k]).length<460,keepNext:compact&&j<keys.length-1})))
    if(evidence&&q.evidence?.length){
       body.push(line([run(t('核对依据','Supporting values'),{bold:true,size:20,color:sub})],{keepNext:true,...space(65,55)}))
       q.evidence.forEach(row=>body.push(line([run(row.filter(x=>x!=null).join('   ·   '),{color:sub,size:19})],{indent:{left:210},...space(0,44)})))
    }
 })
 const doc=new Document({creator:'ResearchLab',title:text,description:t('图注与结果核查稿','Figure review draft'),styles:{default:{document:{run:{font:fonts,size:22,color:colour},paragraph:space()},header:{run:{size:18,font:fonts}},footer:{run:{size:18,font:fonts}}}},sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1225,right:1275,bottom:1250,left:1275,header:615,footer:615}}},headers:{default:header},footers:{default:footer},children:body}]})
 return Packer.toBlob(doc)
}
