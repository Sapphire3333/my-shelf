/* ============================================================
   Cooking — recipe parser
   ------------------------------------------------------------
   Turns a block of text copied off a recipe site into the fields
   this app uses. No AI and no network: it is pattern matching,
   and it says so — everything it works out is shown to you for
   correction before it becomes a meal.

   What it looks for, in order of reliability:
     • an explicit "Ingredients" / "Method" heading  (very reliable)
     • numbered or bulleted steps                    (reliable)
     • a line that looks like "200°C" or "400F"      (reliable)
     • "Prep 10 mins  Cook 25 mins"                  (reliable)
     • otherwise: lines that start with a quantity are
       ingredients, long prose sentences are steps
   ============================================================ */
(function () {

  const UNITS = "g|kg|ml|l|litre|litres|oz|lb|lbs|cup|cups|tsp|teaspoon|teaspoons|tbsp|tablespoon|tablespoons|clove|cloves|pinch|handful|slice|slices|tin|tins|can|cans|packet|packets|pack|bunch|sprig|sprigs|stick|sticks|piece|pieces|dash|knob|splash|rasher|rashers|fillet|fillets|stalk|stalks|head|heads|jar|jars|bottle|bottles|carton|cartons|bag|bags|bulb|bulbs|g|cm";
  const FRACTIONS = "¼|½|¾|⅓|⅔|⅛|⅜|⅝|⅞";

  const ING_HEAD = /^(ingredients?|you(?:'ll)? will need|you'll need|shopping list|for the\b.*)[:\s]*$/i;
  const STEP_HEAD = /^(method|instructions?|directions?|steps?|preparation|how to (?:make|cook) it|to cook)[:\s]*$/i;
  const NOISE = /^(share|save|print|jump to recipe|rate this|advertisement|photograph|photo|image|by |serves?\b\s*\d*$|servings?\b|makes\s+\d|yield|prep(?:aration)?\s*time|cook(?:ing)?\s*time|total\s*time|ready in|nutrition|calories|difficulty|equipment|tags?|cuisine|course|author|published|updated|\d+ comments?|reviews?)/i;

  /* A line that opens with a quantity, a fraction, or "a/an <unit>". */
  const startsWithQuantity = (l) =>
    new RegExp("^(?:\\d+[\\d/.,\\s-]*|" + FRACTIONS + ")\\s*(?:" + UNITS + ")?\\b", "i").test(l) ||
    new RegExp("^(?:a|an|one|two|three|four|half)\\s+(?:" + UNITS + ")\\b", "i").test(l);

  const hasUnit = (l) => new RegExp("\\b\\d+\\s*(?:" + UNITS + ")\\b", "i").test(l);

  /* Lines that open with a cooking instruction are steps however short they are.
     Without this, "Preheat the air fryer to 200C." is too short to survive the
     word-count rule and quietly disappears. */
  const VERBS = /^(?:pre)?(?:heat|bake|roast|fry|air[\s-]?fry|grill|boil|simmer|cook|stir|mix|whisk|beat|fold|add|pour|season|serve|drain|chop|slice|dice|crush|mince|melt|combine|blend|toss|rub|brush|coat|marinate|arrange|place|put|transfer|remove|leave|rest|chill|refrigerate|freeze|garnish|sprinkle|scatter|top|repeat|reduce|cover|uncover|flip|turn|spread|knead|prove|line|grease|preheat|set|bring|return|divide|shape|roll)\b/i;
  const isStepish = (l) => VERBS.test(l.replace(/^\s*(?:step\s*)?\d+[.)]\s*/i, ""));

  /* ---------- individual field finders ---------- */

  function findTemp(text) {
    // °C wins outright.
    let m = text.match(/(\d{2,3})\s*(?:°|º|degrees?|\s)?\s*C\b(?!\w)/);
    if (m && +m[1] >= 50 && +m[1] <= 300) return { c: +m[1], from: "C" };
    // Gas mark, which UK sites love.
    m = text.match(/gas(?:\s*mark)?\s*(\d(?:\s*½)?)/i);
    if (m) {
      const GAS = { "1": 140, "2": 150, "3": 170, "4": 180, "5": 190, "6": 200, "7": 220, "8": 230, "9": 240 };
      const c = GAS[m[1].trim().charAt(0)];
      if (c) return { c, from: "gas" };
    }
    // Fahrenheit, converted and rounded to the nearest 5.
    m = text.match(/(\d{3})\s*(?:°|º|degrees?|\s)?\s*F(?:ahrenheit)?\b(?!\w)/);
    if (m && +m[1] >= 150 && +m[1] <= 550) {
      return { c: Math.round(((+m[1] - 32) * 5 / 9) / 5) * 5, from: "F" };
    }
    return null;
  }

  function findMinutes(text) {
    const grab = (label) => {
      const re = new RegExp(label + "[^\\d]{0,12}(\\d+)\\s*(hours?|hrs?|h|minutes?|mins?|m)\\b", "i");
      const m = text.match(re);
      if (!m) return 0;
      const n = +m[1];
      return /^h/i.test(m[2]) ? n * 60 : n;
    };
    const prep = grab("prep(?:aration)?(?:\\s*time)?");
    const cook = grab("cook(?:ing)?(?:\\s*time)?");
    const total = grab("total(?:\\s*time)?") || grab("ready in");
    if (total) return total;
    if (prep || cook) return prep + cook;
    // Fall back to the largest plain duration mentioned anywhere.
    let best = 0;
    const re = /(\d+)\s*(hours?|hrs?|minutes?|mins?)\b/gi;
    let m;
    while ((m = re.exec(text))) {
      const n = /^h/i.test(m[2]) ? +m[1] * 60 : +m[1];
      if (n > best && n <= 600) best = n;
    }
    return best;
  }

  function findServings(text) {
    const m = text.match(/\b(?:serves|servings?|makes|feeds|yield)\b[^\d]{0,10}(\d+)/i);
    return m ? +m[1] : null;
  }

  function findDevice(text) {
    const t = text.toLowerCase();
    if (/air[\s-]?fry/.test(t)) return "Air fryer";
    if (/slow cooker|crock ?pot/.test(t)) return "Slow cooker";
    if (/\bgrill\b|barbecue|bbq/.test(t)) return "Grill";
    if (/microwave/.test(t)) return "Microwave";
    if (/preheat|(?:heat|turn on)[^.]{0,12}\boven\b|\boven to\b|\bbake\b|\broast\b/.test(t)) return "Oven";
    if (/\bfry\b|\bpan\b|skillet|saucepan|\bhob\b|\bsimmer\b|\bboil\b|\bsauté|saute/.test(t)) return "Stovetop";   // "keep warm in a low oven" is still a pan's work
    if (/\boven\b/.test(t)) return "Oven";
    if (/no[\s-]?cook|no baking|refrigerate until set/.test(t)) return "No-cook";
    return "Stovetop";
  }

  function findMealType(text, name) {
    const t = (name + " " + text).toLowerCase();
    if (/dessert|(?:^|[^n])cakes?\b|cupcake|brownie|cookie|pudding|ice cream|cheesecake|\btarts?\b|\bpies?\b|crumble|mousse/.test(t)) return "Dessert";
    if (/breakfast|pancake|porridge|granola|omelette|scrambled|brunch|waffle/.test(t)) return "Breakfast";
    if (/snack|dip\b|nibbles|popcorn|energy ball|\b(?:quick|banana|soda) ?bread|\bloaf\b|muffin|scone/.test(t)) return "Snack";
    if (/lunch|sandwich|wrap\b|salad\b|soup\b/.test(t)) return "Lunch";
    return "Dinner";
  }

  function findName(lines) {
    for (const l of lines.slice(0, 6)) {
      if (l.length < 4 || l.length > 70) continue;
      if (ING_HEAD.test(l) || STEP_HEAD.test(l) || NOISE.test(l)) continue;
      if (startsWithQuantity(l)) continue;
      // An instruction, not a title. Length matters: "Roast Chicken" is a dish,
      // "Roast the chicken for an hour" is a step, and both start with a verb.
      if (isStepish(l) && l.split(/\s+/).length > 4) continue;
      if (/[.!?]$/.test(l) && l.split(/\s+/).length > 9) continue;   // a sentence, not a title
      return l.replace(/^#+\s*/, "").trim();
    }
    return "";
  }

  /* ---------- ingredient tidy-up ---------- */

  /* "2 cloves of garlic, crushed"  ->  "garlic"
     Used only for pantry matching; the ingredient itself is kept verbatim. */
  function ingredientKey(line) {
    let s = " " + line.toLowerCase() + " ";
    s = s.replace(/\([^)]*\)/g, " ");                                     // "1 cup (225g) butter" is butter
    s = s.split(/,|\(|—| - /)[0];                                  // drop ", finely chopped"
    s = s.replace(new RegExp("\\b(?:" + FRACTIONS + ")", "g"), " ");
    s = s.replace(new RegExp("\\b\\d+(?:[.,/]\\d+)?\\s*(?:" + UNITS + ")\\b", "gi"), " ");   // "225g" in one word
    s = s.replace(/\b\d+([./]\d+)?\b/g, " ");                            // numbers
    s = s.replace(new RegExp("\\b(?:" + UNITS + ")\\b", "gi"), " ");     // units
    s = s.replace(/\b(?:of|a|an|the|fresh|freshly|dried|ground|chopped|finely|roughly|large|small|medium|ripe|raw|cooked|frozen|tinned|canned|free[- ]range|organic|plain|whole|extra|virgin|to taste|optional|for (?:the )?(?:garnish|serving|frying|drizzling)|approx|about)\b/gi, " ");
    s = s.replace(/[^a-z\s-]/g, " ").replace(/\s+/g, " ").trim();
    return s;
  }

  /* The same without the words that say which sort: "unsalted butter" is butter to a pantry, "skinless chicken
     breasts" are chicken breasts, "juice of 1 orange" is an orange. Tried only after the whole name, since a
     pantry may hold smoked paprika and paprika apart. */
  const SORTS = /\b(?:unsalted|salted|semi[- ]?skimmed|skimmed|full[- ]fat|low[- ]fat|reduced|fat|skinless|boneless|skin[- ]on|bone[- ]in|unsmoked|streaky|granulated|caster|golden|demerara|smooth|crunchy|sea|table|rock|kosher|flaky|coarse|fine|all[- ]purpose|light|dark|melted|softened|sliced|diced|grated|peeled|crushed|minced|shredded|toasted|juice|zest|juiced|zested|leaves|leaf|good|quality|unsweetened|sweetened|warm|cold|boiling|hot|lukewarm|heaped|level|generous|small|mild|mature|extra|lean|thick|thin|cut|into|and|or|plus|more|halved|quartered|deseeded|drained|rinsed|beaten|room|temperature|at)\b/gi;
  function looseKey(line) {
    return ingredientKey(line).replace(/\bsmoked (?=bacon|ham)/, "").replace(SORTS, " ").replace(/(^|\s)-+(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
  }

  /* ---------- the main pass ---------- */

  function parseRecipe(raw) {
    const text = String(raw || "").replace(/ /g, " ");
    const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+$/, "").trim()).filter(Boolean);
    if (!lines.length) return null;

    const name = findName(lines);
    const temp = findTemp(text);
    const prepTime = findMinutes(text);
    const servings = findServings(text);

    /* Pass 1 — explicit headings. This is the happy path and by far the most
       accurate, so when we find headings we trust them completely. */
    let ingredients = [], steps = [], usedHeadings = false;
    let section = null;
    for (const l of lines) {
      if (ING_HEAD.test(l)) { section = "ing"; usedHeadings = true; continue; }
      if (STEP_HEAD.test(l)) { section = "step"; usedHeadings = true; continue; }
      if (!section || NOISE.test(l)) continue;
      if (section === "ing") {
        // A numbered line under Ingredients usually means the method started
        // without a heading of its own.
        if (/^\s*(?:step\s*)?\d+[.)]\s+/i.test(l) && l.split(/\s+/).length > 6) { section = "step"; steps.push(l); continue; }
        ingredients.push(l);
      } else {
        steps.push(l);
      }
    }

    /* Pass 2 — no headings, so judge each line on its own merits. */
    if (!usedHeadings || (!ingredients.length && !steps.length)) {
      ingredients = []; steps = [];
      for (const l of lines) {
        if (l === name || NOISE.test(l)) continue;
        const numbered = /^\s*(?:step\s*)?\d+[.)]\s+/i.test(l);
        const bulleted = /^[-•*·]\s+/.test(l);
        const words = l.split(/\s+/).length;
        if (numbered && words > 5) { steps.push(l); continue; }
        if ((startsWithQuantity(l) || hasUnit(l) || bulleted) && words <= 14 && !isStepish(l)) { ingredients.push(l); continue; }
        if (words > 6 || isStepish(l)) steps.push(l);
      }
    }

    const clean = (arr) => arr
      .map((l) => l.replace(/^[-•*·]\s*/, "").replace(/^\s*(?:step\s*)?\d+[.)]\s*/i, "").trim())
      .filter((l) => l.length > 1);

    ingredients = clean(ingredients);
    steps = clean(steps);

    /* Pass 3 — the recipe arrived as one wall of prose. Split it into sentences
       so each instruction gets its own step instead of one giant paragraph. */
    let proseName = "";
    if (steps.length <= 1 && steps.join("").length > 160) {
      const blob = steps[0] || "";
      const sentences = blob.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [];
      const parts = sentences.map((s) => s.trim()).filter((s) => s.length > 1);
      // A short opening sentence with no verb is the dish's name, not a step.
      if (parts.length > 1 && parts[0].split(/\s+/).length <= 6 && !VERBS.test(parts[0])) {
        proseName = parts.shift().replace(/[.!?]+$/, "");
      }
      if (parts.length > 1) steps = parts;
      // Prose hides its ingredients inside the sentences: pull out the
      // "200g dark chocolate" style fragments so at least something is offered.
      if (!ingredients.length) {
        const re = new RegExp("(\\d+[\\d/.,]*\\s*(?:" + UNITS + ")?)\\s+(?:of\\s+)?([a-z][a-z\\s-]{2,30})", "gi");
        const TIMEY = /^(?:minute|minutes|min|mins|hour|hours|hr|hrs|second|seconds|degree|degrees)\b/i;
        const found = new Map();
        let m;
        while ((m = re.exec(blob))) {
          // Stop the noun at the first joining word — "chocolate with 175g butter"
          // must not swallow the rest of the sentence.
          const noun = m[2]
            .replace(/\s+\b(?:with|and|then|until|into|onto|over|under|in|on|to|at|the|a|an|for|from|plus|or|but)\b.*$/i, "")
            .trim();
          if (noun.length < 3 || TIMEY.test(noun)) continue;
          const qty = m[1].trim();
          if (TIMEY.test(noun) || /^\d+$/.test(qty) && noun.split(/\s+/).length > 3) continue;
          found.set(noun.toLowerCase(), (qty + " " + noun).replace(/\s+/g, " "));
        }
        ingredients = [...found.values()].slice(0, 20);
      }
    }

    // A "step" shorter than a clause is nearly always a stray caption.
    steps = steps.filter((s) => s.split(/\s+/).length >= 3 || isStepish(s));

    const instructions = steps.map((s, i) => (i + 1) + ". " + s).join("\n");

    return {
      name: name || proseName || "Pasted recipe",
      mealType: findMealType(text, name),
      device: findDevice(text),
      prepTime: prepTime || 30,
      temp: temp ? temp.c : null,
      tempFrom: temp ? temp.from : null,
      servings,
      ingredients,
      ingredientKeys: ingredients.map(ingredientKey).filter(Boolean),
      steps,
      instructions,
      usedHeadings,
      lineCount: lines.length,
    };
  }

  /* ---------- durations inside a step ---------- */

  /* "roast for 35-40 minutes"  ->  one hit, 35 min, covering that phrase.
     Ranges take the LOWER bound: you want the alarm when it might be ready,
     not once it's certainly overdone. Bare "m" and "s" are deliberately not
     units here — they match far too much ordinary text. */
  const DUR_RE = /(\d+(?:[.,]\d+)?)\s*(?:\s*(?:-|–|—|to)\s*\d+(?:[.,]\d+)?)?\s*(hours?|hrs?|hr|h|minutes?|mins?|min|seconds?|secs?|sec)\b/gi;

  /* Never rounds a compound away: 90 seconds reads "1 min 30 sec", not "2 min". */
  function durationLabel(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h) return h + " h" + (m ? " " + m + " min" : "");
    if (m) return m + " min" + (s ? " " + s + " sec" : "");
    return s + " sec";
  }

  function findDurations(text) {
    const out = [];
    const s = String(text || "");
    DUR_RE.lastIndex = 0;
    let m;
    while ((m = DUR_RE.exec(s))) {
      const n = parseFloat(m[1].replace(",", "."));
      if (!isFinite(n) || n <= 0) continue;
      const unit = m[2].toLowerCase();
      let seconds;
      let label;
      if (/^h/.test(unit)) { seconds = Math.round(n * 3600); label = n + (n === 1 ? " hour" : " hours"); }
      else if (/^m/.test(unit)) { seconds = Math.round(n * 60); label = n + " min"; }
      else { seconds = Math.round(n); label = n + " sec"; }
      if (seconds < 5 || seconds > 24 * 3600) continue;   // not a cooking time
      out.push({ start: m.index, end: m.index + m[0].length, text: m[0].trim(), seconds, label, unit });
    }

    /* "1 hour 20 minutes" arrives as two separate hits. Anyone reading that
       means one timer of eighty minutes, so fold a smaller unit into the larger
       one directly before it. */
    const merged = [];
    for (const hit of out) {
      const prev = merged[merged.length - 1];
      const gap = prev ? s.slice(prev.end, hit.start) : null;
      const finerThanPrev = prev &&
        ((/^h/.test(prev.unit) && /^[ms]/.test(hit.unit)) || (/^m/.test(prev.unit) && /^s/.test(hit.unit)));
      if (prev && finerThanPrev && /^[\s,]*(?:and\s+)?$/i.test(gap)) {
        prev.end = hit.end;
        prev.seconds += hit.seconds;
        prev.text = s.slice(prev.start, prev.end).trim();
        prev.label = durationLabel(prev.seconds);
        continue;
      }
      merged.push(hit);
    }
    return merged;
  }

  /* Splits a step into plain-text and duration pieces so the UI can render the
     durations as something you can tap. */
  function splitByDurations(text) {
    const s = String(text || "");
    const hits = findDurations(s);
    if (!hits.length) return [{ kind: "text", text: s }];
    const parts = [];
    let at = 0;
    for (const h of hits) {
      if (h.start > at) parts.push({ kind: "text", text: s.slice(at, h.start) });
      parts.push({ kind: "time", text: s.slice(h.start, h.end), seconds: h.seconds, label: h.label });
      at = h.end;
    }
    if (at < s.length) parts.push({ kind: "text", text: s.slice(at) });
    return parts;
  }

  /* ---------- quantities, for scaling a recipe ---------- */

  const FRAC_VALUE = { "¼": 0.25, "½": 0.5, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125,
    "⅜": 0.375, "⅝": 0.625, "⅞": 0.875 };
  const SPOONS = /^(?:cups?|tsp|teaspoons?|tbsp|tablespoons?)$/i;

  /* "500 g potatoes"        -> { qty: 500, unit: "g",      rest: "potatoes" }
     "2 cloves garlic, crushed" -> { qty: 2, unit: "cloves", rest: "garlic, crushed" }
     "Salt and pepper"       -> { qty: null, ... }  — nothing to scale, left alone */
  function parseQuantity(line) {
    const s = String(line || "").trim();
    const m = s.match(new RegExp(
      "^(\\d+\\s*[¼½¾⅓⅔⅛⅜⅝⅞]|[¼½¾⅓⅔⅛⅜⅝⅞]|\\d+\\s*/\\s*\\d+|\\d+(?:[.,]\\d+)?(?:\\s*(?:-|–|to)\\s*\\d+(?:[.,]\\d+)?)?)" +
      "\\s*(" + UNITS + ")?\\b\\.?\\s*(?:of\\s+)?(.*)$", "i"));
    if (!m) return { qty: null, unit: "", rest: s, raw: s };

    let qty = 0;
    const q = m[1].trim();
    const fracOnly = q.match(/^([¼½¾⅓⅔⅛⅜⅝⅞])$/);
    const mixed = q.match(/^(\d+)\s*([¼½¾⅓⅔⅛⅜⅝⅞])$/);
    const vulgar = q.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (fracOnly) qty = FRAC_VALUE[fracOnly[1]];
    else if (mixed) qty = parseInt(mixed[1], 10) + FRAC_VALUE[mixed[2]];
    else if (vulgar) qty = parseInt(vulgar[1], 10) / parseInt(vulgar[2], 10);
    else qty = parseFloat(q.split(/-|–|to/i)[0].replace(",", "."));   // a range scales from its lower end
    if (!isFinite(qty) || qty <= 0) return { qty: null, unit: "", rest: s, raw: s };

    return { qty, unit: (m[2] || "").trim(), rest: (m[3] || "").trim(), raw: s };
  }

  /* 0.5 -> "½", 1.5 -> "1½", 0.33 -> "⅓". Cooking is written in fractions and a
     recipe asking for "0.75 tsp" reads like a spreadsheet. */
  function formatQty(n) {
    const whole = Math.floor(n + 1e-9);
    const frac = n - whole;
    const near = (a, b) => Math.abs(a - b) < 0.02;
    let sym = "";
    for (const [ch, v] of Object.entries(FRAC_VALUE)) if (near(frac, v)) { sym = ch; break; }
    if (sym) return (whole ? whole : "") + sym;
    if (near(frac, 0)) return String(whole);
    return String(Math.round(n * 100) / 100);
  }

  /* Keeps units sensible as things grow: 1500 g reads better as 1.5 kg. */
  function tidyUnit(qty, unit) {
    const u = unit.toLowerCase();
    if (u === "g" && qty >= 1000) return { qty: qty / 1000, unit: "kg" };
    if (u === "kg" && qty < 1) return { qty: qty * 1000, unit: "g" };
    if ((u === "ml") && qty >= 1000) return { qty: qty / 1000, unit: "l" };
    if ((u === "l" || u === "litre" || u === "litres") && qty < 1) return { qty: qty * 1000, unit: "ml" };
    return { qty, unit };
  }

  /* the word follows the number: 1 bulb and 2 bulbs, 1 lemon and 2 lemons */
  const COUNTED = /^(?:clove|slice|tin|can|cup|packet|sprig|stick|piece|rasher|fillet|stalk|head|jar|bottle|carton|bag|bulb|teaspoon|tablespoon)s?$/i;
  const many = (w) => (/(?:[^aeiou]o|ch|sh|x|ss)$/i.test(w) ? w + "es" : /[^aeiou]y$/i.test(w) ? w.slice(0, -1) + "ies" : /s$/i.test(w) ? w : w + "s");
  const one = (w) => (/ies$/i.test(w) ? w.slice(0, -3) + "y" : /(?:oes|ches|shes|xes|sses)$/i.test(w) ? w.slice(0, -2) : /[^s]s$/i.test(w) ? w.slice(0, -1) : w);
  function counted(p, n, unit, rest) {
    const was = p.qty > 1, is = n > 1;
    if (was === is) return [unit, rest];
    if (unit) return [COUNTED.test(unit) ? (is ? many(one(unit)) : one(unit)) : unit, rest];
    return [unit, rest.replace(/^([a-z][a-z -]*?)([a-z]+)(?=\s*(?:,|\(|$))/i, (all, before, w) => (/\b(?:of|and|or|with|in|for)\b/i.test(before) || (!was && /s$/i.test(w)) ? all : before + (is ? many(w) : one(w))))];
  }
  function scaleIngredient(line, factor) {
    const p = parseQuantity(line);
    if (p.qty === null) return line;                    // no number to scale
    const t = tidyUnit(p.qty * factor, p.unit);
    /* a cup and a spoon are read in thirds and eighths */
    if (SPOONS.test(t.unit)) {
      const near = [1 / 8, 1 / 3].map((s) => Math.max(s, Math.round(t.qty / s) * s));
      t.qty = Math.abs(near[1] - t.qty) < Math.abs(near[0] - t.qty) - 0.01 ? near[1] : near[0];
    } else if (t.qty >= 20) t.qty = Math.round(t.qty);
    const rest = p.rest.replace(/\(([^()]*)\)/g, (all, inside) => "(" + inside.replace(
      new RegExp("(\\d+(?:[.,]\\d+)?)(\\s*)(" + UNITS + ")\\b", "gi"),
      (m, n, gap, u) => { const x = tidyUnit(parseFloat(n.replace(",", ".")) * factor, u); return formatQty(x.qty >= 20 ? Math.round(x.qty) : x.qty) + gap + x.unit; }) + ")");
    const [unit, thing] = counted(p, t.qty, t.unit, rest);
    return [formatQty(t.qty), unit, thing].filter(Boolean).join(" ");
  }

  /* ---------- a recipe off its own web page ----------
     Most recipe sites carry the recipe a second time in a tidy form made for search engines: schema.org's Recipe, as
     JSON in a script (JSON-LD) or as marks on the page itself (itemprop). fromPage takes the page's HTML, as the door
     fetched it (?ask=recipe in door-function.ts), and answers in parseRecipe's own shape with image, url and site. The
     page is read by a parser that runs nothing and loads nothing. With no tidy form it gives back the page's words, for
     the paste box. */
  function plain(s) {
    const d = new DOMParser().parseFromString(String(s == null ? "" : s).replace(/<(?:br|\/p|\/li|\/div)[^>]*>/gi, "\n"), "text/html");
    return (d.body.textContent || "").replace(/[ \t\u00a0]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  }
  const flat = (v) => plain(v).replace(/\s+/g, " ");
  const listOf = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
  function isoMinutes(v) {
    const m = /^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+)S)?)?$/i.exec(String(v || "").trim());
    return m ? Math.round((+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0)) : 0;
  }
  function findRecipeNode(v, deep) {
    if (!v || typeof v !== "object" || deep > 6) return null;
    if (Array.isArray(v)) { for (const x of v) { const hit = findRecipeNode(x, deep + 1); if (hit) return hit; } return null; }
    if (listOf(v["@type"]).some((t) => /(^|\/)Recipe$/i.test(String(t))) && (v.recipeIngredient || v.ingredients || v.recipeInstructions)) return v;
    for (const k of ["@graph", "mainEntity", "mainEntityOfPage", "itemListElement", "item", "hasPart"]) { const hit = findRecipeNode(v[k], deep + 1); if (hit) return hit; }
    return null;
  }
  function stepsFrom(v) {
    const out = [];
    const sentences = (t) => (t.length > 220 ? (t.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) || [t]).map((s) => s.trim()).filter(Boolean) : [t]);
    const walk = (x, deep) => {
      if (!x || deep > 5) return;
      if (typeof x === "string") { const L = plain(x).split("\n").map((s) => s.trim()).filter(Boolean); out.push(...(L.length === 1 && deep < 2 ? sentences(L[0]) : L)); return; }
      if (Array.isArray(x)) { x.forEach((y) => walk(y, deep + 1)); return; }
      if (x.itemListElement) { walk(x.itemListElement, deep + 1); return; }
      const t = flat(x.text || x.description || x.name);
      if (t) out.push(t);
    };
    walk(v, 0);
    return out.map((s) => s.replace(/^\s*(?:step\s*)?\d+\s*[.):]\s*/i, "").trim())
      .filter((s, i, a) => s.length > 1 && !/^step\s*\d*$/i.test(s) && s !== a[i - 1]);
  }
  function webAddress(v, base) {
    const x = listOf(v)[0], s = x && typeof x === "object" ? x.url || x.contentUrl || x["@id"] : x;
    if (!s) return "";
    try { const u = new URL(String(s), base); return /^https?:$/.test(u.protocol) ? u.href : ""; } catch (e) { return ""; }
  }
  function fromPage(html, url) {
    const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
    const meta = (n) => { const e = doc.querySelector('meta[property="' + n + '"],meta[name="' + n + '"]'); return e ? (e.getAttribute("content") || "").trim() : ""; };
    let site = "";
    try { site = new URL(url).hostname.replace(/^www\./, ""); } catch (e) { /* no address, no site */ }

    let node = null;
    for (const s of doc.querySelectorAll('script[type*="ld+json"]')) {
      let v = null;
      const t = s.textContent.trim().replace(/^<!\[CDATA\[|\]\]>$/g, "");
      try { v = JSON.parse(t); } catch (e) { try { v = JSON.parse(t.replace(/[\u0000-\u001f]+/g, " ").replace(/,\s*([}\]])/g, "$1")); } catch (e2) { /* a broken one is passed by */ } }
      node = findRecipeNode(v, 0);
      if (node) break;
    }
    if (!node) {
      /* the same names, as marks on the page's own words */
      const box = doc.querySelector('[itemtype*="schema.org/Recipe" i]');
      const all = (n) => (box ? [...box.querySelectorAll('[itemprop="' + n + '"]')] : []);
      const val = (e) => (e ? e.getAttribute("content") || e.getAttribute("datetime") || e.getAttribute("src") || e.textContent : "");
      const ing = [...all("recipeIngredient"), ...all("ingredients")].map(val);
      if (ing.length) node = { name: val(all("name")[0]), recipeIngredient: ing, totalTime: val(all("totalTime")[0]), prepTime: val(all("prepTime")[0]), cookTime: val(all("cookTime")[0]),
        recipeYield: val(all("recipeYield")[0]), image: val(all("image")[0]), recipeCategory: val(all("recipeCategory")[0]),
        recipeInstructions: all("recipeInstructions").flatMap((e) => { const li = [...e.querySelectorAll("li,p")]; return (li.length ? li : [e]).map((x) => x.textContent); }) };
    }
    const title = flat(meta("og:title") || (doc.querySelector("title") || {}).textContent || "").replace(/\s+[|–—-]\s+[^|–—-]{2,40}$/, "");
    if (!node) {
      doc.querySelectorAll("script,style,noscript,nav,header,footer,form,button,aside,iframe").forEach((e) => e.remove());
      return { found: false, url, site, name: title, image: webAddress(meta("og:image"), url), text: plain((doc.querySelector("article,main") || doc.body).innerHTML.replace(/<\/(h\d|tr|section|ul|ol)>/gi, "\n")).slice(0, 30000) };
    }
    const ingredients = listOf(node.recipeIngredient || node.ingredients).flatMap((x) => plain(typeof x === "object" ? x.text || x.name : x).split("\n"))
      .map((s) => s.replace(/^[-•*▢☐]\s*/, "").replace(/\s+/g, " ").replace(/\s+,/g, ",").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")")
        /* one plugin's marks: "oil (, peanut or canola)", "(($1.30))", "((Note 3))" */
        .replace(/\(\s*(?:see )?notes?\s*\d*\s*\)/gi, "").replace(/\(\s*\)/g, "").replace(/\(+\s*\$[\d.]+\s*\)+/g, "").replace(/,\s*\$[\d.]+\)/g, ")")
        .replace(/\s*\(,\s*((?:[^()]|\([^()]*\))*)\)/g, ", $1").replace(/\(\(([^()]*)\)\)/g, "($1)").replace(/\s+,/g, ",").replace(/[*†]+(?=\s|,|$)/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
    const steps = stepsFrom(node.recipeInstructions);
    const name = flat(node.name) || title || "A recipe";
    const words = [name].concat(steps).join("\n"), temp = findTemp(words);
    const prep = isoMinutes(node.prepTime), cook = isoMinutes(node.cookTime), total = isoMinutes(node.totalTime);
    /* "4", "4 servings", "serves 4 to 6" are people; "16 cookies" and "1 loaf" say what it makes */
    const yields = listOf(node.recipeYield).map((x) => flat(typeof x === "object" ? x.value : x)).filter((x) => /\d/.test(x));
    const things = yields.find((x) => /[a-z]{3,}/i.test(x) && !/serv|people|person|portion|feeds/i.test(x)) || "";
    const serves = things ? null : /\d+/.exec(yields[0] || "");
    const kind = listOf(node.recipeCategory).map(flat).join(" ");
    return {
      found: true, url, site, name, image: webAddress(node.image, url) || webAddress(meta("og:image"), url),
      mealType: findMealType(kind, name), device: findDevice(words), prepTime: Math.min(999, total || prep + cook || findMinutes(words) || 30),
      temp: temp ? temp.c : null, tempFrom: temp ? temp.from : null,
      servings: serves && +serves[0] > 0 && +serves[0] < 100 ? +serves[0] : null,
      makes: things.replace(/^(?:makes|yields?|serves)\s*:?\s*/i, "").slice(0, 60),
      ingredients, steps, usedHeadings: true,
    };
  }

  /* what Claude read off a photo (kitchenRead in My Shelf's index.html), in parseRecipe's own shape. The photo's own words:
     what it left open is worked out here as for any other text. */
  function fromPhoto(a) {
    const L = (v) => (Array.isArray(v) ? v : []).map((x) => String(x || "").replace(/\s+/g, " ").trim()).filter(Boolean);
    const ingredients = L(a.ingredients), steps = L(a.steps).map((s) => s.replace(/^\s*(?:step\s*)?\d+\s*[.):]\s*/i, "")), name = String(a.name || "").trim();
    const words = [name].concat(steps).join("\n"), temp = findTemp(words), n = parseInt(a.serves, 10), m = parseInt(a.minutes, 10);
    return { photo: true, name: name || "A recipe from a photo", mealType: findMealType("", name), device: findDevice(words), prepTime: m > 0 && m < 1000 ? m : findMinutes(words) || 30,
      temp: temp ? temp.c : null, tempFrom: temp ? temp.from : null, servings: n > 0 && n < 100 ? n : null, makes: "", ingredients, steps, usedHeadings: true };
  }

  /* ---------- cups and °F, in ml, g and °C ----------
     What the recipe says stays; the measure is written behind it in brackets. A cup of something you pour is 240 ml. A
     cup of flour is a weight only a table knows, and how full the cup was nobody does: those say "about". A cup of
     something in neither list is left alone. Nothing is added where the line gives a metric measure already. */
  const POURED = /\b(?:water|milk|buttermilk|cream|stock|broth|juice|wine|beer|oil|vinegar|coffee|tea|sauce|passata|syrup|honey|molasses|treacle|liquid|cider|rum|brandy|sherry|half[- ]and[- ]half|yogh?urt|kefir|puree|purée|ketchup)\b/i;
  const NOT_POURED = /\bcream cheese\b|\bcream of tartar\b|\bmilk (?:powder|chocolate)\b|\b(?:dry|dried|powdered) (?:milk|buttermilk)\b|\bbroth powder\b/i;
  const CUP_G = [[/\b(?:icing|powdered|confectioners'?’?) sugar/i, 120], [/\bbrown sugar|muscovado|demerara/i, 200], [/\bsugar\b/i, 200], [/\b(?:almond|coconut|rye|whole[- ]?wheat|wholemeal) flour|ground almonds/i, 115], [/\bflour\b/i, 125],
    [/\bbutter\b|margarine|shortening|\blard\b/i, 225], [/\bcocoa/i, 90], [/\bcorn ?starch|cornflour/i, 125], [/\brolled oats|\boats\b|oatmeal/i, 90], [/\bcooked rice/i, 175], [/\brice\b/i, 190], [/\bquinoa|couscous|bulgu?r|lentils|dried beans|chickpeas|\bbeans\b/i, 180],
    [/chocolate (?:chips|chunks)|chopped chocolate/i, 170], [/breadcrumbs|panko/i, 60], [/(?:grated|shredded).*cheese|cheese.*(?:grated|shredded)|cheddar|mozzarella/i, 115], [/parmesan/i, 90], [/ricotta|cream cheese|cottage cheese|mascarpone|sour cream/i, 235],
    [/walnuts|pecans|almonds|hazelnuts|cashews|peanuts(?! butter)|\bnuts\b/i, 120], [/peanut butter|tahini|\bjam\b/i, 260], [/raisins|sultanas|cranberries|\bdates\b/i, 150], [/blueberries|raspberries|strawberries|berries/i, 145],
    [/\bpeas\b|sweetcorn|\bcorn\b/i, 145], [/chopped onions?|onions?.*chopped/i, 150], [/shredded coconut|desiccated coconut|coconut flakes/i, 85]];
  const inC = (f) => Math.round(((f - 32) * 5 / 9) / 5) * 5;
  const near = (n) => (n >= 100 ? Math.round(n / 5) * 5 : n >= 20 ? Math.round(n / 5) * 5 : Math.round(n));
  const isAmerican = (lines) => lines.some((l) => /\d\s*(?:°|º|degrees?)?\s*F\b/.test(l) || /\b(?:cups?|ounces?|oz|pounds?|lbs?|quarts?|pints?)\b/i.test(l) || /\bsticks?\b.*butter/i.test(l));
  function stepInC(s) {
    return String(s || "").replace(/(\d{3})(\s*(?:-|–|to)\s*(\d{3}))?\s*(?:°|º|degrees?)?\s*F(?:ahrenheit)?\b(?!\w)(\s*[(/,]\s*(?:about\s*)?\d{2,3}\s*(?:(?:-|–|to)\s*\d{2,3}\s*)?(?:°|º|degrees?)?\s*C\b)?/g, (all, a, _r, b, has, at, whole) => {
      if (has || +a < 150 || +a > 550 || /C\s*[/(,]\s*$/.test(whole.slice(0, at))) return all;
      return all + " (" + inC(+a) + (b ? "–" + inC(+b) : "") + " °C)";
    });
  }
  function inMetric(line) {
    const s = String(line || "");
    if (/\d\s*(?:g|kg|ml|cl|dl|l|grams?|kilos?|litres?|liters?|millilit(?:re|er)s?)\b/i.test(s)) return s;   // it says so itself
    const N = "(\\d+\\s*[¼½¾⅓⅔⅛⅜⅝⅞]|[¼½¾⅓⅔⅛⅜⅝⅞]|\\d+\\s+\\d+\\s*/\\s*\\d+|\\d+\\s*/\\s*\\d+|\\d+(?:\\.\\d+)?)";
    const m = new RegExp("^(\\s*(?:about\\s+)?)" + N + "(?:\\s*(?:-|–|to)\\s*" + N + ")?\\s*[- ]?(cups?|tablespoons?|tbsps?|teaspoons?|tsps?|fl(?:uid)?\\.?\\s*(?:oz|ounces?)|ounces?|oz|pounds?|lbs?|pints?|quarts?|sticks?)\\b\\.?", "i").exec(s);
    if (!m) return s;
    const num = (q) => {
      if (!q) return 0;
      const mix = /^(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(q.trim());
      if (mix) return +mix[1] + mix[2] / mix[3];
      return parseQuantity(q.trim() + " x").qty || 0;
    };
    const a = num(m[2]), b = num(m[3]), u = m[4].toLowerCase(), rest = s.slice(m[0].length);
    if (!a) return s;
    const poured = POURED.test(rest) && !NOT_POURED.test(rest);
    let f = 0, unit = "g", rough = false;
    if (/^cup/.test(u)) { if (poured) { f = 240; unit = "ml"; } else { const hit = CUP_G.find(([re]) => re.test(rest)); if (hit) { f = hit[1]; rough = true; } } }
    else if (/^(tablesp|tbsp)/.test(u)) { if (poured) { f = 15; unit = "ml"; } }
    else if (/^(teasp|tsp)/.test(u)) { if (poured) { f = 5; unit = "ml"; } }
    else if (/^fl/.test(u)) { f = 30; unit = "ml"; }
    else if (/^o/.test(u)) f = 28.35;
    else if (/^(pound|lb)/.test(u)) f = 453.6;
    else if (/^pint/.test(u)) { f = 473; unit = "ml"; }
    else if (/^quart/.test(u)) { f = 946; unit = "ml"; }
    else if (/^stick/.test(u) && /butter|margarine/i.test(rest)) f = 113;
    if (!f) return s;
    const say = (n) => { const x = near(n * f); return x >= 1000 ? { n: String(Math.round(x / 100) / 10), u: unit === "g" ? "kg" : "l" } : { n: String(x), u: unit }; };
    const x = say(a), y = b > a ? say(b) : null;
    return m[0].replace(/\s+$/, "") + " (" + (rough ? "about " : "") + (y && y.u === x.u ? x.n + "–" + y.n : x.n + (y ? " " + x.u + "–" + y.n : "")) + " " + (y ? y.u : x.u) + ")" + rest;
  }
  /* a whole recipe, ready to be kept; what is not American comes back as it was */
  function toMetric(r) {
    if (!isAmerican([].concat(r.ingredients || [], r.steps || []))) return r;
    return { ...r, ingredients: (r.ingredients || []).map(inMetric), steps: (r.steps || []).map(stepInC) };
  }

  /* ---------- what a step needs ----------
     needsOf(steps, ingredients): for each step the ingredients it names, each with its amount. An ingredient is known by
     its name (looseKey) or by a word of it that no other ingredient has: "the chicken" is the chicken thighs, "potatoes"
     the baby potatoes, but "oil" says nothing where there are two oils. A word of the kitchen is no name. It is said once, at the
     first step that names it. */
  const NO_NAME = new Set("large small medium big fresh dried ground chopped sliced powder sauce paste leaves leaf mix water taste baby whole half halves piece pieces extra more warm hot cold cooked raw good free range breast breasts thigh thighs fillet fillets white black red green yellow brown dark light sweet sour plain strong fine finely juice zest stock cube cubes tin tins and with for the of".split(" "));
  const stemOf = (w) => (/ies$/.test(w) && w.length > 4 ? w.slice(0, -3) + "y" : /(?:oes|ches|shes|xes)$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) && w.length > 3 ? w.slice(0, -1) : w);
  const wordsOf = (s) => (String(s || "").toLowerCase().match(/[a-zà-ÿ]+/g) || []).map(stemOf);
  function needsOf(steps, ingredients) {
    const things = ingredients.flatMap((line) => {
      /* "salt and pepper" is two things on one line */
      const key = looseKey(line) || ingredientKey(line), names = key.split(/\s+(?:and|&|or)\s+/).filter(Boolean);
      return names.length ? [{ line, names: names.map((n) => wordsOf(n)).filter((n) => n.length) }] : [];
    });
    const count = new Map();
    things.forEach((t) => new Set(t.names.flat()).forEach((w) => count.set(w, (count.get(w) || 0) + 1)));
    const seen = new Set();
    return steps.map((s) => {
      const text = " " + wordsOf(s).join(" ") + " ", out = [];
      for (const t of things) {
        if (seen.has(t)) continue;
        const whole = t.names.some((n) => text.includes(" " + n.join(" ") + " "));
        const pair = t.names.some((n) => n.some((w, i) => i && text.includes(" " + n[i - 1] + " " + w + " ")));   // "packed brown sugar" is brown sugar
        const part = whole || pair || t.names.some((n) => n.some((w) => w.length > 2 && !NO_NAME.has(w) && count.get(w) === 1 && text.includes(" " + w + " ")));
        if (part) { seen.add(t); out.push(t.line); }
      }
      return out;
    });
  }
  /* what a timer is for, out of its step: "Roast the potatoes" and not "20 min" */
  function stepName(step) {
    const s = String(step || "").replace(/\([^)]*\)/g, " ");
    let part = s.split(/(?<=[.!?;])\s+/).find((x) => findDurations(x).length) || s;
    const hit = findDurations(part)[0];
    let words = hit ? part.slice(0, hit.start) : part;
    words = words.replace(/\b(?:for|about|another|a further|around|approximately|roughly|at least|up to|in|until|then|and|over|on|at)\s*$/i, "").replace(/\b(?:for|about|another|around|at least)\s*$/i, "").replace(/[\s,–-]+$/, "").trim();
    if (words.split(/\s+/).filter(Boolean).length < 1) words = part.replace(/^\W+/, "");
    const w = words.split(/\s+/);
    const say = (w.length > 7 ? w.slice(0, 7).join(" ") + "…" : words) || "Timer";
    return say.charAt(0).toUpperCase() + say.slice(1);
  }
  /* the amounts inside a step's own words, for a recipe read twice over: only a number with a measure to it */
  function scaleInText(text, k) {
    return String(text || "").replace(new RegExp("(\\d+\\s*[¼½¾⅓⅔⅛]|[¼½¾⅓⅔⅛]|\\d+(?:[.,]\\d+)?)(\\s*)(g|kg|ml|cl|l|litres?|cups?|tsp|teaspoons?|tbsp|tablespoons?|cloves?|tins?|cans?|slices?)\\b(?!\\s*(?:°|tin\\b|dish\\b|pan\\b))", "gi"),
      (all, n, gap, u) => scaleIngredient(n + " " + u, k).replace(" ", gap || "") );
  }

  /* ---------- what to buy, added up ----------
     addUp(lines): "250 g potatoes" and "500 g potatoes" are 750 g, "1 lemon" and "2 lemons" are 3, with the parts beside
     the sum. Only what is measured the same way: a tin and 200 g stay two amounts, "1 tin + 200 g". */
  const MEASURE = { g: ["g", 1], gram: ["g", 1], grams: ["g", 1], kg: ["g", 1000], ml: ["ml", 1], l: ["ml", 1000], litre: ["ml", 1000], litres: ["ml", 1000] };
  const SAME_UNIT = { can: "tin", teaspoon: "tsp", tablespoon: "tbsp", lbs: "lb" };
  function addUp(lines) {
    const sums = new Map();
    for (const line of lines) {
      const p = parseQuantity(line);
      if (p.qty === null) continue;
      const u = p.unit.toLowerCase(), m = MEASURE[u], single = u ? one(u) : "", key = m ? m[0] : SAME_UNIT[u] || SAME_UNIT[single] || single;
      const s = sums.get(key) || { n: 0, parts: [], measured: !!m };
      s.n += p.qty * (m ? m[1] : 1);
      s.parts.push(formatQty(p.qty) + (u ? " " + p.unit : ""));
      sums.set(key, s);
    }
    const say = [...sums].map(([key, s]) => {
      if (s.measured) { const t = tidyUnit(s.n, key); return formatQty(t.qty >= 20 ? Math.round(t.qty) : t.qty) + " " + t.unit; }
      return formatQty(s.n) + (key ? " " + (COUNTED.test(key) && s.n > 1 ? many(key) : key) : "");
    }).join(" + ");
    const only = sums.size === 1 ? [...sums.values()][0] : null;
    return { say, parts: only && only.parts.length > 1 ? only.parts.join(" + ") : "" };
  }
  /* the thing itself, as one would write it on a list: "2 cups (about 250 g) flour, sifted" is Flour */
  function thingOf(line) {
    const s = String(line || "").replace(/\([^)]*\)/g, " ").split(/,| - | – |;/)[0];
    const p = parseQuantity(s), t = (p.qty === null ? s : p.rest).replace(/^\s*(?:of|about)\s+/i, "").replace(/\s+/g, " ").trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  window.RecipeParser = {
    parseRecipe, ingredientKey, looseKey, findDurations, splitByDurations,
    parseQuantity, formatQty, scaleIngredient,
    fromPage, toMetric, inMetric, stepInC, isAmerican,
    needsOf, stepName, scaleInText, addUp, thingOf, fromPhoto,
  };
})();
