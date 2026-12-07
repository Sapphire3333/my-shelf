// ==UserScript==
// @name         My Shelf: bring a Claude chat in
// @namespace    my-shelf
// @version      2026.12.7.1
// @description  A 📚 button on a chat at claude.ai that keeps the chat's new chapters, and any words selected as a quote, for My Shelf without opening it. For Firefox on a phone or a computer, with Tampermonkey or Violentmonkey.
// @match        https://claude.ai/*
// @match        https://*.github.io/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      claude.ai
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
    var path=[],cur=by[c.current_leaf_message_uuid],seen={};
    while(cur&&!seen[cur.uuid]){seen[cur.uuid]=1;path.unshift(cur);cur=by[cur.parent_message_uuid];}
    if(path.length<2)path=all;
    var text=function(x){if(typeof x.text==="string"&&x.text)return x.text;return [].concat(x.content||[]).filter(function(k){return k&&k.type==="text";}).map(function(k){return k.text||"";}).join("\n\n");};
    var data={myShelfChat:1,v:2,quote:sel,here:here.split("?")[0],name:c.name||"",created_at:c.created_at||"",updated_at:c.updated_at||"",all:all.length,
      chat_messages:path.map(function(x){return {sender:x.sender,text:text(x),created_at:x.created_at||""};})};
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

(function(){
  "use strict";
  var KEY="myShelfApp",Q="myShelfInbox";
  var gv=function(k,d){try{return GM_getValue(k,d);}catch(e){return d;}};
  var sv=function(k,v){try{GM_setValue(k,v);}catch(e){}};
  var list=function(){return [].concat(gv(Q,[])||[]).filter(function(x){return x&&x.id;});};
  /* on My Shelf itself: remember where it is, let it see the button is here, and hand over what waits */
  if(location.hostname!=="claude.ai"){
    if(!document.querySelector('meta[name="my-shelf-app"]'))return;
    sv(KEY,location.origin+location.pathname.replace(/[^\/]*$/,""));
    var de=document.documentElement;de.setAttribute("data-my-shelf-chat","2");
    var give=function(){var q=list();if(q.length)de.setAttribute("data-my-shelf-inbox",JSON.stringify(q));else de.removeAttribute("data-my-shelf-inbox");};
    new MutationObserver(function(){var t=de.getAttribute("data-my-shelf-took");if(t==null)return;de.removeAttribute("data-my-shelf-took");
      var ids=t.split(",");sv(Q,list().filter(function(x){return ids.indexOf(x.id)<0;}));give();}).observe(de,{attributes:true,attributeFilter:["data-my-shelf-took"]});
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
  var show=function(){btn.style.display=/\/chat\/[0-9a-f-]{36}/.test(location.pathname)?"block":"none";};
  /* the words selected in the chat, kept a minute */
  var selNow=function(){try{return String(document.getSelection()||"").trim();}catch(e){return "";}};
  var lastSel="",lastAt=0,keepSel=function(){var t=selNow();if(t){lastSel=t;lastAt=Date.now();}};
  document.addEventListener("selectionchange",keepSel);
  btn.addEventListener("pointerdown",keepSel);
  btn.addEventListener("mousedown",function(e){e.preventDefault();});
  /* a word beside the button: kept, and then, if My Shelf is open somewhere, taken */
  var note=document.createElement("div"),noteT=0,mine={};
  note.style.cssText="position:fixed;right:10px;top:124px;z-index:2147483646;max-width:min(300px,calc(100vw - 20px));padding:9px 12px;border-radius:12px;background:#0f766e;color:#fff;font:14px/1.35 system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.3);display:none";
  var say=function(t){note.textContent=t;note.style.display="block";clearTimeout(noteT);noteT=setTimeout(function(){note.style.display="none";},5000);};
  var keep=function(sel){return function(packed){
    var here=location.href.split("?")[0].split("#")[0],q=list(),id=Date.now().toString(36)+Math.random().toString(36).slice(2,7),old=null;
    for(var i=0;i<q.length;i++)if(q[i].here===here)old=q[i];
    if(old){old.id=id;old.at=Date.now();old.chat=packed;if(sel)old.quotes=[].concat(old.quotes||[],[sel]);}
    else q.push({id:id,here:here,at:Date.now(),chat:packed,quotes:sel?[sel]:[]});
    sv(Q,q);mine={};mine[id]=1;
    say(sel?"❝ Kept for My Shelf: the quote, and the chat's new chapters, go into its story when My Shelf is open.":"📚 Kept for My Shelf: the chat's new chapters go into its story when My Shelf is open.");
    return id;};};
  try{GM_addValueChangeListener(Q,function(n,o,v,remote){if(!remote)return;var q=[].concat(v||[]);
    for(var k in mine)if(!q.some(function(x){return x&&x.id===k;})){delete mine[k];say("✓ It's in My Shelf.");}});}catch(e){}
  btn.addEventListener("click",function(){
    var app=gv(KEY,"");
    if(!app){alert("📚 Open My Shelf once in this browser first, so the button knows where it is. Then press it again here.");return;}
    var sel=selNow()||(Date.now()-lastAt<60000?lastSel:"");lastSel="";
    btn.textContent="⏳";
    Promise.resolve(chatMark(app,location.href,get,sel,keep(sel))).then(function(){btn.textContent="📚";},function(){btn.textContent="📚";});
  });
  (document.body||document.documentElement).appendChild(btn);(document.body||document.documentElement).appendChild(note);
  show();setInterval(show,1000);
})();
