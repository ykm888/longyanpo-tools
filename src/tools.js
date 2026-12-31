export const TOOLS_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>白土</title>
<style>body{font-family:system-ui;margin:0;background:#111;color:#eee;display:flex;justify-content:center}
main{width:min(560px,92vw);padding:32px 0}h1{font-size:44px;font-weight:900;letter-spacing:8px;text-align:center;margin:8px 0 4px;color:#ffd60a;text-shadow:0 0 18px rgba(255,214,10,.65),0 2px 0 #fe2c55}.tabs{display:flex;flex-direction:column;gap:10px;margin:16px 0}.tabs span{text-align:center;padding:14px 4px;border:1px solid #333;border-radius:10px;font-size:14px;cursor:pointer}.tabs span.on{background:#fe2c55;border-color:#fe2c55;color:#fff}textarea{width:100%;height:90px;border-radius:10px;border:1px solid #333;background:#1c1c1c;color:#eee;padding:12px;box-sizing:border-box}
button{width:100%;padding:13px;margin-top:12px;border:0;border-radius:10px;background:#fe2c55;color:#fff;font-size:16px}
video,img,iframe{width:100%;border-radius:12px;margin-top:16px;background:#000}iframe{aspect-ratio:16/9;border:0}a.dl{display:block;text-align:center;padding:13px;margin-top:12px;border-radius:10px;background:#25f4ee;color:#000;text-decoration:none;font-weight:600}
p{color:#999;font-size:13px}button.dl{display:block;width:100%;text-align:center;padding:13px;margin-top:12px;border-radius:10px;background:#25f4ee;color:#000;font-weight:600;font-size:16px}#prog{display:none;margin-top:14px}#progbar{height:12px;background:#333;border-radius:6px;overflow:hidden}#progfill{height:100%;width:0;background:#25f4ee;transition:width .4s}#progtxt{color:#eee;font-size:14px;text-align:center}.vid label{display:block;color:#ccc;font-size:14px;margin-top:12px}.vid input[type=text],.vid select,.vid textarea{width:100%;padding:11px;border-radius:10px;border:1px solid #333;background:#1c1c1c;color:#eee;box-sizing:border-box;margin-top:6px}.vid textarea{height:60px}.vid input[type=range]{width:100%;margin-top:6px}.vid input[type=color]{width:64px;height:36px;border:0;background:none;vertical-align:middle}.vid input[type=file]{width:100%;padding:12px;border:1px dashed #444;border-radius:10px;box-sizing:border-box;color:#eee;margin-top:6px}#wmwrap{position:relative;margin-top:14px}#wmprev{width:100%;border-radius:12px;background:#000;display:block}#wmspan{position:absolute;color:#fff;background:rgba(0,0,0,.35);padding:2px 8px;border-radius:4px;pointer-events:none;white-space:nowrap}#ttcard{display:none;position:fixed;left:50%;transform:translateX(-50%);bottom:16px;width:min(520px,92vw);background:#1c1c1c;border:1px solid #fe2c55;border-radius:14px;padding:16px;box-sizing:border-box;z-index:50;box-shadow:0 8px 30px rgba(0,0,0,.6)}#ttcard .tttag{color:#fe2c55;font-size:13px;font-weight:700}#ttcard .tttitle{font-size:18px;font-weight:700;line-height:1.4;margin:8px 0 12px;color:#fff}#ttcard a.ttgo{display:block;text-align:center;padding:12px;border-radius:10px;background:#fe2c55;color:#fff;text-decoration:none;font-weight:700;font-size:16px}#ttclose{position:absolute;top:6px;right:10px;width:auto;margin:0;padding:4px 8px;background:none;color:#999;font-size:20px;line-height:1}</style></head><body><main>
<div id="ttcard" role="dialog" aria-label="头条作品推荐"><button id="ttclose" aria-label="关闭">×</button><div class="tttag">欢乐分享时光最新作品</div><div class="tttitle">《国补只剩1天，手机现在买还是等明年？》</div><a class="ttgo" href="https://www.toutiao.com/article/7724730784367821346/" target="_blank" rel="noopener">去阅读</a></div>
<h1>白土</h1><div class="tabs"><span data-k="dy" class="on">抖音/剪映视频去水印</span><span data-k="ks">快手/快影视频去水印</span><span data-k="yt">油管视频下载</span><span data-k="img">图片去水印</span><span data-k="uni">万能链接下载</span><span data-k="vid">视频处理</span></div><p style="text-align:center">粘贴分享链接自动识别平台。仅供个人保存自己有权使用的内容。</p>
<textarea id="u" placeholder="粘贴分享链接…"></textarea><input type="file" id="f" accept="video/*" style="display:none;width:100%;padding:14px;border:1px dashed #444;border-radius:10px;box-sizing:border-box;color:#eee"><div id="imgbox" style="display:none"><p>选择图片后，用手指框住水印位置，再点去水印</p><div id="wrap" style="position:relative;touch-action:none"><img id="prev" style="width:100%;border-radius:12px;display:block"><div id="sel" style="position:absolute;border:2px solid #fe2c55;background:rgba(254,44,85,.25);display:none"></div></div></div><div id="vidbox" class="vid" style="display:none">
<p>上传自己的视频：转MP4压缩、横屏转竖屏、加自己水印、烧字幕。最大200MB、15分钟。</p>
<button type="button" id="vfbtn" style="background:#25f4ee;color:#000;font-weight:700;padding:16px">📁 点这里选择视频</button>
<input type="file" id="vf" accept="video/*,.mp4,.mov,.m4v,.mkv,.webm,.avi,.3gp,.ts" style="position:absolute;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0">
<p id="vinfo" style="color:#ffd60a;font-size:15px"></p>
<div id="wmwrap"><video id="wmprev" controls playsinline preload="metadata"></video><span id="wmspan"></span></div>
<label>画面尺寸<select id="orient"><option value="original" selected>原尺寸</option><option value="vertical">横转竖 9:16 模糊背景（1080x1920）</option></select></label>
<label>压缩档位<select id="crf"><option value="18">高清（文件大）</option><option value="23" selected>均衡（推荐）</option><option value="28">小文件</option><option value="32">最小（画质差）</option></select></label>
<label>水印文字（不填就不加）<input type="text" id="wmtext" maxlength="60" placeholder="例如：欢乐分享时光"></label>
<label>水印位置<select id="wmpos"><option value="br" selected>右下角</option><option value="bl">左下角</option><option value="tr">右上角</option><option value="tl">左上角</option><option value="center">居中</option></select></label>
<label>水印字号 <span id="wmsizeval">36</span><input type="range" id="wmsize" min="16" max="120" value="36"></label>
<label>水印颜色 <input type="color" id="wmcolor" value="#ffffff"></label>
<label>水印透明度 <span id="wmalphaval">85%</span><input type="range" id="wmalpha" min="10" max="100" value="85"></label>
<label>动态效果<select id="wmmode"><option value="static" selected>静止</option><option value="move">移动飘动</option><option value="fade">淡入淡出</option><option value="scroll">滚动（右→左）</option></select></label>
<label>动态速度 <span id="wmspeedval">3</span><input type="range" id="wmspeed" min="1" max="10" value="3"></label>
<label>字幕文字（全程显示，不填就不加）<textarea id="subtext" maxlength="500" placeholder="输入字幕文字…"></textarea></label>
<label>或上传字幕文件 .srt（优先于上面文字）</label><input type="file" id="srtf" accept=".srt,text/plain">
<button type="button" id="b2" style="padding:16px;font-weight:700">开始处理</button>
</div><button id="b">解析下载</button>
<div id="r"></div><div id="prog"><p id="progtxt"></p><div id="progbar"><div id="progfill"></div></div></div><script>
let sel='dy';document.querySelectorAll('.tabs span').forEach(e=>e.onclick=()=>{var tc=document.getElementById('ttcard');if(tc)tc.style.display='none';document.querySelectorAll('.tabs span').forEach(x=>x.classList.remove('on'));e.classList.add('on');sel=e.dataset.k;const au=sel==='au'||sel==='img';imgbox.style.display=sel==='img'?'block':'none';vidbox.style.display=sel==='vid'?'block':'none';prog.style.display='none';f.accept=sel==='img'?'image/*':'video/*';u.style.display=(sel==='img'||sel==='vid')?'none':'block';u.placeholder=sel==='img'?'':sel==='uni'?'粘贴B站/X/Instagram/Facebook/TikTok等公开视频链接…':au?'粘贴抖音/快手/油管链接提取音乐，或在下面选视频文件…':'粘贴分享链接…';f.style.display=au?'block':'none';b.style.display=sel==='vid'?'none':'block';b.textContent=sel==='img'?'去水印':au?'提取声音':'解析下载';r.innerHTML=''});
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
b.onclick=async()=>{if(sel==='vid'){await doVideo();return}if(sel==='img'){if(!f.files[0]){r.innerHTML='<p>先选择一张图片</p>';return}if(!window._rect){r.innerHTML='<p>先用手指框住水印位置</p>';return}r.innerHTML='<p>处理中…</p>';try{const q=new URLSearchParams(window._rect);const resp=await fetch('/image/delogo?'+q,{method:'POST',body:f.files[0]});if(!resp.ok)throw new Error((await resp.json()).error||'失败');const blob=await resp.blob();const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='no-watermark.jpg';r.innerHTML='<p>好了</p><img src="'+a.href+'"><a class="dl" href="'+a.href+'" download="no-watermark.jpg">下载图片</a>'}catch(e){r.innerHTML='<p>'+e.message+'</p>'}return}if(sel==='au'){if(u.value.trim()&&!f.files[0]){r.innerHTML='<p>提取中…</p>';try{const resp=await fetch('/audio/link?url='+encodeURIComponent(u.value));if(!resp.ok)throw new Error((await resp.json()).error||'提取失败');const blob=await resp.blob();const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=blob.type.includes('mpeg')?'music.mp3':'music.m4a';r.innerHTML='<p>提取好了</p><audio controls playsinline style="width:100%" src="'+a.href+'"></audio><a class="dl" href="'+a.href+'" download="'+a.download+'">下载音乐</a>'}catch(e){r.innerHTML='<p>'+e.message+'</p>'}return}if(!f.files[0]){r.innerHTML='<p>粘贴链接，或选择一个视频文件</p>';return}r.innerHTML='<p>提取中…大视频要等一会</p>';try{const blob=await new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('POST','/audio/extract');x.responseType='blob';x.timeout=180000;x.upload.onprogress=e=>{if(e.lengthComputable)r.innerHTML='<p>上传中 '+Math.round(e.loaded/e.total*100)+'%</p>'};x.onload=()=>{if(x.status===200)ok(x.response);else x.response.text().then(t=>{try{no(new Error(JSON.parse(t).error))}catch{no(new Error('提取失败 '+x.status))}})};x.onerror=()=>no(new Error('网络失败，换个网络再试'));x.ontimeout=()=>no(new Error('超时了，视频可能太大或网络慢'));x.send(f.files[0])});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=blob.type.includes('mpeg')?'audio.mp3':'audio.m4a';a.click();r.innerHTML='<p>提取好了</p><audio controls playsinline style="width:100%" src="'+a.href+'"></audio><a class="dl" href="'+a.href+'" download="'+a.download+'">下载音乐</a>'}catch(e){r.innerHTML='<p>'+e.message+'</p>'}return}r.innerHTML='<p>解析中…</p>';const v=u.value;
let kind=sel==='uni'||/bilibili|b23\\.tv|instagram|facebook|fb\\.watch|tiktok|twitter|\\/\\/x\\.com|vimeo|twitch|reddit|weibo|xiaohongshu|xhslink|dailymotion/.test(v)?'uni':/kuaishou|gifshow|kwaiying|kwai\\.com|chenzhongtech/.test(v)?'ks':/youtube|youtu\\.be/.test(v)?'yt':/douyin|iesdouyin|ulikecam|editorjianying/.test(v)?'dy':(sel==='ks'||sel==='yt'||sel==='dy'?sel:'dy');
try{const j=await(await fetch('/'+kind+'/parse?url='+encodeURIComponent(v))).json();
if(j.error)throw new Error(j.error);
if(kind==='uni'){const cq=(j.qualities||[]).find(q=>q.combined);r.innerHTML='<p>'+esc(j.title)+'</p>'+(cq?'<video controls playsinline preload="metadata" src="/uni/dl?inline=1&format='+encodeURIComponent(cq.format_id)+'&url='+encodeURIComponent(v)+'"></video><p>上面可直接播放预览，下面选清晰度下载</p>':(j.thumbnail?'<img src="'+j.thumbnail+'">':''))+qbtns(j,'uni',v)+abtn('uni',v)+'<p>公开视频才行，需要登录/DRM的下不了；点下载后这里显示准备进度，准备好自动开始下载</p>';}
else if(kind==='yt'){const vid=j.id||((v.match(/[?&]v=([\\w-]{6,})/)||v.match(/youtu\\.be\\/([\\w-]{6,})/)||[])[1]||'');r.innerHTML='<p>'+esc(j.title)+'</p>'+(vid?'<iframe src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(vid)+'" allow="accelerometer;autoplay;encrypted-media;picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><p>上面可直接播放预览，下面选清晰度下载</p>':'<img src="'+j.thumbnail+'">')+qbtns(j,'yt',v)+abtn('yt',v)+'<p>点下载后这里显示准备进度，准备好自动开始下载，不要关页面</p>';}
else if(j.corner){const dk=j.corner==='jianying'?'jy':'ky';r.innerHTML='<p>'+esc(j.title)+'</p><video controls playsinline referrerpolicy="no-referrer" src="/'+kind+'/dl?inline=1&url='+encodeURIComponent(j.playUrl)+'"></video><p>上面预览还带角标，点下面下载会自动去角标（要等一会，这里显示进度）</p><button class="dl" data-kind="'+dk+'" data-url="'+esc(v)+'">下载视频（自动去角标）</button><a class="dl" href="/'+kind+'/dl?url='+encodeURIComponent(j.playUrl)+'">下载原视频（带角标）</a><a class="dl" href="/audio/link?url='+encodeURIComponent(v)+'">下载音频</a>';}
else{r.innerHTML='<p>'+j.title+'</p><video controls playsinline referrerpolicy="no-referrer" src="/'+kind+'/dl?url='+encodeURIComponent(j.playUrl)+'"></video><a class="dl" href="/'+kind+'/dl?url='+encodeURIComponent(j.playUrl)+'">下载视频</a><a class="dl" href="/audio/link?url='+encodeURIComponent(v)+'">下载音频</a>';}
}catch(e){r.innerHTML='<p>'+e.message+'</p>'}};


function wmPreview(){
  const t=wmtext.value.trim();wmspan.textContent=t;wmspan.style.display=t?'block':'none';
  const scale=wmprev.clientWidth?wmprev.clientWidth/(wmprev.videoWidth||640):0.5;
  wmspan.style.fontSize=Math.max(10,Math.round(+wmsize.value*scale))+'px';
  wmsizeval.textContent=wmsize.value;wmalphaval.textContent=wmalpha.value+'%';
  wmspan.style.color=wmcolor.value;wmspan.style.opacity=wmalpha.value/100;
  const pos=wmpos.value;wmspan.style.left='auto';wmspan.style.right='auto';wmspan.style.top='auto';wmspan.style.bottom='auto';wmspan.style.transform='none';
  if(pos==='br'){wmspan.style.right='10px';wmspan.style.bottom='34px'}
  else if(pos==='bl'){wmspan.style.left='10px';wmspan.style.bottom='34px'}
  else if(pos==='tr'){wmspan.style.right='10px';wmspan.style.top='10px'}
  else if(pos==='tl'){wmspan.style.left='10px';wmspan.style.top='10px'}
  else{wmspan.style.left='50%';wmspan.style.top='50%';wmspan.style.transform='translate(-50%,-50%)'}
}
['wmtext','wmpos','wmsize','wmcolor','wmalpha','wmmode','wmspeed'].forEach(id=>{document.getElementById(id).addEventListener('input',wmPreview);document.getElementById(id).addEventListener('change',wmPreview)});

let wmAnim=null;
function wmAnimate(){
  if(wmAnim)cancelAnimationFrame(wmAnim);
  const mode=wmmode.value;wmspeedval.textContent=wmspeed.value;
  if(mode==='static'||!wmtext.value.trim()){wmPreview();return}
  const t0=performance.now();
  const step=now=>{
    wmPreview();
    const t=(now-t0)/1000,sp=+wmspeed.value,W=wmwrap.clientWidth,H=wmwrap.clientHeight,sw=wmspan.offsetWidth;
    if(mode==='move'){
      const range=Math.max(1,W-sw),xx=Math.abs(((t*30*sp*0.5)%(2*range))-range);
      wmspan.style.left=xx+'px';wmspan.style.right='auto';
      wmspan.style.transform='translateY('+(Math.sin(t*0.6*sp)*8)+'px)';
    }else if(mode==='scroll'){
      const xx=W-((t*40*sp*0.5)%(W+sw));
      wmspan.style.left=xx+'px';wmspan.style.right='auto';
    }else if(mode==='fade'){
      wmspan.style.opacity=(wmalpha.value/100)*(0.15+0.85*Math.abs(Math.sin(t*0.4*sp)));
    }
    wmAnim=requestAnimationFrame(step);
  };
  wmAnim=requestAnimationFrame(step);
}
['wmmode','wmspeed','wmtext','wmpos'].forEach(id=>{document.getElementById(id).addEventListener('input',wmAnimate);document.getElementById(id).addEventListener('change',wmAnimate)});
vfbtn.onclick=()=>{vf.click()};
b2.onclick=()=>{doVideo()};
function vfPicked(){const file=vf.files&&vf.files[0];if(!file){vinfo.textContent='还没选视频，点上面蓝色按钮选择';return}const mb=(file.size/1048576).toFixed(1);vinfo.textContent='✅ 已选：'+file.name+'（'+mb+'MB）调好设置，滑到最下面点「开始处理」';vfbtn.textContent='📁 换一个视频（已选 '+mb+'MB）';try{wmprev.src=URL.createObjectURL(file);wmprev.onloadedmetadata=wmPreview;setTimeout(wmPreview,300)}catch(e){}}
vf.addEventListener('change',vfPicked);vf.addEventListener('input',vfPicked);
if(/MicroMessenger/i.test(navigator.userAgent))vinfo.textContent='⚠️ 微信里可能选不了视频，点右上角用浏览器打开再试';
orient.onchange=()=>{const v=orient.value==='vertical';wmprev.style.aspectRatio=v?'9/16':'';wmprev.style.objectFit=v?'contain':'';wmprev.style.maxHeight=v?'70vh':'';wmprev.style.margin=v?'0 auto':'';wmprev.style.width=v?'auto':'100%';setTimeout(wmPreview,50)};
async function doVideo(){
  const file=vf.files[0];
  if(!file){vinfo.textContent='⚠️ 先点蓝色按钮选择一个视频文件';vfbtn.scrollIntoView({behavior:'smooth',block:'center'});return}
  if(file.size>200*1048576){vinfo.textContent='⚠️ 视频太大了，最大200MB，你这个'+Math.round(file.size/1048576)+'MB';return}
  b.disabled=true;b2.disabled=true;r.innerHTML='';prog.scrollIntoView({behavior:'smooth',block:'center'});
  try{
    let srtText='';
    if(srtf.files[0]){srtText=await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result||''));fr.onerror=()=>no(new Error('字幕文件读不了'));fr.readAsText(srtf.files[0])})}
    showProg('正在准备上传…',1);
    let init;
    try{
      const resp=await fetch('/video/upload/init',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({size:file.size,name:file.name,crf:crf.value,orient:orient.value,wm:wmtext.value.trim(),pos:wmpos.value,wmsize:wmsize.value,wmcolor:wmcolor.value,wmalpha:String(wmalpha.value/100),wmmode:wmmode.value,wmspeed:wmspeed.value,subtext:subtext.value.trim(),srtText:srtText})});
      init=await resp.json().catch(()=>({}));
      if(!resp.ok)throw new Error(init.error||('准备上传失败 HTTP '+resp.status));
    }catch(e){throw new Error('连不上服务器：'+e.message+'（检查网络，或换浏览器打开）')}
    const CS=init.chunkSize||4194304,total=init.chunks||Math.ceil(file.size/CS);
    const upT0=Date.now();let doneBytes=0;const partLoaded=new Array(total).fill(0);
    const fmtSpd=()=>{const sec=Math.max(0.1,(Date.now()-upT0)/1000);const sent=doneBytes+partLoaded.reduce((a,b)=>a+b,0);const mbps=sent/1048576/sec;return (mbps>=1?mbps.toFixed(1)+'MB/s':Math.round(mbps*1024)+'KB/s')};
    const updProg=()=>{const sent=Math.min(file.size,doneBytes+partLoaded.reduce((a,b)=>a+b,0));const pct=Math.round(sent/file.size*100);const sec=Math.max(0.1,(Date.now()-upT0)/1000);const bps=sent/sec;const eta=bps>0?Math.ceil((file.size-sent)/bps):0;const etaTxt=eta>=60?'还剩约'+Math.floor(eta/60)+'分'+(eta%60)+'秒':'还剩约'+eta+'秒';showProg('正在上传 '+pct+'%（'+(sent/1048576).toFixed(1)+'/'+(file.size/1048576).toFixed(1)+'MB，'+fmtSpd()+'，'+etaTxt+'）',Math.round(pct/2))};
    async function sendChunk(i){
      const blob=file.slice(i*CS,Math.min(file.size,(i+1)*CS));
      let lastErr='';
      for(let attempt=1;attempt<=3;attempt++){
        try{
          await new Promise((ok,no)=>{
            const x=new XMLHttpRequest();
            x.open('POST','/video/upload/chunk?id='+encodeURIComponent(init.upload)+'&i='+i);
            x.setRequestHeader('Content-Type','application/octet-stream');
            x.timeout=120000;
            x.upload.onprogress=e=>{if(e.lengthComputable){partLoaded[i]=e.loaded;updProg()}};
            x.onload=()=>{let o={};try{o=JSON.parse(x.responseText)}catch(e){} if(x.status===200)ok();else no(new Error(o.error||('HTTP '+x.status)))};
            x.onerror=()=>no(new Error('网络断开'));
            x.ontimeout=()=>no(new Error('超时120秒'));
            x.send(blob);
          });
          lastErr='';break;
        }catch(e){lastErr=e.message;partLoaded[i]=0;if(attempt<3){showProg('第'+(i+1)+'/'+total+'片失败（'+lastErr+'），重试'+attempt+'/3…',Math.round(doneBytes/file.size*50));await new Promise(r2=>setTimeout(r2,1000*attempt))}}
      }
      if(lastErr)throw new Error('第'+(i+1)+'/'+total+'片上传失败：'+lastErr+'。换个网络（WiFi/流量切换）再点开始处理');
      partLoaded[i]=0;doneBytes+=blob.size;updProg();
    }
    let nextI=0;
    async function worker(){while(nextI<total){const i=nextI++;await sendChunk(i)}}
    await Promise.all([worker(),worker(),worker(),worker(),worker(),worker()]);
    showProg('上传好了（用时'+((Date.now()-upT0)/1000).toFixed(1)+'秒，平均'+fmtSpd()+'），正在处理…',50);
    const fr=await fetch('/video/upload/finish?id='+encodeURIComponent(init.upload),{method:'POST'});
    const j=await fr.json().catch(()=>({}));
    if(!fr.ok)throw new Error(j.error||('开始处理失败 HTTP '+fr.status));
    const t0=Date.now();
    while(true){
      await new Promise(r2=>setTimeout(r2,1000));
      if(Date.now()-t0>12*60*1000)throw new Error('处理超时了，换短一点的视频');
      const st=await(await fetch('/video/job?id='+encodeURIComponent(j.job))).json();
      if(st.error&&st.status!=='error')throw new Error(st.error);
      showProg(st.message||'正在处理…',50+Math.round((st.percent||0)/2));
      if(st.status==='done'){
        showProg('处理好了，下面可播放预览',100);
        const dl='/video/file?id='+encodeURIComponent(j.job);
        r.innerHTML='<video controls playsinline preload="metadata" src="'+dl+'&inline=1"></video><p>处理完成，约'+Math.round(st.size/1048576*10)/10+'MB，点下面下载</p><a class="dl" href="'+dl+'">下载处理好的视频</a>';
        return;
      }
      if(st.status==='error')throw new Error(st.error||'处理失败');
    }
  }catch(e){showProg('失败：'+e.message,0);vinfo.textContent='❌ '+e.message;prog.scrollIntoView({behavior:'smooth',block:'center'})}
  finally{b.disabled=false;b2.disabled=false}
}
f.onchange=()=>{if(sel==='img'&&f.files[0]){prev.src=URL.createObjectURL(f.files[0]);window._rect=null;selbox.style.display='none'}};
const selbox=document.getElementById('sel');let drag=null;
wrap.addEventListener('pointerdown',e=>{if(sel!=='img')return;const rct=wrap.getBoundingClientRect();drag={x:(e.clientX-rct.left)/rct.width,y:(e.clientY-rct.top)/rct.height};wrap.setPointerCapture(e.pointerId)});
wrap.addEventListener('pointermove',e=>{if(!drag)return;const rct=wrap.getBoundingClientRect();const cx=(e.clientX-rct.left)/rct.width,cy=(e.clientY-rct.top)/rct.height;const x=Math.min(drag.x,cx),y=Math.min(drag.y,cy),w=Math.abs(cx-drag.x),h=Math.abs(cy-drag.y);window._rect={x:x.toFixed(4),y:y.toFixed(4),w:w.toFixed(4),h:h.toFixed(4)};selbox.style.display='block';selbox.style.left=x*100+'%';selbox.style.top=y*100+'%';selbox.style.width=w*100+'%';selbox.style.height=h*100+'%'});
wrap.addEventListener('pointerup',()=>drag=null);

(function(){try{var k='ttcard_closed_date';var today=new Date().toLocaleDateString('en-CA');if(localStorage.getItem(k)===today)return;setTimeout(function(){var c=document.getElementById('ttcard');if(c&&sel!=='vid'){c.style.display='block';setTimeout(function(){c.style.display='none'},12000)}},2000);document.getElementById('ttclose').onclick=function(){document.getElementById('ttcard').style.display='none';try{localStorage.setItem(k,today)}catch(e){}}}catch(e){}})();
</script></main></body></html>`;
