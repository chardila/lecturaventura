// Lógica pura para presentar opciones de tareas (sin DOM; se prueba en Node).
var Tasks = (function () {
  "use strict";

  // Baraja una copia de options con Fisher-Yates y remapea el índice answer.
  // Si answer < 0 (p. ej. predict), baraja igual y conserva answer tal cual.
  function shuffleOptions(options, answer, rng) {
    var list = Array.isArray(options) ? options : [];
    var rand = typeof rng === "function" ? rng : Math.random;
    var order = [];
    for (var i = 0; i < list.length; i++) order.push(i);
    for (var k = order.length - 1; k > 0; k--) {
      var j = Math.floor(rand() * (k + 1));
      var tmp = order[k]; order[k] = order[j]; order[j] = tmp;
    }
    var out = order.map(function (idx) { return list[idx]; });
    var nextAnswer = (typeof answer === "number" && answer >= 0 && answer < list.length)
      ? order.indexOf(answer)
      : answer;
    return { options: out, answer: nextAnswer };
  }

  // Marca de cada opción tras responder. answer < 0: pregunta abierta, no hay acierto ni fallo.
  function optionMarks(count, chosen, answer) {
    var marks = [];
    for (var i = 0; i < count; i++) marks.push(null);
    if (answer < 0) { marks[chosen] = "chosen"; return marks; }
    if (chosen !== answer) marks[chosen] = "no";
    marks[answer] = "ok";
    return marks;
  }

  // Hace tocables las palabras de vocabulario. La definición no va en el texto: sería la respuesta
  // de la pregunta que viene después. `loc` elige el idioma.
  function markVocab(text, tasks, loc) {
    (tasks || []).forEach(function (task) {
      var word = task.type === "vocab" && loc(task.word);
      if (!word) return;
      var re = new RegExp("(" + word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "i");
      text = text.replace(re, '<span class="vocab" data-vocab="' + encodeURIComponent(word) + '">$1</span>');
    });
    return text;
  }

  // Preguntas que se pueden oír: oírlas no resuelve la tarea (en ortografía y palabra-imagen, sí).
  function audible(type) { return ["quiz", "predict", "retell", "detector", "vocab"].indexOf(type) >= 0; }

  return { audible: audible, shuffleOptions: shuffleOptions, markVocab: markVocab, optionMarks: optionMarks };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Tasks;
