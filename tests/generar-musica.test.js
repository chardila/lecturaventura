var test = require("node:test");
var assert = require("node:assert/strict");
var M = require("../tools/generar-musica.js");

test("melodía: bucle de 17,6 s, suave y siempre igual", function () {
  var s = M.melody();
  assert.equal(s.length, Math.floor(24000 * 0.55 * 8 * 4));
  var peak = s.reduce(function (p, x) { return Math.max(p, Math.abs(x)); }, 0);
  assert.ok(peak <= 2400 && peak > 2300, "pico " + peak);
  assert.deepEqual(M.melody(), s);
});
