// «Lectura de hoy» en un navegador de verdad. Se salta si no hay Chrome.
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
  const P = () => LeseAbenteuer.Profiles;
  const game = () => JSON.parse(localStorage.getItem(P().SAVE_KEY)).profiles[0].game;
  const active = () => q(".screen.active").id;
  const steps = () => all(".screen.active .route-steps li").map(li => (li.classList.contains("done") ? "✓" : li.classList.contains("now") ? "●" : "○") + li.textContent.trim());
  const checkpoint = () => !!q('.screen.active [data-act="route-continue"]');
  const question = () => !!q(".screen.active .mc");
  const typeNow = () => { const h = q(".screen.active .lesson h2").textContent;
    for (const x of LeseAbenteuer.CONTENT.worlds) for (const s of x.stories) for (const sec of s.sections) for (const t of sec.tasks || [])
      if (t.q.es === h || t.q.en === h) return t.type; };
  // Un toque en lo que haya delante; false en un descanso, al final o si no hay nada que tocar.
  const seen = [];
  const one = async () => {
    if (active() === "screen-result" || checkpoint()) return false;
    if (question()) {
      const type = typeNow(), step = steps().findIndex(s => s.startsWith("●"));
      if (!q("#nextBtn.hidden")) { await tap("#nextBtn"); return true; }
      seen.push([type, steps()[step]]);
      await tap(q(".mc[data-spot]") ? ".mc[data-spot]:not([disabled])" : ".mc:not([disabled])");
      return true;
    }
    for (const s of ['[data-act="keys-start"]', '[data-act="review-next"]', '[data-act="review-read"]', "#practice-next:not(.hidden)",
      "#practice-adult:not(.hidden)", "#practice-go:not(.hidden)", '[data-act="toTasks"]', "#nextBtn:not(.hidden)"])
      if (q(".screen.active " + s)) { await tap(".screen.active " + s); return true; }
    return false;
  };
  const play = async (max) => { for (let i = 0; i < (max || 300); i++) if (!await one()) return; };
  const until = async cond => { for (let i = 0; i < 300 && !cond(); i++) if (!await one()) return; };
`;

var DUE = { difficult: { camello: 2, cohete: 1 } };

async function profile(page, lang, settings, practice) {
  await page.load();
  await page.run(`const P = LeseAbenteuer.Profiles, s = P.emptyStore(), r = P.addProfile(s, { name: "Prueba", lang: "${lang}" });
    P.updateProfile(s, r.profile.id, Object.assign({ mascotChosen: true }, ${JSON.stringify(settings || {})}));
    Object.assign(r.profile.game.practice, ${JSON.stringify(practice || {})});
    localStorage.clear(); localStorage.setItem(P.SAVE_KEY, JSON.stringify(s));`);
  await enter(page);
}
async function enter(page) {
  await page.load();
  // Sin micrófono: cada frase se confirma con el botón.
  await page.run(TOOLS + `LeseAbenteuer.Recognizer.isSupported = () => false; await tap("[data-profile]");`);
}
// Cuántas preguntas con nota tiene la historia de la ruta.
var GRADED = `const id = game().route.storyId;
  const graded = LeseAbenteuer.CONTENT.worlds.flatMap(x => x.stories).find(s => s.id === id).sections
    .flatMap(s => s.tasks || []).filter(t => t.type !== "predict" && t.type !== "detector").length;`;
// Respuestas con nota en el registro (sin repetidas) y en los recuentos.
var COUNTS = `const units = game().log.sessions.flatMap(s => s.units).filter(u => u.k === "q" && "ok" in u);`;

test("Lectura de hoy en el navegador", { skip: !browser.available && "no hay Chrome", timeout: 600000 }, async function (t) {
  var page = await browser.open();
  try {
    await page.size(1280, 800);

    await t.test("tres pasos en orden, leyendo antes de responder, y la pregunta final", async function () {
      await profile(page, "es", { timers: true }, DUE);
      var r = await page.run(TOOLS + `const out = {};
        out.home = !!q('[data-act="route"]');
        await tap('[data-act="route"]');
        out.start = steps();
        await play(); out.afterReview = steps();
        await tap('[data-act="route-continue"]'); out.reading = steps(); out.clock = !!q(".timer");
        await play(); out.afterRead = steps(); out.inRead = seen.splice(0);
        await tap('[data-act="route-continue"]');
        await play(); out.end = steps(); out.inAnswer = seen.splice(0);
        ${GRADED} ${COUNTS}
        out.counts = [graded, units.length, game().stats.answered, game().stats.sessions];
        out.asked = q(".screen.active").textContent.includes("¿Qué te ayudó hoy?");
        out.options = all('[data-act="route-help"]').length;
        await tap('[data-act="route-help"][data-help="listen"]');
        out.help = game().routeHelp.map(h => h.choice); out.left = all('[data-act="route-help"]').length;
        await tap('.screen.active [data-act="home"]');
        out.button = q('[data-act="route"]').textContent;
        return out;`);
      assert.equal(r.home, true);
      assert.deepEqual(r.start, ["●Repasar palabras", "○Leer en voz alta", "○Responder"]);
      assert.deepEqual(r.afterReview, ["✓Repasar palabras", "●Leer en voz alta", "○Responder"]);
      assert.deepEqual(r.reading, r.afterReview);
      assert.equal(r.clock, false);
      assert.deepEqual(r.afterRead, ["✓Repasar palabras", "✓Leer en voz alta", "●Responder"]);
      assert.deepEqual(r.inRead.filter(function (x) { return x[0] !== "predict" && x[0] !== "detector"; }), []);
      assert.deepEqual(r.end, ["✓Repasar palabras", "✓Leer en voz alta", "✓Responder"]);
      assert.equal(r.inAnswer.filter(function (x) { return x[0] === "predict" || x[0] === "detector"; }).length, 0);
      assert.deepEqual(r.counts, [r.counts[0], r.counts[0], r.counts[0], 1]);
      assert.deepEqual([r.asked, r.options, r.help, r.left], [true, 3, ["listen"], 0]);
      assert.match(r.button, /Lectura de hoy.*hecha/);
    });

    await t.test("sin palabras que repasar empieza en la lectura", async function () {
      await profile(page, "es");
      var r = await page.run(TOOLS + `await tap('[data-act="route"]'); return [steps(), !!q("#practice-sentence")];`);
      assert.deepEqual(r, [["●Leer en voz alta", "○Responder"], true]);
    });

    await t.test("pausar y retomar en cada paso, sin contar nada dos veces", async function () {
      await profile(page, "es", {}, DUE);
      await page.run(TOOLS + `await tap('[data-act="route"]'); await play(); await tap('[data-act="route-pause"]');`);
      await enter(page);
      var r = await page.run(TOOLS + `const out = {};
        await tap('[data-act="route"]'); out.afterReview = steps(); out.reading = !!q("#practice-sentence");
        await one(); await one(); await tap('.screen.active [data-act="quit"]');
        await tap('[data-act="route"]'); out.midRead = steps();
        await play(); await tap('[data-act="route-pause"]');
        return out;`);
      assert.deepEqual([r.afterReview[0], r.reading, r.midRead[1]], ["✓Repasar palabras", true, "●Leer en voz alta"]);
      await enter(page);
      var a = await page.run(TOOLS + `await tap('[data-act="route"]');
        const first = [steps()[2], question()];
        await one(); await one(); await tap('.screen.active [data-act="quit"]');
        return first;`);
      assert.deepEqual(a, ["●Responder", true]);
      await enter(page);
      var end = await page.run(TOOLS + `await tap('[data-act="route"]'); await play();
        ${GRADED} ${COUNTS}
        return [graded, units.length, game().stats.answered, active()];`);
      assert.deepEqual(end, [end[0], end[0], end[0], "screen-result"]);
    });

    await t.test("una historia empezada fuera de la ruta no cuenta dos veces", async function () {
      await profile(page, "es");
      var r = await page.run(TOOLS + `await tap('[data-act="practice"]'); await tap('[data-practice-story="desert-1"]');
        await until(question); await one(); await one(); await one(); await tap('.screen.active [data-act="quit"]');
        await tap('[data-act="route"]');
        for (let i = 0; i < 3 && active() !== "screen-result"; i++) { await play(); if (checkpoint()) await tap('[data-act="route-continue"]'); }
        const id = "desert-1";
        const graded = LeseAbenteuer.CONTENT.worlds.flatMap(x => x.stories).find(s => s.id === id).sections
          .flatMap(s => s.tasks || []).filter(t => t.type !== "predict" && t.type !== "detector").length;
        ${COUNTS}
        return [graded, units.length, game().stats.answered, active()];`);
      assert.deepEqual(r, [r[0], r[0], r[0], "screen-result"]);
    });

    await t.test("una lectura de la ruta pausada se puede terminar desde la lista de práctica", async function () {
      await profile(page, "es");
      var r = await page.run(TOOLS + `await tap('[data-act="route"]'); await play(); await tap('[data-act="route-pause"]');
        await tap('[data-act="practice"]'); await tap("[data-practice-story]");
        const first = [question(), steps().length];
        await play();
        return [first, steps(), game().route.done];`);
      assert.deepEqual(r, [[true, 2], ["✓Leer en voz alta", "✓Responder"], ["read", "answer"]]);
    });

    await t.test("al día siguiente empieza una ruta nueva y la historia a medias sigue", async function () {
      await profile(page, "es");
      await page.run(TOOLS + `await tap('[data-act="route"]'); await play(); await tap('[data-act="route-pause"]');
        const s = JSON.parse(localStorage.getItem(P().SAVE_KEY)); s.profiles[0].game.route.day = "2000-1-1";
        localStorage.setItem(P().SAVE_KEY, JSON.stringify(s));`);
      await enter(page);
      var r = await page.run(TOOLS + `await tap('[data-act="route"]'); return [steps(), question()];`);
      assert.deepEqual(r, [["✓Leer en voz alta", "●Responder"], true]);
    });

    await t.test("en inglés: lectura normal y preguntas, con pausa entre las dos", async function () {
      await profile(page, "en", { timers: true });
      var a = await page.run(TOOLS + `await tap('[data-act="route"]');
        const start = [steps(), !!q('[data-act="toTasks"]'), !!q(".timer")];
        await play(); seen.splice(0); await tap('[data-act="route-pause"]'); return start;`);
      assert.deepEqual(a, [["●Read", "○Answer"], true, false]);
      await enter(page);
      var r = await page.run(TOOLS + `await tap('[data-act="route"]');
        const first = [steps(), question()];
        await one(); await one(); await tap('.screen.active [data-act="quit"]');
        await tap('[data-act="route"]'); await play();
        ${GRADED} ${COUNTS}
        return { first, n: [graded, units.length, game().stats.answered], end: active() };`);
      assert.deepEqual(r.first, [["✓Read", "●Answer"], true]);
      assert.deepEqual([r.n, r.end], [[r.n[0], r.n[0], r.n[0]], "screen-result"]);
    });

    await t.test("el informe de lecturas cuenta lo que dijo que ayudó", async function () {
      await profile(page, "es");
      await page.run(`const P = LeseAbenteuer.Profiles, s = JSON.parse(localStorage.getItem(P.SAVE_KEY));
        s.profiles[0].game.routeHelp = [{ date: "2027-1-1", choice: "listen" }, { date: "2027-1-1", choice: "listen" }];
        localStorage.setItem(P.SAVE_KEY, JSON.stringify(s));`);
      await page.load();
      var text = await page.run(TOOLS + `await tap('[data-act="parents"]');
        const m = q("#screen-parents").textContent.match(/(\\d+) × (\\d+)/);
        q("#lock-answer").value = String(m[1] * m[2]); await tap('[data-act="lock-submit"]');
        await tap('[data-act="parents-readings"]'); return q("#sheet").textContent;`);
      assert.match(text, /¿Qué te ayudó hoy\?/);
      assert.match(text, /Escuchar2/);
    });
  } finally {
    await page.close();
  }
});
