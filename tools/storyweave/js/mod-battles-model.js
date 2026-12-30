/* TZERØ StoryWeave · battles: the numbers behind the battle editor (our own studio code, 30 Dec 2026).
   Pure data, tested in Node. A quick fight simulator that follows RPG Maker MV's default battle closely enough to
   compare fights with each other (turn order by agility, the database's damage formulas, 20% variance, criticals,
   guard, MP costs, the enemy action ratings). It is an estimate: plugins, states and elements are not simulated. */
(function (root) {
  const SW = root.SW = root.SW || {};
  const PARAMS = ["Max HP", "Max MP", "Attack", "Defense", "M. Attack", "M. Defense", "Agility", "Luck"];
  const SHORT = ["HP", "MP", "ATK", "DEF", "MAT", "MDF", "AGI", "LUK"];

  function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* an actor's eight stats at a level, from its class curves (MV: class.params[param][level]) */
  function actorParams(actor, cls, level) {
    const lv = Math.max(1, Math.min(99, level | 0 || 1));
    if (cls && cls.params && cls.params[0]) return cls.params.map(row => row[lv] != null ? row[lv] : row[row.length - 1]);
    const base = [400, 60, 18, 16, 16, 16, 18, 16], grow = [45, 6, 2.6, 2.4, 2.4, 2.4, 2.4, 2]; // fallback curve
    return base.map((b, i) => Math.round(b + grow[i] * (lv - 1)));
  }
  function actorSkills(cls, level, skills) {
    const ids = [1, 2]; ((cls && cls.learnings) || []).forEach(l => { if (l.level <= level && !ids.includes(l.skillId)) ids.push(l.skillId); });
    return ids.map(id => skills[id]).filter(Boolean);
  }

  /* MV formula, evaluated the way the engine does it (a = user, b = target, v = variables) */
  const fcache = {};
  function formula(src) { if (fcache[src]) return fcache[src];
    let f; try { f = new Function("a", "b", "v", "Math", "return (" + (src || "0") + ");"); } catch (e) { f = () => 0; } return (fcache[src] = f); }
  function view(u) { const p = u.params; return { atk: p[2], def: p[3], mat: p[4], mdf: p[5], agi: p[6], luk: p[7], mhp: p[0], mmp: p[1], hp: u.hp, mp: u.mp, level: u.level || 1, isStateAffected: () => false, addState() {}, removeState() {} }; }

  function damageOf(skill, user, target, R) {
    const d = skill.damage || {}; if (!d.type) return 0;
    let base = 0; try { base = Math.max(0, +formula(d.formula)(view(user), view(target), [], Math)); } catch (e) { base = 0; }
    if (!isFinite(base)) base = 0;
    const variance = d.variance != null ? d.variance : 20, amp = Math.floor(Math.max(Math.abs(base) * variance / 100, 0));
    let v = base + Math.floor(R() * (amp + 1)) + Math.floor(R() * (amp + 1)) - amp;
    if (d.critical && R() < 0.04) v *= 3;
    if ((d.type === 1 || d.type === 5) && target.guard) v /= 2;
    return Math.round(v);
  }
  const isHeal = s => s.damage && (s.damage.type === 3);
  const isHarm = s => s.damage && (s.damage.type === 1 || s.damage.type === 5);
  const toEnemy = s => [1, 2, 3, 4, 5, 6].includes(s.scope);
  const toAlly = s => [7, 8, 9, 10, 11].includes(s.scope);
  const toAll = s => s.scope === 2 || s.scope === 8 || s.scope === 10;

  /* MV enemy action choice: actions whose ratings are within 2 of the best, weighted by (rating - best + 3) */
  function enemyAction(enemy, user, turn, skills, R) {
    const ok = (enemy.actions || []).filter(a => { const s = skills[a.skillId]; if (!s || (s.mpCost || 0) > user.mp) return false;
      if (a.conditionType === 1) { const t = turn, a1 = a.conditionParam1, b1 = a.conditionParam2; return b1 === 0 ? t === a1 : t >= a1 && (t - a1) % b1 === 0; }
      if (a.conditionType === 2) return user.hp / user.params[0] >= a.conditionParam1 && user.hp / user.params[0] <= a.conditionParam2;
      return true; });
    if (!ok.length) return skills[1];
    const best = Math.max(...ok.map(a => a.rating)), pool = ok.filter(a => a.rating >= best - 2), w = pool.map(a => a.rating - (best - 3));
    let r = R() * w.reduce((s, x) => s + x, 0); for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r < 0) return skills[pool[i].skillId]; }
    return skills[pool[0].skillId];
  }

  /* one battle; party = [{name, params, skills}], foes = [{name, enemy, params}] */
  function fight(party, foes, skills, R, maxTurns) {
    const A = party.map(m => ({ side: 0, name: m.name, params: m.params, hp: m.params[0], mp: m.params[1], skills: m.skills, level: m.level })),
      E = foes.map(f => ({ side: 1, name: f.name, params: f.params, hp: f.params[0], mp: f.params[1], enemy: f.enemy }));
    const alive = s => s.filter(x => x.hp > 0), dealt = E.map(() => 0);
    let turn = 0;
    for (; turn < (maxTurns || 40); turn++) {
      if (!alive(A).length || !alive(E).length) break;
      const order = alive(A).concat(alive(E)).map(u => ({ u, sp: u.params[6] + Math.floor(R() * (Math.floor(u.params[6] / 4) + 1)) })).sort((x, y) => y.sp - x.sp).map(x => x.u);
      order.forEach(u => u.guard = false);
      for (const u of order) {
        if (u.hp <= 0) continue; const foesOf = alive(u.side ? A : E), friends = alive(u.side ? E : A); if (!foesOf.length) break;
        let s;
        if (u.side === 0) {
          const hurt = friends.filter(f => f.hp < f.params[0] * 0.35), heal = u.skills.filter(x => isHeal(x) && toAlly(x) && (x.mpCost || 0) <= u.mp);
          if (hurt.length && heal.length) s = heal[0];
          else { const harm = u.skills.filter(x => isHarm(x) && toEnemy(x) && (x.mpCost || 0) <= u.mp);
            s = harm.sort((x, y) => damageOf(y, u, foesOf[0], () => .5) * (toAll(y) ? foesOf.length : 1) - damageOf(x, u, foesOf[0], () => .5) * (toAll(x) ? foesOf.length : 1))[0] || skills[1]; }
        } else s = enemyAction(u.enemy, u, turn + 1, skills, R);
        if (!s) continue;
        u.mp -= s.mpCost || 0;
        if (s.id === 2 || (s.effects || []).some(e => e.code === 21 && e.dataId === 2)) { u.guard = true; if (!s.damage || !s.damage.type) continue; }
        if (isHeal(s)) { const tgs = toAll(s) ? friends : [friends.slice().sort((x, y) => x.hp / x.params[0] - y.hp / y.params[0])[0]];
          tgs.forEach(t => { t.hp = Math.min(t.params[0], t.hp + Math.abs(damageOf(s, u, t, R))); }); continue; }
        if (!isHarm(s)) continue;
        const tgs = toAll(s) ? foesOf : [foesOf[Math.floor(R() * foesOf.length)]];
        tgs.forEach(t => { if (s.hitType === 1 && R() < 0.05) return; const d = Math.max(0, damageOf(s, u, t, R)); t.hp = Math.max(0, t.hp - d); if (u.side === 1) dealt[E.indexOf(u)] += d; });
      }
    }
    const won = !alive(E).length && alive(A).length > 0;
    return { won, turns: turn, hpLeft: A.reduce((s, a) => s + a.hp, 0) / A.reduce((s, a) => s + a.params[0], 0), downed: A.filter(a => a.hp <= 0).length, dealt };
  }

  /* many battles: the verdict Nero sees */
  function simulate(opts) {
    const R = rng(opts.seed || 7), runs = opts.runs || 200, out = { runs, wins: 0, turns: 0, hpLeft: 0, downed: 0, dealt: (opts.foes || []).map(() => 0) };
    for (let i = 0; i < runs; i++) { const r = fight(opts.party, opts.foes, opts.skills, R, opts.maxTurns);
      if (r.won) out.wins++; out.turns += r.turns; out.hpLeft += r.won ? r.hpLeft : 0; out.downed += r.downed; r.dealt.forEach((d, k) => out.dealt[k] += d); }
    out.winRate = out.wins / runs; out.avgTurns = out.turns / runs; out.avgHpLeft = out.wins ? out.hpLeft / out.wins : 0; out.avgDowned = out.downed / runs;
    out.dealt = out.dealt.map(d => d / runs); out.verdict = verdict(out); return out;
  }
  /* bands for a hard game: "Hard and fair" is the aim of most fights */
  function verdict(r) {
    if (r.winRate >= 0.99 && r.avgHpLeft > 0.7) return { key: "easy", label: "Too easy", tip: "The party barely notices it. Fine for a first fight or a skip reward, dull elsewhere." };
    if (r.winRate >= 0.9 && r.avgHpLeft > 0.45) return { key: "light", label: "Light", tip: "Won almost always with HP to spare. Good between harder fights." };
    if (r.winRate >= 0.6) return { key: "fair", label: "Hard and fair", tip: "Usually won, but it costs: HP, MP or a member down. The aim for most fights." };
    if (r.winRate >= 0.25) return { key: "hard", label: "Very hard", tip: "Lost often with plain attacks. Right for a boss that wants a plan, or a fight a hidden skip avoids." };
    return { key: "wall", label: "Too hard", tip: "Plain play almost never wins. Only if the game teaches a trick for it." };
  }

  /* MV's own layout when you press "Auto-arrange": spread across the screen, bottom-aligned */
  function arrange(n, W, H) { W = W || 816; H = H || 624; const out = []; for (let i = 0; i < n; i++) out.push({ x: Math.round(W * (i + 1) / (n + 1)), y: Math.round(H * 0.7) }); return out; }
  function mirror(members, W) { return members.map(m => Object.assign({}, m, { x: (W || 816) - m.x })); }

  /* how often fights happen on a map: MV rolls a step count of encounterStep × (0..1 + 0..1), so about one fight every
     encounterStep steps; then picks a troop by weight among those allowed in the region */
  function encounterOdds(list, region) {
    const ok = (list || []).filter(e => !e.regionSet || !e.regionSet.length || (region && e.regionSet.includes(region)));
    const tot = ok.reduce((s, e) => s + (e.weight || 0), 0); return ok.map(e => ({ troopId: e.troopId, share: tot ? e.weight / tot : 0 }));
  }

  SW.battle = { PARAMS, SHORT, rng, actorParams, actorSkills, damageOf, fight, simulate, verdict, arrange, mirror, encounterOdds };
})(typeof window !== "undefined" ? window : globalThis);
