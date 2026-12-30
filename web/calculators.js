import {t,h,english,styleSheet,listenWhileMounted} from './labkit.mjs?v=7fa4ffbeb7ab75'
import {models,demo,liveLink,buildLink} from './calculators/samples.mjs?v=7fa4ffbeb7ab75'
const topics=()=>[
 [t('列线图','Nomogram'),t('核对各项分数与总分，比较积分换算和模型直接预测。','Check points, total and agreement with direct prediction.'),'BMJ · TRIPOD+AI','https://www.bmj.com/content/385/bmj-2023-078378'],
 [t('概率简报','Probability report'),t('同页展示个体概率、预设阈值、开发样本范围和留出校准。','Review a single estimate, cut-off, input bounds and held-out calibration.'),'Circulation · PREVENT','https://professional.heart.org/en/guidelines-and-statements/prevent-calculator'],
 [t('自然频数','Natural frequencies'),t('在每百人和每千人之间切换，保留精确估计与取整差异。','Switch between 100 and 1,000, with exact probability and rounding error.'),'ACM CHI · Icon arrays','https://doi.org/10.1145/3491102.3501874'],
 [t('情景对比','Profile comparison'),t('固定或修改 A，输入 B，核对两组变化的字段和概率差。','Pin or edit A, change B and review the changed fields and probability gap.'),'Cambridge · PREDICT','https://wintoncentre.maths.cam.ac.uk/projects/predict-breast/'],
 [t('条件响应曲线','Response explorer'),t('选择变量，在曲线上试算不同取值，查看模型网格内的估计范围。','Explore an input grid, inspect individual values and compare model responses.'),'BMJ · Model evaluation','https://www.bmj.com/content/384/bmj-2023-074819'],
 [t('多结局与多时间窗','Outcomes and horizons'),t('共用输入，调用三个独立训练的模拟模型，查看各时间窗的预测和验证记录。','Share inputs across three separately fitted synthetic models and inspect their test metrics.'),'ACS NSQIP · Calculator','https://riskcalculator.facs.org/RiskCalculator/faq.html'],
 [t('分步问答','Guided questionnaire'),t('按测量场景分组，定位缺失字段，逐项复核后生成试算报告。','Review sectioned inputs and missing fields before generating a report.'),'PREDICT · NHS','https://www.predict.nhs.uk/'],
 [t('SHAP 个体解释','Individual SHAP'),t('用瀑布图或有向点图追踪概率贡献，切换参照并检查加和误差。','Compare baselines and trace probability contributions with a waterfall or a signed dot plot.'),'JNIS · PFCML-MT','https://jnis.bmj.com/content/15/11/1136']
]
function preview(k,d){
 const S=window.ResearchScore,A=window.ResearchSHAP,L=window.ResearchLayouts,F=window.ResearchFigure
 const {spec,options:o}=d,x=A.scenario(spec),ans=S.compute(spec,x,false)
 let svg
 if(k==='shap')svg=A.figure(spec,o,A.explain(spec,x),{show:5})
 else if(k==='classic')svg=F.draw(spec,ans,x,o)
 else if(k==='wizard'){
   svg=`<svg viewBox="0 0 670 310" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Microsoft YaHei UI,sans-serif"><rect width="670" height="310" fill="white"/><text x="16" y="34" fill="#193657" font-size="22" font-weight="600">01    ${t('基本情况与症状','Profile and symptoms')}</text><text x="647" y="33" fill="#586978" text-anchor="end" font-size="17">1 / 4</text>${[0,5,6].map((j,i)=>`<g transform="translate(20 ${60+i*75})"><path d="M0 0H625" stroke="#d6dfe8"/><text y="44" font-size="20" fill="#2c425e">${h(F.label(spec.features[j],j,o))}</text><rect x="342" y="14" width="280" height="46" rx="4" fill="white" stroke="#b9c8d4"/><text x="360" y="44" font-size="20" fill="#214769">${h(F.trans(x[j],o.en))} ${h(F.unit(spec.features[j],j,o))}</text></g>`).join('')}</svg>`
 }else svg=L.draw(spec,o,{},x,ans.prob).svg
 const box=svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)
 if(k==='classic'&&box)svg=svg.replace(box[0],'viewBox="0 0 '+box[1]+' '+Math.min(+box[2],+box[1]*.54)+'"')
 return svg
}
export async function mount(main,ctx){
 styleSheet();styleSheet('calculators')
 main.innerHTML='<div class="lx rc-catalog" translate="no"></div>'
 const root=main.firstChild
 await import('./clinical/scoring.js?v=7fa4ffbeb7ab75');await import('./clinical/figure.js?v=7fa4ffbeb7ab75');await import('./clinical/attribution.js?v=7fa4ffbeb7ab75');await import('./clinical/views.js?v=7fa4ffbeb7ab75')
 let run=0
 async function render(){
   const id=++run,lang=english()
   const keys=Object.keys(models),data=topics()
   root.innerHTML=`<div class="rc-crumb"><a href="#clinic">${t('临床研究','Clinical research')}</a><span>/</span><a href="#nomogram">${t('计算器工作台','Calculator studio')}</a></div>
    <div class="rc-intro"><div><h1>${t('临床网页计算器','Clinical calculator templates')}</h1><p>${t('选择一种呈现方式，先用示例试算，再换成自己的模型。','Explore a working example, then choose a fitted model of your own.')}</p></div><a class="rc-main" href="#nomogram">${t('制作计算器','Build a calculator')} <span aria-hidden="true">→</span></a></div>
    <div class="rc-guide">${t('七个示例基于 UCI Cleveland 的同期疾病标签。多结局示例使用模拟队列。文献链接说明设计参考，示例均不复刻原研究的风险方程。','Seven examples use a contemporaneous Cleveland label. The multi-endpoint example is simulated. References inform presentation. The original risk equations are not reproduced.')}</div>
    <div class="rc-shelf">${keys.map((k,j)=>{
      const [title,desc,src,url]=data[j]
      return `<article><div class="rc-topline"><b>${String(j+1).padStart(2,'0')}</b><small>${h(k==='outcomes'?t('模拟队列','Simulation'):'UCI Cleveland')}</small></div>
       <a class="rc-preview" aria-label="${h(t('试算','Try')+' '+title)}" target="_blank" rel="noopener" href="${h(liveLink(k,lang))}" data-example="${k}"></a>
       <div class="rc-description"><h2>${h(title)}</h2><p>${h(desc)}</p><a class="rc-cite" target="_blank" rel="noreferrer" href="${url}">${h(src)} ↗</a></div>
       <div class="rc-choose"><a target="_blank" rel="noopener" href="${h(liveLink(k,lang))}">${t('在线试算','Live example')} ↗</a><a target="_blank" rel="noopener" href="${h(buildLink(k,lang))}">${t('套用模板','Use template')} →</a></div></article>`
     }).join('')}</div>
    <details class="rc-method"><summary>${t('从模型到独立网页','From model to website')}</summary>
      <p>${t('在工作台选择公开模型、通过表格训练、输入系数或读取配置。图表设置可指定默认版式、研究人群、出处和结局。多个终点可分别绑定不同的拟合模型。','Select a public model, train from a table, enter coefficients or import a saved configuration. Set layout, target population, source and outcome definitions. Bind independent fits for different endpoints.')}</p>
      <p>${t('选择“导出与部署”，下载离线 HTML、GitHub Pages 或 Cloudflare Pages 包。拟合参数、字段编码和显示设置会公开，发布前请核对。参照 CSV、当前输入和固定的情景不会写入网页。','Export offline HTML, GitHub Pages or Cloudflare Pages files. Fitted parameters, coding and display settings are public. Current inputs, reference CSV and pinned scenarios stay out of exports.')}</p>
    </details>`
   for(const k of keys){
     const a=await demo(k,lang)
     if(id!==run||!root.isConnected)return
     root.querySelector('[data-example="'+k+'"]').innerHTML=preview(k,a)
   }
 }
 listenWhileMounted(root,()=>render().catch(x=>ctx.warn(x.message)))
 await render()
}
