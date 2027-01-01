/* WHAT KIND OF GAME EACH ONE IS (index.html). Steam's shop has a card of two kilobytes for a game, the one it shows under
   the mouse, with the words its players gave it; KindHunt asks for one card after another through My Shelf's door, at
   KIND_GAP, and goes on the next time Game Shelf is open until all are asked. A game keeps only our own short words for
   them: g.k = "story,cosy,two", "-" when Steam has none, and g.y, the year it came out. Saved forty at a time, since every
   save goes to the cloud whole. KINDS: [the word, what it is called at Steam]; the first SIX are the presses under Three
   for tonight, and every key that GAME_AIR in My Shelf's index.html also has ties a game to a book with the same air. */
const KINDS={story:['Story',/Story Rich|Choices Matter|Visual Novel|Interactive Fiction|Narrat|Walking Sim|Multiple Endings/i],build:['Building',/Building|Sandbox|City Builder|Colony Sim|Craft|Automation|Management/i],
  puzzle:['Puzzle',/Puzzle|Hidden Object|Point & Click|Logic|Escape Room/i],scary:['Scary',/Horror|Zombie|Jump Scare/i],cosy:['Cosy',/Cozy|Relaxing|Wholesome|Farming|Life Sim|Cute/i],two:['With someone',/Co-?op|Multiplayer|Split Screen|PvP|MMO/i],
  explore:['Exploring',/Exploration|Open World|Metroidvania/i],fight:['Action',/^Action|Hack and Slash|Fighting|Beat.?.?em|Souls|FPS|Shoot/i],tactic:['Strategy',/Strategy|Tactic|Tower Defen|Card/i],role:['Role-playing',/RPG/i],race:['Racing and sport',/Racing|Driving|Sports|Football/i],jump:['Jumping',/Platformer|Parkour|Runner/i],
  survive:['Survival',/Surviv|Post-apoc/i],fantasy:['Fantasy',/Fantasy|Magic|Dragon/i],scifi:['Sci-fi',/Sci-fi|Space|Cyberpunk|Robot|Alien|Futuristic/i],mystery:['Mystery',/Mystery|Detective|Investigation|Noir|Crime|Thriller/i],history:['History',/Histor|Medieval|World War|Western/i],
  romance:['Romance',/Romance|Dating/i],funny:['Funny',/Funny|Comedy|Humor|Parody|Memes/i],vamp:['Vampires and wolves',/Vampire|Werewol/i],sea:['The sea',/Pirate|Naval|Underwater|Sailing|Fishing/i],myth:['Myth',/Mytholog|Lovecraft|Gothic|Demon|Supernatural/i]};
const SIX=['story','build','puzzle','scary','cosy','two'], KIND_GAP=650;
const kindsIn=words=>Object.keys(KINDS).filter(k=>words.some(w=>KINDS[k][1].test(w))).join()||'-';
const kindsOf=g=>g.k&&g.k!=='-'?g.k.split(',').filter(k=>KINDS[k]):[];
let libKinds=new Set();
const kindOk=id=>!libKinds.size||[...libKinds].every(k=>kindsOf(S.games[id]).includes(k));
const cardRead=t=>{ const d=new DOMParser().parseFromString(t,'text/html'), y=(d.querySelector('.hover_release')||{textContent:''}).textContent.match(/\b(19|20)\d\d\b/); return {words:[...d.querySelectorAll('.app_tag')].map(e=>e.textContent.trim()).filter(Boolean),y:y?+y[0]:0}; };
const kindless=()=>Object.keys(S.games).filter(id=>appOf(S.games[id])&&!S.games[id].k);
const KindHunt={on:false,n:0,stop:false,why:'',
  want:v=>{ try{ if(v===undefined) return localStorage.getItem('gsKinds')==='1'; v?localStorage.setItem('gsKinds','1'):localStorage.removeItem('gsKinds'); }catch(e){} return false; },
  async go(tell){ if(this.on||!Steam.there()) return; Object.assign(this,{on:true,n:0,stop:false,why:''}); let since=0;
    /* those most likely to be looked at first: in a pile, then opened, then the rest */
    const L=kindless().sort((a,b)=>((S.games[b].tags||[]).length-(S.games[a].tags||[]).length)||(opened(S.games[b],b)-opened(S.games[a],a)));
    try{ for(const id of L){ if(this.stop) break; const g=S.games[id]; if(!g||g.k) continue;
        const c=cardRead(await Steam.ask('https://store.steampowered.com/apphoverpublic/'+appOf(g)+'?l=english')), now=S.games[id]; if(now){ now.k=kindsIn(c.words); if(c.y) now.y=c.y; }
        this.n++; if(++since>=40){ since=0; save(); } tell&&tell(); await new Promise(r=>setTimeout(r,KIND_GAP)); }
    }catch(e){ this.why=e.message; }
    finally{ this.on=false; if(since) save(); if(!kindless().length) this.want(false); tell&&tell(); } }
};
const kindLine=()=>{ const n=kindless().length; return KindHunt.on?'Asking Steam what each game is: '+n+' to go. It goes on while Game Shelf is open.':KindHunt.why?'Steam stopped answering ('+KindHunt.why+'). '+n+' to go.':n+' games have no kind yet. Steam knows them: about '+Math.max(1,Math.round(n*1.1/60))+' minutes, while Game Shelf is open.'; };
/* the presses: the six, and any other that is chosen; more: all of them, under Filter */
function kindPills(more){ const n={}; for(const id in S.games) for(const k of kindsOf(S.games[id])) n[k]=(n[k]||0)+1; const L=(more?Object.keys(KINDS):[...SIX,...[...libKinds].filter(k=>!SIX.includes(k))]).filter(k=>n[k]||libKinds.has(k));
  return L.length?'<div class="tag-toggles k-pills">'+L.map(k=>'<button type="button" data-kind="'+k+'" aria-pressed="'+libKinds.has(k)+'" class="'+(libKinds.has(k)?'on-next':'')+'">'+KINDS[k][0]+(more?' <small>'+n[k]+'</small>':'')+'</button>').join('')+'</div>':''; }
const kindAsk=()=>Steam.there()&&kindless().length?'<div class="k-ask"><span id="k-line">'+esc(kindLine())+'</span> <button type="button" class="linkb" data-hunt="'+(KindHunt.on?0:1)+'">'+(KindHunt.on?'Stop':'Ask Steam')+'</button></div>':'';
function kindWire(box){ box.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{ const k=b.dataset.kind; libKinds.has(k)?libKinds.delete(k):libKinds.add(k); wallN=PAGE; renderLibrary(); });
  box.querySelectorAll('[data-hunt]').forEach(b=>b.onclick=()=>{ if(KindHunt.on){ KindHunt.stop=true; KindHunt.want(false); b.textContent='…'; return; } KindHunt.want(true); huntGo(); renderLibrary(); }); }
function huntGo(){ KindHunt.go(()=>{ const e=document.getElementById('k-line'); if(e) e.textContent=kindLine(); if(!KindHunt.on&&tab==='lib'&&!Sift.on&&!modalRoot.firstChild) renderLibrary(); }); }
/* on a game's page: its kinds, and three books of yours with the same air (My Shelf looks: addonAlike) */
const kindsHtml=id=>{ const g=S.games[id], K=kindsOf(g).map(k=>KINDS[k][0]); return K.length||g.y?'<div class="p-kinds">'+esc([...K,g.y?'out in '+g.y:''].filter(Boolean).join(' · '))+'</div>':''; };
const alikeRoad=()=>{ try{ return window.__inShelf&&parent.addonAlike||null; }catch(e){ return null; } };
const alikeHtml=id=>kindsOf(S.games[id]).length&&alikeRoad()?'<section id="p-alike" hidden><small class="lab">Books of yours with the same air</small><div class="p-books"></div></section>':'';
function alikeWire(id,to,mine){
  const box=document.getElementById('p-alike'); if(!box) return; const K=bookRoad();
  setTimeout(async()=>{ let L=[]; try{ L=alikeRoad()(kindsOf(S.games[id]),id); }catch(e){} if(!mine()||!L.length) return;
    box.querySelector('.p-books').innerHTML=L.map((b,i)=>'<button type="button" data-b="'+i+'"><span class="p-cov"><i>'+esc(b.title)+'</i></span><b>'+esc(b.title)+'</b><small>'+esc(b.words.map(k=>KINDS[k][0]).join(', '))+'</small></button>').join(''); box.hidden=false;
    box.querySelectorAll('[data-b]').forEach(e=>{ const b=L[+e.dataset.b]; e.onclick=()=>K&&K.openBook(b.id,b.en||''); });
    if(K&&K.cover) for(let i=0;i<L.length;i++){ let u=''; try{ u=await K.cover(L[i].id,L[i].en||''); }catch(e){} if(!mine()) return; if(u){ const m=document.createElement('img'); m.src=u; m.alt=''; m.onerror=()=>m.remove(); box.querySelectorAll('.p-cov')[i].appendChild(m); } } },30);
}
