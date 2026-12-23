// Baja las ilustraciones de un cuento de African Storybook e imprime el esqueleto para src/books.js.
// Uso: node tools/importar-cuentos.js <id> [<id>…]   (requiere `convert` de ImageMagick para recortar)
var fs = require("fs");
var path = require("path");
var execFileSync = require("child_process").execFileSync;

var SOURCE = "https://raw.githubusercontent.com/global-asp/asp-source/master/en/";
var IMAGES = "https://raw.githubusercontent.com/global-asp/asp-imagebank/master/medium/";
var ROOT = path.join(__dirname, "..");

function range(a, b) { var out = []; for (var i = a; i <= b; i++) out.push(i); return out; }

// La 01 es la portada. La licencia y su versión salen de global-asp.github.io/stories/master.html.
function story(file, slug, version, images, trim) {
  return { file: file, slug: slug, version: version, images: images, trim: !!trim };
}
var STORIES = {
  "0350": story("0350_a-house-for-mouse", "house-mouse", "3.0", range(2, 9).concat([11, 12, 13])),
  "0004": story("0004_goat-dog-and-cow", "goat-dog-and-cow", "3.0", range(2, 9)),
  "0092": story("0092_hare-and-tortoise-again", "hare-and-tortoise-again", "3.0", range(2, 15)),
  "0095": story("0095_zama-is-great", "zama-great", "3.0", range(2, 13)),
  "0089": story("0089_khalai-talks-to-plants", "khalai-talks-plants", "4.0", range(2, 9)),
  "0027": story("0027_decision", "decision", "4.0", range(2, 17)),
  "0074": story("0074_the-clever-little-bird", "clever-little-bird", "3.0", range(2, 13)),
  "0256": story("0256_my-first-pair-of-shoes", "my-first-pair-shoes-0", "4.0", range(2, 13)),
  "0110": story("0110_a-tiny-seed-the-story-of-wangari-maathai", "tiny-seed-story-wangari-maathai", "4.0", range(2, 13), true),
  "0291": story("0291_what-vusis-sister-said", "what-vusis-sister-said", "3.0", range(2, 14)),
  "0294": story("0294_grandmas-bananas", "grandma%E2%80%99s-bananas", "3.0", range(2, 11)),
  "0243": story("0243_holidays-with-grandmother", "holidays-grandmother", "4.0", range(2, 21))
};

function parseSource(md) {
  var title = (md.match(/^# +(.+)$/m) || [])[1] || "";
  var cut = md.indexOf("* License");
  var body = cut < 0 ? md : md.slice(0, cut);
  var pages = body.split(/^##\s*$/m).slice(1)
    .map(function (p) { return p.replace(/\s+/g, " ").trim(); }).filter(Boolean);
  var credits = (cut < 0 ? "" : md.slice(cut)).split("\n")
    .map(function (l) { return (l.match(/^\* +(.+)$/) || [])[1]; })
    .filter(function (l) { return l && !/^(License|Language):/.test(l); })
    .map(function (l) { return l.trim(); });
  return { title: title.trim(), pages: pages, credits: credits };
}

function two(n) { return (n < 10 ? "0" : "") + n + ".jpg"; }

function download(url) {
  return fetch(url).then(function (r) {
    if (!r.ok) throw new Error("HTTP " + r.status + " en " + url);
    return r.arrayBuffer();
  }).then(function (b) { return Buffer.from(b); });
}

function saveImage(id, n, trim) {
  return download(IMAGES + id + "/" + two(n)).then(function (buf) {
    if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error(id + "/" + two(n) + " no es un JPEG");
    var out = path.join(ROOT, "cuentos", id, two(n));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, buf);
    if (trim) execFileSync("convert", [out, "-fuzz", "3%", "-trim", "+repage", "-bordercolor", "white", "-border", "16", out]);
  });
}

function skeleton(id, src) {
  var info = STORIES[id];
  function img(n) { return "cuentos/" + id + "/" + two(n); }
  return {
    id: "c" + id, initial: false, title: { es: "", en: src.title }, cover: img(1),
    pages: src.pages.map(function (text, i) { return { img: img(info.images[i]), es: "", en: text }; }),
    tasks: [],
    credits: { original: src.title, lines: src.credits, source: "African Storybook",
      url: "http://africanstorybook.org/stories/" + info.slug, license: "CC BY " + info.version,
      licenseUrl: "https://creativecommons.org/licenses/by/" + info.version + "/" }
  };
}

function importStory(id) {
  var info = STORIES[id];
  if (!info) return Promise.reject(new Error("Cuento desconocido: " + id));
  return download(SOURCE + info.file + ".md").then(function (buf) {
    var src = parseSource(buf.toString("utf8"));
    if (src.pages.length !== info.images.length)
      throw new Error(id + ": " + src.pages.length + " páginas y " + info.images.length + " imágenes");
    return [1].concat(info.images).reduce(function (chain, n) {
      return chain.then(function () { return saveImage(id, n, info.trim); });
    }, Promise.resolve()).then(function () { console.log(JSON.stringify(skeleton(id, src), null, 2)); });
  });
}

module.exports = { parseSource: parseSource, STORIES: STORIES };

if (require.main === module) {
  process.argv.slice(2).reduce(function (chain, id) {
    return chain.then(function () { return importStory(id); });
  }, Promise.resolve()).catch(function (e) { console.error(e.message); process.exit(1); });
}
