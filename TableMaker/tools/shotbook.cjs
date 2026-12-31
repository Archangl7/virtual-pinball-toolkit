#!/usr/bin/env node
'use strict';
// The computer player's shot book (lib/cpu.cjs), learned from QA shot sweeps.
// Usage (repo root): node TableMaker/tools/shotbook.cjs <out.json> <run folder or ramp-test.txt> [...more]
// Reads every "SHOT <flipper> flip at N ms, ball (x,y) v(vx,vy) -> Switch Switch | ..." line (harness.vbs logs the ball's place and
// speed at the moment of the flip) and writes { "<flipper>": [[x, y, vx, vy, "what it reached"], ...] }, all runs together.
// Lines from sweeps before 2026-12-23 have no speed and are skipped. Rerun the sweeps after walls move: the book is per table.
const fs = require('node:fs');
const path = require('node:path');
const [out, ...srcs] = process.argv.slice(2);
if (!out || !srcs.length) { console.error('usage: node TableMaker/tools/shotbook.cjs <out.json> <run folder|ramp-test.txt> ...'); process.exit(2); }
const book = {}, re = /^SHOT (\w+) flip at \d+ ms, ball \((-?[\d.]+),(-?[\d.]+)\) v\((-?[\d.]+),(-?[\d.]+)\) -> (.*?) \|/;
let n = 0, skipped = 0;
for (const s of srcs) {
  const f = fs.statSync(s).isDirectory() ? path.join(s, 'ramp-test.txt') : s;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    if (!line.startsWith('SHOT ')) continue;
    const m = re.exec(line);
    if (!m) { if (/ flip at /.test(line)) skipped++; continue; }
    const hits = m[6] === 'nothing listed' ? '' : m[6].trim();
    (book[m[1]] ||= []).push([+m[2], +m[3], +m[4], +m[5], hits]);
    n++;
  }
}
fs.writeFileSync(out, JSON.stringify({ made: new Date().toISOString().slice(0, 10), from: srcs.map((s) => path.basename(s)), ...book }, null, 0).replace(/\],\[/g, '],\n['));
console.log(`${n} shots -> ${out} (${Object.entries(book).map(([k, v]) => `${k} ${v.length}`).join(', ')})${skipped ? `; ${skipped} older lines without speed skipped` : ''}`);
