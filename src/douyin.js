const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
export function extractUrl(text){const m=String(text||'').match(/https?:\/\/[^\s"'<>]+/);return m?m[0].replace(/[，。；、]+$/,''):'';}
export async function parseDouyin(input){
  const shareUrl=extractUrl(input);
  if(!shareUrl||!/(douyin\.com|iesdouyin\.com)/.test(shareUrl))throw new Error('请粘贴抖音分享链接');
  const resp=await fetch(shareUrl,{headers:{'User-Agent':UA},redirect:'follow'});
  const html=await resp.text();const finalUrl=resp.url;let videoId='';
  const idMatch=finalUrl.match(/video\/(\d+)/)||html.match(/"aweme_id"\s*:\s*"(\d+)"/)||html.match(/video_id=([A-Za-z0-9_-]+)/);
  if(idMatch)videoId=idMatch[1];
  let playUrl='';
  const playMatch=html.match(/"play_addr"\s*:\s*\{[^}]*"url_list"\s*:\s*\[\s*"([^"]+)"/);
  if(playMatch)playUrl=playMatch[1].replace(/\\u0026/g,'&').split('\\/').join('/').split('\\u002F').join('/').replace('playwm','play');
  if(!playUrl&&videoId)playUrl=`https://aweme.snssdk.com/aweme/v1/play/?video_id=${videoId}&ratio=1080p&line=0`;
  if(!playUrl)throw new Error('解析失败，链接可能已失效或需要登录');
  const titleMatch=html.match(/<title>([^<]+)<\/title>/);
  return {title:titleMatch?titleMatch[1].replace(/ - 抖音$/,'').trim():'抖音视频',videoId,playUrl,cover:''};
}
export const DY_HTML='';
