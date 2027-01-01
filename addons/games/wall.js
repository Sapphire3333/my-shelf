/* THE LIBRARY AS A WALL (index.html). One row stands at the top: the box to search in, one button that opens everything
   to filter and sort by (and says what is chosen), and one for the wall or the list. Under it are the covers, tall ones
   off Steam; a game with no tall picture (about one in three) shows its wide one with the name, one with neither its name
   alone. A game never opened is grey, one past ten hours has a gold edge. Those marked Didn't enjoy
   or Not for me lie folded at the foot (wallParts), and tonight.js says what stands over it. Nothing is left out: the wall is laid PAGE covers at a time as the foot of it comes near (lay), and
   how far it was laid is kept, so shutting a game leaves the page where it was. What is chosen stays on the device. */
const Lib=Object.assign({view:'wall',sort:'last',open:false,no:false,top:true},(()=>{ try{ return JSON.parse(localStorage.getItem('gsLib')||'{}'); }catch(e){ return {}; } })());
const libKeep=()=>{ try{ localStorage.setItem('gsLib',JSON.stringify({view:Lib.view,sort:Lib.sort,open:Lib.open,no:Lib.no,top:Lib.top})); }catch(e){} };
const PAGE=90;let wallN=PAGE;
let inDays=new Set();   /* the ids that stand in S.days: played, though Steam may know nothing of it */
const opened=(g,id)=>(g.playtimeMin||0)>0||!!g.lastPlayed||isPlayed(g)||inDays.has(id), HOURS10=600;
/* the day each game was last played: off S.days and off Steam, whichever is later */
function lastDays(S){
  const L={}; for(const d in S.days||{}) for(const id in S.days[d]) if(!(L[id]>d)) L[id]=d;
  for(const id in S.games){ const d=lastDay(S.games[id]); if(d&&!(L[id]>d)) L[id]=d; }
  return L;
}
/* list: [{id,g}]; the same order whichever way it is drawn. Games with no day follow the played ones, those with hours first */
function libSorted(S,list,sort){
  const by=(a,b)=>a.g.name.localeCompare(b.g.name);
  if(sort==='time') return list.sort((a,b)=>(b.g.playtimeMin||0)-(a.g.playtimeMin||0)||by(a,b));
  if(sort==='last'){ const L=lastDays(S); list.forEach(x=>{ x.at=L[x.id]||''; }); return list.sort((a,b)=>b.at.localeCompare(a.at)||(b.g.lastPlayed||0)-(a.g.lastPlayed||0)||(opened(b.g,b.id)-opened(a.g,a.id))||by(a,b)); }
  return list.sort(by);
}
/* what matches, and apart from it what was marked as not for them; asked for by its own tag or by search it stands with the rest */
function wallParts(S,q,filter,tags,sort){
  let list=Object.keys(S.games).map(id=>({id,g:S.games[id]})); inDays=new Set(Object.values(S.days||{}).flatMap(o=>Object.keys(o)));
  if(q){ const n=norm(q); list=list.filter(x=>norm(x.g.name).includes(n)); }
  if(filter==='unplayed') list=list.filter(x=>!isPlayed(x.g));
  else if(filter==='played') list=list.filter(x=>isPlayed(x.g));
  else if(filter==='unopened') list=list.filter(x=>!opened(x.g,x.id));
  else if(filter.startsWith('tag:')){ const t=filter.slice(4); list=list.filter(x=>(x.g.tags||[]).includes(t)); }
  else if(filter.startsWith('src:')){ const s=filter.slice(4); list=list.filter(x=>(x.g.source||'other')===s); }
  if(tags.size) list=list.filter(x=>[...tags].some(t=>(x.g.tags||[]).includes(t)));
  if(typeof libKinds!=='undefined'&&libKinds.size) list=list.filter(x=>[...libKinds].every(k=>kindsOf(x.g).includes(k)));
  libSorted(S,list,sort);
  if(q||['tag:noenjoy','tag:'+NOTME].includes(filter)||tags.has('noenjoy')||tags.has(NOTME)) return {main:list,no:[]};
  const no=x=>hasTag(x.g,'noenjoy')||hasTag(x.g,NOTME); return {main:list.filter(x=>!no(x)),no:list.filter(no)};
}
const noTall=new Set();
/* a cover just found, put on every tile of its game that is on the page, which is not drawn anew under the finger */
function artShow(id){ const t=document.createElement('template'), g=S.games[id]; if(!g) return;
  for(const b of document.querySelectorAll('.w-g')) if(b.dataset.id===id&&!b.querySelector('img')){ t.innerHTML=coverHtml(id,g); const i=t.content.querySelector('img'); if(i){ b.firstElementChild.after(i); b.classList.toggle('named',i.className==='wide'); } } }
function coverHtml(id,g){
  const a=appOf(g), cls=(opened(g,id)?'':' new')+((g.playtimeMin||0)>=HOURS10?' gold':'');
  return '<button type="button" class="w-g'+cls+(a&&!noTall.has(a)?'':' named')+'" data-id="'+esc(id)+'" title="'+esc(g.name)+'" aria-label="'+esc(g.name+(opened(g,id)?'':', never opened'))+'" style="--h:'+hueOf(g)+'"><span>'+esc(g.name)+'</span>'+
    (a?'<img loading="lazy" decoding="async" data-app="'+a+'" '+(noTall.has(a)?'class="wide" src="'+artUrl(g,'capsule_231x87')+'"':'src="'+artUrl(g,'library_600x900')+'"')+' alt="" onerror="coverNo(this)">':'')+(hasTag(g,'finished')?'<i class="rib" aria-hidden="true"></i>':'')+'</button>';
}
/* no tall picture: the wide one, with the name; not that either: the name alone */
function coverNo(i){ const a=+i.dataset.app; i.parentElement.classList.add('named'); if(i.className){ picMiss(a,i.parentElement); i.remove(); return; } const g=S.games[i.parentElement.dataset.id]; noTall.add(a); i.className='wide'; i.src=artUrl(g||{appid:a},'capsule_231x87'); }
/* neither picture where they used to be: the shop's own page of the game names the one it has now. One at a time, and once */
const picAsked=new Set(); let picLine=Promise.resolve();
function picMiss(a,box){ if(!a||picAsked.has(a)||!Steam.there()) return; picAsked.add(a);
  picLine=picLine.then(async()=>{ const v=await Steam.about(a).catch(()=>null); if(!v||!v.pic) return; for(const id in S.games) if(appOf(S.games[id])===a&&S.games[id].pic!==v.pic) S.games[id].pic=v.pic; save();
    if(box&&box.isConnected&&!box.querySelector('img')) box.insertAdjacentHTML('beforeend','<img class="wide" data-app="'+a+'" src="'+esc(v.pic)+'" alt="" onerror="this.remove()">'); await new Promise(r=>setTimeout(r,500)); }); }
const rowHtml=x=>{ const g=x.g; return '<div class="game-row" data-id="'+esc(x.id)+'">'+iconImg(g)+'<div class="g-main"><div class="g-name">'+esc(g.name)+'</div><div class="g-meta"><span class="g-src">'+esc(g.source||'other')+'</span>'+
  (g.playtimeMin?'<span class="g-time">'+hoursOf(g)+'h</span>':'')+(x.at?'<span class="g-time">'+esc(dayOf(Date.parse(x.at+'T12:00:00')/1000))+'</span>':'')+gameChips(g)+'</div></div>'+(g.rating?'<div class="g-stars">'+starStr(g.rating)+'</div>':'')+'</div>'; };
const laidHtml=L=>L.map(x=>Lib.view==='wall'?coverHtml(x.id,x.g):rowHtml(x)).join('');
const SORTS={last:'Last played',name:'A to Z',time:'Most hours'};
const filterSay=()=>{ const t=[...libTags].map(k=>TAGS[k]?TAGS[k].label:k), f=libFilter==='all'?'':libFilter==='unplayed'?'Unplayed':libFilter==='played'?'Played':libFilter==='unopened'?'Never opened':libFilter.startsWith('tag:')?(TAGS[libFilter.slice(4)]||{label:libFilter.slice(4)}).label:libFilter.slice(4).replace(/^./,c=>c.toUpperCase());
  const all=[f,...t,...[...libKinds].map(k=>KINDS[k][0])].filter(Boolean); return all.length>2?all.length+' chosen':all.join(', '); };
let wallEye=null;
function renderLibrary(){
  const ids=Object.keys(S.games);
  if(!ids.length){ libEmpty(); return; }
  const y=scrollY, same=!!document.getElementById('lib-body'), confl=conflictIds(), say=filterSay();
  let opts='<option value="all">All games</option><option value="unopened">Never opened</option><option value="unplayed">Unplayed</option><option value="played">Played</option>';
  for(const k in TAGS) opts+='<option value="tag:'+k+'">'+TAGS[k].label+'</option>';
  for(const c of S.customTags) opts+='<option value="tag:'+esc(c)+'">'+esc(c)+'</option>';
  opts+='<option value="src:steam">Steam</option><option value="src:epic">Epic</option><option value="src:other">Other</option>';
  const tagB=[...STATUS.map(k=>[k,TAGS[k].label,'on-'+k]),...S.customTags.map(c=>[c,c,'on-custom'])].map(([k,w,c])=>'<button type="button" data-tk="'+esc(k)+'" aria-pressed="'+libTags.has(k)+'" class="'+(libTags.has(k)?c:'')+'">'+(libTags.has(k)?'✓ ':'')+esc(w)+'</button>').join('');
  const key=[...libTags].sort().join('+');
  view.innerHTML=(storageOK?'':'<div class="notice">Persistent storage unavailable here — use Export below to back up your data.</div>')+
    (confl.length?'<div class="notice">⚠ '+confl.length+' game'+(confl.length>1?'s carry':' carries')+' multiple status tags. <button class="btn sm" id="btn-confl" style="margin-left:6px">Review</button></div>':'')+
    '<div class="lib-top"><input type="search" id="lib-q" placeholder="Search games…" aria-label="Search games" value="'+esc(libSearch)+'"><button type="button" class="btn ghost'+(say?' on':'')+'" id="lib-fb" aria-expanded="'+Lib.open+'">'+(say?'Filter: '+esc(say):'Filter')+'</button><button type="button" class="btn ghost lib-vw" id="lib-vw" title="'+(Lib.view==='wall'?'As a list':'As covers')+'" aria-label="'+(Lib.view==='wall'?'As a list':'As covers')+'">'+(Lib.view==='wall'?'☰':'▦')+'</button></div>'+
    (Lib.open?'<div class="panel lib-pan"><div class="lib-two"><select id="lib-f" aria-label="Which games">'+opts+'</select><select id="lib-s" aria-label="In what order">'+Object.keys(SORTS).map(k=>'<option value="'+k+'">'+SORTS[k]+'</option>').join('')+'</select></div><div class="tag-toggles" id="lib-tagchecks">'+tagB+'</div>'+kindPills(true)+kindAsk()+
      (libTags.size?'<label class="lab">Why I like these <span style="text-transform:none">(kept for this choice of tags; Picks and Analysis read it)</span></label><textarea id="lib-gnote" class="mood" placeholder="What do these games have in common for me…">'+esc(S.tagNotes[key]||'')+'</textarea>':'')+
      '<label class="check"><input type="checkbox" id="lib-top"'+(Lib.top?' checked':'')+'> Tonight and the short shelves over the covers</label><div class="count-acts" style="margin-top:8px">'+(say?'<button type="button" class="linkb" id="lib-all">Show all again</button>':'')+(Steam.has&&Steam.there()?'<button type="button" class="linkb" id="st-look">↻ Look at Steam</button>':'')+'<button type="button" class="linkb" id="lib-year">Your year in games</button><button type="button" class="linkb" id="btn-export">Export data</button><button type="button" class="linkb" id="btn-importdata">Bring in an export</button></div></div>':'')+
    '<div id="lib-over"></div><div class="count-row"><div class="count" id="lib-n"></div><button type="button" id="cl-line">'+esc(cloudLine())+'</button></div><div id="lib-body"></div>';
  const at=(id,ev,f)=>{ const e=document.getElementById(id); if(e) e[ev]=f; }, again=()=>{ wallN=PAGE; renderLibrary(); };
  if(Lib.open){ document.getElementById('lib-f').value=libFilter; document.getElementById('lib-s').value=Lib.sort; }
  at('lib-q','oninput',e=>{ libSearch=e.target.value; wallN=PAGE; libBody(); });
  at('lib-fb','onclick',()=>{ Lib.open=!Lib.open; libKeep(); renderLibrary(); const b=document.getElementById('lib-fb'); if(b) b.focus({preventScroll:true}); });
  at('lib-vw','onclick',()=>{ Lib.view=Lib.view==='wall'?'list':'wall'; libKeep(); again(); });
  at('lib-f','onchange',e=>{ libFilter=e.target.value; again(); });
  at('lib-s','onchange',e=>{ Lib.sort=e.target.value; libKeep(); again(); });
  at('lib-all','onclick',()=>{ libFilter='all'; libTags.clear(); libKinds.clear(); again(); });
  at('lib-top','onchange',e=>{ Lib.top=e.target.checked; libKeep(); libBody(); });
  at('lib-gnote','onchange',e=>{ S.tagNotes[[...libTags].sort().join('+')]=e.target.value; save(); });
  at('st-look','onclick',e=>steamLook(e.currentTarget)); at('btn-export','onclick',exportData); at('lib-year','onclick',()=>yearGo()); at('btn-importdata','onclick',restorePrompt); at('cl-line','onclick',openCloud); at('btn-confl','onclick',openConflicts);
  const tc=document.getElementById('lib-tagchecks'); if(tc) tc.querySelectorAll('button').forEach(b=>{ b.onclick=()=>{ const t=b.dataset.tk; libTags.has(t)?libTags.delete(t):libTags.add(t); again(); }; });
  const lp=document.querySelector('.lib-pan'); if(lp) kindWire(lp);
  libBody(); if(same) scrollTo(0,y);
}
/* the covers or the rows alone, so that typing in the search box never draws the box anew */
function libBody(){
  const e=document.getElementById('lib-body'); if(!e) return;
  const P=wallParts(S,libSearch,libFilter,libTags,Lib.sort), all=Object.keys(S.games).length, n=P.main.length+P.no.length, box=Lib.view==='wall'?'wall':'rows';
  document.getElementById('lib-n').textContent=n===all?n+' games · '+SORTS[Lib.sort].toLowerCase():n+' of '+all+' games';
  const ov=document.getElementById('lib-over'), plain=Lib.top&&Lib.view==='wall'&&!libSearch&&libFilter==='all'&&!libTags.size; ov.innerHTML=plain?topHtml():''; if(plain) topWire(ov);
  const fin=!libSearch&&(libFilter==='tag:finished'&&!libTags.size||libFilter==='all'&&libTags.size===1&&libTags.has('finished')), yr=x=>(x.g.finAt||'').slice(0,4);
  if(fin) P.main.sort((a,b)=>(b.g.finAt||'').localeCompare(a.g.finAt||'')||a.g.name.localeCompare(b.g.name));
  e.innerHTML=(fin&&P.main.some(x=>yr(x))?[...new Set(P.main.map(yr))].map(y=>{ const L=P.main.filter(x=>yr(x)===y); return '<div class="t-head"><h2>'+(y||'Before the days were kept')+' <small>'+L.length+'</small></h2></div><div class="'+box+'">'+laidHtml(L)+'</div>'; }).join('')+'<div id="lib-laid" hidden></div>':'<div class="'+box+'" id="lib-laid">'+laidHtml(P.main.slice(0,wallN))+'</div>')+(P.main.length?'':'<div class="empty">Nothing matches this.</div>')+'<div id="lib-foot"></div>'+
    (P.no.length?'<details class="adv lib-no"'+(Lib.no?' open':'')+'><summary>Not for me ('+P.no.length+')</summary><div class="'+box+'"></div></details>':'');
  e.onclick=ev=>{ const b=ev.target.closest('[data-id]'); if(b) openEditor(b.dataset.id); };
  const d=e.querySelector('.lib-no'), fill=()=>{ const b=d.lastElementChild; if(d.open&&!b.firstChild) b.innerHTML=laidHtml(P.no); };
  if(d){ fill(); d.ontoggle=()=>{ fill(); if(Lib.no!==d.open){ Lib.no=d.open; libKeep(); } }; }
  if(wallEye) wallEye.disconnect();
  const foot=document.getElementById('lib-foot'), lay=()=>{ if(wallN>=P.main.length||document.getElementById('lib-laid').hidden) return false; const L=P.main.slice(wallN,wallN+PAGE); wallN+=PAGE; document.getElementById('lib-laid').insertAdjacentHTML('beforeend',laidHtml(L)); return true; };
  e.lay=lay;
  wallEye=new IntersectionObserver(x=>{ if(!x.some(i=>i.isIntersecting)) return; if(lay()){ wallEye.unobserve(foot); wallEye.observe(foot); }else wallEye.disconnect(); },{rootMargin:'1200px'});
  wallEye.observe(foot);
}
