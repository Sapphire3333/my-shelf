// ==UserScript==
// @name         My Shelf: bring a Claude chat in
// @namespace    my-shelf
// @version      2026.12.9.3
// @description  A 📚 button at claude.ai: on a chat it keeps the chat's new chapters, and any words selected as a quote, for My Shelf; on your list of chats it brings many at once. For Firefox on a phone or a computer, with Tampermonkey or Violentmonkey.
// @match        https://claude.ai/*
// @match        https://*.github.io/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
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
      if(o.open)foot.appendChild(btn("","Open My Shelf",o.open));}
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

(function(){
  "use strict";
  var KEY="myShelfApp",Q="myShelfInbox",HAS="myShelfHas",READ="myShelfRead",ONE="myShelfMany:",GIVE_MAX=3e6;
  var gv=function(k,d){try{return GM_getValue(k,d);}catch(e){return d;}};
  var sv=function(k,v){try{GM_setValue(k,v);}catch(e){}};
  var dv=function(k){try{GM_deleteValue(k);}catch(e){sv(k,"");}};
  var list=function(){return [].concat(gv(Q,[])||[]).filter(function(x){return x&&x.id;});};
  /* on My Shelf itself: remember where it is, let it see the button is here, and hand over what waits */
  if(location.hostname!=="claude.ai"){
    if(!document.querySelector('meta[name="my-shelf-app"]'))return;
    sv(KEY,location.origin+location.pathname.replace(/[^\/]*$/,""));
    var de=document.documentElement;de.setAttribute("data-my-shelf-chat","3");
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
  var show=function(){btn.style.display=/^\/(?:login|settings|oauth|onboarding|share|artifact|code)\b/.test(location.pathname)?"none":"block";
    var t=onChat()?"Bring this chat into My Shelf":"Bring many chats into My Shelf";if(btn.title!==t){btn.title=t;btn.setAttribute("aria-label",t);}};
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
        sv(ONE+id,packed);
        if(gv(ONE+id,"")!==packed)throw new Error("this browser wouldn't keep it");
        var q=list();q.filter(function(x){return x.here===here&&x.key;}).forEach(function(x){dv(x.key);});
        q=q.filter(function(x){return !(x.here===here&&x.key);});q.push({id:id,here:here,at:Date.now(),key:ONE+id,many:run.id,of:run.n,quotes:[]});sv(Q,q);
        var w=gv(READ,{})||{};w[r.uuid]=r.at;sv(READ,w);},
      kept:function(run,n){manyRun=n?run.id:null;},
      closed:function(){M=null;}});
    (document.body||document.documentElement).appendChild(M.el);M.load();
  };
  /* all of them taken: the list says so */
  try{GM_addValueChangeListener(Q,function(n,o,v,remote){if(!remote||!M||!manyRun)return;var left=[].concat(v||[]).filter(function(x){return x&&x.many===manyRun;}).length;
    M.say(left?left+" still on their way into My Shelf …":"✓ They are in My Shelf.");if(!left)manyRun=null;});}catch(e){}
  btn.addEventListener("click",function(){
    var app=gv(KEY,"");
    if(!app){alert("📚 Open My Shelf once in this browser first, so the button knows where it is. Then press it again here.");return;}
    if(!onChat()){many(app);return;}
    var sel=selNow()||(Date.now()-lastAt<60000?lastSel:"");lastSel="";
    btn.textContent="⏳";
    Promise.resolve(chatMark(app,location.href,get,sel,keep(sel))).then(function(){btn.textContent="📚";},function(){btn.textContent="📚";});
  });
  (document.body||document.documentElement).appendChild(btn);(document.body||document.documentElement).appendChild(note);
  show();setInterval(show,1000);
})();
