import {chartStyle,chartView,chartMeta,artExtras,chartActions,addArt} from './clinical-art-controls.mjs?v=e268544052fa96'
import {h,t,save,slug,table,styleSheet} from './labkit.mjs?v=e268544052fa96'
import {sendTo,packageFigure} from './handoffs.mjs?v=e268544052fa96'
import {figureGuide,readingFile,readNote} from './figure-reading.mjs?v=e268544052fa96'
export const control=(key,label,primary=false,extra='')=>`<button type="button" data-act="${key}" ${primary?'class="lx-primary"':''} ${extra}>${label}</button>`
export const flag=(key,label,yes,attr='')=>`<label class="lx-check"><input type="checkbox" name="${key}" ${yes?'checked':''} ${attr}>${h(label)}</label>`
export const stats=rows=>`<div class="lx-grid lx-counts" style="--n:${rows.length}">${rows.map(([label,num])=>`<div class="lx-stat"><small>${h(label)}</small><b>${h(num)}</b></div>`).join('')}</div>`
export const hint=(txt,warn=false)=>`<div class="${warn?'lx-warning':'lx-info'}">${h(txt)}</div>`
export const sources=q=>`<div class="ca-source">${q.map(([key,url])=>`<a target="_blank" rel="noopener noreferrer" href="${h(url)}">${h(key)} ↗</a>`).join('')}</div>`
export function attachNotes(p,v,overview,parts,sim=false,warning=''){
 p.noClassic=true
 const notes=p.panels.map((q,i)=>({...parts[i],title:q.label,caption:q.caption}))
 const index=/^panel(\d+)$/.exec(v.layout||'')
 const one=index&&notes[+index[1]]
 p.reading={notes:one?[one]:[{...overview,title:p.title,caption:p.caption},...notes],opts:{lang:p.lang,sim,warning,overview:!one}}
 p.panelNotes=notes.map(q=>({...q,sim,limit:[q.limit,warning].filter(Boolean).join(' ')}))
 p.text=readingFile(p.reading.notes,p.reading.opts)
 return p
}
export function artSection(p,v,extra=''){
 const meta=chartMeta(p)
 return `<section class="lx-panel ap-plate" data-figure>
 <div class="lx-between"><h2>${t('研究图版','Research figure')}</h2><small>${meta}</small></div>
 ${chartStyle(p,v,extra)}${chartView(p,v,figureGuide(p.reading.notes,p.reading.opts))}
 <div class="lx-controls">${control('svg','SVG ↓',true)}${control('png','PNG ↓')}${artExtras(p)}${control('project',t('加入研究项目','Add to project'))}${control('studio',t('编辑组图','Figure studio')+' →')}${control('roadmap',t('图形摘要','Graphical abstract')+' →')}${control('submission',t('期刊适配','Journal prep')+' →')}${control('poster',t('制作海报','Make poster')+' →')}</div></section>`
}
export function artPackage(p){
 const files={'figure.svg':p.svg,'figure-reading.txt':p.text}
 addArt(files,p)
 return files
}
export function artButtons(ctx,get,name,source){
 const make=(q,item)=>packageFigure(q.svg,q.label||q.title,source?.()||'ResearchLab','',q.caption,item===undefined?{...q.reading.notes[0],sim:q.reading.opts.sim,limit:[q.reading.notes[0].limit,q.reading.opts.warning].filter(Boolean).join(' ')}:item)
 return {...chartActions(ctx,get,name),svg:()=>save(name()+'.svg',get().svg,'image/svg+xml'),
 studio:()=>{const f=get();sendTo('figstudio',{figures:f.panels.map((q,i)=>make(q,f.panelNotes[i])),title:f.title,claim:f.reading.notes[0].conclusion,note:f.caption})},
 project:()=>sendTo('workspace',make(get())),
 submission:()=>sendTo('submission',{figures:[make(get())]}),
 roadmap:()=>{const f=get();sendTo('roadmap',{mode:'abstract',...make(f),project:{title:f.title,methods:f.caption,results:f.reading.notes[0].read,takeaway:f.reading.notes[0].conclusion,limits:f.reading.notes[0].limit,sources:f.refs.map(v=>v.join(' ')).join('\n')}})},
 poster:()=>{const f=get();sendTo('poster',{...make(f),project:{title:f.title,methods:f.caption,results:f.reading.notes[0].read,takeaway:f.reading.notes[0].conclusion,limits:f.reading.notes[0].limit,sources:f.refs.map(v=>v.join(' ')).join('\n')}})}}
}
export function optionsChanged(input,v){
 if(!input.name.startsWith('view_'))return false
 const key=input.name.slice(5)
 if(!/^[A-Za-z][A-Za-z0-9_]*$/.test(key)||key==='constructor')return false
 v[key]=input.type==='checkbox'?input.checked:input.value
 return true
}
