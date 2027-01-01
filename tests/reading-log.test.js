var test = require("node:test");
var assert = require("node:assert/strict");
var Log = require("../src/reading-log.js");

var INFO = { id: "s1", story: "a", lang: "es", mode: "practice", day: "2026-1-5", first: true, asr: true };

test("ensureLog crea el registro y repara solo lo inservible", function () {
  var g = {};
  assert.deepEqual(Log.ensureLog(g), { v: 1, sessions: [] });
  var bad = { log: { v: 1, sessions: [null, 7, { id: "x", units: [] }, { id: "y" }] } };
  assert.deepEqual(Log.ensureLog(bad).sessions.map(function (s) { return s.id; }), ["x"]);
  assert.deepEqual(Log.ensureLog({ log: "roto" }), { v: 1, sessions: [] });
});

test("ensureLog no toca un registro de una versión posterior", function () {
  var g = { log: { v: 2, otra: 1 } };
  assert.equal(Log.ensureLog(g), null);
  assert.deepEqual(g.log, { v: 2, otra: 1 });
});

test("startSession: el mismo id retoma la sesión", function () {
  var log = Log.ensureLog({});
  var a = Log.startSession(log, INFO);
  assert.deepEqual(a, Object.assign({}, INFO, { done: false, void: false, rating: null, units: [] }));
  assert.equal(Log.startSession(log, INFO), a);
  assert.equal(log.sessions.length, 1);
});

test("isNewStory tiene en cuenta lo leído antes del registro", function () {
  assert.equal(Log.isNewStory({}, "a"), true);
  assert.equal(Log.isNewStory({ finished: { a: true } }, "a"), false);
  assert.equal(Log.isNewStory({ practice: { sessions: [{ storyId: "a" }] } }, "a"), false);
  assert.equal(Log.isNewStory({ practice: { resumes: { a: {} } } }, "a"), false);
  assert.equal(Log.isNewStory({ practice: { resume: { storyId: "a" } } }, "a"), false);
  var g = {}; Log.startSession(Log.ensureLog(g), INFO);
  assert.equal(Log.isNewStory(g, "a"), false);
});

test("hashText: estable ante espacios y distinta si cambia el texto", function () {
  assert.match(Log.hashText("El sol sale."), /^[0-9a-f]{8}$/);
  assert.equal(Log.hashText("  El sol   sale. "), Log.hashText("El sol sale."));
  assert.notEqual(Log.hashText("El sol sale."), Log.hashText("El sol sale!"));
});

function session() { return Log.startSession(Log.ensureLog({}), INFO); }

test("sentenceOutcome: quién cerró la frase", function () {
  assert.deepEqual(Log.sentenceOutcome("app", 1), { src: "asr", out: "first" });
  assert.deepEqual(Log.sentenceOutcome("app", 2), { src: "asr", out: "reread" });
  assert.deepEqual(Log.sentenceOutcome("adult", 0), { src: "adult", out: "adult" });
  assert.deepEqual(Log.sentenceOutcome("next", 1), { src: "asr", out: "doubt" });
  assert.deepEqual(Log.sentenceOutcome("next", 0), { src: "button", out: "unknown" });
});

test("putUnit guarda solo lo permitido: nada de transcripciones ni horas", function () {
  var s = session();
  assert.equal(Log.putUnit(s, { k: "s", sec: 0, i: 0, h: "0", w: 4, n: 1, out: "first", src: "asr",
    sup: ["audio", "otra"], miss: [], ms: 900, heard: "lo dicho", at: 123 }), true);
  assert.deepEqual(s.units[0], { k: "s", sec: 0, i: 0, h: "0", w: 4, n: 1, out: "first", src: "asr",
    sup: ["audio"], miss: [], ms: 900 });
});

test("putUnit no duplica y rechaza tipos desconocidos", function () {
  var s = session();
  Log.putUnit(s, { k: "q", sec: 0, i: 0, type: "quiz", ok: false });
  assert.equal(Log.putUnit(s, { k: "q", sec: 0, i: 0, type: "quiz", ok: true }), false);
  assert.equal(Log.putUnit(s, { k: "r", sec: 0 }), true);
  assert.equal(Log.putUnit(s, { k: "r", sec: 0 }), false);
  assert.equal(Log.putUnit(s, { k: "z", sec: 0 }), false);
  assert.deepEqual(s.units, [{ k: "q", sec: 0, i: 0, type: "quiz", ok: false, sup: [] }, { k: "r", sec: 0, sup: [] }]);
});

function filled(ids, n) {
  var log = Log.ensureLog({});
  ids.forEach(function (id) {
    var s = Log.startSession(log, Object.assign({}, INFO, { id: id }));
    for (var i = 0; i < n; i++) Log.putUnit(s, { k: "q", sec: 0, i: i, type: "quiz", ok: true });
  });
  return log;
}
var ids = function (log) { return log.sessions.map(function (s) { return s.id; }); };

test("prune borra sesiones enteras, las más antiguas primero", function () {
  var log = filled(["a", "b", "c"], 4);
  Log.prune(log, null, 9);
  assert.deepEqual(ids(log), ["b", "c"]);
  assert.equal(log.sessions[0].units.length, 4);
});

test("prune conserva la sesión en curso aunque sea la más antigua", function () {
  var log = filled(["a", "b", "c"], 4);
  Log.prune(log, "a", 9);
  assert.deepEqual(ids(log), ["a", "c"]);
});

test("prune quita las sesiones vacías salvo la última y la en curso", function () {
  var log = filled(["a", "b", "c", "d"], 0);
  Log.prune(log, "b");
  assert.deepEqual(ids(log), ["b", "d"]);
});

test("el límite de eventos cabe en 400 KB", function () {
  assert.equal(Log.MAX_UNITS, 2000);
  var log = Log.ensureLog({}), s = Log.startSession(log, INFO);
  for (var i = 0; i < Log.MAX_UNITS; i++)
    Log.putUnit(s, { k: "s", sec: 3, i: i, h: "a1b2c3d4", w: 14, n: 2, out: "modeled", src: "asr",
      sup: ["audio", "model"], miss: ["mariposa", "cofre"], ms: 54000 });
  assert.ok(JSON.stringify(log).length < 400 * 1024);
});

test("setVoid y setRating", function () {
  var log = filled(["a"], 1);
  assert.equal(Log.setVoid(log, "a", true), true);
  assert.equal(log.sessions[0].void, true);
  assert.equal(Log.setRating(log, "a", "groups"), true);
  assert.equal(Log.setRating(log, "a", "rápido"), false);
  assert.equal(Log.setRating(log, "zz", "words"), false);
  Log.startSession(log, Object.assign({}, INFO, { id: "r", mode: "read" }));
  assert.equal(Log.setRating(log, "r", "words"), false);
});

test("metrics: cuenta desde los eventos, con lo no determinado aparte", function () {
  var log = Log.ensureLog({}), s = Log.startSession(log, INFO);
  var f = function (i, out, src, sup, miss) {
    Log.putUnit(s, { k: "s", sec: 0, i: i, out: out, src: src, sup: sup, miss: miss });
  };
  f(0, "first", "asr", []); f(1, "reread", "asr", []); f(2, "first", "asr", ["audio"]);
  f(3, "modeled", "asr", ["model"], ["cofre"]); f(4, "unknown", "button", []);
  f(5, "doubt", "asr", []); f(6, "adult", "adult", []); f(7, "adult", "adult", ["audio"]);
  Log.putUnit(s, { k: "q", sec: 0, i: 0, type: "quiz", ok: true });
  Log.putUnit(s, { k: "q", sec: 0, i: 1, type: "vocab", ok: false, sup: ["text"] });
  Log.putUnit(s, { k: "q", sec: 0, i: 2, type: "predict" });
  Log.setRating(log, "s1", "groups");
  var m = Log.metrics(log);
  assert.deepEqual(m.sentences, { total: 8, accepted: { alone: 2, supported: 1 },
    adult: { alone: 1, supported: 1 }, doubt: 2, undetermined: 1, firstTry: 1 });
  assert.deepEqual(m.miss, { cofre: 1 });
  assert.deepEqual(m.questions.comprehension, { alone: { ok: 1, n: 1 }, supported: { ok: 0, n: 0 } });
  assert.deepEqual(m.questions.vocab, { alone: { ok: 0, n: 0 }, supported: { ok: 0, n: 1 } });
  assert.deepEqual(m.ratings, [{ id: "s1", day: "2026-1-5", rating: "groups" }]);
});

test("metrics: excluye anuladas, filtra textos nuevos y no falla con datos raros", function () {
  var log = filled(["a", "b"], 1);
  Log.setVoid(log, "a", true);
  log.sessions[1].first = false;
  log.sessions[1].units.push(null, { k: "q" });
  assert.equal(Log.metrics(log).questions.comprehension.alone.n, 1);
  assert.equal(Log.metrics(log, { onlyFirst: true }).questions.comprehension.alone.n, 0);
  assert.equal(Log.metrics(null).sentences.total, 0);
});

test("skillOf", function () {
  assert.equal(Log.skillOf("spellfix"), "spelling");
  assert.equal(Log.skillOf("wordimage"), "vocab");
  assert.equal(Log.skillOf("detector"), "comprehension");
});

test("isNewStory y metrics no fallan con datos dañados o de otra versión", function () {
  assert.equal(Log.isNewStory({ log: { v: 2, sessions: {} } }, "a"), true);
  assert.equal(Log.isNewStory({ practice: { sessions: [null] } }, "a"), true);
  assert.equal(Log.isNewStory({ practice: { sessions: {} } }, "a"), true);
  assert.equal(Log.metrics({ sessions: {} }).sentences.total, 0);
  var log = { v: 1, sessions: [{ id: "x", units: [{ k: "s", src: "asr", miss: "cofre" }] }] };
  assert.deepEqual(Log.metrics(log).miss, {});
});

test("una historia abierta no vuelve a ser nueva al recortar su sesión", function () {
  var g = {}, log = Log.ensureLog(g);
  Log.startSession(log, INFO);
  Log.startSession(log, Object.assign({}, INFO, { id: "s2", story: "b" }));
  Log.prune(log);
  assert.deepEqual(ids(log), ["s2"]);
  assert.equal(Log.isNewStory(g, "a"), false);
  assert.equal(Log.isNewStory(g, "c"), true);
});

var OPEN = { story: "a", lang: "es", mode: "practice", day: "2026-1-5", asr: true };

test("newId: aleatorio y sin marca de tiempo", function () {
  assert.match(Log.newId(), /^[a-z0-9]{16}$/);
  assert.equal(Log.newId(function () { return 0; }), "aaaaaaaaaaaaaaaa");
});

test("open: first solo la primera vez; el mismo id retoma", function () {
  var g = {}, a = Log.open(g, OPEN);
  assert.equal(g.log.sessions[0].first, true);
  assert.equal(Log.open(g, Object.assign({ id: a }, OPEN)), a);
  assert.equal(g.log.sessions.length, 1);
  Log.open(g, OPEN);
  assert.equal(g.log.sessions[1].first, false);
});

test("record y finish; sin registro utilizable no hacen nada", function () {
  var g = {}, id = Log.open(g, OPEN);
  assert.equal(Log.record(g, id, { k: "r", sec: 0 }), true);
  assert.equal(Log.record(g, id, { k: "r", sec: 0 }), false);
  assert.equal(Log.finish(g, id), true);
  assert.equal(g.log.sessions[0].done, true);
  var newer = { log: { v: 2 } };
  assert.equal(Log.open(newer, OPEN), null);
  assert.equal(Log.record(newer, null, { k: "r", sec: 0 }), false);
  assert.deepEqual(newer.log, { v: 2 });
});

test("sentenceUnit y askWord: la palabra pedida cuenta como apoyo y no cambia el resultado", function () {
  var t = Log.newTrack(); t.n = 1;
  Log.askWord(t, "cofre"); Log.askWord(t, "cofre");
  var u = Log.sentenceUnit(t, { sec: 0, i: 1, text: "El sol sale.", w: 3, ms: 800, by: "app" });
  assert.equal(u.out, "first"); assert.equal(u.src, "asr");
  assert.deepEqual(u.sup, ["model"]); assert.deepEqual(u.miss, ["cofre"]);
  assert.equal(u.h, Log.hashText("El sol sale."));
});

test("questionUnit: predecir sin ok; texto fácil como apoyo", function () {
  var t = Log.newTrack(); Log.mark(t, "hint");
  var u = Log.questionUnit(t, { sec: 1, i: 0, type: "predict", text: "¿Qué pasará?", easy: true });
  assert.equal("ok" in u, false);
  assert.deepEqual(u.sup, ["hint", "easy"]);
  assert.deepEqual(t.sup, ["hint"]);
  assert.equal(Log.questionUnit(t, { sec: 1, i: 0, type: "quiz", text: "x", ok: false }).ok, false);
});

var Calendar = require("../src/calendar.js");

function logWith(list) {
  var log = Log.ensureLog({});
  list.forEach(function (x, n) {
    var s = Log.startSession(log, Object.assign({}, INFO, { id: "n" + n }, x));
    if (!x.empty) Log.putUnit(s, { k: "q", sec: 0, i: 0, type: "quiz", ok: true });
    if (x.voided) Log.setVoid(log, s.id, true);
  });
  return log;
}

test("report: semanas y sesiones, lo reciente primero, sin contar anuladas ni vacías", function () {
  var r = Log.report(logWith([
    { day: "2026-11-2" }, { day: "2026-11-9" }, { day: "2026-11-16" }, { day: "2026-11-23" },
    { day: "2026-12-21", first: false }, { day: "2026-12-22", voided: true }, { day: "2026-12-22", empty: true }
  ]), Calendar.weekStart);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].weeks.map(function (w) { return w.week; }), ["2026-12-21", "2026-11-23", "2026-11-16", "2026-11-9"]);
  assert.equal(r[0].weeks[0].all.questions.comprehension.alone.n, 1);
  assert.equal(r[0].weeks[0].first.questions.comprehension.alone.n, 0);
  assert.deepEqual(r[0].sessions.map(function (s) { return s.id; }).slice(0, 2), ["n5", "n4"]);
  assert.equal(r[0].sessions[0].void, true);
  assert.equal(r[0].sessions[0].metrics.questions.comprehension.alone.n, 1);
});

test("report: separa idiomas y tolera registros vacíos o ajenos", function () {
  var r = Log.report(logWith([{ day: "2026-12-1", lang: "es" }, { day: "2026-12-2", lang: "en" }]), Calendar.weekStart);
  assert.deepEqual(r.map(function (x) { return x.lang; }), ["en", "es"]);
  assert.equal(r[0].weeks[0].all.questions.comprehension.alone.n, 1);
  assert.deepEqual(Log.report({ v: 1, sessions: [] }, Calendar.weekStart), []);
  assert.deepEqual(Log.report(null, Calendar.weekStart), []);
});

test("sílabas y audio: se anota cuáles se oyeron", function () {
  var t = Log.newTrack();
  Log.seeSyllables(t, "cofre");
  assert.deepEqual([t.miss, t.said, t.sup], [["cofre"], [], ["syl"]]);
  Log.askWord(t, "cofre");
  assert.deepEqual([t.miss, t.said, t.sup], [["cofre"], ["cofre"], ["syl", "model"]]);
});

test("pausa de la versión anterior (sin said): lo ya pedido sigue contando como oído", function () {
  var info = { sec: 0, i: 0, text: "El mar.", w: 2, ms: 1, by: "next" };
  var old = function () { return { sup: ["model"], n: 1, miss: ["mar"] }; };
  assert.deepEqual(Log.sentenceUnit(old(), info).said, ["mar"]);
  var t = old(); Log.seeSyllables(t, "cofre");
  assert.deepEqual([t.said, t.miss], [["mar"], ["mar", "cofre"]]);
});

test("el registro guarda said y syl; ver sílabas es con apoyo", function () {
  var t = Log.newTrack(); t.n = 1; Log.seeSyllables(t, "cofre");
  var log = Log.ensureLog({}), s = Log.startSession(log, INFO);
  Log.putUnit(s, Log.sentenceUnit(t, { sec: 0, i: 0, text: "El cofre.", w: 2, ms: 1, by: "app" }));
  assert.deepEqual([s.units[0].said, s.units[0].sup], [[], ["syl"]]);
  assert.equal(Log.metrics(log).sentences.accepted.supported, 1);
});

test("metrics: oídas aparte; un evento sin said cuenta todas como oídas", function () {
  var log = Log.ensureLog({}), s = Log.startSession(log, INFO);
  Log.putUnit(s, { k: "s", sec: 0, i: 0, src: "asr", out: "doubt", miss: ["a", "b"], said: ["b"] });
  Log.putUnit(s, { k: "s", sec: 0, i: 1, src: "asr", out: "doubt", miss: ["c"] });
  var m = Log.metrics(log);
  assert.deepEqual(m.miss, { a: 1, b: 1, c: 1 });
  assert.deepEqual(m.heard, { b: 1, c: 1 });
});

function withQuestion(ok) {
  var game = {}, id = Log.open(game, { id: "s9", story: "a", lang: "es", mode: "silent", day: "2026-1-5", asr: false });
  Log.record(game, id, Log.questionUnit(Log.newTrack(), { sec: 0, i: 1, type: "quiz", text: "¿Qué?", ok: ok }));
  return { game: game, id: id, unit: function () { return game.log.sessions[0].units[0]; } };
}

test("el segundo intento se anota aparte y el primero no cambia", function () {
  var q = withQuestion(false);
  assert.equal(Log.second(q.game, q.id, { sec: 0, i: 1, ok: true }), true);
  assert.equal(q.unit().ok, false);
  assert.equal(q.unit().ok2, true);
  var m = Log.metrics(q.game.log);
  assert.deepEqual(m.questions.comprehension, { alone: { ok: 0, n: 1 }, supported: { ok: 0, n: 0 } });
  assert.deepEqual(m.second, { ok: 1, n: 1 });
});

test("solo hay un segundo intento, y solo tras un primero fallado", function () {
  var q = withQuestion(false);
  Log.second(q.game, q.id, { sec: 0, i: 1, ok: false });
  assert.equal(Log.second(q.game, q.id, { sec: 0, i: 1, ok: true }), false);
  assert.equal(q.unit().ok2, false);
  var right = withQuestion(true);
  assert.equal(Log.second(right.game, right.id, { sec: 0, i: 1, ok: true }), false);
  assert.equal("ok2" in right.unit(), false);
  assert.equal(Log.second(right.game, right.id, { sec: 5, i: 5, ok: true }), false);
});

test("un registro sin segundos intentos se lee igual", function () {
  var m = Log.metrics(withQuestion(false).game.log);
  assert.deepEqual(m.second, { ok: 0, n: 0 });
  assert.deepEqual(m.questions.comprehension.alone, { ok: 0, n: 1 });
});

test("markPre: anota que se leyó tras ver las palabras clave, sin tocar lo demás", function () {
  var game = {}, id = Log.open(game, { id: "s9", story: "a", lang: "es", mode: "silent", day: "2026-1-5", asr: false });
  assert.equal(Log.markPre(game, id), true);
  assert.equal(game.log.sessions[0].pre, true);
  assert.equal(Log.markPre(game, "otra"), false);
});
