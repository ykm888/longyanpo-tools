import { spawn } from 'node:child_process';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let FFMPEG = existsSync('./ffmpeg') ? './ffmpeg' : 'ffmpeg';
try { const m = await import('@ffmpeg-installer/ffmpeg'); if (m.default?.path && existsSync(m.default.path)) FFMPEG = m.default.path; } catch {}

function run(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, args);
    let err = '';
    p.stderr.on('data', d => { err += d; });
    p.on('error', reject);
    p.on('close', c => c === 0 ? resolve(err) : reject(new Error(err.slice(-300))));
  });
}

export async function delogoImage(req, res, params) {
  const dir = await mkdtemp(join(tmpdir(), 'img-'));
  const input = join(dir, 'in.img'), out = join(dir, 'out.jpg');
  try {
    let size = 0;
    await new Promise((resolve, reject) => {
      const ws = createWriteStream(input);
      req.on('data', ch => { size += ch.length; if (size > 30 * 1024 * 1024) { req.destroy(); reject(new Error('图片太大了，最大30MB')); } });
      req.pipe(ws); ws.on('finish', resolve); ws.on('error', reject); req.on('error', reject);
    });
    if (!size) throw new Error('没有收到图片');
    // 先探尺寸
    const info = await run(['-i', input]).catch(e => e.message);
    const m = String(info).match(/Video:.*?(\d{2,5})x(\d{2,5})/);
    if (!m) throw new Error('图片格式不对');
    const W = +m[1], H = +m[2];
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    let x = clamp(Math.round((+params.get('x') || 0) * W), 1, W - 3);
    let y = clamp(Math.round((+params.get('y') || 0) * H), 1, H - 3);
    let w = clamp(Math.round((+params.get('w') || 0.2) * W), 2, W - x - 1);
    let h = clamp(Math.round((+params.get('h') || 0.1) * H), 2, H - y - 1);
    await run(['-y', '-i', input, '-vf', `delogo=x=${x}:y=${y}:w=${w}:h=${h}`, '-q:v', '2', out]);
    const buf = await readFile(out);
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': buf.length, 'Content-Disposition': 'attachment; filename="no-watermark.jpg"' });
    res.end(buf);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: '去水印失败：' + (e.message || e) }));
  } finally { rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
