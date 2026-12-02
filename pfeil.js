/* DU-O · Pfeile für die Aufbau-Animation: zwei Pfeile nach außen, die sich mit dem Zerlegen aufbauen. */
window.DUO_aufbauPfeile = function (box, W) {
  var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1600 900'); svg.setAttribute('preserveAspectRatio', 'none');
  svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transition:opacity .6s';
  box.appendChild(svg);
  var pfade = [];
  function pfeil(x0, x1, y) {
    var g = document.createElementNS(NS, 'g'), dir = x1 > x0 ? 1 : -1, kopf = 30;
    [['#fff', 15], ['#E9551F', 8]].forEach(function (st) {
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', 'M' + x0 + ' ' + y + ' L' + (x1 - dir * kopf * 0.5) + ' ' + y);
      p.setAttribute('stroke', st[0]); p.setAttribute('stroke-width', st[1]); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('fill', 'none');
      var L = Math.abs(x1 - x0); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; p._L = L;
      var h = document.createElementNS(NS, 'path');
      h.setAttribute('d', 'M' + x1 + ' ' + y + ' L' + (x1 - dir * kopf) + ' ' + (y - kopf * 0.62) + ' L' + (x1 - dir * kopf) + ' ' + (y + kopf * 0.62) + 'Z');
      h.setAttribute('fill', st[0]); h.setAttribute('stroke', st[0]); h.setAttribute('stroke-width', st[1] > 10 ? 7 : 0); h.setAttribute('stroke-linejoin', 'round'); h.style.opacity = 0;
      g.appendChild(p); g.appendChild(h); pfade.push({ p: p, h: h });
    });
    svg.appendChild(g);
  }
  fetch((W || '') + 'img/explo/punkte.json').then(function (r) { return r.json(); }).then(function (P) {
    var mx = (P.Kern[0] + P.Schale[0]) / 2 * 1600, y = 0.84 * 900;
    pfeil(mx - 40, P.Kissen[0] * 1600 - 30, y);
    pfeil(mx + 40, Math.max(P.Kugellager[0], P.Lagerdeckel[0]) * 1600 + 40, y);
  }).catch(function () {});
  var aus = null;
  return {
    setze: function (v) {
      clearTimeout(aus); svg.style.opacity = 1;
      pfade.forEach(function (o) { o.p.style.strokeDashoffset = o.p._L * (1 - v); o.h.style.opacity = v > 0.92 ? 1 : 0; });
      if (v >= 1) aus = setTimeout(function () { svg.style.opacity = 0; }, 1400);
    }
  };
};
