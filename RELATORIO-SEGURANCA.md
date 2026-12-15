# Auditoria de segurança — Ecookies (14/12/2026)

## 1. Resumo executivo
Não encontrei, no código, um caminho para um visitante anônimo alterar preços, produtos, WhatsApp ou fotos. Isso depende das políticas RLS do `setup.sql` estarem de fato aplicadas no Supabase, o que **não pude testar**.

Há 13 itens: 1 crítico (condicional), 0 altos, 5 médios e 7 baixos.

### Alcance e limites
- **Testado:** código do ZIP em Chromium, com o Supabase e a biblioteca supabase-js **simulados**.
- **Não testado:** banco real, RLS, Storage, configurações de Auth, força bruta, upload real e login real.
- **Site publicado:** só consegui conferir o HTML da página inicial. Não comparei os arquivos .js publicados com os do ZIP.
- Nenhum dado de produção foi alterado.

## 2. Itens por gravidade

### CRÍTICA (se ainda não foi feito)
**1. Chave secreta compartilhada anteriormente**
- Onde: aviso no `LEIA-ME-ANTES.md`; painel do Supabase.
- Falha e impacto: a chave `sb_secret_`/`service_role` ignora o RLS. Quem a tiver pode ler, alterar e apagar tudo.
- Evidência: o próprio LEIA-ME registra o compartilhamento. Não encontrei a chave nos arquivos do ZIP. Não sei se foi revogada.
- Como verificar: Supabase > Project Settings > API Keys.
- Correção: revogar a chave antiga (inclusive em projeto antigo, se ainda existir) e conferir usuários, conteúdo e fotos.

### MÉDIA
**2. Sacola aceita quantidade negativa ou fracionada** (`app.js`)
- Falha: `localStorage` era usado sem validação.
- Impacto: pedido com valor forjado.
- Reproduzir: gravar `ecookies-cart` = `{"box|6|choco:-100":1}` e abrir a sacola.
- Evidência: subtotal `-R$ 1.200,00`; com `{"choco":0.001}`, `R$ 0,01`.
- Correção: `validCartKey` e `validQty`. Itens inválidos são descartados.
- **Ainda vale:** o cliente sempre pode editar o texto no WhatsApp. Confira os valores antes de cobrar. Só o cálculo no servidor, com o pedido salvo no banco, resolve.

**3. Sessão do admin em origem compartilhada** (`admin.js`)
- Falha: o token ficava no `localStorage` de `janisjoplin123.github.io`, compartilhado por todos os sites Pages da conta.
- Impacto: um XSS em qualquer um deles poderia roubar o acesso.
- Evidência: análise do código. Não explorado.
- Como reproduzir: após o login, outra página da mesma origem consegue ler a chave `sb-...-auth-token`.
- Correção: `sessionStorage` (reduz o risco, não elimina). O ideal é um domínio próprio. Será preciso entrar de novo ao fechar a aba.

**4. Administrador definido por e-mail, sem segundo fator** (`setup.sql`)
- Falha: `is_admin()` compara o e-mail do token.
- Impacto: se a conta não existir e o cadastro estiver aberto sem confirmação, um terceiro pode registrar esse e-mail e virar admin. O e-mail está escrito nos arquivos do projeto.
- Evidência: análise do SQL. Não testado.
- Como verificar em um projeto de teste: apagar o usuário, tentar cadastrá-lo pela API e gravar em `site_content`.
- Correção: `correcao-seguranca.sql` passa a usar o ID da conta. Desative novos cadastros e use senha longa e única. MFA é recomendado, mas exige uma tela nova no painel.

**5. Fotos enviadas mantêm metadados, inclusive GPS** (`admin.js`)
- Impacto: uma foto de celular pode revelar a localização da casa da confeiteira.
- Reproduzir: enviar uma imagem com marcador nos metadados e baixar o arquivo.
- Evidência: o marcador chegou intacto ao upload simulado.
- Correção: a imagem é redesenhada (até 1600 px) antes do envio. **Fotos já publicadas precisam ser reenviadas.**

**6. Script de CDN sem verificação de integridade** (`admin.html`)
- Impacto: se o arquivo servido for adulterado, ele pode capturar a senha do admin.
- Evidência: tag `<script>` sem `integrity`.
- Como reproduzir: em ambiente de teste, trocar a resposta do CDN; a página executa o que receber.
- Correção: **pendente**, porque não tive acesso ao arquivo para calcular o hash. Rode:
  `curl -s https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js | openssl dgst -sha384 -binary | openssl base64 -A`
  e acrescente `integrity="sha384-RESULTADO" crossorigin="anonymous"` à tag. Ou hospede o arquivo no próprio repositório.

### BAIXA
**7. XSS pela sacola** (`app.js`)
- Reproduzir: sem conexão com o banco, gravar `{"mini|<img src=q onerror=window.pwn=1>|x":1}` e abrir a sacola.
- Evidência: o script executou. Exige escrever no `localStorage` da vítima.
- Impacto: executar código na página da loja.
- Correção: validação das chaves e escape.

**8. Upload confiava no tipo declarado** (`admin.js`)
- Reproduzir: enviar texto com nome `.png`.
- Evidência: foi aceito pelo código do painel. O bucket real não foi testado.
- Impacto: conteúdo indevido hospedado, apenas por quem é admin.
- Correção: o arquivo precisa ser decodificado como imagem.

**9. Sem CSP e sem proteção contra iframe** (HTML)
- Impacto: agrava XSS e permite clickjacking.
- Evidência/reprodução: ausência da política; a página abre dentro de um iframe.
- Correção: CSP via `<meta>` e bloqueio de iframe no painel. GitHub Pages não permite definir os cabeçalhos HTTP.

**10. Qualquer pessoa pode listar o bucket** (`setup.sql`)
- Evidência: política de SELECT sem restrição de usuário. Não testado.
- Reproduzir: chamar `storage.from('produtos').list()` sem login.
- Impacto: ver fotos antigas ou ainda não usadas.
- Correção: listagem só para admin; os links públicos continuam funcionando.

**11. SQL incompleto para reforço** (`setup.sql`)
- Falha: não remove políticas antigas, não restringe privilégios e não atualiza os limites de um bucket já existente.
- Impacto: uma configuração permissiva anterior pode continuar valendo.
- Reproduzir: criar uma política extra de escrita e rodar o SQL; ela permanece.
- Correção: `correcao-seguranca.sql`, com consultas de conferência no final.

**12. Conta comum via o painel** (`admin.js`)
- Evidência: com `is_admin` falso no simulador, as abas apareciam. A gravação deveria ser barrada pelo RLS.
- Impacto: exposição da interface.
- Correção: o painel verifica `is_admin()` e encerra a sessão.

**13. supabase-js 2.45.4 desatualizado** (`admin.html`)
- Há o aviso CVE-2025-48370 (baixo) no `auth-js`, em funções administrativas que este projeto **não usa**.
- Correção: atualizar para uma versão recente, testar o login e só então gerar o hash do item 6.

## 3. Simulação de invasor externo
| Objetivo | Resultado |
|---|---|
| Alterar preços, produtos, textos ou WhatsApp no banco | Bloqueado pelo SQL, se aplicado. Não testado |
| Enviar ou apagar arquivos | Idem |
| Virar admin | Depende dos itens 1 e 4 |
| Ler dados privados | O SQL só cria conteúdo público; não há tabela de pedidos |
| Manipular o próprio pedido | **Reproduzido** (item 2) |
| Força bruta | Não testado. Revise os limites e ative CAPTCHA (o login precisará enviar o token) |

A chave `sb_publishable_` no `config.js` é pública por natureza e não é uma falha.

## 4. Plano de correção, em ordem
1. Revogar a chave secreta antiga.
2. Supabase > Authentication: desativar cadastros, exigir confirmação de e-mail, senha forte.
3. Rodar `supabase/correcao-seguranca.sql` e ler o resultado das consultas.
4. Publicar `index.html`, `admin.html`, `app.js` e `admin.js` corrigidos.
5. Reenviar as fotos já publicadas que vieram do celular.
6. Fixar o hash do script (itens 6 e 13).
7. Depois: domínio próprio, MFA, CAPTCHA e pedidos com preço conferido no servidor.

Proteja também a conta do GitHub com 2FA: quem a controla, controla o site.

## 5. Testes após a correção (Chromium, serviços simulados)
| Teste | Original | Corrigido |
|---|---|---|
| XSS pela sacola | executa | bloqueado |
| Quantidade negativa/fracionada | aceita | descartada |
| Metadado na foto | enviado | removido |
| Falsa imagem | enviada | recusada |
| Não admin no painel | vê | bloqueado |
| Unidade + caixa de 6 + mini (R$ 183,90) e link do WhatsApp | ok | ok |
| Painel abre e salva produtos | ok | ok |
| Erros de JavaScript ou de CSP observados | nenhum | nenhum |

O SQL **não foi executado**. Rode primeiro em um projeto de teste, se puder.

## 6. Checklist final
- [ ] Chave secreta revogada
- [ ] Cadastros desativados
- [ ] SQL de correção aplicado e conferido
- [ ] Sem login, gravar em `site_content` e no bucket falha
- [ ] Login do admin, salvar produto e enviar foto funcionam
- [ ] Catálogo, Monte sua Caixa, Mini Cookies, sacola e WhatsApp conferidos no celular
- [ ] Hash do script adicionado
- [ ] 2FA no GitHub e no Supabase
