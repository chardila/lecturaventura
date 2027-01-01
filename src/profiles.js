// Lógica pura de perfiles (sin DOM; se prueba en Node).
var Profiles = (function () {
  "use strict";

  // Otro nombre local: un `var Mascots` aquí taparía la global en el navegador.
  var Kit = typeof Mascots !== "undefined" ? Mascots : require("./mascots.js");
  var Course = typeof Lessons !== "undefined" ? Lessons : require("./lessons.js");

  var STORE_VERSION = 2;
  var SAVE_KEY = "lecturaventura.save.v2";
  var LEGACY_KEY = "lecturaventura.save.v1";
  var BACKUP_PREFIX = SAVE_KEY + ".copia.";
  var MAX_PROFILES = 8;
  var NAME_MAX = 20;
  var AVATARS = ["🦊", "🐙", "🐼", "🦁", "🐸", "🐵",
    "🦄", "🐢", "🐧", "🦉", "🐬", "🐝"];
  var SETTING_KEYS = ["name", "avatar", "lang", "theme", "readScale", "readFont", "sound", "timers", "stories", "mascot", "mascotChosen", "allBooks", "music", "lessons"];
  var LANGS = ["es", "en"];
  var CHOICES = {
    theme: ["light", "dark"],
    readScale: ["small", "normal", "large"],
    readFont: ["standard", "dyslexia", "serif"],
    stories: ["all", "short", "long"]
  };

  function emptyStore() { return { version: STORE_VERSION, lastLang: null, profiles: [] }; }

  function emptyByType() { return { comprehension: { c: 0, n: 0 }, spelling: { c: 0, n: 0 }, vocab: { c: 0, n: 0 } }; }

  // Antes «predecir» contaba como acierto. Esos totales no se pueden separar: se apartan y se empieza de cero.
  function migrateScoring(stats) {
    if (stats.scoring === 2) return;
    stats.previous = { correct: stats.correct || 0, answered: stats.answered || 0, byType: stats.byType || emptyByType() };
    stats.correct = 0; stats.answered = 0; stats.byType = emptyByType(); stats.scoring = 2;
  }

  function defaultGame() {
    return {
      coins: 0, stars: 0, level: 1, xp: 0, streak: 0, lastPlayed: null,
      badges: {}, finished: {}, timersOff: true,
      stats: { sessions: 0, correct: 0, answered: 0, words: 0, seconds: 0, scoring: 2, byType: emptyByType() },
      history: [],
      mission: { day: null, read: false, correct: 0, finished: false },
      week: { id: null, count: 0 },
      practice: { sessions: [], difficult: {}, fluentDone: [], resume: null },
      books: { won: [], pending: 0, offer: [] }
    };
  }

  function cleanName(name) {
    if (typeof name !== "string") return null;
    var n = name.trim();
    return n.length >= 1 && n.length <= NAME_MAX ? n : null;
  }
  function isObj(x) { return x && typeof x === "object" && !Array.isArray(x); }

  function normalizeProfile(p) {
    if (!isObj(p) || typeof p.id !== "string" || !p.id) return null;
    var name = cleanName(p.name);
    if (name === null) return null;
    return {
      id: p.id, name: name,
      avatar: AVATARS.indexOf(p.avatar) >= 0 ? p.avatar : AVATARS[0],
      lang: LANGS.indexOf(p.lang) >= 0 ? p.lang : "es",
      // La mascota reemplaza al avatar (que se conserva por si se vuelve a una versión anterior).
      mascot: Kit.IDS.indexOf(p.mascot) >= 0 ? p.mascot : Kit.fromAvatar(p.avatar),
      mascotChosen: p.mascotChosen === true,
      theme: CHOICES.theme.indexOf(p.theme) >= 0 ? p.theme : "light",
      readScale: CHOICES.readScale.indexOf(p.readScale) >= 0 ? p.readScale : "normal",
      readFont: CHOICES.readFont.indexOf(p.readFont) >= 0 ? p.readFont : "standard",
      sound: typeof p.sound === "boolean" ? p.sound : true,
      // Los perfiles anteriores (sin `timersOff`) pasan una vez a no tener cronómetro.
      timers: isObj(p.game) && p.game.timersOff && typeof p.timers === "boolean" ? p.timers : false,
      stories: CHOICES.stories.indexOf(p.stories) >= 0 ? p.stories : "all",
      allBooks: p.allBooks === true,
      music: p.music !== false,           // música de fondo de los cuentos
      lessons: Course.clean(p.lessons),   // minilecciones que activó el adulto
      game: Object.assign(defaultGame(), isObj(p.game) ? p.game : {}, { timersOff: true })
    };
  }

  function parseStore(raw) {
    var data;
    try { data = JSON.parse(raw); } catch (e) { return emptyStore(); }
    if (!isObj(data) || !Array.isArray(data.profiles)) return emptyStore();
    var store = emptyStore();
    store.lastLang = LANGS.indexOf(data.lastLang) >= 0 ? data.lastLang : null;
    data.profiles.forEach(function (p) {
      var np = normalizeProfile(p);
      if (np && store.profiles.length < MAX_PROFILES) store.profiles.push(np);
    });
    return store;
  }

  // ¿Leer `raw` con parseStore perdería algo? (ilegible, de una versión más nueva o con entradas descartadas)
  function isDamaged(raw) {
    var data;
    try { data = JSON.parse(raw); } catch (e) { return true; }
    if (!isObj(data) || !Array.isArray(data.profiles) || data.version > STORE_VERSION) return true;
    if (data.profiles.length > MAX_PROFILES) return true;
    return data.profiles.some(function (p) { return !normalizeProfile(p) || (p.game !== undefined && !isObj(p.game)); });
  }

  function backupKeys(storage) {
    var out = [], i, k;
    for (i = 0; i < storage.length; i++) { k = storage.key(i); if (k && k.indexOf(BACKUP_PREFIX) === 0) out.push(k); }
    return out;
  }

  // Lee la tienda sin arriesgar datos: lo dañado se copia antes; si no se puede copiar, `writable` es false.
  function loadStore(storage) {
    var raw;
    try { raw = storage.getItem(SAVE_KEY); } catch (e) { return { store: emptyStore(), damaged: false, writable: false }; }
    var res = { store: parseStore(raw), damaged: raw !== null && isDamaged(raw), writable: true };
    if (res.damaged) {
      try {
        if (!backupKeys(storage).some(function (k) { return storage.getItem(k) === raw; }))
          storage.setItem(BACKUP_PREFIX + Date.now(), raw);
      } catch (e) { res.writable = false; }
    }
    return res;
  }

  function removeBackups(storage) {
    try { backupKeys(storage).forEach(function (k) { storage.removeItem(k); }); } catch (e) {}
  }

  // Copia de seguridad que guarda el adulto. Lleva nombres y progreso, sin cifrar.
  function exportData(store) { return JSON.stringify(store, null, 2); }

  // El progreso se pinta como HTML en algunas pantallas: un archivo ajeno no puede traer marcado.
  function hasMarkup(v) {
    if (typeof v === "string") return v.indexOf("<") >= 0;
    if (!v || typeof v !== "object") return false;
    return Object.keys(v).some(function (k) { return hasMarkup(k) || hasMarkup(v[k]); });
  }

  // Todo o nada: {ok:true, store} solo si no se perdería ningún perfil.
  function importData(text) {
    var bad = { ok: false }, data, ids = {};
    if (isDamaged(text)) return bad;
    data = JSON.parse(text);
    if (data.version !== STORE_VERSION || !data.profiles.length) return bad;
    if (data.profiles.some(function (p) { return hasMarkup(p.game); })) return bad;
    var store = parseStore(text);
    if (store.profiles.some(function (p) { var seen = ids[p.id]; ids[p.id] = true; return seen || typeof p.id !== "string" || !p.id; })) return bad;
    return { ok: true, store: store };
  }

  function findProfile(store, id) {
    for (var i = 0; i < store.profiles.length; i++) if (store.profiles[i].id === id) return store.profiles[i];
    return null;
  }

  function newId(store) {
    var id;
    do { id = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); } while (findProfile(store, id));
    return id;
  }

  // Valida una clave de ajuste; devuelve {ok, value} o {ok:false, error}
  function checkSetting(key, value) {
    if (key === "name") { var n = cleanName(value); return n === null ? { ok: false, error: "name" } : { ok: true, value: n }; }
    if (key === "avatar") return AVATARS.indexOf(value) >= 0 ? { ok: true, value: value } : { ok: false, error: "avatar" };
    if (key === "lang") return LANGS.indexOf(value) >= 0 ? { ok: true, value: value } : { ok: false, error: "lang" };
    if (key === "lessons") return Array.isArray(value) && value.every(function (id) { return Course.IDS.indexOf(id) >= 0; })
      ? { ok: true, value: Course.clean(value) } : { ok: false, error: "value" };
    if (key === "mascot") return Kit.IDS.indexOf(value) >= 0 ? { ok: true, value: value } : { ok: false, error: "value" };
    if (key === "sound" || key === "timers" || key === "mascotChosen" || key === "allBooks" || key === "music") return typeof value === "boolean" ? { ok: true, value: value } : { ok: false, error: "value" };
    return CHOICES[key].indexOf(value) >= 0 ? { ok: true, value: value } : { ok: false, error: "value" };
  }

  function addProfile(store, data) {
    if (store.profiles.length >= MAX_PROFILES) return { ok: false, error: "limit" };
    var checked = {}, keys = ["name", "avatar", "lang"];
    for (var i = 0; i < keys.length; i++) {
      var value = keys[i] === "avatar" && data.avatar === undefined ? AVATARS[0] : data[keys[i]];
      var c = checkSetting(keys[i], value);
      if (!c.ok) return c;
      checked[keys[i]] = c.value;
    }
    var profile = {
      id: newId(store), name: checked.name, avatar: checked.avatar, lang: checked.lang, mascot: Kit.fromAvatar(checked.avatar), mascotChosen: false,
      theme: "light", readScale: "normal", readFont: "standard", sound: true, timers: false, stories: "all", allBooks: false, music: true, lessons: [], game: defaultGame()
    };
    store.profiles.push(profile);
    return { ok: true, profile: profile };
  }

  function updateProfile(store, id, patch) {
    var p = findProfile(store, id);
    if (!p) return { ok: false, error: "id" };
    var apply = {};
    for (var i = 0; i < SETTING_KEYS.length; i++) {
      var k = SETTING_KEYS[i];
      if (!Object.prototype.hasOwnProperty.call(patch, k)) continue;
      var c = checkSetting(k, patch[k]);
      if (!c.ok) return c;
      apply[k] = c.value;
    }
    Object.keys(apply).forEach(function (k) { p[k] = apply[k]; });
    return { ok: true };
  }

  function deleteProfile(store, id) {
    for (var i = 0; i < store.profiles.length; i++) {
      if (store.profiles[i].id === id) { store.profiles.splice(i, 1); return true; }
    }
    return false;
  }

  function resetProgress(store, id) {
    var p = findProfile(store, id);
    if (!p) return false;
    p.game = defaultGame();
    return true;
  }

  function resetAll() { return emptyStore(); }

  function toState(profile) {
    var st = Object.assign({}, profile.game);
    SETTING_KEYS.forEach(function (k) { st[k] = profile[k]; });
    return st;
  }

  function applyState(profile, state) {
    var game = {};
    Object.keys(state).forEach(function (k) {
      if (SETTING_KEYS.indexOf(k) >= 0) profile[k] = state[k];
      else game[k] = state[k];
    });
    profile.game = game;
  }

  function makeLock(rng) {
    var r = rng || Math.random;
    var a = 12 + Math.floor(r() * 8), b = 3 + Math.floor(r() * 7);
    return { question: a + " \u00d7 " + b, answer: a * b };
  }

  function checkLock(lock, input) {
    var s = String(input).trim();
    return /^\d+$/.test(s) && parseInt(s, 10) === lock.answer;
  }

  function defaultUiLang(lastLang, browserLang) {
    if (LANGS.indexOf(lastLang) >= 0) return lastLang;
    return typeof browserLang === "string" && /^en/i.test(browserLang) ? "en" : "es";
  }

  var api = {
    STORE_VERSION: STORE_VERSION, SAVE_KEY: SAVE_KEY, LEGACY_KEY: LEGACY_KEY,
    MAX_PROFILES: MAX_PROFILES, NAME_MAX: NAME_MAX, AVATARS: AVATARS, SETTING_KEYS: SETTING_KEYS,
    emptyStore: emptyStore, exportData: exportData, importData: importData, migrateScoring: migrateScoring, loadStore: loadStore, removeBackups: removeBackups, BACKUP_PREFIX: BACKUP_PREFIX, defaultGame: defaultGame, parseStore: parseStore, findProfile: findProfile,
    addProfile: addProfile, updateProfile: updateProfile, deleteProfile: deleteProfile,
    resetProgress: resetProgress, resetAll: resetAll, toState: toState, applyState: applyState,
    makeLock: makeLock, checkLock: checkLock, defaultUiLang: defaultUiLang
  };
  return api;
})();

if (typeof module !== "undefined" && module.exports) module.exports = Profiles;
