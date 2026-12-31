'use strict';
// Finds TableMaker names (TM..., tm...) a script uses but never defines. VBScript only notices at run time ("Variable is
// undefined"), and then only on tables that lack the module defining it: on 2026-12-27 TMPlayerIdx, written by lib/lock.cjs
// alone, stopped every table without a lock.
function undefinedNames(script, itemNames = []) {
  const known = new Set(itemNames.map((n) => n.toLowerCase())), used = new Map();
  script.split(/\r?\n/).forEach((raw, i) => {
    const l = raw.replace(/"(?:[^"]|"")*"/g, '""').replace(/'.*$/, '');
    for (const m of l.matchAll(/\b(?:Sub|Function|Class|Property\s+(?:Get|Let|Set))\s+(\w+)\s*(?:\(([^)]*)\))?/gi)) {
      known.add(m[1].toLowerCase());
      for (const p of (m[2] || '').split(',')) known.add(p.replace(/\b(ByVal|ByRef)\b|[()\s]/gi, '').toLowerCase());
    }
    for (const m of l.matchAll(/\b(?:Dim|ReDim(?:\s+Preserve)?|Public|Private|Const)\s+([^:]*)/gi)) {
      for (const p of m[1].replace(/\([^)]*\)/g, '').split(',')) known.add(p.trim().split(/[\s=]/)[0].toLowerCase());
    }
    for (const m of l.matchAll(/(?<![.\w])tm\w+/gi)) if (!used.has(m[0].toLowerCase())) used.set(m[0].toLowerCase(), { name: m[0], line: i + 1, text: raw.trim() });
  });
  return [...used].filter(([k]) => !known.has(k) && !known.has(k.replace(/_\w+$/, ''))).map(([, v]) => v);
}
module.exports = { undefinedNames };
