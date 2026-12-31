'use strict';
// JSON writer for layouts: pretty, but short arrays of numbers (points, [x, y] pairs) stay on one line.
function stringify(value, indent = '') {
  const next = indent + '  ';
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v === 'number')) return '[' + value.join(', ') + ']';
    if (value.every((v) => Array.isArray(v) && v.every((n) => typeof n === 'number'))) {
      const one = '[' + value.map((v) => stringify(v)).join(', ') + ']';
      if (one.length + indent.length < 120) return one;
      return '[\n' + value.map((v) => next + stringify(v)).join(',\n') + '\n' + indent + ']';
    }
    if (!value.length) return '[]';
    return '[\n' + value.map((v) => next + stringify(v, next)).join(',\n') + '\n' + indent + ']';
  }
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).filter((k) => value[k] !== undefined);
    if (!keys.length) return '{}';
    const flat = keys.every((k) => value[k] === null || typeof value[k] !== 'object' || (Array.isArray(value[k]) && value[k].every((v) => typeof v === 'number')));
    const one = '{ ' + keys.map((k) => JSON.stringify(k) + ': ' + stringify(value[k])).join(', ') + ' }';
    if (flat && one.length + indent.length < 120) return one;
    return '{\n' + keys.map((k) => next + JSON.stringify(k) + ': ' + stringify(value[k], next)).join(',\n') + '\n' + indent + '}';
  }
  return JSON.stringify(value);
}
module.exports = { stringify };
