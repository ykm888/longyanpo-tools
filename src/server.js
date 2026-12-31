import http from 'node:http';
import { parseDouyin, DY_HTML } from './douyin.js';
import { parseKuaishou, KS_HTML } from './kuaishou.js';
import { parseYoutube, streamYoutube, YT_HTML, ytUrl, getYtInfo, validFormatId } from './youtube.js';
import { TOOLS_HTML } from './tools.js';
import { extractAudio, extractAudioFromLink } from './audio.js';
import { delogoImage } from './image.js';
import { parseUniversal, streamUniversal, uniUrl, getUniInfo } from './universal.js';
import { startJob, jobStatus, serveJobFile } from './jobs.js';
import { startDelogoJob, delogoJobStatus, serveDelogoFile } from './delogo.js';
import { processVideo, videoJobStatus, serveVideoFile, uploadInit, uploadChunk, uploadFinish } from './video.js';
const PORT = process.env.PORT || 10000;
const send=(res,c,b,t='text/html; charset=utf-8')=>{res.writeHead(c,{'Content-Type':t,'Cache-Control':'no-store'});res.end(b)};
const json=(res,c,o)=>send(res,c,JSON.stringify(o),'application/json; charset=utf-8');
async function proxy(req,res,target,referer,name){
  const headers={'User-Agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',Referer:referer};
  if(req.headers.range)headers.Range=req.headers.range;
  const up=await fetch(target,{headers});
  if((!up.ok&&up.status!==206)||!up.body)return send(res,502,'upstream failed','text/plain');
  const inline=new URL(req.url,'http://x').searchParams.get('inline');
  res.writeHead(up.status,{'Content-Type':inline?(up.headers.get('content-type')||'video/mp4'):'application/octet-stream','Accept-Ranges':'bytes',
    ...(inline?{}:{'Content-Disposition':'attachment; filename="'+name+'"'}),
    ...(up.headers.get('content-length')?{'Content-Length':up.headers.get('content-length')}:{}),
    ...(up.headers.get('content-range')?{'Content-Range':up.headers.get('content-range')}:{})});
  for await(const ch of up.body)res.write(ch);res.end();
}

// Async prepare with progress: separate-stream / audio downloads are
// prepared server-side while the phone polls percent, then auto-download.
async function prepare(params){
  const kind=params.get('kind')||'yt';
  // 快影/剪映模板：重新解析分享链接拿原片，服务端自动去角标后下载。
  if(kind==='jy'||kind==='ky'){
    const input=params.get('url')||'';
    const info=kind==='jy'?await parseDouyin(input):await parseKuaishou(input);
    if(!info.corner)throw new Error('这个链接不是模板视频，直接点下载视频');
    const job=startDelogoJob({playUrl:info.playUrl,corner:info.corner,
      referer:kind==='jy'?'https://www.douyin.com/':'https://www.kuaishou.com/',
      name:(kind==='jy'?'jianying':'kwaiying')+'-no-corner.mp4'});
    return {job:job.id};
  }
  const audio=params.get('audio')==='1';
  const formatId=params.get('format')||'';
  if(formatId&&!validFormatId(formatId))throw new Error('清晰度参数不对');
  let url,info;
  if(kind==='uni'){url=uniUrl(params.get('url')||'');if(!url)throw new Error('链接不对');info=await getUniInfo(url);}
  else{url=ytUrl(params.get('url')||'');if(!url)throw new Error('请粘贴 YouTube 链接');info=await getYtInfo(url);}
  if(audio){
    const a=info.audio;
    const selector=a?String(a.format_id):'bestaudio[ext=m4a]/bestaudio';
    const total=a?(a.filesize||a.filesize_approx||0):0;
    const job=startJob({url,selector,name:'audio.'+((a&&a.ext)||'m4a'),total,audioOnly:true});
    return {job:job.id};
  }
  const q=info.qualities.find(x=>x.format_id===String(formatId));
  if(!q)throw new Error('这个清晰度不存在，重新解析试试');
  if(q.combined)return {direct:'/'+kind+'/dl?format='+encodeURIComponent(q.format_id)+'&url='+encodeURIComponent(url)};
  const selector=q.audio_format_id?q.format_id+'+'+q.audio_format_id:q.format_id;
  const job=startJob({url,selector,name:'video-'+q.height+'p.mp4',total:q.size||0});
  return {job:job.id};
}
http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://x');
  try{
    if(url.pathname==='/'||url.pathname==='/tools')return send(res,200,TOOLS_HTML);
    if(url.pathname==='/audio/extract'&&req.method==='POST')return extractAudio(req,res);
    if(url.pathname==='/image/delogo'&&req.method==='POST')return delogoImage(req,res,url.searchParams);
    if(url.pathname==='/video/process'&&req.method==='POST')return processVideo(req,res);
    if(url.pathname==='/video/upload/init'&&req.method==='POST')return uploadInit(req,res);
    if(url.pathname==='/video/upload/chunk'&&req.method==='POST')return uploadChunk(req,res,url.searchParams);
    if(url.pathname==='/video/upload/finish'&&req.method==='POST')return uploadFinish(req,res,url.searchParams);
    if(url.pathname==='/video/job'){const st=videoJobStatus(url.searchParams.get('id')||'');return st?json(res,200,st):json(res,404,{error:'任务不存在或已过期，重新处理'});}
    if(url.pathname==='/video/file')return serveVideoFile(url.searchParams.get('id')||'',res,req,url.searchParams.get('inline')==='1');
    if(url.pathname==='/audio/link')return extractAudioFromLink(url.searchParams.get('url')||'',res);
    if(url.pathname==='/healthz')return send(res,200,'ok','text/plain');
    if(url.pathname==='/dy')return send(res,200,DY_HTML);
    if(url.pathname==='/ks')return send(res,200,KS_HTML);
    if(url.pathname==='/yt')return send(res,200,YT_HTML);
    if(url.pathname==='/dy/parse')return json(res,200,await parseDouyin(url.searchParams.get('url')||''));
    if(url.pathname==='/ks/parse')return json(res,200,await parseKuaishou(url.searchParams.get('url')||''));
    if(url.pathname==='/yt/parse')return json(res,200,await parseYoutube(url.searchParams.get('url')||''));
    if(url.pathname==='/yt/dl')return streamYoutube(url.searchParams.get('url')||'',res,req,url.searchParams.get('format')||'');
    if(url.pathname==='/uni/parse')return json(res,200,await parseUniversal(url.searchParams.get('url')||''));
    if(url.pathname==='/uni/dl')return streamUniversal(url.searchParams.get('url')||'',res,req,url.searchParams.get('audio')==='1',url.searchParams.get('format')||'');
    if(url.pathname==='/prepare')return json(res,200,await prepare(url.searchParams));
    if(url.pathname==='/job'){const id=url.searchParams.get('id')||'';const st=jobStatus(id)||delogoJobStatus(id);return st?json(res,200,st):json(res,404,{error:'任务不存在或已过期，重新点下载'});}
    if(url.pathname==='/file'){const id=url.searchParams.get('id')||'';if(await serveDelogoFile(id,res,req))return;return serveJobFile(id,res,req);}
    if(url.pathname==='/dy/dl')return proxy(req,res,url.searchParams.get('url')||'','https://www.douyin.com/','douyin.mp4');
    if(url.pathname==='/ks/dl')return proxy(req,res,url.searchParams.get('url')||'','https://www.kuaishou.com/','kuaishou.mp4');
    return send(res,404,'not found','text/plain');
  }catch(e){return json(res,400,{error:e.message});}
}).listen(PORT,'0.0.0.0',()=>console.log('tools on',PORT));
