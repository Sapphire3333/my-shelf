// ==UserScript==
// @name         My Shelf: bring a Claude chat in
// @namespace    my-shelf
// @version      2026.12.7
// @description  A 📚 button on a chat at claude.ai that brings the chat's chapters into My Shelf, as the 🤖 bookmark does on a computer. For a phone's Firefox, with Tampermonkey or Violentmonkey.
// @match        https://claude.ai/*
// @match        https://*.github.io/*
// @grant        GM_getValue
// @grant        GM_setValue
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
   │ The chat is read with your own claude.ai sign-in: the page's own fetch     │
   │ first, the userscript manager's request if that is refused. Nothing is     │
   │ sent anywhere but to claude.ai and then to your My Shelf.                  │
   └────────────────────────────────────────────────────────────────────────────┘ */
function chatMark(app,here,get,sel){
  if(sel==null)try{sel=String(window.getSelection()||"");}catch(e){sel="";}
  sel=String(sel||"").replace(/\r/g,"").replace(/^\s+|\s+$/g,"").slice(0,5000);
  var test=!!window.__chatTest,w=null;if(!test)try{w=window.open("","myShelfFromChat");}catch(e){}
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
    var to=app+"#claudechat="+btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
    if(test)return to;
    if(w&&!w.closed)w.location.href=to;else location.href=to;
  }).catch(function(e){fail("My Shelf couldn't read this chat: "+((e&&e.message)||e));return null;});
}

(function(){
  "use strict";
  var KEY="myShelfApp";
  var gv=function(k,d){try{return GM_getValue(k,d);}catch(e){return d;}};
  var sv=function(k,v){try{GM_setValue(k,v);}catch(e){}};
  /* on My Shelf itself: remember where it is, and let it see the button is here */
  if(location.hostname!=="claude.ai"){
    if(!document.querySelector('meta[name="my-shelf-app"]'))return;
    sv(KEY,location.origin+location.pathname.replace(/[^\/]*$/,""));
    document.documentElement.setAttribute("data-my-shelf-chat","1");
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
  btn.addEventListener("click",function(){
    var app=gv(KEY,"");
    if(!app){alert("📚 Open My Shelf once in this browser first, so the button knows where it is. Then press it again here.");return;}
    var sel=selNow()||(Date.now()-lastAt<60000?lastSel:"");lastSel="";
    btn.textContent="⏳";
    Promise.resolve(chatMark(app,location.href,get,sel)).then(function(){btn.textContent="📚";},function(){btn.textContent="📚";});
  });
  (document.body||document.documentElement).appendChild(btn);
  show();setInterval(show,1000);
})();
