/* RPG Weaver: folders served by weaver_server.py ("PLAY RPG Weaver.bat"), so nothing has to be picked.
   Each served folder looks like a browser folder handle (getDirectoryHandle, getFileHandle, entries, getFile,
   createWritable), so every view that reads the project works unchanged. The server decides what is writable:
   only story/ and copies/, never the game project. */
(function () {
  const SW = window.SW = window.SW || {};
  const enc = p => p.split("/").filter(Boolean).map(encodeURIComponent).join("/");
  const err = (name, msg) => { try { return new DOMException(msg, name); } catch (e) { const x = new Error(msg); x.name = name; return x; } };

  class HttpEntry {
    constructor(root, path, name, writable) { this.root = root; this.path = path; this.name = name; this.writable = writable; this.http = true; }
    url(q) { return "/fs/" + this.root + (this.path ? "/" + enc(this.path) : "") + (q ? "?" + q : ""); }
    async queryPermission(o) { return o && o.mode === "readwrite" && !this.writable ? "denied" : "granted"; }
    async requestPermission(o) { return this.queryPermission(o); }
    async isSameEntry(o) { return !!o && o.http === true && o.root === this.root && o.path === this.path && o.kind === this.kind; }
  }
  class HttpFile extends HttpEntry {
    get kind() { return "file"; }
    async getFile() {
      const r = await fetch(this.url());
      if (!r.ok) { if (this.fresh) return new File([], this.name); throw err("NotFoundError", this.path + " is not there"); }
      const b = await r.blob(); return new File([b], this.name, { type: b.type, lastModified: +(r.headers.get("X-Mtime") || Date.now()) });
    }
    async createWritable() {
      if (!this.writable) throw err("NotAllowedError", "This folder is read only");
      const parts = [], me = this;
      return {
        async write(d) { if (d && typeof d === "object" && d.type === "write") d = d.data; parts.push(d); },
        async truncate() { parts.length = 0; },
        async abort() { parts.length = 0; },
        async close() {
          const r = await fetch(me.url(), { method: "PUT", headers: { "X-Weaver": "1" }, body: new Blob(parts) });
          if (!r.ok) throw err("NotAllowedError", "Not saved: " + r.status + " " + r.statusText);
        }
      };
    }
  }
  class HttpDir extends HttpEntry {
    get kind() { return "directory"; }
    child(name) { return (this.path ? this.path + "/" : "") + name; }
    async stat(name) { const r = await fetch(new HttpDir(this.root, this.child(name), name).url("stat")); if (!r.ok) return null; const j = await r.json(); return j && j.kind ? j : null; }
    async getDirectoryHandle(name, o) {
      const s = await this.stat(name);
      if (s && s.kind === "file") throw err("TypeMismatchError", name + " is a file");
      if (!s && !(o && o.create && this.writable)) throw err("NotFoundError", name + " is not there");
      return new HttpDir(this.root, this.child(name), name, this.writable); /* a new folder appears with its first file */
    }
    async getFileHandle(name, o) {
      const s = await this.stat(name);
      if (s && s.kind === "directory") throw err("TypeMismatchError", name + " is a folder");
      if (!s && !(o && o.create && this.writable)) throw err("NotFoundError", name + " is not there");
      const f = new HttpFile(this.root, this.child(name), name, this.writable); if (!s) f.fresh = true; /* made on first write */
      return f;
    }
    async removeEntry() { throw err("NotAllowedError", "RPG Weaver doesn't delete files"); }
    async *entries() {
      const r = await fetch(this.url("list")); if (!r.ok) return;
      for (const e of await r.json()) yield [e.name, e.kind === "directory" ? new HttpDir(this.root, this.child(e.name), e.name, this.writable) : new HttpFile(this.root, this.child(e.name), e.name, this.writable)];
    }
    async *values() { for await (const [, v] of this.entries()) yield v; }
    async *keys() { for await (const [k] of this.entries()) yield k; }
    [Symbol.asyncIterator]() { return this.entries(); }
  }

  /* roots: project, rpgmaker, dlc (inside rpgmaker), story, copies. Empty when the page isn't served by weaver_server.py */
  SW.http = { roots: {}, on: false, HttpDir, HttpFile,
    async boot() {
      if (!/^https?:$/.test(location.protocol)) return false;
      let cfg; try { const r = await fetch("/weaver/config", { cache: "no-store" }); if (!r.ok) return false; cfg = await r.json(); } catch (e) { return false; }
      if (!cfg || cfg.app !== "RPG Weaver") return false;
      Object.entries(cfg.roots || {}).forEach(([k, v]) => { if (v.ok || v.writable) this.roots[k] = new HttpDir(k, "", v.name, !!v.writable); });
      if (this.roots.rpgmaker) { try { this.roots.dlc = await this.roots.rpgmaker.getDirectoryHandle("dlc"); } catch (e) { /* no dlc folder */ } }
      this.on = !!this.roots.project; this.config = cfg; return this.on;
    },
    /* test copies of the game inside copies/: folders with data/System.json */
    async copies() {
      const c = this.roots.copies; if (!c) return [];
      const out = []; for await (const [name, d] of c.entries()) { if (d.kind !== "directory") continue;
        try { await (await d.getDirectoryHandle("data")).getFileHandle("System.json"); out.push(d); } catch (e) { /* not a game copy */ } }
      return out;
    }
  };
  SW.http.ready = SW.http.boot().catch(() => false);
})();
