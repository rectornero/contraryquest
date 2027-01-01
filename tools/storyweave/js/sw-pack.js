/* RPG Weaver · the real cast from the bought character packs (1 Jan 2027).
   Nero: "This is not our actual cast. Check the character pack." The cast is the 18 Popular Fantasy Character Pack
   characters (9 jobs, f and m) plus six Dark Fantasy Character Pack people, paired in the pack-art pass on the test
   copy (Desktop\Claude\ContraryQuest\captures-2026-12-31\PACK-ART-PASS.md, tools/apply_pack_cast.py). The real
   project only carries Nero's and Aria's pack faces, so faces are read straight from the dlc folder, read-only, and
   drawn in this browser only: nothing from a pack is copied into the repo or the project.
   A pack picture's name starts with "pack:" and is a path inside the dlc folder without ".png"; p.image() sends
   "img/<folder>/pack:<path>.png" here. */
(function () {
  const SW = window.SW, S = SW.state;
  const PFC = "Popular Fantasy Character Pack", DF = "DarkFantasyCharacterPack/img";
  /* pack order = slots in PFC_01..PFC_03 (8 each): 01_Hero_f is PFC_01 #0, 07_Thief_m is PFC_02 #5, 09_Hunter_m is PFC_03 #1 */
  const ORDER = ["01_Hero", "02_Warrior", "03_Mage", "04_Healer", "05_Mercenary", "06_Striker", "07_Thief", "08_Scholar", "09_Hunter"]
    .flatMap(j => [j + "_f", j + "_m"]);
  /* who is who (pack-art pass, 31 Dec): party first, then the rest of the cast */
  const CAST = { Nero: "07_Thief_m", Aria: "09_Hunter_f", Laura: "01_Hero_f", Charlotte: "03_Mage_f", Wilhelm: "05_Mercenary_m",
    Zephir: "09_Hunter_m", Alfred: "01_Hero_m", Asha: "07_Thief_f", Elisebeth: "04_Healer_f", Friedrich: "08_Scholar_m", Jesse: "08_Scholar_f",
    Lena: "02_Warrior_f", Mara: "06_Striker_f", Marco: "02_Warrior_m", Martin: "04_Healer_m", Matilda: "05_Mercenary_f", Nadir: "03_Mage_m",
    Wilfred: "06_Striker_m" };
  /* Dark Fantasy Character Pack: one face sheet (DF_Actor1.png, 8 faces) and one sprite sheet (2_DF_Actor.png) */
  const DFC = { "Sergeant Vell": [0, 0], "Private Ilse": [1, 1], "Doctor Bram": [2, 2], "Ysolde": [3, 3], "Hollow Warden": [4, null], "Guardian Lord": [7, null] };
  /* Fourleaves people whose old pack sprite went to a main character: their REFMAP sprite from the same pass */
  const MOVED = { chiara: ["fsm_ex_chara04", 3], "father anselmo": ["fsm_ex_chara01", 4], fabio: ["fsm_ex_chara02", 1], pina: ["fsm_ex_chara04", 0],
    "sister clara": ["fsm_ex_chara04", 5] };
  /* the pack's 16 expressions (two face sheets, 01 and 02). Known from the pass: 1 plain, 6 happy, 12 surprised, 13 blush,
     15 sad, 16 pout; Nero can rename any of them in Cast & props → Who is who */
  const MOODS = { happy: 6, glad: 6, smile: 6, cheerful: 6, surprised: 12, shocked: 12, startled: 12, shy: 13, blush: 13, embarrassed: 13, sad: 15, down: 15, pout: 16, sulk: 16 };
  const JOB = cls => { const [n, j, g] = cls.split("_"); return n + " " + j + " (" + g + ")"; };
  const low = s => String(s || "").toLowerCase();
  const byLow = Object.fromEntries(Object.keys(CAST).map(k => [low(k), k])), dfLow = Object.fromEntries(Object.keys(DFC).map(k => [low(k), k]));
  const ALSO = { "ribbon keeper ysolde": "Ysolde" };
  const name = who => { const k = low(who); return byLow[k] || dfLow[k] || ALSO[k] || null; };

  function faceSheet(cls, n) { return "pack:" + PFC + "/faces/" + cls.toLowerCase() + "0" + n; }
  function slot(cls) { const i = ORDER.indexOf(cls); return i < 0 ? null : { characterName: "PFC_0" + (Math.floor(i / 8) + 1), characterIndex: i % 8 }; }
  /* the pack face of a cast member: { sheet, index, sheets, moods, pack, job } or null */
  function faceOf(who) { const n = name(who); if (!n) return null;
    if (CAST[n]) { const cls = CAST[n], a = faceSheet(cls, 1), b = faceSheet(cls, 2), moods = {};
      Object.keys(MOODS).forEach(w => { const k = MOODS[w] - 1; moods[w] = (k < 8 ? a : b) + ":" + (k % 8); });
      return { sheet: a, index: 0, sheets: [a, b], moods, pack: "Popular Fantasy Character Pack", job: JOB(cls), cls }; }
    const [fi] = DFC[n]; return { sheet: "pack:" + DF + "/faces/DF_Actor1", index: fi, sheets: ["pack:" + DF + "/faces/DF_Actor1"], moods: {}, pack: "Dark Fantasy Character Pack", job: "DF Actor " + (fi + 1) }; }
  function spriteOf(who) { const n = name(who);
    if (n && CAST[n]) return Object.assign(slot(CAST[n]), { from: "Popular Fantasy pack, " + JOB(CAST[n]) });
    if (n && DFC[n] && DFC[n][1] != null) return { characterName: "pack:" + DF + "/characters/2_DF_Actor", characterIndex: DFC[n][1], from: "Dark Fantasy pack" };
    const m = MOVED[low(who)]; return m ? { characterName: m[0], characterIndex: m[1], from: "REFMAP (its pack sprite went to a main character)" } : null; }
  /* does this project use the pack? (the demo village doesn't) */
  function inGame(p) { p = p || S.project; if (!p) return false; if (p._packIn != null) return p._packIn;
    const pf = /^(\d\d_[a-z]+_[mf]0\d|PFC_0\d)$/i;
    return (p._packIn = (p.files.Actors || []).some(a => a && (pf.test(a.faceName || "") || pf.test(a.characterName || "")))
      || p.maps.some(m => m.events.some(e => e.pages.some(pg => pg.image && /^PFC_0\d$/.test(pg.image.characterName || ""))))); }
  function names(p) { return inGame(p) ? Object.keys(CAST).concat(Object.keys(DFC)) : []; }
  function group(who) { const n = name(who); return n && CAST[n] ? "pfc" : n && DFC[n] ? "df" : ""; }

  /* pictures from the dlc folder (served by weaver_server.py, or the folder picked for Monsters) */
  let dirP = null;
  async function dir() { if (SW.http && SW.http.roots && SW.http.roots.dlc) return SW.http.roots.dlc; if (window.__devDlc) return window.__devDlc;
    dirP = dirP || (SW.idb ? SW.idb.get("monster-dlc").catch(() => null) : Promise.resolve(null)); const d = await dirP;
    try { if (d && d.queryPermission && (await d.queryPermission({ mode: "read" })) !== "granted") return null; } catch (e) { return null; }
    return d || null; }
  async function image(rel) { try { let d = await dir(); if (!d) return null; const parts = rel.split("/"), file = parts.pop();
      for (const s of parts) d = await d.getDirectoryHandle(s); const f = await (await d.getFileHandle(file)).getFile(); return await createImageBitmap(f); }
    catch (e) { return null; } }
  async function ready() { return !!(await image(PFC + "/faces/07_thief_m01.png")); }

  SW.pack = { CAST, DFC, ORDER, name, faceOf, spriteOf, slot, inGame, names, group, image, ready, JOB, PFC };
})();
