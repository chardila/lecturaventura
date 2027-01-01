// Las minilecciones en un navegador de verdad. Se salta si no hay Chrome.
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
  const profileNow = () => JSON.parse(localStorage.getItem(LeseAbenteuer.Profiles.SAVE_KEY)).profiles[0];
  const big = () => q("#screen-session .practice-big").textContent;
`;

async function profile(page, lang, lessons) {
  await page.load();
  await page.run(`const P = LeseAbenteuer.Profiles, s = P.emptyStore(), r = P.addProfile(s, { name: "Prueba", lang: "${lang}" });
    P.updateProfile(s, r.profile.id, { mascotChosen: true, lessons: ${JSON.stringify(lessons || [])} });
    localStorage.clear(); localStorage.setItem(P.SAVE_KEY, JSON.stringify(s));`);
  await page.load();
}
var PARENTS = `await tap('[data-act="parents"]');
  const m = q("#screen-parents").textContent.match(/(\\d+) × (\\d+)/);
  q("#lock-answer").value = String(m[1] * m[2]); await tap('[data-act="lock-submit"]');`;

test("minilecciones en el navegador", { skip: !browser.available && "no hay Chrome", timeout: 600000 }, async function (t) {
  var page = await browser.open();
  try {
    await page.size(1280, 800);

    await t.test("sin activar no aparecen, y en inglés tampoco", async function () {
      await profile(page, "es");
      assert.equal(await page.run(TOOLS + `await tap("[data-profile]"); return !!q('[data-act="lessons"]');`), false);
      await profile(page, "en", ["r-rr"]);
      assert.equal(await page.run(TOOLS + `await tap("[data-profile]"); return !!q('[data-act="lessons"]');`), false);
    });

    await t.test("el adulto las activa en el perfil", async function () {
      await profile(page, "es");
      var r = await page.run(TOOLS + PARENTS + `await tap('[data-act="parents-edit"]');
        const offered = all('[data-act="lesson-toggle"]').length;
        await tap('[data-lesson="hiatos"]'); await tap('[data-lesson="r-rr"]');
        await tap('[data-lesson="hiatos"]'); await tap('[data-lesson="trabadas-r"]');
        const on = all('[data-act="lesson-toggle"][aria-pressed="true"]').map(b => b.dataset.lesson);
        await tap('[data-act="profile-save"]');
        return { offered, on, saved: profileNow().lessons };`);
      assert.deepEqual(r, { offered: 9, on: ["trabadas-r", "r-rr"], saved: ["trabadas-r", "r-rr"] });
    });

    await t.test("patrón, cinco palabras y frase; quien lee decide y se anota", async function () {
      await profile(page, "es", ["r-rr"]);
      var r = await page.run(TOOLS + `await tap("[data-profile]"); await tap('[data-act="lessons"]');
        const listed = all("[data-lesson-start]").map(b => b.dataset.lessonStart);
        await tap("[data-lesson-start]");
        const pattern = all("#screen-session .lesson-pattern b").map(b => b.textContent);
        await tap('[data-act="lesson-next"]');
        const words = [], parts = [];
        for (let i = 0; i < 5; i++) {
          words.push(big());
          if (i === 1) { await tap('[data-act="lesson-parts"]'); parts.push(big()); }
          await tap(i === 1 ? '[data-act="lesson-hard"]' : '[data-act="lesson-read"]');
        }
        const sentence = q("#screen-session .practice-sentence").textContent;
        const before = (profileNow().game.lessonLog || []).length;
        await tap('[data-act="lesson-done"]');
        return { listed, pattern, words, parts, sentence, before, log: profileNow().game.lessonLog, mic: !!q('[data-act="practice-listen"]') };`);
      assert.deepEqual(r.listed, ["r-rr"]);
      assert.ok(r.pattern.length >= 2 && r.pattern.every(function (p) { return /^r+$/.test(p); }), r.pattern.join());
      assert.deepEqual(r.words, ["pera", "perro", "loro", "carro", "torre"]);
      assert.deepEqual(r.parts, ["pe · rro"]);
      assert.equal(r.sentence, "El perro y el loro van en el carro.");
      assert.equal(r.before, 0);
      assert.deepEqual([r.log.length, r.log[0].lesson, r.log[0].hard], [1, "r-rr", ["perro"]]);
    });

    await t.test("salir a mitad no anota la lección, y el informe muestra las hechas", async function () {
      await profile(page, "es", ["r-rr"]);
      var left = await page.run(TOOLS + `await tap("[data-profile]"); await tap('[data-act="lessons"]'); await tap("[data-lesson-start]");
        await tap('[data-act="lesson-next"]'); await tap('[data-act="lesson-read"]'); await tap('#screen-session [data-act="home"]');
        return (profileNow().game.lessonLog || []).length;`);
      assert.equal(left, 0);
      await page.run(`const P = LeseAbenteuer.Profiles, s = JSON.parse(localStorage.getItem(P.SAVE_KEY));
        s.profiles[0].game.lessonLog = [{ date: "2027-1-1", lesson: "r-rr", hard: ["perro"] }];
        localStorage.setItem(P.SAVE_KEY, JSON.stringify(s));`);
      await page.load();
      var text = await page.run(TOOLS + PARENTS + `await tap('[data-act="parents-readings"]'); return q("#sheet").textContent;`);
      assert.match(text, /Lecciones de sonidos.*2027-1-1.*r · rr.*perro/);
    });
  } finally {
    await page.close();
  }
});
