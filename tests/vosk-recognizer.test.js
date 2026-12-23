var test = require("node:test");
var assert = require("node:assert/strict");
var VoskEngine = require("../src/vosk-recognizer.js").VoskEngine;
var Recognizer = require("../src/recognizer.js");

var FRASE = "El gato duerme en la cama.";
var tick = function () { return new Promise(function (r) { setImmediate(r); }); };
function deferred() { var d = {}; d.promise = new Promise(function (ok, no) { d.ok = ok; d.no = no; }); return d; }

function setup() {
  var w = { clock: 0, ticks: [], log: [], closed: 0, broken: 0, recs: [], mic: deferred(), model: deferred() };
  function FakeRec(rate) {
    var self = { rate: rate, on: {}, chunks: 0, finals: 0, removed: 0,
      acceptWaveform: function () { self.chunks++; },
      retrieveFinalResult: function () { self.finals++; },
      remove: function () { self.removed++; },
      say: function (text) { self.on.result({ result: { text: text } }); },
      partial: function (text) { self.on.partialresult({ result: { partial: text } }); } };
    var api = self; w.recs.push(api);
    var on = self.on; self.on = function (ev, fn) { on[ev] = fn; };
    self.say = function (text) { on.result({ result: { text: text } }); };
    self.partial = function (text) { on.partialresult({ result: { partial: text } }); };
    self.fail = function () { on.error({ error: "boom" }); };
    return self;
  }
  var io = {
    broken: function () { w.broken++; },
    openMic: function (onChunk) { w.chunk = onChunk; return w.mic.promise; },
    loadModel: function () { return w.model.promise; },
    now: function () { return w.clock; },
    every: function (ms, fn) { w.ticks.push(fn); return function () { w.ticks = w.ticks.filter(function (f) { return f !== fn; }); }; }
  };
  w.advance = function (ms) { w.clock += ms; w.ticks.slice().forEach(function (f) { f(); }); };
  w.rec = VoskEngine.session({ expected: FRASE,
    onStart: function () { w.log.push("start"); },
    onInterim: function (t) { w.log.push("interim:" + t); },
    onFinal: function (t) { w.log.push("final:" + t); },
    onError: function (c) { w.log.push("error:" + c); },
    onEnd: function () { w.log.push("end"); } }, io);
  w.grant = function () { w.mic.ok({ sampleRate: 48000, close: function () { w.closed++; } }); };
  w.ready = async function () { w.rec.start(); w.grant(); w.model.ok({ KaldiRecognizer: FakeRec }); await tick(); return w.recs[0]; };
  return w;
}

test("lectura normal: parciales acumulados, cierra por silencio y entrega en orden", async function () {
  var w = setup(), r = await w.ready();
  assert.deepEqual(w.log, ["start"]);
  assert.equal(r.rate, 48000);
  w.chunk("b1", 0); r.say("el gato");
  w.chunk("b2", 0); r.partial("duerme");
  assert.equal(w.log[w.log.length - 1], "interim:el gato duerme");
  w.advance(3000);
  assert.equal(w.closed, 1);
  assert.equal(r.finals, 1);
  w.advance(200);
  assert.equal(r.finals, 1);
  w.log.length = 0;
  r.say("duerme");                                    // respuesta final
  assert.deepEqual(w.log, ["final:el gato duerme", "end"]);
  assert.equal(r.removed, 1);
  r.say("otra");                                      // el `result` que emite remove()
  assert.equal(w.log.length, 2);
});

test("un result de un bloque pendiente se acumula y no es el final", async function () {
  var w = setup(), r = await w.ready();
  w.chunk("b1", 0); w.chunk("b2", 0);
  w.rec.finish();
  w.log.length = 0;
  r.say("el gato"); r.partial("");
  assert.deepEqual(w.log, []);
  r.say("duerme");
  assert.deepEqual(w.log, ["final:el gato duerme", "end"]);
});

test("sin respuesta final a los 10 s se entrega lo acumulado", async function () {
  var w = setup(), r = await w.ready();
  w.chunk("b1", 0); r.say("el gato");
  w.rec.finish();
  w.log.length = 0;
  w.advance(VoskEngine.DRAIN_MS);
  assert.deepEqual(w.log, ["final:el gato", "end"]);
});

test("«Listo» sin haber oído nada: solo termina", async function () {
  var w = setup(), r = await w.ready();
  w.rec.finish();
  w.log.length = 0;
  r.say("");
  assert.deepEqual(w.log, ["end"]);
});

test("finish antes de empezar: solo termina y cierra el micrófono al concederse", async function () {
  var w = setup();
  w.rec.start(); w.rec.finish();
  assert.deepEqual(w.log, ["end"]);
  w.grant(); w.model.ok({}); await tick();
  assert.equal(w.closed, 1);
  assert.deepEqual(w.log, ["end"]);
});

test("stop con el permiso pendiente: suelta el micrófono y no avisa de nada", async function () {
  var w = setup();
  w.rec.start(); w.rec.stop(); w.grant(); w.model.ok({}); await tick();
  assert.equal(w.closed, 1);
  assert.deepEqual(w.log, []);
});

test("errores del micrófono", async function () {
  var w = setup();
  w.rec.start(); w.mic.no({ name: "NotAllowedError" }); await tick();
  assert.deepEqual(w.log, ["error:not-allowed", "end"]);
  var w2 = setup();
  w2.rec.start(); w2.mic.no({ name: "NotFoundError" }); await tick();
  assert.deepEqual(w2.log, ["error:other", "end"]);
});

test("el modelo falla o no responde: error y micrófono cerrado", async function () {
  var w = setup();
  w.rec.start(); w.grant(); w.model.no(new Error("x")); await tick();
  assert.deepEqual(w.log, ["error:other", "end"]);
  assert.equal(w.closed, 1);
  var w2 = setup();
  w2.rec.start(); w2.grant(); await tick();
  w2.advance(VoskEngine.LOAD_MS);
  assert.deepEqual(w2.log, ["error:other", "end"]);
  assert.equal(w2.closed, 1);
});

test("Recognizer: el motor cuenta como soportado y la fábrica de pruebas manda", function () {
  assert.equal(Recognizer.isSupported(), false);
  Recognizer.setEngine(function () { return "motor"; });
  assert.equal(Recognizer.isSupported(), true);
  assert.equal(Recognizer.create({}), "motor");
  Recognizer.setFactory(function () { return "fábrica"; });
  assert.equal(Recognizer.create({}), "fábrica");
  Recognizer.setFactory(null); Recognizer.setEngine(null);
  assert.equal(Recognizer.isSupported(), false);
});

test("un error del reconocedor sin texto: falla y se abandona el motor", async function () {
  var w = setup(), r = await w.ready();
  w.chunk("b1", 0); r.fail();
  assert.deepEqual(w.log.slice(1), ["error:other", "end"]);
  assert.equal(w.broken, 1);
  assert.equal(w.closed, 1);
});

test("un error del reconocedor con texto ya oído: se entrega y se abandona el motor", async function () {
  var w = setup(), r = await w.ready();
  w.chunk("b1", 0); r.say("el gato"); w.chunk("b2", 0); w.log.length = 0; r.fail();
  assert.deepEqual(w.log, ["final:el gato", "end"]);
  assert.equal(w.broken, 1);
});

test("«Listo» con el reconocedor muerto: a los 10 s falla y se abandona el motor", async function () {
  var w = setup(); await w.ready();
  w.chunk("b1", 0); w.rec.finish(); w.log.length = 0;
  w.advance(VoskEngine.DRAIN_MS);
  assert.deepEqual(w.log, ["error:other", "end"]);
  assert.equal(w.broken, 1);
});

test("un reconocedor lento que sigue respondiendo no se da por muerto", async function () {
  var w = setup(), r = await w.ready();
  w.chunk("b1", 0); w.chunk("b2", 0); w.chunk("b3", 0); w.rec.finish(); w.log.length = 0;
  w.advance(VoskEngine.DRAIN_MS - 1000); r.say("el");
  w.advance(VoskEngine.DRAIN_MS - 1000); r.say("gato");
  w.advance(VoskEngine.DRAIN_MS - 1000); r.partial("");
  assert.deepEqual(w.log, []);
  r.say("duerme");
  assert.deepEqual(w.log, ["final:el gato duerme", "end"]);
  assert.equal(w.broken, 0);
});
