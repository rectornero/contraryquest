/* TZERØ RPG Weaver · Music analysis (our own studio code, 31 Dec 2026).
   Pure DSP on a mono clip (about 22050 Hz, up to about 90 s): tempo, key, loudness, energy, brightness, dynamics,
   density and a 16-point loudness arc, plus plain-word tag suggestions for an RPG composer (from the sound and from
   the track's name). No DOM, no dependencies. All logic sits inside makeCore() so workerSource() can hand the very
   same code to a Web Worker through Function.prototype.toString (file:// safe, no importScripts). */
(function (root) {
  "use strict";

  function makeCore() {
    "use strict";
    const VERSION = 1;
    const GAMMA = 100;   // log compression of the spectrum before flux

    /* ---------- small helpers ---------- */
    const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
    const c01 = x => clamp(x, 0, 1);
    const rnd = (x, d) => { const p = Math.pow(10, d == null ? 2 : d); return Math.round(x * p) / p; };
    const db = x => x > 1e-6 ? 20 * Math.log10(x) : -120;
    function pow2near(x) { let n = 256; while (n * 1.5 < x) n <<= 1; return n; }

    /* ---------- radix-2 complex FFT (in place), tables cached per size ---------- */
    const TABLES = {};
    function tables(n) {
      if (TABLES[n]) return TABLES[n];
      const bits = Math.round(Math.log2(n)), rev = new Uint32Array(n);
      for (let i = 0; i < n; i++) { let r = 0, x = i; for (let b = 0; b < bits; b++) { r = (r << 1) | (x & 1); x >>= 1; } rev[i] = r; }
      const cos = new Float64Array(n >> 1), sin = new Float64Array(n >> 1);
      for (let i = 0; i < n >> 1; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = -Math.sin(2 * Math.PI * i / n); }
      const win = new Float64Array(n);
      for (let i = 0; i < n; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n);
      return (TABLES[n] = { n, rev, cos, sin, win, re: new Float64Array(n), im: new Float64Array(n) });
    }
    function fft(re, im, t) {
      const n = t.n, rev = t.rev, cs = t.cos, sn = t.sin;
      for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let x = re[i]; re[i] = re[j]; re[j] = x; x = im[i]; im[i] = im[j]; im[j] = x; } }
      for (let size = 2; size <= n; size <<= 1) {
        const half = size >> 1, step = n / size;
        for (let s = 0; s < n; s += size) {
          for (let k = 0, w = 0; k < half; k++, w += step) {
            const i = s + k, j = i + half, c = cs[w], si = sn[w];
            const tr = re[j] * c - im[j] * si, ti = re[j] * si + im[j] * c;
            re[j] = re[i] - tr; im[j] = im[i] - ti; re[i] += tr; im[i] += ti;
          }
        }
      }
    }
    /* Two real frames in one complex FFT. Magnitudes scaled so a full-scale sine reads about 1. */
    function pairSpectra(x, offA, offB, t, magA, magB) {
      const n = t.n, re = t.re, im = t.im, win = t.win, len = x.length;
      for (let i = 0; i < n; i++) {
        const a = offA + i, b = offB + i;
        re[i] = a < len ? x[a] * win[i] : 0;
        im[i] = offB >= 0 && b < len ? x[b] * win[i] : 0;
      }
      fft(re, im, t);
      const sc = 4 / n, h = n >> 1;
      for (let k = 0; k <= h; k++) {
        const nk = (n - k) & (n - 1);
        const ar = re[k] + re[nk], ai = im[k] - im[nk], br = im[k] + im[nk], bi = re[nk] - re[k];
        magA[k] = 0.5 * sc * Math.sqrt(ar * ar + ai * ai);
        magB[k] = 0.5 * sc * Math.sqrt(br * br + bi * bi);
      }
    }

    /* ---------- level pass: loudness, peak, arc, dynamics ---------- */
    function levels(x, sr) {
      const n = x.length; let ss = 0, pk = 0;
      const arc = new Array(16).fill(0), seg = Math.max(1, Math.floor(n / 16));
      const win = Math.max(1, Math.round(sr * 0.5)), wdb = [];
      let ws = 0, wc = 0, as = 0, ac = 0, ai = 0;
      for (let i = 0; i < n; i++) {
        const v = x[i], v2 = v * v; ss += v2; const a = v < 0 ? -v : v; if (a > pk) pk = a;
        ws += v2; wc++; if (wc === win) { wdb.push(db(Math.sqrt(ws / wc))); ws = 0; wc = 0; }
        as += v2; ac++; if (ac === seg && ai < 15) { arc[ai++] = Math.sqrt(as / ac); as = 0; ac = 0; }
      }
      if (ac) arc[ai] = Math.sqrt(as / ac);
      const rms = n ? Math.sqrt(ss / n) : 0, amax = Math.max.apply(null, arc);
      const live = wdb.filter(d => d > -60).sort((a, b) => a - b);
      let spread = 0;
      if (live.length >= 4) spread = live[Math.floor(live.length * 0.9)] - live[Math.floor(live.length * 0.1)];
      return { rms, loudness: db(rms), peak: db(pk), arc: arc.map(a => amax > 1e-6 ? rnd(a / amax, 2) : 0), spread, liveSec: live.length * 0.5 };
    }

    /* ---------- spectral pass: onset envelope (spectral flux), centroid, frame energy ---------- */
    function spectral(x, sr, gamma) {
      const N = pow2near(sr * 0.046), hop = N >> 2, h = N >> 1, t = tables(N);
      const nF = Math.max(1, Math.floor((x.length - N) / hop) + 1);
      const flux = new Float32Array(nF), fe = new Float32Array(nF), cent = new Float32Array(nF);
      const mA = new Float64Array(h + 1), mB = new Float64Array(h + 1), prev = new Float64Array(h + 1);
      const kLo = Math.max(1, Math.round(30 * N / sr)), kHi = Math.min(h, Math.round(11000 * N / sr));
      let first = true;
      const frame = (fi, mag) => {
        let fl = 0, sm = 0, sk = 0, e = 0;
        for (let k = kLo; k <= kHi; k++) {
          const m = mag[k], L = Math.log(1 + gamma * m), d = L - prev[k];
          if (!first && d > 0) fl += d;
          prev[k] = L; sm += m; sk += k * m; e += m * m;
        }
        first = false; flux[fi] = fl; fe[fi] = e; cent[fi] = sm > 0 ? (sk / sm) * sr / N : 0;
      };
      for (let f = 0; f < nF; f += 2) {
        pairSpectra(x, f * hop, f + 1 < nF ? (f + 1) * hop : -1, t, mA, mB);
        frame(f, mA); if (f + 1 < nF) frame(f + 1, mB);
      }
      return { flux, fe, cent, fps: sr / hop, nF };
    }

    /* high-passed, rectified onset envelope */
    function onsetEnvelope(flux, fps) {
      const n = flux.length, W = Math.max(2, Math.round(fps * 0.4)), cs = new Float64Array(n + 1), o = new Float32Array(n);
      for (let i = 0; i < n; i++) cs[i + 1] = cs[i] + flux[i];
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - W), b = Math.min(n, i + W + 1);
        const v = flux[i] - (cs[b] - cs[a]) / (b - a); o[i] = v > 0 ? v : 0;
      }
      const s = new Float32Array(n);   // light 3-tap smoothing
      for (let i = 0; i < n; i++) s[i] = 0.25 * (o[i - 1] || 0) + 0.5 * o[i] + 0.25 * (o[i + 1] || 0);
      return s;
    }

    /* ---------- tempo: autocorrelation + comb over 60-180 BPM, mild prior near 110, sub-frame refine ---------- */
    function tempo(o, fps, live, hint) {
      const n = o.length;
      const maxLag = Math.min(Math.floor(n * 0.6), Math.ceil(4 * fps) + 4);
      if (maxLag < Math.ceil(60 * fps / 180) + 4) return { bpm: null, conf: 0 };
      let mean = 0, cnt = 0;
      for (let i = 0; i < n; i++) if (live[i]) { mean += o[i]; cnt++; }
      if (cnt < fps * 2) return { bpm: null, conf: 0 };
      mean /= cnt;
      const d = new Float64Array(n);
      for (let i = 0; i < n; i++) d[i] = live[i] ? o[i] - mean : 0;
      const acf = new Float64Array(maxLag + 1);
      for (let l = 0; l <= maxLag; l++) { let s = 0; for (let i = 0, m = n - l; i < m; i++) s += d[i] * d[i + l]; acf[l] = s / (n - l); }
      if (!(acf[0] > 1e-12)) return { bpm: null, conf: 0 };
      const an = new Float64Array(maxLag + 1); for (let l = 0; l <= maxLag; l++) an[l] = acf[l] / acf[0];
      const sm = new Float64Array(maxLag + 1);
      for (let l = 0; l <= maxLag; l++) sm[l] = 0.25 * an[Math.max(0, l - 1)] + 0.5 * an[l] + 0.25 * an[Math.min(maxLag, l + 1)];
      const at = lag => { const i = Math.floor(lag); if (i + 1 > maxLag) return null; const f = lag - i; return sm[i] * (1 - f) + sm[i + 1] * f; };
      const W = [1, 0.5, 0.33, 0.25], raw = [], bs = [];
      for (let b = 60; b <= 180.001; b += 0.5) {
        const L = 60 * fps / b; let s = 0, ws = 0;
        for (let m = 1; m <= 4; m++) { const v = at(m * L); if (v == null) break; s += W[m - 1] * v; ws += W[m - 1]; }
        raw.push(ws ? s / ws : 0); bs.push(b);
      }
      const prior = b => { const z = Math.log2(b / 110); return Math.exp(-0.5 * z * z); };
      let bi = 0, best = -Infinity;
      raw.forEach((s, i) => { const v = s * (0.8 + 0.2 * prior(bs[i])); if (v > best) { best = v; bi = i; } });
      const idx = b => Math.round((b - 60) * 2);
      const rawAt = b => b < 60 || b > 180 ? null : raw[idx(b)];
      let b0 = bs[bi];
      const alt = {};
      [0.5, 2 / 3, 1, 1.5, 2, 3].forEach(m => { const c = b0 * m; if (c >= 60 && c <= 180) alt[Math.round(c)] = [rnd(rawAt(c), 3), rnd(at(60 * fps / c), 3)]; });
      /* metrical level (octave correction). Music repeats more at bar level than at beat level, which pulls the comb
         towards half tempo; when the double (or, in triple time, the triple) tempo is nearly as strong we take the
         faster pulse. How near is "nearly" depends on how lively the track is (hint 0..1: loud, busy, bright tracks
         are heard faster, soft sparse ones slower), as perceived tempo does. */
      const r0 = raw[idx(b0)], h = hint == null ? 0.5 : hint;
      const upT = 1.15 - 0.6 * h, downT = 0.6 + 0.5 * h;
      const r2 = b0 * 2 <= 180.5 ? rawAt(Math.min(180, b0 * 2)) : null, r3 = b0 * 3 <= 180.5 ? rawAt(Math.min(180, b0 * 3)) : null;
      if (r2 != null && r2 >= upT * r0) b0 = Math.min(180, b0 * 2);
      else if (r3 != null && r3 >= upT * r0 && (r2 == null || r2 < 0.5 * r0)) b0 = Math.min(180, b0 * 3);
      else if (h > 0.6 && b0 * 1.5 <= 180.5 && rawAt(Math.min(180, b0 * 1.5)) >= (upT + 0.1) * r0) b0 = Math.min(180, Math.round(b0 * 3) / 2);   // dotted-beat pull in lively tracks
      else if (b0 / 2 >= 60 && b0 > 125 && rawAt(Math.round(b0) / 2) >= downT * r0) b0 = Math.round(b0) / 2;
      const sBest = raw[idx(b0)];
      /* refine with the acf peaks at 1..4 periods */
      const L0 = 60 * fps / b0; let num = 0, den = 0;
      for (let m = 1; m <= 4; m++) {
        const c = m * L0, r = Math.max(1.5, 0.025 * c), lo = Math.max(1, Math.floor(c - r)), hi = Math.min(maxLag - 1, Math.ceil(c + r));
        if (hi <= lo) break; let k = lo;
        for (let i = lo; i <= hi; i++) if (an[i] > an[k]) k = i;
        if (k === lo || k === hi || an[k] <= 0) continue;
        const a = an[k - 1], bb = an[k], cc = an[k + 1], den2 = a - 2 * bb + cc, p = den2 < 0 ? 0.5 * (a - cc) / den2 : 0;
        const est = (k + p) / m; if (Math.abs(est - L0) / L0 > 0.03) continue;
        num += est * bb * m; den += bb * m;
      }
      const L = den > 0 ? num / den : L0;
      let bpm = 60 * fps / L; if (bpm < 59.5 || bpm > 180.5) bpm = b0;
      const sorted = raw.slice().sort((a, b) => a - b), med = sorted[sorted.length >> 1];
      const conf = c01((sBest - 0.05) / 0.6);
      return { bpm: Math.round(bpm), conf: rnd(c01(conf), 2), score: sBest, med, alt };
    }

    /* onsets per second (peak picking on the onset envelope) */
    function onsetRate(o, fps, live, liveSec) {
      const n = o.length; let g = 0, c = 0;
      for (let i = 0; i < n; i++) if (live[i]) { g += o[i]; c++; }
      if (!c || liveSec < 0.5) return 0; g /= c;
      const W = Math.max(3, Math.round(fps * 0.15)), cs = new Float64Array(n + 1);
      for (let i = 0; i < n; i++) cs[i + 1] = cs[i] + o[i];
      const gap = Math.round(fps * 0.06); let last = -1e9, count = 0;
      for (let i = 3; i < n - 3; i++) {
        if (!live[i]) continue; const v = o[i];
        if (v < o[i - 1] || v < o[i - 2] || v < o[i - 3] || v <= o[i + 1] || v <= o[i + 2] || v <= o[i + 3]) continue;
        const a = Math.max(0, i - W), b = Math.min(n, i + W + 1), lm = (cs[b] - cs[a]) / (b - a);
        if (v > 1.3 * lm + 0.5 * g && v > g && i - last >= gap) { count++; last = i; }
      }
      return count / Math.max(0.5, liveSec);
    }

    /* ---------- key: chromagram from spectral peaks 55 Hz - 2 kHz, tuning-corrected, profile match over 24 keys ---------- */
    // Krumhansl-Kessler and Temperley (Kostka-Payne) profiles, averaged after normalising each.
    const KK_MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
    const KK_MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
    const TP_MAJ = [0.748, 0.060, 0.488, 0.082, 0.670, 0.460, 0.096, 0.715, 0.104, 0.366, 0.057, 0.400];
    const TP_MIN = [0.712, 0.084, 0.474, 0.618, 0.049, 0.460, 0.105, 0.747, 0.404, 0.067, 0.133, 0.330];
    const norm = p => { const s = p.reduce((a, b) => a + b, 0); return p.map(v => v / s); };
    const MAJ = norm(KK_MAJ).map((v, i) => v + norm(TP_MAJ)[i]), MIN = norm(KK_MIN).map((v, i) => v + norm(TP_MIN)[i]);
    const NAMES_MAJ = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
    const NAMES_MIN = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"];
    function corr(a, b) {
      let ma = 0, mb = 0; for (let i = 0; i < 12; i++) { ma += a[i]; mb += b[i]; } ma /= 12; mb /= 12;
      let s = 0, sa = 0, sb = 0;
      for (let i = 0; i < 12; i++) { const x = a[i] - ma, y = b[i] - mb; s += x * y; sa += x * x; sb += y * y; }
      return sa > 0 && sb > 0 ? s / Math.sqrt(sa * sb) : 0;
    }
    function keyOf(x, sr) {
      const N = pow2near(sr * 0.186), hop = N >> 1, h = N >> 1, t = tables(N);
      const nF = Math.max(1, Math.floor((x.length - N) / hop) + 1);
      const mA = new Float64Array(h + 1), mB = new Float64Array(h + 1);
      const kMin = Math.max(2, Math.ceil(55 * N / sr)), kMax = Math.min(h - 2, Math.floor(2000 * N / sr));
      const pf = [], pw = [], pi = [];   // peak frequency, weight, frame
      let frames = 0;
      const frame = (fi, mag) => {
        let mx = 0, e = 0;
        for (let k = kMin; k <= kMax; k++) { const m = mag[k]; if (m > mx) mx = m; e += m * m; }
        if (mx < 1e-4) return; frames++;
        const floor = mx * 0.03;
        for (let k = kMin; k <= kMax; k++) {
          const b = mag[k]; if (b < floor || b <= mag[k - 1] || b < mag[k + 1]) continue;
          const a = Math.log(mag[k - 1] + 1e-9), bb = Math.log(b + 1e-9), c = Math.log(mag[k + 1] + 1e-9);
          const dd = a - 2 * bb + c, p = dd < 0 ? clamp(0.5 * (a - c) / dd, -0.5, 0.5) : 0;
          pf.push((k + p) * sr / N); pw.push(Math.sqrt(b / mx)); pi.push(fi);
        }
      };
      for (let f = 0; f < nF; f += 2) {
        pairSpectra(x, f * hop, f + 1 < nF ? (f + 1) * hop : -1, t, mA, mB);
        frame(f, mA); if (f + 1 < nF) frame(f + 1, mB);
      }
      if (!pf.length || frames < 3) return null;
      /* tuning: weighted circular mean of the fractional semitone */
      let cx = 0, cy = 0; const midi = new Float64Array(pf.length);
      for (let i = 0; i < pf.length; i++) { const m = 69 + 12 * Math.log2(pf[i] / 440); midi[i] = m; const a = 2 * Math.PI * m; cx += pw[i] * Math.cos(a); cy += pw[i] * Math.sin(a); }
      const tune = Math.atan2(cy, cx) / (2 * Math.PI);   // -0.5..0.5 semitone
      /* per-frame chroma, normalised, then summed */
      const chroma = new Float64Array(12), fc = new Float64Array(12);
      let cur = -1;
      const flush = () => { let s = 0; for (let j = 0; j < 12; j++) s += fc[j]; if (s > 0) for (let j = 0; j < 12; j++) chroma[j] += fc[j] / s; fc.fill(0); };
      for (let i = 0; i < pf.length; i++) {
        if (pi[i] !== cur) { flush(); cur = pi[i]; }
        const m = midi[i] - tune, r = Math.round(m), dev = m - r, w = Math.cos(Math.PI * dev);
        fc[((r % 12) + 12) % 12] += pw[i] * w * w;
      }
      flush();
      const s = chroma.reduce((a, b) => a + b, 0); if (!(s > 0)) return null;
      const ch = Array.from(chroma, v => v / s);
      const mean = 1 / 12, cv = Math.sqrt(ch.reduce((a, v) => a + (v - mean) * (v - mean), 0) / 12) / mean;
      const res = [];
      for (let tonic = 0; tonic < 12; tonic++) {
        const rot = ch.map((_, i) => ch[(i + tonic) % 12]);
        res.push({ tonic, mode: "major", r: corr(rot, MAJ) }, { tonic, mode: "minor", r: corr(rot, MIN) });
      }
      res.sort((a, b) => b.r - a.r);
      return { best: res[0], second: res[1], cv, tune, chroma: ch };
    }

    /* ---------- analyse ---------- */
    function analyse(samples, sampleRate, opts) {
      opts = opts || {};
      const t0 = Date.now();
      const x = samples instanceof Float32Array ? samples : Float32Array.from(samples || []);
      const sr = sampleRate || 22050, kind = opts.kind || "bgm";
      const lv = levels(x, sr);
      const out = { v: VERSION, bpm: null, bpmConfidence: 0, key: null, keyConfidence: 0, mode: null,
        loudness: rnd(lv.loudness, 1), peak: rnd(lv.peak, 1), energy: 0, brightness: 0, dynamics: 0, density: 0,
        arc: lv.arc, seconds: rnd(x.length / sr, 2), centroid: 0, onsetRate: 0 };
      if (lv.rms < 1e-5 || x.length < sr * 0.25) { out.ms = Date.now() - t0; return out; }
      const sp = spectral(x, sr, opts.gamma || GAMMA);
      /* frames that carry sound (within 50 dB of the loudest frame and above an absolute floor) */
      let feMax = 0; for (let i = 0; i < sp.nF; i++) if (sp.fe[i] > feMax) feMax = sp.fe[i];
      const live = new Uint8Array(sp.nF), thr = Math.max(feMax * 1e-5, 1e-9);
      let cw = 0, cs = 0, firstL = -1, lastL = -1;
      for (let i = 0; i < sp.nF; i++) if (sp.fe[i] > thr) { live[i] = 1; if (firstL < 0) firstL = i; lastL = i; const w = Math.sqrt(sp.fe[i]); cw += w; cs += w * sp.cent[i]; }
      /* short gaps between notes count as sound too (only leading and trailing silence is left out) */
      for (let i = firstL; i >= 0 && i <= lastL; i++) live[i] = 1;
      const centroid = cw > 0 ? cs / cw : 0;
      const o = onsetEnvelope(sp.flux, sp.fps);
      const rate = onsetRate(o, sp.fps, live, firstL < 0 ? 0 : (lastL - firstL + 1) / sp.fps);
      out.centroid = Math.round(centroid);
      out.onsetRate = rnd(rate, 2);
      out.brightness = rnd(c01(Math.log2(Math.max(1, centroid) / 600) / 2.7), 2);   // 600 Hz -> 0, about 3.9 kHz -> 1
      out.density = rnd(c01(Math.log2(Math.max(1e-3, rate) / 1.5) / 2.2), 2);       // 1.5 onsets/s -> 0, 7 -> 1
      out.dynamics = rnd(c01((lv.spread - 2) / 16), 2);                               // p90-p10 of 0.5 s levels: 2 dB -> 0, 18 dB -> 1
      const loudN = c01((lv.loudness + 30) / 20);                                      // -30 dBFS RMS -> 0, -10 -> 1
      out.energy = rnd(c01(0.55 * loudN + 0.25 * out.density + 0.2 * out.brightness), 2);
      const tp = tempo(o, sp.fps, live, out.energy);
      const k = keyOf(x, sr);
      if (tp.bpm && tp.conf >= 0.05) { out.bpm = tp.bpm; out.bpmConfidence = tp.conf; }   // no steady pulse: leave tempo empty
      if (k) {
        const r1 = k.best.r, r2 = k.second.r;
        const tonal = c01((k.cv - 0.15) / 0.35) * c01((r1 - 0.3) / 0.4);
        const conf = rnd(c01((r1 - r2) / 0.15) * tonal, 2);
        if (tonal > 0.05) {
          out.key = (k.best.mode === "major" ? NAMES_MAJ : NAMES_MIN)[k.best.tonic] + " " + k.best.mode;
          out.mode = k.best.mode; out.keyConfidence = conf;
        }
        if (opts.debug) out._key = { r1: rnd(r1, 3), r2: rnd(r2, 3), second: (k.second.mode === "major" ? NAMES_MAJ : NAMES_MIN)[k.second.tonic] + " " + k.second.mode, cv: rnd(k.cv, 3), tune: rnd(k.tune, 2), tonal: rnd(tonal, 2) };
      }
      if (opts.debug) out._tempo = { score: rnd(tp.score || 0, 3), med: rnd(tp.med || 0, 3), spread: rnd(lv.spread, 1), alt: tp.alt };
      /* ambient loops: keep tempo and key only when they are clearly there */
      if (kind === "bgs") {
        if (!(out.bpmConfidence >= 0.6)) { out.bpm = null; out.bpmConfidence = 0; }
        if (!(k && k.best.r > 0.7 && k.cv > 0.45 && out.keyConfidence >= 0.3)) { out.key = null; out.mode = null; out.keyConfidence = 0; }
      }
      out.ms = Date.now() - t0;
      return out;
    }

    /* ---------- suggest ---------- */
    function words(s) {
      return String(s || "")
        .replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
        .replace(/([A-Za-z])(\d)/g, "$1 $2").replace(/(\d)([A-Za-z])/g, "$1 $2")
        .toLowerCase().replace(/['\u2019]s(?![a-z])/g, "").replace(/_s(?![a-z])/g, " ").split(/[^a-z0-9]+/).filter(w => w && !/^\d+$/.test(w));
    }
    /* name rules: w = whole words, pre = word prefixes (romaji), use / mood / tag to add */
    const RULES = [
      { w: ["boss", "final", "archenemy", "showdown", "maou"], use: "boss" },
      { w: ["demon", "god", "devil", "overlord"], use: "boss", needs: ["battle", "fight", "against", "violence", "versus", "vs"] },
      { w: ["battle", "battles", "fight", "fighting", "melee", "combat", "clash", "versus", "vs", "colosseum", "duel", "war", "skirmish", "violence", "assault"], pre: ["sentou", "tatakai"], use: "battle" },
      { w: ["dungeon", "dungeons", "cave", "caves", "cavern", "labyrinth", "maze", "ruin", "ruins", "tower", "crypt", "catacomb", "catacombs", "mine", "mines", "corridor", "depths", "lair", "territory"], pre: ["dokutsu"], use: "dungeon" },
      { w: ["town", "towns", "village", "city", "cybercity", "settlement", "street", "bourg", "hamlet", "harbor", "harbour", "port", "plaza", "square"], pre: ["machi", "mura"], use: "town" },
      { w: ["field", "fields", "road", "travel", "traveling", "travelling", "journey", "plains", "plain", "world", "adventure", "adventurers", "departure", "overworld", "wander", "trail", "meadow"], use: "field" },
      { w: ["forest", "woods", "wood", "grove", "jungle"], pre: ["mori"], use: "field", tag: "forest" },
      { w: ["castle", "castles", "palace", "royal", "throne", "kingdom", "king", "queen"], pre: ["shiro"], use: "castle" },
      { w: ["church", "cathedral", "chapel", "temple", "shrine", "altar", "sanctuary", "holy", "prayer"], use: "church" },
      { w: ["theme", "title", "opening", "prologue", "overture", "main"], use: "title" },
      { w: ["victory", "fanfare", "win", "triumph", "triumphant", "levelup"], use: "victory", mood: "triumphant" },
      { w: ["gameover", "defeat", "death", "lose"], use: "game over", mood: "sad" },
      { w: ["ship", "sea", "ocean", "sail", "sailing", "boat", "airship", "voyage", "marine"], use: "ship" },
      { w: ["mystery", "mysterious", "suspense", "secret", "enigma", "puzzle", "otherworldly", "strange", "mystic"], mood: "mysterious" },
      { w: ["sad", "sadness", "sorrow", "sorrowful", "tears", "lament", "grief", "farewell", "requiem", "lonely", "loneliness", "melancholy", "tragedy", "tragic", "parting", "goodbye"], use: "sad scene", mood: "sad" },
      { w: ["shop", "store", "market", "shopping", "merchant", "bazaar"], pre: ["ichiba"], use: "shop" },
      { w: ["inn", "tavern", "pub", "rest", "lodge", "sleep"], use: "inn", mood: "cozy" },
      { w: ["scene", "cutscene", "event", "story"], use: "cutscene" },
      { w: ["panic", "chase", "escape", "danger", "crisis", "emergency", "pursuit", "hurry", "tension", "alarm", "urgent", "shock"], mood: "tense" },
      { w: ["horror", "creepy", "eerie", "haunted", "ghost", "ghosts", "mansion", "spooky", "darkness", "dark", "creeping", "evil", "curse", "cursed", "nightmare", "abyss", "shadow", "shadows"], mood: "eerie" },
      { w: ["happy", "joy", "joyful", "gag", "comic", "comical", "fun", "funny", "playful", "silly", "cheerful", "party", "dance", "waltz", "festival", "carnival", "circus"], mood: "playful" },
      { w: ["peaceful", "peace", "calm", "gentle", "breeze", "quiet", "serene", "solace", "tranquil", "relax", "relaxing", "lullaby", "sunny", "pleasant"], mood: "calm" },
      { w: ["hero", "heroes", "heroic", "brave", "courage", "march", "soldier", "soldiers", "knight", "knights", "glory", "valor"], mood: "heroic" },
      { w: ["dream", "dreams", "dreamy", "daze", "fantasy", "fairy", "sky", "wings", "star", "stars", "heaven", "heavenly", "magic", "eternal", "transcending"], mood: "dreamy" },
      { w: ["memory", "memories", "childhood", "nostalgia", "nostalgic", "reminisce"], mood: "nostalgic" },
      { w: ["epic", "legend", "legendary", "grand", "majestic", "destiny", "fate", "excellent"], mood: "epic" },
      { w: ["ending", "end", "credits", "epilogue", "finale"], use: "ending" },
      { w: ["snow", "ice", "frost", "winter", "frozen", "icy", "blizzard"], tag: "snow" },
      { w: ["desert", "sand", "dune", "dunes"], tag: "desert" },
      { w: ["night", "midnight", "moon", "moonlight", "evening"], tag: "night" },
      { w: ["rain", "storm", "thunder", "wind", "fire", "water", "river", "stream", "waves", "birds", "insects", "clock", "people", "crowd", "quake", "drips"], tag: "*" }
    ];
    const OPPOSITE = { calm: ["tense", "epic", "heroic"], tense: ["calm", "cozy", "dreamy", "playful"], sad: ["playful", "triumphant", "heroic", "cozy"],
      playful: ["sad", "tense", "eerie"], cozy: ["tense", "eerie", "epic", "heroic"], eerie: ["playful", "cozy", "triumphant"], heroic: ["sad", "calm", "cozy"],
      triumphant: ["sad", "eerie"], epic: ["calm", "cozy"], dreamy: ["tense"], mysterious: ["playful"], nostalgic: [] };

    function suggest(features, track) {
      const f = features || {}, tr = track || {}, kind = tr.kind || "bgm";
      const tags = [], mood = [], why = {};
      const addTag = (t, r) => { if (t && tags.indexOf(t) < 0) { tags.push(t); why[t] = r; } };
      const clash = m => mood.some(x => (OPPOSITE[x] || []).indexOf(m) >= 0 || (OPPOSITE[m] || []).indexOf(x) >= 0);
      const addMood = (m, r) => { if (m && mood.indexOf(m) < 0 && !clash(m)) { mood.push(m); why[m] = r; } };
      const name = tr.name || "", ft = tr.fileTags || {};
      const sources = [{ w: words(name), label: "named " + name }];
      if (ft.title && String(ft.title) !== name) sources.push({ w: words(ft.title), label: "title tag \"" + ft.title + "\"" });
      const uses = [], umap = {};
      sources.forEach(src => {
        const ws = src.w, joined = ws.join("");
        if (/gameover/.test(joined) && ws.indexOf("gameover") < 0) ws.push("gameover");
        RULES.forEach(rule => {
          const hit = ws.find(w => (rule.w && rule.w.indexOf(w) >= 0) || (rule.pre && rule.pre.some(p => w.indexOf(p) === 0)));
          if (!hit) return;
          if (rule.needs && !ws.some(w => rule.needs.indexOf(w) >= 0)) return;
          if (rule.use && !umap[rule.use]) { umap[rule.use] = 1; uses.push([rule.use, src.label]); }
          if (rule.mood) addMood(rule.mood, src.label);
          if (rule.tag) addTag(rule.tag === "*" ? hit : rule.tag, src.label);
        });
      });
      /* boss implies battle; drop the plain battle use then */
      const useList = uses.filter(u => !(u[0] === "battle" && umap.boss));
      const placeTags = tags.splice(0);   // keep place tags after the uses
      useList.slice(0, 3).forEach(u => addTag(u[0], u[1]));
      if (kind === "me") addTag("jingle", "a short jingle (ME)");
      if (kind === "bgs") addTag("ambient", "a background sound loop (BGS)");

      /* features */
      const conf = f.bpmConfidence || 0, t = f.bpm && conf >= 0.2 ? f.bpm : null;
      const major = f.mode === "major" && f.keyConfidence >= 0.12, minor = f.mode === "minor" && f.keyConfidence >= 0.12;
      const E = f.energy || 0, B = f.brightness || 0, D = f.density || 0, Y = f.dynamics || 0;
      const silent = f.loudness == null || f.loudness < -70;   // no features yet, or nothing to hear
      if (t && kind !== "bgs") {
        const w = t < 80 ? "slow" : t < 110 ? "moderate" : t < 145 ? "fast" : "very fast";
        addTag(w, "about " + t + " BPM");
      }
      if ((major || minor) && kind !== "bgs") addTag(major ? "major" : "minor", "sounds like " + f.key);
      placeTags.forEach(p => addTag(p, why[p] || "named " + name));
      if (!silent) {
        const fastish = t != null && t >= 120, slowish = t == null || t < 95;
        const say = (...a) => a.filter(Boolean).join(", ");
        const loudW = E > 0.62 ? "loud" : E < 0.42 ? "soft" : "";
        const fm = [];
        if (minor && (fastish || D > 0.75) && E > 0.5) fm.push(["tense", say(fastish ? "fast" : "busy", loudW, "minor")]);
        if (!major && !minor && t != null && t >= 140 && E > 0.7) fm.push(["tense", "fast, loud, no clear key"]);
        if (major && t != null && t >= 110 && E > 0.65) fm.push(["heroic", say("fast", loudW, "major")]);
        if (E > 0.66 && Y > 0.45) fm.push(["epic", "loud with big swells"]);
        else if (E > 0.72 && t != null && t >= 140) fm.push(["epic", "fast and loud"]);
        if (kind === "me" && major && E > 0.45) fm.push(["triumphant", "bright major jingle"]);
        if (minor && slowish && E < 0.5 && D < 0.6) fm.push(["sad", say(t ? "slow" : "", "soft", "minor")]);
        if (minor && E < 0.58 && B < 0.45) fm.push(["mysterious", "dark, minor, restrained"]);
        if (!major && !minor && E < 0.45 && D < 0.5 && kind !== "bgs") fm.push(["eerie", "no clear key, quiet, sparse"]);
        if (major && t != null && t >= 110 && B > 0.5 && D > 0.55 && E < 0.72) fm.push(["playful", "bright, bouncy, major"]);
        if (major && t != null && t >= 78 && t <= 126 && E >= 0.3 && E <= 0.62) fm.push(["cozy", "mid tempo, warm, major"]);
        if (!minor && slowish && E < 0.48 && D < 0.5) fm.push(["calm", say(t ? "slow" : "", "soft", "sparse")]);
        if (major && slowish && D < 0.45 && B > 0.35) fm.push(["dreamy", "slow, airy, major"]);
        let added = 0;   // at most two moods from the sound, three in all
        for (const [m, r] of fm) { if (mood.length >= 3 || added >= 2) break; const had = mood.length; addMood(m, r); if (mood.length > had) added++; }
        /* a use from the sound only when the name gave none */
        if (!useList.length && kind === "bgm") {
          let u = null;
          if (t != null && t >= 128 && t <= 178 && E > 0.7 && D > 0.7 && !major) u = ["battle", say("fast", "loud", "busy")];
          else if (minor && slowish && E < 0.45) u = ["sad scene", say(t ? "slow" : "", "soft", "minor")];
          else if (minor && B < 0.48 && E < 0.62) u = ["dungeon", "dark, minor"];
          else if (major && t != null && t >= 100 && E >= 0.45) u = ["field", say("moving", "major")];
          else if (major && E < 0.6 && D < 0.7) u = ["town", "relaxed, major"];
          if (u) addTag(u[0], u[1]);
        }
      }
      return { tags: tags.slice(0, 6), mood: mood.slice(0, 3), why: pick(why, tags.slice(0, 6).concat(mood.slice(0, 3))) };
    }
    function pick(o, keys) { const r = {}; keys.forEach(k => { if (o[k] != null) r[k] = o[k]; }); return r; }

    return { VERSION, analyse, suggest, words, fft, tables };
  }

  const core = makeCore();

  /* Worker source: the same makeCore, plus the message protocol.
     in  { id, samples, sampleRate, kind, loop, track? }   (track = { name, kind, fileTags } for name-based tags)
     out { id, features, suggestion } or { id, error } */
  function workerSource() {
    return "/* RPG Weaver music analysis worker (generated from mod-music-analyze.js) */\n\"use strict\";\n" +
      "var core = (" + makeCore.toString() + ")();\n" +
      "self.onmessage = function (e) {\n" +
      "  var d = e.data || {};\n" +
      "  try {\n" +
      "    var features = core.analyse(d.samples, d.sampleRate, { kind: d.kind, loop: d.loop });\n" +
      "    var track = d.track || { name: d.name || \"\", kind: d.kind, fileTags: d.fileTags || {} };\n" +
      "    if (!track.kind) track.kind = d.kind;\n" +
      "    self.postMessage({ id: d.id, features: features, suggestion: core.suggest(features, track) });\n" +
      "  } catch (err) { self.postMessage({ id: d.id, error: String((err && err.message) || err) }); }\n" +
      "};\n";
  }

  const SW = root.SW = root.SW || {};
  SW.musicAnalyze = { VERSION: core.VERSION, analyse: core.analyse, suggest: core.suggest, words: core.words, workerSource };
})(typeof window !== "undefined" ? window : globalThis);
