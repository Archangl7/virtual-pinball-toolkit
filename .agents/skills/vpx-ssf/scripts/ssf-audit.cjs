#!/usr/bin/env node
// SSF audit for an extracted VPX table (script.vbs + sounds.json).
// Usage: node ssf-audit.cjs <extracted table dir>
// Lists every PlaySound call without a front/rear fade argument (9th) or with a literal pan/fade, and the sounds by
// output target. Mechanical sounds should go through Fleep's AudioPan/AudioFade; game sounds (callouts, music,
// feedback beeps) should be output_target "backglass". Exit code 1 when a call has no fade.
const fs = require('fs'); const path = require('path');
const dir = process.argv[2]; if (!dir) { console.error('usage: ssf-audit.cjs <extracted dir>'); process.exit(2); }
const script = fs.readFileSync(path.join(dir, 'script.vbs'), 'latin1').split(/\r?\n/);
const sounds = JSON.parse(fs.readFileSync(path.join(dir, 'sounds.json'), 'utf8'));
function args(s) { // split top-level commas
  const out = []; let depth = 0, cur = '', q = false;
  for (const ch of s) {
    if (ch === '"') q = !q;
    if (!q && ch === '(') depth++; if (!q && ch === ')') depth--;
    if (!q && depth === 0 && ch === ',') { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim()); return out;
}
let noFade = 0; const findings = [];
script.forEach((line, i) => {
  const code = line.replace(/'.*$/, ''); const m = code.match(/\bPlaySound\b\s*(.*)$/i);
  if (!m || /Sub |Function /i.test(code)) return;
  const a = args(m[1]);
  const name = a[0]; const pan = a[3]; const fade = a[8];
  const target = (sounds.find((s) => name && s.name === name.replace(/[()"]/g, '')) || {}).output_target;
  if (fade === undefined && target !== 'backglass') { noFade++; findings.push(`${i + 1}: no fade  ${name} pan=${pan ?? '-'}${target ? ' [' + target + ']' : ''}`); }
  else if (!/Audio(Fade|Pan)/.test(fade + pan) && target !== 'backglass') findings.push(`${i + 1}: literal  ${name} pan=${pan} fade=${fade}${target ? ' [' + target + ']' : ''}`);
});
const byTarget = {}; for (const s of sounds) (byTarget[s.output_target] ||= []).push(s.name);
console.log(findings.join('\n') || 'All PlaySound calls pass a fade.');
for (const [k, v] of Object.entries(byTarget)) console.log(`${k}: ${v.length} sounds${k === 'backglass' ? ' (' + v.join(', ') + ')' : ''}`);
console.log(noFade ? `FAIL ${noFade} PlaySound call(s) without a front/rear fade` : 'PASS every PlaySound call has a front/rear fade');
process.exit(noFade ? 1 : 0);
