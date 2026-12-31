import {setupNotebook} from './reading-notebook.mjs?v=177c2bbdd63b0f'
import {listenWhileMounted} from './labkit.mjs?v=177c2bbdd63b0f'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
