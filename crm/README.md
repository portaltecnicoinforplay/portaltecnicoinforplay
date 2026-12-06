# CRM InforPlay — Leads de tráfego pago

Web app estático (HTML + Supabase). Funil kanban, follow-ups com data, origem/campanha/anúncio por lead e relatório de conversão por campanha.

## Testar agora (modo demo)
Abra `crm/index.html` no navegador. Sem configuração, salva só no próprio navegador.

## Colocar em uso real
1. Crie projeto grátis em supabase.com.
2. SQL Editor → cole e rode `crm/schema.sql`.
3. Authentication → Users → **Add user** para cada pessoa da equipe (e-mail + senha). Em *User Metadata* coloque `{"name":"Maria Silva"}` para o nome aparecer no CRM (senão usa o começo do e-mail). **Desative "Allow new users to sign up"** (Settings → Auth), senão qualquer pessoa cria conta e acessa os leads.
4. Project Settings → API → copie URL e anon key para `crm/config.js`.
5. Hospede a pasta `crm/` (GitHub Pages, Netlify ou Cloudflare Pages).

## Limites conhecidos
- Leads do WhatsApp entram **manualmente** (botão "+ Novo lead"). Entrada automática exige WhatsApp Business API (Cloud API) com webhook — não funciona com o app WhatsApp Business comum.
- Sem custo de anúncio ainda: CPL/ROAS ficam para a próxima etapa (importar gasto Meta/Google).
- Cada pessoa tem login próprio e cada lead tem um **responsável** (filtro "Meus leads"), mas todos os usuários logados ainda veem todos os leads. Isolamento por perfil (admin/atendente) não foi implementado.
- Se você já tinha rodado o `schema.sql`, rode-o de novo: é idempotente e só adiciona a parte de perfis.
