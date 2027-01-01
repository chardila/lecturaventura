// Genera los audios pregenerados (audio/<lang>/<clave>.mp3) con edge-tts.
// Uso: node tools/generar-voces.js [--dry-run] [--concurrency N]
var fs = require("fs");
var os = require("os");
var path = require("path");
var execFile = require("child_process").execFile;
var Voice = require("../src/voice.js");

var VOICES = { es: "es-CO-SalomeNeural", en: "en-GB-LibbyNeural" };
var RATE = "-10%";
var KB_PER_CHAR = 0.45;
var ROOT = path.join(__dirname, "..");

function planMissing(clips, exists) {
  return clips.filter(function (c) { return !exists(Voice.clipUrl(c.lang, c.key)); });
}

// extra.versionOf(clip): huella de un clip regrabado; extra.music: rutas de la música.
function buildManifest(clips, sizeOf, images, extra) {
  var out = { version: 1, clips: {} };
  clips.forEach(function (c) {
    var bytes = sizeOf(Voice.clipUrl(c.lang, c.key));
    if (bytes <= 0) return;
    out.clips[c.key] = { lang: c.lang, bytes: bytes };
    var v = extra && extra.versionOf && extra.versionOf(c);
    if (v) out.clips[c.key].v = v;
  });
  if (images) {
    out.images = {};
    images.forEach(function (url) { var bytes = sizeOf(url); if (bytes > 0) out.images[url] = bytes; });
  }
  if (extra && extra.music) {
    out.music = {};
    extra.music.forEach(function (url) { var bytes = sizeOf(url); if (bytes > 0) out.music[url] = bytes; });
  }
  return out;
}

// Cada ruta de imagen lleva la huella de su contenido (?v=…): una imagen corregida es una dirección nueva
// y la tableta la vuelve a bajar aunque tenga guardada la anterior.
function stampImages(source, read) {
  return source.replace(/(cuentos\/(?:\d{4}|sw\d+)\/\d{2}\.jpg)(\?v=[0-9a-f]+)?/g, function (all, file) {
    return file + "?v=" + require("crypto").createHash("sha1").update(read(file)).digest("hex").slice(0, 8);
  });
}

function shaOf(rel) {
  try { return require("crypto").createHash("sha1").update(fs.readFileSync(abs(rel.split("?")[0]))).digest("hex").slice(0, 8); }
  catch (e) { return ""; }
}

function allClips(books) {
  return Voice.clipsFor(require("../tests/helpers/load-content.js")(), require("../src/practice.js"), books, require("../src/lessons.js").LIST);
}

// Registro de lo narrado (tools/generar-narracion.js): { "<clave>": { sha, voice, style } }.
function readRecord() {
  try { return JSON.parse(fs.readFileSync(abs("tools/narracion.json"), "utf8")); }
  catch (e) { if (e.code === "ENOENT") return {}; throw e; }
}

var MUSIC = require("./generar-musica.js").OUT;

function writeManifest() {
  var books = require("../src/books.js"), record = readRecord();
  var manifest = buildManifest(allClips(books), sizeOf, bookImages(books), {
    versionOf: function (c) {                 // solo si el archivo sigue siendo el narrado
      var sha = record[c.key] && shaOf(Voice.clipUrl(c.lang, c.key));
      return sha && sha === record[c.key].sha ? sha : undefined;
    },
    music: [MUSIC + "?v=" + shaOf(MUSIC)]
  });
  fs.writeFileSync(abs("audio/manifest.json"), JSON.stringify(manifest));
  return manifest;
}

function bookImages(books) {
  return books.reduce(function (all, b) {
    return all.concat([b.cover], b.pages.map(function (p) { return p.img; }));
  }, []);
}

function findEdgeTts() {
  var dirs = (process.env.PATH || "").split(path.delimiter).concat([path.join(os.homedir(), ".local", "bin")]);
  for (var i = 0; i < dirs.length; i++) {
    if (dirs[i] && fs.existsSync(path.join(dirs[i], "edge-tts"))) return path.join(dirs[i], "edge-tts");
  }
  return "edge-tts";
}

// Unico punto que conoce edge-tts. Sin shell; el texto va como --text=... (seguro si empieza con "-").
function synthesize(clip, outPath) {
  var tmp = outPath + ".tmp";
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  var args = ["-v", VOICES[clip.lang], "--rate=" + RATE, "--text=" + clip.text, "--write-media", tmp];
  return new Promise(function (resolve, reject) {
    execFile(findEdgeTts(), args, { maxBuffer: 10 * 1024 * 1024, timeout: 60000 }, function (err, stdout, stderr) {
      function fail(e) { try { fs.unlinkSync(tmp); } catch (x) {} reject(e); }
      if (err) return fail(new Error("edge-tts fallo: " + (stderr || err.message)));
      var size = 0;
      try { size = fs.statSync(tmp).size; } catch (e) {}
      if (!size) return fail(new Error("edge-tts produjo un archivo vacio para " + clip.key));
      fs.renameSync(tmp, outPath);
      resolve();
    });
  });
}

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function withRetries(clip, outPath, tries) {
  var attempt = 0;
  function go() {
    return synthesize(clip, outPath).catch(function (e) {
      attempt++;
      if (attempt >= tries) throw e;
      return sleep(1000 * attempt * attempt).then(go);
    });
  }
  return go();
}

function abs(rel) { return path.join(ROOT, rel); }
function existsNonEmpty(rel) { try { return fs.statSync(abs(rel)).size > 0; } catch (e) { return false; } }
function sizeOf(rel) { try { return fs.statSync(abs(rel.split("?")[0])).size; } catch (e) { return 0; } }

function main(argv) {
  var dry = argv.indexOf("--dry-run") !== -1;
  var ci = argv.indexOf("--concurrency");
  var concurrency = ci !== -1 ? parseInt(argv[ci + 1], 10) : 4;
  if (!(concurrency > 0)) concurrency = 4;

  var booksFile = abs("src/books.js");
  if (!dry) {
    var source = fs.readFileSync(booksFile, "utf8");
    var stamped = stampImages(source, function (file) { return fs.readFileSync(abs(file)); });
    if (stamped !== source) fs.writeFileSync(booksFile, stamped);
  }
  var books = require("../src/books.js");
  var clips = allClips(books);
  var missing = planMissing(clips, existsNonEmpty);
  var chars = missing.reduce(function (n, c) { return n + c.text.length; }, 0);
  var allChars = clips.reduce(function (n, c) { return n + c.text.length; }, 0);
  console.log("Clips totales: " + clips.length + " (" + allChars + " caracteres)");
  console.log("Faltantes: " + missing.length + " (" + chars + " caracteres)");
  console.log("MB estimados (todos): " + (allChars * KB_PER_CHAR / 1024).toFixed(1));
  console.log("MB estimados (faltantes): " + (chars * KB_PER_CHAR / 1024).toFixed(1));
  if (dry) return Promise.resolve();

  ["es", "en"].forEach(function (l) { fs.mkdirSync(abs("audio/" + l), { recursive: true }); });
  var next = 0, done = 0, failed = 0;
  function worker() {
    if (next >= missing.length) return Promise.resolve();
    var clip = missing[next++];
    return withRetries(clip, abs(Voice.clipUrl(clip.lang, clip.key)), 3).then(function () {
      done++;
      if (done % 50 === 0) console.log(done + "/" + missing.length);
    }, function (e) {
      failed++;
      console.error("FALLO " + clip.lang + "/" + clip.key + ": " + e.message);
    }).then(worker);
  }
  var workers = [];
  for (var i = 0; i < concurrency; i++) workers.push(worker());
  return Promise.all(workers).then(function () {
    var manifest = writeManifest();
    console.log("Generados: " + done + ", fallidos: " + failed + ", en manifest: " + Object.keys(manifest.clips).length);
    if (failed) process.exitCode = 1;
  });
}

module.exports = {
  VOICES: VOICES, RATE: RATE, planMissing: planMissing, synthesize: synthesize,
  buildManifest: buildManifest, stampImages: stampImages, writeManifest: writeManifest, shaOf: shaOf
};

if (require.main === module) {
  main(process.argv.slice(2)).catch(function (e) { console.error(e); process.exit(1); });
}
