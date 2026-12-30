/* TZERØ Art Desk · colour engine: OKLCH maths, hue-shifted ramps, suggested colours, readability checks.
   Pure functions, no DOM: the Node tests load this file directly. */
(function (root) {
  const AD = root.AD = root.AD || {};

  /* ---------- hex / rgb ---------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function hexToRgb(hex) {
    let h = String(hex || "").trim().replace(/^#/, "");
    if (h.length === 3) h = h.split("").map(c => c + c).join("");
    if (!/^[0-9a-f]{6}$/i.test(h)) return [0, 0, 0];
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  }
  const toHex2 = v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  const rgbToHex = ([r, g, b]) => "#" + toHex2(r) + toHex2(g) + toHex2(b);

  /* ---------- sRGB <-> OKLab <-> OKLCH (Björn Ottosson's matrices) ---------- */
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const delin = c => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
  function rgbToOklab([r, g, b]) {
    r = lin(r); g = lin(g); b = lin(b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function oklabToLinear([L, a, b]) {
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
    const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
    const s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
           -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
           -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  }
  function hexToOklch(hex) {
    const [L, a, b] = rgbToOklab(hexToRgb(hex));
    let h = Math.atan2(b, a) * 180 / Math.PI; if (h < 0) h += 360;
    return { l: L, c: Math.hypot(a, b), h };
  }
  /* Gamut-safe: lowers chroma until the colour fits in sRGB. */
  function oklchToHex({ l, c, h }) {
    l = clamp(l, 0, 1); c = Math.max(0, c);
    for (let i = 0; i < 24; i++) {
      const rad = h * Math.PI / 180;
      const rgbl = oklabToLinear([l, c * Math.cos(rad), c * Math.sin(rad)]);
      if (rgbl.every(v => v >= -0.0005 && v <= 1.0005) || c < 0.002) return rgbToHex(rgbl.map(v => delin(clamp(v, 0, 1)))).toUpperCase();
      c *= 0.88;
    }
    return rgbToHex(oklabToLinear([l, 0, 0]).map(v => delin(clamp(v, 0, 1)))).toUpperCase();
  }
  /* Move hue h toward target t by at most amt degrees (shortest way round). */
  function hueToward(h, t, amt) {
    let d = ((t - h + 540) % 360) - 180;
    return (h + clamp(d, -amt, amt) + 360) % 360;
  }

  /* ---------- ramps ----------
     Four steps per material: 0 deep shadow, 1 shadow, 2 base (the picked colour), 3 light.
     Shadows lean cool (toward blue-violet), lights lean warm (toward gold): the classic pixel-art hue shift,
     which keeps small sprites lively instead of muddy. strength 0..1 scales the shift. */
  function ramp(hex, strength = 1) {
    const b = hexToOklch(hex), s = clamp(strength, 0, 1.5);
    const grey = b.c < 0.02; // greys get a gentle cool/warm tint only
    const step = (dl, dc, toward, amt) => oklchToHex({
      l: b.l + dl, c: grey ? b.c + 0.008 * s : b.c * dc, h: hueToward(b.h, toward, amt * s)
    });
    return [
      step(-(0.1 + 0.22 * b.l), 1.05, 275, 18),
      step(-(0.05 + 0.12 * b.l), 1.06, 275, 9),
      hex.toUpperCase ? normHex(hex) : hex,
      step(Math.min(0.11, (1 - b.l) * 0.55), 0.88, 85, 8)
    ];
  }
  const normHex = h => rgbToHex(hexToRgb(h)).toUpperCase();

  /* ---------- suggested colours ---------- */
  const SKIN = ["#FBE3CF", "#F6D2B4", "#EBB88F", "#D9A074", "#C18557", "#9E6640", "#7A4A2C", "#5A3420"];
  const HAIR = ["#2B2530", "#4A3528", "#7A4F2E", "#B07A3E", "#E2C27A", "#F2E3B5", "#B5452E", "#D8D4CC",
                "#8FA3B8", "#6E5AA8", "#3F7A6A", "#D87FA0"];
  const EYES = ["#3B5FA0", "#2F7A5A", "#7A4A2C", "#4A3A30", "#8A5AB0", "#B0402E", "#C9902A", "#3A3A44"];
  const LEATHER = ["#6B4428", "#4E3426", "#8A5A34", "#3A2E2A", "#A0703E"];
  const METAL = ["#B8C0CC", "#D6B25E", "#9A6A4A", "#6E7684", "#E6E8EC"];

  /* Named outfit sets: our own colour schemes for common fantasy roles. */
  const SETS = [
    { name: "Forest ranger", A: "#4F7A3A", B: "#8A6A44", C: "#C9A84E", leather: "#5A3E28", metal: "#9AA3AE" },
    { name: "Court mage", A: "#3D4F9A", B: "#E8DFC8", C: "#D6B25E", leather: "#4E3426", metal: "#D6B25E" },
    { name: "Village baker", A: "#E8DFC8", B: "#B5452E", C: "#7A9AC0", leather: "#8A5A34", metal: "#B8C0CC" },
    { name: "Wandering knight", A: "#7A2E35", B: "#5A5F6E", C: "#D6B25E", leather: "#4E3426", metal: "#B8C0CC" },
    { name: "Healer", A: "#F2EEE4", B: "#7AA6B8", C: "#C9902A", leather: "#8A5A34", metal: "#D6B25E" },
    { name: "Thief at dusk", A: "#3A3F55", B: "#6E5A7A", C: "#B0402E", leather: "#3A2E2A", metal: "#6E7684" },
    { name: "Sea traveller", A: "#2F6E8E", B: "#F2E3B5", C: "#D87F4A", leather: "#6B4428", metal: "#9A6A4A" },
    { name: "Shrine keeper", A: "#F2EEE4", B: "#B03A2E", C: "#2B2530", leather: "#4E3426", metal: "#D6B25E" },
    { name: "Desert scholar", A: "#D9B47A", B: "#3F7A6A", C: "#8A3A5A", leather: "#8A5A34", metal: "#D6B25E" },
    { name: "Snow guard", A: "#E6E8EC", B: "#4A6A9A", C: "#8FA3B8", leather: "#4E3426", metal: "#B8C0CC" }
  ];

  /* Harmonies off one colour: hue turns in OKLCH so lightness stays readable. */
  function harmonies(hex) {
    const b = hexToOklch(hex);
    const turn = (dh, dl = 0, dc = 1) => oklchToHex({ l: clamp(b.l + dl, 0.2, 0.92), c: b.c * dc, h: (b.h + dh + 360) % 360 });
    return [
      { name: "Complement", colors: [turn(180), turn(180, 0.12, 0.7)] },
      { name: "Neighbours", colors: [turn(-30), turn(30)] },
      { name: "Triad", colors: [turn(120), turn(240)] },
      { name: "Split", colors: [turn(150), turn(210)] },
      { name: "Quiet", colors: [turn(0, 0.18, 0.35), turn(0, -0.18, 0.5)] }
    ];
  }

  /* ---------- readability ----------
     At 48 px a sprite reads by value (lightness), not hue. Neighbouring materials whose base lightness is
     too close blur into one shape. Returns plain-language notes. */
  const PAIRS = [
    ["skin", "hair", "Hair and skin", "the face loses its frame"],
    ["clothA", "clothB", "Main and second cloth", "the outfit reads as one block"],
    ["hair", "clothA", "Hair and main cloth", "the head melts into the body"],
    ["skin", "clothA", "Skin and main cloth", "hands and neck disappear"]
  ];
  function readability(colors) {
    const notes = [];
    for (const [a, b, label, why] of PAIRS) {
      if (!colors[a] || !colors[b]) continue;
      const d = Math.abs(hexToOklch(colors[a]).l - hexToOklch(colors[b]).l);
      if (d < 0.07) notes.push({ pair: [a, b], diff: +d.toFixed(3), text: `${label} are almost the same lightness: at 48 px ${why}. Make one lighter or darker.` });
    }
    return notes;
  }
  const lightness = hex => hexToOklch(hex).l;

  AD.color = { hexToRgb, rgbToHex, hexToOklch, oklchToHex, ramp, harmonies, readability, lightness, normHex,
    SKIN, HAIR, EYES, LEATHER, METAL, SETS };
})(typeof window !== "undefined" ? window : globalThis);
