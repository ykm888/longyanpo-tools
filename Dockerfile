FROM node:22-bookworm-slim

# Node 22+ is required as yt-dlp's JavaScript runtime for YouTube.
# yt-dlp + ffmpeg are installed at build time so YouTube download does not
# depend on curl/wget being present in the runtime image.
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl ffmpeg fonts-noto-cjk \
  && curl -fL -o /usr/local/bin/yt-dlp https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux \
  && chmod +x /usr/local/bin/yt-dlp \
  && yt-dlp --version \
  && ffmpeg -version | head -1 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY src ./src
COPY start.sh ./start.sh

ENV NODE_ENV=production
EXPOSE 8080
CMD ["sh", "start.sh"]
