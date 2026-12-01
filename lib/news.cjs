const sax = require('./sax.cjs');
const fs = require('node:fs');
const path = require('node:path');
const builtins = [
  ['OpenAI','https://openai.com/news/rss.xml','openai.com'],
  ['Ars Technica AI','https://arstechnica.com/ai/feed/','arstechnica.com'],
  ['The Verge','https://www.theverge.com/rss/ai-artificial-intelligence/index.xml','theverge.com'],
  ['TechCrunch','https://techcrunch.com/category/artificial-intelligence/feed/','techcrunch.com'],
  ['Ars Technica','https://feeds.arstechnica.com/arstechnica/index','arstechnica.com'],
  ['Tom’s Hardware','https://www.tomshardware.com/feeds.xml','tomshardware.com'],
  ['IEEE Spectrum','https://spectrum.ieee.org/feeds/feed.rss','ieee.org'],
  ['36氪','https://36kr.com/feed','36kr.com'],
  ['中国新闻网','https://www.chinanews.com.cn/rss/scroll-news.xml','chinanews.com.cn','chinanews.com'],
  ['NPR','https://feeds.npr.org/1001/rss.xml','npr.org']
];
const categories = ['general','technology','ai','semiconductor','gpt'];
const covers = new Map();
const day = 86400000;
function classify(text, source) {
  const topics = ['general'];
  const gpt = /\b(?:chat[\s-]*gpt|gpt[\s‐‑–-]*(?:\d|oss\b)|open[\s-]*ai|(?:openai|chatgpt).{0,50}\bcodex\b)\b|开放人工智能/i.test(text) ||
    source === 'OpenAI' && /\bcodex\b|\bimages?\s+\d/i.test(text);
  const chips = /\b(?:semiconductors?|chipsets?|processors?|cpu|gpu|tsmc|foundry|silicon|dram|nand|hbm|intel|amd|nvidia|qualcomm|ryzen|geforce|radeon)\b|半导体|芯片|晶圆|显卡/i.test(text);
  const ai = gpt || /\b(?:ai|artificial intelligence|machine learning|llm|large language model|gemini|claude)\b|人工智能|大模型|生成式/i.test(text);
  if (ai || chips || /\b(?:tech(?:nology)?|software|hardware|robotics|cybersecurity|smartphones?|computing|spacecraft)\b|科技|软件|硬件|机器人/i.test(text) ||
      ['Ars Technica','The Verge','TechCrunch','IEEE Spectrum','36氪'].includes(source)) topics.push('technology');
  if (ai) topics.push('ai');
  if (chips) topics.push('semiconductor');
  if (gpt) topics.push('gpt');
  return topics;
}
function articleCover(markup, url) {
  const attributes = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(match => [match[1].toLowerCase(), match[2] ?? match[3]]));
  const safe = value => value ? httpsUrl(value.replace(/&(?:amp|#0*38|#x26);/gi, '&'), url)?.href || '' : '';
  for (const tag of markup.match(/<meta\b[^>]*>/gi) || []) {
    const attr = attributes(tag);
    if (/^(og:image(?::secure_url)?|twitter:image(?::src)?)$/i.test(attr.property || attr.name || '')) {
      const image = safe(attr.content);
      if (image) return image;
    }
  }
  const body = markup.match(/<(?:article\b|div\b[^>]*(?:class|id)=["'][^"']*(?:left_zw|article-content|content-detail)[^"']*["'])[^>]*>([\s\S]*?)(?:<\/article>|<div[^>]+class=["'][^"']*(?:editor|share|related))/i)?.[1]
    || markup.match(/<div\b[^>]*class=["'][^"']*left_zw[^"']*["'][^>]*>([\s\S]*)/i)?.[1] || '';
  for (const tag of body.match(/<img\b[^>]*>/gi) || []) {
    const attr = attributes(tag), image = safe(attr['data-src'] || attr.src);
    if (image && !/(?:logo|icon|qrcode|loading|avatar|share|placeholder)/i.test(new URL(image).pathname)) return image;
  }
  return '';
}

async function fillCover(item) {
  if (item.image) return item;
  const previous = covers.get(item.url);
  if (previous && previous.until > Date.now()) return {...item, image:previous.image};
  let image = '';
  try {
    // Article URLs were checked against the publisher allowlist by parseNews.
    const response = await fetch(item.url, {redirect:'error', signal:AbortSignal.timeout(3500), headers:{Accept:'text/html'}});
    if (!response.ok || !/text\/html/i.test(response.headers.get('content-type') || '')) {
      await response.body?.cancel();
      throw new Error('Article unavailable');
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let markup = '', bytes = 0;
    try {
      while (bytes < 192 * 1024) {
        const {done, value} = await reader.read();
        if (done) break;
        const chunk = value.subarray(0, 192 * 1024 - bytes);
        bytes += chunk.length;
        markup += decoder.decode(chunk, {stream:true});
        if (/<\/head>/i.test(markup)) {
          image = articleCover(markup, item.url);
          if (image) break;
        }
      }
      if (!image) image = articleCover(markup + decoder.decode(), item.url);
    } finally { await reader.cancel().catch(() => {}); }
  } catch {}
  if (covers.size >= 300) covers.delete(covers.keys().next().value);
  covers.set(item.url, {image, until:Date.now() + (image ? 24 * 60 : 15) * 60000});
  return {...item, image};
}
function httpsUrl(value, base) {
  try {
    const url = new URL(value, base);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port ? url : null;
  } catch { return null; }
}
function parseNews(xml, category, feed, stats = {}) {
  const [source, base, hosts] = feed;
  const parser = sax.parser(true, {trim:false});
  const entries = [];
  const stack = [];
  let item;
  parser.ondoctype = () => { throw new Error('RSS DTD is not allowed'); };
  parser.onopentag = node => {
    const name = node.name.toLowerCase();
    stack.push(name);
    if (name === 'item' && stack.at(-2) === 'channel' || name === 'entry' && stack.at(-2) === 'feed') item = {title:'',link:'',pubdate:'',date:'',image:'',markup:'',description:''};
    if (!item) return;
    const attrs = node.attributes;
    if (name === 'link' && stack.at(-2) === 'entry' && (!attrs.rel || attrs.rel === 'alternate')) item.link = attrs.href || '';
    if (name === 'media:thumbnail' || (name === 'media:content' || name === 'enclosure') && (attrs.medium === 'image' || /^image\//i.test(attrs.type || '') || /\.(?:jpe?g|png|webp|avif)(?:[?#]|$)/i.test(attrs.url || ''))) {
      const url = attrs.url && httpsUrl(attrs.url, base);
      if (url && (!item.image || name === 'media:content')) item.image = url.href;
    }
  };
  const append = text => {
    if (!item) return;
    const name = stack.at(-1);
    if (['item','entry'].includes(stack.at(-2)) && ['title','link','pubdate','date','dc:date','published','updated'].includes(name)) item[name === 'dc:date' || name === 'updated' ? 'date' : name === 'published' ? 'pubdate' : name] += text;
    if (['description','summary'].includes(name) && item.description.length < 8000) item.description += text.slice(0,8000);
    if (['description','summary','content','content:encoded'].includes(name) && item.markup.length < 50000) item.markup += text.slice(0,50000);
  };
  parser.ontext = parser.oncdata = append;
  parser.onclosetag = name => {
    if (['item','entry'].includes(name.toLowerCase()) && item) {
      stats.parsed = (stats.parsed || 0) + 1;
      const url = httpsUrl(item.link.trim(), base);
      const publishedAt = Date.parse(item.pubdate || item.date);
      const title = item.title.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim().slice(0,500);
      const recent = Number.isFinite(publishedAt) && publishedAt <= Date.now() + 3600000 && Date.now() - publishedAt <= 30 * 86400000;
      if (recent) stats.recent = (stats.recent || 0) + 1;
      const topics = classify(title + ' ' + item.description.replace(/<[^>]*>/g, ' ') + ' ' + item.markup.replace(/<[^>]*>/g, ' ').slice(0,4000), source);
      if (recent && topics.includes('gpt')) stats.gpt = (stats.gpt || 0) + 1;
      if (!recent || !topics.includes('gpt')) {
        const reason = !Number.isFinite(publishedAt) ? 'invalidDate' : !recent ? 'outside30Days' : 'unrelated';
        stats[reason] = (stats[reason] || 0) + 1;
        if (reason === 'unrelated' && (stats.unrelatedExamples?.length || 0) < 2) (stats.unrelatedExamples ??= []).push(title);
      }
      if (title && Number.isFinite(publishedAt) && publishedAt <= Date.now() + 3600000 &&
          url && hosts.some(host => url.hostname === host || url.hostname.endsWith('.'+host))) {
        const image = item.markup.match(/<img\b[^>]*?\ssrc=["']([^"']+)["']/i)?.[1];
        const summary = item.description.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/\s+/g,' ').trim();
        entries.push({topics, title, summary:summary.slice(0,120)+(summary.length>120?'…':''), url:url.href, publishedAt, source, image:item.image || (image && httpsUrl(image.replace(/&(?:amp|#0*38|#x26);/gi,'&'),base)?.href) || ''});
      }
      item = null;
    }
    stack.pop();
  };
  parser.write(xml).close();
  const seen = new Set();
  return entries.sort((a,b)=>b.publishedAt-a.publishedAt).filter(entry => {
    const key = new URL(entry.url); key.hash = '';
    for (const name of [...key.searchParams.keys()]) if (/^utm_|^(?:ref|source)$/i.test(name)) key.searchParams.delete(name);
    if (seen.has(key.href)) return false;
    seen.add(key.href);
    return true;
  }).slice(0,80);
}
async function fetchFeed(url, timeout = 9000) {
  const response = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(timeout), headers:{'User-Agent':'SyncNotes RSS reader','Accept':'application/rss+xml, application/xml, text/xml'}});
  if (!response.ok) throw new Error('RSS HTTP '+response.status);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let xml = '', size = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 2 * 1024 * 1024) { await reader.cancel(); throw new Error('RSS size limit'); }
    xml += decoder.decode(value,{stream:true});
  }
  return xml + decoder.decode();
}

function createNewsStore(directory) {
  const file = path.join(directory, 'news-cache.json');
  const defaults = Object.fromEntries(builtins.map(([name,url]) => [url,{name,enabled:true,items:[]}]));
  let sources = defaults;
  try {
    const saved = JSON.parse(fs.readFileSync(file,'utf8'));
    if (saved.version === 1) sources = saved.sources;
  } catch {}
  const pending = new Map();
  const results = new Map();
  const coverQueue = new Map();
  let covering = false;
  let writes = Promise.resolve();
  let revision = Date.now();
  function changed() { results.clear(); revision = Math.max(Date.now(), revision + 1); }
  function save() {
    const value = JSON.stringify({version:1,sources});
    writes = writes.catch(()=>{}).then(async () => {
      await fs.promises.writeFile(file+'.tmp',value,{mode:0o600});
      await fs.promises.rename(file+'.tmp',file);
    });
    writes.catch(error => console.error('News cache:',error.code));
    return writes;
  }
  function feedFor(url, source) {
    const known = builtins.find(feed => new URL(feed[1]).hostname === new URL(url).hostname);
    return [source.name,url,known.slice(2)];
  }
  function checkAddress(value) {
    const url = httpsUrl(value);
    if (!url || url.hash || !builtins.some(feed => new URL(feed[1]).hostname === url.hostname))
      throw new Error('仅支持已验证媒体域名的 HTTPS RSS 地址');
    return url.href;
  }
  function imageUrl(value, article) {
    const url = httpsUrl(value);
    const host = new URL(article).hostname;
    const trusted = [...builtins.flatMap(feed=>feed.slice(2)), 'oaistatic.com','ctfassets.net','vox-cdn.com','thevergecdn.com','wp.com','npr.org','nprstatic.com','arstechnica.net','futurecdn.net'];
    return url && trusted.some(domain=>url.hostname === domain || url.hostname.endsWith('.'+domain))
      && (host !== url.hostname || url.pathname !== new URL(article).pathname) ? url.href : '';
  }
  async function update(url, source) {
    const started = performance.now(), stats = {parsed:0,recent:0,gpt:0};
    let stage = 'network';
    try {
      const xml = await fetchFeed(url, source.name === 'OpenAI' ? 8500 : 5000);
      stats.fetchMs = Math.round(performance.now()-started);
      stage = 'parse';
      const parsed = parseNews(xml,'general',feedFor(url,source),stats);
      stats.parseMs = Math.round(performance.now()-started)-stats.fetchMs;
      if (!stats.parsed) throw new Error('RSS / Atom 中没有可解析条目');
      if (sources[url] !== source) return;
      const merged = new Map(source.items.map(item=>[item.url,item]));
      for (const item of parsed) {
        const previous = merged.get(item.url);
        item.image = imageUrl(item.image,item.url) || previous?.image || '';
        merged.set(item.url,item);
      }
      source.items = [...merged.values()].filter(item=>Date.now()-item.publishedAt<=90*day)
        .sort((a,b)=>b.publishedAt-a.publishedAt).slice(0,100);
      source.lastSuccess = Date.now();
      source.failures = 0;
      source.error = '';
      source.next = Date.now()+15*60000;
      source.stats = {...stats,accepted:parsed.length,retained:source.items.length};
      changed();
      save();
      for (const item of source.items.filter(item=>!item.image && Date.now()-item.publishedAt<=30*day).slice(0,24)) {
        if (!coverQueue.has(item.url)) coverQueue.set(item.url,{url,source,item});
      }
      enrichCovers();
    } catch (error) {
      if (sources[url] !== source) return;
      source.failures = (source.failures || 0)+1;
      source.error = stage === 'parse' ? '解析失败' :
        /timeout|abort/i.test(error.name) ? '请求超时' : error.message.startsWith('RSS HTTP') ? error.message : '网络请求失败';
      source.next = Date.now()+Math.min(15,2**source.failures)*60000;
      source.stats = {...stats,elapsedMs:Math.round(performance.now()-started)};
      changed();
      save();
    }
  }
  async function enrichCovers() {
    if (covering) return;
    covering = true;
    try {
      while (coverQueue.size) {
        const batch = [...coverQueue.values()].slice(0,4);
        const updates = await Promise.all(batch.map(async ({url,source,item}) => {
          try {
            if (sources[url] !== source || !source.enabled) return false;
            const candidate = await fillCover(item);
            const current = source.items.find(entry=>entry.url === item.url);
            const image = imageUrl(candidate.image,item.url);
            if (!current || current.image || !image || sources[url] !== source) return false;
            current.image = image;
            return true;
          } finally { coverQueue.delete(item.url); }
        }));
        if (updates.some(Boolean)) { changed(); save(); }
      }
    } finally { covering = false; }
  }
  function refresh(force = false) {
    for (const [url,source] of Object.entries(sources)) {
      if (pending.size >= 4) break;
      if (!source.enabled || pending.has(url) || !force && source.next > Date.now()) continue;
      pending.set(url, update(url,source).finally(()=>{
        pending.delete(url);
        results.clear();
        refresh();
      }));
    }
  }
  const timer = setInterval(refresh,30000);
  timer.unref();
  setImmediate(refresh);
  function getNews(category) {
    if (category === 'design') category = 'gpt';
    if (!categories.includes(category)) return null;
    const previous = results.get(category);
    if (previous && Date.now()-previous.computedAt < 30000) return previous;
    const started = performance.now();
    const enabled = Object.values(sources).filter(source=>source.enabled);
    const candidates = enabled.flatMap(source=>source.items)
      .filter(item=>Date.now()-item.publishedAt<=30*day)
      .sort((a,b)=>b.publishedAt-a.publishedAt);
    const links = new Set(), titles = [];
    const unique = candidates.filter(item=>{
      const url = new URL(item.url);
      url.hash = '';
      for (const key of [...url.searchParams.keys()]) if (/^utm_|^(ref|source)$/i.test(key)) url.searchParams.delete(key);
      const link = url.href.replace(/\/$/,'');
      const title = item.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
      const words = new Set(title.split(' '));
      if (links.has(link) || titles.some(other=>other.title===title ||
        words.size >= 5 && [...words].filter(word=>other.words.has(word)).length /
          new Set([...words,...other.words]).size >= .85)) return false;
      links.add(link);
      titles.push({title,words});
      return true;
    }).filter(item=>['gpt','semiconductor','ai','technology','general'].find(key=>item.topics.includes(key)) === category);
    const recent = unique.filter(item=>Date.now()-item.publishedAt<=7*day);
    const queue = [...(recent.length >= 8 ? recent : unique)];
    const items = [], counts = new Map();
    while (queue.length && items.length < 24) {
      const media = item => item.source.replace(/ AI$/,'');
      const underQuota = item => (counts.get(media(item)) || 0) < Math.max(1,Math.floor((items.length+1)*.4));
      const latest = queue[0].publishedAt;
      let index = queue.findIndex(item=>item.image && latest-item.publishedAt<=day && underQuota(item));
      if (index < 0) index = queue.findIndex(underQuota);
      if (index < 0) index = 0;
      const [item] = queue.splice(index,1);
      items.push(item);
      counts.set(media(item),(counts.get(media(item)) || 0)+1);
    }
    const failed = enabled.filter(source=>source.error);
    const status = items.length ? failed.length ? 'stale' : 'fresh' : pending.size ? 'loading' :
      failed.length ? 'unavailable' : 'empty';
    const result = {category,status,updating:pending.size>0,fetchedAt:revision,computedAt:Date.now(),items,
      historyCount:category === 'gpt' ? enabled.flatMap(source=>source.items).filter(item=>item.topics.includes('gpt') && Date.now()-item.publishedAt>30*day && Date.now()-item.publishedAt<=90*day).length : 0,
      diagnostics:{candidates:candidates.length,deduplicated:unique.length,recent:recent.length,aggregateMs:Math.round(performance.now()-started),
        failures:[...new Set(failed.map(source=>source.error))]}};
    results.set(category,result);
    return result;
  }
  function list() {
    return Object.entries(sources).map(([url,{items,...source}])=>({url,...source,count:items.length,
      categories:categories.filter(key=>items.some(item=>item.topics.includes(key))),updating:pending.has(url)}));
  }
  async function manage(body) {
    if (body.action === 'refresh') {
      for (const [url,source] of Object.entries(sources)) if (!pending.has(url)) source.next=0;
      refresh();
      return list();
    }
    const url = checkAddress(body.url);
    if (body.action === 'add') {
      if (Object.hasOwn(sources,url)) throw new Error('来源已存在');
      if (Object.keys(sources).length >= 20) throw new Error('最多接入 20 个来源');
      const name = String(body.name || new URL(url).hostname).trim().slice(0,60);
      const source = {name,enabled:true,items:[]};
      const entries = parseNews(await fetchFeed(url,4500),'general',feedFor(url,source));
      if (!entries.length) throw new Error('未找到可验证的同媒体文章');
      if (Object.hasOwn(sources,url) || Object.keys(sources).length >= 20) throw new Error('来源已存在或已达上限');
      source.items = entries.filter(item=>Date.now()-item.publishedAt<=30*day).map(item=>({...item,image:imageUrl(item.image,item.url)}));
      source.lastSuccess = Date.now();
      source.next = Date.now()+15*60000;
      sources[url] = source;
    } else if (body.action === 'remove' && Object.hasOwn(sources,url)) delete sources[url];
    else if (body.action === 'toggle' && Object.hasOwn(sources,url)) sources[url].enabled = body.enabled === true;
    else throw new Error('无效的来源操作');
    changed();
    await save();
    refresh();
    return list();
  }
  function history() {
    const seen = new Set();
    return Object.values(sources).filter(source=>source.enabled).flatMap(source=>source.items)
      .filter(item=>item.topics.includes('gpt') && Date.now()-item.publishedAt>30*day && Date.now()-item.publishedAt<=90*day)
      .sort((a,b)=>b.publishedAt-a.publishedAt).filter(item=>!seen.has(item.url) && seen.add(item.url)).slice(0,24);
  }
  return {getNews,list,manage,history};
}
module.exports = {createNewsStore,parseNews,articleCover};
