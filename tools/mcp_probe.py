"""mcp_probe.py -- speak the Model Context Protocol to the door's /mcp, the way the Claude app does,
and say what it answered: initialize, tools/list, then one call of each tool.

    python -I tools/mcp_probe.py ADDRESS KEY [--new] [--find WORDS] [--book ID [--chapter N]]

ADDRESS is the connector's address (…/functions/v1/door/mcp); KEY is the door's key, sent as
"Authorization: Bearer" like the connector does. With --new the 2026-07-28 shape is spoken instead
(no initialize; the version in a header on every call). Exit 1 when any step fails. Nothing is
written anywhere: the probe only reads what the tools answer and prints it, the key never.
"""
import sys, json, urllib.request, urllib.error, time
sys.stdout.reconfigure(encoding="utf-8")

def main(argv):
    if len(argv) < 2 or argv[0].startswith("-"):
        print(__doc__); return 2
    addr, key = argv[0], argv[1]
    new = "--new" in argv
    find = argv[argv.index("--find") + 1] if "--find" in argv else ""
    book = argv[argv.index("--book") + 1] if "--book" in argv else ""
    chapter = int(argv[argv.index("--chapter") + 1]) if "--chapter" in argv else 0
    proto = "2026-07-28" if new else "2025-06-18"
    n = [0]
    bad = []

    def post(method, params=None, notify=False, unknown=False):
        msg = {"jsonrpc": "2.0", "method": method}
        if params is not None: msg["params"] = params
        if not notify: n[0] += 1; msg["id"] = n[0]
        if new:
            msg["_meta"] = {"io.modelcontextprotocol/protocolVersion": proto, "io.modelcontextprotocol/clientInfo": {"name": "mcp_probe", "version": "1"}, "io.modelcontextprotocol/clientCapabilities": {}}
        hdr = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream", "Authorization": "Bearer " + key, "MCP-Protocol-Version": proto, "Mcp-Method": method}
        if method == "tools/call" and params: hdr["Mcp-Name"] = params.get("name", "")
        req = urllib.request.Request(addr, data=json.dumps(msg).encode("utf-8"), headers=hdr, method="POST")
        t0 = time.time()
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                body = r.read().decode("utf-8"); status = r.status
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace"); status = e.code
        ms = int((time.time() - t0) * 1000)
        if notify:
            ok = status == 202 and not body
            print("%-22s -> %d %s in %d ms" % (method, status, "(no body)" if not body else body[:80], ms))
            if not ok: bad.append(method + ": a notification should get 202 and no body")
            return None
        try: j = json.loads(body) if body else None
        except Exception: j = None
        if unknown:
            ok = bool(j) and (j.get("error") or {}).get("code") == -32601
            print("%-22s -> %d in %d ms: %s" % (method, status, ms, "a -32601 error, as it should be" if ok else body[:200]))
            if not ok: bad.append("an unknown method did not get a -32601 error")
            return None
        if status != 200 or not j or "result" not in j:
            print("%-22s -> %d in %d ms: %s" % (method, status, ms, body[:300])); bad.append(method + " answered " + str(status)); return None
        print("%-22s -> 200 in %d ms" % (method, ms))
        return j["result"]

    print("probe", addr.split("//")[-1].split("/")[0], "|", "2026-07-28 shape" if new else "initialize shape")
    if not new:
        r = post("initialize", {"protocolVersion": proto, "capabilities": {}, "clientInfo": {"name": "mcp_probe", "version": "1"}})
        if r: print("   server:", json.dumps(r.get("serverInfo")), "| protocol", r.get("protocolVersion"), "| tools:", "tools" in (r.get("capabilities") or {}))
        post("notifications/initialized", notify=True)
    post("ping")
    r = post("tools/list")
    tools = (r or {}).get("tools") or []
    print("   tools:", ", ".join(t.get("name", "?") for t in tools))
    for t in tools:
        if not isinstance(t.get("inputSchema"), dict) or t["inputSchema"].get("type") != "object": bad.append(t.get("name") + ": inputSchema is not an object schema")
    names = {t.get("name") for t in tools}
    if {"shelf_count", "shelf_find", "shelf_book"} - names: bad.append("missing tools: " + ", ".join(sorted({"shelf_count", "shelf_find", "shelf_book"} - names)))

    def call(name, args):
        r = post("tools/call", {"name": name, "arguments": args})
        if not r: return ""
        txt = "\n".join(c.get("text", "") for c in r.get("content", []) if c.get("type") == "text")
        print("   " + ("ERROR " if r.get("isError") else "") + name + " " + json.dumps(args) + ":\n      " + txt[:1200].replace("\n", "\n      "))
        if r.get("isError"): bad.append(name + " said it is an error")
        return txt

    call("shelf_count", {})
    found = call("shelf_find", {"words": find} if find else {"limit": 5})
    bid = book
    if not bid:
        for ln in found.splitlines():
            if "  id: " in ln: bid = ln.split("  id: ")[-1].strip(); break
    if bid:
        args = {"id": bid}
        if chapter: args["chapter"] = chapter
        call("shelf_book", args)
    else:
        print("   no book to open")
    r = post("no/such/method", unknown=True)
    if r is not None: bad.append("an unknown method was answered as if it existed")
    print("done:", "every step answered" if not bad else "%d problem(s)" % len(bad))
    for b in bad: print("  x", b)
    return 1 if bad else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
