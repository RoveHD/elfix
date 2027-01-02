#!/usr/bin/env bash
# Emulator starten, App einspielen, proben.
#
# Der Emulator stuerzt auf GitHub gelegentlich selbst ab (Grafikemulation,
# "Failed to find ColorBuffer"): der Prozess ist weg, die App hat nichts
# gemeldet. Nur dann beginnt es von vorn. Laeuft der Emulator noch, gilt das
# Ergebnis - ein Fehler der App bekommt keinen zweiten Versuch.
set -u
art=$1
hier=$(cd "$(dirname "$0")" && pwd)
apk=$(find "$hier/../app/build/outputs/apk/debug" -name '*.apk' | head -1)

for versuch in 1 2 3; do
  echo "=== $art, Versuch $versuch"
  pkill -9 qemu-system; sleep 3
  rm -f "$ANDROID_AVD_HOME"/probe.avd/*.lock
  nohup "$ANDROID_HOME/emulator/emulator" -avd probe -wipe-data -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader_indirect -feature -Vulkan -memory 3072 -cores 3 > "$BILDER/emulator-$versuch.txt" 2>&1 &
  sleep 20
  timeout 240 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done'
  adb shell settings put global window_animation_scale 0
  adb shell settings put global transition_animation_scale 0
  # Eigene Bildebenen des WebViews sind das, woran die Grafikemulation stirbt.
  # Dasselbe gilt fuer Videobilder aus dem Geraete-Decoder: hier rechnet der WebView sie selbst.
  adb shell "echo '_ --disable-features=WebViewSurfaceControl --disable-accelerated-video-decode' > /data/local/tmp/webview-command-line; chmod 644 /data/local/tmp/webview-command-line"
  adb install -g "$apk"
  timeout 720 node "$hier/probe.js" "$art" 2>&1 | tee "$BILDER/probe-$versuch.txt"
  ergebnis=${PIPESTATUS[0]}
  [ "$ergebnis" = 0 ] && exit 0
  if pgrep qemu-system > /dev/null; then exit "$ergebnis"; fi
  echo "=== Der Emulator ist abgestuerzt (nicht die App). Letzte Zeilen:"
  tail -8 "$BILDER/emulator-$versuch.txt"
done
echo "=== Dreimal ohne Emulator geendet."
exit 1
