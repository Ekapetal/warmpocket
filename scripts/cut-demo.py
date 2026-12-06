"""
Cut the raw recording into the final demo and encode it as MP4 (H.264).

The raw capture is ~174s because every scene waits for a real chain
transaction. This trims the dead waiting time, keeps the meaningful beats,
and burns in title cards so the video reads clearly when watched muted.

Requires a full ffmpeg build (libx264 + drawtext).
"""
import subprocess, os, re, shutil, glob

FF = r"C:\Users\AimeeSong\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg.Shared_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build-shared\bin\ffmpeg.exe"
DEMO = r"F:\dorahacks\3.Gnome Tavern(4585907)\warmpocket\demo"
SRC = os.path.join(DEMO, "warmpocket-demo-raw.webm")
# The on-chain page is its own take because gnoweb renders slowly.
CHAIN_SRC = os.path.join(DEMO, "chain", "chain.webm")
OUT = os.path.join(DEMO, "warmpocket-demo.mp4")

# (start, end, title card shown at the bottom-left of the segment)
SEGMENTS = [
    (8, 15,   "WarmPocket | Gift envelopes that arrive right on time"),
    (30, 40,  "Connect the wallet | Adena - Onyx testnet"),
    (44, 53,  "Pick a theme and a schedule | Monthly - 6 installments - a time zone"),
    (60, 67,  "Create the plan | One signed transaction, funds escrowed on chain"),
    (74, 81,  "A recurring plan, confirmed on chain"),
    (93, 100, "The recipient opens the link | A single clean claim page"),
    (104, 113,"The envelope opens | Success card and confetti"),
    (117, 126,"A plan installment is claimed | Paid 1/6"),
    (134, 142,"Progress is verifiable | Paid 1/6 - next unlock time"),
    (150, 158,"Six envelope animations | classic - neon - paper - luxury - petal - coin"),
    (164, 173,"English first, Chinese on demand | One switch, links keep the language"),
]

# In a filtergraph, Windows drive letters need the colon escaped and the
# separators flipped to forward slashes.
FONT = "C\\:/Windows/Fonts/segoeui.ttf"
FONT_BOLD = "C\\:/Windows/Fonts/segoeuib.ttf"


def run(args, quiet=False):
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stderr[-2500:])
        raise SystemExit("ffmpeg failed: " + " ".join(args[:4]))
    if not quiet:
        print(r.stderr.strip().splitlines()[-1] if r.stderr.strip() else "ok")
    return r


def esc(text):
    return (text.replace("\\", r"\\").replace(":", r"\:")
                .replace("'", r"\'").replace("[", r"\[").replace("]", r"\]"))


def main():
    work = os.path.join(DEMO, "cut")
    shutil.rmtree(work, ignore_errors=True)
    os.makedirs(work, exist_ok=True)

    parts = []

    # Opening shot: the on-chain realm page, from its own recording.
    chain_out = os.path.join(work, "chain.mp4")
    run([FF, "-y", "-ss", "6", "-t", "7", "-i", CHAIN_SRC,
         "-vf", "scale=1440:900:force_original_aspect_ratio=decrease,"
                "pad=1440:900:(ow-iw)/2:(oh-ih)/2,"
                "drawbox=x=0:y=h-150:w=iw:h=150:color=black@0.42:t=fill,"
                f"drawtext=fontfile='{FONT_BOLD}':text='{esc('Every WarmPocket lives on chain')}':"
                f"fontcolor=white:fontsize=30:x=56:y=h-108:shadowcolor=black@0.55:shadowx=2:shadowy=2,"
                f"drawtext=fontfile='{FONT}':text='{esc('Gno.land testnet - every gift is verifiable')}':"
                f"fontcolor=white@0.82:fontsize=20:x=56:y=h-64:shadowcolor=black@0.55:shadowx=2:shadowy=2",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "22",
         "-pix_fmt", "yuv420p", "-an", chain_out], quiet=True)
    parts.append(chain_out)
    print("  segment chain: on-chain render page (own take)")

    for i, (start, end, title) in enumerate(SEGMENTS):
        out = os.path.join(work, f"s{i:02d}.mp4")
        # Split the caption into a bold line and a lighter second line.
        if "|" in title:
            main_t, sub_t = [x.strip() for x in title.split("|", 1)]
        else:
            main_t, sub_t = title, ""

        draw = (
            f"drawtext=fontfile='{FONT_BOLD}':text='{esc(main_t)}':"
            f"fontcolor=white:fontsize=30:x=56:y=h-108:box=0:shadowcolor=black@0.55:shadowx=2:shadowy=2"
        )
        if sub_t:
            draw += (
                f",drawtext=fontfile='{FONT}':text='{esc(sub_t)}':"
                f"fontcolor=white@0.82:fontsize=20:x=56:y=h-64:box=0:shadowcolor=black@0.55:shadowx=2:shadowy=2"
            )
        # A soft dark band behind the captions so they stay readable.
        draw = (
            f"drawbox=x=0:y=h-150:w=iw:h=150:color=black@0.42:t=fill,"
            + draw
        )

        run([FF, "-y", "-ss", str(start), "-t", str(end - start), "-i", SRC,
             "-vf", f"scale=1440:900:force_original_aspect_ratio=decrease,"
                    f"pad=1440:900:(ow-iw)/2:(oh-ih)/2,{draw}",
             "-c:v", "libx264", "-preset", "veryfast", "-crf", "22",
             "-pix_fmt", "yuv420p", "-an", out], quiet=True)
        parts.append(out)
        print(f"  segment {i:02d}: {start:>3}-{end:<3} ({end-start}s)  {main_t}")

    # Concatenate with filter_complex: the concat demuxer mis-detects the
    # duration of these segments.
    inputs = []
    for p in parts:
        inputs += ["-i", p]
    chain = "".join(f"[{i}:v]" for i in range(len(parts)))
    graph = f"{chain}concat=n={len(parts)}:v=1:a=0[out]"

    run([FF, "-y"] + inputs +
        ["-filter_complex", graph, "-map", "[out]",
         "-c:v", "libx264", "-preset", "medium", "-crf", "21",
         "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT], quiet=True)

    # Read the final duration with ffprobe (the ffmpeg banner output is
    # multi-line and easy to mis-parse).
    probe = os.path.join(os.path.dirname(FF), "ffprobe.exe")
    r = subprocess.run([probe, "-v", "error", "-show_entries", "format=duration",
                        "-of", "default=noprint_wrappers=1:nokey=1", OUT],
                       capture_output=True, text=True)
    total = float(r.stdout.strip() or 0)
    print(f"\noutput   : {OUT}")
    print(f"duration : {total:.1f}s")
    print(f"size     : {os.path.getsize(OUT)/1024/1024:.1f} MB")


if __name__ == "__main__":
    main()
