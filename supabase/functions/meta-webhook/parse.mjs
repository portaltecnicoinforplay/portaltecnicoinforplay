// Converte o payload do webhook da Meta (WhatsApp Cloud API e Instagram Messaging)
// em uma lista de "contatos" neutros. Sem dependências: roda em Deno e em Node (testes).
export const digits = (s) => String(s || "").replace(/\D/g, "");

const waText = (m) =>
  m.text?.body ||
  m.button?.text ||
  m.interactive?.button_reply?.title ||
  m.interactive?.list_reply?.title ||
  m.image?.caption ||
  (m.type ? `[${m.type}]` : null);

export function parseMetaPayload(body) {
  const out = [];
  if (!body || !body.object) return out;
  for (const entry of body.entry || []) {
    if (body.object === "whatsapp_business_account") {
      for (const ch of entry.changes || []) {
        const v = ch.value || {};
        const names = {};
        for (const c of v.contacts || []) names[c.wa_id] = c.profile?.name;
        for (const m of v.messages || []) {          // v.statuses (entregue/lido) é ignorado
          if (!m.from) continue;
          const ref = m.referral || null;            // só existe se a conversa veio de anúncio Click-to-WhatsApp
          out.push({
            channel: "whatsapp", external_id: m.from, phone: digits(m.from),
            name: names[m.from] || null, first_message: waText(m),
            ad_id: ref?.source_id || null, ad_headline: ref?.headline || null,
            source_url: ref?.source_url || null, ctwa_clid: ref?.ctwa_clid || null,
            from_ad: !!ref,
          });
        }
      }
    } else if (body.object === "instagram") {
      for (const ev of entry.messaging || []) {
        const sender = ev.sender?.id;
        if (!sender || sender === entry.id || ev.message?.is_echo) continue; // ignora mensagens enviadas pela própria conta
        const ref = ev.referral || ev.message?.referral || null;
        out.push({
          channel: "instagram", external_id: sender, phone: null, name: null,
          first_message: ev.message?.text || (ev.message ? "[mensagem]" : null),
          ad_id: ref?.ad_id || null, ad_headline: ref?.ads_context_data?.ad_title || null,
          source_url: null, ctwa_clid: null, from_ad: ref?.source === "ADS" || !!ref?.ad_id,
        });
      }
    }
  }
  return out;
}

// Monta a linha da tabela `leads`. `ad` = {ad, adset, campaign, campaign_id} (consulta à Graph API, opcional).
export function toLeadRow(p, ad = {}, ig = {}) {
  const phone = p.phone || null;
  const campaign = ad.campaign || (p.ad_id ? `Anúncio ${p.ad_id}` : null);
  return {
    channel: p.channel, external_id: p.external_id, phone,
    ig_username: ig.username || null,
    name: p.name || ig.name || ig.username || (phone ? `WhatsApp +${phone}` : `Instagram ${String(p.external_id).slice(-4)}`),
    source: p.from_ad ? "Meta Ads" : "Orgânico",
    campaign: p.from_ad ? campaign : null,
    ad: p.from_ad ? (ad.ad || p.ad_headline || null) : null,
    adset: ad.adset || null, campaign_id: ad.campaign_id || null,
    ad_code: ad.ad_code || null,
    ad_id: p.ad_id, ad_headline: p.ad_headline, source_url: p.source_url, ctwa_clid: p.ctwa_clid,
    first_message: p.first_message, stage: "novo",
    next_action: "Responder lead", next_action_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  };
}
