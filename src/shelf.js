// Lógica pura de la biblioteca: qué cuentos están abiertos y cuál se gana (sin DOM; se prueba en Node).
var Shelf = (function () {
  "use strict";

  var OFFER = 3;

  function ids(list) { return Array.isArray(list) ? list.filter(function (x) { return typeof x === "string"; }) : []; }

  // Lo guardado puede venir de un archivo ajeno: se lee saneado sin escribir nada.
  function read(game) {
    var b = game && game.books && typeof game.books === "object" ? game.books : {};
    var pending = b.pending;
    return { won: ids(b.won), pending: typeof pending === "number" && pending > 0 ? Math.floor(pending) : 0, offer: ids(b.offer) };
  }

  function openIds(books, game, finished, allOpen) {
    var won = read(game).won, out = {};
    books.forEach(function (b) {
      if (allOpen || b.initial || won.indexOf(b.id) >= 0 || (finished && finished[b.id])) out[b.id] = true;
    });
    return out;
  }

  function locked(books, game, finished) {
    var open = openIds(books, game, finished, false);
    return books.filter(function (b) { return !open[b.id]; }).map(function (b) { return b.id; });
  }

  // Solo la primera vez que se termina una historia; nunca más elecciones que cuentos cerrados.
  function earn(books, game, finished, wasFinished, allOpen) {
    if (wasFinished || allOpen) return;
    var d = read(game);
    d.pending = Math.min(d.pending + 1, locked(books, game, finished).length);
    game.books = d;
  }

  // Una sola oferta activa: se conserva hasta que se escoge.
  function offer(books, game, finished, allOpen, rng) {
    if (allOpen) return [];
    var d = read(game), rest = locked(books, game, finished), random = rng || Math.random;
    d.pending = Math.min(d.pending, rest.length);
    var out = d.pending ? d.offer.filter(function (id) { return rest.indexOf(id) >= 0; }).slice(0, OFFER) : [];
    if (d.pending) {
      var pool = rest.filter(function (id) { return out.indexOf(id) < 0; });
      while (out.length < OFFER && pool.length) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
    }
    d.offer = out;
    game.books = d;
    return out.slice();
  }

  function choose(game, id) {
    var d = read(game);
    if (!d.pending || d.offer.indexOf(id) < 0) return false;
    d.won.push(id);
    d.pending--;
    d.offer = [];
    game.books = d;
    return true;
  }

  // Un cuento con la forma de una historia: cada página es una sección; las preguntas van al final.
  function asStory(book) {
    return { id: book.id, title: book.title, level: 1, book: book,
      sections: book.pages.map(function (p, i) {
        return { text: { es: p.es, en: p.en }, img: p.img, tasks: i === book.pages.length - 1 ? book.tasks : [] };
      }) };
  }

  function world(books) {
    return { id: "cuentos", emoji: "📚", color: "#7a5cff", name: { es: "Cuentos", en: "Storybooks" }, stories: books.map(asStory) };
  }

  return { openIds: openIds, earn: earn, offer: offer, choose: choose, asStory: asStory, world: world };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Shelf;
