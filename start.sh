#!/bin/sh
if [ ! -x ./yt-dlp ]; then
  node -e "fetch('https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux').then(async r=>{if(!r.ok)throw new Error(r.status);const fs=require('fs');fs.writeFileSync('yt-dlp',Buffer.from(await r.arrayBuffer()));fs.chmodSync('yt-dlp',0o755);console.log('yt-dlp downloaded')}).catch(e=>console.error('yt-dlp download failed',e.message))"
fi
exec node src/server.js
