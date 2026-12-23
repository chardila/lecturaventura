var test = require("node:test");
var assert = require("node:assert/strict");
var fs = require("fs");
var path = require("path");
var M = require("../src/mascots.js");
function read(f) { return fs.readFileSync(path.join(__dirname, "..", f), "utf8"); }

test("21 mascotas con nombre en los dos idiomas", function () {
  assert.equal(M.IDS.length, 21);
  M.LIST.forEach(function (m) { assert.ok(m.es && m.en, m.id); });
});
test("desconocida o avatar sin pareja caen en el zorro", function () {
  assert.equal(M.normalize("x"), "fox"); assert.equal(M.normalize("owl"), "owl");
  assert.equal(M.fromAvatar("🐼"), "panda"); assert.equal(M.fromAvatar("🐙"), "fox");
});
test("cara de cada evento", function () {
  assert.deepEqual([0, 1, 2].map(function (n) { return M.face("correct", n); }), ["sparkle", "delighted", "sparkle"]);
  assert.equal(M.face("wrong", 5), "heart");
  assert.equal(M.face("found", 0), "delighted");
  assert.deepEqual([0, 1, 2, 3, 4].map(function (n) { return M.face("poke", n); }), ["blink", "heart", "sparkle", "delighted", "blink"]);
  assert.equal(M.face("otro", 0), "neutral");
});
test("el html es decorativo y apunta a su hoja", function () {
  assert.equal(M.html("x", "heart"), '<span class="mascot m-fox" data-face="heart" style="background-position:50% 0" aria-hidden="true"></span>');
});
test("cada mascota tiene su hoja y index.html las trae una vez con la licencia", function () {
  var html = read("index.html");
  M.IDS.forEach(function (id) {
    assert.ok(fs.existsSync(path.join(__dirname, "../src/mascots/" + id + ".webp")), id);
    assert.equal(html.split(".m-" + id + "{background-image:url(data:image/webp;base64,").length - 1, 1, id);
  });
  assert.match(html, /Copyright \(c\) 2026 Kamran Ahmed/);
  assert.match(html, /Permission is hereby granted/);
});

var app = read("src/app.js");
function body(name) {
  var i = app.indexOf("\n  function " + name + "(");
  assert.ok(i >= 0, name);
  var rest = app.slice(i + 1), end = rest.slice(1).search(/\n  (function |\/\*|var |document\.)/);
  return end < 0 ? rest : rest.slice(0, end + 1);
}
test("el avatar ya no se pinta", function () {
  assert.doesNotMatch(app, /\.avatar\b|AVATARS|fieldAvatar/);
});
test("las pantallas con mascota la piden", function () {
  ["hudHtml", "renderProfiles", "renderParentsHome", "renderMascots"].forEach(function (f) {
    assert.match(body(f), /Mascots\.html\(/, f);
  });
});
test("elegir solo una vez", function () {
  assert.match(body("enterProfile"), /mascotChosen/);
  assert.match(app, /case "mascots-back"/);
});
test("un doble toque al entrar no elige mascota", function () {
  assert.match(body("enterProfile"), /ignoreTapsUntil/);
});

test("reacciona al responder, al encontrar y al terminar", function () {
  assert.match(body("answer"), /react\(fb, correct \? "correct" : "wrong"\)|react\(fb, "correct"\)[\s\S]*react\(fb, "wrong"\)/);
  assert.equal(body("detectorTap").split('react(fb, "found")').length - 1, 1);
  assert.match(body("finishSession"), /Mascots\.html\(/);
});
test("no aparece al leer, antes de responder ni con el micrófono", function () {
  ["renderSection", "renderTask", "renderDetector", "renderPracticeSentence", "renderPracticePause", "drawReview"].forEach(function (f) {
    assert.doesNotMatch(body(f), /Mascots\.|react\(/, f);
  });
});
test("volver al texto la oculta", function () {
  assert.match(app, /classList\.toggle\("peeking"/);
  assert.match(read("src/styles.css"), /\.peeking \.feedback \.mascot \{ display: none; \}|\.peeking \.mascot \{ display: none; \}/);
});

test("un doble toque en «Cambiar mascota» no cambia la mascota", function () {
  assert.match(app, /case "mascots":[^\n]*ignoreTapsUntil = Date\.now\(\) \+ 400;/);
});
