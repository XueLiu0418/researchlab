import {setupNotebook} from './reading-notebook.mjs?v=e0e05098b7eaa4'
import {listenWhileMounted} from './labkit.mjs?v=e0e05098b7eaa4'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
