"""Make a My Shelf corrections file from the newest backup in Drive, or from a copy saved
with 🧪 Save a copy for testing.

The app's 📥 Corrections from a file (Shelf care) reads what this writes. Each change
names its book, story or import row by id AND carries the title, author and present
value as they were in the copy, so the app can tell a book renamed or edited since.

    import sys; sys.path.insert(0, r"<repo>/.claude/skills/corrections"); import corr
    shelf = corr.load()    # the newest backup in Drive's "Shelf backups"
    shelf = corr.load(r"C:/Users/<you>/.claude/shelf-copy/my-shelf-test-copy-<date>.json")   # import list jobs
    out = corr.File("Series for the import list", shelf)
    for row in shelf.rows: ...
        out.series(row, "Series Name", "2", why="…", sure=True)
    out.blurb(book, "new blurb", story=entry, why="…", src="https://…")
    out.pages(book, 240, story=entry)
    out.write()            # Drive's "Shelf corrections"/my-shelf-corrections-<date>-<job>.json

Run Python with -I. The copy and the file it writes are private: never into the repo.
"""
import json, os, re, datetime, unicodedata

VERSION = 1


def fold(s):
    """the app's softFold: lower case, accents off, letters and digits only"""
    s = unicodedata.normalize("NFKD", str(s or "").lower())
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    return re.sub(r"[^\w]|_", "", s)


# JavaScript's \s, which the app squeezes and trims: Python's \s also takes \x1c-\x1f and \x85,
# and leaves out
_JS_WS = "\t\n\v\f\r   " + "".join(map(chr, range(0x2000, 0x200b))) + "    　﻿"
_JS_WS_RUN = re.compile("[" + _JS_WS + "]+")
_ENTITIES = (("&nbsp;", " "), ("&lt;", "<"), ("&gt;", ">"), ("&quot;", '"'), ("&#39;", "'"), ("&amp;", "&"))


def plain(html):
    """a blurb as the app compares it: stripHtml in index.html, step for step. Every tag becomes a
    space, then &nbsp; &lt; &gt; &quot; &#39; and &amp; are decoded in that order and in any case,
    &amp; LAST, so an escaped entity ("&amp;nbsp;") comes out as "&nbsp;" and is not read twice;
    then whitespace is squeezed to one space and trimmed."""
    s = re.sub(r"<[^>]*>", " ", str(html or ""))
    for ent, ch in _ENTITIES:
        s = re.sub(re.escape(ent), lambda m, ch=ch: ch, s, flags=re.I)
    return _JS_WS_RUN.sub(" ", s).strip(_JS_WS)


class Shelf:
    def __init__(self, data, path):
        self.path = path
        self.books = [b for b in data.get("books", []) if isinstance(b, dict)]
        copy = data.get("copy") or {}
        self.rows = [r for r in copy.get("importQueue", []) if isinstance(r, dict)]
        self.serfind = copy.get("serFind") or {}
        m = re.search(r"(\d{4}-\d{2}-\d{2})", os.path.basename(path))
        self.date = m.group(1) if m else datetime.date.fromtimestamp(os.path.getmtime(path)).isoformat()

    def collections(self):
        return [b for b in self.books if b.get("type") == "collection"]

    def stories(self):
        """(book, entry) for every story inside a collection"""
        for b in self.collections():
            for en in b.get("entries") or []:
                if isinstance(en, dict) and en.get("title"):
                    yield b, en


GREY_SHARE, GREY_STEP = 0.04, 40


def cover_look(data):
    """(w, h, grey) of a picture's bytes, judged as the app's covGreyAt judges a cover: shrunk to
    24 × 24, grey when fewer than 4% of the squares have 40 or more between their highest and
    lowest of red, green and blue. Needs Pillow."""
    import io
    from PIL import Image
    im = Image.open(io.BytesIO(data))
    w, h = im.size
    px = im.convert("RGB").resize((24, 24), Image.BOX).tobytes()
    n = sum(1 for i in range(0, len(px), 3) if max(px[i:i + 3]) - min(px[i:i + 3]) >= GREY_STEP)
    return w, h, n / 576 < GREY_SHARE


DRIVE_ROOTS = ("G:/My Drive", "~/My Drive", "~/Google Drive/My Drive")   # Drive for desktop's usual mounts
BACKUPS, CORR_FOLDER = "Shelf backups", "Shelf corrections"   # the app's DRV_BK_NAME and CORR_DRV_NAME
_BACKUP_NAME = re.compile(r"^my-shelf-(?:auto-)?backup-\d{4}-\d{2}-\d{2}(?: \(\d+\))?\.json$")


def drive_root():
    """My Drive as Drive for desktop mounts it here: $MY_SHELF_DRIVE, else the first usual
    place that exists, else None. Only ever list one folder of it: walking its big folders
    with sizes or dates hangs for minutes."""
    for p in ([os.environ["MY_SHELF_DRIVE"]] if os.environ.get("MY_SHELF_DRIVE") else []) + list(DRIVE_ROOTS):
        p = os.path.expanduser(p)
        if os.path.isdir(p):
            return p
    return None


def newest_backup():
    """the newest backup the app saved into Drive's "Shelf backups" (the daily
    my-shelf-auto-backup-<date>.json, or one exported there by hand), by when it was written"""
    root = drive_root()
    folder = root and os.path.join(root, BACKUPS)
    if not folder or not os.path.isdir(folder):
        raise FileNotFoundError("no Drive folder " + BACKUPS + " on this computer: save a 🧪 copy and pass its path")
    names = [n for n in os.listdir(folder) if _BACKUP_NAME.match(n)]
    if not names:
        raise FileNotFoundError("no backup in " + folder)
    return os.path.join(folder, max(names, key=lambda n: os.path.getmtime(os.path.join(folder, n))))


def corrections_folder():
    """Drive's "Shelf corrections", which the app watches (📥 CORRECTIONS THAT ARRIVE THROUGH
    DRIVE in index.html): a file written there is offered on Today and in Shelf care on every
    device, with no Downloads and no loading by hand. None when Drive isn't on this computer."""
    root = drive_root()
    if not root:
        return None
    folder = os.path.join(root, CORR_FOLDER)
    os.makedirs(folder, exist_ok=True)
    return folder


def load(path=None):
    """a shelf to work from: the copy at `path`, or with no path the newest backup in Drive.
    A backup carries the books and the settings that follow the owner between devices, but not
    the import list, the Drive file list or one device's own settings: a job about those
    (series for import rows, fics, Drive files, the words job's claudeReadSeen) needs a 🧪 copy."""
    path = path or newest_backup()
    with open(os.path.expanduser(path), encoding="utf-8") as f:
        return Shelf(json.load(f), path)


SER_SKIP = {"the", "a", "an", "of", "series", "books", "book", "collection", "set"}


def series_key(name):
    """the app's serFindName: a series' words, little ones off, in any order"""
    s = unicodedata.normalize("NFKD", str(name or "").lower())
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    w = [x for x in re.sub(r"[^\w]+|_", " ", s).split() if x not in SER_SKIP]
    return " ".join(sorted(w)) if w else fold(name)


def surnames(author):
    """the app's authorsSameHand: each person's last word, a one-word name whole"""
    out = set()
    for p in re.split(r"[,;&·・]|\band\b", str(author or "").lower()):
        w = [x for x in re.sub(r"[^\w]+|_", " ", unicodedata.normalize("NFKD", p)).split() if x]
        if w:
            out.add(w[-1])
    return out


class File:
    def __init__(self, job, shelf, pending=()):
        """pending: earlier corrections files written from an older copy and loaded since, or not
        loaded yet. Their new collections are not in this copy, so whole() checks them too."""
        self.job, self.shelf, self.changes = job, shelf, []
        self.pending = []
        for p in pending:
            with open(os.path.expanduser(p), encoding="utf-8") as f:
                for c in json.load(f).get("changes", []):
                    if c.get("kind") == "whole" and not c.get("book"):
                        self.pending.append({"name": c.get("name", ""), "author": c.get("author", ""), "file": os.path.basename(p)})

    def existing(self, name, author):
        """The collection already kept for this series by the same hand: a dict from the copy,
        or {"pending": file} when an earlier file makes it, or None. Two parts of one job once
        made a second collection for 5 series the shelf already had, and a third part would
        have made more; a series found again goes INTO the one there."""
        k, a = series_key(name), surnames(author)
        def same(n, au):
            return series_key(n) == k and (not a or not surnames(au) or bool(a & surnames(au)))
        for b in self.shelf.collections():
            if same(b.get("title"), b.get("author") or next((e.get("author") for e in b.get("entries") or [] if e.get("author")), "")):
                return b
        for c in self.changes:
            if c.get("kind") == "whole" and not c.get("book") and same(c.get("name"), c.get("author")):
                return {"pending": "this file"}
        for p in self.pending:
            if same(p["name"], p["author"]):
                return {"pending": p["file"]}
        return None

    def _book(self, kind, book, story, extra, keep=()):
        """keep: fields written even when empty ("was" of a blurb or page count the copy didn't
        have: the app only checks a row against the shelf when `was` is there, and a blurb typed
        in after the copy must make the row stale rather than be written over)."""
        c = {"kind": kind, "book": book["id"]}
        x = book
        if story is not None:
            c["story"], x = story["id"], story
        c["title"] = x.get("title", "")
        c["author"] = (story or {}).get("author") or book.get("author", "")
        c.update({k: v for k, v in extra.items() if v is not None and (v != "" or k in keep)})
        self.changes.append(c)
        return c

    def prizes(self, book, found, story=None, why="", src="", doubt=""):
        """Prizes a book, collection or story won or was shortlisted for (kind "prizes", build
        2026-12-02.1 on): found [{"name", "year", "won"}], won True for a win and False for a
        shortlist or a nomination, the name as the prize calls itself ("… Award for Best Novel").
        The app writes the list as it stands here, so give every prize the item has, wins and
        shortlists together. `was` is the item's list in the copy: a row whose list changed since
        starts unticked. Nothing found is left out (returns None)."""
        x = story if story is not None else book
        def clean(lst):
            out = []
            for p in lst or []:
                if not isinstance(p, dict):
                    continue
                n = " ".join(str(p.get("name") or "").split())
                if not n:
                    continue
                y = "".join(ch for ch in str(p.get("year") or "") if ch.isdigit())[:4]
                out.append({"name": n, "year": y, "won": bool(p.get("won"))})
            return out
        to = clean(found)
        if not to:
            return None
        return self._book("prizes", book, story, {"to": to, "was": clean(x.get("prizes")), "why": why, "src": src, "doubt": doubt}, keep=("was",))

    def drive(self, book, f, story=None, why="", none=None):
        """A Drive file that IS this book or story (build 2026-11-29.8 on): f is a file of the
        copy's Drive list, {id, name, size, mime, ...}. Written where Connect your Drive files'
        Use it writes; `was` is the file the copy already had there, "" for none, so a book given
        a file since the copy starts unticked."""
        x = story if story is not None else book
        was = str(((x.get("driveFile") or {}).get("name")) or "")
        if none is not None:  # none of these: the ids of the files it was offered (build 2026-11-29.9 on)
            return self._book("drive", book, story, {"none": [str(i) for i in none], "was": was, "why": why}, keep=("was",))
        fo = {k: f.get(k) for k in ("id", "name", "size", "mime") if f.get(k) not in (None, "")}
        return self._book("drive", book, story, {"file": fo, "was": was, "why": why}, keep=("was",))

    def series(self, target, series, num="", why="", sure=False, story=None):
        """target: an import row (a dict from shelf.rows) or a book. series "" = in no series."""
        is_row = target in self.shelf.rows
        now = self._series_now(target, is_row)
        c = {"kind": "series", "series": series or "", "num": str(num or "").lstrip("#"),
             "title": target.get("title", ""), "author": target.get("author", ""),
             "was": (now[0] + (" #" + now[1] if now[1] else "")) if now else ""}
        c["row" if is_row else "book"] = target["id"]
        if why: c["why"] = why
        if sure: c["sure"] = True
        self.changes.append(c)
        return c

    def _series_now(self, t, is_row):
        sf = self.shelf.serfind
        if is_row:
            key = fold(t.get("title")) + "|" + fold(t.get("author"))
            a = (sf.get("series") or {}).get(key)
            if a: return a.get("s", ""), a.get("p", "")
            if t.get("series"): return t["series"], str(t.get("seriesNum") or "")
            m = re.search(r"\(([^()#]*[^()#\s,]),?\s*#\s*(\d+(?:\.\d+)?)(?:\s*-\s*\d+(?:\.\d+)?)?\)\s*$", t.get("title", ""))
            return (m.group(1).strip(), m.group(2)) if m else None
        if t.get("series"): return t["series"], str(t.get("seriesNum") or "")
        a = (sf.get("shelf") or {}).get(t["id"])
        return (a.get("s", ""), a.get("p", "")) if a else None

    def whole(self, name, author, items, coll=None, out=(), drop=(), why="", rename=False, fold=(), join=(), sets=(), files=None):
        """One series as it should stand, in series order. coll: the collection (a dict from
        shelf.books), or None for a new one. items: ("story", entry, pos) for one of its own
        (pos also becomes its number where it has none, build 2026-12-11.7 on; a fourth True writes
        it over a number it has, for one that is wrong),
        ("book", book, pos) for a loose book that moves in, ("add", {"title", "pos", "pages",
        "blurb"}) for a missing book, added as Want to read, ("self", {"title", "pos"}) for a
        collection that holds no stories because it IS the one book read: that book becomes the
        story at its number, taking the collection's own rating, dates, stage and notes.
        out: (entry, why) pairs, stories that aren't this series and go back on the shelf as
        books; (entry, why, {"name", "pos"}) for a story of ANOTHER series, which goes into that
        series' collection at its number (made if the shelf has none). drop: (entry, kept_entry)
        pairs, one book twice, carried into the one kept; (entry, kept_entry, True) merges a copy
        that has a life of its own too (its readings, rating, stage and notes go with it). rename: an existing collection takes
        `name` and `author` (build 2026-11-09.31 on); without it they name only a new one.
        A new collection (coll=None) for a series the shelf, this file or a pending file already
        keeps is refused: pass that collection as coll, its stories as ("story", …) items in their
        order, and leave out a loose book that is already one of its stories. fold: (book, entry) or
        (book, entry, why) for a loose book that IS one of coll's stories under another title
        ("Kite Days #4" beside the story at 4), which the app's 📚 A book that is already a story
        can't match by title: the story takes its file, pages, blurb and ISBN where it has none,
        and the copy goes to Recently deleted (build 2026-12-09.11 on; a copy with readings, a
        rating or notes of its own is left where it is). Not for a story taken out or dropped.
        From build 2026-12-11.13 on: join: other collections of the SAME series (one a writer, say),
        whose stories come over and which then go; give their stories as ("story", …) items too.
        sets: box sets whose books all stand in items, each a story of coll or a loose book: the set
        goes, unless it has a mark, a stage or notes of its own. files: {story id: drive file}, the
        set's file for a story that has none; an ("add", {…, "file": drive file}) opens it as well."""
        if not coll:
            hit = self.existing(name, author)
            if hit:
                where = hit.get("pending") or f'"{hit.get("title", "")}" ({hit.get("id", "")})'
                raise ValueError(f"{name}: the shelf already keeps this series as a collection, in {where}. Fill that one instead of making a second.")
        c = {"kind": "whole", "name": name, "author": author}
        if coll:
            c.update(book=coll["id"], title=coll.get("title", ""), was=[e["id"] for e in coll.get("entries") or []])
            if rename:
                c["rename"] = True
            if join:
                c["join"] = [{"book": o["id"], "title": o.get("title", ""), "was": [e["id"] for e in o.get("entries") or []]} for o in join]
        elif join:
            raise ValueError(f"{name}: join needs the collection that stays")
        fo = lambda f: {k: f.get(k) for k in ("id", "name", "size", "mime") if f.get(k) not in (None, "")}
        its = []
        for it in items:
            if it[0] == "story":
                s = {"story": it[1]["id"], "pos": "" if it[2] is None else str(it[2])}
                if len(it) > 3 and it[3]:
                    s["set"] = True
                if files and files.get(it[1]["id"]):
                    s["file"] = fo(files[it[1]["id"]])
                its.append(s)
            elif it[0] == "book":
                its.append({"book": it[1]["id"], "pos": str(it[2] or ""), "title": it[1].get("title", "")})
            elif it[0] == "add":
                a = it[1]
                its.append({"add": {"title": a["title"], "pos": str(a.get("pos", "") or ""),
                                    "pages": str(a.get("pages", "") or ""), "blurb": (a.get("blurb") or "").strip(), **({"file": fo(a["file"])} if a.get("file") else {})}})
            elif it[0] == "self":
                s = it[1]
                its.append({"self": {"title": str(s.get("title") or "").strip(), "pos": str(s.get("pos", "") or "")}})
        c["items"] = its
        if out:
            c["out"] = []
            for o in out:
                d = {"story": o[0]["id"], "title": o[0].get("title", ""), "why": o[1]}
                if len(o) > 2 and o[2] and str(o[2].get("name") or "").strip():
                    d["to"] = {"name": str(o[2]["name"]).strip(), "pos": str(o[2].get("pos") or "").lstrip("#")}
                c["out"].append(d)
        if drop:
            c["drop"] = []
            for dd in drop:
                d, k = dd[0], dd[1]
                x = {"story": d["id"], "into": k["id"], "title": d.get("title", "")}
                if len(dd) > 2 and dd[2]:
                    x["merge"] = True  # both copies have a life of their own: made one all the same (build 2026-11-10.11 on)
                c["drop"].append(x)
        if sets:
            mine = {e["id"] for x in [coll or {}, *join] for e in x.get("entries") or []}
            c["sets"] = [{("story" if x["id"] in mine else "book"): x["id"], "title": x.get("title", "")} for x in sets]
        if fold:
            if not coll:
                raise ValueError(f"{name}: fold needs the collection the story is in")
            ids = {e["id"] for e in coll.get("entries") or []}
            c["fold"] = []
            for ff in fold:
                b, k = ff[0], ff[1]
                if k["id"] not in ids:
                    raise ValueError(f"{name}: fold into {k.get('title', '')!r}, which isn't one of its stories")
                if b.get("type") == "collection":
                    raise ValueError(f"{name}: fold takes a loose book, not the collection {b.get('title', '')!r}")
                x = {"book": b["id"], "into": k["id"], "title": b.get("title", "")}
                if len(ff) > 2 and ff[2]:
                    x["why"] = ff[2]
                c["fold"].append(x)
        if why:
            c["why"] = why
        self.changes.append(c)
        return c

    def by(self, book, to, story=None, why="", src=""):
        """Who really wrote a book, collection or story (kind "by", build 2026-12-11.13 on), where its
        author is a publisher, a shop's address or the title. `was` is what it says now."""
        x = story if story is not None else book
        was = str(x.get("author") or "").strip() or (str(book.get("author") or "").strip() if story is not None else "")
        return self._book("by", book, story, {"to": to, "was": was, "why": why, "src": src}, keep=("was",))

    def stands(self, book, series="", num="", at="", why="", src=""):
        """A loose book that was looked up (kind "stands", build 2026-12-11.13 on): in a series it is
        alone in, so it says the series and its number, or in none ("" series), so it stands under
        Standalone, checked: in no series. Only for a book that says nothing of a series yet: the
        file then only fills and goes in by itself. at: the day it was looked up."""
        s, n = str(book.get("series") or "").strip(), str(book.get("seriesNum") or "").strip()
        was = s + (" #" + n if n else "") if s else ("in no series" if book.get("serNone") else "")
        num = str(num or "").lstrip("#").strip()
        return self._book("stands", book, None, {"series": series, "num": num, "at": "" if series else at, "was": was, "why": why, "src": src}, keep=("was",))

    def blurb(self, book, text, story=None, why="", src="", doubt=""):
        """`was` is the summary exactly as the copy stores it, HTML and all: the app's CORR_DO.blurb
        runs blbPlain on it itself, and text already made plain, read a second time, is not the same
        text where a blurb holds an escaped entity ("&amp;nbsp;"), so the row looked changed since
        the copy. Written when empty too (see _book). doubt: why the row should start unticked,
        shown beside it (build 2026-11-13.10 on)."""
        x = story if story is not None else book
        return self._book("blurb", book, story, {"was": str(x.get("summary") or ""), "to": text.strip(), "why": why, "src": src, "doubt": doubt}, keep=("was",))

    def notes(self, book, text, story=None, why=""):
        """kind notes (build 2026-12-18.1 on): words added after a book's or story's notes; into empty notes it only fills"""
        x = story or book
        was = plain(x.get("notes") if story else x.get("canvasText")) or ""
        ch = {"kind": "notes", "book": book["id"], "title": (story or book).get("title", ""), "author": book.get("author", ""), "was": was, "to": text, "why": why}
        if story: ch["story"] = story["id"]
        self.changes.append(ch); return ch

    def pages(self, book, n, story=None, why="", src="", doubt=""):
        """`was` is written when empty too (see _book). doubt: why the row should start unticked
        (build 2026-11-13.10 on), e.g. a count more than 30% from the one there now, where which
        edition the owner has is theirs to say."""
        x = story if story is not None else book
        return self._book("pages", book, story, {"was": str(x.get("pages") or ""), "to": str(int(n)), "why": why, "src": src, "doubt": doubt}, keep=("was",))

    def dates(self, book, to, story=None, why="", src=""):
        """A book's or story's own stage and readings, put back as `to` says:
        {"status": "finished"|"reading"|"want"|"" (a tale that answers with its volume),
         "dnf": bool, "readings": [{"start", "end", "open"}]}. `was` is taken from the copy."""
        x = story if story is not None else book
        was = {"status": str(x.get("status") or ""), "dnf": bool(x.get("dnf")),
               "readings": [{k: r[k] for k in ("start", "end", "open") if r.get(k)} for r in (x.get("readings") or []) if isinstance(r, dict)]}
        return self._book("dates", book, story, {"was": was, "to": to, "why": why, "src": src})

    def fic(self, row, fandoms, link="", why=""):
        """A row of the import list that is fan fiction (build 2026-11-10.14 on): it becomes a
        fic there (kind "fanfic") with these fandoms, filed under ✍️ Fics for + Add. Write a
        fandom as the owner's own name for it where they have one (shelf copy "fandoms")."""
        c = {"kind": "fic", "row": row["id"], "title": row.get("title", ""), "author": row.get("author", ""),
             "fandoms": [f for f in fandoms if str(f).strip()]}
        if link: c["link"] = link
        if why: c["why"] = why
        self.changes.append(c)
        return c

    def words(self, book, story=None, genres=(), genres_off=(), tags=(), tags_off=(), setin=(), setin_replace=False, why="", src=""):
        """Genres, tags and Set in for one book, collection or story (kind "words", build
        2026-11-10.13 on). genres / tags: words to add; genres_off / tags_off: words to take
        off (the item's own only). setin: places to add, on a book or collection only (a story
        has no Set in of its own); setin_replace: the places it has now are wrong and go.
        A story's genres REPLACE its collection's: a story with none of its own that is given
        any keeps the collection's list as the press leaves it, plus these. Write a
        collection's change before its stories'. `was` comes from the copy. Returns None when
        there is nothing to change."""
        x = story if story is not None else book
        extra = {}
        if genres or genres_off:
            extra["genres"] = {"add": list(genres), "remove": list(genres_off), "was": list(x.get("genres") or [])}
        if tags or tags_off:
            extra["tags"] = {"add": list(tags), "remove": list(tags_off), "was": list(x.get("keywords") or [])}
        if setin and story is None:
            extra["setin"] = {"add": list(setin), "was": list(book.get("setIn") or [])}
            if setin_replace:
                extra["setin"]["replace"] = True
        if not extra:
            return None
        extra.update(why=why, src=src)
        return self._book("words", book, story, extra)

    def author(self, name, text, known=(), was="", why="", src=""):
        """Who an author is (kind "author", build 2026-11-15.10 on): the lines the author
        panel's ✨ Who they are writes, for one author named as the shelf writes them. text:
        three short lines (who they are, where they are from, what they write, anything
        notable), to the reader as "you" where it matters; known: up to six titles they are
        best known for (the panel leaves out the ones on the shelf). was: the panel's lines in
        the copy (copy settings.authorBios under the app's softFold of the name), "" for none.
        A row whose panel already has lines starts unticked. No ↶: it is a setting."""
        text = str(text or "").strip()
        if not name or not text:
            return None
        c = {"kind": "author", "name": name, "text": text,
             "known": [str(k).strip() for k in known if str(k).strip()][:6], "was": was or ""}
        if why: c["why"] = why
        if src: c["src"] = src
        self.changes.append(c)
        return c

    def screen(self, book, found, story=None, why="", src="", doubt=""):
        """Films and series made of a book (kind "screen", build 2026-11-15.11 on). found:
        [{"kind": "film"|"series", "title", "year"}]. On a collection, what was made of the
        series as a whole or of several of its books (a television series usually is); on a
        story (an entry of the collection), a film of that one book. [] = nothing made of it:
        the app then only marks the book or collection asked about, so its own ✨ never asks
        again. A story is asked about with its collection, so a story with nothing is left out
        (returns None). `was` is the item's list in the copy: a row whose list changed since
        starts unticked, so a film taken off by hand never comes back."""
        x = story if story is not None else book
        to, seen = [], set()
        for f in found or []:
            t = str((f or {}).get("title") or "").strip()
            if not t:
                continue
            k = "series" if f.get("kind") == "series" else "film"
            y = str(f.get("year") or "").strip()
            y = y if re.fullmatch(r"\d{4}", y) else ""
            # a remake under the same title, with another year, is a film of its own (the app's screenSame)
            if any(t.casefold() == a and k == b and (not y or not c or y == c) for a, b, c in seen):
                continue
            seen.add((t.casefold(), k, y))
            to.append({"kind": k, "title": t[:120], "year": y})
        if story is not None and not to:
            return None
        was = [{"kind": s.get("kind") or "film", "title": s.get("title", ""), "year": str(s.get("year") or "")}
               for s in (x.get("screen") or []) if isinstance(s, dict) and s.get("title")]
        return self._book("screen", book, story, {"to": to, "was": was, "why": why, "src": src, "doubt": doubt}, keep=("to", "was"))

    def cover(self, book, urls, story=None, why="", swap=False):
        """Covers found for a book, a collection or a story (kind "cover", build 2026-11-16.2 on).
        urls: [{"url", "src", "w", "h", "label"}], best first; url is https (or a data:image URL),
        w × h the picture's own size as downloaded here (cover_look), and none of them grey. The
        copy holds no pictures, so the app reads the owner's own cover and gives a row only where
        it is missing, under 400 px tall or a grey scan, never where they pasted or chose it
        (covMine), and unticked where it is theirs by its date alone. A book or story takes the
        first one better than theirs; a collection shows
        up to four, each with its `label` ("series art", "box set", "#1"), for them to choose.
        swap=True (build 2026-12-22.32 on): the book or story wears a good picture that was made for
        another one, and this is its own; the app then gives a row though the cover is fine, showing
        both, ticked, and such a file never goes in by itself. Never offered where they pasted or
        chose the cover. Returns None when no url is usable."""
        keep = []
        for u in urls or []:
            url = str((u or {}).get("url") or "")
            if not (url.startswith("https://") or url.startswith("data:image/")):
                continue
            if u.get("grey"):
                continue
            c = {"url": url, "src": str(u.get("src") or "")[:30], "w": int(u.get("w") or 0), "h": int(u.get("h") or 0)}
            if u.get("label"):
                c["label"] = str(u["label"])[:24]
            if all(k["url"] != url for k in keep):
                keep.append(c)
        if not keep:
            return None
        coll = story is None and book.get("type") == "collection"
        extra = {"urls": keep[:4 if coll else 3], "why": why}
        if swap and not coll:
            extra["swap"] = True
        return self._book("cover", book, story, extra)

    def coverat(self, book, u, story=None):
        """Where a cover came from (kind "coverat"): an address on Apple's or Amazon's
        picture servers. Nothing changes at the press: the computer's own list takes it, looks whether the
        picture there is the one kept here, and only then may the cover stay at its shop instead of in
        the cloud (A COVER STAYS AT ITS SHOP). Fills only; under 2,000 rows a file."""
        return self._book("coverat", book, story, {"u": u})

    def upcoming(self, book, title, pos="", date="", out=False, url="", src="", series="", author="", why="", doubt=""):
        """A book of a series after the last one the shelf holds, out already or announced (kind
        "upcoming", build 2026-11-16.8 on). book: the collection it goes into, or a loose book of a
        series of separate books, which gives no `book` and names the series instead (the app puts
        it into a collection kept under that name, else makes it a book of its own). date:
        YYYY-MM-DD, YYYY-MM or YYYY, "" when only announced; out: already out; src: "Hardcover" or
        "the web" (a web find reads as 🔎 on the book, a Hardcover one as Hardcover's). The app
        leaves out a title the shelf holds and starts unticked a number the collection already
        holds under another title, or a row with `doubt`. A find with no real title ("Untitled",
        "TBA", "Book 10") is left out here: returns None."""
        t = re.sub(r"\s+", " ", str(title or "")).strip()
        if not t or re.fullmatch(r"(?i)(untitled|tba|tbd|title tba|book \d+|volume \d+|vol\.? ?\d+)\b.*", t):
            return None
        d = str(date or "").strip()
        d = d if re.fullmatch(r"\d{4}(-\d{2}(-\d{2})?)?", d) else ""
        coll = book.get("type") == "collection"
        c = {"kind": "upcoming",
             "series": series or (book.get("title", "") if coll else book.get("series", "")),
             "author": author or book.get("author", ""), "title": t[:200],
             "pos": str(pos or "").lstrip("#"), "date": d, "out": bool(out)}
        if coll:
            c["book"] = book["id"]
        for k, v in (("url", url), ("src", src), ("why", why), ("doubt", doubt)):
            if v:
                c[k] = str(v)
        self.changes.append(c)
        return c

    def bring(self, f, title, author="", series="", pos="", book=None, make=False, pages="", blurb="",
              year="", isbn="", genres=(), tags=(), cover=None, row=None, why="", doubt=""):
        """A Drive file that is a book the shelf doesn't have (kind "bring", build 2026-12-08 on): f is
        a file of the copy's Drive list, {id, name, size, mime, ...}. book: the collection of its
        series on the shelf, when there is one; make: a series new to the shelf, so the first of it
        in a press makes its collection and the rest go into it (write those rows together, in
        series order). pages, blurb (plain text, blank lines between paragraphs), year, isbn:
        the book's own, a story keeping no year; genres and tags: the owner's own words, a new
        collection taking its first book's. cover: {url, w, h} from a site that lets the page
        download it (Apple, Open Library, Amazon), measured here with cover_look, never grey.
        row: a fic, as the app's ficFileRow reads its file; it goes in as read. The app leaves out
        a file a book holds, a title the shelf has by that author and a fic whose AO3 work is on
        the shelf, and starts unticked a number the collection holds under another title, or a
        row with `doubt`."""
        t = re.sub(r"\s+", " ", str(title or "")).strip()
        if not t or not f or not f.get("id"):
            return None
        c = {"kind": "bring", "file": {k: f.get(k) for k in ("id", "name", "size", "mime") if f.get(k) not in (None, "")},
             "title": t[:200], "author": str(author or "").strip()}
        if book is not None:
            c["book"] = book["id"]
        if series:
            c["series"] = str(series).strip()
        if pos not in (None, ""):
            c["pos"] = str(pos).lstrip("#")
        if make and series and book is None:
            c["make"] = True
        for k, v in (("pages", re.sub(r"\D", "", str(pages or ""))), ("blurb", str(blurb or "").strip()),
                     ("year", re.sub(r"\D", "", str(year or ""))[:4]), ("isbn", re.sub(r"[^0-9Xx]", "", str(isbn or ""))),
                     ("why", why), ("doubt", doubt)):
            if v:
                c[k] = v
        if genres:
            c["genres"] = [str(g) for g in genres if str(g).strip()]
        if tags:
            c["tags"] = [str(g) for g in tags if str(g).strip()]
        if cover and cover.get("url"):
            c["cover"] = {k: cover[k] for k in ("url", "w", "h") if cover.get(k)}
        if row:
            c["row"] = row
        self.changes.append(c)
        return c

    def similar(self, book, picks, mark=None, why=""):
        """About ten books or series like one favourite (kind "similar", build 2026-11-20.8 on).
        book: the favourite, a book or a collection (a series is one favourite, by its collection).
        picks: [{"title", "author", "series", "why"}], a series named by its first book, none the
        shelf, the import list or the Drive already holds (the app checks again when it shows
        them). mark: the favourite's mark, which orders the Library's list. Kept beside the shelf
        in meta "simFav", so no undo; a favourite that has a list already starts unticked."""
        rows = []
        for p in picks or []:
            t = re.sub(r"\s+", " ", str(p.get("title") or "")).strip()
            if not t:
                continue
            rows.append({"title": t[:200], "author": re.sub(r"\s+", " ", str(p.get("author") or "")).strip()[:120],
                         "series": re.sub(r"\s+", " ", str(p.get("series") or "")).strip()[:160],
                         "why": re.sub(r"\s+", " ", str(p.get("why") or "")).strip()[:200]})
        if not rows:
            return None
        c = {"kind": "similar", "book": book["id"], "title": book.get("title", ""), "author": book.get("author", ""), "picks": rows}
        if mark is not None:
            c["mark"] = mark
        if why:
            c["why"] = why
        self.changes.append(c)
        return c

    def drvgenre(self, book, genre, why=""):
        """The genre a collection's folder stands under when 🗂 Sort your Drive files it (kind
        "drvgenre", build 2026-11-21.1 on): one of the collection's own genres, spelt as it is,
        the one its blurb fits best. Kept in settings.drvSortGenre, so no undo; the app leaves out
        a row whose genre is already the one the plan uses (the first), and starts unticked one
        for a series the owner has chosen a genre for since."""
        gs = [g for g in (book.get("genres") or []) if str(g).strip()]
        own = next((g for g in gs if g.lower() == str(genre or "").strip().lower()), None)
        if not own:
            return None
        c = {"kind": "drvgenre", "book": book["id"], "title": book.get("title", ""), "author": book.get("author", ""),
             "genre": own, "of": gs}
        if why:
            c["why"] = str(why)[:160]
        self.changes.append(c)
        return c

    RENAME_WHAT = ("author", "series", "tag", "genre", "fandom", "character", "ship")

    def rename(self, what, names, keep, why="", doubt=""):
        """One name written two or more ways, made one (kind "rename", build 2026-11-15.8 on).
        what: author, series, tag, genre, fandom, character or ship (a fic's pairing). names:
        every spelling exactly as the copy writes it; keep: the one that stays (it may be on
        no book yet). The app counts each name on the shelf as it is when the file is loaded,
        drops the ones gone since, and starts the row unticked when `doubt` says why, or when
        the owner once left two of these names as they were in Tidying up."""
        if what not in self.RENAME_WHAT:
            raise ValueError("rename: what must be one of " + ", ".join(self.RENAME_WHAT))
        names = [n for n in dict.fromkeys([keep, *names]) if str(n).strip()]
        if len(names) < 2:
            return None
        c = {"kind": "rename", "what": what, "keep": keep, "names": names}
        if why: c["why"] = why
        if doubt: c["doubt"] = doubt
        self.changes.append(c)
        return c

    def world(self, name, fandoms, why=""):
        """Stories that stand in one world (kind "world", build 2027-01-02.8 on): `fandoms` are added
        to the world of that name in the Library's 🌍 Worlds, or to a new one; nothing leaves it.
        Two fandoms of it or more on the shelf make one pile in ✍️ Fics. Put in after the renames
        of the same file, so name each fandom as it is kept."""
        fandoms = [f for f in dict.fromkeys(fandoms) if str(f).strip()]
        if not str(name).strip() or not fandoms:
            return None
        c = {"kind": "world", "name": name, "fandoms": fandoms}
        if why: c["why"] = why
        self.changes.append(c)
        return c

    def write(self, folder=None):
        """into Drive's "Shelf corrections", which the app watches, and only there: the app
        offers a Drive file until it is used, so a second copy in Downloads could be loaded twice.
        Downloads only when Drive isn't on this computer, or a folder given for a test."""
        folder = folder or corrections_folder() or os.path.join(os.path.expanduser("~"), "Downloads")
        slug = re.sub(r"[^a-z0-9]+", "-", self.job.lower()).strip("-")[:40] or "changes"
        path = os.path.join(folder, f"my-shelf-corrections-{datetime.date.today().isoformat()}-{slug}.json")
        out = {"myShelfCorrections": VERSION, "made": datetime.datetime.now().isoformat(timespec="seconds"),
               "copy": self.shelf.date, "job": self.job, "changes": self.changes}
        with open(path, "w", encoding="utf-8") as f:
            json.dump(out, f, ensure_ascii=False, indent=0)
        return path
