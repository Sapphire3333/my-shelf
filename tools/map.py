"""Where things are in index.html, by line, drawn fresh from the file each time.

    python -I tools/map.py WORD [WORD ...]   every section, note and function whose name holds a word
    python -I tools/map.py --at LINE         what is at a line: its section, note and function
    python -I tools/map.py                   the whole map (about 5,000 short lines: search it instead)
    python -I tools/map.py --rev=HEAD ...    the same, for a committed index.html

Each line it prints: the line number in index.html, a mark, the name. ═ a
section of the script (its /* ===== name ===== */ banner), ┌ a boxed design
note, ┄ a /* ---- NOTE ---- */, ƒ a top-level function with its arguments and
how many lines it runs. A hit is printed with the section and the note it
sits under. Then read index.html from that line, for that many lines.

Why: a chat that wanted one place in a 9.8 MB file searched it, and a search
hands back whole lines of code; reading or searching index.html was 29% of
everything the tools of the building chats carried (8 December). This reads
names only, off the file as it is now, uncommitted edits included, so its
line numbers are the ones an edit will meet. About a second.
"""
import os
import re
import subprocess
import sys

sys.stdout.reconfigure(encoding="utf-8", newline="\n")
REPO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
FUNC = re.compile(r"^(async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(([^)]*)\)?")
BANNER = re.compile(r"^/\*\s*=+\s*(.*?)\s*=+\s*\*/")
BOX = re.compile(r"┌─+\s*(.*?)\s*─*┐?\s*$")
DASH = re.compile(r"/\*\s*-{3,}\s*([^-*].*?)\s*-{3,}")
TOP = re.compile(r"^(?:async\s+function|function|const|let|var|class|/\*|\(|if|for|try|document|window|[A-Za-z_$][\w$.]*\s*=)")


def clean(t):
    t = re.sub(r"[─┐┘│]+", "", t).strip(" .:—-")
    return re.sub(r"\s+", " ", t)[:110]


def draw(lines):
    """[(line, mark, text, span)] in file order; span is a function's length."""
    n = len(lines)
    starts = [i for i, l in enumerate(lines, 1) if l and not l[0].isspace() and TOP.match(l)]
    nxt = dict(zip(starts, starts[1:] + [n + 1]))
    out = []
    for i, l in enumerate(lines, 1):
        m = BANNER.match(l)
        if m:
            out.append((i, "═", clean(m.group(1)), 0)); continue
        m = BOX.search(l)
        if m and "/*" in l[: l.find("┌")]:
            t = clean(m.group(1))
            if t: out.append((i, "┌", t, 0))
            continue
        m = DASH.search(l)
        if m and m.group(1)[:1].isupper() and m.group(1).upper() == m.group(1):
            t = clean(m.group(1))
            if len(t) > 3: out.append((i, "┄", t, 0))
            continue
        m = FUNC.match(l)
        if m:
            # a function runs to the line before the next statement that starts at the left edge
            end = nxt.get(i, i + 1) - 1
            while end > i and not lines[end - 1].strip(): end -= 1
            args = re.sub(r"\s+", "", m.group(3) or "")
            out.append((i, "ƒ", "%s(%s)" % (m.group(2), args[:40] + ("…" if len(args) > 40 else "")), end - i + 1))
    return out


def show(e):
    return "%d %s %s%s" % (e[0], e[1], e[2], " +%d" % e[3] if e[3] else "")


def main():
    args = sys.argv[1:]
    rev = next((a[6:] for a in args if a.startswith("--rev=")), None)
    args = [a for a in args if not a.startswith("--rev=")]
    if rev:
        raw = subprocess.run(["git", "-C", REPO, "show", rev + ":index.html"], capture_output=True).stdout
    else:
        raw = open(os.path.join(REPO, "index.html"), "rb").read()
    lines = raw.decode("utf-8", errors="replace").replace("\r\n", "\n").split("\n")
    m = draw(lines)
    if not args:
        print("\n".join(show(e) for e in m)); return 0
    def under(i):
        sec = next((e for e in reversed(m) if e[0] <= i and e[1] == "═"), None)
        note = next((e for e in reversed(m) if e[0] <= i and e[1] in "┌┄"), None)
        return sec, note
    if args[0] == "--at":
        i = int(args[1])
        sec, note = under(i)
        fn = next((e for e in reversed(m) if e[1] == "ƒ" and e[0] <= i < e[0] + e[3]), None)
        for label, e in (("section", sec), ("note", note), ("function", fn)):
            print("%-8s %s" % (label, show(e) if e else "none"))
        return 0
    words = [w.lower() for w in args]
    hits = [e for e in m if any(w in e[2].lower() for w in words)]
    for e in hits[:200]:
        sec, note = under(e[0] - 1) if e[1] != "═" else (None, None)
        where = " · ".join(x[2][:50] for x in (sec, note) if x and x is not e)
        print(show(e) + ("   [" + where + "]" if where else ""))
    if len(hits) > 200: print("… %d more; add a word" % (len(hits) - 200))
    if not hits: print("nothing named so; search index.html itself")
    return 0


if __name__ == "__main__":
    sys.exit(main())
