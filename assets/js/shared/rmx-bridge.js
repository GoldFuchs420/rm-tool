/*
 * Erweiterung für die Chrome-Extension: bindet die gemeinsame Server-
 * Komponente (assets/js/shared/servers.js – dieselbe, die auch das Popup
 * nutzt) unter dem Header ein und konfiguriert api.js (siehe dortiger
 * Patch: R.configureServer/R.ready) mit genau der EINEN aktiven Verbindung,
 * sobald ein Server erreichbar ist. Welcher Server verbunden ist, entscheidet
 * allein die Server-Komponente (Auto-Connect auf den ersten erreichbaren
 * Server, Wechsel per „Verbinden“-Knopf).
 */
(function () {
  "use strict";
  const R = (window.RMX = window.RMX || {});

  /* RMXServers.authHeaderFor liefert immer einen Basic-Header (ggf. leerer),
     damit die API-Aufrufe hier denselben tragen wie der Erreichbarkeits-
     Probe – überall gleich, und nirgends öffnet Chrome den nativen
     Login-Dialog (siehe assets/js/shared/servers.js). */
  const authHeaderFor = function (s) { return window.RMXServers.authHeaderFor(s); };

  let configured = false;
  let lastActiveId = null;

  function onServerChanged(active) {
    if (document.body) document.body.classList.toggle("rmx-nosrv", !active);
    if (!active) return;
    const wasConfigured = configured;
    const serverChanged = active.id !== lastActiveId;
    lastActiveId = active.id;
    configured = true;
    R.configureServer(active.url, authHeaderFor(active));
    // Ein Wechsel des verbundenen Servers NACH der ersten Konfiguration lädt
    // neu, damit keine Ordner-IDs/Zustand des vorherigen Geräts hängen
    // bleiben. Die allererste Konfiguration braucht das nicht (die noch
    // wartenden Requests laufen einfach jetzt los, siehe api.js).
    if (wasConfigured && serverChanged) location.reload();
  }

  /* Burger-Menü links vom reMarkable-Logo: Liste mit Dateimanager und
     Literatur (Icon + Bezeichnung untereinander). Schließen per Klick
     außerhalb oder Escape. */
  function mountMenu() {
    const burger = document.getElementById("navburger");
    const menu = document.getElementById("navmenu");
    if (!burger || !menu) return;
    burger.addEventListener("click", function (e) {
      e.stopPropagation();
      const open = !menu.hidden;
      menu.hidden = open;
      burger.setAttribute("aria-expanded", open ? "false" : "true");
    });
    document.addEventListener("click", function (e) {
      if (menu.hidden || menu.contains(e.target) || burger.contains(e.target)) return;
      menu.hidden = true;
      burger.setAttribute("aria-expanded", "false");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || menu.hidden) return;
      menu.hidden = true;
      burger.setAttribute("aria-expanded", "false");
    });
  }

  function mount() {
    mountMenu();
    // Als ERSTES Kind von .rmx-container eingehängt (nicht als
    // Geschwister von <main>): dadurch erbt das Panel automatisch
    // exakt dieselbe max-width/Zentrierung/responsive Seitenränder wie
    // "Meine Dateien", Suche und Import/Export (alles Kinder desselben
    // Containers) – bündige Ausrichtung ohne eigene Breiten-/Rand-CSS,
    // und der normale Flex-"gap" des Containers sorgt für einen zum
    // restlichen Seiten-Rhythmus passenden Abstand statt zusätzlich
    // aufaddierter eigener Polsterung.
    const container = document.querySelector(".rmx-container");
    if (!container || document.getElementById("rmx-srv-panel")) return;
    const panel = document.createElement("div");
    panel.id = "rmx-srv-panel";
    panel.className = "rmx-srv-panel-wrap";
    container.insertBefore(panel, container.firstChild);
    /* Bis der erste Erreichbarkeits-Check abgeschlossen ist, gilt: keine
       Verbindung → nur das Serverpanel zeigen (Dateilisten können ohne
       Server ohnehin nicht geladen werden). */
    if (document.body) document.body.classList.add("rmx-nosrv");
    const srv = window.RMXServers.mount(panel, { onChange: onServerChanged });
    /* Sprachwechsel im Dateimanager: Serverleiste ebenfalls neu übersetzen. */
    if (srv && srv.redraw) R.serversRedraw = srv.redraw;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
