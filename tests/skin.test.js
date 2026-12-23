var test = require("node:test");
var assert = require("node:assert/strict");
var fs = require("fs");
var path = require("path");

function read(f) { return fs.readFileSync(path.join(__dirname, "..", f), "utf8"); }
var css = read("src/styles.css").replace(/\/\*[\s\S]*?\*\//g, "");

var BLOCK = /(^|\n)\s*(:root|\[data-theme="dark"\])\s*\{([^}]*)\}/g;
var tokens = { day: {}, night: {} };
css.replace(BLOCK, function (m, nl, sel, body) {
  var into = tokens[sel === ":root" ? "day" : "night"];
  body.replace(/--([\w-]+)\s*:\s*([^;]+);/g, function (d, k, v) { into[k] = v.trim(); });
  return m;
});
var rest = css.replace(BLOCK, "");
var rules = [];
rest.replace(/([^{}]+)\{([^{}]*)\}/g, function (m, sel, body) { rules.push({ sel: sel.trim(), body: body }); return m; });

function lum(hex) {
  var h = hex.replace("#", "");
  if (h.length === 3) h = h.replace(/./g, "$&$&");
  var c = [0, 2, 4].map(function (i) {
    var v = parseInt(h.substr(i, 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b) {
  var x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function checkPairs(pairs, min) {
  var bad = [];
  ["day", "night"].forEach(function (mode) {
    var t = Object.assign({}, tokens.day, mode === "night" ? tokens.night : {});
    pairs.forEach(function (p) {
      var fg = t["c-" + p[0]], bg = t["c-" + p[1]];
      if (!/^#/.test(fg || "") || !/^#/.test(bg || "")) bad.push(mode + " " + p.join("/") + " sin color");
      else if (ratio(fg, bg) < min) bad.push(mode + " " + p.join("/") + " " + ratio(fg, bg).toFixed(2));
    });
  });
  assert.deepEqual(bad, []);
}

var PAIRS_TEXT = [["ink","bg"],["ink","surface"],["ink","surface-2"],["ink-soft","surface"],
  ["primary-ink","primary"],["accent-ink","accent"],["ok-ink","ok-bg"],["bad-ink","bad-bg"],
  ["locked-ink","locked-bg"],["toast-ink","toast-bg"],["lit-ink","lit-bg"],["doubt-ink","doubt-bg"],
  ["ink","warm-bg"],["ink","hot-bg"],["ink-soft","ok-bg"],["ink-soft","bad-bg"],
  ["ink-soft","locked-bg"],["primary","surface"],["bad-ink","surface"]];
var PAIRS_EDGE = [["focus","bg"],["focus","surface"],["ok-line","surface"],["bad-line","surface"],["locked-line","surface"]];

test("contraste de texto >= 4.5 en día y noche", function () { checkPairs(PAIRS_TEXT, 4.5); });
test("bordes informativos >= 3", function () { checkPairs(PAIRS_EDGE, 3); });

test("valores base del diseño", function () {
  var want = { day: { bg: "#d4ecd9", surface: "#fdf6e6", primary: "#2f7d4f", ink: "#1c2b24", accent: "#ffc53d" },
    night: { bg: "#14293a", surface: "#1f3b46", primary: "#7ad19a", ink: "#f3f6ee", accent: "#ffc53d" } };
  Object.keys(want).forEach(function (mode) {
    Object.keys(want[mode]).forEach(function (k) { assert.equal(tokens[mode]["c-" + k], want[mode][k], mode + " " + k); });
  });
});

test("sin colores fijos fuera de los tokens", function () {
  assert.equal(rest.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|[:\s,(](white|black)(?![\w-])/gi), null);
});

test("sin backdrop-filter ni blur", function () {
  assert.doesNotMatch(css, /backdrop-filter|blur\(/);
});

test("los estados no usan opacity", function () {
  var bad = rules.filter(function (r) {
    return /\[disabled\]|:disabled|\.locked|\.is-locked|\.mission\.done/.test(r.sel) &&
      /(^|[;\s])(filter\s*:|opacity\s*:(?!\s*1\s*(;|$)))/.test(r.body);
  }).map(function (r) { return r.sel; });
  assert.deepEqual(bad, []);
});

test("aviso oculto del todo, pero en el árbol de accesibilidad", function () {
  function body(sel) { return rules.filter(function (r) { return r.sel === sel; }).map(function (r) { return r.body; }).join(";"); }
  var off = body(".toast"), on = body(".toast.show");
  assert.match(off, /opacity:\s*0;/);
  assert.match(off, /pointer-events:\s*none/);
  assert.ok(off.indexOf("translateY(calc(100% + 40px))") >= 0, "desplazamiento");
  assert.doesNotMatch(off, /visibility|display\s*:/);
  assert.match(on, /opacity:\s*1/);
});

test("index.html incrusta la fuente y su licencia", function () {
  var html = read("index.html");
  assert.equal(html.split("src:url(data:font/woff2;base64,").length - 1, 2);
  assert.match(html, /Copyright 2016 The Nunito Project Authors/);
  assert.match(html, /SIL Open Font License/);
});

test("Nunito no toca lo que se lee", function () {
  var bad = rules.filter(function (r) {
    return r.body.indexOf("var(--font-ui)") >= 0 && /\.mc\b|story-text|practice-sentence|practice-big|\.read-card h2/.test(r.sel);
  }).map(function (r) { return r.sel; });
  assert.ok(rules.some(function (r) { return r.body.indexOf("var(--font-ui)") >= 0; }), "se usa");
  assert.deepEqual(bad, []);
});

var shell = read("src/shell.html");
function bodyOf(sel) { return rules.filter(function (r) { return r.sel === sel; }).map(function (r) { return r.body; }).join(";"); }

test("el escenario está fuera de .app y no captura toques", function () {
  var i = shell.indexOf('class="scene" aria-hidden="true"');
  assert.ok(i >= 0 && i < shell.indexOf('class="app"'));
  assert.match(bodyOf(".scene"), /position:\s*fixed/);
  assert.match(bodyOf(".scene"), /pointer-events:\s*none/);
  assert.match(bodyOf(".app"), /position:\s*relative/);
  function z(sel) { return Number((bodyOf(sel).match(/z-index:\s*(-?\d+)/) || [])[1]); }
  assert.ok(z(".app") > z(".scene"));
});

test("el escenario no usa colores fijos", function () {
  assert.doesNotMatch(shell, /#[0-9a-f]{3,8}\b|rgba?\(|fill="(?!none|currentColor)/i);
});

test("escenario quieto", function () {
  rules.filter(function (r) { return r.sel.indexOf(".scene") >= 0; }).forEach(function (r) {
    assert.doesNotMatch(r.body, /animation/);
  });
});

test("las estrellas no se ven de día: la regla que las oculta gana a la de los svg del escenario", function () {
  function weight(sel) { return (sel.match(/\.[\w-]+|\[[^\]]+\]/g) || []).length * 10 + (sel.match(/(^|\s)[a-z]+/g) || []).length; }
  var hide = rules.filter(function (r) { return /\.scene-stars$/.test(r.sel) && /display:\s*none/.test(r.body); })[0];
  var show = rules.filter(function (r) { return /\.scene-stars$/.test(r.sel) && /display:\s*block/.test(r.body); })[0];
  assert.ok(weight(hide.sel) > weight(".scene svg"));
  assert.ok(weight(show.sel) > weight(hide.sel));
});

test("el detector distingue tibio y caliente por el borde", function () {
  checkPairs([["warm-line", "surface-2"], ["hot-line", "surface-2"]], 3);
  assert.match(bodyOf(".mc.warm"), /border:[^;]*var\(--c-warm-line\)/);
  assert.match(bodyOf(".mc.hot"), /border:[^;]*var\(--c-hot-line\)/);
});

test("la fogata cabe entera en su dibujo", function () {
  var v = shell.match(/class="scene-fire" viewBox="([\d ]+)"/)[1].split(" ").map(Number);
  assert.ok(v[0] + v[2] >= 962, "el trazo llega a x=962");
});

test("la letra de la respuesta tiene su recuadro", function () {
  function bg(sel) { return (bodyOf(sel).match(/background:\s*([^;]+);/) || [])[1]; }
  assert.notEqual(bg(".mc .key"), bg(".mc"));
});

test("las notas sueltas conservan la letra del texto", function () {
  rules.filter(function (r) { return r.body.indexOf("var(--font-ui)") >= 0; }).forEach(function (r) {
    r.sel.split(",").forEach(function (s) { assert.notEqual(s.trim(), ".plate"); });
  });
});

test("la disposición de lección no alcanza a la práctica", function () {
  var lesson = rules.filter(function (r) { return /lesson/.test(r.sel); });
  assert.ok(lesson.length, "hay reglas de lección");
  lesson.forEach(function (r) {
    r.sel.split(",").forEach(function (s) { assert.match(s, /lesson/, s); });
  });
  // Un solo acceso a la pantalla: el de paintSession.
  assert.equal(read("src/app.js").split('$("#screen-session")').length - 1, 1);
});

test("el texto oculto no estira la página: el recuadro que se desplaza lo contiene", function () {
  var r = rules.filter(function (x) { return x.sel === ".lesson-scroll"; });
  assert.ok(r.some(function (x) { return /position:\s*relative/.test(x.body); }));
});

test("un doble toque en una opción no pasa la corrección", function () {
  var app = read("src/app.js");
  assert.match(app, /function nextTask\(\) \{\s*if \(Date\.now\(\) < ignoreTapsUntil\) return;/);
  // «Siguiente» solo se destapa donde también se arma la guarda.
  assert.equal(app.split('classList.remove("hidden")').length - 1, 1);
});

test("ninguna pantalla premia con estrellas, monedas, nivel ni racha", function () {
  var app = read("src/app.js");
  assert.doesNotMatch(app, /Icons\.svg\("(star|star-empty|coin|flame)"/);
  assert.doesNotMatch(app, /state\.(coins|level|streak|mission)\b/);
  assert.doesNotMatch(app, /session\.(coins|stars)\b|maybeSurprise/);
  assert.equal(app.split("state.stars").length - 1, 2);      // abrir mundos y anunciarlos
  assert.doesNotMatch(app, /updateHudLive|addCoins|addStars|checkLevel|levelThreshold|checkWorldUnlock|unlockedWorldIds|COINS_/);
});
test("cada texto que pide app.js existe en los dos idiomas", function () {
  var UI = new Function(read("src/content.js") + "; return UI")();
  var missing = [];
  (read("src/app.js").match(/\bt\("[A-Za-z0-9_]+"\)/g) || []).forEach(function (m) {
    var k = m.slice(3, -2);
    // La práctica en voz alta es solo en español: sus textos no están en inglés.
    var langs = /^(practice|parentPractice|parentLast|parentHelped)/.test(k) ? ["es"] : ["es", "en"];
    langs.forEach(function (l) { if (UI[l][k] === undefined) missing.push(l + "." + k); });
  });
  assert.deepEqual(missing, []);
});
test("los textos de la economía ya no existen", function () {
  var UI = new Function(read("src/content.js") + "; return UI")();
  ["es", "en"].forEach(function (l) {
    ["level", "coins", "stars", "streak", "earned", "againSoon", "totalStars", "totalCoins", "missions",
      "missionRead", "missionCorrect", "missionFinish", "surprise", "bonusStar", "newLevel"].forEach(function (k) {
      assert.equal(UI[l][k], undefined, l + "." + k);
    });
    assert.ok(UI[l].answersLine && UI[l].doneMark, l);
  });
});

test("el panel acostado se ajusta a lo que trae, sin repartir el vacío", function () {
  var r = rules.filter(function (x) { return x.sel === ".home-panel" && /grid-template-areas:\s*"head" "missions"/.test(x.body); });
  assert.equal(r.length, 1);
  assert.doesNotMatch(r[0].body, /space-between/);
  assert.match(r[0].body, /align-self:\s*center/);
});
