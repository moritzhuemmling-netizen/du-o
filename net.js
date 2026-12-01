/* DU-O · Verbindung zwischen iPad und Handys über MQTT (zwei öffentliche Broker gleichzeitig, Nachrichten werden entdoppelt). */
(function () {
  var RAUM = 'du-o-oth-k7q2';
  var BROKER = ['wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  var gesehen = [], clients = [], handler = [], statusHandler = null;
  var id = function () { return Math.random().toString(36).slice(2, 10); };

  function verbunden() { return clients.filter(function (c) { return c.connected; }).length; }
  function meldeStatus() { if (statusHandler) statusHandler(verbunden()); }

  window.DUO = {
    RAUM: RAUM,
    start: function (onNachricht, onStatus) {
      handler.push(onNachricht); statusHandler = onStatus || null;
      BROKER.forEach(function (url) {
        var c = mqtt.connect(url, { clientId: 'duo_' + id(), reconnectPeriod: 2500, connectTimeout: 6000, clean: true, keepalive: 20 });
        c.on('connect', function () { c.subscribe('du-o/' + RAUM + '/#'); meldeStatus(); });
        c.on('close', meldeStatus); c.on('offline', meldeStatus); c.on('error', function () { meldeStatus(); });
        c.on('message', function (topic, payload) {
          var m; try { m = JSON.parse(payload.toString()); } catch (e) { return; }
          if (m.id && gesehen.indexOf(m.id) >= 0) return;
          if (m.id) { gesehen.push(m.id); if (gesehen.length > 300) gesehen.shift(); }
          var kurz = topic.replace('du-o/' + RAUM + '/', '');
          handler.forEach(function (h) { h(kurz, m); });
        });
        clients.push(c);
      });
    },
    senden: function (thema, daten, behalten) {
      var m = Object.assign({ id: id(), t: Date.now() }, daten || {});
      var s = JSON.stringify(m);
      clients.forEach(function (c) { if (c.connected) c.publish('du-o/' + RAUM + '/' + thema, s, { qos: 0, retain: !!behalten }); });
    },
    verbunden: verbunden
  };
})();
