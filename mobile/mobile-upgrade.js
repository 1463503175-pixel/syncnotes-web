(() => {
  const byId = id => document.getElementById(id);
  const auto = byId("mobileAutoSync"), summary = byId("mobileSyncSummary");
  const autoKey = "syncnotes-mobile-auto-sync";
  auto.checked = localStorage.getItem(autoKey) === "on";
  let task, nextSync = 0, failures = 0;
  const sync = syncNow;
  function describeSync() {
    const store = loadStore(), ids = new Set(store.pendingIds);
    const attachments = [...store.entries,...store.drafts].filter(item=>ids.has(item.id))
      .flatMap(item=>item.attachments || []).filter(att=>att.localBlobId || att.dataUrl).length;
    summary.textContent = [
      normalizedBase() || "未设置服务器",
      task ? "同步中" : store.lastError ? "上次同步失败" : "",
      store.syncedAt ? "最近成功 " + new Date(store.syncedAt).toLocaleString("zh-CN") : "尚未成功同步",
      "待同步记录 " + ids.size + " · 本地附件 " + attachments
    ].filter(Boolean).join(" · ");
  }
  function runSync(manual = false) {
    if (task) return task;
    if (!manual && (!auto.checked || !normalizedBase() || !navigator.onLine || document.hidden || Date.now() < nextSync)) return;
    const before = loadStore().syncedAt;
    task = Promise.resolve().then(sync).catch(()=>{}).finally(()=>{
      task = null;
      failures = loadStore().syncedAt > before ? 0 : failures + 1;
      nextSync = Date.now() + Math.min(300000,30000*2**Math.min(failures,4));
      describeSync();
    });
    describeSync();
    return task;
  }
  syncNow = () => runSync();
  byId("syncBtn").addEventListener("click",event=>{event.stopImmediatePropagation();runSync(true);},true);
  auto.onchange = () => { localStorage.setItem(autoKey,auto.checked ? "on" : "off"); nextSync=0; runSync(); };
  els.serverUrl.addEventListener("change",()=>{saveConfig();nextSync=0;describeSync();runSync();});
  window.addEventListener("online",()=>{nextSync=0;runSync();});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)runSync();});
  document.addEventListener("syncnotes:page",describeSync);
  setInterval(runSync,30000);
  setTimeout(runSync,1200);
  describeSync();
  const weather = byId("topWeather");
  const widgets = document.querySelector(".mobile-widgets");
  widgets.prepend(weather);
  const categories = {general:"综合",technology:"科技",ai:"AI",semiconductor:"半导体",gpt:"GPT"};
  const list = byId("mobileNewsList"), source = byId("mobileNewsSources"), more = byId("mobileNewsMore");
  const status = byId("mobileNewsStatus"), tabs = byId("mobileNewsCategories");
  const newsWidget = byId("mobileNewsWidget"), cacheKey = "syncnotes-mobile-news-v1";
  let cache = {}, selected = "general", previousPage = "sync", page = "sync", visible = 0, request = 0;
  const pending = new Map();
  try { cache = JSON.parse(localStorage.getItem(cacheKey) || "{}"); } catch {}
  const httpUrl = value => { try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password ? url.href : ""; } catch { return ""; } };
  const stamp = ms => ms ? new Date(ms).toLocaleString("zh-CN",{hour12:false}) : "";
  const cacheId = key => normalizedBase() + "|" + els.username.value.trim() + "|" + key;
  function current() { return cache[cacheId(selected)]; }
  function cardImage(widget, url) {
    widget.style.backgroundImage = url ? 'linear-gradient(90deg,#122e39ee,#122e3940),url(' + JSON.stringify(url) + ')' : "";
    widget.classList.toggle("has-photo",Boolean(url));
  }
  function home() {
    const entries = [...loadStore().entries].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
    const recent = entries[0], older = entries.filter(item=>item.id!==recent?.id && item.date < today()).sort((a,b)=>b.date.localeCompare(a.date))[0];
    for (const [id,item,label] of [["mobileContinueWidget",recent,"暂无记录"],["mobileMemoryWidget",older,"暂无回顾"]]) {
      const widget = byId(id);
      widget.querySelector("strong").textContent = item?.title || label;
      widget.disabled = !item;
      const cover = item?.attachments?.find(isImage);
      const url = cover && attachmentSrc(cover,item.id);
      cardImage(widget,"");
      if (url) Promise.resolve(playableAttachmentUrl(url)).then(src=>{
        if (widget.coverRecord === item.id) cardImage(widget,src);
      }).catch(()=>{});
      widget.coverRecord = item?.id;
      widget.onclick = () => item && (id === "mobileContinueWidget" ? editItem(item.id) :
        typeof window.openRecordDetail === "function" ? window.openRecordDetail(item.id) : editItem(item.id));
    }
    const item = current()?.items?.[0];
    newsWidget.querySelector("strong").textContent = item?.title || "新闻中心";
    cardImage(newsWidget,httpUrl(item?.image));
  }
  const translations = new Map();
  let offset = 0;
  function append() {
    const filtered = (current()?.items || []).filter(item=>!source.value || item.source===source.value);
    const start = filtered.length > 8 ? (offset % Math.ceil(filtered.length/8))*8 : 0;
    const items = [...filtered.slice(start),...filtered.slice(0,start)];
    const untranslated = [];
    for (const item of items.slice(visible,visible+8)) {
      const url = httpUrl(item.url);
      if (!url) continue;
      const article = document.createElement("a");
      article.className = "mobile-news-card";
      article.href = url;
      article.target = "_blank";
      article.rel = "noopener noreferrer";
      article.innerHTML = '<div class="mobile-news-cover"><b></b></div><div class="mobile-news-copy"><strong></strong><small></small><p></p></div>';
      const cover = article.firstElementChild;
      cover.firstElementChild.textContent = categories[selected] + " · " + item.source;
      article.querySelector("strong").textContent = item.title;
      article.querySelector("small").textContent = item.source + " · " + stamp(item.publishedAt);
      article.querySelector("p").textContent = item.summary || "";
      const image = httpUrl(item.image);
      if (image) {
        const img = new Image();
        img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer";
        img.addEventListener("error",()=>img.remove(),{once:true});
        img.src = image; cover.append(img);
      }
      article.onclick = event => {
        const browser = capacitorPlugin("Browser");
        if (browser?.open) { event.preventDefault(); browser.open({url}).catch(()=>window.open(url,"_blank","noopener")); }
      };
      const apply = value => {
        if (value.title) { article.querySelector("strong").title = item.title; article.querySelector("strong").textContent = value.title; }
        if (value.summary) { article.querySelector("p").title = item.summary; article.querySelector("p").textContent = value.summary; }
        article.querySelector("small").textContent += " · AI 译文";
      };
      if (translations.has(url)) apply(translations.get(url));
      else if (/[a-z]{2}/i.test(item.title) && !/[\u3400-\u9fff]/.test(item.title)) untranslated.push({url,apply});
      list.append(article);
    }
    if (untranslated.length && normalizedBase() && !current()?.offline) {
      fetch(normalizedBase()+"/api/news/translate",{method:"POST",headers:{Authorization:authHeader(),"Content-Type":"application/json"},signal:AbortSignal.timeout(22000),body:JSON.stringify({category:selected,urls:untranslated.map(item=>item.url)})}).then(r=>r.ok?r.json():{}).then(result=>{
        for (const value of result.items || []) { translations.set(value.url,value); untranslated.find(item=>item.url===value.url)?.apply(value); }
      }).catch(()=>{});
    }
    visible = Math.min(visible+8,items.length);
    more.hidden = visible >= items.length;
  }
  function renderNews() {
    const result = current(), before = source.value;
    const names = [...new Set((result?.items || []).map(item=>item.source))];
    source.replaceChildren(new Option("全部来源",""),...names.map(name=>new Option(name,name)));
    if (names.includes(before)) source.value = before;
    list.replaceChildren(); visible = 0; append();
    for (const button of tabs.children) button.setAttribute("aria-pressed",String(button.dataset.category===selected));
    status.textContent = !normalizedBase() ? "请先在同步页设置电脑地址。" : result?.items?.length
      ? result.status === "stale" || result.offline ? "正在显示缓存新闻" : result.items.length + " 条新闻"
      : result?.offline || result?.status === "unavailable" ? "新闻暂不可用，请检查电脑连接后刷新。" : result?.status === "empty" ? "暂无近期报道。" : "正在获取新闻…";
  }
  async function refresh(retries = 5) {
    const base = normalizedBase(), key = selected, id = cacheId(key), turn = ++request;
    if (!base) return;
    if (!pending.has(id)) pending.set(id,fetch(base+"/api/news?category="+encodeURIComponent(key),{
      headers:{Authorization:authHeader()},signal:AbortSignal.timeout(7000)
    }).then(response=>{if (!response.ok) throw Error("HTTP "+response.status);return response.json();}).finally(()=>pending.delete(id)));
    try {
      const data = await pending.get(id);
      if (!Array.isArray(data.items)) throw Error("无效响应");
      if (data.items.length || !cache[id]?.items?.length) cache[id] = data;
      else if (data.status === "unavailable") cache[id].offline = true;
      cache = Object.fromEntries(Object.entries(cache).slice(-15));
      try { localStorage.setItem(cacheKey,JSON.stringify(cache)); } catch {}
      if (turn===request && page==="news") {
        renderNews();
        if (data.updating && !data.items.length) {
          if (retries > 0) setTimeout(()=>{if(turn===request && page==="news")refresh(retries-1);},1800);
          else status.textContent = "电脑端仍在获取新闻，请稍后刷新。";
        }
      }
    } catch {
      cache[id] = {...cache[id],offline:true};
      if (turn===request && page==="news") renderNews();
    }
    home();
  }
  for (const [key,label] of Object.entries(categories)) {
    const button = document.createElement("button");
    button.type = "button"; button.className = "secondary small"; button.dataset.category = key; button.textContent = label;
    button.onclick = () => { selected = key; renderNews(); refresh(); };
    tabs.append(button);
  }
  source.onchange = renderNews;
  more.onclick = append;
  if (window.IntersectionObserver) new IntersectionObserver(entries=>{
    if (page==="news" && !more.hidden && entries.some(entry=>entry.isIntersecting)) append();
  },{rootMargin:"180px"}).observe(more);
  byId("mobileNewsRefresh").onclick = () => { offset++; renderNews(); refresh(); };
  newsWidget.onclick = () => { if (page!=="news") previousPage = page; showPage("news"); };
  document.addEventListener("syncnotes:page",event=>{
    page = event.detail;
    widgets.hidden = page === "new" || page === "news";
    document.body.classList.toggle("mobile-editing",page === "new");
    if (page==="news") { renderNews(); refresh(); }
    home();
  });
  document.addEventListener("backbutton",event=>{
    if (page!=="news") return;
    event.stopImmediatePropagation(); event.preventDefault(); showPage(previousPage);
  },true);
  window.addEventListener("online",()=>refresh());
  home();
  setTimeout(()=>refresh(),600);


  const recoveryKey = "syncnotes-mobile-editor-recovery-v1";
  const recover = byId("mobileRecoverEdit");
  let dirty = false;
  function checkpoint() {
    if (!dirty) return;
    try {
      const payload = currentEditorPayload(true);
      payload.title = els.titleInput.value;
      localStorage.setItem(recoveryKey,JSON.stringify({payload,id:state.editingId,draft:state.editingDraft}));
      recover.hidden = false;
    } catch { recover.textContent = "恢复缓存空间不足，请手动存为草稿"; recover.hidden = false; }
    dirty = false;
  }
  window.mobileCheckpoint = checkpoint;
  window.mobileClearRecovery = () => {
    if (!dirty && !els.contentInput.value && !els.titleInput.value) return;
    dirty = false;
    try {
      const saved = JSON.parse(localStorage.getItem(recoveryKey) || "null");
      if (saved?.id === state.editingId) { localStorage.removeItem(recoveryKey); recover.hidden = true; }
    } catch {}
  };
  try { recover.hidden = !localStorage.getItem(recoveryKey); } catch {}
  recover.onclick = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(recoveryKey) || "null");
      if (!saved?.payload) return;
      if ((els.titleInput.value || els.contentInput.value || state.attachments.length) &&
          !confirm("用已缓存的未保存编辑替换当前编辑内容？")) return;
      dirty = false;
      const {payload,id,draft} = saved;
      if (id && findItem(id,draft)) editItem(id,draft);
      else resetEditor();
      selectType(payload.type);
      els.titleInput.value = payload.title;
      els.dateInput.value = payload.date;
      els.contentInput.value = payload.content;
      els.taskStatus.value = payload.status || "open";
      state.attachments = payload.attachments;
      window.mobileRichRestore?.(payload);
      renderAttachments();
    } catch { toast("无法恢复该编辑缓存"); }
  };
  for (const event of ["input","change"]) els.pages.new.addEventListener(event,()=>{
    if (event === "change" || document.activeElement !== recover) { dirty = true; checkpoint(); }
  });
  window.addEventListener("pagehide",checkpoint);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)checkpoint();});

  if (!window.Quill) return;
  const input = els.contentInput, toolbar = byId("mobileRichToolbar"), editor = byId("mobileRichEditor");
  const rich = new Quill(editor,{theme:"snow",formats:["header","bold","italic","underline","strike","list","blockquote","link"],
    modules:{toolbar:{container:toolbar,handlers:{undo(){this.quill.history.undo();},redo(){this.quill.history.redo();}}},history:{userOnly:true}}});
  const value = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value");
  rich.setText(input.value,"silent");
  Object.defineProperty(input,"value",{get(){return value.get.call(this);},set(text){
    value.set.call(this,text);rich.setText(String(text||""),"silent");rich.history.clear();
  }});
  rich.root.setAttribute("aria-label","记录正文");
  input.hidden = true; toolbar.hidden = false; editor.hidden = false;
  input.focus = ()=>rich.focus();
  rich.on("text-change",()=>{
    value.set.call(input,rich.getText().replace(/\n$/,""));
    input.dispatchEvent(new Event("input",{bubbles:true}));
  });
  window.mobileRichSnapshot = ()=>({version:1,ops:rich.getContents().ops});
  window.mobileRichRestore = item=>{
    const data = item.contentRich;
    if (data?.version!==1 || !Array.isArray(data.ops) || data.ops.some(op=>!op || typeof op.insert!=="string")) return;
    if (data.ops.map(op=>op.insert).join("").trim()!==String(item.content||"").trim()) return;
    rich.setContents(data.ops,"silent"); rich.history.clear();
  };
  window.visualViewport?.addEventListener("resize",()=>{
    const keyboard = innerHeight-window.visualViewport.height>120;
    document.documentElement.classList.toggle("mobile-keyboard",keyboard);
    if (keyboard && editor.contains(document.activeElement)) rich.root.scrollIntoView({block:"nearest"});
  });
})();
