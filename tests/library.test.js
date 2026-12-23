var test = require("node:test");
var assert = require("node:assert/strict");
var Library = require("../src/library.js");

function world(id, over) {
  return Object.assign({ id: id, stories: [
    { id: id + "-1", title: { es: "A", en: "A" } },
    { id: id + "-2", title: { es: "B", en: "B" } },
    { id: id + "-3", title: { es: "C", en: "C" } }
  ] }, over || {});
}
var worlds = [world("w1"), world("w2", { long: true, series: true })];
function ids(list) { return list.map(function (w) { return w.id; }); }

test("visibleWorlds: all deja cortos y largos", function () {
  assert.deepEqual(ids(Library.visibleWorlds(worlds, "es", "all")), ["w1", "w2"]);
});
test("visibleWorlds: short quita los long", function () {
  assert.deepEqual(ids(Library.visibleWorlds(worlds, "es", "short")), ["w1"]);
});
test("visibleWorlds: long deja solo los long", function () {
  assert.deepEqual(ids(Library.visibleWorlds(worlds, "es", "long")), ["w2"]);
});
test("visibleWorlds: sin historia en el idioma no aparece", function () {
  var onlyEs = world("w3", { stories: [{ id: "x", title: { es: "A" } }] });
  assert.deepEqual(ids(Library.visibleWorlds([onlyEs, worlds[0]], "en", "all")), ["w1"]);
  assert.deepEqual(ids(Library.visibleWorlds([world("e", { stories: [] })], "es", "all")), []);
});
test("visibleWorlds: modo desconocido o ausente se trata como all", function () {
  assert.deepEqual(ids(Library.visibleWorlds(worlds, "es", "zzz")), ["w1", "w2"]);
  assert.deepEqual(ids(Library.visibleWorlds(worlds, "es", undefined)), ["w1", "w2"]);
});
test("isStoryOpen: mundo sin series siempre abierto", function () {
  assert.equal(Library.isStoryOpen(worlds[0], 2, {}), true);
});
test("isStoryOpen: en serie, la primera abierta y la segunda tras terminar la primera", function () {
  assert.equal(Library.isStoryOpen(worlds[1], 0, {}), true);
  assert.equal(Library.isStoryOpen(worlds[1], 1, {}), false);
  assert.equal(Library.isStoryOpen(worlds[1], 1, { "w2-1": true }), true);
});
test("isStoryOpen: la tercera necesita la segunda, no la primera", function () {
  assert.equal(Library.isStoryOpen(worlds[1], 2, { "w2-1": true }), false);
  assert.equal(Library.isStoryOpen(worlds[1], 2, { "w2-2": true }), true);
});

function gate(id, need, stars, n) {
  var stories = []; for (var i = 1; i <= n; i++) stories.push({ id: id + i });
  return { id: id, unlockStories: need, unlockStars: stars, stories: stories };
}
var W = [gate("a", 0, 0, 3), gate("b", 2, 6, 3), gate("c", 4, 14, 3), gate("d", 8, 30, 3)];
function done(s) { var o = {}; s.split(" ").filter(Boolean).forEach(function (k) { o[k] = true; }); return o; }

test("cuenta historias distintas que existen", function () {
  assert.equal(Library.finishedCount(W, done("a1 b1 zz9")), 2);
  assert.equal(Library.finishedCount(W, undefined), 0);
});
test("un mundo se abre por historias o por estrellas de antes", function () {
  assert.equal(Library.isWorldOpen(W[0], 0, 0), true);
  assert.equal(Library.isWorldOpen(W[1], 1, 0), false);
  assert.equal(Library.isWorldOpen(W[1], 2, 0), true);
  assert.equal(Library.isWorldOpen(W[3], 0, 30), true);
  assert.equal(Library.isWorldOpen(W[3], 7, undefined), false);
  assert.equal(Library.isWorldOpen(W[3], 8, 0), true);
});
test("anuncia solo lo que se abre con esa historia", function () {
  var f = done("a1");
  assert.deepEqual(Library.openedBy(W, f, "a2", 0), ["b"]);
  assert.deepEqual(Object.keys(f), ["a1"]);
  assert.deepEqual(Library.openedBy(W, done("a1 a2"), "a2", 0), []);      // releer
  assert.deepEqual(Library.openedBy(W, done("a1"), "a2", 30), []);        // ya estaba abierto
});
test("el contenido pide 0, 2, 4, 6 y 8 y conserva las estrellas de antes", function () {
  var C = new Function(require("fs").readFileSync(require("path").join(__dirname, "../src/content.js"), "utf8") + "; return CONTENT")();
  assert.deepEqual(C.worlds.map(function (w) { return w.unlockStories; }), [0, 2, 4, 6, 8]);
  assert.deepEqual(C.worlds.map(function (w) { return w.unlockStars; }), [0, 6, 14, 22, 30]);
});
test("cambiar idioma o «solo cortas» no cierra mundos: cuenta todo el contenido", function () {
  var app = require("fs").readFileSync(require("path").join(__dirname, "../src/app.js"), "utf8");
  assert.ok(app.indexOf("return CONTENT.worlds.concat([booksWorld]);") >= 0);
  assert.ok(app.indexOf("Library.finishedCount(allWorlds(),") >= 0);
  assert.ok(app.indexOf("Library.openedBy(allWorlds(),") >= 0);
});

test("cuentos: un cuento terminado cuenta para abrir mundos", function () {
  var Shelf = require("../src/shelf.js");
  var books = Shelf.world(require("../src/books.js"));
  var list = [world("w1"), world("w2", { unlockStories: 2 }), books];
  assert.deepEqual(Library.openedBy(list, { "w1-1": true }, "c0004", 0), ["w2"]);
  assert.equal(Library.finishedCount(list, { "w1-1": true, c0004: true }), 2);
});

test("cuentos: el manejador de toques reconoce las portadas", function () {
  var app = require("fs").readFileSync(require("path").join(__dirname, "../src/app.js"), "utf8");
  var sel = app.match(/var tg = e\.target\.closest\("([^"]+)"\)/)[1];
  ["[data-book]", "[data-locked-book]", "[data-book-pick]"].forEach(function (a) { assert.ok(sel.indexOf(a) >= 0, a); });
});

test("cuentos: «primera vez» se lee antes de marcar la historia, y el ajuste se guarda", function () {
  var app = require("fs").readFileSync(require("path").join(__dirname, "../src/app.js"), "utf8");
  var was = app.indexOf("var wasFinished = !!state.finished[session.story.id];");
  var mark = app.indexOf("state.finished[session.story.id] = true;");
  assert.ok(was >= 0 && was < mark);
  assert.ok(app.indexOf("Shelf.earn(BOOKS, state, state.finished, wasFinished, state.allBooks)") > mark);
  assert.match(app, /var settings = \{[^}]*allBooks: d\.allBooks/);
});

test("cuentos: las páginas largas usan letra un poco menor, para no desplazar", function () {
  var fs = require("fs"), path = require("path");
  var app = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
  var css = fs.readFileSync(path.join(__dirname, "../src/styles.css"), "utf8");
  assert.ok(app.indexOf('loc(sec.text).length > 160 ? " long" : ""') >= 0);
  assert.match(css, /\.book \.story-text\.long \{ font-size/);
});
