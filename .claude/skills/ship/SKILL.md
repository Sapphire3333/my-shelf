---
name: ship
description: Finish a change to My Shelf and hand it over — measure what it might have broken, run the smoke (and the layout sweep when anything visual moved), write the build's What's new line, commit with a message about the code, take it out of the queue, and end the message on the push block (in a cloud session: push, merge and say it is live). Use this whenever a piece of work in this repo is done and about to be committed — "ship it", "commit", "wrap up", "that group's done" — even when the change looks too small to need it.
---

# Ship a change

Every change ends the same way. Each step below is here because skipping it
once cost a round trip; the reason sits beside the step so it can be weighed,
not just obeyed.

## 1. Measure what it might have broken

Not what it was meant to do: measuring the thing you just built is a
photograph of your own intention. List the screens and widths the change can
reach and measure those, in the running app, and quote the numbers. Start on
the computer layout (the sweep's `1588 ⛶ at 135%` pass); 900 is only the
breakpoint sample. A defect seen only at a setting nobody uses is a
hypothesis, not a finding.

## 2. The smoke — before every commit, no exceptions

**The usual way: all three checks at once.**
`python -I .claude/skills/ship/headless.py checks` runs the smoke, the smoke
with the page's clock a week ahead, and the sweep dealt out to four Chromes,
all at the same time, in headless Chromes of their own. It serves the repo
itself, so nothing needs to be running first. 157 s for all three on
8 December, against 133 + 133 + 544 s one after another. It exits 1 when
anything failed and prints what. The pane recipes below are for watching a
run by eye.

It drives add / stage / rate / progress / finish / import / export / backup /
bin / quests / every screen through the app's own functions, in a throwaway
`myShelf-smoke` database. It is quick, and a commit that skipped it ("only
pictures") once shipped a broken count that CI then caught after the push.

```
preview_start {name: "my-shelf"}                         → a tab on :8766
navigate      http://localhost:8766/dev-check.html
javascript    window.__smoke=undefined; window.__t0=Date.now(); window.__runSmoke(); "started"
javascript    await new Promise(r=>{const t=setInterval(()=>{if(window.__smoke||Date.now()-window.__t0>26000){clearInterval(t);r()}},250)});
              window.__smoke && {bad:window.__smoke.bad, rows:window.__smoke.rows.length,
                failed:window.__smoke.rows.filter(r=>!r.ok).map(r=>r.name+": "+r.note)}
```

Pass is `bad: 0`. If the second call comes back empty, call it again; the run
continues between calls.

When the pane is hidden or busy, `headless.py smoke` or `headless.py sweep`
runs just one of them the same way: no stubs needed, no sound, and nothing of
the desktop's browser touched. Each Chrome gets a port the system says is
free: several chats share this folder, and two Chromes given one port share
one page, each run wrecking the other (8 December).

**What a fix was measured on becomes a check.** The cases you built to prove
the change (the file names, titles and rows that went wrong) go into the
smoke as a check of their own before the commit, in the shape of the ones
after "what each fix since was measured on" in `dev-check.html`: invented
names of the same shape, a shelf of their own in memory through `onShelf`.
A probe that is thrown away after the commit catches nothing the next time.
When the change depends on real names, try it on a copy of the shelf first
(the `shelf-copy` skill).

If rows fail at the very first step with `reading 'transaction'` or "opened
undefined", that is a stray tab holding the database, not the build:
`tabs_context`, close the strays, run again — or use the `my-shelf-check`
server on 8767, a second origin with its own databases.

**And with the clock a week ahead**, which `checks` does by itself (alone:
`headless.py smoke --days=7`). A check whose day comes round fails on GitHub
after the push otherwise (8 December). A month ahead (`--days=31`) shows what
the new year will do.

## 3. The sweep — whenever anything visual moved

It opens every screen at every width in `PASSES` (dev-check.html) and fails a
cell for anything that scrolls sideways or is squeezed into a one-word column.

```
preview_start {url: "http://localhost:8766/dev-check.html"}   → a FRESH tab
javascript    window.__sweep=undefined; window.__t0=Date.now(); window.__runSweep(); "started"
javascript    (repeat until done — each ~26 s call also keeps the page awake)
              await new Promise(r=>setTimeout(r,26000));
              window.__sweep ? {bad:window.__sweep.bad, cells:Object.keys(window.__sweep.results).length,
                skipped:Object.values(window.__sweep.results).filter(v=>v&&v.skip).length,
                failed:window.__sweep.failed.slice(0,8)}
              : document.getElementById("prog").textContent
```

About nine minutes in one tab, two and a half dealt out by `headless.py
sweep`: 513 cells, twenty-seven screens at nineteen widths, the
games column dealing every game a stand-in shelf of two dozen books can. Then
close the tab.

- **One sweep per tab.** A tab that has already swept starts timing whole
  passes out. A whole pass failing at once ("gave up after 60s — still
  measuring …" on every view of one width) is the tab, not the app: re-run in
  a fresh tab before believing it. A single red cell is real.
- **Skipped is not passed.** Read `skipped`. With leftover test books in the
  pane's own database the collection column goes blank; delete them.
- The sweep never opens a collection's editor or anything behind a fold.
  Measure a change there yourself.

## 4. What's new — every build that changes the app

`WHATS_NEW` in index.html (search `const WHATS_NEW=[`) feeds the "Since you
last looked" card on Today. It is the only place a build announces itself; a
build without a line looks, from outside, exactly like nothing changed.

- Newest first. Stamp `v:` with the build this commit is ABOUT to become —
  ask the hook, which works it out the way it will write it (UTC's date, never
  older than `version.js` or the last fetched `origin/main`'s):
  `PRINT_STAMP=1 sh .githooks/pre-commit`. Fetch first, so a cloud build that
  landed on main is counted. The hook writes version.js after staging, so the
  stamp cannot be read off afterwards.
- Shape: `{v:"2026-10-05.1",go:["tab:library"],lines:["<b>📚 One-line headline.</b> What changed and where to find it…"]}`.
  `go` is optional: `"tab:<view>"` or `"el:<view>:<selector>"` to jump there.
- Every entry names its place: `go`, or `nogo:1` for a line about no place
  (a fix that changed no control). The smoke refuses an entry with neither.
  🔎 Jump finds a place by the entry's headline; a thing with a name people
  will type also gets a line in `JUMP_CARDS` (its name, the words for it and
  its road: "📚 Library → ☰ Filters"), and a control that MOVED gets a line
  in `JUMP_MOVED` (its link, the day, where it stood), so Jump says so for
  two weeks. Search `EVERY PLACE HAS A NAME` in index.html.
- Voice: speak to the reader ("your shelf", "you"), say what is different and
  where it lives. Never quote the shelf's contents back — no titles, authors or
  numbers off it — because the file is public.
- A commit that touches no app behaviour (dev-check, `.claude/`, `.github/`)
  needs no line, but it still becomes a build: the hook stamps every commit.
  The next app commit's entry, stamped higher, covers the gap. Two tooling
  commits in a row are the exception — the hook refuses the second, since the
  build before it shipped with no line; commit that one as
  `SKIP_NEWS=1 git commit -F <file>`, which is the hook's own way of saying
  "needs none" (it still stamps the build).

## 5. Commit

- Delete scratch copies first (`__t*.html` and other `__*` files in the root)
  and read `git status`.
- One commit per unrelated change; related ones share.
- The message says what changed in the code and where — subject: the change,
  summarised; body: prose paragraphs naming the function, selector or file and
  how to find it again, with the measured facts that explain it. Never who
  decided it, never the conversation, never anything about the owner's own
  device, settings or shelf. A user-level hook refuses a message that does;
  rephrase it, don't route around it.
- Write the message to a file in the scratchpad with the Write tool, then
  commit from Bash: `git add <files> && git commit -F <file>`. Never edit a
  file of this project through PowerShell: it rewrites UTF-8 as ANSI and turns
  every em-dash and emoji in index.html into mojibake.

## 6. Hand it over

- Take what shipped out of the queue memory (`my-shelf-todo-next`). It is a
  queue, not a ledger; `git log` is the ledger.
- The message: what shipped, the numbers (smoke n/n, sweep n/n, before → after),
  anything found in the code on the way, and what is next in one clause. Then
  stop — one group per message; the gap is for their reply.
- Never push. The last thing in the message is a fenced `bash` block holding
  exactly `git push` — one plain command, nothing bash-only, because it is
  pasted into Windows PowerShell 5.1.
- The exception is a cloud session (`CLAUDE_CODE_REMOTE=true`): its commit
  lives only in a container that is thrown away, and the owner follows it
  from a phone. There, push the session's own branch yourself —
  `git push -u origin <branch>` — then open a pull request into main, merge
  it with a merge commit, and read the checks and Pages runs on the merge
  commit; say it is live instead of ending on the block. Their standing
  instruction, in CLAUDE.md: no asking first. The guard lets the branch push
  through: a named branch, never main or master (main is the deploy), never
  forced; main is reached only by the merged pull request. In a fresh
  checkout git skips the pre-commit hook (not executable), so run
  `sh .githooks/pre-commit` between `git add` and `git commit`.
