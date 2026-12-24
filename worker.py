"""Worker local : sépare les chants au statut 'uploaded'."""
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from analyse import analyse_job

from dotenv import load_dotenv
from supabase import create_client

load_dotenv(Path(__file__).with_name(".env.local"))
sb = create_client(os.environ["NEXT_PUBLIC_SUPABASE_URL"],
                   os.environ["SUPABASE_SECRET_KEY"])
bucket = sb.storage.from_("audio")
skipped = set()


def duration(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True)
    return float(out.stdout.strip())


def process(job):
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        source = tmp / ("source" + Path(job["source_path"]).suffix)
        source.write_bytes(bucket.download(job["source_path"]))

        # Débit des crédits AVANT le calcul
        try:
            sb.rpc("start_job", {"p_job": job["id"],
                                 "p_duration": duration(source)}).execute()
        except Exception as e:
            sb.table("jobs").update({
                "status": "failed",
                "error": str(e)[:500],
            }).eq("id", job["id"]).eq("status", "uploaded").execute()
            raise
        try:
            subprocess.run([sys.executable, "-m", "demucs", "--mp3",
                            "-o", str(tmp / "out"), str(source)], check=True)
            for stem in (tmp / "out" / "htdemucs" / "source").glob("*.mp3"):
                remote = f'{job["user_id"]}/{job["id"]}/{stem.name}'
                bucket.upload(remote, stem.read_bytes(),
                              {"content-type": "audio/mpeg", "upsert": "true"})
                sb.table("stems").upsert(
                    {"job_id": job["id"], "name": stem.stem, "path": remote},
                    on_conflict="job_id,name").execute()
            sb.table("jobs").update({"status": "done"}).eq("id", job["id"]).execute()
            print("Terminé :", job["title"])
            try:
                analyse_job(sb, job["id"])
            except Exception as e:
                print("Analyse échouée :", e)
        except BaseException as e:  # inclut Ctrl+C : remboursement
            sb.rpc("fail_job", {"p_job": job["id"],
                                "p_error": str(e)[:500]}).execute()
            raise


print("Worker prêt. Ctrl+C pour arrêter.")
while True:
    jobs = (sb.table("jobs").select("*").eq("status", "uploaded")
            .order("created_at").execute().data)
    for job in jobs:
        if job["id"] in skipped:
            continue
        try:
            process(job)
        except Exception as e:
            skipped.add(job["id"])
            print("Échec :", job["title"], e)
    time.sleep(5)
