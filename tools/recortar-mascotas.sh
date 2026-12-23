#!/usr/bin/env bash
# Regenera src/mascots/<id>.webp: una fila de 5 caras de 200 px (tranquila, parpadeo,
# corazón, brillo, feliz) a partir de las hojas 5x2 de la app de tablas.
# Arte: https://github.com/nilbuild/page-mascot (MIT, ver src/mascots/LICENSE).
# Necesita ImageMagick con webp. Uso: bash tools/recortar-mascotas.sh [origen]
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="${1:-../mathgames/mascots}"
OUT=src/mascots
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
command -v convert >/dev/null || { echo "Falta ImageMagick (convert)" >&2; exit 1; }
mkdir -p "$OUT"
for f in "$SRC"/*.webp; do
  case "$f" in *-look.webp) continue ;; esac
  convert "$f" -crop 200x200 +repage "$TMP/c_%d.png"
  # celdas 0, 1, 2, 3 y 9 de la hoja original
  convert "$TMP/c_0.png" "$TMP/c_1.png" "$TMP/c_2.png" "$TMP/c_3.png" "$TMP/c_9.png" +append \
    -define webp:alpha-quality=90 -quality 80 "$OUT/$(basename "$f")"
  rm "$TMP"/c_*.png
done
cp "$SRC/LICENSE" "$OUT/LICENSE"
