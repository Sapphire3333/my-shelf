/* WHAT STANDS OVER THE WALL (index.html, wall.js). While nothing is searched or filtered: the one game being finished
   (S.fin), one question about a game played and never tagged, three for tonight, and short shelves with an arrow each.
   Plain rules, no Claude, and nothing written without a press. Lib.top false (under Filter) leaves the wall alone.
   NEXT HOLDS NEXT_MAX: one more asks which gives its place (nextWant), and that one goes to Some day. Some day and Not for
   me are tags of the reader's own kind (customTags), not two more of the seven: the seven are the shape the backups keep.
   THE SIFT: ten at a time, one game and three presses (Sift). FINISHED keeps its day in finAt (finSet). */
const NEXT_MAX=7, SOME='Some day', NOTME='Not for me', SIFT_N=10;
const hasTag=(g,t)=>(g.tags||[]).includes(t), idsWith=(S,t)=>Object.keys(S.games).filter(id=>hasTag(S.games[id],t));
function tagPut(S,id,t,on){
  const g=S.games[id]; if(!g) return; g.tags=(g.tags||[]).filter(x=>x!==t);
  if(on){ g.tags.push(t); if(!TAGS[t]&&!S.customTags.includes(t)) S.customTags.push(t); }
  if(t==='finished') finSet(g,on);
}
function finSet(g,on){ if(on){ if(!g.finAt) g.finAt=dayKey(new Date()); }else delete g.finAt; }
/* out of every pile but one: what the sift and the question do */
function pileTo(S,id,t){ for(const k of [SOME,NOTME,'next']) if(k!==t) tagPut(S,id,k,false); tagPut(S,id,t,true); }
/* the order a shelf stands in: the last played, or the most hours */
const byLast=(S,L)=>{ const D=lastDays(S); return L.slice().sort((a,b)=>(D[b]||'').localeCompare(D[a]||'')||(S.games[b].playtimeMin||0)-(S.games[a].playtimeMin||0)||a.localeCompare(b)); };
const byHours=(S,L)=>L.slice().sort((a,b)=>(S.games[b].playtimeMin||0)-(S.games[a].playtimeMin||0)||a.localeCompare(b));
/* another order each day and the same all day */
const dayMix=(L,day)=>{ const h=s=>{ let n=2166136261; for(const c of s+day) n=Math.imul(n^c.charCodeAt(0),16777619)>>>0; return n; }; return L.slice().sort((a,b)=>h(a)-h(b)); };
const notOpened=(S,id)=>!opened(S.games[id],id);
/* never opened and never looked at: in no pile and with no tag of the seven */
const unsifted=S=>Object.keys(S.games).filter(id=>{ const t=S.games[id].tags||[]; return notOpened(S,id)&&!t.includes(SOME)&&!t.includes(NOTME)&&!t.some(k=>TAGS[k]); });
/* one to go on with, one to finish, one new; k turns to three others */
function threeFor(S,day,k){
  const D=lastDays(S), out=[], pick=(L,n)=>{ const M=L.filter(id=>!out.some(o=>o.id===id)); return M.length?M[n%M.length]:null; }, add=(id,w,s)=>{ if(id) out.push({id,w,s}); };
  const ok=id=>typeof kindOk==='undefined'||kindOk(id), done=id=>!ok(id)||hasTag(S.games[id],'finished')||hasTag(S.games[id],'noenjoy')||hasTag(S.games[id],NOTME);
  const on=byLast(S,Object.keys(S.games).filter(id=>D[id]&&!done(id)&&id!==S.fin)).slice(0,12); let id=pick(on,k); add(id,'Go on',id&&'Played '+daySay(D[id],day));
  id=S.fin&&S.games[S.fin]&&!k&&ok(S.fin)?S.fin:pick(byHours(S,idsWith(S,'needfinish').filter(ok)),k); add(id,'Finish',id&&(hoursOf(S.games[id])?hoursOf(S.games[id])+' hours in':'Not begun yet'));
  const nx=idsWith(S,'next').filter(i=>ok(i)&&notOpened(S,i)), some=idsWith(S,SOME).filter(i=>ok(i)&&notOpened(S,i)), from=nx.length?nx:some.length?some:unsifted(S).filter(ok); id=pick(dayMix(from,day),k); add(id,'New',nx.length?'On Next, never opened':some.length?'From Some day':'Never opened');
  return out;
}
const daySay=(d,today)=>{ const n=Math.round((Date.parse(today+'T12:00:00Z')-Date.parse(d+'T12:00:00Z'))/864e5); return n<=0?'today':n===1?'yesterday':n<7?'on '+new Date(d+'T12:00:00').toLocaleDateString([],{weekday:'long'}):dayOf(Date.parse(d+'T12:00:00')/1000); };
/* played in the last two weeks, in none of the seven piles, and not asked about yet */
function askAbout(S,today){
  const D=lastDays(S), from=dayAgo(14), L=Object.keys(S.games).filter(id=>{ const g=S.games[id]; return D[id]>=from&&!g.asked&&!(g.tags||[]).some(t=>TAGS[t]); });
  const id=byLast(S,L)[0]; if(!id) return null; let m=0; for(const d in S.days||{}) if(d>=from) m+=S.days[d][id]||0; return {id,m,d:D[id]};
}
function shelvesOf(S,day){
  const D=lastDays(S), month=dayAgo(30), un=unsifted(S), R=[['go','Going on now',byLast(S,Object.keys(S.games).filter(id=>D[id]>=month&&!hasTag(S.games[id],'finished')))],['push','One more push',byHours(S,idsWith(S,'needfinish'))],['next','Next',idsWith(S,'next')],['fav','Favourites',dayMix(idsWith(S,'fav'),day)],['new','Never opened',dayMix(un,day)]];
  return R.map(([k,w,L])=>({k,w,L:L.filter(id=>typeof kindOk==='undefined'||kindOk(id))})).filter(r=>r.L.length);
}
let threeK=0; const shelfAt={};
function topHtml(){
  const day=dayKey(new Date()), f=S.fin&&S.games[S.fin]?S.fin:'', q=askAbout(S,day), T=threeFor(S,day,threeK), nx=idsWith(S,'next').length; let h='';
  if(f){ const g=S.games[f], d=lastDays(S)[f]; h+='<section class="t-one"><button type="button" class="t-wide" data-id="'+esc(f)+'" aria-label="'+esc(g.name)+'">'+iconImg(g)+'</button><div><small>The one I am finishing</small><b>'+esc(g.name)+'</b><small>'+[hoursOf(g)?hoursOf(g)+' hours in':'',d?'last played '+daySay(d,day):''].filter(Boolean).join(' · ')+'</small><div class="row"><button type="button" class="btn sm" data-t="done">Finished it</button><button type="button" class="btn ghost sm" data-t="letgo">Let it go</button></div></div></section>'; }
  if(q){ const g=S.games[q.id]; h+='<section class="t-ask"><button type="button" class="t-wide" data-id="'+esc(q.id)+'" aria-label="'+esc(g.name)+'">'+iconImg(g)+'</button><p>You played <b>'+esc(g.name)+'</b>'+(q.m>=20?' for '+(q.m<50?'half an hour':q.m<90?'an hour':Math.round(q.m/60)+' hours')+' lately':' '+daySay(q.d,day))+'. How was it?</p><div class="row">'+[['fav','Loved it'],['fun','It was fun'],['noenjoy','Not for me'],['needfinish','Not done yet']].map(([t,w])=>'<button type="button" class="btn ghost sm" data-ask="'+t+'" data-of="'+esc(q.id)+'">'+w+'</button>').join('')+'</div></section>'; }
  if(nx>NEXT_MAX) h+='<section class="notice t-cap"><b>Next holds seven from now on.</b> Yours has '+nx+'. They can all wait in Some day, and the sift or a game’s own box brings the best ones back. <div class="row mt"><button type="button" class="btn sm" data-t="cap">Move them to Some day</button></div></section>';
  h+='<section class="t-sec"><div class="t-head"><h2>Three for tonight</h2>'+(T.length?'<button type="button" class="linkb" data-t="others">Three others</button>':'')+'</div>'+kindPills(false)+(Object.keys(S.games).some(id=>S.games[id].k)&&!KindHunt.on?'':kindAsk())+(T.length?'':'<div class="hint">Nothing of that kind waits.</div>')+'<div class="t-three">'+T.map(o=>'<div>'+coverHtml(o.id,S.games[o.id])+'<b>'+o.w+'</b><small>'+esc(o.s||'')+'</small></div>').join('')+'</div></section>';
  for(const s of shelvesOf(S,day)){ const at=(shelfAt[s.k]||0)%Math.max(1,s.L.length), L=s.L.slice(at).concat(s.L.slice(0,at));
    h+='<section class="t-sec"><div class="t-head"><h2>'+s.w+(s.k==='go'?'':' <small>'+s.L.length+'</small>')+'</h2>'+(s.k==='new'?'<button type="button" class="linkb" data-sift="new">Go through ten</button>':s.k==='go'?'<button type="button" class="linkb" data-t="year">Your year</button>':s.k==='push'&&!f?'<button type="button" class="linkb" data-t="choose">Choose the one to finish</button>':'')+'</div><div class="t-row" data-shelf="'+s.k+'">'+L.slice(0,16).map(id=>coverHtml(id,S.games[id])).join('')+(s.L.length>4?'<button type="button" class="t-more" data-more="'+s.k+'" aria-label="More of '+s.w+'">›</button>':'')+'</div></section>'; }
  return h+streetHtml();
}
/* a shelf shows as many as fit in a row; the arrow brings the next ones */
function topWire(box){
  const again=()=>{ libBody(); }, fit=r=>{ const w=r.clientWidth, c=r.querySelector('.w-g'); return c?Math.max(1,Math.floor((w-(r.querySelector('.t-more')?44:0)+8)/(c.offsetWidth+8))):1; };
  box.querySelectorAll('.t-row').forEach(r=>{ const E=[...r.querySelectorAll('.w-g')], m=r.querySelector('.t-more'), c=E[0]; if(m&&c&&E.length*(c.offsetWidth+8)-8<=r.clientWidth&&E.length<16) m.remove();   /* all of them stand here: nothing for the arrow to bring */
    const n=fit(r); E.forEach((e,i)=>{ if(i>=n) e.remove(); }); });
  kindWire(box); streetWire();
  box.onclick=e=>{ const b=e.target.closest('button'); if(!b||b.dataset.kind||b.dataset.hunt||b.dataset.st) return; const d=b.dataset;
    if(d.id) return openEditor(d.id);
    if(d.more){ const r=b.closest('.t-row'); shelfAt[d.more]=(shelfAt[d.more]||0)+r.querySelectorAll('.w-g').length; return again(); }
    if(d.sift) return siftGo(d.sift);
    if(d.ask){ const g=S.games[d.of]; g.asked=1; tagPut(S,d.of,d.ask,true); save(); again(); return say(g.name+': '+TAGS[d.ask].label+'.'); }
    if(d.t==='others'){ threeK++; return again(); }
    if(d.t==='cap'){ const L=idsWith(S,'next'); L.forEach(id=>pileTo(S,id,SOME)); save(); again(); return say(L.length+' games wait in Some day. Next has seven free places.'); }
    if(d.t==='done'){ const id=S.fin; tagPut(S,id,'needfinish',false); tagPut(S,id,'finished',true); S.fin=''; save(); again(); say(S.games[id].name+' is finished. 🎗'); return finChoose(); }
    if(d.t==='letgo'){ const id=S.fin; tagPut(S,id,'needfinish',false); tagPut(S,id,SOME,true); S.fin=''; save(); again(); return finChoose(); }
    if(d.t==='choose') return finChoose();
    if(d.t==='year') return yearGo(); };
}
/* three to choose the one from: the most hours first, three others at a press */
let finK=0;
function finChoose(){
  const L=byHours(S,idsWith(S,'needfinish')); if(!L.length) return; const T=[0,1,2].map(i=>L[(finK*3+i)%L.length]).filter((x,i,a)=>a.indexOf(x)===i);
  boxOpen('Which one will you finish?','It stands at the top of the library till it is done.','<div class="t-three">'+T.map(id=>'<div>'+coverHtml(id,S.games[id])+'<small>'+(hoursOf(S.games[id])?hoursOf(S.games[id])+' hours in':'Not begun yet')+'</small></div>').join('')+'</div><div class="row mt"><button type="button" class="btn ghost sm" id="fc-more">Three others</button><button type="button" class="btn ghost sm" id="c-no">None for now</button></div>');
  modalRoot.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{ S.fin=b.dataset.id; save(); boxShut(); });
  document.getElementById('fc-more').onclick=()=>{ finK++; finChoose(); };
}
function boxOpen(t,s,h){ modalRoot.innerHTML='<div class="modal-bg" id="c-bg"><div class="modal"><button class="m-close" id="c-x" aria-label="Close">✕</button><h3>'+esc(t)+'</h3>'+(s?'<p class="hint">'+esc(s)+'</p>':'')+h+'</div></div>';
  const no=document.getElementById('c-no'); if(no) no.onclick=boxShut; document.getElementById('c-x').onclick=boxShut; document.getElementById('c-bg').onclick=e=>{ if(e.target.id==='c-bg') boxShut(); }; }
function boxShut(){ modalRoot.innerHTML=''; if(Sift.on) siftDraw(); else render(); }
/* one more on Next: at once while there is a place, else which one gives it up. then(ok) goes on with what was being done */
function nextWant(id,then){
  const L=idsWith(S,'next').filter(x=>x!==id); if(L.length<NEXT_MAX){ pileTo(S,id,'next'); save(); return then(true); }
  if(L.length>NEXT_MAX){ boxOpen('Next holds seven','Yours has '+L.length+'. Move them to Some day first: the button stands at the top of the library.','<div class="row mt"><button type="button" class="btn sm" id="nw-go">Move them now</button><button type="button" class="btn ghost sm" id="c-no">Not now</button></div>');
    document.getElementById('nw-go').onclick=()=>{ L.forEach(x=>pileTo(S,x,SOME)); pileTo(S,id,'next'); save(); then(true); }; document.getElementById('c-no').onclick=document.getElementById('c-x').onclick=()=>then(false); return; }
  boxOpen('Which one makes room?','Next holds seven. The one you press goes to Some day.','<div class="wall t-pick">'+L.map(x=>coverHtml(x,S.games[x])).join('')+'</div><div class="row mt"><button type="button" class="btn ghost sm" id="c-no">Leave it as it is</button></div>');
  modalRoot.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{ pileTo(S,b.dataset.id,SOME); pileTo(S,id,'next'); save(); then(true); });
  document.getElementById('c-no').onclick=document.getElementById('c-x').onclick=()=>then(false); document.getElementById('c-bg').onclick=null;
}
/* ---- the sift ---- */
const Sift={on:false,pile:'new',ids:[],at:0,n:[0,0,0],back:[]}, SIFTS={new:'Never opened',push:'Need to play/finish',some:'Some day'};
const siftPool=(S,p)=>p==='push'?idsWith(S,'needfinish'):p==='some'?idsWith(S,SOME):unsifted(S);
function siftGo(p){ const L=dayMix(siftPool(S,p),dayKey(new Date())+Math.floor(Math.random()*1e6)).slice(0,SIFT_N); Object.assign(Sift,{on:true,pile:p,ids:L,at:0,n:[0,0,0],back:[]}); siftDraw(); scrollTo(0,0); }
function siftDraw(){
  const Z=Sift, left=siftPool(S,Z.pile).length, id=Z.ids[Z.at], g=id&&S.games[id], words=Z.pile==='push'?['Still to finish','Some day','Not for me']:['Next','Some day','Not for me'];
  document.body.classList.remove('whole');
  view.innerHTML='<div class="panel sift"><div class="t-head"><h2>'+SIFTS[Z.pile]+'</h2><button type="button" class="linkb" id="sf-x">‹ The library</button></div>'+
    '<div class="pills">'+Object.keys(SIFTS).filter(k=>siftPool(S,k).length||k===Z.pile).map(k=>'<button type="button" class="linkb" data-sift="'+k+'"'+(k===Z.pile?' aria-current="true"':'')+'>'+SIFTS[k]+' '+siftPool(S,k).length+'</button>').join('')+'</div>'+
    (g?'<button type="button" class="t-big" id="sf-open" aria-label="'+esc(g.name)+', open it">'+(appOf(g)?'<span class="m-head">'+tileFor(g)+'<img src="'+artUrl(g,'header')+'" alt="" onerror="this.remove()"></span>':'<span class="m-head">'+tileFor(g)+'</span>')+'</button><b class="sf-n">'+esc(g.name)+'</b><p class="sf-l" id="sf-l">'+(hoursOf(g)?hoursOf(g)+' hours in':'')+'</p>'+
      '<div class="sf-b">'+words.map((w,i)=>'<button type="button" class="btn'+(i?' ghost':'')+'" data-sf="'+i+'">'+w+'</button>').join('')+'</div><div class="row sf-f"><span class="hint">'+(Z.at+1)+' of '+Z.ids.length+'</span><button type="button" class="linkb" id="sf-back"'+(Z.back.length?'':' hidden')+'>↶ The one before</button><button type="button" class="linkb" id="sf-skip">Skip it</button></div>':
      '<div class="empty"><b>'+(Z.ids.length?'That is this sitting.':'Nothing waits here.')+'</b>'+(left?'<div class="hint mt">'+left+' are left in this pile.</div><div class="mt"><button type="button" class="btn" data-sift="'+Z.pile+'">Ten more</button></div>':'')+'</div>')+
    '<div class="sf-sum">'+words.map((w,i)=>'<span><b>'+Z.n[i]+'</b>'+w+'</span>').join('')+'</div></div>';
  const on=(k,f)=>{ const e=document.getElementById(k); if(e) e.onclick=f; };
  on('sf-x',()=>{ Sift.on=false; render(); }); on('sf-open',()=>openEditor(id)); on('sf-skip',()=>{ Z.at++; siftDraw(); });
  on('sf-back',()=>{ const b=Z.back.pop(); S.games[b.id].tags=b.tags; Z.n[b.i]--; Z.at=b.at; save(); siftDraw(); });
  view.querySelectorAll('[data-sift]').forEach(b=>b.onclick=()=>siftGo(b.dataset.sift));
  view.querySelectorAll('[data-sf]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.sf, was={id,i,at:Z.at,tags:[...(g.tags||[])]}, go=ok=>{ modalRoot.innerHTML=''; if(ok){ Z.back.push(was); Z.n[i]++; Z.at++; } siftDraw(); };
    if(i===0&&Z.pile!=='push') return nextWant(id,go);
    if(i) { if(Z.pile==='push') tagPut(S,id,'needfinish',false); pileTo(S,id,i===1?SOME:NOTME); save(); } go(true); });
  if(g&&Steam.there()&&appOf(g)) Steam.about(appOf(g)).then(a=>{ const e=document.getElementById('sf-l'); if(e&&Z.ids[Z.at]===id&&a&&a.line) e.textContent=a.line; }).catch(()=>{});
}
