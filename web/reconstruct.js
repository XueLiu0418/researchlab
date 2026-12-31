import {mountMesh} from './mesh-studio.mjs?v=76132d6224b2e7'
export const mount=(main,ctx)=>mountMesh(main,ctx,async(main,ctx)=>{
 const old=await import('./reconstruct-classic.mjs?v=76132d6224b2e7')
 await old.mount(main,ctx)
 const link=document.createElement('button');link.textContent=globalThis.LabLang?.current==='en'?'3D studio':'返回三维工作室';link.onclick=()=>ctx.go('reconstruct')
 main.querySelector('.bar')?.append(link)
})
