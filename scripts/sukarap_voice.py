"""Voice a Sukarap Squad episode with free Filipino (fil-PH) neural voices via edge-tts.

    pip install edge-tts==7.4.2 mutagen==1.47.0
    python scripts/sukarap_voice.py episodes/sukarap/sk001.json

Microsoft offers two Filipino voices (Angelo, male; Blessica, female). Each rider gets
their own pitch and speed so the seven sound different. Writes
public/audio/sukarap/<id>/<n>.mp3 and fills audio + audioSeconds in the episode file.
"""
import asyncio
import json
import os
import sys

import edge_tts
from mutagen.mp3 import MP3

VOICES = {
    # rider: (voice, pitch, rate). Spread wide so the seven don't sound alike (Raymund, Dec 4).
    "mon": ("fil-PH-AngeloNeural", "+0Hz", "+6%"),
    "jayr": ("en-PH-JamesNeural", "+6Hz", "+12%"),  # the vlogger: Pinoy-English "content creator" voice
    "mico": ("fil-PH-AngeloNeural", "+30Hz", "+22%"),
    "bebe": ("fil-PH-AngeloNeural", "-14Hz", "-14%"),
    "ivan": ("fil-PH-AngeloNeural", "-24Hz", "+8%"),
    "bheboy": ("fil-PH-AngeloNeural", "+16Hz", "-10%"),
    "ramil": ("fil-PH-AngeloNeural", "-40Hz", "-20%"),
}


def seconds(path: str) -> float:
    return round(MP3(path).info.length, 2)


async def main(path: str) -> None:
    with open(path, encoding="utf-8") as f:
        ep = json.load(f)
    out_dir = os.path.join("public", "audio", "sukarap", ep["id"])
    os.makedirs(out_dir, exist_ok=True)
    n = 0
    for scene in ep["scenes"]:
        for beat in scene["beats"]:
            n += 1
            if not beat["line"].strip():
                beat.pop("audio", None)
                beat.pop("audioSeconds", None)
                continue
            voice, pitch, rate = VOICES[beat["speaker"]]
            rel = f"audio/sukarap/{ep['id']}/{n:02d}.mp3"
            dest = os.path.join("public", rel)
            await edge_tts.Communicate(beat["line"], voice, pitch=pitch, rate=rate).save(dest)
            beat["audio"] = rel
            beat["audioSeconds"] = seconds(dest)
            print(f"{n:02d} {beat['speaker']}: {beat['audioSeconds']}s")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(ep, f, indent=2, ensure_ascii=False)
        f.write("\n")


if __name__ == "__main__":
    for p in sys.argv[1:]:
        asyncio.run(main(p))
