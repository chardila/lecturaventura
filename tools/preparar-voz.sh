#!/usr/bin/env bash
# Deja en la carpeta indicada el reconocimiento de voz que usa la app (voz/).
# La librería y el modelo se descargan aquí y se verifican: no van al repositorio. Todo o nada.
set -euo pipefail
out=$1
here=$(cd "$(dirname "$0")" && pwd)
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
cp "$tmp/package/dist/vosk.js" "$tmp/site/"
cp "$here/voz-LICENCIA.txt" "$tmp/site/LICENCIA.txt"
tar czf "$tmp/site/modelo-es-0.42.tar.gz" -C "$tmp/m" model
mkdir -p "$(dirname "$out")"
rm -rf "$out"
mv "$tmp/site" "$out"
