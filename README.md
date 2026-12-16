# 📚 My Shelf

A personal reading tracker and journal in **one HTML file**: books, fanfics, AI
stories and what you watch, with an ebook reader, your own files and a shelf's
worth of games built in. It works offline, needs no account and has no build
step. If you want the same library on your computer and your phone, it syncs
through a free Supabase project of your own.

<p align="center">
  <img src="art/guide-lib-shop-pc.webp" width="820" alt="The Want to read list laid out like a bookshop: rows of covers picked from the shelf, and under the chosen cover a card with its blurb and the buttons Read now, A taste, Up next and Let it go">
</p>

Every picture on this page comes from the app's own guide, taken on a shelf of
invented books.

## Why you might like it

- **Your library stays with you.** It lives in your browser (IndexedDB). Sync,
  if you turn it on, goes to *your own* Supabase project, where row-level
  security locks every row and picture to your login.
- **Offline first.** Reading and editing never wait for the network. Sync is a
  layer on top that catches up when you are online.
- **No lock-in.** One button exports the whole library as a single JSON file,
  and every later build can still read it.
- **More journal than database.** A book gets a page: notes, quotes, what you
  liked and didn't, pictures, a map, your guesses and a letter to open when you
  finish.
- **It reads, too.** Open an EPUB, PDF or comic inside the app and it keeps
  your place, turns a selected line into a quote and can read aloud.
- **The game is optional.** Tasks, challenges, medals, games made from your
  own shelf, a room and a pet are there if you want them, and can be turned
  down or off.
- **A guide comes with it.** The **?** button opens a book with a picture and
  numbered steps for every job, and **▶ Show me** points at the real buttons.

## What it does

### Keeping track

<img src="art/guide-book-head-ph.webp" width="250" align="right" alt="A book's page on a phone: its cover, title, author and series, the stage Reading now, a Finish it button, a mark of 9.0, and the page it has reached with a timer, a sprint and the buttons that open its file">

- Stages: *Want to read*, *Reading now*, *Finished*, plus **On hold** and
  **Did not finish** with your own reasons, and **Don't have it yet**.
- Marks out of ten, to a tenth, and favourites. The app may suggest a mark; it
  never sets or changes one.
- A **readings list** on every book: each time you read it, with its dates and
  its own mark. Choosing *Reading now* again later is the reread.
- Series, and **collections**: one entry holding many stories, each with its
  own stage, mark, notes and cover where it differs from the collection.
- Fanfics (fandoms, characters, a link to the work), stories written in a chat
  with Claude, read chapter by chapter, and films and series with their
  episodes ticked.
- Format, language, pages, where it is set, who has borrowed it, a reading
  timer and sprints.
- Whatever counts for books counts for the stories inside a collection too.

### A book's page

- A rich-text blurb, free notes, liked and disliked lists, quotes typed or
  read off a photo, and highlights brought from an e-reader.
- Covers and any number of pictures to drag, tilt, crop and layer, sticky
  notes, drawing, a background of your choice, a map with pins.
- Before you finish: guess your mark, write what you think will happen, seal a
  letter. After: a quiz on the book, if Claude is set up.
- Songs for a book, its film or series, and more books like it.

<br clear="right">

### Reading in the app

<p align="center">
  <img src="art/guide-rd-page-pc.webp" width="820" alt="The reader: a chapter of a book in a serif face on a cream page, with a progress line marked by chapter, the page number, the time left in the book, and Listen and night-light buttons at the foot">
</p>

- **📖 Read it here** opens an EPUB, PDF, Word, FB2, comic, HTML or text file
  of your own. DRM-free files only.
- It keeps your place, shows pages or a scroll, has a contents panel and a
  find box, and lets you choose the typeface, size and paper.
- Select a line to keep it as a quote with its page, or to ask what a word
  means.
- Read aloud with a sleep timer; rain, a fire, a forest, the radio or your own
  songs behind the page; a warm, dim light at night.
- Manga chapters from MangaDex, old books read aloud by volunteers, and books
  a library lends online, where those services have them.
- With Google Drive connected (read-only), files in a Drive folder open in the
  reader, are matched to the books by name, and can be kept on the device for
  offline reading.

### Getting books in

- **＋ Add book**: fill it in yourself, paste a blurb, photograph a cover, type
  an ISBN or photograph the barcode, or paste a list of series.
- **🔎 Auto-fill** looks a book up (Google Books, Apple Books, Open Library,
  AniList, Kitsu, and Hardcover once its function is set up) and offers the
  blurb, genres, pages, year and cover for you to apply.
- Imports: a Goodreads or StoryGraph export, an AO3 list as CSV, a ReadEra
  backup, highlights from Kindle, Kobo or KOReader. See [Importing](#importing).
- A story read aloud on YouTube, from its link, and a chat with Claude, from
  its export or the 📚 button (`chat.user.js`).
- AO3 is never fetched by the app. Its works arrive through your own browser
  (a bookmark or the 📚 button) or a CSV.

### Finding things again

<p align="center">
  <img src="art/guide-today-bench-pc.webp" width="760" alt="The Today tab on a computer: five tiles (Bench, Reading, Series, Notes, Corner), a Needs a look card with two things waiting, and counts of books with no cover, blurb, genres or page count">
</p>

Nine tabs: 🏠 Today, 📚 Library, 🎲 Challenges, 🔍 Search, ✨ Insights,
❝ Quotes, 🕘 History, 🧰 Shelf care and ⚙ Settings. On a phone four of them
sit in a bar at the foot of the screen and the rest behind ⋯ More.

- **🏠 Today**: the book in your hands, what is up next, the year against your
  aim, and the day's small things.
- **📚 Library**: a list, a wall of covers, spines or a table to edit many
  books at once; sorted, grouped and filtered; your own bookcases; *Want to
  read* as a bookshop with a taste of the first page.
- **🔎 Jump** (Ctrl+K) goes to any book or any place in the app.
- **✨ Insights**: your year wrapped, what you rate highest against what you
  read most, pages and days, an atlas of where your books are set.
- **🧰 Shelf care**: what is missing from your books, duplicates, names
  spelled two ways, better covers and blurbs.

<p align="center">
  <img src="art/guide-in-atlas-pc.webp" width="700" alt="The atlas in Insights: a world map with five countries shaded by how many books are set there, and the list of countries under it">
</p>

### The game, if you want it

<p align="center">
  <img src="art/guide-ch-games-pc.webp" width="760" alt="The games in Challenges, grouped under headings such as Which book is it?, each game a picture tile: Guess the book, Sliver of Cover, Hear it, Twenty Questions, Odd One Out and more">
</p>

- XP, levels and gold to spend in a shop of looks for the app.
- 🎲 **Challenges**: three small tasks a day, a dare drawn blind from your
  want-to-read pile, a challenge of your own for the month, bingo, a long road
  walked a page at a time, your own records to beat.
- Games made from your own shelf: guess the book, cover puzzles, sudoku,
  pipes, detective cases and more. Each is won from what the screen shows,
  never from remembering one book out of thousands.
- 🏅 Medals on ladders, each able to list the books behind it. A medal once
  earned is never taken back.
- Cards and packs, a room to furnish, a pet that grows with your pages.
- Corner notes, sounds and creatures are turned down or off in ⚙ Settings.

<p align="center">
  <img src="art/guide-lib-rest-pc.webp" width="760" alt="The shelf at rest: a dark wall of the shelf's covers drifting behind one kept quote and the book it came from">
</p>

### What it does not do

Nothing is shared with other people: no friends, feeds, clubs or trading. The
one thing it can share is a read-only page of one list, at a long random
address. There are no prices, and no notification except an optional evening
nudge. [`HOUSE-RULES.md`](HOUSE-RULES.md) has the whole list.

---

## Getting started

### Option 1: just use it, with no account

1. Download this repository (green **Code** button → *Download ZIP*) and unzip it.
2. Open `config.js` in a text editor and empty the values, so the copy is not
   tied to anyone's cloud: `url: ""`, `anonKey: ""`, `googleBooksKey: ""`,
   `googleClientId: ""`, and delete the `goodreadsFunction` line.
3. Open `index.html` in Chrome, Edge or Firefox.

The app then runs in local-only mode: no sign-in screen, everything saved in
that browser. Export a backup now and then.

> **`config.js` in this repository is filled in.** It holds the public
> settings of the project this copy is served from. They are not secrets, but
> they are not yours: a copy that keeps them shows that project's sign-in
> screen. Empty them (above) or put in your own (Option 3).

### Option 2: host it on GitHub Pages

1. **Fork** this repository, or push a copy to your own GitHub account.
2. Edit `config.js` as in Option 1, step 2, and commit.
3. On your repository: **Settings → Pages → Build and deployment → Source**,
   choose **Deploy from a branch**, branch `main`, folder `/ (root)`, **Save**.
4. After a minute the app is live at `https://<your-username>.github.io/my-shelf/`.

Without sync each browser keeps its own library. For one library on every
device, do Option 3 too.

### Option 3: turn on sync

A private login and the same library on every device. About ten minutes, once.

1. Go to [supabase.com](https://supabase.com), sign in, **New project**. Any
   name, any strong database password (the app never needs it). Wait for setup
   to finish.
2. In the sidebar open **SQL Editor → New query**. Copy **all** of
   [`schema.sql`](schema.sql), paste, **Run**. It is safe to run more than
   once. It creates the `books` and `meta` tables, the private `shelf` storage
   bucket for covers and pictures, the public `shares` bucket for a page you
   choose to share, the tables behind the optional evening nudge and the door
   for Claude, and the security rules that lock every row and picture to your
   login.
3. Open **Project Settings → API** and copy two values:
   - **Project URL**, like `https://abcd1234.supabase.co` (the bare address,
     with no `/rest/v1/` on the end)
   - the **anon / public** key (on newer projects, the *Publishable key*;
     either works)
4. In `config.js`, put them in `url` and `anonKey`. Commit and push; Pages
   redeploys itself.
5. Open your live address, **Create an account** (email and password), and you
   are in. On your phone, open the same address and sign in with the same
   account.

> **Tip:** Supabase asks new accounts to confirm their email by default. For a
> personal app you can turn that off under **Authentication → Sign In /
> Providers → Email → Confirm email**.

> **Note:** the address and anon key in `config.js` are public by design. Your
> data is protected by row-level security, not by hiding keys.

### Put it on your phone's home screen

Open your address in the phone's browser and choose **Add to Home Screen**
(Share menu on iOS, ⋮ menu on Android). It installs like an app, opens
full-screen with its own icon, and works offline.

### Optional extras

Each one is independent, and the app works without any of them.

<details>
<summary><b>A Google Books key for Auto-fill</b> (<code>config.js</code>)</summary>

Auto-fill works with no key, but Google's keyless quota is shared per network
and sometimes runs dry; the app then falls back to Open Library. For a key of
your own: [console.cloud.google.com](https://console.cloud.google.com) → create
a project → **APIs & Services → Library**, enable the **Books API** →
**Credentials → Create credentials → API key**, and paste it into
`googleBooksKey`. Before committing it, restrict the key to your site
(Websites → `https://<your-username>.github.io/*`).

</details>

<details>
<summary><b>Google Drive for your files and backups</b> (<code>config.js</code>)</summary>

`googleClientId` takes a Web client's ID from Google Cloud → **Google Auth
Platform → Clients**, with your site's address as its authorised JavaScript
origin. It is not a secret: reading a Drive still takes that Drive's owner
signing in and allowing it. Left as `""`, the app shows no Drive buttons.
Choose the folder in **⚙ Settings → ☁ Devices and Drive**.

</details>

<details>
<summary><b>The six Supabase Edge Functions</b> (need sync)</summary>

Some services refuse to answer a web page, or need a key that must not sit in
one. For those the app asks a small function in *your* Supabase project. Each
`*-function.ts` file opens with its own steps; they all deploy the same way:

**Supabase → Edge Functions → Deploy a new function → Via Editor**, give it
the exact name below, delete the sample code, paste the whole file, **Deploy**.
The name is the address: renaming the title afterwards does not change it.
When a file changes in this repository, paste and deploy it again; secrets
stay.

| Function name | File | What it is for | What it needs |
|---|---|---|---|
| `claude` | [`claude-function.ts`](claude-function.ts) | Claude reads photos of covers and pages, and answers what the app asks it (write-ups, quizzes, suggestions) | Secrets `ANTHROPIC_API_KEY` (your own Anthropic API key, which is billed to you) and `ALLOWED_EMAILS` (the email you sign in with; without it the function answers nobody) |
| `hardcover` | [`hardcover-function.ts`](hardcover-function.ts) | Hardcover in Auto-fill, the books of a series, other readers' stars | Secret `HARDCOVER_TOKEN` |
| `goodreads` | [`goodreads-function.ts`](goodreads-function.ts) | Reads one of your Goodreads shelves from its feed, with no file to download | Secret `GOODREADS_RSS`, your feed link. It carries a private key, so it never goes in `config.js` |
| `mangadex` | [`mangadex-function.ts`](mangadex-function.ts) | Finds a manga at MangaDex and reads its chapters in the app | No key. It uses the `ALLOWED_EMAILS` secret of `claude`. Every page picture passes through your project and counts against its monthly transfer |
| `nudge` | [`nudge-function.ts`](nudge-function.ts) | One evening notification on your phone | No secrets. Follow **⚙ Settings → 🔕 Sounds and notes → 🔔 An evening nudge**: it shows the SQL to run, with the schedule that calls the function every 15 minutes. Then turn off the function's JWT verification, as the file says |
| `door` | [`door-function.ts`](door-function.ts) | A read-only door: a Claude chat, or the Claude app through a connector, reads your shelf as the cloud holds it. It also takes in what the 📚 button hands over | No secrets. Follow **⚙ Settings → 🔑 Keys and services → 🚪 A door for Claude**: run the SQL the card shows, turn off JWT verification, then make the key there. The table keeps only the key's fingerprint |

If a function was made under another name, `goodreadsFunction` in `config.js`
can name the Goodreads one; the others must be named exactly.

To check Claude: **⚙ Settings → 🔑 Keys and services → 📷 Reading text in
photos → Check Claude**. It says "Claude answered" or names the step to look
at. Without the function, photos are read by a text reader inside the browser
and nothing is uploaded.

</details>

<details>
<summary><b>The 📚 button for Claude chats and fics</b> (<code>chat.user.js</code>)</summary>

A userscript. It puts a round 📚 on
claude.ai, AO3 and fanfiction.net that keeps a chat or a fic for My Shelf,
with any words you selected as a quote. The app links to it from the import
card in 🧰 Shelf care, for Firefox with Tampermonkey. It learns where your My Shelf is the first time you
open the app in the same browser. With the button's key from the door's card,
it can send through your cloud instead.

</details>

---

## Importing

1. Export your library:
   - **Goodreads:** My Books → Import and Export → Export Library
   - **StoryGraph:** Manage Account → Export StoryGraph Library
2. In My Shelf open **🧰 Shelf care**, go down to **📥 Adding**, open
   **📥 Import from Goodreads / StoryGraph / AO3** and press **⭱ Choose an
   export file**. With the `goodreads` function set up, **📚 Straight from
   Goodreads** reads a shelf with no file.
3. The books wait on the import list, by stage. Nothing is added until you add
   it, one book or a whole section at a time. Books already on your shelf are
   marked.
4. A set of them can land as **one collection**, each book a story inside it.

The same place takes an AO3 list as CSV, a ReadEra backup, and photos or text
with several books in them.

## Backups

Your library lives in your browser. The app asks the browser to keep its
storage, but the backup *you* control is the one you export. All of this is in
**⚙ Settings → 🛟 Backups and room**:

- **⭳ Export backup file** downloads one `.json` with every book, cover,
  picture and note, and the lists you have built up. It restores onto any
  device.
- **⭱ Import backup file** merges one back in.
- **＋ Back up now** and **Automatic daily backup** keep copies inside the
  browser. They live beside the data, so the exported file is the one that
  survives anything.
- With Drive connected, **☁ Put the backups into your Drive** sends the daily
  copy to a folder called *Shelf backups*: the words every day, the pictures
  once a week.
- A deleted book waits thirty days in the bin (🕘 History) with its covers and
  pictures.

## How sync works

- **Local first.** The copy in your browser is the source of truth. Nothing
  waits on the network.
- **Up on save.** Every save queues an upload. Offline, the queue is kept and
  sent when you are back.
- **Down on open.** Signing in, coming back online or opening the app fetches
  what other devices did meanwhile. It asks the cloud which books and lists
  changed, not for all of them.
- **When two copies of a book meet**, lists such as quotes and readings are
  merged, and each plain field (the mark, the stage, the title) takes the copy
  that changed it last. A device left closed for days does not undo the
  other's work. There are no merge prompts.
- **Covers and pictures** go to your private storage bucket as smaller copies
  and are cached on each device. A cover that came from a shop's or a
  library's page can stay there, with no copy in your cloud.
- **⚙ Settings → ☁ Devices and Drive → ☁ My copies** shows each device's copy
  and what is still waiting to go up.
- **Signed out is not locked out.** The sign-in screen has *Use offline on
  this device*, and signing in to a different account asks before mixing
  libraries.

## Questions

**Is it free?** The app is. GitHub Pages hosts it free, and it is built to
stay inside Supabase's free plan: ⚙ Settings → 🛟 Backups and room shows what
is using the room, and the app counts what the cloud sends. Claude, if you set
it up, is paid for with your own API credit.

**Anyone can open my address. Can they see my books?** No. They see a sign-in
screen. Every row and file in Supabase is scoped to your user id.

**What if I never set up Supabase?** The app runs in local-only mode for good.
That is a supported way to use it.

**What if Supabase is down?** The app reads and writes locally, says "Sync
paused — will retry", and catches up by itself.

**Can I use it without GitHub?** Yes. Keep the folder anywhere and open
`index.html` in a browser.

**Does it work on a phone?** Yes. There is no separate phone version: the
layout rearranges itself for the width and text size it has.

## The files

<details>
<summary>What each file in the repository is</summary>

| File | What it is |
|------|------------|
| `index.html` | The entire app: HTML, CSS and JS in one file of about 10 MB. |
| `config.js` | The Supabase address and anon key, and the optional Google Books key, Google client ID and Goodreads function name. Empty, the app is local-only. |
| `schema.sql` | Paste-once Supabase setup: tables, buckets, security rules. |
| `sw.js` | Service worker, so the app itself opens offline. |
| `version.js` | Build stamp, rewritten by the pre-commit hook. The app shows it, and the offline cache is named after it. |
| `share.html` | The read-only page a shared list opens on. It draws one file from the public `shares` bucket, named after the `#` in its address. |
| `words.json` | The list of English words, by level, behind 📖 Word of the day. |
| `chat.user.js` | The 📚 button for claude.ai, AO3 and fanfiction.net, as a userscript. |
| `claude-function.ts`, `hardcover-function.ts`, `goodreads-function.ts`, `mangadex-function.ts`, `nudge-function.ts`, `door-function.ts` | The six optional Supabase Edge Functions, described above. Each file says how to set it up. |
| `manifest.json`, `icon.svg`, `icon.png`, `icon-512.png`, `icon-maskable-512.png` | Home-screen install bits. |
| `art/` | The app's own pictures as WebP (medals, games, cards, the owl, and the guide's pictures, `guide-*-pc` for a computer and `guide-*-ph` for a phone), the fonts in `art/fonts/` and the sounds in `art/sounds/`. The app lists them with a fingerprint each, so a picture and its line in `index.html` change together. |
| `HOUSE-RULES.md` | What the app keeps, what it does not do, and the routines every change follows. |
| `dev-check.html` | Developer tool, not part of the app: a smoke test, and a sweep that opens every screen at a row of widths and fails if anything scrolls sideways. |
| `tools/` | `map.py` prints the line of any section, design note or function in `index.html`. `mcp_probe.py` tests the door's connector address. |
| `.github/` | The `checks` workflow: after every push to `main` it runs the smoke test and the layout sweep in a browser and keeps the report. |
| `.githooks/pre-commit` | Stamps `version.js`, and refuses a commit that would leave a shipped build with no What's new entry. Run `git config core.hooksPath .githooks` once per clone or it never fires. |
| `CLAUDE.md`, `.claude/` | Instructions, hooks and skills for Claude sessions working on the repository. Not part of the app. |

</details>

Vanilla JS, no build step, no framework, no npm. `@supabase/supabase-js` comes
from a CDN, and the app runs without it. Three more libraries are fetched from
a CDN only when used: `tesseract.js` (text in photos), `@zxing/library`
(barcodes) and `pdfjs-dist` (PDFs).

## Credits

The fonts in `art/fonts/` are under the SIL Open Font Licence, each with its
licence file beside it: Literata, by The Literata Project Authors; Lexend, by
The Lexend Project Authors; and Atkinson Hyperlegible, by the Braille Institute
of America.

The recordings in `art/sounds/` are by Joseph Sardin of
[BigSoundBank](https://bigsoundbank.com), CC0: Summer Rain on Terrace (its
first 70 seconds), Fireplace #2 and Forest.
