/* A GAME'S OWN PAGE (openEditor in index.html draws it, or the form behind Change). To look at first: its picture, one line
   of hours and days, where you were (the last picture taken in it), the book beside it, its piles. Everything to fill in
   is the form.
   YOUR PICTURES lie in Drive, Game pictures/<game>, put there by the PC watch's album after each game, each named by its
   day. Pics.list asks My Shelf (parent.addonGamePics) for the folders; what it found and each picture looked at, made
   smaller, stay in this page's own store (rows "pics" and "pic:<id>"), on this device only and out of the backup. With
   Drive not open it waits for a press, since Google's window may only open from one. */
const Pics={L:null,at:0,busy:false,urls:{},
  road:()=>{ try{ return window.__inShelf&&parent.addonGamePics||null; }catch(e){ return null; } },
  async load(){ try{ const d=JSON.parse(await store.get('pics')||'null'); if(d){ this.L=d.L; this.at=d.at; } }catch(e){} },
  async list(ask){ const R=this.road(); if(!R||this.busy||!ask&&(!R.ready()||Date.now()-this.at<3600000)) return; this.busy=true;
    try{ const L=await R.list(ask); if(L){ this.L=L; this.at=Date.now(); await store.put('pics',JSON.stringify({L,at:this.at})); } }finally{ this.busy=false; } },
  /* of one game, the newest first: [{id, day}] */
  of(S,id){ const out=[]; for(const name in this.L||{}) if(picFolder(S,name)===id) for(const [fid,file] of this.L[name]) out.push({id:fid,day:(String(file).match(/\d{4}-\d\d-\d\d/)||[''])[0],file}); return out.sort((a,b)=>b.file.localeCompare(a.file)); },
  async url(fid,ask){ if(this.urls[fid]) return this.urls[fid]; let b=null; try{ b=await store.get('pic:'+fid); }catch(e){}
    if(!b){ const R=this.road(); if(!R||!ask&&!R.ready()) return ''; b=await R.get(fid,ask); if(!b) return ''; try{ await store.put('pic:'+fid,b); }catch(e){} }
    return this.urls[fid]=URL.createObjectURL(b); }
};
/* a folder's name to a game: as played.js does it, and once more with the spaces and dots out (REPO is R.E.P.O.) */
const picMemo={};
function picFolder(S,name){
  const k=name+'|'+Object.keys(S.games).length; if(k in picMemo) return picMemo[k];
  let id=playId(S,name); if(id[0]==='='){ const t=norm(name).replace(/ /g,''); id=Object.keys(S.games).find(i=>norm(S.games[i].name).replace(/ /g,'')===t)||''; }
  return picMemo[k]=id;
}
const factsOf=(S,id)=>{ const g=S.games[id], h=hoursOf(g), d=lastDays(S)[id], day=dayKey(new Date()); return [h?h+(h===1?' hour':' hours'):opened(g,id)?'':'Never opened',d?'last played '+daySay(d,day):'',g.finAt?'finished '+dayOf(Date.parse(g.finAt+'T12:00:00')/1000):'',g.source&&g.source!=='steam'?g.source.replace(/^./,c=>c.toUpperCase()):''].filter(Boolean).join(' · '); };
function pageHtml(id){
  const g=S.games[id], P=Pics.of(S,id), K=bookRoad(), R=Pics.road(), t=(g.tags||[]), stars=g.rating?'<span class="g-stars">'+starStr(g.rating)+'</span>':'';
  return '<button class="m-close" id="m-x" aria-label="Close">✕</button><span class="m-head">'+tileFor(g)+(appOf(g)?'<img src="'+artUrl(g,'header')+'" alt="" onerror="this.remove()">':'')+(hasTag(g,'finished')?'<i class="rib"></i>':'')+'</span>'+
    '<h3 class="p-n">'+esc(g.name)+'</h3><div class="p-f">'+esc(factsOf(S,id))+' '+stars+'</div>'+(typeof kindsHtml==='function'?kindsHtml(id):'')+
    '<div class="p-piles">'+t.map(chipHtml).join('')+'</div>'+
    '<div class="p-acts"><button type="button" class="btn'+(hasTag(g,'next')?' ghost':'')+'" id="p-next" aria-pressed="'+hasTag(g,'next')+'">'+(hasTag(g,'next')?'✓ On Next':'Play it next')+'</button>'+(hasTag(g,'needfinish')?'<button type="button" class="btn ghost" id="p-fin">'+(S.fin===id?'✓ The one I am finishing':'Finish this one')+'</button>':'')+'<button type="button" class="btn ghost" id="p-form">Change</button></div>'+
    (P.length?'<section class="p-pic"><small class="lab">Where I was</small><button type="button" class="p-big" id="p-big" data-at="0" aria-label="The picture, large"><span>'+(R&&!R.ready()?'🖼️ Show your pictures of it':'…')+'</span></button><div class="p-cap" id="p-cap">'+(P[0].day?'Your last picture · '+dayOf(Date.parse(P[0].day+'T12:00:00')/1000):'Your last picture')+'</div>'+(P.length>1?'<div class="p-strip">'+P.slice(0,12).map((p,i)=>'<button type="button" data-pic="'+i+'" aria-label="Picture '+(i+1)+' of '+P.length+'"'+(i?'':' aria-current="true"')+'></button>').join('')+'</div>':'')+'</section>':'')+
    (g.note?'<section><small class="lab">Your note</small><p class="p-note">'+esc(g.note)+'</p></section>':'')+
    (K?'<section><small class="lab">A book beside it</small>'+(g.book?'<button type="button" class="linkb" id="p-book">📖 '+esc(g.book.title)+'</button>':'<button type="button" class="linkb" id="p-pick">📖 Choose one off your shelf</button>')+'</section>':'')+(typeof alikeHtml==='function'?alikeHtml(id):'')+
    '<div class="m-links" style="margin:12px 0 0">'+(appOf(g)?'<a href="'+storeUrl(g)+'" target="_blank" rel="noopener">Its page at Steam ↗</a>':Steam.there()?'<button type="button" class="linkb" id="p-art">🖼️ Find its picture</button>':'')+'</div>';
}
/* to: {draw, form(go), close} of openEditor */
function pageWire(id,to){
  const g=S.games[id], on=(k,f)=>{ const e=document.getElementById(k); if(e) e.onclick=f; }, K=bookRoad(), P=Pics.of(S,id), mine=()=>document.getElementById('p-form')&&modalRoot.dataset.of===id;
  modalRoot.dataset.of=id;
  on('m-x',to.close); on('p-form',()=>to.form()); on('p-art',()=>to.form('m-art'));
  on('p-next',()=>{ if(hasTag(g,'next')){ tagPut(S,id,'next',false); save(); to.draw(); }else nextWant(id,()=>to.draw()); });
  on('p-fin',()=>{ S.fin=S.fin===id?'':id; save(); to.draw(); });
  on('p-book',()=>K.openBook(g.book.id,g.book.en||'')); on('p-pick',()=>K.pickBook(b=>{ g.book=b; save(); to.draw(); }));
  if(typeof alikeWire==='function') alikeWire(id,to,mine);
  if(!P.length){ const R=Pics.road(); if(R&&R.ready()) Pics.list().then(()=>{ if(mine()&&Pics.of(S,id).length) to.draw(); }).catch(()=>{}); return; }
  const big=document.getElementById('p-big'), put=(e,u)=>{ if(u) e.innerHTML='<img src="'+u+'" alt="">'; };
  const show=async(i,ask)=>{ big.dataset.at=i; modalRoot.querySelectorAll('[data-pic]').forEach((b,n)=>n===i?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current')); const c=document.getElementById('p-cap'); c.textContent=(i?'':'Your last picture · ')+(P[i].day?dayOf(Date.parse(P[i].day+'T12:00:00')/1000):'');
    try{ const u=await Pics.url(P[i].id,ask); if(mine()&&+big.dataset.at===i) put(big,u); return !!u; }catch(x){ if(ask) say('The picture could not be fetched: '+x.message+'.'); return false; } };
  const strip=async ask=>{ for(const b of modalRoot.querySelectorAll('[data-pic]')){ const u=await Pics.url(P[+b.dataset.pic].id,ask).catch(()=>''); if(!mine()||!u) return; put(b,u); } };
  show(0).then(ok=>{ if(ok) strip(); });
  big.onclick=async()=>{ if(!big.querySelector('img')){ big.innerHTML='<span><i class="spin"></i>Fetching…</span>'; if(await show(+big.dataset.at,true)) strip(); else if(mine()) big.innerHTML='<span>🖼️ Show your pictures of it</span>'; return; } big.classList.toggle('full'); };
  modalRoot.querySelectorAll('[data-pic]').forEach(b=>b.onclick=()=>show(+b.dataset.pic,true));
}
