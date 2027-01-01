/* RPG Weaver · The Guild Master's Desk (our own studio code, 1 Jan 2027; Nero: "Can you include it into the Weave tool?").
   The Desk lives on claude.ai, which this page can't reach. So: a Claude session reads the Desk and leaves a snapshot
   (data/desk-snapshot.js in the Weaver, or desk/snapshot.json in the story folder, the newer wins). Nero answers here:
   writs, feedback requests, work to judge, notices. Answers are kept in this browser and in desk/answers.json in the
   story folder; "Copy for the chat" puts them on the clipboard, and a Claude session seals them into the live Desk.
   No timers, no network. */
(function () {
  const SW = window.SW, S = SW.state, { h } = SW.dom;
  const ic = n => h("i", { class: "ic", html: SW.iconSvg(n) });
  const LIVE = "https://claude.ai/artifact/9FU3SYQHJCqDLxBSgBHQpY";
  let sec, snap = window.SW_DESK || null, folderSnap = null, tab = SW.store.get("desk:tab", "writs");
  const ans = () => SW.store.get("desk:answers", {});
  const setAns = f => { const a = ans(); f(a); SW.store.set("desk:answers", a); saveFolder(a); paint(); SW.emit("desk"); };

  SW.module({ name: "desk", label: "Desk", key: "D", icon: "desk", title: "The Guild Master's Desk: writs to seal, work to judge", shape: "4px",
    init(s) { sec = s; sec.classList.add("dk"); },
    async show() { paint(); await readFolder(); paint(); } });
  SW.desk = { count() { const d = cur(); if (!d) return 0; const a = ans(); return [].concat(d.decisions || [], d.requests || [], d.reviews || [], d.notices || []).filter(x => !a[x.id]).length; } };

  function cur() { if (folderSnap && (!snap || folderSnap.at > snap.at)) return folderSnap; return snap; }
  async function readFolder() { try { const dir = await SW.storyFolder(false); if (!dir) return; const d = await dir.getDirectoryHandle("desk"); const f = await (await d.getFileHandle("snapshot.json")).getFile(); folderSnap = JSON.parse(await f.text()); } catch (e) { /* none yet */ } }
  let saveT = 0; function saveFolder(a) { clearTimeout(saveT); saveT = setTimeout(async () => { if (!(SW.http && SW.http.on)) return; try { await SW.writeStoryFile("desk/answers.json", JSON.stringify(payload(a), null, 1)); } catch (e) { /* the copy button still works */ } }, 800); }
  function payload(a) { return { desk: LIVE, answeredAt: new Date().toISOString(), snapshot: cur() ? cur().at : null, answers: Object.keys(a).map(id => Object.assign({ id }, a[id])) }; }

  function paint() {
    if (!sec || !S.project) return; const d = cur(), a = ans(), n = Object.keys(a).length;
    const T = [["writs", "Writs to seal", (d && d.decisions) || []], ["requests", "Feedback requests", (d && d.requests) || []], ["reviews", "Work to judge", (d && d.reviews) || []], ["notices", "Notices", (d && d.notices) || []]];
    if (!T.some(t => t[0] === tab)) tab = "writs";
    const list = (T.find(t => t[0] === tab) || T[0])[2];
    sec.replaceChildren(
      h("div", { class: "dk-top" },
        h("div", null, h("div", { class: "kick" }, "Contrary Quest · Gildmark Guild Hall"), h("h1", null, "The Guild Master's ", h("i", null, "Desk"))),
        h("div", { class: "dk-src" }, d ? "Read from the Desk " + when(d.at) : "No copy of the Desk yet", h("small", null, "Say “sync the desk” in the chat for a fresh copy.")),
        h("a", { class: "btn", href: LIVE, target: "_blank", rel: "noopener" }, ic("go"), "Open the live Desk")),
      n ? h("div", { class: "dk-seal" }, ic("ok"), h("b", null, n + (n === 1 ? " answer" : " answers") + " to seal"),
        h("span", null, (SW.http && SW.http.on ? "Saved in desk/answers.json. " : "") + "Copy them into the chat and Claude seals them into the live Desk."),
        h("button", { class: "btn solid", onclick: copy }, "Copy for the chat"), h("button", { class: "btn ghost", onclick: () => { if (confirm("Clear the answers kept here? Copy them first if they aren't sealed yet.")) setAns(x => Object.keys(x).forEach(k => delete x[k])); } }, "Clear")) : null,
      h("div", { class: "dk-tabs" }, ...T.map(([k, l, L]) => { const open = L.filter(x => !a[x.id]).length; return h("button", { class: tab === k ? "on" : "", onclick: () => { tab = k; SW.store.set("desk:tab", k); paint(); } }, l, h("span", { class: "n" + (open ? "" : " z") }, String(open))); })),
      h("div", { class: "dk-list" }, ...(list.length ? list.map(x => (tab === "writs" ? writ : tab === "requests" ? request : tab === "reviews" ? review : notice)(x, a[x.id])) : [h("p", { class: "muted empty" }, d ? "Nothing here. The desk is clear." : "No copy of the Desk yet.")])));
  }
  function when(t) { try { const d = new Date(t.replace(/Z$/, ":00Z").replace(/:00:00Z$/, ":00Z")); return isNaN(d) ? t : d.toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return t; } }
  const meta = x => h("div", { class: "meta" }, x.office ? h("span", { class: "of" }, x.office) : null, x.topic ? h("span", null, x.topic) : null, x.createdAt ? h("span", null, String(x.createdAt).slice(0, 10)) : null);
  const done = (x, line) => h("div", { class: "dk-done" }, ic("ok"), h("span", null, line), h("button", { class: "btn small ghost", onclick: () => setAns(a => { delete a[x.id]; }) }, "Take back"));
  const noteBox = (id, ph) => h("textarea", { class: "field", rows: 2, placeholder: ph, id: "dk-n-" + id });
  const noteOf = id => { const t = document.getElementById("dk-n-" + id); return t ? t.value.trim() : ""; };

  function writ(w, a) {
    return h("article", { class: "dk-card writ" + (a ? " sealed" : "") }, meta(w), h("h2", null, w.question || w.subject), w.subject && w.question ? h("div", { class: "subj" }, w.subject) : null,
      w.context ? h("details", null, h("summary", null, "What this is about"), h("p", null, w.context)) : null,
      w.heldNote ? h("p", { class: "held" }, "Meanwhile: " + w.heldNote) : null,
      a ? done(w, "Sealed here: " + ((w.options || [])[a.choice] || {}).label + (a.note ? " · “" + a.note + "”" : "")) :
        h("div", null, h("div", { class: "opts" }, ...(w.options || []).map((o, i) => h("button", { class: "opt" + (i === w.recommended ? " rec" : ""), onclick: () => setAns(x => { x[w.id] = { kind: "decision", choice: i, label: o.label, note: noteOf(w.id) }; }) },
          h("b", null, o.label), i === w.recommended ? h("span", { class: "tag" }, "Office pick") : null, h("small", null, o.consequence || "")))),
          w.reason ? h("p", { class: "why" }, "Why the office picks it: " + w.reason) : null, noteBox(w.id, "A note with your seal (optional)")));
  }
  function request(r, a) {
    const vals = {};
    const item = it => { const q = h("div", { class: "q" }, h("b", null, it.q), it.help ? h("small", null, it.help) : null);
      if (it.type === "choice" || it.type === "multi") return h("div", { class: "ri" }, q, h("div", { class: "ch" }, ...(it.options || []).map((o, i) => { const lab = typeof o === "string" ? o : (o.label || o.text || ""), id = r.id + it.id + i;
        return h("label", { class: "c" + (i === it.recommended ? " rec" : "") }, h("input", { type: it.type === "multi" ? "checkbox" : "radio", name: r.id + it.id, onchange: e => { if (it.type === "multi") { vals[it.id] = vals[it.id] || []; e.target.checked ? vals[it.id].push(lab) : vals[it.id].splice(vals[it.id].indexOf(lab), 1); } else vals[it.id] = lab; } }), lab, i === it.recommended ? h("span", { class: "tag" }, "Office pick") : null); })));
      if (it.type === "scale") return h("div", { class: "ri" }, q, h("div", { class: "sc" }, h("small", null, it.lo || it.min), h("input", { type: "range", min: it.min || 1, max: it.max || 5, oninput: e => { vals[it.id] = +e.target.value; } }), h("small", null, it.hi || it.max)));
      return h("div", { class: "ri" }, q, h("textarea", { class: "field", rows: it.long ? 3 : 1, placeholder: it.guide || "", oninput: e => { vals[it.id] = e.target.value; } })); };
    return h("article", { class: "dk-card req" + (a ? " sealed" : "") }, meta(r), h("h2", null, r.title), r.why ? h("p", { class: "why" }, r.why) : null, r.summary ? h("details", null, h("summary", null, "Summary"), h("p", null, r.summary)) : null,
      a ? done(r, "Answered here: " + Object.keys(a.answers || {}).length + " of " + (r.items || []).length + " questions") :
        h("div", null, ...(r.items || []).map(item), noteBox(r.id, "Anything else (optional)"), h("button", { class: "btn solid", onclick: () => setAns(x => { x[r.id] = { kind: "request", answers: Object.assign({}, vals), note: noteOf(r.id) }; }) }, "Send my answers"),
          h("small", { class: "muted" }, " Questions you leave empty stay open for later.")));
  }
  function review(r, a) {
    const V = [["approved", "Approved"], ["inside", "Done, see my notes inside"], ["changes", "Send back for changes"], ["best", "Approve · Best practice"]];
    return h("article", { class: "dk-card rev" + (a ? " sealed" : "") }, meta(r), h("h2", null, r.title), r.summary ? h("p", null, r.summary) : null,
      r.link ? h("a", { class: "btn small", href: r.link, target: "_blank", rel: "noopener" }, ic("go"), "Open the work") : null,
      a ? done(r, "Judged here: " + (V.find(v => v[0] === a.verdict) || [])[1] + (a.feedback ? " · “" + a.feedback + "”" : "")) :
        h("div", null, noteBox(r.id, "Your notes for the office (optional)"), h("div", { class: "opts row" }, ...V.map(([k, l]) => h("button", { class: "btn" + (k === "approved" ? " solid" : ""), onclick: () => setAns(x => { x[r.id] = { kind: "review", verdict: k, feedback: noteOf(r.id) }; }) }, l)))));
  }
  function notice(n, a) {
    return h("article", { class: "dk-card note" + (a ? " sealed" : "") }, meta(n), h("h2", null, n.gist || n.title), n.brief ? h("p", null, n.brief) : null, n.body ? h("details", null, h("summary", null, "The whole notice"), h("p", null, n.body)) : null,
      a ? done(n, a.how === "noted" ? "Noted" : a.how === "asked" ? "Asked: " + a.note : "Make it a call") :
        h("div", null, noteBox(n.id, "A question or a note (optional)"), h("div", { class: "opts row" }, h("button", { class: "btn solid", onclick: () => setAns(x => { x[n.id] = { kind: "notice", how: "noted", note: noteOf(n.id) }; }) }, "Got it"),
          h("button", { class: "btn", onclick: () => { const q = noteOf(n.id); if (!q) return SW.toast("Write your question in the box first."); setAns(x => { x[n.id] = { kind: "notice", how: "asked", note: q }; }); } }, "Ask"),
          h("button", { class: "btn", onclick: () => setAns(x => { x[n.id] = { kind: "notice", how: "towrit", note: noteOf(n.id) }; }) }, "Make it a call"))));
  }
  function copy() { const text = "DESK ANSWERS (from RPG Weaver). Please seal these into the Guild Master's Desk:\n" + JSON.stringify(payload(ans()), null, 1);
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => SW.toast("Copied. Paste it in the chat."), () => SW.modal("Copy this into the chat", text, [])); }
})();
