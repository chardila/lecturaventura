var test = require("node:test");
var assert = require("node:assert/strict");
var fs = require("fs");
var path = require("path");
var Icons = require("../src/icons.js");

test("cada nombre da un svg oculto a lectores", function () {
  Icons.NAMES.forEach(function (n) { assert.match(Icons.svg(n), /^<svg [^>]*aria-hidden="true"/); });
});
test("con rótulo es una imagen con nombre escapado", function () {
  assert.match(Icons.svg("star", 'a"b<'), /role="img" aria-label="a&quot;b&lt;"/);
});
test("nombre desconocido falla", function () { assert.throws(function () { Icons.svg("nada"); }); });
test("los nombres usados en app.js existen", function () {
  var src = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
  (src.match(/Icons\.svg\("([^"]+)"/g) || []).forEach(function (m) {
    assert.ok(Icons.NAMES.indexOf(m.split('"')[1]) >= 0, m);
  });
});
