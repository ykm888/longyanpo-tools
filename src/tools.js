export const TOOLS_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>白土</title>
<style>body{font-family:system-ui;margin:0;background:#111;color:#eee;display:flex;justify-content:center}
main{width:min(560px,92vw);padding:32px 0}h1{font-size:44px;font-weight:900;letter-spacing:8px;text-align:center;margin:8px 0 4px;color:#ffd60a;text-shadow:0 0 18px rgba(255,214,10,.65),0 2px 0 #fe2c55}.tabs{display:flex;flex-direction:column;gap:10px;margin:16px 0}.tabs span{text-align:center;padding:14px 4px;border:1px solid #333;border-radius:10px;font-size:14px;cursor:pointer}.tabs span.on{background:#fe2c55;border-color:#fe2c55;color:#fff}textarea{width:100%;height:90px;border-radius:10px;border:1px solid #333;background:#1c1c1c;color:#eee;padding:12px;box-sizing:border-box}
button{width:100%;padding:13px;margin-top:12px;border:0;border-radius:10px;background:#fe2c55;color:#fff;font-size:16px}
video,img,iframe{width:100%;border-radius:12px;margin-top:16px;background:#000}iframe{aspect-ratio:16/9;border:0}a.dl{display:block;text-align:center;padding:13px;margin-top:12px;border-radius:10px;background:#25f4ee;color:#000;text-decoration:none;font-weight:600}
p{color:#999;font-size:13px}button.dl{display:block;width:100%;text-align:center;padding:13px;margin-top:12px;border-radius:10px;background:#25f4ee;color:#000;font-weight:600;font-size:16px}#prog{display:none;margin-top:14px}#progbar{height:12px;background:#333;border-radius:6px;overflow:hidden}#progfill{height:100%;width:0;background:#25f4ee;transition:width .4s}#progtxt{color:#eee;font-size:14px;text-align:center}</style></head><body><main>
<h1>白土</h1><div class="tabs"><span data-k="dy" class="on">抖音视频去水印</span><span data-k="ks">快手视频去水印</span><span data-k="yt">油管视频下载</span><span data-k="img">图片去水印</span><span data-k="uni">万能链接下载</span></div><p style="text-align:center">粘贴分享链接自动识别平台。仅供个人保存自己有权使用的内容。</p>
<textarea id="u" placeholder="粘贴分享链接…"></textarea><input type="file" id="f" accept="video/*" style="display:none;width:100%;padding:14px;border:1px dashed #444;border-radius:10px;box-sizing:border-box;color:#eee"><div id="imgbox" style="display:none"><p>选择图片后，用手指框住水印位置，再点去水印</p><div id="wrap" style="position:relative;touch-action:none"><img id="prev" style="width:100%;border-radius:12px;display:block"><div id="sel" style="position:absolute;border:2px solid #fe2c55;background:rgba(254,44,85,.25);display:none"></div></div></div><button id="b">解析下载</button>
<div id="r"></div><div id="prog"><p id="progtxt"></p><div id="progbar"><div id="progfill"></div></div></div><script>
let sel='dy';document.querySelectorAll('.tabs span').forEach(e=>e.onclick=()=>{document.querySelectorAll('.tabs span').forEach(x=>x.classList.remove('on'));e.classList.add('on');sel=e.dataset.k;const au=sel==='au'||sel==='img';imgbox.style.display=sel==='img'?'block':'none';f.accept=sel==='img'?'image/*':'video/*';u.style.display=sel==='img'?'none':'block';u.placeholder=sel==='img'?'':sel==='uni'?'粘贴B站/X/Instagram/Facebook/TikTok等公开视频链接…':au?'粘贴抖音/快手/油管链接提取音乐，或在下面选视频文件…':'粘贴分享链接…';f.style.display=au?'block':'none';b.textContent=sel==='img'?'去水印':au?'提取声音':'解析下载';r.innerHTML=''});
const esc=t=>String(t||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmtMB=n=>n?('约'+(n/1048576>=1024?(n/1073741824).toFixed(2)+'GB':Math.round(n/1048576)+'MB')):'大小未知';
const qbtns=(j,kind,v)=>(j.qualities&&j.qualities.length?j.qualities.map(q=>'<button class="dl" data-kind="'+kind+'" data-format="'+esc(q.format_id)+'" data-combined="'+(q.combined?1:0)+'" data-url="'+esc(v)+'">下载'+esc(q.label)+(q.width?'（'+q.width+'x'+q.height+'）':'')+' · '+fmtMB(q.size)+'</button>').join(''):'<button class="dl" data-kind="'+kind+'" data-format="" data-combined="1" data-url="'+esc(v)+'">下载视频</button>');
const abtn=(kind,v)=>'<button class="dl" data-kind="'+kind+'" data-audio="1" data-url="'+esc(v)+'">下载音频</button>';
const showProg=(txt,pct)=>{prog.style.display='block';progtxt.textContent=txt;progfill.style.width=(pct||0)+'%'};
async function startDl(btn){
  const kind=btn.dataset.kind,v=btn.dataset.url,format=btn.dataset.format||'',audio=btn.dataset.audio==='1';
  document.querySelectorAll('button.dl').forEach(x=>x.disabled=true);
  try{
    if(!audio&&btn.dataset.combined==='1'&&format){
      showProg('正在开始下载，看浏览器下载栏进度…',5);
      const a=document.createElement('a');
      a.href='/'+kind+'/dl?format='+encodeURIComponent(format)+'&url='+encodeURIComponent(v);
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>showProg('已开始下载，在浏览器下载栏看进度；没开始就再点一次',100),1500);
      return;
    }
    showProg('正在准备下载…',1);
    const q=new URLSearchParams({kind,url:v});if(format)q.set('format',format);if(audio)q.set('audio','1');
    const j=await(await fetch('/prepare?'+q)).json();
    if(j.error)throw new Error(j.error);
    if(j.direct){showProg('正在开始下载，看浏览器下载栏进度…',5);location.href=j.direct;return}
    const t0=Date.now();
    while(true){
      await new Promise(r=>setTimeout(r,1000));
      if(Date.now()-t0>15*60*1000)throw new Error('准备超时了，点重试或换标清');
      const st=await(await fetch('/job?id='+encodeURIComponent(j.job))).json();
      if(st.error)throw new Error(st.error);
      const mb=n=>Math.round((n||0)/1048576)+'MB';
      showProg((st.message||'正在准备…')+(st.total?'（'+mb(st.downloaded)+' / 约'+mb(st.total)+'）':''),st.percent||1);
      if(st.status==='done'){showProg('准备好了，开始下载，在浏览器下载栏看进度',100);location.href='/file?id='+encodeURIComponent(j.job);return}
      if(st.status==='error')throw new Error(st.error||'下载失败');
    }
  }catch(e){showProg('失败：'+e.message+'。可以再点一次重试',0)}
  finally{document.querySelectorAll('button.dl').forEach(x=>x.disabled=false)}
}
document.addEventListener('click',e=>{const btn=e.target.closest('button.dl');if(btn&&!btn.disabled)startDl(btn)});
b.onclick=async()=>{if(sel==='img'){if(!f.files[0]){r.innerHTML='<p>先选择一张图片</p>';return}if(!window._rect){r.innerHTML='<p>先用手指框住水印位置</p>';return}r.innerHTML='<p>处理中…</p>';try{const q=new URLSearchParams(window._rect);const resp=await fetch('/image/delogo?'+q,{method:'POST',body:f.files[0]});if(!resp.ok)throw new Error((await resp.json()).error||'失败');const blob=await resp.blob();const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='no-watermark.jpg';r.innerHTML='<p>好了</p><img src="'+a.href+'"><a class="dl" href="'+a.href+'" download="no-watermark.jpg">下载图片</a>'}catch(e){r.innerHTML='<p>'+e.message+'</p>'}return}if(sel==='au'){if(u.value.trim()&&!f.files[0]){r.innerHTML='<p>提取中…</p>';try{const resp=await fetch('/audio/link?url='+encodeURIComponent(u.value));if(!resp.ok)throw new Error((await resp.json()).error||'提取失败');const blob=await resp.blob();const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=blob.type.includes('mpeg')?'music.mp3':'music.m4a';r.innerHTML='<p>提取好了</p><audio controls playsinline style="width:100%" src="'+a.href+'"></audio><a class="dl" href="'+a.href+'" download="'+a.download+'">下载音乐</a>'}catch(e){r.innerHTML='<p>'+e.message+'</p>'}return}if(!f.files[0]){r.innerHTML='<p>粘贴链接，或选择一个视频文件</p>';return}r.innerHTML='<p>提取中…大视频要等一会</p>';try{const blob=await new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('POST','/audio/extract');x.responseType='blob';x.timeout=180000;x.upload.onprogress=e=>{if(e.lengthComputable)r.innerHTML='<p>上传中 '+Math.round(e.loaded/e.total*100)+'%</p>'};x.onload=()=>{if(x.status===200)ok(x.response);else x.response.text().then(t=>{try{no(new Error(JSON.parse(t).error))}catch{no(new Error('提取失败 '+x.status))}})};x.onerror=()=>no(new Error('网络失败，换个网络再试'));x.ontimeout=()=>no(new Error('超时了，视频可能太大或网络慢'));x.send(f.files[0])});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=blob.type.includes('mpeg')?'audio.mp3':'audio.m4a';a.click();r.innerHTML='<p>提取好了</p><audio controls playsinline style="width:100%" src="'+a.href+'"></audio><a class="dl" href="'+a.href+'" download="'+a.download+'">下载音乐</a>'}catch(e){r.innerHTML='<p>'+e.message+'</p>'}return}r.innerHTML='<p>解析中…</p>';const v=u.value;
let kind=sel==='uni'||/bilibili|b23\\.tv|instagram|facebook|fb\\.watch|tiktok|twitter|\\/\\/x\\.com|vimeo|twitch|reddit|weibo|xiaohongshu|xhslink|dailymotion/.test(v)?'uni':/kuaishou|gifshow/.test(v)?'ks':/youtube|youtu\\.be/.test(v)?'yt':'dy';
try{const j=await(await fetch('/'+kind+'/parse?url='+encodeURIComponent(v))).json();
if(j.error)throw new Error(j.error);
if(kind==='uni'){const cq=(j.qualities||[]).find(q=>q.combined);r.innerHTML='<p>'+esc(j.title)+'</p>'+(cq?'<video controls playsinline preload="metadata" src="/uni/dl?inline=1&format='+encodeURIComponent(cq.format_id)+'&url='+encodeURIComponent(v)+'"></video><p>上面可直接播放预览，下面选清晰度下载</p>':(j.thumbnail?'<img src="'+j.thumbnail+'">':''))+qbtns(j,'uni',v)+abtn('uni',v)+'<p>公开视频才行，需要登录/DRM的下不了；点下载后这里显示准备进度，准备好自动开始下载</p>';}
else if(kind==='yt'){const vid=j.id||((v.match(/[?&]v=([\\w-]{6,})/)||v.match(/youtu\\.be\\/([\\w-]{6,})/)||[])[1]||'');r.innerHTML='<p>'+esc(j.title)+'</p>'+(vid?'<iframe src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(vid)+'" allow="accelerometer;autoplay;encrypted-media;picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><p>上面可直接播放预览，下面选清晰度下载</p>':'<img src="'+j.thumbnail+'">')+qbtns(j,'yt',v)+abtn('yt',v)+'<p>点下载后这里显示准备进度，准备好自动开始下载，不要关页面</p>';}
else{r.innerHTML='<p>'+j.title+'</p><video controls playsinline referrerpolicy="no-referrer" src="/'+kind+'/dl?url='+encodeURIComponent(j.playUrl)+'"></video><a class="dl" href="/'+kind+'/dl?url='+encodeURIComponent(j.playUrl)+'">下载视频</a><a class="dl" href="/audio/link?url='+encodeURIComponent(v)+'">下载音频</a>';}
}catch(e){r.innerHTML='<p>'+e.message+'</p>'}};

f.onchange=()=>{if(sel==='img'&&f.files[0]){prev.src=URL.createObjectURL(f.files[0]);window._rect=null;selbox.style.display='none'}};
const selbox=document.getElementById('sel');let drag=null;
wrap.addEventListener('pointerdown',e=>{if(sel!=='img')return;const rct=wrap.getBoundingClientRect();drag={x:(e.clientX-rct.left)/rct.width,y:(e.clientY-rct.top)/rct.height};wrap.setPointerCapture(e.pointerId)});
wrap.addEventListener('pointermove',e=>{if(!drag)return;const rct=wrap.getBoundingClientRect();const cx=(e.clientX-rct.left)/rct.width,cy=(e.clientY-rct.top)/rct.height;const x=Math.min(drag.x,cx),y=Math.min(drag.y,cy),w=Math.abs(cx-drag.x),h=Math.abs(cy-drag.y);window._rect={x:x.toFixed(4),y:y.toFixed(4),w:w.toFixed(4),h:h.toFixed(4)};selbox.style.display='block';selbox.style.left=x*100+'%';selbox.style.top=y*100+'%';selbox.style.width=w*100+'%';selbox.style.height=h*100+'%'});
wrap.addEventListener('pointerup',()=>drag=null);
</script></main></body></html>`;
