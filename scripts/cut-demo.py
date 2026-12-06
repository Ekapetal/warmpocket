"""
Cut the raw recording into the final demo and encode it as MP4 (H.264).

The raw capture is ~174s because every scene waits for a real chain
transaction. This trims the dead waiting time, keeps the meaningful beats,
and burns in title cards so the video reads clearly when watched muted.

Requires a full ffmpeg build (libx264 + drawtext).
"""
import subprocess, os, re, shutil, glob


def find_ffmpeg():
    """Locate a full ffmpeg build (needs libx264 + drawtext).

    The ffmpeg bundled with Playwright is a stripped build without those
    features, so it cannot be used here. Set FFMPEG_BIN to override the search.
    """
    env = os.environ.get("FFMPEG_BIN")
    if env:
        return env

    candidates = []
    winget = os.path.expandvars(
        r"%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg.Shared_Microsoft.Winget.Source_8wekyb3d8bbwe"
    )
    if os.path.isdir(winget):
        for d in os.listdir(winget):
            binp = os.path.join(winget, d, "bin")
            if os.path.isdir(binp):
                candidates.append(os.path.join(binp, "ffmpeg.exe"))
    for name in ("ffmpeg", "ffmpeg.exe"):
        found = shutil.which(name)
        if found:
            candidates.append(found)

    for c in candidates:
        if os.path.isfile(c):
            return c

    raise SystemExit(
        "A full ffmpeg build is required (libx264 + drawtext).\n"
        "Install one with: winget install Gyan.FFmpeg.Shared\n"
        "or set FFMPEG_BIN to the ffmpeg executable."
    )


FF = find_ffmpeg()
DEMO = r"F:\dorahacks\3.Gnome Tavern(4585907)\warmpocket\demo"
SRC = os.path.join(DEMO, "warmpocket-demo-raw.webm")
# The on-chain page is its own take because gnoweb renders slowly.
CHAIN_SRC = os.path.join(DEMO, "chain", "chain.webm")
# Keep the original release untouched; new renders go to a separate file.
OUT_NAME = os.environ.get("DEMO_OUT", "warmpocket-demo-gray-shadow.mp4")
OUT = os.path.join(DEMO, OUT_NAME)

# Caption style: "plate" (dark background + gray shadow) or "metallic"
# (no background, light silver text with a dark bevel). Set CAPTION_STYLE=metallic.
CAPTION_STYLE = os.environ.get("CAPTION_STYLE", "plate")

# (start, end, title card shown at the bottom-left of the segment)
SEGMENTS = [
    (8, 15,   "WarmPocket", "Gift envelopes that arrive right on time"),
    (22, 30,  "Connect the wallet", "Adena - Onyx testnet (onyx-1)"),
    (32, 42,  "Pick a theme and a schedule", "Monthly - 6 installments - a first-claim time"),
    (48, 55,  "Create the plan", "One signed transaction, funds escrowed on chain"),
    (62, 70,  "The share link is ready", "One link, one clean claim page"),
    (78, 88,  "A recurring plan, confirmed", "Monthly installments with an exact unlock time"),
    (94, 102, "The recipient opens the link", "A dedicated page with a floating envelope"),
    (104, 113,"The envelope opens", "Success card and confetti"),
    (110, 114,"A plan installment is claimed", "Paid 1/6 - the next one unlocks on schedule"),
    (117, 120,"My WarmPockets", "Every record, verifiable on chain"),
    (120, 126,"Six envelope animations", "classic - neon - paper - luxury - petal - coin"),
    (127, 133,"English first, Chinese on demand", "One switch, and shared links keep the language"),
]

# In a filtergraph, Windows drive letters need the colon escaped and the
# separators flipped to forward slashes.
FRAME_W, FRAME_H = 1440, 900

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


def metallic_caption(main_t, sub_t, title_y, sub_y, x=64):
    """No plate, no drop shadow: silver glyphs with a thin dark edge."""
    def txt(font, text, color, size, px, py):
        return (f"drawtext=fontfile='{font}':text='{esc(text)}':"
                f"fontcolor={color}:fontsize={size}:borderw=2:bordercolor=0x3A3A3A@0.95:"
                f"x={px}:y={py}")

    filters = [
        txt(FONT_BOLD, main_t, "0xF4F4F4", 34, x, title_y),
    ]
    if sub_t:
        filters.append(txt(FONT, sub_t, "0xDEDEDE", 22, x, sub_y))
    return ",".join(filters)


def main():
    work = os.path.join(DEMO, "cut")
    shutil.rmtree(work, ignore_errors=True)
    os.makedirs(work, exist_ok=True)

    parts = []

    # Opening shot: the on-chain realm page, from its own recording.
    chain_out = os.path.join(work, "chain.mp4")
    chain_box = 118
    chain_plate_y = FRAME_H - chain_box - 34
    if CAPTION_STYLE == "metallic":
        chain_draw = metallic_caption(
            "Every WarmPocket lives on chain",
            "Gno.land testnet - every gift is verifiable",
            chain_plate_y + 26, FRAME_H - 58)
    else:
        chain_draw = (
            f"drawbox=x=40:y={chain_plate_y}:w=780:h={chain_box}:color=black@0.86:t=fill"
            f",drawbox=x=40:y={chain_plate_y}:w=780:h=3:color=white@0.55:t=fill"
            f",drawtext=fontfile='{FONT_BOLD}':text='{esc('Every WarmPocket lives on chain')}':"
            f"fontcolor=white:fontsize=34:shadowcolor=gray@0.85:shadowx=0:shadowy=3:x=64:y={chain_plate_y + 26}"
            f",drawtext=fontfile='{FONT}':text='{esc('Gno.land testnet - every gift is verifiable')}':"
            f"fontcolor=white@0.88:fontsize=22:shadowcolor=gray@0.85:shadowx=0:shadowy=2:x=64:y={FRAME_H - 58}"
        )
    run([FF, "-y", "-ss", "6", "-t", "7", "-i", CHAIN_SRC,
         "-vf", "scale=1440:900:force_original_aspect_ratio=decrease,"
                f"pad=1440:900:(ow-iw)/2:(oh-ih)/2,{chain_draw}",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "22",
         "-pix_fmt", "yuv420p", "-an", chain_out], quiet=True)
    parts.append(chain_out)
    print("  segment chain: on-chain render page (own take)")

    for i, (start, end, main_t, sub_t) in enumerate(SEGMENTS):
        out = os.path.join(work, f"s{i:02d}.mp4")

        # Caption styling: the default keeps the dark plate for contrast;
        # CAPTION_STYLE=metallic removes it and uses beveled silver glyphs.
        box_h = 118
        plate_y = FRAME_H - box_h - 34
        title_y = plate_y + 26
        sub_y = FRAME_H - 58
        if CAPTION_STYLE == "metallic":
            draw = metallic_caption(main_t, sub_t, title_y, sub_y)
        else:
            draw = (
                f"drawbox=x=40:y={plate_y}:w=760:h={box_h}:color=black@0.86:t=fill"
                f",drawbox=x=40:y={plate_y}:w=760:h=3:color=white@0.55:t=fill"
            )
            draw += (
                f",drawtext=fontfile='{FONT_BOLD}':text='{esc(main_t)}':"
                f"fontcolor=white:fontsize=34:box=0:"
                f"shadowcolor=gray@0.85:shadowx=0:shadowy=3:"
                f"x=64:y={title_y}"
            )
            if sub_t:
                draw += (
                    f",drawtext=fontfile='{FONT}':text='{esc(sub_t)}':"
                    f"fontcolor=white@0.88:fontsize=22:box=0:"
                    f"shadowcolor=gray@0.85:shadowx=0:shadowy=2:"
                    f"x=64:y={sub_y}"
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
