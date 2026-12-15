// Painel administrativo. A segurança real está nas políticas RLS do Supabase (supabase/setup.sql).
(() => {
  const $ = s => document.querySelector(s), root = $("#adminApp");
  const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // GitHub Pages não permite o cabeçalho frame-ancestors; bloqueia o painel dentro de iframe.
  if (window.top !== window.self) { root.textContent = "Abra o painel diretamente no navegador."; return; }
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !window.supabase) {
    root.innerHTML = `<div class="admin-card"><h2>Configuração pendente</h2><p class="muted">Preencha SUPABASE_URL e SUPABASE_ANON_KEY no config.js. Veja CONFIGURACAO-ADMIN.md.</p></div>`; return;
  }
  // Sessão só na aba atual: o localStorage de *.github.io é compartilhado com todos os sites da mesma conta.
  const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storage: window.sessionStorage } });
  let S = null, tab = "produtos", dirty = false;
  const msg = (t, err) => { const m = $("#adminMsg"); if (!m) return; m.textContent = t; m.className = "admin-msg " + (err ? "err" : "ok"); m.hidden = false; m.scrollIntoView({ block: "nearest" }); };
  const inp = (l, f, v, x = "") => `<label class="field-label">${l}<input class="text-field" data-f="${f}" value="${esc(v)}" ${x}></label>`;
  const area = (l, f, v, rows = 3) => `<label class="field-label">${l}<textarea class="text-field" rows="${rows}" data-f="${f}">${esc(v)}</textarea></label>`;
  const slug = n => String(n ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 26).replace(/-+$/, "") || "item";
  const fv = (el, f) => { const i = el.querySelector(`[data-f="${f}"]`); return i.type === "checkbox" ? i.checked : i.value; };
  const brl = n => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  async function saveKey(key, value) {
    const { error } = await sb.from("site_content").upsert({ key, value, updated_at: new Date().toISOString() });
    if (error) { msg(error.code === "42501" || /row-level|permission|JWT/i.test(error.message) ? "Sem permissão: entre com a conta administradora." : "Não foi possível salvar: " + error.message, true); return false; }
    dirty = false; return true;
  }
  // Grava no banco e só então atualiza a cópia local.
  async function commit(key, value, apply) { if (!(await saveKey(key, value))) return false; apply(); return true; }
  // Redesenha a imagem antes de enviar: remove GPS/EXIF e rejeita arquivo que não é imagem.
  async function reencode(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { throw new Error("O arquivo não é uma imagem válida."); }
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    const out = await new Promise(r => c.toBlob(r, file.type, 0.86));
    if (!out) throw new Error("Não foi possível processar a imagem.");
    return out;
  }
  async function upload(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Use JPG, PNG ou WebP.");
    if (file.size > 15 * 1024 * 1024) throw new Error("A imagem original deve ter até 15 MB.");
    const img = await reencode(file);
    if (img.size > 3 * 1024 * 1024) throw new Error("A imagem continua acima de 3 MB. Use uma foto menor.");
    const path = `${crypto.randomUUID()}.${img.type.split("/")[1].replace("jpeg", "jpg")}`;
    const { error } = await sb.storage.from("produtos").upload(path, img, { contentType: img.type });
    if (error) throw error;
    return sb.storage.from("produtos").getPublicUrl(path).data.publicUrl;
  }

  /* ---------- cartões ---------- */
  const prodCard = p => `<fieldset class="admin-card prod" data-id="${esc(p.id)}">
    <img class="admin-thumb" src="${esc(p.image)}" alt="">
    <div class="admin-grid">${inp("Nome", "name", p.name, "maxlength=80")}${inp("Preço (R$)", "price", String(p.price).replace(".", ","), 'inputmode="decimal"')}
    <label class="field-label">Categoria<select class="text-field" data-f="category">${Object.entries(S.categories).map(([k, c]) => `<option value="${esc(k)}" ${k === p.category ? "selected" : ""}>${esc(c.title)}</option>`).join("")}</select></label>
    ${inp("Estoque (vazio = ilimitado, 0 = esgotado)", "stock", p.stock ?? "", 'inputmode="numeric"')}
    ${inp("Imagem (endereço https)", "image", p.image)}</div>
    <label class="field-label">Ou envie uma foto (JPG/PNG/WebP até 15 MB; é otimizada no envio)<input type="file" accept="image/jpeg,image/png,image/webp" data-upload></label>
    ${area("Descrição", "description", p.description)}
    <label class="admin-check"><input type="checkbox" data-f="available" ${p.available !== false ? "checked" : ""}> Disponível para pedido (desmarque para ocultar da loja)</label>
    <div class="modal-actions"><button class="btn btn-outline" data-act="up" type="button">↑</button><button class="btn btn-outline" data-act="down" type="button">↓</button><button class="btn btn-outline" data-act="del" type="button">Remover</button></div></fieldset>`;

  const badge = p => p.available === false ? `<span class="stock-badge hidden">Oculto na loja</span>` : p.stock === 0 ? `<span class="stock-badge out">Esgotado</span>` : p.stock == null ? `<span class="stock-badge">Ilimitado</span>` : `<span class="stock-badge">${p.stock} em estoque</span>`;
  const stockRow = p => `<div class="admin-card stock-row" data-id="${esc(p.id)}">
    <img class="admin-thumb" src="${esc(p.image)}" alt="">
    <div class="stock-main"><strong>${esc(p.name)}</strong><small class="muted">${esc(S.categories[p.category]?.title || "")} · ${brl(p.price)}</small>${badge(p)}</div>
    <div class="stock-controls"><button class="btn btn-outline" data-stk="-1" type="button" aria-label="Diminuir estoque">−</button><input class="text-field stock-input" data-f="stock" inputmode="numeric" placeholder="ilimitado" value="${esc(p.stock ?? "")}" aria-label="Estoque de ${esc(p.name)}"><button class="btn btn-outline" data-stk="1" type="button" aria-label="Aumentar estoque">+</button></div>
    <label class="admin-check"><input type="checkbox" data-f="available" ${p.available !== false ? "checked" : ""}> Disponível na loja</label></div>`;

  const catCard = (k, c) => `<fieldset class="admin-card cat" data-k="${esc(k)}">${inp("Ícone (1 símbolo ou emoji)", "icon", c.icon, "maxlength=4")}${inp("Título", "title", c.title, "maxlength=60")}${inp("Subtítulo (página da categoria)", "subtitle", c.subtitle, "maxlength=160")}${inp("Descrição curta (cartão da página inicial)", "blurb", c.blurb, "maxlength=160")}${Object.hasOwn(DEFAULT_CATEGORIES, k) ? "" : `<div class="modal-actions"><button class="btn btn-outline" data-act="delcat" type="button">Remover categoria</button></div>`}</fieldset>`;

  const SITE_FIELDS = [
    ["heroKicker", "Selo acima do título (página inicial)", "i"], ["brandSub", "Subtítulo da marca (topo de todas as páginas)", "i"],
    ["heroTitle", "Título principal", "i"], ["heroText", "Frase abaixo do título", "i"],
    ["noticeTitle", "Aviso — título", "i"], ["noticeText", "Aviso — texto", "a"],
    ["promoTitle", "Chamada personalizada — título", "i"], ["promoText", "Chamada personalizada — texto", "a"],
    ["buildTitle", "Chamada da caixa — título", "i"], ["buildText", "Chamada da caixa — texto", "a"],
    ["footerText", "Frase do rodapé", "i"]
  ];

  const tabs = {
    produtos: { label: "Produtos",
      view: () => `<p class="muted">Os 3 primeiros produtos aparecem em “Favoritos da casa”. Produtos desmarcados em “Disponível” ficam ocultos na loja e saem das sacolas dos clientes. Para ajustar só o estoque, use a aba Estoque.</p><div class="modal-actions"><button class="btn btn-primary" data-act="add" type="button">+ Novo produto</button></div><div id="prodList">${S.products.map(prodCard).join("")}</div><div class="modal-actions"><button class="btn btn-outline" data-act="add" type="button">+ Novo produto</button><button class="btn btn-primary" data-act="save" type="button">Salvar produtos</button></div>`,
      async save() {
        const list = [], used = new Set(), errs = [], els = [...document.querySelectorAll(".prod")];
        const existing = new Set(els.map(el => el.dataset.id).filter(Boolean));
        els.forEach((el, i) => {
          const name = cleanText(fv(el, "name"), 80), price = cleanPrice(fv(el, "price")), imgRaw = fv(el, "image").trim(), image = cleanUrl(imgRaw), stock = parseStock(fv(el, "stock"));
          const label = name || "Produto " + (i + 1);
          if (!name) errs.push(`Produto ${i + 1}: informe o nome.`);
          if (price === null) errs.push(`${label}: preço inválido.`);
          if (stock === undefined) errs.push(`${label}: estoque deve ser um número inteiro (0 ou mais) ou ficar vazio.`);
          if (imgRaw && !image) errs.push(`${label}: imagem deve começar com https:// ou ser um arquivo do site.`);
          let id = el.dataset.id;
          if (!id) { const base = slug(name); id = base; let n = 2; while (existing.has(id) || used.has(id)) id = `${base}-${n++}`; }
          used.add(id);
          list.push({ id, name, price, category: fv(el, "category"), image: image || DEFAULT_PRODUCTS[0].image, description: cleanText(fv(el, "description"), 400), available: fv(el, "available"), stock: stock === undefined ? null : stock });
        });
        if (errs.length) return msg(errs.join(" "), true);
        return commit("products", list, () => { S.products = list; });
      } },
    estoque: { label: "Estoque",
      view: () => `<p class="muted">Deixe o estoque <strong>vazio</strong> para ilimitado e use <strong>0</strong> para mostrar “Esgotado” (o cliente vê o produto, mas não consegue pedir). A loja também limita o pedido à quantidade em estoque. <strong>O estoque não baixa sozinho</strong>, porque os pedidos saem pelo WhatsApp: atualize aqui depois de vender.</p>${S.products.length ? S.products.map(stockRow).join("") : `<p class="muted">Nenhum produto cadastrado.</p>`}<div class="modal-actions"><button class="btn btn-outline" data-act="add" type="button">+ Novo produto</button><button class="btn btn-primary" data-act="save" type="button">Salvar estoque</button></div>`,
      async save() {
        const errs = [];
        const list = S.products.map(p => {
          const el = document.querySelector(`.stock-row[data-id="${p.id}"]`); if (!el) return p;
          const stock = parseStock(fv(el, "stock"));
          if (stock === undefined) { errs.push(`${p.name}: estoque deve ser um número inteiro (0 ou mais) ou ficar vazio.`); return p; }
          return { ...p, stock, available: fv(el, "available") };
        });
        if (errs.length) return msg(errs.join(" "), true);
        return commit("products", list, () => { S.products = list; });
      } },
    categorias: { label: "Categorias",
      view: () => `<p class="muted">As 3 categorias originais não podem ser removidas. Categorias novas aparecem no menu e na página inicial.</p><div id="catList">${Object.entries(S.categories).map(([k, c]) => catCard(k, c)).join("")}</div><div class="modal-actions"><button class="btn btn-outline" data-act="addcat" type="button">+ Nova categoria</button><button class="btn btn-primary" data-act="save" type="button">Salvar categorias</button></div>`,
      async save() {
        const v = {}, errs = [];
        document.querySelectorAll(".cat").forEach((el, i) => {
          let k = el.dataset.k; const o = S.categories[k] || {}, title = cleanText(fv(el, "title"), 60);
          if (!k) {
            if (!title) { errs.push(`Nova categoria ${i + 1}: informe o título.`); return; }
            const base = slug(title); k = base; let n = 2;
            while (Object.hasOwn(v, k) || Object.hasOwn(S.categories, k)) k = `${base}-${n++}`;
          }
          v[k] = { icon: cleanText(fv(el, "icon"), 4) || o.icon || "◉", title: title || o.title, subtitle: cleanText(fv(el, "subtitle"), 160) || o.subtitle || "", blurb: cleanText(fv(el, "blurb"), 160) || o.blurb || "" };
        });
        if (errs.length) return msg(errs.join(" "), true);
        return commit("categories", v, () => { S.categories = v; });
      } },
    loja: { label: "Início e WhatsApp",
      view: () => `<fieldset class="admin-card">${inp("WhatsApp que recebe os pedidos (55 + DDD + número, só dígitos)", "whatsapp", S.site.whatsapp, 'inputmode="numeric"')}<p class="muted"><a href="https://wa.me/${esc(S.site.whatsapp)}" target="_blank" rel="noopener">Testar o número salvo ↗</a></p></fieldset><fieldset class="admin-card">${SITE_FIELDS.map(([k, l, t]) => t === "a" ? area(l, k, S.site[k]) : inp(l, k, S.site[k])).join("")}</fieldset><button class="btn btn-primary" data-act="save" type="button">Salvar</button>`,
      async save() {
        const g = f => fv(document, f), wa = String(g("whatsapp")).replace(/\D/g, "");
        if (!/^55\d{10,11}$/.test(wa)) return msg("WhatsApp inválido. Use 55 + DDD + número, só dígitos (ex.: 5548999999999).", true);
        const v = { whatsapp: wa }; for (const k of Object.keys(DEFAULT_SITE)) if (k !== "whatsapp") v[k] = cleanText(g(k), 300) || S.site[k];
        return commit("site", v, () => { S.site = v; });
      } },
    mini: { label: "Mini cookies",
      view: () => `<fieldset class="admin-card">${inp("Preço do lote de 25 unidades (R$)", "lotPrice", String(S.mini.lotPrice).replace(".", ","), 'inputmode="decimal"')}</fieldset><fieldset class="admin-card"><h3>Massas</h3>${S.mini.doughs.map(d => `<div class="mini-row" data-d="${esc(d.id)}">${inp("Nome", "name", d.name, "maxlength=50")}</div>`).join("")}</fieldset><fieldset class="admin-card"><h3>Recheios</h3>${S.mini.fillings.map(d => `<div class="mini-row" data-fi="${esc(d.id)}">${inp("Nome", "name", d.name, "maxlength=50")}<label class="admin-check"><input type="checkbox" data-f="recommended" ${d.recommended ? "checked" : ""}> Recomendado</label></div>`).join("")}</fieldset><fieldset class="admin-card"><h3>Galeria de inspiração</h3>${area("Fotos (um endereço https por linha, até 12)", "photos", S.mini.photos.join("\n"), 6)}<label class="field-label">Ou envie uma foto (JPG/PNG/WebP até 15 MB; é otimizada no envio)<input type="file" accept="image/jpeg,image/png,image/webp" data-upload-mini></label></fieldset><p class="muted">Os desenhos e a lista de massas e recheios são fixos; aqui você edita nomes, destaque, preço e fotos.</p><button class="btn btn-primary" data-act="save" type="button">Salvar mini cookies</button>`,
      async save() {
        const lp = cleanPrice(fv(document, "lotPrice")); if (!lp) return msg("Preço do lote inválido.", true);
        const photos = String(fv(document, "photos")).split("\n").map(s => s.trim()).filter(Boolean).map(cleanUrl);
        if (photos.some(x => !x)) return msg("Alguma foto da galeria é inválida: use endereços começando com https://, um por linha.", true);
        if (photos.length > 12) return msg("Use no máximo 12 fotos na galeria.", true);
        const v = { lotSize: 25, lotPrice: lp, photos: photos.length ? photos : DEFAULT_MINI.photos.slice(),
          doughs: S.mini.doughs.map(d => ({ id: d.id, name: cleanText(fv(document.querySelector(`[data-d="${d.id}"]`), "name"), 50) || d.name })),
          fillings: S.mini.fillings.map(d => { const el = document.querySelector(`[data-fi="${d.id}"]`); return { id: d.id, name: cleanText(fv(el, "name"), 50) || d.name, recommended: fv(el, "recommended") }; }) };
        return commit("mini", v, () => { S.mini = v; });
      } }
  };

  /* ---------- login e painel ---------- */
  function showLogin(note) {
    S = null; dirty = false;
    $("#logoutBtn").hidden = true;
    root.innerHTML = `<div class="admin-card login"><p class="eyebrow">ÁREA RESTRITA</p><h1 class="page-title">Entrar no painel</h1><p id="adminMsg" class="admin-msg err" ${note ? "" : "hidden"}>${esc(note || "")}</p>
      <label class="field-label">E-mail<input class="text-field" id="lgEmail" type="email" autocomplete="username"></label>
      <label class="field-label">Senha<input class="text-field" id="lgPass" type="password" autocomplete="current-password"></label>
      <button class="btn btn-primary" id="lgBtn" type="button">Entrar</button></div>`;
    const go = async () => {
      $("#lgBtn").disabled = true;
      const { error } = await sb.auth.signInWithPassword({ email: $("#lgEmail").value.trim(), password: $("#lgPass").value });
      $("#lgBtn").disabled = false;
      if (error) return msg("E-mail ou senha incorretos.", true);
      showPanel();
    };
    $("#lgBtn").onclick = go; $("#lgPass").onkeydown = e => { if (e.key === "Enter") go(); };
  }
  async function showPanel() {
    root.innerHTML = `<p class="muted">Carregando conteúdo…</p>`;
    // Conveniência de interface; quem protege os dados é o RLS no banco.
    const { data: isAdmin, error: authError } = await sb.rpc("is_admin");
    if (authError || isAdmin !== true) { await sb.auth.signOut(); return showLogin("Esta conta não tem acesso ao painel."); }
    const { data, error } = await sb.from("site_content").select("key,value");
    if (error) { root.innerHTML = `<div class="admin-card"><h2>Erro de conexão</h2><p class="muted">${esc(error.message)}</p><button class="btn btn-primary" id="retryBtn" type="button">Tentar de novo</button></div>`; $("#retryBtn").onclick = () => location.reload(); return; }
    const raw = {}; data.forEach(x => raw[x.key] = x.value); S = sanitizeContent(raw);
    $("#logoutBtn").hidden = false; render();
  }
  function render() {
    dirty = false;
    root.innerHTML = `<div class="admin-tabs" role="tablist">${Object.entries(tabs).map(([k, t]) => `<button class="admin-tab ${k === tab ? "active" : ""}" data-tab="${k}" type="button">${t.label}</button>`).join("")}</div><p id="adminMsg" class="admin-msg" hidden role="status"></p>${tabs[tab].view()}`;
  }

  root.addEventListener("input", () => { if (S) dirty = true; });
  root.addEventListener("click", async e => {
    const t = e.target.closest("[data-tab]");
    if (t) { if (dirty && !confirm("Você tem alterações não salvas nesta aba. Sair sem salvar?")) return; tab = t.dataset.tab; return render(); }
    const stk = e.target.closest("[data-stk]");
    if (stk) {
      const i = stk.closest(".stock-row").querySelector('[data-f="stock"]'), d = Number(stk.dataset.stk), cur = i.value.trim();
      if (cur === "") { if (d > 0) i.value = d; } else { const n = Number(cur); i.value = Number.isFinite(n) ? Math.max(0, Math.round(n) + d) : 0; }
      dirty = true; return;
    }
    const b = e.target.closest("[data-act]"); if (!b) return;
    const card = b.closest(".prod,.cat"), a = b.dataset.act;
    if (a === "save") {
      b.disabled = true; let ok = false;
      try { ok = await tabs[tab].save(); } finally { b.disabled = false; }
      if (ok) { render(); msg("Salvo! As mudanças já aparecem para os clientes.", false); }
    }
    else if (a === "add") {
      if (tab !== "produtos") { if (dirty && !confirm("Você tem alterações não salvas nesta aba. Continuar sem salvar?")) return; tab = "produtos"; render(); }
      const d = document.createElement("div"); d.innerHTML = prodCard({ id: "", name: "", price: "", category: Object.keys(S.categories)[0], image: DEFAULT_PRODUCTS[0].image, description: "", available: true, stock: null });
      const el = d.firstElementChild; $("#prodList").append(el); dirty = true;
      el.scrollIntoView({ behavior: "smooth", block: "center" }); el.querySelector('[data-f="name"]').focus();
      msg("Preencha o novo produto e clique em Salvar produtos.");
    }
    else if (a === "addcat") { const d = document.createElement("div"); d.innerHTML = catCard("", { icon: "◉", title: "", subtitle: "", blurb: "" }); $("#catList").append(d.firstElementChild); dirty = true; }
    else if (a === "delcat") {
      const k = card.dataset.k;
      if (k && S.products.some(p => p.category === k)) return msg("Esta categoria ainda tem produtos. Mude ou remova esses produtos na aba Produtos antes de removê-la.", true);
      if (confirm("Remover esta categoria? (só vale depois de salvar)")) { card.remove(); dirty = true; }
    }
    else if (a === "del" && confirm("Remover este produto da lista? (só vale depois de salvar)")) { card.remove(); dirty = true; }
    else if (a === "up" && card.previousElementSibling) { card.previousElementSibling.before(card); dirty = true; }
    else if (a === "down" && card.nextElementSibling) { card.nextElementSibling.after(card); dirty = true; }
  });
  root.addEventListener("change", async e => {
    const mini = e.target.closest("[data-upload-mini]");
    if (mini && mini.files[0]) {
      try {
        msg("Enviando foto…"); const url = await upload(mini.files[0]), ta = $('[data-f="photos"]');
        ta.value = (ta.value.trim() ? ta.value.trim() + "\n" : "") + url; mini.value = ""; dirty = true;
        msg("Foto enviada. Clique em Salvar mini cookies.");
      } catch (err) { msg(err.message || "Falha no envio da foto.", true); }
      return;
    }
    const f = e.target.closest("[data-upload]"); if (!f || !f.files[0]) return;
    try { msg("Enviando foto…"); const url = await upload(f.files[0]), c = f.closest(".prod"); c.querySelector('[data-f="image"]').value = url; c.querySelector(".admin-thumb").src = url; dirty = true; msg("Foto enviada. Clique em Salvar produtos."); }
    catch (err) { msg(err.message || "Falha no envio da foto.", true); }
  });
  $("#logoutBtn").onclick = async () => { if (dirty && !confirm("Há alterações não salvas. Sair mesmo assim?")) return; await sb.auth.signOut(); showLogin("Você saiu da conta."); };
  sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT") showLogin(); });
  sb.auth.getSession().then(({ data }) => data.session ? showPanel() : showLogin());
})();