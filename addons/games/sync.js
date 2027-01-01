/* GAME SHELF ON EVERY DEVICE (index.html). One row, "gameShelf", in the table Diamond Painting already keeps in the
   add-ons' own Supabase: kv (k, v, ts), a row belonging to who is signed in, ts set by the server at every write.
   SIGN-IN: none of its own where Diamond Painting or Cooking is signed in on this device: gsSources reads theirs, and a
   token renewed here is written back where it was found, so neither is signed out by it. Its own (gsAuth) comes only
   from the two boxes in the Library.
   MEETING: gsMerge holds three copies together: what both last agreed on (base), this device's and the cloud's. What
   only one side changed is taken, game by game and box by box, so nothing here carries a time of its own and the shelf
   keeps the shape it was exported in. A game taken off on one side and changed on the other stays. With no base (the
   first meeting) nothing is taken away and the cloud's word holds where both have one.
   WRITING: only over the very ts that was read (ts=eq.), or the row is fetched and met again, so two devices at once
   never write over each other. Base and shelf are written in one go (store.both in index.html), and the backup leaves
   the base out (ADDONS, leave): a shelf out of a backup meets the cloud as for the first time. */
const GS_CLOUD={url:'https://shgnjmskkjnpuhojmmjs.supabase.co',anon:'sb_publishable_rbXu8ODnWogSifVsLD1oGQ_2iwimxOX',row:'gameShelf'};

/* ---- three copies into one ---- */
/* the same thing said in the same order, with nothing said about what is empty */
function gsSay(v){
  if(v===undefined||v===null||v==='') return 'null';
  if(Array.isArray(v)) return '['+v.map(gsSay).join()+']';
  if(typeof v==='object') return '{'+Object.keys(v).sort().filter(k=>gsSay(v[k])!=='null').map(k=>JSON.stringify(k)+':'+gsSay(v[k])).join()+'}';
  return JSON.stringify(v);
}
const gsSame=(a,b)=>gsSay(a)===gsSay(b);
function gsPick(b,m,t,first){
  if(gsSame(m,t)||gsSame(t,b)) return m;
  if(gsSame(m,b)) return t;
  return first?t:m;
}
function gsList(b,m,t){
  b=b||[]; m=m||[]; t=t||[];
  /* an order only one side has is that side's, or two devices hand the same tags to and fro for ever */
  if(gsSame(m,t)||gsSame(t,b)) return m;
  if(gsSame(m,b)) return t;
  return [...new Set([...t,...m])].filter(x=>!b.includes(x)||(m.includes(x)&&t.includes(x)));
}
function gsObj(b,m,t,first,how){
  b=b||{}; m=m||{}; t=t||{}; const out={};
  for(const k of new Set([...Object.keys(m),...Object.keys(t)])){
    const v=(how&&how[k]||gsPick)(b[k],m[k],t[k],first);
    if(v!==undefined) out[k]=v;
  }
  return out;
}
const GS_GAME={tags:(b,m,t,first)=>first&&(t||[]).length?[...t]:gsList(b,m,t),
  playtimeMin:(b,m,t,first)=>gsSame(m,t)||m==null||t==null?gsPick(b,m,t,first):Math.max(m,t)};
const gsMost=(b,m,t)=>m==null?t:t==null?m:Math.max(m,t);   /* a count that only grows */
GS_GAME.lastPlayed=gsMost;
const gsDay=(b,m,t)=>{ const o={}; for(const k of new Set([...Object.keys(m||{}),...Object.keys(t||{})])) o[k]=gsMost(0,(m||{})[k],(t||{})[k]); return o; };
const gsLater=(b,m,t)=>!m||!t?gsPick(b,m,t):((t.at||0)>(m.at||0)?t:m);
function gsMerge(base,mine,cloud){
  const first=!base, B=base||{}, out=gsObj(B,mine,cloud,first,{
    games:(b,m,t)=>{ b=b||{}; m=m||{}; t=t||{}; const g={};
      for(const id of new Set([...Object.keys(m),...Object.keys(t)])){
        if(m[id]&&t[id]) g[id]=gsObj(b[id],m[id],t[id],first,GS_GAME);
        else{ const x=m[id]||t[id]; if(!b[id]||!gsSame(x,b[id])) g[id]=x; }
      }
      return g; },
    days:(b,m,t)=>{ const o={}; for(const d of new Set([...Object.keys(m||{}),...Object.keys(t||{})])) o[d]=gsDay(0,(m||{})[d],(t||{})[d]); return Object.keys(o).length?o:undefined; },
    customTags:gsList, tagNotes:(b,m,t)=>gsObj(b,m,t,first), lastRecs:gsLater, lastAnalysis:gsLater});
  for(const id in out.games) out.games[id].tags=out.games[id].tags||[];
  return out;
}

/* ---- who is signed in ---- */
/* each: where it lies, read into {token, refresh, until, who}, and a renewed one written back in the same words */
const gsRead=k=>{ try{ return JSON.parse(localStorage.getItem(k)||'null')||null; }catch(e){ return null; } };
const gsPut=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
const gsOwnWay=k=>({get:()=>{ const a=gsRead(k); return a&&a.token?{token:a.token,refresh:a.refresh,until:a.expires||0,who:a.email||''}:null; },
  put:d=>{ const a=gsRead(k)||{}; gsPut(k,{token:d.access_token,refresh:d.refresh_token||a.refresh,email:(d.user&&d.user.email)||a.email||'',expires:Date.now()+(d.expires_in||3600)*1000}); }});
const gsSources=[
  Object.assign({id:'own',name:'its own sign-in'},gsOwnWay('gsAuth')),
  Object.assign({id:'dia',name:'Diamond Painting’s sign-in'},gsOwnWay('dpAuth')),
  {id:'cook',name:'Cooking’s sign-in',k:'sb-'+GS_CLOUD.url.slice(8).split('.')[0]+'-auth-token',
    get(){ const a=gsRead(this.k); return a&&a.access_token?{token:a.access_token,refresh:a.refresh_token,until:(a.expires_at||0)*1000,who:a.user&&a.user.email||''}:null; },
    put(d){ gsPut(this.k,Object.assign({},gsRead(this.k),d,{expires_at:d.expires_at||Math.floor(Date.now()/1000)+(d.expires_in||3600)})); }}];
async function gsAsk(path,body){
  const r=await fetch(GS_CLOUD.url+'/auth/v1/'+path,{method:'POST',headers:{apikey:GS_CLOUD.anon,'Content-Type':'application/json'},body:JSON.stringify(body)});
  let d={}; try{ d=await r.json(); }catch(e){}
  return {ok:r.ok&&!!d.access_token,code:r.status,d};
}
const gsDead={};   /* a sign-in the server refused, by its refresh word: not asked with again */
/* the first that stands, renewed when it has run out; null when there is none. No connection throws */
async function gsWho(renew){
  for(const s of gsSources){
    let a=s.get(); if(!a||gsDead[a.refresh]) continue;
    if(!renew&&a.until>Date.now()+30000) return Object.assign(a,{src:s});
    if(!a.refresh) continue;
    const r=await gsAsk('token?grant_type=refresh_token',{refresh_token:a.refresh});
    if(r.ok){ s.put(r.d); return Object.assign(s.get(),{src:s}); }
    const b=s.get(); if(b&&b.refresh!==a.refresh&&b.until>Date.now()+30000) return Object.assign(b,{src:s});   /* its own page renewed it meanwhile */
    if(r.code>=500||r.code===429) throw new Error('the cloud does not answer');
    gsDead[a.refresh]=1;
  }
  return null;
}
async function gsSignIn(email,pw){
  const r=await gsAsk('token?grant_type=password',{email,password:pw});
  if(!r.ok) return r.code===400?'That e-mail and password don’t go together.':(r.d.error_description||r.d.msg||'It could not sign in just now.');
  gsSources[0].put(r.d); return '';
}

/* ---- the round ---- */
/* state: '' not looked yet, 'off' stopped on this device, 'out' nobody signed in, 'busy', 'ok', 'err'. take(shelf) lays a
   met shelf in the page and is asked first, with free(), whether the page may change under the reader's hands */
const Cloud={state:'',at:0,who:'',by:'',why:'',base:null,
  on:()=>{ try{ return localStorage.getItem('gsSync')!=='off'; }catch(e){ return true; } },
  turn(v){ try{ v?localStorage.removeItem('gsSync'):localStorage.setItem('gsSync','off'); }catch(e){} this.state=v?'':'off'; this.paint(); if(v) this.round(); },
  get:()=>S, free:()=>true, take:()=>{}, keep:async()=>{}, paint:()=>{},
  async call(method,q,body){
    const ask=a=>fetch(GS_CLOUD.url+'/rest/v1/kv?'+q,{method,headers:{apikey:GS_CLOUD.anon,Authorization:'Bearer '+a.token,'Content-Type':'application/json',Prefer:'return=representation'},body:body?JSON.stringify(body):undefined});
    let a=await gsWho(); if(!a) throw new Error('out');
    let r=await ask(a); if(r.status===401){ a=await gsWho(true); if(!a) throw new Error('out'); r=await ask(a); }
    this.who=a.who; this.by=a.src.name;
    if(r.status===409) return null;
    if(!r.ok) throw new Error('the cloud answered '+r.status);
    return r.json();
  },
  running:null,again:false,
  round(){ if(this.running){ this.again=true; return this.running; }
    return this.running=this.one().finally(()=>{ this.running=null; if(this.again){ this.again=false; this.soon(1500); } }); },
  timer:0, soon(ms){ clearTimeout(this.timer); this.timer=setTimeout(()=>this.round(),ms==null?4000:ms); },
  async one(){
    if(!this.on()){ this.state='off'; this.paint(); return; }
    if(!this.free()){ this.soon(4000); return; }
    const was=this.state; if(was!=='ok'){ this.state='busy'; this.paint(); }
    try{
      const row='k=eq.'+GS_CLOUD.row;
      for(let go=0;go<5;go++){
        const top=(await this.call('GET',row+'&select=ts'))[0];
        if(this.base&&this.base.who!==this.who) this.base=null;
        let base=this.base&&JSON.parse(this.base.v), ts=top&&+top.ts;
        if(!top){ const snap=JSON.stringify(this.get());
          const w=await this.call('POST','select=ts',[{k:GS_CLOUD.row,v:snap}]); if(!w||!w[0]) continue;
          this.base={ts:+w[0].ts,v:snap,who:this.who}; await this.keep(); break; }
        let cloud=base;
        if(!this.base||this.base.ts!==ts){
          const got=(await this.call('GET',row+'&select=v,ts'))[0]; if(!got) continue;
          cloud=JSON.parse(got.v); ts=+got.ts;
          if(!this.free()){ this.state=was||'ok'; this.soon(4000); return; }
          const met=gsMerge(base,this.get(),cloud), moved=!gsSame(met,this.get());
          this.base={ts,v:got.v,who:this.who};
          if(moved) this.take(met);
          await this.keep();
        }
        const mine=this.get(); if(gsSame(mine,cloud)) break;
        const snap=JSON.stringify(mine), w=await this.call('PATCH',row+'&ts=eq.'+ts+'&select=ts',{v:snap});
        if(!w||!w[0]) continue;
        this.base={ts:+w[0].ts,v:snap,who:this.who}; await this.keep(); break;
      }
      this.state='ok'; this.at=Date.now(); this.why='';
    }catch(e){ const out=e&&e.message==='out'; this.state=out?'out':'err'; this.why=out?'':navigator.onLine===false?'no connection':String(e&&e.message||e); }
    this.paint();
  }
};
