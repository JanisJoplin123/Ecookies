# Ecookies — configuração do painel administrativo

## Supabase
1. Crie um projeto Supabase.
2. Em Authentication > Users, crie o usuário administrador `janis.romance@gmail.com` e confirme o usuário.
3. Em Authentication > Sign In / Providers, desative novos cadastros.
4. Execute `supabase/setup.sql` (cria a tabela fechada e o bucket) e, depois de criar e confirmar o usuário administrador, `supabase/correcao-seguranca.sql`, que libera a leitura pública e a escrita só para o ID dessa conta.
5. Em Project Settings > API Keys, use apenas Project URL e Publishable key em `config.js`. Nunca use `sb_secret_` ou `service_role` no navegador.

## Arquivos
Publique na raiz do repositório: `index.html`, `admin.html`, `app.js`, `admin.js`, `content.js`, `defaults.js`, `config.js`, `cookie-art.js` e `styles.css`. A pasta `supabase/` contém o SQL.

## Funcionamento
- A loja lê o conteúdo publicado de `site_content`; o carrinho fica no `localStorage` de cada visitante.
- O painel usa Supabase Auth. A autorização de escrita é aplicada no banco por RLS.
- Enquanto não houver conteúdo no banco, a loja usa os valores padrão de `defaults.js` ou o cache local.
- O bucket público `produtos` permite leitura pública das fotos; somente o administrador autorizado pode enviar, alterar ou remover.
- Estoque vazio/null significa ilimitado; zero significa esgotado; valores inteiros limitam quantidade. Como pedidos são enviados pelo WhatsApp, o estoque deve ser atualizado manualmente após as vendas.

## Publicação
Faça upload dos arquivos na raiz do repositório GitHub. Configure o deploy (por exemplo, Vercel) para servir `index.html` como página inicial. Depois acesse `admin.html`, entre com a conta administradora e salve as abas para publicar os dados iniciais no banco.
