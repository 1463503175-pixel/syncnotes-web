// Local-only, read-only previews; no attachment is uploaded or rewritten.
const attachmentView = {id:null, token:0, urls:[], task:null, request:null};
const previewLibraries = new Map();
function previewLibrary(name) {
  if (!previewLibraries.has(name)) previewLibraries.set(name,new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='/vendor/'+name;
    script.onload=resolve;script.onerror=()=>{previewLibraries.delete(name);script.remove();reject(new Error('本地预览组件加载失败，请下载原文件'));};document.head.append(script);
  }));
  return previewLibraries.get(name);
}
function clearAttachmentView() {
  attachmentView.token++;
  $('attachmentStage')?.querySelectorAll('video,audio').forEach(media=>{media.pause();media.removeAttribute('src');media.load();});
  attachmentView.task?.destroy().catch(() => {});attachmentView.task=null;
  attachmentView.request?.abort();
  attachmentView.request=null;
  attachmentView.urls.forEach(url=>URL.revokeObjectURL(url));attachmentView.urls=[];
  $('attachmentStage')?.replaceChildren();$('attachmentPages')?.replaceChildren();
}
function attachmentWorkspaceSource(file) {
  const source = attachmentSrc(state.editingId || state.editingDraftId, file);
  if (!source) return '';
  try {
    const url = new URL(source, location.href);
    return url.origin === location.origin || url.protocol === 'data:' ? url.href : '';
  } catch { return ''; }
}
function attachmentPreviewType(file) {
  const ext=(file.name||file.file||'').split('.').pop().toLowerCase();
  if(isImageAttachment(file))return 'image';if(isVideoAttachment(file))return 'video';if(isAudioAttachment(file))return 'audio';
  if(ext==='pdf'||attachmentMime(file)==='application/pdf')return 'pdf';
  if(ext==='docx')return 'docx';if(ext==='pptx')return 'pptx';
  if(['xlsx','xls','csv'].includes(ext))return 'sheet';
  if(['txt','md','json','log','xml','html','css','js','yaml','yml','ini'].includes(ext)||attachmentMime(file).startsWith('text/'))return 'text';
  return 'unsupported';
}
function decodePreviewText(data) {
  const bytes = new Uint8Array(data);
  if (bytes[0] === 255 && bytes[1] === 254) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 254 && bytes[1] === 255) return new TextDecoder('utf-16be').decode(bytes);
  try { return new TextDecoder('utf-8', {fatal:true}).decode(bytes); }
  catch { return new TextDecoder('gb18030').decode(bytes); }
}
async function checkedPreviewZip(data) {
  await previewLibrary('jszip.min.js');
  const zip = await JSZip.loadAsync(data);
  const entries = Object.values(zip.files);
  if (entries.length > 2000) throw new Error('文档内部条目过多，请下载打开。');
  const expanded = entries.reduce((size, entry) => size + (entry._data?.uncompressedSize || 0), 0);
  if (expanded > 100 * 1024 * 1024) throw new Error('文档解压后超过 100 MB 预览上限，请下载打开。');
  return zip;
}
function attachmentTable(rows) {
  const table = document.createElement('table');
  for (const row of rows) {
    const tr = table.insertRow();
    for (const value of row) tr.insertCell().textContent = String(value ?? '');
  }
  return table;
}
function attachmentMessage(text) {const p=document.createElement('p');p.className='attachment-message';p.textContent=text;return p;}
function setupAttachmentWorkspace(container) {
  container.className='attachment-workspace';container.innerHTML='<aside id="attachmentChoices" aria-label="当前记录附件"></aside><div class="attachment-document"><header class="attachment-heading"><div><strong id="attachmentName"></strong><small id="attachmentStatus" role="status"></small></div><button type="button" id="attachmentFull">全屏</button><a id="attachmentDownload" download>下载</a><a id="attachmentOpen" target="_blank" rel="noopener">打开原文件</a><button type="button" id="attachmentClose" aria-label="关闭附件预览">×</button></header><div id="attachmentStage" aria-live="polite"></div><footer id="attachmentPages"></footer></div>';
  $('attachmentChoices').addEventListener('click',e=>{const b=e.target.closest('[data-attachment-select]');if(b)previewAttachment(b.dataset.attachmentSelect);});
  $('attachmentClose').addEventListener('click',()=>selectWorkspaceTab('records'));
  $('attachmentFull').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(container.requestFullscreen)await container.requestFullscreen();else container.classList.toggle('preview-expanded');}catch{container.classList.toggle('preview-expanded');}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')container.classList.remove('preview-expanded');});
}
function renderAttachmentChoices() {
  $('attachmentChoices').innerHTML=state.attachments.map(file=>'<button type="button" data-attachment-select="'+html(file.id)+'" aria-pressed="'+String(file.id===attachmentView.id)+'"><span class="file-mark">'+html(fileKind(file))+'</span><span><strong>'+html(file.name||'附件')+'</strong><small>'+html(attachmentSizeLabel(file))+'</small></span></button>').join('');
}
async function previewAttachment(id) {
  const file=state.attachments.find(item=>item.id===id);if(!file)return;
  clearAttachmentView();attachmentView.id=id;const token=attachmentView.token;
  $('attachmentStatus').textContent='正在读取…';
  renderAttachmentChoices();selectWorkspaceTab('images');
  const url=attachmentWorkspaceSource(file),type=attachmentPreviewType(file),stage=$('attachmentStage');
  $('attachmentName').textContent=file.name||'附件';$('attachmentStatus').textContent='正在读取…';
  $('attachmentDownload').href = url;
  $('attachmentDownload').hidden = !url;
  const open = $('attachmentOpen');
  open.href = url;
  open.hidden = !url || !['pdf','video','audio'].includes(type);
  $('attachmentDownload').download=file.name||'附件';
  const status=text=>{if(token===attachmentView.token)$('attachmentStatus').textContent=text;};
  try {
    if (!url) throw new Error('附件地址不可用，请检查原文件。');
    if(type==='unsupported')throw new Error(/\.(doc|ppt)$/i.test(file.name||'')?'旧版 DOC/PPT 二进制格式无法在当前浏览器可靠渲染，请下载或使用本机应用打开。':'此格式暂无可靠的本地预览器，请下载或使用本机应用打开。');
    if(['image','video','audio'].includes(type)) {
      const media=document.createElement(type==='image'?'img':type);media.src=url;
      media.addEventListener('error',()=>{status('浏览器无法解码此文件，请下载原文件打开。');},{once:true});
      if(type==='image'){media.alt=file.name||'附件图片';media.className='attachment-image';media.tabIndex=0;const magnify=async()=>{if(document.fullscreenElement)await document.exitFullscreen();openLightbox(url, {images:state.attachments.filter(isImageAttachment).map(item=>({src:attachmentWorkspaceSource(item)})).filter(item=>item.src)});};media.addEventListener('click',magnify);media.addEventListener('keydown',e=>{if(e.key==='Enter')magnify();});}
      else {media.controls=true;media.preload='metadata';}
      stage.append(media);status(type==='image'?'完整图片 · 点击查看大图与缩放':'浏览器原生播放；不支持的编码请下载打开');return;
    }
    if(Number(file.size)>25*1024*1024)throw new Error('文件超过 25 MB 本地解析上限，请下载或打开原文件，避免浏览器卡顿。');
    const request = new AbortController();
    attachmentView.request = request;
    const response=await fetch(url,{signal:request.signal});if(!response.ok)throw new Error('附件读取失败（HTTP '+response.status+'），请重新选择或下载。');
    const reader = response.body.getReader();
    const chunks = [];
    let bytes = 0;
    for (;;) {
      const {value, done} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 25 * 1024 * 1024) {
        await reader.cancel();
        throw new Error('文件超过 25 MB 本地解析上限，请下载原文件。');
      }
      chunks.push(value);
    }
    const data = await new Blob(chunks).arrayBuffer();
    if(token!==attachmentView.token)return;
    if(type==='pdf') {
      const pdfjs=await import('/vendor/pdf.min.js');if(token!==attachmentView.token)return;
      pdfjs.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.js';
      attachmentView.task=pdfjs.getDocument({data:new Uint8Array(data),isEvalSupported:false,enableXfa:false,useSystemFonts:true});
      const pdf=await attachmentView.task.promise;if(token!==attachmentView.token)return;
      await previewPages(pdf.numPages,async page=>{const pdfPage=await pdf.getPage(page);if(token!==attachmentView.token)return;const canvas=document.createElement('canvas');const original=pdfPage.getViewport({scale:1});const scale=Math.min(2,Math.max(1,(stage.clientWidth-32)/original.width));const viewport=pdfPage.getViewport({scale});canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await pdfPage.render({canvasContext:canvas.getContext('2d'),viewport}).promise;if(token===attachmentView.token)stage.replaceChildren(canvas);},token);
      status('PDF 逐页预览 · 如字体显示异常可打开原文件');
    } else if(type==='sheet') {
      await previewLibrary('xlsx.full.min.js');if(token!==attachmentView.token)return;
      const csv = /\.csv$/i.test(file.name || '') || attachmentMime(file) === 'text/csv';
      if (!csv && new Uint8Array(data, 0, Math.min(1, data.byteLength))[0] === 80) await checkedPreviewZip(data);
      if (token !== attachmentView.token) return;
      const workbook = XLSX.read(csv ? decodePreviewText(data) : data, {type:csv ? 'string' : 'array', raw:csv, sheetRows:2001, cellHTML:false, cellFormula:false, bookVBA:false});
      const select=document.createElement('select');select.setAttribute('aria-label','工作表');
      workbook.SheetNames.forEach(name=>{const o=document.createElement('option');o.value=name;o.textContent=name;select.append(o);});
      const tableBox=document.createElement('div');tableBox.className='attachment-table';
      const draw = () => {
        const sheet = workbook.Sheets[select.value];
        const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1');
        range.e.r = Math.min(range.e.r, range.s.r + 1999);
        range.e.c = Math.min(range.e.c, range.s.c + 99);
        const rows = XLSX.utils.sheet_to_json(sheet, {header:1, defval:'', raw:false, range});
        tableBox.replaceChildren(attachmentTable(rows));
      };
      stage.append(tableBox);$('attachmentPages').append(select);draw();select.addEventListener('change',draw);status('表格只读 · 最多显示前 2000 行 / 100 列 · 不执行公式或宏');
    } else if(type==='text') {
      const text = decodePreviewText(data);
      const pre=document.createElement('pre');pre.textContent=text.slice(0,1000000);stage.append(pre);status('纯文本安全预览 · 最多显示前 100 万字符，不执行 HTML 或脚本');
    } else {
      const zip = await checkedPreviewZip(data);
      if (token !== attachmentView.token) return;
      if(type==='docx') {
        await previewLibrary('docx-preview.min.js');if(token!==attachmentView.token)return;
        const frame=document.createElement('iframe');frame.title='Word 文档预览';frame.sandbox='allow-same-origin';
        const ready=new Promise(resolve=>frame.onload=resolve);frame.srcdoc='<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; img-src data: blob:; style-src &apos;unsafe-inline&apos;; font-src data: blob:;"><style>body{margin:0;overflow-wrap:anywhere}.docx-wrapper{padding:12px!important}section.docx{max-width:100%;box-sizing:border-box}img{max-width:100%}</style>';stage.append(frame);await ready;if(token!==attachmentView.token)return;
        await docx.renderAsync(data,frame.contentDocument.body,null,{inWrapper:true,ignoreWidth:true,breakPages:true,renderAltChunks:false,renderComments:false,useBase64URL:true});
        status('DOCX 本地渲染 · 字体和复杂排版可能与 Office 有差异');
      } else {
        const xml=async name=>{const f=zip.file(name);if(!f)throw new Error('PPTX 缺少必要内容：'+name);const parsed=new DOMParser().parseFromString(await f.async('string'),'application/xml');if(parsed.getElementsByTagName('parsererror').length)throw new Error('PPTX XML 无法解析');return parsed;};
        const presentation=await xml('ppt/presentation.xml'),rels=await xml('ppt/_rels/presentation.xml.rels');
        const relationshipMap=new Map([...rels.getElementsByTagNameNS('*','Relationship')].filter(r=>r.getAttribute('TargetMode')!=='External').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
        const normalize=value=>{const parts=[];for(const part of value.split('/')){if(part==='..')parts.pop();else if(part&&part!=='.')parts.push(part);}return parts.join('/');};
        const slides=[...presentation.getElementsByTagNameNS('*','sldId')].map(node=>relationshipMap.get(node.getAttribute('r:id'))).filter(Boolean).map(target=>normalize(target.startsWith('/') ? target : 'ppt/'+target));if(!slides.length)throw new Error('PPTX 没有可显示的幻灯片');
        await previewPages(slides.length,async index=>{attachmentView.urls.splice(0).forEach(url=>URL.revokeObjectURL(url));const file=slides[index-1],slide=await xml(file);const section=document.createElement('article');section.className='attachment-slide';
          const tables = [...slide.getElementsByTagNameNS('*','tbl')];
          for(const paragraph of slide.getElementsByTagNameNS('*','p')){if (tables.some(table => table.contains(paragraph))) continue;const text=[...paragraph.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('');if(text){const p=document.createElement('p');p.textContent=text;section.append(p);}}
          for (const table of tables) {
            const rows = [...table.getElementsByTagNameNS('*','tr')].map(row =>
              [...row.getElementsByTagNameNS('*','tc')].map(cell =>
                [...cell.getElementsByTagNameNS('*','t')].map(text => text.textContent).join(' ')));
            const box = document.createElement('div');
            box.className = 'attachment-table';
            box.append(attachmentTable(rows));
            section.append(box);
          }
          const relPath=file.replace(/([^/]+)$/,'_rels/$1.rels');const relationships=zip.file(relPath)?await xml(relPath):null;
          for(const picture of slide.getElementsByTagNameNS('*','blip')){const rid=picture.getAttribute('r:embed');const rel=relationships&&[...relationships.getElementsByTagNameNS('*','Relationship')].find(r=>r.getAttribute('Id')===rid&&r.getAttribute('TargetMode')!=='External');if(!rel)continue;const target=normalize(rel.getAttribute('Target').startsWith('/') ? rel.getAttribute('Target') : file.slice(0,file.lastIndexOf('/')+1)+rel.getAttribute('Target'));if(!/\.(png|jpe?g|gif|webp)$/i.test(target))continue;const resource=zip.file(target);if(!resource)continue;const bytes=await resource.async('uint8array');if(token!==attachmentView.token)return;const ext=target.split('.').pop().toLowerCase();const url=URL.createObjectURL(new Blob([bytes],{type:'image/'+(ext==='jpg'?'jpeg':ext)}));attachmentView.urls.push(url);const img=document.createElement('img');img.src=url;img.alt='幻灯片内嵌图片';section.append(img);}
          if(!section.childNodes.length)section.append(attachmentMessage('此页没有可提取的文字或位图；可能包含图表、绘图或嵌入对象，请打开原文件。'));
          if(token===attachmentView.token)stage.replaceChildren(section);
        },token);status('PPTX 内容预览：文字、表格与位图；不还原原版排版、图表、SmartArt、动画及嵌入对象');
      }
    }
  } catch(error) {if(token!==attachmentView.token)return;stage.replaceChildren(attachmentMessage(error.message||'无法可靠预览，请下载原文件。'));status('未能预览 · 原文件未改动');}
}
async function previewPages(count,render,token) {
  const controls=$('attachmentPages');let page=1,busy=false;
  const previous=document.createElement('button'),next=document.createElement('button'),label=document.createElement('span');previous.type=next.type='button';previous.textContent='上一页';next.textContent='下一页';controls.replaceChildren(previous,label,next);
  const draw=async()=>{if(busy)return;busy=true;previous.disabled=next.disabled=true;label.textContent='第 '+page+' / '+count+' 页';try{await render(page);}catch(error){if(token===attachmentView.token)$('attachmentStage').replaceChildren(attachmentMessage('此页渲染失败：'+error.message));}finally{busy=false;if(token===attachmentView.token){previous.disabled=page<=1;next.disabled=page>=count;}}};
  previous.onclick=()=>{if(!busy&&page>1){page--;draw();}};next.onclick=()=>{if(!busy&&page<count){page++;draw();}};await draw();
}
