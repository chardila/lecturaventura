// Narra con Gemini y reemplaza audio/<idioma>/<clave>.mp3: las páginas en español de los cuentos,
// o las historias largas (--long) y las del sendero (--path): secciones en español e inglés y frases en español.
// o (--books-en) las páginas en inglés de los cuentos. Las palabras sueltas se quedan con edge-tts.
// Uso: node tools/generar-narracion.js (--book <id>... | --all | --long | --path | --books-en) [--dry-run] [--batch]
// --batch usa la API de lotes: tiene un límite aparte del de peticiones por día y cuesta la mitad.
// La clave se lee de ~/.config/gemini-tts.key y nunca se imprime.
var fs = require("fs");
var os = require("os");
var path = require("path");
var crypto = require("crypto");
var spawnSync = require("child_process").spawnSync;
var Voice = require("../src/voice.js");
var G = require("./generar-voces.js");

var MODEL = "gemini-3.8-flash-tts", VOICE = "es-419-podcaster-13";
var API = "https://generativelanguage.googleapis.com/v1beta/interactions";
var API_ROOT = "https://generativelanguage.googleapis.com/v1beta/";
var EN_VOICE = "en-us-storyteller-1";
var CHUNK = 40;                                   // páginas por lote: la respuesta trae los audios dentro
var BASE = "Colombian Spanish children's storyteller reading a bedtime story aloud to a young child. " +
  "Very expressive and playful, clear diction, unhurried, with dramatic pauses and a different voice for each character.";
var CLEAR = "Colombian Spanish teacher reading one sentence aloud to a child who is learning to read. " +
  "Warm and natural, slow, very clear diction, no exaggeration.";
var BASE_EN = "Children's storyteller reading a bedtime story aloud to a young child. " +
  "Very expressive and playful, clear diction, unhurried, with dramatic pauses and a different voice for each character.";
var ROOT = path.join(__dirname, "..");
var RECORD = path.join(ROOT, "tools", "narracion.json");
var JOB = path.join(ROOT, ".superpowers", "narracion-lote.json");   // lote enviado y aún sin recoger (ignorado por git)

function pageClips(books, estilos, ids) {
  var seen = {}, out = [];
  ids.forEach(function (id) {
    var book = books.filter(function (b) { return b.id === id; })[0];
    if (!book) throw new Error("No existe el cuento " + id);
    var notes = estilos[id] || [];
    if (notes.length !== book.pages.length) throw new Error("El cuento " + id + " necesita " + book.pages.length + " notas y tiene " + notes.length);
    book.pages.forEach(function (p, i) {
      var key = Voice.key("es", p.es);
      if (seen[key]) return;                      // mismo texto: mismo MP3 y mismo registro
      seen[key] = true;
      out.push({ key: key, lang: "es", voice: VOICE, bookId: id, page: i + 1, text: Voice.normalize(p.es), style: BASE + " " + notes[i] });
    });
  });
  return out;
}

// Secciones (en ambos idiomas) y frases (en español) de los mundos que pasen `pick`.
function storyClips(content, practice, pick) {
  var seen = {}, sections = [], sentences = [], english = [];
  function add(list, lang, voice, style, story, label, text) {
    var t = Voice.normalize(text || "");
    if (!t || t.split(" ").length < 2) return;     // una palabra sola comparte clip con la práctica
    var key = Voice.key(lang, t);
    if (seen[key]) return;
    seen[key] = true;
    list.push({ key: key, lang: lang, voice: voice, bookId: story, page: label, text: t, style: style });
  }
  var stories = content.worlds.filter(pick).reduce(function (all, w) { return all.concat(w.stories); }, []);
  stories.forEach(function (s) {                    // primero las secciones: si un texto se repite, gana la narración
    s.sections.forEach(function (sec, i) {
      add(sections, "es", VOICE, BASE, s.id, i + 1, (sec.text || {}).es);
      add(sections, "es", VOICE, BASE, s.id, i + 1, (sec.easy || {}).es);
      add(english, "en", EN_VOICE, BASE_EN, s.id, i + 1, (sec.text || {}).en);
      add(english, "en", EN_VOICE, BASE_EN, s.id, i + 1, (sec.easy || {}).en);
    });
  });
  stories.forEach(function (s) {
    s.sections.forEach(function (sec, i) {
      if (typeof (sec.text || {}).es !== "string") return;
      practice.splitSentences(sec.text.es).forEach(function (t) { add(sentences, "es", VOICE, CLEAR, s.id, i + 1, t); });
    });
  });
  return sections.concat(sentences, english);
}

// Las páginas en inglés de los cuentos, con la indicación general (no hay notas por página).
function englishClips(books) {
  var seen = {}, out = [];
  books.forEach(function (b) {
    b.pages.forEach(function (p, i) {
      var t = Voice.normalize(p.en || ""), key = Voice.key("en", t);
      if (t.split(" ").length < 2 || seen[key]) return;
      seen[key] = true;
      out.push({ key: key, lang: "en", voice: EN_VOICE, bookId: b.id, page: i + 1, text: t, style: BASE_EN });
    });
  });
  return out;
}

function styleHash(style) { return crypto.createHash("sha1").update(style).digest("hex").slice(0, 8); }
function entry(page, sha) { return { sha: sha, voice: page.voice, style: styleHash(page.style) }; }

function pending(pages, record, shaOf) {
  return pages.filter(function (p) {
    var r = record[p.key];
    return !r || r.sha !== shaOf(Voice.clipUrl(p.lang, p.key)) || r.voice !== p.voice || r.style !== styleHash(p.style);
  });
}

function requestBody(page) {
  return {
    model: MODEL,
    input: [{ type: "user_input", content: [{ type: "text", text: page.text,
      annotations: [{ type: "speech_metadata", style: page.style }] }] }],
    response_format: { type: "audio" },
    generation_config: { speech_config: [{ voice: page.voice }] }
  };
}

function audioFrom(response) {
  var parts = [];
  (response.steps || []).forEach(function (s) {
    if (s.type !== "model_output") return;
    (s.content || []).forEach(function (c) { if (c.type === "audio" && c.data) parts.push(c.data); });
  });
  if (!parts.length) throw new Error("respuesta sin audio");
  return Buffer.from(parts[0], "base64");
}

// Muy corto o muy largo para su texto: puede faltar o sobrar algo.
function suspicious(text, seconds) {
  var rate = text.length / seconds;
  return !(rate >= 5 && rate <= 22);
}

// Ganancia constante (no comprime susurros ni gritos) a partir del resumen de ebur128.
function gain(summary) {
  var i = summary.match(/\bI:\s*(-?[\d.]+) LUFS/g), p = summary.match(/Peak:\s*(-?[\d.]+) dBFS/g);
  function num(all) { return parseFloat(all[all.length - 1].replace(/^[^:]*:/, "")); }
  if (!i || !p || num(i) <= -60) throw new Error("audio sin volumen medible");
  return Math.min(-18 - num(i), -2 - num(p));
}

async function narrate(pages, deps) {
  var out = { done: 0, failed: 0, stopped: false, suspects: [] };
  for (var page of pages) {
    var retried = false, wav = null;
    for (;;) {
      try {
        wav = await deps.synthesize(page);
        var saved = await deps.save(page, wav);
        deps.record(page.key, entry(page, saved.sha));
        out.done++;
        if (suspicious(page.text, saved.seconds)) out.suspects.push(page.bookId + " pág. " + page.page);
      } catch (e) {
        var rejected = e.status === 401 || e.status === 403;
        // Con el audio ya en la mano el fallo es de este computador: repetir o seguir solo volvería a cobrar.
        var local = wav !== null;
        if (!rejected && !local && !retried) {
          retried = true;
          if (e.status === 429) await deps.sleep(60000);
          continue;
        }
        console.error(page.bookId + " pág. " + page.page + ": " + e.message);
        if (rejected || local || e.status === 429) { out.stopped = true; return out; }
        out.failed++;
      }
      break;
    }
  }
  return out;
}

function batchBody(pages) {
  return { batch: { display_name: "narracion-cuentos", input_config: { requests: { requests: pages.map(function (p) {
    return { metadata: { key: p.key }, request: {
      contents: [{ role: "user", parts: [{ text: p.text, speechMetadata: { style: p.style } }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: p.voice } } } }
    } };
  }) } } } };
}

function batchAudio(operation) {                  // { "<clave>": Buffer }, solo las que traen audio
  var out = {}, box = (operation.response || {}).inlinedResponses || {};
  (box.inlinedResponses || []).forEach(function (r) {
    var parts = (((r.response || {}).candidates || [])[0] || { content: {} }).content.parts || [];
    var audio = parts.filter(function (x) { return x.inlineData && x.inlineData.data; })[0];
    if (audio) out[r.metadata.key] = Buffer.from(audio.inlineData.data, "base64");
  });
  return out;
}

async function narrateBatch(pages, deps) {
  var out = { done: 0, failed: 0, stopped: false, suspects: [] };
  var left = pages.slice();
  while (left.length || deps.loadJob()) {
    var job = deps.loadJob();
    if (!job) {
      var chunk = left.slice(0, CHUNK);
      job = { name: await deps.submit(chunk), keys: chunk.map(function (p) { return p.key; }) };
      deps.storeJob(job);                         // antes de esperar: si se corta, no se vuelve a pagar
    }
    var op = await deps.status(job.name);
    while (!op.done && !/SUCCEEDED|FAILED|CANCELLED|EXPIRED/.test((op.metadata || {}).state)) {
      await deps.sleep(30000);
      op = await deps.status(job.name);
    }
    var audio = batchAudio(op);
    var mine = left.filter(function (p) { return job.keys.indexOf(p.key) !== -1; });
    left = left.filter(function (p) { return job.keys.indexOf(p.key) === -1; });
    for (var page of mine) {
      if (!audio[page.key]) { out.failed++; console.error(page.bookId + " pág. " + page.page + ": el lote no trajo audio"); continue; }
      var saved = await deps.save(page, audio[page.key]);
      deps.record(page.key, entry(page, saved.sha));
      out.done++;
      if (suspicious(page.text, saved.seconds)) {
        out.suspects.push(page.bookId + " pág. " + page.page);
        console.log("escuchar primero: " + page.bookId + " pág. " + page.page);
      }
    }
    deps.storeJob(null);
  }
  return out;
}

async function call(url, body) {
  var key = fs.readFileSync(path.join(os.homedir(), ".config", "gemini-tts.key"), "utf8").trim();
  var res = await fetch(url, { method: body ? "POST" : "GET", headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(300000) });
  if (!res.ok) throw Object.assign(new Error(res.status + " " + (await res.text()).slice(0, 300)), { status: res.status });
  return res.json();
}

async function synthesize(page) { return audioFrom(await call(API, requestBody(page))); }
async function submit(pages) { return (await call(API_ROOT + "models/" + MODEL + ":batchGenerateContent", batchBody(pages))).name; }
function status(name) { return call(API_ROOT + name); }
function loadJob() { try { return JSON.parse(fs.readFileSync(JOB, "utf8")); } catch (e) { if (e.code === "ENOENT") return null; throw e; } }
function storeJob(job) {
  if (!job) return fs.rmSync(JOB, { force: true });
  fs.mkdirSync(path.dirname(JOB), { recursive: true });
  fs.writeFileSync(JOB, JSON.stringify(job));
}

function run(cmd, args) {
  var r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(cmd + " falló: " + (r.stderr || r.error));
  return r;
}

async function save(page, wav) {
  var rel = Voice.clipUrl(page.lang, page.key), dest = path.join(ROOT, rel);
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), "narracion-"));
  try {
    var src = path.join(dir, "page.wav");
    fs.writeFileSync(src, wav);
    var db = gain(run("ffmpeg", ["-hide_banner", "-nostats", "-i", src, "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr);
    run("ffmpeg", ["-y", "-v", "error", "-i", src, "-af", "volume=" + db.toFixed(2) + "dB",
      "-ar", "24000", "-ac", "1", "-b:a", "64k", "-f", "mp3", dest + ".tmp"]);
    var seconds = parseFloat(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]).stdout);
    fs.renameSync(dest + ".tmp", dest);
    return { sha: G.shaOf(rel), seconds: seconds };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

function readRecord() {
  try { return JSON.parse(fs.readFileSync(RECORD, "utf8")); }
  catch (e) { if (e.code === "ENOENT") return {}; throw e; }
}

async function main(argv) {
  var books = require("../src/books.js"), estilos = require("./narracion-estilos.js");
  var all = argv.indexOf("--all") !== -1, dry = argv.indexOf("--dry-run") !== -1;
  var ids = [], unwritten = 0;
  var long = argv.indexOf("--long") !== -1, trail = argv.indexOf("--path") !== -1,
    english = argv.indexOf("--books-en") !== -1;
  argv.forEach(function (a, i) { if (a === "--book" && argv[i + 1]) ids.push(argv[i + 1]); });
  if (all) books.forEach(function (b) {
    if (estilos[b.id]) ids.push(b.id); else unwritten += b.pages.length;
  });
  if (!all && !long && !trail && !english && !ids.length) throw new Error("Uso: node tools/generar-narracion.js (--book <id>... | --all | --long | --path | --books-en) [--dry-run] [--batch]");

  var record = readRecord();
  var clips = pageClips(books, estilos, ids);
  if (long || trail) clips = clips.concat(storyClips(require("../tests/helpers/load-content.js")(), require("../src/practice.js"),
    function (w) { return w.long ? long : trail; }));
  if (english) clips = clips.concat(englishClips(books));
  var todo = pending(clips, record, G.shaOf);
  console.log("Pendientes: " + (todo.length + unwritten) + (unwritten ? " (" + unwritten + " aún sin notas)" : ""));
  if (dry) return;

  var requests = 0, batch = argv.indexOf("--batch") !== -1;
  var out = await (batch ? narrateBatch : narrate)(todo, {
    synthesize: function (p) { requests++; return synthesize(p); },
    submit: function (p) { requests++; console.log("enviando lote de " + p.length); return submit(p); },
    status: status, loadJob: loadJob, storeJob: storeJob,
    save: save,
    record: function (key, value) {
      record[key] = value;
      var sorted = {};
      Object.keys(record).sort().forEach(function (k) { sorted[k] = record[k]; });
      fs.writeFileSync(RECORD + ".tmp", JSON.stringify(sorted, null, 1) + "\n");
      fs.renameSync(RECORD + ".tmp", RECORD);
      console.log("hecha " + key);
    },
    sleep: function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  });
  G.writeManifest();
  console.log("Hechas " + out.done + ", fallidas " + out.failed + ", pendientes " + (todo.length - out.done + unwritten) +
    ", peticiones " + requests + (out.stopped ? " (detenida)" : ""));
  if (out.suspects.length) console.log("Escuchar primero: " + out.suspects.join(", "));
  if (out.failed || out.stopped) process.exitCode = 1;
}

module.exports = { englishClips: englishClips, storyClips: storyClips, pageClips: pageClips, pending: pending, entry: entry, requestBody: requestBody,
  audioFrom: audioFrom, suspicious: suspicious, gain: gain, narrate: narrate, batchBody: batchBody, narrateBatch: narrateBatch };

if (require.main === module) {
  main(process.argv.slice(2)).catch(function (e) { console.error(e.message); process.exit(1); });
}
