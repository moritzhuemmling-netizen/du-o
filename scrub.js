/* DU-O · Bildfolge mit dem Finger durchschieben (Film im eigenen Tempo) und Explosions-Regler. */
(function () {
  window.DUO_scrub = function (wurzel, anzahl, pfad, regler) {
    var img = wurzel.querySelector('img'), hinweis = wurzel.querySelector('.hinweis');
    var bilder = [], aktuell = 0;
    for (var i = 1; i <= anzahl; i++) { var b = new Image(); b.src = pfad(i); bilder.push(b); }
    function setze(n) {
      n = Math.max(0, Math.min(anzahl - 1, Math.round(n))); if (n === aktuell) return;
      aktuell = n; img.src = bilder[n].src; if (regler) regler.value = n;
    }
    var startX = null, startN = 0;
    wurzel.addEventListener('pointerdown', function (e) { startX = e.clientX; startN = aktuell; if (hinweis) hinweis.style.opacity = 0; try { wurzel.setPointerCapture(e.pointerId); } catch (x) {} });
    wurzel.addEventListener('pointermove', function (e) { if (startX === null) return; setze(startN + (e.clientX - startX) / wurzel.clientWidth * anzahl * 0.9); });
    ['pointerup', 'pointercancel'].forEach(function (ev) { wurzel.addEventListener(ev, function () { startX = null; }); });
    if (regler) { regler.max = anzahl - 1; regler.value = 0; regler.addEventListener('input', function () { if (hinweis) hinweis.style.opacity = 0; setze(+regler.value); }); }
    img.src = bilder[0].src;
    return { setze: setze };
  };

  // Explosion: drei Stufen überblenden (0 / halb / ganz), Beschriftung erscheint bei ganz
  window.DUO_explosion = function (wurzel, regler) {
    var lagen = wurzel.querySelectorAll('img'), labels = wurzel.querySelector('.labels');
    function setze(v) {
      v = Math.max(0, Math.min(1, v));
      lagen[1].style.opacity = Math.min(1, v * 2);          // übereinander gestapelt: 0 → halb → ganz
      lagen[2].style.opacity = Math.max(0, v * 2 - 1);
      if (labels) labels.style.opacity = Math.max(0, (v - .8) * 5);
    }
    regler.addEventListener('input', function () { setze(regler.value / 100); });
    setze(0);
    return { setze: setze };
  };

  // sanftes Einblenden
  document.addEventListener('DOMContentLoaded', function () {
    var els = document.querySelectorAll('.ein');
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('sichtbar'); }); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('sichtbar'); io.unobserve(e.target); } }); }, { threshold: .15 });
    els.forEach(function (e) { io.observe(e); });
  });
})();

/* Erlebnis-Teil verdrahten: Reiter, Explosions-Regler, Film zum Durchschieben */
window.DUO_erleben = function (W) {
  var tabs = document.querySelectorAll('#tabs button');
  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      tabs.forEach(function (x) { x.classList.toggle('an', x === b); });
      document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('an', t.id === 'tab-' + b.dataset.t); });
    });
  });
  DUO_explosion(document.getElementById('explo'), document.getElementById('exploRegler'));
  DUO_scrub(document.getElementById('scrub'), 85, function (i) { return W + 'film/f_' + String(i).padStart(3, '0') + '.jpg'; }, document.getElementById('scrubRegler'));
};
