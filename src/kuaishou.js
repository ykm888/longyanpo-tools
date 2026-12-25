const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const unesc=(s)=>s.replace(/\\u0026/g,'&').split('\\/').join('/').split('\\u002F').join('/');
export async function parseKuaishou(input){
  const m=String(input||'').match(/https?:\/\/[^\s"'<>]+/);const shareUrl=m?m[0]:'';
  if(!/(kuaishou\.com|kuaishouapp\.com|gifshow\.com)/.test(shareUrl))throw new Error('请粘贴快手分享链接');
  const resp=await fetch(shareUrl,{headers:{'User-Agent':UA},redirect:'follow'});
  const html=await resp.text();let playUrl='';
  const patterns=[/"playUrl"\s*:\s*"([^"]+)"/,/"photoUrl"\s*:\s*"([^"]+)"/,/"mainMvUrls"\s*:\s*\[\s*\{\s*"url"\s*:\s*"([^"]+)"/,/property="og:video(?::url)?"\s+content="([^"]+)"/,/(https?:\\?\/\\?\/[^"']+\.mp4[^"']*)/];
  for(const re of patterns){const mm=html.match(re);if(mm){playUrl=unesc(mm[1]);break;}}
  if(!playUrl)throw new Error('解析失败，链接可能已失效或需要登录');
  const titleMatch=html.match(/<title>([^<]+)<\/title>/);
  return {title:titleMatch?titleMatch[1].trim():'快手视频',playUrl,cover:''};
}
export const KS_HTML='';
