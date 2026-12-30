// Plays whole ConQuest nights with the rules only (no MV), on a made-up canal map, and checks they hold together.
// Usage: node tests/rules_check.js [nights per lead]
global.window = global;
require('../plugins/CQ_NightData.js');
var N = require('../plugins/CQ_Night.js');
var canal = require('./canal_map.js');

function stage() { return new N.Stage(canal.W, canal.H, canal.grid(), { lamps: canal.lamps, start: canal.start }); }
var TUNE = { spawn: +(process.argv[3] || 0.75), cap: +(process.argv[4] || 0.8) };
var per = +(process.argv[2] || 2), fails = 0, rows = [];
function check(ok, what) { if (!ok) { fails++; console.log('FAIL', what); } }

['nero', 'charlotte', 'aria', 'mara', 'zephir', 'laura'].forEach(function (lead) {
    for (var k = 0; k < per; k++) {
        var partner = { nero: 'aria', charlotte: 'lucene', aria: 'nero', mara: 'nadir', zephir: 'asha', laura: 'wilhelm' }[lead];
        var st = stage();
        var n = new N.Night({ stage: st, lead: lead, partner: partner, diff: 'normal', auto: true, seed: 1000 + k * 7 + lead.length, tune: TUNE });
        var seen = { setlists: 0, boss: false, gulper: 0, dives: 0, wallHits: 0, waterWalk: 0, echoWet: 0, maxEchoes: 0 };
        n.listeners.setlist = function () { seen.setlists++; };
        n.listeners.bossOn = function () { seen.boss = true; };
        n.listeners.sfx = function (s) { if (s === 'dive') { seen.dives++; } };
        var t0 = Date.now(), steps = 0;
        while (n.phase !== 'end' && steps < 60 * 200) {
            n.tick(1 / 60); steps++;
            if (st.inSolid(n.lead.p)) { seen.wallHits++; }
            if (st.inWater(n.lead.p)) { seen.waterWalk++; }
            n.echoes.forEach(function (e) {
                if (e.k === 'gulper') { seen.gulper++; }
                if (!e.air && !e.leave && e.k !== 'eel' && e.k !== 'gulper' && e.k !== 'boss' && st.inWater(e.p)) { seen.echoWet++; }
            });
            seen.maxEchoes = Math.max(seen.maxEchoes, n.echoes.length);
            [n.lead.hp, n.vol, n.xp, n.cam.x, n.lead.p.x, n.lead.p.y].forEach(function (x) { if (!isFinite(x)) { throw new Error('NaN at step ' + steps); } });
        }
        var i = n.endInfo, ms = Date.now() - t0;
        check(!!i, lead + ' night ended');
        check(seen.boss || i.time < 96, lead + ' boss walked on');
        check(seen.setlists >= Math.min(5, i.level - 1), lead + ' setlists dealt (' + seen.setlists + ')');
        check(seen.wallHits === 0, lead + ' stood inside walls ' + seen.wallHits + ' steps');
        check(seen.waterWalk === 0, lead + ' walked on water ' + seen.waterWalk + ' steps');
        check(seen.echoWet < 30, lead + ' walkers in the canal ' + seen.echoWet + ' echo-steps');
        check(seen.dives > 0, lead + ' gulpers dived');
        rows.push([lead, partner, i.dawn ? 'dawn' : 'nap @' + Math.round(i.time) + 's', i.score, i.level, i.hushed, i.harmonies, i.bonds, i.boss ? 'beaten' : 'bowed', seen.maxEchoes, (ms / steps).toFixed(3) + 'ms/step',
            Object.keys(n.skills).map(function (s) { return s.replace(lead + '_', '') + n.skills[s]; }).join(' ')]);
    }
});
console.log('lead      partner  end          score level hushed harm bonds boss    maxE  speed        skills');
rows.forEach(function (r) { console.log(r.map(function (x, j) { return String(x).padEnd([10, 9, 13, 6, 6, 7, 5, 6, 8, 6, 13, 0][j]); }).join('')); });
var dawns = rows.filter(function (r) { return r[2] === 'dawn'; }).length;
console.log('dawns ' + dawns + '/' + rows.length + ' (stage tune spawn ' + TUNE.spawn + ', cap ' + TUNE.cap + ')');
console.log(fails ? fails + ' checks failed' : 'all checks passed');
process.exit(fails ? 1 : 0);
