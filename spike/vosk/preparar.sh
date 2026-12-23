#!/usr/bin/env bash
# Arma la página desechable de prueba de voz en la carpeta indicada.
# La librería y el modelo (Apache-2.0) se descargan aquí y se verifican: no van al repositorio.
set -euo pipefail
out=$1
repo=$(cd "$(dirname "$0")/../.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

get() { curl -sSfL --retry 3 -o "$tmp/$2" "$1"; echo "$3  $tmp/$2" | sha256sum -c --quiet; }
get https://registry.npmjs.org/vosk-browser/-/vosk-browser-0.0.8.tgz lib.tgz \
  fd16fc7e64c935d7a79cf07c8f67d84232b6485376a59144af8a234979a9a4b4
get https://alphacephei.com/vosk/models/vosk-model-small-es-0.42.zip model.zip \
  09b239888f633ef2f0b4e09736e3d9936acfd810bc65d53fad45261762c6511f

tar xzf "$tmp/lib.tgz" -C "$tmp" package/dist/vosk.js
unzip -q "$tmp/model.zip" -d "$tmp/m"
mv "$tmp"/m/vosk-model-small-es-0.42 "$tmp/m/model"

mkdir "$tmp/site"
cp "$repo/spike/vosk/index.html" "$repo/src/practice.js" "$tmp/package/dist/vosk.js" "$tmp/site/"
tar czf "$tmp/site/model.tar.gz" -C "$tmp/m" model
mkdir -p "$(dirname "$out")"
mv "$tmp/site" "$out"       # entera o nada
