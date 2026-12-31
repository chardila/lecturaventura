// Segundo intento en las preguntas, en un navegador de verdad. Se salta si no hay Chrome.
var test = require("node:test");
var assert = require("node:assert/strict");
var browser = require("./helpers/browser.js");
var loadContent = require("./helpers/load-content.js");

var TOOLS = `
  const w = ms => new Promise(r => setTimeout(r, ms));
  const q = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  if (!window.__skew) { const real = Date.now; window.__skew = { ms: 0 }; Date.now = () => real() + window.__skew.ms; }
  const later = () => { window.__skew.ms += 500; };
  const tap = async s => { later(); if (!q(s)) throw new Error("no " + s); q(s).click(); later(); await w(120); };
  const C = LeseAbenteuer.CONTENT.worlds;
  const game = () => JSON.parse(localStorage.getItem(LeseAbenteuer.Profiles.SAVE_KEY)).profiles[0].game;
  const lastUnit = () => game().log.sessions.slice(-1)[0].units.filter(u => u.k === "q").slice(-1)[0];
  const current = () => q(".lesson h2").textContent;
  const taskNow = () => { for (const x of C) for (const s of x.stories) for (const sec of s.sections) for (const t of sec.tasks || [])
    if (t.q.es === current()) return t; };
  const buttons = () => all("#screen-session .mc[data-opt]");
  const textOf = b => b.querySelector("span:not(.key):not(.sr-only)").textContent;
  const right = () => { const t = taskNow(), good = t.options.es[t.answer]; return buttons().findIndex(b => textOf(b) === good); };
  const wrongs = () => buttons().map((b, i) => i).filter(i => i !== right());
  const state = () => ({ disabled: buttons().filter(b => b.disabled).length, wrong: all(".mc.wrong").length, ok: all(".mc.correct").length,
    next: !q("#nextBtn").classList.contains("hidden"), peek: !!q('#fb [data-act="peek-text"]'), fb: q("#fb").textContent,
    stats: [game().stats.answered, game().stats.correct] });
`;

async function profile(page) {
  await page.load();
  await page.run(`const P = LeseAbenteuer.Profiles, s = P.emptyStore(), r = P.addProfile(s, { name: "Prueba", lang: "es" });
    P.updateProfile(s, r.profile.id, { mascotChosen: true });
    localStorage.clear(); localStorage.setItem(P.SAVE_KEY, JSON.stringify(s));`);
  await page.load();
  await page.run(TOOLS + `await tap("[data-profile]");`);
}

// Práctica de la primera historia, hasta su primera pregunta (vocabulario o comprensión, sin pista).
var TO_QUESTION = `
  await tap('[data-act="practice"]');
  await tap("[data-practice-story]:not([data-practice-locked])");
  for (let i = 0; i < 80 && !q("#screen-session .mc[data-opt]"); i++) {
    if (q("#practice-next:not(.hidden)")) await tap("#practice-next");
    else if (q("#practice-adult")) await tap("#practice-adult:not(.hidden), #practice-go");
    else if (q('[data-act="practice-pause-go"]')) await tap('[data-act="practice-pause-go"]');
    else await tap("#practice-go");
  }`;

test("segundo intento en el navegador", { skip: !browser.available && "no hay Chrome", timeout: 600000 }, async function (t) {
  var page = await browser.open();
  try {
    await page.size(1280, 800);

    await t.test("primer fallo: marca una, deja las demás y ofrece volver al texto", async function () {
      await profile(page);
      var r = await page.run(TOOLS + TO_QUESTION + `
        const bad = wrongs()[0];
        await tap('.mc[data-opt="' + bad + '"]');
        const first = state();
        await tap('#fb [data-act="peek-text"]');
        const open = q("details[data-sup=text]").open;
        await tap('.mc[data-opt="' + right() + '"]');
        return { first, open, second: state(), unit: lastUnit() };`);
      assert.deepEqual([r.first.disabled, r.first.wrong, r.first.ok, r.first.next, r.first.peek], [1, 1, 0, false, true]);
      assert.deepEqual(r.first.stats, [1, 0]);
      assert.equal(r.open, true);
      assert.deepEqual([r.second.disabled, r.second.ok, r.second.next], [4, 1, true]);
      assert.deepEqual(r.second.stats, [1, 0]);
      assert.deepEqual([r.unit.ok, r.unit.ok2, r.unit.sup], [false, true, []]);
    });

    await t.test("segundo fallo: muestra la correcta", async function () {
      await profile(page);
      var r = await page.run(TOOLS + TO_QUESTION + `
        const [a, b] = wrongs();
        await tap('.mc[data-opt="' + a + '"]'); await tap('.mc[data-opt="' + b + '"]');
        return { s: state(), unit: lastUnit() };`);
      assert.deepEqual([r.s.disabled, r.s.wrong, r.s.ok, r.s.next, r.s.peek], [4, 2, 1, true, false]);
      assert.match(r.s.fb, /La respuesta correcta está marcada/);
      assert.deepEqual([r.unit.ok, r.unit.ok2], [false, false]);
    });

    await t.test("acertar a la primera no deja segundo intento", async function () {
      await profile(page);
      var r = await page.run(TOOLS + TO_QUESTION + `await tap('.mc[data-opt="' + right() + '"]'); return { s: state(), unit: lastUnit() };`);
      assert.deepEqual(r.s.stats, [1, 1]);
      assert.equal(r.s.next, true);
      assert.equal("ok2" in r.unit, false);
    });

    await t.test("cerrar tras el primer fallo y retomar no cuenta dos veces", async function () {
      await profile(page);
      var chosen = await page.run(TOOLS + TO_QUESTION + `
        const bad = wrongs()[0], text = textOf(buttons()[bad]);
        await tap('.mc[data-opt="' + bad + '"]');
        await tap('#screen-session [data-act="quit"]');
        return text;`);
      await page.load();
      var r = await page.run(TOOLS + `await tap("[data-profile]"); await tap('[data-act="practice"]');
        await tap("[data-practice-story]");
        const back = state(), marked = textOf(q(".mc.wrong"));
        await tap('.mc[data-opt="' + right() + '"]');
        return { back, marked, after: state(), unit: lastUnit() };`);
      assert.equal(r.marked, chosen);
      assert.deepEqual([r.back.disabled, r.back.next], [1, false]);
      assert.deepEqual(r.after.stats, [1, 0]);
      assert.deepEqual([r.unit.ok, r.unit.ok2], [false, true]);
    });

    await t.test("en predecir cualquier respuesta cierra la pregunta", async function () {
      // Una pausa guardada justo en la pregunta de predecir lleva directo a ella.
      var at = null;
      loadContent().worlds.forEach(function (w) { w.stories.forEach(function (st) {
        st.sections.forEach(function (sec, si) { (sec.tasks || []).forEach(function (k, ti) {
          if (!at && k.type === "predict") at = { storyId: st.id, si: si, sn: 99, ti: ti, sentDone: 1 };
        }); });
      }); });
      await profile(page);
      await page.run(`const P = LeseAbenteuer.Profiles, s = JSON.parse(localStorage.getItem(P.SAVE_KEY));
        s.profiles[0].game.practice.resumes = { ${JSON.stringify(at.storyId)}: ${JSON.stringify(at)} };
        localStorage.setItem(P.SAVE_KEY, JSON.stringify(s));`);
      await page.load();
      var r = await page.run(TOOLS + `await tap("[data-profile]"); await tap('[data-act="practice"]'); await tap("[data-practice-story]");
        const type = taskNow().type;
        await tap('.mc[data-opt="0"]');
        return { type, s: state() };`);
      assert.equal(r.type, "predict");
      assert.deepEqual([r.s.disabled, r.s.wrong, r.s.next], [4, 0, true]);
    });

    await t.test("en los cuentos también hay segundo intento", async function () {
      await profile(page);
      var good = {};
      require("../src/books.js").forEach(function (b) {
        b.tasks.forEach(function (k) { good[k.q.es] = k.options.es[k.answer]; });
      });
      var r = await page.run(TOOLS + `const good = ${JSON.stringify(good)};
        await tap('[data-act="books"]'); await tap("[data-book]");
        for (let i = 0; i < 60 && !buttons().length; i++) await tap('[data-act="toTasks"]');
        if (!good[current()]) throw new Error("sin respuesta: " + current());
        const bad = buttons().findIndex(b => textOf(b) !== good[current()]);
        await tap('.mc[data-opt="' + bad + '"]');
        return state();`);
      assert.deepEqual([r.disabled, r.wrong, r.next, r.peek], [1, 1, false, true]);
    });
  } finally {
    await page.close();
  }
});
