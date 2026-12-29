/* La lentille du verre (Liquid Glass), seule et sans dépendance : poserVerre(element), après que l'élément a sa taille.
   © 2026 Clément Gagnot. PolyForm Noncommercial 1.0.0. Explications : charte-graphique, composant Verre. */
const poserVerre=(()=>{
  const formes=new Map;let defs,n=0;              // une lentille par forme : largeur, hauteur, arrondi
  /* Déviation, de 0 à 1, selon la distance au bord (loi de Snell sur un bord arrondi, indice 1,5). */
  const devie=(()=>{const h=t=>(1-(1-t)**4)**.25,L=Array.from({length:65},(_,i)=>{const t=Math.max(.012,i/64),p=(h(Math.min(1,t+.002))-h(t-.002))/.004,a=Math.atan(p),b=Math.asin(Math.sin(a)/1.5);return Math.tan(a-b)*(.35+h(t))}),m=Math.max(...L);return t=>t>=1?0:L[Math.round(t*64)]/m})();
  function fabriquer(w,h,r,id){
    const bord=Math.min(22,w/2.2,h/2.2),fort=bord*3,q=w*h>5e4?2:1,c=document.createElement('canvas'),W=c.width=Math.ceil(w/q),H=c.height=Math.ceil(h/q),x=c.getContext('2d'),D=x.createImageData(W,H);
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      const X=(i+.5)*q-w/2,Y=(j+.5)*q-h/2,a=Math.abs(X)-w/2+r,b=Math.abs(Y)-h/2+r,A=Math.max(a,0),B=Math.max(b,0),l=Math.hypot(A,B),d=r-l-Math.min(Math.max(a,b),0),f=devie(Math.max(0,d/bord));
      let nx=0,ny=0;if(l>0){nx=A/l;ny=B/l}else if(a>b)nx=1;else ny=1;
      const o=(j*W+i)*4;D.data[o]=128-127*f*nx*Math.sign(X);D.data[o+1]=128-127*f*ny*Math.sign(Y);D.data[o+2]=128;D.data[o+3]=255}
    x.putImageData(D,0,0);
    const voie=(nom,k,m)=>`<feDisplacementMap in="SourceGraphic" in2="carte" scale="${(fort*k).toFixed(1)}" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix values="${m} 0 0 0 1 0" result="${nom}"/>`;
    defs.insertAdjacentHTML('beforeend',`<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feImage preserveAspectRatio="none" result="carte" x="0" y="0" width="${w}" height="${h}" href="${c.toDataURL()}"/>${voie('r',.93,'1 0 0 0 0 0 0 0 0 0 0 0 0 0 0')}${voie('v',1,'0 0 0 0 0 0 1 0 0 0 0 0 0 0 0')}${voie('b',1.07,'0 0 0 0 0 0 0 0 0 0 0 0 1 0 0')}<feBlend in="r" in2="v" mode="screen" result="rv"/><feBlend in="rv" in2="b" mode="screen"/></filter>`)}
  return e=>{
    const w=e.offsetWidth,h=e.offsetHeight;if(!w||!h)return;
    if(!defs){document.body.insertAdjacentHTML('beforeend','<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs></defs></svg>');defs=document.body.lastElementChild.firstElementChild}
    const r=Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius)||0,w/2,h/2),cle=[w,h,Math.round(r)]+'';
    if(!formes.has(cle)){
      const id='b-verre'+ ++n;fabriquer(w,h,r,id);formes.set(cle,id);
      if(formes.size>40){const [k,v]=formes.entries().next().value;document.getElementById(v)?.remove();formes.delete(k)}
    }
    e.style.setProperty('--lentille',`url(#${formes.get(cle)})`)}})();
