/* DU-O · iPad-Ablauf
   Zwei Videos:  V = film.mp4  (Film mit Pfeilen + Geräuschen, 12,24 s)
                 Z = zu.mp4    (0–3,2 s Film rückwärts + Schließgeräusche · 3,2–6,0 s Logo-Abspann mit Ton)
   Interaktiv:   Film läuft rein, hält bei PAUSE → beide drücken → Film bis zum Ende → Abspann → Überblendung ins
                 Menü-Ruhebild → Wahl am Handy: Kugel erscheint wieder, Aktion läuft → Menü …
                 Schließen: offene Kugel → beide drücken → rückwärts zu + Abspann → warten.
   Alle Sprünge laufen über Blenden; V hält bildgenau bei PAUSE (requestVideoFrameCallback).
   Jeder Übergang bekommt eine Laufnummer – alte, noch wartende Rückrufe verfallen dadurch. */
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var V = $('film'), Z = $('zu'), B = $('blende');
  var PAUSE = 4.24, ZU_ABSPANN = 3.2, HALTEN = 1200, BLENDE = 340, BILD = 1 / 25;
  var KNOPF = { 1: [0.4537, 0.6682], 2: [0.5023, 0.3646] };
  var WARTEN_MAX = 45000, MENUE_MAX = 75000;
  var modus = 'interaktiv', z = 'start', vorPause = 'intro', wartetSeit = 0, aktiv = 0, lauf = 0;
  var knopf = { 1: { handy: 0, touch: false, da: 0 }, 2: { handy: 0, touch: false, da: 0 } };
  var gemeldet = null;
  window.DUO_ZUSTAND = function () { return z; };
  window.DUO_DEBUG = function () { return { z: z, modus: modus, v: V.currentTime, vPaused: V.paused, zu: Z.currentTime, zuPaused: Z.paused, zuSichtbar: Z.classList.contains('an'), blende: B.classList.contains('an'), ebene: (document.querySelector('.ebene.an') || {}).id || '', lauf: lauf }; };

  function haelt(k) { return knopf[k].touch || (Date.now() - knopf[k].handy < 900); }
  function hinweis(a, b) { $('h1').textContent = a || ''; $('h2').textContent = b || ''; $('hinweis').classList.toggle('an', !!a); }
  function ebene(name) { ['menu', 'aufbau', 'infos'].forEach(function (n) { $('v-' + n).classList.toggle('an', n === name); }); }
  function titel(t) { $('titel').textContent = t || ''; $('titel').classList.toggle('an', !!t); }
  function ansicht(v) { DUO.senden('ansicht', { v: v }, true); }
  function aktivesVideo() { return Z.classList.contains('an') ? Z : V; }
  function melde() { DUO.senden('ipad', { z: z, m: modus, t: +aktivesVideo().currentTime.toFixed(1) }, true); }
  function setze(n) { z = n; document.body.className = 'z-' + n; melde(); }
  function spiel(el) { var p = el.play(); if (p && p.catch) p.catch(function () {}); return p; }
  function ende() { return Math.max(0, (V.duration || 12.24) - 0.02); }   // letztes Bild, ohne 'ended' auszulösen

  // ---------- Werkzeuge für saubere Übergänge
  function einmal(cb) { var f = false; return function () { if (!f) { f = true; cb(); } }; }
  function naechsterFrame(el, cb, max) {            // cb, sobald el ein neues Bild zeigt
    var f = einmal(cb);
    if (el.requestVideoFrameCallback) el.requestVideoFrameCallback(function () { f(); });
    else el.addEventListener('playing', function h() { el.removeEventListener('playing', h); requestAnimationFrame(function () { requestAnimationFrame(f); }); });
    setTimeout(f, max || 300);
  }
  function seekDann(el, t, cb) {                    // springen, cb wenn das Bild wirklich da ist
    var f = einmal(cb);
    if (Math.abs(el.currentTime - t) < 0.005 && el.readyState >= 2) { requestAnimationFrame(f); return; }
    el.addEventListener('seeked', function h() { el.removeEventListener('seeked', h); requestAnimationFrame(function () { requestAnimationFrame(f); }); });
    try { el.currentTime = t; } catch (x) { f(); }
    setTimeout(f, 800);
  }
  function blende(mitte, dann) {                    // zu → mitte(fertig) → auf → dann()
    var my = lauf; B.classList.add('an');
    setTimeout(function () {
      if (my !== lauf) return;
      mitte(einmal(function () {
        if (my !== lauf) return;
        B.classList.remove('an'); if (dann) dann();
      }));
    }, BLENDE);
  }
  function zWeg() { Z.classList.remove('an'); Z.pause(); Z.onended = null; }
  function bAnSofort() { B.style.transition = 'none'; B.classList.add('an'); void B.offsetWidth; B.style.transition = ''; }
  function unterDerEbene(my, fn) { setTimeout(function () { if (my === lauf) fn(); }, 560); }   // erst wenn eine Ebene deckt

  // ---------- Ringe auf den Knöpfen
  function lageRinge() {
    var vw = V.videoWidth || 1280, vh = V.videoHeight || 960, W = innerWidth, H = innerHeight;
    var s = Math.max(W / vw, H / vh), dx = (W - vw * s) / 2, dy = (H - vh * s) / 2;
    [1, 2].forEach(function (k) {
      var x = dx + KNOPF[k][0] * vw * s, y = dy + KNOPF[k][1] * vh * s;
      ['r', 't'].forEach(function (p) { $(p + k).style.left = x + 'px'; $(p + k).style.top = y + 'px'; });
    });
  }
  addEventListener('resize', lageRinge); V.addEventListener('loadedmetadata', lageRinge);

  // ---------- Aufbau: Regler-Glättung + Animation
  var ziel = 0, ist = 0, gezeigt = -1, EX_N = 48, exBilder = [];
  for (var j = 1; j <= EX_N; j++) { var e = new Image(); e.src = '../img/explo/e_' + String(j).padStart(2, '0') + '.jpg'; exBilder.push(e); }
  function zeigeAufbau(v) { var i = Math.round(v * (EX_N - 1)); if (i !== gezeigt) { gezeigt = i; $('exImg').src = exBilder[i].src; } $('exLabels').style.opacity = Math.max(0, (v - .85) / .15); }
  fetch('../img/explo/punkte.json').then(function (r) { return r.json(); }).then(function (P) {
    var T = { Kissen: 'Kissen', Deckel: 'Deckel · Birke', Kern: 'EPP-Kern', Verschluss: 'Verschluss', Schale: 'Schale · Alu 1,5 mm', 'Fußring': 'Fußring Ø 150', Kugellager: 'Kugellager' };
    var unten = { Deckel: 1, Verschluss: 1, 'Fußring': 1 };
    Object.keys(T).forEach(function (k) { if (!P[k]) return; var s = document.createElement('span'); s.textContent = T[k]; s.style.left = P[k][0] * 100 + '%'; s.style.top = P[k][1] * 100 + '%'; if (unten[k]) s.className = 'u'; $('exLabels').appendChild(s); });
  }).catch(function () {});
  zeigeAufbau(0);
  (function schleife() {
    var d = ziel - ist; if (Math.abs(d) >= 0.0005) { ist += d * 0.22; zeigeAufbau(ist); }
    requestAnimationFrame(schleife);
  })();
  var exLauf = null;
  function aufbauAnimation() {
    cancelAnimationFrame(exLauf); ist = ziel = 0; zeigeAufbau(0); var t0 = performance.now(), D = 2600;
    (function schritt(t) { var u = Math.min(1, (t - t0) / D), e = u * u * (3 - 2 * u); ist = ziel = e; zeigeAufbau(e); if (u < 1) exLauf = requestAnimationFrame(schritt); })(t0);
  }

  // ---------- Bildgenaues Anhalten bei PAUSE
  function pruefe(t) {
    if (z === 'intro' && modus === 'interaktiv' && t >= PAUSE - 1.5 * BILD) {
      V.pause(); if (Math.abs(V.currentTime - PAUSE) > 0.002) V.currentTime = PAUSE;
      warten();
    }
  }
  (function wache() {
    if (V.requestVideoFrameCallback) V.requestVideoFrameCallback(function (now, meta) { pruefe(meta.mediaTime); wache(); });
    else requestAnimationFrame(function () { if (!V.paused) pruefe(V.currentTime); wache(); });
  })();
  V.addEventListener('timeupdate', function () { if (!V.paused) pruefe(V.currentTime); });   // Sicherheitsnetz

  // ---------- Z abspielen (rückwärts zu + Abspann, oder nur Abspann)
  function spieleZ(start, fertig) {
    var my = ++lauf;
    function los() {
      if (my !== lauf) return;
      Z.onended = function () { if (my !== lauf) return; setTimeout(function () { if (my === lauf) fertig(); }, HALTEN); };
      spiel(Z);
      var zeigen = einmal(function () { if (my !== lauf) return; Z.classList.add('an'); B.classList.remove('an'); V.pause(); });
      naechsterFrame(Z, zeigen, 300);
      (function laeuft() {     // Safari meldet Bilder unsichtbarer Videos nicht → zeigen, sobald Z wirklich weiterläuft
        if (my !== lauf) return;
        if (!Z.paused && Z.currentTime - start > 0.012) return zeigen();
        requestAnimationFrame(laeuft);
      })();
    }
    Z.pause(); seekDann(Z, start, los);
  }

  // ---------- Zustände
  function vonVorn() {
    ++lauf; ebene(null); titel(''); hinweis(''); setze('intro'); ansicht('knopf');
    blende(function (fertig) { zWeg(); V.pause(); seekDann(V, 0, fertig); }, function () { spiel(V); seekDann(Z, 0, function () {}); });
  }
  function warten() { ++lauf; B.classList.remove('an'); ebene(null); titel(''); setze('warten'); wartetSeit = Date.now(); ansicht('knopf'); }
  function oeffnen() {
    if (z !== 'warten' && z !== 'intro') return;
    ++lauf; B.classList.remove('an'); setze('oeffnen'); hinweis(''); ansicht('oeffnet'); spiel(V);
  }
  function menue() {          // Ruhebild: Ebene blendet über das, was gerade läuft; darunter wird aufgeräumt
    var my = ++lauf; ebene('menu'); titel(''); hinweis(''); setze('menu'); aktiv = Date.now(); ansicht('menu');
    unterDerEbene(my, function () { zWeg(); Z.currentTime = 0; B.classList.remove('an'); V.pause(); if (Math.abs(V.currentTime - ende()) > 0.05) V.currentTime = ende(); });
  }
  function nachAbspannInsMenue() { menue(); }
  function zeigeAnsicht(v) {
    aktiv = Date.now();
    if (v === 'menu') return menue();
    if (v === 'aufbau' || v === 'infos') {
      var my = ++lauf; setze(v); ebene(v); hinweis(''); titel(v === 'aufbau' ? 'Aufbau' : '');
      unterDerEbene(my, function () { zWeg(); B.classList.remove('an'); V.pause(); V.currentTime = ende(); });
      if (v === 'aufbau') aufbauAnimation();
    }
    if (v === 'film') {        // Menü → Grau → Film von vorn (mit Ton) → Abspann → Menü
      ++lauf; setze('film'); titel(''); hinweis('');
      if (document.querySelector('.ebene.an')) bAnSofort();
      ebene(null);
      blende(function (fertig) { zWeg(); V.pause(); seekDann(V, 0, fertig); },
             function () { spiel(V); Z.currentTime = ZU_ABSPANN; });
    }
    if (v === 'schliessen') {  // Ebene geht weg → die offene Kugel steht wieder da
      var my2 = ++lauf; setze('schliessen'); titel(''); Z.currentTime = 0;
      var laeuft = !V.paused || Z.classList.contains('an');
      if (laeuft) { V.pause(); Z.pause(); if (document.querySelector('.ebene.an')) bAnSofort(); ebene(null); blende(function (fertig) { zWeg(); seekDann(V, ende(), fertig); }); }
      else { ebene(null); if (Math.abs(V.currentTime - ende()) > 0.05) V.currentTime = ende(); }
      setTimeout(function () { if (my2 === lauf || z === 'schliessen') hinweis('Gemeinsam schließen.', 'Beide gleichzeitig drücken'); }, 450);
    }
    ansicht(v);
  }
  function zumachen() {      // rückwärts zu → Abspann mit Ton → Logo halten → Blende → warten
    ebene(null); titel(''); hinweis(''); setze('abspann'); ansicht('knopf');
    spieleZ(0, function () {
      blende(function (fertig) { zWeg(); seekDann(V, PAUSE, fertig); }, function () { warten(); seekDann(Z, 0, function () {}); });
    });
  }

  V.addEventListener('ended', function () {
    if (z === 'film') return spieleZ(ZU_ABSPANN, nachAbspannInsMenue);               // Film von vorn → Abspann → Menü
    if (z !== 'intro' && z !== 'oeffnen') return;
    setze('abspann');
    if (modus === 'interaktiv') return spieleZ(ZU_ABSPANN, nachAbspannInsMenue);   // nach dem Öffnen: einmal komplett mit Abspann
    spieleZ(0, vonVorn);                                                             // Auto-Schleife: Film → zu + Abspann → Film
  });

  // ---------- Takt: Knöpfe, Zeitlimits
  setInterval(function () {
    if (z === 'start') return;
    var h1 = haelt(1), h2 = haelt(2);
    [1, 2].forEach(function (k) {
      var h = k === 1 ? h1 : h2, da = Date.now() - knopf[k].da < 6000;
      $('r' + k).classList.toggle('halt', h); $('p' + k).classList.toggle('an', h);
      $('s' + k).classList.toggle('halt', h); $('s' + k).classList.toggle('da', da && !h);
      $('st' + k).textContent = h ? 'drückt' : (da ? '✓ verbunden – drücken' : 'QR-Code ' + (k === 1 ? 'links' : 'rechts') + ' scannen');
    });
    var ms = (h1 ? '1' : '') + (h2 ? '2' : '');
    if (ms !== gemeldet) { gemeldet = ms; DUO.senden('knoepfe', { k1: h1, k2: h2 }); }
    if (z === 'warten') {
      if (h1 && h2) return oeffnen();
      if (h1 || h2) hinweis('Knopf ' + (h1 ? 1 : 2) + ' drückt.', 'Jetzt Knopf ' + (h1 ? 2 : 1) + ' – gleichzeitig!');
      else hinweis('');
      if (Date.now() - wartetSeit > WARTEN_MAX) vonVorn();
    }
    if (z === 'schliessen' && h1 && h2) return zumachen();
    if (['menu', 'aufbau', 'film', 'infos', 'schliessen'].indexOf(z) >= 0 && Date.now() - aktiv > MENUE_MAX) zumachen();
  }, 100);
  setInterval(function () { if (z !== 'start') melde(); }, 2000);

  // Touch direkt auf den leuchtenden Knöpfen (zwei Finger)
  var finger = {};
  [1, 2].forEach(function (k) {
    var el = $('t' + k);
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); finger[e.pointerId] = k; knopf[k].touch = true; try { el.setPointerCapture(e.pointerId); } catch (x) {} });
    var los = function (e) { if (finger[e.pointerId] === k) { delete finger[e.pointerId]; knopf[k].touch = Object.keys(finger).some(function (p) { return finger[p] === k; }); } };
    el.addEventListener('pointerup', los); el.addEventListener('pointercancel', los); el.addEventListener('lostpointercapture', los);
  });

  DUO.start(function (thema, m) {
    var k = Number(m.k);
    if (thema === 'halten' && (k === 1 || k === 2)) { knopf[k].handy = Date.now(); knopf[k].da = Date.now(); }
    if (thema === 'da' && (k === 1 || k === 2)) knopf[k].da = Date.now();
    if (thema === 'los' && (k === 1 || k === 2)) knopf[k].handy = 0;
    if (thema === 'wahl' && m.v && ['menu', 'aufbau', 'film', 'infos', 'schliessen'].indexOf(z) >= 0) zeigeAnsicht(m.v);
    if (thema === 'regler' && m.typ === 'aufbau') {
      aktiv = Date.now(); cancelAnimationFrame(exLauf);
      ziel = Math.max(0, Math.min(1, +m.v));
      DUO.senden('regler_ist', { k: k, typ: m.typ, v: m.v });
    }
    if (thema === 'modus' && m.m) {
      modus = m.m;
      if (modus === 'auto' && ['warten', 'menu', 'aufbau', 'film', 'infos', 'schliessen'].indexOf(z) >= 0) vonVorn();
      melde();
    }
    if (thema === 'befehl' && z !== 'start') {
      if (m.c === 'neustart') vonVorn();
      if (m.c === 'oeffnen') oeffnen();
      if (m.c === 'pause' && z !== 'pause') { vorPause = z; aktivesVideo().pause(); setze('pause'); }
      if (m.c === 'weiter' && z === 'pause') { setze(vorPause); if (vorPause !== 'warten' && vorPause !== 'menu') spiel(aktivesVideo()); }
    }
  }, function (n) { $('netz').classList.toggle('ok', n > 0); if (n > 0 && z !== 'start') melde(); });

  // ---------- Vorladen: Safari auf dem iPad lädt Videos sonst erst beim Abspielen → Ruckeln am Anfang.
  // Beide Videos komplett als Blob in den Speicher (zusammen ~3 MB), dann erst „Antippen zum Starten“.
  var bereit = false, gestartet = false;
  function vorladen(el, url) {
    return fetch(url).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
      .then(function (b) { el.src = URL.createObjectURL(b); }, function () { el.src = url; })
      .then(function () {
        el.load();
        return new Promise(function (ok) {
          if (el.readyState >= 4) return ok();
          el.addEventListener('canplaythrough', ok, { once: true }); el.addEventListener('error', ok, { once: true }); setTimeout(ok, 8000);
        });
      });
  }
  function startBereit() { if (bereit) return; bereit = true; $('start').classList.remove('laedt'); $('startText').textContent = 'Antippen zum Starten'; }
  Promise.all([vorladen(V, '../video/film.mp4'), vorladen(Z, '../video/zu.mp4')]).then(startBereit);
  setTimeout(startBereit, 12000);   // Sicherheitsnetz bei sehr langsamem Netz

  function starten() {
    if (!bereit || gestartet) return; gestartet = true; lageRinge();
    // Ton freischalten – beides in der Nutzergeste. Z kurz an/aus (sein Anfang ist stumm), V startet direkt den Film.
    Z.muted = false; Z.volume = 1;
    var p = Z.play(); var stop = function () { Z.pause(); try { Z.currentTime = 0; } catch (x) {} };
    if (p && p.then) p.then(stop, stop); else stop();
    V.muted = false; V.volume = 1;
    ++lauf; ebene(null); titel(''); hinweis(''); setze('intro'); ansicht('knopf');
    if (V.currentTime > 0.01) V.currentTime = 0;
    spiel(V);
    naechsterFrame(V, function () {   // Logo erst wegblenden, wenn das erste Filmbild wirklich läuft
      $('start').classList.add('weg'); setTimeout(function () { $('start').style.display = 'none'; }, 900);
    }, 600);
    if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(function () {});
  }
  $('start').addEventListener('click', starten);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && navigator.wakeLock) navigator.wakeLock.request('screen').catch(function () {}); });
})();
