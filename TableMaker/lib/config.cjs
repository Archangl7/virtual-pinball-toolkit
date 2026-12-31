'use strict';
// Where this PC keeps VPX, DirectOutput and Python. Everything that needs one of those paths asks here.
// Optional file <root>/pinball-config.json overrides the defaults, for example:
//   { "vpxDir": "D:/Games/VisualPinball", "vpxExe": "VPinballX64.exe", "dofConfig": "D:/DirectOutput/Config", "python": "C:/Python312/python.exe" }
// The PowerShell tools read the same file through tools/config.ps1.
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..', '..');
const file = path.join(ROOT, 'pinball-config.json');
const own = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) : {};
const vpxDir = path.resolve(own.vpxDir || 'C:/vPinball/VisualPinball');
const blenderPy = path.join(ROOT, 'tools', 'blender-4.2.23-windows-x64', '4.2', 'python', 'bin', 'python.exe');
module.exports = {
  ROOT,
  vpxDir,
  vpxExe: path.resolve(vpxDir, own.vpxExe || 'VPinballX.exe'),
  scriptsDir: path.join(vpxDir, 'Scripts'),
  dmdIni: path.join(vpxDir, 'VPinMAME', 'DmdDevice.ini'),
  dofConfig: path.resolve(own.dofConfig || 'C:/DirectOutput/Config'),
  python: own.python || (fs.existsSync(blenderPy) ? blenderPy : 'python'), // needs Pillow and numpy
  vpxtool: path.join(ROOT, 'tools', 'vpxtool', 'vpxtool.exe'),
};
