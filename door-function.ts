// A door for Claude into your own cloud: read only. This file does NOT run in the
// app: it runs inside your Supabase project, so a Claude chat on your computer
// can read the shelf as the cloud holds it now, and the app's diary pages, without
// waiting for tomorrow's backup in Drive. It changes nothing but the time it was
// last opened, and nothing can be written through it.
//
// To set it up (once), from ⚙ Settings → 🔑 Keys and services → 🚪 A door for Claude,
// which shows these steps with the text to copy:
//
//   1. Supabase → SQL Editor → New query: paste what the card shows, Run.
//      It makes one small table that holds the key's fingerprint, never the key.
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
// The key: 32 random bytes made by the app, shown once. The table keeps only its
// SHA-256, so the key can't be read back out of the database. A request brings it
// as ?k=… or in an x-door-key header; without one this file only says it is here.
//
// What it answers, as JSON (every ask but ping needs the key):
//   ?ask=ping                       { ok, version }
//   ?ask=count                      how many books, the newest change, every list's stamp
//   ?ask=books[&since=ms][&limit=n][&ids=a,b]
//                                   book rows, newest change first (limit ≤ 2000)
//   ?ask=meta[&key=name]            the shared lists' names and stamps, or one list
//   ?ask=diary[&days=n][&device=d]  the app's diary pages, the newest n days of each
//                                   device (n ≤ 14): faults, slow presses, 🐞 notes
//
// No npm packages: fetch and WebCrypto only, like the app's other functions.

const FN_VERSION = 1;
const BOOKS_MAX = 2000;
const DAYS_MAX = 14;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-door-key",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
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
  if (!r.ok) throw new Error(/does not exist|schema cache|PGRST205|42P01/.test(text) ? "the door's table isn't there: run the SQL (step 1)" : "the database said " + r.status + ": " + text.slice(0, 160));
  return { rows: text ? JSON.parse(text) : null, range: r.headers.get("content-range") || "" };
}
async function sha256hex(s) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
}
// whose door this key opens; the time it was opened is noted, and nothing else is written
async function whoseKey(key) {
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(key)) return null;
  const hash = await sha256hex(key);
  const { rows } = await db("door?key_hash=eq." + hash + "&select=user_id");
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "GET") return say(405, { error: "this door only reads: ask with GET" });
  const url = new URL(req.url), q = url.searchParams, ask = q.get("ask") || "count";
  try {
    if (ask === "ping") return say(200, { ok: true, version: FN_VERSION });
    const user = await whoseKey(String(req.headers.get("x-door-key") || q.get("k") || "").trim());
    if (!user) return say(401, { error: "no door opens with that key: make the key again in My Shelf (⚙ Settings → 🔑 Keys and services)" });
    const uid = "user_id=eq." + user;

    if (ask === "count") {
      const b = await db("books?" + uid + "&select=modified&order=modified.desc&limit=1", { headers: { Prefer: "count=exact" } });
      const total = parseInt(String(b.range.split("/")[1] || "0"), 10) || 0;
      const m = await db("meta?" + uid + "&select=key,at&order=key.asc");
      return say(200, { ok: true, version: FN_VERSION, now: Date.now(), books: total, newest: (b.rows && b.rows[0] && +b.rows[0].modified) || 0, meta: m.rows || [] });
    }
    if (ask === "books") {
      const limit = num(q.get("limit"), 200, 1, BOOKS_MAX), since = num(q.get("since"), 0, 0, 9e15);
      const ids = String(q.get("ids") || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, BOOKS_MAX);
      let path = "books?" + uid + "&select=id,modified,data&order=modified.desc&limit=" + limit;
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
