import {setupNotebook} from './reading-notebook.mjs?v=76132d6224b2e7'
import {listenWhileMounted} from './labkit.mjs?v=76132d6224b2e7'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
