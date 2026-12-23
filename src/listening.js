// Cuándo termina una lectura en voz alta (sin DOM; se prueba en Node).
// Vosk no para solo, así que lo decide esta regla. Los tiempos son product-hypothesis.
var Listening = (function () {
  "use strict";
  var P = typeof Practice !== "undefined" ? Practice : require("./practice.js");
  var CONFIG = { silenceMs: 3000, maxMs: 60000, tailMs: 500, level: 0.02 };

  function create(expected, startedAt) {
    var text = "", activeAt = null, allAt = null;
    return {
      // `value` es todo lo oído hasta ahora: resultados finales más el parcial.
      heard: function (value, now) {
        var v = String(value || "").trim();
        if (v === text) return;
        text = v; activeAt = now;
        if (v && P.alignReading(expected, v).allOk) { if (allAt === null) allAt = now; }
        else allAt = null;
      },
      // Quien suena una sílaba no produce texto nuevo, pero tampoco está en silencio.
      level: function (rms, now) { if (text && rms > CONFIG.level) activeAt = now; },
      reason: function (now) {
        if (allAt !== null && now - allAt >= CONFIG.tailMs) return "all";
        if (text && now - activeAt >= CONFIG.silenceMs) return "silence";
        return now - startedAt >= CONFIG.maxMs ? "max" : null;
      }
    };
  }

  return { CONFIG: CONFIG, create: create };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Listening;
