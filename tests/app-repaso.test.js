// El repaso de palabras en un navegador de verdad. Se salta si no hay Chrome.
var test = require("node:test");
var assert = require("node:assert/strict");
var browser = require("./helpers/browser.js");

var TOOLS = `
  const w = ms => new Promise(r => setTimeout(r, ms));
  const q = s => document.querySelector(s);
  if (!window.__skew) { const real = Date.now; window.__skew = { ms: 0 }; Date.now = () => real() + window.__skew.ms; }
  const later = () => { window.__skew.ms += 500; };
  const tap = async s => { later(); if (!q(s)) throw new Error("no " + s); q(s).click(); later(); await w(120); };
  const big = () => q("#screen-session .practice-big, #screen-session .practice-sentence").textContent;
  const practice = () => JSON.parse(localStorage.getItem(LeseAbenteuer.Profiles.SAVE_KEY)).profiles[0].game.practice;
`;

// Perfil nuevo con estos datos de práctica, ya en la lista de práctica.
async function list(page, data) {
  await page.load();
  await page.run(`const P = LeseAbenteuer.Profiles, s = P.emptyStore(), r = P.addProfile(s, { name: "Prueba", lang: "es" });
    P.updateProfile(s, r.profile.id, { mascotChosen: true });
    Object.assign(r.profile.game.practice, ${JSON.stringify(data)});
    localStorage.clear(); localStorage.setItem(P.SAVE_KEY, JSON.stringify(s));`);
  await page.load();
  await page.run(TOOLS + `await tap("[data-profile]"); await tap('[data-act="practice"]');`);
}

test("repaso de palabras en el navegador", { skip: !browser.available && "no hay Chrome", timeout: 600000 }, async function (t) {
  var page = await browser.open();
  try {
    await page.size(1280, 800);

    await t.test("sin palabras que toquen no se ofrece", async function () {
      await list(page, { difficult: { cofre: 1 }, review: { cofre: { due: "2999-1-1", step: 0 } } });
      assert.equal(await page.run(TOOLS + `return !!q('[data-act="practice-review"]');`), false);
    });

    await t.test("frase, sílabas y palabra; decide quien lee y después salen otras", async function () {
      await list(page, { difficult: { camello: 4, cohete: 3, submarino: 2, arena: 1 } });
      var seen = await page.run(TOOLS + `await tap('[data-act="practice-review"]');
        const out = { words: [], steps: [], mic: false };
        for (let i = 0; i < 3; i++) {
          const lit = q("#screen-session .practice-sentence .pw.lit");
          out.steps.push(!!lit && big() !== lit.textContent);
          await tap('[data-act="review-next"]');
          out.steps.push(big().includes(" · "));
          await tap('[data-act="review-next"]');
          out.words.push(big());
          out.mic = out.mic || !!q('[data-act="review-listen"]');
          await tap(i === 1 ? '[data-act="review-later"]' : '[data-act="review-read"]');
        }
        await tap('.read-card [data-act="home"]');
        out.practice = practice();
        await tap('[data-act="practice"]');
        await tap('[data-act="practice-review"]');
        await tap('[data-act="review-next"]'); await tap('[data-act="review-next"]');
        out.next = big();
        return out;`);
      assert.deepEqual(seen.words, ["camello", "cohete", "submarino"]);
      assert.deepEqual(seen.steps, [true, true, true, true, true, true]);
      assert.equal(seen.mic, false);
      assert.deepEqual([seen.practice.review.camello.step, seen.practice.review.cohete.step], [1, 0]);
      assert.equal(seen.practice.reviews.length, 3);
      assert.equal(seen.next, "arena");
    });

    await t.test("salir a mitad solo cambia las palabras ya marcadas", async function () {
      await list(page, { difficult: { camello: 2, cohete: 1 } });
      var p = await page.run(TOOLS + `await tap('[data-act="practice-review"]');
        await tap('[data-act="review-next"]'); await tap('[data-act="review-next"]');
        await tap('[data-act="review-read"]'); await tap('#screen-session [data-act="home"]');
        return practice();`);
      assert.deepEqual(Object.keys(p.review), ["camello"]);
    });

    await t.test("la palabra con la que se pide ayuda se guarda con su frase", async function () {
      await list(page, {});
      var got = await page.run(TOOLS + `
        // Un reconocedor que no oye ninguna palabra buena: todas quedan para pedir ayuda.
        const R = LeseAbenteuer.Recognizer;
        R.isSupported = () => true;
        R.create = o => ({ start() { o.onStart(); o.onFinal("zzz"); o.onEnd(); }, stop() {} });
        await tap("[data-practice-story]:not([data-practice-locked])");
        const sentence = q("#practice-sentence").textContent;
        await tap('[data-act="practice-listen"]');
        const token = q('#practice-sentence [data-act="practice-word"]');
        const word = token.dataset.word;
        token.click(); await w(120);
        await tap('[data-act="practice-adult-next"]');
        for (let i = 0; i < 80 && !q('#screen-result.active, #screen-result:not(.hidden) [data-act="home"]'); i++) {
          const next = q('#practice-next:not(.hidden)');
          if (next) await tap("#practice-next");
          else if (q("#practice-adult")) await tap("#practice-adult");
          else if (q('[data-act="practice-pause-go"]')) await tap('[data-act="practice-pause-go"]');
          else if (q('#screen-session [data-act="toTasks"]')) await tap('#screen-session [data-act="toTasks"]');
          else if (q('#nextBtn:not(.hidden)')) await tap('#nextBtn');
          else if (q('#screen-session [data-opt]:not([disabled])')) await tap('#screen-session [data-opt]:not([disabled])');
          else if (q('#screen-session [data-spot]:not([disabled])')) await tap('#screen-session [data-spot]:not([disabled])');
          else break;
        }
        return { sentence, word, practice: practice() };`);
      var key = got.word.toLowerCase().replace(/[^\p{L}]/gu, "");
      var entry = got.practice.review[key];
      assert.ok(entry, "la historia no terminó o no se guardó " + key);
      assert.equal(entry.step, 0);
      assert.equal(entry.phrase.replace(/\s+/g, " "), got.sentence.replace(/\s+/g, " "));
    });
  } finally {
    await page.close();
  }
});
