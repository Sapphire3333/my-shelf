/* A STREET THAT YOUR PLAYING BUILDS (index.html). Every game ever opened is a house: its colour is its cover's own, its
   kind of roof and windows come from its name, and the hours played in it make it higher (storeys: one at the first
   minute, two at an hour, a tower of fourteen past a hundred and fifty). A finished game flies a flag, one played in the
   last week has smoke from its chimney and its lights on. Nothing here is pressed to build it, and nothing is kept of it
   but what this device has shown before (gsStreet: storeys by id), so that what grew since can be said and shown.
   ORDER: those whose first day is known stand at the right end in that order, the rest as their ids fall (streetOrder):
   the same on every device, and nothing ever changes places, so a tower is found where it was.
   DRAWING: one canvas as wide as the window stays in place while the box under it scrolls; only the houses in sight are
   drawn (Street.draw). COLOUR: read off the smallest cover once it is in sight, kept in gsHue on this device; till then
   the name's own colour (hueOf). The sky is the hour's. */
const storeysOf=g=>{ const h=(g.playtimeMin||0)/60; return h<1?1:Math.min(14,1+Math.floor(Math.sqrt(h)*1.05)); };
const hash=s=>{ let n=2166136261; for(const c of String(s)) n=Math.imul(n^c.charCodeAt(0),16777619)>>>0; return n; };
const streetOrder=S=>Object.keys(S.games).filter(id=>opened(S.games[id],id)).sort((a,b)=>(S.games[a].firstAt||'').localeCompare(S.games[b].firstAt||'')||hash(a)-hash(b));
const Street={cv:null,box:null,L:[],X:[],W:0,raf:0,grew:{},hue:null,wait:new Set(),
  lay(S){ const day=dayAgo(7), D=lastDays(S); let x=26; this.L=streetOrder(S).map(id=>{ const g=S.games[id], n=hash(id), st=storeysOf(g), w=30+(n%5)*4+(st>7?6:0), o={id,g,n,st,w,x,fl:hasTag(g,'finished'),up:D[id]>=day}; x+=w+4+((n>>>5)%4?0:12+(n>>>9)%10); return o; }); this.W=x+26; },
  hues(){ if(!this.hue) try{ this.hue=JSON.parse(localStorage.getItem('gsHue')||'{}'); }catch(e){ this.hue={}; } return this.hue; },
  /* [h,s,l] of a cover: the strongest of its colours, not their mud */
  ask(o){ const a=appOf(o.g), H=this.hues(); if(!a||H[a]||this.wait.has(a)||this.wait.size>5) return; this.wait.add(a); const i=new Image(); i.crossOrigin='anonymous';
    const end=v=>{ H[a]=v; this.wait.delete(a); clearTimeout(this.keep); this.keep=setTimeout(()=>{ try{ localStorage.setItem('gsHue',JSON.stringify(H)); }catch(e){} },1500); this.soon(); };
    i.onload=()=>{ try{ const c=document.createElement('canvas'); c.width=16; c.height=6; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(i,0,0,16,6); end(colourOf(x.getImageData(0,0,16,6).data)); }catch(e){ end(0); } }; i.onerror=()=>end(0); i.src=artUrl(o.g,'capsule_sm_120'); },
  col(o){ const a=appOf(o.g), v=a&&this.hues()[a]; return v||[hueOf(o.g),38,48]; },
  soon(){ if(!this.raf) this.raf=requestAnimationFrame(()=>{ this.raf=0; this.draw(); }); },
  draw(){ const c=this.cv, b=this.box; if(!c||!b||!b.isConnected) return; const w=b.clientWidth, h=b.clientHeight, k=Math.min(2,devicePixelRatio||1); if(!w) return; if(c.width!==Math.round(w*k)||c.height!==Math.round(h*k)){ c.width=Math.round(w*k); c.height=Math.round(h*k); c.style.width=w+'px'; c.style.height=h+'px'; }
    const x=c.getContext('2d'); x.setTransform(k,0,0,k,0,0); streetDraw(x,this,b.scrollLeft,w,h,new Date().getHours()); },
  at(px){ const x=px+this.box.scrollLeft; return this.L.find(o=>x>=o.x-2&&x<=o.x+o.w+2)||null; }
};
function colourOf(d){ const B={}; for(let i=0;i<d.length;i+=4){ const r=d[i]/255,g=d[i+1]/255,b=d[i+2]/255,M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,c=M-m; if(c<.08) continue; const s=c/(1-Math.abs(2*l-1)||1); let h=M===r?((g-b)/c+6)%6:M===g?(b-r)/c+2:(r-g)/c+4; h=Math.round(h*60)%360; const q=Math.floor(h/24), e=B[q]=B[q]||[0,0,0]; const v=c*(1-Math.abs(l-.5)); e[0]+=v; e[1]+=h*v; e[2]+=s*v; }
  const e=Object.values(B).sort((a,b)=>b[0]-a[0])[0]; return e?[Math.round(e[1]/e[0]),Math.round(28+34*Math.min(1,e[2]/e[0])),48]:[30,7,55]; }
/* hour: 0 to 23. Night from nine to six, a low sun at both ends of the day */
const skyOf=h=>h>=21||h<6?['#16203f','#3a3a66','#f2e6a8',1]:h<9?['#f7c99a','#cfe3ee','#fff1c2',.25]:h<17?['#9fd0ec','#e3f2f5','#fff7d0',0]:h<21&&h>=19?['#4b4a86','#f0986b','#ffd58a',.8]:['#8fbfe0','#f6dcae','#ffe9a6',.2];
function streetDraw(x,Z,sx,w,h,hour){
  const [s1,s2,sun,dark]=skyOf(hour), base=h-22, unit=Math.min(11,(h-62)/15), g=x.createLinearGradient(0,0,0,base); g.addColorStop(0,s1); g.addColorStop(1,s2); x.fillStyle=g; x.fillRect(0,0,w,h);
  x.fillStyle=sun; x.beginPath(); x.arc(w*.82,30,11,0,7); x.fill(); if(dark===1){ x.fillStyle=s1; x.beginPath(); x.arc(w*.82-5,27,9.5,0,7); x.fill(); x.fillStyle='#fff'; for(let i=0;i<34;i++){ const n=hash('star'+i); x.globalAlpha=.25+(n%60)/100; x.fillRect((n%997)/997*w,(n>>>10)%997/997*(base*.55),1.4,1.4); } x.globalAlpha=1; }
  /* far roofs, slower than the street */
  for(const [f,c,a] of [[.25,dark>.5?'#2a2c52':'#b9cbd6',34],[.5,dark>.5?'#232443':'#9db5bd',20]]){ x.fillStyle=c; for(let i=Math.floor(sx*f/34)-1;i<(sx*f+w)/34+1;i++){ const n=hash('far'+f+i), t=a+(n%30), X=i*34-sx*f; x.fillRect(X,base-t,30,t); x.beginPath(); x.moveTo(X-1,base-t); x.lineTo(X+15,base-t-9); x.lineTo(X+31,base-t); x.fill(); } }
  x.fillStyle=dark>.5?'#3b3f3a':'#8a9a72'; x.fillRect(0,base,w,h-base); x.fillStyle=dark>.5?'#55524c':'#cfc4b0'; x.fillRect(0,base+4,w,8); x.fillStyle=dark>.5?'#6a665d':'#b3a892'; for(let i=-(sx%22);i<w;i+=22) x.fillRect(i,base+4,1,8);
  for(const o of Z.L){ const X=o.x-sx; if(X>w+20) break; if(X+o.w<-20) continue; Z.ask(o); houseDraw(x,Z.col(o),o,X,base,unit,dark); if(Z.grew[o.id]){ x.font='700 12px system-ui,sans-serif'; x.textAlign='center'; const t=Z.grew[o.id]===99?'New':'+'+Z.grew[o.id], y=base-o.st*unit-30; x.fillStyle='#b3263a'; const q=x.measureText(t).width+12; x.beginPath(); x.roundRect(X+o.w/2-q/2,y-12,q,17,8); x.fill(); x.fillStyle='#fff'; x.fillText(t,X+o.w/2,y+1); } }
  for(let i=Math.floor(sx/150);i<(sx+w)/150+1;i++){ const X=i*150+96+hash('lamp'+i)%18-sx; x.fillStyle=dark>.5?'#1d1d24':'#4a4f4c'; x.fillRect(X,base-20,2,24); x.fillStyle=dark>.5?'#ffe28a':'#f4efdf'; x.beginPath(); x.arc(X+1,base-22,3.4,0,7); x.fill(); if(dark>.5){ x.globalAlpha=.16; x.beginPath(); x.arc(X+1,base-20,17,0,7); x.fill(); x.globalAlpha=1; } }
}
function houseDraw(x,c,o,X,base,unit,dark){
  const H=o.st*unit, y=base-H, w=o.w, n=o.n, [hu,sa,li]=c, L=li-(dark>.5?17:0), F=(d,s)=>`hsl(${hu} ${Math.max(0,sa+(s||0))}% ${Math.max(8,Math.min(92,L+d))}%)`, kind=(n>>>3)%5;
  const g=x.createLinearGradient(X,0,X+w,0); g.addColorStop(0,F(8)); g.addColorStop(1,F(-7)); x.fillStyle=g; x.fillRect(X,y,w,H); x.fillStyle=F(-15); x.fillRect(X+w-3,y,3,H); x.fillStyle=F(-20); x.fillRect(X,base-3,w,3);
  /* the roof, by its name: gable, flat with an edge, round, stepped, a point on a tower */
  x.fillStyle=F(-20,4); const m=X+w/2; let top=y; x.beginPath();
  if(o.st>8||kind===4){ top=y-(o.st>8?20:13); x.moveTo(X-1,y); x.lineTo(m,top); x.lineTo(X+w+1,y); }
  else if(kind===0){ top=y-10; x.moveTo(X-3,y); x.lineTo(m,top); x.lineTo(X+w+3,y); }
  else if(kind===1){ top=y-4; x.rect(X-2,top,w+4,4); }
  else if(kind===2){ top=y-10; x.ellipse(m,y,w/2+1,10,0,Math.PI,0); }
  else{ top=y-9; x.rect(X+w*.12,y-4,w*.76,4); x.rect(X+w*.28,y-9,w*.44,5); }
  x.fill();
  if(o.up&&kind!==2){ x.fillStyle=F(-26); x.fillRect(X+w*.72,y-13,4,11); x.fillStyle=dark>.5?'#c9c9d855':'#ffffffa8'; for(let i=0;i<3;i++){ x.beginPath(); x.arc(X+w*.72+3+i*3.5,y-18-i*7,2.6+i*1.3,0,7); x.fill(); } }
  /* windows, a row a storey; lit where it is dark and somebody is home */
  const cols=w>40?4:3, gap=w/(cols+.35), ww=Math.min(5.4,gap*.56), wh=unit*.5; for(let r=0;r<o.st;r++) for(let q=0;q<cols;q++){ if(!r&&q===Math.floor(cols/2)) continue; const lit=(o.up?((n>>>(r+q))&3)!==0:((n>>>(r*2+q))&7)===1); x.fillStyle=dark>.5?(lit?'#ffe08a':F(-24)):(o.up&&lit?'#fff4cf':F(26,-14)); const a=X+gap*(q+.42), b=base-(r+.78)*unit; if(kind===2){ x.beginPath(); x.roundRect(a,b,ww,wh,[2.6,2.6,0,0]); x.fill(); }else x.fillRect(a,b,ww,wh); }
  const dx=X+gap*(Math.floor(cols/2)+.42)-.6; x.fillStyle=F(-28); x.beginPath(); x.roundRect(dx,base-unit*.82,ww+1.6,unit*.82,[3,3,0,0]); x.fill(); x.fillStyle='#e7c25a'; x.fillRect(dx+ww,base-unit*.4,1.2,1.2);
  if(o.fl){ x.strokeStyle=dark>.5?'#e8e4da':'#4a4038'; x.lineWidth=1.3; x.beginPath(); x.moveTo(m,top); x.lineTo(m,top-15); x.stroke(); x.fillStyle='#d3213d'; x.beginPath(); x.moveTo(m,top-15); x.lineTo(m+12,top-11.5); x.lineTo(m,top-8); x.fill(); }
}
/* what grew since this device last showed it: {id: storeys more, 99 a new house}; the first time nothing is said */
function streetGrew(S,L){
  let was=null; try{ was=JSON.parse(localStorage.getItem('gsStreet')||'null'); }catch(e){} const now={}, out={}; L.forEach(o=>{ now[o.id]=o.st; if(was){ if(!(o.id in was)) out[o.id]=99; else if(o.st>was[o.id]) out[o.id]=o.st-was[o.id]; } });
  if(Object.keys(out).length>12) for(const k in out) delete out[k]; try{ localStorage.setItem('gsStreet',JSON.stringify(now)); }catch(e){} return out;
}
const streetHtml=()=>{ const n=Object.keys(S.games).filter(id=>opened(S.games[id],id)).length; return n?'<section class="t-sec st-sec"><div class="t-head"><h2>Your street <small>'+n+(n===1?' house':' houses')+'</small></h2><span class="st-go"><button type="button" class="linkb" data-st="last">Played last</button><button type="button" class="linkb" data-st="tall">Tallest</button></span></div><div class="st-box" id="st-box" tabindex="0" role="group" aria-label="Your street: every game you opened is a house"><canvas id="st-cv"></canvas><div id="st-in"></div></div><div class="hint st-say" id="st-say"></div></section>':''; };
let streetX=-1;
function streetWire(){
  const b=document.getElementById('st-box'); if(!b) return; const Z=Street, say=document.getElementById('st-say'); Z.box=b; Z.cv=document.getElementById('st-cv'); Z.lay(S); document.getElementById('st-in').style.width=Z.W+'px';
  const g=streetGrew(S,Z.L); if(Object.keys(g).length) Z.grew=g; const K=Object.keys(Z.grew).filter(id=>S.games[id]);
  const tell=o=>o.g.name+' · '+(o.g.playtimeMin?hoursOf(o.g)+' hours, ':'')+o.st+(o.st===1?' storey':' storeys'), word=K.length?'Since you last looked: '+K.slice(0,3).map(id=>S.games[id].name+(Z.grew[id]===99?', a new house':' +'+Z.grew[id])).join('; ')+(K.length>3?', and '+(K.length-3)+' more':'')+'.':'Every game you opened is a house, and the hours you play make it higher. Press one.'; say.textContent=word;
  const mid=o=>{ if(o) b.scrollLeft=o.x+o.w/2-b.clientWidth/2; }, D=lastDays(S), last=Z.L.slice().sort((a,c)=>(D[c.id]||'').localeCompare(D[a.id]||''))[0], tall=Z.L.slice().sort((a,c)=>(c.g.playtimeMin||0)-(a.g.playtimeMin||0));
  if(streetX>=0) b.scrollLeft=streetX; else mid(K.length?Z.L.find(o=>o.id===K[0]):last); let t=0;
  b.onscroll=()=>{ streetX=b.scrollLeft; Z.draw(); };
  b.onclick=e=>{ const o=Z.at(e.clientX-b.getBoundingClientRect().left); if(o) openEditor(o.id); }; b.onpointermove=e=>{ if(e.pointerType==='touch') return; const o=Z.at(e.clientX-b.getBoundingClientRect().left); b.style.cursor=o?'pointer':''; say.textContent=o?tell(o):word; }; b.onpointerleave=()=>{ say.textContent=word; };
  b.onwheel=e=>{ if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&e.shiftKey){ b.scrollLeft+=e.deltaY; e.preventDefault(); } };
  document.querySelectorAll('[data-st]').forEach(q=>q.onclick=()=>{ const o=q.dataset.st==='last'?last:tall[t++%Math.min(8,tall.length)]; mid(o); if(o) say.textContent=tell(o); });
  Z.draw();
}
window.addEventListener('resize',()=>Street.soon());
