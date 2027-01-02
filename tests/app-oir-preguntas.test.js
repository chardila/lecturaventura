// El botón «Oír» de las preguntas en un navegador de verdad. Se salta si no hay Chrome.
var test = require("node:test");
var assert = require("node:assert/strict");
var browser = require("./helpers/browser.js");

var TOOLS = `
  const w = ms => new Promise(r => setTimeout(r, ms));
  const q = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  if (!window.__skew) { const real = Date.now; window.__skew = { ms: 0 }; Date.now = () => real() + window.__skew.ms; }
  const later = () => { window.__skew.ms += 500; };
  const tap = async s => { later(); if (!q(s)) throw new Error("no " + s); q(s).click(); later(); await w(60); };
  // Reproducción controlada. Por defecto el MP3 «no puede sonar» y habla la voz del navegador, que anota
  // el texto; con clips = true el MP3 «suena» y termina cuando se le pide.
  const said = []; let current = null, clips = false;
  window.speechSynthesis.speak = u => { said.push(u.text); current = () => u.onend && u.onend(); };
  window.speechSynthesis.cancel = () => {};
  HTMLMediaElement.prototype.play = function () {
    if (this.src.indexOf("data:") === 0) return Promise.resolve();      // el desbloqueo del audio
    if (!clips || this.loop) return Promise.reject(new Error("no"));
    said.push(this.src); current = () => this.onended && this.onended(); return Promise.resolve();
  };
  const sounding = async () => { for (let i = 0; i < 40 && !current; i++) await w(50); return !!current; };
  const finish = async () => { await sounding(); const end = current; current = null; if (end) end(); await w(60); };
  const reading = () => all("#screen-session .reading").map(e => e.textContent.trim());
  const units = () => JSON.stringify(JSON.parse(localStorage.getItem(LeseAbenteuer.Profiles.SAVE_KEY)).profiles[0].game);
`;
var OPEN = `await tap("[data-profile]"); await tap("[data-world]"); await tap("[data-story]");
  if (q('[data-act="keys-start"]')) await tap('[data-act="keys-start"]');
  await tap('[data-act="toTasks"]');`;

async function profile(page) {
  await page.load();
  await page.run(`const P = LeseAbenteuer.Profiles, s = P.emptyStore(), r = P.addProfile(s, { name: "Prueba", lang: "es" });
    P.updateProfile(s, r.profile.id, { mascotChosen: true });
    localStorage.clear(); localStorage.setItem(P.SAVE_KEY, JSON.stringify(s));`);
  await page.load();
}

test("oír las preguntas en el navegador", { skip: !browser.available && "no hay Chrome", timeout: 600000 }, async function (t) {
  var page = await browser.open();
  try {
    await page.size(1280, 800);

    await t.test("lee la pregunta y las opciones en orden, resaltando, y queda como ayuda", async function () {
      await profile(page);
      var r = await page.run(TOOLS + OPEN + `const shown = [q("#screen-session h2").textContent, ...all(".mc span:last-child").map(e => e.textContent)];
        await tap('[data-act="ask-hear"]'); const marks = [];
        while (await sounding()) { marks.push(reading()[0] || ""); await finish(); }
        const after = reading().length;
        await tap(".mc"); 
        return { shown, said, marks, after, log: units() };`);
      assert.deepEqual(r.said, r.shown);
      assert.equal(r.marks.length, r.shown.length);
      assert.ok(r.marks.slice(1).every(function (m, i) { return m.indexOf(r.shown[i + 1]) >= 0; }), r.marks.join("|"));
      assert.equal(r.after, 0);
      assert.match(r.log, /"ask"/);
    });

    await t.test("con los MP3 también avanza solo, uno tras otro", async function () {
      await profile(page);
      var r = await page.run(TOOLS + OPEN + `clips = true; const n = all(".mc").length + 1;
        await tap('[data-act="ask-hear"]'); let steps = 0;
        while (await sounding()) { steps++; await finish(); }
        return { n, steps, distinct: new Set(said).size };`);
      assert.deepEqual([r.steps, r.distinct], [r.n, r.n]);
    });

    await t.test("otro toque o elegir respuesta lo detiene", async function () {
      await profile(page);
      var r = await page.run(TOOLS + OPEN + `await tap('[data-act="ask-hear"]'); await finish(); await tap('[data-act="ask-hear"]');
        const stopped = [reading().length]; await finish(); stopped.push(said.length);
        await tap('[data-act="ask-hear"]'); await tap(".mc"); await finish(); stopped.push(said.length, reading().length);
        return stopped;`);
      assert.deepEqual(r, [0, 2, 3, 0]);
    });

    await t.test("sin usar el botón no hay ayuda anotada", async function () {
      await profile(page);
      assert.doesNotMatch(await page.run(TOOLS + OPEN + `await tap(".mc"); return units();`), /"ask"/);
    });
  } finally {
    await page.close();
  }
});
