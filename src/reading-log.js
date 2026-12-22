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
    return s;
  }

  // También cuenta lo leído antes de que existiera el registro.
  function isNewStory(game, storyId) {
    var p = game.practice || {};
    var sessions = (game.log && game.log.sessions) || [];
    return !(sessions.some(function (s) { return isObj(s) && s.story === storyId; }) ||
      (game.finished && game.finished[storyId]) ||
      (p.sessions || []).some(function (s) { return s.storyId === storyId; }) ||
      (p.resumes && p.resumes[storyId]) ||
      (p.resume && p.resume.storyId === storyId));
  }

  // FNV-1a de 32 bits: basta para saber si el texto de una frase cambió.
  function hashText(text) {
    var s = String(text).replace(/\s+/g, " ").trim(), h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return ("0000000" + (h >>> 0).toString(16)).slice(-8);
  }

  return {
    ensureLog: ensureLog, startSession: startSession, isNewStory: isNewStory, hashText: hashText
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = ReadingLog;
