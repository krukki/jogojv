#!/bin/sh
# Recalcula a luz dos cinco andares. uso: tools/bake/tudo.sh <amostras> <pasta com node_modules> <pasta temporária> [andares]
cd "$(dirname "$0")/../.." || exit 1
A=${1:-128}; M=$2; T=${3:-/tmp/bake}; mkdir -p "$T"
g++ -O3 -march=native -ffast-math -fopenmp tools/bake/bake.cpp -o "$T/bake" || exit 1
set -- "terreo 72 56" "andar1 80 54" "ala 80 60" "foto 72 56" "subsolo 76 66"
i=0
for f in "$@"; do
  n=${f%% *}
  if [ -z "$SO" ] || echo " $SO " | grep -q " $n "; then
    node --import ./tools/three-node.mjs tools/bake/export.mjs $i "$T/$i.bin" "$M" && "$T/bake" "$T/$i.bin" "$T/$i" "$A" && node tools/bake/encode.mjs "$T/$i" $f "$M"
  fi
  i=$((i+1))
done
