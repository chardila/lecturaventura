// Narra las páginas en español de los cuentos con Gemini y reemplaza su audio/es/<clave>.mp3.
// Uso: node tools/generar-narracion.js (--book <id>... | --all) [--dry-run]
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
var BASE = "Colombian Spanish children's storyteller reading a bedtime story aloud to a young child. " +
  "Very expressive and playful, clear diction, unhurried, with dramatic pauses and a different voice for each character.";
var ROOT = path.join(__dirname, "..");
var RECORD = path.join(ROOT, "tools", "narracion.json");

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
      out.push({ key: key, bookId: id, page: i + 1, text: Voice.normalize(p.es), style: BASE + " " + notes[i] });
    });
  });
  return out;
}

function styleHash(style) { return crypto.createHash("sha1").update(style).digest("hex").slice(0, 8); }
function entry(page, sha) { return { sha: sha, voice: VOICE, style: styleHash(page.style) }; }

function pending(pages, record, shaOf) {
  return pages.filter(function (p) {
    var r = record[p.key];
    return !r || r.sha !== shaOf(Voice.clipUrl("es", p.key)) || r.voice !== VOICE || r.style !== styleHash(p.style);
  });
}

function requestBody(page) {
  return {
    model: MODEL,
    input: [{ type: "user_input", content: [{ type: "text", text: page.text,
      annotations: [{ type: "speech_metadata", style: page.style }] }] }],
    response_format: { type: "audio" },
    generation_config: { speech_config: [{ voice: VOICE }] }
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

async function synthesize(page) {
  var key = fs.readFileSync(path.join(os.homedir(), ".config", "gemini-tts.key"), "utf8").trim();
  var res = await fetch(API, { method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify(requestBody(page)), signal: AbortSignal.timeout(300000) });
  if (!res.ok) throw Object.assign(new Error(res.status + " " + (await res.text()).slice(0, 300)), { status: res.status });
  return audioFrom(await res.json());
}

function run(cmd, args) {
  var r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(cmd + " falló: " + (r.stderr || r.error));
  return r;
}

async function save(page, wav) {
  var rel = Voice.clipUrl("es", page.key), dest = path.join(ROOT, rel);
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
  argv.forEach(function (a, i) { if (a === "--book" && argv[i + 1]) ids.push(argv[i + 1]); });
  if (all) books.forEach(function (b) {
    if (estilos[b.id]) ids.push(b.id); else unwritten += b.pages.length;
  });
  if (!all && !ids.length) throw new Error("Uso: node tools/generar-narracion.js (--book <id>... | --all) [--dry-run]");

  var record = readRecord();
  var todo = pending(pageClips(books, estilos, ids), record, G.shaOf);
  console.log("Pendientes: " + (todo.length + unwritten) + (unwritten ? " (" + unwritten + " aún sin notas)" : ""));
  if (dry) return;

  var requests = 0;
  var out = await narrate(todo, {
    synthesize: function (p) { requests++; return synthesize(p); },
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

module.exports = { pageClips: pageClips, pending: pending, entry: entry, requestBody: requestBody,
  audioFrom: audioFrom, suspicious: suspicious, gain: gain, narrate: narrate };

if (require.main === module) {
  main(process.argv.slice(2)).catch(function (e) { console.error(e.message); process.exit(1); });
}
