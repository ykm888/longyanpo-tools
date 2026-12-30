#!/bin/sh
# Ensure yt-dlp exists. The Railway Node runtime image has no curl, so the
# old curl-based download silently failed (|| true) and YouTube parsing
# reported "yt-dlp 未安装". Download with node (always present) instead,
# verify the binary runs, and log loudly on failure. ffmpeg is provided by
# the @ffmpeg-installer/ffmpeg npm dependency (and by the Dockerfile).
if command -v yt-dlp >/dev/null 2>&1 && yt-dlp --version >/dev/null 2>&1; then
  echo "yt-dlp found in PATH: $(yt-dlp --version)"
elif [ -x ./yt-dlp ] && ./yt-dlp --version >/dev/null 2>&1; then
  echo "yt-dlp found at ./yt-dlp: $(./yt-dlp --version)"
else
  echo "yt-dlp missing, downloading with node..."
  node -e '
const fs = require("fs");
const { execFileSync } = require("child_process");
const url = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux";
(async () => {
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { redirect: "follow" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 10 * 1024 * 1024) throw new Error("download too small: " + buf.length);
      fs.writeFileSync("./yt-dlp.tmp", buf);
      fs.chmodSync("./yt-dlp.tmp", 0o755);
      const version = execFileSync("./yt-dlp.tmp", ["--version"], { encoding: "utf8" }).trim();
      fs.renameSync("./yt-dlp.tmp", "./yt-dlp");
      console.log("yt-dlp downloaded OK, version " + version + ", bytes " + buf.length);
      return;
    } catch (e) {
      lastErr = e;
      console.error("yt-dlp download attempt " + attempt + " failed: " + e.message);
      try { fs.unlinkSync("./yt-dlp.tmp"); } catch {}
    }
  }
  console.error("ERROR: yt-dlp download failed after 3 attempts: " + (lastErr && lastErr.message));
  process.exit(1);
})();
' || echo "ERROR: yt-dlp unavailable, YouTube download will fail until next restart"
fi
# ffmpeg check (system ffmpeg from Dockerfile, else @ffmpeg-installer)
if command -v ffmpeg >/dev/null 2>&1; then
  echo "ffmpeg found: $(ffmpeg -version 2>/dev/null | head -1)"
elif [ -x ./node_modules/@ffmpeg-installer/linux-x64/ffmpeg ]; then
  echo "ffmpeg found via @ffmpeg-installer: $(./node_modules/@ffmpeg-installer/linux-x64/ffmpeg -version 2>/dev/null | head -1)"
else
  echo "WARN: ffmpeg not found, audio/image features may fail"
fi
exec node src/server.js
