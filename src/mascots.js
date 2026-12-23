// Mascotas: lista, caras y marcado (sin DOM; se prueba en Node).
// Las hojas (src/mascots/<id>.webp) las incrusta build.sh como clases .m-<id>.
var Mascots = (function () {
  var LIST = [
    { id: "fox", es: "Zorro", en: "Fox" },
    { id: "cat", es: "Gato", en: "Cat" },
    { id: "bunny", es: "Conejo", en: "Bunny" },
    { id: "panda", es: "Panda", en: "Panda" },
    { id: "penguin", es: "Ping\u00fcino", en: "Penguin" },
    { id: "otter", es: "Nutria", en: "Otter" },
    { id: "dino", es: "Dino", en: "Dino" },
    { id: "frog", es: "Rana", en: "Frog" },
    { id: "bear", es: "Oso", en: "Bear" },
    { id: "deer", es: "Ciervo", en: "Deer" },
    { id: "hamster", es: "H\u00e1mster", en: "Hamster" },
    { id: "hedgehog", es: "Erizo", en: "Hedgehog" },
    { id: "koala", es: "Koala", en: "Koala" },
    { id: "mouse", es: "Rat\u00f3n", en: "Mouse" },
    { id: "owl", es: "B\u00faho", en: "Owl" },
    { id: "pug", es: "Pug", en: "Pug" },
    { id: "raccoon", es: "Mapache", en: "Raccoon" },
    { id: "redpanda", es: "Panda rojo", en: "Red panda" },
    { id: "sheep", es: "Oveja", en: "Sheep" },
    { id: "sloth", es: "Perezoso", en: "Sloth" },
    { id: "tiger", es: "Tigre", en: "Tiger" }
  ];
  var IDS = LIST.map(function (m) { return m.id; });
  var FACES = ["neutral", "blink", "heart", "sparkle", "delighted"];    // orden en la hoja
  var DEFAULT = "fox";
  var FROM_AVATAR = { "🦊": "fox", "🐼": "panda", "🐸": "frog", "🐧": "penguin", "🦉": "owl" };

  function normalize(id) { return IDS.indexOf(id) >= 0 ? id : DEFAULT; }
  function fromAvatar(emoji) { return Object.prototype.hasOwnProperty.call(FROM_AVATAR, emoji) ? FROM_AVATAR[emoji] : DEFAULT; }
  function face(event, n) {
    if (event === "correct") return ["sparkle", "delighted"][n % 2];
    if (event === "wrong") return "heart";                             // ánimo, no regaño
    if (event === "found") return "delighted";
    if (event === "poke") return ["blink", "heart", "sparkle", "delighted"][n % 4];
    return "neutral";
  }
  function position(f) { return Math.max(0, FACES.indexOf(f)) * 25 + "% 0"; }
  function html(id, f) {
    return '<span class="mascot m-' + normalize(id) + '" data-face="' + f + '" style="background-position:' + position(f) + '" aria-hidden="true"></span>';
  }
  return { LIST: LIST, IDS: IDS, FACES: FACES, DEFAULT: DEFAULT, normalize: normalize, fromAvatar: fromAvatar, face: face, position: position, html: html };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Mascots;
