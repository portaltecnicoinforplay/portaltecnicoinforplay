# CRM InforPlay — Leads de tráfego pago

Web app estático (HTML + Supabase). Funil kanban, follow-ups com data, origem/campanha/anúncio por lead e relatório de conversão por campanha.

## Testar agora (modo demo)
Abra `crm/index.html` no navegador. Sem configuração, salva só no próprio navegador.

## Colocar em uso real
1. Crie projeto grátis em supabase.com.
2. SQL Editor → cole e rode `crm/schema.sql`.
3. Authentication → Users → crie os usuários da equipe. **Desative "Allow new users to sign up"** (Settings → Auth), senão qualquer pessoa cria conta e acessa os leads.
4. Project Settings → API → copie URL e anon key para `crm/config.js`.
5. Hospede a pasta `crm/` (GitHub Pages, Netlify ou Cloudflare Pages).

## Limites conhecidos
- Leads do WhatsApp entram **manualmente** (botão "+ Novo lead"). Entrada automática exige WhatsApp Business API (Cloud API) com webhook — não funciona com o app WhatsApp Business comum.
- Sem custo de anúncio ainda: CPL/ROAS ficam para a próxima etapa (importar gasto Meta/Google).
- Todos os usuários logados veem todos os leads.
