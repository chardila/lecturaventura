// Reconocimiento dentro de la página (Vosk), con la misma interfaz que Recognizer más `finish()`.
// La voz se procesa en el aparato: no se guarda ni se envía.
var VoskEngine = (function () {
  "use strict";
  var L = typeof Listening !== "undefined" ? Listening : require("./listening.js");
  var DRAIN_MS = 10000, LOAD_MS = 60000;

  // io: openMic(onChunk) -> {sampleRate, close()}, loadModel() -> modelo, now(), every(ms, fn) -> cancelar.
  function session(opts, io) {
    var mic = null, model = null, rec = null, tracker = null, cancelTick = null;
    var begun = false, finishing = false, ended = false;
    var sent = 0, got = 0, finals = [], partial = "", askedAt = 0, finishedAt = 0;

    function call(name, arg) { if (opts[name]) opts[name](arg); }
    function text() { return finals.concat(partial ? [partial] : []).join(" "); }
    function closeMic() { if (mic) { mic.close(); mic = null; } }
    function end() {
      ended = true;
      if (cancelTick) cancelTick();
      closeMic();
      if (rec) rec.remove();
    }
    function fail(code) {
      if (ended) return;
      end(); call("onError", code); call("onEnd");
    }
    function deliver() {
      var all = text();
      end();
      if (all) call("onFinal", all);
      call("onEnd");
    }
    // Cada bloque enviado devuelve una respuesta; la que sobra es el resultado final.
    function reply(value, isFinal) {
      if (ended) return;
      got++;
      if (isFinal) { if (value) finals.push(value); partial = ""; }
      else if (value !== null) partial = value;
      if (finishing) { if (got > sent) deliver(); return; }
      tracker.heard(text(), io.now());
      if (text()) call("onInterim", text());
    }
    function onChunk(buffer, rms) {
      if (ended || finishing || !rec) return;
      tracker.level(rms, io.now());
      try { rec.acceptWaveform(buffer); sent++; } catch (e) { fail("other"); }
    }
    function begin() {
      if (ended || begun || !mic || !model) return;
      begun = true;
      try {
        rec = new model.KaldiRecognizer(mic.sampleRate);       // sin gramática: no convierte errores en aciertos
        rec.on("partialresult", function (m) { reply(m.result.partial, false); });
        rec.on("result", function (m) { reply(m.result.text, true); });
        rec.on("error", function () { reply(null, false); });
      } catch (e) { fail("other"); return; }
      tracker = L.create(opts.expected, io.now());
      call("onStart");
    }
    function finish() {
      if (ended || finishing) return;
      if (!begun) { end(); call("onEnd"); return; }
      finishing = true;
      finishedAt = io.now();
      closeMic();
      rec.retrieveFinalResult();
    }
    function onTick() {
      if (ended) return;
      var now = io.now();
      if (finishing) { if (now - finishedAt >= DRAIN_MS) deliver(); return; }
      if (begun) { if (tracker.reason(now)) finish(); return; }
      if (!model && now - askedAt >= LOAD_MS) fail("other");
    }
    function start() {
      if (ended || cancelTick) return;
      askedAt = io.now();
      cancelTick = io.every(200, onTick);
      // El micrófono se pide ya, dentro del toque: algunos navegadores lo exigen.
      var asking;
      try { asking = io.openMic(onChunk); } catch (e) { asking = Promise.reject(e); }
      asking.then(function (m) {
        if (ended || finishing) { m.close(); return; }
        mic = m; begin();
      }, function (e) { fail(e && e.name === "NotAllowedError" ? "not-allowed" : "other"); });
      io.loadModel().then(function (m) { model = m; begin(); }, function () { fail("other"); });
    }
    function stop() { if (!ended) end(); }

    return { start: start, stop: stop, finish: finish };
  }

  return { DRAIN_MS: DRAIN_MS, LOAD_MS: LOAD_MS, session: session };
})();

if (typeof module !== "undefined" && module.exports) module.exports = { VoskEngine: VoskEngine };
