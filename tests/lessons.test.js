var test = require("node:test");
var assert = require("node:assert/strict");
var fs = require("fs");
var path = require("path");
var Lessons = require("../src/lessons.js");
var Practice = require("../src/practice.js");
var Profiles = require("../src/profiles.js");
var Voice = require("../src/voice.js");

test("nueve lecciones, en el orden propuesto, cada una con su habilidad, 5 palabras y una frase", function () {
  assert.deepEqual(Lessons.LIST.map(function (l) { return l.id; }),
    ["trabadas-r", "trabadas-l", "c-qu", "g-gu", "gue-gui", "r-rr", "diptongos", "hiatos", "largas"]);
  Lessons.LIST.forEach(function (l) {
    assert.ok(l.skill && l.title && l.sentence, l.id);
    assert.equal(l.words.length, 5, l.id);
  });
});

test("cada palabra tiene su patrón y se separa en sílabas, y la frase usa el patrón", function () {
  Lessons.LIST.forEach(function (l) {
    l.words.forEach(function (w) {
      assert.ok(Lessons.matches(l, w), l.id + ": " + w);
      assert.ok(Practice.syllabify(w).length > (l.id === "largas" ? 3 : 0), l.id + ": " + w);
    });
    assert.ok(Practice.normalizeWords(l.sentence).length >= 5, l.id);
    assert.ok(l.sentence.split(" ").some(function (w) { return Lessons.matches(l, Practice.cleanWord(w)); }), l.id);
  });
});

test("el patrón no se confunde con el de otra lección", function () {
  function by(id) { return Lessons.LIST.filter(function (l) { return l.id === id; })[0]; }
  assert.equal(Lessons.matches(by("gue-gui"), "guitarra"), false);
  assert.equal(Lessons.matches(by("g-gu"), "pingüino"), false);
  assert.equal(Lessons.matches(by("hiatos"), "puerta"), false);
  assert.equal(Lessons.matches(by("diptongos"), "maíz"), false);
});

test("cada palabra y cada frase tienen audio", function () {
  var manifest = require("../audio/manifest.json");
  var clips = Voice.clipsFor({ worlds: [] }, Practice, [], Lessons.LIST);
  assert.ok(clips.length >= 9 * 5);
  var missing = clips.filter(function (c) { return !manifest.clips[c.key] || !fs.existsSync(path.join(__dirname, "..", Voice.clipUrl(c.lang, c.key))); });
  assert.deepEqual(missing.map(function (c) { return c.text; }), []);
});

test("un perfil empieza sin lecciones y solo guarda las que existen", function () {
  var store = Profiles.emptyStore(), p = Profiles.addProfile(store, { name: "Prueba", lang: "es" }).profile;
  assert.deepEqual(p.lessons, []);
  assert.equal(Profiles.updateProfile(store, p.id, { lessons: ["r-rr", "trabadas-r", "r-rr"] }).ok, true);
  assert.deepEqual(p.lessons, ["trabadas-r", "r-rr"]);
  assert.equal(Profiles.updateProfile(store, p.id, { lessons: "r-rr" }).ok, false);
  assert.equal(Profiles.updateProfile(store, p.id, { lessons: ["otra"] }).ok, false);
  var old = JSON.parse(Profiles.exportData(store));
  old.profiles[0].lessons = ["otra", "hiatos"];
  assert.deepEqual(Profiles.parseStore(JSON.stringify(old)).profiles[0].lessons, ["hiatos"]);
  delete old.profiles[0].lessons;
  assert.deepEqual(Profiles.parseStore(JSON.stringify(old)).profiles[0].lessons, []);
});

test("se guardan las últimas 60 lecciones hechas, y exportar las conserva", function () {
  var store = Profiles.emptyStore(), p = Profiles.addProfile(store, { name: "Prueba", lang: "es" }).profile;
  for (var i = 0; i < 65; i++) Lessons.record(p.game, "2027-1-1", "r-rr", i === 64 ? ["perro"] : []);
  assert.equal(p.game.lessonLog.length, 60);
  assert.deepEqual(p.game.lessonLog[0], { date: "2027-1-1", lesson: "r-rr", hard: ["perro"] });
  assert.deepEqual(Profiles.importData(Profiles.exportData(store)).store.profiles[0].game.lessonLog, p.game.lessonLog);
});
