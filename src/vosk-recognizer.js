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
    var sent = 0, got = 0, finals = [], partial = "", askedAt = 0, finishedAt = 0, repliedAt = 0;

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
    // El reconocedor dejó de funcionar: se entrega lo oído (si hay algo) y se abandona el motor.
    function broke() {
      if (ended) return;
      if (io.broken) io.broken();
      if (text()) deliver(); else fail("other");
    }
    // Cada bloque enviado devuelve una respuesta; la que sobra es el resultado final.
    function reply(value, isFinal) {
      if (ended) return;
      got++;
      repliedAt = io.now();
      if (isFinal) { if (value) finals.push(value); partial = ""; }
      else partial = value;
      if (finishing) { if (got > sent) deliver(); return; }
      tracker.heard(text(), io.now());
      if (text()) call("onInterim", text());
    }
    function onChunk(buffer, rms) {
      if (ended || finishing || !rec) return;
      tracker.level(rms, io.now());
      try { rec.acceptWaveform(buffer); sent++; } catch (e) { broke(); }
    }
    function begin() {
      if (ended || begun || !mic || !model) return;
      begun = true;
      try {
        rec = new model.KaldiRecognizer(mic.sampleRate);       // sin gramática: no convierte errores en aciertos
        rec.on("partialresult", function (m) { reply(m.result.partial, false); });
        rec.on("result", function (m) { reply(m.result.text, true); });
        rec.on("error", broke);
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
      // Solo se da por muerto si calla del todo: un aparato lento sigue respondiendo.
      if (finishing) { if (now - Math.max(finishedAt, repliedAt) >= DRAIN_MS) broke(); return; }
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

  // Micrófono y modelo reales.
  function browserIO() {
    return {
      openMic: function (onChunk) {
        var Ctx = window.AudioContext || window.webkitAudioContext, ctx = new Ctx();
        if (ctx.resume) ctx.resume();
        return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } })
          .then(function (stream) {
            var source = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(4096, 1, 1);
            node.onaudioprocess = function (e) {
              var data = e.inputBuffer.getChannelData(0), sum = 0;
              for (var i = 0; i < data.length; i++) sum += data[i] * data[i];
              onChunk(e.inputBuffer, Math.sqrt(sum / data.length));
            };
            source.connect(node); node.connect(ctx.destination);
            return { sampleRate: ctx.sampleRate, close: function () {
              node.onaudioprocess = null; source.disconnect(); node.disconnect();
              stream.getTracks().forEach(function (t) { t.stop(); });
              ctx.close();
            } };
          }, function (e) { ctx.close(); throw e; });
      },
      loadModel: function () { return VoskModel.load(); },
      now: function () { return Date.now(); },
      every: function (ms, fn) { var id = setInterval(fn, ms); return function () { clearInterval(id); }; }
    };
  }

  return { DRAIN_MS: DRAIN_MS, LOAD_MS: LOAD_MS, session: session, browserIO: browserIO };
})();

// El modelo: se instala solo cuando un adulto lo pide y vive en IndexedDB (base `/vosk`).
var VoskModel = (function () {
  "use strict";
  var MB = 46, FILE = "voz/modelo-es-0.42.tar.gz", LIB = "voz/vosk.js";   // la versión va en el nombre
  var DB = "/vosk", STORE = "FILE_DATA", INSTALL_MS = 600000, PROBE_MS = 3000;
  var loading = null, loadJob = null, current = null, script = null;

  function storageKey(url) { return DB + "/" + url.replace(/[\W]/g, "_") + "/extracted.ok"; }
  function modelUrl() { return new URL(FILE, location.href).href; }

  function available() {
    return typeof window !== "undefined" && !!window.WebAssembly && !!window.indexedDB &&
      !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && location.protocol !== "file:";
  }

  // Mira si está extraído sin crear la base ni dejarla abierta.
  function isInstalled() {
    if (!available()) return Promise.resolve(false);
    return new Promise(function (resolve) {
      // Con un borrado pendiente, `open` espera sin límite.
      var settled = false, timer = setTimeout(function () { answer(false); }, PROBE_MS);
      function answer(found) { if (settled) return; settled = true; clearTimeout(timer); resolve(found); }
      var open = indexedDB.open(DB);
      open.onupgradeneeded = function () { open.transaction.abort(); };
      open.onerror = function (e) { e.preventDefault(); answer(false); };
      open.onsuccess = function () {
        var db = open.result;
        function done(found) { db.close(); answer(found); }
        if (!db.objectStoreNames.contains(STORE)) return done(false);
        var get = db.transaction(STORE).objectStore(STORE).getKey(storageKey(modelUrl()));
        get.onsuccess = function () { done(get.result !== undefined); };
        get.onerror = function () { done(false); };
      };
    });
  }

  function deleteData() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.deleteDatabase(DB);
      var timer = setTimeout(function () { reject(new Error("blocked")); }, 5000);
      req.onsuccess = function () { clearTimeout(timer); resolve(); };
      req.onerror = function () { clearTimeout(timer); reject(new Error("delete")); };
    });
  }

  function library() {
    if (window.Vosk) return Promise.resolve();
    if (script) return script;
    script = new Promise(function (resolve, reject) {
      var tag = document.createElement("script");
      tag.src = LIB;
      tag.onload = function () { resolve(); };
      tag.onerror = function () { tag.remove(); script = null; reject(new Error("vosk.js")); };
      document.head.appendChild(tag);
    });
    return script;
  }

  // `new Vosk.Model` y no `createModel`: este último no avisa cuando la carga falla.
  function open(job, ms) {
    return library().then(function () {
      return new Promise(function (resolve, reject) {
        if (job.cancelled) { reject(new Error("cancelled")); return; }
        var model = new window.Vosk.Model(modelUrl());
        var timer = setTimeout(function () { fail("timeout"); }, ms);
        function fail(why) {
          clearTimeout(timer); job.fail = null;
          model.worker.terminate();     // `terminate()` falla si el modelo no llegó a cargar
          reject(new Error(why));
        }
        job.fail = fail;
        model.on("load", function (m) {
          if (!m.result) { fail("load"); return; }
          clearTimeout(timer); job.fail = null; resolve(model);
        });
        model.on("error", function () { if (job.fail) fail("error"); });   // tras cargar, los errores son del reconocedor
      });
    });
  }

  // Cargar para escuchar. Nunca descarga: si no está instalado, rechaza.
  function load() {
    if (loading) return loading;
    var job = loadJob = { cancelled: false, fail: null };
    var mine = loading = isInstalled().then(function (yes) {
      if (!yes) throw new Error("not-installed");
      return open(job, VoskEngine.LOAD_MS);
    }).then(function (model) {
      if (job.cancelled) { model.worker.terminate(); throw new Error("cancelled"); }
      current = model; return model;
    });
    mine.catch(function () { if (loading === mine) loading = null; });
    return mine;
  }

  // Lo pide un adulto. Borra antes la base: solo debe quedar un modelo (se copia entera a memoria).
  function install() {
    var job = { cancelled: false, fail: null };
    var done = release().then(deleteData).then(function () { return open(job, INSTALL_MS); })
      .then(function (model) { current = model; loading = Promise.resolve(model); })
      .catch(function (e) {
        return deleteData().catch(function () {}).then(function () { throw e; });
      });
    return { done: done, cancel: function () { cancel(job); } };
  }

  function cancel(job) { if (job) { job.cancelled = true; if (job.fail) job.fail("cancelled"); } }
  // También corta una carga en curso: su conexión impediría borrar la base.
  function release() {
    cancel(loadJob); loadJob = null;
    if (current) current.terminate();
    current = null; loading = null;
    return Promise.resolve();
  }
  function remove() { return release().then(deleteData); }
  // Para un modelo que dejó de responder: `terminate()` no serviría.
  function discard() {
    cancel(loadJob); loadJob = null;
    if (current) current.worker.terminate();
    current = null; loading = null;
  }

  return { MB: MB, storageKey: storageKey, available: available, isInstalled: isInstalled, load: load, install: install, remove: remove, discard: discard };
})();

if (typeof module !== "undefined" && module.exports) module.exports = { VoskEngine: VoskEngine, VoskModel: VoskModel };
