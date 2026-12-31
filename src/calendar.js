// Días y semanas para la racha y la meta semanal (sin DOM; se prueba en Node).
var Calendar = (function () {
  "use strict";

  // Formato ya guardado en los perfiles ("2026-1-5"): no cambiarlo.
  function dayKey(date) { return date.getFullYear() + "-" + (date.getMonth() + 1) + "-" + date.getDate(); }

  // No se usa new Date(texto): sin ceros a la izquierda cada motor lo interpreta a su manera.
  function parseDay(key) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(key));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }

  function daysBetween(a, b) {
    var x = parseDay(a), y = parseDay(b);
    return x && y ? Math.round((y - x) / 86400000) : null;   // round: días de 23 o 25 horas
  }

  function addDays(key, n) {
    var d = parseDay(key);
    return d ? dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)) : null;
  }

  // La semana se identifica por su lunes.
  function weekKey(date) {
    var back = (date.getDay() + 6) % 7;
    return "lunes-" + dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - back));
  }

  function currentWeek(week, lastPlayed, now) {
    var id = weekKey(now);
    if (week.id === id) return week;
    // Formato anterior ("2026-W52"): conservar la cuenta si se jugó esta semana.
    var last = /-W\d+$/.test(week.id) && parseDay(lastPlayed);
    return { id: id, count: last && weekKey(last) === id ? week.count : 0 };
  }

  // Lunes de la semana de un día guardado, en el mismo formato.
  function weekStart(key) {
    var d = parseDay(key);
    return d ? dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7)) : null;
  }

  return { weekStart: weekStart, dayKey: dayKey, daysBetween: daysBetween, addDays: addDays, weekKey: weekKey, currentWeek: currentWeek };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Calendar;
