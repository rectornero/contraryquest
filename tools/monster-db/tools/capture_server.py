"""Serve monster-db/gametest on 127.0.0.1 and save PNG captures POSTed to /capture?name=... into monster-db/captures/.
Test tool for the rig and motion trial; the captures are for Nero to look at.
    python tools/capture_server.py 8792
"""
import base64, http.server, os, re, sys, urllib.parse

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
game = os.path.join(root, "gametest")
out = os.path.join(root, "captures")
os.makedirs(out, exist_ok=True)


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=game, **k)

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        if u.path != "/capture":
            self.send_error(404); return
        name = re.sub(r"[^A-Za-z0-9_.-]", "_", urllib.parse.parse_qs(u.query).get("name", ["capture"])[0])[:80]
        body = self.rfile.read(int(self.headers.get("Content-Length", 0))).decode("ascii")
        data = base64.b64decode(body.split(",", 1)[-1])
        with open(os.path.join(out, name + ".png"), "wb") as f:
            f.write(data)
        self.send_response(200); self.end_headers(); self.wfile.write(b"ok")

    def log_message(self, *a):
        pass


http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1] if len(sys.argv) > 1 else 8792)), H).serve_forever()
