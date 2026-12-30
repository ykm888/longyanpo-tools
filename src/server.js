import http from 'node:http';
import { parseDouyin, DY_HTML } from './douyin.js';
import { parseKuaishou, KS_HTML } from './kuaishou.js';
import { parseYoutube, streamYoutube, YT_HTML } from './youtube.js';
import { TOOLS_HTML } from './tools.js';
import { extractAudio, extractAudioFromLink } from './audio.js';
import { delogoImage } from './image.js';
import { parseUniversal, streamUniversal } from './universal.js';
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
http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://x');
  try{
    if(url.pathname==='/'||url.pathname==='/tools')return send(res,200,TOOLS_HTML);
    if(url.pathname==='/audio/extract'&&req.method==='POST')return extractAudio(req,res);
    if(url.pathname==='/image/delogo'&&req.method==='POST')return delogoImage(req,res,url.searchParams);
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
    if(url.pathname==='/dy/dl')return proxy(req,res,url.searchParams.get('url')||'','https://www.douyin.com/','douyin.mp4');
    if(url.pathname==='/ks/dl')return proxy(req,res,url.searchParams.get('url')||'','https://www.kuaishou.com/','kuaishou.mp4');
    return send(res,404,'not found','text/plain');
  }catch(e){return json(res,400,{error:e.message});}
}).listen(PORT,'0.0.0.0',()=>console.log('tools on',PORT));
