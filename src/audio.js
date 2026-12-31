import { spawn } from 'node:child_process';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let FFMPEG = existsSync('./ffmpeg') ? './ffmpeg' : 'ffmpeg';
try { const m = await import('@ffmpeg-installer/ffmpeg'); if (m.default?.path && existsSync(m.default.path)) FFMPEG = m.default.path; } catch {}
const MAX = 200 * 1024 * 1024;

function run(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, args);
    let err = '';
    p.stderr.on('data', d => { err += d; });
    p.on('error', reject);
    p.on('close', code => code === 0 ? resolve() : reject(new Error(err.slice(-300))));
  });
}

export async function extractAudio(req, res) {
  const dir = await mkdtemp(join(tmpdir(), 'au-'));
  const input = join(dir, 'in.video');
  try {
    let size = 0;
    await new Promise((resolve, reject) => {
      const ws = createWriteStream(input);
      req.on('data', ch => { size += ch.length; if (size > MAX) { req.destroy(); reject(new Error('视频太大了，最大200MB')); } });
      req.pipe(ws);
      ws.on('finish', resolve);
      ws.on('error', reject);
      req.on('error', reject);
    });
    if (!size) throw new Error('没有收到视频文件');
    // 先无损抽音轨(m4a)，失败再转 mp3
    let out = join(dir, 'out.m4a'), name = 'audio.m4a', type = 'audio/mp4';
    try {
      await run(['-y', '-i', input, '-vn', '-c:a', 'copy', out]);
    } catch {
      out = join(dir, 'out.mp3'); name = 'audio.mp3'; type = 'audio/mpeg';
      await run(['-y', '-i', input, '-vn', '-c:a', 'libmp3lame', '-q:a', '2', out]);
    }
    const buf = await readFile(out);
    if (!buf.length) throw new Error('这个视频里没有声音轨道');
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': buf.length, 'Content-Disposition': `attachment; filename="${name}"` });
    res.end(buf);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: '提取失败：' + (e.message || e) }));
  } finally {
    rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

import { parseDouyin } from './douyin.js';
import { parseKuaishou } from './kuaishou.js';
import { ytUrl } from './youtube.js';

export async function extractAudioFromLink(input, res) {
  const dir = await mkdtemp(join(tmpdir(), 'aul-'));
  try {
    let out = join(dir, 'out.m4a'), name = 'music.m4a', type = 'audio/mp4';
    const yt = ytUrl(input || '');
    if (yt) {
      await new Promise((resolve, reject) => {
        const p = spawn(existsSync('./yt-dlp') ? './yt-dlp' : 'yt-dlp', ['-f', 'bestaudio[ext=m4a]/bestaudio', '-o', out, '--no-playlist', '--js-runtimes', 'node', yt]);
        let err = ''; p.stderr.on('data', d => err += d);
        p.on('error', reject); p.on('close', c => c === 0 ? resolve() : reject(new Error(err.slice(-200))));
      });
    } else {
      const ks = /kuaishou|gifshow|kwaiying|kwai\.com|chenzhongtech/.test(input || '');
      const j = ks ? await parseKuaishou(input) : await parseDouyin(input);
      const referer = ks ? 'https://www.kuaishou.com/' : 'https://www.douyin.com/';
      const vid = join(dir, 'in.mp4');
      const resp = await fetch(j.playUrl, { headers: { Referer: referer, 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' } });
      if (!resp.ok) throw new Error('视频下载失败 ' + resp.status);
      await writeFile(vid, Buffer.from(await resp.arrayBuffer()));
      try {
        await run(['-y', '-i', vid, '-vn', '-c:a', 'copy', out]);
      } catch {
        out = join(dir, 'out.mp3'); name = 'music.mp3'; type = 'audio/mpeg';
        await run(['-y', '-i', vid, '-vn', '-c:a', 'libmp3lame', '-q:a', '2', out]);
      }
    }
    const buf = await readFile(out);
    if (!buf.length) throw new Error('这个视频里没有声音轨道');
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': buf.length, 'Content-Disposition': `attachment; filename="${name}"` });
    res.end(buf);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: '提取失败：' + (e.message || e) }));
  } finally {
    rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
