"use strict";

(() => {
  const panel = document.querySelector(".upscaling-vergleich");
  if (!panel) return;

  const verfahren = {
    original: { name: "Original", last: "Kein Upscaling" },
    fsr1: {
      name: "FSR 1", last: "Niedrig",
      einsatz: "Schärft Anime und Realfilm mit wenig Rechenaufwand. Läuft auf AMD, Intel und NVIDIA."
    },
    anime4k: {
      name: "Anime4K", last: "Mittel bis hoch",
      einsatz: "Für gezeichnete Konturen und Farbflächen. Läuft auf AMD, Intel und NVIDIA und rechnet während der Wiedergabe."
    },
    animejanai: {
      name: "AnimeJaNai", last: "Hoch",
      einsatz: "Für Anime. Glättet Kompressionsspuren und rekonstruiert Linien. Verdoppelt die Quellauflösung und rechnet mit NVIDIA vor. Die Stufe Performance spart GPU-Leistung."
    },
    realesrgan: {
      name: "Real-ESRGAN", last: "Sehr hoch",
      einsatz: "Für Filme und Serien, mit eigenem Anime-Modell. Rekonstruiert Texturen und rechnet mit NVIDIA vor. Das Modell Allgemein ist besonders rechenintensiv."
    },
    rtx: {
      name: "RTX Video", last: "Mittel bis hoch",
      einsatz: "Schärft Anime und Realfilm und reduziert Kompressionsspuren in Echtzeit. Braucht eine NVIDIA-RTX-Karte. Höhere Qualitätsstufen erhöhen die Last."
    },
    auto: {
      name: "Automatisch", last: "Je nach Verfahren",
      einsatz: "Nimmt Real-ESRGAN für Anime, Serien und Filme. Bei Anime springt AnimeJaNai ein, wenn die Grafikkarte dafür zu langsam ist."
    }
  };

  const motiv = document.getElementById("upscalingVergleichMotiv");
  const quelle = document.getElementById("upscalingVergleichQuelle");
  const zoom = document.getElementById("upscalingVergleichZoom");
  const bild = document.getElementById("upscalingVergleichBild");
  const teilung = document.getElementById("upscalingVergleichTeilung");
  const liste = document.getElementById("upscalingVergleichVerfahren");
  const seiten = ["Links", "Rechts"].map(seite => ({
    wahl: document.getElementById("upscalingVergleich" + seite),
    info: document.getElementById("upscalingVergleich" + seite + "Info"),
    bild: document.getElementById("upscalingVergleich" + seite + "Bild")
  }));

  for (const [id, info] of Object.entries(verfahren)) {
    if (id !== "auto") {
      for (const seite of seiten) seite.wahl.add(new Option(info.name, id));
    }
    if (!info.einsatz) continue;
    const name = document.createElement("dt");
    name.textContent = info.name;
    const beschreibung = document.createElement("dd");
    const last = document.createElement("strong");
    last.textContent = "GPU-Last · " + info.last;
    beschreibung.append(last, document.createTextNode(info.einsatz));
    liste.append(name, beschreibung);
  }
  seiten[1].wahl.value = "animejanai";

  function anzeigen() {
    const hoehe = Number(quelle.value);
    const stufen = { animejanai: "Balanced", realesrgan: motiv.value === "anime" ? "Anime" : "Allgemein", rtx: "Stufe 2" };
    for (const seite of seiten) {
      const id = seite.wahl.value;
      const ausgabe = id === "original" ? hoehe + "p" : id === "animejanai" && hoehe < 1080 ? (hoehe * 2) + "p" : "4K";
      const last = id === "original" ? "Kein Upscaling" : "GPU-Last · " + verfahren[id].last.toLowerCase();
      seite.info.textContent = [ausgabe, stufen[id], last].filter(Boolean).join(" · ");
      seite.bild.src = "./assets/upscaling-vergleich/" + motiv.value + "-" + hoehe + "/" + id + ".webp";
    }
  }

  for (const wahl of [motiv, quelle, ...seiten.map(seite => seite.wahl)]) {
    wahl.addEventListener("change", anzeigen);
  }
  zoom.addEventListener("click", () => {
    const aktiv = zoom.getAttribute("aria-pressed") !== "true";
    zoom.setAttribute("aria-pressed", String(aktiv));
    bild.classList.toggle("ist-gezoomt", aktiv);
  });
  teilung.addEventListener("input", () => bild.style.setProperty("--teilung", teilung.value + "%"));
  anzeigen();
})();
