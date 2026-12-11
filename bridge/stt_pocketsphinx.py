"""Offline speech-to-text used only for the cloud test (pip install pocketsphinx).
On a real PC, point the bridge at a Whisper server with STT_URL instead."""
import sys, wave
from pocketsphinx import Decoder
d = Decoder(samprate=16000)
with wave.open(sys.argv[-1], "rb") as w:
    data = w.readframes(w.getnframes())
d.start_utt(); d.process_raw(data, full_utt=True); d.end_utt()
print(d.hyp().hypstr if d.hyp() else "")
