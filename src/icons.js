// Iconos propios de la interfaz como texto SVG (sin DOM; se prueba en Node).
var Icons = (function () {
  function p(d) { return '<path d="' + d + '"/>'; }
  function c(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>'; }
  function box(x, y, w, h, r) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '"/>'; }
  var STAR = "M12 3l2.7 5.6 6 .8-4.4 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.3 9.4l6-.8z";
  var PATHS = {
    close: p("M6 6l12 12M18 6L6 18"),
    lock: box(5, 11, 14, 9, 2) + p("M8 11V8a4 4 0 018 0v3"),
    unlock: box(5, 11, 14, 9, 2) + p("M8 11V8a4 4 0 017.5-2"),
    warning: p("M12 3L2.5 20h19zM12 10v4M12 17v.5"),
    plus: p("M12 5v14M5 12h14"),
    users: c(9, 8, 3) + p("M3 20c0-4 2.500-6 6-6s6 2 6 6") + p("M16 5a3 3 0 010 6M18 14c2 .800 3 2.800 3 6"),
    "user-report": c(9, 8, 3) + p("M3 20c0-4 2.500-6 6-6 1 0 2 .200 3 .600") + p("M15 20v-3M18 20v-6M21 20v-4"),
    star: p(STAR),
    "star-empty": p(STAR),
    coin: c(12, 12, 9) + c(12, 12, 4),
    flame: p("M12 3c1 4 6 5 6 11a6 6 0 01-12 0c0-3 2-4 3-6 1 1 1 2 1 3 2-2 2-5 2-8z"),
    target: c(12, 12, 9) + c(12, 12, 5) + c(12, 12, 1),
    book: p("M12 6c-2-2-5-2-9-1v13c4-1 7-1 9 1 2-2 5-2 9-1V5c-4-1-7-1-9 1zv13"),
    check: p("M5 13l4 4L19 7"),
    trophy: p("M8 4h8v5a4 4 0 01-8 0zM8 6H4c0 3 1.500 4 4 4M16 6h4c0 3-1.500 4-4 4M12 13v4M8 20h8M9 20c0-2 1-3 3-3s3 1 3 3"),
    calendar: box(4, 5, 16, 15, 2) + p("M4 10h16M8 3v4M16 3v4"),
    map: p("M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"),
    compass: c(12, 12, 9) + p("M15.500 8.500l-2 5-5 2 2-5z"),
    back: p("M15 5l-7 7 7 7"),
    paw: c(6, 10, 2) + c(10, 5.5, 2) + c(15, 5.5, 2) + c(18.5, 10.5, 2) + p("M12 11c3 0 6 4 6 7 0 2-2 3-3.500 2-1.500-.800-3.500-.800-5 0C8 21 6 20 6 18c0-3 3-7 6-7z"),
    album: box(5, 3, 14, 18, 2) + p("M9 3v8l2.500-2 2.500 2V3"),
    mic: box(9, 3, 6, 11, 3) + p("M5 11a7 7 0 0014 0M12 18v3M9 21h6"),
    voice: c(8, 8, 3) + p("M3 20c0-4 2-6 5-6s5 2 5 6") + p("M15 7a5 5 0 010 6M18 5a8 8 0 010 10"),
    music: p("M9 18V5l11-2v13") + c(6, 18, 3) + c(17, 16, 3),
    "music-off": p("M9 18V5l11-2v13") + c(6, 18, 3) + c(17, 16, 3) + p("M3 3l18 18"),
    speaker: p("M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6M18.500 6.500a8 8 0 010 11"),
    feather: p("M5 19c0-9 6-15 15-15-1 9-6 13-12 13M5 19l8-8"),
    hourglass: p("M7 3h10M7 21h10M8 3c0 5 4 6 4 9s-4 4-4 9M16 3c0 5-4 6-4 9s4 4 4 9"),
    stopwatch: c(12, 13, 8) + p("M12 13V9M10 2h4M18 6l1.500-1.500"),
    bulb: p("M9 17h6M10 21h4M12 3a6 6 0 00-3 11c.500.500 1 1 1 2h4c0-1 .500-1.500 1-2a6 6 0 00-3-11z"),
    question: p("M9 9a3 3 0 115 2c-1.500 1-2 1.500-2 3M12 18v.5"),
    crystal: c(12, 10, 7) + p("M7 20h10M9 17l-2 3M15 17l2 3"),
    chat: p("M4 5h16v11h-9l-5 4v-4H4z"),
    letters: p("M3 17l4-10 4 10M4.500 13.500h5M14 7v10h3a2.500 2.500 0 000-5h-3h2.500a2.500 2.500 0 000-5z"),
    puzzle: p("M5 8h4a2.500 2.500 0 115 0h4v4a2.500 2.500 0 110 5v3H5z"),
    image: box(3, 5, 18, 14, 2) + c(9, 10, 1.5) + p("M4 18l5-5 4 4 3-3 4 4"),
    link: p("M10 14a4 4 0 005.500 0l3-3a4 4 0 00-5.500-5.500l-1 1M14 10a4 4 0 00-5.500 0l-3 3A4 4 0 0011 18.500l1-1"),
    search: c(10.5, 10.5, 6.5) + p("M15.500 15.500L21 21"),
    detector: p("M6 3l5 12M4 4l4-1.500") + '<ellipse cx="13" cy="18" rx="6" ry="3"/>' + p("M19 9a4 4 0 012 4M16 11a2 2 0 011 2"),
    chart: p("M4 4v16h16M8 16v-4M12 16V8M16 16v-6"),
    ear: p("M7 9a5 5 0 0110 0c0 4-4 4-4 8a3 3 0 01-5 2M10 9a2 2 0 014 0"),
    refresh: p("M20 11a8 8 0 00-14-5L4 8M4 3v5h5M4 13a8 8 0 0014 5l2-2M20 21v-5h-5"),
    party: p("M4 20l5-12 7 7zM14 4v3M19 6l-2 2M20 12h-3"),
    play: p("M8 5l11 7-11 7z"),
    download: p("M12 3v12M7 10l5 5 5-5M4 20h16"),
    upload: p("M12 15V3M7 8l5-5 5 5M4 20h16"),
    note: box(5, 3, 14, 18, 2) + p("M8 8h8M8 12h8M8 16h5")
  };
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; });
  }
  function svg(name, label) {
    if (!Object.prototype.hasOwnProperty.call(PATHS, name)) throw new Error("icono desconocido: " + name);
    return '<svg class="ui-ic ic-' + name + '" viewBox="0 0 24 24" ' +
      (label ? 'role="img" aria-label="' + esc(label) + '"' : 'aria-hidden="true"') + '>' + PATHS[name] + '</svg>';
  }
  return { NAMES: Object.keys(PATHS), svg: svg };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Icons;
