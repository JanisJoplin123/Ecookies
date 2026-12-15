// Busca, valida e normaliza o conteúdo da loja. Nunca confia nos dados recebidos.
const CONTENT_CACHE_KEY = "ecookies-content-cache";
const cleanText = (s, max = 400) => String(s ?? "").replace(/[<>"`]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
function cleanUrl(u) {
  u = String(u ?? "").trim();
  return (/^https:\/\/[^\s"'<>]+$/i.test(u) || /^(?!.*\.\.)[\w\-./]+\.(jpe?g|png|webp|gif|svg)$/i.test(u)) ? u : "";
}
function cleanPrice(n) {
  n = Number(String(n ?? "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 100000 ? Math.round(n * 100) / 100 : null;
}
function parseStock(v) {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 100000 ? n : undefined;
}
function sanitizeContent(raw = {}) {
  raw = raw && typeof raw === "object" ? raw : {};
  const out = { site: {}, categories: {} };
  for (const k of Object.keys(DEFAULT_SITE)) {
    const v = raw.site?.[k];
    if (k === "whatsapp") { const d = String(v ?? "").replace(/\D/g, ""); out.site[k] = /^55\d{10,11}$/.test(d) ? d : DEFAULT_SITE[k]; }
    else out.site[k] = cleanText(v, 300) || DEFAULT_SITE[k];
  }
  for (const [k, d] of Object.entries(DEFAULT_CATEGORIES)) {
    const c = raw.categories?.[k];
    out.categories[k] = { icon: cleanText(c?.icon, 4) || d.icon, title: cleanText(c?.title, 60) || d.title, subtitle: cleanText(c?.subtitle, 160) || d.subtitle, blurb: cleanText(c?.blurb, 160) || d.blurb };
  }
  if (raw.categories && typeof raw.categories === "object" && !Array.isArray(raw.categories)) {
    for (const [k, c] of Object.entries(raw.categories)) {
      if (Object.hasOwn(out.categories, k) || !/^[a-z0-9-]{1,30}$/.test(k)) continue;
      const title = cleanText(c?.title, 60); if (!title) continue;
      out.categories[k] = { icon: cleanText(c?.icon, 4) || "◉", title, subtitle: cleanText(c?.subtitle, 160), blurb: cleanText(c?.blurb, 160) };
    }
  }
  if (!Array.isArray(raw.products)) out.products = structuredClone(DEFAULT_PRODUCTS).map(p => ({ ...p, available: true, stock: null }));
  else {
    const seen = new Set(); out.products = [];
    for (const p of raw.products) {
      const id = String(p?.id ?? "").toLowerCase(), price = cleanPrice(p?.price), name = cleanText(p?.name, 80);
      if (!/^[a-z0-9-]{1,40}$/.test(id) || seen.has(id) || price === null || !name || !Object.hasOwn(out.categories, p?.category)) continue;
      seen.add(id);
      out.products.push({ id, name, category: p.category, price, description: cleanText(p.description, 400), image: cleanUrl(p.image) || DEFAULT_PRODUCTS[0].image, available: p.available !== false, stock: parseStock(p.stock) ?? null });
    }
  }
  const m = raw.mini ?? {}, lp = cleanPrice(m.lotPrice), find = (list, id) => Array.isArray(list) ? list.find(x => x?.id === id) : null;
  const photos = Array.isArray(m.photos) ? m.photos.map(cleanUrl).filter(Boolean).slice(0, 12) : [];
  out.mini = {
    lotSize: DEFAULT_MINI.lotSize, lotPrice: lp > 0 ? lp : DEFAULT_MINI.lotPrice,
    doughs: DEFAULT_MINI.doughs.map(d => ({ ...d, name: cleanText(find(m.doughs, d.id)?.name, 50) || d.name })),
    fillings: DEFAULT_MINI.fillings.map(d => { const f = find(m.fillings, d.id); return { ...d, name: cleanText(f?.name, 50) || d.name, recommended: f ? !!f.recommended : !!d.recommended }; }),
    photos: photos.length ? photos : DEFAULT_MINI.photos.slice()
  };
  return out;
}
async function loadRemoteContent() {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 7000);
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/site_content?select=key,value`, { headers: { apikey: SUPABASE_ANON_KEY }, signal: ctl.signal });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const raw = {}; (await r.json()).forEach(x => { raw[x.key] = x.value; });
    try { localStorage.setItem(CONTENT_CACHE_KEY, JSON.stringify(raw)); } catch (e) {}
    return { content: sanitizeContent(raw), source: "remote" };
  } catch (e) {
    let raw = {}, source = "default";
    try { const c = JSON.parse(localStorage.getItem(CONTENT_CACHE_KEY)); if (c) { raw = c; source = "cache"; } } catch (e2) {}
    return { content: sanitizeContent(raw), source };
  } finally { clearTimeout(t); }
}
