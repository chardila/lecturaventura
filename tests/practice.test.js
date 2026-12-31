var test = require("node:test");
var assert = require("node:assert/strict");
var Practice = require("../src/practice.js");
var loadContent = require("./helpers/load-content.js");

test("splitSentences: frases simples", function () {
  assert.deepEqual(
    Practice.splitSentences("Mira camina por la playa. Bajo el brazo lleva a Wali, su ballena de peluche. ¡Es una botella!"),
    ["Mira camina por la playa.", "Bajo el brazo lleva a Wali, su ballena de peluche.", "¡Es una botella!"]);
});

test("splitSentences: diálogo con rayas", function () {
  assert.deepEqual(
    Practice.splitSentences("—Mi barco ha desaparecido —suspira—. Necesito a alguien valiente. —¡Yo no fui! —grita—. Mira hacia arriba."),
    ["—Mi barco ha desaparecido —suspira—.", "Necesito a alguien valiente.", "—¡Yo no fui! —grita—.", "Mira hacia arriba."]);
});

test("splitSentences: comillas angulares", function () {
  assert.deepEqual(
    Practice.splitSentences("Al lado dice: «Camina veinte pasos hacia el este». Mira sonríe."),
    ["Al lado dice: «Camina veinte pasos hacia el este».", "Mira sonríe."]);
});

test("splitSentences: puntos suspensivos no cortan", function () {
  assert.deepEqual(
    Practice.splitSentences("Mira cuenta: uno, dos, tres… ¡veinte! Frente a ella hay una cueva."),
    ["Mira cuenta: uno, dos, tres… ¡veinte!", "Frente a ella hay una cueva."]);
});

test("splitSentences: vacío y sin punto", function () {
  assert.deepEqual(Practice.splitSentences("   "), []);
  assert.deepEqual(Practice.splitSentences("Hola mundo"), ["Hola mundo"]);
});

test("splitSentences: contenido real se reconstruye entero", function () {
  var n = 0;
  loadContent().worlds.forEach(function (w) {
    w.stories.forEach(function (s) {
      s.sections.forEach(function (sec) {
        if (!sec.text || !sec.text.es) return;
        var sents = Practice.splitSentences(sec.text.es);
        assert.equal(sents.join(" "), sec.text.es.replace(/\s+/g, " ").trim(), s.id);
        sents.forEach(function (x) { assert.ok(x.length > 0); });
        n++;
      });
    });
  });
  assert.ok(n >= 15);
});

test("normalizeWords", function () {
  assert.deepEqual(Practice.normalizeWords("—¡Ven, Mira! —grita Antón."), ["ven", "mira", "grita", "anton"]);
  assert.deepEqual(Practice.normalizeWords("El año"), ["el", "año"]);
});

test("phoneticKey: equivalentes y distintas", function () {
  [["vaca", "baca"], ["casa", "caza"], ["hola", "ola"], ["calle", "caye"], ["queso", "keso"], ["gente", "jente"]]
    .forEach(function (p) { assert.equal(Practice.phoneticKey(p[0]), Practice.phoneticKey(p[1]), p.join("/")); });
  [["gato", "pato"], ["cama", "casa"], ["guerra", "jerra"]]
    .forEach(function (p) { assert.notEqual(Practice.phoneticKey(p[0]), Practice.phoneticKey(p[1]), p.join("/")); });
});

var CAMA = "El gato duerme en la cama.";

test("alignReading: lectura correcta", function () {
  var r = Practice.alignReading(CAMA, "el gato duerme en la cama");
  assert.equal(r.allOk, true);
  assert.equal(r.words.length, 6);
  assert.ok(r.words.every(function (w) { return w.ok; }));
});

test("alignReading: palabra omitida (las de ≤2 letras se perdonan)", function () {
  var r = Practice.alignReading("La oruga come y come.", "la oruga come");
  assert.equal(r.allOk, false);
  assert.deepEqual(r.words[4], { text: "come.", ok: false });
  assert.equal(r.words[3].ok, true);
});

test("alignReading: omitir «no» se marca aunque sea corta, porque invierte la frase", function () {
  var r = Practice.alignReading("No quiero salir hoy.", "quiero salir hoy");
  assert.equal(r.allOk, false);
  assert.deepEqual(r.words[0], { text: "No", ok: false });
  assert.equal(Practice.alignReading("Dijo que ¡no!", "dijo que").allOk, false);
  assert.equal(Practice.alignReading("No quiero salir hoy.", "no quiero salir hoy").allOk, true);
  // Las demás palabras cortas se siguen perdonando.
  assert.equal(Practice.alignReading("El sol se ve.", "sol ve").allOk, true);
});

test("alignReading: adivinar cama por casa se marca", function () {
  var r = Practice.alignReading(CAMA, "el gato duerme en la casa");
  assert.equal(r.allOk, false);
  assert.equal(r.words[5].ok, false);
  assert.equal(r.words.filter(function (w) { return !w.ok; }).length, 1);
});

test("alignReading: ruido del reconocedor en palabras largas", function () {
  assert.equal(Practice.alignReading("Vio una estrella.", "vio una estrela").allOk, true);
});

test("alignReading: repeticiones y palabras extra", function () {
  assert.equal(Practice.alignReading(CAMA, "el el gato gato duerme en la la cama").allOk, true);
});

test("alignReading: desorden", function () {
  assert.equal(Practice.alignReading(CAMA, "cama la en duerme gato el").allOk, false);
});

test("alignReading: puntuación y diálogo", function () {
  assert.equal(Practice.alignReading("—¡Ven, Mira! —grita Antón.", "ven mira grita anton").allOk, true);
});

test("alignReading: homófonos", function () {
  assert.equal(Practice.alignReading("La casa es grande.", "la caza es grande").allOk, true);
});

test("alignReading: silencio", function () {
  ["", "   "].forEach(function (h) {
    var r = Practice.alignReading(CAMA, h);
    assert.equal(r.unheard, true);
    assert.equal(r.allOk, false);
    assert.ok(r.words.every(function (w) { return !w.ok; }));
  });
});

test("decideNext: nunca obliga; acepta, duda o no oyó", function () {
  var good = Practice.alignReading("El sol.", "el sol"), bad = Practice.alignReading("El sol.", "el pan");
  assert.equal(Practice.decideNext(good), "accept");
  assert.equal(Practice.decideNext(bad), "doubt");
  assert.equal(Practice.decideNext(Practice.alignReading("El sol.", "")), "again");
});

test("métricas: wpm y pausa", function () {
  assert.equal(Practice.wordsPerMinute(30, 30000), 60);
  assert.equal(Practice.wordsPerMinute(10, 0), 0);
  assert.equal(Practice.PAUSE_AFTER_MS, 600000);
  assert.equal(Practice.shouldOfferPause(599999), false);
  assert.equal(Practice.shouldOfferPause(600000), true);
});

test("palabras difíciles", function () {
  var base = {};
  assert.deepEqual(Practice.mergeDifficult(base, ["bahía", "bahía", "oruga"]), { bahía: 2, oruga: 1 });
  assert.deepEqual(base, {});
  assert.deepEqual(Practice.mergeDifficult({ oruga: 1 }, ["Oruga."]), { oruga: 2 });
});

test("orden y desbloqueo de historias", function () {
  function st(id, n) { return { id: id, sections: [{ text: { es: new Array(n + 1).join("a ").trim() } }] }; }
  assert.deepEqual(Practice.orderStoriesByWords([st("x", 40), st("y", 10), st("z", 25)], "es"), ["y", "z", "x"]);
  var ids = ["a", "b", "c", "d", "e"];
  assert.deepEqual(Practice.unlockedStoryIds(ids, []), ["a", "b", "c"]);
  assert.deepEqual(Practice.unlockedStoryIds(ids, ["a"]), ["a", "b", "c", "d"]);
  assert.equal(Practice.unlockedStoryIds(ids, ["a", "a", "x"]).length, 4);
});

test("syllabify", function () {
  var table = {
    "bahía": ["ba", "hí", "a"], "mariposa": ["ma", "ri", "po", "sa"], "escondidas": ["es", "con", "di", "das"],
    "estrella": ["es", "tre", "lla"], "perezoso": ["pe", "re", "zo", "so"], "cohete": ["co", "he", "te"],
    "cueva": ["cue", "va"], "brújula": ["brú", "ju", "la"], "oruga": ["o", "ru", "ga"], "a": ["a"],
    "queso": ["que", "so"], "guerra": ["gue", "rra"], "rey": ["rey"]
  };
  Object.keys(table).forEach(function (w) { assert.deepEqual(Practice.syllabify(w), table[w], w); });
  assert.deepEqual(Practice.syllabify("xyz"), ["xyz"]);
  assert.deepEqual(Practice.syllabify(""), []);
});

test("Recognizer", function () {
  var Recognizer = require("../src/recognizer.js");
  assert.equal(Recognizer.mapError("not-allowed"), "not-allowed");
  assert.equal(Recognizer.mapError("service-not-allowed"), "not-allowed");
  assert.equal(Recognizer.mapError("no-speech"), "no-speech");
  assert.equal(Recognizer.mapError("aborted"), "aborted");
  assert.equal(Recognizer.mapError("audio-capture"), "other");
  assert.equal(Recognizer.isSupported(), false);
  var fake = { start: function () {}, stop: function () {} };
  Recognizer.setFactory(function () { return fake; });
  assert.equal(Recognizer.create({}), fake);
  Recognizer.setFactory(null);
});

test("Recognizer: si start() falla, avisa el error y también el final", function () {
  var Recognizer = require("../src/recognizer.js");
  var events = [];
  global.window = { SpeechRecognition: function () { this.start = function () { throw new Error("ocupado"); }; } };
  Recognizer.setFactory(null);
  try {
    Recognizer.create({
      lang: "es-CO",
      onError: function (code) { events.push("error:" + code); },
      onEnd: function () { events.push("end"); }
    }).start();
  } finally { delete global.window; }
  assert.deepEqual(events, ["error:other", "end"]);
});

test("tallySentence: una frase escuchada suma sus palabras y su tiempo", function () {
  var s = { words: 10, readMs: 5000, unverified: 0, sentMs: 2000 };
  Practice.tallySentence(s, 4, true);
  assert.deepEqual(s, { words: 14, readMs: 7000, unverified: 0, sentMs: 0 });
});

test("tallySentence: «Ya la leímos» no suma palabras ni tiempo de lectura", function () {
  var s = { words: 10, readMs: 5000, unverified: 0, sentMs: 2000 };
  Practice.tallySentence(s, 4, false);
  assert.deepEqual(s, { words: 10, readMs: 5000, unverified: 4, sentMs: 0 });
});

function sess(extra) {
  return Object.assign({ story: { id: "s1" }, si: 0, sn: 1, sentDone: 1, sentClosed: false, phase: "read",
    words: 5, readMs: 900, unverified: 0, helped: ["cofre"], rereads: 0, correct: 0, answered: 0 }, extra);
}

test("migratePauses: la pausa única anterior pasa a la lista por historia", function () {
  var p = { resume: { storyId: "a", si: 1, sn: 2 } };
  Practice.migratePauses(p);
  assert.deepEqual(p.resumes, { a: { storyId: "a", si: 1, sn: 2 } });
  assert.equal(p.resume, null);
  Practice.migratePauses(p);
  assert.deepEqual(Object.keys(p.resumes), ["a"]);
});

test("snapshot: guarda dónde retomar", function () {
  var r = Practice.snapshot(sess({}));
  assert.equal(r.storyId, "s1"); assert.equal(r.sn, 1); assert.equal(r.words, 5);
  assert.notEqual(r.helped, undefined);
});

test("snapshot: una frase ya cerrada no se repite al volver", function () {
  assert.equal(Practice.snapshot(sess({ sentClosed: true })).sn, 2);
});

test("snapshot: a mitad de las preguntas guarda la siguiente sin responder y lo ya contado", function () {
  var base = { phase: "tasks", ti: 1, correct: 3, answered: 4, coins: 20, stars: 1, surpriseUsed: true };
  var r = Practice.snapshot(sess(base));
  assert.equal(r.ti, 1); assert.equal(r.correct, 3); assert.equal(r.answered, 4);
  ["coins", "stars", "surpriseUsed"].forEach(function (k) { assert.equal(k in r, false, k); });
  base.taskClosed = true;                       // respondida, sin pulsar «Siguiente»
  assert.equal(Practice.snapshot(sess(base)).ti, 2);
});

test("snapshot: leyendo no hay preguntas que saltar", function () {
  assert.equal(Practice.snapshot(sess({ ti: 2, taskClosed: true })).ti, 0);
});

test("snapshot: nada que guardar sin avance o con la historia terminada", function () {
  assert.equal(Practice.snapshot(sess({ sentDone: 0 })), null);
  assert.equal(Practice.snapshot(sess({ done: true })), null);
});

test("snapshot: conserva la sesión del registro y los apoyos en curso", function () {
  var track = { sup: ["audio"], n: 1, miss: [] };
  var r = Practice.snapshot(sess({ logId: "abc", track: track }));
  assert.equal(r.logId, "abc");
  assert.deepEqual(r.track, track);
  track.sup.push("model");
  assert.deepEqual(r.track.sup, ["audio"]);
  assert.equal(Practice.snapshot(sess({})).track, null);
});

test("snapshot: un apoyo en la primera frase ya merece guardar la pausa", function () {
  var first = function (track) { return Practice.snapshot(sess({ sn: 0, sentDone: 0, track: track })); };
  assert.equal(first({ sup: ["audio"], n: 0, miss: [] }).sn, 0);
  assert.notEqual(first({ sup: [], n: 1, miss: [] }), null);
  assert.notEqual(first({ sup: [], n: 0, miss: ["sol"] }), null);
  assert.equal(first({ sup: [], n: 0, miss: [] }), null);
});

test("syllableText: conserva mayúsculas y signos", function () {
  assert.equal(Practice.syllableText("¡Astronauta!"), "¡As·tro·nau·ta!");
  assert.equal(Practice.syllableText("tranquilo."), "tran·qui·lo.");
});

test("syllableText: null si es monosílaba o no es una palabra de letras", function () {
  ["sol,", "hay", "tic-tac", "3", ""].forEach(function (w) { assert.equal(Practice.syllableText(w), null, w); });
});

test("hintStep: primero sílabas; después, o si no hay sílabas, suena", function () {
  assert.equal(Practice.hintStep("Karim", false, false), "syllables");
  assert.equal(Practice.hintStep("Karim", true, false), "say");
  assert.equal(Practice.hintStep("Karim", false, true), "say");     // p. ej. la misma palabra, otra vez
  assert.equal(Practice.hintStep("sol", false, false), "say");
});

test("syllabify: dos vocales cerradas van juntas aunque lleven tilde", function () {
  assert.deepEqual(Practice.syllabify("fluía"), ["fluí", "a"]);
  assert.deepEqual(Practice.syllabify("cuídate"), ["cuí", "da", "te"]);
  assert.deepEqual(Practice.syllabify("día"), ["dí", "a"]);
});

test("snapshot: conserva el primer fallo de la pregunta sin cerrar", function () {
  var miss = { si: 0, ti: 1, choice: "Un carro" };
  var r = Practice.snapshot(sess({ phase: "tasks", ti: 1, firstMiss: miss }));
  assert.deepEqual(r.firstMiss, miss);
  assert.notEqual(r.firstMiss, miss);
  assert.equal(r.ti, 1);
  assert.equal(Practice.snapshot(sess({})).firstMiss, null);
});
