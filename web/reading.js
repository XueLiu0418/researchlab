import {setupNotebook} from './reading-notebook.mjs?v=70f782790b3a66'
import {listenWhileMounted} from './labkit.mjs?v=70f782790b3a66'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
