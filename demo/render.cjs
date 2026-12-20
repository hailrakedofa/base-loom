'use strict';
// Reproduce the original static SVG using the same synthetic inputs as the HTML.
const fs=require('node:fs'), path=require('node:path');
const C=require('../src/core.cjs');
const rows=C.simulate(C.scenario('surge'));
const position=i=>64+70.5*i, y=base=>340-Number(base)/1e9*4.35;
const xs=rows.map((_,i)=>position(i)), draw=(x,y,t,size=16,c="#d9e9d8")=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+size+'">'+t+'</text>';
const pathline=rows.map((r,i)=>xs[i]+','+y(r.base)).join(' ');
const cap=(v,color,dashes)=>'<path d="M64 '+y(v)+'H840" stroke="'+color+'" stroke-dasharray="'+dashes+'" stroke-width="2"/>';
const points=rows.map((r,i)=>{
 const x=position(i),yy=y(r.base);
 return '<circle cx="'+x+'" cy="'+yy+'" r="'+(i===5?6:3.6)+'" fill="#e6ffa8"/>' + draw(x-6,365,String(i+1),12);
}).join('');
const guide=[0,13,26,39,52].map(g=>'<path d="M64 '+y(BigInt(g)*C.GWEI)+'H840" stroke="#42624c"/>'+draw(22,y(BigInt(g)*C.GWEI)+5,String(g),12)).join('');
const strip=rows.map((r,i)=>{
 const col={covered:'#aac6a0',squeezed:'#f4c583',blocked:'#e5897a'}[r.fees[0].state];
 return '<rect x="'+(position(i)-4)+'" y="380" width="50" height="6" rx="3" fill="'+col+'"/>';
}).join('');
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 452" role="img" aria-label="Base Loom demand surge. The 40 gwei cap clips the tip at block 6 and falls below base at block 7."><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#cfff83" stop-opacity=".26"/><stop offset="1" stop-color="#cfff83" stop-opacity="0"/></linearGradient></defs><rect width="920" height="452" rx="20" fill="#192c22"/><g font-family="system-ui,sans-serif">'+draw(23,33,'BASE LOOM / DEMAND SURGE',15,'#dff9a5')+draw(23,70,'The cap stays still. The base fee moves.',29,'#f4fae9')+guide+cap(40n*C.GWEI,'#cfaffe','8 5')+cap(52n*C.GWEI,'#f4c583','2 4')+'<polygon points="64,340 '+pathline+' 840,340" fill="url(#fade)"/><polyline points="'+pathline+'" fill="none" stroke="#e2f9a6" stroke-width="3"/><path d="M'+xs[5]+' 112V344" stroke="#d5ecbd" stroke-dasharray="3 5"/>'+points+strip+draw(64,419,'Block 6  •  38.443359375 gwei base  •  cap 40 → tip '+C.format(rows[5].fees[0].tip)+' gwei',14,'#eff6e9')+'</g></svg>\n';
fs.writeFileSync(path.join(__dirname,'demand-surge.svg'),svg);
