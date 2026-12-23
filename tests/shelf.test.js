var test = require("node:test");
var assert = require("node:assert/strict");
var Shelf = require("../src/shelf.js");

var books = "abcdefgh".split("").map(function (id, i) {
  return { id: id, initial: i < 4, title: { es: "T" + id, en: "T" + id },
    pages: [{ img: id + "/1.jpg", es: "uno", en: "one" }, { img: id + "/2.jpg", es: "dos", en: "two" }], tasks: [{ type: "quiz" }] };
});
function first() { return 0; }                       // rng fijo
function ids(map) { return Object.keys(map).sort().join(""); }
function open(game, finished, all) { return ids(Shelf.openIds(books, game, finished || {}, all)); }
function offer(game, finished, all) { return Shelf.offer(books, game, finished || {}, all, first); }
function earn(game, finished, was, all) { Shelf.earn(books, game, finished || {}, was, all); }

test("inicio: solo los iniciales; con abrir todos, los 8", function () {
  assert.equal(open({}), "abcd");
  assert.equal(open({}, {}, true), "abcdefgh");
});

test("solo la primera vez suma una elección", function () {
  var g = {};
  earn(g, {}, true, false);
  earn(g, {}, false, true);
  assert.deepEqual(offer(g), []);
  earn(g, {}, false, false);
  assert.equal(g.books.pending, 1);
});

test("la oferta son 3 cerrados distintos y se mantiene", function () {
  var g = {};
  assert.deepEqual(offer(g), []);
  earn(g);
  var o = offer(g);
  assert.equal(o.length, 3);
  assert.equal(new Set(o).size, 3);
  o.forEach(function (id) { assert.ok("efgh".indexOf(id) >= 0); });
  assert.deepEqual(Shelf.offer(books, g, {}, false, Math.random), o);
});

test("escoger abre uno solo; repetir o pedir uno no ofrecido no hace nada", function () {
  var g = {};
  earn(g);
  var o = offer(g);
  var other = "efgh".split("").filter(function (x) { return o.indexOf(x) < 0; })[0];
  assert.equal(Shelf.choose(g, other), false);
  assert.equal(Shelf.choose(g, o[0]), true);
  assert.equal(Shelf.choose(g, o[0]), false);
  assert.equal(Shelf.choose(g, o[1]), false);
  assert.equal(g.books.pending, 0);
  assert.deepEqual(g.books.offer, []);
  assert.equal(open(g), ("abcd" + o[0]).split("").sort().join(""));
});

test("dos pendientes: la segunda oferta no repite el escogido", function () {
  var g = {};
  earn(g); earn(g);
  var chosen = offer(g)[0];
  Shelf.choose(g, chosen);
  var second = offer(g);
  assert.equal(second.length, 3);
  assert.equal(second.indexOf(chosen), -1);
});

test("quedan 2 o ninguno", function () {
  var g = { books: { won: ["e", "f"], pending: 0, offer: [] } };
  earn(g); earn(g); earn(g);
  assert.equal(g.books.pending, 2);
  assert.deepEqual(offer(g).sort(), ["g", "h"]);
  var full = { books: { won: ["e", "f", "g", "h"], pending: 0, offer: [] } };
  earn(full);
  assert.equal(full.books.pending, 0);
  assert.deepEqual(offer(full), []);
});

test("abrir todos con pendiente: no ofrece; al apagarlo vuelve, y lo terminado sigue abierto", function () {
  var g = {};
  earn(g);
  assert.deepEqual(offer(g, {}, true), []);
  assert.equal(offer(g).length, 3);
  assert.equal(open(g, { h: true }), "abcdh");
});

test("datos guardados mal formados se comportan como al inicio", function () {
  [undefined, "x", 3, [], { won: "e", offer: 2, pending: "4" }, { won: ["zz"], offer: ["zz"], pending: -3 }].forEach(function (bad) {
    var g = { books: bad };
    assert.equal(open(g), "abcd", JSON.stringify(bad));
    assert.deepEqual(offer(g), [], JSON.stringify(bad));
    assert.equal(Shelf.choose(g, "zz"), false);
    earn(g);
    assert.equal(offer(g).length, 3);
  });
});

test("asStory: una sección por página y las preguntas en la última", function () {
  var s = Shelf.asStory(books[0]);
  assert.equal(s.id, "a");
  assert.equal(s.level, 1);
  assert.equal(s.book, books[0]);
  assert.equal(s.sections.length, 2);
  assert.deepEqual(s.sections[0].text, { es: "uno", en: "one" });
  assert.equal(s.sections[0].img, "a/1.jpg");
  assert.deepEqual(s.sections[0].tasks, []);
  assert.equal(s.sections[1].tasks, books[0].tasks);
  var w = Shelf.world(books);
  assert.equal(w.id, "cuentos");
  assert.equal(w.stories.length, 8);
});
