// Palabras clave que se ven antes de leer una historia (lógica y datos; sin DOM).
// Las palabras y los ejemplos los revisa una persona antes de publicar.
var Keywords = (function () {
  "use strict";

  // Otro nombre local: un `var Practice` aquí taparía la global en el navegador.
  var P = typeof Practice !== "undefined" ? Practice : require("./practice.js");

  // Solo la Isla del Tesoro, por ahora. Ninguna palabra debe resolver un ejercicio de su historia.
  var LIST = {
    "island-1": [
      { word: "flecha", example: "La flecha muestra para dónde ir." },
      { word: "roca", example: "Una roca es una piedra muy grande." },
      { word: "cofre", example: "Guardo mis colores en un cofre." }
    ],
    "island-2": [
      { word: "puerto", example: "En el puerto se amarran las lanchas." },
      { word: "baúl", example: "La abuela guarda las cobijas en un baúl." },
      { word: "niebla", example: "Con niebla casi no se ve lejos." }
    ],
    "island-3": [
      { word: "arena", example: "En la playa hago torres de arena." },
      { word: "mochila", example: "Llevo los cuadernos en la mochila." },
      { word: "detector" }
    ]
  };

  // Si después se pregunta qué significa la palabra, un ejemplo daría la respuesta: solo leerla y oírla.
  function asked(story, word) {
    return story.sections.some(function (sec) {
      return (sec.tasks || []).some(function (t) {
        return t.type === "vocab" && t.word && P.normalizeWords(t.word.es).indexOf(P.normalizeWords(word)[0]) >= 0;
      });
    });
  }

  function forStory(story, lang) {
    if (lang !== "es" || !Object.prototype.hasOwnProperty.call(LIST, story.id)) return [];
    return LIST[story.id].map(function (k) {
      return k.example && !asked(story, k.word) ? { word: k.word, example: k.example } : { word: k.word };
    });
  }

  return { LIST: LIST, forStory: forStory };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Keywords;
