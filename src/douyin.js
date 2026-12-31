import { createHash } from 'node:crypto';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
export function extractUrl(text){const m=String(text||'').match(/https?:\/\/[^\s"'<>]+/);return m?m[0].replace(/[，。；、]+$/,''):'';}

// 剪映模板分享链接: lv.ulikecam.com/activity/lv/sharevideo?template_id=xxx
// 页面是 JS 渲染，要调剪映自己的接口拿模板预览视频。
async function parseJianying(shareUrl){
  let u=new URL(shareUrl);
  let templateId=u.searchParams.get('template_id')||u.searchParams.get('templateId')||'';
  let apiHost='https://lv-api.ulikecam.com';
  if(!templateId){
    // 短链先跟随跳转，再从最终地址/页面里找 template_id 和接口域名
    const resp=await fetch(shareUrl,{headers:{'User-Agent':UA_ANDROID},redirect:'follow'});
    const html=await resp.text();
    const fu=new URL(resp.url);
    templateId=fu.searchParams.get('template_id')||(html.match(/template_id[=:"']+(\d{10,})/)||[])[1]||'';
    const hm=html.match(/_server_inject_host_\s*=\s*"(https?:\/\/[^"]+)"/);
    if(hm)apiHost=hm[1];
    u=fu;
  }
  if(!/^\d+$/.test(templateId))throw new Error('剪映链接里没有模板编号，重新复制分享链接试试');
  const path='/lv/v1/web/replicate/multi_get_templates';
  const pf=0, n=Math.floor(Date.now()/1000);
  const sign=createHash('md5').update(`9e2c|${path.slice(-7)}|${pf}||${n}||11ac`).digest('hex');
  const body={sdk_version:'100.0.0',id:[templateId],scene:'share'};
  const awemeId=u.searchParams.get('aweme_id'); if(awemeId)body.aweme_ids=[awemeId];
  const itemType=u.searchParams.get('item_type'); if(itemType)body.item_type=itemType;
  const resp=await fetch(apiHost+path,{
    method:'POST',
    headers:{'User-Agent':UA_ANDROID,'Content-Type':'application/json',Referer:'https://lv.ulikecam.com/',Origin:'https://lv.ulikecam.com',sign,pf:String(pf),'sign-ver':'1','device-time':String(n)},
    body:JSON.stringify(body),
  });
  const j=await resp.json().catch(()=>null);
  const t=j&&j.data&&j.data.templates&&j.data.templates[0];
  const playUrl=t&&(t.video_url||(t.aweme_video&&t.aweme_video.video_url)||'');
  if(!playUrl)throw new Error('剪映模板解析失败，链接可能已失效');
  return {title:(t.title||t.short_title||'剪映模板视频').trim(),videoId:templateId,playUrl,cover:t.cover_url||'',corner:'jianying'};
}

export async function parseDouyin(input){
  const shareUrl=extractUrl(input);
  if(!shareUrl||!/(douyin\.com|iesdouyin\.com|ulikecam\.com|editorjianying\.com)/.test(shareUrl))throw new Error('请粘贴抖音/剪映分享链接');
  if(/(ulikecam\.com|editorjianying\.com)/.test(shareUrl))return parseJianying(shareUrl);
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
