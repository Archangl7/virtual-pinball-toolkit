'use strict';
// Geometry check of a layout without building or running anything (the same check generate.cjs runs first).
// Usage: node TableMaker/tools/geocheck.cjs <layout.json> [more layouts...]   exit 1 if any layout has errors.
const fs = require('node:fs');
const B = require('../lib/build.cjs');
const { geocheck } = require('../lib/geocheck.cjs');
let bad = 0;
for (const f of process.argv.slice(2)) {
  const L = B.expandLayout(JSON.parse(fs.readFileSync(f, 'utf8')));
  const r = geocheck(B.allItems(L), ((L) => ({ width: L.table.width ?? 952, height: L.table.height, drain: { x: L.drain.x, y: L.drain.y, radius: L.drain.radius ?? 54 }, plunger: { x: L.shooter.plunger.x, y: L.shooter.plunger.y }, flipperY: Math.max(...L.flippers.map((c) => c.y)) }))(L));
  console.log(`${f}: ${r.errors.length} error(s), ${r.warnings.length} warning(s)`);
  for (const e of r.errors) console.log(`  ERROR ${e}`);
  for (const w of r.warnings) console.log(`  warn  ${w}`);
  if (r.errors.length) bad++;
}
process.exit(bad ? 1 : 0);
