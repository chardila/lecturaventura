var test = require("node:test");
var assert = require("node:assert/strict");
var fs = require("fs");
var path = require("path");
var Icons = require("../src/icons.js");

test("cada nombre da un svg oculto a lectores", function () {
  Icons.NAMES.forEach(function (n) { assert.match(Icons.svg(n), /^<svg [^>]*aria-hidden="true"/); });
});
test("con rótulo es una imagen con nombre escapado", function () {
  assert.match(Icons.svg("star", 'a"b<'), /role="img" aria-label="a&quot;b&lt;"/);
});
test("nombre desconocido falla", function () { assert.throws(function () { Icons.svg("nada"); }); });
test("los nombres usados en app.js existen", function () {
  var src = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
  (src.match(/Icons\.svg\("([^"]+)"/g) || []).forEach(function (m) {
    assert.ok(Icons.NAMES.indexOf(m.split('"')[1]) >= 0, m);
  });
});

var EMOJI = /[\u2300-\u23FF\u25B6\u2600-\u26FF\u2700-\u2757\u2B00-\u2BFF\uFF0B]|[\u{1F000}-\u{1FAFF}]/u;

test("app.js no dibuja emojis en controles", function () {
  var bad = [];
  fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8").split("\n").forEach(function (line, i) {
    if (/^\s*(\/\/|\/\*|\*)/.test(line)) return;
    var code = line.replace(/\s\/\/.*$/, "");
    if (/randomPraise\(\)/.test(code)) return;
    code = code.replace(/\\u([0-9a-fA-F]{4})/g, function (m, h) { return String.fromCharCode(parseInt(h, 16)); });
    if (EMOJI.test(code)) bad.push((i + 1) + ": " + code.trim().slice(0, 80));
  });
  assert.deepEqual(bad, []);
});

test("textos de controles sin emoji", function () {
  var src = fs.readFileSync(path.join(__dirname, "../src/content.js"), "utf8");
  var UI = new Function(src + "; return UI")();
  var bad = [];
  ["es", "en"].forEach(function (lang) {
    ["practiceRead", "practiceHear", "practiceDone", "practiceAgain", "practiceAdultOk", "easyOn", "unlockAt",
      "jokerUsed", "bonusStar", "readingsNote", "surprise", "timeUp", "noJoker", "locked", "seriesLocked",
      "practiceLocked", "noVoice", "exportProfiles", "importProfiles"].forEach(function (k) {
      var v = String(UI[lang][k] || "");
      if (EMOJI.test(v) || v.indexOf("✓") >= 0) bad.push(lang + "." + k + ": " + v);
    });
  });
  assert.deepEqual(bad, []);
});

test("el micrófono no pierde el icono", function () {
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8"), /\b(mic|review)\.textContent\s*=/);
});

test("textos de lectura y preguntas sin emoji", function () {
  var UI = new Function(fs.readFileSync(path.join(__dirname, "../src/content.js"), "utf8") + "; return UI")();
  var bad = [];
  ["es", "en"].forEach(function (lang) {
    ["correct", "wrong", "showAnswer", "yourGuess", "didYouKnow", "predictIntro", "detectorSweep",
      "sigCold", "sigWarm", "sigHot", "sigFound", "markRight", "markWrong", "markChosen"].forEach(function (k) {
      var v = [].concat(UI[lang][k] || "").join(" ");
      if (!v || EMOJI.test(v)) bad.push(lang + "." + k + ": " + v);
    });
  });
  assert.deepEqual(bad, []);
});
