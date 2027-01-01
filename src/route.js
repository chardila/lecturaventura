// Lógica pura de «Lectura de hoy» (sin DOM; se prueba en Node). `product-hypothesis`.
var Route = (function () {
  "use strict";

  var HELPS = ["parts", "listen", "text"];      // respuestas a «¿Qué te ayudó hoy?»
  var HISTORY = 60;

  function create(day, lang, reviewDue) {
    return { day: day, lang: lang, steps: lang === "es" && reviewDue ? ["review", "read", "answer"] : ["read", "answer"], done: [] };
  }

  // La guardada, si es de hoy y del mismo idioma; si no, una nueva que conserva la historia a medias.
  function current(saved, day, lang, reviewDue) {
    if (saved && saved.day === day && saved.lang === lang && Array.isArray(saved.steps) && Array.isArray(saved.done)) return saved;
    var r = create(day, lang, reviewDue);
    if (saved && saved.lang === lang && saved.resume) { r.storyId = saved.storyId; r.resume = saved.resume; }
    return r;
  }

  function next(r) { return r.steps.filter(function (s) { return r.done.indexOf(s) < 0; })[0] || null; }
  function complete(r, step) { if (r.steps.indexOf(step) >= 0 && r.done.indexOf(step) < 0) r.done.push(step); }

  // `ids`: historias cortas abiertas, en orden. `recent`: las leídas, de la más nueva a la más antigua.
  function pickStory(ids, finished, resumes, recent) {
    var half = ids.filter(function (id) { return resumes[id]; })[0];
    if (half) return half;
    var unread = ids.filter(function (id) { return !finished[id]; })[0];
    if (unread) return unread;
    function age(id) { var i = recent.indexOf(id); return i < 0 ? Infinity : i; }
    return ids.reduce(function (best, id) { return best === null || age(id) > age(best) ? id : best; }, null);
  }

  // Preguntas que solo tienen sentido antes de saber el final.
  function inline(task) { return task.type === "predict" || task.type === "detector"; }

  function addHelp(game, day, choice) {
    if (HELPS.indexOf(choice) < 0) return false;
    game.routeHelp = [{ date: day, choice: choice }].concat(Array.isArray(game.routeHelp) ? game.routeHelp : []).slice(0, HISTORY);
    return true;
  }

  function helpCounts(list) {
    var out = { parts: 0, listen: 0, text: 0 };
    (Array.isArray(list) ? list : []).forEach(function (h) { if (h && HELPS.indexOf(h.choice) >= 0) out[h.choice]++; });
    return out;
  }

  return { HELPS: HELPS, create: create, current: current, next: next, complete: complete,
    pickStory: pickStory, inline: inline, addHelp: addHelp, helpCounts: helpCounts };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Route;
