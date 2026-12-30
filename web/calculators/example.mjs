import {demo,downloadStudy,buildLink} from './samples.mjs?v=4f315cf3fdc053'
const $=key=>document.getElementById(key),url=new URL(location.href),root=$('calculator')
let en=url.searchParams.get('lang')==='en',view=url.searchParams.get('view')||'compact',model,calculator
const baseView=url.searchParams.get('origin')||view
const tr=(a,b)=>en?b:a
function update(){
 const L=globalThis.ResearchLayouts,title=L.names(en,!!globalThis.ResearchScore.ruler(model.spec))[L.ids.indexOf(view)]
 $('rc-go').textContent=tr('计算器模板','All templates')
 $('rc-design').textContent=tr('用自己的模型制作','Build a calculator');$('rc-design').href=buildLink(view,en)
 $('rc-sub').textContent=tr('研究演示','Research demonstration')+'   /   '+(model.spec.source==='simulation'?tr('模拟队列','Simulated data'):'UCI Cleveland')
 $('rc-title').textContent=title+'　'+model.options.title
 $('appLanguage').textContent=en?'中文':'EN'
 $('rc-html').textContent=tr('下载独立网页','Download HTML')
 $('rc-package').textContent='GitHub Pages ZIP'
 document.title=title+' · ResearchLab';document.documentElement.lang=en?'en':'zh-CN'
 url.searchParams.set('origin',globalThis.ResearchLayouts.cleanKey(baseView));url.searchParams.set('view',view);url.searchParams.set('lang',en?'en':'zh')
 history.replaceState({},'',url)
}
async function load(){
 try{
    view=globalThis.ResearchLayouts.cleanKey(view)
    const opened=await demo(globalThis.ResearchLayouts.cleanKey(baseView),en);opened.options.layout=view
    const first=!calculator,previous=calculator?.values
    model=opened
    const initial=first?globalThis.ResearchSHAP.scenario(model.spec):previous
    calculator=globalThis.ResearchCalculator.start(root,model.spec,model.options,initial)
    update();$('rc-status').textContent=tr('本页预填示例 B，切换「参考值」或输入新值进行比较。下载的独立网页从空表单开始。','Example B is prefilled. Compare with the reference or enter a new profile. Downloads start with a blank form.')
    $('rc-html').hidden=$('rc-package').hidden=false
    for(const id of ['rc-html','rc-package'])$(id).onclick=async()=>{
      $(id).disabled=true
      try{await downloadStudy(model.spec,model.options,id==='rc-html'?'html':'pages')}catch(ex){$('rc-status').textContent=ex.message}
      finally{$(id).disabled=false}
    }
 }catch(e){$('rc-status').textContent=e.message}
}
root.addEventListener('calculator-layout',()=>{
 view=model.options.layout
 update()
})
$('appLanguage').onclick=()=>{en=!en;load()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',load,{once:true})
else load()
