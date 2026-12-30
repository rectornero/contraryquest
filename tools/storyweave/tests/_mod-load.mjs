// Shared loader for the module tests: runs the classic scripts in one Node context with the demo project.
import { readFileSync } from "node:fs";
import vm from "node:vm";
export function load(extra) {
  const dir = new URL("../js/", import.meta.url);
  const ctx = { console, Math, JSON }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ["sw-mv.js", "sw-demo.js", "mod-demo-extra.js", ...extra]) vm.runInContext(readFileSync(new URL(f, dir), "utf8"), ctx, { filename: f });
  const SW = ctx.SW, files = SW.demo.files(), db = SW.mv.makeDb(files);
  const ids = Object.keys(files.maps).map(Number).filter(id => files.maps[id].events.some(Boolean));
  const maps = ids.map(id => { const m = SW.mv.readMap(id, files.maps[id], db); m.raw = files.maps[id]; return m; });
  const ix = SW.mv.buildIndex(maps, db);
  return { SW, files, db, maps, ix, plain: x => JSON.parse(JSON.stringify(x)) };
}
