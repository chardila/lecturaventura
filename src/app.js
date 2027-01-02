/* ============================================================
   LecturAventura – Lógica de la app
   ------------------------------------------------------------
   Architektur (bewusst rahmenfrei, ein State-Objekt):
     state        – persistenter Spielstand (localStorage)
     session      – fluechtiger Zustand der laufenden Geschichte
     render*()    – zeichnen die Screens neu (datengetrieben)
     t() / loc()  – i18n-Helfer
   Erweiterbar: neue Welten/Geschichten -> content.js,
   neue Sprache -> UI[code] + flag in SUPPORTED_LANGS.
   ============================================================ */
(function () {
  "use strict";

  /* ---------- Konstanten / Balancing ---------- */
    var WPM = { 1: 55, 2: 70, 3: 85 };      // realistische Lesegeschw. Klasse 2
  var TASK_SECONDS = 18;                    // Zeitpuffer je Aufgabe
  var JOKER_PER_SESSION = 3;
  var JOKER_SECONDS = 30;
  var WEEK_GOAL = 5;                        // Geschichten pro Woche

  /* ---------- Perfiles: tienda y estado del jugador activo ---------- */
  // `state` es una copia plana del perfil activo (Profiles.toState); save() la escribe de vuelta.
  function storage() { try { return window.localStorage; } catch (e) { return null; } }
  var loaded = Profiles.loadStore(storage());
  var store = loaded.store, saveFailed = !loaded.writable;
  var activeId = null;
  function baseState(lang) {
    return Profiles.toState({ name: "", avatar: "", lang: lang, theme: "light", readScale: "normal",
      readFont: "standard", sound: true, timers: false, stories: "all", music: true, game: Profiles.defaultGame() });
  }
  var state = baseState(Profiles.defaultUiLang(store.lastLang, navigator.language));
  var session = null;
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- DOM-Helfer ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  var app = $("#app");

  /* ---------- i18n ---------- */
  function t(key) {
    var lang = state.lang || "es";
    var v = (UI[lang] && UI[lang][key]);
    if (v == null) v = UI.es[key];
    return v;
  }
  function loc(obj) {                       // contenido multilingüe con fallback a español
    if (obj == null) return "";
    if (typeof obj === "string") return obj;
    var lang = state.lang || "es";
    return obj[lang] != null ? obj[lang] : obj.es;
  }
  // Solo los mundos con historias en el idioma elegido (CONTENT.worlds es la lista completa)
  function worlds() {
    return Library.visibleWorlds(CONTENT.worlds, state.lang || "es", state.stories);
  }
  var booksWorld = Shelf.world(BOOKS);       // fuera del sendero y de la práctica en voz alta
  function allWorlds() { return CONTENT.worlds.concat([booksWorld]); }
  function hasClock() { return state.timers !== false && !(session && (session.story.book || session.route)); }
  function fmt(str, n) { return String(str).replace("{n}", n); }

  /* ---------- Skill-Kategorie je Aufgabentyp (fuer Eltern-Report) ---------- */
  function taskCategory(type) { return ReadingLog.skillOf(type); }
  function ensureStats() {
    if (!state.stats) state.stats = {};
    var s = state.stats;
    if (s.sessions == null) s.sessions = 0;
    if (s.correct == null) s.correct = 0;
    if (s.answered == null) s.answered = 0;
    if (s.words == null) s.words = 0;
    if (s.seconds == null) s.seconds = 0;
    Profiles.migrateScoring(s);
    if (!state.history) state.history = [];
  }

  /* ---------- Guardar ---------- */
  function persistStore() {
    if (!loaded.writable) return;           // hay datos sin copiar: no sobrescribirlos
    try { storage().setItem(Profiles.SAVE_KEY, JSON.stringify(store)); saveFailed = false; }
    catch (e) { saveFailed = true; }
  }
  // Avisos para el adulto sobre los datos guardados
  function dataWarnings() {
    var out = [];
    if (loaded.damaged) out.push(t(loaded.writable ? "dataDamaged" : "dataDamagedNoCopy"));
    if (saveFailed) out.push(t("dataNotSaved"));
    return out;
  }
  function save() {
    var p = activeId && Profiles.findProfile(store, activeId);
    if (!p) return;
    Profiles.applyState(p, state);
    persistStore();
  }

  /* ---------- Theme / Lesbarkeit anwenden ---------- */
  function applyPrefs() {
    var root = document.documentElement;
    root.lang = state.lang || "es";          // para lectores de pantalla y pronunciación
    root.setAttribute("data-theme", state.theme);
    root.setAttribute("data-readfont", state.readFont);
    var scale = state.readScale === "small" ? 0.9 : state.readScale === "large" ? 1.25 : 1.05;
    root.style.setProperty("--read-scale", scale);
  }

  /* ---------- Datum / Woche ---------- */
  function todayKey() { return Calendar.dayKey(new Date()); }
  // La racha y las misiones guardadas se dejan como están: ya no se usan.
  function ensureDailyState() {
    state.week = Calendar.currentWeek(state.week, state.lastPlayed, new Date());
  }

  /* ============================================================
     SCREEN-ROUTING
     ============================================================ */
  function show(id) {
    stopPracticeListening();
    if (id !== "screen-session") stopMusic();
    var screens = document.querySelectorAll(".screen");
    for (var i = 0; i < screens.length; i++) screens[i].classList.remove("active");
    var target = document.getElementById(id);
    if (target) target.classList.add("active");
    if (id === "screen-session") updateMore();             // ya visible: oculta medía 0
    else document.documentElement.classList.remove("in-lesson");
    document.documentElement.classList.toggle("on-home", id === "screen-home");
    // Las paradas y las historias quedan bajo el dedo: un segundo toque no debe abrir nada.
    if (id === "screen-home" || id === "screen-world" || id === "screen-profiles") ignoreTapsUntil = Math.max(ignoreTapsUntil || 0, Date.now() + 400);
    window.scrollTo(0, 0);
  }

  /* ---------- HUD ---------- */
  function hudHtml() {
    return '<div class="hud">' +
      '<button class="mascot-btn" data-act="poke" aria-label="' + t("pokeMascot") + '">' + Mascots.html(state.mascot, "neutral") + '</button>' +
      '<div class="who">' + (state.name ? esc(state.name) : t("hello")) + '</div>' +
      '<button class="icon-btn" data-act="switch" aria-label="' + t("switchPlayer") + '">' + Icons.svg("users") + '</button>' +
      '</div>';
  }

  /* ---------- Mascota ---------- */
  var pokes = 0, pokeTimer = null;
  function setFace(node, face) {
    node.setAttribute("data-face", face);
    node.style.backgroundPosition = Mascots.position(face);
    node.classList.remove("pop");
    void node.offsetWidth;                                   // reinicia el salto
    if (face !== "neutral") node.classList.add("pop");
  }
  function pokeMascot(btn) {
    var node = btn.querySelector(".mascot");
    if (!node) return;
    clearTimeout(pokeTimer);
    setFace(node, Mascots.face("poke", pokes++));
    pokeTimer = setTimeout(function () { setFace(node, "neutral"); }, 1200);
  }
  // Último paso al escribir un aviso: lo que ya hay pasa a un bloque y la mascota va delante.
  function react(fb, event) {
    var n = 0;
    if (event === "correct") { n = session.cheers || 0; session.cheers = n + 1; }
    var text = document.createElement("div");
    while (fb.firstChild) text.appendChild(fb.firstChild);
    fb.appendChild(text);
    fb.insertAdjacentHTML("afterbegin", Mascots.html(state.mascot, Mascots.face(event, n)));
    fb.firstChild.classList.add("pop");
    fb.classList.add("with-mascot");
  }
  function renderMascots() {
    var html = '<div class="center-col" style="text-align:center">' +
      '<div class="btn-row"><button class="btn ghost" data-act="mascots-back">' + Icons.svg("back") + ' ' + t("back") + '</button></div>' +
      '<h1 class="plate">' + t("pickMascot") + '</h1><div class="mascot-grid">';
    Mascots.LIST.forEach(function (m) {
      var name = m[state.lang] || m.es;
      html += '<button class="card mascot-card" data-mascot-id="' + m.id + '" aria-pressed="' + (m.id === state.mascot) + '" aria-label="' + name + '">' +
        Mascots.html(m.id, "delighted") + '<span aria-hidden="true">' + name + '</span></button>';
    });
    $("#screen-mascots").innerHTML = html + '</div></div>';
  }
  function keepMascot(id) {                                   // elegir o volver: no se pregunta más
    if (id) state.mascot = Mascots.normalize(id);
    state.mascotChosen = true;
    save();
    renderHome(); show("screen-home");
  }

  /* ============================================================
     1) ¿QUIÉN JUEGA? (selección de perfil)
     ============================================================ */
  function renderProfiles() {
    var html = '<div class="center-col" style="padding-top:5vh;text-align:center">' +
      '<div class="plate" style="font-size:3.4rem">' + Icons.svg("book") + '</div><br><h1 class="plate">' + t("whoPlays") + '</h1>';
    if (!store.profiles.length) html += '<p class="muted plate">' + t("noProfiles") + '</p>';
    else {
      html += '<div class="grid cards profile-grid">';
      store.profiles.forEach(function (p) {
        html += '<button class="card profile-tile" data-profile="' + esc(p.id) + '">' +
          Mascots.html(p.mascot, "neutral") + '<h3>' + esc(p.name) + '</h3></button>';
      });
      html += '</div>';
    }
    if (dataWarnings().length) html += '<p class="data-warning" role="alert">' + Icons.svg("warning") + ' ' + t("dataAskAdult") + '</p>';
    html += '<div class="spacer"></div><button class="btn ghost" data-act="parents">' + Icons.svg("lock") + ' ' + t("parentZone") + '</button>' +
      '<div><p class="muted plate" style="font-size:.85rem;margin-top:14px">' + t("storageNote") + '</p></div></div>';
    $("#screen-profiles").innerHTML = html;
  }
  function enterProfile(id) {
    var p = Profiles.findProfile(store, id);
    if (!p) return;
    activeId = id;
    state = Profiles.toState(p);
    ensureStats(); ensurePractice();
    store.lastLang = state.lang;
    save(); applyPrefs();
    if (state.mascotChosen) { renderHome(); show("screen-home"); return; }
    renderMascots(); show("screen-mascots");
    ignoreTapsUntil = Date.now() + 400;                    // el segundo toque no elige mascota
  }
  function leaveProfile() {
    stopTimer(); stopPracticeListening(); closeSheet();
    save();
    session = null; activeId = null;
    state = baseState(Profiles.defaultUiLang(store.lastLang, navigator.language));
    applyPrefs(); renderProfiles(); show("screen-profiles");
  }

  /* ============================================================
     2) HOME / ABENTEUERKARTE
     ============================================================ */
  // Paradas en orden: punto (% del mapa), acostada (x, y) y parada (px, py).
  var STOPS = [
    { x: 14, y: 82, px: 16, py: 85.5 },
    { x: 42, y: 68, px: 50, py: 73 },
    { x: 17, y: 47, px: 18, py: 53 },
    { x: 46, y: 29, px: 47, py: 33 },
    { x: 77, y: 14, px: 80, py: 13 }
  ];
  var CABINS = [
    { x: 82, y: 52, px: 83, py: 50 },
    { x: 82, y: 79, px: 83, py: 75 }
  ];
  var CABINS_ALONE = [
    { x: 30, y: 50, px: 27, py: 50 },
    { x: 70, y: 50, px: 73, py: 50 }
  ];
  function at(p) { return "--x:" + p.x + ";--y:" + p.y + ";--px:" + p.px + ";--py:" + p.py; }
  function trailSvg(cls, pts) {
    var d = "M" + pts[0][0] + " " + pts[0][1];
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], my = (a[1] + b[1]) / 2;
      d += " C " + a[0] + " " + my + ", " + b[0] + " " + my + ", " + b[0] + " " + b[1];
    }
    return '<svg class="trail ' + cls + '" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
      ["trail-edge", "trail-road", "trail-steps"].map(function (c) {
        return '<path class="' + c + '" d="' + d + '" vector-effect="non-scaling-stroke"/>';
      }).join("") + '</svg>';
  }
  function stopLabel(it) {
    var status = it.state === "locked" ? fmt(t("stopLocked"), it.world.unlockStories)
      : fmt(t(it.state === "done" ? "stopDone" : "stopOpen"), ofText(it.done, it.total));
    return esc(loc(it.world.name) + ": " + status);
  }
  function stopInfo(it) {
    if (it.state === "locked") return Icons.svg("lock") + " " + fmt(t("stopNeed"), it.world.unlockStories);
    return (it.state === "done" ? Icons.svg("check") + " " : "") + it.done + "/" + it.total;
  }
  function placeHtml(kind, it, p, v) {
    var next = v.next;
    var pet = it.world.id === v.at ? '<span class="map-mascot">' + Mascots.html(state.mascot, "neutral") + '</span>' : "";
    var cls = kind + " is-" + it.state + (it.world.id === next ? " is-next" : "");
    var open = '<button class="' + cls + '" style="' + at(p) + '" ' +
      (it.state === "locked" ? 'data-locked="' + it.world.unlockStories + '"' : 'data-world="' + it.world.id + '"') +
      ' aria-label="' + stopLabel(it) + '">';
    var tag = loc(it.world.name) + '<small>' + stopInfo(it) + '</small>';
    if (kind === "stop")
      return open + pet + '<span class="disc"><span class="emoji">' + it.world.emoji + '</span></span><span class="tag">' + tag + '</span></button>';
    return open + pet + '<svg class="roof" viewBox="0 0 170 50" aria-hidden="true" focusable="false"><path d="M4 48 85 4l81 44z"/></svg>' +
      '<span class="house"><span class="emoji">' + it.world.emoji + '</span>' + tag + '</span></button>';
  }
  function homeMapHtml(v) {
    var alone = !v.stops.length, cabins = alone ? CABINS_ALONE : CABINS, html = "";
    function spots(items, list) { return items.map(function (it, i) { return list[Math.min(i, list.length - 1)]; }); }
    var sp = spots(v.stops, STOPS), cp = spots(v.cabins, cabins);
    if (sp.length > 1) html += trailSvg("trail-land", sp.map(function (p) { return [p.x, p.y]; })) +
      trailSvg("trail-port", sp.map(function (p) { return [p.px, p.py]; }));
    v.stops.forEach(function (it, i) { html += placeHtml("stop", it, sp[i], v); });
    v.cabins.forEach(function (it, i) { html += placeHtml("cabin", it, cp[i], v); });
    return '<div class="home-map' + (alone ? " no-trail" : "") + '">' + html + '</div>';
  }
  function routeLabel() {
    var r = todayRoute();
    return r && !Route.next(r) ? Icons.svg("check") + " " + t("todayReading") + " \u00b7 " + t("todayDone") : Icons.svg("book") + " " + t("todayReading");
  }
  function homePanelHtml(v) {
    var next = v.next && findWorld(v.next);
    var wk = Math.min(state.week.count, WEEK_GOAL);
    return '<div class="home-panel">' +
      '<div class="home-head"><button class="mascot-btn" data-act="poke" aria-label="' + t("pokeMascot") + '">' + Mascots.html(state.mascot, "neutral") + '</button>' +
        '<div class="who">' + (state.name ? fmt(t("greet"), esc(state.name)) : t("hello")) + '</div>' +
        '<button class="icon-btn" data-act="switch" aria-label="' + t("switchPlayer") + '">' + Icons.svg("users") + '</button></div>' +
      '<section class="home-missions"><div class="mission"><span class="big-ic">' + Icons.svg("calendar") + '</span><div style="flex:1">' +
        '<strong>' + t("weekGoal") + '</strong> <span class="muted">' + wk + '/' + WEEK_GOAL + '</span>' +
        '<div class="bar"><span style="width:' + (wk / WEEK_GOAL * 100) + '%"></span></div></div></div></section>' +
      '<div class="follow"><button class="btn primary big" data-act="route">' + routeLabel() + '</button>' +
        (next ? '<button class="btn ghost" data-world="' + next.id + '">' + fmt(t("follow"), loc(next.name)) + '</button>' : '') + '</div>' +
      '<div class="home-actions">' +
        '<button class="btn ghost" data-act="discover">' + Icons.svg("compass") + ' ' + t("discover") + '</button>' +
        '<button class="btn ghost" data-act="books">' + Icons.svg("book") + ' ' + t("books") + '</button>' +
        '<button class="btn ghost" data-act="collection">' + Icons.svg("album") + ' ' + t("collection") + '</button>' +
        (state.lang === "es" ? '<button class="btn ghost" data-act="practice">' + Icons.svg("voice") + ' ' + t("practiceTitle") + '</button>' : '') +
        (activeLessons().length ? '<button class="btn ghost" data-act="lessons">' + Icons.svg("letters") + ' ' + t("sounds") + '</button>' : '') +
        '<button class="btn ghost" data-act="mascots">' + Icons.svg("paw") + ' ' + t("changeMascot") + '</button>' +
      '</div></div>';
  }
  function renderHome() {
    ensureDailyState();
    var v = Trail.view(worlds(), worldOpen, state.finished);
    $("#screen-home").innerHTML = '<div class="home">' + homeMapHtml(v) + homePanelHtml(v) + '</div>';
  }
  /* ============================================================
     3) GESCHICHTEN-AUSWAHL
     ============================================================ */
  function renderWorld(worldId) {
    var world = findWorld(worldId);
    var w = $("#screen-world");
    var html = hudHtml() +
      '<div class="btn-row"><button class="btn ghost" data-act="home">\u2190 ' + t("map") + '</button></div><div class="spacer"></div>' +
      '<section><h1 class="plate">' + world.emoji + ' ' + loc(world.name) + '</h1>' +
      '<div><p class="muted plate">' + t("chooseStory") + '</p></div><div class="grid cards">';
    world.stories.forEach(function (story, idx) {
      var mins = estimateStoryMinutes(story);
      var fin = state.finished[story.id];
      var open = Library.isStoryOpen(world, idx, state.finished);
      html += '<button class="card' + (open ? "" : " locked") + '" ' +
        (open ? 'data-story="' + story.id + '"' : 'data-locked-story="1"') + '>' +
        (open ? "" : '<span class="lock">' + Icons.svg("lock") + '</span>') +
        '<span class="emoji">' + world.emoji + '</span>' +
        '<h3>' + loc(story.title) + (fin ? ' ' + Icons.svg("check", t("doneMark")) : '') + '</h3>' +
        '<p class="meta">' + loc(story.intro) + '</p>' +
        '<p class="meta">' + Icons.svg("stopwatch") + ' ' + t("readTime") + ': ~' + mins + ' ' + t("minutes") +
        ' \u00b7 ' + difficultyDots(story.level) + '</p></button>';
    });
    html += '</div></section>';
    w.innerHTML = html;
  }
  function difficultyDots(lvl) { var s=""; for (var i=1;i<=3;i++) s += i<=lvl ? "\u25cf" : "\u25cb"; return s; }

  /* ---------- Lesezeit realistisch schaetzen ---------- */
  function countWords(str) { return (str.trim().match(/\S+/g) || []).length; }
  function sectionSeconds(section, level, wpm) {
    var words = countWords(loc(section.text));
    var read = words / (wpm || WPM[level]) * 60;
    var tasks = (section.tasks ? section.tasks.length : 0) * TASK_SECONDS;
    return Math.max(25, Math.round(read + tasks));
  }
  function estimateStoryMinutes(story) {
    var total = 0;
    story.sections.forEach(function (s) { total += sectionSeconds(s, story.level, story.wpm); });
    return Math.max(1, Math.round(total / 60));
  }

  /* (Modus-Wahl entfernt: Geschichten starten direkt in einem einzigen Standard-Modus.) */

  /* ============================================================
     5) SESSION (Lesen + Aufgaben)
     ============================================================ */
  /* ---- Registro de lectura (docs/09): app.js solo marca apoyos; reading-log.js decide qué se guarda ---- */
  function openLog(storyId, mode, id) {
    return ReadingLog.open(state, { id: id, story: storyId, lang: state.lang || "es", mode: mode,
      day: todayKey(), asr: Recognizer.isSupported() });
  }
  function recordUnit(unit) { if (ReadingLog.record(state, session.logId, unit)) save(); }
  function questionUnit(task, ok) {
    return ReadingLog.questionUnit(session.track, { sec: session.si, i: session.ti, type: task.type,
      text: loc(task.q), ok: ok, easy: session.sectionEasy });
  }
  document.addEventListener("toggle", function (e) {          // «toggle» no burbujea: en captura
    var d = e.target;
    // Con el texto a la vista, la mascota se oculta (también tras responder).
    var card = d && d.dataset && d.dataset.sup === "text" && d.closest(".lesson");
    if (card) card.classList.toggle("peeking", d.open);
    updateMore();
    if (!session || !d || !d.open || !d.dataset || !d.dataset.sup) return;
    if (session.taskClosed) return;              // ya respondida: no es apoyo de la siguiente
    ReadingLog.mark(session.track, d.dataset.sup);
    keepPractice();                              // cerrar la app no debe borrar el apoyo
  }, true);

  function startSession(storyId, mode, routed) {
    var info = findStory(storyId);
    if (info && !Library.isStoryOpen(info.world, info.world.stories.indexOf(info.story), state.finished)) {
      toast(t("seriesLocked"), "lock"); return;
    }
    if (info && info.story.book && !openBooks()[storyId]) { toast(t("bookLocked"), "lock"); return; }
    var totalSecs = 0;
    info.story.sections.forEach(function (s) { totalSecs += sectionSeconds(s, info.story.level, info.story.wpm); });
    totalSecs = Math.round(totalSecs * 1.15);   // ein einziger, kindgerechter Standard-Modus

    session = {
      world: info.world, story: info.story, mode: mode,
      si: 0, phase: "read",        // phase: read -> tasks
      ti: 0,                        // aktuelle Aufgabe
      timeLeft: totalSecs, jokers: JOKER_PER_SESSION,
      correct: 0, answered: 0, words: 0,
      easyText: false,              // texto fácil: solo si se pide
      elapsed: 0,                   // verbrachte Sekunden (fuer Eltern-Report)
      timer: null,
      sn: 0, sentDone: 0, helped: [], phrases: {}, firstMiss: null, route: false, pass: "read", from: null, spent: 0
    };
    var saved = routed && state.route && state.route.resume;
    var resume = saved && saved.storyId === storyId && saved.si < info.story.sections.length ? saved : null;
    if (resume) restore(resume);
    session.logId = openLog(storyId, "read", resume && resume.logId);
    session.track = ReadingLog.newTrack();
    session.sectionEasy = false;
    session.startedAt = Date.now();
    if (info.story.book) ignoreTapsUntil = Date.now() + 400;    // «Siguiente» queda bajo el dedo
    var answering = joinRoute(routed, resume);
    show("screen-session");
    if (answering) renderTask();
    else if (resume) { if (session.phase === "tasks") { session.ti = session.resumeTi; renderTask(); } else renderSection(); }
    else showKeywords(function () {
      if (hasClock()) startTimer();
      renderSection();
    });
  }

  /* ---------- Palabras clave antes de leer ---------- */
  // Muestra las palabras de la historia, si tiene, y después sigue; si no, sigue ya.
  function showKeywords(begin) {
    var list = Keywords.forStory(session.story, state.lang || "es");
    if (!list.length) { begin(); return; }
    preloadVoice();
    session.keys = list;
    session.begin = begin;
    var cards = list.map(function (k, i) {
      return '<div class="key-card"><div class="practice-big">' + esc(Practice.syllabify(k.word).join(" · ")) + '</div>' +
        '<button class="btn ghost" data-act="keys-hear" data-i="' + i + '">' + Icons.svg("speaker") + ' ' + t("keysHear") + '</button>' +
        (k.example ? '<p class="key-example">' + esc(k.example) + '</p>' : '') + '</div>';
    }).join("");
    paintSession('<div class="sec-head"><button class="icon-btn" data-act="quit" aria-label="' + t("close") + '">' + Icons.svg("close") + '</button></div>' +
      '<div class="read-card" style="text-align:center"><p class="eyebrow">' + session.world.emoji + ' ' + loc(session.story.title) + '</p>' +
      '<h2>' + t("keysTitle") + '</h2><div class="key-grid">' + cards + '</div>' +
      '<div class="practice-actions"><button class="btn primary big" data-act="keys-start">' + t("keysStart") + ' →</button></div></div>', false);
    ignoreTapsUntil = Date.now() + 400;
  }
  function startFromKeywords() {
    if (!session || !session.begin) return;
    var begin = session.begin;
    session.begin = null; session.keys = null;
    stopSpeech();
    if (ReadingLog.markPre(state, session.logId)) save();
    session.startedAt = Date.now();               // el tiempo cuenta desde que se empieza a leer
    ignoreTapsUntil = Date.now() + 400;
    begin();
  }

  function timerHtml() {                    // en la práctica en voz alta no hay cronómetro visible
    return session && (session.mode === "practice" || !hasClock()) ? "" :
      '<div class="timer" id="timer"><span>' + Icons.svg("stopwatch") + '</span><span class="ring">0:00</span></div>';
  }

  function startTimer() {
    stopTimer();
    session.timer = setInterval(function () {
      session.timeLeft--;
      session.elapsed++;
      updateTimer();
      if (session.timeLeft === 20) toast(t("timeUp"));
      if (session.timeLeft <= 0) { session.timeLeft = 0; updateTimer(); }
    }, 1000);
  }
  function stopTimer() { if (session && session.timer) { clearInterval(session.timer); session.timer = null; } }
  function updateTimer() {
    var elx = $("#timer"); if (!elx) return;
    var m = Math.floor(session.timeLeft / 60), s = session.timeLeft % 60;
    elx.querySelector(".ring").textContent = m + ":" + (s < 10 ? "0" : "") + s;
    elx.classList.toggle("low", session.timeLeft <= 30);
  }

  // La dificultad no cambia sola: el texto fácil y la pista se piden.
  function useEasy(sec) { return !!(sec && sec.easy && session.easyText); }
  function sectionDisplayText(sec) { return useEasy(sec) ? loc(sec.easy) : loc(sec.text); }

  /* ---------- Lección: cabecera, texto que se desplaza y pie ---------- */
  // Único que escribe la pantalla de sesión: la disposición de lección no debe alcanzar a la práctica.
  function paintSession(html, isLesson) {
    var screen = $("#screen-session");
    document.documentElement.classList.toggle("in-lesson", isLesson);
    screen.innerHTML = html;
    if (routeBar) (screen.querySelector(".lesson-body") || screen).insertAdjacentHTML("afterbegin", stepsHtml());
    updateMore();
  }
  function lessonHtml(progress, body, note, actions) {
    return '<div class="lesson"><div class="lesson-head sec-head">' +
      '<button class="icon-btn" data-act="quit" aria-label="' + t("close") + '">' + Icons.svg("close") + '</button>' +
      '<div class="bar" title="' + t("progress") + '"><span style="width:' + progress + '%"></span></div>' +
      timerHtml() + '</div>' +
      '<div class="lesson-body read-card"><div class="lesson-scroll">' + body + '</div></div>' +
      '<div class="lesson-foot"><div class="lesson-note">' + note + '</div>' +
      '<div class="lesson-actions">' + actions + '</div></div></div>';
  }
  function paintQuestion(progress, body) {
    paintSession(lessonHtml(progress, body, '<div class="feedback" id="fb" role="status"></div>',
      '<button class="btn primary hidden" id="nextBtn">' + t("next") + ' \u2192</button>'), true);
    updateTimer();
  }
  // Difuminado abajo mientras quede texto por ver.
  function updateMore() {
    var sc = $(".lesson-scroll");
    if (sc) sc.parentNode.classList.toggle("more", sc.scrollHeight - sc.clientHeight - sc.scrollTop > 4);
  }
  // Desplaza solo el recuadro (scrollIntoView movería la página).
  function revealOption(btn) {
    var sc = $(".lesson-scroll");
    if (!sc || !btn) return;
    var r = btn.getBoundingClientRect(), v = sc.getBoundingClientRect();
    if (r.bottom > v.bottom) sc.scrollTop += r.bottom - v.bottom + 12;
    else if (r.top < v.top) sc.scrollTop -= v.top - r.top + 12;
  }
  // Al aparecer, «Siguiente» puede quedar bajo el dedo que acaba de responder.
  function showNext() {
    var nb = $("#nextBtn"); nb.classList.remove("hidden");
    nb.onclick = nextTask;
    ignoreTapsUntil = Date.now() + 400;
  }
  function nextTask() {
    if (Date.now() < ignoreTapsUntil) return;              // onclick propio: la escucha general no lo frena
    ignoreTapsUntil = Date.now() + 400;                    // el segundo toque no salta la pantalla siguiente
    session.ti++; renderTask();
  }

  function renderSection() {
    if (session.story.book) { renderPage(); return; }
    var sec = session.story.sections[session.si];
    var total = session.story.sections.length;
    if (useEasy(sec)) ReadingLog.mark(session.track, "easy");
    var jokerLabel = session.jokers > 0 ? fmt(t("jokerLeft"), session.jokers) : "";

    // Lese-Karte mit anklickbaren Vokabeln
    var body = '<p class="eyebrow">' + loc(session.story.title) + ' \u00b7 ' + (session.si + 1) + '/' + total + '</p>' +
      (useEasy(sec) ? '<div class="btn-row" style="margin-bottom:8px"><span class="chip">' + Icons.svg("feather") + ' ' + t("easyOn") + '</span></div>' : '') +
      '<div class="story-text">' + Tasks.markVocab(sectionDisplayText(sec), sec.tasks, loc) + '</div>';

    // Aktionsleiste: Vorlesen (nur Helfer-Modus dauerhaft sichtbar), Zeitjoker, Weiter
    var actions = '<button class="btn ghost" data-act="speak">' + Icons.svg("speaker") + ' ' + t("readAloud") + '</button>';
    if (sec.easy)
      actions += '<button class="btn ghost" data-act="toggleEasy">' + Icons.svg("feather") + ' ' + (useEasy(sec) ? t("normalText") : t("easierText")) + '</button>';
    if (state.timers !== false)
      actions += '<button class="btn ghost" data-act="joker">' + Icons.svg("hourglass") + ' ' + t("timeJoker") +
        (jokerLabel ? ' (' + jokerLabel + ')' : '') + '</button>';
    actions += '<button class="btn primary" data-act="toTasks">' + t("next") + ' \u2192</button>';

    paintSession(lessonHtml((session.si / total) * 100, body, "", actions), true);
    updateTimer();
  }

  /* ---------- Aufgaben rendern (Multiple Choice 4–6) ---------- */
  function taskViewFor(task) {
    var key = session.si + ":" + session.ti + ":" + (state.lang || "es");
    if (!session.taskView || session.taskView.key !== key) {
      var sh = Tasks.shuffleOptions(loc(task.options), task.answer);
      session.taskView = { key: key, options: sh.options, answer: sh.answer };
    }
    return session.taskView;
  }

  // El texto de la sección, a mano durante la pregunta. En ortografía no: daría la respuesta.
  function textPeekHtml(sec, task) {
    if (taskCategory(task.type) === "spelling") return "";
    var text = session.story.book
      ? session.story.sections.map(function (s) { return '<p>' + loc(s.text) + '</p>'; }).join("")
      : Tasks.markVocab(sectionDisplayText(sec), sec.tasks, loc);
    return '<details class="text-peek" data-sup="text"><summary>' + Icons.svg("book") + ' ' + t("backToText") + '</summary>' +
      '<div class="story-text">' + text + '</div></details>';
  }

  function askButtonHtml(task) {
    return Tasks.audible(task.type) ? '<button class="btn ghost ask-hear" data-act="ask-hear" aria-pressed="false">' +
      Icons.svg("speaker") + ' ' + t("keysHear") + '</button>' : "";
  }
  // La pregunta y sus opciones, en el orden en que se ven. Cuenta como ayuda si aún no se respondió.
  function askHear() {
    if (askOn) { stopSpeech(); return; }
    var items = [$("#screen-session .lesson h2")].concat([].slice.call(document.querySelectorAll("#screen-session .mc")));
    if (!items[0]) return;
    cancelListening();
    if (!session.taskClosed) { ReadingLog.mark(session.track, "ask"); keepPractice(); }
    (function next(i) {
      if (i >= items.length) { clearAsk(); return; }
      var label = items[i].querySelector("span:last-child") || items[i];
      speak(Voice.speakable(label.textContent), function () { next(i + 1); });
      askOn = true;                                // speak() empieza deteniendo lo anterior
      items[i].classList.add("reading");
      $('#screen-session [data-act="ask-hear"]').setAttribute("aria-pressed", "true");
      if (i) revealOption(items[i]);
    })(0);
  }

  function renderTask() {
    stopSpeech();
    session.taskClosed = false;
    var sec = session.story.sections[session.si];
    var tasks = sec.tasks || [];
    // En la ruta se lee todo antes de responder; adivinar y el detector se quedan en la lectura.
    while (session.route && session.ti < tasks.length && Route.inline(tasks[session.ti]) !== (session.pass === "read")) session.ti++;
    if (session.ti >= tasks.length) { nextSection(); return; }
    stopMusic();                                  // las preguntas van sin música
    var task = tasks[session.ti];
    if (task.type === "detector") { renderDetector(task, tasks); return; }
    var total = session.story.sections.length;

    var intro = task.type === "predict" ? ('<p class="muted">' + t("predictIntro") + '</p>') : "";

    var body = '<p class="eyebrow">' + taskBadge(task.type) + '</p>' +
      textPeekHtml(sec, task) + intro + '<h2>' + loc(task.q) + '</h2>' + askButtonHtml(task);
    if (task.hint) body += '<details class="text-peek" data-sup="hint"><summary>' + Icons.svg("bulb") + ' ' + t("hint") + '</summary><p class="muted">' + loc(task.hint) + '</p></details>';

    var view = taskViewFor(task);
    var opts = view.options;
    var two = opts.every(function (o) { return String(o).length <= 14; }) && opts.length >= 4;
    body += '<div class="mc-list' + (two ? " two" : "") + '">';
    var keys = "ABCDEF";
    opts.forEach(function (o, i) {
      body += '<button class="mc" data-opt="' + i + '"><span class="key">' + keys[i] + '</span><span>' + o + '</span></button>';
    });
    body += '</div>';
    paintQuestion((session.si + (session.ti + 1) / (tasks.length + 1)) / total * 100, body);
    var miss = missedFirst();                     // al retomar tras un primer fallo
    if (miss) showFirstMiss(task, opts.map(String).indexOf(miss.choice));
  }

  function taskBadge(type) {
    var map = {
      quiz: Icons.svg("question") + " " + (state.lang==="en"?"Understand":"Comprender"),
      predict: Icons.svg("crystal") + " " + (state.lang==="en"?"Predict":"Adivinar"),
      vocab: Icons.svg("chat") + " " + (state.lang==="en"?"Word":"Vocabulario"),
      missing: Icons.svg("letters") + " " + (state.lang==="en"?"Missing letter":"Letra que falta"),
      syllable: Icons.svg("puzzle") + " " + (state.lang==="en"?"Syllables":"Sílabas"),
      wordimage: Icons.svg("image") + " " + (state.lang==="en"?"Word & picture":"Palabra e imagen"),
      sentence: Icons.svg("link") + " " + (state.lang==="en"?"Sentence":"Ordenar"),
      spellfix: Icons.svg("search") + " " + (state.lang==="en"?"Find mistake":"Encuentra el error"),
      retell: Icons.svg("voice") + " " + (state.lang==="en"?"Retell":"Cuéntalo"),
      detector: Icons.svg("detector") + " " + (state.lang==="en"?"Metal detector":"Detector de metales")
    };
    return map[type] || Icons.svg("question");
  }

  /* ---------- Metalldetektor-Suche (Touch, mit Signal-Feedback) ---------- */
  // Exploratives Mini-Game: je naeher an der Fundstelle, desto lauter das Piepen.
  // Bewusst NICHT in die Trefferquote gerechnet – es ist ein Entdecker-Moment.
  function renderDetector(task, tasks) {
    var total = session.story.sections.length;
    var body = '<p class="eyebrow">' + taskBadge("detector") + '</p>' +
      textPeekHtml(session.story.sections[session.si], task) + '<h2>' + loc(task.q) + '</h2>' + askButtonHtml(task) + '<p class="muted">' + t("detectorSweep") + '</p>';
    var opts = loc(task.options);
    body += '<div class="mc-list detector">';
    opts.forEach(function (o, i) {
      body += '<button class="mc" data-spot="' + i + '"><span>' + o + '</span></button>';
    });
    body += '</div>';
    paintQuestion((session.si + (session.ti + 1) / (tasks.length + 1)) / total * 100, body);
  }
  function detectorTap(i) {
    stopSpeech();
    var sec = session.story.sections[session.si];
    var task = sec.tasks[session.ti];
    var btns = document.querySelectorAll(".mc[data-spot]");
    var dist = Math.abs(i - task.answer);
    var fb = $("#fb");
    var btn = btns[i];
    recordUnit(questionUnit(task, dist === 0));      // cuenta el primer toque
    if (dist === 0) {
      for (var k = 0; k < btns.length; k++) btns[k].disabled = true;
      btn.classList.remove("warm", "hot"); btn.classList.add("correct");
      btn.insertAdjacentHTML("afterbegin", Icons.svg("check", t("markRight")));
      fb.className = "feedback ok show";
      fb.innerHTML = t("sigFound") + (task.fact ? '<br><span class="muted">' + Icons.svg("compass") + ' ' + t("didYouKnow") + ' ' + loc(task.fact) + '</span>' : '');
      react(fb, "found");
      ding(true);
      showNext();
      session.track = ReadingLog.newTrack();
      session.taskClosed = true; keepPractice();
    } else {
      btn.classList.remove("warm", "hot");
      btn.classList.add(dist === 1 ? "hot" : "warm");
      fb.className = "feedback show";
      fb.textContent = dist === 1 ? t("sigHot") : dist === 2 ? t("sigWarm") : t("sigCold");
      beep(1 / (dist + 1));
    }
    updateMore();
  }
  function beep(strength) {
    if (!state.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.connect(g); g.connect(audioCtx.destination);
      o.type = "square";
      o.frequency.value = 240 + strength * 520;
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.08 + strength * 0.1, audioCtx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.18);
      o.start(); o.stop(audioCtx.currentTime + 0.2);
    } catch (e) {}
  }

  /* ---------- Antwort auswerten ---------- */
  // La marca no depende del color: ✓ o ✕ en lugar de la letra. La conjetura solo queda resaltada.
  function markOption(btn, mark) {
    var key = btn.querySelector(".key");
    if (mark === "chosen") {
      btn.classList.add("chosen");
      btn.insertAdjacentHTML("beforeend", '<span class="sr-only">' + t("markChosen") + '</span>');
      return;
    }
    btn.classList.add(mark === "ok" ? "correct" : "wrong");
    key.innerHTML = mark === "ok" ? Icons.svg("check", t("markRight")) : Icons.svg("close", t("markWrong"));
  }
  // El primer fallo de la pregunta en curso, si lo hubo.
  function missedFirst() {
    var m = session.firstMiss;
    return m && m.si === session.si && m.ti === session.ti ? m : null;
  }
  // Primer fallo: se marca solo esa opción y se da una pista; las demás siguen activas.
  function showFirstMiss(task, index) {
    var btn = document.querySelectorAll(".mc")[index];
    if (btn) { btn.disabled = true; markOption(btn, "no"); }
    var help = "";
    if (task.hint) help = "<br>" + Icons.svg("bulb") + " " + loc(task.hint);
    else if (taskCategory(task.type) !== "spelling")      // en ortografía el texto daría la respuesta
      help = '<br><button class="btn ghost" data-act="peek-text">' + Icons.svg("book") + " " + t("backToText") + '</button>';
    var fb = $("#fb");
    fb.className = "feedback no show";
    fb.innerHTML = t("wrong") + help;
    react(fb, "wrong");
    updateMore();
  }
  function peekText() {
    var peek = $('#screen-session .text-peek[data-sup="text"]'), sc = $(".lesson-scroll");
    if (!peek) return;
    peek.open = true;
    if (sc) sc.scrollTop = 0;
  }
  function answer(optIndex) {
    stopSpeech();
    var sec = session.story.sections[session.si];
    var task = sec.tasks[session.ti];
    var view = taskViewFor(task);
    var buttons = document.querySelectorAll(".mc");
    var second = missedFirst();

    // "predict" hat answer:-1 => jede Antwort ist gültig (Vermutung zählt immer)
    var isOpen = view.answer < 0;
    var correct = isOpen || optIndex === view.answer;
    if (!isOpen && !second) {             // los recuentos salen del primer intento
      var tally = state.stats.byType[taskCategory(task.type)];
      session.answered++; state.stats.answered++; tally.n++;
      if (correct) { session.correct++; state.stats.correct++; tally.c++; }
    }
    if (!correct && !second) {
      session.firstMiss = { si: session.si, ti: session.ti, choice: String(view.options[optIndex]) };
      recordUnit(questionUnit(task, false));
      session.track = ReadingLog.newTrack();
      showFirstMiss(task, optIndex);
      ding(false);
      keepPractice(); save();
      return;
    }
    for (var i = 0; i < buttons.length; i++) buttons[i].disabled = true;

    var fb = $("#fb");
    Tasks.optionMarks(buttons.length, optIndex, view.answer).forEach(function (mark, i) {
      if (mark) markOption(buttons[i], mark);
    });
    if (correct) {
      var praise = isOpen ? t("yourGuess") : t("correct")[Math.floor(Math.random()*t("correct").length)];
      fb.className = "feedback ok show"; fb.textContent = praise;
      ding(true);
    } else {
      fb.className = "feedback no show";
      fb.innerHTML = t("wrong") + (task.hint ? "<br>" + Icons.svg("bulb") + " " + loc(task.hint) : "") + "<br>" + t("showAnswer");
      ding(false);
    }
    // La definición aparece solo después de responder
    if (task.type === "vocab")
      fb.innerHTML += '<br><span class="muted">' + Icons.svg("chat") + ' ' + loc(task.word) + ': ' + view.options[view.answer] + '</span>';
    // Sachwissen-Einschub
    if (task.fact) fb.innerHTML += '<br><span class="muted">' + Icons.svg("compass") + ' ' + t("didYouKnow") + " " + loc(task.fact) + '</span>';

    react(fb, correct ? "correct" : "wrong");           // después de todo lo que escribe en el aviso
    showNext();
    if (!correct) revealOption(buttons[view.answer]);
    updateMore();
    if (!second) recordUnit(questionUnit(task, isOpen ? undefined : correct));
    else if (ReadingLog.second(state, session.logId, { sec: session.si, i: session.ti, ok: correct })) save();
    session.firstMiss = null;
    session.track = ReadingLog.newTrack();
    session.taskClosed = true; keepPractice();
  }

  function nextSection() {
    var answering = session.route && session.pass === "answer";
    if (!answering && session.mode !== "practice" && !session.story.book) session.words += countWords(loc(session.story.sections[session.si].text));
    session.si++;
    if (session.si >= session.story.sections.length) { if (session.route && !answering) readDone(); else finishSession(); return; }
    session.ti = 0;
    if (answering) { renderTask(); return; }
    session.phase = "read";
    if (session.mode === "practice") { session.sn = 0; loadSents(); renderPracticeSentence(); }
    else renderSection();
    if (session.route) keepPractice();
  }

  /* ---------- Session-Abschluss ---------- */
  function finishSession() {
    stopTimer();
    if (session.mode === "practice") session.elapsed = Math.round(session.readMs / 1000);
    else if (!hasClock()) session.elapsed = Math.round((session.spent || 0) + (Date.now() - session.startedAt) / 1000);
    // Spielstand aktualisieren
    // Antes de marcar nada: qué se abre y si la insignia es nueva.
    var book = session.story.book;
    if (book) session.words = storyWordCount(session.story);    // una vez, aunque se haya vuelto atrás
    var opened = Library.openedBy(allWorlds(), state.finished, session.story.id, state.stars);
    var newBadge = !book && !state.badges[session.world.id];
    var wasFinished = !!state.finished[session.story.id];
    state.finished[session.story.id] = true;
    Shelf.earn(BOOKS, state, state.finished, wasFinished, state.allBooks);    // releer no abre nada
    ReadingLog.finish(state, session.logId);
    state.stats.sessions++; state.stats.words += session.words;
    state.stats.seconds = (state.stats.seconds || 0) + (session.elapsed || 0);
    if (!state.history) state.history = [];
    state.history.unshift({ date: todayKey(), world: session.world.id, title: loc(session.story.title),
      correct: session.correct, answered: session.answered, stars: 0, seconds: session.elapsed, mode: session.mode });
    state.history = state.history.slice(0, 12);
    if (!book) state.badges[session.world.id] = true;

    // Semana
    state.lastPlayed = todayKey();
    state.week.count++;

    if (session.mode === "practice") finishPracticeBookkeeping();
    if (state.route && state.route.storyId === session.story.id) {
      delete state.route.resume;
      if (todayRoute()) { Route.complete(todayRoute(), "read"); Route.complete(todayRoute(), "answer"); }
    }
    session.done = true;
    var asks = routeBar && !!todayRoute();
    var newWorlds = opened.filter(findWorld);                 // solo los que este perfil ve
    var picks = bookOffer();
    save();

    // Ergebnis-Screen
    var w = $("#screen-result");
    var html = '<div class="center-col panel" style="text-align:center;margin-top:4vh">' +
      '<div style="font-size:4.5rem">' + session.world.emoji + '</div>' +
      Mascots.html(state.mascot, "delighted") +
      '<h1>' + t("sessionDone") + '</h1>';
    if (asks) html = stepsHtml() + html;
    if (asks && !todayRoute().help) html += '<div class="route-help"><h2>' + t("helpAsk") + '</h2><div class="practice-actions">' +
      Route.HELPS.map(function (h) { return '<button class="btn ghost" data-act="route-help" data-help="' + h + '">' + t(HELP_KEYS[h]) + '</button>'; }).join("") +
      '</div></div>';
    if (session.answered) html += '<p>' + t("answersLine").replace("{x}", session.correct).replace("{n}", session.answered) + '</p>';
    if (newBadge) html += '<div class="collect-item" style="max-width:160px;margin:18px auto"><div class="emoji">' +
      BADGES[session.world.id].emoji + '</div><small>' + loc(BADGES[session.world.id]) + '</small></div>';
    newWorlds.forEach(function (id) {
      var nw = findWorld(id);
      html += '<p class="eyebrow pulse">' + Icons.svg("map") + ' ' + t("worldUnlocked") + ' ' + nw.emoji + ' ' + loc(nw.name) + '</p>';
    });
    if (session.mode === "practice" && !asks) {
      if (reviewDue()) html += '<div class="spacer"></div>' + reviewButtonHtml();
    }
    html += offerHtml(picks);
    if (book) html += creditsHtml(book);
    html += '<div class="spacer"></div><button class="btn primary big" data-act="home">' + t("backMap") + '</button>';
    html += '</div>';
    w.innerHTML = html;
    loadImages(w);
    if (picks.length) ignoreTapsUntil = Date.now() + 400;
    show("screen-result");
    confetti();
  }

  function worldOpen(world) {
    return Library.isWorldOpen(world, Library.finishedCount(allWorlds(), state.finished), state.stars);
  }

  /* ============================================================
     CUENTOS ILUSTRADOS (ver docs/superpowers/specs/2026-12-23-biblioteca-cuentos-design.md)
     ============================================================ */
  function openBooks() { return Shelf.openIds(BOOKS, state, state.finished, state.allBooks); }
  function findBook(id) { return BOOKS.filter(function (b) { return b.id === id; })[0]; }

  // Por el mismo caché que las voces: lo visto o descargado se ve sin internet.
  function loadImage(img, url) {
    function done() { if (img.src.indexOf("blob:") === 0) URL.revokeObjectURL(img.src); }
    img.onload = done;
    img.onerror = function () { done(); img.style.visibility = "hidden"; };    // sin icono roto
    fetchClip(url).then(function (src) { img.src = src; }).catch(function () { img.src = url; });
  }
  function loadImages(root) {
    Array.prototype.forEach.call(root.querySelectorAll("img[data-src]"), function (img) { loadImage(img, img.dataset.src); });
  }

  function creditsHtml(book) {
    var c = book.credits;
    return '<div class="credits"><p><strong>' + esc(c.original) + '</strong> \u00b7 ' + esc(c.source) + '</p>' +
      c.lines.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join("") +
      '<p>' + esc(loc(c.changes)) + '</p>' +
      '<p>' + esc(c.url) + '</p><p>' + esc(c.license) + ' \u00b7 ' + esc(c.licenseUrl) + '</p></div>';
  }
  function creditsSheet(id) {
    var book = findBook(id);
    if (book) openSheet('<button class="btn ghost close" data-act="close">' + t("close") + '</button>' +
      '<h2>' + t("credits") + '</h2>' + creditsHtml(book));
  }

  function bookOffer() { return Shelf.offer(BOOKS, state, state.finished, state.allBooks); }
  function offerHtml(picks) {
    if (!picks.length) return "";
    return '<section class="book-offer"><h2 class="plate">' + t("chooseNext") + '</h2><div class="grid book-picks">' +
      picks.map(findBook).map(function (b) {
        return '<button class="card book-card" data-book-pick="' + b.id + '"><img class="cover" alt="" data-src="' + b.cover + '">' +
          '<h3>' + loc(b.title) + '</h3></button>';
      }).join("") + '</div></section>';
  }

  function bookCardHtml(book, open) {
    return '<div class="book-item"><button class="card book-card' + (open ? "" : " locked") + '" ' +
      (open ? 'data-book="' + book.id + '"' : 'data-locked-book="1"') + '>' +
      (open ? "" : '<span class="lock">' + Icons.svg("lock") + '</span>') +
      '<img class="cover" alt="" data-src="' + book.cover + '">' +
      '<h3>' + loc(book.title) + (state.finished[book.id] ? ' ' + Icons.svg("check", t("doneMark")) : '') + '</h3></button>' +
      (open ? '<button class="btn ghost" data-act="book-credits" data-id="' + book.id + '">' + t("credits") + '</button>' : '') +
      '</div>';
  }
  function renderBooks() {
    var picks = bookOffer(), open = openBooks();
    if (picks.length) save();                                  // la oferta se conserva
    var html = hudHtml() +
      '<div class="btn-row"><button class="btn ghost" data-act="home">\u2190 ' + t("map") + '</button></div><div class="spacer"></div>' +
      '<section><h1 class="plate">' + Icons.svg("book") + ' ' + t("books") + '</h1>' + offerHtml(picks) + '<div class="grid cards">';
    BOOKS.forEach(function (b) { html += bookCardHtml(b, open[b.id]); });
    html += '</div></section>';
    $("#screen-world").innerHTML = html;
    loadImages($("#screen-world"));
  }

  function renderPage() {
    var sec = session.story.sections[session.si], total = session.story.sections.length;
    stopSpeech();
    var seen = session.pageTracks || (session.pageTracks = []);    // volver atrás no borra lo escuchado
    session.track = seen[session.si] || (seen[session.si] = ReadingLog.newTrack());
    paintSession('<div class="book"><div class="book-head">' +
      '<button class="icon-btn" data-act="quit" aria-label="' + t("close") + '">' + Icons.svg("close") + '</button>' +
      '<div class="bar" title="' + t("progress") + '"><span style="width:' + (session.si / total) * 100 + '%"></span></div>' +
      '<span class="book-count">' + (session.si + 1) + '/' + total + '</span>' + musicButtonHtml() + '</div>' +
      '<div class="book-art"><img alt="" data-src="' + sec.img + '"></div>' +
      '<div class="lesson-body read-card book-text"><div class="lesson-scroll"><div class="story-text' + (loc(sec.text).length > 260 ? " longer" : loc(sec.text).length > 150 ? " long" : "") + '">' + loc(sec.text) + '</div></div></div>' +
      '<div class="book-actions">' +
        (session.si ? '<button class="btn ghost" data-act="page-back">\u2190 ' + t("pageBack") + '</button>' : '') +
        '<button class="btn ghost" data-act="speak">' + Icons.svg("speaker") + ' ' + t("readAloud") + '</button>' +
        '<button class="btn primary" data-act="toTasks">' + t("next") + ' \u2192</button></div></div>', true);
    loadImages($(".book"));
    updateMore();
  }

  /* ============================================================
     PRÁCTICA EN VOZ ALTA (solo español; ver docs/superpowers/specs)
     ============================================================ */
  var reviewState = null;

  function allStories() {
    var out = [];
    worlds().forEach(function (w) { w.stories.forEach(function (s) { out.push(s); }); });
    return out;
  }
  function ensurePractice() {
    if (!state.practice || typeof state.practice !== "object") state.practice = {};
    var p = state.practice;
    if (!Array.isArray(p.sessions)) p.sessions = [];
    if (!p.difficult || typeof p.difficult !== "object") p.difficult = {};
    if (!Array.isArray(p.fluentDone)) p.fluentDone = [];
    if (!p.review || typeof p.review !== "object") p.review = {};
    if (!Array.isArray(p.reviews)) p.reviews = [];
    Practice.migratePauses(p);
  }
  function storyWordCount(story) {
    var n = 0; story.sections.forEach(function (s) { n += countWords(loc(s.text)); }); return n;
  }

  function renderPracticeList() {
    ensurePractice();
    var stories = allStories(), byId = {};
    stories.forEach(function (s) { byId[s.id] = s; });
    var order = Practice.orderStoriesByWords(stories, "es");
    var open = Practice.unlockedStoryIds(order, state.practice.fluentDone);
    var html = hudHtml() +
      '<div class="btn-row"><button class="btn ghost" data-act="home">← ' + t("map") + '</button></div><div class="spacer"></div>' +
      '<section><h1 class="plate">' + Icons.svg("voice") + ' ' + t("practiceTitle") + '</h1><div><p class="muted plate">' + t("practiceIntro") + '</p></div>';
    if (reviewDue()) html += reviewButtonHtml() + '<div class="spacer"></div>';
    order.forEach(function (id) {
      if (!state.practice.resumes[id] || !byId[id]) return;
      html += '<button class="card" data-practice-story="' + id + '">' +
        '<span class="emoji">' + Icons.svg("play") + '</span><h3>' + t("practiceResume") + '</h3>' +
        '<p class="meta">' + loc(byId[id].title) + '</p></button><div class="spacer"></div>';
    });
    html += '<div class="grid cards">';
    order.forEach(function (id) {
      var st = byId[id], unlocked = open.indexOf(id) >= 0, info = findStory(id);
      html += '<button class="card' + (unlocked ? "" : " locked") + '" data-practice-story="' + id + '"' +
        (unlocked ? "" : ' data-practice-locked="1"') + '>' +
        (unlocked ? "" : '<span class="lock">' + Icons.svg("lock") + '</span>') +
        '<span class="emoji">' + info.world.emoji + '</span>' +
        '<h3>' + loc(st.title) + (state.finished[id] ? ' ' + Icons.svg("check", t("doneMark")) : '') + '</h3>' +
        '<p class="meta">' + storyWordCount(st) + ' ' + (state.lang === "en" ? "words" : "palabras") + '</p></button>';
    });
    html += '</div></section>';
    $("#screen-world").innerHTML = html;
  }

  function loadSents() {
    session.sents = Practice.splitSentences(loc(session.story.sections[session.si].text));
  }
  function startPractice(storyId, routed) {
    var info = findStory(storyId);
    if (!info) return;
    ensurePractice();
    var resume = state.practice.resumes[storyId];          // una historia a medias se retoma
    stopPracticeListening();
    preloadVoice();
    session = {
      world: info.world, story: info.story, mode: "practice",
      si: 0, phase: "read", ti: 0, timeLeft: 0, jokers: 0,
      correct: 0, answered: 0, words: 0,
      easyText: false, elapsed: 0, timer: null,
      sents: [], sn: 0, sentDone: 0, helped: [], phrases: {}, firstMiss: null, rereads: 0, readMs: 0, sentMs: 0, unverified: 0,
      route: false, pass: "read", from: null,
      startedAt: Date.now(), pauseOffered: false, rec: null, listenStart: 0
    };
    session.sentTotal = 0;
    info.story.sections.forEach(function (s) { session.sentTotal += Practice.splitSentences(loc(s.text)).length; });
    if (resume && resume.si >= info.story.sections.length) resume = null;
    if (resume) restore(resume);
    session.logId = openLog(storyId, "practice", resume && resume.logId);
    session.track = (resume && resume.track) || ReadingLog.newTrack();
    loadSents();
    var answering = joinRoute(routed, resume);
    show("screen-session");
    if (answering) renderTask();
    else if (resume) renderPracticeSentence(); // al retomar puede llevar directo al resultado
    else showKeywords(renderPracticeSentence);
  }

  function practiceHead() {
    var pct = session.sentTotal ? Math.round(session.sentDone / session.sentTotal * 100) : 0;
    return '<div class="sec-head"><button class="icon-btn" data-act="quit" aria-label="' + t("close") + '">' + Icons.svg("close") + '</button>' +
      '<div class="bar" title="' + t("progress") + '"><span style="width:' + pct + '%"></span></div></div>';
  }
  function setMsg(html) { var m = $("#practice-msg"); if (m) m.innerHTML = html; }
  function setHidden(sel, hide) { var x = $(sel); if (x) x.classList.toggle("hidden", !!hide); }
  function randomPraise() { var a = t("practicePraise"); return a[Math.floor(Math.random() * a.length)]; }

  function renderPracticeSentence() {
    stopPracticeListening();
    session.sentClosed = false;
    session.sentMs = 0;
    if (session.sn >= session.sents.length) {
      session.phase = "tasks"; session.ti = session.resumeTi || 0; session.resumeTi = 0;
      renderTask(); return;
    }
    var sent = session.sents[session.sn], supported = Recognizer.isSupported();
    var words = sent.split(" ").map(function (wd) { return '<button type="button" class="pw" data-word="' + esc(wd) + '" disabled>' + wd + '</button>'; }).join(" ");
    var tried = session.track.n > 0;          // al retomar una frase con duda
    var html = practiceHead() +
      '<div class="read-card"><p class="eyebrow">' + session.world.emoji + ' ' + loc(session.story.title) +
      ' · ' + (session.si + 1) + '/' + session.story.sections.length + '</p>' +
      '<p class="practice-sentence" id="practice-sentence">' + words + '</p>' +
      '<div class="practice-msg" id="practice-msg" role="status">' + (supported ? "" : t("practiceUnsupported")) + '</div>' +
      '<div class="practice-actions">' +
      (supported ? '<button class="btn primary big" id="practice-mic" data-act="practice-listen">' + Icons.svg("mic") + ' ' + t("practiceRead") + '</button>' : '') +
      '<button class="btn ghost" id="practice-hear" data-act="practice-hear">' + Icons.svg("speaker") + ' ' + t("practiceHear") + '</button>' +
      '<button class="btn accent hidden" id="practice-next" data-act="practice-next">' + t("next") + ' →</button>' +
      '<button class="btn accent' + (supported && !tried ? " hidden" : "") + '" id="practice-go" data-act="practice-go">' +
      t(supported ? "practiceGo" : "practiceAdultNext") + '</button>' +
      (supported ? '<button class="btn ghost' + (tried ? "" : " hidden") + '" id="practice-adult" data-act="practice-adult-next">' + Icons.svg("check") + ' ' + t("practiceAdultOk") + '</button>' : '') +
      '</div></div>';
    paintSession(html, false);
  }

  var ignoreTapsUntil = 0;
  function stopPracticeListening() {
    if (session && session.rec) { var r = session.rec; session.rec = null; try { r.stop(); } catch (e) {} }
    stopSpeech();
  }

  // Rótulo de un botón con icono: textContent borraría el dibujo.
  function setMicLabel(button, text, icon) { button.innerHTML = Icons.svg(icon) + " " + esc(text); }

  // El botón del micrófono vuelve a ofrecer leer (con Vosk, mientras escucha dice «Listo»).
  function micIdle() {
    var mic = $("#practice-mic");
    if (mic && session) { mic.classList.remove("listening"); setMicLabel(mic, t(session.track.n > 0 ? "practiceAgain" : "practiceRead"), "mic"); }
  }
  // Los motores con `finish()` no paran solos: avisan cuando escuchan y el segundo toque entrega.
  function finishListening(rec) { setMsg(t("practiceThinking")); rec.finish(); }
  function preloadVoice() { if (voskReady) VoskModel.load().catch(function () {}); }
  // Cierra el micrófono y descarta ese intento: para que no oiga el audio modelo ni cuente dos veces.
  function cancelListening() {
    var was = session && session.rec;
    stopPracticeListening();
    if (!was) return;
    micIdle();
    setMsg("");
    if (session && session.mode === "practice" && !session.sentClosed) showChoices();     // ya hubo un intento
  }
  function hearAloud(text) { cancelListening(); speak(text); }

  // Ilumina las palabras que ya se han oído mientras la niña lee (resultados parciales)
  function lightWords(interim) {
    if (!session || session.mode !== "practice") return;
    var r = Practice.alignReading(session.sents[session.sn], interim);
    if (r.unheard) return;
    var last = -1;
    r.words.forEach(function (w, i) { if (w.ok && Practice.normalizeWords(w.text).join("").length > 2) last = i; });
    var spans = document.querySelectorAll("#practice-sentence .pw");
    r.words.forEach(function (w, i) { if (spans[i]) spans[i].classList.toggle("lit", i <= last && w.ok); });
  }

  function practiceListen() {
    if (!session || session.mode !== "practice") return;
    if (session.rec) {                  // un segundo toque deja de escuchar; el doble toque no
      if (Date.now() - session.listenStart <= 1000) return;
      if (session.rec.finish) finishListening(session.rec);
      else { cancelListening(); setMsg(t("practiceNoHear")); }   // ese intento no contó
      return;
    }
    if (!Recognizer.isSupported()) { setMsg(t("practiceUnsupported")); setHidden("#practice-go", false); return; }
    stopSpeech();
    wholeWords();
    var mine = session, heard = "", got = false, err = null;
    mine.listenStart = Date.now();
    var mic = $("#practice-mic"); if (mic) mic.classList.add("listening");
    var rec = Recognizer.create({
      lang: "es-CO",
      expected: mine.sents[mine.sn],
      onStart: function () {
        if (session !== mine || mine.rec !== rec) return;
        mine.listenStart = Date.now();          // cargar el modelo y pedir permiso no es leer
        setMsg(t("practiceListening"));
        if (mic) setMicLabel(mic, t("practiceDone"), "check");
      },
      onInterim: function (txt) { if (session === mine && mine.rec === rec) lightWords(txt); },
      onFinal: function (txt) { got = true; heard = txt; },
      onError: function (code) { err = Recognizer.mapError(code); },
      onEnd: function () {
        if (session !== mine || mine.rec !== rec) return;
        mine.rec = null;
        micIdle();
        if (err === "not-allowed") { setMsg(t("practiceDenied")); showChoices(); return; }
        if (!got && err === "other") { setMsg(t("practiceMicError")); showChoices(); return; }
        onPracticeResult(got ? heard : "");
      }
    });
    mine.rec = rec;
    setMsg(t(rec.finish ? "practicePreparing" : "practiceListening"));
    rec.start();
  }

  function showChoices() { setHidden("#practice-go", false); setHidden("#practice-adult", false); }
  // Al volver a leer, las palabras se ven enteras.
  function wholeWords() {
    var spans = document.querySelectorAll("#practice-sentence .pw");
    for (var i = 0; i < spans.length; i++) {
      spans[i].textContent = spans[i].dataset.word;
      spans[i].removeAttribute("aria-label");
      spans[i].classList.remove("syl");
    }
  }
  // Las palabras marcadas se pueden tocar para pedir ayuda.
  function markWords(r) {
    wholeWords();
    var spans = document.querySelectorAll("#practice-sentence .pw");
    r.words.forEach(function (w, i) {
      if (!spans[i]) return;
      spans[i].classList.remove("lit");
      spans[i].classList.toggle("ok", w.ok);
      spans[i].classList.toggle("doubt", !w.ok);
      spans[i].disabled = w.ok;
      if (w.ok) spans[i].removeAttribute("data-act"); else spans[i].setAttribute("data-act", "practice-word");
    });
  }
  function unlight() {
    var spans = document.querySelectorAll("#practice-sentence .pw");
    for (var i = 0; i < spans.length; i++) spans[i].classList.remove("lit");
  }

  function onPracticeResult(heardText) {
    var r = Practice.alignReading(session.sents[session.sn], heardText);
    var act = Practice.decideNext(r);
    if (act === "again") { unlight(); setMsg(t("practiceNoHear")); showChoices(); return; }
    session.sentMs += Date.now() - session.listenStart;
    session.track.n++;
    if (session.track.n > 1) session.rereads++;
    markWords(r);
    if (act === "accept") { completeSentence("app"); return; }
    setMsg(t("practiceDoubt"));
    micIdle();
    showChoices();
    keepPractice();                         // cerrar la app no debe borrar el intento
  }

  // Primer toque: las sílabas, en silencio, para intentarlo. El siguiente la dice.
  function askWord(button) {
    var token = button.dataset.word, word = Practice.cleanWord(token);
    var step = Practice.hintStep(token, !!button.dataset.seen, session.track.miss.indexOf(word) >= 0);
    button.dataset.seen = "1";           // sigue valiendo al releer y con la frase cerrada
    if (step === "syllables") {
      button.textContent = Practice.syllableText(token);
      button.setAttribute("aria-label", token);
      button.classList.add("syl");
      if (session.sentClosed) return;
      ReadingLog.seeSyllables(session.track, word);
      if (!session.rec) setMsg(t("practiceSyllables"));   // con el micrófono abierto, sigue escuchando
    } else {
      hearAloud(word);
      if (session.sentClosed) return;
      ReadingLog.askWord(session.track, word);
    }
    keepPractice();
  }

  // by: "app" la aceptó, "adult" se confirmó con ✓, "next" se siguió sin más.
  function completeSentence(by) {
    if (session.sentClosed) return;
    var text = session.sents[session.sn], count = Practice.normalizeWords(text).length;
    var heard = by !== "next";                 // lo seguido con duda no cuenta como leído
    recordUnit(ReadingLog.sentenceUnit(session.track,
      { sec: session.si, i: session.sn, text: text, w: count, ms: session.sentMs, by: by }));
    session.helped = session.helped.concat(session.track.miss);
    session.track.miss.forEach(function (w) { session.phrases[w] = { phrase: text, storyId: session.story.id }; });
    session.track = ReadingLog.newTrack();
    Practice.tallySentence(session, count, heard);
    session.sentDone++;
    session.sentClosed = true;
    setMsg('🌟 ' + randomPraise());
    setHidden("#practice-mic", true); setHidden("#practice-go", true); setHidden("#practice-adult", true);
    setHidden("#practice-next", false);
    ding(true);
    keepPractice();                         // cada frase cerrada queda guardada
  }

  function practiceNext() {
    session.sn++; session.sentClosed = false;
    var lastSection = session.si === session.story.sections.length - 1;
    if (!session.route && !session.pauseOffered && Practice.shouldOfferPause(Date.now() - session.startedAt) &&
        !(lastSection && session.sn >= session.sents.length)) {
      session.pauseOffered = true;
      renderPracticePause();
      return;
    }
    renderPracticeSentence();
  }
  function renderPracticePause() {
    stopPracticeListening();
    paintSession(practiceHead() +
      '<div class="read-card" style="text-align:center"><div style="font-size:4rem">' + Icons.svg("book") + '</div>' +
      '<h2>' + t("practicePause") + '</h2><div class="spacer"></div>' +
      '<div class="practice-actions"><button class="btn primary big" data-act="practice-pause-save">' + t("practicePauseSave") + '</button>' +
      '<button class="btn ghost" data-act="practice-pause-go">' + t("practicePauseGo") + '</button></div></div>', false);
  }
  // Guarda el avance de la historia en curso (al pausar o al salir con ✕).
  function keepPractice() {
    if (!session || (session.mode !== "practice" && !session.route)) return;
    var snap = Practice.snapshot(session);
    if (!snap) return;
    if (session.mode === "practice") {
      ensurePractice();
      state.practice.resumes[snap.storyId] = snap;
    } else {                                   // lectura silenciosa: solo la ruta se retoma
      if (!state.route || state.route.storyId !== snap.storyId) return;
      snap.phase = session.phase;
      snap.spent = session.spent + (Date.now() - session.startedAt) / 1000;
      state.route.resume = snap;
    }
    save();
  }
  function savePracticePause() { keepPractice(); renderHome(); show("screen-home"); }

  function finishPracticeBookkeeping() {
    ensurePractice();
    var p = state.practice;
    p.sessions.unshift({
      date: todayKey(), storyId: session.story.id, words: session.words, ms: session.readMs,
      wpm: Practice.wordsPerMinute(session.words, session.readMs),
      helped: session.helped.length, rereads: session.rereads
    });
    p.sessions = p.sessions.slice(0, 60);
    Review.addHelped(p, session.helped, session.phrases, todayKey());
    if (p.fluentDone.indexOf(session.story.id) < 0) p.fluentDone.push(session.story.id);   // terminar desbloquea
    delete p.resumes[session.story.id];          // las pausas de otras historias se conservan
    session.done = true;
  }

  /* ---------- Lectura de hoy ---------- */
  var routeBar = false;                        // ¿las pantallas de sesión muestran los pasos?
  var STEP_KEYS = { review: "stepReview", read: "stepRead", answer: "stepAnswer" };
  var HELP_KEYS = { parts: "helpParts", listen: "helpListen", text: "helpText" };
  function routeLang() { return state.lang === "en" ? "en" : "es"; }
  function todayRoute() {
    var r = state.route;
    return r && r.day === todayKey() && r.lang === routeLang() ? r : null;
  }
  function stepsHtml() {
    var r = todayRoute();
    if (!r) return "";
    var now = Route.next(r);
    return '<ol class="route-steps">' + r.steps.map(function (s) {
      var done = r.done.indexOf(s) >= 0;
      return '<li class="' + (done ? "done" : s === now ? "now" : "") + '"' + (s === now ? ' aria-current="step"' : "") +
        (done ? ' aria-label="' + t(STEP_KEYS[s]) + ": " + t("doneMark") + '"' : "") + '>' +
        (done ? Icons.svg("check") : "") + t(STEP_KEYS[s]) + '</li>';
    }).join("") + '</ol>';
  }
  function openRoute() {
    state.route = Route.current(state.route, todayKey(), routeLang(), reviewDue());
    if (!Route.next(state.route)) state.route = Route.create(todayKey(), routeLang(), reviewDue());   // otra vez, si se quiere
    var r = state.route;
    if (Route.next(r) === "review" && !reviewDue()) Route.complete(r, "review");   // ya repasadas fuera de la ruta
    save();
    if (Route.next(r) === "review") { startReview(true); return; }
    var id = routeStory(r);
    if (!id) return;
    r.storyId = id; save();
    if (r.lang === "es") startPractice(id, true);
    else startSession(id, "standard", true);
  }
  // Una historia corta: la que está a medias, la primera abierta sin leer o la leída hace más tiempo.
  function routeStory(r) {
    ensurePractice();
    var resumes = state.practice.resumes;
    if (r.lang !== "es") { resumes = {}; if (r.resume) resumes[r.resume.storyId] = r.resume; }
    if (r.storyId && (resumes[r.storyId] || r.done.indexOf("read") >= 0) && findStory(r.storyId)) return r.storyId;
    var short = Library.visibleWorlds(CONTENT.worlds, r.lang, "short"), stories = [], ids;
    short.forEach(function (w) { stories = stories.concat(w.stories); });
    if (r.lang === "es") ids = Practice.unlockedStoryIds(Practice.orderStoriesByWords(stories, "es"), state.practice.fluentDone);
    else ids = stories.filter(function (st) {
      var info = findStory(st.id);
      return worldOpen(info.world) && Library.isStoryOpen(info.world, info.world.stories.indexOf(st), state.finished);
    }).map(function (st) { return st.id; });
    var log = state.log && Array.isArray(state.log.sessions) ? state.log.sessions : [];
    var recent = log.map(function (x) { return x.story; }).reverse()
      .concat(state.practice.sessions.map(function (x) { return x.storyId; }));
    return Route.pickStory(ids, state.finished, resumes, recent);
  }
  function renderCheckpoint() {
    routeBar = true;
    paintSession('<div class="sec-head"><button class="icon-btn" data-act="route-pause" aria-label="' + t("close") + '">' + Icons.svg("close") + '</button></div>' +
      '<div class="read-card" style="text-align:center"><div style="font-size:4rem">' + Icons.svg("check") + '</div>' +
      '<h2>' + t("stepDone") + '</h2><div class="spacer"></div><div class="practice-actions">' +
      '<button class="btn primary big" data-act="route-continue">' + t("routeContinue") + ' →</button>' +
      '<button class="btn ghost" data-act="route-pause">' + t("routePause") + '</button></div></div>', false);
    ignoreTapsUntil = Date.now() + 400;
  }
  function continueRoute() {
    if (session && session.route && session.pass === "answer" && !session.done) renderTask();
    else openRoute();
  }
  // Terminada la lectura, las preguntas: desde donde faltaban por responder.
  function readDone() {
    stopPracticeListening();
    var from = session.from || { si: 0, ti: 0 };
    session.pass = "answer"; session.phase = "tasks";
    session.si = from.si; session.ti = from.ti;
    session.taskClosed = false; session.sentClosed = false;
    session.track = ReadingLog.newTrack();
    if (routeBar && todayRoute()) Route.complete(todayRoute(), "read");
    keepPractice(); save();
    if (routeBar && todayRoute()) renderCheckpoint(); else renderTask();
  }
  // Lo guardado de una historia a medias.
  function restore(resume) {
    ["si", "sn", "words", "readMs", "rereads", "correct", "answered", "sentDone", "unverified", "spent"].forEach(function (k) {
      if (typeof resume[k] === "number") session[k] = resume[k];
    });
    if (Array.isArray(resume.helped)) session.helped = resume.helped.slice();
    session.phrases = Object.assign({}, resume.phrases);
    session.resumeTi = resume.ti || 0;
    session.firstMiss = resume.firstMiss || null;
    if (resume.phase === "tasks") session.phase = "tasks";
    if (resume.route) { session.route = true; session.pass = resume.pass; session.from = resume.from || null; }
  }
  // Marca la sesión como parte de la ruta. Lo ya respondido fuera de ella no se vuelve a preguntar.
  function joinRoute(routed, resume) {
    if (routed && !session.route) {
      session.route = true; session.pass = "read";
      session.from = resume ? { si: resume.si, ti: resume.ti || 0 } : null;
    }
    var r = todayRoute();
    routeBar = !!(session.route && r && r.storyId === session.story.id);
    if (!session.route || session.pass !== "answer") return false;
    if (routeBar) Route.complete(r, "read");
    session.phase = "tasks"; session.ti = session.resumeTi || 0; session.resumeTi = 0;
    return true;                               // ya leída: van las preguntas
  }
  function routeHelp(choice) {
    var r = todayRoute();
    if (!r || r.help || !Route.addHelp(state, todayKey(), choice)) return;
    r.help = choice; save();
    $("#screen-result .route-help").innerHTML = '<p class="eyebrow">' + t("helpThanks") + '</p>';
  }

  /* ---------- Minilecciones de decodificación ---------- */
  // Solo las que activó el adulto; no se ofrecen solas ni dependen del reconocedor.
  var lessonState = null;
  function activeLessons() { return state.lang === "es" ? Lessons.clean(state.lessons) : []; }
  function renderLessonList() {
    $("#screen-world").innerHTML = hudHtml() +
      '<div class="btn-row"><button class="btn ghost" data-act="home">← ' + t("map") + '</button></div><div class="spacer"></div>' +
      '<section><h1 class="plate">' + Icons.svg("letters") + ' ' + t("sounds") + '</h1><div class="grid cards">' +
      activeLessons().map(function (id) {
        return '<button class="card" data-lesson-start="' + id + '"><h3>' + Lessons.find(id).title + '</h3></button>';
      }).join("") + '</div></section>';
  }
  function startLesson(id) {
    if (activeLessons().indexOf(id) < 0) return;
    stopPracticeListening(); preloadVoice();
    session = null; routeBar = false;
    lessonState = { lesson: Lessons.find(id), i: 0, step: "pattern", parts: false, hard: [] };
    drawLesson();
    show("screen-session");
  }
  function marked(lesson, word) {
    return lesson.mark ? word.replace(lesson.mark, "<b>$&</b>") : Practice.syllabify(word).join(" · ");
  }
  function drawLesson() {
    var ls = lessonState, l = ls.lesson, body;
    function button(act, cls, label) { return '<button class="btn ' + cls + '" data-act="' + act + '">' + label + '</button>'; }
    var hear = function (label) { return button("lesson-hear", "ghost", Icons.svg("speaker") + " " + label); };
    var read = Icons.svg("check") + " " + t("practiceReviewRead");
    if (ls.step === "pattern") {
      body = '<h2>' + l.title + '</h2><div class="lesson-pattern">' + l.words.slice(0, 2).map(function (w) { return '<div class="practice-big">' + marked(l, w) + '</div>'; }).join("") +
        '</div><div class="practice-actions">' + button("lesson-next", "primary big", t("next") + " →") + '</div>';
    } else if (ls.step === "word") {
      var w = l.words[ls.i];
      body = '<p class="muted">' + (ls.i + 1) + '/' + l.words.length + '</p>' +
        '<div class="practice-big">' + (ls.parts ? Practice.syllabify(w).join(" · ") : w) + '</div><div class="practice-actions">' +
        button("lesson-parts", "ghost", t("inParts")) + hear(t("keysHear")) +
        button("lesson-hard", "accent big", t("lessonHard")) + button("lesson-read", "primary big", read) + '</div>';
    } else if (ls.step === "sentence") {
      body = '<p class="practice-sentence">' + l.sentence + '</p><div class="practice-actions">' +
        hear(t("practiceHear")) + button("lesson-done", "primary big", read) + '</div>';
    } else {
      body = '<div style="font-size:4rem">' + Icons.svg("book") + '</div><h2>' + t("lessonDone") + '</h2><div class="spacer"></div>' +
        button("home", "primary big", t("backMap"));
    }
    paintSession('<div class="sec-head"><button class="icon-btn" data-act="home" aria-label="' + t("close") + '">' + Icons.svg("close") + '</button></div>' +
      '<div class="read-card" style="text-align:center"><p class="eyebrow">' + t("sounds") + ' · ' + l.title + '</p>' + body + '</div>', false);
  }
  function lessonAction(act) {
    var ls = lessonState;
    if (!ls) return;
    var l = ls.lesson;
    if (act === "lesson-hear") { if (ls.step === "word" || ls.step === "sentence") hearAloud(ls.step === "word" ? l.words[ls.i] : l.sentence); return; }
    if (act === "lesson-parts" && ls.step === "word") ls.parts = true;
    else if (act === "lesson-next" && ls.step === "pattern") ls.step = "word";
    else if ((act === "lesson-read" || act === "lesson-hard") && ls.step === "word") {
      stopSpeech();
      if (act === "lesson-hard") ls.hard.push(l.words[ls.i]);
      ls.i++; ls.parts = false;
      if (ls.i >= l.words.length) ls.step = "sentence";
    } else if (act === "lesson-done" && ls.step === "sentence") {
      stopSpeech();
      Lessons.record(state, todayKey(), l.id, ls.hard); save();
      ls.step = "done";
    } else return;
    drawLesson();
    ignoreTapsUntil = Date.now() + 400;          // el siguiente botón queda bajo el dedo
  }

  /* ---------- Repaso de palabras difíciles ---------- */
  function reviewDue() {
    if (state.lang !== "es") return false;
    ensurePractice();
    return Review.dueWords(state.practice, todayKey()).length > 0;
  }
  function reviewButtonHtml() {
    return '<button class="btn accent big" data-act="practice-review">' + Icons.svg("speaker") + ' ' + t("practiceReviewBtn") + '</button>';
  }
  // Las historias ya abiertas (en la práctica o terminadas), con sus frases.
  function openSentences() {
    var order = Practice.orderStoriesByWords(allStories(), "es");
    var ids = Practice.unlockedStoryIds(order, state.practice.fluentDone);
    Object.keys(state.finished).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    return ids.map(findStory).filter(Boolean).map(function (info) {
      var sentences = [];
      info.story.sections.forEach(function (s) { sentences = sentences.concat(Practice.splitSentences(loc(s.text))); });
      return { id: info.story.id, sentences: sentences };
    });
  }
  function startReview(routed) {
    ensurePractice();
    var words = Review.dueWords(state.practice, todayKey());
    if (!words.length) { renderHome(); show("screen-home"); return; }
    stopPracticeListening();
    preloadVoice();
    var stories = openSentences();
    var phrases = words.map(function (w) { return Review.context(w, state.practice.review[w], stories); });
    reviewState = { words: words, phrases: phrases, i: 0, step: phrases[0] ? "phrase" : "syll", route: !!routed };
    routeBar = !!routed;
    if (routed) session = null;
    drawReview();
    show("screen-session");
  }
  function drawReview() {
    var rs = reviewState, html = '<div class="sec-head"><button class="icon-btn" data-act="home" aria-label="' + t("close") + '">' + Icons.svg("close") + '</button></div>';
    if (rs.i >= rs.words.length) {
      if (rs.route && todayRoute()) { Route.complete(todayRoute(), "review"); save(); renderCheckpoint(); return; }
      html += '<div class="read-card" style="text-align:center"><div style="font-size:4rem">' + Icons.svg("book") + '</div>' +
        '<h2>' + t("practiceReviewDone") + '</h2><div class="spacer"></div>' +
        '<button class="btn primary big" data-act="home">' + t("backMap") + '</button></div>';
      paintSession(html, false); confetti(); return;
    }
    var w = rs.words[rs.i];
    var hear = '<button class="btn ghost" data-act="review-hear" aria-label="' + t("practiceHear") + '">' + Icons.svg("speaker") + '</button>';
    var next = '<button class="btn primary big" data-act="review-next">' + t("next") + ' →</button>';
    html += '<div class="read-card" style="text-align:center"><p class="eyebrow">' + t("practiceReviewTitle") +
      ' · ' + (rs.i + 1) + '/' + rs.words.length + '</p><p class="muted">' + t("practiceReviewIntro") + '</p>';
    if (rs.step === "phrase") {
      html += '<p class="practice-sentence">' + rs.phrases[rs.i].split(" ").map(function (token) {
        return '<span class="pw' + (Practice.cleanWord(token) === w ? " lit" : "") + '">' + esc(token) + '</span>';
      }).join(" ") + '</p><div class="practice-actions">' + next + '</div>';
    } else if (rs.step === "syll") {
      html += '<div class="practice-big">' + esc(Practice.syllabify(w).join(" · ")) + '</div>' +
        '<div class="practice-actions">' + hear + next + '</div>';
    } else {
      html += '<div class="practice-big">' + esc(w) + '</div>' +
        '<div class="practice-actions">' + hear +
        '<button class="btn accent big" data-act="review-later">' + t("practiceReviewLater") + '</button>' +
        '<button class="btn primary big" data-act="review-read">' + Icons.svg("check") + ' ' + t("practiceReviewRead") + '</button></div>';
    }
    paintSession(html + '</div>', false);
  }
  function reviewNext() {
    var rs = reviewState; if (!rs || rs.step === "word") return;
    stopSpeech();
    rs.step = rs.step === "phrase" ? "syll" : "word";
    drawReview();
  }
  // Lo decide quien lee; se guarda palabra por palabra, así que salir a mitad no toca las demás.
  function reviewAnswer(read) {
    var rs = reviewState; if (!rs || rs.step !== "word" || rs.i >= rs.words.length) return;
    stopSpeech();
    ensurePractice();
    Review.answer(state.practice, rs.words[rs.i], read, todayKey());
    save();
    rs.i++;
    rs.step = rs.phrases[rs.i] ? "phrase" : "syll";
    drawReview();
  }

  /* ============================================================
     ZONA DE PADRES (candado + perfiles)
     ============================================================ */
  var parentLock = null, parentUnlocked = false, parentDraft = null;

  function parentsScreen(html) { $("#screen-parents").innerHTML = html; }
  function langLabel(code) {
    var l = SUPPORTED_LANGS.filter(function (x) { return x.code === code; })[0];
    return l ? l.flag + " " + l.name : code;
  }

  function renderLock(wrong) {
    parentsScreen('<div class="center-col panel" style="margin-top:8vh;text-align:center">' +
      '<div style="font-size:3.5rem">' + Icons.svg("lock") + '</div><h1>' + t("lockTitle") + '</h1>' +
      '<p class="muted">' + (wrong ? t("lockWrong") : t("lockAsk")) + '</p>' +
      '<p class="practice-big">' + parentLock.question + ' = ?</p>' +
      '<input id="lock-answer" class="text-input" type="text" inputmode="numeric" autocomplete="off">' +
      '<div class="spacer"></div><div class="practice-actions">' +
      '<button class="btn primary big" data-act="lock-submit">' + t("lockEnter") + '</button>' +
      '<button class="btn ghost" data-act="parents-exit">' + t("close") + '</button></div></div>');
    var inp = $("#lock-answer"); if (inp) inp.focus();
  }

  /* ---------- Voces para usar sin internet ---------- */
  var voiceDl = null;                       // {lang, ctrl} mientras se descarga
  function profileLangs() {
    var seen = {}, out = [];
    store.profiles.forEach(function (p) { if (!seen[p.lang]) { seen[p.lang] = true; out.push(p.lang); } });
    return out;
  }
  function voicesCardHtml() {
    var langs = profileLangs();
    if (!langs.length) return "";
    var h = '<div class="mission" style="flex-direction:column;align-items:stretch"><strong>' + Icons.svg("speaker") + ' ' + t("voicesTitle") + '</strong>';
    if (!window.caches) return h + '<p class="muted" id="voices-msg" role="status">' + t("voicesNoCache") + '</p></div>';
    if (voiceDl) {
      h += '<p class="muted" id="voices-msg" role="status"></p>' +
        '<div class="bar" style="flex:none"><span id="voices-bar"></span></div><div class="btn-row">' +
        '<button class="btn ghost" data-act="voices-cancel">' + t("voicesCancel") + '</button></div>';
    } else {
      h += '<div class="btn-row">';
      langs.forEach(function (l) {
        h += '<button class="btn ghost" data-act="voices-download" data-lang="' + esc(l) + '">' +
          t("voicesDownload").replace("{lang}", langLabel(l)) + '</button>';
      });
      h += '</div><p class="muted" id="voices-msg" role="status"></p>';
    }
    return h + '</div>';
  }
  function setVoicesMsg(txt) { var m = $("#voices-msg"); if (m) m.textContent = txt; }
  function pendingClips(manifest, lang) {                  // Promise<Array<{key,bytes}>>
    return openVoiceCache().then(function (cache) {
      if (!cache) return Voice.pendingFor(manifest, lang, function () { return false; });
      return cache.keys().catch(function () { return []; }).then(function (reqs) {
        var have = {};
        reqs.forEach(function (r) { have[r.url] = true; });
        return Voice.pendingFor(manifest, lang, function (url) { return !!have[new URL(url, location.href).href]; });
      });
    });
  }
  // Baja de a 3 los clips que faltan; se detiene con signal conservando lo guardado.
  function downloadVoices(lang, onProgress, signal) {      // Promise<{done,total}>
    return Promise.all([loadManifest(), openVoiceCache()]).then(function (r) {
      var manifest = r[0], cache = r[1];
      if (!manifest) throw new Error("manifest");
      if (!cache) throw new Error("cache");
      return pendingClips(manifest, lang).then(function (list) {
        var total = list.length, done = 0, next = 0;
        onProgress(0, total);
        function worker() {
          if (signal.aborted || next >= total) return Promise.resolve();
          var url = list[next++].url;
          return fetch(url, { signal: signal }).then(function (resp) {
            if (!resp.ok) throw new Error("descarga " + resp.status);
            return cache.put(url, resp).then(function () { done++; onProgress(done, total); });
          }).catch(function () {}).then(worker);       // un clip fallido se salta
        }
        return Promise.all([worker(), worker(), worker()]).then(function () { return { done: done, total: total }; });
      });
    });
  }
  function startVoicesDownload(lang) {
    var mine = { lang: lang, ctrl: new AbortController() };
    voiceDl = mine;                                        // bloquea una segunda pulsación desde ya
    function release() { if (voiceDl === mine) voiceDl = null; }
    setVoicesMsg("…");
    Promise.all([loadManifest(), openVoiceCache()]).then(function (r) {
      var manifest = r[0], cache = r[1];
      if (!cache) { release(); setVoicesMsg(t("voicesNoCache")); return null; }
      if (!manifest) { release(); setVoicesMsg(t("voicesError")); return null; }
      return pendingClips(manifest, lang).then(function (list) {
        if (mine.ctrl.signal.aborted) { release(); return null; }
        if (!list.length) { release(); setVoicesMsg(t("voicesDone")); return null; }
        var bytes = list.reduce(function (a, c) { return a + c.bytes; }, 0);
        var mb = (bytes / 1048576).toFixed(1);
        if (!confirm(t("voicesSize").replace("{mb}", mb))) { release(); setVoicesMsg(""); return null; }
        if (mine.ctrl.signal.aborted) { release(); return null; }
        renderParentsHome();
        function prog(d, n) {
          setVoicesMsg(t("voicesProgress").replace("{done}", d).replace("{total}", n));
          var bar = $("#voices-bar");
          if (bar) bar.style.width = (n ? d / n * 100 : 0) + "%";
        }
        return downloadVoices(lang, prog, mine.ctrl.signal).then(function (res) {
          var wasAborted = mine.ctrl.signal.aborted;
          release();
          if (parentUnlocked) renderParentsHome();
          setVoicesMsg(!wasAborted && res.done === res.total ? t("voicesDone")
            : t("voicesPartial").replace("{done}", res.done).replace("{total}", res.total));
        });
      });
    }).catch(function () { release(); if (parentUnlocked) renderParentsHome(); setVoicesMsg(t("voicesError")); });
  }

  /* ---------- Reconocimiento de voz en el aparato ---------- */
  var voskReady = false, voskJob = null, voskError = "";
  // Vosk falló: se sigue como sin el modelo hasta recargar, y la tarjeta lo dice.
  function dropVoice() { voskReady = false; voskError = t("voskFailed"); Recognizer.setEngine(null); }
  // Solo repinta si la tarjeta está a la vista: no borra un perfil a medio escribir.
  function redrawVosk() { if (parentUnlocked && $("#vosk-msg")) renderParentsHome(); }
  // Usa Vosk solo si el modelo está instalado; si no, el reconocedor del navegador.
  function syncEngine() {
    return VoskModel.isInstalled().then(function (yes) {
      voskReady = yes;
      Recognizer.setEngine(yes ? function (opts) {
        var io = VoskEngine.browserIO();
        io.loadModel = function () {                 // si no carga, en esta página se sigue como antes
          return VoskModel.load().catch(function (e) { if (e.message !== "cancelled") dropVoice(); throw e; });
        };
        io.broken = function () { VoskModel.discard(); dropVoice(); };
        return VoskEngine.session(opts, io);
      } : null);
    });
  }
  function voskCardHtml() {
    if (!VoskModel.available() || profileLangs().indexOf("es") < 0) return "";
    var h = '<div class="mission" style="flex-direction:column;align-items:stretch"><strong>' + Icons.svg("ear") + ' ' + t("voskTitle") + '</strong>' +
      '<p class="muted">' + t("voskIntro") + '</p>';
    if (voskJob) {
      return h + '<p class="muted" id="vosk-msg" role="status">' + voskProgressText() + '</p>' +
        '<div class="btn-row"><button class="btn ghost" data-act="vosk-cancel">' + t("voicesCancel") + '</button></div></div>';
    }
    h += '<p class="muted" id="vosk-msg" role="status">' + (voskError || (voskReady ? t("voskReady") : "")) + '</p><div class="btn-row">';
    h += voskReady ? '<button class="btn ghost" data-act="vosk-delete">' + t("voskDelete") + '</button>'
      : '<button class="btn ghost" data-act="vosk-download">' + t("voskDownload").replace("{mb}", VoskModel.MB) + '</button>';
    return h + '</div></div>';
  }
  function voskProgressText() {
    return t("voskProgress").replace("{s}", Math.round((Date.now() - voskJob.startedAt) / 1000));
  }
  function startVoskInstall() {
    if (voskJob || !confirm(t("voskConfirm").replace("{mb}", VoskModel.MB))) return;
    var run = VoskModel.install();
    var mine = voskJob = { startedAt: Date.now(), cancel: run.cancel, cancelled: false };
    voskError = "";
    mine.tick = setInterval(function () { var m = $("#vosk-msg"); if (m && voskJob === mine) m.textContent = voskProgressText(); }, 1000);
    function finish(error) {
      clearInterval(mine.tick);
      if (voskJob === mine) voskJob = null;
      voskError = error;
      syncEngine().then(redrawVosk);
    }
    run.done.then(function () { finish(""); }, function (e) {
      finish(mine.cancelled ? "" : t(e.message === "blocked" ? "voskBlocked" : "voskError"));
    });
    renderParentsHome();
  }
  function cancelVoskInstall() { if (voskJob) { voskJob.cancelled = true; voskJob.cancel(); } }
  function removeVosk() {
    if (!confirm(t("voskDeleteConfirm"))) return;
    voskError = "";
    VoskModel.remove().then(syncEngine, function () {     // bloqueado: la base no se puede consultar
      voskReady = false; voskError = t("voskBlocked"); Recognizer.setEngine(null);
    }).then(redrawVosk);
  }

  function renderParentsHome() {
    var html = '<div class="center-col panel" style="margin-top:3vh"><h1>' + Icons.svg("unlock") + ' ' + t("parentZone") + '</h1>' +
      '<p class="muted" style="font-size:.9rem">' + t("storageNote") + '</p>';
    dataWarnings().forEach(function (w) { html += '<p class="data-warning" role="alert">' + Icons.svg("warning") + ' ' + w + '</p>'; });
    store.profiles.forEach(function (p) {
      html += '<div class="mission">' + Mascots.html(p.mascot, "neutral") + '<div style="flex:1">' +
        '<strong>' + esc(p.name) + '</strong> <span class="muted">' + langLabel(p.lang) + '</span></div>' +
        '<div class="btn-row">' +
        '<button class="btn ghost" data-act="parents-edit" data-id="' + esc(p.id) + '">' + t("editProfile") + '</button>' +
        '<button class="btn ghost" data-act="parents-report" data-id="' + esc(p.id) + '">' + t("viewReport") + '</button>' +
        '<button class="btn ghost" data-act="parents-readings" data-id="' + esc(p.id) + '">' + t("readings") + '</button>' +
        '<button class="btn ghost" data-act="parents-reset-progress" data-id="' + esc(p.id) + '">' + t("resetProgress") + '</button>' +
        '<button class="btn ghost" data-act="parents-delete" data-id="' + esc(p.id) + '" style="color:var(--c-bad-ink)">' + t("deleteProfile") + '</button>' +
        '</div></div>';
    });
    if (profileLangs().indexOf("es") >= 0)      // la práctica en voz alta es solo en español
      html += '<div class="mission" style="flex-direction:column;align-items:stretch"><strong>' + Icons.svg("mic") + ' ' + t("speechTitle") +
        '</strong><p class="muted">' + t(voskReady ? "speechNoticeDevice" : "speechNotice") + '</p></div>';
    html += voskCardHtml();
    html += voicesCardHtml();
    html += '<div class="spacer"></div><div class="practice-actions">' +
      (store.profiles.length >= Profiles.MAX_PROFILES
        ? '<p class="muted">' + t("limitReached") + '</p>'
        : '<button class="btn primary" data-act="parents-new">' + Icons.svg("plus") + ' ' + t("newProfile") + '</button>') +
      (store.profiles.length || loaded.damaged ? '<button class="btn ghost" data-act="parents-reset-all" style="color:var(--c-bad-ink)">' + t("resetAll") + '</button>' : '') +
      '<button class="btn ghost" data-act="parents-exit">' + t("exitParents") + '</button></div>' +
      '<div class="btn-row" style="justify-content:center;margin-top:14px">' +
        (store.profiles.length ? '<button class="btn ghost" data-act="parents-export">' + Icons.svg("download") + ' ' + t("exportProfiles") + '</button>' : '') +
        '<button class="btn ghost" data-act="parents-import">' + Icons.svg("upload") + ' ' + t("importProfiles") + '</button></div>' +
      '<input type="file" id="import-file" accept=".json,application/json" hidden></div>';
    parentsScreen(html);
    $("#import-file").onchange = function () {
      var file = this.files && this.files[0];
      this.value = "";                                   // permite elegir otra vez el mismo archivo
      if (file) file.text().then(importProfiles, function () { alert(t("importInvalid")); });
    };
  }

  function exportProfiles() {
    if (!confirm(t("exportWarning"))) return;
    var url = URL.createObjectURL(new Blob([Profiles.exportData(store)], { type: "application/json" }));
    var a = document.createElement("a");
    a.href = url; a.download = "lecturaventura-perfiles-" + todayKey() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);   // iPad puede preguntar antes de bajar
  }

  function importProfiles(text) {
    if (!parentUnlocked) return;                         // se salió de la zona mientras se leía
    var res = Profiles.importData(text);
    if (!res.ok || !loaded.writable) { alert(t(res.ok ? "dataNotSaved" : "importInvalid")); return; }
    if (store.profiles.length && !confirm(t("importConfirm"))) return;
    store = res.store; persistStore(); renderParentsHome();
  }

  // Ejecuta fn con `state` sustituido temporalmente por el del perfil indicado (p. ej. para su informe)
  function withProfile(id, fn) {
    var p = Profiles.findProfile(store, id), saved = state;
    if (!p) return;
    state = Profiles.toState(p);
    try { fn(); } finally { state = saved; }
  }

  function newDraft() {
    return { id: null, name: "", lang: state.lang === "en" ? "en" : "es",
      theme: "light", readScale: "normal", readFont: "standard", sound: true, timers: false, stories: "all", allBooks: false, lessons: [] };
  }
  function readDraftName() { var i = $("#profile-name"); if (i && parentDraft) parentDraft.name = i.value; }

  function renderProfileForm(msg) {
    var d = parentDraft;
    function seg(key, opts, cur) {
      return '<div class="seg">' + opts.map(function (o) {
        return '<button data-pset="' + key + '" data-val="' + o.v + '" class="' + (cur === o.v ? "on" : "") + '">' + o.l + '</button>';
      }).join("") + '</div>';
    }
    parentsScreen('<div class="center-col panel" style="margin-top:3vh"><h1>' + (d.id ? t("editProfile") : t("newProfile")) + '</h1>' +
      '<div class="row"><span>' + t("fieldName") + '</span><input id="profile-name" class="text-input" maxlength="' + Profiles.NAME_MAX + '" value="' + esc(d.name) + '"></div>' +
      '<div class="row"><span>' + t("language") + '</span>' + seg("lang", SUPPORTED_LANGS.map(function (l) { return { v: l.code, l: l.flag + " " + l.name }; }), d.lang) + '</div>' +
      '<div class="row"><span>' + t("theme") + '</span>' + seg("theme", [{ v: "light", l: t("light") }, { v: "dark", l: t("dark") }], d.theme) + '</div>' +
      '<div class="row"><span>' + t("textSize") + '</span>' + seg("readScale", [{ v: "small", l: t("small") }, { v: "normal", l: t("normal") }, { v: "large", l: t("large") }], d.readScale) + '</div>' +
      '<div class="row"><span>' + t("readFont") + '</span>' + seg("readFont", [{ v: "standard", l: t("standard") }, { v: "dyslexia", l: t("easyRead") }, { v: "serif", l: "Serif" }], d.readFont) + '</div>' +
      '<div class="row"><span>' + t("sound") + '</span>' + seg("sound", [{ v: "on", l: t("on") }, { v: "off", l: t("off") }], d.sound ? "on" : "off") + '</div>' +
      '<div class="row"><span>' + t("timersLabel") + '</span>' + seg("timers", [{ v: "on", l: t("on") }, { v: "off", l: t("off") }], d.timers ? "on" : "off") + '</div>' +
      '<div class="row"><span>' + t("storiesLabel") + '</span>' + seg("stories", [{ v: "all", l: t("storiesAll") }, { v: "short", l: t("storiesShort") }, { v: "long", l: t("storiesLong") }], d.stories) + '</div>' +
      '<div class="row"><span>' + t("allBooksLabel") + '</span>' + seg("allBooks", [{ v: "on", l: t("on") }, { v: "off", l: t("off") }], d.allBooks ? "on" : "off") + '</div>' +
      (d.lang === "es" ? '<h3>' + t("lessonsLabel") + '</h3><p class="muted">' + t("lessonsNote") + '</p><div class="btn-row lesson-toggles">' +
        Lessons.LIST.map(function (l) {
          var on = d.lessons.indexOf(l.id) >= 0;
          return '<button class="btn ghost" data-act="lesson-toggle" data-lesson="' + l.id + '" aria-pressed="' + on + '">' +
            (on ? Icons.svg("check") + " " : "") + l.title + '</button>';
        }).join("") + '</div>' : '') +
      '<div class="practice-msg" id="parents-msg" role="status">' + (msg || "") + '</div>' +
      '<div class="practice-actions"><button class="btn primary big" data-act="profile-save">' + t("profileSave") + '</button>' +
      '<button class="btn ghost" data-act="profile-cancel">' + t("profileCancel") + '</button></div></div>');
  }

  function saveProfileDraft() {
    readDraftName();
    var d = parentDraft, res;
    var settings = { name: d.name, lang: d.lang, theme: d.theme, readScale: d.readScale, readFont: d.readFont, sound: d.sound, timers: d.timers, stories: d.stories, allBooks: d.allBooks, lessons: d.lessons };
    if (d.id) res = Profiles.updateProfile(store, d.id, settings);
    else {
      res = Profiles.addProfile(store, { name: d.name, lang: d.lang });
      if (res.ok) res = Profiles.updateProfile(store, res.profile.id, settings);
    }
    if (!res.ok) { renderProfileForm(res.error === "limit" ? t("limitReached") : t("nameRequired")); return; }
    persistStore();
    parentDraft = null;
    renderParentsHome();
  }

  function parentAction(act, tg) {
    if (act === "parents") {
      parentLock = Profiles.makeLock(); parentUnlocked = false; parentDraft = null;
      renderLock(false); show("screen-parents"); return true;
    }
    if (act === "parents-exit") {
      if (voiceDl) voiceDl.ctrl.abort();
      cancelVoskInstall();
      parentUnlocked = false; parentDraft = null; renderProfiles(); show("screen-profiles"); return true;
    }
    if (act === "lock-submit") {
      var inp = $("#lock-answer");
      if (parentLock && Profiles.checkLock(parentLock, inp ? inp.value : "")) { parentUnlocked = true; renderParentsHome(); }
      else { parentLock = Profiles.makeLock(); renderLock(true); }
      return true;
    }
    if (!parentUnlocked) return false;
    if (act === "vosk-download") { startVoskInstall(); return true; }
    if (act === "vosk-cancel") { cancelVoskInstall(); return true; }
    if (act === "vosk-delete") { removeVosk(); return true; }
    if (act === "parents-new") { parentDraft = newDraft(); renderProfileForm(); return true; }
    if (act === "parents-edit") {
      var p = Profiles.findProfile(store, tg.dataset.id);
      if (!p) return true;
      parentDraft = { id: p.id, name: p.name, lang: p.lang, theme: p.theme,
        readScale: p.readScale, readFont: p.readFont, sound: p.sound, timers: p.timers, stories: p.stories, allBooks: p.allBooks, lessons: p.lessons.slice() };
      renderProfileForm(); return true;
    }
    if (act === "parents-report") {
      var rp = Profiles.findProfile(store, tg.dataset.id);
      if (rp) withProfile(rp.id, parentSheet);
      return true;
    }
    if (act === "parents-readings") { readingSheet(tg.dataset.id); return true; }
    if (act === "reading-void" || act === "reading-rate") { readingAction(tg); return true; }
    if (act === "parents-reset-progress" || act === "parents-delete") {
      var dp = Profiles.findProfile(store, tg.dataset.id);
      if (!dp) return true;
      var del = act === "parents-delete";
      if (confirm(t(del ? "confirmDelete" : "confirmResetProgress").replace("{name}", dp.name))) {
        if (del) Profiles.deleteProfile(store, dp.id); else Profiles.resetProgress(store, dp.id);
        persistStore(); renderParentsHome();
      }
      return true;
    }
    if (act === "parents-export") { exportProfiles(); return true; }
    if (act === "parents-import") { $("#import-file").click(); return true; }
    if (act === "parents-reset-all") {
      if (confirm(t("confirmResetAll"))) {
        // El adulto pide borrar todo: se van también las copias y se vuelve a escribir.
        Profiles.removeBackups(storage()); loaded = { damaged: false, writable: true };
        store = Profiles.resetAll(); persistStore(); renderParentsHome();
      }
      return true;
    }
    if (act === "voices-download") { if (!voiceDl) startVoicesDownload(tg.dataset.lang); return true; }
    if (act === "voices-cancel") { if (voiceDl) voiceDl.ctrl.abort(); return true; }
    if (act === "lesson-toggle") {
      if (!parentDraft) return true;
      readDraftName();
      var id = tg.dataset.lesson, at = parentDraft.lessons.indexOf(id), y = window.scrollY;
      parentDraft.lessons = at >= 0 ? parentDraft.lessons.filter(function (x) { return x !== id; }) : Lessons.clean(parentDraft.lessons.concat(id));
      renderProfileForm(); window.scrollTo(0, y); return true;
    }
    if (act === "profile-cancel") { parentDraft = null; renderParentsHome(); return true; }
    if (act === "profile-save") { if (parentDraft) saveProfileDraft(); return true; }
    return false;
  }

  /* ============================================================
     SHEETS: Einstellungen, Wortschatz, Sammlung, Eltern, Entdecken
     ============================================================ */
  var overlay = $("#overlay"), sheet = $("#sheet");
  var sheetOpener = null;                   // adónde vuelve el foco al cerrar
  function openSheet(html) {
    if (!overlay.classList.contains("show")) sheetOpener = document.activeElement;
    sheet.innerHTML = html;
    var title = sheet.querySelector("h2"); if (title) title.id = "sheet-title";
    overlay.classList.add("show");
    $(".app").inert = true;                 // el foco no sale de la hoja
    var first = sheet.querySelector("button"); if (first) first.focus();
  }
  function closeSheet() {
    if (!overlay.classList.contains("show")) return;
    overlay.classList.remove("show");
    $(".app").inert = false;
    if (sheetOpener && sheetOpener.isConnected) sheetOpener.focus();
    sheetOpener = null;
  }

  /* ---- Lecturas registradas (docs/09 §5): recuentos, nunca porcentajes ni consejos ---- */
  function ofText(ok, n) { return n ? t("ofCount").replace("{x}", ok).replace("{n}", n) : t("noDataShort"); }
  function readLine(label, value) { return '<div class="row"><span>' + label + '</span><strong>' + value + '</strong></div>'; }
  function secondLine(x) { return x.n ? readLine(t("secondTry"), ofText(x.ok, x.n)) : ""; }
  function sentenceLines(x) {
    function byHelp(g) { return t("withoutHelp") + " " + g.alone + " \u00b7 " + t("withHelp") + " " + g.supported; }
    return readLine(t("sentTotal"), x.total) +
      readLine(t("sentAccepted"), byHelp(x.accepted)) +
      readLine(t("sentAdult"), byHelp(x.adult)) +
      readLine(t("sentDoubt"), x.doubt) +
      readLine(t("undetermined"), x.undetermined) +
      readLine(t("firstTry"), ofText(x.firstTry, x.accepted.alone));
  }
  function metricLines(m) {
    var html = m.sentences.total ? sentenceLines(m.sentences) : "";
    [["comprehension", "comprehension"], ["spelling", "spelling"], ["vocab", "vocabulary"]].forEach(function (k) {
      var q = m.questions[k[0]];
      html += readLine(t(k[1]), helpText(q));
    });
    html += secondLine(m.second);
    var heard = Object.keys(m.heard);
    var seen = Object.keys(m.miss).filter(function (w) { return !Object.prototype.hasOwnProperty.call(m.heard, w); });
    if (seen.length) html += readLine(t("wordsSeen"), seen.map(esc).join(", "));
    if (heard.length) html += readLine(t("wordsHeard"), heard.map(esc).join(", "));
    return html;
  }
  var RATING_KEYS = { words: "rateWords", groups: "rateGroups", expressive: "rateExpressive" };
  function sessionActions(s, pid) {
    var ids = '" data-id="' + esc(pid) + '" data-session="' + esc(s.id) + '"';
    var html = '<div class="btn-row">';
    if (s.mode === "practice") {
      html += '<span class="muted">' + t("howSounded") + '</span>';
      Object.keys(RATING_KEYS).forEach(function (v) {
        html += '<button class="btn ghost" data-act="reading-rate' + ids + ' data-value="' + v + '" aria-pressed="' + (s.rating === v) + '">' +
          t(RATING_KEYS[v]) + '</button>';
      });
    }
    return html + '<button class="btn ghost" data-act="reading-void' + ids + '>' + t(s["void"] ? "restore" : "voidSession") + '</button></div>';
  }
  // En todo el contenido: un ajuste como «solo cortas» no puede borrar el título de lo ya leído.
  function anyStory(id) {
    var list = allWorlds();
    for (var i = 0; i < list.length; i++) {
      var found = list[i].stories.filter(function (x) { return x.id === id; })[0];
      if (found) return found;
    }
    return null;
  }
  function helpText(q) {
    return t("withoutHelp") + " " + ofText(q.alone.ok, q.alone.n) + " \u00b7 " +
      t("withHelp") + " " + ofText(q.supported.ok, q.supported.n);
  }
  function sessionCard(s, pid) {
    var story = anyStory(s.story), x = s.metrics.sentences;
    var sum = { alone: { ok: 0, n: 0 }, supported: { ok: 0, n: 0 } };
    ["comprehension", "spelling", "vocab"].forEach(function (k) {
      ["alone", "supported"].forEach(function (h) {
        sum[h].ok += s.metrics.questions[k][h].ok; sum[h].n += s.metrics.questions[k][h].n;
      });
    });
    return '<div class="reading-session">' +
      '<strong>' + esc(story ? loc(story.title) : s.story) + '</strong> <span class="muted">' + esc(s.day) + ' \u00b7 ' +
      t(s.mode === "practice" ? "modeAloud" : "modeSilent") + (s["void"] ? ' \u00b7 ' + t("voided") : "") + '</span>' +
      (x.total ? sentenceLines(x) : "") + readLine(t("questions"), helpText(sum)) + secondLine(s.metrics.second) + sessionActions(s, pid) + '</div>';
  }
  function readingHtml(log, pid) {
    var html = '<button class="btn ghost close" data-act="close">' + t("close") + '</button>' +
      '<h2>' + Icons.svg("chart") + ' ' + t("readings") + '</h2><p class="muted">' + t("readingsNote") + '</p>';
    if (log && ReadingLog.ensureLog({ log: log }) === null) return html + '<p>' + t("readingsNewer") + '</p>';
    var helps = Route.helpCounts(state.routeHelp);
    if (Route.HELPS.some(function (h) { return helps[h]; })) html += '<h3>' + t("helpAsk") + '</h3>' +
      Route.HELPS.map(function (h) { return readLine(t(HELP_KEYS[h]), helps[h]); }).join("");
    var done = Array.isArray(state.lessonLog) ? state.lessonLog : [];
    if (done.length) html += '<h3>' + t("lessonsLabel") + '</h3><p class="muted">' + t("lessonsHardNote") + '</p>' +
      done.map(function (x) {
        var l = Lessons.find(x.lesson);
        return readLine(esc(x.date) + " · " + (l ? l.title : esc(x.lesson)), x.hard && x.hard.length ? x.hard.map(esc).join(", ") : "—");
      }).join("");
    var blocks = ReadingLog.report(log, Calendar.weekStart);
    if (!blocks.length) return html + '<p class="muted">' + t("readingsNone") + '</p>';
    blocks.forEach(function (b) {
      if (blocks.length > 1) html += '<h3>' + langLabel(b.lang) + '</h3>';
      if (!b.weeks.length) html += '<p class="muted">' + t("noDataShort") + '</p>';     // todo anulado
      b.weeks.forEach(function (w) {
        html += '<div class="reading-week"><h3>' + t("weekOfDay") + ' ' + esc(w.week) + '</h3>' + metricLines(w.all) +
          w.all.ratings.map(function (r) { return RATING_KEYS[r.rating] ? readLine(esc(r.day), t(RATING_KEYS[r.rating])) : ""; }).join("") +
          '<h4>' + t("newTexts") + '</h4>' +
          (w.first.sentences.total || hasQuestions(w.first) ? metricLines(w.first) : '<p class="muted">' + t("noDataShort") + '</p>') +
          '</div>';
      });
      html += '<h3>' + t("readingSessions") + '</h3>' + b.sessions.map(function (s) { return sessionCard(s, pid); }).join("");
    });
    return html;
  }
  function hasQuestions(m) {
    return ["comprehension", "spelling", "vocab"].some(function (k) { return m.questions[k].alone.n + m.questions[k].supported.n > 0; });
  }
  function readingSheet(profileId) {
    var p = Profiles.findProfile(store, profileId);
    if (!p) return;
    withProfile(profileId, function () { openSheet(readingHtml(p.game.log, p.id)); });
  }

  // Anular o anotar una sesión; la hoja se repinta sin moverse de sitio.
  function readingAction(tg) {
    var data = tg.dataset, act = data.act;
    var p = Profiles.findProfile(store, data.id);
    if (!p || !ReadingLog.ensureLog(p.game)) return;
    var s = p.game.log.sessions.filter(function (x) { return x.id === data.session; })[0];
    if (!s) return;
    if (act === "reading-void") ReadingLog.setVoid(p.game.log, s.id, !s["void"]);
    else ReadingLog.setRating(p.game.log, s.id, s.rating === data.value ? null : data.value);
    persistStore();
    var y = tg.getBoundingClientRect().top;           // el botón pulsado se queda donde estaba
    readingSheet(p.id);
    Array.prototype.some.call(sheet.querySelectorAll('[data-act="' + act + '"]'), function (b) {
      if (b.dataset.session !== data.session || b.dataset.value !== data.value) return false;
      b.focus({ preventScroll: true });
      sheet.scrollTop += b.getBoundingClientRect().top - y;
      return true;
    });
  }

  function parentSheet() {
    ensureStats();
    var st = state.stats;
    var acc = st.answered ? Math.round(st.correct / st.answered * 100) + "%" : t("noData");
    var mins = Math.round((st.seconds || 0) / 60);
    var bt = st.byType;

    function skillBar(label, o) {
      var pct = o.n ? Math.round(o.c / o.n * 100) : 0;
      return '<div class="mission"><div style="flex:1">' +
        '<strong>' + label + '</strong> <span class="muted">' + (o.n ? pct + "% \u00b7 " + o.c + "/" + o.n : t("noData")) + '</span>' +
        '<div class="bar"><span style="width:' + pct + '%"></span></div></div></div>';
    }

    var html = '<button class="btn ghost close" data-act="close">' + t("close") + '</button>' +
      '<h2>' + Icons.svg("user-report") + ' ' + t("report") + '</h2><p class="muted">' + t("parentInfo") + '</p>' +
      '<div class="row"><span>' + t("sessions") + '</span><strong>' + st.sessions + '</strong></div>' +
      '<div class="row"><span>' + t("accuracy") + '</span><strong>' + acc + '</strong></div>' +
      '<div class="row"><span>' + t("wordsRead") + '</span><strong>' + st.words + '</strong></div>' +
      '<div class="row"><span>' + t("readingTime") + '</span><strong>' + mins + ' ' + t("minShort") + '</strong></div>' +
      '<div class="spacer"></div><h3>' + t("bySkill") + '</h3>' +
      skillBar(t("comprehension"), bt.comprehension) +
      skillBar(t("spelling"), bt.spelling) +
      skillBar(t("vocabulary"), bt.vocab);

    if (state.lang === "es") {
      ensurePractice();
      var ps = state.practice.sessions;
      html += '<div class="spacer"></div><h3>' + Icons.svg("voice") + ' ' + t("parentPractice") + '</h3>';
      if (!ps.length) html += '<p class="muted">' + t("noData") + '</p>';
      else {
        html += '<p class="muted">' + t("parentPracticeNote") + '</p>' +
          '<div class="row"><span>' + t("parentLastSessions") + '</span><strong>' + t("parentHelped") + '</strong></div>';
        ps.slice(0, 8).forEach(function (p) {
          html += '<div class="row"><span>' + p.date + '</span><strong>' + p.helped + '</strong></div>';
        });
      }
    }

    html += '<div class="spacer"></div><h3>' + t("worldProgress") + '</h3>';
    worlds().forEach(function (wld) {
      var done = wld.stories.filter(function (s) { return state.finished[s.id]; }).length;
      var pct = Math.round(done / wld.stories.length * 100);
      html += '<div class="mission"><span class="big-ic">' + wld.emoji + '</span><div style="flex:1">' +
        '<strong>' + loc(wld.name) + '</strong> <span class="muted">' + done + '/' + wld.stories.length + '</span>' +
        '<div class="bar"><span style="width:' + pct + '%"></span></div></div></div>';
    });

    if (state.history && state.history.length) {
      html += '<div class="spacer"></div><h3>' + t("recent") + '</h3>';
      state.history.slice(0, 6).forEach(function (h) {
        html += '<div class="row"><span>' + h.title + ' <span class="muted">(' + h.date + ')</span></span>' +
          '<strong>' + h.correct + '/' + h.answered + '</strong></div>';
      });
    }

    openSheet(html);
  }

  function collectionSheet() {
    var html = '<button class="btn ghost close" data-act="close">' + t("close") + '</button>' +
      '<h2>' + Icons.svg("album") + ' ' + t("collection") + '</h2>';
    var any = Object.keys(state.badges).length > 0;
    if (!any) html += '<p class="muted">' + t("collectionEmpty") + '</p>';
    html += '<div class="collection">';
    worlds().forEach(function (w) {
      var b = BADGES[w.id]; var got = state.badges[w.id];
      html += '<div class="collect-item' + (got ? "" : " locked") + '">' + (got ? "" : Icons.svg("lock")) + '<div class="emoji">' + b.emoji + '</div><small>' + loc(b) + '</small></div>';
    });
    html += '</div>';
    openSheet(html);
  }

  function discoverSheet() {
    var d = CONTENT.discover[Math.floor(Math.random() * CONTENT.discover.length)];
    openSheet('<button class="btn ghost close" data-act="close">' + t("close") + '</button>' +
      '<h2>' + Icons.svg("compass") + ' ' + t("discover") + '</h2><p class="muted">' + t("discoverDesc") + '</p>' +
      '<div class="read-card" style="text-align:center"><div style="font-size:4rem">' + d.emoji + '</div>' +
      '<p class="story-text">' + loc(d) + '</p></div>' +
      '<div class="spacer"></div><button class="btn primary big" data-act="discover">' + Icons.svg("refresh") + ' ' + t("discover") + '</button>');
  }

  function vocabSheet(word) {
    openSheet('<button class="btn ghost close" data-act="close">' + t("close") + '</button>' +
      '<h2>' + Icons.svg("chat") + ' ' + t("vocabTitle") + '</h2>' +
      '<div class="read-card" style="text-align:center"><div style="font-size:2.4rem">' + Icons.svg("note") + '</div>' +
      '<h2>' + word + '</h2><p class="story-text">' + t("vocabAsk") + '</p>' +
      (session ? '<button class="btn ghost" data-act="speakword" data-w="' + encodeURIComponent(word) + '">' + Icons.svg("speaker") + ' ' + t("readAloud") + '</button>' : '') +
      '</div><div class="spacer"></div><button class="btn primary big" data-act="close">' + t("gotIt") + '</button>');
  }

  /* ============================================================
     EFFEKTE: Ton (WebAudio), Vorlesen (SpeechSynthesis), Konfetti
     ============================================================ */
  var audioCtx = null;
  function ding(ok) {
    if (!state.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.connect(g); g.connect(audioCtx.destination);
      o.type = "sine";
      o.frequency.value = ok ? 660 : 200;
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.15, audioCtx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.3);
      o.start(); if (ok) { o.frequency.setValueAtTime(880, audioCtx.currentTime + 0.12); }
      o.stop(audioCtx.currentTime + 0.32);
    } catch (e) {}
  }
  // Elige una voz del navegador que coincida con el idioma (es-CO > es-* > cualquiera es)
  function pickVoice(langTag) {
    var voices = window.speechSynthesis.getVoices() || [];
    var base = langTag.split("-")[0].toLowerCase();
    var exact = voices.filter(function (v) { return v.lang.replace("_", "-").toLowerCase() === langTag.toLowerCase(); })[0];
    return exact || voices.filter(function (v) { return v.lang.toLowerCase().indexOf(base) === 0; })[0] || null;
  }
  function speakFallback(text, done) {
    if (!("speechSynthesis" in window)) { toast(t("noVoice"), "speaker"); return; }
    window.speechSynthesis.cancel();
    var tag = state.lang === "en" ? "en-GB" : "es-CO";
    var u = new SpeechSynthesisUtterance(text);
    var voice = pickVoice(tag);
    if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = tag;
    u.rate = 0.9;
    if (done) u.onend = done;
    // Sin voces instaladas o fallo del motor: avisar en vez de quedarse en silencio
    u.onerror = function (e) { if (e.error !== "canceled" && e.error !== "interrupted") toast(t("noVoice"), "speaker"); };
    window.speechSynthesis.speak(u);
  }
  // Voces pregeneradas: un solo Audio reutilizado (desbloqueado en el primer toque, que iPad/Silk exigen)
  var voiceEl = new Audio();
  var speakId = 0, voiceBlobUrl = null, manifestPromise = null;
  var SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
  // Música de los cuentos: segunda pista en bucle. La voz (stopSpeech) no la toca.
  var musicEl = new Audio(), musicId = 0, musicLoaded = null;
  musicEl.loop = true;
  // Sigue armado (pointerdown, touchend y click) hasta que el play() silencioso funcione de verdad.
  var unlockEvents = ["pointerdown", "touchend", "click"];
  function armUnlock(audio) {
    var busy = false;
    function disarm() { unlockEvents.forEach(function (ev) { document.removeEventListener(ev, tryUnlock, true); }); }
    function done() { busy = false; disarm(); if (audio.src === SILENT_WAV) audio.pause(); }
    function tryUnlock() {
      if (busy) return;
      try {
        if (!audio.paused || (audio.src && audio.src !== SILENT_WAV)) { disarm(); return; }   // ya suena un clip real: no pisarlo
        busy = true;
        audio.src = SILENT_WAV;
        var p = audio.play();
        if (p && p.then) p.then(done, function () { busy = false; });
        else done();
      } catch (e) { busy = false; }
    }
    unlockEvents.forEach(function (ev) { document.addEventListener(ev, tryUnlock, true); });
  }
  armUnlock(voiceEl);
  armUnlock(musicEl);
  var askOn = false;
  function clearAsk() {
    askOn = false;
    [].forEach.call(document.querySelectorAll("#screen-session .reading"), function (e) { e.classList.remove("reading"); });
    var b = $('#screen-session [data-act="ask-hear"]');
    if (b) b.setAttribute("aria-pressed", "false");
  }
  function stopSpeech() {
    speakId++;
    clearAsk();
    voiceEl.onended = null;
    try { voiceEl.pause(); } catch (e) {}
    if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (e) {} }
  }
  function openVoiceCache() {                      // Promise<Cache|null>; nunca rechaza
    if (!window.caches) return Promise.resolve(null);
    try { return window.caches.open("voces-v1").catch(function () { return null; }); }
    catch (e) { return Promise.resolve(null); }
  }
  // Manifiesto: red primero y copia en el caché; sin red se usa la copia. Si el resultado es null no se
  // recuerda (el siguiente speak() lo reintenta).
  function loadManifest() {
    if (!manifestPromise) {
      var mine;
      if (location.protocol === "file:") mine = Promise.resolve(null);   // el navegador bloquea fetch en file://
      else {
        var murl = new URL("audio/manifest.json", location.href).href;
        mine = openVoiceCache().then(function (cache) {
          return fetch(murl).then(function (r) {
            if (!r.ok) throw new Error("manifest " + r.status);
            if (cache) { try { cache.put(murl, r.clone()).catch(function () {}); } catch (e) {} }
            return r.json();
          }).catch(function () {
            if (!cache) return null;
            return cache.match(murl).then(function (hit) { return hit ? hit.json() : null; }).catch(function () { return null; });
          });
        }).catch(function () { return null; });
      }
      manifestPromise = mine;
      mine.then(function (m) { if (!m && manifestPromise === mine) manifestPromise = null; });
    }
    return manifestPromise;
  }
  function blobUrlOf(resp) {
    return resp.blob().then(function (b) { return URL.createObjectURL(b); });
  }
  // Sin red y con el audio regrabado aún sin bajar, sirve una grabación anterior que esté guardada.
  function fetchClip(url) {
    return openVoiceCache().then(function (cache) {
      var cached = cache ? cache.match(url).catch(function () { return null; }) : Promise.resolve(null);
      return cached.then(function (hit) {
        if (hit) return blobUrlOf(hit);
        return fetch(url).then(function (r) {
          if (!r.ok) throw new Error("clip " + r.status);
          if (!cache) return blobUrlOf(r);
          var copy = r.clone();
          return cache.put(url, copy).catch(function () {}).then(function () { return blobUrlOf(r); });
        }).catch(function (err) {
          var plain = url.split("?")[0];
          if (!cache) throw err;
          return cache.matchAll(plain, { ignoreSearch: true }).then(function (old) {   // la última guardada, con cualquier huella
            if (!old.length) throw err;
            return blobUrlOf(old[old.length - 1]);
          });
        });
      });
    });
  }
  // `done` se llama cuando termina de sonar, salvo que algo lo haya detenido antes.
  function speak(text, done) {
    stopSpeech();
    var id = speakId;
    function ended() { if (id === speakId && done) done(); }
    function fallback() { if (id === speakId) speakFallback(text, done && ended); }
    loadManifest().then(function (manifest) {
      var url = manifest ? Voice.resolve(manifest, state.lang === "en" ? "en" : "es", text) : null;
      if (!url) throw new Error("sin clip");
      return fetchClip(url);
    }).then(function (src) {
      if (id !== speakId) { if (src.indexOf("blob:") === 0) URL.revokeObjectURL(src); return; }
      var old = voiceBlobUrl;
      voiceBlobUrl = src.indexOf("blob:") === 0 ? src : null;
      voiceEl.src = src;
      voiceEl.onended = done ? ended : null;
      if (old) URL.revokeObjectURL(old);
      var p = voiceEl.play();
      if (p && p.catch) p.catch(fallback);
    }).catch(fallback);
  }
  function stopMusic() {
    musicId++;                                    // una carga que llegue tarde ya no suena
    try { musicEl.pause(); } catch (e) {}
  }
  // Sin manifiesto, sin archivo o sin permiso para sonar: silencio, sin avisos.
  function startMusic() {
    if (!state.music) return;
    var id = ++musicId;
    function play() { var p = musicEl.play(); if (p && p.catch) p.catch(function () {}); }
    if (musicLoaded) { play(); return; }
    loadManifest().then(function (manifest) {
      var url = manifest && manifest.music ? Object.keys(manifest.music)[0] : null;
      if (!url || id !== musicId) return;
      return fetchClip(url).then(function (src) {
        if (id !== musicId) return;
        musicLoaded = url;
        musicEl.src = src;
        play();
      });
    }).catch(function () {});
  }
  function musicButtonHtml() {
    return '<button class="icon-btn" data-act="music" aria-pressed="' + !!state.music + '" aria-label="' + t(state.music ? "musicOff" : "musicOn") + '">' +
      (state.music ? Icons.svg("music") : Icons.svg("music-off")) + '</button>';
  }
  if ("speechSynthesis" in window) window.speechSynthesis.getVoices();   // algunos navegadores cargan las voces de forma diferida
  function confetti() {
    if (state.theme === undefined) return;
    for (var i = 0; i < 16; i++) {
      (function (i) {
        var c = el("div", "confetti c" + (i % 5));
        c.style.left = Math.random() * 100 + "vw";
        c.style.animationDelay = (Math.random() * 0.5) + "s";
        document.body.appendChild(c);
        setTimeout(function () { c.remove(); }, 2600);
      })(i);
    }
  }
  var toastTimer = null;
  function toast(msg, icon) {
    var tEl = $("#toast"); tEl.innerHTML = (icon ? Icons.svg(icon) + " " : "") + esc(msg); tEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { tEl.classList.remove("show"); }, 2600);
  }

  /* ============================================================
     EVENT-DELEGATION (ein Listener fuer Touch/Click)
     ============================================================ */
  document.addEventListener("click", function (e) {
    if (Date.now() < ignoreTapsUntil) return;       // segundo toque de un doble toque, ya sobre otra pantalla
    var tg = e.target.closest("[data-profile],[data-world],[data-locked],[data-locked-story],[data-story],[data-mode],[data-act],[data-opt],[data-spot],[data-vocab],[data-lesson-start],[data-practice-story],[data-pset],[data-mascot-id],[data-book],[data-locked-book],[data-book-pick]");
    if (!tg) return;

    // Formulario de perfil (zona de padres)
    if (tg.dataset.pset) {
      if (!parentUnlocked || !parentDraft) return;
      readDraftName();
      parentDraft[tg.dataset.pset] = (["sound", "timers", "allBooks"].indexOf(tg.dataset.pset) >= 0) ? tg.dataset.val === "on" : tg.dataset.val;
      renderProfileForm();
      return;
    }
    if (tg.dataset.mascotId) { keepMascot(tg.dataset.mascotId); ignoreTapsUntil = Date.now() + 400; return; }
    // Perfil elegido
    if (tg.dataset.profile) { enterProfile(tg.dataset.profile); return; }
    // Vokabel angeklickt
    if (tg.dataset.vocab) {
      vocabSheet(decodeURIComponent(tg.dataset.vocab));
      return;
    }
    if (tg.dataset.lessonStart) { startLesson(tg.dataset.lessonStart); return; }
    // Práctica en voz alta: tarjeta de historia
    if (tg.dataset.practiceStory) {
      if (tg.dataset.practiceLocked) { toast(t("practiceLocked"), "lock"); return; }
      startPractice(tg.dataset.practiceStory);
      return;
    }
    // Welt / Geschichte / Modus
    if (tg.dataset.locked) { toast(fmt(t("locked"), tg.dataset.locked), "lock"); return; }
    if (tg.dataset.lockedStory) { toast(t("seriesLocked"), "lock"); return; }
    if (tg.dataset.lockedBook) { toast(t("bookLocked"), "lock"); return; }
    if (tg.dataset.bookPick) {
      if (Shelf.choose(state, tg.dataset.bookPick)) { save(); renderBooks(); show("screen-world"); }
      return;
    }
    if (tg.dataset.book) { startSession(tg.dataset.book, "standard"); return; }
    if (tg.dataset.world && !tg.dataset.act) { renderWorld(tg.dataset.world); show("screen-world"); return; }
    if (tg.dataset.story) { closeSheet(); startSession(tg.dataset.story, "standard"); return; }
    // Antwort-Option
    if (tg.dataset.opt != null) { if (!tg.disabled) answer(parseInt(tg.dataset.opt, 10)); return; }
    // Metalldetektor-Stelle
    if (tg.dataset.spot != null) { if (!tg.disabled) detectorTap(parseInt(tg.dataset.spot, 10)); return; }

    // Aktionen
    var act = tg.dataset.act;
    if (act && parentAction(act, tg)) return;
    switch (act) {
      case "switch": leaveProfile(); break;
      case "poke": pokeMascot(tg); break;
      case "mascots": renderMascots(); show("screen-mascots"); ignoreTapsUntil = Date.now() + 400; break;
      case "mascots-back": keepMascot(); break;
      case "close": closeSheet(); break;
      case "collection": collectionSheet(); ignoreTapsUntil = Date.now() + 400; break;
      case "discover": discoverSheet(); ignoreTapsUntil = Date.now() + 400; break;
      case "home": closeSheet(); renderHome(); show("screen-home"); break;
      case "world": renderWorld(tg.dataset.world); show("screen-world"); break;
      case "books": renderBooks(); show("screen-world"); break;
      case "book-credits": creditsSheet(tg.dataset.id); ignoreTapsUntil = Date.now() + 400; break;
      case "page-back":
        if (session && session.story.book && session.si > 0) {
          session.si--;
          ignoreTapsUntil = Date.now() + 400;
          renderPage();
        }
        break;
      case "toTasks":
        if (session.story.book) stopSpeech();
        if (session.mode !== "practice") {
          recordUnit({ k: "r", sec: session.si, sup: session.track.sup.slice() });
          session.sectionEasy = session.track.sup.indexOf("easy") >= 0;
          session.track = ReadingLog.newTrack();
        }
        session.phase = "tasks"; session.ti = 0;
        ignoreTapsUntil = Date.now() + 400;
        if (!(session.story.sections[session.si].tasks || []).length) nextSection();
        else renderTask();
        break;
      case "speak":
        ReadingLog.mark(session.track, "audio");
        speak(sectionDisplayText(session.story.sections[session.si]));
        if (session.story.book) startMusic();
        break;
      case "music":
        state.music = !state.music; save();
        if (state.music) startMusic(); else stopMusic();
        tg.outerHTML = musicButtonHtml();          // sin repintar la página: cortaría la voz
        break;
      case "toggleEasy": {
        var s0 = session.story.sections[session.si];
        session.easyText = !useEasy(s0);
        renderSection();
        break;
      }
      case "speakword": speak(decodeURIComponent(tg.dataset.w)); break;
      case "joker":
        if (state.timers === false) break;
        if (session.jokers > 0) { session.jokers--; session.timeLeft += JOKER_SECONDS; updateTimer(); toast(t("jokerUsed"), "stopwatch");
          if (session.phase === "read") {                      // sin perder el sitio en el texto
            var at = $(".lesson-scroll").scrollTop; renderSection(); $(".lesson-scroll").scrollTop = at; updateMore();
          } else renderTask(); }
        else toast(t("noJoker"));
        break;
      case "practice": renderPracticeList(); show("screen-world"); break;
      case "practice-listen": practiceListen(); break;
      case "practice-hear":
        if (session && session.mode === "practice") {
          hearAloud(session.sents[session.sn]);
          if (!session.sentClosed) { ReadingLog.mark(session.track, "audio"); keepPractice(); }
        }
        break;
      case "practice-word": if (session && session.mode === "practice") askWord(tg); break;
      case "practice-next": if (session && session.mode === "practice") practiceNext(); break;
      case "practice-go":
        if (session && session.mode === "practice" && !session.sentClosed) {
          cancelListening(); completeSentence("next");
          if (Recognizer.isSupported()) { practiceNext(); ignoreTapsUntil = Date.now() + 400; }   // sin reconocedor, «Siguiente» como antes
        }
        break;
      case "practice-adult-next":
        if (session && session.mode === "practice") { cancelListening(); completeSentence("adult"); }
        break;
      case "practice-pause-save": savePracticePause(); break;
      case "practice-pause-go": renderPracticeSentence(); break;
      case "practice-review": startReview(); break;
      case "review-hear": if (reviewState) hearAloud(reviewState.words[reviewState.i]); break;
      case "review-next": reviewNext(); break;
      case "lessons": renderLessonList(); show("screen-world"); break;
      case "lesson-next": case "lesson-parts": case "lesson-hear": case "lesson-read": case "lesson-hard": case "lesson-done":
        lessonAction(tg.dataset.act); break;
      case "route": openRoute(); break;
      case "route-continue": continueRoute(); break;
      case "route-pause": keepPractice(); stopPracticeListening(); stopSpeech(); renderHome(); show("screen-home"); break;
      case "route-help": routeHelp(tg.dataset.help); break;
      case "keys-start": startFromKeywords(); break;
      case "keys-hear": if (session && session.keys) hearAloud(session.keys[+tg.dataset.i].word); break;
      case "peek-text": peekText(); break;
      case "ask-hear": askHear(); break;
      case "review-read": reviewAnswer(true); break;
      case "review-later": reviewAnswer(false); break;
      case "quit": keepPractice(); stopTimer(); stopPracticeListening(); stopSpeech(); renderHome(); show("screen-home"); break;
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeSheet(); return; }
    if (e.key === "Enter" && e.target && e.target.id === "lock-answer") {
      var b = $('[data-act="lock-submit"]'); if (b) b.click();
    }
  });
  document.addEventListener("scroll", updateMore, true);      // «scroll» no burbujea: en captura
  window.addEventListener("resize", updateMore);
  document.addEventListener("visibilitychange", function () { if (document.hidden) { cancelListening(); stopMusic(); } });
  // Overlay-Hintergrund schliesst Sheet
  overlay.addEventListener("click", function (e) { if (e.target === overlay && Date.now() >= ignoreTapsUntil) closeSheet(); });

  /* ---------- Lookups ---------- */
  function findWorld(id) { return worlds().filter(function (w) { return w.id === id; })[0]; }
  function findStory(id) {
    var list = worlds().concat([booksWorld]);
    for (var i = 0; i < list.length; i++) {
      var w = list[i];
      for (var j = 0; j < w.stories.length; j++) if (w.stories[j].id === id) return { world: w, story: w.stories[j] };
    }
    return null;
  }

  /* ============================================================
     INIT
     ============================================================ */
  function init() {
    try { localStorage.removeItem(Profiles.LEGACY_KEY); } catch (e) {}
    applyPrefs();
    syncEngine();
    renderProfiles();
    show("screen-profiles");
  }
  init();

  // Fuer Tests / Konsole zugaenglich machen
  window.LeseAbenteuer = { state: function () { return state; }, CONTENT: CONTENT, estimateStoryMinutes: estimateStoryMinutes, sectionSeconds: sectionSeconds,
    Recognizer: Recognizer, Practice: Practice, Profiles: Profiles, Tasks: Tasks, store: function () { return store; },
    enterProfile: enterProfile, leaveProfile: leaveProfile, session: function () { return session; }, startPractice: startPractice, parentSheet: parentSheet,
    musicPlaying: function () { return !musicEl.paused && musicEl.src !== SILENT_WAV; } };
})();
