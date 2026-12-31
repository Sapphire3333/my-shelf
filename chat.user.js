// ==UserScript==
// @name         My Shelf: bring a Claude chat in
// @namespace    my-shelf
// @version      2026.12.31.1
// @description  A 📚 button at claude.ai, AO3, fanfiction.net and YouTube: on a chat it keeps the chat's new chapters, and any words selected as a quote, for My Shelf; on your list of chats it brings many at once; on a community at fanfiction.net it brings the list of its stories; on a video at YouTube it brings the story told there, with its length and its words, and it notices the long ones you listen to; with the button's key from My Shelf it sends them through your cloud. For Firefox on a phone or a computer, with Tampermonkey or Violentmonkey.
// @match        https://claude.ai/*
// @match        https://*.github.io/*
// @match        https://archiveofourown.org/*
// @match        https://www.fanfiction.net/*
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @grant        GM_info
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      claude.ai
// @connect      archiveofourown.org
// @connect      fanfiction.net
// @connect      supabase.co
// @run-at       document-idle
// @noframes
// ==/UserScript==
/* ┌─ 📚 THE BOOKMARK, AS A BUTTON ────────────────────────────────────────────┐
   │ A phone's browser will not always keep a bookmark that is a page of code,  │
   │ and claude.ai lets a page fetch only from claude.ai, so the bookmark can't │
   │ be a short one that loads the rest. A userscript is the same code without  │
   │ the bookmark: Tampermonkey or Violentmonkey runs it on claude.ai, where it │
   │ puts a round 📚 on a chat, and pressing it does exactly what the bookmark   │
   │ does (chatMark below is a copy of index.html's, word for word; dev-check   │
   │ compares the two). It learns where your My Shelf is the first time you     │
   │ open My Shelf in the same browser — the page carries                       │
   │ <meta name="my-shelf-app"> — and keeps that address with the script.       │
   │ Words selected in the chat come along as a quote. A tap on the button can  │
   │ clear a phone's selection before the press is seen, so the last one made   │
   │ is kept a minute (lastSel) and handed to chatMark.                         │
   │ A press opens nothing: the chat, squeezed as the bookmark squeezes it, and │
   │ the quote wait in this script's own storage (Q), the one place claude.ai   │
   │ and My Shelf can both reach. On My Shelf the script lays them on <html     │
   │ data-my-shelf-inbox> (give), at once if My Shelf is open in another tab,   │
   │ and forgets those the page names in data-my-shelf-took. A second press on  │
   │ the same chat before My Shelf has it takes the newer chat and both quotes. │
   │ Anywhere else at claude.ai it opens 📚 MANY CHATS AT ONCE.                  │
   │ The chat is read with your own claude.ai sign-in: the page's own fetch     │
   │ first, the userscript manager's request if that is refused. Nothing is     │
   │ sent anywhere but to claude.ai and then to your My Shelf.                  │
   └────────────────────────────────────────────────────────────────────────────┘ */
function chatMark(app,here,get,sel,keep){
  if(sel==null)try{sel=String(window.getSelection()||"");}catch(e){sel="";}
  sel=String(sel||"").replace(/\r/g,"").replace(/^\s+|\s+$/g,"").slice(0,5000);
  var test=!!window.__chatTest,w=null;if(!test&&!keep)try{w=window.open("","myShelfFromChat");}catch(e){}
  here=here||location.href;var u=new URL(here);
  var say=function(t){try{if(w&&!w.closed)w.document.body.textContent=t;}catch(e){}};
  var fail=function(t){try{if(w&&!w.closed)w.close();}catch(e){}if(test)window.__chatTest=t;else alert("🤖 "+t);};
  var m=u.pathname.match(/\/chat\/([0-9a-f-]{36})/);
  if(!/(^|\.)claude\.ai$/.test(u.hostname)||!m){fail("Press it on a chat at claude.ai, with the chat open.");return null;}
  say("Reading the chat for My Shelf…");
  get=get||function(a){return fetch(a,{credentials:"include",headers:{"Accept":"application/json"}}).then(function(r){if(!r.ok)throw new Error("claude.ai answered "+r.status);return r.json();});};
  return get("/api/organizations").then(function(orgs){
    orgs=[].concat(orgs||[]);
    var one=function(i){if(i>=orgs.length)throw new Error("this chat wasn't found in your account");
      return get("/api/organizations/"+orgs[i].uuid+"/chat_conversations/"+m[1]+"?tree=True&rendering_mode=messages&render_all_tools=true").catch(function(){return one(i+1);});};
    return one(0);
  }).then(function(c){
    var all=[].concat(c.chat_messages||[]),by={};all.forEach(function(x){by[x.uuid]=x;});
    var path=all.slice();   /* every version, in the order the chat keeps them (a message with no time stays where it stands) */
    var text=function(x){if(typeof x.text==="string"&&x.text)return x.text;return [].concat(x.content||[]).filter(function(k){return k&&k.type==="text";}).map(function(k){return k.text||"";}).join("\n\n");};
    var data={myShelfChat:1,v:3,quote:sel,here:here.split("?")[0],name:c.name||"",created_at:c.created_at||"",updated_at:c.updated_at||"",all:all.length,
      chat_messages:path.map(function(x){return {sender:x.sender,text:text(x),created_at:x.created_at||"",parent:x.parent_message_uuid||""};})};
    return new Response(new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
  }).then(function(buf){
    var b=new Uint8Array(buf),s="";for(var i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));
    var packed=btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
    if(keep)return keep(packed);
    var to=app+"#claudechat="+packed;
    if(test)return to;
    if(w&&!w.closed)w.location.href=to;else location.href=to;
  }).catch(function(e){fail("My Shelf couldn't read this chat: "+((e&&e.message)||e));return null;});
}

/* ┌─ 📚 MANY CHATS AT ONCE ───────────────────────────────────────────────────┐
   │ Anywhere at claude.ai but a chat, the 📚 button opens a list of every     │
   │ chat in the account (the page's own list, /chat_conversations), newest    │
   │ first, with a box to find one. The list starts on the chats whose name    │
   │ ends in a model's tag (CHAT_TAG, index.html's AI_TAG: a reader who keeps  │
   │ stories marks them so) and ticked are the ones My Shelf hasn't got, and   │
   │ the stories with something new since: My Shelf says on its own page which │
   │ chats it holds and the day of the newest thing in each                    │
   │ (data-my-shelf-chats), and this script remembers it. Bring reads the      │
   │ ticked ones one after another, the oldest first, as a press on each would │
   │ (chatMark with `keep`), with a pause between and a longer one when        │
   │ claude.ai says it is asked too fast; ■ Stop keeps what was read. A long   │
   │ list draws MORE rows at a time and ▾ Show more the next ones, saying how  │
   │ many below are ticked: Bring takes those too. Each                        │
   │ chat waits under a key of its own, since one list of many long chats would│
   │ be written again whole for every one added, and My Shelf is handed a few  │
   │ at a time (GIVE_MAX). Marked `many`, they go straight in there: see 📚    │
   │ MANY CHATS, STRAIGHT IN, in index.html. chatMany is the list alone: what  │
   │ it asks for, keeps and waits on is handed to it, so My Shelf's own checks │
   │ can run it on invented chats.                                             │
   └───────────────────────────────────────────────────────────────────────────┘ */
/* ┌─ 📚 A FIC, WHOLE, FROM ITS OWN PAGE ─────────────────────────────────────┐
   │ On a work's page at AO3 and on any chapter of a story at fanfiction.net  │
   │ the same round 📚 stands, and a press reads the whole fic through this   │
   │ browser, signed in as the reader is, and hands it to My Shelf the way a  │
   │ chat goes (keepFic: under a key of its own, marked `fic`). AO3 is asked  │
   │ for the work's own page whole (?view_full_work=true&view_adult=true: one │
   │ request, every chapter in #chapters, no adult interstitial); its download │
   │ file was tried first and AO3 answers a page's request for it with 403.   │
   │ fanfiction.net has no such page, so                                       │
   │ each chapter's page is fetched in turn, a pause between, and the story   │
   │ is put together as one page in the shape of an AO3 download: its head   │
   │ (#profile_top, the fandom line) and a chapter after another, each under  │
   │ its own heading. Nothing is asked of any other site, and nothing is     │
   │ sent anywhere but to My Shelf. The app's side is ficInboxTake.           │
   └───────────────────────────────────────────────────────────────────────────┘ */
function ficMark(site,here,doc,prog,keep){
  doc=doc||document;prog=prog||function(){};here=here||location.href;
  var W=(typeof unsafeWindow!=="undefined"&&unsafeWindow)?unsafeWindow:window,host=location.hostname;
  var text=function(u){var abs=new URL(u,location.origin).href;
    return Promise.resolve().then(function(){return W.fetch(abs,{credentials:"include"});}).then(function(r){if(!r.ok)throw new Error(host+" answered "+r.status);return r.text();})
      .catch(function(e){if(typeof GM_xmlhttpRequest!=="function")throw e;
        return new Promise(function(ok,no){GM_xmlhttpRequest({method:"GET",url:abs,onload:function(x){if(x.status>=200&&x.status<300)ok(x.responseText);else no(new Error(host+" answered "+x.status));},onerror:function(){no(e);}});});});};
  var pause=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
  var pack=function(data){return new Response(new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer().then(function(buf){
    var b=new Uint8Array(buf),s="";for(var i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));
    return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");});};
  var m,whole,clean=here.split("?")[0].split("#")[0];
  if(site==="ao3"){
    m=here.match(/\/works\/(\d+)/);if(!m)return Promise.reject(new Error("press it on a work's own page at AO3"));
    prog("…");
    whole=text("/works/"+m[1]+"?view_full_work=true&view_adult=true").then(function(t){
      if(!/id="chapters"|class="userstuff"/.test(t))throw new Error("AO3 handed over no chapters; if the work needs a sign-in, sign in at AO3 and press again");
      return {html:t,chapters:(t.match(/<div id="chapter-\d+" class="chapter"/g)||[]).length||1};});
  }else if(site==="ffnet"){
    m=here.match(/\/s\/(\d+)/);if(!m)return Promise.reject(new Error("press it on a story's page at fanfiction.net"));
    var sel=doc.querySelector("select#chap_select"),ops=sel?[].slice.call(sel.options):[],n=ops.length||1,names={};
    ops.forEach(function(o){names[+o.value]=String(o.textContent||"").replace(/^\s*\d+\.\s*/,"").trim();});
    var top=doc.querySelector("#profile_top"),pre=doc.querySelector("#pre_story_links"),parts=[];
    var cur=(location.pathname.match(/\/s\/\d+\/(\d+)/)||[])[1];
    var one=function(k){prog(k+"/"+n);
      var p=(String(k)===cur&&doc.querySelector("#storytext"))?Promise.resolve(doc):text("/s/"+m[1]+"/"+k+"/").then(function(t){return new DOMParser().parseFromString(t,"text/html");});
      return p.then(function(d){var st=d.querySelector("#storytext");if(!st)throw new Error("fanfiction.net handed over no chapter "+k+"; open that chapter in this tab, then press again");
        if(!top){top=d.querySelector("#profile_top");pre=d.querySelector("#pre_story_links");}
        parts.push('<div class="meta group"><h2 class="heading">'+(n>1?"Chapter "+k+(names[k]?": "+names[k]:""):"")+'</h2></div><div class="userstuff">'+st.innerHTML+'</div>');
        return k<n?pause(400).then(function(){return one(k+1);}):null;});};
    whole=one(1).then(function(){
      return {html:'<html><body><!-- '+clean+' fanfiction.net -->'+(top?top.outerHTML:"")+(pre?pre.outerHTML:"")+'<div id="chapters">'+parts.join("")+'</div></body></html>',chapters:n};});
  }else return Promise.reject(new Error("not a fic's page"));
  return whole.then(function(got){return pack({myShelfFic:1,v:1,here:clean,site:site,chapters:got.chapters,html:got.html});})
    .then(function(packed){return keep(packed,clean);});
}

/* ┌─ 📚 A COMMUNITY'S LIST, PAGE BY PAGE ────────────────────────────────────┐
   │ On a community's page at fanfiction.net the round 📚 opens a small box   │
   │ (comWalk): this page, or all of them. It takes what the list itself      │
   │ shows of each story (comRead): title, writer, link, the blurb and the    │
   │ grey line under it. The stories' own words are never asked for.          │
   │ All of them asks for one page after another, through this browser as the │
   │ reader is there, with PACE ms between two. The site asks now and then    │
   │ that a person proves to be one; then a page without its list comes back. │
   │ That is never gone round: the walk stops, says which page to open by     │
   │ hand, and goes on from there at the next press. Where it stands is kept  │
   │ (o.save), so a tab closed half way loses nothing. SEND pages at a time    │
   │ go to My Shelf (o.send), the road a fic goes. The app's side is           │
   │ ficListTake.                                                              │
   └───────────────────────────────────────────────────────────────────────────┘ */
function comRead(doc,here){
  var t=function(e){return e?String(e.textContent||"").replace(/\s+/g," ").trim():"";},rows=[];
  var m=String(here||"").match(/\/community\/([^\/]+)\/(\d+)/),name="",of=0,on=1,pat="";
  [].slice.call(doc.querySelectorAll("div.z-list")).forEach(function(z){
    var a=z.querySelector("a.stitle"),id=a&&(String(a.getAttribute("href")||"").match(/\/s\/(\d+)/)||[])[1];if(!id)return;
    var by=z.querySelector('a[href*="/u/"]'),ind=z.querySelector(".z-indent"),gr=z.querySelector(".z-padtop2"),bl="";
    if(ind)for(var n=ind.firstChild;n;n=n.nextSibling)if(n!==gr)bl+=n.textContent||"";
    rows.push([id,t(a),t(by),bl.replace(/\s+/g," ").trim().slice(0,600),t(gr)]);});
  [].slice.call(doc.querySelectorAll('a[href*="/community/"]')).forEach(function(a){
    var h=String(a.getAttribute("href")||""),x=h.match(/^(.*\/community\/[^\/]+\/(\d+)\/\d+\/\d+\/)(\d+)(\/.*)$/);
    if(!x||!m||x[2]!==m[2])return;var k=+x[3];if(k>of&&k<100000)of=k;if(!pat)pat=x[1]+"%"+x[4];});
  var c=[].slice.call(doc.querySelectorAll("center")).map(t).filter(function(x){return /\bPage\b/.test(x);})[0]||"",all=(c.match(/^([\d,]+)\s*\|/)||[])[1];
  var cur=String(here||"").match(/\/community\/[^\/]+\/\d+\/\d+\/\d+\/(\d+)\//);if(cur)on=+cur[1];
  name=t(doc.querySelector(".tcat b"))||(m?decodeURIComponent(m[1]).replace(/-/g," "):"");
  return {id:m?m[2]:"",name:name,on:on,of:Math.max(of,on),all:all?+all.replace(/,/g,""):0,pat:pat,rows:rows};
}
function comWalk(o){
  var D=o.doc||document,PACE=o.pace||6000,SEND=o.at_once||10,P=comRead(D,o.here),busy=false,stop=false,done=false,note="";
  var K=(o.load&&o.load(P.id))||null;if(!K||K.of!==P.of||!(K.next>1)||K.next>P.of)K=null;
  var mk=function(tag,css,text){var e=D.createElement(tag);if(css)e.style.cssText=css;if(text!=null)e.textContent=text;return e;};
  var btn=function(css,text,f){var b=mk("button","font:600 15px/1.2 system-ui,sans-serif;padding:10px 14px;border-radius:999px;border:1px solid #cfc8be;background:#fff;color:#28231f;cursor:pointer;min-height:44px;"+(css||""),text);b.type="button";b.addEventListener("click",f);return b;};
  var ON="background:#0f766e;color:#fff;border-color:#0f766e;";
  var box=mk("div","position:fixed;right:10px;top:72px;z-index:2147483647;width:min(360px,calc(100vw - 20px));box-sizing:border-box;padding:14px;border-radius:16px;background:#fbf9f6;color:#28231f;border:1px solid #cfc8be;box-shadow:0 10px 40px rgba(0,0,0,.35);font:15px/1.45 system-ui,sans-serif;text-align:left;display:grid;gap:10px");
  box.setAttribute("role","dialog");box.setAttribute("aria-label","A community's list to My Shelf");
  var mins=function(n){var x=Math.max(1,Math.round(n*(PACE+1200)/60000));return x+" minute"+(x===1?"":"s");};
  var shut=function(){stop=true;if(box.parentNode)box.parentNode.removeChild(box);if(o.closed)o.closed();};
  function paint(){box.textContent="";
    var h=mk("div","display:flex;gap:10px;align-items:flex-start");h.appendChild(mk("b","font:700 17px/1.25 Georgia,serif;flex:1;min-width:0;overflow-wrap:anywhere","📚 "+(P.name||"This community")));h.appendChild(btn("padding:6px 12px;min-height:36px;","✕",shut));box.appendChild(h);
    if(!P.rows.length){box.appendChild(mk("div","","There is no list of stories on this page."));return;}
    box.appendChild(mk("div","color:#6c635b",(P.all?P.all.toLocaleString()+" stories on ":"")+P.of.toLocaleString()+" page"+(P.of===1?"":"s")+". The list only: titles, writers, links and blurbs. My Shelf leaves out the ones you have."));
    if(note){var n=mk("div","font-weight:600",note);n.setAttribute("role","status");box.appendChild(n);}
    var f=mk("div","display:flex;flex-wrap:wrap;gap:8px");
    if(busy)f.appendChild(btn("","■ Stop",function(){stop=true;note="Stopping after this page…";paint();}));
    else if(!done){
      if(P.of>1){var g=btn(ON,K?"▶ Go on from page "+K.next:"All "+P.of.toLocaleString()+" pages, "+mins(P.of-1),all);g.setAttribute("data-com","all");f.appendChild(g);}
      var one=btn(P.of>1?"":ON,"This page",function(){busy=true;note="Sending…";paint();Promise.resolve(send([[P.on,P.rows]])).then(function(){busy=false;note="✓ "+P.rows.length+" stories sent to My Shelf.";paint();},fail);});one.setAttribute("data-com","one");f.appendChild(one);
      if(K){var a=btn("","Begin again",function(){K=null;if(o.save)o.save(P.id,null);paint();});f.appendChild(a);}}
    box.appendChild(f);}
  function send(L){var rows=[],pg=[];L.forEach(function(x){pg.push(x[0]);rows=rows.concat(x[1]);});
    return o.send({v:1,site:"ffnet",id:P.id,name:P.name,pages:pg,of:P.of,rows:rows});}
  function fail(e){busy=false;note="⚠ "+((e&&e.message)||e);paint();}
  function all(){
    if(!P.pat){fail(new Error("the links to the other pages aren't on this page"));return;}
    var next=K?K.next:1,L=[],got=0;busy=true;stop=false;
    var keepAt=function(n){K={next:n,of:P.of};if(o.save)o.save(P.id,n>P.of?null:K);};
    /* what has been read goes off before the place moves on: a tab closed in between reads those pages again, and loses none */
    var flush=function(){if(!L.length)return Promise.resolve();var x=L;return Promise.resolve(send(x)).then(function(){L=[];keepAt(x[x.length-1][0]+1);});};
    var step=function(){
      if(stop||next>P.of)return flush();
      note="Page "+next.toLocaleString()+" of "+P.of.toLocaleString()+(got?", "+got.toLocaleString()+" stories so far":"")+". About "+mins(P.of-next+1)+" left. Keep this tab open.";paint();
      var k=next,p=k===P.on?Promise.resolve(P):Promise.resolve(o.get(P.pat.replace("%",k))).then(function(r){
        var t=String((r&&r.text)||""),Q=r&&r.status>=200&&r.status<300&&/z-list/.test(t)?comRead(new DOMParser().parseFromString(t,"text/html"),P.pat.replace("%",k)):null;
        if(!Q||!Q.rows.length){var e=new Error("fanfiction.net didn't show page "+k+" of the list"+(r&&(r.status===403||r.status===503||r.status===429)?" and asks for a pause, or to see that you are a person":"")+". Open that page yourself, wait until its stories stand there, then press 📚 again: it goes on from there.");e.wall=k;throw e;}
        return Q;});
      return p.then(function(Q){L.push([k,Q.rows]);got+=Q.rows.length;next=k+1;return L.length>=SEND?flush():null;}).then(function(){
        if(stop||next>P.of)return flush();return o.pause(PACE).then(step);});};
    paint();
    step().then(function(){busy=false;if(next>P.of){done=true;if(o.save)o.save(P.id,null);note="✓ All "+P.of.toLocaleString()+" pages: "+got.toLocaleString()+" stories sent to My Shelf.";}
      else note="Stopped after page "+(next-1)+". "+got.toLocaleString()+" stories sent.";paint();},
      function(e){return flush().catch(function(){}).then(function(){if(e&&e.wall)keepAt(e.wall);fail(e);});});}
  paint();return {el:box,all:all,read:P,note:function(){return note;},shut:shut};
}

/* ┌─ 📚 A STORY FROM YOUTUBE, FROM ITS OWN PAGE ─────────────────────────────┐
   │ On a video's page at YouTube the round 📚 stands at the foot of the      │
   │ window, and a press sends what the page itself shows (ytSee): title,     │
   │ channel, link, length, how far it has been played, the text under it,    │
   │ and the words. The words are read from YouTube's own transcript panel,    │
   │ which ytWords opens with YouTube's own button, reads and shuts again.     │
   │ Nothing is fetched and no other address is asked: what the page does not  │
   │ show is not taken. Where the button isn't found, or YouTube asks to see   │
   │ that you are a person, it says so and stops; the rest goes all the same,  │
   │ and a second press with the transcript opened by hand brings the words.   │
   │ YouTube changes a page without loading it again, so two things may still  │
   │ be the last video's: the page's head, believed only where it names this   │
   │ video, and an old transcript, known by its mark (ytSig, ytWatchOn) and     │
   │ never taken. While an advertisement plays the player's clock is its, not  │
   │ the video's. The app's side is ytTake, which also cleans the title and    │
   │ guesses the author, so that both can be mended without a new button.      │
   └───────────────────────────────────────────────────────────────────────────┘ */
var YT_SEGS="ytd-transcript-segment-renderer,transcript-segment-view-model,ytm-transcript-segment-renderer";
function ytSee(D,here,W){
  var t=function(e){return e?String(e.textContent||"").replace(/\s+/g," ").trim():"";};
  var one=function(l){for(var i=0;i<l.length;i++){var s=t(D.querySelector(l[i]));if(s)return s;}return "";};
  var id=(String(here||"").match(/[?&]v=([\w-]{11})(?![\w-])/)||String(here||"").match(/\/live\/([\w-]{11})(?![\w-])/)||[])[1]||"";
  var can=D.querySelector('link[rel="canonical"]'),mine=!!id&&!!can&&String(can.getAttribute("href")||"").indexOf(id)>=0,P=null;
  var meta=function(s){var e=mine?D.querySelector(s):null;return e?String(e.getAttribute("content")||"").trim():"";};
  try{var r=W&&W.ytInitialPlayerResponse;if(r&&r.videoDetails&&r.videoDetails.videoId===id)P=r.videoDetails;}catch(e){}
  var v=D.querySelector("video.html5-main-video,#movie_player video,video"),ad=!!D.querySelector(".ad-showing,.ad-interrupting");
  var iso=meta('meta[itemprop="duration"]').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  var len=v&&!ad&&isFinite(v.duration)&&v.duration>0?v.duration:P&&+P.lengthSeconds>0?+P.lengthSeconds:iso?(+iso[1]||0)*3600+(+iso[2]||0)*60+(+iso[3]||0):0;
  var owner=D.querySelector("ytd-watch-metadata #owner,ytd-video-owner-renderer,ytm-slim-owner-renderer"),a=owner&&owner.querySelector('a[href^="/@"],a[href^="/channel/"],a[href^="/c/"],a[href^="/user/"]');
  var tab=String(D.title||"").replace(/^\(\d+\+?\)\s*/,"").replace(/\s+-\s+YouTube$/,"").trim();if(tab==="YouTube"||tab==="- YouTube")tab="";
  var under=D.querySelector("ytd-watch-metadata ytd-text-inline-expander,#description-inline-expander,ytm-expandable-video-description-body-renderer");
  return {id:id,title:one(["ytd-watch-metadata h1","#title h1.ytd-watch-metadata",".slim-video-information-title","ytm-slim-video-metadata-section-renderer h2"])||(P&&P.title)||tab||meta('meta[name="title"]'),
    ch:one(["ytd-watch-metadata ytd-channel-name a","ytd-video-owner-renderer ytd-channel-name a","ytm-slim-owner-renderer .slim-owner-channel-name",".slim-owner-channel-name"])||(P&&P.author)||"",
    chUrl:a?"https://www.youtube.com"+String(a.getAttribute("href")||"").split("?")[0]:"",len:Math.round(len),at:v&&!ad&&v.currentTime>0?Math.floor(v.currentTime):0,rate:v&&+v.playbackRate||1,ad:ad,
    desc:String((P&&P.shortDescription)||(under&&(under.innerText||under.textContent))||"").slice(0,4000),
    wall:/confirm (?:that )?you.?re not a (?:ro)?bot/i.test(t(D.querySelector("yt-playability-error-supported-renderers,.ytp-error,ytm-player-error-message-renderer,.playerInterstitialRendererHost")))};
}
var YT_TIME=/^\d{1,2}(:\d{2}){1,2}$/,ytSecs=function(s){return s.split(":").reduce(function(a,b){return a*60+ +b;},0);};
/* "1 minute, 3 seconds" said beside 1:03, in any language: its figures are the time's own */
function ytSpoken(s,sec){
  if(!/^\d+\s+[^\s\d]+(?:,?\s+\d+\s+[^\s\d]+){0,2}$/.test(s))return false;
  var f=(s.match(/\d+/g)||[]).map(Number),h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),x=sec%60;return [[h,m,x],[h,m],[h,x],[h],[m,x],[m],[x]].some(function(k){return k.join()===f.join();});}
/* a transcript whose lines have a name this button doesn't know: the panel called a transcript, with five times in it or more */
function ytPanel(D){
  if(D.querySelector(YT_SEGS))return null;var L=[].slice.call(D.querySelectorAll('[target-id*="ranscript"],ytd-transcript-renderer,ytd-transcript-search-panel-renderer,ytm-transcript-renderer'));
  for(var i=0;i<L.length;i++)if((String(L[i].textContent||"").match(/\d{1,2}:\d{2}/g)||[]).length>=5)return L[i];return null;}
/* every line there is: [second, words], by the names YouTube gives them, or else by the times that stand between them */
function ytLines(D){
  var L=[].slice.call(D.querySelectorAll(YT_SEGS));if(L.length)return L.map(ytSeg).filter(function(x){return x[1];});
  var p=ytPanel(D),out=[],cur=null,first=false,w,n;if(!p)return out;w=D.createTreeWalker(p,4);
  while((n=w.nextNode())){var s=String(n.nodeValue||"").replace(/\s+/g," ").trim();if(!s||/^(?:SCRIPT|STYLE)$/.test(n.parentNode.nodeName))continue;
    if(YT_TIME.test(s)){cur=[ytSecs(s),""];out.push(cur);first=true;continue;}
    if(!cur)continue;if(first&&ytSpoken(s,cur[0])){first=false;continue;}first=false;cur[1]+=(cur[1]?" ":"")+s;}
  return out.filter(function(x){return x[1];});
}
/* what stood on the page when no words came, for mending the button: names of panels and buttons, never what is written there */
function ytSaw(D){
  var c=function(s){return D.querySelectorAll(s).length;},a=[];
  a.push("lines "+c(YT_SEGS),"section "+c("ytd-video-description-transcript-section-renderer,ytm-video-description-transcript-section-renderer"),"more "+c("#expand,.slim-video-information-show-more"));
  a.push("panels "+[].slice.call(D.querySelectorAll("[target-id]")).map(function(e){return String(e.getAttribute("target-id")).slice(0,46)+(/EXPANDED/.test(e.getAttribute("visibility")||"")?"*":"");}).slice(0,9).join(","));
  a.push("named "+[].slice.call(new Set([].slice.call(D.querySelectorAll("*")).map(function(e){return e.nodeName.toLowerCase();}).filter(function(n){return n.indexOf("transcript")>=0;}))).slice(0,9).join(","));
  a.push("buttons "+[].slice.call(D.querySelectorAll("button")).map(function(b){return ((b.getAttribute("aria-label")||"")+" "+(b.textContent||"")).replace(/\s+/g," ").trim();}).filter(function(t){return /trans[ck]r|расшифр|транскр|текст видео/i.test(t);}).map(function(t){return t.slice(0,40);}).slice(0,4).join(","));
  return a.join("; ").slice(0,600);
}
/* one line of the transcript: its second and its words. The time stands there twice, once for a screen reader ("1 minute, 3 seconds") */
function ytSeg(e){
  var sec=-1,out=[],D=e.ownerDocument,w=D.createTreeWalker(e,4),n,after=false;
  while((n=w.nextNode())){var s=String(n.nodeValue||"").replace(/\s+/g," ").trim();if(!s)continue;
    if(YT_TIME.test(s)){if(sec<0){sec=ytSecs(s);after=true;continue;}}
    else if(after&&!out.length&&ytSpoken(s,sec)){after=false;continue;}
    out.push(s);}
  return [sec,out.join(" ")];
}
function ytSig(D){var l=D.querySelectorAll(YT_SEGS),n=l.length,p;if(!n&&(p=ytPanel(D))){var x=String(p.textContent||"");return "p|"+x.length+"|"+x.slice(0,200)+"|"+x.slice(-120);}return n?n+"|"+String(l[0].textContent||"").slice(0,120)+"|"+String(l[n-1].textContent||"").slice(0,120):"";}
/* o: doc, pause(ms), old (the mark of the last video's transcript), own (the button's own elements, never pressed) → {text, upto} or {none:why} */
function ytWords(o){
  var D=o.doc,opened=null,wide=null,nap=o.pause;
  var fresh=function(){var s=ytSig(D);return s&&s!==o.old?s:"";};
  var press=function(e){try{e.click();}catch(x){}};
  var find=function(){
    var b=D.querySelector("ytd-video-description-transcript-section-renderer button,ytm-video-description-transcript-section-renderer button");if(b)return b;
    return [].slice.call(D.querySelectorAll("ytd-watch-metadata button,ytd-watch-flexy button,ytd-menu-service-item-renderer,ytm-watch button,ytm-menu-service-item-renderer")).filter(function(x){
      return /\btranscript\b|транскр|расшифровк|текст видео|transkript|transkrip/i.test((x.getAttribute("aria-label")||"")+" "+(x.textContent||""))&&!/close|hide|закры|скры|aizv/i.test((x.getAttribute("aria-label")||"")+" "+(x.textContent||""));})[0]||null;};
  var till=function(f,ms){var n=0,step=function(){var r=f();if(r||n>=ms)return Promise.resolve(r);n+=250;return nap(250).then(step);};return step();};
  var read=function(){
    /* the panel fills in pieces: read once its lines have stood the same for a second */
    var last="",same=0;
    return till(function(){var s=fresh();same=s&&s===last?same+1:0;last=s;return same>=4;},15000).then(function(){
      if(!fresh())return {none:"empty"};
      var L=[],upto=0;ytLines(D).forEach(function(x){if(x[0]>upto)upto=x[0];L.push(x[1]);});
      var first=D.querySelector(YT_SEGS)||ytPanel(D),panel=first&&first.closest("ytd-engagement-panel-section-list-renderer,ytm-engagement-panel-section-list-renderer");
      if(opened&&panel){var x=panel.querySelector('#visibility-button button,button[aria-label*="lose"]');if(x)press(x);}
      if(wide){var c=D.querySelector("ytd-text-inline-expander #collapse,#description-inline-expander #collapse");if(c)press(c);}
      return L.length?{text:L.join("\n"),upto:upto}:{none:"empty"};});};
  if(fresh())return read();
  var b=find();
  var go=b?Promise.resolve(b):Promise.resolve().then(function(){
    wide=D.querySelector("ytd-text-inline-expander #expand,#description-inline-expander #expand,ytm-slim-video-metadata-section-renderer button.slim-video-metadata-header,.slim-video-information-show-more");
    if(!wide)return null;press(wide);return till(find,4000);});
  return go.then(function(x){if(!x)return {none:"button"};opened=x;press(x);return read();});
}
/* what a second's look tells: which video this is, whether it has been heard to its end, and the last one's transcript */
function ytWatchOn(K,S,sig,day){
  /* the address changes before the player does: a clock of the last video's length, not gone back, is still the last video's */
  if(S.id!==K.id){K.stale=K.id&&K.len?{len:K.len,at:K.at||0}:null;K.old=K.sig||"";K.id=S.id;K.end="";K.sig="";}
  if(!S.id)return K;
  if(K.stale){if(!S.ad&&S.len===K.stale.len&&S.at>=K.stale.at-5)return K;K.stale=null;}
  if(!S.ad){K.len=S.len;K.at=S.at;}
  if(sig&&sig!==K.old)K.sig=sig;
  if(!S.ad&&S.len>0&&S.at>0&&S.len-S.at<=Math.max(15,Math.min(90,S.len*.02)))K.end=K.end||day;
  return K;
}
/* ---- 📚 MANY VIDEOS, A PRESS EACH ----
   My Shelf tells which of its stories have no words (data-my-shelf-ytwant). Opened from there, with #my-shelf-words, the
   button goes through them: a press takes this video's words as ever, and then the next one is opened, where it waits
   for its own press. No page is read without one. W: the list; R: what was done on this round {id: 1 taken, 2 none, 3
   skipped}; id: the video that is open → {left, next, taken, none} */
function ytWalkOn(W,R,id){
  var L=[].concat(W||[]),D=R||{},open=L.filter(function(x){return !D[x];}),i=L.indexOf(id),after=L.slice(i+1).concat(L.slice(0,Math.max(0,i))).filter(function(x){return x!==id&&!D[x];}),n=function(v){return Object.keys(D).filter(function(k){return D[k]===v;}).length;};
  return {left:open.length,next:after[0]||"",taken:n(1),none:n(2)};
}
/* o: doc, here(), win, pause, K (ytWatchOn's), day(), say(t) → what is sent */
function ytPress(o){
  var S=ytSee(o.doc,o.here(),o.win);
  if(S.wall)return Promise.reject(new Error("YouTube asks to see that you are a person. Do that on the page first, then press 📚 again."));
  if(!S.id||!S.title)return Promise.reject(new Error("the video's name isn't on the page yet. Wait until it stands there, then press 📚 again."));
  ytWatchOn(o.K,S,ytSig(o.doc),o.day());
  o.say("📚 Reading the words of “"+S.title.slice(0,80)+"”…");
  return ytWords({doc:o.doc,pause:o.pause,old:o.K.old}).then(function(w){
    if(ytSee(o.doc,o.here(),o.win).id!==S.id)throw new Error("another video opened while this one was read. Go back to it and press 📚 again.");
    var end=o.K.id===S.id&&o.K.end||"";
    return {v:1,id:S.id,title:S.title.slice(0,300),ch:S.ch.slice(0,200),chUrl:S.chUrl.slice(0,300),len:S.len,at:S.at,end:end?1:0,day:end||o.day(),desc:S.desc,words:w.text||"",upto:w.upto||0,none:w.none||"",saw:w.text?"":ytSaw(o.doc)};});
}

/* ┌─ 📚 WHAT YOU LISTENED TO, NOTICED ───────────────────────────────────────┐
   │ A story nobody pressed 📚 on was lost to the shelf. While a video's page  │
   │ is open, the look taken once a second (show) also counts what was played  │
   │ of it (ytHear): seconds the player itself moved on by, so a jump along    │
   │ the bar, a pause and an advertisement count nothing. Only a video of a    │
   │ quarter of an hour or more is counted (YH_LONG), or of the length chosen  │
   │ in My Shelf, which its page tells as <html data-my-shelf-hear> in minutes │
   │ (HEAR). Once thirty minutes of it have played (YH_PLAYED), or three       │
   │ quarters of a shorter one (YH_MOST), it is handed to My Shelf             │
   │ (hearSend) the way a pressed one is, as `heard`: there it waits on ▶      │
   │ Heard on YouTube and is never put on the shelf by itself. It is handed    │
   │ over again when it has moved on by a quarter of an hour, when it stopped, │
   │ and at its end (ytHearDue), so the list says how far it was heard.        │
   │ What was counted is kept in this browser (myShelfHeard, the last forty),  │
   │ so half an hour may be heard in pieces, and what a closed tab still owed  │
   │ goes with the next page of YouTube. Nothing but YouTube's own page is     │
   │ looked at, and nothing is sent anywhere but to your own shelf.            │
   └───────────────────────────────────────────────────────────────────────────┘ */
var YH_LONG=900,YH_PLAYED=1800,YH_MOST=.75,YH_STEP=900,YH_LEFT=60,YH_LIVE=45000,YH_KEEP=40;
/* long enough, by the seconds asked for; a video called fifteen minutes may lack a few seconds */
function ytLongOf(len,from){return len>=(from||YH_LONG)-10;}
/* one look. H: what was counted, by video; K: ytWatchOn's, `h` the look before. The entry that moved, or null */
function ytHear(H,K,S,now,day,from){
  var k=K.h&&K.h.id===S.id?K.h:null,d,dt,e;
  if(!S.id||S.ad||K.stale||!ytLongOf(S.len,from)||!S.title){K.h=null;return null;}
  K.h={id:S.id,at:S.at,c:now,len:S.len};
  if(!k||Math.abs(k.len-S.len)>2)return null;
  d=S.at-k.at;dt=(now-k.c)/1000;
  if(!(d>0)||dt>150||d>dt*(S.rate||1)*1.3+2)return null;
  e=H[S.id]||(H[S.id]={p:0,at:0,d0:day});
  e.p+=d;e.at=Math.max(e.at||0,S.at);e.c=now;e.day=day;
  e.t=S.title.slice(0,300);e.ch=S.ch.slice(0,200);e.cu=S.chUrl.slice(0,300);e.len=S.len;e.desc=S.desc.slice(0,1000);
  if(K.end&&!e.end)e.end=K.end;
  return e;
}
/* is there something to hand over? `s`: how far it had come when it last was, `se`: the end it was told with */
function ytHearDue(e,now,from){
  if(!e||!ytLongOf(e.len,from)||!e.t||!(e.p>=Math.min(YH_PLAYED,e.len*YH_MOST)))return false;
  if(e.s==null||e.end&&!e.se)return true;
  var d=(e.at||0)-e.s;return d>=YH_STEP||d>=YH_LEFT&&now-(e.c||0)>YH_LIVE;
}
function ytHearGive(id,e){return {v:1,id:id,title:e.t,ch:e.ch||"",chUrl:e.cu||"",len:e.len,at:e.at||0,played:Math.round(e.p||0),end:e.end||"",d0:e.d0||e.day||"",day:e.day||"",desc:e.desc||""};}
/* the last ones heard, and no more */
function ytHearCut(H){var o={};Object.keys(H).sort(function(a,b){return (H[b].c||0)-(H[a].c||0);}).slice(0,YH_KEEP).forEach(function(k){o[k]=H[k];});return o;}

var CHAT_TAG=/\s+([FOSH]\d+(?:\.\d+)?)((?:\s+[#(\[]?[A-Za-z]{0,3}\.?\d{1,4}[A-Za-z]?[)\]]?){0,2})\s*$|(?<!\b(?:[Rr]ank|[Cc]lass|[Gg]rade|[Tt]ier|[Pp]lan|[Pp]art|[Oo]f))\s+([FOSH])\s*$/;
function chatMany(o){
  var D=o.doc||document,rows=[],find="",every=false,busy=false,stop=false,note="Reading your list of chats…",bad=[],MORE=300,SHOW=MORE,NEWER=6e5;
  var mk=function(tag,css,text){var e=D.createElement(tag);if(css)e.style.cssText=css;if(text!=null)e.textContent=text;return e;};
  var btn=function(css,text,f){var b=mk("button","font:600 15px/1.2 system-ui,sans-serif;padding:9px 13px;border-radius:999px;border:1px solid #cfc8be;background:#fff;color:#28231f;cursor:pointer;min-height:40px;"+(css||""),text);b.type="button";b.addEventListener("click",f);return b;};
  var day=function(t){try{return t?new Date(t).toLocaleDateString(undefined,{day:"numeric",month:"short",year:new Date(t).getFullYear()===new Date().getFullYear()?undefined:"numeric"}):"";}catch(e){return "";}};
  var box=mk("div","position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:12px;font:15px/1.4 system-ui,sans-serif;color:#28231f;text-align:left");
  box.setAttribute("data-my-shelf-many","1");
  var card=mk("div","background:#fbf9f6;color:#28231f;border-radius:16px;width:min(620px,100%);max-height:min(820px,100%);display:flex;flex-direction:column;gap:10px;padding:14px;box-sizing:border-box;box-shadow:0 10px 40px rgba(0,0,0,.35)");
  card.setAttribute("role","dialog");card.setAttribute("aria-label","Chats to My Shelf");box.appendChild(card);
  var shown=function(){var f=find.trim().toLowerCase();return rows.filter(function(r){return (every||r.story||f)&&(!f||r.name.toLowerCase().indexOf(f)>=0);});};
  var ticked=function(){return rows.filter(function(r){return r.on;});};
  var say={"new":"new since","in":"✓ in My Shelf","wait":"on its way"};
  var shut=function(){stop=true;if(box.parentNode)box.parentNode.removeChild(box);if(o.closed)o.closed();};
  var head=mk("div","display:flex;gap:10px;align-items:center"),list=mk("div","overflow:auto;flex:1 1 auto;min-height:80px;border-top:1px solid #e3ddd5;border-bottom:1px solid #e3ddd5"),foot=mk("div","display:flex;flex-wrap:wrap;gap:8px;align-items:center"),line=mk("div","color:#6c635b;overflow-wrap:anywhere");
  head.appendChild(mk("b","font:700 18px/1.2 Georgia,serif;flex:1","📚 Chats to My Shelf"));head.appendChild(btn("padding:6px 12px","✕",shut));
  var inp=mk("input","width:100%;box-sizing:border-box;font:16px system-ui,sans-serif;padding:9px 12px;border:1px solid #cfc8be;border-radius:10px;background:#fff;color:#28231f");inp.type="search";inp.placeholder="🔎 Find a chat…";inp.setAttribute("aria-label","Find a chat");
  inp.addEventListener("input",function(){find=inp.value;paint();});
  var bar=mk("div","display:flex;flex-wrap:wrap;gap:8px;align-items:center");
  [head,inp,bar,list,line,foot].forEach(function(e){card.appendChild(e);});
  box.addEventListener("click",function(e){if(e.target===box&&!busy)shut();});
  function paint(){
    var l=shown(),n=ticked().length,st=rows.filter(function(r){return r.story;}).length;
    bar.textContent="";
    if(rows.length){
      [["Stories "+st,false],["All chats "+rows.length,true]].forEach(function(x){bar.appendChild(btn(every===x[1]?"background:#0f766e;color:#fff;border-color:#0f766e;":"",x[0],function(){every=x[1];paint();}));});
      var free=l.filter(function(r){return r.state!=="in"&&r.state!=="wait";}),allOn=free.length>0&&free.every(function(r){return r.on;});
      if(free.length)bar.appendChild(btn("",allOn?"Untick all shown":"✓ Tick all shown",function(){free.forEach(function(r){r.on=!allOn;});paint();}));}
    var top=list.scrollTop;list.textContent="";
    l.slice(0,SHOW).forEach(function(r){
      var a=mk("label","display:flex;gap:10px;align-items:center;padding:9px 4px;border-bottom:1px solid #eee9e2;cursor:pointer"),c=mk("input","width:20px;height:20px;flex:none;accent-color:#0f766e");
      c.type="checkbox";c.checked=!!r.on;c.disabled=busy;c.setAttribute("data-many",r.uuid);c.addEventListener("change",function(){r.on=c.checked;paint();});
      a.appendChild(c);a.appendChild(mk("span","flex:1;min-width:0;overflow-wrap:anywhere",r.name||"Untitled chat"));
      a.appendChild(mk("span","flex:none;font-size:13px;color:"+(r.state==="new"?"#0f766e;font-weight:700":"#6c635b"),say[r.state]||day(r.at)));
      list.appendChild(a);});
    if(l.length>SHOW){var d=mk("div","padding:9px 4px;display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;color:#6c635b"),more=btn("","▾ Show "+Math.min(MORE,l.length-SHOW)+" more",function(){SHOW+=MORE;paint();}),
      on=l.slice(SHOW).filter(function(r){return r.on;}).length;
      more.setAttribute("data-many-more","1");d.appendChild(more);d.appendChild(mk("span","",(l.length-SHOW)+" below"+(on?", "+on+" of them ticked":"")));list.appendChild(d);}
    if(rows.length&&!l.length)list.appendChild(mk("div","padding:9px 4px;color:#6c635b",find?"No chat has that in its name.":"No chat's name ends in a model, such as F5.2 or O4.5. All chats shows the rest."));
    line.textContent=note;foot.textContent="";
    if(busy)foot.appendChild(btn("","■ Stop",function(){stop=true;}));
    else if(rows.length){if(n){var go=btn("background:#0f766e;color:#fff;border-color:#0f766e;","📚 Bring "+n+" to My Shelf",bring);go.setAttribute("data-many-go","1");foot.appendChild(go);}
      if(o.open)foot.appendChild(btn("","Open My Shelf",o.open));
      if(o.cloud)foot.appendChild(btn("",o.cloudOn&&o.cloudOn()?"☁ Through your cloud ✓":"☁ Through your cloud",o.cloud));}
    list.scrollTop=top;
  }
  function load(){
    return Promise.resolve().then(function(){return o.get("/api/organizations");}).then(function(orgs){
      orgs=[].concat(orgs||[]).filter(function(g){return g&&g.uuid&&(!Array.isArray(g.capabilities)||g.capabilities.indexOf("chat")>=0);});
      var had=o.has?o.has():{},wait=o.waiting?o.waiting():{},err=null,got=0;
      return orgs.reduce(function(p,g){return p.then(function(){return o.get("/api/organizations/"+g.uuid+"/chat_conversations");}).then(function(r){
        got++;var l=Array.isArray(r)?r:[].concat((r&&(r.data||r.conversations||r.chat_conversations))||[]);
        l.forEach(function(c){if(!c||!c.uuid||rows.some(function(x){return x.uuid===c.uuid;}))return;
          var at=Date.parse(c.updated_at||c.created_at||"")||0,name=String(c.name||""),h=had[c.uuid];
          var state=wait[c.uuid]?"wait":h==null?"":at>(+h||0)+NEWER?"new":"in",story=CHAT_TAG.test(name);
          rows.push({uuid:c.uuid,org:g.uuid,name:name,at:at,story:story,state:state,on:state==="new"||(story&&state==="")});});
      },function(e){err=e;});},Promise.resolve()).then(function(){if(!got)throw err||new Error("no chats were found in your account");});
    }).then(function(){rows.sort(function(a,b){return b.at-a.at;});
      var n=ticked().length,h=rows.filter(function(r){return r.state==="in";}).length;
      note=(n?"Ticked are the stories My Shelf hasn't got, and those with something new since. ":"Nothing new to bring. ")+(h?h+" in My Shelf already.":"");paint();},
    function(e){note="Your list of chats couldn't be read: "+((e&&e.message)||e);paint();});
  }
  function bring(){
    var todo=ticked().sort(function(a,b){return a.at-b.at;}),n=0,run={id:o.id(),n:todo.length};
    if(!todo.length||busy)return Promise.resolve();
    busy=true;stop=false;bad=[];
    var one=function(i){
      if(i>=todo.length||stop)return Promise.resolve();
      var r=todo[i];note="Reading "+(i+1)+" of "+todo.length+": "+(r.name||"a chat")+" …";paint();
      var go=function(tries){return o.read(r).then(function(packed){return o.keep(r,packed,run);}).then(function(){n++;r.on=false;r.state="wait";},function(e){
        var fast=/\b429\b/.test(String((e&&e.message)||e));
        if(tries>0&&!stop){if(fast){note="claude.ai asks for a pause. Going on in a moment: "+(i+1)+" of "+todo.length+".";paint();}return o.pause(fast?20000:1500).then(function(){return go(tries-1);});}
        bad.push(r.name||"a chat");});};
      return go(2).then(function(){return i+1<todo.length&&!stop?o.pause(700):null;}).then(function(){return one(i+1);});};
    return one(0).then(function(){busy=false;
      if(o.kept)o.kept(run,n);
      note=(n?"✓ "+n+" kept for My Shelf"+(stop&&n<todo.length?", then stopped":"")+". They go in while My Shelf is open in this browser.":"Nothing was kept.")+(bad.length?" "+bad.length+" couldn't be read, and stay ticked: "+bad.slice(0,6).join(", ")+(bad.length>6?" …":"")+".":"");paint();});
  }
  paint();
  return {el:box,load:load,bring:bring,rows:rows,shut:shut,say:function(t){note=t;paint();},note:function(){return note;}};
}

/* ┌─ ☁ THROUGH YOUR CLOUD ────────────────────────────────────────────────────┐
   │ With the button's key pasted in (cloudAsk: press and hold the 📚, or ☁ at  │
   │ the foot of the list of chats; kept as GIVE, "<function url>|<key>", from  │
   │ My Shelf's ⚙ Settings → 🔑 Keys and services → 🚪 A door for Claude), what  │
   │ a press keeps is POSTed to the door (cloudSend: ?ask=give, the key in      │
   │ x-door-give-key, the very item the inbox would hold) instead of waiting in │
   │ this browser's storage: the door writes it to the cloud as the row         │
   │ inbox:<id>, and whichever copy of My Shelf next syncs takes it (THE BUTTON │
   │ THROUGH THE CLOUD, in index.html). So the phone's Firefox needs no My     │
   │ Shelf open. The request goes through the manager (GM_xmlhttpRequest,       │
   │ @connect supabase.co): claude.ai's page may talk to nothing but claude.ai. │
   │ If the cloud refuses or can't be reached, the item is kept here as before  │
   │ and the note says so. Nothing is sent anywhere but to your own cloud.      │
   └────────────────────────────────────────────────────────────────────────────┘ */
(function(){
  "use strict";
  var KEY="myShelfApp",Q="myShelfInbox",HAS="myShelfHas",READ="myShelfRead",ONE="myShelfMany:",GIVE="myShelfGive",HEAR="myShelfHearFrom",WANT="myShelfYtWant",WALK="myShelfYtWalk",GIVE_MAX=3e6;
  var gv=function(k,d){try{return GM_getValue(k,d);}catch(e){return d;}};
  var sv=function(k,v){try{GM_setValue(k,v);}catch(e){}};
  var dv=function(k){try{GM_deleteValue(k);}catch(e){sv(k,"");}};
  var list=function(){return [].concat(gv(Q,[])||[]).filter(function(x){return x&&x.id;});};
  /* on My Shelf itself: remember where it is, let it see the button is here, and hand over what waits */
  /* where the button stands: a chat at claude.ai, a fic's page at AO3 or fanfiction.net, a video's at YouTube, or My Shelf itself */
  var SITE=/(^|\.)archiveofourown\.org$/.test(location.hostname)?"ao3":/(^|\.)fanfiction\.net$/.test(location.hostname)?"ffnet":/^(?:www|m)\.youtube\.com$/.test(location.hostname)?"yt":location.hostname==="claude.ai"?"claude":"";
  var cloudSend=function(item){return new Promise(function(ok,no){var g=gv(GIVE,""),i=g.lastIndexOf("|");
    if(!g||i<0||typeof GM_xmlhttpRequest!=="function")return no(new Error("no cloud"));
    GM_xmlhttpRequest({method:"POST",url:g.slice(0,i)+"?ask=give",headers:{"Content-Type":"application/json","x-door-give-key":g.slice(i+1)},data:JSON.stringify(item),timeout:40000,
      onload:function(x){if(x.status>=200&&x.status<300)ok(true);else{var m="";try{m=JSON.parse(x.responseText).error||"";}catch(e){}no(new Error(m||("your cloud answered "+x.status)));}},
      onerror:function(){no(new Error("your cloud couldn't be reached"));},ontimeout:function(){no(new Error("your cloud didn't answer"));}});});};
  /* ---- A SMALL PAGE OF ITS OWN ----
     The button needs My Shelf open in its browser once, for its key; after that a whole copy of the shelf stood there for
     nothing but the link that updates it. button.html is that link and what the button can say of itself (<html
     data-my-shelf-btn>: its version, whether it has its key, how many things wait in it), a test through the cloud, and a
     way to send what waits. It carries my-shelf-button, never my-shelf-app: nothing is laid on it and nothing forgotten
     but what the cloud has taken. */
  if(!SITE&&document.querySelector('meta[name="my-shelf-button"]')){
    var bp=document.documentElement;if(!gv(KEY,""))sv(KEY,location.origin+location.pathname.replace(/[^\/]*$/,""));
    var tell=function(){var v="";try{v=GM_info.script.version;}catch(e){}bp.setAttribute("data-my-shelf-btn",JSON.stringify({v:v,key:gv(GIVE,"").indexOf("|")>0,wait:list().length}));};
    var saidIt=function(t){bp.setAttribute("data-my-shelf-said",t);tell();};
    new MutationObserver(function(){var a=String(bp.getAttribute("data-my-shelf-ask")||"").split(":")[0];
      if(a==="test")cloudSend({id:"test"+Date.now().toString(36),here:"my-shelf-button-test",at:Date.now(),chat:"test",name:"test",quotes:[]}).then(function(){saidIt("\u2713 Your cloud took the test. The next My Shelf that syncs says that it came.");},function(e){saidIt("!The test didn't get through: "+((e&&e.message)||e)+".");});
      if(a==="send"){var q=list(),n=0,next=function(){var it=q.shift();if(!it){saidIt("\u2713 Sent: "+n+". They go in on whichever My Shelf next syncs.");return;}
          var x=Object.assign({},it);if(x.key){x.chat=gv(x.key,"");delete x.key;}
          if(!x.chat){next();return;}
          cloudSend(x).then(function(){if(it.key)dv(it.key);sv(Q,list().filter(function(y){return y.id!==it.id;}));n++;tell();next();},function(e){saidIt("!"+(n?n+" sent, then it stopped: ":"")+((e&&e.message)||e)+". The rest still waits here.");});};next();}
    }).observe(bp,{attributes:true,attributeFilter:["data-my-shelf-ask"]});
    tell();return;
  }
  if(!SITE){
    if(!document.querySelector('meta[name="my-shelf-app"]'))return;
    sv(KEY,location.origin+location.pathname.replace(/[^\/]*$/,""));
    var de=document.documentElement;de.setAttribute("data-my-shelf-chat","9");
    /* a chat of many waits under a key of its own (`key`): a few at a time, GIVE_MAX characters of them */
    var give=function(){var q=list(),out=[],size=0;
      for(var i=0;i<q.length;i++){var x=q[i];if(x.key){if(out.length&&size>GIVE_MAX)break;var c=gv(x.key,"");x=Object.assign({},x,{chat:c});delete x.key;}size+=String(x.chat||"").length;out.push(x);}
      if(out.length)de.setAttribute("data-my-shelf-inbox",JSON.stringify(out));else de.removeAttribute("data-my-shelf-inbox");};
    /* which chats My Shelf holds already, kept for the list at claude.ai */
    var has=function(){var h=de.getAttribute("data-my-shelf-chats");if(h!=null)sv(HAS,h);};
    new MutationObserver(function(){var t=de.getAttribute("data-my-shelf-took");if(t==null)return;de.removeAttribute("data-my-shelf-took");
      var ids=t.split(","),q=list();q.forEach(function(x){if(x.key&&ids.indexOf(x.id)>=0)dv(x.key);});
      sv(Q,q.filter(function(x){return ids.indexOf(x.id)<0;}));give();}).observe(de,{attributes:true,attributeFilter:["data-my-shelf-took"]});
    new MutationObserver(has).observe(de,{attributes:true,attributeFilter:["data-my-shelf-chats"]});has();
    /* the button's key, from My Shelf itself: made on any device, it travels with the shelf (THE BUTTON'S KEY TRAVELS WITH THE SHELF in index.html) */
    var key=function(){var k=de.getAttribute("data-my-shelf-give");if(k==null)return;if(k==="off"){if(gv(GIVE,""))dv(GIVE);return;}if(k.indexOf("|")>0&&gv(GIVE,"")!==k)sv(GIVE,k);};
    new MutationObserver(key).observe(de,{attributes:true,attributeFilter:["data-my-shelf-give"]});key();
    /* from which length a story listened to is noticed, in minutes, as chosen there (📚 WHAT YOU LISTENED TO, NOTICED) */
    var from=function(){var m=+de.getAttribute("data-my-shelf-hear")||0;if(m>=5&&m<=120&&+gv(HEAR,0)!==m)sv(HEAR,m);};
    new MutationObserver(from).observe(de,{attributes:true,attributeFilter:["data-my-shelf-hear"]});from();
    /* the videos whose words are not there yet — see 📚 MANY VIDEOS, A PRESS EACH */
    var want=function(){var w=de.getAttribute("data-my-shelf-ytwant");if(w!=null)sv(WANT,w.split(",").filter(function(x){return /^[\w-]{11}$/.test(x);}).slice(0,400));};
    new MutationObserver(want).observe(de,{attributes:true,attributeFilter:["data-my-shelf-ytwant"]});want();
    try{GM_addValueChangeListener(Q,function(n,o,v,remote){if(remote)give();});}catch(e){}
    document.addEventListener("visibilitychange",function(){if(!document.hidden)give();});
    give();
    return;
  }
  var W=(typeof unsafeWindow!=="undefined"&&unsafeWindow)?unsafeWindow:window;
  /* read with your sign-in: the page's own fetch, then the manager's request */
  var get=function(u){
    var abs=new URL(u,location.origin).href;
    return Promise.resolve().then(function(){return W.fetch(abs);}).then(function(r){
      if(!r.ok)throw new Error("claude.ai answered "+r.status);return r.text();}).then(function(t){return JSON.parse(t);})
    .catch(function(e){
      if(typeof GM_xmlhttpRequest!=="function")throw e;
      return new Promise(function(ok,no){GM_xmlhttpRequest({method:"GET",url:abs,headers:{"Accept":"application/json"},
        onload:function(x){if(x.status>=200&&x.status<300){try{ok(JSON.parse(x.responseText));}catch(er){no(er);}}else no(new Error("claude.ai answered "+x.status));},
        onerror:function(){no(e);}});});
    });
  };
  var btn=document.createElement("button");
  btn.type="button";btn.textContent="📚";btn.title="Bring this chat into My Shelf";btn.setAttribute("aria-label","Bring this chat into My Shelf");
  btn.style.cssText="position:fixed;right:10px;top:72px;z-index:2147483646;width:46px;height:46px;padding:0;border-radius:50%;border:2px solid #0f766e;background:#fff;color:#0f766e;font-size:22px;line-height:1;box-shadow:0 2px 8px rgba(0,0,0,.3);cursor:pointer";
  /* on a chat it brings that chat; anywhere else but the sign-in and the settings, it opens the list of them all */
  var onChat=function(){return /\/chat\/[0-9a-f-]{36}/.test(location.pathname);};
  /* a fic's page: a work at AO3, any chapter of a story at fanfiction.net — see 📚 A FIC, WHOLE, FROM ITS OWN PAGE */
  var onCom=function(){return SITE==="ffnet"&&/^\/community\/[^\/]+\/\d+/.test(location.pathname);};
  var onFic=function(){return SITE==="ao3"?/^\/works\/\d+/.test(location.pathname):SITE==="ffnet"?/^\/s\/\d+/.test(location.pathname):false;};
  /* a video's page at YouTube — see 📚 A STORY FROM YOUTUBE, FROM ITS OWN PAGE. The button stands at the foot there: at the top it lay on the picture */
  var onYt=function(){return SITE==="yt"&&(/^\/watch\b/.test(location.pathname)&&/[?&]v=[\w-]{11}/.test(location.search)||/^\/live\/[\w-]{11}/.test(location.pathname));},ytK={id:"",old:"",sig:"",end:""};
  var ytDay=function(){var x=new Date(),z=function(n){return (n<10?"0":"")+n;};return x.getFullYear()+"-"+z(x.getMonth()+1)+"-"+z(x.getDate());};
  if(SITE==="yt"){btn.style.top="auto";btn.style.bottom="84px";}
  var show=function(){if(SITE==="yt")try{var yS=onYt()?ytSee(document,location.href,W):{id:""};ytWatchOn(ytK,yS,onYt()?ytSig(document):"",ytDay());hearLook(yS);walkShow();}catch(e){}
    btn.style.display=SITE!=="claude"?(onFic()||onCom()||onYt()?"block":"none"):/^\/(?:login|settings|oauth|onboarding|share|artifact|code)\b/.test(location.pathname)?"none":"block";
    var t=onYt()?"Bring this story into My Shelf":onCom()?"Bring this community's list into My Shelf":SITE!=="claude"?"Bring this fic into My Shelf, whole":onChat()?"Bring this chat into My Shelf":"Bring many chats into My Shelf";if(btn.title!==t){btn.title=t;btn.setAttribute("aria-label",t);}};
  /* the words selected in the chat, kept a minute */
  var selNow=function(){try{return String(document.getSelection()||"").trim();}catch(e){return "";}};
  var lastSel="",lastAt=0,keepSel=function(){var t=selNow();if(t){lastSel=t;lastAt=Date.now();}};
  document.addEventListener("selectionchange",keepSel);
  btn.addEventListener("pointerdown",keepSel);
  btn.addEventListener("mousedown",function(e){e.preventDefault();});
  /* a press held, or the right button: the cloud setting — see ☁ THROUGH YOUR CLOUD */
  btn.addEventListener("contextmenu",function(e){e.preventDefault();cloudAsk();});
  /* a word beside the button: kept, and then, if My Shelf is open somewhere, taken */
  var note=document.createElement("div"),noteT=0,mine={};
  note.style.cssText="position:fixed;right:10px;top:124px;z-index:2147483646;max-width:min(300px,calc(100vw - 20px));padding:9px 12px;border-radius:12px;background:#0f766e;color:#fff;font:14px/1.35 system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.3);display:none";
  if(SITE==="yt"){note.style.top="auto";note.style.bottom="138px";}
  var say=function(t,ms){note.textContent=t;note.style.display="block";clearTimeout(noteT);noteT=setTimeout(function(){note.style.display="none";},ms||5000);};
  /* the button's key and the door it opens — see ☁ THROUGH YOUR CLOUD */
  var cloudOn=function(){return !!gv(GIVE,"");};
  var cloudAsk=function(){var was=gv(GIVE,""),v=prompt("☁ Send through your cloud: paste the button's key from My Shelf (⚙ Settings → 🔑 Keys and services → 🚪 A door for Claude → 📚 The button, through your cloud). Empty it to keep things in this browser instead.",was);
    /* only the plain characters a key and an address are made of: a phone's paste can carry invisible ones */
    if(v===null)return;v=String(v).replace(/[^\x21-\x7e]+/g,"");
    if(!v){dv(GIVE);say("☁ Off: what the button keeps waits in this browser until My Shelf is open here.");return;}
    /* the | between the address and the key is lost on the way through some phones' clipboards: the address
       ends in /door, and the key is what follows it, so the pair is read with or without the | and kept with it */
    v=v.replace(/%7C/gi,"|");var m=v.match(/^(https?:\/\/.+?\/door)[^A-Za-z0-9_-]*([A-Za-z0-9_-]{40,64})$/);if(m)v=m[1]+"|"+m[2];
    /* a paste that is not the key says what it was, so the wrong thing pasted can be told from a key copied short */
    if(!m){var bar=v.indexOf("|");
      var ver="";try{ver=" (button "+GM_info.script.version+")";}catch(e){}
      /* the door's own address, the one a Claude chat reads with, ends in /door?k= and is the line nearest to hand on the card */
      if(/\/door\?k=/.test(v)){alert("\ud83d\udcda That is the door's address"+ver+", the line Claude reads your shelf with: it has no |, and it cannot hand anything in. The button has a key of its own. On the same card (\u2699 Settings \u2192 \ud83d\udd11 Keys and services \u2192 \ud83d\udeaa A door for Claude), open \ud83d\udcda The button, through your cloud at the foot, press \ud83d\udd11 Make the button's key, then \ud83d\udccb Copy the button's key, and paste that here.");return;}
      alert("📚 That isn't the button's key"+ver+". It got "+v.length+" characters"+(bar<0?", with no | in them":", "+(v.length-bar-1)+" after the |")+", starting \u201c"+v.slice(0,24)+"\u2026\u201d. The key is the whole line that \ud83d\udccb Copy the button's key copied, in \u2699 Settings \u2192 \ud83d\udd11 Keys and services \u2192 \ud83d\udeaa A door for Claude: https://\u2026/functions/v1/door, a |, then 43 letters.");return;}
    sv(GIVE,v);say("☁ On: what the button keeps goes through your cloud, into its story on whichever copy of My Shelf next syncs.");};
  var keepHere=function(item,sel){var q=list(),old=null;
    for(var i=0;i<q.length;i++)if(q[i].here===item.here)old=q[i];
    if(old){old.id=item.id;old.at=item.at;old.chat=item.chat;if(sel)old.quotes=[].concat(old.quotes||[],[sel]);}
    else q.push(item);
    sv(Q,q);mine={};mine[item.id]=1;};
  var keep=function(sel){return function(packed){
    var here=location.href.split("?")[0].split("#")[0],id=Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    var item={id:id,here:here,at:Date.now(),chat:packed,quotes:sel?[sel]:[]};
    if(cloudOn()){cloudSend(item).then(function(){say(sel?"☁ Sent to your cloud: the quote, and the chat's new chapters, go into its story on whichever copy of My Shelf next syncs.":"☁ Sent to your cloud: the chat's new chapters go into its story on whichever copy of My Shelf next syncs.");},
      function(e){keepHere(item,sel);say("📚 Kept here instead ("+((e&&e.message)||e)+"): it goes into its story when My Shelf is open in this browser.");});return id;}
    keepHere(item,sel);
    say((sel?"❝ Kept in this browser: the quote, and the chat's new chapters, go into its story when My Shelf is open here.":"📚 Kept in this browser: the chat's new chapters go into its story when My Shelf is open here.")+" Not sent to your cloud: this browser's button has no key yet. Make it once in My Shelf (⚙ Settings → 🔑 Keys and services → 🚪 A door for Claude → 📚 The button, through your cloud), then open My Shelf in this browser: the button takes it by itself.");
    return id;};};
  /* a whole fic waits like one chat of many, under a key of its own, marked fic */
  var ficHere=function(packed,here,id){var q=list();
    sv(ONE+id,packed);if(gv(ONE+id,"")!==packed)throw new Error("this browser wouldn't keep it");
    q.filter(function(x){return x.here===here&&x.key;}).forEach(function(x){dv(x.key);});
    q=q.filter(function(x){return x.here!==here;});q.push({id:id,here:here,at:Date.now(),key:ONE+id,fic:1,quotes:[]});sv(Q,q);
    mine={};mine[id]=1;return id;};
  var keepFic=function(packed,here){var id=Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    if(cloudOn())return cloudSend({id:id,here:here,at:Date.now(),fic:1,chat:packed,quotes:[]}).then(function(){say("☁ Sent to your cloud: the whole fic goes onto your shelf, with its file, on whichever copy of My Shelf next syncs.");return id;},
      function(e){ficHere(packed,here,id);say("📚 Kept here instead ("+((e&&e.message)||e)+"): the whole fic goes onto your shelf when My Shelf is open in this browser.");return id;});
    ficHere(packed,here,id);say("📚 Kept in this browser: the whole fic goes onto your shelf, with its file, when My Shelf is open here. Not sent to your cloud: this browser's button has no key yet. Make it once in My Shelf (⚙ Settings → 🔑 Keys and services → 🚪 A door for Claude → 📚 The button, through your cloud), then open My Shelf in this browser: the button takes it by itself.");return id;};
  var busyFic=false,C=null;
  var packIt=function(data){return new Response(new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer().then(function(buf){
    var b=new Uint8Array(buf),s="";for(var i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");});};
  /* what was listened to with no press — see 📚 WHAT YOU LISTENED TO, NOTICED */
  var HEARD="myShelfHeard",hear={H:null,mine:{},saved:0,busy:false,wait:0};
  var hearPut=function(){if(!hear.H)return;var T=gv(HEARD,{})||{},k;for(k in hear.mine)if(hear.H[k])T[k]=hear.H[k];
    hear.H=ytHearCut(T);hear.mine={};hear.saved=Date.now();sv(HEARD,hear.H);};
  var hearSend=function(id){var e=hear.H[id],first=e.s==null,at=e.at,end=e.end||"";hear.busy=true;
    packIt({myShelfFic:1,v:1,html:"",heard:ytHearGive(id,e)}).then(function(packed){
      var n=Date.now().toString(36)+Math.random().toString(36).slice(2,7),here="https://www.youtube.com/watch?v="+id+"#heard",keepIt=function(){ficHere(packed,here,n);mine={};};
      return cloudOn()?cloudSend({id:n,here:here,at:Date.now(),fic:1,chat:packed,quotes:[]}).catch(keepIt):keepIt();
    }).then(function(){e.s=at;e.se=end;hear.H[id]=e;hear.mine[id]=1;hearPut();
      if(first)say("📚 Noted: “"+String(e.t).slice(0,80)+"” waits for you in My Shelf, on ▶ Heard on YouTube under ＋ Add book.",7000);},
      function(){hear.wait=Date.now()+300000;}).then(function(){hear.busy=false;});};
  var hearLook=function(S){
    if(!cloudOn()&&!gv(KEY,""))return;
    var now=Date.now();if(!hear.H)hear.H=gv(HEARD,{})||{};
    var from=60*(+gv(HEAR,0)||0);if(ytHear(hear.H,ytK,S,now,ytDay(),from))hear.mine[S.id]=1;
    if(now-hear.saved>15000&&Object.keys(hear.mine).length)hearPut();
    if(hear.busy||busyFic||now<hear.wait)return;
    var id=Object.keys(hear.H).filter(function(k){return ytHearDue(hear.H[k],now,from);})[0];if(id)hearSend(id);};
  /* one that was pressed is on the shelf: from then on only how far it is heard is told, and no note */
  var hearPressed=function(d){if(!hear.H)hear.H=gv(HEARD,{})||{};
    hear.H[d.id]=Object.assign({p:0,at:d.at,d0:d.day,day:d.day,c:Date.now(),t:d.title,ch:d.ch,cu:d.chUrl,len:d.len},hear.H[d.id]||{},{s:d.at,se:d.end?d.day:""});hear.mine[d.id]=1;hearPut();};
  if(SITE==="yt")window.addEventListener("pagehide",function(){if(Object.keys(hear.mine).length)hearPut();});
  /* going through many videos — see 📚 MANY VIDEOS, A PRESS EACH. A round is kept half a day, so a page loaded anew goes on with it */
  var walk=null,walkBar=null,walkQuiet={},walkGo=0;
  if(SITE==="yt"){walk=gv(WALK,null);if(!walk||!walk.at||Date.now()-walk.at>43200000)walk=null;
    if(/my-shelf-words/.test(location.hash)&&!walk){walk={at:Date.now(),done:{}};sv(WALK,walk);}}
  var walkId=function(){return (location.search.match(/[?&]v=([\w-]{11})/)||[])[1]||"";};
  var walkNow=function(){return ytWalkOn(gv(WANT,[]),walk.done,walkId());};
  var walkEnd=function(){walk=null;dv(WALK);clearTimeout(walkGo);if(walkBar)walkBar.remove();walkBar=null;};
  var walkNext=function(ms){var n=walkNow();clearTimeout(walkGo);if(!n.next){say("📚 That was the last one. "+n.taken+" with their words"+(n.none?", "+n.none+" that have none":"")+".",20000);walkEnd();return;}
    walkGo=setTimeout(function(){if(walk)location.href="https://"+location.hostname+"/watch?v="+n.next+"#my-shelf-words";},ms);};
  var walkMark=function(id,v){if(!walk)return;walk.done[id]=v;walk.at=Date.now();sv(WALK,walk);};
  var walkShow=function(){
    if(!walk||!onYt()){if(walkBar)walkBar.style.display="none";return;}
    if(!walkBar){walkBar=document.createElement("div");walkBar.style.cssText="position:fixed;right:66px;bottom:84px;z-index:2147483646;display:flex;align-items:center;gap:8px;height:46px;box-sizing:border-box;padding:0 8px 0 14px;border-radius:23px;border:2px solid #0f766e;background:#fff;color:#134e4a;font:14px/1.2 system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.3);max-width:calc(100vw - 86px)";
      var t=document.createElement("span"),b=function(s,f){var e=document.createElement("button");e.type="button";e.textContent=s;e.style.cssText="border:0;border-radius:15px;padding:7px 10px;background:#ccfbf1;color:#134e4a;font:600 13px system-ui,sans-serif;cursor:pointer;white-space:nowrap";e.addEventListener("click",f);return e;};
      walkBar.appendChild(t);walkBar.appendChild(b("Skip ›",function(){if(busyFic)return;walkMark(walkId(),3);walkNext(0);}));walkBar.appendChild(b("■ Stop",function(){walkEnd();}));(document.body||document.documentElement).appendChild(walkBar);}
    var id=walkId(),n=walkNow(),s=(walk.done[id]?"Opening the next…":"Press 📚 →")+" "+n.left+" left";walkBar.style.display="flex";if(walkBar.firstChild.textContent!==s)walkBar.firstChild.textContent=s;
    /* the video begins by itself on every page opened: stopped once, so that ten of them don't talk; ▶ plays it as ever */
    var v=document.querySelector("video.html5-main-video,#movie_player video,video");if(v&&id&&!walkQuiet[id]&&!v.paused&&v.currentTime>0){walkQuiet[id]=1;try{v.pause();}catch(e){}}};
  /* a video goes the road a fic goes, with `yt` in the pack — see 📚 A STORY FROM YOUTUBE, FROM ITS OWN PAGE */
  var ytGo=function(){if(busyFic)return;busyFic=true;btn.textContent="⏳";var free=function(){busyFic=false;btn.textContent="📚";};
    ytPress({doc:document,here:function(){return location.href;},win:W,K:ytK,day:ytDay,say:function(t){say(t,30000);},pause:function(ms){return new Promise(function(r){setTimeout(r,ms);});}}).then(function(d){
      return packIt({myShelfFic:1,v:1,html:"",yt:d}).then(function(packed){
        var id=Date.now().toString(36)+Math.random().toString(36).slice(2,7),here="https://www.youtube.com/watch?v="+d.id,name="“"+d.title.slice(0,80)+"”";
        var w=d.words?"":d.none==="button"?" Its words didn't come: YouTube's Show transcript button isn't on the page, and some videos have none. If you can open the transcript yourself, do, and press 📚 again.":" Its words didn't come: the transcript stayed empty. Open it yourself, wait for its lines, and press 📚 again.";
        /* in a round the next one opens by itself; one whose lines stayed empty is kept open, to be tried again or skipped */
        var done=function(t){say(t+w,w?16000:7000);hearPressed(d);if(walk&&(d.words||d.none==="button")){walkMark(d.id,d.words?1:2);walkNext(1600);}};
        if(cloudOn())return cloudSend({id:id,here:here,at:Date.now(),fic:1,chat:packed,quotes:[]}).then(function(){done("☁ Sent to your cloud: "+name+(d.end?", heard to its end,":"")+" goes onto your shelf on whichever copy of My Shelf next syncs.");},
          function(e){ficHere(packed,here,id);done("📚 Kept here instead ("+((e&&e.message)||e)+"): "+name+" goes onto your shelf when My Shelf is open in this browser.");});
        ficHere(packed,here,id);done("📚 Kept in this browser: "+name+" goes onto your shelf when My Shelf is open here.");});
    }).then(free,function(e){free();say("📚 "+((e&&e.message)||e),16000);});};
  /* a community's list — see 📚 A COMMUNITY'S LIST, PAGE BY PAGE */
  var com=function(){if(C)return;var at="mscom:";
    C=comWalk({here:location.href,load:function(id){return gv(at+id,null);},save:function(id,v){if(v)sv(at+id,v);else dv(at+id);},closed:function(){C=null;},
      pause:function(ms){return new Promise(function(r){setTimeout(r,ms);});},
      get:function(url){return W.fetch(new URL(url,location.origin).href,{credentials:"include"}).then(function(r){return r.text().then(function(t){return {status:r.status,text:t};});});},
      send:function(L){return packIt({myShelfFic:1,v:1,html:"",list:L}).then(function(packed){
        var id=Date.now().toString(36)+Math.random().toString(36).slice(2,7),here="https://www.fanfiction.net/community/x/"+L.id+"/#"+L.pages[0];
        if(cloudOn())return cloudSend({id:id,here:here,at:Date.now(),fic:1,chat:packed,quotes:[]}).catch(function(){ficHere(packed,here,id);});
        ficHere(packed,here,id);});}});
    (document.body||document.documentElement).appendChild(C.el);};
  try{GM_addValueChangeListener(Q,function(n,o,v,remote){if(!remote)return;var q=[].concat(v||[]);
    for(var k in mine)if(!q.some(function(x){return x&&x.id===k;})){delete mine[k];say("✓ It's in My Shelf.");}});}catch(e){}
  /* the list of every chat — see 📚 MANY CHATS AT ONCE */
  var M=null,manyRun=null;
  var chatId=function(u){var m=/\/chat\/([0-9a-f-]{36})/.exec(String(u||""));return m?m[1]:"";};
  var many=function(app){
    if(M)return;
    /* one chat, read as the bookmark reads it, from the account it was listed in; a failure is told, not an alert */
    var read=function(r){return new Promise(function(ok,no){var was=window.__chatTest,last=null;window.__chatTest=true;
      Promise.resolve(chatMark(app,"https://claude.ai/chat/"+r.uuid,function(u){return u==="/api/organizations"?Promise.resolve([{uuid:r.org}]):get(u).catch(function(e){last=e;throw e;});},"",function(p){ok(p);return true;}))
        .then(function(x){var e=window.__chatTest;window.__chatTest=was;if(!x)no(last||new Error(typeof e==="string"?e:"it couldn't be read"));});});};
    M=chatMany({get:get,read:read,id:function(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7);},
      /* the chats My Shelf holds, each with the newest thing in its story; what was read here last counts too,
         or a chat that was only renamed since would say "new since" for good */
      has:function(){var h={},w=gv(READ,{})||{};try{h=JSON.parse(gv(HAS,"")||"{}")||{};}catch(e){}Object.keys(h).forEach(function(k){h[k]=Math.max(+h[k]||0,+w[k]||0);});return h;},
      waiting:function(){var w={};list().forEach(function(x){var i=chatId(x.here);if(i)w[i]=1;});return w;},
      pause:function(ms){return new Promise(function(r){setTimeout(r,ms);});},
      open:function(){window.open(app,"_blank");},
      keep:function(r,packed,run){var id=Date.now().toString(36)+Math.random().toString(36).slice(2,7),here="https://claude.ai/chat/"+r.uuid;
        var here_=function(){sv(ONE+id,packed);
          if(gv(ONE+id,"")!==packed)throw new Error("this browser wouldn't keep it");
          var q=list();q.filter(function(x){return x.here===here&&x.key;}).forEach(function(x){dv(x.key);});
          q=q.filter(function(x){return !(x.here===here&&x.key);});q.push({id:id,here:here,at:Date.now(),key:ONE+id,many:run.id,of:run.n,quotes:[]});sv(Q,q);};
        var read=function(){var w=gv(READ,{})||{};w[r.uuid]=r.at;sv(READ,w);};
        /* through the cloud when the button has its key; here when the cloud won't take it — see ☁ THROUGH YOUR CLOUD */
        if(cloudOn())return cloudSend({id:id,here:here,at:Date.now(),chat:packed,many:run.id,of:run.n,quotes:[]}).then(function(){run.cloud=(run.cloud||0)+1;read();},function(e){run.err=(e&&e.message)||String(e);here_();read();});
        here_();read();},
      kept:function(run,n){manyRun=n?run.id:null;
        if(run.cloud)setTimeout(function(){if(M)M.say("☁ "+run.cloud+" of "+n+" sent through your cloud: they go into their stories on whichever copy of My Shelf next syncs"+(run.cloud<n?"; the rest wait here for My Shelf in this browser ("+(run.err||"your cloud couldn't be reached")+").":"."));},0);},
      cloud:function(){cloudAsk();if(M)M.say(cloudOn()?"☁ Through your cloud: on. What Bring reads goes into your cloud, not this browser.":"☁ Through your cloud: off. What Bring reads waits here for My Shelf in this browser.");},
      cloudOn:cloudOn,
      closed:function(){M=null;}});
    (document.body||document.documentElement).appendChild(M.el);M.load();
  };
  /* all of them taken: the list says so */
  try{GM_addValueChangeListener(Q,function(n,o,v,remote){if(!remote||!M||!manyRun)return;var left=[].concat(v||[]).filter(function(x){return x&&x.many===manyRun;}).length;
    M.say(left?left+" still on their way into My Shelf …":"✓ They are in My Shelf.");if(!left)manyRun=null;});}catch(e){}
  btn.addEventListener("click",function(){
    var app=gv(KEY,"");
    if(!app){alert("📚 Open My Shelf once in this browser first, so the button knows where it is. Then press it again here.");return;}
    if(onCom()){com();return;}
    if(SITE==="yt"){ytGo();return;}
    if(SITE!=="claude"){if(busyFic)return;busyFic=true;btn.textContent="⏳";
      Promise.resolve().then(function(){return ficMark(SITE,location.href,document,function(t){btn.textContent=t;},keepFic);})
        .then(function(){busyFic=false;btn.textContent="📚";},function(e){busyFic=false;btn.textContent="📚";alert("📚 My Shelf couldn't read this fic: "+((e&&e.message)||e));});return;}
    if(!onChat()){many(app);return;}
    var sel=selNow()||(Date.now()-lastAt<60000?lastSel:"");lastSel="";
    btn.textContent="⏳";
    Promise.resolve(chatMark(app,location.href,get,sel,keep(sel))).then(function(){btn.textContent="📚";},function(){btn.textContent="📚";});
  });
  (document.body||document.documentElement).appendChild(btn);(document.body||document.documentElement).appendChild(note);
  show();setInterval(show,1000);
})();
