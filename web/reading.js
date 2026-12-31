import {setupNotebook} from './reading-notebook.mjs?v=75c45309f7193f'
import {listenWhileMounted} from './labkit.mjs?v=75c45309f7193f'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
