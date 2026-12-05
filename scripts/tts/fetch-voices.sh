#!/usr/bin/env bash
# Lekir · muat turun model suara offline (dipakai oleh CI untuk APK dan ujian).
# Keluaran: $1/ms (Meta MMS Bahasa Melayu), $1/en_male, $1/en_female (Piper, Inggeris British), $1/espeak-ng-data
set -euo pipefail
OUT="${1:?folder keluaran}"; mkdir -p "$OUT"; cd "$OUT"
REL=https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models
get_piper() { # nama-model folder
  curl -fsSL --retry 3 -o "$2.tar.bz2" "$REL/vits-piper-$1.tar.bz2"
  mkdir -p "$2.tmp" && tar xjf "$2.tar.bz2" -C "$2.tmp" && rm "$2.tar.bz2"
  local d; d=$(ls -d "$2.tmp"/*/ | head -1)
  mkdir -p "$2"; mv "$d"/*.onnx "$2/model.onnx"; mv "$d"/tokens.txt "$2/"
  [ -d espeak-ng-data ] || mv "$d"/espeak-ng-data .
  rm -rf "$2.tmp"
}
get_piper "${EN_MALE:-en_GB-alan-medium}" en_male
get_piper "${EN_FEMALE:-en_GB-jenny_dioco-medium}" en_female
mkdir -p ms
HF=https://huggingface.co/willwade/mms-tts-multilingual-models-onnx/resolve/main/zlm
curl -fsSL --retry 3 -o ms/model.onnx "$HF/model.onnx"
curl -fsSL --retry 3 -o ms/tokens.txt "$HF/tokens.txt"
du -sh ms en_male en_female espeak-ng-data
