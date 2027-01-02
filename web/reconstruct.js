import {mountMesh} from './mesh-studio.mjs?v=e268544052fa96'
export const mount=(main,ctx)=>mountMesh(main,ctx,async(main,ctx)=>{
 const old=await import('./reconstruct-classic.mjs?v=e268544052fa96')
 await old.mount(main,ctx)
 const link=document.createElement('button');link.textContent=globalThis.LabLang?.current==='en'?'3D studio':'返回三维工作室';link.onclick=()=>ctx.go('reconstruct')
 main.querySelector('.bar')?.append(link)
})
