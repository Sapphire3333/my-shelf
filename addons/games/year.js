/* A YEAR IN GAMES (index.html). Twelve bars, by hours or by how many games; a month pressed shows its games. It reads what
   is kept anyway: S.days (minutes a day), the last day Steam names for a game, finAt and firstAt (the day a game never
   opened before was first played: firstSeen, called wherever hours or days come in). For a year before the days were kept
   there is only each game's last day, so it opens on Games and says so. Nothing here is written down a second time. */
const Year={on:false,y:0,by:'',m:-1};
/* had: what the game was before the new hours or day were laid in */
function firstSeen(g,had,day){ if(g&&!g.firstAt&&!had&&day) g.firstAt=day; }
function yearOf(S,y){
  const pre=y+'-', M=Array.from({length:12},()=>({m:0,ids:{}})), put=(d,id,min)=>{ if(!S.games[id]&&id[0]!=='=') return; const k=M[+d.slice(5,7)-1]; if(!k) return; k.ids[id]=(k.ids[id]||0)+min; k.m+=min; };
  for(const d in S.days||{}) if(d.startsWith(pre)) for(const id in S.days[d]) put(d,id,S.days[d][id]);
  for(const id in S.games){ const d=lastDay(S.games[id]); if(d.startsWith(pre)&&!(M[+d.slice(5,7)-1].ids[id]>=0)) put(d,id,0); }
  const sum={}; M.forEach(k=>{ for(const id in k.ids) sum[id]=(sum[id]||0)+k.ids[id]; }); const ids=Object.keys(sum).filter(i=>S.games[i]).sort((a,b)=>sum[b]-sum[a]||a.localeCompare(b));
  return {months:M.map(k=>({m:k.m,ids:Object.keys(k.ids).sort((a,b)=>k.ids[b]-k.ids[a]||playName(S,a).localeCompare(playName(S,b))),of:k.ids})),played:Object.keys(sum).length,mins:M.reduce((a,k)=>a+k.m,0),top:ids[0]&&sum[ids[0]]?ids[0]:'',topM:ids[0]?sum[ids[0]]:0,
    fresh:Object.keys(S.games).filter(i=>(S.games[i].firstAt||'').startsWith(pre)),done:Object.keys(S.games).filter(i=>(S.games[i].finAt||'').startsWith(pre))};
}
const yearsOf=S=>{ const Y=new Set([new Date().getFullYear()]); for(const d in S.days||{}) Y.add(+d.slice(0,4)); for(const id in S.games){ const g=S.games[id], d=lastDay(g); if(d) Y.add(+d.slice(0,4)); if(g.finAt) Y.add(+g.finAt.slice(0,4)); } return [...Y].filter(y=>y>2000).sort((a,b)=>a-b); };
const hoursSay=m=>m<60?m+' min':(Math.round(m/6)/10).toFixed(1).replace(/\.0$/,'')+' h';
const monthName=(i,w)=>new Date(2026,i,15).toLocaleDateString([],{month:w||'long'});
function yearGo(y){ Object.assign(Year,{on:true,y:y||new Date().getFullYear(),by:'',m:-1}); yearDraw(); scrollTo(0,0); }
function yearDraw(){
  const Y=yearOf(S,Year.y), L=yearsOf(S), by=Year.by||(Y.mins?'h':'g'), val=k=>by==='h'?k.m:k.ids.length, top=Math.max(1,...Y.months.map(val)), i=L.indexOf(Year.y), big=Y.months.reduce((a,k,n)=>val(k)>val(Y.months[a])?n:a,0), at=Year.m>=0?Year.m:big, K=Y.months[at];
  document.body.classList.remove('whole');
  const num=(n,w)=>'<span><b>'+n+'</b>'+w+'</span>', few=L=>L.map(id=>S.games[id]?'<div>'+coverHtml(id,S.games[id])+'</div>':'').join('');
  view.innerHTML='<div class="panel yr"><div class="t-head"><button type="button" class="linkb" id="yr-x">‹ The library</button><div class="yr-nav"><button type="button" class="btn ghost sm" id="yr-a" aria-label="The year before"'+(i>0?'':' disabled')+'>‹</button><h2>'+Year.y+'</h2><button type="button" class="btn ghost sm" id="yr-b" aria-label="The year after"'+(i<L.length-1?'':' disabled')+'>›</button></div></div>'+
    (Y.played?'':'<div class="empty">Nothing is known of '+Year.y+' yet. It fills by itself as you play.</div>')+
    (Y.top?'<button type="button" class="yr-top" data-id="'+esc(Y.top)+'"><span class="m-head">'+tileFor(S.games[Y.top])+(appOf(S.games[Y.top])?'<img src="'+artUrl(S.games[Y.top],'header')+'" alt="" onerror="this.remove()">':'')+'</span><small>The game of the year</small><b>'+esc(S.games[Y.top].name)+'</b><small>'+hoursSay(Y.topM)+'</small></button>':'')+
    (Y.played?'<div class="sf-sum yr-n">'+(Y.mins?num(hoursSay(Y.mins),'played'):'')+num(Y.played,Y.played===1?'game':'games')+num(Y.fresh.length,'new to you')+num(Y.done.length,'finished')+'</div>'+
      '<div class="seg yr-by"><button type="button" data-by="h" class="'+(by==='h'?'on':'')+'"'+(Y.mins?'':' disabled')+'>Hours</button><button type="button" data-by="g" class="'+(by==='g'?'on':'')+'">Games</button></div>'+
      '<div class="yr-bars" role="group" aria-label="The months">'+Y.months.map((k,n)=>'<button type="button" data-m="'+n+'"'+(n===at?' aria-current="true"':'')+(val(k)?'':' disabled')+' aria-label="'+monthName(n)+': '+(by==='h'?hoursSay(k.m):k.ids.length+' games')+'"><i style="height:'+(val(k)?Math.max(4,Math.round(100*val(k)/top)):0)+'%"></i><small>'+monthName(n,'narrow')+'</small></button>').join('')+'</div>'+
      '<h3 class="yr-m">'+monthName(at)+': '+(K.m?hoursSay(K.m)+' in ':'')+K.ids.length+' game'+(K.ids.length===1?'':'s')+'</h3><div class="wall yr-w">'+K.ids.map(id=>S.games[id]?coverHtml(id,S.games[id]):'<span class="w-g named" style="--h:30"><span>'+esc(playName(S,id))+'</span></span>').join('')+'</div>'+
      (Y.done.length?'<h3 class="yr-m">Finished in '+Year.y+'</h3><div class="wall yr-w">'+Y.done.map(id=>coverHtml(id,S.games[id])).join('')+'</div>':'')+(Y.fresh.length?'<h3 class="yr-m">New to you</h3><div class="wall yr-w">'+Y.fresh.map(id=>coverHtml(id,S.games[id])).join('')+'</div>':'')+
      (Y.mins?'':'<div class="hint mt">For '+Year.y+' only the last day of each game is known, so its months hold fewer games than you played. Days and hours are kept since the end of 2026.</div>'):'')+'</div>';
  const on=(k,f)=>{ const e=document.getElementById(k); if(e) e.onclick=f; }, go=y=>{ Object.assign(Year,{y,by:'',m:-1}); yearDraw(); };
  on('yr-x',()=>{ Year.on=false; render(); }); on('yr-a',()=>go(L[i-1])); on('yr-b',()=>go(L[i+1]));
  view.querySelectorAll('[data-by]').forEach(b=>b.onclick=()=>{ Year.by=b.dataset.by; yearDraw(); }); view.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{ Year.m=+b.dataset.m; yearDraw(); const e=view.querySelector('[data-m="'+Year.m+'"]'); if(e) e.focus({preventScroll:true}); });
  view.querySelectorAll('button[data-id]').forEach(b=>b.onclick=()=>openEditor(b.dataset.id));
}
