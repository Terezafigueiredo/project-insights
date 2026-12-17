"""Renderiza o vídeo do LinkedIn: 1080×1350 (4:5), 30 fps, 60 s, H.264 + AAC.

Pipeline: Playwright (Chromium headless) captura a composição HTML quadro a quadro, com o
relógio da página controlado (page.clock) para que animações e cliques sejam determinísticos.
Os quadros PNG seguem por pipe para o FFmpeg (libx264). Depois a trilha é mixada.

Uso:
  python video/music.py                     # gera video/build/trilha.wav (trilha original sintetizada)
  python video/render.py                    # vídeo completo -> video/output/project-insights-linkedin.mp4
  python video/render.py --stills 3,10,17   # só quadros de revisão (PNG) nos segundos indicados
"""
import argparse
import functools
import http.server
import subprocess
import threading
import time
from datetime import datetime
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
VID = ROOT / "video"
BUILD, OUT = VID / "build", VID / "output"
FPS, DURATION, W, H = 30, 60, 1080, 1350


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def srt(captions):
    def ts(s):
        ms = int(round(s * 1000))
        return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"
    return "\n".join(f"{i}\n{ts(a)} --> {ts(b)}\n{txt}\n" for i, (a, b, txt, *_) in enumerate(captions, 1))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills", help="segundos separados por vírgula")
    ap.add_argument("--crf", default="17")
    args = ap.parse_args()
    stills = sorted(float(x) for x in args.stills.split(",")) if args.stills else None
    BUILD.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/video/composition.html?render"

    frames = FPS * DURATION
    wanted = {round(s * FPS) for s in stills} if stills else None
    last = max(wanted) if wanted else frames - 1
    ff = None
    if not stills:
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "png", "-i", "-",
                               "-c:v", "libx264", "-preset", "slow", "-crf", args.crf, "-pix_fmt", "yuv420p", "-profile:v", "high",
                               "-level", "4.0", "-r", str(FPS), str(BUILD / "video_sem_audio.mp4")], stdin=subprocess.PIPE)

    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, locale="pt-BR")
        ctx.clock.install(time=datetime(2026, 12, 16, 9, 0, 0))
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        for _ in range(200):
            if page.evaluate("window.READY === true"):
                break
            time.sleep(0.1)
        else:
            raise SystemExit("A composição não ficou pronta: " + "; ".join(errors))
        (OUT / "legendas.srt").write_text(srt(page.evaluate("window.CAPTIONS")), encoding="utf-8")

        prev_ms, t0 = 0, time.time()
        for i in range(last + 1):
            ms = round(i * 1000 / FPS)
            if ms > prev_ms:
                page.clock.run_for(ms - prev_ms)
                prev_ms = ms
            page.evaluate(f"window.seek({i / FPS})")
            if wanted is not None:
                if i in wanted:
                    page.screenshot(path=BUILD / f"still_{i / FPS:05.1f}s.png")
                continue
            ff.stdin.write(page.screenshot(type="png"))
            if i % 150 == 0:
                print(f"  quadro {i}/{frames}  ({time.time() - t0:.0f}s)", flush=True)
        browser.close()
    srv.shutdown()
    if errors:
        print("Erros na página:", errors)
    if ff:
        ff.stdin.close()
        ff.wait()
        music = BUILD / "trilha.wav"
        final = OUT / "project-insights-linkedin.mp4"
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(BUILD / "video_sem_audio.mp4")]
        if music.exists():
            cmd += ["-i", str(music), "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-shortest"]
        cmd += ["-c:v", "copy", "-movflags", "+faststart", str(final)]
        subprocess.run(cmd, check=True)
        print("Vídeo pronto:", final)


if __name__ == "__main__":
    main()
