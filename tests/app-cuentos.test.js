// Los cuentos en un navegador de verdad. Se salta si no hay Chrome.
var test = require("node:test");
var assert = require("node:assert/strict");
var browser = require("./helpers/browser.js");

var TOOLS = `
  const w = ms => new Promise(r => setTimeout(r, ms));
  const q = s => document.querySelector(s);
  const click = s => { if (!q(s)) throw new Error("no " + s); q(s).click(); };
  // En vez de esperar los 400 ms en que la app ignora toques, se adelanta su reloj.
  if (!window.__skew) { const real = Date.now; window.__skew = { ms: 0 }; Date.now = () => real() + window.__skew.ms; }
  const later = () => { window.__skew.ms += 500; };
  const tap = async s => { later(); click(s); later(); await w(120); };
`;

// Perfil nuevo, ya en la biblioteca.
async function library(page, lang) {
  await page.load();
  await page.run(`const P = LeseAbenteuer.Profiles, s = P.emptyStore(), r = P.addProfile(s, { name: "Prueba", lang: "${lang || "es"}" });
    P.updateProfile(s, r.profile.id, { mascotChosen: true });
    localStorage.clear(); localStorage.setItem(P.SAVE_KEY, JSON.stringify(s));`);
  await page.load();
  await page.run(TOOLS + `await tap("[data-profile]"); await tap('[data-act="books"]');`);
}

// [id, página] de las páginas que pueden no caber en un idioma: las 5 más largas y todas las que están
// justo por debajo de cada límite de tamaño de letra (ahí van con la letra grande y muchas líneas).
function longest(lang) {
  var pages = [];
  require("../src/books.js").forEach(function (b) { b.pages.forEach(function (p, i) { pages.push({ at: [b.id, i], n: p[lang].length }); }); });
  pages.sort(function (a, b) { return b.n - a.n; });
  return pages.filter(function (p, i) { return i < 5 || (p.n > 120 && p.n <= 150) || (p.n > 225 && p.n <= 260); })
    .map(function (p) { return p.at; });
}

test("cuentos en el navegador", { skip: !browser.available && "no hay Chrome", timeout: 600000 }, async function (t) {
  var page = await browser.open(function (rel) { return rel === "cuentos/0004/02.jpg"; });
  try {
    await page.size(1280, 800);

    await t.test("un doble toque al abrir no se salta la primera página", async function () {
      await library(page);
      var count = await page.run(TOOLS + `click('[data-book="c0350"]'); click('[data-act="toTasks"]'); return q(".book-count").textContent;`);
      assert.match(count, /^1\//);
    });

    await t.test("volver atrás conserva que la página se escuchó, sin duplicarla", async function () {
      await library(page);
      var units = await page.run(TOOLS + `await tap('[data-book="c0350"]');
        await tap('[data-act="toTasks"]');
        await tap('[data-act="speak"]'); await tap('[data-act="page-back"]');
        await tap('[data-act="toTasks"]'); await tap('[data-act="toTasks"]');
        const out = [];
        (function walk(x) { if (x && typeof x === "object") { if (x.k === "r") out.push(x); Object.values(x).forEach(walk); } })(LeseAbenteuer.state());
        return out;`);
      assert.deepEqual(units.map(function (u) { return u.sec; }).sort(), [0, 1]);
      assert.deepEqual(units.filter(function (u) { return u.sec === 1; })[0].sup, ["audio"]);
    });

    await t.test("si una imagen no carga, la página se lee y se avanza", async function () {
      await library(page);
      var r = await page.run(TOOLS + `await tap('[data-book="c0004"]'); await w(300);
        const out = { vis: q(".book-art img").style.visibility, text: q(".book .story-text").textContent.length };
        await tap('[data-act="toTasks"]'); out.count = q(".book-count").textContent; return out;`);
      assert.equal(r.vis, "hidden");
      assert.ok(r.text > 0);
      assert.match(r.count, /^2\//);
    });

    await t.test("las tres portadas ofrecidas quedan en una fila, también en un teléfono", async function () {
      for (var size of [[1280, 800], [800, 1280], [375, 720]]) {
        await page.size(size[0], size[1]);
        await library(page);
        var r = await page.run(TOOLS + `LeseAbenteuer.state().books = { won: [], pending: 1, offer: [] };
          await tap('[data-act="home"]'); await tap('[data-act="books"]');
          return { tops: [...document.querySelectorAll("[data-book-pick]")].map(x => x.offsetTop),
            wide: document.documentElement.scrollWidth };`);
        assert.equal(r.tops.length, 3);
        assert.equal(new Set(r.tops).size, 1, size.join("x") + ": " + r.tops.join(","));
        assert.ok(r.wide <= size[0], size.join("x") + " se sale de ancho: " + r.wide);
      }
      await page.size(1280, 800);
    });

    await t.test("la portada cerrada queda a la misma altura que las abiertas", async function () {
      await library(page);
      var tops = await page.run(TOOLS + `await w(300); const at = s => { const c = q(s);
          return c.querySelector(".cover").getBoundingClientRect().top - c.getBoundingClientRect().top; };
        return [at("[data-book]"), at("[data-locked-book]")];`);
      assert.ok(Math.abs(tops[0] - tops[1]) < 2, tops.join(" / "));
    });
    await t.test("terminar un cuento nuevo deja escoger entre tres; releerlo no", async function () {
      await library(page);
      var r = await page.run(TOOLS + `
        const finish = async () => { await tap('[data-book="c0004"]');
          for (let i = 0; i < 8; i++) await tap('[data-act="toTasks"]');
          for (let i = 0; i < 3; i++) { await tap('.mc[data-opt="0"]');
            if (q("#nextBtn.hidden")) await tap(".mc:not([disabled])");     // segundo intento
            await tap("#nextBtn"); }
          await w(200); };
        const picks = () => document.querySelectorAll(".screen.active [data-book-pick]").length;
        const out = {};
        await finish(); out.first = picks();
        await tap("[data-book-pick]"); out.won = LeseAbenteuer.state().books.won.length; out.left = picks();
        await finish(); out.again = picks();
        return out;`);
      assert.deepEqual(r, { first: 3, won: 1, left: 0, again: 0 });
    });

    await t.test("«Abrir todos los cuentos» se guarda desde la zona de padres", async function () {
      await library(page);
      var r = await page.run(TOOLS + `await tap('[data-act="home"]'); await tap('[data-act="switch"]'); await tap('[data-act="parents"]');
        const m = document.body.innerText.match(/(\\d+) × (\\d+) = \\?/); q("#lock-answer").value = m[1] * m[2];
        await tap('[data-act="lock-submit"]'); await tap('[data-act="parents-edit"]');
        await tap('[data-pset="allBooks"][data-val="on"]'); await tap('[data-act="profile-save"]');
        await tap('[data-act="parents-exit"]'); await tap("[data-profile]"); await tap('[data-act="books"]');
        return { locked: document.querySelectorAll("[data-locked-book]").length, open: document.querySelectorAll("[data-book]").length };`);
      assert.deepEqual(r, { locked: 0, open: 22 });
    });

    await t.test("con letra grande ninguna página obliga a desplazar", async function () {
      for (var [lang, size] of [["es", [1280, 700]], ["es", [800, 1280]], ["en", [1280, 700]], ["en", [800, 1280]]]) {
        await page.size(size[0], size[1]);
        await library(page, lang);
        var over = await page.run(TOOLS + `const s = LeseAbenteuer.state(); s.allBooks = true;
          // Una letra ancha y fija: la prueba no depende de las fuentes del equipo.
          const st = document.createElement("style"); st.textContent = '.story-text { font-family: "DejaVu Sans", sans-serif !important; }';
          document.head.appendChild(st);
          document.documentElement.style.setProperty("--read-scale", 1.25);
          await tap('[data-act="home"]'); await tap('[data-act="books"]');
          // Las más largas de cada tamaño de letra: son las que pueden no caber.
          const out = [];
          for (const [id, i] of ${JSON.stringify(longest(lang))}) {
            await tap('[data-book="' + id + '"]');
            if (i) { LeseAbenteuer.session().si = i - 1; await tap('[data-act="toTasks"]'); }
            const sc = q(".book .lesson-scroll");
            if (sc.scrollHeight - sc.clientHeight > 2) out.push(id + ":" + (i + 1));
            await tap('[data-act="quit"]'); await tap('[data-act="books"]');
          }
          return out;`);
        assert.deepEqual(over, [], lang + " " + size.join("x"));
      }
    });
  } finally {
    await page.close();
  }
});

var Voice = require("../src/voice.js");

test("música y voz de los cuentos", { skip: !browser.available && "no hay Chrome", timeout: 600000 }, async function (t) {
  var page = await browser.open();
  var M = TOOLS + `const on = () => LeseAbenteuer.musicPlaying(); const act = async a => { await tap('[data-act="' + a + '"]'); await w(500); };
    const openBook = async () => { await tap('[data-book="c0350"]'); await w(300); };`;
  async function play(steps) { await library(page); return page.run(M + `await openBook(); ` + steps); }
  try {
    await page.size(1280, 800);

    await t.test("no suena sola al abrir", async function () {
      assert.equal(await play(`return on();`), false);
    });

    await t.test("empieza con «Escuchar» y sigue al pasar de página", async function () {
      assert.deepEqual(await play(`await act("speak"); const a = on(); await act("toTasks"); return [a, on()];`), [true, true]);
    });

    await t.test("se detiene al salir", async function () {
      assert.equal(await play(`await act("speak"); await act("quit"); return on();`), false);
    });

    await t.test("se detiene en las preguntas", async function () {
      assert.deepEqual(await play(`await act("speak"); let n = 0; while (q(".book-count") && n++ < 20) await act("toTasks");
        return [!!q(".book-count"), on()];`), [false, false]);
    });

    await t.test("se detiene al ocultar la app", async function () {
      assert.equal(await play(`await act("speak");
        Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
        document.dispatchEvent(new Event("visibilitychange")); delete document.hidden; await w(200); return on();`), false);
    });

    await t.test("salir antes de que cargue no la deja sonando", async function () {
      assert.equal(await play(`later(); click('[data-act="speak"]'); click('[data-act="quit"]'); await w(1500); return on();`), false);
    });

    await t.test("apagada se respeta, también al volver; prenderla la inicia", async function () {
      var first = await play(`await act("music"); await act("speak");
        return [on(), LeseAbenteuer.state().music, q('[data-act="music"]').getAttribute("aria-pressed")];`);
      assert.deepEqual(first, [false, false, "false"]);
      await page.load();                       // sin library(): borraría lo guardado
      var again = await page.run(M + `await tap("[data-profile]"); await tap('[data-act="books"]'); await openBook();
        await act("speak"); const a = on(); await act("music"); return [a, on()];`);
      assert.deepEqual(again, [false, true]);
    });

    await t.test("si el audio nuevo no baja, suena el que ya estaba guardado", async function () {
      var old = Voice.clipUrl("es", Voice.key("es", require("../src/books.js").filter(function (b) { return b.id === "c0350"; })[0].pages[0].es));
      var calls = await play(`
        const cache = await caches.open("voces-v1");
        const head = atob("UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=");
        await cache.put(new URL("${old}", location.href).href, new Response(Uint8Array.from(head, c => c.charCodeAt(0))));
        const real = window.fetch;
        window.fetch = async (u, o) => {
          const s = String(u.url || u);
          if (s.endsWith("manifest.json")) { const j = await (await real(u, o)).json();
            Object.values(j.clips).forEach(c => c.v = "deadbeef"); return new Response(JSON.stringify(j)); }
          if (s.indexOf(".mp3") >= 0) return new Response("", { status: 404 });
          return real(u, o);
        };
        let n = 0; speechSynthesis.speak = () => n++;
        await act("speak"); await caches.delete("voces-v1"); return n;`);
      assert.equal(calls, 0);
    });

    await t.test("sirve también una grabación anterior con otra huella", async function () {
      var old = Voice.clipUrl("es", Voice.key("es", require("../src/books.js").filter(function (b) { return b.id === "c0350"; })[0].pages[0].es));
      var calls = await play(`
        const cache = await caches.open("voces-v1");
        const head = atob("UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=");
        await cache.put(new URL("${old}?v=antigua1", location.href).href, new Response(Uint8Array.from(head, c => c.charCodeAt(0))));
        const real = window.fetch;
        window.fetch = async (u, o) => {
          const s = String(u.url || u);
          if (s.endsWith("manifest.json")) { const j = await (await real(u, o)).json();
            Object.values(j.clips).forEach(c => c.v = "deadbeef"); return new Response(JSON.stringify(j)); }
          if (s.indexOf(".mp3") >= 0) return new Response("", { status: 404 });
          return real(u, o);
        };
        let n = 0; speechSynthesis.speak = () => n++;
        await act("speak"); await caches.delete("voces-v1"); return n;`);
      assert.equal(calls, 0);
    });
  } finally { await page.close(); }
});
