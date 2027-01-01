/* The guide's pictures: what each one shows, and the things its numbered
   lines point at. shoot.py runs this in a fresh page of the app
   (index.html?db=smoke, its own throwaway database) for every picture and
   both devices, then calls __guideShot(name).

   A SHOT is { at(dev) → {clip, spots} }, async, run after the shelf below is
   seeded and the screen is drawn:
     clip   the element (or a list of them) the picture is cut around, or a
            rect {x,y,w,h} in the window's pixels; pad() widens it
     spots  {key: element} — the things a page's numbered lines can point at.
            A page names the keys it wants (GUIDE in index.html), so one
            picture of a menu serves every item on it.
   Everything on the shelf is invented. Nothing here may ever name a real
   book, author, song or anything off the owner's own shelf. */
(() => {
const wait = ms => new Promise(r => setTimeout(r, ms));
const $ = (s, root) => (root || document).querySelector(s);
const until = async (f, ms = 4000) => { const t = Date.now(); let v; while (!(v = f()) && Date.now() - t < ms) await wait(60); return v; };
const $$ = (s, root) => [...(root || document).querySelectorAll(s)];
/* the bottom of whatever stays stuck at the top of the window (the tab bar
   once the page has scrolled), and the top of whatever is fixed at its foot
   (a phone's tab bar): a picture is cut between the two */
const pinned = (y, pick) => { let v = null;
  for (const x of [innerWidth * .2, innerWidth * .5, innerWidth * .8])
    for (const e of document.elementsFromPoint(x, y))
      for (let a = e; a && a !== document.documentElement; a = a.parentElement) {
        const p = getComputedStyle(a).position;
        if (p === "sticky" || p === "fixed") { const r = a.getBoundingClientRect(); v = v == null ? pick(r) : (pick === top ? Math.max(v, pick(r)) : Math.min(v, pick(r))); break; } }
  return v; };
function top(r) { return r.bottom; }
function foot(r) { return r.top; }
const stuckTop = () => scrollY > 0 ? (pinned(3, top) || 0) : 0;
const stuckFoot = () => { const v = pinned(innerHeight - 3, foot); return v == null || v < innerHeight / 2 ? innerHeight : v; };
/* scroll so the thing stands just under what is stuck at the top */
/* how far down the bars that stay at the top reach, on a page scrolled a little */
const topBars = () => { let y = 2; for (let i = 0; i < 5; i++) { let e = document.elementFromPoint(innerWidth / 2, y); while (e && !/fixed|sticky/.test(getComputedStyle(e).position)) e = e.parentElement; if (!e) break; const b = e.getBoundingClientRect().bottom; if (b <= y || b > innerHeight / 3) break; y = b + 2; } return y; };
/* under those bars, whatever they are */
const placeUnder = async (el, gap = 8) => { await place(el, 90); await place(el, topBars() + gap); };
const place = async (el, gap = 14) => {
  /* behind a door of 🕹 Games, or in a fold of Today: opened first */
  if (!el.getClientRects().length) { gDoorFor(el); const f = el.closest("details"); if (f) f.open = true; await wait(500); }
  el.scrollIntoView({ block: "start" }); await wait(200); window.scrollBy(0, -(stuckTop() + gap)); await wait(400);
  /* the bar that slides back in as the page is scrolled up is let clear of it */
  for (let i = 0; i < 3; i++) { const d = topBars() + Math.min(gap, 10) - el.getBoundingClientRect().top; if (d < 2 || scrollY <= 0) break; window.scrollBy(0, -d); await wait(300); } };
const placeClear = place;
const need = (s, root) => { const e = $(s, root); if (!e) throw new Error("not on the screen: " + s); return e; };

/* ---- the made-up shelf ---- */
const T = [
  ["The Lantern Keeper", "Mira Vantwell", "reading", ["Fantasy"], 412, 9],
  ["Salt and Meridian", "Oskar Dellamere", "finished", ["Literary fiction"], 288, 8],
  ["A Harbour of Small Lights", "Ines Kowalczyk", "want", ["Romance"], 344],
  ["The Orchard Cipher", "Tobias Rennick", "finished", ["Mystery"], 376, 7],
  ["Ember Road", "Hollis Graye", "want", ["Science fiction"], 502],
  ["Willow, Winter", "Ada Brennagh", "finished", ["Literary fiction"], 198, 10],
  ["The Cinder Atlas", "Mira Vantwell", "want", ["Fantasy"], 455],
  ["Quill and Marrow", "Pell Ashby", "reading", ["Horror"], 310],
  ["Night Trains to Nowhere", "Corin Sallow", "finished", ["Travel"], 264, 6],
  ["The Hollow Tide", "Hollis Graye", "finished", ["Science fiction"], 390, 8],
  ["Paper Moons", "Lio Marchetti", "finished", ["Poetry"], 112, 8],
  ["A Field Guide to Quiet", "Ada Brennagh", "want", ["Nonfiction"], 240],
];
window.__guideSeed = async (dev) => {
  const au = $("#auLocal");
  if (au) { au.click(); await wait(900); }
  /* nothing pops up over a picture: the medals' first count, their toasts,
     the owl's remarks (a fresh shelf earns a few medals the moment it is seeded) */
  try { achXpCard = () => {}; achToast = () => {}; owlSay = () => {}; } catch (e) {}
  if (!$("#guideHush")) { const s = document.createElement("style"); s.id = "guideHush"; s.textContent = "#achToastHost{display:none!important}"; document.head.append(s); }
  /* in memory only, like the sweep's stand-ins: nothing calls a save */
  settings.fontScale = dev === "ph" ? 132 : 135;
  settings.scrap = false; settings.bookEdit = false;
  /* settings outlive a page in the same browser: every picture starts from
     the same tabs and drawers, whatever the one before it opened */
  settings.todayTab = "reading"; settings.libFilt = false; settings.libTools = false; settings.libBench = false;
  settings.vMoreOpen = false; delete settings.viewFold;
  settings.playOpen = false; delete settings.savedShelves; delete settings.libBarPins;
  try { layout = "list"; } catch (e) {}
  settings.sfx = false;
  /* the 🎬 pictures give a made-up key and the switch; no other picture keeps them */
  settings.tmdbKey = ""; delete settings.screenAll;
  /* every picture starts on the Library's 📚 Books, its switches as a new shelf has them */
  kindFilter = ["book", "fanfic", "ai"]; delete settings.kinds; groupBy = "none"; sortBy = "newest"; sortRev = false;
  for (const k of ["oscShow", "oscOf", "oscStage", "oscSort", "oscLook", "fyNo", "wantShopPin", "wantShopOff", "kindGroup", "rowSum"]) delete settings[k];
  books.length = 0;
  T.forEach((r, i) => {
    const [title, author, status, gs, pages, rating] = r;
    gs.forEach(g => { if (!genres[g]) genres[g] = genreColor(g); });
    const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
    books.push(Object.assign(blankBook("guide-b" + i), {
      title, author, status, genres: gs, pages, rating: rating || "",
      progress: status === "reading" ? Math.round(pages * (i ? .62 : .34)) : 0,
      summary: "An invented blurb for a book that does not exist, long enough to wrap over two or three lines on a phone.",
      ...(i === 6 || i === 0 ? { series: "The Lantern Cycle", seriesNum: i ? "2" : "1", seriesTotal: "3" } : {}),
      /* three on Today's Up next */
      ...({ 2: { upnext: 1 }, 4: { upnext: 2 }, 6: { upnext: 3 } })[i] || {},
      /* a series read one book of, the next waiting: Today's Series tab */
      ...(i === 9 ? { series: "Tidewater", seriesNum: "1" } : i === 4 ? { series: "Tidewater", seriesNum: "2" } : {}),
      ...(i === 5 ? { favorite: true } : {}),
      ...(i === 1 ? { quotes: ["A made-up line kept from a made-up book, long enough to be the quote of the day."] } : {}),
      readings: status === "finished" ? [{ id: "gr" + i, start: day(60 + i * 9), end: day(40 + i * 9) }]
        : status === "reading" ? [{ id: "gr" + i, start: day(6 + i), end: "", open: true }] : [],
      created: Date.now() - (i + 1) * 3 * 864e5, modified: Date.now() - i * 864e5,
    }));
  });
  /* a collection two stories into, for Series → Collections, the next story */
  books.push(Object.assign(blankBook("guide-c1"), { title: "Tales from the Salt Road", author: "Oskar Dellamere", type: "collection",
    status: "want", genres: ["Literary fiction"], created: Date.now() - 50 * 864e5,
    entries: ["The Ferryman's Wife", "Lamps at Low Tide", "A Wind from the Orchard", "The Last Toll"].map((t, k) =>
      Object.assign(blankEntry(), { title: t, status: k < 2 ? "finished" : "want", rating: k < 2 ? 8 : null })) }));
  applyLook();
  await wait(300);
};

/* the clip around some elements, widened by pad on each side and kept in
   the window */
const box = (els, pad = 16, extra = {}) => {
  const rs = [].concat(els).filter(Boolean).map(e => e.getBoundingClientRect ? e.getBoundingClientRect() : e);
  if (!rs.length) throw new Error("nothing on the screen to cut a picture around");
  let x0 = Math.min(...rs.map(r => r.left ?? r.x)), y0 = Math.min(...rs.map(r => r.top ?? r.y));
  let x1 = Math.max(...rs.map(r => (r.right ?? (r.x + r.w)))), y1 = Math.max(...rs.map(r => (r.bottom ?? (r.y + r.h))));
  x0 -= (extra.left ?? pad); y0 -= (extra.top ?? pad); x1 += (extra.right ?? pad); y1 += (extra.bottom ?? pad);
  x0 = Math.max(0, x0); y0 = Math.max(stuckTop(), y0);
  x1 = Math.min(innerWidth, x1); y1 = Math.min(stuckFoot(), y1);
  return { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) };
};

const SHOTS = {};
window.__guideShots = SHOTS;

/* ＋ Add book with its menu open, over the Library */
SHOTS["add-menu"] = { async at(dev) {
  await goTab("library"); window.scrollTo(0, 0); await wait(500);
  const btn = need("#addBook");
  btn.click(); await wait(350);
  const m = await until(() => { const x = $("#addMenu"); return x && !x.hidden && x; });
  if (!m) throw new Error("the ＋ Add book menu did not open");
  /* the rarer ways wait under ▸ More ways to add: opened, as ▶ Show me opens it */
  const more = need("#addMoreTog");
  if (more.getAttribute("aria-expanded") !== "true") { more.click(); await wait(350); }
  const it = k => need(`#addMenu [data-add="${k}"]`);
  const r = m.getBoundingClientRect(), b = btn.getBoundingClientRect();
  const clip = dev === "ph"
    ? box([btn, m], 10, { left: 400 })
    : box([btn, m], 24, { left: 330, bottom: 20 });
  return { clip, spots: { btn, blank: it("blank"), more, text: it("text"), isbn: it("isbn"), series: it("series"), mdex: it("mangadex"), yt: it("youtube") } };
} };

/* a new AI story's page: the kind set to 🤖 AI story, and 💬 Bring in a chat… */
SHOTS["ai-editor"] = { async at(dev) {
  await openBook(uid(), true); await wait(800);
  /* the kind of book is under ▸ 📗 The book itself, folded on a new book */
  const fold = [...document.querySelectorAll("#edPage .edsechead")].find(b => /The book itself/.test(b.textContent));
  if (!fold) throw new Error("no ▸ 📗 The book itself on a new book's page");
  if (fold.getAttribute("aria-expanded") !== "true") { fold.click(); await wait(500); }
  need('#kindRow [data-kind="ai"]').click(); await wait(600);
  /* ticking it draws the row again: find it afresh */
  const ai = need('#kindRow [data-kind="ai"]').closest("label") || need('#kindRow [data-kind="ai"]');
  const chat = await until(() => $("#chatIn"));
  if (!chat) throw new Error("💬 Bring in a chat… did not show for an AI story");
  await place(fold);
  const f = fold.getBoundingClientRect(), c = chat.getBoundingClientRect(), sec = need("#edsec-book").getBoundingClientRect();
  const clip = box({ x: Math.min(f.left, sec.left), y: f.top, w: Math.max(f.right, sec.right) - Math.min(f.left, sec.left), h: c.bottom - f.top }, dev === "ph" ? 8 : 16);
  if (dev !== "ph") clip.w = Math.min(clip.w, 900);
  return { clip, spots: { fold, kindAi: ai, chatIn: chat } };
} };

/* make claudeReady() true without a real sign-in. shoot.py blocks every
   request to the sync server, so nothing is ever sent with it */
const signedIn = () => { if (!SYNC.supa) SYNC.supa = {}; SYNC.user = { id: "guide-shots", email: "" }; };
const QUEUE = [
  ["Moth and Lantern", "Ines Kowalczyk", "finished"], ["The Glass Orchard", "Tobias Rennick", "finished"],
  ["Ember Road", "Hollis Graye", "want"], ["A Year of Small Boats", "Corin Sallow", "want"],
  ["Six Winters North", "Ada Brennagh", "want"], ["The Salt Ledger", "Oskar Dellamere", "reading"],
];
const seedQueue = () => {
  importQueue.length = 0;
  QUEUE.forEach(([title, author, status], i) => importQueue.push({ id: "gq" + i, title, author, status, pages: 200 + i * 41 }));
  if (typeof markDupes === "function") markDupes();
};
const careAt = async () => {
  await goTab("care"); await wait(400);
  const csv = await until(() => $("#csvBtn"), 6000);
  if (!csv) throw new Error("Shelf care's import card did not draw");
  /* every card is a line until it is pressed: the picture's own is opened by careShow */
  return csv;
};

/* the card something stands in: its tab brought up and the card opened, as a reader opens it */
const careShow = async el => { if (el) { careShowFor(el); const c = CARE_CARDS.find(x => x[0] === (el.closest("[data-cc]") || { dataset: {} }).dataset.cc); if (c) careTabSet(c[1]); await wait(250); } return el; };
/* 🔍 Search with the box empty: the nine doors, Tags open and narrowed */
SHOTS["se-doors"] = { async at(dev) {
  S.q = ""; S.filter = null; S.stages = []; S.pane = ""; S.door = ""; S.doorQ = "";
  localStorage.setItem("shelfSearched", JSON.stringify(["lantern", "salt road", "found family"]));
  srchReadyToday = () => [["Under 150 pages, still waiting", 4], ["Fantasy I own and never opened", 7], ["Unfinished since summer", 2]].map(([l, n]) => ({ l, n, v: { k: "eve" } }));
  await goTab("search"); await until(() => $("[data-srready]"), 5000); await wait(500); fabOff();
  await place(need("#sq"), 20);
  const m = need("#main").getBoundingClientRect(), r = box([need("#sq"), need(".srdoors"), need("#sReady")], 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, stuckFoot() - r.y) }, dev === "ph" ? 6 : 14), spots: { late: $(".srword"), door: $('[data-srdoor="gen"]'), ready: $("[data-srready]"), pane: $('[data-srpane="stage"]') } };
} };
/* the Authors' door: the most read as fans, the rest by letter; the seed has few names, so invented ones are added */
SHOTS["se-authors"] = { async at(dev) {
  const F = ["Ada", "Bo", "Cy", "Di", "Eli"], L = "Alder Brook Cask Dunne Eame Fenn Garrow Holt Ivers Juno Kestle Lomax Marr Noon Orme Pike Quill Rook Sallow Tarn Ulm Vane Wick Yarrow Zell".split(" ");
  for (let i = 0; i < 75; i++) books.push(Object.assign(blankBook("guide-au" + i), { title: "A Book " + i, author: F[(i + Math.floor(i / 25)) % 5] + " " + L[i % 25], status: "want" }));
  S.q = ""; S.filter = null; S.stages = []; S.pane = ""; S.door = "au"; S.doorQ = "";
  await goTab("search"); await until(() => $(".srabc"), 5000); await wait(600); fabOff();
  /* one row of fans, so the letters are in the picture on a phone too */
  $$(".srfan").slice(dev === "ph" ? 3 : 6).forEach(x => { x.hidden = true; x.style.display = "none"; }); need(".srabclist").style.height = dev === "ph" ? "330px" : "300px";
  const bx = need("#srDoorBox"); await place(bx, 20); await wait(200);
  return { clip: gameBox([bx], dev, { top: 3 }), spots: { narrow: $("#srDoorQ"), fan: $(".srfan"), letter: $('[data-srabc="G"]') } };
} };
/* 🧭 Search by meaning: three near books under a search no title answers, each with the line that matched (the rows are set by hand: no model is fetched for a picture) */
SHOTS["se-meaning"] = { async at(dev) {
  aiSeed(); settings.meanOn = true; settings.meanOpen = true; delete settings.meanOff; MEAN.ex = async () => ({ data: new Float32Array(MEAN_D), dims: [1, MEAN_D] }); MEAN.got = true; meanGo = async () => {};
  S.filter = null; S.stages = []; S.pane = ""; S.door = "";
  await goTab("search"); const i = need("#sq"); i.value = "who keeps the light"; i.dispatchEvent(new Event("input", { bubbles: true }));
  const box2 = await until(() => $("#sMean"), 6000); fabOff(); await wait(400);
  const pick = (id, src, snip) => ({ b: books.find(x => x.id === id), s: .4, src, snip });
  MEAN.rows = [pick("guide-as0", "ch3", "Ilse trimmed the wick and set the lamp back in its iron cradle, and counted the boats again from the wall."), pick("guide-b0", "blurb", "A keeper counts the boats in each night, until one night there is a boat too many."), pick("guide-b2", "quote", "The lantern was still warm when she found it.")].filter(r => r.b);
  meanPaint(); await wait(500); await place(box2, 20);
  return { clip: gameBox([box2], dev, { top: 3 }), spots: { box: need("[data-meanfold]", box2), row: need(".row", box2), why: need(".meansnip", box2) } };
} };
/* 🕸 The web of quotes: one quote in the middle, two linked with it */
SHOTS["qt-web"] = { async at(dev) {
  const B = id => books.find(x => x.id === id), a = B("guide-b0"), b = B("guide-b1"), c = B("guide-b2"); if (!a || !b || !c) throw new Error("the seed's books are not there");
  a.quotes = ["<p>The lantern was still warm when she found it, and older than the lore about it.</p>"]; b.quotes = ["<p>What is kept lit is kept for someone.</p>"]; c.quotes = ["<p>A light nobody asked for is still a light.</p>"];
  const k = x => quoteKey({ b: x, t: x.quotes[0] }); a.qLinks = [[k(a), k(b)], [k(a), k(c)]].map(p => p[0] < p[1] ? p : [p[1], p[0]]); delete b.qLinks; delete c.qLinks;
  [b, c].forEach(x => { const mine = a.qLinks.filter(p => p[0].split("|")[0] === x.id); if (mine.length) { x.qLinks = mine; } }); a.qLinks = a.qLinks.filter(p => p[0].split("|")[0] === a.id); if (!a.qLinks.length) delete a.qLinks;
  QL.at = k(a); QL.trail = []; QL.find = ""; await goTab("quotes"); const w = await until(() => $("#qlWeb"), 6000); fabOff(); await wait(400); if (dev === "ph") $$(".qlq", w)[2].style.display = "none"; await place(w, 14);
  return { clip: gameBox([w], dev, { top: 3 }), spots: { here: need(".qlhere", w), linked: need("[data-qlgo]", w), find: need("#qlFind", w) } };
} };
/* the quotes wall: the slips, the day's quote with its word missing, and one opened */
const wallSeed = () => {
  const L = [["guide-b0", ["The lantern was still warm when she found it.", "What is kept lit is kept for someone."]], ["guide-b1", ["The sea does not knock."]], ["guide-b2", ["Courage came late, as usual, and out of breath."]], ["guide-b3", ["The map was wrong about the river and right about everything else, which is the most dangerous way for a map to be wrong."]], ["guide-b4", ["Home is the place where the kettle knows your name."]]];
  books.forEach(b => { b.quotes = []; b.quotesFrom = []; b.quotesAt = []; delete b.qLinks; }); L.forEach(([id, q]) => { const b = books.find(x => x.id === id); if (!b) throw new Error("no " + id); b.quotes = q.map(t => "<p>" + t + "</p>"); });
  const K = allQuotes().map(quoteKey), at = t => K.filter(k => t.some(w => k.includes(w)));
  settings.quoteSort = { at: todayStr(), n: K.length, of: K.length, best: "", why: "", groups: [{ name: "Home", about: "", keys: at(["lantern", "kept lit", "kettle"]) }, { name: "The sea", about: "", keys: at(["knock", "river"]) }, { name: "Courage", about: "", keys: at(["Courage"]) }] };
  settings.qtTab = "all"; settings.qtDrawer = false; QT.group = "book"; QT.word = ""; QT.q = ""; QT.hand = null; QT.more = false; QL.at = ""; QL.sky = false; settings.qodSkipPin = { d: todayStr(), key: K.find(k => k.includes("Courage")) }; settings.wqGap = null;
};
SHOTS["qt-wall"] = { async at(dev) {
  wallSeed(); await goTab("quotes"); await wait(500); fabOff(); $("#wqDay").style.display = "none"; const w = need(".wqrow[role=group]"), last = $$(".qwall").pop(); await place(w, 60);
  return libMain(dev, [w, ...$$("#main .wqs").slice(0, dev === "ph" ? 4 : 6)], { slip: need(".wqs"), words: w, sort: need("#qtDrawer") });
} };
SHOTS["qt-day"] = { async at(dev) {
  wallSeed(); await goTab("quotes"); await wait(500); fabOff(); const d = need("#wqDay"); need("[data-wqgap]", d); await place(d, 60); return { clip: gameBox([d], dev, { top: 3 }), spots: { day: need(".wqopts", d) } };
} };
SHOTS["qt-sheet"] = { async at(dev) {
  wallSeed(); const b = books.find(x => x.id === "guide-b0"); b.kind = "ai"; b.chapters = [{ id: "gc1", title: "Chapter 1", text: "Nobody had climbed the stair since the autumn. She counted the steps twice, because the second number was kinder. The lantern was still warm when she found it. Somebody had trimmed the wick, and somebody had wiped the glass, and nobody in the house would say who.", words: 50, at: "" }];
  await goTab("quotes"); await wait(400); fabOff(); need(".wqs"); $$(".wqs").find(x => /still warm/.test(x.textContent)).click(); const s = await until(() => $("#wqSheet"), 4000); await wait(700);
  return { clip: gameBox([s], dev, { top: 6 }), spots: { open: need(".wqpr", s), acts: need(".wqact", s) } };
} };
SHOTS["qt-sky"] = { async at(dev) {
  wallSeed(); QL.pos.clear(); const K = [...qlKeys().keys()], k = w => K.find(x => x.includes(w)); for (const [a, b] of [["still warm", "kept lit"], ["kept lit", "kettle"], ["still warm", "knock"], ["knock", "river"]]) await qlSet(k(a), k(b), true);
  QL.at = k("kept lit"); QL.sky = true; QL.pick = k("still warm"); await goTab("quotes"); const w = await until(() => $("#qlSky"), 5000); await wait(3500); fabOff(); await place(need("#qlWeb"), 40);
  return { clip: gameBox([need("#qlWeb .heading"), w], dev, { top: 3 }), spots: { sky: need("svg", w), say: need("#qlSay", w) } };
} };
/* and with a word typed: the names, a title, Also in */
SHOTS["se-typed"] = { async at(dev) {
  const b = books.find(x => x.id === "guide-b0"); if (b) { b.quotes = ["<p>The lantern was still warm when she found it, and older than the lore about it.</p>"]; b.keywords = (b.keywords || []).concat("Lantern lore"); }
  S.filter = null; S.stages = []; S.pane = ""; S.door = "";
  await goTab("search"); const i = need("#sq"); i.value = "the"; i.dispatchEvent(new Event("input", { bubbles: true }));
  await until(() => ALSO.done && $("[data-sralso]"), 6000); fabOff();
  $$('[data-sralso][aria-expanded="true"]').forEach(x => x.click()); await wait(200);
  /* the first of the list only, so the picture has room for Also in */
  $$("#sHits .row").slice(1).forEach(x => { x.style.display = "none"; }); $$("#sHits [data-freesrgo], #sHits .collhits").forEach(x => { x.style.display = "none"; });
  await place(i, 20);
  const m = need("#main").getBoundingClientRect(), els = [i, $("#sTop"), $("#sNames"), $("#sHits .heading"), $("#sHits .row"), $("#sAlso")].filter(Boolean), r = box(els, 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, stuckFoot() - r.y) }, dev === "ph" ? 6 : 14), spots: { top: $("#sTop"), names: $("#sNames"), count: $("#sHits .heading"), also: $("[data-sralso]"), pane: $('[data-srpane="stage"]') } };
} };
/* 🧰 Shelf care's import card */
const impAt = async (dev, road, sels) => {
  signedIn(); seedQueue(); settings.impRoad = road;
  const csv = await careAt(); await careShow(csv);
  const sec = csv.closest(".sec"), head = $(".heading", sec), out = {};
  const door = need('[data-improadgo="' + road + '"]'); if (door.getAttribute("aria-pressed") !== "true") { door.click(); await wait(400); }   /* the way to csv's own button may turn the door, and a second press shuts it */
  await placeClear(head, dev === "ph" ? 4 : 20); fabOff();
  for (const k in sels) out[k] = need(sels[k], sec);
  const s = sec.getBoundingClientRect(), last = Math.max(...Object.values(out).map(e => e.getBoundingClientRect().bottom));
  return { clip: box({ x: s.left, y: s.top, w: s.width, h: Math.min(s.height, last + 14 - s.top) }, dev === "ph" ? 6 : 14), spots: out };
};
SHOTS["care-import"] = { async at(dev) {
  if (dev === "ph") return impAt(dev, "goodreads", { fold: ".heading", csv: "#csvBtn" });
  signedIn(); seedQueue(); settings.impRoad = "goodreads";
  const csv = await careAt(); await careShow(csv);
  const sec = csv.closest(".sec"), grp = need(".caretabs"); await place(grp); fabOff();
  const r = grp.getBoundingClientRect(), s = sec.getBoundingClientRect(), last = csv.getBoundingClientRect().bottom;
  return { clip: box({ x: s.left, y: r.top, w: s.width, h: last + 10 - r.top }, 14), spots: { adding: need('.caretabs [data-cctab="file"]'), fold: $(".heading", sec), csv } };
} };
/* the other doors of the same card */
SHOTS["care-impao3"] = { async at(dev) { return impAt(dev, "ao3", { ao3: "#ao3Mark", ficdir: "#impFicDir" }); } };
SHOTS["care-imppage"] = { async at(dev) { return impAt(dev, "page", { chat: "#chatMark" }); } };
SHOTS["care-impelse"] = { async at(dev) { return impAt(dev, "else", { photo: "#impPhoto", paste: "#impPaste" }); } };

/* the import list, with rows waiting */
SHOTS["import-list"] = { async at(dev) {
  seedQueue();
  books.push(Object.assign(blankBook("guide-dup"), { title: "Ember Road", author: "Hollis Graye", status: "want" }));
  if (typeof markDupes === "function") markDupes();
  await careShow(await careAt());
  if (typeof refreshImport === "function") refreshImport();
  await wait(500);
  const list = need("#impList");
  await place(list);
  const one = $("[data-impone]", list), tick = $("[data-imptick]", list), all = $("[data-impall]", list), fill = $("[data-impfill]", list);
  const l = list.getBoundingClientRect();
  const clip = box({ x: l.left, y: l.top, w: l.width, h: Math.min(l.height, innerHeight - l.top - 4, dev === "ph" ? 780 : 640) }, dev === "ph" ? 6 : 12);
  return { clip, spots: { one, tick, all, fill } };
} };

/* 📚 Straight from Goodreads, under the import card's buttons */
SHOTS["care-goodreads"] = { async at(dev) {
  await careShow(await careAt());
  const add = need("#grAdd"), row = add.parentElement, say = $("#grSay");
  await place(row);
  const shelves = $$("[data-grshelf]", row);
  return { clip: box([row, say].filter(Boolean), dev === "ph" ? 8 : 14), spots: { shelf: shelves[0], add } };
} };

/* the ReadEra card on 🧰 Shelf care */
SHOTS["care-readera"] = { async at(dev) {
  await careAt();
  const re = need("#reBtn"), sec = re.closest(".sec"); await careShow(re);
  await placeClear(sec);
  return { clip: box(sec, dev === "ph" ? 6 : 14), spots: { re } };
} };

/* Library → ☁ Drive, with files in a folder and some just arrived. Drive
   itself is never asked: the list is put in place of what it would say */
const driveStandIn = () => {
  const fo = { id: "gdf0", name: "Books" };
  settings.drive = Object.assign({}, settings.drive || {}, { folder: fo });
  const F = [
    { id: "gdx1", name: "Mira Vantwell - The Cinder Atlas.epub", p: "gdf0", size: 812345, kind: "epub" },
    { id: "gdx2", name: "Hollis Graye - The Hollow Tide.epub", p: "gdf0", size: 1203456, kind: "epub" },
    { id: "gdx3", name: "Lio Marchetti - Paper Moons.pdf", p: "gdf0", size: 2304567, kind: "pdf" },
    { id: "gdx4", name: "Pell Ashby - The Lamplighter's Debt.epub", p: "gdf1", size: 654321, kind: "epub" },
    { id: "gdx5", name: "A Quiet Kind of Weather.html", p: "gdf2", size: 98765, kind: "html" },
  ];
  drvFilesMemo = { at: Date.now() - 2 * 3600e3, dirs: [{ id: "gdf1", name: "New", p: "gdf0" }, { id: "gdf2", name: "Fics", p: "gdf0" }] };
  drvFolderFiles = async () => F;
  drvKeptRows = async () => {};
  drvLoadGis = async () => {};
  drvNewList = () => [
    { k: "new", f: F[3], meta: { title: "The Lamplighter's Debt", author: "Pell Ashby" } },
    { k: "fic", f: F[4] },
  ];
};
/* …with files your books hold, so covers stand beside them and on their folder; one on no shelf, kept here and highlighted */
const driveCovers = () => {
  driveStandIn();
  const files = drvFilesMemo, F0 = [
    { id: "gdx2", name: "Hollis Graye - The Hollow Tide.epub", p: "gdf0", size: 1203456, kind: "epub" },
    { id: "gdx3", name: "Lio Marchetti - Paper Moons.pdf", p: "gdf0", size: 2304567, kind: "pdf" },
    { id: "gdx6", name: "Notes on Tides.pdf", p: "gdf0", size: 1804567, kind: "pdf" },
    { id: "gdx1", name: "Mira Vantwell - The Cinder Atlas.epub", p: "gdf3", size: 812345, kind: "epub" },
    { id: "gdx7", name: "Mira Vantwell - The Lantern Keeper.epub", p: "gdf3", size: 912345, kind: "epub" },
    { id: "gdx4", name: "Pell Ashby - The Lamplighter's Debt.epub", p: "gdf1", size: 654321, kind: "epub" },
    { id: "gdx5", name: "A Quiet Kind of Weather.html", p: "gdf2", size: 98765, kind: "html" }];
  files.dirs = [{ id: "gdf1", name: "New", p: "gdf0" }, { id: "gdf2", name: "Fics", p: "gdf0" }, { id: "gdf3", name: "Mira Vantwell", p: "gdf0" }];
  drvFolderFiles = async () => F0;
  const hold = { "guide-b0": "gdx7", "guide-b6": "gdx1", "guide-b9": "gdx2", "guide-b10": "gdx3" };
  for (const id in hold) { const f = F0.find(x => x.id === hold[id]); books.find(b => b.id === id).driveFile = { id: f.id, name: f.name, size: f.size }; }
  settings.drvMarks = { gdx6: [{}, {}] }; drvKeptIds.add("gdx6");
};
SHOTS["drive-tab"] = { async at(dev) {
  driveCovers();
  await goTab("library"); await wait(300);
  setKindTab("drive"); await wait(900); fabOff();
  const tab = $('[data-kt="drive"]'), nb = await until(() => $("#dsNew"), 4000), fan = $('[data-dsdir="gdf3"]');
  const want = nb && $("[data-dnbring]", nb), fic = nb && $$("[data-dnbring]", nb)[1];
  const top = tab || nb;
  await place(top);
  const els = [tab, nb, fan].filter(Boolean);
  const clip = box(els, dev === "ph" ? 6 : 16);
  clip.h = Math.min(clip.h, dev === "ph" ? innerHeight - clip.y - 4 : 900);
  return { clip, spots: { tab, want, fic, folder: dev === "ph" ? null : fan } };
} };

/* Library → ☁ Drive, down at the folder's files and their 📖 Read */
SHOTS["drive-read"] = { async at(dev) {
  driveCovers();
  await goTab("library"); await wait(300);
  setKindTab("drive"); await wait(900); fabOff();
  const read = await until(() => $("[data-dsread]"), 4000);
  if (!read) throw new Error("no 📖 Read in the Drive tab");
  /* from the folder with your books' covers on it down to the file on no shelf */
  const fan = need('[data-dsdir="gdf3"]'), rows = $$(".dsrow"), loose = need('[data-dsread="gdx6"]').closest(".dsrow");
  await place(fan, 20);
  return { clip: box([fan, ...rows, loose], dev === "ph" ? 6 : 14), spots: { read, folder: fan, held: rows[0] } };
} };

/* Library → 🧰 Tools: 🧭 Like your favourites and 🔎 Is the next one out? */
SHOTS["lib-tools"] = { async at(dev) {
  signedIn();
  simFav = { "guide-b5": { at: Date.now(), by: "Claude Code", mark: 10, rows: [
    { t: "The Winter Almanac", a: "Ruth Elsworthy", ser: "", why: "" },
    { t: "Lanterns Over the Harbour", a: "Ines Kowalczyk", ser: "", why: "" },
    { t: "A Map of Quiet Rooms", a: "Ada Brennagh", ser: "", why: "" }] } };
  CF.tab = "more"; settings.libBench = true;
  await goTab("library"); await wait(600);
  const tog = need("#benchTog");
  if (tog.getAttribute("aria-expanded") !== "true") { tog.click(); await wait(400); }
  const sf = await until(() => $("[data-simfavopen]"));
  if (!sf) throw new Error("🧭 Like your favourites did not show in 🎲 Choose for me");
  tog.scrollIntoView({ block: "center" }); await wait(300);
  /* the pill and the whole row of ways it opens */
  const row = sf.closest(".pills") || sf;
  const clip = box([tog, row], dev === "ph" ? 8 : 18, { left: dev === "ph" ? 8 : 40, right: dev === "ph" ? 8 : 40 });
  return { clip, spots: { tools: tog, simfav: sf } };
} };

/* a book's page: More like this, not on your shelf */
SHOTS["book-sim"] = { async at(dev) {
  /* the fold is drawn open, as it is once pressed, with three picks a file
     of yours would have brought, so nothing is looked up */
  simFav = { "guide-b5": { at: Date.now(), by: "Claude Code", mark: 10, rows: [
    { t: "The Winter Almanac", a: "Ruth Elsworthy", ser: "", why: "" },
    { t: "Lanterns Over the Harbour", a: "Ines Kowalczyk", ser: "", why: "" },
    { t: "A Map of Quiet Rooms", a: "Ada Brennagh", ser: "", why: "" }] } };
  SIM_OPEN.add("guide-b5");
  await openBook("guide-b5"); await wait(900);
  vTabFor(need("#secSim")); await wait(400);
  const d = await until(() => { const x = $("#secSim"); return x && x.getBoundingClientRect().height > 30 && x; }, 4000);
  if (!d) throw new Error("More like this did not show on the book's page: " + (($("#secSim") || {}).outerHTML || "none").slice(0, 200));
  const go = $("[data-simgo]", d), add = $("[data-simadd]", d), sum = $("summary", d);
  await place(sum, 20);
  const r = d.getBoundingClientRect();
  const clip = box({ x: r.left, y: r.top, w: r.width, h: Math.min(r.height, dev === "ph" ? 720 : 620) }, dev === "ph" ? 6 : 14);
  return { clip, spots: { fold: sum, simgo: go, add } };
} };

/* an author's panel: 🔎 Look their other books up */
SHOTS["author-panel"] = { async at(dev) {
  await goTab("library"); await wait(300);
  openAuthorPanel("Mira Vantwell"); await wait(700);
  const p = await until(() => { const x = $("#authPanel"); return x && !x.hidden && x; });
  if (!p) throw new Error("the author's panel did not open");
  const more = need("#apMore", p);
  /* what Open Library would answer, put in its place: nothing is asked */
  authMore = { rows: [{ title: "The Ember Psalter", year: 2021 }, { title: "Atlas of Small Fires", year: 2017 }, { title: "Night Gardens", year: 2013 }] };
  renderAuthorPanel("Mira Vantwell"); await wait(500);
  const head = [...p.querySelectorAll(".grouphead")].find(h => /More by them/.test(h.textContent));
  const want = $("[data-apwant]", p);
  if (!head || !want) throw new Error("More by them? did not draw its rows");
  head.scrollIntoView({ block: "start" }); await wait(300);
  const r = p.getBoundingClientRect(), h = head.getBoundingClientRect(), rows = [...p.querySelectorAll("[data-apwant]")];
  const last = rows[rows.length - 1].getBoundingClientRect();
  const clip = box({ x: r.left, y: h.top, w: r.width, h: last.bottom - h.top }, 10);
  return { clip, spots: { more: head, want } };
} };

/* the Library's head: 🔎 in the corner, the find box, ☰ Filters, ☑ Select books, the look, ⋯ More */
SHOTS["lib-bar"] = { async at(dev) {
  await goTab("library"); window.scrollTo(0, 0); await wait(600);
  const jump = need("#jumpBtn"), find = need("#libFind"), filt = $("#filtTog"), sel = $("#selTog"), look = $(".laystrip"), more = $("#libMore"), sort = $("#toolsTog");
  const kinds = $('[data-kt="books"]') || $("[data-kt]");
  const els = [jump, find, filt, sel, look, more, sort, kinds].filter(e => e && e.getClientRects().length);
  /* the whole width of the page, from the corner's 🔎 down to the shelf's own bar */
  const m = need("#main").getBoundingClientRect(), r = box(els, 0);
  const clip = box({ x: m.left, y: r.y, w: m.width, h: r.h }, dev === "ph" ? 6 : 14);
  return { clip, spots: { jump, find, filt, sel, look, more, sort } };
} };

/* Today: the book in your hands, with ✎ Log my page and 🌅 Your day */
SHOTS["today-door"] = { async at(dev) {
  await goTab("overview"); window.scrollTo(0, 0); await wait(900);
  const door = need("#secDoor"), log = $(".doorbtns [data-pgedit],.doorbtns [data-doorlog]", door), day = $("[data-dayopen]", door);
  const pen = [...door.querySelectorAll("[data-pgedit]")].find(e => !e.closest(".doorbtns"));
  return { clip: box(door, dev === "ph" ? 6 : 14), spots: { door: $(".rtitle", door) || door, log, pen, day } };
} };

/* ❝ the quote of the day in a line under the door, the word beside it */
SHOTS["today-qline"] = { async at(dev) {
  await goTab("overview"); await wait(700); todayTabSet(dev === "ph" ? "reading" : "bench"); await wait(500); window.scrollTo(0, 0); await wait(400);
  const line = need("#qodLine"), door = need("#secDoor");
  return { clip: box({ x: door.getBoundingClientRect().left, y: door.getBoundingClientRect().top, w: door.getBoundingClientRect().width, h: line.getBoundingClientRect().bottom - door.getBoundingClientRect().top }, dev === "ph" ? 6 : 14), spots: { line: $(".qlt", line) || line, go: $(".qlgo", line) } };
} };

/* Today: Up next, with 🎡 Spin, 📖 Start it and the arrows */
SHOTS["today-upnext"] = { async at(dev) {
  await goTab("overview"); await wait(900);
  const sec = need("#secUpNext");
  /* on a phone the 🌙 button floats at the top right: the card stands below it */
  await place(sec, dev === "ph" ? 70 : 14);
  return { clip: box(sec, dev === "ph" ? 6 : 14), spots: { spin: $("[data-wheel]", sec), start: $("[data-unstart]", sec), move: $$("[data-unmv]", sec)[1] || $("[data-unmv]", sec) } };
} };

/* a row's stage disc pressed: the stages, ⏭ Up next and 📌 Priority */
SHOTS["lib-stage"] = { async at(dev) {
  await goTab("library"); await wait(600);
  const row = [...document.querySelectorAll('.row[data-open="guide-b11"]')][0];
  if (!row) throw new Error("the made-up book for the stage picture is not on the shelf");
  /* it stands near the shelf's foot: room under it, so the whole list shows */
  document.body.style.paddingBottom = "1200px";
  await place(row, dev === "ph" ? 90 : 120);
  const dot = need(".stdot[data-cyc]", row);
  dot.click(); await wait(500);
  const pick = await until(() => { const x = $(".stpick"); return x && x.getClientRects().length && x; });
  if (!pick) throw new Error("the stage list did not open");
  const up = $("[data-upnext]", pick), fin = [...pick.querySelectorAll("[data-setst]")].find(b => /Finished/.test(b.textContent));
  return { clip: box([row, pick], dev === "ph" ? 6 : 14), spots: { dot, up, fin, pick } };
} };

/* a Library row's cover, its ⏭ (and 📌) on the lower corners: a book already
   on Up next, so its ⏭ stands filled rather than waiting for the pointer */
SHOTS["lib-upt"] = { async at(dev) {
  await goTab("library"); await wait(600);
  const row = [...document.querySelectorAll('.row[data-open="guide-b2"]')][0];
  if (!row) throw new Error("the made-up book for the ⏭ picture is not on the shelf");
  await place(row, dev === "ph" ? 40 : 60);
  const up = need(".updot", row), pin = $(".pindot", row);
  up.focus({ preventScroll: true }); await wait(300);
  /* the badges stand out over the row's top edge: room for them */
  return { clip: box(row, dev === "ph" ? 8 : 10, { top: 22 }), spots: { upt: up, pint: pin } };
} };

/* Today's tabs: 🪑 Bench (a computer's only), 📖 Reading, 📚 Series, ❝ Notes, 🧩 Corner */
SHOTS["today-tabs"] = { async at(dev) {
  await goTab("overview"); window.scrollTo(0, 0); await wait(900);
  const bar = need(".todaytabs"), t = k => $(`[data-ttab="${k}"]`, bar);
  return { clip: box(bar, dev === "ph" ? 6 : 12), spots: { bench: t("bench"), reading: t("reading"), series: t("series"), notes: t("notes"), corner: t("corner") } };
} };

/* Today → 📚 Series: the next story of a collection, the next book of a series */
SHOTS["today-series"] = { async at(dev) {
  /* signed in, so 🔎 Is the next one out? stands at the card's foot */
  signedIn();
  await goTab("overview"); await wait(700);
  todayTabSet("series"); await wait(700);
  const sec = need("#secSeries");
  await place(sec);
  const coll = $("#secContinue .serrow", sec), next = $("#secNextLine", sec), start = $("#secContinue [data-serstart]", sec);
  const r = sec.getBoundingClientRect();
  const clip = box({ x: r.left, y: r.top, w: r.width, h: Math.min(r.height, dev === "ph" ? innerHeight - r.top - 4 : 760) }, dev === "ph" ? 6 : 14);
  return { clip, spots: { coll, next: next && ($(".rtitle", next) || next), start, nxlook: $("[data-nxopen]", sec) } };
} };

/* Today → 📚 Series, its foot: 🔎 Is the next one out? (signed in) */
SHOTS["today-nxlook"] = { async at(dev) {
  signedIn();
  await goTab("overview"); await wait(700);
  todayTabSet("series"); await wait(700);
  const sec = need("#secSeries"), nx = need("[data-nxopen]", sec), row = nx.parentElement;
  const start = null, from = $("#secNextLine", sec) || row;
  await place(from, dev === "ph" ? 30 : 40);
  const r = sec.getBoundingClientRect(), a = from.getBoundingClientRect(), b = row.getBoundingClientRect();
  return { clip: box({ x: r.left, y: a.top, w: r.width, h: b.bottom - a.top }, dev === "ph" ? 6 : 14), spots: { nxlook: nx } };
} };

/* 🎡 Spin: the wheel of Up next and Want to read */
SHOTS["today-wheel"] = { async at(dev) {
  await goTab("overview"); await wait(800);
  need("[data-wheel]").click(); await wait(900);
  const p = await until(() => { const x = $("#wheelPanel"); return x && x.getClientRects().length && x; });
  if (!p) throw new Error("the wheel did not open");
  return { clip: box(p, 6), spots: { whspin: $("[data-whspin]", p), whmore: $("[data-whmore]", p) } };
} };

/* 🌅 Your day, open */
SHOTS["today-day"] = { async at(dev) {
  await goTab("overview"); await wait(800);
  need("[data-dayopen]").click(); await wait(1200);
  const p = await until(() => { const x = $("#ydPanel"); return x && x.getClientRects().length && x; });
  if (!p) throw new Error("Your day did not open");
  const row = k => $(`[data-ydtog="${k}"]`, p);
  /* the scratch card opens by itself, being the first not done: shut it, so the rows show */
  const sc = row("scratch"); if (sc && sc.getAttribute("aria-expanded") === "true") { sc.click(); await wait(400); }
  const r = p.getBoundingClientRect();
  return { clip: box({ x: r.left, y: r.top, w: r.width, h: Math.min(r.height, innerHeight - r.top) }, 6),
    spots: { scratch: row("scratch"), tasks: row("tasks"), tarot: row("tarot"), globe: row("globe") } };
} };

/* 🌅 Your day → ❄️ The snow globe, open */
SHOTS["today-globe"] = { async at(dev) {
  await goTab("overview"); await wait(800);
  need("[data-dayopen]").click(); await wait(1200);
  const p = await until(() => { const x = $("#ydPanel"); return x && x.getClientRects().length && x; });
  if (!p) throw new Error("Your day did not open");
  let row = need('[data-ydtog="globe"]', p);
  if (row.getAttribute("aria-expanded") !== "true") { row.click(); await wait(600); }
  row = need('[data-ydtog="globe"]', p);
  const shake = need("[data-globe]", p);
  row.scrollIntoView({ block: "start" }); await wait(300);
  const a = row.getBoundingClientRect(), b = shake.getBoundingClientRect(), r = p.getBoundingClientRect();
  return { clip: box({ x: r.left, y: a.top, w: r.width, h: b.bottom - a.top }, 10), spots: { globe: row, shake } };
} };

/* 🌅 Your day → 🎨 A scene to draw, three found and the middle one's card open, its plan unfolded */
SHOTS["today-scene"] = { async at(dev) {
  SYNC.supa = SYNC.supa || {}; SYNC.user = SYNC.user || { id: "guide" }; CFG.url = CFG.url || "http://guide.test"; const b = books.find(z => z.title === "Ember Road") || books.find(z => !isColl(z)); settings.scnMap = true;
  const sc = (k, name, o) => Object.assign({ k, name, line: "", who: "", light: "", det: "", hard: "Easy", time: "", at: "about page 204", cols: [], map: [] }, o || {});
  scnSet({ b: b.id, e: "", t: b.title, by: b.author, today: 1, had: [], l: [sc("quick", "The heron and the lunch tin"),
    sc("middle", "Wren at the last lamp", { line: "Wren stands on the top rung of her ladder and lights the twelfth lamp on the bridge, while the fog climbs up from the river.", who: "Wren, small, in her father's long coat, one arm stretched up. The ladder leans on the post.", light: "One warm flame at the top right. Everything else is blue dusk.", det: "Her left glove has no fingertips.", hard: "Middling", time: "About an hour", cols: [["#e0a030", "Lamp amber"], ["#6f8aa3", "Fog blue"], ["#2f3a46", "Wet slate"]], map: [["The lamp", "e", 200, 18, 44, 44], ["Wren", "e", 160, 58, 32, 68], ["The ladder", "r", 206, 72, 14, 88], ["The bridge", "r", 0, 160, 300, 12], ["The fog", "r", 0, 176, 300, 24]] }),
    sc("long", "The whole bridge at dusk")] }); scnState().open = 1;
  await goTab("overview"); await wait(800); need("[data-dayopen]").click(); await wait(1200);
  const p = await until(() => { const x = $("#ydPanel"); return x && x.getClientRects().length && x; }); if (!p) throw new Error("Your day did not open");
  let t = need('[data-ydtog="scene"]', p); if (t.getAttribute("aria-expanded") !== "true") { t.click(); await wait(600); }
  const pick = need(".scnpick", p); pick.scrollIntoView({ block: "start" }); await wait(300);
  const r = need("#scnBox", p).getBoundingClientRect(), last = need(".scnacts,.scnfrom", p), a = pick.getBoundingClientRect(), z = last.getBoundingClientRect(), spots = { pick: $$(".scnp.on", p)[0], card: need(".scnline", p), plan: need("[data-scnmap]", p) };
  if ($("[data-scngo]", p)) spots.start = need("[data-scngo]", p); if ($("[data-scnlook]", p)) { spots.look = need("[data-scnlook]", p); spots.with = need(".scnwith", p); }
  const end = $(".scnwith", p) ? need(".scnwith", p).getBoundingClientRect() : z;
  return { clip: box({ x: r.left, y: a.top, w: r.width, h: end.bottom - a.top }, 10), spots };
} };

/* the pet's own card, as a press opens it: past grand, its corner full and the next thing named */
SHOTS["today-pet"] = { async at(dev) {
  quests.pet = { kind: "owl", born: "2026-03-02", at: 1 };
  petPages = () => 33400;
  petMood = () => "awake";
  await goTab("overview"); await wait(600);
  petPop(); await wait(900);
  const card = need("#petPop"), face = need(".petbox", card);
  await until(() => [...card.querySelectorAll("img")].every(i => i.complete));
  return { clip: box(card, 0), spots: { face, things: need(".petplace", card), goal: need("#petGoalSay", card) } };
} };

/* Today → 🧩 Corner: the big picture (and the room), the owl's story */
SHOTS["today-notes"] = { async at(dev) {
  await goTab("overview"); await wait(700);
  todayTabSet("corner"); await wait(800);
  const big = $("#secBig"), story = $("#secStory");
  const first = big || story;
  if (!first) throw new Error("the Corner tab has neither the big picture nor the owl's story");
  await place(first);
  const els = [big, story].filter(Boolean), r = box(els, 0);
  const clip = box({ x: r.x, y: r.y, w: r.w, h: Math.min(r.h, innerHeight - r.y - 4) }, dev === "ph" ? 6 : 14);
  return { clip, spots: { room: $("[data-roomshow],[data-roomarrange]"), story: $("[data-story]") } };
} };

/* Today → ❝ Notes: the year, with Aim for */
SHOTS["today-year"] = { async at(dev) {
  await goTab("overview"); await wait(700);
  todayTabSet("notes"); await wait(800);
  const y = need("#secYear");
  await place(y);
  return { clip: box(y, dev === "ph" ? 6 : 14), spots: { goal: $("#goalIn", y), pages: $("#pgAimAdd", y) } };
} };

SHOTS["lib-filters"] = { async at(dev) {
  settings.libFilt = true; settings.libFiltTab = "show";
  settings.savedShelves = [{ id: "guide-s1", name: "Short ones for a train" }];
  await goTab("library"); window.scrollTo(0, 0); await wait(900);
  const filt = need("#filtTog"), pills = $$(".filtopen [data-sf]"), own = need(".filtopen [data-shelfgo]"), shut = need(".filtopen [data-filtshut]");
  const want = pills.find(b => /Want/.test(b.textContent)), fav = pills.find(b => /Favourites/.test(b.textContent));
  const lists = need('[data-ftab="narrow"]');
  const m = need("#main").getBoundingClientRect(), r = box([need("#libFind"), filt, shut, ...pills, lists], 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - 2) }, dev === "ph" ? 6 : 14), spots: { filt, want, fav, all: pills[0], shelves: own, lists, shut } };
} };

/* Library: one row, its stage disc, heart and mark */
SHOTS["lib-row"] = { async at(dev) {
  await goTab("library"); await wait(600);
  const row = $('.row[data-open="guide-b5"]');
  if (!row) throw new Error("the made-up favourite is not on the shelf");
  await place(row, 90);
  return { clip: box(row, dev === "ph" ? 6 : 12, { top: 22 }), spots: { dot: $(".stdot[data-cyc]", row), heart: $(".favdot[data-favt]", row), mark: $("[data-ratep]", row) } };
} };

/* Library: ☑ Select books, two ticked, ⚙ Do something with them open */
SHOTS["lib-select"] = { async at(dev) {
  await goTab("library"); window.scrollTo(0, 0); await wait(600);
  if (!$("#selTog") || !$("#selTog").getClientRects().length) { const f = $("#filtTog"); if (f) { f.click(); await wait(500); } }
  need("#selTog").click(); await wait(600);
  for (const id of ["guide-b2", "guide-b4"]) { const r = $(`.row[data-open="${id}"]`); if (r) { r.click(); await wait(250); } }
  const phone = document.documentElement.dataset.phone === "1";
  if (phone) { need("#selBarGo").click(); await wait(700); }
  else { need("#selMoreTog").click(); await wait(600); }
  const coll = $("#selColl"), all = $("#selAll"), count = $("#selCount"), go = phone ? $("#selBarGo") : $("#selMoreTog");
  const panel = phone ? ($("#selSheet") || go) : ($("#selMore") || go);
  const els = [count, go, all, coll, panel].filter(e => e && e.getClientRects().length);
  const r = box(els, 0);
  return { clip: box({ x: r.x, y: r.y, w: r.w, h: Math.min(r.h, innerHeight - r.y - 2) }, dev === "ph" ? 6 : 14), spots: phone ? { count, coll } : { count, go, all, coll } };
} };

/* Library: ⋯ More open on a computer; ☰ open on a phone (where Sort and the look live) */
SHOTS["lib-more"] = { async at(dev) {
  await goTab("library"); window.scrollTo(0, 0); await wait(600);
  const phone = document.documentElement.dataset.phone === "1";
  let tog = phone ? need("#filtTog") : need("#barMoreTog");
  if (tog.getAttribute("aria-expanded") !== "true") { tog.click(); await wait(600); }
  /* pressing it draws the Library again: find it afresh */
  tog = phone ? need("#filtTog") : need("#barMoreTog");
  const drop = phone ? null : $("#barMore");
  const look = $(".laystrip"), sort = $("#toolsTog"), pin = $("[data-barpin]") || $("#followEdit");
  const els = [tog, drop, look, sort, pin].filter(e => e && e.getClientRects().length);
  const m = need("#main").getBoundingClientRect(), r = box(els, 0);
  return { clip: box({ x: phone ? m.left : r.x, y: r.y, w: phone ? m.width : r.w, h: Math.min(r.h, innerHeight - r.y - 2) }, dev === "ph" ? 6 : 14),
    spots: { more: tog, look, sort, pin } };
} };

/* what stands on the bar: ⋯ More's ticks on a computer; on a phone the line under the drawer, with ☑ Select books and ✎ open */
SHOTS["lib-follow"] = { async at(dev) {
  const phone = document.documentElement.dataset.phone === "1";
  await goTab("library"); window.scrollTo(0, 0); await wait(700); fabOff();
  need(phone ? "#phMoreTog" : "#barMoreTog").click(); await wait(600);
  if (phone) {
    need("#followEdit").click(); await wait(600);
    const tog = need("#phMoreTog"), pin = need("#followEdit"), ticks = $$(".barpins").find(e => e.getClientRects().length) || pin;
    const m = need("#main").getBoundingClientRect(), r = box([tog, pin, ticks], 0);
    return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - 4) }, 6), spots: { more: tog, sel: $("#selTog"), pin } };
  }
  const tog = need("#barMoreTog"), drop = need("#barMore"), pin = need("#barMore [data-barpin]");
  const label = $$("#barMore .lbl").find(l => /Choose what stands here/.test(l.textContent)) || pin;
  return { clip: box([tog, drop], 14), spots: { more: tog, pin: label, sel: $("#selTog") } };
} };

/* Library: ⇅ Sort & layout open */
SHOTS["lib-sort"] = { async at(dev) {
  settings.libTools = true; settings.libFilt = document.documentElement.dataset.phone === "1";
  await goTab("library"); window.scrollTo(0, 0); await wait(700);
  { const t = $$("[data-ftab]").find(e => /Order/.test(e.textContent)); if (t && !$$("[data-sort]").some(e => e.getClientRects().length)) { t.click(); await wait(500); } }
  const sorts = $$("[data-sort]").filter(e => e.getClientRects().length);
  if (!sorts.length) throw new Error("⇅ Sort & layout did not open");
  /* no scrolling here: the bar that follows you down the Library would cover the Sort row */
  if (document.documentElement.dataset.phone === "1") await placeUnder(sorts[0], 40);
  const groups = $$("[data-gb]"), cases = $("#bcGo"), print = $("#libPrint");
  const m = need("#main").getBoundingClientRect(), r = box([...sorts, ...groups, cases, print].filter(e => e && e.getClientRects().length), 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - 2) }, dev === "ph" ? 6 : 14),
    spots: { sort: sorts[0], group: groups[1] || groups[0], country: $('[data-gb="country"]'), cases, print } };
} };

/* places for the made-up shelf: where some are set, one in two countries, one in a world of its own */
const ctySeed = () => {
  const at = { "guide-b0": ["The Lantern Realm"], "guide-b1": ["Lisbon, Portugal"], "guide-b2": ["Norway"], "guide-b4": ["Iceland", "Norway"], "guide-b6": ["Egypt"], "guide-b7": ["Edinburgh, Scotland"], "guide-b9": ["Maine"], "guide-b11": ["Japan"] };
  Object.keys(at).forEach(id => { const b = books.find(x => x.id === id); if (b) b.setIn = at[id]; });
};
/* Library: grouped by country, the row of countries over the books */
SHOTS["lib-country"] = { async at(dev) {
  ctySeed(); settings.libTools = false; settings.libFilt = false;
  await goTo("lib:country"); window.scrollTo(0, 0); await wait(800);
  const fill = need("[data-ctyfill]"), heads = $$(".gpile").filter(e => e.getClientRects().length), row = heads[0], first = heads[Math.min(heads.length, 6) - 1];
  const m = need("#main").getBoundingClientRect(), r = box([fill, row, first].filter(e => e.getClientRects().length), 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h - 14, innerHeight - r.y - 2) }, dev === "ph" ? 6 : 14),
    spots: { ctyfill: fill, ctyhead: heads[0] } };
} };

/* Library: ⛶ Your bookcases */
const caseSeed = dev => {
  const W1 = ["Lantern", "Salt", "Harbour", "Ember", "Willow", "Quill", "Hollow", "Paper", "Glass", "Copper", "Tide", "Juniper"], W2 = ["Letters", "Garden", "Lights", "Winter", "Atlas", "Bell"], CO = ["#17324d", "#8d2f45", "#2f5d50", "#d9793a", "#f1e7cf", "#5b4b8a", "#23395b", "#e9b9c7"], CK = ["#f2c14e", "#f7d9c4", "#f1e7cf", "#23395b", "#a3322b", "#f3e06b", "#e0d2b0", "#5b2a4a"];
  BQC = BQC || {};
  for (let i = 0; i < 34; i++) { const b = Object.assign(blankBook("gcb" + i), { title: "The " + W1[i % 12] + " " + W2[(i * 5 + (i / 12 | 0)) % 6], author: "Mira Vantwell", pages: String(150 + (i * 137) % 420), status: "finished" }); books.unshift(b); BQC[b.id] = { v: b.coverV || 0, b: CO[(i * 3) % 8], k: CK[(i * 3) % 8], t: Date.now() }; }
  quests = Object.assign({}, quests, { cases: [{ id: "gcase", name: "By the window", shelves: dev === "ph" ? 2 : 3, wood: "walnut", at: 1 }, { id: "gcase2", name: "The hall", shelves: 3, wood: "white", at: 1 }] });
  const L = books.filter(b => bcPhysical(b)); const n1 = dev === "ph" ? 13 : 19; L.slice(0, 34).forEach((b, i) => { b.place = { c: i < n1 ? "gcase" : "gcase2", s: i % (i < n1 && dev === "ph" ? 2 : 3), o: i }; });
  loanStart(L[4], "lent", "Mira"); return L;
};
SHOTS["lib-casenew"] = { async at(dev) {
  quests = Object.assign({}, quests, { cases: [] }); await goTab("library"); await wait(400); openBookcases(); await wait(400);
  const p = need("#bcPanel"); $("#bqName", p).value = "By the window"; bqDraft.name = "By the window"; $('[data-bqwood="walnut"]', p).click(); await wait(300);
  const r = p.getBoundingClientRect();
  return { clip: box({ x: r.left, y: r.top, w: r.width, h: Math.min(r.height, innerHeight - r.top) }, 4), spots: { foot: need("#bqFootSay", p), plate: need("#bqName", p) } };
} };
SHOTS["lib-cases"] = { async at(dev) {
  caseSeed(dev); await goTab("library"); await wait(500);
  openBookcases(); await wait(1200);
  const p = need("#bcPanel"); if (dev === "ph") $$(".bcase", p).slice(1).forEach(x => { x.style.display = "none"; }); $$(".bcchip", p).slice(0, 2).forEach((x, i) => $$(".bcchip", p)[i].click()); await wait(300);
  if (dev === "ph") $$(".bcase", p).slice(1).forEach(x => { x.style.display = "none"; });
  const r = p.getBoundingClientRect();
  return { clip: box({ x: r.left, y: r.top, w: r.width, h: Math.min(r.height, innerHeight - r.top) }, 4), spots: { tray: need(".bctray .bcchip.on", p), shelf: need(".bcshelf", p), cam: $$(".bqcam", p)[1], room: need("#bqRoomGo", p) } };
} };
SHOTS["lib-caseroom"] = { async at(dev) {
  caseSeed(dev); await goTab("library"); await wait(400); fabOff(); bqRoomOpen(); await wait(1200);
  const R = need("#bqRoom"); R.className = "bqroom day"; $$(".bcsp:not(.bqgap)", R)[2].click(); await wait(700);
  return { clip: box({ x: 0, y: 0, w: innerWidth, h: innerHeight }, 0), spots: { out: need(".bcsp.out", R) } };
} };

/* A BOOK'S PAGE. guide-b0 is being read (pages, a mark, a series); guide-b5 is finished, a favourite */
const bookAt = async (id) => { await openBook(id); await wait(1100); window.scrollTo(0, 0); await wait(200); return need("#edPage"); };
const vis = e => e && e.getClientRects().length ? e : null;

/* the head: stage, ✓ Finish it, ★, ♡, the Reading card, ✎ Edit and 🔎 Auto-fill. On a phone the bar stands at the foot: the whole screen */
SHOTS["book-head"] = { async at(dev) {
  if (dev === "ph") vHeadOpen = "guide-b0";   /* the list behind ⋯, where ✓ Finish it and ♡ stand */
  const pg = await bookAt("guide-b0");
  const st = need("#vStatus"), timer = vis($("#vTimer")), amb = vis($("#vAmb")), card = need("#secReadCard");
  const fin = [...pg.querySelectorAll("[data-vst]")].find(b => /Finish it/.test(b.textContent));
  const spots = { status: st, finish: fin, rate: vis($("#vRate")), fav: vis($("#vFav")), timer, amb, edit: vis($("#toEdit")), fill: vis($("#vFill")) };
  if (dev === "ph") return { clip: { x: 0, y: 0, w: innerWidth, h: innerHeight }, spots };
  const m = pg.getBoundingClientRect(), r = box([need("#edBack"), st, card, fin], 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: r.h }, 14), spots };
} };

/* ✓ Finish it's window: the day, the mark, a few words, ▾ Go deeper, ✓ Save */
SHOTS["book-finish"] = { async at(dev) {
  finNoteShow = () => {};
  try { localStorage.removeItem("shelfFinDeep"); } catch (e) {}
  const pg = await bookAt("guide-b0");
  [...pg.querySelectorAll("[data-vst]")].find(b => /Finish it/.test(b.textContent)).click(); await wait(1200);
  need("[data-finopen]").click(); await wait(700);
  const s = need("#finSheet");
  const day = need("#finWhenBox", s), mark = need(".finmarks", s), words = need("#finWords", s), mid = need("#finMeh", s), deep = need('[data-fin="deep"]', s), save = need('[data-fin="save"]', s);
  const r = s.getBoundingClientRect();
  if (dev === "ph") { s.scrollTop = 0; await wait(300); }
  return { clip: box({ x: r.left, y: r.top, w: r.width, h: Math.min(r.height, innerHeight - r.top) }, dev === "ph" ? 2 : 10), spots: { day, mark, words, mid, deep, save } };
} };

/* a page long enough to be cut into tabs on a phone: About, Yours, Play */
const longBook = (id) => { const b = books.find(x => x.id === id);
  b.summary = Array.from({ length: 5 }, () => "<p>An invented blurb for a book that does not exist: a harbour, a lamp that has to be lit every evening, and somebody new who has not yet been told why.</p>").join("");
  b.quotes = Array.from({ length: 9 }, (_, i) => "A made-up line kept from a made-up book, number " + (i + 1) + ", long enough to take a second row on a phone.");
  return b; };
/* 🎲 Play: a fold on a computer, a tab of its own on a phone */
/* the round buttons that float at a phone's lower right stood on the words of these pictures */
/* a card of Today that waits as a line: its fold is opened first */
const foldOut = async sel => { const e = $(sel), f = e && e.closest("details[data-tdfold]"); if (f && !f.open) { f.open = true; await wait(500); } };
const fabOff = () => { for (const k of ["#fab", "#lampFab", "#fabBug"]) { const f = $(k); if (f) f.style.visibility = "hidden"; } };
const playAt = async (id, dev) => {
  fabOff();
  settings.playOpen = true;
  if (dev === "ph") longBook(id);
  const pg = await bookAt(id);
  const sec = need("#secPlay");
  vTabFor(sec); await wait(400);
  const head = dev === "ph" ? need('.vtabs [data-vtab="p"]') : need("summary", sec);
  if (dev === "ph") { need(".vtabs").scrollIntoView({ block: "start" }); window.scrollBy(0, -16); await wait(400); } else await place(sec, 14);
  return { pg, sec, head };
};

/* what will you give it?, what you think will happen, a letter for the day you finish */
SHOTS["book-guess"] = { async at(dev) {
  const { pg, sec, head } = await playAt("guide-b0", dev);
  const g = need("[data-vguess]", sec), pred = need("[data-predopen]", sec), go = need("#predGo", sec), letter = need("[data-cap]", sec);
  const m = pg.getBoundingClientRect(), r = box([dev === "ph" ? need(".vtabs") : head, g, pred, go, letter], 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: r.h }, dev === "ph" ? 6 : 14), spots: { play: head, guess: g, pred, keep: go, letter } };
} };

/* the Reading card: the bar and the page, ⏱ Start, the sound, 🏃 Sprint, 📖 Read it here, ☁ From Drive; ▸ More for this book and ▸ readings under it */
SHOTS["book-tools"] = { async at(dev) {
  settings.rcMore = settings.rcWide = true;   /* its buttons stand behind the reading card's ⋯, and on a phone the card opens at its bar */
  const pg = await bookAt("guide-b0");
  const card = need("#secReadCard");
  fabOff();
  const timer = vis($("#vTimer")), amb = vis($("#vAmb")), sprint = vis($("#vSprint")), read = vis($("#rdAdd")), drive = vis($("#rdDrive")), more = vis($("#vMore")), reads = vis($("#vReads"));
  await place(card, dev === "ph" ? 190 : 20);
  const m = pg.getBoundingClientRect(), r = box([card, more, reads].filter(e => e && e.getClientRects().length && (dev !== "ph" || e === card)), 0);
  return { clip: box({ x: dev === "ph" ? m.left : r.x, y: r.y, w: dev === "ph" ? m.width : r.w, h: r.h }, dev === "ph" ? 4 : 14),
    spots: { timer, amb, sprint, read, drive, bm: vis($("#bmShot")), more, reads } };
} };

/* the cover's own buttons: under it on a computer, out at a press on the cover on a phone */
SHOTS["book-cover"] = { async at(dev) {
  await bookAt("guide-b0");
  const art = document.createElement("canvas"); art.width = 400; art.height = 600;
  const g = art.getContext("2d"), sky = g.createLinearGradient(0, 0, 0, 600);
  sky.addColorStop(0, "#16324f"); sky.addColorStop(.65, "#2f6f8f"); sky.addColorStop(1, "#e8b56a");
  g.fillStyle = sky; g.fillRect(0, 0, 400, 600); g.fillStyle = "#f6e7c1"; g.beginPath(); g.arc(290, 130, 48, 0, 7); g.fill();
  g.fillStyle = "#0f2235"; g.beginPath(); g.moveTo(0, 470); g.quadraticCurveTo(110, 410, 210, 455); g.quadraticCurveTo(310, 495, 400, 440); g.lineTo(400, 600); g.lineTo(0, 600); g.fill();
  g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "38px Georgia,serif"; g.fillText("The Lantern", 200, 520); g.fillText("Keeper", 200, 566);
  curCover = art.toDataURL("image/jpeg", .9);
  renderBookView(); await wait(500);
  coverBig(); await wait(600);
  /* on a phone that press opens the picture large too: put away, as a reader does, the buttons stand under the cover */
  const big = $("#picView"); if (big && !big.hidden) { big.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); await wait(500); }
  const cov = need("#coverBig .cbpic > *"), paste = need("#vCovPaste"), all = $$(".covunder button").filter(vis), title = cov;
  window.scrollTo(0, 0); await wait(200);
  const pg = need("#coverBig"), m = pg.getBoundingClientRect(), r = box([cov, ...all], 0);
  return { clip: dev === "ph" ? box({ x: m.left, y: r.y, w: m.width, h: r.h }, 6) : box({ x: r.x, y: r.y, w: 760, h: r.h }, 14), spots: { cover: cov, paste, edit: vis($("#vCovEdit")) } };
} };

/* a finished book's 🎲 Play: the bookplate, 🧠 Questions for later */
SHOTS["book-done"] = { async at(dev) {
  const { pg, sec, head } = await playAt("guide-b5", dev);
  const ql = need("#quizOpen", sec);
  const m = pg.getBoundingClientRect(), r = box([dev === "ph" ? need(".vtabs") : head, ql.closest(".vloan") || ql], 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - 4) }, dev === "ph" ? 6 : 14), spots: { play: head, later: ql } };
} };

/* ▸ More for this book, open: 📤 Lent to…, 📥 Borrowed from…, 🎬 On screen, 🗺 A map of your own… */
SHOTS["book-more"] = { async at(dev) {
  fabOff(); signedIn(); Object.assign(at_("guide-b0"), { status: "want", readings: [], progress: "", driveFile: { id: "gdfl", name: "The Lantern Keeper.epub" } });   /* one not begun has all three groups */
  const pg = await bookAt("guide-b0");
  if (!/▾/.test(need("#vMore").textContent)) { need("#vMore").click(); await wait(500); }
  const G = $$(".vtg"), gr = w => G.find(g => g.querySelector(".lbl").textContent === w);
  const more = need("#vMore"), loans = $$("[data-loan]"), screen = vis($("#screenOpen")), map = vis($("#ownMapAdd"));
  await place(more, 30);
  const els = [more, ...G, ...loans, screen, map].filter(e => e && e.getClientRects().length);
  const m = pg.getBoundingClientRect(), r = box(els, 0);
  return { clip: box({ x: r.x, y: r.y, w: Math.max(r.w, Math.min(m.width, 640)), h: r.h }, dev === "ph" ? 6 : 14),
    spots: { more, lent: loans[0], borrowed: loans[1], screen, map, setup: gr("Set it up"), claude: gr("With Claude"), kept: gr("Kept with it") } };
} };

/* 🎨 Pictures of a story: the list, a group copied, the link sent */
SHOTS["book-pics"] = { async at(dev) {
  fabOff(); signedIn(); const L = [["who", "Mira, the keeper"], ["who", "Old Tam"], ["place", "The lamp room"], ["scene", "The light goes out"], ["scene", "A boat with no name"], ["scene", "Tam on the stairs"], ["scene", "Morning on the rocks"]];
  Object.assign(at_("guide-b0"), { status: "reading", pics: { m: 1, sty: "Soft watercolour with ink lines.", ln: "https://share.gemini.google/An1nventedOne", la: 2, l: L.map(([k, t], i) => ({ n: i + 1, k, t, c: i, ct: "Chapter " + (i + 1), p: "Words." })) } });
  stpS("guide-b0").c = 1; await bookAt("guide-b0"); stpOpen("guide-b0"); await wait(400);
  const w = need("#stpPanel"), h = $$(".stpl details", w); h.forEach((d, i) => { d.open = i === 0 && dev !== "ph"; }); w.scrollTop = dev === "ph" ? 1e5 : 0; await wait(200);
  return { clip: box(w, dev === "ph" ? 4 : 10), spots: { copy: need(".stpcopy", w), link: need(".stplink", w), wait: need(".stpwait", w) } };
} };

/* ▸ 1 reading, open: its dates, + Add a reading */
SHOTS["book-reads"] = { async at(dev) {
  const pg = await bookAt("guide-b0"); vTabFor(need("#vReads"));
  if (!/▾/.test(need("#vReads").textContent)) { need("#vReads").click(); await wait(500); }
  const reads = need("#vReads"), add = need("[data-radd]"), date = vis($("[data-rst]"));
  await place(reads, dev === "ph" ? 190 : 30);
  const els = [reads, add, date, date && date.closest(".boxbtn")].filter(Boolean);
  const m = pg.getBoundingClientRect(), r = box(els, 0);
  return { clip: box({ x: r.x, y: r.y, w: Math.max(r.w, Math.min(m.width, 560)), h: r.h }, dev === "ph" ? 6 : 14), spots: { reads, add, date } };
} };

/* ⚙ View, open: text size, cover size, 🖨 Print. On a phone, ⋯ at the foot open: ⚙ View, 🔎 Auto-fill */
SHOTS["book-view"] = { async at(dev) {
  await bookAt("guide-b0");
  if (dev === "ph") {
    need("#moreTog").click(); await wait(600);
    if (!/▴/.test(need("#viewTog").textContent)) { need("#viewTog").click(); await wait(500); }
    const y = need(".edbar").getBoundingClientRect().top - 90;
    return { clip: { x: 0, y: Math.round(y), w: innerWidth, h: Math.round(innerHeight - y) }, spots: { dots: need("#moreTog"), fill: need("#vFill"), view: need("#viewTog"), print: need("#vPrint") } };
  }
  if (!/▴/.test(need("#viewTog").textContent)) { need("#viewTog").click(); await wait(500); }
  const tog = need("#viewTog"), print = need("#vPrint"), sheet = need("#viewSheet");
  return { clip: box([tog, sheet, need("#vFill")], 12), spots: { view: tog, print, size: vis($("#fsUp")), fill: need("#vFill") } };
} };

/* ✎ Edit: the folds of a book's page being written */
/* a book with half its card written, for the three pictures of ✎ Edit */
const edCard = async () => {
  Object.assign(at_("guide-b0"), { setIn: ["Norway"], from: "Nell", pubYear: "2019", format: "print", lang: "", isbn: "", summary: "A keeper, a harbour and a winter that will not end, told across three seasons.",
    pros: ["The lamp scenes", "She never explains the tide"], cons: ["The uncle"], meh: [], quotes: [], notes: "" });
  await bookAt("guide-b0"); need("#toEdit").click(); await wait(900); fabOff();
  const h = $$("#edPage .edsechead").find(x => /Your words/.test(x.textContent)); if (h.getAttribute("aria-expanded") !== "true") { h.click(); await wait(400); }
};
SHOTS["book-edit"] = { async at(dev) {
  await edCard();
  const card = need(".eiccard"), itself = need('#edPage .edsechead[aria-controls="edsec-book"]');
  await place(card, dev === "ph" ? 120 : 60);
  const line = $$(".eicl", card).find(x => /Set in/.test(x.textContent));
  return { clip: box(card, dev === "ph" ? 6 : 14), spots: { itself, line, add: need(".eicadd button", card), gaps: need("[data-eicgaps]", card) } };
} };
SHOTS["book-edwords"] = { async at(dev) {
  await edCard();
  const sec = need('#edPage .edsechead[aria-controls="edsec-words"]'), l = need("#secLists");
  await place(sec, dev === "ph" ? 120 : 60);
  const m = need("#edPage").getBoundingClientRect(), r = box([sec, l], 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: r.h }, dev === "ph" ? 6 : 14), spots: { words: sec, pt: need("#eicPt"), stamps: need(".eicst") } };
} };
SHOTS["book-gaps"] = { async at(dev) {
  await edCard();
  need("[data-eicgaps]").click(); await wait(400);
  const d = need(".eicgap");
  for (let k = 0; k < 8 && !/language/.test(need("#eicQ").textContent); k++) { need("[data-eicgo]", d).click(); await wait(120); }
  const i = need("#fLang"); i.value = "English"; i.dispatchEvent(new Event("input", { bubbles: true })); await wait(400); i.blur();
  return { clip: ownClip(d, dev), spots: { next: need("[data-eicgo]", d) } };
} };

/* 🎲 Challenges: its three rooms and the Reading room's bands */
SHOTS["ch-rooms"] = { async at(dev) {
  chRoomSet("reading"); await goTab("challenges"); window.scrollTo(0, 0); await wait(900);
  const r = k => $(`[data-chroom="${k}"]`), b0 = $('[data-chband="0"]');
  const els = [r("reading"), r("games"), r("shop"), b0, $('[data-chband="4"]')].filter(e => e && e.getClientRects().length);
  const m = need("#main").getBoundingClientRect(), x = box(els, 0);
  return { clip: box({ x: m.left, y: x.y, w: m.width, h: x.h }, dev === "ph" ? 6 : 14),
    spots: { reading: r("reading"), games: r("games"), shop: r("shop"), cards: r("cards"), medals: r("ach"), bands: b0, week: $('[data-chband="1"]'), month: $('[data-chband="2"]'), year: $('[data-chband="3"]'), any: $('[data-chband="4"]') } };
} };

/* 🛍 Shop → ⏭ Up next: the five steps, the first with its price, two finished toward the third */
SHOTS["ch-uproom"] = { async at(dev) {
  books.filter(b => statusOf(b) === "finished" && !isColl(b)).slice(0, 2).forEach(b => { b.upWas = todayStr(); });
  await goTo("shop:uproom"); window.scrollTo(0, 0); await wait(3200); fabOff();
  const tabs = need(".shopback"), grid = need(".shopgrid"), m = need(".qshop").getBoundingClientRect();
  await place(tabs, dev === "ph" ? 70 : 14);
  const a = tabs.getBoundingClientRect(), b = grid.getBoundingClientRect();
  return { clip: box({ x: m.left, y: a.top, w: m.width, h: Math.min(b.bottom - a.top, innerHeight - a.top - 4) }, dev === "ph" ? 6 : 14),
    spots: { aisle: tabs, buy: $('[data-shopbuy^="up:"]'), earn: $(".upstepb") } };
} };

/* 🎲 Challenges → 🛍 Shop: gold bought with XP, the aisles, 👁 try it on, a price */
SHOTS["ch-shop"] = { async at(dev) {
  chRoomSet("shop"); await goTab("challenges"); window.scrollTo(0, 0); await wait(1000); fabOff();
  if (dev === "ph") await place($('[data-chroom="shop"]'), 14);
  const gold = $("[data-chgold]"), aisle = $("[data-shoptab]"), tryOn = vis($("[data-shoptry]")), buy = vis($("[data-shopbuy]"));
  const els = [gold, aisle, tryOn, buy, $('[data-chroom="shop"]')].filter(e => e && e.getClientRects().length);
  const m = need("#main").getBoundingClientRect(), r = box(els, 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - 4) }, dev === "ph" ? 6 : 14),
    spots: { gold, aisle, tryon: tryOn, buy, shop: $('[data-chroom="shop"]') } };
} };

/* 🏅 Medals: the row of walls */
SHOTS["ach-jump"] = { async at(dev) {
  await goTab("ach"); window.scrollTo(0, 0); await wait(1200); fabOff();
  const all = () => [...document.querySelectorAll("[data-achjump]")].filter(e => e.getClientRects().length);
  if (!all().length) throw new Error("no walls row on Medals");
  if (dev === "ph") { window.scrollTo(0, Math.max(0, scrollY + all()[0].getBoundingClientRect().top - 120)); await wait(500); }
  const jumps = all(), m = need("#main").getBoundingClientRect(), r = box(jumps, 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: r.h }, dev === "ph" ? 6 : 12), spots: { jump: jumps[0] } };
} };

/* a medal opened: large, its steps with their days, ‹ ›, 📖 How it counts and ➡ Take me there */
SHOTS["ach-medal"] = { async at(dev) {
  await goTab("ach"); await wait(1200); fabOff();
  /* a medal part-way up, each step won on a day of its own */
  const r = Object.assign({}, achRows().find(x => x.k === "pagesRead")); r.val = 61250; r.tier = r.tiers.filter(t => r.val >= t).length; r.next = r.tiers.find(t => r.val < t);
  const y = new Date().getFullYear(); achSeen = achSeen || {}; [[0, 3], [0, 21], [2, 9], [6, 14]].forEach(([m, d], i) => { achSeen["pagesRead|" + (i + 1)] = +new Date(y, m, d, 12); });
  achDrawn.set("pagesRead", r); medalOpen("pagesRead", ["pagesRead", "pages"]);
  /* the whole of it in one picture on a phone: the medal a little smaller */
  if (dev === "ph") { need("#medalSheet .mscoin").style.width = "44%"; need("#medalSheet .mspay").remove(); }
  await wait(700); const d = need("#medalSheet"), b = d.getBoundingClientRect();
  return { clip: { x: b.left, y: b.top, w: b.width, h: Math.min(b.height, innerHeight - b.top - 2) },
    spots: { at: need("#medalSheet .msat"), steps: need("#medalSheet .mssteps"), next: $$("#medalSheet [data-msgo]").filter(e => e.getClientRects().length)[1], how: need('#medalSheet [data-msfold="how"]'), go: need("#medalSheet [data-achgo]") } };
} };

/* 🏅 Medals: Nearly there, and a medal on its wall */
SHOTS["ach-wall"] = { async at(dev) {
  await goTab("ach"); window.scrollTo(0, 0); await wait(1200);
  const near = need("[data-achnear]");
  await place(near, 50);
  const medal = [...document.querySelectorAll("#main button")].find(b => b.getClientRects().length && /Bronze|Silver|Gold/.test(b.textContent) && !b.dataset.achnear);
  const els = [near, medal].filter(e => e && e.getClientRects().length);
  const m = need("#main").getBoundingClientRect(), r = box(els, 0);
  return { clip: box({ x: m.left, y: r.y - 30, w: m.width, h: Math.min(r.h + 30, innerHeight - r.y + 26) }, dev === "ph" ? 6 : 14),
    spots: { near, medal } };
} };

/* 🎲 Challenges → 📖 Reading → Today: today's three, 👀 tomorrow's open with ⏩ Do them today, your runs */
SHOTS["ch-today"] = { async at(dev) {
  chRoomSet("reading"); await goTab("challenges"); window.scrollTo(0, 0); await wait(1000); fabOff();
  const b0 = $('[data-chband="0"]'); if (b0) { b0.click(); await wait(500); }
  if (!$("#qAhead")) { need("#qPeek").click(); await wait(600); }
  const three = [...document.querySelectorAll("#main *")].find(e => e.children.length === 0 && /^Today's three$/.test(e.textContent.trim()));
  await place(three || need("#qPeek"), 30);
  const peek = need("#qPeek"), ahead = need("#qAhead"), run = vis($('[data-run="touch"]'));
  const els = [three, peek, ahead, dev === "ph" ? null : run].filter(e => e && e.getClientRects().length);
  const m = need("#main").getBoundingClientRect(), r = box(els, 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - 4) }, dev === "ph" ? 6 : 14, { bottom: 5 }),
    spots: { three, peek, ahead, run: dev === "ph" ? null : run } };
} };

/* a band of the Reading room, and the one button in it a way is about */
const chBand = async (k, sel) => {
  chRoomSet("reading"); await goTab("challenges"); window.scrollTo(0, 0); await wait(900); fabOff();
  need(`[data-chband="${k}"]`).click(); await wait(700);
  const b = need(sel), card = b.closest(".qcard,.hcard,.sec") || b.parentElement;
  await placeUnder(card, 52);
  return { b, card, band: need(`[data-chband="${k}"]`) };
};
/* a card down to the last thing in it: two side by side are stretched to one height, and the rest is empty */
const cardTo = (card, last) => { const c = card.getBoundingClientRect(), z = last.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: Math.min(c.bottom, z.bottom + 18) - c.top }; };
SHOTS["ch-month"] = { async at(dev) {
  const { b, card } = await chBand(2, "#customGo");
  return { clip: box(cardTo(card, b), dev === "ph" ? 6 : 14, { top: 44 }), spots: { make: b } };
} };
/* the year's twelve as a window: five lit by books finished this year, one grey pane pressed */
SHOTS["ch-twelve"] = { async at(dev) {
  const y = String(quests.year), N = ["Fantasy", "Mystery", "Romance", "Horror", "Science Fiction", "Historical", "Poetry", "Thriller", "Adventure", "Humor", "Travel", "Contemporary"];
  const own = books.filter(b => !isColl(b) && b.kind !== "ai"), fin = own.filter(b => statusOf(b) === "finished").slice(0, 5), todo = own.filter(b => statusOf(b) !== "finished").slice(0, 5);
  own.forEach(b => { b.genres = []; });
  fin.forEach((b, i) => { b.genres = [N[[0, 2, 4, 7, 8][i]]]; b.readings = [{ id: "tw" + i, start: y + "-01-01", end: y + "-01-0" + (i + 2) }]; b.dateFinished = y + "-01-0" + (i + 2); });
  todo.forEach(b => { b.genres = ["Mystery"]; }); fin.slice(0, 3).forEach(b => { b.genres.push("Mythology"); });
  N.forEach(g => { genres[g] = SHELF_SECTIONS[g] || genreColor(g); });
  questInit(); delete quests.gFrom; quests.round = 1; quests.genres = N.map(g => ({ g, got: false })); quests.wins12 = {}; q12On = "Mystery"; quests.xp = 9000; questCheck();
  const { b, card } = await chBand(3, ".qtwelve"), c = need(".q12card", card);
  return { clip: box(cardTo(card, c), dev === "ph" ? 6 : 14, { top: 44 }), spots: { lit: need(".q12pane.lit", card), dim: need('.q12pane[aria-expanded="true"]', card), three: need(".q12three", c), swap: need("#q12Swap", c) } };
} };
SHOTS["ch-year"] = { async at(dev) {
  const { b, card } = await chBand(3, "#roadGo");
  return { clip: box(cardTo(card, $("details", card) || b), dev === "ph" ? 6 : 14, { top: 44 }), spots: { road: b } };
} };

/* 🎲 Challenges → 🕹 Games, its top: the rooms and 🔎 Find a game */
SHOTS["ch-gtop"] = { async at(dev) {
  chRoomSet("games"); chGameSet(""); await goTab("challenges"); window.scrollTo(0, 0); await wait(1000); fabOff();
  if (dev === "ph") await place(need('[data-chroom="reading"]'), 14);   /* ch-gtop: past a dated event's card */
  const g = need('[data-chroom="games"]'), find = need("#gFind"), r = box([need('[data-chroom="reading"]'), g, find, $(".gdoors")], 0), m = need("#main").getBoundingClientRect();
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - (dev === "ph" ? 70 : 4)) }, dev === "ph" ? 6 : 14), spots: { games: g, find } };
} };
SHOTS["ch-dare"] = { async at(dev) {
  const { b, card } = await chBand(4, "#qDraw"), cell = card.closest(".qcell") || card; await place(cell, 20);
  return { clip: box(cell, dev === "ph" ? 6 : 14), spots: { dare: b } };
} };

/* Around the world, a round a month old: what is still to find, and a finish that named no place */
SHOTS["ch-world"] = { async at(dev) {
  ctySeed();
  const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  quests.alw = quests.alw || {}; quests.alw.world = { from: day(30), round: 1 };
  [["guide-b1", 12], ["guide-b3", 8], ["guide-b5", 4]].forEach(([id, n]) => { const b = books.find(x => x.id === id); b.status = "finished"; b.readings = [{ id: "grw" + id, start: day(n + 5), end: day(n) }]; b.dateFinished = day(n); });
  settings.wAll = 0; settings.wTab = "real"; settings.wStamp = null; settings.wPin = null; settings.wTk = 0;
  const { card } = await chBand(4, ".alw-world"); $(".alw-world .wstamp:not(.blank)").click(); await wait(300); const c2 = need(".alw-world").closest(".qcell"); await place(c2, 20);
  return { clip: box(c2, dev === "ph" ? 6 : 14), spots: { wtabs: $$(".alw-world [data-wtab]")[1], wstamp: need(".alw-world .wstamp"), worldsay: need(".alw-world [data-ctyfill]"), wtick: need(".alw-world .wtk b"), worldlib: need(".alw-world .wall summary") } };
} };

/* 🎲 Challenges → 🕹 Games: 📅 Today's boards, with a made-up fortnight behind it (no row of seven: a pack's note would cover it) */
SHOTS["ch-daily"] = { async at(dev) {
  { const t = questToday(), now = Date.now(); quests.led = quests.led || {}; settings.gdayShut = ""; settings.gdayCal = "";
    [[12, 3], [11, 8], [10, 8], [9, 2], [7, 1], [6, 8], [5, 8], [3, 4], [2, 8], [1, 2]].forEach(([n, c]) => GDAY_GAMES.slice(0, c).forEach(k => { quests.led[gdayKey(k, dayBack(t, n))] = [5, now]; }));
    ["gwy", "ptg"].forEach(k => { quests.led[gdayKey(k)] = [5, now]; }); }
  chRoomSet("games"); chGameSet(""); await goTab("challenges"); window.scrollTo(0, 0); await wait(1000); fabOff();
  const shelf = need(".gdaily"); gDoorFor(shelf); await wait(500); await (dev === "ph" ? placeUnder(shelf, 10) : place(shelf, 30));
  const m = need("#main").getBoundingClientRect(), r = box(shelf, 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - 4) }, dev === "ph" ? 6 : 14),
    spots: { daily: dev === "ph" ? need(".gdc") : need('[data-gdayopen="gwy"]'), days: need(".gdday.all"), row: need(".gdrow") } };
} };

/* 🎲 Challenges → 🕹 Games: the families, one open, the ones played most first */
SHOTS["ch-games"] = { async at(dev) {
  { const ks = chTiles().map(t => t.k); quests.gplay = { ym: questToday().slice(0, 7), d: { guide: { [ks[0]]: 5, [ks[7]]: 3, [ks[12]]: 2 } } }; }
  chRoomSet("games"); chGameSet(""); await goTab("challenges"); window.scrollTo(0, 0); await wait(900); fabOff();
  gDoorFor(need(".gfam")); await wait(500);
  const fam = $$(".gfam").filter(e => e.getClientRects().length);
  const row = need(".gfams"), tiles = $$(".gtile[data-chgame]").filter(e => e.getClientRects().length && !row.contains(e));
  await place(row, dev === "ph" ? 20 : 30);
  const m = need("#main").getBoundingClientRect(), r = box([row, ...tiles.slice(0, dev === "ph" ? 6 : 12)], 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - 4) }, dev === "ph" ? 6 : 14),
    spots: { family: fam.find(e => e.dataset.gfam === "Words"), yours: fam[0], tile: tiles[0] } };
} };

/* a game opened: 🙈 hides it, ‹ All games goes back */
SHOTS["ch-game"] = { async at(dev) {
  settings.gShelf = "Which book is it?"; chRoomSet("games"); chGameSet(""); await goTab("challenges"); await wait(900); fabOff();
  chGameOpen(chTiles()[0].k); await wait(900);
  if (!$(".gphead")) { need(".gtile[data-chgame]").click(); await wait(900); }
  const head = need(".gphead"); await place(head, 20);
  return { clip: box(need(".gphead"), dev === "ph" ? 6 : 14), spots: { hide: need("#gMore"), snd: dev === "ph" ? need("#gXp") : $("#gSnd"), back: need("#gBack") } };
} };

/* 🗺 The floor plan, one per row and column: a case dealt off a fixed seed, two people placed and a third in hand;
   the plan under its switches, then the cards beside (or under) it */
const planSeed = async () => {
  settings.flrRules = "line"; settings.arcGame = "flr";
  const P = lsqMake(6, "gentle", flrRng(11), 60000);
  arcPut("lsq", Object.assign({}, P, { v: 1, n: 6, why: "", place: Array(6).fill(-1), maybe: {}, marks: [], acc: [], hints: 0, over: false, won: false, at: 5 }));
  const s = arcSlot("lsq"); s.place[0] = s.sol[0]; s.place[1] = s.sol[1]; s.maybe[s.sol[2]] = [2]; LSQ_SEL = 2; LSQ_TOOL = "note";
  await goTo("arc:flr"); await wait(900); document.querySelectorAll(".golight").forEach(e => e.classList.remove("golight"));
};
SHOTS["ch-plan"] = { async at(dev) {
  await planSeed();
  /* a phone has no room for the story, and its tab bar stood over the tools */
  if (dev === "ph") { need(".lsq .flrprem").style.display = "none"; ["#tabbar", ".tabs"].forEach(s => { const t = $(s); if (t) t.style.visibility = "hidden"; }); fabOff(); }
  await place(need(".flrrules"), 60);
  const r = need(".flrrules").getBoundingClientRect(), b = need(".lsq .flrboard").getBoundingClientRect();
  return { clip: box({ x: b.left, y: r.top, w: b.width, h: need(".lsqtools").getBoundingClientRect().bottom - r.top }, dev === "ph" ? 6 : 12), spots: { rules: need('[data-flrrules="line"]'), board: need(".lsq .flrgrid"), tools: need('[data-lsqtool="note"]') } };
} };
SHOTS["ch-plan2"] = { async at(dev) {
  /* a phone has the faces in a strip under the board, and the picked one's clue */
  await planSeed(); const card = dev === "ph" ? need('.lsqfc[data-lsqsel="2"]') : need('.lsqcard[data-lsqsel="2"]'), top = dev === "ph" ? need(".lsqstrip") : need(".lsq .flrprem"); await place(top, 60);
  const a = top.getBoundingClientRect(), z = need(".lsq .flrfoot").getBoundingClientRect();
  return { clip: box({ x: z.left, y: a.top, w: z.width, h: Math.min(z.bottom - a.top, innerHeight - a.top - (dev === "ph" ? 70 : 0)) }, dev === "ph" ? 6 : 12),
    spots: { card, who: need(".lsqwho"), hint: need("[data-lsqhint]") } };
} };

/* 💎 Diamonds: an invented picture, hills under a moon with a lit house, and a section of it half filled */
const diaScene = (w, h) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 0, h * .62); g.addColorStop(0, "#1f2a5a"); g.addColorStop(.6, "#6b5b95"); g.addColorStop(1, "#f2a65a");
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = "#fbe9b7"; x.beginPath(); x.arc(w * .7, h * .2, w * .12, 0, 7); x.fill();
  [["#3f5e5a", .55, .1], ["#2f4a3c", .66, .08], ["#1d3327", .8, .06]].forEach(([k, y, a], i) => {
    x.fillStyle = k; x.beginPath(); x.moveTo(0, h);
    for (let t = 0; t <= 40; t++) x.lineTo(w * t / 40, h * (y + a * Math.sin(t / 40 * 6 + i * 2)));
    x.lineTo(w, h); x.fill(); });
  x.fillStyle = "#4a2c2a"; x.fillRect(w * .2, h * .62, w * .22, h * .16); x.fillStyle = "#8c3b2e"; x.beginPath(); x.moveTo(w * .16, h * .63); x.lineTo(w * .31, h * .52); x.lineTo(w * .46, h * .63); x.fill();
  x.fillStyle = "#ffd166"; x.fillRect(w * .24, h * .67, w * .05, h * .05); x.fillRect(w * .33, h * .67, w * .05, h * .05);
  return c.toDataURL("image/png");
};
SHOTS["today-dia"] = { async at(dev) {
  const key = "__big|guide", from = Date.parse("2026-11-20T09:00"), D = diaGeo(152, 208, 4), u = diaBits("", 152 * 208);   /* the finer chart: see A FINER CHART */
  coverCache.set(key, diaScene(760, 1040)); settings.bigWay = "dia"; settings.diaDrill = "round";
  quests.pics = Object.assign({ towns: {} }, quests.pics || {}, { big: { key, at: from } });
  [0, 1, 2, 4].forEach(s => diaSecCells(D, s).forEach(i => diaPut(u, i)));
  quests.bigpic = { key, n: 494, cols: 19, rows: 26, fk: 8, from, placed: [], fd: diaBitsStr(u), at: from, sec: 9 };
  quests.led = Object.assign({}, quests.led || {}); for (let i = 0; i < 220; i++) quests.led["t:guide:" + i] = [0, from + 1 + i];
  quests.buys = [{ id: "g", at: 1, kind: "gold", cost: 0, coins: 60 }];
  await goTab("overview"); await wait(400); await bigOpen(); await wait(500);
  const v = need("#bigView"), cv = need("#bigBoard"), ch = bigChartMemo, bits = () => bigDiaBits(bigBoard());
  /* two colours in by hand, and a third begun */
  const left = diaLeft(D, ch, bits(), 9).n, by = left.map((n, c) => [n, c]).filter(a => a[0]).sort((a, b) => b[0] - a[0]);
  const tap = i => { const r = cv.getBoundingClientRect(), o = { clientX: r.left + (i % D.fc - D.sc + .5) * r.width / D.sc, clientY: r.top + (Math.floor(i / D.fc) - 2 * D.sr + .5) * r.height / D.sr, pointerId: 1, bubbles: true }; cv.dispatchEvent(new PointerEvent("pointerdown", o)); cv.dispatchEvent(new PointerEvent("pointerup", o)); };
  for (const [, c] of [by[1], by[2]]) { need('[data-bigcol="' + c + '"]', v).click();
    for (let k = 0; k < 200; k++) { const i = diaSecCells(D, 9).find(i => ch.cell[i] === c && !diaHas(bits(), i)); if (i == null) break; tap(i); } }
  need('[data-bigcol="' + by[0][1] + '"]', v).click(); await wait(400);
  const br = cv.getBoundingClientRect(); document.activeElement && document.activeElement.blur();
  return { clip: { x: 0, y: 0, w: Math.min(innerWidth, Math.round(br.right + 24)), h: innerHeight }, spots: { map: need('[data-bigsec="map"]', v), col: need(".bigsw.on", v), board: cv, here: need('[data-diafill="sec"],[data-diafill="free"]', v), whole: need('[data-diafill="all"]', v), say: need("#bigSay", v) } };
} };
/* ✂ A PICTURE CUT TO ITS SHAPE: a red fish-shaped kite on plain paper, cut by the slider */
SHOTS["ch-dcut"] = { async at(dev) {
  const c = document.createElement("canvas"); c.width = 800; c.height = 1200; const x = c.getContext("2d");
  x.fillStyle = "#e9e1cf"; x.fillRect(0, 0, 800, 1200);
  x.fillStyle = "#1f6f78"; x.beginPath(); x.moveTo(400, 760); x.lineTo(250, 1080); x.lineTo(400, 1010); x.lineTo(550, 1080); x.fill();
  x.fillStyle = "#c0392b"; x.beginPath(); x.moveTo(400, 130); x.bezierCurveTo(760, 330, 660, 700, 400, 860); x.bezierCurveTo(140, 700, 40, 330, 400, 130); x.fill();
  x.strokeStyle = "#f2b134"; x.lineWidth = 34; [360, 480, 600].forEach(y => { x.beginPath(); x.moveTo(205, y); x.quadraticCurveTo(400, y + 110, 595, y); x.stroke(); });
  x.fillStyle = "#fff"; x.beginPath(); x.arc(400, 270, 52, 0, 7); x.fill(); x.fillStyle = "#22201c"; x.beginPath(); x.arc(400, 270, 24, 0, 7); x.fill();
  settings.pdSize = "cosy"; settings.arcGame = "pd"; settings.pzCutTol = 48; await goTo("arc:pd"); await wait(700);
  document.querySelectorAll(".golight").forEach(e => e.classList.remove("golight"));
  dcuAsk(c.toDataURL("image/png"), { n: "The kite" }); await wait(900); fabOff();
  const p = need("#dcuPanel"), r = p.getBoundingClientRect();
  return { clip: { x: Math.max(0, Math.round(r.left) - 6), y: Math.max(0, Math.round(r.top) - 6), w: Math.round(Math.min(innerWidth, r.width + 12)), h: Math.round(Math.min(innerHeight - Math.max(0, r.top - 6), r.height + 12)) }, spots: { shape: need('[data-dcu="k:heart"]', p), much: need('[data-r="s"]', p), tool: need('[data-dcu="tool:go"]', p), dia: need('[data-r="dia"]', p), keep: need('[data-dcu="keep:1"]', p) } };
} };
SHOTS["ch-dia"] = { async at(dev) {
  const id = "guide-dia"; books.push(Object.assign(blankBook(id), { title: "The House Below the Moon", author: "A. N. Author", status: "read" }));
  slivKeys = new Set([...(slivKeys || []), id]); coverCache.set(id, diaScene(400, 600));
  settings.pzSrc = ""; settings.pdSize = "cosy"; settings.arcGame = "pd"; settings.diaDrill = "round";
  quests.buys = [{ id: "g", at: 1, kind: "gold", cost: 0, coins: 60 }];
  slotClose("arc", "pd"); const s = pdDeal(id), D = pzDiaGeoOf(s), u = diaBits("", D.fc * D.fr);
  await pzDiaLoad(s); const ch = pzDiaChart(s).ch;
  [0, 1, 2, 3].forEach(k => diaSecCells(D, k).forEach(i => diaPut(u, i)));
  const c0 = diaLeft(D, ch, u, 6).n.map((n, c) => [n, c]).sort((a, b) => b[0] - a[0]);
  let half = 0; diaSecCells(D, 6).forEach(i => { if (ch.cell[i] === c0[0][1] && half < c0[0][0] * .6) { diaPut(u, i); half++; } });
  s.bits = diaBitsStr(u); s.got = diaCount(u); s.moves = s.got; s.sec = 6; pzDiaCur = { at: s.at, c: c0[0][1] };
  await goTo("arc:pd"); await wait(900); document.querySelectorAll(".golight").forEach(e => e.classList.remove("golight"));
  if (dev === "ph" && !$(".pzfull")) { const p = $('[data-pzfull="1"]'); if (p) { p.click(); await wait(700); } }
  const full = $(".pzfull"); if (!full) await place(need(".pzdiapal"), 40);
  const a = need(".pzdiapal").getBoundingClientRect(), bs = [...document.querySelectorAll(".pzdiafill .btn")].map(e => e.getBoundingClientRect()), b = need(".pzdia canvas").getBoundingClientRect();
  return { clip: full ? { x: 0, y: 0, w: innerWidth, h: innerHeight } : box([a, b, ...bs], 14),
    spots: { col: need(".pzdiapal .bigsw.on"), board: need(".pzdia canvas"), free: need('[data-diafill="free"]'), whole: need('[data-diafill="all"]') } };
} };

/* 👥 Against the crowd: the card in Always there, and the line in the finish window */
SHOTS["ch-crowd"] = { async at(dev) {
  const R = [3.1, 4.4, 4.6, 2.9, 3.9, 4.1, 4.45, 3.6, 3.8], N = Date.now();
  hcwUnits().forEach((u, i) => { hcStars[u.k] = [N, R[i % R.length], 120 + i * 777, 4000, "s" + i]; }); hcwMore = false;
  const { b, card } = await chBand(4, ".alw-crowd");
  await place(card, 40); fabOff(); await wait(300);
  const rows = $$(".lsrow", card);
  return { clip: box(card, dev === "ph" ? 6 : 12), spots: { tally: need(".alwhead", card), far: rows[0], more: need("[data-hcwmore]", card) } };
} };
SHOTS["bk-crowd"] = { async at(dev) {
  const b = books.find(x => !isColl(x) && statusOf(x) === "finished" && markNum(x.rating) != null);
  hcStars[hcwKey(b, null)] = [Date.now(), 3.7, 2140, 9000, "s"]; await goTab("overview"); await wait(300);
  finSheetOpen({ id: b.id, en: "", rid: (readsOf(b)[0] || {}).id || "", lines: [] }); await wait(500); fabOff();
  const w = need("#finSheet"), m = need(".finmarks", w).closest(".finsec");
  return { clip: box(m, dev === "ph" ? 4 : 10), spots: { mark: need(".finmarks", w), theirs: need(".hcwfin", w) } };
} };

/* 🎲 Challenges → 🎴 Cards: a pack, the genre and author packs, the trading post */
SHOTS["ach-cards"] = { async at(dev) {
  chRoomSet("cards"); await goTab("challenges"); await wait(1100);
  const buy = need("[data-packbuy]"), post = vis($("[data-post]")), genre = vis($('[data-packtype="genre"]'));
  const head = need(".cardspacks .cardslbl");
  await place(head, 60);
  const els = [head, buy, post, genre].filter(e => e && e.getClientRects().length);
  const m = need("#main").getBoundingClientRect(), r = box(els, 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - 4) }, dev === "ph" ? 6 : 14),
    spots: { buy, post, genre } };
} };

/* the quotes on a finished book: ❝ Add a quote…, 📷 off a photo */
SHOTS["book-quotes"] = { async at(dev) {
  const pg = await bookAt("guide-b5");
  { const q0 = $("#secQuotes") || $("#vQuotePhoto"); if (q0 && typeof vTabFor === "function") { vTabFor(q0); await wait(300); } }
  const photo = need("#vQuotePhoto"), sec = photo.closest(".sec,.hcard,section") || photo.parentElement;
  const add = sec.querySelector("input,textarea");
  await place(sec, 70);
  return { clip: box(sec, dev === "ph" ? 6 : 14, { top: 44 }), spots: { add, photo } };
} };

/* ---- 📖 the reader, on a stand-in text ----
   The book being read (guide-b0) is given a file by name only; rdLoad hands
   the reader an invented text of six chapters instead of reading a file, the
   way the smoke does. Nothing of a real book. */
const READER_TEXT = (() => {
  let h = "";
  const para = ["The lantern keeper counted the boats as they came in, each one a small light on the dark water, and wrote the number in the book she kept under the stair.",
    "By the third week the harbour had learned her habits: the lamp lit at dusk, the window open an inch, the kettle on the stove that never quite boiled.",
    "Nobody asked what the numbers were for. They were simply kept, the way the tide was kept, and the weather, and the names of the boats that did not come back."];
  for (let i = 0; i < 6; i++) { h += "<h2>Chapter " + (i + 1) + "</h2>"; for (let k = 0; k < 7; k++) h += "<p>" + para[(i + k) % 3] + " " + para[(i + k + 1) % 3] + "</p>"; }
  return h;
})();
const readerAt = async (dev, opts) => {
  const b = books.find(x => x.id === "guide-b0");
  b.readFile = { name: "the-lantern-keeper.epub", size: 120000 };
  try { rdLoad = async () => READER_TEXT; } catch (e) {}
  if (opts && opts.before) opts.before(b);
  await openReader("guide-b0");
  await until(() => rdState && document.getElementById("readerPage") && $("#rdText p"), 6000);
  await wait(700);
  return need("#readerPage");
};
window.__guideReader = readerAt;
/* the reader's own picture in the text (an invented drawing), for 🖼 Keep this picture */
const READER_PIC = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300"><rect width="480" height="300" fill="#dbe7ee"/><circle cx="380" cy="80" r="34" fill="#f6e7c1"/><path d="M0 220 Q120 170 240 215 T480 205 V300 H0Z" fill="#2f6f8f"/><rect x="60" y="120" width="26" height="100" fill="#f8f4ea"/><path d="M60 120 h26 l-13 -30z" fill="#c8443c"/></svg>');
const readerTextWithPic = () => READER_TEXT.replace("</h2>", '</h2><p><img src="' + READER_PIC + '" alt="" style="max-width:100%"></p>');
/* the reader claims Claude is set up, so its 📖 and 💬 buttons draw (nothing is sent: the picture rig blocks the sync server) */
const claudeOn = () => { SYNC.supa = SYNC.supa || {}; SYNC.user = SYNC.user || { id: "guide" }; if (!CFG.url) CFG.url = "https://example.supabase.co"; };
/* select the first words of the second paragraph, the way a finger or a mouse would */
const readerSelect = async (words) => {
  const p = $$("#rdText p").find(x => x.textContent.trim().length > 40);
  const t = p.firstChild;
  /* a phone selects by itself (user-select is off there): hand the reader its own range */
  if ($(".rdview.rdtouch")) { rdState.tsel = { a: { n: t, o: 0 }, z: { n: t, o: words } }; rdOwnPaint(rdState); if (rdState.onSel) rdState.onSel(); await wait(400); return; }
  const r = document.createRange(); r.setStart(t, 0); r.setEnd(t, words);
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  document.dispatchEvent(new Event("selectionchange")); await wait(400);
};
const rdBar = () => need(".rdtop .rdbar"), rdFoot = () => need(".rdbottom");
/* the book's page: 📖 Read it here, ⤓ Another file, ☁ From Drive */
SHOTS["rd-open"] = { async at(dev) {
  settings.rcMore = settings.rcWide = true;   /* its buttons stand behind the reading card's ⋯, and on a phone the card opens at its bar */
  const b = books.find(x => x.id === "guide-b0"); b.readFile = { name: "the-lantern-keeper.epub", size: 120000 };
  const keep = CFG.googleClientId; CFG.googleClientId = "guide.apps.googleusercontent.com";
  try { drvLoadGis = async () => {}; } catch (e) {}
  const pg = await bookAt("guide-b0"); fabOff();
  const open = need("#rdOpen"), card = need("#secReadCard");
  await place(card, dev === "ph" ? 190 : 40);
  const m = pg.getBoundingClientRect(), r = box(need("#secReadCard"), 0);
  CFG.googleClientId = keep;
  return { clip: box({ x: dev === "ph" ? m.left : r.x, y: r.y, w: dev === "ph" ? m.width : r.w, h: r.h }, dev === "ph" ? 6 : 14), spots: { open, add: vis($("#rdAdd")), drive: vis($("#rdDrive")) } };
} };
/* the reader with its bars: ‹ Back, 🔖, ☰, ⇆ Pages at the top; the bar, the count, 🎧 Listen, 🌙 at the foot */
SHOTS["rd-page"] = { async at(dev) {
  const pg = await readerAt(dev);
  return { clip: box(pg, 0), spots: { back: $("#rdBack"), bm: $("#rdBm"), toc: $("#rdToc"), mode: $("#rdMode"), drag: $("#rdDrag"), pos: $("#rdPos"), listen: $("#rdListen"), night: $("#rdNight"), clock: $("#rdClock") } };
} };
/* words selected: 🖍 Highlight, 📖 What does it mean?, 💬 What does this mean? */
SHOTS["rd-sel"] = { async at(dev) {
  claudeOn();
  const pg = await readerAt(dev);
  /* three words, eighteen letters: a word to look up and a passage to explain, both on offer */
  await readerSelect(18);
  const keep = need("#rdKeep"), word = vis($("#rdWord")), mean = vis($("#rdMean"));
  const strip = keep.closest(".rdask") || keep.parentElement;
  return { clip: box([strip, rdFoot()], 6), spots: { keep, word, mean } };
} };
/* a longer passage selected: 💬 What does this mean? (a word alone offers 📖 instead) */
SHOTS["rd-mean"] = { async at(dev) {
  claudeOn();
  await readerAt(dev);
  await readerSelect(70);
  const keep = need("#rdKeep"), mean = need("#rdMean"), strip = keep.closest(".rdask") || keep.parentElement;
  return { clip: box([strip, rdFoot()], 6), spots: { keep, mean } };
} };
/* a highlight tapped: ❝ Keep it, ✕ Remove the mark */
SHOTS["rd-hl"] = { async at(dev) {
  const pg = await readerAt(dev);
  await readerSelect(5); need("#rdKeep").click(); await wait(500);
  const mk = await until(() => $("#rdText mark.rdhl"), 3000); if (!mk) throw new Error("no highlight was made");
  mk.click(); await wait(500);
  const bar = await until(() => $("#rdHlBar"), 3000); if (!bar) throw new Error("the highlight's bar didn't open");
  return { clip: box([bar, mk], 10), spots: { hlkeep: $("#rdHlKeep"), hloff: $("#rdHlOff") } };
} };
/* a picture in the text pressed: 🖼 Keep this picture */
SHOTS["rd-pic"] = { async at(dev) {
  try { rdLoad = async () => readerTextWithPic(); } catch (e) {}
  const b = books.find(x => x.id === "guide-b0"); b.readFile = { name: "the-lantern-keeper.epub", size: 120000 };
  await openReader("guide-b0"); await until(() => rdState && $("#rdText img"), 6000); await wait(600);
  const img = need("#rdText img"); img.scrollIntoView({ block: "center" }); await wait(300);
  /* the view hears a press as pointerdown then pointerup at the same point */
  { const r = img.getBoundingClientRect(), o = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, bubbles: true };
    img.dispatchEvent(new PointerEvent("pointerdown", o)); img.dispatchEvent(new PointerEvent("pointerup", o)); await wait(500); }
  const bar = await until(() => $("#rdPicBar"), 3000); if (!bar) throw new Error("the picture's bar didn't open");
  return { clip: box([bar, img], 10), spots: { pickeep: $("#rdPicKeep") } };
} };
/* ☰ the side panel on Contents: its tabs, the chapters, and the rows under them */
SHOTS["rd-toc"] = { async at(dev) {
  claudeOn();
  await readerAt(dev);
  rdState.panelGo("toc"); await wait(500);
  const box_ = need("#rdTocBox"), tab = k => $('[data-rdtab="' + k + '"]', box_), last = $$(".rdtocrow", box_).filter(vis).pop();
  const c = box_.getBoundingClientRect();
  return { clip: box({ x: c.left, y: c.top, w: c.width, h: last ? last.getBoundingClientRect().bottom + 14 - c.top : c.height }, 6),
    spots: { chapter: $(".rdtocch", box_), hl: tab("hl"), wd: tab("wd"), bm: tab("bm"), find: tab("find"), look: $$("button", box_).filter(vis).find(b => /How it reads/.test(b.textContent)), nb: tab("nb"), listen: tab("listen"), ask: tab("ask"), photo: vis($("#rdPhotoGo", box_)), save: $('[data-rdsave="epub"]', box_) } };
} };
/* 🔎 Find */
SHOTS["rd-find"] = { async at(dev) {
  await readerAt(dev);
  rdState.panelGo("find"); await wait(500);
  const box_ = need("#rdTocBox"), qf = need("#rdFindQ", box_); qf.value = "lantern"; need("#rdFindBtn", box_).click(); await wait(600);
  return { clip: box(box_, 6), spots: { findq: qf, findgo: $("#rdFindBtn", box_) } };
} };
/* Aa: typeface, size, paper, the eye-saving light */
SHOTS["rd-look"] = { async at(dev) {
  await readerAt(dev);
  rdState.panelGo("look"); await wait(500);
  const box_ = need("#rdTocBox");
  /* the panel scrolls: the typefaces at the top of the picture, the paper row in it */
  $$("[data-rdkface]", box_)[0].scrollIntoView({ block: "start" }); await wait(300);
  return { clip: box(box_, 6), spots: { face: $$("[data-rdkface]", box_)[1], size: $("#rdkSize", box_) } };
} };
/* Aa, further down: how a page turns, and the papers */
SHOTS["rd-turn"] = { async at(dev) {
  /* the shoot asks the browser for less movement; the panel would say so in this picture alone */
  { const mm = window.matchMedia; window.matchMedia = q => /reduced-motion/.test(q) ? { matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm.call(window, q); }
  await readerAt(dev);
  rdState.panelGo("look"); await wait(500);
  const box_ = need("#rdTocBox");
  const turn = need(".rdkturn", box_), lab = turn.closest(".rdlf") || turn;
  lab.scrollIntoView({ block: "start" }); await wait(300);
  /* the rows that scroll stand under the panel's own head */
  const hd = need(".rdtoctabs", box_).getBoundingClientRect().bottom; box_.scrollTop -= Math.max(0, hd + 14 - lab.getBoundingClientRect().top); await wait(200);
  const c = box_.getBoundingClientRect(), z = $$('[data-rdkpaper]', box_).pop().getBoundingClientRect().bottom + 70;
  return { clip: box({ x: c.left, y: c.top, w: c.width, h: Math.min(z, c.bottom) - c.top }, 6), spots: { turn: $$("[data-rdkturn]", box_)[1], paper: $$("[data-rdkpaper]", box_)[2] } };
} };
/* Aa, further down: the eye-saving light */
SHOTS["rd-light"] = { async at(dev) {
  await readerAt(dev);
  rdState.panelGo("light"); await wait(500);
  const box_ = need("#rdTocBox"), c = box_.getBoundingClientRect(), last = need("#rdkAwake", box_).closest(".rdlf,.rdkrow,label,div") || $("#rdkAwake", box_);
  return { clip: box({ x: c.left, y: c.top, w: c.width, h: Math.min(c.height, last.getBoundingClientRect().bottom + 30 - c.top) }, 6), spots: { lit: $("#rdkLit", box_), warm: $("#rdkWarm", box_), clock: $("#rdkClock", box_), awake: $("#rdkAwake", box_) } };
} };
/* 🎧: read aloud and the sleep timer */
SHOTS["rd-listen"] = { async at(dev) {
  await readerAt(dev);
  rdState.panelGo("listen"); await wait(600);
  const box_ = need("#rdTocBox"), c = box_.getBoundingClientRect(), last = need("#rdlSleep", box_);
  return { clip: box({ x: c.left, y: c.top, w: c.width, h: Math.min(c.height, last.getBoundingClientRect().bottom + 24 - c.top) }, 6), spots: { go: $("#rdlGo", box_), voice: vis($("#rdlVoice", box_)), sleep: last } };
} };
/* the same page's 🎵 Songs, a book with three of them */
SHOTS["rd-songs"] = { async at(dev) {
  await musicAt(); try { drvLoadGis = async () => {}; } catch (e) {}
  await readerAt(dev);
  rdState.songs = MU_SONGS.slice(0, 3).map((p, i) => "gs" + i);
  rdState.panelGo("sound"); await wait(600);
  const box_ = need("#rdTocBox"); need('[data-rdsnd="songs"]', box_).click(); await wait(500);
  const vol = need("#rdlMv", box_), tab = need('[data-rdsnd="songs"]', box_); MP.err = ""; MP.state = "pause"; MP.took = null; mpPaint(); rdMpPaint(); await wait(300);
  const c = box_.getBoundingClientRect(), bot = Math.max(...$$("button,input,select,.hint", box_).filter(vis).map(e => e.getBoundingClientRect().bottom));
  return { clip: box({ x: c.left, y: c.top, w: c.width, h: Math.min(c.height, bot + 24 - c.top) }, 6), spots: { songs: tab, vol: vis($("[data-rdsongplay]", box_)) || vol } };
} };
/* 👓 How it reads, Sound: the three dials, radio and songs */
SHOTS["rd-sound"] = { async at(dev) {
  await readerAt(dev);
  rdState.panelGo("sound"); await wait(600);
  const box_ = need("#rdTocBox"); need('[data-ambd="0"]', box_).click(); await wait(300);
  const c = box_.getBoundingClientRect(), bot = Math.max(...$$("button,input,select,.hint", box_).filter(vis).map(e => e.getBoundingClientRect().bottom));
  return { clip: box({ x: c.left, y: c.top, w: c.width, h: Math.min(c.height, bot + 24 - c.top) }, 6), spots: { rain: $('[data-ambd="0"]', box_), radio: $('[data-rdsnd="radio"]', box_), songs: $('[data-rdsnd="songs"]', box_) } };
} };

/* ---- 🧩 a puzzle book, stood in for ----
   The reader is handed a PDF drawn here: three pages painted on canvas, their
   words given as a PDF's own text layer gives them. Page 1 the case and its six
   guests in a row (bpzNamesIn reads them), page 2 the plan, a grid of six by
   six, page 3 the book's answer. Nothing is fetched and no file is read:
   pdfOpen is stood in for, as a comic's own doc stands in for a PDF's.
   Everything here is invented. */
const PZ = { w: 595, h: 842, g: { x: 95, y: 290, w: 405, h: 405, n: 6 } };
const pzItems = p => {
  const T = [], line = (str, x, y, size = 11) => T.push({ str, x, y, size });
  if (p === 0) {
    line("1. The Orchard Supper", 60, 90, 18);
    line("Six guests came up to the orchard house that night and sat at the round table:", 60, 132);
    line("Alder Bryony Caspar Delphine Ewan Fenwick", 60, 150);
    line("The lamp was lit at dusk. Before the pears were served, the host lay dead in the cellar.", 60, 168);
    ["Alder sat with the door at his back, nearest the stair.", "Bryony sat straight across the table from Alder.",
      "Caspar had a window on his left and Delphine on his right.", "Ewan sat beside the one who went down to the cellar last.",
      "Fenwick never sat next to Bryony."].forEach((t, i) => line((i + 1) + ". " + t, 60, 214 + i * 24));
    line("Who sat where, and who went down to the cellar?", 60, 356, 12);
  } else if (p === 1) {
    line("1. The Orchard Supper", 60, 90, 18);
    line("The round table, seen from above. One guest to a square.", 60, 132);
    line("Door", 265, 262, 10); line("Window", 508, 495, 10); line("Stair", 48, 495, 10);
    line("— 2 —", 282, 806, 10);
  } else {
    line("Solutions", 60, 70, 18);
    line("1.", 40, 110, 12); line("The murderer is Caspar.", 64, 110, 12);
    ["Alder had the door behind him, so he sat in the top row.", "Bryony sat straight across, in the bottom row.",
      "Caspar's window puts him on the right, Delphine beside him.", "Ewan sat beside Caspar, who went down last.",
      "Fenwick takes the last square, away from Bryony."].forEach((t, i) => line((i + 1) + ". " + t, 40, 150 + i * 22));
  }
  return T;
};
const pzDraw = (p, x) => {
  x.fillStyle = "#1e1e1e"; x.textBaseline = "alphabetic";
  for (const t of pzItems(p)) { x.font = (t.size >= 18 ? "bold " : "") + t.size + "px Georgia, serif"; x.fillText(t.str, t.x, t.y + t.size * 0.8); }
  if (p === 1) {
    const g = PZ.g, st = g.w / g.n;
    x.strokeStyle = "#141414"; x.lineWidth = 2.4; x.strokeRect(g.x, g.y, g.w, g.h);
    x.lineWidth = 1.4; x.beginPath();
    for (let i = 1; i < g.n; i++) { x.moveTo(g.x + i * st, g.y); x.lineTo(g.x + i * st, g.y + g.h); x.moveTo(g.x, g.y + i * st); x.lineTo(g.x + g.w, g.y + i * st); }
    x.stroke();
    /* a door in the top wall and a window in the right one, joined to the frame as a plan's are */
    x.lineWidth = 2.4; x.beginPath(); x.moveTo(g.x + 150, g.y); x.lineTo(g.x + 150, g.y - 14); x.lineTo(g.x + 200, g.y - 14); x.lineTo(g.x + 200, g.y); x.stroke();
    x.beginPath(); x.moveTo(g.x + g.w, g.y + 180); x.lineTo(g.x + g.w + 12, g.y + 180); x.lineTo(g.x + g.w + 12, g.y + 230); x.lineTo(g.x + g.w, g.y + 230); x.stroke();
  }
};
const pzDoc = () => {
  const page = p => ({
    getViewport: ({ scale }) => ({ width: PZ.w * scale, height: PZ.h * scale, scale, rotation: 0 }),
    render: ({ canvasContext: x, viewport: vp, transform }) => {
      const c = x.canvas, px = transform ? transform[0] : 1;
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
      x.setTransform(px * vp.scale, 0, 0, px * vp.scale, 0, 0); pzDraw(p, x); x.setTransform(1, 0, 0, 1, 0, 0);
      return { promise: Promise.resolve() }; },
    getTextContent: async () => ({ items: pzItems(p).map(t => ({ str: t.str, dir: "ltr", transform: [t.size, 0, 0, t.size, t.x, PZ.h - t.y - t.size * 0.8], width: t.str.length * t.size * 0.48, height: t.size, hasEOL: true })), styles: {} }),
    getAnnotations: async () => [], getOperatorList: async () => ({ fnArray: [], argsArray: [] }), cleanup() {} });
  const pages = [0, 1, 2].map(page);
  return { numPages: 3, destroy() {}, getPageLabels: async () => null, getOutline: async () => null,
    getPage: async i => { const g = pages[i - 1]; if (!g) throw new Error("no such page"); return g; } };
};
window.__guidePzDoc = pzDoc;
/* the puzzle book open in the reader on its plan page, 🧩 off */
const pzReaderAt = async (dev) => {
  const b = books.find(x => x.id === "guide-b3"); b.readFile = { name: "the-orchard-cipher.pdf", size: 640000 };
  try { rdLoad = async () => RD_PDF; pdfOpen = async () => ({ lib: { TextLayer: CbzNoText }, doc: pzDoc(), comic: false }); } catch (e) {}
  rdPdfPut("guide-b3", new Blob(["%PDF-1.4 a stand-in"], { type: "application/pdf" }));
  await openReader("guide-b3");
  await until(() => rdState && rdState.pdf && $("#rdText .rdsheet canvas"), 8000); await wait(500);
  pdfGoPage(rdState, 1); await wait(400);
  await until(() => rdState.pdf.els[1].querySelector(".rdsheet canvas"), 6000); await wait(700);
  return need("#readerPage");
};
const pzOn = async () => { const s = rdState; if (!bpzOf(s).on) { need("#rdBpz").click(); await wait(600); } return s; };
const pzFramed = async () => {
  const s = await pzOn(); await bpzDo(s, "frame"); await wait(500); await bpzDo(s, "use"); await wait(500);
  const Z = bpzOf(s), rec = Z.recs && Z.recs[1]; if (!rec || !rec.g || !rec.g.length) throw new Error("the grid was not framed"); return { s, Z, rec };
};
/* two guests sure, one in two maybes, a square crossed, Delphine's letter in hand */
const pzMarks = async () => {
  const { s, Z, rec } = await pzFramed();
  const tap = (r, c, L, n) => { for (let i = 0; i < n; i++) bpzTapRec(rec, 0, r, c, L); };
  tap(0, 2, "A", 2); tap(5, 3, "B", 2); tap(2, 5, "C", 1); tap(3, 5, "C", 1); tap(1, 0, null, 1); tap(4, 4, "E", 1);
  Z.sel = "D"; bpzPaint(s, 1); bpzBar(s, true); await wait(500);
  return { s, Z, rec };
};
/* the strip and the plan above it, cut to the page's own width on the computer */
const pzClip = (bar, over, dev) => {
  const b = bar.getBoundingClientRect(), o = over.getBoundingClientRect();
  if (dev === "ph") return box([bar, over], 6, { top: 36 });
  const x0 = Math.min(b.left, o.left - 40), x1 = Math.max(b.right, o.right + 40), y0 = o.top - 36;
  return box({ x: x0, y: y0, w: x1 - x0, h: b.bottom - y0 }, 8);
};
/* the plan page in the reader: 🧩 in the foot bar */
SHOTS["rd-pz"] = { async at(dev) {
  const pg = await pzReaderAt(dev);
  { const v = rdView(); if (v) v.scrollTop -= 30; await wait(300); }
  return { clip: box(pg, 0), spots: { pz: need("#rdBpz"), plan: need('.rdpg[data-p="1"] .rdsheet canvas') } };
} };
/* 🧩 on: ▦ Squares or ✏️ Pen, ▦ Frame the grid, ✓ Done */
SHOTS["rd-pzframe"] = { async at(dev) {
  await pzReaderAt(dev); await pzOn();
  const bar = need("#rdBpzBar"), cv = need('.rdpg[data-p="1"] .rdsheet canvas');
  return { clip: pzClip(bar, cv, dev), spots: { sq: need('[data-bpzdo="sq"]', bar), pen: need('[data-bpzdo="pen"]', bar), frame: need('[data-bpzdo="frame"]', bar), done: need('[data-bpzdo="done"]', bar) } };
} };
/* the frame found on the grid, its corners to drag; Across, Down and ✓ Use it in the strip */
SHOTS["rd-pzfit"] = { async at(dev) {
  await pzReaderAt(dev); const s = await pzOn(); await bpzDo(s, "frame"); await wait(600);
  const bar = need("#rdBpzBar"), fr = need(".bpzframe");
  return { clip: pzClip(bar, fr, dev), spots: { fr, corner: $$(".bpzh", fr)[3] || fr, across: $$(".bpzstep", bar)[0], use: need('[data-bpzdo="use"]', bar) } };
} };
/* the grid marked: the guests' letters, 📄 Clues, ✓ Check, 💡, 🔑, ↶, ✓ Done */
SHOTS["rd-pzmarks"] = { async at(dev) {
  await pzReaderAt(dev); await pzMarks();
  const bar = need("#rdBpzBar"), grid = need(".bpzgrid");
  return { clip: pzClip(bar, grid, dev), spots: { chip: $$(".bpzchip", bar)[3], sure: need('[data-bpzsq="0:0:2"]'), maybe: need('[data-bpzsq="0:2:5"]'), cross: need('[data-bpzsq="0:1:0"]'),
    clues: need('[data-bpzdo="clues"]', bar), check: need('[data-bpzdo="check"]', bar), hint: need('[data-bpzdo="hint"]', bar), key: need('[data-bpzdo="ans"]', bar), undo: need('[data-bpzdo="undo"]', bar), done: need('[data-bpzdo="done"]', bar), more: vis($('[data-bpzdo="more"]', bar)) } };
} };
/* 🔑 pressed: The murderer is …, Check, 🔑 Solution, 📖 Its page; and 💡's step, covered until held */
SHOTS["rd-pzkey"] = { async at(dev) {
  await pzReaderAt(dev); const { s, Z } = await pzMarks();
  Z.sol = new Map([[1, { pos: { A: [0, 2], B: [5, 3], C: [2, 5], D: [3, 0], E: [1, 5], F: [4, 1] }, rows: 6, cols: 6, j: 2, n: 1, who: "Caspar",
    steps: ["Alder had the door behind him, so he sat in the top row.", "Bryony sat straight across, in the bottom row.", "Caspar's window puts him on the right, Delphine beside him.", "Ewan sat beside Caspar, who went down last.", "Fenwick takes the last square, away from Bryony."] }]]);
  await bpzDo(s, "ans"); await wait(300); await bpzHint(s, 1); await wait(500);
  const bar = need("#rdBpzBar");
  return { clip: pzClip(bar, need(".bpzgrid"), dev), spots: { who: need("[data-bpzin]", bar), guess: need('[data-bpzdo="guess"]', bar), sol: need('[data-bpzdo="sol"]', bar), solgo: need('[data-bpzdo="solgo"]', bar), step: need(".bpzhint", bar), solved: vis($(".bpzsolved", bar)) } };
} };

/* a book of numbered puzzles, two a page, the answers at the back under the same numbers: an invented one */
const NUM_T = ["The Two Lanterns", "A Bag of Walnuts", "The Ferryman's Clock", "Seven Crates", "The Baker's Round", "Three Candles", "The Long Ladder", "Nine Buttons", "The Salt Scales", "Four Bridges", "The Tinker's Purse", "A Row of Elms", "The Orchard Wall", "Two Kettles", "The Bell Rope", "A Yard of Ribbon", "The Miller's Sacks", "Five Gates", "The Slow Barge", "Six Oars"];
const numItems = p => { const out = [], put = (str, x, y, size, b) => out.push({ str, x, y, size, b });
  if (p < 2) return p ? [{ str: "Twenty Evening Puzzles", x: 90, y: 200, size: 26, b: 1 }] : [];
  if (p < 12) [0, 1].forEach(k => { const n = (p - 2) * 2 + k, y = 60 + k * 250; put(`${n + 1}. ${NUM_T[n].toUpperCase()}`, 130, y, 15, 1);
    ["Two travellers set out from one inn, each with a lantern", "that burns for a whole number of hours. One is lit an hour", "before the other, and both go out at the stroke of nine.", "For how long did each of them burn?"].forEach((t, i) => put(t, 50, y + 34 + i * 22, 13)); });
  else if (p === 12) put("ANSWERS", 190, 60, 22, 1);
  else if (p < 18) [0, 1, 2, 3].forEach(k => { const n = (p - 13) * 4 + k, y = 60 + k * 125; put(`${n + 1}. ${NUM_T[n].toUpperCase()}`, 130, y, 15, 1);
    ["Four hours and three hours. The first was lit at five and the", "second at six, and no other pair of whole hours will do."].forEach((t, i) => put(t, 50, y + 32 + i * 22, 13)); });
  return out; };
const numDoc = () => { const W = 450, H = 620, pages = Array.from({ length: 24 }, (_, p) => ({
  getViewport: ({ scale }) => ({ width: W * scale, height: H * scale, scale, rotation: 0 }),
  render: ({ canvasContext: x, viewport: vp, transform }) => { const c = x.canvas, px = transform ? transform[0] : 1;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.setTransform(px * vp.scale, 0, 0, px * vp.scale, 0, 0); x.fillStyle = "#1c1917"; x.textBaseline = "top";
    numItems(p).forEach(t => { x.font = `${t.b ? 700 : 400} ${t.size}px Georgia, serif`; x.fillText(t.str, t.x, t.y); }); x.setTransform(1, 0, 0, 1, 0, 0); return { promise: Promise.resolve() }; },
  getTextContent: async () => ({ items: numItems(p).map(t => ({ str: t.str, dir: "ltr", transform: [t.size, 0, 0, t.size, t.x, H - t.y - t.size * 0.8], width: t.str.length * t.size * 0.5, height: t.size, hasEOL: true })), styles: {} }),
  getAnnotations: async () => [], getOperatorList: async () => ({ fnArray: [], argsArray: [] }), cleanup() {} }));
  return { numPages: 24, destroy() {}, getPageLabels: async () => null, getOutline: async () => null, getPage: async i => pages[i - 1] }; };
window.__guideNumDoc = numDoc;
SHOTS["rd-pznum"] = { async at(dev) {
  const b = books.find(x => x.id === "guide-b3"); b.readFile = { name: "twenty-evening-puzzles.pdf", size: 640000 };
  try { rdLoad = async () => RD_PDF; pdfOpen = async () => ({ lib: { TextLayer: CbzNoText }, doc: numDoc(), comic: false }); } catch (e) {}
  rdPdfPut("guide-b3", new Blob(["%PDF-1.4 a stand-in"], { type: "application/pdf" }));
  await openReader("guide-b3"); await until(() => rdState && rdState.pdf && $("#rdText .rdsheet canvas"), 8000); await wait(500);
  pdfGoPage(rdState, 5); await until(() => rdState.pdf.els[5].querySelector(".rdsheet canvas"), 6000); await wait(600);
  const s = await pzOn(); await bpzDo(s, "ans"); await until(() => $("[data-bpznum]"), 6000); await wait(200); await bpzDo(s, "sol"); await wait(500); fabOff();
  const bar = need("#rdBpzBar"), bx = need(".bpzsolbox"), sh = need('.rdpg[data-p="5"] .rdsheet canvas');
  const b1 = bar.getBoundingClientRect(), o = sh.getBoundingClientRect();
  const clip = dev === "ph" ? box([bar, sh], 6) : box({ x: b1.left, y: o.top, w: b1.width, h: b1.bottom - o.top }, 0);
  return { clip, spots: { num: need("[data-bpznum]", bar), sol: need('[data-bpzdo="sol"]', bar), page: need('[data-bpzdo="solgo"]', bar), self: need('[data-bpzdo="self"]', bar), ans: bx } };
} };

/* an EPUB of the same: the puzzle's name over its answer too */
SHOTS["rd-pzname"] = { async at(dev) {
  const b = books.find(x => x.id === "guide-b3"); b.readFile = { name: "twenty-evening-puzzles.epub", size: 640000 };
  const q = ["Two travellers set out from one inn, each with a lantern that burns for a whole number of hours.", "One is lit an hour before the other, and both go out at the stroke of nine.", "For how long did each of them burn?"].map(t => "<p>" + t + "</p>").join("");
  const html = NUM_T.map(t => '<div class="rdch"><h2>' + t + "</h2>" + q + q + "</div>").join("") + '<div class="rdch"><h2>Solutions</h2>' + NUM_T.map((t, i) => "<h3>" + (10 + i * 2) + "–" + (11 + i * 2) + ": " + t + "</h3><p>Four hours and three hours. The first was lit at five and the second at six, and no other pair of whole hours will do.</p>").join("") + "</div>";
  try { rdLoad = async () => html; } catch (e) {}
  await openReader("guide-b3"); await until(() => rdState && $("#rdText h2"), 8000); await wait(600);
  const s = rdState; if (s.mode !== "scroll") { need("#rdMode").click(); await wait(500); }
  bpzToggle(s); await wait(400); bpzTxGo(s, bpzTx(s)[6].q); await wait(600); await bpzDo(s, "ans"); await bpzDo(s, "sol"); await wait(400); fabOff();
  const bar = need("#rdBpzBar"), bx = need(".bpzsolbox"), v = rdView().getBoundingClientRect(), b1 = bar.getBoundingClientRect();
  return { clip: box({ x: b1.left, y: v.top, w: b1.width, h: b1.bottom - v.top }, 0), spots: { name: need("[data-bpztx]", bar), sol: need('[data-bpzdo="sol"]', bar), page: need('[data-bpzdo="solgo"]', bar), ans: bx } };
} };

/* the same book told in two cases, with a puzzle of scraps and one of two drawings: invented, as all of it is */
const CASES_T = [["The Mill at Low Water", ["The Tin Lantern", "A Torn Bill", "The Two Tracings", "The End of It"]], ["The Night Ferry", ["The Salt Scales", "Four Bridges", "The Bell Rope", "The End of It"]]];
const pzDrawn = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); f(g); return c; };
const pzPlate = g => { const C = 150; g.fillStyle = "#dfe7e4"; g.strokeStyle = "#1f4f4a"; g.lineWidth = 5; g.beginPath(); g.arc(C, C, 140, 0, 7); g.fill(); g.stroke(); g.lineWidth = 3; [112, 70].forEach(r => { g.beginPath(); g.arc(C, C, r, 0, 7); g.stroke(); });
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; g.beginPath(); g.ellipse(C + 91 * Math.cos(a), C + 91 * Math.sin(a), 15, 7, a, 0, 7); g.fillStyle = i % 2 ? "#c2603f" : "#2f6f8f"; g.fill(); }
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(C, C); g.lineTo(C + 62 * Math.cos(a), C + 62 * Math.sin(a)); g.stroke(); } };
const pzScraps = () => { const P = pzDrawn(300, 300, pzPlate), cut = [0, .9, 1.9, 2.8, 4, 5.2, 6.283], at = [[10, 20, .5], [250, 0, -.7], [470, 60, 1.2], [60, 260, 2.2], [290, 270, -1.6], [500, 290, .2]];
  return pzDrawn(800, 600, g => at.forEach(([x, y, r], i) => { const a0 = cut[i], a1 = cut[i + 1], m = (a0 + a1) / 2; g.save(); g.translate(x + 130, y + 130); g.rotate(r); g.translate(-72 * Math.cos(m), -72 * Math.sin(m)); g.beginPath(); g.moveTo(6 * Math.cos(m), 6 * Math.sin(m)); g.arc(0, 0, 143, a0 + .02, a1 - .02); g.closePath(); g.clip(); g.drawImage(P, -150, -150); g.restore(); })); };
const pzTrace = l => pzDrawn(420, 420, g => { g.strokeStyle = "#222"; g.lineWidth = 5; g.strokeRect(14, 14, 392, 392); g.lineWidth = 2; g.strokeStyle = "#999"; for (let i = 1; i < 7; i++) { g.beginPath(); g.moveTo(14 + i * 56, 14); g.lineTo(14 + i * 56, 406); g.moveTo(14, 14 + i * 56); g.lineTo(406, 14 + i * 56); g.stroke(); } g.strokeStyle = "#222"; g.lineWidth = 26; g.lineCap = "round"; l.forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }); });
const casesHtml = () => { let no = 8; const im = c => '<p><img src="' + c.toDataURL() + '" alt=""></p>';
  return CASES_T.map(([c, l]) => "<div class='rdch'><h2>" + c + "</h2><p>The river had dropped three feet in the night, and what it left on the stones was nobody's idea of a fine morning.</p>" + l.map(t => "<h3>" + t + "</h3><p>" + (t === "The End of It" ? "So that was who it was, and everyone at the mill said afterwards that they had known." : "It lay where the miller's boy had found it. Nobody had touched it since, or so each of them said in turn.") + "</p>" + (t === "A Torn Bill" ? im(pzDrawn(300, 300, pzPlate)) + im(pzScraps()) : t === "The Two Tracings" ? im(pzTrace([[126, 70, 126, 210], [294, 210, 294, 350]])) + im(pzTrace([[126, 210, 294, 210], [294, 70, 294, 210]])) : "") + (t === "The End of It" ? "" : "<h4>" + ({ "The Tin Lantern": "Who lit it last?", "A Torn Bill": "How many leaves ring the plate?", "The Two Tracings": "Which number do they make?" }[t] || "What was it worth?") + "</h4>")).join("") + "</div>").join("")
    + "<div class='rdch'><h2>Solutions</h2>" + CASES_T.map(([c, l]) => "<h3>" + c + "</h3>" + l.map(t => "<h4>" + (no += 2) + ": " + t + "</h4><p>It was so, and no other way would do.</p>").join("")).join("") + "</div>"; };
/* the book open with 🧩 and 🔑 on, its key made, at puzzle i */
const casesAt = async (dev, i) => {
  signedIn(); const b = books.find(x => x.id === "guide-b3"); b.readFile = { name: "the-mill-at-low-water.epub", size: 640000 }; const html = casesHtml(); try { rdLoad = async () => html; } catch (e) {}
  const led = quests.led = quests.led || {}; Object.keys(led).filter(k => /^pz.?:guide-b3/.test(k)).forEach(k => delete led[k]);
  b.bpzKey = { v: 1, at: 1, k: { 1: { t: "word", a: "the ferryman", f: [] }, 2: { t: "number", a: "16", f: [], h: ["Start from the edge and count one quarter of it.", "The leaves are evenly spaced all the way round.", "A quarter of the plate has four."] }, 3: { t: "number", a: "4", f: [], h: ["Lay them over each other in your mind.", "Their frames are the same.", "Two strokes come from each."] }, 5: { t: "word", a: "x", f: [] } },
    c: { 1: { l: [{ n: "Ada Quince", w: "runs the mill, and slept through it" }, { n: "Ned Varga", w: "mends the wheel; was seen on the bank" }, { n: "The ferryman", w: "says the river was too high to cross" }, { n: "Old Mrs Pell", w: "buys her flour on Thursdays" }], m: { 0: 1, 2: 2 } } } };
  await openReader("guide-b3"); await until(() => rdState && $("#rdText h3"), 8000); await wait(600); const s = rdState; if (s.mode !== "scroll") { need("#rdMode").click(); await wait(500); }
  await Promise.all($$("#rdText img").map(m => m.decode().catch(() => {}))); bpzToggle(s); await wait(300); if (!bpzOf(s).txOn) await bpzDo(s, "ans"); bpzTxGo(s, bpzTx(s)[i].q); await wait(500); fabOff(); await pzPin(s, i); return s; };
/* puzzle i in the strip, whichever heading the view has come to rest on */
const pzPin = async (s, i) => { for (let k = 0; k < 2; k++) { bpzOf(s).txPick = { here: bpzTxHere(s), i }; bpzBar(s, true); await wait(200); } };
const fullClip = () => { const v = rdView().getBoundingClientRect(), b = need("#rdBpzBar").getBoundingClientRect(); return box({ x: b.left, y: v.top, w: b.width, h: b.bottom - v.top }, 0); };
SHOTS["rd-pzans"] = { async at(dev) {
  const s = await casesAt(dev, 1); questMark("pz:guide-b3:1"); bpzOf(s).hintAt = { 2: 1 }; bpzOf(s).keyTyped = { 2: "12" }; await pzPin(s, 1); const bar = need("#rdBpzBar");
  return { clip: fullClip(), spots: { type: need("[data-bpzk]", bar), hint: need('[data-bpzdo="khint"]', bar), said: need(".bpzhints", bar) } };
} };
SHOTS["rd-pzcase"] = { async at(dev) {
  const s = await casesAt(dev, 1); questMark("pz:guide-b3:1"); questMark("pz:guide-b3:3"); await pzPin(s, 1); bpzFileOpen(s, 0); await wait(400); if (dev === "ph") { need(".bpzfile").scrollTop = 250; await wait(200); } const bx = need(".bpzfile"), rows = $$(".bpzrows li", bx), end = rows[rows.length - 1];
  const qz = need(".bpzqz", bx).getBoundingClientRect(), b = need("#rdBpzBar").getBoundingClientRect(), v = bx.getBoundingClientRect(), x = dev === "ph" ? v.left : Math.max(v.left, qz.left - 40), w = dev === "ph" ? v.width : Math.min(v.width, qz.width + 80);
  return { clip: box({ x, y: v.top, w, h: (dev === "ph" ? b.bottom : Math.min(v.bottom, qz.bottom + 12)) - v.top }, 0), spots: { file: vis($('[data-bpzdo="file"]')), rows: rows[1], wait: end, cast: $$(".bpzper", bx)[0] } };
} };
const tableClip = dev => { const b = need(".bptbox").getBoundingClientRect(), t = need(".bpttools").getBoundingClientRect(); return box(dev === "ph" ? b : { x: t.left - 150, y: b.top, w: t.width + 300, h: b.height }, 0); };
SHOTS["rd-pzlay"] = { async at(dev) {
  const s = await casesAt(dev, 2); await bpzDo(s, "table"); await wait(400); bptDo(s, "over"); await wait(400); const t = bpzOf(s).tab; t.T.x = 34; t.T.y = 26; t.T.r = 4; bptDraw(s); await wait(300);
  return { clip: tableClip(dev), spots: { pics: $$("[data-bptpic]")[1], turn: need('[data-bpt="turn"]'), over: need('[data-bpt="over"]'), see: need('[data-bptsl="f"]') } };
} };
SHOTS["rd-pzcut"] = { async at(dev) {
  const s = await casesAt(dev, 1); await bpzDo(s, "table"); await wait(300); bptPick(s, 1); await bptCut(s); await wait(500); bptPose(s); const t = bpzOf(s).tab, c = t.c, g = c.wh[0]; if (!c) throw new Error("no pieces");
  const put = (i, r, dx, dy) => { const p = c.L[i]; p.r = r; p.x = g[0] + dx; p.y = g[1] + dy; }; put(0, -28, 50, 34); c.sel = 1; c.L[1].r = 40; c.L[1].z = 9; bptPickPiece(s); await wait(200);
  const st = need(".bptstage").getBoundingClientRect(), w = Math.min(st.width, Math.max(need(".bpttools").getBoundingClientRect().width, c.w * t.k) + 60), bb = need(".bptbox").getBoundingClientRect();
  return { clip: dev === "ph" ? tableClip(dev) : box({ x: st.left + (st.width - w) / 2, y: bb.top, w, h: bb.height }, 0), spots: { piece: c.L[1].cv, whole: need('[data-bpt="uncut"]') } };
} };

/* ---- ❝ a quote to its page, 💬 Ask the book, the Contents' foot: on the stand-in text ---- */
const QUOTE_LINES = ["Nobody asked what the numbers were for.", "By the third week the harbour had learned her habits"];
/* 📖 beside a quote on the book's page opens the reader at it */
SHOTS["rd-qread"] = { async at(dev) {
  const b = books.find(x => x.id === "guide-b0"); b.readFile = { name: "the-lantern-keeper.epub", size: 120000 }; b.quotes = QUOTE_LINES.slice();
  await bookAt("guide-b0"); fabOff();
  { const q0 = $("#secQuotes"); if (q0 && typeof vTabFor === "function") { vTabFor(q0); await wait(300); } }
  const rows = $$("#app .lbox.quote .li.q"); if (!rows.length) throw new Error("no quote rows on the page");
  const sec = rows[0].closest(".lbox") || rows[0].parentElement; await place(sec, dev === "ph" ? 30 : 40);
  return { clip: box(sec, dev === "ph" ? 6 : 14), spots: { quote: rows[0], read: need("[data-qread]", rows[0]) } };
} };
/* ☰ → Highlights: the book's quotes among the highlights, each a press, its place beside it */
SHOTS["rd-hlq"] = { async at(dev) {
  await readerAt(dev, { before: b => { b.quotes = QUOTE_LINES.slice(); } });
  await readerSelect(18); need("#rdKeep").click(); await wait(500);
  rdState.panelGo("hl"); await wait(700);
  const box_ = need("#rdTocBox"), qrow = need("[data-rdqgo]", box_), rows = $$(".rdtocrow", box_).filter(vis), last = rows[rows.length - 1];
  const c = box_.getBoundingClientRect();
  return { clip: box({ x: c.left, y: c.top, w: c.width, h: last ? last.getBoundingClientRect().bottom + 14 - c.top : c.height }, 6),
    spots: { hl: $('[data-rdtab="hl"]', box_), qrow, where: qrow.querySelector(".hint"), mark: vis($("[data-rdmk]", box_)) } };
} };
/* ☰ → 💬 Ask the book: a question, and an answer kept with its line from the book */
SHOTS["rd-ask"] = { async at(dev) {
  claudeOn();
  await readerAt(dev, { before: b => { b.askLog = [{ q: "Who keeps the book under the stair?", a: "The lantern keeper does. She counts the boats as they come in each evening and writes the number in a book she keeps under the stair, and nobody has asked her what the numbers are for.", quote: "wrote the number in the book she kept under the stair", at: todayStr(), f: 0.18 }]; } });
  rdState.panelGo("ask"); await wait(700);
  const box_ = need("#rdTocBox"), row = need(".rdaskrow", box_), c = box_.getBoundingClientRect();
  return { clip: box({ x: c.left, y: c.top, w: c.width, h: Math.min(c.height, row.getBoundingClientRect().bottom + 14 - c.top) }, 6),
    spots: { ask: $('[data-rdtab="ask"]', box_), q: need("#rdAskIn", box_), go: need("#rdAskGo", box_), answer: need(".cha", row), quote: vis($(".rdaskq", row)) } };
} };
/* the foot of ☰ Contents: 📷 Find my page from a photo, and the two ⬇ Save rows */
SHOTS["rd-tocfoot"] = { async at(dev) {
  claudeOn();
  await readerAt(dev);
  rdState.panelGo("toc"); await wait(600);
  const box_ = need("#rdTocBox"), photo = need("#rdPhotoGo", box_), say = need("#rdPhotoSay", box_), epub = need('[data-rdsave="epub"]', box_), txt = need('[data-rdsave="txt"]', box_);
  say.hidden = false; say.textContent = "Found — going there.";
  const chs = $$(".rdtocch", box_), from = chs[Math.max(0, chs.length - 2)] || photo;
  from.scrollIntoView({ block: "start" }); await wait(300);
  const hd = need(".rdtoctabs", box_).getBoundingClientRect().bottom; box_.scrollTop -= Math.max(0, hd + 14 - from.getBoundingClientRect().top); await wait(300);
  const c = box_.getBoundingClientRect(), z = txt.getBoundingClientRect().bottom + 6;
  return { clip: box({ x: c.left, y: c.top, w: c.width, h: Math.min(z, c.bottom) - c.top }, 6), spots: { photo, say, epub, txt } };
} };

/* ---- ⚙ Settings: the cloud, the Drive, the door, the diary, the e-reader ---- */
/* ⚙ Settings → 🔑 Keys and services → 🚪 A door for Claude, its three steps done: the key, the check, the close */
SHOTS["set-door"] = { async at(dev) {
  signedIn(); settings.doorReady = true; doorAddr = "";
  doorSay = "✓ The function answers, and its table is there.<br>The key was made 3 days ago. Claude last came through an hour ago.";
  await setGoTo("keys", "#secDoorClaude"); await wait(600); fabOff();
  const card = need("#secDoorClaude");
  /* the light a jump leaves on the card has to go out first */
  await until(() => !$(".golit"), 5000);
  const give = $("#drGive", card); if (give) give.open = true;   /* the button's block, folded by default */
  await place(card, 20);
  return { clip: box(card, dev === "ph" ? 6 : 14), spots: { make: $('[data-drgo="make"]'), check: $('[data-drgo="check"]'), close: $('[data-drgo="close"]'), give: $('[data-drgo="give"]') } };
} };
/* the button's block on the same card, which a phone's screen cannot hold with the rest */
SHOTS["set-door-give"] = { async at(dev) {
  signedIn(); settings.doorReady = true; doorAddr = ""; doorGiveAddr = "";
  doorSay = "✓ The function answers (version 2), and its table is there.<br>The key was made 3 days ago. Claude last came through an hour ago. The 📚 button has its key.";
  await setGoTo("keys", "#secDoorClaude"); await wait(600); fabOff();
  const card = need("#secDoorClaude");
  await until(() => !$(".golit"), 5000);
  const give = need("#drGive", card); give.open = true; await wait(200);
  await place(give, 20);
  return { clip: box(give, dev === "ph" ? 6 : 14), spots: { give: $('[data-drgo="give"]'), giveoff: $('[data-drgo="giveoff"]'), line: $('[data-drcopy="gsql"]') } };
} };
/* the Claude app's connector block on the same card, open, with the line a new key gives */
SHOTS["set-door-mcp"] = { async at(dev) {
  signedIn(); settings.doorReady = true; doorVer = DOOR_VER; doorAddr = "https://yourproject.supabase.co/functions/v1/door?k=" + "x".repeat(43);
  doorSay = "✓ The function answers (version 5), and its table is there.<br>The key was made 3 days ago. Claude last came through an hour ago.";
  await setGoTo("keys", "#secDoorClaude"); await wait(600); fabOff();
  const card = need("#secDoorClaude");
  await until(() => !$(".golit"), 5000);
  const mcp = need("#drMcp", card); mcp.open = true; await wait(200);
  await place(mcp, 20);
  return { clip: box(mcp, dev === "ph" ? 6 : 14), spots: { mcp: $('[data-drcopy="mcp"]') } };
} };
/* two copies of an invented shelf: this one with nothing waiting, another with changes that have not left it */
const copiesStandIn = dev => {
  SYNC.on = true; signedIn(); SYNC.queue.length = 0; const now = Date.now();
  copiesRec.dev = {}; copiesRec.dev[moneyDev()] = { sent: now - 5 * 60000, pulled: now - 5 * 60000 };
  copiesRec.dev["guide-other"] = { at: now - 20 * 60000, kind: dev === "ph" ? "computer" : "phone", ua: dev === "ph" ? "Firefox" : "Chrome on Android",
    b: APP_VERSION, q: 3, qAt: now - 40 * 60000, sent: now - 3 * 3600e3, pulled: now - 3 * 3600e3 };
};
/* ⚙ Settings → ☁ Devices and Drive → ☁ My copies */
SHOTS["set-copies"] = { async at(dev) {
  copiesStandIn(dev);
  await setGoTo("devices", "#setCopies"); await wait(600); fabOff();
  const card = need("#setCopies");
  await until(() => !$(".golit"), 5000);
  await place(card, 20);
  const rows = $$("#setCopies .copyrow");
  return { clip: box(card, dev === "ph" ? 6 : 14), spots: { sync: need("#setCopies [data-syncnow]"), me: rows[0], other: rows[1] } };
} };
/* Today's line when a copy's changes have waited a quarter of an hour */
SHOTS["set-copiesline"] = { async at(dev) {
  copiesStandIn(dev);
  await goTab("overview"); await wait(400); render(); await wait(600); fabOff();
  await foldOut("#copiesLine"); const line = need("#copiesLine .snap");
  await place(line, 20);
  return { clip: box(line, dev === "ph" ? 6 : 14), spots: { line, go: $("#copiesLine [data-copiesgo]") } };
} };
/* ⚙ Settings → 🛟 Backups and room → Backups: the fold's head and the buttons */
SHOTS["set-bkdrive"] = { async at(dev) {
  settings.bkOpen = true; settings.bkDrive = null;
  await setGoTo("backups", "#setBackups"); await wait(600); fabOff();
  const card = need("#setBackups");
  await until(() => !$(".golit"), 5000);
  await place(card, 20);
  const head = need(".heading", card), row = need("#fold-bk .hrow2");
  return { clip: box([head, row], dev === "ph" ? 6 : 14), spots: { show: $('[data-fold="bk"]'), now: $("#bkNow"), auto: $("#autoBk") } };
} };
/* …the box under it before the Drive is used: ☁ Put the backups into your Drive */
SHOTS["set-bkdrv"] = { async at(dev) {
  settings.bkOpen = true; settings.bkDrive = null;
  await setGoTo("backups", "#setBackups"); await wait(600); fabOff();
  await until(() => !$(".golit"), 5000);
  const bx = need("#bkDrvBox"); await until(() => $("[data-bkdrvon]"), 3000);
  await placeUnder(bx, 14);
  return { clip: box(bx, dev === "ph" ? 6 : 14), spots: { on: $("[data-bkdrvon]") } };
} };
/* …and once it is on: what went when, ☁ Put today's in now, Stop */
SHOTS["set-bkdrvon"] = { async at(dev) {
  settings.bkOpen = true; settings.bkDrive = { on: true, folder: { id: "gdbk", name: "Shelf backups" } };
  lastDrvBk = { words: { at: Date.now() - 30 * 3600e3, size: 3100000, gone: 1 }, pics: { at: Date.now() - 4 * 864e5, size: 210000000 } };
  await setGoTo("backups", "#setBackups"); await wait(600); fabOff();
  await until(() => !$(".golit"), 5000);
  const bx = need("#bkDrvBox"); await until(() => $('[data-bkdrvgo="now"]'), 3000);
  await placeUnder(bx, 14);
  return { clip: box(bx, dev === "ph" ? 6 : 14), spots: { now: $('[data-bkdrvgo="now"]'), stop: $("[data-bkdrvoff]") } };
} };
/* Today's line while a copy is due and Google's hour is not running */
SHOTS["set-bkline"] = { async at(dev) {
  settings.bkDrive = { on: true, folder: { id: "gdbk", name: "Shelf backups" } };
  lastDrvBk = { words: { at: Date.now() - 30 * 3600e3, size: 3100000 }, pics: { at: Date.now() - 4 * 864e5, size: 210000000 } };
  await goTab("overview"); await wait(400); bkDrvPaint(); await wait(400); fabOff();
  await foldOut("#bkDrvLine"); const line = need("#bkDrvLine .snap");
  await place(line, 20);
  return { clip: box(line, dev === "ph" ? 6 : 14), spots: { line, go: $("#bkDrvLine [data-bkdrvgo]") } };
} };
/* an invented day in the app's diary: two errors, a slow moment, a note */
const diaryStandIn = () => {
  if (!APPDIARY) APPDIARY = { days: {}, got: {}, pub: {} };
  APPDIARY.loaded = true; APPDIARY.pubAt = Date.now() - 2 * 3600e3; APPDIARY.days = APPDIARY.days || {}; const k = todayStr();
  APPDIARY.days[k] = { err: { x: { n: 2, m: "TypeError: cannot read properties of null (reading 'click')", w: ["renderLibrary", "goTab"], v: "library" } },
    press: { n: 412, s500: 3, top: [[820, "openBook", "book", 0, 0, ""]] }, spell: { n: 4, max: 1300, by: { library: [1, 900] }, ran: { renderLibrary: [1, 640] } },
    sync: { sent: { a: 38 }, fail: {} }, over: {}, b: [APP_VERSION],
    note: [{ m: "The cover didn't change after I picked a new one", t: Date.now() - 3600e3, at: "14:02", v: "book", b: APP_VERSION, w: 412, h: 915, fs: 132, after: [[0, 0, "openBook"], [0, 0, "coverPick"]] }] };
};
/* ⚙ Settings → 🩺 If something is wrong → ⏱ Where the time goes: the head of the card */
SHOTS["set-face"] = { async at(dev) {
  settings.appFace = "atkinson"; applyLook(); await setGoTo("colours", "#setLooks"); await wait(600); fabOff();
  const sec = need("#setLooks"); need("#mnpBox").style.position = "static"; await until(() => !$(".golit"), 5000); await placeUnder(sec, 14);
  return { clip: box([need(".heading", sec), need("#einkChk", sec).closest("label")], dev === "ph" ? 6 : 14), spots: { face: need("[data-face]", sec).parentElement, eink: need("#einkChk", sec).closest("label") } };
} };
SHOTS["set-time"] = { async at(dev) {
  diaryStandIn();
  await setGoTo("trouble", "#setTime"); await wait(600); fabOff();
  const sec = need("#setTime");
  await until(() => !$(".golit"), 5000);
  await place(sec, 20);
  const head = need(".heading", sec), hint = need(".hcard > .hint", sec), tb = need("#timeBox");
  const r = box([head, hint, tb], 0);
  return { clip: box({ x: r.x, y: r.y, w: r.w, h: Math.min(r.h, dev === "ph" ? 560 : 400) }, dev === "ph" ? 6 : 14), spots: { copy: $("#timeCopy"), time: hint } };
} };
/* …and its foot: the app's diary, the notes to Claude, the switch */
SHOTS["set-diary"] = { async at(dev) {
  diaryStandIn();
  await setGoTo("trouble", "#setTime"); await wait(600); fabOff();
  await until(() => !$(".golit"), 5000);
  const db = need("#appDiaryBox"), on = need("#appDiaryOn").closest("label"), hint = on.nextElementSibling;
  await place(db, 20);
  const note = $$("div", db).find(d => /🐞 Your notes/.test(d.textContent));
  return { clip: box([db, on, hint], dev === "ph" ? 6 : 14), spots: { diary: $$("div", db)[0], note, on } };
} };
/* 🐞 Tell Claude, open */
/* a small invented screen, with or without a red circle on it */
const bugShot = (hue, ring) => {
  const c = document.createElement("canvas"); c.width = 240; c.height = 320; const x = c.getContext("2d");
  x.fillStyle = "#e7eef5"; x.fillRect(0, 0, 240, 320); x.fillStyle = "#fff"; x.fillRect(16, 16, 208, 288); x.fillStyle = "#57534e"; x.fillRect(30, 32, 110, 14);
  for (let i = 0; i < 4; i++) { x.fillStyle = `hsl(${hue + i * 70} 45% 45%)`; x.fillRect(30, 64 + i * 58, 32, 44); x.fillStyle = "#a8a29e"; x.fillRect(74, 72 + i * 58, 120 - i * 14, 10); x.fillStyle = "#d6d3d1"; x.fillRect(74, 92 + i * 58, 70, 8); }
  if (ring) { x.strokeStyle = "#e11d48"; x.lineWidth = 6; x.beginPath(); x.ellipse(118, 144, 98, 34, -.05, 0, 7); x.stroke(); }
  return c.toDataURL("image/jpeg", .85);
};
SHOTS["set-bug"] = { async at(dev) {
  await goTab("overview"); await wait(400); window.scrollTo(0, 0); await wait(200);
  Object.assign(BUG_DRAFT, { m: "The second row jumps down when I press its heart.", k: "bug", pics: dev === "ph" ? [] : [bugShot(170, true), bugShot(20)], pt: { l: "♥ Favourite", p: "", r: [] }, re: "" });
  /* the screen goes along only with a cloud: one is pretended for the moment it is taken */
  const ks = [SYNC.on, SYNC.supa, SYNC.user]; Object.assign(SYNC, { on: true, supa: { __stand: true }, user: { id: "guide" } });
  try { bugBoxOpen(); } finally { [SYNC.on, SYNC.supa, SYNC.user] = ks; }
  const b = need("#bugBox");
  await wait(1600); fabOff();
  return { clip: box(b, dev === "ph" ? 6 : 14), spots: { q: $("#bugQ"), pic: $('[data-bug="pick"]'), point: $('[data-bug="circle"]'), mine: $('[data-bug="tab"][data-t="list"]') } };
} };
/* 👁 the screen that goes with a report, large */
SHOTS["set-bugscr"] = { async at(dev) {
  await goTab("library"); await wait(500); window.scrollTo(0, 0); await wait(300);
  const scr = bugScreen(bugCtx()); bugScrOpen(scr); await wait(2000); fabOff();
  return { clip: box(need("#bugScrBig"), dev === "ph" ? 6 : 14), spots: { scr: need("#bugScrBig .hrow2 b") } };
} };
SHOTS["set-bugs"] = { async at(dev) {
  await goTab("overview"); await wait(400); window.scrollTo(0, 0); await wait(200);
  const now = Date.now(), dv = dev === "ph" ? "phone" : "computer", row = (id, h, v, m, k, th) => ({ id, t: now - h * 36e5, v, m, k, b: "2026-12-19.51", w: 1, h: 1, fs: 100, after: [], dev: dv, n: th.length, th, up: 1 });
  BUGR.list = [row("gd1", 2, "library", "The second row jumps down when I press its heart.", "bug", [bugShot(170, true), bugShot(20)]), row("gd2", 26, "search", "Could the list remember how I sorted it?", "idea", []), row("gd3", 70, "book", "A pasted cover came out black.", "bug", [bugShot(260)])].filter(r => dev === "pc" || r.id !== "gd2");   /* three don't fit a phone */
  BUGR.ans = { gd2: { st: "seen", t: now, at: 2 }, gd3: { st: "fixed", b: "2026-12-18.4", m: "It was read before it had finished loading. Paste it again and it stays.", t: now, at: 3 } }; BUGR.ready = Promise.resolve();
  BUG_SCR.set("gds", { body: "" }); BUGR.list[0].scr = "gds"; bugBoxOpen("list"); await wait(600); fabOff();
  return { clip: box(need("#bugBox"), dev === "ph" ? 6 : 14), spots: { copy: $('[data-bug="copy"]'), back: $('[data-bug="back"]') } };
} };
/* where 🐞 stands: a computer's ⚙ corner, a phone's ⋯ More */
SHOTS["set-bugbtn"] = { async at(dev) {
  await goTab("overview"); await wait(400); window.scrollTo(0, 0); await wait(200);
  if (dev === "pc") {
    /* three columns: the line under the tabs at the left */
    const foot = need("#lside .lsfoot"), btn = need('[data-lsgo="bugBtn"]', foot), tabs = $$("#lside .tabs button").filter(e => e.getClientRects().length).slice(-3);
    return { clip: box([foot, ...tabs], 10), spots: { bug: btn } };
  }
  fabOff(); tabMore = true; paintTabBar(); await wait(400);
  const m = need("#tabmore"), btn = need('[data-tb="bug"]'), more = need('[data-tb="more"]');
  return { clip: box([m, more], 6), spots: { bug: btn, more } };
} };
/* ⚙ Settings → 📜 What changed in the app: where the button is (a computer's row of small buttons under the owl,
   a phone's ⚙ sheet and its foot), and the list itself */
SHOTS["set-logbtn"] = { async at(dev) {
  await goTab("overview"); await wait(400); window.scrollTo(0, 0); await wait(200); fabOff();
  if (dev === "pc") {
    need("[data-lsmore]").click(); await until(() => $("#lside #logBtn").getClientRects().length); await wait(300);
    return { clip: box([need("#lside .lsfoot"), need("#lside .sizectl")], 10), spots: { btn: need("#lside #logBtn") } };
  }
  /* ⋯ More, and in it Aa Text and light */
  tabMore = true; paintTabBar(); await wait(400);
  const m = need("#tabmore"), more = need('[data-tb="more"]');
  return { clip: box([m, more], 6), spots: { tog: need('#tabmore [data-mo="lookTog"]') } };
} };
SHOTS["set-logfoot"] = { async at(dev) {
  await goTab("overview"); await wait(400); window.scrollTo(0, 0); await wait(200); fabOff();
  if (dev === "pc") { need("[data-lsmore]").click(); await until(() => $("#lside #logBtn").getClientRects().length); await wait(300); return { clip: box([need("#lside .lsfoot"), need("#lside .sizectl")], 10), spots: { btn: need("#lside #logBtn") } }; }
  tabMore = true; paintTabBar(); await wait(300);
  need('#tabmore [data-mo="lookTog"]').click(); await wait(600);
  const sh = need("#lookSheet"), rest = $$("button", sh).find(e => /More here/.test(e.textContent)); if (rest) { rest.click(); await wait(500); }
  const btn = need("#logBtn"); btn.scrollIntoView({ block: "center" }); await wait(400);
  const b = btn.closest(".lsrow") || btn, r = sh.getBoundingClientRect(), t = b.getBoundingClientRect(), y = Math.max(r.top, t.top - 260);
  return { clip: { x: r.left, y, w: r.width, h: Math.min(t.bottom + 12, innerHeight - 2) - y }, spots: { btn } };
} };
/* 🕘 History → 🗑 Recently deleted: a book, an older version with a quote its book lacks, and two that hold nothing */
SHOTS["hist-bin"] = { async at(dev) {
  signedIn(); for (const t of await dbAll("trash")) await dbDel("trash", t.id);
  const J = x => JSON.parse(JSON.stringify(x)), now = Date.now(), old = (id, n, f) => { const b = J(at_(id)); f(b); return { id: b.id + "~sync" + n, at: now - n * 36e5, conflict: true, book: b, cover: null, images: {} }; };
  const gone = Object.assign(blankBook("guide-gone"), { title: "The Paper Tide", author: "Ona Merrow" });
  await dbPut("trash", { id: gone.id, at: now - 2 * 864e5, book: gone, cover: null, images: {} });
  await dbPut("trash", old("guide-b0", 5, b => { b.quotes = [...(b.quotes || []), "A lamp is only a promise kept in glass."]; }));
  await dbPut("trash", old("guide-b1", 9, b => { b.modified = 1; }));
  await dbPut("trash", old("guide-b3", 30, b => { b.modified = 1; }));
  await goTo("hist:bin"); await wait(1200); fabOff();
  const list = need("#trashList"); await until(() => $("[data-binold]", list), 5000); await place(list, 20);
  return { clip: box(list, dev === "ph" ? 6 : 12), spots: { back: $("[data-tr]", list), take: $("[data-tmerge]", list), clear: $("[data-binold]", list), gone: $("[data-tx]", list) } };
} };
/* 📚 Library → ☰ Filters → 🏛 Free to borrow: everything asked about, a few of them to borrow */
SHOTS["lib-borrow"] = { async at(dev) {
  signedIn(); settings.freeOff = true; const us = freeUnits();
  us.forEach((u, i) => { freeLook.at[u.key] = freeDay(); if (i < 14) freeLook.hit[u.key] = { k: i % 4 === 3 ? "p" : "b", ia: "guide" + i, l: "eng" }; });
  books.slice(-9, -3).forEach(b => { if (!isFic(b) && !isColl(b)) b.driveFile = { id: "g" + b.id, name: "guide.epub" }; });
  us.forEach(u => { const h = freeLook.hit[u.key]; if (h) freeLive.set(h.ia, { t: Date.now(), n: 0, s: h.k === "p" ? "open" : "borrow_available" }); });
  settings.freeOff = false; freeOpen(); await wait(700); fabOff();
  const p = need("#freePanel");
  return { clip: box(p, dev === "ph" ? 4 : 10), spots: { tab: $("[data-frtab]", p), asked: $(".hint", p), again: $('[data-fr="again"]', p), search: $('[data-fr="search"]', p) } };
} };
SHOTS["set-log"] = { async at(dev) {
  await goTab("overview"); await wait(400); window.scrollTo(0, 0); await wait(200); fabOff();
  helpOpen = "hs-log"; if ($("#helpSheet")) closeHelpSheet(); showHelpSheet(); await wait(900);
  const h = need("#hs-log"), body = h.nextElementSibling, list = need("#logList");
  /* two days of the list are enough for a picture */
  [...list.children].slice(2).forEach(d => { d.style.display = "none"; });
  /* the sheet scrolls on its own: the heading goes to its top first, or the clip lies above the window */
  h.scrollIntoView({ block: "start" }); await wait(300);
  return { clip: box([h, body], dev === "ph" ? 6 : 12), spots: { list: (list.firstElementChild && list.firstElementChild.firstElementChild) || list, since: $(".hint", body) } };   /* the first day's heading: the list itself runs past the picture */
} };
/* ⚙ Settings → 🛟 Backups and room → Books to read here: the files, each with Forget */
const filesStandIn = () => {
  SYNC.on = true; signedIn(); settings.opds = null;
  at_("guide-b0").readFile = { name: "the-lantern-keeper.epub", size: 120000, words: 83200 };
  at_("guide-b3").readFile = { name: "the-orchard-cipher.pdf", size: 640000, pdf: 212 };
  try { bfCloudCount = async () => ({ total: 1300000, files: new Map([["guide-b0", 120000], ["guide-b3", 640000]]) }); } catch (e) {}
};
SHOTS["set-files"] = { async at(dev) {
  filesStandIn();
  await setGoTo("backups", "#secBookFiles"); await wait(600); fabOff();
  await until(() => !$(".golit"), 5000);
  await until(() => $("#bfCard .bfrow"), 6000);
  const sec = need("#secBookFiles"), head = need(".heading", sec), rows = $$("#bfCard .bfrow");
  await place(head, 20);
  return { clip: box([head, rows[rows.length - 1]], dev === "ph" ? 6 : 14), spots: { row: rows[0], forget: $("#bfCard [data-bfx]") } };
} };
/* …and 📡 A catalogue for your e-reader under them */
SHOTS["set-opds"] = { async at(dev) {
  filesStandIn();
  await setGoTo("backups", "#opdsCard"); await wait(600); fabOff();
  await until(() => !$(".golit"), 5000);
  await until(() => $("#bfCard .bfrow"), 6000);
  const card = need("#opdsCard");
  await place(card, 20);
  return { clip: box(card, dev === "ph" ? 6 : 14), spots: { make: $("#opdsMake") } };
} };

/* ---- 📚 Adding: a story read aloud on YouTube, the Drive books a file brings, the chat button ---- */
/* YouTube is never asked: an invented video stands in for its answer, and its picture is an invented cover */
const ytStandIn = () => { ytCall = async () => ({ title: "The Lantern Keeper (full audiobook, read aloud)", author_name: "The Fireside Reader", author_url: "", thumbnail_url: "" }); };
/* ＋ Add book → ▶ From a YouTube link, after Look: the video's name and channel, the boxes to put right, ＋ Add to my shelf */
SHOTS["add-youtube"] = { async at(dev) {
  ytStandIn();
  await goTab("library"); window.scrollTo(0, 0); await wait(400);
  ytAddOpen(); await wait(400);
  need("#ytQ").value = "https://www.youtube.com/watch?v=guideVid001"; need("[data-ytform]").requestSubmit();
  const add = await until(() => $("#ytPanel [data-ytadd]"), 5000); if (!add) throw new Error("the video's details did not come");
  need("#ytPanel .ytpic").src = artCover("The Lantern|Keeper", 0); await wait(300);
  const d = need("#ytPanel"); fabOff();
  /* on a phone the panel scrolls inside itself: its foot, with ＋ Add, in view */
  if (dev === "ph") { d.scrollTop = d.scrollHeight; await wait(300); }
  return { clip: ownClip(d, dev), spots: { link: $("#ytQ"), look: $("#ytPanel [data-ytform] button"), title: $("#ytT"), author: $("#ytA"), add: $("#ytPanel .ythq") } };
} };
/* ▶ Heard on YouTube: four invented stories waiting, one of them shared from the phone, one in parts */
SHOTS["add-heard"] = { async at(dev) {
  const day = n => dayBack(todayStr(), n), row = (t, ch, len, at, d, end) => ({ t, ch, cu: "", len, at, p: at, d0: day(d), day: day(d), m: 100 - d, ...(end ? { end: day(d) } : {}) });
  ytHeard = { guideVid015: row("A Lighthouse for Two", "Moth and Candle", 0, 0, 2), guideVid011: row("The Lantern Keeper's Daughter | Full Audiobook", "The Fireside Reader", 6120, 6120, 1, 1), guideVid012: row("Seven Winters at Marrow Hall, Part 1", "Moth and Candle", 5400, 5400, 4, 1), guideVid013: row("Seven Winters at Marrow Hall, Part 2", "Moth and Candle", 4900, 4900, 3, 1), guideVid014: row("The Clockwork Orchard", "The Fireside Reader", 7300, 2400, 7) };
  await goTab("library"); window.scrollTo(0, 0); await wait(300);
  ytHearOpen(); await wait(400); const d = need("#ytHear"); fabOff();
  [["The Lantern|Keeper's|Daughter", 0], ["A Lighthouse|for Two", 3], ["Seven|Winters", 1], ["The Clockwork|Orchard", 2]].forEach(([t, i], k) => { const im = $$(".ythr img", d)[k]; if (im) { im.onerror = null; im.src = artCover(t, i); im.style.visibility = ""; } }); await wait(300);
  const r = $$(".ythr", d);
  if (dev === "ph") { r[1].scrollIntoView({ block: "end" }); await wait(200); }   /* the shared one's three buttons in view */
  return { clip: ownClip(d, dev), spots: { row: $(".ythtx", r[0]), share: $(".ythq", r[1]), add: $('[data-ythx="add"]', r[0]), drop: $('[data-ythx="drop"]', r[0]), parts: $('[data-ythx="solo"]', d) } };
} };
/* ▶ Google's own history file, an invented one: two channels let in and two that are not. What waits, and the foot */
const ythStandIn = () => {
  const day = n => dayBack(todayStr(), n), v = (n, t, d, nd) => ["guideVid" + String(100 + n), t, day(d), day(d), nd || 1], c = (n, l) => ({ n, u: "", v: l });
  ytHeard = {}; settings.ytChan = { thefiresidereader: { n: "The Fireside Reader", on: 1, at: 1 }, mothandcandle: { n: "Moth and Candle", on: 1, at: 1 } };
  ythHist = { at: 1, file: "takeout.zip", id: "x", n: 2140, ads: 0, lost: 0, from: day(900), to: day(1), ch: { thefiresidereader: c("The Fireside Reader", [v(1, "The Glass Orchard", 3, 2), v(2, "A Lantern for Mira", 20)]), mothandcandle: c("Moth and Candle", [v(3, "Seven Winters at Marrow Hall", 9)]), harbourtales: c("Harbour Tales", [v(4, "The Salt Door, a sea story", 40), v(5, "The Last Ferry, a sea story", 60)]), quietkitchen: c("Quiet Kitchen", [v(6, "Bread in an hour", 5), v(7, "Soup for ten", 8), v(8, "One pan, three ways", 11)]) } };
  settings.ytMore = { "g|chans": 1 };
};
const ythOpened = async () => {
  ythStandIn(); await goTab("library"); window.scrollTo(0, 0); await wait(300);
  ytHearOpen(); await wait(700); const d = need("#ytHear"); fabOff();
  [["The Glass|Orchard", 1], ["A Lantern|for Mira", 0], ["Seven|Winters", 2]].forEach(([t, i], k) => { const im = $$(".ythr img", d)[k]; if (im) { im.onerror = null; im.src = artCover(t, i); im.style.visibility = ""; } });
  await wait(300); return d;
};
SHOTS["add-ythfile"] = { async at(dev) {
  const d = await ythOpened(); if (dev === "ph") { $(".ythgc", d).scrollIntoView({ block: "start" }); await wait(200); }
  return { clip: ownClip(d, dev), spots: { chan: $(".ythgh", d), all: $('[data-ythx="gall"]', d) } };
} };
SHOTS["add-ythchan"] = { async at(dev) {
  const d = await ythOpened(); $(".ythgf", d).scrollIntoView({ block: "start" }); await wait(200);
  return { clip: ownClip(d, dev), spots: { look: $('[data-ythx="glook"]', d), chans: $('[data-ythx="gmore"][data-k="g|chans"]', d) } };
} };
/* an invented book given the video, as ytAdd keeps one */
const ytBookStandIn = () => { const b = at_("guide-b4"); b.yt = { id: "guideVid001", ch: "The Fireside Reader", chUrl: "" }; b.format = "audio"; b.link = "https://www.youtube.com/watch?v=guideVid001"; return b; };
/* its page: the ▶ On YouTube row of Where to read it, with 📋 Paste the words */
SHOTS["book-youtube"] = { async at(dev) {
  ytBookStandIn();
  await bookAt("guide-b4"); fabOff();
  const card = need("#whereCard"); await place(card, 20);
  const rows = $$(".whrow", card);
  return { clip: box(card, dev === "ph" ? 6 : 14), spots: { row: rows[0], video: $("#whereCard a[href*='youtube']"), paste: $("#whereCard [data-ytpaste]") } };
} };
/* 📋 The narration's words: the panel the row opens */
SHOTS["yt-words"] = { async at(dev) {
  ytBookStandIn();
  await bookAt("guide-b4"); fabOff();
  ytPasteOpen(); await wait(500);
  const d = need("#ytWords");
  return { clip: ownClip(d, dev), spots: { open: $("#ytWords ol a"), box: $("#ytWordsIn"), use: $("#ytWords [data-ytuse]") } };
} };
/* a corrections file of invented Drive files no book holds: two of a new series, the third of one on the shelf, a book of its own, a fic */
const corrDriveStandIn = () => {
  const cov = artCover("The Lamplighter's|Debt", 1);
  CORR = { name: "drive-files.json", job: "Files in your Drive, looked up", made: new Date().toISOString(), copy: new Date(Date.now() - 864e5).toISOString(), used: [], changes: [
    { kind: "bring", file: { id: "gdq1", name: "Pell Ashby - [The Lamplighter 1] - The Lamplighter's Debt.epub", size: 654321 }, title: "The Lamplighter's Debt", author: "Pell Ashby", series: "The Lamplighter", pos: "1", make: true, pages: "356", blurb: "An invented blurb for a book that does not exist.", year: "2019", cover: { url: cov, w: 400, h: 600 }, why: "the first of a series the shelf hasn't got" },
    { kind: "bring", file: { id: "gdq2", name: "Pell Ashby - [The Lamplighter 2] - A Wick in the Wind.epub", size: 701234 }, title: "A Wick in the Wind", author: "Pell Ashby", series: "The Lamplighter", pos: "2", make: true, pages: "388", blurb: "An invented blurb.", year: "2020" },
    { kind: "bring", file: { id: "gdq3", name: "Mira Vantwell - [The Lantern Cycle 3] - The Last Lamp.epub", size: 812345 }, title: "The Last Lamp", author: "Mira Vantwell", series: "The Lantern Cycle", pos: "3", pages: "421", blurb: "An invented blurb.", year: "2024" },
    { kind: "bring", file: { id: "gdq4", name: "Corin Sallow - Slow Boats Home.pdf", size: 2304567 }, title: "Slow Boats Home", author: "Corin Sallow", pages: "240", year: "2017" },
    { kind: "bring", file: { id: "gdq5", name: "A Quiet Kind of Weather.html", size: 98765 }, title: "A Quiet Kind of Weather", author: "lanternfic", row: { title: "A Quiet Kind of Weather", author: "lanternfic", link: "https://archiveofourown.org/works/9000001", status: "finished", fandom: ["The Lantern Cycle"] } }] };
  CORR_LOADED = true;
};
/* 🧰 Shelf care → 📥 Corrections from a file with such a file loaded: ✓ Use, the 📥 Books from your Drive kind, its first rows */
SHOTS["care-corrdrive"] = { async at(dev) {
  corrDriveStandIn();
  await goTab("care"); await wait(500); await careShow($("#corrBox"));
  const use = await until(() => $("#corrUse"), 5000); if (!use) throw new Error("the corrections file did not draw");
  fabOff();
  const kind = $$("#corrBox b").find(b => /^📥 Books from your Drive/.test(b.textContent.trim())); if (!kind) throw new Error("no 📥 Books from your Drive heading");
  const rows = $$("#corrBox label.snap"), useRow = use.closest(".hrow2"), jobRow = need("#corrAway").closest(".hrow2");
  const top = dev === "ph" ? useRow : jobRow;
  await place(top, 20);
  return { clip: box([top, rows[dev === "ph" ? 0 : 1]], dev === "ph" ? 6 : 14), spots: { use, kind, row: rows[0] } };
} };
/* the import card's bookmarks row and the line under it: 📚 install the chat button */
SHOTS["care-chatbtn"] = { async at(dev) {
  await careShow(await careAt());
  impRoadSet("page"); await wait(400);
  const line = need("#chatUserLine"), mark = need("#chatMark"), row = mark.closest(".hrow2") || mark.parentElement;
  /* on a phone the bookmarks stand one under another: from the chat one down, so the line's end is in */
  await place(dev === "ph" ? mark : row, 20); fabOff();
  return { clip: box([dev === "ph" ? mark : row, line], dev === "ph" ? 6 : 14), spots: { chat: mark, install: $("#chatUserLine a") } };
} };

/* ---- ☁ Drive: the Settings card, the tab's head, a loose file, Shelf care's cards ----
   On driveStandIn's invented folder; the files are given the invented books'
   names so Connect has sure ones and ones to check. */
const driveFilesNamed = () => {
  driveStandIn();
  const F = [{ id: "gdx1", name: "Mira Vantwell - The Lantern Keeper.epub", p: "gdf0", size: 812000, kind: "file" },
    { id: "gdx2", name: "Salt and Meridian.epub", p: "gdf0", size: 640000, kind: "file" },
    { id: "gdx3", name: "Harbour.pdf", p: "gdf0", size: 1900000, kind: "pdf" },
    { id: "gdx4", name: "Ember Road - Hollis Graye.epub", p: "gdf1", size: 700000, kind: "file" },
    { id: "gdx5", name: "The Orchard Cipher - Tobias Rennick.epub", p: "gdf0", size: 520000, kind: "file" }];
  drvFilesMemo = Object.assign({}, drvFilesMemo, { files: F, id: "gdf0", looked: 5 });
  try { drvFolderFiles = async () => F; } catch (e) {}
  return F;
};
const careCard = async (dev, sel, spots) => {
  await careAt();
  const el = await until(() => $(sel), 4000); if (!el) throw new Error("not on Shelf care: " + sel);
  await careShow(el);
  const card = el.closest(".sec") || el;
  await placeClear(card, 20);
  const r = box(card, 0), mm = need("#main").getBoundingClientRect();
  const out = {}; for (const k in spots) out[k] = typeof spots[k] === "string" ? $(spots[k]) : spots[k];
  return { clip: box({ x: mm.left, y: r.y, w: mm.width, h: Math.min(r.h, stuckFoot() - r.y) }, dev === "ph" ? 6 : 14), spots: out };
};
/* one of Shelf care's ☁ Drive cards: the card alone, not a slice of the column beside it */
const drvCard = async (dev, sel, spots) => {
  const r = await careCard(dev, sel, spots); fabOff();
  const card = need(sel).closest(".sec"), b = box(card, 0);
  return { clip: box({ x: b.x, y: b.y, w: b.w, h: Math.min(b.h, stuckFoot() - b.y) }, dev === "ph" ? 6 : 14), spots: r.spots };
};
/* ⚙ Settings → Devices and Drive: the Google Drive card */
SHOTS["dv-settings"] = { async at(dev) {
  driveStandIn(); delete settings.drive;
  await setGoTo("devices", "#secDrive"); await wait(600); fabOff();
  const card = need("#secDrive");
  /* the light a jump leaves on the card has to go out first */
  await until(() => !$(".golit"), 5000);
  await place(card, 20);
  return { clip: box(card, dev === "ph" ? 6 : 14), spots: { fq: $("#drvFq"), fgo: $("#drvFgo") } };
} };
/* the ☁ tab's head: the find box, ↻ Look again, ✍️ Bring in fics from a folder */
SHOTS["dv-head"] = { async at(dev) {
  driveFilesNamed(); settings.fics = true;
  await goTab("library"); await wait(300); setKindTab("drive"); await wait(900);
  fabOff();
  const q_ = need("#dsQ"), again = need("#dsAgain"), fic = $("[data-ficdrive]"), tab = $('[data-kt="drive"]');
  await place(tab || q_, 10);
  const els = [tab, q_, again, fic].filter(Boolean), r = box(els, 0), mm = need("#main").getBoundingClientRect();
  return { clip: box({ x: mm.left, y: r.y, w: mm.width, h: r.h }, dev === "ph" ? 6 : 14, { top: 4 }), spots: { tab, dsq: q_, dsagain: again, ficdrive: fic } };
} };
/* a file on no shelf, open in the reader: the strip to link or add it, and 📌 Keep here */
SHOTS["dv-loose"] = { async at(dev) {
  const F = driveFilesNamed();
  try { drvHtml = async () => READER_TEXT; } catch (e) {}
  await openReader("drv:gdx3", "", F[2]);
  await until(() => rdState && $("#rdText p") && $("#rdLoose"), 6000); await wait(600); fabOff();
  need("#rdView").scrollTop = 0; await wait(300);
  const strip = need("#rdLoose"), foot = rdFoot();
  return { clip: box([$(".rdtop"), strip, foot], 0), spots: { rladd: $("#rlAdd"), rlother: $("#rlOther"), rllink: vis($("#rlLink")), rdpin: vis($("#rdPin")) } };
} };
/* 🧰 Shelf care → Connect your Drive files, after 🔗 Connect my files */
SHOTS["dv-connect"] = { async at(dev) {
  driveFilesNamed();
  const r = await careCard(dev, "#drvConnBox", {});
  const go = $("#dcGo"); if (go) { go.click(); await until(() => $("#dcSure") || $("[data-dcuse]"), 6000); await wait(400); }
  const card = need("#drvConnBox").closest(".sec") || need("#drvConnBox");
  await placeClear(card, 20); fabOff();
  const rr = box(card, 0);
  return { clip: box({ x: rr.x, y: rr.y, w: rr.w, h: Math.min(rr.h, stuckFoot() - rr.y) }, dev === "ph" ? 6 : 14), spots: { dcsure: $("#dcSure"), dcagain: $("#dcAgain"), dcuse: $("[data-dcuse]"), dcno: $("[data-dcno]") } };
} };
/* the Import card's fics box, as ✍️ Bring in fics from a folder opens it: which folder, and how many files each holds */
SHOTS["dv-fics"] = { async at(dev) {
  const F = driveFilesNamed(); settings.fics = true;
  ["A Quiet Kind of Weather", "The Long Way to Harbour", "Seven Letters Home"].forEach((t, i) => F.push({ id: "gdy" + i, name: t + ".html", p: "gdf2", size: 98765 + i * 900, kind: "file" }));
  settings.drive = Object.assign({}, settings.drive); delete settings.drive.ficFolder;
  await goTab("library"); await wait(300); setKindTab("drive"); await wait(900);
  need("[data-ficdrive]").click();
  await until(() => $("[data-ifd]"), 8000); await wait(700); fabOff();
  /* the Import card is folded while nothing waits on it */
  need("#impSec").open = true; impRoadSet("ao3"); await wait(300);
  const bx = need("#impFicBox");
  await place(bx, 20);
  const r = box(bx, 0);
  return { clip: box({ x: r.x, y: r.y, w: r.w, h: Math.min(r.h, stuckFoot() - r.y) }, dev === "ph" ? 6 : 14), spots: { impficdrive: $("#impFicDrive"), impficdirpick: $("#impFicPickDir"), ifd: $('[data-ifd="gdf2"]') } };
} };
/* Tidy your Drive */
SHOTS["dv-tidy"] = { async at(dev) { driveFilesNamed(); return drvCard(dev, "#drvTidyBox", { dtfind: "#dtFind" }); } };
/* 👯 One book, several files */
SHOTS["dv-same"] = { async at(dev) { driveFilesNamed(); return drvCard(dev, "#drvSameBox", { dmfind: "#dmFind" }); } };
/* 🗂 Sort your Drive, with linked files to move, two of them stories of a collection */
SHOTS["dv-sort"] = { async at(dev) {
  const F = driveFilesNamed();
  F.push({ id: "gdy8", name: "Dellamere - Ferryman.epub", p: "gdf0", size: 410000, kind: "file" }, { id: "gdy9", name: "Dellamere - Lamps.epub", p: "gdf0", size: 420000, kind: "file" });
  books.find(x => x.id === "guide-b0").driveFile = { id: "gdx1", name: "Mira Vantwell - The Lantern Keeper.epub", size: 812000 };
  const c = books.find(x => x.id === "guide-c1"); [["gdy8", 0], ["gdy9", 1]].forEach(([id, i]) => { const f = F.find(x => x.id === id); c.entries[i].driveFile = { id, name: f.name, size: f.size }; });
  return drvCard(dev, "#drvSortBox", { dsgo: "#dsGo", dsgenfold: "[data-dsgenfold] summary", dssee: "#drvSortBox details:not([data-dsgenfold]) summary" });
} };

/* ---- 🧰 Shelf care, card by card ----
   Its checks fill their boxes a moment after the page is drawn (careChecks in
   index.html), so each picture waits for the thing it points at, not for the
   box. careBits cuts around some of a card's boxes, at #main's width, where
   careCard's whole card would run off the foot of the window. */
const careBits = async (dev, wantSel, els, spots) => {
  await careAt();
  const want = await until(() => $(wantSel), 6000);
  if (!want) throw new Error("Shelf care never drew " + wantSel);
  const list = [];
  for (const e of [].concat(els)) { const x = typeof e === "string" ? $(e) : e; if (x) { await careShow(x); list.push(x.closest("[data-cc]") || x); } }
  await placeClear(list[0], 20);
  const r = box(list, 0), mm = need("#main").getBoundingClientRect();
  const out = {}; for (const k in spots) out[k] = typeof spots[k] === "string" ? $(spots[k]) : spots[k];
  return { clip: box({ x: mm.left, y: r.y, w: mm.width, h: Math.min(r.h, stuckFoot() - r.y) }, dev === "ph" ? 6 : 14), spots: out };
};
const addBook = (id, o) => { const b = Object.assign(blankBook(id), { created: Date.now() - 864e5, modified: Date.now() }, o); books.push(b); return b; };

/* What's missing, at the top: the made-up books have no covers and no notes */
SHOTS["care-missing"] = { async at(dev) {
  await careAt();
  const gap = await until(() => $("[data-hubgap]"), 4000); if (!gap) throw new Error("What's missing has nothing to count");
  await careShow(gap);
  const sec = gap.closest(".sec");
  await place(dev === "ph" ? gap : sec, 20);   /* on a phone the list is longer than the window: from its first number down */
  return { clip: box(sec, dev === "ph" ? 6 : 14), spots: { gap: $('[data-hubgap="cover"]') || gap, deep: $("[data-hubdgap]") } };
} };

/* 🧪 Shelf health: a book with no author, its fold opened */
SHOTS["care-health"] = { async at(dev) {
  addBook("guide-h1", { title: "The Unsigned Map", author: "", status: "want", genres: ["Mystery"], pages: 230 });
  await careAt();
  const row = await until(() => $('#healthBox details.hlth[data-hlrow="noauth"]') || $("#healthBox details.hlth"), 6000);
  if (!row) throw new Error("Shelf health found nothing");
  await careShow(row);
  need("#healthSec").open = true; row.open = true; await wait(300);
  const sec = need("#healthSec");
  await place(sec, 20);
  const r = box(sec, 0), mm = need("#main").getBoundingClientRect();
  return { clip: box({ x: mm.left, y: r.y, w: mm.width, h: Math.min(r.h, stuckFoot() - r.y) }, dev === "ph" ? 6 : 14),
    spots: { hlrow: $("summary", row), hlopen: $("[data-hlopen]", row), hlx: $("[data-hlx]", row) } };
} };

/* ⌛ Says you don't have it, but…: a book marked ⌛ that you have read */
SHOTS["care-clash"] = { async at(dev) {
  addBook("guide-o1", { title: "The Borrowed Lighthouse", author: "Ines Kowalczyk", status: "finished", unowned: true, genres: ["Romance"], pages: 310,
    readings: [{ id: "go1", start: new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10), end: new Date(Date.now() - 20 * 864e5).toISOString().slice(0, 10) }] });
  await careAt();
  const tab = await until(() => $('[data-cltab="read"]'), 6000); if (!tab) throw new Error("⌛ Says you don't have it never showed its tabs");
  tab.click(); await wait(500);
  if (dev === "ph") { await careBits(dev, "[data-clhave]", ["#ownClashSec"], {}); const t = need('[data-cltab="read"]').parentElement, h = need("[data-clhave]"), mm = need("#main").getBoundingClientRect(); await placeClear(t, 20); fabOff();
    const r = box([t, h.closest(".row") || h.parentElement], 0); return { clip: box({ x: mm.left, y: r.y, w: mm.width, h: r.h }, 10), spots: { cltab: need('[data-cltab="read"]'), clhave: need("[data-clhave]") } }; }
  return careBits(dev, "[data-clhave]", ["#ownClashSec"], { cltab: '[data-cltab="read"]', clhave: "[data-clhave]", oaon: "[data-oaon]" });
} };

/* 🧹 Tidying up: one book twice, and a book that is already a story */
SHOTS["care-dupes"] = { async at(dev) {
  addBook("guide-d2", { title: "The Last Toll", author: "Oskar Dellamere", status: "want", genres: ["Literary fiction"], pages: 40 });
  return careBits(dev, "[data-scfold]", ["#dupBox", "#storyCopyBox"], { fold: "[data-scfold]" });
} };

/* One name, spelled more than one way */
SHOTS["care-names"] = { async at(dev) {
  addBook("guide-n1", { title: "A Lantern for Two", author: "Inés Kowalczyk", status: "want", genres: ["Romance"], pages: 280 });
  addBook("guide-n2", { title: "Small Hours", author: "Ines Kowalczyk", status: "want", genres: ["Romance"], pages: 190 });
  return careBits(dev, "[data-nmk]", ["#nameDupBox"], { nm: "[data-nmk]" });
} };

/* Tags that repeat a genre, and tags with no capital letter */
SHOTS["care-tags"] = { async at(dev) {
  const kw = { "guide-b0": ["fantasy", "found family"], "guide-b6": ["fantasy", "maps"], "guide-b2": ["slow burn", "seaside"], "guide-b9": ["space"] };
  books.forEach(b => { if (kw[b.id]) b.keywords = kw[b.id].slice(); });
  return careBits(dev, "[data-kdup]", ["#kwDupBox", "#capBox"], { kdup: "[data-kdup]", kboth: "[data-kboth]", kgo: "#kdupGo", cap: "#capGo" });
} };

/* 📥 Corrections from a file, before one is loaded */
SHOTS["care-corr"] = { async at(dev) { return careCard(dev, "#corrPick", { corrpick: "#corrPick" }); } };

/* 🖼 Better covers: books with an ISBN, so 🔎 Look can be pressed */
SHOTS["care-covers"] = { async at(dev) {
  ["9780000000011", "9780000000028", "9780000000035"].forEach((n, i) => { const b = books.find(x => x.id === "guide-b" + i); if (b) b.isbn = n; });
  return careCard(dev, "#covfGo", { covf: "#covfGo" });
} };

/* 📝 Better blurbs and page counts: two books with no blurb, and Claude there */
SHOTS["care-blurbs"] = { async at(dev) {
  signedIn();
  ["guide-b8", "guide-b11"].forEach(id => { const b = books.find(x => x.id === id); if (b) b.summary = ""; });
  await careAt();
  const look = await until(() => $("#blbLook"), 8000); if (!look) throw new Error("🔎 Look in the free places never showed");
  return careCard(dev, "#blbLook", { blblook: "#blbLook" });
} };

/* 📝 Fic blurbs from their files: two fics with a Drive epub and no blurb */
SHOTS["care-ficblb"] = { async at(dev) {
  signedIn(); ficSeed();
  ["guide-f3", "guide-f4"].forEach((id, i) => { const b = at_(id); b.summary = ""; b.driveFile = { id: "guide-drv-" + i, mime: "application/epub+zip", name: b.title + ".epub", size: 240000 }; });
  CFG.googleClientId = CFG.googleClientId || "guide-shots.apps.googleusercontent.com";   /* the press shows only where Drive is set up; nothing is sent */
  await careAt();
  const go = await until(() => $("#ficBlbGo"), 8000); if (!go) throw new Error("📝 Read the files never showed");
  return careCard(dev, "#ficBlbGo", { go: "#ficBlbGo" });
} };

/* Pictures from your files */
SHOTS["care-scan"] = { async at(dev) { return careCard(dev, "#scanBtn", { scan: "#scanBtn", scandir: "#scanDirBtn" }); } };

/* ---- ✨ Insights: the invented shelf given a past, so every card has something to draw ----
   Readings in the year before, places the books are set, pages logged on
   recent days, a named stretch, a kept reading of the owner's taste (invented
   sentences), a prediction. In memory only, for these pictures. */
const insSeed = () => {
  const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const B = id => books.find(x => x.id === id);
  const places = { "guide-b1": ["Lisbon, Portugal"], "guide-b3": ["Maine"], "guide-b5": ["Norway"], "guide-b8": ["Japan"], "guide-b9": ["Peru"], "guide-b10": ["Lisbon, Portugal"], "guide-b0": ["the Saltmarrow Isles"] };
  Object.keys(places).forEach(id => { const b = B(id); if (b) b.setIn = places[id]; });
  /* a second, earlier reading of two books (so there is a year before, and a re-read), and two more finished last year */
  const earlier = { "guide-b1": [430, 400, 6], "guide-b5": [520, 500, 8] };
  Object.keys(earlier).forEach(id => { const b = B(id), [s0, e0, mk] = earlier[id]; b.readings = [{ id: "gre" + id, start: day(s0), end: day(e0), mark: mk }].concat(b.readings || []); });
  [["guide-b2", 470, 450, 7], ["guide-b4", 390, 370, 9]].forEach(([id, s0, e0, mk]) => { const b = B(id); b.status = "finished"; b.rating = mk; b.readings = [{ id: "grl" + id, start: day(s0), end: day(e0) }]; });
  /* a book that has sat on the pile for over a year, with the cobweb */
  { const b = B("guide-b6"); b.created = Date.now() - 400 * 864e5; }
  /* pages logged on recent days, for the calendars and the climber's pace */
  [B("guide-b0"), B("guide-b7")].forEach((b, k) => { b.progLog = []; let p = 0; for (let i = 34; i >= 1; i--) if ((i + k) % 3 && i % 7 !== 2) b.progLog.push({ d: day(i), p: p += 4 + (i * 5 + k * 3) % 11 }); });
  B("guide-b0").sessions = [{ secs: 1500, at: Date.now() - 2 * 864e5 }, { secs: 2400, at: Date.now() - 5 * 864e5 }];
  ["guide-b1", "guide-b3", "guide-b5", "guide-b8"].forEach((id, i) => { const b = B(id); b.format = ["print", "ebook", "audio", "print"][i]; b.pubYear = [1998, 2011, 1974, 2020][i]; b.lang = ["English", "English", "Norwegian", "English"][i]; });
  B("guide-b9").from = "a friend"; B("guide-b3").from = "the library";
  B("guide-b9").preds = [{ id: "gp1", t: "The brother knows more than he says", at: day(100), open: true, res: "yes", resAt: day(80) }];
  B("guide-b9").dnf = false;
  books.forEach(b => { if (b.rating === "") b.rating = null; (b.entries || []).forEach(e => { if (e.rating === "") e.rating = null; }); });
  ["guide-b1", "guide-b3", "guide-b8"].forEach((id, i) => { const b = B(id); b.series = "The Harbour Line"; b.seriesNum = String(i + 1); });
  quests.eras = [{ id: "gera1", from: day(130), to: day(60), name: "The lighthouse summer", at: Date.now() }];
  settings.taste = { profile: "You read for the place as much as the people: harbours, small towns, weather.",
    high: ["Literary fiction with a strong sense of place", "A mystery told slowly"], quit: ["Anything that opens with a battle"], again: ["Mira Vantwell, every time"], tags: [{ tag: "coastal", means: "a book you will finish" }], from: 8, at: new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10) };
  settings.insTab = "year";
  /* the climb under way: six books since, three to a camp */
  quests.tbrFrom = day(150); delete settings.tbrCamp;
};
const insAt = async (tab) => { insSeed(); await goTab("insights"); await wait(600); insTabSet(tab); await wait(500); window.scrollTo(0, 0); await wait(200); fabOff(); return need("#main"); };
const sec = (sel) => { const e = need(sel); return e.closest(".sec") || e; };
/* the six tabs */
SHOTS["in-tabs"] = { async at(dev) {
  const m = await insAt("year");
  const bar = need(".instabs");
  const tab = k => $('[data-itab="' + k + '"]', bar);
  return { clip: box(bar, dev === "ph" ? 6 : 14), spots: { year: tab("year"), readertab: tab("reader"), wordstab: tab("words"), numtab: tab("numbers"), timetab: tab("time"), placestab: tab("places") } };
} };
/* one card of a tab, placed at the top of the screen and cut to what fits */
/* in three columns the cards are postcards on a wall: the picture's own is made large, as a press does */
const insLarge = sel => { const e = need(sel), s = e.closest(".wpost"); if (s && !s.classList.contains("wbig")) insBig(s, true); return e; };
const insCard = async (dev, tab, sel, spots) => {
  const m = await insAt(tab);
  const el = insLarge(sel), card = el.closest(".sec") || el;
  await place(card, 20);
  const r = box(card, 0), mm = m.getBoundingClientRect();
  const out = {}; for (const k in spots) out[k] = typeof spots[k] === "string" ? $(spots[k]) : spots[k];
  return { clip: box({ x: mm.left, y: r.y, w: mm.width, h: Math.min(r.h, stuckFoot() - r.y) }, dev === "ph" ? 6 : 14), spots: out };
};
/* 🎁 Your year, wrapped: the year pills */
SHOTS["in-wrapped"] = { async at(dev) { return insCard(dev, "year", "[data-wrapy]", { wrapy: "[data-wrapy]", booky: "[data-booky]" }); } };
/* ✦ A year in stars */
SHOTS["in-sky"] = { async at(dev) {
  const r = await insCard(dev, "year", "#secSky", { skyy: "[data-skyy]", skybig: "#skyBig", skysave: "#skySave" });
  /* the sky is wider than a phone and slides sideways: the named series is brought into view */
  const bx = need("#secSky .skybox"), nb = need("#secSky .skyneb").getBoundingClientRect(), b = bx.getBoundingClientRect();
  bx.scrollLeft += (nb.left + nb.width / 2 - (b.left + b.width / 2)) * bx.offsetWidth / b.width; await wait(200);
  return r;
} };
/* 📅 Month by month */
SHOTS["in-month"] = { async at(dev) { return insCard(dev, "year", "[data-recappic]", { recappic: ".rcm:last-child" }); } };
/* the year wrapped, open */
SHOTS["in-wrap"] = { async at(dev) {
  await insAt("year"); insLarge("[data-wrapy]"); await wait(300);
  need("[data-wrapy]").click(); await wait(900);
  const pg = need("#wrapPage");
  return { clip: box(pg, 0), spots: { wprooms: $(".wp-rooms", pg), wpsave: $("#wpSave", pg), wpprint: $("#wpPrint", pg), wpx: $("#wpX", pg) } };
} };
/* You, as a reader: the poster's tiles and 🧰 Show me which under them */
SHOTS["in-reader"] = { async at(dev) {
  await insAt("reader"); insLarge(".rdposter"); await wait(300); const p = need(".rdposter"), gap = need("#gapGo");
  /* on the phone the last rows are not shown, so the picture holds the genre's tile and the button */
  if (dev === "ph") { $$(".rdt", p).slice(6).forEach(x => { x.style.display = "none"; }); await wait(100); }
  await place(p, 14); const r = p.getBoundingClientRect(), g = gap.getBoundingClientRect(), c = p.parentElement.getBoundingClientRect();
  return { clip: box({ x: c.left, y: r.top, w: c.width, h: Math.min(g.bottom, stuckFoot()) - r.top }, dev === "ph" ? 6 : 14), spots: { gaptog: gap } };
} };
/* 🏷 Genres, honestly rated */
SHOTS["in-genres"] = { async at(dev) { return insCard(dev, "reader", "[data-gord]", { gord: "[data-gord]" }); } };
/* ✨ Your taste, as Claude reads it (an invented reading kept, and the one before it), and what Claude is told.
   Signed in, so ↻ Read my shelf again stands there; the card's foot is what the lines point at, so it is cut from its end up */
SHOTS["in-taste"] = { async at(dev) {
  signedIn(); insSeed(); settings.tastePrev = settings.taste;
  settings.taste = Object.assign({}, settings.taste, { sheet: { cls: "Harbour Watcher", drawn: [{ n: "A Sense Of Place", k: 9, why: "Small towns and weather, as in The Hollow Tide." }, { n: "Quiet Mysteries", k: 8, why: "Told slowly, with an answer." }, { n: "Letters", k: 7, why: "" }, { n: "Found Family", k: 6, why: "" }], patience: [{ n: "Long Serials", k: 3, why: "" }, { n: "Open Endings", k: 2, why: "" }], weak: [{ n: "Dreams At The Start", k: 8, why: "" }, { n: "No Ending", k: 7, why: "" }] } });
  settings.insTab = "reader";
  await goTab("insights"); await wait(900); fabOff();
  insLarge("#secTaste"); await wait(300); const card = need("#secTaste"), mm = need("#main").getBoundingClientRect();
  await place(card, 20);
  let r = card.getBoundingClientRect();
  if (r.bottom > stuckFoot()) { window.scrollBy(0, r.bottom - stuckFoot() + 8); await wait(300); r = card.getBoundingClientRect(); }
  return { clip: box({ x: mm.left, y: r.top, w: mm.width, h: r.height }, dev === "ph" ? 6 : 14),
    spots: { sheet: $$("#secTaste .shmain h3").slice(dev === "ph" ? -2 : 0)[0], tsread: $("#tsRead"), tsedit: $("#tsEdit"), tsback: $("#tsBack"), mefold: $("#meFold summary") } };
} };
/* 🔢 The numbers: the big number and the tiles */
SHOTS["in-numbers"] = { async at(dev) { return insCard(dev, "numbers", ".bignum", { bignum: ".bignum", stat: ".nmr" }); } };
/* Pages a day: the calendars */
SHOTS["in-days"] = { async at(dev) { return insCard(dev, "numbers", ".dcal", { dcal: ".dcal" }); } };
/* 🗓 When you finish */
SHOTS["in-finish"] = { async at(dev) {
  const r = await insCard(dev, "time", "[data-ysday]", {});
  /* a marked day, brought into the strip's view: the strips scroll sideways on a phone */
  const d = $$("[data-ysday]").find(e => /(^| )f[1-4]( |$)/.test(e.className)) || $("[data-ysday]");
  d.scrollIntoView({ inline: "center", block: "nearest" }); await wait(300);
  r.spots.ysday = d; return r;
} };
/* 📈 Your reading, drawn */
SHOTS["in-drawn"] = { async at(dev) { tlMoreOpen = true; return insCard(dev, "time", "#secTimeline", { tlmove: "#secTimeline [data-tlmove]", tlzoom: "#secTimeline [data-tlzoom]", tlview: "#secTimeline [data-tlview]", tlbig: "#secTimeline [data-tlbig]" }); } };
/* 🗓 What you read, and when */
SHOTS["in-period"] = { async at(dev) {
  /* three ridges on a phone, so the year box under them is in the picture */
  if (dev === "ph") books.forEach(b => { b.genres = (b.genres || []).filter(g => ["Literary fiction", "Science fiction", "Mystery"].includes(g)); });
  return insCard(dev, "time", "[data-insby]", { insby: "[data-insby]", insWhen: "#insWhen" }); } };
/* 🕰 Your shelf on a day: sixty days back */
SHOTS["in-onaday"] = { async at(dev) { insSeed(); const T = todayStr(), ago = n => tmAdd(T, -n), ms = d => new Date(d + "T12:00").getTime();
  books.filter(b => !isColl(b)).slice(0, 14).forEach((b, i) => { b.created = ms(ago(400 - i * 22)); if (i < 5) { b.status = "finished"; b.dateFinished = ago(190 - i * 28); b.readings = [{ id: "g" + i, start: ago(205 - i * 28), end: ago(190 - i * 28) }]; b.rating = [8, 9, 7, 8.5, 6][i]; }
    else if (i < 7) { b.status = "reading"; b.pages = "360"; b.readings = [{ id: "g" + i, start: ago(75 - i), end: "", open: true }]; b.progLog = [{ d: ago(72), p: 40 + i * 9 }, { d: ago(63), p: 118 + i * 20 }, { d: ago(20), p: 300 }]; } else { b.status = "want"; b.readings = []; } });
  /* the shared seed writes over the first ones' dates, so two others were finished in the thirty days before and three came */
  const L = books.filter(b => !isColl(b)); [[7, 66, 9], [8, 80, 8]].forEach(([i, e, m]) => { L[i].status = "finished"; L[i].rating = m; L[i].dateFinished = ago(e); L[i].readings = [{ id: "gt" + i, start: ago(e + 12), end: ago(e) }]; }); [[9, 64], [10, 72], [11, 85]].forEach(([i, c]) => { L[i].created = ms(ago(c)); });
  drawMemoDrop(); TM_DAY = ago(60); settings.tmList = false; return insCard(dev, "time", "#secTm", { slide: "#tmSlide", tiles: "#secTm .tmtiles", rows: "#secTm .tmlists summary" }); } };
/* 📖 Scripture in your words: the shelf of sixty-six, three references, John pulled out and one of its open, the concordance at "mercy" (the verses are set by hand: no text is fetched for a picture) */
SHOTS["in-scripture"] = { async at(dev) { insSeed(); const bs = books.filter(b => !isColl(b));
  bs[0].canvasText = "<p>The keeper's patience reads like grace: unearned, as in John 3:16. Mercy comes late in it; see Rom. 8:1.</p>"; bs[1].quotes = ["<p>No guilt is too old for mercy.</p>"]; bs[1].canvasText = "<p>Psalm 23 is under the whole book.</p>"; drawMemoDrop();
  SCR.kjv = { "John 3:16": "# For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life." }; settings.scrTr = "kjv"; SCR.scan = null; SCR.open.clear(); SCR.open.add(scrKey(scrFind("John 3:16")[0])); SCR.ref = "John"; SCR.theme = "mercy";
  return insCard(dev, "words", "#secScr", { refs: "#secScr .scrshelf", verse: "#secScr .scrv", tr: "#secScr .scrtr", words: "#secScr .scrlbl" }); } };
/* 🏛 The library as a room, a spine pulled out. The 3D engine is fetched for this one from the same address the app uses */
SHOTS["in-room3d"] = { async at(dev) { insSeed(); window.MEND_THREE = MEND_SRC[0];
  const gs = ["Fantasy", "Mystery", "Adventure"]; for (let i = 0; i < 450; i++) books.push(Object.assign(blankBook("guide-rm" + i), { title: ["The Tin Lighthouse", "A Ledger of Rain", "Nine Quiet Doors", "The Paper Orchard", "Salt and Meridian"][i % 5] + " " + (i + 1), author: ["Nell Ashgrove", "Mira Vantwell", "Oskar Dellamere", "Ines Kowalczyk"][i % 4], status: "finished", pages: 140 + (i * 53) % 640, genres: [gs[i % 3]], rating: 6 + i % 5 }));
  drawMemoDrop(); await goTab("insights"); await wait(400); lrOpen(); const o = need("#lrOver"); o.style.right = o.style.bottom = "auto"; o.style.width = (dev === "ph" ? innerWidth : Math.min(innerWidth, 1240)) + "px"; o.style.height = Math.min(innerHeight, dev === "ph" ? 640 : 640) + "px";
  await until(() => LR.v, 30000); await wait(1500); fabOff();
  const V = LR.v, st = need("#lrStage"); V.setOut(40); await wait(900);
  const b = o.getBoundingClientRect(), r = st.getBoundingClientRect();
  return { clip: { x: 0, y: 0, w: Math.round(b.width), h: Math.round(b.height) }, spots: { jump: need(".lrjump"), walk: { left: r.left + r.width * .15, top: r.top + r.height * .12, width: r.width * .7, height: r.height * .3 }, spine: need("#lrInfo") } };
} };
/* 🛂 Your passport */
SHOTS["in-passport"] = { async at(dev) { return insCard(dev, "places", "#secPassport", { ppst: "#secPassport .ppst", ppturn: "#secPassport [data-ppturn]" }); } };
/* 🗺 The atlas */
SHOTS["in-atlas"] = { async at(dev) { return insCard(dev, "places", "#secAtlas", { atlasbig: "#atlasBig", atpin: "#secAtlas .atpin" }); } };
/* ⛰ The mountain of unread books */
SHOTS["in-tbr"] = { async at(dev) { return insCard(dev, "places", "#secTbr", { tbrpic: '#secTbr [data-tbrpic="peak"]', tbrme: '#secTbr [data-tbrpic="me"]' }); } };

/* ---- 🏠 Today, the pages it never had ----
   🌅 Your day opened on one tile: the tile and what opens under it, cut together.
   Its sheet scrolls by itself, so the tile is brought to the sheet's top first */
const dayOn = async (dev, key, spots, from) => {
  await goTab("overview"); await wait(700); fabOff();
  if (!$("#ydPanel")) openYourDay(); await wait(700);
  const p = need("#ydPanel");
  let tile = need('[data-ydtog="' + key + '"]', p);
  if (tile.getAttribute("aria-expanded") !== "true") { tile.click(); await wait(600); }
  tile = need('[data-ydtog="' + key + '"]', p);
  const body = need('[data-ydbody="' + key + '"]', p);
  /* `from`: a tile that may stand a row higher on a phone, kept in the picture with it */
  const first = [tile, from && $('[data-ydtog="' + from + '"]', p)].filter(Boolean).sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top)[0];
  first.scrollIntoView({ block: "start" }); p.scrollTop -= dev === "ph" ? 8 : 12; await wait(400);
  const a = first.getBoundingClientRect(), b = body.getBoundingClientRect(), r = p.getBoundingClientRect();
  const out = { tile }; for (const k in spots) out[k] = typeof spots[k] === "function" ? spots[k](p, body) : $(spots[k], p);
  const end = Math.min(b.bottom + 8, r.bottom - (b.bottom > r.bottom ? 12 : 0));
  return { clip: box({ x: r.left, y: a.top - 8, w: r.width, h: end - a.top + 8 }, 0), spots: out };
};
/* a book changed under the app's feet: its stamp moves, so what is counted once and kept is counted again */
const bumped = () => books.forEach((b, i) => { b.modified = Date.now() - i * 6e4; DAYREC = { day: "", at: 0 }; });
const dayBackOf = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
/* Today → 🪑 Bench on a computer, with Needs a look over it; a phone has the card and no bench */
SHOTS["today-bench"] = { async at(dev) {
  driveStandIn(); CFG.googleClientId = "guide.apps.googleusercontent.com";
  ["guide-b2", "guide-b6", "guide-b8"].forEach(id => { books.find(b => b.id === id).summary = ""; });
  ["guide-b7", "guide-b11"].forEach(id => { books.find(b => b.id === id).genres = []; });
  books.find(b => b.id === "guide-b4").pages = "";
  bumped();
  const c = books.find(b => b.id === "guide-c1"); c.entries[2].status = "finished"; c.entries[3].driveFile = { id: "gdz1", name: "The Last Toll.epub", size: 410000 };
  drvNewSumSave(drvNewList()); settings.todayTab = dev === "ph" ? "reading" : "bench";
  await goTab("overview"); await wait(1500); fabOff();
  try { localStorage.removeItem(DRV_NEW_SUM); } catch (e) {}
  { const fd = $('details[data-tdfold="attn"]'); if (fd) { fd.open = true; await wait(200); } }   /* on a phone it is a fold under 📖 Reading */
  const bar = need(".todaytabs"), look = need("#secAttn"), bench = dev === "ph" ? null : need('[data-ttabpane="bench"]');
  const lf = dev === "ph" ? $('details[data-tdfold="attn"]') : null;   /* a phone: the fold itself */
  await place(lf || bar, 16);
  return { clip: box(lf ? [lf] : [bar, look, bench].filter(Boolean), dev === "ph" ? 6 : 14),
    spots: { bench: lf ? $("summary", lf) : ($('[data-ttab="bench"]', bar) || $('[data-ttab="reading"]', bar)), look, now: bench && $(".benchline", bench), pile: bench && $(".benchpiles", bench), back: bench && $(".benchback", bench) } };
} };
/* one card of Today's 📖 Reading tab, at the page's width */
const todayCard = async (dev, sel, spots) => {
  await foldOut(sel); const s = need(sel); await place(s, dev === "ph" ? 24 : 14);
  const out = {}; for (const k in spots) out[k] = $(spots[k], s);
  return { clip: box(s, dev === "ph" ? 6 : 14), spots: out };
};
/* ✨ the day's Insights card */
SHOTS["today-ins"] = { async at(dev) {
  ["guide-b1", "guide-b3", "guide-b5", "guide-b8", "guide-b9"].forEach((id, i) => { books.find(b => b.id === id).pubYear = [1998, 2011, 1974, 2020, 2014][i]; });
  settings.insTodayOff = ["timeread", "formats", "readin", "from"]; settings.todayTab = "reading";
  CARE_KEPT.clear(); await goTab("overview"); render(); await wait(900); fabOff();
  const r = await todayCard(dev, "#secInsToday", { instoff: "[data-instoff]", instgo: "[data-instgo]" }), f = $("#secInsToday").closest("details[data-tdfold]"), h = f && $("summary", f);
  if (!h || !h.getClientRects().length) return r;
  await place(h, dev === "ph" ? 24 : 14); const c = need("#secInsToday");
  return { clip: box([h, c], dev === "ph" ? 6 : 14), spots: Object.assign(r.spots, { inst: h }) };
} };
/* 🔭 Worth reading again */
SHOTS["today-again"] = { async at(dev) {
  [["guide-b5", 6.2, 10], ["guide-b1", 7.4, 9], ["guide-b9", 5.3, 9]].forEach(([id, y, mk]) => { const b = books.find(x => x.id === id), d = Math.round(y * 365);
    b.rating = mk; b.readings = [{ id: "gra" + id, start: dayBackOf(d + 20), end: dayBackOf(d) }]; });
  settings.rrNo = {}; settings.todayTab = "reading";
  await goTab("overview"); await wait(900); fabOff();
  return todayCard(dev, "#secReread", { again: ".loanrow", up: "[data-upnext]", rrno: "[data-rrno]" });
} };
/* 📏 At your pace: the year and Up next, ▸ more open; and the series part, a plan laid out */
const paceSeed = () => {
  ["guide-b0", "guide-b7"].forEach((id, k) => { const b = books.find(x => x.id === id); b.progLog = []; let p = 0;
    for (let i = 80; i >= 1; i--) if ((i + k) % 3) b.progLog.push({ d: dayBackOf(i), p: p += 30 + (i * 5 + k * 3) % 17 }); });
  books.find(b => b.id === "guide-b11").pages = 640;
  settings.todayTab = "reading"; bumped();
};
SHOTS["today-pace"] = { async at(dev) {
  paceSeed(); await goTab("overview"); await wait(900); fabOff();
  const d = need("#secBudget .bgmore"); d.open = true; await wait(300);
  return todayCard(dev, "#secBudget", { pace: ".hcard > div", bgup: ".hcard > div + div", bgmore: ".bgmore summary" });
} };
SHOTS["today-plan"] = { async at(dev) {
  paceSeed();
  ["guide-b6", "guide-b0"].forEach(id => { books.find(x => x.id === id).series = ""; });
  books.push(Object.assign(blankBook("guide-b12"), { title: "The Undertow", author: "Hollis Graye", status: "want", genres: ["Science fiction"], pages: 494, series: "Tidewater", seriesNum: "3", created: Date.now() - 9 * 864e5 }));
  await goTab("overview"); await wait(700); todayTabSet("series"); await wait(700); fabOff();
  need("#secBudgetSer [data-bgplan]").click(); await wait(500);
  const s = need("#secBudgetSer"); await place(s, dev === "ph" ? 24 : 14);
  return { clip: box(s, dev === "ph" ? 6 : 14), spots: { plan: $("[data-bgplan]", s) } };
} };
/* 📅 Your week, under the fold of the year's card */
SHOTS["today-week"] = { async at(dev) {
  signedIn();
  quests.wk = { [weekNoteKey()]: { line: "A harbour week, and a quiet one.", note: "You read on five days, most of it The Lantern Keeper, and finished nothing, which is how long books go. Two lines were kept on Thursday. Quill and Marrow waited all week at its halfway mark: it may only need one evening.", pages: 214, days: 5, fin: 0, at: Date.now() } };
  settings.yrFoldOpen = true; settings.todayTab = "notes";
  await goTab("overview"); await wait(900); fabOff();
  const f = need("#yrFold"); f.open = true; await wait(300);
  await place(f, dev === "ph" ? 30 : 20);
  const w = need("#secWeekNote", f);
  return { clip: box([$("summary", f), w], dev === "ph" ? 6 : 14), spots: { fold: $("summary", f), week: w, wkagain: $("[data-wkagain]", w), wkall: $("[data-wkall]", w) } };
} };
/* 📖 Word of the day, its word put here from the app's own list (a test page never reads the list by itself) */
const wordsIn = async () => { const j = await (await fetch("words.json")).json(); WB_BASE = j.words; quests.wb = { days: {}, shown: {} }; return j.words; };
SHOTS["today-word"] = { async at(dev) {
  signedIn(); const L = await wordsIn(), e = L.find(x => x[0] === "digress") || L[600];
  quests.wb.days[questToday()] = { src: "wb", k: e[0] }; quests.wb.shown[e[0]] = questToday();
  return dayOn(dev, "word", { wbquiz: "[data-wbquiz]", wbmore: "[data-wbmore]" });
} };
/* 📇 Word review: the quiz */
SHOTS["today-review"] = { async at(dev) {
  signedIn(); const L = (await wordsIn()).filter(x => x[1] === 2).slice(40, 46);
  L.forEach((e, i) => { quests.wb.shown[e[0]] = dayBackOf(i + 1); });
  quests.wr = { ["wb|" + L[0][0]]: [2, questToday(), 1, dayBackOf(3), dayBackOf(9), 1] };
  return dayOn(dev, "wr", { wrpick: ".wrans", wrbox: ".wrbox" });
} };
/* 💌 The owl's note, and 🦉 The owl asks beside it */
SHOTS["today-owlnote"] = { async at(dev) {
  signedIn();
  ydTextSet("owlnote", JSON.stringify({ note: "Five evenings with The Lantern Keeper. Quill and Marrow has waited all week.", suggest: "twenty pages of Quill and Marrow.", book: "Quill and Marrow" }));
  return dayOn(dev, "owlnote", { owl: '[data-ydtog="owl"]', owlagain: "#owlNoteAgain", owlauto: "#owlNoteAuto" }, "owl");
} };
/* 📝 One line for today, drafted, with 🎤 */
SHOTS["today-line"] = { async at(dev) {
  const b = books.find(x => x.id === "guide-b0"); b.progLog = [{ d: dayBackOf(1), p: 98 }, { d: questToday(), p: 140 }]; bumped();
  return dayOn(dev, "diary", { line: "#ydDiary", mic: '[data-dict="ydDiary"]', keep: "#ydDiaryGo" });
} };
/* 🗂 Five to sort */
SHOTS["today-sort"] = { async at(dev) {
  signedIn(); quests.ydt = {};
  books.forEach(b => { if (b.upnext) delete b.upnext; });
  const L = { "guide-b6": 900, "guide-b4": 700, "guide-b2": 480, "guide-b11": 300 }; for (const id in L) books.find(b => b.id === id).created = Date.now() - L[id] * 864e5;
  ydTextSet("triage", JSON.stringify({ "guide-b6": "A slow second book in a cycle you have started: long, and all about maps.", "guide-b4": "A road story on a dry planet, and the next one in Tidewater, which you liked." }));
  /* the oldest is a series already begun */
  books.push(Object.assign(blankBook("guide-ts"), { title: "The Salt Roads", author: "Hollis Graye", type: "collection", created: Date.now() - 950 * 864e5, entries: ["The Salt Roads", "The Glass Ferry", "The Last Beacon", "The Long Thaw"].map((title, i) => Object.assign(blankEntry(), { id: "guide-ts" + i, title, pages: "" + (280 + i * 20), status: i < 2 ? "finished" : "want" })) }));
  return dayOn(dev, "triage", { ser: ".trrow .hint", next: '[data-tr="next"]', keep: '[data-tr="keep"]', go: '[data-tr="go"]' });
} };
/* 🧭 Built for you and never pressed, at the foot of 🌅 Your day */
SHOTS["today-built"] = { async at(dev) {
  usage = Object.assign({ presses: {}, seen: {} }, usage || {}); usage.seen = { "👀 A taste": 1 }; usage.presses = {}; BARELY = null;
  await goTab("overview"); await wait(700); fabOff();
  openYourDay(); await wait(700);
  const p = need("#ydPanel"), b = need(".budaily", p), tiles = $$(".ydcell", p);
  b.scrollIntoView({ block: "center" }); await wait(400);
  const r = p.getBoundingClientRect(), a = b.getBoundingClientRect(), top = Math.max(r.top, tiles[tiles.length - 1].getBoundingClientRect().top - 8);
  return { clip: box({ x: r.left, y: top, w: r.width, h: a.bottom + 14 - top }, 0),
    spots: { built: b, bugo: $("[data-bugo]", b), buno: $("[data-buno]", b) } };
} };
/* ---- end of the pages Today never had ---- */

/* ---- 🎵 invented songs, as the Drive list would hold them ----
   Names of made-up artists and titles; nothing is fetched or played
   (TEST_RUN's stand-in player). Genres and moods as songTags would keep them. */
const MU_SONGS = [["Harbour Lights", "Slow Water"], ["Harbour Lights", "The Last Ferry"], ["Nell Ashgrove", "Paper Moons"], ["Nell Ashgrove", "Winter Kitchen"],
  ["The Orchard Choir", "Cipher"], ["The Orchard Choir", "Lantern Road"], ["Corin Sallow", "Night Train"], ["Corin Sallow", "Meridian"], ["Pell Ashby", "Quill and Marrow"], ["Lio Marchetti", "Field Guide"]];
const MU_GENRE = ["Folk", "Folk", "Indie", "Indie", "Choral", "Choral", "Jazz", "Jazz", "Rock", "Ambient"];
const MU_MOOD = ["calm", "nostalgic", "hopeful", "calm", "intense", "hopeful", "upbeat", "sad", "intense", "calm"];
const musicSeed = () => {
  musicMemo = { at: Date.now(), files: MU_SONGS.map((p, i) => ({ id: "gs" + i, n: p[0] + " - " + p[1] + ".mp3", s: 3500000 + i * 120000, t: 30000 + i * 700, p: i < 6 ? "gmf0" : "gmf1" })), dirs: { gmf0: "Evening songs", gmf1: "For the road" } };
  musicMoreOpen = false;
  songTags = {}; MU_SONGS.forEach((p, i) => { songTags["gs" + i] = [MU_GENRE[i], 100, MU_MOOD[i], 100]; });
  settings.musicSort = "name"; musicFind = ""; musicGenre = ""; musicMood = "";
  try { musicMem.kept = { gs0: { s: 3500000, at: Date.now() }, gs2: { s: 3700000, at: Date.now() } }; } catch (e) {}
  CFG.googleClientId = CFG.googleClientId || "guide.apps.googleusercontent.com";
};
const musicAt = async () => { musicSeed(); setKindTab("music"); await wait(700); window.scrollTo(0, 0); await wait(200); return need("#musicShelf"); };
/* the 🎵 tab's head: the tab, ↻ Look again, 💾 🏷 🎭, 🎧 To Spotify, the genres, the mood doors, and the notes under them with ⓘ More open. On a phone they stand behind ⋯, pressed here */
SHOTS["mu-head"] = { async at(dev) {
  settings.musicStat = true; let sh = await musicAt(); fabOff();
  if (dev === "ph" && !musicMoreOpen) { need('.musichead [data-music="more"]', sh).click(); await wait(400); }
  sh = need("#musicShelf");
  const tab = need('.kindtabs [data-kt="music"]'), look = need('[data-music="look"]', sh), keep = vis($("#musicKeep", sh)), free = vis($('[data-music="dropall"]', sh));
  await place(tab, 14);
  const els = [tab, look, keep, free, need("#musicFind", sh), $('[data-music="gpause"]', sh)].filter(e => e && e.getClientRects().length);
  const m = need("#main").getBoundingClientRect(), r = box(els, 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: r.h }, dev === "ph" ? 6 : 14),
    spots: { tab, dots: vis($('.musichead [data-music="more"]', sh)), look, keep, free, spotify: vis($('[data-music="spotify"]', sh)), ytlikes: vis($('[data-music="youtube"]', sh)), moodpick: vis($('[data-music="moodpick"]', sh)), genres: vis($('[data-music="gpause"]', sh)) } };
} };
/* the list: the find box, the folders, the order pills, genre and mood chips, rows with ▶ */
SHOTS["mu-list"] = { async at(dev) {
  await musicAt(); fabOff();
  if (dev === "ph" && musicMoreOpen) { musicMoreOpen = false; musicDraw(); await wait(300); }
  const sh = need("#musicShelf");
  const find = need("#musicFind", sh), pk = k => $('[data-music="pick"][data-id="' + k + '"]', sh), sort = pk("sort"), genre = pk("genre"), mood = pk("mood"), folder = vis(pk("folder"));
  const rows = $$(".mrow", sh).slice(0, 2), play = $('[data-music="play"]', rows[0]);
  await place(find, 30);
  const m = need("#main").getBoundingClientRect(), r = box([find, sort, genre, mood, ...rows].filter(Boolean), 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: r.h }, dev === "ph" ? 6 : 14), spots: { find, folder, dots: vis($('.musichead [data-music="more"]', sh)), shuffle: $('[data-music="shuffle"]', sh), sort, genre, mood, play, drop: vis($('[data-music="drop"]', sh)) } };
} };
/* the rows themselves: ▶ on each, 🗑 on a kept one (a phone's chips push them a screen down) */
SHOTS["mu-rows"] = { async at(dev) {
  const sh = await musicAt();
  const rows = $$(".mrow", sh).slice(0, 3), head = rows[0].previousElementSibling && rows[0].previousElementSibling.matches(".cap2") ? rows[0].previousElementSibling : null;
  await place(head || rows[0], 30);
  const m = need("#main").getBoundingClientRect(), r = box([head, ...rows].filter(Boolean), 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: r.h }, dev === "ph" ? 6 : 14), spots: { play: $('[data-music="play"]', rows[0]), drop: vis($('[data-music="drop"]', sh)) } };
} };
/* ▸ 📲 Songs already in a folder on this device?, open, with 📲 Choose the folder */
SHOTS["mu-folder"] = { async at(dev) {
  settings.musicStat = true; let sh = await musicAt();
  if (dev === "ph" && !musicMoreOpen) { need('.musichead [data-music="more"]', sh).click(); await wait(400); sh = need("#musicShelf"); }
  fabOff(); const fold = need('[data-music="dirfold"]', sh);
  if (!musicDirOpen) { fold.click(); await wait(400); }
  const box_ = need("#musicDevice");
  await place(box_, 30);
  return { clip: box(box_, dev === "ph" ? 6 : 14), spots: { dirfold: $('[data-music="dirfold"]', box_), dirpick: vis($('[data-music="dirpick"]', box_)) } };
} };
/* the ♪ player open in the corner, a song paused part-way, its words open */
SHOTS["mu-player"] = { async at(dev) {
  await musicAt();
  try { drvLoadGis = async () => {}; } catch (e) {}
  MP.q = MU_SONGS.map((p, i) => "gs" + i); MP.i = 2; MP.state = "pause"; MP.open = true; MP.ownOpen = true;
  try { LYR.mem.set("gs2", { t: "Paper Moons", a: "Nell Ashgrove", at: Date.now(), sy: "[00:01.00]Paper moons over the harbour wall\n[00:05.00]And every window lit for no one at all\n[00:09.00]The ferry gone, the tide gone too" }); } catch (e) {}
  mpPaint(); await wait(400);
  try { const a = mpEl(); a.duration = 215; a.currentTime = 72; mpTick(); } catch (e) {}
  try { lyrPaint(); } catch (e) {}
  await wait(300);
  const card = need("#musicCard"), fab = need("#fabMusic");
  const lyr = $('[data-mp="lyr"]', card); if (lyr && !$(".mplyrw", card)) { lyr.click(); await wait(300); }
  return { clip: box([card, fab], dev === "ph" ? 4 : 10), spots: { fab, toggle: $('[data-mp="toggle"]', card), bar: $('[data-mp="seek"]', card), vol: $('input[type="range"]', card), sleep: $("[data-mpsleep]", card), lyr: $('[data-mp="lyr"]', card), open: $(".mpopen a", card), out: $('[data-mp="out"]', card), bin: $('[data-mp="bin"]', card), shuffle: $('[data-music="shuffle"]', card) } };
} };
/* the same window pulled down to the words: with the song's picture on top they stand below a phone's edge */
SHOTS["mu-words"] = { async at(dev) {
  const r = await SHOTS["mu-player"].at(dev), card = need("#musicCard"), l = need('[data-mp="lyr"]', card);
  card.scrollTop += l.getBoundingClientRect().top - card.getBoundingClientRect().top - (dev === "ph" ? 260 : 330); await wait(300);
  return { clip: box([card], dev === "ph" ? 4 : 10), spots: { lyr: l, open: $(".mpopen a", card) } };
} };
/* a book's page: 🎵 Its songs at the top, ▸ 🎵 3 songs with ▶ Play under the title */
SHOTS["mu-book"] = { async at(dev) {
  musicSeed();
  const b = books.find(x => x.id === "guide-b0"); b.songs = ["gs0", "gs2", "gs5"]; settings.rdSound = Object.assign({}, settings.rdSound, { "guide-b0": "songs" });
  await bookAt("guide-b0");
  { const f0 = need("[data-songfold]"); if (f0.getAttribute("aria-expanded") !== "true") { f0.click(); await wait(500); } }
  /* the press above redraws the page: everything is found again */
  const pg = need("#edPage"), fold = need("[data-songfold]");
  const line = fold.closest(".vsongs") || fold.parentElement, pick = $("[data-songpick]"), vs = vis($("#vSongs"));
  await place(line, dev === "ph" ? 100 : 70);
  const m = pg.getBoundingClientRect(), r = box([line, $(".vsongbox")].filter(Boolean), 0), top = vs ? Math.min(r.y, vs.getBoundingClientRect().top) : r.y;
  return { clip: box({ x: m.left, y: top, w: m.width, h: r.y + r.h - top }, dev === "ph" ? 6 : 14), spots: { vsongs: vs, songfold: $("[data-songfold]"), songplay: $("[data-songplay]"), songpick: pick } };
} };
/* 🎧 To Spotify, before a Client ID: the four steps */
SHOTS["mu-spotify"] = { async at(dev) {
  await musicAt();
  try { SPF.mem = {}; } catch (e) {}
  spfOpen(); await wait(500);
  const pn = need("#spfPanel");
  /* on a phone the card scrolls: the Client ID box at the foot is brought up */
  if (dev === "ph") { need("#spfCid", pn).scrollIntoView({ block: "center" }); await wait(300); }
  return { clip: box(pn, dev === "ph" ? 4 : 10), spots: { steps: $(".spsteps", pn), cid: $("#spfCid", pn), spotify: $('[data-music="spotify"]') } };
} };

/* ---- 🎵 Your songs: the pages it lacked — likes against your files, a mix from one song, songs there twice ----
   YouTube, Spotify and Last.fm are never asked: invented answers stand in, as the stand-in player stands in for sound. */
const MU_LIKES = [{ uri: "yt:g1", id: "g1", name: "Slow Water", artists: ["Harbour Lights"], music: true, held: true }, { uri: "yt:g2", id: "g2", name: "Paper Moons", artists: ["Nell Ashgrove"], music: true, held: true },
  { uri: "yt:g3", id: "g3", name: "Tin Roof Rain", artists: ["Harbour Lights"], music: true, held: false }, { uri: "yt:g4", id: "g4", name: "The Long Field", artists: ["Nell Ashgrove"], music: true, held: false },
  { uri: "yt:g5", id: "g5", name: "Nine Boats", artists: ["The Orchard Choir"], music: true, held: true }, { uri: "yt:g6", id: "g6", name: "How to mend a net", artists: ["Saltmere Harbour Trust"], music: false, held: false }];
/* ❤ What you like on YouTube, after a read: the counts, the songs you don't have, the once-only steps folded at the foot */
SHOTS["mu-ytlikes"] = { async at(dev) {
  await musicAt(); fabOff();
  YT.R = MU_LIKES.map(x => Object.assign({}, x)); YT.ok = true; YT.err = ""; YT.run = null; YT.all = false;
  ytOpen(); await wait(500);
  const d = need("#ytLikesPanel");
  return { clip: ownClip(d, dev), spots: { count: $(".sprun", d), all: $('[data-yt="all"]', d), list: $(".splikes", d), copy: $('[data-yt="copy"]', d), read: $('[data-yt="read"]', d), once: $(".ytonce summary", d) } };
} };
/* 💚 What you like on Spotify: the part at the foot of the 🎧 To Spotify card, connected, after a read */
SHOTS["mu-spflikes"] = { async at(dev) {
  await musicAt(); fabOff();
  try { SPF.mem = { cid: "guide-client-id", a: "guide-token", exp: Date.now() + 36e5, scope: "user-library-read playlist-modify-private", pl: { name: "My Shelf songs", id: "pl1" } }; } catch (e) {}
  SPF.likesR = MU_LIKES.slice(0, 5).map(x => ({ uri: "sp:" + x.id, name: x.name, artists: x.artists, held: x.held })); SPF.likes = null; SPF.run = null; SPF.last = null; SPF.err = ""; SPF.said = "";
  spfOpen(); await wait(500);
  const pn = need("#spfPanel"), b = $$("b", pn).find(x => /What you like on Spotify/.test(x.textContent)); if (!b) throw new Error("no 💚 part");
  const part = b.parentElement; part.scrollIntoView({ block: "start" }); await wait(300);
  return { clip: box(part, dev === "ph" ? 4 : 10), spots: { spflikes: b, again: $('[data-sp="likes"]', part), copy: $('[data-sp="copylikes"]', part), count: $(".sprun", part) } };
} };
/* the ♪ player with a song paused, a Last.fm key saved, and (with mix) a mix just made from it */
const mixAt = async (mix) => {
  await musicAt();
  try { drvLoadGis = async () => {}; } catch (e) {}
  MP.q = MU_SONGS.map((p, i) => "gs" + i); MP.i = 2; MP.state = "pause"; MP.open = true;
  settings.lastfmKey = "0123456789abcdef0123456789abcdef"; settings.mixAway = true;
  MIX = mix ? { seed: "gs2", away: [{ name: "Tin Roof Rain", artist: "Harbour Lights" }, { name: "The Long Field", artist: "Nell Ashgrove" }, { name: "Low Water", artist: "Corin Sallow" }], said: "🔀 9 of your songs next: 4 Last.fm calls alike, 2 by the same artist, 3 with its genre or moods.", busy: false } : { seed: "", away: [], said: "", busy: false };
  LFM.simOpen = !mix; LFM.sim.set("gs2", { list: [{ name: "Winter Kitchen", artist: "Nell Ashgrove", match: .9, file: "gs3" }, { name: "Lantern Road", artist: "The Orchard Choir", match: .7, file: "gs5" }, { name: "Tin Roof Rain", artist: "Harbour Lights", match: .6, file: "" }, { name: "The Long Field", artist: "Nell Ashgrove", match: .5, file: "" }] });
  mpPaint(); await wait(400);
  try { const a = mpEl(); a.duration = 215; a.currentTime = 72; mpTick(); } catch (e) {}
  lfmSimPaint(); await wait(300);
  return need("#musicCard");
};
/* 🔀 Mix from this song pressed: the line that says where the songs came from, the tick, the ones you don't have */
SHOTS["mu-mix"] = { async at(dev) {
  const card = await mixAt(true);
  const top = need(".mptop", card), mixb = need(".mpmix", card);
  if (dev === "ph") { card.scrollTop += mixb.getBoundingClientRect().bottom - card.getBoundingClientRect().bottom + 10; await wait(400);
    const k = card.getBoundingClientRect(), y = Math.max(k.top + 70, need(".mpopen", card).getBoundingClientRect().top - 90);
    return { clip: { x: k.left, y, w: k.width, h: Math.min(k.bottom, mixb.getBoundingClientRect().bottom + 6) - y }, spots: { mix: $('[data-mp="mix"]', card), sim: $('[data-mp="sim"]', card), said: $(".mpmix .mplyrsay", card), away: $("[data-mpmixaway]", card), awaylist: $(".mpmix .mpsiml", card), open: $(".mpopen a", card) } }; }
  return { clip: box([top, mixb], dev === "ph" ? 4 : 10), spots: { mix: $('[data-mp="mix"]', card), sim: $('[data-mp="sim"]', card), said: $(".mpmix .mplyrsay", card), away: $("[data-mpmixaway]", card), awaylist: $(".mpmix .mpsiml", card), open: $(".mpopen a", card) } };
} };
/* 🎶 Songs like this one open under the player's controls: Last.fm's list, yours with ▶, the rest as links */
SHOTS["mu-alike"] = { async at(dev) {
  const card = await mixAt(false);
  const sim = need("#mpSim", card); sim.scrollIntoView({ block: "start" }); { const h = need(".mpsimh", sim), k = need("#musicCard"); k.scrollTop -= 86; } await wait(300);
  return { clip: box(sim, dev === "ph" ? 4 : 10), spots: { alike: $(".mpsimh b", sim), playnext: $('[data-mp="simall"]', sim), playone: $('[data-mp="simplay"]', sim), link: $(".mpsiml a", sim), sim: $('[data-mp="sim"]', card) } };
} };
/* 🎵 … songs are there twice, open in the 🎵 tab: two invented doubles, one just moved to the bin */
SHOTS["mu-twice"] = { async at(dev) {
  musicSeed();
  musicMemo.files.push({ id: "gs10", n: "Harbour Lights - Slow Water (2).mp3", s: 5200000, t: 30000, p: "gmf1" }, { id: "gs11", n: "Nell Ashgrove - Paper Moons copy.mp3", s: 3700000, t: 30000, p: "gmf0" });
  songDupOpen = true; songBinSaid = { id: "gs12", t: "Winter Kitchen", f: { id: "gs12", n: "Nell Ashgrove - Winter Kitchen (2).mp3", s: 3900000, t: 1, p: "gmf0" } };
  setKindTab("music"); await wait(700); fabOff();
  const c = need(".mdups");
  await place(c, dev === "ph" ? 10 : 30);
  const rows = $$(".mdup", c);
  return { clip: box(c, dev === "ph" ? 6 : 14), spots: { twice: $('[data-music="dupopen"]', c), undo: $('[data-mp="binundo"]', c), size: $("small", rows[0]), play: $('[data-music="play"]', rows[0]), ren: $('[data-music="renone"]', rows[0]), bin: $('[data-music="bin"]', rows[0]) } };
} };

/* ---- 🤖 AI stories: the stories written with Claude, every word invented ----
   Claude is never asked: claudeOn() fakes the sign-in, and the one window that asks by itself (✨ Which fandom?) gets a
   stubbed claudeAsk. The chapters are a few paragraphs of a made-up harbour story, turned over and over. */
const AI_P = [
  "The lamp went out again at the turn of the tide, and Ilse Marrow wrote the hour in the book she kept under the stair. *Third night running*, she wrote, and under it, smaller, **nobody has asked yet**.",
  "Teodor Vance came up from the harbour office with his coat buttoned wrong and stood in her doorway as if the doorway were the point of the visit. He had counted the boats too. His count was one short of hers.",
  "“It's the same lamp,” he said. “It was the same lamp last year.” She did not say that last year the boats had come back. She lit the stove instead, and the kettle did what it always did, which was nearly boil.",
  "By morning the fog had the town by the shoulders. The boats that were out stayed out, and the ones that were in were tied with two ropes each, which was how Saltmere said it was worried without saying so.",
  "Nobody asked what the numbers were for. They were simply kept, the way the tide was kept, and the weather, and the names of the boats that did not come back.",
];
const aiText = (i, n) => Array.from({ length: n }, (_, k) => AI_P[(i + k) % AI_P.length]).join("\n\n");
const aiCh = (id, k, title, n) => { const text = aiText(k, n); return { id: id + "c" + k, title, text, words: text.split(/\s+/).length, at: "" }; };
const AI_TITLES = ["The Third Night", "What the Harbourmaster Counted", "Two Ropes Each", "A Letter for the Lamp", "The Fog Has Shoulders", "Nearly Boiling", "The Book Under the Stair", "One Short", "What the Tide Kept"];
const AI_PROMPTS = [
  "Write chapter one of a story set in Saltmere, a harbour town whose lamp will not stay lit. Ilse Marrow keeps the lamp and counts the boats in a book under the stair. Slow, weather-heavy, close third person, about 900 words.",
  "Next: Teodor Vance, the harbourmaster, comes up with his own count, one short of hers. Nobody names what is wrong.",
  "Next. Keep the chapters about 900 words, and let the fog come in properly.",
  "Next, and give the lamp a letter.",
];
const AI_SUMS = ["Ilse Marrow logs the lamp's third failure and notices that nobody in Saltmere has asked about it.", "Teodor Vance brings his own count of the boats, one short of hers; neither says what the difference means.",
  "The fog settles in and the boats are tied with two ropes each; the town's worry shows in knots, not words.", "A letter addressed to the lamp itself arrives at the harbour office, and Teodor brings it up the stair unopened.",
  "Ilse reads the letter by the stove while the kettle nearly boils; it names a boat that has not come back.", "Teodor stays past dark for the first time; the count is taken together and still comes out one short.",
  "The book under the stair is opened to its first pages, kept by a lamp keeper before Ilse, with the same gap.", "The missing boat is named aloud at last, in the harbour office, and written in Teodor's hand."];
const aiMk = (id, title, model, o) => Object.assign(blankBook(id), { title, kind: "ai", model, status: "reading", link: "https://claude.ai/chat/" + id.replace(/\W/g, "").padEnd(8, "0") + "-0000-4000-8000-000000000001",
  created: Date.now() - 40 * 864e5, modified: Date.now() - 2 * 864e5 }, o);
const aiSeed = () => {
  if (at_("guide-as0")) return;
  signedIn(); claudeOn(); ficSeed();
  const prompts = AI_PROMPTS.map((text, i) => ({ id: "gp" + i, text, at: "", star: i === 0 }));
  const a0 = aiMk("guide-as0", "The Lantern Keeper, Retold", "F5.2", {
    fandoms: ["The Salt Court"], chapters: AI_TITLES.map((t, k) => aiCh("guide-as0", k, t, 3 + (k % 2))), prompts, promptsStar: true,
    promptsNote: "The one I'm going on with: slower, and the harbourmaster matters more.",
    notebook: { ctx: "Saltmere, a harbour town on a cold coast, one autumn of fog. The lamp on the harbour wall will not stay lit and the boats have begun to stay out.", chars: "Ilse Marrow keeps the lamp and counts the boats in a book under the stair; says little, writes everything. Teodor Vance, the harbourmaster, counts too and writes nothing down." },
    summary: "Ilse Marrow keeps a lamp that will not stay lit, in a town that has stopped asking why." });
  const ch = {}; a0.chapters.slice(0, 8).forEach((c, i) => { ch[c.id] = AI_SUMS[i]; });
  a0.aiRead = { at: todayStr(), model: CLAUDE_HAIKU, n: 8, words: a0.chapters.slice(0, 8).reduce((a, c) => a + c.words, 0), ch,
    whole: "Ilse Marrow keeps the harbour lamp at Saltmere and a book under the stair in which she counts the boats. The lamp has failed three nights running and nobody in the town has asked why; the harbourmaster, Teodor Vance, arrives with a count of his own, one boat short of hers, and neither of them names the difference.\n\nAs the fog closes in, the boats are tied with two ropes each and a letter addressed to the lamp itself comes up the stair. It names a boat that has not come back. By the eighth chapter the count is taken together, still one short, and the missing boat is spoken aloud for the first time, in the harbour office, in Teodor's hand.",
    differs: "Your other Saltmere stories start from the same prompt, but this one stays with the count: the gap between the two tallies is the plot, and the weather does the talking. Teodor matters more here than in the earlier version, and the town's silence is the antagonist rather than the sea.",
    cast: [{ name: "Ilse Marrow", who: "Keeps the lamp and the book under the stair; counts what nobody else counts." }, { name: "Teodor Vance", who: "The harbourmaster, who writes nothing down and counts one short." }, { name: "The boats", who: "Nine of them, named only as they fail to come back." }],
    setting: "Saltmere, a small harbour town on a cold northern coast, over one autumn of fog; the year the boats began to stay out.",
    cover: "A squat stone lamp tower on a harbour wall at dusk, its light out, one warm window lower down; nine small boats as dark shapes on a green-black sea; thick fog eating the far shore; muted teal, slate and a single amber; painted, quiet, slightly grainy, no lettering." };
  const a1 = aiMk("guide-as1", "The Lantern Keeper, Retold", "O4.5", { fandoms: ["The Salt Court"], status: "finished", chapters: AI_TITLES.slice(0, 3).map((t, k) => aiCh("guide-as1", k, t, 3)),
    prompts: AI_PROMPTS.slice(0, 2).map((text, i) => ({ id: "gq" + i, text, at: "" })), promptsNote: "The first try; the fog arrives too early.", dateFinished: dayBackOf(20) });
  const a2 = aiMk("guide-as2", "Teodor Counts the Boats", "F5.2", { chapters: AI_TITLES.slice(1, 5).map((t, k) => aiCh("guide-as2", k, t, 3)),
    prompts: [{ id: "gr0", text: "Write the Saltmere story again from the harbourmaster's side: Teodor Vance, who counts the boats and writes nothing down. About 900 words a chapter.", at: "" }] });
  books.push(a0, a1, a2);
  /* ✨ Which fandom? asks Claude the moment it opens on a story with none: this is its answer */
  claudeAsk = async () => ({ json: { fandoms: ["The Salt Court"], own: false, why: "Ilse Marrow, the harbour lamp and Saltmere are the Court's." } });
};
window.__aiSeed = aiSeed;
/* a story's page, scrolled to one part of it (on a phone, that part's tab) */
const aiAt = async (id, sel, gap) => {
  aiSeed(); await bookAt(id); fabOff();
  const el = sel ? await until(() => $(sel)) : null;
  if (sel && !el) throw new Error("not on the story's page: " + sel);
  if (el) { if (typeof vTabFor === "function") vTabFor(el); await wait(300); await place(el, gap == null ? 14 : gap); }
  return el;
};
const aiPage = (dev, els, spots, pad) => { const r = box(els, 0), p = need("#edPage").getBoundingClientRect(), x = Math.max(0, p.left - (dev === "ph" ? 4 : 12)), w = Math.min(innerWidth, p.right + (dev === "ph" ? 4 : 12)) - x;
  return { clip: box({ x, y: r.y, w, h: r.h }, 0, { top: pad == null ? 10 : pad, bottom: pad == null ? 10 : pad }), spots }; };
const aiHead = () => need("#edPage .vtitle, #edPage h1, #edPage .title");
/* 📖 Read it here on the story's page, under its title */
SHOTS["ai-read"] = { async at(dev) {
  await aiAt("guide-as0"); await wait(300);
  const open = need("#rdOpen"), line = open.closest(".vloan") || open, head = aiHead();
  return aiPage(dev, [head, line], { open, line, title: head });
} };
/* the Chapters box, the first chapter open in place */
const aiChaptersOpen = async () => {
  const h = await aiAt("guide-as0", ".chapbox", 10);
  const first = need('[data-vch="guide-as0c0"]'); const t = need('[data-vcht="guide-as0c0"]');
  if (t.hidden) { first.click(); await wait(400); }
  await place(h, 10); return { box: h, first, text: t };
};
SHOTS["ai-chapters"] = { async at(dev) {
  const { box: h, first, text } = await aiChaptersOpen();
  const r = h.getBoundingClientRect(), t = text.getBoundingClientRect();
  const bottom = Math.min(t.top + (dev === "ph" ? 420 : 360), stuckFoot());
  return aiPage(dev, [{ x: r.left, y: r.top, w: r.width, h: bottom - r.top }], { chapters: $("h3", h), find: $("#vChFind"), first, copy: $(".chcp", text), text });
} };
/* words selected in an open chapter: ❝ Keep as a quote at the foot of the screen */
SHOTS["ai-quotebar"] = { async at(dev) {
  const { box: h, first, text } = await aiChaptersOpen();
  const walk = document.createTreeWalker(text, NodeFilter.SHOW_TEXT); let node = null;
  while ((node = walk.nextNode())) if (/nobody has asked yet/i.test(node.textContent)) break;
  if (!node) { walk.currentNode = text; while ((node = walk.nextNode())) if (node.textContent.trim().length > 60) break; }
  if (!node) throw new Error("no words to select in the chapter");
  const s = node.textContent, a = Math.max(0, s.search(/\S/)), rg = document.createRange(); rg.setStart(node, a); rg.setEnd(node, Math.min(s.length, a + 64));
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg); document.dispatchEvent(new Event("selectionchange")); await wait(700);
  const bar = await until(() => { const b = $("#chQBar"); return b && !b.hidden && b; }); if (!bar) throw new Error("❝ Keep as a quote did not rise");
  const r = first.getBoundingClientRect(), br = bar.getBoundingClientRect(), p = need("#edPage").getBoundingClientRect();
  const x = Math.max(0, p.left - (dev === "ph" ? 4 : 12)), w = Math.min(innerWidth, p.right + (dev === "ph" ? 4 : 12)) - x, y = Math.max(stuckTop(), r.top - 10);
  return { clip: { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(Math.min(innerHeight, br.bottom + 8) - y) }, spots: { bar: need("#chQKeep"), words: rg.getBoundingClientRect(), first } };
} };
/* 🤖 Claude's reading, before the press: the box says what it would read and what it costs */
SHOTS["ai-claude"] = { async at(dev) {
  const h = await aiAt("guide-as1", "#aiReadBox");
  return aiPage(dev, [h], { box: $("h3", h), read: need("[data-airead]", h) });
} };
/* and after: the story so far, the folds and the cover to make */
SHOTS["ai-reading"] = { async at(dev) {
  const h = await aiAt("guide-as0", "#aiReadBox");
  const lbls = $$(".lbl", h), lb = t => lbls.find(l => l.textContent.startsWith(t));
  return aiPage(dev, [h], { box: $("h3", h), whole: $(".tasteprof", h), bych: $("details summary", h), differs: lb("What makes"), cast: lb("Who is in it"), setting: lb("Where and when"), cover: lb("A cover"), copy: $("[data-aicopy]", h), new: $("[data-airead]", h) });
} };
/* 📓 The story bible: a slip marked To fix, the folds under it (one slip, so a phone shows the folds too) */
SHOTS["ai-bible"] = { async at(dev) {
  aiSeed(); const b = at_("guide-as0"); settings.sbPicky = 2;
  b.bible = { at: todayStr(), model: CLAUDE_SONNET, n: 8, of: 8, words: 7200, cut: 0,
    slips: [{ k: 1, t: "How many boats there are", a: [1, "Nine boats went out and she wrote nine in the book", 1], b: [5, "the eleventh boat had not come back either", 1], note: "Nine boats in chapter 1, at least eleven by chapter 5." },],
    cast: [{ name: "Ilse Marrow", facts: "keeps the lamp (ch. 1); writes everything down (ch. 1); left-handed (ch. 4)" }, { name: "Teodor Vance", facts: "the harbourmaster (ch. 2); counts one short (ch. 2)" }],
    places: [{ name: "Saltmere", facts: "a harbour town on a cold coast (ch. 1)" }], time: [{ ch: 1, what: "The lamp fails for the third night." }, { ch: 2, what: "Teodor arrives with his own count." }, { ch: 5, what: "The fog closes the harbour." }], threads: [{ name: "The letter", state: "unopened since chapter 3" }] };
  b.bibleMarks = { [sbKey("How many boats there are")]: "f" };
  const h = await aiAt("guide-as0", "#sbBox");
  return aiPage(dev, [h], { box: $("h3", h), slip: need(".sbslip", h), mark: need("[data-sbmark]", h), picky: need(".sbpicky", h) });
} };
/* 🗺 The places in one book: five stops, four on the map, one invented */
SHOTS["ai-places"] = { async at(dev) {
  aiSeed(); const b = at_("guide-as0");
  b.placeMap = { at: todayStr(), model: CLAUDE_SONNET, note: "The three ports are sure; Saltmere is the story's own.", stops: [{ name: "Saltmere", real: false, lat: null, lon: null, what: "The lamp fails for the third night." }, { name: "Bergen", real: true, lat: 60.39, lon: 5.32, what: "Teodor's count is first made here." }, { name: "Lerwick", real: true, lat: 60.15, lon: -1.14, what: "A boat is seen that should not be." }, { name: "Tórshavn", real: true, lat: 62.01, lon: -6.77, what: "The letter is posted." }, { name: "Bergen", real: true, lat: 60.39, lon: 5.32, what: "The count is taken again." }] };
  const h = await aiAt("guide-as0", "#pmBox");
  return aiPage(dev, [h], { box: $("h3", h), map: need(".pmsvg", h), list: need(".pmlist", h) });
} };
/* 🎲 A story as a gamebook: the second passage, three choices */
SHOTS["ai-gamebook"] = { async at(dev) {
  aiSeed(); const b = at_("guide-as0"), N = (text, ch) => ({ text, choices: (ch || []).map(([label, to]) => ({ label, to })), end: !ch });
  b.gamebook = { start: "s", n: 14, ends: 3, found: ["e1"], at: todayStr(), model: CLAUDE_SONNET, nodes: { s: N("The lamp has failed again.", [["Go up to it", "a"], ["Go to the harbourmaster", "e1"]]),
    a: N("You climb the wall stair with the book under your arm. The lamp is cold, though you trimmed it at dusk, and out on the water you count eight lights where there should be nine.\n\nBelow you, on the quay, Teodor Vance is counting too. He has not seen you.", [["Call down to him", "e1"], ["Write the count in the book and say nothing", "e2"], ["Light the lamp again first", "s"]]), e1: N("He already knows."), e2: N("The book fills.") } };
  settings.gmbAt = Object.assign({}, settings.gmbAt || {}, { [b.id]: ["s", "a"] });
  const h = await aiAt("guide-as0", "#gmbBox");
  return aiPage(dev, [h], { box: $("h3", h), text: need(".gmbtext", h), choice: need("[data-gmbgo]", h) });
} };
/* 🧵 Start a new chat */
SHOTS["ai-newchat"] = { async at(dev) {
  const h = await aiAt("guide-as0", ".nchat");
  return aiPage(dev, [h], { copy: need("[data-nchat]", h), new: need('a[href*="claude.ai/new"]', h), see: need("[data-nchatsee]", h) });
} };
/* 📓 This story's notebook, with its tools, and the fandom's under it */
SHOTS["ai-notebook"] = { async at(dev) {
  const h = await aiAt("guide-as0", ".snbbox");
  const all = $$(".snbbox"), fd = all[1];
  return aiPage(dev, fd ? [h, fd] : [h], { nb: $("h3", h), copy: $("[data-snbcp]", h), show: $("[data-vfold]", h), fill: $("[data-snbfill]", h), ask: $("[data-snbask]", h), paste: $("[data-snbpaste]", h), fd: fd && $("h3", fd) });
} };
/* ✨ Which fandom? under the title of a story with none */
SHOTS["ai-fdbtn"] = { async at(dev) {
  await aiAt("guide-as2"); await wait(300);
  const btn = need("#edPage .fdaskln"), head = aiHead();
  return aiPage(dev, [head, btn], { ask: btn, title: head });
} };
/* the window it opens, Claude's answer in, nothing filed yet */
SHOTS["ai-fandom"] = { async at(dev) {
  await aiAt("guide-as2"); await wait(300);
  need("#edPage .fdaskln").click(); await wait(900);
  const d = need("#fdAskPanel"); await until(() => /Claude says/.test(d.textContent), 3000); await wait(300);
  return { clip: ownClip(d, dev), spots: { says: $('[data-fdpart="top"] .hint', d), picks: $(".fdaPicks", d), add: $("#fdaIn", d), used: $(".fdaUsed", d), ok: need('[data-fda="ok"]', d), again: $('[data-fda="ask"]', d), sibs: $("#fdaSibs", d) } };
} };
/* 🪄 Prompts, the face of the 🤖 tab: two prompts ticked, the lists under their fandoms */
SHOTS["ai-prompts"] = { async at(dev) {
  aiSeed(); await goTab("library"); await wait(300); groupBy = "none";
  const b = books.find(x => x.id === "guide-as0"); promptUse = {}; PR.used.clear(); PR.ticks.clear(); if (prsList(b).length > 2) promptUse[b.id] = [prsList(b)[0].id, 0, 1];
  await aiPrOpen("guide-as0"); await wait(600); window.scrollTo(0, 0); await wait(300); fabOff();
  const sw = need(".aisw"), st = need("#prs-guide-as0"), rows = $$(".prrow", st), row = rows[0];
  const els = [sw, need("#aiPrShelf .prhead"), need("#prLately"), $(".prline", st), $(".practs", st), ...rows.slice(0, dev === "ph" ? 1 : 3)];
  return libMain(dev, els, { show: need("[data-ktpr]", sw), find: need("#prFind"), line: need(".prlname", st), use: need("[data-prpin]", st), copy: need(".prcp", row), dots: need("[data-prdots]", row) });
} };
/* the prompts as index cards: one turned over, one not, and 🎲 */
SHOTS["ai-cards"] = { async at(dev) {
  aiSeed(); await goTab("library"); await wait(300); groupBy = "none"; promptUse = {}; PR.used.clear(); PR.ticks.clear(); PR.lopen.clear(); PR.turn.clear(); PR.top = ""; PR.deal = null;
  const more = (id, title, text) => books.push(Object.assign(blankBook(id), { title, kind: "ai", model: "F5.2", fandoms: ["The Salt Court"], status: "finished", pages: "60", chapters: [{ id: id + "c", title: "Chapter 1", text: "The lamp was lit.", words: 900, at: "" }], prompts: [text, "Next: the weir in flood.", "Let the two of them argue first."].map((x, i) => ({ id: id + "p" + i, text: x, at: "" })), created: Date.now() - 9 * 864e5 }));
  more("guide-pc1", "The Second Ferryman", "A ferry that crosses only when nobody is watching, and the clerk who has to keep its timetable."); more("guide-pc2", "Nine Lamps", "Every lamp on the harbour wall belongs to someone who has left. Tell it as letters.");
  await aiPrOpen(); await wait(500); const g = aiPrGroups().find(x => x.stories.some(b => b.id === "guide-pc1")); PR.top = g.key; PR.turn.add("guide-pc1"); aiPrList(); await wait(700); fabOff();
  const cards = $$("#prList .prcard"), t = need("#prs-guide-pc1"), f = need("#prs-guide-pc2"), hd = need("#aiPrShelf .prhead"); if (dev === "ph") cards.forEach(c => { if (c !== t && c !== f) c.style.display = "none"; });
  await place(hd, dev === "ph" ? 60 : 60);
  return libMain(dev, [hd, t, f], { card: need(".prcf", f), back: need(".prcb", t), deal: need("[data-prdeal]", hd) });
} };
/* a chat's list open: what is used folded, the next one framed, 📋 and ⋯ */
SHOTS["ai-used"] = { async at(dev) {
  aiSeed(); await goTab("library"); await wait(300); groupBy = "none";
  const b = books.find(x => x.id === "guide-as0"); promptUse = {}; PR.used.clear(); PR.ticks.clear(); promptUse[b.id] = [prsList(b)[0].id, 0, 1];
  await aiPrOpen("guide-as0"); await wait(500); fabOff();
  const st = need("#prs-guide-as0"), us = need(".prusedl", st), rows = $$(".prrow", st), row = rows[0]; await place(us, dev === "ph" ? 90 : 80); await wait(200);
  return libMain(dev, [us, ...rows.slice(0, 2)], { copy: need(".prcp", row), dots: need("[data-prdots]", row) });
} };
/* the lower half of Claude's reading: the cover to make, ⧉ Copy, and ↻ for the chapters added since */
SHOTS["ai-cover"] = { async at(dev) {
  const h = await aiAt("guide-as0", "#aiReadBox");
  const lb = $$(".lbl", h).find(l => /^A cover/.test(l.textContent)); if (!lb) throw new Error("no A cover to make");
  await place(lb, 10); await wait(200);
  /* a phone's page keeps its About / Yours / Play bar stuck under the header once it has scrolled: the label goes under that */
  const tb = $("#edPage [data-vtab]"), bar = tb && tb.parentElement, bb = bar && bar.getClientRects().length ? bar.getBoundingClientRect().bottom : 0;
  if (bb > lb.getBoundingClientRect().top - 12) { window.scrollBy(0, -(bb - (lb.getBoundingClientRect().top - 12))); await wait(300); }
  const r = h.getBoundingClientRect(), top = Math.max(stuckTop(), bb, lb.getBoundingClientRect().top - 12);
  return aiPage(dev, [{ x: r.left, y: top, w: r.width, h: Math.min(r.bottom, stuckFoot()) - top }], { cover: lb, text: $("#aiCoverText", h), copy: $("[data-aicopy]", h), new: $("[data-airead]", h) });
} };
/* 🧵 PLOTLINES: a fandom of seven stories in three rows, one of them open */
SHOTS["ai-plots"] = { async at(dev) {
  aiSeed(); books = books.filter(b => kindOf(b) !== "ai"); const day = n => new Date(Date.now() - n * 864e5).toISOString(), mk = (id, title, model, ago, st, x) => books.push(Object.assign(blankBook(id), { title, model, kind: "ai", fandoms: ["The Salt Court"], status: st || "want", pages: String(80 + ago), chapters: [{ id: id + "c", title: "Chapter 1", text: "The lamp was lit.", words: 900, at: day(ago) }], created: Date.now() - ago * 864e5 }, x || {}));
  mk("guide-pl1", "A Weir to Keep V3", "F5.2", 1); mk("guide-pl2", "A Weir to Keep V2", "O4.6", 20, "finished", { rating: 9 }); mk("guide-pl3", "A Weir to Keep", "S4.5", 60, "finished", { rating: 7 });
  mk("guide-pl4", "Harbour Debt 2", "F5", 5); mk("guide-pl5", "Harbour Debt", "O4.5", 44, "finished"); mk("guide-pl6", "A Weir to Keep Retold", "F5", 9); mk("guide-pl7", "Nine Lanterns", "O4.6", 30, "finished");
  plots = { "p:a weir to keep": { at: 1, crown: "guide-pl2" } }; PLV++; settings.plotOpen = ["a weir to keep"]; settings.plotAsk = false; settings.plotsOff = false; settings.aiTab = "";
  await goTab("library"); await wait(300); settings.kindGroup = Object.assign({}, settings.kindGroup || {}, { ai: "fandom" }); setKindTab("ai"); groupBy = "fandom"; layout = "list"; renderLibrary(); await wait(700); fabOff();
  const line = need("#plLine"), row = need(".pv-row.open"), gh = need('.grouphead'); await place(line, dev === "ph" ? 70 : 60);
  await wait(200); const all = $$(".pv-row").filter(e => e.getBoundingClientRect().top < innerHeight - 40);
  return { clip: box([line, row, ...all], dev === "ph" ? 8 : 14), spots: { row: need(".pv-go", row), crown: need(".pv-cr.on", row), more: need("[data-plotmore]", row), line: need("[data-plottog]", line), ask: need("[data-plotask]", line), head: need(".grouphead .n") } };
} };
/* 🤖 the four tabs over the AI stories, Being written open, and the fandoms' circles under them */
SHOTS["ai-top"] = { async at(dev) {
  aiSeed(); const day = n => new Date(Date.now() - n * 864e5).toISOString(), mk = (id, title, fd, n, ago, x) => books.push(Object.assign(blankBook(id), { title, kind: "ai", fandoms: [fd], status: "reading", pages: "90", chapters: Array.from({ length: n }, (_, i) => ({ id: id + i, title: "Chapter " + (i + 1), text: "The lamp was lit.", words: 900, at: day(ago + (n - 1 - i)) })), prompts: Array.from({ length: n }, (_, i) => ({ id: id + "p" + i, text: "Next: the weir in flood." })), created: Date.now() - (n + ago) * 864e5 }, x || {}));
  mk("guide-at1", "The Weir Keeper's Second Winter", "The Salt Court", 14, 0, { readPos: { f: .7, c: .7, at: Date.now() - 2.5 * 864e5 } }); mk("guide-at2", "Nine Lanterns, One Boat", "Glasshouse Nine", 6, 1); mk("guide-at3", "A Cartographer of Small Rooms", "Starfall", 31, 3, { favorite: true });
  settings.aiTab = "now"; await goTab("library"); await wait(300); settings.kindGroup = Object.assign({}, settings.kindGroup || {}, { ai: "fandom" }); setKindTab("ai"); groupBy = "fandom"; settings.gavPicsBy = { fandom: true }; renderLibrary(); await wait(700); fabOff();
  const t = need("#aiTop"), gv = need(".gavatars"), first = need(".aish", t); if (dev === "ph") $$(".aish", t).slice(2).forEach(x => { x.style.display = "none"; });
  /* on a phone what stands between the desk and the round fandoms is left out, so both are in one picture */
  if (dev === "ph") $$("#main *").forEach(x => { if (!x.contains(gv) && !t.contains(x) && !x.contains(t) && !gv.contains(x) && (t.compareDocumentPosition(x) & 4) && (gv.compareDocumentPosition(x) & 2)) x.style.display = "none"; }); await place(t, dev === "ph" ? 70 : 60); const g = k => need('[data-aitab="' + k + '"]', t);
  return { clip: box([t, gv], dev === "ph" ? 8 : 14), spots: { now: g("now"), sheaf: need(".aislip", first), box: need(".aidth", t), chat: need("[data-prside]", first), fav: g("fav"), hist: g("hist"), pin: g("pin"), circ: $$(".gavatar", gv)[0] } };
} };
/* the 🤖 AI stories tab of the Library: the Show: row with ❝ Paste a quote at its end, over the stories */
SHOTS["ai-aitab"] = { async at(dev) {
  aiSeed(); AIT.plus = true; settings.aiTab = ""; await goTab("library"); await wait(300); groupBy = "none"; setKindTab("ai"); await wait(700); window.scrollTo(0, 0); await wait(200); fabOff();
  const sw = need(".aisw"), tab = need('.kindtabs [data-kt="ai"]'), rows = $$("#main .row").filter(r => r.getClientRects().length).slice(0, dev === "ph" ? 1 : 2);
  return libMain(dev, [tab, sw, ...rows], { tab, show: need("[data-ktpr]", sw), stories: need('.aisw [data-kt="ai"]:not([data-ktpr])'), paste: need("[data-aiqpaste]", sw), writeups: $("[data-wuopen]", sw), row: rows[0] });
} };
/* ❝ Paste a quote: the window that asks which story when more than one holds the words */
SHOTS["ai-quotepaste"] = { async at(dev) {
  aiSeed(); await goTab("library"); await wait(300); groupBy = "none"; setKindTab("ai"); await wait(600); window.scrollTo(0, 0); await wait(200); fabOff();
  const text = "His count was one short of hers.";
  aiQuotePanel(text, aiQuoteFind(text), ""); await wait(500);
  const d = need("#aiqPanel");
  return { clip: ownClip(d, dev), spots: { which: $(".aiqlist", d), find: $("#aiqFind", d), words: $("#aiqText", d), close: $("#aiqX", d) } };
} };

/* ---- 🎬 a made-up film of a made-up book, as a card would keep it ----
   Put on the book only for the pictures below, so no other picture changes.
   The poster is drawn here; the services in Where to watch are invented;
   nothing is asked of TMDB (filmFetch refuses). */
const filmPoster = () => "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513" viewBox="0 0 342 513">' +
  '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16324f"/><stop offset=".62" stop-color="#2f6f8f"/><stop offset="1" stop-color="#e8b56a"/></linearGradient></defs>' +
  '<rect width="342" height="513" fill="url(#g)"/><circle cx="250" cy="120" r="46" fill="#f6e7c1" opacity=".9"/>' +
  '<path d="M0 400 Q85 360 171 392 T342 380 V513 H0Z" fill="#0f2235" opacity=".85"/>' +
  '<text x="171" y="455" font-family="Georgia,serif" font-size="34" fill="#fff" text-anchor="middle" letter-spacing="3">THE HOLLOW</text>' +
  '<text x="171" y="492" font-family="Georgia,serif" font-size="34" fill="#fff" text-anchor="middle" letter-spacing="3">TIDE</text></svg>');
const filmSeedOn = () => {
  const b = books.find(x => x.id === "guide-b9");
  b.screen = [{ id: "gf1", kind: "film", title: "The Hollow Tide", year: "2021", seen: false,
      info: { src: "tmdb", kind: "movie", id: "900001", url: "https://www.themoviedb.org/", t: "The Hollow Tide", yr: "2021", poster: filmPoster(),
        sum: "An invented summary of a film that was never made: a lighthouse keeper's daughter, a tide that stops coming in, and a town that has to decide what it owes the sea. Long enough to run over several lines.",
        yt: "invented", len: "1 h 58 min", net: "", gen: "Drama, Mystery", at: Date.now() } },
    { id: "gf2", kind: "series", title: "Tidewater", year: "2023", seen: true }];
  b.status = "want";
  settings.tmdbKey = "0123456789abcdef0123456789abcdef"; settings.tmdbRegion = "GB";
  try { filmFetch = async () => { throw new Error("no network in the pictures"); }; } catch (e) {}
  FILM.prov.set("tmdb:movie:900001", { at: Date.now(), r: { GB: { link: "", flatrate: [{ provider_name: "Streamline", logo_path: "" }],
    rent: [{ provider_name: "Picturebox", logo_path: "" }, { provider_name: "Reel Shop", logo_path: "" }] } } });
  return b;
};

/* a book's 🎬 On screen line: the films by name */
SHOTS["book-film"] = { async at(dev) {
  filmSeedOn();
  const pg = await bookAt("guide-b9");
  const screen = need("#screenOpen"), line = screen.closest(".vloan") || screen.parentElement, name = need(".filmname", line);
  await place(line, dev === "ph" ? 120 : 90);
  const m = pg.getBoundingClientRect(), r = box(line, 0), top = r.y - (dev === "ph" ? 70 : 56);
  return { clip: box({ x: m.left, y: top, w: m.width, h: r.y + r.h - top }, dev === "ph" ? 6 : 14), spots: { screen, name } };
} };

/* the card a film's name opens */
SHOTS["film-card"] = { async at(dev) {
  filmSeedOn();
  await bookAt("guide-b9");
  need(".vloan .filmname").click();
  const card = await until(() => { const c = $("#filmCard"); return c && c.querySelector(".filmwhere .filmprov") ? c : null; });
  if (!card) throw new Error("the film's card didn't open");
  card.scrollTop = 0; await wait(300);
  return { clip: box(card, dev === "ph" ? 4 : 8), spots: { post: need(".filmpost", card), play: need('[data-fc="play"]', card), where: need(".filmwhere", card), seen: need('[data-scst="watched"]', card) } };
} };

/* 🎬 Read before you watch, with its switch: Still to watch · Everything on screen */
SHOTS["lib-screen"] = { async at(dev) {
  filmSeedOn();
  const b2 = books.find(x => x.id === "guide-b3");
  b2.screen = [{ id: "gf3", kind: "series", title: "The Orchard Cipher", year: "2019", seen: true }];
  settings.screenAll = true;
  libSetFilter("screen");
  await goTab("library"); window.scrollTo(0, 0); await wait(800);
  const which = need(".scwhich"), still = need('[data-scall="0"]', which), every = need('[data-scall="1"]', which);
  const row = need(".scfilms").closest(".row") || need(".scfilms");
  const name = need(".scfilms .filmname");
  await place(which, 20);
  return { clip: box([which, row], dev === "ph" ? 6 : 12), spots: { still, every, name } };
} };

/* ---- 📚 the Library, the pages it never had ----
   More invented books, films, fics and songs, put on only for these pictures. */
const at_ = id => books.find(b => b.id === id);
const libMain = (dev, els, spots, pad) => {
  const m = need("#main").getBoundingClientRect(), r = box(els.filter(e => e && e.getClientRects().length), 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, stuckFoot() - r.y - 2) }, pad == null ? (dev === "ph" ? 6 : 14) : pad, { top: 3, bottom: dev === "ph" ? 6 : 9 }), spots };
};
const drvHold = (b, name, size) => { b.driveFile = { id: "gfz" + b.id, name: name || `${b.author} - ${b.title}.epub`, size: size || 640000, mime: "application/epub+zip" }; };
/* a Want to read long enough for the shop's rows */
const shopSeed = () => {
  signedIn(); driveStandIn(); CFG.googleClientId = "guide.apps.googleusercontent.com";
  [["The Ferry Almanac", "Corin Sallow", ["Travel"], 176, ["islands", "weather"]], ["Small Weather", "Ada Brennagh", ["Literary fiction"], 148, ["weather", "quiet"]],
    ["The Clockmaker's Orchard", "Tobias Rennick", ["Mystery"], 188, ["orchards", "quiet"]], ["Nine Lamps", "Hollis Graye", ["Science fiction"], 164, ["islands", "lamps"]],
    ["The Paper Harbour", "Ines Kowalczyk", ["Romance"], 192, ["harbours", "quiet"]], ["A Coat for the Moon", "Lio Marchetti", ["Poetry"], 96, ["weather", "lamps"]],
    ["Saltwater Letters", "Mira Vantwell", ["Fantasy"], 182, ["harbours", "islands"]], ["The Long Quiet", "Pell Ashby", ["Horror"], 199, ["quiet", "lamps"]]].forEach(([title, author, gs, pages, kw], i) => {
    const b = Object.assign(blankBook("guide-w" + i), { title, author, genres: gs, pages, keywords: kw, status: "want", setIn: [["Norway", "Iceland", "Lisbon, Portugal"][i % 3]],
      summary: "An invented blurb for a book that does not exist: a harbour town, a lamp that will not stay lit, and somebody who comes back after nine winters to find out why.",
      created: Date.now() - (20 + i) * 864e5, modified: Date.now() - (20 + i) * 864e5 });
    drvHold(b); books.push(b); });
  ["guide-b2", "guide-b4", "guide-b6"].forEach(id => { at_(id).prio = true; });
  bumped(); settings.wantShopPin = "short"; delete settings.wantShopOff;
};
const shopAt = async dev => {
  shopSeed(); await goTo("lib:shop"); await wait(900); fabOff();
  const e = $('.wtrsec[data-wtrk="short"]');
  if (!e) throw new Error("the shop has no row of short books: " + $$(".wtrsec").map(x => x.dataset.wtrk) + "; want " + books.filter(b => statusOf(b) === "want").length + "; files " + books.filter(b => b.driveFile).map(b => b.id + ":" + b.pages) + "; all " + WTR_ALL + "; " + statusFilter + " " + wtrOn());
  return e;
};
/* 🛍 Want to read as a shop: its first rows, one cover's card open */
SHOTS["lib-shop"] = { async at(dev) {
  const sec = await shopAt(dev), g = need('.gcard[data-open="guide-w2"]', sec);
  if (dev === "ph") { sec.querySelector(".wtrrow").scrollLeft = 0; }
  const cover = $(".gcard", sec); cover.click(); await wait(500);
  const top = need(".wtrtop"), card = need(".wtrcard", sec);
  if (dev === "ph") await place(top, 12); else { window.scrollTo(0, 0); await wait(300); }
  const nx = sec.nextElementSibling;
  return libMain(dev, [top, sec, card, dev === "ph" ? null : nx], { plain: $("[data-wtroff]", top), row: $(".wtrhead b", sec), pin: $("[data-wtrpin]", sec), cover,
    read: $('[data-wtrdo="read"]', card), next: $('[data-wtrdo="next"]', card), go: $('[data-wtrdo="go"]', card), move: $('[data-wtrmove="1"]', sec) });
} };
/* 👀 A taste: the first page open in a cover's card (put there; nothing is fetched) */
SHOTS["lib-taste"] = { async at(dev) {
  const sec = await shopAt(dev), cover = $(".gcard", sec), b = at_(cover.dataset.open);
  WTR_TASTE.set(b.driveFile.id, { html: "<h3>One</h3><p>The ferry came in on a Tuesday, which nobody had asked it to. Wren stood at the end of the pier with the lamp unlit in her hand and watched it turn, very slowly, as if it were looking for somewhere else to be.</p><p>There were three people on the deck. She knew two of them. The third was carrying a chair.</p>", bytes: 91000, asks: 4, size: b.driveFile.size });
  cover.click(); await wait(400);
  const card = need(".wtrcard", sec);
  need('[data-wtrdo="taste"]', card).click(); await until(() => $(".wtrpage", card)); await wait(300);
  if (dev === "ph") await place(sec, 12); else { window.scrollTo(0, 0); await wait(300); }
  return libMain(dev, [sec, card], { cover, said: $(".wtrcardt .hint", card), keep: $('[data-wtrdo="read"]', card), back: $('[data-wtrdo="tback"]', card) });
} };
/* …and the card before it, with 👀 A taste on it */
SHOTS["lib-shopcard"] = { async at(dev) {
  const sec = await shopAt(dev), cover = $(".gcard", sec); cover.click(); await wait(400);
  const card = need(".wtrcard", sec); if (dev === "ph") await place(sec, 12); else { window.scrollTo(0, 0); await wait(300); }
  return libMain(dev, [sec, card], { cover, taste: need('[data-wtrdo="taste"]', card) });
} };
/* 🎲 Choose for me open, with 🎯 Fills something */
SHOTS["lib-choose"] = { async at(dev) {
  CF.tab = "more"; settings.libBench = true; await goTab("library"); window.scrollTo(0, 0); await wait(700); fabOff();
  const tog = need("#benchTog"), fills = need("[data-fillsopen]"), row = fills.closest(".pills");
  return libMain(dev, [tog, row], { tools: tog, fills, again: $("[data-fillagain]"), wait: $("[data-waitopen]") });
} };
/* 🎯 Would fill something: Search's list with a chip a goal */
SHOTS["lib-fills"] = { async at(dev) {
  await goTab("library"); await wait(300); showPick("fills:all"); await wait(1200); fabOff();
  const chips = need(".fillchips"), rows = $$("#main .row").slice(0, dev === "ph" ? 2 : 3);
  await place(chips, dev === "ph" ? 12 : 14);
  return libMain(dev, [chips, ...rows], { goal: $("[data-fillgoal]", chips), sign: $(".bst.fills", rows[0]) });
} };
/* ⭐ Hardcover's readers' stars: two rows, and the two sorts */
const starSeed = () => {
  const now = Date.now(); hcStars = {};
  [["guide-b2", 4.3, 812, 2140], ["guide-b4", 4.1, 356, 1270], ["guide-b6", 3.8, 1490, 5210], ["guide-b11", 3.6, 44, 190]].forEach(([id, r, n, u]) => { hcStars[id + "|"] = [now, r, n, u, ""]; });
};
SHOTS["lib-stars"] = { async at(dev) {
  starSeed(); settings.libTools = true; settings.libFilt = dev === "ph"; sortBy = "readers"; sortRev = false;
  await goTab("library"); window.scrollTo(0, 0); await wait(700); fabOff();
  const s = need('[data-sort="readers"]'), m = need('[data-sort="mostread"]');
  if (dev === "ph") await place($("[data-sort]"), 20);
  return libMain(dev, $$("[data-sort]"), { sort: s, most: m });
} };
/* one Library row, whatever is on it */
const rowShot = async (dev, id, spots, n) => {
  await goTab("library"); window.scrollTo(0, 0); await wait(600); fabOff();
  const row = need(`.row[data-open="${id}"]`), rows = [row]; let x = row;
  for (let i = 1; i < (n || 1); i++) { x = x.nextElementSibling; while (x && !x.classList.contains("row")) x = x.nextElementSibling; if (x) rows.push(x); }
  await place(row, dev === "ph" ? 40 : 110);
  const out = {}; for (const k in spots) out[k] = $(spots[k], row) || $(spots[k]);
  return { clip: box(rows, dev === "ph" ? 6 : 12, { top: 22 }), spots: out };
};
SHOTS["lib-starrow"] = { async at(dev) { starSeed(); return rowShot(dev, "guide-b2", { star: ".bst.hcrs" }); } };
/* 🏆 a prize on a row, and Search's 🏆 Prizes */
const prizeSeed = () => {
  at_("guide-b2").prizes = [{ name: "The Lamplighters' Prize for Fiction", year: "2019", won: true }, { name: "The Saltmarsh Award", year: "2020", won: false }];
  at_("guide-b4").prizes = [{ name: "The Saltmarsh Award", year: "2021", won: false }];
  at_("guide-b9").prizes = [{ name: "The Saltmarsh Award", year: "2018", won: true }];
  at_("guide-b5").prizes = [{ name: "The Quiet House Medal", year: "2016", won: true }];
  bumped();
};
SHOTS["lib-prize"] = { async at(dev) {
  prizeSeed();
  return rowShot(dev, "guide-b2", { prize: ".bst.prize" });
} };
SHOTS["lib-prizes"] = { async at(dev) {
  prizeSeed(); settings.libFilt = true; settings.libFiltTab = "narrow"; LF = { door: "prz", doorQ: "", doorMore: 0 };
  await goTab("library"); window.scrollTo(0, 0); await wait(900); fabOff();
  const sec = await until(() => $("#libFacets [data-prz]") && $("#libFacets"));
  if (!sec) throw new Error("Prizes did not draw under Narrow");
  await place(sec, dev === "ph" ? 90 : 120);
  return { clip: box(sec, dev === "ph" ? 8 : 12, { top: 3 }), spots: { any: $('[data-prz=""]', sec), prz: $$("[data-prz]", sec)[1] } };
} };
/* ▤ Table, two rows ticked; a phone, which has none, shows ☑ Select books' sheet, its own way to change many */
SHOTS["lib-table"] = { async at(dev) {
  if (dev === "ph") {
    await goTab("library"); window.scrollTo(0, 0); await wait(600); fabOff();
    need("#selTog").click(); await wait(500);
    $$('.row[data-open^="guide-b"]').slice(0, 2).forEach(r => r.click()); await wait(400);
    need("#selBarGo").click(); await wait(600);
    const sh = need("#selSheet"), g = $("#selGen", sh), r = sh.getBoundingClientRect(), u = $("#selUp", sh).getBoundingClientRect();
    return { clip: box({ x: r.left, y: r.top, w: r.width, h: u.bottom + 10 - r.top }, 0), spots: { sel: g } };
  }
  ctySeed();
  [["guide-b0", ["harbours", "lamps"]], ["guide-b1", ["letters"]], ["guide-b2", ["harbours", "quiet"]], ["guide-b3", ["orchards"]], ["guide-b4", ["roads", "deserts"]]].forEach(([id, k]) => { at_(id).keywords = k; });
  at_("guide-b3").pages = ""; bumped(); WT_TICK.clear(); WT_TICK.add("guide-b3|"); WT_TICK.add("guide-b4|");
  await goTo("lib:table"); await wait(900); fabOff();
  /* the second table, of the books not being read, under its own bar */
  const bar = $$(".wtbar").pop(), wrap = $$(".wtwrap").pop(), rows = $$("tbody tr", wrap).slice(0, 5);
  await place(bar, 90);
  return libMain(dev, [bar, $("thead", wrap), ...rows], { ticks: $('[data-wtall="genres"]', bar), cell: $('[data-wtf="pages"]', rows[0]), words: $('[data-wtpick="genres"]', rows[1]), cover: $(".wtcv", rows[4]) });
} };
/* ---- 📺 films and series: invented, their details kept as a lookup would keep them ---- */
const posterOf = (l1, l2, a, b, c) => "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513" viewBox="0 0 342 513"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".65" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs><rect width="342" height="513" fill="url(#g)"/><circle cx="96" cy="130" r="52" fill="#fdf3d0" opacity=".85"/><path d="M0 410 Q110 350 210 396 T342 372 V513 H0Z" fill="#0b1522" opacity=".8"/><text x="171" y="452" font-family="Georgia,serif" font-size="34" fill="#fff" text-anchor="middle" letter-spacing="2">${l1}</text><text x="171" y="490" font-family="Georgia,serif" font-size="34" fill="#fff" text-anchor="middle" letter-spacing="2">${l2}</text></svg>`);
const day_ = n => { const d = new Date(Date.now() + n * 864e5); return d.toISOString().slice(0, 10); };
const oscSeed = () => {
  signedIn(); settings.tmdbKey = "0123456789abcdef0123456789abcdef"; settings.tmdbRegion = "GB";
  try { filmFetch = async () => { throw new Error("no network in the pictures"); }; } catch (e) {}
  const info = (id, kind, t, yr, p, x) => Object.assign({ src: "tmdb", kind, id, url: "https://www.themoviedb.org/", t, yr, poster: p, sum: "An invented summary of something never made: a harbour town, a lamp that will not stay lit, and the one person who knows why and has stopped saying.", yt: "invented", len: "", net: "", gen: "Drama", at: Date.now() }, x || {});
  at_("guide-b0").screen = [{ id: "gsl", kind: "series", title: "The Lantern Keeper", year: "2023", stage: "watching", seen: false, ep: "tvmaze:900010", info: info("900010", "tv", "The Lantern Keeper", "2023", posterOf("THE LANTERN", "KEEPER", "#2b1a4d", "#7b4a86", "#f0b46a"), { net: "Streamline", len: "2 seasons" }) }];
  at_("guide-b1").screen = [{ id: "gsm", kind: "film", title: "Salt and Meridian", year: "2021", stage: "watched", seen: true, mark: 8.5, note: "Better at sea than on land.", info: info("900011", "movie", "Salt and Meridian", "2021", posterOf("SALT AND", "MERIDIAN", "#0f3b4c", "#3c8a94", "#e9d8a6"), { len: "2 h 4 min" }) }];
  at_("guide-b9").screen = [{ id: "gf1", kind: "film", title: "The Hollow Tide", year: "2021", seen: false, info: info("900001", "movie", "The Hollow Tide", "2021", filmPoster(), { len: "1 h 58 min" }) }];
  at_("guide-b5").screen = [{ id: "gsw", kind: "series", title: "Willow, Winter", year: "2022", seen: false, info: info("900012", "tv", "Willow, Winter", "2022", posterOf("WILLOW,", "WINTER", "#31505e", "#8fb3bf", "#f4f1e8"), { net: "Picturebox" }) }];
  scrOwn = [{ id: "gown", kind: "series", title: "Nine Ferries", year: "2024", stage: "plan", seen: false, mod: 1, ep: "tvmaze:900013", info: info("900013", "tv", "Nine Ferries", "2024", posterOf("NINE", "FERRIES", "#123a5a", "#4f86b5", "#f7d9a0")) }];
  const eps = (n, from, gap) => Array.from({ length: n }, (_, i) => day_(from + i * gap));
  EPC = { "tvmaze:900010": { at: Date.now(), end: false, s: { 1: eps(8, -420, 7), 2: eps(8, -30, 7) } }, "tvmaze:900013": { at: Date.now(), end: false, s: { 1: eps(6, 12, 7) } } };
  tvEps = { "tvmaze:900010": [1, { 1: [1, 2, 3, 4, 5, 6, 7, 8], 2: [1, 2, 3, 4] }] };
  for (const k of ["900010", "900011", "900001", "900012", "900013"]) ["movie", "tv"].forEach(t => FILM.prov.set("tmdb:" + t + ":" + k, { at: Date.now(), r: { GB: { link: "", flatrate: [{ provider_name: "Streamline", logo_path: "" }], rent: [] } } }));
  FYC = { t: {}, claude: null }; settings.fyNo = [];
  settings.oscShow = "all"; settings.oscOf = "all"; settings.oscStage = ""; settings.oscSort = "new";
  settings.oscLook = Date.now() - 5 * 864e5; OSC.lastDraw = 0; bumped();
};
const oscAt = async () => { oscSeed(); await goTo("lib:screen"); await wait(1000); fabOff(); return need("#oscShelf"); };
/* 📺 On screen: the tab, its switches */
SHOTS["lib-osc"] = { async at(dev) {
  const sh = await oscAt(), tab = need('.kindtabs [data-kt="screen"]'), st = need("#oscStRow");
  return libMain(dev, [tab, st], { tab, which: need('[data-oscof="book"]', sh), show: need('[data-oscshow="series"]', sh), own: need("[data-scadd]", sh), stages: need('[data-oscst="watching"]', st), sort: need("[data-oscsort]", st) });
} };
/* one card there: a film watched, with its mark and a thought */
const oscCard = (sh, t) => $$(".osccard", sh).find(c => $(".oscname", c).textContent.trim() === t);
SHOTS["lib-osccard"] = { async at(dev) {
  const sh = await oscAt(), c = oscCard(sh, "Salt and Meridian"); await place(c, dev === "ph" ? 20 : 16);
  return libMain(dev, [need(".oscthumb", c), need(".oscname", c), need(".scyours", c)], { stage: need('[data-scst="watched"]', c), mark: need(".scstars", c), note: need(".scnotet", c) });
} };
/* 🆕 Out since you last looked, and a series' ✓ next one */
SHOTS["lib-eps"] = { async at(dev) {
  const sh = await oscAt(), nw = need("#oscNew", sh), row = need(".nextser", nw);
  await place(nw, dev === "ph" ? 20 : 16);
  return libMain(dev, [nw], { newrow: $("b", nw), watched: need("[data-epnext]", nw) });
} };
SHOTS["lib-epcard"] = { async at(dev) {
  const sh = await oscAt(), c = oscCard(sh, "The Lantern Keeper"), nx = need("[data-epnext]", c), ref = nx.dataset.epnext;
  filmCard(ref); const card = await until(() => $("#filmCard .epgrid") && $("#filmCard")); await wait(400);
  const g = need(".epgrid", card), next = need("[data-epnext]", card);
  g.scrollIntoView({ block: "end" }); await wait(300);
  const r = card.getBoundingClientRect(), b = box([need(".scyours", card), next, g], 0);
  return { clip: box({ x: r.left + 2, y: b.y - 8, w: r.width - 4, h: b.h + 10 }, 0), spots: { next, ep: need('[data-epse="2"][data-epn="5"]', g), all: need('[data-epse="2"][data-epn="all"]', g) } };
} };
/* 📋 Write-ups from Claude on the 🤖 AI stories tab: the card with a block read */
SHOTS["lib-writeups"] = { async at(dev) {
  const mk = (id, title, model) => Object.assign(blankBook(id), { title, kind: "ai", model, status: "finished", chapters: [{ id: id + "c0", title: "Chapter 1", text: "The lamp went out again. ".repeat(40), words: 200, at: "" }], created: Date.now() - 5 * 864e5, modified: Date.now() - 5 * 864e5 });
  if (!books.some(b => b.id === "guide-ai0")) books.push(mk("guide-ai0", "The Lantern Keeper, Retold", "Opus"), mk("guide-ai1", "Salt and Meridian: The Strait", "Opus"));
  WU.open = true; WU.said = "";
  WU.text = "The Lantern Keeper, Retold\nBlurb: Ilse Marrow keeps a lamp that will not stay lit, in a town that has stopped asking why.\nWhat sets it apart: Nobody leaves. The weather is the villain.\nCover: A green-black sea at night, one lit window in a squat stone tower.\n\nSalt and Meridian: The Strait\nBlurb: A navigator who cannot swim crosses the strait that swallowed her father.\nWhat sets it apart: Told in bearings and tide tables.\nCover: Pale chart paper, a single red bearing line.";
  await goTo("lib:writeups"); await wait(900); WU.rows = wuMatch(wuParse(WU.text)); renderLibrary(); await wait(600); fabOff();
  const card = need("#wuCard"); await (dev === "ph" ? place(card, 20) : place(need("[data-wuopen]"), 8));
  return libMain(dev, [need("[data-wuopen]"), card], { btn: need("[data-wuopen]"), box: need("#wuText"), list: need(".wurows"), file: need("#wuCard [data-wufile]") });
} };

/* ✨ For you */
SHOTS["lib-fy"] = { async at(dev) {
  oscSeed(); at_("guide-b9").rating = 8;
  FYC.claude = { at: Date.now(), l: [{ kind: "film", title: "The Lamp Road", year: "2027", rel: day_(60), why: "Slow and full of weather, as Willow, Winter is.", src: "claude" }] };
  await goTo("lib:screen"); await wait(1000); fabOff();
  const fy = need("#oscFy"); await place(fy, dev === "ph" ? 20 : 16);
  return libMain(dev, [fy], { fy: $("b", fy), claude: need("[data-fyclaude]", fy), plan: need('[data-scst="plan"]', fy), no: need("[data-fyno]", fy), tell: $("[data-fyadd]", fy) });
} };
/* ---- ✍️ fics and 🌍 worlds, every name invented ---- */
const ficSeed = () => {
  settings.fics = true; settings.rowSum = 0;
  [["Nine Candles", "orrery_of_salt", "The Salt Court", "finished", "love"], ["What the Tide Kept", "lanternmoth", "The Salt Court", "finished", "fine"], ["A Map of Your Hands", "quietharbour", "The Salt Court", "finished", ""],
    ["Second Winter", "orrery_of_salt", "Glasshouse Nine", "finished", ""], ["Every Door But One", "paperferry", "Glasshouse Nine", "want", ""]].forEach(([title, author, f, status, v], i) => books.push(Object.assign(blankBook("guide-f" + i), {
    title, author, kind: "fanfic", status, fandoms: [f], ships: ["Ren Aster/Tam Ilves"], characters: ["Ren Aster", "Tam Ilves", "The Harbourmaster"], keywords: ["slow burn", "letters", "found family"], pages: 60 + i * 34,
    summary: "The war is over and nobody told the lighthouse. Ren rows out to say so, with nine candles and a letter that was meant for somebody else.",
    ...(v ? { ficAns: { v, d: todayStr() }, favorite: v === "love" } : {}), dateFinished: status === "finished" ? dayBackOf(30 + i * 40) : "",
    readings: status === "finished" ? [{ id: "grf" + i, start: dayBackOf(34 + i * 40), end: dayBackOf(30 + i * 40) }] : [], created: Date.now() - (30 + i) * 864e5, modified: Date.now() - (30 + i) * 864e5 })));
};
/* 🕵 Solve it yourself: Today's card, and the list of likely ones */
const solveSeed = (on) => books.unshift(...[["Ninety Curious Puzzles", "Edith Marl", "want"], ["Ten-Minute Mysteries for a Rainy Evening", "Lio Marchetti", "reading"], ["The Second Box of Number Puzzles", "Edith Marl", "want"], ["Solve It Yourself: The Harbour Cases", "Corin Sallow", "finished"], ["Mini-Mysteries by Lamplight", "Pell Ashby", "finished"]]
  .map(([title, author, status], i) => Object.assign(blankBook("guide-sv" + i), { title, author, status, pages: 180, genres: ["Mystery"], ...(on ? { solve: true } : {}), created: Date.now() - (60 + i) * 864e5, modified: Date.now() - (60 + i) * 864e5 })));
SHOTS["today-solve"] = { async at(dev) {
  solveSeed(true); await goTab("overview"); await wait(600); todayTabSet("corner"); await wait(700); fabOff();
  const s = need("#secSolve"); await place(s, dev === "ph" ? 70 : 20);
  return { clip: box([s], dev === "ph" ? 6 : 14), spots: { card: $(".solvebk", s), lib: $("[data-solvelib]", s), more: $("[data-solvelist]", s) } };
} };
SHOTS["today-solvelist"] = { async at(dev) {
  solveSeed(false); await goTab("overview"); await wait(600); fabOff(); solveOpen(); await wait(400);
  const d = need("#solvePanel"); $$("[data-sot]", d).slice(0, 3).forEach(c => c.click()); await wait(200);
  return { clip: box([d], 8), spots: { tick: $("[data-sot]", d), put: $("[data-soput]", d) } };
} };
/* a fic has just come in, and its note asks when it was read */
SHOTS["fic-when"] = { async at(dev) {
  ficSeed(); books.push(Object.assign(blankBook("guide-fw"), { title: "The Ninth Lantern", author: "paperferry", kind: "fanfic", status: "finished", fandoms: ["Glasshouse Nine"], pages: 64, ficCh: "8/8" }));
  await goTab("library"); await wait(300); setKindTab("fanfic"); await wait(500); window.scrollTo(0, 0); fabOff();
  ficWhAsk(["guide-fw"]); await wait(400);
  const w = need("#ficWhNote");
  return { clip: box([w], 10), spots: { when: $('[data-ficwh="today"]', w), open: $("[data-ficwgo]", w) } };
} };
SHOTS["lib-fics"] = { async at(dev) {
  ficSeed(); settings.ficBasket = true; settings.goodOldDone = true; await goTab("library"); await wait(300); setKindTab("fanfic"); groupBy = "none"; renderLibrary(); await wait(800); window.scrollTo(0, 0); fabOff();
  if (dev === "ph") $$("#ficBasket .goodbar, #ficBasket .hrow2:has([data-ficdrive]), #ficBasket .libline").forEach(x => { x.style.display = "none"; });
  const tab = need('.kindtabs [data-kt="fanfic"]'), deck = $("[data-fdkopen]"), rows = $$(".row").filter(r => $(".ficans", r)).slice(0, dev === "ph" ? 1 : 2), a = need(".ficans", rows[0]);
  const els = [tab, deck, ...(dev === "ph" ? [$(".rtitle", rows[0]), a, $(".ficline", rows[0])] : rows)];
  return libMain(dev, els, { tab, deck, heart: a });
} };
/* 👍 Good: the two pills, the button for many, and a fic marked */
SHOTS["lib-good"] = { async at(dev) {
  ficSeed(); delete settings.goodOldDone; settings.ficBasket = true; const fics = books.filter(b => kindOf(b) === "fanfic"); fics.forEach((b, i) => { b.created = GOOD_FROM - 864e5 * (i + 1); });
  await goTab("library"); await wait(300); setKindTab("fanfic"); groupBy = "none"; statusFilter = "all"; renderLibrary(); await wait(400);
  const first = books.find(b => b.id === need(".row").dataset.open); first.good = "2026-12-19"; renderLibrary(); await wait(600); window.scrollTo(0, 0); fabOff();
  const bar = need(".goodbar"), rows = $$(".row").filter(r => $(".ficab.gd", r)).slice(0, dev === "ph" ? 1 : 2), t = need(".ficab.gd", rows[0]);
  await place(bar, dev === "ph" ? 20 : 30);
  return { clip: box(dev === "ph" ? [bar, $(".rtitle", rows[0]), t] : [bar, ...rows], dev === "ph" ? 6 : 14), spots: { thumb: t, good: need('[data-goodsf="good"]'), not: need('[data-goodsf="nogood"]'), all: need("[data-goodall]") } };
} };
/* the Fics tab as it opens: a pile a fandom, a ribbon where one is being read, and the basket */
SHOTS["lib-ficpiles"] = { async at(dev) {
  ficSeed(); settings.ficBasket = false; settings.goodOldDone = true; settings.pileBy = { "fic|fandom": true };
  [["The Bell Under the Ice", "lanternmoth", "Tidewater", 9], ["Low Water", "paperferry", "Tidewater", 11], ["Six Letters Unsent", "quietharbour", "The Salt Court", 13], ["The Long Watch", "orrery_of_salt", "Glasshouse Nine", 15]].forEach(([title, author, f, d], i) =>
    books.push(Object.assign(blankBook("guide-fp" + i), { title, author, kind: "fanfic", status: i ? "want" : "reading", fandoms: [f], pages: 120 + i * 20, progress: i ? 0 : 48, readings: i ? [] : [{ id: "gfp", start: dayBackOf(3), end: "", open: true }], created: Date.now() - d * 864e5, modified: Date.now() - d * 864e5 })));
  await goTab("library"); await wait(300); setKindTab("fanfic"); groupBy = "fandom"; renderLibrary(); await wait(900); window.scrollTo(0, 0); fabOff();
  const bar = need(".ficbar"), piles = $$("#main [data-pile]"), rib = need(".pilerib");
  return libMain(dev, [need('.kindtabs [data-kt="fanfic"]'), bar, ...piles.slice(0, dev === "ph" ? 2 : 3)], { pile: need(".pilen", piles[1]), pic: need(".pilepic", piles[1].parentElement), rib, long: need('[data-pileway="0"]', bar), bask: need("[data-ficbask]", bar) });
} };
SHOTS["lib-deck"] = { async at(dev) {
  ficSeed(); await goTab("library"); await wait(300); setKindTab("fanfic"); await wait(500); fabOff();
  ficDeckOpen(); await wait(500);
  /* a shorter screen, so the card is not mostly empty */
  const w = need("#ficDeck"); w.style.bottom = "auto"; w.style.height = (dev === "ph" ? 620 : 520) + "px"; await wait(300);
  const d = need("#ficDeck .fdk");
  return { clip: dev === "ph" ? box(w, 0) : box(d, 10), spots: { fandom: need(".fdkf", d), ans: need('[data-fdkans="love"]', d), skip: need("[data-fdkskip]", d) } };
} };
const worldSeed = () => {
  ficSeed(); musicSeed();
  const w = (id, name, o) => { wldMap[id] = Object.assign({ name, fandoms: [], books: [], songs: [], screen: [], at: 1 }, o); };
  wldMap = {}; wldIdx = { n: -1, t: 0, m: null }; wldOpen = ""; wldEdit = ""; wldPicOpen = false; wldShuf = {};
  w("gw1", "The Lantern Realm", { books: ["guide-b0", "guide-b6", "guide-b2", "guide-b7"], songs: ["gs5", "gs0", "gs3"], screen: ["The Lantern Keeper (2023)"] });
  w("gw2", "The Salt Court", { fandoms: ["The Salt Court", "Glasshouse Nine"], books: ["guide-b1"], songs: ["gs7", "gs1"], screen: ["Salt and Meridian (2021)"] });
  w("gw3", "Tidewater", { books: ["guide-b9", "guide-b4"], songs: ["gs1"] });
};
SHOTS["lib-worlds"] = { async at(dev) {
  worldSeed(); await goTo("lib:worlds"); await wait(900); window.scrollTo(0, 0); fabOff();
  const sh = need("#wldShelf"), tab = need('.kindtabs [data-kt="worlds"]'), card = need("[data-wldgo]", sh), load = need(".wldload", sh);
  return libMain(dev, [tab, sh], { tab, card, small: $(".wldsmall summary", sh), load });
} };
SHOTS["lib-world"] = { async at(dev) {
  worldSeed(); if (dev === "ph") wldMap.gw2.books = [];   /* a phone's page reaches its fics sooner */
  wldOpen = "gw2"; await goTo("lib:worlds"); await wait(900); wldShuf.gw2 = { k: "fic", id: "guide-f0" }; wldDraw(); await wait(500); fabOff();
  const pg = need(".wldpage"); await place(pg, 14);
  const fics = $$(".row", pg).filter(r => $(".ficans", r));
  return libMain(dev, [need(".wldhead", pg), fics[0]], { shuffle: need(".wldshufbtn", pg), pick: $(".wldshuf", pg), fd: $$("[data-wldfd]", pg)[1], back: need("[data-wldback]", pg) });
} };
SHOTS["lib-worldch"] = { async at(dev) {
  worldSeed(); wldMap.gw4 = { name: "Harbour Lights", fandoms: [], books: dev === "ph" ? [] : ["guide-b2"], songs: dev === "ph" ? ["gs0"] : ["gs0", "gs1"], screen: [], at: 1 };
  wldOpen = "gw4"; wldPicOpen = true; await goTo("lib:worlds"); await wait(900); fabOff();
  const pg = need(".wldpage"); if (dev === "ph") { const e = $("[data-songpick]", pg); if (e) e.parentNode.remove(); } await place(pg, 14);
  return libMain(dev, [pg], { ren: need("[data-wldren]", pg), pic: need("[data-wldpictog]", pg), songx: need("[data-wldsongx]", pg), join: need("[data-wldjoin]", pg) });
} };
/* 📋 Check a list: a pasted list of eight, with every answer there is */
SHOTS["lib-check"] = { async at(dev) {
  importQueue.length = 0; importQueue.push({ id: "gq1", title: "Moth and Lantern", author: "Ines Kowalczyk", status: "want" });
  haveDriveList = () => ({ id: "gdf0", at: Date.now() - 36e5, dirs: [], files: [{ id: "gfc1", name: "Oskar Dellamere - The Glass Orchard.epub", size: 512000, p: "" }] }); haveFolds = null;
  await goTab("library"); await wait(500); fabOff();
  const pc = dev !== "ph";
  hvlOpen([pc && "The Lantern Keeper by Mira Vantwell", pc && "Ada Brennagh \u2014 Willow, Winter", "Lamps at Low Tide", pc ? "The Hollow Tide Vol. 2 by Hollis Graye" : "The Hollow Tide Vol. 2", "Moth and Lantern", pc ? "The Glass Orchard, Oskar Dellamere" : "The Glass Orchard", pc && "Six Winters North by Ada Brennagh", "The Salt Ledger"].filter(Boolean).join("\n"));
  await wait(500);
  if (dev === "ph") { const w = need("#hvlPanel"); w.scrollTop = w.scrollHeight; await wait(200); }   /* the answers and the buttons, not the pills */
  const p = need("#hvlPanel"), row = k => $(".hvl-" + k, p);
  return { clip: box(p, dev === "ph" ? 4 : 8), spots: { shelf: $$(".hvl-shelf", p).find(r => / in Tales/.test(r.textContent)), maybe: $$(".hvlrow", p).find(r => /maybe/.test(r.textContent)), imp: row("imp"), drive: row("drive"), none: row("none"),
    pills: $('[data-hvlk="shelf"]', p), add: $("[data-hvladd]", p), copy: $("[data-hvlcopy]", p), edit: $("[data-hvledit]", p) } };
} };
/* ---- end of the Library's new pages ---- */

/* ---- 🖼 the shelf at rest: the computer's wall, with invented covers drawn as posters are; on a phone's page the same wall, small ---- */
SHOTS["lib-rest"] = { async at(dev) {
  const P = [["#0f3a45", "#2f7d7a", "#f0d9a0"], ["#3a1f3d", "#8a3f5c", "#f3c9a5"], ["#1e2a4a", "#4b6ea8", "#e9e4cf"], ["#4a2a17", "#b5672f", "#f6dfa6"], ["#17352a", "#4b8a5e", "#eee2b4"], ["#2b2340", "#6a56a0", "#f0c2d0"]];
  let i = 0;
  for (const b of books) {
    const w = String(b.title).split(" "), m = Math.ceil(w.length / 2), p = P[i++ % P.length];
    await dbPut("covers", { id: b.id, data: posterOf(w.slice(0, m).join(" "), w.slice(m).join(" "), p[0], p[1], p[2]) });
  }
  const b = books.find(x => x.quotes && x.quotes.length) || books[0];
  if (!(b.quotes || []).length) b.quotes = ["The harbour kept its lamps lit for anyone who was late."];
  await goTab("library"); await wait(500);
  const keepQ = restSay; restSay = () => {};
  await restStart(true); restSay = keepQ;
  const R = REST; $(".rshint", R.el).remove(); clearInterval(R.swap);
  R.qs = [{ text: "The harbour kept its lamps lit for anyone who was late.", x: { b, i: 0 } }]; restSay(R); await wait(500);
  const f = need(".rsq"), W = Math.min(innerWidth, 1500), H = dev === "ph" ? Math.round(W * .8) : Math.round(W * .56);
  if (dev === "ph") { f.style.maxWidth = "78vw"; f.style.padding = "16px 20px"; $("blockquote", f).style.fontSize = "19px"; $("figcaption", f).style.fontSize = "12px"; }
  f.style.left = Math.round((W - f.offsetWidth) * .62) + "px"; f.style.top = Math.round((H - f.offsetHeight) * .5) + "px"; await wait(300);
  const col = $$(".rscol")[0], first = $$(".rst", col).find(t => { const r = t.getBoundingClientRect(); return r.top > -20; });
  return { clip: { x: 0, y: 0, w: W, h: H }, spots: { wall: first, quote: f } };
} };
SHOTS["lib-restset"] = { async at(dev) {
  /* a browser with no window has no mouse to hover with, and the card asks */
  if (dev === "pc") { const mm = window.matchMedia.bind(window); window.matchMedia = q => /hover: ?hover/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q); }
  await setGoTo("colours", "#setRest"); await wait(600); fabOff();
  await until(() => !$(".golit"), 5000);
  const s = need("#setRest"); need("#mnpBox").style.position = "static"; await placeUnder(s, 14);
  return { clip: box(s, dev === "ph" ? 6 : 14), spots: { mins: $('[data-rest="5"]'), now: $("#restNow") } };
} };

/* ---- 📖 a book's page, the pages it never had ----
   Scenes, photos and covers drawn on a canvas, readings and answers made up here: nothing is asked of any service. */
const artScene = (w, h, k) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
  const P = [["#16324f", "#2f6f8f", "#e8b56a", "#0f2235", "#f6e7c1"], ["#5b7f95", "#a9c3c9", "#f3e3c3", "#3c5a4a", "#fffaf0"], ["#2b2140", "#7a4b6e", "#f0a36b", "#1a1426", "#ffe3b0"],
    ["#8fb7c9", "#d7e6e6", "#f7efe0", "#6f8f6a", "#ffffff"], ["#1d2b2a", "#3f5f57", "#c9b27a", "#101a19", "#f2e2a8"], ["#c46a4a", "#e9a86b", "#f9dfa8", "#5a2f2a", "#fff2cf"]][k % 6];
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, P[0]); s.addColorStop(.55, P[1]); s.addColorStop(1, P[2]); g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.fillStyle = P[4]; g.beginPath(); g.arc(w * (.22 + .11 * (k % 6)), h * .24, Math.min(w, h) * .07, 0, 7); g.fill();
  g.fillStyle = P[3]; g.beginPath(); g.moveTo(0, h * .8); g.quadraticCurveTo(w * .28, h * (.62 + .03 * k % .1), w * .52, h * .76); g.quadraticCurveTo(w * .78, h * .88, w, h * .7); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  const x = w * (.3 + .08 * (k % 5)), b = h * .74, t = Math.min(w, h) * .05;   /* a lighthouse on the shore */
  g.fillStyle = P[4]; g.beginPath(); g.moveTo(x - t, b); g.lineTo(x - t * .6, b - t * 7); g.lineTo(x + t * .6, b - t * 7); g.lineTo(x + t, b); g.fill();
  g.fillStyle = P[3]; g.fillRect(x - t * .8, b - t * 8.2, t * 1.6, t * 1.2); g.fillStyle = "#ffd977"; g.fillRect(x - t * .4, b - t * 8, t * .8, t * .8);
  return c; };
const artCover = (title, k) => { const c = artScene(400, 600, k), g = c.getContext("2d"); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "38px Georgia,serif";
  title.split("|").forEach((l, i) => g.fillText(l, 200, 510 + i * 46)); return c.toDataURL("image/jpeg", .9); };
/* a page of a printed book, its number at the foot; a page of notes by hand */
const artPage = n => { const c = document.createElement("canvas"); c.width = 900; c.height = 1200; const g = c.getContext("2d"); g.fillStyle = "#8a6a4c"; g.fillRect(0, 0, 900, 1200);
  g.save(); g.translate(450, 600); g.rotate(-.03); g.fillStyle = "#f8f1e2"; g.fillRect(-380, -540, 760, 1080); g.fillStyle = "#3a332b"; g.font = "25px Georgia,serif"; g.textAlign = "left";
  const w = "The lantern keeper counted the boats as they came in, each one a small light on the dark water, and wrote the number in the book she kept under the stair. Nobody asked what the numbers were for.".split(" ");
  let i = 0; for (let r = 0; r < 26; r++) { let l = ""; while (g.measureText(l + w[i % w.length]).width < 640) l += w[i++ % w.length] + " "; g.fillText(r % 9 === 8 ? l.slice(0, 24) : l, -320, -470 + r * 37); }
  g.textAlign = "center"; g.fillText(String(n), 0, 510); g.restore(); return c.toDataURL("image/jpeg", .85); };
const artHand = () => { const c = document.createElement("canvas"); c.width = 900; c.height = 640; const g = c.getContext("2d"); g.fillStyle = "#fdfaf0"; g.fillRect(0, 0, 900, 640);
  g.strokeStyle = "#b9cfe0"; for (let y = 90; y < 640; y += 62) { g.beginPath(); g.moveTo(0, y); g.lineTo(900, y); g.stroke(); } g.fillStyle = "#24365e"; g.font = "40px 'Segoe Print','Comic Sans MS',cursive";
  ["The Lantern Keeper, ch. 4", "- why does she count the boats?", "- the lamp = her brother??", "- “each one a small light” p. 88", "ask: who lit it before her?"].forEach((l, i) => g.fillText(l, 40, 80 + i * 106)); return c.toDataURL("image/jpeg", .9); };
const blobOf = async u => (await fetch(u)).blob();
/* a card or a panel of its own over the page, cut to itself (by hand: one reaching the window's foot counts as stuck there) */
const ownClip = (el, dev) => { const r = el.getBoundingClientRect(), p = dev === "ph" ? 4 : 10, x = Math.max(0, r.left - p), y = Math.max(0, r.top - p);
  return { x: Math.round(x), y: Math.round(y), w: Math.round(Math.min(innerWidth, r.right + p) - x), h: Math.round(Math.min(innerHeight, r.bottom + p) - y) }; };

/* 🖌 Scrapbook open on a book's page, ＋ Add ▾ down: 🔎 Find a picture */
const scrapAt = async (dev, dx) => {
  settings.scrap = true; applyLook();
  const b = at_("guide-b0"); b.setIn = ["Norway", "The Lantern Realm"]; b.genres = ["Fantasy", "Sea stories"];
  b.images = [{ id: "gim1", x: dx == null ? 40 : dx, y: dev === "ph" ? 700 : 620, w: dev === "ph" ? 250 : 380, behind: false, credit: { by: "Nell Ashgrove", lic: "CC BY-SA 4.0", src: "https://commons.wikimedia.org/wiki/File:Lighthouse.jpg", t: "Lighthouse" } }];
  await dbPut("images", { key: "guide-b0|gim1", data: artScene(700, 480, 1).toDataURL("image/jpeg", .9) });
  await bookAt("guide-b0"); fabOff();
};
SHOTS["book-addpic"] = { async at(dev) {
  settings.scrap = true; applyLook(); await bookAt("guide-b0"); fabOff();
  if (dev === "ph") { need("#moreTog").click(); await wait(400); }
  need("#vArr").click(); await wait(900); window.scrollTo(0, 0); await wait(300);
  if (dev === "ph" && !vis($("#vArr"))) { need("#moreTog").click(); await wait(400); }
  need("#edAdd").click(); await wait(300);
  const add = need("#edAdd"), menu = need("#scrapAddMenu"), strip = need("#scrapStrip"), arr = need("#vArr");
  const spots = { dots: vis($("#moreTog")), arr, add, find: need("#edFind"), mode: $('[data-mode="arrange"]'), done: need("#scrapDone") };
  if (dev === "ph") return { clip: { x: 0, y: 0, w: innerWidth, h: innerHeight }, spots };
  const r = box([strip, menu, arr], 0), m = need("#edPage").getBoundingClientRect();
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: r.h }, 10), spots };
} };
/* 🔎 Find a picture's panel, with what a search brought */
SHOTS["book-findpic"] = { async at(dev) {
  signedIn();
  const N = ["Lighthouse at dusk", "Harbour in the mist", "Old lamp room", "A coast in winter", "Night over the fjord", "Fishing huts", "The outer light", "Keeper's house", "Boats at anchor", "Storm lantern", "A pier at low tide", "First light"];
  fpSearch = async () => ({ more: 24, hits: N.slice(0, dev === "ph" ? 9 : 10).map((t, i) => ({ title: t, thumb: artScene(330, 330, i).toDataURL("image/jpeg", .85), url: "", w: 1200, h: 900, mime: "image/jpeg", by: "Nell Ashgrove", lic: "CC BY-SA 4.0", src: "" })) });
  FP_WORDS.set("guide-b0", ["lighthouse", "storm lantern", "fishing boats", "fjord at night"]);
  await scrapAt(dev); if (dev === "ph") { need("#moreTog").click(); await wait(300); } need("#vArr").click(); await wait(700);
  need("#edFind").click(); await wait(400);
  const p = need("#findPicPanel"); ($$("[data-fpw]", p).find(x => /lighthouse/.test(x.textContent)) || need("[data-fpw]", p)).click(); await wait(900);
  if (document.activeElement) document.activeElement.blur();
  const t = $$(".fptile", p);
  return { clip: ownClip(p, dev), spots: { box: need(".fpq", p), words: need("[data-fpw]", p), ai: $$("[data-fpw]", p).find(x => /✨/.test(x.textContent)), tile: t[0], more: vis($('[data-fp="more"]', p)) } };
} };
/* ⋯ on a picture that stands on the page: ⬚ Crop, 🖌 Edit, and who made it at the foot */
SHOTS["book-picmenu"] = { async at(dev) {
  await scrapAt(dev, dev === "ph" ? 70 : 60); if (dev === "ph") { need("#moreTog").click(); await wait(300); } need("#vArr").click(); await wait(900);
  const s = need("#edPage .scrap"); s.dispatchEvent(new MouseEvent("mouseenter")); s.classList.add("on"); need(".smore", s).click(); await wait(400);
  const m = need(".imenu", s), top = need(".sbar", s);
  /* clear of the strip and the bar that stay stuck at the top */
  const low = () => dev === "ph" ? topBars() : Math.max(0, ...["#scrapStrip", "#modeBar", ".edbar"].map(x => { const e = $(x); return e && e.getClientRects().length ? e.getBoundingClientRect().bottom : 0; }));
  for (let k = 0; k < 4; k++) { window.scrollBy(0, Math.min(s.getBoundingClientRect().top, top.getBoundingClientRect().top) - low() - 22); await wait(150); }
  return { clip: box([s, m, top], dev === "ph" ? 14 : 24), spots: { dots: need(".smore", s), pcrop: need(".scrop", s), pedit: need(".sedit", s), credit: need(".scredit", s) } };
} };
/* 🖌 the picture editor over a cover, part of its sky painted away */
SHOTS["book-picedit"] = { async at(dev) {
  await bookAt("guide-b0"); fabOff();
  await picEdOpen({ src: artCover("The Lantern|Keeper", 0), title: "The cover of “The Lantern Keeper”", cover: true, origKey: "", save: async () => {} }); await wait(400);
  /* the window is the whole screen: on a computer a smaller one, so its words can be read in the guide */
  if (dev !== "ph") { const e0 = need("#picEd"); e0.style.right = e0.style.bottom = "auto"; e0.style.width = "1130px"; e0.style.height = "820px"; await wait(200); }
  const x = PE.mask.getContext("2d"); x.strokeStyle = PE_GREY; x.lineCap = "round"; x.lineJoin = "round"; x.lineWidth = 62;
  x.beginPath(); x.moveTo(30, 34); x.lineTo(370, 40); x.lineTo(40, 92); x.lineTo(196, 100); x.stroke(); PE.cut = true;
  PE.orig = artCover("The Lantern|Keeper", 0); peOpts(); peFit(); pePaint(); await wait(300);
  const el = need("#picEd"), t = k => need('[data-petool="' + k + '"]', el);
  return { clip: dev === "ph" ? { x: 0, y: 0, w: innerWidth, h: innerHeight } : box(el, 0),
    spots: { away: t("away"), crop: vis(t("crop")), see: need('[data-pe="see"]', el), undo: need('[data-pe="undo"]', el), save: need('[data-pe="save"]', el), orig: vis($('[data-pe="orig"]', el)) } };
} };

/* an invented old book LibriVox "has": the row, the choice of readings, its chapters with the first three heard */
const listenBook = (extra) => { const b = Object.assign(blankBook("guide-lv"), { title: "The Weathercock of Saltmere", author: "Augusta Pellwyn", pubYear: 1894, genres: ["Classics"], pages: 210, status: "reading", progress: 41,
  summary: "An invented blurb for a book that does not exist: a village by the sea, and a weathercock that points at whoever is lying.", readings: [{ id: "grlv", start: dayBackOf(4), end: "", open: true }], created: Date.now() - 9 * 864e5, modified: Date.now() }, extra || {}); books.push(b); return b; };
const whereAt = async (dev) => { fabOff(); const c = need("#whereCard"); if (typeof vTabFor === "function") vTabFor(c); $$(".whrow", c).forEach(r => { if (!r.closest("#lvLine,#abkLine")) r.style.display = "none"; }); await place(c, dev === "ph" ? 70 : 40); return c; };
SHOTS["book-free"] = { async at(dev) {
  listenBook({ lvAt: { id: "gread1", c: 2, t: 754, at: Date.now() } });
  const L = [["The Village and Its Weathercock", 1482], ["The First Lie", 1710], ["What the Ferryman Saw", 1634], ["A Cold Easter", 1398], ["The Vane Turns", 1805], ["Saltmere in Snow", 1522]];
  lvFiles = async id => ({ id, title: "The Weathercock of Saltmere", by: "Augusta Pellwyn", files: L.map((x, i) => ({ f: "saltmere_0" + (i + 1) + "_64kb.mp3", t: x[0], l: x[1], s: x[1] * 8000 })) });
  lvLoaded = true; lvLook.at["guide-lv"] = Math.floor(Date.now() / 864e5); lvLook.hit["guide-lv"] = [{ id: "gread1", t: "The Weathercock of Saltmere", n: 41230 }, { id: "gread2", t: "The Weathercock of Saltmere (version 2)", n: 6120 }];
  await bookAt("guide-lv"); await whereAt(dev); need('#lvLine [data-lv="chapters"]').click(); await wait(600);
  const c = await whereAt(dev), ch = need("#lvChapters");
  return { clip: box(c, dev === "ph" ? 6 : 12), spots: { row: need("#lvLine .whlab"), go: need('#lvLine [data-lv="play"]'), ver: need("#lvLine .lvver"), chs: need('#lvLine [data-lv="chapters"]'), keep: need('[data-lv="keep"]', ch), one: $$('[data-lv="ch"]', ch)[0] } };
} };
/* your own audiobook on Drive: its row, its files out */
SHOTS["book-abk"] = { async at(dev) {
  musicSeed(); const N = ["Part 1 - The Lamp Room", "Part 2 - Nine Boats", "Part 3 - The Outer Light", "Part 4 - Low Water"];
  Object.assign(at_("guide-b0"), { format: "audio", lvAt: { id: "abk:gaf1", c: 1, t: 1325, at: Date.now() }, abk: { id: "abk:gaf1", name: "The Lantern Keeper", files: N.map((t, i) => ({ f: "gab" + i, t, s: 52e6 + i * 3e6, l: i < 2 ? 3480 + i * 190 : 0 })) },
    abkHad: { "abk:gaf2": { abk: { id: "abk:gaf2", name: "The Lantern Keeper", note: 1, of: 26, gv: "en-GB-Chirp3-HD-Aoede", files: [1, 2, 3].map(n => ({ f: "gag" + n, t: "Chapter " + n, s: 9e6, l: 900, n })) } } } });
  await bookAt("guide-b0"); await whereAt(dev); need('#abkLine [data-abk="files"]').click(); await wait(500);
  const c = await whereAt(dev), ch = need("#lvChapters");
  if (dev === "ph") need('#abkLine [data-abk="files"]').style.marginLeft = "28px";
  return { clip: box(c, dev === "ph" ? 6 : 12), spots: { row: need("#abkLine .abkh"), go: need('#abkLine [data-abk="play"]'), files: need('#abkLine [data-abk="files"]'), off: need('#abkLine [data-abk="off"]'), alt: need('#abkLine [data-abk="swap"]'), one: $$('[data-lv="ch"]', ch)[0] } };
} };
/* the 🎧 window holding a reading, paused (nothing is ever played): the player, with its chapters beside it on the computer */
const playerAt = async v => {
  listenBook({ progress: 141, driveFile: { id: "guide-lvf", name: "The Weathercock of Saltmere.epub", size: 400000 }, lvAt: { id: "abk:gw", c: 2, t: 754, at: Date.now() } }); musicSeed(); await goTab("library"); await wait(400);
  const L = [["The Village and Its Weathercock", 1482], ["The First Lie", 1710], ["What the Ferryman Saw", 1634], ["A Cold Easter", 1398], ["The Vane Turns", 1805], ["Saltmere in Snow", 1522]];
  MP.lv = { key: "guide-lv", id: "abk:gw", title: "The Weathercock of Saltmere", by: "Augusta Pellwyn", files: L.map((x, i) => ({ f: "s" + i, t: x[0], l: x[1], s: 1e7 })), abk: true, note: true, of: 6 };
  MP.kind = "lv"; MP.q = L.map((t, i) => "lv:" + i); MP.i = 2; MP.state = "pause"; settings.lvVol = 100; settings.abSide = v || "chapters"; AB.sheet = v; AB.cnt = null;
  try { const a = mpEl(); a.duration = 1634; a.currentTime = 754; } catch (e) {}
  updateFab(true); abCard(true); await wait(400); return need("#abCard");
};
SHOTS["book-player"] = { async at(dev) {
  const card = await playerAt("");
  /* the small sample phone has no room for the whole window over its tabs: the picture shows it whole */
  if (dev === "ph") { card.style.maxHeight = "none"; card.style.height = (card.offsetHeight + need(".abx", card).querySelector(".abgrid").getBoundingClientRect().bottom - card.getBoundingClientRect().bottom + 16) + "px"; await wait(150); }
  const fab = need("#fabAudio"), g = v => need('.abgrid [data-v="' + v + '"]', card);
  return { clip: box([card, fab], dev === "ph" ? 4 : 10), spots: { fab, left: need("#abLeft", card), bar: need('[data-ab="seek"]', card), say: need("#abSay", card), play: need(".abkeys .pp", card), chs: g("chapters"), find: g("find"), snd: g("sound"), read: g("read"), page: need('.abgrid [data-ab="topage"]', card), others: g("books") } };
} };
/* 🗣 Google's voices: a key saved, a chapter chosen (nothing is ever asked) */
SHOTS["set-gvoice"] = { async at(dev) {
  const b = Object.assign(blankBook("guide-gv"), { title: "The Lantern Keeper", author: "Maren Holloway", status: "reading" }); books.push(b); b.chapters = ["The Ferry at Dusk", "Salt on the Sill"].map((t, i) => ({ id: "gv" + i, title: t, text: "She set the lamp on the sill and waited for the ferry to answer. ".repeat(210 + i * 40) }));
  settings.gvUse = { [gvMonth() + "|best|guide"]: 212400 }; GV = { say: "", busy: null, got: null, q: "", key: "guide-gv", ch: 0 }; gvKeySet("guide_" + "x".repeat(30)); window.gvAsk = async () => ({ ok: false, code: 0, why: "" });
  settings.gvLeftMore = false; settings.gvFitShut = true; await goTo("lib:voices"); await wait(900); const box_ = need("#gvRoom"), pg = need(".abpages"); await place(pg, 14);
  const r = dev === "ph" ? { x: 0, y: 0, w: innerWidth, h: innerHeight } : box([pg, need("#abShelf")], 12), go = need("#gvGo"); gvKeySet("");
  return { clip: r, spots: { pages: need('[data-abpage="google"]'), left: need(".gvleft", box_), voice: need(".gvvs", box_), studio: need("#gvStu", box_), pick: need(".gvpick"), go } };
} };
/* 🗣 What fits this month: both lists, on invented books with their words on the shelf */
SHOTS["set-gvfits"] = { async at(dev) {
  fabOff(); const W = n => "lamp ".repeat(n).trim(), add = (id, title, author, o, n, w) => { const b = Object.assign(blankBook("guide-gf" + id), { title, author }, o); b.chapters = Array.from({ length: n }, (x, i) => ({ id: "gf" + id + i, title: "Part " + (i + 1), text: W(w) })); books.push(b); };
  books.splice(0, books.length); add(1, "The Lantern Keeper", "Maren Holloway", { status: "reading", pages: "200", progress: "100" }, 12, 2500); add(2, "Salt on the Sill", "Maren Holloway", { status: "want", upnext: 1 }, 9, 3000); add(3, "The Long Tide", "Ivo Marsh", { status: "want", prio: true }, 60, 3400);
  add(4, "Six Bells", "Ivo Marsh", { status: "want", upnext: 2 }, 14, 4000); add(5, "A Letter Home", "tide_lamp", { kind: "fanfic", status: "reading" }, 6, 2200); add(6, "The Clockwork Heron", "", { kind: "ai", status: "reading" }, 5, 2600);
  settings.gvUse = { [gvMonth() + "|best|guide"]: GV_STOP - 300000, [gvMonth() + "|studio|guide"]: GV_STOP - 640000 }; settings.gvFor = {}; settings.gvNot = {}; settings.gvFitKind = ""; settings.gvFitAlt = false; settings.gvFitShut = false; GV = { say: "", busy: null, got: null, q: "" }; gvKeySet("guide_" + "x".repeat(30)); window.gvAsk = async () => ({ ok: false, code: 0, why: "" });
  await goTo("lib:gvfits"); await wait(900); const fits = need("#gvFits"); await place(fits, 14); const heads = [...fits.querySelectorAll(".gvh2")].filter(e => e.textContent === "In Parts");
  const r = dev === "ph" ? { x: 0, y: 0, w: innerWidth, h: innerHeight } : box(fits, 12), ch = heads[0] && heads[0].nextElementSibling.nextElementSibling; gvKeySet("");
  return { clip: r, spots: { kind: need(".pills", fits), whole: need(".gvfc > .hint", fits), open: need(".gvfo", fits), not: need("[data-gvnot]", fits), chap: ch } };
} };
/* 🎧 Make this an audiobook, opened: both ways */
SHOTS["book-ways"] = { async at(dev) {
  fabOff(); const b = Object.assign(blankBook("guide-gw"), { title: "The Lantern Keeper", author: "Maren Holloway", status: "reading", pages: "220" }); b.chapters = Array.from({ length: 14 }, (x, i) => ({ id: "gw" + i, title: "Part " + (i + 1), text: "She set the lamp on the sill and waited for the ferry to answer. ".repeat(330) })); books.push(b);
  settings.gvUse = { [gvMonth() + "|best|guide"]: 212400 }; settings.gvVoice = "en-GB-Chirp3-HD-Aoede"; CFG.googleClientId = "x.apps.googleusercontent.com"; drvTok = "x"; drvExp = Date.now() + 36e5; gvKeySet("guide_" + "x".repeat(30)); abkSeen = true; abkOpen.add("guide-gw");
  settings.bookEdit = false; await openBook("guide-gw"); await wait(900); vTabFor(need(".abkmake")); await wait(400); const row = need(".abkmake"); await place(row, 60);
  const out = { clip: box(row, dev === "ph" ? 8 : 14), spots: { ways: need('[data-abk="ways"]', row), google: need('[data-abk="google"]', row), pick: need('[data-abk="gvpick"]', row), cost: need(".abways > .hint:not(.abwayv)", row) } }; setTimeout(() => gvKeySet(""), 3000); return out;
} };
/* the bar at the foot, the window shut */
SHOTS["book-playbar"] = { async at(dev) {
  await playerAt(""); abCard(false); await wait(500); const b = need("#abBar"), r = b.getBoundingClientRect(), ph = dev === "ph";
  return { clip: ph ? { x: 0, y: r.top - 150, w: innerWidth, h: innerHeight - r.top + 150 } : box(b, 16), spots: { pbar: need('[data-ab="bar"]', b), pbarx: need('[data-ab="off"]', b) } };
} };
/* 🔎 Find my place, with three places found in invented words */
SHOTS["book-find"] = { async at(dev) {
  const W = ["The ferry came in at dusk with one lantern lit.", "She set the lamp on the sill and waited for the ferry to answer.", "When she set the lamp down again the room had gone cold.", "He said she set the lamp there every night since the wreck."];
  abWords = async n => n.files.map((f, i) => W[i] ? "[00:01.00]It was a still morning.\n[0" + (3 + i) + ":2" + i + ".00]" + W[i] : ""); AB.q = "she set the lamp"; AB.words = null;
  const card = await playerAt("find"); await abFind(); await wait(300);
  return { clip: box(card, dev === "ph" ? 4 : 10), spots: { typed: need("#abQ", card), mini: vis($(".abmini .pp", card)) } };
} };

/* 🎧 Audiobooks, a tab of the Library: two ready, one being made, two waiting; the helper's file and Drive are invented */
const audioTab = async (dev, page) => {
  fabOff(); musicSeed(); const now = Date.now(), F = (p, n, l) => Array.from({ length: n }, (x, i) => ({ f: p + i, t: "Part " + (i + 1), s: 9e6, l }));
  listenBook({ lvAt: { id: "abk:gw", c: 2, t: 754, at: now }, abk: { id: "abk:gw", name: "x", note: 1, files: F("gwf", 6, 1580) } });
  Object.assign(at_("guide-b0"), { abk: { id: "abk:gx", name: "x", note: 1, files: F("gxf", 9, 1420) } });
  Object.assign(at_("guide-b1"), { abk: { id: "abk:gy", name: "x", note: 1, of: 14, files: F("gyf", 7, 1500) } });
  const b = i => at_("guide-b" + i), q_ = (i, m) => ({ name: b(i).title, file: "", story: b(i).id, author: b(i).author, voice: "", w: 9000, mins: m });
  AB.mk = { at: now, running: true, stops: false, now: { name: b(1).title, file: "", story: b(1).id, author: b(1).author, voice: "Ann", chapter: 8, of: 14, title: "Part 8", part: 40, pct: 54, left: 107, ready: now + 107 * 6e4 }, waiting: [q_(2, 243), q_(3, 507)] };
  drvTok = "x"; drvExp = now + 36e5; abMaking = async () => {}; AB.has = false;
  await goTo("lib:" + page); await wait(600);
  const sh = need("#abShelf"), tab = need('.kindtabs [data-kt="audio"]'), H = $$(".abh", sh), it = $$(".abit", sh); await placeUnder(tab, 8);
  return { clip: dev === "ph" ? { x: 0, y: 0, w: innerWidth, h: innerHeight } : box([tab.closest(".kindtabs"), sh], 12), spots: page === "audio" ? { tab, pages: need(".abpages"), ready: vis(H[0]), listen: vis($('[data-ab="listen"]', it[0])) } : { made: vis(H[0]), wait: vis(H[1]), look: vis($('[data-ab="look"]', sh)) } };
};
/* ▶ YouTube in Audiobooks: one waiting, two being listened to, four heard; the videos and channels are invented */
SHOTS["lib-youtube"] = { async at(dev) {
  const D = n => dayBack(todayStr(), n), V = (i, ch, len, at, end, d, parts) => { const b = at_("guide-b" + i), id = "guideVid1" + (10 + i); Object.assign(b, { format: "audio", yt: { id, ch, chUrl: "https://www.youtube.com/@" + ch.replace(/ /g, "") }, link: ytWatch(id), dnf: false, hold: false }, ytStand(parts || [{ id, len, at, fin: end, day: D(d), d0: D(d) }])); if (parts) b.yt.parts = parts; syncReads(b); };
  const P = (n, len, at, fin, d) => ({ id: "guideVid2" + (10 + n), n, len, at, day: D(d), d0: D(d), ...(fin ? { fin: 1 } : {}) });
  V(0, "The Fireside Reader", 6120, 2400, 0, 1); V(1, "Moth and Candle", 0, 0, 0, 2, [P(1, 5400, 5400, 1, 4), P(2, 4900, 0, 0, 0), P(3, 4400, 0, 0, 0)]);
  V(2, "The Fireside Reader", 3480, 3480, 1, 6); V(3, "Moth and Candle", 7800, 7800, 1, 9); V(4, "The Fireside Reader", 4500, 4500, 1, 12);
  ytHeard = { guideVid014: { t: "The Night Ferry | Full Audiobook", ch: "Slow River Audio", cu: "", len: 4080, at: 4080, p: 4000, d0: D(1), day: D(1), end: D(1), m: 5 } };
  await goTo("lib:youtube"); await wait(700); fabOff(); const im = $("#ytRoom .ythr img"); if (im) { im.onerror = null; im.src = artCover("The Night|Ferry", 2); im.style.visibility = ""; }
  [["The Lantern|Keeper", 0], ["Salt and|Meridian", 3], ["A Harbour of|Small Lights", 1], ["Ember|Road", 2], ["The Orchard|Cipher", 3]].forEach(([t, i], k) => { const im = $$("#ytRoom .ytpc img")[k]; if (im) { im.onerror = null; im.loading = "eager"; im.src = artCover(t, i); } }); await wait(300);
  const pg = need(".abpages"), sh = need("#abShelf"), H = t => $$("#ytRoom .abh").find(e => e.textContent.startsWith(t)); await place(pg, 14);
  return { clip: dev === "ph" ? { x: 0, y: 0, w: innerWidth, h: innerHeight } : box([pg, sh], 12), spots: { page: need('[data-abpage="yt"]'), top: vis($("#ytRoom .ythsay")), wait: vis(H("Waiting")), go: vis($('#ytRoom .ythac a')), chan: vis(H("The Fireside")), sort: vis($("#ytRoom .ytsort")) } };
} };
SHOTS["lib-audio"] = { at: dev => audioTab(dev, "audio") };
SHOTS["lib-making"] = { at: dev => audioTab(dev, "making") };
/* 🧠 Test yourself, a question answered; and the fold after two goes */
const TYQ = [["Why does the keeper write down the number of boats each night?", ["To know who has not come back", "To charge them for the light", "Because the harbour master asks", "To keep herself awake"], 0, "She marks the ones missing at dawn, and nobody has asked her to."]];
const playOnly = (dev, sec, sel) => { if (dev !== "ph") $$(".vplay > *", $("#edPage")).forEach(e => { if (e.tagName !== "SUMMARY" && !e.querySelector(sel) && !e.matches(sel)) e.style.display = "none"; }); else $$(":scope > *", sec).forEach(e => { if (!e.querySelector(sel) && !e.matches(sel)) e.style.display = "none"; }); };
const testAt = async (dev, id, set) => {
  signedIn(); set(); tyOpen = id;
  let { pg, sec, head } = await playAt(id, dev); playOnly(dev, sec, "[data-tyopen]"); await wait(200);
  if (dev === "ph") { need(".vtabs").scrollIntoView({ block: "start" }); window.scrollBy(0, -16); } else await place(sec, 14); await wait(200);
  const f = need("[data-tyopen]", sec), m = pg.getBoundingClientRect(), r = box([dev === "ph" ? need(".vtabs") : head, f.closest(".vpreds")], 0);
  return { sec, head, f, clip: box({ x: m.left, y: r.y, w: m.width, h: r.h }, dev === "ph" ? 6 : 14) };
};
SHOTS["book-test"] = { async at(dev) {
  const t = await testAt(dev, "guide-b0", () => { const qs = Array.from({ length: 8 }, () => ({ q: TYQ[0][0], level: "mid", c: TYQ[0][1], right: 0, why: TYQ[0][3] })); TY = { id: "guide-b0", busy: false, err: "", qs, i: 3, picks: [0, 0, 1, 0], done: false, upto: "page 140 of 412", src: "text" }; });
  return { clip: t.clip, spots: { play: t.head, open: t.f, ans: $$("[data-tyans]", t.sec)[0], next: need("[data-tynext]", t.sec) } };
} };
SHOTS["book-tested"] = { async at(dev) {
  const t = await testAt(dev, "guide-b5", () => { TY = { id: "" }; at_("guide-b5").trivia = { runs: [{ at: dayBackOf(190), upto: "the whole book", src: "text", n: 8, right: 8 }, { at: dayBackOf(3), upto: "the whole book", src: "text", n: 8, right: 5 }] }; });
  const past = $$(".hint", t.f.closest(".vpreds")).pop();
  return { clip: t.clip, spots: { open2: t.f, go: need("[data-tygo]", t.sec), past } };
} };

/* 📷 Notes from a photo, under a book's Notes; and what Claude read, in its box */
SHOTS["book-notes"] = { async at(dev) {
  signedIn(); const b = dev === "ph" ? longBook("guide-b0") : at_("guide-b0");
  b.canvasText = "<p>The lamp is never lit by the same hand twice until chapter nine. Look for that again.</p>";
  const pg = await bookAt("guide-b0"), btn = need("#vNotesPhoto"); if (typeof vTabFor === "function") vTabFor(btn); await wait(300); fabOff();
  const head = need("#secNotes"), note = need(".vtext.note"); await place(head, dev === "ph" ? 90 : 60);
  const m = pg.getBoundingClientRect(), r = box([head, note, btn], 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: r.h }, dev === "ph" ? 6 : 14), spots: { head, btn } };
} };
SHOTS["book-notesread"] = { async at(dev) {
  signedIn(); await bookAt("guide-b0"); fabOff();
  notesPhotoPanel("The Lantern Keeper, ch. 4\n- why does she count the boats?\n- the lamp = her brother??\n- “each one a small light” p. 88\n\nask: who lit it before [?]", null, "guide-b0"); await wait(400);
  const p = need("#nphotoPanel"), tx = need("#nphText", p), ph = document.createElement("img");
  tx.rows = 7; await wait(100); if (document.activeElement) document.activeElement.blur();
  return { clip: ownClip(p, dev), spots: { text: tx, keep: need("#nphKeep", p) } };
} };

/* 🎭 a fic's page with its fandom's picture; the Fics tab grouped by fandom, a heading's 🖼 */
const fandomPic = async (name, k) => { const id = "gfd" + k, key = "fandom|" + name; gartCache.set(id, artScene(600, 800, k).toDataURL("image/jpeg", .9)); groupArt[key] = { img: id, w: 40 }; };
SHOTS["book-fandom"] = { async at(dev) {
  ficSeed(); await bookAt("guide-f1"); fabOff();
  coverBig(); await wait(500);
  window.scrollTo(0, 0); await wait(200);
  const cov = need("#coverBig .cbpic > *"), fd = need("#vFdArt"), all = $$(".covunder button").filter(vis), m = need("#edPage").getBoundingClientRect(), r = box([cov, ...all], 0);
  return { clip: dev === "ph" ? box({ x: m.left, y: r.y, w: m.width, h: r.h }, 6) : box({ x: r.x, y: r.y, w: 760, h: r.h }, 14), spots: { cover: cov, fd } };
} };
SHOTS["lib-fandom"] = { async at(dev) {
  settings.scrap = true; applyLook(); ficSeed(); await fandomPic("The Salt Court", 2); groupArt["fandom|The Salt Court"].w = 15;
  await goTab("library"); await wait(300); setKindTab("fanfic"); groupBy = "fandom"; layout = "grid"; settings.collapsed = []; renderLibrary(); await wait(900); fabOff();
  const gh = k => $$(".grouphead").find(h => h.dataset.gh === "fandom|" + k), h = gh("The Salt Court"), w = h.closest(".ghwrap");
  /* the heading's own big picture is shut: the fics wearing it are the point */
  const big = $(".gartbox", w); if (big) big.style.display = "none"; await wait(200);
  await place(h, dev === "ph" ? 90 : 60);
  const worn = need(".fdcov,.gencov", w), cards = $$(".gcard,.tile,.gitem", w).filter(vis), m = need("#main").getBoundingClientRect(), r = box(cards.length ? [h, ...cards] : w, 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - 90) }, dev === "ph" ? 6 : 14), spots: { head: need("[data-gart]", h), worn } };
} };

/* ✎ Edit → the fandom box: chips, the find-or-add line with its suggestions, the cast; and ✎ Tidy the list, one a line with ⇢ Fold into */
const fdBoxSeed = () => {
  ficSeed(); fandoms["The Salt Court"] = ["Ren Aster", "Tam Ilves", "The Harbourmaster"]; fandoms["Glasshouse Nine"] = ["Ren Aster", "Tam Ilves"]; fandoms["Glass"] = [];
  at_("guide-f4").fandoms = ["Glass"];   /* a half-typed name that stayed on the list: the start of Glasshouse Nine */
};
const fdBoxOpen = async (dev) => {
  await bookAt("guide-f1"); need("#toEdit").click(); await wait(900); fabOff();
  const w = need("#ffWrap"), body = w.closest(".edsecbody"); if (body && body.hidden) { body.previousElementSibling.click(); await wait(400); }   /* the section it stands in may be folded */
  eicShow(w); await wait(200);   /* and its line on the card is shut */
  const bx = need(".ffbox", w); await place(bx, dev === "ph" ? 150 : 60); return { w, bx };
};
SHOTS["book-fdbox"] = { async at(dev) {
  fdBoxSeed(); signedIn();
  settings.fdCast = { [fdcKey("The Salt Court")]: { at: 5, wiki: "saltcourt", by: "c", names: ["Ren Aster", "Old Marrow", "Sister Quill", "Dorrit Vane", "The Lamplighter", "Ansel Rook"] } }; fdcUi("The Salt Court").open = true;
  const { w, bx } = await fdBoxOpen(dev);
  const inp = need("#fdIn", w); inp.value = "Star"; inp.dispatchEvent(new Event("input")); await wait(250);
  const sug = need("#fdSug [data-fdsug]", w), cast = need("[data-ch]", w);
  return { clip: box(bx, dev === "ph" ? 8 : 14), spots: { in: inp, sug, cast, more: need("[data-fdcopen]", w), tidy: need("#fdTidy", w) } };
} };
SHOTS["book-fdtidy"] = { async at(dev) {
  fdBoxSeed(); const { w } = await fdBoxOpen(dev);
  need("#fdTidy", w).click(); await wait(400); const bx = need(".ffbox", w); await place(bx, dev === "ph" ? 90 : 60);
  const rows = $$(".fdrow", w), fold = need("[data-fdfold]", w), r = box([need(".lbl", bx), ...rows], 0);
  return { clip: box({ x: r.x, y: r.y, w: r.w, h: r.h }, dev === "ph" ? 8 : 14), spots: { tidy: need("#fdTidy", w), fold, ren: need("[data-fdren]", rows[0]), del: need("[data-fddel]", rows[0]) } };
} };

/* ✎ Edit → Quotes with 📥 From an e-reader…; and its window with five highlights found */
SHOTS["book-edquotes"] = { async at(dev) {
  at_("guide-b0").quotes = ["A made-up line kept from a made-up book."];
  await bookAt("guide-b0"); need("#toEdit").click(); await wait(900); fabOff();
  const h = $$("#edPage .edsechead").find(x => /Your words/.test(x.textContent)); if (h.getAttribute("aria-expanded") !== "true") { h.click(); await wait(500); }
  const s = need("#secQuotes"); await place(s, dev === "ph" ? 90 : 60);
  return { clip: box(s, dev === "ph" ? 8 : 14, dev === "ph" ? { top: 48 } : { left: 236 }), spots: { from: need("#qKindle") } };
} };
SHOTS["book-ereader"] = { async at(dev) {
  at_("guide-b0").quotes = ["They were simply kept, the way the tide was kept."];
  await bookAt("guide-b0"); need("#toEdit").click(); await wait(900); fabOff(); need("#qKindle").click(); await wait(400);
  const p = need("#kNotes"), ta = need("#qManyText", p);
  ta.value = "The Lantern Keeper\nMira Vantwell\n\n-- Page 12 --\nEach one a small light on the dark water.\nNote: the first time she counts them\n\n-- Page 41 --\nThe kettle on the stove that never quite boiled.\n\n-- Page 88 --\nThey were simply kept, the way the tide was kept.\n\n-- Page 130 --\nNobody asked what the numbers were for.";
  ta.dispatchEvent(new Event("input")); await wait(300); if (document.activeElement) document.activeElement.blur(); 
  /* on a phone the window is taller than the screen: from 📄 From a file… down to Add */
  if (dev === "ph") { ta.style.height = "84px"; ta.style.minHeight = "0"; await wait(100); ta.style.height = "50px"; for (let k = 0; k < 8; k++) p.scrollTop += (need("#knFileBtn", p).getBoundingClientRect().top - p.getBoundingClientRect().top - 16) / 2; } await wait(200);
  return { clip: ownClip(p, dev), spots: { paste: ta, file: need("#knFileBtn", p), tick: need('[data-kn="0"]', p), had: $(".knrow.dup input", p), where: need("#knWhere", p), add: need("#knGo", p) } };
} };

/* a paper book's Reading card with the photo of its page */
SHOTS["book-stopped"] = { async at(dev) {
  settings.rcMore = settings.rcWide = true;   /* its buttons stand behind the reading card's ⋯, and on a phone the card opens at its bar */
  const b = at_("guide-b0"), at = Date.now(); await dbPut("images", { key: bmKey("guide-b0"), data: artPage(140), v: at }); b.bmPhoto = { at, v: at, page: 140 };
  await bookAt("guide-b0"); await wait(400); fabOff(); const c = need("#secReadCard"); await place(c, dev === "ph" ? 190 : 20);
  return { clip: box(c, dev === "ph" ? 6 : 14), spots: { thumb: need(".bmthumb", c), again: need("#bmShot", c), x: need("#bmX", c), page: need("#vProg", c) } };
} };

/* a photo shared from the phone: what it is, then which book */
const shareAt = async which => { signedIn(); await goTab("library"); await wait(400); fabOff(); sharedImageCard(new File([await blobOf(artPage(88))], "photo.jpg", { type: "image/jpeg" })); await wait(600);
  if (which) { need('[data-sgi="quote"]').click(); await wait(300); } const c = need("#shareGot .sgcard"), i = need("img", c); i.style.maxHeight = "22vh"; await wait(200); return c; };
SHOTS["book-share"] = { async at(dev) { const c = await shareAt(false), k = x => need('[data-sgi="' + x + '"]', c);
  return { clip: ownClip(c, dev), spots: { quote: k("quote"), notes: k("notes"), cover: k("cover"), pic: k("pic") } }; } };
SHOTS["book-shareto"] = { async at(dev) { const c = await shareAt(true); return { clip: ownClip(c, dev), spots: { which: need("[data-sgb]", c), any: need("#sgAny", c) } }; } };
/* ---- end of a book's new pages ---- */

/* ---- 🎪 the Shelf Show: an invented month with a history (seed.js of december/easier/show) ---- */
/* an invented month's show, dealt from the games the shelf can deal, with a history; and a past month */
window.__showSeed = async () => {
  if (!slivNow()) await slivKeysReady();
  const ok = k => { const a = arcOf(k); return !!a && !SHOW_SKIP.has(k) && !!arcCanSafe(a); };
  const ks = ARC.map(a => a.k).filter(ok);
  const ym = curYM(), today = questToday(), D = n => Date.now() - n * 864e5 - 7200000;
  const board = []; let i = 0;
  for (let c = 0; c < 5; c++) for (let r = 0; r < 5; r++) board.push({ id: c + "-" + r, c, r, g: ks[(i++) % ks.length], v: SHOW_ROWS[r] });
  const g = id => board.find(x => x.id === id).g;
  const b1 = books[0], b2 = books[1];
  const ev = {
    e01: { t: "spin", seg: "free", sq: "0-3", at: D(10) },
    e02: { t: "spin", seg: "pick", at: D(9) }, e03: { t: "pick", sq: "4-4", at: D(9) + 1 }, e04: { t: "deal", sq: "4-4", g: g("4-4"), deal: D(9) + 2, at: D(9) + 2 },
    e05: { t: "won", sq: "4-4", at: D(9) + 88000, secs: 86, say: "💡 0" },
    e06: { t: "spin", seg: "bust", at: D(8) },
    e07: { t: "spin", seg: "dd", sq: "0-0", at: D(7) }, e08: { t: "wager", n: 25, at: D(7) + 1 }, e09: { t: "deal", sq: "0-0", g: g("0-0"), deal: D(7) + 2, at: D(7) + 2 },
    e10: { t: "lost", sq: "0-0", at: D(7) + 79000, secs: 77, say: "you said " + (b1 ? b1.title : "a book") + " · it was " + (b2 ? b2.title : "another") },
    e11: { t: "spin", seg: "rand", sq: "3-0", at: D(5) }, e12: { t: "deal", sq: "3-0", g: g("3-0"), deal: D(5) + 2, at: D(5) + 2 }, e13: { t: "lost", sq: "3-0", at: D(5) + 20000, secs: 20 },
    e14: { t: "spin", seg: "pack", at: D(3) },
    e15: { t: "spin", seg: "pick", at: D(1) }, e16: { t: "pick", sq: "1-4", at: D(1) + 1 }, e17: { t: "deal", sq: "1-4", g: g("1-4"), deal: D(1) + 2, at: D(1) + 2 },
    e18: { t: "won", sq: "1-4", at: D(1) + 9000, secs: 8, say: "“Which of three is the lie?” · you said has 412 pages" },
    e19: { t: "spin", seg: "pick", at: D(0) }, e20: { t: "pick", sq: "3-4", at: D(0) + 1 }, e21: { t: "deal", sq: "3-4", g: g("3-4"), deal: D(0) + 2, at: D(0) + 2 },
    e22: { t: "won", sq: "3-4", at: D(0) + 14000, secs: 13, say: "“The Memory Neverland” · you pressed both" },
  };
  quests.show = { ym, at: D(11), from: dayBack(today, 10), cols: ["Column 1", "Column 2", "Column 3", "Column 4", "Column 5"], board, ev, hard: 1, mix: 1, sized: 1 };
  /* a month before, kept whole */
  const pb = board.map(x => Object.assign({}, x));
  quests.showPast = [{ ym: "2001-02", won: 2, of: 25, banked: 70, full: false, S: { ym: "2001-02", at: 1, from: "2001-02-01", cols: quests.show.cols, board: pb, hard: 1, mix: 1,
    ev: { p1: { t: "spin", seg: "free", sq: "2-2", at: 981000000000 }, p2: { t: "spin", seg: "rand", sq: "1-1", at: 981100000000 }, p3: { t: "deal", sq: "1-1", g: g("1-1"), deal: 981100000002, at: 981100000002 }, p4: { t: "won", sq: "1-1", at: 981100040000, secs: 40 } } } }];
  /* a day of reading today: the extra spin's line can say so far */
  if (b1) { b1.status = "reading"; b1.pages = b1.pages || 300; b1.progress = 32; b1.progLog = [{ d: today, p: 32 }]; }
  questSave();
  return ym;
};
/* the wheel's square dealt: a game open for the show */
window.__showDealOpen = async () => {
  const S = quests.show, st = showState(S), open = showOpenSqs(S, st);
  const sq = open.find(x => x.g === "hl") || open.find(x => x.g === "tt") || open[0];
  showEv({ t: "spin", seg: "rand", sq: sq.id });
  await showPlay();
};

SHOTS["ch-show"] = { async at(dev) {
  /* the list open on a computer; on a phone shut, so the whole card is one picture */
  await __showSeed(); showHistOpen = dev !== "ph"; showHistLit = "3-4"; showPastOpen = "";
  chRoomSet("games"); chGameSet(""); await goTab("challenges"); await wait(900); fabOff();
  const card = need(".showcard");
  await place(card, 16);
  return { clip: box(card, dev === "ph" ? 6 : 14), spots: { card: $(".showcard > .hrow2"), spin: $('[data-show="spin"]'), head: $$(".shcolh")[0], play: $$(".shsq.won")[0] } };
} };
/* the list under the board, open, with the months before */
SHOTS["ch-showlist"] = { async at(dev) {
  await __showSeed(); showHistOpen = true; showHistLit = "3-4"; showPastOpen = "";
  chRoomSet("games"); chGameSet(""); await goTab("challenges"); await wait(900); fabOff();
  const list = need(".showcard .shhist"), before = need('[data-show^="past:"]').parentElement;
  await place(list, 20);
  return { clip: box([list, before], dev === "ph" ? 6 : 14), spots: { list: $(".shhist > summary"), row: $$(".shhrow")[0], before: $('[data-show^="past:"]') } };
} };
SHOTS["ch-showgame"] = { async at(dev) {
  await __showSeed(); chRoomSet("games"); chGameSet(""); await goTab("challenges"); await wait(600);
  await __showDealOpen(); await wait(900); fabOff();
  const head = need(".gphead"), bar = need(".shgbar"); await place(head, 16);
  return { clip: box([head, bar], dev === "ph" ? 6 : 14), spots: { play: bar } };
} };

/* ---- 🎲 Challenges, the pages it never had ----
   Invented books with covers drawn on a canvas; every game dealt off a fixed seed (diced), so a picture
   taken again shows the same board. Nothing is asked of Claude: his case and his card are written here. */
const diced = f => { const was = Math.random; Math.random = seededRnd(20261211); try { return f(); } finally { Math.random = was; } };
const GC = [["The Lantern Keeper", "#16324f", "#f0b54a"], ["Salt and Meridian", "#0f766e", "#f3e3c3"], ["A Harbour of Small Lights", "#7a2e4d", "#ffd9a0"], ["The Orchard Cipher", "#3f6b2f", "#e05a3a"],
  ["Ember Road", "#c2410c", "#2b1408"], ["Willow, Winter", "#dfe9ee", "#48708a"], ["The Cinder Atlas", "#2a2430", "#e8734a"], ["Quill and Marrow", "#efe4cf", "#8c1d2f"],
  ["Night Trains to Nowhere", "#27306b", "#f7e27a"], ["The Hollow Tide", "#1b7fa6", "#e9f7f9"], ["Paper Moons", "#f4b8c4", "#5b2a6b"], ["A Field Guide to Quiet", "#b9cf8a", "#2f4a2c"],
  ["The Glass Orchard", "#5eb6a7", "#153f3a"], ["Six Winters North", "#8fa3b8", "#ffffff"], ["The Salt Ledger", "#d9a441", "#4a2c10"], ["A Year of Small Boats", "#6a4fa3", "#f5d7ff"]];
/* a cover of its own for each: two colours, one of eight shapes, the title at the foot */
const gcDraw = (k, w = 400, h = 600) => { const [t, a, b] = GC[k], c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
  g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.strokeStyle = b; g.lineWidth = w * .045; g.lineCap = "round"; const X = x => x * w, Y = y => y * h, disc = (x, y, r) => { g.beginPath(); g.arc(X(x), Y(y), X(r), 0, 7); g.fill(); };
  [() => { g.beginPath(); g.moveTo(X(.36), Y(.72)); g.lineTo(X(.43), Y(.3)); g.lineTo(X(.57), Y(.3)); g.lineTo(X(.64), Y(.72)); g.fill(); g.fillRect(X(.38), Y(.2), X(.24), Y(.08)); g.beginPath(); g.moveTo(X(.35), Y(.2)); g.lineTo(X(.5), Y(.11)); g.lineTo(X(.65), Y(.2)); g.fill(); disc(.84, .16, .07); },
   () => { for (let i = 0; i < 4; i++) { g.beginPath(); for (let x = 0; x <= 20; x++) g.lineTo(X(x / 20), Y(.4 + i * .1 + .025 * Math.sin(x * .9 + i))); g.stroke(); } disc(.5, .2, .15); },
   () => { g.beginPath(); g.moveTo(X(.12), Y(.52)); g.lineTo(X(.88), Y(.52)); g.lineTo(X(.74), Y(.68)); g.lineTo(X(.26), Y(.68)); g.fill(); g.beginPath(); g.moveTo(X(.5), Y(.12)); g.lineTo(X(.82), Y(.48)); g.lineTo(X(.5), Y(.48)); g.fill(); g.fillRect(X(.43), Y(.14), X(.03), Y(.36)); },
   () => { disc(.5, .32, .3); g.fillRect(X(.46), Y(.4), X(.08), Y(.32)); disc(.24, .46, .13); disc(.76, .46, .13); },
   () => { g.beginPath(); g.moveTo(0, Y(.74)); g.lineTo(X(.34), Y(.24)); g.lineTo(X(.56), Y(.54)); g.lineTo(X(.74), Y(.36)); g.lineTo(w, Y(.74)); g.fill(); disc(.78, .16, .1); },
   () => { for (let i = 0; i < 6; i++) { const q = i * Math.PI / 3; g.beginPath(); g.moveTo(X(.5), Y(.38)); g.lineTo(X(.5) + X(.36) * Math.cos(q), Y(.38) + X(.36) * Math.sin(q)); g.stroke(); } disc(.5, .38, .12); },
   () => { disc(.5, .36, .34); g.fillStyle = a; disc(.63, .31, .28); g.fillStyle = b; disc(.2, .13, .04); disc(.82, .62, .04); },
   () => { g.fillRect(X(.2), Y(.16), X(.6), Y(.54)); g.fillStyle = a; g.fillRect(X(.28), Y(.24), X(.18), Y(.14)); g.fillRect(X(.54), Y(.24), X(.18), Y(.14)); g.fillRect(X(.28), Y(.46), X(.18), Y(.24)); g.fillRect(X(.54), Y(.46), X(.18), Y(.14)); }][k % 8]();
  g.fillStyle = b; g.textAlign = "center"; const ws = t.split(" "), l1 = ws.length > 2 ? [ws.slice(0, Math.ceil(ws.length / 2)).join(" "), ws.slice(Math.ceil(ws.length / 2)).join(" ")] : [t];
  g.font = "600 " + Math.round(w * .095) + "px Georgia,serif"; l1.forEach((l, i) => g.fillText(l, X(.5), Y(.85 + i * .075))); return c.toDataURL("image/jpeg", .92); };
/* the sixteen, on the shelf with those covers */
const gcSeed = () => { const ids = GC.map(([t], k) => { let b = books.find(x => x.title === t); if (!b) { b = Object.assign(blankBook("guide-g" + k), { title: t, author: "Nell Ashgrove", status: "want", pages: 240 + k * 13 }); books.push(b); } coverCache.set(b.id, gcDraw(k)); return b.id; });
  slivKeys = new Set([...(slivKeys || []), ...ids]); return ids; };
window.__gcSeed = gcSeed;
const idOf = t => books.find(b => b.title === t).id;
/* a game's window, as its tile opens it */
const gameAt = async (k, ms = 900) => { settings.arcGame = k; await goTo("arc:" + k); await wait(ms); for (let i = 0; i < 4; i++) { $$(".golit").forEach(e => e.classList.remove("golit")); await wait(120); } fabOff(); };
const gameBox = (els, dev, extra) => box(els, dev === "ph" ? 6 : 14, extra);
const keepTo = els => { const on = new Set(els); $$(".alwband > .qcell").forEach(c => { if (![...on].some(e => c.contains(e))) c.style.display = "none"; }); };

/* Any time's standing cards: two with squares, one pressed for its book */
SHOTS["ch-always"] = { async at(dev) {
  const from = dayBackOf(200); quests.alw = { az: { from, round: 1 }, decade: { from, round: 1 } };
  [["Salt and Meridian", 1987], ["The Orchard Cipher", 2011], ["Willow, Winter", 1934], ["Night Trains to Nowhere", 1962], ["The Hollow Tide", 2019], ["Paper Moons", 2024]].forEach(([t, y]) => { books.find(b => b.title === t).pubYear = y; });
  gcSeed(); await chBand(4, ".alw-az"); const az = need(".alw-az"), dec = need(".alw-decade"); keepTo([az, dec]); await wait(200);
  $$(".alws.on", az).find(e => (e.dataset.alwl || e.textContent.trim()) === "O").click(); await wait(400); if (document.activeElement) document.activeElement.blur(); await place(az.closest(".qcell"), 20);
  const cells = dev === "ph" ? [az.closest(".qcell"), dec.closest(".qcell")] : [az.closest(".qcell"), dec.closest(".qcell")];
  return { clip: gameBox(cells, dev, { top: 0 }), spots: { card: vis($(".lbl", az.closest(".qcell"))), slot: need(".alws.press", az), opened: need(".alwpressed", az), decs: $(".lbl", dec.closest(".qcell")) } };
} };
/* ⛓ The chain and 🎬 Book against film */
const chainAt = async sel => {
  gcSeed(); quests.alw = { chain: { from: dayBackOf(58), round: 1 } };
  const put = (t, n, o) => Object.assign(books.find(b => b.title === t), { status: "finished", readings: [{ id: "gch" + n, start: dayBackOf(n + 6), end: dayBackOf(n) }] }, o);
  books.forEach(b => { if (statusOf(b) === "finished") b.readings = [{ id: "gcx" + b.id, start: dayBackOf(130), end: dayBackOf(120) }]; });
  put("The Orchard Cipher", 30, { keywords: ["secret letters"] }); put("Night Trains to Nowhere", 18, { keywords: ["secret letters", "lighthouses"] });
  put("Salt and Meridian", 6, { keywords: ["lighthouses", "the sea"], screen: [{ id: "gvs", kind: "film", title: "Meridian", year: "2022", stage: "watched", seen: true }] });
  ["The Lantern Keeper", "A Harbour of Small Lights", "The Salt Ledger"].forEach(t => { books.find(b => b.title === t).keywords = ["the sea"]; });
  ["The Cinder Atlas", "Six Winters North"].forEach(t => { books.find(b => b.title === t).keywords = ["lighthouses"]; });
  await chBand(4, sel); const c = need(sel); keepTo([c]); await wait(200); const cell = c.closest(".qcell"); await place(cell, 20); return { c, cell };
};
SHOTS["ch-chain"] = { async at(dev) {
  const { c, cell } = await chainAt(".alw-chain");
  return { clip: gameBox(cell, dev, { top: 0 }), spots: { chain: need(".chnstrip", c), next: need(".chnnext", c) } };
} };
SHOTS["ch-bvf"] = { async at(dev) {
  const { c, cell } = await chainAt(".alw-bvf");
  return { clip: gameBox(cell, dev, { top: 0 }), spots: { bvf: need("[data-bvf]", c) } };
} };
/* 🧵 Loose ends: three collections nearly done, the first one's last story a file in the Drive */
SHOTS["ch-loose"] = { async at(dev) {
  gcSeed(); quests.alw = { loose: { from: dayBackOf(40), round: 1 } };
  const coll = (id, title, author, ts, done, k, o) => { books.push(Object.assign(blankBook(id), { title, author, type: "collection", status: "reading", genres: ["Fantasy"],
      entries: ts.map((t, i) => Object.assign(blankEntry(), { title: t, pages: 180 + i * 46, status: i < done ? "finished" : "want" }, i >= done && o ? o : {})) })); coverCache.set(id, gcDraw(k)); slivKeys.add(id); };
  coll("guide-l1", "The Glass Orchard Books", "Tobias Rennick", ["Seedlings", "Graftwood", "Windfall", "The Long Frost"], 3, 12, { driveFile: { id: "gdl1", name: "The Long Frost.epub" } });
  coll("guide-l2", "Six Winters North", "Ada Brennagh", ["First Snow", "The Ice Road", "Lamps in November"], 2, 13, { unowned: true });
  await chBand(4, ".alw-loose"); const c = need(".alw-loose"), cell = c.closest(".qcell"); await place(cell, 20);
  const r = $$(".lsrow", c);
  return { clip: gameBox(cell, dev), spots: { row: $("b", r[0]), left: need(".lsleft [data-alwopen]", r[0]), read: need("[data-lsread]", r[0]), more: $(".lsleft", r[2] || r[1]) } };
} };
/* minutes read on each day of this week, and an older week's */
const minsSeed = () => { const b = at_("guide-b0"), L = [34, 12, 41, 0, 28, 37, 22]; b.sessions = [];
  for (let i = 0; i < 7; i++) if (L[i]) b.sessions.push({ at: Date.now() - i * 864e5, secs: L[i] * 60 });
  [44, 52, 38, 60, 25].forEach((m, i) => b.sessions.push({ at: Date.now() - (30 + i) * 864e5, secs: m * 60 }));
  /* pages logged without the clock, counted as time at the usual pace — the paler part of the clock */
  b.progLog = [{ d: day_(-6), p: 20 }, { d: day_(-3), p: 75 }, { d: day_(-1), p: 140 }]; settings.rdUsual = { ts: 600, tc: 25500, ps: 0, pn: 0 }; };
/* 🏆 Your records */
SHOTS["ch-records"] = { async at(dev) {
  gcSeed(); minsSeed(); const days = {}; for (let i = 0; i < 9; i++) days[dayBackOf(i)] = 1; for (let i = 40; i < 61; i++) days[dayBackOf(i)] = 1;
  streaks.read = { best: 34, cur: 9, last: dayBackOf(0), days };
  [["Salt and Meridian", 2], ["The Orchard Cipher", 5], ["Willow, Winter", 8]].forEach(([t, n]) => { books.find(b => b.title === t).readings = [{ id: "grc" + n, start: dayBackOf(n + 4), end: dayBackOf(n) }]; });
  for (let i = 0; i < 5; i++) books.push(Object.assign(blankBook("guide-r" + i), { title: "Old Favourite " + (i + 1), author: "Pell Ashby", status: "finished", pages: 200, readings: [{ id: "gro" + i, start: "2024-03-01", end: i < 3 ? "2024-03-16" : "2024-03-2" + i }] }));
  quests.led = quests.led || {}; quests.led["rec:day:3"] = [100, Date.now() - 9e8];
  await chBand(4, ".alw-records"); const c = need(".alw-records"), cell = c.closest(".qcell"); await place(cell, 20); const r = $$(".recrow", c);
  return { clip: gameBox(cell, dev), spots: { row: $(".recnum", r[0]), all: $(".recall", r[0]), run: $(".recall", r[2]), mins: $(".recname", r[3]) } };
} };
/* ⏱ Reading by the clock, under This week */
SHOTS["ch-clock"] = { async at(dev) {
  minsSeed(); await chBand(1, ".qclock"); const c = need(".qclock"), cell = c.closest(".qcell"); await place(cell, 20);
  return { clip: gameBox(cell, dev), spots: { n: need(".clkhead", c), days: need(".clkdays", c), go: need("[data-clkread],[data-alwopen]", c), left: $(".hrow2 .hint", c) } };
} };
/* 🎰 a hundred invented squares, as Claude would write them: rules the app can see for most */
const gbSeed = () => { const G = ["Fantasy", "Mystery", "Romance", "Horror", "Poetry", "Travel", "Science fiction", "Literary fiction"], S = [];
  G.forEach(g => { S.push(["Two " + g + " books", "genre=" + g + ";count=2"], [g + " over 350 pages", "genre=" + g + ";pagesMin=350"], [g + " under 200 pages", "genre=" + g + ";pagesMax=200"], [g + ", finished on a Sunday", "genre=" + g + ";weekday=0"], ["An 8 or more for " + g, "genre=" + g + ";ratingMin=8"]); });
  "ABCEFGHLMNOPRSTW".split("").forEach(l => S.push(["A title starting with " + l, "titleStarts=" + l]));
  ["Norway", "Japan", "Portugal", "Egypt", "Iceland", "Peru", "Wales", "Greece"].forEach(p => S.push(["Set in " + p, "setIn=" + p]));
  ["moon", "sea", "winter", "house", "night", "salt", "road"].forEach(w => S.push(["“" + w + "” in the title", "titleHas=" + w]));
  [["January", 1], ["March", 3], ["July", 7], ["October", 10]].forEach(([m, n]) => S.push(["Three books in " + m, "month=" + n + ";count=3"]));
  [["Older than you are", "pubBefore=1990"], ["Begun and finished in a day", "sameDay=yes"], ["A book you read before", "reread=yes"], ["A heart for it", "fav=yes"], ["Write notes on one", "notes=yes"], ["Next in a series", "series=yes"], ["Over 500 pages", "pagesMin=500"], ["Five stories", "kind=story;count=5"]].forEach(x => S.push(x));
  ["Read outside", "Read by candlelight", "Read past midnight", "A book from a shop's window", "Read on a train", "Read with a cat near", "Tea and one whole chapter", "A cover you'd hang up", "Read before breakfast", "Finish one in the rain", "A book someone online loved", "Read one aloud to the dog", "A library book", "Read in the bath", "No phone for an hour", "Pick one with your eyes shut", "A book with a map in it"].forEach(t => S.push([t, ""]));
  const rnd = seededRnd(7); for (let i = S.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [S[i], S[j]] = [S[j], S[i]]; } return S.slice(0, 100); };
SHOTS["ch-giant"] = { async at(dev) {
  signedIn(); const at = Date.now(), from = dayBackOf(150), S = gbSeed(), sq = S.map(([t, r]) => ({ t, r, sw: 0, me: null, at })); if (sq.length !== 100) throw new Error(sq.length + " squares");
  /* some ticked by hand, so a line stands in it */
  [30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 3, 16, 52, 77, 81].forEach(i => { sq[i].me = { d: dayBackOf(3) }; });
  quests.gbingo = { id: at, from, to: from.slice(0, 4) + "-12-31", n: 10, sq, at };
  const mine = sq.findIndex((s, i) => !s.r && !s.me && i >= 40); sqOpenSet("gb", at, mine >= 0 ? mine : 0); settings.gbLn = "r" + Math.floor(Math.max(0, mine) / 10); gbCheck();
  await chBand(3, ".qgbingo"); const c = need(".qgbingo"), cell = c.closest(".qcell"); await place(cell, 20);
  const map = need(".gbmap", c); await place(map, 30); const w = cell.getBoundingClientRect(), y = map.getBoundingClientRect(), z = need(".gbwrap", c).getBoundingClientRect(), sh = need(".gbsheet", c); sh.style.display = "none";
  return { clip: gameBox({ x: w.left, y: y.top - 26, w: w.width, h: z.bottom + 8 - y.top + 26 }, dev, { top: 0 }), spots: { map, tick: need(".gbm.on", c), sq: need(".gbtile.sel", c) } };
} };
SHOTS["ch-giantsq"] = { async at(dev) {
  await SHOTS["ch-giant"].at(dev); const c = need(".qgbingo"), say = need(".gbsheet", c), near = need(".lnear", c); say.style.display = ""; say.style.position = "static"; await place(near, 20);
  const w = c.closest(".qcell").getBoundingClientRect(), y = near.getBoundingClientRect(), z = say.getBoundingClientRect();
  return { clip: gameBox({ x: w.left, y: y.top - 8, w: w.width, h: z.bottom + 14 - y.top + 8 }, dev, { top: 0 }), spots: { near: need("[data-lnear]", near), mine: need("[data-gbmine]", say), swap: need("[data-gbswap]", say) } };
} };
SHOTS["ch-giantask"] = { async at(dev) {
  signedIn(); delete quests.gbingo; await chBand(3, ".qgbingo"); const c = need(".qgbingo"), cell = c.closest(".qcell"), b = need("[data-gbask]", c); await place(cell, 20);
  const x = cell.getBoundingClientRect(), z = b.getBoundingClientRect();
  return { clip: gameBox({ x: x.left, y: x.top, w: x.width, h: z.bottom + 18 - x.top }, dev), spots: { ask: b } };
} };

/* 🧩 The locked library: four people, some words struck; its 🤥 Quick case; 📁 a case of the casebook in play */
const peopleSeed = () => { [["The Lantern Keeper", ["Wren Tolliver", "Isolde Marsh", "Anton Bell"]], ["The Cinder Atlas", ["Wren Tolliver", "Isolde Marsh", "Anton Bell"]], ["The Orchard Cipher", ["Pascal Orme", "Greta Lindqvist"]], ["Quill and Marrow", ["Pascal Orme", "Greta Lindqvist"]]].forEach(([t, c]) => { books.find(b => b.title === t).characters = c; }); LC_CAST = {}; };
SHOTS["ch-lc"] = { async at(dev) {
  gcSeed(); peopleSeed(); settings.lcSize = dev === "ph" ? 3 : 4; settings.lcHouse = "0"; LC_PEN = false; LC_FOLD = false; LC_FOLD_SET = true; diced(() => lcDeal()); const s = arcSlot("lc");
  /* a notebook begun: two words struck in three rows, one row settled, a word ringed, two clues crossed off */
  const wrong = (cat, si) => [...Array(s.n).keys()].filter(e => s.sol[cat][si] !== e);
  lcStrike(s, "R", 2, wrong("R", 2)[0]); lcStrike(s, "R", 1, wrong("R", 1)[0]); wrong("B", 0).forEach(e => lcStrike(s, "B", 0, e));
  s.mb = ["R|1|" + s.sol.R[1]]; s.dn = [0]; await gameAt("lc");
  const views = need(".lcviews"), clue = need("[data-lcclue]"), word = need(".lcg .lcc.x");
  if (dev === "ph") { LC_FOLD = true; need("#lcClues").classList.add("fold"); await wait(200); await place(need(".lcg"), 20); window.scrollBy(0, need(".lcg").getBoundingClientRect().top - need("#lcClues").getBoundingClientRect().bottom - 12); await wait(300); } else await place(views, 20);
  const p = need(".gpanel").getBoundingClientRect(), t = (dev === "ph" ? need("#lcClues") : views).getBoundingClientRect(), z = need(dev === "ph" ? "[data-lcnext]" : ".lcfoot").getBoundingClientRect();
  return { clip: gameBox({ x: p.left, y: t.top, w: p.width, h: Math.min(z.bottom + 12, innerHeight - (dev === "ph" ? 76 : 4)) - t.top }, dev), spots: { clues: dev === "ph" ? need("[data-lcfold]") : clue, word, maybe: need("[data-lcpen]"), next: need("[data-lcnext]") } };
} };
SHOTS["ch-quick"] = { async at(dev) {
  gcSeed(); peopleSeed(); settings.lcHouse = "0"; diced(() => lcqDeal()); await gameAt("lcq");
  need(".lcqs").style.gridTemplateColumns = "repeat(auto-fit,minmax(min(280px,100%),1fr))"; await wait(100); const v = need(".lcviews"), q0 = need(".lcq"); await place(v, 20);
  return { clip: gameBox([v, q0], dev), spots: { plain: need("[data-caseplain]"), liar: need("[data-lcq]"), found: need(".lcqfound") } };
} };
const CASE = { title: "The Clock on the Landing", victim: "Sir Edmund Vale", cul: "C", torn: 3, open: "Sir Edmund Vale was found at the foot of the lighthouse stair at ten past nine. Four people were in the house.",
  sus: [{ k: "A", nm: "Wren Tolliver", role: "the keeper's niece", claim: "I was trimming the lamp from eight until the alarm.", motive: "He meant to sell the light." }, { k: "B", nm: "Pascal Orme", role: "a surveyor", claim: "I was out on the rocks, measuring the tide.", motive: "He had found a mistake in the survey." },
    { k: "C", nm: "Greta Lindqvist", role: "the housekeeper", claim: "I was in the kitchen all evening and heard nothing.", motive: "She was left out of the will." }, { k: "D", nm: "Anton Bell", role: "an old friend", claim: "I went up to bed at half past eight with a headache.", motive: "He owed Sir Edmund a great deal of money." }],
  ev: [{ kind: "log", title: "The lamp log", text: "20.00 lamp lit. 21.00 trimmed. 21.10 alarm heard. All in one hand, W.T.", clr: ["A"], imp: [] }, { kind: "note", title: "A kitchen list", text: "Eggs. Flour. Candles.", clr: [], imp: ["C"] }, { kind: "ticket", title: "A ferry ticket", text: "Saltmere, return.", clr: [], imp: [] },
    { kind: "letter", title: "A letter, unsigned", text: "The tide table was wrong.", clr: ["B"], imp: [] }, { kind: "receipt", title: "A chemist's bill", text: "Sleeping powder, one.", clr: ["D"], imp: [] }, { kind: "statement", title: "The boatman's word", text: "I saw a light in the kitchen go out at nine.", clr: [], imp: ["C"] }], sol: "An invented solution." };
SHOTS["ch-cbk"] = { async at(dev) {
  signedIn(); gcSeed(); CBK_VIEW = "case"; const id = idOf("The Lantern Keeper"), at = 5, k = (n, t, res) => ({ t: n, made: Date.now() - n * 864e5, world: { id: idOf(t), title: t }, who: [], case: Object.assign({}, CASE, { title: n === 1 ? CASE.title : "The Second Key" }), res });
  cbkBook = { g1: k(1, "The Lantern Keeper", null), g2: k(9, "The Hollow Tide", { won: true, pay: 45 }) };
  arcPut("cbk", { stage: "play", id: "g1", case: Object.assign({}, CASE, { torn: 2 }), world: { id, title: "The Lantern Keeper" }, who: CASE.sus, open: [0], acc: [], why: { A: 0 }, over: false, won: false, at });
  await gameAt("cbk"); const v = need(".cbkviews"), ev = $$("[data-cbkturn]"), pay = need(".cbkpay");
  const torn = ev.find(e => /torn/.test(e.textContent)), top = $$(".cbklbl")[dev === "ph" ? 1 : 0]; await place(top, dev === "ph" ? 12 : 4);
  const p = need(".gpanel").getBoundingClientRect(), t = top.getBoundingClientRect(), z = torn.getBoundingClientRect();
  return { clip: gameBox({ x: p.left, y: t.top, w: p.width, h: z.bottom - t.top }, dev, { top: 4 }), spots: { book: vis($('[data-cbkview="book"]')), turn: ev[0], torn } };
} };

/* the casebook before a case is written: the book found by its name, and a harder case */
SHOTS["ch-cbkset"] = { async at(dev) {
  signedIn(); gcSeed(); CBK_VIEW = "case"; const id = idOf("The Lantern Keeper"); cbkBook = {}; cbkFind = "lan"; settings.cbkBig = true;
  arcPut("cbk", { stage: "pick", big: true, world: { id, title: "The Lantern Keeper" }, who: CASE.sus.concat([{ nm: "Ida Marsh" }]).map(p => ({ nm: p.nm })), over: false, won: false, at: 5 });
  await gameAt("cbk"); const hard = need('[data-cbkbig="1"]'), find = need("#cbkFind"), write = need("[data-cbkwrite]"); await place(hard.parentElement, 12);
  return { clip: gameBox([hard.parentElement, find, write], dev, { top: 4 }), spots: { hard, find, write } };
} };

/* 📁 a case in four puzzles: a word in and the napkin open, then the four who say one thing each */
const c4At = k => { gcSeed(); peopleSeed(); settings.c4Size = 1; let s = null; const was = Math.random; for (let i = 0; i < 400; i++) { Math.random = seededRnd(20261219 + i); s = c4Deal(); if (s && s.st[0].k === "ptg" && s.st[1].k === k) break; } Math.random = was; C4_SEL = -1; s.st[0].done = 1; return s; };
SHOTS["ch-c4"] = { async at(dev) {
  const s = c4At("nap"); s.cur = 1; questSave(); await gameAt("c4"); const facts = need(".c4facts"), step = need(".c4step"); await place(facts, dev === "ph" ? 4 : 30);
  const ph = dev === "ph", spots = { gap: need(".c4row.on .c4gap"), ask: need(".c4ask"), fin: need(".c4row.fin") };
  return { clip: gameBox([facts, ph ? need(".c4ask") : step], dev, { top: 4 }), spots: ph ? spots : Object.assign(spots, { opts: need(".c4opts"), hint: need("[data-c4hint]") }) };
} };
SHOTS["ch-c4end"] = { async at(dev) {
  const s = c4At("nap"); s.st.forEach(x => { x.done = 1; }); s.cur = 3; questSave(); await gameAt("c4"); const ph = dev === "ph", facts = need(".c4facts"), who = need(".lcqs"); await place(ph ? need(".c4work .c4ask") : facts, ph ? 4 : 30);
  return { clip: gameBox(ph ? [need(".c4work .c4ask"), $$(".lcqc")[2]] : [facts, who], dev, { top: 4 }), spots: { liar: need("[data-c4acc]") } };
} };
/* 🚗 a drive of five legs, two of them pencilled */
SHOTS["ch-gwy"] = { async at(dev) {
  gcSeed(); settings.gwySize = 5; diced(() => gwyDeal()); const s = arcSlot("gwy"), st = gwySteps(s); s.tr = s.way.slice(0, st[1].to + 1); questSave();
  await gameAt("gwy"); const map = need("#gwyMap"), say = need(dev === "ph" ? ".gwystrip" : ".gwyrad"), ans = need(".gwyans"), hint = need("[data-gwyhint]"); await place(dev === "ph" ? map : say, dev === "ph" ? 4 : 30); const end = s.tr[s.tr.length - 1];
  const c = need('[data-gwyc="' + end + '"]').getBoundingClientRect(), z = need(".gwyst"), half = c.width * .3;
  return { clip: gameBox(dev === "ph" ? [map, say] : [map, say, ans, hint], dev, { top: 4 }), spots: { star: z, say: dev === "ph" ? say : $$(".gwysay li")[2], corner: { x: c.x + c.width / 2 - half, y: c.y + c.height / 2 - half, w: half * 2, h: half * 2 }, ans, hint } };
} };
/* 🏷 four covers, two of them priced by hand */
SHOTS["ch-ptg"] = { async at(dev) {
  gcSeed(); settings.ptgWay = "sums"; settings.ptgSize = 4; diced(() => ptgDeal()); const s = arcSlot("ptg"), ids = ["The Lantern Keeper", "Salt and Meridian", "The Orchard Cipher", "Paper Moons"].map(idOf); s.ids = ids; const a = s.L[s.ord[0]].a, b = s.L[s.ord[1]].a; s.w = { [a]: s.p[a], [b]: s.p[b] }; questSave();
  await gameAt("ptg"); const ls = need(".ptgls"), foot = need("[data-ptghint]"); await place(ls, 40); const li = $$(".ptgl"), mi = s.L.findIndex(x => x.s.length === 1);
  return { clip: gameBox([ls, need(".ptgans"), foot], dev, { top: 4 }), spots: { money: li[mi], line: li[mi === 1 ? 2 : 1], tag: $$(".ptgtag")[1], total: need("#ptgTot"), hint: foot } };
} };

/* the cover puzzles: 🔲 a board half filled, 🀄 a heap, 👀 a pair of pictures, 🎨 the palette */
const boardOf = async (k, sel, dev, top) => { const b = need(sel), t = top ? need(top) : b; await place(t, 20); return b; };
SHOTS["ch-nono"] = { async at(dev) {
  gcSeed(); settings.nonoSize = 10; const [c, r] = [10, 15]; let m = null, id = idOf("A Harbour of Small Lights"); m = await nonoMake(id, c, r); if (!m) throw new Error("that cover makes no board");
  const giv = nonoGivens(m.sol, c, r) || [], cells = [...m.sol].map((v, i) => i < c * 9 ? (v === "1" ? 1 : i % 3 ? 2 : 0) : 0); giv.forEach(i => { cells[i] = nonoGive(m, i); });
  arcPut("nono", { c, r, id, sol: m.sol, px: m.cols, giv, cells: cells.join(""), wait: false, err: "", over: false, moves: 0, at: 5 }); await gameAt("nono");
  const b = await boardOf("nono", "#nonoBoard", dev), say = need(".nonofoot"), rc = $$(".nonorc")[10], cc = $$(".nonocc")[0];
  return { clip: gameBox([b, say], dev), spots: { nums: rc, cells: $$("[data-nono]")[104], check: need("[data-nonocheck]"), next: need("[data-nonohint]") } };
} };
SHOTS["ch-cvt"] = { async at(dev) {
  gcSeed(); settings.cvtSize = "small"; diced(() => cvtDeal()); const s = arcSlot("cvt"); for (let i = 0; i < 2; i++) { const p = cvtFreePairs(s)[0]; cvtTake(s, p[0], p[1]); }
  const f = cvtFreePairs(s)[0]; s.sel = f[0]; await gameAt("cvt"); const b = await boardOf("cvt", ".cvtbox", dev);
  return { clip: gameBox([b, need(".cvtfoot")], dev), spots: { free: need(".cvtt.sel"), pair: need('[data-cvt="' + f[1] + '"]'), hint: need("[data-cvthint]") } };
} };
SHOTS["ch-spd"] = { async at(dev) {
  gcSeed(); const id = idOf("Night Trains to Nowhere"), g = await spdCover(id), src = g.getImageData(0, 0, SPD_W, SPD_H).data; const r = await spdPlan(src, 11, 5); if (r.plan.length < 5) throw new Error("no five changes");
  /* the glass over one that is found, and one more found further down */
  const at = r.plan.map((c, i) => [c.r[1] + c.r[3] / 2, i]).sort((x, y) => x[0] - y[0]).map(x => x[1]), i = at[0], c = r.plan[i].r;
  const s = arcPut("spd", { v: 2, n: 5, id, plan: r.plan, wait: false, err: "", found: [i, at[3]], hints: 0, miss: 1, ms: 47000, moves: 3, over: false, won: false, at: 5 }); quests.spdBest = { 5: 72000 };
  SPD_UP = { at: 5, k: "b" }; SPD_SAY = '<div class="hint spdtellin">✓ ' + esc(spdTold(r.plan[i])) + "</div>"; await gameAt("spd", 1200); const b = await boardOf("spd", "#spdPair", dev);
  const x = c[0] + c[2] / 2, y = c[1] + c[3] / 2; Object.assign(SPD_GLASS, { on: true, at: 5, x, y, cx: Math.max(.3, Math.min(.7, x)), cy: Math.max(.2, Math.min(.8, y)), stay: dev === "ph", finger: dev === "ph", no: 0 }); spdGlassDraw($("#main"), s);
  return { clip: gameBox([need("#spdLine"), b, need(".spdfoot")], dev), spots: { ring: $$('[data-spdpic="b"] > .spdrings .spdring').slice(-1)[0], glass: $$(".spdlens")[1], ...(dev === "ph" ? { flip: need("[data-spdflip]") } : {}), show: need("[data-spdhint]") } };
} };
SHOTS["ch-cm"] = { async at(dev) {
  gcSeed(); const ids = ["Night Trains to Nowhere", "The Orchard Cipher", "Paper Moons", "The Hollow Tide"].map(idOf);
  arcPut("cm", { flip: 1, id: ids[0], opts: [ids[2], ids[0], ids[3], ids[1]], main: ["#1e3a8a", "#facc15"], picked: "", n: 3, pot: 12, seen: [], over: false, won: false, at: 5 }); await gameAt("cm");
  const gq = need(".cmpot"), dots = need(".cmdots"), g = need(".slivcovs"); await place(gq, 20);
  return { clip: gameBox([gq, dots, g, need("[data-cmgive]")], dev), spots: { cmdots: dots.firstElementChild } };
} };

/* 🔡 a board of one series, some words ringed, a first letter shown, the secret still to find; a small one on the phone, with five words and drawn smaller, so its list and buttons fit the picture */
SHOTS["ch-ws"] = { async at(dev) {
  gcSeed(); const z = dev === "ph" ? "s" : "m", Z = WS_SIZES[z]; settings.wsSize = z; const W = ["LANTERN", "HARBOUR", "ORCHARD", "COMPASS", "WINTER", "MERIDIAN", "CIPHER", "WILLOW", "TIDE", "EMBER"].slice(0, dev === "ph" ? 5 : Z.k), from = { LANTERN: "The Lantern Year", HARBOUR: "Harbour of Small Lights", ORCHARD: "The Orchard Cipher", WINTER: "Willow, Winter" };
  const id = idOf("The Orchard Cipher"), b = diced(() => wsBuild([...W, "SALT"].map(w => ({ w, id, from: from[w] || "The Orchard Cipher" })), Z.n, z === "s")); if (b.placed.length !== W.length + 1) throw new Error("only " + b.placed.length + " words laid");
  const sec = b.placed.find(p => p.w === "SALT"), words = W.map(w => b.placed.find(p => p.w === w));
  arcPut("ws", { n: Z.n, z, grid: b.grid, words, found: ["LANTERN", "HARBOUR", "ORCHARD", "WINTER"], over: false, won: false, at: 5, name: "The Hollow Fen Mysteries", icon: "📚", hinted: ["COMPASS"], secret: { w: "SALT", cells: sec.cells, id, from: "Salt and Meridian", clue: "a word of “Salt and Meridian”, 4 letters, from S to T" }, sec: false });
  await gameAt("ws", 900); const fo = $("details.gopts:not([open])"), wrap = need(".wswrap"), pills = fo ? fo :  need("[data-wssize]").closest(".pills"), foot = need("[data-wshint]"); if (dev === "ph") need(".wsboard").style.cssText += "width:195px;flex:0 0 195px;margin:0 36px"; await place(pills, 20);
  return { clip: gameBox([pills, wrap, foot], dev), spots: { size: fo ? need("summary", fo) : need("[data-wssize].on"), ring: $$(".wsring")[0], list: $$(".wswords .got")[0], secret: $$(".wswords > .hint").slice(-1)[0], hint: foot } };
} };

/* 📚 Sort the shelves, a book lifted; 🥊 the knockout's first match */
SHOTS["ch-shv"] = { async at(dev) {
  books.forEach(b => { b.series = ""; b.seriesNum = ""; }); books.splice(books.findIndex(b => b.id === "guide-c1"), 1); settings.shvSize = 3; diced(() => shvDeal()); const s = arcSlot("shv"); s.sel = s.sh.findIndex(a => a.length);
  await gameAt("shv");
  /* a phone's picture leaves the middle shelves out, so the plates and the buttons are both in it */
  if (dev === "ph") { $$("[data-shvs]").slice(2, 4).forEach(e => { e.style.display = "none"; }); await wait(100); }
  const b = need(".shvboard"), top = need(".shvplates"); await place(top, 14); const x = b.getBoundingClientRect(), t = top.getBoundingClientRect();
  return { clip: gameBox([{ x: x.left, y: t.top, w: x.width, h: 10 }, need(".shvplates"), need(".shvfoot")], dev), spots: { lift: need(".shvb.up"), room: $$("[data-shvs]").find(e => !e.classList.contains("sel") && $$(".shvb", e).length < s.cap), keys: need(".shvpl"), back: need("[data-shvundo]") } };
} };
SHOTS["ch-wnx"] = { async at(dev) {
  gcSeed(); const B = ["A keeper counts the boats in each night, until one night there is a boat too many.", "Two map makers are paid to draw a coast that moves.", "A quiet year on a small island, told in letters that never arrive.", "A ledger of debts owed to the sea, and the clerk who has to collect them."];
  const want = ["A Harbour of Small Lights", "Ember Road", "The Cinder Atlas", "A Field Guide to Quiet", "The Glass Orchard", "Six Winters North", "The Salt Ledger", "A Year of Small Boats"].map(idOf);
  want.forEach((id, i) => { const b = at_(id); b.summary = B[i % 4]; if (!b.genres.length) b.genres = ["Fantasy"]; b.status = "want"; });
  arcPut("wnx", { tree: [want, [want[0], want[2], want[5], want[7]]], next: [], done: false, winner: "", at: 5 }); await gameAt("wnx");
  const a = need(".wnxpair"), t = need(".wnxtree"); await place(a, 14);
  return { clip: gameBox([a, t], dev), spots: { pick: need("[data-wnx]", a), tree: $$(".brcol", t)[1] } };
} };

/* 🚰 Pipes: a level's board before it is poured, and the three ways to be dealt one */
SHOTS["ch-pipes"] = { async at(dev) {
  gcSeed(); settings.piMode = "lv"; quests.piLv = 4; diced(() => piDeal()); await gameAt("pi");
  const b = need("#pipBoard"), w = need(".pipsizes"), go = need("[data-pipgo]"); await place(b, 20);
  const s = arcSlot("pi"), tile = k => need('[data-pip="' + k + '"]'), free = s.cells.findIndex((c, i) => i > s.c && c.k === "p" && !c.lock && !c.x && !c.vl && i % s.c > 0);
  return { clip: gameBox([b, go, w], dev, { top: 3 }), spots: { turn: tile(free), go, modes: need("[data-pimode]"), start: tile(s.start), end: tile(s.end) } };
} };
/* 🧺 The catching basket: the tree full, two falling, the fox with seven in the basket */
SHOTS["ch-basket"] = { async at(dev) {
  const ids = gcSeed(), gs = ["Fantasy", "Mystery", "Adventure", "Horror"]; ids.forEach((id, i) => { const b = books.find(z => z.id === id); b.genres = [gs[i % 4]]; b.status = "finished"; });
  diced(() => bskDeal()); await gameAt("kb"); await bskFetch(arcSlot("kb").bk); await wait(300);
  const cv = need("#bskCv"), G = BSKG, all = ids.map(id => G.bk.find(b => b.id === id)).filter(Boolean); CVG.now = null; cancelAnimationFrame(CVG.raf);
  G.on = true; G.rule = { k: "g", v: "Fantasy" }; G.turn = 0; G.t = 2.2; G.x = -.35; G.v = 1.3; G.got = 7; G.bad = 1; G.said = ""; bskSaid(G); G.inb = ["#2563eb", "#dc2626", "#0d9488", "#ca8a04", "#7c3aed", "#059669", "#db2777"]; G.sky = 0; G.skyT = 1;
  bskDraw(G, cv); G.tree.forEach((o, i) => { o.b = i === 2 ? null : all[(i * 3 + 1) % all.length]; o.t = 1; });
  G.fall = [{ b: all[0], x: -.4, y: 2.3, r: .12, w: 0, v: 1 }, { b: all[5 % all.length], x: 1.5, y: 1.7, r: -.15, w: 0, v: 1 }];
  const sign = need("#bskRule"); await place(sign, 20); bskDraw(G, cv);
  const r = cv.getBoundingClientRect(), u = r.width / CVG_W, X = v => r.left + r.width / 2 + v * u, Y = v => r.bottom - .28 * u - v * u;
  return { clip: gameBox([sign, cv], dev, { top: 3 }), spots: { sign, book: { left: X(-.75), top: Y(2.8), width: .7 * u, height: 1.2 * u }, fox: { left: X(G.x - .65), top: Y(1.45), width: 1.3 * u, height: 1.4 * u } } };
} };
/* ⛏ The dig: dig two, the hook on its way down, a stone in the way */
SHOTS["ch-dig"] = { async at(dev) {
  const ids = gcSeed(); ids.forEach((id, i) => { const b = books.find(z => z.id === id); b.status = "finished"; b.rating = [9.5, 8, 6.5, 5, 10, 7.5, 8.5, 4][i % 8]; b.pages = 120 + (i * 137) % 700; });
  books.push(Object.assign(blankBook("guide-dnf"), { title: "The Long Committee", author: "Nell Ashgrove", status: "reading", dnf: true, pages: 520 }));
  diced(() => digDeal()); const s = arcSlot("dig"); s.dig = 2; s.purse = 410; s.boom = 1; DIGG = digMake(s); await gameAt("dig"); await bskFetch(s.bk); await wait(300);
  const cv = need("#digCv"), G = DIGG; CVG.now = null; cancelAnimationFrame(CVG.raf);
  G.on = true; G.got = 250; G.left = 42; G.a = .5; G.L = 1.5; G.st = "out"; G.said = ""; digPaint(G);
  await place(cv, 20); digDraw(G, cv);
  const r = cv.getBoundingClientRect(), u = Math.min(r.width / CVG_W, r.height / (1.2 + DIG_DEEP)), X = v => r.left + r.width / 2 + v * u, Y = v => r.top + 1.2 * u + v * u, o = G.things.find(t => t.kind === "book" && t.tier === 0) || G.things[0];
  return { clip: gameBox([cv, need(".digbigb")], dev, { top: 3 }), spots: { hook: { left: X(Math.sin(G.a) * G.L) - .3 * u, top: Y(Math.cos(G.a) * G.L) - .3 * u, width: .6 * u, height: .6 * u },
    thing: { left: X(o.x - o.r), top: Y(digY(G, o) - o.r), width: o.r * 2 * u, height: o.r * 2.7 * u }, order: { left: r.left + u * .08, top: r.top + u * 1.24, width: u * 1.35, height: u * .3 }, clock: { left: r.left + u * .1, top: r.top + u * .08, width: u * 1.3, height: u * .55 }, sum: { left: r.right - u * 1.8, top: r.top + u * .08, width: u * 1.7, height: u * .75 }, big: need(".digbigb") } };
} };
/* deeper in the dig: a crack, a prop, a stone on its way down, a worn rope with something heavy on it; and what else that build has down there */
const digSeed = () => { const ids = gcSeed(); ids.forEach((id, i) => { const b = books.find(z => z.id === id); b.status = "finished"; b.rating = [9.5, 8, 6.5, 5, 10, 7.5, 8.5, 4][i % 8]; b.pages = 120 + (i * 137) % 700; }); return ids; };
const digStill = async (d, o, f) => { diced(() => digDeal()); const s = arcSlot("dig"); s.at = 1798000000123; Object.assign(s, { dig: d, phase: "dig", purse: 410 }, o || {}); DIGG = diced(() => digMake(s)); await gameAt("dig"); await bskFetch(s.bk); await wait(300);
  const cv = need("#digCv"), G = DIGG; CVG.now = null; cancelAnimationFrame(CVG.raf); G.on = true; G.got = 640; f(G); G.said = ""; digPaint(G); await place(cv, 20); digDraw(G, cv);
  const r = cv.getBoundingClientRect(), u = Math.min(r.width / CVG_W, r.height / (1.2 + DIG_DEEP)), at = (x, y, w, h) => ({ left: r.left + r.width / 2 + (x - w / 2) * u, top: r.top + 1.2 * u + (y - h / 2) * u, width: w * u, height: h * u }); return { cv, G, r, u, at }; };
SHOTS["ch-digdeep"] = { async at(dev) {
  digSeed(); const { cv, G, r, u, at } = await digStill(17, typeof DIG_BETS === "object" ? { bet: { d: 17, k: "clean", n: 610 } } : {}, G => {
    G.left = G.total * .45; G.roof[0].prop = true; G.wear = .62; G.a = -.42; G.L = 3.1; G.st = "in"; G.has = G.things.filter(o => o.kind === "book" && o.tier).sort((a, b) => b.w - a.w)[0]; const c = G.roof[G.roof.length - 2]; G.fall = [{ x: c.x, f: .5, r: .42, y: 1.15, v: 3, wait: 0, seed: .3, turn: .4 }];
    if (G.crabs) { G.crabs = [{ f: .34, x: 1.5, v: -.7, rest: 0, seed: .4 }]; digBurn(G); G.pops = []; G.bits = []; } });
  const c = G.roof[G.roof.length - 2], b = G.roof[0], spots = { crack: at(c.x, .3, .5, .7), prop: at(b.x, .3, 1, .7), rope: { left: r.right - u * 1.52, top: r.top + u * 1.24, width: u * 1.46, height: u * .3 }, let: need("[data-diglet]") };
  if (G.crabs) { spots.crab = at(1.5, digY(G, { f: .34 }), .7, .55); spots.lava = at(0, (digLavaY(G) + G.deep) / 2 + .1, 5, Math.max(.6, G.deep - digLavaY(G))); } if (G.bet) spots.bet = { left: r.left + u * .08, top: r.top + u * 1.6, width: u * 1.2, height: u * .3 };
  return { clip: gameBox([cv, need("[data-diglet]")], dev, { top: 3 }), spots };
} };
/* 👑 the Mole King, two hooks to go, and a stone on its way up */
SHOTS["ch-digking"] = { async at(dev) {
  digSeed(); const { cv, G, at } = await digStill(10, {}, G => { G.left = G.total * .6; G.boss.hp = 2; G.boss.x = .8; G.boss.v = -1; G.a = .22; G.L = 1.5; G.st = "out"; G.peb = [{ x: .55, y: 2.1, vx: -.6, vy: -2.4, t: 3 }]; });
  return { clip: gameBox([cv], dev, { top: 3 }), spots: { king: at(.8, digY(G, G.boss) - .25, 1.5, 1.7) } };
} };
/* 🗺 the map: two shafts, two camps, seven runs */
SHOTS["ch-digmap"] = { async at(dev) {
  digSeed(); settings.digMine = { was: 7340, day: 2, cart: 1, ice: 1, at: "", runs: 7, camp: { "": 20 }, deep: { "": 23, ice: 12 } };
  settings.digRuns = [[23, "", 52000], [14, "", 30100], [12, "ice", 27000], [19, "", 41000], [7, "ice", 9000], [21, "", 47700]].map((r, i) => ({ at: 1797000000000 + i * 9e7, s: r[1], m: "", n: r[0], g: r[2] }));
  settings.digView = "map"; slotClose("arc", "dig"); await gameAt("dig"); await wait(400);
  const pic = need(".digmap"), runs = $$(".digrun"), all = [...pic.querySelectorAll("path,text")], last = runs[dev === "ph" ? 1 : 2]; await place(pic, 60); const box0 = pic.getBoundingClientRect();
  return { clip: gameBox([pic, last], dev, { top: 3 }), spots: { shaft: all.find(e => e.getAttribute("stroke") === "#ffe2a0"), camp: pic.querySelector("g[transform]"), flag: all.find(e => /🚩/.test(e.textContent)), runs: runs[0] } };
} };
/* 🏔 the mine, partly built */
SHOTS["ch-digmine"] = { async at(dev) {
  const ids = gcSeed(); ids.forEach((id, i) => { const b = books.find(z => z.id === id); b.status = "finished"; b.rating = [9.5, 8, 6.5, 5][i % 4]; });
  settings.digMine = { was: 7340, day: 2, cart: 1, lamp: 1, ice: 1, city: 0, at: "", runs: 14 }; settings.digView = "mine"; slotClose("arc", "dig"); await gameAt("dig"); await wait(400);
  const pic = need(".digmine"), o = $$(".digcab .digoffer"); await place(pic, 60);
  return { clip: gameBox([pic, o[dev === "ph" ? 2 : 4]], dev, { top: 3 }), spots: { pic, box: need(".digcab .digpurse"), day: o[0], shaft: vis(o[3]) } };
} };
/* 🗄 the dig's cabinet, half filled; and a spark on a book in the pit */
SHOTS["ch-digcab"] = { async at(dev) {
  const ids = gcSeed(); ids.forEach((id, i) => { const b = books.find(z => z.id === id); b.status = "finished"; b.rating = [9.5, 8, 6.5, 5, 10, 7.5, 8.5, 4][i % 8]; });
  const by = k => ids.filter(id => digTier(books.find(b => b.id === id).rating) === k); settings.digCab = { d: by(0).slice(0, 3), g: by(1).slice(0, 7), s: by(2).slice(0, 2), c: by(3).slice(0, 1) }; settings.digView = "cab"; slotClose("arc", "dig");
  await gameAt("dig"); await wait(500); const r = $$(".digrow"); await place(r[0], 60);
  return { clip: gameBox([$(".digcab .hint"), r[dev === "ph" ? 1 : 2]], dev, { top: 3 }), spots: { row: need(".digrowh", r[0]), shelf: need(".digshelf", r[0]) } };
} };
/* ♦️ Last card: your turn, three that fit standing up */
SHOTS["ch-lastcard"] = { async at(dev) {
  const ids = gcSeed(), gs = ["Fantasy", "Mystery", "Adventure", "Horror"]; ids.forEach((id, i) => { const b = books.find(z => z.id === id); b.genres = [gs[i % 4]]; b.status = "finished"; b.rating = [9, 8, 7, 6, 8, 9, 5, 7][i % 8]; });
  for (let i = 0; i < 16; i++) books.push(Object.assign(blankBook("guide-cd" + i), { title: ["The Tin Lighthouse", "A Ledger of Rain", "Nine Quiet Doors", "The Paper Orchard"][i % 4] + (i > 3 ? " " + (1 + (i >> 2)) : ""), author: "Nell Ashgrove", status: "finished", pages: 220, rating: [8, 6, 9, 7][i % 4], genres: [gs[i % 4]] }));
  diced(() => crdDeal()); const s = arcSlot("crd"), bk = (g, n, t) => { const l = ids.map(id => books.find(z => z.id === id)).filter(z => z && z._cover !== null), b = l.find(z => z.title === t) || l[(n * 3 + g) % l.length]; return { k: "b", g, n, id: b ? b.id : "", t: b ? b.title : t }; };
  s.pile = [bk(0, 8, "Ember Road")]; s.col = 0; s.turn = 0; s.dir = 1;
  s.hands[0] = [bk(0, 6, "The Cinder Atlas"), bk(2, 8, "Six Winters North"), bk(1, 9, "The Salt Ledger"), { k: "seq", g: 0 }, { k: "re", g: -1 }, bk(3, 5, "A Field Guide to Quiet"), { k: "dnf", g: 2 }]; s.hands[3] = s.hands[3].slice(0, 1); s.hands[1] = s.hands[1].slice(0, 4);
  s.bub = { 1: "Drew a card", 2: "Played ⇄ Plot twist", 3: "Played 8 " + s.suits[0] }; s.talk = { 3: "One left. Purr." }; settings.crdRec = { n: 19, w: 6, run: 1, top: 3 }; await gameAt("crd");
  const t = need(".crd"); await place(t, 14);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { pile: need(".crdpile"), fit: need(".crdt .k-hc.k-on"), draw: need(".k-acts [data-crdtake]"), opps: need(".crdopp.k-top") } };
} };
/* 🐟 The pond: you at 260 pages, three to eat and two to keep away from */
SHOTS["ch-crdtables"] = { async at(dev) {
  const ids = gcSeed(), gs = ["Fantasy", "Mystery", "Adventure", "Horror"]; ids.forEach((id, i) => { const b = books.find(z => z.id === id); b.genres = [gs[i % 4]]; b.status = "finished"; b.rating = 9 - i % 5; });
  for (let i = 0; i < 16; i++) books.push(Object.assign(blankBook("guide-ct" + i), { title: "The Tin Lighthouse " + (i + 1), author: "Nell Ashgrove", status: "finished", pages: 120 + i * 30, dateFinished: (2023 + i % 4) + "-04-02", rating: 6 + i % 4, genres: [gs[i % 4]] }));
  slotClose("arc", "crd"); settings.crdWay = "tab"; settings.crdTabs = { 0: { w: 4, l: 3 }, 1: { w: 3, l: 5 }, 2: { w: 1, l: 2 } }; settings.crdTab = 2; await gameAt("crd"); const t = need("details.crdmoretabs"); if (!t.open) { t.open = true; await wait(400); } await place(t, 14);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { tables: need('[data-crdtab="2"]'), cut: need(".crdcut .pills") } };
} };
SHOTS["ch-crdbluff"] = { async at(dev) {
  const ids = gcSeed(), gs = ["Fantasy", "Mystery", "Adventure", "Horror"]; ids.forEach((id, i) => { const b = books.find(z => z.id === id); b.genres = [gs[i % 4]]; b.status = "finished"; b.rating = 9 - i % 5; });
  for (let i = 0; i < 16; i++) books.push(Object.assign(blankBook("guide-cb" + i), { title: "The Tin Lighthouse " + (i + 1), author: "Nell Ashgrove", status: "finished", pages: 220, rating: 6 + i % 4, genres: [gs[i % 4]] }));
  slotClose("arc", "crd"); settings.crdWay = "bluff"; diced(() => crdDeal()); const s = arcSlot("crd"), bk = (g, n, i) => { const b = books.find(z => z.id === ids[i]); return { k: "b", g, n, id: b.id, t: b.title }; };
  s.pile = [bk(0, 8, 1)]; s.col = 0; s.hands[0] = [bk(0, 6, 2), bk(2, 8, 3), bk(1, 9, 4), bk(3, 5, 5), bk(1, 7, 6)]; s.hands[3] = [bk(1, 5, 7), bk(3, 7, 0), bk(2, 9, 2)]; s.lies = { 1: [0, 1], 3: [2, 1] }; s.shown = { c: bk(3, 4, 5), lie: true, p: 3 };
  s.turn = 3; crdSaid(s, 3, 0, { n: 8, g: 1 }); delete s.fx; await gameAt("crd"); clearTimeout(CRD_T); const t = need(".crd"); await place(t, 14);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { bluff: need(".k-acts") } };
} };
SHOTS["ch-pond"] = { async at(dev) {
  const ids = gcSeed(); ids.forEach((id, i) => { const b = books.find(z => z.id === id); b.status = "finished"; b.pages = [120, 640, 180, 420, 90, 760, 230, 310][i % 8] + (i >> 3) * 17; });
  diced(() => pondDeal(1)); await gameAt("pond");
  const cv = need("#pondCv"), G = PONDG; CVG.now = null; cancelAnimationFrame(CVG.raf); await place(cv, dev === "ph" ? 74 : 20);
  diced(() => { for (let i = 0; i < 40 && G.fish.length < 6; i++) pondSpawn(G); });
  G.on = true; G.hold = false; G.lives = 2; G.x = 0; G.y = G.H * .52; const at = [[-.27, .3], [.28, .28], [.3, .62], [-.3, .72], [.02, .84], [0, .2]];
  G.fish.sort((a, b) => a.b.p - b.b.p).forEach((f, i) => { const p = at[i % 6]; f.x = p[0] * G.W; f.y = p[1] * G.H; f.dir = f.face = i % 2 ? -1 : 1; });
  try { pondDraw(G, cv); } catch (e) { throw new Error("pondDraw " + e.message); }
  const r = cv.getBoundingClientRect(), u = r.width / G.W, at2 = f => { const R = (f.r || .5) * 1.15; return { left: r.left + r.width / 2 + (f.x - R) * u, top: r.top + (f.y - R * .7) * u, width: 2 * R * u, height: 1.4 * R * u }; };
  const small = G.fish.find(f => f.b.p < G.S), big = G.fish.slice().reverse().find(f => f.b.p > G.S);
  return { clip: gameBox([cv], dev, { top: 3 }), spots: { you: at2({ x: G.x, y: G.y, r: pondR(G, G.S) }), small: small && at2(small), big: big && at2(big) } };
} };
/* ⚃ Dominoes: your turn, one tile for each end and one for both */
/* a shelf wide enough for the games that ask for many marked books: forty, in five genres */
const manySeed = () => {
  const ids = gcSeed(), gs = ["Fantasy", "Mystery", "Adventure", "Horror", "Romance"], au = ["Nell Ashgrove", "Hollis Graye", "Mira Vantwell", "Tobias Rennick"], end = i => dayBackOf(20 + i * 23);
  ids.forEach((id, i) => { const b = books.find(z => z.id === id); b.genres = [gs[i % 5]]; b.status = "finished"; b.rating = [9, 8, 7, 6, 8, 9, 5, 7][i % 8]; b.pages = 140 + (i * 67) % 560; b.readings = [{ id: "gmr" + i, start: end(i + 1), end: end(i) }]; });
  const more = ["The Tin Lighthouse", "A Ledger of Rain", "Nine Quiet Doors", "The Paper Orchard", "Low Water", "The Bell Under", "Winter Letters", "A Lamp for Ilse", "The Undertow", "Harbour Rules", "Seven Bells", "The Copper Road", "Smoke and Salt", "The Last Beacon", "Old Weather", "The Ferry House", "Small Hours", "The Long Field", "Quill and Ink", "The Map Room"];
  more.forEach((t, i) => { const id = "guide-dm" + i; books.push(Object.assign(blankBook(id), { title: t, author: au[i % 4], status: "finished", pages: 160 + (i * 83) % 520, rating: [8, 6, 9, 7][i % 4], genres: [gs[(i * 3 + 1) % 5]], readings: [{ id: "gmm" + i, start: end(i + 9), end: end(i + 8) }] })); const k = (i * 5 + 3) % 16; GC.push([t, GC[k][1], GC[(k + 7) % 16][2]]); coverCache.set(id, gcDraw(GC.length - 1)); ids.push(id); });
  slivKeys = new Set([...(slivKeys || []), ...ids]); return ids;
};
const sayTry = (s, n = 260) => { throw new Error(s + ": " + ($("#main").textContent || "").replace(/\s+/g, " ").slice(0, n)); };
SHOTS["ch-dominoes"] = { async at(dev) {
  manySeed(); diced(() => domDeal()); await gameAt("dom");
  for (let i = 0; i < 40 && $$("#main .dn-line [data-domlaid]").length < 6; i++) { const t = vis($(".dn-rack .dn-t.on")); if (t) { t.click(); await wait(350); const e = $(".dn-open.go"); if (e && $(".dn-t.sel")) { e.dispatchEvent(new MouseEvent("click", { bubbles: true })); } } else { const p = $("[data-domtake]:not(:disabled)"); if (p) p.click(); } await wait(700); }
  for (let i = 0; i < 12 && !$(".dn-rack .dn-t.on"); i++) { const p = $("[data-domtake]:not(:disabled)"); if (p) p.click(); await wait(600); }
  const t = need(".dn"); await place(t, 14); await wait(300);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { ends: need(".dn-open"), fit: $(".dn-rack .dn-t.on"), pile: need(".dn-pile"), rest: $(".dn-short") || $(".dn-box"), owl: need(".dn-seat") } };
} };
/* the yard in the middle of an order: one machine ready, one to be set going, a moth */
SHOTS["ch-works"] = { async at(dev) {
  manySeed(); settings.printShop = { in: { g: 300 }, out: { g: 100 }, b: { lamp: 1, cat: 1, vat: 1 }, lv: 8, rooms: { mark: "\u{1F989}" }, best: { d1: 3, d2: 3, d3: 2, d4: 1, d5: 3, d6: 2 }, t: 1 }; settings.prwGift = questToday(); diced(() => prwDeal(8, 0));
  await gameAt("prw"); need(".prw-shut [data-prwhold]").click(); const s = arcSlot("prw"); s.t = 41; s.done = 3; s.coins = 34; s.jar = 2; s.m[0].n = 2; s.m[1].t = 3; s.m[2].out = 1; s.m[3].n = 2; s.m[4].n = 1; s.m[2].n = 3; s.rag = 99; s.next = 99; s.rush = null; s.cat = 3; s.owl = { i: 0, t: 99, j: 0, z: 0 }; s.moths = [{ id: 1, i: 1, t: 99, x: .9, from: .4, fly: .5 }]; if (PRWG.raf) cancelAnimationFrame(PRWG.raf); PRWG.on = true;
  const y = s.y, gr = prwGrow(s), land = need("#prwLand"); y.beds = [gr * .3, gr * .75, 0, gr + 2, gr + 3, gr * .55]; y.well = 2; y.got = { q: 2, w: 1 }; Object.assign(y.geese[0], { x: 23, y: 37, d: 1, eat: 1, bed: 3, go: 0 }); Object.assign(y.geese[1], { x: 74, y: 44, d: -1, q: 1, go: 1 }); y.lie = [{ id: 1, k: "q", x: 52, y: 45, t: 2 }, { id: 2, k: "q", x: 85, y: 45, t: 2 }, { id: 3, k: "w", x: 80, y: 23, t: 2 }];
  prwPaint(); prwDraw(s, PRWG, 700); prwMoths(s, need("#prwBox"), 700); await wait(200);
  const at = (u, v, w, h) => ({ getBoundingClientRect: () => { const r = land.getBoundingClientRect(), k = r.width / 100; return { left: r.left + (u - w / 2) * k, top: r.top + (v - h / 2) * k, right: r.left + (u + w / 2) * k, bottom: r.top + (v + h / 2) * k, width: w * k, height: h * k, x: r.left + (u - w / 2) * k, y: r.top + (v - h / 2) * k }; } });
  const t = need("#prwBox"); await place(t, 14);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { go: need(".prw-m.go .prw-b"), out: need(".prw-m.out .prw-b"), moth: need(".prw-moth"), bed: at(...PRW_BED[2], 13, 9), well: at(PRW_WELL[0], PRW_WELL[1], 13, 18), goose: at(74, 40, 13, 13) } };
} };
/* a duel a few turns in, a card lifted */
SHOTS["ch-quills"] = { async at(dev) {
  manySeed(); slotClose("arc", "dul"); settings.duel = { top: 2, won: { r0: "twin", r1: "splash" }, out: {}, tw: "thunder", t: 1 }; window.DUL_SHOW = 1; diced(() => dulDeal(2)); DUL_FULLS = dev === "ph"; const G = arcSlot("dul").G;
  Object.assign(G.you, { pg: 21, edge: 2, worm: 0, spine: 0, plot: 7, hand: ["tome", "tea", "worms", "cover"], last: "spine", np: 4 }); Object.assign(G.riv, { pg: 19, cover: 2, cut: 2, spine: 2, plot: 5, last: "thorn", np: 3 }); G.n = 4; G.log = ["You: Cracked spine. The Cat [crack] +2.", "The Cat: Thorn binding. [shield] 2, [thorn] 2."]; G.did = { you: ["The Cat [crack] +2"], riv: ["[shield] 2", "[thorn] 2"] }; G.riv.hand = ["tome", "jab", "tea", "nib"]; G.down = 0; DUL_LIFT = 0;
  await gameAt("dul"); await wait(900); DUL_ANIM = { at: arcSlot("dul").at, pg1: 21, pg0: 19, np1: 4, np0: 3, hand: 4 }; dulPaint(); await wait(300); const c = need(".dul-tbl"); if (dev !== "ph") await place(c, 14); await wait(200);
  return { clip: gameBox([dev === "ph" ? need(".dulfull") : c], dev, { top: 3 }), spots: {} };
} };
/* the row of rivals */
SHOTS["ch-quillrow"] = { async at(dev) {
  manySeed(); slotClose("arc", "dul"); settings.duel = { top: 3, won: { r0: "twin", r1: "splash", r2: "tome" }, out: {}, seals: { 0: 6, 1: 2, 2: 4 }, night: 5, t: 1 }; await gameAt("dul"); await wait(600); const c = need(".dul-row"), b = need(".dul-nightbar"); await place(b, 14); await wait(200);
  return { clip: gameBox([b, c], dev, { top: 3 }), spots: { next: need(".dul-rv.next"), night: b, wax: need(".dul-rv .dul-waxes") } };
} };
/* the village: a big wolf held by two, others at work */
SHOTS["ch-village"] = { async at(dev) {
  window.MEND_THREE = MEND_SRC[0]; manySeed(); slotClose("arc", "vil"); settings.owlVil = { in: {}, out: {}, b: {}, best: { a0: 1, a1: 1, a2: 1 }, t: 1 }; vilDeal(3); VIL_FULL = dev === "ph"; window.VIL_SHOW = 1; await gameAt("vil"); const cd = document.querySelector(".vil-card"); if (cd) cd.remove();
  for (let i = 0; i < 80 && !(VILV && VILV.canvas.isConnected); i++) await wait(250); if (!VILV) throw new Error("the 3D engine did not load"); let n = 7; const G = VILG; G.rnd = () => (n = (n * 16807) % 2147483647) / 2147483647; G.t = 90; G.made = 62; G.ppl.forEach((p, i) => { p.hun = 10 + i * 4; p.w = i * 1.3; });
  const g = (i, x, y, hp) => Object.assign(G.ppl[i], { guard: true, job: "guard", x, y, px: x, py: y, hp }); g(0, 262, 212, 88); g(1, 300, 214, 56);
  const w = (i, job, x, y) => Object.assign(G.ppl[i], { job, x, y, px: x, py: y }); w(2, "build", 196, 152); w(3, "build", 240, 156); w(4, "farm", 60, 236); w(5, "farm", 84, 220); Object.assign(G.ppl[6], { hp: 26, heal: true, x: 146, y: 72 });
  G.wolves = [{ x: 281, y: 224, hp: 170, max: 260, big: true, on: 2 }]; VIL_ON = false; const c = need("#vilBox"); await place(c, 14); await wait(400); if (VIL_RAF) cancelAnimationFrame(VIL_RAF); VIL_RAF = 0; VIL_ON = true; G.sayT = 0; vilWords(G); vilBar(); VIL_ON = false; VILV.size(); for (let i = 0; i < 30; i++) VILV.draw(G, null); await wait(200); VILV.draw(G, null);
  return { clip: gameBox([c], dev, { top: 3 }), spots: { bar: need("#vilBtns") } };
} };
/* inside: a room and its shelves */
SHOTS["ch-vilroom"] = { async at(dev) {
  manySeed(); slotClose("arc", "vil"); settings.owlVil = { in: { g: 96 }, out: {}, b: {}, best: { a0: 1, b0: 1, a1: 1 }, rooms: {}, t: 1 }; const R = [vilRow(0), vilRow(1)]; settings.owlVil.rooms = { 0: [[R[0].t, R[0].ids]], 1: [[R[1].t, R[1].ids]] }; settings.owlVil.owls = { v: [["Wren", "build", 4], ["Tansy", "farm", 2]], gone: [] }; VIL_IN = 0; await gameAt("vil"); await wait(700);
  const a = [...document.querySelectorAll(".vil-room")]; await place(a[0], 14); await wait(300);
  return { clip: gameBox(a, dev, { top: 3 }), spots: {} };
} };
/* the library so far, the clearings and what the coins buy */
SHOTS["ch-vilhall"] = { async at(dev) {
  manySeed(); slotClose("arc", "vil"); settings.owlVil = { in: { g: 96 }, out: {}, b: { hammer: 1 }, best: { a0: 1, b0: 1, c0: 1, t0: 9862, a1: 1 }, owls: { v: [["Wren", "build", 4], ["Tansy", "farm", 2], ["Pip", "fast", 1], ["Moss", "brave", 1]], gone: [] }, t: 1 }; VIL_IN = false; await gameAt("vil"); await wait(500);
  const a = need(".vil-lib"), l = need(".run-lvs"), b = need(".vil-shop"); await place(dev === "ph" ? b : a, 14); await wait(300);
  return { clip: gameBox(dev === "ph" ? [b] : [a, l, b], dev, { top: 3 }), spots: { buy: need('[data-vilbuy="soil"]') } };
} };
/* a run over the spines, a jump at a lamp, stopped where it is */
SHOTS["ch-spines"] = { async at(dev) {
  manySeed(); settings.spnThumbT = 1; settings.spnThumbK = 0; diced(() => spnDeal(1)); const s = arcSlot("run"); await gameAt("run"); SPN_ON = false; const G = spnSim(s); G.t = 1.9; spnMove(G.W, G.t); Object.assign(G, { x: 15.4, y: 4.7, vy: 3, vx: 6, ground: false, face: 1, cp: 1, cx: 15.4, cy: 3.9 }); G.got = new Set([0, 1, 2]);
  const c = need("#spnCv"), T = () => ({ bk: spnBk(s), sg: s.sg, on: true, scarf: 0, lx: c._lx, rx: c._rx }); if (CVG.raf) cancelAnimationFrame(CVG.raf); CVG.now = null; spnDraw(G, c, T()); await place(c, 14); await wait(900); spnDraw(G, c, T());
  return { clip: gameBox([c], dev, { top: 3 }), spots: { again: need("[data-runre]") } };
} };
/* whose books, the shelves to choose from, who does the running, the map */
const spnSeed = () => { manySeed(); slotClose("arc", "run"); settings.spnShelf = { in: { g: 300 }, out: {}, b: { two: 1, n_lights: 1, n_bed: 1, n_table: 1, n_candle: 1, n_rug: 1, n_watch: 1, n_shelf: 1, n_pot: 1, n_stamp: 1 }, best: { a0: 1, b0: 1, c0: 1, q0: 9952.6, d0: 1, a1: 1, a2: 1, c2: 1, a3: 1, long: 148 }, lg: { [spnToday()]: 96 }, map: {}, gh: { 0: { q: 9952.6, s: "" } }, t: 1 }; spnRowsAll().slice(0, 3).forEach((g, i) => { settings.spnShelf.map[spnRowKey(g.k)] = 3 - i; }); };
SHOTS["ch-spinehall"] = { async at(dev) {
  spnSeed(); await gameAt("run"); await wait(500); const a = need(".run-on"), b = need(".run-mapb"); await place(a, dev === "pc" ? 62 : 14); await wait(300);
  return { clip: gameBox([a, b], dev, { top: 3 }), spots: { rows: a, one: need("[data-runone]"), map: b } };
} };
/* the nest, and what there is to buy for it */
SHOTS["ch-spinenest"] = { async at(dev) {
  spnSeed(); await gameAt("run"); await wait(700); const a = need("#spnPic"), b = need(".run-things"); await place(a, dev === "pc" ? 62 : 14); await wait(300);
  return { clip: gameBox([a, b], dev, { top: 3 }), spots: { buy: need("[data-runbuy^=n_]") } };
} };
/* the study a few locks in: the candle lit, the clock open, the lens in the pocket; and its shelf seen close */
const studySeed = async () => { manySeed(); diced(() => stdDeal()); const s = arcSlot("std"); s.L = STD_OLD.slice(); s.f = { coat: 1, paper: 1, candle: 1, read: 1, clock: 1, drawer: 1 }; s.bag = ["letter", "lens"];  s.set = s.time.slice(); s.said = "The lock turns. In the drawer lies a lens."; return s; };
SHOTS["ch-study"] = { async at(dev) {
  await studySeed(); await gameAt("std"); const t = need("#stdBox"); await place(t, 14); await wait(400);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { coat: need('[data-stdgo="coat"]'), shelf: need('[data-stdgo="shelf"]'), bag: need(".std-bag"), hint: need("[data-stdhelp]") } };
} };
SHOTS["ch-studynear"] = { async at(dev) {
  const s = await studySeed(); s.see = "clock"; s.said = "It has stopped. The hands can be moved."; s.f.clock = 0; await gameAt("std"); const t = need("#stdBox"); await place(t, 14); await wait(300);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { turn: need("[data-stdturn]") } };
} };
/* the desk with three readers, one book lent and one brought back, one in your hand */
const deskSeed = () => { manySeed(); books.forEach((b, i) => { if (!isColl(b) && i % 5 === 0) { b.series = "The Harbour Books"; b.seriesNum = String(1 + (i / 5) % 6); } }); };
SHOTS["ch-desk"] = { async at(dev) {
  deskSeed(); settings.deskShop = { in: { g: 340 }, out: { g: 40 }, b: { plant: 1, clock: 1, rug: 1, cat: 1, tea: 1 }, day: 5, best: { d1: 3, d2: 2 }, folk: { 1: 3 }, t: 1 }; diced(() => dskDeal()); DSK_FULL = false;
  await gameAt("dsk"); const s = arcSlot("dsk"); DSKG = { at: s.at, on: true, last: 0 }; if (DSKG.raf) cancelAnimationFrame(DSKG.raf);
  diced(() => { for (let k = 0; k < 400 && s.q.length < 3; k++) { dskStep(s, .1); s.q.forEach(r => { r.b = Math.max(.35, r.b); }); } }); s.next = 99; [.9, .55, .3].forEach((v, i) => { if (s.q[i]) s.q[i].b = v; });
  const lent = s.shelf[7]; lent.out = 1; s.box = [lent.id]; s.say = ""; const r = s.q.find(z => s.shelf.some(b => !b.out && dskFits(z.w, b))) || s.q[0]; dskPull(s, (s.shelf.find(b => !b.out && dskFits(r.w, b)) || s.shelf[0]).id); dskPaint(); await wait(900); if (DSKG.raf) cancelAnimationFrame(DSKG.raf); dskPaint(); await wait(300);
  const t = need("#dskBox"); await place(t, 14);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { who: need(".dsk-r q"), shelf: need(".dsk-sp.held"), ink: need("[data-dskink]"), box: need(".dsk-box") } };
} };
SHOTS["ch-deskroom"] = { async at(dev) {
  deskSeed(); settings.deskShop = { in: { g: 840 }, out: { g: 500 }, b: { plant: 1, clock: 1, lamp: 1, bench: 1, rug: 1 }, day: 6, best: { d1: 3, d2: 2, d3: 3, d4: 1, d5: 3 }, t: 1 }; slotClose("arc", "dsk"); DSK_ROOM = true;
  await gameAt("dsk"); renderChallenges(); await wait(400); const t = need(".dsk-sell"), r = need(".digpurse"); await place(t, 62);
  return { clip: gameBox([t, r], dev, { top: 3 }), spots: { room: t } };
} };
/* two towers, a few turns in, a book from the pile in your hand */
SHOTS["ch-tower"] = { async at(dev) {
  manySeed(); books.forEach((b, i) => { if (!isColl(b)) b.pages = 96 + i * 17; }); settings.twrLv = 1; settings.twrRec = {}; diced(() => { twrDeal(); const s = arcSlot("twr"); s.turn = 0; for (let k = 0; k < 14 && !s.over; k++) twrTurn(s, s.turn, twrThink(s, s.turn, 2)); s.turn = 0; });
  await gameAt("twr"); const t = need(".twr"); await place(t, 14);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { pile: need('[data-twrtake="pile"]'), thrown: need('[data-twrtake="thrown"]'), mine: need(".twr-t:not(.owl)"), owl: need(".twr-t.owl") } };
} };
/* the duel, your turn to ask */
SHOTS["ch-twenty"] = { async at(dev) {
  manySeed(); settings.tqLv = 0; diced(() => tqDeal()); await gameAt("tq");
  const tile = i => $$("#main [data-tqtile]")[i]; if (!tile(4)) sayTry("no covers");
  tile(4).click(); await wait(400); need("[data-tqhide]").click(); await wait(1500);
  const s = arcSlot("tq"); for (let i = 0; i < 8 && s.turn === 1; i++) { const y = $$("[data-tqsay]"); if (!y.length) break; for (const b of y) { b.click(); await wait(500); if (arcSlot("tq").turn !== 1) break; } await wait(900); }
  if ($("#tqGo")) { $("#tqGo").click(); await wait(2200); } for (let i = 0; i < 6 && arcSlot("tq").turn === 1; i++) { for (const b of $$("[data-tqsay]")) { b.click(); await wait(500); if (arcSlot("tq").turn !== 1) break; } await wait(900); }
  const seat = need(".tqseat"), grid = need(".gwgrid"), kinds = need(".tqkinds"), go = need("#tqGo"); await place(seat, dev === "ph" ? 70 : 14); await wait(300);
  const m = need("#main").getBoundingClientRect(), r = box([seat, grid, kinds, go], 0);
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - (dev === "ph" ? 62 : 4)) }, dev === "ph" ? 4 : 10), spots: { mine: need(".gwgrid .mine"), ask: kinds, race: need(".tqrace") } };
} };
/* by candlelight, one pair found and one tile up */
SHOTS["ch-pairs"] = { async at(dev) {
  gcSeed(); settings.prSize = 8; settings.prWay = "wax"; diced(() => prDeal()); await gameAt("pr"); const s = arcSlot("pr"); if (!s) sayTry("no board");
  const t = i => $$(".prgrid button")[i], a = s.tiles.findIndex((x, i) => s.tiles.some((y, j) => j > i && prOf(y) === prOf(x))), b = s.tiles.findIndex((y, j) => j > a && prOf(y) === prOf(s.tiles[a]));
  t(a).click(); await wait(500); t(b).click(); await wait(1400); const c2 = s.tiles.findIndex((x, i) => i !== a && i !== b); t(c2).click(); await wait(700);
  const g = need(".prgrid"), box_ = g.closest(".prdark") || g; await place(box_, dev === "ph" ? 74 : 14); await wait(200);
  return { clip: gameBox([box_], dev, { top: 3 }), spots: { found: t(a), candle: box_ === g ? null : box_.firstElementChild } };
} };
/* a heap by kin, one free tile pressed */
SHOTS["ch-kin"] = { async at(dev) {
  const ids = manySeed(); ids.forEach((id, i) => { if (i % 3 === 0) { const b = books.find(z => z.id === id); b.series = "Tidewater"; b.seriesNum = 1 + i / 3; } }); diced(() => cvtDeal()); await gameAt("cvt");
  const h = need("#cvtHeap"), all = $$(".cvtt:not(.off)", h); let on = null; for (const t of all) { const i = t.dataset.cvt; $('[data-cvt="' + i + '"]').click(); await wait(250); if ($$("#cvtHeap .hint").length || $("#cvtHeap .cvtpay")) { on = i; break; } }
  const top = need(".cvt"); await place(top, dev === "ph" ? 74 : 14); await wait(300);
  return { clip: gameBox([top], dev, { top: 3 }), spots: { tile: on ? $('[data-cvt="' + on + '"]') : $(".cvtt:not(.off)"), bar: $(".cvtscore"), back: $("#cvtBack") || $("[data-cvtback]") } };
} };
/* the board of numbers, a square chosen and maybes in it */
SHOTS["ch-sudoku"] = { async at(dev) {
  manySeed(); await gameAt("nsd"); const d = vis($("[data-nsdeal]")) || vis($('#main [data-arcdeal="nsd"]')) || vis($("#main .btn.pri")); if (d) d.click(); await wait(1500);
  const sq = $$("[data-ns]"); if (!sq.length) sayTry("no sudoku"); const pen = need('[data-sdkpen="nsd"]'); $$("[data-ns]")[3].click(); await wait(250); need('[data-sdkpen="nsd"]').click(); await wait(250);
  const keys = () => $$("#main [data-nsput],#main [data-sdkput],#main .gspick button,#main .sdkkeys button"); for (const k of [1, 4, 6]) { const b = keys()[k]; if (b) { b.click(); await wait(200); } }
  const grid = $("[data-ns]").parentElement, tools = need(".sdktools"), hint = need('[data-sdkhint="nsd"]'); await place(grid, dev === "ph" ? 74 : 14); await wait(200);
  return { clip: gameBox([grid, tools, hint], dev, { top: 3 }), spots: { square: $("[data-ns].sel"), key: keys()[4], maybe: need('[data-sdkpen="nsd"]'), hint } };
} };
/* the shop's scales: a few weighings done */
SHOTS["ch-scales"] = { async at(dev) {
  manySeed(); delete settings.ptgWay; settings.ptgSize = 5; diced(() => ptgDeal()); await gameAt("ptg"); await wait(500);
  const bx = () => vis($("#main .wgh")); if (!bx()) sayTry("no scales");
  const put = async i => { $('[data-wgh="' + i + '"]').click(); await wait(300); }, go = async () => { need("[data-wghgo]").click(); await wait(1100); };
  await put(0); await put(1); await go(); await put(0); await put(1); await put(2); await put(3); await go();
  await place(bx(), dev === "ph" ? 74 : 14); return { clip: gameBox([bx()], dev, { top: 3 }), spots: { pans: need(".wghbox"), table: need(".wghtab"), weigh: need("[data-wghgo]"), name: need("[data-wghname]"), log: $(".wghlog") } };
} };
/* a square of the worm's floor, k of a square wider all round */
const wormCell = cv => { const r = cv.getBoundingClientRect(), c = Math.min(r.width / (WORM_C + 1), r.height / (WORM_R + 1)), ox = (r.width - WORM_C * c) / 2, oy = (r.height - WORM_R * c) / 2; return (x, y, k) => ({ left: r.left + ox + (x - (k || 0)) * c, top: r.top + oy + (y - (k || 0)) * c, width: c * (1 + 2 * (k || 0)), height: c * (1 + 2 * (k || 0)) }); };
/* 🐛 The bookworm: nine long, a page ahead and a book to the side */
SHOTS["ch-worm"] = { async at(dev) {
  gcSeed(); diced(() => wormDeal()); await gameAt("worm");
  const cv = need("#wormCv"), G = WORMG; CVG.now = null; cancelAnimationFrame(CVG.raf);
  G.on = true; G.body = [[7, 6], [6, 6], [5, 6], [4, 6], [4, 7], [4, 8], [3, 8], [2, 8], [2, 9]]; G.dir = [1, 0]; G.page = [10, 6]; G.book = { b: G.bk[0], at: [8, 10] }; G.bookT = 6; G.t = 1; G.said = ""; wormSaid(G);
  await place(cv, 20); wormDraw(G, cv);
  const cell = wormCell(cv);
  return { clip: gameBox([cv, ...$$(".wormpad")], dev, { top: 3 }), spots: { worm: cell(7, 6, .3), page: cell(10, 6, .2), book: cell(8, 10, .2) } };
} };
/* 🕸 Dust in the stacks: a small floor half swept, one flag planted */
SHOTS["ch-dust"] = { async at(dev) {
  settings.dustSize = "s"; diced(() => { dustDeal(); dustTap(27); }); const s = arcSlot("dust"), f = s.mine.findIndex((m, i) => m && dustRound(s, i).some(j => s.open[j])); if (f >= 0) s.flags[f] = 1;
  await gameAt("dust"); const t = need(".dust"); await place(t, 14);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { num: $$(".dustc.open").find(e => e.textContent.trim()) || need(".dustc"), flag: need("[data-dustflag]"), left: need(".dusttop .hint") } };
} };
/* 🐛 ... the fourth room with its door open, and a title half spelled */
SHOTS["ch-wormroom"] = { async at(dev) {
  gcSeed(); settings.wormWay = "run"; diced(() => wormDeal()); await gameAt("worm");
  const cv = need("#wormCv"), G = WORMG; CVG.now = null; cancelAnimationFrame(CVG.raf);
  Object.assign(G, { on: true, paused: "", won: true, room: 4, door: true, body: [[6, 2], [5, 2], [4, 2], [3, 2], [2, 2], [2, 3], [2, 4], [2, 5], [2, 6], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7], [6, 8], [6, 9], [5, 9], [4, 9], [3, 9], [2, 9]], dir: [1, 0], went: [1, 0], page: [9, 9], t: 1, said: "" }); wormSaid(G);
  const say = need(".wormsay"); await place(say, 20); wormDraw(G, cv);
  const cell = wormCell(cv); return { clip: gameBox([say, cv, ...$$(".wormpad")], dev, { top: 3 }), spots: { door: cell(6, -.5, .1), hole: cell(12.5, 7, .1) } };
} };
SHOTS["ch-wormspell"] = { async at(dev) {
  gcSeed(); settings.wormWay = "spell"; diced(() => wormDeal()); await gameAt("worm");
  const cv = need("#wormCv"), G = WORMG, S = G.spell; CVG.now = null; cancelAnimationFrame(CVG.raf);
  S.list = [{ id: S.id, t: "The Paper Fox" }]; S.i = 0; wormWord(G); S.at = 5; S.tiles = [{ ch: "A", at: [10, 5] }, { ch: "L", at: [3, 11] }, { ch: "S", at: [9, 11] }];
  Object.assign(G, { on: true, paused: "", body: [[7, 5], [6, 5], [5, 5], [4, 5], [4, 6], [4, 7], [4, 8]], dir: [1, 0], went: [1, 0], t: 1, said: "" }); wormSaid(G);
  const say = need(".wormsay"); await place(say, 20); wormDraw(G, cv); delete settings.wormWay;
  return { clip: gameBox([say, cv, ...$$(".wormpad")], dev, { top: 3 }), spots: { word: need(".wormword"), letter: wormCell(cv)(10, 5, .2) } };
} };
/* 🏠 the house of Dust in the stacks: nine rooms clean, one dusty again */
SHOTS["ch-dusthouse"] = { async at(dev) {
  const t = questToday(); settings.dustView = "house"; settings.dustHouse = { day: t, at: Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => [i, dayBack(t, 9 - i)])), dust: { 0: 1 }, whole: [] };
  await gameAt("dust"); const h = need(".dusthouse"), g = need("[data-dustsweep]"); await place(h, 14);
  return { clip: gameBox([h, g], dev, { top: 3 }), spots: { house: need(".dustrooms"), sweep: g } };
} };
/* ♠️ Patience: a few moves in, two aces up */
SHOTS["ch-patience"] = { async at(dev) {
  diced(() => patDeal()); const s = arcSlot("pat"); for (let i = 0; i < 5; i++) patMove("stock"); [0, 13].forEach(c => { [s.stock, s.waste].concat(s.col).forEach(a => { const k = a.indexOf(c); if (k >= 0) a.splice(k, 1); }); s.found[Math.floor(c / 13)] = [c]; }); s.col.forEach((c, i) => { s.up[i] = Math.min(Math.max(1, s.up[i]), c.length); });
  s.last = { src: "w", to: "c0:" + (s.col[0].length - 1), k: 0, n: 2 };
  settings.patPlain = true;
  await gameAt("pat"); const t = need(".patbox"); await place(t, 14);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { stock: need('[data-pat="stock"]'), piles: need('[data-pat="f0"]'), col: need(".patcol .patc.last"), alt: vis($(".patc:not(.patstock) > u")), hint: need("[data-pathint]"), undo: need("[data-patundo]") } };
} };
/* ⛰ Three peaks, a run in */
SHOTS["ch-peaks"] = { async at(dev) {
  diced(() => tpkDeal()); const s = arcSlot("tpk"); for (let i = 0; i < 12; i++) { const n = s.t.findIndex((c, n) => tpkOpen(s.gone, n) && tpkFits(c, tpkTop(s))); tpkTap(n >= 0 ? n : "pack"); }
  await gameAt("tpk"); const t = need(".patbox"); await place(t, 14);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { open: need(".tpkhills button.patc"), pack: need('[data-tpk="pack"]'), undo: need("[data-tpkundo]") } };
} };
/* 🔴 Four in a row, ⚫ Reversi, 🚢 The hidden series: each a few moves in */
SHOTS["ch-four"] = { async at(dev) {
  settings.boardLvl = "f"; settings.fourFirst = 2; diced(() => fourDeal()); const s = arcSlot("four"); [[38, 1], [39, 2], [31, 1], [37, 2], [32, 1], [40, 2], [24, 1], [30, 2]].forEach(([i, v]) => { s.b[i] = v; }); s.last = 30; s.n = 8; s.mv = [3, 4, 3, 2, 4, 5, 3, 2];
  await gameAt("four"); const t = need(".brdbox"); await place(t, 14);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { board: need(".fourg"), back: need("[data-fourback]") } };
} };
SHOTS["ch-fourladder"] = { async at(dev) {
  slotClose("arc", "four"); settings.fourWay = "ladder"; settings.fourLadder = { at: 3, top: 3, w: 1, l: 0 }; await gameAt("four"); const t = need(".fourlad"), g = need("[data-fourplay]"); await placeUnder(g.closest(".fournow") || g.parentElement.parentElement, 12);
  return { clip: gameBox([t, g], dev, { top: 3 }), spots: { ladder: need(".fourrung.here") } };
} };
SHOTS["ch-reversi"] = { async at(dev) {
  settings.boardLvl = "f"; diced(() => { revDeal(); revPlay(19, 1); revStep(); revPlay(revMoves(arcSlot("rev").b, 1)[0], 1); revStep(); });
  await gameAt("rev"); const t = need(".brdbox"); await place(t, 14);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { dot: need(".revc.can"), count: need(".revbar"), back: need("[data-revback]"), hint: need("[data-revhint]") } };
} };
SHOTS["ch-revboards"] = { async at(dev) {
  slotClose("arc", "rev"); settings.boardLvls = { rev: "g" }; settings.revOpt = { holes: true, marks: true }; settings.revOptShow = true; await gameAt("rev"); const t = need(".brdlvls"), g = need('[data-arcdeal="rev"]'); await place(t, 14);
  return { clip: gameBox([t, need(".revopts"), g], dev, { top: 3 }), spots: { boards: need(".revopts") } };
} };
SHOTS["ch-revfoes"] = { async at(dev) {
  slotClose("arc", "rev"); settings.revWay = "foes"; settings.revFoes = { 0: { w: 4, l: 0, d: 0 }, 1: { w: 2, l: 1, d: 0 }, 2: { w: 3, l: 2, d: 1 }, 3: { w: 1, l: 2, d: 0 } }; await gameAt("rev"); const t = need(".fourlad"), g = need("[data-revplay]"); await placeUnder(g.closest(".fournow") || g.parentElement.parentElement, 12);
  return { clip: gameBox([t, g], dev, { top: 3 }), spots: { foes: need('[data-revfoe="3"]') } };
} };
SHOTS["ch-fleet"] = { async at(dev) {
  settings.boardLvl = "f"; diced(() => { fleetDeal(); const s = arcSlot("fleet"); delete s.phase; const hits = s.theirs.map((v, i) => v === 4 ? i : -1).filter(i => i >= 0), big = s.theirs.indexOf(1); [hits[0], 3, hits[1], 44, hits[2], 20, big, 58, 23, 12].forEach(i => { if (s.at1[i]) return; s.turn = 1; fleetShot(i, 1); if (!s.over) { s.turn = 2; fleetStep(); } }); s.turn = 1; });
  await gameAt("fleet"); const t = need(".brdbox"); await place(t, 14); await wait(500);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { theirs: need(".fleetw:not(.small) .fleetg"), mine: vis($(".fleetw.small .fleetg")) || need(".fleetfold span:last-of-type"), list: vis($(".fleetlists")) || need(".fleetfold span"), lamp: need("[data-fleetlamp]") } };
} };
SHOTS["ch-fleetfolk"] = { async at(dev) {
  slotClose("arc", "fleet"); settings.fleetWay = "folk"; settings.fleetFolk = { 0: [3, 0], 1: [1, 1], 2: [0, 1] }; await gameAt("fleet"); const t = need(".fourlad"), g = need("[data-fleetplay]"); await place(t, 14);
  return { clip: gameBox([t, g], dev, { top: 3 }), spots: { folk: need('[data-fleetfolk="1"]') } };
} };
SHOTS["ch-fleetcat"] = { async at(dev) {
  slotClose("arc", "fleet"); diced(() => { const c = fleetCatMake(7, [4, 3, 2, 2]); fleetCatDeal(); const s = arcSlot("fleet"); Object.assign(s, { N: 7, sz: [4, 3, 2, 2], cat: c, mark: new Array(49).fill(0), day: questToday() }); c.open.forEach(([i, v]) => { s.mark[i] = v ? 1 : 2; }); c.g.forEach((k, i) => { if (k && k < 3) s.mark[i] = 1; }); for (let y = 0; y < 7; y++) if (!c.row[y]) for (let x = 0; x < 7; x++) s.mark[y * 7 + x] = 2; });
  await gameAt("fleet"); const t = need(".brdbox"); await place(t, 14);
  return { clip: gameBox([t], dev, { top: 3 }), spots: { cat: need(".fleetab") } };
} };
/* 🔖 Warmer, warmer: three dabs in, blue far from the bookmark and gold near it */
SHOTS["ch-warmer"] = { async at(dev) {
  gcSeed(); warmDeal(20261222); const s = arcSlot("warm"); s.tx = .74; s.ty = .3; await gameAt("warm");
  const b = need("#warmBox"); await place(need("#warmRead"), 30); await wait(300);
  const cv = need("canvas.foilcv", b), r = cv.getBoundingClientRect(), ev = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { clientX: r.left + r.width * x, clientY: r.top + r.height * y, bubbles: true, pointerId: 1 }));
  [[.13, .8], [.36, .64], [.58, .46]].forEach(p => { ev("pointerdown", p[0], p[1]); ev("pointermove", p[0] + .06, p[1] - .045); ev("pointerup", p[0] + .06, p[1] - .045); });
  await wait(400);
  const mark = (l, t, w, h) => { const e = document.createElement("i"); e.style.cssText = "position:absolute;pointer-events:none;left:" + l + "%;top:" + t + "%;width:" + w + "%;height:" + h + "%"; b.appendChild(e); return e; };
  return { clip: gameBox([need("#warmRead"), need("#warmBar"), b], dev, { top: 3 }), spots: { foil: mark(8, 10, 30, 22), rub: mark(54, 34, 15, 19), bar: need("#warmBar") } };
} };
/* 🌁 The foggy shelf: two patches wiped, one of the four found and lit */
const fogSeed = () => { gcSeed(); ["The Salt Road", "Nine Lanterns", "Mirror Lake", "A Winter Ledger", "Paper Kites", "The Glass Orchard", "Low Tide at Noon", "Harbour Lights", "Fern and Flint", "Quiet Engines", "Marrow Hill", "Tin Stars", "The Slow Ferry", "Owl Post", "Green Ink", "Seven Bridges"].forEach((t, k) => { if (!books.find(x => x.title === t)) books.push(Object.assign(blankBook("guide-f" + k), { title: t, author: "Nell Ashgrove", status: "want", pages: 200 + k * 11 })); }); };
SHOTS["ch-foggy"] = { async at(dev) {
  fogSeed(); diced(() => fogDeal()); const s = arcSlot("fog"); s.sp.forEach((o, i) => { if (o.owl) s.sp[i] = Object.assign({}, s.sp.find(z => !z.owl), { t: "Fern and Flint" }); }); await gameAt("fog");
  const b = need("#fogBox"), top = need(".fogside"); await place(top, dev === "ph" ? 74 : 40); await wait(300);
  const cv = need("canvas.fogcv", b), ev = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, bubbles: true, pointerId: 1, isPrimary: true, button: 0, buttons: t === "pointerup" ? 0 : 1 }));
  const sp = i => need('[data-fogsp="' + i + '"]', b), w = s.want[0].i, up = [0, 1, 2, 3, 4].concat([9, 10, 11, 12, 13]).filter(i => i !== w).slice(0, 2);
  for (const i of [w, ...up]) { const r = sp(i).getBoundingClientRect(), x = r.left + r.width / 2; ev("pointerdown", x, r.top + 6); for (let k = 1; k <= 8; k++) ev("pointermove", x + (k % 2 ? 4 : -4), r.top + r.height * k / 8.6); ev("pointerup", x, r.bottom - 8); await wait(60); }
  await wait(250);
  return { clip: gameBox([top, b], dev, { top: 3 }), spots: { want: need(".fogwant"), spine: sp(w), cloth: need(".fogcl") } };
} };
/* 🖌 The scratch board: the panel open, a few strokes in three widths */
SHOTS["today-board"] = { async at(dev) {
  gcSeed(); await goTab("overview"); await wait(600); sbdN = 2; settings.sbdNib = "mid"; sbdShow(); await wait(500); fabOff();
  const d = need("#sbdPanel"), b = need("#sbdBox", d), ev = (t, x, y) => { const cv = need("canvas.foilcv", b), r = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(t, { clientX: r.left + r.width * x, clientY: r.top + r.height * y, bubbles: true, pointerId: 1 })); };
  const draw = pts => { ev("pointerdown", pts[0][0], pts[0][1]); pts.slice(1).forEach(p => ev("pointermove", p[0], p[1])); ev("pointerup", pts[pts.length - 1][0], pts[pts.length - 1][1]); };
  const arc = (cx, cy, r, a0, a1, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * .8]); } return o; };
  /* a sun over three hills, and a few birds */
  draw(arc(.7, .25, .11, 0, 6.3, 28)); for (let k = 0; k < 8; k++) { const a = k * .785; draw([[.7 + Math.cos(a) * .15, .25 + Math.sin(a) * .12], [.7 + Math.cos(a) * .21, .25 + Math.sin(a) * .168]]); }
  need('[data-sbdnib="broad"]', d).click(); draw(arc(.25, .95, .32, 3.4, 6.1, 20)); draw(arc(.72, 1.0, .36, 3.3, 6.0, 20));
  need('[data-sbdnib="fine"]', d).click(); for (const [x, y] of [[.2, .22], [.34, .3], [.14, .36]]) draw([[x - .05, y - .02], [x - .025, y + .012], [x, y - .01], [x + .025, y + .012], [x + .05, y - .02]]);
  need('[data-sbdnib="mid"]', d).click(); await wait(300);
  const fx = document.getElementById("foilFx"); if (fx) fx.remove();
  return { clip: box([d], 8), spots: { board: b, nib: need('[data-sbdnib="mid"]', d), fresh: need("#sbdNew", d) } };
} };
/* 🗝 The library crawl: the first floor part seen, a book that can be read down and one that is bigger */
SHOTS["ch-crawl"] = { async at(dev) {
  const ids = gcSeed(); ids.forEach((id, i) => { const b = books.find(z => z.id === id); b.status = "finished"; b.pages = [220, 310, 420, 180, 540, 260, 640, 380][i % 8] + (i >> 3) * 30; });
  diced(() => crlDeal()); const s = arcSlot("crl"); for (let r = 2; r < s.h; r++) for (let c = 0; c < CRL_W; c++) s.seen[r * CRL_W + c] = 1; s.log = "The far door is at the top. Its key is somewhere on this floor.";
  await gameAt("crl"); const g = need(".crlgrid"); await place(g, 30); await wait(300);
  const small = $(".crlc.mon:not(.over)", g) || need(".crlc.mon", g), big = $(".crlc.mon.over", g) || small;
  return { clip: gameBox([need(".crlhud"), g], dev, { top: 3 }), spots: { you: need(".crlc.me", g), book: small, big, hud: need(".crlhud"), door: need(".crlc.door", g) } };
} };
/* 🛎 Pinball: mid-game, two bumpers lit, the ball over the left flipper */
SHOTS["ch-pinball"] = { async at(dev) {
  const ids = gcSeed(); ids.forEach((id, i) => { const b = books.find(z => z.id === id); b.status = "finished"; b.rating = [9, 7, 8, 10, 6, 8, 9, 7][i % 8]; });
  diced(() => pnbDeal()); await gameAt("pnb");
  const cv = need("#pnbCv"), G = PNBG; CVG.now = null; cancelAnimationFrame(CVG.raf);
  Object.assign(G, { on: true, score: 1240, lit: [1, 0, 1, 0, 0], balls: 2, mult: 2, said: "", ball: { x: -.5, y: 5.6, vx: 0, vy: 0 } }); pnbSaid(G);
  await place(cv, 20); await wait(300); pnbDraw(G, cv); const r = cv.getBoundingClientRect(), u = Math.min(r.width / CVG_W, r.height / PNB_H), ox = r.left + (r.width - CVG_W * u) / 2, oy = r.top + (r.height - PNB_H * u) / 2;
  const sq = (x, y, w, h) => ({ left: ox + (x + CVG_W * .46) * u, top: oy + y * u, width: w * u, height: h * u });
  return { clip: gameBox([cv], dev, { top: 3 }), spots: { flip: sq(-1.5, PNB_H - 1.6, 3, 1.1), bump: sq(-.4, 1.35, .8, .8), bar: sq(-1.2, .1, 2.4, .45), balls: sq(-CVG_W / 2 + .7, .55, .8, .35) } };
} };
/* 📖 The bindery: the grime half off, the cloth in hand. Its 3D engine is not in the repo: before retaking this one, put three.js 0.188's
   build/three.module.js and three.core.js in a folder __three/ beside index.html (npm pack three), which the app is pointed at here */
/* the bindery's shop, a little grown: who waits, the coins, Build the shop */
SHOTS["ch-bindshop"] = { async at(dev) {
  settings.mendShop = { in: { g: 412 }, out: { g: 226 }, b: { sign: 1, lamp: 1, cloth: 1, knife: 1, plant: 1, cat: 1, window: 1 }, w: [], wt: 1, wd: "", t: 1 };
  settings.mendDone = books.filter(b => !isColl(b)).slice(0, 12).map(b => String(b.id)); mendShopFill();
  await goTo("arc:mend"); await wait(900); const pic = need(".mendshop"), shop = need("[data-mendbuild]"), purse = need(".mendpurse"); await place(pic, 14);
  return { clip: box([pic, shop], dev === "ph" ? 8 : 14), spots: { shop, purse } };
} };
SHOTS["ch-bindery"] = { async at(dev) {
  window.MEND_THREE = "/__three/three.module.js"; gcSeed(); diced(() => mendDeal()); const s = arcSlot("mend"); mendPick(0); s.jobs = ["wipe", "tape", "stamp", "ears", "trim", "gild"]; s.why = "Lent, and lent again."; s.wear = { tape: [{ a: [.2, .3], b: [.52, .22] }, { a: [.55, .72], b: [.84, .8] }], ears: [[.98, .02], [.98, .98]], stamp: [.35, .6, -.3], trim: "r" }; MENDG = mendMake(s); mendTool("cloth");
  await gameAt("mend"); for (let i = 0; i < 60 && !(MENDV && MENDV.canvas.isConnected); i++) await wait(200); if (!MENDV) throw new Error("the 3D engine did not load: is __three/ there?");
  await wait(900); const G = MENDG; for (let y = .03; y <= .62; y += .05) for (let x = .03; x <= 1; x += .05) if (x + y < 1.25) mendStroke(G, "f", x, y, 1); MENDV.yaw = -.3; MENDV.spin = 0; mendDom(G); await wait(700);
  const slot = need("#mendSlot"), t = need(".mend"); await place(slot, 20); await wait(400); const r = slot.getBoundingClientRect();
  return { clip: gameBox([slot, need(".mendpose"), need(".mendtray"), need(".mendjobs")], dev, { top: 3 }), spots: { tray: need(".mendtray"), book: { left: r.left + r.width * .3, top: r.top + r.height * .25, width: r.width * .4, height: r.height * .45 }, table: { left: r.left + r.width * .04, top: r.top + r.height * .6, width: r.width * .22, height: r.height * .2 }, pose: need(".mendpose"), near: need(".mendover"), jobs: need(".mendjobs") } };
} };
/* the same book open, a page to mend */
SHOTS["ch-bindinside"] = { async at(dev) {
  window.MEND_THREE = "/__three/three.module.js"; gcSeed(); diced(() => mendDeal()); const s = arcSlot("mend"); mendPick(0); s.jobs = ["wipe", "paste", "corner", "title", "gild"]; s.ji = 1; s.wear = { paste: .5, corner: "b" }; s.why = "Lent, and lent again."; MENDG = mendMake(s); mendTool("glue"); settings.mendNear = true;
  await gameAt("mend"); for (let i = 0; i < 60 && !(MENDV && MENDV.canvas.isConnected); i++) await wait(200); if (!MENDV) throw new Error("the 3D engine did not load: is __three/ there?");
  await wait(600); if (!MENDV.openT) MENDV.pose("open"); MENDV.zoomT = .55; await wait(1500); const G = MENDG; for (let u = 0; u < .5; u += .04) mendStroke(G, "i", G.j.a[0] + (G.j.b[0] - G.j.a[0]) * u, G.j.a[1] + (G.j.b[1] - G.j.a[1]) * u, 1); mendDom(G); await wait(700);
  const slot = need("#mendSlot"); await place(slot, 20); await wait(400); const r = slot.getBoundingClientRect();
  return { clip: gameBox([slot, need("#mendSay")], dev, { top: 3 }), spots: { inside: { left: r.left + r.width * .3, top: r.top + r.height * .2, width: r.width * .5, height: r.height * .55 } } };
} };
/* the books mended so far */
SHOTS["ch-bindshelf"] = { async at(dev) {
  const ids = gcSeed(); slotClose("arc", "mend"); settings.mendDone = ids.slice(); settings.mendBook = {}; ids.forEach((id, i) => { settings.mendBook[id] = { at: Date.parse("2026-11-0" + (1 + i % 9) + "T12:00") + i * 864e5, j: ["wipe", "tape", "trim", "gild"], st: 1 + i % 3 }; }); settings.mendBook[ids[2]].p = [["s", 11]];
  MEND_SHELF = true; MEND_SPINE = ids[2]; await gameAt("mend"); const t = need(".mendshelf"), g = need(".mendtell"); await place(t, 40); await wait(300);
  const r = { clip: gameBox([t, g], dev, { top: 3 }), spots: { shelf: t } }; MEND_SHELF = false; return r;
} };
/* 🍽 The swaying tray: six up, a seventh on its way */
SHOTS["ch-tray"] = { async at(dev) {
  gcSeed(); diced(() => trayDeal()); await gameAt("ty");
  const cv = need("#trayCv"), G = TYG, tr = G.bodies[0]; let y = 0.08; G.on = true; G.next = 99; G.miss = 1; tr.p.x = 0.35; G.tx = 0.6;
  [["plate", 1.05, .15], ["book", 1.4, .28], ["cup", .5, .42], ["book", 1.25, .24], ["pot", .76, .5]].forEach(([k, w, h], i) => { const b = spBody(w, h, w * h, "g" + i); b.kind = k; b.hue = i; b.on = b.landed = true; if (k === "book") b.bk = G.bk[i]; const side = k === "cup" ? -.4 : k === "pot" ? .05 : 0; b.p.x = tr.p.x + side + [0, .05, 0, -.05, 0][i]; b.p.y = y + h / 2; if (k !== "cup") y += h; else { const c = spBody(.5, .42, .2, "g9"); c.kind = "cup"; c.hue = 1; c.on = c.landed = true; c.p.x = tr.p.x + .4; c.p.y = y + .21; G.bodies.push(c); y += h; } G.bodies.push(b); });
  const fall = spBody(1.25, .24, .3, "gf"); fall.kind = "book"; fall.bk = G.bk[7]; fall.p.x = -.5; fall.p.y = y + 1.1; fall.r = .12; G.bodies.push(fall);
  G.got = 6; G.top = y; CVG.now = null; cancelAnimationFrame(CVG.raf); await place(cv, 20); G.cam = Math.max(0, y - 2.2); trayDraw(G, cv);
  const r = cv.getBoundingClientRect(), s = r.width / CVG_W;
  return { clip: gameBox([cv], dev, { top: 3 }), spots: { count: { left: r.left + s * .1, top: r.top + s * .1, width: s * .95, height: s * .5 }, miss: { left: r.right - s * 1.35, top: r.top + s * .1, width: s * 1.25, height: s * .5 },
    tray: { left: r.left + r.width / 2 + s * (tr.p.x - 1.25), top: r.top + trayY0(r.height, s) + G.cam * s - s * .12, width: s * 2.5, height: s * .3 } } };
} };
/* 🔐 Shelf heist: the cipher's room, the lower alphabet on its way */
SHOTS["ch-heist"] = { async at(dev) {
  const ids = gcSeed(), a = books.find(b => b.id === ids[0]); hxFind = "";
  quests.arc = quests.arc || {};
  quests.arc.hx = { wk: hxWeek(), at: Date.now(), solved: [true, false, false, false], hints: [0, 0, 0, 0], tries: 0, open: false, digits: "0000",
    st: [{ id: ids[3], text: "", hint: "", six: ids.slice(0, 6) }, { id: ids[0], text: hxShift(a.title, 7), k: 7, hint: "" }, { id: ids[2], text: "", hint: "", six: ids.slice(0, 6), cy: "2025" }, { n: 3, about: ids[2], hint: "", ids: ids.slice(0, 12) }] };
  HXC = { wk: hxWeek(), n: 5 }; await gameAt("hx");
  const rooms = need(".hxnight"), body = need(".hxbody"), notes = need(".hxnotes"); await place(rooms, 20);
  return { clip: gameBox([rooms, body, notes], dev, { top: 3 }), spots: { rooms, code: need(".hxcode"), strip: need(".hxab"), notes } };
} };
/* 🧱 Spine stack: a tower of seven, the eighth on the crane, over the sky */
SHOTS["ch-stack"] = { async at(dev) {
  gcSeed(); delete settings.spSky; diced(() => spDeal()); await gameAt("sp");
  const cv = need("#spCv"), S = spSim; let y = 0; S.t = 0.42;
  S.ids.slice(0, 7).forEach((id, i) => { const d = spBookDims(books.find(b => b.id === id)), o = spBody(d.w, d.h, d.w * d.h, id); o.p.x = [0, 0.1, -0.08, 0.05, 0.14, 0, -0.06][i]; o.p.y = y + d.h / 2; y += d.h; S.bodies.push(o); });
  S.i = S.n = 7; S.top = y; cancelAnimationFrame(spRaf); S.cam = Math.max(-0.8, y + SP_GAP + 1.4 - cv.height / (cv.width / SP_W)); spDraw(S, cv); spLoop = () => {};
  const row = need(".spsky"); await place(cv, 20); spDraw(S, cv);
  const r = cv.getBoundingClientRect();
  return { clip: gameBox([cv, row], dev, { top: 3 }), spots: { drop: { left: r.left + r.width * 0.36, top: r.top + r.height * 0.2, width: r.width * 0.28, height: r.height * 0.2 }, next: (B => ({ left: r.left + B.x / cv.width * r.width, top: r.top + B.y / cv.width * r.width, width: B.w / cv.width * r.width, height: B.h / cv.width * r.width }))(spNextBox(cv.width, cv.width / SP_W)), sky: need("[data-spsky=lib]") } };
} };
/* ---- end of Challenges' new pages ---- */

/* a collection's page, its stories: the shelf of covers, the rows and their pills */
SHOTS["book-contents"] = { async at(dev) {
  fabOff(); const pg = await bookAt("guide-c1"); const row = () => $$(".tocrow", pg).find(vis), t = $('.vtabs [data-vtab="i"]', pg) || $('.vtabs [data-vtab="a"]', pg);
  if (t && !row()) { t.click(); await wait(500); }
  const r0 = row(); if (!r0) throw new Error("no stories: " + $$(".vtabs button", pg).map(e => e.dataset.vtab).join());
  const rows = $$(".tocrow", pg).filter(vis), list = r0.closest(".toclist") || r0.parentElement, add = $("[data-entnew]", pg), sh = $$(".tocshelf,.ctshelf", pg).find(vis);
  await placeUnder($(".tocsum", pg) || sh || list, 14); await wait(300); const m = pg.getBoundingClientRect(), r = box([vis($(".tocsum", pg)), sh, list, vis(add)].filter(Boolean), 0);
  return { clip: box({ x: dev === "ph" ? m.left : r.x, y: r.y, w: dev === "ph" ? m.width : r.w, h: Math.min(r.h + (dev === "ph" ? 6 : 0), innerHeight - r.y - (dev === "ph" ? 66 : 4)) }, dev === "ph" ? 4 : 12), spots: { row: rows[0], pill: $(".tocst", rows[0]), add: vis(add) } };
} };
/* the tray of stickers open under a book's page, one in the hand */
SHOTS["book-stickers"] = { async at(dev) {
  await bookAt("guide-b0"); fabOff(); stkOpen(true); await wait(900); const t = need("#stkTray"); const s = $$("[data-stkt]", t); if (!s.length) throw new Error("no stickers: " + t.textContent.slice(0, 120)); s[2].click(); await wait(400);
  const r = need("#stkTray").getBoundingClientRect(); return { clip: { x: Math.max(0, r.left), y: r.top - (dev === "ph" ? 0 : 6), w: Math.min(innerWidth, r.width), h: Math.min(r.height + 6, innerHeight - r.top) }, spots: { grip: $(".stkgrip"), one: $("#stkTray [data-stkt].on"), edge: $("#stkTray .stkedge"), sheet: $('#stkTray [data-stka="sheet"]') } };
} };
SHOTS["rd-notebook"] = { async at(dev) {
  claudeOn(); await readerAt(dev); rdState.panelGo("nb"); await wait(600); const bx = need("#rdTocBox"), on = need('[data-nb="on"]', bx), c2 = bx.getBoundingClientRect(), bot = Math.max(...$$("button,label,.hint", bx).filter(vis).map(e => e.getBoundingClientRect().bottom));
  return { clip: box({ x: c2.left, y: c2.top, w: c2.width, h: Math.min(c2.height, bot + 18 - c2.top) }, 6), spots: { on, whole: vis($('input[type="checkbox"]', on.closest("div").parentElement)) } };
} };
const setAt = async (go, sel, dev, h) => { await goTo(go); await wait(900); fabOff(); await until(() => !$(".golit"), 5000); const e = need(sel), m = $("#mnpBox"); if (m && !/mnpBox|setLook/.test(sel)) m.style.position = "static"; const t = (h && e.closest(h)) || e; await placeUnder(t, 14); return { e, t, main: need("#main").getBoundingClientRect() }; };
SHOTS["set-looks"] = { async at(dev) {
  const { main } = await setAt("el:settings:#setLookNow", "#mnpBox", dev), b = need("#mnpBox"), l = need("#rlooks"), r = box([b, l], 0);
  return { clip: box({ x: main.left, y: r.y, w: main.width, h: Math.min(r.h, innerHeight - r.y - (dev === "ph" ? 66 : 4)) }, dev === "ph" ? 4 : 12), spots: { mini: b, looks: l } };
} };
SHOTS["set-hush"] = { async at(dev) {
  const { e, t, main } = await setAt("el:settings:#hushChk", "#hushChk", dev, ".sec"), g = $("[data-gamesnd]"), r = box([e.closest("label"), vis(g)], 8);
  return { clip: box({ x: main.left, y: r.y, w: main.width, h: Math.min(r.h, innerHeight - r.y - (dev === "ph" ? 66 : 4)) }, dev === "ph" ? 6 : 14), spots: { hush: e.closest("label"), games: vis(g) } };
} };
SHOTS["set-addons"] = { async at(dev) {
  const { e, main } = await setAt("set:addons:#setAddons", "#setAddons", dev), r = box(e, 0);
  return { clip: box({ x: main.left, y: r.y, w: main.width, h: Math.min(r.h, innerHeight - r.y - (dev === "ph" ? 66 : 4)) }, dev === "ph" ? 4 : 12), spots: { tick: $("label", e) } };
} };
SHOTS["set-fold"] = { async at(dev) {
  await setAt("el:settings:#setThree", "[data-setfold=setThree]", dev); const tb = need("[data-setfold=setThree]"); if (tb.getAttribute("aria-expanded") === "true") { tb.click(); await wait(500); } const f = $$("[data-setfold]").filter(vis), first = f[0]; await placeUnder(first, 14); const r = box(f.slice(0, 6), 0), m = need("#main").getBoundingClientRect();
  return { clip: box({ x: m.left, y: r.y, w: m.width, h: Math.min(r.h, innerHeight - r.y - (dev === "ph" ? 66 : 4)) }, dev === "ph" ? 6 : 14), spots: { fold: need("[data-setfold=setThree]") } };
} };

/* ---- 🍳 Cooking, inside its frame: invented meals in the add-on's own database (this Chrome's profile is thrown away) ---- */
const cookOpen = async (tab) => {
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const meal = (id, name, type, device, min, mark, ing, steps, ago) => ({ id, name, mealType: type, device, prepTime: min, rating: mark, favorite: id === "g1", coverId: null, variants: [], instructions: steps.map((s, i) => (i + 1) + ". " + s).join("\n"), notes: "", ingredients: ing, items: [], strokes: [], boardH: 640, created: 1, modified: 1, servings: 4, cookLog: ago ? [Date.now() - ago * 864e5] : [] });
  const L = [meal("g1", "Lemon chicken traybake", "Dinner", "Oven", 45, 8.8, ["8 chicken thighs", "750 g potatoes", "2 lemons"], ["Heat the oven to 200°C.", "Halve the potatoes.", "Roast for 40 minutes."], 9),
    meal("g2", "Chickpea and spinach curry", "Dinner", "Stovetop", 30, 8.4, ["2 tins chickpeas", "200 g spinach", "1 tin coconut milk"], ["Fry the spices.", "Simmer for 15 minutes."], 33),
    meal("g3", "Tomato soup", "Lunch", "Stovetop", 35, 7.1, ["2 tins tomatoes", "1 lemon"], ["Simmer for 20 minutes."], 50), meal("g4", "Overnight oats", "Breakfast", "No-cook", 5, 0, ["50 g oats", "150 ml milk"], ["Stir and leave it overnight."], 0)];
  const d = await new Promise((ok, no) => { const r = indexedDB.open("cookbook", 2); r.onupgradeneeded = () => { const b = r.result; b.createObjectStore("meals", { keyPath: "id" }); b.createObjectStore("images"); b.createObjectStore("meta"); b.createObjectStore("backups", { keyPath: "code" }); }; r.onsuccess = () => ok(r.result); r.onerror = no; });
  const t = d.transaction(["meals", "meta"], "readwrite"); L.forEach(m => t.objectStore("meals").put(m));
  const mon = -((new Date().getDay() + 6) % 7), plan = {}; ["g3", "g1", "g2", "=Leftovers", "", "=Out", "g1"].forEach((x, i) => { if (x) plan[day(mon + i)] = [x]; }); plan[day(0)] = ["g1"];
  const M = { plan, settings: { theme: "leaves" }, shopping: { mealIds: ["g1", "g2", "g3"], ticked: { "coconut milk": true }, extra: ["Washing-up liquid"], usual: ["Milk", "Bread"] }, pantry: { have: { milk: true, "coconut milk": 1 }, custom: [] } };
  for (const k in M) t.objectStore("meta").put(M[k], k); await new Promise(r => { t.oncomplete = r; }); d.close();
  settings.addons = { cook: 1 }; addonOpen("cook");
  let f = null; for (let i = 0; i < 80; i++) { await wait(150); f = $("#addonPage iframe"); try { if (f && f.contentWindow.document.querySelector(".page .sec-h")) break; } catch (e) { /* not there yet */ } }
  const D = f.contentWindow.document, st = D.createElement("style"); st.textContent = ".signline{display:none!important}"; D.head.append(st);
  if (tab) { f.contentWindow.__addonTab(tab); } await wait(700);
  const z = f.getBoundingClientRect().width / f.contentWindow.innerWidth, o = f.getBoundingClientRect();
  const at = e => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: o.left + r.left * z, y: o.top + r.top * z, w: r.width * z, h: r.height * z }; };
  return { D, at, o, tabs: dev => (dev === "ph" ? at(D.querySelector(".botbar")) : $("#addonPage .plugtabs").getBoundingClientRect()) };
};
const cookClip = (dev, C, last) => { const b = $("#addonPage").getBoundingClientRect(), e = last && C.at(last); return { x: 0, y: Math.round(b.top), w: innerWidth, h: Math.round(Math.min(innerHeight, dev === "ph" ? innerHeight : e ? e.y + e.h + 26 : innerHeight) - b.top) }; };
SHOTS["cook-tonight"] = { async at(dev) {
  const C = await cookOpen(""), D = C.D;
  return { clip: cookClip(dev, C, D.querySelector(".tries") || D.querySelector(".buy-door")), spots: { tabs: C.tabs(dev), cook: C.at(D.querySelector(".tonight .btn-cook")), made: C.at(D.querySelectorAll(".tonight .btn")[1]), week: C.at(D.querySelector(".week-small")), buy: C.at(D.querySelector(".buy-door")) } };
} };
SHOTS["cook-shop"] = { async at(dev) {
  const C = await cookOpen("shop"), D = C.D;
  return { clip: cookClip(dev, C, D.querySelector(".doors")), spots: { list: C.at(D.querySelector(".buy-list .buy")), usual: C.at([...D.querySelectorAll(".shop-top .btn")].find(b => /usual/.test(b.textContent))), add: C.at(D.querySelector(".shop-add")), got: C.at(D.querySelector(".buy-done .shop-top")) } };
} };
/* the dev page reads this back to see each picture's crop and spots drawn */
/* scenes longer than the screen: the window is made this tall for them (shoot.py) */
for (const [k, t] of Object.entries({"ch-spinehall": {"ph": 1500}, "ch-spinenest": {"ph": 1300, "pc": 1500}, "book-more": {"ph": 1500}, "today-scene": {"ph": 2300, "pc": 1500}, "ch-desk": {"ph": 1300}, "ai-bible": {"ph": 1050}, "book-edit": {"ph": 1240}, "book-edwords": {"ph": 1000}, "book-fdbox": {"ph": 1000}, "ai-top": {"ph": 1100}, "lib-cases": {"ph": 1080}, "book-stopped": {"ph": 1050}, "book-player": {"ph": 1050}, "ch-cbkset": {"ph": 1130}, "ch-chain": {"ph": 1130}, "ch-giant": {"ph": 1160}, "ch-twelve": {"ph": 1100}, "ch-giantsq": {"ph": 1100}, "ch-plan": {"ph": 1200}, "ch-world": {"ph": 1200}, "in-sky": {"ph": 1050}, "in-onaday": {"ph": 1400}, "in-scripture": {"ph": 1500}, "ch-gtop": {"ph": 1100}, "mu-head": {"pc": 1400, "ph": 1900}, "in-reader": {"ph": 1500}, "lib-more": {"ph": 1050}, "drive-tab": {"ph": 1150}, "lib-fy": {"ph": 1150}, "ch-lc": {"ph": 1250}, "rd-songs": {"ph": 1100}, "lib-sort": {"ph": 1330}, "lib-cases": {"ph": 1100}, "lib-writeups": {"ph": 1050}, "mu-ytlikes": {"ph": 1000}, "mu-player": {"ph": 1080}, "se-typed": {"ph": 1300}, "ch-ws": {"pc": 1330}, "ch-crdtables": {"ph": 1500}})) SHOTS[k].tall = t;
window.__guideShot = async (name, dev) => {
  const s = SHOTS[name];
  if (!s) throw new Error("no such picture: " + name);
  const r = await s.at(dev);
  await wait(250);
  const spots = {};
  for (const k in r.spots) {
    const e = r.spots[k];
    /* a thing that isn't drawn (hidden on this screen, or behind a menu) has no spot */
    if (!e || (e.getClientRects && !e.getClientRects().length)) continue;
    const q = e.getBoundingClientRect ? e.getBoundingClientRect() : e;
    /* nor one whose middle lies outside the picture */
    const cx = (q.left ?? q.x) + (q.width ?? q.w) / 2, cy = (q.top ?? q.y) + (q.height ?? q.h) / 2;
    if (cx < r.clip.x || cx > r.clip.x + r.clip.w || cy < r.clip.y || cy > r.clip.y + r.clip.h) continue;
    spots[k] = [Math.round((q.left ?? q.x) - r.clip.x), Math.round((q.top ?? q.y) - r.clip.y),
      Math.round(q.width ?? q.w), Math.round(q.height ?? q.h)];
  }
  /* the spots are kept against the clip; the clip itself goes back to
     DevTools in the page's own pixels, which count from the top of the
     page, not of the window */
  return { clip: Object.assign({}, r.clip, { x: r.clip.x + scrollX, y: r.clip.y + scrollY }), spots };
};
})();
