"""Reads this week's food offers off the two shops' own public pages and writes
one file the cooking add-on reads. Run by .github/workflows/offers.yml, or here:

    python tools/offers/read.py OUT.json [LAST.json]

OUT is written only when at least one shop answered with a believable number of
offers; a shop that did not answer keeps its rows and its own date from LAST, so
the page can say how old they are. LAST also says what is new at Rimi, which
prints no start date: new is what last week's file did not have. Maxima prints
the days an offer runs, and new there is what began this week. A second run in
the same week keeps what the first one called new.

One request at a time with a pause between, nothing signed in to, nothing sent
but the page number. `python tools/offers/read.py --test` tries the reading on
two made-up cards and asks no shop anything.

The file: {v, week (its Tuesday), shops: {M: {read, n}, R: {read, n}}, rows}.
A row: [shop, id, name, price, old price or 0, percent or 0, flags, price for a
kilo or a litre, last day or "", kind]. Flags: 1 needs the shop's card, 2 began
this week, 4 only in the bigger shops. Kind is the shop's own department, one of
KINDS.
"""
import datetime
import gzip
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36"
KINDS = {  # Maxima's department in its page's address, Rimi's in its shelf number
    "augli-un-darzeni": "veg", "piena-produkti-un-olas": "dairy", "gala-un-galas-izstradajumi": "meat",
    "zivis-un-zivju-izstradajumi": "fish", "kulinarija": "ready", "konditoreja": "cake", "maize": "bread",
    "saldeta-partika": "frozen", "saldumi": "sweet", "bakaleja": "dry", "konservacija": "tins",
    "kafija-kakao-teja": "hot", "bezalkoholiskie-dzerieni": "drink"}
RIMI = {"SH-2": "veg", "SH-11": "dairy", "SH-6": "meat", "SH-7": "bread", "SH-12": "frozen",
        "SH-13": "sweet", "SH-4": "dry", "SH-5": "drink", "SH-16": "ready"}
CARD, NEW, BIG = 1, 2, 4


def get(url, data=None, extra=None):
    h = {"User-Agent": UA, "Accept-Encoding": "gzip", "Accept-Language": "lv,en;q=0.8"}
    h.update(extra or {})
    for go in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=h), timeout=40) as r:
                raw = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    raw = gzip.decompress(raw)
                return raw.decode("utf-8", "replace")
        except OSError:
            if go == 2:
                raise
            time.sleep(4 * (go + 1))


def text(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def num(s):
    try:
        return round(float(str(s).replace(",", ".").replace(" ", "")), 2)
    except ValueError:
        return None


def tuesday(day):
    return day - datetime.timedelta(days=(day.weekday() - 1) % 7)


def off(price, was):
    """The percent, or 0 when the two are no discount anyone gives."""
    p = round((1 - price / was) * 100) if price and was and was > price else 0
    return p if 3 <= p <= 75 else 0


def days(s, today):
    """'29.12. - 04.01.2027.' as two dates. The year stands on the last one only."""
    m = re.findall(r"(\d\d)\.(\d\d)\.(\d{4})?", s or "")
    if len(m) < 2:
        return None, None
    y = int(m[-1][2] or today.year)
    end = datetime.date(y, int(m[-1][1]), int(m[-1][0]))
    a = datetime.date(int(m[0][2] or y), int(m[0][1]), int(m[0][0]))
    return (a if a <= end else a.replace(year=a.year - 1)), end


def maxima_cards(t, kind, week, today):
    out = []
    for ch in re.split(r'<div class="col-third offer-item"', t)[1:]:
        m = re.search(r'data-product-id="(\d+)"', ch)
        nm = re.search(r'class="item-title-text[^"]*">(.*?)</div>', ch, re.S)
        cls = re.search(r'<div class="item ([^"]*)"', ch)
        cls = cls.group(1) if cls else ""
        if not m or not nm or "pd-sku" in cls:      # a whole group of goods, with no price of its own
            continue
        name = text(nm.group(1))
        new = re.search(r'item-price-new.*?class="price-value">\s*(\d+)\s*</div>(?:.*?class="cents-value">\s*(\d+))?', ch, re.S)
        price = num(new.group(1) + "." + (new.group(2) or "00")) if new else None
        if not price:
            continue
        old = re.search(r'info-old-price.*?class="price-value">\s*([\d, ]+?)\s*</div>', ch, re.S)
        was = num(old.group(1)) if old else None
        if was is None:                             # with the card, the ordinary price stands somewhere else
            r = re.search(r'item-price-regular.*?class="price-value">\s*(\d+)\s*</div>(?:.*?class="cents-value">\s*(\d+))?', ch, re.S)
            was = num(r.group(1) + "." + (r.group(2) or "00")) if r else None
        dv = re.search(r'class="discount-value">\s*(-?\s*\d+)\s*%', ch)
        pct = abs(int(dv.group(1).replace(" ", ""))) if dv else off(price, was)
        iv = re.search(r'data-dates-interval="([^"]*)"', ch)
        a, b = days(iv.group(1) if iv else "", today)
        if b and b < today:
            continue
        # the price for a kilo stands in the name, sometimes twice: it reads better beside the price
        u = re.search(r"\(((?:no )?[\d.,]+ ?€/[^);]*)", name)
        name = re.sub(r"\s*\((?:no )?[\d.,]+ ?€/[^)]*\)(?:;\s*\([^)]*\))?", "", name).strip()
        shops = re.findall(r'data-alt="Prece pieejama MAXIMA (X+) veikalos"', ch)
        fl = (CARD if "paldies-card" in cls else 0) | (NEW if a and a >= week else 0) | (BIG if shops and "X" not in shops else 0)
        out.append(["M", m.group(1), name, price, was if pct and was and was > price else 0, pct, fl,
                    text(u.group(1)) if u else "", b.isoformat() if b else "", kind])
    return out


def rimi_cards(t, kind):
    out = []
    for ch in re.split(r"data-gtm-eec-product=", t)[1:]:
        m = re.match(r"'(\{.*?\})'", ch, re.S)
        try:
            j = json.loads(html.unescape(m.group(1))) if m else None
        except ValueError:
            j = None
        if not j or not j.get("name"):
            continue
        ch = ch[:9000]
        x = text(ch)
        old = re.search(r"Regulārā cena:?\s*([\d,]+)", x)
        was = num(old.group(1)) if old else None
        unit = re.search(r"Cena par vienību:?\s*([\d,]+ €/\S+)", x)
        unit = unit.group(1) if unit else ""
        price = num(j.get("price"))
        # what the card SHOWS is the price to go by: for goods sold by weight the
        # number behind it is one usual portion's (0.4 kg), not a kilo's
        vis = re.search(r"(\d+\.\d\d) €", x[x.find(">") + 1:])
        if vis:
            price = num(vis.group(1))
        card = False
        lab = re.search(r'class="price-label"\s*(?:title="([^"]*)")?.*?class="major">\s*(\d+)\s*</span>.*?class="cents">\s*(\d+)', ch, re.S)
        if lab:                                     # a label over the picture: the offer's own price
            lp = num(lab.group(2) + "." + lab.group(3))
            card = bool(re.search(r"Mans ?Rimi", lab.group(1) or ""))
            if lp is not None and price and lp < price:
                was, price = price, lp
            lu = re.search(r'class="price-per-unit">\s*([^<]+?)\s*<', ch[lab.start():lab.start() + 1500])
            if lu:
                unit = text(lu.group(1))
        if not price:
            continue
        pct = off(price, was)
        out.append(["R", str(j["id"]), text(j["name"]), price, was if pct else 0, pct, CARD if card else 0, unit, "", kind])
    return out


def maxima(week, today):
    page = get("https://www.maxima.lv/piedavajumi")
    ids = {}
    for i, slug in re.findall(r'class="lv-filter-category[^"]*"[^>]*?data-id="(\d+)" data-slug="([^"]+)"', page):
        if slug in KINDS:
            ids[slug] = i
    out, seen = [], set()
    for slug, i in ids.items():
        at = 0
        while at < 1500:
            body = urllib.parse.urlencode({"offset": at, "limit": 60}).encode()
            t = get("https://www.maxima.lv/ajax/salesloadmore?categories%5B%5D=" + i, body,
                    {"X-Requested-With": "XMLHttpRequest", "Referer": "https://www.maxima.lv/piedavajumi",
                     "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"})
            try:
                t = json.loads(t).get("html") or ""
            except ValueError:
                pass
            n = len(set(re.findall(r'data-product-id="(\d+)"', t)))
            if not n:
                break
            for r in maxima_cards(t, KINDS[slug], week, today):
                if r[1] not in seen:
                    seen.add(r[1])
                    out.append(r)
            at += n
            time.sleep(0.4)
        print("maxima", slug, len(out), flush=True)
    return out


def rimi(week, today):
    out, seen = [], set()
    for code, kind in RIMI.items():
        p = last = 1
        while p <= last:
            t = get("https://www.rimi.lv/e-veikals/lv/akcijas-piedavajumi?" + urllib.parse.urlencode(
                {"pageSize": 100, "currentPage": p, "query": ":relevance:allCategories:" + code}))
            if p == 1:
                last = min(60, max([1] + [int(n) for n in re.findall(r"currentPage=(\d+)", t)]))
            i = t.find('class="product-grid"')
            rows = rimi_cards(t[i:t.find("</ul>", i)] if i > 0 else "", kind)
            if not rows:
                break
            for r in rows:
                if r[1] not in seen:
                    seen.add(r[1])
                    out.append(r)
            p += 1
            time.sleep(0.4)
        print("rimi", code, kind, len(out), flush=True)
    return out


def meet(rows, last, week, today):
    """One file of what was read now and what was there before."""
    was = (last or {}).get("rows") or []
    old = {(r[0], r[1]): r for r in was}
    same = (last or {}).get("week") == week.isoformat()
    shops, out = {}, []
    for s, least in (("M", 300), ("R", 800)):
        l = rows.get(s) or []
        before = [r for r in was if r[0] == s]
        if len(l) < least and (before or not l):    # it did not answer, or with a page that is not the offers
            if before:
                shops[s] = last["shops"][s]
                out += before
            continue
        if s == "R" and before:
            for r in l:
                b = old.get((s, r[1]))
                if not b or same and b[6] & NEW:
                    r[6] |= NEW
        shops[s] = {"read": today.isoformat(), "n": len(l)}
        out += l
    return {"v": 1, "week": week.isoformat(), "shops": shops, "rows": out}


def test():
    d = datetime.date
    week, today = tuesday(d(2027, 1, 1)), d(2027, 1, 1)
    assert week == d(2026, 12, 29) and tuesday(week) == week and tuesday(d(2027, 1, 4)) == week
    assert days("29.12. - 04.01.2027.", today) == (d(2026, 12, 29), d(2027, 1, 4))
    card = ('<div class="col-third offer-item"><div class="item paldies-card"><div data-product-id="7" data-dates-interval="29.12. - 04.01.2027.">'
            '<div class="item-title-text">Lampu siers (9,98 €/kg), 500 g</div><div class="item-price-regular"><div class="price-value"> 7 </div>'
            '<div class="cents-value">99</div></div><div class="item-price-new"><div class="price-value"> 4 </div><div class="cents-value">99</div></div>'
            '<img data-alt="Prece pieejama MAXIMA XXX veikalos"></div></div>')
    r = maxima_cards(card, "dairy", week, today)[0]
    assert r == ["M", "7", "Lampu siers, 500 g", 4.99, 7.99, 38, CARD | NEW | BIG, "9,98 €/kg", "2027-01-04", "dairy"], r
    assert not maxima_cards(card.replace("29.12. - 04.01.2027", "22.12. - 28.12.2026"), "dairy", week, today)
    k = ("data-gtm-eec-product='{&quot;id&quot;:&quot;5&quot;,&quot;name&quot;:&quot;Lampu zivs kg&quot;,&quot;price&quot;:2.4}'> 5.99 € par kg"
         " Regulārā cena: 13,99 € Cena par vienību: 5,99 €/kg")
    r = rimi_cards(k, "fish")[0]
    assert r == ["R", "5", "Lampu zivs kg", 5.99, 13.99, 57, 0, "5,99 €/kg", "", "fish"], r
    row = lambda s, i, f=0: [s, str(i), "x", 1, 0, 0, f, "", "", "dry"]
    many = {"M": [row("M", i) for i in range(300)], "R": [row("R", i) for i in range(800)]}
    a = meet(many, None, week, today)
    assert not any(r[6] for r in a["rows"]) and a["shops"]["R"]["n"] == 800
    nxt = {"M": [], "R": [row("R", i) for i in range(5, 805)]}
    b = meet(nxt, a, week + datetime.timedelta(7), today + datetime.timedelta(7))
    assert sum(1 for r in b["rows"] if r[6]) == 5 and b["shops"]["M"] == a["shops"]["M"] and len(b["rows"]) == 1100
    c = meet({"M": [], "R": [row("R", i) for i in range(5, 805)]}, b, week + datetime.timedelta(7), today + datetime.timedelta(8))
    assert sum(1 for r in c["rows"] if r[6]) == 5
    print("the reading holds")


def main():
    if sys.argv[1:] == ["--test"]:
        return test()
    today = datetime.date.today()
    week = tuesday(today)
    try:
        last = json.load(open(sys.argv[2], encoding="utf-8"))
    except (IndexError, OSError, ValueError):
        last = None
    rows = {}
    for s, f in (("M", maxima), ("R", rimi)):
        try:
            rows[s] = f(week, today)
        except Exception as e:                      # one shop shut is no reason to lose the other
            print(f.__name__, "did not answer:", repr(e), flush=True)
    out = meet(rows, last, week, today)
    fresh = [s for s in out["shops"] if out["shops"][s]["read"] == today.isoformat()]
    print({s: out["shops"][s] for s in out["shops"]}, "read now:", fresh, "new:", sum(1 for r in out["rows"] if r[6] & NEW))
    if not fresh:
        sys.exit("neither shop answered: the old file stays")
    with open(sys.argv[1], "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(out, ensure_ascii=False, separators=(",", ":")).replace("],[", "],\n["))


if __name__ == "__main__":
    main()
