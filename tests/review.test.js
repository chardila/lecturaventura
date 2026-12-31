var test = require("node:test");
var assert = require("node:assert/strict");
var Calendar = require("../src/calendar.js");
var Review = require("../src/review.js");
var Practice = require("../src/practice.js");
var Profiles = require("../src/profiles.js");
var loadContent = require("./helpers/load-content.js");

function blank(extra) { return Object.assign({ difficult: {}, review: {}, reviews: [] }, extra); }
var DAY = "2026-3-10";

test("addDays: cambia de día, de mes y de año", function () {
  assert.equal(Calendar.addDays("2026-3-10", 1), "2026-3-11");
  assert.equal(Calendar.addDays("2026-1-31", 1), "2026-2-1");
  assert.equal(Calendar.addDays("2028-2-28", 1), "2028-2-29");
  assert.equal(Calendar.addDays("2026-12-31", 1), "2027-1-1");
  assert.equal(Calendar.addDays("2026-12-28", 7), "2027-1-4");
});

test("intervalos iniciales de 1, 3 y 7 días", function () {
  assert.deepEqual(Review.INTERVALS, [1, 3, 7]);
});

test("una palabra con ayuda toca al día siguiente, con su frase", function () {
  var p = blank();
  Review.addHelped(p, ["Cofre,", "cofre"], { cofre: { phrase: "Abre el cofre.", storyId: "s1" } }, DAY);
  assert.deepEqual(p.difficult, { cofre: 2 });
  assert.deepEqual(p.review.cofre, { due: "2026-3-11", step: 0, phrase: "Abre el cofre.", storyId: "s1" });
  assert.deepEqual(Review.dueWords(p, DAY), []);
  assert.deepEqual(Review.dueWords(p, "2026-3-11"), ["cofre"]);
});

test("si vuelve a necesitar ayuda, regresa al primer intervalo y conserva la frase si no hay otra", function () {
  var p = blank({ difficult: { cofre: 1 }, review: { cofre: { due: "2026-3-20", step: 2, phrase: "Abre el cofre.", storyId: "s1" } } });
  Review.addHelped(p, ["cofre"], {}, DAY);
  assert.deepEqual(p.review.cofre, { due: "2026-3-11", step: 0, phrase: "Abre el cofre.", storyId: "s1" });
});

test("«La leí» avanza 3 y 7 días y después la palabra sale del repaso", function () {
  var p = blank();
  Review.addHelped(p, ["cofre"], {}, "2026-12-30");
  Review.answer(p, "cofre", true, "2026-12-31");
  assert.equal(p.review.cofre.due, "2027-1-3");
  Review.answer(p, "cofre", true, "2027-1-3");
  assert.equal(p.review.cofre.due, "2027-1-10");
  Review.answer(p, "cofre", true, "2027-1-10");
  assert.equal("cofre" in p.review, false);
  assert.equal("cofre" in p.difficult, false);
});

test("«Otra vez luego» vuelve al primer intervalo", function () {
  var p = blank({ difficult: { cofre: 1 }, review: { cofre: { due: DAY, step: 2, phrase: "x", storyId: "s1" } } });
  Review.answer(p, "cofre", false, DAY);
  assert.deepEqual(p.review.cofre, { due: "2026-3-11", step: 0, phrase: "x", storyId: "s1" });
  assert.equal(p.difficult.cofre, 1);
});

test("las palabras antiguas, sin frase ni fecha, están pendientes", function () {
  var p = blank({ difficult: { bahía: 2, oruga: 5 } });
  assert.deepEqual(Review.dueWords(p, DAY), ["oruga", "bahía"]);
  Review.answer(p, "oruga", true, DAY);
  assert.deepEqual(p.review.oruga, { due: "2026-3-13", step: 1 });
});

test("toma hasta 3, primero las más atrasadas, y la vez siguiente salen otras", function () {
  var p = blank({ difficult: { uno: 9, dos: 9, tres: 9, cuatro: 1, cinco: 1 } });
  var first = Review.dueWords(p, DAY);
  assert.equal(first.length, 3);
  first.forEach(function (w) { Review.answer(p, w, true, DAY); });
  assert.deepEqual(Review.dueWords(p, DAY), ["cuatro", "cinco"]);
  p = blank({ difficult: { a: 1, b: 1 }, review: { a: { due: "2026-3-9", step: 0 }, b: { due: "2025-12-31", step: 0 } } });
  assert.deepEqual(Review.dueWords(p, DAY), ["b", "a"]);
});

test("guarda como mucho 60 resultados", function () {
  var p = blank();
  for (var i = 0; i < 65; i++) Review.answer(p, "w" + i, false, DAY);
  assert.equal(p.reviews.length, 60);
  assert.deepEqual(p.reviews[0], { date: DAY, word: "w64", read: false });
});

test("un paso o una fecha que no se entienden no rompen el repaso", function () {
  var p = blank({ difficult: { cofre: 1 }, review: { cofre: { due: "ayer", step: 99 } } });
  assert.deepEqual(Review.dueWords(p, DAY), ["cofre"]);
  Review.answer(p, "cofre", true, DAY);
  assert.equal(p.review.cofre.step, 1);
});

var STORIES = [
  { id: "s1", sentences: ["Abre el cofre.", "El cofre pesa."] },
  { id: "s2", sentences: ["Hay un cofrecito.", "¡Mira el cofre!"] }
];

test("context: prefiere la frase de otra historia abierta", function () {
  assert.equal(Review.context("cofre", { phrase: "Abre el cofre.", storyId: "s1" }, STORIES), "¡Mira el cofre!");
});

test("context: sin otra historia, la frase original; sin ninguna, nada", function () {
  assert.equal(Review.context("cofre", { phrase: "Abre el cofre.", storyId: "s1" }, STORIES.slice(0, 1)), "Abre el cofre.");
  assert.equal(Review.context("cofre", undefined, STORIES), "Abre el cofre.");      // palabra antigua
  assert.equal(Review.context("oruga", undefined, STORIES), null);
});

test("exportar e importar conserva las fechas, los pasos, las frases y los resultados", function () {
  var store = Profiles.emptyStore(), p = Profiles.addProfile(store, { name: "Prueba", lang: "es" }).profile;
  p.game.practice = Object.assign(p.game.practice, blank());
  Review.addHelped(p.game.practice, ["cofre"], { cofre: { phrase: "—¡El cofre! —grita—.", storyId: "s1" } }, DAY);
  Review.answer(p.game.practice, "cofre", true, "2026-3-11");
  var back = Profiles.importData(Profiles.exportData(store));
  assert.equal(back.ok, true);
  assert.deepEqual(back.store.profiles[0].game.practice, p.game.practice);
});

test("ninguna frase de las historias impide importar un perfil", function () {
  var content = loadContent();
  assert.doesNotMatch(JSON.stringify([content.worlds, require("../src/books.js")]), /</);
});

test("snapshot: la pausa conserva las frases de las palabras con ayuda", function () {
  var phrases = { cofre: { phrase: "Abre el cofre.", storyId: "s1" } };
  var snap = Practice.snapshot({ story: { id: "s1" }, si: 0, sn: 1, sentDone: 1, phase: "read", helped: ["cofre"], phrases: phrases });
  assert.deepEqual(snap.phrases, phrases);
  assert.notEqual(snap.phrases, phrases);
});
