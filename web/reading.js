import {setupNotebook} from './reading-notebook.mjs?v=c77bdc12ec2592'
import {listenWhileMounted} from './labkit.mjs?v=c77bdc12ec2592'
export function mount(main){
 main.innerHTML='<section translate="no" class="lx bk"></section>'
 const el=main.firstElementChild
 const render=()=>setupNotebook(el)
 listenWhileMounted(el,render);render()
}
