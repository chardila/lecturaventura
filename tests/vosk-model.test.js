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
