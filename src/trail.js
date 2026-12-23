// Sendero del inicio: estado de cada parada y destino de «Seguir» (sin DOM; se prueba en Node).
var Trail = (function () {
  "use strict";

  function view(worlds, stars, finished) {
    var stops = [], cabins = [];
    worlds.forEach(function (world) {
      var total = world.stories.length;
      var done = world.stories.filter(function (s) { return finished && finished[s.id]; }).length;
      var state = stars < world.unlockStars ? "locked" : done >= total ? "done" : "open";
      (world.long ? cabins : stops).push({ world: world, state: state, done: done, total: total });
    });
    function open(i) { return i.state === "open"; }
    var target = stops.filter(open)[0] || cabins.filter(open)[0];
    var next = target ? target.world.id : null;
    // La mascota va al destino; sin destino, a lo último abierto.
    var reached = stops.filter(function (i) { return i.state !== "locked"; });
    var last = reached[reached.length - 1] || cabins[cabins.length - 1] || stops[0];
    return { stops: stops, cabins: cabins, next: next, at: next || (last ? last.world.id : null) };
  }

  return { view: view };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Trail;
