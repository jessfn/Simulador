#!/usr/bin/env python3
"""Genera voces (ElevenLabs TTS), efectos (sound-generation) y música (music) de un episodio.
Uso: python3 tools/gen_audio.py episodes/ep01
Cachea todo en build/audio/<ep>/ ; borra un archivo para regenerarlo.
Después aplica filtros por personaje y calcula la envolvente de volumen para el lipsync."""
import json, os, subprocess, sys, urllib.request, concurrent.futures as cf
import numpy as np

API = "https://api.elevenlabs.io/v1"
ep_dir = sys.argv[1].rstrip("/")
ep = os.path.basename(ep_dir)
man = json.load(open(f"{ep_dir}/audio_manifest.json"))
out = f"build/audio/{ep}"
os.makedirs(out, exist_ok=True)
FPS = 24

FX = {
    "": "",
    "narr": "highpass=f=70,equalizer=f=200:t=q:w=1:g=2,aecho=0.8:0.5:35:0.12",
    "phone": "highpass=f=450,lowpass=f=3200,acompressor=threshold=0.05:ratio=6,volume=1.4",
    "muffle": "lowpass=f=900,highpass=f=120,aecho=0.7:0.6:40:0.25,volume=0.9",
    "demon": "asetrate=44100*0.82,aresample=44100,atempo=1.1,aecho=0.8:0.8:60|120:0.35|0.2,equalizer=f=120:t=q:w=1:g=5",
}


def post(path, body, dest):
    if os.path.exists(dest):
        return dest
    req = urllib.request.Request(API + path, json.dumps(body).encode(), {"Content-Type": "application/json"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=240) as r, open(dest, "wb") as f:
                f.write(r.read())
            print("ok", dest)
            return dest
        except Exception as e:  # noqa
            print("retry", dest, e)
    raise SystemExit(f"fallo {dest}")


_added = set()
def ensure_voice(v):
    if not v.get("owner") or v["voice_id"] in _added: return
    _added.add(v["voice_id"])
    try:
        r = urllib.request.Request(f"{API}/voices/add/{v['owner']}/{v['voice_id']}", json.dumps({"new_name": "hexa_" + v["voice_id"][:6]}).encode(), {"Content-Type": "application/json"}); urllib.request.urlopen(r, timeout=60)
    except Exception as e: print("add voz:", str(e)[:60])


def tts(l):
    v = man["voices"][l["v"]]
    raw = f"{out}/{l['id']}_raw.mp3"
    ensure_voice(v)
    vs = {"stability": v["stability"]} if v.get("model") == "eleven_v3" else {"stability": v["stability"], "similarity_boost": 0.8, "style": v["style"], "use_speaker_boost": True}
    post(f"/text-to-speech/{v['voice_id']}?output_format=mp3_44100_128", {"text": l["t"], "model_id": v.get("model", "eleven_multilingual_v2"), "voice_settings": vs}, raw)
    wav = f"{out}/{l['id']}.wav"
    if not os.path.exists(wav):
        af = FX[v["fx"]]
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", raw] + (["-af", af] if af else []) + ["-ar", "44100", "-ac", "2", wav]
        subprocess.run(cmd, check=True)


def sfx(s):
    mp3 = f"{out}/{s['id']}.mp3"
    post("/sound-generation?output_format=mp3_44100_128", {"text": s["p"], "duration_seconds": s["d"], "prompt_influence": 0.5}, mp3)


def music(m):
    mp3 = f"{out}/{m['id']}.mp3"
    post("/music?output_format=mp3_44100_128", {"prompt": m["p"], "music_length_ms": m["ms"]}, mp3)


with cf.ThreadPoolExecutor(3) as ex:
    list(ex.map(tts, man["lines"]))
    list(ex.map(sfx, man["sfx"]))
    list(ex.map(music, man["music"]))


def load(path):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", "8000", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


meta = {}
for l in man["lines"]:
    x = load(f"{out}/{l['id']}.wav")
    hop = 8000 // FPS
    n = len(x) // hop
    env = np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1))
    env = env / (np.percentile(env, 95) + 1e-9)
    meta[l["id"]] = {"dur": len(x) / 8000, "env": [round(float(min(1.4, e)), 3) for e in env]}
json.dump(meta, open(f"{out}/voice_meta.json", "w"))
for k, v in meta.items():
    print(f"{k:5s} {v['dur']:.2f}s")
