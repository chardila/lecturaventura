var test = require("node:test");
var assert = require("node:assert/strict");
var Keywords = require("../src/keywords.js");
var Practice = require("../src/practice.js");
var Voice = require("../src/voice.js");
var content = require("./helpers/load-content.js")();
var manifest = require("../audio/manifest.json");

var island = content.worlds.filter(function (w) { return w.id === "island"; })[0];
function words(text) { return Practice.normalizeWords(text); }
function tasksOf(story) { return story.sections.reduce(function (all, s) { return all.concat(s.tasks || []); }, []); }

test("las tres historias de la isla tienen 2 o 3 palabras, y por ahora solo ellas", function () {
  assert.deepEqual(Object.keys(Keywords.LIST).sort(), island.stories.map(function (s) { return s.id; }).sort());
  island.stories.forEach(function (s) {
    var n = Keywords.forStory(s, "es").length;
    assert.ok(n >= 2 && n <= 3, s.id + ": " + n);
  });
});

test("cada palabra está en su texto, se separa en sílabas y tiene audio", function () {
  var clips = Voice.clipsFor(content, Practice, require("../src/books.js"));
  island.stories.forEach(function (s) {
    var text = words(s.sections.map(function (x) { return x.text.es; }).join(" "));
    Keywords.forStory(s, "es").forEach(function (k) {
      assert.ok(text.indexOf(words(k.word)[0]) >= 0, k.word + " no está en " + s.id);
      assert.ok(Practice.syllabify(k.word).length > 1, k.word);
      var clip = clips.filter(function (c) { return c.lang === "es" && c.text === k.word; })[0];
      assert.ok(clip && manifest.clips[clip.key], "sin audio: " + k.word);
    });
  });
});

test("ninguna palabra ni su ejemplo es la respuesta de un ejercicio de su historia", function () {
  island.stories.forEach(function (s) {
    tasksOf(s).forEach(function (task) {
      if (task.answer < 0 || !task.options) return;
      var good = String(task.options.es[task.answer]);
      // En «letra que falta» la respuesta es la palabra completa.
      if (task.type === "missing") good = task.q.es.replace(/^.*?(\S*_\S*).*$/, "$1").replace("_", good);
      var answer = words(good.replace(/-/g, ""));
      Keywords.forStory(s, "es").forEach(function (k) {
        if (task.type === "vocab") return;
        words(k.word + " " + (k.example || "")).filter(function (w) { return w.length > 3; }).forEach(function (w) {
          if (task.type === "quiz" || task.type === "retell") { if (w !== words(k.word)[0]) return; }
          // En «encuentra el error» la respuesta está mal escrita a propósito: se compara por sonido.
          var leaks = task.type === "spellfix"
            ? answer.some(function (a) { return w.indexOf(a) === 0 || Practice.phoneticKey(w).indexOf(Practice.phoneticKey(a)) === 0; })
            : answer.indexOf(w) >= 0;
          assert.equal(leaks, false, s.id + ": «" + w + "» responde " + task.type);
        });
      });
    });
  });
});

test("una palabra con pregunta de vocabulario sale sin ejemplo, aunque los datos lo traigan", function () {
  var story = { id: "x", sections: [{ tasks: [{ type: "vocab", word: { es: "detector de metales" } }] }] };
  Keywords.LIST.x = [{ word: "detector", example: "No debe salir." }, { word: "arena", example: "Sí sale." }];
  try {
    assert.deepEqual(Keywords.forStory(story, "es"), [{ word: "detector" }, { word: "arena", example: "Sí sale." }]);
  } finally { delete Keywords.LIST.x; }
});

test("solo en español, y nada en las historias sin lista", function () {
  assert.deepEqual(Keywords.forStory(island.stories[0], "en"), []);
  assert.deepEqual(Keywords.forStory({ id: "desert-1", sections: [] }, "es"), []);
  assert.deepEqual(Keywords.forStory({ id: "constructor", sections: [] }, "es"), []);
});
