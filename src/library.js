// Lógica pura de qué historias se ven y cuáles están abiertas (sin DOM; se prueba en Node).
var Library = (function () {
  "use strict";

  function visibleWorlds(worlds, lang, mode) {
    return worlds.filter(function (w) {
      if (!w.stories.length || !w.stories[0].title || w.stories[0].title[lang] == null) return false;
      if (mode === "short") return !w.long;
      if (mode === "long") return !!w.long;
      return true;
    });
  }

  // En un mundo con `series`, cada historia se abre al terminar la anterior.
  function isStoryOpen(world, index, finished) {
    if (!world.series || index <= 0) return true;
    return !!(finished && finished[world.stories[index - 1].id]);
  }

  // Historias distintas terminadas, de todo el contenido: un ajuste que oculta mundos no las descuenta.
  function finishedCount(worlds, finished) {
    var n = 0;
    worlds.forEach(function (w) { w.stories.forEach(function (s) { if (finished && finished[s.id]) n++; }); });
    return n;
  }

  // Por historias, o por las estrellas de antes: lo que ya estaba abierto no se cierra.
  function isWorldOpen(world, count, stars) {
    return count >= (world.unlockStories || 0) || (stars || 0) >= (world.unlockStars || 0) && (world.unlockStars || 0) > 0;
  }

  // Ids que pasan a abiertos al terminar `storyId`. No toca `finished`.
  function openedBy(worlds, finished, storyId, stars) {
    var after = Object.assign({}, finished);
    after[storyId] = true;
    var before = finishedCount(worlds, finished), now = finishedCount(worlds, after);
    return worlds.filter(function (w) { return !isWorldOpen(w, before, stars) && isWorldOpen(w, now, stars); })
      .map(function (w) { return w.id; });
  }

  return { visibleWorlds: visibleWorlds, isStoryOpen: isStoryOpen, finishedCount: finishedCount, isWorldOpen: isWorldOpen, openedBy: openedBy };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Library;
