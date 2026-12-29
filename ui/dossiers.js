'use strict';
// Dossiers de la liste, raccourcis de l'accueil, notes et corbeille.

// --- Dossiers ---
const gname=g=>g.name||t('kd_'+g.kind);
const groupOf=m=>m.group&&S.groups.find(g=>g.id===m.group);
const inGroup=g=>S.mods.filter(m=>m.group===g.id);
async function group(b,msg,act){
  const r=await api('group',b);if(!r)return null;
  render(true);if(msg)toast(msg,act?{act}:{});return r;
}
const moveMod=(m,g)=>group({op:'place',mod:m.id,id:g?g.id:''},g?t('fo_put',{m:m.name,g:gname(g)}):t('fo_out',{m:m.name}));
async function toggleGroup(g,on){
  const l=inGroup(g).filter(m=>m.listed&&!m.empty&&m.enabled!==on).length;
  if(!l)return toast(t(on?'fo_allon':'fo_alloff',{g:gname(g)}));
  await group({op:'toggle',id:g.id,enabled:on},tn(on?'fo_on':'fo_off',l,{g:gname(g)}),[t('undo2'),async()=>{
    const b=await api('backups');if(b&&b.length&&await api('restore',{id:b[0].id})){render(true);toast(t('restored'))}}]);
}
function moveGroup(g,by){
  const l=S.groups.map(x=>x.id),i=l.indexOf(g.id);l.splice(i,1);l.splice(i+by,0,g.id);group({op:'order',folders:l});
}
function groupMenu(g,b,at){
  const i=S.groups.indexOf(g),l=inGroup(g),off=running||!!S.diag.phase||S.allOff||!l.length;
  popup(b,[el('p',{},gname(g)),it(t('fo_eon'),()=>toggleGroup(g,true),{off}),it(t('fo_eoff'),()=>toggleGroup(g,false),{off}),sep(),
    it(t('st_edit'),()=>groupBox(g)),i>0&&it(t('mv_up'),()=>moveGroup(g,-1)),i<S.groups.length-1&&it(t('mv_down'),()=>moveGroup(g,1)),sep(),
    it(t('fo_drop'),()=>group({op:'drop',id:g.id},t('fo_dropped',{g:gname(g)})))],{at});
}
// Choisir un dossier pour un mod, ou en créer un.
function placeMenu(m,b,at){
  popup(b,[el('p',{},t('fo_in')),...S.groups.map(g=>it(gname(g),()=>m.group===g.id||moveMod(m,g),{on:m.group===g.id})),
    m.group&&it(t('fo_none'),()=>moveMod(m,null)),S.groups.length>0&&sep(),it(t('fo_new')+'…',()=>groupBox(null,m))],{at});
}
function groupBox(g,m){
  styleBox({title:t(g?'fo_edit':'fo_new'),name:g?gname(g):'',hint:t('fo_ex'),icon:g?g.icon:'folder',color:g?g.color:'mer',ok:t(g?'st_save':'fo_make'),
    done:o=>{if(g&&g.kind&&o.name===t('kd_'+g.kind))o.name='';return group({op:'set',id:g?g.id:'',mod:m?m.id:'',...o},g?null:m?t('fo_put',{m:m.name,g:o.name||t('fo_new')}):t('fo_made'))}});
}
// Nom, icône et couleur : la même fenêtre pour un dossier et pour un raccourci.
function styleBox(o){
  let ic=o.icon,co=o.color;
  const n=el('input',{class:'txt',maxlength:40,placeholder:o.hint,value:o.name,'aria-label':t('st_name'),spellcheck:'false',onkeydown:e=>{if(e.key==='Enter'){e.preventDefault();ok.click()}}});
  const see=el('span',{class:'tile','data-tint':co}),paint=()=>{see.dataset.tint=co;see.replaceChildren(icon(ic))};paint();
  const radio=(l,name,cur,mk,set)=>l.map(x=>{const i=el('input',{type:'radio',name,'aria-label':mk.label(x),title:mk.label(x),onchange:()=>{set(x);paint()}});i.checked=x===cur;return el('label',mk.box(x),i,mk.in?.(x))});
  const ok=el('button',{class:'primary',onclick:async()=>{ok.disabled=true;if(await o.done({name:n.value.trim(),icon:ic,color:co})!==null)d.close();else ok.disabled=false}},o.ok);
  const d=dialog(o.title,el('div',{class:'stn'},see,n),
    el('fieldset',{class:'pick2'},el('legend',{},t('st_icon')),radio(PICK,'sti',ic,{label:x=>t('ic_'+x),box:()=>({class:'ico2'}),in:x=>icon(x)},x=>ic=x)),
    el('fieldset',{class:'pick2'},el('legend',{},t('st_color')),radio(TINTS,'stc',co,{label:x=>t('tn_'+x),box:x=>({class:'tint','data-tint':x})},x=>co=x)),
    el('div',{class:'acts'},ok,el('button',{class:'plain',onclick:()=>d.close()},t('cancel'))));
  n.focus();n.select();
}
function dialog(title,...c){
  const d=el('dialog',{class:'scoreb','aria-labelledby':'dgt',onclick:e=>{if(e.target===d)d.close()},onclose:()=>d.remove()},el('div',{class:'in'},el('h2',{id:'dgt'},title),c));
  document.body.append(d);d.showModal();return d;
}
// Les dossiers proposés : rien n'est rangé sans l'accord du joueur.
function sortNote(){
  const l=S.guesses||[];if(!l.length||S.sort)return null;
  const go=async on=>{if(await group({op:'auto',enabled:on}))toast(t(on?'so_done':'so_no_done'))};
  return note(t('so_ask',{l:l.map(g=>t('kd_'+g.kind)+' ('+g.mods.length.toLocaleString(LANG)+')').join(', ')}),
    el('div',{class:'two'},el('button',{class:'plain',onclick:()=>go(true)},t('so_yes')),el('button',{class:'link',onclick:()=>go(false)},t('so_no'))));
}
// Glisser un mod sur un dossier le range ; sur le reste de la liste, il en sort.
let dragged=null;
const dragOn=(m,e)=>{dragged=m;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',m.name);$('#mods').classList.add('dragging')};
const dragOff=()=>{dragged=null;$('#mods').classList.remove('dragging');document.querySelectorAll('.over').forEach(x=>x.classList.remove('over'))};
const drag=m=>m.tool?{}:{draggable:'true',ondragstart:e=>dragOn(m,e),ondragend:dragOff};
const drop=g=>({ondragover:e=>{if(!dragged||(dragged.group||'')===(g?g.id:''))return;e.preventDefault();e.currentTarget.classList.add('over')},
  ondragleave:e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.classList.remove('over')},
  ondrop:e=>{if(!dragged)return;e.preventDefault();e.currentTarget.classList.remove('over');const m=dragged;dragged=null;$('#mods').classList.remove('dragging');moveMod(m,g)}});

// --- Raccourcis de l'accueil ---
const PAGES={history:['archive','gris','history'],conflicts:['alert-triangle','or','cf_h'],profiles:['users','violet','pf_h'],help:['help','bleu','help_nav'],paths:['settings','gris','set_nav'],update:['download','or','updates_h']};
const ACTS={mods:['folder','mer','mods_folder',()=>api('open',{id:'mods'})],saves:['ship','bleu','Starwright',()=>$('#saves').click()],
  build:['tool','violet','run_amumss',()=>build()],clean:['trash','rouge','dl_all',()=>cleanBox()],refresh:['refresh','vert','rf_btn',()=>refresh()]};
const setId=(m,p)=>m.folder+'|'+p.key;
// Sans choix du joueur : les premiers mods réglables, et deux portes utiles.
function pins(){
  if(S.pins)return S.pins;
  const l=S.mods.filter(m=>!m.tool&&!m.hidden&&has(m)).sort((a,b)=>b.house-a.house||b.rich-a.rich).slice(0,3);
  return[...l.map(m=>({kind:'mod',id:m.folder})),{kind:'act',id:'mods'},{kind:'page',id:'history'}];
}
// Ce que vise un raccourci. Un mod retiré laisse son raccourci, grisé : il reviendra peut-être.
function aim(p){
  if(p.kind==='page'&&PAGES[p.id]){const[i,c,k]=PAGES[p.id];return{icon:i,color:c,name:t(k),sub:t('pin_page'),go:()=>show(p.id)}}
  if(p.kind==='act'&&ACTS[p.id]){const[i,c,k,f]=ACTS[p.id];return{icon:i,color:c,name:t(k),sub:t('pin_act'),go:f}}
  if(p.kind==='profile'){const x=S.profiles.find(x=>x.id===p.id);if(x)return{icon:'users',color:'violet',name:x.name,sub:t(x.id===S.profile?'pf_active':'pf_use'),go:()=>useProfile(x.id)}}
  if(p.kind==='mod'){
    const m=S.mods.find(m=>m.folder===p.id),g=m&&groupOf(m);
    if(m)return{icon:g?g.icon:'package',color:g?g.color:'mer',name:m.name,sub:t(m.empty?'s_empty':m.enabled&&!S.allOff?'s_on':'s_off'),go:()=>go(m.id)}}
  if(p.kind==='set')for(const m of S.mods)if(p.id.startsWith(m.folder+'|')){const x=m.params.find(x=>setId(m,x)===p.id);
    if(x)return{icon:'adjustments',color:'vert',name:x.group===x.label?x.label:x.group+', '+x.label.toLowerCase(),sub:fr(out(x,val(x)))+(x.unit?' '+x.unit:'')+', '+m.name,go:()=>reveal(m,x)}}
  return{icon:'package',color:'gris',name:p.kind==='mod'?p.id:p.id.split('|')[0],sub:t('pin_lost'),lost:true};
}
async function setPins(l,msg){if(!await api('pins',{pins:l}))return null;render(true);if(msg)toast(msg);return true}
const pinned=(kind,id)=>pins().some(p=>p.kind===kind&&p.id===id);
const pinIt=(kind,id)=>pinned(kind,id)?setPins(pins().filter(p=>p.kind!==kind||p.id!==id),t('pin_gone')):setPins([...pins(),{kind,id}],t('pin_done'));
function pinMenu(i,b,at){
  const l=[...pins()],p=l[i],a=aim(p),mv=by=>{l.splice(i,1);l.splice(i+by,0,p);setPins(l)};
  popup(b,[el('p',{},p.name||a.name),it(t('st_edit'),()=>styleBox({title:t('pin_edit'),name:p.name||a.name,hint:a.name,icon:p.icon||a.icon,color:p.color||a.color,ok:t('st_save'),
      done:o=>{l[i]={...p,name:o.name===a.name?'':o.name,icon:o.icon===a.icon?'':o.icon,color:o.color===a.color?'':o.color};return setPins(l)}})),
    i>0&&it(t('mv_left'),()=>mv(-1)),i<l.length-1&&it(t('mv_right'),()=>mv(1)),sep(),it(t('pin_off'),()=>{l.splice(i,1);setPins(l)})],{at});
}
let dragPin=null;
function pinCards(){
  return el('section',{class:'pins','aria-label':t('pin_h')},pins().map((p,i)=>{
    const a=aim(p),more=el('button',{class:'more','aria-label':t('pin_more',{n:p.name||a.name}),title:t('pin_more',{n:p.name||a.name}),'aria-haspopup':'menu','aria-expanded':'false',onclick:e=>pinMenu(i,e.currentTarget)},icon('dots'));
    return el('div',{class:'pin'+(a.lost?' lost':''),draggable:'true',ondragstart:e=>{dragPin=i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','')},ondragend:()=>{dragPin=null},
        ondragover:e=>{if(dragPin!=null&&dragPin!==i){e.preventDefault();e.currentTarget.classList.add('over')}},ondragleave:e=>e.currentTarget.classList.remove('over'),
        ondrop:e=>{if(dragPin==null)return;e.preventDefault();const l=[...pins()],[x]=l.splice(dragPin,1);l.splice(i,0,x);dragPin=null;setPins(l)},
        oncontextmenu:e=>{e.preventDefault();pinMenu(i,more,{x:e.clientX,y:e.clientY})}},
      el('button',{class:'pgo',disabled:a.lost,onclick:()=>a.go()},el('span',{class:'tile','data-tint':p.color||a.color},icon(p.icon||a.icon)),el('span',{class:'pnm'},el('b',{},p.name||a.name),el('small',{},a.sub))),more)}),
    el('button',{class:'pin neuf',onclick:pinBox},icon('plus'),el('span',{},t('pin_add'))));
}
function pinBox(){
  const line=(kind,id)=>{const a=aim({kind,id}),c=el('input',{type:'checkbox',onchange:async()=>{c.disabled=true;await pinIt(kind,id);c.checked=pinned(kind,id);c.disabled=false}});c.checked=pinned(kind,id);
    return el('label',{class:'pick'},c,el('b',{},a.name),el('span',{class:'tile mini','data-tint':a.color},icon(a.icon)))};
  const part=(k,l)=>l.length?[el('h3',{},t(k)),...l]:[];
  const d=dialog(t('pin_add'),el('p',{},t('pin_p')),el('div',{class:'rows built many'},
    part('pin_mods',S.mods.filter(m=>!m.tool&&!m.empty).map(m=>line('mod',m.folder))),part('pin_pages',Object.keys(PAGES).map(k=>line('page',k))),
    part('pin_acts',Object.keys(ACTS).filter(k=>k!=='build'||S.amumss).map(k=>line('act',k))),S.profiles.length>1?part('pf_h',S.profiles.map(p=>line('profile',p.id))):[]),
    el('div',{class:'acts'},el('button',{class:'primary',onclick:()=>d.close()},t('close'))));
}

// --- Note du joueur sur un mod ---
function memo(m){
  const box=el('div',{class:'memo'});
  const view=()=>m.note?box.replaceChildren(icon('note'),el('p',{},m.note),el('button',{class:'link',onclick:edit},t('nt_edit'))):box.replaceChildren(el('button',{class:'link',onclick:edit},t('nt_add')));
  const edit=()=>{
    const a=el('textarea',{maxlength:600,rows:3,placeholder:t('nt_ex'),'aria-label':t('nt_h'),onkeydown:e=>{if(e.key==='Escape'){e.stopPropagation();view();box.querySelector('button').focus()}if(e.key==='Enter'&&e.ctrlKey)ok.click()}});a.value=m.note||'';
    const ok=el('button',{class:'plain',onclick:async()=>{ok.disabled=true;if(await api('note',{id:m.id,name:a.value}))render(true);else ok.disabled=false}},t('nt_save'));
    box.replaceChildren(a,el('div',{class:'two'},ok,el('button',{class:'link',onclick:view},t('cancel'))));a.focus()};
  view();return box;
}

// --- Mods supprimés, encore dans la Corbeille ---
async function unbin(x){
  const r=await api('unbin',{id:x.id});if(!r)return;
  render(true);const m=S.mods.find(m=>m.folder===r.name);toast(t('bn_done',{m:r.name}),m?{act:[t('bn_see'),()=>go(m.id)]}:{});
}
const binList=l=>l.length?el('section',{class:'bin'},el('h2',{class:'t'},t('bn_h')),el('p',{class:'lead'},t('bn_p')),
  el('div',{class:'bks'},l.map(x=>el('div',{class:'bk'},el('time',{},when(x.when)),el('div',{},el('b',{},x.name),x.size?el('ul',{class:'bare'},el('li',{},weight(x.size))):null),el('button',{class:'plain',disabled:running,onclick:()=>unbin(x)},t('bn_back')))))):null;
const when=s=>new Date(s).toLocaleString(LANG,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

// --- Mods plus anciens que le jeu ---
const olds=()=>S.mods.filter(m=>m.before&&m.enabled&&!m.empty);
const day=s=>new Date(s).toLocaleDateString(LANG,{day:'numeric',month:'long',year:'numeric'});
function oldPart(){
  const l=olds();
  return S.gameDate?[el('h2',{class:'t',id:'olds'},t('od_h')),el('p',{class:'lead'},t(l.length?'od_p':'od_none',{d:day(S.gameDate)})),
    el('ul',{class:'names'},l.map(m=>el('li',{},el('button',{class:'link',onclick:()=>go(m.id)},m.name))))]:null;
}
