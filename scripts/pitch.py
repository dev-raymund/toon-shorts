"""Print the median pitch (Hz) of the voiced parts of a WAV file, or 0 if none.

Used by scripts/pitch.ts. Needs Praat's Python package: pip install praat-parselmouth
"""
import sys

import numpy as np
import parselmouth

for path in sys.argv[1:]:
    pitch = parselmouth.Sound(path).to_pitch(pitch_floor=70, pitch_ceiling=600)
    hz = pitch.selected_array["frequency"]
    hz = hz[hz > 0]
    print(f"{float(np.median(hz)) if len(hz) >= 5 else 0:.1f}")
