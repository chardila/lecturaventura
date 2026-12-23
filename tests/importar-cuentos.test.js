var test = require("node:test");
var assert = require("node:assert/strict");
var I = require("../tools/importar-cuentos.js");

test("parseSource: título, páginas en una línea y todos los créditos", function () {
  var md = "# Zama is great!\n\n##\nMy little brother\nsleeps very late.\n\n##\nI wake early.\n\n##\n" +
    "* License: [CC-BY]\n* Text: Michael Oguttu\n* Illustration: Vusi Malindi\n* Adaptation: Nina Orange\n* Language: en\n";
  assert.deepEqual(I.parseSource(md), {
    title: "Zama is great!",
    pages: ["My little brother sleeps very late.", "I wake early."],
    credits: ["Text: Michael Oguttu", "Illustration: Vusi Malindi", "Adaptation: Nina Orange"]
  });
});

test("cada cuento de la tabla tiene una imagen por página", function () {
  assert.equal(Object.keys(I.STORIES).length, 12);
  assert.deepEqual(I.STORIES["0350"].images, [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13]);
  assert.equal(I.STORIES["0243"].images.length, 20);
});
