// Sirve la app y la maneja en un Chrome sin ventana por el protocolo DevTools (sin dependencias).
var fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
var spawn = require("child_process").spawn;
var ROOT = path.join(__dirname, "..", "..");
var TYPES = { ".html": "text/html; charset=utf-8", ".jpg": "image/jpeg", ".json": "application/json", ".mp3": "audio/mpeg", ".wav": "audio/wav" };

function findChrome() {
  var dirs = (process.env.PATH || "").split(path.delimiter);
  var names = ["google-chrome", "chromium", "chromium-browser"];
  if (process.env.CHROME) return process.env.CHROME;
  for (var i = 0; i < names.length; i++) {
    for (var j = 0; j < dirs.length; j++) {
      var p = path.join(dirs[j], names[i]);
      if (fs.existsSync(p)) return p;
    }
  }
  return null;
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

// missing(ruta) -> true responde 404, para probar lo que pasa sin una imagen.
async function open(missing) {
  var server = http.createServer(function (req, res) {
    var rel = decodeURIComponent(req.url.split("?")[0]).slice(1) || "index.html";
    var file = path.join(ROOT, rel);
    if (file.indexOf(ROOT) !== 0 || (missing && missing(rel)) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(function (r) { server.listen(0, "127.0.0.1", r); });
  var profile = fs.mkdtempSync(path.join(os.tmpdir(), "lectura-"));
  var chrome = spawn(findChrome(), ["--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run",
    "--remote-debugging-port=0", "--autoplay-policy=no-user-gesture-required", "--user-data-dir=" + profile, "about:blank"], { stdio: "ignore" });
  var portFile = path.join(profile, "DevToolsActivePort"), port = null;
  for (var i = 0; i < 200 && !port; i++) {
    await sleep(100);
    if (fs.existsSync(portFile)) port = fs.readFileSync(portFile, "utf8").split("\n")[0];
  }
  var targets = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
  var ws = new WebSocket(targets.filter(function (t) { return t.type === "page"; })[0].webSocketDebuggerUrl);
  await new Promise(function (ok, no) { ws.onopen = ok; ws.onerror = no; });
  var id = 0, waiting = {};
  ws.onmessage = function (e) {
    var m = JSON.parse(e.data);
    if (waiting[m.id]) { waiting[m.id](m); delete waiting[m.id]; }
  };
  function send(method, params) {
    return new Promise(function (r) { waiting[++id] = r; ws.send(JSON.stringify({ id: id, method: method, params: params })); });
  }
  async function run(expr) {
    var m = await send("Runtime.evaluate", { expression: "(async () => {" + expr + "})()", awaitPromise: true, returnByValue: true });
    if (m.error || m.result.exceptionDetails) throw new Error(JSON.stringify(m.error || m.result.exceptionDetails.exception));
    return m.result.result.value;
  }
  var url = "http://127.0.0.1:" + server.address().port + "/index.html";
  async function load() {
    await send("Page.navigate", { url: url });
    for (var k = 0; k < 100; k++) {
      await sleep(100);
      try { if (await run("return !!window.LeseAbenteuer;")) return; } catch (e) {}
    }
    throw new Error("la app no cargó");
  }
  return {
    run: run, load: load,
    shot: async function (file) { var m = await send("Page.captureScreenshot", { format: "jpeg" }); fs.writeFileSync(file, Buffer.from(m.result.data, "base64")); },
    size: function (w, h) { return send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }); },
    close: async function () {
      ws.close(); server.closeAllConnections(); server.close();
      var gone = new Promise(function (r) { chrome.once("exit", r); });
      chrome.kill();
      await gone;
      // Los procesos hijos de Chrome pueden seguir escribiendo un instante: si queda algo, es un temporal.
      try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch (e) {}
    }
  };
}

module.exports = { open: open, available: !!findChrome() && typeof WebSocket === "function" };
