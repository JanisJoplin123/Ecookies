// Ecookies — catálogo, navegação, carrinho e pedido por WhatsApp.
// Dados editáveis vêm do Supabase (content.js) ou de defaults.js. Edite pelo painel admin.html.
let PRODUCTS = structuredClone(DEFAULT_PRODUCTS);
let CATEGORIES = structuredClone(DEFAULT_CATEGORIES);
const SITE = structuredClone(DEFAULT_SITE);
let contentReady = !SUPABASE_URL;
const getPhone=()=>String(SITE.whatsapp||"").replace(/\D/g,"");
const escHtml = s => String(s ?? "").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/'/g,"&#39;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const validQty = n => Number.isInteger(n) && n > 0 && n <= 999;
const money = n => n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
function whatsappPersonalizedLink() {
  const phone=getPhone();
  const message="Olá! Vim pelo site da Ecookies e gostaria de saber sobre cookies e caixas personalizados. Podemos conversar?";
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
function personalizedPromo() {
  return `<section class="personalized-promo">
    <div class="personalized-icon">✦</div>
    <div class="personalized-copy">
      <p class="eyebrow">TEM UMA IDEIA ESPECIAL?</p>
      <h2>${SITE.promoTitle}</h2>
      <p>${SITE.promoText}</p>
    </div>
    <a class="btn btn-light" href="${whatsappPersonalizedLink()}" target="_blank" rel="noopener">Conversar pelo WhatsApp ↗</a>
  </section>`;
}
// A sacola vem do localStorage, que qualquer um pode editar: só passa o que tiver formato válido.
function validCartKey(k) {
  if (/^mini\|[a-z0-9-]{1,40}\|[a-z0-9-]{1,40}$/.test(k)) return true;
  if (k.startsWith("box|")) {
    const m = /^box\|(6|12)\|((?:[a-z0-9-]{1,40}:[1-9]\d?)(?:,[a-z0-9-]{1,40}:[1-9]\d?)*)$/.exec(k);
    if (!m) return false;
    const parts = m[2].split(",").map(x => x.split(":"));
    return new Set(parts.map(x => x[0])).size === parts.length && parts.reduce((t, x) => t + Number(x[1]), 0) === Number(m[1]);
  }
  return /^[a-z0-9-]{1,40}$/.test(k);
}
const getCart = () => { try { const c=JSON.parse(localStorage.getItem("ecookies-cart")||"{}"); if(!c||typeof c!=="object"||Array.isArray(c)) return {}; return Object.fromEntries(Object.entries(c).filter(([k,q])=>validCartKey(k)&&validQty(q))); } catch(e) { return {}; } };
const saveCart = cart => { try { localStorage.setItem("ecookies-cart",JSON.stringify(cart)); } catch(e) {} updateCartCount(); };
let detailQty = 1;
let detailMax = Infinity;
let toastTimer;
let boxSize = 6;
let boxSelections = {};
let miniDough = "classica";
let miniFilling = "brigadeiro";
let miniUnits = 25;
let miniAnimate = false;
let MINI_LOT_SIZE = DEFAULT_MINI.lotSize;
let MINI_LOT_PRICE = DEFAULT_MINI.lotPrice;
let MINI_DOUGHS = structuredClone(DEFAULT_MINI.doughs);
let MINI_FILLINGS = structuredClone(DEFAULT_MINI.fillings);
let MINI_PHOTOS = structuredClone(DEFAULT_MINI.photos);
function miniKey(dough, filling) { return `mini|${dough}|${filling}`; }
function parseMiniKey(key) {
  if (!key.startsWith("mini|")) return null;
  const [, dough, filling] = key.split("|");
  return { dough, filling };
}
function miniDoughName(id) { return MINI_DOUGHS.find(x=>x.id===id)?.name || ""; }
function miniFillingName(id) { return MINI_FILLINGS.find(x=>x.id===id)?.name || ""; }
function miniComposition() { return `${miniDoughName(miniDough)} + ${miniFillingName(miniFilling)}`; }
function miniLots() { return miniUnits / MINI_LOT_SIZE; }
function miniTotal() { return miniLots() * MINI_LOT_PRICE; }
function miniGalleryMarkup() {
  return `<dialog class="modal mini-gallery-modal" id="miniGalleryModal">
    <button class="modal-close" data-close="miniGalleryModal" aria-label="Fechar">×</button>
    <p class="eyebrow">INSPIRAÇÃO</p><h2>Fotos de Mini Cookies</h2>
    <p class="muted">Algumas ideias para inspirar sua encomenda. As imagens podem ser substituídas pelas fotos reais da Ecookies.</p>
    <div class="mini-gallery-grid">${MINI_PHOTOS.map((src,i)=>`<img src="${src}" alt="Inspiração de mini cookies ${i+1}" loading="lazy">`).join("")}</div>
  </dialog>`;
}
function miniCookiesBuilderView() {
  const swap=miniAnimate?" swap":""; miniAnimate=false;
  const dough = miniDoughName(miniDough);
  const filling = miniFillingName(miniFilling);
  return `<section class="mini-inspire">
      <div><p class="eyebrow">INSPIRE-SE</p><h2>Veja ideias para sua encomenda</h2><p>Confira algumas fotos de mini cookies que podem inspirar sua combinação.</p></div>
      <button class="btn btn-outline" type="button" data-open-mini-gallery>Ver fotos de Mini Cookies <span>›</span></button>
    </section>
    <div class="mini-builder-heading"><div><p class="eyebrow">PERSONALIZE SUA ENCOMENDA</p><h2>Monte seus Mini Cookies</h2></div></div>
    <div class="mini-info-note"><span>◉</span><p>Cada sabor é <strong>1 massa + 1 recheio</strong>, vendido em lotes de 25 unidades. Cada lote sai a partir de <strong>${money(MINI_LOT_PRICE)}</strong>.</p></div>
    <div class="mini-builder-layout">
      <div class="mini-live-preview${swap}">
        ${cookieArt(miniDough,miniFilling)}
        <div class="mini-preview-caption"><span id="miniPreviewDough">${dough}</span><b>·</b><span id="miniPreviewFilling">${filling}</span></div>
        <span class="mini-live-tag">Prévia da sua combinação</span>
      </div>
      <div class="mini-builder-controls">
        <section class="mini-step"><h3><b>1</b> Escolha a massa</h3><div class="mini-options">${MINI_DOUGHS.map(d=>`<button type="button" class="mini-option ${miniDough===d.id?"selected":""}" data-mini-dough="${d.id}">${d.name}</button>`).join("")}</div></section>
        <section class="mini-step"><h3><b>2</b> Escolha o recheio</h3><div class="mini-options">${MINI_FILLINGS.map(f=>`<button type="button" class="mini-option ${miniFilling===f.id?"selected":""}" data-mini-filling="${f.id}">${f.name}${f.recommended?'<small>♡ recomendado</small>':""}</button>`).join("")}</div></section>
        <section class="mini-step"><h3><b>3</b> Escolha a quantidade</h3>
          <div class="mini-quantity-card">
            <strong id="miniSummary">${dough} + ${filling}</strong>
            <div class="mini-stepper"><button type="button" data-mini-units="-25" aria-label="Diminuir 25 unidades" ${miniUnits<=25?"disabled":""}>−</button><strong>${miniUnits} <small>unidades</small></strong><button type="button" data-mini-units="25" aria-label="Aumentar 25 unidades">+</button></div>
            <div class="mini-price">${money(miniTotal())}</div>
            <small class="mini-lot-caption">${miniLots()} ${miniLots()===1?"lote":"lotes"} de 25 unidades</small>
            <button type="button" class="btn btn-primary mini-add-button" id="addMiniOrder">Adicionar este sabor</button>
          </div>
        </section>
      </div>
    </div>
    ${miniGalleryMarkup()}`;
}

function parseBoxKey(key) {
  if (!key.startsWith("box|")) return null;
  const [, sizePart, selectionPart=""] = key.split("|");
  const size = Number(sizePart);
  const selections = {};
  selectionPart.split(",").filter(Boolean).forEach(part => {
    const [id, qty] = part.split(":");
    selections[id] = Number(qty);
  });
  return { size, selections };
}
function boxKey(size, selections) {
  const composition = Object.entries(selections).filter(([,q])=>q>0).sort(([a],[b])=>a.localeCompare(b)).map(([id,q])=>`${id}:${q}`).join(",");
  return `box|${size}|${composition}`;
}
function isBoxKey(key) { return key.startsWith("box|"); }
function boxTotal(selections) {
  return Object.entries(selections).reduce((sum,[id,q])=>sum+(PRODUCTS.find(p=>p.id===id)?.price||0)*q,0);
}
function boxDescription(selections) {
  return Object.entries(selections).filter(([,q])=>q>0).map(([id,q])=>`${q}x ${PRODUCTS.find(p=>p.id===id)?.name||escHtml(id)}`).join(", ");
}

function updateCartCount() {
  const total = Object.values(getCart()).reduce((a,b)=>a+b,0);
  document.getElementById("cartCount").textContent = total;
  const fc=document.getElementById("floatCart"); if(fc){ fc.querySelector("b").textContent=total; fc.classList.toggle("has",total>0); }
}
function showToast(message) {
  const el=document.getElementById("toast"); el.textContent=message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),2200);
}
// Estoque: stock === null → ilimitado; 0 → esgotado; N → limite de unidades por pedido.
const soldOut = p => p.stock === 0;
const stockLimit = p => (p && p.stock != null) ? p.stock : Infinity;
function stockNote(p) {
  if (soldOut(p)) return `<small class="stock-note out">Esgotado por enquanto</small>`;
  if (p.stock != null && p.stock <= 5) return `<small class="stock-note">Últimas ${p.stock} ${p.stock===1?"unidade":"unidades"}</small>`;
  return "";
}
function addToCart(id, qty=1) {
  const p=PRODUCTS.find(x=>x.id===id), cart=getCart(), cur=cart[id]||0;
  if(p&&soldOut(p)) return showToast("Este produto está esgotado.");
  if(p&&cur+qty>stockLimit(p)){
    if(cur>=stockLimit(p)) return showToast(`Você já tem todo o estoque (${stockLimit(p)}) na sacola.`);
    cart[id]=stockLimit(p); saveCart(cart); return showToast(`Temos apenas ${stockLimit(p)} em estoque — ajustamos sua sacola.`);
  }
  cart[id]=cur+qty; saveCart(cart); showToast("Adicionado à sacola!");
}
function changeQty(id, delta) {
  const cart=getCart(); if(!cart[id]) return;
  const p=PRODUCTS.find(x=>x.id===id);
  if(delta>0&&p&&cart[id]+delta>stockLimit(p)) return showToast(`Só temos ${stockLimit(p)} em estoque.`);
  cart[id]+=delta; if(cart[id]<=0) delete cart[id]; saveCart(cart); render();
}
function renderNav() {
  const nav=document.getElementById("mainNav"); if(!nav) return;
  const link=(href,route,icon,label)=>`<a class="nav-link" href="${href}" data-route="${route}"><span class="nav-icon">${icon}</span><span>${label}</span></a>`;
  nav.innerHTML=link("#/inicio","inicio","⌂","Início")
    +Object.entries(CATEGORIES).map(([k,c])=>link(`#/categoria/${k}`,k,c.icon,c.title)).join("")
    +link("#/montar-caixa","montar-caixa","▦","Monte sua<br>caixa")
    +`<a class="nav-link cart-nav" href="#/sacola" data-route="sacola"><span class="nav-icon">♧</span><span>Sacola</span><b id="cartCount" class="cart-count">0</b></a>`;
}
function applySiteText() {
  const b=document.querySelector(".topbar .brand-sub"); if(b) b.textContent=SITE.brandSub;
  const f=document.getElementById("footerText"); if(f) f.textContent=SITE.footerText;
}
function productCard(p) {
  return `<article class="product-card${soldOut(p)?" sold-out":""}">
    <a href="#/produto/${p.id}" aria-label="Ver ${p.name}"><img class="product-image" src="${p.image}" alt="${p.name}" loading="lazy"></a>
    <div class="product-info"><h3><a href="#/produto/${p.id}">${p.name}</a></h3><p>${p.description}</p>${stockNote(p)}
      <div class="product-bottom"><span class="price">${money(p.price)}</span><button class="add-btn" data-add="${p.id}" ${soldOut(p)?"disabled":""}>${soldOut(p)?"Esgotado":"Adicionar +"}</button></div>
    </div></article>`;
}
function homeView() {
  return `<section class="hero">
    <div class="hero-logo">Ecookies<span class="brand-dot">.</span></div>
    <div class="hero-kicker">${SITE.heroKicker}</div>
    <h1>${SITE.heroTitle}</h1>
    <p>${SITE.heroText}</p>
  </section>
  <div class="notice"><strong>${SITE.noticeTitle}</strong><p>${SITE.noticeText}</p></div>
  ${personalizedPromo()}
  <div class="section-head"><div><p class="eyebrow">ESCOLHA O SEU MOMENTO</p><h2>Nossas categorias</h2></div></div>
  <div class="category-grid">
    ${Object.entries(CATEGORIES).map(([k,c])=>`<a class="category-card" href="#/categoria/${k}"><span class="category-icon">${c.icon}</span><h3>${c.title}</h3><p>${c.blurb}</p><span class="category-arrow">›</span></a>`).join("")}
  </div>
  <div class="build-promo"><div><p class="eyebrow">DO SEU JEITO</p><h2>${SITE.buildTitle}</h2><p>${SITE.buildText}</p></div><a class="btn btn-primary" href="#/montar-caixa">Montar minha caixa →</a></div>
  <div class="section-head"><div><p class="eyebrow">FEITOS PARA VOCÊ</p><h2>Favoritos da casa</h2></div><a class="back-link" href="#/categoria/pronta-entrega">Ver todos →</a></div>
  <div class="product-grid">${PRODUCTS.slice(0,3).map(productCard).join("")}</div>`;
}
function categoryView(key) {
  const c=Object.hasOwn(CATEGORIES,key)?CATEGORIES[key]:null; const products=PRODUCTS.filter(p=>p.category===key);
  if(!c) return notFound();
  return `<a class="back-link" href="#/inicio">← Voltar para o início</a><div class="page-intro"><p class="eyebrow">ECOOKIES · CATEGORIAS</p><h1 class="page-title">${c.title}</h1><p>${c.subtitle}</p></div>
    ${key==="mini-cookies"?miniCookiesBuilderView():products.length?`<div class="product-grid">${products.map(productCard).join("")}</div>`:`<div class="empty-state"><p class="muted">Ainda não há produtos nesta categoria.</p></div>`}
    ${key==="lembrancas"?personalizedPromo():""}`;
}
function boxBuilderView() {
  const cookies=PRODUCTS.filter(p=>p.category==="pronta-entrega");
  const chosen=Object.values(boxSelections).reduce((a,b)=>a+b,0);
  const remaining=boxSize-chosen;
  const total=boxTotal(boxSelections);
  return `<a class="back-link" href="#/inicio">← Voltar para o início</a>
    <div class="page-intro"><p class="eyebrow">CRIE SUA COMBINAÇÃO</p><h1 class="page-title">Monte sua caixa</h1><p>Escolha seus cookies favoritos e monte uma caixa do seu jeito.</p></div>
    <div class="box-size-grid">
      <button class="box-size-option ${boxSize===6?"selected":""}" data-box-size="6"><span class="box-size-number">6</span><strong>Caixa com 6 cookies</strong><small>Uma seleção especial</small></button>
      <button class="box-size-option ${boxSize===12?"selected":""}" data-box-size="12"><span class="box-size-number">12</span><strong>Caixa com 12 cookies</strong><small>Para compartilhar</small></button>
    </div>
    <div class="box-progress">
      <div><strong>Sua caixa</strong><span>${chosen} de ${boxSize} cookies escolhidos</span></div>
      <div class="progress-track"><span style="width:${Math.min(100,chosen/boxSize*100)}%"></span></div>
      <p>${remaining>0?`Faltam ${remaining} ${remaining===1?"cookie":"cookies"} para completar sua caixa.`:"Sua caixa está completa! Já pode adicionar à sacola."}</p>
    </div>
    <div class="section-head"><div><p class="eyebrow">ESCOLHA OS SABORES</p><h2>Quais vão na sua caixa?</h2></div></div>
    <div class="product-grid">${cookies.map(p=>`<article class="product-card builder-card">
      <img class="product-image" src="${p.image}" alt="${p.name}" loading="lazy">
      <div class="product-info"><h3>${p.name}</h3><p>${p.description}</p>${stockNote(p)}<div class="product-bottom"><span class="price">${money(p.price)} <small>/ un.</small></span>
      <div class="qty-control"><button data-box-qty="${p.id}" data-delta="-1" aria-label="Diminuir">−</button><span>${boxSelections[p.id]||0}</span><button data-box-qty="${p.id}" data-delta="1" aria-label="Aumentar" ${remaining<=0||soldOut(p)||(boxSelections[p.id]||0)>=stockLimit(p)?"disabled":""}>+</button></div></div></div></article>`).join("")}</div>
    <div class="box-total-bar"><div><small>Valor da sua caixa</small><strong>${money(total)}</strong></div><button class="btn btn-primary" id="addBoxBtn" ${remaining!==0?"disabled":""}>Adicionar caixa à sacola</button></div>`;
}
function productView(id) {
  const p=PRODUCTS.find(x=>x.id===id); if(!p) return notFound();
  detailQty=1; detailMax=stockLimit(p);
  return `<a class="back-link" href="#/categoria/${p.category}">← Voltar para ${CATEGORIES[p.category].title}</a>
    <div class="product-detail"><img src="${p.image}" alt="${p.name}">
    <div><p class="eyebrow">COOKIE ARTESANAL</p><h1>${p.name}</h1><p>${p.description}</p><div class="detail-price">${money(p.price)}</div>${stockNote(p)}
    <p class="muted">Quantidade</p><div class="qty-control"><button data-detail-qty="-1" aria-label="Diminuir">−</button><span id="detailQty">1</span><button data-detail-qty="1" aria-label="Aumentar">+</button></div>
    <div class="detail-actions"><button class="btn btn-primary" data-add-detail="${p.id}" ${soldOut(p)?"disabled":""}>${soldOut(p)?"Esgotado":"Adicionar à sacola"}</button><a class="btn btn-outline" href="#/sacola">Ver sacola</a></div></div></div>`;
}
function cartView() {
  const cart=getCart(); const entries=Object.entries(cart).filter(([id,q])=>q>0);
  if(!entries.length) return `<div class="empty-state"><div class="empty-icon">♧</div><h2>Sua sacola está vazia</h2><p class="muted">Que tal escolher alguns cookies deliciosos?</p><a class="btn btn-primary" href="#/inicio">Explorar cookies</a></div>`;
  const subtotal=entries.reduce((sum,[id,q])=>{
    if(isBoxKey(id)){const parsed=parseBoxKey(id);return sum+boxTotal(parsed.selections)*q;}
    if(id.startsWith("mini|")) return sum+MINI_LOT_PRICE*q;
    const p=PRODUCTS.find(p=>p.id===id);return sum+(p?p.price*q:0);
  },0);
  return `<div class="page-intro"><p class="eyebrow">SEU PEDIDO</p><h1 class="page-title">Sua sacola</h1><p>Confira os itens antes de finalizar.</p></div>
  <div class="cart-list">${entries.map(([id,q])=>{
    if(isBoxKey(id)){
      const parsed=parseBoxKey(id); const desc=boxDescription(parsed.selections);
      return `<div class="cart-row"><div class="cart-box-thumb">▦</div><div><h3>Caixa personalizada com ${parsed.size}</h3><small>${desc}</small><div class="qty-control" style="margin-top:8px"><button data-cart-qty="${encodeURIComponent(id)}" data-delta="-1" aria-label="Diminuir">−</button><span>${q}</span><button data-cart-qty="${encodeURIComponent(id)}" data-delta="1" aria-label="Aumentar">+</button></div></div><div class="cart-row-end"><strong>${money(boxTotal(parsed.selections)*q)}</strong><button class="remove-btn" data-remove="${encodeURIComponent(id)}">Remover</button></div></div>`;
    }
    if(id.startsWith("mini|")){
      const parsed=parseMiniKey(id); const units=MINI_LOT_SIZE*q;
      return `<div class="cart-row"><div class="cart-box-thumb">🍪</div><div><h3>Mini Cookies personalizados</h3><small>${miniDoughName(parsed.dough)} + ${miniFillingName(parsed.filling)} · ${units} unidades (${q} ${q===1?"lote":"lotes"})</small><div class="qty-control" style="margin-top:8px"><button data-cart-qty="${encodeURIComponent(id)}" data-delta="-1" aria-label="Diminuir">−</button><span>${q}</span><button data-cart-qty="${encodeURIComponent(id)}" data-delta="1" aria-label="Aumentar">+</button></div></div><div class="cart-row-end"><strong>${money(MINI_LOT_PRICE*q)}</strong><button class="remove-btn" data-remove="${encodeURIComponent(id)}">Remover</button></div></div>`;
    }
    const p=PRODUCTS.find(x=>x.id===id); if(!p)return "";
    return `<div class="cart-row"><img src="${p.image}" alt="${p.name}"><div><h3>${p.name}</h3><small>${money(p.price)} · ${money(p.price*q)}</small><div class="qty-control" style="margin-top:8px"><button data-cart-qty="${id}" data-delta="-1" aria-label="Diminuir">−</button><span>${q}</span><button data-cart-qty="${id}" data-delta="1" aria-label="Aumentar" ${q>=stockLimit(p)?"disabled":""}>+</button></div></div><button class="remove-btn" data-remove="${id}">Remover</button></div>`;
  }).join("")}</div>
  <div class="cart-summary"><div class="total-line"><span>Subtotal</span><span>${money(subtotal)}</span></div>
  <div class="checkout-fields"><input class="text-field" id="customerName" placeholder="Seu nome" autocomplete="name"><input class="text-field" id="customerAddress" placeholder="Endereço / retirada (opcional)"><textarea class="text-field" id="customerNotes" rows="2" placeholder="Observações do pedido (opcional)"></textarea></div>
  <button class="btn btn-primary" id="checkoutBtn" style="width:100%">Finalizar pelo WhatsApp</button><p class="tiny-note">O pedido será enviado para confirmação. Frete e forma de pagamento serão combinados pelo WhatsApp.</p></div>`;
}
function notFound(){return `<div class="empty-state"><h2>Página não encontrada</h2><a class="btn btn-primary" href="#/inicio">Voltar ao início</a></div>`;}
function renderCore() {
  const parts=location.hash.replace(/^#\/?/,"").split("/");
  const route=parts[0]||"inicio"; const view=document.getElementById("view");
  if(route==="inicio") view.innerHTML=homeView();
  else if(route==="categoria") view.innerHTML=categoryView(parts[1]);
  else if(route==="produto") view.innerHTML=productView(parts[1]);
  else if(route==="montar-caixa") view.innerHTML=boxBuilderView();
  else if(route==="sacola") view.innerHTML=cartView();
  else view.innerHTML=notFound();
  document.querySelectorAll(".nav-link").forEach(a=>a.classList.toggle("active",a.dataset.route=== (route==="categoria"?parts[1]:route)));
  updateCartCount();
}
function checkout() {
  const before=JSON.stringify(getCart()); cleanCart();
  if(JSON.stringify(getCart())!==before){ render(); return showToast("Ajustamos sua sacola conforme o estoque. Confira antes de finalizar."); }
  const cart=getCart(); const entries=Object.entries(cart).filter(([id,q])=>q>0);
  const phone=getPhone();
  if(!entries.length) return showToast("Sua sacola está vazia.");
  if(!phone) { showToast("WhatsApp da loja não configurado. Avise a loja."); return; }
  const name=document.getElementById("customerName").value.trim();
  const address=document.getElementById("customerAddress").value.trim();
  const notes=document.getElementById("customerNotes").value.trim();
  if(!name) { document.getElementById("customerName").focus(); return showToast("Informe seu nome para continuar."); }
  let total=0;
  const lines=entries.map(([id,q])=>{
    if(isBoxKey(id)){const parsed=parseBoxKey(id);const unit=boxTotal(parsed.selections);total+=unit*q;return `• ${q}x Caixa personalizada com ${parsed.size} cookies (${boxDescription(parsed.selections)}) — ${money(unit*q)}`;}
    if(id.startsWith("mini|")){const parsed=parseMiniKey(id);const lineTotal=MINI_LOT_PRICE*q;total+=lineTotal;return `• Mini Cookies personalizados: ${miniDoughName(parsed.dough)} + ${miniFillingName(parsed.filling)} — ${MINI_LOT_SIZE*q} unidades (${q} ${q===1?"lote":"lotes"}) — ${money(lineTotal)}`;}
    const p=PRODUCTS.find(x=>x.id===id);if(!p)return "";total+=p.price*q;return `• ${q}x ${p.name} — ${money(p.price*q)}`;
  });
  const message=`Olá! Quero fazer um pedido na Ecookies 🍪\n\n${lines.join("\n")}\n\n*Subtotal: ${money(total)}*\n\nNome: ${name}${address?`\nEntrega/retirada: ${address}`:""}${notes?`\nObservações: ${notes}`:""}\n\nAguardo a confirmação!`;
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`,"_blank","noopener");
}
document.addEventListener("click",e=>{
  const add=e.target.closest("[data-add]"); if(add) addToCart(add.dataset.add);
  const detailAdd=e.target.closest("[data-add-detail]"); if(detailAdd) addToCart(detailAdd.dataset.addDetail,detailQty);
  const detailQtyBtn=e.target.closest("[data-detail-qty]"); if(detailQtyBtn){detailQty=Math.max(1,Math.min(detailMax,detailQty+Number(detailQtyBtn.dataset.detailQty)));document.getElementById("detailQty").textContent=detailQty;}
  const miniDoughBtn=e.target.closest("[data-mini-dough]"); if(miniDoughBtn){miniDough=miniDoughBtn.dataset.miniDough;miniAnimate=true;render();}
  const miniFillingBtn=e.target.closest("[data-mini-filling]"); if(miniFillingBtn){miniFilling=miniFillingBtn.dataset.miniFilling;miniAnimate=true;render();}
  const miniUnitsBtn=e.target.closest("[data-mini-units]"); if(miniUnitsBtn){miniUnits=Math.max(25,miniUnits+Number(miniUnitsBtn.dataset.miniUnits));render();}
  if(e.target.closest("[data-open-mini-gallery]")) document.getElementById("miniGalleryModal")?.showModal();
  if(e.target.id==="addMiniOrder"){
    const key=miniKey(miniDough,miniFilling); const lots=miniLots(); const cart=getCart();
    cart[key]=(cart[key]||0)+lots; saveCart(cart); showToast("Mini Cookies adicionados à sacola!");
  }
  const boxSizeBtn=e.target.closest("[data-box-size]"); if(boxSizeBtn){boxSize=Number(boxSizeBtn.dataset.boxSize);boxSelections={};render();}
  const boxQtyBtn=e.target.closest("[data-box-qty]"); if(boxQtyBtn){const id=boxQtyBtn.dataset.boxQty;const current=Object.values(boxSelections).reduce((a,b)=>a+b,0);const delta=Number(boxQtyBtn.dataset.delta);if(delta>0&&current>=boxSize)return showToast("Sua caixa já está completa.");const bp=PRODUCTS.find(x=>x.id===id);if(delta>0&&bp&&(boxSelections[id]||0)>=stockLimit(bp))return showToast(`Só temos ${stockLimit(bp)} em estoque.`);boxSelections[id]=Math.max(0,(boxSelections[id]||0)+delta);if(!boxSelections[id])delete boxSelections[id];render();}
  if(e.target.id==="addBoxBtn"){const count=Object.values(boxSelections).reduce((a,b)=>a+b,0);if(count!==boxSize)return;const key=boxKey(boxSize,boxSelections);const c=getCart();c[key]=(c[key]||0)+1;saveCart(c);boxSelections={};showToast("Caixa personalizada adicionada!");location.hash="#/sacola";}
  const cartQty=e.target.closest("[data-cart-qty]"); if(cartQty) changeQty(decodeURIComponent(cartQty.dataset.cartQty),Number(cartQty.dataset.delta));
  const remove=e.target.closest("[data-remove]"); if(remove){const c=getCart();delete c[decodeURIComponent(remove.dataset.remove)];saveCart(c);render();}
  if(e.target.id==="checkoutBtn") checkout();
  const close=e.target.closest("[data-close]"); if(close) document.getElementById(close.dataset.close).close();
});
window.addEventListener("hashchange",()=>{render();window.scrollTo({top:0,behavior:"smooth"});});
document.getElementById("year").textContent=new Date().getFullYear();
function cleanCart() {
  const c=getCart(); let changed=false;
  Object.keys(c).forEach(id=>{
    let ok;
    if(id.startsWith("box|")){const p=parseBoxKey(id);ok=p&&Object.keys(p.selections).every(i=>{const x=PRODUCTS.find(y=>y.id===i);return x&&!soldOut(x)&&p.selections[i]<=stockLimit(x);});}
    else if(id.startsWith("mini|")){const p=parseMiniKey(id);ok=p&&MINI_DOUGHS.some(d=>d.id===p.dough)&&MINI_FILLINGS.some(f=>f.id===p.filling);}
    else { const x=PRODUCTS.find(y=>y.id===id); ok=!!x&&!soldOut(x); if(ok&&c[id]>stockLimit(x)){c[id]=stockLimit(x);changed=true;} }
    if(!ok||!(c[id]>0)){delete c[id];changed=true;}
  });
  if(changed) saveCart(c);
}
// Mantém nome/endereço/observações ao redesenhar a sacola.
function render() {
  if(!contentReady){document.getElementById("view").innerHTML='<div class="empty-state"><h2>Carregando…</h2><p>Buscando o cardápio mais recente.</p></div>';return;}
  const ids=["customerName","customerAddress","customerNotes"], keep={};
  ids.forEach(i=>{const el=document.getElementById(i); if(el) keep[i]=el.value;});
  renderCore();
  ids.forEach(i=>{const el=document.getElementById(i); if(el&&keep[i]!==undefined) el.value=keep[i];});
  document.body.dataset.route=location.hash.split("/")[1]||"inicio";
}
function applyContent(c) {
  Object.assign(SITE,c.site); CATEGORIES=c.categories; PRODUCTS=c.products.filter(p=>p.available);
  MINI_LOT_PRICE=c.mini.lotPrice; MINI_DOUGHS=c.mini.doughs; MINI_FILLINGS=c.mini.fillings; MINI_PHOTOS=c.mini.photos;
  renderNav(); applySiteText();
}
renderNav(); applySiteText();
// Produtos indisponíveis ficam ocultos e saem das sacolas na próxima visita.
if(SUPABASE_URL){
  loadRemoteContent().then(({content,source})=>{
    applyContent(content); contentReady=true;
    if(source!=="remote") showToast("Sem conexão com o cardápio online. Mostrando a última versão salva.");
    else cleanCart();
    updateCartCount(); render();
  });
} else { applyContent(sanitizeContent({})); cleanCart(); updateCartCount(); render(); }