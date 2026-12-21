global.window = {}; require(__dirname + '/play.js'); const P = window.SCPlay;
const fs = require('fs'); const st = P.parse(fs.readFileSync(process.argv[2], 'utf8'));
const N = st.nodes, E = P.edges(st), bad = [];
E.forEach(e => { if (!N[e.to]) bad.push('missing target ' + e.from + ' -> ' + e.to); });
// reachability
const seen = new Set([st.start]), q = [st.start]; while (q.length) { const c = q.shift(); E.filter(e => e.from === c).forEach(e => { if (N[e.to] && !seen.has(e.to)) { seen.add(e.to); q.push(e.to); } }); }
st.order.forEach(c => { if (!seen.has(c)) bad.push('unreachable ' + c); });
// flags set vs used
const set = new Set(), used = new Set(); const txt = fs.readFileSync(process.argv[2], 'utf8');
(txt.match(/\[set ([^\]]+)\]/g) || []).forEach(m => m.slice(5, -1).split(/[,\s]+/).forEach(f => f && set.add(f)));
(txt.match(/; set ([^;}]+)/g) || []).forEach(m => m.slice(6).split(/[,\s]+/).forEach(f => f && set.add(f)));
(txt.match(/\[add (\w+)/g) || []).forEach(m => set.add(m.slice(5))); (txt.match(/; add (\w+)/g) || []).forEach(m => set.add(m.slice(6)));
const conds = []; (txt.match(/\[if ([^\]]+)\]/g) || []).forEach(m => conds.push(m.slice(4, -1))); (txt.match(/[;{]\s*need ([^;}]+)/g) || []).forEach(m => conds.push(m.replace(/^[;{]\s*need /, "")));
conds.forEach(c => (c.match(/[a-z_]+\w*/g) || []).forEach(f => used.add(f)));
used.forEach(f => { if (!set.has(f)) bad.push('flag used but never set: ' + f); });
set.forEach(f => { if (!used.has(f)) bad.push('(info) set but never read: ' + f); });
// divergence rule: each choice set with >=2 options has an off>=2
st.order.forEach(c => { const o = N[c].options; if (o.length >= 2 && !o.some(x => x.off >= 2) && N[c].type !== 'hub') bad.push('(rule) no off2+ option at ' + c); });
st.order.forEach(c => { const n = N[c]; if (!n.options.length && !n.body.some(s => ['jump', 'end', 'game'].includes(s.t))) bad.push('dead end ' + c); });
// random walks
const ends = {}, visited = new Set(); let stuck = 0;
for (let r = 0; r < 4000; r++) {
  const S = { vars: {}, used: {}, mood: {} }; let code = st.start, steps = 0;
  while (code && steps++ < 400) { visited.add(code); const res = P.run(st, code, S);
    if (res.missing) { bad.push('missing at walk ' + code); break; }
    if (res.jump) { code = res.jump; continue; } if (res.end) { ends[res.end] = (ends[res.end] || 0) + 1; code = null; break; }
    if (res.game) { code = Math.random() < .5 ? res.game.win : res.game.lose; continue; }
    const open = res.options.filter(o => o.open && !o.used); if (!open.length) { bad.push('stuck at ' + code + ' vars ' + JSON.stringify(S.vars)); stuck++; break; }
    const o = open[Math.floor(Math.random() * open.length)]; P.pick(S, code, o); code = o.go; }
  if (steps >= 400) bad.push('loop? ' + code);
}
st.order.forEach(c => { if (!visited.has(c)) bad.push('(walk) never visited ' + c); });
console.log(JSON.stringify(P.stats(st)), 'ends', JSON.stringify(ends));
console.log([...new Set(bad)].slice(0, 60).join('\n'));
