import {setupNotebook} from './reading-notebook.mjs?v=6c2d9b324fe704'
import {listenWhileMounted} from './labkit.mjs?v=6c2d9b324fe704'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
