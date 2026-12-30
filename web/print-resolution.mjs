// Declare the actual pixel density in PNG pHYs while preserving IDAT bytes.
const uint=arr=>new DataView(arr.buffer,arr.byteOffset,arr.byteLength)
const lut=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0})
function checksum(bytes){let c=0xffffffff;for(const b of bytes)c=lut[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
export function density(bytes,dpi=600){
 if(bytes.length<33||uint(bytes).getUint32(0)!==0x89504e47||!(dpi>0&&dpi<2000000))throw Error('Invalid PNG or density')
 const meta=new Uint8Array(21),dv=uint(meta),ppm=Math.round(dpi/0.0254)
 dv.setUint32(0,9);meta.set([112,72,89,115],4);dv.setUint32(8,ppm);dv.setUint32(12,ppm);meta[16]=1;dv.setUint32(17,checksum(meta.subarray(4,17)))
 const parts=[bytes.subarray(0,8)]
 let i=8
 while(i+12<=bytes.length){
   const n=uint(bytes).getUint32(i),end=i+12+n
   if(end>bytes.length)throw Error('Invalid PNG chunk')
   const kind=String.fromCharCode(...bytes.subarray(i+4,i+8))
   if(kind!=='pHYs')parts.push(bytes.subarray(i,end))
   if(kind==='IHDR')parts.push(meta)
   i=end
   if(kind==='IEND')break
 }
 return new Blob(parts,{type:'image/png'})
}
