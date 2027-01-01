var test = require("node:test");
var assert = require("node:assert/strict");
var Route = require("../src/route.js");
var Practice = require("../src/practice.js");

var DAY = "2027-1-1";

test("tres pasos en orden; sin repaso empieza en la lectura; en inglés no hay repaso", function () {
  assert.deepEqual(Route.create(DAY, "es", true).steps, ["review", "read", "answer"]);
  assert.deepEqual(Route.create(DAY, "es", false).steps, ["read", "answer"]);
  assert.deepEqual(Route.create(DAY, "en", true).steps, ["read", "answer"]);
});

test("cada paso se marca al terminar y no hay siguiente cuando están todos", function () {
  var r = Route.create(DAY, "es", true);
  assert.equal(Route.next(r), "review");
  Route.complete(r, "review"); Route.complete(r, "review");
  assert.deepEqual(r.done, ["review"]);
  assert.equal(Route.next(r), "read");
  Route.complete(r, "read"); Route.complete(r, "answer");
  assert.equal(Route.next(r), null);
});

test("la ruta vale para el día y el idioma en que se creó", function () {
  var r = Route.create(DAY, "es", false);
  assert.equal(Route.current(r, DAY, "es", true), r);
  assert.notEqual(Route.current(r, "2027-1-2", "es", false), r);
  assert.notEqual(Route.current(r, DAY, "en", false), r);
  assert.deepEqual(Route.current(undefined, DAY, "es", false).done, []);
  assert.deepEqual(Route.current({ day: DAY, lang: "es", steps: "roto" }, DAY, "es", false).steps, ["read", "answer"]);
});

test("al día siguiente se conserva la historia a medias de la lectura silenciosa", function () {
  var r = Route.create(DAY, "en", false);
  r.storyId = "a"; r.resume = { storyId: "a", si: 1 };
  var n = Route.current(r, "2027-1-2", "en", false);
  assert.deepEqual([n.storyId, n.resume, n.done], ["a", { storyId: "a", si: 1 }, []]);
});

test("historia: primero la que está a medias, luego la primera sin leer, luego la más antigua", function () {
  var ids = ["a", "b", "c"];
  assert.equal(Route.pickStory(ids, {}, { c: {} }, []), "c");
  assert.equal(Route.pickStory(ids, { a: true }, {}, ["a"]), "b");
  assert.equal(Route.pickStory(ids, { a: true, b: true, c: true }, {}, ["a", "c", "b", "a"]), "b");
  assert.equal(Route.pickStory(ids, { a: true, b: true, c: true }, {}, ["a", "b"]), "c");   // sin fecha: la más antigua
  assert.equal(Route.pickStory([], {}, {}, []), null);
});

test("adivinar y el detector se quedan en la lectura", function () {
  assert.equal(Route.inline({ type: "predict" }), true);
  assert.equal(Route.inline({ type: "detector" }), true);
  assert.equal(Route.inline({ type: "quiz" }), false);
});

test("«¿Qué te ayudó hoy?»: tres opciones, se cuentan y se guardan como mucho 60", function () {
  var game = {};
  assert.deepEqual(Route.HELPS, ["parts", "listen", "text"]);
  assert.equal(Route.addHelp(game, DAY, "otra"), false);
  Route.addHelp(game, DAY, "listen"); Route.addHelp(game, DAY, "listen"); Route.addHelp(game, DAY, "text");
  assert.deepEqual(Route.helpCounts(game.routeHelp), { parts: 0, listen: 2, text: 1 });
  for (var i = 0; i < 70; i++) Route.addHelp(game, DAY, "parts");
  assert.equal(game.routeHelp.length, 60);
  assert.deepEqual(Route.helpCounts(undefined), { parts: 0, listen: 0, text: 0 });
});

test("snapshot: una lectura de la ruta se puede retomar en cualquier paso", function () {
  var base = { story: { id: "s1" }, si: 0, sn: 0, sentDone: 0, phase: "tasks", ti: 0, helped: [], route: true, pass: "answer", from: { si: 1, ti: 2 } };
  var snap = Practice.snapshot(base);
  assert.deepEqual([snap.route, snap.pass, snap.from], [true, "answer", { si: 1, ti: 2 }]);
  assert.notEqual(snap.from, base.from);
  assert.equal(Practice.snapshot(Object.assign({}, base, { pass: "read", si: 1 })).si, 1);
  assert.equal(Practice.snapshot(Object.assign({}, base, { pass: "read", si: 0 })), null);
});
