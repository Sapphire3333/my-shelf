---
name: corrections
description: Do a whole-shelf job for My Shelf here, in Claude Code, from a copy of the shelf, and hand the app one corrections file to load in Shelf care → 📥 Corrections from a file, instead of the app paying for Claude per press. Use for series, blurbs, page counts, and the later kinds (genres, tags, Set in, names written two ways, who an author is, on screen, covers, coming next, prizes).
---

# A corrections file

Big one-off jobs over the whole shelf cost money when the app asks Claude for
each book. Done here they come out of the owner's Claude plan instead, and come
back as **one file** the app reads: 📥 Corrections from a file, in 🧰 Shelf care,
shows each change beside what the shelf has now, ticked, and nothing changes
until ✓ Use these (one ↶ takes a press back). The app's own buttons stay for
day-to-day use.

## 1. The copy

The app saves a backup into the owner's Google Drive every day, in the folder
**Shelf backups**, and Drive for desktop puts that folder on this computer
(usually `G:/My Drive`; `corr.drive_root()` finds it, or `$MY_SHELF_DRIVE`).
`corr.load()` with no path reads the newest one, so a job needs nothing from
the owner first. A backup carries the books, collections and stories and the
settings that follow the owner between devices; it does NOT carry the import
list, the Drive file list or one device's own settings. A job about those —
series for import rows, `fic`, `drive`, the `words` job's `claudeReadSeen`,
anything reading `copy.serFind` — still works from a copy the owner saves with
⚙ Settings → Export & import → 🧪 Save a copy for testing (see the `shelf-copy`
skill), the newest one in `~/.claude/shelf-copy/`, passed to `corr.load(path)`.
The file you write is only as fresh as what it was made from: the app checks
each change's title and present value against the shelf as it is now, and
anything changed since starts unticked and says so.

List one Drive folder at a time: walking its big folders with sizes or dates
hangs for minutes.

**It is private.** The copy and every corrections file stay on this computer:
never into the repo, a commit, a code comment, What's new or a test row.

## 2. Write it with corr.py

`corr.py` beside this file reads the copy and writes the file, so every job
writes the same shape. Run Python with `-I`:

```python
import sys; sys.path.insert(0, r"<repo>/.claude/skills/corrections"); import corr
shelf = corr.load()   # the newest backup in Drive; or corr.load(path) for a 🧪 copy
out = corr.File("Series for the import list", shelf)
out.series(row, "Series Name", "2", why="what says so", sure=True)   # a row of shelf.rows, or a book
out.series(row, "", why="a standalone")                             # in no series
out.blurb(book, "the blurb", story=entry, why="…", src="https://…")
out.pages(book, 240, story=entry, src="…")
print(out.write())   # → <My Drive>/Shelf corrections/my-shelf-corrections-<date>-<job>.json
```

`write()` puts the file in Drive's **Shelf corrections** folder, which the app
watches (door 📥 CORRECTIONS THAT ARRIVE THROUGH DRIVE in index.html): within
its ten-minute look, once Drive for desktop has uploaded it, the file stands as
a line at the top of Today and a row in 🧰 Shelf care → 📥 Corrections from a
file on every device, with 👀 Look at it. Nothing goes to Downloads, so it can't
be loaded twice; Downloads is only the fallback when Drive isn't on this
computer. Tell the owner the file's name and that the app will offer it.

## 3. The format

```json
{"myShelfCorrections": 1, "made": "2026-11-09T15:00:00", "copy": "2026-11-09",
 "job": "Series for the import list",
 "changes": [ {"kind": "series", "row": "<import row id>", "title": "…", "author": "…",
               "was": "Old Name #1", "series": "Name", "num": "2", "why": "…", "sure": true} ]}
```

Every change has a `kind`, its target, and `title` / `author` as they were in the
copy. The target is `"book": "<id>"` (with `"story": "<entry id>"` for a story in
a collection) or, for the import list, `"row": "<id>"` (found again by title and
author if the list was loaded afresh). `was` is the value the change replaces,
as it stood in the copy: for a blurb the stored text as it is, HTML and all
(the app makes it plain itself, and plain text made plain again differs where
a blurb holds an escaped entity), and `""` where the copy had no blurb or page
count, still written, since without `was` the app can't see one typed in
after the copy and writes over it. `why` and `src` are shown beside it.

| kind | what it does | its fields |
|---|---|---|
| `series` | becomes the answer of the import list's ✨ Suggested series and the Library's ✨ Find their series; nothing is made until 📚 Make them there | `series` ("" = in no series), `num`, `sure` = checked on the web here, so the app's check counts it as done |
| `whole` | one series as it should stand: wrong stories out (back to books of their own, or, when `to` names the series they belong to, into that series' collection at its number, made if there is none), one book twice made one, loose books moved in, missing ones added as Want to read with pages, blurb and their number in the series (the number from build 2026-11-29.7 on; before, they came in order but unnumbered), all in series order; a new collection when `book` is absent; `join` (build 2026-12-11.13 on) brings in the stories of other collections of the same series, kept apart because their books have different writers, and those collections go; `sets` takes a box set apart: its books stand in the items and the set goes, unless it has a mark, a stage or notes of its own; a `file` on an item or its add is the set's Drive file, which a story with none opens; `rename` gives an existing collection the series' name and author; `{self}` turns a collection that holds no stories, because it is the one book read, into that book's story at its number, its rating, dates, stage and notes going with it | `name`, `author`, `book` + `was` (its story ids in the copy), `items` ({story}/{book}/{add}/{self}) in order (a story's `pos` is also its number where it has none, build 2026-12-11.7 on; `set` true writes it over one it has), `out` ({story, why, to?: {name, pos}}), `drop` ({story, into, merge?}), `fold` ({book, into, why?}: a loose book that is one of its stories under another title, build 2026-12-09.11 on), `join` ({book, was}), `sets` ({story} or {book}), `rename` — write it with `corr.File.whole` |
| `blurb` | replaces a book's, story's or collection's blurb | `to` (plain text, blank lines between paragraphs); `doubt` starts it unticked, saying why (build 2026-11-13.10 on) |
| `pages` | sets the page count | `to` (digits); `doubt` starts it unticked, saying why (build 2026-11-13.10 on): a count more than 30% from the one there now, since which edition is theirs is theirs to say |
| `by` | who really wrote a book, collection or story (build 2026-12-11.13 on), where a file's name left a publisher, a shop's address or the title as its author | `to`, `was` (a story's own author, or its collection's where it names none) — `corr.File.by` |
| `stands` | a loose book that was looked up (build 2026-12-11.13 on): `series` and `num` for one alone in its series, which then counts as Part of a series; no `series` for one in none, which stands under Standalone, checked: in no series in the Library's Group by and is never asked about again; only fills, so the file goes in by itself | `series`, `num`, `at` (the day it was looked up), `was` ("" for a book that says nothing yet) — `corr.File.stands` |
| `dates` | puts a book's or story's own stage and readings back as a copy had them (build 2026-11-10.1 on); one changed since the copy starts unticked | `to` / `was`: {status ("" = a tale answering with its volume), dnf, readings [{start, end, open}]} — `corr.File.dates` |
| `fic` | a row of the import list that is fan fiction becomes a fic there, with its fandoms, under ✍️ Fics for ＋ Add (build 2026-11-10.14 on); the list changes, not the shelf, so no ↶ | `row`, `fandoms` (the owner's own names where they have them), `link` — `corr.File.fic` |
| `words` | a book's, collection's or story's genres, tags and Set in (build 2026-11-10.13 on): one row a book, a pill per word the owner can switch off; a row that only adds is folded, ticked; a new genre joins their genres only when used, and one ↶ takes it away | `genres` / `tags`: {add, remove, was}; `setin` (not on a story): {add, replace, was}; `was` is the item's own list in the copy — `corr.File.words` |
| `rename` | one author, series, tag, genre, fandom, character or pairing written two or more ways, made one (build 2026-11-15.8 on): a pill per spelling with how many books carry it now, the lit one kept; the press hands them to Tidying up's own merges, one ↶ for all | `what`, `names` (every spelling as the copy writes it), `keep`, `doubt` starts it unticked; a pair the owner once left in Tidying up starts unticked by itself — `corr.File.rename` |
| `world` | fandoms of one world (build 2027-01-02.8 on): added to the world of that name in 🌍 Worlds, or to a new one, after the file's renames; nothing leaves a world, nothing is written on a fic; in the press's ↶ | `name`, `fandoms` as they are kept |
| `author` | the lines of an author's panel, as ✨ Who they are writes them (build 2026-11-15.10 on): into `settings.authorBios` under the folded name; a setting, so no ↶; a panel that already has lines starts unticked | `name` (as the shelf writes it), `text` (three short lines, to the reader as "you"), `known` (up to six titles), `was` (the panel's lines in the copy, "" for none) — `corr.File.author` |
| `screen` | films and series made of a book (build 2026-11-15.11 on): on a collection what was made of the series as a whole or of several of its books (a television series), on a story a film of that one book; only what the item doesn't have yet is added, not seen; an empty `to` only marks a book or collection asked about, so the app's ✨ never asks again, and those rows stand folded; a story is asked about with its collection, so a story row only adds; one ↶ | `to` ([{kind film/series, title, year}]), `was` (the item's list in the copy; a list changed since starts the row unticked) — `corr.File.screen` |
| `cover` | a cover for a book, collection or story (build 2026-11-16.2 on). The copy has no pictures, so the app reads the owner's own first and gives a row only where it is missing, under 400 px tall or a grey scan, never where they pasted or chose it (`covMine`); one that is theirs by its date alone (before 9 November 2026, unmarked) starts unticked (build 2026-11-16.5 on); a book's or story's row takes the first url better than theirs, ticked; a collection's shows theirs and up to four, and changes nothing until one is tapped; kept at 800 px on the long side, 100 a press, one ↶ each; with `swap` (build 2026-12-22.32 on) a book or story whose good cover was made for another one gets a row too, both pictures shown, ticked, and the file then never goes in by itself (`corr.File.cover(..., swap=True)`) | `urls` ([{url, src, w, h, label}], best first; w × h measured here with `corr.cover_look`, never a grey one; `label` names a collection's choices: "series art", "box set", "#1") — `corr.File.cover` |
| `coverat` | the public address a cover came from (Apple or Amazon; Open Library's are passed over), handed to the computer's list: it checks the picture there is the one kept here, and then the cover needs no copy in the cloud; fills only, so the file goes in by itself; no ↶ | `book`, `story`, `u` — `corr.File.coverat` |
| `upcoming` | a book of a series after the last one the shelf holds, out already or announced (build 2026-11-16.8 on), filed the way 🔎 Is the next one out? files a find: ⌛ Don't have it yet, Want to read, with its date in `nextOut`; a story at its number inside the collection, else a book of its own in the series; a title the shelf holds is left out, a number the collection already holds under another title starts unticked; one ↶ | `book` (the collection; none for a series of separate books), `series`, `author`, `title`, `pos`, `date` (YYYY-MM-DD, YYYY-MM or YYYY), `out`, `url`, `src` ("Hardcover" reads as Hardcover's on the book, anything else as 🔎) — `corr.File.upcoming` |
| `similar` | about ten books or series like one favourite, a book or a collection marked 8 or more (build 2026-11-20.8 on): kept beside the shelf in meta `simFav`, shown on the favourite's page under More like this with no press and in the Library's 🧭 Like your favourites, where ★ adds one and ✕ never shows it again; no ↶; a favourite with a list already starts unticked | `book`, `mark`, `picks` ([{title, author, series, why}], a series by its first book, nothing the shelf, import list or Drive holds) — `corr.File.similar` |
| `drive` | the Drive file that is a book or story (build 2026-11-29.8 on), for what 🔗 Connect your Drive files left to check by hand: written where its Use it writes (a tale of a split volume gives the file to its volume), the book marked yours; one given a file since the copy starts unticked; one ↶ | `book`, `story`, `file` ({id, name, size, mime} from the copy's Drive list), `was` (the file name there in the copy, "" for none); or, from build 2026-11-29.9, `none` (the ids of the files it was offered) and no `file`: ✕ None of these for that book, kept in `settings.drvConnNot`, no ↶ — `corr.File.drive` (`none=`) |
| `bring` | a Drive file that is a book the shelf doesn't have (build 2026-12-08 on): into the collection of its series at its number, a new collection where several of a series new to the shelf come in one press (`make`, written together in series order), or a book of its own; with its file, pages, blurb, year (not on a story), ISBN, genres and tags (the owner's own words) and cover, downloaded at the press as 🖼 Covers' are; Want to read, a fic as read; a file a book holds, a title the shelf has by that author or a fic whose AO3 work is on the shelf is left out; a number the collection holds under another title starts unticked; one ↶ with the covers | `file`, `title`, `author`, `series`, `pos`, `book` or `make`, `pages`, `blurb`, `year`, `isbn`, `genres`, `tags`, `cover` ({url, w, h}, measured with `corr.cover_look`), `row` (a fic, as the app's `ficFileRow` reads its file) — `corr.File.bring` |
| `prizes` | the prizes a book, collection or story won or was shortlisted for (build 2026-12-02.1 on), written as the file has them, the wins first, one ↶; shown as a 🏆 on the Library's row (🎗 for a shortlist), in Search's 🏆 Prizes, the bookshop's row of winners and Always there's 🏆 Prize winners; a list changed since the copy starts unticked. Made from Wikidata: the work's award received (P166) for a win and nominated for (P1411) for a shortlist, the year from the statement's point in time (P585); a work Wikidata can't tie to the book by title and author is left out | `to` ([{name, year, won}], won false for a shortlist or a nomination; every prize the item has, since the list is replaced), `was` (the item's list in the copy) — `corr.File.prizes` |
| `drvgenre` | the genre a collection's folder stands under when 🗂 Sort your Drive files it (build 2026-11-21.1 on): one of its own genres, the best fit for its blurb; kept in `settings.drvSortGenre`, shown in the plan's ▸ Your series by genre where any series can be given another of its genres; no ↶; already so when it is the first genre, unticked when the owner chose another since | `book`, `genre`, `of` (its genres in the copy), `why` — `corr.File.drvgenre` |

Kinds named for later jobs, which this build counts and keeps but can't use
yet: `upcoming`. Each one
is added to `CORR_DO` in index.html (door 📥 CORRECTIONS FROM A FILE) with
its job, and here with its fields. A new kind never needs a new loader.

## 4. How sure to be

- Only what you are sure of. A book you aren't sure of is left out, not guessed.
- Check on the web (WebSearch) anything you'd only be guessing from memory,
  and mark a series answer you checked `sure`. The in-app series finder's own
  guesses went wrong exactly where memory was trusted: two standalones by one
  author taken for a series, a standalone placed beside a real #1.
- A title that already names its series, "(Series, #2)", needs no answer.
- The copy must carry the series finder's own answers (`copy.serFind`; copies
  saved from build 2026-11-09.10 on do). Without them the file can't see what
  ✨ Find the series already said, and every disagreement arrives unchecked.
  Where your answer differs from the finder's, check it on the web and mark it
  `sure`, or leave it out: the app starts an unchecked disagreement unticked.
  The same series under a longer or shorter name, at the same number, counts
  as the same answer and keeps the finder's name.
- `sure` goes on a standalone too ("" series) when the web said so.
- For `whole`: take a story out only when it is surely another series or
  another author's; make one only what is truly one book (a translation of the
  same book is one; a sequel isn't). A missing book's blurb follows the Better
  blurbs rules (only what is about its story: no praise, series talk, ages or
  links) and its pages are a print edition's. Stories keep no year in the app.
- What `whole` needed, measured on a batch of 100 series:
  - Hardcover's series lists skip numbers (one held 41 of 62 books; on
    another, the four numbers it skipped were exactly the four stories it
    couldn't place), carry
    translations and box sets at a book's number, and sometimes answer with an
    umbrella series of the same name. So a story Hardcover can't place is not a
    wrong story: every series is checked on a page that lists it whole, and
    Hardcover is the hint. Missing books by another author than the
    collection's are an umbrella's, never this series'.
  - Two passes keep it cheap: first the lists (which story is which number,
    which is out, which is the same book twice, what is missing), then blurbs
    and pages only for the books that pass adds, from Hardcover's own text
    where it is about the right book, the publisher's page otherwise.
  - A blurb nobody could read word for word stays empty; never one written
    from a summary.
  - More than 40 missing (as ✨ Find their series starts them unticked): add
    none and say how many in `why`.
  - A book inside an omnibus or box set already in the collection isn't
    missing.
  - A collection none of whose stories is the series it is named after is
    left out of the file and asked about.
  - Of two copies of one book, the one with readings, a rating or notes is
    kept; when both have them, neither is dropped, unless the drop says
    `merge: true` (build 2026-11-10.11 on; `corr.File.whole` takes a third
    `True` in the pair). Then the kept copy takes the other's rating, ♥,
    stage and notes where it has none, and its readings as one book read:
    every dated reading once, undated ones only up to the most either copy
    had, so a dated finish and an undated "finished" count once. Keep the
    copy that carries the file, blurb and cover; the row says what goes with
    it. A copy with highlights on another file than the kept one's stays two.
    When the two are in a collection whose numbers aren't all known, list
    every story in its present order as the items, so nothing moves.
  - A story taken out because it is another series' book carries that series
    in `to` (its name and number, from the checker's reason), so it goes into
    that series' collection: taken out without it, a run of one series' books
    lands on the shelf loose, one by one. Only a book of no series goes back
    on its own.
  - `why` is shown to the owner (240 letters): which pages it was checked on,
    and anything they should know, in their words, never the checker's notes.
  - A checker's `out` may carry `pos`, the book's number in the OTHER series:
    read `out` before `pos`, or every move lands placed in the series it is
    leaving.
  - A series the shelf already keeps as a collection by the same hand is
    filled, never made a second time: `corr.File.whole` refuses `coll=None`
    for it and names the one there (`File.existing(name, author)` asks
    first). A file planned from a copy older than an earlier file's load
    passes that file as `File(job, shelf, pending=[path])`, so its new
    collections count too. Two parts of one job once made a second
    collection for 5 series (the app's 🧹 Make them one, in Tidying up,
    joins such a pair). A loose book that is already one of the
    collection's stories is left out of the items: 📚 A book that's
    already a story folds it in with its file. That card matches by
    title, so a copy under another title ("Kite Days #4", a subtitle, a
    shop's longer name) is never offered there: name it in `fold`
    (`corr.File.whole(..., fold=[(book, entry)])`, build 2026-12-09.11
    on), and the story takes its file, pages, blurb and ISBN. A copy with
    readings, a rating or notes of its own is left where it is.
  - A change that makes a NEW collection goes first in the file: a story
    another change moves there by `to` then finds it (`serInColl`) instead of
    making a second one.
  - A collection with no stories at all (the collection itself carries the
    reading and the notes) is filled like any other: the book it is goes in
    as `{self}` at its number, the collection takes the series' name with
    `rename`, the rest are added. A standalone is left alone. Its collection
    blurb waits for a later file: `{self}` takes the collection's blurb down
    into the story, and a press applies blurbs before series.
  - A collection whose stories are all a spin-off (Herman Parish's Amelia
    Bedelia Chapter Books in a collection named for Peggy Parish's series)
    becomes the spin-off with `rename`; the collection's own rating, blurb
    and notes stay where they are, and `why` says so.
- A collection's own blurb rides in the same file as kind `blurb` on the
  collection's book id, written the way ✨ A blurb for the whole collection
  writes it (`cwSeriesAsk` + `CW_BLURB` in index.html: the series as a whole,
  about 120 to 170 words, no plot, no titles) from its books' blurbs as they
  will stand after the file, the added books' included. Only a collection
  with no blurb of its own, and only once at least two in three of its books
  have one; the rest wait for the blurbs job. A collection the file makes
  has no id yet, so its blurb comes in a later file. One press changing a
  collection twice (its blurb and its series) needs build 2026-11-09.30's ↶,
  which walks a press's changes back last first.
- A publisher's description can be read word for word from the iTunes search
  API (`itunes.apple.com/search?media=ebook&term=…`), where a fetched page
  only comes back summarised.
- What worked for checking hundreds at once: Hardcover first, free, from a
  `?db=copy` page (`fetchHardcover` / `fetchHardcoverSeries`, about a second
  each, results handed out through the :8768 drop box), then the web only for
  what Hardcover doubts or doesn't know.
- For `words` (genres, tags and Set in):
  - Read what the app's ✨ Claude reads the shelf never reached: a book,
    collection or story whose key (`book id`, or `book id|story id`) is not
    in `copy.settings.claudeReadSeen` with the same fingerprint (`readSig`:
    the strHash of `readWords`), or has under 80 letters written. Fics are
    left alone: their tags are AO3's own.
  - Genres from the owner's own list; a new one only where none of theirs
    fits, in the list's style. A genre is taken off only when the text
    clearly contradicts it.
  - Tags theirs first, spelt as they spell them; a new one only where none of
    theirs says it, and at most four new on one book. Never a word they keep
    for their own lists or notes (the `kwCats` families of that kind), an
    opinion of the book, an age or audience, or a genre again as a tag. A tag
    that only names a bookshop's shelf or a reading age, the categories an
    import brings in, is taken off.
  - A story gets genres of its own only where it clearly isn't like the rest
    of its collection: its own REPLACE the collection's. Tags true of the
    whole series go on the collection, a story's own on the story.
  - Set in as the book says, at most three places: a country, a US state, a
    city as "City, Country", a made-up place by its own name. From the blurb,
    else checked on the web; never guessed. A Set in that's clearly wrong is
    replaced (`setin_replace`). A story's places go on its collection.
  - A book or collection with under a line written is looked up on the web;
    its stories follow the collection.
  - `why` says where anything not in the blurb came from.
- For books coming in from the import list (series answers for its rows):
  - The app's own matcher (`markDupes`, title AND author) decides what is
    already on the shelf; a title alone matched other authors' books.
  - 📚 Make them puts a row into a collection the shelf already has at the
    END, not at its number, and makes a collection of one for a series with
    one book on the list. So a series-made-whole file follows the import, from
    a copy saved after it, and covers every collection the import made or
    filled.
  - A series group takes in the list's Want to read rows with the same
    answer too.
  - A short story is answered with the book of stories it was first printed
    in, at its place in that book's contents.
  - Fan fiction on the list goes in as kind `fic`, never as a series answer.
- For `cover`:
  - The page may download from Amazon (`m.media-amazon.com/images/P/<ISBN-10>.01.LZZZZZZZ.jpg`),
    Open Library (`covers.openlibrary.org/b/isbn/<ISBN>-L.jpg?default=false`, which redirects to
    archive.org) and Apple (`*.mzstatic.com`): all three answer with Access-Control-Allow-Origin
    (measured 2026-11-16). Hardcover's covers go through the owner's Supabase function, whose
    downloads count against their cloud allowance: never for a whole-shelf job.
  - Apple: `itunes.apple.com/lookup?isbn=` or `/search?media=ebook&term=`; its `artworkUrl100`
    with `100x100bb` changed to `1400x1400bb` is the full picture (one measured 915 × 1400).
    Amazon sends a 43-byte blank where it has none, Open Library a 404 with `default=false`.
  - Apple's search, and matching its batch lookup back by title, needs more than the words
    of the title: one run gave a bilingual Spanish edition for every book of a series
    ("<Spanish title> / <English title>") and Volume 1's cover for later volumes of light
    novels, since "<series>: Volume 14" shares three words in four with "Volume 1".
    Turn down an answer in another language (two words like de, una, der, les, Band that
    the title lacks; a "/" alone is no sign, since a box set lists its books with one) or
    with another volume number ("Vol.", "Volume", "Part", or a number ending the book's own
    title). A series place on one side only ("Book 3: The Glass Owl", "#5", "<title>:
    <series> 4" at the end of Apple's title) is the same book. Match the title without its
    brackets: "<title> (<series>, #2)" shares its series words with every book of the
    series, which let a German edition through. And match the author by surname: a shared
    first name alone once gave a cover of another writer's book.
  - Download every candidate here and keep only what `corr.cover_look` measures: its real
    size, and never a grey one. Under 400 px tall is no better than a small cover.
  - Order the file with ticked rows first: the app shows twelve rows at a time and ✓ Use
    takes ticked rows in file order, so rows below the fold would otherwise go in unseen.
    Books and stories with no cover first, then those with one, then collections (each
    waits for a tap).
  - Pace it: one request at a time to each site, a second or two apart. Eight parallel
    helpers once got this computer refused by iTunes and Open Library for a while.
  - Leave out only a story or book whose `covMine` is true: the app never offers it. A cover
    with no mark from before 9 November 2026 is offered unticked when it is small or grey, so
    those stay in the file.
  - A collection's choices: the series' own art or a box set where one exists (an Apple
    search for "<series> box set" by the same author), then its first books' covers, each
    labelled.
- The web search tool allows 200 searches a turn, SHARED by every subagent
  running in it. Four checkers of about 60 books each used it all; give each
  a cap ("at most 45 searches") and let one search cover an author's books.
- One job a file. A few hundred books a chat is a sensible size; say how far
  you got and where the next chat carries on.
