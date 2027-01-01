/* WHAT WAS PLAYED, AND WHAT MY SHELF MAY SAY OF IT (index.html). S.days = {day: {id: minutes}}; a game that is not on the
   shelf stands there as "=" and its name, and 0 minutes means played, for how long is not known. Three things write it:
   the PC watch's file (takePlayed: game-shelf-played.json in Drive, written on the owner's computer after each game and
   once a day), the "I played it" presses in a game's box, and nothing else; the last day Steam names (lastPlayed) is laid
   beside it where it is read (playedOn), not copied in. Two devices, or the file read twice: the longer time holds.
   MY SHELF reads gsDoor in this device's localStorage (gameDoor in its index.html), written by doorPut after every save:
   {v:1, n games, now:{id,n,app,d the day,m minutes in the last seven days}, next:{id,n,app}, days:{day:[{id,n,m}]} for the
   last sixty, un:[[id,n,app,kinds]] never opened and of a known kind, by:{a book's id:[{id,n,en}]} for the games a book was laid beside}. */
const dayKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dayAgo=n=>{ const d=new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate()-n); return dayKey(d); };
const lastDay=g=>g.lastPlayed?dayKey(new Date(g.lastPlayed*1000)):'';
function playAdd(S,day,id,min){ const D=S.days=S.days||{}, o=D[day]=D[day]||{}; if(!(id in o)||min>o[id]){ o[id]=min; return 1; } return 0; }
/* a folder's name is not always the game's: by Steam's number, then the very same name, then the one name that holds it */
function playId(S,name,app){
  if(app&&S.games['s'+app]) return 's'+app;
  const n=norm(name); let near=[];
  for(const id in S.games){ const m=norm(S.games[id].name); if(m===n) return id; if(n.length>5&&(' '+m+' ').includes(' '+n+' ')) near.push(id); }
  return near.length===1?near[0]:'='+name;
}
function takePlayed(S,j){
  const out={days:0,hours:0}; if(!j||j.v!==1) return null;
  const was={}, had=id=>{ const g=S.games[id]; if(g&&!(id in was)) was[id]=!!(g.playtimeMin||g.lastPlayed||Object.keys(S.days||{}).some(d=>id in S.days[d])); return g; };
  for(const day of Object.keys(j.days||{}).sort()) if(/^\d{4}-\d\d-\d\d$/.test(day)) for(const name in j.days[day]){ const id=playId(S,name,(j.ids||{})[name]), g=had(id); out.days+=playAdd(S,day,id,Math.round(+j.days[day][name]||0)); if(g) firstSeen(g,was[id],day); }
  for(const app in j.steam||{}){ const g=S.games['s'+app], [min,last]=j.steam[app]; if(!g) continue; had('s'+app); let ch=0;
    if(min>(g.playtimeMin||0)){ g.playtimeMin=min; ch=1; } if(last>(g.lastPlayed||0)){ g.lastPlayed=last; ch=1; } if(ch) firstSeen(g,was['s'+app]||last<Date.now()/1000-3e6,lastDay(g)); out.hours+=ch; }
  return out;
}
const playName=(S,id)=>id[0]==='='?id.slice(1):(S.games[id]||{}).name||'';
/* {day: [{id, n, m}]}, the longest first, for the days from one on */
function playedFrom(S,from){
  const out={}, put=(d,id,m)=>{ const n=playName(S,id); if(!n) return; const L=out[d]=out[d]||[]; if(!L.some(x=>x.id===id)) L.push({id,n,m}); };
  for(const d in S.days||{}) if(d>=from) for(const id in S.days[d]) put(d,id,S.days[d][id]);
  for(const id in S.games){ const d=lastDay(S.games[id]); if(d&&d>=from) put(d,id,0); }
  for(const d in out) out[d].sort((a,b)=>b.m-a.m||a.n.localeCompare(b.n));
  return out;
}
/* the one to say on Today: what was played last, in the past two weeks; else one of Need to play/finish and Next, another each day */
function doorOf(S,today){
  const ids=Object.keys(S.games), days=playedFrom(S,dayAgo(60)), D={v:1,n:ids.length,days,by:{}}, face=id=>({id,n:S.games[id].name,app:appOf(S.games[id])});
  const last=Object.keys(days).sort().reverse().find(d=>d>=dayAgo(14)&&days[d].some(x=>S.games[x.id])), hit=last&&days[last].find(x=>S.games[x.id]);
  if(hit){ let m=0; for(const d in days) if(d>dayAgo(7)) for(const x of days[d]) if(x.id===hit.id) m+=x.m; D.now=Object.assign(face(hit.id),{d:last,m}); }
  const has=t=>ids.filter(id=>(S.games[id].tags||[]).includes(t)&&!(hit&&hit.id===id)).sort(), pool=[...has('needfinish'),...has('next')];
  if(pool.length) D.next=face(pool[Math.floor(Date.parse(today+'T12:00:00Z')/864e5)%pool.length]);
  for(const id of ids){ const b=S.games[id].book; if(b&&b.id) (D.by[b.id]=D.by[b.id]||[]).push({id,n:S.games[id].name,en:b.en||''}); }
  if(typeof kindsOf==='function') D.un=dayMix(ids.filter(id=>notOpened(S,id)&&kindsOf(S.games[id]).length&&!hasTag(S.games[id],NOTME)),today).slice(0,500).map(id=>[id,S.games[id].name,appOf(S.games[id]),S.games[id].k]);
  return D;
}
let doorWas='';
function doorPut(){ try{ const t=JSON.stringify(doorOf(S,dayKey(new Date()))); if(t!==doorWas){ localStorage.setItem('gsDoor',t); doorWas=t; } }catch(e){} }
/* the PC watch's file, by My Shelf's own way into Drive; ask: a press, so Google's window may open */
const Played={busy:false,at:0,
  there:()=>{ try{ return !!(window.__inShelf&&parent.addonPlayed); }catch(e){ return false; } },
  async look(ask){ if(this.busy||!this.there()||(!ask&&Date.now()-this.at<1800000)) return null; this.busy=true;
    try{ const j=await parent.addonPlayed(ask); if(!j) return null; this.at=Date.now();
      if(!ask&&!Cloud.free()) { this.at=0; return null; }
      const r=takePlayed(S,j); if(r&&(r.days||r.hours)){ save(); if(tab==='lib') render(); } return r; }
    finally{ this.busy=false; } }
};
