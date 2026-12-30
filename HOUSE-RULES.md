# My Shelf: how it is built, and what it does not do

Read this before changing the app, in any session, on this computer or in the
cloud. Each line is a fact about the app that a change must keep, or a routine
every change follows. Where a line names a function or a design note, find it
with `python -I tools/map.py NAME`: it prints the line where it stands in
index.html, and how many lines a function runs, so the file is read from there
and no further. index.html is 12.9 MB: never read it without a starting line,
and search the map before searching the file.

## How it is built

- One file, index.html, with no build step. It works offline: IndexedDB on the
  device is the source of truth, and the cloud is a copy kept in step.
- A story's chapters older than a month have no row in the cloud: they rest
  in one packed file a book (OLD CHAPTERS REST, PACKED). Read a book from the
  cloud through cloudRowsAssemble, never row by row.
- Covers go to the cloud as smaller copies (COVERS TAKE LESS ROOM IN THE
  CLOUD); a device keeps its own as they are. A pull asks for a cover only
  when its stamp, coverV, moved: whatever changes a cover stamps it, and
  nothing else may. A cover whose book carries covAt stays at the shop it came
  from and has no copy in the cloud: fetch covers through covDown, never by
  asking the storage itself (A COVER STAYS AT ITS SHOP). The computer also packs
  every cover into the owner's Drive, and one older than a month is only there
  and on the devices (THE COVERS KEPT IN YOUR DRIVE): "away" is never "gone".
- The backup file's format stays readable by every older build.
- config.js is public on purpose: it holds only the anonymous key.
- Every count works in stage units: a collection's stories count one by one.
  A split tale is part of its volume, never a book of its own.
- A collection's stories take its author, series and tags, and anything that
  counts must count the inherited value.
- Books added by an import tick tasks and goals like books added by hand.

## What it keeps, whatever happens

- A medal, once earned, is never taken back.
- ✕ DNF is a switch that keeps the readings: pages read count all reading done.
- A mark (the rating) is never changed by the app. Suggestions are offered for
  a press; nothing writes a mark by itself.
- A file of corrections never changes what was typed by hand without a press:
  only a file that fills empty boxes goes in by itself (A FILE THAT ONLY FILLS
  GOES IN BY ITSELF).

## What it does not do

- Nothing is shared with other people: no friends, clubs, feeds, trading,
  reading along, or wish lists to hand over. The one page it can share is a
  read-only snapshot.
- Nothing for paper books' labels or stickers, and no prices.
- The only listening is 🎤 dictation in Your day. Nothing else uses the
  microphone, and no book is added by voice.
- No ambient sounds beyond rain, fire, forest and the radio.
- No push notification but the evening nudge; no home-screen widget or
  icon shortcuts.
- AO3 is never fetched by the app; its works arrive through the reader's own
  browser (the bookmarklet) or a CSV. The bookmarklet reads the page it is
  pressed on. It asks AO3 for two things only, each at a slow pace and only
  when the reader starts it: their own Bookmarks list, page after page (EVERY
  PAGE OF THE BOOKMARKS, BY ITSELF), and the works' own download files, saved or downloaded
  by the browser into its Downloads (THE FICS' OWN FILES, ASKED OF AO3). A
  work's words never pass through the app or into the cloud by that road.
- YouTube's words are never fetched, by the app or by a server, and its robot
  check is never gone round. The 📚 button reads the page the reader has open,
  its transcript with it, and only at a press (📚 A STORY FROM YOUTUBE, FROM ITS
  OWN PAGE in chat.user.js). With many to fetch a press also opens the next
  video, which waits for a press of its own (📚 MANY VIDEOS, A PRESS EACH). With no press it only counts how much of a long
  video was played and tells the reader's own shelf, where it waits for ＋ or ✕:
  nothing noticed goes onto the shelf by itself (▶ HEARD ON YOUTUBE). Google's
  own history file holds everything watched: it stays on the device that read
  it, and only channels the reader let in go on (▶ GOOGLE'S OWN HISTORY FILE).
- A game is won from what the screen shows. It never asks to recall one book
  out of a shelf of thousands.

## Routines

- Every change is finished with the ship skill (.claude/skills/ship): smoke,
  the sweep when anything visual moved, a What's new entry, a commit message
  that describes the code.
- Every What's new entry names its place (`go`) or says it has none
  (`nogo:1`). A new place gets a line in JUMP_CARDS with its road; a control
  that moves gets a line in JUMP_MOVED, so 🔎 Jump says it moved
  (EVERY PLACE HAS A NAME, AND SAYS ITS ROAD).
- Every change reaches the guide behind ? in the same commit: a thing added
  gets its page, a thing changed, moved or renamed gets its words put right and
  its pictures retaken (the guide-pictures skill), a thing removed loses its
  page. The What's new entry names the pages (`guide`) or says why none needed
  it (`noguide`), and the smoke refuses one that does neither
  (EVERY CHANGE REACHES THE GUIDE).
- Whatever is built for books is built for stories too, from the first build.
- A commit on main that GitHub's main has moved past is refused by the
  pre-commit hook: run `git merge origin/main`, then commit.
- Nothing in the repo names a book, an author, a count or a device of the
  shelf it was measured on: commits, comments, What's new and checks use
  invented examples.
