// Only audited fixed revisions reach Pyodide. Never accept Python via a text box.
import {library} from './cf-catalog.mjs?v=8810d9f55925a3'
const node=typeof process!=='undefined'&&!!process.versions?.node
let runtime
async function init(){
 const url=node?new URL('../../../work/full/site/runtime/py/',import.meta.url):new URL('../runtime/py/',import.meta.url)
 const lib=await import(new URL('pyodide.mjs',url).href)
 const indexURL=node?(await import('node:url')).fileURLToPath(url):url.href
 return lib.loadPyodide({indexURL,packages:[],fullStdLib:true,enableRunUntilComplete:false})
}
const driver=String.raw`
def _rl_draw(__src,__input):
 import ast,json
 # Explicitly remove all file readers, writers, Qt interfaces and exports.
 tree=ast.parse(__src.split('def export_svg(')[0])
 safe=[]
 skip={'read_table','_save_rgb_pdf','_rgba','_render_png','_png_bytes','_png'}
 for part in tree.body:
  if isinstance(part,(ast.FunctionDef,ast.ClassDef)):
   if part.name in skip:continue
   if any(isinstance(a,ast.Attribute) and a.attr in ('open','write','read') or isinstance(a,ast.Import) and any(b.name=='resvg_py' for b in a.names) for a in ast.walk(part)):continue
  elif not isinstance(part,(ast.Import,ast.ImportFrom,ast.Assign)):raise ValueError('Unrecognized template')
  safe.append(part)
 tree.body=safe
 ns={'__file__':'/tmp/figure.py','__name__':'researchlab_plot'}
 exec(compile(tree,'<Cell_Data_Fig>','exec'),ns)
 cols,rows=json.loads(__input)
 svg=ns['render'](rows=rows,headers=cols)
 if not isinstance(svg,str) or '<svg' not in svg or len(svg)>14000000:raise ValueError('Invalid output')
 return svg
_rl_draw(_raw_src,_raw_table)
`
export async function originalSVG(id,bytes,cols,rows){
 const spec=Object.hasOwn(library.templates,id)&&library.templates[id]
 if(!spec||!(bytes instanceof Uint8Array)||bytes.length>300000)throw Error('Unknown template')
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('')
 if(digest!==spec.expected)throw Error('Cell_Data_Fig SHA-256 mismatch')
 const payload=JSON.stringify([cols,rows])
 if(rows.length>9000||!rows.length||cols.length>20||payload.length>1400000)throw Error('Use 1–9000 rows and at most 1.4 MB.')
 if(!runtime)runtime=init().catch(e=>{runtime=undefined;throw e})
 const py=await runtime
 py.globals.set('_raw_src',new TextDecoder().decode(bytes))
 py.globals.set('_raw_table',payload)
 try{return py.runPython(driver)}
 finally{py.globals.delete('_raw_src');py.globals.delete('_raw_table')}
}
if(!node)self.onmessage=async e=>{
 const {id,bytes,cols,rows}=e.data
 try{self.postMessage({svg:await originalSVG(id,bytes,cols,rows)})}
 catch(err){self.postMessage({error:(err.message||String(err)).trim().split('\n').slice(-1)[0].slice(0,240)})}
}
