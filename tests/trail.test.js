var test = require("node:test");
var assert = require("node:assert/strict");
var Trail = require("../src/trail.js");

function w(id, need, n, long) {
  var stories = []; for (var i = 1; i <= n; i++) stories.push({ id: id + i });
  return { id: id, unlockStars: need, stories: stories, long: long };
}
var ALL = [w("a", 0, 3), w("b", 6, 3), w("c", 14, 3), w("x", 0, 2, true), w("y", 0, 2, true)];
function fin(s) { var o = {}; s.split(" ").filter(Boolean).forEach(function (k) { o[k] = true; }); return o; }
function states(v) { return v.stops.map(function (i) { return i.state + ":" + i.done; }); }

test("sin empezar: la primera parada", function () {
  var v = Trail.view(ALL, 0, {});
  assert.deepEqual(states(v), ["open:0", "locked:0", "locked:0"]);
  assert.equal(v.next, "a"); assert.equal(v.at, "a");
  assert.deepEqual(v.cabins.map(function (i) { return i.world.id; }), ["x", "y"]);
});
test("a medias: la primera abierta con historias sin terminar", function () {
  var v = Trail.view(ALL, 8, fin("a1 a2 a3 b1"));
  assert.deepEqual(states(v), ["done:3", "open:1", "locked:0"]);
  assert.equal(v.next, "b");
});
test("esperando estrellas: lleva a una historia larga", function () {
  var v = Trail.view(ALL, 5, fin("a1 a2 a3 x1 x2"));
  assert.equal(v.next, "y"); assert.equal(v.at, "y");
});
test("todo lo abierto terminado: sin destino, mascota en la última parada abierta", function () {
  var v = Trail.view(ALL, 8, fin("a1 a2 a3 b1 b2 b3 x1 x2 y1 y2"));
  assert.equal(v.next, null); assert.equal(v.at, "b");
});
test("solo largas y solo cortas", function () {
  var long = Trail.view(ALL.slice(3), 0, {});
  assert.deepEqual(long.stops, []); assert.equal(long.next, "x");
  assert.equal(Trail.view(ALL.slice(3), 0, fin("x1 x2 y1 y2")).at, "y");
  var short = Trail.view(ALL.slice(0, 3), 5, fin("a1 a2 a3"));
  assert.deepEqual(short.cabins, []); assert.equal(short.next, null); assert.equal(short.at, "a");
  assert.equal(Trail.view([], 0, {}).at, null);
});
test("lo terminado que ya no existe no cuenta", function () {
  var v = Trail.view(ALL, 0, fin("a1 a9 zz1"));
  assert.equal(v.stops[0].done, 1); assert.equal(v.stops[0].total, 3);
});
