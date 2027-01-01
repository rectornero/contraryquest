/* RPG Weaver: no silent clicks.
   Nero (31 Dec): "Things should be editable: sometimes I click, and nothing happens".
   After every click inside a screen, if nothing handled it:
   - a row with a field in it (a label, a name next to a box) puts the cursor in that field;
   - text or a picture that can't be changed here shows a small note saying so, with a button to the screen where it can be changed.
   A screen can say where its things are edited with data-edit="view" (and data-edit-label) on any element,
   or through HINTS below. Clicks on buttons, fields, links, pictures you can drag and maps are left alone. */
(function () {
  "use strict";
  const HINTS = {
    reader: ["The story reader plays the story as written.", "Change it in Write", "write"],
    weave2: ["Storylines are drawn from your scenes.", "Change them in Write", "write"],
    browse: ["Cast & props shows what the game has. Click a name to copy it.", "Characters & skills", "database"],
    checks: null,
    map: ["The map view shows the game as it is.", "Edit this map", "mapedit"],
    weave: ["The weave is an overview of the story.", "Write scenes", "write"],
    story: ["Story in order is an overview.", "Write scenes", "write"],
    props: ["Proposals change with ✎ next to a line, or Write my version.", null, null],
    cast: ["Characters are changed in the Database.", "Open the Database", "database"],
    notes: ["Notes update by themselves when the story changes.", null, null],
    route: ["The route test updates by itself when the story changes.", null, null],
    explorer: ["The explorer links things together.", "Edit maps", "mapedit"],
    music: ["Pieces are named and tagged with the boxes on the right.", null, null],
    write: null      /* the writer is all editable: no notes */
  };
  const ACTIVE = "button,a,input,select,textarea,label,option,summary,[contenteditable],[draggable=true],canvas,svg,[role=button],[tabindex]";
  let tip = null, lastAt = 0;

  function looksActive(el, stop) {
    for (let e = el; e && e !== stop; e = e.parentElement) {
      if (e.tagName === "LABEL" && !e.control) continue;                      // a bare label next to a box: handled below
      if (e.matches(ACTIVE) || e.onclick) return true;
      if (getComputedStyle(e).cursor === "pointer") return true;
    }
    return false;
  }
  function fieldIn(row) { return row && row.querySelector("input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled])"); }
  function hide() { if (tip) { tip.remove(); tip = null; } }
  function show(x, y, text, label, view) {
    hide();
    tip = document.createElement("div"); tip.className = "sw-clickhint"; tip.setAttribute("role", "status");
    const s = document.createElement("span"); s.textContent = text; tip.appendChild(s);
    if (label && view && SW.setView) {
      const b = document.createElement("button"); b.className = "btn small"; b.textContent = label + " →";
      b.addEventListener("click", ev => { ev.stopPropagation(); hide(); SW.setView(view); }); tip.appendChild(b);
    }
    document.body.appendChild(tip);
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x + 12)) + "px";
    tip.style.top = Math.max(8, Math.min(innerHeight - r.height - 8, y + 14)) + "px";
    clearTimeout(show.t); show.t = setTimeout(hide, 4200);
  }

  function onClick(ev) {
    if (ev.button !== 0 || ev.defaultPrevented) return;
    const t = ev.target; if (!(t instanceof Element)) return;
    if (tip && tip.contains(t)) return;
    hide();
    const view = t.closest("main > section.view"); if (!view) return;
    if (looksActive(t, view)) return;
    const sel = getSelection(); if (sel && !sel.isCollapsed) return;           // selecting text to copy
    // 1. a row with one field: the click means "let me type here"
    const row = t.closest(".mk-row,.row,.field-row,.kv,tr,li");
    const f = row && view.contains(row) ? fieldIn(row) : null;
    if (f && row.querySelectorAll("input:not([type=hidden]),select,textarea").length <= 2) { f.focus(); if (f.select && f.type !== "range") f.select(); return; }
    // 2. a heading or label in a box that has fields: the box is editable, so no note
    const box = t.closest(".panel,.tk-group,.tk-f,.group,fieldset,form");
    if (box && view.contains(box) && fieldIn(box)) return;
    // 3. only text or pictures get a note, not empty space
    const hasText = t.tagName === "IMG" || (t.innerText || "").trim().length > 0;
    if (!hasText) return;
    const x = ev.clientX, y = ev.clientY, name = view.id.replace(/^v-/, "");
    let changed = false;
    const ob = new MutationObserver(l => { if (l.some(m => !(tip && tip.contains(m.target)))) changed = true; });
    ob.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => {
      ob.disconnect();
      if (changed || !document.body.contains(t) || Date.now() - lastAt < 900) return;
      if (SW.state && SW.state.view !== name) return;
      lastAt = Date.now();
      const mark = t.closest("[data-edit]");
      if (mark) return show(x, y, mark.dataset.editText || "This is changed somewhere else.", mark.dataset.editLabel || "Go there", mark.dataset.edit);
      if (HINTS[name] === null) return;
      const h = HINTS[name] || ["This part can't be changed here.", null, null];
      show(x, y, h[0], h[1], h[2]);
    }, 260);
  }

  document.addEventListener("click", onClick);
  document.addEventListener("keydown", e => { if (e.key === "Escape") hide(); });
  window.SW = window.SW || {};
  SW.clickHint = { show, hide, HINTS };
})();
