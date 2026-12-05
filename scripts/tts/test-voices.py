"""Lekir · jana contoh suara dengan sherpa-onnx (sama enjin seperti APK) untuk diuji whisper."""
import sys, time, sherpa_onnx, soundfile as sf, numpy as np
from math import gcd
from scipy.signal import resample_poly
V = sys.argv[1]; OUT = sys.argv[2]
def tts(d, data_dir=""):
    cfg = sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
        vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=f"{V}/{d}/model.onnx", tokens=f"{V}/{d}/tokens.txt", data_dir=data_dir),
        num_threads=4), max_num_sentences=1)
    assert cfg.validate(), d
    return sherpa_onnx.OfflineTts(cfg)
cases = [
  ("ms", "", "assalamualaikum aziz. sekarang pukul sepuluh setengah pagi. waktu zohor pukul satu lima minit petang. jangan lupa minum air dan rehat sekejap.", "ms"),
  ("en_male", f"{V}/espeak-ng-data", "Good evening, Aziz. All systems are operational. Your meeting with the operations team begins in fifteen minutes.", "en_male"),
  ("en_female", f"{V}/espeak-ng-data", "Understood. Three reminders are set for tomorrow morning. The weather looks clear, so the boat transfer should go ahead.", "en_female"),
]
for d, dd, text, name in cases:
    t = tts(d, dd); t0 = time.time(); a = t.generate(text, sid=0, speed=1.0); dt = time.time() - t0
    sf.write(f"{OUT}/{name}.wav", a.samples, a.sample_rate)
    g = gcd(16000, a.sample_rate); sf.write(f"{OUT}/{name}-16k.wav", resample_poly(np.array(a.samples), 16000 // g, a.sample_rate // g), 16000, subtype="PCM_16")
    print(f"{name}: {len(a.samples)/a.sample_rate:.1f}s audio, {dt:.2f}s jana, {a.sample_rate} Hz | {text}")
