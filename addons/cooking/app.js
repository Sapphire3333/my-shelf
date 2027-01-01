/* ============================================================
   Cooking
   ------------------------------------------------------------
   Storage lives in IndexedDB (database "cookbook"):

     meals    one record per meal, photo bytes stripped out
     images   one JPEG Blob per photo, key "<mealId>__<itemId>"
     backups  numbered snapshots, restorable by a 4-digit code
     meta     settings, meal order, pantry, deletion tombstones

   Photos are Blobs rather than base64 data URLs: about a third
   smaller, disk-backed rather than held in memory, and shared by
   reference with backups so a snapshot costs almost nothing.
   They only become data URLs when you export a backup file, which
   keeps that file byte-compatible with the original artifact
   version of this app.
   ============================================================ */

const { useState, useEffect, useRef, useCallback, useMemo } = React;
const html = htm.bind(React.createElement);
const Frag = React.Fragment;

/* data.js and recipe-parser.js are separate files, which means either can fail
   to arrive — a half-finished upload, a stale cache, a typo in a filename. When
   that happens the app carries on with empty charts and says so, rather than
   dying the moment you open a tab that needed them. */
const COOK_TEMPS = window.COOK_TEMPS || [];
const DONENESS = window.DONENESS || [];
const PANTRY_GROUPS = window.PANTRY_GROUPS || [];
const Offers = window.CookOffers;
const STARTER_MEALS = window.STARTER_MEALS || [];
const Parser = window.RecipeParser || {
  parseRecipe: () => null,
  ingredientKey: (s) => String(s || "").toLowerCase().replace(/[^a-z\s-]/g, " ").replace(/\s+/g, " ").trim(),
};
const MISSING_FILES = [
  !window.COOK_TEMPS && "data.js",
  !window.RecipeParser && "recipe-parser.js",
].filter(Boolean);

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */
const MEAL_TYPES = ["Breakfast", "Lunch", "Dinner", "Snack", "Dessert"];
const DEVICES = ["Oven", "Air fryer", "Stovetop", "Microwave", "Grill", "Slow cooker", "No-cook"];
const RATING_BANDS = [
  { id: "r9", label: "9.0 +", test: (r) => r >= 9 },
  { id: "r7", label: "7.0 – 8.9", test: (r) => r >= 7 && r < 9 },
  { id: "r5", label: "5.0 – 6.9", test: (r) => r >= 5 && r < 7 },
  { id: "r0", label: "Below 5", test: (r) => r > 0 && r < 5 },
];
const TIME_BANDS = [
  { id: "t15", label: "Under 15 min", test: (t) => t < 15 },
  { id: "t30", label: "15 – 30 min", test: (t) => t >= 15 && t <= 30 },
  { id: "t60", label: "30 – 60 min", test: (t) => t > 30 && t <= 60 },
  { id: "t99", label: "Over 60 min", test: (t) => t > 60 },
];
const SWATCHES = [
  "#1C2419", "#5B6152", "#9AA08F", "#FFFFFF", "#D8341F", "#F06543",
  "#E8720C", "#F5A623", "#F5D90A", "#B8C42A", "#3E8E4F", "#1E6E5C",
  "#35B6B4", "#2465C9", "#173F8A", "#7A3FBF", "#C13FA6", "#7A4A21",
];
const FRAMES = {
  none: { label: "No frame" },
  sakura: { label: "Sakura", emoji: ["🌸", "💮", "🌷"], edge: "#F0BFCE" },
  leaves: { label: "Fresh leaves", emoji: ["🍃", "🌿", "☘️"], edge: "#B8D3A8" },
  autumn: { label: "Autumn leaves", emoji: ["🍁", "🍂", "🌰"], edge: "#E0B183" },
  citrus: { label: "Citrus grove", emoji: ["🍋", "🍊", "🍃"], edge: "#EEDA96" },
  berries: { label: "Berries", emoji: ["🍓", "🫐", "🍒"], edge: "#E3AEBE" },
  herbs: { label: "Herb garden", emoji: ["🌱", "🪴", "🌾"], edge: "#C6CCA4" },
};
/* The leaves of one garland, eight along the top of the page and eight at its foot: how large each is and how it hangs. */
const GARLAND = [[[22, -15], [15, 20], [18, -8], [14, 12], [21, -22], [15, 30], [18, -12], [16, 18]],
  [[20, 14], [15, -20], [19, 10], [14, -18], [18, 8], [16, -25], [14, -10], [21, 24]]];

/* The tabs, and the pages reached from one of them. */
const MAIN = ["tonight", "meals", "week", "shop", "more"];
const TAB_SIGNS = { tonight: "🌙", meals: "🍽", week: "🗓", shop: "🛒", more: "⚙" };
const TAB_NAMES = { tonight: "Tonight", meals: "Meals", week: "Week", shop: "Shopping", more: "More",
  cookable: "What can I cook?", pantry: "My pantry", temps: "Temps & times", offers: "This week's offers" };
const IN_SHELF = !!window.__inShelf;

/* A meal with no photo has a small picture for what it is: by a word of its name, or else by its kind. */
const KIND_PICS = [[/curry|dal\b|korma|masala/, "🍛"], [/omelett|\begg|frittata|shakshuka/, "🍳"], [/soup|broth|ramen|noodle|pho\b/, "🍜"],
  [/salad|slaw/, "🥗"], [/pizza/, "🍕"], [/pasta|spaghetti|lasagn|carbonara|macaroni|bolognese|penne|tagliatelle/, "🍝"],
  [/burger/, "🍔"], [/taco|fajita/, "🌮"], [/wrap|burrito|kebab|pitta|gyros/, "🌯"], [/sandwich|toast/, "🥪"], [/pancake|crepe|crêpe/, "🥞"],
  [/waffle/, "🧇"], [/brownie|chocolate/, "🍫"], [/cookie|biscuit/, "🍪"], [/cake|muffin/, "🍰"], [/\bpie\b|tart|quiche|crumble/, "🥧"],
  [/bread|loaf|focaccia/, "🍞"], [/ice cream|sorbet/, "🍨"], [/chicken|turkey|wings/, "🍗"], [/lamb|beef|steak|pork|ribs|roast|meatball/, "🍖"],
  [/fish|salmon|tuna|cod\b|trout|mackerel/, "🐟"], [/prawn|shrimp/, "🍤"], [/sushi/, "🍣"], [/risotto|rice|paella/, "🍚"], [/potato|chips|fries/, "🥔"],
  [/oats|porridge|granola|yogh?urt/, "🥣"], [/smoothie|juice|shake/, "🥤"], [/stew|casserole|chilli|tagine|goulash/, "🍲"]];
const TYPE_PICS = { Breakfast: "🥣", Lunch: "🥪", Dinner: "🍽", Snack: "🍎", Dessert: "🍨" };
function kindPic(meal) {
  const n = String(meal.name || "").toLowerCase();
  const hit = KIND_PICS.find(([re]) => re.test(n));
  return hit ? hit[1] : TYPE_PICS[meal.mealType] || "🍽";
}

/* Things almost everyone has. Missing one of these shouldn't stop a recipe
   being suggested, so they score much lower than real ingredients. */
const STAPLES = new Set(["salt", "black pepper", "pepper", "water", "olive oil", "vegetable oil",
  "oil", "butter", "sugar", "flour", "garlic", "onion", "seasoning"]);

/* "Salt and pepper" is two staples on one line, and shouldn't end up on a
   shopping list just because the pair isn't a single catalogue entry. */
function isStaple(key) {
  if (STAPLES.has(key)) return true;
  const parts = String(key).split(/\s+(?:and|&|\+)\s+/).map((s) => s.trim()).filter(Boolean);
  return parts.length > 1 && parts.every((p) => STAPLES.has(p));
}

const capFirst = (s) => { const t = String(s); return t.charAt(0).toUpperCase() + t.slice(1); };
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const imgKey = (mealId, itemId) => mealId + "__" + itemId;

function newMeal() {
  return {
    id: uid(), name: "New meal", mealType: "Dinner", device: "Stovetop",
    prepTime: 30, rating: 0, favorite: false, coverId: null, variants: [],
    instructions: "", notes: "", ingredients: [], items: [], strokes: [], boardH: 640,
    created: Date.now(), modified: Date.now(),
  };
}

/* Steps live inside the plain `instructions` string, one per line, so the
   backup file stays exactly the shape the original artifact wrote and there are
   never two copies of the same text to fall out of step. The editor splits on
   newlines, strips any numbering it finds, and writes numbering back. */
function stepsOf(instructions) {
  return String(instructions || "")
    .split("\n")
    .map((s) => s.replace(/^\s*(?:step\s*)?\d+\s*[.)]\s*/i, "").trim())
    .filter(Boolean);
}
const stepsToText = (steps) => steps.map((s, i) => (i + 1) + ". " + s).join("\n");

/* ------------------------------------------------------------------ */
/*  IndexedDB                                                          */
/* ------------------------------------------------------------------ */
const DB_NAME = "cookbook";
const DB_VER = 2;
let _dbPromise = null;

function openDb() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains("meals")) d.createObjectStore("meals", { keyPath: "id" });
      if (!d.objectStoreNames.contains("images")) d.createObjectStore("images");
      if (!d.objectStoreNames.contains("meta")) d.createObjectStore("meta");
      if (!d.objectStoreNames.contains("backups")) d.createObjectStore("backups", { keyPath: "code" });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return _dbPromise;
}
function req(q) {
  return new Promise((res, rej) => { q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
const idb = {
  async get(store, key) { const d = await openDb(); return req(d.transaction(store).objectStore(store).get(key)); },
  async getAll(store) { const d = await openDb(); return req(d.transaction(store).objectStore(store).getAll()); },
  async keys(store) { const d = await openDb(); return req(d.transaction(store).objectStore(store).getAllKeys()); },
  async put(store, value, key) {
    const d = await openDb();
    const tx = d.transaction(store, "readwrite");
    const q = key === undefined ? tx.objectStore(store).put(value) : tx.objectStore(store).put(value, key);
    return req(q);
  },
  async del(store, key) {
    const d = await openDb();
    return req(d.transaction(store, "readwrite").objectStore(store).delete(key));
  },
};

/* Photos being written right now. A photo reaches IndexedDB a moment before its
   item reaches React state, and autosave can fall in that gap — without this the
   orphan sweep would see a blob no meal references yet and delete it. */
const pendingImages = new Set();

/* ---------- object URLs for photos ---------- */
const urlCache = new Map();
function urlFor(key, blob) {
  const hit = urlCache.get(key);
  if (hit) return hit;
  const u = URL.createObjectURL(blob);
  urlCache.set(key, u);
  return u;
}
function dropUrl(key) {
  const u = urlCache.get(key);
  if (u) { URL.revokeObjectURL(u); urlCache.delete(key); }
}

/* ---------- image helpers ---------- */
function loadImgEl(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error("img failed"));
    i.src = src;
  });
}
function canvasToBlob(c, type, q) {
  return new Promise((res, rej) => {
    if (c.toBlob) c.toBlob((b) => (b ? res(b) : rej(new Error("encode failed"))), type, q);
    else rej(new Error("no toBlob"));
  });
}
async function processImageFile(file, most) {
  const MAX = most || 1200;
  let src = null;
  try {
    src = URL.createObjectURL(file);
    const img = await loadImgEl(src);
    let w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (!w || !h) throw new Error("no dimensions");
    const scale = Math.min(1, MAX / Math.max(w, h));
    w = Math.round(w * scale); h = Math.round(h * scale);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(img, 0, 0, w, h);
    const blob = await canvasToBlob(c, "image/jpeg", 0.82);
    return { blob, w, h };
  } finally {
    if (src) URL.revokeObjectURL(src);
  }
}
/* Rotates the actual pixels 90° clockwise and re-encodes, rather than laying a
   CSS transform over the top. Baking it in means the card thumbnail, the
   lightbox, backup files and the synced copy all agree on which way up the
   photo is, with no special rendering anywhere. Re-encoding costs a sliver of
   JPEG quality per turn — invisible once, and nobody rotates the same photo
   forty times. */
async function rotateBlob(blob) {
  let src = null;
  try {
    src = URL.createObjectURL(blob);
    const img = await loadImgEl(src);
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (!w || !h) throw new Error("no dimensions");
    const c = document.createElement("canvas");
    c.width = h; c.height = w;                    // dimensions swap
    const g = c.getContext("2d");
    g.translate(h, 0);
    g.rotate(Math.PI / 2);
    g.drawImage(img, 0, 0);
    return await canvasToBlob(c, "image/jpeg", 0.82);
  } finally {
    if (src) URL.revokeObjectURL(src);
  }
}

function blobToDataURL(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(new Error("read failed"));
    r.readAsDataURL(blob);
  });
}
function dataURLToBlob(dataURL) {
  const [head, body] = String(dataURL).split(",");
  const mime = (head.match(/:(.*?);/) || [, "image/jpeg"])[1];
  if (/;base64/.test(head)) {
    const bin = atob(body);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }
  return new Blob([decodeURIComponent(body)], { type: mime });
}

/* ---------- meal <-> storage ---------- */
function stripMeal(meal) {
  return {
    ...meal,
    items: meal.items.map((it) => (it.kind === "image" ? { ...it, src: undefined } : it)),
  };
}
async function hydrateMeal(meal) {
  const items = [];
  for (const it of meal.items || []) {
    if (it.kind !== "image") { items.push(it); continue; }
    const key = imgKey(meal.id, it.id);
    let src = null;
    try {
      const blob = await idb.get("images", key);
      if (blob) src = urlFor(key, blob);
    } catch { /* unreadable photo — the card just shows a gap */ }
    items.push({ ...it, src });
  }
  return {
    ...meal, items,
    variants: meal.variants || [], strokes: meal.strokes || [],
    ingredients: meal.ingredients || [], notes: meal.notes || "",
  };
}

/* ---------- pantry matching ---------- */
const normalize = (s) => String(s || "").toLowerCase().trim()
  .replace(/[^a-z\s-]/g, "").replace(/\s+/g, " ");

/* Singular/plural and the handful of names that genuinely differ. */
function matchKeys(name) {
  const n = normalize(name);
  const out = new Set([n]);
  if (n.endsWith("es")) out.add(n.slice(0, -2));
  if (n.endsWith("s")) out.add(n.slice(0, -1));
  out.add(n + "s");
  const ALIAS = {
    "bay leaves": "bay leaf", "aubergine": "eggplant", "courgette": "zucchini", "coriander": "cilantro",
    "spring onion": "scallion", "chickpeas": "garbanzo", "prawns": "shrimp",
    "mince": "ground beef", "bicarbonate of soda": "baking soda", "passata": "tomato sauce",
  };
  for (const [a, b] of Object.entries(ALIAS)) {
    if (n.includes(a)) out.add(n.replace(a, b));
    if (n.includes(b)) out.add(n.replace(b, a));
  }
  return [...out].filter(Boolean);
}

/* Whole words only: "cornflour" must not count as having "corn". */
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function containsWords(haystack, needle) {
  return new RegExp("(^|\\s)" + escapeRe(needle) + "($|\\s)").test(haystack);
}

/* Does the pantry cover this ingredient?
   The match is deliberately one-directional. Your pantry item may be MORE
   specific than the recipe asks for — having "chicken breast" satisfies
   "chicken", having "olive oil" satisfies "oil" — but never less. Matching both
   ways, as this used to, meant ticking "butter" made the app believe you had
   "peanut butter", and "cream" covered "sour cream": it would tell you a recipe
   was ready to cook and leave the missing thing off your shopping list.
   Erring towards buying a spare is much cheaper than finding out at the stove. */
function pantryHas(haveSet, ingredient) {
  /* its name without the sort of it, and then only the very same thing: "smooth peanut butter" is peanut butter */
  const loose = Parser.looseKey ? Parser.looseKey(ingredient) : "";
  if (loose.length >= 3 && matchKeys(loose).some((k) => haveSet.has(k))) return true;
  const keys = matchKeys(Parser.ingredientKey(ingredient) || ingredient);
  for (const k of keys) {
    if (!k || k.length < 3) continue;
    if (haveSet.has(k)) return true;
    for (const h of haveSet) {
      if (h.length < 3) continue;
      if (containsWords(h, k)) return true;
    }
  }
  return false;
}

const looseOf = (line) => normalize((Parser.looseKey && Parser.looseKey(line)) || line);

function scoreRecipe(recipe, haveSet) {
  const ing = recipe.ingredients || [];
  if (!ing.length) return null;
  const missing = [], have = [];
  for (const i of ing) {
    const key = normalize(Parser.ingredientKey(i) || i);
    if (pantryHas(haveSet, i)) have.push(i);
    else if (isStaple(key) || isStaple(looseOf(i))) have.push(i);   // assume you have salt
    else missing.push(i);
  }
  return { have, missing, pct: Math.round((have.length / ing.length) * 100) };
}

/* ------------------------------------------------------------------ */
/*  Backups                                                            */
/* ------------------------------------------------------------------ */
const MAX_BACKUPS = 20;

function makeCode(taken) {
  for (let i = 0; i < 500; i++) {
    const c = String(Math.floor(1000 + Math.random() * 9000));
    if (!taken.has(c)) return c;
  }
  return String(Date.now()).slice(-4);
}

/* How many snapshots travel to the cloud. They hold meal text, not photos, so
   they're small — but the whole set lives in a single row, so it shouldn't grow
   without limit. Older ones stay on the device that made them. */
const SYNC_BACKUPS = 10;

/* Two devices offline at once can both invent the same 4-digit code for
   different snapshots. Identity is therefore the moment it was taken, not the
   code; when codes clash the newer snapshot keeps it and the older is given a
   fresh one, so neither is lost. */
function mergeBackups(local, remote) {
  const byTime = new Map();
  for (const b of [...(remote || []), ...(local || [])]) {
    if (!b || !b.at) continue;
    byTime.set(b.at, { ...(byTime.get(b.at) || {}), ...b });
  }
  const all = [...byTime.values()].sort((a, b) => b.at - a.at);
  const taken = new Set();
  for (const b of all) {
    if (!b.code || taken.has(b.code)) b.code = makeCode(taken);
    taken.add(b.code);
  }
  return all.slice(0, MAX_BACKUPS);
}

/* A snapshot stores meal records and the photo keys they point at. The photos
   themselves are not copied — the orphan sweep just knows not to delete a photo
   any backup still references, so a snapshot costs a few KB however many
   photos your cookbook holds. */
async function createBackup(meals, label) {
  const existing = await idb.getAll("backups");
  const code = makeCode(new Set(existing.map((b) => b.code)));
  const imageKeys = [];
  for (const m of meals) for (const it of m.items) if (it.kind === "image") imageKeys.push(imgKey(m.id, it.id));
  await idb.put("backups", {
    code, at: Date.now(), label: label || "",
    meals: meals.map(stripMeal), imageKeys,
    mealCount: meals.length, photoCount: imageKeys.length,
  });
  // Keep the list from growing forever; oldest automatic ones go first.
  const all = (await idb.getAll("backups")).sort((a, b) => b.at - a.at);
  for (const old of all.slice(MAX_BACKUPS)) await idb.del("backups", old.code);
  return code;
}

/* ------------------------------------------------------------------ */
/*  Supabase sync (optional — see config.js)                           */
/* ------------------------------------------------------------------ */
const BUCKET = "cookbook";

/* ---- PHOTOS ON YOUR DRIVE ----
   Inside My Shelf (its index.html, ADD-ONS) a photo goes to the owner's Google
   Drive, not into the bucket: an item keeps `drive`, the file's id there. A
   photo is stored on this device first, as always; My Shelf's strip says how
   many wait, and its press (Google's window opens only from one) runs
   photosGo in App. While that sign-in lasts a sync takes new ones along by
   itself. A photo already in the bucket is copied to Drive and stays in the
   bucket too, for a copy of this app that knows nothing of Drive. On its own,
   outside My Shelf, everything goes as it always did. */
const Shelf = (() => {
  try { return window.parent !== window && window.parent.addonDrive ? window.parent.addonDrive("cook") : null; } catch { return null; }
})();
const onDrive = () => !!(Shelf && Shelf.on());
function photosWaiting(meals) {
  const up = [], down = [];
  if (onDrive()) for (const m of meals) for (const it of m.items) {
    if (it.kind !== "image") continue;
    if (!it.drive && it.src) up.push([m, it]);
    else if (it.drive && !it.src) down.push([m, it]);
  }
  return { up, down };
}
/* Prefixed on purpose. One Supabase project can host several apps, but only if
   they don't all reach for a table called "meta" — sharing one would mean two
   apps overwriting each other's settings and deleted-item lists, with no error
   to point at. These names must match schema.sql. */
const T_MEALS = "cookbook_meals";
const T_META = "cookbook_meta";

const Sync = {
  supa: null,
  user: null,
  configured() {
    const c = window.COOKBOOK_CONFIG || {};
    return !!(c.url && c.anonKey && !/^YOUR_/.test(c.url) && !/^YOUR_/.test(c.anonKey));
  },
  init() {
    if (this.supa || !this.configured() || !window.supabase) return this.supa;
    const c = window.COOKBOOK_CONFIG;
    this.supa = window.supabase.createClient(c.url, c.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
    return this.supa;
  },
  path(mealId, itemId) { return this.user.id + "/meals/" + imgKey(mealId, itemId) + ".jpg"; },

  async signIn(email, password) {
    const { data, error } = await this.supa.auth.signInWithPassword({ email, password });
    if (error) throw error;
    this.user = data.user;
    return data.user;
  },
  async signUp(email, password) {
    const { data, error } = await this.supa.auth.signUp({ email, password });
    if (error) throw error;
    this.user = data.user || null;
    return data;
  },
  async signOut() {
    try { await this.supa.auth.signOut(); } catch { /* already gone */ }
    this.user = null;
  },

  async pushMeal(meal) {
    const items = [];
    for (const it of meal.items) {
      if (it.kind !== "image" || it.remote || it.drive || onDrive()) { items.push(it); continue; }
      const blob = await idb.get("images", imgKey(meal.id, it.id));
      if (!blob) { items.push(it); continue; }
      const p = this.path(meal.id, it.id);
      const { error } = await this.supa.storage.from(BUCKET).upload(p, blob, {
        upsert: true, contentType: "image/jpeg",
      });
      items.push(error ? it : { ...it, remote: p });
    }
    const next = { ...meal, items };
    const { error } = await this.supa.from(T_MEALS).upsert({
      user_id: this.user.id, id: next.id,
      data: stripMeal(next), modified: next.modified || Date.now(),
    });
    if (error) throw error;
    return next;
  },

  async pullMeal(row) {
    const meal = row.data;
    meal.id = row.id;
    meal.modified = row.modified;
    for (const it of meal.items || []) {
      if (it.kind !== "image" || !it.remote) continue;
      const key = imgKey(meal.id, it.id);
      if (await idb.get("images", key)) continue;
      const { data, error } = await this.supa.storage.from(BUCKET).download(it.remote);
      if (!error && data) await idb.put("images", data, key);
    }
    return meal;
  },

  /* Pull down any photo this meal points at that we don't already hold. Needed
     when restoring a snapshot that was taken on another device: the meal text
     travelled through the meta row, but the pictures live in the bucket. */
  async fetchPhotos(meal) {
    if (!this.user) return;
    for (const it of meal.items || []) {
      if (it.kind !== "image" || !it.remote) continue;
      const key = imgKey(meal.id, it.id);
      try {
        if (await idb.get("images", key)) continue;
        const { data, error } = await this.supa.storage.from(BUCKET).download(it.remote);
        if (!error && data) await idb.put("images", data, key);
      } catch { /* the photo is gone from the bucket; the meal restores without it */ }
    }
  },

  async deleteMeal(mealId, items) {
    for (const it of items || []) {
      if (it.kind === "image" && it.drive && Shelf) { try { await Shelf.bin(it.drive); } catch { /* it stays in the Drive folder */ } }
      if (it.kind === "image" && it.remote) {
        try { await this.supa.storage.from(BUCKET).remove([it.remote]); } catch { /* already gone */ }
      }
    }
    await this.supa.from(T_MEALS).delete().eq("id", mealId).eq("user_id", this.user.id);
  },

  async getMeta(key) {
    const { data } = await this.supa.from(T_META).select("value").eq("key", key).maybeSingle();
    return data ? data.value : null;
  },
  async setMeta(key, value) {
    await this.supa.from(T_META).upsert({ user_id: this.user.id, key, value });
  },
  /* the same two, but an answer that never came is no empty row */
  async readMeta(key) {
    const { data, error } = await this.supa.from(T_META).select("value").eq("key", key).maybeSingle();
    if (error) throw error;
    return data ? data.value : null;
  },
  async writeMeta(key, value) {
    const { error } = await this.supa.from(T_META).upsert({ user_id: this.user.id, key, value });
    if (error) throw error;
  },
};

/* ------------------------------------------------------------------ */
/*  THE SMALL THINGS, ON EVERY DEVICE                                  */
/*  The pantry, the week plan, the shopping list, your own times, the  */
/*  steps ticked while cooking, the frame and the background. Each used */
/*  to travel whole, or not at all: a pantry came down only onto an    */
/*  empty one and otherwise wrote over the cloud's, the plan went up    */
/*  and never came back, the list never left. So two devices could not  */
/*  agree, and the last one opened won.                                 */
/*  Now all of it is taken apart into single facts ("this is ticked",   */
/*  "Thursday holds these meals"), smallFlat, each with the moment it   */
/*  was last changed here (small.at; 1 where nobody knows). What is     */
/*  taken away stays as null for SMALL_KEEP, or another device would    */
/*  bring it back. smallMerge takes the newer of each fact, so a tick   */
/*  in the shop and a meal planned at home both stay, whichever device  */
/*  speaks first. The lot is one row of the cloud, "small", read before */
/*  it is written (smallSync); a device's own copy is meta "small".     */
/*  A background of your own picture stays on the device that has it.   */
/* ------------------------------------------------------------------ */
const SMALL_KEEP = 120 * 86400000;
function smallFlat(s, was) {
  const v = {};
  const p = s.pantry || {}, sh = s.shopping || {};
  for (const k of Object.keys(p.have || {})) v["have:" + k] = typeof p.have[k] === "number" ? p.have[k] : !!p.have[k];
  for (const k of p.custom || []) v["own:" + k] = 1;
  for (const k of Object.keys(s.plan || {})) if ((s.plan[k] || []).length) v["day:" + k] = s.plan[k];
  for (const k of sh.mealIds || []) v["buy:" + k] = 1;
  for (const k of sh.extra || []) v["more:" + k] = 1;
  for (const k of sh.usual || []) v["usual:" + k] = 1;
  for (const k of sh.watch || []) v["watch:" + k] = 1;
  if (sh.offMin && sh.offMin !== Offers.MIN) v["off:min"] = sh.offMin;
  for (const k of Object.keys(sh.ticked || {})) if (sh.ticked[k]) v["got:" + k] = 1;
  for (const r of s.customTemps || []) if (r && r.id) v["temp:" + r.id] = r;
  for (const k of Object.keys(s.cookProgress || {})) v["cook:" + k] = s.cookProgress[k];
  if (s.theme && s.theme !== "none") v["look:frame"] = s.theme;
  /* once "look:back": the paper is My Shelf's since then, and what was chosen before is let go on every device */
  if (s.background && !s.background.custom && s.background.id && s.background.id !== "paper") v["look:wash"] = s.background.id;
  else if (s.background && s.background.custom && was && was["look:wash"]) v["look:wash"] = was["look:wash"];   // a picture of your own says nothing of the others
  return v;
}
function smallBuild(small) {
  const o = { pantry: { have: {}, custom: [] }, plan: {}, shopping: { mealIds: [], ticked: {}, extra: [], usual: [], watch: [], offMin: Offers.MIN }, customTemps: [], cookProgress: {}, theme: "none", back: "paper" };
  const keys = Object.keys(small.vals).filter((k) => small.vals[k] !== null)
    .sort((a, b) => (small.at[a] || 0) - (small.at[b] || 0) || (a < b ? -1 : 1));
  for (const key of keys) {
    const i = key.indexOf(":"), kind = key.slice(0, i), k = key.slice(i + 1), v = small.vals[key];
    if (kind === "have") o.pantry.have[k] = v;
    else if (kind === "own") o.pantry.custom.push(k);
    else if (kind === "day") o.plan[k] = v;
    else if (kind === "buy") o.shopping.mealIds.push(k);
    else if (kind === "more") o.shopping.extra.push(k);
    else if (kind === "usual") o.shopping.usual.push(k);
    else if (kind === "watch") o.shopping.watch.push(k);
    else if (key === "off:min") o.shopping.offMin = Offers.STEPS.includes(v) ? v : Offers.MIN;
    else if (kind === "got") o.shopping.ticked[k] = true;
    else if (kind === "temp") o.customTemps.push(v);
    else if (kind === "cook") o.cookProgress[k] = v;
    else if (key === "look:frame") o.theme = v;
    else if (key === "look:wash") o.back = v;
  }
  return o;
}
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
/* the facts that differ from what was last known, stamped; null when none does. A fact of a kind this build has no word
   for was written by a newer one on another device: it is passed over, or this one would take it away again. */
const SMALL_KINDS = new Set(["have", "own", "day", "buy", "more", "usual", "watch", "off", "got", "temp", "cook", "look"]);
function smallStamp(small, vals, now) {
  const out = { vals: { ...small.vals }, at: { ...small.at } };
  let n = 0;
  for (const k of new Set([...Object.keys(small.vals), ...Object.keys(vals)])) {
    const was = small.vals[k] === undefined ? null : small.vals[k], is = vals[k] === undefined ? null : vals[k];
    if (same(was, is) || !SMALL_KINDS.has(k.slice(0, k.indexOf(":")))) continue;
    out.vals[k] = is; out.at[k] = now; n++;
  }
  return n ? out : null;
}
function smallMerge(a, b, now) {
  const out = { vals: {}, at: {} };
  for (const k of new Set([...Object.keys(a.vals), ...Object.keys(b.vals)])) {
    const x = a.vals[k] === undefined ? null : a.vals[k], y = b.vals[k] === undefined ? null : b.vals[k];
    const s = k in a.vals ? a.at[k] || 1 : 0, t = k in b.vals ? b.at[k] || 1 : 0;
    /* of two from the same moment the fuller one, the same way round on both devices */
    const rank = (v) => (v === null ? "" : v === false ? "0" : JSON.stringify(v));
    const mine = s !== t ? s > t : rank(x).length !== rank(y).length ? rank(x).length > rank(y).length : rank(x) >= rank(y);
    const v = mine ? x : y, at = Math.max(s, t);
    if (v === null && at < now - SMALL_KEEP) continue;
    out.vals[k] = v; out.at[k] = at;
  }
  return out;
}
const smallSame = (a, b) => {
  const k = Object.keys(a.vals);
  return k.length === Object.keys(b.vals).length && k.every((x) => x in b.vals && a.at[x] === b.at[x] && same(a.vals[x], b.vals[x]));
};
const smallUndated = (vals) => ({ vals, at: Object.fromEntries(Object.keys(vals).map((k) => [k, 1])) });

/* ------------------------------------------------------------------ */
/*  Timers                                                             */
/*  Countdowns are stored as an end time, not a decrementing number, so */
/*  they stay accurate while the tab is in the background — browsers    */
/*  throttle timers there, but the clock keeps moving.                  */
/* ------------------------------------------------------------------ */
let audioCtx = null;

/* Built the first time you start a timer, which is a real tap, so the browser
   lets it make sound later when the timer actually finishes. */
function primeAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch { /* no audio on this device */ }
}
function alarm() {
  try {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    [0, 0.32, 0.64, 0.96].forEach((t) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(880, now + t);
      g.gain.setValueAtTime(0.0001, now + t);
      g.gain.exponentialRampToValueAtTime(0.35, now + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.24);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(now + t); o.stop(now + t + 0.26);
    });
  } catch { /* sound is a bonus, never a requirement */ }
  try { if (navigator.vibrate) navigator.vibrate([300, 120, 300, 120, 500]); } catch { /* no vibration */ }
}
const mmss = (s) => {
  const sec = Math.max(0, Math.round(s));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), ss = sec % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : String(m)) + ":" + String(ss).padStart(2, "0");
};

function useTimers() {
  const [timers, setTimers] = useState([]);
  const [, force] = useState(0);
  const rang = useRef(new Set());
  const loaded = useRef(false);

  /* Timers are stored as the moment they end, so closing the tab, reloading, or
     the phone killing a backgrounded app doesn't lose them — reopening picks the
     countdown back up where the clock actually is. */
  useEffect(() => {
    (async () => {
      try {
        const saved = await idb.get("meta", "timers");
        if (Array.isArray(saved) && saved.length) {
          const cutoff = Date.now() - 6 * 3600 * 1000;   // forget yesterday's
          const live = saved.filter((t) => t.endsAt > cutoff);
          live.forEach((t) => { if (Date.now() >= t.endsAt) rang.current.add(t.id); });
          setTimers(live.map((t) => ({ ...t, done: Date.now() >= t.endsAt })));
        }
      } catch { /* nothing saved */ }
      loaded.current = true;
    })();
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    idb.put("meta", timers, "timers").catch(() => { });
  }, [timers]);

  useEffect(() => {
    if (!timers.some((t) => !t.done)) return;
    const id = setInterval(() => force((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [timers]);

  // Ringing is a side effect of time passing, so it belongs here rather than
  // in the render that noticed it.
  useEffect(() => {
    const check = () => {
      const now = Date.now();
      let changed = false;
      for (const t of timers) {
        if (!t.done && now >= t.endsAt && !rang.current.has(t.id)) {
          rang.current.add(t.id);
          alarm();
          changed = true;
        }
      }
      if (changed) setTimers((ts) => ts.map((t) => (Date.now() >= t.endsAt ? { ...t, done: true } : t)));
    };
    const id = setInterval(check, 300);
    return () => clearInterval(id);
  }, [timers]);

  const start = (seconds, label) => {
    primeAudio();
    const t = { id: uid(), label: label || mmss(seconds), total: seconds, endsAt: Date.now() + seconds * 1000, done: false };
    setTimers((ts) => [...ts, t]);
    return t.id;
  };
  const stop = (id) => { rang.current.delete(id); setTimers((ts) => ts.filter((t) => t.id !== id)); };
  const addMinute = (id) => setTimers((ts) => ts.map((t) => {
    if (t.id !== id) return t;
    rang.current.delete(id);
    return { ...t, done: false, endsAt: Math.max(Date.now(), t.endsAt) + 60000, total: t.total + 60 };
  }));

  return { timers, start, stop, addMinute };
}

function TimerBar({ timers, stop, addMinute }) {
  if (!timers.length) return null;
  return html`
    <div className="timer-bar">
      ${timers.map((t) => {
        const left = (t.endsAt - Date.now()) / 1000;
        const done = left <= 0;
        const pct = Math.max(0, Math.min(100, (left / t.total) * 100));
        return html`
          <div key=${t.id} className=${"timer" + (done ? " timer-done" : "")}>
            <div className="timer-fill" style=${{ width: pct + "%" }}></div>
            <span className="timer-label">${t.label}</span>
            <span className="timer-left">${done ? "Ready" : mmss(left)}</span>
            ${done
              ? html`<button title="Snooze one minute" onClick=${() => addMinute(t.id)}>+1</button>`
              : html`<button title="Add a minute" onClick=${() => addMinute(t.id)}>+1</button>`}
            <button title="Clear this timer" onClick=${() => stop(t.id)}>✕</button>
          </div>`;
      })}
      <p className="timer-word">${timers.some((t) => t.endsAt > Date.now()) ? "Rings while this page is open and the screen is on." : ""}</p>
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  Geometry                                                           */
/* ------------------------------------------------------------------ */
function strokeBBoxCenter(s) {
  if (s.points) {
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (const [x, y] of s.points) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
    return [(minX + maxX) / 2, (minY + maxY) / 2];
  }
  return [(s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2];
}
function translateStroke(s, dx, dy) {
  if (s.points) return { ...s, points: s.points.map(([x, y]) => [x + dx, y + dy]) };
  return { ...s, x1: s.x1 + dx, y1: s.y1 + dy, x2: s.x2 + dx, y2: s.y2 + dy };
}
const inside = (cx, cy, it) => cx >= it.x && cx <= it.x + it.w && cy >= it.y && cy <= it.y + it.h;

/* ------------------------------------------------------------------ */
/*  Small UI bits                                                      */
/* ------------------------------------------------------------------ */
function useNarrow() {
  const q = "(max-width:640px)";
  const [is, setIs] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q), on = () => setIs(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return is;
}

function Frame({ theme }) {
  const f = FRAMES[theme];
  if (!f || !f.emoji) return null;
  return html`<div className="frame" style=${{ "--edge": f.edge }}></div>`;
}
function Garland({ theme, foot }) {
  const f = FRAMES[theme];
  if (!f || !f.emoji) return null;
  return html`
    <div className=${"garland" + (foot ? " garland-foot" : "")} aria-hidden="true">
      ${GARLAND[foot ? 1 : 0].map(([s, r], i) => html`
        <span key=${i} style=${{ fontSize: s, transform: `rotate(${r}deg)` }}>${f.emoji[(i + (foot ? 1 : 0)) % f.emoji.length]}</span>`)}
    </div>`;
}

function Chip({ active, onClick, children, tone }) {
  return html`
    <button className=${"chip" + (active ? " chip-on" : "") + (tone ? " chip-" + tone : "")}
      aria-pressed=${!!active} onClick=${onClick}>
      ${children}
    </button>`;
}

function Star({ on, onClick, size = 18 }) {
  return html`
    <button className="starbtn" onClick=${onClick} title=${on ? "Take the star away" : "A favourite"} aria-label=${on ? "Take the star away" : "A favourite"}
      style=${{ fontSize: size, color: on ? "var(--paprika)" : "var(--line-dark)" }}>
      ${on ? "★" : "☆"}
    </button>`;
}

/* Ten stars, each half-tappable, so a rating is one touch instead of typing
   "8.7" on a phone keypad. The exact number stays available beside it. */
function StarRating({ value, onChange }) {
  const [hover, setHover] = useState(null);
  const shown = hover !== null ? hover : value;
  return html`
    <span className="stars" onPointerLeave=${() => setHover(null)}>
      ${Array.from({ length: 10 }, (_, i) => {
        const full = i + 1, half = i + 0.5;
        const state = shown >= full ? "full" : shown >= half ? "half" : "empty";
        return html`
          <span key=${i} className=${"star star-" + state}>
            <button aria-label=${half + " out of 10"} onClick=${() => onChange(half)}
              onPointerEnter=${() => setHover(half)}></button>
            <button aria-label=${full + " out of 10"} onClick=${() => onChange(full)}
              onPointerEnter=${() => setHover(full)}></button>
          </span>`;
      })}
    </span>`;
}

const lastCooked = (meal) => {
  const log = meal.cookLog || [];
  return log.length ? log[log.length - 1] : null;
};
function cookedSummary(meal) {
  const log = meal.cookLog || [];
  if (!log.length) return toTry(meal) ? "To try" + (meal.link ? " · from " + siteOf(meal.link) : "") : "Not cooked yet";
  const last = new Date(log[log.length - 1]), now = new Date();
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(now) - day(last)) / 86400000);
  const when = days <= 0 ? "today" : days === 1 ? "yesterday"
    : days < 30 ? days + " days ago"
    : last.toLocaleDateString(undefined, last.getFullYear() === now.getFullYear() ? { month: "long" } : { month: "long", year: "numeric" });
  return "Cooked " + (log.length === 1 ? "once" : log.length + " times") + " · " + when;
}

function coverOf(meal) {
  /* a photo of the recipe itself is a page of writing: it stands for the meal only when it was chosen to */
  const imgs = meal.items.filter((i) => i.kind === "image");
  return imgs.find((i) => i.id === meal.coverId) || imgs.find((i) => !i.page) || null;
}

function MealPic({ meal }) {
  const cov = coverOf(meal);
  return cov && cov.src
    ? html`<img src=${cov.src} alt="" draggable=${false} />`
    : html`<span className="card-kind" title=${cov ? "Its photo isn't on this device yet" : undefined}>${kindPic(meal)}</span>`;
}
function MealCard({ meal, onOpen, onFav, onCook }) {
  return html`
    <div className="card" onClick=${() => onOpen(meal.id)}>
      <div className="card-img">
        <${MealPic} meal=${meal} />
        ${meal.rating > 0 && html`<span className="card-rating">${meal.rating.toFixed(1)}</span>`}
        ${onCook && html`
          <button className="card-cook" title=${"Cook " + meal.name} aria-label=${"Cook " + meal.name}
            onClick=${(e) => { e.stopPropagation(); onCook(meal.id); }}>▶</button>`}
      </div>
      <div className="card-body">
        <div className="card-title-row">
          <span className="card-title"><button onClick=${(e) => { e.stopPropagation(); onOpen(meal.id); }}>${meal.name || "A meal with no name"}</button></span>
          <${Star} on=${meal.favorite} onClick=${(e) => { e.stopPropagation(); onFav(meal.id); }} />
        </div>
        <div className="card-meta">
          ${bare(meal) ? "Only a name so far" : html`<${Frag}>${meal.mealType} · ${meal.device} · ${meal.prepTime} min<//>`}
          ${(meal.variants || []).length > 0 &&
            html`<span className="var-tag"> +${meal.variants.length} way${meal.variants.length > 1 ? "s" : ""}</span>`}
        </div>
        <div className="card-cooked">${cookedSummary(meal)}</div>
      </div>
    </div>`;
}
/* the same meal on a phone: its whole name, and ▶ the size of a thumb */
function MealRow({ meal, onOpen, onCook }) {
  return html`
    <div className="mrow" onClick=${() => onOpen(meal.id)}>
      <div className="mrow-img"><${MealPic} meal=${meal} /></div>
      <div className="mrow-txt">
        <button onClick=${(e) => { e.stopPropagation(); onOpen(meal.id); }}>${meal.name || "A meal with no name"}${meal.favorite && html`<span className="fav-on" title="A favourite"> ★</span>`}</button>
        <div>${bare(meal) ? "Only a name so far" : meal.mealType + " · " + meal.prepTime + " min"}${meal.rating > 0 ? " · " + meal.rating.toFixed(1) + " of 10" : ""}</div>
        <div>${cookedSummary(meal)}</div>
      </div>
      <button className="play" title=${"Cook " + meal.name} aria-label=${"Cook " + meal.name}
        onClick=${(e) => { e.stopPropagation(); onCook(meal.id); }}>▶</button>
    </div>`;
}
const MealList = ({ meals, narrow, onOpen, onFav, onCook }) => (narrow
  ? html`<div className="mrows">${meals.map((m) => html`<${MealRow} key=${m.id} meal=${m} onOpen=${onOpen} onCook=${onCook} />`)}</div>`
  : html`<div className="grid">${meals.map((m) => html`<${MealCard} key=${m.id} meal=${m} onOpen=${onOpen} onFav=${onFav} onCook=${onCook} />`)}</div>`);

/* ------------------------------------------------------------------ */
/*  Photo lightbox                                                     */
/* ------------------------------------------------------------------ */
function Lightbox({ photos, index, onIndex, onClose, coverId, onCover, onPage, onRotate, onTake }) {
  const photo = photos[index];
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onIndex((index + 1) % photos.length);
      if (e.key === "ArrowLeft") onIndex((index - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, photos.length, onIndex, onClose]);
  if (!photo) return null;
  return html`
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Photo"
      onClick=${(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <button className="lb-close" aria-label="Close photo" onClick=${onClose}>✕</button>
      ${photos.length > 1 && html`
        <${Frag}>
          <button className="lb-nav lb-prev" aria-label="Previous photo"
            onClick=${() => onIndex((index - 1 + photos.length) % photos.length)}>‹</button>
          <button className="lb-nav lb-next" aria-label="Next photo"
            onClick=${() => onIndex((index + 1) % photos.length)}>›</button>
          <span className="lb-count">${index + 1} / ${photos.length}</span>
        <//>`}
      <img src=${photo.src} alt="" />
      ${onTake && html`
        <div className="lb-acts">
          ${!photo.page && html`<button aria-pressed=${coverId === photo.id} onClick=${() => onCover(photo)}>${coverId === photo.id ? "✓ The main photo" : "Make it the main photo"}</button>`}
          <button aria-pressed=${!!photo.page} onClick=${() => onPage(photo)}>${photo.page ? "✓ This is the recipe" : "This is the recipe"}</button>
          <button onClick=${() => onRotate(photo)}>⟳ Turn it</button>
          <button onClick=${() => onTake(photo)}>Take it off</button>
        </div>`}
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  Color wheel                                                        */
/* ------------------------------------------------------------------ */
function ColorWheel({ color, onChange }) {
  const [hue, setHue] = useState(10);
  const [light, setLight] = useState(45);
  const ref = useRef(null);
  const pick = (e) => {
    const rect = ref.current.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    const h = Math.round(((Math.atan2(y, x) * 180) / Math.PI + 450) % 360);
    setHue(h);
    onChange(`hsl(${h} 85% ${light}%)`);
  };
  return html`
    <div className="wheel-wrap">
      <div ref=${ref} className="wheel" onPointerDown=${pick} onPointerMove=${(e) => e.buttons && pick(e)} title="Pick a hue">
        <div className="wheel-hole" style=${{ background: color }}></div>
      </div>
      <input type="range" min="15" max="85" value=${light}
        onChange=${(e) => { const l = +e.target.value; setLight(l); onChange(`hsl(${hue} 85% ${l}%)`); }} />
      <div className="swatch-grid">
        ${SWATCHES.map((c) => html`
          <button key=${c} className="swatch" style=${{ background: c }} onClick=${() => onChange(c)}></button>`)}
      </div>
      <label className="exact-color">exact color
        <input type="color" onChange=${(e) => onChange(e.target.value)} />
      </label>
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  The scrapbook's board, laid out by hand (see The scrapbook)        */
/*  It is drawn zoom times its size, so what the pointer does is        */
/*  divided by that.                                                    */
/* ------------------------------------------------------------------ */
function PageCanvas({ meal, mode, draw, update, pageRef, zoom = 1, onViewPhoto, onRotate }) {
  const dragRef = useRef(null);
  const drawRef = useRef(null);
  const layerRef = useRef(null);
  const [ephem, setEphem] = useState(null);
  const [live, setLive] = useState(null);

  const pt = (e) => {
    const r = pageRef.current.getBoundingClientRect();
    return [(e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom];
  };

  /* ----- drawing ----- */
  const drawDown = (e) => {
    if (mode !== "draw" || !e.isPrimary) return;
    e.preventDefault();
    try { layerRef.current.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    drawRef.current = e.pointerId;
    const [x, y] = pt(e);
    if (draw.tool === "pen" || draw.tool === "highlight") {
      setLive({
        id: uid(), tool: draw.tool, color: draw.color,
        size: draw.tool === "highlight" ? Math.max(draw.size, 14) : draw.size,
        points: [[x, y]],
      });
    } else {
      setLive({ id: uid(), tool: draw.tool, color: draw.color, size: draw.size, x1: x, y1: y, x2: x, y2: y });
    }
  };
  const drawMove = (e) => {
    if (!live || drawRef.current !== e.pointerId) return;
    e.preventDefault();
    const [x, y] = pt(e);
    setLive((s) => (!s ? s : s.points ? { ...s, points: [...s.points, [x, y]] } : { ...s, x2: x, y2: y }));
  };
  const drawUp = (e) => {
    if (!live) return;
    if (e && drawRef.current !== e.pointerId) return;
    drawRef.current = null;
    const [cx, cy] = strokeBBoxCenter(live);
    const pad = [...meal.items].reverse().find((it) => it.kind === "note" && inside(cx, cy, it));
    update((m) => ({ ...m, strokes: [...m.strokes, { ...live, parent: pad ? pad.id : null }] }));
    setLive(null);
  };
  const drawCancel = () => { drawRef.current = null; setLive(null); };

  /* ----- move / resize ----- */
  const startMove = (e, item) => {
    if (mode !== "arrange" || !e.isPrimary) return;
    e.preventDefault(); e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    dragRef.current = { kind: "move", id: item.id, isPad: item.kind === "note", sx: e.clientX, sy: e.clientY, pid: e.pointerId };
    setEphem({ id: item.id, padId: item.kind === "note" ? item.id : null, dx: 0, dy: 0 });
  };
  const startResize = (e, item) => {
    if (!e.isPrimary) return;
    e.preventDefault(); e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    dragRef.current = { kind: "resize", id: item.id, sx: e.clientX, sy: e.clientY, w: item.w, h: item.h, pid: e.pointerId };
    setEphem({ id: item.id, dw: 0, dh: 0 });
  };
  const dragMove = (e) => {
    const d = dragRef.current;
    if (!d || d.pid !== e.pointerId) return;
    e.preventDefault(); e.stopPropagation();
    const ax = (e.clientX - d.sx) / zoom, ay = (e.clientY - d.sy) / zoom;
    if (d.kind === "move") setEphem({ id: d.id, padId: d.isPad ? d.id : null, dx: ax, dy: ay });
    else setEphem({ id: d.id, dw: ax, dh: ay });
  };
  const dragEnd = (e) => {
    const d = dragRef.current;
    if (!d || d.pid !== e.pointerId) return;
    e.stopPropagation();
    dragRef.current = null;
    if (d.kind === "move") {
      const dx = (e.clientX - d.sx) / zoom, dy = (e.clientY - d.sy) / zoom;
      /* Keep whatever you dropped fully inside the page width. Without this you
         can shove something off the right edge — unreachable on a phone, and the
         whole page grows a sideways scrollbar to accommodate it. */
      const pageW = pageRef.current ? pageRef.current.clientWidth : 900;
      update((m) => {
        /* Work out the delta once, from the item actually grabbed, then apply
           that same delta to a notepad's contents and drawings so a clamped pad
           never drifts apart from the things stuck to it. */
        const grabbed = m.items.find((it) => it.id === d.id);
        let adx = dx, ady = dy;
        if (grabbed) {
          const nx = Math.min(Math.max(grabbed.x + dx, 0), Math.max(0, pageW - grabbed.w));
          const ny = Math.max(0, grabbed.y + dy);
          adx = Math.round(nx - grabbed.x);
          ady = Math.round(ny - grabbed.y);
        }
        let items = m.items.map((it) => {
          if (it.id === d.id || (d.isPad && it.parent === d.id)) return { ...it, x: it.x + adx, y: it.y + ady };
          return it;
        });
        const strokes = d.isPad ? m.strokes.map((s) => (s.parent === d.id ? translateStroke(s, adx, ady) : s)) : m.strokes;
        if (!d.isPad) {
          const moved = items.find((it) => it.id === d.id);
          if (moved && moved.kind !== "note") {
            const cx = moved.x + moved.w / 2, cy = moved.y + moved.h / 2;
            const pad = [...items].reverse().find((it) => it.kind === "note" && inside(cx, cy, it));
            items = items.map((it) => (it.id === d.id ? { ...it, parent: pad ? pad.id : null } : it));
          }
        }
        return { ...m, items, strokes };
      });
    } else {
      const dw = (e.clientX - d.sx) / zoom, dh = (e.clientY - d.sy) / zoom;
      const pageW = pageRef.current ? pageRef.current.clientWidth : 900;
      update((m) => ({
        ...m,
        items: m.items.map((it) => (it.id === d.id
          ? {
              ...it,
              // Not wider than the room left to its right, for the same reason
              // dropping is clamped: nothing should push the page sideways.
              w: Math.max(60, Math.min(Math.round(d.w + dw), Math.max(60, pageW - it.x))),
              h: Math.max(50, Math.round(d.h + dh)),
            }
          : it)),
      }));
    }
    setEphem(null);
  };
  const dragCancel = () => { dragRef.current = null; setEphem(null); };

  const off = (it) => {
    if (!ephem) return [0, 0];
    if (ephem.id === it.id && ephem.dx !== undefined) return [ephem.dx, ephem.dy];
    if (ephem.padId && it.parent === ephem.padId) return [ephem.dx, ephem.dy];
    return [0, 0];
  };
  const dims = (it) => {
    if (ephem && ephem.id === it.id && ephem.dw !== undefined)
      return [Math.max(60, it.w + ephem.dw), Math.max(50, it.h + ephem.dh)];
    return [it.w, it.h];
  };

  const renderStroke = (s, key) => {
    const common = {
      stroke: s.color, strokeWidth: s.size, fill: "none",
      strokeLinecap: "round", strokeLinejoin: "round",
      opacity: s.tool === "highlight" ? 0.4 : 1,
    };
    const tf = ephem && ephem.padId && s.parent === ephem.padId ? `translate(${ephem.dx},${ephem.dy})` : undefined;
    if (s.points) return html`<polyline key=${key} transform=${tf} points=${s.points.map((p) => p.join(",")).join(" ")} ...${common} />`;
    if (s.tool === "line") return html`<line key=${key} transform=${tf} x1=${s.x1} y1=${s.y1} x2=${s.x2} y2=${s.y2} ...${common} />`;
    if (s.tool === "arrow") {
      const ang = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
      const hl = Math.max(11, s.size * 3.2);
      const a1 = [s.x2 - hl * Math.cos(ang - 0.45), s.y2 - hl * Math.sin(ang - 0.45)];
      const a2 = [s.x2 - hl * Math.cos(ang + 0.45), s.y2 - hl * Math.sin(ang + 0.45)];
      return html`
        <g key=${key} transform=${tf}>
          <line x1=${s.x1} y1=${s.y1} x2=${s.x2} y2=${s.y2} ...${common} />
          <line x1=${a1[0]} y1=${a1[1]} x2=${s.x2} y2=${s.y2} ...${common} />
          <line x1=${a2[0]} y1=${a2[1]} x2=${s.x2} y2=${s.y2} ...${common} />
        </g>`;
    }
    if (s.tool === "rect") return html`
      <rect key=${key} transform=${tf} x=${Math.min(s.x1, s.x2)} y=${Math.min(s.y1, s.y2)}
        width=${Math.abs(s.x2 - s.x1)} height=${Math.abs(s.y2 - s.y1)} ...${common} />`;
    return html`
      <ellipse key=${key} transform=${tf} cx=${(s.x1 + s.x2) / 2} cy=${(s.y1 + s.y2) / 2}
        rx=${Math.abs(s.x2 - s.x1) / 2} ry=${Math.abs(s.y2 - s.y1) / 2} ...${common} />`;
  };

  const imgs = meal.items.filter((i) => i.kind === "image");
  const layered = meal.items
    .map((it, i) => ({ ...it, _layer: it.layer !== undefined ? it.layer : i }))
    .sort((a, b) => a._layer - b._layer);
  const allLayers = layered.map((o) => o._layer);
  const setLayer = (id, v) => update((m) => ({ ...m, items: m.items.map((x) => (x.id === id ? { ...x, layer: v } : x)) }));
  const toFront = (id) => setLayer(id, (allLayers.length ? Math.max(...allLayers) : 0) + 1);
  const toBack = (id) => setLayer(id, (allLayers.length ? Math.min(...allLayers) : 0) - 1);
  const setOpacity = (id, v) => update((m) => ({ ...m, items: m.items.map((x) => (x.id === id ? { ...x, opacity: v } : x)) }));
  const removeItem = (id) => update((m) => ({
    ...m,
    items: m.items.filter((x) => x.id !== id).map((x) => (x.parent === id ? { ...x, parent: null } : x)),
    strokes: m.strokes.map((s) => (s.parent === id ? { ...s, parent: null } : s)),
    coverId: m.coverId === id ? null : m.coverId,
  }));
  const patchItem = (id, patch) => update((m) => ({
    ...m, items: m.items.map((x) => (x.id === id ? { ...x, ...patch } : x)),
  }));

  const dragHandlers = { onPointerMove: dragMove, onPointerUp: dragEnd, onPointerCancel: dragCancel };

  return html`
    <div ref=${layerRef} className=${"pagelayer pagelayer-" + mode}
      onPointerDown=${drawDown} onPointerMove=${drawMove} onPointerUp=${drawUp} onPointerCancel=${drawCancel}>

      ${layered.map((it, idx) => {
        const [dx, dy] = off(it); const [w, h] = dims(it);
        const z = 5 + idx;

        if (it.kind === "note") return html`
          <div key=${it.id} className="note"
            style=${{ left: it.x + dx, top: it.y + dy, width: w, height: h, zIndex: z, background: it.color || "#FFF7CF" }}>
            <div className="note-bar" onPointerDown=${(e) => startMove(e, it)} ...${dragHandlers}>
              <span>Notepad</span>
              ${mode === "arrange" && html`
                <button className="mini-x" onPointerDown=${(e) => e.stopPropagation()}
                  onClick=${() => removeItem(it.id)}>✕</button>`}
            </div>
            <textarea className="note-text" value=${it.text || ""} placeholder="Write it here…"
              readOnly=${mode === "draw"}
              onChange=${(e) => patchItem(it.id, { text: e.target.value })}
              onPointerDown=${(e) => { if (mode !== "draw") e.stopPropagation(); }} />
            ${mode === "arrange" && html`
              <div className="handle" onPointerDown=${(e) => startResize(e, it)} ...${dragHandlers}></div>`}
          </div>`;

        if (it.kind === "table") return html`
          <div key=${it.id} className=${"ptable" + (mode === "arrange" ? " ptable-arr" : "")}
            style=${{ left: it.x + dx, top: it.y + dy, width: w, height: h, zIndex: z }}>
            <div className="ptable-bar" onPointerDown=${(e) => startMove(e, it)} ...${dragHandlers}>
              <input className="ptable-title" value=${it.title || ""} placeholder="A table"
                readOnly=${mode === "draw"}
                onChange=${(e) => patchItem(it.id, { title: e.target.value })}
                onPointerDown=${(e) => { if (mode !== "draw") e.stopPropagation(); }} />
              ${mode === "arrange" && html`
                <button className="mini-x" onPointerDown=${(e) => e.stopPropagation()}
                  onClick=${() => removeItem(it.id)}>✕</button>`}
            </div>
            <div className="ptable-scroll" onPointerDown=${(e) => { if (mode !== "draw") e.stopPropagation(); }}>
              <table>
                <thead><tr>${(it.headers || []).map((hd, ci) => html`<th key=${ci}>${hd}</th>`)}</tr></thead>
                <tbody>
                  ${(it.rows || []).map((row, ri) => html`
                    <tr key=${ri}>
                      ${row.map((cell, ci) => html`
                        <td key=${ci}>
                          <input value=${cell} readOnly=${mode === "draw"}
                            onChange=${(e) => {
                              const rows = it.rows.map((r, i) => (i === ri ? r.map((c, j) => (j === ci ? e.target.value : c)) : r));
                              patchItem(it.id, { rows });
                            }} />
                        </td>`)}
                      ${mode === "arrange" && html`
                        <td className="ptable-del">
                          <button onClick=${() => patchItem(it.id, { rows: it.rows.filter((_, i) => i !== ri) })}>✕</button>
                        </td>`}
                    </tr>`)}
                </tbody>
              </table>
              ${mode === "arrange" && html`
                <button className="ptable-add"
                  onClick=${() => patchItem(it.id, { rows: [...(it.rows || []), (it.headers || []).map(() => "")] })}>
                  ＋ Row
                </button>`}
            </div>
            ${mode === "arrange" && html`
              <div className="handle" onPointerDown=${(e) => startResize(e, it)} ...${dragHandlers}></div>`}
          </div>`;

        const isCover = meal.coverId === it.id || (!meal.coverId && imgs[0] && imgs[0].id === it.id);
        return html`
          <div key=${it.id} className=${"bimg" + (mode === "arrange" ? " bimg-arr" : "")}
            style=${{ left: it.x + dx, top: it.y + dy, width: w, height: h, zIndex: z,
                      opacity: it.opacity !== undefined ? it.opacity : 1 }}
            onPointerDown=${(e) => startMove(e, it)} ...${dragHandlers}>
            ${it.src
              ? html`<img src=${it.src} alt="" draggable=${false} />`
              : html`<div className="bimg-missing">This photo isn't on this device yet</div>`}
            ${mode === "view" && it.src && html`
              <button className="bimg-zoom" aria-label="This photo, large"
                onClick=${(e) => { e.stopPropagation(); onViewPhoto(it.id); }}>⤢</button>`}
            ${mode === "arrange" && html`
              <${Frag}>
                <div className="img-ctrl" onPointerDown=${(e) => e.stopPropagation()}>
                  <button title="Rotate 90°" aria-label="Rotate this photo 90 degrees"
                    onClick=${() => onRotate(it)}>⟳</button>
                  <button title="Send to back" onClick=${() => toBack(it.id)}>⬇ Back</button>
                  <button title="Bring to front" onClick=${() => toFront(it.id)}>⬆ Front</button>
                  <input type="range" min="10" max="100" title="Transparency"
                    value=${Math.round((it.opacity !== undefined ? it.opacity : 1) * 100)}
                    onChange=${(e) => setOpacity(it.id, +e.target.value / 100)} />
                </div>
                <button className=${"cover-btn" + (isCover ? " cover-on" : "")} onPointerDown=${(e) => e.stopPropagation()}
                  onClick=${() => update((m) => ({ ...m, coverId: it.id }))}>
                  ${isCover ? "✓ Main photo" : "Main photo"}
                </button>
                <button className="mini-x" onPointerDown=${(e) => e.stopPropagation()}
                  onClick=${() => removeItem(it.id)}>✕</button>
                <div className="handle" onPointerDown=${(e) => startResize(e, it)} ...${dragHandlers}></div>
              <//>`}
          </div>`;
      })}

      <svg className="strokes">
        ${meal.strokes.map((s, i) => renderStroke(s, s.id || i))}
        ${live && renderStroke(live, "live")}
      </svg>
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  Step-by-step instructions — the main body of a meal page           */
/* ------------------------------------------------------------------ */
function Steps({ instructions, onChange, offerUndo }) {
  const [bulk, setBulk] = useState(false);
  const [draft, setDraft] = useState("");
  const steps = stepsOf(instructions);
  const write = (next) => onChange(stepsToText(next));

  const addStep = () => {
    const parts = draft.split("\n").map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    write([...steps, ...parts]);
    setDraft("");
  };
  const setStep = (i, v) => write(steps.map((s, j) => (j === i ? v : s)));
  const removeStep = (i) => {
    const gone = steps[i];
    write(steps.filter((_, j) => j !== i));
    offerUndo("Step " + (i + 1) + " deleted.", () => onChange((now) => {
      const s = stepsOf(now);
      return stepsToText([...s.slice(0, i), gone, ...s.slice(i)]);
    }));
  };
  const moveStep = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= steps.length) return;
    const next = [...steps];
    [next[i], next[j]] = [next[j], next[i]];
    write(next);
  };

  return html`
    <div className="steps-wrap">
      <div className="steps-head">
        <button className="btn btn-ghost" onClick=${() => setBulk((b) => !b)}>
          ${bulk ? "‹ Step by step" : "All in one box"}
        </button>
      </div>

      ${bulk ? html`
        <textarea className="steps-bulk" value=${instructions}
          placeholder=${"One step per line.\nPaste a whole method here and it becomes numbered steps."}
          onChange=${(e) => onChange(e.target.value)} />`
      : html`
        <${Frag}>
          <ol className="steps">
            ${steps.map((s, i) => html`
              <li key=${i} className="step">
                <span className="step-n">${i + 1}</span>
                <textarea className="step-text" value=${s} rows="1"
                  onChange=${(e) => setStep(i, e.target.value)}
                  onInput=${(e) => { e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + "px"; }}
                  ref=${(el) => { if (el) { el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; } }} />
                <span className="step-btns">
                  <button title="Move up" disabled=${i === 0} onClick=${() => moveStep(i, -1)}>↑</button>
                  <button title="Move down" disabled=${i === steps.length - 1} onClick=${() => moveStep(i, 1)}>↓</button>
                  <button title="Delete this step" onClick=${() => removeStep(i)}>✕</button>
                </span>
              </li>`)}
          </ol>
          <div className="step-add">
            <textarea value=${draft} rows="1" placeholder="The next step…"
              onChange=${(e) => setDraft(e.target.value)}
              onKeyDown=${(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); addStep(); } }} />
            <button className="btn" onClick=${addStep}>＋ Step</button>
          </div>
        <//>`}
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  Cooking                                                            */
/*  One step at a time, in letters to be read from a pace away, with    */
/*  what that step needs under it (needsOf in recipe-parser.js), or the */
/*  whole of it as one list to tick (All steps): cookAll keeps which.   */
/*  Nothing here can be written over by a wet thumb, and the display    */
/*  is kept awake. Where you are and what is ticked are kept in         */
/*  progress, so walking away loses nothing.                            */
/* ------------------------------------------------------------------ */
function CookMode({ meal, onClose, timers, progress, setProgress, onFinished, k, setK }) {
  const [wake, setWake] = useState("off");
  const [made, setMade] = useState(false);
  const [big, setBig] = useState(null);
  const [all, setAllState] = useState(() => { try { return localStorage.getItem("cookAll") === "1"; } catch { return false; } });
  const setAll = (v) => { setAllState(v); try { localStorage.setItem("cookAll", v ? "1" : ""); } catch { /* private window */ } };
  const lockRef = useRef(null);
  const topRef = useRef(null);
  const steps = stepsOf(meal.instructions);
  const ingredients = (meal.ingredients || []).filter((x) => x.trim());
  const pages = recipePages(meal);
  const needs = useMemo(() => (Parser.needsOf ? Parser.needsOf(steps, ingredients.filter((x) => !isHead(x))) : steps.map(() => [])), [meal.instructions, meal.ingredients]);

  const mine = progress[meal.id] || { done: {}, got: {} };
  const done = mine.done || {}, got = mine.got || {};
  const last = Math.max(0, steps.length - 1);
  const at = Math.min(last, Math.max(0, mine.step || 0));
  const patch = (part) => setProgress((p) => ({
    ...p, [meal.id]: { ...(p[meal.id] || { done: {}, got: {} }), ...part, at: Date.now() },
  }));
  const toggleStep = (i) => patch({ done: { ...done, [i]: !done[i] } });
  const toggleGot = (i) => patch({ got: { ...got, [i]: !got[i] } });
  const begun = at > 0 || Object.values(done).some(Boolean) || Object.values(got).some(Boolean);
  const startOver = () => patch({ done: {}, got: {}, step: 0 });
  const go = (to) => {
    const d = { ...done };
    for (let i = 0; i < steps.length; i++) d[i] = i < to;
    patch({ step: to, done: d });
    if (topRef.current) topRef.current.scrollTo(0, 0);
  };

  /* Keep the screen on. Not every browser has this — when it's missing we say
     so rather than pretending, because a screen that sleeps mid-recipe is
     exactly the annoyance this mode exists to remove. */
  useEffect(() => {
    let cancelled = false;
    const acquire = async () => {
      if (!navigator.wakeLock) { setWake("unsupported"); return; }
      try {
        const l = await navigator.wakeLock.request("screen");
        if (cancelled) { l.release(); return; }
        lockRef.current = l;
        setWake("on");
        l.addEventListener("release", () => setWake("off"));
      } catch { setWake("failed"); }
    };
    acquire();
    const onVis = () => { if (document.visibilityState === "visible" && !cancelled) acquire(); };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      try { if (lockRef.current) lockRef.current.release(); } catch { /* already released */ }
      lockRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (made || big) { if (e.key === "Escape") { setMade(false); setBig(null); } return; }
      if (e.key === "Escape") onClose();
      if (all || !steps.length || (e.target && /INPUT|TEXTAREA|BUTTON/.test(e.target.tagName) && e.key === " ")) return;
      if (e.key === "ArrowRight" && at < last) go(at + 1);
      if (e.key === "ArrowLeft" && at > 0) go(at - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const amounts = (text) => (k === 1 || !Parser.scaleInText ? text : Parser.scaleInText(text, k));
  const renderStep = (text, i0) => Parser.splitByDurations(amounts(text)).map((p, i) =>
    p.kind === "text"
      ? html`<span key=${i}>${p.text}</span>`
      : html`
        <button key=${i} className="time-chip" title=${"Start a timer of " + p.label}
          onClick=${(e) => { e.stopPropagation(); timers.start(p.seconds, "Step " + (i0 + 1) + (Parser.stepName ? ": " + Parser.stepName(text) : "")); }}>
          ⏱ ${p.text.trim()}
        </button>`);

  const wish = lastWish(meal);
  const pictures = pages.length > 0 && html`
    <div className="page-pics cook-pics">
      ${pages.map((p) => p.src && html`<button key=${p.id} aria-label="The recipe's photo, large" onClick=${() => setBig(p.id)}><img src=${p.src} alt="The recipe, as you photographed it" /></button>`)}
    </div>`;
  const list = ingredients.length > 0 && html`
    <section className="cook-ing">
      <h3>Ingredients</h3>
      <div className="cook-ing-list">
        ${ingredients.map((ing, i) => (isHead(ing) ? html`<b key=${i} className="cook-ing-head">${ing}</b>` : html`
          <button key=${i} className=${"cook-ing-item" + (got[i] ? " got" : "")} aria-pressed=${!!got[i]} onClick=${() => toggleGot(i)}>
            <span className="chk-box">${got[i] ? "✓" : ""}</span><span>${scaled(ing, k)}</span>
          </button>`))}
      </div>
    </section>`;
  const end = html`
    <div className="cook-finish">
      <button className="btn btn-cook" onClick=${() => setMade(true)}>✓ Made it</button>
      ${begun && html`<button className="btn btn-ghost" onClick=${startOver}>Start over</button>`}
    </div>`;
  const awake = wake === "on" ? "The screen stays on while you cook."
    : wake === "unsupported" ? "This browser can't keep the screen on: set it to sleep later while you cook."
    : wake === "failed" ? "The screen couldn't be kept on here." : "";

  return html`
    <div className="cook" ref=${topRef}>
      <header className="cook-top">
        <button className="btn cook-exit" onClick=${onClose}>✕ Close</button>
        <div className="cook-title">
          <b>${meal.name}</b>
          <span>${[meal.device, meal.prepTime + " min", !all && steps.length ? "step " + (at + 1) + " of " + steps.length : "", k !== 1 ? "× " + (k === 0.5 ? "½" : k) : ""].filter(Boolean).join(" · ")}</span>
        </div>
      </header>
      <div className="cook-progress"><div style=${{ width: steps.length ? ((all ? steps.filter((_, i) => done[i]).length : at) / steps.length) * 100 + "%" : "0%" }}></div></div>

      <div className="cook-body">
        ${wish && (all || at === 0) && html`<p className="wish">Last time: “${wish.say}”</p>`}
        ${!steps.length ? html`
          <${Frag}>
            ${pictures || html`<p className="cook-empty">This meal has no steps yet. Write them on its page and they show up here.</p>`}
            ${list}${end}
          <//>`
        : all ? html`
          <${Frag}>
            <button className="btn cook-swap" onClick=${() => setAll(false)}>One step at a time</button>
            <${Portions} meal=${meal} k=${k} setK=${setK} />
            ${list}${pictures}
            <section>
              <h3>Method</h3>
              <ol className="cook-steps">
                ${steps.map((s, i) => html`
                  <li key=${i}>
                    <div className=${"cook-step" + (done[i] ? " cook-done" : "")}
                      role="checkbox" tabIndex=${0} aria-checked=${!!done[i]} aria-label=${"Step " + (i + 1)}
                      onClick=${() => toggleStep(i)}
                      onKeyDown=${(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggleStep(i); } }}>
                      <span className="cook-n">${done[i] ? "✓" : i + 1}</span>
                      <span className="cook-text">${renderStep(s, i)}</span>
                    </div>
                  </li>`)}
              </ol>
            </section>
            ${end}
          <//>`
        : html`
          <${Frag}>
            <div className="one-step" aria-live="polite">
              <span className="cook-n">${at + 1}</span>
              <div className="one-text">${renderStep(steps[at], at)}</div>
              ${needs[at].length > 0 && html`<div className="one-need"><b>You need:</b> ${needs[at].map((x) => scaled(x, k)).join(" · ")}</div>`}
            </div>
            ${at < last ? html`<p className="one-next">Next: ${amounts(steps[at + 1])}</p>` : end}
            <div className="one-nav">
              <button className="btn" disabled=${at === 0} onClick=${() => go(at - 1)}>‹ Back</button>
              <button className="btn" onClick=${() => setAll(true)}>All steps</button>
              <button className="btn btn-primary" disabled=${at === last} onClick=${() => go(at + 1)}>Next ›</button>
            </div>
            ${pictures}
          <//>`}
        ${(meal.notes || "").trim() && html`<section className="cook-notes"><h3>Notes</h3><p>${meal.notes}</p></section>`}
        <p className="cook-foot">${awake}</p>
      </div>

      ${made && html`<${MadeSheet} meal=${meal} onClose=${() => setMade(false)} onKeep=${(when, say, mark) => { setMade(false); onFinished(meal.id, when, say, mark); }} />`}
      ${big && html`<${PageLarge} photo=${pages.find((p) => p.id === big)} onClose=${() => setBig(null)} />`}
    </div>`;
}

/* A photographed page as large as the screen, wider at a press, to be moved about with a finger. */
function PageLarge({ photo, onClose }) {
  const [wide, setWide] = useState(false);
  if (!photo) return null;
  return html`
    <div className="page-large" role="dialog" aria-modal="true" aria-label="The recipe's photo">
      <img src=${photo.src} alt="The recipe, as you photographed it" className=${wide ? "wide" : ""} onClick=${() => setWide(!wide)} />
      <div className="page-large-acts"><button className="btn" onClick=${() => setWide(!wide)}>${wide ? "Whole page" : "Larger"}</button><button className="btn" onClick=${onClose}>✕ Close</button></div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  A meal's page                                                      */
/*  It opens on the recipe: the picture, the name, what you wanted to  */
/*  change last time, the buttons, then what goes in beside what to do.*/
/*  ✎ Edit turns the same boxes into ones you can write in, in their    */
/*  places, and brings the few that are only for writing (Details).     */
/*  Portions change what is read, never what is written (portion).      */
/*  A recipe kept as photos of a page (an item with page: true) shows   */
/*  them large where the steps would be.                                */
/* ------------------------------------------------------------------ */
const PORTIONS = [[0.5, "½"], [1, "1"], [2, "2"], [3, "3"]];
const isHead = (line) => /:$/.test(line) && !/\d/.test(line);   // "For the sauce:"
const scaled = (line, k) => (k === 1 ? line : Parser.scaleIngredient(line, k));
const recipePages = (meal) => (meal.items || []).filter((i) => i.kind === "image" && i.page);

/* the last thing you wanted to change, and when you wrote it */
function lastWish(meal) {
  const log = [...(meal.cookLog || [])].sort((a, b) => b - a), said = meal.madeNotes || {};
  const at = log.find((t) => said[t]);
  return at ? { at, say: said[at] } : null;
}

function Portions({ meal, k, setK }) {
  const n = meal.servings ? meal.servings * k : 0;
  const makes = !n && meal.makes ? (k === 1 ? meal.makes : (/^\d+/.test(meal.makes) ? meal.makes.replace(/^\d+/, (x) => Parser.formatQty(x * k)) : meal.makes + " × " + (k === 0.5 ? "½" : k))) : "";
  return html`
    <div className="portions" role="group" aria-label="Portions">
      ${PORTIONS.map(([v, l]) => html`<${Chip} key=${v} active=${k === v} onClick=${() => setK(v)}>${l}<//>`)}
      <span className="hint">${n ? "Serves " + Parser.formatQty(n) : makes ? "Makes " + makes : k === 1 ? "As written" : "× " + (k === 0.5 ? "½" : k)}</span>
    </div>`;
}

/* A box you write in, as tall as what is in it. */
function Grow({ value, onChange, ...rest }) {
  const fit = (el) => { if (el) { el.style.height = "auto"; el.style.height = el.scrollHeight + 2 + "px"; } };
  return html`<textarea ...${rest} rows="1" value=${value} ref=${fit} onInput=${(e) => fit(e.target)} onChange=${(e) => onChange(e.target.value)} />`;
}

function MadeSheet({ meal, onClose, onKeep }) {
  const [day, setDay] = useState("today");
  const [other, setOther] = useState("");
  const [say, setSay] = useState("");
  const [mark, setMark] = useState(meal.rating || 0);
  const now = new Date(), key = (d) => dayKey(d), yest = new Date(now); yest.setDate(yest.getDate() - 1);
  const at = () => {
    if (day === "today") return Date.now();
    const d = day === "yesterday" ? yest : new Date((other || key(now)) + "T19:00:00");
    d.setHours(19, 0, 0, 0);
    return Math.min(Date.now(), d.getTime());
  };
  return html`
    <div className="modal-back" onPointerDown=${(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal modal-sm" role="dialog" aria-modal="true">
        <div className="modal-head"><h3>You made ${meal.name}</h3><button className="mini-x" aria-label="Close" onClick=${onClose}>✕</button></div>
        <div className="fgroup" style=${{ marginTop: 6 }}>
          <${Chip} active=${day === "today"} onClick=${() => setDay("today")}>Today<//>
          <${Chip} active=${day === "yesterday"} onClick=${() => setDay("yesterday")}>Yesterday<//>
          <${Chip} active=${day === "other"} onClick=${() => { setDay("other"); if (!other) setOther(key(yest)); }}>Another day<//>
          ${day === "other" && html`<input type="date" className="date-in" value=${other} max=${key(now)} aria-label="The day" onChange=${(e) => setOther(e.target.value)} />`}
        </div>
        <label className="ask">Anything to change next time?
          <${Grow} className="note-in" value=${say} onChange=${setSay} placeholder="Less salt, 25 minutes was enough…" maxLength="300" /></label>
        <div className="ask">${meal.rating ? "Its mark" : "Its mark, if you like"}
          <span className="rate-wrap"><${StarRating} value=${mark} onChange=${setMark} /><b>${mark ? mark.toFixed(1) : ""}</b></span></div>
        <div className="modal-btns">
          <button className="btn btn-primary" onClick=${() => onKeep(at(), say.trim(), mark)}>✓ Keep it</button>
          <button className="btn" onClick=${onClose}>Not now</button>
        </div>
      </div>
    </div>`;
}

/* Onto a day of the week, from the meal itself. */
function PlanSheet({ meal, meals, plan, setPlan, onClose }) {
  const days = Array.from({ length: 8 }, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return d; });
  const nameOf = (id) => (isWords(id) ? id.slice(1) : (meals.find((m) => m.id === id) || {}).name);
  return html`
    <div className="modal-back" onPointerDown=${(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal modal-sm" role="dialog" aria-modal="true">
        <div className="modal-head"><h3>Which day?</h3><button className="mini-x" aria-label="Close" onClick=${onClose}>✕</button></div>
        <div className="ways" style=${{ borderTop: "none", marginTop: 4 }}>
          ${days.map((d, i) => {
            const k = dayKey(d), L = plan[k] || [], on = L.includes(meal.id);
            const rest = L.filter((x) => x !== meal.id).map(nameOf).filter(Boolean);
            return html`
              <button key=${k} aria-pressed=${on} onClick=${() => { setPlan((p) => ({ ...p, [k]: on ? (p[k] || []).filter((x) => x !== meal.id) : [...(p[k] || []), meal.id] })); if (!on) onClose(); }}>
                <i className="chk-box">${on ? "✓" : ""}</i>
                <span><b>${i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString(undefined, { weekday: "long" })}</b>
                  <small>${d.toLocaleDateString(undefined, { day: "numeric", month: "long" })}${rest.length ? " · " + rest.join(", ") : ""}</small></span>
              </button>`;
          })}
        </div>
      </div>
    </div>`;
}

/* The book a meal is from: a cookbook and its page, or the story that made you hungry. My Shelf finds it, has its cover,
   and says on the book's own page what was cooked from it. */
function MealBook({ book, small }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let on = true;
    setSrc("");
    if (Kitchen && Kitchen.cover) Kitchen.cover(book.id, book.en || "").then((u) => { if (on && u) setSrc(u); }).catch(() => { });
    return () => { on = false; };
  }, [book.id, book.en]);
  const words = html`<span><small>From the book</small><b>${book.title}</b>${book.page ? html`<small>Page ${book.page}</small>` : ""}</span>`;
  return Kitchen && Kitchen.openBook && !small
    ? html`<button className="from-book" onClick=${() => Kitchen.openBook(book.id, book.en || "")}>${src && html`<img src=${src} alt="" onError=${() => setSrc("")} />`}${words}</button>`
    : html`<span className="from-book">${src && html`<img src=${src} alt="" onError=${() => setSrc("")} />`}${words}</span>`;
}

function Details({ meal, update, set }) {
  return html`
    <div className="fields">
      <label className="f-name-l">Name<input className="name-input" value=${meal.name} onChange=${set("name")} placeholder="Its name" autoFocus=${!meal.name || meal.name === "New meal"} onFocus=${(e) => { if (e.target.value === "New meal") e.target.select(); }} /></label>
      <div className="f-row">
        <label>Meal
          <select value=${meal.mealType} onChange=${set("mealType")}>
            ${MEAL_TYPES.map((t) => html`<option key=${t} value=${t}>${t}</option>`)}
          </select>
        </label>
        <label>Cooked in
          <select value=${meal.device} onChange=${set("device")}>
            ${DEVICES.map((t) => html`<option key=${t} value=${t}>${t}</option>`)}
          </select>
        </label>
        <label>Time
          <span className="unit-wrap">
            <input type="number" inputMode="numeric" min="1" max="999" value=${meal.prepTime}
              onChange=${(e) => update((m) => ({ ...m, prepTime: Math.max(1, +e.target.value || 1) }))} /> min
          </span>
        </label>
        <label>Serves
          <span className="unit-wrap">
            <input type="number" inputMode="numeric" min="1" max="99" placeholder="–" value=${meal.servings ?? ""}
              onChange=${(e) => update((m) => ({ ...m, servings: e.target.value === "" ? null : Math.max(1, +e.target.value || 1) }))} />
          </span>
        </label>
        <label>Mark
          <span className="unit-wrap rate-wrap">
            <${StarRating} value=${meal.rating} onChange=${(v) => update((m) => ({ ...m, rating: v }))} />
            <input type="number" inputMode="decimal" min="1" max="10" step="0.1" value=${meal.rating || ""} placeholder="–" aria-label="Its mark out of 10"
              onChange=${(e) => update((m) => ({ ...m, rating: e.target.value === "" ? 0 : Math.min(10, Math.max(1, +e.target.value || 1)) }))} />
          </span>
        </label>
      </div>
      <label className="f-name-l">Where it is from<input className="link-in" type="url" value=${meal.link || ""} placeholder="A link, if there is one" onChange=${set("link")} /></label>
      <div className="book-pick">
        ${meal.book ? html`
          <${Frag}>
            <${MealBook} book=${meal.book} small=${true} />
            <input value=${meal.book.page || ""} inputMode="numeric" placeholder="Page" aria-label="The page it is on" onChange=${(e) => { const v = e.target.value; update((m) => ({ ...m, book: { ...m.book, page: v } })); }} />
            <button className="btn btn-ghost" onClick=${() => update((m) => ({ ...m, book: null }))}>Not from a book</button>
          <//>`
        : Kitchen && Kitchen.pickBook && html`<button className="btn btn-ghost" onClick=${() => Kitchen.pickBook((b) => update((m) => ({ ...m, book: b })))}>📖 It is from a book on my shelf</button>`}
      </div>
      <div className="ways-to">
        ${(meal.variants || []).map((v) => html`
          <div key=${v.id} className="var-row">
            <select value=${v.device} aria-label="Cooked in"
              onChange=${(e) => update((m) => ({ ...m, variants: m.variants.map((x) => (x.id === v.id ? { ...x, device: e.target.value } : x)) }))}>
              ${DEVICES.map((t) => html`<option key=${t} value=${t}>${t}</option>`)}
            </select>
            <span className="unit-wrap">
              <input type="number" inputMode="numeric" min="1" max="999" placeholder="–" value=${v.prepTime ?? ""} aria-label="Minutes"
                onChange=${(e) => update((m) => ({ ...m, variants: m.variants.map((x) => (x.id === v.id ? { ...x, prepTime: e.target.value === "" ? null : Math.max(1, +e.target.value || 1) } : x)) }))} /> min
            </span>
            <span className="unit-wrap">
              <input type="number" inputMode="decimal" min="1" max="10" step="0.1" placeholder="–" value=${v.rating ?? ""} aria-label="Its mark"
                onChange=${(e) => update((m) => ({ ...m, variants: m.variants.map((x) => (x.id === v.id ? { ...x, rating: e.target.value === "" ? null : Math.min(10, Math.max(1, +e.target.value || 1)) } : x)) }))} /> of 10
            </span>
            <button className="btn btn-ghost" onClick=${() => update((m) => ({ ...m, variants: m.variants.filter((x) => x.id !== v.id) }))}>Take it off</button>
          </div>`)}
        <button className="btn btn-ghost" onClick=${() => update((m) => ({
          ...m, variants: [...(m.variants || []), { id: uid(), device: m.device === "Oven" ? "Air fryer" : "Oven", prepTime: null, rating: null }],
        }))}>＋ Another way to cook it</button>
      </div>
    </div>`;
}

function MealDetail({ meal, meals, update, onDelete, have, onFillIn, onRead, onCook, plan, setPlan, onAddToShopping, inShopping, offerUndo, editing, setEditing, k, setK, onMade, narrow }) {
  const [busy, setBusy] = useState(0);
  const [lightbox, setLightbox] = useState(null);      // a photo's id
  const [sheet, setSheet] = useState("");              // made | plan
  const mealId = meal.id;
  const set = (key) => (e) => update((m) => ({ ...m, [key]: e.target.value }));
  const photos = meal.items.filter((i) => i.kind === "image" && i.src);
  const pages = recipePages(meal);
  const cover = coverOf(meal);
  const steps = stepsOf(meal.instructions), ing = meal.ingredients || [];
  const wish = lastWish(meal), headName = (meal.name || "A meal with no name").split(/\s+/);
  const log = [...(meal.cookLog || [])].sort((a, b) => b - a);
  const inPantry = ing.filter((x) => !isHead(x) && pantryHas(have, x)).length;

  const addImages = useCallback(async (files, page) => {
    const list = [...files].filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    setBusy((b) => b + list.length);
    for (const f of list) {
      try { await photoOnto(mealId, f, update, page); } catch { /* a file that is no picture is passed by */ }
      setBusy((b) => b - 1);
    }
  }, [update, mealId]);

  useEffect(() => {
    const onPaste = (e) => {
      const files = [...(e.clipboardData?.items || [])]
        .filter((i) => i.kind === "file").map((i) => i.getAsFile()).filter(Boolean);
      if (files.length) { e.preventDefault(); addImages(files); }
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [addImages]);

  const rotatePhoto = useCallback(async (item) => {
    const key = imgKey(mealId, item.id);
    try {
      const blob = await idb.get("images", key);
      if (!blob) return;
      const rotated = await rotateBlob(blob);
      await idb.put("images", rotated, key);
      dropUrl(key);
      const src = urlFor(key, rotated);
      update((m) => ({
        ...m,
        items: m.items.map((x) => (x.id === item.id
          // Width and height trade places, and `remote` is cleared so the next
          // sync uploads the rotated pixels over the old ones.
          ? { ...x, w: x.h, h: x.w, src, remote: undefined, drive: undefined, driveWas: x.drive || x.driveWas }
          : x)),
      }));
    } catch { /* unreadable photo — leave it as it is */ }
  }, [update, mealId]);

  const takeOff = (item, what) => {
    const at = meal.items.findIndex((x) => x.id === item.id), wasCover = meal.coverId;
    update((m) => ({ ...m, items: m.items.filter((x) => x.id !== item.id).map((x) => (x.parent === item.id ? { ...x, parent: null } : x)),
      strokes: m.strokes.map((s) => (s.parent === item.id ? { ...s, parent: null } : s)), coverId: m.coverId === item.id ? null : m.coverId }));
    offerUndo(what + " taken off.", () => update((m) => ({ ...m, coverId: wasCover, items: [...m.items.slice(0, at), item, ...m.items.slice(at)] })));
  };
  /* an empty line is only for while you write */
  const now = useRef(meal);
  now.current = meal;
  useEffect(() => {
    if (!editing) return undefined;
    return () => { if ((now.current.ingredients || []).some((x) => !x.trim())) update((m) => ({ ...m, ingredients: m.ingredients.map((x) => x.trim()).filter(Boolean) })); };
  }, [editing]);
  const shown = lightbox && photos.findIndex((p) => p.id === lightbox);

  const ingredientsBox = html`
    <section className="panel ing-box">
      <h3>Ingredients</h3>
      ${editing ? html`
        <${Grow} className="lines-in" value=${ing.join("\n")} aria-label="Ingredients, one on a line" placeholder=${"One thing on a line:\n500 g potatoes\n2 lemons"}
          onChange=${(v) => update((m) => ({ ...m, ingredients: v === "" ? [] : v.split("\n") }))} />`
      : ing.length ? html`
        <${Frag}>
          <${Portions} meal=${meal} k=${k} setK=${setK} />
          <ul className="ing-list">
            ${ing.map((x, i) => (isHead(x)
              ? html`<li key=${i} className="ing-headline">${x}</li>`
              : html`<li key=${i} className=${pantryHas(have, x) ? "ing-in" : ""}>${scaled(x, k)}</li>`))}
          </ul>
          ${inPantry > 0 && html`<p className="hint"><span className="tick">✓</span> In your pantry: ${inPantry} of ${ing.filter((x) => !isHead(x)).length}</p>`}
        <//>`
      : html`<p className="sub">${pages.length ? "They stand on the photo. Written down here, they can go on the shopping list." : "Nothing written yet."} <button className="btn-link" onClick=${() => setEditing(true)}>Write them</button></p>`}
    </section>`;

  const methodBox = html`
    <section className="panel way-box">
      <h3>Method</h3>
      ${pages.length > 0 && html`
        <div className="page-pics">
          ${pages.map((p) => (p.src
            ? html`<button key=${p.id} aria-label="The recipe's photo, large" onClick=${() => setLightbox(p.id)}><img src=${p.src} alt="The recipe, as you photographed it" /></button>`
            : html`<p key=${p.id} className="sub">Its photo isn't on this device yet.</p>`))}
        </div>`}
      ${pages.some((p) => p.src) && !steps.length && !editing && onRead && html`
        <p className="sub"><button className="btn" onClick=${onRead}>Read it into words</button> By Claude, for a little of your Claude money. The photo stays.</p>`}
      ${editing ? html`
        <${Steps} instructions=${meal.instructions} offerUndo=${offerUndo}
          onChange=${(next) => update((m) => ({ ...m, instructions: typeof next === "function" ? next(m.instructions) : next }))} />`
      : steps.length ? html`
        <ol className="way">
          ${steps.map((s, i) => html`<li key=${i}><span className="step-n">${i + 1}</span><span>${s}</span></li>`)}
        </ol>`
      : !pages.length && html`
        <p className="sub">Nothing written yet. <button className="btn-link" onClick=${onFillIn}>Fill it in from a link or a text</button>, or <button className="btn-link" onClick=${() => setEditing(true)}>write the steps</button>.</p>`}
    </section>`;

  return html`
    <div className="detail"
      onDragOver=${(e) => { if (e.dataTransfer && e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
      onDrop=${(e) => {
        if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
        e.preventDefault();
        addImages([...e.dataTransfer.files]);
      }}>
      <header className=${"hero" + (cover && cover.src ? "" : " hero-bare")}>
        <div className="hero-pic">
          ${cover && cover.src
            ? html`<button aria-label="The photo, large" onClick=${() => setLightbox(cover.id)}><img src=${cover.src} alt=${meal.name} /></button>`
            : html`<span className="card-kind">${kindPic(meal)}</span>`}
        </div>
        <div className="hero-txt">
          <h2>${headName.slice(0, -1).join(" ")} <span className="nobr">${headName[headName.length - 1]} <${Star} on=${meal.favorite} size=${24} onClick=${() => update((m) => ({ ...m, favorite: !m.favorite }))} /></span></h2>
          <p className="hero-meta">
            ${[!bare(meal) && meal.mealType, !bare(meal) && meal.device, !bare(meal) && meal.prepTime + " min", meal.rating > 0 && meal.rating.toFixed(1) + " of 10", cookedSummary({ ...meal, link: "" })].filter(Boolean).join(" · ")}
            ${meal.link && html`<${Frag}> · <a href=${meal.link} target="_blank" rel="noopener noreferrer">${siteOf(meal.link) || "Its link"} ↗</a><//>`}
          </p>
          ${(meal.variants || []).map((v) => html`
            <p key=${v.id} className="hero-meta">Also: ${v.device}${v.prepTime ? ", " + v.prepTime + " min" : ""}${v.rating ? ", " + Number(v.rating).toFixed(1) + " of 10" : ""}${" "}
              <button className="btn-link" onClick=${() => update((m) => ({
                ...m, device: v.device ?? m.device, prepTime: v.prepTime ?? m.prepTime, rating: v.rating ?? m.rating,
                variants: m.variants.map((x) => (x.id === v.id ? { id: uid(), device: m.device, prepTime: m.prepTime, rating: m.rating } : x)),
              }))}>Make it the main way</button></p>`)}
          ${meal.book && html`<div><${MealBook} book=${meal.book} /></div>`}
          ${wish && html`<p className="wish">Last time: “${wish.say}”</p>`}
          <div className="acts">
            <button className="btn btn-cook" onClick=${onCook}>▶ Cook</button>
            <button className="btn" onClick=${() => setSheet("made")}>✓ Made it</button>
            <button className="btn" onClick=${() => setSheet("plan")}>🗓 Plan</button>
            <button className="btn" aria-pressed=${inShopping} disabled=${!inShopping && !ing.length} title=${ing.length ? "" : "Its ingredients aren't written down yet"}
              onClick=${() => onAddToShopping(meal.id)}>${inShopping ? "✓ On the list" : "🛒 To the list"}</button>
            <button className=${"btn" + (editing ? " btn-primary" : "")} aria-pressed=${editing} onClick=${() => setEditing(!editing)}>${editing ? "✓ Done" : "✎ Edit"}</button>
          </div>
        </div>
      </header>

      ${editing && html`<${Details} meal=${meal} update=${update} set=${set} />`}
      ${editing && html`<p className="sub" style=${{ margin: "0 0 10px" }}><button className="btn-link" onClick=${onFillIn}>Fill it in from a link or a text</button></p>`}

      <div className=${"cols" + (pages.length && !steps.length && !ing.length && !editing ? " cols-photo" : "")}>${ingredientsBox}${methodBox}</div>

      ${(editing || (meal.notes || "").trim()) && html`
        <section className="panel">
          <h3>Notes</h3>
          ${editing
            ? html`<${Grow} className="lines-in" value=${meal.notes || ""} aria-label="Notes" placeholder="What to serve it with, who liked it…" onChange=${(v) => update((m) => ({ ...m, notes: v }))} />`
            : html`<p className="notes-txt">${meal.notes}</p>`}
        </section>`}

      <${Scrapbook} meal=${meal} update=${update} narrow=${narrow} busy=${busy} addImages=${addImages} coverId=${cover ? cover.id : null}
        onView=${setLightbox} onRotate=${rotatePhoto} takeOff=${takeOff} offerUndo=${offerUndo} />

      ${log.length > 0 && html`
        <${Fold} id="cookLog" className="panel" title="When you made it" small=${log.length === 1 ? "Once" : log.length + " times"}>
          ${log.map((t) => html`
            <div key=${t} className="bkrow">
              <span className="log-day">${new Date(t).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}</span>
              ${(meal.madeNotes || {})[t] ? html`<span>“${meal.madeNotes[t]}”</span>` : html`<span className="log-gap"></span>`}
              <button className="btn btn-ghost" onClick=${() => {
                const said = (meal.madeNotes || {})[t];
                update((m) => { const n = { ...(m.madeNotes || {}) }; delete n[t]; return { ...m, cookLog: (m.cookLog || []).filter((x) => x !== t), madeNotes: n }; });
                offerUndo("That day is taken off.", () => update((m) => ({ ...m, cookLog: [...(m.cookLog || []), t].sort((a, b) => a - b), madeNotes: said ? { ...(m.madeNotes || {}), [t]: said } : m.madeNotes })));
              }}>Take it off</button>
            </div>`)}
        <//>`}

      ${editing && html`
        <div className="danger-zone">
          <button className="btn btn-danger" onClick=${onDelete}>Delete this meal</button>
          <span className="hint">An older state is kept first, so it can be brought back.</span>
        </div>`}

      ${sheet === "made" && html`<${MadeSheet} meal=${meal} onClose=${() => setSheet("")} onKeep=${(at, say, mark) => { setSheet(""); onMade(meal.id, at, say, mark); }} />`}
      ${sheet === "plan" && html`<${PlanSheet} meal=${meal} meals=${meals} plan=${plan} setPlan=${setPlan} onClose=${() => setSheet("")} />`}
      ${lightbox && shown >= 0 && html`
        <${Lightbox} photos=${photos} index=${shown} onIndex=${(i) => setLightbox(photos[i].id)} onClose=${() => setLightbox(null)}
          coverId=${cover ? cover.id : null}
          onCover=${(p) => update((m) => ({ ...m, coverId: p.id }))}
          onPage=${(p) => update((m) => ({ ...m, items: m.items.map((x) => (x.id === p.id ? { ...x, page: x.page ? undefined : true } : x)) }))}
          onRotate=${rotatePhoto}
          onTake=${(p) => { setLightbox(null); takeOff(p, "The photo is"); }} />`}
    </div>`;
}

/* A part that opens and stays as it was left, on this device. */
function Fold({ id, title, small, className, children }) {
  const key = "cookFold:" + id;
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(key) === "1"; } catch { return false; } });
  return html`
    <details className=${"fold-box " + (className || "")} open=${open} onToggle=${(e) => {
      const is = e.currentTarget.open;
      if (is === open) return;
      setOpen(is);
      try { localStorage.setItem(key, is ? "1" : ""); } catch { /* private window */ }
    }}>
      <summary><span className="nobr">${title}</span> <small>${small}</small></summary>
      ${open && children}
    </details>`;
}

/* One picture onto a meal; page: true for a photo that is the recipe itself, which is kept larger, to be read. */
async function photoOnto(mealId, file, update, page) {
  let key = null;
  try {
    const { blob, w, h } = await processImageFile(file, page ? 2000 : 1200), itemId = uid();
    key = imgKey(mealId, itemId);
    pendingImages.add(key);
    await idb.put("images", blob, key);
    const scale = Math.min(1, 260 / Math.max(w, h));
    update((m) => ({ ...m, items: [...m.items, { id: itemId, kind: "image", src: urlFor(key, blob), ...boardSpot(m), w: Math.round(w * scale), h: Math.round(h * scale), parent: null, ...(page ? { page: true } : {}) }] }));
  } finally {
    // Released on a timer, not straight away: the state update above still has
    // to be rendered before mealsRef — which the sweep reads — knows about it.
    if (key) setTimeout(() => pendingImages.delete(key), 5000);
  }
}

/* ------------------------------------------------------------------ */
/*  The scrapbook under the recipe                                     */
/*  Photos, notes and tables in one order on every device. On a wide   */
/*  screen it can be laid out by hand and drawn on (board: "free"):     */
/*  the board is BOARD_W units wide whatever the screen, and is drawn   */
/*  smaller to fit, so a thing never lies off the edge of another       */
/*  device. A phone shows the same things in a row under each other,    */
/*  with a small picture of the board above them where it was drawn on. */
/*  Up to December 2026 they lay over the whole meal's page, measured   */
/*  in one computer's pixels; freeFrom brings such a page onto a board. */
/* ------------------------------------------------------------------ */
const BOARD_W = 1000;
const isFree = (m) => m.board === "free";
const boardBottom = (m) => Math.max(260, ...m.items.map((i) => (i.y || 0) + (i.h || 0)), ...m.strokes.map((s) => (s.points ? Math.max(...s.points.map((p) => p[1])) : Math.max(s.y1, s.y2)))) + 40;
/* where a new thing lands: under what is there */
const boardSpot = (m) => (isFree(m) ? { x: 24, y: boardBottom(m) - 20 } : { x: 24, y: 24 });
function freeFrom(m) {
  if (!m.strokes.length) {
    let x = 16, y = 16, row = 0;
    const items = m.items.map((it) => {
      const w = Math.min(it.w || 240, 460), h = Math.round((it.h || 180) * (w / (it.w || w)));
      if (x + w > BOARD_W - 16) { x = 16; y += row + 18; row = 0; }
      const o = { ...it, x, y, w, h };
      x += w + 18; row = Math.max(row, h);
      return o;
    });
    return { ...m, board: "free", items };
  }
  /* what was drawn belongs to where things lie: all of it moves together, smaller if it was wider than a board */
  const xs = [], ys = [];
  m.items.forEach((i) => { xs.push(i.x, i.x + i.w); ys.push(i.y); });
  m.strokes.forEach((s) => (s.points || [[s.x1, s.y1], [s.x2, s.y2]]).forEach(([a, b]) => { xs.push(a); ys.push(b); }));
  const l = Math.min(...xs), t = Math.min(...ys), f = Math.min(1, (BOARD_W - 32) / Math.max(1, Math.max(...xs) - l));
  const px = (a) => Math.round((a - l) * f + 16), py = (b) => Math.round((b - t) * f + 16);
  return { ...m, board: "free",
    items: m.items.map((i) => ({ ...i, x: px(i.x), y: py(i.y), w: Math.round(i.w * f), h: Math.round(i.h * f) })),
    strokes: m.strokes.map((s) => (s.points ? { ...s, points: s.points.map(([a, b]) => [px(a), py(b)]) } : { ...s, x1: px(s.x1), y1: py(s.y1), x2: px(s.x2), y2: py(s.y2) })) };
}

function BoardView({ meal, mode, draw, update, onViewPhoto, onRotate }) {
  const box = useRef(null), page = useRef(null);
  const [z, setZ] = useState(1);
  useEffect(() => {
    const fit = () => { if (box.current) setZ(box.current.clientWidth / BOARD_W || 1); };
    fit();
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(box.current);
    window.addEventListener("resize", fit);
    return () => { if (ro) ro.disconnect(); window.removeEventListener("resize", fit); };
  }, []);
  const h = boardBottom(meal) + (mode === "view" ? 0 : 160);
  return html`
    <div ref=${box} className="free-box" style=${{ height: h * z }}>
      <div ref=${page} className="free-board" style=${{ width: BOARD_W, height: h, transform: "scale(" + z + ")" }}>
        <${PageCanvas} meal=${meal} mode=${mode} draw=${draw} update=${update} pageRef=${page} zoom=${z} onViewPhoto=${onViewPhoto} onRotate=${onRotate} />
      </div>
    </div>`;
}

function ScrapTable({ it, patch, onTake }) {
  const cellTo = (ri, ci, v) => patch({ rows: it.rows.map((r, i) => (i === ri ? r.map((c, j) => (j === ci ? v : c)) : r)) });
  return html`
    <div className="scrap-table">
      <div className="scrap-top"><input value=${it.title || ""} placeholder="A table" aria-label="The table's name" onChange=${(e) => patch({ title: e.target.value })} />
        <button className="btn-x" aria-label="Take this table off" onClick=${onTake}>✕</button></div>
      <div className="scrollx">
        <table>
          <thead><tr>${(it.headers || []).map((hd, ci) => html`<th key=${ci}>${hd}</th>`)}<th></th></tr></thead>
          <tbody>
            ${(it.rows || []).map((row, ri) => html`
              <tr key=${ri}>
                ${row.map((c, ci) => html`<td key=${ci}><input value=${c} aria-label=${(it.headers || [])[ci] || "Cell"} onChange=${(e) => cellTo(ri, ci, e.target.value)} /></td>`)}
                <td><button className="btn-x" aria-label="Take this row off" onClick=${() => patch({ rows: it.rows.filter((_, i) => i !== ri) })}>✕</button></td>
              </tr>`)}
          </tbody>
        </table>
      </div>
      <button className="btn btn-ghost" onClick=${() => patch({ rows: [...(it.rows || []), (it.headers || []).map(() => "")] })}>＋ Row</button>
    </div>`;
}

function Scrapbook({ meal, update, narrow, busy, addImages, coverId, onView, onRotate, takeOff, offerUndo }) {
  const [mode, setMode] = useState("view");
  const [tool, setTool] = useState("pen");
  const [color, setColor] = useState("#D8341F");
  const [size, setSize] = useState(4);
  const [wheelOpen, setWheelOpen] = useState(false);
  const fileRef = useRef(null);
  useEffect(() => { if (meal.strokes.length && !meal.board) update(freeFrom); }, [meal.id]);
  const free = isFree(meal) && !narrow;
  useEffect(() => { if (!free) setMode("view"); }, [free]);

  const patchItem = (id, part) => update((m) => ({ ...m, items: m.items.map((x) => (x.id === id ? { ...x, ...part } : x)) }));
  const addNote = () => update((m) => ({ ...m, items: [...m.items, { id: uid(), kind: "note", ...boardSpot(m), w: 240, h: 180, text: "", parent: null }] }));
  const addTable = () => update((m) => ({ ...m, items: [...m.items, { id: uid(), kind: "table", ...boardSpot(m), w: 380, h: 190, parent: null,
    title: "Times & temps", headers: ["What", "°C", "Time"], rows: [["", "", ""], ["", "", ""], ["", "", ""]] }] }));

  /* the main picture stands at the top of the page, a photo of the recipe where the steps are */
  const things = meal.items.filter((i) => i.kind !== "image" || (i.id !== coverId && !i.page));
  const any = things.length > 0 || (free && meal.items.length > 0);

  return html`
    <section className=${"panel scrap" + (any ? "" : " scrap-none")}>
      <div className="scrap-head">
        <h3>${any ? "Scrapbook" : "Photos and notes"}</h3>
        <button className="btn" onClick=${() => fileRef.current.click()}>＋ Photo</button>
        <button className="btn" onClick=${addNote}>＋ Note</button>
        <button className="btn" onClick=${addTable}>＋ Table</button>
        ${!narrow && any && (free
          ? html`
            <${Frag}>
              <span className="mode-seg">
                ${[["view", "Look"], ["arrange", "Move things"], ["draw", "Draw"]].map(([id, l]) => html`
                  <button key=${id} className=${mode === id ? "seg-on" : ""} aria-pressed=${mode === id} onClick=${() => setMode(id)}>${l}</button>`)}
              </span>
              <button className="btn btn-ghost" onClick=${() => update((m) => ({ ...m, board: "rows" }))}>In rows again</button>
            <//>`
          : html`<button className="btn btn-ghost" onClick=${() => update((m) => (m.board === "rows" && m.strokes.length ? { ...m, board: "free" } : freeFrom(m)))}>Lay it out by hand</button>`)}
        <input ref=${fileRef} type="file" accept="image/*" multiple style=${{ display: "none" }}
          onChange=${(e) => { addImages([...e.target.files]); e.target.value = ""; }} />
        ${busy > 0 && html`<span className="hint" role="status">Adding ${busy} photo${busy > 1 ? "s" : ""}…</span>`}
      </div>

      ${mode === "draw" && html`
        <div className="draw-tools">
          ${[["pen", "✎ Pen"], ["line", "∕ Line"], ["arrow", "→ Arrow"], ["rect", "▭ Box"], ["ellipse", "◯ Circle"], ["highlight", "▮ Marker"]]
            .map(([t, l]) => html`<button key=${t} className=${"tool" + (tool === t ? " tool-on" : "")} aria-pressed=${tool === t} onClick=${() => setTool(t)}>${l}</button>`)}
          <button className="tool color-tool" onClick=${() => setWheelOpen((o) => !o)}><span className="dot" style=${{ background: color }}></span> Colour</button>
          <label className="sizer">Size <input type="range" min="2" max="24" value=${size} onChange=${(e) => setSize(+e.target.value)} /></label>
          <button className="tool" disabled=${!meal.strokes.length} onClick=${() => update((m) => ({ ...m, strokes: m.strokes.slice(0, -1) }))}>↩ Undo</button>
          <button className="tool" disabled=${!meal.strokes.length}
            onClick=${() => {
              const kept = meal.strokes;
              update((m) => ({ ...m, strokes: [] }));
              offerUndo("Cleared " + kept.length + " drawing" + (kept.length === 1 ? "" : "s") + ".", () => update((m) => ({ ...m, strokes: kept })));
            }}>Clear drawings</button>
          ${wheelOpen && html`<div className="wheel-pop"><${ColorWheel} color=${color} onChange=${setColor} /></div>`}
        </div>`}

      ${free && any ? html`
        <${BoardView} meal=${meal} mode=${mode} draw=${{ tool, color, size }} update=${update} onViewPhoto=${onView} onRotate=${onRotate} />`
      : html`
        <${Frag}>
          ${narrow && isFree(meal) && meal.strokes.length > 0 && html`<${BoardView} meal=${meal} mode="view" draw=${{ tool, color, size }} update=${update} onViewPhoto=${onView} onRotate=${onRotate} />`}
          ${things.length > 0 && html`
            <div className="scrap-rows">
              ${things.map((it) => (it.kind === "image"
                ? html`<button key=${it.id} className="scrap-pic" aria-label="This photo, large" onClick=${() => it.src && onView(it.id)}>${it.src ? html`<img src=${it.src} alt="" />` : html`<span className="hint">This photo isn't on this device yet</span>`}</button>`
                : it.kind === "table"
                ? html`<${ScrapTable} key=${it.id} it=${it} patch=${(p) => patchItem(it.id, p)} onTake=${() => takeOff(it, "The table is")} />`
                : html`<div key=${it.id} className="scrap-note" style=${it.color ? { background: it.color } : undefined}>
                    <button className="btn-x" aria-label="Take this note off" onClick=${() => takeOff(it, "The note is")}>✕</button>
                    <${Grow} value=${it.text || ""} placeholder="Write it here…" aria-label="A note" onChange=${(v) => patchItem(it.id, { text: v })} /></div>`))}
            </div>`}
        <//>`}
    </section>`;
}

/* ------------------------------------------------------------------ */
/*  A new meal: every road in, on one sheet                            */
/*  One box takes a link or a name. A link is fetched by My Shelf's    */
/*  door (Kitchen.page, ?ask=recipe in door-function.ts), read by       */
/*  Parser.fromPage and shown to be looked over before it is kept; a   */
/*  page with no tidy recipe in it gives its words to the paste box. A  */
/*  name alone is enough: a meal nobody has made yet is "To try".       */
/* ------------------------------------------------------------------ */
const Kitchen = (() => { try { return (IN_SHELF && window.parent.addonKitchen) || null; } catch { return null; } })();
function linkIn(text) {
  const t = String(text || "").trim();
  const m = /https?:\/\/[^\s<>"']+/i.exec(t) || (/^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\/\S+$/i.exec(t) && ["https://" + t]);
  return m ? m[0].replace(/[).,;]+$/, "") : "";
}
const siteOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
function nameOfLink(url) {
  let s = "";
  try { s = decodeURIComponent(new URL(url).pathname.split("/").filter((x) => /[a-z]{3}/i.test(x)).pop() || "").replace(/\.html?$/i, "").replace(/[-_+]+/g, " ").replace(/\b\d{3,}\b/g, "").replace(/\brecipes?\b/gi, "").replace(/\s+/g, " ").trim(); } catch { /* no name in it */ }
  return s ? capFirst(s) : "A recipe from " + siteOf(url);
}
const toTry = (meal) => !(meal.cookLog || []).length && !meal.rating;
const bare = (meal) => !(meal.ingredients || []).length && !stepsOf(meal.instructions).length && !recipePages(meal).length;

function AddRecipe({ start, onClose, onCreate, onFill, fillName, onWrite, onTry, onBuiltIn, onPhotos }) {
  const [box, setBox] = useState((start && start.url) || "");
  const [step, setStep] = useState(start && start.files ? "photo" : "start");   // start | photo | text | check
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [say, setSay] = useState(null);                 // { words, door, tryIt, open }
  const [busy, setBusy] = useState("");
  const [parsed, setParsed] = useState(null);
  const [metric, setMetric] = useState(true);
  const swap = useRef(new Map());                       // a line as it came and the same with its ml: either way round
  const gone = useRef(false);
  const boxRef = useRef(null);
  const picRef = useRef(null);
  const [pics, setPics] = useState((start && start.files) || []);   // files, for a recipe kept as a photo
  const picUrls = useMemo(() => pics.map((f) => URL.createObjectURL(f)), [pics]);
  useEffect(() => () => picUrls.forEach((u) => URL.revokeObjectURL(u)), [picUrls]);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  useEffect(() => { if (boxRef.current && !(start && start.url)) boxRef.current.focus(); }, [step]);

  const url = linkIn(box);

  /* the photo's words, by Claude: only at this press, since each reading costs a little */
  const read = async (files) => {
    setSay(null); setBusy("Claude is reading it…");
    try {
      const a = await Kitchen.read(files);
      if (gone.current) return;
      if (!(a.ingredients || []).length && !(a.steps || []).length) { setSay({ words: "No recipe could be read off that photo. A straight, sharp picture of the whole page works best. You can keep the photo as it is." }); return; }
      const p = Parser.fromPhoto(a);
      show(box.trim() && !linkIn(box) ? { ...p, name: box.trim() } : p);
    } catch (e) { if (!gone.current) setSay({ words: capFirst(String((e && e.message) || e).replace(/\.$/, "")) + ". You can keep the photo as it is." }); }
    finally { if (!gone.current) setBusy(""); }
  };

  /* What was read, with its cups in ml and its °F in °C beside them, and a tick to do without. */
  const show = (p) => {
    const m = Parser.toMetric ? Parser.toMetric(p) : p;
    swap.current = new Map();
    [["ingredients"], ["steps"]].forEach(([k]) => p[k].forEach((l, i) => { if (m[k][i] !== l) { swap.current.set(l, m[k][i]); swap.current.set(m[k][i], l); } }));
    setMetric(true); setParsed(m); setStep("check"); setSay(null);
  };
  const flip = () => {
    const to = !metric;
    setMetric(to);
    const turn = (l) => { const o = swap.current.get(l); return o !== undefined && (o.length > l.length) === to ? o : l; };
    setParsed((p) => ({ ...p, ingredients: p.ingredients.map(turn), steps: p.steps.map(turn) }));
  };

  const get = async (address) => {
    const site = siteOf(address);
    setLink(address); setSay(null);
    if (!Kitchen) { setSay({ words: "A link is fetched through My Shelf. Open Cooking inside My Shelf for that, or copy the recipe's text and paste it here.", tryIt: true }); return; }
    setBusy("Fetching it from " + site + "…");
    try {
      const j = await Kitchen.page(address);
      if (gone.current) return;
      if (!j.ok) {
        setSay({ words: j.why === "refused" ? site + (j.status === 404 || j.status === 410 ? " says there is no such page (" + j.status + ")." : " doesn't let a helper read its pages (" + j.status + "). Open it, copy the recipe's text and paste it here.") : "It couldn't be fetched: " + j.why + ".", tryIt: true, open: true });
        return;
      }
      const p = Parser.fromPage(j.html, j.url || address);
      if (p.found) { show(p); return; }
      if (!p.text) { setSay({ words: "There was nothing to read on that page.", tryIt: true, open: true }); return; }
      setText(p.text); setStep("text");
      setSay({ words: "That page has no tidy recipe in it, so here are its words. Take away what isn't the recipe, then press Sort it out.", open: true });
    } catch (e) {
      if (!gone.current) setSay({ words: capFirst(String((e && e.message) || e).replace(/\.$/, "")) + ".", door: !!(e && e.door), tryIt: true });
    } finally { if (!gone.current) setBusy(""); }
  };
  useEffect(() => { if (start && start.url) get(start.url); if (start && start.files) read(start.files); }, []);

  const sort = () => {
    const only = linkIn(text);
    if (only && text.trim().split(/\s+/).length === 1) { setBox(only); setStep("start"); get(only); return; }
    const p = Parser.parseRecipe(text);
    if (p) show({ ...p, url: link, site: siteOf(link) });
  };
  const patch = (k, v) => setParsed((p) => ({ ...p, [k]: v }));
  const lines = (v) => v.split("\n");
  const kept = () => ({ ...parsed, ingredients: parsed.ingredients.map((s) => s.trim()).filter(Boolean), steps: parsed.steps.map((s) => s.trim()).filter(Boolean) });

  const word = say && html`
    <div className="rp-warn">
      <span>${say.words}</span>
      ${(say.door || say.open || say.tryIt) && html`
        <span className="rp-ways">
          ${say.door && html`<button className="btn" onClick=${() => Kitchen.door()}>Take me there</button>`}
          ${say.open && html`<a className="btn" href=${link} target="_blank" rel="noopener noreferrer">Open the page ↗</a>`}
          ${say.tryIt && !fillName && html`<button className="btn" onClick=${() => onTry(nameOfLink(link), link)}>☆ Keep the link to try</button>`}
        </span>`}
    </div>`;

  return html`
    <div className="modal-back" onPointerDown=${(e) => { if (e.target === e.currentTarget && step === "start" && !busy) onClose(); }}>
      <div className=${"modal" + (step === "start" ? " modal-sm" : "")} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h3>${step === "check" ? "Is this right?" : step === "text" ? "The recipe's text" : step === "photo" ? "The recipe as a photo" : fillName ? "Fill in “" + fillName + "”" : "A new meal"}</h3>
          <button className="mini-x" aria-label="Close" onClick=${onClose}>✕</button>
        </div>

        ${step === "start" ? html`
          <${Frag}>
            <input ref=${boxRef} className="big-box" value=${box} inputMode="url" enterKeyHint="go" aria-label="A link or a name"
              placeholder=${fillName ? "Paste a recipe's link" : "Paste a link, or type a name"}
              onChange=${(e) => { setBox(e.target.value); setSay(null); }}
              onKeyDown=${(e) => { if (e.key !== "Enter" || busy || !box.trim()) return; if (url) get(url); else if (!fillName) onWrite(box.trim()); }} />
            ${busy ? html`<p className="sub" role="status">${busy}</p>` : word}
            <div className="modal-btns">
              ${url || fillName
                ? html`<button className="btn btn-primary" disabled=${!!busy || !url} onClick=${() => get(url)}>Get the recipe</button>`
                : html`
                  <${Frag}>
                    <button className="btn btn-primary" onClick=${() => onWrite(box.trim())}>✎ Write it down</button>
                    <button className="btn" disabled=${!box.trim()} onClick=${() => onTry(box.trim(), "")}>☆ Just to try some day</button>
                  <//>`}
            </div>
            <div className="ways">
              ${!fillName && html`<button onClick=${() => picRef.current.click()}><i>📷</i><span><b>A photo of it</b><small>A page of a book, a card, a screenshot</small></span></button>`}
              <input ref=${picRef} type="file" accept="image/*" multiple style=${{ display: "none" }}
                onChange=${(e) => { const L = [...e.target.files].filter((x) => x.type.startsWith("image/")); e.target.value = ""; if (!L.length) return; if (url) setBox(""); setPics(L); setSay(null); setStep("photo"); }} />
              <button onClick=${() => { setLink(url); setSay(null); setStep("text"); }}><i>⎘</i><span><b>Paste its text</b><small>Copied off a page or a message</small></span></button>
              ${!fillName && html`<button onClick=${onBuiltIn}><i>🧺</i><span><b>A built-in one</b><small>Fourteen everyday recipes</small></span></button>`}
            </div>
          <//>`
        : step === "photo" ? html`
          <${Frag}>
            <div className="pic-row">${picUrls.map((u) => html`<img key=${u} src=${u} alt="" />`)}</div>
            ${busy ? html`<p className="sub" role="status">${busy}</p>` : word || html`<p className="sub">Keep it as a photo: the meal's page shows it large where the steps would be, and so does cooking.${Kitchen && Kitchen.read ? " Or have it read into words, which go on the shopping list too. A reading costs a little of your Claude money." : ""}</p>`}
            ${!fillName && html`<input ref=${boxRef} className="big-box" value=${box} aria-label="Its name" placeholder="What is it called?"
              onChange=${(e) => setBox(e.target.value)} onKeyDown=${(e) => { if (e.key === "Enter" && box.trim()) onPhotos(box.trim(), pics); }} />`}
            <div className="modal-btns">
              ${!fillName && html`<button className="btn btn-primary" disabled=${!box.trim() || !!busy} onClick=${() => onPhotos(box.trim(), pics)}>Keep the photo</button>`}
              ${Kitchen && Kitchen.read && html`<button className="btn" disabled=${!!busy} onClick=${() => read(pics)}>${fillName ? "Read it again" : "Read it into words"}</button>`}
              <button className="btn" onClick=${() => { if (fillName) { onClose(); return; } setSay(null); setPics([]); setStep("start"); }}>${fillName ? "Close" : "‹ Back"}</button>
            </div>
          <//>`
        : step === "text" ? html`
          <${Frag}>
            ${word || html`<p className="sub">Copy the recipe from the page you're reading, headings and all. It is sorted by its shape, not by understanding it, so you look it over before it is kept.</p>`}
            <textarea ref=${boxRef} className="paste-box" value=${text} placeholder="Paste the recipe here…" aria-label="The recipe's text"
              onChange=${(e) => setText(e.target.value)} />
            <div className="modal-btns">
              <button className="btn btn-primary" disabled=${!text.trim()} onClick=${sort}>Sort it out ›</button>
              <button className="btn" onClick=${() => { setSay(null); setStep("start"); }}>‹ Back</button>
            </div>
          <//>`
        : html`
          <${Frag}>
            <div className="rp-top">
              ${parsed.image && html`<img src=${parsed.image} alt="" referrerPolicy="no-referrer" onError=${(e) => { e.currentTarget.style.display = "none"; }} />`}
              <p className="sub">${parsed.photo ? "Read off your photo. Hold the page beside it: a number read wrong looks as sure as a right one." : parsed.found ? "Read from " + parsed.site + "." : parsed.usedHeadings ? "It found headings for what goes in and what to do, so this should be close." : "There were no headings, so it went line by line: look closely."} Change anything here first, one thing on a line.</p>
            </div>
            ${swap.current.size > 0 && html`
              <div style=${{ marginBottom: 8 }}><${Check} on=${metric} onClick=${flip}>Also in ml, g and °C<//></div>`}
            <div className="rp-grid">
              <label className="rp-name">Name<input value=${parsed.name} onChange=${(e) => patch("name", e.target.value)} /></label>
              <label>Meal
                <select value=${parsed.mealType} onChange=${(e) => patch("mealType", e.target.value)}>
                  ${MEAL_TYPES.map((t) => html`<option key=${t} value=${t}>${t}</option>`)}
                </select>
              </label>
              <label>Cooked in
                <select value=${parsed.device} onChange=${(e) => patch("device", e.target.value)}>
                  ${DEVICES.map((t) => html`<option key=${t} value=${t}>${t}</option>`)}
                </select>
              </label>
              <label>Time
                <span className="unit-wrap">
                  <input type="number" min="1" value=${parsed.prepTime}
                    onChange=${(e) => patch("prepTime", Math.max(1, +e.target.value || 1))} /> min
                </span>
              </label>
              <label>Serves
                <span className="unit-wrap">
                  <input type="number" min="1" max="99" placeholder="–" value=${parsed.servings ?? ""}
                    onChange=${(e) => patch("servings", e.target.value === "" ? null : Math.max(1, +e.target.value || 1))} />
                  ${parsed.makes && html`<span className="hint">Makes ${parsed.makes}</span>`}
                </span>
              </label>
              <label>Oven
                <span className="unit-wrap">
                  <input type="number" placeholder="–" value=${parsed.temp ?? ""}
                    onChange=${(e) => patch("temp", e.target.value === "" ? null : +e.target.value)} /> °C
                  ${parsed.tempFrom === "F" && html`<span className="hint">From °F</span>`}
                  ${parsed.tempFrom === "gas" && html`<span className="hint">From the gas mark</span>`}
                </span>
              </label>
            </div>

            <div className="rp-cols">
              <div>
                <div className="fg-label">Ingredients (${parsed.ingredients.filter((s) => s.trim()).length})</div>
                <textarea className="rp-list" value=${parsed.ingredients.join("\n")} aria-label="Ingredients"
                  onChange=${(e) => patch("ingredients", lines(e.target.value))} />
              </div>
              <div>
                <div className="fg-label">Steps (${parsed.steps.filter((s) => s.trim()).length})</div>
                <textarea className="rp-list" value=${parsed.steps.join("\n")} aria-label="Steps"
                  onChange=${(e) => patch("steps", lines(e.target.value))} />
              </div>
            </div>
            ${(!parsed.ingredients.length || !parsed.steps.length) && html`
              <div className="rp-warn">
                ${!parsed.ingredients.length ? "No ingredients were found. " : ""}${!parsed.steps.length ? "No steps were found. " : ""}
                Move lines between the two boxes, or go back and paste a bit more of the page.
              </div>`}

            <div className="modal-btns">
              ${fillName && html`<button className="btn btn-primary" onClick=${() => onFill(kept())}>Fill in “${fillName}”</button>`}
              <button className=${"btn" + (fillName ? "" : " btn-primary")} onClick=${() => onCreate(kept(), pics)}>${fillName ? "A new meal instead" : "Keep it"}</button>
              <button className="btn" onClick=${() => { setParsed(null); setStep(pics.length ? "photo" : text ? "text" : "start"); }}>‹ Back</button>
            </div>
          <//>`}
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  Temps & times                                                      */
/* ------------------------------------------------------------------ */
const cell = (v) => (v ? (v[0] ? v[0] + " °C · " + v[1] : v[1]) : "–");
const HEATS = [["oven", "Oven"], ["air", "Air fryer"], ["pan", "Pan"]];
/* ------------------------------------------------------------------ */
/*  Temps & times                                                      */
/*  A search that stays in sight, the kinds of food as chips, and on a */
/*  phone one way of cooking at a time (cookHeat), so nothing slides   */
/*  sideways. A press on a row offers to put it on a meal, where it    */
/*  joins one table of the scrapbook.                                   */
/* ------------------------------------------------------------------ */
function TempsTab({ meals, narrow, onInsert, customTemps, setCustomTemps, offerUndo }) {
  const [q, setQ] = useState("");
  const [only, setOnly] = useState("");
  const [heat, setHeatState] = useState(() => { try { return localStorage.getItem("cookHeat") || "oven"; } catch { return "oven"; } });
  const setHeat = (v) => { setHeatState(v); try { localStorage.setItem("cookHeat", v); } catch { /* private window */ } };
  const [open, setOpen] = useState("");                 // the food of the row pressed
  const [draft, setDraft] = useState(null);             // a row of your own being written
  const needle = q.trim().toLowerCase();
  const fits = (food) => !needle || food.toLowerCase().includes(needle);
  const own = customTemps.map((r) => ({ id: r.id, food: r.food || "", oven: r.oven ? [null, r.oven] : null, air: r.air ? [null, r.air] : null, pan: r.pan ? [null, r.pan] : null, raw: r }));
  const groups = [{ group: "Your own", rows: own }, ...COOK_TEMPS]
    .filter((g) => !only || g.group === only)
    .map((g) => ({ ...g, rows: g.rows.filter((r) => fits(r.food)) })).filter((g) => g.rows.length);
  const safe = DONENESS.filter((d) => fits(d.food) && (!only || only === SAFE));
  const byName = [...meals].sort((a, b) => a.name.localeCompare(b.name));
  const cols = narrow ? HEATS.filter(([h]) => h === heat) : HEATS;

  const put = (r) => html`
    <tr className="tt-put"><td colSpan=${cols.length + 1}>
      <span className="put-line">
        ${r.raw && html`<button className="btn" onClick=${() => setDraft({ ...r.raw })}>✎ Edit</button>
          <button className="btn" onClick=${() => { const kept = r.raw; setOpen(""); setCustomTemps(customTemps.filter((x) => x.id !== kept.id)); offerUndo("“" + kept.food + "” taken off.", () => setCustomTemps((now) => [...now, kept])); }}>Take it off</button>`}
        ${meals.length > 0 && html`<select value="" aria-label="Put this row on a meal" onChange=${(e) => { if (!e.target.value) return; onInsert(e.target.value, { title: "Times & temps", headers: ["Food", "Oven", "Air fryer", "Pan"], rows: [[r.food, cell(r.oven), cell(r.air), cell(r.pan)]] }); setOpen(""); }}>
          <option value="">Put this row on a meal…</option>
          ${byName.map((m) => html`<option key=${m.id} value=${m.id}>${m.name}</option>`)}
        </select>`}
      </span></td></tr>`;

  return html`
    <div>
      <h3 className="sec-h">Temps & times</h3>
      <div className="temp-top">
        <input className="find" type="search" value=${q} placeholder="Find a food…" aria-label="Find a food" onChange=${(e) => setQ(e.target.value)} />
        ${narrow && html`
          <div className="mode-seg" role="group" aria-label="How it is cooked">
            ${HEATS.map(([h, l]) => html`<button key=${h} className=${heat === h ? "seg-on" : ""} aria-pressed=${heat === h} onClick=${() => setHeat(h)}>${l}</button>`)}
          </div>`}
      </div>
      <div className="fgroup temp-kinds scrollx">
        <${Chip} active=${!only} onClick=${() => setOnly("")}>All<//>
        ${COOK_TEMPS.map((g) => html`<${Chip} key=${g.group} active=${only === g.group} onClick=${() => setOnly(only === g.group ? "" : g.group)}>${g.group}<//>`)}
        <${Chip} active=${only === SAFE} onClick=${() => setOnly(only === SAFE ? "" : SAFE)}>${SAFE}<//>
      </div>
      <p className="sub">For a hot oven or air fryer and a piece of middling size. With a fan, about 20 °C less. Press a row to put it on a meal.</p>

      ${groups.map((g) => html`
        <div key=${g.group} className="panel temp-panel">
          <table className="temp-table temp-even">
            <thead><tr><th>${g.group}</th>${cols.map(([h, l]) => html`<th key=${h}>${l}</th>`)}</tr></thead>
            <tbody>
              ${g.rows.map((r) => { const key = r.id || r.food; return html`
                <${Frag} key=${key}>
                  <tr className=${"tt-row" + (open === key ? " tt-open" : "")} onClick=${() => setOpen(open === key ? "" : key)}>
                    <td className="tt-food"><button aria-expanded=${open === key}>${r.food}</button></td>
                    ${cols.map(([h]) => html`<td key=${h}>${cell(r[h])}</td>`)}
                  </tr>
                  ${open === key && put(r)}
                <//>`; })}
            </tbody>
          </table>
        </div>`)}

      ${safe.length > 0 && html`
        <div className="panel temp-panel">
          <table className="temp-table temp-even">
            <thead><tr><th>${SAFE}</th><th>In the middle</th>${!narrow && html`<th></th>`}</tr></thead>
            <tbody>
              ${safe.map((d) => html`<tr key=${d.food}><td className="tt-food">${d.food}${narrow && html`<small>${capFirst(d.note)}</small>`}</td><td><b>${d.temp}</b></td>${!narrow && html`<td className="tt-note">${capFirst(d.note)}</td>`}</tr>`)}
            </tbody>
          </table>
        </div>`}
      ${!groups.length && !safe.length && html`<p className="sub">Nothing is called “${q}”.</p>`}

      ${draft ? html`
        <div className="panel temp-own">
          <h3>${draft.id ? "Your own row" : "A row of your own"}</h3>
          <div className="rp-grid">
            ${[["food", "Food", "Sweet potatoes"], ["oven", "Oven", "200 °C · 35 min"], ["air", "Air fryer", "190 °C · 20 min"], ["pan", "Pan", "10 min"]].map(([f, l, hint]) => html`
              <label key=${f}>${l}<input value=${draft[f] || ""} placeholder=${hint} autoFocus=${f === "food"} onChange=${(e) => setDraft({ ...draft, [f]: e.target.value })} /></label>`)}
          </div>
          <div className="modal-btns" style=${{ marginTop: 0 }}>
            <button className="btn btn-primary" disabled=${!(draft.food || "").trim()} onClick=${() => {
              const row = { food: draft.food.trim(), oven: (draft.oven || "").trim(), air: (draft.air || "").trim(), pan: (draft.pan || "").trim(), id: draft.id || uid() };
              setCustomTemps(draft.id ? customTemps.map((x) => (x.id === draft.id ? row : x)) : [...customTemps, row]); setDraft(null); setOpen("");
            }}>Keep it</button>
            <button className="btn" onClick=${() => setDraft(null)}>Cancel</button>
          </div>
        </div>`
      : html`<button className="btn" onClick=${() => setDraft({})}>＋ A row of your own</button>`}
    </div>`;
}
const SAFE = "Cooked through";

/* ------------------------------------------------------------------ */
/*  What can I cook?                                                   */
/* ------------------------------------------------------------------ */
/* Which aisle an ingredient belongs to, worked out from the pantry catalogue.
   Anything unrecognised goes to the bottom under "Other". */
function aisleOf(name) {
  /* The very name first, then the name without its sort, then the longest pantry name standing in it as
     whole words: letters alone once put "unsalted butter" with the salt. */
  for (const key of [Parser.ingredientKey(name) || name, looseOf(name)]) {
    const keys = matchKeys(key).filter((k) => k && k.length >= 3);
    for (const g of PANTRY_GROUPS) for (const item of g.items) if (keys.includes(item)) return g.group;
  }
  const keys = matchKeys(looseOf(name)).filter((k) => k && k.length >= 3);
  let best = null;
  for (const g of PANTRY_GROUPS) {
    for (const item of g.items) {
      for (const k of keys) {
        const len = containsWords(k, item) ? item.length : containsWords(item, k) ? 1 : 0;
        if (len && (!best || len > best.len)) best = { len, group: g.group };
      }
    }
  }
  if (best) return best.group;
  return "Other";
}

/* Local yyyy-mm-dd. Deliberately not toISOString, which converts to UTC and can
   put an evening meal on the wrong day. */
const dayKey = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") +
  "-" + String(d.getDate()).padStart(2, "0");
function weekStart(offsetWeeks) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7;                 // Monday = 0
  d.setDate(d.getDate() - dow + offsetWeeks * 7);
  return d;
}

/* ------------------------------------------------------------------ */
/*  What a day of the plan holds: meals by their id, and plain words   */
/*  ("=Leftovers", "=Out"), which need no recipe and buy nothing.       */
/* ------------------------------------------------------------------ */
const isWords = (x) => String(x).charAt(0) === "=";
const planned = (plan, key, byId) => (plan[key] || []).map((x, i) => (isWords(x) ? { i, words: x.slice(1) } : { i, id: x, meal: byId.get(x) })).filter((x) => x.words || x.meal);
const DAY_WORDS = ["Leftovers", "Out", "From the freezer", "Something quick"];

/* Which meal for a day: big rows, one box to find by, and what is typed can stand as it is. */
function DaySheet({ day, meals, onPick, onClose }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const L = [...meals].filter((m) => !needle || (m.name + " " + (m.ingredients || []).join(" ")).toLowerCase().includes(needle))
    .sort((a, b) => (needle ? (b.name.toLowerCase().includes(needle) ? 1 : 0) - (a.name.toLowerCase().includes(needle) ? 1 : 0) : 0) || (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || a.name.localeCompare(b.name));
  const exact = meals.find((m) => m.name.toLowerCase() === needle);
  return html`
    <div className="modal-back sheet-back" onPointerDown=${(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal modal-sm sheet" role="dialog" aria-modal="true">
        <div className="modal-head"><h3>${day.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</h3><button className="mini-x" aria-label="Close" onClick=${onClose}>✕</button></div>
        <input className="big-box" value=${q} placeholder="Find a meal, or type your own words" aria-label="Find a meal, or type your own words"
          onChange=${(e) => setQ(e.target.value)} onKeyDown=${(e) => { if (e.key === "Enter" && needle) onPick(exact ? exact.id : L.length === 1 ? L[0].id : "=" + q.trim()); }} />
        <div className="pick-words">
          ${(needle && !exact ? [q.trim()] : needle ? [] : DAY_WORDS).map((w) => html`<${Chip} key=${w} onClick=${() => onPick("=" + w)}>${needle ? "＋ “" + w + "”" : w}<//>`)}
        </div>
        <div className="ways picks">
          ${L.map((m) => html`
            <button key=${m.id} onClick=${() => onPick(m.id)}>
              <span className="mrow-img pick-img"><${MealPic} meal=${m} /></span>
              <span><b>${m.name}</b><small>${bare(m) ? "Only a name so far" : m.prepTime + " min · " + cookedSummary({ ...m, link: "" })}</small></span></button>`)}
        </div>
      </div>
    </div>`;
}

function WeekPlan({ meals, plan, setPlan, onOpen, onSendToShopping, inShopping, offerUndo }) {
  const [week, setWeek] = useState(0);
  const [adding, setAdding] = useState(null);       // the day being added to
  const start = weekStart(week);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d; });
  const today = dayKey(new Date());
  const byId = new Map(meals.map((m) => [m.id, m]));
  const short = (d) => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const ids = [...new Set(days.flatMap((d) => planned(plan, dayKey(d), byId).filter((x) => x.meal).map((x) => x.id)))];
  const toBuy = ids.filter((id) => !inShopping.includes(id));
  const any = days.some((d) => (plan[dayKey(d)] || []).length);

  const add = (key, x) => { setPlan((p) => ({ ...p, [key]: [...(p[key] || []), x] })); setAdding(null); };
  const remove = (key, i, name) => {
    const was = plan[key];
    setPlan((p) => ({ ...p, [key]: (p[key] || []).filter((_, j) => j !== i) }));
    offerUndo("“" + name + "” taken off.", () => setPlan((p) => ({ ...p, [key]: was })));
  };
  const clear = () => {
    const was = Object.fromEntries(days.map((d) => [dayKey(d), plan[dayKey(d)]]).filter(([, v]) => v));
    setPlan((p) => { const next = { ...p }; days.forEach((d) => delete next[dayKey(d)]); return next; });
    offerUndo("The week is empty.", () => setPlan((p) => ({ ...p, ...was })));
  };

  return html`
    <div>
      <div className="shop-top">
        <h3 className="sec-h">${week === 0 ? "This week" : week === 1 ? "Next week" : week === -1 ? "Last week" : "The week of " + short(start)} <span className="count">${short(start)} – ${short(days[6])}</span></h3>
        <button className="btn" onClick=${() => setWeek((w) => w - 1)} aria-label="The week before">‹</button>
        ${week !== 0 && html`<button className="btn" onClick=${() => setWeek(0)}>This week</button>`}
        <button className="btn" onClick=${() => setWeek((w) => w + 1)} aria-label="The week after">›</button>
      </div>
      <div className="wk">
        ${days.map((d) => {
          const key = dayKey(d);
          return html`
            <section key=${key} className=${"wk-day" + (key === today ? " wk-today" : key < today ? " wk-past" : "")} aria-label=${d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}>
              <div className="wk-date"><b>${d.toLocaleDateString(undefined, { weekday: "short" })}</b><span>${d.getDate()}</span></div>
              <div className="wk-in">
                ${planned(plan, key, byId).map((x) => html`
                  <div key=${x.i} className=${"wk-meal" + (x.words ? " wk-words" : "")}>
                    ${x.words ? html`<span>${x.words}</span>` : html`<button onClick=${() => onOpen(x.id)}>${x.meal.name}</button>`}
                    <button className="btn-x" aria-label=${"Take off " + (x.words || x.meal.name)} onClick=${() => remove(key, x.i, x.words || x.meal.name)}>✕</button>
                  </div>`)}
                <button className="wk-add" onClick=${() => setAdding(d)}>＋ Add</button>
              </div>
            </section>`;
        })}
      </div>
      <div className="put-line" style=${{ marginTop: 14 }}>
        ${ids.length > 0 && html`<button className="btn btn-primary" disabled=${!toBuy.length} onClick=${() => onSendToShopping(ids)}>${toBuy.length ? "🛒 Put this week on the shopping list" : "✓ All of it is on the shopping list"}</button>`}
        ${any && html`<button className="btn btn-ghost" onClick=${clear}>Empty this week</button>`}
      </div>
      ${adding && html`<${DaySheet} day=${adding} meals=${meals} onClose=${() => setAdding(null)} onPick=${(x) => add(dayKey(adding), x)} />`}
    </div>`;
}

/* one and many are the same thing to buy */
function oneOf(key) {
  return key.replace(/([a-z]+)$/, (w) =>
    /(?:ss|us|is)$/.test(w) || w.length < 4 ? w
    : /ies$/.test(w) ? w.slice(0, -3) + "y"
    : /(?:oes|ches|shes|xes)$/.test(w) ? w.slice(0, -2)
    : /ves$/.test(w) && /^(?:loa|lea|hal|kni|cal)/.test(w) ? w.slice(0, -3) + "f"
    : /s$/.test(w) ? w.slice(0, -1) : w);
}
const mealIngKeys = (m) => (m.ingredients || []).map((raw) => oneOf(normalize(Parser.ingredientKey(raw) || raw))).filter(Boolean);
const haveOf = (pantry) => {
  const s = new Set();
  for (const k of Object.keys(pantry.have || {})) if (pantry.have[k]) matchKeys(k).forEach((x) => s.add(x));
  return s;
};

/* The pantry's own word for a line of a recipe: "750 g baby potatoes" is its "potato". A word of your own when it has
   none, so that what is bought can be ticked there all the same. */
function pantryWord(raw, pantry) {
  const words = [...(pantry.custom || []), ...PANTRY_GROUPS.flatMap((g) => g.items)];
  for (const key of [normalize(Parser.ingredientKey(raw) || raw), looseOf(raw)]) {
    const keys = new Set(matchKeys(key));
    const hit = words.find((w) => keys.has(normalize(w)) || keys.has(oneOf(normalize(w))));
    if (hit) return hit;
  }
  const loose = looseOf(raw), k = matchKeys(loose);
  const best = words.filter((w) => k.some((x) => containsWords(x, oneOf(normalize(w))) || containsWords(x, normalize(w)))).sort((a, b) => b.length - a.length)[0];
  return best || oneOf(normalize(Parser.ingredientKey(raw) || raw));
}
const listed = (pantry, word) => PANTRY_GROUPS.some((g) => g.items.includes(word)) || (pantry.custom || []).includes(word);
/* ticks or unticks one word; bought carries the moment, for what goes off (see usedUp) */
function pantrySet(pantry, word, on, bought) {
  const have = { ...pantry.have };
  if (on) have[word] = bought ? Date.now() : true;
  else for (const k of Object.keys(have)) if (k === word || oneOf(normalize(k)) === oneOf(normalize(word))) have[k] = false;
  return { ...pantry, have, custom: on && !listed(pantry, word) ? [...(pantry.custom || []), word] : pantry.custom || [] };
}
/* What was bought fresh for a meal is taken as used up once the meal is made. Without it last week's chicken would
   stand in the pantry for ever, and the next list would leave it off. Only what a tick in the shop put there. */
const FRESH = new Set(["Vegetables", "Fruit", "Meat & fish"]);
function usedUp(meal, pantry) {
  const out = [];
  for (const raw of meal.ingredients || []) {
    if (isHead(raw)) continue;
    const w = pantryWord(raw, pantry);
    if (typeof pantry.have[w] === "number" && FRESH.has(aisleOf(raw)) && !out.includes(w)) out.push(w);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  The shopping list                                                  */
/*  buyList makes it: one line for each thing, from the meals chosen    */
/*  and what was added by hand, less what the pantry has, its amounts   */
/*  added up (Parser.addUp). A tick means it is in the basket: the line */
/*  sinks under "Got it" and the pantry has it from then on.            */
/* ------------------------------------------------------------------ */
function buyList(meals, pantry, shopping) {
  const have = haveOf(pantry), ticked = shopping.ticked || {}, byKey = new Map();
  const add = (raw, meal) => {
    const said = normalize(Parser.ingredientKey(raw) || raw), key = oneOf(said);
    if (!key) return;
    if (meal && !ticked[key] && (pantryHas(have, raw) || isStaple(said) || isStaple(looseOf(raw)))) return;
    const hit = byKey.get(key) || { key, lines: [], forMeals: [], aisle: aisleOf(raw), word: pantryWord(raw, pantry), hand: [] };
    hit.lines.push(raw);
    if (meal) { if (!hit.forMeals.includes(meal.name)) hit.forMeals.push(meal.name); } else hit.hand.push(raw);
    byKey.set(key, hit);
  };
  for (const id of shopping.mealIds || []) {
    const meal = meals.find((m) => m.id === id);
    if (meal) for (const raw of meal.ingredients || []) if (raw.trim() && !isHead(raw)) add(raw, meal);
  }
  for (const x of shopping.extra || []) add(x, null);
  const order = PANTRY_GROUPS.map((g) => g.group).concat("Other");
  return [...byKey.values()].map((i) => {
    const names = i.lines.map(Parser.thingOf || capFirst).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
    const sum = Parser.addUp ? Parser.addUp(i.lines) : { say: "", parts: "" };
    /* of several ways to say it the shortest, and the plural where there is more than one of it */
    return { ...i, name: (i.lines.length > 1 && names.find((n) => /s$/.test(n))) || names[0],
      amount: sum.say, parts: sum.parts, got: !!ticked[i.key] };
  }).sort((a, b) => order.indexOf(a.aisle) - order.indexOf(b.aisle) || a.name.localeCompare(b.name));
}

/* ------------------------------------------------------------------ */
/*  This week's offers (see offers.js)                                 */
/*  useOffers holds the week's file: from this device's own storage at  */
/*  once, off the net when a new week has begun or six hours have gone  */
/*  by. offMin is the smallest discount worth showing, WATCHED is The   */
/*  usual and whatever was added to it, and only an offer that began    */
/*  this week is news.                                                  */
/* ------------------------------------------------------------------ */
function useOffers() {
  const [file, setFile] = useState(null);
  const [today, setToday] = useState(() => Offers.day(new Date()));
  useEffect(() => {
    let off = false;
    const look = async () => {
      setToday(Offers.day(new Date()));
      let kept = null;
      try { kept = await idb.get("meta", "offers"); } catch { /* none kept */ }
      if (off) return;
      if (kept && Offers.good(kept.file)) setFile((f) => (f && f.week === kept.file.week && JSON.stringify(f.shops) === JSON.stringify(kept.file.shops) ? f : kept.file));
      const b = kept && Offers.good(kept.file) && Offers.book(kept.file);
      if (kept && Date.now() - kept.at < (b && !b.old ? 6 : 1) * 3600000) return;
      try {
        const f = await Offers.fetchFile();
        await idb.put("meta", { file: f, at: Date.now() }, "offers");
        if (!off) setFile(f);
      } catch { /* no connection, or no file yet: what is kept stands */ }
    };
    look();
    const again = () => { if (!document.hidden) look(); };
    document.addEventListener("visibilitychange", again);
    return () => { off = true; document.removeEventListener("visibilitychange", again); };
  }, []);
  return useMemo(() => (file ? Offers.book(file, today) : null), [file, today]);
}
/* a thing's word for the shops: the pantry's own where they have one for it, and else as it was typed, a Latvian word with its letters */
const offerWord = (raw, pantry) => {
  const said = String(raw).replace(/^[\d.,/\s]+(?:(?:kg|g|ml|l|gab)\b\.?)?\s*/i, "").trim().toLowerCase();
  if (/[^\x00-\x7f]/.test(said)) return said;
  const w = pantryWord(raw, pantry);
  return Offers.words.includes(w) ? w : said || w;
};
const watchedOf = (shopping) => {
  const seen = new Set();
  return [...(shopping.usual || []), ...(shopping.watch || [])].filter((w) => { const k = oneOf(normalize(Parser.ingredientKey(w) || w)); return k && !seen.has(k) && seen.add(k); });
};
/* what of the watched began to be cheap this week: the best offer of each, the deepest cut first */
const watchNews = (offers, shopping, pantry) => (offers ? watchedOf(shopping).map((w) => ({ w, o: offers.news(offerWord(w, pantry), shopping.offMin)[0] })).filter((x) => x.o).sort((a, b) => b.o.d - a.o.d) : []);
const Cut = ({ o }) => html`<b>${o.shop}${o.d ? " −" + o.d + "%" : ""}</b>${o.card && html`<span title=${"With the " + (o.s === "M" ? "Paldies" : "Mans Rimi") + " card"} aria-label="with the shop's card"> 💳</span>`}`;
const Price = ({ o }) => html`${Offers.euro(o.p)}${o.w ? html` <s>${Offers.euro(o.w)}</s>` : ""}`;
const offTail = (o) => [o.u, o.till && "till " + Offers.date(o.till), o.big && "in the bigger shops"].filter(Boolean).join(" · ");
function OffRow({ o, small, onAdd, added }) {
  return html`
    <div className="off-row">
      <span className="off-what"><b>${o.n}</b>${small && html`<small>${small}</small>`}</span>
      <span className="off-price"><${Cut} o=${o} /> · <${Price} o=${o} />${offTail(o) && html`<small>${offTail(o)}</small>`}</span>
      <button className="btn" disabled=${added} onClick=${onAdd}>${added ? "✓ On the list" : "＋ To the list"}</button>
    </div>`;
}
function OffFrom({ shopping, setShopping }) {
  return html`<div className="off-from"><span>Show offers from</span>${Offers.STEPS.map((n) => html`<${Chip} key=${n} active=${(shopping.offMin || Offers.MIN) === n} onClick=${() => setShopping((s) => ({ ...s, offMin: n }))}>${n}%<//>`)}</div>`;
}
/* the watch list at the top of Shopping, and its own sheet */
function WatchPanel({ offers, shopping, setShopping, pantry, addAll, onList }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const news = useMemo(() => watchNews(offers, shopping, pantry), [offers, shopping, pantry]);
  const all = watchedOf(shopping), usual = shopping.usual || [], own = shopping.watch || [];
  if (!offers) return null;
  const add = () => { const W = draft.split(/[,\n]/).map((x) => capFirst(x.trim())).filter(Boolean); setDraft(""); setShopping((s) => ({ ...s, watch: [...new Set([...(s.watch || []), ...W])] })); };
  return html`
    <section className="panel off-pan">
      <div className="shop-top"><h4>🏷 ${news.length ? "New this week, of what you watch" : "Offers on what you watch"}</h4>
        <button className="btn" onClick=${() => setOpen(true)}>✎ What I watch${all.length ? " (" + all.length + ")" : ""}</button></div>
      ${offers.old ? html`<p className="sub">The offers here are of last week, and are not shown. The new ones are not in yet.</p>`
        : !all.length ? html`<p className="sub">Say what you like to buy cheaply, coffee or salmon, and you hear of it the week it is on offer at Maxima or Rimi.</p>`
        : !news.length ? html`<p className="sub">Nothing you watch went on offer this week, at ${shopping.offMin || Offers.MIN}% or more.</p>`
        : html`<div className="off-rows">${news.map(({ w, o }) => html`<${OffRow} key=${w} o=${o} small=${capFirst(w)} added=${onList(w)} onAdd=${() => addAll([w])} />`)}</div>`}
      ${open && html`
        <div className="modal-back" onPointerDown=${(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="modal modal-sm" role="dialog" aria-modal="true">
            <div className="modal-head"><h3>What I watch</h3><button className="mini-x" aria-label="Close" onClick=${() => setOpen(false)}>✕</button></div>
            <p className="sub">When one of these goes on offer, it stands here and on Cooking's door on Today. English or Latvian, as you like.</p>
            <div className="shop-add">
              <input value=${draft} placeholder="Coffee, salmon, biezpiens…" aria-label="Something to watch" autoFocus onChange=${(e) => setDraft(e.target.value)}
                onKeyDown=${(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
              <button className="btn btn-primary" disabled=${!draft.trim()} onClick=${add}>Add</button>
            </div>
            <div className="ing-chips">${own.map((u) => html`<span key=${u} className="ing-chip">${u}<button aria-label=${"Stop watching " + u} onClick=${() => setShopping((s) => ({ ...s, watch: (s.watch || []).filter((x) => x !== u) }))}>✕</button></span>`)}</div>
            ${usual.length > 0 && html`<p className="sub">Watched too, from <b>The usual</b>: ${usual.join(", ")}.</p>`}
            <${OffFrom} shopping=${shopping} setShopping=${setShopping} />
            <div className="modal-btns"><button className="btn btn-primary" onClick=${() => setOpen(false)}>Done</button></div>
          </div>
        </div>`}
    </section>`;
}

/* words put on the shopping list: one that is there already is not put twice, one ticked off is wanted again */
const listKey = (w) => oneOf(normalize(Parser.ingredientKey(w) || w));
const addToList = (setShopping, words) => setShopping((s) => {
  const now = new Set((s.extra || []).map(listKey)), t = { ...(s.ticked || {}) };
  const fresh = words.filter((w) => { const k = listKey(w); if (t[k]) delete t[k]; return !now.has(k); });
  return { ...s, ticked: t, extra: [...(s.extra || []), ...fresh] };
});

/* ------------------------------------------------------------------ */
/*  This week's offers, a page of its own                              */
/*  Only food your kitchen names: what is in your meals, what your     */
/*  pantry has ticked, The usual and what you watch. By aisle, in the  */
/*  shopping list's own order, six to an aisle until more are asked    */
/*  for. about is one word come here from the list's "+3 more".        */
/* ------------------------------------------------------------------ */
function offerWords(meals, pantry, shopping) {
  const out = new Map(), put = (raw) => { const w = offerWord(raw, pantry); if (w && !isStaple(normalize(w)) && !out.has(w)) out.set(w, aisleOf(raw)); };
  for (const m of meals) for (const raw of m.ingredients || []) if (raw.trim() && !isHead(raw)) put(raw);
  for (const w of Object.keys(pantry.have || {})) if (pantry.have[w]) put(w);
  watchedOf(shopping).forEach(put);
  (shopping.extra || []).forEach(put);
  return out;
}
function OffersPage({ offers, meals, pantry, shopping, setShopping, about, setAbout }) {
  const [shop, setShop] = useState("");
  const [wide, setWide] = useState({});
  const groups = useMemo(() => {
    if (!offers) return [];
    const by = new Map(), words = about ? new Map([[about, aisleOf(about)]]) : offerWords(meals, pantry, shopping), seen = new Set();
    for (const [w, aisle] of words) for (const o of offers.of(w, shopping.offMin)) {
      if (shop && o.s !== shop || seen.has(o.id)) continue;
      seen.add(o.id);
      by.set(aisle, [...(by.get(aisle) || []), { w, o }]);
    }
    return PANTRY_GROUPS.map((g) => g.group).concat("Other").filter((a) => by.has(a)).map((a) => [a, by.get(a).sort((x, y) => y.o.d - x.o.d || x.o.p - y.o.p)]);
  }, [offers, meals, pantry, shopping, shop, about]);
  const n = groups.reduce((t, g) => t + g[1].length, 0), on = useMemo(() => new Set((shopping.extra || []).map(listKey)), [shopping]);
  if (!offers) return html`<div><h3 className="sec-h">🏷 This week's offers</h3><p className="sub">Nothing is here yet. It is read from Maxima and Rimi every Tuesday, and needs a connection the first time.</p></div>`;
  const read = ["M", "R"].filter((s) => offers.live[s]).map((s) => (s === "M" ? "Maxima" : "Rimi") + " " + Offers.date(offers.read[s])).join(", ");
  return html`
    <div>
      <h3 className="sec-h">🏷 ${about ? capFirst(about) + ", on offer" : "This week's offers"}</h3>
      <p className="sub">${offers.old ? "These two shops' new offers are not in yet, and last week's are not shown." : n + (n === 1 ? " offer" : " offers") + (about ? "" : " on what your kitchen names") + ", till " + Offers.date(offers.end) + ". Read: " + read + "."} 💳 needs the shop's card.
        ${about && html` <button className="btn-link" onClick=${() => setAbout("")}>All offers ›</button>`}</p>
      <div className="fgroup" style=${{ marginBottom: 10 }}>
        ${[["", "Both shops"], ["M", "Maxima"], ["R", "Rimi"]].map(([s, t]) => html`<${Chip} key=${s} active=${shop === s} onClick=${() => setShop(s)}>${t}<//>`)}
      </div>
      <${OffFrom} shopping=${shopping} setShopping=${setShopping} />
      <div style=${{ marginTop: 12 }}>
        ${groups.map(([a, L]) => html`
          <section key=${a} className="panel off-sec"><h4>${a} (${L.length})</h4>
            <div className="off-rows">${(wide[a] || about ? L : L.slice(0, 6)).map(({ w, o }) => html`<${OffRow} key=${o.id} o=${o} small=${about ? "" : "For your " + w} added=${on.has(listKey(w))} onAdd=${() => addToList(setShopping, [capFirst(w)])} />`)}</div>
            ${L.length > 6 && !wide[a] && !about && html`<div className="off-more"><button className="btn" onClick=${() => setWide((v) => ({ ...v, [a]: true }))}>${L.length - 6} more here</button></div>`}
          </section>`)}
        ${!n && !offers.old && html`<p className="sub">Nothing at ${shopping.offMin || Offers.MIN}% or more. A smaller number above shows more.</p>`}
      </div>
    </div>`;
}

function ShoppingList({ meals, pantry, setPantry, shopping, setShopping, weekIds, onPantry, onOpen, offerUndo, offers, onOffers }) {
  const [extra, setExtra] = useState("");
  const [usualOpen, setUsualOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const list = useMemo(() => buyList(meals, pantry, shopping), [meals, pantry, shopping]);
  const left = list.filter((i) => !i.got), got = list.filter((i) => i.got);
  const usual = shopping.usual || [];
  const chosen = (shopping.mealIds || []).map((id) => meals.find((m) => m.id === id)).filter(Boolean);
  const more = meals.filter((m) => (m.ingredients || []).length && !(shopping.mealIds || []).includes(m.id)).sort((a, b) => a.name.localeCompare(b.name));
  const weekMore = weekIds.filter((id) => !(shopping.mealIds || []).includes(id));

  const toggle = (i) => {
    const on = !i.got;
    setShopping((s) => { const t = { ...(s.ticked || {}) }; if (on) t[i.key] = true; else delete t[i.key]; return { ...s, ticked: t }; });
    /* into the pantry, when it is something to eat: from a meal, or a word the pantry knows */
    if (i.forMeals.length || listed(pantry, i.word)) setPantry((p) => pantrySet(p, i.word, on, true));
  };
  const addAll = (words) => addToList(setShopping, words);
  const addExtra = () => {
    const parts = extra.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    if (parts.length) addAll(parts);
    setExtra("");
  };
  const dropHand = (i) => {
    const kept = i.hand;
    setShopping((s) => ({ ...s, extra: (s.extra || []).filter((x) => !kept.includes(x)) }));
    offerUndo("“" + i.name + "” taken off.", () => setShopping((s) => ({ ...s, extra: [...(s.extra || []), ...kept] })));
  };
  /* home again: what was got leaves the list, and so does a meal with nothing left to buy for it */
  const done = () => {
    const was = shopping, keys = new Set(got.map((i) => i.key));
    const open = new Set(left.flatMap((i) => i.forMeals));
    setShopping((s) => ({ ...s, ticked: {}, extra: (s.extra || []).filter((x) => !keys.has(oneOf(normalize(Parser.ingredientKey(x) || x)))), mealIds: (s.mealIds || []).filter((id) => { const m = meals.find((y) => y.id === id); return m && open.has(m.name); }) }));
    offerUndo(left.length ? "What you got is off the list." : "The list is empty.", () => setShopping(was));
  };
  const asText = () => {
    const by = new Map();
    left.forEach((i) => by.set(i.aisle, [...(by.get(i.aisle) || []), i.name + (i.amount ? " " + i.amount : "")]));
    return [...by].map(([a, L]) => a + "\n" + L.map((x) => "- " + x).join("\n")).join("\n\n");
  };
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(asText()); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* not allowed here */ } };

  /* the better shop's offer under a thing to buy, in the shop's own words, then the other shop's price */
  const offOf = (i) => (offers && !i.got ? offers.best(offerWord(i.lines[0], pantry), shopping.offMin) : []);
  const perShop = { M: 0, R: 0 };
  if (offers) left.forEach((i) => offOf(i).forEach((o) => { perShop[o.s]++; }));
  const offLine = (i) => {
    const B = offOf(i), more = B.length ? offers.of(offerWord(i.lines[0], pantry), shopping.offMin).length - B.length : 0;
    return B.length > 0 && html`<div className="buy-off">🏷 <${Cut} o=${B[0]} /> · <${Price} o=${B[0]} /> · <span className="off-n">${B[0].n}</span>${B[1] && html` · also ${B[1].shop} ${Offers.euro(B[1].p)}${B[1].card ? " 💳" : ""}`}${more > 0 && html` · <button className="btn-link" onClick=${() => onOffers(offerWord(i.lines[0], pantry))}>+${more} more</button>`}</div>`;
  };
  const row = (i) => html`
    <div key=${i.key} className=${"buy" + (i.got ? " buy-got" : "") + (offOf(i).length ? " buy-has" : "")}>
      <button className="buy-tick" role="checkbox" aria-checked=${i.got} onClick=${() => toggle(i)}>
        <span className="buy-box">${i.got ? "✓" : ""}</span>
        <span className="buy-txt"><b>${i.name}</b>${i.amount && html` <span className="buy-amt">${i.amount}${i.parts && html` <small>(${i.parts})</small>`}</span>`}
          ${i.forMeals.length > 0 && html`<small className="buy-for">${i.forMeals.join(", ")}</small>`}</span>
      </button>
      ${i.hand.length > 0 && !i.got && html`<button className="btn-x" aria-label=${"Take off " + i.name} onClick=${() => dropHand(i)}>✕</button>`}
      ${offLine(i)}
    </div>`;
  const aisles = [];
  left.forEach((i) => { const a = aisles.find((x) => x[0] === i.aisle); if (a) a[1].push(i); else aisles.push([i.aisle, [i]]); });

  return html`
    <div>
      <div className="shop-top">
        <h3 className="sec-h">${left.length ? left.length + " to buy" : list.length ? "You have it all" : "Nothing to buy"}</h3>
        <button className="btn" onClick=${() => { if (usual.length) addAll(usual); else setUsualOpen(true); }}>＋ The usual${usual.length ? " (" + usual.length + ")" : ""}</button>
        ${left.length > 0 && html`<button className="btn" onClick=${copy}>${copied ? "✓ Copied" : "Copy as text"}</button>`}
      </div>
      <div className="shop-add">
        <input value=${extra} placeholder="Add something…" aria-label="Add something to buy" enterKeyHint="done"
          onChange=${(e) => setExtra(e.target.value)}
          onKeyDown=${(e) => { if (e.key === "Enter") { e.preventDefault(); addExtra(); } }} />
        <button className="btn btn-primary" disabled=${!extra.trim()} onClick=${addExtra}>Add</button>
      </div>

      ${perShop.M + perShop.R > 0 && html`<p className="off-strip"><span>🏷 On offer this week: ${[["R", "Rimi"], ["M", "Maxima"]].filter(([s]) => perShop[s]).map(([s, n], k) => html`${k ? ", " : ""}<b>${perShop[s]} of these at ${n}</b>`)}. Read ${Offers.date([offers.read.M, offers.read.R].filter(Boolean).sort().pop())}.</span> <button className="btn-link" onClick=${() => onOffers("")}>All offers ›</button></p>`}
      <${WatchPanel} offers=${offers} shopping=${shopping} setShopping=${setShopping} pantry=${pantry} addAll=${addAll}
        onList=${(w) => { const k = oneOf(normalize(Parser.ingredientKey(w) || w)); return left.some((i) => i.key === k); }} />
      ${!list.length && html`<p className="sub">Put a meal on it below, a week from <b>Week</b>, or type what you need. What your pantry has is left off by itself.</p>`}
      <div className="buy-list">
        ${aisles.map(([a, L]) => html`<section key=${a} className="panel buy-aisle"><h4>${a}</h4>${L.map(row)}</section>`)}
      </div>

      ${got.length > 0 && html`
        <section className="buy-done">
          <div className="shop-top"><h4>Got it (${got.length})</h4><button className="btn" onClick=${done}>Done shopping</button></div>
          <div className="panel buy-aisle">${got.map(row)}</div>
        </section>`}

      <${Fold} id="shopMeals" className="panel" title=${chosen.length ? "For " + chosen.length + (chosen.length === 1 ? " meal" : " meals") : "Meals to shop for"} small=${chosen.map((m) => m.name).join(" · ")}>
        ${chosen.map((m) => html`
          <div key=${m.id} className="bkrow"><span className="buy-meal"><button className="btn-link" onClick=${() => onOpen(m.id)}>${m.name}</button></span>
            <button className="btn-x" aria-label=${"Take " + m.name + " off the list"} onClick=${() => setShopping((s) => ({ ...s, mealIds: (s.mealIds || []).filter((x) => x !== m.id) }))}>✕</button></div>`)}
        <div className="put-line" style=${{ marginTop: 10 }}>
          ${weekMore.length > 0 && html`<button className="btn" onClick=${() => setShopping((s) => ({ ...s, mealIds: [...new Set([...(s.mealIds || []), ...weekMore])] }))}>🗓 This week's meals (${weekMore.length})</button>`}
          ${more.length > 0 && html`<select value="" aria-label="Another meal" onChange=${(e) => { const id = e.target.value; if (id) setShopping((s) => ({ ...s, mealIds: [...(s.mealIds || []), id] })); }}>
            <option value="">＋ Another meal…</option>${more.map((m) => html`<option key=${m.id} value=${m.id}>${m.name}</option>`)}</select>`}
        </div>
      <//>
      <div className="doors" style=${{ marginTop: 12 }}>
        <button className="door" onClick=${onPantry}><i>🧺</i><span><b>My pantry</b><small>What you have in, and what has run out</small></span>›</button>
        ${offers && html`<button className="door" onClick=${() => onOffers("")}><i>🏷</i><span><b>This week's offers</b><small>At Maxima and Rimi, on what your kitchen names</small></span>›</button>`}
        <button className="door" onClick=${() => setUsualOpen(true)}><i>🥛</i><span><b>The usual</b><small>${usual.length ? usual.join(", ") : "What you buy every week, on the list in one press"}</small></span>›</button>
      </div>

      ${usualOpen && html`
        <div className="modal-back" onPointerDown=${(e) => { if (e.target === e.currentTarget) setUsualOpen(false); }}>
          <div className="modal modal-sm" role="dialog" aria-modal="true">
            <div className="modal-head"><h3>The usual</h3><button className="mini-x" aria-label="Close" onClick=${() => setUsualOpen(false)}>✕</button></div>
            <p className="sub">What you buy every week, whatever you cook. <b>＋ The usual</b> puts all of it on the list.</p>
            <div className="shop-add">
              <input value=${draft} placeholder="Milk, bread, eggs…" aria-label="Something usual" autoFocus onChange=${(e) => setDraft(e.target.value)}
                onKeyDown=${(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.nextSibling.click(); } }} />
              <button className="btn btn-primary" disabled=${!draft.trim()} onClick=${() => { const W = draft.split(/[,\n]/).map((x) => capFirst(x.trim())).filter(Boolean); setDraft(""); setShopping((s) => ({ ...s, usual: [...new Set([...(s.usual || []), ...W])] })); }}>Add</button>
            </div>
            <div className="ing-chips">
              ${usual.map((u) => html`<span key=${u} className="ing-chip">${u}<button aria-label=${"Take off " + u} onClick=${() => setShopping((s) => ({ ...s, usual: (s.usual || []).filter((x) => x !== u) }))}>✕</button></span>`)}
            </div>
            ${(() => { const W = [...new Set((shopping.extra || []).map(capFirst))].filter((x) => !usual.includes(x)).slice(0, 12); return W.length > 0 && html`
              <p className="sub" style=${{ marginBottom: 6 }}>On your list now:</p>
              <div className="fgroup">${W.map((w) => html`<${Chip} key=${w} onClick=${() => setShopping((s) => ({ ...s, usual: [...(s.usual || []), w] }))}>＋ ${w}<//>`)}</div>`; })()}
            <div className="modal-btns">
              ${usual.length > 0 && html`<button className="btn btn-primary" onClick=${() => { addAll(usual); setUsualOpen(false); }}>Put it on the list</button>`}
              <button className="btn" onClick=${() => setUsualOpen(false)}>Close</button>
            </div>
          </div>
        </div>`}
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  Tonight, the first page                                            */
/*  What is planned for today; with nothing planned three ideas from   */
/*  the reader's own meals, each with its reason (ideasFor): one there  */
/*  is everything for, one not made for longest, one that is quick. A   */
/*  day has its own three, and ↻ deals others.                         */
/* ------------------------------------------------------------------ */
function ideasFor(meals, have, turn) {
  const real = meals.filter((m) => !bare(m)), main = real.filter((m) => /Dinner|Lunch/.test(m.mealType));
  const pool = main.length >= 3 ? main : real, used = new Set(), out = [];
  const month = (t) => new Date(t).toLocaleDateString(undefined, new Date(t).getFullYear() === new Date().getFullYear() ? { month: "long" } : { month: "long", year: "numeric" });
  const deal = (L, why) => {
    const free = L.filter((m) => !used.has(m.id));
    if (!free.length) return;
    const m = free[turn % Math.min(free.length, 4)];
    used.add(m.id); out.push({ meal: m, why: why(m) });
  };
  const missing = new Map(pool.map((m) => [m.id, scoreRecipe({ ingredients: (m.ingredients || []).filter((x) => x.trim() && !isHead(x)) }, have)]).filter(([, s]) => s));
  const all = pool.filter((m) => missing.has(m.id) && !missing.get(m.id).missing.length);
  if (all.length) deal(all, () => "You have everything for it");
  else deal(pool.filter((m) => missing.has(m.id) && missing.get(m.id).missing.length <= 2).sort((a, b) => missing.get(a.id).missing.length - missing.get(b.id).missing.length), (m) => "Only " + missing.get(m.id).missing.map((x) => (Parser.thingOf ? Parser.thingOf(x) : x).toLowerCase()).join(" and ") + " to buy");
  const ago = Date.now() - 14 * 86400000;
  deal(pool.filter((m) => lastCooked(m) && lastCooked(m) < ago).sort((a, b) => lastCooked(a) - lastCooked(b)), (m) => {
    const weeks = Math.round((Date.now() - lastCooked(m)) / 604800000);
    return weeks < 9 ? "Not made for " + weeks + " weeks" : "Not made since " + month(lastCooked(m));
  });
  deal(pool.filter((m) => m.prepTime <= 25).sort((a, b) => a.prepTime - b.prepTime), () => "Quick");
  deal(pool.filter((m) => toTry(m)), () => "To try");
  deal(pool.filter((m) => m.rating >= 8 || m.favorite), () => "One of your best");
  deal(pool, () => "From your meals");
  return out.slice(0, 3);
}

function Tonight({ meals, plan, setPlan, have, buy, shopFor, onOpen, onCook, onMade, onNew, onGo, onTries, offerUndo }) {
  const [turn, setTurn] = useState(0);
  const [adding, setAdding] = useState(false);
  const [made, setMade] = useState(null);
  const now = new Date(), key = dayKey(now), byId = new Map(meals.map((m) => [m.id, m]));
  const L = planned(plan, key, byId), tries = meals.filter(toTry);
  const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
  const ideas = useMemo(() => ideasFor(meals, have, day + turn), [meals, have, day, turn]);
  const madeToday = (m) => (m.cookLog || []).some((t) => dayKey(new Date(t)) === key);
  const week = Array.from({ length: 7 }, (_, i) => { const d = weekStart(0); d.setDate(d.getDate() + i); return d; });
  const put = (x) => { setPlan((p) => ({ ...p, [key]: [...(p[key] || []), x] })); setAdding(false); };
  const off = (x) => {
    const was = plan[key];
    setPlan((p) => ({ ...p, [key]: (p[key] || []).filter((_, j) => j !== x.i) }));
    offerUndo("“" + (x.words || x.meal.name) + "” is off tonight.", () => setPlan((p) => ({ ...p, [key]: was })));
  };

  return html`
    <div className="home">
      <div className="home-main">
        <h3 className="sec-h">Tonight <span className="count">${now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</span></h3>
        ${L.map((x) => (x.words ? html`
          <div key=${x.i} className="tonight"><div className="tonight-txt"><b>${x.words}</b><div className="acts"><button className="btn" onClick=${() => off(x)}>Something else</button></div></div></div>`
        : html`
          <div key=${x.i} className="tonight">
            <button className="tonight-pic" aria-label=${"Open " + x.meal.name} onClick=${() => onOpen(x.id)}><${MealPic} meal=${x.meal} /></button>
            <div className="tonight-txt">
              <button className="tonight-name" onClick=${() => onOpen(x.id)}>${x.meal.name}</button>
              <p>${bare(x.meal) ? "Only a name so far" : x.meal.prepTime + " min · " + x.meal.device}${lastWish(x.meal) ? html`<span className="wish">Last time: “${lastWish(x.meal).say}”</span>` : ""}</p>
              <div className="acts">
                ${madeToday(x.meal) ? html`<span className="made-today">✓ Made today</span>` : html`
                  <${Frag}><button className="btn btn-cook" onClick=${() => onCook(x.id)}>▶ Cook</button>
                    <button className="btn" onClick=${() => setMade(x.meal)}>✓ Made it</button><//>`}
                <button className="btn" onClick=${() => off(x)}>Something else</button>
              </div>
            </div>
          </div>`))}

        ${!L.length && (ideas.length >= 3 || (ideas.length && meals.length >= 3) ? html`
          <${Frag}>
            <p className="sub">Nothing planned. Three ideas from your own meals:</p>
            <div className="mrows">
              ${ideas.map(({ meal: m, why }) => html`
                <div key=${m.id} className="mrow" onClick=${() => onOpen(m.id)}>
                  <div className="mrow-img"><${MealPic} meal=${m} /></div>
                  <div className="mrow-txt"><span className="why">${why}</span><button onClick=${(e) => { e.stopPropagation(); onOpen(m.id); }}>${m.name}</button><div>${m.prepTime} min</div></div>
                  <button className="btn" onClick=${(e) => { e.stopPropagation(); put(m.id); }}>Tonight</button>
                </div>`)}
            </div>
            <div className="put-line" style=${{ marginTop: 10 }}>
              <button className="btn" onClick=${() => setTurn((t) => t + 1)}>↻ Others</button>
              <button className="btn" onClick=${() => setAdding(true)}>Choose one</button>
              <button className="btn btn-ghost" onClick=${() => onGo("cookable")}>What can I cook?</button>
            </div>
          <//>`
        : html`
          <div className="panel">
            <p className="sub" style=${{ marginTop: 0 }}>Nothing planned yet, and ${meals.length ? "only " + meals.length + (meals.length === 1 ? " meal" : " meals") + " in the book" : "no meals in the book"}. With three this page has ideas for you.</p>
            <div className="ways" style=${{ marginTop: 0, borderTop: "none" }}>
              <button onClick=${onNew}><i>＋</i><span><b>A new meal</b><small>From a link, a photo, or just its name</small></span></button>
              <button onClick=${() => onGo("cookable")}><i>🧺</i><span><b>A built-in one</b><small>Fourteen everyday recipes</small></span></button>
              ${meals.length > 0 && html`<button onClick=${() => setAdding(true)}><i>🌙</i><span><b>Choose for tonight</b><small>One of yours, or plain words</small></span></button>`}
            </div>
          </div>`)}
      </div>

      <div className="home-side">
        <h3 className="sec-h">This week</h3>
        <button className="panel week-small" aria-label="The week, to plan it" onClick=${() => onGo("week")}>
          ${week.map((d) => { const k = dayKey(d), W = planned(plan, k, byId).map((x) => x.words || x.meal.name); return html`
            <span key=${k} className=${"week-row" + (k === key ? " week-now" : "")}><b>${d.toLocaleDateString(undefined, { weekday: "short" })}</b><span>${W.length ? W.join(", ") : "–"}</span></span>`; })}
        </button>
        <div className="panel buy-door"><i>🛒</i><span><b>${buy ? buy + (buy === 1 ? " thing" : " things") + " to buy" : "Nothing to buy"}</b><small>${shopFor ? "For " + shopFor + (shopFor === 1 ? " meal" : " meals") : buy ? "Added by hand" : "Put a meal or the week on the list"}</small></span>
          <button className=${"btn" + (buy ? " btn-primary" : "")} onClick=${() => onGo("shop")}>Open the list</button></div>
        ${tries.length > 0 && html`
          <button className="panel tries" onClick=${onTries}><b>To try (${tries.length})</b><small>${tries.slice(-6).reverse().map((m) => m.name).join(" · ")}</small></button>`}
      </div>

      ${adding && html`<${DaySheet} day=${now} meals=${meals} onClose=${() => setAdding(false)} onPick=${put} />`}
      ${made && html`<${MadeSheet} meal=${made} onClose=${() => setMade(null)} onKeep=${(at, say, mark) => { const id = made.id; setMade(null); onMade(id, at, say, mark); }} />`}
    </div>`;
}

function Cookable({ meals, have, haveCount, onOpen, onAddStarter, onPantry, offers, pantry, offMin }) {
  const [cheap, setCheap] = useState(false);
  /* what a meal lacks that is on offer, one offer a thing */
  const offsOf = (missing) => (offers ? missing.map((i) => { const w = offerWord(i, pantry); return { w, o: offers.best(w, offMin)[0] }; }).filter((x, n, L) => x.o && L.findIndex((y) => y.w === x.w) === n) : []);
  const [onlyComplete, setOnlyComplete] = useState(false);
  const suggestions = useMemo(() => {
    const mine = meals
      .filter((m) => (m.ingredients || []).length)
      .map((m) => ({ id: m.id, name: m.name, mealType: m.mealType, device: m.device, prepTime: m.prepTime,
        rating: m.rating, ingredients: m.ingredients, mine: true }));

    /* Once you've added a built-in recipe it becomes your meal, and showing the
       original alongside it looks exactly like a duplicate. Matched by where the
       meal came from, and by name as well so meals added before this existed
       aren't listed twice either. */
    const adopted = new Set();
    const names = new Set();
    for (const m of meals) {
      if (m.fromStarter) adopted.add(m.fromStarter);
      names.add(normalize(m.name));
    }
    const starters = STARTER_MEALS
      .filter((r) => !adopted.has(r.id) && !names.has(normalize(r.name)))
      .map((r) => ({ ...r, mine: false }));

    const pool = [...mine, ...starters];
    return pool
      .map((r) => ({ recipe: r, score: scoreRecipe(r, have) }))
      .filter((x) => x.score)
      .filter((x) => !onlyComplete || x.score.missing.length === 0)
      .map((x) => ({ ...x, offs: offsOf(x.score.missing) }))
      .sort((a, b) =>
        /* on offer first: those with an offer, of them the ones that lack least, and then the greater share of it on offer */
        (cheap ? (b.offs.length > 0) - (a.offs.length > 0) || a.score.missing.length - b.score.missing.length || b.offs.length / (b.score.missing.length || 1) - a.offs.length / (a.score.missing.length || 1) : 0) ||
        a.score.missing.length - b.score.missing.length ||
        b.score.pct - a.score.pct ||
        (b.recipe.rating || 0) - (a.recipe.rating || 0))
      .slice(0, 40);
  }, [meals, have, onlyComplete, cheap, offers, pantry, offMin]);
  const canCookNow = suggestions.filter((s) => s.score.missing.length === 0).length;

  return html`
    <div>
      <h3 className="sec-h">What can I cook?</h3>
      <p className="sub">
        ${haveCount === 0
          ? "Nothing is ticked in your pantry, so this shows everything. "
          : "By the " + haveCount + (haveCount === 1 ? " thing" : " things") + " in your pantry. " +
            (canCookNow > 0 ? "You can cook " + canCookNow + " of these right now. " : "Nothing is a complete match yet: the closest are first. ")}
        <button className="btn-link" onClick=${onPantry}>${haveCount === 0 ? "Tick what you have" : "My pantry"}</button>
      </p>
      <div className="fgroup" style=${{ marginBottom: 10 }}>
        <${Chip} active=${onlyComplete} onClick=${() => setOnlyComplete((v) => !v)}>Only what I can cook now<//>
        ${offers && !offers.old && html`<${Chip} active=${cheap} onClick=${() => setCheap((v) => !v)}>🏷 On offer first<//>`}
      </div>

      ${suggestions.length === 0 && html`
        <p className="sub">Nothing to suggest yet. Add ingredients to your own meals, or take the filter off.</p>`}

      <div className="sugg-list">
        ${suggestions.map(({ recipe, score, offs }) => html`
          <div key=${recipe.id} className=${"sugg" + (score.missing.length === 0 ? " sugg-ready" : "")}>
            <div className="sugg-top">
              <span className="sugg-name">${kindPic(recipe)} ${recipe.name}</span>
              <span className=${"sugg-pct" + (score.missing.length === 0 ? " pct-full" : "")}>${score.pct}%</span>
            </div>
            <div className="card-meta">
              ${recipe.mealType} · ${recipe.device} · ${recipe.prepTime} min
              ${recipe.mine ? html`<span className="var-tag"> · Your meal</span>` : html`<span className="hint"> · Built-in recipe</span>`}
            </div>
            ${score.missing.length === 0
              ? html`<div className="sugg-ok">You have everything.</div>`
              : html`<div className="sugg-miss">Missing: ${score.missing.join(", ")}</div>`}
            ${offs.length > 0 && html`<div className="sugg-off">🏷 On offer: ${offs.slice(0, 3).map(({ w, o }, n) => html`${n ? " · " : ""}${w} <${Cut} o=${o} />`)}${offs.length > 3 ? " · +" + (offs.length - 3) + " more" : ""}</div>`}
            <div className="sugg-btns">
              ${recipe.mine
                ? html`<button className="btn btn-ghost" onClick=${() => onOpen(recipe.id)}>Open it ›</button>`
                : html`<button className="btn btn-ghost" onClick=${() => onAddStarter(recipe)}>Add to my meals ›</button>`}
            </div>
          </div>`)}
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  The pantry                                                         */
/*  First what your own meals ask for, thirty things at most, the ones  */
/*  asked for most often first, each with the one press that matters:   */
/*  Out takes it off and puts it on the shopping list. Shopping ticks   */
/*  things back in. The whole list of 139 waits behind a fold.          */
/* ------------------------------------------------------------------ */
function Pantry({ meals, pantry, setPantry, shopping, setShopping, haveCount, offerUndo }) {
  const [draft, setDraft] = useState("");
  const have = useMemo(() => haveOf(pantry), [pantry]);
  const toggle = (name) => setPantry((p) => pantrySet(p, name, !p.have[name]));
  const addCustom = () => {
    const parts = draft.split(",").map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    setPantry((p) => parts.reduce((q, x) => pantrySet(q, x, true), p));
    setDraft("");
  };
  const removeCustom = (name) => setPantry((p) => {
    const haveNext = { ...p.have }; delete haveNext[name];
    return { ...p, custom: (p.custom || []).filter((c) => c !== name), have: haveNext };
  });

  /* kept in the order it had when the page was opened, so a press moves nothing away from under the finger */
  const mine = useMemo(() => {
    const n = new Map();
    for (const m of meals) for (const w of new Set((m.ingredients || []).filter((x) => x.trim() && !isHead(x)).flatMap((x) => (/^salt and pepper$/i.test(x.trim()) ? ["salt", "black pepper"] : [pantryWord(x, pantry)])))) if (w) n.set(w, (n.get(w) || 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 30).map(([w]) => w);
  }, [meals]);
  const onList = (w) => (shopping.extra || []).some((x) => oneOf(normalize(x)) === oneOf(normalize(w)));
  const wantIt = (w) => setShopping((s) => {
    const t = { ...(s.ticked || {}) }; delete t[oneOf(normalize(w))];
    return { ...s, ticked: t, extra: onList(w) ? s.extra : [...(s.extra || []), capFirst(w)] };
  });
  const out = (w) => {
    const was = { pantry, shopping };
    setPantry((p) => pantrySet(p, w, false)); wantIt(w);
    offerUndo(capFirst(w) + " is on the shopping list.", () => { setPantry(was.pantry); setShopping(was.shopping); });
  };

  return html`
    <div>
      <h3 className="sec-h">My pantry</h3>
      <div className="pantry-add">
        <input value=${draft} placeholder="Something else you have…" aria-label="Something else you have"
          onChange=${(e) => setDraft(e.target.value)}
          onKeyDown=${(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} />
        <button className="btn btn-primary" disabled=${!draft.trim()} onClick=${addCustom}>Add</button>
      </div>
      ${mine.length > 0 && html`
        <section className="panel">
          <h4 className="pan-h">What your meals ask for</h4>
          <p className="sub">Press <b>Out</b> when something has run out: it goes on the shopping list. What you tick off in the shop comes back here by itself.</p>
          <div className="pan-grid">
            ${mine.map((w) => { const is = !!pantry.have[w] || pantryHas(have, w); return html`
              <div key=${w} className=${"pan" + (is ? " pan-in" : "")}>
                <button className="buy-tick" role="checkbox" aria-checked=${is} onClick=${() => (is ? setPantry((p) => pantrySet(p, w, false)) : setPantry((p) => pantrySet(p, w, true)))}>
                  <span className="buy-box">${is ? "✓" : ""}</span><span className="buy-txt">${capFirst(w)}</span></button>
                ${is ? html`<button className="btn" onClick=${() => out(w)}>Out</button>`
                  : onList(w) ? html`<span className="hint">On the list</span>`
                  : html`<button className="btn btn-ghost" onClick=${() => wantIt(w)}>＋ List</button>`}
              </div>`; })}
          </div>
        </section>`}
      <${Fold} id="pantryAll" className="panel" title="Everything else" small=${haveCount + " ticked"}>
        <p className="sub">Salt, pepper, oil, flour, sugar, onion and garlic are taken to be there anyway.
          ${haveCount > 0 && html`${" "}<button className="btn-link" onClick=${() => { const was = pantry; setPantry((p) => ({ ...p, have: {} })); offerUndo("Everything unticked.", () => setPantry(was)); }}>Untick everything</button>`}</p>
        ${(pantry.custom || []).length > 0 && html`
          <div className="fgroup pantry-group">
            <span className="fg-label">Mine</span>
            ${(pantry.custom || []).map((c) => html`
              <span key=${c} className=${"ing-chip" + (pantry.have[c] ? " ing-have" : "")}>
                <button className="ing-tog" onClick=${() => toggle(c)}>${pantry.have[c] ? "✓ " : ""}${capFirst(c)}</button>
                <button aria-label=${"Take off " + c} onClick=${() => removeCustom(c)}>✕</button>
              </span>`)}
          </div>`}
        ${PANTRY_GROUPS.map((g) => html`
          <div key=${g.group} className="fgroup pantry-group">
            <span className="fg-label">${g.group}</span>
            ${g.items.map((i) => html`
              <${Chip} key=${i} active=${!!pantry.have[i]} onClick=${() => toggle(i)}>${capFirst(i)}<//>`)}
          </div>`)}
      <//>
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  Backups                                                            */
/* ------------------------------------------------------------------ */
/* The daily snapshots, for going back to. A fold, since most weeks nobody needs one; as they left it is how it stands. */
function OlderStates({ backups, onCreate, onRestore, onDelete, busy, signedIn }) {
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [open, setOpen] = useState(() => { try { return localStorage.getItem("cookOlder") === "1"; } catch { return false; } });

  const when = (t) => new Date(t).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const why = (b) => (!b.label || b.label === "manual" ? "Made by you" : b.label === "automatic" ? "Made by itself" : capFirst(b.label));
  const byCode = () => {
    const c = code.trim();
    const hit = backups.find((b) => b.code === c);
    if (!hit) return;
    setConfirm(hit); setCode("");
  };
  const make = () => { onCreate(label.trim()); setLabel(""); };

  return html`
    <details className="panel" open=${open} onToggle=${(e) => {
      const is = e.currentTarget.open;
      if (is === open) return;
      setOpen(is);
      try { localStorage.setItem("cookOlder", is ? "1" : ""); } catch { /* private window */ }
    }}>
      <summary>Older states <small>${backups.length ? backups.length + " kept" : "None yet"}</small></summary>
      <p className="sub">
        A copy of all your meals is kept each day you change something, and before a meal is deleted. Bring one back
        whenever something went wrong. ${signedIn ? "They reach your other devices too." : "They stay on this device until you sign in."}
      </p>
      <div className="store-btns" style=${{ marginLeft: 0, marginBottom: 10 }}>
        <input className="bk-label" value=${label} maxLength="40" placeholder="What is this one for? (Optional)"
          onChange=${(e) => setLabel(e.target.value)} onKeyDown=${(e) => { if (e.key === "Enter") make(); }} />
        <button className="btn" disabled=${busy} onClick=${make}>Keep one now</button>
        <span className="code-entry">
          <input value=${code} inputMode="numeric" maxLength="4" placeholder="Code" aria-label="The four numbers of a state"
            onChange=${(e) => setCode(e.target.value.replace(/\D/g, ""))}
            onKeyDown=${(e) => { if (e.key === "Enter") byCode(); }} />
          <button className="btn" disabled=${code.trim().length !== 4} onClick=${byCode}>Find by code</button>
        </span>
      </div>
      ${backups.map((b) => html`
        <div key=${b.code} className="bkrow">
          <span className="bk-code">${b.code}</span>
          <span>${when(b.at)}
            <small>${b.mealCount} meal${b.mealCount === 1 ? "" : "s"}, ${b.photoCount} photo${b.photoCount === 1 ? "" : "s"} · ${why(b)}</small></span>
          <button className="btn" onClick=${() => setConfirm(b)}>Bring back</button>
          <button className="btn btn-ghost" onClick=${() => onDelete(b.code)}>Delete</button>
        </div>`)}

      ${confirm && html`
        <div className="modal-back" onPointerDown=${(e) => { if (e.target === e.currentTarget) setConfirm(null); }}>
          <div className="modal modal-sm">
            <div className="modal-head"><h3>Go back to ${when(confirm.at)}?</h3></div>
            <p className="sub">
              ${"Your meals become the " + confirm.mealCount + " of that day. "}
              What you have now is kept as an older state first, so this can be undone.
            </p>
            <div className="modal-btns">
              <button className="btn btn-primary" onClick=${() => { const c = confirm; setConfirm(null); onRestore(c); }}>Bring it back</button>
              <button className="btn" onClick=${() => setConfirm(null)}>Cancel</button>
            </div>
          </div>
        </div>`}
    </details>`;
}

const BG_KEY = "__background__";

function LookPanel({ theme, setTheme, background, setBackground, customUrl, onUploadCustom, onClearCustom, busy }) {
  const fileRef = useRef(null);
  return html`
    <div className="panel">
      <h3>The look</h3>
      <p className="sub" style=${{ margin: 0 }}>
        ${IN_SHELF ? "Light or dark, the typeface and the size of the letters are My Shelf's." : "Light or dark and the typeface are My Shelf's, on this device."}
      </p>
      <h4>Frame</h4>
      <div className="fgroup">
        ${Object.entries(FRAMES).map(([k, f]) => html`
          <${Chip} key=${k} active=${theme === k} onClick=${() => setTheme(k)}>${f.emoji ? f.emoji[0] + " " : ""}${f.label}<//>`)}
      </div>
      <h4>Paper</h4>
      <div className="bg-grid">
        ${BACKGROUNDS.map((b) => html`
          <button key=${b.id} title=${b.label} aria-pressed=${background.id === b.id && !background.custom}
            className=${"bg-sw" + (background.id === b.id && !background.custom ? " bg-on" : "")}
            style=${{ background: b.css }}
            onClick=${() => setBackground({ id: b.id, custom: false })}>
            <span className="bg-label">${b.label}</span>
          </button>`)}
        ${customUrl && html`
          <button title="Your picture" aria-pressed=${!!background.custom}
            className=${"bg-sw" + (background.custom ? " bg-on" : "")}
            style=${{ backgroundImage: "url(" + customUrl + ")", backgroundSize: "cover", backgroundPosition: "center" }}
            onClick=${() => setBackground({ id: "custom", custom: true })}>
            <span className="bg-label">Your picture</span>
          </button>`}
      </div>
      <div className="store-btns" style=${{ marginLeft: 0, marginTop: 10 }}>
        <button className="btn" disabled=${busy} onClick=${() => fileRef.current.click()}>
          ${customUrl ? "Another picture of mine" : "A picture of mine"}
        </button>
        ${customUrl && html`<button className="btn" onClick=${onClearCustom}>Take my picture away</button>`}
        <input ref=${fileRef} type="file" accept="image/*" style=${{ display: "none" }}
          onChange=${(e) => { if (e.target.files[0]) onUploadCustom(e.target.files[0]); e.target.value = ""; }} />
      </div>
      <p className="sub" style=${{ margin: "8px 0 0" }}>In the dark the paper is always My Shelf's.</p>
    </div>`;
}

function CloudPanel({ user, onSignIn, onSignUp, onSignOut, onSyncNow, syncing, lastSync }) {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [pending, setPending] = useState(false);

  if (!Sync.configured()) return null;

  const run = async (fn, okMsg) => {
    setPending(true); setMsg("");
    try { await fn(); setMsg(okMsg || ""); }
    catch (err) { setMsg(err && err.message ? err.message : "That didn't work."); }
    finally { setPending(false); }
  };

  if (!user) return html`
    <div className="panel cloud" id="signIn">
      <h3>This device isn't signed in</h3>
      <p className="sub">What you add here stays here. Sign in to have the same meals, plan and shopping list on every device. It is Cooking's own sign-in, not My Shelf's.</p>
      <div className="cloud-form">
        <input type="email" autoComplete="username" placeholder="Email" aria-label="Email"
          value=${email} onChange=${(e) => setEmail(e.target.value)} />
        <input type="password" autoComplete="current-password" placeholder="Password" aria-label="Password"
          value=${pw} onChange=${(e) => setPw(e.target.value)} />
        <button className="btn btn-primary" disabled=${pending}
          onClick=${() => run(() => onSignIn(email, pw))}>Sign in</button>
        <button className="btn" disabled=${pending}
          onClick=${() => run(() => onSignUp(email, pw), "Account made. If a mail came, press the link in it first.")}>Make an account</button>
      </div>
      ${msg && html`<div className="status" style=${{ marginTop: 8 }}>${msg}</div>`}
    </div>`;

  return html`
    <div className="panel cloud">
      <h3>✓ Signed in on this device</h3>
      <div className="cloud-row">
        <span className="sub" style=${{ margin: 0 }}>As <b>${user.email}</b>${syncing ? " · syncing now" : lastSync ? " · last synced " + lastSync : ""}</span>
        <div className="store-btns">
          <button className="btn" disabled=${syncing} onClick=${onSyncNow}>${syncing ? "Syncing…" : "Sync now"}</button>
          <button className="btn btn-ghost" onClick=${onSignOut}>Sign out</button>
        </div>
      </div>
    </div>`;
}

function MoreTab({ meals, usage, cloud, look, older, haveCount, onGo, onBackup, onRestoreFile }) {
  const restoreRef = useRef(null);
  const photos = meals.reduce((n, m) => n + m.items.filter((i) => i.kind === "image").length, 0);
  return html`
    <div className="more">
      <${CloudPanel} ...${cloud} />
      <div className="doors">
        <button className="door" onClick=${() => onGo("temps")}><i>🌡</i><span><b>Temps & times</b><small>Oven, air fryer and pan, and when meat is safe</small></span>›</button>
        <button className="door" onClick=${() => onGo("pantry")}><i>🧺</i><span><b>My pantry</b><small>${haveCount ? haveCount + (haveCount === 1 ? " thing" : " things") + " ticked" : "What you have in"}</small></span>›</button>
      </div>
      <${LookPanel} ...${look} />
      <${OlderStates} ...${older} />
      ${!IN_SHELF && html`
        <div className="panel">
          <h3>A file of all of it</h3>
          <p className="sub">Every meal with its photos, in one file.</p>
          <div className="store-btns" style=${{ marginLeft: 0 }}>
            <button className="btn" onClick=${onBackup}>Download it</button>
            <button className="btn" onClick=${() => restoreRef.current.click()}>Bring one back</button>
            <input ref=${restoreRef} type="file" accept=".json,application/json" style=${{ display: "none" }}
              onChange=${(e) => { if (e.target.files[0]) onRestoreFile(e.target.files[0]); e.target.value = ""; }} />
          </div>
        </div>`}
      <p className="more-foot">
        ${meals.length} meal${meals.length === 1 ? "" : "s"}, ${photos} photo${photos === 1 ? "" : "s"}, ${usage} on this device. Everything saves by itself.
        ${IN_SHELF && " My Shelf's own backup carries all of it."} Build ${window.APP_VERSION || "unknown"}.
      </p>
    </div>`;
}

function Check({ on, onClick, children, tone }) {
  return html`
    <button className=${"chk" + (on ? " chk-on" : "") + (tone ? " chk-" + tone : "")}
      role="checkbox" aria-checked=${!!on} onClick=${onClick}>
      <span className="chk-box" aria-hidden="true">${on ? "✓" : ""}</span>${children}
    </button>`;
}

/* ------------------------------------------------------------------ */
/*  Meals: the list, its search box and the fold behind Filter         */
/*  What is looked for and ticked is kept in App (view), so it stands  */
/*  as it was when you come back from a meal; the order and whether    */
/*  the fold is open are kept on the device (cookView).                */
/* ------------------------------------------------------------------ */
const NO_FILTER = { q: "", made: "", types: [], devices: [], ratings: [], times: [], ings: [], fav: false, ingMode: "all", ingQ: "" };
function viewStart() {
  let kept = {};
  try { kept = JSON.parse(localStorage.getItem("cookView") || "{}") || {}; } catch { /* as it comes */ }
  return { ...NO_FILTER, sort: SORTS.some(([k]) => k === kept.sort) ? kept.sort : "newest", open: !!kept.open };
}
const SORTS = [["newest", "Newest first"], ["rating", "Best marks first"], ["time", "Quickest first"], ["name", "Name, A to Z"],
  ["stale", "Not cooked for longest"], ["mostcooked", "Cooked most often"], ["type", "By meal"], ["device", "By how it's cooked"], ["favorites", "Favourites first"]];

function mealFits(m, v) {
  if (v.made && toTry(m) !== (v.made === "try")) return false;
  if (v.types.length && !v.types.includes(m.mealType)) return false;
  if (v.devices.length && !v.devices.includes(m.device)) return false;
  if (v.ratings.length && !v.ratings.some((id) => RATING_BANDS.find((b) => b.id === id).test(m.rating))) return false;
  if (v.times.length && !v.times.some((id) => TIME_BANDS.find((b) => b.id === id).test(m.prepTime))) return false;
  if (v.fav && !m.favorite) return false;
  if (v.ings.length) {
    const keys = mealIngKeys(m);
    const hit = (want) => keys.some((k) => k === want || containsWords(k, want));
    if (v.ingMode === "all" ? !v.ings.every(hit) : !v.ings.some(hit)) return false;
  }
  const needle = v.q.trim().toLowerCase();
  if (needle) {
    const hay = [m.name, m.mealType, m.device, m.instructions, m.notes, (m.ingredients || []).join(" ")].join(" ").toLowerCase();
    if (!needle.split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  return true;
}

function FilterFold({ meals, view, patch, narrow }) {
  const toggle = (group, id) => patch({ [group]: view[group].includes(id) ? view[group].filter((x) => x !== id) : [...view[group], id] });

  /* Every ingredient across the meals, normalised so "2 cloves garlic" and
     "Garlic" are one entry, with a count so the common ones sort to the top. */
  const all = useMemo(() => {
    const counts = new Map();
    for (const m of meals) for (const key of new Set(mealIngKeys(m))) counts.set(key, (counts.get(key) || 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name, n]) => ({ name, n }));
  }, [meals]);
  const shown = all.filter((i) => !view.ingQ.trim() || i.name.includes(view.ingQ.trim().toLowerCase()));

  return html`
    <div className="fold">
      <div className="filter-groups">
        ${narrow && html`
          <div className="fgroup"><span className="fg-label">Order</span>
            <select value=${view.sort} aria-label="Order" onChange=${(e) => patch({ sort: e.target.value })}>
              ${SORTS.map(([k, l]) => html`<option key=${k} value=${k}>${l}</option>`)}
            </select>
          </div>`}
        <div className="fgroup"><span className="fg-label">Meal</span>
          ${MEAL_TYPES.map((t) => html`<${Chip} key=${t} active=${view.types.includes(t)} onClick=${() => toggle("types", t)}>${t}<//>`)}
        </div>
        <div className="fgroup"><span className="fg-label">Cooked in</span>
          ${DEVICES.map((t) => html`<${Chip} key=${t} active=${view.devices.includes(t)} onClick=${() => toggle("devices", t)}>${t}<//>`)}
        </div>
        <div className="fgroup"><span className="fg-label">Time</span>
          ${TIME_BANDS.map((b) => html`<${Chip} key=${b.id} active=${view.times.includes(b.id)} onClick=${() => toggle("times", b.id)}>${b.label}<//>`)}
        </div>
        <div className="fgroup"><span className="fg-label">Mark</span>
          ${RATING_BANDS.map((b) => html`<${Chip} key=${b.id} active=${view.ratings.includes(b.id)} onClick=${() => toggle("ratings", b.id)}>${b.label}<//>`)}
          <${Chip} active=${view.fav} tone="fav" onClick=${() => patch({ fav: !view.fav })}>★ Favourites<//>
        </div>
      </div>
      ${all.length > 0 && html`
        <div className="ing-search">
          <div className="ing-search-head">
            <span className="fg-label" style=${{ width: "auto" }}>What is in it</span>
            <div className="mode-seg mode-sm">
              <button className=${view.ingMode === "all" ? "seg-on" : ""} onClick=${() => patch({ ingMode: "all" })}>All of these</button>
              <button className=${view.ingMode === "any" ? "seg-on" : ""} onClick=${() => patch({ ingMode: "any" })}>Any of them</button>
            </div>
            <input className="ing-filter" value=${view.ingQ} placeholder="Find one…" aria-label="Find an ingredient"
              onChange=${(e) => patch({ ingQ: e.target.value })} />
          </div>
          <div className="ing-check-grid">
            ${shown.map((i) => html`
              <${Check} key=${i.name} on=${view.ings.includes(i.name)} onClick=${() => toggle("ings", i.name)}>
                ${capFirst(i.name)}<span className="ing-n">${i.n}</span>
              <//>`)}
            ${shown.length === 0 && html`<span className="sub">Nothing is called “${view.ingQ}”.</span>`}
          </div>
        </div>`}
    </div>`;
}

function MealsTab({ meals, view, setView, narrow, onOpen, onFav, onNew, onCook }) {
  const patch = (p) => setView((v) => {
    const next = { ...v, ...p };
    try { localStorage.setItem("cookView", JSON.stringify({ sort: next.sort, open: next.open })); } catch { /* private window */ }
    return next;
  });
  const { sort } = view, tries = meals.filter(toTry).length;
  const list = meals.filter((m) => mealFits(m, view));
  const on = view.types.length + view.devices.length + view.ratings.length + view.times.length + view.ings.length + (view.fav ? 1 : 0);

  const sorters = {
    newest: (a, b) => b.created - a.created,
    rating: (a, b) => (b.rating || 0) - (a.rating || 0),
    time: (a, b) => a.prepTime - b.prepTime,
    name: (a, b) => a.name.localeCompare(b.name),
    // Never-cooked first, then longest ago — the "what have I been neglecting" list.
    stale: (a, b) => (lastCooked(a) || 0) - (lastCooked(b) || 0),
    mostcooked: (a, b) => ((b.cookLog || []).length) - ((a.cookLog || []).length),
  };
  let groups;
  if (sort === "type") groups = MEAL_TYPES.map((t) => [t, list.filter((m) => m.mealType === t)]).filter(([, l]) => l.length);
  else if (sort === "device") groups = DEVICES.map((t) => [t, list.filter((m) => m.device === t)]).filter(([, l]) => l.length);
  else if (sort === "favorites") groups = [["★ Favourites", list.filter((m) => m.favorite)], ["Everything else", list.filter((m) => !m.favorite)]].filter(([, l]) => l.length);
  else groups = [[null, [...list].sort(sorters[sort])]];

  if (!meals.length) return html`
    <div className="welcome">
      <h3>No meals yet</h3>
      <p>A link, a name you want to try, or a built-in one: any of them is a start.</p>
      <div className="welcome-opts">
        <button className="welcome-opt" onClick=${onNew}>
          <b>＋ A new meal</b>
          <span>Paste a recipe's link and it comes in whole, or type a name and write it down yourself.</span>
        </button>
        <button className="welcome-opt" onClick=${() => onOpen("cookable")}>
          <b>🧺 Take a built-in one</b>
          <span>Fourteen everyday recipes under “What can I cook?”. Add any with one press.</span>
        </button>
      </div>
    </div>`;

  return html`
    <div>
      <div className="list-controls">
        <button className="btn btn-primary" onClick=${onNew}>＋ New meal</button>
        <button className="btn" onClick=${() => onOpen("cookable")}>🧺 What can I cook?</button>
        <button className="btn f-btn" aria-expanded=${view.open} onClick=${() => patch({ open: !view.open })}>Filter${on ? " (" + on + ")" : ""} ${view.open ? "▴" : "▾"}</button>
        ${!narrow && html`
          <span className="sortsel"><select value=${sort} aria-label="Order" onChange=${(e) => patch({ sort: e.target.value })}>
            ${SORTS.map(([k, l]) => html`<option key=${k} value=${k}>${l}</option>`)}
          </select></span>`}
        <input className="find" type="search" value=${view.q} placeholder="Find a meal, an ingredient, a word…" aria-label="Find a meal"
          onChange=${(e) => patch({ q: e.target.value })} />
      </div>
      ${tries > 0 && tries < meals.length && html`
        <div className="mode-seg made-seg" role="group" aria-label="Which meals">
          ${[["", "All", meals.length], ["made", "Made", meals.length - tries], ["try", "To try", tries]].map(([k, l, n]) => html`
            <button key=${k} className=${view.made === k ? "seg-on" : ""} aria-pressed=${view.made === k} onClick=${() => patch({ made: k })}>${l} ${n}</button>`)}
        </div>`}
      ${view.open && html`<${FilterFold} meals=${meals} view=${view} patch=${patch} narrow=${narrow} />`}
      ${(on > 0 || view.q.trim()) && html`
        <div className="shown">${list.length} of ${meals.length} meal${meals.length === 1 ? "" : "s"}
          <button className="btn-link" onClick=${() => patch(NO_FILTER)}>Show them all</button></div>`}
      ${groups.map(([label, ms]) => html`
        <div key=${label || "all"}>
          ${label && html`<h3 className="sec-h">${label} <span className="count">(${ms.length})</span></h3>`}
          <${MealList} meals=${label ? [...ms].sort(sorters.rating) : ms} narrow=${narrow} onOpen=${onOpen} onFav=${onFav} onCook=${onCook} />
        </div>`)}
      ${list.length === 0 && html`<p className="sub">Nothing fits all of that${view.ings.length > 1 && view.ingMode === "all" ? ". Try “Any of them” for what is in it" : ""}.</p>`}
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  App                                                                */
/* ------------------------------------------------------------------ */
function CookingOrganizer() {
  const [meals, setMeals] = useState([]);
  const [tab, setTabState] = useState("tonight"); // one of MAIN, a page behind one, or a meal's id
  const narrow = useNarrow();
  const [status, setStatus] = useState("");
  const [dirty, setDirty] = useState(false);
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState("none");
  const [usage, setUsage] = useState("—");
  const [user, setUser] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState("");
  const [backups, setBackups] = useState([]);
  const [pantry, setPantryState] = useState({ have: {}, custom: [] });
  const [customTemps, setCustomTempsState] = useState([]);
  const [pasteOpen, setPasteOpen] = useState(null);   // { url, fill } while a recipe is on its way in
  const [background, setBackgroundState] = useState({ id: "paper", custom: false });
  const [customBgUrl, setCustomBgUrl] = useState(null);
  const [shopping, setShoppingState] = useState({ mealIds: [], ticked: {}, extra: [], usual: [] });
  const [cookId, setCookId] = useState(null);
  const [editId, setEditId] = useState(null);          // the meal whose boxes are open for writing
  const [portions, setPortions] = useState({});        // how many times over a recipe is read, until the page is closed
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [cookProgress, setCookProgress] = useState({});
  const [authKnown, setAuthKnown] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [undo, setUndo] = useState(null);     // { message, restore }
  const [plan, setPlanState] = useState({});  // { "2026-07-28": [mealId, …] }
  const undoTimer = useRef(null);

  /* Anything that throws work away offers it back for a few seconds. Cheaper
     than a confirmation dialog on every destructive button, and kinder. */
  const offerUndo = useCallback((message, restore) => {
    clearTimeout(undoTimer.current);
    setUndo({ message, restore });
    undoTimer.current = setTimeout(() => setUndo(null), 9000);
  }, []);
  const takeUndo = () => {
    clearTimeout(undoTimer.current);
    if (undo && undo.restore) undo.restore();
    setUndo(null);
  };

  /* Going from page to page. A tab starts afresh; a meal, or a page behind a
     tab, remembers where it was opened from (trail), so Back and the ‹ at its
     top lead there, and the page left is at the height it was read at. */
  const tabRef = useRef("tonight");
  const trail = useRef([]);
  const heights = useRef({});
  const landAt = useRef(null);
  const setTab = useCallback((to) => {
    const at = tabRef.current;
    if (to === at) return;
    heights.current[at] = window.scrollY;
    trail.current = MAIN.includes(to) ? [] : [...trail.current.filter((x) => x !== at && x !== to), at].slice(-8);
    tabRef.current = to; landAt.current = 0;
    setTabState(to);
  }, []);
  const goBack = useCallback(() => {
    const to = trail.current.pop();
    if (!to) return false;
    tabRef.current = to; landAt.current = heights.current[to] || 0;
    setTabState(to);
    return true;
  }, []);
  React.useLayoutEffect(() => {
    if (landAt.current === null) return;
    window.scrollTo(0, landAt.current);
    landAt.current = null;
  }, [tab]);
  const [view, setView] = useState(viewStart);

  const buying = useMemo(() => buyList(meals, pantry, shopping).filter((i) => !i.got).length, [meals, pantry, shopping]);
  const timers = useTimers();
  const unsynced = useRef(false);          // real edits made here since the last sync
  const small = useRef({ vals: {}, at: {} });   // see THE SMALL THINGS, ON EVERY DEVICE
  const smallTimer = useRef(null);
  const smallBusy = useRef(false);
  const lastSyncAt = useRef(0);
  const savedIds = useRef([]);
  const deletions = useRef({});
  const autoTimer = useRef(null);
  const mealsRef = useRef(meals);
  mealsRef.current = meals;

  const flash = (msg) => { setStatus(msg); setTimeout(() => setStatus((s) => (s === msg ? "" : s)), 4000); };

  const haveSet = useMemo(() => {
    const s = new Set();
    for (const k of Object.keys(pantry.have || {})) if (pantry.have[k]) matchKeys(k).forEach((x) => s.add(x));
    return s;
  }, [pantry]);

  const refreshUsage = useCallback(async () => {
    /* the cookbook's own: the browser's figure is for everything My Shelf keeps too */
    try {
      let u = 0;
      for (const b of await idb.getAll("images")) u += (b && b.size) || 0;
      for (const store of ["meals", "meta", "backups"]) u += JSON.stringify(await idb.getAll(store)).length;
      setUsage(u > 1048576 ? (u / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(u / 1024)) + " KB");
    } catch { setUsage("—"); }
  }, []);

  const refreshBackups = useCallback(async () => {
    try {
      const all = await idb.getAll("backups");
      setBackups(all.sort((a, b) => b.at - a.at));
    } catch { setBackups([]); }
  }, []);

  /* ---------- load ---------- */
  const loadAll = useCallback(async () => {
    try {
      const index = (await idb.get("meta", "index")) || {};
      const stored = await idb.getAll("meals");
      const byId = new Map(stored.map((m) => [m.id, m]));
      const order = Array.isArray(index.ids) ? index.ids : stored.map((m) => m.id);
      const ordered = order.map((id) => byId.get(id)).filter(Boolean);
      for (const m of stored) if (!order.includes(m.id)) ordered.push(m);
      const out = [];
      for (const m of ordered) out.push(await hydrateMeal(m));
      savedIds.current = out.map((m) => m.id);
      setMeals(out);
      setDirty(false);
      refreshUsage();
      return out.length;
    } catch { return 0; }
  }, [refreshUsage]);

  useEffect(() => {
    (async () => {
      const now = {};                      // what is read below, for the small things
      try {
        const s = await idb.get("meta", "settings");
        if (s && s.theme && FRAMES[s.theme]) { setTheme(s.theme); now.theme = s.theme; }
      } catch { /* no settings yet */ }
      try { deletions.current = (await idb.get("meta", "deletions")) || {}; } catch { /* none */ }
      try {
        const p = await idb.get("meta", "pantry");
        if (p && p.have) { now.pantry = { have: p.have || {}, custom: p.custom || [] }; setPantryState(now.pantry); }
      } catch { /* none */ }
      try { now.customTemps = (await idb.get("meta", "customTemps")) || []; setCustomTempsState(now.customTemps); } catch { /* none */ }
      try {
        const b = await idb.get("meta", "wash");
        if (b && b.id) { setBackgroundState(b); now.background = b; }
        const blob = await idb.get("images", BG_KEY);
        if (blob) setCustomBgUrl(urlFor(BG_KEY, blob));
      } catch { /* no background chosen yet */ }
      try {
        const s = await idb.get("meta", "shopping");
        if (s && Array.isArray(s.mealIds)) { now.shopping = { mealIds: s.mealIds, ticked: s.ticked || {}, extra: s.extra || [], usual: s.usual || [], watch: s.watch || [], offMin: Offers.STEPS.includes(s.offMin) ? s.offMin : Offers.MIN }; setShoppingState(now.shopping); }
      } catch { /* no list yet */ }
      try { now.cookProgress = (await idb.get("meta", "cookProgress")) || {}; setCookProgress(now.cookProgress); } catch { /* none */ }
      try { now.plan = (await idb.get("meta", "plan")) || {}; setPlanState(now.plan); } catch { /* nothing planned */ }
      try {
        /* the first time nobody knows when any of it was set; after that, what
           differs was changed by a restored backup and counts from now */
        const kept = await idb.get("meta", "small");
        small.current = kept && kept.vals && kept.at ? smallStamp(kept, smallFlat(now, kept.vals), Date.now()) || kept : smallUndated(smallFlat(now));
      } catch { small.current = smallUndated(smallFlat(now)); }
      await loadAll();
      await refreshBackups();
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch { /* unsupported */ }
    })().finally(() => setReady(true));
  }, [loadAll, refreshBackups]);

  useEffect(() => {
    if (!Sync.configured()) return;
    const supa = Sync.init();
    if (!supa) return;
    supa.auth.getSession().then(({ data }) => {
      if (data && data.session) { Sync.user = data.session.user; setUser(data.session.user); }
    }).catch(() => { }).finally(() => setAuthKnown(true));
    const { data: sub } = supa.auth.onAuthStateChange((_e, session) => {
      Sync.user = session ? session.user : null;
      setUser(session ? session.user : null);
    });
    return () => { try { sub.subscription.unsubscribe(); } catch { /* gone */ } };
  }, []);

  const changeTheme = (t) => {
    setTheme(t);
    idb.put("meta", { theme: t }, "settings").catch(() => { });
  };
  /* These two are passed straight down so callers can use functional updates —
     ticking several pantry items quickly must not clobber earlier ticks.
     Persistence rides on an effect rather than the setter for the same reason. */
  const setPantry = setPantryState;
  const setCustomTemps = setCustomTempsState;

  useEffect(() => {
    if (!ready) return;
    idb.put("meta", pantry, "pantry").catch(() => { });
  }, [pantry, ready]);

  useEffect(() => {
    if (!ready) return;
    idb.put("meta", customTemps, "customTemps").catch(() => { });
  }, [customTemps, ready]);

  const setShopping = setShoppingState;
  useEffect(() => {
    if (!ready) return;
    idb.put("meta", shopping, "shopping").catch(() => { });
  }, [shopping, ready]);

  useEffect(() => {
    if (!ready) return;
    idb.put("meta", cookProgress, "cookProgress").catch(() => { });
  }, [cookProgress, ready]);

  useEffect(() => {
    const T = Object.keys(shopping.ticked || {});
    if (!ready || !T.length || (shopping.mealIds || []).some((id) => !meals.some((m) => m.id === id))) return;
    const there = new Set(buyList(meals, pantry, shopping).map((i) => i.key));
    if (T.some((x) => !there.has(x))) setShopping((s) => ({ ...s, ticked: Object.fromEntries(Object.entries(s.ticked || {}).filter(([x]) => there.has(x))) }));
  }, [shopping, meals, ready]);

  const setPlan = setPlanState;
  useEffect(() => {
    if (!ready) return;
    idb.put("meta", plan, "plan").catch(() => { });
  }, [plan, ready]);

  /* ---------- the small things, on every device ---------- */
  const smallShow = useCallback((next) => {
    const o = smallBuild(next);
    small.current = next;                  // first, or what is shown below would count as changed here
    setPantryState(o.pantry); setPlanState(o.plan); setShoppingState(o.shopping);
    setCustomTempsState(o.customTemps); setCookProgress(o.cookProgress);
    setTheme(FRAMES[o.theme] ? o.theme : "none");
    idb.put("meta", { theme: o.theme }, "settings").catch(() => { });
    setBackgroundState((b) => {
      if (b.custom || b.id === o.back) return b;
      const nb = { id: o.back, custom: false };
      idb.put("meta", nb, "wash").catch(() => { });
      return nb;
    });
  }, []);
  const smallSync = useCallback(async () => {
    if (!Sync.user || smallBusy.current) return;
    smallBusy.current = true;
    try {
      let there = await Sync.readMeta("small");
      const first = !there || !there.vals || !there.at;
      if (first) {
        /* before this row there was one for each, whole */
        const [p, t, l, s] = await Promise.all(["pantry", "customTemps", "plan", "settings"].map((k) => Sync.readMeta(k)));
        there = smallUndated(smallFlat({ pantry: p || {}, customTemps: Array.isArray(t) ? t : [], plan: l || {}, theme: s && s.theme }));
      }
      const here = small.current, both = smallMerge(here, there, Date.now());
      if (!smallSame(both, here)) { smallShow(both); idb.put("meta", both, "small").catch(() => { }); }
      if (first || !smallSame(both, there)) await Sync.writeMeta("small", { v: 1, vals: both.vals, at: both.at });
    } finally { smallBusy.current = false; }
  }, [smallShow]);
  useEffect(() => {
    if (!ready) return;
    const next = smallStamp(small.current, smallFlat({ pantry, plan, shopping, customTemps, cookProgress, theme, background }, small.current.vals), Date.now());
    if (next) small.current = next;
    idb.put("meta", small.current, "small").catch(() => { });
    if (!next || !user) return;
    clearTimeout(smallTimer.current);
    const go = () => {
      if (smallBusy.current) { smallTimer.current = setTimeout(go, 600); return; }
      smallSync().catch(() => { /* offline: the next sync has it */ });
    };
    smallTimer.current = setTimeout(go, 1200);
  }, [pantry, plan, shopping, customTemps, cookProgress, theme, background, ready, user, smallSync]);

  const setBackground = (b) => {
    setBackgroundState(b);
    idb.put("meta", b, "wash").catch(() => { });
  };
  /* The picture is stored like any other photo — downscaled, as a Blob — but
     under a reserved key so the orphan sweep leaves it alone. */
  const uploadCustomBg = async (file) => {
    try {
      const { blob } = await processImageFile(file);
      await idb.put("images", blob, BG_KEY);
      dropUrl(BG_KEY);
      setCustomBgUrl(urlFor(BG_KEY, blob));
      setBackground({ id: "custom", custom: true });
      flash("Background updated.");
    } catch { flash("Couldn't read that picture."); }
  };
  const clearCustomBg = async () => {
    try { await idb.del("images", BG_KEY); } catch { /* already gone */ }
    dropUrl(BG_KEY);
    setCustomBgUrl(null);
    setBackground({ id: "paper", custom: false });
  };

  const bgStyle = useMemo(() => {
    if (background.custom && customBgUrl) {
      return {
        backgroundImage: "linear-gradient(rgba(255,255,255,.72),rgba(255,255,255,.72)), url(" + customBgUrl + ")",
        backgroundSize: "cover", backgroundPosition: "center", backgroundAttachment: "fixed",
      };
    }
    const preset = BACKGROUNDS.find((b) => b.id === background.id) || BACKGROUNDS[0];
    return preset && preset.id !== "paper" ? { background: preset.css, backgroundAttachment: "fixed" } : {};
  }, [background, customBgUrl]);

  /* ---------- save ---------- */
  const saveAll = useCallback(async (quiet) => {
    const list = mealsRef.current;
    try {
      for (const m of list) await idb.put("meals", stripMeal(m));
      const gone = savedIds.current.filter((id) => !list.some((m) => m.id === id));
      for (const id of gone) { try { await idb.del("meals", id); } catch { /* already gone */ } }
      await idb.put("meta", { ids: list.map((m) => m.id), at: Date.now() }, "index");
      await idb.put("meta", deletions.current, "deletions");

      /* One automatic snapshot per day, taken on the first save of that day. */
      const lastDay = await idb.get("meta", "lastAutoBackup");
      const today = new Date().toISOString().slice(0, 10);
      if (list.length && lastDay !== today) {
        try {
          await createBackup(list, "automatic");
          await idb.put("meta", today, "lastAutoBackup");
          refreshBackups();
        } catch { /* a failed snapshot must never block the save */ }
      }

      /* Sweep photos nothing points at any more — meals, in-flight writes and
         every stored snapshot all count as "pointing at". */
      const live = new Set([BG_KEY]);   // the background picture belongs to no meal
      for (const m of list) for (const it of m.items) if (it.kind === "image") live.add(imgKey(m.id, it.id));
      for (const b of await idb.getAll("backups")) for (const k of b.imageKeys || []) live.add(k);
      for (const k of await idb.keys("images")) {
        if (live.has(k) || pendingImages.has(k)) continue;
        await idb.del("images", k); dropUrl(k);
      }

      savedIds.current = list.map((m) => m.id);
      setDirty(false);
      setSaveError("");
      refreshUsage();
      if (!quiet) flash("Saved ✓");
    } catch (err) {
      /* A failed autosave used to be swallowed: nothing was written, nothing was
         said, and the header sat on "saving…" indefinitely while you carried on
         believing your work was safe. Whatever else happens, this must be loud. */
      const full = err && (err.name === "QuotaExceededError" || /quota/i.test(err.message || ""));
      setSaveError(full
        ? "This browser's storage is full, so nothing new is being saved."
        : "Couldn't save to this browser's storage.");
      if (!quiet) flash("Save failed — use Download backup to keep a copy.");
    }
  }, [refreshUsage, refreshBackups]);

  useEffect(() => {
    if (!ready || !dirty) return;
    clearTimeout(autoTimer.current);
    autoTimer.current = setTimeout(() => { saveAll(true); }, 1500);
    return () => clearTimeout(autoTimer.current);
  }, [ready, dirty, meals, saveAll]);

  /* ---------- backup file ---------- */
  /* Format stays exactly as the original artifact wrote it — photos inlined as
     data URLs — so files move between the two versions. Pantry and custom temps
     ride along as extra top-level keys the old version simply ignores. */
  const backup = async () => {
    flash("Preparing backup…");
    const out = [];
    for (const m of mealsRef.current) {
      const items = [];
      for (const it of m.items) {
        if (it.kind !== "image") { items.push(it); continue; }
        const { remote, ...rest } = it;
        let src = null;
        try {
          const blob = await idb.get("images", imgKey(m.id, it.id));
          if (blob) src = await blobToDataURL(blob);
        } catch { /* photo unreadable — geometry still exported */ }
        items.push({ ...rest, src });
      }
      out.push({ ...m, items });
    }
    const payload = { app: "cooking-organizer", exported: Date.now(), meals: out, pantry, customTemps };
    const blob = new Blob([JSON.stringify(payload, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "cooking-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    flash("Backup file downloaded.");
  };

  const restoreFile = (file) => {
    const r = new FileReader();
    r.onload = async () => {
      try {
        const data = JSON.parse(r.result);
        if (!Array.isArray(data.meals)) throw new Error("not a cookbook backup");
        const restored = [];
        for (const raw of data.meals) {
          const m = {
            ...raw, id: raw.id || uid(), items: raw.items || [],
            strokes: raw.strokes || [], variants: raw.variants || [],
            ingredients: raw.ingredients || [], notes: raw.notes || "",
          };
          const items = [];
          for (const it of m.items) {
            if (it.kind !== "image") { items.push(it); continue; }
            const key = imgKey(m.id, it.id);
            if (it.src && /^data:/.test(it.src)) {
              const blob = dataURLToBlob(it.src);
              await idb.put("images", blob, key);
              dropUrl(key);
              items.push({ ...it, src: urlFor(key, blob), remote: undefined, drive: undefined, driveWas: it.drive || it.driveWas });
            } else {
              const blob = await idb.get("images", key);
              items.push({ ...it, src: blob ? urlFor(key, blob) : null });
            }
          }
          restored.push({ ...m, items, modified: Date.now() });
        }
        if (data.pantry && data.pantry.have) setPantry({ have: data.pantry.have, custom: data.pantry.custom || [] });
        if (Array.isArray(data.customTemps)) setCustomTemps(data.customTemps);
        resetHistory();
        setMeals(restored);
        touched();
        flash("Backup loaded (" + restored.length + (restored.length === 1 ? " meal)." : " meals)."));
      } catch { flash("That file doesn't look like a cookbook backup."); }
    };
    r.readAsText(file);
  };

  /* ---------- snapshots ---------- */
  const makeSnapshot = async (label) => {
    try {
      await saveAll(true);
      const code = await createBackup(mealsRef.current, label || "manual");
      await refreshBackups();
      return code;
    } catch { flash("Couldn't create a snapshot."); return null; }
  };
  const restoreSnapshot = async (b) => {
    try {
      await createBackup(mealsRef.current, "before restoring " + b.code);
      const restored = [];
      for (const m of b.meals) {
        await Sync.fetchPhotos(m);          // no-op when signed out or already held
        restored.push(await hydrateMeal(m));
      }
      resetHistory();
      setMeals(restored);
      touched();
      await refreshBackups();
      setTab("meals");
      flash("Back as it was: " + restored.length + (restored.length === 1 ? " meal." : " meals."));
    } catch { flash("Couldn't restore that backup."); }
  };

  /* ---------- meal edits ---------- */
  /* `unsynced` marks changes a person made, as opposed to changes that arrived
     from the cloud — otherwise pulling something down would look like a local
     edit and start an endless sync loop. */
  const touched = () => { setDirty(true); unsynced.current = true; };

  /* ---------- Ctrl+Z history ----------
     Every content edit funnels through updateMeal, so that's the one place
     history is recorded. Edits landing within a second of each other coalesce
     into one step — Ctrl+Z takes back the word you typed, not one letter.
     Sync pulls call setMeals directly and so never enter the history; adding,
     deleting and restoring reset it, because undoing across those boundaries
     has its own machinery (tombstones, backup codes) that a plain state swap
     would bypass. */
  const histUndo = useRef([]);
  const histRedo = useRef([]);
  const lastPushAt = useRef(0);
  const resetHistory = () => { histUndo.current = []; histRedo.current = []; lastPushAt.current = 0; };

  const pushHistory = () => {
    const now = Date.now();
    if (now - lastPushAt.current < 1000 && histUndo.current.length) { lastPushAt.current = now; return; }
    lastPushAt.current = now;
    histUndo.current.push(mealsRef.current);
    if (histUndo.current.length > 60) histUndo.current.shift();
    histRedo.current = [];
  };

  /* Meals whose content actually changed get a fresh modified stamp, so sync
     treats an undo as the newest edit instead of pulling the undone version
     straight back down. Untouched meals keep their identity. */
  const applyHistory = useCallback((target, label) => {
    const now = Date.now();
    setMeals((cur) => {
      const curById = new Map(cur.map((m) => [m.id, m]));
      return target.map((m) => (curById.get(m.id) === m ? m : { ...m, modified: now }));
    });
    setDirty(true); unsynced.current = true;
    flash(label);
  }, []);
  const doUndo = useCallback(() => {
    const prev = histUndo.current.pop();
    if (!prev) return;
    lastPushAt.current = 0;                 // the next edit starts a fresh step
    histRedo.current.push(mealsRef.current);
    applyHistory(prev, "Undone (Ctrl+Y redoes).");
  }, [applyHistory]);
  const doRedo = useCallback(() => {
    const next = histRedo.current.pop();
    if (!next) return;
    lastPushAt.current = 0;
    histUndo.current.push(mealsRef.current);
    applyHistory(next, "Redone.");
  }, [applyHistory]);

  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = (e.key || "").toLowerCase();
      if (k !== "z" && k !== "y") return;
      // Modals and cook mode keep their own keys; the paste box especially
      // shouldn't have the whole cookbook lurch beneath it.
      if (e.target && e.target.closest && e.target.closest(".modal-back, .cook, .lightbox")) return;
      e.preventDefault();
      if (k === "y" || e.shiftKey) doRedo(); else doUndo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doUndo, doRedo]);

  const updateMeal = (id) => (fnOrPatch) => {
    pushHistory();
    setMeals((ms) => ms.map((m) => {
      if (m.id !== id) return m;
      const next = typeof fnOrPatch === "function" ? fnOrPatch(m) : { ...m, ...fnOrPatch };
      return { ...next, modified: Date.now() };
    }));
    touched();
  };
  const toggleFav = (id) => updateMeal(id)((m) => ({ ...m, favorite: !m.favorite }));
  const addMeal = (part) => { const m = { ...newMeal(), ...part }; resetHistory(); setMeals((ms) => [...ms, m]); touched(); return m; };
  const keepToTry = (name, link) => {
    const m = addMeal({ name, ...(link ? { link } : {}) });
    setPasteOpen(null);
    offerUndo("“" + m.name + "” is on your To try list.", () => { deletions.current = { ...deletions.current, [m.id]: Date.now() }; setMeals((ms) => ms.filter((x) => x.id !== m.id)); touched(); });
  };

  /* Deleting takes a snapshot first, so the 4-digit code in the toast is a real
     way back rather than a consolation. */
  const reallyDelete = async (meal) => {
    setConfirmDelete(null);
    let code = null;
    try { code = await createBackup(mealsRef.current, "before deleting " + meal.name); await refreshBackups(); }
    catch { /* a failed snapshot must not block the delete the user asked for */ }
    deletions.current = { ...deletions.current, [meal.id]: Date.now() };
    resetHistory();
    setMeals((ms) => ms.filter((m) => m.id !== meal.id));
    touched();
    setTab("meals");
    flash(code ? "Deleted “" + meal.name + "”. It is still in the older state " + code + ", under ⚙ More."
               : "Deleted “" + meal.name + "”.");
  };

  /* A table for a meal's scrapbook. */
  const insertTable = (mealId, table) => {
    const target = mealsRef.current.find((m) => m.id === mealId);
    if (!target) return;
    updateMeal(mealId)((m) => {
      const had = m.items.find((x) => x.kind === "table" && x.title === table.title && (x.headers || []).join() === table.headers.join());
      return { ...m, items: had
        ? m.items.map((x) => (x === had ? { ...x, h: Math.min(420, (x.h || 90) + 34), rows: [...x.rows, ...table.rows] } : x))
        : [...m.items, { id: uid(), kind: "table", ...boardSpot(m), w: Math.min(560, 120 + table.headers.length * 120), h: Math.min(420, 90 + table.rows.length * 34),
          parent: null, title: table.title, headers: table.headers, rows: table.rows }] };
    });
    flash("It's in the scrapbook of " + target.name + ".");
  };

  /* The temperature goes in Notes rather than becoming step 1 — it's a fact
     about the dish, not something you do. */
  const mealFromRecipe = (p) => ({
    ...newMeal(),
    name: p.name, mealType: p.mealType, device: p.device,
    prepTime: p.prepTime, ingredients: p.ingredients, servings: p.servings || null,
    instructions: stepsToText(p.steps),
    notes: p.temp ? "Oven / air fryer: " + p.temp + " °C" : "",
    ...(p.url ? { link: p.url } : {}), ...(p.makes ? { makes: p.makes } : {}),
  });
  /* its picture, by the same helper as the page; the meal is there already and does not wait for it */
  const picFor = async (mealId, address) => {
    if (!address || !Kitchen) return;
    try { await photoOnto(mealId, await Kitchen.picture(address), updateMeal(mealId)); }
    catch { flash("Its picture didn't come. You can add one on its page."); }
  };
  const createFromRecipe = (p, files) => {
    const m = mealFromRecipe(p);
    resetHistory();
    setMeals((ms) => [...ms, m]);
    touched();
    setPasteOpen(null);
    setTab(m.id);
    picFor(m.id, p.image);
    (async () => { for (const x of files || []) { try { await photoOnto(m.id, x, updateMeal(m.id), true); } catch { /* the words are there */ } } })();
  };
  const fillFromRecipe = (p) => {
    const open = mealsRef.current.find((m) => m.id === tab);
    if (!open) return;
    updateMeal(open.id)((m) => ({
      ...m,
      name: m.name && m.name !== "New meal" ? m.name : p.name || m.name, mealType: p.mealType, device: p.device, prepTime: p.prepTime,
      servings: p.servings || m.servings || null,
      ingredients: [...(m.ingredients || []), ...p.ingredients],
      instructions: stepsToText([...stepsOf(m.instructions), ...p.steps]),
      notes: [m.notes, p.temp ? "Oven / air fryer: " + p.temp + " °C" : ""].filter(Boolean).join("\n"),
      ...(p.url ? { link: p.url } : {}), ...(p.makes ? { makes: p.makes } : {}),
    }));
    setPasteOpen(null);
    if (!open.items.some((i) => i.kind === "image")) picFor(open.id, p.image);
    flash("Filled in “" + p.name + "”.");
  };
  const finishedCooking = (id, at, say, mark) => {
    const t = at || Date.now();
    updateMeal(id)((m) => ({ ...m, cookLog: [...(m.cookLog || []).filter((x) => x !== t), t].sort((a, b) => a - b),
      ...(say ? { madeNotes: { ...(m.madeNotes || {}), [t]: say } } : {}), ...(mark ? { rating: mark } : {}) }));
    setCookProgress((p) => (p[id] ? { ...p, [id]: { done: {}, got: {}, at: Date.now() } } : p));
    setCookId(null);
    const m = mealsRef.current.find((x) => x.id === id), n = ((m && m.cookLog) || []).length + 1;
    const wasOn = (shopping.mealIds || []).includes(id);
    if (wasOn) setShopping((s) => ({ ...s, mealIds: (s.mealIds || []).filter((x) => x !== id) }));
    const gone = m ? usedUp(m, pantry).filter((w) => pantry.have[w] <= t + 86400000) : [], had = pantry;
    if (gone.length) setPantry((p) => gone.reduce((q, w) => pantrySet(q, w, false), p));
    offerUndo((n === 1 ? "Written down: the first time you made it." : "Written down: that is " + n + " times now.") + (gone.length ? " Out of the pantry, as used up: " + gone.join(", ") + "." : ""), () => {
      if (wasOn) setShopping((s) => ({ ...s, mealIds: [...new Set([...(s.mealIds || []), id])] }));
      if (gone.length) setPantry((p) => ({ ...p, have: { ...p.have, ...Object.fromEntries(gone.map((w) => [w, had.have[w]])) } }));
      updateMeal(id)((x) => {
        const said = { ...(x.madeNotes || {}) }; delete said[t];
        return { ...x, cookLog: (x.cookLog || []).filter((y) => y !== t), madeNotes: said, ...(mark ? { rating: (m && m.rating) || 0 } : {}) };
      });
    });
  };

  const addToShopping = (id) => {
    const on = (shopping.mealIds || []).includes(id);
    setShopping((s) => ({ ...s, mealIds: on ? (s.mealIds || []).filter((x) => x !== id) : [...new Set([...(s.mealIds || []), id])] }));
    flash(on ? "Off the shopping list." : "On the shopping list, but for what your pantry has.");
  };

  const addStarter = (recipe) => {
    const m = {
      ...newMeal(),
      name: recipe.name, mealType: recipe.mealType, device: recipe.device,
      prepTime: recipe.prepTime,
      ingredients: [...recipe.ingredients], instructions: recipe.instructions,
      fromStarter: recipe.id,   // so the original stops being suggested alongside it
    };
    resetHistory();
    setMeals((ms) => [...ms, m]);
    touched();
    setTab(m.id);
    flash("Added “" + m.name + "” to your meals.");
  };

  /* ---------- photos on your Drive (see PHOTOS ON YOUR DRIVE) ---------- */
  const photosBusy = useRef(false);
  const photosGo = useCallback(async (tell) => {
    if (photosBusy.current || !onDrive()) return;
    photosBusy.current = true;
    const patch = (mealId, itemId, part, edited) => setMeals((ms) => ms.map((m) => (m.id !== mealId ? m : {
      ...m, ...(edited ? { modified: Date.now() } : {}),
      items: m.items.map((x) => (x.id === itemId ? { ...x, ...part } : x)),
    })));
    try {
      const w = photosWaiting(mealsRef.current), up = Shelf.canWrite() ? w.up : [], down = Shelf.canRead() ? w.down : [];
      const of = up.length + down.length;
      let n = 0;
      if (up.length) resetHistory();   // as a sync does: an undo would forget where the photo went
      for (const [m, it] of up) {
        const blob = await idb.get("images", imgKey(m.id, it.id));
        if (blob) {
          const name = (m.name || "Meal").replace(/[\\/:*?"<>|]+/g, " ").slice(0, 80) + " - " + it.id + ".jpg";
          patch(m.id, it.id, { drive: await Shelf.put(blob, name, it.driveWas), driveWas: undefined }, true);
          touched();
        }
        if (tell) tell(++n, of);
      }
      for (const [m, it] of down) {
        const key = imgKey(m.id, it.id);
        pendingImages.add(key);
        try {
          const blob = await Shelf.get(it.drive);
          await idb.put("images", blob, key);
          patch(m.id, it.id, { src: urlFor(key, blob) }, false);
        } finally { setTimeout(() => pendingImages.delete(key), 5000); }
        if (tell) tell(++n, of);
      }
    } finally { photosBusy.current = false; }
  }, []);
  useEffect(() => { window.__addonGo = photosGo; }, [photosGo]);
  useEffect(() => {
    if (!Shelf || !ready) return;
    const w = photosWaiting(meals);
    try { Shelf.tell(w.up.length, w.down.length); } catch { /* My Shelf was closed */ }
  }, [meals, ready]);

  /* My Shelf's Back closes what is open here, then goes to where a meal or a
     page was opened from; from one of the four tabs it leaves (false). */
  const backState = useRef({});
  backState.current = { cookId, pasteOpen, confirmDelete, editId, tab };
  useEffect(() => {
    window.__addonOwnBack = () => {
      const s = backState.current;
      if (document.querySelector(".lightbox")) { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); return true; }
      if (s.confirmDelete) { setConfirmDelete(null); return true; }
      if (s.cookId) {
        const over = document.querySelector(".cook .modal-head .mini-x, .cook .page-large-acts .btn:last-child");
        if (over) over.click(); else setCookId(null);
        return true;
      }
      if (s.pasteOpen) { setPasteOpen(null); return true; }
      const shut = document.querySelector(".modal-head .mini-x");      // a sheet of the meal's own
      if (shut) { shut.click(); return true; }
      if (s.editId && s.editId === s.tab) { setEditId(null); return true; }
      return goBack();
    };
  }, [goBack]);

  const offers = useOffers(), [about, setAbout] = useState("");
  /* ---------- what My Shelf says of the kitchen ----------
     A note in localStorage (cookDoor), read by kitchenDoor in My Shelf's index.html: the coming days' meals by name, how
     much there is to buy, a small picture for tonight and tomorrow, and which meals come from a book. No sign-in and no
     opening of this page is needed for the door on Today to be right in the morning. */
  const thumbs = useRef(new Map());
  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(async () => {
      const byId = new Map(meals.map((m) => [m.id, m])), days = {}, pics = {}, by = {}, small = async (m) => {
        const c = coverOf(m);
        if (!c || !c.src) return "";
        const key = m.id + c.id + c.w + "x" + c.h;
        if (!thumbs.current.has(key)) {
          try {
            const i = await loadImgEl(c.src), s = 132, k = document.createElement("canvas");
            k.width = k.height = s;
            const f = Math.max(s / i.naturalWidth, s / i.naturalHeight), w = i.naturalWidth * f, h = i.naturalHeight * f;
            k.getContext("2d").drawImage(i, (s - w) / 2, (s - h) / 2, w, h);
            thumbs.current.set(key, k.toDataURL("image/jpeg", 0.74));
          } catch { return ""; }
        }
        return thumbs.current.get(key);
      };
      for (let i = 0; i < 8; i++) {
        const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i);
        const k = dayKey(d), L = planned(plan, k, byId);
        if (!L.length) continue;
        days[k] = L.map((x) => (x.words ? { w: x.words } : { id: x.id, n: x.meal.name, min: bare(x.meal) ? 0 : x.meal.prepTime, i: kindPic(x.meal), made: (x.meal.cookLog || []).some((t) => dayKey(new Date(t)) === k) ? 1 : 0 }));
        if (i < 2) for (const x of L) if (x.meal) { const p = await small(x.meal); if (p) pics[x.id] = p; }
      }
      for (const m of meals) if (m.book && m.book.id) (by[m.book.id] = by[m.book.id] || []).push({ id: m.id, n: m.name, ...(m.book.page ? { p: m.book.page } : {}), ...(m.book.en ? { en: m.book.title } : {}) });
      /* what is watched and went on offer this week, two by name, and the last day it holds */
      const news = watchNews(offers, shopping, pantry), off = news.length ? { l: news.slice(0, 2).map(({ w, o }) => ({ w: capFirst(w), s: o.shop, d: o.d, c: o.card ? 1 : 0 })), more: Math.max(0, news.length - 2), end: news.map((x) => x.o.end).sort()[0] } : null;
      try { localStorage.setItem("cookDoor", JSON.stringify({ v: 1, n: meals.length, buy: buying, days, pics, by, ...(off ? { off } : {}) })); } catch { /* no room: the door says only its name */ }
    }, 500);
    return () => clearTimeout(t);
  }, [meals, plan, buying, ready, offers, shopping, pantry]);

  /* My Shelf opens this page on one thing: "recipe:<link>", "cook:<id>" to cook a meal at once, a tab, or a meal's id */
  const arrive = useRef(null);
  arrive.current = (at) => {
    const s = String(at || "");
    if (!s) return;
    setCookId(null);
    if (s.startsWith("recipe:")) { setTab("meals"); setPasteOpen({ url: s.slice(7) }); }
    else if (s.startsWith("cook:")) { const m = mealsRef.current.find((x) => x.id === s.slice(5)); if (m) { setPasteOpen(null); setTab(m.id); setCookId(m.id); } }
    else if (MAIN.includes(s) || mealsRef.current.some((m) => m.id === s)) { setPasteOpen(null); setTab(s); }
  };
  useEffect(() => {
    if (!ready || !IN_SHELF) return;
    window.__addonAt = (at) => arrive.current(at);
    try { arrive.current(window.parent.addonAt("cook")); } catch { /* an older My Shelf */ }
  }, [ready]);

  /* ---------- cloud sync ---------- */
  const syncNow = useCallback(async () => {
    if (!Sync.user) return;
    setSyncing(true);
    try {
      if (onDrive() && (Shelf.canWrite() || Shelf.canRead())) { try { await photosGo(); } catch { /* the strip still says how many wait */ } }
      /* What is edited from here on, a photo's place on Drive among it, is for
         the next sync. The wait lets what was just set be drawn into mealsRef. */
      unsynced.current = false;
      await new Promise((r) => setTimeout(r, 80));
      await saveAll(true);

      const remoteDel = (await Sync.getMeta("deletions")) || {};
      const mergedDel = { ...remoteDel, ...deletions.current };
      for (const id of Object.keys(deletions.current)) {
        const local = mealsRef.current.find((m) => m.id === id);
        await Sync.deleteMeal(id, local ? local.items : []);
      }

      const { data: rows, error } = await Sync.supa.from(T_MEALS).select("id,modified");
      if (error) throw error;
      const remoteById = new Map((rows || []).map((r) => [r.id, r.modified]));
      const localById = new Map(mealsRef.current.map((m) => [m.id, m]));

      const pushed = [];
      for (const m of mealsRef.current) {
        const rm = remoteById.get(m.id);
        if (rm === undefined || (m.modified || 0) > rm) pushed.push(await Sync.pushMeal(m));
      }
      /* only where a photo went to the bucket did the push change a meal; and one edited meanwhile keeps the edit */
      if (pushed.length && !onDrive()) setMeals((ms) => ms.map((m) => pushed.find((p) => p.id === m.id && p.modified === m.modified) || m));

      const wanted = (rows || []).filter((r) => {
        if (mergedDel[r.id] && mergedDel[r.id] > r.modified) return false;
        const lm = localById.get(r.id);
        return !lm || r.modified > (lm.modified || 0);
      }).map((r) => r.id);

      const pulled = [];
      if (wanted.length) {
        const { data: full, error: e2 } = await Sync.supa.from(T_MEALS).select("id,data,modified").in("id", wanted);
        if (e2) throw e2;
        for (const row of full || []) pulled.push(await hydrateMeal(await Sync.pullMeal(row)));
      }

      if (pulled.length || Object.keys(mergedDel).length) {
        // Meals just changed under the history's feet — undoing across a sync
        // would resurrect pre-sync content and push it back up as an "edit".
        if (pulled.length) resetHistory();
        setMeals((ms) => {
          const map = new Map(ms.map((m) => [m.id, m]));
          for (const p of pulled) map.set(p.id, p);
          for (const id of Object.keys(mergedDel)) {
            const m = map.get(id);
            if (m && (m.modified || 0) <= mergedDel[id]) map.delete(id);
          }
          return [...map.values()];
        });
      }

      deletions.current = mergedDel;
      await Sync.setMeta("deletions", mergedDel);

      /* Snapshots, so a 4-digit code means the same thing on every device. */
      try {
        const localBk = await idb.getAll("backups");
        const merged = mergeBackups(localBk, (await Sync.getMeta("backups")) || []);
        const keep = new Set(merged.map((b) => b.code));
        for (const b of localBk) if (!keep.has(b.code)) await idb.del("backups", b.code);
        for (const b of merged) await idb.put("backups", b);
        await Sync.setMeta("backups", merged.slice(0, SYNC_BACKUPS));
        refreshBackups();
      } catch { /* snapshots are a convenience; never fail a sync over them */ }

      await smallSync();

      setDirty(true);
      lastSyncAt.current = Date.now();
      setLastSync(new Date().toLocaleTimeString());
      // Only shout about it when something actually moved; a quiet background
      // sync that found nothing shouldn't interrupt you.
      if (pushed.length || pulled.length) {
        flash("Synced ✓ (" + pushed.length + " up, " + pulled.length + " down)");
      }
    } catch (err) {
      unsynced.current = true;
      lastSyncAt.current = Date.now();   // don't hammer a failing server
      flash("Sync failed: " + (err && err.message ? err.message : "unknown error"));
    } finally {
      setSyncing(false);
      refreshUsage();
    }
  }, [saveAll, smallSync, refreshUsage, refreshBackups]);

  const syncedOnce = useRef(false);
  useEffect(() => {
    if (!ready || !user || syncedOnce.current) return;
    syncedOnce.current = true;
    syncNow();
  }, [ready, user, syncNow]);

  /* Auto-sync. Pressing a button to make your phone and your laptop agree is a
     thing people forget to do, and forgetting looks exactly like data loss. */
  const syncRef = useRef(syncNow);
  syncRef.current = syncNow;

  // After your edits have settled and been saved locally, push them up.
  useEffect(() => {
    if (!ready || !user || dirty || syncing || !unsynced.current) return;
    const id = setTimeout(() => {
      if (unsynced.current && !syncing) syncRef.current();
    }, 3000);
    return () => clearTimeout(id);
  }, [ready, user, dirty, syncing, meals]);

  // Coming back to the tab is the moment another device's changes matter.
  useEffect(() => {
    if (!user) return;
    const onVis = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastSyncAt.current < 30000) return;
      syncRef.current();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("online", onVis);
    };
  }, [user]);

  const cloud = {
    user, syncing, lastSync,
    onSignIn: async (email, pw) => { const u = await Sync.signIn(email, pw); setUser(u); },
    onSignUp: async (email, pw) => { await Sync.signUp(email, pw); },
    onSignOut: async () => { await Sync.signOut(); setUser(null); syncedOnce.current = false; },
    onSyncNow: syncNow,
  };
  const backupsPanel = {
    backups, busy: !ready, signedIn: !!user,
    onCreate: async (label) => {
      const c = await makeSnapshot(label || "manual");
      if (c) flash("Kept, as " + c + ".");
    },
    onRestore: restoreSnapshot,
    onDelete: async (code) => { await idb.del("backups", code); await refreshBackups(); flash("State " + code + " deleted."); },
  };

  const backgroundPanel = {
    background, setBackground, customUrl: customBgUrl,
    onUploadCustom: uploadCustomBg, onClearCustom: clearCustomBg, busy: !ready,
  };

  const cooking = meals.find((m) => m.id === cookId);
  const open = meals.find((m) => m.id === tab);
  const lit = MAIN.includes(tab) ? tab : trail.current.find((x) => MAIN.includes(x)) || "meals";
  const press = (id) => { setCookId(null); setPasteOpen(null); setTab(id); };
  const pressRef = useRef(press);
  pressRef.current = press;

  /* Its tabs in My Shelf's strip on a computer; on a phone they are at the foot
     of this page, and the strip has only the way back. */
  useEffect(() => { window.__addonTab = (id) => pressRef.current(id); }, []);
  useEffect(() => {
    if (!IN_SHELF) return;
    try {
      window.parent.addonHead("cook", narrow ? [] : MAIN.map((id) => ({ id, word: TAB_NAMES[id], i: id === "more" ? "⚙" : "", on: id === lit })));
    } catch { /* My Shelf was closed */ }
  }, [lit, narrow]);

  const signLine = authKnown && !user && html`
    <div className="signline"><span>This device isn't signed in to Cooking: what you add here stays here.</span>
      <button className="btn" onClick=${() => setTab("more")}>Sign in</button></div>`;
  const from = trail.current[trail.current.length - 1] || "meals";
  const fromMeal = meals.find((m) => m.id === from);
  const back = html`
    <button className="btn btn-ghost back" onClick=${() => { if (!goBack()) setTab("meals"); }}>‹ ${
      from === "meals" ? "All meals" : from === "week" ? "The week" : TAB_NAMES[from] || (fromMeal && fromMeal.name) || "Back"}</button>`;
  const weekIds = [...new Set(Array.from({ length: 7 }, (_, i) => { const d = weekStart(0); d.setDate(d.getDate() + i); return plan[dayKey(d)] || []; }).flat())].filter((id) => meals.some((m) => m.id === id));
  const haveCount = Object.values(pantry.have || {}).filter(Boolean).length;

  return html`
    <div className="app" style=${bgStyle}>
      <${Frame} theme=${theme} />
      ${!narrow && !IN_SHELF && html`
        <header className="top">
          <div className="brand">🍳 Cooking</div>
          <nav className="tabs" aria-label="Its pages">
            ${MAIN.map((id) => html`
              <button key=${id} className=${lit === id ? "tab-on" : ""} aria-current=${lit === id ? "page" : undefined} onClick=${() => press(id)}>${TAB_NAMES[id]}</button>`)}
          </nav>
        </header>`}

      ${saveError && html`
        <div className="save-banner">
          <b>${saveError}</b> Your meals are still here in this window, but they aren't being written to
          disk: closing it would lose what you changed last.
          <button className="btn" onClick=${backup}>Download a backup now</button>
          <button className="btn" onClick=${() => saveAll(false)}>Try saving again</button>
        </div>`}

      ${MISSING_FILES.length > 0 && html`
        <div className="missing-banner">
          <b>${MISSING_FILES.join(" and ")}</b> didn't load. Your meals are fine, but
          ${!window.COOK_TEMPS ? " the temperature charts, pantry list and built-in recipes are empty" : ""}
          ${MISSING_FILES.length > 1 ? " and" : ""}
          ${!window.RecipeParser ? " pasting a recipe won't work" : ""}. Reload the page to try again.
        </div>`}

      <${Garland} theme=${theme} />
      ${!ready
        ? html`<div className="loading">Opening your meals…</div>`
        : html`
        <main className=${"page" + (tab === "week" ? " page-wide" : "")}>
          ${!MAIN.includes(tab) && back}
          ${open ? html`
            <${MealDetail} key=${open.id} meal=${open} meals=${meals} update=${updateMeal(open.id)} onDelete=${() => setConfirmDelete(open)}
              have=${haveSet} onFillIn=${() => setPasteOpen({ fill: true })}
              onRead=${Kitchen && Kitchen.read ? async () => {
                const files = [];
                for (const p of recipePages(open)) { const b = await idb.get("images", imgKey(open.id, p.id)); if (b) files.push(b); }
                if (files.length) setPasteOpen({ fill: true, files });
              } : null} onCook=${() => setCookId(open.id)}
              plan=${plan} setPlan=${setPlan} onAddToShopping=${addToShopping} inShopping=${(shopping.mealIds || []).includes(open.id)}
              editing=${editId === open.id} setEditing=${(on) => setEditId(on ? open.id : null)} narrow=${narrow}
              k=${portions[open.id] || 1} setK=${(v) => setPortions((p) => ({ ...p, [open.id]: v }))}
              onMade=${finishedCooking} offerUndo=${offerUndo} />`
          : tab === "week" ? html`
            <${WeekPlan} meals=${meals} plan=${plan} setPlan=${setPlan} onOpen=${setTab} offerUndo=${offerUndo} inShopping=${shopping.mealIds || []}
              onSendToShopping=${(ids) => { setShopping((s) => ({ ...s, mealIds: [...new Set([...(s.mealIds || []), ...ids])] })); setTab("shop"); }} />`
          : tab === "tonight" ? html`
            <${Frag}>
              ${signLine}
              <${Tonight} meals=${meals} plan=${plan} setPlan=${setPlan} have=${haveSet} buy=${buying} shopFor=${(shopping.mealIds || []).filter((id) => meals.some((m) => m.id === id)).length}
                onOpen=${setTab} onCook=${setCookId} onMade=${finishedCooking} onNew=${() => setPasteOpen({})} onGo=${setTab} offerUndo=${offerUndo}
                onTries=${() => { setView((v) => ({ ...v, ...NO_FILTER, made: "try" })); setTab("meals"); }} />
            <//>`
          : tab === "shop" ? html`
            <${ShoppingList} meals=${meals} pantry=${pantry} setPantry=${setPantry} shopping=${shopping} setShopping=${setShopping}
              weekIds=${weekIds} onPantry=${() => setTab("pantry")} onOpen=${setTab} offerUndo=${offerUndo} offers=${offers} onOffers=${(w) => { setAbout(w || ""); setTab("offers"); }} />`
          : tab === "offers" ? html`
            <${OffersPage} offers=${offers} meals=${meals} pantry=${pantry} shopping=${shopping} setShopping=${setShopping} about=${about} setAbout=${setAbout} />`
          : tab === "cookable" ? html`
            <${Cookable} meals=${meals} have=${haveSet} haveCount=${haveCount} onOpen=${setTab} onAddStarter=${addStarter} onPantry=${() => setTab("pantry")} offers=${offers} pantry=${pantry} offMin=${shopping.offMin} />`
          : tab === "pantry" ? html`
            <${Pantry} meals=${meals} pantry=${pantry} setPantry=${setPantry} shopping=${shopping} setShopping=${setShopping} haveCount=${haveCount} offerUndo=${offerUndo} />`
          : tab === "temps" ? html`
            <${TempsTab} meals=${meals} narrow=${narrow} offerUndo=${offerUndo} onInsert=${insertTable} customTemps=${customTemps} setCustomTemps=${setCustomTemps} />`
          : tab === "more" ? html`
            <${MoreTab} meals=${meals} usage=${usage} cloud=${cloud} haveCount=${haveCount} onGo=${setTab}
              look=${{ ...backgroundPanel, theme, setTheme: changeTheme }} older=${backupsPanel}
              onBackup=${backup} onRestoreFile=${restoreFile} />`
          : html`
            <${Frag}>
              <${MealsTab} meals=${meals} view=${view} setView=${setView} narrow=${narrow} onOpen=${setTab} onFav=${toggleFav}
                onNew=${() => setPasteOpen({})} onCook=${setCookId} />
            <//>`}
        </main>`}
      <${Garland} theme=${theme} foot=${true} />

      ${narrow && html`
        <nav className="botbar" aria-label="Its pages">
          ${MAIN.map((id) => html`
            <button key=${id} className=${lit === id ? "tab-on" : ""} aria-current=${lit === id ? "page" : undefined} onClick=${() => press(id)}><i>${TAB_SIGNS[id]}</i>${TAB_NAMES[id]}</button>`)}
        </nav>`}

      ${pasteOpen && html`
        <${AddRecipe} key=${pasteOpen.url || "new"} start=${pasteOpen} onClose=${() => setPasteOpen(null)}
          onCreate=${createFromRecipe} onFill=${fillFromRecipe} fillName=${pasteOpen.fill && open ? open.name : null}
          onWrite=${(name) => { const m = addMeal(name ? { name } : {}); setPasteOpen(null); setTab(m.id); setEditId(m.id); }} onTry=${keepToTry}
          onBuiltIn=${() => { setPasteOpen(null); setTab("cookable"); }}
          onPhotos=${async (name, files) => {
            const m = addMeal({ name });
            setPasteOpen(null); setTab(m.id);
            for (const x of files) { try { await photoOnto(m.id, x, updateMeal(m.id), true); } catch { flash("One of the pictures couldn't be read."); } }
          }} />`}

      ${confirmDelete && html`
        <div className="modal-back" onPointerDown=${(e) => { if (e.target === e.currentTarget) setConfirmDelete(null); }}>
          <div className="modal modal-sm">
            <div className="modal-head"><h3>Delete “${confirmDelete.name}”?</h3></div>
            <p className="sub">
              ${"This removes the meal, its "}
              ${confirmDelete.items.filter((i) => i.kind === "image").length}
              ${confirmDelete.items.filter((i) => i.kind === "image").length === 1 ? " photo" : " photos"}
              ${" and everything on its page"}${Sync.user ? ", on this device and any other you've synced" : ""}.
              An older state is kept first, under ⚙ More, so this can be undone.
            </p>
            <div className="modal-btns">
              <button className="btn btn-danger" onClick=${() => reallyDelete(confirmDelete)}>Delete it</button>
              <button className="btn btn-primary" onClick=${() => setConfirmDelete(null)}>Keep it</button>
            </div>
          </div>
        </div>`}

      <${TimerBar} timers=${timers.timers} stop=${timers.stop} addMinute=${timers.addMinute} />

      ${cooking && html`
        <${CookMode} meal=${cooking} timers=${timers} onClose=${() => setCookId(null)}
          k=${portions[cooking.id] || 1} setK=${(v) => setPortions((p) => ({ ...p, [cooking.id]: v }))}
          progress=${cookProgress} setProgress=${setCookProgress} onFinished=${finishedCooking} />`}

      ${undo
        ? html`
          <div className="toast toast-undo">
            ${undo.message}
            <button onClick=${takeUndo}>Undo</button>
            <button className="toast-x" aria-label="Dismiss" onClick=${() => setUndo(null)}>✕</button>
          </div>`
        : status && html`<div className="toast">${status}</div>`}
    </div>`;
}

/* ------------------------------------------------------------------ */
/*  Crash guard                                                        */
/*  React unmounts the whole tree when a render throws, which shows as  */
/*  a blank white page with no clue what happened. Anything that gets   */
/*  through lands here instead, with the error and a way out.          */
/* ------------------------------------------------------------------ */
class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err, info) { console.error("Cooking hit an error:", err, info); }
  render() {
    if (!this.state.err) return this.props.children;
    return html`
      <div className="crash">
        <h2>Something in the app broke</h2>
        <p>Your meals are safe: this is a display problem, nothing was deleted.</p>
        <pre>${String(this.state.err && this.state.err.message || this.state.err)}</pre>
        ${MISSING_FILES.length > 0 && html`
          <p className="crash-hint">
            <b>Probable cause:</b> ${MISSING_FILES.join(" and ")} ${MISSING_FILES.length > 1 ? "are" : "is"} missing
            from the site. Upload ${MISSING_FILES.length > 1 ? "those files" : "that file"} alongside
            index.html and app.js, then reload.
          </p>`}
        <button className="btn btn-primary" onClick=${() => location.reload()}>Reload the page</button>
      </div>`;
  }
}

/* ------------------------------------------------------------------ */
/*  Mount                                                              */
/* ------------------------------------------------------------------ */
/* Tells the start-up check in index.html that this file parsed and ran. If it
   throws before here, that flag stays unset and the check reports app.js. */
window.__cookbookLoaded = true;

ReactDOM.createRoot(document.getElementById("root")).render(
  html`<${ErrorBoundary}><${CookingOrganizer} /><//>`
);
