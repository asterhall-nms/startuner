'use strict';
const T=new URLSearchParams(location.search).get('t');
const $=s=>document.querySelector(s);
const el=(t,a={},...c)=>{const e=document.createElement(t);for(const k in a){const v=a[k];if(v==null||v===false)continue;if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='class')e.className=v;else e.setAttribute(k,v===true?'':v)}for(const x of c.flat())if(x!=null&&x!==false)e.append(x);return e};
let U={},LANG='en',LANGS=[],VER='';
// Clair, sombre, ou comme Windows.
const night=matchMedia('(prefers-color-scheme:dark)');
let theme=document.documentElement.dataset.theme||'';
const paintTheme=()=>document.documentElement.toggleAttribute('data-dark',theme?theme==='dark':night.matches);
night.addEventListener('change',paintTheme);paintTheme();
const t=(k,v={})=>(U[k]||k).replace(/\{(\w+)\}/g,(m,x)=>x in v?v[x]:m);
const tn=(k,n,v={})=>t(k+(new Intl.PluralRules(LANG).select(n)==='one'?'_one':'_other'),{n:n.toLocaleString(LANG),...v});
const dec=()=>(1.5).toLocaleString(LANG)[1];
let S=null,cur=null,view='mod',running=false,adv=false,q='';
const edits=new Map(),opened=new Map();

async function api(n,b={}){
  let r,j;
  try{r=await fetch('/api/'+n,{method:'POST',headers:{'X-Token':T},body:JSON.stringify(b)});j=await r.json()}
  catch{toast(t('noreply'),{err:true});return null}
  if(j&&j.state)setState(j.state);
  if(!r.ok){render();toast(j.error,{err:true});return null}
  return j;
}
function setState(s){
  S=s;running=s.running;
  const m=new Map(s.mods.flatMap(x=>x.params).map(p=>[p.id,p]));
  for(const[k,v]of edits)if(!m.has(k)||m.get(k).value===v)edits.delete(k);
}
const param=id=>{for(const m of S.mods)for(const p of m.params)if(p.id===id)return p};
const val=p=>edits.has(p.id)?edits.get(p.id):p.value;
const num=v=>/^-?\d+\.\d+$/.test(v)?v.replace(/0+$/,'').replace(/\.$/,''):v;
const fr=v=>{const l=String(v).toLowerCase();return l==='true'?t('v_on'):l==='false'?t('v_off'):v===''?t('v_empty'):num(v).replace('.',dec())};
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
// Un nom technique se coupe entre ses mots, pas au milieu.
const tech=s=>s.split(/(?<=[a-z0-9])(?=[A-Z])|(?<=_)/).flatMap((x,i)=>i?[document.createElement('wbr'),x]:[x]);
const flip=v=>/^-/.test(v)?v.slice(1):/^0(\.0+)?$/.test(v)?v:'-'+v;
const out=(p,v)=>p.neg?flip(v):v;
const same=(p,a,b)=>p.kind==='text'?a===b:p.kind==='bool'?a.toLowerCase()===b.toLowerCase():parseFloat(a)===parseFloat(b);

// Défilement adouci (Lenis), sauf si Windows demande moins d'animations.
const glide={};
if(!calm)for(const id of['#main','#list'])
  glide[id]=new Lenis({wrapper:$(id),content:$(id).firstElementChild,autoRaf:true,lerp:.14});
function jump(id,y){const l=glide[id];if(!l){$(id).scrollTop=y;return}l.resize();l.scrollTo(y,{immediate:true,force:true})}

function toast(msg,o={}){
  const d=el('div',{class:o.err?'err':null},el('span',{},msg),o.act&&el('button',{onclick:()=>{d.remove();o.act[1]()}},o.act[0]));
  $('#toast').style.left=$('#prof').getBoundingClientRect().right+12+'px';$('#toast').style.right=innerWidth-$(gameAs==='pill'?'#gameb':'#upd').getBoundingClientRect().left+12+'px';$('#toast').replaceChildren(d);clearTimeout(toast.t);toast.t=setTimeout(()=>{d.classList.add('bye');setTimeout(()=>d.remove(),calm?0:180)},o.act||o.err?12000:4500);
}

const has=m=>m.params.some(p=>!p.advanced);
// Un mod qui parle à l'outil reste visible même sans réglage : replié, il semblait ne pas être reconnu.
const known=m=>m.rich&&!m.empty;
const plain=m=>!m.tool&&!m.house&&!has(m)&&!known(m);
const idle=m=>!m.tool&&(!m.enabled||m.empty);
// Le mod ouvert et ceux qu'on est en train de régler restent dans la liste, quels que soient les filtres.
const seen=m=>view==='mod'&&!q&&cur===m.id||m.params.some(p=>edits.has(p.id))||!(m.hidden||S.hideOff&&idle(m)||S.hidePlain&&plain(m));
const isShut=k=>!!(S.shut||{})[k];
// Menu réduit : ce que l'infobulle et le volet d'une icône disent.
const tell=(b,f)=>{b.tell=f;return b};
// Une partie de la liste, repliable. L'outil retient ce qui est replié.
function part(k,head,l,item,o={}){
  const shut=isShut(k),box=el('div',{class:'fold b-pli'+(shut?' shut':''),id:'f-'+k},el('div',{},l.length?l.map(item):el('p',{class:'void'},t('fo_empty'))));box.inert=shut;
  const b=el('button',{class:'fo','data-b-ouvre':true,'data-k':k,'aria-expanded':String(!shut&&!bandeau.mince),'aria-controls':'f-'+k,oncontextmenu:o.menu&&(e=>{e.preventDefault();o.menu(b,e.clientX||e.clientY?{x:e.clientX,y:e.clientY}:null)}),onclick:()=>{
    if(bandeau.mince)return;const on=!isShut(k);(S.shut=S.shut||{})[k]=on;b.setAttribute('aria-expanded',String(!on));box.classList.toggle('shut',on);box.inert=on;pill();api('fold',{name:k,enabled:on})}},head,el('small',{class:'b-texte'},l.length.toLocaleString(LANG)));
  tell(b,()=>({titre:o.name,texte:[o.info,k==='tools'||!l.length?'':t('nv_on',{k:(S.allOff?0:l.filter(m=>m.enabled&&!m.empty).length).toLocaleString(LANG),n:l.length.toLocaleString(LANG)})].filter(Boolean).join(' '),contenu:box.firstElementChild.innerHTML}));
  const more=o.menu&&el('button',{class:'more b-texte','aria-haspopup':'menu','aria-expanded':'false','aria-label':t('fo_more',{g:o.name}),title:t('fo_more',{g:o.name}),onclick:e=>o.menu(e.currentTarget)},icon('dots'));
  return el('section',{class:o.cls||'part',title:o.title,...(o.drop||{})},el('h2',{class:'folds'},b,more),box);
}
function sidebar(){
  const free=m=>!m.tool&&!groupOf(m);
  const cat=[['known',t('cat_known'),m=>free(m)&&!m.house&&known(m)],['set',t('cat_set'),m=>free(m)&&!m.house&&!known(m)&&has(m)],['none',t('cat_none'),m=>free(m)&&plain(m)],['tools',t('cat_tools'),m=>m.tool]];
  const list=S.mods.filter(seen),away=S.mods.length-list.length;
  const top=$('#list').scrollTop,item=m=>{
    const n=m.params.filter(p=>edits.has(p.id)).length;
    return el('button',{class:'mod '+(m.enabled&&!m.empty&&!S.allOff?'on':'off'),title:m.note||null,...drag(m),'data-m':m.id,'aria-current':view==='mod'&&!q&&cur===m.id?'true':null,onclick:()=>{q='';$('#q').value='';go(m.id)},oncontextmenu:e=>{e.preventDefault();modMenu(m,e)}},
      el('i',{'aria-hidden':'true'}),el('span',{},m.name,el('span',{class:'sr'},' ('+t(m.enabled?'v_on':'v_off')+')')),n?el('small',{class:'ed'},tn('edits',n)):m.empty?el('small',{},t('s_empty')):null)};
  const home=el('div',{class:'homes'},el('button',{class:'mod home','aria-current':view==='home'&&!q?'true':null,onclick:()=>show('home')},svgIcon('M3 9.2 10 3l7 6.2M5 8v8.5h10V8'),el('span',{class:'b-texte'},t('hm_nav'))),
    el('button',{class:'more again b-texte','aria-label':t('rf_btn'),title:t('rf_tip'),onclick:refresh},icon('refresh')));
  tell(home.firstChild,()=>({titre:t('hm_nav'),texte:t('nv_home')}));
  const house=list.filter(m=>free(m)&&m.house),sign={known:'bolt',set:'adjustments',none:'package',tools:'tool'};
  const gift=S.found&&!S.gift.installed&&!S.gift.hidden&&tell(el('button',{class:'mod off gift','aria-current':view==='gift'&&!q?'true':null,onclick:()=>show('gift')},el('i',{'aria-hidden':'true'}),icon('star','ti b-seul'),el('span',{class:'b-texte'},S.gift.name)),()=>({titre:S.gift.name,texte:t('gift_h')+'.'}));
  $('#mods').replaceChildren(home,
    ...(house.length?[part('house',[el('img',{src:'/asterhall.svg',alt:'',draggable:'false'}),el('span',{class:'b-texte'},t('cat_house'))],house,item,{cls:'house',name:t('cat_house'),info:t('nv_house')})]:[]),
    ...S.groups.map(g=>part('g'+g.id,[el('span',{class:'tile mini','data-tint':g.color},icon(g.icon)),el('span',{class:'b-texte'},gname(g))],list.filter(m=>m.group===g.id),item,{cls:'part grp2',name:gname(g),menu:(b,at)=>groupMenu(g,b,at),drop:drop(g)})),
    ...cat.flatMap(([k,h,f])=>{const l=list.filter(f);return l.length?[part(k,[icon(sign[k]),el('span',{class:'b-texte'},h)],l,item,{name:h,info:t('nv_'+k),...(k==='tools'?{}:{drop:drop(null)})})]:[]}),
    ...(gift?[el('h2',{class:'b-pli'},t('gift_h')),gift]:[]),
    el('div',{class:'tail'},S.mods.length?tell(el('button',{class:'away',onclick:()=>groupBox()},icon('plus'),el('span',{class:'b-texte'},t('fo_new'))),()=>({titre:t('fo_new'),texte:t('nv_folder')})):null,
      away?el('div',{class:'b-pli'},el('button',{class:'away','aria-haspopup':'menu',onclick:e=>filterMenu(e.currentTarget)},tn('ft_away',away))):null));
  $('#filter').classList.toggle('on',S.hideOff||S.hidePlain||S.mods.some(m=>m.hidden));
  jump('#list',top);pill();{const n=clashes().length,b=$('#clash');b.hidden=!n;b.replaceChildren(icon('alert-triangle'),el('span',{class:'b-texte'},tn('cf_nav',n)))}
  document.querySelectorAll('[data-view]').forEach(b=>b.toggleAttribute('aria-current',false)||(view===b.dataset.view&&!q&&b.setAttribute('aria-current','true')));
  giveBack();
}
// Relit les dossiers et dit ce qui a changé depuis la dernière lecture.
async function refresh(){
  if(edits.size)return toast(t('rf_pending'),{err:true});
  const mark=m=>JSON.stringify([m.files,m.models,m.content,m.enabled,m.rich,m.asks,m.params.map(p=>p.value)]),old=new Map(S.mods.map(m=>[m.folder,m]));
  if(!await api('state'))return;
  const now=new Map(S.mods.map(m=>[m.folder,m])),names=l=>l.map(m=>m.name).join(', ');
  const add=S.mods.filter(m=>!old.has(m.folder)),gone=[...old.values()].filter(m=>!now.has(m.folder)),chg=S.mods.filter(m=>old.has(m.folder)&&mark(m)!==mark(old.get(m.folder)));
  if(view==='mod'&&!S.mods.some(m=>m.id===cur))first();
  render(true);$('.again')?.focus({preventScroll:true});
  const said=[add.length&&t('rf_new',{m:names(add)}),chg.length&&t('rf_chg',{m:names(chg)}),gone.length&&t('rf_gone',{m:names(gone)})].filter(Boolean);
  toast(tn('rf_done',S.mods.filter(m=>!m.tool).length)+' '+(said.length?said.join(' '):t('rf_same')));
}
const svgIcon=d=>{const s=svg('svg',{viewBox:'0 0 20 20','aria-hidden':'true',class:'ic'});s.append(svg('path',{d}));return s};
// Le repère du mod choisi glisse d'une ligne à l'autre.
let pillY=null;
function pill(){
  $('.pill')?.remove();const b=$('.mod[aria-current=true]');if(!b||bandeau.mince||b.closest('.fold.shut')){pillY=null;return}
  const y=b.offsetTop,p=el('span',{class:'pill','aria-hidden':'true'});
  p.style.top=y+'px';p.style.height=b.offsetHeight+'px';p.style.left=b.offsetLeft+'px';p.style.width=b.offsetWidth+'px';$('#mods').prepend(p);
  if(pillY!=null&&pillY!==y&&!calm)p.animate([{transform:`translateY(${pillY-y}px)`},{transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'});
  pillY=y;
}
function go(id){if(cur!==id)lensP=null;view='mod';cur=id;render();jump('#main',0);turn()}

function control(p){
  const lab={'aria-label':p.group+', '+p.label,'aria-describedby':'lens'};
  if(p.kind==='bool'){
    const i=el('input',{type:'checkbox',role:'switch',...lab,onchange:()=>set(p,i.checked?'true':'false')});
    i.checked=val(p).toLowerCase()==='true';return el('span',{class:'sw'},i,el('s'));
  }
  if(p.kind==='text')return el('input',{class:'txt',value:val(p),...lab,oninput:e=>set(p,e.target.value)});
  const box=el('span',{class:'num'});let sl;
  const i=el('input',{inputmode:'decimal',value:out(p,num(val(p))).replace('.',dec()),...lab,oninput:()=>put(i.value,true),onkeydown:e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();bump((e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:1))}}});
  const[lo,hi]=ends(p,'min','max');
  const put=(t,typing)=>{const v=t.trim().replace(',','.');
    const ok=(p.kind==='int'?/^-?\d+$/:/^-?\d+(\.\d+)?$/).test(v)&&(lo==null||+v>=lo)&&(hi==null||+v<=hi);
    box.classList.toggle('bad',!ok);i.setAttribute('aria-invalid',String(!ok));if(!typing)i.value=v.replace('.',dec());set(p,ok?out(p,v):v,!ok);if(sl)sl.sync()};
  const bump=d=>{let v=(parseFloat(i.value.replace(',','.'))||0)+d*stepOf(p);if(lo!=null)v=Math.max(lo,v);if(hi!=null)v=Math.min(hi,v);put(String(+v.toFixed(6)))};
  box.append(hold(t('dec'),k=>bump(-k),'−'),i,hold(t('inc'),k=>bump(k),'+'));
  sl=slider(p,lab['aria-label'],v=>put(String(v)));return sl?el('span',{class:'dial'},sl,box):box;
}
// Les bornes d'un réglage, telles qu'affichées : une consommation est notée en négatif dans le jeu.
const ends=(p,a,b)=>{const x=p[a],y=p[b];return p.neg?[y==null?null:-y||0,x==null?null:-x]:[x,y]};
// Le pas vient de l'auteur du mod ; sans indication, il suit la taille de la valeur : 0,01 pour 0,25 et 10 pour 250.
function autoStep(p){
  if(p.step)return p.step;
  const v=Math.abs(parseFloat(p.orig))||0,s=v?10**(Math.floor(Math.log10(v))-1):.1;
  return p.kind==='int'?Math.max(1,s):+s.toPrecision(1);
}
const stepOf=p=>{const s=autoStep(p);return p.kind==='int'?Math.max(1,Math.round(s)):s};
// Un curseur n'a de sens qu'entre deux bornes connues : conseillées de préférence, sinon absolues.
function slider(p,label,put){
  let[a,b]=ends(p,'low','high');const[lo,hi]=ends(p,'min','max');
  if(a==null)a=lo;if(b==null)b=hi;if(a==null||b==null||b<=a)return null;
  const pos=v=>Math.min(1,Math.max(0,(v-a)/(b-a))),now=()=>parseFloat(out(p,val(p)).replace(',','.'));
  const r=el('input',{type:'range',min:a,max:b,step:'any',tabindex:-1,'aria-label':label,oninput:()=>{
    const s=stepOf(p);let v=+r.value;v=v-a<s/2?a:b-v<s/2?b:Math.round(v/s)*s;put(+Math.min(b,Math.max(a,v)).toFixed(6));paint()}});
  const at=v=>{r.value=v;box.style.setProperty('--v',pos(v))},paint=()=>{const v=now();if(!isNaN(v))at(v)};
  const mark=p.game?parseFloat(out(p,p.game)):NaN,box=el('span',{class:'range'},r,mark>=a&&mark<=b?el('i',{style:'--at:'+pos(mark),title:t('no_mod')+' : '+fr(String(mark)),'aria-hidden':'true'}):null);
  box.sync=paint;box.at=at;paint();return box;
}
// Quand beaucoup de valeurs changent d'un coup, elles glissent vers la nouvelle au lieu de sauter.
let slideId=0,slideEnd=null;
const shown=()=>new Map([...document.querySelectorAll('.row')].map(r=>[r.dataset.p,r.querySelector('.num input')?.value]));
function slide(from){
  slideEnd?.();if(calm)return;
  const f=x=>parseFloat((x||'').replace(',','.')),l=[];
  for(const r of document.querySelectorAll('.row')){
    const i=r.querySelector('.num input');if(!i)continue;const a=f(from.get(r.dataset.p)),b=f(i.value);
    if(isFinite(a)&&isFinite(b)&&a!==b)l.push({i,g:r.querySelector('.range'),a,b,end:i.value,d:Math.max(...[a,b].map(x=>(String(x).split('.')[1]||'').length))})}
  if(!l.length)return;
  const id=++slideId,t0=performance.now();
  slideEnd=()=>{slideId++;slideEnd=null;for(const x of l){x.i.value=x.end;x.g?.sync()}};
  const step=now=>{
    if(id!==slideId)return;const k=Math.min(1,Math.max(0,(now-t0)/420)),e=1-(1-k)**3;
    if(k===1)return slideEnd();
    for(const x of l){const v=x.a+(x.b-x.a)*e;x.i.value=v.toFixed(x.d).replace('.',dec());x.g?.at(v)}
    requestAnimationFrame(step)};
  step(t0);
}
for(const e of['pointerdown','keydown'])addEventListener(e,()=>slideEnd?.(),true);
// Garder le bouton enfoncé fait défiler la valeur, de plus en plus vite.
function hold(label,f,txt){
  let h=0,n=0,k=1;const stop=()=>{clearTimeout(h);h=0};
  const again=()=>{f(k);n++;h=setTimeout(again,n<8?90:35)};
  return el('button',{tabindex:-1,'aria-label':label,title:t('step_tip'),onpointerdown:e=>{if(e.button)return;e.target.setPointerCapture(e.pointerId);n=0;k=e.shiftKey?10:1;f(k);stop();h=setTimeout(again,380)},
    onpointerup:stop,onpointercancel:stop,onlostpointercapture:stop,onclick:e=>{if(!e.detail)f(1)}},txt);
}
const bad=new Set();
function set(p,v,isBad){
  isBad?bad.add(p.id):bad.delete(p.id);
  if(!isBad&&same(p,v,p.value))edits.delete(p.id);else edits.set(p.id,v);
  document.querySelector(`[data-p="${p.id}"]`)?.classList.toggle('mod-ed',edits.has(p.id));
  bar();sidebar();lens(p);paintPresets();filament.pulse();
}
function bar(){
  for(const b of bad)if(!edits.has(b))bad.delete(b);
  const n=edits.size,b=bad.size;{const B=$('#bar');B.classList.toggle('up',!!n);B.inert=!n}
  if(!n)review(false);else if(!$('#review').hidden)fillReview();
  if(n)
  $('#count span').textContent=b?tn('fix',b):running?t('close_to_save'):tn('changed',n);
  $('#save').disabled=!!b||running;$('#save').style.opacity=b||running?.5:1;
}

// Relire ses changements avant de les enregistrer.
function review(open){
  const R=$('#review'),b=$('#count');if(open===undefined)open=R.hidden;
  if(open===!R.hidden)return;b.setAttribute('aria-expanded',String(open));R.hidden=!open;if(open)fillReview();
}
function fillReview(){
  const R=$('#review'),top=R.scrollTop;
  R.replaceChildren(...S.mods.map(m=>{
    const l=m.params.filter(p=>edits.has(p.id));if(!l.length)return null;
    return el('section',{},el('h3',{},m.name),el('ul',{},l.map(p=>{
      const v=edits.get(p.id),u=p.unit?' '+p.unit:'';
      return el('li',{class:bad.has(p.id)?'bad':null},el('button',{class:'link',onclick:()=>{review(false);reveal(m,p)}},p.group===p.label?p.label:p.group+', '+p.label.toLowerCase()),
        el('span',{class:'chg'},el('s',{},el('span',{class:'sr'},t('rv_from')+' '),fr(out(p,p.value))),svgIcon('M4 10h11M11 6l4 4-4 4'),el('b',{},el('span',{class:'sr'},t('rv_to')+' '),bad.has(p.id)?v:fr(out(p,v))+u)),
        el('button',{class:'plain',onclick:()=>{const from=shown();edits.delete(p.id);bad.delete(p.id);const o=!R.hidden;render(true);slide(from);if(o&&edits.size)R.querySelector('button')?.focus({preventScroll:true})}},t('undo')))})))}).filter(Boolean));
  R.scrollTop=top;
}
// Ouvre la page d'un mod sur un réglage précis.
function reveal(m,p){
  q='';$('#q').value='';view='mod';cur=m.id;if(p.advanced)adv=true;lensP=null;render();
  const r=document.querySelector(`[data-p="${p.id}"]`);if(!r)return jump('#main',0);
  const d=r.closest('details');if(d)d.open=true;
  requestAnimationFrame(()=>{const M=$('#main');jump('#main',Math.max(0,r.getBoundingClientRect().top-M.getBoundingClientRect().top+M.scrollTop-M.clientHeight/3));
    r.querySelector('.ctl input')?.focus({preventScroll:true});lens(p);r.classList.add('ok')});
}
function row(p,showMod){
  const r=el('div',{class:'row'+(edits.has(p.id)?' mod-ed':''),'data-p':p.id,onmouseenter:()=>lens(p),onfocusin:()=>lens(p)},
    el('div',{},el('b',{},showMod?p.group+' : '+p.label.toLowerCase():p.label),el('span',{class:'k'},[showMod,p.detail].filter(Boolean).join(', ')||tech(p.name))),
    el('div',{class:'ctl'},control(p),el('span',{class:'u'},p.unit||'')));
  return r;
}
const ICON={"info": "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\"><circle cx=\"10\" cy=\"10\" r=\"8\"/><path d=\"M10 9v5M10 6v.2\"/></svg>", "warn": "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\"><path d=\"M10 2.6 18.4 17H1.6ZM10 8v4M10 14.4v.2\"/></svg>"};
let lensP=null,born=false; // born : la page d'un mod vient de s'ouvrir, sa fiche va naître
const pinOf=p=>{const m=S.mods.find(m=>m.params.includes(p));return!!m&&pinned('set',setId(m,p))};
function lens(p){
  const sh=document.querySelector('.sheet'),L=$('#lens');if(!sh||!L)return;
  const r=sh.querySelector(`[data-p="${p.id}"]`);if(!r)return;
  document.querySelectorAll('.row.cur').forEach(x=>x!==r&&x.classList.remove('cur'));r.classList.add('cur');lensP=p;
  const lim=!p.neg&&p.min!=null&&p.max!=null&&p.max<100000?[el('dt',{},t('range')),el('dd',{},t('range_v',{a:fr(String(p.min)),b:fr(String(p.max))}))]:[];
  const block=(k,x,o)=>{const b=el('div',{class:'box '+k},el('span',{class:'ico'}),el('div',{},o&&el('b',{},o),el('p',{},x)));b.firstChild.innerHTML=ICON[k];return b};
  const note=p.comment&&p.comment.split(/\s+/).length>3?p.comment:'',v=parseFloat(out(p,val(p))),[lw,hg]=ends(p,'low','high'),far=(lw!=null&&v<lw)||(hg!=null&&v>hg);
  const said=note&&block('info',note,t('by_author'));if(said)said.querySelector('p').lang='en';
  L.replaceChildren(...[el('h4',{},p.label),p.auto&&said,block('info',p.help),(p.auto||p.guess)&&el('p',{class:'auto'},t(p.auto?'guess_auto':'guess_inf')),
    p.doc&&el('p',{class:'auto'},t('by_player')+' ',p.doc!==LANG&&el('button',{class:'link',onclick:()=>api('web',{id:p.id})},t('translate'))),
    p.warn&&block('warn',p.warn),far&&block('warn',t('out_adv',{a:lw==null?'−∞':fr(String(lw)),b:hg==null?'∞':fr(String(hg))})),!p.auto&&said,
    el('dl',{},el('dt',{},t('at_start')),el('dd',{},fr(out(p,p.orig))),p.game&&[el('dt',{},t(p.gameBy?'no_mod_by':'no_mod')),el('dd',{},fr(out(p,p.game)))],p.lost&&[el('dt',{},t('your_value')),el('dd',{},fr(out(p,p.lost)))],lim,el('dt',{},t('tech_name')),el('dd',{},tech(p.name)),p.comment&&!note&&!p.game&&[el('dt',{},t('author_note')),el('dd',{lang:'en'},p.comment)],lw!=null&&hg!=null&&[el('dt',{},t('advised')),el('dd',{},t('range_v',{a:fr(String(lw)),b:fr(String(hg))}))]),
    !same(p,val(p),p.orig)&&el('button',{class:'link',onclick:()=>{edits.set(p.id,p.orig);if(same(p,p.orig,p.value))edits.delete(p.id);bad.delete(p.id);r.replaceWith(row(p,r.dataset.m));render(true);lens(p)}},t('reset')),
    el('button',{class:'link pinb',onclick:async()=>{const m=S.mods.find(m=>m.params.includes(p));if(m&&await pinIt('set',setId(m,p))){const x=param(p.id);if(x)lens(x)}}},t(pinOf(p)?'pin_off':'pin_on')),
    !edits.has(p.id)&&!p.lost&&el('div',{class:'keep'},p.kept&&el('span',{},t('keep_yes')),el('button',{class:'link',onclick:async()=>{if(await api('keep',{id:p.id,enabled:!p.kept}))render(true)}},t(p.kept?'keep_off':'keep_on')))].filter(Boolean));
  L.hidden=false;
  if(matchMedia('(max-width:1080px)').matches){L.style.transform='';delete L.dataset.on;if(r.nextSibling!==L)r.after(L);return}
  if(L.parentNode!==sh)sh.append(L);
  if(born){born=false;filament.birth()}else filament.kick();
}
// Le lien (filament.js) suit la ligne quand la page défile, quand un groupe s'ouvre ou quand la fenêtre change.
$('#main').addEventListener('scroll',()=>filament.kick(),{passive:true});
const follow=new ResizeObserver(()=>filament.kick());
const svg=(t,a)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const k in a)e.setAttribute(k,a[k]);return e};

function sheet(ps,modId){
  const groups=new Map();for(const p of ps){if(!groups.has(p.group))groups.set(p.group,[]);groups.get(p.group).push(p)}
  // Beaucoup de groupes d'un seul réglage : une liste simple se lit mieux.
  const flat=groups.size>4&&ps.length<=groups.size*1.5,sects=ps.some(p=>p.section);
  // Si tous portent le même nom, on l'écrit une fois au lieu de le répéter à chaque ligne.
  const one=(flat||sects)&&groups.size>1&&ps.every(p=>p.label===ps[0].label&&!p.detail);
  const line=(p,grouped)=>{const r=row(p);if(grouped){r.querySelector('b').textContent=p.group;const k=r.querySelector('.k');one?k.remove():k.textContent=p.label+(p.detail?', '+p.detail:'');r.classList.toggle('slim',one)}return r};
  const fold=(name,l,rows,open)=>{const k=modId+name,d=el('details',{class:'grp',ontoggle:()=>opened.set(k,d.open)},el('summary',{},name,el('em',{},tn('nset',l.length))),rows);d.open=opened.has(k)?opened.get(k):open||l.some(p=>edits.has(p.id));return d};
  const body=el('div',{class:'body'});
  if(one)body.append(el('p',{class:'common'},el('b',{},ps[0].label),ps[0].unit?' ('+ps[0].unit+')':''));
  if(sects){
    const by=new Map();for(const p of ps){const k=p.section||'';if(!by.has(k))by.set(k,[]);by.get(k).push(p)}
    if(by.has('')){const l=by.get('');by.delete('');by.set('',l)}
    for(const[g,l]of by)body.append(fold(g||t('sect_other'),l,el('div',{class:'rows'},l.map(p=>line(p,groups.size>1))),true));
  }else if(flat)body.append(el('div',{class:'rows grp'},ps.map(p=>line(p,true))));
  else for(const[g,l]of groups){
    const rows=el('div',{class:'rows'},l.map(p=>row(p)));
    body.append(groups.size<=3?el('section',{class:'grp'},el('h3',{},g),rows):fold(g,l,rows,false));
  }
  return el('div',{class:'sheet'},body,el('aside',{id:'lens',hidden:true}));
}
// Deux colonnes quand la fenêtre est large et que la liste, tous groupes ouverts, dépasse l'écran.
// Compter les lignes au lieu de les mesurer évite que la page change de forme quand on ouvre un groupe.
function columns(){
  const P=$('#view .page'),M=$('#main'),l=P?[...P.querySelectorAll(':scope>.sheet')]:[];if(!l.length)return;
  const top=l[0].getBoundingClientRect().top-M.getBoundingClientRect().top+M.scrollTop,n=s=>P.querySelectorAll(s).length;
  P.classList.toggle('duo',M.clientWidth>=1500&&top+n('.row')*66-n('.row.slim')*16+n('.grp')*54>M.clientHeight);
}

function modPage(m){
  const can=m.listed&&!m.empty,sw=el('input',{type:'checkbox',role:'switch','aria-label':t('enable_x',{m:m.name}),disabled:!can||running,onchange:async()=>{const on=sw.checked,r=await api('toggle',{id:m.id,enabled:on});if(!r)return;render();
    if(!r.first)return toast(t(on?'toggled_on':'toggled_off',{m:m.name}));
    const n=S.mods.find(x=>x.id===m.id),alone=!n||n.first;
    toast(t(alone?'fi_on':'fi_on2',{m:m.name}),{act:alone?[t('fi_undo'),()=>unplace(m)]:[t('fi_see'),()=>show('conflicts')]})}});
  sw.checked=m.enabled&&!m.empty;
  const P=m.params.filter(p=>adv||!p.advanced||edits.has(p.id)),ex=P.filter(p=>p.source==='exml'),lu=P.filter(p=>p.source==='lua'),hid=m.params.filter(p=>p.advanced).length;
  const out=[el('div',{class:'head'},el('div',{},el('div',{class:'title'},el('h1',{},m.name),m.score&&bolt(m)),el('p',{class:'lead'},m.desc||t('no_desc')),(m.house||m.author)&&el('p',{class:'who'},m.house&&el('span',{class:'ours',title:t('house_tip')},el('img',{src:'/asterhall.svg',alt:''}),t('house_one')),m.author&&t('by',{a:m.author})),m.before&&m.enabled&&!m.empty&&el('p',{class:'who'},t('od_one',{d:day(S.gameDate)})),!m.tool&&memo(m)),
      el('div',{class:'state'},!m.tool&&!(m.gift&&!m.nexus)&&el('button',{class:'plain nx',onclick:()=>api('web',{id:m.id})},t(m.nexus?'nexus':'nexus_find')),el('span',{},t(m.empty?'s_empty':m.enabled?'s_on':'s_off')),el('span',{class:'sw'},sw,el('s')))),
    el('div',{class:'links'},el('button',{class:'link',onclick:()=>api('open',{id:m.id})},t('open_folder')),m.params.length&&!m.rich?el('button',{class:'link',onclick:()=>api('web',{id:m.id,name:'document'})},t('suggest')):null,can&&!m.tool&&!leading(m)&&!(m.asks&&!m.refused)&&el('button',{class:'link',onclick:()=>firstBox(m)},t('fi_btn')),el('button',{class:'link',onclick:()=>hideMod(m,!m.hidden)},t(m.hidden?'ft_unhide':'ft_hide')),
      !m.tool&&el('button',{class:'link','aria-haspopup':'menu',onclick:e=>placeMenu(m,e.currentTarget)},groupOf(m)?t('fo_is',{g:gname(groupOf(m))}):t('fo_in')),
      !m.tool&&el('button',{class:'link',disabled:running||!!S.diag.phase,onclick:()=>m.gift?gift('del'):cleanBox(m)},t(m.gift?'gift_del':'dl_one')))];
  if(m.empty)out.push(note(t(m.vortex?'empty_vortex':'empty_dir')));
  else if(!m.listed)out.push(note(t('unseen')));
  const cl=clashes().filter(c=>c.mods.includes(m.id));
  out.push(firstNote(m,cl));
  if(cl.length)out.push(note(t('cf_note',{m:[...new Set(cl.flatMap(c=>c.mods).filter(x=>x!==m.id))].map(nameOf).join(', ')}),el('button',{class:'plain',onclick:()=>show('conflicts')},t('cf_see'))));
  if(m.gift&&S.gift.old)out.push(note(t('gift_upd'),el('button',{class:'plain',disabled:running,onclick:()=>gift('add',true)},t('gift_updb'))));
  if(m.bad)out.push(note(t('bad_file',{e:m.bad})));
  if(m.presets)out.push(presets(m));
  if(ex.length&&lu.length||lu.length){
    if(ex.length)out.push(el('h2',{class:'src'},t('next_launch')),sheet(ex,m.id));
    out.push(el('h2',{class:'src'},t('rebuild_h'),el('button',{class:'link',onclick:build,style:'font:400 15px Text'},t('run_amumss'))),el('p',{},t('rebuild_p')));
    if(ex.length){out.push(...stack(lu,m.id))}else out.push(sheet(lu,m.id));
  }else if(ex.length)out.push(sheet(ex,m.id));
  if(!P.length&&!m.empty)out.push(el('div',{class:'empty'},el('h2',{},t(m.tool?'tool_h':'none_h')),el('p',{},m.tool?t('tool_p'):m.rich?t('known_p'):m.content?t('content_p',{n:m.content.toLocaleString(LANG)}):t('files_p'))));
  if(P.length&&m.content)out.push(el('p',{class:'lead beside'},t('content_note',{n:m.content.toLocaleString(LANG)})));
  if(hid){const c=el('input',{type:'checkbox',role:'switch','aria-label':t('show_adv',{n:hid}),onchange:()=>{adv=c.checked;render(true)}});c.checked=adv;out.push(el('div',{class:'adv'},el('span',{class:'sw'},c,el('s')),el('span',{},t('show_adv',{n:hid}))))}
  return out;
}
// Les préréglages livrés par l'auteur : ils remplissent la page, rien n'est écrit avant « Enregistrer ».
const fits=(m,c)=>Object.entries(c.values).every(([id,v])=>{const p=m.params.find(x=>x.id===id);return p&&same(p,val(p),v)});
function presets(m){
  return el('section',{class:'presets','aria-labelledby':'psh'},el('h2',{id:'psh'},t('presets')),
    el('div',{class:'seg'},m.presets.map(c=>el('button',{'data-ps':c.id,onclick:()=>{const from=shown();
      for(const[id,v]of Object.entries(c.values)){const p=m.params.find(x=>x.id===id);bad.delete(id);if(same(p,v,p.value))edits.delete(id);else edits.set(id,v)}
      lensP=null;render(true);document.querySelector(`[data-ps="${c.id}"]`)?.focus({preventScroll:true});slide(from)}},c.name)),el('span',{class:'own'},t('ps_custom'))),
    el('p',{role:'status',id:'psi'}));
}
function paintPresets(){
  const m=S.mods.find(m=>m.id===cur),b=document.querySelectorAll('[data-ps]');if(!m||!b.length)return;
  const on=m.presets.find(c=>fits(m,c));
  b.forEach(x=>x.setAttribute('aria-pressed',String(!!on&&x.dataset.ps===on.id)));
  $('.own').classList.toggle('on',!on);const i=$('#psi'),x=on?on.info:t('ps_own');if(i.textContent!==x)i.textContent=x;
}
// L'éclair : une jauge de ce que le mod raconte à l'outil.
const BOLT='M13.6 1.5 4.2 14.2h6.1L8.4 24.5 19.8 10.6h-6.6z';
function boltIcon(n,big){
  const y=24.5-23*n/100,id='b'+(big?'g':'p'),s=svg('svg',{viewBox:'-6 -4 36 34','aria-hidden':'true',class:'bolt'+(n===100?' full':'')});
  const clip=svg('clipPath',{id});clip.append(svg('rect',{x:-6,y,width:36,height:40}));
  s.append(clip,svg('path',{d:BOLT,class:'rim'}),svg('path',{d:BOLT,class:'juice','clip-path':`url(#${id})`}));
  if(n===100)for(const d of['M-1.5 5.5l2.6 1.6-1.4 1.5 2.7 1.7','M24.5 18.5l-2.6-1.6 1.4-1.5-2.7-1.7','M20.5 1.5l-1.2 2.4 1.9.3-1 2.3','M1.2 24l1.6-2.2-1.9-.5 1.5-2.1'])s.append(svg('path',{d,class:'spark'}));
  return s;
}
const pct=n=>(n/100).toLocaleString(LANG,{style:'percent'});
function bolt(m){
  const n=m.score.total;let h=0;
  const tip=el('div',{class:'tip',id:'tip',hidden:true},el('b',{},t('cp_name')+(LANG==='fr'?' : ':': ')+pct(n)),el('p',{},t(n===100?'cp_full':'cp_tip')),el('button',{class:'link',onclick:guide},t(n===100?'cp_doc':'cp_how')));
  const b=el('button',{class:'boltb','aria-label':t('cp_name')+', '+pct(n),'aria-haspopup':'dialog','aria-describedby':'tip',onclick:()=>{show(false);scoreBox(m)}},boltIcon(n));
  const show=on=>{clearTimeout(h);h=setTimeout(()=>{tip.hidden=!on;tip.style.translate='';const x=on?tip.getBoundingClientRect().right-innerWidth+20:0;if(x>0)tip.style.translate=-x+'px'},on?120:220)};
  const w=el('span',{class:'boltw',onmouseenter:()=>show(true),onmouseleave:()=>show(false),onfocusin:()=>show(true),onfocusout:e=>w.contains(e.relatedTarget)||show(false),onkeydown:e=>{if(e.key==='Escape')tip.hidden=true}},b,tip);
  return w;
}
const guide=()=>api('web',{name:'guide'});
async function infos(m,name,d){
  if(edits.size)return toast(t('upd_pending'),{err:true});
  if(await api('infos',{id:m.id,name})){d.close();render(true);toast(t('as_done'))}
}
function scoreBox(m){
  const make=(k,n)=>k||n?el('button',{class:'primary',onclick:()=>infos(m,'new',d)},k?t(k):tn('as_add',n)):null;
  const n=m.score.total,d=el('dialog',{class:'scoreb','aria-labelledby':'sbh',onclick:e=>{if(e.target===d)d.close()},onclose:()=>{d.remove();$('.boltb')?.focus({preventScroll:true});$('#tip')&&($('#tip').hidden=true)}},
    el('div',{class:'in'},el('div',{class:'sbt'},boltIcon(n,true),el('div',{},el('h2',{id:'sbh'},t('cp_name')),el('strong',{},pct(n)))),
      el('p',{},n===100?t('cp_full')+' ':'',t('cp_lead')),
      el('ul',{class:'parts'},m.score.parts.map(x=>el('li',{class:x.got>=x.max?'ok':x.got?'some':null},el('div',{},el('b',{},t('cp_'+x.key)),el('span',{},t('cp_'+x.key+'_h'))),el('em',{},x.got.toLocaleString(LANG)+' / '+x.max),el('i',{style:'--v:'+x.got/x.max,'aria-hidden':'true'})))),
      m.score.problems&&el('div',{class:'fixes'},el('b',{},t('cp_fix')),el('ul',{},m.score.problems.map(x=>el('li',{},x)))),
      (m.todo||m.infos)&&el('div',{class:'author'},el('b',{},t('as_h')),el('p',{},t('as_p')),m.infos?el('p',{},el('b',{},t('as_ship'))):null,el('div',{class:'acts'},
        !m.infos?make(m.todo?'as_new':null):m.todo?make(null,m.todo):null,m.infos?el('button',{class:'link',onclick:()=>infos(m,'open',d)},t('as_open')):null)),
      el('div',{class:'acts'},el('button',{class:'plain',onclick:guide},t(n<100?'cp_how':'cp_doc')),el('button',{class:'plain',onclick:()=>d.close()},t('close')))));
  document.body.append(d);d.showModal();
}
// Le mod offert avec l'outil.
async function gift(what,again){
  if(edits.size)return toast(t('upd_pending'),{err:true});
  const g=S.gift;if(!await api('gift',{name:what}))return;
  if(what==='add'){view='mod';const m=S.mods.find(m=>m.gift);if(m)cur=m.id;toast(t(again?'gift_updd':'gift_done',{m:g.name}))}else{first();if(what==='del')toast(t('gift_gone',{m:g.name}))}
  lensP=null;render();jump('#main',0);turn();
}
function giftPage(){
  const g=S.gift;
  return[el('h1',{},g.name),el('p',{class:'lead'},g.desc),el('p',{class:'say'},t('gift_p')),
    el('h2',{class:'t'},t('presets')),el('dl',{class:'offer'},g.presets.flatMap(x=>{const[a,b]=x.split('|');return[el('dt',{},a),el('dd',{},b)]})),
    el('div',{class:'acts'},el('button',{class:'primary',disabled:running,onclick:()=>gift('add')},t('gift_add')),!g.hidden&&el('button',{class:'plain',onclick:()=>gift('hide')},t('gift_no')))];
}
// Une seule zone de lecture par page : la seconde liste la partage.
function stack(ps,id){const s=sheet(ps,id+'l');s.querySelector('#lens').remove();return[s]}
const note=(x,b)=>el('div',{class:'note'},el('span',{},x),b);
async function build(){
  if(edits.size)return toast(t('build_pending'),{err:true});
  if(!await api('make'))return;
  q='';$('#q').value='';view='build';render();jump('#main',0);
}
// Suit AMUMSS : en cours, prêt à installer, ou arrêté sur un problème.
let job=null,watching=false;
async function watch(){
  if(watching)return;watching=true;
  while(view==='build'&&!q){
    const j=await api('makestatus');if(!j)break;
    if(view!=='build'||q)break;
    const same=job&&job.phase===j.phase&&$('#job');job=j;
    if(j.phase==='run'&&same)tickJob();else page(buildPage());
    if(j.phase!=='run')break;
    await new Promise(r=>setTimeout(r,1000));
  }
  watching=false;
}
const leaveBuild=async()=>{await api('makestop');job=null;view='mod';render();jump('#main',0)};
function tickJob(){
  const f=job.total?Math.max(0,job.script-1)/job.total:0,m=Math.floor(job.seconds/60),s=job.seconds%60;
  $('#job').value=f;$('#step').textContent=job.total?t('rb_step',{n:job.script,t:job.total,m:job.name.replace(/^[+!~_ ]+/,'')}):t('rb_prep');
  $('#time').textContent=m+':'+String(s).padStart(2,'0');$('#say').textContent=job.line;
}
function buildPage(){
  const j=job;
  if(j.phase==='run'){
    queueMicrotask(()=>$('#job')&&tickJob());
    return[el('h1',{},t('rb_run_h')),el('p',{class:'lead'},t('rb_run_p')),
      el('div',{class:'job'},el('div',{class:'jobtop'},el('b',{id:'step',role:'status'}),el('span',{id:'time'})),el('progress',{id:'job',max:1,'aria-labelledby':'step'}),el('p',{id:'say',lang:'en'})),
      el('button',{class:'plain',onclick:async()=>{await leaveBuild();toast(t('rb_stopped'))}},t('rb_stop'))];
  }
  const say=l=>l&&l.length?[el('h2',{class:'t'},t('rb_last')),el('pre',{class:'log',lang:'en'},l.join('\n'))]:null;
  const links=el('div',{class:'links'},el('button',{class:'link',onclick:()=>api('build').then(r=>r&&toast(t('build_open')))},t('rb_open')),el('button',{class:'link',onclick:()=>api('open',{id:'amumss'})},t('rb_folder')));
  if(j.phase==='error')return[el('h1',{},t('rb_err_h')),el('p',{class:'lead'},j.error+' '+t('rb_err_p')),links,say(j.details),
    el('div',{class:'acts'},el('button',{class:'primary',onclick:build},t('rb_retry')))];
  if(j.phase!=='ready'){view='mod';queueMicrotask(()=>render());return[]}
  const pick=new Set(j.mods.filter(m=>m.known&&m.changed).map(m=>m.folder)),any=j.mods.some(m=>m.changed);
  const go=el('button',{class:'primary',onclick:async()=>{
    go.disabled=true;const r=await api('makeinstall',{folders:[...pick]});if(!r){go.disabled=false;return}
    job=null;view='mod';render();jump('#main',0);toast(t('rb_done'),S.steam?{act:[t('play'),()=>api('play')]}:{});
  }},t('rb_install'));
  const upd=()=>{go.disabled=!pick.size||running};upd();
  return[el('h1',{},t('rb_ready_h')),el('p',{class:'lead'},t(any?'rb_ready_p':'rb_none')),
    j.errors?note(t('rb_errs')):null,j.errors?links:null,
    el('div',{class:'rows built'},j.mods.map(m=>{const name=m.folder.replace(/^[!~_ ]+/,'');const c=el('input',{type:'checkbox','aria-label':name,disabled:!m.changed,onchange:()=>{c.checked?pick.add(m.folder):pick.delete(m.folder);upd()}});c.checked=pick.has(m.folder);
      return el('label',{class:'pick'},c,el('b',{},name),el('span',{},!m.changed?t('rb_same'):m.known?tn('rb_files',m.changed):t('rb_new')))})),
    j.errors?say(j.details):null,
    el('div',{class:'acts'},any?go:null,el('button',{class:'plain',onclick:leaveBuild},t(any?'rb_leave':'go_mods')))];
}

// Après la mise à jour d'un mod : remettre les choix du joueur, ou accepter les nouveaux.
function lostNote(){
  const l=S.mods.filter(m=>m.lost),g=S.mods.filter(m=>m.gone),sum=(x,k)=>x.reduce((n,m)=>n+m[k],0),names=x=>x.map(m=>m.name).join(', ');
  if(!l.length&&!g.length)return null;
  const go=on=>async()=>{
    if(edits.size)return toast(t('lost_first'),{err:true});
    const r=await api('reapply',{enabled:on});if(!r)return;render(true);
    if(on&&l.length)toast(t('lost_done')+(r.skipped?' '+tn('lost_skip',r.skipped):'')+(r.build?' '+t('saved_build'):''),r.build?{act:[t('run_amumss'),build]}:{})};
  const say=[l.length&&tn('lost',sum(l,'lost'),{m:names(l)}),g.length&&tn('gone',sum(g,'gone'),{m:names(g)})].filter(Boolean).join(' ');
  return note(say,el('div',{class:'two'},l.length?[el('button',{class:'plain',onclick:go(true)},t('lost_apply')),el('button',{class:'link',onclick:go(false)},t('lost_forget'))]:el('button',{class:'plain',onclick:go(false)},t('gone_ok'))));
}
// --- Conflits entre mods ---
const clashes=()=>S.clashes||[];
const nameOf=id=>(S.mods.find(m=>m.id===id)||{}).name||'';
const show=v=>{q='';$('#q').value='';view=v;lensP=null;render();jump('#main',0);turn()};
function conflictsPage(){
  const l=clashes();
  if(S.allOff||!l.length)return[el('h1',{},t('cf_h')),el('p',{class:'lead'},t(S.allOff?'cf_off':'cf_none')),firstsList()];
  return[el('h1',{},t('cf_h')),el('p',{class:'lead'},t('cf_p')),firstsList(),l.map(c=>{
    const names=c.mods.map(nameOf),game=c.items&&c.items.some(x=>x.game!=null),n=names.length,v=(x,s)=>s===''?'':fr(x.neg?flip(s):s);
    const prefer=c.mods.slice(1).map((id,i)=>el('button',{class:'plain',disabled:running,onclick:async()=>{
      if(edits.size)return toast(t('upd_pending'),{err:true});
      const was=leading(S.mods.find(m=>m.id===id));
      if(await api('prefer',{id,folders:c.mods.filter(x=>x!==id)})){render(true);toast(t('cf_done',{m:nameOf(id)})+(was&&!leading(S.mods.find(m=>m.id===id))?' '+t('fi_left'):''))}}},t('cf_prefer',{m:names[i+1]})));
    return el('section',{class:'cf'},el('h2',{},c.mods.map((id,i)=>[i?el('span',{},' / '):null,el('button',{class:'link',onclick:()=>go(id)},names[i])]).flat()),
      el('p',{},c.kind==='values'?tn('cf_values',c.count):t('cf_'+c.kind),' ',!c.sure?t('cf_unsure'):c.kind==='mixed'?null:el('b',{},t('cf_wins',{m:names[0]})+'.')),
      el('p',{class:'path'},c.file),
      c.items&&el('div',{class:'tbl',role:'table',style:`--n:${n+(game?1:0)}`},el('div',{role:'row',class:'th'},el('span',{role:'columnheader'},t('cf_setting')),names.map((x,i)=>el('span',{role:'columnheader',class:!i&&c.sure?'win':null},x)),game?el('span',{role:'columnheader'},t('cf_game')):null),
        c.items.map(x=>el('div',{role:'row'},el('span',{role:'cell',title:x.where},el('b',{},x.group),el('small',{},x.label)),x.vals.map((s,i)=>el('span',{role:'cell',class:!i&&c.sure?'win':null},v(x,s))),game?el('span',{role:'cell'},x.game==null?'?':v(x,x.game)):null))),
      c.items&&c.count>c.items.length?el('p',{},t('cf_more',{n:(c.count-c.items.length).toLocaleString(LANG)})):null,
      c.sure?el('div',{class:'acts'},prefer):null)})];
}
// --- Mods chargés en premier ---
// En tête parce que l'auteur le demande ou que le joueur l'a choisi, et non par hasard.
const leading=m=>!!m&&m.lead&&(m.undo||m.asks&&!m.refused);
const firsts=()=>S.mods.filter(m=>leading(m)&&m.enabled&&!m.empty).sort((a,b)=>b.order-a.order);
async function place(b,msg,act){
  if(edits.size)return toast(t('upd_pending'),{err:true});
  if(!await api('first',b))return false;
  render(true);toast(msg,act?{act}:{});return true;
}
const unplace=m=>place({id:m.id,name:'undo'},t('fi_undone',{m:m.name}));
const loadFirst=m=>place({id:m.id},t('fi_done',{m:m.name}),[t('fi_undo'),()=>unplace(m)]);
const followAsks=()=>place({name:'asks'},t('fi_placed'),firsts().length?[t('fi_see'),()=>show('conflicts')]:null);
function firstNote(m,cl){
  if(m.empty||m.tool)return null;
  if(!leading(m)){
    if(!m.asks||m.refused)return null;
    return note(t(!m.listed?'fi_unseen':m.enabled?'fi_ask':'fi_later'),m.listed&&m.enabled&&el('button',{class:'plain',disabled:running,onclick:followAsks},t('fi_btn')));
  }
  if(!m.enabled)return null;
  const wins=[...new Set(cl.filter(c=>c.sure&&c.mods[0]!==m.id).map(c=>c.mods[0]))].map(nameOf).join(', ');
  return el('p',{class:'say first'},m.first?t(m.asks?'fi_is_ask':'fi_is'):t('fi_behind',{m:(m.ahead||[]).map(nameOf).join(', ')}),wins&&' '+t('fi_loses',{m:wins}),' ',
    firsts().length>1&&[el('button',{class:'link',onclick:()=>show('conflicts')},t('fi_see')),' '],
    m.undo&&el('button',{class:'link',disabled:running,onclick:()=>unplace(m)},t('fi_undo')));
}
function askNote(){
  const l=S.allOff?[]:S.mods.filter(m=>m.asks&&!m.refused&&!m.lead&&m.listed&&m.enabled&&!m.empty&&!m.tool);
  return l.length?note(t('fi_home',{m:l.map(m=>m.name).join(', ')}),el('button',{class:'plain',disabled:running,onclick:followAsks},t('fi_btn'))):null;
}
// Expliquer avant de faire : l'effet, quand c'est utile, et ce qu'on y perd.
function firstBox(m){
  const d=el('dialog',{class:'scoreb','aria-labelledby':'fbh',onclick:e=>{if(e.target===d)d.close()},onclose:()=>d.remove()},
    el('div',{class:'in'},el('h2',{id:'fbh'},t('fi_h',{m:m.name})),el('p',{},t('fi_p')),el('p',{},t('fi_when')),el('p',{},t('fi_lose')),
      firsts().length?el('p',{},t('fi_room')):null,running?el('p',{},el('b',{},t('e_running'))):null,
      el('div',{class:'acts'},el('button',{class:'primary',disabled:running,onclick:()=>{d.close();loadFirst(m)}},t('fi_btn')),el('button',{class:'plain',onclick:()=>d.close()},t('close')))));
  document.body.append(d);d.showModal();
}
// L'ordre entre eux : automatique au départ, puis à la main.
function firstsList(){
  const l=S.allOff?[]:firsts();if(!l.length)return null;
  const move=async(i,by)=>{
    const ids=l.map(m=>m.id),[x]=ids.splice(i,1);ids.splice(i+by,0,x);
    if(!await place({name:'order',folders:ids},t('fi_ordered')))return;
    const r=document.querySelector(`[data-first="${x}"]`),b=r&&[...r.querySelectorAll('.mv')];
    if(b)(b[by<0?0:1].disabled?b[by<0?1:0]:b[by<0?0:1]).focus({preventScroll:true})};
  const arrow=(i,by,k,d)=>el('button',{class:'plain mv','aria-label':t(k,{m:l[i].name}),title:t(k,{m:l[i].name}),disabled:running||!l[i+by],onclick:()=>move(i,by)},svgIcon(d));
  return el('section',{class:'cf firsts'},el('h2',{},t('fi_sect')),el('p',{},t('fi_room')),
    el('ol',{},l.map((m,i)=>el('li',{'data-first':m.id},el('div',{},el('button',{class:'link',onclick:()=>go(m.id)},m.name),
      el('small',{},t(i?'fi_rest':'fi_safe')+', '+tn('fi_models',m.models))),
      l.length>1&&[arrow(i,-1,'fi_up','M5 12l5-5 5 5'),arrow(i,1,'fi_down','M5 8l5 5 5-5')]))),
    l.length>1?[el('p',{},t('fi_auto_p')),el('div',{class:'acts'},el('button',{class:'plain',disabled:running,onclick:()=>place({name:'order'},t('fi_ordered'))},t('fi_auto')))]:null);
}
// --- Accueil ---
function homePage(all){
  const mods=S.mods.filter(m=>!m.tool),on=S.allOff?0:mods.filter(m=>m.enabled&&!m.empty).length,n=clashes().length,p=active();
  const lead=S.allOff?[]:firsts(),notes=[all,gameNote(),lostNote(),askNote()].filter(Boolean),warn=notes.length||n,tidy=sortNote();
  const line=(k,v,b)=>el('div',{},el('dt',{},t(k)),el('dd',{},v),b||el('span'));
  const link=(k,f,v)=>el('button',{class:'link',onclick:f},t(k,v));
  const recent=el('div',{class:'recent'});
  if(mods.length)fetch('/api/backups',{method:'POST',headers:{'X-Token':T},body:'{}'}).then(f=>f.ok?f.json():[]).then(l=>{
    if(!l.length)return;
    recent.append(el('h2',{class:'t'},t('hm_recent')),el('ul',{},l.slice(0,3).map(b=>el('li',{},el('div',{},el('b',{},b.title),(b.lines||[]).length?el('span',{},b.lines[0]+(b.lines.length>1?` (+${(b.lines.length-1).toLocaleString(LANG)})`:'')):null),el('time',{},new Date(b.when).toLocaleString(LANG,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))))),link('hm_all',()=>show('history')))}).catch(()=>{});
  return[notes,tidy,el('div',{class:'hero'},face(),el('div',{},el('h1',{},hello(running?'hm_run':warn?'hm_warn':'hm_ok')),el('p',{class:'lead'},t(running?'hm_run_p':mods.length?'hm_ok_p':'nomods_p'))),
      S.steam&&!running?el('button',{class:'primary big',onclick:()=>edits.size?toast(t('hm_unsaved'),{err:true}):api('play').then(r=>r&&toast(t('hm_start')))},t('play')):null),
    pinCards(),el('dl',{class:'status'},
      line('hm_prof',[el('i',{'data-color':p.color}),p.name],link('hm_change',()=>menu(true))),
      line('hm_mods',t('hm_mods_v',{a:on.toLocaleString(LANG),b:mods.length.toLocaleString(LANG)}),link('mods_folder',()=>api('open',{id:'mods'}))),
      S.mods.some(idle)?line('hm_idle',S.mods.filter(idle).length.toLocaleString(LANG),running||S.diag.phase?null:link('dl_sort',()=>cleanBox())):null,
      line('hm_clash',n?tn('cf_nav',n):t('hm_none'),n?link(n>1?'cf_check':'cf_see',()=>show('conflicts')):null),
      lead.length>1?line('fi_line',tn('fi_count',lead.length),link('fi_see',()=>show('conflicts'))):null,
      line('tool',ver?ver.latest.newer?t('upd_version',{v:ver.latest.version}):t('hm_ver',{v:ver.current}):t('upd_version',{v:VER}),ver&&ver.latest.newer?link('hm_upd',()=>show('update')):null)),
    recent];
}
function gameNote(){
  return S.gameNew?note(t('gm_new'),el('div',{class:'two'},el('button',{class:'plain',onclick:async()=>{if(await api('gameseen'))render(true)}},t('gone_ok')),el('button',{class:'link',onclick:()=>{show('help');if(!S.diag.phase)$('#olds')?.scrollIntoView()}},t('od_see')))):null;
}
let hits=[],hit=-1,hitMods=[];
function searchPage(){
  const w=norm(q).split(/\s+/).filter(Boolean),res=[],mods=[];
  for(const m of S.mods){if(w.every(x=>norm([m.name,m.folder,m.note,groupOf(m)&&gname(groupOf(m))].join(' ')).includes(x)))mods.push(m);for(const p of m.params)if(w.every(x=>norm([p.label,p.name,p.group,p.help,m.name].join(' ')).includes(x)))res.push([m,p])}
  const body=el('div',{class:'body'},el('div',{class:'rows grp'},res.slice(0,80).map(([m,p])=>row(p,m.name))));
  res.sort((a,b)=>a[1].advanced-b[1].advanced);hits=res.slice(0,80);hit=-1;hitMods=mods;
  return[el('h1',{},t('search_h')),el('p',{class:'lead'},res.length?tn('found',res.length)+(res.length>80?' '+t('found_more'):''):t('found_none')),
    res.length||mods.length?el('p',{class:'keys'},el('kbd',{},'↑'),el('kbd',{},'↓'),' ',t('sr_move'),' ',el('kbd',{},t('sr_enter')),' ',t('sr_open')):null,
    mods.length?el('div',{class:'links'},mods.map(m=>el('button',{class:'link',onclick:()=>{q='';$('#q').value='';go(m.id)}},m.name))):null,
    res.length?el('div',{class:'sheet'},body,el('aside',{id:'lens',hidden:true})):null];
}
async function historyPage(){
  const l=await api('backups'),bin=await api('bin');if(!l||!bin||view!=='history'||q)return;
  page(el('h1',{},t('history')),el('p',{class:'lead'},t('hist_p')),
    el('div',{class:'links'},el('button',{class:'link',onclick:()=>api('open',{id:'copies'})},t('hist_open')),bin.length>0&&el('button',{class:'link',onclick:()=>api('open',{id:'trash'})},t('dl_bin'))),
    binList(bin),bin.length>0&&el('h2',{class:'t'},t('bn_sets')),el('div',{class:'bks'},l.length?l.map(b=>el('div',{class:'bk'},el('time',{},new Date(b.when).toLocaleString(LANG,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})),el('div',{},el('b',{},b.title),el('ul',{},(b.lines||[]).slice(0,8).map(x=>el('li',{},x)),b.lines&&b.lines.length>8?el('li',{},t('more_n',{n:b.lines.length-8})):null)),
      el('button',{class:'plain',onclick:async()=>{if(await api('restore',{id:b.id})){toast(t('restored'));render()}}},t('go_back')))):el('div',{class:'empty'},el('h2',{},t('nobk_h')),el('p',{},t('nobk_p')))));
}
var ver=null;
async function checkUpdate(loud){
  let r;
  if(loud)r=await api('version');
  else try{const f=await fetch('/api/version',{method:'POST',headers:{'X-Token':T},body:'{}'});r=f.ok?await f.json():null}catch{r=null}
  if(!r)return;
  ver=r;paintUpd();if((view==='home'||view==='update')&&!q)render(true);
  if(loud&&!r.latest.newer)toast(t('upd_latest'))
}
// --- Le jeu est ouvert ---
// Un bandeau le dit en haut de la page. Une fois « J'ai compris » coché, il se change en pastille de verre dans l'en-tête ;
// la pastille garde l'explication et la case, qu'il suffit de décocher pour revoir le bandeau.
let gotIt=false,gameAs='',morphing=null;
const gotBox=id=>{const c=el('input',{type:'checkbox',id,onchange:()=>understood(c.checked)});c.checked=gotIt;return el('label',{class:'got'},c,el('span',{},t('got_it')))};
function paintGame(){
  const want=!running?'':gotIt?'pill':'strip',was=gameAs,P=$('#gameb'),A=$('#strip');
  if(want!==was)morphing?.();
  const text=()=>{A.replaceChildren(el('span',{role:'status'},t('running')),gotBox('gotA'));P.replaceChildren(icon('player-play'),el('span',{},t('game_on')));P.title=t('running');$('#gamep').replaceChildren(el('p',{},t('running')),gotBox('gotB'))};
  if(want===was&&paintGame.l===LANG)return;
  gameAs=want;paintGame.l=LANG;gamePop(false);text();if(want===was)return;A.hidden=want!=='strip';P.hidden=want!=='pill';
  if(was&&want){if(!calm&&!document.hidden)morph(want==='pill')}
  else if(want&&!calm){
    if(want==='pill')P.animate([{opacity:0,transform:'scale(.6)'},{opacity:1,transform:'scale(1.06)',offset:.7},{opacity:1,transform:'none'}],{duration:320,easing:'ease-out'});
    else A.animate([{height:0,opacity:0,paddingBlock:0},{height:A.offsetHeight+'px',opacity:1}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'});
  }
}
async function understood(v){
  if(v===gotIt)return;
  if(!calm)await new Promise(r=>setTimeout(r,240)); // le temps de voir la case se cocher
  gotIt=v;api('understood',{enabled:v});paintGame();if(morphing)morph.focus=true;else gameFocus();
}
const gameFocus=()=>$(gameAs==='pill'?'#gameb':'#gotA')?.focus({preventScroll:true,focusVisible:false});
function gamePop(o){
  const G=$('#gamep'),P=$('#gameb');G.hidden=!o;P.setAttribute('aria-expanded',o);if(!o)return;
  const b=P.getBoundingClientRect();G.style.top=b.bottom+8+'px';G.style.left=Math.max(12,Math.min(innerWidth-G.offsetWidth-12,b.left+b.width/2-G.offsetWidth/2))+'px';$('#gotB').focus({preventScroll:true,focusVisible:false});
}
$('#gameb').onclick=()=>gamePop($('#gamep').hidden);
addEventListener('pointerdown',e=>{if(!$('#gamep').hidden&&!e.target.closest('#gamep,#gameb'))gamePop(false)});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#gamep').hidden){e.stopImmediatePropagation();gamePop(false);$('#gameb').focus()}},true);

// La mue : le bandeau mat se décolle, se contracte en goutte, devient du verre, puis monte se poser dans l'en-tête. Le retour joue la même scène à l'envers.
function morph(toPill){
  const A=$('#strip'),P=$('#gameb');A.hidden=P.hidden=false;
  const m=$('#main').getBoundingClientRect(),a=A.getBoundingClientRect(),b=P.getBoundingClientRect(),y=Math.max(m.top,a.top),h=a.height;
  const drop=el('div',{class:'drop','aria-hidden':'true'},el('i',{class:'matte'}),el('i',{class:'sheen'}),el('i',{class:'rim'}),el('b',{class:'was'},t('running')),el('span',{class:'now'},icon('player-play'),el('span',{},t('game_on'))));
  drop.style.setProperty('--lens',lensOf(b.width,b.height));document.body.append(drop);
  A.classList.add('ghost');P.classList.add('ghost');
  const time={duration:toPill?980:760,direction:toPill?'normal':'reverse',fill:'both'},px=v=>v+'px',all=[],play=(e,k,o)=>all.push((typeof e==='string'?drop.querySelector(e):e).animate(k,{...time,...o}));
  const soft='cubic-bezier(.3,.1,.2,1)',pull='cubic-bezier(.6,0,.2,1)',up=b.top-y-14;
  // La taille finit de changer à 56 % : ensuite le verre ne fait que glisser et se déformer, sa lentille reste juste.
  play(drop,[
    {left:px(a.left),top:px(y),width:px(a.width),height:px(h),borderRadius:'14px 0 0 0',easing:soft},
    {offset:.16,left:px(a.left+10),top:px(y+5),width:px(a.width-20),height:px(h-4),borderRadius:'14px 14px 14px 14px',easing:pull},
    {offset:.56,left:px(b.left),top:px(y+14),width:px(b.width),height:px(b.height),borderRadius:'16px 16px 16px 16px'},
    {left:px(b.left),top:px(y+14),width:px(b.width),height:px(b.height),borderRadius:'16px 16px 16px 16px'}]);
  play(drop,[
    {transform:'none'},{offset:.36,transform:'none',easing:'ease-in'},
    {offset:.56,transform:'translateY(0) scale(1.16,.82)',easing:'ease-out'},
    {offset:.68,transform:'translateY(7px) scale(.94,1.1)',easing:'cubic-bezier(.5,0,.2,1)'},
    {offset:.88,transform:`translateY(${up-2}px) scale(.97,1.07)`,easing:'ease-out'},
    {offset:.95,transform:`translateY(${up}px) scale(1.03,.97)`,easing:'ease-in-out'},{transform:`translateY(${up}px)`}]);
  play(drop,[{boxShadow:'0 0 0 #0000'},{offset:.18,boxShadow:'0 10px 26px #0004'},{offset:.66,boxShadow:'0 14px 30px #0006'},{boxShadow:'0 3px 10px #0004'}]);
  play('.matte',[{opacity:1},{offset:.2,opacity:1,easing:'ease-in-out'},{offset:.58,opacity:0},{opacity:0}]);
  play('.rim',[{opacity:0},{offset:.2,opacity:0},{offset:.55,opacity:1},{opacity:1}]);
  play('.sheen',[{opacity:0,transform:'translateX(-60%)'},{offset:.12,opacity:.9,transform:'translateX(-60%)',easing:'ease-in-out'},{offset:.6,opacity:.9,transform:'translateX(60%)'},{offset:.7,opacity:0,transform:'translateX(60%)'},{opacity:0,transform:'translateX(60%)'}]);
  play('.was',[{opacity:1},{offset:.2,opacity:0},{opacity:0}]);
  play('.now',[{opacity:0},{offset:.6,opacity:0},{offset:.84,opacity:1},{opacity:1}]);
  // La page se referme derrière lui.
  play(A,[{height:px(h),paddingBlock:getComputedStyle(A).paddingTop},{offset:.14,height:px(h),paddingBlock:getComputedStyle(A).paddingTop,easing:'cubic-bezier(.4,0,.2,1)'},{offset:.62,height:0,paddingBlock:0},{height:0,paddingBlock:0}]);
  const end=morphing=()=>{if(morphing!==end)return;morphing=null;all.forEach(x=>x.cancel());drop.remove();A.classList.remove('ghost');P.classList.remove('ghost');A.hidden=gameAs!=='strip';P.hidden=gameAs!=='pill';if(morph.focus){morph.focus=false;if(document.activeElement===document.body)gameFocus()}};
  all[0].finished.then(end,()=>{});
}
// La lentille de la goutte : chaque point du bord bombé dévie l'image selon la loi de Snell (indice 1,5). Le rouge, le vert et le bleu
// ne dévient pas tout à fait pareil, d'où un fin liseré coloré. Une image dit au filtre de combien décaler chaque point ; 128 ne décale rien.
function lensOf(w,h){
  w=Math.round(w);h=Math.round(h);const c=el('canvas',{width:w,height:h}),g=c.getContext('2d'),d=g.createImageData(w,h),r=h/2,edge=h/2.2;
  const bend=s=>{if(s>=1)return 0;s=Math.max(s,.03);const u=1-s,z=(1-u**4)**.25,slope=u**3/z**3,i=Math.atan(slope);return Math.tan(i-Math.asin(Math.sin(i)/1.5))*(.35+z)},top=bend(.03);
  for(let j=0,o=0;j<h;j++)for(let i=0;i<w;i++,o+=4){
    const x=i+.5,y=j+.5,dx=x-Math.min(Math.max(x,r),w-r),dy=y-r,l=Math.hypot(dx,dy)||1,k=127*bend(Math.max(0,r-l)/edge)/top;
    d.data[o]=128-k*dx/l;d.data[o+1]=128-k*dy/l;d.data[o+2]=128;d.data[o+3]=255}
  g.putImageData(d,0,0);
  const F=$('#glassf'),put=(n,a)=>{const e=svg(n,a);F.append(e);return e};F.replaceChildren();
  put('feImage',{href:c.toDataURL(),x:0,y:0,width:w,height:h,preserveAspectRatio:'none',result:'map'});
  [.93,1,1.07].forEach((k,n)=>{put('feDisplacementMap',{in:'SourceGraphic',in2:'map',scale:edge*3*k,xChannelSelector:'R',yChannelSelector:'G'});put('feColorMatrix',{values:[0,1,2].map(m=>[0,1,2].map(q=>+(q===m&&m===n)).join(' ')+' 0 0').join(' ')+' 0 0 0 1 0',result:'c'+n})});
  put('feBlend',{in:'c0',in2:'c1',mode:'screen',result:'c01'});put('feBlend',{in:'c01',in2:'c2',mode:'screen'});
  return'url(#glassf)';
}
// --- Profil Asterhall ---
// Le pseudo et l'avatar viennent d'Asterhall. Sans lui, me reste vide et rien ne change dans l'outil.
let me=null;
async function readMe(){
  let n=null;try{const r=await fetch('/api/player',{method:'POST',headers:{'X-Token':T},body:'{}'});if(!r.ok)return;n=(await r.json()).player}catch{return}
  if(JSON.stringify(n)===JSON.stringify(me))return;
  me=n;if(!U.me_h)return; // les textes ne sont pas encore là : setLang dessinera l'en-tête
  paintMe();if(S&&view==='home'&&!q&&!document.activeElement?.closest?.('#view'))render(true);
}
const face=()=>me?.version?el('img',{class:'face',src:'/avatar?t='+T+'&v='+me.version,alt:'',draggable:'false'}):null;
function paintMe(){
  const b=$('#me'),f=face(),s=[me?.name,t('me_h')].filter(Boolean).join(', ');b.hidden=!f;b.replaceChildren(...(f?[f]:[]));b.title=s+'. '+t('me_tip');b.setAttribute('aria-label',s);
}
$('#me').onclick=async()=>{const r=await api('player',{name:'open'});if(r&&!r.opened)readMe()};
addEventListener('focus',readMe);
const hello=k=>me?.name?t(k+'_n',{p:me.name}):t(k);
const paintUpd=()=>{const b=$('#upd'),n=!!ver&&ver.latest.newer,s=n?t('upd_version',{v:ver.latest.version}):t('updates_h');b.classList.toggle('gold',n);b.title=n?t('upd_install',{v:ver.latest.version}):s;b.setAttribute('aria-label',b.title);b.replaceChildren(icon('download'),el('span',{},s))};
// Les notes d'une version ont une section par langue, sous un titre « ### Français ».
function notes(x){
  const p=x.replace(/\r/g,'').split(/^### +/m),by={};
  for(const s of p.slice(1)){const i=s.indexOf('\n');by[s.slice(0,i).trim()]=s.slice(i+1).trim()}
  const n=id=>(LANGS.find(l=>l.id===id)||{}).name;
  return by[n(LANG)]||by[n('en')]||x.trim();
}
// --- Profils ---
const COLORS=['c1','c2','c3','c4','c5','c6'];
const active=()=>S.profiles.find(p=>p.id===S.profile)||S.profiles[0];
function paintProfile(){
  const p=active(),D=document.documentElement;
  if(D.dataset.color!==p.color){const f=()=>{D.dataset.color=p.color};D.dataset.color&&!calm&&document.startViewTransition?document.startViewTransition(f):f()}
  $('#prof span').textContent=p.name;$('#prof').setAttribute('aria-label',t('pf_menu',{n:p.name}));
}
// Un seul menu à la fois : profils, affichage de la liste, ou clic droit sur un mod.
let menuOf=null;
function closeMenu(){if(menuOf){menuOf.setAttribute('aria-expanded','false');menuOf=null}$('#menu').hidden=true}
function popup(b,items,o={}){
  const M=$('#menu');closeMenu();menuOf=b;b.setAttribute('aria-expanded','true');M.hidden=false;M.replaceChildren(...items.filter(Boolean));
  const r=b.getBoundingClientRect(),x=o.at?o.at.x:r.left,y=o.at?o.at.y:r.bottom+4;
  M.style.left=Math.max(8,Math.min(x,innerWidth-M.offsetWidth-8))+'px';M.style.top=Math.max(8,Math.min(y,innerHeight-M.offsetHeight-8))+'px';
  (M.querySelectorAll('button')[o.focus]||M.querySelector('[role=menuitemradio][aria-checked=true]')||M.querySelector('button')).focus();
}
const it=(txt,f,o={})=>el('button',{role:o.on==null?'menuitem':o.stay?'menuitemcheckbox':'menuitemradio','aria-checked':o.on==null?null:String(o.on),disabled:o.off,class:o.cls,onclick:()=>{o.stay||closeMenu();f()}},o.color?el('i',{'data-color':o.color}):null,el('span',{},txt),o.key?el('kbd',{},o.key):null);
const sep=()=>el('div',{class:'sep'});
function menu(open){
  const b=$('#prof');if(open===undefined)open=menuOf!==b;if(!open)return closeMenu();
  popup(b,[...S.profiles.map((p,i)=>it(p.name,()=>useProfile(p.id),{color:p.color,on:p.id===S.profile,key:i<9?'Ctrl '+(i+1):''})),
    el('div',{class:'sep'}),el('p',{},t('pf_new')),it(t('pf_from_cur'),()=>addProfile(false),{cls:'in'}),it(t('pf_from_def'),()=>addProfile(true),{cls:'in'}),
    el('div',{class:'sep'}),it(t('pf_manage'),()=>{view='profiles';lensP=null;render();jump('#main',0);turn()})]);
}
// --- Affichage de la liste ---
// Masquer ne change rien au jeu : le mod garde son état. Le menu reste ouvert pour en cocher plusieurs.
function filterMenu(b,focus){
  const flip=(name,on,i)=>async()=>{if(await api('filter',{name,enabled:on})){render(true);filterMenu(b.isConnected?b:$('#filter'),i)}};
  const away=S.mods.filter(m=>m.hidden),off=S.mods.filter(idle).length;
  popup(b,[el('p',{},t('ft_h')),it(t('ft_off'),flip('off',!S.hideOff,0),{on:S.hideOff,stay:true}),it(t('ft_plain'),flip('plain',!S.hidePlain,1),{on:S.hidePlain,stay:true}),
    ...(away.length?[sep(),el('p',{},t('ft_mine')),...away.map(m=>it(m.name,()=>hideMod(m,false),{key:t('ft_show'),cls:'back'}))]:[]),
    sep(),it(t('so_auto'),async()=>{if(await group({op:'auto',enabled:S.sort!=='on'})){filterMenu(b.isConnected?b:$('#filter'),2+away.length);toast(t(S.sort==='on'?'so_done':'so_no_done'))}},{on:S.sort==='on',stay:true}),
    sep(),it(t('dl_all'),()=>cleanBox(),{off:!off||running||!!S.diag.phase,key:off?off.toLocaleString(LANG):''})],{focus});
}
async function hideMod(m,on){
  if(!await api('hide',{id:m.id,enabled:on}))return;
  if(on&&view==='mod'&&cur===m.id){view='home';lensP=null;render();jump('#main',0)}else render(true);
  toast(t(on?'ft_hidden':'ft_shown',{m:m.name}),on?{act:[t('ft_show'),()=>hideMod(m,false)]}:{});
}
function modMenu(m,e){
  const r=e.currentTarget.getBoundingClientRect(),at=e.clientX||e.clientY?{x:e.clientX,y:e.clientY}:{x:r.left+30,y:r.bottom};
  popup(e.currentTarget,[el('p',{},m.name),...(m.tool?[]:[it(t('fo_in')+'…',()=>placeMenu(m,document.querySelector(`[data-m="${m.id}"]`),at)),it(t(pinned('mod',m.folder)?'pin_off':'pin_on'),()=>pinIt('mod',m.folder)),sep()]),it(t('open_folder'),()=>api('open',{id:m.id})),it(t(m.hidden?'ft_unhide':'ft_hide'),()=>hideMod(m,!m.hidden)),
    ...(m.tool?[]:[sep(),it(t(m.gift?'gift_del':'dl_one'),()=>m.gift?gift('del'):cleanBox(m),{off:running||!!S.diag.phase})])],{at});
}
// --- Supprimer : un mod, ou tous ceux qui ne servent pas ---
const weight=n=>{const[u,d]=n>=1e9?['gigabyte',1e9]:n>=1e6?['megabyte',1e6]:['kilobyte',1e3];return new Intl.NumberFormat(LANG,{style:'unit',unit:u,maximumFractionDigits:n/d<10&&d>1e3?1:0}).format(n&&Math.max(1e3,n)/d)};
function cleanBox(one){
  const l=one?[one]:S.mods.filter(idle);if(!l.length)return toast(t('dl_none'));
  // Un mod qui sert dans un autre profil n'est pas inactif : on le montre, sans le cocher.
  const pick=new Set(l.filter(m=>one||!m.elsewhere).map(m=>m.id)),where=m=>m.elsewhere&&t('dl_else',{p:m.elsewhere.join(', ')});
  const say=el('div',{}),ok=el('button',{class:'danger',onclick:async()=>{
    ok.disabled=true;const r=await api('remove',{folders:[...pick]});d.close();if(!r)return;
    const gone=r.gone||[],kept=r.kept||[];
    if(view==='mod'&&!S.mods.some(m=>m.id===cur)){first();lensP=null;render();jump('#main',0)}else render(true);
    if(kept.length)return toast((gone.length?tn('dl_done',gone.length,{m:gone[0]})+' ':'')+t('dl_kept',{m:kept.join(', ')}),{err:true});
    toast(tn('dl_done',gone.length,{m:gone[0]}),{act:[t('bn_see'),()=>show('history')]});
  }});
  const upd=()=>{const p=l.filter(m=>pick.has(m.id));ok.disabled=!p.length||running;ok.textContent=one?t('dl_one'):tn('dl_go',p.length);
    say.replaceChildren(...[p.some(m=>m.vortex)&&el('div',{class:'fixes'},t(one?'dl_vortex1':'dl_vortex')),p.some(m=>m.script)&&el('p',{},t('dl_script',{m:p.filter(m=>m.script).map(m=>m.name).join(', ')}))].filter(Boolean))};
  const d=el('dialog',{class:'scoreb','aria-labelledby':'dlh',onclick:e=>{if(e.target===d)d.close()},onclose:()=>d.remove()},
    el('div',{class:'in'},el('h2',{id:'dlh'},one?t('dl_h1',{m:one.name}):t('dl_h')),el('p',{},t(one?'dl_p1':'dl_p')),one&&where(one)?el('p',{},el('b',{},where(one)+'.')):null,
      one?null:el('div',{class:'rows built many'},l.map(m=>{const c=el('input',{type:'checkbox',onchange:()=>{c.checked?pick.add(m.id):pick.delete(m.id);upd()}});c.checked=pick.has(m.id);
        return el('label',{class:'pick'},c,el('b',{},m.name,where(m)&&el('small',{},where(m))),el('span',{},[m.vortex&&'Vortex',m.empty?t('s_empty'):weight(m.size)].filter(Boolean).join(', ')))})),
      say,el('div',{class:'acts'},ok,el('button',{class:'plain',onclick:()=>d.close()},t('dl_no')))));
  upd();document.body.append(d);d.showModal();
}
async function useProfile(id){
  const p=S.profiles.find(x=>x.id===id);if(!p||id===S.profile)return;
  if(edits.size)return toast(t('pf_pending'),{err:true});
  const r=await api('profile',{id});if(!r)return;
  render(true);toast(t('pf_on',{n:p.name})+(r.build?' '+t('saved_build'):''),r.build?{act:[t('run_amumss'),build]}:{});
}
async function addProfile(fresh){
  if(edits.size)return toast(t('pf_pending'),{err:true});
  const r=await api('profilenew',{name:t('pf_new')+' '+(S.profiles.length+1),enabled:fresh});if(!r)return;
  view='profiles';lensP=null;render();turn();jump('#main',0);
  const i=document.querySelector(`[data-pf="${S.profile}"] input`);if(i){i.focus();i.select()}
  toast(t('pf_created',{n:active().name})+(r.build?' '+t('saved_build'):''),r.build?{act:[t('run_amumss'),build]}:{});
}
function profilesPage(){
  const file=el('input',{type:'file',accept:'.json',hidden:true,onchange:async()=>{const f=file.files[0];if(!f)return;const r=await api('profileimport',{name:f.size>9e5?'':await f.text()});if(r){render(true);toast(t('pf_imported',{n:r.name}))}}});
  return[el('h1',{},t('pf_h')),el('p',{class:'lead'},t('pf_p')),el('div',{class:'pfs'},S.profiles.map((p,i)=>{
    const on=p.id===S.profile,save=o=>api('profileedit',{id:p.id,...o}).then(r=>r&&paintProfile());
    const del=el('button',{class:'link',onclick:async()=>{if(!del.dataset.sure){del.dataset.sure=1;del.className='danger';del.textContent=t('pf_del_sure');return}if(await api('profiledel',{id:p.id}))render(true)}},t('pf_del'));
    return el('section',{class:'pf'+(on?' on':''),'data-pf':p.id},
      el('input',{value:p.name,maxlength:40,'aria-label':t('pf_name'),spellcheck:'false',onchange:e=>save({name:e.target.value})}),
      el('div',{class:'dots',role:'radiogroup','aria-label':t('pf_color')},COLORS.map(c=>{const x=el('input',{type:'radio',name:'c'+p.id,'aria-label':t('pf_'+c),title:t('pf_'+c),'data-color':c,onchange:()=>save({color:c})});x.checked=c===p.color;return x})),
      el('div',{class:'pfa'},on?el('span',{class:'badge'},t('pf_active')):el('button',{class:'plain',onclick:()=>useProfile(p.id)},t('pf_use')),
        el('button',{class:'link',onclick:()=>exportProfile(p)},t('pf_export')),on?null:del,i<9?el('kbd',{},'Ctrl '+(i+1)):null))})),
    el('h2',{class:'t'},t('pf_new')),el('div',{class:'acts'},el('button',{class:'plain',onclick:()=>addProfile(false)},t('pf_from_cur')),el('button',{class:'plain',onclick:()=>addProfile(true)},t('pf_from_def')),el('button',{class:'plain',onclick:()=>file.click()},t('pf_import')),file)];
}
async function exportProfile(p){
  const r=await api('profileexport',{id:p.id});if(!r)return;
  const u=URL.createObjectURL(new Blob([JSON.stringify(r,null,1)],{type:'application/json'}));
  el('a',{href:u,download:(p.name.replace(/[^\p{L}\p{N} _-]/gu,'')||'profil')+'.json'}).click();setTimeout(()=>URL.revokeObjectURL(u),5000);
}
// --- Aide : recherche du mod en cause et rapport ---
function helpPage(){
  const d=S.diag,nm=f=>{const m=S.mods.find(m=>m.folder===f);return m?m.name:f},say=async(b)=>{if(await api('diag',b)){render();turn()}};
  const act=(k,b,c='plain')=>el('button',{class:c,disabled:running,onclick:()=>say(b)},t(k)),stop=act('dg_stop',{name:'end'});stop.className='link';
  if(d.phase==='first'||d.phase==='half')return[el('h1',{},t('dg_title')),el('p',{class:'lead'},t('dg_step',{n:d.step,l:d.left})),el('p',{class:'say'},t(d.phase==='first'?'dg_first':'dg_some')),
    d.phase==='half'?el('ul',{class:'names'},[...(d.testing||[]),...(d.good||[])].map(f=>el('li',{},nm(f)))):null,
    el('div',{class:'acts'},act('dg_yes',{name:'answer',enabled:true}),act('dg_no',{name:'answer',enabled:false}),S.steam?el('button',{class:'link',onclick:()=>api('play')},t('play')):null,stop)];
  if(d.phase==='found'){const m=S.mods.find(m=>m.folder===d.suspects[0]);return[el('h1',{},t('dg_found',{m:nm(d.suspects[0])})),el('p',{class:'lead'},t('dg_found_p')),
    el('div',{class:'acts'},act('dg_keep_off',{name:'end',enabled:true},'primary'),act('dg_keep_on',{name:'end'}),m?el('button',{class:'link',onclick:()=>api('web',{id:m.id})},t(m.nexus?'nexus':'nexus_find')):null)]}
  if(d.phase==='clean')return[el('h1',{},t('dg_clean')),el('p',{class:'lead'},t('dg_clean_p')),el('div',{class:'acts'},act('gone_ok',{name:'end'}))];
  return[el('h1',{},t('help_nav')),oldPart(),el('h2',{class:'t'},t('dg_h')),el('p',{class:'lead'},t('dg_p')),el('div',{class:'acts'},act('dg_start',{name:'start'})),
    el('h2',{class:'t'},t('cf_h')),el('p',{class:'lead'},t('cf_help')),el('div',{class:'acts'},el('button',{class:'plain',onclick:()=>show('conflicts')},t('cf_check'))),
    el('h2',{class:'t'},t('rp_h')),el('p',{class:'lead'},t('rp_p')),el('div',{class:'acts'},el('button',{class:'plain',onclick:()=>api('web',{name:'report'})},t('rp_btn')))];
}
function updatePage(){
  if(!ver||!ver.latest.newer)return[el('h1',{},t('updates_h')),el('p',{class:'lead'},t('upd_using',{v:ver?ver.current:VER})+' '+t(ver?'upd_latest':'upd_wait')+' '+t('upd_info')),
    el('div',{class:'acts'},el('button',{class:'primary',onclick:()=>checkUpdate(true)},t('upd_check'))),ver&&ver.latest.version===ver.current&&ver.latest.notes&&[el('h2',{class:'t'},t('upd_version',{v:ver.current})),el('p',{class:'notes'},notes(ver.latest.notes))]];
  const l=ver.latest,b=el('button',{class:'primary',onclick:async()=>{
    if(edits.size)return toast(t('upd_pending'),{err:true});
    b.disabled=true;b.textContent=t('upd_busy');
    if(!await api('update')){b.disabled=false;b.textContent=t('upd_btn');return}
    page(el('h1',{},t('upd_restart_h')),el('p',{class:'lead'},t('upd_restart_p')));$('.bandeau').inert=true;
    for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,700));try{const f=await fetch('/api/state',{method:'POST',headers:{'X-Token':T},body:'{}'});if(f.ok&&i>1)return location.reload()}catch{}}
    page(el('h1',{},t('upd_done_h')),el('p',{class:'lead'},t('upd_done_p')));
  }},t('upd_btn'));
  return[el('h1',{},t('upd_version',{v:l.version})),el('p',{class:'lead'},t('upd_p',{v:ver.current})),l.notes&&el('p',{class:'notes'},notes(l.notes)),b];
}
function pathsPage(){
  const g=el('input',{value:S.game,spellcheck:'false'}),a=el('input',{value:S.amumss,spellcheck:'false'});
  return[el('h1',{},t('set_nav')),langRow(),themeRow(),cursorRow(),el('h2',{class:'t'},t('paths_h')),el('p',{class:'lead'},t(S.found?'paths_ok':'paths_missing')),
    el('label',{class:'field'},el('b',{},'No Man\u2019s Sky'),el('span',{},t('game_hint')),g),
    el('label',{class:'field'},el('b',{},'AMUMSS'),el('span',{},t('amumss_hint')),a),
    el('div',{style:'margin-top:22px'},el('button',{class:'primary',onclick:async()=>{if(await api('paths',{game:g.value,amumss:a.value})){toast(t('paths_saved'));first();render()}}},t('paths_save'))),
    !S.gift.installed&&S.found&&[el('h2',{class:'t'},t('gift_h')),el('div',{class:'links'},el('button',{class:'link',onclick:()=>{view='gift';render();turn()}},S.gift.name))]];
}
const turn=()=>{if(!calm)$('#view').animate([{opacity:.35},{opacity:1}],{duration:160,easing:'ease-out'})};
const page=(...c)=>$('#view').replaceChildren(el('div',{class:'page'},c.flat(9).filter(Boolean)));
function render(keep){
  if(!S)return;const top=$('#main').scrollTop;paintGame();paintProfile();sidebar();bar();
  if(!S.found&&(view==='mod'||view==='home'))view='paths';else if(S.diag.phase&&(view==='mod'||view==='home')&&!render.d){render.d=1;view='help'}
  const all=S.allOff&&(view==='mod'||view==='home')?note(t('all_off'),el('button',{class:'plain',onclick:async()=>{if(await api('allon')){render();toast(t('all_done'))}}},t('all_on'))):null;
  if(q)page(searchPage());else if(view==='home')page(homePage(all));else if(view==='history')historyPage();else if(view==='paths')page(pathsPage());else if(view==='update')page(updatePage());else if(view==='profiles')page(profilesPage());else if(view==='gift')page(giftPage());else if(view==='conflicts')page(conflictsPage());else if(view==='help')page(helpPage());else if(view==='build'){if(job)page(buildPage());watch()}
  else{const m=S.mods.find(m=>m.id===cur);m?page(all,gameNote(),lostNote(),modPage(m)):page(el('h1',{},t('nomods_h')),el('p',{class:'lead'},t('nomods_p')),el('div',{class:'links'},el('button',{class:'link',onclick:()=>api('open',{id:'mods'})},t('mods_folder'))))}
  {const k=!q&&view==='mod'?cur:'';if(k!==render.k){render.k=k;born=!!k}}
  columns();paintPresets();if(keep)jump('#main',top);
  const f=lensP&&document.querySelector(`[data-p="${lensP.id}"]`);
  follow.disconnect();document.querySelectorAll('.sheet>.body').forEach(b=>follow.observe(b));
  // La fiche a sa place réservée : elle s'ouvre sur le premier réglage visible au lieu de laisser un vide.
  const g=f&&f.offsetParent?f:innerWidth>1080&&[...document.querySelectorAll('.sheet:has(#lens) .row')].find(x=>x.offsetParent);
  if(g){const p=param(g.dataset.p);if(p)lens(p)}
}
function first(){view='home';const m=S.mods.find(m=>!m.tool&&m.params.some(p=>p.name==='DisableBasePowerRequirements'))||S.mods.find(m=>!m.tool&&m.params.length)||S.mods[0];cur=m?m.id:null}

// --- Menu réduit à ses icônes (bandeau.js, commun à nos logiciels) ---
// Un clic sur l'icône d'un dossier ouvre son volet : Startuner n'a pas de page par dossier.
const bandeau=creerBandeau({boite:$('.bandeau'),verre:poserVerre,etroit:'not all', // jamais de menu en haut de page ici : la réduction sert aussi aux petites fenêtres
  decrire:b=>b.tell?.(),textes:()=>({reduire:U.nv_less,agrandir:U.nv_more}),
  change:on=>{lent=false;api('slim',{enabled:on})},
  fini:on=>{if(!S)return;document.querySelectorAll('.fo').forEach(b=>b.setAttribute('aria-expanded',String(!on&&!isShut(b.dataset.k))));pill();columns();if(lensP)lens(lensP)}});
if('slim'in document.documentElement.dataset)bandeau.regler(true,false);
// La barre du bas suit le bord du menu, image par image.
new ResizeObserver(()=>{document.documentElement.style.setProperty('--nav',$('.bandeau').offsetWidth+'px');filament.kick()}).observe($('.bandeau'));
$('#list').addEventListener('scroll',()=>bandeau.mince&&bandeau.fermer(),{passive:true});
for(const[s,f]of[['#find',()=>({titre:t('search_label'),texte:t('nv_find')})],['#clash',()=>({titre:t('cf_h'),texte:t('nv_clash')})],['#saves',()=>({titre:'Starwright',texte:t('ed_tip')})],
  ['.foot [data-view=history]',()=>({titre:t('history'),texte:t('nv_history')})],['.foot [data-view=help]',()=>({titre:t('help_nav'),texte:t('nv_help')})]])tell($(s),f);
// Les lignes du volet sont une copie de la liste : leurs gestes passent par ici.
const rowOf=e=>{const b=e.target.closest?.('[data-m]');return b&&S.mods.find(m=>m.id===b.dataset.m)};
bandeau.volet.addEventListener('click',e=>{const m=rowOf(e);if(m){q='';$('#q').value='';go(m.id)}});
bandeau.volet.addEventListener('contextmenu',e=>{const m=rowOf(e);if(m){e.preventDefault();modMenu(m,e)}});
bandeau.volet.addEventListener('dragstart',e=>{const m=rowOf(e);if(m)dragOn(m,e)});bandeau.volet.addEventListener('dragend',dragOff);
// Chercher rouvre le menu le temps de la recherche, puis le remet réduit.
let lent=false;
function search(){if(bandeau.mince){lent=true;bandeau.regler(false)}$('#q').focus()}
function giveBack(){if(lent&&!q&&!$('#side').contains(document.activeElement)){lent=false;bandeau.regler(true)}}
$('#find').addEventListener('click',search);$('#q').addEventListener('blur',()=>setTimeout(giveBack));

$('#q').addEventListener('input',e=>{q=e.target.value.trim();render()});
$('#q').addEventListener('keydown',e=>{
  if(e.key==='Escape'&&e.target.value){e.preventDefault();e.target.value='';q='';render();return}
  if(!q||!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;e.preventDefault();
  if(e.key==='Enter'){if(lent)e.target.blur();const h=hits[Math.max(0,hit)];if(hit<0&&hitMods.length)return go(hitMods[0].id,q='',e.target.value='');if(h)reveal(...h);return}
  if(!hits.length)return;hit=Math.min(hits.length-1,Math.max(0,hit+(e.key==='ArrowDown'?1:-1)));
  const r=document.querySelector(`[data-p="${hits[hit][1].id}"]`);if(!r)return;
  const M=$('#main'),a=r.getBoundingClientRect(),b=M.getBoundingClientRect();
  if(a.top<b.top+20||a.bottom>b.bottom-100)jump('#main',M.scrollTop+a.top-b.top-M.clientHeight/3);
  lens(hits[hit][1]);$('#say2').textContent=r.querySelector('b').textContent;
});
// L'éditeur de sauvegarde : ouvert ou ramené devant. S'il est introuvable, on propose sa page.
$('#saves').addEventListener('click',async()=>{
  const r=await api('editor');if(!r)return;
  if(r.editor==='started')toast(t('ed_start'));
  if(r.editor==='absent')toast(t('ed_none'),{act:[t('ed_get'),()=>api('editor',{name:'get'})]});
});
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.view)));
$('#undo').addEventListener('click',()=>{const from=shown();edits.clear();bad.clear();review(false);render(true);slide(from)});
$('#count').addEventListener('click',()=>review());
$('#save').addEventListener('click',async()=>{
  const ids=[...edits.keys()],n=edits.size,r=await api('save',{changes:[...edits].map(([id,value])=>({id,value}))});if(!r)return;
  edits.clear();render(true);
  for(const i of ids)document.querySelector(`[data-p="${i}"]`)?.classList.add('ok');
  const m=tn('saved',n)+' ';
  r.build?toast(m+t('saved_build'),{act:[t('run_amumss'),build]}):toast(m+t('saved_next'),S.steam?{act:[t('play'),()=>api('play')]}:{});
});
$('#prof').addEventListener('click',()=>menu());
$('#filter').addEventListener('click',e=>menuOf===e.currentTarget?closeMenu():S&&filterMenu(e.currentTarget));
document.addEventListener('mousedown',e=>{if(!e.target.closest('#menu,#prof,#filter'))closeMenu()},true);
$('#menu').addEventListener('keydown',e=>{
  const l=[...$('#menu').querySelectorAll('button:not(:disabled)')],i=l.indexOf(document.activeElement);
  const to={ArrowDown:i+1,ArrowUp:i-1+l.length,Home:0,End:l.length-1}[e.key];
  if(to!=null){e.preventDefault();l[to%l.length].focus()}
  if(e.key==='Escape'||e.key==='Tab'){const b=menuOf;closeMenu();(b?.isConnected?b:document.querySelector(`[data-m="${b?.dataset.m}"]`))?.focus()}
});
addEventListener('keydown',e=>{
  if(e.ctrlKey&&!e.altKey&&!e.shiftKey&&S){
    const n=/^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if(n){e.preventDefault();menu(false);const p=S.profiles[n[1]-1];if(p)useProfile(p.id)}
    if(e.key.toLowerCase()==='p'){e.preventDefault();menu()}
  }
  if(e.key==='F5'&&S){e.preventDefault();refresh()}
if(e.ctrlKey&&e.key==='s'){e.preventDefault();if(!$('#bar').inert&&!$('#save').disabled)$('#save').click()}if(e.ctrlKey&&e.key==='f'){e.preventDefault();search()}});
addEventListener('resize',()=>{columns();if(lensP)lens(lensP)});
new EventSource('/live?t='+T).onmessage=e=>{const r=e.data==='true';if(S&&r!==running){running=S.running=r;if(!r&&!edits.size)api('state').then(()=>render(true));else render(true)}};
// Après un build AMUMSS, les fichiers ont changé : relire au retour dans la fenêtre.
addEventListener('focus',()=>{if(S&&!edits.size&&(view==='mod'||view==='home'||view==='conflicts')&&!q)api('state').then(()=>{if(!edits.size&&!document.activeElement?.closest?.('.row'))render(true)})});
// Dans sa propre fenêtre, l'outil remplace le bandeau de Windows par le sien.
const host=window.chrome?.webview;
const name=(id,k)=>{const b=$('#'+id);b.setAttribute('aria-label',t(k));b.title=t(k)};
if(host){
  const say=m=>host.postMessage(m),bar=$('#top');document.querySelectorAll('.win').forEach(b=>b.hidden=false);
  $('#wmin').onclick=()=>say('min');$('#wmax').onclick=()=>say('max');$('#wclose').onclick=()=>say('close');
  bar.addEventListener('mousedown',e=>{
    if(e.button||e.target.closest('button'))return;e.preventDefault();
    say(e.clientY<5&&!bar.classList.contains('max')?'top':e.detail===2?'max':'drag')});
  bar.addEventListener('mousemove',e=>{bar.style.cursor=e.clientY<5&&!e.target.closest('button')&&!bar.classList.contains('max')?'ns-resize':''});
  window.onMax=on=>{bar.classList.toggle('max',on);$('#wmax path').setAttribute('d',on?'M4 4V1.5h6.5V8H8M1.5 4H8v6.5H1.5z':'M2 2h8v8H2z');name('wmax',on?'win_restore':'win_max')};
}
// Une langue par fichier dans lang/ ; sans choix, l'outil suit celle de Windows.
async function setLang(id){
  const r=await api('lang',id?{id}:{});if(!r)return false;
  U=r.ui;LANG=r.lang;VER=r.version;if(!setLang.g){setLang.g=1;gotIt=r.understood}document.documentElement.classList.toggle('ptr',!r.plain);if(!render.p){render.p=1;document.documentElement.dataset.color=active().color}LANGS=r.langs;document.documentElement.lang=LANG;
  $('#q').placeholder=t('search_ph');$('#q').setAttribute('aria-label',t('search_label'));
  $('#filter').replaceChildren(svgIcon('M3 5h14M6 10h8M8.5 15h3'));$('#filter').title=t('ft_h');$('#filter').setAttribute('aria-label',t('ft_h'));
  $('#saves').replaceChildren(svgIcon('M8 4H4v12h12v-4M11 4h5v5M16 4l-7 7'),el('span',{class:'b-texte'},'Starwright'));$('#saves').title=t('ed_nav')+'. '+t('ed_tip');
  for(const[v,i,k]of[['history','archive','history'],['help','help','help_nav']]){const b=$('.foot [data-view='+v+']');b.replaceChildren(icon(i));b.title=t(k);b.setAttribute('aria-label',t(k))}
  {const b=$('#setb');b.replaceChildren(icon('settings'),el('span',{},t('set_nav')));b.title=t('set_nav');b.setAttribute('aria-label',t('set_nav'))}
  for(const[i,k]of[['wmin','win_min'],['wmax','win_max'],['wclose','win_close']])name(i,k);
  $('#find').replaceChildren(icon('search'));$('#find').setAttribute('aria-label',t('search_label'));bandeau.nommer();
  $('#undo').textContent=t('undo');$('#count').title=t('rv_h');$('#review').setAttribute('aria-label',t('rv_h'));$('#save').textContent=t('save');
  paintUpd();paintMe();
  return true;
}
function cursorRow(){
  const c=el('input',{type:'checkbox',role:'switch','aria-labelledby':'cl','aria-describedby':'cp',onchange:()=>{document.documentElement.classList.toggle('ptr',c.checked);api('cursor',{enabled:c.checked})}});
  c.checked=document.documentElement.classList.contains('ptr');
  return el('div',{class:'opt'},el('div',{},el('b',{id:'cl'},t('cursor_l')),el('span',{id:'cp'},t('cursor_p'))),el('span',{class:'sw'},c,el('s')));
}
function themeRow(){
  const l=[['','th_auto'],['light','th_light'],['dark','th_dark']],b=l.map(([v,k])=>el('button',{'aria-pressed':String(theme===v),onclick:()=>{
    const f=()=>{theme=v;paintTheme();b.forEach((x,i)=>x.setAttribute('aria-pressed',String(l[i][0]===v)))};
    !calm&&document.startViewTransition?document.startViewTransition(f):f();api('theme',{name:v})}},t(k)));
  return el('div',{class:'field'},el('b',{id:'thl'},t('th_h')),el('div',{class:'seg',role:'group','aria-labelledby':'thl'},b));
}
function langRow(){
  const s=el('select',{class:'sel',onchange:async()=>{if(await setLang(s.value)){opened.clear();render(true)}}},LANGS.map(l=>el('option',{value:l.id,selected:l.id===LANG},l.name)));
  return el('label',{class:'field'},el('b',{},t('lang_h')),s);
}
Promise.all([setLang(),readMe()]).then(([r])=>{if(r){paintMe();
  first();render();checkUpdate();
  // Explications complétées depuis la dernière version de l'outil.
  fetch('/api/texts',{method:'POST',headers:{'X-Token':T},body:JSON.stringify({name:LANG})}).then(f=>f.ok?f.json():{}).then(r=>{if(r.changed)api('state').then(()=>render(true))}).catch(()=>{});
}});
