"use strict";

(() => {
  const host = window.ElfixVoiceHost;
  const $ = (id) => document.getElementById(id);
  if (!host || !window.ElfixSprachchat) {
    $("status").textContent = "Sprachchat ist in dieser Ansicht nicht verfügbar.";
    $("beitreten").disabled = true;
    return;
  }
  let context = { room: "", connected: false };
  let current = { joined: false, connecting: false, muted: true, peers: [] };
  let captureGeneration = 0;
  let holding = false;
  let ducking = false;
  let uiError = "";
  let lastHostState = "";
  let inputDeviceId = "";
  let deviceGeneration = 0;
  let probeStream = null;
  let preferencesReady = false;
  let preferencesSaving = false;
  const noiseSupported = navigator.mediaDevices?.getSupportedConstraints?.().noiseSuppression === true;
  let probing = false;
  const rows = new Map();
  // Wer laut Relay gerade im Sprachchat ist - auch bevor man selbst drin ist
  // (voicepresence: nur Name und Mikrofon).
  let presence = [];
  const MIC_AUS = '<svg class="stumm" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23A6.9 6.9 0 0 0 19 11zm-4.02.17c0-.06.02-.11.02-.17V5a3 3 0 0 0-5.98-.33l5.96 5.5zM4.27 3 3 4.27l6.01 6.01V11a3 3 0 0 0 4.07 2.8l1.66 1.66A5 5 0 0 1 7 11H5a7 7 0 0 0 6 6.92V21h2v-3.08a6.9 6.9 0 0 0 2.97-1.07L19.73 21 21 19.73 4.27 3z"/></svg>';
  const FARBEN = ["#5865f2", "#eb459e", "#3ba55d", "#faa61a", "#ed4245", "#9b59b6", "#1abc9c", "#e67e22"];
  function farbeFuer(name) {
    let summe = 0;
    for (const zeichen of String(name || "")) summe = (summe * 31 + zeichen.codePointAt(0)) >>> 0;
    return FARBEN[summe % FARBEN.length];
  }
  // Eine Zeile wie bei Discord: runder Avatar mit Anfangsbuchstabe, Name,
  // rechts das durchgestrichene Mikrofon. Wer spricht, bekommt einen gruenen Ring.
  function mitgliedZeile(person) {
    const zeile = document.createElement("div");
    zeile.className = "mitglied" + (person.spricht ? " spricht" : "");
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    avatar.style.background = farbeFuer(person.name);
    avatar.textContent = (Array.from(String(person.name || "?").trim())[0] || "?").toUpperCase();
    const name = document.createElement("span");
    name.className = "mitglied-name";
    name.textContent = person.name || "Teilnehmer";
    if (person.ich) {
      const ich = document.createElement("span");
      ich.className = "mitglied-ich";
      ich.textContent = " (Du)";
      name.append(ich);
    }
    zeile.append(avatar, name);
    if (person.status) {
      const status = document.createElement("span");
      status.className = "mitglied-status";
      status.textContent = person.status;
      zeile.append(status);
    }
    const zeichen = document.createElement("span");
    zeichen.className = "mitglied-zeichen";
    if (person.muted) zeichen.innerHTML = MIC_AUS;
    zeile.append(zeichen);
    return zeile;
  }
  const engine = new window.ElfixSprachchat({
    send: (message) => host.send(message),
    onState: render,
    onMicrophone: (active) => host.capture?.(active),
    onDucking: (active) => { ducking = active; host.duck?.($("duck").checked && active); }
  });
  // Nur fuer die lokalen Hosts, z. B. die Android-Notification "Stumm".
  window.ElfixVoiceControls = {
    mute: () => { captureGeneration++; holding = false; engine.setMuted(true); },
    leave: () => leave(),
    context: (value) => setContext(value)
  };

  function render(value) {
    current = value;
    const active = value.joined || value.connecting;
    $("beitreten").hidden = active;
    $("beitreten").disabled = !context.connected || !preferencesReady || probing || value.available === false;
    $("mikrofon").disabled = !preferencesReady || probing || preferencesSaving;
    $("mikrofonGeraet").disabled = !preferencesReady || preferencesSaving;
    $("noiseSuppression").disabled = !preferencesReady || preferencesSaving || !noiseSupported;
    $("noiseSuppression").checked = value.noiseSuppression !== false;
    $("sprechen").disabled = probing || preferencesSaving;
    $("verlassen").hidden = !active;
    $("mikrofon").hidden = !value.joined || value.pushToTalk;
    $("mikrofon").setAttribute("aria-label", value.muted ? "Mikrofon einschalten" : "Mikrofon stummschalten");
    $("mikrofon").title = value.muted ? "Mikrofon einschalten" : "Mikrofon stummschalten";
    $("mikrofon").setAttribute("aria-pressed", String(!value.muted));
    $("mikrofonHinweis").textContent = !value.muted ? "Dein Mikrofon ist eingeschaltet." : "Dein Mikrofon ist aus.";
    $("optionen").hidden = false;
    $("ptt").checked = Boolean(value.pushToTalk);
    $("sprechen").hidden = !value.pushToTalk;
    $("sprechen").classList.toggle("active", !value.muted);
    $("minimieren").hidden = !active || !host.hide;
    const error = uiError || value.error || "";
    $("status").classList.toggle("error", Boolean(error));
    $("status").textContent = error || (!context.connected ? "Keine Raumverbindung. Nach dem Wiederverbinden kannst du erneut beitreten."
      : value.connecting ? "Sprachchat wird verbunden …"
      : value.joined ? (value.muted ? "Du hörst zu – dein Mikrofon ist aus." : "Du bist live – dein Mikrofon ist an.")
      : "Beitreten – dein Mikrofon bleibt zuerst aus.");
    const peers = (value.peers || []).filter((peer) => peer.id !== value.selfId);
    // Die Liste: drin -> die echten Verbindungen plus man selbst; draussen ->
    // was das Relay ueber den Sprachchat meldet.
    const leute = value.joined
      ? [{ name: context.name || "Du", ich: true, muted: value.muted !== false, spricht: !value.muted && Boolean(value.speaking) },
        ...peers.map((peer) => ({
          name: peer.name || "Teilnehmer", muted: Boolean(peer.muted), spricht: Boolean(peer.speaking && !peer.muted),
          status: peer.error || (peer.playbackError ? "Ton blockiert" : peer.connectionState === "failed" ? "getrennt"
            : peer.connectionState === "connected" ? "" : "verbindet …")
        }))]
      : presence.map((person) => ({ name: person.name || "Teilnehmer", muted: person.muted !== false }));
    $("teilnehmer").replaceChildren(...leute.map(mitgliedZeile));
    $("anzahl").textContent = String(leute.length);
    $("leer").hidden = leute.length > 0;
    $("leer").textContent = "Noch niemand drin – sei die erste Person.";
    // Lautstaerke je Person gehoert in die Einstellungen, nicht in die Liste.
    const ids = new Set(peers.map((peer) => peer.id));
    for (const [id, row] of rows) if (!ids.has(id)) { row.element.remove(); rows.delete(id); }
    for (const peer of peers) {
      let row = rows.get(peer.id);
      if (!row) {
        const element = document.createElement("label");
        element.className = "lautstaerke";
        const name = document.createElement("span");
        const slider = document.createElement("input"); slider.type = "range"; slider.min = "0"; slider.max = "100"; slider.step = "5";
        const output = document.createElement("output");
        slider.addEventListener("input", () => { output.textContent = slider.value + "%"; engine.setVolume(peer.id, Number(slider.value) / 100); });
        element.append(name, slider, output); $("lautstaerken").append(element);
        row = { element, name, slider, output }; rows.set(peer.id, row);
      }
      row.name.textContent = peer.name || "Teilnehmer";
      row.slider.setAttribute("aria-label", "Lautstärke für " + (peer.name || "Teilnehmer"));
      if (document.activeElement !== row.slider) row.slider.value = String(Math.round((peer.volume ?? 1) * 100));
      row.output.textContent = row.slider.value + "%";
    }
    $("audioStart").hidden = !value.joined || !peers.some((peer) => peer.playbackError);
    const hostState = { joined: Boolean(value.joined), connecting: Boolean(value.connecting), muted: value.muted !== false, pushToTalk: Boolean(value.pushToTalk) };
    const key = JSON.stringify(hostState);
    if (key !== lastHostState) { lastHostState = key; host.state?.(hostState); }
  }
  function setContext(value) {
    const changed = context.room && context.room !== value?.room;
    context = value || { room: "", connected: false };
    if (context.settings) einstellungenZeigen(true);
    // Wer ist drin? Einmal fragen; danach meldet das Relay jede Aenderung selbst.
    if (context.connected && context.room) host.send({ type: "voicewho" });
    $("raum").textContent = context.room || "Kein Raum gewählt";
    if (changed || (!context.connected && (current.joined || current.connecting))) leave();
    render(current);
  }
  function einstellungenZeigen(offen) {
    $("einstellungen").hidden = !offen;
    $("zahnrad").setAttribute("aria-expanded", String(offen));
  }
  $("zahnrad").addEventListener("click", () => einstellungenZeigen($("einstellungen").hidden));
  function leave() {
    captureGeneration++; holding = false; uiError = "";
    cancelDeviceProbe();
    engine.leave(); host.duck?.(false);
  }
  function cancelDeviceProbe() {
    deviceGeneration++;
    probing = false;
    if (probeStream) { probeStream.getTracks().forEach((track) => track.stop()); probeStream = null; }
    $("geraeteLaden").disabled = false;
    if (current.muted) host.capture?.(false);
    render(current);
  }
  async function listDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const select = $("mikrofonGeraet");
      select.replaceChildren(new Option("Systemstandard", ""));
      let number = 0;
      for (const device of devices) {
        if (device.kind !== "audioinput" || !device.deviceId || device.deviceId === "default") continue;
        select.add(new Option(device.label || `Mikrofon ${++number}`, device.deviceId));
      }
      if (inputDeviceId && ![...select.options].some((option) => option.value === inputDeviceId)) {
        select.add(new Option("Gespeichertes Mikrofon (derzeit nicht sichtbar)", inputDeviceId));
      }
      select.value = inputDeviceId;
    } catch (_) { $("geraeteHinweis").textContent = "Mikrofone konnten nicht gelesen werden. Prüfe die Mikrofonberechtigung."; }
  }
  $("geraeteLaden").addEventListener("click", async () => {
    const generation = ++deviceGeneration;
    probing = true;
    render(current);
    $("geraeteLaden").disabled = true;
    try {
      if (current.muted) {
        if (host.microphone && !await host.microphone(true)) throw new Error("permission");
        if (generation !== deviceGeneration) return;
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        // Dieser kurze Zugriff macht nur Geraetenamen sichtbar. Er wird weder
        // einem RTCPeerConnection noch dem lokalen Lautsprecher zugefuehrt.
        if (generation !== deviceGeneration) { stream.getTracks().forEach((track) => track.stop()); return; }
        probeStream = stream;
      }
      await listDevices();
      if (generation === deviceGeneration) $("geraeteHinweis").textContent = "Mikrofone geladen. Eine neue Auswahl schaltet ein laufendes Mikrofon zunächst stumm.";
    } catch (_) {
      if (generation === deviceGeneration) $("geraeteHinweis").textContent = "Mikrofonfreigabe fehlt oder das Gerät ist belegt. Du kannst weiterhin den Systemstandard wählen.";
    } finally {
      if (generation === deviceGeneration) cancelDeviceProbe();
    }
  });
  $("mikrofonGeraet").addEventListener("change", async () => {
    if (preferencesSaving) return;
    preferencesSaving = true;
    const previous = inputDeviceId;
    inputDeviceId = $("mikrofonGeraet").value;
    captureGeneration++; release();
    engine.setInputDevice(inputDeviceId);
    $("mikrofonGeraet").disabled = true;
    try {
      if (host.savePreferences && await host.savePreferences({ inputDeviceId, noiseSuppression: current.noiseSuppression !== false }) === false) throw new Error("save");
      $("geraeteHinweis").textContent = "Mikrofon gespeichert. Zum Sprechen das Mikrofon wieder einschalten.";
    } catch (_) {
      inputDeviceId = previous; engine.setInputDevice(previous); $("mikrofonGeraet").value = previous;
      $("geraeteHinweis").textContent = "Die Mikrofon-Auswahl konnte nicht gespeichert werden.";
    } finally { preferencesSaving = false; render(current); }
  });
  if (!noiseSupported) $("noiseHinweis").textContent = "Geräuschunterdrückung wird auf diesem Gerät nicht unterstützt.";
  $("noiseSuppression").addEventListener("change", async () => {
    if (!noiseSupported || preferencesSaving) return;
    const enabled = $("noiseSuppression").checked;
    const previous = current.noiseSuppression !== false;
    const resume = !current.muted && !current.pushToTalk;
    release();
    const generation = ++captureGeneration;
    preferencesSaving = true;
    render(current);
    try {
      if (!await engine.setNoiseSuppression(enabled)) throw new Error("apply");
      if (host.savePreferences && await host.savePreferences({ inputDeviceId, noiseSuppression: enabled }) === false) throw new Error("save");
      $("noiseHinweis").textContent = enabled ? "Geräuschunterdrückung ist an. Deine Stimme bleibt im Vordergrund." : "Geräuschunterdrückung ist aus. Hintergrundgeräusche werden mit übertragen.";
    } catch (_) {
      const restored = await engine.setNoiseSuppression(previous);
      $("noiseHinweis").textContent = restored ? "Änderung konnte nicht übernommen werden. Die bisherige Einstellung bleibt erhalten." : "Einstellung konnte nicht gespeichert werden. Bitte erneut versuchen.";
    } finally {
      preferencesSaving = false;
      render(current);
      if (resume && current.joined && generation === captureGeneration) await microphone(false);
    }
  });
  navigator.mediaDevices?.addEventListener?.("devicechange", listDevices);
  async function microphone(ptt) {
    const generation = ++captureGeneration;
    uiError = "";
    try {
      const allowed = host.microphone ? await host.microphone() : true;
      if (generation !== captureGeneration || !current.joined || (ptt && !holding)) {
        if (current.muted && !holding) host.capture?.(false);
        return;
      }
      if (!allowed) { uiError = "Mikrofonzugriff wurde nicht freigegeben. Du kannst weiterhin zuhören."; render(current); return; }
      if (ptt) await engine.pushToTalk(true); else await engine.setMuted(false);
    } catch (_) { uiError = "Mikrofon konnte nicht gestartet werden. Prüfe die Mikrofonberechtigung."; render(current); }
  }
  function release() { if (!holding) return; holding = false; captureGeneration++; engine.pushToTalk(false); }
  $("beitreten").addEventListener("click", () => { uiError = ""; if (context.connected) engine.join(); });
  $("verlassen").addEventListener("click", leave);
  $("mikrofon").addEventListener("click", () => {
    if (current.muted) microphone(false);
    else { captureGeneration++; engine.setMuted(true); }
  });
  $("ptt").addEventListener("change", () => { release(); captureGeneration++; engine.setPushToTalk($("ptt").checked); });
  $("sprechen").addEventListener("pointerdown", (event) => { if (event.button !== 0) return; event.preventDefault(); event.currentTarget.setPointerCapture?.(event.pointerId); holding = true; microphone(true); });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) $("sprechen").addEventListener(event, release);
  $("sprechen").addEventListener("keydown", (event) => { if (![" ", "Enter"].includes(event.key) || event.repeat) return; event.preventDefault(); holding = true; microphone(true); });
  $("sprechen").addEventListener("keyup", (event) => { if ([" ", "Enter"].includes(event.key)) { event.preventDefault(); release(); } });
  window.addEventListener("blur", release);
  document.addEventListener("visibilitychange", () => { if (document.hidden) release(); });
  $("duckOption").hidden = !host.duck;
  $("duck").addEventListener("change", () => host.duck?.($("duck").checked && ducking));
  $("audioStart").addEventListener("click", () => engine.retryAudio());
  if (host.closeKeepsSession) {
    $("schliessen").setAttribute("aria-label", "Sprachchat im Hintergrund weiterlaufen lassen");
    $("schliessen").title = "Im Hintergrund weiter – erneut öffnen über Sprachchat. Beenden mit Verlassen.";
  }
  $("schliessen").addEventListener("click", () => { if (!host.closeKeepsSession) leave(); host.close(); });
  $("minimieren").addEventListener("click", () => host.hide?.());
  window.addEventListener("pagehide", () => { captureGeneration++; cancelDeviceProbe(); engine.close(); host.duck?.(false); });
  host.onMessage((message) => {
    if (message.room && message.room !== context.room) return;
    if (message.type === "voicepresence") {
      presence = Array.isArray(message.peers) ? message.peers.slice(0, 8)
        .filter((person) => person && typeof person.name === "string").map((person) => ({ name: person.name.slice(0, 40), muted: person.muted !== false })) : [];
      render(current);
      return;
    }
    engine.receive(message);
  });
  host.onContext(setContext);
  host.onAction?.((action) => {
    if (action === "mute") { captureGeneration++; holding = false; engine.setMuted(true); }
    else if (action === "background") { release(); cancelDeviceProbe(); }
  });
  Promise.resolve(host.context()).then(setContext).catch(() => { uiError = "Raum konnte nicht geladen werden."; render(current); });
  Promise.resolve(host.preferences?.() || {}).then(async (value) => {
    inputDeviceId = typeof value?.inputDeviceId === "string" ? value.inputDeviceId : "";
    engine.setInputDevice(inputDeviceId);
    await engine.setNoiseSuppression(value?.noiseSuppression !== false);
    await listDevices();
  }).catch(() => { $("geraeteHinweis").textContent = "Gespeicherte Mikrofon-Auswahl konnte nicht geladen werden."; })
    .finally(() => { preferencesReady = true; $("mikrofonGeraet").disabled = false; $("geraeteLaden").disabled = false; render(current); });
})();
