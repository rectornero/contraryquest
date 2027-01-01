/* TZERØ Art Desk · page shell: tabs, file bar, downloads, small dialogs, local storage. */
(function () {
  const AD = window.AD;
  const $ = s => document.querySelector(s);
  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v; else if (k === "style") e.style.cssText = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ""); else if (v !== false && v != null) e.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
    return e;
  };

  function toast(msg, ms = 2400) {
    const t = el("div", { class: "toast" }, msg); document.body.append(t);
    setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.remove(), 400); }, ms);
  }
  function rgbaToCanvas(data, w, h) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data), w, h), 0, 0);
    return c;
  }
  function downloadBlob(blob, name) {
    const a = el("a", { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function downloadCanvas(canvas, name) { canvas.toBlob(b => { downloadBlob(b, name); toast(`Saved ${name} to Downloads`); }, "image/png"); }
  function downloadRGBA(img, name) { downloadCanvas(rgbaToCanvas(img.data, img.w, img.h), name); }
  function downloadText(text, name) { downloadBlob(new Blob([text], { type: "application/json" }), name); toast(`Saved ${name} to Downloads`); }

  /* One hidden file input for every "Open…" button. */
  function pickFile(accept) {
    return new Promise(res => {
      const inp = $("#fileIn"); inp.value = ""; inp.accept = accept || "";
      inp.onchange = () => res(inp.files[0] || null); inp.click();
    });
  }
  function readImage(file) {
    return new Promise((res, rej) => {
      const img = new Image(); img.onload = () => res(img); img.onerror = () => rej(new Error("That file is not a picture this browser can open."));
      img.src = URL.createObjectURL(file);
    });
  }
  function imageToRGBA(img) {
    const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    return { w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data };
  }

  /* Modal with a body builder; resolves with the clicked button's value. */
  function dialog(title, build, buttons = [["Cancel", ""], ["OK", "ok"]]) {
    const d = $("#dlg"), body = $("#dlgBody"); body.innerHTML = "";
    body.append(el("h3", {}, title));
    const ctx = build ? build(body) : null;
    body.append(el("div", { class: "row", style: "justify-content:flex-end;margin-top:12px" },
      buttons.map(([label, val], i) => el("button", { class: "btn" + (i === buttons.length - 1 ? " solid" : ""), value: val }, label))));
    d.showModal();
    return new Promise(res => d.addEventListener("close", () => res({ value: d.returnValue, ctx }), { once: true }));
  }

  /* IndexedDB key-value store for big things (drawing layers). */
  const idb = (() => {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open("tzero-artdesk", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    const tx = (mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction("kv", mode); const q = fn(t.objectStore("kv")); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
    return { get: k => tx("readonly", s => s.get(k)), set: (k, v) => tx("readwrite", s => s.put(v, k)) };
  })();

  /* Tabs */
  const rooms = {};
  function registerRoom(id, api) { rooms[id] = api; }
  function showRoom(id) {
    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("on", t.dataset.tab === id));
    document.querySelectorAll(".room").forEach(r => r.classList.toggle("on", r.id === id));
    const fb = $("#filebar"); fb.innerHTML = "";
    if (rooms[id] && rooms[id].filebar) rooms[id].filebar(fb);
    if (rooms[id] && rooms[id].shown) rooms[id].shown();
    try { localStorage.setItem("artdesk.room", id); } catch (e) {}
  }
  document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => showRoom(t.dataset.tab)));
  window.addEventListener("load", () => { const r = (() => { try { return localStorage.getItem("artdesk.room"); } catch (e) { return null; } })(); showRoom(rooms[r] ? r : "maker"); });

  AD.app = { $, el, toast, rgbaToCanvas, downloadCanvas, downloadRGBA, downloadText, pickFile, readImage, imageToRGBA, dialog, idb, registerRoom, showRoom };
})();
