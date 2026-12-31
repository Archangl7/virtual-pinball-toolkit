#!/usr/bin/env node
'use strict';
// The computer player's aim book (lib/cpu.cjs, cpu.aim), learned from roll-aim practice (qa/aim-sweep.ps1).
// Usage (repo root): node TableMaker/tools/aimbook.cjs <out.json> up=<run folder> down=<run folder> [...more]
// Reads "AIM <flipper> at N along, speed V -> Switch Switch | ..." lines. up/down is the state of the lifting ramps in that run: a crash
// lane counts from the up runs only and a ramp from the down runs only (each is impossible in the other), everything else from both.
// For each practised rolling speed it writes, every 2 units along the bat, how often each switch was reached: nearby flips count
// with a weight that fades over WIDTH units, so a wide shot scores higher than one lucky flip.
// Speeds are compared as the speed the ball has (or would have) 90 along the bat, because a ball gains speed as it rolls (V2 = V*V + ROLL*(90 - along)):
// lib/cpu.cjs does the same sum. Practised speeds that lie close together make one group.
// "Drain" is the chance that the ball comes back down the gap between the flippers, from where practice saw it return ("back (x,y) v vx,vy"):
// 14 real hits on the centre crash target lost 9 balls that way (2026-12-23), so a shot's worth has to count it.
const fs = require('node:fs');
const path = require('node:path');
const WIDTH = 5, STEP = 2, MIN = 0.08, ROLL = 0.07, GAPSPLIT = 0.45;
const FALL = 0.085, TIPY = 1725, GAP = [385, 400, 452, 467];   // gemcavern2's flippers: lost for sure between the middle two, never outside the outer two
const drainChance = (x, y, vx, vy) => { const t = (-vy + Math.sqrt(vy * vy + 2 * FALL * Math.max(0, TIPY - y))) / FALL, at = x + vx * t;
  return at <= GAP[0] || at >= GAP[3] ? 0 : at < GAP[1] ? (at - GAP[0]) / (GAP[1] - GAP[0]) : at > GAP[2] ? (GAP[3] - at) / (GAP[3] - GAP[2]) : 1; };
const [out, ...srcs] = process.argv.slice(2);
if (!out || !srcs.length) { console.error('usage: node TableMaker/tools/aimbook.cjs <out.json> up=<run> down=<run> ...'); process.exit(2); }
const only = { CrashLeft: 'up', CrashCentre: 'up', AmberTop: 'down', AmberMade: 'down', CaveScoop: 'down' };
const re = /^AIM (\w+) at (-?[\d.]+) along, speed ([\d.]+) -> (.*?) \|/;
const rows = {};
for (const a of srcs) {
  const [lift, dir] = a.split('=');
  for (const line of fs.readFileSync(path.join(dir, 'ramp-test.txt'), 'utf8').split(/\r?\n/)) {
    const m = re.exec(line);
    const bk = /back \((-?\d+),(-?\d+)\) v (-?[\d.]+),(-?[\d.]+)/.exec(line);
    if (m) (rows[m[1]] ||= []).push({ lift, al: +m[2], v: Math.sqrt(Math.max(0.1, m[3] * m[3] + ROLL * (90 - m[2]))), drain: bk ? drainChance(+bk[1], +bk[2], +bk[3], +bk[4]) : null, hits: m[4] === 'nothing listed' ? [] : m[4].split(' ') });
  }
}
const book = { made: new Date().toISOString().slice(0, 10), from: srcs.map((s) => s.replace(/=.*[\\/]/, '=')) };
for (const [f, all] of Object.entries(rows)) {
  const sorted = [...all].sort((a, b) => a.v - b.v), groups = [];
  sorted.forEach((r, i) => { if (!i || r.v - sorted[i - 1].v > GAPSPLIT) groups.push([]); groups[groups.length - 1].push(r); });
  const res = [];
  for (const g of groups.filter((g) => g.length > 5)) {
    const sp = Math.round((g.reduce((s, r) => s + r.v, 0) / g.length) * 10) / 10;
    const sw = [...new Set(g.flatMap((r) => r.hits))], lo = Math.min(...g.map((r) => r.al)), hi = Math.max(...g.map((r) => r.al));
    const best = {};
    for (let al = Math.ceil(lo); al <= hi; al += STEP) {
      const p = {};
      for (const s of sw) {
        let w = 0, h = 0;
        for (const r of g) if (!only[s] || only[s] === r.lift) { const k = Math.max(0, 1 - Math.abs(r.al - al) / WIDTH); w += k; if (r.hits.includes(s)) h += k; }
        if (w > 0 && h / w >= MIN) { p[s] = Math.round((h / w) * 100) / 100; if (!best[s] || p[s] > best[s][0]) best[s] = [p[s], al]; }
      }
      { let w = 0, h = 0; for (const r of g) if (r.drain !== null) { const k = Math.max(0, 1 - Math.abs(r.al - al) / WIDTH); w += k; h += k * r.drain; } if (w > 0 && h / w >= MIN) p.Drain = Math.round((h / w) * 100) / 100; }
      res.push([sp, al, p]);
    }
    console.log(`${f} speed ${sp} (${g.length} flips): ` + Object.entries(best).sort((a, b) => b[1][0] - a[1][0]).map(([s, [c, al]]) => `${s} ${Math.round(c * 100)}% at ${al}`).join(', '));
  }
  book[f] = res;
}
// which targets send the ball down the gap? (all practised hits on each, wherever they were shot from)
{ const by = {}; for (const r of Object.values(rows).flat()) if (r.drain !== null) for (const h of r.hits) if (!only[h] || only[h] === r.lift) { const e = (by[h] ||= [0, 0]); e[0]++; e[1] += r.drain; }
  console.log('ball lost down the middle after: ' + Object.entries(by).filter(([, e]) => e[0] >= 4).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).map(([h, e]) => `${h} ${Math.round((100 * e[1]) / e[0])}% of ${e[0]}`).join(', ')); }
fs.writeFileSync(out, JSON.stringify(book).replace(/\],\[/g, '],\n['));
