import {styleSheet,h,t,listenWhileMounted} from './labkit.mjs?v=e268544052fa96'
const glyphs={
 moe:'<path d="M4 16h5l8-10h7M9 16h15M9 16l8 10h7" stroke-width="1.7"/><path d="M9 12l4 4-4 4-4-4Z" fill="currentColor"/><circle cx="26" cy="6" r="3"/><circle cx="26" cy="16" r="3" fill="currentColor" fill-opacity=".28"/><circle cx="26" cy="26" r="3"/>',
 proteome:'<path d="M6 26h22M6 26V5M10 23v-6m4 6V8m4 15v-8m4 8V6m4 17v-3"/><circle cx="14" cy="6" r="1.7"/><circle cx="22" cy="4" r="1.7" fill="currentColor"/>',
 biofig:'<path d="M3 4v24h26M6 17h22M11 6v19M22 6v19" stroke-dasharray="2 3"/><g fill="currentColor" stroke="none">'+[[6,8],[8,11],[6,15],[10,14],[12,20],[16,23],[15,20],[19,21],[20,18],[23,13],[26,10],[24,6],[28,7]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.4"/>`).join('')+'</g>',
 cellfig:'<path d="M4 26h25M6 26V13h5v13m3 0V9h5v17m3 0v-9h5v9" fill="currentColor" fill-opacity=".11"/><path d="M8.5 17V9M6 9h5m5.5 4V4M14 4h5m5.5 16v-7M22 13h5"/>',
 radiomics:'<ellipse cx="16" cy="16" rx="12" ry="13"/><path d="M16 8v15m-3-12c-5-4-8 10-3 11l3-1m6-10c5-4 8 10 3 11l-3-1"/><circle cx="22" cy="16" r="3.5" fill="currentColor" fill-opacity=".25"/>',
 reconstruct:'<path d="M16 3 30 11 16 19 2 11zM3 16l13 8 13-8M3 21l13 8 13-8"/><path d="m9 11 7-4 7 4-7 4z" fill="currentColor" fill-opacity=".3"/>',
 adjust:'<path d="M4 6h24M4 26h24m-12-20v20" stroke-dasharray="2 3"/><path d="M6 11h12m-7 5h14M8 21h15"/><path d="M10 9h4v4h-4zm6 5h4v4h-4zm-4 5h4v4h-4z" fill="currentColor"/>',
 blots:'<rect x="3" y="5" width="26" height="22" rx="2"/><path d="M7 11h3m4 1h4m4-2h3M7 21h3m4 1h4m4 0h3" stroke-width="3"/>',
 geo:'<ellipse cx="15" cy="7" rx="11" ry="4"/><path d="M4 7v16c0 4 7 5 12 4M26 7v6M4 14c0 5 14 5 18 3"/><circle cx="22" cy="21" r="5"/><path d="m25.5 25 4 4"/>',
 rnaseq:'<path d="M7 4c0 13 18 11 18 24M25 4c0 13-18 11-18 24M9 7h14m-11 4h8M9 25h14m-11-4h8"/>',
 review:'<path d="M15 3v26M3 8h18M8 15h20M5 22h15"/><path d="m9 8 3-3 3 3-3 3zm8 7 3-3 3 3-3 3zm-8 7 3-3 3 3-3 3z" fill="currentColor"/>',
 gbdpub:'<circle cx="16" cy="16" r="13"/><ellipse cx="16" cy="16" rx="6" ry="13"/><path d="M3 16h26M6 9c5 2 15 2 20 0M6 23c5-2 15-2 20 0"/>',
 figstudio:'<rect x="3" y="4" width="26" height="24" rx="2"/><path d="M3 16h26M16 4v12m-6 0v12M7 12l3-4 3 2m6 14v-3m4 3v-5"/>',
 segscale:'<path d="M3 11V4h8m10 0h8v7m0 10v7h-8m-10 0H3v-7"/><path d="M8 15c5-7 7-8 13-5 7 5 2 13-5 13-4 0-11-4-8-8Z" fill="currentColor" fill-opacity=".16"/>',
 poster:'<rect x="6" y="3" width="20" height="26" rx="1"/><path d="M10 8h12m-12 4h12m-12 5h4v7h-4zm8-1h4m-4 4h4m-4 4h4"/>',
 fabric:'<path d="m9 7 12 6m0 6L9 25M6 10v12m17-11V6m0 20v-5"/><circle cx="6" cy="7" r="3"/><circle cx="6" cy="25" r="3"/><circle cx="23" cy="16" r="5"/>'
}
const illustration=()=>`<svg class="ll-paper" aria-hidden="true" width="176" height="90" viewBox="0 0 176 90" fill="none" stroke="currentColor" stroke-linejoin="round">
 <g transform="translate(5,9) rotate(-7 27 34)" stroke-width="1.4">
 <path d="M4 1H43L56 14V68H4Z" fill="#fff" fill-opacity=".14"/><path d="M43 1V14H56M14 14H33M14 21H45M14 26H40M14 48H44M14 54H44M14 60H30"/>
 <path stroke="#a7b4dc" stroke-width="2.4" d="M14 35h18m-17 5h27"/></g>
 <path d="M72 45h27m-7-7 7 7-7 7" stroke-width="1.75"/>
 <g transform="translate(108,10)"><rect x="0" y="0" width="64" height="69" rx="6" fill="#fff" fill-opacity=".07"/>
 <path d="M9 33V9m0 24h46m-46 7h46M30 44v19" opacity=".7"/>
 <path d="M12 29c8-8 12-1 21-9S44 24 54 9" stroke="#a7b4dc" stroke-width="2"/>
 <path d="M11 47h8M13 54h11M16 60h8" stroke-width="2"/><path d="M38 61v-7m7 7V48m7 13V44" stroke="#D2E3FF" stroke-width="4.8"/></g></svg>`

const stageIcons={
 population:'<g stroke-width="1.6"><circle cx="16" cy="10" r="4.4"/><path d="M7.5 26v-1a8.5 8.5 0 0 1 17 0v1ZM7 9a3 3 0 1 0 0 6M3 24v-1a6 6 0 0 1 5.5-6M25 9a3 3 0 1 1 0 6m4 9v-1a6 6 0 0 0-5.5-6"/></g>',
 series:'<path d="M4 5v22h24M7 21l6-8 6 4 8-11M7 12l6 8 6 2 8-5" /><g fill="currentColor" stroke="white"><circle cx="13" cy="13" r="2.7"/><circle cx="19" cy="22" r="2.7"/><circle cx="27" cy="6" r="2.7"/></g>',
 network:'<path d="M8 10l7-4 8 4 1 12-9 5-8-5Z M8 10l8 6 7-6m-7 6-1 10M7 22l9-6"/><g fill="white"><circle cx="8" cy="10" r="3.4"/><circle cx="24" cy="22" r="3.4"/><circle cx="16" cy="16" r="2.5"/><circle cx="23" cy="10" r="2.3"/></g>',
 grid:'<path d="M4 7h24M4 13h24M4 25h24M13 7v18M17 17h2m4 0h2m-8 4h2m4 0h2"/>',
 tree:'<path d="M6 6h8v19H6m8-9h8m0-7v14m0-14h6m-6 14h6" /><circle cx="6" cy="6" r="2"/><circle cx="6" cy="25" r="2"/>',
 effect:'<g fill="white"><path d="M7 16 16 6l9 10-9 10ZM7 16h18"/><circle cx="7" cy="16" r="3.5"/><circle cx="25" cy="16" r="3.5"/><circle cx="16" cy="6" r="3.5"/><circle cx="16" cy="26" r="2.8"/></g>',
 points:'<path d="M4 25h24M5 21v-5m6 5V7m6 14v-8m6 8V6"/><g fill="white"><circle cx="5" cy="16" r="2"/><circle cx="11" cy="8" r="2"/><circle cx="17" cy="13" r="2"/><circle cx="23" cy="6" r="2"/></g>',
 cell:'<path d="M7 7q14-10 20 6t-16 14Q-2 20 7 7Z"/><circle cx="15" cy="15" r="4.8"/><circle cx="23" cy="19" r="1.4"/><path d="M9 21l3 2m8-15 2 2"/>',
}
const paths={
 clinic:[['harmonize','队列预处理','Preprocessing','fabric'],['baseline','基线特征表','Baseline table','grid'],['clinic','临床研究','Clinical studies','population'],['fabric','多表连接','Link records'],['calculators','网页计算器','Calculators','points'],['models','模型库','Model library','tree'],['adjust','分层调整','Adjustment'],['trial','目标试验模拟','Target trials','effect'],['causal','因果推断','Causal inference','effect'],['forest','因果森林','Causal forests','tree'],['mediation','中介分析','Mediation','network'],['causalml','因果机器学习','Causal ML','moe'],['trajectory','群组轨迹','Trajectories','series'],['clpm','交叉滞后','Cross-lagged','moe'],['growth','潜增长模型','Latent growth','points'],['gbd','人群健康与疾病负担','Population health','gbdpub']],
 basic:[['geo','GEO 数据库','GEO explorer'],['rnaseq','转录组分析','Transcriptomics'],['spatial','单细胞与空间','Single-cell & spatial','cell'],['network','网络药理与毒理','Drug & safety networks','network'],['proteome','蛋白组','Proteomics'],['genes','单细胞分群','Single-cell clusters','tree'],['variants','GWAS 探索','GWAS explorer','rnaseq'],['biofig','生信绘图','Bioinformatics figures'],['blots','凝胶定量','Gel analysis'],['ihc','免疫组化','Immunohistochemistry','cell'],['pathomics','病理组学','Pathomics','radiomics'],['multiomics','多组学','Multi-omics','network'],['multimodal','多模态','Multimodal','fabric'],['docking','分子对接图','Docking figures','network'],['dynamics','分子动力学','Dynamics','series'],['cellfig','科研统计绘图','Statistical figures'],['figstudio','科研组图','Figure studio']],
 report:[['workspace','研究项目','Research projects','fabric'],['paperagent','论文复现','Paper replication','grid'],['standards','研究规范','Reporting guides','points'],['review','系统综述与 Meta','Systematic review'],['reading','图注集','Figure legends','segscale'],['roadmap','技术路线与摘要图','Study diagrams','tree'],['submission','投稿适配','Submission','grid'],['figstudio','科研组图','Figure studio'],['poster','海报设计室','Poster studio']]
}

export function launch(el,routes){
 let mode='all'
 if(!el?.isConnected)return
 styleSheet('lab-launch');el.setAttribute('translate','no')
 const draw=()=>{
   const all=new Set(routes.map(x=>x[0]))
   const items=(paths[mode]||[
    ['workspace','研究项目','Research projects','fabric'],['harmonize','队列预处理','Preprocessing','grid'],['roadmap','技术路线与摘要图','Study diagrams','tree'],['submission','投稿适配','Journal preparation','points'],
    ['radiomics','影像组学图谱','Radiomics atlas'],['reconstruct','三维重建','3D reconstruction'],['segscale','分割与评估','Segmentation'],['geo','GEO 数据库','GEO explorer'],
    ['rnaseq','转录组分析','Transcriptomics'],['blots','凝胶定量','Gel analysis'],['adjust','分层调整模型','Sequential models'],['review','系统综述与 Meta','Review & meta-analysis'],
    ['proteome','GTEx 蛋白组','GTEx proteomics'],['biofig','生信绘图','Bioinformatics figures'],['cellfig','科研统计绘图','Statistical figures'],['moe','MoE 混合专家','Mixture of experts'],
    ['gbd','人群健康与疾病负担','Population health','gbdpub'],['fabric','数据编织','Data fabric'],['figstudio','科研组图','Figure studio'],['poster','海报设计室','Poster studio']
   ]).filter(a=>all.has(a[0]))
   el.innerHTML=`<div class="ll-browse"><div role="group" aria-label="${t('按研究方向浏览','Browse by research area')}">${[['all','常用工具','Featured'],['clinic','临床队列','Clinical cohorts'],['basic','基础研究','Basic science'],['report','论文与制图','Publication']].map(([key,a,b])=>`<button type="button" data-area="${key}" aria-controls="rl-research-areas" aria-pressed="${key===mode}">${t(a,b)}</button>`).join('')}</div><a href="#tools">${t('全部工具','All tools')}　↗</a></div><div class="ll-launch"><a class="ll-lead" href="#paperagent"><div><small>${t('研究智能体','RESEARCH AGENT')}</small><b>${t('论文复现与分析','Paper replication')}</b><span>${t('从论文定位方法，复算结果，生成图版和可复用工具。','Trace methods, check results and export figures and reusable tools.')}</span></div>${illustration()}<strong>${t('开始解析','Open workspace')}　→</strong></a>
   <div id="rl-research-areas" class="ll-modules" style="--cols:${items.length>=10?4:3}">${items.map(([key,a,b,icon])=>`<a href="#${key==='gbd'?'population':key}"><svg width="27" height="27" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65" aria-hidden="true">${glyphs[key]||glyphs[icon]||stageIcons[icon]||stageIcons.points}</svg><span>${t(a,b)}</span></a>`).join('')}</div></div>`
 }
 el.onclick=e=>{const hit=e.target.closest('[data-area]');if(!hit||mode===hit.dataset.area)return;mode=hit.dataset.area;draw();el.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}
 draw()
 listenWhileMounted(el,draw)
}
