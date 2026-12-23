var test = require("node:test");
var assert = require("node:assert/strict");
var Profiles = require("../src/profiles.js");

function prof(over) {
  return Object.assign({ id: "a", name: "Ana", avatar: "🦊", lang: "es" }, over || {});
}

test("emptyStore y defaultGame", function () {
  assert.deepEqual(Profiles.emptyStore(), { version: 2, lastLang: null, profiles: [] });
  var g = Profiles.defaultGame();
  g.stars = 5; g.badges.x = true;
  var g2 = Profiles.defaultGame();
  assert.equal(g2.stars, 0);
  assert.deepEqual(g2.badges, {});
  assert.equal(g2.level, 1);
});

test("parseStore: entradas inválidas dan tienda vacía", function () {
  [null, "no es json", '{"coins":5,"stars":3}', '{"version":2}'].forEach(function (raw) {
    assert.deepEqual(Profiles.parseStore(raw), Profiles.emptyStore(), String(raw));
  });
});

test("parseStore: rellena lo que falta", function () {
  var raw = JSON.stringify({ version: 2, profiles: [prof({ lang: "xx" })] });
  var s = Profiles.parseStore(raw);
  assert.equal(s.profiles.length, 1);
  var p = s.profiles[0];
  assert.equal(p.lang, "es");
  assert.equal(p.theme, "light");
  assert.equal(p.sound, true);
  assert.equal(p.game.level, 1);
});

test("parseStore: descarta perfiles inválidos y limita a 8", function () {
  var bad = [prof({ id: undefined }), prof({ name: "  " })];
  var many = [];
  for (var i = 0; i < 10; i++) many.push(prof({ id: "p" + i }));
  var s = Profiles.parseStore(JSON.stringify({ version: 2, profiles: bad.concat(many) }));
  assert.equal(s.profiles.length, 8);
  assert.equal(s.profiles[0].id, "p0");
});

test("parseStore: conserva campos desconocidos de game", function () {
  var s = Profiles.parseStore(JSON.stringify({ version: 2, profiles: [prof({ game: { custom: 1, stars: 4 } })] }));
  assert.equal(s.profiles[0].game.custom, 1);
  assert.equal(s.profiles[0].game.stars, 4);
  assert.equal(s.profiles[0].game.level, 1);
});

test("addProfile", function () {
  var store = Profiles.emptyStore();
  var r = Profiles.addProfile(store, { name: "  Mateo ", avatar: "🐙", lang: "en" });
  assert.equal(r.ok, true);
  assert.equal(r.profile.name, "Mateo");
  assert.equal(r.profile.lang, "en");
  assert.equal(r.profile.theme, "light");
  assert.equal(store.profiles.length, 1);
  assert.equal(Profiles.findProfile(store, r.profile.id), r.profile);
  assert.equal(Profiles.findProfile(store, "nope"), null);
});

test("addProfile: errores", function () {
  var store = Profiles.emptyStore();
  ["", "   ", new Array(22).join("a")].forEach(function (n) {
    assert.equal(Profiles.addProfile(store, { name: n, avatar: "🐙", lang: "es" }).error, "name");
  });
  assert.equal(Profiles.addProfile(store, { name: "A", avatar: "x", lang: "es" }).error, "avatar");
  assert.equal(Profiles.addProfile(store, { name: "A", avatar: "🐙", lang: "fr" }).error, "lang");
  assert.equal(store.profiles.length, 0);
  for (var i = 0; i < 8; i++) assert.equal(Profiles.addProfile(store, { name: "Igual", avatar: "🐙", lang: "es" }).ok, true);
  assert.equal(Profiles.addProfile(store, { name: "Nueve", avatar: "🐙", lang: "es" }).error, "limit");
  assert.equal(store.profiles.length, 8);
  var ids = {}; store.profiles.forEach(function (p) { ids[p.id] = true; });
  assert.equal(Object.keys(ids).length, 8);
});

test("updateProfile", function () {
  var store = Profiles.emptyStore();
  var p = Profiles.addProfile(store, { name: "Ana", avatar: "🦊", lang: "es" }).profile;
  assert.equal(Profiles.updateProfile(store, p.id, { theme: "dark", sound: false, readScale: "large" }).ok, true);
  assert.equal(p.theme, "dark"); assert.equal(p.sound, false); assert.equal(p.readScale, "large");
  assert.equal(Profiles.updateProfile(store, p.id, { theme: "rojo" }).error, "value");
  assert.equal(Profiles.updateProfile(store, p.id, { name: "" }).error, "name");
  assert.equal(Profiles.updateProfile(store, "nope", { theme: "dark" }).error, "id");
  Profiles.updateProfile(store, p.id, { game: { stars: 99 } });
  assert.equal(p.game.stars, 0);
});

test("deleteProfile, resetProgress, resetAll", function () {
  var store = Profiles.emptyStore();
  var p = Profiles.addProfile(store, { name: "Ana", avatar: "🦊", lang: "es" }).profile;
  p.game.stars = 9;
  assert.equal(Profiles.resetProgress(store, p.id), true);
  assert.equal(p.game.stars, 0);
  assert.equal(p.name, "Ana");
  assert.equal(Profiles.resetProgress(store, "nope"), false);
  assert.equal(Profiles.deleteProfile(store, p.id), true);
  assert.equal(store.profiles.length, 0);
  assert.equal(Profiles.deleteProfile(store, p.id), false);
  assert.deepEqual(Profiles.resetAll(), Profiles.emptyStore());
});

test("toState y applyState", function () {
  var store = Profiles.emptyStore();
  var p = Profiles.addProfile(store, { name: "Ana", avatar: "🦊", lang: "es" }).profile;
  var st = Profiles.toState(p);
  assert.equal(st.name, "Ana"); assert.equal(st.lang, "es");
  assert.equal(st.stars, 0); assert.ok(st.practice);
  assert.notEqual(st, p);
  st.stars = 7; st.theme = "dark"; st.extra = 1;
  Profiles.applyState(p, st);
  assert.equal(p.game.stars, 7);
  assert.equal(p.theme, "dark");
  assert.equal(p.game.extra, 1);
  assert.equal(p.stars, undefined);
});

test("makeLock y checkLock", function () {
  assert.deepEqual(Profiles.makeLock(function () { return 0; }), { question: "12 × 3", answer: 36 });
  assert.deepEqual(Profiles.makeLock(function () { return 0.999; }), { question: "19 × 9", answer: 171 });
  var lock = { question: "12 × 3", answer: 36 };
  assert.equal(Profiles.checkLock(lock, " 36 "), true);
  ["35", "", "abc"].forEach(function (x) { assert.equal(Profiles.checkLock(lock, x), false, x); });
});

test("defaultUiLang", function () {
  assert.equal(Profiles.defaultUiLang("en", "es-CO"), "en");
  assert.equal(Profiles.defaultUiLang(null, "en-US"), "en");
  assert.equal(Profiles.defaultUiLang(null, "es-CO"), "es");
  assert.equal(Profiles.defaultUiLang(null, undefined), "es");
  assert.equal(Profiles.defaultUiLang("xx", "en-GB"), "en");
});

test("ajuste timers (cronómetro y comodines)", function () {
  assert.ok(Profiles.SETTING_KEYS.indexOf("timers") >= 0);
  var store = Profiles.emptyStore();
  var p = Profiles.addProfile(store, { name: "Ana", avatar: "🦊", lang: "es" }).profile;
  assert.equal(p.timers, false);
  assert.equal(Profiles.updateProfile(store, p.id, { timers: true }).ok, true);
  assert.equal(p.timers, true);
  assert.equal(Profiles.updateProfile(store, p.id, { timers: false }).ok, true);
  assert.equal(Profiles.updateProfile(store, p.id, { timers: "no" }).error, "value");
  assert.equal(Profiles.toState(p).timers, false);
  var s = Profiles.parseStore(JSON.stringify({ version: 2, profiles: [{ id: "a", name: "Ana", avatar: "🦊", lang: "es" }] }));
  assert.equal(s.profiles[0].timers, false);
  var s2 = Profiles.parseStore(JSON.stringify({ version: 2, profiles: [{ id: "a", name: "Ana", avatar: "🦊", lang: "es", timers: false }] }));
  assert.equal(s2.profiles[0].timers, false);
  var st = Profiles.toState(p); st.timers = true; Profiles.applyState(p, st);
  assert.equal(p.timers, true);
  assert.equal(p.game.timers, undefined);
});

test("stories: perfil sin el campo toma all, inválido vuelve a all", function () {
  var s = Profiles.parseStore(JSON.stringify({ version: 2, profiles: [prof()] }));
  assert.equal(s.profiles[0].stories, "all");
  var s2 = Profiles.parseStore(JSON.stringify({ version: 2, profiles: [prof({ stories: "x" })] }));
  assert.equal(s2.profiles[0].stories, "all");
});

test("stories: updateProfile acepta all/short/long y rechaza otros", function () {
  var store = Profiles.emptyStore();
  var p = Profiles.addProfile(store, { name: "Ana", avatar: "🦊", lang: "es" }).profile;
  assert.equal(p.stories, "all");
  ["short", "long", "all"].forEach(function (v) {
    assert.equal(Profiles.updateProfile(store, p.id, { stories: v }).ok, true);
    assert.equal(p.stories, v);
  });
  assert.equal(Profiles.updateProfile(store, p.id, { stories: "x" }).error, "value");
});

test("stories: viaja en toState y applyState, no en game", function () {
  var store = Profiles.emptyStore();
  var p = Profiles.addProfile(store, { name: "Ana", avatar: "🦊", lang: "es" }).profile;
  Profiles.updateProfile(store, p.id, { stories: "long" });
  var st = Profiles.toState(p);
  assert.equal(st.stories, "long");
  st.stories = "short";
  Profiles.applyState(p, st);
  assert.equal(p.stories, "short");
  assert.equal("stories" in p.game, false);
});

function fakeStorage(init) {
  var data = Object.assign({}, init);
  return {
    data: data,
    get length() { return Object.keys(data).length; },
    key: function (i) { return Object.keys(data)[i]; },
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
    setItem: function (k, v) { data[k] = String(v); },
    removeItem: function (k) { delete data[k]; }
  };
}
function copies(st) {
  return Object.keys(st.data).filter(function (k) { return k.indexOf(Profiles.BACKUP_PREFIX) === 0; });
}
var good = { id: "a", name: "Ana", avatar: "🦊", lang: "es", game: {} };

test("loadStore: datos sanos o ausentes no generan copia ni aviso", function () {
  [{}, (function () { var o = {}; o[Profiles.SAVE_KEY] = JSON.stringify({ version: 2, profiles: [good] }); return o; })()].forEach(function (init) {
    var st = fakeStorage(init), r = Profiles.loadStore(st);
    assert.equal(r.damaged, false); assert.equal(r.writable, true); assert.equal(copies(st).length, 0);
  });
});

test("loadStore: datos ilegibles, de otra versión o con pérdidas quedan copiados una sola vez", function () {
  ["{no json", '{"profiles":5}', JSON.stringify({ version: 99, profiles: [good] }),
   JSON.stringify({ version: 2, profiles: [good, { id: "b", name: "" }] }),
   JSON.stringify({ version: 2, profiles: [Object.assign({}, good, { game: "x" })] })].forEach(function (raw) {
    var init = {}; init[Profiles.SAVE_KEY] = raw;
    var st = fakeStorage(init), r = Profiles.loadStore(st);
    assert.equal(r.damaged, true, raw); assert.equal(r.writable, true, raw);
    Profiles.loadStore(st);
    assert.deepEqual(copies(st).map(function (k) { return st.data[k]; }), [raw], raw);
  });
});

test("loadStore: si no se puede copiar, no se permite sobrescribir", function () {
  var init = {}; init[Profiles.SAVE_KEY] = "{roto";
  var st = fakeStorage(init);
  st.setItem = function () { throw new Error("cuota"); };
  assert.equal(Profiles.loadStore(st).writable, false);
});

test("loadStore: sin acceso al almacenamiento no rompe y no escribe", function () {
  var r = Profiles.loadStore(null);
  assert.deepEqual(r.store, Profiles.emptyStore()); assert.equal(r.writable, false);
});

test("removeBackups: borrar todo también borra las copias", function () {
  var init = { otra: "1" }; init[Profiles.SAVE_KEY] = "{roto";
  var st = fakeStorage(init);
  Profiles.loadStore(st);
  Profiles.removeBackups(st);
  assert.equal(copies(st).length, 0); assert.equal(st.data.otra, "1");
});

test("migrateScoring: reinicia los aciertos mezclados una sola vez y guarda los anteriores", function () {
  var by = { comprehension: { c: 3, n: 4 }, spelling: { c: 0, n: 0 }, vocab: { c: 1, n: 1 } };
  var s = { sessions: 2, correct: 4, answered: 5, words: 100, seconds: 60, byType: by };
  Profiles.migrateScoring(s);
  assert.equal(s.answered, 0); assert.equal(s.correct, 0); assert.equal(s.byType.comprehension.n, 0);
  assert.deepEqual(s.previous, { correct: 4, answered: 5, byType: by });
  assert.equal(s.sessions, 2); assert.equal(s.words, 100);
  s.answered = 3; Profiles.migrateScoring(s);
  assert.equal(s.answered, 3);
});

test("migrateScoring: un perfil nuevo no se toca", function () {
  var s = Profiles.defaultGame().stats;
  Profiles.migrateScoring(s);
  assert.equal(s.previous, undefined);
});

test("parseStore: apaga una vez el cronómetro de los perfiles anteriores", function () {
  function load(p) { return Profiles.parseStore(JSON.stringify({ version: 2, profiles: [p] })).profiles[0]; }
  var old = { id: "a", name: "Ana", avatar: "🦊", lang: "es", timers: true, game: { stars: 3 } };
  var first = load(old);
  assert.equal(first.timers, false);
  first.timers = true;                        // el adulto lo vuelve a encender
  assert.equal(load(first).timers, true);
});

function twoProfiles() {
  var s = Profiles.emptyStore();
  var a = Profiles.addProfile(s, { name: "Uno", avatar: "🦊", lang: "es" }).profile;
  Profiles.addProfile(s, { name: "Dos", avatar: "🐙", lang: "en" });
  a.timers = true; a.game.stars = 4; a.game.practice = { sessions: [], resumes: { x: { storyId: "x", sn: 1 } } };
  s.lastLang = "es";
  return s;
}

test("exportar e importar: deja el mismo estado", function () {
  var s = twoProfiles();
  var res = Profiles.importData(Profiles.exportData(s));
  assert.equal(res.ok, true);
  assert.deepEqual(res.store, s);
});

test("importData: rechaza lo que no sea una exportación completa y sana", function () {
  var good = JSON.parse(Profiles.exportData(twoProfiles()));
  function bad(change) { var d = JSON.parse(JSON.stringify(good)); change(d); return Profiles.importData(JSON.stringify(d)).ok; }
  assert.equal(Profiles.importData("no es json").ok, false);
  assert.equal(Profiles.importData("{}").ok, false);
  assert.equal(bad(function (d) { d.profiles = []; }), false);
  assert.equal(bad(function (d) { d.version = 3; }), false);
  assert.equal(bad(function (d) { delete d.version; }), false);
  assert.equal(bad(function (d) { d.profiles.push({ name: "" }); }), false);
  assert.equal(bad(function (d) { d.profiles[1].id = d.profiles[0].id; }), false);
});

test("importData: rechaza marcado HTML escondido en el progreso", function () {
  var s = twoProfiles();
  s.profiles[0].game.history = [{ title: "<img src=x onerror=alert(1)>" }];
  assert.equal(Profiles.importData(Profiles.exportData(s)).ok, false);
});

test("el registro de lectura sobrevive a guardar, exportar e importar, y se borra al reiniciar", function () {
  var s = twoProfiles(), p = s.profiles[0];
  p.game.log = { v: 1, sessions: [{ id: "x", units: [{ k: "r", sec: 0, sup: [] }] }] };
  var st = Profiles.toState(p); Profiles.applyState(p, st);
  assert.deepEqual(Profiles.importData(Profiles.exportData(s)).store.profiles[0].game.log, p.game.log);
  Profiles.resetProgress(s, p.id);
  assert.equal(p.game.log, undefined);
});

test("un perfil anterior gana mascota según su avatar, sin elegir, y conserva lo demás", function () {
  var s = Profiles.parseStore(JSON.stringify({ version: 2, profiles: [prof({ avatar: "🐼", game: { stars: 7 } }), prof({ id: "b", avatar: "🐙" })] }));
  assert.deepEqual(s.profiles.map(function (p) { return [p.avatar, p.mascot, p.mascotChosen]; }),
    [["🐼", "panda", false], ["🐙", "fox", false]]);
  assert.equal(s.profiles[0].game.stars, 7);
});
test("la elección guardada se respeta y una desconocida cae en el zorro", function () {
  var s = Profiles.parseStore(JSON.stringify({ version: 2, profiles: [prof({ mascot: "owl", mascotChosen: true }), prof({ id: "b", mascot: "<x>", mascotChosen: "si" })] }));
  assert.deepEqual(s.profiles.map(function (p) { return [p.mascot, p.mascotChosen]; }), [["owl", true], ["fox", false]]);
});
test("elegir mascota pasa por el estado y vuelve al perfil; copiar e importar la mantiene", function () {
  var store = Profiles.emptyStore();
  var p = Profiles.addProfile(store, { name: "Ana", lang: "es" }).profile;
  assert.equal(p.avatar, Profiles.AVATARS[0]);
  var st = Profiles.toState(p); st.mascot = "koala"; st.mascotChosen = true;
  Profiles.applyState(p, st);
  assert.equal(p.game.mascot, undefined);
  assert.equal(Profiles.importData(Profiles.exportData(store)).store.profiles[0].mascot, "koala");
  assert.equal(Profiles.updateProfile(store, p.id, { mascot: "nadie" }).ok, false);
  assert.equal(Profiles.updateProfile(store, p.id, { mascotChosen: "si" }).ok, false);
});

test("cuentos: perfil antiguo, borrar progreso y ajuste «abrir todos»", function () {
  var old = prof({ game: { stars: 3, finished: {} } });
  var store = Profiles.parseStore(JSON.stringify({ version: 2, profiles: [old] }));
  var p = store.profiles[0];
  assert.equal(p.allBooks, false);
  assert.deepEqual(p.game.books, { won: [], pending: 0, offer: [] });
  assert.equal(Profiles.updateProfile(store, p.id, { allBooks: "on" }).error, "value");
  assert.equal(Profiles.updateProfile(store, p.id, { allBooks: true }).ok, true);
  assert.equal(Profiles.toState(p).allBooks, true);
  p.game.books.won.push("c0092");
  Profiles.resetProgress(store, p.id);
  assert.deepEqual(p.game.books, { won: [], pending: 0, offer: [] });
  assert.equal(p.allBooks, true);
});

test("ajuste music: prendida por defecto y por perfil", function () {
  var store = Profiles.emptyStore();
  var a = Profiles.addProfile(store, { name: "Uno", lang: "es" }).profile;
  var b = Profiles.addProfile(store, { name: "Dos", lang: "es" }).profile;
  assert.equal(a.music, true);
  assert.equal(Profiles.updateProfile(store, a.id, { music: false }).ok, true);
  assert.equal(b.music, true);
  assert.equal(Profiles.updateProfile(store, a.id, { music: "no" }).ok, false);
  assert.equal(Profiles.parseStore(JSON.stringify(store)).profiles[0].music, false);
});
