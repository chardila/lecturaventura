// Minilecciones de decodificación en español (lógica y datos; sin DOM). `product-hypothesis`.
// Las palabras y las frases las revisa una persona antes de publicar. El adulto las activa por perfil.
var Lessons = (function () {
  "use strict";

  var HISTORY = 60;

  // `mark`: el patrón, para resaltarlo y comprobarlo. `skill`: habilidad objetivo.
  var LIST = [
    { id: "trabadas-r", title: "pr · br · tr · fr · gr", mark: /[pbtfg]r/g, skill: "decodificar sílabas trabadas con r",
      words: ["primo", "brazo", "tren", "fruta", "grillo"], sentence: "Mi primo come fruta en el tren." },
    { id: "trabadas-l", title: "pl · bl · cl · fl · gl", mark: /[pbcfg]l/g, skill: "decodificar sílabas trabadas con l",
      words: ["plato", "blusa", "clavo", "flor", "globo"], sentence: "La flor está en el plato." },
    { id: "c-qu", title: "ca · co · cu · que · qui", mark: /c[aou]|qu[ei]/g, skill: "decodificar el sonido k escrito con c o qu",
      words: ["casa", "cuna", "queso", "quince", "paquete"], sentence: "En casa hay un paquete de queso." },
    { id: "g-gu", title: "ga · go · gu · gue · gui", mark: /gu[ei]|g[aou]/g, skill: "decodificar el sonido suave de g",
      words: ["gato", "gota", "gusano", "juguete", "guitarra"], sentence: "El gato toca la guitarra." },
    { id: "gue-gui", title: "güe · güi", mark: /gü[ei]/g, skill: "decodificar la u con diéresis",
      words: ["pingüino", "cigüeña", "paragüero", "desagüe", "agüita"], sentence: "La cigüeña saluda al pingüino." },
    { id: "r-rr", title: "r · rr", mark: /rr|r/g, skill: "distinguir r y rr al leer",
      words: ["pera", "perro", "loro", "carro", "torre"], sentence: "El perro y el loro van en el carro." },
    { id: "diptongos", title: "Dos vocales juntas", mark: /[aeoáéó][iu]|[iu][aeoáéó]|ui|iu/g, skill: "leer dos vocales en una sílaba",
      words: ["peine", "auto", "ciudad", "puerta", "nieve"], sentence: "El auto está en la puerta." },
    { id: "hiatos", title: "Vocales que se separan", mark: /[íú][aeo]|[aeo][íú]/g, skill: "leer dos vocales en sílabas distintas",
      words: ["día", "río", "maíz", "baúl", "país"], sentence: "Un día llevé maíz al río." },
    { id: "largas", title: "Palabras largas", mark: null, skill: "decodificar palabras de cuatro sílabas o más",
      words: ["mariposa", "bicicleta", "chocolate", "computador", "dinosaurio"], sentence: "El dinosaurio monta en bicicleta." }
  ];

  var IDS = LIST.map(function (l) { return l.id; });

  function find(id) { return LIST[IDS.indexOf(id)] || null; }

  // ¿La palabra tiene el patrón de la lección? «que», «qui», «gue», «gui»: la g de «güe» no cuenta como suave.
  function matches(lesson, word) {
    if (!lesson.mark) return String(word).length >= 8;
    return new RegExp(lesson.mark.source).test(String(word).toLowerCase());
  }

  // Las conocidas, sin repetir y en el orden de la lista.
  function clean(ids) { return IDS.filter(function (id) { return Array.isArray(ids) && ids.indexOf(id) >= 0; }); }

  function record(game, day, id, hard) {
    game.lessonLog = [{ date: day, lesson: id, hard: hard.slice() }]
      .concat(Array.isArray(game.lessonLog) ? game.lessonLog : []).slice(0, HISTORY);
  }

  return { LIST: LIST, IDS: IDS, find: find, matches: matches, clean: clean, record: record };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Lessons;
