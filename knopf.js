/* DU-O · Handy als Knopf. window.KNOPF = 1 oder 2 (gesetzt in /1/ bzw. /2/). */
(function () {
  var K = window.KNOPF, ANDERER = K === 1 ? 2 : 1;
  var $ = function (i) { return document.getElementById(i); };
  var haelt = false, seit = 0, takt = null, andererHaelt = false, offen = false;

  function status(a, b) { $('status').innerHTML = a + (b ? '<span class="grau">' + b + '</span>' : ''); }
  function grundtext() { status('Gedrückt halten.', 'Öffnet nur, wenn Knopf ' + ANDERER + ' gleichzeitig drückt.'); }

  function druecken(e) {
    if (e) e.preventDefault();
    if (offen || haelt) return;
    haelt = true; seit = Date.now(); $('knopf').classList.add('halt');
    if (navigator.vibrate) navigator.vibrate(30);
    DUO.senden('halten', { k: K });
    takt = setInterval(function () { DUO.senden('halten', { k: K }); aktualisieren(); }, 250);
    aktualisieren();
  }
  function loslassen() {
    if (!haelt) return;
    haelt = false; clearInterval(takt); $('knopf').classList.remove('halt');
    DUO.senden('los', { k: K }); if (!offen) grundtext();
  }
  function aktualisieren() {
    if (offen || !haelt) return;
    if (andererHaelt) status('Knopf ' + ANDERER + ' drückt auch.', 'Festhalten …');
    else if (Date.now() - seit > 1600) status('Dir fehlt jemand.', 'Such dir jemanden mit Knopf ' + ANDERER + '.');
    else status('Hältst du …', '');
  }
  function zeigeOffen(an) {
    offen = an; document.body.classList.toggle('ist-offen', an);
    if (an) { loslassen(); if (navigator.vibrate) navigator.vibrate([60, 80, 60]); }
    else grundtext();
  }

  var el = $('knopf');
  el.addEventListener('pointerdown', druecken);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { el.addEventListener(ev, loslassen); });
  el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) loslassen(); });

  DUO.start(function (thema, m) {
    if (thema === 'knoepfe') { andererHaelt = !!m['k' + ANDERER]; $('anderer').classList.toggle('an', andererHaelt); aktualisieren(); }
    if (thema === 'status') {
      if (m.t && Date.now() - m.t > 60000 && m.s !== 'zu') return;   // veraltete Meldung
      if (m.s === 'oeffnet' || m.s === 'offen') { if (!offen) zeigeOffen(true); }
      if (m.s === 'zu') { if (offen) zeigeOffen(false); }
    }
  }, function (n) {
    $('netz').classList.toggle('ok', n > 0);
    if (n === 0 && !offen) status('Verbinde …', 'Falls es nicht klappt: die Knöpfe direkt am iPad nutzen.');
    else if (!haelt && !offen) grundtext();
  });
  setInterval(function () { DUO.senden('da', { k: K }); }, 2000);
  status('Verbinde …', '');
})();
