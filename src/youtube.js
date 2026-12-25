import { spawn } from 'node:child_process';
import fs from 'node:fs';
const BIN = fs.existsSync(new URL('../yt-dlp', import.meta.url).pathname) ? new URL('../yt-dlp', import.meta.url).pathname : 'yt-dlp';
export function ytUrl(text){const m=String(text||'').match(/https?:\/\/[^\s"'<>]+/);const u=m?m[0]:'';return /(youtube\.com|youtu\.be)/.test(u)?u:'';}
export function parseYoutube(input){const url=ytUrl(input);if(!url)return Promise.reject(new Error('请粘贴 YouTube 链接'));
return new Promise((resolve,reject)=>{const p=spawn(BIN,['-J','--no-playlist','--extractor-args','youtube:player_client=android,ios,tv',url],{timeout:60000});let out='',err='';
p.stdout.on('data',d=>{out+=d});p.stderr.on('data',d=>{err+=d});p.on('error',()=>reject(new Error('yt-dlp 未安装')));
p.on('close',code=>{if(code!==0)return reject(new Error(err.includes('DRM')?'这个视频有DRM版权保护，无法下载，换个普通视频试试':'解析失败，换个链接试试'));
try{const j=JSON.parse(out);resolve({title:j.title,duration:j.duration,thumbnail:j.thumbnail,url});}catch{reject(new Error('解析失败'));}});});}
export function streamYoutube(input,res){const url=ytUrl(input);if(!url){res.writeHead(400);return res.end('bad url');}
const p=spawn(BIN,['-f','best[ext=mp4]/best','--no-playlist','--extractor-args','youtube:player_client=android,ios,tv','-o','-',url]);
res.writeHead(200,{'Content-Type':'video/mp4','Content-Disposition':'attachment; filename="youtube.mp4"'});p.stdout.pipe(res);
p.on('error',()=>{try{res.end();}catch{}});}
export const YT_HTML = '';
