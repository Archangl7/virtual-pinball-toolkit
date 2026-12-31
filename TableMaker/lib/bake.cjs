// Uses the results of tools/bake-models.py: layout.bake names the marks.json it wrote. A bake fits only the mesh it was made on, so a changed mesh stops the build.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
module.exports = function applyBake(layout, root) {
  if (!layout.bake || process.env.BAKE === '0') return [];
  const at = (p) => path.resolve(root, p), marks = JSON.parse(fs.readFileSync(at(layout.bake), 'utf8')).models, done = [];
  for (const [name, b] of Object.entries(marks)) {
    const m = (layout.models || []).find((q) => q.name === name);
    if (!m) throw new Error(`The bake has a model "${name}" that is not in the layout (${layout.bake}).`);
    const now = crypto.createHash('sha256').update(fs.readFileSync(at(m.file), 'latin1').replace(/\r\n/g, '\n'), 'latin1').digest('hex').slice(0, 16);
    if (now !== b.mesh) throw new Error(`${m.file} changed since it was baked, so the baked light no longer fits. To fix it: run tools/bake.ps1 again (or build with BAKE=0 to go without).`);
    m.texture = b.texture; done.push(name);
  }
  return done;
};
