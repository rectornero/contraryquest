/* Dev only: a stand-in for a folder handle, served by a local `python -m http.server`, so the Monsters module can be
   tried on the real project without the folder picker. Open dev/index.html#srv=<url of the project folder>/ */
(function () {
  class HttpFile { constructor(url, name) { this.url = url; this.name = name; this.kind = "file"; }
    async getFile() { const r = await fetch(this.url); if (!r.ok) throw new DOMException(this.name, "NotFoundError"); return new File([await r.blob()], this.name); } }
  class HttpDir { constructor(url, name) { this.url = url; this.name = name; this.kind = "directory"; }
    async getDirectoryHandle(n) { const u = this.url + encodeURIComponent(n) + "/"; const r = await fetch(u, { method: "HEAD" }); if (!r.ok) throw new DOMException(n, "NotFoundError"); return new HttpDir(u, n); }
    async getFileHandle(n) { const u = this.url + encodeURIComponent(n); const r = await fetch(u, { method: "HEAD" }); if (!r.ok) throw new DOMException(n, "NotFoundError"); return new HttpFile(u, n); }
    async *entries() { const t = await (await fetch(this.url)).text(), doc = new DOMParser().parseFromString(t, "text/html");
      for (const a of doc.querySelectorAll("li a")) { const href = a.getAttribute("href"), nm = decodeURIComponent(href.replace(/\/$/, ""));
        yield [nm, href.endsWith("/") ? new HttpDir(this.url + href, nm) : new HttpFile(this.url + href, nm)]; } }
    async queryPermission() { return "granted"; } async requestPermission() { return "granted"; } }
  window.HttpDir = HttpDir;
  const m = /#srv=([^&]+)/.exec(location.hash); if (!m) return;
  const base = decodeURIComponent(m[1]), dir = new HttpDir(base, "ContraryQuest");
  const src = { kind: "folder", name: "ContraryQuest (dev server)", handle: dir,
    async json(p) { try { const r = await fetch(base + p.split("/").map(encodeURIComponent).join("/")); return r.ok ? await r.json() : null; } catch (e) { return null; } },
    async image(p) { try { const r = await fetch(base + p.split("/").map(encodeURIComponent).join("/")); return r.ok ? await createImageBitmap(await r.blob()) : null; } catch (e) { return null; } } };
  const go = () => SW.open(src).then(() => { const v = /view=(\w+)/.exec(location.hash); if (v) SW.setView(v[1]); });
  if (document.readyState === "complete") setTimeout(go, 50); else window.addEventListener("load", () => setTimeout(go, 50));
  const d = /dlc=([^&]+)/.exec(location.hash); if (d) SW.idb.put("monster-dlc", null);
  window.__devDlc = d ? new HttpDir(decodeURIComponent(d[1]), "dlc") : null;
})();
