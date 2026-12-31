// Lógica pura del repaso de palabras (sin DOM; se prueba en Node).
// `practice.difficult` dice qué palabras están en repaso; `practice.review` dice cuándo toca cada una.
// Una palabra sin entrada en `review` (perfiles anteriores) está pendiente ya.
var Review = (function () {
  "use strict";

  // Otros nombres locales: un `var Practice` aquí taparía la global en el navegador.
  var P = typeof Practice !== "undefined" ? Practice : require("./practice.js");
  var C = typeof Calendar !== "undefined" ? Calendar : require("./calendar.js");

  // Días hasta cada repaso. `product-hypothesis`: sin evaluar.
  var INTERVALS = [1, 3, 7];
  var SIZE = 3;
  var HISTORY = 60;

  function has(obj, k) { return Object.prototype.hasOwnProperty.call(obj, k); }

  function schedule(practice, word, step, today, from) {
    var entry = { due: C.addDays(today, INTERVALS[step]), step: step };
    if (from && from.phrase) { entry.phrase = from.phrase; entry.storyId = from.storyId; }
    practice.review[word] = entry;
  }

  // Palabras con las que se pidió ayuda: vuelven al primer intervalo, con la frase donde pasó.
  function addHelped(practice, words, phrases, today) {
    practice.difficult = P.mergeDifficult(practice.difficult, words);
    words.forEach(function (w) {
      var key = P.cleanWord(w);
      if (!key) return;
      var from = phrases && has(phrases, key) ? phrases[key] : has(practice.review, key) ? practice.review[key] : null;
      schedule(practice, key, 0, today, from);
    });
  }

  // Días de atraso; null si no hay fecha que entender.
  function late(practice, word, today) {
    return has(practice.review, word) ? C.daysBetween(practice.review[word].due, today) : null;
  }

  function dueWords(practice, today) {
    var days = {};
    return Object.keys(practice.difficult).filter(function (w) {
      var d = late(practice, w, today);
      days[w] = d === null ? Infinity : d;
      return days[w] >= 0;
    }).sort(function (a, b) {
      return (days[a] === days[b] ? 0 : days[b] > days[a] ? 1 : -1) ||
        (practice.difficult[b] - practice.difficult[a]) || (b.length - a.length);
    }).slice(0, SIZE);
  }

  // Lo decide quien lee. Tras el último intervalo la palabra sale del repaso.
  function answer(practice, word, read, today) {
    var from = has(practice.review, word) ? practice.review[word] : null;
    var step = from && INTERVALS[from.step] !== undefined ? from.step : 0;
    practice.reviews.unshift({ date: today, word: word, read: read });
    practice.reviews = practice.reviews.slice(0, HISTORY);
    if (!read) schedule(practice, word, 0, today, from);
    else if (step < INTERVALS.length - 1) schedule(practice, word, step + 1, today, from);
    else { delete practice.review[word]; delete practice.difficult[word]; }
  }

  // La frase en la que se vuelve a ver la palabra: la de otra historia abierta y, si no hay, la original.
  // `stories`: [{id, sentences}] de las historias abiertas.
  function context(word, entry, stories) {
    function holds(s) { return s.split(/\s+/).some(function (t) { return P.cleanWord(t) === word; }); }
    for (var i = 0; i < stories.length; i++) {
      if (entry && stories[i].id === entry.storyId) continue;
      var found = stories[i].sentences.filter(holds)[0];
      if (found) return found;
    }
    return (entry && entry.phrase) || null;
  }

  return { INTERVALS: INTERVALS, SIZE: SIZE, HISTORY: HISTORY, addHelped: addHelped, dueWords: dueWords, answer: answer, context: context };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Review;
