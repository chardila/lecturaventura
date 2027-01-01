#!/usr/bin/env bash
# Buendelt src/* zu einer eigenstaendigen index.html (offline lauffaehig).
set -e
cd "$(dirname "$0")"

OUT=index.html
{
  echo '<!DOCTYPE html>'
  echo '<html lang="es">'
  echo '<head>'
  echo '<meta charset="UTF-8">'
  echo '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">'
  echo '<meta name="apple-mobile-web-app-capable" content="yes">'
  echo '<meta name="apple-mobile-web-app-status-bar-style" content="default">'
  echo '<meta name="theme-color" content="#d4ecd9">'
  echo '<title>LecturAventura - Aprende a leer</title>'
  echo '<style>'
  echo '/* Nunito: Copyright 2016 The Nunito Project Authors (https://github.com/googlefonts/nunito).'
  echo '   SIL Open Font License, Version 1.1, https://openfontlicense.org */'
  for w in 800 900; do
    printf '@font-face{font-family:"Nunito";font-weight:%s;font-style:normal;font-display:swap;src:url(data:font/woff2;base64,' "$w"
    base64 < "src/fonts/nunito-latin-$w-normal.woff2" | tr -d '\n'
    printf ') format("woff2")}\n'
  done
  echo '/* Mascotas: arte de https://github.com/nilbuild/page-mascot'
  grep -v '^---$' src/mascots/LICENSE
  echo '*/'
  for f in src/mascots/*.webp; do
    printf '.m-%s{background-image:url(data:image/webp;base64,' "$(basename "$f" .webp)"
    base64 < "$f" | tr -d '\n'
    printf ')}\n'
  done
  cat src/styles.css
  echo '</style>'
  echo '</head>'
  echo '<body>'
  cat src/shell.html
  echo '<script>'
  cat src/content.js
  cat src/stories-long.js
  cat src/practice.js
  cat src/listening.js
  cat src/recognizer.js
  cat src/vosk-recognizer.js
  cat src/mascots.js
  cat src/books.js
  cat src/shelf.js
  cat src/lessons.js
  cat src/profiles.js
  cat src/library.js
  cat src/tasks.js
  cat src/voice.js
  cat src/calendar.js
  cat src/review.js
  cat src/keywords.js
  cat src/route.js
  cat src/reading-log.js
  cat src/icons.js
  cat src/trail.js
  cat src/app.js
  echo '</script>'
  echo '</body>'
  echo '</html>'
} > "$OUT"

echo "Built $OUT ($(wc -c < $OUT) bytes)"
