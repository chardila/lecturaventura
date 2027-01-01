var test = require("node:test");
var assert = require("node:assert/strict");
var N = require("../tools/generar-narracion.js");

var books = [{ id: "x", pages: [{ es: "Hola." }, { es: "Adiós." }] }];
var estilos = { x: ["cheerful", "sad"] };

test("pageClips: una por página, con estilo; las notas deben cuadrar", function () {
  var p = N.pageClips(books, estilos, ["x"]);
  assert.deepEqual(p.map(function (c) { return [c.page, c.text]; }), [[1, "Hola."], [2, "Adiós."]]);
  assert.ok(p[1].style.endsWith(" sad"));
  assert.throws(function () { N.pageClips(books, { x: ["una"] }, ["x"]); }, /x/);
  assert.throws(function () { N.pageClips(books, estilos, ["y"]); }, /y/);
});

test("pageClips: un texto repetido se narra una sola vez", function () {
  var p = N.pageClips([{ id: "x", pages: [{ es: "Fin." }, { es: "Fin." }] }], estilos, ["x"]);
  assert.equal(p.length, 1);
  assert.ok(p[0].style.endsWith(" cheerful"));
});

test("requestBody: modelo, voz, texto intacto y estilo", function () {
  var p = N.pageClips(books, estilos, ["x"])[0], b = N.requestBody(p);
  assert.equal(b.model, "gemini-3.8-flash-tts");
  assert.deepEqual(b.generation_config, { speech_config: [{ voice: "es-419-podcaster-13" }] });
  assert.deepEqual(b.response_format, { type: "audio" });
  assert.deepEqual(b.input, [{ type: "user_input", content: [{ type: "text", text: "Hola.",
    annotations: [{ type: "speech_metadata", style: p.style }] }] }]);
});

test("audioFrom: saca el audio o falla", function () {
  var r = { steps: [{ type: "model_output", content: [{ type: "audio", data: Buffer.from("abc").toString("base64") }] }] };
  assert.equal(String(N.audioFrom(r)), "abc");
  assert.throws(function () { N.audioFrom({ steps: [] }); });
});

test("narrate: ante dos 429 seguidos se detiene y conserva lo hecho", async function () {
  var p = N.pageClips(books, estilos, ["x"]), saved = [], waits = [], n = 0;
  var r = await N.narrate(p, {
    synthesize: async function () { if (n++) throw Object.assign(new Error("cuota"), { status: 429 }); return Buffer.from("w"); },
    save: async function () { return { sha: "s", seconds: 1 }; },
    record: function (k) { saved.push(k); }, sleep: async function (ms) { waits.push(ms); }
  });
  assert.deepEqual([r.done, r.stopped, saved], [1, true, [p[0].key]]);
  assert.deepEqual(waits, [60000]);
});

test("narrate: una respuesta sin audio no guarda ni anota, y sigue", async function () {
  var saved = 0, noted = 0;
  var r = await N.narrate(N.pageClips(books, estilos, ["x"]), {
    synthesize: async function (p) { if (p.page === 1) throw new Error("sin audio"); return Buffer.from("w"); },
    save: async function () { saved++; return { sha: "s", seconds: 1 }; },
    record: function () { noted++; }, sleep: async function () {}
  });
  assert.deepEqual([r.done, r.failed, saved, noted, r.stopped], [1, 1, 1, 1, false]);
});

test("narrate: con la clave rechazada no sigue intentando", async function () {
  var calls = 0;
  var r = await N.narrate(N.pageClips(books, estilos, ["x"]), {
    synthesize: async function () { calls++; throw Object.assign(new Error("no"), { status: 403 }); },
    save: async function () {}, record: function () {}, sleep: async function () {}
  });
  assert.deepEqual([calls, r.stopped, r.done], [1, true, 0]);
});

test("pending: vuelve a narrar si cambia el archivo o la nota", function () {
  var p = N.pageClips(books, estilos, ["x"]);
  var record = {};
  p.forEach(function (c) { record[c.key] = N.entry(c, "s1"); });
  assert.equal(N.pending(p, record, function () { return "s1"; }).length, 0);
  assert.equal(N.pending(p, record, function () { return "otro"; }).length, 2);
  assert.equal(N.pending(N.pageClips(books, { x: ["cheerful", "angry"] }, ["x"]), record, function () { return "s1"; }).length, 1);
});

test("suspicious: duración rara para el texto", function () {
  var text = "a".repeat(120);
  assert.equal(N.suspicious(text, 10), false);
  assert.equal(N.suspicious(text, 2), true);
  assert.equal(N.suspicious(text, 40), true);
});

test("gain: hacia -18 LUFS sin pasar el pico de -2", function () {
  assert.equal(N.gain("  I:         -23.0 LUFS\n  Peak:      -12.0 dBFS"), 5);
  assert.equal(N.gain("  I:         -23.0 LUFS\n  Peak:       -4.0 dBFS"), 2);
  assert.throws(function () { N.gain("nada"); });
});

test("narrate: si falla guardar no vuelve a pedir el audio (se paga) y se detiene", async function () {
  var calls = 0;
  var r = await N.narrate(N.pageClips(books, estilos, ["x"]), {
    synthesize: async function () { calls++; return Buffer.from("w"); },
    save: async function () { throw new Error("ffmpeg falló"); },
    record: function () {}, sleep: async function () {}
  });
  assert.deepEqual([calls, r.stopped, r.done], [1, true, 0]);
});

function done(keys) {
  return { done: true, metadata: { state: "BATCH_STATE_SUCCEEDED" }, response: { inlinedResponses: { inlinedResponses: keys.map(function (k) {
    return { metadata: { key: k }, response: { candidates: [{ content: { parts: [{ inlineData: { data: Buffer.from(k).toString("base64") } }] } }] } };
  }) } } };
}

test("batchBody: una petición por página, con su voz, estilo y clave", function () {
  var p = N.pageClips(books, estilos, ["x"]), reqs = N.batchBody(p).batch.input_config.requests.requests;
  assert.deepEqual(reqs.map(function (r) { return r.metadata.key; }), [p[0].key, p[1].key]);
  assert.deepEqual(reqs[0].request.contents, [{ role: "user", parts: [{ text: "Hola.", speechMetadata: { style: p[0].style } }] }]);
  assert.deepEqual(reqs[0].request.generationConfig, { responseModalities: ["AUDIO"],
    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "es-419-podcaster-13" } } } });
});

test("narrateBatch: anota el lote, guarda cada audio y olvida el lote", async function () {
  var p = N.pageClips(books, estilos, ["x"]), job = null, jobs = [], saved = [], polls = 0;
  var r = await N.narrateBatch(p, {
    submit: async function () { return "batches/1"; },
    status: async function () { return polls++ ? done([p[0].key]) : { metadata: { state: "BATCH_STATE_RUNNING" } }; },
    loadJob: function () { return job; }, storeJob: function (j) { job = j; jobs.push(j && j.name); },
    save: async function (page, wav) { saved.push(String(wav)); return { sha: "s", seconds: 1 }; },
    record: function () {}, sleep: async function () {}
  });
  assert.deepEqual([r.done, r.failed, saved, jobs], [1, 1, [p[0].key], ["batches/1", null]]);   // la segunda no volvió: pendiente
});

test("narrateBatch: un lote ya enviado se recoge sin volver a pagarlo", async function () {
  var p = N.pageClips(books, estilos, ["x"]), sent = [];
  var job = { name: "batches/viejo", keys: [p[0].key] };
  var r = await N.narrateBatch(p, {
    submit: async function (pages) { sent.push(pages.map(function (c) { return c.key; })); return "batches/2"; },
    status: async function (name) { return done(name === "batches/viejo" ? [p[0].key] : [p[1].key]); },
    loadJob: function () { return job; }, storeJob: function (j) { job = j; },
    save: async function () { return { sha: "s", seconds: 1 }; }, record: function () {}, sleep: async function () {}
  });
  assert.deepEqual([r.done, sent], [2, [[p[1].key]]]);
});

var Practice = require("../src/practice.js");
var Voice = require("../src/voice.js");
var content = { worlds: [
  { long: true, stories: [{ id: "larga", sections: [
    { text: { es: "Nubi llegó hoy. ¡Plof!", en: "Puff came today. Plop!" }, easy: { es: "Nubi está aquí." } }] }] },
  { stories: [{ id: "corta", sections: [{ text: { es: "El barco zarpa.", en: "The ship sails." } }] }] }
] };

test("storyClips: de las historias largas, secciones y frases en español y secciones en inglés", function () {
  var c = N.storyClips(content, Practice, function (w) { return w.long; });
  assert.deepEqual(c.map(function (p) { return [p.lang, p.voice, p.text]; }), [
    ["es", "es-419-podcaster-13", "Nubi llegó hoy. ¡Plof!"],
    ["es", "es-419-podcaster-13", "Nubi está aquí."],
    ["es", "es-419-podcaster-13", "Nubi llegó hoy."],
    ["en", "en-us-storyteller-1", "Puff came today. Plop!"]
  ]);
  assert.equal(c[0].key, Voice.key("es", "Nubi llegó hoy. ¡Plof!"));
  assert.match(c[0].style, /storyteller/);
  assert.match(c[2].style, /learning to read/);      // la frase suelta, más calmada
  assert.match(c[3].style, /^Children's storyteller/);
});

test("un clip en inglés pide su voz, y cambiar de voz lo deja pendiente", function () {
  var en = N.storyClips(content, Practice, function (w) { return w.long; })[3];
  assert.deepEqual(N.requestBody(en).generation_config, { speech_config: [{ voice: "en-us-storyteller-1" }] });
  assert.equal(N.batchBody([en]).batch.input_config.requests.requests[0].request.generationConfig
    .speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, "en-us-storyteller-1");
  var record = {}; record[en.key] = N.entry(en, "s1");
  assert.equal(record[en.key].voice, "en-us-storyteller-1");
  assert.equal(N.pending([en], record, function () { return "s1"; }).length, 0);
  record[en.key].voice = "otra";
  assert.equal(N.pending([en], record, function () { return "s1"; }).length, 1);
});

test("englishClips: cada página en inglés, una vez, con la voz y la indicación en inglés", function () {
  var c = N.englishClips([{ id: "x", pages: [{ en: "A house for Mouse." }, { en: "A house for Mouse." }, { en: "End." }] }]);
  assert.deepEqual(c.map(function (p) { return [p.lang, p.voice, p.bookId, p.page, p.text]; }),
    [["en", "en-us-storyteller-1", "x", 1, "A house for Mouse."]]);
  assert.equal(c[0].key, Voice.key("en", "A house for Mouse."));
  assert.match(c[0].style, /^Children's storyteller/);
});
