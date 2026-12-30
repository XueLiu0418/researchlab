import {setupNotebook} from './reading-notebook.mjs?v=4f315cf3fdc053'
import {listenWhileMounted} from './labkit.mjs?v=4f315cf3fdc053'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
