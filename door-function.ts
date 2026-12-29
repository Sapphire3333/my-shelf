// A door for Claude into your own cloud: it reads, and takes in what the 📚 button
// hands it. This file does NOT run in the app: it runs inside your Supabase project,
// so a Claude chat on your computer can read the shelf as the cloud holds it now, and
// the app's diary pages, without waiting for tomorrow's backup in Drive; and so the
// 📚 button at claude.ai, AO3 or fanfiction.net can leave a chat or a fic in your cloud
// for whichever copy of My Shelf next syncs; and Claude can leave an answer to a 🐞 report.
// Nothing else can be written through it. And it fetches a recipe's page for 🍳 Cooking,
// since one web page may not read another.
//
// To set it up (once), from ⚙ Settings → 🔑 Keys and services → 🚪 A door for Claude,
// which shows these steps with the text to copy:
//
//   1. Supabase → SQL Editor → New query: paste what the card shows, Run.
//      It makes one small table that holds the keys' fingerprints, never the keys.
//
//   2. Supabase → Edge Functions → Deploy a new function → Via Editor. Name it
//      exactly:  door
//      Delete the sample code, paste this entire file in, press Deploy.
//
//   3. Open the function → Details, turn off "Verify JWT with legacy secret"
//      (older screens: "Enforce JWT verification") and save. A chat brings the
//      door's own key instead of a sign-in, and this file checks it.
//
// Then in My Shelf press Make the key, and give the address it shows to Claude.
// Make the key again to shut the old address; Close the door shuts them all.
// When this file changes, do step 2 again.
//
// The 📚 button gets a key of its own (Make the button's key on the same card; the
// card shows the one SQL line its column needs, run once before this version is
// deployed). That key only hands things in: nothing can be read with it.
//
// The keys: 32 random bytes made by the app, shown once. The table keeps only their
// SHA-256, so a key can't be read back out of the database. A request brings the
// reading key as ?k=… or in an x-door-key header; without one this file only says
// it is here. The button's key comes in an x-door-give-key header, with a POST.
//
// What it answers, as JSON (every ask but ping needs the key):
//   ?ask=ping                       { ok, version }
//   ?ask=count                      how many books, the newest change, every list's stamp
//   ?ask=books[&since=ms][&limit=n][&ids=a,b]
//                                   book rows, newest change first (limit ≤ 2000)
//   ?ask=meta[&key=name]            the shared lists' names and stamps, or one list
//   ?ask=diary[&days=n][&device=d]  the app's diary pages, the newest n days of each
//                                   device (n ≤ 14): faults, slow presses, 🐞 notes
//   ?ask=reports                    the 🐞 reports and the answers to them, whole, newest first
//                                   (a report's large pictures: ?ask=meta&key=screen:bugpic-<id>-<n>)
//   POST ?ask=answer                with the door's key: {id, st, b, m}, kept as the row
//                                   bugans:<id>. st is seen, fixed or answer; b the build it
//                                   was fixed in; m a line to read. It can touch no other row.
//   POST ?ask=give                  with the button's key: the body, one chat or fic as
//                                   the button packs it ({id, here, chat, …}, at most
//                                   GIVE_MAX characters), is kept in the meta table as
//                                   the row inbox:<id> until a copy of My Shelf takes it
//   POST ?ask=recipe                with your sign-in to My Shelf, sent by the app: {url}. The
//                                   page at that address, as {ok, url, html}: scripts, styles
//                                   and drawings taken out, but the tidy recipe many sites carry
//                                   for search engines left in. The app does all the reading of
//                                   it, so a site that changes is mended there and not here. A
//                                   site that refuses is told as {ok: false, why, status}
//   POST ?ask=picture               the same sign-in: {url}, one picture handed on as it is
//                                   Both take only an ordinary web address, one the reader named.
//
// And at …/door/mcp it speaks the Model Context Protocol over HTTP (JSON-RPC by POST,
// plain JSON answers), so the Claude app itself can read the shelf from any chat: add it
// at claude.ai/customize/connectors → + Add → Add custom connector with that address, sign-in
// method "API key", the door's key, sent as "Authorization: Bearer" (the key is also
// taken as x-door-key or ?k=). Three tools, all reading: shelf_count, shelf_find and
// shelf_book. tools/mcp_probe.py in the repository speaks the protocol to it for a test.
//
// No npm packages: fetch and WebCrypto only, like the app's other functions.

const FN_VERSION = 9;
const BOOKS_MAX = 2000;
const DAYS_MAX = 14;
const GIVE_MAX = 3e6;
const PAGE_MAX = 6e6, PAGE_SEND = 1.5e6, PIC_MAX = 10e6, PAGE_WAIT = 14000;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-door-key, x-door-give-key, mcp-protocol-version, mcp-session-id, mcp-method, mcp-name, accept",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const say = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

function serviceKey() {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (k) return k;
  try { return Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"))[0] || ""; } catch (_e) { return ""; }
}
const base = () => (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
function heads(extra) {
  const key = serviceKey();
  const h = { apikey: key, ...(extra || {}) };
  // an older project's service key is a JWT and goes as a bearer too; a newer sb_secret_ key goes as apikey alone
  if (key.startsWith("eyJ")) h.Authorization = "Bearer " + key;
  return h;
}
async function db(path, opts) {
  const r = await fetch(base() + "/rest/v1/" + path, {
    method: (opts && opts.method) || "GET",
    headers: heads({ "Content-Type": "application/json", ...((opts && opts.headers) || {}) }),
    body: opts && opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await r.text();
  if (!r.ok) throw new Error(/give_hash/.test(text) ? "the button's column isn't there: run the one line under 📚 The button, through your cloud" : /does not exist|schema cache|PGRST205|42P01/.test(text) ? "the door's table isn't there: run the SQL (step 1)" : "the database said " + r.status + ": " + text.slice(0, 160));
  return { rows: text ? JSON.parse(text) : null, range: r.headers.get("content-range") || "" };
}
async function sha256hex(s) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
}
// whose door this key opens; the time it was opened is noted, and nothing else is written.
// `col` is the fingerprint column the key is held against: key_hash reads, give_hash hands in.
async function whoseKey(key, col) {
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(key)) return null;
  const hash = await sha256hex(key);
  const { rows } = await db("door?" + (col || "key_hash") + "=eq." + hash + "&select=user_id");
  const user = rows && rows[0] && rows[0].user_id;
  if (!user) return null;
  await db("door?user_id=eq." + user, { method: "PATCH", body: { used_at: Date.now() } });
  return user;
}
async function store(path, opts) {
  const r = await fetch(base() + "/storage/v1/" + path, {
    method: (opts && opts.method) || "GET",
    headers: heads(opts && opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
    body: opts && opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  if (!r.ok) throw new Error("storage said " + r.status + ": " + (await r.text()).slice(0, 160));
  return r;
}
const list = async (prefix, sortDesc) =>
  (await (await store("object/list/shelf", { method: "POST", body: { prefix, limit: 100, offset: 0, sortBy: { column: "name", order: sortDesc ? "desc" : "asc" } } })).json()) || [];
const num = (v, d, lo, hi) => { const n = parseInt(String(v || ""), 10); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

// what the 📚 button hands in: one chat or fic, the shape the button lays on My Shelf's
// own page (<html data-my-shelf-inbox>), kept whole in the meta table as inbox:<id>. Only
// the fields My Shelf reads are kept, each cut to its size; the row goes when a copy of
// My Shelf has taken it (the app deletes it and marks it taken, so no copy takes it twice).
async function give(req, user) {
  const text = await req.text();
  if (text.length > GIVE_MAX) return say(413, { error: "too big: the button hands over at most " + GIVE_MAX + " characters at a time" });
  let o = null;
  try { o = JSON.parse(text); } catch (_e) { return say(400, { error: "the body isn't JSON" }); }
  const id = String(o && o.id || "");
  if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) return say(400, { error: "no id" });
  if (!o.chat || typeof o.chat !== "string") return say(400, { error: "no chat in it" });
  const str = (v, n) => (typeof v === "string" ? v : String(v == null ? "" : v)).slice(0, n);
  const row = { id, here: str(o.here, 400), chat: o.chat, at: +o.at || Date.now(),
    quotes: Array.isArray(o.quotes) ? o.quotes.slice(0, 20).map((s) => str(s, 5000)).filter(Boolean) : [] };
  if (o.fic) row.fic = 1;
  if (o.many) { row.many = str(o.many, 40); row.of = num(o.of, 1, 1, 100000); }
  if (o.name) row.name = str(o.name, 200);
  await db("meta?on_conflict=user_id,key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: { user_id: user, key: "inbox:" + id, value: row } });
  return say(200, { ok: true, version: FN_VERSION, key: "inbox:" + id });
}


// ---- the Model Context Protocol, at …/door/mcp ----
// Every message is a JSON-RPC 2.0 request in a POST; the answer is one JSON object (the
// protocol allows plain JSON instead of an event stream). The 2025 revisions open with
// `initialize`; the 2026-07-28 revision drops the handshake and names its version in a
// header on every call: both are taken, since the Claude app may speak either. No session
// is kept or minted. A notification (no id) is answered 202 with no body. The key is read
// the three ways above; a wrong one gets a plain 401 with no WWW-Authenticate, so the client
// does not go looking for an OAuth server that is not there.
const MCP_PROTOCOLS = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const MCP_PROTOCOL_DEFAULT = "2025-06-18";
const MCP_TEXT_MAX = 140000; // the Claude app shows a tool result of at most about 150,000 characters
const FIND_MAX = 60;
// the kinds a chat asks for, by the word the app keeps on a book's `kind`
const KINDS = { book: "book", fic: "fanfic", ai: "ai" };
const NOT_PART = "&id=not.like.part:*";

const mcpTools = () => [
  { name: "shelf_count", title: "How big the shelf is",
    description: "How many books are on the reader's My Shelf, how many are being read, finished and waiting, how many are fan fiction and AI stories, and when the shelf last changed. Takes no arguments.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "shelf_find", title: "Find books on the shelf",
    description: "Find books on the reader's My Shelf by words in the title, author, series or the titles of a collection's stories (case does not matter; every word must appear). With no words, the books changed most recently. Returns up to `limit` books (20 unless asked, at most 60), newest change first, each with its id, title, author, kind (book, fic or ai), type (standalone, series or collection), status (reading, finished or want), rating out of 10, pages and progress. Pass an id to shelf_book for the book's page.",
    inputSchema: { type: "object", properties: {
      words: { type: "string", description: "words to look for in the title, author, series or story titles; leave empty for the newest changes" },
      kind: { type: "string", enum: ["book", "fic", "ai"], description: "only books of this kind: book, fic (fan fiction) or ai (an AI story)" },
      status: { type: "string", enum: ["reading", "finished", "want"], description: "only books with this status" },
      limit: { type: "integer", minimum: 1, maximum: 60, description: "how many at most (20 unless asked)" } },
      additionalProperties: false } },
  { name: "shelf_book", title: "A book's page",
    description: "One book's page from the reader's My Shelf, by the id shelf_find gave: its fields, summary, the quotes kept on it, the reader's notes, a collection's stories, and for an AI story its chapters (title, length and first line each; pass `chapter` for one chapter's whole text).",
    inputSchema: { type: "object", properties: {
      id: { type: "string", description: "the book's id, from shelf_find" },
      chapter: { type: "integer", minimum: 1, description: "the number of the chapter whose whole text to return" } },
      required: ["id"], additionalProperties: false } },
  { name: "reports_list", title: "The bug reports",
    description: "The 🐞 reports the reader sent from My Shelf, newest first: the id, when, from which screen and build, the words, what was pointed at, the last presses, and the answer it has. state open (the default) lists those with no answer yet, seen those read and not settled, all every one.",
    inputSchema: { type: "object", properties: {
      state: { type: "string", enum: ["open", "seen", "all"], description: "open (no answer yet), seen (read, not settled), or all" },
      limit: { type: "integer", minimum: 1, maximum: 100, description: "how many at most (20 unless asked)" } },
      additionalProperties: false } },
  { name: "report_open", title: "One bug report, with its pictures",
    description: "One 🐞 report whole, by the id reports_list gave, with the pictures the reader sent with it. The words are the reader's own.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "the report's id" } }, required: ["id"], additionalProperties: false } },
  { name: "report_answer", title: "Answer a bug report",
    description: "Leaves an answer on a 🐞 report, which the reader sees in the app. seen: it has been read. fixed: it is put right, with the build it is in, once that build is live. answer: words that settle it. Only when the reader has asked for reports to be worked on.",
    inputSchema: { type: "object", properties: {
      id: { type: "string", description: "the report's id" },
      state: { type: "string", enum: ["seen", "fixed", "answer"] },
      build: { type: "string", description: "the build it is fixed in, as 2026-12-23.8" },
      words: { type: "string", description: "a line or two for the reader" } },
      required: ["id", "state"], additionalProperties: false } },
];

const rpcOk = (id, result) => ({ jsonrpc: "2.0", id, result });
// what a failure says to the chat: a database that gave up on a long read is told plainly
const tidyErr = (e) => { const m = String(e && e.message || e); return /57014|statement timeout|canceling statement/i.test(m) ? "The cloud took too long to read the shelf (it reads faster once every story has taken its light shape, which the app does by itself): ask again in a minute." : m; };
const rpcErr = (id, code, message) => ({ jsonrpc: "2.0", id: id === undefined ? null : id, error: { code, message } });
const textResult = (text, isError) => ({ content: [{ type: "text", text: String(text).slice(0, MCP_TEXT_MAX) }], isError: !!isError });
const plain = (html) => String(html == null ? "" : html).replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>\s*<p>/gi, "\n\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
const when = (ms) => { const n = +ms; return Number.isFinite(n) && n > 0 ? new Date(n > 1e14 ? n / 1000 : n).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "never"; };
// a word in a PostgREST pattern: the reserved characters go, the rest is URL-encoded
const pat = (w) => encodeURIComponent("*" + String(w).replace(/[*%,().\\"'`]/g, " ").replace(/\s+/g, " ").trim() + "*");
const counted = async (path) => { const r = await db(path + "&select=id&limit=1", { headers: { Prefer: "count=exact" } }); return parseInt(String(r.range.split("/")[1] || "0"), 10) || 0; };

// the database gives a query eight seconds; counting by a field inside data reads every row's body,
// and a shelf whose stories are still whole in the cloud is a hundred megabytes of those. So the
// shelf is read a thousand rows a page, two small columns each, and counted here.
async function shelfCount(uid) {
  const all = await counted("books?" + uid + NOT_PART);
  const by = { reading: 0, finished: 0, want: 0, fic: 0, ai: 0 };
  for (let from = 0; from <= all; from += 1000) {
    const { rows } = await db("books?" + uid + NOT_PART + "&select=status:data->>status,kind:data->>kind&order=id.asc&limit=1000&offset=" + from);
    for (const r of rows || []) { if (r.status === "reading" || r.status === "finished" || r.status === "want") by[r.status]++; if (r.kind === KINDS.fic) by.fic++; else if (r.kind === KINDS.ai) by.ai++; }
    if (!rows || rows.length < 1000) break;
  }
  const newest = await db("books?" + uid + NOT_PART + "&select=modified&order=modified.desc&limit=1");
  const at = newest.rows && newest.rows[0] ? +newest.rows[0].modified : 0;
  return [
    "Books on the shelf: " + all + " (a collection of stories counts once here; its stories are listed on its page).",
    "Being read: " + by.reading + ". Finished: " + by.finished + ". Waiting to be read: " + by.want + ".",
    "Of them, fan fiction: " + by.fic + "; AI stories: " + by.ai + ".",
    "The shelf last changed " + when(at) + ".",
  ].join("\n");
}

const HEAD_COLS = "id,modified,title:data->>title,author:data->>author,kind:data->>kind,type:data->>type,status:data->>status,rating:data->>rating,pages:data->>pages,progress:data->>progress,series:data->>series,seriesNum:data->>seriesNum,dateFinished:data->>dateFinished";
const line = (r) => {
  const bits = [r.kind && r.kind !== "book" ? (r.kind === KINDS.ai ? "AI story" : r.kind === KINDS.fic ? "fic" : r.kind) : "", r.type === "collection" ? "collection" : r.series ? "series: " + r.series + (r.seriesNum ? " #" + r.seriesNum : "") : "",
    r.status || "", r.rating != null && r.rating !== "" ? r.rating + "/10" : "", r.pages ? r.pages + " pages" : "", r.progress ? "at " + r.progress : "", r.dateFinished ? "finished " + r.dateFinished : ""].filter(Boolean);
  return "- " + (r.title || "(no title)") + (r.author ? " — " + r.author : "") + (bits.length ? " (" + bits.join(", ") + ")" : "") + "  id: " + r.id;
};

async function shelfFind(uid, a) {
  const words = String(a.words || "").split(/\s+/).map((w) => w.trim()).filter(Boolean).slice(0, 8);
  const limit = num(a.limit, 20, 1, FIND_MAX);
  let path = "books?" + uid + NOT_PART + "&select=" + HEAD_COLS + "&order=modified.desc&limit=" + limit;
  if (Object.hasOwn(KINDS, String(a.kind || ""))) path += "&data->>kind=eq." + KINDS[a.kind];
  if (a.status && ["reading", "finished", "want"].includes(a.status)) path += "&data->>status=eq." + a.status;
  const one = (w) => "or(data->>title.ilike." + pat(w) + ",data->>author.ilike." + pat(w) + ",data->>series.ilike." + pat(w) + ",data->>entries.ilike." + pat(w) + ")";
  if (words.length === 1) path += "&" + one(words[0]).replace(/^or\(/, "or=(");
  else if (words.length > 1) path += "&and=(" + words.map(one).join(",") + ")";
  const { rows } = await db(path);
  if (!rows || !rows.length) return words.length ? "No book on the shelf has " + words.map((w) => '"' + w + '"').join(" and ") + " in its title, author, series or story titles." : "The shelf is empty.";
  return (words.length ? rows.length + (rows.length === limit ? " or more" : "") + " found, newest change first:" : "The " + rows.length + " books changed most recently:") + "\n" + rows.map(line).join("\n");
}

// a story's older chapters rest in one gzipped file (OLD CHAPTERS REST, PACKED in index.html): {k: {part: data}}
async function packOf(uid, f) {
  const r = await fetch(base() + "/storage/v1/object/shelf/" + uid.split("eq.")[1] + "/parts/" + encodeURIComponent(f), { headers: heads({}) });
  if (!r.ok || !r.body) return {};
  const o = JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).text());
  return (o && o.k) || {};
}
// a book's row, whole: its head and the part rows it points at (see THE STORIES TRAVEL LIGHT in index.html)
async function bookWhole(uid, id) {
  const { rows } = await db("books?" + uid + "&id=eq." + encodeURIComponent(id) + "&select=id,modified,data");
  const row = rows && rows[0];
  if (!row || !row.data) return null;
  const b = row.data; b.id = row.id; b.modified = row.modified || b.modified;
  const pt = b.pt; delete b.pt;
  if (pt && typeof pt === "object") {
    const ids = [], got = new Map();
    const z = pt.z && pt.z.f && pt.z.k ? pt.z : null, pack = z ? await packOf(uid, z.f) : {};
    const want = (key, hash) => { const rid = "part:" + id + ":" + key; if (z && z.k[key] === hash && pack[key] !== undefined) got.set(rid, pack[key]); else ids.push(rid); };
    if (Array.isArray(pt.ch)) for (const x of pt.ch) if (Array.isArray(x)) want("ch:" + x[0], x[1]);
    for (const k of ["pr", "disc", "nb", "mk"]) if (pt[k]) want(k, pt[k]);
    for (let i = 0; i < ids.length; i += 60) {
      const r = await db("books?" + uid + "&id=in.(" + ids.slice(i, i + 60).map((s) => '"' + s + '"').join(",") + ")&select=id,data");
      for (const p of r.rows || []) got.set(p.id, p.data);
    }
    if (Array.isArray(pt.ch)) b.chapters = pt.ch.map((x) => got.get("part:" + id + ":ch:" + (x && x[0]))).filter((c) => c !== undefined);
    const v = (x) => (x && typeof x === "object" && !Array.isArray(x) && "v" in x) ? x.v : x;
    for (const [k, f] of [["pr", "prompts"], ["disc", "discussion"], ["nb", "nb"], ["mk", "marks"]]) if (pt[k] && got.has("part:" + id + ":" + k)) b[f] = v(got.get("part:" + id + ":" + k));
  }
  return b;
}

async function shelfBook(uid, a) {
  const id = String(a.id || "").trim();
  if (!id) return textResult("Which book? Pass the id shelf_find gave.", true);
  const b = await bookWhole(uid, id);
  if (!b) return textResult("No book on the shelf has the id " + id + ".", true);
  const ch = Array.isArray(b.chapters) ? b.chapters : [];
  if (a.chapter) {
    const n = num(a.chapter, 0, 1, 100000), c = ch[n - 1];
    if (!c) return textResult((b.title || id) + " has " + ch.length + " chapter" + (ch.length === 1 ? "" : "s") + ", no chapter " + n + ".", true);
    return textResult("# " + (b.title || "(no title)") + " — chapter " + n + (c.title ? ": " + c.title : "") + "\n\n" + plain(c.text || c.html || ""));
  }
  const L = [];
  L.push("# " + (b.title || "(no title)") + (b.author ? " — " + b.author : ""));
  L.push(line(Object.assign({}, b, { rating: b.rating })).replace(/^- /, "").replace(/  id: .*$/, ""));
  const list = (k, v) => { if (Array.isArray(v) && v.length) L.push(k + ": " + v.join(", ")); else if (v && !Array.isArray(v)) L.push(k + ": " + v); };
  list("Genres", b.genres); list("Tags", b.keywords); list("Fandoms", b.fandoms); list("Characters", b.characters); list("Ships", b.ships);
  if (b.audience) L.push("Audience: " + b.audience);
  if (b.setIn) L.push("Set in: " + (typeof b.setIn === "string" ? b.setIn : JSON.stringify(b.setIn)));
  if (b.link) L.push("Link: " + b.link);
  if (b.dnf) L.push("Not finished (DNF)" + (Array.isArray(b.dnfReasons) && b.dnfReasons.length ? ": " + b.dnfReasons.join(", ") : ""));
  if (b.rereads) L.push("Read " + (1 + (+b.rereads || 0)) + " times.");
  if (b.summary) L.push("\nSummary:\n" + plain(b.summary).slice(0, 4000));
  const q = Array.isArray(b.quotes) ? b.quotes.map(plain).filter(Boolean) : [];
  if (q.length) L.push("\nQuotes kept (" + q.length + "):\n" + q.slice(0, 40).map((t) => "- " + t).join("\n"));
  for (const [k, name] of [["pros", "Liked"], ["cons", "Did not like"], ["meh", "Neither"]]) if (Array.isArray(b[k]) && b[k].length) L.push(name + ": " + b[k].map(plain).join("; "));
  if (b.canvasText) L.push("\nNotes:\n" + plain(b.canvasText).slice(0, 4000));
  if (Array.isArray(b.entries) && b.entries.length) {
    L.push("\nStories in this collection (" + b.entries.length + "):");
    b.entries.slice(0, 200).forEach((e, i) => L.push((i + 1) + ". " + (e.title || "(no title)") + (e.author ? " — " + e.author : "") + (e.status ? " (" + e.status + (e.rating != null && e.rating !== "" ? ", " + e.rating + "/10" : "") + ")" : "")));
  }
  if (ch.length) {
    L.push("\nChapters (" + ch.length + "; ask for one with chapter: n):");
    ch.forEach((c, i) => { const t = plain((c && (c.text || c.html)) || ""); L.push((i + 1) + ". " + ((c && c.title) || "Chapter " + (i + 1)) + " (" + (c && c.words ? c.words + " words" : t.length + " characters") + ")" + (t ? " — " + t.slice(0, 160).replace(/\s+/g, " ") + (t.length > 160 ? "…" : "") : "")); });
  }
  if (Array.isArray(b.prompts) && b.prompts.length) L.push("\nPrompts written for it: " + b.prompts.length + ".");
  if (Array.isArray(b.discussion) && b.discussion.length) L.push("Replies of talk about it: " + b.discussion.length + ".");
  if (b.nb && typeof b.nb === "object" && Array.isArray(b.nb.ch) && b.nb.ch.length) L.push("The reader's notebook has " + b.nb.ch.length + " part" + (b.nb.ch.length === 1 ? "" : "s") + ".");
  L.push("\nLast changed " + when(b.modified) + ". id: " + b.id);
  return textResult(L.join("\n"));
}

// ---- the 🐞 reports, for a chat that has only this connector: one on the reader's phone or in the cloud ----
const REPORT_ID = /^[a-z0-9]{4,40}$/;
const reportLine = (r, a) => [
  "- " + r.id + " · " + when(r.t) + " · " + [r.dev, r.v, r.b].filter(Boolean).join(", ") + (r.k ? " · " + r.k : "") + (r.n ? " · " + r.n + (r.n === 1 ? " picture" : " pictures") : "") + " · " + (a ? a.st + (a.b ? " in " + a.b : "") : "OPEN"),
  "  " + String(r.m || "(no words)"),
  r.re ? "  about the report " + r.re : "",
  r.pt ? "  pointed at: " + (typeof r.pt === "string" ? r.pt : JSON.stringify(r.pt)).slice(0, 400) : "",
  Array.isArray(r.after) && r.after.length ? "  pressed before it: " + r.after.map((z) => (Array.isArray(z) ? z[2] : z)).join(" | ").slice(0, 400) : "",
  a && a.m ? "  answered: " + a.m : "",
].filter(Boolean).join("\n");
async function reportRows(uid) {
  const { rows } = await db("meta?" + uid + "&or=(key.like.bug:*,key.like.bugans:*)&select=key,value&order=at.desc&limit=600");
  const ans = new Map(), reps = [];
  for (const r of rows || []) { if (!r || !r.value) continue; if (String(r.key).startsWith("bugans:")) ans.set(String(r.key).slice(7), r.value); else reps.push(r.value); }
  return { reps: reps.sort((a, b) => (+b.t || 0) - (+a.t || 0)), ans };
}
async function reportsList(uid, a) {
  const { reps, ans } = await reportRows(uid), want = ["open", "seen", "all"].includes(a.state) ? a.state : "open";
  const l = reps.filter((r) => { const x = ans.get(r.id); return want === "all" || (want === "open" ? !x : !!x && x.st === "seen"); });
  if (!l.length) return want === "all" ? "No reports have been sent." : want === "open" ? "No report is waiting: every one has an answer. state seen lists those read and not settled." : "No report is read and unsettled.";
  const n = num(a.limit, 20, 1, 100);
  return l.length + (l.length === 1 ? " report" : " reports") + (l.length > n ? ", the newest " + n : "") + ":\n" + l.slice(0, n).map((r) => reportLine(r, ans.get(r.id))).join("\n");
}
async function reportOpen(uid, a) {
  const id = String(a.id || "").trim();
  if (!REPORT_ID.test(id)) return textResult("Which report? Pass the id reports_list gave.", true);
  const { reps, ans } = await reportRows(uid), r = reps.find((x) => x.id === id);
  if (!r) return textResult("No report has the id " + id + ".", true);
  const rest = {};
  for (const k of Object.keys(r)) if (!["th", "id", "t", "dev", "v", "b", "k", "n", "m", "re", "pt", "after"].includes(k)) rest[k] = r[k];
  const out = textResult(reportLine(r, ans.get(id)) + "\nThe rest of it: " + JSON.stringify(rest).slice(0, 20000)), pics = Math.min(4, +r.n || 0);
  let size = 0;
  for (let i = 0; i < pics; i++) {
    const got = await db("meta?" + uid + "&key=eq." + encodeURIComponent("screen:bugpic-" + id + "-" + i) + "&select=value");
    const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String((got.rows && got.rows[0] && got.rows[0].value && got.rows[0].value.data) || ""));
    if (!m) { out.content.push({ type: "text", text: "Picture " + (i + 1) + " has not reached the cloud." }); continue; }
    if ((size += m[2].length) > 4000000) { out.content.push({ type: "text", text: "Picture " + (i + 1) + " is left out: too much for one answer." }); break; }
    out.content.push({ type: "image", data: m[2], mimeType: m[1] });
  }
  return out;
}
async function reportAnswer(uid, user, a) {
  const id = String(a.id || "").trim();
  if (!REPORT_ID.test(id)) return textResult("Which report? Pass the id reports_list gave.", true);
  if (!ANSWER_STATES.includes(a.state)) return textResult("state is one of " + ANSWER_STATES.join(", ") + ".", true);
  if (!(await reportRows(uid)).reps.some((r) => r.id === id)) return textResult("No report has the id " + id + ".", true);
  await answerPut(user, { id, st: a.state, b: a.build, m: a.words });
  return textResult("Left on " + id + ": " + a.state + (a.build ? " in " + a.build : "") + ".");
}

async function mcpCall(uid, p, user) {
  const name = String(p && p.name || ""), a = (p && p.arguments && typeof p.arguments === "object") ? p.arguments : {};
  if (name === "shelf_count") return textResult(await shelfCount(uid));
  if (name === "shelf_find") return textResult(await shelfFind(uid, a));
  if (name === "shelf_book") return await shelfBook(uid, a);
  if (name === "reports_list") return textResult(await reportsList(uid, a));
  if (name === "report_open") return await reportOpen(uid, a);
  if (name === "report_answer") return await reportAnswer(uid, user, a);
  return null;
}

async function mcpOne(m, uid, user) {
  if (!m || m.jsonrpc !== "2.0" || typeof m.method !== "string") return rpcErr(m && m.id, -32600, "not a JSON-RPC 2.0 request");
  if (m.id === undefined) return null; // a notification: initialized, cancelled… nothing to answer
  try {
    switch (m.method) {
      case "initialize": {
        const asked = String(m.params && m.params.protocolVersion || "");
        return rpcOk(m.id, { protocolVersion: MCP_PROTOCOLS.includes(asked) ? asked : MCP_PROTOCOL_DEFAULT, capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "my-shelf-door", title: "My Shelf", version: String(FN_VERSION) },
          instructions: "The reader's own bookshelf (My Shelf). shelf_count says how big it is, shelf_find finds books by words or lists the newest changes, shelf_book opens one book's page by id. reports_list and report_open read the 🐞 reports the reader sent from the app, and report_answer leaves an answer on one; nothing else can be changed." });
      }
      case "ping": return rpcOk(m.id, {});
      case "tools/list": return rpcOk(m.id, { tools: mcpTools() });
      case "tools/call": {
        let r;
        try { r = await mcpCall(uid, m.params, user); } catch (e) { return rpcOk(m.id, textResult(tidyErr(e), true)); }
        return r ? rpcOk(m.id, r) : rpcErr(m.id, -32602, "Unknown tool: " + String(m.params && m.params.name || ""));
      }
      case "resources/list": return rpcOk(m.id, { resources: [] });
      case "resources/templates/list": return rpcOk(m.id, { resourceTemplates: [] });
      case "prompts/list": return rpcOk(m.id, { prompts: [] });
      default: return rpcErr(m.id, -32601, "Method not found: " + m.method);
    }
  } catch (e) { return rpcErr(m.id, -32603, tidyErr(e)); }
}

async function mcp(req, q) {
  const proto = req.headers.get("mcp-protocol-version") || "";
  const H = { ...CORS, "Content-Type": "application/json", ...(proto ? { "MCP-Protocol-Version": proto } : {}) };
  if (req.method === "GET" || req.method === "DELETE") return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
  if (req.method !== "POST") return new Response(JSON.stringify(rpcErr(null, -32600, "POST a JSON-RPC request")), { status: 405, headers: H });
  const auth = String(req.headers.get("authorization") || "").trim();
  const key = (auth.replace(/^Bearer\s+/i, "") || "").trim() || String(req.headers.get("x-door-key") || q.get("k") || "").trim();
  const user = await whoseKey(key);
  if (!user) return new Response(JSON.stringify(rpcErr(null, -32001, "no door opens with that key: in My Shelf, ⚙ Settings → 🔑 Keys and services → 🚪 A door for Claude")), { status: 401, headers: H });
  const uid = "user_id=eq." + user;
  let body;
  try { body = await req.json(); } catch (_e) { return new Response(JSON.stringify(rpcErr(null, -32700, "the body isn't JSON")), { status: 400, headers: H }); }
  const msgs = Array.isArray(body) ? body : [body];
  const out = [];
  for (const m of msgs) { const r = await mcpOne(m, uid, user); if (r) out.push(r); }
  if (!out.length) return new Response(null, { status: 202, headers: CORS });
  return new Response(JSON.stringify(Array.isArray(body) ? out : out[0]), { status: 200, headers: H });
}

// an answer to a 🐞 report: one row of its own beside the report, so nothing the reader wrote can be changed here
const ANSWER_STATES = ["seen", "fixed", "answer"];
async function answerPut(user, o) {
  const value = { st: o.st, b: String(o.b || "").slice(0, 40), m: String(o.m || "").slice(0, 2000), t: Date.now() };
  await db("meta?on_conflict=user_id,key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: { user_id: user, key: "bugans:" + o.id, value } });
}
async function answer(req, user) {
  const text = await req.text();
  if (text.length > 20000) return say(413, { error: "too long for an answer" });
  let o = null;
  try { o = JSON.parse(text); } catch (_e) { return say(400, { error: "the body isn't JSON" }); }
  const id = String(o && o.id || ""), st = String(o && o.st || "");
  if (!/^[a-z0-9]{4,40}$/.test(id)) return say(400, { error: "no report id" });
  if (!ANSWER_STATES.includes(st)) return say(400, { error: "st is one of " + ANSWER_STATES.join(", ") });
  await answerPut(user, { id, st, b: o.b, m: o.m });
  return say(200, { ok: true, version: FN_VERSION, key: "bugans:" + id });
}

// ---- a recipe's page, for Cooking ----
// Only the owner may ask: the app sends its own sign-in, and that account has to have a door here.
async function whoSigned(req) {
  const token = String(req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (token.length < 40) return null;
  const r = await fetch(base() + "/auth/v1/user", { headers: { apikey: Deno.env.get("SUPABASE_ANON_KEY") || String(req.headers.get("apikey") || ""), Authorization: "Bearer " + token } });
  if (!r.ok) return null;
  const user = String(((await r.json()) || {}).id || "");
  if (!/^[0-9a-f-]{36}$/.test(user)) return null;
  const { rows } = await db("door?user_id=eq." + user + "&select=user_id");
  return rows && rows[0] ? user : null;
}
// an ordinary web address, never one inside a network, and never a site My Shelf leaves alone
function webAddress(s) {
  let u = null;
  try { u = new URL(String(s || "").trim()); } catch (_e) { return null; }
  const h = u.hostname.toLowerCase();
  if (!/^https?:$/.test(u.protocol) || u.port || u.username || u.password) return null;
  if (!/\.[a-z][a-z0-9-]+$/.test(h) || /(^|\.)(localhost|local|internal|intranet|lan|home|arpa|onion|test|invalid)$/.test(h)) return null;
  if (/(^|\.)(archiveofourown\.org|youtube\.com|youtu\.be)$/.test(h)) return null;
  return u;
}
// follows a page that has moved, looking at each address it is sent to
async function fetchWeb(first, accept) {
  let u = webAddress(first);
  if (!u) throw new Error("that is not a web address this helper goes to");
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), PAGE_WAIT);
  try {
    for (let i = 0; i < 6; i++) {
      const r = await fetch(u.href, { redirect: "manual", signal: ctl.signal, headers: { "User-Agent": "Mozilla/5.0 (compatible; My Shelf; one reader's cookbook)", Accept: accept, "Accept-Language": "en;q=0.9,*;q=0.5" } });
      if (r.status < 300 || r.status > 399 || !r.headers.get("location")) return { r, url: u.href, done: () => clearTimeout(t) };
      try { await r.body?.cancel(); } catch (_e) { /* nothing to let go of */ }
      u = webAddress(new URL(r.headers.get("location"), u.href).href);
      if (!u) throw new Error("the site sends on to an address this helper doesn't go to");
    }
    throw new Error("the site sends round in a circle");
  } catch (e) { clearTimeout(t); throw e && e.name === "AbortError" ? new Error("the site did not answer in time") : e; }
}
async function bytesUpTo(r, max) {
  const parts = [], rd = r.body.getReader();
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    n += value.length;
    if (n > max) { try { await rd.cancel(); } catch (_e) { /* let go of */ } throw new Error("too big"); }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
async function recipePage(url) {
  const { r, url: at, done } = await fetchWeb(url, "text/html,application/xhtml+xml");
  try {
    if (!r.ok) { try { await r.body?.cancel(); } catch (_e) { /* let go of */ } return say(200, { ok: false, version: FN_VERSION, why: "refused", status: r.status, url: at }); }
    const type = r.headers.get("content-type") || "";
    if (type && !/html|xml|text\/plain/i.test(type)) { try { await r.body?.cancel(); } catch (_e) { /* let go of */ } return say(200, { ok: false, version: FN_VERSION, why: "not a page", type, url: at }); }
    const raw = await bytesUpTo(r, PAGE_MAX), head = new TextDecoder("latin1").decode(raw.slice(0, 3000));
    let set = (/charset=["']?([\w-]+)/i.exec(type) || /charset=["']?([\w-]+)/i.exec(head) || [])[1] || "utf-8", html = "";
    try { html = new TextDecoder(set).decode(raw); } catch (_e) { html = new TextDecoder().decode(raw); }
    const kept = [];
    html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (_a, attrs, body) => (/ld\+json/i.test(attrs) ? (kept.push('<script type="application/ld+json">' + body + "</" + "script>"), "") : ""))
      .replace(/<style\b[\s\S]*?<\/style\s*>/gi, "").replace(/<svg\b[\s\S]*?<\/svg\s*>/gi, "").replace(/<!--[\s\S]*?-->/g, "").replace(/data:[a-z]+\/[^"'\s>]{200,}/gi, "");
    return say(200, { ok: true, version: FN_VERSION, url: at, html: (kept.join("\n") + html).slice(0, PAGE_SEND) });
  } finally { done(); }
}
async function recipePicture(url) {
  const { r, done } = await fetchWeb(url, "image/avif,image/webp,image/*");
  try {
    const type = (r.headers.get("content-type") || "").split(";")[0].trim();
    if (!r.ok || !/^image\/(jpeg|png|webp|avif|gif)$/i.test(type)) { try { await r.body?.cancel(); } catch (_e) { /* let go of */ } return say(200, { ok: false, version: FN_VERSION, why: r.ok ? "not a picture" : "refused", status: r.status }); }
    return new Response(await bytesUpTo(r, PIC_MAX), { status: 200, headers: { ...CORS, "Content-Type": type } });
  } finally { done(); }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url), q = url.searchParams, ask = q.get("ask") || "count";
  if (/\/mcp\/?$/.test(url.pathname)) { try { return await mcp(req, q); } catch (e) { return say(500, { error: String(e && e.message || e) }); } }
  try {
    if (req.method === "POST") {
      if (ask === "answer") {
        const who = await whoseKey(String(req.headers.get("x-door-key") || "").trim());
        if (!who) return say(401, { error: "no door opens with that key" });
        return await answer(req, who);
      }
      if (ask === "recipe" || ask === "picture") {
        if (!await whoSigned(req)) return say(401, { error: "sign in to My Shelf first" });
        let o = null;
        try { o = JSON.parse((await req.text()).slice(0, 5000)); } catch (_e) { return say(400, { error: "the body isn't JSON" }); }
        try { return ask === "recipe" ? await recipePage(o && o.url) : await recipePicture(o && o.url); }
        catch (e) { return say(200, { ok: false, version: FN_VERSION, why: String(e && e.message || e).slice(0, 200) }); }
      }
      if (ask !== "give") return say(405, { error: "a POST is ?ask=give, from the 📚 button, or ?ask=answer" });
      const user = await whoseKey(String(req.headers.get("x-door-give-key") || "").trim(), "give_hash");
      if (!user) return say(401, { error: "no door takes that key: make the button's key again in My Shelf (⚙ Settings → 🔑 Keys and services) and paste it into the button" });
      return await give(req, user);
    }
    if (req.method !== "GET") return say(405, { error: "ask with GET, or hand in with POST ?ask=give" });
    if (ask === "ping") return say(200, { ok: true, version: FN_VERSION });
    const user = await whoseKey(String(req.headers.get("x-door-key") || q.get("k") || "").trim());
    if (!user) return say(401, { error: "no door opens with that key: make the key again in My Shelf (⚙ Settings → 🔑 Keys and services)" });
    const uid = "user_id=eq." + user;

    if (ask === "count") {
      const b = await db("books?" + uid + "&id=not.like.part:*&select=modified&order=modified.desc&limit=1", { headers: { Prefer: "count=exact" } });
      const total = parseInt(String(b.range.split("/")[1] || "0"), 10) || 0;
      const m = await db("meta?" + uid + "&select=key,at&order=key.asc");
      return say(200, { ok: true, version: FN_VERSION, now: Date.now(), books: total, newest: (b.rows && b.rows[0] && +b.rows[0].modified) || 0, meta: m.rows || [] });
    }
    if (ask === "books") {
      const limit = num(q.get("limit"), 200, 1, BOOKS_MAX), since = num(q.get("since"), 0, 0, 9e15);
      const ids = String(q.get("ids") || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, BOOKS_MAX);
      let path = "books?" + uid + "&id=not.like.part:*&select=id,modified,data&order=modified.desc&limit=" + limit; // part rows (a story's chapters, see THE STORIES TRAVEL LIGHT in index.html) are not books
      if (since) path += "&modified=gt." + since;
      if (ids.length) path += "&id=in.(" + ids.map((s) => '"' + s.replace(/["\\]/g, "") + '"').join(",") + ")";
      const { rows } = await db(path);
      return say(200, { ok: true, now: Date.now(), books: rows || [] });
    }
    if (ask === "meta") {
      const key = q.get("key");
      if (!key) return say(200, { ok: true, now: Date.now(), meta: (await db("meta?" + uid + "&select=key,at&order=key.asc")).rows || [] });
      const { rows } = await db("meta?" + uid + "&key=eq." + encodeURIComponent(key) + "&select=key,at,value");
      return rows && rows[0] ? say(200, { ok: true, ...rows[0] }) : say(404, { error: "no list by that name" });
    }
    if (ask === "reports") {
      const { rows } = await db("meta?" + uid + "&or=(key.like.bug:*,key.like.bugans:*)&select=key,at,value&order=at.desc&limit=600");
      return say(200, { ok: true, now: Date.now(), rows: rows || [] });
    }
    if (ask === "diary") {
      const days = num(q.get("days"), 3, 1, DAYS_MAX), only = q.get("device") || "", root = user + "/diary";
      const pages = [];
      for (const d of await list(root + "/", false)) {
        const dev = String(d.name || "");
        if (!dev || d.id || (only && dev !== only)) continue; // a folder has no id
        const files = (await list(root + "/" + dev + "/", true)).filter((f) => f.id && /\.json$/.test(f.name)).slice(0, days);
        for (const f of files) {
          try { pages.push({ device: dev, day: f.name.replace(/\.json$/, ""), page: await (await store("object/shelf/" + root + "/" + dev + "/" + f.name)).json() }); }
          catch (e) { pages.push({ device: dev, day: f.name.replace(/\.json$/, ""), error: String(e && e.message || e) }); }
        }
      }
      return say(200, { ok: true, now: Date.now(), pages });
    }
    return say(400, { error: "unknown ask: ping, count, books, meta or diary" });
  } catch (e) {
    return say(500, { error: String(e && e.message || e) });
  }
});
