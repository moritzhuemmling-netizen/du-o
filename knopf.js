/* DU-O · Handy-App für Knopf 1 / 2.
   Ablauf: nur Knopf → (beide gleichzeitig) → Menü → Aufbau / Film / Infos / Schließen. Ansicht und Regler sind mit iPad und dem anderen Handy synchron. */
(function () {
  var K = window.KNOPF, ANDERER = K === 1 ? 2 : 1;
  var $ = function (i) { return document.getElementById(i); };
  var ansicht = 'knopf', haelt = false, takt = null, seit = 0, andererHaelt = false, geoeffnet = false;
  var FILM_N = 87, filmBilder = [];
  for (var i = 1; i <= FILM_N; i++) { var b = new Image(); b.src = '../film/f_' + String(i).padStart(3, '0') + '.jpg'; filmBilder.push(b); }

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
    b.addEventListener('click', function () { DUO.senden('wahl', { k: K, v: b.dataset.v }); zeige(b.dataset.v); });
  });

  // ---------- Regler (Aufbau, Film) – lokal anzeigen, ans iPad senden (gedrosselt)
  var letzt = 0, ausstehend = null;
  function sende(typ, v) {
    ausstehend = { typ: typ, v: v };
    if (Date.now() - letzt > 60) { DUO.senden('regler', { k: K, typ: typ, v: v }); letzt = Date.now(); ausstehend = null; }
  }
  setInterval(function () { if (ausstehend) { DUO.senden('regler', { k: K, typ: ausstehend.typ, v: ausstehend.v }); letzt = Date.now(); ausstehend = null; } }, 80);
  var EX_N = 48, exBilder = [];
  for (var j = 1; j <= EX_N; j++) { var e = new Image(); e.src = '../img/explo/e_' + String(j).padStart(2, '0') + '.jpg'; exBilder.push(e); }
  function exSetze(v) { $('exImg').src = exBilder[Math.round(v * (EX_N - 1))].src; }
  function filmSetze(v) { $('wischBild').src = filmBilder[Math.round(v * (FILM_N - 1))].src; }
  $('exRegler').addEventListener('input', function () { var v = this.value / 1000; exSetze(v); sende('aufbau', v); });
  $('filmRegler').addEventListener('input', function () { var v = this.value / 1000; filmSetze(v); sende('film', v); });
  var w = $('wisch'), wx = null, wv = 0;
  w.addEventListener('pointerdown', function (e) { wx = e.clientX; wv = $('filmRegler').value / 1000; try { w.setPointerCapture(e.pointerId); } catch (x) {} });
  w.addEventListener('pointermove', function (e) { if (wx === null) return; var v = Math.max(0, Math.min(1, wv + (e.clientX - wx) / w.clientWidth * 0.9)); $('filmRegler').value = v * 1000; filmSetze(v); sende('film', v); });
  ['pointerup', 'pointercancel'].forEach(function (ev) { w.addEventListener(ev, function () { wx = null; }); });
  filmSetze(0); exSetze(0);

  // ---------- Nachrichten
  DUO.start(function (thema, m) {
    if (thema === 'knoepfe') { andererHaelt = !!m['k' + ANDERER]; ['du', 'du2'].forEach(function (id) { $(id).classList.toggle('an', andererHaelt); }); texte(); }
    if (thema === 'ansicht' && m.v) {
      if (m.t && Date.now() - m.t > 120000 && m.v !== 'knopf') return;
      geoeffnet = m.v !== 'knopf' && m.v !== 'oeffnet';
      if (m.v === 'oeffnet') { geoeffnet = true; texte(); return; }
      zeige(m.v);
      if (m.v === 'knopf') { geoeffnet = false; texte(); }
    }
    if (thema === 'regler_ist' && Number(m.k) !== K) {
      if (m.typ === 'aufbau') { $('exRegler').value = m.v * 1000; exSetze(m.v); }
      if (m.typ === 'film') { $('filmRegler').value = m.v * 1000; filmSetze(m.v); }
    }
  }, function (n) { $('netz').classList.toggle('ok', n > 0); });
  setInterval(function () { DUO.senden('da', { k: K }); }, 2000);
  texte();
})();
