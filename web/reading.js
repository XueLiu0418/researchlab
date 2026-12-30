import {setupNotebook} from './reading-notebook.mjs?v=ec74853b0a8b68'
import {listenWhileMounted} from './labkit.mjs?v=ec74853b0a8b68'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
