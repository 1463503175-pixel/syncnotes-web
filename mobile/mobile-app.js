/* Consolidated mobile app bundle. Source order: mobile.js -> mobile-final.js -> mobile-cleanup.js -> mobile-hardfix.js */


/* ===== mobile.js ===== */
const els = {
  serverUrl: document.getElementById("serverUrl"),
  username: document.getElementById("username"),
  password: document.getElementById("password"),
  discoverBtn: document.getElementById("discoverBtn"),
  syncBtn: document.getElementById("syncBtn"),
  openFullBtn: document.getElementById("openFullBtn"),
  copyUrlBtn: document.getElementById("copyUrlBtn"),
  clearBtn: document.getElementById("clearBtn"),
  list: document.getElementById("list"),
  stats: document.getElementById("stats"),
  statusText: document.getElementById("statusText"),
  syncBadge: document.getElementById("syncBadge"),
  newBtn: document.getElementById("newBtn"),
  editorTitle: document.getElementById("editorTitle"),
  titleInput: document.getElementById("titleInput"),
  aiTitleBtn: document.getElementById("aiTitleBtn"),
  aiSummaryBtn: document.getElementById("aiSummaryBtn"),
  dateInput: document.getElementById("dateInput"),
  contentInput: document.getElementById("contentInput"),
  taskStatus: document.getElementById("taskStatus"),
  statusLabel: document.getElementById("statusLabel"),
  saveLocalBtn: document.getElementById("saveLocalBtn"),
  saveDraftBtn: document.getElementById("saveDraftBtn"),
  deleteBtn: document.getElementById("deleteBtn"),
  clearAttachmentsBtn: document.getElementById("clearAttachmentsBtn"),
  pickMediaBtn: document.getElementById("pickMediaBtn"),
  pickFileBtn: document.getElementById("pickFileBtn"),
  cameraBtn: document.getElementById("cameraBtn"),
  mediaInput: document.getElementById("mediaInput"),
  cameraInput: document.getElementById("cameraInput"),
  fileInput: document.getElementById("fileInput"),
  recordBtn: document.getElementById("recordBtn"),
  drawBtn: document.getElementById("drawBtn"),
  drawPanel: document.getElementById("drawPanel"),
  drawCanvas: document.getElementById("drawCanvas"),
  drawColor: document.getElementById("drawColor"),
  drawSize: document.getElementById("drawSize"),
  clearDrawBtn: document.getElementById("clearDrawBtn"),
  saveDrawBtn: document.getElementById("saveDrawBtn"),
  attachmentList: document.getElementById("attachmentList"),
  searchInput: document.getElementById("searchInput"),
  toast: document.getElementById("toast"),
  // 存储和导入导出
  storageInfo: document.getElementById("storageInfo"),
  storageBar: document.getElementById("storageBar"),
  storageText: document.getElementById("storageText"),
  importBtn: document.getElementById("importBtn"),
  exportBtn: document.getElementById("exportBtn"),
  importInput: document.getElementById("importInput"),
  sortContentBtn: document.getElementById("sortContentBtn"),
  clearContentBtn: document.getElementById("clearContentBtn"),
  undoContentBtn: document.getElementById("undoContentBtn"),
  redoContentBtn: document.getElementById("redoContentBtn"),
  drawOpacity: document.getElementById("drawOpacity"),
  markupOpacity: document.getElementById("markupOpacity"),
  tabs: Array.from(document.querySelectorAll(".tab")),
  typeButtons: Array.from(document.querySelectorAll(".type-btn")),
  navButtons: Array.from(document.querySelectorAll(".nav-btn")),
  pages: {
    sync: document.getElementById("page-sync"),
    new: document.getElementById("page-new"),
    records: document.getElementById("page-records"),
    news: document.getElementById("page-news"),
  },
};

const storageKey = "chen-dushan-mobile-store-v6";
const configKey = "chen-dushan-mobile-config-v6";
const deviceKey = "chen-dushan-mobile-device-id";

const state = {
  filter: "all",
  editingId: "",
  editingDraft: false,
  type: "diary",
  attachments: [],
  mediaRecorder: null,
  recordingChunks: [],
  recordingStartedAt: 0,
  drawing: false,
  lastPoint: null,
  search: "",
};

const objectUrlCache = new Map();

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function nowMs() {
  return Date.now();
}

function uniqueId(prefix = "m") {
  return `${prefix}-${nowMs().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function deviceId() {
  let id = localStorage.getItem(deviceKey);
  if (!id) {
    id = uniqueId("phone");
    localStorage.setItem(deviceKey, id);
  }
  return id;
}

function blankStore() {
  return { entries: [], drafts: [], tombstones: [], pendingIds: [], syncedAt: 0, lastError: "" };
}

function compactAttachmentForStorage(att, dropInline = false) {
  if (!att || typeof att !== "object") return att;
  const compact = { ...att };
  const hasRemote = Boolean(compact.url || compact.path || compact.fileUrl || compact.file || compact.serverId || compact.idOnServer);
  const inlineSize = String(compact.data || "").length + String(compact.previewDataUrl || "").length;
  if (hasRemote || dropInline || inlineSize > 900000) {
    delete compact.previewDataUrl;
    delete compact.editorPreviewUrl;
    delete compact.thumbnailDataUrl;
    delete compact.imageData;
    delete compact.videoData;
    if (hasRemote || dropInline || String(compact.data || "").length > 900000) {
      delete compact.data;
      if (!hasRemote) compact.localDataDropped = true;
    }
  }
  return compact;
}

function compactRecordForStorage(item, dropInline = false) {
  if (!item || typeof item !== "object") return item;
  return {
    ...item,
    attachments: Array.isArray(item.attachments)
      ? item.attachments.map(att => compactAttachmentForStorage(att, dropInline))
      : [],
  };
}

function storePayload(store, dropInline = false, lastError = store?.lastError || "") {
  return {
    entries: Array.isArray(store.entries) ? store.entries.map(item => compactRecordForStorage(item, dropInline)) : [],
    drafts: Array.isArray(store.drafts) ? store.drafts.map(item => compactRecordForStorage(item, dropInline)) : [],
    tombstones: Array.isArray(store.tombstones) ? store.tombstones : [],
    pendingIds: Array.from(new Set(store.pendingIds || [])),
    syncedAt: Number(store.syncedAt || 0),
    lastError,
  };
}

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}");
  } catch {
    return {};
  }
}

function loadStore() {
  const raw = readJson(storageKey);
  return {
    ...blankStore(),
    ...raw,
    entries: Array.isArray(raw.entries) ? raw.entries : [],
    drafts: Array.isArray(raw.drafts) ? raw.drafts : [],
    tombstones: Array.isArray(raw.tombstones) ? raw.tombstones : [],
    pendingIds: Array.isArray(raw.pendingIds) ? raw.pendingIds : [],
  };
}

function saveStore(store) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(storePayload(store, false)));
  } catch (error) {
    const isQuota = error?.name === "QuotaExceededError" || /quota|exceeded/i.test(String(error?.message || ""));
    if (!isQuota) throw error;
    localStorage.setItem(storageKey, JSON.stringify(storePayload(store, true, "本地缓存空间不足，已压缩附件预览；记录会继续同步。")));
    setStatus?.("本地缓存空间不足，已压缩附件预览；记录会继续同步。", Boolean(normalizedBase?.()));
  }
}

function loadConfig() {
  return readJson(configKey);
}

function normalizedBase(value = els.serverUrl.value) {
  let base = String(value || "").trim();
  if (!base) return "";
  if (!/^https?:\/\//i.test(base)) base = `http://${base}`;
  try {
    const parsed = new URL(base);
    parsed.username = "";
    parsed.password = "";
    return parsed.origin.replace(/\/+$/, "");
  } catch {
    return base
      .replace(/^((https?:\/\/)[^@/]+@)/i, "$2")
      .replace(/\/+$/, "");
  }
}

function saveConfig(extra = {}) {
  localStorage.setItem(configKey, JSON.stringify({
    serverUrl: normalizedBase(),
    username: els.username.value.trim(),
    password: els.password.value,
    lastGoodUrl: extra.lastGoodUrl || loadConfig().lastGoodUrl || normalizedBase(),
  }));
}

function authHeader() {
  const raw = `${els.username.value.trim()}:${els.password.value}`;
  return `Basic ${btoa(unescape(encodeURIComponent(raw)))}`;
}

function cleanWebUrl(base = normalizedBase()) {
  return base ? `${base}/` : "";
}

function capacitorPlugin(name) {
  return window.Capacitor?.Plugins?.[name] || window.Capacitor?.[name] || null;
}

async function requestMobilePosition() {
  const geoPlugin = capacitorPlugin("Geolocation");
  if (geoPlugin?.requestPermissions) {
    const permission = await geoPlugin.requestPermissions().catch(error => {
      throw Object.assign(new Error("定位权限被拒绝，请在手机系统里允许定位权限"), { code: 1, cause: error });
    });
    const locationState = permission?.location || permission?.coarseLocation;
    if (locationState && !["granted", "prompt", "prompt-with-rationale"].includes(locationState)) {
      throw Object.assign(new Error("定位权限被拒绝，请在手机系统里允许定位权限"), { code: 1 });
    }
  }
  if (geoPlugin?.getCurrentPosition) {
    return geoPlugin.getCurrentPosition({ enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 });
  }
  if (!navigator.geolocation) throw new Error("当前 WebView 不支持定位");
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 }));
}

function absoluteAttachmentUrl(src) {
  const base = normalizedBase();
  if (!src || src.startsWith("data:") || src.startsWith("blob:")) return src || "";
  if (/^https?:\/\//i.test(src)) return src;
  if (!base) return src;
  return `${base}${src.startsWith("/") ? src : `/${src}`}`;
}

function attachmentNeedsAuth(src) {
  const base = normalizedBase();
  return Boolean(base && src && !src.startsWith("data:") && !src.startsWith("blob:") && (
    src.startsWith(base) || src.startsWith("/api/") || src.startsWith("/uploads/")
  ));
}

async function playableAttachmentUrl(src) {
  if (!src) return "";
  if (!attachmentNeedsAuth(src)) return src;
  const absolute = absoluteAttachmentUrl(src);
  if (objectUrlCache.has(absolute)) return objectUrlCache.get(absolute);
  const res = await fetch(absolute, { headers: { Authorization: authHeader() }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) {
    const error = new Error(`HTTP ${res.status}`);
    error.status = res.status;
    throw error;
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  objectUrlCache.set(absolute, objectUrl);
  return objectUrl;
}

function openAppLink(url) {
  const target = String(url || "").trim();
  if (!target) return;
  if (window.Capacitor?.Plugins?.Browser?.open && /^https?:\/\//i.test(target)) {
    window.Capacitor.Plugins.Browser.open({ url: target }).catch(() => {
      window.location.href = target;
    });
    return;
  }
  window.location.href = target;
}

function ensureAudioCaptureInput() {
  if (els.audioCaptureInput) return els.audioCaptureInput;
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "audio/*";
  input.capture = "microphone";
  input.hidden = true;
  input.addEventListener("change", event => {
    const files = event.target.files;
    if (files && files.length) addFiles(files, "audio");
    input.value = "";
  });
  document.body.appendChild(input);
  els.audioCaptureInput = input;
  return input;
}

function openCleanUrl(url) {
  const clean = cleanWebUrl(url);
  if (!clean) return;
  // Try Capacitor Browser plugin first
  if (window.Capacitor?.Plugins?.Browser?.open) {
    try {
      window.Capacitor.Plugins.Browser.open({ url: clean });
      return;
    } catch (e) {
      console.warn("[openCleanUrl] Capacitor Browser.open failed, fallback:", e);
    }
  }
  // Try window.open (works in WebView and desktop browsers)
  try {
    const opened = window.open(clean, "_blank", "noopener,noreferrer");
    if (!opened) window.location.href = clean;
  } catch (e) {
    // Fallback: navigate in place
    window.location.href = clean;
  }
}

async function openAttachmentUrl(src, att = {}) {
  if (!src) return;
  try {
    setWorking("正在打开附件...");
    const url = await playableAttachmentUrl(src);
    const name = att.name || decodeURIComponent(String(src).split("/").pop() || "附件");
    showAttachmentViewer(url, { ...att, name });
    setStatus("附件已打开", true);
  } catch (error) {
    setStatus("附件打开失败，请确认电脑端在线并已同步", false);
    toast(error.message || "附件打开失败");
  } finally {
    setWorking("");
  }
}

function closeAttachmentViewer() {
  document.querySelector(".attachment-viewer")?.remove();
}

function showAttachmentViewer(src, att = {}) {
  closeAttachmentViewer();
  const name = att.name || "附件";
  const type = att.type || "";
  let body = `<a href="${escapeHtml(src)}" target="_blank" rel="noopener">打开附件</a>`;
  if (isImage({ ...att, url: src, type })) body = `<img src="${escapeHtml(src)}" alt="${escapeHtml(name)}">`;
  else if (isVideo({ ...att, url: src, type })) body = `<video src="${escapeHtml(src)}" controls autoplay playsinline></video>`;
  else if (isAudio({ ...att, url: src, type })) body = `<audio src="${escapeHtml(src)}" controls autoplay></audio>`;
  const viewer = document.createElement("section");
  viewer.className = "attachment-viewer";
  viewer.innerHTML = `
    <div class="viewer-head">
      <strong>${escapeHtml(name)}</strong>
      <button type="button" data-close-viewer>关闭</button>
    </div>
    <div class="viewer-body">${body}</div>
  `;
  viewer.querySelector("[data-close-viewer]").addEventListener("click", closeAttachmentViewer);
  document.body.appendChild(viewer);
}

function escapeHtml(text) {
  return String(text || "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function linkifyText(text) {
  const escaped = escapeHtml(text || "");
  return escaped.replace(/(https?:\/\/[^\s<]+)/g, url => {
    const clean = url.replace(/[),.，。！？!?]+$/, "");
    const suffix = url.slice(clean.length);
    return `<a href="${clean}" data-open-link="${clean}">${clean}</a>${suffix}`;
  });
}

function typeText(type) {
  if (type === "task") return "\u4e8b\u9879";
  if (type === "idea") return "\u7075\u611f";
  return "\u65e5\u8bb0";
}

function statusText(status) {
  return status === "done" ? "\u5df2\u5b8c\u6210" : "\u5f85\u529e";
}
function formatTime(ts) {
  if (!ts) return "-";
  return new Date(ts).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function sortNewest(a, b) {
  return Number(b.updatedAt || b.createdAt || 0) - Number(a.updatedAt || a.createdAt || 0);
}

function normalizeItem(item, draft = false) {
  const type = ["diary", "task", "idea"].includes(item?.type) ? item.type : "diary";
  return {
    ...item,
    id: String(item?.id || uniqueId(draft ? "draft" : "entry")),
    type,
    title: String(item?.title || ""),
    date: String(item?.date || today()).slice(0, 10),
    content: String(item?.content || ""),
    status: type === "task" ? String(item?.status || "open") : "",
    attachments: Array.isArray(item?.attachments) ? item.attachments : [],
    tags: Array.isArray(item?.tags) ? item.tags : [],
    createdAt: Number(item?.createdAt || nowMs()),
    updatedAt: Number(item?.updatedAt || item?.createdAt || nowMs()),
    deviceId: String(item?.deviceId || deviceId()),
    draft,
  };
}

function mergeByNewest(localItems, remoteItems, draft = false) {
  const map = new Map();
  (localItems || []).forEach(item => {
    if (item?.id) map.set(item.id, normalizeItem(item, draft));
  });
  (remoteItems || []).forEach(raw => {
    if (!raw?.id) return;
    if (raw.deletedAt) {
      map.delete(raw.id);
      return;
    }
    const incoming = normalizeItem(raw, draft);
    const existing = map.get(incoming.id);
    if (!existing || incoming.updatedAt >= existing.updatedAt) map.set(incoming.id, incoming);
  });
  return Array.from(map.values()).sort(sortNewest);
}

function upsert(items, item) {
  return [item, ...(items || []).filter(existing => existing.id !== item.id)].sort(sortNewest);
}

function markPending(store, id) {
  store.pendingIds = Array.from(new Set([...(store.pendingIds || []), id]));
}

function findItem(id, draft = false) {
  const store = loadStore();
  return (draft ? store.drafts : store.entries).find(item => item.id === id);
}

function markDeleted(store, id, draft = false) {
  const listName = draft ? "drafts" : "entries";
  const removed = (store[listName] || []).find(item => item.id === id) || { id };
  store[listName] = (store[listName] || []).filter(item => item.id !== id);
  store.tombstones = upsert(store.tombstones || [], {
    ...removed,
    id,
    draft,
    deletedAt: nowMs(),
    updatedAt: nowMs(),
    deviceId: deviceId(),
  });
  markPending(store, id);
}

function toast(text) {
  els.toast.textContent = text;
  els.toast.classList.remove("hidden");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => els.toast.classList.add("hidden"), 1800);
}

function setStatus(text, online = null) {
  els.statusText.textContent = text;
  if (online !== null) {
    els.syncBadge.textContent = online ? "\u5728\u7ebf" : "\u79bb\u7ebf";
    els.syncBadge.className = `badge ${online ? "online" : "offline"}`;
  }
}

function setWorking(text) {
  els.statusText.textContent = text;
  els.syncBadge.textContent = "\u5904\u7406\u4e2d";
  els.syncBadge.className = "badge working";
}

function showPage(page) {
  Object.entries(els.pages).forEach(([key, el]) => el.classList.toggle("active", key === page));
  els.navButtons.forEach(btn => btn.classList.toggle("active", btn.dataset.page === page));
  if (page === "records") render();
  document.dispatchEvent(new CustomEvent("syncnotes:page",{detail:page}));
}

function selectType(type) {
  state.type = type;
  els.typeButtons.forEach(btn => btn.classList.toggle("active", btn.dataset.type === type));
  els.statusLabel.classList.toggle("hidden", type !== "task");
}

function resetEditor() {
  window.mobileCheckpoint?.();
  state.editingId = "";
  state.editingDraft = false;
  state.attachments = [];
  els.editorTitle.textContent = "\u65b0\u5efa\u8bb0\u5f55";
  els.titleInput.value = "";
  els.contentInput.value = "";
  els.dateInput.value = today();
  els.taskStatus.value = "open";
  els.deleteBtn.classList.add("hidden");
  selectType("diary");
  renderAttachments();
  showPage("new");
}

function currentEditorPayload(draft = false) {
  const existing = state.editingId ? findItem(state.editingId, state.editingDraft) : null;
  const time = nowMs();
  return normalizeItem({
    id: state.editingId || uniqueId(draft ? "draft" : "entry"),
    type: state.type,
    title: els.titleInput.value.trim() || (draft ? "未命名草稿" : "未命名记录"),
    date: els.dateInput.value || today(),
    content: els.contentInput.value.trim(),
    contentRich: window.mobileRichSnapshot?.() || (existing?.content === els.contentInput.value.trim() ? existing.contentRich : undefined),
    status: state.type === "task" ? els.taskStatus.value : "",
    attachments: state.attachments.map(att => { const { editorPreviewUrl, ...rest } = att; return rest; }),
    createdAt: existing?.createdAt || time,
    updatedAt: time,
    deviceId: deviceId(),
  }, draft);
}

function saveCurrent(draft = false) {
  const store = loadStore();
  const item = currentEditorPayload(draft);
  if (draft) {
    store.drafts = upsert(store.drafts, item);
  } else {
    store.entries = upsert(store.entries, item);
    if (state.editingDraft) store.drafts = store.drafts.filter(d => d.id !== state.editingId);
  }
  markPending(store, item.id);
  saveStore(store);
  window.mobileClearRecovery?.();
  resetEditor();
  render();
  updateStorageInfo();
  toast(draft ? "已保存草稿" : "已保存记录");
  autoSyncAfterLocalChange();
}

let autoSyncTimer = null;
function autoSyncAfterLocalChange() {
  clearTimeout(autoSyncTimer);
  autoSyncTimer = setTimeout(async () => {
    if (document.getElementById("mobileAutoSync")?.checked === false) return;
    const base = normalizedBase();
    if (!base) {
      setStatus("已保存到手机，未连接电脑", false);
      return;
    }
    try {
      setStatus("已保存到手机，正在自动同步电脑...", true);
      await syncNow();
    } catch {
      setStatus("已保存到手机，自动同步失败，可稍后手动同步", false);
    }
  }, 300);
}

function editItem(id, draft = false) {
  const item = findItem(id, draft);
  if (!item) return;
  window.mobileCheckpoint?.();
  state.editingId = id;
  state.editingDraft = draft;
  state.attachments = Array.isArray(item.attachments)
    ? item.attachments.map(att => ({ ...att, entryId: item.id }))
    : [];
  els.editorTitle.textContent = draft ? "继续编辑草稿" : "编辑记录";
  els.titleInput.value = item.title || "";
  els.contentInput.value = item.content || "";
  window.mobileRichRestore?.(item);
  els.dateInput.value = item.date || today();
  els.taskStatus.value = item.status || "open";
  els.deleteBtn.classList.remove("hidden");
  selectType(item.type || "diary");
  renderAttachments();
  showPage("new");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function deleteCurrent() {
  if (!state.editingId) return;
  if (!confirm("确定删除这条记录吗？")) return;
  const store = loadStore();
  markDeleted(store, state.editingId, state.editingDraft);
  saveStore(store);
  resetEditor();
  render();
  toast("已删除");
  autoSyncAfterLocalChange();
}

function selectFilter(filter) {
  state.filter = filter;
  els.tabs.forEach(tab => tab.classList.toggle("active", tab.dataset.filter === filter));
  render();
}

function renderStats() {
  const store = loadStore();
  const unfinished = store.entries.filter(item => item.type === "task" && item.status !== "done").length;
  els.stats.innerHTML = `
    <div><strong>${store.entries.length}</strong><span>记录</span></div>
    <div><strong>${store.drafts.length}</strong><span>草稿</span></div>
    <div><strong>${store.syncedAt ? formatTime(store.syncedAt) : "-"}</strong><span>最后同步</span></div>
  `;
  const allTodoCard = document.querySelector("[data-all-todo]");
  if (allTodoCard) allTodoCard.textContent = unfinished ? `${unfinished} 项未完成` : "暂无未完成事项";
}

function filteredItems() {
  const store = loadStore();
  const search = state.search.trim().toLowerCase();
  const items = state.filter === "draft"
    ? store.drafts.map(item => normalizeItem(item, true))
    : store.entries
    .map(item => normalizeItem(item, false))
    .filter(item => state.filter === "all" || item.type === state.filter);
  if (!search) return items;
  return items.filter(item => itemMatchesSearch(item, search));
}

function itemMatchesSearch(item, search) {
  const attachmentText = (item.attachments || []).map(att => `${att.name || ""} ${att.type || ""}`).join(" ");
  return [
    item.title,
    item.content,
    item.date,
    typeText(item.type),
    statusText(item.status),
    attachmentText,
  ].join(" ").toLowerCase().includes(search);
}

function isImage(att) {
  return String(att?.type || "").startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp|svg)$/i.test(att?.name || att?.file || att?.url || "");
}

function isVideo(att) {
  const type = String(att?.type || "").toLowerCase();
  const name = String(att?.name || att?.file || att?.url || "").toLowerCase().split("?")[0];
  if (type.startsWith("audio/") || /(录音|audio|voice|sound)/i.test(name)) return false;
  return type.startsWith("video/") || /\.(mp4|mov|m4v|avi|mkv)$/i.test(name) || (/\.webm$/i.test(name) && !isAudio(att));
}

function isAudio(att) {
  const type = String(att?.type || "").toLowerCase();
  const name = String(att?.name || att?.file || att?.url || "").toLowerCase().split("?")[0];
  return type.startsWith("audio/")
    || /\.(mp3|m4a|wav|ogg|oga|opus|webm|amr|aac|flac|3gp|3gpp|mpga|mpeg|wma|caf)$/i.test(name)
    || (/(录音|audio|voice|sound)/i.test(name) && !isVideo(att));
}

function attachmentIcon(att) {
  if (isImage(att)) return "IMG";
  if (isAudio(att)) return "AUD";
  if (isVideo(att)) return "VID";
  const type = String(att?.type || "").toLowerCase();
  const name = String(att?.name || att?.file || att?.url || "").toLowerCase().split("?")[0];
  if (/pdf/.test(type) || /\.pdf$/.test(name)) return "PDF";
  if (/word|officedocument\.word|msword/.test(type) || /\.(docx?|wps)$/.test(name)) return "DOC";
  if (/spreadsheet|excel/.test(type) || /\.(xlsx?|csv)$/.test(name)) return "XLS";
  if (/presentation|powerpoint/.test(type) || /\.(pptx?)$/.test(name)) return "PPT";
  if (type.startsWith("text/") || /\.(txt|md)$/.test(name)) return "TXT";
  return "FILE";
}

function attachmentSrc(att, entryId = "") {
  if (att?.data) return att.data;
  if (att?.previewDataUrl) return att.previewDataUrl;
  const raw = att?.url || att?.path || att?.fileUrl || (att?.file ? `/uploads/${att.file}` : "");
  const base = normalizedBase();
  if (!raw && base && (entryId || att?.entryId) && att?.id) {
    return `${base}/api/attachments/${encodeURIComponent(entryId || att.entryId)}/${encodeURIComponent(att.id)}`;
  }
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw) || raw.startsWith("data:") || raw.startsWith("blob:")) return raw;
  if (!base) return raw;
  return `${base}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

function attachmentLabel(att) {
  const name = escapeHtml(att?.name || att?.file || "附件");
  const size = att?.size ? ` · ${formatBytes(att.size)}` : "";
  return `${name}${size}`;
}

function formatBytes(bytes) {
  const value = Number(bytes || 0);
  if (!value) return "0 B";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function renderNoteAttachments(item) {
  const atts = Array.isArray(item.attachments) ? item.attachments.slice(0, 3) : [];
  if (!atts.length) return "";
  return `<div class="note-attachments">${atts.map(att => {
    const src = attachmentSrc(att, item.id);
    const safeSrc = src ? escapeHtml(src) : "";
    const data = `data-open-attachment="${safeSrc}" data-attachment-name="${escapeHtml(att.name || "附件")}" data-attachment-type="${escapeHtml(att.type || "")}"`;
    if (isImage(att) && src) return `<button class="note-preview image-preview" type="button" ${data} aria-label="打开图片"><img src="${safeSrc}" alt="${escapeHtml(att.name || "图片")}"></button>`;
    if (isVideo(att) && src) return `<video src="${safeSrc}" controls playsinline data-playable-attachment="${safeSrc}" data-attachment-name="${escapeHtml(att.name || "视频")}"></video>`;
    if (isAudio(att) && src) return `<audio src="${safeSrc}" controls data-playable-attachment="${safeSrc}" data-attachment-name="${escapeHtml(att.name || "音频")}"></audio>`;
    if (src) return `<button class="note-attachment-row openable" type="button" ${data}>${attachmentLabel(att)}</button>`;
    return `<div class="note-attachment-row">${attachmentLabel(att)}</div>`;
  }).join("")}</div>`;
}

function render() {
  renderStats();
  const items = filteredItems();
  if (!items.length) {
    els.list.innerHTML = `<p class="hint">暂无记录</p>`;
    return;
  }
  els.list.innerHTML = items.map(item => `
    <article class="note ${item.draft ? "draft" : ""} ${item.type === "task" ? `task ${item.status === "done" ? "done" : ""}` : ""}">
      <div class="note-head">
        <div>
          <h3>${escapeHtml(item.title || "未命名记录")}</h3>
          <p class="note-meta-line">${escapeHtml(item.date)}${item.type === "task" ? ` · ${statusText(item.status)}` : ""}</p>
        </div>
        <span class="note-tag">${item.draft ? "草稿" : typeText(item.type)}</span>
      </div>
      <p>${linkifyText(item.content || "点击编辑继续补充内容")}</p>
      ${renderNoteAttachments(item)}
      <div class="note-meta">
        <span>${formatTime(item.updatedAt)}</span>
        <span>${item.attachments?.length ? `${item.attachments.length} 个附件` : ""}</span>
      </div>
      <div class="note-actions">
        <button type="button" data-edit="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">${item.draft ? "继续编辑" : "编辑"}</button>
        <button type="button" class="danger" data-remove="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">删除</button>
      </div>
    </article>
  `).join("");
  hydrateRemoteAttachmentPreviews(items);
  hydratePlayableMedia();
}

function renderAttachments() {
  els.attachmentList.innerHTML = state.attachments.map(att => {
    const openSrc = attachmentSrc(att, state.editingId);
    const previewSrc = att.previewDataUrl || att.editorPreviewUrl || openSrc;
    let preview = `<div class="file-icon">${isAudio(att) ? "AUD" : isVideo(att) ? "VID" : "FILE"}</div>`;
    if (isImage(att) && previewSrc) preview = `<img src="${escapeHtml(previewSrc)}" alt="${escapeHtml(att.name || "图片")}">`;
    if (isVideo(att) && previewSrc) preview = `<video src="${escapeHtml(previewSrc)}" muted playsinline preload="metadata"></video><span class="attachment-play-dot">▶</span>`;
    if (isAudio(att)) preview = `<div class="file-icon audio-icon">AUD</div>`;
    return `
      <div class="attachment">
        <button class="attachment-preview-button" type="button" data-open-attachment="${escapeHtml(openSrc || previewSrc || "")}" data-attachment-name="${escapeHtml(att.name || "附件")}" data-attachment-type="${escapeHtml(att.type || "")}" ${(openSrc || previewSrc) ? "" : "disabled"}>${preview}</button>
        <div><strong>${escapeHtml(att.name || "附件")}</strong><small>${escapeHtml(att.type || "文件")} · ${formatBytes(att.size)} · 已添加</small></div>
        <button type="button" data-remove-attachment="${escapeHtml(att.id)}">×</button>
      </div>
    `;
  }).join("");
}

function hydratePlayableMedia() {
  document.querySelectorAll("[data-playable-attachment]").forEach(async media => {
    const src = media.dataset.playableAttachment;
    if (!src || media.dataset.playableReady === "1") return;
    try {
      media.dataset.playableReady = "1";
      media.src = await playableAttachmentUrl(src);
      media.load();
    } catch (error) {
      media.dataset.playableReady = "0";
      media.insertAdjacentHTML("afterend", `<button class="note-attachment-row openable" type="button" data-open-attachment="${escapeHtml(src)}">打开${media.tagName === "VIDEO" ? "视频" : "音频"}：${escapeHtml(media.dataset.attachmentName || "附件")}</button>`);
    }
  });
}

async function fileToAttachment(file, prefix = "file") {
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  return {
    id: uniqueId(prefix),
    name: file.name || `${prefix}-${Date.now()}`,
    type: file.type || "application/octet-stream",
    size: file.size || 0,
    data,
    createdAt: nowMs(),
  };
}

async function uploadFileToComputer(file, prefix = "file", onProgress = null) {
  const base = normalizedBase();
  if (!base) return null;
  // File size checks with user-friendly messages
  const maxBytes = 1024 * 1024 * 1024; // 1GB
  if (file.size > maxBytes) {
    throw new Error(`\u6587\u4ef6\u8fc7\u5927\uff08${formatBytes(file.size)}\uff09\uff0c\u8d85\u8fc7 1GB \u4e0a\u9650`);
  }
  // Audio files: server often has lower limit
  if (prefix === "audio" && file.size > 500 * 1024 * 1024) {
    throw new Error(`\u97f3\u9891\u6587\u4ef6\u8fc7\u5927\uff08${formatBytes(file.size)}\uff09\uff0c\u8bf7\u5f55\u5236\u66f4\u77ed\u7684\u58f0\u97f3`);
  }
  // Video files: check if format is supported
  if (prefix === "video") {
    if (file.size > 2 * 1024 * 1024 * 1024) {
      throw new Error(`\u89c6\u9891\u6587\u4ef6\u8fc7\u5927\uff08${formatBytes(file.size)}\uff09\uff0c\u8d85\u8fc7 2GB \u4e0a\u9650`);
    }
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${base}/api/upload`);
    xhr.setRequestHeader("Authorization", authHeader());
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.setRequestHeader("X-File-Name", encodeURIComponent(file.name || `${prefix}-${Date.now()}`));
    xhr.setRequestHeader("X-File-Type", file.type || "application/octet-stream");
    xhr.setRequestHeader("X-File-Kind", prefix);
    xhr.upload.onprogress = event => {
      if (!event.lengthComputable) {
        onProgress?.(0);
        return;
      }
      onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new Error("\u4e0a\u4f20\u5931\u8d25\uff1a\u8bf7\u786e\u8ba4\u624b\u673a\u548c\u7535\u8111\u5728\u540c\u4e00 Wi-Fi \u4e0b\uff0c\u7535\u8111\u7aef\u670d\u52a1\u6b63\u5728\u8fd0\u884c\uff0c\u9632\u706b\u5899\u5df2\u5141\u8bb8 8765 \u7aef\u53e3\u3002"));
    xhr.onabort = () => reject(new Error("\u4e0a\u4f20\u5df2\u53d6\u6d88"));
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        let message = xhr.responseText || `HTTP ${xhr.status}`;
        try {
          const payload = JSON.parse(xhr.responseText || "{}");
          message = payload.error || payload.message || message;
        } catch {}
        // Add helpful hint for common errors
        if (xhr.status === 401) message = "\u8ba4\u8bc1\u5931\u8d25\uff1a\u8bf7\u68c0\u67e5\u8d26\u53f7\u5bc6\u7801\u662f\u5426\u6b63\u786e";
        else if (xhr.status === 413) message = `\u6587\u4ef6\u8fc7\u5927\uff08${formatBytes(file.size)}\uff09\uff0c\u670d\u52a1\u5668\u62d2\u7edd\u4e0a\u4f20`;
        else if (xhr.status === 500) message = `\u670d\u52a1\u5668\u5185\u90e8\u9519\u8bef\uff0c\u8bf7\u68c0\u67e5\u7535\u8111\u7aef\u65e5\u5fd7`;
        reject(new Error(message));
        return;
      }
      try {
        const data = JSON.parse(xhr.responseText || "{}");
        if (!data.attachment) throw new Error("\u670d\u52a1\u5668\u672a\u8fd4\u56de\u9644\u4ef6\u4fe1\u606f");
        resolve(data.attachment);
      } catch (error) {
        reject(error);
      }
    };
    xhr.send(file);
  });
}

async function makeUploadPreview(file) {
  if (!file) return {};
  const type = String(file.type || "");
  if (type.startsWith("image/")) {
    try {
      return { editorPreviewUrl: URL.createObjectURL(file) };
    } catch {
      return {};
    }
  }
  if (type.startsWith("video/") || type.startsWith("audio/")) {
    try { return { editorPreviewUrl: URL.createObjectURL(file) }; } catch { return {}; }
  }
  return {};
}

async function addFiles(files, prefix = "file") {
  const list = Array.from(files || []);
  if (!list.length) return;
  const additions = [];
  try {
    setWorking(`\u6b63\u5728\u6dfb\u52a0 ${list.length} \u4e2a\u9644\u4ef6...`);
    for (const file of list) {
      if (normalizedBase()) {
        try {
          setWorking(`\u6b63\u5728\u4e0a\u4f20\u5230\u7535\u8111\uff1a${file.name || "\u9644\u4ef6"}\uff080%\uff09`);
          const uploaded = await uploadFileToComputer(file, prefix, pct => {
            setWorking(`\u6b63\u5728\u4e0a\u4f20\u5230\u7535\u8111\uff1a${file.name || "\u9644\u4ef6"}\uff08${pct || 0}%\uff09`);
          });
          Object.assign(uploaded, await makeUploadPreview(file));
          additions.push(uploaded);
          continue;
        } catch (error) {
          setStatus(`\u7535\u8111\u4e0a\u4f20\u5931\u8d25\uff0c\u5df2\u5c1d\u8bd5\u4fdd\u5b58\u5230\u624b\u673a\uff1a${error.message || "\u672a\u77e5\u9519\u8bef"}`, false);
        }
      }
      if (file.size > 30 * 1024 * 1024) {
        throw new Error("\u672a\u8fde\u63a5\u7535\u8111\u65f6\uff0c\u624b\u673a\u672c\u5730\u4e34\u65f6\u7f13\u5b58\u6700\u591a\u4fdd\u5b58 30MB\uff1b\u8bf7\u5148\u8fde\u63a5\u7535\u8111\u518d\u4e0a\u4f20\u5927\u6587\u4ef6\u3002");
      }
      additions.push(await fileToAttachment(file, prefix));
    }
    state.attachments = state.attachments.concat(additions.filter(Boolean)).slice(0, 12);
    renderAttachments();
    setStatus(normalizedBase() ? "附件已上传电脑；保存记录后会自动同步到电脑" : "附件已保存到手机本地；连接电脑后保存会自动同步", Boolean(normalizedBase()));
    toast(`\u5df2\u6dfb\u52a0 ${additions.length} \u4e2a\u9644\u4ef6`);
  } catch (err) {
    setStatus("\u9644\u4ef6\u6dfb\u52a0\u5931\u8d25", Boolean(normalizedBase()));
    toast(err.message || "\u9644\u4ef6\u6dfb\u52a0\u5931\u8d25");
  }
}
async function toggleRecording() {
  if (state.mediaRecorder && state.mediaRecorder.state === "recording") {
    state.mediaRecorder.stop();
    els.recordBtn.querySelector("small").textContent = "正在保存录音";
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    toast("将使用手机系统录音/音频选择");
    ensureAudioCaptureInput().click();
    return;
  }
  try {
    setWorking("正在请求麦克风权限...");
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.recordingChunks = [];
    state.recordingStartedAt = performance.now();
    const recorder = new MediaRecorder(stream);
    state.mediaRecorder = recorder;
    recorder.ondataavailable = event => {
      if (event.data?.size) state.recordingChunks.push(event.data);
    };
    recorder.onstop = async () => {
      stream.getTracks().forEach(track => track.stop());
      setWorking("正在保存录音...");
      const blob = new Blob(state.recordingChunks, { type: recorder.mimeType || "audio/webm" });
      const file = new File([blob], `录音-${new Date().toISOString().replace(/[:.]/g, "-")}.webm`, { type: blob.type });
      const durationMs = Math.max(1000, Math.round((performance.now() - Number(state.recordingStartedAt || performance.now()))));
      if (normalizedBase()) {
        try {
          const uploaded = await uploadFileToComputer(file, "audio");
          uploaded.durationMs = durationMs;
          uploaded.duration = Math.round(durationMs / 1000);
          state.attachments.push(uploaded);
        } catch {
          setStatus("录音上传电脑失败，已临时保存在手机本地", false);
          const local = await fileToAttachment(file, "audio");
          local.durationMs = durationMs;
          local.duration = Math.round(durationMs / 1000);
          state.attachments.push(local);
        }
      } else {
        const local = await fileToAttachment(file, "audio");
        local.durationMs = durationMs;
        local.duration = Math.round(durationMs / 1000);
        state.attachments.push(local);
      }
      renderAttachments();
      els.recordBtn.querySelector("small").textContent = "点击开始录音";
      setStatus("录音已添加，保存后会自动同步电脑", Boolean(normalizedBase()));
      toast("录音已加入附件");
    };
    recorder.start();
    setStatus("录音中，点击录音按钮停止", Boolean(normalizedBase()));
    els.recordBtn.querySelector("small").textContent = "录音中，点击停止";
  } catch (err) {
    els.recordBtn.querySelector("small").textContent = "点击开始录音";
    setStatus("网页录音不可用，已切换为系统录音/音频选择", Boolean(normalizedBase()));
    toast("请使用系统录音或选择已有音频");
    ensureAudioCaptureInput().click();
  }
}

function initDrawing() {
  const canvas = els.drawCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  state.drawTool = "pen";
  state.drawStrokes = [];
  state.drawCurrent = null;
  state.drawSelectedStroke = null;
  state.drawDraggingStroke = null;
  state.drawDragOffset = null;
  state.drawing = false;

  function drawPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const touch = event.touches?.[0] || event;
    return {
      x: (touch.clientX - rect.left) * (canvas.width / rect.width),
      y: (touch.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  function activeColor(tool = state.drawTool) {
    const color = els.drawColor?.value || "#173026";
    return color;
  }
  function drawOpacityValue(tool = state.drawTool) {
    if (tool === "highlight") return Math.max(0.1, Math.min(1, Number(els.drawOpacity?.value || 42) / 100));
    return 1;
  }
  function drawArrow(ctx, from, to, size) {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const len = Math.max(12, size * 3.4);
    ctx.beginPath();
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - len * Math.cos(angle - Math.PI / 6), to.y - len * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - len * Math.cos(angle + Math.PI / 6), to.y - len * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
  }
  function drawOne(stroke) {
    if (!stroke) return;
    const pts = stroke.points || [];
    if (!pts.length) return;
    const tool = stroke.tool || "pen";
    const size = Number(stroke.size || 6);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = stroke.color || "#173026";
    ctx.fillStyle = stroke.color || "#173026";
    ctx.lineWidth = tool === "highlight" ? size * 3 : size;
    if (tool === "highlight") ctx.globalAlpha = Number(stroke.opacity || drawOpacityValue(tool));
    if (tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = size * 3;
    }
    if (tool === "text") {
      const p = pts[0];
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.font = `bold ${Math.max(18, size * 4)}px sans-serif`;
      ctx.fillText(stroke.text || "文字", p.x, p.y);
      ctx.restore();
      return;
    }
    if ((tool === "rect" || tool === "arrow") && pts.length >= 2) {
      const a = pts[0];
      const b = pts[pts.length - 1];
      if (tool === "rect") ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      else {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        drawArrow(ctx, a, b, size);
      }
      ctx.restore();
      return;
    }
    if (pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      pts.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      ctx.stroke();
    }
    ctx.restore();
  }
  function redrawDrawing() {
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    (state.drawStrokes || []).forEach(drawOne);
    drawOne(state.drawCurrent);
  }
  window.__syncnotesRedrawDrawing = redrawDrawing;
  window.__syncnotesSetDrawTool = tool => {
    state.drawTool = tool || "pen";
    document.querySelectorAll("[data-draw-tool]").forEach(btn => btn.classList.toggle("active", btn.dataset.drawTool === state.drawTool));
  };


  function drawTextHit(stroke, p) {
    if (!stroke || stroke.tool !== "text" || !stroke.points?.[0]) return false;
    const a = stroke.points[0];
    const fontSize = Math.max(18, Number(stroke.size || 6) * 4);
    const text = stroke.text || "文字";
    const width = Math.max(40, text.length * fontSize * .7);
    return p.x >= a.x - 8 && p.x <= a.x + width + 8 && p.y >= a.y - fontSize - 10 && p.y <= a.y + 12;
  }
  function findDrawTextAt(p) {
    for (let i = (state.drawStrokes || []).length - 1; i >= 0; i -= 1) {
      const s = state.drawStrokes[i];
      if (drawTextHit(s, p)) return s;
    }
    return null;
  }

  const start = event => {
    event.preventDefault();
    const tool = state.drawTool || "pen";
    const p = drawPoint(event);
    if (tool === "select") {
      const hit = findDrawTextAt(p);
      state.drawSelectedStroke = hit;
      if (hit) {
        state.drawDraggingStroke = hit;
        state.drawDragOffset = { x: p.x - hit.points[0].x, y: p.y - hit.points[0].y };
      }
      redrawDrawing();
      return;
    }
    if (tool === "text") {
      const text = prompt("请输入手绘文字", "");
      if (text) {
        state.drawStrokes.push({ tool: "text", text, color: activeColor(tool), opacity: drawOpacityValue(tool), size: Number(els.drawSize?.value || 6), points: [p] });
        redrawDrawing();
      }
      return;
    }
    state.drawing = true;
    state.drawCurrent = { tool, color: activeColor(tool), opacity: drawOpacityValue(tool), size: Number(els.drawSize?.value || 6), points: [p] };
  };
  const move = event => {
    const p = drawPoint(event);
    if (state.drawDraggingStroke && state.drawDragOffset) {
      event.preventDefault();
      state.drawDraggingStroke.points[0] = { x: p.x - state.drawDragOffset.x, y: p.y - state.drawDragOffset.y };
      redrawDrawing();
      return;
    }
    if (!state.drawing || !state.drawCurrent) return;
    event.preventDefault();
    if (["rect", "arrow"].includes(state.drawCurrent.tool)) state.drawCurrent.points = [state.drawCurrent.points[0], p];
    else state.drawCurrent.points.push(p);
    redrawDrawing();
  };
  const end = () => {
    if (state.drawDraggingStroke) {
      state.drawDraggingStroke = null;
      state.drawDragOffset = null;
      redrawDrawing();
      return;
    }
    if (state.drawCurrent) state.drawStrokes.push(state.drawCurrent);
    state.drawCurrent = null;
    state.drawing = false;
    redrawDrawing();
  };

  canvas.addEventListener("pointerdown", start);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointerleave", end);
  canvas.addEventListener("touchstart", start, { passive: false });
  canvas.addEventListener("touchmove", move, { passive: false });
  canvas.addEventListener("touchend", end);

  document.querySelectorAll("[data-draw-tool]").forEach(btn => btn.addEventListener("click", () => window.__syncnotesSetDrawTool(btn.dataset.drawTool)));
  document.getElementById("drawUndoBtn")?.addEventListener("click", () => { state.drawStrokes.pop(); redrawDrawing(); });
  els.drawColor?.addEventListener("input", redrawDrawing);
  els.drawSize?.addEventListener("input", redrawDrawing);
  els.drawOpacity?.addEventListener("input", redrawDrawing);
  redrawDrawing();
}

function clearDrawing() {
  state.drawStrokes = [];
  state.drawCurrent = null;
  const canvas = els.drawCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

async function saveDrawing() {
  if (typeof window.__syncnotesRedrawDrawing === "function") window.__syncnotesRedrawDrawing();
  const blob = await new Promise(resolve => els.drawCanvas.toBlob(resolve, "image/png"));
  const file = new File([blob], `drawing-${new Date().toISOString().replace(/[:.]/g, "-")}.png`, { type: "image/png" });
  try {
    if (normalizedBase()) {
      setWorking("\u6b63\u5728\u4e0a\u4f20\u624b\u7ed8\u5230\u7535\u8111...");
      const uploaded = await uploadFileToComputer(file, "drawing", pct => setWorking(`\u6b63\u5728\u4e0a\u4f20\u624b\u7ed8\u5230\u7535\u8111\uff08${pct || 0}%\uff09`));
      state.attachments.push(uploaded);
      setStatus("\u624b\u7ed8\u5df2\u4e0a\u4f20\u7535\u8111\uff0c\u4fdd\u5b58\u540e\u4f1a\u8fdb\u5165\u540c\u6b65\u8bb0\u5f55", true);
    } else {
      state.attachments.push(await fileToAttachment(file, "drawing"));
      setStatus("\u624b\u7ed8\u5df2\u4fdd\u5b58\u5230\u624b\u673a\u672c\u5730\uff0c\u8fde\u63a5\u7535\u8111\u540e\u4f1a\u540c\u6b65", false);
    }
    renderAttachments();
    toast("\u624b\u7ed8\u5df2\u52a0\u5165\u9644\u4ef6");
  } catch (error) {
    toast(error.message || "\u624b\u7ed8\u4fdd\u5b58\u5931\u8d25");
  }
}
async function requestJson(url, options = {}) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(30000),
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: authHeader(),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function discover() {
  setStatus("\u6b63\u5728\u67e5\u627e\u7535\u8111...", false);
  const current = normalizedBase();
  const candidates = await candidateBases(current);
  const isLanUrl = item => /^http:\/\/(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(String(item || ""));
  for (const base of candidates) {
    try {
      const info = await fetch(`${base}/api/discovery?t=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(5000) }).then(r => r.json());
      const urls = [info.primaryUrl, ...(info.urls || [])].filter(Boolean);
      const url = urls.find(isLanUrl) || base;
      els.serverUrl.value = cleanWebUrl(url).replace(/\/+$/, "");
      saveConfig({ lastGoodUrl: els.serverUrl.value });
      setStatus(`\u627e\u5230\u7535\u8111\uff1a${els.serverUrl.value}`, false);
      toast("\u5df2\u627e\u5230\u7535\u8111\u5730\u5740");
      return els.serverUrl.value;
    } catch {
      // try next
    }
  }
  setStatus("\u6ca1\u6709\u81ea\u52a8\u627e\u5230\u7535\u8111\uff0c\u8bf7\u786e\u8ba4\u540c\u4e00 Wi-Fi\uff0c\u6216\u624b\u52a8\u586b\u5199\u7535\u8111\u7aef IP\u3002", false);
  return "";
}
async function candidateBases(current = "") {
  const set = new Set();
  const add = value => {
    const normalized = cleanWebUrl(value || "").replace(/\/+$/, "");
    if (normalized && !/^capacitor:\/\//i.test(normalized) && !/^file:\/\//i.test(normalized)) set.add(normalized);
  };
  add(current);
  const cfg = loadConfig();
  add(cfg.lastGoodUrl);
  add(cfg.serverUrl);
  if (/^https?:\/\//i.test(location.origin || "")) add(location.origin);



  return Array.from(set);
}

async function syncNow() {
  let base = normalizedBase();
  if (!base) base = await discover();
  if (!base) return;
  saveConfig({ lastGoodUrl: base });
  try {
    setWorking("\u6b63\u5728\u540c\u6b65\u7535\u8111...");
    const store = loadStore();
    const pull = await requestJson(`${base}/api/sync/pull?since=0`);
    store.entries = mergeByNewest(store.entries, pull.entries || [], false);
    store.drafts = mergeByNewest(store.drafts, pull.drafts || [], true);
    await requestJson(`${base}/api/sync/push`, {
      method: "POST",
      body: JSON.stringify({
        deviceId: deviceId(),
        entries: store.entries,
        drafts: store.drafts,
        tombstones: store.tombstones || [],
      }),
    });
    const after = await requestJson(`${base}/api/sync/pull?since=0`);
    store.entries = mergeByNewest(store.entries, after.entries || [], false);
    store.drafts = mergeByNewest(store.drafts, after.drafts || [], true);
    store.pendingIds = [];
    store.tombstones = [];
    store.syncedAt = nowMs();
    store.lastError = "";
    saveStore(store);
    setStatus("\u5df2\u8fde\u63a5\u7535\u8111\u5e76\u540c\u6b65\u5b8c\u6210", true);
    render();
    await hydrateRemoteAttachmentPreviews(loadStore().entries);
    toast("\u540c\u6b65\u5b8c\u6210");
  } catch (err) {
    const store = loadStore();
    store.lastError = err.message || "sync_failed";
    saveStore(store);
    setStatus("\u540c\u6b65\u5931\u8d25\uff1a\u8bf7\u786e\u8ba4\u7535\u8111\u7aef\u8fd0\u884c\u3001\u540c\u4e00 Wi-Fi\u3001\u8d26\u53f7\u5bc6\u7801\u6b63\u786e\u3002", false);
    renderStats();
  }
}
async function openFullNotebook() {
  let base = normalizedBase();
  if (!base) base = await discover();
  if (!base) {
    setStatus("\u8bf7\u5148\u914d\u7f6e\u7535\u8111\u7aef\u5730\u5740\u518d\u6253\u5f00\u5b8c\u6574\u7b14\u8bb0\u672c", false);
    toast("\u8bf7\u5148\u8f93\u5165\u6216\u53d1\u73b0\u7535\u8111\u7aef\u5730\u5740");
    return;
  }
  saveConfig({ lastGoodUrl: base });
  try {
    await requestJson(`${base}/api/sync/state`);
    setStatus("\u7535\u8111\u5df2\u8fde\u63a5\uff0c\u6b63\u5728\u6253\u5f00\u5b8c\u6574\u8bb0\u4e8b\u672c", true);
  } catch {
    setStatus("\u5c06\u6253\u5f00\u7f51\u9875\u7248\uff1b\u5982\u63d0\u793a\u767b\u5f55\uff0c\u8bf7\u8f93\u5165\u8d26\u53f7\u5bc6\u7801\u3002", false);
  }
  openCleanUrl(base);
}
async function copyCleanUrl() {
  let base = normalizedBase();
  if (!base) base = await discover();
  if (!base) return;
  const url = cleanWebUrl(base);
  await navigator.clipboard?.writeText(url).catch(() => {});
  toast(`\u7f51\u5740\uff1a${url}`);
  alert(`\u624b\u673a\u548c\u7535\u8111\u8fde\u63a5\u540c\u4e00 Wi-Fi \u540e\u6253\u5f00\uff1a\n${url}`);
}
async function aiTitle() {
  const base = normalizedBase();
  if (!base) {
    // Offline: use local fallback immediately
    const localTitle = deriveLocalTitle();
    if (localTitle && !els.titleInput.value) els.titleInput.value = localTitle;
    toast("未连接电脑，已使用本地内容取题");
    return;
  }
  try {
    setWorking("正在 AI 取题...");
    const result = await requestJson(`${base}/api/ai-topic`, {
      method: "POST",
      body: JSON.stringify({
        title: els.titleInput.value,
        content: els.contentInput.value,
        type: state.type,
        attachments: state.attachments.map(att => { const { editorPreviewUrl, ...rest } = att; return rest; }),
      }),
    });
    const title = result.title || result.topic || "";
    const summary = result.description || result.summary || "";
    if (title) els.titleInput.value = title;
    if (!els.contentInput.value.trim() && summary) els.contentInput.value = summary;
    setStatus("AI 取题完成，已连接电脑", true);
    toast(title ? "AI 取题完成" : "AI 未返回标题，已保留原内容");
  } catch (error) {
    // Fallback to local title generation
    const localTitle = deriveLocalTitle();
    if (localTitle && !els.titleInput.value) {
      els.titleInput.value = localTitle;
      toast(`AI 取题失败，已自动使用本地取题`);
    } else {
      toast(`AI 取题失败：${error.message || "未知错误"}`);
    }
    setStatus("AI 取题失败，请检查电脑端 AI 配置", false);
  } finally {
    setWorking("");
  }
}

async function aiSummary() {
  const local = deriveLocalSummary();
  const base = normalizedBase();
  if (!base) {
    if (local) els.contentInput.value = local;
    toast(local ? "未连接电脑，已使用本地总结" : "没有可总结的内容");
    return;
  }
  try {
    setWorking("正在 AI 总结...");
    const result = await requestJson(`${base}/api/ai-topic`, {
      method: "POST",
      body: JSON.stringify({
        title: els.titleInput.value,
        content: els.contentInput.value,
        type: state.type,
        attachments: state.attachments.map(att => { const { editorPreviewUrl, ...rest } = att; return rest; }),
      }),
    });
    const summary = result.summary || result.description || "";
    if (summary) {
      els.contentInput.value = summary;
      setStatus("AI 总结完成，已连接电脑", true);
      toast("AI 总结完成");
      return;
    }
    if (local) {
      els.contentInput.value = local;
      toast("AI 未返回总结，已使用本地总结");
    } else {
      toast("AI 未返回总结");
    }
  } catch (error) {
    if (local) {
      els.contentInput.value = local;
      toast("AI 总结失败，已使用本地总结");
    } else {
      toast(`AI 总结失败：${error.message || "未知错误"}`);
    }
    setStatus("AI 总结失败，请检查电脑端 AI 配置", false);
  } finally {
    setWorking("");
  }
}

function deriveLocalSummary() {
  const text = els.contentInput.value.trim().replace(/\s+/g, " ");
  if (text) return text.length > 180 ? `${text.slice(0, 180)}...` : text;
  if (state.attachments.length) {
    return `这条记录包含 ${state.attachments.length} 个附件：${state.attachments.map(att => att.name || "附件").join("、")}`;
  }
  return "";
}
function deriveLocalTitle() {
  const content = els.contentInput.value.trim().split(/\n/).find(Boolean);
  if (content) return content.slice(0, 24);
  const first = state.attachments[0];
  if (first?.name) return first.name.replace(/\.[^.]+$/, "").slice(0, 24);
  return `${typeText(state.type)} ${today()}`;
}

// ===== 远程附件预览 =====

async function hydrateRemoteAttachmentPreviews(items) {
  const base = normalizedBase();
  if (!base) return;
  const store = loadStore();
  let changed = false;
  for (const item of items) {
      const target = store.entries.find(entry => entry.id === item.id);
      if (!target?.attachments?.length) continue;
      for (const att of target.attachments) {
        if (att.data || att.previewDataUrl || !isImage(att)) continue;
      const src = attachmentSrc(att, item.id);
      if (!src || !src.startsWith(base)) continue;
      try {
        const blob = await fetch(src, { headers: { Authorization: authHeader() } }).then(r => r.ok ? r.blob() : null);
        if (!blob) continue;
        const key = `${item.id}:${att.id || att.name || src}:preview`;
        if (!objectUrlCache.has(key)) objectUrlCache.set(key, URL.createObjectURL(blob));
        att.editorPreviewUrl = objectUrlCache.get(key);
        changed = true;
      } catch {
        // keep file card
      }
    }
  }
  if (changed) {
    render();
  }
}

function clearLocal() {
  if (!confirm("确定清空手机本地缓存吗？电脑端数据不会被删除。")) return;
  saveStore(blankStore());
  resetEditor();
  render();
  toast("已清空本机缓存");
}

function bindAndroidBackButton() {
  const goBack = () => {
    if (document.querySelector(".attachment-viewer")) {
      closeAttachmentViewer();
      return;
    }
    if (state.editingId || !els.pages.records.classList.contains("active")) {
      showPage("records");
      return;
    }
    showPage("sync");
  };
  document.addEventListener("backbutton", event => {
    event.preventDefault();
    goBack();
  });
  window.addEventListener("popstate", goBack);
}

function bindEvents() {
  els.navButtons.forEach(btn => btn.addEventListener("click", () => showPage(btn.dataset.page)));
  els.tabs.forEach(tab => tab.addEventListener("click", () => selectFilter(tab.dataset.filter)));
  els.typeButtons.forEach(btn => btn.addEventListener("click", () => selectType(btn.dataset.type)));
  els.newBtn.addEventListener("click", resetEditor);
  els.saveLocalBtn.addEventListener("click", () => saveCurrent(false));
  els.saveDraftBtn.addEventListener("click", () => saveCurrent(true));
  els.deleteBtn.addEventListener("click", deleteCurrent);
  els.discoverBtn.addEventListener("click", discover);
  els.syncBtn.addEventListener("click", syncNow);
  els.openFullBtn.addEventListener("click", openFullNotebook);
  els.copyUrlBtn.addEventListener("click", copyCleanUrl);
  els.clearBtn.addEventListener("click", clearLocal);
  els.aiTitleBtn.addEventListener("click", aiTitle);
  els.aiSummaryBtn?.addEventListener("click", aiSummary);

  els.searchInput.addEventListener("input", () => {
    state.search = els.searchInput.value || "";
    render();
  });

  els.pickMediaBtn.addEventListener("click", () => els.mediaInput.click());
  els.pickFileBtn.addEventListener("click", () => els.fileInput.click());
  els.cameraBtn.addEventListener("click", () => {
    els.cameraInput.capture = "environment";
    els.cameraInput.click();
  });
  els.mediaInput.addEventListener("change", event => addFiles(event.target.files, "media"));
  els.cameraInput.addEventListener("change", event => {
    addFiles(event.target.files, "camera");
    event.target.value = "";
  });
  els.fileInput.addEventListener("change", event => addFiles(event.target.files, "file"));
  els.recordBtn.addEventListener("click", toggleRecording);
  els.drawBtn.addEventListener("click", () => els.drawPanel.classList.toggle("hidden"));
  els.clearDrawBtn.addEventListener("click", clearDrawing);
  els.saveDrawBtn.addEventListener("click", saveDrawing);
  els.clearAttachmentsBtn.addEventListener("click", () => {
    state.attachments = [];
    renderAttachments();
  });

  els.attachmentList.addEventListener("click", event => {
    const open = event.target.closest("[data-open-attachment]");
    if (open && open.dataset.openAttachment) {
      event.preventDefault();
      openAttachmentUrl(open.dataset.openAttachment, {
        name: open.dataset.attachmentName || "",
        type: open.dataset.attachmentType || "",
      });
      return;
    }
    const btn = event.target.closest("[data-remove-attachment]");
    if (!btn) return;
    state.attachments = state.attachments.filter(att => att.id !== btn.dataset.removeAttachment);
    renderAttachments();
  });

  els.list.addEventListener("click", event => {
    const link = event.target.closest("[data-open-link]");
    if (link) {
      event.preventDefault();
      openAppLink(link.dataset.openLink);
      return;
    }
    const open = event.target.closest("[data-open-attachment]");
    if (open && open.dataset.openAttachment) {
      event.preventDefault();
      openAttachmentUrl(open.dataset.openAttachment, {
        name: open.dataset.attachmentName || "",
        type: open.dataset.attachmentType || "",
      });
      return;
    }
    const edit = event.target.closest("[data-edit]");
    const remove = event.target.closest("[data-remove]");
    if (edit) {
      editItem(edit.dataset.edit, edit.dataset.draft === "1");
      return;
    }
    if (remove) {
      if (!confirm("确定删除这条记录吗？")) return;
      const store = loadStore();
      markDeleted(store, remove.dataset.remove, remove.dataset.draft === "1");
      saveStore(store);
      render();
      toast("已删除");
      autoSyncAfterLocalChange();
    }
  });
  bindAndroidBackButton();
}

function restore() {
  const cfg = loadConfig();
  els.serverUrl.value = cfg.serverUrl || cfg.lastGoodUrl || "";
  els.username.value = cfg.username || "chen";
  els.password.value = cfg.password || "";
  els.dateInput.value = today();
  bindEvents();
  initDrawing();
  resetEditor();
  render();
  updateStorageInfo();

  // 直接绑定导入导出事件，不依赖 els 对象
  document.getElementById("importBtn")?.addEventListener("click", () => {
    document.getElementById("importInput")?.click();
  });
  document.getElementById("importInput")?.addEventListener("change", handleImport);
  document.getElementById("exportBtn")?.addEventListener("click", handleExport);

  if (els.serverUrl.value && els.username.value && els.password.value) {
    syncNow();
  } else {
    setStatus("手机可离线记录；填写电脑地址后同步。", false);
  }
}

// ===== 存储管理 =====
function updateStorageInfo() {
  if (!els.storageText || !els.storageBar) return;

  try {
    let totalSize = 0;
    // 计算 localStorage 大小
    for (let key in localStorage) {
      if (localStorage.hasOwnProperty(key)) {
        totalSize += localStorage[key].length * 2; // UTF-16 每个字符2字节
      }
    }

    // 估算 localStorage 限制为 5MB
    const maxSize = 5 * 1024 * 1024;
    const percent = Math.min(100, Math.round((totalSize / maxSize) * 100));

    if (els.storageBar) {
      els.storageBar.style.width = percent + "%";
      // 根据使用量改变颜色
      if (percent > 80) {
        els.storageBar.style.backgroundColor = "#a64236"; // 红色警告
      } else if (percent > 60) {
        els.storageBar.style.backgroundColor = "#806226"; // 黄色
      } else {
        els.storageBar.style.backgroundColor = "#2f6f5e"; // 绿色正常
      }
    }

    const store = loadStore();
    const entryCount = store.entries?.length || 0;
    const draftCount = store.drafts?.length || 0;

    if (els.storageText) {
      els.storageText.textContent = `已用 ${formatBytes(totalSize)} / ${formatBytes(maxSize)} (${percent}%) · ${entryCount} 条记录 · ${draftCount} 篇草稿`;
    }
  } catch (e) {
    if (els.storageText) {
      els.storageText.textContent = "无法计算存储空间";
    }
  }
}

// ===== 导入导出 =====
async function handleImport(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const data = JSON.parse(text);

    if (!confirm(`确定要导入数据吗？将合并 ${data.entries?.length || 0} 条记录和 ${data.drafts?.length || 0} 篇草稿。`)) {
      return;
    }

    const store = loadStore();

    // 合并记录
    if (Array.isArray(data.entries)) {
      const existingIds = new Set(store.entries.map(e => e.id));
      const newEntries = data.entries.filter(e => !existingIds.has(e.id));
      store.entries = [...store.entries, ...newEntries].sort(sortNewest);
    }

    // 合并草稿
    if (Array.isArray(data.drafts)) {
      const existingIds = new Set(store.drafts.map(d => d.id));
      const newDrafts = data.drafts.filter(d => !existingIds.has(d.id));
      store.drafts = [...store.drafts, ...newDrafts].sort(sortNewest);
    }

    markPending(store, "import");
    saveStore(store);
    render();
    updateStorageInfo();

    toast(`导入完成：${data.entries?.length || 0} 条记录，${data.drafts?.length || 0} 篇草稿`);
    setStatus("数据导入完成", true);
  } catch (error) {
    toast("导入失败：" + (error.message || "文件格式错误"));
    setStatus("导入失败", false);
  }

  event.target.value = "";
}

function handleExport() {
  try {
    const store = loadStore();
    const exportData = {
      entries: store.entries || [],
      drafts: store.drafts || [],
      exportedAt: new Date().toISOString(),
      deviceId: deviceId(),
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `记事本导出-${today()}.json`;
    a.click();
    URL.revokeObjectURL(url);

    toast("数据已导出");
    setStatus("数据导出完成", true);
  } catch (error) {
    toast("导出失败：" + (error.message || "未知错误"));
    setStatus("导出失败", false);
  }
}

// 调用一次更新存储显示
updateStorageInfo();

/* ===== Mobile final patch: cover background, media viewers, weather, date, batch, theme ===== */
(function mobileFinalPatch() {
  if (window.__syncnotesMobileFinalPatchLoaded) return;
  window.__syncnotesMobileFinalPatchLoaded = true;

  const transparentPixel = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
  const themeKey = "chen-dushan-mobile-theme-v1";
  const weatherKey = "chen-dushan-mobile-weather-v1";

  Object.assign(els, {
    storageBreakdown: document.getElementById("storageBreakdown"),
    calendarOpenBtn: document.getElementById("calendarOpenBtn"),
    clearDateFilterBtn: document.getElementById("clearDateFilterBtn"),
    activeDateFilter: document.getElementById("activeDateFilter"),
    calendarPopover: document.getElementById("calendarPopover"),
    closeCalendarBtn: document.getElementById("closeCalendarBtn"),
    calendarDateInput: document.getElementById("calendarDateInput"),
    applyDateFilterBtn: document.getElementById("applyDateFilterBtn"),
    jumpTodayBtn: document.getElementById("jumpTodayBtn"),
    clearCalendarDateBtn: document.getElementById("clearCalendarDateBtn"),
    batchModeBtn: document.getElementById("batchModeBtn"),
    batchToolbar: document.getElementById("batchToolbar"),
    selectAllBtn: document.getElementById("selectAllBtn"),
    favoriteSelectedBtn: document.getElementById("favoriteSelectedBtn"),
    deleteSelectedBtn: document.getElementById("deleteSelectedBtn"),
    exitBatchBtn: document.getElementById("exitBatchBtn"),
    selectedCount: document.getElementById("selectedCount"),
    settingsBtn: document.getElementById("settingsBtn"),
    settingsPopover: document.getElementById("settingsPopover"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    settingsThemeSelect: document.getElementById("settingsThemeSelect"),
    imageLightbox: document.getElementById("imageLightbox"),
    imageMarkupCanvas: document.getElementById("imageMarkupCanvas"),
    imageViewerTitle: document.getElementById("imageViewerTitle"),
    closeImageViewerBtn: document.getElementById("closeImageViewerBtn"),
    imageBrightness: document.getElementById("imageBrightness"),
    imageContrast: document.getElementById("imageContrast"),
    undoMarkupBtn: document.getElementById("undoMarkupBtn"),
    saveMarkupBtn: document.getElementById("saveMarkupBtn"),
    videoLightbox: document.getElementById("videoLightbox"),
    videoPlayer: document.getElementById("videoPlayer"),
    videoViewerTitle: document.getElementById("videoViewerTitle"),
    closeVideoViewerBtn: document.getElementById("closeVideoViewerBtn"),
    audioLightbox: document.getElementById("audioLightbox"),
    audioPlayer: document.getElementById("audioPlayer"),
    audioViewerTitle: document.getElementById("audioViewerTitle"),
    audioMetaText: document.getElementById("audioMetaText"),
    closeAudioViewerBtn: document.getElementById("closeAudioViewerBtn"),
    docLightbox: document.getElementById("docLightbox"),
    docFrame: document.getElementById("docFrame"),
    docFallback: document.getElementById("docFallback"),
    lightboxDoc: document.getElementById("lightboxDoc"),
    closeDocViewerBtn: document.getElementById("closeDocViewerBtn"),
    openDocExternalBtn: document.getElementById("openDocExternalBtn"),
    topWeather: document.getElementById("topWeather"),
    locationText: document.getElementById("locationText"),
    weatherText: document.getElementById("weatherText"),
    refreshWeatherBtn: document.getElementById("refreshWeatherBtn"),
    imagePrevBtn: document.getElementById("imagePrevBtn"),
    imageNextBtn: document.getElementById("imageNextBtn"),
    imageGalleryCounter: document.getElementById("imageGalleryCounter"),
    markupToolBtns: Array.from(document.querySelectorAll("[data-markup-tool]")),
    markupColor: document.getElementById("markupColor"),
    markupSize: document.getElementById("markupSize"),
    clearMarkupBtn: document.getElementById("clearMarkupBtn"),
    pdfCanvasList: document.getElementById("pdfCanvasList"),
    docTextPreview: document.getElementById("docTextPreview"),
  });

  state.dateFilter = "";
  state.selectionMode = false;
  state.selectedIds = new Set();

  function cleanDisplayText(value) {
    let text = String(value ?? "");
    // Hide replacement-character mojibake such as ��� instead of letting it pollute cards.
    text = text.replace(/[��]{1,}/g, "").replace(/���+/g, "");
    return text.replace(/\s{2,}/g, " ").trim();
  }
  const originalEscapeHtmlForV2 = escapeHtml;
  escapeHtml = function escapeHtmlWithoutMojibake(text) {
    return originalEscapeHtmlForV2(cleanDisplayText(text));
  };
  const originalLinkifyTextForV2 = linkifyText;
  linkifyText = function linkifyCleanText(text) {
    return originalLinkifyTextForV2(cleanDisplayText(text));
  };

  const originalNormalizeItem = normalizeItem;
  normalizeItem = function patchedNormalizeItem(item, draft = false) {
    const normalized = originalNormalizeItem(item, draft);
    normalized.favorite = Boolean(item?.favorite);
    normalized.recognizedAt = item?.recognizedAt || item?.capturedAt || "";
    return normalized;
  };

  function entryDateKey(item) {
    if (item?.createdAt) return new Date(Number(item.createdAt)).toISOString().slice(0, 10);
    return String(item?.date || today()).slice(0, 10);
  }

  function dateTitle(date) {
    const d = String(date || today()).slice(0, 10);
    const now = today();
    const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (d === now) return "今天";
    if (d === y) return "昨天";
    return d;
  }

  function attachmentIcon(att) {
    if (isImage(att)) return "IMG";
    if (isVideo(att)) return "VID";
    if (isAudio(att)) return "AUD";
    const name = String(att?.name || att?.file || att?.url || "").toLowerCase();
    if (/\.pdf($|\?)/.test(name) || /pdf/i.test(att?.type || "")) return "PDF";
    if (/\.(docx?|wps)($|\?)/.test(name)) return "DOC";
    if (/\.(xlsx?|csv)($|\?)/.test(name)) return "XLS";
    if (/\.(pptx?)($|\?)/.test(name)) return "PPT";
    return "FILE";
  }

  function firstImageAttachment(item) {
    return (item.attachments || []).find(att => isImage(att) && attachmentSrc(att, item.id));
  }

  function sameAttachment(a, b) {
    if (!a || !b) return false;
    if (a.id && b.id) return a.id === b.id;
    return (a.name || a.file || a.url || a.data) === (b.name || b.file || b.url || b.data);
  }

  function sourceNeedsAuth(src) {
    try { return attachmentNeedsAuth(src); } catch { return false; }
  }

  function coverInfo(att, item) {
    const raw = attachmentSrc(att, item.id);
    if (!raw) return { raw: "", img: "", ready: false, auth: false };
    if (sourceNeedsAuth(raw)) return { raw, img: transparentPixel, ready: false, auth: true };
    return { raw, img: raw, ready: true, auth: false };
  }

  function patchedAttachmentData(att, item, extra = "") {
    const src = attachmentSrc(att, item.id);
    return `data-open-attachment="${escapeHtml(src || "")}" data-entry-id="${escapeHtml(item.id || "")}" data-attachment-id="${escapeHtml(att.id || "")}" data-attachment-name="${escapeHtml(att.name || att.file || "附件")}" data-attachment-type="${escapeHtml(att.type || "")}" ${extra}`;
  }

  function imageAttachments(item) {
    return (item.attachments || []).filter(att => isImage(att) && attachmentSrc(att, item.id));
  }

  function renderNoteAttachmentsPatched(item) {
    const images = imageAttachments(item);
    const rows = [];
    // 图片已经作为卡片背景呈现，不再在卡片中间叠加“查看图片”大方框。
    // 图片总数通过底部操作按钮/附件数量展示，点击底部“查看图片”进入图库。
    if (images.length) {}
    const atts = (item.attachments || []).filter(att => !isImage(att)).slice(0, 6);
    for (const att of atts) {
      const src = attachmentSrc(att, item.id);
      const name = escapeHtml(att.name || att.file || "附件");
      const data = patchedAttachmentData(att, item);
      if (isVideo(att) && src) {
        rows.push(`<button class="video-card" type="button" ${data} aria-label="打开视频"><video src="${escapeHtml(src)}" data-playable-attachment="${escapeHtml(src)}" data-attachment-name="${name}" preload="metadata" muted playsinline></video><span class="play-badge">▶</span></button>`);
      } else if (isAudio(att) && src) {
        rows.push(`<button class="audio-card" type="button" ${data} aria-label="播放音频"><span class="file-mini-icon">AUD</span><span><strong>${name}</strong><small>${formatBytes(att.size)} · 点击播放</small></span></button>`);
      } else {
        rows.push(`<button class="doc-card" type="button" ${data} ${src ? "" : "disabled"}><span class="file-mini-icon">${attachmentIcon(att)}</span><span><strong>${name}</strong><small>${escapeHtml(att.type || "文档")} · ${formatBytes(att.size)}</small></span></button>`);
      }
    }
    return rows.length ? `<div class="note-attachments">${rows.join("")}</div>` : "";
  }

  function renderNoteCard(item) {
    const cover = firstImageAttachment(item);
    const c = cover ? coverInfo(cover, item) : null;
    const hasCover = Boolean(c?.raw);
    const coverClass = hasCover ? `has-cover ${c.ready ? "cover-ready" : "cover-loading"}` : "";
    const coverImg = hasCover ? `<img class="note-bg-img" src="${escapeHtml(c.img)}" data-auth-src="${c.auth ? escapeHtml(c.raw) : ""}" alt="" loading="lazy" onerror="this.closest('.note')&&this.closest('.note').classList.add('cover-missing')">` : "";
    const selected = state.selectedIds?.has(item.id);
    const checkbox = state.selectionMode ? `<input class="note-select" type="checkbox" data-select-entry="${escapeHtml(item.id)}" ${selected ? "checked" : ""} aria-label="选择记录">` : "";
    const recognized = item.recognizedAt ? `<span>识别时间：${escapeHtml(String(item.recognizedAt).slice(0, 16))}</span>` : "";
    const imageCount = imageAttachments(item).length;
    const coverButton = hasCover ? `<button type="button" class="transparent-action" data-open-record-detail="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">查看详情</button>` : "";
    const actions = hasCover ? `
      <div class="note-actions cover-actions">
        ${coverButton}
        <button type="button" data-edit="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">编辑</button>
        <button type="button" class="favorite-btn ${item.favorite ? "active" : ""}" data-favorite="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">${item.favorite ? "★" : "☆"}</button>
        <button type="button" class="danger" data-remove="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">删除</button>
      </div>` : `
      <div class="note-actions">
        <button type="button" class="favorite-btn ${item.favorite ? "active" : ""}" data-favorite="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">${item.favorite ? "已收藏" : "收藏"}</button>
        <button type="button" data-edit="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">${item.draft ? "继续编辑" : "编辑"}</button>
        <button type="button" class="danger" data-remove="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">删除</button>
      </div>`;
    return `
      <article class="note record-card ${item.draft ? "draft" : ""} ${coverClass} ${item.type === "task" ? `task ${item.status === "done" ? "done" : ""}` : ""}" data-entry-card="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">
        ${coverImg}
        <div class="note-head ${state.selectionMode ? "batchable" : ""}">
          ${checkbox}
          <div>
            <h3>${escapeHtml(item.title || "未命名记录")}</h3>
            <p class="note-meta-line">保存日期：${escapeHtml(entryDateKey(item))}${item.date && item.date !== entryDateKey(item) ? ` · 记录日期：${escapeHtml(item.date)}` : ""}${item.type === "task" ? ` · ${statusText(item.status)}` : ""}</p>
          </div>
          <span class="note-tag">${item.draft ? "草稿" : typeText(item.type)}</span>
        </div>
        <p>${linkifyText(item.content || "点击编辑继续补充内容")}</p>
        ${renderNoteAttachmentsPatched(item)}
        <div class="note-meta"><span>更新：${formatTime(item.updatedAt)}</span><span>${item.attachments?.length ? `${item.attachments.length} 个附件` : "无附件"}</span>${recognized}</div>
        ${actions}
      </article>`;
  }

  filteredItems = function patchedFilteredItems() {
    const store = loadStore();
    const search = state.search.trim().toLowerCase();
    let items;
    if (state.filter === "draft") items = store.drafts.map(item => normalizeItem(item, true));
    else {
      items = store.entries.map(item => normalizeItem(item, false));
      if (["diary", "task", "idea"].includes(state.filter)) items = items.filter(item => item.type === state.filter);
      if (state.filter === "today") items = items.filter(item => entryDateKey(item) === today());
      if (state.filter === "favorite") items = items.filter(item => item.favorite);
    }
    if (state.dateFilter) items = items.filter(item => entryDateKey(item) === state.dateFilter);
    if (search) items = items.filter(item => itemMatchesSearch(item, search));
    return items.sort((a, b) => Number(b.createdAt || b.updatedAt || 0) - Number(a.createdAt || a.updatedAt || 0));
  };

  renderStats = function patchedRenderStats() {
    const store = loadStore();
    const entries = store.entries.map(item => normalizeItem(item, false));
    const todayCount = entries.filter(item => entryDateKey(item) === today()).length;
    const favCount = entries.filter(item => item.favorite).length;
    els.stats.innerHTML = `
      <div data-stat-jump="all" role="button" tabindex="0"><strong>${entries.length}</strong><span>记录</span></div>
      <div data-stat-jump="today" role="button" tabindex="0"><strong>${todayCount}</strong><span>今日</span></div>
      <div data-stat-jump="favorite" role="button" tabindex="0"><strong>${favCount}</strong><span>收藏</span></div>
    `;
  };

  function renderActiveDateFilter() {
    if (!els.activeDateFilter) return;
    const parts = [];
    if (state.dateFilter) parts.push(`日期：${dateTitle(state.dateFilter)}`);
    if (state.filter === "today") parts.push("今日视图");
    if (state.filter === "favorite") parts.push("收藏视图");
    els.activeDateFilter.textContent = parts.join(" · ");
    els.activeDateFilter.classList.toggle("hidden", !parts.length);
    els.clearDateFilterBtn?.classList.toggle("hidden", !state.dateFilter && !["today", "favorite"].includes(state.filter));
  }

  render = function patchedRender() {
    renderStats();
    renderActiveDateFilter();
    updateBatchToolbar();
    const items = filteredItems();
    if (!items.length) {
      els.list.classList.remove("date-grouped");
      els.list.innerHTML = `<p class="hint">暂无记录</p>`;
      updateStorageInfo();
      return;
    }
    const groups = new Map();
    for (const item of items) {
      const key = entryDateKey(item);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    els.list.classList.add("date-grouped");
    els.list.innerHTML = Array.from(groups.entries()).map(([key, group]) => `
      <section class="date-group"><h3 class="date-group-title">${dateTitle(key)} · ${group.length} 条</h3>${group.map(renderNoteCard).join("")}</section>
    `).join("");
    hydrateCardCovers();
    hydratePlayableMedia();
    updateStorageInfo();
  };

  async function hydrateCardCovers() {
    document.querySelectorAll(".note-bg-img[data-auth-src]").forEach(async img => {
      const raw = img.dataset.authSrc;
      if (!raw || img.dataset.loading === "1" || img.dataset.ready === "1") return;
      img.dataset.loading = "1";
      const card = img.closest(".note");
      try {
        const objectUrl = await playableAttachmentUrl(raw);
        img.onload = () => {
          card?.classList.add("cover-ready");
          card?.classList.remove("cover-loading");
          img.dataset.ready = "1";
        };
        img.onerror = () => {
          card?.classList.remove("cover-ready");
          card?.classList.add("cover-missing");
        };
        img.src = objectUrl;
      } catch {
        card?.classList.remove("cover-ready", "cover-loading");
        card?.classList.add("cover-missing");
        img.dataset.loading = "0";
      }
    });
  }

  function closeAllViewers() {
    closeImageViewer();
    closeVideoViewer();
    closeAudioViewer();
    closeDocViewer();
    closeAttachmentViewer();
    els.calendarPopover?.classList.add("hidden");
    els.settingsPopover?.classList.add("hidden");
  }

  const imageEditor = { img: null, src: "", name: "", strokes: [], current: null, drawing: false, context: null, gallery: [], index: 0, tool: "pen", selectedStroke: null, draggingStroke: null, dragOffset: null };

  function getEntryImageGallery(entryId, draft = false) {
    const item = findItem(entryId, draft);
    if (!item) return [];
    return (item.attachments || [])
      .filter(att => isImage(att) && attachmentSrc(att, item.id))
      .map((att, index) => ({ att, index, entryId: item.id, draft, src: attachmentSrc(att, item.id) }));
  }

  async function openImageGallery(entryId, draft = false, startIndex = 0) {
    const gallery = getEntryImageGallery(entryId, draft);
    if (!gallery.length) return toast("这条记录没有可查看的图片");
    imageEditor.gallery = gallery;
    imageEditor.index = Math.max(0, Math.min(Number(startIndex || 0), gallery.length - 1));
    await showGalleryImage();
  }

  async function showGalleryImage() {
    const current = imageEditor.gallery[imageEditor.index];
    if (!current) return;
    try {
      setWorking("正在打开图片...");
      const url = await playableAttachmentUrl(current.src);
      await openImageViewer(url, {
        ...current.att,
        entryId: current.entryId,
        attachmentId: current.att.id || "",
        draft: current.draft ? "1" : "0",
        galleryIndex: current.index,
        galleryCount: imageEditor.gallery.length,
      }, true);
      setStatus("图片已打开", true);
    } catch (error) {
      toast(error.message || "图片打开失败");
    }
  }

  function updateImageGalleryControls() {
    const total = imageEditor.gallery.length || 1;
    const index = Math.min(imageEditor.index + 1, total);
    if (els.imageGalleryCounter) els.imageGalleryCounter.textContent = `${index} / ${total}`;
    if (els.imagePrevBtn) {
      els.imagePrevBtn.disabled = false;
      els.imagePrevBtn.setAttribute("aria-disabled", String(total <= 1 || imageEditor.index <= 0));
    }
    if (els.imageNextBtn) {
      els.imageNextBtn.disabled = false;
      els.imageNextBtn.setAttribute("aria-disabled", String(total <= 1 || imageEditor.index >= total - 1));
    }
  }

  async function moveImageGallery(delta) {
    if (!imageEditor.gallery.length) return;
    const next = imageEditor.index + delta;
    if (next < 0 || next >= imageEditor.gallery.length) return;
    imageEditor.index = next;
    await showGalleryImage();
  }

  async function openImageViewer(src, att = {}, keepGallery = false) {
    if (!els.imageLightbox || !els.imageMarkupCanvas) return showAttachmentViewer(src, att);
    if (!keepGallery) {
      const entryId = att.entryId || att.entryID || "";
      const draftFlag = att.draft === "1" || att.draft === true;
      const gallery = entryId ? getEntryImageGallery(entryId, draftFlag) : [];
      if (gallery.length) {
        imageEditor.gallery = gallery;
        const found = gallery.findIndex(g => (att.attachmentId && g.att.id === att.attachmentId) || g.src === src || g.att.name === att.name);
        imageEditor.index = found >= 0 ? found : 0;
      } else {
        imageEditor.gallery = [{ att, index: 0, entryId: entryId || "", draft: draftFlag, src }];
        imageEditor.index = 0;
      }
    }
    imageEditor.img = null;
    imageEditor.src = src;
    imageEditor.name = att.name || "图片";
    imageEditor.strokes = [];
    imageEditor.current = null;
    imageEditor.context = att;
    els.imageViewerTitle.textContent = cleanDisplayText(imageEditor.name);
    if (els.imageBrightness) els.imageBrightness.value = "100";
    if (els.imageContrast) els.imageContrast.value = "100";
    updateImageGalleryControls();
    els.imageLightbox.classList.remove("hidden");
    const img = new Image();
    img.onload = () => { imageEditor.img = img; fitImageCanvas(); redrawImage(); };
    img.onerror = () => toast("图片加载失败");
    img.src = src;
  }

  function fitImageCanvas() {
    const canvas = els.imageMarkupCanvas;
    const img = imageEditor.img;
    if (!canvas || !img) return;
    const maxW = Math.max(1, window.innerWidth - 24);
    const maxH = Math.max(1, window.innerHeight - 220);
    const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
    canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
  }

  function redrawImage() {
    const canvas = els.imageMarkupCanvas;
    const img = imageEditor.img;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.filter = `brightness(${els.imageBrightness?.value || 100}%) contrast(${els.imageContrast?.value || 100}%)`;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    ctx.filter = "none";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of imageEditor.strokes) drawStroke(ctx, s);
    if (imageEditor.current) drawStroke(ctx, imageEditor.current);
  }

  function activeMarkupColor(tool = imageEditor.tool) {
    return els.markupColor?.value || "#ff453a";
  }
  function markupOpacityValue(tool = imageEditor.tool) {
    if (tool === "highlight") return Math.max(0.1, Math.min(1, Number(els.markupOpacity?.value || 48) / 100));
    return 1;
  }

  function drawArrowHead(ctx, from, to, size) {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const len = Math.max(10, size * 3.2);
    ctx.beginPath();
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - len * Math.cos(angle - Math.PI / 6), to.y - len * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - len * Math.cos(angle + Math.PI / 6), to.y - len * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
  }

  function drawStroke(ctx, stroke) {
    const pts = stroke.points || [];
    if (!pts.length) return;
    const tool = stroke.tool || "pen";
    const size = Number(stroke.size || 5);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = stroke.color || "#ff453a";
    ctx.fillStyle = stroke.color || "#ff453a";
    ctx.lineWidth = tool === "highlight" ? size * 2.8 : size;
    if (tool === "highlight") ctx.globalAlpha = Number(stroke.opacity || markupOpacityValue(tool));

    if (tool === "text") {
      const p = pts[0];
      const fontSize = Math.max(16, size * 4);
      ctx.globalAlpha = 1;
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.fillText(stroke.text || "文字", p.x, p.y);
      if (stroke === imageEditor.selectedStroke) {
        const width = ctx.measureText(stroke.text || "文字").width;
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#ffffff";
        ctx.strokeRect(p.x - 4, p.y - fontSize - 4, width + 8, fontSize + 12);
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    if ((tool === "rect" || tool === "arrow") && pts.length >= 2) {
      const a = pts[0];
      const b = pts[pts.length - 1];
      if (tool === "rect") {
        ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      } else {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        drawArrowHead(ctx, a, b, size);
      }
      ctx.restore();
      return;
    }
    if (pts.length < 2) { ctx.restore(); return; }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    pts.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
    ctx.stroke();
    ctx.restore();
  }

  function canvasPoint(event) {
    const rect = els.imageMarkupCanvas.getBoundingClientRect();
    const touch = event.touches?.[0] || event;
    return {
      x: (touch.clientX - rect.left) * (els.imageMarkupCanvas.width / rect.width),
      y: (touch.clientY - rect.top) * (els.imageMarkupCanvas.height / rect.height),
    };
  }

  function setMarkupTool(tool) {
    imageEditor.tool = tool || "pen";
    els.markupToolBtns?.forEach(btn => btn.classList.toggle("active", btn.dataset.markupTool === imageEditor.tool));
  }

  function textStrokeHit(stroke, p) {
    if (!stroke || stroke.tool !== "text" || !stroke.points?.[0]) return false;
    const anchor = stroke.points[0];
    const size = Number(stroke.size || 6);
    const fontSize = Math.max(16, size * 4);
    const text = stroke.text || "文字";
    const approxWidth = Math.max(36, text.length * fontSize * 0.68);
    return p.x >= anchor.x - 8 && p.x <= anchor.x + approxWidth + 8 && p.y >= anchor.y - fontSize - 10 && p.y <= anchor.y + 12;
  }

  function findTextStrokeAt(p) {
    for (let i = imageEditor.strokes.length - 1; i >= 0; i -= 1) {
      const stroke = imageEditor.strokes[i];
      if (textStrokeHit(stroke, p)) return stroke;
    }
    return null;
  }

  function applySelectedTextStyle() {
    const selected = imageEditor.selectedStroke;
    if (!selected || selected.tool !== "text") return;
    selected.size = Number(els.markupSize?.value || selected.size || 6);
    selected.color = activeMarkupColor("text");
    selected.opacity = markupOpacityValue("text");
    redrawImage();
  }

  function startMarkup(event) {
    if (!imageEditor.img) return;
    event.preventDefault();
    const tool = imageEditor.tool || "pen";
    const p = canvasPoint(event);

    const hitText = findTextStrokeAt(p);
    if (tool === "select" || (tool === "text" && hitText)) {
      imageEditor.selectedStroke = hitText;
      if (hitText) {
        const anchor = hitText.points[0];
        imageEditor.draggingStroke = hitText;
        imageEditor.dragOffset = { x: p.x - anchor.x, y: p.y - anchor.y };
        if (els.markupSize) els.markupSize.value = String(hitText.size || 6);
        if (els.markupColor && /^#[0-9a-f]{6}$/i.test(hitText.color || "")) els.markupColor.value = hitText.color;
        if (els.markupOpacity) els.markupOpacity.value = String(Math.round(Number(hitText.opacity || 1) * 100));
      }
      redrawImage();
      return;
    }

    imageEditor.selectedStroke = null;
    if (tool === "text") {
      const text = prompt("请输入要标注的文字", "");
      if (text) {
        const stroke = { tool: "text", color: activeMarkupColor("text"), opacity: markupOpacityValue("text"), size: Number(els.markupSize?.value || 6), text, points: [p] };
        imageEditor.strokes.push(stroke);
        imageEditor.selectedStroke = stroke;
        setMarkupTool("select");
        redrawImage();
      }
      return;
    }
    imageEditor.drawing = true;
    imageEditor.current = { tool, color: activeMarkupColor(tool), opacity: markupOpacityValue(tool), size: Number(els.markupSize?.value || 6), points: [p] };
  }

  function moveMarkup(event) {
    const p = canvasPoint(event);
    if (imageEditor.draggingStroke && imageEditor.dragOffset) {
      event.preventDefault();
      imageEditor.draggingStroke.points[0] = { x: p.x - imageEditor.dragOffset.x, y: p.y - imageEditor.dragOffset.y };
      redrawImage();
      return;
    }
    if (!imageEditor.drawing || !imageEditor.current) return;
    event.preventDefault();
    if (["rect", "arrow"].includes(imageEditor.current.tool)) {
      imageEditor.current.points = [imageEditor.current.points[0], p];
    } else {
      imageEditor.current.points.push(p);
    }
    redrawImage();
  }

  function endMarkup() {
    if (imageEditor.draggingStroke) {
      imageEditor.draggingStroke = null;
      imageEditor.dragOffset = null;
      redrawImage();
      return;
    }
    if (!imageEditor.current) return;
    imageEditor.strokes.push(imageEditor.current);
    imageEditor.current = null;
    imageEditor.drawing = false;
    redrawImage();
  }

  async function saveMarkup() {
    if (!els.imageMarkupCanvas || !imageEditor.img) return;
    const blob = await new Promise(resolve => els.imageMarkupCanvas.toBlob(resolve, "image/png"));
    const baseName = (imageEditor.context?.name || imageEditor.name || "图片").replace(/\.[^.]+$/, "");
    const file = new File([blob], `${baseName}-批注另存-${Date.now()}.png`, { type: "image/png" });
    const newAtt = await fileToAttachment(file, "markup");
    newAtt.name = file.name;
    newAtt.originalName = imageEditor.context?.name || imageEditor.name || "";
    const entryId = imageEditor.context?.entryId;
    if (entryId) {
      const store = loadStore();
      const draft = imageEditor.context?.draft === "1" || imageEditor.context?.draft === true;
      const list = draft ? store.drafts : store.entries;
      const item = list.find(x => x.id === entryId);
      if (item) {
        item.attachments = [...(item.attachments || []), newAtt];
        item.updatedAt = nowMs();
        markPending(store, item.id);
        saveStore(store);
        render();
        updateStorageInfo();
        toast("已另存为新的批注图片，不会覆盖原图");
        closeImageViewer();
        autoSyncAfterLocalChange();
        return;
      }
    }
    state.attachments.push(newAtt);
    renderAttachments();
    updateStorageInfo();
    toast("已另存为新图片并加入当前记录附件");
    closeImageViewer();
  }

  function closeImageViewer() {
    els.imageLightbox?.classList.add("hidden");
    imageEditor.img = null;
    imageEditor.src = "";
    imageEditor.context = null;
    imageEditor.strokes = [];
    imageEditor.current = null;
    imageEditor.selectedStroke = null;
    imageEditor.draggingStroke = null;
    imageEditor.dragOffset = null;
    imageEditor.gallery = [];
    imageEditor.index = 0;
    updateImageGalleryControls();
  }

  function openVideoViewer(src, att = {}) {
    if (!els.videoLightbox || !els.videoPlayer) return showAttachmentViewer(src, att);
    els.videoViewerTitle.textContent = att.name || "视频查看器";
    els.videoPlayer.src = src;
    els.videoPlayer.load();
    els.videoLightbox.classList.remove("hidden");
    els.videoPlayer.play().catch(() => {});
  }

  function closeVideoViewer() {
    if (!els.videoPlayer) return;
    els.videoPlayer.pause();
    els.videoPlayer.removeAttribute("src");
    els.videoPlayer.load();
    els.videoLightbox?.classList.add("hidden");
  }

  function openAudioViewer(src, att = {}) {
    if (!els.audioLightbox || !els.audioPlayer) return showAttachmentViewer(src, att);
    els.audioViewerTitle.textContent = att.name || "音频播放器";
    if (els.audioMetaText) els.audioMetaText.textContent = `${att.type || "音频附件"}${att.size ? ` · ${formatBytes(att.size)}` : ""}`;
    els.audioPlayer.src = src;
    els.audioPlayer.load();
    els.audioLightbox.classList.remove("hidden");
    els.audioPlayer.play().catch(() => {});
  }

  function closeAudioViewer() {
    if (!els.audioPlayer) return;
    els.audioPlayer.pause();
    els.audioPlayer.removeAttribute("src");
    els.audioPlayer.load();
    els.audioLightbox?.classList.add("hidden");
  }

  function isPdf(att) {
    return /pdf/i.test(att?.type || "") || /\.pdf($|\?)/i.test(att?.name || att?.file || att?.url || "");
  }
  function isTextDoc(att) {
    return /text\//i.test(att?.type || "") || /\.(txt|md|json|csv|log)($|\?)/i.test(att?.name || att?.file || att?.url || "");
  }
  function isDocx(att) {
    return /\.(docx)($|\?)/i.test(att?.name || att?.file || att?.url || "") || /wordprocessingml\.document/i.test(att?.type || "");
  }
  function isOfficeDoc(att) {
    return /\.(docx?|xlsx?|pptx?|wps)($|\?)/i.test(att?.name || att?.file || att?.url || "") || /(word|excel|powerpoint|officedocument)/i.test(att?.type || "");
  }

  const scriptCache = new Map();
  function loadExternalScript(src) {
    if (scriptCache.has(src)) return scriptCache.get(src);
    const promise = new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) { existing.addEventListener("load", resolve, { once: true }); resolve(); return; }
      const script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error("预览组件加载失败，请检查网络"));
      document.head.appendChild(script);
    });
    scriptCache.set(src, promise);
    return promise;
  }

  function resetDocPreview() {
    els.docLightbox?.classList.remove("has-canvas", "has-text");
    if (els.pdfCanvasList) { els.pdfCanvasList.innerHTML = ""; els.pdfCanvasList.classList.add("hidden"); }
    if (els.docTextPreview) { els.docTextPreview.innerHTML = ""; els.docTextPreview.classList.add("hidden"); }
    if (els.docFrame) els.docFrame.src = "about:blank";
  }

  async function renderPdfPreview(src) {
    if (!els.pdfCanvasList) return false;
    els.pdfCanvasList.classList.remove("hidden");
    els.pdfCanvasList.innerHTML = `<p class="hint">正在加载 PDF 预览...</p>`;
    try {
      await loadExternalScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
      if (!window.pdfjsLib) throw new Error("PDF 组件不可用");
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      const buffer = await fetch(src).then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.arrayBuffer();
      });
      const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
      els.pdfCanvasList.innerHTML = "";
      const width = Math.min(window.innerWidth - 42, 920);
      const maxPages = Math.min(pdf.numPages, 30);
      for (let pageNo = 1; pageNo <= maxPages; pageNo += 1) {
        const page = await pdf.getPage(pageNo);
        const raw = page.getViewport({ scale: 1 });
        const scale = Math.min(2, width / raw.width);
        const viewport = page.getViewport({ scale });
        const label = document.createElement("div");
        label.className = "pdf-page-label";
        label.textContent = `第 ${pageNo} / ${pdf.numPages} 页`;
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        els.pdfCanvasList.appendChild(label);
        els.pdfCanvasList.appendChild(canvas);
        await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
      }
      if (pdf.numPages > maxPages) {
        const more = document.createElement("p");
        more.className = "hint";
        more.textContent = `已预览前 ${maxPages} 页，完整文件请用系统/外部打开。`;
        els.pdfCanvasList.appendChild(more);
      }
      els.docLightbox?.classList.add("has-canvas");
      return true;
    } catch (error) {
      els.pdfCanvasList.innerHTML = `<p class="hint">PDF 内置预览失败：${escapeHtml(error.message || "未知错误")}。已切换为浏览器内嵌预览，仍失败时请用系统/外部打开。</p>`;
      return false;
    }
  }

  async function renderDocxPreview(src) {
    if (!els.docTextPreview) return false;
    els.docTextPreview.classList.remove("hidden");
    els.docTextPreview.innerHTML = `<p class="hint">正在加载 Word 预览...</p>`;
    try {
      await loadExternalScript("https://unpkg.com/mammoth@1.8.0/mammoth.browser.min.js");
      if (!window.mammoth) throw new Error("Word 组件不可用");
      const buffer = await fetch(src).then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.arrayBuffer();
      });
      const result = await window.mammoth.convertToHtml({ arrayBuffer: buffer });
      els.docTextPreview.innerHTML = result.value || "<p>这个 Word 文档没有可预览的正文。</p>";
      els.docLightbox?.classList.add("has-text");
      return true;
    } catch (error) {
      els.docTextPreview.innerHTML = `<p class="hint">Word 内置预览失败：${escapeHtml(error.message || "未知错误")}。旧版 .doc 文件无法在前端直接解析，请用系统/外部打开，或让电脑端转换成 PDF。</p>`;
      return false;
    }
  }

  function openDocViewer(src, att = {}, rawSrc = "") {
    if (!els.docLightbox || !els.docFrame) return showAttachmentViewer(src, att);
    const name = att.name || "文档预览";
    els.lightboxDoc.textContent = cleanDisplayText(name);
    els.openDocExternalBtn.href = src;
    resetDocPreview();
    els.docFallback.classList.add("hidden");
    els.docFallback.innerHTML = "";
    els.docLightbox.classList.remove("hidden");

    if (isPdf(att)) {
      els.docFallback.classList.remove("hidden");
      els.docFallback.textContent = "正在使用内置 PDF 预览器渲染页面。";
      renderPdfPreview(src).then(ok => {
        if (!ok) {
          els.docFallback.classList.remove("hidden");
          els.docFallback.textContent = "PDF 内置渲染失败，正在尝试浏览器内嵌预览；如果仍显示下载，请使用系统/外部打开。";
          els.docFrame.src = src;
        } else {
          els.docFallback.classList.add("hidden");
        }
      });
      return;
    }
    if (isTextDoc(att)) {
      els.docFrame.src = src;
      return;
    }
    if (isDocx(att)) {
      els.docFallback.classList.remove("hidden");
      els.docFallback.textContent = "正在使用内置 Word 预览器读取正文。";
      renderDocxPreview(src).then(ok => {
        if (ok) {
          els.docFallback.classList.add("hidden");
        } else {
          els.docFallback.classList.remove("hidden");
          els.docFallback.textContent = "Word 内置预览失败。旧版 .doc 或加密/特殊格式无法在前端解析，请用系统/外部打开，或让电脑端转换成 PDF。";
        }
      });
      return;
    }
    if (isOfficeDoc(att)) {
      const officeSource = rawSrc && /^https?:\/\//i.test(rawSrc) && !sourceNeedsAuth(rawSrc) ? rawSrc : "";
      if (officeSource) {
        els.docFrame.src = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(officeSource)}`;
        els.docFallback.classList.remove("hidden");
        els.docFallback.textContent = "正在使用在线 Office 预览。若空白，说明该文件地址需要登录或是内网地址，请用系统/外部打开。";
      } else {
        els.docFallback.classList.remove("hidden");
        els.docFallback.textContent = "这个 Office 文件是本地、内网或需要账号密码的地址，在线 Office 无法访问。建议电脑端转换成 PDF 后同步，或点系统/外部打开。";
      }
      return;
    }
    els.docFallback.classList.remove("hidden");
    els.docFallback.textContent = "该附件格式不一定能在软件内直接预览，请使用系统/外部打开。";
  }

  function closeDocViewer() {
    resetDocPreview();
    els.docLightbox?.classList.add("hidden");
  }

  openAttachmentUrl = async function patchedOpenAttachmentUrl(src, att = {}) {
    if (!src) return;
    try {
      setWorking("正在打开附件...");
      const url = await playableAttachmentUrl(src);
      const name = att.name || decodeURIComponent(String(src).split("/").pop() || "附件");
      const payload = { ...att, name, url };
      if (isImage(payload)) {
        const entryId = payload.entryId || payload.entryID || "";
        if (entryId) {
          const gallery = getEntryImageGallery(entryId, payload.draft === "1" || payload.draft === true);
          const idx = gallery.findIndex(g => (payload.attachmentId && g.att.id === payload.attachmentId) || g.src === src || g.src === payload.url || g.att.name === payload.name);
          await openImageGallery(entryId, payload.draft === "1" || payload.draft === true, idx >= 0 ? idx : 0);
        } else {
          openImageViewer(url, payload);
        }
      }
      else if (isVideo(payload)) openVideoViewer(url, payload);
      else if (isAudio(payload)) openAudioViewer(url, payload);
      else openDocViewer(url, payload, src);
      setStatus("附件已打开", true);
    } catch (error) {
      setStatus("附件打开失败，请确认电脑端在线并已同步", false);
      toast(error.message || "附件打开失败");
    }
  };

  function toggleFavorite(id, draft = false) {
    const store = loadStore();
    const list = draft ? store.drafts : store.entries;
    const item = list.find(entry => entry.id === id);
    if (!item) return;
    item.favorite = !Boolean(item.favorite);
    item.updatedAt = nowMs();
    markPending(store, id);
    saveStore(store);
    render();
    toast(item.favorite ? "已收藏" : "已取消收藏");
    autoSyncAfterLocalChange();
  }

  function enterBatchMode(id = "") {
    state.selectionMode = true;
    if (!(state.selectedIds instanceof Set)) state.selectedIds = new Set();
    if (id) state.selectedIds.add(id);
    render();
  }
  function exitBatchMode() { state.selectionMode = false; state.selectedIds = new Set(); render(); }
  function updateBatchToolbar() {
    const count = state.selectedIds?.size || 0;
    els.batchToolbar?.classList.toggle("hidden", !state.selectionMode);
    if (els.selectedCount) els.selectedCount.textContent = String(count);
  }
  function selectAllVisible() {
    if (!(state.selectedIds instanceof Set)) state.selectedIds = new Set();
    filteredItems().forEach(item => state.selectedIds.add(item.id));
    render();
  }
  function batchFavoriteSelected() {
    const ids = Array.from(state.selectedIds || []);
    if (!ids.length) return toast("还没有选择记录");
    const store = loadStore();
    store.entries.forEach(item => {
      if (ids.includes(item.id)) { item.favorite = true; item.updatedAt = nowMs(); markPending(store, item.id); }
    });
    saveStore(store);
    render();
    toast("已批量收藏");
    autoSyncAfterLocalChange();
  }
  function batchDeleteSelected() {
    const ids = Array.from(state.selectedIds || []);
    if (!ids.length) return toast("还没有选择记录");
    if (!confirm(`确定删除选中的 ${ids.length} 条记录吗？`)) return;
    const store = loadStore();
    ids.forEach(id => markDeleted(store, id, false));
    saveStore(store);
    exitBatchMode();
    toast("已批量删除");
    autoSyncAfterLocalChange();
  }

  function applyDateFilter(value = "") {
    state.dateFilter = value || els.calendarDateInput?.value || today();
    state.filter = "all";
    els.tabs.forEach(tab => tab.classList.toggle("active", tab.dataset.filter === "all"));
    els.calendarPopover?.classList.add("hidden");
    showPage("records");
    render();
  }
  function clearDateFilters() {
    state.dateFilter = "";
    if (["today", "favorite"].includes(state.filter)) state.filter = "all";
    els.tabs.forEach(tab => tab.classList.toggle("active", tab.dataset.filter === state.filter));
    render();
  }
  function openCalendar() {
    if (els.calendarDateInput) els.calendarDateInput.value = state.dateFilter || today();
    els.calendarPopover?.classList.remove("hidden");
  }

  function applyTheme(theme = "system") {
    localStorage.setItem(themeKey, theme);
    if (els.settingsThemeSelect) els.settingsThemeSelect.value = theme;
    const dark = theme === "dark" || (theme === "system" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }

  function weatherCodeText(code) {
    const map = {0:"晴",1:"大致晴",2:"局部多云",3:"阴",45:"有雾",48:"雾凇",51:"小毛毛雨",53:"毛毛雨",55:"较强毛毛雨",61:"小雨",63:"中雨",65:"大雨",71:"小雪",73:"中雪",75:"大雪",80:"阵雨",81:"较强阵雨",82:"强阵雨",95:"雷雨",96:"雷雨伴冰雹",99:"强雷雨伴冰雹"};
    return map[Number(code)] || "天气未知";
  }
  function weatherAdvice(code, temp, feels, wind, rain, humidity = 0) {
    const c = Number(code);
    const t = Number(feels ?? temp ?? 0);
    const rainy = [51,53,55,61,63,65,80,81,82,95,96,99].includes(c) || Number(rain || 0) > 0;
    let wear = t >= 30 ? "短袖透气衣物" : t <= 12 ? "厚外套" : t <= 20 ? "长袖加薄外套" : "短袖或薄长袖";
    let act = rainy ? "带伞防滑，少安排户外" : Number(wind || 0) >= 28 ? "风大少骑车" : t >= 32 ? "避开暴晒，多补水" : "适合通勤散步";
    if (Number(humidity || 0) >= 80 && t >= 26 && !rainy) act = "湿度高，户外别太久";
    return `穿衣：${wear}；活动：${act}。`;
  }

  async function aiWeatherAdvice(location, current, localAdvice) {
    const base = normalizedBase();
    if (!base) return localAdvice;
    try {
      const prompt = `你是手机记事本里的天气助手。只输出一句中文建议，最多32个汉字，必须包含穿衣和活动建议，不要标题，不要寒暄，不要换行。位置：${location}。天气：${weatherCodeText(current.weather_code)}，温度${Math.round(current.temperature_2m)}℃，体感${Math.round(current.apparent_temperature ?? current.temperature_2m)}℃，湿度${Math.round(current.relative_humidity_2m || 0)}%，风速${Math.round(current.wind_speed_10m || 0)}km/h，降水${Number(current.precipitation || 0)}mm。`;
      const result = await requestJson(`${base}/api/ai-topic`, {
        method: "POST",
        body: JSON.stringify({ title: "天气建议", content: prompt, type: "idea", attachments: [] }),
      });
      let advice = cleanDisplayText(result.summary || result.description || result.content || result.text || "");
      if (!advice || advice.length < 12) advice = cleanDisplayText(result.title || result.topic || "");
      advice = advice.replace(/^天气建议[:：]?/, "").replace(/^建议[:：]?/, "").replace(/\s+/g, " ").trim();
      const looksLikeTitle = advice.length < 10 || /^(.*出行建议|.*天气建议)$/.test(advice);
      if (!advice || looksLikeTitle) return localAdvice;
      return advice.replace(/。.*$/, "。").slice(0, 42);
    } catch {
      return localAdvice;
    }
  }
  function renderWeatherInfo() {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(weatherKey) || "null"); } catch {}
    if (cached && els.locationText && els.weatherText) {
      els.locationText.textContent = cached.location || "当前位置";
      els.weatherText.textContent = cached.summary || "天气已更新";
    }
  }
  function setWeatherStatus(text, error = false) {
    els.topWeather?.classList.toggle("loading", !error);
    els.topWeather?.classList.toggle("error", error);
    if (els.weatherText) els.weatherText.textContent = text;
  }
  async function getPosition() {
    return requestMobilePosition();
  }
  async function refreshLocationWeather() {
    try {
      setWeatherStatus("正在获取手机定位...");
      const pos = await getPosition();
      const lat = Number(pos.coords.latitude.toFixed(5));
      const lon = Number(pos.coords.longitude.toFixed(5));
      setWeatherStatus("已定位，正在联网获取天气...");
      const geoUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`;
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&timezone=auto`;
      const [geoRes, weatherRes] = await Promise.all([fetch(geoUrl), fetch(weatherUrl)]);
      const geo = await geoRes.json().catch(() => ({}));
      const weather = await weatherRes.json();
      const parts = [geo.city || geo.locality, geo.principalSubdivision, geo.countryName].filter(Boolean);
      const location = parts.length ? Array.from(new Set(parts)).join(" · ") : `纬度 ${lat}，经度 ${lon}`;
      const current = weather.current || {};
      const temp = Math.round(current.temperature_2m);
      const feels = Math.round(current.apparent_temperature ?? current.temperature_2m);
      const wind = Math.round(current.wind_speed_10m || 0);
      const humidity = Math.round(current.relative_humidity_2m || 0);
      const rain = Number(current.precipitation || 0);
      const localAdvice = weatherAdvice(current.weather_code, temp, feels, wind, rain, humidity);
      setWeatherStatus(`天气已获取，正在生成 AI 建议...`);
      const advice = await aiWeatherAdvice(location, current, localAdvice);
      const summary = `${weatherCodeText(current.weather_code)} · ${temp}°C · 体感${feels}°C · ${advice}`;
      const payload = { location, summary, lat, lon, updatedAt: Date.now(), temp, feels, wind, humidity, advice, aiAdvice: advice !== localAdvice };
      localStorage.setItem(weatherKey, JSON.stringify(payload));
      els.topWeather?.classList.remove("loading", "error");
      renderWeatherInfo();
    } catch (error) {
      els.topWeather?.classList.remove("loading");
      setWeatherStatus(error?.code === 1 ? "定位权限被拒绝，请在手机系统里允许定位权限" : `天气获取失败：${error.message || "请检查网络"}`, true);
    }
  }

  const originalUpdateStorageInfo = updateStorageInfo;
  updateStorageInfo = function patchedUpdateStorageInfo() {
    try { originalUpdateStorageInfo(); } catch {}
    if (!els.storageBreakdown) return;
    const store = loadStore();
    const categories = { image: 0, video: 0, audio: 0, doc: 0 };
    [...(store.entries || []), ...(store.drafts || [])].forEach(item => (item.attachments || []).forEach(att => {
      const size = Number(att.size || 0) || Math.round(String(att.data || att.previewDataUrl || "").length * 0.75);
      if (isImage(att)) categories.image += size;
      else if (isVideo(att)) categories.video += size;
      else if (isAudio(att)) categories.audio += size;
      else categories.doc += size;
    }));
    els.storageBreakdown.innerHTML = `<span>图片 ${formatBytes(categories.image)}</span><span>视频 ${formatBytes(categories.video)}</span><span>音频 ${formatBytes(categories.audio)}</span><span>文档 ${formatBytes(categories.doc)}</span>`;
  };


  function ensureRecordDetailSheet() {
    let sheet = document.getElementById("recordDetailSheet");
    if (sheet) return sheet;
    sheet = document.createElement("section");
    sheet.id = "recordDetailSheet";
    sheet.className = "record-detail-sheet hidden";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.innerHTML = `
      <div class="record-detail-panel">
        <div class="record-detail-head">
          <div><strong id="recordDetailTitle">记录详情</strong><small id="recordDetailMeta"></small></div>
          <button id="closeRecordDetailBtn" type="button">关闭</button>
        </div>
        <div id="recordDetailBody" class="record-detail-body"></div>
      </div>`;
    document.body.appendChild(sheet);
    sheet.addEventListener("click", event => {
      if (event.target === sheet || event.target.closest("#closeRecordDetailBtn")) {
        closeRecordDetail();
        return;
      }
      const imgBtn = event.target.closest("[data-open-image-gallery]");
      if (imgBtn) {
        event.preventDefault();
        openImageGallery(imgBtn.dataset.openImageGallery, imgBtn.dataset.draft === "1", Number(imgBtn.dataset.galleryIndex || 0));
        return;
      }
      const open = event.target.closest("[data-open-attachment]");
      if (open && open.dataset.openAttachment) {
        event.preventDefault();
        openAttachmentUrl(open.dataset.openAttachment, {
          name: open.dataset.attachmentName || "附件",
          type: open.dataset.attachmentType || "",
          entryId: open.dataset.entryId || "",
          attachmentId: open.dataset.attachmentId || "",
          draft: open.dataset.draft || "0",
        });
      }
    });
    return sheet;
  }

  function closeRecordDetail() {
    document.getElementById("recordDetailSheet")?.classList.add("hidden");
  }

  function detailAttachmentPreview(att, item, imageIndex = -1) {
    const src = attachmentSrc(att, item.id);
    const previewSrc = att.previewDataUrl || att.editorPreviewUrl || src;
    const name = cleanDisplayText(att.name || att.file || "附件");
    const meta = `${cleanDisplayText(att.type || "文件")} · ${formatBytes(att.size)}`;
    const draftFlag = item.draft ? "1" : "0";
    if (isImage(att)) {
      return `<button class="detail-image-thumb" type="button" data-open-image-gallery="${escapeHtml(item.id)}" data-draft="${draftFlag}" data-gallery-index="${imageIndex}">
        ${previewSrc ? `<img src="${escapeHtml(previewSrc)}" alt="${escapeHtml(name)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'detail-file-icon',textContent:'IMG'}))">` : `<span class="detail-file-icon">IMG</span>`}
        <span><strong>${escapeHtml(name)}</strong><small>第 ${imageIndex + 1} 张 · 点击查看</small></span>
      </button>`;
    }
    if (isVideo(att)) {
      return `<button class="detail-file-row" type="button" ${patchedAttachmentData(att, item, `data-draft="${draftFlag}"`)}><span class="detail-file-icon">VID</span><span><strong>${escapeHtml(name)}</strong><small>${meta} · 点击播放</small></span></button>`;
    }
    if (isAudio(att)) {
      return `<button class="detail-file-row" type="button" ${patchedAttachmentData(att, item, `data-draft="${draftFlag}"`)}><span class="detail-file-icon audio">AUD</span><span><strong>${escapeHtml(name)}</strong><small>${meta} · 点击播放</small></span></button>`;
    }
    return `<button class="detail-file-row" type="button" ${patchedAttachmentData(att, item, `data-draft="${draftFlag}"`)}><span class="detail-file-icon">${attachmentIcon(att)}</span><span><strong>${escapeHtml(name)}</strong><small>${meta} · 点击预览</small></span></button>`;
  }

  function openRecordDetail(id, draft = false) {
    const raw = findItem(id, draft);
    if (!raw) return toast("记录不存在");
    const item = normalizeItem(raw, draft);
    const sheet = ensureRecordDetailSheet();
    const title = sheet.querySelector("#recordDetailTitle");
    const meta = sheet.querySelector("#recordDetailMeta");
    const body = sheet.querySelector("#recordDetailBody");
    const images = imageAttachments(item);
    const attachmentsHtml = (item.attachments || []).length
      ? (item.attachments || []).map(att => {
          const idx = isImage(att) ? images.findIndex(img => sameAttachment(img, att)) : -1;
          return detailAttachmentPreview(att, item, idx < 0 ? 0 : idx);
        }).join("")
      : `<p class="hint">这条记录没有附件</p>`;
    title.textContent = cleanDisplayText(item.title || "未命名记录");
    meta.textContent = `保存日期：${entryDateKey(item)} · ${typeText(item.type)} · ${item.attachments?.length || 0} 个附件`;
    body.innerHTML = `
      <section class="record-detail-section">
        <p class="record-detail-content">${linkifyText(item.content || "没有正文内容")}</p>
      </section>
      <section class="record-detail-section">
        <h3>附件</h3>
        <div class="record-detail-attachments">${attachmentsHtml}</div>
      </section>`;
    sheet.classList.remove("hidden");
  }

  const originalBindEvents = bindEvents;
  let patchEventsBound = false;
  bindEvents = function patchedBindEvents() {
    originalBindEvents();
    ensureRecordDetailSheet();
    if (patchEventsBound) return;
    patchEventsBound = true;

    els.calendarOpenBtn?.addEventListener("click", openCalendar);
    els.closeCalendarBtn?.addEventListener("click", () => els.calendarPopover?.classList.add("hidden"));
    els.applyDateFilterBtn?.addEventListener("click", () => applyDateFilter());
    els.jumpTodayBtn?.addEventListener("click", () => applyDateFilter(today()));
    els.clearCalendarDateBtn?.addEventListener("click", () => { state.dateFilter = ""; els.calendarPopover?.classList.add("hidden"); render(); });
    els.clearDateFilterBtn?.addEventListener("click", clearDateFilters);
    els.batchModeBtn?.addEventListener("click", () => enterBatchMode());
    els.exitBatchBtn?.addEventListener("click", exitBatchMode);
    els.selectAllBtn?.addEventListener("click", selectAllVisible);
    els.favoriteSelectedBtn?.addEventListener("click", batchFavoriteSelected);
    els.deleteSelectedBtn?.addEventListener("click", batchDeleteSelected);
    els.settingsBtn?.addEventListener("click", () => els.settingsPopover?.classList.remove("hidden"));
    els.closeSettingsBtn?.addEventListener("click", () => els.settingsPopover?.classList.add("hidden"));
    els.settingsThemeSelect?.addEventListener("change", () => applyTheme(els.settingsThemeSelect.value));
    els.refreshWeatherBtn?.addEventListener("click", () => refreshLocationWeather());
    els.imagePrevBtn?.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      if (els.imagePrevBtn.getAttribute("aria-disabled") !== "true") moveImageGallery(-1);
    });
    els.imageNextBtn?.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      if (els.imageNextBtn.getAttribute("aria-disabled") !== "true") moveImageGallery(1);
    });
    els.markupToolBtns?.forEach(btn => btn.addEventListener("click", () => setMarkupTool(btn.dataset.markupTool)));
    els.clearMarkupBtn?.addEventListener("click", () => { imageEditor.strokes = []; imageEditor.current = null; imageEditor.selectedStroke = null; imageEditor.draggingStroke = null; redrawImage(); });

    els.closeImageViewerBtn?.addEventListener("click", closeImageViewer);
    els.closeVideoViewerBtn?.addEventListener("click", closeVideoViewer);
    els.closeAudioViewerBtn?.addEventListener("click", closeAudioViewer);
    els.closeDocViewerBtn?.addEventListener("click", closeDocViewer);
    els.imageBrightness?.addEventListener("input", redrawImage);
    els.imageContrast?.addEventListener("input", redrawImage);
    els.markupColor?.addEventListener("input", applySelectedTextStyle);
    els.markupSize?.addEventListener("input", applySelectedTextStyle);
    els.markupOpacity?.addEventListener("input", () => {
      if (imageEditor.selectedStroke) applySelectedTextStyle();
      else redrawImage();
    });
    els.undoMarkupBtn?.addEventListener("click", () => { imageEditor.strokes.pop(); redrawImage(); });
    els.saveMarkupBtn?.addEventListener("click", saveMarkup);
    ["pointerdown", "touchstart"].forEach(type => els.imageMarkupCanvas?.addEventListener(type, startMarkup, { passive: false }));
    ["pointermove", "touchmove"].forEach(type => els.imageMarkupCanvas?.addEventListener(type, moveMarkup, { passive: false }));
    ["pointerup", "pointerleave", "touchend", "touchcancel"].forEach(type => els.imageMarkupCanvas?.addEventListener(type, endMarkup));

    let longPressTimer = null;
    els.list.addEventListener("pointerdown", event => {
      const card = event.target.closest("[data-entry-card]");
      if (!card || event.target.closest("button,a,input,video,audio")) return;
      clearTimeout(longPressTimer);
      longPressTimer = setTimeout(() => enterBatchMode(card.dataset.entryCard), 520);
    });
    ["pointerup", "pointerleave", "pointercancel", "scroll"].forEach(type => els.list.addEventListener(type, () => clearTimeout(longPressTimer)));

    els.list.addEventListener("click", event => {
      const detail = event.target.closest("[data-open-record-detail]");
      if (detail) {
        event.preventDefault();
        event.stopPropagation();
        openRecordDetail(detail.dataset.openRecordDetail, detail.dataset.draft === "1");
        return;
      }
      const gallery = event.target.closest("[data-open-image-gallery]");
      if (gallery) {
        event.preventDefault();
        event.stopPropagation();
        openImageGallery(gallery.dataset.openImageGallery, gallery.dataset.draft === "1", Number(gallery.dataset.galleryIndex || 0));
        return;
      }
      const select = event.target.closest("[data-select-entry]");
      if (select) {
        if (!(state.selectedIds instanceof Set)) state.selectedIds = new Set();
        if (select.checked) state.selectedIds.add(select.dataset.selectEntry);
        else state.selectedIds.delete(select.dataset.selectEntry);
        updateBatchToolbar();
        return;
      }
      const fav = event.target.closest("[data-favorite]");
      if (fav) {
        event.preventDefault();
        toggleFavorite(fav.dataset.favorite, fav.dataset.draft === "1");
      }
    });



    // v6: 内容编辑工具（自动排序、清空、撤销、反撤销）
    const content = els.contentInput;
    const contentUndoStack = [];
    const contentRedoStack = [];
    let lastContentValue = content?.value || "";
    const pushContentUndo = () => {
      if (!content) return;
      const value = content.value || "";
      if (value === lastContentValue) return;
      contentUndoStack.push(lastContentValue);
      if (contentUndoStack.length > 80) contentUndoStack.shift();
      contentRedoStack.length = 0;
      lastContentValue = value;
    };
    content?.addEventListener("input", pushContentUndo);
    els.sortContentBtn?.addEventListener("click", () => {
      if (!content) return;
      const beforeSort = content.value || "";
      contentUndoStack.push(beforeSort);
      if (contentUndoStack.length > 80) contentUndoStack.shift();
      contentRedoStack.length = 0;
      const lines = content.value.split(/\n+/).map(s => s.trim()).filter(Boolean);
      const key = line => {
        const m = line.match(/(\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}|\d{1,2}[:：]\d{2}|\d+)/);
        return m ? m[0] : line;
      };
      lines.sort((a, b) => key(a).localeCompare(key(b), "zh-CN", { numeric: true, sensitivity: "base" }));
      content.value = lines.join("\n");
      lastContentValue = content.value;
      content.dispatchEvent(new Event("input", { bubbles: true }));
      toast("内容已自动排序");
    });
    els.clearContentBtn?.addEventListener("click", () => {
      if (!content || !content.value) return;
      if (!confirm("确定清空内容吗？")) return;
      contentUndoStack.push(content.value);
      contentRedoStack.length = 0;
      content.value = "";
      lastContentValue = "";
      content.dispatchEvent(new Event("input", { bubbles: true }));
      toast("内容已清空");
    });
    els.undoContentBtn?.addEventListener("click", () => {
      if (!content || !contentUndoStack.length) return;
      contentRedoStack.push(content.value);
      content.value = contentUndoStack.pop();
      lastContentValue = content.value;
      content.dispatchEvent(new Event("input", { bubbles: true }));
    });
    els.redoContentBtn?.addEventListener("click", () => {
      if (!content || !contentRedoStack.length) return;
      contentUndoStack.push(content.value);
      content.value = contentRedoStack.pop();
      lastContentValue = content.value;
      content.dispatchEvent(new Event("input", { bubbles: true }));
    });

    // v6: 顶部三个统计卡片点击跳转到历史/今日/收藏
    els.stats?.addEventListener("click", event => {
      const card = event.target.closest("[data-stat-jump]");
      if (!card) return;
      const target = card.dataset.statJump || "all";
      state.filter = target;
      state.dateFilter = "";
      els.tabs.forEach(tab => tab.classList.toggle("active", tab.dataset.filter === state.filter));
      showPage("records");
      render();
    });
    els.stats?.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const card = event.target.closest("[data-stat-jump]");
      if (card) card.click();
    });

    // v6: 天气卡片点击也刷新定位天气，按钮仍然可单独点击
    els.topWeather?.addEventListener("click", event => {
      if (event.target.closest("button")) return;
      refreshLocationWeather();
    });
    bindImagePanZoomOnce();

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") { closeAllViewers(); closeRecordDetail(); }
    });
  };



  /* ===== v7 final UX fixes: AI weather quality, media cover, audio/webm, pinch zoom, sync delete ===== */
  const originalIsAudioV7 = isAudio;
  const originalIsVideoV7 = isVideo;
  function recordingNameLike(att) {
    const name = String(att?.name || att?.file || att?.url || "").toLowerCase();
    const kind = String(att?.kind || att?.prefix || att?.fileKind || "").toLowerCase();
    return /(录音|recording|voice|audio|sound|microphone|mic)/i.test(name) || /(audio|voice|record)/i.test(kind);
  }
  isAudio = function isAudioV7(att) {
    const type = String(att?.type || "").toLowerCase();
    const name = String(att?.name || att?.file || att?.url || "").toLowerCase().split("?")[0];
    if (type.startsWith("audio/")) return true;
    if (recordingNameLike(att) && /\.(webm|mp4|m4a|aac|amr|3gp|wav|ogg|oga|opus|mp3|flac|caf|wma)$/i.test(name)) return true;
    return /\.(mp3|m4a|wav|ogg|oga|opus|amr|aac|flac|mpga|mpeg|wma|caf)$/i.test(name);
  };
  isVideo = function isVideoV7(att) {
    const type = String(att?.type || "").toLowerCase();
    const name = String(att?.name || att?.file || att?.url || "").toLowerCase().split("?")[0];
    if (isAudio(att)) return false;
    return type.startsWith("video/") || /\.(mp4|webm|mov|m4v|avi|mkv)$/i.test(name);
  };

  attachmentIcon = function attachmentIconV7(att) {
    if (isImage(att)) return "IMG";
    if (isAudio(att)) return "AUD";
    if (isVideo(att)) return "VID";
    const name = String(att?.name || att?.file || att?.url || "").toLowerCase();
    if (/\.pdf($|\?)/.test(name) || /pdf/i.test(att?.type || "")) return "PDF";
    if (/\.(docx?|wps)($|\?)/.test(name)) return "DOC";
    if (/\.(xlsx?|csv)($|\?)/.test(name)) return "XLS";
    if (/\.(pptx?)($|\?)/.test(name)) return "PPT";
    return "FILE";
  };

  function attachmentTypeCounts(item) {
    const counts = { image: 0, video: 0, audio: 0, doc: 0 };
    (item.attachments || []).forEach(att => {
      if (isImage(att)) counts.image += 1;
      else if (isAudio(att)) counts.audio += 1;
      else if (isVideo(att)) counts.video += 1;
      else counts.doc += 1;
    });
    return counts;
  }
  function attachmentSummaryText(item) {
    const c = attachmentTypeCounts(item);
    const parts = [];
    if (c.image) parts.push(`${c.image}个图片`);
    if (c.video) parts.push(`${c.video}个视频`);
    if (c.audio) parts.push(`${c.audio}个音频`);
    if (c.doc) parts.push(`${c.doc}个文档`);
    return parts.length ? parts.join(" ") : "无附件";
  }
  function firstCoverAttachment(item) {
    const img = (item.attachments || []).find(att => isImage(att) && attachmentSrc(att, item.id));
    if (img) return { att: img, kind: "image" };
    const vid = (item.attachments || []).find(att => isVideo(att) && attachmentSrc(att, item.id));
    return vid ? { att: vid, kind: "video" } : null;
  }

  renderNoteAttachmentsPatched = function renderNoteAttachmentsPatchedV7(item, coverAtt = null) {
    const rows = [];
    const atts = (item.attachments || []).filter(att => {
      if (isImage(att)) return false;
      if (coverAtt && sameAttachment(att, coverAtt)) return false;
      return true;
    }).slice(0, 6);
    for (const att of atts) {
      const src = attachmentSrc(att, item.id);
      const name = escapeHtml(att.name || att.file || "附件");
      const data = patchedAttachmentData(att, item);
      if (isAudio(att) && src) {
        rows.push(`<button class="audio-card" type="button" ${data} aria-label="播放音频"><span class="file-mini-icon">AUD</span><span><strong>${name}</strong><small>${formatBytes(att.size)} · 点击播放</small></span></button>`);
      } else if (isVideo(att) && src) {
        rows.push(`<button class="video-card" type="button" ${data} aria-label="打开视频"><video src="${escapeHtml(src)}" data-playable-attachment="${escapeHtml(src)}" data-attachment-name="${name}" preload="metadata" muted playsinline></video><span class="play-badge">▶</span></button>`);
      } else {
        rows.push(`<button class="doc-card" type="button" ${data} ${src ? "" : "disabled"}><span class="file-mini-icon">${attachmentIcon(att)}</span><span><strong>${name}</strong><small>${escapeHtml(att.type || "文档")} · ${formatBytes(att.size)}</small></span></button>`);
      }
    }
    return rows.length ? `<div class="note-attachments">${rows.join("")}</div>` : "";
  };

  renderNoteCard = function renderNoteCardV7(item) {
    const cover = firstCoverAttachment(item);
    const c = cover ? coverInfo(cover.att, item) : null;
    const hasCover = Boolean(c?.raw);
    const coverClass = hasCover ? `has-cover ${cover.kind === "video" ? "has-video-cover" : "has-image-cover"} ${c.ready ? "cover-ready" : "cover-loading"}` : "";
    let coverMedia = "";
    if (hasCover && cover.kind === "video") {
      coverMedia = `<video class="note-bg-img note-bg-video" src="${escapeHtml(c.raw)}" data-auth-src="${c.auth ? escapeHtml(c.raw) : ""}" muted playsinline preload="metadata" onloadeddata="this.closest('.note')&&this.closest('.note').classList.add('cover-ready')" onerror="this.closest('.note')&&this.closest('.note').classList.add('cover-missing')"></video><span class="video-cover-badge">▶</span>`;
    } else if (hasCover) {
      coverMedia = `<img class="note-bg-img" src="${escapeHtml(c.img)}" data-auth-src="${c.auth ? escapeHtml(c.raw) : ""}" alt="" loading="lazy" onerror="this.closest('.note')&&this.closest('.note').classList.add('cover-missing')">`;
    }
    const selected = state.selectedIds?.has(item.id);
    const checkbox = state.selectionMode ? `<input class="note-select" type="checkbox" data-select-entry="${escapeHtml(item.id)}" ${selected ? "checked" : ""} aria-label="选择记录">` : "";
    const recognized = item.recognizedAt ? `<span>识别时间：${escapeHtml(String(item.recognizedAt).slice(0, 16))}</span>` : "";
    const actions = hasCover ? `
      <div class="note-actions cover-actions">
        <button type="button" class="transparent-action" data-open-record-detail="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">查看详情</button>
        <button type="button" data-edit="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">编辑</button>
        <button type="button" class="favorite-btn ${item.favorite ? "active" : ""}" data-favorite="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">${item.favorite ? "★" : "☆"}</button>
        <button type="button" class="danger" data-remove="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">删除</button>
      </div>` : `
      <div class="note-actions">
        <button type="button" data-open-record-detail="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">查看详情</button>
        <button type="button" data-edit="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">${item.draft ? "继续编辑" : "编辑"}</button>
        <button type="button" class="favorite-btn ${item.favorite ? "active" : ""}" data-favorite="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">${item.favorite ? "★" : "☆"}</button>
        <button type="button" class="danger" data-remove="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">删除</button>
      </div>`;
    return `
      <article class="note record-card ${item.draft ? "draft" : ""} ${coverClass} ${item.type === "task" ? `task ${item.status === "done" ? "done" : ""}` : ""}" data-entry-card="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">
        ${coverMedia}
        <div class="note-head ${state.selectionMode ? "batchable" : ""}">
          ${checkbox}
          <div>
            <h3>${escapeHtml(item.title || "未命名记录")}</h3>
            <p class="note-meta-line">保存日期：${escapeHtml(entryDateKey(item))}${item.date && item.date !== entryDateKey(item) ? ` · 记录日期：${escapeHtml(item.date)}` : ""}${item.type === "task" ? ` · ${statusText(item.status)}` : ""}</p>
          </div>
          <span class="note-tag">${item.draft ? "草稿" : typeText(item.type)}</span>
        </div>
        <p>${linkifyText(item.content || "点击编辑继续补充内容")}</p>
        ${renderNoteAttachmentsPatched(item, cover?.att)}
        <div class="note-meta"><span>更新：${formatTime(item.updatedAt)}</span><span>${attachmentSummaryText(item)}</span>${recognized}</div>
        ${actions}
      </article>`;
  };

  const originalHydrateCardCoversV7 = hydrateCardCovers;
  hydrateCardCovers = async function hydrateCardCoversV7() {
    await originalHydrateCardCoversV7();
    document.querySelectorAll(".note-bg-video[data-auth-src]").forEach(async video => {
      const raw = video.dataset.authSrc;
      if (!raw || video.dataset.loading === "1" || video.dataset.ready === "1") return;
      video.dataset.loading = "1";
      const card = video.closest(".note");
      try {
        const objectUrl = await playableAttachmentUrl(raw);
        video.onloadeddata = () => {
          card?.classList.add("cover-ready");
          card?.classList.remove("cover-loading");
          video.dataset.ready = "1";
        };
        video.onerror = () => {
          card?.classList.remove("cover-ready");
          card?.classList.add("cover-missing");
        };
        video.src = objectUrl;
        video.load();
      } catch {
        card?.classList.remove("cover-ready", "cover-loading");
        card?.classList.add("cover-missing");
        video.dataset.loading = "0";
      }
    });
  };

  const originalRenderAttachmentsV7 = renderAttachments;
  renderAttachments = function renderAttachmentsV7() {
    els.attachmentList.innerHTML = state.attachments.map(att => {
      const openSrc = attachmentSrc(att, state.editingId);
      const previewSrc = att.previewDataUrl || att.editorPreviewUrl || openSrc;
      let preview = `<div class="file-icon">${isAudio(att) ? "AUD" : isVideo(att) ? "VID" : "FILE"}</div>`;
      if (isImage(att) && previewSrc) preview = `<img src="${escapeHtml(previewSrc)}" alt="${escapeHtml(att.name || "图片")}">`;
      if (isAudio(att)) preview = `<div class="file-icon audio-icon">AUD</div>`;
      else if (isVideo(att) && previewSrc) preview = `<video src="${escapeHtml(previewSrc)}" muted playsinline preload="metadata"></video><span class="attachment-play-dot">▶</span>`;
      return `
        <div class="attachment">
          <button class="attachment-preview-button" type="button" data-open-attachment="${escapeHtml(openSrc || previewSrc || "")}" data-attachment-name="${escapeHtml(att.name || "附件")}" data-attachment-type="${escapeHtml(att.type || "")}" ${(openSrc || previewSrc) ? "" : "disabled"}>${preview}</button>
          <div><strong>${escapeHtml(att.name || "附件")}</strong><small>${escapeHtml(att.type || "文件")} · ${formatBytes(att.size)} · 已添加</small></div>
          <button type="button" data-remove-attachment="${escapeHtml(att.id)}">×</button>
        </div>
      `;
    }).join("");
  };

  detailAttachmentPreview = function detailAttachmentPreviewV7(att, item, imageIndex = -1) {
    const src = attachmentSrc(att, item.id);
    const previewSrc = att.previewDataUrl || att.editorPreviewUrl || src;
    const name = cleanDisplayText(att.name || att.file || "附件");
    const meta = `${cleanDisplayText(att.type || "文件")} · ${formatBytes(att.size)}`;
    const draftFlag = item.draft ? "1" : "0";
    if (isImage(att)) {
      return `<button class="detail-image-thumb" type="button" data-open-image-gallery="${escapeHtml(item.id)}" data-draft="${draftFlag}" data-gallery-index="${imageIndex}">
        ${previewSrc ? `<img src="${escapeHtml(previewSrc)}" alt="${escapeHtml(name)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'detail-file-icon',textContent:'IMG'}))">` : `<span class="detail-file-icon">IMG</span>`}
        <span><strong>${escapeHtml(name)}</strong><small>第 ${imageIndex + 1} 张 · 点击查看</small></span>
      </button>`;
    }
    if (isAudio(att)) {
      return `<button class="detail-file-row" type="button" ${patchedAttachmentData(att, item, `data-draft="${draftFlag}"`)}><span class="detail-file-icon audio">AUD</span><span><strong>${escapeHtml(name)}</strong><small>${meta} · 点击播放</small></span></button>`;
    }
    if (isVideo(att)) {
      return `<button class="detail-file-row" type="button" ${patchedAttachmentData(att, item, `data-draft="${draftFlag}"`)}><span class="detail-file-icon">VID</span><span><strong>${escapeHtml(name)}</strong><small>${meta} · 点击播放</small></span></button>`;
    }
    return `<button class="detail-file-row" type="button" ${patchedAttachmentData(att, item, `data-draft="${draftFlag}"`)}><span class="detail-file-icon">${attachmentIcon(att)}</span><span><strong>${escapeHtml(name)}</strong><small>${meta} · 点击预览</small></span></button>`;
  };

  openAttachmentUrl = async function openAttachmentUrlV7(src, att = {}) {
    if (!src) return;
    try {
      setWorking("正在打开附件...");
      const url = await playableAttachmentUrl(src);
      const name = att.name || decodeURIComponent(String(src).split("/").pop() || "附件");
      const payload = { ...att, name, url };
      if (isImage(payload)) {
        const entryId = payload.entryId || payload.entryID || "";
        if (entryId) {
          const gallery = getEntryImageGallery(entryId, payload.draft === "1" || payload.draft === true);
          const idx = gallery.findIndex(g => (payload.attachmentId && g.att.id === payload.attachmentId) || g.src === src || g.src === payload.url || g.att.name === payload.name);
          await openImageGallery(entryId, payload.draft === "1" || payload.draft === true, idx >= 0 ? idx : 0);
        } else {
          openImageViewer(url, payload);
        }
      } else if (isAudio(payload)) openAudioViewer(url, payload);
      else if (isVideo(payload)) openVideoViewer(url, payload);
      else openDocViewer(url, payload, src);
      setStatus("附件已打开", true);
    } catch (error) {
      setStatus("附件打开失败，请确认电脑端在线并已同步", false);
      toast(error.message || "附件打开失败");
    }
  };

  function conciseWeatherAdvice(code, temp, feels, wind, rain, humidity = 0) {
    const c = Number(code);
    const t = Number(feels ?? temp ?? 0);
    const rainy = [51,53,55,61,63,65,80,81,82,95,96,99].includes(c) || Number(rain || 0) > 0;
    let wear = t >= 30 ? "短袖透气" : t <= 10 ? "厚外套" : t <= 18 ? "长袖外套" : "薄长袖";
    let act = rainy ? "带伞少户外" : Number(wind || 0) >= 28 ? "风大少骑车" : t >= 32 ? "避晒多补水" : "适合散步通勤";
    if (Number(humidity || 0) >= 80 && t >= 26 && !rainy) act = "闷热少久晒";
    return `${wear}，${act}。`;
  }
  weatherAdvice = conciseWeatherAdvice;
  aiWeatherAdvice = async function aiWeatherAdviceV7(location, current, localAdvice) {
    const base = normalizedBase();
    const fallback = conciseWeatherAdvice(current.weather_code, current.temperature_2m, current.apparent_temperature, current.wind_speed_10m, current.precipitation, current.relative_humidity_2m);
    if (!base) return fallback;
    try {
      const prompt = `只输出一句中文天气建议，16到24个汉字，不能写标题，不能出现“天气建议/出行建议/穿衣活动建议”，不能换行。必须直接给动作建议。示例：薄长袖出门，适合通勤散步。位置：${location}；天气：${weatherCodeText(current.weather_code)}；温度${Math.round(current.temperature_2m)}℃；体感${Math.round(current.apparent_temperature ?? current.temperature_2m)}℃；湿度${Math.round(current.relative_humidity_2m || 0)}%；风速${Math.round(current.wind_speed_10m || 0)}km/h；降水${Number(current.precipitation || 0)}mm。`;
      const result = await requestJson(`${base}/api/ai-topic`, { method: "POST", body: JSON.stringify({ title: "天气", content: prompt, type: "idea", attachments: [] }) });
      let advice = cleanDisplayText(result.summary || result.description || result.content || result.text || result.title || result.topic || "");
      advice = advice.replace(/^.*?(天气建议|出行建议|穿衣活动建议)[:：]?/g, "").replace(/\s+/g, "").trim();
      advice = advice.split(/[。！？\n]/)[0];
      const bad = !advice || advice.length < 8 || advice.length > 28 || /建议$/.test(advice) || /(天气建议|出行建议|穿衣活动建议|按.*安排|即可)/.test(advice);
      if (bad) return fallback;
      return `${advice}。`;
    } catch { return fallback; }
  };
  const originalRefreshWeatherV7 = refreshLocationWeather;
  refreshLocationWeather = async function refreshLocationWeatherV7() {
    try {
      setWeatherStatus("正在获取手机定位...");
      const pos = await getPosition();
      const lat = Number(pos.coords.latitude.toFixed(5));
      const lon = Number(pos.coords.longitude.toFixed(5));
      setWeatherStatus("已定位，正在联网获取天气...");
      const geoUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`;
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&timezone=auto`;
      const [geoRes, weatherRes] = await Promise.all([fetch(geoUrl), fetch(weatherUrl)]);
      const geo = await geoRes.json().catch(() => ({}));
      const weather = await weatherRes.json();
      const parts = [geo.city || geo.locality, geo.principalSubdivision, geo.countryName].filter(Boolean);
      const location = parts.length ? Array.from(new Set(parts)).join(" · ") : `纬度 ${lat}，经度 ${lon}`;
      const current = weather.current || {};
      const temp = Math.round(current.temperature_2m);
      const feels = Math.round(current.apparent_temperature ?? current.temperature_2m);
      const localAdvice = conciseWeatherAdvice(current.weather_code, temp, feels, current.wind_speed_10m, current.precipitation, current.relative_humidity_2m);
      setWeatherStatus("正在生成一句建议...");
      const advice = await aiWeatherAdvice(location, current, localAdvice);
      const summary = `${weatherCodeText(current.weather_code)} · ${temp}°C · 体感${feels}°C · ${advice}`;
      const payload = { location, summary, lat, lon, updatedAt: Date.now(), temp, feels, advice, aiAdvice: advice !== localAdvice };
      localStorage.setItem(weatherKey, JSON.stringify(payload));
      els.topWeather?.classList.remove("loading", "error");
      renderWeatherInfo();
    } catch (error) {
      els.topWeather?.classList.remove("loading");
      setWeatherStatus(error?.code === 1 ? "定位权限被拒绝，请在手机系统里允许定位权限" : `天气获取失败：${error.message || "请检查网络"}`, true);
    }
  };

  function applyImagePanZoomTransform() {
    if (!els.imageMarkupCanvas) return;
    const z = imageEditor.zoom || { scale: 1, x: 0, y: 0 };
    els.imageMarkupCanvas.style.transformOrigin = "center center";
    els.imageMarkupCanvas.style.transform = `translate(${z.x}px, ${z.y}px) scale(${z.scale})`;
  }
  function resetImagePanZoom() {
    imageEditor.zoom = { scale: 1, x: 0, y: 0 };
    imageEditor.gesture = null;
    applyImagePanZoomTransform();
  }
  const originalOpenImageViewerV7 = openImageViewer;
  openImageViewer = async function openImageViewerV7(src, att = {}, keepGallery = false) {
    await originalOpenImageViewerV7(src, att, keepGallery);
    resetImagePanZoom();
  };
  const originalCloseImageViewerV7 = closeImageViewer;
  closeImageViewer = function closeImageViewerV7() {
    resetImagePanZoom();
    originalCloseImageViewerV7();
  };
  function touchDistance(t1, t2) {
    return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  }
  function touchCenter(t1, t2) {
    return { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };
  }
  function bindImagePanZoomOnce() {
    const wrap = document.querySelector(".image-editor-wrap");
    if (!wrap || wrap.dataset.panZoomBound === "1") return;
    wrap.dataset.panZoomBound = "1";
    wrap.addEventListener("touchstart", event => {
      if (!els.imageLightbox || els.imageLightbox.classList.contains("hidden")) return;
      if (event.touches.length === 2) {
        event.preventDefault();
        const [a,b] = event.touches;
        imageEditor.gesture = { mode: "pinch", startDist: touchDistance(a,b), startScale: imageEditor.zoom?.scale || 1, startX: imageEditor.zoom?.x || 0, startY: imageEditor.zoom?.y || 0, center: touchCenter(a,b) };
      } else if (event.touches.length === 1 && (imageEditor.zoom?.scale || 1) > 1.02) {
        const t = event.touches[0];
        imageEditor.gesture = { mode: "pan", startClientX: t.clientX, startClientY: t.clientY, startX: imageEditor.zoom?.x || 0, startY: imageEditor.zoom?.y || 0 };
      }
    }, { passive: false });
    wrap.addEventListener("touchmove", event => {
      const g = imageEditor.gesture;
      if (!g) return;
      if (g.mode === "pinch" && event.touches.length === 2) {
        event.preventDefault();
        const [a,b] = event.touches;
        const scale = Math.max(1, Math.min(5, g.startScale * (touchDistance(a,b) / Math.max(1, g.startDist))));
        const ctr = touchCenter(a,b);
        imageEditor.zoom = { scale, x: g.startX + (ctr.x - g.center.x), y: g.startY + (ctr.y - g.center.y) };
        applyImagePanZoomTransform();
      } else if (g.mode === "pan" && event.touches.length === 1) {
        event.preventDefault();
        const t = event.touches[0];
        imageEditor.zoom = { scale: imageEditor.zoom?.scale || 1, x: g.startX + (t.clientX - g.startClientX), y: g.startY + (t.clientY - g.startClientY) };
        applyImagePanZoomTransform();
      }
    }, { passive: false });
    ["touchend", "touchcancel"].forEach(type => wrap.addEventListener(type, ev => { if ((ev.touches?.length || 0) === 0) imageEditor.gesture = null; }));
    wrap.addEventListener("dblclick", () => {
      const current = imageEditor.zoom?.scale || 1;
      imageEditor.zoom = current > 1.05 ? { scale: 1, x: 0, y: 0 } : { scale: 2, x: 0, y: 0 };
      applyImagePanZoomTransform();
    });
  }

  syncNow = async function syncNowV7() {
    let base = normalizedBase();
    if (!base) base = await discover();
    if (!base) return;
    saveConfig({ lastGoodUrl: base });
    try {
      setWorking("正在同步电脑...");
      const store = loadStore();
      const tombstoneIds = new Set((store.tombstones || []).map(t => t.id).filter(Boolean));
      store.entries = (store.entries || []).filter(item => !tombstoneIds.has(item.id));
      store.drafts = (store.drafts || []).filter(item => !tombstoneIds.has(item.id));
      await requestJson(`${base}/api/sync/push`, { method: "POST", body: JSON.stringify({ deviceId: deviceId(), entries: store.entries, drafts: store.drafts, tombstones: store.tombstones || [] }) });
      const after = await requestJson(`${base}/api/sync/pull?since=0`);
      const remoteEntries = (after.entries || []).filter(item => !tombstoneIds.has(item.id));
      const remoteDrafts = (after.drafts || []).filter(item => !tombstoneIds.has(item.id));
      store.entries = mergeByNewest(store.entries, remoteEntries, false).filter(item => !tombstoneIds.has(item.id));
      store.drafts = mergeByNewest(store.drafts, remoteDrafts, true).filter(item => !tombstoneIds.has(item.id));
      store.pendingIds = [];
      store.tombstones = [];
      store.syncedAt = nowMs();
      store.lastError = "";
      saveStore(store);
      setStatus("已连接电脑并同步完成", true);
      render();
      await hydrateRemoteAttachmentPreviews(loadStore().entries);
      toast("同步完成");
    } catch (err) {
      const store = loadStore();
      store.lastError = err.message || "sync_failed";
      saveStore(store);
      let connected = false;
      try {
        const r = await fetch(`${base}/api/discovery?t=${Date.now()}`, { cache: "no-store" });
        connected = r.ok;
      } catch {}
      if (connected) setStatus("电脑已连接，但记录同步失败；请检查同步接口和账号权限。", true);
      else setStatus("同步失败：请确认电脑端运行、同一 Wi-Fi、账号密码正确。", false);
      renderStats();
    }
  };




  /* ===== v8 requested fixes: compact location/weather, robust deletion sync, numbered list editor, 16:9 card meta ===== */
  const persistentDeletedKeyV8 = "chen-dushan-mobile-deleted-ids-v2";
  function readDeletedIdsV8() {
    try { return new Set(JSON.parse(localStorage.getItem(persistentDeletedKeyV8) || "[]")); }
    catch { return new Set(); }
  }
  function writeDeletedIdsV8(set) {
    try { localStorage.setItem(persistentDeletedKeyV8, JSON.stringify(Array.from(set || []))); } catch {}
  }
  function rememberDeletedIdV8(id) {
    if (!id) return;
    const set = readDeletedIdsV8();
    set.add(String(id));
    writeDeletedIdsV8(set);
  }
  const originalMarkDeletedV8 = markDeleted;
  markDeleted = function markDeletedV8(store, id, draft = false) {
    originalMarkDeletedV8(store, id, draft);
    rememberDeletedIdV8(id);
  };

  function stripChinaLocationSuffixV8(value) {
    return String(value || "")
      .replace(/中华人民共和国/g, "中国")
      .replace(/中国省|中国市/g, "中国")
      .replace(/(特别行政区|壮族自治区|回族自治区|维吾尔自治区|自治区|省|市|地区|盟)$/g, "")
      .replace(/\s+/g, "")
      .trim();
  }
  function formatLocationV8(geo, lat, lon) {
    const rawCity = geo.city || geo.locality || geo.localityInfo?.administrative?.find?.(x => /city|locality/i.test(x?.adminLevel || ""))?.name || "";
    const rawRegion = geo.principalSubdivision || geo.region || "";
    let country = geo.countryName || geo.countryCode || "";
    if (/CN|China|中华人民共和国|中国/i.test(country)) country = "中国";
    const parts = [rawCity, rawRegion, country].map(stripChinaLocationSuffixV8).filter(Boolean);
    const unique = [];
    for (const part of parts) {
      if (part && !unique.includes(part)) unique.push(part);
    }
    return unique.length ? unique.join(" · ") : `纬度${Number(lat).toFixed(2)} · 经度${Number(lon).toFixed(2)}`;
  }
  function compactAdviceV8(code, temp, feels, wind, rain, humidity = 0) {
    const t = Number(feels ?? temp ?? 22);
    const rainy = [51,53,55,61,63,65,80,81,82,95,96,99].includes(Number(code)) || Number(rain || 0) > 0;
    const windy = Number(wind || 0) >= 28;
    const humid = Number(humidity || 0) >= 80;
    let wear = t >= 31 ? "短袖透气" : t >= 24 ? "薄长袖" : t >= 16 ? "长袖外套" : t >= 8 ? "夹克保暖" : "厚外套保暖";
    let act = rainy ? "带伞通勤" : windy ? "少骑车" : t >= 32 ? "少暴晒" : humid && t >= 25 ? "少久晒" : "适合散步";
    return `${wear}，${act}。`;
  }
  function cleanAiAdviceV8(value, fallback) {
    let advice = cleanDisplayText(value || "").replace(/\s+/g, "");
    advice = advice.replace(/^.*?(天气建议|出行建议|穿衣活动建议|建议)[:：]?/g, "");
    advice = advice.split(/[。！？；;\n]/)[0] || "";
    advice = advice.replace(/(武汉|湖北|中国|阴雨天|晴天|多云天|雨天).*?(建议|适合)/g, "");
    const bad = !advice || advice.length < 6 || advice.length > 16 || /(天气建议|出行建议|穿衣活动建议|按.*安排|即可|多喝水注意休息|根据天气|建议$)/.test(advice);
    if (bad) return fallback;
    return advice.endsWith("。") ? advice : `${advice}。`;
  }
  aiWeatherAdvice = async function aiWeatherAdviceV8(location, current, localAdvice) {
    const base = normalizedBase();
    const fallback = compactAdviceV8(current.weather_code, current.temperature_2m, current.apparent_temperature, current.wind_speed_10m, current.precipitation, current.relative_humidity_2m);
    if (!base) return fallback;
    try {
      const prompt = `只输出一句中文，8到16个字，不要标题，不要地点，不要解释。必须同时包含穿衣和活动。格式示例：薄长袖，适合散步。天气${weatherCodeText(current.weather_code)}，温度${Math.round(current.temperature_2m)}，体感${Math.round(current.apparent_temperature ?? current.temperature_2m)}，湿度${Math.round(current.relative_humidity_2m || 0)}，风速${Math.round(current.wind_speed_10m || 0)}，降水${Number(current.precipitation || 0)}。`;
      const result = await requestJson(`${base}/api/ai-topic`, { method: "POST", body: JSON.stringify({ title: "天气", content: prompt, type: "idea", attachments: [] }) });
      return cleanAiAdviceV8(result.summary || result.description || result.content || result.text || result.title || result.topic || "", fallback);
    } catch { return fallback; }
  };
  renderWeatherInfo = function renderWeatherInfoV8() {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(weatherKey) || "null"); } catch {}
    if (cached && els.locationText && els.weatherText) {
      els.locationText.textContent = cached.location || "当前位置";
      els.weatherText.textContent = cached.summary || "天气已更新";
    }
  };
  refreshLocationWeather = async function refreshLocationWeatherV8() {
    try {
      setWeatherStatus("正在获取手机定位...");
      const pos = await getPosition();
      const lat = Number(pos.coords.latitude.toFixed(5));
      const lon = Number(pos.coords.longitude.toFixed(5));
      setWeatherStatus("已定位，正在联网获取天气...");
      const geoUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`;
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&timezone=auto`;
      const [geoRes, weatherRes] = await Promise.all([fetch(geoUrl), fetch(weatherUrl)]);
      const geo = await geoRes.json().catch(() => ({}));
      const weather = await weatherRes.json();
      const location = formatLocationV8(geo, lat, lon);
      const current = weather.current || {};
      const temp = Math.round(current.temperature_2m);
      const feels = Math.round(current.apparent_temperature ?? current.temperature_2m);
      const fallback = compactAdviceV8(current.weather_code, temp, feels, current.wind_speed_10m, current.precipitation, current.relative_humidity_2m);
      setWeatherStatus("正在生成一句建议...");
      const advice = await aiWeatherAdvice(location, current, fallback);
      const summary = `${weatherCodeText(current.weather_code)} · ${temp}°C · 体感${feels}°C · ${advice}`;
      localStorage.setItem(weatherKey, JSON.stringify({ location, summary, lat, lon, updatedAt: Date.now(), temp, feels, advice }));
      els.topWeather?.classList.remove("loading", "error");
      renderWeatherInfo();
    } catch (error) {
      els.topWeather?.classList.remove("loading");
      setWeatherStatus(error?.code === 1 ? "定位权限被拒绝，请在手机系统里允许定位权限" : `天气获取失败：${error.message || "请检查网络"}`, true);
    }
  };

  function buildTombstonesV8(store) {
    const now = nowMs();
    const map = new Map();
    for (const t of (store.tombstones || [])) {
      if (!t?.id) continue;
      const draft = Boolean(t.draft);
      map.set(`${draft ? "draft" : "entry"}:${String(t.id)}`, {
        ...t,
        id: String(t.id),
        draft,
        deletedAt: Number(t.deletedAt || t.updatedAt || now),
        updatedAt: Number(t.updatedAt || t.deletedAt || now),
        deleted: true,
        _deleted: true,
        deviceId: t.deviceId || deviceId()
      });
    }
    for (const id of readDeletedIdsV8()) {
      const key = `entry:${String(id)}`;
      if (!map.has(key)) map.set(key, { id: String(id), draft: false, deletedAt: now, updatedAt: now, deleted: true, _deleted: true, deviceId: deviceId() });
    }
    return Array.from(map.values());
  }
  function applyServerTombstonesV8(store, tombstones) {
    const list = Array.isArray(tombstones) ? tombstones : [];
    if (!list.length) return new Set();
    const deleted = new Set();
    for (const t of list) {
      if (!t?.id) continue;
      const id = String(t.id);
      deleted.add(id);
      if (t.draft) store.drafts = (store.drafts || []).filter(item => String(item.id) !== id);
      else store.entries = (store.entries || []).filter(item => String(item.id) !== id);
    }
    const map = new Map();
    for (const t of (store.tombstones || [])) {
      if (t?.id) map.set(`${t.draft ? "draft" : "entry"}:${String(t.id)}`, t);
    }
    for (const t of list) {
      if (t?.id) map.set(`${t.draft ? "draft" : "entry"}:${String(t.id)}`, { ...t, deleted: true, _deleted: true });
    }
    store.tombstones = Array.from(map.values());
    return deleted;
  }
  async function bestEffortDeletePushV8(base, tombstones) {
    if (!tombstones.length) return;
    try {
      await requestJson(`${base}/api/sync/delete`, { method: "POST", body: JSON.stringify({ deviceId: deviceId(), ids: tombstones.map(t => t.id), tombstones }) });
    } catch {}
  }
  syncNow = async function syncNowV8() {
    let base = normalizedBase();
    if (!base) base = await discover();
    if (!base) return;
    saveConfig({ lastGoodUrl: base });
    try {
      setWorking("正在同步电脑...");
      const store = loadStore();
      const localBefore = localStorage.getItem(storageKey);
      const tombstones = buildTombstonesV8(store);
      const deletedIds = new Set(tombstones.map(t => String(t.id)));
      store.entries = (store.entries || []).filter(item => !deletedIds.has(String(item.id)));
      store.drafts = (store.drafts || []).filter(item => !deletedIds.has(String(item.id)));
      await bestEffortDeletePushV8(base, tombstones);
      await requestJson(`${base}/api/sync/push`, {
        method: "POST",
        body: JSON.stringify({
          deviceId: deviceId(),
          entries: store.entries,
          drafts: store.drafts,
          tombstones,
          deletedIds: Array.from(deletedIds),
          deleteIds: Array.from(deletedIds),
          removedIds: Array.from(deletedIds),
        }),
      });
      const after = await requestJson(`${base}/api/sync/pull?since=0`);
      const serverDeletedIds = applyServerTombstonesV8(store, after.tombstones || []);
      for (const id of serverDeletedIds) deletedIds.add(String(id));
      const remoteReturnedDeleted = [...(after.entries || []), ...(after.drafts || [])].some(item => deletedIds.has(String(item?.id)) && !item?.deletedAt && !item?.deleted);
      const remoteEntries = (after.entries || []).filter(item => !deletedIds.has(String(item?.id)) && !item?.deletedAt && !item?.deleted);
      const remoteDrafts = (after.drafts || []).filter(item => !deletedIds.has(String(item?.id)) && !item?.deletedAt && !item?.deleted);
      store.entries = mergeByNewest(store.entries, remoteEntries, false).filter(item => !deletedIds.has(String(item.id)));
      store.drafts = mergeByNewest(store.drafts, remoteDrafts, true).filter(item => !deletedIds.has(String(item.id)));
      if (localStorage.getItem(storageKey) !== localBefore) {
        setStatus("同步期间有新编辑，已保留在手机，稍后再同步。", true);
        return;
      }
      store.pendingIds = [];
      store.tombstones = remoteReturnedDeleted ? buildTombstonesV8(store) : [];
      store.syncedAt = nowMs();
      store.lastError = remoteReturnedDeleted ? "delete_not_acknowledged" : "";
      saveStore(store);
      setStatus(remoteReturnedDeleted ? "电脑已连接，但电脑端删除未确认；手机已隐藏，将继续重试。" : "已连接电脑并同步完成", true);
      render();
      await hydrateRemoteAttachmentPreviews(loadStore().entries);
      toast(remoteReturnedDeleted ? "已在手机隐藏，电脑端删除会继续重试" : "同步完成");
    } catch (err) {
      const store = loadStore();
      store.lastError = err.message || "sync_failed";
      saveStore(store);
      let connected = false;
      try { const r = await fetch(`${base}/api/discovery?t=${Date.now()}`, { cache: "no-store" }); connected = r.ok; } catch {}
      const authFailed = err?.status === 401 || /HTTP 401/.test(String(err?.message || ""));
      setStatus(authFailed ? "账号或密码错误，请重新输入后同步。" : connected ? `电脑已连接，但记录同步失败：${err.message || "请检查接口权限"}` : "无法连接电脑端。请检查同步地址、电脑服务及手机网络。", authFailed ? false : connected);
      renderStats();
    }
  };

  renderNoteCard = function renderNoteCardV8(item) {
    const cover = firstCoverAttachment(item);
    const c = cover ? coverInfo(cover.att, item) : null;
    const hasCover = Boolean(c?.raw);
    const coverClass = hasCover ? `has-cover ${cover.kind === "video" ? "has-video-cover" : "has-image-cover"} ${c.ready ? "cover-ready" : "cover-loading"}` : "";
    let coverMedia = "";
    if (hasCover && cover.kind === "video") {
      coverMedia = `<video class="note-bg-img note-bg-video" src="${escapeHtml(c.raw)}" data-auth-src="${c.auth ? escapeHtml(c.raw) : ""}" muted playsinline preload="metadata" onloadeddata="this.closest('.note')&&this.closest('.note').classList.add('cover-ready')" onerror="this.closest('.note')&&this.closest('.note').classList.add('cover-missing')"></video><span class="video-cover-badge">▶</span>`;
    } else if (hasCover) {
      coverMedia = `<img class="note-bg-img" src="${escapeHtml(c.img)}" data-auth-src="${c.auth ? escapeHtml(c.raw) : ""}" alt="" loading="lazy" onerror="this.closest('.note')&&this.closest('.note').classList.add('cover-missing')">`;
    }
    const selected = state.selectedIds?.has(item.id);
    const checkbox = state.selectionMode ? `<input class="note-select" type="checkbox" data-select-entry="${escapeHtml(item.id)}" ${selected ? "checked" : ""} aria-label="选择记录">` : "";
    const recognized = item.recognizedAt ? `<span>识别：${escapeHtml(String(item.recognizedAt).slice(0, 16))}</span>` : "";
    const actions = `
      <div class="note-actions ${hasCover ? "cover-actions" : ""}">
        <button type="button" class="transparent-action" data-open-record-detail="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">查看详情</button>
        <button type="button" data-edit="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">${item.draft ? "继续编辑" : "编辑"}</button>
        <button type="button" class="favorite-btn ${item.favorite ? "active" : ""}" data-favorite="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">${item.favorite ? "★" : "☆"}</button>
        <button type="button" class="danger" data-remove="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">删除</button>
      </div>`;
    return `
      <article class="note record-card ${item.draft ? "draft" : ""} ${coverClass} ${item.type === "task" ? `task ${item.status === "done" ? "done" : ""}` : ""}" data-entry-card="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">
        ${coverMedia}
        <div class="note-head ${state.selectionMode ? "batchable" : ""}">
          ${checkbox}
          <div>
            <h3>${escapeHtml(item.title || "未命名记录")}</h3>
            <p class="note-meta-line">保存日期：${escapeHtml(entryDateKey(item))}${item.date && item.date !== entryDateKey(item) ? ` · 记录日期：${escapeHtml(item.date)}` : ""}${item.type === "task" ? ` · ${statusText(item.status)}` : ""}</p>
          </div>
          <span class="note-tag">${item.draft ? "草稿" : typeText(item.type)}</span>
        </div>
        <p>${linkifyText(item.content || "点击编辑继续补充内容")}</p>
        ${renderNoteAttachmentsPatched(item, cover?.att)}
        <div class="note-meta"><span>更新：${formatTime(item.updatedAt)}</span><span>${attachmentSummaryText(item)}</span>${recognized}</div>
        ${actions}
      </article>`;
  };

  function enableAutoNumberingV8(content) {
    if (!content) return;
    state.autoNumbering = true;
    els.sortContentBtn?.classList.add("active-numbering");
    if (els.sortContentBtn) els.sortContentBtn.textContent = "自动编号中";
    if (!content.value.trim()) {
      content.value = "1. ";
      content.focus();
      content.setSelectionRange(content.value.length, content.value.length);
      content.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
  const originalBindEventsV8 = bindEvents;
  bindEvents = function bindEventsV8() {
    originalBindEventsV8();
    const content = els.contentInput;
    els.sortContentBtn?.addEventListener("click", event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      enableAutoNumberingV8(content);
      toast("已开启自动编号，回车自动生成下一条");
    }, true);
    content?.addEventListener("keydown", event => {
      if (!state.autoNumbering || event.key !== "Enter") return;
      const value = content.value || "";
      const start = content.selectionStart || 0;
      const before = value.slice(0, start);
      const currentLine = before.split("\n").pop() || "";
      const m = currentLine.match(/^\s*(\d+)[\.、]\s/);
      if (!m) return;
      event.preventDefault();
      const next = Number(m[1]) + 1;
      const insert = `\n${next}. `;
      const end = content.selectionEnd || start;
      content.value = value.slice(0, start) + insert + value.slice(end);
      const pos = start + insert.length;
      content.setSelectionRange(pos, pos);
      content.dispatchEvent(new Event("input", { bubbles: true }));
    }, true);
  };


  /* ===== v9 refinements: history UI, clickable cover media, card typography ===== */
  Object.assign(els, {
    historyHeading: document.getElementById("historyHeading"),
    historyCountText: document.getElementById("historyCountText"),
    historyPrevDateBtn: document.getElementById("historyPrevDateBtn"),
    historyCurrentDateBtn: document.getElementById("historyCurrentDateBtn"),
    historyNextDateBtn: document.getElementById("historyNextDateBtn"),
  });

  function cnWeekdayV9(date) {
    return ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][date.getDay()];
  }
  function formatHistoryDateV9(value) {
    if (!value) return "全部日期";
    const d = new Date(`${String(value).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日${cnWeekdayV9(d)}`;
  }
  function shiftHistoryDateV9(delta) {
    const base = state.dateFilter || today();
    const d = new Date(`${base}T00:00:00`);
    d.setDate(d.getDate() + delta);
    state.dateFilter = d.toISOString().slice(0, 10);
    if (els.calendarDateInput) els.calendarDateInput.value = state.dateFilter;
    render();
  }
  function updateHistoryHeaderV9() {
    if (!els.historyHeading && !els.historyCurrentDateBtn) return;
    let count = 0;
    try { count = filteredItems().length; } catch {}
    const filterName = state.filter === "favorite" ? "收藏" : state.filter === "draft" ? "草稿" : state.filter === "task" ? "事项" : state.filter === "idea" ? "灵感" : state.filter === "diary" ? "日记" : state.filter === "today" ? "今日" : "历史";
    const dateLabel = state.dateFilter ? `${formatHistoryDateV9(state.dateFilter)}记录` : `${filterName}记录`;
    if (els.historyHeading) els.historyHeading.textContent = dateLabel;
    if (els.historyCountText) els.historyCountText.textContent = `${count}条`;
    if (els.historyCurrentDateBtn) els.historyCurrentDateBtn.textContent = state.dateFilter ? formatHistoryDateV9(state.dateFilter) : "全部日期";
    if (els.batchModeBtn) els.batchModeBtn.textContent = state.selectionMode ? "退出选择" : "选择记录";
  }

  function renderNoteAttachmentsPatchedV9(item, coverAtt = null) {
    // 卡片背景已经负责媒体视觉展示，卡片内不再叠加附件块；详情页负责展示全部附件。
    const atts = (item.attachments || []).filter(att => {
      if (sameAttachment(att, coverAtt)) return false;
      if (isImage(att)) return false;
      return true;
    }).slice(0, 4);
    const rows = [];
    for (const att of atts) {
      const src = attachmentSrc(att, item.id);
      const name = escapeHtml(att.name || att.file || "附件");
      const data = patchedAttachmentData(att, item);
      if (isAudio(att) && src) {
        rows.push(`<button class="audio-card" type="button" ${data} aria-label="播放音频"><span class="file-mini-icon">AUD</span><span><strong>${name}</strong><small>${formatBytes(att.size)} · 点击播放</small></span></button>`);
      } else if (isVideo(att) && src) {
        rows.push(`<button class="video-card" type="button" ${data} aria-label="打开视频"><video src="${escapeHtml(src)}" data-playable-attachment="${escapeHtml(src)}" data-attachment-name="${name}" preload="metadata" muted playsinline></video><span class="play-badge">▶</span></button>`);
      } else {
        rows.push(`<button class="doc-card" type="button" ${data} ${src ? "" : "disabled"}><span class="file-mini-icon">${attachmentIcon(att)}</span><span><strong>${name}</strong><small>${escapeHtml(att.type || "文档")} · ${formatBytes(att.size)}</small></span></button>`);
      }
    }
    return rows.length ? `<div class="note-attachments">${rows.join("")}</div>` : "";
  }
  renderNoteAttachmentsPatched = renderNoteAttachmentsPatchedV9;

  renderNoteCard = function renderNoteCardV9(item) {
    const cover = firstCoverAttachment(item);
    const c = cover ? coverInfo(cover.att, item) : null;
    const hasCover = Boolean(c?.raw);
    const coverClass = hasCover ? `has-cover ${cover.kind === "video" ? "has-video-cover" : "has-image-cover"} ${c.ready ? "cover-ready" : "cover-loading"}` : "";
    const imageIndex = cover?.kind === "image" ? Math.max(0, imageAttachments(item).findIndex(img => sameAttachment(img, cover.att))) : 0;
    const selected = state.selectedIds?.has(item.id);
    const checkbox = state.selectionMode ? `<input class="note-select" type="checkbox" data-select-entry="${escapeHtml(item.id)}" ${selected ? "checked" : ""} aria-label="选择记录">` : "";
    const recognized = item.recognizedAt ? `<span>识别：${escapeHtml(String(item.recognizedAt).slice(0, 16))}</span>` : "";
    let coverMedia = "";
    if (hasCover && cover.kind === "video") {
      coverMedia = `<video class="note-bg-img note-bg-video" src="${escapeHtml(c.raw)}" data-auth-src="${c.auth ? escapeHtml(c.raw) : ""}" muted playsinline preload="metadata" onloadeddata="this.closest('.note')&&this.closest('.note').classList.add('cover-ready')" onerror="this.closest('.note')&&this.closest('.note').classList.add('cover-missing')"></video><button class="video-cover-play" type="button" data-cover-play="1" data-cover-src="${escapeHtml(c.raw)}" data-attachment-name="${escapeHtml(cover.att?.name || cover.att?.file || "视频")}" data-attachment-type="${escapeHtml(cover.att?.type || "video/mp4")}" aria-label="播放视频">▶</button>`;
    } else if (hasCover) {
      coverMedia = `<img class="note-bg-img" src="${escapeHtml(c.img)}" data-auth-src="${c.auth ? escapeHtml(c.raw) : ""}" alt="" loading="lazy" onerror="this.closest('.note')&&this.closest('.note').classList.add('cover-missing')">`;
    }
    const actions = `
      <div class="note-actions ${hasCover ? "cover-actions" : ""}">
        <button type="button" class="transparent-action" data-open-record-detail="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">查看详情</button>
        <button type="button" data-edit="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">${item.draft ? "继续编辑" : "编辑"}</button>
        <button type="button" class="favorite-btn ${item.favorite ? "active" : ""}" data-favorite="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">${item.favorite ? "★" : "☆"}</button>
        <button type="button" class="danger" data-remove="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}">删除</button>
      </div>`;
    return `
      <article class="note record-card ${item.draft ? "draft" : ""} ${coverClass} ${item.type === "task" ? `task ${item.status === "done" ? "done" : ""}` : ""}" data-entry-card="${escapeHtml(item.id)}" data-draft="${item.draft ? "1" : "0"}" data-cover-kind="${hasCover ? escapeHtml(cover.kind) : ""}" data-cover-src="${hasCover ? escapeHtml(c.raw) : ""}" data-cover-gallery-index="${imageIndex}">
        ${coverMedia}
        <div class="note-head ${state.selectionMode ? "batchable" : ""}">
          ${checkbox}
          <div class="note-title-block">
            <h3>${escapeHtml(item.title || "未命名记录")}</h3>
            <p class="note-meta-line">保存日期：${escapeHtml(entryDateKey(item))}${item.date && item.date !== entryDateKey(item) ? ` · 记录日期：${escapeHtml(item.date)}` : ""}${item.type === "task" ? ` · ${statusText(item.status)}` : ""}</p>
          </div>
          <span class="note-tag">${item.draft ? "草稿" : typeText(item.type)}</span>
        </div>
        <p>${linkifyText(item.content || "点击编辑继续补充内容")}</p>
        ${renderNoteAttachmentsPatched(item, cover?.att)}
        <div class="note-meta"><span>更新：${formatTime(item.updatedAt)}</span><span>${attachmentSummaryText(item)}</span>${recognized}</div>
        ${actions}
      </article>`;
  };

  const renderBeforeV9 = render;
  render = function renderV9() {
    renderBeforeV9();
    updateHistoryHeaderV9();
  };

  const bindBeforeV9 = bindEvents;
  bindEvents = function bindEventsV9() {
    bindBeforeV9();
    els.historyPrevDateBtn?.addEventListener("click", () => shiftHistoryDateV9(-1));
    els.historyNextDateBtn?.addEventListener("click", () => shiftHistoryDateV9(1));
    els.historyCurrentDateBtn?.addEventListener("click", () => {
      if (state.dateFilter) {
        state.dateFilter = "";
      } else {
        state.dateFilter = today();
      }
      if (els.calendarDateInput) els.calendarDateInput.value = state.dateFilter || today();
      render();
    });
    els.list?.addEventListener("click", event => {
      const directPlay = event.target.closest("[data-cover-play]");
      if (directPlay) {
        event.preventDefault();
        event.stopPropagation();
        openAttachmentUrl(directPlay.dataset.coverSrc, {
          name: directPlay.dataset.attachmentName || "视频",
          type: directPlay.dataset.attachmentType || "video/mp4",
        });
        return;
      }
      if (event.target.closest("button,a,input,select,textarea,label,.note-actions,.cover-actions,[data-open-attachment],[data-edit],[data-remove],[data-favorite],[data-open-record-detail]")) return;
      const card = event.target.closest(".note.has-cover[data-entry-card]");
      if (!card) return;
      const draft = card.dataset.draft === "1";
      if (card.dataset.coverKind === "image") {
        event.preventDefault();
        event.stopPropagation();
        openImageGallery(card.dataset.entryCard, draft, Number(card.dataset.coverGalleryIndex || 0));
      } else if (card.dataset.coverKind === "video" && card.dataset.coverSrc) {
        event.preventDefault();
        event.stopPropagation();
        openAttachmentUrl(card.dataset.coverSrc, { name: "视频", type: "video/mp4" });
      }
    }, true);
  };

  const originalRestore = restore;
  restore = function patchedRestore() {
    applyTheme(localStorage.getItem(themeKey) || "system");
    originalRestore();
    renderWeatherInfo();
  };

  applyTheme(localStorage.getItem(themeKey) || "system");
  if (window.matchMedia?.("(prefers-color-scheme: dark)")?.addEventListener) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => applyTheme(localStorage.getItem(themeKey) || "system"));
  }

  if (!window.__syncnotesMobileStarted) {
    window.__syncnotesMobileStarted = true;
    restore();
  }
})();

/* ===== AI provider override: do not depend on desktop sync service ===== */
(function () {
  const AI_PROVIDER_KEY = "chen-dushan-mobile-ai-provider-v1";
  const $ = id => document.getElementById(id);

  function normalizeAiConfig(raw = {}) {
    return {
      baseUrl: String(raw.baseUrl || raw.AI_BASE_URL || "").trim().replace(/\/+$/, ""),
      apiKey: String(raw.apiKey || raw.AI_API_KEY || ""),
      textModel: String(raw.textModel || raw.AI_TEXT_MODEL || raw.AI_MODEL || raw.model || "").trim(),
      visionModel: String(raw.visionModel || raw.AI_VISION_MODEL || raw.textModel || raw.AI_TEXT_MODEL || raw.AI_MODEL || raw.model || "").trim(),
      audioModel: String(raw.audioModel || raw.AI_AUDIO_MODEL || "").trim()
    };
  }

  function readJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch { return {}; }
  }

  function saveAiConfig(cfg) {
    const next = normalizeAiConfig(cfg);
    if (!next.baseUrl || !next.apiKey || !next.textModel) return null;
    localStorage.setItem(AI_PROVIDER_KEY, JSON.stringify({ ...next, importedAt: Date.now() }));
    return next;
  }

  async function bundledAiConfig() {
    try {
      const res = await fetch("./mobile-ai-bootstrap.json", { cache: "no-store" });
      if (!res.ok) return null;
      const cfg = normalizeAiConfig(await res.json());
      return cfg.baseUrl && cfg.apiKey && cfg.textModel ? cfg : null;
    } catch {
      return null;
    }
  }

  async function ensureAiConfig() {
    const local = normalizeAiConfig(readJson(AI_PROVIDER_KEY));
    if (local.baseUrl && local.apiKey && local.textModel) return local;
    const bundled = await bundledAiConfig();
    if (bundled) return saveAiConfig(bundled);
    throw new Error("AI 配置缺失");
  }

  function aiErrorText(error) {
    const raw = error?.message || error?.error?.message || error?.detail || String(error || "接口失败");
    if (/AbortError|timeout|超时/i.test(raw)) return "请求超时";
    if (/401|403|Unauthorized|forbidden/i.test(raw)) return "API Key 或模型权限错误";
    if (/Failed to fetch|NetworkError|Load failed|网络/i.test(raw)) return "AI 接口未响应，请检查互联网连接";
    return raw.replace(/\[object Object\]/g, "服务端返回异常").slice(0, 180);
  }

  function timeoutSignal(ms) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    return { signal: controller.signal, done: () => clearTimeout(timer) };
  }

  function attachmentKind(att) {
    const type = String(att.type || att.mimeType || "").toLowerCase();
    const name = String(att.name || att.file || "").toLowerCase();
    if (type.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp|bmp|heic)$/i.test(name)) return "image";
    if (type.startsWith("audio/") || /录音/.test(name) || /\.(mp3|m4a|wav|aac|ogg|webm)$/i.test(name)) return "audio";
    if (type.startsWith("video/") || /\.(mp4|mov|mkv|avi|webm)$/i.test(name)) return "video";
    return "file";
  }

  async function compressImageDataUrl(dataUrl) {
    if (!String(dataUrl || "").startsWith("data:image/")) return "";
    const img = await new Promise((resolve, reject) => {
      const node = new Image();
      node.onload = () => resolve(node);
      node.onerror = () => reject(new Error("图片识别失败：无法读取图片"));
      node.src = dataUrl;
    });
    const maxSide = 1400;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || img.width || 1, img.naturalHeight || img.height || 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round((img.naturalWidth || img.width || 1) * scale));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || img.height || 1) * scale));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.78);
  }

  async function buildAiMessages(cfg, item) {
    const attachments = Array.isArray(item.attachments) ? item.attachments.slice(0, 8) : [];
    const contentParts = [{
      type: "text",
      text: [
        "请根据记事本内容和附件生成一个具体、自然、简短的中文标题。",
        "只返回 JSON，例如 {\"title\":\"标题\",\"summary\":\"一句话摘要\"}。",
        `记录类型：${item.type || "diary"}`,
        `日期：${item.date || ""}`,
        `已有标题：${item.title || ""}`,
        `正文：${item.content || ""}`,
        "附件：",
        attachments.map((att, i) => `${i + 1}. ${att.name || att.file || "附件"} / ${att.type || "未知"} / ${att.size || 0} bytes / ${attachmentKind(att)}`).join("\n")
      ].join("\n")
    }];

    let imageCount = 0;
    for (const att of attachments) {
      if (attachmentKind(att) !== "image") continue;
      const src = att.data || att.previewDataUrl || att.imageData || "";
      if (!String(src).startsWith("data:image/")) continue;
      if (imageCount >= 4) break;
      contentParts.push({ type: "image_url", image_url: { url: await compressImageDataUrl(src) } });
      imageCount += 1;
    }
    return {
      model: imageCount ? (cfg.visionModel || cfg.textModel) : cfg.textModel,
      messages: [
        { role: "system", content: "你是一个中文记事本 AI 取题助手，标题必须具体，不要输出解释。" },
        { role: "user", content: contentParts }
      ],
      temperature: 0.2
    };
  }

  function parseAiTitle(text) {
    const raw = String(text || "").trim();
    if (!raw) return {};
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
    try {
      const parsed = JSON.parse(cleaned);
      return { title: parsed.title || parsed.topic || "", summary: parsed.summary || parsed.description || "" };
    } catch {
      const first = cleaned.split(/\r?\n/).find(Boolean) || "";
      return { title: first.replace(/^标题[:：]\s*/, "").slice(0, 36), summary: "" };
    }
  }

  async function callAiProvider(cfg, item) {
    const request = await buildAiMessages(cfg, item);
    const nativeHttp = window.Capacitor?.Plugins?.CapacitorHttp;
    if (nativeHttp?.post) {
      const response = await nativeHttp.post({
        url: `${cfg.baseUrl}/chat/completions`,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}` },
        data: request,
        connectTimeout: 65000,
        readTimeout: 65000
      });
      const status = Number(response.status || 0);
      const data = typeof response.data === "string" ? JSON.parse(response.data || "{}") : (response.data || {});
      if (status < 200 || status >= 300) throw new Error(data?.error?.message || data?.message || `接口未响应：${status}`);
      return parseAiTitle(data.choices?.[0]?.message?.content || "");
    }
    const guard = timeoutSignal(65000);
    try {
      const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}` },
        body: JSON.stringify(request),
        signal: guard.signal
      });
      const raw = await res.text();
      let data = {};
      try { data = JSON.parse(raw || "{}"); } catch {}
      if (!res.ok) throw new Error(data?.error?.message || data?.message || `接口未响应：${res.status}`);
      return parseAiTitle(data.choices?.[0]?.message?.content || "");
    } finally {
      guard.done();
    }
  }

  function currentAiItem() {
    return {
      id: `ai-${Date.now()}`,
      type: window.state?.type || (typeof state !== "undefined" ? state.type : "diary"),
      title: $("titleInput")?.value || "",
      content: $("contentInput")?.value || "",
      date: $("dateInput")?.value || "",
      attachments: (typeof state !== "undefined" && Array.isArray(state.attachments)) ? state.attachments : []
    };
  }

  function localTitle(item) {
    const line = String(item.content || "").trim().split(/\r?\n/).find(Boolean);
    if (line) return line.slice(0, 24);
    const first = item.attachments?.[0];
    if (first?.name) return String(first.name).replace(/\.[^.]+$/, "").slice(0, 24);
    return "";
  }

  async function independentAiTitle(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const item = currentAiItem();
    if (!String(item.content || "").trim() && !(item.attachments || []).length) {
      return toast("AI 取题失败：参数缺失，请先输入内容或添加附件");
    }
    const btn = $("aiTitleBtn");
    const oldText = btn?.textContent;
    if (btn) { btn.disabled = true; btn.textContent = "识别中"; }
    setWorking?.("正在 AI 取题...");
    try {
      const cfg = await ensureAiConfig();
      const result = await callAiProvider(cfg, item);
      const title = String(result.title || "").trim() || localTitle(item);
      if (!title) throw new Error("未识别到题目");
      if ($("titleInput")) $("titleInput").value = title;
      if (!String(item.content || "").trim() && result.summary && $("contentInput")) $("contentInput").value = result.summary;
      toast("AI 取题完成");
      setStatus?.("AI 取题完成，结果已保存到当前编辑内容", null);
    } catch (error) {
      const fallback = localTitle(item);
      if (fallback && $("titleInput") && !$("titleInput").value.trim()) $("titleInput").value = fallback;
      toast(`AI 取题失败：${aiErrorText(error)}`);
      setStatus?.(`AI 取题失败：${aiErrorText(error)}`, null);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = oldText || "AI 取题"; }
      setWorking?.("");
    }
  }

  const bind = () => $("aiTitleBtn")?.addEventListener("click", independentAiTitle, true);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind, { once: true });
  else bind();
})();


/* ===== v14 patch: lazy attachments, gesture safe area, hide storage panel ===== */
(function () {
  // Sync should only exchange records and attachment metadata. Source files are opened on demand.
  hydrateRemoteAttachmentPreviews = async function hydrateRemoteAttachmentPreviewsV14() {};
  hydratePlayableMedia = function hydratePlayableMediaV14() {};

  const originalRenderNoteCardV14 = typeof renderNoteCard === "function" ? renderNoteCard : null;
  if (originalRenderNoteCardV14) renderNoteCard = function renderNoteCardV14(item) {
    let html = originalRenderNoteCardV14(item);
    html = html.replace(/<video class="note-bg-img note-bg-video" src="([^"]*)"/g, '<video class="note-bg-img note-bg-video" data-lazy-video-src="$1"');
    html = html.replace(/<video src="([^"]*)" data-playable-attachment="([^"]*)"/g, '<video data-lazy-video-src="$1" data-playable-attachment="$2"');
    html = html.replace(/preload="metadata"/g, 'preload="none"');
    return html;
  };

  let coverObserverV14 = null;
  async function loadLazyCoverV14(node) {
    if (!node || node.dataset.ready === "1" || node.dataset.loading === "1") return;
    const raw = node.dataset.authSrc || "";
    if (!raw) return;
    node.dataset.loading = "1";
    const card = node.closest(".note");
    try {
      const objectUrl = await playableAttachmentUrl(raw);
      node.onload = node.onloadeddata = () => {
        card?.classList.add("cover-ready");
        card?.classList.remove("cover-loading");
        node.dataset.ready = "1";
      };
      node.onerror = () => {
        card?.classList.remove("cover-ready");
        card?.classList.add("cover-missing");
        node.dataset.loading = "0";
      };
      node.src = objectUrl;
      if (typeof node.load === "function" && node.tagName === "VIDEO") node.load();
    } catch {
      card?.classList.remove("cover-ready", "cover-loading");
      card?.classList.add("cover-missing");
      node.dataset.loading = "0";
    }
  }

  hydrateCardCovers = function hydrateCardCoversV14() {
    const nodes = Array.from(document.querySelectorAll(".note-bg-img[data-auth-src]"));
    if (!nodes.length) return;
    if (!("IntersectionObserver" in window)) {
      nodes.slice(0, 4).forEach(loadLazyCoverV14);
      return;
    }
    coverObserverV14?.disconnect();
    coverObserverV14 = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        coverObserverV14.unobserve(entry.target);
        loadLazyCoverV14(entry.target);
      });
    }, { root: null, rootMargin: "180px 0px", threshold: 0.01 });
    nodes.forEach(node => coverObserverV14.observe(node));
  };

  const originalRenderV14 = render;
  render = function renderV14() {
    originalRenderV14();
    document.querySelectorAll(".storage-panel").forEach(node => node.remove());
    document.documentElement.classList.add("mobile-gesture-safe");
  };

  try { render(); } catch {}
})();


/* ===== v10 final patch: date buttons, remove inspiration, title clear, draw text editing, storage explanation ===== */
(function () {
  function localDateString(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  function addDaysLocal(dateValue, delta) {
    const raw = String(dateValue || today()).slice(0, 10);
    const parts = raw.split("-").map(Number);
    const d = parts.length === 3 && parts.every(Boolean)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
    d.setDate(d.getDate() + delta);
    return localDateString(d);
  }
  function normalizePhoneType(type) {
    return ["task","idea"].includes(type) ? type : "diary";
  }

  // DOM cleanup: mobile only keeps diary/task as record types.

  document.querySelector('.input-action')?.classList.add('title-action');
  if (els) {
    els.typeButtons = Array.from(document.querySelectorAll('.type-btn'));
    els.tabs = Array.from(document.querySelectorAll('.tab'));
    els.clearTitleBtn = document.getElementById('clearTitleBtn');
  }

  // Convert old "idea" records to diary on the phone UI, so old data is still visible.
  const prevNormalizeItemV10 = normalizeItem;
  normalizeItem = function normalizeItemV10(item, draft = false) {
    const normalized = prevNormalizeItemV10(item, draft);
    normalized.type = normalizePhoneType(normalized.type);
    return normalized;
  };
  const prevTypeTextV10 = typeText;
  typeText = function typeTextV10(type) {
    return type === "task" ? "事项" : "日记";
  };
  const prevSelectTypeV10 = selectType;
  selectType = function selectTypeV10(type) {
    prevSelectTypeV10(normalizePhoneType(type));
  };
  if (state.type === "idea") state.type = "diary";

  // Fix date arrows: capture click first to avoid old timezone/date handlers firing twice.
  function setHistoryDateDelta(delta, event) {
    event?.preventDefault?.();
    event?.stopImmediatePropagation?.();
    state.dateFilter = addDaysLocal(state.dateFilter || today(), delta);
    if (els.calendarDateInput) els.calendarDateInput.value = state.dateFilter;
    render();
  }
  const prevBtn = document.getElementById('historyPrevDateBtn');
  const nextBtn = document.getElementById('historyNextDateBtn');
  prevBtn?.addEventListener('click', ev => setHistoryDateDelta(-1, ev), true);
  nextBtn?.addEventListener('click', ev => setHistoryDateDelta(1, ev), true);

  // Clear title, matching the content editor's clear button.
  els.clearTitleBtn?.addEventListener('click', () => {
    if (!els.titleInput) return;
    els.titleInput.value = '';
    els.titleInput.focus();
    toast('已清空标题');
  });

  // Make drawing text editable like image markup: select/move, then change size/color/opacity.
  function updateSelectedDrawTextStyle() {
    const s = state.drawSelectedStroke;
    if (!s || s.tool !== 'text') return;
    if (els.drawSize) s.size = Number(els.drawSize.value || s.size || 6);
    if (els.drawColor) s.color = els.drawColor.value || s.color || '#173026';
    if (els.drawOpacity) s.opacity = Math.max(0.1, Math.min(1, Number(els.drawOpacity.value || 100) / 100));
    if (typeof window.__syncnotesRedrawDrawing === 'function') window.__syncnotesRedrawDrawing();
  }
  els.drawSize?.addEventListener('input', updateSelectedDrawTextStyle);
  els.drawColor?.addEventListener('input', updateSelectedDrawTextStyle);
  els.drawOpacity?.addEventListener('input', updateSelectedDrawTextStyle);

  // When a text object is selected, sync controls to its values.
  document.getElementById('drawCanvas')?.addEventListener('pointerup', () => {
    const s = state.drawSelectedStroke;
    if (!s || s.tool !== 'text') return;
    if (els.drawSize) els.drawSize.value = String(s.size || 6);
    if (els.drawColor && /^#[0-9a-f]{6}$/i.test(s.color || '')) els.drawColor.value = s.color;
    if (els.drawOpacity) els.drawOpacity.value = String(Math.round(Number(s.opacity || 1) * 100));
  }, true);

  // Patch filter label after removing inspiration.
  const prevUpdateHistoryHeaderV10 = typeof updateHistoryHeaderV9 === 'function' ? updateHistoryHeaderV9 : null;
  if (prevUpdateHistoryHeaderV10) {
    updateHistoryHeaderV9 = function updateHistoryHeaderV10() {
      if (state.filter === 'idea') state.filter = 'diary';
      prevUpdateHistoryHeaderV10();
    };
  }

  // Re-render once with cleaned buttons and labels.
  try { render(); } catch {}
})();

/* ===== v11 patch: task completion/checklist, draw redo, richer attachment preview ===== */
(function () {
  function localEntryDateKeyV11(item) {
    if (item?.date) return String(item.date).slice(0, 10);
    if (item?.createdAt) {
      const d = new Date(Number(item.createdAt));
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    }
    return today();
  }
  function dateTitleV11(date) {
    const d = String(date || today()).slice(0, 10);
    const now = today();
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const y = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, "0")}-${String(yesterdayDate.getDate()).padStart(2, "0")}`;
    if (d === now) return "今天";
    if (d === y) return "昨天";
    return d;
  }
  function getStoreItemV11(id, draft = false) {
    const store = loadStore();
    const list = draft ? store.drafts : store.entries;
    return { store, item: (list || []).find(x => String(x.id) === String(id)), listName: draft ? "drafts" : "entries" };
  }
  function setTaskDoneV11(id, draft, done) {
    const { store, item } = getStoreItemV11(id, draft);
    if (!item) return;
    item.type = "task";
    item.status = done ? "done" : "open";
    item.updatedAt = nowMs();
    markPending(store, item.id);
    saveStore(store);
    render();
    updateStorageInfo?.();
    toast(done ? "事项已完成" : "已改为待办");
    autoSyncAfterLocalChange?.();
  }
  function toggleTaskDoneV11(id, draft = false) {
    const { item } = getStoreItemV11(id, draft);
    if (!item) return;
    setTaskDoneV11(id, draft, String(item.status || "open") !== "done");
  }
  function allEntriesV11() {
    return (loadStore().entries || []).map(item => normalizeItem(item, false));
  }
  function taskRowsForDateV11(date) {
    return allEntriesV11()
      .filter(item => item.type === "task" && localEntryDateKeyV11(item) === date)
      .sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
  }
  function taskSummaryHtmlV11(date) {
    const tasks = taskRowsForDateV11(date);
    if (!tasks.length) return "";
    const done = tasks.filter(t => t.status === "done").length;
    const pct = Math.round((done / tasks.length) * 100);
    const rows = tasks.map(task => {
      const isDone = task.status === "done";
      const title = escapeHtml(task.title || task.content || "未命名事项");
      return `<button class="daily-task-row ${isDone ? "done" : ""}" type="button" data-toggle-task-status="${escapeHtml(task.id)}" data-draft="0" aria-label="${isDone ? "取消完成" : "标记完成"}"><span class="daily-task-checkbox">${isDone ? "✓" : ""}</span><span class="daily-task-title">${title}</span><span class="daily-task-state">${isDone ? "已完成" : "待办"}</span></button>`;
    }).join("");
    return `<section class="daily-task-summary" data-task-summary-date="${escapeHtml(date)}"><div class="daily-task-head"><span class="daily-task-icon">☑</span><div><strong>${dateTitleV11(date)}事项清单</strong><small>${done}/${tasks.length} 完成</small></div></div><div class="daily-task-list">${rows}</div><div class="daily-task-progress"><span style="width:${pct}%"></span></div></section>`;
  }
  function injectTaskSummariesAndButtonsV11() {
    const entries = allEntriesV11();
    const byId = new Map(entries.map(item => [String(item.id), item]));
    document.querySelectorAll(".date-group").forEach(group => {
      if (group.querySelector(".daily-task-summary")) return;
      const firstCard = group.querySelector(".note[data-entry-card]");
      const first = firstCard ? byId.get(String(firstCard.dataset.entryCard)) : null;
      const date = first ? localEntryDateKeyV11(first) : (state.dateFilter || today());
      const html = taskSummaryHtmlV11(date);
      if (!html) return;
      const title = group.querySelector(".date-group-title");
      if (title) title.insertAdjacentHTML("afterend", html);
      else group.insertAdjacentHTML("afterbegin", html);
    });
    document.querySelectorAll("article.note.task[data-entry-card]").forEach(card => {
      const id = card.dataset.entryCard;
      const draft = card.dataset.draft === "1";
      const item = byId.get(String(id)) || findItem(id, draft);
      const done = String(item?.status || "open") === "done";
      const actions = card.querySelector(".note-actions");
      if (!actions || actions.querySelector("[data-task-card-done]")) return;
      actions.classList.add("task-actions");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `task-complete-btn ${done ? "done" : ""}`;
      btn.dataset.taskCardDone = id;
      btn.dataset.draft = draft ? "1" : "0";
      btn.textContent = done ? "已完成" : "完成";
      const favorite = actions.querySelector("[data-favorite]");
      actions.insertBefore(btn, favorite || actions.children[2] || null);
    });
  }

  const previousRenderV11 = render;
  render = function renderV11() {
    previousRenderV11();
    injectTaskSummariesAndButtonsV11();
  };

  if (!window.__syncnotesTaskV11Bound) {
    window.__syncnotesTaskV11Bound = true;
    document.addEventListener("click", event => {
      const toggle = event.target.closest("[data-toggle-task-status], [data-task-card-done]");
      if (!toggle) return;
      event.preventDefault();
      event.stopPropagation();
      const id = toggle.dataset.toggleTaskStatus || toggle.dataset.taskCardDone;
      toggleTaskDoneV11(id, toggle.dataset.draft === "1");
    }, true);
  }

  // Draw panel redo support. Old undo handler is intercepted so undo/redo keeps a real stack.
  function ensureDrawRedoButtonV11() {
    let redo = document.getElementById("drawRedoBtn");
    const undo = document.getElementById("drawUndoBtn");
    if (!redo && undo) {
      redo = document.createElement("button");
      redo.id = "drawRedoBtn";
      redo.className = "secondary";
      redo.type = "button";
      redo.textContent = "反撤销";
      undo.insertAdjacentElement("afterend", redo);
    }
    return redo;
  }
  function redrawDrawCanvasV11() {
    if (typeof window.__syncnotesRedrawDrawing === "function") window.__syncnotesRedrawDrawing();
  }
  ensureDrawRedoButtonV11();
  state.drawRedoStack = Array.isArray(state.drawRedoStack) ? state.drawRedoStack : [];
  const undoBtn = document.getElementById("drawUndoBtn");
  const redoBtn = document.getElementById("drawRedoBtn");
  undoBtn?.addEventListener("click", event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!Array.isArray(state.drawStrokes) || !state.drawStrokes.length) return;
    const stroke = state.drawStrokes.pop();
    state.drawRedoStack.push(stroke);
    redrawDrawCanvasV11();
  }, true);
  redoBtn?.addEventListener("click", event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!Array.isArray(state.drawRedoStack) || !state.drawRedoStack.length) return;
    const stroke = state.drawRedoStack.pop();
    state.drawStrokes = Array.isArray(state.drawStrokes) ? state.drawStrokes : [];
    state.drawStrokes.push(stroke);
    redrawDrawCanvasV11();
  }, true);
  document.getElementById("drawCanvas")?.addEventListener("pointerdown", event => {
    // Starting a new drawing/editing action invalidates redo history.
    if (!event.target.closest) state.drawRedoStack = [];
    else state.drawRedoStack = [];
  }, true);
  document.getElementById("clearDrawBtn")?.addEventListener("click", () => { state.drawRedoStack = []; }, true);

  // New-record attachment preview: images/videos get a real preview, names stay secondary.
  renderAttachments = function renderAttachmentsV11() {
    if (!els.attachmentList) return;
    els.attachmentList.innerHTML = state.attachments.map(att => {
      const src = attachmentSrc(att, state.editingId);
      const safeSrc = src ? escapeHtml(src) : "";
      const name = escapeHtml(att.name || att.file || "附件");
      const type = escapeHtml(att.type || "文件");
      const openData = `data-open-attachment="${safeSrc}" data-attachment-name="${name}" data-attachment-type="${type}"`;
      let preview = `<div class="attachment-doc-preview"><span>${attachmentIcon(att)}</span></div>`;
      let tileClass = "file-tile";
      if (isImage(att) && src) {
        tileClass = "image-tile";
        preview = `<button class="attachment-big-preview" type="button" ${openData}><img src="${safeSrc}" alt="${name}"></button>`;
      } else if (isVideo(att) && src) {
        tileClass = "video-tile";
        preview = `<button class="attachment-big-preview video-big-preview" type="button" ${openData}><video src="${safeSrc}" muted playsinline preload="metadata"></video><span class="play-badge">▶</span></button>`;
      } else if (isAudio(att) && src) {
        tileClass = "audio-tile";
        preview = `<button class="attachment-audio-preview" type="button" ${openData}><span class="file-mini-icon">AUD</span><span>点击播放</span></button>`;
      }
      return `<div class="attachment attachment-tile ${tileClass}">${preview}<div class="attachment-tile-info"><strong>${name}</strong><small>${type} · ${formatBytes(att.size)} · 已添加</small></div><button class="attachment-remove-btn" type="button" data-remove-attachment="${escapeHtml(att.id)}" aria-label="移除附件">×</button></div>`;
    }).join("");
  };

  try { render(); } catch {}
  try { renderAttachments(); } catch {}
})();


/* ===== v16 parity patch: keep data import/export reachable after removing storage panel ===== */
(function () {
  document.getElementById("settingsImportBtn")?.addEventListener("click", () => {
    document.getElementById("importInput")?.click();
  });
  document.getElementById("settingsExportBtn")?.addEventListener("click", () => {
    if (typeof handleExport === "function") handleExport();
  });
})();


/* ===== v17 patch: robust weather, visible audio progress, original image download ===== */
(function () {
  const aiSummaryBtn = document.getElementById("aiSummaryBtn");
  aiSummaryBtn?.remove();

  function formatAudioTimeV17(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds || 0)));
    const m = Math.floor(total / 60);
    const s = String(total % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function updateAudioProgressV17() {
    const audio = document.getElementById("audioPlayer");
    const seek = document.getElementById("audioSeekBar");
    const current = document.getElementById("audioCurrentTime");
    const duration = document.getElementById("audioDuration");
    const toggle = document.getElementById("audioPlayToggle");
    if (!audio || !seek) return;
    const fixedDuration = Number(audio.dataset.fixedDuration || 0);
    const nativeDuration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const dur = fixedDuration > 0 ? fixedDuration : nativeDuration;
    const cur = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const displayCur = dur ? Math.min(cur, dur) : cur;
    seek.value = dur ? String(Math.round((displayCur / dur) * 1000)) : "0";
    if (current) current.textContent = formatAudioTimeV17(displayCur);
    if (duration) duration.textContent = dur ? formatAudioTimeV17(dur) : "0:00";
    if (toggle) toggle.textContent = audio.paused ? "▶" : "Ⅱ";
  }

  const audio = document.getElementById("audioPlayer");
  const seek = document.getElementById("audioSeekBar");
  const toggle = document.getElementById("audioPlayToggle");
  ["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended"].forEach(name => {
    audio?.addEventListener(name, updateAudioProgressV17);
  });
  seek?.addEventListener("input", () => {
    if (!audio) return;
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    if (dur) audio.currentTime = (Number(seek.value || 0) / 1000) * dur;
    updateAudioProgressV17();
  });
  toggle?.addEventListener("click", () => {
    if (!audio?.src) return;
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    updateAudioProgressV17();
  });

  const previousOpenAudioViewerV17 = typeof openAudioViewer === "function" ? openAudioViewer : null;
  if (previousOpenAudioViewerV17) openAudioViewer = function openAudioViewerV17(src, att = {}) {
    previousOpenAudioViewerV17(src, att);
    const audio = document.getElementById("audioPlayer");
    const durationMs = Number(att.durationMs || 0);
    const duration = Number(att.duration || 0);
    if (audio) audio.dataset.fixedDuration = durationMs > 0 ? String(durationMs / 1000) : duration > 0 ? String(duration) : "";
    updateAudioProgressV17();
  };
  const previousCloseAudioViewerV17 = typeof closeAudioViewer === "function" ? closeAudioViewer : null;
  if (previousCloseAudioViewerV17) closeAudioViewer = function closeAudioViewerV17() {
    const audio = document.getElementById("audioPlayer");
    if (audio) audio.dataset.fixedDuration = "";
    previousCloseAudioViewerV17();
    updateAudioProgressV17();
  };

  async function downloadOriginalImageV17() {
    const raw = imageEditor?.originalSrc || imageEditor?.context?.rawSrc || imageEditor?.src;
    if (!raw) return toast("没有可下载的原图");
    try {
      setWorking("正在准备原图...");
      const url = await playableAttachmentUrl(raw);
      const a = document.createElement("a");
      a.href = url;
      a.download = imageEditor?.name || "原图";
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast("已开始下载原图");
    } catch (error) {
      toast(error.message || "原图下载失败");
    } finally {
      setWorking("");
    }
  }
  document.getElementById("downloadOriginalImageBtn")?.addEventListener("click", downloadOriginalImageV17);

  const previousShowGalleryImageV17 = typeof showGalleryImage === "function" ? showGalleryImage : null;
  if (previousShowGalleryImageV17) showGalleryImage = async function showGalleryImageV17() {
    const current = imageEditor.gallery?.[imageEditor.index];
    await previousShowGalleryImageV17();
    if (current?.src) imageEditor.originalSrc = current.src;
  };

  const previousOpenImageViewerV17 = typeof openImageViewer === "function" ? openImageViewer : null;
  if (previousOpenImageViewerV17) openImageViewer = async function openImageViewerV17(src, att = {}, keepGallery = false) {
    const rawSrc = att.rawSrc || att.src || att.url || att.path || (att.file ? `/uploads/${att.file}` : "") || src;
    const fullSrc = await playableAttachmentUrl(rawSrc).catch(() => src);
    await previousOpenImageViewerV17(fullSrc, { ...att, rawSrc }, keepGallery);
    imageEditor.originalSrc = rawSrc;
  };

  async function fetchJsonOrNullV17(url) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  function formatLocationV17(geo, lat, lon) {
    const parts = [geo.city || geo.locality, geo.principalSubdivision || geo.region, geo.countryName]
      .map(value => String(value || "").replace(/中华人民共和国/g, "中国").replace(/(特别行政区|壮族自治区|回族自治区|维吾尔自治区|自治区|省|市|地区)$/g, "").trim())
      .filter(Boolean);
    return parts.length ? Array.from(new Set(parts)).join(" · ") : `纬度${lat.toFixed(2)} · 经度${lon.toFixed(2)}`;
  }

  function compactAdviceV17(current) {
    const t = Number(current.apparent_temperature ?? current.temperature_2m ?? 22);
    const rain = Number(current.precipitation || 0) > 0 || [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(Number(current.weather_code));
    const wind = Number(current.wind_speed_10m || 0);
    const wear = t >= 31 ? "短袖透气" : t >= 24 ? "薄长袖" : t >= 16 ? "长袖外套" : "保暖外套";
    const act = rain ? "带伞通勤" : wind >= 28 ? "少骑车" : t >= 32 ? "少暴晒" : "适合散步";
    return `${wear}，${act}。`;
  }

  refreshLocationWeather = async function refreshLocationWeatherV17() {
    try {
      setWeatherStatus("正在获取手机定位...");
      const pos = await getPosition();
      const lat = Number(pos.coords.latitude.toFixed(5));
      const lon = Number(pos.coords.longitude.toFixed(5));
      setWeatherStatus("已定位，正在联网获取天气...");
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&timezone=auto`;
      const weather = await fetchJsonOrNullV17(weatherUrl);
      if (!weather?.current) throw new Error("天气接口暂时不可用");
      const geoUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`;
      const geo = await fetchJsonOrNullV17(geoUrl) || {};
      const location = formatLocationV17(geo, lat, lon);
      const current = weather.current || {};
      const temp = Math.round(current.temperature_2m);
      const feels = Math.round(current.apparent_temperature ?? current.temperature_2m);
      const fallback = compactAdviceV17(current);
      const advice = await aiWeatherAdvice(location, current, fallback).catch(() => fallback);
      const summary = `${weatherCodeText(current.weather_code)} · ${temp}°C · 体感${feels}°C · ${advice}`;
      localStorage.setItem(weatherKey, JSON.stringify({ location, summary, lat, lon, updatedAt: Date.now(), temp, feels, advice }));
      els.topWeather?.classList.remove("loading", "error");
      renderWeatherInfo();
    } catch (error) {
      els.topWeather?.classList.remove("loading");
      setWeatherStatus(error?.code === 1 ? "定位权限被拒绝，请在手机系统里允许定位权限" : `天气获取失败：${error.message || "请检查网络"}`, true);
    }
  };

  document.addEventListener("click", event => {
    const btn = event.target.closest("#clearTitleBtn");
    if (!btn) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (els.titleInput) {
      els.titleInput.value = "";
      els.titleInput.focus();
      els.titleInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
    toast("已清空标题");
  }, true);
})();


/* ===== v18 patch: record cards must always expose details and keep text visible ===== */
(function () {
  function ensureRecordDetailButtonsV18() {
    document.querySelectorAll("article.note.record-card[data-entry-card]").forEach(card => {
      const actions = card.querySelector(".note-actions, .cover-actions");
      if (!actions || actions.querySelector("[data-open-record-detail]")) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "transparent-action";
      btn.dataset.openRecordDetail = card.dataset.entryCard || "";
      btn.dataset.draft = card.dataset.draft === "1" ? "1" : "0";
      btn.textContent = "查看详情";
      actions.insertBefore(btn, actions.firstChild);
    });
  }

  const previousRenderV18 = render;
  render = function renderV18() {
    previousRenderV18();
    ensureRecordDetailButtonsV18();
  };

  try { ensureRecordDetailButtonsV18(); } catch {}
})();


/* ===== v12 patch: use Capacitor/Android native device storage instead of fixed 5MB localStorage limit ===== */
(function () {
  const originalFormatBytesV12 = typeof formatBytes === "function" ? formatBytes : null;
  formatBytes = function formatBytesV12(bytes) {
    const value = Number(bytes || 0);
    if (!Number.isFinite(value) || value <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let n = value;
    let idx = 0;
    while (n >= 1024 && idx < units.length - 1) {
      n /= 1024;
      idx += 1;
    }
    if (idx === 0) return `${Math.round(n)} ${units[idx]}`;
    return `${n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2)} ${units[idx]}`;
  };

  function localCacheBytesV12() {
    let total = 0;
    try {
      for (const key in localStorage) {
        if (Object.prototype.hasOwnProperty.call(localStorage, key)) {
          total += String(localStorage.getItem(key) || "").length * 2;
        }
      }
    } catch {}
    try {
      for (const key in sessionStorage) {
        if (Object.prototype.hasOwnProperty.call(sessionStorage, key)) {
          total += String(sessionStorage.getItem(key) || "").length * 2;
        }
      }
    } catch {}
    return total;
  }

  function parseMaybeJsonV12(value) {
    if (!value) return null;
    if (typeof value === "object") return value;
    try { return JSON.parse(String(value)); } catch { return null; }
  }

  function normalizeNativeStorageV12(raw, source) {
    const info = parseMaybeJsonV12(raw) || {};
    const total = Number(
      info.realDiskTotal ?? info.diskTotal ?? info.totalDisk ?? info.totalStorage ??
      info.totalBytes ?? info.total ?? info.capacity ?? 0
    );
    const free = Number(
      info.realDiskFree ?? info.diskFree ?? info.freeDisk ?? info.freeStorage ??
      info.availableBytes ?? info.free ?? info.available ?? 0
    );
    if (!Number.isFinite(total) || !Number.isFinite(free) || total <= 0 || free < 0 || free > total * 1.05) {
      return null;
    }
    return {
      source,
      total,
      free: Math.min(free, total),
      used: Math.max(0, total - Math.min(free, total)),
      native: true,
    };
  }

  async function getNativeDeviceStorageV12() {
    // 1) Custom Android bridge fallback. If the Android shell exposes this, use it first.
    try {
      const bridges = [window.AndroidStorage, window.Android, window.NativeStorage, window.SyncNotesAndroid].filter(Boolean);
      for (const bridge of bridges) {
        const fn = bridge.getStorageInfo || bridge.getDeviceStorage || bridge.storageInfo;
        if (typeof fn === "function") {
          const result = await Promise.resolve(fn.call(bridge));
          const normalized = normalizeNativeStorageV12(result, "Android 原生");
          if (normalized) return normalized;
        }
      }
    } catch {}

    // 2) Capacitor official Device plugin. Requires @capacitor/device and npx cap sync android.
    try {
      const Device = window.Capacitor?.Plugins?.Device || window.Device;
      if (Device?.getInfo) {
        const info = await Device.getInfo();
        const normalized = normalizeNativeStorageV12(info, "Capacitor Device");
        if (normalized) return normalized;
      }
    } catch {}

    // 3) Web fallback: browser quota is not real phone storage, but better than fixed 5MB.
    try {
      if (navigator.storage?.estimate) {
        const estimate = await navigator.storage.estimate();
        const quota = Number(estimate.quota || 0);
        const usage = Number(estimate.usage || 0);
        if (quota > 0) {
          return {
            source: "浏览器缓存配额",
            total: quota,
            used: Math.max(0, usage),
            free: Math.max(0, quota - usage),
            native: false,
          };
        }
      }
    } catch {}

    return null;
  }

  function attachmentTypeStatsV12() {
    const store = loadStore();
    const categories = { image: 0, video: 0, audio: 0, doc: 0 };
    [...(store.entries || []), ...(store.drafts || [])].forEach(item => {
      (item.attachments || []).forEach(att => {
        const size = Number(att.size || 0) || Math.round(String(att.data || att.previewDataUrl || "").length * 0.75);
        if (isImage(att)) categories.image += size;
        else if (isVideo(att)) categories.video += size;
        else if (isAudio(att)) categories.audio += size;
        else categories.doc += size;
      });
    });
    return categories;
  }

  function setStorageBarV12(percent, mode) {
    if (!els.storageBar) return;
    const safe = Math.max(0, Math.min(100, Math.round(Number(percent || 0))));
    els.storageBar.style.width = `${safe}%`;
    if (safe > 88) els.storageBar.style.backgroundColor = "#a64236";
    else if (safe > 72) els.storageBar.style.backgroundColor = "#806226";
    else els.storageBar.style.backgroundColor = mode === "web" ? "#806226" : "#2f6f5e";
  }

  updateStorageInfo = async function updateStorageInfoV12() {
    if (!els.storageText || !els.storageBar) return;
    const store = loadStore();
    const entryCount = store.entries?.length || 0;
    const draftCount = store.drafts?.length || 0;
    const cacheBytes = localCacheBytesV12();

    els.storageText.textContent = "正在读取手机存储...";
    els.storageInfo?.classList.remove("native-storage", "web-storage", "error-storage");

    const device = await getNativeDeviceStorageV12();
    if (device) {
      const percent = device.total ? Math.round((device.used / device.total) * 100) : 0;
      setStorageBarV12(percent, device.native ? "native" : "web");
      els.storageInfo?.classList.add(device.native ? "native-storage" : "web-storage");
      const modeText = device.native ? `原生读取：${device.source}` : `网页调试：${device.source}`;
      els.storageText.innerHTML = `${device.native ? "手机存储" : "浏览器配额"} 已用 ${formatBytes(device.used)} / ${formatBytes(device.total)} (${percent}%) · App缓存 ${formatBytes(cacheBytes)} · ${entryCount} 条记录 · ${draftCount} 篇草稿<br><span class="storage-mode">${modeText}</span>`;
    } else {
      setStorageBarV12(0, "error");
      els.storageInfo?.classList.add("error-storage");
      els.storageText.innerHTML = `App缓存 ${formatBytes(cacheBytes)} · ${entryCount} 条记录 · ${draftCount} 篇草稿<br><span class="storage-mode">未检测到 Capacitor/Android 存储接口</span>`;
    }

    if (els.storageBreakdown) {
      const c = attachmentTypeStatsV12();
      els.storageBreakdown.innerHTML = `<span>图片 ${formatBytes(c.image)}</span><span>视频 ${formatBytes(c.video)}</span><span>音频 ${formatBytes(c.audio)}</span><span>文档 ${formatBytes(c.doc)}</span>`;
    }
  };

  // Refresh the old 5MB display after this override is loaded.
  try { updateStorageInfo(); } catch {}
})();


/* ===== v15 final mobile-app overrides: no eager media download, no storage panel ===== */
(function () {
  hydrateRemoteAttachmentPreviews = async function hydrateRemoteAttachmentPreviewsV15() {};
  hydratePlayableMedia = function hydratePlayableMediaV15() {};

  const originalRenderAttachmentsV15 = renderAttachments;
  renderAttachments = function renderAttachmentsV15() {
    originalRenderAttachmentsV15();
    document.querySelectorAll("#attachmentList video").forEach(video => {
      video.preload = "none";
      if (video.getAttribute("src")) {
        video.dataset.lazyVideoSrc = video.getAttribute("src");
        video.removeAttribute("src");
      }
    });
  };

  const originalUpdateStorageInfoV15 = updateStorageInfo;
  updateStorageInfo = async function updateStorageInfoV15() {
    document.querySelectorAll(".storage-panel").forEach(node => node.remove());
    return originalUpdateStorageInfoV15?.();
  };

  try { render(); } catch {}
  try { renderAttachments(); } catch {}
})();


/* ===== v19 final app parity: real date arrows, offline blobs, weather fallback, image view mode, real audio controls ===== */
(function () {
  const DB_NAME = "chen-dushan-notes-offline-v1";
  const DB_STORE = "attachments";

  function openOfflineDbV19() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE, { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("indexeddb_open_failed"));
    });
  }

  async function putOfflineBlobV19(file, meta = {}) {
    const db = await openOfflineDbV19();
    const id = meta.id || uniqueId("blob");
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put({ id, blob: file, name: file.name || meta.name || "附件", type: file.type || meta.type || "application/octet-stream", size: file.size || meta.size || 0, createdAt: nowMs(), durationMs: meta.durationMs || 0 });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("indexeddb_write_failed"));
    });
    db.close();
    return id;
  }

  async function getOfflineBlobV19(id) {
    if (!id) return null;
    const db = await openOfflineDbV19();
    const row = await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error("indexeddb_read_failed"));
    });
    db.close();
    return row;
  }

  const previousFileToAttachmentV19 = fileToAttachment;
  fileToAttachment = async function fileToAttachmentV19(file, prefix = "file") {
    try {
      const id = uniqueId(prefix);
      const localBlobId = await putOfflineBlobV19(file, { id });
      return {
        id,
        localBlobId,
        name: file.name || `${prefix}-${Date.now()}`,
        type: file.type || "application/octet-stream",
        size: file.size || 0,
        createdAt: nowMs(),
        editorPreviewUrl: URL.createObjectURL(file),
        localOnly: true,
      };
    } catch {
      return previousFileToAttachmentV19(file, prefix);
    }
  };

  const previousAttachmentSrcV19 = attachmentSrc;
  attachmentSrc = function attachmentSrcV19(att, entryId = "") {
    if (att?.localBlobId) return `localblob:${att.localBlobId}`;
    return previousAttachmentSrcV19(att, entryId);
  };

  const previousPlayableAttachmentUrlV19 = playableAttachmentUrl;
  playableAttachmentUrl = async function playableAttachmentUrlV19(src) {
    if (String(src || "").startsWith("localblob:")) {
      const id = String(src).slice("localblob:".length);
      if (objectUrlCache.has(src)) return objectUrlCache.get(src);
      const row = await getOfflineBlobV19(id);
      if (!row?.blob) throw new Error("本地附件不存在");
      const url = URL.createObjectURL(row.blob);
      objectUrlCache.set(src, url);
      return url;
    }
    return previousPlayableAttachmentUrlV19(src);
  };

  async function uploadLocalBlobsBeforeSyncV19(base) {
    if (!base) return false;
    const store = loadStore();
    let changed = false;
    for (const list of [store.entries || [], store.drafts || []]) {
      for (const item of list) {
        for (const att of (item.attachments || [])) {
          if (!att.localBlobId || att.file || att.url || att.path || att.fileUrl) continue;
          const row = await getOfflineBlobV19(att.localBlobId);
          if (!row?.blob) continue;
          const file = new File([row.blob], att.name || row.name || "附件", { type: att.type || row.type || row.blob.type || "application/octet-stream" });
          const uploaded = await uploadFileToComputer(file, isAudio(att) ? "audio" : isVideo(att) ? "video" : isImage(att) ? "image" : "file");
          Object.assign(att, uploaded, { durationMs: att.durationMs || row.durationMs || 0, duration: att.duration || Math.round((att.durationMs || row.durationMs || 0) / 1000) || undefined });
          delete att.localOnly;
          changed = true;
        }
      }
    }
    if (changed) saveStore(store);
    return changed;
  }

  const previousSyncNowV19 = syncNow;
  syncNow = async function syncNowV19() {
    let base = normalizedBase();
    if (!base) base = await discover();
    if (base) {
      try { await uploadLocalBlobsBeforeSyncV19(base); } catch (error) { setStatus(`电脑已连接，但本地附件上传失败：${error.message || "请重试"}`, true); }
    }
    return previousSyncNowV19();
  };

  function parseLocalDateV19(value) {
    const text = String(value || today()).slice(0, 10);
    const m = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return new Date();
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  function formatLocalDateV19(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  function shiftDateV19(delta) {
    const d = parseLocalDateV19(state.dateFilter || today());
    d.setDate(d.getDate() + delta);
    state.dateFilter = formatLocalDateV19(d);
    if (els.calendarDateInput) els.calendarDateInput.value = state.dateFilter;
    state.filter = state.filter || "all";
    render();
  }
  document.addEventListener("click", event => {
    const prev = event.target.closest("#historyPrevDateBtn");
    const next = event.target.closest("#historyNextDateBtn");
    if (!prev && !next) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    shiftDateV19(prev ? -1 : 1);
  }, true);

  async function getApproxNetworkLocationV19() {
    const providers = [
      async () => {
        const data = await fetchJsonOrNullV19("https://ipapi.co/json/");
        if (data?.latitude && data?.longitude) return { lat: Number(data.latitude), lon: Number(data.longitude), label: [data.city, data.region, data.country_name].filter(Boolean).join(" · ") };
        return null;
      },
      async () => {
        const data = await fetchJsonOrNullV19("https://ipwho.is/?lang=zh-CN");
        if (data?.success !== false && data?.latitude && data?.longitude) return { lat: Number(data.latitude), lon: Number(data.longitude), label: [data.city, data.region, data.country].filter(Boolean).join(" · ") };
        return null;
      }
    ];
    for (const fn of providers) {
      try {
        const result = await fn();
        if (result) return result;
      } catch {}
    }
    return null;
  }

  refreshLocationWeather = async function refreshLocationWeatherV19() {
    try {
      setWeatherStatus("正在获取定位...");
      let lat, lon, location = "";
      try {
        const pos = await requestMobilePosition();
        lat = Number(pos.coords.latitude.toFixed(5));
        lon = Number(pos.coords.longitude.toFixed(5));
      } catch {
        setWeatherStatus("定位超时，正在用网络位置获取天气...");
        const approx = await getApproxNetworkLocationV19();
        if (!approx) throw new Error("定位和网络位置都不可用");
        lat = approx.lat;
        lon = approx.lon;
        location = approx.label || "";
      }
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&timezone=auto`;
      const weather = await fetchJsonOrNullV19(weatherUrl);
      if (!weather?.current) throw new Error("天气接口暂时不可用");
      if (!location) {
        const geo = await fetchJsonOrNullV19(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`) || {};
        location = formatLocationV17(geo, lat, lon);
      }
      const current = weather.current;
      const temp = Math.round(current.temperature_2m);
      const feels = Math.round(current.apparent_temperature ?? current.temperature_2m);
      const advice = compactAdviceV17(current);
      const summary = `${weatherCodeText(current.weather_code)} · ${temp}°C · 体感${feels}°C · ${advice}`;
      localStorage.setItem(weatherKey, JSON.stringify({ location, summary, lat, lon, updatedAt: Date.now(), temp, feels, advice }));
      els.topWeather?.classList.remove("loading", "error");
      renderWeatherInfo();
    } catch (error) {
      els.topWeather?.classList.remove("loading");
      setWeatherStatus(`天气获取失败：${error.message || "请检查网络"}`, true);
    }
  };

  function setImageEditModeV19(editing) {
    document.getElementById("imageLightbox")?.classList.toggle("image-editing", Boolean(editing));
    document.getElementById("editImageBtn")?.classList.toggle("hidden", Boolean(editing));
  }
  document.getElementById("editImageBtn")?.addEventListener("click", () => setImageEditModeV19(true));
  const previousOpenImageViewerV19b = typeof openImageViewer === "function" ? openImageViewer : null;
  if (previousOpenImageViewerV19b) openImageViewer = async function openImageViewerV19b(src, att = {}, keepGallery = false) {
    await previousOpenImageViewerV19b(src, att, keepGallery);
    setImageEditModeV19(false);
  };
})();


/* ===== mobile-final.js ===== */
(function () {
  "use strict";

  const DB_NAME = "chen-dushan-notes-offline-v2";
  const DB_STORE = "attachments";
  const WEATHER_KEY = "chen-dushan-mobile-weather-v1";

  const $ = selector => document.querySelector(selector);
  const byId = id => document.getElementById(id);
  const hasFn = name => typeof window[name] === "function" || typeof evalSafe(name) === "function";
  function evalSafe(name) {
    try { return Function(`return typeof ${name} !== "undefined" ? ${name} : undefined`)(); } catch { return undefined; }
  }
  function call(name, ...args) {
    const fn = evalSafe(name);
    return typeof fn === "function" ? fn(...args) : undefined;
  }
  function getVar(name) {
    return evalSafe(name);
  }

  function toastFinal(text) {
    const fn = getVar("toast");
    if (typeof fn === "function") fn(text);
  }

  function setStatusFinal(text, online) {
    const fn = getVar("setStatus");
    if (typeof fn === "function") fn(text, online);
  }

  function setWorkingFinal(text) {
    const fn = getVar("setWorking");
    if (typeof fn === "function") fn(text);
  }

  function nowMsFinal() {
    const fn = getVar("nowMs");
    return typeof fn === "function" ? fn() : Date.now();
  }

  function uniqueIdFinal(prefix) {
    const fn = getVar("uniqueId");
    return typeof fn === "function" ? fn(prefix) : `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("当前 WebView 不支持本地附件存储"));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE, { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("本地附件数据库打开失败"));
    });
  }

  async function saveLocalBlob(file, meta = {}) {
    const db = await openDb();
    const id = meta.id || uniqueIdFinal("blob");
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put({
        id,
        blob: file,
        name: file.name || meta.name || "附件",
        type: file.type || meta.type || "application/octet-stream",
        size: file.size || meta.size || 0,
        durationMs: Number(meta.durationMs || 0),
        createdAt: Date.now(),
      });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("本地附件保存失败"));
    });
    db.close();
    return id;
  }

  async function readLocalBlob(id) {
    const db = await openDb();
    const row = await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error("本地附件读取失败"));
    });
    db.close();
    return row;
  }

  function stripEditorPreview(att) {
    if (!att) return att;
    const { editorPreviewUrl, ...rest } = att;
    return rest;
  }

  async function fileToLocalAttachment(file, prefix = "file", extra = {}) {
    const id = uniqueIdFinal(prefix);
    const localBlobId = await saveLocalBlob(file, { id, durationMs: extra.durationMs || 0 });
    return {
      id,
      localBlobId,
      localOnly: true,
      name: file.name || `${prefix}-${Date.now()}`,
      type: file.type || "application/octet-stream",
      size: file.size || 0,
      durationMs: Number(extra.durationMs || 0) || undefined,
      duration: extra.durationMs ? Math.round(extra.durationMs / 1000) : undefined,
      createdAt: nowMsFinal(),
      editorPreviewUrl: URL.createObjectURL(file),
    };
  }

  const oldFileToAttachment = getVar("fileToAttachment");
  window.fileToAttachment = async function finalFileToAttachment(file, prefix = "file") {
    try {
      return await fileToLocalAttachment(file, prefix);
    } catch {
      if (typeof oldFileToAttachment === "function") return oldFileToAttachment(file, prefix);
      throw new Error("附件保存失败");
    }
  };
  try { Function("fileToAttachment = window.fileToAttachment")(); } catch {}

  const oldAttachmentSrc = getVar("attachmentSrc");
  window.attachmentSrc = function finalAttachmentSrc(att, entryId = "") {
    if (att && att.localBlobId) return `localblob:${att.localBlobId}`;
    return typeof oldAttachmentSrc === "function" ? oldAttachmentSrc(att, entryId) : "";
  };
  try { Function("attachmentSrc = window.attachmentSrc")(); } catch {}

  const oldPlayableAttachmentUrl = getVar("playableAttachmentUrl");
  window.playableAttachmentUrl = async function finalPlayableAttachmentUrl(src) {
    const value = String(src || "");
    if (value.startsWith("localblob:")) {
      if (getVar("objectUrlCache")?.has(value)) return getVar("objectUrlCache").get(value);
      const row = await readLocalBlob(value.slice("localblob:".length));
      if (!row || !row.blob) throw new Error("本地附件不存在");
      const url = URL.createObjectURL(row.blob);
      getVar("objectUrlCache")?.set(value, url);
      return url;
    }
    if (typeof oldPlayableAttachmentUrl === "function") return oldPlayableAttachmentUrl(src);
    return value;
  };
  try { Function("playableAttachmentUrl = window.playableAttachmentUrl")(); } catch {}

  window.addFiles = async function finalAddFiles(files, prefix = "file") {
    const list = Array.from(files || []);
    if (!list.length) return;
    const state = getVar("state");
    const normalizedBase = getVar("normalizedBase");
    const uploadFileToComputer = getVar("uploadFileToComputer");
    const renderAttachments = getVar("renderAttachments");
    const isOnline = typeof normalizedBase === "function" && normalizedBase();
    const additions = [];
    try {
      setWorkingFinal(`正在添加 ${list.length} 个附件...`);
      for (const file of list) {
        if (isOnline && typeof uploadFileToComputer === "function") {
          try {
            setWorkingFinal(`正在上传到电脑：${file.name || "附件"}（0%）`);
            const uploaded = await uploadFileToComputer(file, prefix, pct => setWorkingFinal(`正在上传到电脑：${file.name || "附件"}（${pct || 0}%）`));
            try { uploaded.editorPreviewUrl = URL.createObjectURL(file); } catch {}
            additions.push(uploaded);
            continue;
          } catch (error) {
            setStatusFinal(`电脑上传失败，已保存到手机本地：${error.message || "未知错误"}`, false);
          }
        }
        additions.push(await fileToLocalAttachment(file, prefix));
      }
      state.attachments = (state.attachments || []).concat(additions).slice(0, 20);
      if (typeof renderAttachments === "function") renderAttachments();
      setStatusFinal(isOnline ? "附件已添加；保存后同步电脑" : "附件已保存到手机本地；联网后会同步电脑", Boolean(isOnline));
      toastFinal(`已添加 ${additions.length} 个附件`);
    } catch (error) {
      setStatusFinal("附件添加失败", Boolean(isOnline));
      toastFinal(error.message || "附件添加失败");
    } finally {
      setWorkingFinal("");
    }
  };
  try { Function("addFiles = window.addFiles")(); } catch {}

  async function uploadPendingLocalBlobs(base) {
    const loadStore = getVar("loadStore");
    const saveStore = getVar("saveStore");
    const uploadFileToComputer = getVar("uploadFileToComputer");
    const isImage = getVar("isImage");
    const isVideo = getVar("isVideo");
    const isAudio = getVar("isAudio");
    if (!base || typeof loadStore !== "function" || typeof saveStore !== "function" || typeof uploadFileToComputer !== "function") return;
    const store = loadStore();
    let changed = false;
    for (const item of [...(store.entries || []), ...(store.drafts || [])]) {
      for (const att of (item.attachments || [])) {
        if (!att.localBlobId || att.file || att.url || att.path || att.fileUrl) continue;
        const row = await readLocalBlob(att.localBlobId);
        if (!row || !row.blob) continue;
        const file = new File([row.blob], att.name || row.name || "附件", { type: att.type || row.type || row.blob.type || "application/octet-stream" });
        const kind = typeof isAudio === "function" && isAudio(att) ? "audio" : typeof isVideo === "function" && isVideo(att) ? "video" : typeof isImage === "function" && isImage(att) ? "image" : "file";
        const uploaded = await uploadFileToComputer(file, kind);
        Object.assign(att, stripEditorPreview(uploaded));
        if (row.durationMs || att.durationMs) {
          att.durationMs = Number(att.durationMs || row.durationMs || 0);
          att.duration = Math.round(att.durationMs / 1000);
        }
        delete att.localOnly;
        changed = true;
      }
    }
    if (changed) saveStore(store);
  }

  const oldSyncNow = getVar("syncNow");
  window.syncNow = async function finalSyncNow() {
    const normalizedBase = getVar("normalizedBase");
    const discover = getVar("discover");
    let base = typeof normalizedBase === "function" ? normalizedBase() : "";
    if (!base && typeof discover === "function") base = await discover();
    if (base) {
      try { await uploadPendingLocalBlobs(base); } catch (error) { setStatusFinal(`电脑已连接，但本地附件上传失败：${error.message || "请重试"}`, true); }
    }
    if (typeof oldSyncNow === "function") return oldSyncNow();
  };
  try { Function("syncNow = window.syncNow")(); } catch {}

  function parseDate(value) {
    const m = String(value || "").slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date();
  }
  function formatDate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  function shiftHistoryDate(delta) {
    const state = getVar("state");
    const today = getVar("today");
    const render = getVar("render");
    const base = state.dateFilter || (typeof today === "function" ? today() : formatDate(new Date()));
    const date = parseDate(base);
    date.setDate(date.getDate() + delta);
    state.dateFilter = formatDate(date);
    const input = byId("calendarDateInput");
    if (input) input.value = state.dateFilter;
    if (typeof render === "function") render();
  }
  document.addEventListener("click", event => {
    const prev = event.target.closest("#historyPrevDateBtn");
    const next = event.target.closest("#historyNextDateBtn");
    if (!prev && !next) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    shiftHistoryDate(prev ? -1 : 1);
  }, true);

  async function fetchJson(url) {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }
  async function fetchJsonOrNull(url) {
    try { return await fetchJson(url); } catch { return null; }
  }
  function weatherCodeText(code) {
    const fn = getVar("weatherCodeText");
    return typeof fn === "function" ? fn(code) : "天气";
  }
  function compactAdvice(current) {
    const t = Number(current.apparent_temperature ?? current.temperature_2m ?? 22);
    const rain = Number(current.precipitation || 0) > 0 || [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(Number(current.weather_code));
    const wind = Number(current.wind_speed_10m || 0);
    const wear = t >= 31 ? "短袖透气" : t >= 24 ? "薄长袖" : t >= 16 ? "长袖外套" : "保暖外套";
    const act = rain ? "带伞通勤" : wind >= 28 ? "少骑车" : t >= 32 ? "少暴晒" : "适合散步";
    return `${wear}，${act}。`;
  }
  async function getGpsWithTimeout() {
    const requestMobilePosition = getVar("requestMobilePosition");
    const geoPromise = typeof requestMobilePosition === "function"
      ? requestMobilePosition()
      : new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 7000, maximumAge: 300000 }));
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("定位超时")), 8000));
    return Promise.race([geoPromise, timeout]);
  }
  async function networkLocation() {
    const sources = [
      async () => {
        const data = await fetchJson("https://ipapi.co/json/");
        return data.latitude && data.longitude ? { lat: Number(data.latitude), lon: Number(data.longitude), label: [data.city, data.region, data.country_name].filter(Boolean).join(" · ") } : null;
      },
      async () => {
        const data = await fetchJson("https://ipwho.is/?lang=zh-CN");
        return data.latitude && data.longitude ? { lat: Number(data.latitude), lon: Number(data.longitude), label: [data.city, data.region, data.country].filter(Boolean).join(" · ") } : null;
      }
    ];
    for (const source of sources) {
      try {
        const result = await source();
        if (result) return result;
      } catch {}
    }
    return null;
  }
  window.refreshLocationWeather = async function finalRefreshLocationWeather() {
    const setWeatherStatus = getVar("setWeatherStatus");
    const renderWeatherInfo = getVar("renderWeatherInfo");
    try {
      if (typeof setWeatherStatus === "function") setWeatherStatus("正在获取位置...");
      let lat, lon, location = "";
      try {
        const pos = await getGpsWithTimeout();
        lat = Number(pos.coords.latitude.toFixed(5));
        lon = Number(pos.coords.longitude.toFixed(5));
      } catch {
        if (typeof setWeatherStatus === "function") setWeatherStatus("定位失败，正在用网络位置获取天气...");
        const net = await networkLocation();
        if (!net) throw new Error("定位和网络位置都不可用");
        lat = net.lat;
        lon = net.lon;
        location = net.label || "";
      }
      const weather = await fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&timezone=auto`);
      const current = weather.current;
      if (!current) throw new Error("天气接口暂时不可用");
      if (!location) {
        const geo = await fetchJsonOrNull(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`);
        location = [geo?.city || geo?.locality, geo?.principalSubdivision, geo?.countryName].filter(Boolean).join(" · ") || `纬度${lat.toFixed(2)} · 经度${lon.toFixed(2)}`;
      }
      const temp = Math.round(current.temperature_2m);
      const feels = Math.round(current.apparent_temperature ?? current.temperature_2m);
      const summary = `${weatherCodeText(current.weather_code)} · ${temp}°C · 体感${feels}°C · ${compactAdvice(current)}`;
      localStorage.setItem(WEATHER_KEY, JSON.stringify({ location, summary, lat, lon, updatedAt: Date.now(), temp, feels }));
      byId("topWeather")?.classList.remove("loading", "error");
      if (typeof renderWeatherInfo === "function") renderWeatherInfo();
      else {
        if (byId("locationText")) byId("locationText").textContent = location;
        if (byId("weatherText")) byId("weatherText").textContent = summary;
      }
    } catch (error) {
      byId("topWeather")?.classList.remove("loading");
      if (typeof setWeatherStatus === "function") setWeatherStatus(`天气获取失败：${error.message || "请检查网络"}`, true);
    }
  };
  try { Function("refreshLocationWeather = window.refreshLocationWeather")(); } catch {}

  function fmtTime(seconds) {
    const n = Math.max(0, Math.floor(Number(seconds || 0)));
    return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
  }
  function updateAudioUi() {
    const audio = byId("audioPlayer");
    const seek = byId("audioSeekBar");
    if (!audio || !seek) return;
    const fixed = Number(audio.dataset.fixedDuration || 0);
    const native = Number.isFinite(audio.duration) && audio.duration > 0 && audio.duration < 3600 ? audio.duration : 0;
    const duration = fixed || native;
    const current = duration ? Math.min(audio.currentTime || 0, duration) : 0;
    seek.value = duration ? String(Math.round((current / duration) * 1000)) : "0";
    if (byId("audioCurrentTime")) byId("audioCurrentTime").textContent = fmtTime(current);
    if (byId("audioDuration")) byId("audioDuration").textContent = duration ? fmtTime(duration) : "0:00";
    if (byId("audioPlayToggle")) byId("audioPlayToggle").textContent = audio.paused ? "▶" : "Ⅱ";
  }
  window.openAudioViewer = function finalOpenAudioViewer(src, att = {}) {
    const audio = byId("audioPlayer");
    if (!audio) return call("showAttachmentViewer", src, att);
    if (byId("audioViewerTitle")) byId("audioViewerTitle").textContent = att.name || "音频播放器";
    if (byId("audioMetaText")) byId("audioMetaText").textContent = `${att.type || "音频附件"}${att.size ? ` · ${call("formatBytes", att.size) || att.size}` : ""}`;
    audio.controls = false;
    audio.dataset.fixedDuration = att.durationMs ? String(Number(att.durationMs) / 1000) : att.duration ? String(Number(att.duration)) : "";
    audio.src = src;
    audio.load();
    byId("audioLightbox")?.classList.remove("hidden");
    audio.play().catch(() => {});
    updateAudioUi();
  };
  try { Function("openAudioViewer = window.openAudioViewer")(); } catch {}
  ["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended"].forEach(evt => byId("audioPlayer")?.addEventListener(evt, updateAudioUi));
  byId("audioPlayToggle")?.addEventListener("click", () => {
    const audio = byId("audioPlayer");
    if (!audio?.src) return;
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    updateAudioUi();
  });
  byId("audioSeekBar")?.addEventListener("input", () => {
    const audio = byId("audioPlayer");
    const seek = byId("audioSeekBar");
    if (!audio || !seek) return;
    const duration = Number(audio.dataset.fixedDuration || 0) || (Number.isFinite(audio.duration) ? audio.duration : 0);
    if (duration > 0) audio.currentTime = (Number(seek.value || 0) / 1000) * duration;
    updateAudioUi();
  });

  function setImageEditing(enabled) {
    byId("imageLightbox")?.classList.toggle("image-editing", Boolean(enabled));
  }
  byId("editImageBtn")?.addEventListener("click", () => setImageEditing(true));
  const oldOpenImageViewer = getVar("openImageViewer");
  window.openImageViewer = async function finalOpenImageViewer(src, att = {}, keepGallery = false) {
    const raw = att.rawSrc || att.src || att.url || att.path || (att.file ? `/uploads/${att.file}` : "") || src;
    const full = await window.playableAttachmentUrl(raw).catch(() => src);
    if (typeof oldOpenImageViewer === "function") await oldOpenImageViewer(full, { ...att, rawSrc: raw }, keepGallery);
    setImageEditing(false);
    const editor = getVar("imageEditor");
    if (editor) editor.originalSrc = raw;
  };
  try { Function("openImageViewer = window.openImageViewer")(); } catch {}
  async function downloadOriginalImage(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const editor = getVar("imageEditor");
    const raw = editor?.originalSrc || editor?.context?.rawSrc || editor?.src;
    if (!raw) return toastFinal("没有可下载的原图");
    try {
      const url = await window.playableAttachmentUrl(raw);
      const a = document.createElement("a");
      a.href = url;
      a.download = editor?.name || "原图";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (error) {
      toastFinal(error.message || "原图下载失败");
    }
  }
  byId("downloadOriginalImageBtn")?.addEventListener("click", downloadOriginalImage, true);
  byId("downloadOriginalImageTopBtn")?.addEventListener("click", downloadOriginalImage, true);

  window.firstCoverAttachment = function finalFirstCoverAttachment(item) {
    const atts = Array.isArray(item?.attachments) ? item.attachments : [];
    const isImage = getVar("isImage");
    const isVideo = getVar("isVideo");
    const attachmentSrc = getVar("attachmentSrc");
    const hasSrc = att => typeof attachmentSrc === "function" ? Boolean(attachmentSrc(att, item?.id || "")) : Boolean(att?.url || att?.path || att?.file || att?.localBlobId || att?.dataUrl);
    const image = atts.find(att => typeof isImage === "function" && isImage(att) && hasSrc(att));
    if (image) return { att: image, kind: "image" };
    const video = atts.find(att => typeof isVideo === "function" && isVideo(att) && hasSrc(att));
    return video ? { att: video, kind: "video" } : null;
  };
  try { Function("firstCoverAttachment = window.firstCoverAttachment")(); } catch {}
})();


/* ===== mobile-cleanup.js ===== */
(function () {
  "use strict";

  const DB_NAME = "chen-dushan-notes-offline-v2";
  const DB_STORE = "attachments";
  const byId = id => document.getElementById(id);
  const getVar = name => {
    try { return Function(`return typeof ${name} !== "undefined" ? ${name} : undefined`)(); } catch { return undefined; }
  };
  const call = (name, ...args) => {
    const fn = getVar(name);
    return typeof fn === "function" ? fn(...args) : undefined;
  };
  const toast = text => call("toast", text);
  const setStatus = (text, online) => call("setStatus", text, online);
  const setWorking = text => call("setWorking", text);
  const nowMs = () => {
    const fn = getVar("nowMs");
    return typeof fn === "function" ? fn() : Date.now();
  };
  const uniqueId = prefix => {
    const fn = getVar("uniqueId");
    return typeof fn === "function" ? fn(prefix) : `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  };

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("当前 WebView 不支持本地附件存储"));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE, { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("本地附件数据库打开失败"));
    });
  }

  async function saveLocalBlob(file, meta = {}) {
    const db = await openDb();
    const id = meta.id || uniqueId("blob");
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put({
        id,
        blob: file,
        name: file.name || meta.name || "附件",
        type: file.type || meta.type || "application/octet-stream",
        size: file.size || meta.size || 0,
        durationMs: Number(meta.durationMs || 0),
        createdAt: Date.now(),
      });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("本地附件保存失败"));
    });
    db.close();
    return id;
  }

  async function readLocalBlob(id) {
    const db = await openDb();
    const row = await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error("本地附件读取失败"));
    });
    db.close();
    return row;
  }

  async function localAttachmentFromFile(file, prefix = "file", extra = {}) {
    const id = uniqueId(prefix);
    const localBlobId = await saveLocalBlob(file, { id, durationMs: extra.durationMs || 0 });
    return {
      id,
      localBlobId,
      localOnly: true,
      name: file.name || `${prefix}-${Date.now()}`,
      type: file.type || "application/octet-stream",
      size: file.size || 0,
      durationMs: Number(extra.durationMs || 0) || undefined,
      duration: extra.durationMs ? Math.round(extra.durationMs / 1000) : undefined,
      createdAt: nowMs(),
      editorPreviewUrl: URL.createObjectURL(file),
    };
  }

  const oldAttachmentSrc = getVar("attachmentSrc") || window.attachmentSrc;
  window.attachmentSrc = function cleanupAttachmentSrc(att, entryId = "") {
    if (att?.localBlobId) return `localblob:${att.localBlobId}`;
    return typeof oldAttachmentSrc === "function" ? oldAttachmentSrc(att, entryId) : "";
  };
  try { Function("attachmentSrc = window.attachmentSrc")(); } catch {}

  const objectUrls = new Map();
  const oldPlayable = getVar("playableAttachmentUrl") || window.playableAttachmentUrl;
  window.playableAttachmentUrl = async function cleanupPlayableAttachmentUrl(src) {
    const value = String(src || "");
    if (value.startsWith("localblob:")) {
      if (objectUrls.has(value)) return objectUrls.get(value);
      const row = await readLocalBlob(value.slice("localblob:".length));
      if (!row?.blob) throw new Error("本地附件不存在");
      const url = URL.createObjectURL(row.blob);
      objectUrls.set(value, url);
      return url;
    }
    return typeof oldPlayable === "function" ? oldPlayable(src) : value;
  };
  try { Function("playableAttachmentUrl = window.playableAttachmentUrl")(); } catch {}

  window.fileToAttachment = async function cleanupFileToAttachment(file, prefix = "file") {
    return localAttachmentFromFile(file, prefix);
  };
  try { Function("fileToAttachment = window.fileToAttachment")(); } catch {}

  window.addFiles = async function cleanupAddFiles(files, prefix = "file") {
    const list = Array.from(files || []);
    if (!list.length) return;
    const state = getVar("state");
    const normalizedBase = getVar("normalizedBase");
    const uploadFileToComputer = getVar("uploadFileToComputer");
    const renderAttachments = getVar("renderAttachments");
    const isOnline = typeof normalizedBase === "function" && Boolean(normalizedBase());
    const additions = [];
    try {
      setWorking(`正在添加 ${list.length} 个附件...`);
      for (const file of list) {
        if (isOnline && typeof uploadFileToComputer === "function") {
          try {
            setWorking(`正在上传到电脑：${file.name || "附件"}（0%）`);
            const uploaded = await uploadFileToComputer(file, prefix, pct => {
              setWorking(`正在上传到电脑：${file.name || "附件"}（${pct || 0}%）`);
            });
            try { uploaded.editorPreviewUrl = URL.createObjectURL(file); } catch {}
            additions.push(uploaded);
            continue;
          } catch (error) {
            setStatus(`电脑上传失败，已保存到手机本地：${error.message || "未知错误"}`, false);
          }
        }
        additions.push(await localAttachmentFromFile(file, prefix));
      }
      state.attachments = (state.attachments || []).concat(additions).slice(0, 20);
      if (typeof renderAttachments === "function") renderAttachments();
      setStatus(isOnline ? "附件已添加；保存后同步电脑" : "附件已保存到手机本地；联网后会同步电脑", Boolean(isOnline));
      toast(`已添加 ${additions.length} 个附件`);
    } catch (error) {
      setStatus("附件添加失败", Boolean(isOnline));
      toast(error.message || "附件添加失败");
    } finally {
      setWorking("");
    }
  };
  try { Function("addFiles = window.addFiles")(); } catch {}

  window.firstCoverAttachment = function cleanupFirstCoverAttachment(item) {
    const atts = Array.isArray(item?.attachments) ? item.attachments : [];
    const isImage = getVar("isImage");
    const isVideo = getVar("isVideo");
    const src = getVar("attachmentSrc") || window.attachmentSrc;
    const hasSrc = att => typeof src === "function" ? Boolean(src(att, item?.id || "")) : Boolean(att?.url || att?.path || att?.file || att?.localBlobId || att?.dataUrl);
    const image = atts.find(att => typeof isImage === "function" && isImage(att) && hasSrc(att));
    if (image) return { att: image, kind: "image" };
    const video = atts.find(att => typeof isVideo === "function" && isVideo(att) && hasSrc(att));
    return video ? { att: video, kind: "video" } : null;
  };
  try { Function("firstCoverAttachment = window.firstCoverAttachment")(); } catch {}

  function fmtTime(sec) {
    const total = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  }

  function updateAudioUi() {
    const audio = byId("audioPlayer");
    const seek = byId("audioSeekBar");
    if (!audio || !seek) return;
    const fixed = Number(audio.dataset.fixedDuration || 0);
    const native = Number.isFinite(audio.duration) && audio.duration > 0 && audio.duration < 3600 ? audio.duration : 0;
    const duration = fixed || native;
    const current = duration ? Math.min(audio.currentTime || 0, duration) : 0;
    seek.value = duration ? String(Math.round((current / duration) * 1000)) : "0";
    if (byId("audioCurrentTime")) byId("audioCurrentTime").textContent = fmtTime(current);
    if (byId("audioDuration")) byId("audioDuration").textContent = duration ? fmtTime(duration) : "0:00";
    if (byId("audioPlayToggle")) byId("audioPlayToggle").textContent = audio.paused ? "▶" : "Ⅱ";
  }

  const oldAudioViewer = getVar("openAudioViewer") || window.openAudioViewer;
  window.openAudioViewer = function cleanupOpenAudioViewer(src, att = {}) {
    const audio = byId("audioPlayer");
    if (!audio) return typeof oldAudioViewer === "function" ? oldAudioViewer(src, att) : undefined;
    if (byId("audioViewerTitle")) byId("audioViewerTitle").textContent = att.name || "音频播放器";
    if (byId("audioMetaText")) byId("audioMetaText").textContent = `${att.type || "音频附件"}${att.size ? ` · ${call("formatBytes", att.size) || att.size}` : ""}`;
    audio.controls = false;
    audio.dataset.fixedDuration = att.durationMs ? String(Number(att.durationMs) / 1000) : att.duration ? String(Number(att.duration)) : "";
    audio.src = src;
    audio.load();
    byId("audioLightbox")?.classList.remove("hidden");
    audio.play().catch(() => {});
    updateAudioUi();
  };
  try { Function("openAudioViewer = window.openAudioViewer")(); } catch {}
  ["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended"].forEach(evt => byId("audioPlayer")?.addEventListener(evt, updateAudioUi));
  byId("audioPlayToggle")?.addEventListener("click", () => {
    const audio = byId("audioPlayer");
    if (!audio?.src) return;
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    updateAudioUi();
  });
  byId("audioSeekBar")?.addEventListener("input", () => {
    const audio = byId("audioPlayer");
    const seek = byId("audioSeekBar");
    if (!audio || !seek) return;
    const duration = Number(audio.dataset.fixedDuration || 0) || (Number.isFinite(audio.duration) ? audio.duration : 0);
    if (duration > 0) audio.currentTime = (Number(seek.value || 0) / 1000) * duration;
    updateAudioUi();
  });

  function setImageEditing(enabled) {
    byId("imageLightbox")?.classList.toggle("image-editing", Boolean(enabled));
  }
  byId("editImageBtn")?.addEventListener("click", () => setImageEditing(true));
  const oldOpenImageViewer = getVar("openImageViewer") || window.openImageViewer;
  window.openImageViewer = async function cleanupOpenImageViewer(src, att = {}, keepGallery = false) {
    const raw = att.rawSrc || att.src || att.url || att.path || (att.file ? `/uploads/${att.file}` : "") || src;
    const full = await window.playableAttachmentUrl(raw).catch(() => src);
    if (typeof oldOpenImageViewer === "function") await oldOpenImageViewer(full, { ...att, rawSrc: raw }, keepGallery);
    setImageEditing(false);
    const editor = getVar("imageEditor");
    if (editor) editor.originalSrc = raw;
  };
  try { Function("openImageViewer = window.openImageViewer")(); } catch {}

  async function downloadOriginalImage(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const editor = getVar("imageEditor");
    const raw = editor?.originalSrc || editor?.context?.rawSrc || editor?.src;
    if (!raw) return toast("没有可下载的原图");
    try {
      const url = await window.playableAttachmentUrl(raw);
      const a = document.createElement("a");
      a.href = url;
      a.download = editor?.name || "原图";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (error) {
      toast(error.message || "原图下载失败");
    }
  }
  byId("downloadOriginalImageBtn")?.addEventListener("click", downloadOriginalImage, true);
  byId("downloadOriginalImageTopBtn")?.addEventListener("click", downloadOriginalImage, true);
})();


/* ===== mobile-hardfix.js ===== */
(function () {
  "use strict";

  const WEATHER_KEY = "chen-dushan-mobile-weather-v1";
  const byId = id => document.getElementById(id);
  const getVar = name => {
    try { return Function(`return typeof ${name} !== "undefined" ? ${name} : undefined`)(); } catch { return undefined; }
  };
  const call = (name, ...args) => {
    const fn = getVar(name);
    return typeof fn === "function" ? fn(...args) : undefined;
  };

  async function fetchJson(url, options = {}) {
    const res = await fetch(url, { cache: "no-store", ...options });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function authHeader() {
    const fn = getVar("authHeader");
    if (typeof fn === "function") return fn();
    const user = byId("username")?.value?.trim() || "chen";
    const pass = byId("password")?.value || "";
    return `Basic ${btoa(unescape(encodeURIComponent(`${user}:${pass}`)))}`;
  }

  function normalizedBase() {
    const fn = getVar("normalizedBase");
    if (typeof fn === "function") return fn();
    const raw = byId("serverUrl")?.value || "";
    if (!raw.trim()) return "";
    try {
      const url = new URL(/^https?:\/\//i.test(raw) ? raw : `http://${raw}`);
      return url.origin;
    } catch {
      return "";
    }
  }

  function weatherText(code) {
    const value = Number(code);
    if ([0, 1].includes(value)) return "晴";
    if ([2, 3].includes(value)) return "多云";
    if ([45, 48].includes(value)) return "雾";
    if ([51, 53, 55, 56, 57].includes(value)) return "小雨";
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(value)) return "雨";
    if ([71, 73, 75, 77, 85, 86].includes(value)) return "雪";
    if ([95, 96, 99].includes(value)) return "雷雨";
    return "天气";
  }

  function advice(current) {
    const temp = Number(current.temperature_2m);
    const wind = Number(current.wind_speed_10m);
    const code = Number(current.weather_code);
    if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return "带伞出门";
    if (Number.isFinite(temp) && temp >= 32) return "注意防晒补水";
    if (Number.isFinite(temp) && temp <= 10) return "注意加衣保暖";
    if (Number.isFinite(wind) && wind >= 28) return "风大少带轻物";
    return "适合正常出行";
  }

  function setWeatherStatus(text, error = false) {
    const card = byId("topWeather");
    card?.classList.toggle("loading", !error);
    card?.classList.toggle("error", Boolean(error));
    if (byId("weatherText")) byId("weatherText").textContent = text;
  }

  function renderWeather(payload) {
    const location = payload.location || payload.locality || "当前位置";
    const temp = Number.isFinite(Number(payload.temperature)) ? Math.round(payload.temperature)
      : Number.isFinite(Number(payload.temp)) ? Math.round(payload.temp) : null;
    const feels = Number.isFinite(Number(payload.feelsLike)) ? Math.round(payload.feelsLike)
      : Number.isFinite(Number(payload.feels)) ? Math.round(payload.feels) : temp;
    const condition = payload.condition || weatherText(payload.weatherCode);
    const air = payload.airQuality ? `；空气：${payload.airQuality}` : "";
    const summary = temp == null ? `${condition}${air}` : `${condition} · ${temp}°C · 体感${feels}°C${air}`;
    if (byId("locationText")) byId("locationText").textContent = location;
    if (byId("weatherText")) byId("weatherText").textContent = summary;
    byId("topWeather")?.classList.remove("loading", "error");
    try { localStorage.setItem(WEATHER_KEY, JSON.stringify({ ...payload, location, summary, updatedAt: Date.now() })); } catch {}
  }

  async function gpsPosition() {
    const geo = window.Capacitor?.Plugins?.Geolocation || window.Capacitor?.Geolocation;
    if (geo?.requestPermissions) {
      await geo.requestPermissions().catch(() => null);
    }
    if (geo?.getCurrentPosition) {
      return geo.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 });
    }
    if (!navigator.geolocation) throw new Error("手机不支持定位");
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 });
    });
  }

  async function reverseGeocode(lat, lon) {
    try {
      const data = await fetchJson(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=zh`);
      return [data.locality || data.city, data.principalSubdivision, data.countryName].filter(Boolean).join(" - ") || "当前位置";
    } catch {
      return "当前位置";
    }
  }

  async function weatherByCoords(lat, lon, source = "手机定位") {
    const data = await fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m&timezone=auto`);
    const current = data.current || {};
    return {
      source,
      latitude: lat,
      longitude: lon,
      location: await reverseGeocode(lat, lon),
      temperature: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      windSpeed: current.wind_speed_10m,
      windDirection: current.wind_direction_10m,
      weatherCode: current.weather_code,
      condition: weatherText(current.weather_code),
      tip: advice(current),
    };
  }

  async function publicIpWeather() {
    const providers = [
      async () => {
        const data = await fetchJson("https://ipapi.co/json/");
        return { lat: Number(data.latitude), lon: Number(data.longitude), location: [data.city, data.region, data.country_name].filter(Boolean).join(" - ") };
      },
      async () => {
        const data = await fetchJson("https://ipwho.is/?lang=zh-CN");
        return { lat: Number(data.latitude), lon: Number(data.longitude), location: [data.city, data.region, data.country].filter(Boolean).join(" - ") };
      },
    ];
    for (const provider of providers) {
      try {
        const pos = await provider();
        if (Number.isFinite(pos.lat) && Number.isFinite(pos.lon)) {
          const result = await weatherByCoords(pos.lat, pos.lon, "网络位置");
          if (pos.location) result.location = pos.location;
          return result;
        }
      } catch {}
    }
    throw new Error("网络位置不可用");
  }

  async function computerWeatherFallback() {
    const base = normalizedBase();
    if (!base) throw new Error("未连接电脑");
    const data = await fetchJson(`${base}/api/weather-fallback`, { headers: { Authorization: authHeader() } });
    if (!data.ok || !data.weather) throw new Error(data.error || "电脑天气不可用");
    return { ...data.weather, source: data.weather.source || "电脑端 IP 兜底" };
  }

  window.refreshLocationWeather = async function refreshLocationWeatherHardfix() {
    setWeatherStatus("正在获取手机定位...");
    try {
      const pos = await gpsPosition();
      const lat = Number(pos.coords.latitude);
      const lon = Number(pos.coords.longitude);
      setWeatherStatus("已定位，正在获取天气...");
      return renderWeather(await weatherByCoords(lat, lon, "手机定位"));
    } catch {
      setWeatherStatus("定位不可用，正在用网络位置获取天气...");
    }

    try {
      return renderWeather(await publicIpWeather());
    } catch {
      try {
        setWeatherStatus("网络位置失败，正在尝试电脑兜底...");
        return renderWeather(await computerWeatherFallback());
      } catch (error) {
        byId("topWeather")?.classList.remove("loading");
        setWeatherStatus(`天气获取失败：${error.message || "请检查网络"}`, true);
      }
    }
  };
  try { Function("refreshLocationWeather = window.refreshLocationWeather")(); } catch {}
  let lastWeatherRefresh = 0;
  function refreshWeatherOnOpen() {
    if (document.hidden || !navigator.onLine || Date.now() - lastWeatherRefresh < 60000) return;
    lastWeatherRefresh = Date.now();
    window.refreshLocationWeather();
  }
  window.addEventListener("online", refreshWeatherOnOpen);
  document.addEventListener("visibilitychange", refreshWeatherOnOpen);
  setTimeout(refreshWeatherOnOpen, 300);

  const imageState = { src: "", name: "图片", gallery: [], index: 0 };

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  function loadStore() {
    const fn = getVar("loadStore");
    if (typeof fn === "function") return fn();
    try {
      const raw = JSON.parse(localStorage.getItem("chen-dushan-mobile-store-v6") || "{}");
      return { entries: raw.entries || [], drafts: raw.drafts || [] };
    } catch {
      return { entries: [], drafts: [] };
    }
  }

  function isImage(att) {
    const fn = getVar("isImage");
    if (typeof fn === "function") return fn(att);
    return String(att?.type || "").startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp)$/i.test(att?.name || att?.file || att?.url || "");
  }

  function isVideo(att) {
    const fn = getVar("isVideo");
    if (typeof fn === "function") return fn(att);
    return String(att?.type || "").startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(att?.name || att?.file || att?.url || "");
  }

  function isAudio(att) {
    const fn = getVar("isAudio");
    if (typeof fn === "function") return fn(att);
    const text = `${att?.type || ""} ${att?.name || ""} ${att?.file || ""}`;
    return String(att?.type || "").startsWith("audio/") || /audio\/webm|录音|\.m4a|\.mp3|\.wav|\.webm/i.test(text);
  }

  function fileSize(size) {
    const fn = getVar("formatBytes");
    if (typeof fn === "function") return fn(size);
    const n = Number(size || 0);
    if (!n) return "";
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1024 / 1024).toFixed(1)} MB`;
  }

  function itemDate(item) {
    const raw = item?.date || item?.createdAt || item?.updatedAt || Date.now();
    if (/^\d{4}-\d{2}-\d{2}/.test(String(raw))) return String(raw).slice(0, 10);
    const d = new Date(Number(raw) || raw);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("zh-CN");
  }

  function itemType(item) {
    if (item?.type === "task") return "事项";
    if (item?.type === "idea") return "灵感";
    return "日记";
  }

  function attachmentSource(att, entryId = "") {
    const fn = window.attachmentSrc || getVar("attachmentSrc");
    if (typeof fn === "function") return fn(att, entryId);
    return att?.dataUrl || att?.url || att?.path || (att?.file ? `/uploads/${att.file}` : "");
  }

  function findRecord(id, draftFlag = false) {
    const store = loadStore();
    const list = draftFlag ? store.drafts : store.entries;
    return (list || []).find(item => String(item.id) === String(id)) || null;
  }

  function ensureDetailSheet() {
    let sheet = byId("hardRecordDetail");
    if (sheet) return sheet;
    sheet = document.createElement("section");
    sheet.id = "hardRecordDetail";
    sheet.className = "hard-detail hidden";
    sheet.innerHTML = `
      <div class="hard-detail-panel">
        <div class="hard-detail-head">
          <div>
            <h2 id="hardDetailTitle"></h2>
            <p id="hardDetailMeta"></p>
          </div>
          <div class="hard-detail-actions">
            <button id="hardDetailFavorite" type="button">收藏</button>
            <button id="hardDetailEdit" class="primary" type="button">编辑记录</button>
            <button id="hardDetailClose" type="button">关闭</button>
          </div>
        </div>
        <div id="hardDetailContent" class="hard-detail-content"></div>
        <div id="hardDetailAttachments" class="hard-detail-attachments"></div>
      </div>`;
    document.body.appendChild(sheet);
    byId("hardDetailClose")?.addEventListener("click", () => sheet.classList.add("hidden"));
    sheet.addEventListener("click", event => {
      if (event.target === sheet) sheet.classList.add("hidden");
    });
    return sheet;
  }

  async function mediaSrc(att, entryId = "") {
    const src = attachmentSource(att, entryId);
    return resolveImageUrl(src);
  }

  async function downloadAttachment(att, entryId = "") {
    const src = await mediaSrc(att, entryId).catch(() => attachmentSource(att, entryId));
    if (!src) return call("toast", "没有可下载的附件");
    const a = document.createElement("a");
    a.href = src;
    a.download = att.name || att.file || "附件";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function openAttachmentExternal(att, entryId = "") {
    const src = await mediaSrc(att, entryId).catch(() => attachmentSource(att, entryId));
    if (!src) return call("toast", "没有可打开的附件");
    const absolute = /^https?:\/\//i.test(src) || src.startsWith("blob:") || src.startsWith("data:")
      ? src
      : `${normalizedBase()}${src.startsWith("/") ? src : `/${src}`}`;
    if (window.Capacitor?.Plugins?.Browser?.open && /^https?:\/\//i.test(absolute)) {
      await window.Capacitor.Plugins.Browser.open({ url: absolute }).catch(() => window.open(absolute, "_blank"));
    } else {
      window.open(absolute, "_blank");
    }
  }

  function openRecordDetailHardfix(id, draftFlag = false) {
    const item = findRecord(id, draftFlag);
    if (!item) return call("toast", "记录不存在");
    const sheet = ensureDetailSheet();
    byId("hardDetailTitle").textContent = item.title || "未命名记录";
    byId("hardDetailMeta").textContent = `${itemDate(item)} · ${itemType(item)} · 更新于 ${item.updatedAt ? new Date(Number(item.updatedAt)).toLocaleString("zh-CN") : ""}`;
    byId("hardDetailContent").textContent = item.content || "没有正文内容";
    byId("hardDetailEdit").onclick = () => {
      sheet.classList.add("hidden");
      const edit = getVar("editItem");
      if (typeof edit === "function") edit(item.id, Boolean(draftFlag));
      else document.querySelector(`[data-edit="${CSS.escape(String(item.id))}"]`)?.click();
    };
    byId("hardDetailFavorite").onclick = () => {
      const fav = getVar("toggleFavorite");
      if (typeof fav === "function") fav(item.id, Boolean(draftFlag));
    };

    const wrap = byId("hardDetailAttachments");
    wrap.innerHTML = "";
    const atts = Array.isArray(item.attachments) ? item.attachments : [];
    if (!atts.length) {
      wrap.innerHTML = `<p class="hint">这条记录没有附件</p>`;
    } else {
      for (const att of atts) {
        const row = document.createElement("div");
        row.className = "hard-detail-attachment";
        const name = att.name || att.file || "附件";
        const meta = [att.type || "文件", fileSize(att.size)].filter(Boolean).join(" · ");
        if (isImage(att)) {
          row.innerHTML = `<div class="hard-file-card"><button type="button" class="hard-image-row"><span class="hard-file-icon">IMG</span><span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(meta)} · 点击查看</small></span></button><div class="hard-file-actions"><button type="button" data-open-file>打开</button><button type="button" data-download-file>下载</button></div></div>`;
          row.querySelector(".hard-image-row").onclick = () => openImageGalleryForItem(item, att);
        } else if (isAudio(att)) {
          row.innerHTML = `<div class="hard-file-card"><div class="hard-media-row"><span class="hard-file-icon">AUD</span><div><strong>${escapeHtml(name)}</strong><audio controls preload="metadata"></audio><small>${escapeHtml(meta)}</small></div></div><div class="hard-file-actions"><button type="button" data-open-file>打开</button><button type="button" data-download-file>下载</button></div></div>`;
          mediaSrc(att, item.id).then(src => { row.querySelector("audio").src = src; }).catch(() => {});
        } else if (isVideo(att)) {
          row.innerHTML = `<div class="hard-file-card"><div class="hard-media-row"><span class="hard-file-icon">VID</span><div><strong>${escapeHtml(name)}</strong><video controls playsinline preload="metadata"></video><small>${escapeHtml(meta)}</small></div></div><div class="hard-file-actions"><button type="button" data-open-file>打开</button><button type="button" data-download-file>下载</button></div></div>`;
          mediaSrc(att, item.id).then(src => { row.querySelector("video").src = src; }).catch(() => {});
        } else {
          row.innerHTML = `<div class="hard-file-card"><button type="button" class="hard-file-row"><span class="hard-file-icon">FILE</span><span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(meta)} · 用浏览器/系统打开</small></span></button><div class="hard-file-actions"><button type="button" data-open-file>打开</button><button type="button" data-download-file>下载</button></div></div>`;
          row.querySelector(".hard-file-row").onclick = () => openAttachmentExternal(att, item.id);
        }
        row.querySelector("[data-open-file]")?.addEventListener("click", event => {
          event.preventDefault();
          openAttachmentExternal(att, item.id);
        });
        row.querySelector("[data-download-file]")?.addEventListener("click", event => {
          event.preventDefault();
          downloadAttachment(att, item.id);
        });
        wrap.appendChild(row);
      }
    }
    sheet.classList.remove("hidden");
  }

  async function resolveImageUrl(src) {
    const playable = window.playableAttachmentUrl || getVar("playableAttachmentUrl");
    if (typeof playable === "function") return playable(src);
    return src;
  }

  let imageRequest = 0;
  async function showImageAt(index, thumbnail = "") {
    const request = ++imageRequest;
    const item = imageState.gallery[index] || imageState.gallery[0];
    if (!item) return;
    imageState.index = index;
    imageState.src = item.src;
    imageState.name = item.name || "图片";
    if (byId("imageViewerTitle")) byId("imageViewerTitle").textContent = imageState.name;
    if (byId("imageGalleryCounter")) byId("imageGalleryCounter").textContent = `${index + 1} / ${imageState.gallery.length}`;
    const img = byId("imageViewerImg");
    if (img) {
      img.alt = imageState.name;
      const status = byId("imageLoadStatus");
      if (thumbnail) img.src = thumbnail;
      else img.removeAttribute("src");
      status.textContent = "正在加载原图…";
      try {
        const resolved = await resolveImageUrl(item.src);
        if (request !== imageRequest) return;
        if (resolved === thumbnail) { status.textContent = ""; return; }
        const probe = new Image();
        probe.src = resolved;
        await probe.decode();
        if (request !== imageRequest) return;
        img.src = resolved;
        status.textContent = "";
      } catch {
        if (request === imageRequest) status.textContent = "原图加载失败，请关闭后重试。";
      }
    }
  }

  window.openImageViewer = async function openImageViewerHardfix(src, att = {}) {
    imageState.gallery = [{ src: att.rawSrc || att.src || att.url || att.path || (att.file ? `/uploads/${att.file}` : "") || src, name: att.name || att.file || "图片" }];
    imageState.index = 0;
    byId("imageLightbox")?.classList.remove("hidden");
    await showImageAt(0);
  };
  try { Function("openImageViewer = window.openImageViewer")(); } catch {}

  function openImageGalleryForItem(item, startAtt = null, thumbnail = "") {
    const images = (item.attachments || []).filter(isImage);
    imageState.gallery = images.map(att => ({
      src: attachmentSource(att, item.id),
      name: att.name || att.file || "图片",
    })).filter(row => row.src);
    const idx = Math.max(0, images.findIndex(att => att === startAtt));
    if (!imageState.gallery.length) return call("toast", "没有可查看的图片");
    byId("imageLightbox")?.classList.remove("hidden");
    showImageAt(Math.min(idx, imageState.gallery.length - 1), thumbnail);
  }

  document.addEventListener("click", event => {
    const filePreview = event.target.closest(".doc-card,.detail-file-row,[data-open-attachment]");
    if (filePreview && !event.target.closest("[data-download-file]")) {
      const src = filePreview.dataset.attachmentSrc || filePreview.dataset.src || "";
      const name = filePreview.dataset.attachmentName || filePreview.textContent?.trim() || "附件";
      const type = filePreview.dataset.attachmentType || "";
      if (src && !/^image|audio|video/.test(type)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openAttachmentExternal({ url: src, name, type });
        return;
      }
    }
    const detailBtn = event.target.closest("[data-open-record-detail]");
    if (detailBtn) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openRecordDetailHardfix(detailBtn.dataset.openRecordDetail, detailBtn.dataset.draft === "1");
      return;
    }
    const galleryBtn = event.target.closest("[data-open-image-gallery]");
    if (galleryBtn) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const item = findRecord(galleryBtn.dataset.openImageGallery, galleryBtn.dataset.draft === "1");
      if (item) {
        const images = (item.attachments || []).filter(isImage);
        openImageGalleryForItem(item, images[Number(galleryBtn.dataset.galleryIndex || 0)] || images[0], galleryBtn.querySelector("img")?.currentSrc || "");
      }
      return;
    }
    const card = event.target.closest(".note.record-card[data-entry-card]");
    if (!card) return;
    const cover = event.target.closest("img.note-bg-img");
    if (cover && cover.naturalWidth) {
      const item = findRecord(card.dataset.entryCard,card.dataset.draft === "1");
      const image = item?.attachments?.filter(isImage)[Number(card.dataset.coverGalleryIndex || 0)];
      if (image) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openImageGalleryForItem(item,image,cover.currentSrc);
        return;
      }
    }
    if (event.target.closest("button,a,input,select,textarea,label,.note-actions,.cover-actions,[data-edit],[data-remove],[data-favorite],[data-open-attachment]")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openRecordDetailHardfix(card.dataset.entryCard, card.dataset.draft === "1");
  }, true);

  byId("imagePrevBtn")?.addEventListener("click", event => {
    event.preventDefault();
    if (imageState.gallery.length > 1) showImageAt(Math.max(0, imageState.index - 1));
  }, true);
  byId("imageNextBtn")?.addEventListener("click", event => {
    event.preventDefault();
    if (imageState.gallery.length > 1) showImageAt(Math.min(imageState.gallery.length - 1, imageState.index + 1));
  }, true);
  byId("downloadOriginalImageTopBtn")?.addEventListener("click", async event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!imageState.src) return call("toast", "没有可下载的原图");
    const src = imageState.src, name = imageState.name || "原图";
    const plugin = window.Capacitor?.isNativePlatform?.() && window.Capacitor.registerPlugin("ImageSave");
    if (plugin) {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        const remote = /^(?:https?:\/\/|\/)/i.test(src);
        const options = {name};
        if (remote) {
          options.url = absoluteAttachmentUrl(src);
          if (attachmentNeedsAuth(src)) options.authorization = authHeader();
        } else {
          const blob = await fetch(await resolveImageUrl(src)).then(response=>response.blob());
          options.mime = blob.type || "application/octet-stream";
          options.base64 = await new Promise((resolve,reject)=>{
            const reader = new FileReader();
            reader.onload = ()=>resolve(String(reader.result).split(",")[1]);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
        }
        await plugin.save(options);
        call("toast","原图已保存");
      } catch (error) {
        if (error?.message !== "cancelled") call("toast","保存原图失败，请检查网络和保存位置");
      } finally { button.disabled = false; }
      return;
    }
    const a = document.createElement("a");
    a.href = await resolveImageUrl(src);
    a.download = imageState.name || "原图";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, true);
})();
