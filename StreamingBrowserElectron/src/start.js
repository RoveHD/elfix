"use strict";

// Der Einstieg. Nach der Windows-Anmeldung ("--hintergrund") braucht es nur den
// kleinen Dienst fuer den Fernseher - dafuer wird ELFIX selbst gar nicht erst
// geladen. Ohne Auftrag (oder in der tragbaren Fassung) geht es normal weiter.
const { app } = require("electron");
const path = require("path");

function nurDienst() {
  if (!app.isPackaged || !process.argv.includes("--hintergrund") || process.env.PORTABLE_EXECUTABLE_FILE) return false;
  try { return require("./hochrechner-hintergrund").starten(path.join(app.getPath("appData"), "ELFIX", "hochrechner")); } catch { return false; }
}

if (nurDienst()) app.exit(0);
else require("./main.js");
