import {h} from './labkit.mjs?v=76132d6224b2e7'
import {white,ink,muted,axis,labels,seq,box,seg,end,glyph,tip,g,label,pigments,cw,width} from './bio-draw.mjs?v=76132d6224b2e7'
import {volcanoDraw,heatDraw,violinDraw} from './bio-fields.mjs?v=76132d6224b2e7'
import {termDraw,rocDraw} from './bio-assess.mjs?v=76132d6224b2e7'
import {chordDraw,setsDraw} from './bio-links.mjs?v=76132d6224b2e7'
import {describePlot} from './bio-notes.mjs?v=76132d6224b2e7'
import {readingFile} from './figure-reading.mjs?v=76132d6224b2e7'
const draw={volcano:volcanoDraw,heat:heatDraw,go:termDraw,kegg:termDraw,venn:setsDraw,roc:rocDraw,violin:violinDraw,chord:chordDraw}
export function bioFigure(state){
 const {v,kind:k,model:r,input}=state
 const C=pigments(v),L=labels(v),lang=L('zh','en')
 const {summary,note,alerts,refs,title,name,pre}=describePlot(state,L)
 const f=draw[k](r,v,C,L),w=cw+20,mm=183
 const text=note.caption
 const fig=(height,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="183mm" height="${+(mm*height/w).toFixed(3)}mm" viewBox="0 0 ${w} ${height}" fill="${ink}" role="img" aria-label="${h(title)}" font-family="Arial,Helvetica,Microsoft YaHei,Noto Sans CJK SC,sans-serif"><title>${h(title)}</title><desc>${h(text)}</desc>${box(0,0,w,height)}${body}</svg>`
 const header=label(5,19,name,cw-width(f.note,13)-33,'start',14,ink,700)+end(cw-5,19,f.note,13,muted)
 const art=f.draw(cw)
 const detail=fig(f.h-13,g(10,-21,art))
 const full=fig(f.h+14,g(10,7,header+art)),bare=v.layout==='panel0'
 const opts={lang,sim:!!input.sim},notes=[note]
 return {title,svg:bare?detail:full,height:+(mm*(bare?f.h-13:f.h+14)/w).toFixed(3),caption:text,panels:[{label:L('仅图形与图例','Chart and key only'),caption:text,svg:detail}],
  refs,summary,colors:C,warnings:alerts,noClassic:true,style:'journal',mm,lang,reading:{notes,opts},panelNotes:[{...note,sim:opts.sim}],text:readingFile(notes,opts)}
}
