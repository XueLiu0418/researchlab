import {setupNotebook} from './reading-notebook.mjs?v=7fa4ffbeb7ab75'
import {listenWhileMounted} from './labkit.mjs?v=7fa4ffbeb7ab75'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
