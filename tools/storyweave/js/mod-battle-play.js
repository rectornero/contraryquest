/* RPG Weaver · play a fight yourself (our own studio code, 1 Jan 2027; Nero: "test the fight with an actual popup of me
   being able to engage with the battle and actually play it").
   A turn-based round like MV's: pick Attack, a Skill or Guard for each party member (and a target), then everyone acts
   in speed order with the database's own formulas; foes choose with MV's action ratings (SW.battle). Plugins, states
   and elements are not played. Nothing is saved or written anywhere. Opened from Battles and from the story reader:
   SW.battlePlay.open({ title, party: [{ name, params, skills, actor }], foes: [{ name, enemy, params }], skills }). */
(function () {
  const SW = window.SW, { h } = SW.dom, B = () => SW.battle;
  const ic = n => h("i", { class: "ic", html: SW.iconSvg(n) });
  let box = null;

  function open(o) {
    close(); if (!o || !o.party || !o.party.length || !o.foes || !o.foes.length) { SW.toast("This fight needs a party and at least one foe."); return; }
    const st = start(o); box = h("div", { class: "bp-back", onclick: e => { if (e.target === box) close(); } });
    document.body.appendChild(box); paint(st);
    SW.on(w => { if (w === "escape" && box) close(); });
  }
  function close() { if (box) { box.remove(); box = null; } }
  function start(o) {
    const A = o.party.map((m, i) => ({ side: 0, i, name: m.name, params: m.params.slice(), hp: m.params[0], mp: m.params[1], skills: m.skills, level: m.level, actor: m.actor }));
    const E = o.foes.map((f, i) => ({ side: 1, i, name: f.name + (o.foes.filter(x => x.name === f.name).length > 1 ? " " + "ABCDEFGH"[o.foes.slice(0, i + 1).filter(x => x.name === f.name).length - 1] : ""), base: f.name, params: f.params.slice(), hp: f.params[0], mp: f.params[1], enemy: f.enemy }));
    return { o, A, E, turn: 1, cmd: {}, who: 0, pend: null, log: ["The fight begins. Pick what each of your party does."], busy: false, end: null, R: B().rng(Date.now() & 0xffff), pops: [] };
  }
  const alive = s => s.filter(x => x.hp > 0);
  const nextWho = st => { for (let k = 0; k < st.A.length; k++) if (st.A[k].hp > 0 && !st.cmd[k]) return k; return -1; };

  function paint(st) {
    if (!box) return; const o = st.o, me = st.A[st.who];
    const bar = (v, max, cls) => h("div", { class: "bp-bar " + cls }, h("b", { style: { width: Math.max(0, Math.round(100 * v / Math.max(1, max))) + "%" } }), h("span", null, Math.max(0, Math.round(v)) + " / " + max));
    const pop = u => st.pops.filter(p => p.u === u).map(p => h("div", { class: "bp-pop " + p.k }, p.t));
    const foeEl = u => h("button", { class: "bp-foe" + (u.hp <= 0 ? " down" : "") + (st.pend && st.pend.side === 1 && u.hp > 0 ? " pick" : ""), disabled: u.hp <= 0 || !(st.pend && st.pend.side === 1),
      onclick: () => choose(st, st.pend.skill, u) }, h("div", { class: "pic" }, SW.kit.foePic(u.base, 120)), h("b", null, u.name), bar(u.hp, u.params[0], "hp"), ...pop(u));
    const memEl = (u, k) => h("button", { class: "bp-mem" + (u.hp <= 0 ? " down" : "") + (k === st.who && !st.busy && !st.end ? " on" : "") + (st.cmd[k] ? " set" : "") + (st.pend && st.pend.side === 0 && u.hp > 0 ? " pick" : ""),
      onclick: () => { if (st.pend && st.pend.side === 0 && u.hp > 0) return choose(st, st.pend.skill, u); if (!st.busy && !st.end && u.hp > 0) { st.who = k; st.pend = null; paint(st); } } },
      SW.render.faceFor(u.name, 64), h("div", { class: "mi" }, h("b", null, u.name), bar(u.hp, u.params[0], "hp"), bar(u.mp, u.params[1], "mp"),
        h("small", null, st.cmd[k] ? "→ " + cmdText(st.cmd[k]) : u.hp <= 0 ? "down" : "choosing…")), ...pop(u));
    let cmdBox;
    if (st.end) cmdBox = h("div", { class: "bp-cmd end" }, h("h3", null, st.end === "won" ? "Won" : st.end === "lost" ? "The party fell" : "Called off"),
      h("p", null, "Turns: " + (st.turn - 1) + " · HP left: " + Math.round(100 * st.A.reduce((s, a) => s + Math.max(0, a.hp), 0) / st.A.reduce((s, a) => s + a.params[0], 0)) + "% · down: " + st.A.filter(a => a.hp <= 0).length + " of " + st.A.length),
      h("div", { class: "row" }, h("button", { class: "btn solid", onclick: () => { const n = start(o); Object.assign(st, n); paint(st); } }, ic("undo"), "Play again"), h("button", { class: "btn", onclick: close }, "Close")));
    else if (st.busy) cmdBox = h("div", { class: "bp-cmd" }, h("p", { class: "muted" }, "Round " + st.turn + " is being played…"));
    else if (st.pend) cmdBox = h("div", { class: "bp-cmd" }, h("p", null, h("b", null, me.name), ": " + st.pend.skill.name + ". Pick " + (st.pend.side === 1 ? "a foe above." : "who gets it, below.")), h("button", { class: "btn small", onclick: () => { st.pend = null; paint(st); } }, "Back"));
    else if (me) { const SK = me.skills.filter(s => s.id !== 1 && s.id !== 2 && s.name);
      cmdBox = h("div", { class: "bp-cmd" }, h("p", null, "What does ", h("b", null, me.name), " do?"),
        h("div", { class: "acts" }, h("button", { class: "act", onclick: () => pick(st, st.o.skills[1] || { id: 1, name: "Attack", scope: 1, damage: { type: 1, formula: "a.atk * 4 - b.def * 2", variance: 20 } }) }, ic("sword"), "Attack"),
          h("button", { class: "act", onclick: () => pick(st, st.o.skills[2] || { id: 2, name: "Guard", scope: 11 }) }, ic("shield"), "Guard")),
        SK.length ? h("div", { class: "sks" }, ...SK.map(s => h("button", { class: "sk", disabled: (s.mpCost || 0) > me.mp, title: (s.description || "").replace(/\n/g, " "), onclick: () => pick(st, s) }, h("b", null, s.name), s.mpCost ? h("small", null, s.mpCost + " MP") : null))) : h("p", { class: "muted small" }, "No skills yet at this level."),
        Object.keys(st.cmd).length ? h("button", { class: "btn small ghost", onclick: () => { st.cmd = {}; st.who = nextWho(st); paint(st); } }, "Choose again") : null); }
    box.replaceChildren(h("div", { class: "bp" },
      h("div", { class: "bp-top" }, ic("swords"), h("b", null, o.title || "Test fight"), h("span", { class: "muted" }, "Round " + st.turn), h("span", { class: "grow" }),
        h("span", { class: "muted small" }, "Played with the database's formulas. Plugins, states and elements aren't played."), h("button", { class: "x", title: "Close (Esc)", onclick: close }, "×")),
      h("div", { class: "bp-stage" }, h("div", { class: "bp-foes" }, ...st.E.map(foeEl)), h("div", { class: "bp-party" }, ...st.A.map(memEl))),
      h("div", { class: "bp-low" }, cmdBox, h("div", { class: "bp-log" }, ...st.log.slice(-9).map((l, i, a) => h("div", { class: i === a.length - 1 ? "new" : "" }, l))))));
    st.pops = [];
  }
  function cmdText(c) { return c.skill.name + (c.target ? " on " + c.target.name : ""); }
  function scopeSide(s) { const b = B(); if (!s.scope || s.scope === 11) return null; if (b.toEnemyOf(s)) return b.toAllOf(s) ? "allfoes" : 1; if (b.toAllyOf(s)) return b.toAllOf(s) ? "allfriends" : 0; return null; }
  function pick(st, s) { const side = scopeSide(s); if (side === 0 || side === 1) { if (side === 1 && alive(st.E).length === 1) return choose(st, s, alive(st.E)[0]); st.pend = { skill: s, side }; paint(st); return; } choose(st, s, null); }
  function choose(st, s, target) { st.cmd[st.who] = { skill: s, target }; st.pend = null; const n = nextWho(st); if (n < 0) return play(st); st.who = n; paint(st); }

  /* one round: everyone in speed order, one action every 0.55 s so it can be followed */
  function play(st) {
    const b = B(), R = st.R, order = alive(st.A).concat(alive(st.E)).map(u => ({ u, sp: u.params[6] + Math.floor(R() * (Math.floor(u.params[6] / 4) + 1)) })).sort((x, y) => y.sp - x.sp).map(x => x.u);
    order.forEach(u => u.guard = false); st.busy = true; paint(st);
    const acts = order.slice(); const step = () => {
      if (!box) return; const u = acts.shift();
      if (!u || !alive(st.A).length || !alive(st.E).length) return finish(st);
      if (u.hp <= 0) return step();
      let s, tg = null;
      if (u.side === 0) { const c = st.cmd[u.i]; s = c && c.skill; tg = c && c.target; }
      else s = b.enemyAction(u.enemy, u, st.turn, st.o.skills, R);
      if (!s) return step();
      act(st, u, s, tg); paint(st); setTimeout(step, 550);
    };
    setTimeout(step, 300);
  }
  function act(st, u, s, tg) {
    const b = B(), R = st.R, foes = alive(u.side ? st.A : st.E), friends = alive(u.side ? st.E : st.A);
    if ((s.mpCost || 0) > u.mp) { st.log.push(u.name + " hasn't the MP for " + s.name + "."); return; }
    u.mp -= s.mpCost || 0;
    if (s.id === 2 || (s.effects || []).some(e => e.code === 21 && e.dataId === 2)) { u.guard = true; if (!s.damage || !s.damage.type) { st.log.push(u.name + " guards."); st.pops.push({ u, t: "Guard", k: "g" }); return; } }
    if (b.isHeal(s)) { const tgs = b.toAllOf(s) ? friends : [tg && tg.hp > 0 ? tg : friends.slice().sort((x, y) => x.hp / x.params[0] - y.hp / y.params[0])[0]];
      tgs.forEach(t => { const v = Math.abs(b.damageOf(s, u, t, R)); t.hp = Math.min(t.params[0], t.hp + v); st.pops.push({ u: t, t: "+" + v, k: "heal" }); });
      st.log.push(u.name + " uses " + s.name + (tgs.length === 1 ? " on " + tgs[0].name : "") + "."); return; }
    if (!b.isHarm(s)) { st.log.push(u.name + " uses " + s.name + " (its effect isn't played here)."); return; }
    const tgs = b.toAllOf(s) ? foes : [tg && tg.hp > 0 ? tg : foes[Math.floor(R() * foes.length)]];
    const parts = tgs.map(t => { if (s.hitType === 1 && R() < 0.05) { st.pops.push({ u: t, t: "Miss", k: "miss" }); return t.name + " dodges"; }
      const d = Math.max(0, b.damageOf(s, u, t, R)); t.hp = Math.max(0, t.hp - d); st.pops.push({ u: t, t: String(d), k: "hit" }); return t.name + " takes " + d + (t.hp <= 0 ? " and falls" : ""); });
    st.log.push(u.name + (s.id === 1 ? " attacks: " : " uses " + s.name + ": ") + parts.join(", ") + ".");
  }
  function finish(st) {
    st.busy = false;
    if (!alive(st.E).length) { st.end = "won"; st.log.push("Won in " + st.turn + " turn" + (st.turn === 1 ? "" : "s") + "."); }
    else if (!alive(st.A).length) { st.end = "lost"; st.log.push("The party fell on turn " + st.turn + "."); }
    st.turn++; st.cmd = {}; st.who = nextWho(st); if (!st.end && st.turn > 60) { st.end = "off"; st.log.push("Called off after 60 turns."); }
    paint(st);
  }
  SW.battlePlay = { open, close };
})();
