var test = require("node:test");
var assert = require("node:assert/strict");
var fs = require("fs");
var path = require("path");
var Tasks = require("../src/tasks.js");
var Voice = require("../src/voice.js");
var Practice = require("../src/practice.js");
var ReadingLog = require("../src/reading-log.js");
var content = require("./helpers/load-content.js")();
var books = require("../src/books.js");

test("se pueden oír las preguntas de comprensión y vocabulario, no las que se resolverían oyendo", function () {
  ["quiz", "predict", "retell", "detector", "vocab"].forEach(function (t) { assert.equal(Tasks.audible(t), true, t); });
  ["wordimage", "missing", "syllable", "sentence", "spellfix"].forEach(function (t) { assert.equal(Tasks.audible(t), false, t); });
});

test("speakable: quita los dibujos", function () {
  assert.equal(Voice.speakable("🌴 Palmera"), "Palmera");
  assert.equal(Voice.speakable("🏖️ Castillo de arena"), "Castillo de arena");
  assert.equal(Voice.speakable("¿Qué es «ancla»?"), "¿Qué es «ancla»?");
});

test("cada pregunta y opción que se puede oír tiene audio en los dos idiomas", function () {
  var manifest = require("../audio/manifest.json");
  var tasks = [];
  content.worlds.forEach(function (w) { w.stories.forEach(function (s) { s.sections.forEach(function (x) { tasks = tasks.concat(x.tasks || []); }); }); });
  books.forEach(function (b) { tasks = tasks.concat(b.tasks); });
  var clips = Voice.clipsFor(content, Practice, books), have = {}, missing = [];
  clips.forEach(function (c) { have[c.lang + "|" + c.key] = true; });
  tasks.filter(function (t) { return Tasks.audible(t.type); }).forEach(function (t) {
    ["es", "en"].forEach(function (l) {
      [t.q[l]].concat(t.options[l]).forEach(function (text) {
        var said = Voice.speakable(text), k = Voice.key(l, said);
        if (!have[l + "|" + k] || !manifest.clips[k] || !fs.existsSync(path.join(__dirname, "..", Voice.clipUrl(l, k)))) missing.push(said);
      });
    });
  });
  assert.deepEqual(missing.slice(0, 5), []);
});

test("oír la pregunta queda anotado como ayuda", function () {
  var game = {}, id = ReadingLog.open(game, { mode: "standard", story: "x", lang: "es", now: 1 });
  ReadingLog.record(game, id, { k: "q", sec: 0, i: 0, type: "quiz", level: 1, ok: true, sup: ["ask"] });
  assert.match(JSON.stringify(game), /"ask"/);
});
