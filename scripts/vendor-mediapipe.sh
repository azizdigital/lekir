#!/usr/bin/env bash
# Muat turun MediaPipe (pengesan muka & isyarat tangan) ke app/vendor/mediapipe supaya Lekir jalan offline.
set -euo pipefail
DEST="$(dirname "$0")/../app/vendor/mediapipe"
VER=0.10.35
rm -rf "$DEST" && mkdir -p "$DEST/models" /tmp/mp
( cd /tmp/mp && npm pack "@mediapipe/tasks-vision@$VER" >/dev/null && tar xzf mediapipe-tasks-vision-$VER.tgz )
cp /tmp/mp/package/vision_bundle.mjs "$DEST/"
cp -r /tmp/mp/package/wasm "$DEST/"
cp /tmp/mp/package/LICENSE "$DEST/LICENSE.txt" 2>/dev/null || true
curl -fsSL -o "$DEST/models/blaze_face_short_range.tflite" https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite
curl -fsSL -o "$DEST/models/gesture_recognizer.task" https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task
echo "MediaPipe $VER siap di $DEST"
