/* DU-O · Handy-App für Knopf 1 / 2.
   Ablauf: nur Knopf → (beide gleichzeitig) → Menü → Aufbau / Film / Infos / Schließen. Ansicht und Regler sind mit iPad und dem anderen Handy synchron. */
(function () {
  var K = window.KNOPF, ANDERER = K === 1 ? 2 : 1;
  var $ = function (i) { return document.getElementById(i); };
  var HF = $('handyFilm');
  var ansicht = 'knopf', haelt = false, takt = null, seit = 0, andererHaelt = false, geoeffnet = false;

  function zeige(v) {
    if (v === ansicht) return; ansicht = v;
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('an', s.id === 's-' + v); });
    loslassen();
  }

  // ---------- Knopf halten (gleiches Verhalten zum Öffnen und Schließen)
  function druecken(e) {
    if (e) e.preventDefault(); if (haelt) return;
    haelt = true; seit = Date.now(); setzeKnopf(true);
    if (navigator.vibrate) navigator.vibrate(25);
    DUO.senden('halten', { k: K }); takt = setInterval(function () { DUO.senden('halten', { k: K }); texte(); }, 250); texte();
  }
  function loslassen() {
    if (!haelt) return; haelt = false; clearInterval(takt); setzeKnopf(false); DUO.senden('los', { k: K }); texte();
  }
  function setzeKnopf(an) {
    ['knopf', 'knopf2'].forEach(function (id) { $(id).classList.toggle('halt', an); });
    ['fassung', 'fassung2'].forEach(function (id) { $(id).classList.toggle('halt', an); });
    ['ich', 'ich2'].forEach(function (id) { $(id).classList.toggle('an', an); });
  }
  function texte() {
    var zu = ansicht === 'schliessen';
    var a = zu ? $('z1b') : $('z1'), b = zu ? $('z2b') : $('z2');
    if (geoeffnet && !zu) { a.textContent = 'Geöffnet.'; b.textContent = ''; return; }
    if (haelt && andererHaelt) { a.textContent = zu ? 'Schließt …' : 'Gemeinsam!'; b.textContent = 'Schaut aufs iPad.'; }
    else if (haelt && Date.now() - seit > 1500) { a.textContent = 'Fehlt noch jemand.'; b.textContent = 'Knopf ' + ANDERER + ' muss gleichzeitig drücken.'; }
    else if (haelt) { a.textContent = 'Halten …'; b.textContent = ''; }
    else if (andererHaelt) { a.textContent = 'Jetzt du!'; b.textContent = 'Knopf ' + ANDERER + ' drückt gerade.'; }
    else { a.textContent = zu ? 'Gemeinsam schließen.' : 'Drück mich.'; b.textContent = zu ? 'Beide gleichzeitig drücken.' : 'Gleichzeitig mit Knopf ' + ANDERER + '.'; }
  }
  ['knopf', 'knopf2'].forEach(function (id) {
    var el = $(id);
    el.addEventListener('pointerdown', druecken);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { el.addEventListener(ev, loslassen); });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) loslassen(); });

  // ---------- Menü und Zurück
  document.querySelectorAll('[data-v]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.dataset.v === 'film') { HF.muted = false; filmStart(); }   // in der Geste starten → Ton erlaubt
      DUO.senden('wahl', { k: K, v: b.dataset.v, neu: !!b.dataset.neu }); zeige(b.dataset.v);
    });
  });

  // ---------- Aufbau-Animation (Bildfolge 0 → zerlegt) und Film von vorn – gestartet vom iPad, synchron auf beiden Handys
  var EX_N = 48, exBilder = [], exLauf = null;
  for (var j = 1; j <= EX_N; j++) { var e = new Image(); e.src = '../img/explo/e_' + String(j).padStart(2, '0') + '.jpg'; exBilder.push(e); }
  function exSetze(v) { $('exImg').src = exBilder[Math.round(v * (EX_N - 1))].src; }
  function aufbauStart() {
    if (!window._exPfeile) window._exPfeile = DUO_aufbauPfeile($('exBild'), '../');
    cancelAnimationFrame(exLauf); $('teile').classList.remove('an'); var t0 = performance.now(), D = 2600;
    (function schritt(t) {
      var u = Math.min(1, (t - t0) / D), e2 = u * u * (3 - 2 * u); exSetze(e2); window._exPfeile.setze(e2);
      if (u < 1) exLauf = requestAnimationFrame(schritt); else $('teile').classList.add('an');
    })(t0);
  }
  var filmSeit = 0;
  function filmStart() {   // ohne Geste (anderes Handy) blockt Safari Ton → dann stumm weiter
    if (Date.now() - filmSeit < 3000) return; filmSeit = Date.now();
    try { HF.currentTime = 0; } catch (x) {}
    var p = HF.play(); if (p && p.catch) p.catch(function () { HF.muted = true; HF.play().catch(function () {}); });
  }
  exSetze(0);

  // ---------- Nachrichten
  DUO.start(function (thema, m) {
    if (thema === 'knoepfe') { andererHaelt = !!m['k' + ANDERER]; ['du', 'du2'].forEach(function (id) { $(id).classList.toggle('an', andererHaelt); }); texte(); }
    if (thema === 'ansicht' && m.v) {
      if (m.t && Date.now() - m.t > 120000 && m.v !== 'knopf') return;
      geoeffnet = m.v !== 'knopf' && m.v !== 'oeffnet';
      if (m.v === 'oeffnet') { geoeffnet = true; texte(); return; }
      zeige(m.v);
      if (m.v === 'knopf') { geoeffnet = false; texte(); }
      if (m.v === 'aufbau' && Date.now() - (m.t || 0) < 8000) aufbauStart();
      if (m.v === 'film' && Date.now() - (m.t || 0) < 8000) filmStart();
      if (m.v !== 'film') HF.pause();
    }
  }, function (n) { $('netz').classList.toggle('ok', n > 0); });
  setInterval(function () { DUO.senden('da', { k: K }); }, 2000);
  texte();
})();
