export const TOOLS_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>龙岩婆视频去水印专用</title>
<style>body{font-family:system-ui;margin:0;background:#111;color:#eee;display:flex;justify-content:center}
main{width:min(560px,92vw);padding:32px 0}h1{font-size:24px;text-align:center;margin:8px 0 4px}.tabs{display:flex;flex-direction:column;gap:10px;margin:16px 0}.tabs span{text-align:center;padding:14px 4px;border:1px solid #333;border-radius:10px;font-size:14px;cursor:pointer}.tabs span.on{background:#fe2c55;border-color:#fe2c55;color:#fff}textarea{width:100%;height:90px;border-radius:10px;border:1px solid #333;background:#1c1c1c;color:#eee;padding:12px;box-sizing:border-box}
button{width:100%;padding:13px;margin-top:12px;border:0;border-radius:10px;background:#fe2c55;color:#fff;font-size:16px}
video,img{width:100%;border-radius:12px;margin-top:16px;background:#000}a.dl{display:block;text-align:center;padding:13px;margin-top:12px;border-radius:10px;background:#25f4ee;color:#000;text-decoration:none;font-weight:600}
p{color:#999;font-size:13px}</style></head><body><main>
<h1>龙岩婆视频去水印专用</h1><div class="tabs"><span data-k="dy" class="on">抖音视频去水印</span><span data-k="ks">快手视频去水印</span><span data-k="yt">油管视频下载</span><span data-k="au">导入视频提取声音</span></div><p style="text-align:center">粘贴分享链接自动识别平台。仅供个人保存自己有权使用的内容。</p>
<textarea id="u" placeholder="粘贴分享链接…"></textarea><input type="file" id="f" accept="video/*" style="display:none;width:100%;padding:14px;border:1px dashed #444;border-radius:10px;box-sizing:border-box;color:#eee"><button id="b">解析下载</button>
<div id="r"></div><script>
let sel='dy';document.querySelectorAll('.tabs span').forEach(e=>e.onclick=()=>{document.querySelectorAll('.tabs span').forEach(x=>x.classList.remove('on'));e.classList.add('on');sel=e.dataset.k;const au=sel==='au';u.style.display=au?'none':'block';f.style.display=au?'block':'none';b.textContent=au?'提取声音':'解析下载';r.innerHTML=''});
b.onclick=async()=>{if(sel==='au'){if(!f.files[0]){r.innerHTML='<p>先选择一个视频文件</p>';return}r.innerHTML='<p>提取中…大视频要等一会</p>';try{const blob=await new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('POST','/audio/extract');x.responseType='blob';x.timeout=180000;x.upload.onprogress=e=>{if(e.lengthComputable)r.innerHTML='<p>上传中 '+Math.round(e.loaded/e.total*100)+'%</p>'};x.onload=()=>{if(x.status===200)ok(x.response);else x.response.text().then(t=>{try{no(new Error(JSON.parse(t).error))}catch{no(new Error('提取失败 '+x.status))}})};x.onerror=()=>no(new Error('网络失败，换个网络再试'));x.ontimeout=()=>no(new Error('超时了，视频可能太大或网络慢'));x.send(f.files[0])});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=blob.type.includes('mpeg')?'audio.mp3':'audio.m4a';a.click();r.innerHTML='<p>提取好了</p><audio controls playsinline style="width:100%" src="'+a.href+'"></audio><a class="dl" href="'+a.href+'" download="'+a.download+'">下载音乐</a>'}catch(e){r.innerHTML='<p>'+e.message+'</p>'}return}r.innerHTML='<p>解析中…</p>';const v=u.value;
let kind=/kuaishou|gifshow/.test(v)?'ks':/youtube|youtu\\.be/.test(v)?'yt':'dy';
try{const j=await(await fetch('/'+kind+'/parse?url='+encodeURIComponent(v))).json();
if(j.error)throw new Error(j.error);
if(kind==='yt'){r.innerHTML='<p>'+j.title+'</p><img src="'+j.thumbnail+'"><a class="dl" href="/yt/dl?url='+encodeURIComponent(v)+'">下载视频</a>';}
else{r.innerHTML='<p>'+j.title+'</p><video controls playsinline referrerpolicy="no-referrer" src="/'+kind+'/dl?url='+encodeURIComponent(j.playUrl)+'"></video><a class="dl" href="/'+kind+'/dl?url='+encodeURIComponent(j.playUrl)+'">下载无水印视频</a>';}
}catch(e){r.innerHTML='<p>'+e.message+'</p>'}};
</script></main></body></html>`;
