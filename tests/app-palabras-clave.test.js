// Las palabras clave antes de leer, en un navegador de verdad. Se salta si no hay Chrome.
var test = require("node:test");
var assert = require("node:assert/strict");
var browser = require("./helpers/browser.js");

var TOOLS = `
  const w = ms => new Promise(r => setTimeout(r, ms));
  const q = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  if (!window.__skew) { const real = Date.now; window.__skew = { ms: 0 }; Date.now = () => real() + window.__skew.ms; }
  const later = () => { window.__skew.ms += 500; };
  const tap = async s => { later(); if (!q(s)) throw new Error("no " + s); q(s).click(); later(); await w(120); };
  const game = () => JSON.parse(localStorage.getItem(LeseAbenteuer.Profiles.SAVE_KEY)).profiles[0].game;
  const keys = () => all("#screen-session .key-card").length;
`;

async function profile(page, lang, settings) {
  await page.load();
  await page.run(`const P = LeseAbenteuer.Profiles, s = P.emptyStore(), r = P.addProfile(s, { name: "Prueba", lang: "${lang}" });
    P.updateProfile(s, r.profile.id, Object.assign({ mascotChosen: true }, ${JSON.stringify(settings || {})}));
    r.profile.game.practice.fluentDone = ["desert-1","space-1","ocean-1","space-3","space-2","desert-3","jungle-2","jungle-3","ocean-3","jungle-1","ocean-2","desert-2"];
    localStorage.clear(); localStorage.setItem(P.SAVE_KEY, JSON.stringify(s));`);
  await page.load();
  await page.run(TOOLS + `await tap("[data-profile]");`);
}
var SILENT = `await tap('[data-world="island"]'); await tap('[data-story="island-1"]');`;
var ALOUD = `await tap('[data-act="practice"]'); await tap('[data-practice-story="island-3"]');`;

test("palabras clave en el navegador", { skip: !browser.available && "no hay Chrome", timeout: 600000 }, async function (t) {
  var page = await browser.open();
  try {
    await page.size(1280, 800);

    await t.test("salen antes de leer, el cronómetro espera y queda anotado", async function () {
      await profile(page, "es", { timers: true });
      var r = await page.run(TOOLS + SILENT + `
        const before = { n: keys(), text: q("#screen-session").textContent, clock: !!q("#screen-session .timer"),
          story: !!q('[data-act="toTasks"]'), pre: LeseAbenteuer.state().log.sessions.slice(-1)[0].pre };
        await tap('.key-card [data-act="keys-hear"]');
        await tap('[data-act="keys-start"]');
        return { before, after: { n: keys(), story: !!q('[data-act="toTasks"]'), clock: !!q("#screen-session .timer"),
          pre: game().log.sessions.slice(-1)[0].pre } };`);
      assert.equal(r.before.n, 3);
      assert.match(r.before.text, /fle · cha/);
      assert.match(r.before.text, /La flecha muestra para dónde ir/);
      assert.deepEqual([r.before.story, r.before.clock, r.before.pre], [false, false, undefined]);
      assert.deepEqual([r.after.n, r.after.story, r.after.clock, r.after.pre], [0, true, true, true]);
    });

    await t.test("en voz alta: la de vocabulario sin ejemplo, y al retomar no vuelven", async function () {
      await profile(page, "es");
      var r = await page.run(TOOLS + ALOUD + `
        const cards = all(".key-card").map(c => !!c.querySelector(".key-example"));
        await tap('[data-act="keys-start"]');
        const sentence = !!q("#practice-sentence");
        await tap("#practice-go, #practice-adult");
        await tap('#screen-session [data-act="quit"]');
        await tap('[data-act="practice"]'); await tap('[data-practice-story="island-3"]');
        return { cards, sentence, again: keys(), back: !!q("#practice-sentence") };`);
      assert.deepEqual(r.cards, [true, true, false]);
      assert.deepEqual([r.sentence, r.again, r.back], [true, 0, true]);
    });

    await t.test("salir desde las palabras no guarda una pausa", async function () {
      await profile(page, "es");
      var r = await page.run(TOOLS + ALOUD + `await tap('#screen-session [data-act="quit"]');
        return game().practice.resumes || {};`);
      assert.deepEqual(r, {});
    });

    await t.test("en inglés y en otros mundos la historia empieza como siempre", async function () {
      await profile(page, "en");
      var en = await page.run(TOOLS + SILENT + `return [keys(), !!q('[data-act="toTasks"]')];`);
      await profile(page, "es");
      var other = await page.run(TOOLS + `await tap('[data-act="practice"]'); await tap('[data-practice-story="desert-1"]');
        return [keys(), !!q("#practice-sentence")];`);
      assert.deepEqual(en, [0, true]);
      assert.deepEqual(other, [0, true]);
    });
  } finally {
    await page.close();
  }
});
