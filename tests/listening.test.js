var test = require("node:test");
var assert = require("node:assert/strict");
var Listening = require("../src/listening.js");

var FRASE = "El gato duerme en la cama.";
function track() { return Listening.create(FRASE, 0); }

test("sin texto ni sonido: solo se cierra por el máximo", function () {
  var t = track();
  assert.equal(t.reason(59999), null);
  assert.equal(t.reason(60000), "max");
});

test("tras hablar, 3 s de silencio cierran", function () {
  var t = track();
  t.heard("el gato", 1000);
  assert.equal(t.reason(3999), null);
  assert.equal(t.reason(4000), "silence");
});

test("el mismo texto repetido no reinicia el silencio", function () {
  var t = track();
  t.heard("el gato", 1000);
  t.heard("el gato", 3000);
  assert.equal(t.reason(4000), "silence");
});

test("una pausa sonando sílabas no corta la frase", function () {
  var t = track();
  t.heard("el gato", 1000);
  t.level(0.05, 3500);
  assert.equal(t.reason(4000), null);
  assert.equal(t.reason(6500), "silence");
});

test("el ruido sin texto no inicia la cuenta de silencio", function () {
  var t = track();
  t.level(0.5, 1000);
  assert.equal(t.reason(30000), null);
});

test("con todas las palabras se cierra tras una cola corta", function () {
  var t = track();
  t.heard("el gato duerme en la cama", 2000);
  assert.equal(t.reason(2499), null);
  assert.equal(t.reason(2500), "all");
});

test("si el parcial cambia y ya no coincide, «all» se anula", function () {
  var t = track();
  t.heard("el gato duerme en la cama", 2000);
  t.heard("el gato duerme", 2200);
  assert.equal(t.reason(2500), null);
});
