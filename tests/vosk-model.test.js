var test = require("node:test");
var assert = require("node:assert/strict");
var VoskModel = require("../src/vosk-recognizer.js").VoskModel;

test("storageKey: la marca de modelo extraído que deja vosk-browser", function () {
  assert.equal(VoskModel.storageKey("https://a.b/voz/m-1.tar.gz"), "/vosk/https___a_b_voz_m_1_tar_gz/extracted.ok");
});

test("available: sin navegador no hay reconocimiento en la página", function () {
  assert.equal(VoskModel.available(), false);
});

test("isInstalled: sin IndexedDB no hay modelo", async function () {
  assert.equal(await VoskModel.isInstalled(), false);
});

// Navegador falso: IndexedDB con o sin el modelo, o bloqueada, y la clase Model de la librería.
function fakeBrowser() {
  var w = { installed: true, blocked: false, models: [] };
  function soon(req, extra) { setImmediate(function () { Object.assign(req, extra); if (req.onsuccess) req.onsuccess(); }); return req; }
  var idb = {
    open: function () {
      var req = {};
      if (w.blocked) return req;                       // espera detrás de un borrado pendiente
      return soon(req, { result: { close: function () {}, objectStoreNames: { contains: function () { return true; } },
        transaction: function () { return { objectStore: function () { return {
          getKey: function () { return soon({}, { result: w.installed ? "k" : undefined }); } }; } }; } } });
    },
    deleteDatabase: function () { w.installed = false; return soon({}); }
  };
  function Model() {
    var self = this, on = {};
    this.terminated = 0; this.discarded = 0;
    this.worker = { terminate: function () { self.discarded++; } };
    this.terminate = function () { self.terminated++; };
    this.on = function (ev, fn) { on[ev] = fn; };
    this.loaded = function () { on.load({ result: true }); };
    this.errors = function () { on.error({ error: "recognizer" }); };
    w.models.push(this);
  }
  global.window = { WebAssembly: {}, indexedDB: idb, Vosk: { Model: Model } };
  global.indexedDB = idb;
  global.location = { href: "https://a.b/", protocol: "https:" };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: { getUserMedia: function () {} } } });
  return w;
}
// Espera a que se cumpla la condición (la carga encadena varios turnos del bucle de eventos).
async function until(cond) {
  for (var i = 0; i < 200 && !cond(); i++) await new Promise(function (r) { setTimeout(r, 5); });
}
var tick = function () { return new Promise(function (r) { setTimeout(r, 5); }); };

test("borrar con una carga en curso la cancela y su respuesta tardía no cuenta", async function () {
  var w = fakeBrowser(), outcome = null;
  VoskModel.load().then(function () { outcome = "loaded"; }, function (e) { outcome = e.message; });
  await until(function () { return w.models.length === 1; });
  assert.equal(w.models.length, 1);
  await VoskModel.remove();
  w.models[0].loaded();
  await tick();
  assert.equal(outcome, "cancelled");
  assert.equal(w.models[0].discarded, 1);
});

test("discard: suelta un modelo roto y la siguiente carga crea otro", async function () {
  var w = fakeBrowser();
  var first = VoskModel.load(); await until(function () { return w.models.length === 1; }); w.models[0].loaded(); await first;
  VoskModel.discard();
  assert.equal(w.models[0].discarded, 1);
  var second = VoskModel.load(); await until(function () { return w.models.length === 2; }); w.models[1].loaded();
  assert.equal(await second, w.models[1]);
  await VoskModel.remove();
});

test("isInstalled no se queda esperando si la base está bloqueada", async function (t) {
  var w = fakeBrowser(); w.blocked = true;
  t.mock.timers.enable({ apis: ["setTimeout"] });
  var result = "pendiente";
  VoskModel.isInstalled().then(function (v) { result = v; });
  t.mock.timers.tick(3000);
  await new Promise(function (r) { setImmediate(r); });
  assert.equal(result, false);
});

test("un error posterior a la carga no mata el modelo en uso", async function () {
  var w = fakeBrowser();
  var first = VoskModel.load(); await until(function () { return w.models.length === 1; }); w.models[0].loaded(); await first;
  w.models[0].errors();
  assert.equal(w.models[0].discarded, 0);
  await VoskModel.remove();
});
