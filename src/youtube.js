// YouTube parser/downloader via yt-dlp binary (./yt-dlp or PATH).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createReadStream } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';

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


function tierLabel(height, width) {
  // Vertical video: tier by the short side (1080x1920 is 1080p, not 2K).
  const p = width ? Math.min(height, width) : height;
  if (p >= 2160) return '4K ' + p + 'p';
  if (p >= 1440) return '2K ' + p + 'p';
  if (p >= 720) return '高清 ' + p + 'p';
  return '标清 ' + p + 'p';
}
function fmtSize(f) { return f.filesize || f.filesize_approx || 0; }
export function bestAudioFormat(formats) {
  const audios = (formats || []).filter(f => f.acodec && f.acodec !== 'none' && (!f.vcodec || f.vcodec === 'none') && f.protocol === 'https');
  // Prefer m4a at a sane bitrate (format 140-like); the absolute largest
  // audio track can add hundreds of MB to long videos for no benefit.
  audios.sort((a, b) => ((b.ext === 'm4a') - (a.ext === 'm4a'))
    || (Math.abs((a.abr || 128) - 128) - Math.abs((b.abr || 128) - 128)));
  return audios[0] || null;
}
// One tier per height, only heights that actually exist (no fake 4K).
export function buildQualities(formats) {
  const audio = bestAudioFormat(formats);
  const byHeight = new Map();
  for (const f of formats || []) {
    if (!f.height || !f.vcodec || f.vcodec === 'none' || f.protocol !== 'https') continue;
    const combined = !!(f.acodec && f.acodec !== 'none');
    const score = (combined ? 100 : 0) + (f.ext === 'mp4' ? 10 : 0)
      + (String(f.vcodec).startsWith('avc') ? 5 : 0) + (f.fps || 0) / 100;
    const cur = byHeight.get(f.height);
    if (!cur || score > cur.score) byHeight.set(f.height, { f, combined, score });
  }
  return [...byHeight.values()]
    .sort((a, b) => a.f.height - b.f.height)
    .map(({ f, combined }) => ({
      format_id: String(f.format_id),
      height: f.height,
      width: f.width || null,
      label: tierLabel(f.height, f.width),
      combined,
      audio_format_id: combined ? null : (audio ? String(audio.format_id) : null),
      size: fmtSize(f) + (combined || !audio ? 0 : fmtSize(audio)) || null,
    }));
}
export function validFormatId(v) { return /^[A-Za-z0-9_-]{1,24}$/.test(String(v || '')); }

// Download (merging separate video+audio with ffmpeg when needed) to a
// temp file, then stream it out with Range support. Never loads the
// whole file into memory; temp dir is always removed.
export async function serveMergedDownload(url, selector, res, req, name = 'video.mp4') {
  const dir = await mkdtemp(join(tmpdir(), 'dl-'));
  try {
    const { code, err } = await runYt(
      ['-f', selector, ...YT_ARGS, '--max-filesize', '1500M',
       '--merge-output-format', 'mp4', '-o', join(dir, 'out.%(ext)s'), url],
      900000);
    if (code !== 0) throw new Error(ytError(err));
    const files = (await readdir(dir)).filter(f => f.startsWith('out.'));
    if (!files.length) throw new Error('下载失败，没有拿到文件');
    const file = join(dir, files[0]);
    const size = fs.statSync(file).size;
    if (!size) throw new Error('下载失败，文件为空');
    const ext = extname(file).toLowerCase();
    let start = 0, end = size - 1, status = 200;
    const range = req && req.headers && req.headers.range;
    const m = range && /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m && (m[1] || m[2])) {
      if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(+m[2], end); }
      else start = Math.max(0, size - (+m[2]));
      if (start > end || start >= size) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` });
        return res.end();
      }
      status = 206;
    }
    res.writeHead(status, {
      'Content-Type': ext === '.webm' ? 'video/webm' : 'video/mp4',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      ...(status === 206 ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}),
    });
    await new Promise((resolve) => {
      const rs = createReadStream(file, { start, end });
      rs.on('error', resolve);
      res.on('close', () => { rs.destroy(); resolve(); });
      rs.pipe(res);
      rs.on('end', resolve);
    });
  } catch (e) {
    if (!res.headersSent) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: e.message || '下载失败' }));
    } else { try { res.end(); } catch {} }
  } finally {
    rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function parseYoutube(input) {
  const url = ytUrl(input);
  if (!url) throw new Error('请粘贴 YouTube 链接');
  const { code, out, err } = await runYt(['-J', ...YT_ARGS, url]);
  if (code !== 0) throw new Error(ytError(err));
  try {
    const j = JSON.parse(out);
    return { title: j.title, duration: j.duration, thumbnail: j.thumbnail, url, qualities: buildQualities(j.formats) };
  } catch { throw new Error('解析失败'); }
}

export async function streamYoutube(input, res, req, formatId) {
  const url = ytUrl(input);
  if (!url) { res.writeHead(400); return res.end('bad url'); }
  if (formatId) {
    if (!validFormatId(formatId)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: '清晰度参数不对' }));
    }
    // Re-parse and only accept a format_id that really exists for this
    // video, so the selector can never be injected from the query string.
    try {
      const { code, out, err } = await runYt(['-J', ...YT_ARGS, url], 90000);
      if (code !== 0) throw new Error(ytError(err));
      const j = JSON.parse(out);
      const q = buildQualities(j.formats).find(x => x.format_id === String(formatId));
      if (!q) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: '这个清晰度不存在，重新解析试试' }));
      }
      if (!q.combined) {
        const selector = q.audio_format_id ? `${q.format_id}+${q.audio_format_id}` : q.format_id;
        return serveMergedDownload(url, selector, res, req, 'youtube-' + q.height + 'p.mp4');
      }
      // combined format: fall through to direct-URL proxy below
      formatId = q.format_id;
    } catch (e) {
      if (!res.headersSent) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: e.message || '下载失败' }));
      }
      return;
    }
  }
  try {
    const { code, out, err } = await runYt(['-g', '-f', formatId || FORMAT, ...YT_ARGS, url]);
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
  const p = spawn(BIN, ['-f', formatId || FORMAT, ...YT_ARGS, '-o', '-', url]);
  res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Disposition': 'attachment; filename="youtube.mp4"' });
  p.stdout.pipe(res);
  p.on('error', () => { try { res.end(); } catch {} });
  res.on('close', () => { try { p.kill(); } catch {} });
}

export const YT_HTML = '';
