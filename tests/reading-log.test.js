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
