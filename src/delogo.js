// 快影/剪映模板视频自动去角标：模板预览视频画面里烧了角标
// （剪映：开头右上角大角标、之后左下角小角标；快影：右上角竖排浮字），
// 解析下载时服务端下载原片，用 ffmpeg delogo 插值去除后再给用户下载。
// 坐标按 720x1280 实测，其它分辨率按比例缩放。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';

let FFMPEG = existsSync('./ffmpeg') ? './ffmpeg' : 'ffmpeg';
try { const m = await import('@ffmpeg-installer/ffmpeg'); if (m.default?.path && existsSync(m.default.path)) FFMPEG = m.default.path; } catch {}
if (existsSync('/usr/bin/ffmpeg')) FFMPEG = '/usr/bin/ffmpeg';

// [x, y, w, h]，基准 720x1280
const BOXES = {
  jianying: [
    [540, 14, 168, 100],   // 右上角大角标（开头）
    [14, 1162, 158, 104],  // 左下角小角标（正片）
  ],
  kwaiying: [
    [602, 104, 58, 248],   // 右上角竖排浮字
  ],
};

const jobs = new Map();
const byKey = new Map();
const MAX_JOBS = 2;
const MAX_BYTES = 400 * 1024 * 1024;

export function startDelogoJob({ playUrl, corner, referer, name }) {
  if (!BOXES[corner]) throw new Error('这个链接不用去角标');
  const key = createHash('sha256').update(corner + '|' + playUrl).digest('hex');
  const cached = byKey.get(key);
  if (cached && jobs.has(cached)) {
    const j = jobs.get(cached);
    if (j.status === 'running' || j.status === 'done') return j;
  }
  const running = [...jobs.values()].filter(j => j.status === 'running').length;
  if (running >= MAX_JOBS) throw new Error('正在去角标的视频太多了，等一会再点');
  const id = randomUUID();
  const job = {
    id, status: 'running', percent: 0, downloaded: 0, total: 0,
    message: '正在下载原片…', name: name || 'video-no-corner.mp4',
    created: Date.now(), file: null, dir: null, error: null, size: null,
  };
  jobs.set(id, job);
  byKey.set(key, id);
  runJob(job, playUrl, corner, referer).catch(e => {
    job.status = 'error';
    job.error = e.message || '去角标失败，点重试';
    job.message = job.error;
    if (byKey.get(key) === id) byKey.delete(key);
  });
  return job;
}

async function runJob(job, playUrl, corner, referer) {
  const dir = await mkdtemp(join(tmpdir(), 'delogo-'));
  job.dir = dir;
  const src = join(dir, 'src.mp4');
  const out = join(dir, 'out.mp4');

  const resp = await fetch(playUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
      Referer: referer || 'https://www.douyin.com/',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(180000),
  });
  if (!resp.ok || !resp.body) throw new Error('原片下载失败（HTTP ' + resp.status + '），重新解析再试');
  job.total = +(resp.headers.get('content-length') || 0);
  let got = 0;
  const counter = async function* (chunks) {
    for await (const ch of chunks) {
      got += ch.length;
      if (got > MAX_BYTES) throw new Error('视频太大了，去不了角标');
      job.downloaded = got;
      job.percent = job.total ? Math.min(30, Math.round(got / job.total * 30)) : 10;
      job.message = '正在下载原片 ' + Math.round(got / 1048576) + 'MB' +
        (job.total ? ' / ' + Math.round(job.total / 1048576) + 'MB' : '') + '…';
      yield ch;
    }
  };
  await pipeline(counter(resp.body), createWriteStream(src));
  if (!got) throw new Error('原片下载失败，文件为空，重新解析再试');

  const { width, height, duration } = await probe(src);
  if (!width || !height) throw new Error('原片读不了，重新解析再试');
  const sx = width / 720, sy = height / 1280;
  const filters = BOXES[corner].map(([x, y, w, h]) => {
    let bx = Math.max(1, Math.round(x * sx));
    let by = Math.max(1, Math.round(y * sy));
    let bw = Math.max(4, Math.round(w * sx));
    let bh = Math.max(4, Math.round(h * sy));
    if (bx + bw > width - 1) bw = width - 1 - bx;
    if (by + bh > height - 1) bh = height - 1 - by;
    return `delogo=x=${bx}:y=${by}:w=${bw}:h=${bh}`;
  }).join(',');

  job.message = '正在自动去角标…';
  job.percent = Math.max(job.percent, 31);
  await runFfmpeg(job, [
    '-y', '-i', src,
    '-vf', filters,
    '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart',
    '-progress', 'pipe:1', '-nostats',
    out,
  ], duration);

  job.file = out;
  job.size = fs.statSync(out).size;
  if (!job.size) throw new Error('去角标失败，文件为空，点重试');
  job.status = 'done';
  job.percent = 100;
  job.downloaded = job.size;
  job.total = job.size;
  job.message = '角标去好了，开始下载';
  rm(src, { force: true }).catch(() => {});
  setTimeout(() => cleanup(job), 30 * 60 * 1000).unref?.();
}

function probe(file) {
  return new Promise(resolve => {
    const p = spawn(FFMPEG, ['-i', file]);
    let err = '';
    p.stderr.on('data', d => { err += d; });
    p.on('error', () => resolve({ width: 0, height: 0, duration: 0 }));
    p.on('close', () => {
      const v = err.match(/Video:.*?\b(\d{2,5})x(\d{2,5})\b/);
      const d = err.match(/Duration: (\d+):(\d+):([\d.]+)/);
      resolve({
        width: v ? +v[1] : 0,
        height: v ? +v[2] : 0,
        duration: d ? (+d[1]) * 3600 + (+d[2]) * 60 + parseFloat(d[3]) : 0,
      });
    });
  });
}

function runFfmpeg(job, args, duration) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, args);
    let errTail = '', buf = '';
    const timer = setTimeout(() => { try { p.kill(); } catch {} }, 12 * 60 * 1000);
    p.stdout.on('data', d => {
      buf += d;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (const line of lines) {
        const m = line.match(/^out_time_ms=(\d+)/);
        if (m && duration > 0) {
          const pct = Math.min(99, 31 + Math.round((+m[1] / 1e6) / duration * 68));
          job.percent = Math.max(job.percent, pct);
          job.message = '正在自动去角标 ' + job.percent + '%…';
        }
      }
    });
    p.stderr.on('data', d => { errTail = (errTail + d).slice(-2000); });
    p.on('error', e => { clearTimeout(timer); reject(new Error('ffmpeg启动失败：' + e.message)); });
    p.on('close', code => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else {
        console.error('delogo ffmpeg failed', code, errTail);
        reject(new Error('去角标失败，点重试'));
      }
    });
  });
}

function cleanup(job) {
  jobs.delete(job.id);
  for (const [k, v] of byKey) if (v === job.id) byKey.delete(k);
  if (job.dir) rm(job.dir, { recursive: true, force: true }).catch(() => {});
}

export function delogoJobStatus(id) {
  const job = jobs.get(id);
  if (!job) return null;
  return {
    id: job.id, status: job.status, percent: job.percent,
    downloaded: job.downloaded, total: job.total, size: job.size,
    message: job.message, error: job.error,
  };
}

export async function serveDelogoFile(id, res, req) {
  const job = jobs.get(id);
  if (!job) return false;
  if (job.status !== 'done' || !job.file) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: '文件还没准备好或已过期，重新点下载' }));
    return true;
  }
  const size = job.size;
  let start = 0, end = size - 1, status = 200;
  const range = req && req.headers && req.headers.range;
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(+m[2], end); }
    else start = Math.max(0, size - (+m[2]));
    if (start > end || start >= size) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` });
      res.end();
      return true;
    }
    status = 206;
  }
  res.writeHead(status, {
    'Content-Type': 'video/mp4',
    'Content-Disposition': `attachment; filename="${job.name}"`,
    'Accept-Ranges': 'bytes',
    'Content-Length': end - start + 1,
    ...(status === 206 ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}),
  });
  try {
    for await (const ch of createReadStream(job.file, { start, end, highWaterMark: 1024 * 1024 })) {
      if (res.destroyed) break;
      if (!res.write(ch)) await new Promise(r => res.once('drain', r));
    }
  } catch (e) { console.error('serveDelogoFile stream error', e.message); }
  try { res.end(); } catch {}
  return true;
}
