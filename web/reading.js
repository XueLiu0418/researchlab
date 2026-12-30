import {setupNotebook} from './reading-notebook.mjs?v=8810d9f55925a3'
import {listenWhileMounted} from './labkit.mjs?v=8810d9f55925a3'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
