"""Try many free edge-tts voices on the same Tagalog line, to pick seven that sound clearly different.

    python scripts/sukarap_voice_test.py public/audio/sukarap/voice-test
"""
import asyncio
import os
import sys

import edge_tts

LINE = "Pre, malapit na lang talaga! Promise, limang minuto na lang tayo!"
VOICES = [
    "fil-PH-AngeloNeural",
    "en-PH-JamesNeural",
    "en-US-AndrewMultilingualNeural",
    "en-US-BrianMultilingualNeural",
    "en-AU-WilliamMultilingualNeural",
    "fr-FR-RemyMultilingualNeural",
    "de-DE-FlorianMultilingualNeural",
    "it-IT-GiuseppeMultilingualNeural",
    "pt-BR-MacerioMultilingualNeural",
    "ko-KR-HyunsuMultilingualNeural",
    "en-US-DavisMultilingualNeural",
    "id-ID-ArdiNeural",
    "ms-MY-OsmanNeural",
]


async def main(out: str) -> None:
    os.makedirs(out, exist_ok=True)
    for v in VOICES:
        try:
            await edge_tts.Communicate(LINE, v).save(os.path.join(out, f"{v}.mp3"))
            print("ok", v)
        except Exception as e:  # a voice may not exist; skip it
            print("skip", v, e)


asyncio.run(main(sys.argv[1]))
