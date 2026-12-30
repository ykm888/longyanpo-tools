// YouTube parser/downloader via yt-dlp binary (./yt-dlp or PATH).
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const LOCAL_BIN = new URL('../yt-dlp', import.meta.url).pathname;
let BIN = fs.existsSync(LOCAL_BIN) ? LOCAL_BIN : 'yt-dlp';
export { BIN };
export const YT_DLP_URL = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux';
let healPromise = null;
// Self-heal: if yt-dlp disappears (fresh container, failed build download),
// re-download it with node fetch and retry once.
export function ensureYtDlp() {
  if (!healPromise) {
    healPromise = (async () => {
      const res = await fetch(YT_DLP_URL, { redirect: 'follow' });
      if (!res.ok) throw new Error('yt-dlp 下载失败 HTTP ' + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 10 * 1024 * 1024) throw new Error('yt-dlp 下载不完整');
      fs.writeFileSync(LOCAL_BIN + '.tmp', buf);
      fs.chmodSync(LOCAL_BIN + '.tmp', 0o755);
      fs.renameSync(LOCAL_BIN + '.tmp', LOCAL_BIN);
      BIN = LOCAL_BIN;
      console.log('yt-dlp self-healed, bytes ' + buf.length);
    })().finally(() => { healPromise = null; });
  }
  return healPromise;
}
// Do NOT force player_client=android,ios,tv: those clients now hit
// "Sign in to confirm you're not a bot" / "Only images are available"
// on many ordinary videos. The default client works when yt-dlp can
// use node as its JavaScript runtime for signature solving.
export const YT_ARGS = ['--no-playlist', '--js-runtimes', 'node'];
const FORMAT = 'best[ext=mp4]/best';

export function ytUrl(text) {
  const m = String(text || '').match(/https?:\/\/[^\s"'<>]+/);
  const u = m ? m[0] : '';
  return /(youtube\.com|youtu\.be)/.test(u) ? u : '';
}

// Only report DRM when yt-dlp explicitly says the video is DRM protected.
// The old check (err.includes('DRM')) mislabelled unrelated failures.
export function ytError(err) {
  const s = String(err || '');
  if (/is DRM protected|DRM[- ]protected|protected by DRM/i.test(s)) {
    return '这个视频有DRM版权保护，无法下载，换个普通视频试试';
  }
  if (/Sign in to confirm.*not a bot/i.test(s)) {
    return 'YouTube要求验证不是机器人，稍后再试或换个链接';
  }
  if (/Requested format is not available|Only images are available|No video formats found/i.test(s)) {
    return '这个视频没有可下载的格式，换个链接试试';
  }
  if (/Private video|Video unavailable|This video is unavailable|removed by the uploader/i.test(s)) {
    return '视频不可用（私有、已删除或地区限制）';
  }
  const lines = s.split('\n').map(x => x.trim()).filter(x => x.startsWith('ERROR:'));
  const last = lines.length ? lines[lines.length - 1].replace(/^ERROR:\s*(\[[^\]]+\]\s*[^:]+:\s*)?/, '') : '';
  return '解析失败' + (last ? '：' + last.slice(0, 200) : '，换个链接试试');
}

export async function runYt(args, timeout = 60000) {
  try { return await runYtOnce(args, timeout); }
  catch (e) {
    if (e.message !== 'yt-dlp 未安装') throw e;
    await ensureYtDlp();
    return runYtOnce(args, timeout);
  }
}
function runYtOnce(args, timeout = 60000) {
  return new Promise((resolve, reject) => {
    const p = spawn(BIN, args, { timeout });
    let out = '', err = '';
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { err += d; });
    p.on('error', () => reject(new Error('yt-dlp 未安装')));
    p.on('close', code => resolve({ code, out, err }));
  });
}

export async function parseYoutube(input) {
  const url = ytUrl(input);
  if (!url) throw new Error('请粘贴 YouTube 链接');
  const { code, out, err } = await runYt(['-J', ...YT_ARGS, url]);
  if (code !== 0) throw new Error(ytError(err));
  try {
    const j = JSON.parse(out);
    return { title: j.title, duration: j.duration, thumbnail: j.thumbnail, url };
  } catch { throw new Error('解析失败'); }
}

export async function streamYoutube(input, res, req) {
  const url = ytUrl(input);
  if (!url) { res.writeHead(400); return res.end('bad url'); }
  try {
    const { code, out, err } = await runYt(['-g', '-f', FORMAT, ...YT_ARGS, url]);
    const direct = out.trim().split('\n')[0];
    if (code !== 0 || !/^https?:\/\//.test(direct)) throw new Error(ytError(err));
    const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
    if (req && req.headers && req.headers.range) headers.Range = req.headers.range;
    const up = await fetch(direct, { headers });
    if ((up.ok || up.status === 206) && up.body) {
      res.writeHead(up.status, {
        'Content-Type': up.headers.get('content-type') || 'video/mp4',
        'Content-Disposition': 'attachment; filename="youtube.mp4"',
        'Accept-Ranges': 'bytes',
        ...(up.headers.get('content-length') ? { 'Content-Length': up.headers.get('content-length') } : {}),
        ...(up.headers.get('content-range') ? { 'Content-Range': up.headers.get('content-range') } : {}),
      });
      for await (const ch of up.body) {
        if (res.destroyed) break;
        if (!res.write(ch)) await new Promise(r => res.once('drain', r));
      }
      return res.end();
    }
    try { await up.body?.cancel(); } catch {}
  } catch (e) {
    if (res.headersSent) { try { res.end(); } catch {} return; }
    if (e.message === 'yt-dlp 未安装' || /DRM|机器人|没有可下载|视频不可用/.test(e.message)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: e.message }));
    }
  }
  const p = spawn(BIN, ['-f', FORMAT, ...YT_ARGS, '-o', '-', url]);
  res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Disposition': 'attachment; filename="youtube.mp4"' });
  p.stdout.pipe(res);
  p.on('error', () => { try { res.end(); } catch {} });
  res.on('close', () => { try { p.kill(); } catch {} });
}

export const YT_HTML = '';
