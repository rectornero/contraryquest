"""RPG Weaver on the PC, with no folder picking.

Started by "PLAY RPG Weaver.bat". Serves the tool and the game folders to this computer only
(127.0.0.1), so the page opens straight onto the game.

Folders (change them in weaver-folders.ini next to this file):
  project   the RPG Maker MV project              read only
  rpgmaker  the folder that holds it and dlc/     read only (music, monster pictures)
  story     RPG Weaver's own notes and drafts     read and write
  copies    test copies of the game               read and write, never inside the project

Nothing here can change the project: the server refuses every write outside story/ and copies/,
and refuses any write that lands inside the project folder, whatever the settings say.
Standard library only (Python 3.8 or newer).
"""
import configparser
import json
import mimetypes
import os
import shutil
import subprocess
import socket
import sys
import threading
import urllib.parse
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("image/svg+xml", ".svg")

HERE = Path(__file__).resolve().parent
PORTS = [8787, 8788, 8789, 8790, 8791, 8792]  # 8765 and 8766 belong to other tools
WRITABLE = {"story", "copies"}
MAX_PUT = 64 * 1024 * 1024


def default_folders():
    home = Path.home()
    claude = home / "Desktop" / "Claude"
    if not claude.exists() and (home / "OneDrive" / "Desktop" / "Claude").exists():
        claude = home / "OneDrive" / "Desktop" / "Claude"
    rpgmaker = claude / "RPGMaker"
    return {"project": rpgmaker / "ContraryQuest", "rpgmaker": rpgmaker,
            "story": claude / "ContraryQuest" / "story", "copies": claude / "ContraryQuest" / "weaver-copies"}


def read_folders(ini=None):
    folders = default_folders()
    ini = Path(ini) if ini else HERE / "weaver-folders.ini"
    if ini.exists():
        cp = configparser.ConfigParser()
        cp.read(ini, encoding="utf-8")
        if cp.has_section("folders"):
            for k in folders:
                v = cp.get("folders", k, fallback="").strip().strip('"')
                if v:
                    folders[k] = Path(os.path.expandvars(os.path.expanduser(v)))
    return {k: Path(v).resolve() for k, v in folders.items()}


def inside(child, parent):
    try:
        child.relative_to(parent)
        return True
    except ValueError:
        return False


class Weaver(SimpleHTTPRequestHandler):
    folders = {}
    port = 0

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(HERE), **kw)

    def log_message(self, fmt, *args):  # quiet, except writes and errors
        if args and (str(args[0]).startswith("PUT") or (len(args) > 1 and str(args[1])[:1] in "45")):
            sys.stderr.write("  " + (fmt % args) + "\n")

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    # only this computer, by its own name: no other site can talk to the server through the browser
    def host_ok(self):
        host = (self.headers.get("Host") or "").lower()
        return host in (f"127.0.0.1:{self.port}", f"localhost:{self.port}")

    def send_json(self, obj, code=200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def resolve(self, path):
        """/fs/<root>/<rest> -> (root, real path) or (root, None) when it leaves the root."""
        parts = path.split("/", 3)  # "", "fs", root, rest
        root = parts[2] if len(parts) > 2 else ""
        if root not in self.folders:
            return root, None
        base = self.folders[root]
        rest = urllib.parse.unquote(parts[3]) if len(parts) > 3 else ""
        if any(seg in ("..",) for seg in rest.replace("\\", "/").split("/")):
            return root, None
        target = (base / rest).resolve()
        return root, (target if inside(target, base) else None)

    def do_GET(self):
        if not self.host_ok():
            return self.send_error(403, "Only from this computer")
        url = urllib.parse.urlsplit(self.path)
        if url.path == "/weaver/config":
            return self.send_json({"app": "RPG Weaver", "roots": {
                k: {"name": v.name, "writable": k in WRITABLE, "ok": v.is_dir()} for k, v in self.folders.items()}})
        if not url.path.startswith("/fs/"):
            return super().do_GET()
        root, target = self.resolve(url.path)
        if target is None:
            return self.send_error(404)
        q = urllib.parse.parse_qs(url.query, keep_blank_values=True)
        if "stat" in q:
            if not target.exists():
                return self.send_json({"kind": None})  # 200, so the browser console stays quiet
            st = target.stat()
            return self.send_json({"kind": "directory" if target.is_dir() else "file", "size": st.st_size,
                                   "mtime": int(st.st_mtime * 1000)})
        if "list" in q:
            if not target.is_dir():
                return self.send_error(404)
            out = []
            with os.scandir(target) as it:
                for e in it:
                    try:
                        out.append({"name": e.name, "kind": "directory" if e.is_dir() else "file"})
                    except OSError:
                        pass
            return self.send_json(sorted(out, key=lambda x: x["name"].lower()))
        if not target.is_file():
            return self.send_error(404)
        st = target.stat()
        self.send_response(200)
        self.send_header("Content-Type", mimetypes.guess_type(target.name)[0] or "application/octet-stream")
        self.send_header("Content-Length", str(st.st_size))
        self.send_header("X-Mtime", str(int(st.st_mtime * 1000)))
        self.end_headers()
        with open(target, "rb") as f:
            while True:
                chunk = f.read(1 << 16)
                if not chunk:
                    break
                self.wfile.write(chunk)

    def do_PUT(self):
        if not self.host_ok() or self.headers.get("X-Weaver") != "1":
            return self.send_error(403, "Only from RPG Weaver on this computer")
        url = urllib.parse.urlsplit(self.path)
        root, target = self.resolve(url.path) if url.path.startswith("/fs/") else ("", None)
        if target is None or root not in WRITABLE:
            return self.send_error(403, "This folder is read only")
        if inside(target, self.folders["project"]):
            return self.send_error(403, "RPG Weaver never writes into the game project")
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_PUT:
            return self.send_error(413)
        data = self.rfile.read(n)
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp = target.with_name(target.name + ".weaver-tmp")
        tmp.write_bytes(data)
        os.replace(tmp, target)
        self.send_json({"ok": True, "size": len(data)})

    def refuse(self):
        self.send_error(405)

    do_POST = do_DELETE = do_PATCH = refuse


def free_port():
    for p in PORTS:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", p))
                return p
            except OSError:
                continue
    raise SystemExit("All of RPG Weaver's ports (8787 to 8792) are busy. Is it already open?")


def app_browser():
    """Edge or Chrome on this PC, so the Weaver opens in its own window (no tabs, its own taskbar icon)."""
    names = ["msedge", "chrome"]
    roots = [os.environ.get(k, "") for k in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA")]
    places = [Path(r) / "Microsoft/Edge/Application/msedge.exe" for r in roots if r] + \
             [Path(r) / "Google/Chrome/Application/chrome.exe" for r in roots if r]
    for p in places:
        if p.is_file():
            return str(p)
    for n in names:
        if shutil.which(n):
            return shutil.which(n)
    return None


def open_window(url):
    """Its own app window when Edge or Chrome is there; the usual browser otherwise."""
    exe = app_browser()
    if exe:
        try:
            subprocess.Popen([exe, f"--app={url}"])
            return
        except OSError:
            pass
    webbrowser.open(url)


def serve(folders, port=None, open_browser=True):
    Weaver.folders = folders
    Weaver.port = port or free_port()
    httpd = ThreadingHTTPServer(("127.0.0.1", Weaver.port), Weaver)
    url = f"http://127.0.0.1:{Weaver.port}/"
    if open_browser:
        threading.Timer(0.6, lambda: open_window(url)).start()
    return httpd, url


def main():
    folders = read_folders()
    print("RPG Weaver")
    for k, v in folders.items():
        mark = "ok" if v.is_dir() else ("will be made on first save" if k in WRITABLE else "NOT FOUND")
        print(f"  {k:9} {v}  ({'read and write' if k in WRITABLE else 'read only'}, {mark})")
    if not folders["project"].is_dir():
        print("\nThe game project isn't there. Write its folder in weaver-folders.ini, then start again.")
    httpd, url = serve(folders)
    print(f"\nOpen {url}  (this window keeps it running; close it to stop)")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
