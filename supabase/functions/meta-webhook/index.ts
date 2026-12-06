// Webhook da Meta (WhatsApp Cloud API + Instagram Messaging) -> cria leads no CRM.
// Deploy: supabase functions deploy meta-webhook --no-verify-jwt   (a Meta não envia JWT do Supabase)
// Segredos: META_VERIFY_TOKEN, META_APP_SECRET; opcionais: META_ADS_TOKEN, IG_ACCESS_TOKEN.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já são injetados pelo Supabase nas Edge Functions.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { parseMetaPayload, toLeadRow } from "./parse.mjs";

const env = (k: string) => Deno.env.get(k) || "";
const GRAPH = "https://graph.facebook.com/v21.0";

function safeEq(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function validSignature(raw: string, header: string | null) {
  const secret = env("META_APP_SECRET");
  if (!secret || !header?.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw));
  const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return safeEq(hex, header.slice(7));
}

// O webhook só traz o ID do anúncio; o nome vem da Graph API (precisa de token com ads_read).
async function lookupAd(adId: string) {
  const t = env("META_ADS_TOKEN");
  if (!t || !adId) return {};
  try {
    const r = await fetch(`${GRAPH}/${adId}?fields=name,adset{name},campaign{id,name}&access_token=${t}`);
    if (!r.ok) return {};
    const j = await r.json();
    return { ad: j.name, adset: j.adset?.name, campaign: j.campaign?.name, campaign_id: j.campaign?.id };
  } catch { return {}; }
}
async function lookupIg(id: string) {
  const t = env("IG_ACCESS_TOKEN");
  if (!t) return {};
  try {
    const r = await fetch(`https://graph.instagram.com/v21.0/${id}?fields=name,username&access_token=${t}`);
    return r.ok ? await r.json() : {};
  } catch { return {}; }
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET") { // verificação do webhook pela Meta
    const ok = env("META_VERIFY_TOKEN") && url.searchParams.get("hub.mode") === "subscribe" &&
      url.searchParams.get("hub.verify_token") === env("META_VERIFY_TOKEN");
    return ok ? new Response(url.searchParams.get("hub.challenge") || "") : new Response("forbidden", { status: 403 });
  }
  if (req.method !== "POST") return new Response("ok");

  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get("x-hub-signature-256")))) return new Response("bad signature", { status: 401 });
  let body;
  try { body = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }

  const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  try {
    for (const p of parseMetaPayload(body)) {
      const { data: exists } = await sb.from("leads").select("id").eq("channel", p.channel).eq("external_id", p.external_id).maybeSingle();
      if (exists) continue; // contato já é lead: não duplica (a Meta reenvia eventos)
      let ad: Record<string, string | null | undefined> = p.ad_id ? await lookupAd(p.ad_id) : {};
      if (p.ad_id) { // cruza o ID do anúncio com a aba "Códigos" do CRM (preenche o que a Graph API não trouxe)
        const { data: code } = await sb.from("ad_codes").select("code,campaign,adset,ad").eq("ad_id", p.ad_id).maybeSingle();
        if (code) ad = { ...ad, ad_code: code.code, campaign: ad.campaign || code.campaign, adset: ad.adset || code.adset, ad: ad.ad || code.ad };
      }
      const ig = p.channel === "instagram" ? await lookupIg(p.external_id) : {};
      const { data: lead, error } = await sb.from("leads")
        .upsert(toLeadRow(p, ad, ig), { onConflict: "channel,external_id", ignoreDuplicates: true }).select("id").maybeSingle();
      if (error) throw error;
      if (lead) {
        const origem = p.from_ad ? "anúncio Meta" : "contato direto";
        await sb.from("activities").insert({ lead_id: lead.id, kind: "sistema",
          text: `Lead criado automaticamente (${p.channel}, ${origem}).` + (p.first_message ? ` 1ª mensagem: "${String(p.first_message).slice(0, 300)}"` : "") });
      }
    }
  } catch (e) {
    console.error("meta-webhook", e);
    return new Response("error", { status: 500 }); // 500 faz a Meta reenviar; o índice único evita duplicar
  }
  return new Response("ok");
});
