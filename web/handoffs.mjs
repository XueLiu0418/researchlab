// Ephemeral hand-offs inside the active tab. Never stored in the URL or browser storage.
const box=new Map()
export function sendTo(name,item,goto=true){if(item)box.set(name,item);if(goto)location.hash='#'+name}
export function receive(name){const a=box.get(name);box.delete(name);return a}
export const packageFigure=(svg,label,source='',data='',stats='',reading=null)=>({file:new File([svg],'figure.svg',{type:'image/svg+xml'}),label,source,data,stats,reading})
