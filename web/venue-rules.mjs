// Explicit constraints and conservative typesetting defaults have different labels in the UI.
// Limits apply to the listed article type. No remote calls are used for formatting.
import {t,english} from './labkit.mjs?v=76132d6224b2e7'
export const loc=pair=>pair[Number(english())]
const natureFig='https://research-figure-guide.nature.com/figures/building-and-exporting-figure-panels/'
const natureFinal='https://www.nature.com/nature/for-authors/final-submission'
const a=(cn,en)=>[cn,en]
const title=(zh,en)=>a(zh,en)
const intro=a('引言','Introduction'),results=a('结果','Results'),methods=a('方法','Methods'),discussion=a('讨论','Discussion')
export const sectionNames={
 title:title('题名','Title'),abstract:a('摘要','Abstract'),intro,methods,results,discussion,conclusion:a('结论','Conclusions'),
 key:a('关键信息','Key messages'),keywords:a('关键词','Keywords'),sources:a('参考文献','References'),display:a('图注','Figure legends'),
 ethics:a('伦理审批','Ethics approval'),data:a('数据可得性','Data availability'),funding:a('经费','Funding'),
 author:a('作者贡献','Author contributions'),competing:a('利益冲突','Competing interests'),ack:a('致谢','Acknowledgements'),other:a('其他','Other')
}
const natureArt={widths:[89,183],height:170,font:[5,7],letter:8,letters:'lower',dpi:600,minDpi:300}
const generic={widths:[89,183],font:[7,9],letter:10,letters:'keep',dpi:600,minDpi:300}
const base={line:'continuous',spacing:2,pages:true,margin:25,font:'Times New Roman',size:12,heading:true,single:true,graphics:true}
const standardOrder=['intro','methods','results','discussion']
const natureOrder=['intro','results','discussion','methods']
export const venues={
 nature:{
  name:'Nature',kind:a('研究论文','Article'),link:'https://www.nature.com/nature/for-authors/formatting-guide',figLink:natureFig,extra:natureFinal,
  limits:{abstract:200,titleChars:75},soft:['abstract','titleChars'],order:natureOrder,doc:{...base},fig:natureArt,structure:'summary',style:'nature',
  formal:a('题名以印刷两行为宜，约 75 字符。摘要段建议 200 词以内。文稿加行号。','Aim for a two-line title, around 75 characters, and a summary paragraph of about 200 words or fewer. Include line numbers.'),
  artwork:a('单栏 89 mm，双栏 183 mm，高度不超过 170 mm。普通标注 5–7 pt，分面字母 8 pt，粗体正体小写。','Use 89 or 183 mm, up to 170 mm high. Labels at 5–7 pt and upright bold lowercase panel letters at 8 pt.'),
  review:[a('按背景、知识缺口、主要发现与意义组织开篇摘要段。','Check the summary paragraph for context, knowledge gap, main finding and significance.'),a('终稿保留可改文字与矢量图层，检查数据可得性声明和方法。','Keep editable text and vector layers. Check data availability and methods.')]
 },
 ncomms:{
  name:'Nature Communications',kind:a('研究论文','Article'),link:'https://www.nature.com/ncomms/submit/how-to-submit',figLink:'https://www.nature.com/ncomms/submit/how-to-submit',extra:'https://www.nature.com/documents/ncomms-submission-guide.pdf',
  limits:{abstract:150,body:5000,display:10,legend:350},soft:['abstract','body','display'],order:natureOrder,doc:{...base,line:'off'},fig:{...generic,widths:[88,180],font:[6,8],letters:'lower'},structure:'single',style:'nature-communications',
  formal:a('正文双倍行距、单栏、左对齐，页码连续。单条图注最多 350 词。篇幅与图表数采用投稿指南中的参考值。','Double spaced, single column, aligned left with numbered pages. Limit each legend to 350 words. Other limits are planning targets from the author guide.'),
  artwork:a('参考栏宽 88 或 180 mm。位图至少 300 dpi，图中文字使用统一的无衬线字体。','Use the 88 or 180 mm column widths as a guide. Aim for at least 300 dpi for raster images and consistent sans-serif lettering.'),
  review:[a('核对摘要是否面向跨学科读者且没有引用。','Check that the abstract is accessible and free of citations.'),a('单独核实方法、数据和代码可得性以及图表源数据。','Review methods, data and code availability and figure source data.')]
 },
 srep:{
  name:'Scientific Reports',kind:a('研究论文','Article'),link:'https://www.nature.com/srep/author-instructions/submission-guidelines',figLink:'https://www.nature.com/srep/author-instructions/submission-guidelines',
  limits:{titleWords:20,abstract:200,body:4500,display:8,legend:350},soft:['body'],order:natureOrder,doc:{...base},fig:{...generic,minStroke:1},structure:'single',style:'scientific-reports',
  formal:a('题名 20 词以内，摘要 200 词以内，正文建议 4500 词以内。图表合计不超过 8 项，每幅图注至多 350 词。','Keep titles within 20 words, abstracts within 200 and aim for up to 4,500 main-text words. Allow up to eight figures and tables, with legends up to 350 words.'),
  artwork:a('各图字体与字号一致，终稿最细线条至少 1 pt。栏宽和字号采用工作台建议值。','Use matching fonts and type sizes across figures. The thinnest final rule should be at least 1 pt. Widths and font sizes here are workspace defaults.'),
  review:[a('核实作者贡献、利益冲突及数据可得性声明。','Check author contributions, competing interests and data availability.'),a('检查图注能否直接说明符号和统计方法。','Explain symbols and statistical methods in the legends.')]
 },
 ehj:{
  name:'European Heart Journal',kind:a('临床研究','Clinical Research Article'),link:'https://academic.oup.com/eurheartj/pages/general_instructions',figLink:'https://academic.oup.com/eurheartj/pages/general_instructions',
  limits:{abstract:250,body:5000},soft:[],order:standardOrder,doc:{...base,line:'newPage'},fig:{...generic,minDpi:350,dpi:600},structure:'ehj',style:'european-heart-journal',
  formal:a('双倍行距，页码连续，每页重排行号。临床研究需四段式文字摘要，限 250 词，另备结构式图形摘要。','Use double spacing, continuous page numbers and line numbers restarting on each page. Clinical research needs a structured abstract within 250 words plus a structured graphical abstract.'),
  artwork:a('位图最低 350 dpi，建议 600 dpi。结构式图形摘要采用 180 × 110 mm，每个文字栏目至多 40 词。普通图栏宽为平台建议。','At least 350 dpi for raster artwork, with 600 dpi recommended. Structured graphical abstracts use 180 × 110 mm and up to 40 words per text field. Ordinary widths are defaults.'),
  review:[a('逐项复核 Background and Aims、Methods、Results、Conclusions，摘要不含引文。','Review Background and Aims, Methods, Results and Conclusions. Omit citations from the abstract.'),a('另备 Key Question、Key Finding、Take-home Message，核对图形摘要要求。','Prepare Key Question, Key Finding and Take-home Message. Check the graphical abstract requirements.')]
 },
 ije:{
  name:'International Journal of Epidemiology',kind:a('原创研究','Original article'),link:'https://academic.oup.com/ije/pages/General_Instructions',figLink:'https://academic.oup.com/ije/pages/General_Instructions',
  limits:{abstract:250,body:3000},soft:[],order:standardOrder,doc:{...base,line:'off',margin:25},fig:{...generic,widths:[304.8],font:[10,13],letter:14,dpi:300,minWidth:300,minPixels:3600},structure:'ije',style:'international-journal-of-epidemiology',
  formal:a('双倍行距，四周边距 25 mm，编页码。正文至多 3000 词，四段式摘要至多 250 词。另列 3 条关键信息。','Double spacing, 25 mm margins and page numbers. Up to 3,000 main-text words and a four-section 250-word abstract. Prepare three key messages.'),
  artwork:a('图文件宽度至少 300 mm，分辨率至少 300 dpi，检查至少 3600 像素。导出预设宽度为 304.8 mm。','Submit figures at least 300 mm wide and 300 dpi. Check for at least 3,600 px across. This preset uses 304.8 mm.'),
  review:[a('摘要方法注明研究时段，结果附效应估计与区间。','State the study period in Methods and include estimates and intervals in Results.'),a('表格需可编辑，图文件按投稿说明单独准备。','Retain editable tables and supply graphics as separate files.')]
 },
 plos:{
  name:'PLOS ONE',kind:a('研究论文','Research Article'),link:'https://journals.plos.org/plosone/s/submission-guidelines',figLink:'https://journals.plos.org/plosone/s/figures',
  limits:{abstract:300,titleChars:250},soft:[],order:standardOrder,doc:{...base},fig:{...generic,widths:[88.9,133.35,190.5],minWidth:66.8,maxWidth:190.5,height:222.25,font:[8,12],letter:12,maxDpi:600,maxMB:10,dpi:300},structure:'single',style:'plos-one',
  formal:a('双倍行距，单栏，连续行号和页码。题名不超过 250 字符，短标题 100 字符以内，摘要至多 300 词。','Double spacing, one column, continuous line numbers and page numbers. Full title up to 250 characters, short title 100 characters and abstract 300 words.'),
  artwork:a('TIFF 或 EPS，300–600 dpi，宽约 66.8–190.5 mm，高度约 222.25 mm 以内，文件小于 10 MB。图中文字 8–12 pt。','TIFF or EPS at 300–600 dpi. Width about 66.8–190.5 mm, height up to 222.25 mm, under 10 MB per file and text at 8–12 pt.'),
  review:[a('按 Vancouver 顺序编码体例复核引文，核对短标题。','Verify numbered Vancouver references and the short title.'),a('单独上传图片，图注置于正文引用后。凝胶或印迹另备原始图。','Upload figures separately. Place legends after first mention and include underlying images for gels or blots.')]
 }
}
export const defaults=id=>{
 const {fig,doc}=venues[id]
 return {id,doc:{...doc},graphic:{width:fig.widths.at(-1),dpi:fig.dpi,font:'Arial',range:fig.font.slice(),panel:fig.letter,case:fig.letters,letter:fig.letters!=='keep',fit:true,stroke:false}}
}
export const helpLinks=[
 ['Venue templates','https://github.com/K-Dense-AI/scientific-agent-skills/blob/main/skills/venue-templates/SKILL.md'],
 ['Journal formatting','https://github.com/tzc-abc/journal-formatting-skill'],
 ['CSL styles','https://github.com/citation-style-language/styles']
]
export const lineNames=()=>({off:t('关闭行号','Off'),continuous:t('全文连续','Continuous'),newPage:t('逐页重新编号','Restart each page')})
export const names=()=>({abstract:t('摘要词数','Abstract words'),body:t('正文估算','Main text estimate'),titleChars:t('题名字符数','Title characters'),titleWords:t('题名词数','Title words'),display:t('主文图表数','Figures and tables'),legend:t('最长图注词数','Longest legend')})
