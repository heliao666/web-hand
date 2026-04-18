#!/usr/bin/env python3
import sys
import os
import json
import requests
import subprocess
import tempfile

SILICONFLOW_API_URL = "https://api.siliconflow.cn/v1/audio/transcriptions"
MODEL = "FunAudioLLM/SenseVoiceSmall"
MAX_FILE_SIZE = 50 * 1024 * 1024

def extract_audio(video_path: str) -> str | None:
    tmp = tempfile.NamedTemporaryFile(suffix=".mp3", delete=False)
    tmp.close()
    try:
        result = subprocess.run(
            ["ffmpeg", "-i", video_path, "-vn", "-acodec", "libmp3lame", "-q:a", "5", "-y", tmp.name],
            capture_output=True, timeout=120
        )
        if result.returncode != 0:
            print(f"[SiliconFlow] ffmpeg error: {result.stderr.decode()[:200]}", file=sys.stderr)
            os.unlink(tmp.name)
            return None
        return tmp.name
    except Exception as e:
        print(f"[SiliconFlow] ffmpeg exception: {e}", file=sys.stderr)
        os.unlink(tmp.name)
        return None

def transcribe(video_path: str) -> str:
    api_key = os.environ.get("SILICONFLOW_API_KEY", "")
    if not api_key:
        dot_env = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".env")
        if os.path.exists(dot_env):
            with open(dot_env) as f:
                for line in f:
                    line = line.strip()
                    if line.startswith("SILICONFLOW_API_KEY="):
                        api_key = line.split("=", 1)[1].strip().strip('"').strip("'")
                        break

    if not api_key:
        print("[SiliconFlow] ERROR: SILICONFLOW_API_KEY not set", file=sys.stderr)
        return ""

    if not os.path.exists(video_path):
        print(f"[SiliconFlow] ERROR: file not found: {video_path}", file=sys.stderr)
        return ""

    file_size = os.path.getsize(video_path)
    audio_path = None
    upload_path = video_path

    if file_size > MAX_FILE_SIZE:
        print(f"[SiliconFlow] File too large ({file_size // 1024 // 1024}MB), extracting audio...", file=sys.stderr)
        audio_path = extract_audio(video_path)
        if audio_path:
            upload_path = audio_path
            audio_size = os.path.getsize(upload_path)
            print(f"[SiliconFlow] Audio extracted: {audio_size // 1024}KB", file=sys.stderr)
        else:
            print("[SiliconFlow] Audio extraction failed, trying original file...", file=sys.stderr)

    print(f"[SiliconFlow] Transcribing: {os.path.basename(upload_path)}", file=sys.stderr)

    try:
        with open(upload_path, "rb") as f:
            files = {"file": (os.path.basename(upload_path), f)}
            data = {"model": MODEL}
            headers = {"Authorization": f"Bearer {api_key}"}
            resp = requests.post(SILICONFLOW_API_URL, headers=headers, files=files, data=data, timeout=180)

        if audio_path:
            try: os.unlink(audio_path)
            except: pass

        if resp.status_code != 200:
            print(f"[SiliconFlow] API error: {resp.status_code} {resp.text[:200]}", file=sys.stderr)
            return ""

        result = resp.json()
        text = result.get("text", "")
        if not text:
            print("[SiliconFlow] Empty transcript", file=sys.stderr)
            return ""

        print(f"[SiliconFlow] Transcript OK, length={len(text)}", file=sys.stderr)
        return text
    except Exception as e:
        if audio_path:
            try: os.unlink(audio_path)
            except: pass
        print(f"[SiliconFlow] Error: {e}", file=sys.stderr)
        return ""

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: transcribe.py <video_path>", file=sys.stderr)
        sys.exit(1)
    text = transcribe(sys.argv[1])
    print(text)
