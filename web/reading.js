import {setupNotebook} from './reading-notebook.mjs?v=2828c03623818f'
import {listenWhileMounted} from './labkit.mjs?v=2828c03623818f'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
