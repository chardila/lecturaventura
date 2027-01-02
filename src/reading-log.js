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

  // Quién cerró la frase: la app la aceptó, un adulto la confirmó o se siguió sin más.
  function sentenceOutcome(by, attempts) {
    if (by === "adult") return { src: "adult", out: "adult" };
    if (by === "app") return { src: "asr", out: attempts <= 1 ? "first" : "reread" };
    return attempts > 0 ? { src: "asr", out: "doubt" } : { src: "button", out: "unknown" };
  }

  // Lista cerrada de campos: lo que no está aquí (transcripciones, horas…) no se guarda.
  var UNITS = {
    s: { fields: ["sec", "i", "h", "w", "n", "out", "src", "miss", "said", "ms"], sup: ["audio", "model", "syl"] },
    q: { fields: ["sec", "i", "h", "type", "level", "ok", "ok2"], sup: ["text", "hint", "easy", "ask"] },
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

  function count(into, words) {
    words.forEach(function (w) { into[w] = (Object.prototype.hasOwnProperty.call(into, w) ? into[w] : 0) + 1; });
  }

  // Solo recuentos, nunca porcentajes: quien los muestra decide qué hacer sin datos.
  function metrics(log, opts) {
    function pair() { return { alone: { ok: 0, n: 0 }, supported: { ok: 0, n: 0 } }; }
    var out = {
      sentences: { total: 0, accepted: { alone: 0, supported: 0 }, adult: { alone: 0, supported: 0 },
        doubt: 0, undetermined: 0, firstTry: 0 },
      miss: {}, heard: {}, questions: { comprehension: pair(), spelling: pair(), vocab: pair() }, second: { ok: 0, n: 0 }, ratings: []
    };
    (log && Array.isArray(log.sessions) ? log.sessions : []).forEach(function (s) {
      if (!isObj(s) || !Array.isArray(s.units) || s["void"] || (opts && opts.onlyFirst && s.first !== true)) return;
      if (opts && opts.lang && s.lang !== opts.lang) return;
      if (s.rating) out.ratings.push({ id: s.id, day: s.day, rating: s.rating });
      s.units.forEach(function (u) {
        if (!isObj(u)) return;
        var alone = !(u.sup && u.sup.length);
        if (u.k === "s") {
          var t = out.sentences;
          t.total++;
          var help = alone ? "alone" : "supported";
          if (u.src === "adult") t.adult[help]++;
          else if (u.src === "asr" && (u.out === "first" || u.out === "reread")) {
            t.accepted[help]++;
            if (alone && u.out === "first") t.firstTry++;
          } else if (u.src === "asr" && (u.out === "doubt" || u.out === "modeled")) t.doubt++;
          else t.undetermined++;
          var asked = Array.isArray(u.miss) ? u.miss : [];
          count(out.miss, asked);
          count(out.heard, Array.isArray(u.said) ? u.said : asked);   // antes solo se podía oír
        } else if (u.k === "q" && typeof u.ok === "boolean") {
          var c = out.questions[skillOf(u.type)][alone ? "alone" : "supported"];
          c.n++;
          if (u.ok) c.ok++;
          if (typeof u.ok2 === "boolean") { out.second.n++; if (u.ok2) out.second.ok++; }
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

  // Segundo intento, con apoyo: se anota en la pregunta ya guardada sin cambiar el primero.
  function second(game, id, info) {
    var log = id ? ensureLog(game) : null, s = log && findSession(log, id);
    var u = s && s.units.filter(function (x) { return x && x.k === "q" && x.sec === info.sec && x.i === info.i; })[0];
    if (!u || u.ok !== false || u.ok2 !== undefined) return false;
    u.ok2 = !!info.ok;
    return true;
  }

  // La historia se leyó después de ver sus palabras clave.
  function markPre(game, id) {
    var log = id ? ensureLog(game) : null, s = log && findSession(log, id);
    if (!s) return false;
    s.pre = true;
    return true;
  }

  function finish(game, id) {
    var log = id ? ensureLog(game) : null, s = log && findSession(log, id);
    if (!s) return false;
    s.done = true;
    return true;
  }

  // Lo que se sabe de la frase o pregunta en curso, hasta que se cierra.
  function newTrack() { return { sup: [], n: 0, miss: [], said: [] }; }
  function mark(track, name) { if (track.sup.indexOf(name) < 0) track.sup.push(name); }

  function add(list, word) { if (list.indexOf(word) < 0) list.push(word); }
  // Una pausa guardada antes no trae `said`: entonces pedir una palabra era oírla.
  function saidOf(track) { return track.said || (track.said = track.miss.slice()); }
  function seeSyllables(track, word) { saidOf(track); add(track.miss, word); mark(track, "syl"); }
  function askWord(track, word) {
    add(saidOf(track), word);
    add(track.miss, word);
    mark(track, "model");
  }

  function sentenceUnit(track, info) {
    var how = sentenceOutcome(info.by, track.n);
    return { k: "s", sec: info.sec, i: info.i, h: hashText(info.text), w: info.w, n: track.n,
      out: how.out, src: how.src, sup: track.sup.slice(), miss: track.miss.slice(), said: saidOf(track).slice(), ms: info.ms };
  }

  function questionUnit(track, info) {
    var u = { k: "q", sec: info.sec, i: info.i, h: hashText(info.text), type: info.type,
      sup: track.sup.concat(info.easy ? ["easy"] : []) };
    if (typeof info.ok === "boolean") u.ok = info.ok;
    return u;
  }

  // Cifras de una sola sesión, aunque esté anulada (para revisarla).
  function summary(s) {
    var one = {};
    for (var k in s) one[k] = s[k];
    one["void"] = false;
    return { id: s.id, story: s.story, lang: s.lang, day: s.day, mode: s.mode, done: !!s.done,
      "void": !!s["void"], rating: s.rating || null, metrics: metrics({ sessions: [one] }) };
  }

  // Para ordenar: «2026-1-5» como texto iría detrás de «2026-12-1».
  function dayOrder(day) {
    var p = String(day).split("-");
    return (+p[0] || 0) * 10000 + (+p[1] || 0) * 100 + (+p[2] || 0);
  }

  var MAX_WEEKS = 4, MAX_LISTED = 20;

  // Por idioma: semanas con lecturas y sesiones, lo reciente primero.
  function report(log, weekOf) {
    var all = (log && Array.isArray(log.sessions) ? log.sessions : []).map(function (s, n) { return { s: s, n: n }; })
      .filter(function (x) { return isObj(x.s) && Array.isArray(x.s.units) && x.s.units.length > 0; })
      .sort(function (a, b) { return (dayOrder(b.s.day) - dayOrder(a.s.day)) || (b.n - a.n); })
      .map(function (x) { return x.s; });
    var langs = [];
    all.forEach(function (s) { if (langs.indexOf(s.lang) < 0) langs.push(s.lang); });
    return langs.map(function (lang) {
      var mine = all.filter(function (s) { return s.lang === lang; }), weeks = [], byWeek = {};
      mine.forEach(function (s) {
        var week = s["void"] ? null : weekOf(s.day);
        if (!week) return;
        if (!byWeek["w" + week]) {
          if (weeks.length >= MAX_WEEKS) return;
          weeks.push(byWeek["w" + week] = { week: week, list: [] });
        }
        byWeek["w" + week].list.push(s);
      });
      return {
        lang: lang,
        weeks: weeks.map(function (w) {
          var l = { sessions: w.list };
          return { week: w.week, all: metrics(l), first: metrics(l, { onlyFirst: true }) };
        }),
        sessions: mine.slice(0, MAX_LISTED).map(summary)
      };
    });
  }

  return {
    summary: summary, report: report,
    newId: newId, open: open, record: record, second: second, markPre: markPre, finish: finish,
    newTrack: newTrack, mark: mark, askWord: askWord, seeSyllables: seeSyllables, sentenceUnit: sentenceUnit, questionUnit: questionUnit,
    skillOf: skillOf, metrics: metrics,
    MAX_UNITS: MAX_UNITS, prune: prune, setVoid: setVoid, setRating: setRating,
    sentenceOutcome: sentenceOutcome, putUnit: putUnit,
    ensureLog: ensureLog, startSession: startSession, isNewStory: isNewStory, hashText: hashText
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = ReadingLog;
