/* ============================================================
   THIS WEEK'S OFFERS AT MAXIMA AND RIMI
   ------------------------------------------------------------
   Neither shop lets another page read its site, so a job on
   GitHub (.github/workflows/offers.yml, tools/offers/read.py)
   reads both on Tuesday morning, when their week begins, and
   puts one file on the repo's "offers" branch. This page reads
   that file, keeps it in its own storage and works from it
   offline. The file holds the shops' own data and nothing else:
   what is matched and what is watched never leaves this page.

   A row: [shop, id, name, price, old price or 0, percent or 0,
   flags (1 the shop's card, 2 began this week, 4 only in the
   bigger shops), price for a kilo or litre, last day or "",
   the shop's department].

   OFFER_WORDS says how the shops write each pantry word, in
   Latvian. It was read against every food offer of a whole
   week, 2,769 of them; what each word caught wrongly is what
   its second part keeps out. The shop's own name for the thing
   is always shown, so a wrong match can be seen.

   OLD PRICES ARE NEVER SHOWN AS THIS WEEK'S. The shops' week
   runs from Tuesday to Monday: after it only an offer that says
   its own last day stays, till that day.
   ============================================================ */
/* Each pantry word as the shops write it: what the name must hold, what it must not, and the departments it may stand in ("" is any).
   < and > are the edges of a word. Latvian endings are left open where they change. */
const OFFER_WORDS = {
  /* vegetables and fruit */
  "onion": ["<sīpoli>|<sīpols>", "sarkan|marinēt|kaltēt|cept|lok|gredzen|karameliz|puķ", "veg"],
  "red onion": ["sarkanie sīpoli|sīpoli sarkan", "marinēt", "veg"],
  "garlic": ["<ķiploki>|<ķiploks>", "marinēt|kaltēt|granul|malt|pulver|garš|smalcin", "veg"],
  "potato": ["<kartupeļi>", "frī|čips|saldē|biezeņ|cept|saldie|sald\\.|kroket", "veg"],
  "sweet potato": ["batāt|saldie kartupeļi|kartupeļi sald", "čips|frī", "veg"],
  "carrot": ["<burkāni>", "sula|korej|marinēt|saldēt", "veg"],
  "celery": ["selerij", "garšviel|sāls", "veg"],
  "tomato": ["<tomāti>", "ķirš|konserv|sulā|kaltēt|kalt\\.|mērcē|marinēt|smalcin|griezt|mizot|cherry", "veg"],
  "cherry tomato": ["ķirš\\S* ?tomāt|tomāti ķirš|tomāti ķirs|cherry", "konserv|marinēt", "veg"],
  "bell pepper": ["<paprika>", "malt|kaltēt|marinēt|pildīt", "veg"],
  "chilli": ["čili pipar|pipari čili|asie pipari", "mērc|malt|kaltēt", "veg"],
  "courgette": ["cukini|kabač", "marinēt|ikri", "veg"],
  "aubergine": ["baklažān", "marinēt|ikri", "veg"],
  "broccoli": ["brokoļi", "", "veg frozen"],
  "cauliflower": ["ziedkāpost", "marinēt", "veg frozen"],
  "mushroom": ["šampinjon|vēršacis|austersēn", "marinēt|konserv", "veg"],
  "spinach": ["spināt", "", "veg frozen"],
  "lettuce": ["lapu salāti|aisberg|romaine|romiešu salāt|ledus salāt|salātlap|salāti batāvij|salāti lollo|salātu mais|salāti podiņ", "", "veg"],
  "cucumber": ["<gurķi>|<gurķis>", "marinēt|sālīt|konserv|skāb|mazsāl|uzkod|saldsk", "veg"],
  "cabbage": ["<kāposti>|kāpostgalv|<kāposts>", "skāb|zied|marinēt|sautēt|korej|briseles|kimč|kimch|ķīnas", "veg"],
  "leek": ["purav", "", "veg"],
  "peas": ["zirnīši|zaļie zirņi", "konserv|čips", "veg frozen"],
  "sweetcorn": ["kukurūz", "konserv|čips|ciete|pārsl|nūj", "veg frozen"],
  "green beans": ["pākšu pupiņas|pupiņas pākst", "marinēt|konserv", "veg frozen"],
  "spring onion": ["sīpolu? ?lok|<loki>|lociņi", "", "veg"],
  "ginger": ["<ingver", "malt|dzēr|marinēt|tēj|sirup|cepum", "veg"],
  "pumpkin": ["ķirbis|ķirbji", "sēkl|marinēt", "veg"],
  "beetroot": ["<bietes>", "marinēt|čips|skāb", "veg"],
  "lemon": ["<citroni>|<citrons>", "", "veg"],
  "lime": ["<laimi>|<laims>", "", "veg"],
  "orange": ["<apelsīni>|<apelsīns>", "sul", "veg"],
  "apple": ["<āboli>", "kaltēt|čips|sukād|sul", "veg"],
  "banana": ["<banāni>", "kaltēt|čips", "veg"],
  "berries": ["<zemenes>|<avenes>|mellenes|<dzērvenes>|<upenes>|<brūklenes>|<kazenes>|ogu mais", "kaltēt|kaltēt|sīrup|šokolād|pildīj|cukur|mango", "veg frozen"],
  "avocado": ["<avokado>", "eļļa|mērc|gvakamol", "veg"],
  "pineapple": ["ananāsi>|ananāss", "kaltēt|konserv|sīrupā", "veg"],
  "raisins": ["rozīnes", "šokolād|jogurt|glaz", "veg dry sweet"],
  /* meat and fish */
  "chicken breast": ["(vist|cāļ|cāl|broiler)\\S* (krūtiņ\\S*|fil)|krūtiņ\\S* filej", "kaķ|suņ|konserv|naget|kūpin|pīļ|pīl|tītar|desa|šķēl|vārīt|žāvē|sojas|cept|bumbiņ|pārslās|panēj|kraukš|pan\\.", "meat frozen"],
  "chicken thigh": ["(vist|cāļ|cāl|broiler)\\S* (šķiņķ|stilb|augšstilb|kāj|šķiņk)", "kūpin|vārīt|cept", "meat frozen"],
  "chicken wings": ["(vist|cāļ|cāl|broiler)\\S* (pus)?spārn", "kūpin|vārīt|cept", "meat frozen"],
  "beef mince": ["liellop\\S* .*malt|malt\\S* .*liellop", "cūk", "meat frozen"],
  "steak": ["liellop\\S* .*steik|liellop\\S* antrekot|steiks .*liellop|ribeye|striploin", "garšviel|mērc|čips|cūk", "meat"],
  "pork chop": ["cūk\\S* .*karbonād|karbonād\\S* .*cūk|cūkgaļas kakla", "kūpin|žāvē|vītin|kūp| 1\\d\\d ?g", "meat"],
  "bacon": ["<bekons>|<bekona šķēl|<bekona> ", "čips|garš|uzkod|pica|sier", "meat"],
  "sausages": ["<cīsiņi>|<sardeles>|<cīs\\.|grildes", "kaķ|suņ|soj|zirņ", "meat"],
  "ham": ["<šķiņķis>", "pica|pizza|cāļ|vist|čips", "meat"],
  "turkey": ["<tītar", "desa|šķēl|pastēt|pelmeņ|nūdel|cīsiņ|kūpin|vārīt|žāvē|desiņ|sautēt", "meat frozen"],
  "salmon": ["<lasis>|<laša>|<laši>|<lašu>|<lasis,", "ikri|salāt|pastēt|konserv|krēmsier|siers|suši|mērc|zupa|groziņ|smēriņ|burger|pelmeņ|eļļā|kūpin|kūp\\.|žāv|sālīt|šķēl", "fish meat frozen"],
  "white fish": ["<menca|<heks>|<heka>|pangasij|minta|<tilapij", "aknas|ikri|konserv|eļļā|pirkst|krabj|surimi|panēt", "fish meat frozen"],
  "prawns": ["garnel", "čips|garš|smēriņ|olīv|salāt|pelmeņ|krabj|torpedo|panē", "fish meat frozen"],
  "tuna": ["tuncis|tunča|tuncim", "salāt|pastēt|smēriņ", "fish meat tins dry frozen"],
  "tinned tuna": ["tuncis|tunča|tuncim", "salāt|pastēt|smēriņ|svaig|saldēt", "fish meat tins dry"],
  /* dairy and eggs */
  "egg": ["<olas>", "šokolād|paipal|kinder|majonēz|makaron|nūdel|pasta", "dairy"],
  "milk": ["^piens>|^[\\p{L}]+ piens>|^pasteriz\\S* piens", "kokos|kondens|kazas|mandeļ|auzu|sojas|šokolād|pulver|rīsu|iebiezin|rūgušp", "dairy"],
  "butter": ["<sviests>", "zemesriekst|riekst|kakao|kokos|mandeļ|ķiplok|trifel|zaļum", "dairy"],
  "cheese": ["<siers>", "kaus|biezpien|sieriņ|uzkod|krēmsier|svaigais|kazas|grilē|mājas|mocar|mozzar|feta|parmez|brie|kamamb|zilais|nūj|kūpin|mascarp|maskarp|ricot|rikot|čedar|cheddar|burrat|gorgon|tartar|pecorin|džiug|smēr|rīvē", "dairy"],
  "cheddar": ["čedar|cheddar", "čips|uzkod|mērc|kaus|burger|kūpin|trifeļ", "dairy"],
  "parmesan": ["parmezān|parmigiano|grana padano|džiugas|dziugas", "čips|mērc|desa", "dairy"],
  "mozzarella": ["mocarel|mozzarel|mozarel", "pica|pizza|nūjiņ|panēt", "dairy"],
  "feta": ["<feta>|fetaki|fetaksa", "", "dairy"],
  "halloumi": ["hall?oumi|hal+umi|siers grilē|grilēšanas sier", "", "dairy"],
  "cream": ["saldais krējums|kulinārijas krējums|putukrējums|krējums sald", "aerosol|skāb|augu", "dairy"],
  "sour cream": ["skāb\\S* krējum|krējums skāb", "čips|garš|mājas siers|sier", "dairy"],
  "yoghurt": ["jogurts> .*(bez piedev|natur|grieķ|turku|balt)|(bez piedev|natur|grieķ|turku)\\S* .*jogurt|^jogurts [\\d,]+%", "dzeram|saldēt|<ar>|persik|ogu|vaniļ", "dairy"],
  "cream cheese": ["krēmsier|svaigais siers|philadelphia|krēm\\. ?sier", "mozzar|mocar|milka", "dairy"],
  /* grains and bread */
  "rice": ["<rīsi>", "galet|plācen|uzpūst|deser|šokol", "dry"],
  "pasta": ["<makaroni>|<makar\\.|pasta .*(penne|fusil|farfal)|penne|fusilli|farfalle", "gatav|ar sier|mērcē|spag|nūdel|ķiplok", "dry"],
  "spaghetti": ["spageti|spaghetti", "mērc|maggi|garšviel|maisījum|makaronu vai", "dry"],
  "noodles": ["<nūdeles>", "ātr|garš|maggi|proteīn|mivina|rollton", "dry"],
  "couscous": ["kuskus", "salāt", "dry"],
  "quinoa": ["kvinoj|kinoj|quinoa", "čips|galet|milti|mais\\.|lēcu", "dry"],
  "bread": ["maize>", "sausmaiz|grauzd|rīvmaize|putnu|ķiplok|saldē", "bread"],
  "tortilla": ["tortil", "čips", "dry bread"],
  "flour": ["<milti>|kviešu milti", "mandeļ|kokos|ciete|pankūk|amarant|auzu|rīsu|griķu|zirņu|kvinoj", "dry"],
  "breadcrumbs": ["rīvmaize|panko", "", "dry bread"],
  "oats": ["auzu pārslas|pārslas auzu|auzu pārsl", "batoniņ|cepum|putra", "dry"],
  "pizza base": ["pic\\S* (pamat|mīkl)|mīkla .*pic|pizz\\S* (pamat|mīkl)", "", ""],
  /* tins, jars, dry goods */
  "chopped tomatoes": ["(smalcin|griezt|sasmalcin|mizot)\\S* tomāt|tomāt\\S* .*(savā sulā|smalcin|griezt|mizot|gabaliņ)", "marinēt", "tins dry"],
  "tomato puree": ["tomātu (pasta|biezen)", "", "tins dry"],
  "passata": ["pas+ata|tomātu biezenis passata", "", "tins dry"],
  "coconut milk": ["kokos\\S* piens", "dzēriens|dzēr\\.", "tins dry"],
  "chickpeas": ["aunazirņ|turku zirņ", "humus|hummus|čips", "tins dry"],
  "black beans": ["melnās pupiņas|pupiņas melnās", "", "tins dry"],
  "kidney beans": ["sarkanās pupiņas|pupiņas .*sarkan", "", "tins dry"],
  "lentils": ["<lēcas>", "čips|zupa", "tins dry"],
  "baked beans": ["pupiņas .*tomātu mērc", "", "tins dry"],
  "stock cube": ["buljon", "zupa", "dry tins"],
  "peanut butter": ["zemesriekst\\S* (sviest|krēm|pasta)", "", "dry sweet tins"],
  "honey": ["<medus>", "kūka|cepum|sinep|sīrup|konfek|garš|riekst|dzēr|maiz|kraukš|pārsl|tēja", "dry sweet"],
  "olives": ["<olīvas>", "eļļa", "tins dry"],
  "tinned sweetcorn": ["kukurūza", "čips|ciete|pārsl|nūj|milt|galet|popkorn|uzkod|putraim", "tins dry"],
  /* sauces and oils */
  "olive oil": ["olīv\\S* ?eļļa|olīveļļa|eļļa .*olīv", "sard|tunc|tunč|siļķ|šprot|paprik|tomāt", "dry"],
  "vegetable oil": ["(saulespuķu|rapšu|augu) eļļa|eļļa (saulesp|rapš)", "sard|tunc|tunč|siļķ|šprot|tomāt", "dry"],
  "soy sauce": ["soj\\S* mērc", "nūdel", "dry"],
  "vinegar": ["<etiķis>|<etiķa", "balzam|balsam|uzlējum", "dry"],
  "balsamic vinegar": ["balzam\\S* ?etiķ|balsam\\S* etiķ|etiķis .*(balzam|balsam)|balzamiko|balsamico", "", "dry"],
  "ketchup": ["kečup", "čips|kečupēz", "dry"],
  "mayonnaise": ["majonēze", "", "dry dairy"],
  "mustard": ["<sinepes>", "", "dry"],
  "hot sauce": ["čil\\S* mērc|mērce .*čil|asā mērce|tabasco|sriracha", "pupiņ", "dry"],
  "worcestershire sauce": ["vuster|worcester", "", "dry"],
  "sesame oil": ["sezam\\S* eļļa|eļļa .*sezam", "", "dry"],
  "fish sauce": ["zivju mērce", "", "dry"],
  "curry paste": ["karija past|curry past|pasta .*(karij|curry)", "", "dry"],
  "pesto": ["pesto", "čips|desa|siers|tortel|smēriņ", "dry tins"],
  /* baking */
  "sugar": ["<cukurs>|cukurs", "vaniļ|vanil|pūder|brūn|niedru|želej|kanēļ|bez cukur|kokos", "dry"],
  "brown sugar": ["brūn\\S* .*cukur|cukurs .*(brūn|niedr)|niedru .*cukur", "", "dry"],
  "baking powder": ["cepamais pulver|cepampulver", "", "dry"],
  "bicarbonate of soda": ["(dzeramā|pārtikas|cepamā) soda", "", "dry"],
  "yeast": ["<raugs>", "", "dry dairy"],
  "vanilla": ["vaniļ\\S* (ekstrakt|pākst|cukur|aromāt)|vanilīn", "saldēj|jogurt|pudiņ|miltu|kēks", "dry"],
  "cocoa powder": ["kakao pulver|<kakao> (bez|[\\d]|tumš|natur)", "dzēr|batoniņ|proteīn", "dry hot"],
  "chocolate": ["šokolāde>|^šok\\. ", "dzēr|karstā|konfek|batoniņ|cepum", "sweet"],
  "icing sugar": ["pūdercukur|cukurs pūder", "", "dry"],
  "cornflour": ["<ciete>", "", "dry"],
  /* spices and herbs */
  "salt": ["<sāls>", "vannas|garšviel|ķiplok|riekst|čips|mazsāl|trauku|mērc|mazāk", "dry"],
  "black pepper": ["melnie pipari|pipari .*melni|melnie .*pipar", "", "dry"],
  "paprika": ["paprika .*(malt|sald)|(malt|sald)\\S* paprika", "kūpin|marinēt|čips|grilēt", "dry"],
  "smoked paprika": ["kūpin\\S* paprik|paprika .*kūpin", "čips|desa", "dry"],
  "chilli flakes": ["čil\\S* .*pārsl", "", "dry"],
  "chilli powder": ["čil\\S* .*malt|malt\\S* .*čil", "mērc", "dry"],
  "cumin": ["kumīn|romiešu ķimen", "", "dry"],
  "coriander seed": ["koriandr", "svaig|podiņ", "dry"],
  "turmeric": ["kurkum", "dzēr|tēja|etiķ", "dry"],
  "curry powder": ["<karijs>|<karija> (garšv|pulv|mais)", "mērc|pasta|zupa", "dry"],
  "garam masala": ["garam masala", "mērc", "dry"],
  "cinnamon": ["<kanēlis>|kanēļa (nūj|stand|malt)", "", "dry"],
  "nutmeg": ["muskatrieks", "", "dry"],
  "oregano": ["oregano|raudene", "čips|mērc|eļļ|grauz", "dry veg"],
  "basil": ["<baziliks?>", "mērc|eļļ|sier", "dry veg"],
  "thyme": ["timiān", "mērc|eļļ|tēja", "dry veg"],
  "rosemary": ["rozmarīn", "mērc|eļļ|grauz|čips|maiz", "dry veg"],
  "bay leaf": ["lauru lap", "", "dry"],
  "mixed herbs": ["garšaugu mais|itāļu garšaug|provansas", "mērc|čips", "dry"],
  "garlic powder": ["ķiplok\\S* .*(granul|malt|pulver)", "čips|grauz|mērc", "dry"],
  "onion powder": ["sīpol\\S* .*(granul|malt|pulver)", "čips|grauz|mērc", "dry"],
  "ginger powder": ["ingver\\S* .*malt|malt\\S* ingver", "", "dry"],
  "cayenne": ["kajēn", "", "dry"],
  "all-purpose seasoning": ["universāl\\S* garšv|vegeta", "", "dry"],
  /* what many buy every week, beside the pantry's own words */
  "coffee": ["kafija>|kafijas pupiņ|<kafija", "dzēr|latte|krējum|piena|sīrup|filtr|saldēj|konfek|proteīn", "hot dry"],
  "tea": ["<tēja|<tējas", "dzēr|ledus|krūz", "hot dry"],
  "cottage cheese": ["^biezpiens>|graudains biezpiens|<biezpiens .*%", "sieriņ|krēms|ar ", "dairy"],
  "kefir": ["<kefīrs", "", "dairy"],
  "juice": ["<sula>|<nektārs>|<sula ", "bērz|dzēriens", "drink"],
  "water": ["minerālūdens|<ūdens>|dzeramais ūdens", "ar garš|aromat", "drink"],
  "crisps": ["čipsi>|<čips", "banān|ābol|kokos|kaln", "sweet dry"],
  "ice cream": ["<saldējums|<saldēj\\.", "", "frozen"],
  "biscuits": ["<cepumi>|<cepums>", "suņ", "sweet bread"],
  "muesli": ["<musli|granola|brokastu pārsl", "batoniņ", "dry"],
  "jam": ["<ievārījum|<džems", "", "dry tins sweet"],
  "dumplings": ["<pelmeņi", "", "frozen"],
  "salami": ["salami", "pica|čips", "meat"]
};

window.CookOffers = (() => {
  const re = (s) => (s ? new RegExp(s.replace(/</g, "(?<!\\p{L})").replace(/>/g, "(?!\\p{L})"), "iu") : null);
  const RULES = new Map(Object.entries(OFFER_WORDS).map(([w, [yes, no, where]]) => [w, { yes: re(yes), no: re(no), where: where ? where.split(" ") : null }]));
  const NEVER = re("ziepes|šampūn|ķermeņ|kosmēt|komplekts|kaķ|suņ|rotaļ|dušas|zobu");   // whatever the word
  const SHOPS = { M: "Maxima", R: "Rimi" }, CARD = 1, NEW = 2, BIG = 4, STEPS = [15, 20, 30, 40, 50], MIN = 30;
  const day = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const after = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return day(d); };
  /* where the file lies: beside this page's own repo. Anywhere but there, a file of that name in this folder */
  const url = () => {
    const h = location.hostname.match(/^([\w-]+)\.github\.io$/), r = location.pathname.split("/")[1];
    return h && r ? "https://raw.githubusercontent.com/" + h[1] + "/" + r + "/offers/offers.json" : "offers.json";
  };
  const good = (f) => !!(f && f.v === 1 && /^\d{4}-\d\d-\d\d$/.test(f.week) && f.shops && Array.isArray(f.rows) && f.rows.every((r) => Array.isArray(r) && r.length > 9 && SHOPS[r[0]] && typeof r[2] === "string"));

  /* A week's file made ready to ask. now is a day, "2027-01-05" */
  function book(file, now) {
    if (!good(file)) return null;
    now = now || day(new Date());
    /* a shop that did not answer this week keeps the rows of the day it did */
    const weekOf = (s) => { const d = file.shops[s]; if (!d) return ""; const x = new Date(d.read + "T12:00:00"); x.setDate(x.getDate() - ((x.getDay() + 5) % 7)); return day(x); };
    const wk = { M: weekOf("M"), R: weekOf("R") }, live = { M: wk.M && now < after(wk.M, 7), R: wk.R && now < after(wk.R, 7) };
    const rows = file.rows.filter((r) => !NEVER.test(r[2]) && (r[8] ? r[8] >= now : live[r[0]]));
    const seen = new Map();
    const say = (r) => ({ s: r[0], shop: SHOPS[r[0]], id: r[0] + r[1], n: r[2], p: r[3], w: r[4], d: r[5], card: !!(r[6] & CARD), nw: !!(r[6] & NEW) && live[r[0]], big: !!(r[6] & BIG), u: r[7], till: r[8], end: r[8] || after(wk[r[0]], 6) });
    /* A word to the rows that are it. A pantry word by its rule; another, typed in Latvian, by the rule it fits, and
       else by its own letters: every part of it at the start of a word, its ending left open. */
    const rowsFor = (word) => {
      const w = String(word || "").toLowerCase().trim();
      if (!w) return [];
      if (!seen.has(w)) {
        let rule = RULES.get(w);
        if (!rule) for (const q of RULES.values()) if (q.yes.test(w) && !(q.no && q.no.test(w))) { rule = q; break; }
        const parts = rule ? null : w.split(/[^\p{L}\d]+/u).filter((x) => x.length > 2).map((x) => re("<" + (x.length > 4 ? x.slice(0, -1) : x)));
        seen.set(w, rows.filter((r) => (rule ? rule.yes.test(r[2]) && !(rule.no && rule.no.test(r[2])) && (!rule.where || rule.where.includes(r[9])) : parts.length > 0 && parts.every((x) => x.test(r[2])))).map(say)
          .sort((a, b) => b.d - a.d || a.p - b.p));
      }
      return seen.get(w);
    };
    const of = (word, min) => rowsFor(word).filter((o) => o.d >= (min == null ? MIN : min));
    return {
      of,
      news: (word, min) => of(word, min).filter((o) => o.nw),
      /* the best of each shop, the better one first */
      best: (word, min) => { const L = of(word, min); return ["M", "R"].map((s) => L.find((o) => o.s === s)).filter(Boolean).sort((a, b) => b.d - a.d || a.p - b.p); },
      count: rows.length, live, read: { M: (file.shops.M || {}).read || "", R: (file.shops.R || {}).read || "" },
      old: !live.M && !live.R, end: after(file.week, 6),
    };
  }
  const euro = (n) => n.toFixed(2).replace(/\.00$/, "") + " €";
  const date = (iso) => { const d = new Date(iso + "T12:00:00"); return isNaN(d) ? "" : d.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]; };
  /* the file, off the net when it is time to look again: a new week, or six hours since the last look */
  async function fetchFile() {
    const r = await fetch(url(), { cache: "no-store" });
    if (!r.ok) throw new Error("no offers file (" + r.status + ")");
    const f = await r.json();
    if (!good(f)) throw new Error("the offers file is not one");
    return f;
  }
  return { book, good, url, fetchFile, euro, date, day, STEPS, MIN, words: Object.keys(OFFER_WORDS) };
})();
