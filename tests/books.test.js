var test = require("node:test");
var assert = require("node:assert/strict");
var fs = require("fs");
var path = require("path");
var BOOKS = require("../src/books.js");

function text(x) { return typeof x === "string" && x.trim().length > 0; }
function both(o, what) { assert.ok(o && text(o.es) && text(o.en), what + " en es y en"); }
function onDisk(rel) { assert.ok(fs.existsSync(path.join(__dirname, "..", rel.split("?")[0])), "falta " + rel); }

test("ids únicos", function () {
  assert.ok(BOOKS.length > 0);
  BOOKS.forEach(function (b) { assert.match(b.id, /^(c\d{4}|sw\d+)$/); });   // c: African Storybook; sw: StoryWeaver
  assert.equal(new Set(BOOKS.map(function (b) { return b.id; })).size, BOOKS.length);
});

test("son veintidós y cuatro vienen abiertos", function () {
  assert.equal(BOOKS.length, 22);
  assert.deepEqual(BOOKS.filter(function (b) { return b.initial; }).map(function (b) { return b.id; }).sort(),
    ["c0004", "c0095", "c0256", "c0350"]);
});

BOOKS.forEach(function (b) {
  test(b.id + ": textos, imágenes, preguntas y créditos", function () {
    both(b.title, "título");
    onDisk(b.cover);
    assert.equal(typeof b.initial, "boolean");
    b.pages.forEach(function (p, i) {
      both(p, "página " + (i + 1));
      onDisk(p.img);
      assert.ok(p.es.split(/\s+/).length <= 90, "página " + (i + 1) + " muy larga");
    });
    assert.equal(b.tasks.length, 3);
    b.tasks.forEach(function (task, i) {
      var what = "pregunta " + (i + 1);
      assert.ok(task.type === "quiz" || task.type === "vocab", what);
      both(task.q, what);
      ["es", "en"].forEach(function (lang) {
        var opts = task.options[lang];
        assert.ok(opts.length >= 3 && opts.length <= 4 && opts.every(text), what);
        assert.equal(new Set(opts).size, opts.length, what + ": opciones repetidas");
        assert.ok(task.answer >= 0 && task.answer < opts.length, what);
        if (task.type === "vocab") {
          var all = b.pages.map(function (p) { return p[lang]; }).join(" ").toLowerCase();
          assert.ok(all.indexOf(task.word[lang].toLowerCase()) >= 0, what + ": la palabra no está en el texto");
        }
      });
    });
    var c = b.credits;
    assert.match(c.license, /^CC BY \d\.\d$/);
    assert.ok(c.lines.length && c.lines.every(text));
    assert.ok(text(c.original) && text(c.source));
    var from = b.id.indexOf("sw") === 0
      ? { name: "StoryWeaver", url: /^https:\/\/storyweaver\.org\.in\/en\/stories\// }
      : { name: "African Storybook", url: /africanstorybook\.org\/stories\// };
    assert.equal(c.source, from.name);
    assert.match(c.url, from.url);
    assert.match(c.licenseUrl, /creativecommons\.org\/licenses\/by\//);
    both(c.changes, "cambios");
  });
});

test("cada cuento pregunta algo literal, algo de causa o secuencia y algo de inferir o vocabulario", function () {
  BOOKS.forEach(function (b) {
    var skills = b.tasks.map(function (t) { return t.skill === "vocabulario" ? "inferencia" : t.skill; }).sort();
    assert.deepEqual(skills, ["causa", "inferencia", "literal"], b.id);
  });
});

test("cada página termina en puntuación y no trae frases pegadas", function () {
  BOOKS.forEach(function (b) {
    b.pages.forEach(function (p, i) {
      ["es", "en"].forEach(function (lang) {
        var what = b.id + " página " + (i + 1) + " " + lang;
        assert.match(p[lang], /[.!?»"”…]$/, what);
        assert.doesNotMatch(p[lang], /[a-záéíóúñ]\.[A-ZÁÉÍÓÚÑ]/, what);
      });
    });
  });
});

test("cada imagen lleva la huella de su contenido: si se corrige, la tableta la vuelve a bajar", function () {
  BOOKS.forEach(function (b) {
    [b.cover].concat(b.pages.map(function (p) { return p.img; })).forEach(function (img) {
      var m = /^(.*)\?v=([0-9a-f]{8})$/.exec(img);
      assert.ok(m, "sin huella: " + img);
      var hash = require("crypto").createHash("sha1").update(fs.readFileSync(path.join(__dirname, "..", m[1]))).digest("hex");
      assert.equal(m[2], hash.slice(0, 8), "huella vieja: " + img + ". Ejecuta: node tools/generar-voces.js");
    });
  });
});

test("la huella también se pone en las imágenes de StoryWeaver", function () {
  var out = require("../tools/generar-voces.js").stampImages('"cuentos/sw946/02.jpg"', function () { return Buffer.from("x"); });
  assert.match(out, /^"cuentos\/sw946\/02\.jpg\?v=[0-9a-f]{8}"$/);
});
