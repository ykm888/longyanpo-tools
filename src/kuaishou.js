const UA='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const unesc=(s)=>String(s||'').replace(/\\u0026/g,'&').split('\\/').join('/').split('\\u002F').join('/');

// 快影模板分享链接: share.kwaiying.com/share/template/index.html?id=xxx&userId=yyy
// 页面是 JS 渲染，HTML 里没有视频地址，要调快影自己的接口拿模板预览视频。
async function parseKwaiying(shareUrl){
  const u=new URL(shareUrl);
  const id=u.searchParams.get('id')||u.searchParams.get('templateId')||'';
  const userId=u.searchParams.get('userId')||'';
  if(!id)throw new Error('快影链接里没有模板编号，重新复制分享链接试试');
  const headers={'User-Agent':UA,Referer:'https://share.kwaiying.com/',Origin:'https://share.kwaiying.com'};
  // 优先 getTemplateReco：mainTemplates.previewUrl 是普通 MP4，手机播放兼容好
  try{
    const api='https://api.kmovie.gifshow.com/rest/n/kmovie/app/resource/getTemplateReco?templateId='+encodeURIComponent(id)+(userId?'&userId='+encodeURIComponent(userId):'');
    const resp=await fetch(api,{headers});
    const j=await resp.json().catch(()=>null);
    const m=j&&j.mainTemplates;
    if(m&&(m.previewUrl||m.videoUrl)){
      return {title:m.name||'快影模板视频',playUrl:m.previewUrl||m.videoUrl,cover:m.coverThumbnailUrl||'',corner:'kwaiying'};
    }
  }catch(e){/* 落到下面的备用接口 */}
  const api2='https://api.kmovie.gifshow.com/rest/n/kmovie/app/resource/getTemplateById?templateId='+encodeURIComponent(id);
  const resp2=await fetch(api2,{headers});
  const j2=await resp2.json().catch(()=>null);
  const r=j2&&j2.resource;
  if(r&&r.videoUrl){
    return {title:r.name||'快影模板视频',playUrl:r.videoUrl,cover:(r.templateBean&&r.templateBean.coverUrl)||'',corner:'kwaiying'};
  }
  throw new Error('快影模板解析失败，链接可能已失效');
}

export async function parseKuaishou(input){
  const m=String(input||'').match(/https?:\/\/[^\s"'<>]+/);const shareUrl=m?m[0]:'';
  if(!/(kuaishou\.com|kuaishouapp\.com|gifshow\.com|kwaiying\.com|kwai\.com|chenzhongtech\.com)/.test(shareUrl))throw new Error('请粘贴快手/快影分享链接');
  if(/kwaiying\.com/.test(shareUrl))return parseKwaiying(shareUrl);
  const resp=await fetch(shareUrl,{headers:{'User-Agent':UA},redirect:'follow'});
  const html=await resp.text();let playUrl='';
  const patterns=[/"playUrl"\s*:\s*"([^"]+)"/,/"previewUrl"\s*:\s*"([^"]+)"/,/"videoUrl"\s*:\s*"([^"]+)"/,/"photoUrl"\s*:\s*"([^"]+)"/,/"mainMvUrls"\s*:\s*\[\s*\{\s*"url"\s*:\s*"([^"]+)"/,/property="og:video(?::url)?"\s+content="([^"]+)"/,/(https?:\\?\/\\?\/[^"']+\.mp4[^"']*)/];
  for(const re of patterns){const mm=html.match(re);if(mm){playUrl=unesc(mm[1]);break;}}
  if(!playUrl)throw new Error('解析失败，链接可能已失效或需要登录');
  const titleMatch=html.match(/<title>([^<]+)<\/title>/);
  return {title:titleMatch?titleMatch[1].trim():'快手视频',playUrl,cover:''};
}
export const KS_HTML='';
