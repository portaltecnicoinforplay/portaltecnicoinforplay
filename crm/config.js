// A publishable/anon key é pública por design; quem protege os dados é o RLS do schema.sql.
// Deixando vazio, o CRM roda em MODO DEMO (dados só neste navegador).
window.CRM_CONFIG = {
  SUPABASE_URL: "https://jnvqxcqligtzsnjpcxwu.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_HigEQ_loT5lcyPPQGuO7wQ_88rP8LXo",
  // Opcional: número da loja só com dígitos (ex.: "5511999998888") para gerar o link wa.me dos anúncios.
  STORE_PHONE: ""
};
