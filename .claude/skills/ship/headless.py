"""Run dev-check's smoke and sweep in headless Chromes of their own: before
every commit, and whenever the browser pane is hidden (its frames stall: no
animation frames, view transitions that never end) or busy.

    python -I .claude/skills/ship/headless.py checks
    python -I .claude/skills/ship/headless.py smoke
    python -I .claude/skills/ship/headless.py sweep
    python -I .claude/skills/ship/headless.py smoke --days=7
    python -I .claude/skills/ship/headless.py smoke "words in a check's name"
    python -I .claude/skills/ship/headless.py sweep --browsers=1
    python -I .claude/skills/ship/headless.py checks http://127.0.0.1:8771/

checks is what a change runs before its commit: the smoke, the smoke with the
clock a week ahead, and the sweep, all at once. One after another they took
133 s, 133 s and 544 s; together, 150 s (8 December).

sweep deals PASSES out one at a time to four Chromes (--browsers=N) through
dev-check's __runSweep([i]); a Chrome that finishes a pass takes the next, so
none stands idle while another has two left. Every pass takes about 30 s and
most of it is the sweep's own pauses, so the Chromes barely slow one another.
The passes go out longest first, by the times the last sweep wrote to the
system temp folder. Each Chrome has a profile and database of its own, so no
pass sees another's books.

--days=N runs the smoke with the page's clock N days ahead (Date only; timers
keep real time), which is how a check that breaks when the date moves is
caught before the date moves: on 8 December a check failed on GitHub because
its day had come.

It serves the repo itself (or --root=FOLDER) on a port of its own, with a
queue deep enough for every Chrome at once; give an address instead to check
a server already running. Each Chrome is a throwaway profile on a port the
system says is free (several chats share this folder, and two Chromes given
one port share one page), muted, refused downloads, closed by its own process
handle. Prints bad, the rows or cells, and what failed; with words after the
mode, also the notes of the smoke's checks whose names hold them. Exits 1 when
anything failed."""
import sys, time, json, os, queue, socket, tempfile, threading, functools, http.server
sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "guide-pictures"))
from cdp import Chrome

REPO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
argv = sys.argv[1:]; days = 0; browsers = 4; root = REPO
for a in list(argv):
    if a.startswith("--days="): days = int(a[7:]); argv.remove(a)
    elif a.startswith("--browsers="): browsers = max(1, int(a[11:])); argv.remove(a)
    elif a.startswith("--root="): root = a[7:]; argv.remove(a)
what = argv[0] if argv else "checks"
base = argv[1] if len(argv) > 1 and argv[1].startswith("http") else None
pick = argv[2:] if base else argv[1:]
LIMIT = 900  # seconds any one run may take before it is called stuck
TIMES = os.path.join(tempfile.gettempdir(), "my-shelf-sweep-pass-times.json")
SHIFT = """(()=>{const D=Date,off=%d*864e5;
class SD extends D{constructor(...a){if(a.length)super(...a);else super(D.now()+off);}static now(){return D.now()+off;}}
SD.parse=D.parse;SD.UTC=D.UTC;window.Date=SD;})();"""
SMOKE_OUT = ("({bad:__smoke.bad,rows:__smoke.rows.length,"
             "failed:__smoke.rows.filter(r=>!r.ok).map(r=>r.name.slice(0,90)+': '+r.note),"
             "pick:__smoke.rows.filter(r=>(window.__pick||[]).some(p=>r.name.indexOf(p)>=0)).map(r=>[r.ok,r.name.slice(0,60),r.note])})")


PORTS, PORTS_LOCK = set(), threading.Lock()


def free_port():
    """A port nothing listens on, from the system. Fixed numbers collided twice on 8 December: a Chrome
    told to use a port already held cannot open it, the driver then steers the page of the Chrome that
    holds it, and two runs share one tab, each wrecking the other. Several chats share this folder."""
    with PORTS_LOCK:
        while True:
            with socket.socket() as s:
                s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]
            if port in PORTS: continue
            try:
                with socket.socket(socket.AF_INET6) as s6:
                    try: s6.bind(("::1", port))
                    except OSError: continue
            except OSError: pass    # a machine with no IPv6 at all (a cloud container): nothing can hold the port there
            PORTS.add(port); return port


class Deep(http.server.ThreadingHTTPServer):
    """http.server's own queue holds five waiting connections, and with seven Chromes loading at once it
    refused some: a pass's frame never opened, a smoke's fetch of chat.user.js failed (8 December)."""
    request_queue_size = 128
    daemon_threads = True


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def serve(folder):
    port = free_port()
    srv = Deep(("127.0.0.1", port), functools.partial(Quiet, directory=folder))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return "http://127.0.0.1:%d/" % port


def open_check(shift=0):
    c = Chrome(port=free_port())
    try:
        c.call("Page.enable"); c.call("Runtime.enable")
        # a test browser never saves anything into the owner's Downloads
        try: c.call("Browser.setDownloadBehavior", behavior="deny")
        except Exception: pass
        if shift: c.call("Page.addScriptToEvaluateOnNewDocument", source=SHIFT % shift)
        c.call("Emulation.setDeviceMetricsOverride", width=1600, height=1000, deviceScaleFactor=1, mobile=False)
        c.navigate(base + "dev-check.html", 60)
        time.sleep(1)
        return c
    except BaseException:
        c.close(); raise


def wait_for(c, key, t0):
    while True:
        time.sleep(2)
        if c.js(f"window.{key}?1:0"): return
        if time.time() - t0 > LIMIT:
            raise TimeoutError("stuck at: " + (c.js("(document.getElementById('prog')||{}).textContent||''") or "?"))


def smoke(shift):
    t0 = time.time()
    c = open_check(shift)
    try:
        c.js(f"window.__pick={json.dumps(pick)};window.__smoke=undefined;window.__runSmoke();1")
        wait_for(c, "__smoke", t0)
        out = c.js(SMOKE_OUT)
    finally:
        c.close()
    out["took"] = round(time.time() - t0)
    if shift: out["days"] = shift
    return out


def sweep(n):
    t0 = time.time()
    try: times = json.load(open(TIMES, encoding="utf-8"))
    except Exception: times = {}
    todo, results, took, errors = queue.Queue(), {}, {}, []
    labels = []
    lock = threading.Lock()
    ready = threading.Event()

    def worker(k):
        c = None
        try:
            c = open_check()
            with lock:
                if not labels:
                    labels.extend(c.js("PASSES.map(p=>p.label)"))
                    # longest first, so the last pass to start is a short one
                    for i in sorted(range(len(labels)), key=lambda i: -times.get(labels[i], 60)):
                        todo.put(i)
                    ready.set()
            ready.wait()
            while True:
                try: i = todo.get_nowait()
                except queue.Empty: break
                s = time.time()
                c.js(f"window.__sweep=undefined;window.__runSweep([{i}]);1")
                wait_for(c, "__sweep", t0)
                with lock: took[labels[i]] = round(time.time() - s, 1)
            got = c.js("window.__sweep?__sweep.results:{}") or {}
            with lock: results.update(got)
        except Exception as e:
            with lock: errors.append("browser %d: %s" % (k + 1, str(e)[:200]))
            ready.set()
        finally:
            if c: c.close()

    th = [threading.Thread(target=worker, args=(k,)) for k in range(n)]
    for t in th: t.start()
    for t in th: t.join()
    if took:
        times.update(took)
        try: json.dump(times, open(TIMES, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
        except OSError: pass
    order = {l: i for i, l in enumerate(labels)}
    bad = sorted((k for k, v in results.items() if v and v.get("ok") is False),
                 key=lambda k: (order.get(k.split("|")[0], 99), k))
    missing = [l for l in labels if l not in took]
    out = {"bad": len(bad) + len(missing) + len(errors), "cells": len(results),
           "skipped": sum(1 for v in results.values() if v and v.get("skip")),
           "failed": [k + " — " + " | ".join((results[k].get("offenders") or [])[:2]) for k in bad][:12]
                     + ["not run: " + l for l in missing] + errors,
           "browsers": n, "took": round(time.time() - t0)}
    if took: out["slowest pass"] = "%s, %s s" % max(took.items(), key=lambda x: x[1])
    return out


def show(name, out):
    print("== " + name)
    # a failure's words may end on half an emoji (a check cuts its message by
    # length): that half cannot be printed as it is, so it goes out escaped
    try: print(json.dumps(out, ensure_ascii=False, indent=1))
    except UnicodeEncodeError: print(json.dumps(out, ensure_ascii=True, indent=1))


if not base: base = serve(root)
if what == "smoke":
    out = smoke(days); show("smoke" + (" --days=%d" % days if days else ""), out)
    sys.exit(1 if out["bad"] else 0)
elif what == "sweep":
    out = sweep(browsers); show("sweep", out)
    sys.exit(1 if out["bad"] else 0)
elif what == "checks":
    t0 = time.time(); outs = {}
    jobs = {"smoke": lambda: smoke(days),
            "smoke --days=%d" % (days or 7): lambda: smoke(days or 7),
            "sweep": lambda: sweep(browsers)}
    def run(name, fn):
        try: outs[name] = fn()
        except Exception as e: outs[name] = {"bad": 1, "failed": ["did not finish: " + str(e)[:200]]}
    th = [threading.Thread(target=run, args=(k, f)) for k, f in jobs.items()]
    for t in th: t.start()
    for t in th: t.join()
    for k in jobs: show(k, outs[k])
    bad = sum(o.get("bad", 1) for o in outs.values())
    print("== all three in %d s, %s" % (time.time() - t0, "nothing failed" if not bad else "%d failed" % bad))
    sys.exit(1 if bad else 0)
else:
    print(__doc__); sys.exit(2)
