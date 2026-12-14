/*
 * Gemeinsame Server-Verwaltungskomponente (reMarkable-Proxy-Liste):
 * mehrere Geräte verwalten, verbunden mit genau EINEM Gerät gleichzeitig.
 *
 * - Beim Mount wird automatisch der erste erreichbare Server verbunden.
 * - Der Nutzer wechselt per Klick auf das Stecker-Symbol; die Wahl wird gespeichert
 *   (chrome.storage.local: activeServerId, über alle Fenster hinweg) und
 *   hat Vorrang, solange der Server erreichbar ist. Fällt der verbundene
 *   Server aus, schaltet die Komponente automatisch auf den ersten
 *   erreichbaren Server um (in der Summary als „automatisch“ markiert).
 * - api.js wird über rmx-bridge.js genau mit dieser einen Verbindung
 *   konfiguriert; Aufruf-Fehler kommen per report() hierher.
 *
 * Nutzung:
 *   const srv = RMXServers.mount(containerEl, {
 *     onChange(activeServer) { ... }  // nach jedem Discovery-Lauf/Wechsel
 *   });
 *   srv.refresh();                    // alle Server neu prüfen
 *   srv.active();                     // verbundener Server oder null
 *   RMXServers.report(url, msg)       // Aufruf-Fehler melden: Server geht
 *                                     // auf offline (rot) + Fehlerzeile(n)
 *                                     // unter dem Server-Status
 */
(function (global) {
  "use strict";
  const RMXServers = (global.RMXServers = global.RMXServers || {});

  /* Runde 65: Status-Icons der Serverliste - Weltkugel (Erreichbarkeit:
     gruen online, gelb Login noetig, rot offline, grau prueft) und
     Stecker (Verbindung: gruen verbunden, grau bereit, rot nicht
     verbunden); ein Status-Text in der Zeile entfaellt. */
  const GLOBE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="16" aria-hidden="true"><circle cx="128" cy="128" r="96"/><ellipse cx="128" cy="128" rx="44" ry="96"/><path d="M38 96h180M38 160h180"/></svg>';
  const PLUG_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3v4M15 3v4"/><path d="M6 7h12v3a6 6 0 0 1-6 6 6 6 0 0 1-6-6Z"/><path d="M12 16v5"/></svg>';

  RMXServers.mount = function (root, opts) {
    opts = opts || {};
    const onChange = opts.onChange || function () {};

    let servers = [];
    let editMode = false;
    let activeId = null;       // id des verbundenen Servers
    let autoFallback = false;  // Verbindung kam per Auto-Auswahl zustande

    root.innerHTML =
      '<div class="rmx-srv-head">' +
      '<div class="rmx-srv-left">' +
      '<button type="button" class="rmx-srv-reload" data-rmx-srv-reload title="Verbindung erneut überprüfen" aria-label="Verbindung erneut überprüfen">↻</button>' +
      '<span class="rmx-srv-summary" data-rmx-srv-summary></span>' +
      "</div>" +
      '<span class="rmx-srv-connwrap">' +
      '<button type="button" class="rmx-srv-toggle" data-rmx-srv-toggle title="Server verwalten" aria-label="Server verwalten">⚙</button>' +
      '<span class="rmx-srv-conn hidden" data-rmx-srv-conn></span>' +
      '</span>' +
      "</div>" +
      '<ul class="rmx-srv-list" data-rmx-srv-list></ul>' +
      '<form class="rmx-srv-add-form hidden" data-rmx-srv-addform>' +
      '<input type="text" class="rmx-srv-add-input" data-rmx-srv-addinput />' +
      '<button type="submit" class="rmx-srv-add-btn">+</button>' +
      "</form>";

    const elSummary = root.querySelector("[data-rmx-srv-summary]");
    const elToggle = root.querySelector("[data-rmx-srv-toggle]");
    const elReload = root.querySelector("[data-rmx-srv-reload]");
    const elList = root.querySelector("[data-rmx-srv-list]");
    const elAddForm = root.querySelector("[data-rmx-srv-addform]");
    const elAddInput = root.querySelector("[data-rmx-srv-addinput]");
    elAddInput.placeholder = T("srvAddPh", "z. B. https://10.11.99.1");

    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }

    /* Shared texts in 5 languages (assets/js/shared/i18n.js); German as a fallback so
       this file also works standalone (e.g. before i18n.js has run). */
    function T(key, fallback, vars) {
      const v = window.RMX && RMX.t ? RMX.t(key) : "";
      let out = v && v !== key ? v : fallback;
      if (vars) {
        Object.keys(vars).forEach(function (k) {
          out = out.split("{" + k + "}").join(String(vars[k]));
        });
      }
      return out;
    }

    async function loadServers() {
      const data = await chrome.storage.local.get("servers");
      servers = data.servers && data.servers.length ? data.servers : [
        { id: crypto.randomUUID(), url: "https://10.11.99.1", user: "", pass: "", hasCreds: false }
      ];
      servers.forEach(function (s) { delete s._status; });
    }
    /* Ohne den internen Status (_status): der darf beim nächsten Öffnen
       nicht als "online" gelten, bevor der erste Erreichbarkeits-Check
       gelaufen ist (sonst zeigten Popup/Dateimanager Senden bzw. Listen
       kurz sofort an, solange die Server gerade erst geprüft werden). */
    function plainServers() {
      return servers.map(function (s) { const c = Object.assign({}, s); delete c._status; delete c._errs; return c; });
    }
    async function saveServers() {
      await chrome.storage.local.set({ servers: plainServers() });
    }

    async function loadActive() {
      const d = await chrome.storage.local.get("activeServerId");
      activeId = (d && d.activeServerId) || null;
      autoFallback = false;
    }

    function activeServer() {
      return servers.filter(function (s) { return s.id === activeId; })[0] || null;
    }

    /* Verbindung auf einen Server (oder null) umschalten und in der
       Storage persistieren; der storage.onChanged-Listener unten hält
       weitere offene Fenster (Popup + Dateimanager) im Gleichschritt. */
    async function setActive(id, auto) {
      activeId = id;
      autoFallback = !!auto;
      await chrome.storage.local.set({ activeServerId: id });
      render();
      onChange(activeServer());
    }

    /* Immer eine Authorization mitschicken (ohne Credentials: ein leerer
       Basic-Header). Ohne Header würde Chrome – nur im Tab, nicht im
       Popup – bei 401 den nativen Login-Dialog öffnen; der hängt am
       selben fetch, den der Probe-Timeout abbricht. Der Server sprang
       dann auf "offline" (rot), statt auf "auth" (gelb, Inline-Login wie
       im Popup). Gerät/Proxy ohne Auth ignorieren den Header einfach. */
    RMXServers.authHeaderFor = function (s) {
      if (!s) return null;
      return "Basic " + btoa((s.user || "") + ":" + (s.pass || ""));
    };
    const authHeaderFor = RMXServers.authHeaderFor;

    /* Fehlermeldungen pro Server (s._errs, nicht persistiert): jede Zeile
       steht unter dem Status des betreffenden Servers und nennt den
       servernahen Grund; mehrere Meldungen ergeben mehrere Zeilen. Die
       nächste erfolgreiche Prüfung räumt sie wieder weg. */
    function addServerError(s, msg) {
      const errs = s._errs || (s._errs = []);
      if (errs[errs.length - 1] !== msg) errs.push(msg || "");
      if (errs.length > 5) errs.splice(0, errs.length - 5);
    }
    function failReason(r) {
      if (r.code) return "HTTP " + r.code;
      if (r.netError === "timeout") return T("srvErrTimeout", "Zeitüberschreitung");
      return T("srvErrNet", "Netzwerkfehler");
    }
    /* Von popup.js (fetch-Upload) und api.js (Dateimanager-Aufrufe) gerufen,
       wenn ein echter Aufruf fehlschlägt: Server auf offline (rot) setzen
       und die Ursache unter dessen Status anzeigen. 401/403 werden hier
       NICHT gemeldet – das bleibt der gelbe "Login nötig"-Fall. War der
       betroffene Server gerade verbunden, fällt die Verbindung automatisch
       auf den ersten erreichbaren Server zurück (stiller Re-Check). */
    function report(url, msg) {
      const s = servers.find(function (x) { return x.url === url; });
      if (!s) return;
      s._status = "offline";
      addServerError(s, msg);
      render();
      if (s.id === activeId) runDiscovery(true);
      else onChange(activeServer());
    }
    RMXServers.report = report;

    /* Probe liefert { status, scheme?, code?, netError? }: scheme aus dem
       WWW-Authenticate-Header (z. B. Digest/NTLM → Basic-Login kann nie
       gelingen), code = HTTP-Status, netError = "timeout"/"network". */
    async function probe(s) {
      const ctrl = new AbortController();
      const timer = setTimeout(function () { ctrl.abort(); }, 8000);
      try {
        const headers = { Authorization: authHeaderFor(s) };
        const res = await fetch(s.url + "/documents/", { method: "GET", headers: headers, signal: ctrl.signal, cache: "no-store", credentials: "omit" });
        clearTimeout(timer);
        let scheme = null;
        try {
          const chall = (res.headers.get("WWW-Authenticate") || "").trim();
          if (chall) scheme = chall.split(" ")[0];
        } catch (e2) { /* Header evtl. nicht lesbar */ }
        if (res.ok) return { status: "online", scheme: scheme };
        if (res.status === 401 || res.status === 403) return { status: "auth", scheme: scheme, code: res.status };
        return { status: "offline", scheme: scheme, code: res.status };
      } catch (e) {
        clearTimeout(timer);
        return { status: "offline", netError: e && e.name === "AbortError" ? "timeout" : "network" };
      }
    }

    // Jedes Server-Objekt wird direkt mutiert (nicht per Index in der
    // äußeren Liste nachgeschlagen) – sonst würde ein zwischenzeitlich
    // hinzugefügter/entfernter Server zu "Cannot set properties of
    // undefined" führen, falls ein älterer Discovery-Lauf noch läuft,
    // während servers sich bereits geändert hat.
    /* Nach jedem Prüflauf die Verbindungsentscheidung: Die gespeicherte
       Wahl bleibt verbunden, solange sie online ist; sonst verbindet die
       Komponente automatisch den ersten erreichbaren Server (bzw. trennt,
       wenn keiner online ist). auto markiert den Auto-Fallback in der
       Summary. */
    async function settleConnection() {
      const act = activeServer();
      if (act && act._status === "online") { render(); onChange(act); return; }
      const first = servers.filter(function (s) { return s._status === "online"; })[0] || null;
      if (first) { await setActive(first.id, true); return; }
      if (act) { await setActive(null, true); return; }
      render();
      onChange(null);
    }

    /* Manuelle Prüfung: ALLE Server werden sichtbar neu geprüft – auch
       zuvor erreichbare gehen auf "checking" (graues Pulsieren), damit
       klar ist, dass geprüft wird, und währenddessen nicht mehr als
       verfügbar gelten. Scheiternde Server bekommen ihre Fehlerzeilen
       unter dem eigenen Status. */
    let discovering = false;
    async function runDiscovery(silent) {
      if (discovering) return;
      discovering = true;
      elReload.classList.add("spinning");
      try {
        const list = servers;
        if (!silent) {
          list.forEach(function (s) { s._status = "checking"; s._errs = null; });
          render();
          onChange(activeServer());
        }
        await Promise.all(list.map(async function (s) {
          const r = await probe(s);
          s._status = r.status;
          if (r.status === "offline") addServerError(s, failReason(r));
        }));
        await settleConnection();
      } finally {
        discovering = false;
        elReload.classList.remove("spinning");
      }
    }
    elReload.title = T("srvReload", "Verbindung erneut überprüfen");
    elReload.addEventListener("click", function () { runDiscovery(); });

    /* Das Backend muss jederzeit erreichbar sein: stiller Re-Check alle
       30 Sekunden (nur im Vordergrund), damit ein Verbindungsabbruch
       sofort sichtbar wird, ohne dass die Liste jedes Mal auf "checking"
       durchläuft. */
    setInterval(function () {
      if (discovering || (typeof document !== "undefined" && document.hidden)) return;
      runDiscovery(true);
    }, 30000);

    function buildLoginCard(s) {
      const card = document.createElement("div");
      card.className = "rmx-srv-login";
      card.innerHTML =
        '<p class="rmx-srv-login__title">🔒 ' + esc(T("srvLoginTitle", "Basic-Auth für {url}", { url: s.url })) + "</p>" +
        '<input type="text" class="rmx-srv-login__input ark-input" placeholder="' + esc(T("srvUser", "Benutzername")) + '" autocomplete="username" data-u />' +
        '<input type="password" class="rmx-srv-login__input ark-input" placeholder="' + esc(T("srvPass", "Passwort")) + '" autocomplete="current-password" data-p />' +
        '<div class="rmx-srv-login__row">' +
        '<button type="button" class="rmx-srv-login__submit" data-submit>' + esc(T("srvLogin", "Anmelden")) + "</button>" +
        '<span class="rmx-srv-login__err hidden" data-err>' + esc(T("srvLoginFail", "Anmeldung fehlgeschlagen.")) + "</span>" +
        "</div>";
      const userInput = card.querySelector("[data-u]");
      const passInput = card.querySelector("[data-p]");
      const submitBtn = card.querySelector("[data-submit]");
      const errEl = card.querySelector("[data-err]");
      async function submit() {
        submitBtn.disabled = true;
        submitBtn.textContent = T("srvChecking", "Prüft …");
        errEl.classList.add("hidden");
        const candidate = Object.assign({}, s, { user: userInput.value, pass: passInput.value, hasCreds: true });
        const r = await probe(candidate);
        if (r.status === "online") {
          s.user = userInput.value; s.pass = passInput.value; s.hasCreds = true; s._status = "online";
          await saveServers();
          await setActive(s.id, false);
        } else {
          submitBtn.disabled = false;
          submitBtn.textContent = T("srvLogin", "Anmelden");
          if (r.scheme && r.scheme.toLowerCase() !== "basic") {
            errEl.textContent = T("srvAuthScheme", "Dieser Server erwartet {scheme} statt Basic: bitte an einem Proxy mit Basic-Auth anmelden oder sich im Browser-Fenster einloggen.", { scheme: r.scheme });
          } else if (r.code) {
            errEl.textContent = T("srvFailCode", "Anmeldung fehlgeschlagen (HTTP {code}).", { code: r.code });
          } else {
            errEl.textContent = T("srvNoConn", "Keine Verbindung.");
          }
          errEl.classList.remove("hidden");
        }
      }
      submitBtn.addEventListener("click", submit);
      passInput.addEventListener("keydown", function (e) { if (e.key === "Enter") submit(); });
      return card;
    }

    function buildCopyBtn(s) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rmx-srv-btn";
      btn.title = T("srvCopyAddr", "Adresse kopieren");
      btn.setAttribute("aria-label", btn.title + ": " + s.url);
      btn.textContent = "❐";
      btn.addEventListener("click", function () {
        navigator.clipboard.writeText(s.url).then(function () {
          btn.textContent = "✓";
          btn.classList.add("ok");
          setTimeout(function () { btn.textContent = "❐"; btn.classList.remove("ok"); }, 1200);
        });
      });
      return btn;
    }

    function buildOpenBtn(s) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rmx-srv-btn";
      btn.title = T("srvOpenTab", "In neuem Tab öffnen");
      btn.setAttribute("aria-label", btn.title + ": " + s.url);
      btn.textContent = "↗";
      btn.addEventListener("click", function () { window.open(s.url, "_blank", "noopener"); });
      return btn;
    }

    function render() {
      /* Alle Server bleiben sichtbar (der Browser muss auch offline
         Zeilen und Login-Karten zeigen); die Zeile des verbundenen
         Servers wird hervorgehoben. */
      const act = activeServer();
      const frag = document.createDocumentFragment();

      servers.forEach(function (s) {
        const row = document.createElement("li");
        const rowDiv = document.createElement("div");
        rowDiv.className = "rmx-srv-row" + (act && s.id === act.id ? " rmx-srv-row--active" : "");

        /* Runde 65: Weltkugel statt farbigem Punkt - die Farbe zeigt die
           Erreichbarkeit, ein Text-Label in der Zeile gibt es nicht mehr. */
        const globe = document.createElement("span");
        const stateKey = s._status || "checking";
        const stateTitle = { online: T("srvOnline", "bereit"), auth: T("srvAuth", "Login nötig"), offline: T("srvOffline", "offline"), checking: T("srvChecking", "Prüft …") }[stateKey];
        globe.className = "rmx-srv-globe rmx-srv-globe--" + stateKey;
        globe.title = stateTitle;
        globe.setAttribute("aria-label", stateTitle);
        globe.innerHTML = GLOBE_SVG;

        const url = document.createElement("span");
        url.className = "rmx-srv-url";
        url.textContent = s.url;


        /* Verbinden/Verbunden: genau eine Zeile ist verbunden. Offline-
           Zeilen prüfen per Klick erneut; Login-Karten erscheinen bei
           401/403 unterhalb der Zeile. */
        const conn = document.createElement("button");
        conn.type = "button";
        const isConnected = !!(act && s.id === act.id && s._status === "online");
        /* Stecker (Runde 65): gruen = verbunden (inaktiv), grau = bereit
           (Klick verbindet), rot = nicht verbunden (Klick prueft erneut). */
        conn.className = "rmx-srv-btn rmx-srv-plug" + (isConnected ? " rmx-srv-plug--on" : (s._status === "offline" || s._status === "auth") ? " rmx-srv-plug--off" : " rmx-srv-plug--ready");
        conn.innerHTML = PLUG_SVG;
        conn.disabled = isConnected || s._status === "checking" || s._status === "auth";
        const connTitle = isConnected ? T("srvConnected", "Verbunden") : s._status === "offline" ? T("srvOffline", "offline") : s._status === "auth" ? T("srvAuth", "Login nötig") : T("srvConnect", "Verbinden");
        conn.title = connTitle;
        conn.setAttribute("aria-label", connTitle);
        conn.addEventListener("click", function () {
          if (s._status === "online") setActive(s.id, false);
          else if (s._status === "offline") runDiscovery();
        });
        rowDiv.append(globe, url, conn);

        if (editMode) {
          /* Link öffnen/kopieren und Entfernen gehören in den
             Verwaltungsmodus; im Normal-View steht Verbinden im Vordergrund. */
          rowDiv.append(buildCopyBtn(s), buildOpenBtn(s));
          const del = document.createElement("button");
          del.type = "button";
          del.className = "rmx-srv-rm";
          del.title = T("remove", "Entfernen");
          del.textContent = "✕";
          del.addEventListener("click", async function () {
            const wasActive = s.id === activeId;
            servers = servers.filter(function (x) { return x.id !== s.id; });
            await saveServers();
            if (wasActive) await setActive(null, true);
            render();
            runDiscovery();
          });
          rowDiv.appendChild(del);
        }

        row.appendChild(rowDiv);
        if (s._errs && s._errs.length) {
          const errs = document.createElement("ul");
          errs.className = "rmx-srv-errs";
          s._errs.forEach(function (m) {
            const li = document.createElement("li");
            li.className = "rmx-srv-err";
            li.textContent = m;
            errs.appendChild(li);
          });
          row.appendChild(errs);
        }
        if (s._status === "auth") row.appendChild(buildLoginCard(s));
        frag.appendChild(row);
      });

      if (!servers.length) {
        const empty = document.createElement("li");
        empty.className = "rmx-srv-empty";
        empty.textContent = editMode ? T("srvEmptyEdit", "Keine Server hinterlegt.") : T("srvEmptyHint", "Kein Server erreichbar. ⚙ zeigt alle an.");
        frag.appendChild(empty);
      }

      elList.innerHTML = "";
      elList.appendChild(frag);
      elAddForm.classList.toggle("hidden", !editMode);

      /* Runde 70: kein "Verbunden mit"-Text mehr, nur die URL; der
         Verbindungs-Zustand zeigt das Plug-Symbol unterm Zahnrad:
         gruen = verbunden, rot = nicht verbunden, ausgeblendet, wenn
         kein Server erreichbar ist. */
      elSummary.textContent = act && act._status === "online"
        ? act.url + (autoFallback ? " · " + T("srvAuto", "automatisch") : "")
        : "";
      const elConn = root.querySelector("[data-rmx-srv-conn]");
      const anyOnline = servers.some(function (x) { return x._status === "online"; });
      if (act && act._status === "online") {
        elConn.className = "rmx-srv-conn rmx-srv-conn--on";
        elConn.innerHTML = PLUG_SVG;
        elConn.title = T("srvConnected", "Verbunden");
      } else if (anyOnline) {
        elConn.className = "rmx-srv-conn rmx-srv-conn--off";
        elConn.innerHTML = PLUG_SVG;
        elConn.title = T("srvConnect", "Verbinden");
      } else {
        elConn.className = "rmx-srv-conn hidden";
        elConn.innerHTML = "";
        elConn.title = "";
      }
      elToggle.classList.toggle("active", editMode);
    }

    elToggle.addEventListener("click", function () {
      editMode = !editMode;
      render();
    });
    elAddForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      let val = (elAddInput.value || "").trim();
      if (!val) return;
      if (val.toLowerCase().indexOf("http") !== 0) val = "https://" + val;
      while (val.charAt(val.length - 1) === "/") val = val.slice(0, -1);
      servers.push({ id: crypto.randomUUID(), url: val, user: "", pass: "", hasCreds: false });
      await saveServers();
      elAddInput.value = "";
      render();
      runDiscovery();
    });

    /* Weitere Fenster (Popup + Dateimanager) mitlaufen lassen: Wird dort
       die Verbindung gewechselt, übernimmt dieses Fenster die Entscheidung,
       statt weiter am alten Server zu hängen. */
    if (chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area !== "local" || !changes.activeServerId) return;
        activeId = changes.activeServerId.newValue || null;
        autoFallback = false;
        render();
        onChange(activeServer());
      });
    }

    (async function init() {
      await loadServers();
      await loadActive();
      render();
      await runDiscovery();
    })();

    return {
      refresh: runDiscovery,
      active: activeServer,
      redraw: render,
      report: report
    };
  };
})(typeof window !== "undefined" ? window : this);
