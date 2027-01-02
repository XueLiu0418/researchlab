import {setupNotebook} from './reading-notebook.mjs?v=e268544052fa96'
import {listenWhileMounted} from './labkit.mjs?v=e268544052fa96'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
