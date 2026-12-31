/* My Shelf — service worker.
   Makes the app itself open with no connection. Your books were always offline
   (they live in IndexedDB); this caches the page, config and the supabase library
   so the app can start at all when you're offline.

   Deliberately never touches Supabase traffic — API and Storage requests always
   go to the network, so you can't be served a stale library. */
/* The build stamp arrives in this worker's own address (sw.js?v=…), put there
   by index.html from version.js. Naming the cache after it means every build
   gets a fresh cache and the old one is deleted on activate — stale files
   can't outlive the build they belonged to. */
const CACHE = "my-shelf-" + (new URL(self.location.href).searchParams.get("v") || "v2");
const SHELL = ["./index.html", "./version.js", "./config.js", "./manifest.json", "./icon.svg", "./icon.png", "./icon-512.png", "./icon-maskable-512.png"];
/* Where a shared file waits between the share sheet handing it over and the app
   opening to collect it. Its own cache, so the build-stamped one can be thrown
   away on every update without losing a file that is mid-journey. */
const SHARE = "my-shelf-share";
/* The app's own pictures (art/, listed as ART in index.html). Under thirty megabytes
   that hardly ever change, so they are kept in a cache a new build does not
   empty, and answered from it first. Each address carries a fingerprint of
   the file (?v=), so a replaced picture is a new address; the old copy of the
   same file is dropped when the new one is put away. */
const ART_CACHE = "my-shelf-art";
/* The libraries from the CDNs (the syncing library, the photo reader's
   language files) — kept apart from the build-stamped cache for the same
   reason. In that cache, every new build threw the syncing library away, and
   the first visit after it with no connection ran with sync off: the app
   could not start syncing without it. Refreshed in the background on every
   fetch, as before, so a newer "@2" still lands. */
const LIB_CACHE = "my-shelf-lib";
const LIB_HOSTS = ["cdn.jsdelivr.net", "unpkg.com", "tessdata.projectnaptha.com"];
/* what a library address is, with its version taken out — two addresses with
   the same key are the same file at two versions. npm paths lose "@x.y.z"
   after the package name (scoped names keep their scope); the language files
   lose the "/4.0.0/" folder. "" for an address it cannot read. */
function libKey(href) {
  try {
    const u = new URL(href), p = u.pathname;
    if (u.hostname === "tessdata.projectnaptha.com") return u.hostname + p.replace(/\/\d+(\.\d+)*(_\w+)?\//, "/");
    const m = p.match(/^\/(?:npm\/)?((?:@[^/]+\/)?[^/@]+)@[^/]+(\/.*)?$/);
    return m ? u.hostname + "/" + m[1] + (m[2] || "") : "";
  } catch (e) { return ""; }
}
const SHARED_KEY = "shared-backup";
/* a share with no file in it — a line selected in a reader, a link to a
   book's page — is kept here as JSON and the app is sent on with ?shared=t */
const SHARED_TEXT_KEY = "shared-text";
/* a picture shared from the phone's photos — see A PICTURE SHARED FROM THE PHONE in index.html */
const SHARED_IMG_KEY = "shared-image";
/* when the page last came out of the cache rather than off the network —
   see THE CODE AND ITS STAMP COME FROM THE SAME PLACE */
let shellFromCacheAt = 0;

// ---- A BUILD THAT DID NOT ARRIVE WHOLE DOES NOT TAKE OVER ----
// Every file was asked for and the worker took over whatever came back, so a
// build installed on one bar of signal could be missing config.js — and the
// activate below then deleted the old cache that had it. The next open with no
// connection had no settings file: no sign-in, no sync. The page and its two
// small scripts must all be in the new cache now, or the install fails and the
// old worker, with its whole cache, carries on until the next try. The icons
// and the manifest may still fail; nothing breaks without them.
// The page has two addresses, "./" and "./index.html". Asked for by both it
// came down twice, nearly four megabytes each time, so it is asked for once
// and put away under the other address too.
const MUST = ["./index.html", "./version.js", "./config.js"];
self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(SHELL.map(u => fileWhole(new URL(u, self.location.href).href, {cache: "reload"}).then(r => c.put(u, r)))))
      .then(rs => {
        if (rs.some((r, i) => r.status === "rejected" && MUST.includes(SHELL[i])))
          throw new Error("the build did not arrive whole");
        return caches.open(CACHE).then(c => c.match("./index.html").then(r => c.put("./", r)));
      })
      .then(() => self.skipWaiting())
  );
});

/* ---- THE PAGE IS TAKEN WHOLE OR NOT AT ALL ----
   fetch() answers as soon as the first line of a file is in, and that used to
   win the race against the saved copy. The page is nearly four megabytes on
   the wire after that line. On a line that then stalled or dropped, the app
   was handed half a page: nothing is drawn until the script at its end has
   run, so the phone stood on its opening picture for as long as the line was
   bad, at every try, with a whole copy of the app saved beside it.
   So a file wins only once all of it is here (fileWhole). One the server says
   has not changed (its ETag is the saved one's) is read from the saved copy,
   which cannot stall. Whatever arrives late is still put away, whole, for the
   next open, and the bar (A NEWER BUILD, in index.html) offers the new build.
   The road taken goes along as Server-Timing, the one thing about its own
   file a page can read: Opening the app, in Settings, says it. */
const ROAD_WAIT = 2500;
/* ---- THE SAVED COPY OPENS, AND THE SERVER IS ASKED AFTERWARDS ----
   With a saved copy beside it the page still waited for the server's word on
   it, 2.5 s at the longest. On a phone every other opening ran that clock out
   and then opened the saved copy anyway, three seconds late. So the files a
   build is made of (SHELL) are answered from this build's own cache, all of
   them, and nothing is asked on the way. What is newer is found by the page:
   it reads the server's stamp past every cache (A NEWER BUILD, in index.html),
   has the new worker put its whole build away, and offers it; the next opening
   is that build in any case. Not a file on its own late in the background, as
   before: a new page put into the old build's cache stood there beside the old
   stamp. On this computer's own server the files change without a stamp, so
   there the race still runs. */
const OWN_SERVER = /^(localhost|127\.|\[::1\])/.test(new URL(self.location.href).hostname);
const inShell = path => SHELL.some(f => path === new URL(f, self.location.href).pathname) || path === new URL("./", self.location.href).pathname;
const etagOf = r => String((r && r.headers.get("etag")) || "").replace(/^W\//, "");
function fileRoad(res, road, t0) {
  const h = new Headers();
  ["content-type", "etag", "last-modified"].forEach(k => { const v = res.headers.get(k); if (v) h.set(k, v); });
  h.set("server-timing", "road;desc=" + road + ";dur=" + (Date.now() - t0));
  return new Response(res.body, { status: 200, headers: h });
}
/* the server's answer once all of it is here: "same" when it is the saved one's
   (`cached`), else the whole file. A 404, a 500, a lost line and a half-finished
   file all throw. A download that brings nothing for ROAD_STALL is dropped:
   left open it held the browser's own lock on that address, and every later
   ask for the page stood in line behind it, on a good connection too. */
const ROAD_STALL = 15000;
async function fileWhole(href, opts, cached) {
  const ac = new AbortController();
  let t = 0;
  const beat = () => { clearTimeout(t); t = setTimeout(() => ac.abort(), ROAD_STALL); };
  try {
    beat();
    const res = await fetch(href, Object.assign({ signal: ac.signal }, opts));
    if (!res.ok) throw new Error("the server said " + res.status);
    if (cached && etagOf(res) && etagOf(res) === etagOf(cached)) {
      if (res.body) res.body.cancel().catch(() => {});
      return "same";
    }
    const parts = [], rd = res.body && res.body.getReader();
    while (rd) {
      beat();
      const { done, value } = await rd.read();
      if (done) break;
      parts.push(value);
    }
    const h = new Headers(res.headers);
    ["content-encoding", "content-length", "transfer-encoding"].forEach(k => h.delete(k));
    return new Response(new Blob(parts), { status: 200, headers: h });
  } finally { clearTimeout(t); }
}
/* the race itself: {res, road}, where road is same, new or saved. `keep` puts a
   newer file away, and `put` ends when that is done, however late it came. */
async function fileRace(href, cached, keep, wait) {
  const t0 = Date.now();
  const mine = fileWhole(href, { cache: "no-cache", credentials: "same-origin" }, cached).catch(() => null);
  const put = mine.then(a => a && a !== "same" ? keep(a.clone()) : null).catch(() => {});
  const won = await Promise.race([mine, new Promise(r => setTimeout(r, wait, null))]);
  return won === "same" ? { res: cached, road: "same", put, t0 }
    : won ? { res: won, road: "new", put, t0 } : { res: cached, road: "saved", put, t0 };
}

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    /* "my-shelf-ocr" holds the words read off scanned PDFs: see A SCAN'S WORDS,
       READ ON THE DEVICE in index.html. Minutes of work a new build must not undo. */
    /* "my-shelf-music" holds the songs fetched from Drive: see 🎵 MUSIC FROM YOUR DRIVE in
       index.html. Hundreds of megabytes a new build must not make the reader fetch again. */
    /* "my-shelf-pics" holds the pictures of stories fetched from Drive: see 🎨 PICTURES OF A STORY in index.html. */
    /* "transformers-cache" holds the language model of 🧭 SEARCH BY MEANING in index.html, put there by its
       library: 25 MB a new build must not make the reader fetch again. */
    const keep = [CACHE, SHARE, ART_CACHE, LIB_CACHE, NUDGE_CACHE, "my-shelf-ocr", "my-shelf-music", "my-shelf-book", "my-shelf-pics", "transformers-cache"];
    const old = (await caches.keys()).filter(k => keep.indexOf(k) < 0);
    /* a library an older build's cache already holds moves across before that
       cache goes, so the build that brings LIB_CACHE has no gap of its own */
    try {
      const lib = await caches.open(LIB_CACHE);
      for (const k of old) {
        const c = await caches.open(k);
        for (const req of await c.keys()) {
          let host = "";
          try { host = new URL(req.url).hostname; } catch (_) {}
          if (LIB_HOSTS.indexOf(host) >= 0 && !(await lib.match(req))) {
            const res = await c.match(req);
            if (res) await lib.put(req, res);
          }
        }
      }
    } catch (_) {}
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* ---- THE EVENING NUDGE, ARRIVING ----
   nudge-function.ts decides whether to send and index.html (nudgeSaid) wrote the
   words; this only shows them. A browser refuses a push that shows nothing, so
   there is no staying quiet here: whatever arrives is shown. The cover comes off
   this device's own copy in IndexedDB, shrunk, and anything that goes wrong
   with it leaves the app's icon, because a nudge with no cover is still a nudge.
   The database is opened for a moment and shut, so it can't hold up an upgrade.
   nudgeSeen is the readout behind Send me one now: it tells "the push service
   took it" apart from "it reached this device" and "it could not be shown". */
const NUDGE_CACHE = "my-shelf-nudge";
const NUDGE_SEEN = "nudge-seen";
function nudgeCoverOf(cov) {
  return new Promise((res, rej) => {
    if (!cov || !cov.s || !cov.k) return res("");
    const r = indexedDB.open("myShelf");
    r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (_) {} };
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const db = r.result;
      try {
        const g = db.transaction(cov.s, "readonly").objectStore(cov.s).get(cov.k);
        g.onerror = () => { db.close(); rej(g.error); };
        g.onsuccess = () => { db.close(); res((g.result && g.result.data) || ""); };
      } catch (er) { db.close(); rej(er); }
    };
  }).then(async src => {
    if (!src) return "";
    const bm = await createImageBitmap(await (await fetch(src)).blob());
    const w = 192, h = Math.max(1, Math.min(288, Math.round(w * bm.height / (bm.width || 1))));
    const cv = new OffscreenCanvas(w, h);
    cv.getContext("2d").drawImage(bm, 0, 0, w, h);
    const bytes = new Uint8Array(await (await cv.convertToBlob({ type: "image/jpeg", quality: .75 })).arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return "data:image/jpeg;base64," + btoa(bin);
  });
}
async function nudgeSeen(note) {
  try {
    const c = await caches.open(NUDGE_CACHE);
    await c.put(NUDGE_SEEN, new Response(JSON.stringify(Object.assign({ at: Date.now() }, note)), { headers: { "content-type": "application/json" } }));
  } catch (_) {}
}
async function nudgeShow(data) {
  let said = {};
  try { said = data ? data.json() : {}; } catch (_) {}
  const title = String(said.title || "My Shelf");
  const icon = await Promise.race([
    nudgeCoverOf(said.cov).catch(() => ""),
    new Promise(res => setTimeout(() => res(""), 2500)),
  ]);
  const go = said.go || "read";
  const opts = { body: String(said.body || ""), tag: "nudge", icon: icon || new URL("icon-512.png", self.registration.scope).href, data: { go, on: said.on || "" } };
  if (said.acts) opts.actions = [{ action: "read", title: "📖 Read" }, { action: "log", title: "✎ Log my page" }];
  try {
    await self.registration.showNotification(title, opts);
    await nudgeSeen({ title, cover: !!icon });
  } catch (er) {
    /* the cover is the only part a browser might refuse */
    opts.icon = new URL("icon-512.png", self.registration.scope).href;
    await self.registration.showNotification(title, opts);
    await nudgeSeen({ title, cover: false, err: String((er && er.message) || er).slice(0, 160) });
  }
}
self.addEventListener("push", e => { e.waitUntil(nudgeShow(e.data)); });
/* a tap goes where the icon's shortcuts go (iconGo in index.html): into the open
   app if there is one, so a 5 MB page isn't loaded again, or a new one otherwise */
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const d = e.notification.data || {};
  const go = e.action === "read" || e.action === "log" ? e.action : (d.go || "read");
  e.waitUntil((async () => {
    const scope = self.registration.scope;
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const w = open.find(c => c.url.indexOf(scope) === 0);
    if (w) {
      try { await w.focus(); } catch (_) {}
      w.postMessage({ nudgeGo: go, on: d.on || "" });
      return;
    }
    await self.clients.openWindow(new URL("./?go=" + go + (d.on ? "&on=" + encodeURIComponent(d.on) : ""), scope).href);
  })());
});

/* ---- a file shared to the app from somewhere else ----
   Android hands the file to a POST, which no page can read on the way past, so
   the worker takes it, puts it down in a cache of its own, and sends the
   browser on to the app with a flag. The app collects it on arrival. Sharing a
   ReadEra backup this way saves walking down to Internal storage → ReadEra →
   Backups by hand, which is the whole point.
   The redirect must be an absolute address and a 303, so the browser turns the
   POST into a GET rather than asking to re-send it. */
self.addEventListener("fetch", e => {
  const req = e.request;

  if (req.method === "POST" && new URL(req.url).pathname.endsWith("/share-target")) {
    e.respondWith((async () => {
      let ok = 0;
      try {
        const form = await req.formData();
        const file = form.get("file");
        /* ---- WORDS ARE TOLD FROM A BACKUP BY WHAT IS IN THEM ----
           Android hands a shared LINE of text over as a small file when the
           target takes files. This used to ask the file what it CLAIMED to be
           — `text/plain` — and Android very often declares nothing at all:
           `file.type` is "". Measured from the phone's own share log, a quote
           shared out of a reader arrived with a type this test rejected, so it
           was filed as a backup, redirected with ?shared=1, and never reached
           the quote card. Three landed and the fourth did not, which is exactly
           what a share sheet that sometimes names the type and sometimes does
           not looks like from the outside.
           So: a SMALL file that is not JSON and not a zip is words, whatever it
           says it is. That is the same test the app has always applied one step
           further down the same road — now both sides ask the one question, and
           a declared type is only ever a hint that gets the benefit of the
           doubt. */
        let isWords = false, wordsText = "";
        const isPic = !!(file && file.size && /^image\//.test(file.type || ""));
        if (!isPic && file && file.size && file.size < 20000) {
          try {
            wordsText = await file.text();
            /* a control character is a binary file — a small picture with no type declared is not words */
            isWords = !/^\s*[\[{]/.test(wordsText) && !/^PK/.test(wordsText) && /\S/.test(wordsText) && !/[\x00-\x08]/.test(wordsText);
          } catch (er) { isWords = false; }
        }
        if (isPic) {
          const c = await caches.open(SHARE);
          await c.put(SHARED_IMG_KEY, new Response(file, {
            headers: { "content-type": file.type,
                       "x-shared-name": encodeURIComponent(file.name || "photo") }
          }));
          ok = "i";
        } else if (isWords) {
          const text = wordsText;
          const c = await caches.open(SHARE);
          await c.put(SHARED_TEXT_KEY, new Response(JSON.stringify({ title: "", text, url: "", at: Date.now() }), {
            headers: { "content-type": "application/json" }
          }));
          ok = "t";
        } else if (file && file.size) {
          const c = await caches.open(SHARE);
          await c.put(SHARED_KEY, new Response(file, {
            headers: { "content-type": file.type || "application/octet-stream",
                       "x-shared-name": encodeURIComponent(file.name || "shared") }
          }));
          ok = 1;
        } else {
          const title = String(form.get("title") || ""), text = String(form.get("text") || ""), url = String(form.get("url") || "");
          if ((title + text + url).trim()) {
            const c = await caches.open(SHARE);
            await c.put(SHARED_TEXT_KEY, new Response(JSON.stringify({ title, text, url, at: Date.now() }), {
              headers: { "content-type": "application/json" }
            }));
            ok = "t";
          }
        }
      } catch (err) { ok = 0; }
      return Response.redirect(new URL("./?shared=" + ok, self.registration.scope).href, 303);
    })());
    return;
  }

  if (req.method !== "GET") return;

  let url;
  try { url = new URL(req.url); } catch (_) { return; }

  // Never cache Supabase — login, data and images must always be live.
  if (url.hostname.endsWith("supabase.co")) return;

  // The supabase library from the CDN. The "@2" tag floats, so cached-forever would
  // pin one version for good — serve the cached copy for speed/offline, but refresh
  // it in the background so updates do land eventually. The photo-reader's language
  // files live on tessdata.projectnaptha.com and get the same treatment, so reading
  // a photo keeps working offline once it has worked online.
  // unpkg.com is the fallback home for the same libraries, tried when jsdelivr
  // is blocked or unreachable on a device — whichever one answered gets kept.
  if (LIB_HOSTS.indexOf(url.hostname) >= 0) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            /* An older version of the same file goes when a newer one is put
               away, the way ART_CACHE drops an old fingerprint: before this,
               every library and language file ever fetched stayed for good,
               and a reading-text language file is tens of MB. */
            caches.open(LIB_CACHE).then(async c => {
              const me = libKey(req.url);
              if (me) for (const old of await c.keys()) if (old.url !== req.url && libKey(old.url) === me) await c.delete(old);
              await c.put(req, copy);
            }).catch(() => {});
          }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // The app's own pictures: from ART_CACHE when it has this very address
  // (file and fingerprint), else fetched and put away there, any older
  // fingerprint of the same file thrown out.
  if (url.pathname.indexOf("/art/") >= 0) {
    e.respondWith((async () => {
      const c = await caches.open(ART_CACHE);
      const hit = await c.match(req.url);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) {
        const copy = res.clone();
        (async () => {
          for (const old of await c.keys()) {
            const u = new URL(old.url);
            if (u.pathname === url.pathname && u.search !== url.search) await c.delete(old);
          }
          await c.put(req.url, copy);
        })().catch(() => {});
      }
      return res;
    })());
    return;
  }

  // Our own files: network-first so updates land as soon as you're online,
  // falling back to the cached copy (and then the app shell) when you're not.
  // "Not online" used to mean only a request that failed outright — a connection
  // that is present but crawling (one bar, train wifi) kept the app blank for as
  // long as the request took to die. Now the network gets 2.5 seconds to answer;
  // after that the saved copy opens the app, and the network's answer, whenever
  // it does arrive, still refreshes the cache so the next open is current.
  // Cache under the address without its query, and look it up the same way. The
  // layout check loads index.html ten times a sweep with a different ?devcheck=
  // stamp each time, and every one of those was kept as its own three-quarters
  // of a megabyte until the next build cleared the cache. None of our own files
  // mean anything different for having a query on the end.
  // A page asking with cache: "no-store" wants the server's own answer and
  // nothing else — index.html's check of the build stamp (see THE STAMP CAN
  // LIE there). Answering it from the cache would make that check agree with
  // whatever the cache says.
  if (req.cache === "no-store") { e.respondWith(fetch(req)); return; }
  const key = url.origin + url.pathname;
  const shell = /\/(index\.html)?$/.test(url.pathname) && !/\/addons\//.test(url.pathname);
  /* the worker is kept awake until a late file is put away, not only until the page is answered */
  let done; e.waitUntil(new Promise(r => { done = r; }));
  const answer = (async () => {
    // ---- THE CODE AND ITS STAMP COME FROM THE SAME PLACE ----
    // Pages tells the browser to keep every file ten minutes, so a plain
    // fetch here could hand back the browser's own old copy for ten minutes
    // after a deploy; "no-cache" asks the server every time (an unchanged file
    // costs a 304). And index.html is 3.6 MB where version.js is 263 bytes: on
    // a phone's connection the page could lose the 2.5 s race and come from
    // the cache while its stamp won and came fresh — measured, a phone ran the
    // last build's code under the new build's number, so nothing looked wrong
    // and nothing set about mending it. So once the page has come from the
    // cache, the stamp does too: the page then says the build it really is,
    // its own no-store check finds the server ahead, and the new build is
    // installed and offered (index.html, A NEWER BUILD).
    if (!shell && /\/version\.js$/.test(url.pathname) && Date.now() - shellFromCacheAt < 20000) {
      const hit = await caches.match(key);
      if (hit) return hit;
    }
    /* not into a cache a newer worker has already thrown away */
    const keep = copy => caches.has(CACHE).then(y => y && caches.open(CACHE).then(c => c.put(key, copy)));
    if (!OWN_SERVER && inShell(url.pathname)) {
      const own = await caches.match(key, { cacheName: CACHE });
      /* the stamp only beside its own page: a page that had to come off the network brings a newer one */
      if (own && (shell || !/\/version\.js$/.test(url.pathname) || await caches.match("./index.html", { cacheName: CACHE }))) {
        if (shell) shellFromCacheAt = Date.now();
        return fileRoad(own, "kept", Date.now());
      }
    }
    const cached = await caches.match(key);
    // The page is the fallback for a PAGE only. Handed back for any file, it
    // arrived as the body of config.js or version.js — HTML read as a script —
    // and the app started with no settings and a build named "dev".
    if (!cached) return fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(res => {
      if (res && res.ok) keep(res.clone()).catch(() => {});
      return res;
    }).catch(async () => /\/addons\//.test(url.pathname) && req.mode === "navigate"
      ? new Response("<!DOCTYPE html><meta charset=utf-8><meta name=viewport content='width=device-width'><p style='font:18px/1.5 system-ui;padding:24px'>This one needs a connection the first time. After that it opens without.</p>", { headers: { "content-type": "text/html" } })
      : (shell || req.mode === "navigate")
      ? (await caches.match("./index.html")) || Response.error()
      : Response.error());
    // A 404 or a 500 is an answer, and the race used to accept it as the winner —
    // so a hiccup at the host, or a request landing mid-deploy, showed you an error
    // page while a perfectly good copy of the app sat in the cache unused. Only a
    // real answer can beat the cache, and only once all of it is here.
    const r = await fileRace(req.url, cached, keep, ROAD_WAIT);
    done(r.put);
    if (shell) shellFromCacheAt = r.road === "saved" ? Date.now() : 0;
    return fileRoad(r.res, r.road, r.t0);
  })();
  answer.then(() => done(), () => done());
  e.respondWith(answer);
});
