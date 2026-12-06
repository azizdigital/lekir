#!/usr/bin/env bash
# Lekir · model wake word offline (sherpa-onnx KWS gigaspeech 3.3M, int8, ~5 MB) + senarai kata kunci Lekir.
# Keluaran: $1/{encoder,decoder,joiner}.onnx, tokens.txt, keywords.txt, probe.txt
set -euo pipefail
OUT="${1:?folder keluaran}"; HERE="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$OUT"
N=sherpa-onnx-kws-zipformer-gigaspeech-3.3M-2024-01-01
T=$(mktemp -d); curl -fsSL --retry 3 -o "$T/k.tar.bz2" "https://github.com/k2-fsa/sherpa-onnx/releases/download/kws-models/$N.tar.bz2"
tar xjf "$T/k.tar.bz2" -C "$T"
cp "$T/$N/encoder-epoch-12-avg-2-chunk-16-left-64.int8.onnx" "$OUT/encoder.onnx"
cp "$T/$N/decoder-epoch-12-avg-2-chunk-16-left-64.int8.onnx" "$OUT/decoder.onnx"
cp "$T/$N/joiner-epoch-12-avg-2-chunk-16-left-64.int8.onnx" "$OUT/joiner.onnx"
cp "$T/$N/tokens.txt" "$OUT/"
grep -v '^#' "$HERE/keywords.txt" > "$OUT/keywords.txt"; grep -v '^#' "$HERE/probe.txt" > "$OUT/probe.txt"
rm -rf "$T"; du -sh "$OUT"
