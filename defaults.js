// Conteúdo PADRÃO da loja (usado antes da configuração do painel e como reserva).
const DEFAULT_SITE = {
  whatsapp: "554899953273",
  heroKicker: "COOKIES ARTESANAIS",
  brandSub: "COOKIES ARTESANAIS",
  footerText: "Feito com carinho, assado na hora.",
  heroTitle: "Um pedacinho de felicidade em cada mordida.",
  heroText: "Feitos com carinho · Ingredientes selecionados · Sabor de verdade",
  noticeTitle: "Bem-vindo à Ecookies!",
  noticeText: "Escolha seus favoritos, adicione à sacola e envie seu pedido diretamente pelo WhatsApp.",
  promoTitle: "Quer algo personalizado?",
  promoText: "Fazemos opções personalizadas para festas, eventos, presentes e ocasiões especiais. Chame a gente no WhatsApp para conversar sobre sua ideia!",
  buildTitle: "Monte sua própria caixa",
  buildText: "Escolha seus sabores favoritos e crie uma caixa com 6 ou 12 cookies."
};
const DEFAULT_PRODUCTS = [
  { id:"choco", name:"Cookie tradicional", category:"pronta-entrega", price:12, description:"Massa amanteigada com gotas generosas de chocolate meio amargo. Crocante por fora e macio por dentro.", image:"https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=1000&q=85", tag:"Mais pedido" },
  { id:"nutella", name:"Cookie de avelã", category:"pronta-entrega", price:15, description:"Cookie artesanal com recheio cremoso de chocolate e avelã.", image:"https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=1000&q=85" },
  { id:"red", name:"Red velvet", category:"pronta-entrega", price:14, description:"Massa red velvet com chocolate branco em uma combinação delicada e especial.", image:"https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=1000&q=85" },
  { id:"brownie", name:"Cookie brownie", category:"pronta-entrega", price:14, description:"Intenso sabor de chocolate, textura úmida e pedacinhos de chocolate.", image:"https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=1000&q=85" },
  { id:"lembranca", name:"Caixinha lembrança", category:"lembrancas", price:35, description:"Caixinha com cookies artesanais para presentear em datas especiais. Consulte personalização.", image:"https://images.unsplash.com/photo-1548365328-9f547fb0953d?auto=format&fit=crop&w=1000&q=85" },
  { id:"kit-festa", name:"Kit comemoração", category:"lembrancas", price:59, description:"Seleção de mini cookies para festas, eventos e comemorações. Consulte opções.", image:"https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=1000&q=85" }
];
const DEFAULT_CATEGORIES = {
  "pronta-entrega": { blurb:"Cookies artesanais para matar a vontade de doce.", title:"Pronta entrega", subtitle:"Cookies fresquinhos para adoçar o seu dia.", icon:"◉" },
  "mini-cookies": { blurb:"Para dividir, montar kits e comemorar.", title:"Mini cookies", subtitle:"Pequenos no tamanho, enormes no sabor.", icon:"◉" },
  "lembrancas": { blurb:"Presentes deliciosos para momentos especiais.", title:"Cookies lembrança", subtitle:"Um carinho em forma de cookie para presentear.", icon:"♡" }
};
const DEFAULT_MINI_DOUGHS = [ { id:"classica", name:"Massa Clássica" }, { id:"cacau", name:"Massa de Cacau" }, { id:"maracuja", name:"Massa de Maracujá" } ];
const DEFAULT_MINI_FILLINGS = [
  { id:"brigadeiro", name:"Brigadeiro de Chocolate", recommended:true },
  { id:"ninho", name:"Brigadeiro de Leite Ninho" },
  { id:"doce-leite", name:"Brigadeiro de Doce de Leite" },
  { id:"nutella", name:"Nutella", recommended:true },
  { id:"kinder", name:"Creme de Kinder Bueno" }
];
const DEFAULT_MINI_PHOTOS = [
  "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1548365328-9f547fb0953d?auto=format&fit=crop&w=1200&q=85"
];
const DEFAULT_MINI = { lotSize:25, lotPrice:87.90, doughs:DEFAULT_MINI_DOUGHS, fillings:DEFAULT_MINI_FILLINGS, photos:DEFAULT_MINI_PHOTOS };
