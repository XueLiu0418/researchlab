/* ResearchLab figure index. Miniatures illustrate methods, never display estimates. */
(()=>{
 const ink='#24335e',blu='#4055ae',rust='#b65b42',slate='#8494bc',mid='#6277bc',ice='#edf0fc',pale='#ccd6f3',lilac='#9174af',sand='#f0d1c5',wh='#fff'
 const s=(n,fn)=>Array.from({length:n},(_,j)=>fn(j)).join('')
 const c=(x,y,r=2.4,a=blu,b='none',w=1.25)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${a}" stroke="${b}" stroke-width="${w}"/>`
 const ring=(x,y,r,a=blu,i=wh)=>c(x,y,r,i,a,1.5)
 const b=(x,y,w,h,color=ice,stroke='none',radius=0,l=1.3)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${color}" stroke="${stroke}" stroke-width="${l}"/>`
 const p=(d,a=ink,w=1.65,fill='none',dot='')=>`<path d="${d}" fill="${fill}" stroke="${a}" stroke-width="${w}" ${dot?'stroke-dasharray="'+dot+'"':''}/>`
 const e=(x,y,w,h,stroke,fill='none',angle=0,l=1.35)=>`<ellipse rx="${w}" ry="${h}" cx="${x}" cy="${y}" fill="${fill}" stroke="${stroke}" stroke-width="${l}" transform="rotate(${angle} ${x} ${y})"/>`
 const l=(x,y,u,v,a=ink,w=1.55,d='')=>p('M'+x+' '+y+'L'+u+' '+v,a,w,'none',d)
 const arrow=(x,y,u,v,col=ink,w=1.6,sz=5)=>{
    const k=Math.atan2(v-y,u-x),dx=Math.cos(k),dy=Math.sin(k)
    return l(x,y,u-2*dx,v-2*dy,col,w)+p(`M${u} ${v}l${-dx*sz-dy*sz*.52} ${-dy*sz+dx*sz*.52}l${dy*sz*1.04} ${-dx*sz*1.04}Z`,col,.7,col)
 }
 const ax=p('M10 9v53h56',ink,1.5)+p('M7 21h3M7 39h3M7 53h3M24 62v3M42 62v3M60 62v3',ink,1)
 const band=(a,b,col)=>p(a+b,'none',0,col)
 const linepoints=(a,col,w=1.8,r=2)=>p('M'+a.map(q=>q.join(' ')).join('L'),col,w)+a.map(([x,y])=>ring(x,y,r,col)).join('')
 const whisker=(x,y,w,col,shape=false)=>p(`M${x-w} ${y-2.3}v4.6m0 -2.3h${w*2}m0 -2.3v4.6`,col,1.25)+(shape?b(x-2.35,y-2.35,4.7,4.7,col,col):c(x,y,2.8,col))
 const arch=(x,y,n=5,col=blu)=>s(n,i=>p(`M${x} ${y+i*4}h${i%2?17:22}`,i===0?col:slate,i===0?2:1.25))
 const hex=(x,y,r)=>seq(6).map(i=>[x+Math.cos(i*Math.PI/3)*r,y+Math.sin(i*Math.PI/3)*r])
 const seq=n=>Array.from({length:n},(_,i)=>i)
 const scatter=(x,y,w,h,n,col,phase=0)=>s(n,i=>{
    const a=i*2.4+phase,r=Math.sqrt(i/n),j=(i%4===0?1.5:1.1)
    return c((x+w*Math.cos(a)*r).toFixed(1),(y+h*Math.sin(a)*r).toFixed(1),j,i%4===2?mixCol(col):col)
 })
 const mixCol=a=>a===rust?'#d39479':a===lilac?'#b5a1cd':'#8497dc'
 const graph=(points,links)=>links.map(([i,j])=>l(...points[i],...points[j],slate,1.3)).join('')+points.map(([x,y],j)=>ring(x,y,j===0?4.3:3,j%3===1?rust:blu,j===0?ice:wh)).join('')
 const grid=(X,Y,w,h,dx,dy,fn)=>s(w*h,i=>{const a=i%w,j=Math.floor(i/w);return b(X+a*dx,Y+j*dy,dx-.95,dy-.95,fn(a,j))})
 const layout={
    stats:ax+s(3,i=>{const x=21+17*i,y=[31,10,22][i],col=[blu,rust,lilac][i];return l(x,y,x,y+28,col,1.3)+l(x-3,y,x+3,y,col)+l(x-3,y+28,x+3,y+28,col)+b(x-5.7,y+7,11.4,15,i===0?ice:i===1?sand:pale,col,1)+l(x-5,y+14,x+5,y+14,col,1.8)+c(x+1,y+32,1.4,col)}),
    rna:ax+l(10,34,65,34,slate,1,'2 3')+s(63,i=>{const u=i*23%63/62-.5,x=37+u*50,y=57-u*u*156+(i*41%15)-10;return c(x,y,Math.abs(u)>.365?1.85:1.4,Math.abs(u)<.29?slate:u>0?rust:blu)})+p('M48 12H58v3',rust,1.3)+p('M12 12H24',blu,1.5),
    clinical:ax+l(10,62,64,10,slate,1.1,'3 2')+band('M10 62V30H15V23H20V18H28V14H39V12H50V10H64','V21H49V25H32V29H27V34H20V44H15V60Z',ice)+p('M10 62V36H15V28H21V23H26V20H36V16H45V13H55V10H64',blu,2.2)+p('M10 62V48H18V40H23V37H32V31H39V21H52V15H56V11H64',rust,1.65)+ring(26,20,3,blu),
    nomogram:s(4,i=>{const a=13+i*15,u=[47,27,38,53][i];return l(10,a,64,a,i===3?blu:ink,1.45)+s(10,j=>l(10+j*6,a,10+j*6,a-(j%3?3:5.5),slate,1.2))+c(u,a,2.8,i===3?rust:blu)+l(u,a+3,u,a+8,rust,1,'2 2')}),
    deep:s(2,i=>s(i?4:3,j=>s(i?2:4,k=>l(12+24*i,(i?12:20)+16*j,36+24*i,(i?28:12)+16*k,pale,1.2))))+s(3,j=>ring(12,20+16*j,4,blu,wh))+s(4,j=>ring(36,12+16*j,4,blu,ice))+s(2,j=>ring(60,28+16*j,4,rust,sand)),
    moe:s(3,i=>{const y=12+i*24;return l(15,36,35,y,i===1?rust:slate,i===1?3:1.4)+l(43,y,60,36,slate,1.5)+b(31,y-6,14,12,i===1?lilac:ice,blu,3)+l(35,y,41,y,blu,1.6)})+p('M6 36l7-8 7 8-7 8Z',blu,1.5,pale)+ring(61,36,5,rust)+c(61,36,2,rust),
    biofig:ax+l(10,38,65,38,slate,1.2,'3 3')+s(2,j=>l(25+j*25,8,25+j*25,60,slate,1,'3 3'))+s(49,i=>{const x=13+((i*13)%51),d=Math.abs(x-38);return c(x,55-d*1.8+((i*29)%17)-6,1.65,d<13?slate:x<30?blu:rust)}),
    cellfig:ax+s(3,i=>{let x=21+i*17,y=[25,17,35][i],a=i===1?rust:blu;return b(x-6,y,12,60-y,i===1?'#f8e6e2':ice,a,1)+l(x,y-8,x,y+8,a)+l(x-3,y-8,x+3,y-8,a)+l(x-3,y+8,x+3,y+8,a)+s(6,j=>c(x+(j*7%9)-4,y+(j*11%19)-8,1.8,a))}),
    proteome:ax+s(12,i=>{const x=14+4.25*i,y=56-[6,17,13,31,7,11,39,22,11,34,15,5][i];return l(x,58,x,y,i%3===0?rust:blu,2)+(i%3===0?ring(x,y-2,2.3,rust):'')})+p('M12 34Q24 15 34 26T63 13',slate,1.2,'none','2 3'),
    stack:s(3,i=>{const y=15+i*21;return b(7,y-7,18,14,ice,blu,2)+l(11,y-2,21,y-2,blu,1.3)+l(11,y+2,18,y+2,slate,1.2)+l(25,y,42,36,slate,1.6)})+p('M35 36l9-10 9 10-9 10Z',blu,1.7,pale)+arrow(53,36,66,36,rust,1.9),
    models:s(3,i=>b(9+4*i,7+7*i,42,38,wh,[pale,slate,ink][i],3))+arch(23,28,3)+s(4,i=>b(24+i*7,51-[5,9,13,21][i],4,[5,9,13,21][i],i===3?rust:blu)),
    survival:ax+band('M10 10H19V12H27V19H41V24H57V30H65','V48H57V40H41V35H27V23H19V14H10Z',ice)+p('M10 11H19V14H27V22H41V31H57V39H65',blu,2)+p('M10 11H14V18H22V30H29V39H39V49H51V54H65',rust,2)+p('M34 19V25M47 28V34M61 36V42',blu,1.3)+p('M33 36V42M47 46V52',rust,1.3),
    advanced:ax+p('M12 47L64 9 64 28 12 60Z',pale,0,ice)+l(12,54,64,18,blu,1.8)+s(23,i=>c(13+i*2.2,54-i*1.57+(i*11%18)-8,1.67,i%3===0?rust:slate)),
    poster:b(14,6,44,60,wh,ink,2)+b(18,11,36,7,blu)+arch(19,23,3)+s(3,j=>b(43+j*4,32-[4,11,8][j],3,[4,11,8][j],j===1?rust:mid))+l(18,36,54,36,slate,1)+b(19,40,16,15,ice,slate)+p('M21 52L25 48 28 49 33 43',blu,1.5)+s(4,j=>l(39,41+j*4,53,41+j*4,mid,1.3))+l(18,60,48,60,slate),
    meta:p('M35 9V64',slate,1.25,'none','3 3')+s(5,i=>whisker([25,45,36,22,29][i],13+8*i,[12,11,23,10,16][i],i%2?mid:blu))+l(8,51,63,51,slate,1)+p('M20 59L31 55 42 59 31 63Z',rust,1.65,sand),
    evidence:b(8,8,39,48,ice,slate)+b(14,13,39,48,wh,ink)+arch(20,22,5)+l(51,49,64,63,blu,5)+ring(44,42,12.4,blu,wh)+p('M38 41L43 46 51 37',rust,2.3),
    synthesis:b(7,11,34,47,wh,ink)+arch(13,19,7)+b(11,29,26,6,sand,'none')+l(13,32,34,32,rust)+b(36,37,30,26,wh,blu,1)+grid(39,40,3,3,8.4,6.9,(i,j)=>i===1?j===0?rust:sand:j===0?mid:pale)+p('M46 15Q58 15 58 29L54 25M58 29L62 25',blu,1.6),
    reconstruct:s(3,i=>{const a=i*13;return p(`M6 ${44-a}l30 -13 30 13 -30 13Z`,slate,1.25,i===2?'#f3f5fc':ice)+e(36,44-a,15,5.8,blu,pale)})+p('M20 20C21 7 35 5 42 10S59 24 43 29C30 32 17 26 20 20Z',blu,1.45,ice)+p('M21 16L33 21 45 13 48 26 33 21 30 28M22 23L31 11 38 28',mid,1.1)+p('M36 29V61',rust,1.3,'none','3 3'),
    gel:b(7,9,58,51,ice,ink,2)+s(5,i=>b(11+i*10,12,8,44,'#f7f8fd')+s(3,j=>b(12+i*10,17+(i*3+j*17)%29,6.3,1.9+(i+j)%3,[blu,mid,slate,ink][(i+j)%4],undefined,.8)))+p('M11 11v47m21 -47v47m22 -47v47',rust,1.1,'none','2 2')+l(9,64,60,64,ink),
    radiomics:e(32,35,24,29,ink,ice)+e(32,35,21,25,slate,wh)+p('M29 15C8 20 14 50 22 49S23 56 31 56V15ZM35 15C55 19 52 49 43 50S41 56 35 56V15Z',mid,1.2,pale)+p('M21 25Q16 33 25 40M23 19Q18 24 26 30M41 20Q48 27 38 33M38 45Q44 44 45 35',mid,1.1)+p('M41 31L52 34 53 46 43 50 36 41Z',rust,1.5,sand)+b(40,42,26,22,wh,ink,2)+grid(43,45,4,3,5.3,5.35,(i,j)=>[pale,slate,blu,rust][(i+j*3)%4]),
    gbd:ring(35,34,26,ink,wh)+e(35,34,12,26,slate)+e(35,34,26,10,slate)+p('M12 22Q35 11 58 22M12 47Q35 55 58 47',slate,1.2)+p('M14 18L21 16 32 20 28 28 22 29 18 36 13 32ZM25 35L34 40 33 50 28 55 25 44ZM40 17L55 19 59 30 51 27 46 35 43 45 37 40 37 31 42 26Z',blu,1.25,pale)+p('M40 56L46 49 53 53 64 39',rust,2.4)+p('M57 41L64 39 65 47',rust,2.3),
    prep:b(4,12,26,32,wh,blu,1)+grid(6,15,3,5,7.65,5.5,(i,j)=>j===0?blu:i===0?sand:ice)+b(42,7,26,32,wh,blu,1)+grid(44,10,3,5,7.65,5.5,(i,j)=>j===0?mid:i===0?sand:ice)+p('M30 27H42M36 27V47',ink,1.5)+arrow(36,39,36,50,ink)+b(17,50,39,14,wh,ink,1)+grid(19,53,5,2,7,5,(i,j)=>j===0?i<2?blu:mid:i===0?sand:pale),
    registry:s(3,j=>b(9+4*j,7+6*j,40,44,[ice,pale,wh][j],j===2?ink:slate,1))+arch(23,27,3)+p('M23 56L29 47 36 52 43 45',blu,1.8)+ring(53,50,10.5,blu,ice)+p('M48 50l4 4 7 -8',blu,2),
    clinic:p('M35 21C17 -3 0 21 12 39Q19 50 35 61Q58 43 61 30C65 10 47 6 35 21Z',blu,1.65,ice)+p('M6 37H22L26 30 30 43 36 18 42 49 48 34 52 37H66',ink,2.1)+c(36,18,2.5,rust),
    vascular:p('M27 63V45C27 31 9 29 8 11H22C23 22 30 21 36 29C42 21 48 21 50 11H64C63 29 45 30 45 45V63Z',ink,1.5,ice)+p('M33 60V42C33 30 16 28 14 12M39 60V43C39 30 55 28 57 12',blu,1.65)+s(3,i=>e(36,45+7*i,9,2.75,slate,'none',0,1.05))+l(15,20,26,14,rust,1.55)+l(47,14,58,20,rust,1.55),


    clpm:s(2,i=>{let x=12+24*i;return arrow(x+6,17,x+18,17,blu,1.4,3.6)+arrow(x+6,55,x+18,55,rust,1.4,3.6)+arrow(x+3.6,21,x+21,50,blu,1.5,4.4)+arrow(x+3.6,51,x+21,22,rust,1.4,4.4)})+s(3,i=>{let x=12+24*i;return l(x,23,x,49,slate,1,'2.5 2.5')+e(x,17,6.6,5.4,blu,ice)+e(x,55,6.6,5.4,rust,'#fbede6')+c(x,17,1.55,blu)+c(x,55,1.55,rust)}),
    growth:ax+s(8,i=>{const a=[42,31,38,49,53,58,29,46][i],z=[10,21,8,30,44,23,36,17][i];return p(`M12 ${a}Q33 ${a-5-(i%3)*6} 63 ${z}`,slate,1,'none')})+band('M12 49Q37 44 64 30','L64 14Q39 35 12 39Z',pale)+p('M12 44Q39 40 64 22',blu,2.5)+c(14,43.8,2.6,blu)+c(38,36.6,2.6,blu)+c(63,22.5,2.6,rust),
    trajectory:ax+linepoints([[13,51],[25,48],[38,38],[51,21],[64,14]],blu)+linepoints([[13,14],[25,17],[38,22],[51,37],[64,51]],rust)+linepoints([[13,35],[25,34],[38,32],[51,31],[64,30]],lilac,1.6,1.75),
    kmeans:e(23,21,17,11,blu,ice,-22)+e(52,34,12,18,rust,'#fbede6',21)+e(24,51,15,10,lilac,'#f1ecf8',9)+scatter(23,21,13,8,17,blu)+scatter(52,34,9,13,17,rust)+scatter(24,51,11,7,15,lilac)+p('M19 21h8m-4 -4v8M48 34h8m-4 -4v8M20 51h8m-4 -4v8',ink,1.8),
    trial:p('M7 17h57M21 12v46',ink,1.4)+p('M7 14v6m14 -8v10M36 14v6M51 14v6M64 14v6',ink,1.4)+b(7,30,14,9,ice,blu,1)+b(7,50,14,9,'#fcece4',rust,1)+arrow(21,34.5,65,34.5,blu,2.1)+arrow(21,54.5,65,54.5,rust,2.1)+s(2,i=>s(3,j=>ring(30+j*11,34.5+i*20,2.6,i?rust:blu)))+c(21,17,3.1,blu),
    forest:p('M15 53V41L24 31L36 18L48 31L58 41V53M24 31V42L31 53M48 31V42L41 53',blu,1.8)+p('M12 30L24 17L30 23M60 30L48 17L42 23M12 30L7 40M12 30L16 37M60 30L65 40M60 30L56 37',slate,1.4)+s(2,i=>ring(24+i*24,17,3.1,slate,ice)+ring(12+i*48,30,2.4,slate))+b(31,11,10,10,ice,blu,2,1.8)+ring(24,31,4,blu,wh)+ring(48,31,4,blu,wh)+s(4,i=>{const x=[14,30,42,58][i];return b(x-4.2,50,8.4,8,i<2?ice:sand,i<2?blu:rust,1)+l(x-3,63,x+3,63,i<2?blu:rust,2.8)}),
    causalml:s(3,j=>s(4,i=>b(7+i*6,10+j*11,5,7,j===i?rust:i!==3?pale:blu)))+p('M35 14H40L47 25H56M35 25H56M35 36H40L47 25',ink,1.5)+ring(59,25,5.4,blu,ice)+l(35,59,35,44,slate,1,'2 2')+whisker(42,51,18,blu)+whisker(28,60,11,rust),
    causal:b(16,9,13,52,ice)+p('M12 8V61H66M29 9V61',slate,1.1,'none','3 2')+s(5,i=>{let y=14+i*10,a=[62,57,47,42,36][i],z=[19,26,17,23,21][i];return l(z,y,a,y,slate,1.35)+ring(a,y,2.9,rust)+b(z-2.4,y-2.4,4.8,4.8,blu)})+p('M12 9V61H66',ink,1.25),
    mediation:arrow(14,46,31,20,blu,2)+arrow(41,20,58,46,rust,2)+arrow(18,51,54,51,ink,1.6)+ring(11,51,6.7,blu,ice)+ring(61,51,6.7,ink,ice)+ring(36,15,7,rust,'#fbede7')+c(36,15,2.8,rust)+p('M8 61H64',slate,1.3,'none','2 3'),
    adjust:l(31,7,31,65,slate,1.25,'3 3')+s(4,i=>b(5,10+14*i,5+3*i,6,[pale,slate,mid,blu][i],undefined,1)+whisker([48,44,40,41][i],13+14*i,[15,14,13,11][i],i===3?rust:blu,i===3)),
    tuning:ax+s(7,i=>c(15+i*7,[47,33,22,30,43,32,19][i],2.4,blu))+p('M12 50C24 30 20 20 30 22S40 58 55 26L64 12',blu,1.9)+l(57,19,57,62,rust,1.3,'3 3')+ring(57,19,5.3,rust)+c(57,19,2,rust),
    benchmark:ax+l(10,62,65,10,slate,1.2,'3 3')+p('M10 62V46H15V30H20V22H29V16H42V11H65',blu,2.15)+p('M10 62H16V51H23V33H32V26H45V17H54V11H65',rust,1.75)+p('M10 62H20V47H30V35H45V29H55V17H65V11',lilac,1.6),
    rnaseq:ax+s(38,j=>{const x=13+j%14*3.7,y=55-((Math.abs(x-38)/23)**2)*(13+(j*53%26))+(j*37%6);return c(x,y,1.46,y<37?x<37?blu:rust:slate)})+p('M26 13V62M50 13V62M10 37H65',slate,1,'none','3 3')+scatter(16,18,4,7,8,blu)+scatter(60,19,4,9,9,rust),
    genes:scatter(18,24,12,16,34,blu)+scatter(40,15,9,8,19,mid)+scatter(34,47,11,16,39,lilac)+scatter(56,35,8,14,26,rust)+scatter(59,56,6,4,11,blu)+scatter(18,48,6,5,12,slate),
    pathomics:p('M7 23Q14 6 31 11T57 15Q70 27 61 48T34 61Q6 58 7 23Z',lilac,1.35,'#f6ebf1')+s(15,j=>{let a=j*2.4,r=Math.sqrt(j/15)*24,x=34+Math.cos(a)*r,y=35+Math.sin(a)*r;return e(x,y,4.4,3.1,j%4===1?rust:lilac,j%3?ice:'#e5d4ef',a*18)+c(x,y,1.65,j%4===1?rust:blu)})+p('M45 44L64 62',ink,5.7)+ring(39,38,12,ink,wh)+e(39,38,8.3,5.8,lilac,'#e4d8f1',40)+e(39,38,3.6,2,blu,blu,45),
    spatial:s(7,j=>s(7,i=>{const a=Math.hypot(j-3,i-3);return a>3.58?'':c(11+8*i+4*(j%2),12+7.8*j,3.25,[pale,slate,mid,blu,lilac,rust,sand][Math.min(6,Math.round(6*Math.exp(-((i-3.7)**2+(j-2.8)**2)/6)))])})),
    gbdpub:ax+band('M11 23L25 31 40 26 51 29 64 31','L64 57 51 43 40 37 25 39 11 32Z',pale)+l(40,10,40,62,slate,1.3,'3 3')+linepoints([[12,28],[25,35],[39,31]],blu,2.1,2.5)+p('M39 31L52 36L64 44',rust,2,'none','5 3')+p('M13 51L25 48 40 46 54 28 64 23',lilac,1.75),
    burden:p('M7 17L24 11 42 17 63 11V55L42 61 24 55 7 61Z',ink,1.45,ice)+p('M8 18L24 12V34L16 41 8 39Z',blu,1,pale)+p('M24 33V55L41 61 42 45Z',blu,1.05,mid)+p('M42 17L63 11V31L58 42 52 38 42 43Z',blu,1.15,pale)+p('M42 43L52 38 58 42 62 32 63 55 42 61Z',rust,1.3,sand)+p('M24 12V55M42 18V60',ink,1.25)+ring(49,27,5.1,blu)+c(49,27,2.1,blu),
    geo:e(29,51,20,7,blu,ice)+b(9,18,40,34,ice)+p('M9 18v33M49 18v33',blu,1.5)+s(2,i=>p(`M9 ${29+i*11}c0 9 40 9 40 0`,blu,1.45))+e(29,18,20,7,blu,pale)+p('M50 50L62 63',ink,4.7)+ring(45,45,12,ink)+p('M39 45h12m-6 -6v12',rust,1.8),
    review:p('M35 7V59M7 13H63M7 52H63',slate,1.1,'none','3 3')+whisker(25,22,14,blu,true)+whisker(40,32,15,rust,true)+whisker(29,43,17,blu,true)+p('M19 59L30 55 41 59 30 63Z',ink,1.25,mid),
    blots:b(7,18,58,34,ice,ink,2)+s(4,i=>s(2,j=>b(13+i*13,25+j*15,8,[4,2,3,5][(i+j)%4],(i+j)%2?mid:ink,'none',1.3)))+p('M10 14V9h24v5m4 0V9h23v5M7 57h58M7 63h36',blu,1.7)+b(24,22,12,10,'none',rust,1,1.45),
    rstats:ax+s(4,i=>s(5,j=>c(15+i*14+(j*3%7),52-i*8+j%2*4-j,1.5,j%2?blu:rust)))+p('M11 60Q26 41 35 39T64 17',blu,1.4)+e(24,21,15,9,mid,ice)+p('M20 28V14h6C34 14 33 22 26 22H20M26 22L33 29',ink,2.5),
    figstudio:b(7,9,58,54,wh,ink,1)+b(11,13,23,21,ice)+b(38,13,23,21,ice)+b(11,38,50,21,ice)+p('M14 30L19 24 24 26 30 16',blu,1.9)+s(4,i=>b(41+i*5,31-[8,14,6,10][i],3,[8,14,6,10][i],i===2?rust:blu))+s(3,i=>whisker(29+5*i,42+6*i,9,i===2?rust:blu)),
    paperagent:p('M9 9H32L43 20V55H9Z',ink,1.5,wh)+p('M32 9V20H43',blu,1.5,ice)+arch(15,21,5,blu)+b(31,33,34,29,wh,ink,2)+p('M37 56H60M37 56V39',slate,1.3)+linepoints([[40,51],[46,47],[51,49],[59,40]],rust,1.8,1.7)+p('M51 17Q60 19 60 26l-4 -4M60 26l3 -5',blu,1.75),
    segscale:p('M8 23V8H23M49 8H64V23M64 49V64H49M23 64H8V49',ink,1.8)+p('M14 34Q18 15 38 15C57 15 62 35 55 45S30 61 22 53Q13 49 14 34Z',slate,1.4,ice)+p('M21 34L31 24 46 26 51 40 41 49 28 46Z',blu,1.8,pale)+[[21,34],[31,24],[46,26],[51,40],[41,49],[28,46]].map(([x,y],j)=>ring(x,y,2.35,j===0?rust:blu)).join(''),
    reading:b(9,10,24,50,ice,ink,2)+b(35,10,27,50,wh,ink,2)+l(34,13,34,61,blu,1.4)+s(3,i=>b(13+5*i,30-i*6,3.5,7+i*6,[slate,mid,rust][i]))+s(3,i=>l(14,43+i*5,i===2?22:28,43+i*5,slate,1.2))+s(7,i=>l(41,18+5*i,i%3===2?51:56,18+5*i,i===0?blu:slate,i===0?2:1.15))+b(50,49,7,15,pale,blu,1),
    standards:b(15,10,43,54,wh,ink,3)+b(27,6,18,9,pale,blu,2)+s(3,i=>p(`M21 ${25+13*i}l3 3 6 -7`,i<2?blu:rust,1.85)+l(35,25+13*i,51,25+13*i,slate,1.7)),
    fabric:s(3,i=>b(6,9+i*21,15,13,ice,blu,1)+l(9,13+i*21,18,13+i*21,slate,1.3)+l(9,17+i*21,14,17+i*21,slate,1.3)+p(`M21 ${15+i*21}C30 ${15+i*21} 27 36 39 36`,i===1?rust:blu,1.7))+arrow(36,36,45,36,ink)+b(46,19,19,34,ice,ink,2)+grid(49,23,3,5,5,5.25,(i,j)=>i===0?mid:j===2?rust:pale),
    cfd:p('M6 10H65M6 62H65',ink,1.6)+s(7,i=>{const y=16+6.6*i,d=(y<36?-1:1)*(14-Math.abs(y-36)*.55);return p(`M6 ${y}H15C26 ${y} 23 ${y+d} 35 ${y+d}S49 ${y} 66 ${y}`,Math.abs(y-36)<9.9?rust:blu,1.2)})+ring(35,36,9,ink,ice)+arrow(52,16,65,16,blu,1.25,3.6),
    pulse:p('M6 15Q35 9 66 15M6 56Q35 62 66 56',slate,1.55)+p('M7 44H15C21 44 18 38 23 39L28 43 33 20 39 52 43 42Q50 28 54 39L57 44H65',blu,2.15)+c(33,20,2.3,rust)+p('M9 20H24M48 20H63M9 50H24M48 50H63',pale,1.3),
    docking:p('M8 50C7 30 8 16 23 13S40 23 33 28 26 40 39 47Q55 53 62 37Q69 61 43 63T8 50Z',blu,1.6,ice)+p('M10 37Q19 24 26 26C17 38 22 51 32 56',slate,1.2)+p('M40 31L46 21H57L63 31 57 41H46Z',ink,1.6)+p('M48 24H55M60 31L56 38M43 31L47 38',ink,1.25)+l(46,21,42,10,ink)+c(42,10,3.3,rust)+l(57,21,61,14,ink)+c(61,14,2.8,blu)+l(40,31,24,35,rust,1.3,'2 3')+l(46,41,40,53,rust,1.3,'2 3'),
    dynamics:p('M10 54C-2 17 40 5 57 17S56 58 38 59 12 48 16 34 25 7 48 11',slate,1.4,'none','2 3')+graph([[33,33],[49,19],[53,41],[36,50],[18,42],[16,26],[26,13]],[[0,1],[0,4],[0,5],[1,2],[2,3],[4,5],[5,6]])+c(33,33,4.1,blu)+arrow(52,43,65,55,rust,1.6),
    multiomics:s(3,i=>{const y=57-i*14;return p(`M7 ${y-10}l29 -10 29 10 -29 10Z`,i===1?rust:blu,1.6,i===1?'#fbede6':ice)+s(3,j=>l(18+j*7,y-10-j*2,39+j*7,y-3-j*2,i===1?rust:slate,1.2))})+p('M7 19L36 9 65 19 36 29Z',blu,1.7,wh)+p('M21 17Q34 10 49 20M22 19Q36 26 50 17',blu,1.4),
    multimodal:b(7,9,24,21,ice,blu,1)+e(19,19,8,7,blu)+e(21,19,3,5,rust,sand,27)+b(7,42,24,21,ice,blu,1)+s(3,j=>b(11+6*j,59-[8,13,5][j],4,[8,13,5][j],j===1?rust:blu))+p('M31 19C41 19 38 36 48 36M31 52C41 52 38 36 48 36',ink,1.65)+ring(55,36,9,blu,ice)+p('M50 36H60M55 31V41',blu,1.85),
    ihc:s(5,j=>s(5,i=>e(12+i*12,12+j*12,4.25,5.15,(i*4+j)%3?blu:rust,(i*4+j)%3?pale:sand,i*35+j*14,1.2))),
    skills:graph([[36,35],[36,11],[57,24],[57,48],[36,61],[15,48],[15,24]],[[0,1],[0,2],[0,3],[0,4],[0,5],[0,6],[1,2],[3,4],[5,6]])+ring(36,35,10.5,ink,ice)+p('M31 35l4 4 6 -8',blu,2.2),
    series:ax+band('M10 50L25 39 40 23 50 20 65 6','L65 32 50 35 40 40 25 46 10 58Z',pale)+p('M10 54l8 -8 6 2 9 -14 8 5 7 -12 7 3 10 -12',blu,2),
    variants:ax+s(42,i=>{const x=12+i*1.24;return c(x,56-(i*41%13)-Math.exp(-((i-24)**2)/4)*32,1.45,i>20&&i<27?rust:[blu,slate][Math.floor(i/6)%2])})+l(10,28,65,28,rust,1,'3 2')
 }
 window.labPlate=k=>Object.hasOwn(layout,k)?`<i class="plate method-plot" aria-hidden="true" data-method-plot="${k}"><svg viewBox="0 0 72 72" width="72" height="72" stroke-linecap="round" stroke-linejoin="round" fill="none">${layout[k]}</svg></i>`:''
})()


