import {setupNotebook} from './reading-notebook.mjs?v=fcb0b43d787f82'
import {listenWhileMounted} from './labkit.mjs?v=fcb0b43d787f82'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
