// DOF effect engine for the virtual cabinet: a real-time port of dofx.py (parse, wrapper chain, area, colour / shift /
// flicker / plasma / shape / bitmap layers), which mirrors DirectOutput's TableConfigSetting.cs and its effects.
// The chain runs tick by tick (10 ms), so held and latched triggers behave as on the cabinet; frames are 30 ms.
(() => {
'use strict';
const DT = 10;
const PALETTE = `black=000000 white=FFFFFF red=FF0000 lime=00FF00 blue=0000FF yellow=FFFF00 cyan=00FFFF magenta=FF00FF silver=C0C0C0
gray=808080 olive=808000 green=008000 purple=800080 teal=008080 navy=000080 dark_red=8B0000 firebrick=B22222 crimson=DC143C tomato=FF6347
coral=FF7F50 indian_red=CD5C5C light_coral=F08080 dark_salmon=E9967A salmon=FA8072 light_salmon=FFA07A orange_red=FF4500 dark_orange=FF8C00
orange=FFA500 gold=FFD700 dark_golden_rod=B8860B golden_rod=DAA520 pale_golden_rod=EEE8AA dark_khaki=BDB76B khaki=F0E68C yellow_green=9ACD32
dark_olive_green=556B2F olive_drab=6B8E23 lawn_green=7CFC00 green_yellow=ADFF2F dark_green=006400 forest_green=228B22 lime_green=32CD32
light_green=90EE90 pale_green=98FB98 dark_sea_green=8FBC8F medium_spring_green=00FA9A spring_green=00FF7F sea_green=2E8B57
medium_sea_green=3CB371 light_sea_green=20B2AA dark_slate_gray=2F4F4F dark_cyan=008B8B aqua=00FFFF light_cyan=E0FFFF dark_turquoise=00CED1
turquoise=40E0D0 medium_turquoise=48D1CC pale_turquoise=AFEEEE powder_blue=B0E0E6 cadet_blue=5F9EA0 steel_blue=4682B4 deep_sky_blue=00BFFF
dodger_blue=1E90FF light_blue=ADD8E6 sky_blue=87CEEB light_sky_blue=87CEFA midnight_blue=191970 dark_blue=00008B medium_blue=0000CD
royal_blue=4169E1 blue_violet=8A2BE2 indigo=4B0082 dark_slate_blue=483D8B slate_blue=6A5ACD medium_slate_blue=7B68EE medium_purple=9370DB
dark_magenta=8B008B dark_violet=9400D3 dark_orchid=9932CC medium_orchid=BA55D3 thistle=D8BFD8 plum=DDA0DD violet=EE82EE orchid=DA70D6
medium_violet_red=C71585 pale_violet_red=DB7093 deep_pink=FF1493 light_pink=FFB6C1 pink=FFC0CB antique_white=FAEBD7 beige=F5F5DC
bisque=FFE4C4 lemon_chiffon=FFFACD light_yellow=FFFFE0 peru=CD853F sandy_brown=F4A460 tan=D2B48C rosy_brown=BC8F8F moccasin=FFE4B5
navajo_white=FFDEAD peach_puff=FFDAB9 misty_rose=FFE4E1 lavender_blush=FFF0F5 papaya_whip=FFEFD5 slate_gray=708090 light_slate_gray=778899
light_steel_blue=B0C4DE lavender=E6E6FA dim_gray=696969 brown=800000 chart_reuse=7FFF00 medium_aqua_marine=66CDAA aqua_marine=7FFFD4
corn_flower_blue=6495ED corn_silk=FFF8DC light_golden_rod=FAFAD2 saddle_brown=8B4513 sienna=A0522D chocolate=D2691E burly_wood=DEB887
dark_gray=A9A9A9 amber=FFBF00`;
const COLORS = Object.fromEntries(PALETTE.split(/\s+/).filter(Boolean).map(p => p.split('=')));
const CURVE = `0 1 1 1 1 1 1 2 2 2 2 3 3 3 4 4 4 5 5 5 6 6 7 7 8 8 9 9 10 10 11 11 12 12 13 13 14 14 15 15 16 16 17 17 18 18 19 19 20 20 21 21 22
22 23 23 24 24 25 25 26 27 28 29 30 30 31 32 33 34 35 36 36 37 38 39 40 41 42 43 43 44 45 46 47 48 49 50 51 52 52 53 54 55 56 57 58 59 60 61
62 63 64 65 66 67 68 69 70 71 72 73 74 75 76 77 78 79 80 81 82 83 84 85 86 88 89 90 91 92 93 94 95 96 97 98 99 100 102 103 104 105 106 107
108 109 110 112 113 114 115 116 117 119 120 121 122 123 124 126 127 128 129 130 132 133 134 135 136 138 139 140 141 142 144 145 146 147 149
150 151 152 154 155 156 158 159 160 161 162 164 165 167 168 169 171 172 173 174 176 177 178 180 181 182 184 185 187 188 189 191 192 193 195
196 197 199 200 202 203 204 206 207 208 210 211 213 214 216 217 218 220 221 223 224 226 227 228 230 231 233 234 236 237 239 240 242 243 245
246 248 249 251 252 254 255`.split(/\s+/).map(Number);

const isint = s => /^-?\d+$/.test(s);
function splitLayers(s) { const out = []; let depth = 0, cur = '';
  for (const ch of s) { depth += (ch === '(') - (ch === ')'); if (ch === '/' && depth <= 0) { out.push(cur); cur = ''; depth = 0; } else cur += ch; }
  out.push(cur); return out.map(x => x.trim()).filter(Boolean); }

function parse(raw) {
  const d = { raw, trig: '', color: null, color2: null, blinkflag: 0, blink_ms: 0, bpw: 50, bl: 0, dur: 0, wait: 0, mind: 0, maxd: 0, ext: 0,
    fu: 0, fd: 0, layer: null, al: 0, at: 0, aw: 100, ah: 100, speed: 100, dir: null, afden: 0, afmin: 0, afmax: 0, affade: 0, shp: null,
    plasma: false, aps: 100, apd: 100, bitmap: false, abl: 0, abt: 0, abw: -1, abh: -1, abf: 0, aac: 0, aaf_ms: 30, aad: 'F', aas: 1, aab: 'L',
    invert: false, inten: null, err: [], fixed_on: false, vars: [] };
  let s = raw.trim();
  if (s.startsWith('(')) { d.err.push('conditions are not simulated'); return d; }
  const m = s.match(/^\S+(\s*\|\s*\S+)*/); const trig = m[0].replace(/\s+/g, '').toUpperCase(); s = s.slice(m[0].length).trim(); d.trig = trig;
  if (trig === 'ON' || trig === '1') d.fixed_on = true;
  else if (trig === 'B' || trig === 'BLINK') { d.fixed_on = true; d.blinkflag = -1; d.blink_ms = 1000; }
  else if (trig === 'OFF' || trig === '0') d.err.push('off');
  let ints = 0;
  for (const p of s.split(/\s+/).filter(Boolean)) {
    const u = p.toUpperCase(), n2 = u.slice(2), n3 = u.slice(3);
    if (u === 'BLINK') { d.blinkflag = -1; d.blink_ms = 1000; }
    else if (u === 'INVERT') d.invert = true;
    else if (u === 'NOBOOL') {}
    else if (u.startsWith('APS') && isint(n3)) { d.aps = +n3; d.plasma = true; }
    else if (u.startsWith('APD') && isint(n3)) { d.apd = +n3; d.plasma = true; }
    else if (u.startsWith('APC') && u.length > 3) { d.color2 = n3.toLowerCase(); d.plasma = true; }
    else if (u.startsWith('SHP') && u.length > 3) d.shp = n3.toLowerCase();
    else if (['ABT', 'ABL', 'ABW', 'ABH', 'ABF'].includes(u.slice(0, 3)) && isint(n3)) { d[u.slice(0, 3).toLowerCase()] = +n3; d.bitmap = true; }
    else if (u.startsWith('AAS') && isint(n3)) { d.aas = +n3; d.bitmap = true; }
    else if (u.startsWith('AAC') && isint(n3)) { d.aac = +n3; d.bitmap = true; }
    else if (u.startsWith('AAF') && isint(n3)) { d.aaf_ms = Math.floor(1000 / Math.max(10, +n3)); d.bitmap = true; }
    else if (u.length === 4 && u.startsWith('AAD') && 'FRD'.includes(u[3])) { d.aad = u[3]; d.bitmap = true; }
    else if (u.length === 4 && u.startsWith('AAB') && 'OLC'.includes(u[3])) { d.aab = u[3]; d.bitmap = true; }
    else if (['AFDEN', 'AFMIN', 'AFMAX'].includes(u.slice(0, 5)) && isint(u.slice(5))) d[u.slice(0, 5).toLowerCase()] = +u.slice(5);
    else if (u.startsWith('AFFADE') && isint(u.slice(6))) d.affade = +u.slice(6);
    else if (['AT', 'AL', 'AW', 'AH'].includes(u.slice(0, 2)) && isint(n2)) d[u.slice(0, 2).toLowerCase()] = Math.max(0, Math.min(100, +n2));
    else if (u.startsWith('AA') && isint(n2)) {}
    else if (u.startsWith('ASA') && isint(n3)) {}
    else if (u.startsWith('AS') && isint(n2)) d.speed = Math.max(1, Math.min(10000, +n2));
    else if (u.startsWith('ASS') && isint(n3)) d.speed = Math.max(1, Math.min(10000, +n3));
    else if (u.length > 5 && u.startsWith('ASS') && u.endsWith('MS') && isint(u.slice(3, -2))) d.speed = Math.max(10, Math.min(100000, Math.floor(100000 / Math.max(1, +u.slice(3, -2)))));
    else if (u.length === 3 && u.startsWith('AD') && 'LRUD'.includes(u[2])) d.dir = u[2];
    else if (u.length === 4 && u.startsWith('ASD') && 'LRUD'.includes(u[3])) d.dir = u[3];
    else if (u.startsWith('MAX') && isint(n3)) d.maxd = +n3;
    else if (u.startsWith('BNP')) {}
    else if (u.startsWith('BPW') && isint(n3)) d.bpw = Math.max(1, Math.min(99, +n3));
    else if (u.startsWith('BL#') && /^[0-9A-F]+$/.test(n3)) d.bl = Math.min(255, parseInt(n3, 16));
    else if (u[0] === 'E' && isint(u.slice(1))) d.ext = +u.slice(1);
    else if (u.startsWith('I#') && /^[0-9A-F]+$/.test(n2)) d.inten = Math.min(255, parseInt(n2, 16));
    else if (u[0] === 'I' && isint(u.slice(1))) d.inten = Math.floor(Math.min(48, +u.slice(1)) * 5.3125);
    else if (u[0] === 'L' && isint(u.slice(1))) d.layer = +u.slice(1);
    else if (u[0] === 'W' && isint(u.slice(1))) d.wait = +u.slice(1);
    else if (u[0] === 'M' && isint(u.slice(1))) d.mind = +u.slice(1);
    else if (u[0] === 'F' && isint(u.slice(1))) d.fu = d.fd = +u.slice(1);
    else if (u.startsWith('FU') && isint(n2)) d.fu = +n2;
    else if (u.startsWith('FD') && isint(n2)) d.fd = +n2;
    else if (isint(u)) {
      if (ints === 0) { if (d.blinkflag === -1) { d.blink_ms = Math.max(1, +u); d.dur = 0; } else d.dur = Math.max(1, +u); }
      else if (ints === 1 && d.blinkflag !== -1) { const cnt = Math.max(1, +u); d.blinkflag = cnt; if (d.dur > 0) { d.blink_ms = Math.max(1, Math.floor(d.dur / cnt)); d.dur = 0; } }
      else if (ints > 1) d.err.push(`more than 2 bare numbers (${p})`);
      ints++;
    }
    else if (/^@\w+@$/.test(p)) d.vars.push(p);
    else if (u.startsWith('#')) { if (/^#[0-9A-F]{6,8}$/.test(u)) d.color = u; else d.err.push(`bad hex colour ${p}`); }
    else if (u.length > 2 && /^[A-Z_]+$/.test(u)) d.color = u.toLowerCase();
    else d.err.push(`unparseable token ${p}`);
  }
  return d;
}
function kind(d) { if (d.vars.length) return 'variable'; if (d.shp) return 'shape'; if (d.bitmap) return 'bitmap'; if (d.plasma) return 'plasma';
  if (d.color === null) return 'none'; if (d.dir) return 'shift'; if (d.afden > 0) return 'flicker'; return 'color'; }

// ---- triggers: held (On/Off) or pulsed (Pulse = on for 60 ms, as the dofx previews fire them)
class Triggers {
  constructor() { this.t = new Map(); }
  get(n) { let x = this.t.get(n); if (!x) this.t.set(n, x = { held: false, until: -1 }); return x; }
  set(n, v, tick) { const x = this.get(n); if (v === 2) x.until = Math.max(x.until, tick + 6); else x.held = v === 1; }
  on(n, tick) { const x = this.t.get(n); return !!x && (x.held || tick < x.until); }
}

// ---- one layer with its streaming wrapper chain (FullRange > Invert > Delay > Extend > Min > Max > Duration > Blink > Fade)
const RING = 4096;
class Layer {
  constructor(d, idx) {
    this.d = d; this.idx = idx; this.order = d.layer ?? idx; this.kind = kind(d); this.trigs = d.trig.split('|');
    this.delay = new Uint8Array(Math.max(1, Math.floor(d.wait / DT)));
    this.last = -1e9; this.prev = { mind: 0, maxd: 0, dur: 0, blink: 0, out: 0 }; this.start = { mind: null, maxd: null, dur: null, blink: null };
    this.fade = { cur: 0, tgt: 0, step: 0 }; this.ring = new Uint8Array(RING); this.onTick = 0; this.value = 0; this.state = null;
    const blinking = d.blinkflag !== 0;
    this.blinking = blinking; this.durTicks = Math.floor((d.dur || (d.blinkflag > 0 ? Math.floor((d.blinkflag * 2 - 1) * d.blink_ms / 2) + 1 : 0)) / DT);
    if (blinking) { this.bOn = Math.max(1, Math.floor(Math.floor(d.blink_ms * d.bpw / 100) / DT)); this.bOff = Math.max(1, Math.floor(Math.floor(d.blink_ms * (100 - d.bpw) / 100) / DT)); }
  }
  step(i, trg) {
    const d = this.d; let v = (d.fixed_on || this.trigs.some(t => trg.on(t, i))) ? 255 : 0;
    if (d.invert) v = 255 - v;
    if (d.wait) { const k = i % this.delay.length; const o = this.delay[k]; this.delay[k] = v; v = o; }
    if (d.ext) { if (v) this.last = i; v = (v || i - this.last <= Math.floor(d.ext / DT)) ? 255 : 0; }
    if (d.mind) { if (v && !this.prev.mind) this.start.mind = i; const inV = v; v = (v || (this.start.mind !== null && i - this.start.mind < Math.floor(d.mind / DT))) ? 255 : 0; this.prev.mind = inV; }
    if (d.maxd) { if (v && !this.prev.maxd) this.start.maxd = i; const inV = v; v = (v && i - this.start.maxd < Math.floor(d.maxd / DT)) ? 255 : 0; this.prev.maxd = inV; }
    if (this.durTicks) { if (v && !this.prev.dur) this.start.dur = i; const inV = v; v = (this.start.dur !== null && i - this.start.dur < this.durTicks) ? 255 : 0; this.prev.dur = inV; }
    if (this.blinking) { if (v && !this.prev.blink) this.start.blink = i; const inV = v; v = v ? ((i - this.start.blink) % (this.bOn + this.bOff) < this.bOn ? 255 : d.bl) : 0; this.prev.blink = inV; }
    if (d.fu || d.fd) { const f = this.fade;
      if (v !== f.tgt) { f.tgt = v; const du = f.cur < f.tgt ? d.fu : d.fd; const steps = du > 0 ? Math.floor(du / 30) : 0; f.step = steps ? (f.tgt - f.cur) / steps : (f.tgt - f.cur); }
      if (i % 3 === 0 && f.cur !== f.tgt) { f.cur += f.step; if ((f.step > 0 && f.cur > f.tgt) || (f.step < 0 && f.cur < f.tgt)) f.cur = f.tgt; }
      v = Math.trunc(f.cur); }
    if (v && !this.prev.out) this.onTick = i;
    this.prev.out = v; this.ring[i % RING] = v; this.value = v;
  }
  at(i, now) { return i < 0 || now - i >= RING ? 0 : this.ring[i % RING]; }
}

function colorRgb(name, colors) {
  if (!name) return null;
  if (name.startsWith('#')) { const h = name.slice(1); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255]; }
  const h = colors[name.toLowerCase()] || COLORS[name.toLowerCase()];
  return h ? [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 255] : null;
}

// ---- shapes atlas (DirectOutputShapes.xml/png) and the table GIF
class Assets {
  constructor() { this.shapes = {}; this.atlas = null; this.gif = null; this.cache = new Map(); }
  async load(cfg) {
    if (cfg.hasShapes) try {
      const xml = new DOMParser().parseFromString(await (await fetch('/shapes.xml')).text(), 'text/xml');
      for (const el of xml.querySelectorAll('Shape, ShapeAnimated')) { const g = {}; for (const c of el.children) g[c.tagName.toLowerCase()] = c.textContent.trim(); if (g.name) this.shapes[g.name.toLowerCase()] = g; }
      this.atlas = await imageData('/shapes.png');
    } catch (e) { console.warn('shapes', e); }
    if (cfg.hasGif && 'ImageDecoder' in window) try {
      const dec = new ImageDecoder({ data: await (await fetch('/table.gif')).arrayBuffer(), type: 'image/gif' }); await dec.tracks.ready;
      const n = dec.tracks.selectedTrack.frameCount; this.gif = [];
      for (let k = 0; k < n; k++) { const { image } = await dec.decode({ frameIndex: k }); const c = new OffscreenCanvas(image.displayWidth, image.displayHeight); const x = c.getContext('2d'); x.drawImage(image, 0, 0); this.gif.push(x.getImageData(0, 0, c.width, c.height)); image.close(); }
    } catch (e) { console.warn('gif', e); }
  }
  // area-average (box) resize of an atlas/GIF crop to aw x ah, as DOF's BlendPixels / PIL BOX
  resize(src, bl, bt, bw, bh, aw, ah) {
    const out = new Float32Array(aw * ah * 4), sx = bw / aw, sy = bh / ah;
    for (let Y = 0; Y < ah; Y++) for (let X = 0; X < aw; X++) {
      const x0 = X * sx, x1 = x0 + sx, y0 = Y * sy, y1 = y0 + sy; let r = 0, g = 0, b = 0, a = 0, wsum = 0;
      for (let yy = Math.floor(y0); yy < Math.ceil(y1); yy++) { const wy = Math.min(y1, yy + 1) - Math.max(y0, yy);
        for (let xx = Math.floor(x0); xx < Math.ceil(x1); xx++) { const wx = Math.min(x1, xx + 1) - Math.max(x0, xx), w = wx * wy;
          const px = bl + xx, py = bt + yy; if (px < 0 || py < 0 || px >= src.width || py >= src.height) continue;
          const o = (py * src.width + px) * 4; r += src.data[o] * w; g += src.data[o + 1] * w; b += src.data[o + 2] * w; a += src.data[o + 3] * w; wsum += w; } }
      const o = (Y * aw + X) * 4; if (wsum) { out[o] = r / wsum; out[o + 1] = g / wsum; out[o + 2] = b / wsum; out[o + 3] = a / wsum; } }
    return out;
  }
  shape(name, aw, ah, ms) {
    const g = this.shapes[name]; if (!g || !this.atlas) return null;
    let bl = +(g.bitmapleft || 0), bt = +(g.bitmaptop || 0); const bw = +(g.bitmapwidth || 8), bh = +(g.bitmapheight || 8);
    const cnt = +(g.animationframecount || g.animationstepcount || 1), fd = +(g.animationframedurationms || 30) || 30;
    const step = +(g.animationstepsize || bw) || bw, dr = (g.animationstepdirection || 'R')[0].toUpperCase();
    const f = cnt > 1 ? Math.floor(ms / fd) % cnt : 0; if (dr === 'D') bt += f * step; else bl += f * step;
    const key = `${name}|${f}|${aw}|${ah}`; let r = this.cache.get(key);
    if (!r) { r = this.resize(this.atlas, bl, bt, bw, bh, aw, ah); this.cache.set(key, r); }
    return r;
  }
}
async function imageData(url) { const img = new Image(); img.src = url; await img.decode(); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height); }

// ---- one toy (matrix, strip or solenoid output): its layers and its current picture
class Toy {
  constructor(def, colors, assets) {
    Object.assign(this, def); this.colors = colors; this.assets = assets; this.layers = []; this.problems = [];
    splitLayers(def.src || '').forEach((raw, k) => { const d = parse(raw); if (d.err.length || d.vars.length) { if (!d.err.includes('off')) this.problems.push(raw + ': ' + (d.err.join('; ') || 'variable')); return; } this.layers.push(new Layer(d, k + 1)); });
    this.layers.sort((a, b) => a.order - b.order || a.idx - b.idx);
    this.matrix = !!def.w; if (this.matrix) this.img = new Float32Array(def.w * def.h * 3);
    this.triggers = [...new Set(this.layers.flatMap(l => l.d.fixed_on ? [] : l.trigs))];
  }
  step(i, trg) { for (const l of this.layers) l.step(i, trg); }
  level() { return this.layers.reduce((m, l) => Math.max(m, l.value), 0); } // solenoids
  area(d) { const W = this.w, H = this.h;
    return [Math.min(W - 1, Math.floor(W / 100 * d.al)), Math.min(H - 1, Math.floor(H / 100 * d.at)),
      Math.min(W - 1, Math.floor(W / 100 * Math.min(100, d.al + d.aw))), Math.min(H - 1, Math.floor(H / 100 * Math.min(100, d.at + d.ah)))]; }
  render(fi) {
    const W = this.w, H = this.h, img = this.img; img.fill(0);
    const put = (x, y, c, a) => { if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return; const o = (y * W + x) * 3; for (let q = 0; q < 3; q++) img[o + q] = img[o + q] * (1 - a) + c[q] * a; };
    for (const L of this.layers) {
      const d = L.d, v = L.ring[fi % RING], [l, t, r, b] = this.area(d), aw = r - l + 1, ah = b - t + 1;
      const col = colorRgb(d.color, this.colors) || [255, 255, 255, 255];
      if (L.kind === 'color') { if (!v) continue; const a = v / 255 * col[3] / 255; for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) put(x, y, col, a); }
      else if (L.kind === 'shift') {
        const N = 'LR'.includes(d.dir) ? aw : ah, sp = N * d.speed / 100 / 1000;
        for (let e = 0; e < N; e++) { const ti = sp > 0 ? fi - Math.floor(e / sp / DT) : -1; const val = L.at(ti, fi); if (!val) continue; const a = val / 255 * col[3] / 255;
          if (d.dir === 'R') for (let y = t; y <= b; y++) put(l + e, y, col, a);
          else if (d.dir === 'L') for (let y = t; y <= b; y++) put(r - e, y, col, a);
          else if (d.dir === 'D') for (let x = l; x <= r; x++) put(x, t + e, col, a);
          else for (let x = l; x <= r; x++) put(x, b - e, col, a); } }
      else if (L.kind === 'flicker') {
        const st = L.state || (L.state = []); const now = fi * DT; for (let k = st.length - 1; k >= 0; k--) if (st[k][2] <= now) st.splice(k, 1);
        if (v) { const cells = aw * ah, want = Math.max(1, Math.floor(cells * Math.min(99, d.afden) / 100)), mn = d.afmin || 60, mx = Math.max(mn, d.afmax || 150);
          while (st.length < want) { const c = Math.floor(Math.random() * cells); st.push([l + c % aw, t + Math.floor(c / aw), now + mn + Math.floor(Math.random() * (mx - mn + 1)), now]); }
          for (const [x, y, end, beg] of st) { let a = 1; if (d.affade) a = Math.min(1, (now - beg) / d.affade, (end - now) / d.affade); put(x, y, col, Math.max(0, a) * v / 255); } } }
      else if (L.kind === 'plasma') {
        if (!v) { L.state = 0; continue; }
        const tm = (L.state || 0) + d.aps / 2000; L.state = tm;
        const black = d.color2 === '#000000'; const c2 = black ? [0, 0, 0, 0] : (colorRgb(d.color2, this.colors) || [0, 255, 0, 255]); const c1 = colorRgb(d.color, this.colors) || [255, 0, 0, 255];
        const S = 1 / Math.max(aw, ah), den = Math.floor(d.apd / 28), den2 = Math.floor(d.apd / 56);
        for (let X = 0; X < aw; X++) { const xx = S * X, w1 = Math.sin(xx * Math.PI * den + tm), w2 = xx * Math.sin(tm / 2.567);
          for (let Y = 0; Y < ah; Y++) { const yy = S * Y; let V = w1 + Math.sin(Math.PI * den * (w2 + yy * Math.cos(tm)) + tm);
            const cx = xx + .5 * Math.sin(tm / 1.1767), cy = yy + .5 * Math.cos(tm / 1.833371);
            V += Math.sin(Math.sqrt((Math.PI * den2) ** 2 * (cx * cx + cy * cy) + 1) + tm); V = Math.max(0, Math.min(1, (V + 3) / 6));
            const bv = (Math.sin(V * Math.PI * 2 + tm) + 1) / 2; const c = [0, 1, 2].map(q => Math.trunc(bv * c1[q] + (1 - bv) * c2[q]));
            put(l + X, t + Y, c, (bv * c1[3] + (1 - bv) * c2[3]) / 255 * V * v / 255); } } }
      else if (L.kind === 'shape' && v) {
        const m = this.assets.shape(d.shp, aw, ah, (fi - L.onTick) * DT);
        if (!m) { for (let X = 0; X < aw; X++) { put(l + X, t, [255, 255, 255], .6); put(l + X, b, [255, 255, 255], .6); } for (let Y = 0; Y < ah; Y++) { put(l, t + Y, [255, 255, 255], .6); put(r, t + Y, [255, 255, 255], .6); } continue; }
        for (let Y = 0; Y < ah; Y++) for (let X = 0; X < aw; X++) { const o = (Y * aw + X) * 4;
          if (d.color) { const lum = (m[o] + m[o + 1] + m[o + 2]) / 765; if (lum > 0.004) put(l + X, t + Y, col, lum * v / 255); }
          else put(l + X, t + Y, [m[o], m[o + 1], m[o + 2]], m[o + 3] / 255 * v / 255); } }
      else if (L.kind === 'bitmap' && v && this.assets.gif) {
        const frames = this.assets.gif, ms = (fi - L.onTick) * DT; let f = d.abf, bl = d.abl, bt = d.abt;
        if (d.aac > 1) { let s = Math.floor(ms / d.aaf_ms); s = d.aab === 'O' ? Math.min(s, d.aac - 1) : s % d.aac; if (d.aad === 'F') f += s * d.aas; else if (d.aad === 'R') bl += s * d.aas; else bt += s * d.aas; }
        const im = frames[Math.min(f, frames.length - 1)], w = d.abw > 0 ? d.abw : im.width - bl, h = d.abh > 0 ? d.abh : im.height - bt;
        const px = this.assets.resize(im, bl, bt, w, h, aw, ah);
        for (let Y = 0; Y < ah; Y++) for (let X = 0; X < aw; X++) { const o = (Y * aw + X) * 4; if (Math.max(px[o], px[o + 1], px[o + 2]) > 8) put(l + X, t + Y, [px[o], px[o + 1], px[o + 2]], v / 255); } }
    }
    return img;
  }
}
const hwOut = (v, b) => Math.trunc(CURVE[Math.max(0, Math.min(255, Math.trunc(v)))] * (b / 100) ** 2.2);
window.DOFEngine = { Triggers, Toy, Assets, DT, hwOut, CURVE, parse, splitLayers };
})();
