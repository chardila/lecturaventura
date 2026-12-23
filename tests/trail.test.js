var test = require("node:test");
var assert = require("node:assert/strict");
var Trail = require("../src/trail.js");

function w(id, need, n, long) {
  var stories = []; for (var i = 1; i <= n; i++) stories.push({ id: id + i });
  return { id: id, unlockStars: need, stories: stories, long: long };
}
var ALL = [w("a", 0, 3), w("b", 6, 3), w("c", 14, 3), w("x", 0, 2, true), w("y", 0, 2, true)];
function fin(s) { var o = {}; s.split(" ").filter(Boolean).forEach(function (k) { o[k] = true; }); return o; }
function opens(n) { return function (w) { return n >= w.unlockStars; }; }
function states(v) { return v.stops.map(function (i) { return i.state + ":" + i.done; }); }

test("sin empezar: la primera parada", function () {
  var v = Trail.view(ALL, opens(0), {});
  assert.deepEqual(states(v), ["open:0", "locked:0", "locked:0"]);
  assert.equal(v.next, "a"); assert.equal(v.at, "a");
  assert.deepEqual(v.cabins.map(function (i) { return i.world.id; }), ["x", "y"]);
});
test("a medias: la primera abierta con historias sin terminar", function () {
  var v = Trail.view(ALL, opens(8), fin("a1 a2 a3 b1"));
  assert.deepEqual(states(v), ["done:3", "open:1", "locked:0"]);
  assert.equal(v.next, "b");
});
test("esperando estrellas: lleva a una historia larga", function () {
  var v = Trail.view(ALL, opens(5), fin("a1 a2 a3 x1 x2"));
  assert.equal(v.next, "y"); assert.equal(v.at, "y");
});
test("todo lo abierto terminado: sin destino, mascota en la última parada abierta", function () {
  var v = Trail.view(ALL, opens(8), fin("a1 a2 a3 b1 b2 b3 x1 x2 y1 y2"));
  assert.equal(v.next, null); assert.equal(v.at, "b");
});
test("solo largas y solo cortas", function () {
  var long = Trail.view(ALL.slice(3), opens(0), {});
  assert.deepEqual(long.stops, []); assert.equal(long.next, "x");
  assert.equal(Trail.view(ALL.slice(3), opens(0), fin("x1 x2 y1 y2")).at, "y");
  var short = Trail.view(ALL.slice(0, 3), opens(5), fin("a1 a2 a3"));
  assert.deepEqual(short.cabins, []); assert.equal(short.next, null); assert.equal(short.at, "a");
  assert.equal(Trail.view([], opens(0), {}).at, null);
});
test("lo terminado que ya no existe no cuenta", function () {
  var v = Trail.view(ALL, opens(0), fin("a1 a9 zz1"));
  assert.equal(v.stops[0].done, 1); assert.equal(v.stops[0].total, 3);
});

var fs = require("fs");
var path = require("path");
function read(f) { return fs.readFileSync(path.join(__dirname, "..", f), "utf8"); }
var app = read("src/app.js");
function body(name) {
  var i = app.indexOf("\n  function " + name + "(");
  assert.ok(i >= 0, name);
  var rest = app.slice(i + 1), end = rest.slice(1).search(/\n  (function |\/\*|var |document\.)/);
  return end < 0 ? rest : rest.slice(0, end + 1);
}
test("el inicio usa las reglas y ya no la barra", function () {
  var b = body("renderHome");
  assert.match(b, /Trail\.view\(/); assert.match(b, /homeMapHtml\(/); assert.match(b, /homePanelHtml\(/);
  assert.doesNotMatch(b, /hudHtml\(/);
});
test("el panel trae todo", function () {
  var b = body("homePanelHtml");
  ["poke", "switch", "discover", "collection", "practice", "mascots"].forEach(function (a) {
    assert.ok(b.indexOf('data-act="' + a + '"') >= 0, a);
  });
  assert.ok(b.split("mission(").length - 1 >= 3);
  assert.match(b, /weekGoal/); assert.match(b, /follow/);
});
test("las paradas abren lo de siempre", function () {
  assert.match(body("homeMapHtml"), /placeHtml\(/);
  var b = body("placeHtml") + body("stopLabel");
  assert.match(b, /data-world/); assert.match(b, /data-locked="/); assert.match(b, /aria-label/);
});
test("un doble toque no atraviesa pantallas", function () {
  var b = body("show");
  assert.match(b, /ignoreTapsUntil/); assert.match(b, /screen-home/); assert.match(b, /screen-world/);
});
test("el nombre va escapado", function () { assert.ok(body("homePanelHtml").indexOf("esc(state.name)") >= 0); });
test("el ancho completo solo en el inicio", function () { assert.match(body("show"), /classList\.toggle\("on-home"/); });
test("sin animación", function () {
  var bad = read("src/styles.css").split("}").filter(function (r) {
    var p = r.split("{");
    return p.length > 1 && /\.(stop|cabin|trail)\b/.test(p[p.length - 2]) && /animation\s*:/.test(p[p.length - 1]);
  });
  assert.deepEqual(bad, []);
});

test("ningún texto de la interfaz está definido dos veces", function () {
  var src = read("src/content.js"), ui = src.slice(src.indexOf("const UI"), src.indexOf("\n};", src.indexOf("const UI")));
  var blocks = ui.split(/\n  (?:es|en): \{\n/).slice(1);
  assert.equal(blocks.length, 2);
  blocks.forEach(function (b) {
    var seen = {}, dup = [];
    (b.match(/^    [A-Za-z0-9_]+(?=:)/gm) || []).forEach(function (k) { if (seen[k]) dup.push(k.trim()); seen[k] = true; });
    assert.deepEqual(dup, []);
  });
});
test("el nombre de la parada rellena la cuenta", function () { assert.match(body("stopLabel"), /ofText\(it\.done, it\.total\)/); });
test("un doble toque en «Cambiar jugador» no entra en otro perfil", function () { assert.match(body("show"), /screen-profiles/); });
test("un doble toque en Descubre o Libro no cierra la hoja", function () {
  assert.match(app, /overlay\.addEventListener\("click"[^\n]*ignoreTapsUntil/);
  assert.match(app, /case "collection":[^\n]*ignoreTapsUntil/);
  assert.match(app, /case "discover":[^\n]*ignoreTapsUntil/);
});

test("lo nuevo se calcula antes de marcar la historia y la insignia", function () {
  var b = body("finishSession");
  function before(a, z) { var i = b.indexOf(a), j = b.indexOf(z); assert.ok(i >= 0 && j >= 0 && i < j, a + " < " + z); }
  before("Library.openedBy(", "state.finished[session.story.id] = true");
  before("!state.badges[session.world.id]", "state.badges[session.world.id] = true");
});
