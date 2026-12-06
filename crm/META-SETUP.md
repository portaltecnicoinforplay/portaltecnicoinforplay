# Receber leads automáticos do WhatsApp e do Instagram (Meta)

O CRM já está preparado (campos, tela e função `meta-webhook`). Falta a configuração na Meta e no Supabase.
Itens marcados **[confirmar]** não foram verificados e dependem da sua conta/país.

## Como funciona
Anúncio Meta (Click-to-WhatsApp ou Click-to-Instagram Direct) → pessoa manda mensagem → a Meta avisa a função
`meta-webhook` (no Supabase) → ela cria o lead em "Novo", com canal, ID/nome do anúncio, campanha e 1ª mensagem →
o lead aparece na tela do CRM com um aviso.

- A origem do anúncio só vem na **primeira mensagem de uma conversa iniciada por anúncio**. Quem chama o número sem clicar em anúncio entra como "Orgânico".
- O webhook entrega só o **ID** do anúncio. O nome da campanha/conjunto/anúncio vem de uma consulta à Graph API (token `META_ADS_TOKEN`). Sem o token, o lead entra como "Anúncio <id>".
- Instagram não informa telefone: o lead fica identificado pelo @ (precisa de `IG_ACCESS_TOKEN` para buscar nome/@).

## 1. Banco (Supabase)
Rode de novo o `crm/schema.sql` inteiro no SQL Editor (é seguro repetir).

## 2. Função do webhook
Opção A (painel): Edge Functions → Create function `meta-webhook` → cole `supabase/functions/meta-webhook/index.ts`
e `parse.mjs` (arquivo de apoio) → **desative "Verify JWT"**.
Opção B (CLI): `supabase functions deploy meta-webhook --no-verify-jwt`.

Segredos (Edge Functions → Secrets):
| Nome | Valor |
|---|---|
| `META_VERIFY_TOKEN` | texto que você inventa (ex.: uma frase longa aleatória) |
| `META_APP_SECRET` | "App secret" do app na Meta |
| `META_ADS_TOKEN` | opcional: token com `ads_read` (nomes de campanha/anúncio) |
| `IG_ACCESS_TOKEN` | opcional: token do Instagram (nome/@ do contato) |

URL do webhook: `https://jnvqxcqligtzsnjpcxwu.supabase.co/functions/v1/meta-webhook`

## 3. Meta for Developers
1. Crie um app (tipo Business) em developers.facebook.com e vincule ao seu Business Manager.
2. **WhatsApp**: adicione o produto WhatsApp → Configuration → Webhook: cole a URL e o `META_VERIFY_TOKEN` → assine o campo **messages**.
3. **Instagram**: produto Instagram (mensagens) → Webhook: mesma URL e token → assine **messages** e **messaging_referrals**.
   A conta Instagram precisa ser profissional e ligada a uma Página.
4. Permissões de produção (ex.: `whatsapp_business_messaging`, `instagram_manage_messages`, `ads_read`) podem exigir
   **verificação do negócio e revisão do app** pela Meta. **[confirmar]** o que a sua conta exige.

## 4. O número de WhatsApp da loja
Hoje o atendimento é no app WhatsApp Business do celular. A API oficial normalmente **não convive** com o app no mesmo número,
exceto no modo **coexistência** (app atualizado, uso do app ao menos a cada ~13 dias, número ainda fora da API).
**[confirmar]** se a coexistência está liberada para o Brasil na sua conta antes de migrar o número.
Se não estiver, NÃO migre o número principal: use um número novo de teste, ou uma plataforma de atendimento intermediária.

## 5. Testar
1. Mande uma mensagem para o número configurado: deve nascer um lead "Orgânico" em alguns segundos.
2. Crie um anúncio Click-to-WhatsApp de teste, clique e mande mensagem: o lead deve vir com anúncio e campanha.
3. Se nada chegar: Supabase → Edge Functions → meta-webhook → Logs. `401 bad signature` = `META_APP_SECRET` errado.
