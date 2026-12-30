import {styleSheet,h,t,listenWhileMounted} from './labkit.mjs?v=8810d9f55925a3'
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
export function launch(el,routes){
 if(!el?.isConnected)return
 styleSheet('lab-launch');el.setAttribute('translate','no')
 const draw=()=>{
   const all=new Set(routes.map(x=>x[0]))
   const items=[
    ['radiomics','影像组学图谱','Radiomics atlas'],['reconstruct','三维重建','3D reconstruction'],['segscale','分割与评估','Segmentation'],['geo','GEO 数据库','GEO explorer'],
    ['rnaseq','转录组分析','Transcriptomics'],['blots','凝胶定量','Gel analysis'],['adjust','分层调整模型','Sequential models'],['review','系统综述与 Meta','Review & meta-analysis'],
    ['proteome','GTEx 蛋白组','GTEx proteomics'],['biofig','生信绘图','Bioinformatics figures'],['cellfig','科研统计绘图','Statistical figures'],['moe','MoE 混合专家','Mixture of experts'],
    ['gbdpub','GBD 研究','GBD studies'],['fabric','数据编织','Data fabric'],['figstudio','科研组图','Figure studio'],['poster','海报设计室','Poster studio']
   ].filter(a=>all.has(a[0]))
   el.innerHTML=`<div class="ll-launch"><a class="ll-lead" href="#paperagent"><div><small>${t('研究智能体','RESEARCH AGENT')}</small><b>${t('论文复现与分析','Paper replication')}</b><span>${t('从论文定位方法，复算结果，生成图版和可复用工具。','Trace methods, check results and export figures and reusable tools.')}</span></div>${illustration()}<strong>${t('开始解析','Open workspace')}　→</strong></a>
   <div class="ll-modules" style="--cols:${items.length>=10?4:3}">${items.map(([key,a,b])=>`<a href="#${key}"><svg width="27" height="27" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65" aria-hidden="true">${glyphs[key]}</svg><span>${t(a,b)}</span></a>`).join('')}</div></div>`
 }
 draw()
 listenWhileMounted(el,draw)
}
