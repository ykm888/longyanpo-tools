// 视频处理（正当用途）：上传自己的视频，转MP4压缩、横转竖9:16模糊背景、加自己水印文字、烧字幕。
// 不做随机缩放/变速/噪点等躲查重处理。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

let FFMPEG = existsSync('./ffmpeg') ? './ffmpeg' : 'ffmpeg';
try { const m = await import('@ffmpeg-installer/ffmpeg'); if (m.default?.path && existsSync(m.default.path)) FFMPEG = m.default.path; } catch {}
// Prefer system ffmpeg (Dockerfile) which has libass for subtitles.
if (existsSync('/usr/bin/ffmpeg')) FFMPEG = '/usr/bin/ffmpeg';

const FONT_CANDIDATES = [
  '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
  '/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc',
  '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
];
const FONT = FONT_CANDIDATES.find(p => existsSync(p)) || '';

const MAX_VIDEO = 200 * 1024 * 1024; // 200MB
const MAX_SRT = 2 * 1024 * 1024;
const MAX_SECONDS = 15 * 60;
const jobs = new Map();

const json = (res, c, o) => { res.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };

// Minimal multipart/form-data parser (fields: video file, srt file, text fields).
function parseMultipart(buf, boundary) {
  const parts = {};
  const sep = Buffer.from('--' + boundary);
  let start = buf.indexOf(sep);
  while (start !== -1) {
    start += sep.length;
    if (buf[start] === 45 && buf[start + 1] === 45) break; // --
    if (buf[start] === 13 && buf[start + 1] === 10) start += 2;
    const headEnd = buf.indexOf('\r\n\r\n', start);
    if (headEnd === -1) break;
    const head = buf.slice(start, headEnd).toString('utf8');
    const bodyStart = headEnd + 4;
    let end = buf.indexOf(sep, bodyStart);
    if (end === -1) break;
    let bodyEnd = end;
    if (buf[bodyEnd - 2] === 13 && buf[bodyEnd - 1] === 10) bodyEnd -= 2;
    const name = (head.match(/name="([^"]+)"/) || [])[1];
    const filename = (head.match(/filename="([^"]*)"/) || [])[1];
    if (name) parts[name] = { filename: filename || '', data: buf.slice(bodyStart, bodyEnd) };
    start = end;
  }
  return parts;
}

function probeDuration(file) {
  return new Promise(resolve => {
    const p = spawn(FFMPEG, ['-i', file]);
    let err = '';
    p.stderr.on('data', d => { err += d; });
    p.on('error', () => resolve(0));
    p.on('close', () => {
      const m = err.match(/Duration: (\d+):(\d+):([\d.]+)/);
      resolve(m ? (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]) : 0);
    });
  });
}

const POS = {
  tl: ['20', '20'],
  tr: ['w-text_w-20', '20'],
  bl: ['20', 'h-text_h-20'],
  br: ['w-text_w-20', 'h-text_h-20'],
  center: ['(w-text_w)/2', '(h-text_h)/2'],
};

export async function processVideo(req, res) {
  const running = [...jobs.values()].filter(j => j.status === 'running').length;
  if (running >= 2) return json(res, 429, { error: '正在处理的视频太多了，等一会再试' });
  const ct = req.headers['content-type'] || '';
  const boundary = (ct.match(/boundary=(.+)$/) || [])[1];
  if (!boundary) return json(res, 400, { error: '上传格式不对' });
  const chunks = []; let size = 0;
  try {
    for await (const ch of req) {
      size += ch.length;
      if (size > MAX_VIDEO + MAX_SRT + 1024 * 1024) { req.destroy(); return json(res, 413, { error: '视频太大了，最大200MB' }); }
      chunks.push(ch);
    }
  } catch { return json(res, 400, { error: '上传中断了，换个网络再试' }); }
  const parts = parseMultipart(Buffer.concat(chunks), boundary.trim());
  const video = parts.video;
  if (!video || !video.data.length) return json(res, 400, { error: '先选择一个视频文件' });
  if (video.data.length > MAX_VIDEO) return json(res, 413, { error: '视频太大了，最大200MB' });
  const field = n => parts[n] ? parts[n].data.toString('utf8').trim() : '';
  const crf = [18, 23, 28, 32].includes(+field('crf')) ? +field('crf') : 23;
  const wm = field('wm').slice(0, 60);
  const pos = POS[field('pos')] ? field('pos') : 'br';
  const wmSize = Math.max(16, Math.min(120, +field('wmsize') || 36));
  const color = /^[0-9a-fA-F]{6}$/.test(field('wmcolor').replace('#', '')) ? field('wmcolor').replace('#', '') : 'ffffff';
  const alpha = Math.max(0.1, Math.min(1, parseFloat(field('wmalpha')) || 0.85));
  const wmMode = ['static', 'move', 'fade', 'scroll'].includes(field('wmmode')) ? field('wmmode') : 'static';
  const wmSpeed = Math.max(1, Math.min(10, +field('wmspeed') || 3));
  const orient = field('orient') === 'vertical' ? 'vertical' : 'original';
  const subText = field('subtext').slice(0, 500);
  const srt = parts.srt && parts.srt.data.length ? parts.srt.data : null;
  if (srt && srt.length > MAX_SRT) return json(res, 413, { error: '字幕文件太大了，最大2MB' });

  const id = randomUUID();
  const job = { id, status: 'running', percent: 0, message: '正在处理…', created: Date.now(), file: null, dir: null, error: null, size: 0 };
  jobs.set(id, job);
  runJob(job, { video: video.data, crf, orient, wm, pos, wmSize, color, alpha, wmMode, wmSpeed, subText, srt }).catch(e => {
    job.status = 'error'; job.error = e.message || '处理失败'; job.message = job.error;
  });
  return json(res, 200, { job: id });
}

async function runJob(job, opt) {
  const dir = opt.dir || await mkdtemp(join(tmpdir(), 'vid-'));
  job.dir = dir;
  const input = opt.inputPath || join(dir, 'in.video'), out = join(dir, 'out.mp4');
  if (!opt.inputPath) await writeFile(input, opt.video);
  const duration = await probeDuration(input);
  if (!duration) throw new Error('这个文件读不出视频，换个MP4/MOV试试');
  if (duration > MAX_SECONDS) throw new Error('视频太长了，最多15分钟');

  const filters = [];
  // 字幕：上传的srt优先，其次输入文字生成全程字幕
  let srtPath = null;
  if (opt.srt) { srtPath = join(dir, 'sub.srt'); await writeFile(srtPath, opt.srt); }
  else if (opt.subText) {
    const end = new Date(duration * 1000).toISOString().slice(11, 19) + ',000';
    srtPath = join(dir, 'sub.srt');
    await writeFile(srtPath, '1\n00:00:00,000 --> ' + end + '\n' + opt.subText + '\n', 'utf8');
  }
  if (srtPath) {
    const esc = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
    filters.push("subtitles='" + esc + "':force_style='FontName=Noto Sans CJK SC,FontSize=20,PrimaryColour=&HFFFFFF,OutlineColour=&H000000,Outline=1,Alignment=2,MarginV=24'");
  }
  // 自己水印文字
  if (opt.wm) {
    const wmFile = join(dir, 'wm.txt');
    await writeFile(wmFile, opt.wm, 'utf8');
    let [x, y] = POS[opt.pos];
    let alphaExpr = '';
    const sp = opt.wmSpeed || 3;
    if (opt.wmMode === 'move') {
      // 左右移动 + 上下飘动
      x = 'abs(mod(t*' + (30 * sp) + ',2*max(1,w-text_w))-(w-text_w))';
      y = '(' + y + ')+sin(t*' + (0.6 * sp).toFixed(2) + ')*12';
    } else if (opt.wmMode === 'scroll') {
      // 从右向左滚动（跑马灯）
      x = 'w-mod(t*' + (40 * sp) + ',w+text_w)';
    } else if (opt.wmMode === 'fade') {
      // 淡入淡出：透明度随时间变化
      alphaExpr = ":alpha='" + opt.alpha + "*(0.15+0.85*abs(sin(t*" + (0.4 * sp).toFixed(2) + ")))'";
    }
    filters.push(
      'drawtext=' + (FONT ? 'fontfile=' + FONT + ':' : '') +
      'textfile=' + wmFile + ':fontsize=' + opt.wmSize +
      ':fontcolor=0x' + opt.color + '@' + opt.alpha + alphaExpr +
      ":x='" + x + "':y='" + y + "'" +
      ':box=1:boxcolor=black@0.35:boxborderw=8'
    );
  }
  filters.push('format=yuv420p');

  // 画面尺寸：原尺寸，或横转竖 9:16（1080x1920，中间原画面，上下同画面放大模糊填满）
  let filterArgs;
  if (opt.orient === 'vertical') {
    const graph =
      '[0:v]split=2[bg][fg];' +
      '[bg]scale=270:480:force_original_aspect_ratio=increase,crop=270:480,gblur=sigma=14,scale=1080:1920,eq=brightness=-0.06:saturation=0.85,setsar=1[bgb];' +
      '[fg]scale=1080:1920:force_original_aspect_ratio=decrease,setsar=1[fgs];' +
      '[bgb][fgs]overlay=(W-w)/2:(H-h)/2' +
      (filters.length ? ',' + filters.join(',') : '') + '[vout]';
    filterArgs = ['-filter_complex', graph, '-map', '[vout]', '-map', '0:a?'];
  } else {
    filterArgs = ['-map', '0:v:0', '-map', '0:a?',
      '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2' + (filters.length ? ',' + filters.join(',') : '')];
  }

  const args = ['-y', '-i', input, ...filterArgs,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(opt.crf),
    '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart', '-progress', 'pipe:1', '-nostats', out];
  await new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, args);
    let err = '', buf = '';
    const timer = setTimeout(() => { try { p.kill(); } catch {} reject(new Error('处理超时了，换短一点或压缩档位低一点')); }, 10 * 60 * 1000);
    p.stdout.on('data', d => {
      buf += d;
      const lines = buf.split(/\r?\n/); buf = lines.pop();
      for (const line of lines) {
        const m = line.match(/^out_time_us=(\d+)/);
        if (m && duration) {
          job.percent = Math.min(99, Math.round((+m[1]) / 1e6 / duration * 100));
          job.message = '正在处理 ' + job.percent + '%';
        }
      }
    });
    p.stderr.on('data', d => { err = (err + d).slice(-2000); });
    p.on('error', e => { clearTimeout(timer); reject(new Error('ffmpeg启动失败：' + e.message)); });
    p.on('close', c => {
      clearTimeout(timer);
      if (c === 0) resolve();
      else reject(new Error('处理失败：' + (err.match(/Error[^\n]*/)?.[0] || err.slice(-200) || '未知错误')));
    });
  });
  job.file = out;
  job.size = fs.statSync(out).size;
  if (!job.size) throw new Error('处理失败，文件为空');
  job.status = 'done'; job.percent = 100; job.message = '处理好了';
  setTimeout(() => { jobs.delete(job.id); rm(dir, { recursive: true, force: true }).catch(() => {}); }, 30 * 60 * 1000).unref?.();
}

export function videoJobStatus(id) {
  const job = jobs.get(id);
  if (!job) return null;
  return { id: job.id, status: job.status, percent: job.percent, message: job.message, error: job.error, size: job.size || null };
}

export async function serveVideoFile(id, res, req, inline) {
  const job = jobs.get(id);
  if (!job || job.status !== 'done' || !job.file) return json(res, 404, { error: '文件还没准备好或已过期，重新处理' });
  const size = job.size;
  let start = 0, end = size - 1, status = 200;
  const m = req.headers.range && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(+m[2], end); }
    else start = Math.max(0, size - (+m[2]));
    if (start > end || start >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
    status = 206;
  }
  res.writeHead(status, {
    'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1,
    ...(inline ? {} : { 'Content-Disposition': 'attachment; filename="baitu-video.mp4"' }),
    ...(status === 206 ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}),
  });
  try {
    for await (const ch of createReadStream(job.file, { start, end, highWaterMark: 1024 * 1024 })) {
      if (res.destroyed) break;
      if (!res.write(ch)) await new Promise(r => res.once('drain', r));
    }
  } catch {}
  try { res.end(); } catch {}
}

// ---- 分片上传（手机浏览器整包FormData容易失败，改512KB一片+重试）----
const uploads = new Map();
const CHUNK = 512 * 1024;
function cleanOpt(o) {
  return {
    crf: [18,23,28,32].includes(+o.crf) ? +o.crf : 23,
    wm: String(o.wm||'').slice(0,60),
    pos: POS[o.pos] ? o.pos : 'br',
    wmSize: Math.max(16, Math.min(120, +o.wmsize || 36)),
    color: /^[0-9a-fA-F]{6}$/.test(String(o.wmcolor||'').replace('#','')) ? String(o.wmcolor).replace('#','') : 'ffffff',
    alpha: Math.max(0.1, Math.min(1, parseFloat(o.wmalpha) || 0.85)),
    wmMode: ['static','move','fade','scroll'].includes(o.wmmode) ? o.wmmode : 'static',
    wmSpeed: Math.max(1, Math.min(10, +o.wmspeed || 3)),
    orient: o.orient === 'vertical' ? 'vertical' : 'original',
    subText: String(o.subtext||'').slice(0,500),
    srt: o.srtText ? Buffer.from(String(o.srtText).slice(0, MAX_SRT), 'utf8') : null,
  };
}
async function readBody(req, limit) {
  const chunks=[]; let size=0;
  for await (const ch of req) { size+=ch.length; if (size>limit) throw new Error('TOO_BIG'); chunks.push(ch); }
  return Buffer.concat(chunks);
}
export async function uploadInit(req, res) {
  let o; try { o = JSON.parse((await readBody(req, 3*1024*1024)).toString('utf8')); }
  catch { return json(res,400,{error:'上传参数读不了，刷新页面再试'}); }
  const size = +o.size || 0;
  if (!size) return json(res,400,{error:'没选到视频文件，重新点蓝色按钮选一次'});
  if (size > MAX_VIDEO) return json(res,413,{error:'视频太大了，最大200MB，你这个'+Math.round(size/1048576)+'MB'});
  const running=[...jobs.values()].filter(j=>j.status==='running').length;
  if (running>=2) return json(res,429,{error:'正在处理的视频太多了，等一会再试'});
  const id=randomUUID();
  const dir=await mkdtemp(join(tmpdir(),'vidup-'));
  uploads.set(id,{id,dir,size,total:Math.ceil(size/CHUNK),got:new Set(),opt:cleanOpt(o),created:Date.now()});
  console.log('[video-upload] init',id.slice(0,8),size,'bytes ua=',String(req.headers['user-agent']||'').slice(0,120));
  setTimeout(()=>{const u=uploads.get(id);if(u){uploads.delete(id);rm(u.dir,{recursive:true,force:true}).catch(()=>{})}},30*60*1000).unref?.();
  return json(res,200,{upload:id,chunkSize:CHUNK,chunks:Math.ceil(size/CHUNK)});
}
export async function uploadChunk(req,res,params){
  const u=uploads.get(params.get('id')||'');
  if(!u) return json(res,404,{error:'上传任务过期了，重新点开始处理'});
  const i=+params.get('i');
  if(!(i>=0&&i<u.total)) return json(res,400,{error:'分片编号不对'});
  let buf; try{ buf=await readBody(req,CHUNK+65536); }
  catch(e){ console.error('[video-upload] chunk fail',u.id.slice(0,8),i,e.message); return json(res,400,{error:'第'+(i+1)+'片接收中断，网络不稳'}); }
  const expect=Math.min(CHUNK,u.size-i*CHUNK);
  if(buf.length!==expect){ console.error('[video-upload] chunk size',u.id.slice(0,8),i,buf.length,expect); return json(res,400,{error:'第'+(i+1)+'片大小不对（收到'+buf.length+'字节，应'+expect+'），自动重试'}); }
  await writeFile(join(u.dir,'part-'+i),buf);
  u.got.add(i);
  return json(res,200,{ok:true,got:u.got.size,total:u.total});
}
export async function uploadFinish(req,res,params){
  const u=uploads.get(params.get('id')||'');
  if(!u) return json(res,404,{error:'上传任务过期了，重新点开始处理'});
  if(u.got.size!==u.total) return json(res,400,{error:'还差'+(u.total-u.got.size)+'片没传完，重新点开始处理'});
  uploads.delete(u.id);
  const input=join(u.dir,'in.video');
  const ws=createWriteStream(input); ws.setMaxListeners(0);
  for(let i=0;i<u.total;i++) await pipeline(createReadStream(join(u.dir,'part-'+i)),ws,{end:false});
  ws.end(); await new Promise(r=>ws.on('finish',r));
  const got=fs.statSync(input).size;
  console.log('[video-upload] finish',u.id.slice(0,8),'assembled',got,'expect',u.size);
  if(got!==u.size){ rm(u.dir,{recursive:true,force:true}).catch(()=>{}); return json(res,400,{error:'视频拼装大小不对，重新上传'}); }
  const id=randomUUID();
  const job={id,status:'running',percent:0,message:'正在处理…',created:Date.now(),file:null,dir:u.dir,error:null,size:0};
  jobs.set(id,job);
  runJob(job,{...u.opt,inputPath:input,dir:u.dir}).catch(e=>{job.status='error';job.error=e.message||'处理失败';job.message=job.error;console.error('[video-job]',id.slice(0,8),job.error)});
  return json(res,200,{job:id});
}
