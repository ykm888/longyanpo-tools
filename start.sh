#!/bin/sh
if [ ! -x ./yt-dlp ]; then
  curl -L -o yt-dlp https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux && chmod +x yt-dlp || true
fi
if [ ! -x ./ffmpeg ]; then
  curl -L -o ffmpeg.tar.xz https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz && tar -xf ffmpeg.tar.xz --wildcards '*/ffmpeg' --strip-components=1 && chmod +x ffmpeg || true
fi
exec node src/server.js
