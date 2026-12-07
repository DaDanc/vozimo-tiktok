"""
Govor s edge-tts (hr-HR). Ulaz: JSON {"voice": "...", "rate": "+0%", "segments": {"q": "tekst", ...}, "outDir": "public/tts/s005"}
Izlaz: outDir/<key>.mp3 i outDir/timings.json {key: {file, duration, words:[{text,start,end}]}}
"""
import asyncio
import json
import os
import sys

import edge_tts
from mutagen.mp3 import MP3


async def synth(text: str, voice: str, rate: str, out_mp3: str):
    try:
        comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    except TypeError:  # starije verzije edge-tts nemaju parametar boundary
        comm = edge_tts.Communicate(text, voice, rate=rate)
    words = []
    with open(out_mp3, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / 1e7
                words.append({"text": chunk["text"], "start": start, "end": start + chunk["duration"] / 1e7})
    return words


async def main(cfg_path: str):
    with open(cfg_path, encoding="utf-8") as fh:
        cfg = json.load(fh)
    out_dir = cfg["outDir"]
    os.makedirs(out_dir, exist_ok=True)
    result = {}
    for key, text in cfg["segments"].items():
        mp3 = os.path.join(out_dir, f"{key}.mp3")
        for attempt in range(4):
            try:
                words = await synth(text, cfg["voice"], cfg.get("rate", "+0%"), mp3)
                break
            except Exception as e:  # mrežne greške – pokušaj ponovno
                if attempt == 3:
                    raise
                print(f"TTS greška ({key}): {e}; ponavljam", file=sys.stderr)
                await asyncio.sleep(3 * (attempt + 1))
        duration = MP3(mp3).info.length
        rel = os.path.relpath(mp3, "public").replace(os.sep, "/")
        result[key] = {"file": rel, "duration": duration, "words": words}
        print(f"{key}: {duration:.2f}s, {len(words)} riječi")
    with open(os.path.join(out_dir, "timings.json"), "w", encoding="utf-8") as fh:
        json.dump(result, fh, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
