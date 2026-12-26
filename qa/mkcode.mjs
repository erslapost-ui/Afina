// genera el SVG del EAN de ejemplo 3 (retinol) con la misma función de la app
const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const G=['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const R=L.map(x=>x.replace(/./g,c=>c==='0'?'1':'0'));
const P=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
const d12='200000000004'; const s=d12.split('').map(Number).reduce((t,n,i)=>t+n*(i%2?3:1),0); const code=d12+((10-s%10)%10);
const d=code.split('').map(Number),par=P[d[0]]; let bits='101';
for(let i=1;i<=6;i++)bits+=(par[i-1]==='L'?L:G)[d[i]]; bits+='01010'; for(let i=7;i<=12;i++)bits+=R[d[i]]; bits+='101';
const W=1280,H=720,mw=6,x0=(W-bits.length*mw)/2; let r='';
for(let i=0;i<bits.length;i++) if(bits[i]==='1') r+=`<rect x="${x0+i*mw}" y="220" width="${mw}" height="260"/>`;
process.stdout.write(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#d9cfc2"/><rect x="${x0-60}" y="190" width="${bits.length*mw+120}" height="340" fill="#fff"/>${r}</svg>`);
console.error(code);
