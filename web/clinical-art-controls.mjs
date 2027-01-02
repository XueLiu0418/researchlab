import {plateGuide} from './reading-visual.mjs?v=e268544052fa96'
import {t,h,select,save,csv,asPNG} from './labkit.mjs?v=e268544052fa96'
export const figFlag=(key,name,v)=>`<label class="lx-check"><input type="checkbox" name="view_${key}" ${v?'checked':''}>${h(name)}</label>`
export function chartStyle(f,v={},extra=''){
 const layouts=[['journal',t('期刊组合图','Manuscript plate')],['classic',t('四联诊断图','Four-panel diagnostics')]]
 if(f.noClassic)layouts.pop()
 if(f.style)f.panels.forEach((p,i)=>layouts.push(['panel'+i,p.label]))
 const base=select('view_layout',t('图版布局','Layout'),layouts,v.layout||'journal')
 const choices=f.style?select('view_language',t('图中文字','Figure text'),[['auto',t('跟随界面','Like interface')],['en','English'],['zh','中文']],v.language||'auto')+
 select('view_tone',t('配色','Colours'),[['auto',t('期刊色或页首自选','Journal or custom')],['contrast',t('靛蓝与珊瑚','Blue & coral')],['mono',t('灰阶校样','Grayscale')]],v.tone||'auto'):''
 const zoom=select('view_zoom',t('预览','Preview'),[['100',t('适应宽度','Fit')],['125','125%'],['160','160%'],['200','200%']],v.zoom||'100')
 return `<div class="ca-settings">${base}${choices}${zoom}</div>${extra?`<div class="lx-controls ca-toggles">${extra}</div>`:''}
 ${f.warnings?.map(e=>`<div class="lx-warning">${h(e)}</div>`).join('')||''}`
}
export function chartView(f,v={},guide=""){
 const width=['125','160','200'].includes(v.zoom)?v.zoom:'100'
 return `<div class="lx-chart ca-canvas" tabindex="0" aria-label="${h(f.title)}"><div style="width:${width}%">${f.svg}</div></div>
 ${plateGuide(guide,f)}<div class="ca-desc">${guide?"":`<p><strong>${h(f.title)}</strong>${f.caption?'　'+h(f.caption.replace(f.title+'. ','')):''}</p>`}
 ${f.refs?`<details><summary>${t('图形参考与读图说明','Figure references and reading notes')}</summary>
 <div class="ca-source">${f.refs.map(([label,url])=>`<a target="_blank" rel="noopener noreferrer" href="${h(url)}">${h(label)} ↗</a>`).join('')}</div>
 <p>${t('参考文献用于说明图形组织或统计方法。图中估计来自当前分析。单图可在“图版布局”中选择，颜色可在页首更改。','References inform the visual design or method. Estimates come from this analysis. Select an individual panel under Layout and adjust custom colours in the page header.')}</p></details>`:''}</div>`
}
export const chartMeta=f=>h((f.mm||183)+' mm')+'　·　'+(f.raster?t('原图与矢量标注','Image & vector labels'):t('矢量 SVG','Vector SVG'))+'　·　600 ppi'
export function artExtras(f,att=''){
 return `<button type="button" data-act="tif" ${att}>TIFF ↓</button>
 <button type="button" data-act="paperpdf" ${att}>${f.raster?t('图版 PDF','Plate PDF'):f.style?t('矢量 PDF','Vector PDF'):t('PDF 校样','PDF proof')} ↓</button>
 ${f.caption?`<button type="button" data-act="caption" ${att}>${t('图注','Caption')} ↓</button>`:''}`
}
export function addArt(files,f){
 if(!f?.style)return
 files['figure-caption.txt']=captionText(f)
 f.details?.forEach(q=>files['panels/'+q.name+'.csv']=csv(q.data))
}
const captionText=f=>[f.caption||f.title,'',...f.refs.map(([name,url])=>name+'  '+url)].join('\n')
export function chartActions(ctx,get,name){
 const raster=async format=>ctx.work(t('按印刷尺寸导出图版','Exporting at print size'),async()=>{
    const f=get(),width=f.mm||183
    if(format==='pdf'&&f.style){
       const {platePDF}=await import('./clinical-vector.mjs?v=e268544052fa96')
       return save(name()+'.pdf',await platePDF(f),'application/pdf')
    }
    const {renderFile}=await import('./figure-layout.mjs?v=e268544052fa96')
    const size=f.svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)
    const plate={svg:f.svg,physical:{width_mm:width,height_mm:f.height||width*(+size[2])/(+size[1]),dpi:600,pixels:[Math.round(width*600/25.4)]}}
    return save(name()+'.'+format,await renderFile(plate,format))
 })
 return {tif:()=>raster('tiff'),paperpdf:()=>raster('pdf'),png:()=>raster('png'),caption:()=>save(name()+'-caption.txt',captionText(get()),'text/plain;charset=utf-8')}
}
export function keepArt(root,render){
 const marker=root.querySelector('.ca-settings'),before=marker?.getBoundingClientRect().top
 render()
 const next=root.querySelector('.ca-settings')
 if(marker&&next&&before>0&&Math.abs(next.getBoundingClientRect().top-before)>1)window.scrollBy(0,next.getBoundingClientRect().top-before)
}
