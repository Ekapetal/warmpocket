"""Download the ffmpeg essentials zip with HTTP range resume, then extract it."""
import os, sys, time, zipfile, urllib.request

URL = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip"
DST = r"C:\Users\AimeeSong\AppData\Local\Temp\ffmpeg-essentials.zip"
OUTDIR = r"C:\Users\AimeeSong\AppData\Local\Temp\ffmpeg-full"

CHUNK = 512 * 1024


def size_of(url):
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return int(r.headers.get("Content-Length", 0))


def main():
    total = size_of(URL)
    print("remote size:", total)
    if not total:
        print("no content-length")
        return 1

    for attempt in range(40):
        have = os.path.getsize(DST) if os.path.exists(DST) else 0
        if have >= total:
            break
        start = have
        req = urllib.request.Request(
            URL, headers={"User-Agent": "Mozilla/5.0", "Range": f"bytes={start}-"}
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as r, open(DST, "ab") as f:
                while True:
                    buf = r.read(CHUNK)
                    if not buf:
                        break
                    f.write(buf)
        except Exception as e:
            print(f"  attempt {attempt}: {e} (have {os.path.getsize(DST)}/{total})")
            time.sleep(2)
            continue
        now = os.path.getsize(DST)
        print(f"  attempt {attempt}: {now}/{total} ({100*now/total:.1f}%)")
        if now == have:
            time.sleep(2)

    have = os.path.getsize(DST)
    print("downloaded:", have, "/", total)
    if have < total:
        print("INCOMPLETE")
        return 1

    with zipfile.ZipFile(DST) as z:
        bad = z.testzip()
        if bad:
            print("corrupt entry:", bad)
            return 1
        z.extractall(OUTDIR)
    print("extracted to", OUTDIR)
    return 0


if __name__ == "__main__":
    sys.exit(main())
