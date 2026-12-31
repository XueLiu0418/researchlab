import {mountMesh} from './mesh-studio.mjs?v=2828c03623818f'
export const mount=(main,ctx)=>mountMesh(main,ctx,async(main,ctx)=>{
 const old=await import('./reconstruct-classic.mjs?v=2828c03623818f')
 await old.mount(main,ctx)
 const link=document.createElement('button');link.textContent=globalThis.LabLang?.current==='en'?'3D studio':'返回三维工作室';link.onclick=()=>ctx.go('reconstruct')
 main.querySelector('.bar')?.append(link)
})
