var test = require("node:test");
var assert = require("node:assert/strict");
var Calendar = require("../src/calendar.js");

var d = function (y, m, day, h) { return new Date(y, m - 1, day, h || 0, 0, 1); };

test("dayKey y daysBetween: cuentan días de calendario, sin depender de cómo lee fechas el motor", function () {
  assert.equal(Calendar.dayKey(d(2026, 1, 5, 23)), "2026-1-5");
  assert.equal(Calendar.daysBetween("2026-1-5", "2026-1-6"), 1);
  assert.equal(Calendar.daysBetween("2026-9-30", "2026-10-2"), 2);
  assert.equal(Calendar.daysBetween("2026-12-31", "2027-1-1"), 1);
  assert.equal(Calendar.daysBetween("basura", "2027-1-1"), null);
});

test("weekKey: la semana va de lunes a domingo y no cambia el 1 de enero", function () {
  var lunes = Calendar.weekKey(d(2026, 12, 28));
  assert.equal(Calendar.weekKey(d(2027, 1, 1)), lunes);
  assert.equal(Calendar.weekKey(d(2027, 1, 3, 23)), lunes);
  assert.notEqual(Calendar.weekKey(d(2027, 1, 4)), lunes);
  assert.equal(Calendar.weekKey(d(2026, 12, 19, 12)), Calendar.weekKey(d(2026, 12, 18)));
});

test("currentWeek: misma semana conserva la cuenta; semana nueva empieza en cero", function () {
  var id = Calendar.weekKey(d(2026, 12, 23));
  assert.deepEqual(Calendar.currentWeek({ id: id, count: 3 }, "2026-12-22", d(2026, 12, 23)), { id: id, count: 3 });
  assert.deepEqual(Calendar.currentWeek({ id: "otra", count: 3 }, "2026-12-13", d(2026, 12, 23)), { id: id, count: 0 });
});

test("currentWeek: una cuenta guardada con el formato anterior no se pierde si es de esta semana", function () {
  var id = Calendar.weekKey(d(2026, 12, 23));
  assert.deepEqual(Calendar.currentWeek({ id: "2026-W52", count: 2 }, "2026-12-22", d(2026, 12, 23)), { id: id, count: 2 });
  assert.deepEqual(Calendar.currentWeek({ id: "2026-W51", count: 2 }, "2026-12-13", d(2026, 12, 23)), { id: id, count: 0 });
  assert.deepEqual(Calendar.currentWeek({ id: null, count: 0 }, null, d(2026, 12, 23)), { id: id, count: 0 });
});


test("weekStart: el lunes de cada día, también al cambiar de año", function () {
  assert.equal(Calendar.weekStart("2026-12-22"), "2026-12-21");
  assert.equal(Calendar.weekStart("2026-12-27"), "2026-12-21");
  assert.equal(Calendar.weekStart("2027-1-1"), "2026-12-28");
  assert.equal(Calendar.weekStart("basura"), null);
});

