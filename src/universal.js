// Universal public-link downloader (Bilibili/X/Instagram/Facebook/TikTok...)
// via yt-dlp. Public videos only: DRM / login-required content is reported
// in Chinese and never bypassed.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { runYt, ytError, YT_ARGS, buildQualities, bestAudioFormat, validFormatId, serveMergedDownload } from './youtube.js';

const HOSTS = [
  'bilibili.com', 'b23.tv', 'x.com', 'twitter.com', 'instagram.com',
  'facebook.com', 'fb.watch', 'tiktok.com', 'youtube.com', 'youtu.be',
  'vimeo.com', 'twitch.tv', 'reddit.com', 'weibo.com', 'xiaohongshu.com',
  'xhslink.com', 'dailymotion.com',
];

export function uniUrl(text) {
  const m = String(text || '').match(/https?:\/\/[^\s"'<>]+/);
  if (!m) return '';
  let host = '';
  try { host = new URL(m[0]).hostname.toLowerCase(); } catch { return ''; }
  return HOSTS.some(h => host === h || host.endsWith('.' + h)) ? m[0] : '';
}

function uniError(err) {
  const s = String(err || '');
  if (/login required|log in|sign in|cookies|private|age.restricted|not available in your country|geo/i.test(s)
      && !/Sign in to confirm.*not a bot/i.test(s)) {
    return '这个链接需要登录或不是公开视频，无法下载（只支持公开视频）';
  }
  if (/HTTP Error 412/i.test(s)) return '平台反爬拦截（412），稍后再试或换个链接';
  if (/Unsupported URL/i.test(s)) return '不支持这个链接，换公开视频链接试试';
  return ytError(s);
}

const uniCache = new Map();
export async function getUniInfo(url, force = false) {
  const hit = uniCache.get(url);
  if (!force && hit && Date.now() - hit.at < 20 * 60 * 1000) return hit;
  const { code, out, err } = await runYt(['-J', ...YT_ARGS, url], 90000);
  if (code !== 0) throw new Error(uniError(err));
  let j;
  try { j = JSON.parse(out); } catch { throw new Error('解析失败'); }
  const entry = Array.isArray(j.entries) && j.entries.length ? j.entries[0] : j;
  const formats = entry.formats || j.formats || [];
  const info = {
    at: Date.now(), j, entry, formats,
    qualities: buildQualities(formats), audio: bestAudioFormat(formats),
  };
  uniCache.set(url, info);
  return info;
}
export function uniFormatUrl(info, formatId) {
  const f = (info.formats || []).find(x => String(x.format_id) === String(formatId));
  return f && /^https?:\/\//.test(f.url || '') ? f.url : '';
}

export async function parseUniversal(input) {
  const url = uniUrl(input);
  if (!url) throw new Error('请粘贴B站/X/Instagram/Facebook/TikTok等公开视频链接');
  const info = await getUniInfo(url);
  const { j, entry } = info;
  return {
    title: entry.title || j.title || '视频',
    duration: entry.duration || j.duration || 0,
    thumbnail: entry.thumbnail || j.thumbnail || '',
    extractor: entry.extractor_key || j.extractor_key || '',
    qualities: info.qualities,
    url,
  };
}

export async function streamUniversal(input, res, req, audioOnly, formatId) {
  const url = uniUrl(input);
  if (!url) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: '请粘贴B站/X/Instagram/Facebook/TikTok等公开视频链接' }));
  }
  if (formatId && !audioOnly) {
    if (!validFormatId(formatId)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: '清晰度参数不对' }));
    }
    try {
      const info = await getUniInfo(url);
      const q = (info.qualities || []).find(x => x.format_id === String(formatId));
      if (!q) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: '这个清晰度不存在，重新解析试试' }));
      }
      if (q.combined) {
        const direct = uniFormatUrl(info, q.format_id);
        if (direct) {
          const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
          if (req && req.headers && req.headers.range) headers.Range = req.headers.range;
          const up = await fetch(direct, { headers });
          if ((up.ok || up.status === 206) && up.body) {
            res.writeHead(up.status, {
              'Content-Type': up.headers.get('content-type') || 'video/mp4',
              ...(new URL(req.url,'http://x').searchParams.get('inline')?{}:{'Content-Disposition': `attachment; filename="video-${q.height}p.mp4"`}),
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
        }
      }
      const selector = q.combined ? q.format_id
        : (q.audio_format_id ? `${q.format_id}+${q.audio_format_id}` : q.format_id);
      return serveMergedDownload(url, selector, res, req, 'video-' + q.height + 'p.mp4');
    } catch (e) {
      if (!res.headersSent) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: e.message || '下载失败' }));
      }
      return;
    }
  }
  const dir = await mkdtemp(join(tmpdir(), 'uni-'));
  try {
    const format = audioOnly
      ? 'bestaudio[ext=m4a]/bestaudio/best'
      : 'bv*[ext=mp4][height<=720]+ba[ext=m4a]/bv*[height<=720]+ba/b[ext=mp4]/b';
    const args = ['-f', format, ...YT_ARGS, '--max-filesize', '500M',
      ...(audioOnly ? [] : ['--merge-output-format', 'mp4']),
      '-o', join(dir, 'out.%(ext)s'), url];
    const { code, err } = await runYt(args, 600000);
    if (code !== 0) throw new Error(uniError(err));
    const files = (await readdir(dir)).filter(f => f.startsWith('out.'));
    if (!files.length) throw new Error('下载失败，没有拿到文件');
    const file = join(dir, files[0]);
    const size = statSync(file).size;
    if (!size) throw new Error('下载失败，文件为空');
    const ext = extname(file).toLowerCase();
    const type = audioOnly ? (ext === '.mp3' ? 'audio/mpeg' : 'audio/mp4')
      : (ext === '.webm' ? 'video/webm' : 'video/mp4');
    const name = (audioOnly ? 'audio' : 'video') + (ext || '.mp4');
    let start = 0, end = size - 1, status = 200;
    const range = req && req.headers && req.headers.range;
    const rm2 = range && /^bytes=(\d*)-(\d*)$/.exec(range);
    if (rm2 && (rm2[1] || rm2[2])) {
      if (rm2[1]) { start = +rm2[1]; if (rm2[2]) end = Math.min(+rm2[2], end); }
      else { start = Math.max(0, size - (+rm2[2])); }
      if (start > end || start >= size) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` });
        return res.end();
      }
      status = 206;
    }
    res.writeHead(status, {
      'Content-Type': type,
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
