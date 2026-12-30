/* Artache StoryWeave · map drawing (our own studio code, 30 Dec 2026).
   Draws an RPG Maker MV map from its tile ids and the project's own tileset pictures, in the browser only.
   Tile-id layout and autotile quarter tables follow the MV map format so maps look as they do in the editor. */
(function (root) {
  const SW = root.SW = root.SW || {};
  const T = 48, H = 24;
  const ID = { B: 0, C: 256, D: 512, E: 768, A5: 1536, A1: 2048, A2: 2816, A3: 4352, A4: 5888, MAX: 8192 };

  // quarter positions [x,y] in half-tile units inside an autotile block, for each of the shapes
  const FLOOR = [[[2,4],[1,4],[2,3],[1,3]],[[2,0],[1,4],[2,3],[1,3]],[[2,4],[3,0],[2,3],[1,3]],[[2,0],[3,0],[2,3],[1,3]],
    [[2,4],[1,4],[2,3],[3,1]],[[2,0],[1,4],[2,3],[3,1]],[[2,4],[3,0],[2,3],[3,1]],[[2,0],[3,0],[2,3],[3,1]],
    [[2,4],[1,4],[2,1],[1,3]],[[2,0],[1,4],[2,1],[1,3]],[[2,4],[3,0],[2,1],[1,3]],[[2,0],[3,0],[2,1],[1,3]],
    [[2,4],[1,4],[2,1],[3,1]],[[2,0],[1,4],[2,1],[3,1]],[[2,4],[3,0],[2,1],[3,1]],[[2,0],[3,0],[2,1],[3,1]],
    [[0,4],[1,4],[0,3],[1,3]],[[0,4],[3,0],[0,3],[1,3]],[[0,4],[1,4],[0,3],[3,1]],[[0,4],[3,0],[0,3],[3,1]],
    [[2,2],[1,2],[2,3],[1,3]],[[2,2],[1,2],[2,3],[3,1]],[[2,2],[1,2],[2,1],[1,3]],[[2,2],[1,2],[2,1],[3,1]],
    [[2,4],[3,4],[2,3],[3,3]],[[2,4],[3,4],[2,1],[3,3]],[[2,0],[3,4],[2,3],[3,3]],[[2,0],[3,4],[2,1],[3,3]],
    [[2,4],[1,4],[2,5],[1,5]],[[2,0],[1,4],[2,5],[1,5]],[[2,4],[3,0],[2,5],[1,5]],[[2,0],[3,0],[2,5],[1,5]],
    [[0,4],[3,4],[0,3],[3,3]],[[2,2],[1,2],[2,5],[1,5]],[[0,2],[1,2],[0,3],[1,3]],[[0,2],[1,2],[0,3],[3,1]],
    [[2,2],[3,2],[2,3],[3,3]],[[2,2],[3,2],[2,1],[3,3]],[[2,4],[3,4],[2,5],[3,5]],[[2,0],[3,4],[2,5],[3,5]],
    [[0,4],[1,4],[0,5],[1,5]],[[0,4],[3,0],[0,5],[1,5]],[[0,2],[3,2],[0,3],[3,3]],[[0,2],[1,2],[0,5],[1,5]],
    [[0,4],[3,4],[0,5],[3,5]],[[2,2],[3,2],[2,5],[3,5]],[[0,2],[3,2],[0,5],[3,5]],[[0,0],[1,0],[0,1],[1,1]]];
  const WALL = [[[2,2],[1,2],[2,1],[1,1]],[[0,2],[1,2],[0,1],[1,1]],[[2,0],[1,0],[2,1],[1,1]],[[0,0],[1,0],[0,1],[1,1]],
    [[2,2],[3,2],[2,1],[3,1]],[[0,2],[3,2],[0,1],[3,1]],[[2,0],[3,0],[2,1],[3,1]],[[0,0],[3,0],[0,1],[3,1]],
    [[2,2],[1,2],[2,3],[1,3]],[[0,2],[1,2],[0,3],[1,3]],[[2,0],[1,0],[2,3],[1,3]],[[0,0],[1,0],[0,3],[1,3]],
    [[2,2],[3,2],[2,3],[3,3]],[[0,2],[3,2],[0,3],[3,3]],[[2,0],[3,0],[2,3],[3,3]],[[0,0],[3,0],[0,3],[3,3]]];
  const FALL = [[[2,0],[1,0],[2,1],[1,1]],[[0,0],[1,0],[0,1],[1,1]],[[2,0],[3,0],[2,1],[3,1]],[[0,0],[3,0],[0,1],[3,1]]];

  function drawAutotile(ctx, sheets, id, dx, dy, s) {
    const kind = Math.floor((id - ID.A1) / 48), shape = (id - ID.A1) % 48, tx = kind % 8, ty = Math.floor(kind / 8);
    let table = FLOOR, bx = 0, by = 0, set = 0;
    if (id < ID.A2) { set = 0;
      if (kind === 0) { bx = 0; by = 0; } else if (kind === 1) { bx = 0; by = 3; } else if (kind === 2) { bx = 6; by = 0; } else if (kind === 3) { bx = 6; by = 3; }
      else { bx = Math.floor(tx / 4) * 8; by = ty * 6 + Math.floor(tx / 2) % 2 * 3; if (kind % 2 === 1) { bx += 6; table = FALL; } }
    } else if (id < ID.A3) { set = 1; bx = tx * 2; by = (ty - 2) * 3; }
    else if (id < ID.A4) { set = 2; bx = tx * 2; by = (ty - 6) * 2; table = WALL; }
    else { set = 3; bx = tx * 2; by = Math.floor((ty - 10) * 2.5 + (ty % 2 === 1 ? 0.5 : 0)); if (ty % 2 === 1) table = WALL; }
    const img = sheets[set], q = table[shape]; if (!img || !q) return;
    const h = s / 2;
    for (let i = 0; i < 4; i++) {
      const sx = (bx * 2 + q[i][0]) * H, sy = (by * 2 + q[i][1]) * H;
      ctx.drawImage(img, sx, sy, H, H, dx + (i % 2) * h, dy + Math.floor(i / 2) * h, h, h);
    }
  }
  function drawNormal(ctx, sheets, id, dx, dy, s) {
    let set, sx, sy;
    if (id >= ID.A5 && id < ID.A1) { set = 4; sx = ((id - ID.A5) % 8) * T; sy = Math.floor((id - ID.A5) / 8) * T; }
    else { set = 5 + Math.floor(id / 256); sx = (Math.floor(id / 128) % 2 * 8 + id % 8) * T; sy = (Math.floor(id % 256 / 8) % 16) * T; }
    const img = sheets[set]; if (!img) return;
    ctx.drawImage(img, sx, sy, T, T, dx, dy, s, s);
  }
  function drawTile(ctx, sheets, id, dx, dy, s) {
    if (!id || id >= ID.MAX) return;
    if (id >= ID.A1) drawAutotile(ctx, sheets, id, dx, dy, s); else if (id > 0) drawNormal(ctx, sheets, id, dx, dy, s);
  }
  /* B tile 0 is the empty tile; MV leaves it transparent. */
  function drawMap(ctx, map, sheets, s, opt) {
    opt = opt || {};
    const w = map.width, h = map.height, d = map.data || [];
    ctx.imageSmoothingEnabled = false;
    for (let z = 0; z < 4; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const id = d[(z * h + y) * w + x] || 0; if (z >= 2 && id === 0) continue;
      drawTile(ctx, sheets, id, x * s, y * s, s);
    }
    // shadows (layer 4): dark quarters
    ctx.fillStyle = "rgba(0,0,0,.45)";
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const b = d[(4 * h + y) * w + x] || 0; if (!b) continue; const q = s / 2;
      for (let i = 0; i < 4; i++) if (b & (1 << i)) ctx.fillRect(x * s + (i % 2) * q, y * s + Math.floor(i / 2) * q, q, q);
    }
    if (opt.regions) { ctx.font = Math.round(s * .4) + "px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = d[(5 * h + y) * w + x] || 0; if (!r) continue;
        ctx.fillStyle = "rgba(35,48,90,.35)"; ctx.fillRect(x * s, y * s, s, s); ctx.fillStyle = "#fff"; ctx.fillText(r, x * s + s / 2, y * s + s / 2); } }
  }
  /* Event sprite from img/characters (8-character sheets, or one character when the name starts with $). */
  function drawCharacter(ctx, img, image, dx, dy, s, sheets) {
    if (!image) return false;
    if (image.tileId > 0 && sheets) { drawTile(ctx, sheets, image.tileId, dx, dy, s); return true; }
    if (!img || !image.characterName) return false;
    const big = /^[!]?\$/.test(image.characterName);
    const pw = img.width / (big ? 3 : 12), ph = img.height / (big ? 4 : 8);
    const idx = big ? 0 : image.characterIndex | 0;
    const col = (idx % 4) * 3 + (image.pattern == null ? 1 : image.pattern), row = Math.floor(idx / 4) * 4 + ((image.direction || 2) - 2) / 2;
    const scale = s / T, w = pw * scale, hh = ph * scale;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, col * pw, row * ph, pw, ph, dx + (s - w) / 2, dy + s - hh, w, hh);
    return true;
  }
  /* Face from img/faces: 4 × 2 faces of 144 px. */
  function drawFace(ctx, img, index, dx, dy, size) {
    if (!img) return false; const fw = img.width / 4, fh = img.height / 2;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, (index % 4) * fw, Math.floor(index / 4) * fh, fw, fh, dx, dy, size, size); return true;
  }
  SW.tiles = { drawMap, drawTile, drawCharacter, drawFace, ID, FLOOR, WALL };
})(typeof window !== "undefined" ? window : globalThis);
