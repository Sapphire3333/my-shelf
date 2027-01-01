/* STEAM AT A PRESS, AND THE COVERS (index.html). No page may read Steam itself, so the asking goes through My Shelf
   (parent.addonSteam): the door in its cloud, the one that fetches recipes for Cooking, which hands on a page or a piece
   of XML and nothing else; every address here asks Steam for one of the two (format=xml, and the name search as a page).
   THE KEY is the reader's own, free at Steam, and lies on this device only: the row "steam" in this page's own store,
   which neither the cloud's row nor the backup takes along.
   A GAME'S NUMBER is its appid. One that is not from Steam's own list can have "art" instead: the number of the same
   game in Steam's shop, for its picture and its page there. 0 means looked for and not found, and never asked again by
   itself. It says nothing of who owns it where: source does. */
const Steam={has:null,
  there:()=>{ try{ return !!(window.__inShelf&&parent.addonSteam); }catch(e){ return false; } },
  async load(){ try{ this.has=JSON.parse(await store.get('steam')||'null'); }catch(e){} },
  async keep(v){ this.has=v; await store.put('steam',v?JSON.stringify(v):null); },
  async ask(u){
    if(!this.there()) throw new Error('Steam is asked through My Shelf: open Game Shelf inside it');
    const j=await parent.addonSteam(u);
    if(!j.ok){ const e=new Error(j.status===401||j.status===403?'Steam does not take that key':j.status===429?'Steam asks for a pause: try again in a few minutes':'Steam did not answer ('+(j.status||j.why||'no reason given')+')'); e.status=j.status; throw e; }
    return j.html||'';
  },
  /* a number of 17 figures, or the address of a profile, with its number or its name in it */
  who(t){ t=String(t||'').trim(); const n=(t.match(/(?:^|\/)(7656\d{13})(?:\/|$|\?)/)||[])[1]; if(n) return {id:n};
    const v=(t.match(/steamcommunity\.com\/id\/([\w-]+)/i)||t.match(/^([\w-]{2,32})$/)||[])[1]; return v?{name:v}:null; },
  async idOf(key,w){ if(w.id) return w.id;
    const t=await this.ask('https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?format=xml&key='+encodeURIComponent(key)+'&vanityurl='+encodeURIComponent(w.name)), id=(t.match(/<steamid>(\d{17})<\/steamid>/)||[])[1];
    if(!id) throw new Error('Steam knows no profile called '+w.name); return id; },
  /* its list as it comes, whatever its rows are called: each is what stands round an appid */
  rows(xml){ const d=new DOMParser().parseFromString(String(xml).trim(),'text/xml');
    if(d.querySelector('parsererror')) throw new Error('Steam’s list came only in part. Try again in a moment');
    return [...d.querySelectorAll('appid')].map(a=>{ const o={}; for(const e of a.parentElement.children) o[e.tagName]=e.textContent; return o; }); },
  async owned(){ const h=this.has, t=await this.ask('https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?format=xml&include_appinfo=1&key='+encodeURIComponent(h.key)+'&steamid='+h.id), L=this.rows(t);
    if(!L.length) throw new Error('Steam shows no games for that profile. In Steam: your profile → Edit profile → Privacy settings → Game details: Public');
    return L; },
  /* a game's own page in the shop: its one line, its kinds as the players named them, whether two can play. Kept while the page is open */
  seen:{}, about(app){ return this.seen[app]||(this.seen[app]=this.ask('https://store.steampowered.com/app/'+app+'/?l=english').then(t=>this.read(t)).catch(e=>{ delete this.seen[app]; throw e; })); },
  read(t){ const d=new DOMParser().parseFromString(t,'text/html'), m=d.querySelector('meta[name="Description"],meta[name="description"]'), line=m?m.getAttribute('content').trim():'';
    const og=d.querySelector('meta[property="og:image"]'), u=og?og.getAttribute('content'):'';
    return {pic:/^https:\/\/[\w.]+steamstatic\.com\//.test(u)?u:'', line:/^Steam is the ultimate/.test(line)?'':line, kinds:[...d.querySelectorAll('.app_tag')].map(e=>e.textContent.trim()).filter(x=>x&&x!=='+').slice(0,12), two:/Co-op|Shared\/Split Screen|PvP|Multi-player/.test([...d.querySelectorAll('.label')].map(e=>e.textContent).join('|'))}; },
  /* the shop's own search by name: [{app, name, pic}] */
  async find(name){ const t=await this.ask('https://store.steampowered.com/search/suggest?f=games&cc=LV&l=english&realm=1&term='+encodeURIComponent(name)), d=new DOMParser().parseFromString(t,'text/html');
    return [...d.querySelectorAll('a[data-ds-appid]')].map(a=>({app:+String(a.dataset.dsAppid).split(',')[0],name:((a.querySelector('.match_name')||{}).textContent||'').trim(),pic:(a.querySelector('img')||{}).src||''})).filter(x=>x.app&&x.name); }
};
/* Steam's list laid over the shelf: hours and the last day played are Steam's, tags, stars and notes are never touched.
   A Steam game typed in by name alone gives way to the one with its number and hands over what it held */
function takeSteam(S,list){
  const out={added:[],more:0,all:0}, loose={};
  for(const id in S.games){ const g=S.games[id]; if(g.source==='steam'&&!g.appid) loose[norm(g.name)]=id; }
  for(const it of list){
    const app=+it.appid, name=String(it.name||'').trim(); if(!app||!name) continue; out.all++;
    const id=gameId('steam',app,name), min=+it.playtime_forever||0, last=+it.rtime_last_played||0; let g=S.games[id];
    if(!g){ const was=loose[norm(name)]; g=S.games[id]=Object.assign({tags:[]},was&&S.games[was],{name,source:'steam',appid:app,playtimeMin:min}); delete g.art;
      if(was) delete S.games[was]; else out.added.push(name); }
    else if(min>(g.playtimeMin||0)) out.more++;
    const had=!!(g.playtimeMin||g.lastPlayed)||last<Date.now()/1000-3e6;   /* hours that only now come to light are not a first day */
    if(min) g.playtimeMin=min;
    if(last){ g.lastPlayed=last; firstSeen(g,had,lastDay(g)); }
    if(it.img_icon_url) g.icon=it.img_icon_url;
  }
  return out;
}
/* ---- covers ---- */
const appOf=g=>g.appid||g.art||0;
/* g.pic: a newer game's picture, which has no address that can be worked out (picMiss in wall.js asks the shop once) */
const artUrl=(g,f)=>g.pic&&f!=='library_600x900'?g.pic:appOf(g)?'https://cdn.cloudflare.steamstatic.com/steam/apps/'+appOf(g)+'/'+f+'.jpg':'';
const storeUrl=g=>'https://store.steampowered.com/app/'+appOf(g)+'/';
const artless=()=>Object.keys(S.games).filter(id=>{ const g=S.games[id]; return !g.appid&&g.art==null; });
/* one by one at a walking pace; only the very same name is taken unasked */
const ArtHunt={on:false,n:0,of:0,got:0,stop:false,
  /* off once Stop was pressed, till Find their pictures is */
  off:v=>{ try{ if(v===undefined) return localStorage.getItem('gsArts')==='0'; v?localStorage.setItem('gsArts','0'):localStorage.removeItem('gsArts'); }catch(e){} return false; },
  /* by itself, at the start: a game with no number had no cover till a button on the Import page was pressed, which nobody knew of */
  async auto(tell){ if(this.on||this.off()||!Steam.there()||!artless().length) return 0; try{ await this.go(tell||(()=>{})); }catch(e){} return this.got; },
  async go(tell){ if(this.on) return; const L=artless(); Object.assign(this,{on:true,n:0,of:L.length,got:0,stop:false});   /* saved twenty at a time: every save goes to the cloud whole */
    try{ for(const id of L){ if(this.stop) break; const g=S.games[id]; if(!g) continue; const n=norm(g.name);
        const hit=(await Steam.find(g.name)).find(x=>norm(x.name)===n);
        if(S.games[id]){ S.games[id].art=hit?hit.app:0; if(hit){ this.got++; if(typeof artShow==='function') artShow(id); } }
        this.n++; if(this.n%20===0) save(); tell(); await new Promise(r=>setTimeout(r,600)); }
    }finally{ this.on=false; save(); } }
};
