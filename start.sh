#!/bin/sh
if [ ! -x ./yt-dlp ]; then
  curl -L -o yt-dlp https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux && chmod +x yt-dlp || true
fi
exec node src/server.js
