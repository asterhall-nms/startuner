// Le lien vivant entre un réglage et sa fiche d'explication.
// À l'ouverture d'un mod, une liane sort de la ligne, bourgeonne et fait éclore la fiche. Elle devient ensuite une tresse,
// qui glisse d'une ligne à l'autre sans jamais quitter la fiche.
const filament=(()=>{
const cv=document.getElementById('fil'),g=cv.getContext('2d'),main=document.getElementById('main'),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const N=56,P=Array.from({length:N},()=>({x:0,y:0,ux:0,uy:0,vx:0,vy:0,nx:0,ny:-1})); // x, y : place au repos ; u : écart ; v : vitesse
const T1=.75,T2=.93,T3=1.6,T4=2.3; // la liane a poussé, le bourgeon est ouvert, la fiche est ouverte, les feuilles se sont fondues
const ANCHOR=34; // hauteur de l'attache sur la fiche
const S=Math.sin,PI=Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>1-(1-clamp(x))**3,lens=()=>document.getElementById('lens');
let age=9,vine=0,out=1,alpha=0,fresh=true,row=null,raf=0,last=0,moved=0,angle=0,flash=0,pulses=[],K={},look='';
const mouse={x:-999,y:-999};

function colors(){
  const D=document.documentElement,k=D.dataset.color+D.hasAttribute('data-dark');if(k===look)return;look=k;
  const s=getComputedStyle(D),v=n=>s.getPropertyValue(n).trim(),night=D.hasAttribute('data-dark');
  K={night,line:v(night?'--soft':'--side'),edge:v(night?'--bg':'--side'),on:v('--on'),gold:v('--gold'),strand:night?v('--gold'):'#d5932a'};
}
// --- La naissance de la fiche ---
function open(b,left){
  const L=lens();if(!L)return;
  L.style.clipPath=b<1?`circle(${ease(b)*Math.hypot(L.offsetWidth,L.offsetHeight)}px at ${left?0:L.offsetWidth}px ${ANCHOR}px)`:'';
  [...L.children].forEach((e,i)=>{const o=ease((b-.35-Math.min(i,5)*.1)/.4);e.style.opacity=o<1?o:'';e.style.transform=o<1?`translateY(${(1-o)*10}px)`:''});
}
function done(){age=9;const L=lens();if(L){L.style.clipPath='';for(const e of L.children)e.style.opacity=e.style.transform=''}}
function birth(){if(still)return;age=0;vine=1;out=1;row=null;pulses=[];open(0,true);kick()}

// --- La forme du lien ---
// Le chemin au repos, dans le repère de la page de réglages : de la ligne vers le bord de la fiche qui lui fait face.
function place(r,L,o){
  const b=r.getBoundingClientRect(),c=L.getBoundingClientRect(),left=b.left<c.left,x0=(left?b.right:b.left)-o.left,x1=(left?c.left:c.right)-o.left;
  const y0=b.top+b.height/2-o.top,y1=c.top+Math.min(ANCHOR,c.height/2)-o.top,h=(x1-x0)*.75,q=Math.abs(y1-y0)<70?12:0,pts=[],len=[0];
  for(let i=0;i<=24;i++){const t=i/24,u=1-t,k=(a,b,c,d)=>u*u*u*a+3*u*u*t*b+3*u*t*t*c+t*t*t*d;pts.push([k(x0,x0+h,x1-h,x1),k(y0,y0+q,y1+q,y1)]);
    if(i)len.push(len[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]))}
  const total=len[24]||1;
  for(let i=0,j=0;i<N;i++){
    const s=total*i/(N-1);while(j<23&&len[j+1]<s)j++;
    const h=(s-len[j])/((len[j+1]-len[j])||1),p=P[i],x=pts[j][0]+(pts[j+1][0]-pts[j][0])*h,y=pts[j][1]+(pts[j+1][1]-pts[j][1])*h;
    // Quand la ligne change, l'écart garde le fil où il était : il rejoint sa place en souplesse.
    if(fresh)p.ux=p.uy=p.vx=p.vy=0;else{p.ux+=p.x-x;p.uy+=p.y-y}
    p.x=x;p.y=y;
  }
  fresh=false;return{total,left,l:c.left-o.left,r:c.right-o.left,t:c.top-o.top,b:c.bottom-o.top};
}
function springs(dt){
  const n=5,h=dt/n;
  for(let s=0;s<n;s++){
    for(let i=0;i<N-1;i++){const p=P[i],a=P[Math.max(0,i-1)],b=P[i+1],m=Math.min(1,Math.min(i,N-1-i)/(N-1)*3.2),k=420-300*m,d=34-23*m;
      p.fx=-k*p.ux+2600*(a.ux+b.ux-2*p.ux)-d*p.vx;p.fy=-k*p.uy+2600*(a.uy+b.uy-2*p.uy)-d*p.vy}
    const e=P[N-1];e.ux=e.uy=e.vx=e.vy=e.fx=e.fy=0; // toujours attaché à la fiche
    for(const p of P){p.vx+=p.fx*h;p.vy+=p.fy*h;p.ux+=p.vx*h;p.uy+=p.vy*h}
  }
}
function curve(t,total){
  const wave=still?0:Math.min(11,6+total/50),w=total/150,c=P.map((p,i)=>{
    const s=i/(N-1),a=P[Math.max(0,i-1)],b=P[Math.min(N-1,i+1)],dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;p.nx=-dy/l;p.ny=dx/l;
    const o=wave*Math.max(0,S(PI*s))**.7*(S(5.2*s*w-t*1.5)*.6+S(9.5*s*w+t*1.05+1)*.3+S(t*.6+2)*.25);return[p.x+p.ux+p.nx*o,p.y+p.uy+p.ny*o]});
  const part=(from,size)=>{const e=c.map(q=>[...q]);for(let i=0;i<N;i++){const x=(from+i/(N-1)*size)*(N-1),j=Math.min(N-2,Math.floor(x)),h=x-j;c[i]=[e[j][0]+(e[j+1][0]-e[j][0])*h,e[j][1]+(e[j+1][1]-e[j][1])*h]}};
  if(age<T1){const k=1-(1-age/T1)**2;part(0,k);c.forEach((q,i)=>q[1]+=S(t*9+i*.12)*(1-k)*20*(i/N)**2)} // pousse depuis la ligne
  if(out<1)part(1-out,out); // rentre dans la fiche
  return c;
}

// --- Le dessin ---
function stroke(p,w,color,a=1){
  g.globalAlpha=alpha*a;g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(...p[0]);
  for(let i=1;i<p.length-1;i++)g.quadraticCurveTo(p[i][0],p[i][1],(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2);
  g.lineTo(...p[p.length-1]);g.stroke();g.globalAlpha=alpha;
}
function dot(x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
function braid(c,t,total,a){
  for(const[f,color,w]of[[0,K.line,2.2],[2.094,K.on,2.2],[4.189,K.strand,2.6]])stroke(c.map((q,i)=>{
    const s=i/(N-1),e=Math.min(1,Math.max(0,S(PI*s))*2.2)*(5.5+1.5*S(t*.9+s*4))*a,b=s*total/17-t*2+f;return[q[0]+P[i].nx*S(b)*e,q[1]+P[i].ny*S(b)*e]}),w,color,.95*a);
  dot(...c[N-1],4.5,K.line);
}
function sprout(x,y,a,k){
  const l=13*k,ex=x+Math.cos(a)*l,ey=y+S(a)*l;g.strokeStyle=K.line;g.lineWidth=1.7;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(a+.5)*l*.6,y+S(a+.5)*l*.6,ex,ey);g.stroke();dot(ex,ey,2.1*k,K.on);
}
function leaf(x,y,a,l){
  g.save();g.translate(x,y);g.rotate(a);g.fillStyle=K.on;g.strokeStyle=K.line;g.lineWidth=1.3;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(l*.45,-l*.42,l,0);g.quadraticCurveTo(l*.45,l*.42,0,0);g.fill();g.stroke();
  g.beginPath();g.moveTo(0,0);g.lineTo(l*.75,0);g.stroke();g.restore();
}
function creeper(c,t,total,f){
  const w=i=>f*(3.6*(1-i/(N-1))**.8+.5)+1,grown=age<T1?1-(1-age/T1)**2:1,m=Math.max(4,Math.round(total/28));
  g.fillStyle=K.line;g.beginPath();c.forEach((q,i)=>g.lineTo(q[0]+P[i].nx*w(i),q[1]+P[i].ny*w(i)));for(let i=N-1;i>=0;i--)g.lineTo(c[i][0]-P[i].nx*w(i),c[i][1]-P[i].ny*w(i));g.closePath();g.fill();
  for(let j=1;j<m;j++){const i=Math.round(j/m*(N-1)),k=f*out*clamp(grown*(m-j))*clamp(grown*2);if(k>.05)sprout(...c[i],Math.atan2(P[i].ny,P[i].nx)+(j%2?0:PI)+.5*S(t*1.7+j)+.35,k)}
  dot(...c[N-1],4+f,K.line);dot(...c[N-1],2.4,K.gold);
}
// Un bourgeon, puis deux tiges à feuilles qui courent autour de la fiche pendant qu'elle s'ouvre.
function bloom(p,t){
  if(age<T1)return;
  const d=p.left?1:-1,x=p.left?p.l:p.r,y=p.t+ANCHOR,b=(age-T2)/(T3-T2),fade=1-ease((age-T3)/(T4-T3)),w=p.r-p.l,h=p.b-p.t,R=14,X=u=>x+d*u;
  if(b<.5){const k=ease((age-T1)/(T2-T1))*(1-clamp(b*2));for(const e of[-.75,0,.75])leaf(x-d*2,y,(p.left?0:PI)+e*(1+clamp(b*2)),22*k);dot(x,y,7*k,K.gold)}
  if(b<=0)return;
  for(const up of[1,-1]){ // la moitié du haut, puis celle du bas
    const y1=up>0?p.t:p.b,o=[],side=(u0,v0,u1,v1)=>{for(let i=0;i<=20;i++)o.push([X(u0+(u1-u0)*i/20),v0+(v1-v0)*i/20])},corner=(u,a0,a1)=>{for(let i=0;i<=6;i++){const a=a0+(a1-a0)*i/6;o.push([X(u+Math.cos(a)*R),y1+up*(R-S(a)*R)])}};
    side(0,y,0,y1+up*R);corner(R,PI,PI/2);side(R,y1,w-R,y1);corner(w-R,PI/2,0);side(w,y1+up*R,w,p.t+h/2);
    const len=[0];for(let i=1;i<o.length;i++)len.push(len[i-1]+Math.hypot(o[i][0]-o[i-1][0],o[i][1]-o[i-1][1]));
    const end=len[len.length-1],tip=end*ease(b*1.05),u=o.filter((_,i)=>len[i]<=tip);if(u.length<3)continue;
    stroke(u.map(([a,e],i)=>[a+S(len[i]*.05+t*3)*1.6*fade,e+S(len[i]*.065+t*2.6)*1.6*fade]),3.2*fade+.01,K.night?K.line:K.on,fade);
    for(let e=34,j=0;e<end;e+=46,j++){
      const k=clamp((tip-e)/70)*fade;if(k<.05)continue;
      const i=len.findIndex(a=>a>=e),[ax,ay]=o[i],[bx,by]=o[Math.max(0,i-2)],a=Math.atan2(ay-by,ax-bx),n=-up*d;
      j%3===2?sprout(ax,ay,a+n*1.1+.3*S(t*2+j),k*1.2):leaf(ax,ay,a+n*(.8+.2*S(t*2+j)),20*k);
    }
  }
}
function comet(c,s,size){
  const at=t=>{const j=Math.min(N-2,Math.floor(t*(N-1))),h=t*(N-1)-j;return[c[j][0]+(c[j+1][0]-c[j][0])*h,c[j][1]+(c[j+1][1]-c[j][1])*h]};
  g.lineCap='butt';g.strokeStyle=K.gold;
  for(let i=0;i<14;i++){const b=s-size*i/14,a=b-size/14;if(a<0||b>1)continue;g.globalAlpha=alpha*(1-i/14)**1.5;g.lineWidth=4.6*(1-i/18);g.beginPath();g.moveTo(...at(a));g.lineTo(...at(b));g.stroke()}
  g.lineCap='round';g.globalAlpha=alpha;
}

// --- La boucle : elle ne tourne que si le lien se voit ---
function frame(ms){
  raf=0;const dt=Math.min(.033,Math.max(0,ms-last)/1000);last=ms;
  const L=lens(),want=document.querySelector('.sheet .row.cur'),m=main.getBoundingClientRect(),wide=innerWidth>1080;
  let ok=!!(wide&&want&&want.checkVisibility()&&L&&!L.hidden&&L.parentNode===want.closest('.sheet'));
  if(ok){const b=want.getBoundingClientRect(),y=b.top+b.height/2;ok=y>m.top&&y<m.bottom}
  if(age<9){
    if(!ok)done();
    else{age+=dt;const left=(row&&row.isConnected?row:want).getBoundingClientRect().left<L.getBoundingClientRect().left;age>=T4?done():open((age-T2)/(T3-T2),left)}
  }
  if(age>=T3)vine=Math.max(0,vine-dt*1.2);
  const before=alpha;alpha=still?+ok:clamp(alpha+(ok?dt:-dt)*7);
  const D=devicePixelRatio||1,W=Math.round(m.width*D),H=Math.round(m.height*D);
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  cv.style.cssText=`left:${m.left}px;top:${m.top}px;width:${m.width}px;height:${m.height}px`;
  g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.clearRect(0,0,W,H);
  if(!before&&ok&&age>=9)fresh=true;
  if(ok){
    // Une ligne redessinée garde son lien. Changement de colonne : il rentre dans la fiche et ressort de l'autre côté.
    if(!row||!row.isConnected||row.closest('.sheet')!==want.closest('.sheet')){if(row&&row.dataset.p!==want.dataset.p)fresh=true;row=want}
    const side=r=>r.getBoundingClientRect().left<L.getBoundingClientRect().left;
    if(row===want||side(row)===side(want)){row=want;out=Math.min(1,out+dt*4.5)}
    else if(still)row=want;
    else if(age>=T3){out-=dt*8;if(out<=0){out=0;row=want;fresh=true}}
  }
  if(row&&row.isConnected&&L&&L.isConnected&&row.checkVisibility()&&!L.hidden&&alpha>0&&wide){
    colors();if(still)fresh=true;
    const o=row.closest('.sheet').getBoundingClientRect(),p=place(row,L,o),t=ms/1000;
    if(!still){
      const x=mouse.x-o.left,y=mouse.y-o.top;
      for(let i=4;i<N-4;i++){const q=P[i],X=q.x+q.ux-x,Y=q.y+q.uy-y,l=Math.hypot(X,Y);if(l&&l<44){const f=(1-l/44)*2600*dt/l;q.vx+=X*f;q.vy+=Y*f}} // s'écarte sous la souris
      springs(dt);
      if(age>=T3)pulses=pulses.map(s=>s+dt*1.7).filter(s=>s<1.1||(flash=1,false));else pulses=[];
      flash=Math.max(0,flash-dt*2.2);angle+=(P[0].vy*.004-angle)*.15;
    }
    g.setTransform(D,0,0,D,(o.left-m.left)*D,(o.top-m.top)*D);g.globalAlpha=alpha;g.lineCap=g.lineJoin='round';
    const c=curve(t,p.total),e=c[N-1];
    if(vine<1)braid(c,t,p.total,1-vine);if(vine>0)creeper(c,t,p.total,vine);if(age<T4)bloom(p,t);
    for(const s of pulses)comet(c,s*1.2,Math.min(.3,50/p.total));
    if(flash>0){g.globalAlpha=alpha*flash*.8;g.strokeStyle=K.gold;g.lineWidth=2;g.beginPath();g.arc(e[0],e[1],5+16*(1-flash),0,7);g.stroke();g.globalAlpha=alpha}
    g.save();g.translate(...c[0]);g.rotate(PI/4+angle);g.fillStyle=K.gold;g.strokeStyle=K.edge;g.lineWidth=2;g.beginPath();g.rect(-5,-5,10,10);g.fill();g.stroke();g.restore();
  }
  // Au repos quand le lien est caché, ou quand le joueur est dans une autre fenêtre (le jeu, par exemple).
  if(!still&&(ok||alpha>0)&&(age<9||document.hasFocus()||ms-moved<3000))raf=requestAnimationFrame(frame);
}
function kick(){moved=performance.now();if(!raf){last=moved;raf=requestAnimationFrame(frame)}}
addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY;if(!still)kick()},{passive:true});
addEventListener('focus',kick);
new MutationObserver(kick).observe(document.documentElement,{attributes:true,attributeFilter:['data-dark','data-color']});
// kick : le lien a pu bouger. birth : fait naître la fiche. pulse : une valeur a changé, une impulsion part vers la fiche.
return{kick,birth,pulse(){if(still||pulses.length&&pulses[pulses.length-1]<.12)return;pulses.push(0);kick()}};
})();
