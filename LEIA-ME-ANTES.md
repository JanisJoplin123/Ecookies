# Ecookies — arquivos do site

## Publicação

1. Extraia esta pasta.
2. Envie **todos os arquivos e pastas que estão dentro de `Ecookies Site`** para a raiz do repositório GitHub (não envie apenas o ZIP).
3. Para usar os cabeçalhos HTTP de segurança definidos em `vercel.json`, importe o repositório na Vercel e publique por lá.
4. Se publicar pelo GitHub Pages, o arquivo `vercel.json` será ignorado e esses cabeçalhos não serão aplicados.

## Backend Supabase atualmente configurado

O `config.js`, a política de conexão (CSP) e o `vercel.json` ainda apontam para o projeto Supabase existente:
`https://asqtakhkzwtjazqpjgql.supabase.co`

A chave `sb_publishable_` presente em `config.js` é uma chave pública, própria para uso no navegador. Nunca coloque neste projeto uma chave `sb_secret_` ou `service_role`.

**Importante:** publicar estes arquivos não transfere o banco, os usuários, as políticas nem as imagens do Supabase. O painel e a loja dependem do projeto Supabase configurado. O login administrativo e o envio de imagens ainda precisam ser testados no endereço publicado com o administrador.

## Arquivos importantes

- `index.html`: loja.
- `admin.html`: painel de gestão.
- `config.js`: conexão com Supabase.
- `vendor/supabase.js`: biblioteca Supabase JS local.
- `vercel.json`: cabeçalhos de segurança aplicados pela Vercel.
- `supabase/`: scripts SQL de configuração e segurança.

## Segurança

Não execute os arquivos SQL automaticamente durante a publicação. Revise-os antes: `supabase/correcao-seguranca.sql` altera políticas de `storage.objects` do projeto Supabase e pode afetar outros aplicativos que compartilhem o mesmo projeto.

A publicação não comprova que o painel administrativo está funcionando. Faça um teste real de login, edição de produto e upload de imagem antes de divulgar a loja.
