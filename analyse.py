"""Accords, tonalité, tempo. Seul : analyse les chants 'done' pas encore analysés."""
import os
import tempfile
from pathlib import Path

import librosa
import numpy as np

NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
# Profils de tonalité Krumhansl-Kessler
MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]

# Temps par accord : 4 = un par mesure (4/4), 2 = deux par mesure, 3 = valse
TEMPS_PAR_ACCORD = 4

NAMES, TEMPLATES = [], []
# (suffixe, intervalles, pénalité) : un accord complexe doit mériter sa place
TYPES = (("", (0, 4, 7), 0), ("m", (0, 3, 7), 0),
         ("7", (0, 4, 7, 10), .02), ("maj7", (0, 4, 7, 11), .02),
         ("m7", (0, 3, 7, 10), .02), ("sus4", (0, 5, 7), .03),
         ("sus2", (0, 2, 7), .03), ("dim", (0, 3, 6), .03), ("aug", (0, 4, 8), .04))
PENALTIES = []
for suffix, steps, penalty in TYPES:
    for root in range(12):
        t = np.zeros(12)
        t[[(root + s) % 12 for s in steps]] = 1
        NAMES.append(NOTES[root] + suffix)
        TEMPLATES.append(t / np.linalg.norm(t))
        PENALTIES.append(penalty)
PENALTIES = np.array(PENALTIES)
TEMPLATES = np.array(TEMPLATES)


def analyse_audio(y, sr):
    """Retourne (tonalité, bpm, [(début, fin, accord)])."""
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr)
    total = chroma.mean(axis=1)
    keys = [(np.corrcoef(total, np.roll(profile, r))[0, 1], f"{NOTES[r]} {mode}")
            for mode, profile in (("major", MAJ), ("minor", MIN))
            for r in range(12)]
    key = max(keys)[1]

    tempo, beats = librosa.beat.beat_track(y=y, sr=sr)
    n = chroma.shape[1]
    beats = beats.astype(int)
    # Temps fort = décalage où l'harmonie change le plus
    if len(beats) > 2 * TEMPS_PAR_ACCORD:
        parts = np.split(chroma, beats, axis=1)
        v = np.array([np.median(p, axis=1) if p.size else np.zeros(12) for p in parts])
        change = np.linalg.norm(np.diff(v, axis=0), axis=1)  # un score par temps
        phase = max(range(TEMPS_PAR_ACCORD),
                    key=lambda k: change[k::TEMPS_PAR_ACCORD].mean())
        beats = beats[phase::TEMPS_PAR_ACCORD]
    edges = np.unique(np.concatenate(([0], beats, [n]))).astype(int)
    rms = librosa.feature.rms(y=y)[0]
    silence = 0.05 * rms.max()

    chords = []
    for a, b in zip(edges[:-1], edges[1:]):
        if b <= a or rms[a:b].mean() <= silence:
            continue
        v = np.median(chroma[:, a:b], axis=1)
        score = TEMPLATES @ (v / (np.linalg.norm(v) + 1e-9)) - PENALTIES
        name = NAMES[int(np.argmax(score))]
        start, end = (float(x) for x in librosa.frames_to_time([a, b], sr=sr))
        if chords and chords[-1][2] == name and start - chords[-1][1] < 0.01:
            chords[-1] = (chords[-1][0], end, name)
        else:
            chords.append((start, end, name))
    return key, float(np.atleast_1d(tempo)[0]), chords


def analyse_job(sb, job_id):
    """Analyse basse + autres (voix et batterie écartées)."""
    stems = sb.table("stems").select("name,path").eq("job_id", job_id).execute().data
    paths = {s["name"]: s["path"] for s in stems}
    mix, sr = None, 22050
    with tempfile.TemporaryDirectory() as tmp:
        for name in ("other", "bass"):
            f = Path(tmp) / f"{name}.mp3"
            f.write_bytes(sb.storage.from_("audio").download(paths[name]))
            y, _ = librosa.load(f, sr=sr)
            mix = y if mix is None else mix[:len(y)] + y[:len(mix)]
    key, bpm, chords = analyse_audio(mix, sr)
    sb.table("chords").delete().eq("job_id", job_id).execute()
    if chords:
        sb.table("chords").insert([
            {"job_id": job_id, "start_s": round(a, 3), "end_s": round(b, 3), "chord": c}
            for a, b, c in chords]).execute()
    sb.table("jobs").update({"musical_key": key, "bpm": round(bpm, 1)}
                            ).eq("id", job_id).execute()
    print("Analysé :", key, f"{bpm:.0f} BPM,", len(chords), "accords")


if __name__ == "__main__":
    from dotenv import load_dotenv
    from supabase import create_client

    load_dotenv(Path(__file__).with_name(".env.local"))
    sb = create_client(os.environ["NEXT_PUBLIC_SUPABASE_URL"],
                       os.environ["SUPABASE_SECRET_KEY"])
    todo = (sb.table("jobs").select("id").eq("status", "done")
            .is_("musical_key", "null").execute().data)
    for job in todo:
        analyse_job(sb, job["id"])