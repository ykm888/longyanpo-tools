// Async download jobs with progress, so clicking download gives immediate
// feedback instead of a silent wait while the server downloads+merges.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createReadStream } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { BIN, YT_ARGS, ytError, ensureYtDlp } from './youtube.js';

const jobs = new Map();
const MAX_JOBS = 3;

export function startJob({ url, selector, name, total = 0, audioOnly = false }) {
  const running = [...jobs.values()].filter(j => j.status === 'running').length;
  if (running >= MAX_JOBS) throw new Error('正在准备的下载太多了，等一会再点');
  const id = randomUUID();
  const job = {
    id, status: 'running', percent: 0, downloaded: 0, total: total || 0,
    message: '正在准备下载…', name, audioOnly, created: Date.now(),
    file: null, dir: null, error: null, phase: 0,
    phases: selector.includes('+') ? 2 : 1,
  };
  jobs.set(id, job);
  runJob(job, url, selector).catch(e => {
    job.status = 'error';
    job.error = e.message || '下载失败，点重试';
    job.message = job.error;
  });
  return job;
}

async function runJob(job, url, selector) {
  const dir = await mkdtemp(join(tmpdir(), 'job-'));
  job.dir = dir;
  const args = ['-f', selector, ...YT_ARGS, '--newline', '--no-part',
    '--max-filesize', '1500M',
    ...(job.audioOnly ? [] : ['--merge-output-format', 'mp4']),
    '-o', join(dir, 'out.%(ext)s'), url];
  let errTail = '';
  let code = await runOnce();
  if (code !== 0 && /403|not a bot|unable to download/i.test(errTail)) {
    // Intermittent YouTube 403/bot check: retry once with fresh extraction.
    job.message = '被平台拦了一下，正在重试…';
    job.percent = 0; job.phase = 0; errTail = '';
    for (const f of await readdir(dir)) await rm(join(dir, f), { force: true }).catch(() => {});
    await new Promise(r => setTimeout(r, 3000));
    code = await runOnce();
  }
  async function runOnce() {
  return new Promise((resolve, reject) => {
    let p;
    const launch = () => {
      p = spawn(BIN, args);
      p.on('error', async () => {
        try { await ensureYtDlp(); launch(); }
        catch { reject(new Error('yt-dlp 未安装')); }
      });
      let buf = '';
      const onData = d => {
        buf += d;
        const lines = buf.split(/\r?\n/);
        buf = lines.pop();
        for (const line of lines) handleLine(job, line, s => { errTail = (errTail + s + '\n').slice(-2000); });
      };
      p.stdout.on('data', onData);
      p.stderr.on('data', d => { errTail = (errTail + d).slice(-2000); onData(d); });
      p.on('close', resolve);
    };
    launch();
    setTimeout(() => { try { p && p.kill(); } catch {} }, 900000);
  });
  }
  if (code !== 0) throw new Error(ytError(errTail));
  const files = (await readdir(dir)).filter(f => f.startsWith('out.'));
  if (!files.length) throw new Error('下载失败，没有拿到文件，点重试');
  job.file = join(dir, files[0]);
  job.size = fs.statSync(job.file).size;
  if (!job.size) throw new Error('下载失败，文件为空，点重试');
  job.status = 'done';
  job.percent = 100;
  job.downloaded = job.size;
  job.total = job.size;
  job.message = '准备好了，开始下载';
  setTimeout(() => cleanup(job), 30 * 60 * 1000).unref?.();
}

function handleLine(job, line, saveErr) {
  if (/\[download\] Destination:/.test(line)) {
    job.phase = Math.min(job.phase + 1, job.phases);
    job.message = job.phases > 1
      ? `正在准备第${job.phase}/${job.phases}部分（视频/音频）…`
      : '正在准备下载…';
    return;
  }
  const m = /\[download\]\s+([\d.]+)% of ~?\s*([\d.]+)(KiB|MiB|GiB)/.exec(line);
  if (m) {
    const pct = parseFloat(m[1]);
    const unit = { KiB: 1024, MiB: 1048576, GiB: 1073741824 }[m[3]];
    const fileTotal = parseFloat(m[2]) * unit;
    job.percent = Math.min(99, Math.round(((Math.max(job.phase, 1) - 1) + pct / 100) / job.phases * 100));
    if (!job.total) job.total = Math.round(fileTotal * job.phases);
    job.downloaded = Math.round(job.total * job.percent / 100);
    job.message = `正在准备下载 ${job.percent}%`;
    return;
  }
  if (/\[Merger\]|Merging formats/.test(line)) {
    job.percent = Math.max(job.percent, 98);
    job.message = '正在合并音视频…';
  }
  if (line.startsWith('ERROR:')) saveErr(line);
}

function cleanup(job) {
  jobs.delete(job.id);
  if (job.dir) rm(job.dir, { recursive: true, force: true }).catch(() => {});
}

export function jobStatus(id) {
  const job = jobs.get(id);
  if (!job) return null;
  return {
    id: job.id, status: job.status, percent: job.percent,
    downloaded: job.downloaded, total: job.total, size: job.size || null,
    message: job.message, error: job.error,
  };
}

export async function serveJobFile(id, res, req) {
  const job = jobs.get(id);
  if (!job || job.status !== 'done' || !job.file) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: '文件还没准备好或已过期，重新点下载' }));
  }
  const size = job.size;
  const ext = extname(job.file).toLowerCase();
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
    'Content-Type': ext === '.webm' ? 'video/webm'
      : ext === '.m4a' ? 'audio/mp4' : ext === '.mp3' ? 'audio/mpeg' : 'video/mp4',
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
  } catch (e) { console.error('serveJobFile stream error', e.message); }
  try { res.end(); } catch {}
}
