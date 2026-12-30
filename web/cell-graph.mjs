import {UMAP,UndirectedGraph,louvain} from './vendor/cells.mjs'
export function seeded(value){
 let seed=value>>>0
 return ()=>{seed=(seed+0x6D2B79F5)|0;let x=Math.imul(seed^seed>>>15,1|seed);x=(x+Math.imul(x^x>>>7,61|x))^x;return ((x^x>>>14)>>>0)/4294967296}
}
export function communities(d,p){
 const graph=new UndirectedGraph(),knn=d.indices,k=knn[0].length-1
 const around=knn.map(a=>new Set(a))
 for(let i=0;i<knn.length;i++)graph.addNode(i)
 for(let i=0;i<knn.length;i++){
    for(const j of knn[i]){
       if(i===j||graph.hasEdge(i,j))continue
       let same=0
       for(let id of knn[j])if(around[i].has(id))same++
       const weight=same/(2*(k+1)-same)
       graph.addEdge(i,j,{weight})
    }
 }
 const q=louvain.detailed(graph,{resolution:Number(p.resolution),rng:seeded(p.seed),randomWalk:true,getEdgeWeight:'weight'})
 const ids=knn.map((_,i)=>q.communities[i])
 const tab=new Map()
 ids.forEach(x=>tab.set(x,(tab.get(x)||0)+1))
 const mapping=new Map([...tab].sort((a,b)=>b[1]-a[1]).map(([k],i)=>[k,i]))
 const labels=ids.map(x=>mapping.get(x))
 return {labels,sizes:[...tab.values()].sort((a,b)=>b-a),groups:tab.size,modularity:q.modularity,edges:graph.size}
}
export function embed(d,p,report=()=>{}){
 const g=communities(d,p)
 report({step:'clusters',...g,labels:undefined})
 let xy
 if(p.embedding==='pca')xy=d.scores.map(v=>v.slice(0,2))
 else{
    const model=new UMAP({nNeighbors:d.indices[0].length,nEpochs:+p.epochs,nComponents:2,minDist:+p.minDist,spread:1,random:seeded(p.seed)})
    model.setPrecomputedKNN(d.indices,d.distances)
    const n=model.initializeFit(d.scores)
    for(let i=0;i<n;i++){model.step();if(i%12===0)report({step:'umap',value:Math.round(100*i/n)})}
    xy=model.getEmbedding().map(v=>v.map(q=>+q.toFixed(6)))
 }
 if(xy.some(c=>c.length!==2||!c.every(Number.isFinite)))throw new Error('Invalid embedding')
 return {...g,xy}
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=evt=>{
   try{
     const {data,options,onlyGraph}=evt.data
     const output=onlyGraph?communities(data,options):embed(data,options,message=>self.postMessage({message}))
     self.postMessage({output})
   }catch(e){self.postMessage({error:e.message||String(e)})}
 }
}
