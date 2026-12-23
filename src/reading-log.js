// Registro de eventos de lectura (sin DOM; se prueba en Node). Ver docs/09-events-and-metrics.md.
var ReadingLog = (function () {
  "use strict";

  var VERSION = 1;

  function isObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }

  // null si el registro es de una versión más nueva: no se toca.
  function ensureLog(game) {
    var log = game.log;
    if (isObj(log) && log.v > VERSION) return null;
    if (!isObj(log) || !Array.isArray(log.sessions)) log = game.log = { v: VERSION, sessions: [] };
    log.sessions = log.sessions.filter(function (s) { return isObj(s) && Array.isArray(s.units); });
    return log;
  }

  function findSession(log, id) {
    for (var i = 0; i < log.sessions.length; i++) if (log.sessions[i].id === id) return log.sessions[i];
    return null;
  }

  function startSession(log, info) {
    var s = findSession(log, info.id);
    if (s) return s;
    s = { id: info.id, story: info.story, lang: info.lang, mode: info.mode, day: info.day,
      first: info.first, asr: info.asr, done: false, "void": false, rating: null, units: [] };
    log.sessions.push(s);
    if (!isObj(log.seen)) log.seen = {};     // sobrevive al recorte de sesiones
    log.seen[info.story] = true;
    return s;
  }

  // También cuenta lo leído antes de que existiera el registro.
  function isNewStory(game, storyId) {
    var p = game.practice || {}, log = game.log || {};
    function has(list, key) {
      return Array.isArray(list) && list.some(function (x) { return isObj(x) && x[key] === storyId; });
    }
    return !((log.seen && log.seen[storyId]) || has(log.sessions, "story") ||
      (game.finished && game.finished[storyId]) || has(p.sessions, "storyId") ||
      (p.resumes && p.resumes[storyId]) || (p.resume && p.resume.storyId === storyId));
  }

  // FNV-1a de 32 bits: basta para saber si el texto de una frase cambió.
  function hashText(text) {
    var s = String(text).replace(/\s+/g, " ").trim(), h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return ("0000000" + (h >>> 0).toString(16)).slice(-8);
  }

  function sentenceOutcome(r) {
    if (r.modeled) return "modeled";
    if (r.src === "button") return "unknown";
    return r.attempts <= 1 ? "first" : "reread";
  }

  // Lista cerrada de campos: lo que no está aquí (transcripciones, horas…) no se guarda.
  var UNITS = {
    s: { fields: ["sec", "i", "h", "w", "n", "out", "src", "miss", "ms"], sup: ["audio", "model"] },
    q: { fields: ["sec", "i", "h", "type", "level", "ok"], sup: ["text", "hint", "easy"] },
    r: { fields: ["sec"], sup: ["audio", "easy"] }
  };
  var LEVELS = ["literal", "inferential"];

  // Gana el primer evento de cada frase, pregunta o sección: retomar no duplica.
  function putUnit(session, unit) {
    var kind = UNITS.hasOwnProperty(unit.k) && UNITS[unit.k];
    if (!kind) return false;
    if (session.units.some(function (u) { return u && u.k === unit.k && u.sec === unit.sec && u.i === unit.i; })) return false;
    var out = { k: unit.k };
    kind.fields.forEach(function (f) {
      if (unit[f] === undefined || (f === "level" && LEVELS.indexOf(unit[f]) < 0)) return;
      out[f] = Array.isArray(unit[f]) ? unit[f].slice() : unit[f];
    });
    out.sup = (unit.sup || []).filter(function (x) { return kind.sup.indexOf(x) >= 0; });
    session.units.push(out);
    return true;
  }

  var MAX_UNITS = 2000;
  var RATINGS = ["words", "groups", "expressive"];

  // Borra sesiones enteras, las más antiguas primero; nunca la que está en curso ni la última.
  function prune(log, keepId, max) {
    var limit = max === undefined ? MAX_UNITS : max;
    function keep(s, i) { return s.id === keepId || i === log.sessions.length - 1; }
    log.sessions = log.sessions.filter(function (s, i) { return s.units.length > 0 || keep(s, i); });
    var total = log.sessions.reduce(function (n, s) { return n + s.units.length; }, 0);
    log.sessions = log.sessions.filter(function (s, i) {
      if (total <= limit || keep(s, i)) return true;
      total -= s.units.length;
      return false;
    });
  }

  function setVoid(log, id, value) {
    var s = findSession(log, id);
    if (!s) return false;
    s["void"] = !!value;
    return true;
  }

  function setRating(log, id, rating) {
    var s = findSession(log, id);
    if (!s || s.mode !== "practice" || (rating !== null && RATINGS.indexOf(rating) < 0)) return false;
    s.rating = rating;
    return true;
  }

  function skillOf(type) {
    if (["missing", "syllable", "sentence", "spellfix"].indexOf(type) >= 0) return "spelling";
    if (["vocab", "wordimage"].indexOf(type) >= 0) return "vocab";
    return "comprehension";
  }

  // Solo recuentos, nunca porcentajes: quien los muestra decide qué hacer sin datos.
  function metrics(log, opts) {
    function pair() { return { alone: { ok: 0, n: 0 }, supported: { ok: 0, n: 0 } }; }
    var out = {
      sentences: { total: 0, observed: 0, undetermined: 0, independent: 0, firstTry: 0 },
      miss: {}, questions: { comprehension: pair(), spelling: pair(), vocab: pair() }, ratings: []
    };
    (log && Array.isArray(log.sessions) ? log.sessions : []).forEach(function (s) {
      if (!isObj(s) || !Array.isArray(s.units) || s["void"] || (opts && opts.onlyFirst && s.first !== true)) return;
      if (s.rating) out.ratings.push({ id: s.id, day: s.day, rating: s.rating });
      s.units.forEach(function (u) {
        if (!isObj(u)) return;
        var alone = !(u.sup && u.sup.length);
        if (u.k === "s") {
          var t = out.sentences;
          t.total++;
          if (u.src === "asr") t.observed++; else t.undetermined++;
          if (u.src === "asr" && alone && (u.out === "first" || u.out === "reread")) {
            t.independent++;
            if (u.out === "first") t.firstTry++;
          }
          (Array.isArray(u.miss) ? u.miss : []).forEach(function (w) {
            out.miss[w] = (Object.prototype.hasOwnProperty.call(out.miss, w) ? out.miss[w] : 0) + 1;
          });
        } else if (u.k === "q" && typeof u.ok === "boolean") {
          var c = out.questions[skillOf(u.type)][alone ? "alone" : "supported"];
          c.n++;
          if (u.ok) c.ok++;
        }
      });
    });
    return out;
  }

  var ID_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
  // Solo azar: el id no debe decir a qué hora se leyó.
  function newId(random) {
    var r = random || Math.random, id = "";
    for (var i = 0; i < 16; i++) id += ID_CHARS.charAt(Math.floor(r() * ID_CHARS.length));
    return id;
  }

  // Abre (o retoma) una sesión y devuelve su id; null si no se puede registrar.
  function open(game, info) {
    var fresh = isNewStory(game, info.story), log = ensureLog(game);
    if (!log) return null;
    var id = info.id || newId();
    startSession(log, { id: id, story: info.story, lang: info.lang, mode: info.mode,
      day: info.day, first: fresh, asr: info.asr });
    return id;
  }

  function record(game, id, unit) {
    var log = id ? ensureLog(game) : null, s = log && findSession(log, id);
    if (!s || !putUnit(s, unit)) return false;
    prune(log, id);
    return true;
  }

  function finish(game, id) {
    var log = id ? ensureLog(game) : null, s = log && findSession(log, id);
    if (!s) return false;
    s.done = true;
    return true;
  }

  // Lo que se sabe de la frase o pregunta en curso, hasta que se cierra.
  function newTrack() { return { sup: [], n: 0, miss: [] }; }
  function mark(track, name) { if (track.sup.indexOf(name) < 0) track.sup.push(name); }

  function sentenceUnit(track, info) {
    var src = info.heard ? "asr" : "button";
    return { k: "s", sec: info.sec, i: info.i, h: hashText(info.text), w: info.w, n: track.n,
      out: sentenceOutcome({ src: src, attempts: track.n, modeled: track.miss.length > 0 }),
      src: src, sup: track.sup.slice(), miss: track.miss.slice(), ms: info.ms };
  }

  function questionUnit(track, info) {
    var u = { k: "q", sec: info.sec, i: info.i, h: hashText(info.text), type: info.type,
      sup: track.sup.concat(info.easy ? ["easy"] : []) };
    if (typeof info.ok === "boolean") u.ok = info.ok;
    return u;
  }

  return {
    newId: newId, open: open, record: record, finish: finish,
    newTrack: newTrack, mark: mark, sentenceUnit: sentenceUnit, questionUnit: questionUnit,
    skillOf: skillOf, metrics: metrics,
    MAX_UNITS: MAX_UNITS, prune: prune, setVoid: setVoid, setRating: setRating,
    sentenceOutcome: sentenceOutcome, putUnit: putUnit,
    ensureLog: ensureLog, startSession: startSession, isNewStory: isNewStory, hashText: hashText
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = ReadingLog;
