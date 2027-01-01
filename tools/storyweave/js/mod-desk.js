/* RPG Weaver · The Guild Master's Desk (our own studio code, 1 Jan 2027; Nero: "Can you include it into the Weave tool?").
   The Desk lives on claude.ai, which this page can't reach. So: a Claude session reads the Desk and leaves a snapshot
   (data/desk-snapshot.js in the Weaver, or desk/snapshot.json in the story folder, the newer wins). Nero answers here:
   writs, feedback requests, work to judge, notices. Answers are kept in this browser and in desk/answers.json in the
   story folder; "Copy for the chat" puts them on the clipboard, and a Claude session seals them into the live Desk.
   No timers, no network. */
(function () {
  const SW = window.SW, S = SW.state, { h } = SW.dom;
  const ic = n => h("i", { class: "ic", html: SW.iconSvg(n) });
  /* since 1 Jan the Desk tab reads the Dex · Contrary Quest (open decisions, waiting Returns); what is left on the old
     Guild Master's Desk has its own tab */
  const LIVE = "https://claude.ai/artifact/BK7x5xMzXDW3hRE9GDGofi", OLDDESK = "https://claude.ai/artifact/9FU3SYQHJCqDLxBSgBHQpY";
  let sel = SW.store.get("desk:sel", {}), topic = SW.store.get("desk:topic", ""), findQ = "";
  let sec, snap = window.SW_DESK || null, folderSnap = null, tab = SW.store.get("desk:tab", "writs");
  const ans = () => SW.store.get("desk:answers", {});
  const setAns = f => { const a = ans(); f(a); SW.store.set("desk:answers", a); saveFolder(a); paint(); SW.emit("desk"); };

  SW.module({ name: "desk", label: "Desk", key: "D", icon: "desk", title: "The Dex: decisions to make, Returns to judge", shape: "4px",
    init(s) { sec = s; sec.classList.add("dk"); },
    async show() { paint(); await readFolder(); paint(); } });
  SW.desk = { count() { const d = cur(); if (!d) return 0; const a = ans(); return [].concat(d.decisions || [], d.returns || []).filter(x => !a[x.id]).length; } };
  /* a snapshot from before 1 Jan holds only the old desk */
  function norm(d) { if (!d) return d; if (!d.old && d.desk === OLDDESK && !d.source) return { at: d.at, decisions: [], returns: [], old: d }; return d; }

  function cur() { return norm(folderSnap && (!snap || folderSnap.at > snap.at) ? folderSnap : snap); }
  async function readFolder() { try { const dir = await SW.storyFolder(false); if (!dir) return; const d = await dir.getDirectoryHandle("desk"); const f = await (await d.getFileHandle("snapshot.json")).getFile(); folderSnap = JSON.parse(await f.text()); } catch (e) { /* none yet */ } }
  let saveT = 0; function saveFolder(a) { clearTimeout(saveT); saveT = setTimeout(async () => { if (!(SW.http && SW.http.on)) return; try { await SW.writeStoryFile("desk/answers.json", JSON.stringify(payload(a), null, 1)); } catch (e) { /* the copy button still works */ } }, 800); }
  function payload(a) { return { desk: LIVE, answeredAt: new Date().toISOString(), snapshot: cur() ? cur().at : null, answers: Object.keys(a).map(id => Object.assign({ id }, a[id])) }; }

  function paint() {
    if (!sec || !S.project) return; const d = cur(), a = ans(), n = Object.keys(a).length, o = (d && d.old) || {};
    const oldList = [].concat((o.decisions || []).map(x => Object.assign({ _k: "writ" }, x)), (o.requests || []).map(x => Object.assign({ _k: "request" }, x)),
      (o.reviews || []).map(x => Object.assign({ _k: "review" }, x)), (o.notices || []).map(x => Object.assign({ _k: "notice" }, x)));
    const T = [["decisions", "Decisions", (d && d.decisions) || []], ["returns", "Returns", (d && d.returns) || []], ["old", "Old Guild desk", oldList]];
    if (!T.some(t => t[0] === tab)) tab = "decisions";
    const all = T.find(t => t[0] === tab)[2], topics = tab === "decisions" ? [...new Set(all.map(x => x.topic).filter(Boolean))] : [];
    if (topic && !topics.includes(topic)) topic = "";
    const q = findQ.toLowerCase(), list = all.filter(x => (!topic || x.topic === topic) && (!q || JSON.stringify([x.num, x.question, x.title, x.gist, x.context, x.summary]).toLowerCase().includes(q)));
    const open = list.filter(x => !a[x.id]);
    let cur1 = list.find(x => x.id === sel[tab]) || open[0] || list[0] || null;
    const code = x => x.num != null ? (tab === "returns" ? "R" : "D") + x.num : "";
    const title = x => x.question || x.title || x.gist || x.subject || "";
    const row = x => h("button", { class: "dk-row" + (cur1 && x.id === cur1.id ? " on" : "") + (a[x.id] ? " done" : ""), onclick: () => { sel[tab] = x.id; SW.store.set("desk:sel", sel); paint(); } },
      code(x) ? h("span", { class: "code" }, code(x)) : h("span", { class: "code k" }, (x._k || "").slice(0, 3)), h("span", { class: "tt" }, title(x)),
      a[x.id] ? h("span", { class: "ok" }, ic("ok")) : x.topic && !topic ? h("small", null, x.topic) : null);
    const detail = !cur1 ? h("p", { class: "muted empty" }, d ? "Nothing here. The desk is clear." : "No copy of the Dex yet.") :
      (tab === "decisions" ? writ : tab === "returns" ? ret : { writ, request, review, notice }[cur1._k])(cur1, a[cur1.id]);
    const next = () => { const k = list.indexOf(cur1), nx = list.slice(k + 1).concat(list.slice(0, k)).find(x => !a[x.id]); if (nx) { sel[tab] = nx.id; SW.store.set("desk:sel", sel); } };
    sec.replaceChildren(...[
      h("div", { class: "dk-top" },
        h("div", null, h("div", { class: "kick" }, "Contrary Quest · the studio's Dex"), h("h1", null, "The ", h("i", null, "Dex"), " at your desk")),
        h("div", { class: "dk-src" }, d ? "Read from the Dex " + when(d.at) : "No copy of the Dex yet", h("small", null, "Say “sync the desk” in the chat for a fresh copy.")),
        h("a", { class: "btn", href: LIVE, target: "_blank", rel: "noopener" }, ic("go"), "Open the live Dex")),
      n ? h("div", { class: "dk-seal" }, ic("ok"), h("b", null, n + (n === 1 ? " answer" : " answers") + " to seal"),
        h("span", null, (SW.http && SW.http.on ? "Saved in desk/answers.json. " : "") + "Copy them into the chat and Claude writes them into the Dex."),
        h("button", { class: "btn solid", onclick: copy }, "Copy for the chat"), h("button", { class: "btn ghost", onclick: () => { if (confirm("Clear the answers kept here? Copy them first if they aren't sealed yet.")) setAns(x => Object.keys(x).forEach(k => delete x[k])); } }, "Clear")) : null,
      h("div", { class: "dk-tabs" }, ...T.map(([k, l, L]) => { const op = L.filter(x => !a[x.id]).length; return h("button", { class: tab === k ? "on" : "", onclick: () => { tab = k; SW.store.set("desk:tab", k); paint(); } }, l, h("span", { class: "n" + (op ? "" : " z") }, String(op))); }),
        h("span", { class: "grow" }), tab === "old" ? h("a", { class: "lk", href: OLDDESK, target: "_blank", rel: "noopener" }, "Open the old desk") : null),
      h("div", { class: "dk-body" },
        h("aside", { class: "dk-side" },
          h("input", { class: "field dk-find", placeholder: "Find a decision…", value: findQ, oninput: e => { findQ = e.target.value; const c = e.target.selectionStart; paint(); const f = sec.querySelector(".dk-find"); if (f) { f.focus(); f.setSelectionRange(c, c); } } }),
          topics.length ? h("div", { class: "dk-topics" }, h("button", { class: !topic ? "on" : "", onclick: () => { topic = ""; SW.store.set("desk:topic", ""); paint(); } }, "All ", h("small", null, String(all.length))),
            ...topics.map(t => h("button", { class: topic === t ? "on" : "", onclick: () => { topic = t; SW.store.set("desk:topic", t); paint(); } }, t, " ", h("small", null, String(all.filter(x => x.topic === t && !a[x.id]).length))))) : null,
          h("div", { class: "dk-rows" }, ...list.map(row)),
          h("div", { class: "dk-count muted small" }, open.length + " open of " + list.length)),
        h("main", { class: "dk-main" }, detail,
          cur1 && a[cur1.id] && open.length ? h("button", { class: "btn small dk-next", onclick: () => { next(); paint(); } }, "Next open one ›") : null))].filter(Boolean));
    SW.desk._next = () => { next(); };
  }
  function when(t) { try { const d = new Date(t.replace(/Z$/, ":00Z").replace(/:00:00Z$/, ":00Z")); return isNaN(d) ? t : d.toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return t; } }
  const meta = x => h("div", { class: "meta" }, x.office ? h("span", { class: "of" }, x.office) : null, x.topic ? h("span", null, x.topic) : null, x.createdAt ? h("span", null, String(x.createdAt).slice(0, 10)) : null);
  const done = (x, line) => h("div", { class: "dk-done" }, ic("ok"), h("span", null, line), h("button", { class: "btn small ghost", onclick: () => setAns(a => { delete a[x.id]; }) }, "Take back"));
  const noteBox = (id, ph) => h("textarea", { class: "field", rows: 2, placeholder: ph, id: "dk-n-" + id });
  const noteOf = id => { const t = document.getElementById("dk-n-" + id); return t ? t.value.trim() : ""; };

  function writ(w, a) {
    return h("article", { class: "dk-card writ" + (a ? " sealed" : "") }, meta(w), h("h2", null, w.num != null ? h("span", { class: "dn" }, "D" + w.num) : null, w.question || w.subject), w.subject && w.question ? h("div", { class: "subj" }, w.subject) : null,
      w.context ? h("p", { class: "ctx" }, w.context) : null, w.source ? h("p", { class: "src muted small" }, w.source) : null,
      w.link ? h("a", { class: "btn small", href: w.link, target: "_blank", rel: "noopener" }, ic("go"), w.linkLabel || "Open the link") : null,
      w.heldNote ? h("p", { class: "held" }, "Meanwhile: " + w.heldNote) : null,
      a ? done(w, "Sealed here: " + ((w.options || [])[a.choice] || {}).label + (a.note ? " · “" + a.note + "”" : "")) :
        h("div", null, h("div", { class: "opts grid" }, ...(w.options || []).map((o, i) => h("button", { class: "opt" + (i === w.recommended ? " rec" : ""), onclick: () => setAns(x => { x[w.id] = { kind: "decision", num: w.num, choice: i, label: o.label, note: noteOf(w.id) }; if (SW.desk._next) SW.desk._next(); }) },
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
  function ret(r, a) {
    const V = [["ok", "Good as it is", " solid"], ["fix", "Needs a fix", ""], ["drop", "Drop it", ""]];
    return h("article", { class: "dk-card rev" + (a ? " sealed" : "") }, meta(Object.assign({}, r, { office: (r.kind || "return").toUpperCase() })), h("h2", null, r.num != null ? h("span", { class: "dn" }, "R" + r.num) : null, r.title || "Playtest"),
      r.summary ? h("p", null, r.summary) : null,
      r.start || r.ends || r.minutes ? h("div", { class: "rt-when" }, r.start ? h("p", null, h("b", null, "Start: "), r.start) : null, r.ends ? h("p", null, h("b", null, "Stop at: "), r.ends) : null, r.minutes ? h("p", null, h("b", null, "About: "), r.minutes + " minutes") : null) : null,
      (r.checks || []).length ? h("div", null, h("div", { class: "sh" }, "What to look for"), h("ol", { class: "rt-checks" }, ...r.checks.map(c => h("li", null, c)))) : null,
      r.link ? h("a", { class: "btn small", href: r.link, target: "_blank", rel: "noopener" }, ic("go"), "Open the work") : null,
      a ? done(r, "Judged here: " + (V.find(v => v[0] === a.verdict) || [])[1] + (a.feedback ? " · “" + a.feedback + "”" : "")) :
        h("div", null, noteBox(r.id, "What you found (optional; a line per thing is perfect)"), h("div", { class: "opts row" }, ...V.map(([k, l, c]) => h("button", { class: "btn" + c, onclick: () => setAns(x => { x[r.id] = { kind: "return", num: r.num, verdict: k, feedback: noteOf(r.id) }; }) }, l)))));
  }
  function notice(n, a) {
    return h("article", { class: "dk-card note" + (a ? " sealed" : "") }, meta(n), h("h2", null, n.gist || n.title), n.brief ? h("p", null, n.brief) : null, n.body ? h("details", null, h("summary", null, "The whole notice"), h("p", null, n.body)) : null,
      a ? done(n, a.how === "noted" ? "Noted" : a.how === "asked" ? "Asked: " + a.note : "Make it a call") :
        h("div", null, noteBox(n.id, "A question or a note (optional)"), h("div", { class: "opts row" }, h("button", { class: "btn solid", onclick: () => setAns(x => { x[n.id] = { kind: "notice", how: "noted", note: noteOf(n.id) }; }) }, "Got it"),
          h("button", { class: "btn", onclick: () => { const q = noteOf(n.id); if (!q) return SW.toast("Write your question in the box first."); setAns(x => { x[n.id] = { kind: "notice", how: "asked", note: q }; }); } }, "Ask"),
          h("button", { class: "btn", onclick: () => setAns(x => { x[n.id] = { kind: "notice", how: "towrit", note: noteOf(n.id) }; }) }, "Make it a call"))));
  }
  function copy() { const text = "DESK ANSWERS (from RPG Weaver). Please write these into the Dex · Contrary Quest (D = decisions, R = Returns; ids without a number are on the old Guild Master's Desk):\n" + JSON.stringify(payload(ans()), null, 1);
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => SW.toast("Copied. Paste it in the chat."), () => SW.modal("Copy this into the chat", text, [])); }
})();
